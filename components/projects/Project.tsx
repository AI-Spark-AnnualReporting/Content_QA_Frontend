'use client'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import {
  addVersion,
  ApiError,
  deleteCheck,
  deleteProject,
  deleteVersion,
  getProject,
  peekJob,
  startCheck,
  type Check,
  type JobProgress,
  type Project as ProjectT,
  type Target,
  type Version,
} from '@/lib/api'
import { Confirm, Dialog } from '@/components/ui/dialog'
import { Dropzone } from '@/components/ui/dropzone'
import { Header } from '@/components/layout/Header'
import { useToast } from '@/contexts/ToastContext'
import { FileTag, Switch } from '@/components/ui/primitives'
import { useApp } from '@/contexts/AppContext'
import { ago, day, dayTime } from '@/lib/dates'
import { fileSize, nf, plural } from '@/lib/format'
import { coverageText, summaryText } from '@/lib/checkText'
import { useGo } from '@/hooks/useGo'
import { href } from '@/lib/routes'
import { useForm } from '@/hooks/useForm'
import { DECISION_TEXT } from '@/lib/vocab'

type Kind = Target['kind']

function kindOf(p: ProjectT, c: Check): Kind {
  if (c.checked.type === 'version') return 'docx'
  return p.targets.find((t) => t.id === c.checked.id)?.kind ?? 'docx'
}

const KIND_WORDS: Record<Kind, [string, string]> = {
  docx: ['Word document', 'Word documents'],
  pdf: ['PDF', 'PDFs'],
  idml: ['InDesign file', 'InDesign files'],
  web: ['web page', 'web pages'],
}

/** How many different files and pages were checked, per kind (one checked twice counts once). */
function checkedKinds(p: ProjectT): { kind: Kind; n: number }[] {
  const seen = new Map<Kind, Set<string>>()
  for (const c of p.checks) {
    const k = kindOf(p, c)
    seen.set(k, (seen.get(k) ?? new Set<string>()).add(`${c.checked.type}:${c.checked.id}`))
  }
  return (['docx', 'pdf', 'idml', 'web'] as const).filter((k) => seen.has(k)).map((k) => ({ kind: k, n: seen.get(k)!.size }))
}

const STATUS_TEXT: Record<Check['status'], string> = {
  running: 'Running',
  done: 'Done',
  failed: 'Failed',
  cancelled: 'Cancelled',
  interrupted: 'Interrupted',
}

/** Line icons for the cards; they take the text colour. */
const ICON = {
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  against: 'M8 7h12M16 3l4 4-4 4M16 17H4M8 13l-4 4 4 4',
  spark: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z',
  note: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6',
  chevron: 'M6 9l6 6 6-6',
}

function Icon({ d, size = 16 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  )
}

/** "37%", with "<1%" and ">99%" so a started or unfinished job never reads as 0% or 100%. */
function pctText(n: number, of: number): string {
  if (!of) return '0%'
  const x = (n / of) * 100
  if (x >= 100) return '100%'
  if (x > 99) return '>99%'
  if (x > 0 && x < 1) return '<1%'
  return `${Math.round(x)}%`
}

/** A label row over a bar. The bar is decoration: the numbers are in the label. */
function Progress({ label, value, parts, moving }: { label: ReactNode; value?: string; parts?: { cls: string; n: number; of: number }[]; moving?: boolean }) {
  return (
    <div className="cprog">
      <div className="cprog-top">
        <span>{label}</span>
        {value && <b>{value}</b>}
      </div>
      <div className={`cbar ${moving ? 'cbar-moving' : ''}`} aria-hidden>
        {/* a sliver stays visible once anything is done */}
        {moving ? <span /> : parts?.map((x) => <span key={x.cls} className={x.cls} style={{ width: `${x.n > 0 ? Math.max((x.n / x.of) * 100, 0.8) : 0}%` }} />)}
      </div>
    </div>
  )
}

function Stat({ n, label, tone }: { n: string; label: string; tone?: 'red' | 'amber' | 'green' }) {
  return (
    <span className={`cstat ${tone ? `cstat-${tone}` : ''}`}>
      <b>{n}</b>
      <span>{label}</span>
    </span>
  )
}

