'use client'
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import type { HandOff } from '@/components/layout/Header'
import { useToast } from '@/contexts/ToastContext'
import { copyText, csv, download, exportJson, fileStem, fixList, fixRows, issueText } from '@/lib/export'
import { nf, plural, short } from '@/lib/format'
import { buildItems, foldOf } from '@/lib/items'
import { buildModel, chipOf, type Model, type RowM } from '@/lib/model'
import type { Triage } from '@/lib/triage'
import { CHIP_LABEL, CHIP_TIP, DECISION_TEXT, GROUP, type ChipKey, type Decision } from '@/lib/vocab'
import type { CompareResult } from '@/types'
import { DetailsDrawer } from './DetailsDrawer'
import { DocumentPane, type ScrollReq } from './DocumentPane'
import { Lens } from './Lens'
import { PageView, type PvPlace } from './PageView'
import type { RowActions } from './Rows'
import { titleOf } from '@/lib/labels'
import { changes as changesOf, segments, type Change, type Seg } from '@/lib/segments'
import { Sidebar, type OutlineEntry, type SecCount, type Verdict } from './Sidebar'

/** Tickets on a project check (quick compare has none). */
export interface WorkspaceTickets {
  /** Difference key -> its ticket. */
  byKey: Record<string, { number: number; key: string; status: 'open' | 'in_progress' | 'resolved' | 'closed' }>
  href: (n: number) => string
  /** Raise a ticket from one difference; absent when the reviewer may not create tickets. */
  onCreate?: (item: TicketItem) => void
  /** Turn the fix list into one ticket with a sub-ticket per item. */
  onFixList?: (items: TicketItem[], title: string, alreadyTicketed: number) => void
}

export interface TicketItem {
  diff_key: string
  title: string
  description: string
  /** What the fix-list dialog shows of the difference (never sent to the server). */
  view?: TicketItemView
}

export interface TicketItemView {
  /** Row number in the comparison ("#12"). */
  n: number
  kind: string
  severity: string | null
  where: string
  /** Column header of the checked side: "On the page", "In the PDF"… */
  head: string
  left: Seg[]
  right: Seg[]
  changes: Change[]
  /** Shown in place of the checked text when the approved text is missing there. */
  missing: string | null
  /** True when there is no approved text (extra content on the checked side). */
  extra: boolean
  reason: string
  note: string
}

const ALL_ON: Record<ChipKey, boolean> = { real: true, check: true, fa: true, else: true, decided: true }
const CHIP_ORDER: ChipKey[] = ['real', 'check', 'fa', 'else', 'decided']

const FA_PHRASE: Record<string, string> = {
  arrangement: 'layout splits',
  misaligned: 'mismatched pairings',
  chrome: 'site interface text',
  formatting: 'formatting',
  other_page: 'text on other pages',
  editorial: 'editor’s notes',
}

function suggestionText(rows: RowM[]): string {
  const n: Record<string, number> = {}
  for (const r of rows) {
    const c = r.ai?.category
    if (c && FA_PHRASE[c]) n[c] = (n[c] ?? 0) + 1
  }
  const top = Object.entries(n)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([c]) => FA_PHRASE[c])
  const what = top.length ? `Mostly ${top.join(' and ')}. ` : ''
  return `${what}Skim them in the document, or dismiss them in one go.`
}

function aiNoteOf(r: CompareResult): string | null {
  const a = r.ai_review
  if (!a?.enabled) return null
  if (a.status === 'fallback') return 'AI review failed: differences are not labelled. Details'
  if (a.status === 'skipped-budget') return 'AI review stopped at its budget: differences are not labelled. Details'
  if (a.status === 'partial' || a.budget_stopped) return `AI review did not finish: ${nf(a.reviewed ?? 0)} of ${nf(a.issues ?? 0)} labelled. Details`
  return null
}

