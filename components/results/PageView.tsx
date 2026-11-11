'use client'
import { memo, startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { nf } from '@/lib/format'
import { chipOf, type Model, type RowM } from '@/lib/model'
import { legendParts } from '@/lib/pageTone'
import { CHIP_LABEL, type ChipKey, type Decision } from '@/lib/vocab'
import { PageBlocks } from './PageBlocks'
import { PageTip, lineRectAt } from './PageTip'

// Package A (PAGE_VIEW_PLAN.md P0-1, P0-2, P0-3, P1-2, P1-5, P1-6, P1-7, P1-8 top bar, P1-1 legend).

/** Where the reader was when the page view closed, so reopening lands on the same spot (P0-2). */
export interface PvPlace {
  /** scrollTop of the page when it closed. */
  top: number
  /** The current difference (or the one the view opened at). Workspace selects it on close. */
  pos: number | null
  /** The block at the top of the viewport, and its offset from the viewport top (restores the place even when chunk heights differ). */
  at: number | null
  off: number
}

export interface PageViewCounts {
  chip: Record<ChipKey, number>
  fix: number
  ok: number
}

interface Props {
  m: Model
  decisions: Record<string, Decision>
  /** The list's filter chips: a difference whose chip is off is drawn as plain text and is not in `nav` (P1-5). */
  filters: Record<ChipKey, boolean>
  /** Workspace counts (sidebar chips), for the legend. */
  counts: PageViewCounts
  /** Differences j / k step through: the list's nav (follows chips and search). */
  nav: number[]
  /** The difference selected in the list; the view opens centred on it. */
  startPos: number | null
  /** The place saved when the view last closed. Used when startPos is still the difference it closed on. */
  restore: PvPlace | null
  onDecide: (pos: number, v: Decision | null) => void
  /** Esc: close and report the place. */
  onClose: (place: PvPlace) => void
  /** "Show side by side": close and select this row in the list. */
  onJump: (pos: number, place: PvPlace) => void
}

/** Rows per chunk; each chunk is a content-visibility section (P1-6). */
const CHUNK = 200
/** Chunks mounted on each side per staged batch. */
const STEP = 4
const OPEN_MS = 250
const CLOSE_MS = 150
const CARD_ID = 'pv-card'
const HOVER_TARGETS = '.pv-ins, .pv-miss-in, .pv-fmt, .pv-whole, .pv-ghost-mark'
const CHIP_ORDER: ChipKey[] = ['real', 'check', 'fa', 'else', 'decided']

interface Card {
  pos: number
  mode: 'peek' | 'pinned'
  anchor: DOMRect
  /** The mark (or format-only row) the card belongs to; the anchor follows it when the page scrolls. */
  el: HTMLElement
  /** The hovered piece (peek only), so moving within it keeps the card. */
  hot: Element | null
  top0: number
}

/** A rough height for a chunk that has not been laid out yet, from its text length (keeps the scrollbar honest). */
function estimate(rows: RowM[]): number {
  let h = 0
  for (const r of rows) {
    const n = (r.R ?? r.L ?? '').length
    h += 13 + Math.max(1, Math.ceil(n / 85)) * 27
  }
  return Math.max(200, Math.round(h))
}

const chunkOf = (pos: number) => Math.floor(pos / CHUNK)

interface ChunkProps {
  m: Model
  rows: RowM[]
  decisions: Record<string, Decision>
  cur: number | null
  visible: (r: RowM, d: Decision | undefined) => boolean
  est: number
  /** The checked side's page before this chunk's first row. */
  pageStart: number | null
}

/** Same chunk props, and no decision of this chunk's rows changed (a decision elsewhere makes a new record). */
function sameChunk(a: ChunkProps, b: ChunkProps): boolean {
  return (
    a.m === b.m &&
    a.rows === b.rows &&
    a.cur === b.cur &&
    a.visible === b.visible &&
    a.est === b.est &&
    a.pageStart === b.pageStart &&
    (a.decisions === b.decisions || a.rows.every((r) => !r.issue || a.decisions[r.key] === b.decisions[r.key]))
  )
}

/** One chunk of the page. Memoised: only the chunks holding the current mark or a changed decision redraw. */
const Chunk = memo(function Chunk({ m, rows, decisions, cur, visible, est, pageStart }: ChunkProps) {
  return (
    <section className="pv-chunk" style={{ containIntrinsicSize: `auto ${est}px` }}>
      <PageBlocks m={m} rows={rows} decisions={decisions} cur={cur} visible={visible} pageStart={pageStart} />
    </section>
  )
}, sameChunk)

const canHover = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(hover: hover)').matches

/** The mark element of a difference, or the block of a row. */
function findEl(root: ParentNode | null, pos: number): HTMLElement | null {
  if (!root) return null
  return root.querySelector<HTMLElement>(`.pv-mark[data-pos="${pos}"]`) ?? root.querySelector<HTMLElement>(`[data-pos="${pos}"]`)
}

/** The checked document as one continuous page: differences marked by tone, one detail card, j/k and F/X triage. */
export function PageView({ m, decisions, filters, counts, nav, startPos, restore, onDecide, onClose, onJump }: Props) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const articleRef = useRef<HTMLElement>(null)

  const visible = useCallback((r: RowM, d: Decision | undefined) => filters[chipOf(r, d)], [filters])
  const markable = (pos: number | null): pos is number => {
    if (pos == null) return false
    const r = m.rows[pos]
    return !!r?.issue && visible(r, decisions[r.key])
  }

  /* ---------- chunks (P1-6) ---------- */
  const chunks = useMemo(() => {
    const out: { rows: RowM[]; est: number; pageStart: number | null }[] = []
    let page: number | null = null
    for (let i = 0; i < m.rows.length; i += CHUNK) {
      const rows = m.rows.slice(i, i + CHUNK)
      out.push({ rows, est: estimate(rows), pageStart: page })
      for (const r of rows) if (r.page != null) page = r.page
    }
    return out
  }, [m])
  const last = chunks.length - 1

  // What to show first: the saved place when the view reopens on the same difference, else the selected difference.
  const [first] = useState(() => {
    if (restore && (startPos == null || startPos === restore.pos)) {
      if (restore.at != null && m.rows[restore.at]) return { kind: 'restore' as const, pos: restore.at }
      // no anchor block was measured: mount the chunk the saved scrollTop falls in (estimated heights)
      let y = 0
      let c = 0
      while (c < last && y + chunks[c].est <= restore.top) y += chunks[c++].est
      return { kind: 'restore' as const, pos: c * CHUNK }
    }
    if (startPos != null && m.rows[startPos]) return { kind: 'start' as const, pos: startPos }
    return { kind: 'top' as const, pos: 0 }
  })
  const [cur, setCurRaw] = useState<number | null>(() => {
    if (markable(startPos)) return startPos
    if (markable(restore?.pos ?? null)) return restore!.pos
    return nav[0] ?? null
  })
  /** False while `cur` is still the nav[0] default the view opened on: closing then reports no place to select. */
  const moved = useRef(markable(startPos) || markable(restore?.pos ?? null))
  const setCur = (pos: number | null) => {
    moved.current = true
    setCurRaw(pos)
  }
  const [card, setCard] = useState<Card | null>(null)
  const [bounds, setBounds] = useState<DOMRect | null>(null)

  /* ---------- staged mounting (P1-6) ---------- */
  const [range, setRange] = useState<[number, number]>(() => {
    const c = Math.min(chunkOf(first.pos), Math.max(0, last))
    return [Math.max(0, c - 1), Math.min(last, c + 1)]
  })
  /** Chunks mounted ahead of the staged range (a far j/k target), so a jump never mounts everything between. */
  const [islands, setIslands] = useState<ReadonlySet<number>>(() => new Set())
  const mounted = (i: number) => (i >= range[0] && i <= range[1]) || islands.has(i)
  const loading = range[0] > 0 || range[1] < last
  useEffect(() => {
    if (!loading) return
    const t = window.setTimeout(() => {
      startTransition(() => setRange(([lo, hi]) => [Math.max(0, lo - STEP), Math.min(last, hi + STEP)]))
    }, 0)
    return () => window.clearTimeout(t)
  }, [range, loading, last])

  /* ---------- callbacks read through a ref, so the effects below run once ---------- */
  const api = useRef({ onDecide, onClose, onJump })
  useEffect(() => {
    api.current = { onDecide, onClose, onJump }
  })

  /* ---------- timers and flags ---------- */
  const openT = useRef<number | undefined>(undefined)
  const closeT = useRef<number | undefined>(undefined)
  /** True while focus is moved by code: focusin must not pin the card then. */
  const skipPin = useRef(false)
  /** True between pointerdown and click: the click pins with the pointer's line, not focusin. */
  const pointerFocus = useRef(false)
  /** A mark to scroll to and focus once its chunk is mounted. */
  const want = useRef<{ pos: number; pin: boolean } | null>(null)
  const [, setWantTick] = useState(0)

  const clearTimers = () => {
    window.clearTimeout(openT.current)
    window.clearTimeout(closeT.current)
  }
  useEffect(() => clearTimers, [])

  const focusQuiet = (el: HTMLElement) => {
    skipPin.current = true
    el.focus({ preventScroll: true })
    skipPin.current = false
  }

  /** The line under the pointer; for a missing block, stretched to its whole dashed box so the card never covers it. */
  const anchorAt = (el: HTMLElement, x?: number, y?: number) => {
    const a = lineRectAt(el, x, y)
    const box = el.closest('.pv-ghost')
    if (!box) return a
    const b = box.getBoundingClientRect()
    return new DOMRect(a.left, b.top, a.width, b.height)
  }

  const pinAt = (el: HTMLElement, x?: number, y?: number) => {
    const pos = Number(el.dataset.pos)
    if (!Number.isFinite(pos)) return
    clearTimers()
    setCard({ pos, mode: 'pinned', anchor: anchorAt(el, x, y), el, hot: null, top0: el.getBoundingClientRect().top })
  }

  const unpin = () => {
    clearTimers()
    const active = document.activeElement
    const inCard = !!active?.closest?.(`#${CARD_ID}`)
    setCard(null)
    if (inCard || active === document.body) {
      const el = cur != null ? findEl(articleRef.current, cur) : null
      if (el?.classList.contains('pv-mark')) focusQuiet(el)
      else scrollRef.current?.focus({ preventScroll: true })
    }
  }

  const goTo = (pos: number, pin: boolean) => {
    setCur(pos)
    want.current = { pos, pin }
    const c = chunkOf(pos)
    if (!mounted(c)) {
      setIslands((s) => {
        const n = new Set(s)
        for (let i = Math.max(0, c - 1); i <= Math.min(last, c + 1); i++) n.add(i)
        return n
      })
    }
    setWantTick((t) => t + 1)
  }

  // Scroll to and focus a mark once it is in the DOM.
  useLayoutEffect(() => {
    const w = want.current
    if (!w) return
    const el = findEl(articleRef.current, w.pos)
    if (!el) return
    want.current = null
    const sc = scrollRef.current
    const tall = sc ? el.getBoundingClientRect().height > sc.clientHeight * 0.6 : false
    el.scrollIntoView({ block: tall ? 'start' : 'center' })
    if (el.classList.contains('pv-mark')) focusQuiet(el)
    if (w.pin) pinAt(el)
  })

  const measure = (): PvPlace => {
    const sc = scrollRef.current
    const art = articleRef.current
    const place: PvPlace = { top: sc?.scrollTop ?? 0, pos: moved.current ? (cur ?? startPos) : startPos, at: null, off: 0 }
    if (!sc || !art) return place
    const sr = sc.getBoundingClientRect()
    const ar = art.getBoundingClientRect()
    const x = ar.left + ar.width / 2
    for (const dy of [16, 48, 96, 180, 300]) {
      let el = document.elementFromPoint(x, sr.top + dy)?.closest<HTMLElement>('[data-pos]') ?? null
      if (!el || !art.contains(el)) continue
      // the outermost element of that row (a mark sits inside its block)
      for (let up = el.parentElement?.closest<HTMLElement>('[data-pos]'); up && up.dataset.pos === el.dataset.pos; up = up.parentElement?.closest<HTMLElement>('[data-pos]')) el = up
      place.at = Number(el.dataset.pos)
      place.off = el.getBoundingClientRect().top - sr.top
      break
    }
    return place
  }

  const close = () => {
    clearTimers()
    api.current.onClose(measure())
  }
  const jump = (pos: number) => {
    clearTimers()
    api.current.onJump(pos, measure())
  }

  const move = (d: number) => {
    if (!nav.length) return
    const from = cur ?? startPos ?? -1
    let k = nav.indexOf(from)
    if (k < 0) {
      if (d > 0) k = nav.findIndex((x) => x > from)
      else
        for (let j = nav.length - 1; j >= 0; j--)
          if (nav[j] < from) {
            k = j
            break
          }
      if (k < 0) k = d > 0 ? nav.length - 1 : 0
    } else k = Math.max(0, Math.min(nav.length - 1, k + d))
    goTo(nav[k], true)
  }

  /** Decide a difference; a decision (not an undo) moves on to the next undecided mark, false alarms last (as the list does). */
  const decideMove = (pos: number, v: Decision | null) => {
    const r = m.rows[pos]
    if (!r?.issue) return
    if (v == null) {
      api.current.onDecide(pos, null)
      return
    }
    const k = nav.indexOf(pos)
    const after = k >= 0 ? nav.slice(k + 1).concat(nav.slice(0, k)) : nav
    const free = (p: number) => p !== pos && !decisions[m.rows[p].key]
    const next = after.find((p) => free(p) && m.rows[p].g !== 'false_alarm') ?? after.find(free)
    api.current.onDecide(pos, v)
    if (next != null) goTo(next, true)
    else if (!visible(r, v)) {
      // nothing left to move to, and the decided chip is off: the mark is now plain text
      clearTimers()
      setCard(null)
      setCur(null)
      scrollRef.current?.focus({ preventScroll: true })
    }
  }

  /* ---------- first paint: focus, place, flash (P0-2, P0-3) ---------- */
  useLayoutEffect(() => {
    const sc = scrollRef.current
    const art = articleRef.current
    if (!sc || !art) return
    sc.focus({ preventScroll: true })
    setBounds(sc.getBoundingClientRect())
    if (first.kind === 'restore' && restore) {
      const el = restore.at != null ? art.querySelector<HTMLElement>(`[data-pos="${restore.at}"]`) : null
      if (el) sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - restore.off
      else sc.scrollTop = restore.top
    } else if (first.kind === 'start') {
      const el = findEl(art, first.pos)
      if (el) {
        el.scrollIntoView({ block: 'center' })
        el.classList.add('pv-flash')
        window.setTimeout(() => el.classList.remove('pv-flash'), 1000)
      }
    }
    // runs once: `first` never changes and `restore` only changes after the view has closed
  }, [first, restore])

  // While a card is pinned the toast moves to the top, so it never covers the card's buttons (a sheet lifts it instead).
  const pinnedOpen = card?.mode === 'pinned'
  useEffect(() => {
    if (!pinnedOpen) return
    document.body.classList.add('pv-card-pinned')
    return () => document.body.classList.remove('pv-card-pinned')
  }, [pinnedOpen])

  // Body scroll lock, and everything outside the overlay inert (header, etc.); the toast stays usable.
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const made: Element[] = []
    let node: Element | null = backdropRef.current
    while (node && node.parentElement && node !== document.body) {
      for (const sib of Array.from(node.parentElement.children)) {
        if (sib === node || sib.hasAttribute('inert') || sib.matches('script, style, [role="status"][aria-live]')) continue
        if (sib.querySelector('[role="status"][aria-live]')) continue
        sib.setAttribute('inert', '')
        made.push(sib)
      }
      node = node.parentElement
    }
    const onResize = () => scrollRef.current && setBounds(scrollRef.current.getBoundingClientRect())
    window.addEventListener('resize', onResize)
    return () => {
      document.body.style.overflow = prev
      for (const el of made) el.removeAttribute('inert')
      window.removeEventListener('resize', onResize)
    }
  }, [])

  // The mark the card describes (keyed on the element, so scrolling a pinned card does not redo it every frame).
  const cardEl = card?.el ?? null
  useEffect(() => {
    if (!cardEl) return
    const mark = cardEl.closest('.pv-mark') ?? cardEl
    mark.setAttribute('aria-describedby', CARD_ID)
    return () => mark.removeAttribute('aria-describedby')
  }, [cardEl])

  /* ---------- keyboard (P1-2) ---------- */
  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => {
    keys.current = (e: KeyboardEvent) => {
      pointerFocus.current = false
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      const tag = t?.tagName
      if (t && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable)) return
      const cardEl = document.getElementById(CARD_ID)
      const inCard = !!(t && cardEl?.contains(t))
      const pinned = card?.mode === 'pinned' ? card : null
      // a pinned format-only card has no difference: F / X do nothing, S jumps to that row
      const target = pinned ? pinned.pos : cur
      switch (e.key) {
        case 'Escape':
          e.preventDefault()
          if (pinned) unpin()
          else if (card) {
            clearTimers()
            setCard(null)
          } else close()
          return
        case 'j':
        case 'k':
          e.preventDefault()
          move(e.key === 'j' ? 1 : -1)
          return
        case 'f':
        case 'x':
          if (target != null && m.rows[target]?.issue && !decisions[m.rows[target].key]) {
            e.preventDefault()
            decideMove(target, e.key === 'f' ? 'fix' : 'ok')
          }
          return
        case 's':
          if (target != null) {
            e.preventDefault()
            jump(target)
          }
          return
        case 'Enter':
        case ' ': {
          if (tag === 'BUTTON' || tag === 'A' || inCard) return
          const onMark = !!t?.classList.contains('pv-mark')
          if (e.key === ' ' && !onMark) return // Space scrolls the page
          const pos = onMark ? Number(t!.dataset.pos) : cur
          if (pos == null) return
          e.preventDefault()
          if (pinned && pinned.pos === pos) {
            unpin()
            return
          }
          const el = findEl(articleRef.current, pos)
          if (!el) goTo(pos, true)
          else {
            setCur(pos)
            if (el.classList.contains('pv-mark') && document.activeElement !== el) focusQuiet(el)
            pinAt(el)
          }
          return
        }
        case 'Tab': {
          // From the current mark into its pinned card, and back (the card sits outside the article).
          if (!pinned || !cardEl) return
          const btns = Array.from(cardEl.querySelectorAll<HTMLElement>('button'))
          if (!e.shiftKey && t?.classList.contains('pv-mark') && btns.length) {
            e.preventDefault()
            btns[0].focus()
          } else if (e.shiftKey && t && t === btns[0]) {
            const el = findEl(articleRef.current, pinned.pos)
            if (el?.classList.contains('pv-mark')) {
              e.preventDefault()
              focusQuiet(el)
            }
          }
          return
        }
      }
    }
  })
  useEffect(() => {
    const h = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  /* ---------- pointer, click and focus, delegated on the page (P0-1, P1-3) ---------- */
  const scheduleClose = () => {
    window.clearTimeout(openT.current)
    window.clearTimeout(closeT.current)
    closeT.current = window.setTimeout(() => setCard((c) => (c && c.mode === 'peek' ? null : c)), CLOSE_MS)
  }

  const onPointerOver = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || !canHover() || card?.mode === 'pinned') return
    const t = e.target as Element
    if (t.closest('[data-pv-skip]')) return
    const hot = t.closest<HTMLElement>(HOVER_TARGETS)
    const owner = hot?.closest<HTMLElement>('[data-pos]')
    if (!hot || !owner) {
      if (card) scheduleClose()
      else window.clearTimeout(openT.current)
      return
    }
    if (card && card.hot === hot) {
      window.clearTimeout(closeT.current)
      return
    }
    const x = e.clientX
    const y = e.clientY
    window.clearTimeout(openT.current)
    openT.current = window.setTimeout(() => {
      if (!hot.isConnected) return
      window.clearTimeout(closeT.current)
      setCard((c) =>
        c?.mode === 'pinned'
          ? c
          : { pos: Number(owner.dataset.pos), mode: 'peek', anchor: anchorAt(hot, x, y), el: owner, hot, top0: owner.getBoundingClientRect().top },
      )
    }, OPEN_MS)
  }

  const onPointerLeave = () => {
    if (card?.mode === 'pinned') return
    if (card) scheduleClose()
    else window.clearTimeout(openT.current)
  }

  const onClick = (e: React.MouseEvent) => {
    pointerFocus.current = false
    const t = e.target as Element
    if (t.closest('[data-pv-skip]')) return
    const sel = window.getSelection()
    if (sel && !sel.isCollapsed && sel.toString().trim()) return // the reader is selecting text
    const el = t.closest<HTMLElement>('.pv-mark') ?? t.closest<HTMLElement>('.pv-fmt-row')
    if (!el || !articleRef.current?.contains(el)) {
      if (card) unpin()
      return
    }
    if (el.classList.contains('pv-mark')) setCur(Number(el.dataset.pos))
    pinAt(el, e.clientX, e.clientY)
  }

  const onFocus = (e: React.FocusEvent) => {
    const t = e.target as HTMLElement
    if (t.classList?.contains('pv-fmt-row')) {
      if (!skipPin.current && !pointerFocus.current) pinAt(t)
      return
    }
    if (!t.classList?.contains('pv-mark')) return
    setCur(Number(t.dataset.pos))
    if (skipPin.current || pointerFocus.current) return
    pinAt(t)
  }

  // The card follows its mark while the page scrolls; a hover preview closes.
  const raf = useRef(0)
  const onScroll = () => {
    if (!card) return
    if (card.mode === 'peek') {
      clearTimers()
      setCard(null)
      return
    }
    if (raf.current) return
    raf.current = window.requestAnimationFrame(() => {
      raf.current = 0
      setCard((c) => {
        if (!c || c.mode !== 'pinned' || !c.el.isConnected) return c
        const top = c.el.getBoundingClientRect().top
        const dy = top - c.top0
        if (!dy) return c
        const a = c.anchor
        return { ...c, anchor: new DOMRect(a.x, a.y + dy, a.width, a.height), top0: top }
      })
    })
  }
  useEffect(() => () => window.cancelAnimationFrame(raf.current), [])

  /* ---------- bottom sheet (small / touch screens) ---------- */
  // Pad the page by the sheet's height, scroll the mark above it, and lift the toast over it.
  const sheetPos = card?.mode === 'pinned' ? card.pos : null
  const sheetDone = useRef<number | null>(null)
  const onSheet = useCallback(
    (h: number) => {
      const sc = scrollRef.current
      const body = document.body
      if (!h) {
        sheetDone.current = null
        if (sc) sc.style.paddingBottom = ''
        body.classList.remove('pv-sheet-open')
        body.style.removeProperty('--pv-sheet-h')
        return
      }
      body.classList.add('pv-sheet-open')
      body.style.setProperty('--pv-sheet-h', `${h}px`)
      if (!sc) return
      sc.style.paddingBottom = `${h + 16}px`
      // once per card: scroll its mark clear of the sheet
      if (sheetDone.current === sheetPos) return
      sheetDone.current = sheetPos
      const el = sheetPos != null ? findEl(articleRef.current, sheetPos) : null
      if (!el) return
      const over = el.getBoundingClientRect().bottom - (window.innerHeight - h) + 16
      if (over > 0) sc.scrollTop += over
    },
    [sheetPos],
  )
  useEffect(
    () => () => {
      document.body.classList.remove('pv-sheet-open')
      document.body.style.removeProperty('--pv-sheet-h')
    },
    [],
  )

  /* ---------- top bar values ---------- */
  const title = m.result.right?.label || m.nouns.head
  const legend = legendParts(counts.chip, m, counts.fix)
  const k = cur != null ? nav.indexOf(cur) : -1
  const posText = k >= 0 ? `${nf(k + 1)} of ${nf(nav.length)}` : `${nf(nav.length)} shown`
  const chipKeys = CHIP_ORDER.filter((key) => !(!m.reviewOn && (key === 'real' || key === 'fa')) && !(key === 'else' && !counts.chip.else))
  const anyOff = chipKeys.some((key) => !filters[key])
  const shownText = chipKeys
    .filter((key) => filters[key])
    .map((key) => (key === 'check' && !m.reviewOn ? 'Differences' : CHIP_LABEL[key]))
    .join(', ')
  const scopeText = m.span ? (m.scoped ? 'This page’s part' : 'Whole document') : ''
  const cardRow = card ? m.rows[card.pos] : null

  return (
    <div ref={backdropRef} className="pv-backdrop" role="dialog" aria-modal="true" aria-label="Page view">
      <div className="pv-top">
        <b className="pv-title" title={title}>
          {title}
        </b>
        <div className="pv-legend" aria-label="Legend">
          {legend.map((p, i) => (
            <span key={i} className={`pv-leg${p.tone ? '' : ' pv-leg-note'}`}>
              {p.tone && <span className={`pv-sw pv-sw-${p.tone}${p.tone === 'check' && !m.reviewOn ? ' pv-sw-off' : ''}`} aria-hidden="true" />}
              <span className="pv-leg-full">{p.text}</span>
              <span className="pv-leg-short" aria-hidden="true">
                {p.short}
              </span>
            </span>
          ))}
          {!legend.length && <span className="pv-leg pv-leg-note">No differences</span>}
        </div>
        <div className="pv-nav">
          <span className="pv-pos" aria-live="polite">
            {posText}
          </span>
          <button type="button" className="sq-btn" aria-label="Previous difference (K)" title="Previous (K)" onClick={() => move(-1)}>
            ↑
          </button>
          <button type="button" className="sq-btn" aria-label="Next difference (J)" title="Next (J)" onClick={() => move(1)}>
            ↓
          </button>
          <button type="button" className="btn btn-sm" onClick={close}>
            Close <span className="kbd">Esc</span>
          </button>
        </div>
        {(anyOff || scopeText) && (
          <div className="pv-showing">
            {anyOff && <span>Showing: {shownText || 'no differences (every filter is off)'}</span>}
            {scopeText && <span>{scopeText}</span>}
          </div>
        )}
        <span className="pv-hint pv-hint-hover">Hover a mark to see the approved text · click it for actions · J K to move</span>
        <span className="pv-hint pv-hint-touch">Tap a mark to see the approved text</span>
      </div>
      <div ref={scrollRef} className="pv-scroll" tabIndex={-1} onScroll={onScroll} onClick={onClick}>
        <article
          ref={articleRef}
          className={`pv-paper ${m.arabic ? 'pv-rtl' : ''}`}
          dir={m.arabic ? 'rtl' : undefined}
          aria-label={title}
          onPointerOver={onPointerOver}
          onPointerLeave={onPointerLeave}
          onPointerDown={() => {
            pointerFocus.current = true
          }}
          onFocus={onFocus}
        >
          {chunks.map((c, i) =>
            mounted(i) ? (
              <Chunk
                key={i}
                m={m}
                rows={c.rows}
                decisions={decisions}
                cur={cur != null && chunkOf(cur) === i ? cur : null}
                visible={visible}
                est={c.est}
                pageStart={c.pageStart}
              />
            ) : (
              <section key={i} className="pv-chunk pv-chunk-wait" style={{ height: c.est }} aria-hidden="true" />
            ),
          )}
        </article>
        {loading && (
          <p className="pv-loading" role="status">
            Loading the rest of the page…
          </p>
        )}
      </div>
      {card && cardRow && bounds && (
        <div
          className="pv-card-wrap"
          onPointerOver={() => window.clearTimeout(closeT.current)}
          onPointerOut={(e) => {
            if (card.mode !== 'peek') return
            const to = e.relatedTarget as Node | null
            if (to && (e.currentTarget as HTMLElement).contains(to)) return
            if (to instanceof Element && card.hot?.contains(to)) return
            scheduleClose()
          }}
        >
          <PageTip
            m={m}
            r={cardRow}
            decision={cardRow.issue ? decisions[cardRow.key] : undefined}
            anchor={card.anchor}
            mode={card.mode}
            bounds={bounds}
            onDecide={decideMove}
            onJump={jump}
            onClose={unpin}
            id={CARD_ID}
            onSheet={onSheet}
          />
        </div>
      )}
    </div>
  )
}