function MoreToggle({ open, n, what, onToggle }: { open: boolean; n: number; what: [string, string]; onToggle: () => void }) {
  return (
    <button type="button" className="more-btn" aria-expanded={open} onClick={onToggle}>
      {open ? `Hide ${what[1]}` : `Show ${plural(n, ...what)}`}
      <Icon d={ICON.chevron} />
    </button>
  )
}

/** A titled box whose list scrolls inside it, so the page never grows; soft shadows show when there is more above or below. */
function ScrollBox({ id, title, count, tools, className, children }: { id: string; title: string; count: number; tools?: ReactNode; className: string; children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({ up: false, down: false })
  const measure = useCallback(() => {
    const e = body.current
    if (!e) return
    const up = e.scrollTop > 1
    const down = e.scrollTop + e.clientHeight < e.scrollHeight - 1
    setEdge((x) => (x.up === up && x.down === down ? x : { up, down }))
  }, [])
  useEffect(() => {
    // the list grows and shrinks (Show / Hide), and the window resizes
    const ro = new ResizeObserver(measure)
    if (body.current) ro.observe(body.current)
    if (list.current) ro.observe(list.current)
    return () => ro.disconnect()
  }, [measure])
  return (
    <section className={`card pbox ${className}`} aria-labelledby={id}>
      <div className={`pbox-head ${edge.up ? 'is-scrolled' : ''}`}>
        <h2 id={id}>{title}</h2>
        <span className="pbox-count">{nf(count)}</span>
        {tools}
      </div>
      <div ref={body} className="pbox-body" onScroll={measure}>
        <div ref={list} className="pbox-list">
          {children}
        </div>
      </div>
      <div className={`pbox-fade ${edge.down ? 'is-on' : ''}`} aria-hidden />
    </section>
  )
}

/** What a check found, or how far it has got. */
function CheckBody({ c, job }: { c: Check; job?: JobProgress | null }) {
  if (c.status === 'running') {
    const ai = job?.ai
    return ai?.total ? (
      <Progress
        label={`${job!.stage} · ${nf(ai.done)} of ${plural(ai.total, 'batch', 'batches')} reviewed`}
        value={pctText(ai.done, ai.total)}
        parts={[{ cls: 'cbar-brand', n: ai.done, of: ai.total }]}
      />
    ) : (
      <Progress label={job?.stage || 'Starting…'} moving />
    )
  }
  const s = c.summary
  if (c.status !== 'done' || !s) return <p className="ccard-msg">{(c.error?.detail ?? STATUS_TEXT[c.status]).split('\n')[0]}</p>
  const fix = c.decided?.fix ?? 0
  const ok = c.decided?.ok ?? 0
  const cov = coverageText(s)
  return (
    <>
      <div className="cstats">
        <Stat n={nf(s.differences)} label={s.differences === 1 ? 'difference' : 'differences'} />
        {s.reviewed && <Stat n={nf(s.real)} label={s.real === 1 ? 'real issue' : 'real issues'} tone="red" />}
        {s.reviewed && <Stat n={nf(s.check)} label="to check" tone="amber" />}
        {cov && <Stat n={cov} label="found" tone="green" />}
      </div>
      {s.differences ? (
        <Progress
          label={
            <>
              {nf(fix + ok)} of {plural(s.differences, 'difference')} decided
              {fix > 0 && (
                <span className="cprog-key">
                  <i className="cdot cbar-fix" />
                  {DECISION_TEXT.fix}: {nf(fix)}
                </span>
              )}
              {ok > 0 && (
                <span className="cprog-key">
                  <i className="cdot cbar-ok" />
                  {DECISION_TEXT.ok}: {nf(ok)}
                </span>
              )}
            </>
          }
          value={pctText(fix + ok, s.differences)}
          parts={[
            { cls: 'cbar-fix', n: fix, of: s.differences },
            { cls: 'cbar-ok', n: ok, of: s.differences },
          ]}
        />
      ) : (
        <Progress label="Nothing to review: no differences" value="100%" parts={[{ cls: 'cbar-ok', n: 1, of: 1 }]} />
      )}
    </>
  )
}

function CheckCard({ p, c, job, onRecheck, onDelete }: { p: ProjectT; c: Check; job?: JobProgress | null; onRecheck: () => void; onDelete: () => void }) {
  const stale = c.against !== p.sot
  const against = p.versions.find((v) => v.id === c.against)
  const ai = [c.options.ai_review && 'AI review', c.options.ai_scraper && 'AI clean-up'].filter(Boolean).join(' · ')
  const del = c.status === 'running' ? 'Cancel and delete' : 'Delete check'
  return (
    <li className={`card ccard ccard-${c.status}`}>
      <div className="ccard-head">
        <FileTag kind={kindOf(p, c)} big />
        <div className="ccard-title">
          <div className="ccard-line">
            <span dir="auto" className="ccard-name">
              {c.label}
            </span>
            <span className={`spill spill-${c.status}`}>{STATUS_TEXT[c.status]}</span>
            {stale && (
              <span className="spill spill-old" title="Checked against an older source of truth">
                Superseded
              </span>
            )}
          </div>
          <div className="ccard-meta">
            <span title={dayTime(c.created)}>
              <Icon d={ICON.clock} />
              {ago(c.created)}
            </span>
            <span>
              <Icon d={ICON.against} />
              against <span dir="auto">{against?.name ?? 'a deleted version'}</span>
            </span>
            {ai && (
              <span>
                <Icon d={ICON.spark} />
                {ai}
              </span>
            )}
          </div>
        </div>
        <div className="ccard-actions">
          {c.status !== 'running' && !c.orphan && !(c.checked.type === 'version' && c.checked.id === p.sot) && (
            <button type="button" className="btn" onClick={onRecheck}>
              {stale ? 'Re-check against source of truth' : 'Run again'}
            </button>
          )}
          {/* the whole card opens the check (see .ccard-open::after) */}
          <Link className="btn btn-primary ccard-open" href={href({ name: 'check', pid: p.id, cid: c.id })} aria-label={`Open: ${c.label}, ${STATUS_TEXT[c.status]}`}>
            Open
            <Icon d={ICON.arrow} />
          </Link>
          <button type="button" className="icon-btn" aria-label={del} title={del} onClick={onDelete}>
            <Icon d={ICON.trash} />
          </button>
        </div>
      </div>
      <CheckBody c={c} job={job} />
    </li>
  )
}

function VersionCard({ p, v, onCompare, onDelete }: { p: ProjectT; v: Version; onCompare: () => void; onDelete: () => void }) {
  const isSot = v.id === p.sot
  const current = p.checks.filter((c) => c.against === v.id).length
  const stale = p.checks.length - current
  return (
    <li className={`card ccard vcard ${isSot ? 'is-sot' : ''}`}>
      <div className="ccard-head">
        <FileTag kind="docx" big />
        <div className="ccard-title">
          <div className="ccard-line">
            <span dir="auto" className="ccard-name">
              {v.name}
            </span>
            {isSot ? <span className="sot-badge">Source of truth</span> : <span className="spill spill-old">Superseded</span>}
          </div>
          <div className="ccard-meta">
            <span>
              Version {p.versions.findIndex((x) => x.id === v.id) + 1} of {p.versions.length}
            </span>
            <span>
              <Icon d={ICON.clock} />
              added {dayTime(v.added)}
            </span>
            <span>{fileSize(v.size)}</span>
            {v.note && (
              <span>
                <Icon d={ICON.note} />
                <span dir="auto">{v.note}</span>
              </span>
            )}
          </div>
        </div>
        <div className="ccard-actions">
          {!isSot && (
            <button type="button" className="btn btn-soft" onClick={onCompare}>
              Compare to source of truth
              <Icon d={ICON.arrow} />
            </button>
          )}
          {p.versions.length > 1 && (
            <button type="button" className="icon-btn" aria-label="Delete version" title="Delete version" onClick={onDelete}>
              <Icon d={ICON.trash} />
            </button>
          )}
        </div>
      </div>
      {isSot &&
        (p.checks.length ? (
          <Progress
            label={
              <>
                {nf(current)} of {plural(p.checks.length, 'check')} made against this version
                {stale > 0 && <span className="cprog-warn">{nf(stale)} to re-check</span>}
              </>
            }
            value={pctText(current, p.checks.length)}
            parts={[{ cls: 'cbar-sot', n: current, of: p.checks.length }]}
          />
        ) : (
          <p className="ccard-msg">No checks against this version yet.</p>
        ))}
    </li>
  )
}

function AddVersion({ p, maxMb, onClose, onSaved }: { p: ProjectT; maxMb: number; onClose: () => void; onSaved: (p: ProjectT) => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [fileErr, setFileErr] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const sot = p.versions.find((v) => v.id === p.sot)
  return (
    <Dialog title="Add approved version" onClose={onClose} wide>
      <form
        className="dlg-form"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!file) return
          setBusy(true)
          try {
            onSaved(await addVersion(p.id, file, note.trim()))
          } catch (x) {
            setFileErr(x instanceof ApiError ? x.message : String(x))
            setBusy(false)
          }
        }}
      >
        <p className="dlg-text">The new version becomes the source of truth{sot ? `; ${sot.name} becomes superseded` : ''}.</p>
        <Dropzone
          file={file}
          onChange={setFile}
          accept={['docx']}
          maxMb={maxMb}
          title="Drop the approved .docx, or browse"
          hint={`Up to ${maxMb} MB`}
          error={fileErr}
          onError={setFileErr}
          label="Approved document (.docx)"
        />
        <label className="fld">
          <span>Note (optional)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Approved by the client on 12 Oct" />
        </label>
        <div className="dlg-actions">
          <button type="button" className="btn btn-lg" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-lg btn-primary" disabled={!file || busy}>
            {busy ? 'Adding…' : 'Add as source of truth'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function CompareOld({
  p,
  v,
  onClose,
}: {
  p: ProjectT
  v: Version
  onClose: () => void
}) {
  const { config } = useApp()
  const { form, set } = useForm(config)
  const go = useGo()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const sot = p.versions.find((x) => x.id === p.sot)!
  const saved = p.checks.find((c) => c.status === 'done' && c.checked.type === 'version' && c.checked.id === v.id && c.against === p.sot)
  const keyOk = config?.ai_review?.has_key !== false
  return (
    <Dialog title="Compare with the source of truth" onClose={onClose}>
      <p className="dlg-text">
        <b dir="auto">{v.name}</b> (superseded) is checked against <b dir="auto">{sot.name}</b>, the source of truth. Text added since then shows as
        missing from the draft; text removed since then shows as extra.
      </p>
      {saved && (
        <div className="dlg-saved">
          <span>Compared before on {dayTime(saved.finished)}: {summaryText(saved)}.</span>
          <Link className="btn btn-sm" href={href({ name: 'check', pid: p.id, cid: saved.id })}>
            Open saved result
          </Link>
        </div>
      )}
      <div className="opt">
        <div className="opt-text">
          <span className="opt-title">AI review</span>
          <span className="opt-desc">
            {!keyOk ? 'No OpenAI key on the server.' : form.aiReview ? 'Labels each difference, with a reason.' : 'Differences are listed without AI labels.'}
          </span>
        </div>
        <Switch on={form.aiReview && keyOk} disabled={!keyOk} onChange={(on) => set({ aiReview: on })} label="AI review" />
      </div>
      {err && (
        <div role="alert" className="field-err">
          {err}
        </div>
      )}
      <div className="dlg-actions">
        <button type="button" className="btn btn-lg" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-lg btn-primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              const r = await startCheck(p.id, { versionId: v.id }, form.aiReview && keyOk)
              go({ name: 'check', pid: p.id, cid: r.check.id })
            } catch (x) {
              setErr(x instanceof Error ? x.message : String(x))
              setBusy(false)
            }
          }}
        >
          {busy ? 'Starting…' : saved ? 'Compare again' : 'Compare'}
        </button>
      </div>
    </Dialog>
  )
}

