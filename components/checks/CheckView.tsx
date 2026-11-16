'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { can, CompareError, followJob, getCheck, listTickets, startCheck, type CheckView as CheckViewT, type JobProgress, type TeamPerson, type TicketDetail, type TicketRef } from '@/lib/api'
import { TicketDialog, type TicketPreset } from '@/components/tickets/TicketDialog'
import { FixListDialog } from '@/components/tickets/FixListDialog'
import { href } from '@/lib/routes'
import { Header, type HandOff } from '@/components/layout/Header'
import { useToast } from '@/contexts/ToastContext'
import { failedView, type FailedView } from '@/lib/errors'
import { advance, newTrack, runInfo, type ProgressTrack } from '@/lib/progress'
import { filesOf } from '@/lib/result'
import { useGo } from '@/hooks/useGo'
import { useServerTriage, type Triage } from '@/lib/triage'
import type { CompareResult } from '@/types'
import { Failed } from '@/components/compare/Failed'
import { Progress } from '@/components/compare/Progress'
import { Workspace, type WorkspaceTickets } from '@/components/results/Workspace'

function ServerWorkspace({ pid, cid, result, view, registerHandOff }: { pid: string; cid: string; result: CompareResult; view: CheckViewT; registerHandOff: (h: HandOff | null) => void }) {
  const server = useServerTriage(pid, cid, view.triage)
  const toast = useToast()
  const mayDecide = can(view.role, 'decide')
  const triage = useMemo<Triage>(() => {
    if (mayDecide) return server
    const refuse = () => toast('Only the project manager reviews differences')
    return { ...server, set: refuse, setNote: refuse, clear: refuse, setMany: () => (refuse(), () => undefined) }
  }, [server, mayDecide, toast])
  const [byKey, setByKey] = useState<Record<string, TicketRef>>(view.tickets ?? {})
  const [people, setPeople] = useState<TeamPerson[]>([])
  const [preset, setPreset] = useState<TicketPreset | null>(null)
  const canTicket = can(view.role, 'manage')
  /** Open the dialog with the team loaded (who can be assigned, who can sign off). */
  const open = useCallback(
    (p: TicketPreset) => {
      listTickets(pid).then(
        (r) => {
          setPeople(r.people)
          setPreset(p)
        },
        (e) => toast(e instanceof Error ? e.message : String(e)),
      )
    },
    [pid, toast],
  )
  const tickets = useMemo<WorkspaceTickets>(
    () => ({
      byKey,
      href: (n) => href({ name: 'ticket', pid, n }),
      onCreate: canTicket ? (item) => open({ ...item, check_id: cid }) : undefined,
      onFixList: canTicket ? (items, title, alreadyTicketed) => open({ title, check_id: cid, items, alreadyTicketed }) : undefined,
    }),
    [byKey, pid, cid, canTicket, open],
  )
  const created = (t: TicketDetail, skipped: number) => {
    setPreset(null)
    // the new ticket (and its sub-tickets) show on their differences at once
    const next = { ...byKey }
    for (const x of [t, ...t.subtickets]) if (x.diff_key) next[x.diff_key] = { number: x.number, key: x.key, status: x.status }
    setByKey(next)
    toast(t.subtickets.length ? `${t.key} created with ${t.subtickets.length} sub-tickets${skipped ? ` (${skipped} already had one)` : ''}` : `${t.key} created`)
  }
  return (
    <>
      <Workspace
        result={result}
        active={!preset}
        registerHandOff={registerHandOff}
        triage={triage}
        storageNote="Saved with this check in the project, on this computer."
        tickets={tickets}
      />
      {preset?.items ? (
        <FixListDialog
          pid={pid}
          checkId={cid}
          people={people}
          items={preset.items}
          title={preset.title ?? ''}
          alreadyTicketed={preset.alreadyTicketed}
          onClose={() => setPreset(null)}
          onCreated={created}
        />
      ) : (
        preset && <TicketDialog pid={pid} people={people} preset={preset} onClose={() => setPreset(null)} onCreated={created} />
      )}
    </>
  )
}