export function Workspace({
  result,
  active,
  registerHandOff,
  triage: tri,
  storageNote,
  tickets,
}: {
  result: CompareResult
  /** Where decisions are kept: this browser (quick compare) or the project on the server. */
  triage: Triage
  /** How the Details drawer describes that storage. */
  storageNote?: string
  /** False while another screen is shown over the kept result (keys are ignored). */
  active: boolean
  registerHandOff: (h: HandOff | null) => void
  tickets?: WorkspaceTickets
}) {
  const toast = useToast()
  const [scoped, setScoped] = useState(true)
  const m = useMemo(() => buildModel(result, scoped), [result, scoped])
  const { decisions, notes } = tri
  const [filters, setFilters] = useState<Record<ChipKey, boolean>>(ALL_ON)
  const [search, setSearch] = useState('')
  const dSearch = useDeferredValue(search)
  const [showSame, setShowSame] = useState(false)
  const [diffOnly, setDiffOnly] = useState(false)
  const [pageView, setPageView] = useState(false)
  /** Where the page view was when it closed (P0-2), with the model it was measured on: its positions are rows of
   * that model, so a scope change (a new model) makes it stale. */
  const [pvPlace, setPvPlace] = useState<{ m: Model; place: PvPlace } | null>(null)
  const pvOpener = useRef<HTMLButtonElement>(null)
  /** After the page view closes: focus its button (Esc), or the row "Show side by side" jumped to. */
  const pvRefocus = useRef<{ row: number | null } | null>(null)
  /** Opened folds, by the pair index of their first row (so they survive a scope change). */
  const [openFolds, setOpenFolds] = useState<ReadonlySet<number>>(() => new Set())
  /** Selected difference, by pair index: first the first undecided real issue, else the first undecided difference. */
  const [selI, setSelI] = useState<number | null>(() => {
    const undecided = m.issues.filter((p) => !decisions[m.rows[p].key])
    const n = undecided.find((p) => m.rows[p].g === 'real_issue') ?? undecided[0] ?? m.issues[0]
    return n != null ? m.rows[n].i : null
  })
  const [focus, setFocus] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [bulk, setBulk] = useState(false)
  const [curSec, setCurSec] = useState<number | null>(null)
  const [outlineOpen, setOutlineOpen] = useState(false)
  const [scrollReq, setScrollReq] = useState<ScrollReq | null>(null)
  const [revealTick, setRevealTick] = useState(0)
  const reveal = useRef<{ pos: number; align: ScrollReq['align'] } | null>(null)
  const pendingPair = useRef<number | null>(null)

  const offset = m.rows.length ? m.rows[0].i : 0
  const posOf = useCallback((i: number) => (i >= offset && i < offset + m.rows.length ? i - offset : -1), [offset, m.rows.length])
  const selPos = selI == null ? -1 : posOf(selI)

  const foldPos = useMemo(() => {
    const s = new Set<number>()
    for (const i of openFolds) {
      const p = posOf(i)
      if (p >= 0) s.add(p)
    }
    return s
  }, [openFolds, posOf])

  const it = useMemo(
    () => buildItems(m, { filters, decisions, search: dSearch, showSame, diffOnly, openFolds: foldPos }),
    [m, filters, decisions, dSearch, showSame, diffOnly, foldPos],
  )

  /* ---------- counts ---------- */
  const counts = useMemo(() => {
    const chip: Record<ChipKey, number> = { real: 0, check: 0, fa: 0, else: 0, decided: 0 }
    const sec: SecCount[] = m.sections.map(() => ({ real: 0, check: 0, fa: 0, else: 0, decided: 0 }))
    let fix = 0
    let ok = 0
    const faOpen: RowM[] = []
    for (const pos of m.issues) {
      const r = m.rows[pos]
      const d = decisions[r.key]
      const c = chipOf(r, d)
      chip[c]++
      sec[r.secIdx][c]++
      if (d === 'fix') fix++
      else if (d === 'ok') ok++
      if (c === 'fa') faOpen.push(r)
    }
    return { chip, sec, fix, ok, faOpen }
  }, [m, decisions])

  /* ---------- selection & scrolling ---------- */
  const select = useCallback(
    (pos: number, f?: boolean, align: ScrollReq['align'] = 'auto') => {
      const r = m.rows[pos]
      if (!r) return
      if (r.issue) {
        const c = chipOf(r, decisions[r.key])
        if (!filters[c]) setFilters((x) => ({ ...x, [c]: true }))
        setSelI(r.i)
      }
      if (f !== undefined) setFocus(f && r.issue)
      reveal.current = { pos, align: f ? 'start' : align }
      setRevealTick((t) => t + 1)
    },
    [m, decisions, filters],
  )

  // reveal a row: open the fold that hides it (or clear a search that hides it), then scroll to it
  useEffect(() => {
    const want = reveal.current
    if (!want) return
    if (it.itemOf[want.pos] >= 0) {
      reveal.current = null
      setScrollReq((s) => ({ pos: want.pos, align: want.align, n: (s?.n ?? 0) + 1 }))
      return
    }
    const f = foldOf(it, want.pos)
    if (f != null) setOpenFolds((s) => new Set(s).add(m.rows[f].i))
    else if (dSearch) setSearch('')
    else reveal.current = null
  }, [it, revealTick, m, dSearch])

  // after a scope change: select the pair that asked for it (a related link outside this page's part)
  useEffect(() => {
    if (pendingPair.current == null) return
    const p = posOf(pendingPair.current)
    pendingPair.current = null
    if (p >= 0) select(p)
  }, [m, posOf, select])

  const selectPair = useCallback(
    (i: number) => {
      const p = posOf(i)
      if (p >= 0) select(p)
      else if (m.scoped) {
        pendingPair.current = i
        setScoped(false)
      }
    },
    [posOf, select, m.scoped],
  )

  const move = useCallback(
    (d: number) => {
      const nav = it.nav
      if (!nav.length) return
      let k = nav.indexOf(selPos)
      if (k < 0) {
        if (d > 0) k = nav.findIndex((x) => x > selPos)
        else for (let j = nav.length - 1; j >= 0; j--) if (nav[j] < selPos) {
          k = j
          break
        }
        if (k < 0) k = d > 0 ? nav.length - 1 : 0
      } else k = Math.max(0, Math.min(nav.length - 1, k + d))
      select(nav[k])
    },
    [it, selPos, select],
  )

  const decide = useCallback(
    (pos: number, v: Decision | null, opts?: { advance?: boolean }) => {
      const r = m.rows[pos]
      if (!r?.issue) return
      const prev = decisions[r.key]
      tri.set(r.key, v)
      if (!v) return
      // The page view moves on by itself; the list under it is synced when the view closes.
      if (opts?.advance === false) {
        toast(`#${r.i} marked “${DECISION_TEXT[v]}”`, () => tri.set(r.key, prev ?? null))
        return
      }
      const nav = it.nav
      const k = nav.indexOf(pos)
      const after = k >= 0 ? nav.slice(k + 1).concat(nav.slice(0, k)) : nav
      const free = (p: number) => p !== pos && !decisions[m.rows[p].key]
      const next = after.find((p) => free(p) && m.rows[p].g !== 'false_alarm') ?? after.find(free)
      if (next != null) select(next)
      else setFocus(false)
      toast(`#${r.i} marked “${DECISION_TEXT[v]}”`, () => {
        tri.set(r.key, prev ?? null)
        select(pos)
      })
    },
    [m, decisions, tri, it, select, toast],
  )

  const openFold = useCallback(
    (from: number) => {
      setOpenFolds((s) => new Set(s).add(m.rows[from].i))
    },
    [m],
  )

  // stable actions for memoised rows
  const api = useRef({ select, decide, openFold })
  useEffect(() => {
    api.current = { select, decide, openFold }
  })
  const actions = useMemo<RowActions>(
    () => ({
      select: (p, f) => api.current.select(p, f),
      decide: (p, v) => api.current.decide(p, v),
      openFold: (f) => api.current.openFold(f),
    }),
    [],
  )

  /* ---------- hand-off ---------- */
  const copyFix = useCallback(async () => {
    const { text, count } = fixList(m, decisions, notes)
    if (!count) {
      toast('Nothing marked “Needs fix” yet')
      return
    }
    const ok = await copyText(text)
    toast(ok ? `Copied ${plural(count, 'item')} to fix` : 'Could not copy: the browser refused')
  }, [m, decisions, notes, toast])
  const downloadCsv = useCallback(() => {
    download(`${fileStem(m)}.csv`, csv(m, decisions, notes), 'text/csv;charset=utf-8')
    toast('CSV downloaded')
  }, [m, decisions, notes, toast])
  const downloadJson = useCallback(() => {
    download(`${fileStem(m)}.json`, exportJson(m, decisions, notes), 'application/json')
  }, [m, decisions, notes])

  const reviewDone = counts.chip.real === 0 && counts.chip.check === 0 && m.issues.length > 0
  /** One difference as a ticket: a short title, and the same text "Copy" gives as the description. */
  const ticketItem = useCallback(
    (r: RowM): TicketItem => {
      const [left, right] = segments(r)
      const quote = short((r.L ?? r.R ?? '').replace(/\s+/g, ' '), 70)
      return {
        diff_key: r.key,
        // "Wording changed: “Cover starts on…” · p. 3": what and where, readable in a ticket list
        title: `${titleOf(m, r)}${quote ? `: “${quote}”` : ''}${r.page ? ` · p. ${r.page}` : ''}`.slice(0, 200),
        description: issueText(m, r, notes[r.key]),
        view: {
          n: r.i,
          kind: titleOf(m, r),
          severity: r.g === 'real_issue' ? (r.ai?.severity ?? null) : null,
          where: `${r.sec}${r.page ? ` · p. ${r.page}` : ''}`,
          head: m.nouns.head,
          left,
          right,
          changes: changesOf(r, 3),
          missing: r.status === 'only_left' ? (r.elsewhere ? 'Not on this page. It may be on another page of the site.' : m.nouns.miss) : null,
          extra: r.status === 'only_right',
          reason: r.ai?.reason ?? (r.elsewhere ? r.reason : ''),
          note: notes[r.key] ?? '',
        },
      }
    },
    [m, notes],
  )
  const onFixList = tickets?.onFixList
  const ticketKeys = tickets?.byKey
  const createTickets = useCallback(() => {
    const all = fixRows(m, decisions)
    const rows = all.filter((r) => !ticketKeys?.[r.key])
    if (!rows.length) {
      toast(all.length ? 'Every item of the fix list already has a ticket' : 'Nothing marked “Needs fix” yet')
      return
    }
    onFixList?.(rows.map(ticketItem), `Fix list: ${m.result.scrape?.url ?? m.result.right.label}`.slice(0, 200), all.length - rows.length)
  }, [m, decisions, ticketKeys, onFixList, ticketItem, toast])
  useEffect(() => {
    registerHandOff({ copyFixList: () => void copyFix(), downloadCsv, exportJson: downloadJson, ready: reviewDone, createTickets: onFixList ? createTickets : undefined })
  }, [registerHandOff, copyFix, downloadCsv, downloadJson, reviewDone, onFixList, createTickets])
  useEffect(() => () => registerHandOff(null), [registerHandOff])

  const warned = useRef(false)
  useEffect(() => {
    if (!tri.persistent && !warned.current) {
      warned.current = true
      toast(storageNote ? 'Decisions could not be saved on the server: check that the backend is running' : 'Decisions can’t be saved in this browser; they’ll be lost when the page closes')
    }
  }, [tri.persistent, toast, storageNote])

  /* ---------- keyboard ---------- */
  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => {
    keys.current = (e: KeyboardEvent) => {
      if (!active || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      const tag = t?.tagName
      if (t && (tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable)) return
      if (tag === 'INPUT' && !['checkbox', 'radio'].includes((t as HTMLInputElement).type)) return
      if (drawer || pageView) return
      if (e.key === 'Escape') {
        if (bulk) setBulk(false)
        else if (outlineOpen) setOutlineOpen(false)
        else setFocus(false)
        return
      }
      if (e.key === 'j') {
        e.preventDefault()
        move(1)
      } else if (e.key === 'k') {
        e.preventDefault()
        move(-1)
      } else if (e.key === 'Enter' && selPos >= 0 && tag !== 'BUTTON' && tag !== 'A') {
        e.preventDefault()
        select(selPos, !focus)
      } else if (e.key === 'p') {
        e.preventDefault()
        setPageView(true)
      } else if ((e.key === 'f' || e.key === 'x') && selPos >= 0) {
        const r = m.rows[selPos]
        if (r?.issue && !decisions[r.key]) decide(selPos, e.key === 'f' ? 'fix' : 'ok')
      } else if (e.key === 't' && selPos >= 0 && tickets?.onCreate) {
        const r = m.rows[selPos]
        if (r?.issue && !tickets.byKey[r.key]) {
          e.preventDefault()
          tickets.onCreate(ticketItem(r))
        }
      }
    }
  })
  useEffect(() => {
    const h = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  // after the page view closes, focus goes back (once the background is no longer inert): to its button after Esc,
  // or to the list row "Show side by side" selected (the virtual list draws it a frame or two later)
  useEffect(() => {
    const want = pvRefocus.current
    if (pageView || !want) return
    pvRefocus.current = null
    if (want.row == null) {
      pvOpener.current?.focus()
      return
    }
    const pos = want.row
    let tries = 0
    let raf = 0
    const tick = () => {
      const row = document.querySelector<HTMLElement>(`.ws-main .doc .row[data-pos="${pos}"]`)
      if (row) {
        if (!row.hasAttribute('tabindex')) row.setAttribute('tabindex', '-1')
        row.focus({ preventScroll: true })
      } else if (++tries < 10) raf = window.requestAnimationFrame(tick)
      else pvOpener.current?.focus()
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [pageView])

  /* ---------- view values ---------- */
  const total = m.issues.length
  const c = counts.chip
  const verdict: Verdict = (() => {
    const sub = `${m.coverage} of approved text found ${m.nouns.where}.`
    if (c.real) return { title: `${plural(c.real, 'real issue')} to check`, dot: 'red', sub, note: null }
    if (c.check)
      return { title: m.reviewOn ? `${plural(c.check, 'item')} to check yourself` : `${plural(c.check, 'difference')} to check`, dot: 'amber', sub, note: null }
    if (counts.fix) return { title: `Not ready · ${nf(counts.fix)} to fix`, dot: 'red', sub, note: null }
    if (!total) return { title: 'No differences · Ready to send', dot: 'green', sub, note: null }
    const left = [c.fa && plural(c.fa, 'likely false alarm'), c.else && `${nf(c.else)} possibly on another page`].filter(Boolean)
    return { title: 'Ready to send', dot: 'green', sub, note: left.length ? `${left.join(' and ')} not dismissed.` : null }
  })()

  const outline = useMemo<OutlineEntry[]>(() => {
    const out: OutlineEntry[] = []
    let lastTop: string | null = null
    m.sections.forEach((s, idx) => {
      if (s.top && s.top !== lastTop) out.push({ kind: 'group', name: s.top })
      lastTop = s.top
      const pages = s.pmin != null ? `  ·  p. ${s.pmin}${s.pmax !== s.pmin ? `–${s.pmax}` : ''}` : ''
      out.push({ kind: 'sec', idx, name: s.leaf, pages, c: counts.sec[idx] })
    })
    return out
  }, [m, counts])

  const secMeta = useCallback(
    (sec: number) => {
      const p = counts.sec[sec]
      if (!p) return ''
      const open = p.real + p.check + p.fa + p.else
      if (open) return `${nf(open)} open${p.real ? ` · ${nf(p.real)} real` : ''}`
      return p.decided ? 'All decided' : 'No differences'
    },
    [counts],
  )

  const onSection = useCallback(
    (idx: number) => {
      setOutlineOpen(false)
      const inSec = m.issues.filter((p) => m.rows[p].secIdx === idx)
      const open = inSec.find((p) => {
        const r = m.rows[p]
        const ch = chipOf(r, decisions[r.key])
        return ch !== 'decided' && filters[ch]
      })
      const target = open ?? inSec[0]
      if (target != null) select(target, false, 'start')
      else {
        reveal.current = { pos: m.sections[idx].first, align: 'start' }
        setRevealTick((t) => t + 1)
      }
    },
    [m, decisions, filters, select],
  )

  const chips = CHIP_ORDER.filter((k) => {
    if (!m.reviewOn && (k === 'real' || k === 'fa')) return false
    if (k === 'else' && !c.else) return false
    return true
  })

  const nav = it.nav
  const k = nav.indexOf(selPos)
  const posText = k >= 0 ? `${nf(k + 1)} of ${nf(nav.length)}` : `${nf(nav.length)} shown`
  const selRow = selPos >= 0 ? m.rows[selPos] : null

  const renderLens = (pos: number) => {
    const r = m.rows[pos]
    return (
      <Lens
        m={m}
        r={r}
        decision={decisions[r.key]}
        note={notes[r.key] ?? ''}
        posText={posText}
        onDecide={(v) => decide(pos, v)}
        onNote={(t) => tri.setNote(r.key, t)}
        onCopy={async () => {
          const ok = await copyText(issueText(m, r, notes[r.key]))
          toast(ok ? `Copied #${r.i}` : 'Could not copy: the browser refused')
        }}
        onPrev={() => move(-1)}
        onNext={() => move(1)}
        onClose={() => setFocus(false)}
        onRelated={selectPair}
        ticket={tickets?.byKey[r.key] ? { key: tickets.byKey[r.key].key, status: tickets.byKey[r.key].status, href: tickets.href(tickets.byKey[r.key].number) } : null}
        onTicket={tickets?.onCreate && !tickets.byKey[r.key] ? () => tickets.onCreate?.(ticketItem(r)) : undefined}
      />
    )
  }

  const decidedCount = counts.fix + counts.ok
  const announce = selRow && selRow.issue && selRow.g ? `${posText} · ${GROUP[selRow.g].label} · ${titleOf(m, selRow)} · ${selRow.sec}` : ''

  return (
    <div className={`ws ${m.arabic ? 'rtl-doc' : ''}`}>
      <div className="pv-inert-wrap" inert={pageView || undefined}>
      <Sidebar
        verdict={verdict}
        aiNote={aiNoteOf(result)}
        onDetails={() => setDrawer(true)}
        fix={counts.fix}
        ok={counts.ok}
        total={total}
        suggestion={m.reviewOn && counts.faOpen.length ? { count: counts.faOpen.length, text: suggestionText(counts.faOpen) } : null}
        bulk={bulk}
        setBulk={setBulk}
        onDismissAll={() => {
          const undo = tri.setMany(
            counts.faOpen.map((r) => r.key),
            'ok',
          )
          setBulk(false)
          toast(`${plural(counts.faOpen.length, 'item')} marked “Not an issue”`, undo)
        }}
        onOnlyFa={() => {
          setFilters({ real: false, check: false, fa: true, else: false, decided: false })
          const first = counts.faOpen[0]
          if (first) select(first.pos)
        }}
        done={
          reviewDone
            ? `${nf(counts.fix)} ${counts.fix === 1 ? 'needs' : 'need'} fixing, ${nf(counts.ok)} ${counts.ok === 1 ? 'is' : 'are'} not an issue.` +
              (counts.fix ? ' Send the fix list to the designer or developer.' : ' Nothing needs fixing.')
            : null
        }
        onCopyFix={() => void copyFix()}
        onCsv={downloadCsv}
        search={search}
        setSearch={setSearch}
        outline={outline}
        curSec={curSec}
        onSection={onSection}
        open={outlineOpen}
      />
      {outlineOpen && <div className="scrim scrim-side" onClick={() => setOutlineOpen(false)} />}

      <main className="ws-main">
        <div className="toolbar">
          <button type="button" className="btn btn-sm outline-btn" onClick={() => setOutlineOpen(true)}>
            Outline
          </button>
          <div className="chips" role="group" aria-label="Show">
            {chips.map((key) => {
              const on = filters[key]
              const tip = key === 'check' && !m.reviewOn ? 'Every difference; the AI review was off' : CHIP_TIP[key]
              return (
                <button
                  key={key}
                  type="button"
                  className={`chip chip-${key} ${on ? 'chip-on' : ''}`}
                  aria-pressed={on}
                  title={tip}
                  aria-label={`${CHIP_LABEL[key]} ${c[key]}${on ? '' : ' (off)'}`}
                  onClick={() => setFilters((f) => ({ ...f, [key]: !on }))}
                >
                  <span className="chip-dot" aria-hidden />
                  {key === 'check' && !m.reviewOn ? 'Differences' : CHIP_LABEL[key]}
                  <b>{nf(c[key])}</b>
                </button>
              )
            })}
          </div>
          <button
            type="button"
            className={`onlydiff ${diffOnly ? 'onlydiff-on' : ''}`}
            aria-pressed={diffOnly}
            title="Show only the differences: hide matching rows and headings"
            onClick={() => {
              setDiffOnly(!diffOnly)
              if (!diffOnly) setShowSame(false)
            }}
          >
            <span className="onlydiff-box" aria-hidden>
              {diffOnly ? '✓' : ''}
            </span>
            Differences only
          </button>
          <div className="tb-right">
            <button
              ref={pvOpener}
              type="button"
              className="btn btn-sm pv-open"
              aria-haspopup="dialog"
              title="Read the checked side as one page (P)"
              onClick={() => setPageView(true)}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                <path d="M14 3v6h6M8 13h8M8 17h5" />
              </svg>
              Page view
            </button>
            <span className="pos">{posText}</span>
            <button type="button" className="sq-btn" aria-label="Previous difference (K)" title="Previous (K)" onClick={() => move(-1)}>
              ↑
            </button>
            <button type="button" className="sq-btn" aria-label="Next difference (J)" title="Next (J)" onClick={() => move(1)}>
              ↓
            </button>
            <button
              type="button"
              className={`btn ${focus ? 'btn-primary' : ''}`}
              disabled={!selRow?.issue}
              title="Open the selected difference large (Enter)"
              onClick={() => selRow && select(selPos, !focus)}
            >
              {focus ? 'Close focus' : 'Focus'}
            </button>
          </div>
        </div>
        {m.span && (
          <div className="scope-line">
            {m.scoped ? (
              <>
                Rows {nf(m.span[0])}–{nf(m.span[1])} of {nf(result.pairs.length)}: the part of the approved document this page covers ·{' '}
                <button type="button" className="btn-link small" onClick={() => setScoped(false)}>
                  Show whole document
                </button>
              </>
            ) : (
              <>
                The whole approved document ({nf(result.pairs.length)} rows) ·{' '}
                <button type="button" className="btn-link small" onClick={() => setScoped(true)}>
                  Show only this page’s part
                </button>
              </>
            )}
          </div>
        )}
        <DocumentPane
          m={m}
          it={it}
          selPos={selPos}
          focus={focus}
          decisions={decisions}
          notes={notes}
          actions={actions}
          secMeta={secMeta}
          renderLens={renderLens}
          scrollReq={scrollReq}
          onCurSec={setCurSec}
          showSame={showSame}
          setShowSame={(v) => {
            setShowSame(v)
            if (v) setDiffOnly(false)
          }}
          empty={dSearch ? 'Nothing matches the search.' : total === 0 ? 'No differences: every approved block was found.' : 'Every filter is off. Turn one on above.'}
        />
        <div className="sr-only" aria-live="polite">
          {announce}
        </div>
      </main>
      </div>

      {pageView && (
        <PageView
          m={m}
          decisions={decisions}
          filters={filters}
          counts={counts}
          nav={it.nav}
          startPos={selPos >= 0 ? selPos : null}
          restore={pvPlace?.m === m ? pvPlace.place : null}
          onDecide={(p, v) => decide(p, v, { advance: false })}
          onClose={(place) => {
            setPvPlace({ m, place })
            pvRefocus.current = { row: null }
            setPageView(false)
            // sync the list, but never turn a filter back on that the reviewer left off
            const r = place.pos != null ? m.rows[place.pos] : null
            if (r && (!r.issue || filters[chipOf(r, decisions[r.key])])) select(r.pos, false, 'center')
          }}
          onJump={(pos, place) => {
            setPvPlace({ m, place: { ...place, pos } })
            pvRefocus.current = { row: pos }
            setPageView(false)
            select(pos, false, 'center')
          }}
        />
      )}
      {drawer && (
        <DetailsDrawer
          m={m}
          onClose={() => setDrawer(false)}
          onScope={(s) => setScoped(s)}
          persistent={tri.persistent}
          storageNote={storageNote}
          decidedCount={decidedCount}
          onClearDecisions={() => {
            const before = { ...decisions }
            tri.clear()
            toast(`${plural(Object.keys(before).length, 'decision')} cleared`)
          }}
        />
      )}
    </div>
  )
}