type Pending =
  | { t: 'delete' }
  | { t: 'add' }
  | { t: 'old'; v: Version }
  | { t: 'delVersion'; v: Version }
  | { t: 'delCheck'; c: Check }

export function Project({ pid }: { pid: string }) {
  const go = useGo()
  const { config } = useApp()
  const toast = useToast()
  const [p, setP] = useState<ProjectT | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [jobs, setJobs] = useState<Record<string, JobProgress | null>>({})
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionErr, setActionErr] = useState<string | null>(null)
  const [showOlderVersions, setShowOlderVersions] = useState(false)
  const [showOlderChecks, setShowOlderChecks] = useState(false)
  const running = useRef(false)

  const load = useCallback(
    (signal?: AbortSignal) =>
      getProject(pid, signal).then(
        (x) => {
          setP(x)
          setError(null)
        },
        (e) => {
          if ((e as Error).name !== 'AbortError') setError(e instanceof Error ? e.message : String(e))
        },
      ),
    [pid],
  )

  useEffect(() => {
    running.current = !!p?.checks.some((c) => c.status === 'running')
  }, [p])

  useEffect(() => {
    const ac = new AbortController()
    void load(ac.signal)
    // while a check runs: refresh the project, and show each running check's progress
    const t = window.setInterval(async () => {
      if (!running.current) return
      await load(ac.signal)
    }, 2000)
    return () => {
      ac.abort()
      window.clearInterval(t)
    }
  }, [load])

  useEffect(() => {
    if (!p) return
    const ac = new AbortController()
    const live = p.checks.filter((c) => c.status === 'running' && c.job_id)
    Promise.all(live.map((c) => peekJob(c.job_id!, ac.signal).then((j) => [c.id, j] as const))).then((pairs) => {
      if (!ac.signal.aborted) setJobs(Object.fromEntries(pairs))
    })
    return () => ac.abort()
  }, [p])

  const close = () => {
    setPending(null)
    setActionErr(null)
    setBusy(false)
  }
  async function act(f: () => Promise<ProjectT | void>, msg?: string) {
    setBusy(true)
    setActionErr(null)
    try {
      const r = await f()
      if (r) setP(r)
      close()
      if (msg) toast(msg)
    } catch (e) {
      setActionErr(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }
  async function recheck(c: Check) {
    try {
      const input = c.checked.type === 'version' ? { versionId: c.checked.id } : { targetId: c.checked.id, template: (c.options.template as 'auto' | 'none' | null) ?? null, aiScraper: c.options.ai_scraper }
      const r = await startCheck(pid, input, !!c.options.ai_review)
      go({ name: 'check', pid, cid: r.check.id })
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e))
    }
  }

  if (error || !p)
    return (
      <>
        <Header crumbs={[{ label: 'Companies', to: { name: 'companies' } }, { label: error ? 'Not found' : 'Loading…' }]} current={null} />
        <main className="screen">
          <div className="page">{error ? <div role="alert" className="field-err">{error}</div> : <p className="muted">Loading the project…</p>}</div>
        </main>
      </>
    )

  const sot = p.versions.find((v) => v.id === p.sot)
  // superseded versions, newest first: listed only when the viewer opens them
  const older = [...p.versions].reverse().filter((v) => v.id !== p.sot)
  // the newest check and any running one stay in view; the rest open on request
  const shownChecks = p.checks.filter((c, i) => i === 0 || c.status === 'running')
  const olderChecks = p.checks.filter((c, i) => i > 0 && c.status !== 'running')
  const nRunning = p.checks.filter((c) => c.status === 'running').length
  const kinds = checkedKinds(p)
  const maxMb = config?.max_upload_mb ?? 50

  const versionCard = (v: Version) => (
    <VersionCard
      key={v.id}
      p={p}
      v={v}
      onCompare={() => setPending({ t: 'old', v })}
      onDelete={() => setPending({ t: 'delVersion', v })}
    />
  )
  const checkCard = (c: Check) => <CheckCard key={c.id} p={p} c={c} job={jobs[c.id]} onRecheck={() => void recheck(c)} onDelete={() => setPending({ t: 'delCheck', c })} />

  return (
    <>
      <Header
        crumbs={[{ label: 'Companies', to: { name: 'companies' } }, { label: p.company.name, to: { name: 'company', coid: p.company.id } }, { label: p.name }]}
        current={null}
      />
      <main className="screen">
        <div className="proj">
          <aside className="card proj-side" aria-label="Project">
            <div>
              <div className="proj-title">
                <h1 dir="auto" className="proj-name">
                  {p.name}
                </h1>
                <span className="lang-tag" title={p.language === 'ar' ? 'Arabic' : 'English'}>
                  {p.language.toUpperCase()}
                </span>
              </div>
              <p className="proj-client">
                <Link dir="auto" href={href({ name: 'company', coid: p.company.id })} title="Open the company">
                  {p.company.name}
                </Link>
              </p>
            </div>

            {sot && (
              <div className="proj-sot">
                <span className="proj-label">Source of truth</span>
                <span className="proj-sot-file">
                  <FileTag kind="docx" />
                  <span dir="auto" className="proj-sot-name">
                    {sot.name}
                  </span>
                </span>
                <span className="proj-sot-meta">
                  Version {p.versions.findIndex((x) => x.id === sot.id) + 1} of {p.versions.length} · added {day(sot.added)}
                </span>
              </div>
            )}

            <dl className="proj-facts">
              <dt>Created</dt>
              <dd>{day(p.created)}</dd>
              <dt>Approved versions</dt>
              <dd>{nf(p.versions.length)}</dd>
              <dt>Checks</dt>
              <dd>
                {p.checks.length ? nf(p.checks.length) : 'None yet'}
                {nRunning > 0 && <span className="pill run-pill">{nRunning} running</span>}
              </dd>
              {p.checks.length > 0 && (
                <>
                  <dt>Last check</dt>
                  <dd title={dayTime(p.checks[0].created)}>{ago(p.checks[0].created)}</dd>
                </>
              )}
              <dt>Tickets</dt>
              <dd>
                <Link className="btn-link" href={href({ name: 'tickets', pid })}>
                  {p.tickets?.total ? `${nf(p.tickets.open)} open of ${nf(p.tickets.total)}` : 'None yet'}
                </Link>
              </dd>
              {kinds.length > 0 && (
                <>
                  <dt className="proj-wide">Files and pages checked</dt>
                  <dd className="proj-wide">
                    {kinds.map(({ kind, n }) => (
                      <span key={kind} className="proj-kind" title={plural(n, ...KIND_WORDS[kind])} aria-hidden>
                        <FileTag kind={kind} />
                        {nf(n)}
                      </span>
                    ))}
                    <span className="sr-only">{kinds.map(({ kind, n }) => plural(n, ...KIND_WORDS[kind])).join(', ')}</span>
                  </dd>
                </>
              )}
            </dl>

            <div className="proj-actions">
              <Link className="btn btn-primary btn-lg" href={href({ name: 'compare', pid })}>
                Compare to a new file or web page
              </Link>
              <p className="small-hint">A Word draft, the designed PDF or InDesign IDML, or a page of the report website, checked against the source of truth.</p>
              <button type="button" className="btn btn-lg" onClick={() => setPending({ t: 'add' })}>
                Add approved version
              </button>
              <Link className="btn btn-lg" href={href({ name: 'tickets', pid })}>
                Tickets{p.tickets?.open ? ` (${nf(p.tickets.open)} open)` : ''}
              </Link>
            </div>

            {/* a project can be deleted only until its first comparison */}
            {p.checks.length === 0 && (
              <div className="proj-foot">
                <button type="button" className="btn btn-danger-quiet" onClick={() => setPending({ t: 'delete' })}>
                  Delete project
                </button>
              </div>
            )}
          </aside>

          <div className="proj-main">
            <ScrollBox
              id="sec-versions"
              title="Approved versions"
              count={p.versions.length}
              className="pbox-versions"
              tools={
                older.length > 0 && (
                  <MoreToggle open={showOlderVersions} n={older.length} what={['previous version', 'previous versions']} onToggle={() => setShowOlderVersions(!showOlderVersions)} />
                )
              }
            >
              <ul className="pcards">{sot && versionCard(sot)}</ul>
              {showOlderVersions && older.length > 0 && (
                <>
                  <div className="pbox-split">Previous versions</div>
                  <ul className="pcards" aria-label="Previous versions">
                    {older.map(versionCard)}
                  </ul>
                </>
              )}
            </ScrollBox>

            <ScrollBox
              id="sec-checks"
              title="Checks"
              count={p.checks.length}
              className="pbox-checks"
              tools={
                olderChecks.length > 0 && (
                  <MoreToggle open={showOlderChecks} n={olderChecks.length} what={['older check', 'older checks']} onToggle={() => setShowOlderChecks(!showOlderChecks)} />
                )
              }
            >
              {p.checks.length === 0 ? (
                <div className="pempty">
                  <span className="pempty-icon">
                    <Icon d={ICON.against} size={22} />
                  </span>
                  <div className="pempty-text">
                    <b>No checks yet</b>
                    <span>Check a Word draft, the designed PDF or InDesign file, or a page of the report website against the source of truth.</span>
                  </div>
                  <Link className="btn btn-primary" href={href({ name: 'compare', pid })}>
                    Compare to a new file or web page
                    <Icon d={ICON.arrow} />
                  </Link>
                </div>
              ) : (
                <>
                  <ul className="pcards">{shownChecks.map(checkCard)}</ul>
                  {showOlderChecks && olderChecks.length > 0 && (
                    <>
                      <div className="pbox-split">Older checks</div>
                      <ul className="pcards" aria-label="Older checks">
                        {olderChecks.map(checkCard)}
                      </ul>
                    </>
                  )}
                </>
              )}
            </ScrollBox>
          </div>
        </div>
      </main>

      {pending?.t === 'add' && (
        <AddVersion
          p={p}
          maxMb={maxMb}
          onClose={close}
          onSaved={(x) => {
            setP(x)
            close()
            toast(`${x.versions[x.versions.length - 1].name} is now the source of truth`)
          }}
        />
      )}
      {pending?.t === 'old' && <CompareOld p={p} v={pending.v} onClose={close} />}
      {pending?.t === 'delete' && (
        <Confirm
          title="Delete this project?"
          body={
            <>
              <b dir="auto">{p.name}</b> and everything in it are removed from this computer: {plural(p.versions.length, 'approved version')}
              {p.targets.length > 0 && ` and ${plural(p.targets.length, 'checked file or page', 'checked files and pages')}`}. This cannot be undone.
            </>
          }
          action="Delete project"
          busy={busy}
          error={actionErr}
          onClose={close}
          onConfirm={() =>
            void act(async () => {
              await deleteProject(pid)
              go({ name: 'company', coid: p.company.id })
            }, 'Project deleted')
          }
        />
      )}
      {pending?.t === 'delVersion' && (
        <Confirm
          title="Delete this version?"
          body={
            <>
              <b dir="auto">{pending.v.name}</b> is removed from the project. Checks made against it stay in the history.
              {pending.v.id === p.sot && ' The newest remaining version becomes the source of truth.'}
            </>
          }
          action="Delete version"
          busy={busy}
          error={actionErr}
          onClose={close}
          onConfirm={() => void act(() => deleteVersion(pid, pending.v.id), 'Version deleted')}
        />
      )}
      {pending?.t === 'delCheck' && (
        <Confirm
          title={pending.c.status === 'running' ? 'Cancel and delete this check?' : 'Delete this check?'}
          body={
            <>
              The saved result of <b dir="auto">{pending.c.label}</b> and your decisions on it are removed.
              {pending.c.status === 'running' && ' The running comparison is stopped first.'}
            </>
          }
          action="Delete check"
          busy={busy}
          error={actionErr}
          onClose={close}
          onConfirm={() => void act(() => deleteCheck(pid, pending.c.id), 'Check deleted')}
        />
      )}
    </>
  )
}