/** One saved check of a project: its progress while it runs, the failure, or the result to review. */
export function CheckView({ pid, cid }: { pid: string; cid: string }) {
  const go = useGo()
  const toast = useToast()
  const [view, setView] = useState<CheckViewT | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<JobProgress | null>(null)
  const [track, setTrack] = useState<ProgressTrack>(() => newTrack(5))
  const [handOff, setHandOff] = useState<HandOff | null>(null)

  const load = useCallback(
    (signal?: AbortSignal) =>
      getCheck(pid, cid, signal).then(
        (v) => {
          setView(v)
          setError(null)
        },
        (e) => {
          if ((e as Error).name !== 'AbortError') setError(e instanceof Error ? e.message : String(e))
        },
      ),
    [pid, cid],
  )

  useEffect(() => {
    const ac = new AbortController()
    void load(ac.signal)
    return () => ac.abort()
  }, [load])

  const c = view?.check
  const mode = view?.checked_kind === 'web' ? 'url' : 'docs'
  const kind = view?.checked_kind
  const aiReview = !!c?.options.ai_review
  const info = useMemo(() => (kind === undefined ? null : runInfo(kind === 'web' ? 'url' : 'docs', kind === 'web' ? null : (kind ?? 'docx'), aiReview)), [kind, aiReview])
  const jobId = c?.status === 'running' ? c.job_id : null

  // follow the running job; when it ends, read the saved check again (result, or why it stopped)
  useEffect(() => {
    if (!jobId || !info) return
    const ac = new AbortController()
    const names = info.names
    followJob(
      jobId,
      ac.signal,
      (p) => {
        setProgress(p)
        setTrack((t) => advance(t.details.length === names.length ? t : newTrack(names.length), names, p, Date.now()))
      },
      false,
    )
      .catch(() => undefined)
      .finally(() => {
        if (!ac.signal.aborted) void load()
      })
    return () => ac.abort()
  }, [jobId, info, load])

  const recheck = useCallback(async () => {
    if (!view) return
    const k = view.check
    try {
      const input =
        k.checked.type === 'version'
          ? { versionId: k.checked.id }
          : { targetId: k.checked.id, template: (k.options.template as 'auto' | 'none' | null) ?? null, aiScraper: k.options.ai_scraper }
      const r = await startCheck(pid, input, !!k.options.ai_review)
      go({ name: 'check', pid, cid: r.check.id })
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e))
    }
  }, [view, pid, toast])

  const crumbs = [
    { label: 'Companies', to: { name: 'companies' as const } },
    ...(view ? [{ label: view.project.company.name, to: { name: 'company' as const, coid: view.project.company.id } }] : []),
    { label: view?.project.name ?? '…', to: { name: 'project' as const, pid } },
    { label: c?.label ?? 'Check' },
  ]

  if (error || !view || !c || !info)
    return (
      <>
        <Header crumbs={crumbs} current={null} />
        <main className="screen">
          <div className="page">{error ? <div role="alert" className="field-err">{error}</div> : <p className="muted">Loading…</p>}</div>
        </main>
      </>
    )

  const stale = c.against !== view.sot
  /** The version checked here is now the source of truth itself: nothing to re-check. */
  const isSotNow = c.checked.type === 'version' && c.checked.id === view.sot
  const title = `${view.against_name ?? 'Source of truth'}  →  ${c.label}`

  if (c.status === 'running')
    return (
      <>
        <Header crumbs={crumbs} current={null} />
        <Progress
          title={title}
          names={info.names}
          progress={progress}
          track={track}
          startedAt={new Date(c.created).getTime()}
          hint={`This comparison keeps running on the server if you leave this page; the result is saved in the project. To stop it, delete the check on the project page. ${info.hint}`.trim()}
        />
      </>
    )

  if (c.status !== 'done' || !view.result) {
    let fv: FailedView
    const edit = mode === 'url' ? 'url' : 'files'
    if (c.status === 'cancelled') fv = { title: 'Comparison cancelled', message: 'It was stopped before it finished; nothing was saved.', details: '', edit }
    else if (c.status === 'interrupted') fv = { title: 'Comparison interrupted', message: c.error?.detail ?? 'The server restarted before it finished.', details: '', edit }
    else fv = failedView(new CompareError('job_failed', c.error?.detail ?? 'The comparison failed.', c.error?.status ?? null, 'job'), mode)
    return (
      <>
        <Header crumbs={crumbs} current={null} />
        <Failed
          view={fv}
          editLabel={c.checked.type === 'version' ? `Back to ${view.project.name}` : 'Compare something else'}
          onEdit={() => go(c.checked.type === 'version' ? { name: 'project', pid } : { name: 'compare', pid })}
          onRetry={() => void recheck()}
        />
      </>
    )
  }

  return (
    <>
      <Header crumbs={crumbs} current={null} files={filesOf(view.result)} onRerun={isSotNow ? null : () => void recheck()} handOff={handOff} />
      {stale && (
        <div className="stale-bar" role="status">
          This check was made against <b dir="auto">{view.against_name ?? 'an older version'}</b>, which is no longer the source of truth.{' '}
          {isSotNow ? (
            'The version checked here is the source of truth now.'
          ) : (
            <button type="button" className="btn-link small" onClick={() => void recheck()}>
              Re-check against the source of truth
            </button>
          )}
        </div>
      )}
      <div className="ws-host">
        <ServerWorkspace key={cid} pid={pid} cid={cid} result={view.result} view={view} registerHandOff={setHandOff} />
      </div>
    </>
  )
}
