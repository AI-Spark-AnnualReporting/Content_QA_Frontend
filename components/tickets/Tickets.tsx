'use client'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { can, getProject, listTickets, myTickets, type Project, type Role, type TeamPerson, type Ticket } from '@/lib/api'
import { Header } from '@/components/layout/Header'
import { Segmented } from '@/components/ui/primitives'
import { useAuth } from '@/contexts/AuthContext'
import { useGo } from '@/hooks/useGo'
import { ago, dayTime } from '@/lib/dates'
import { plural } from '@/lib/format'
import { href } from '@/lib/routes'
import { KindPill, People, PriorityPill, StatusPill } from './parts'
import { TicketDialog } from './TicketDialog'

type Show = 'open' | 'mine' | 'closed' | 'all'
const SHOW_TEXT: Record<Show, string> = { open: 'Open', mine: 'Assigned to me', closed: 'Closed', all: 'All' }

export function TicketRow({ t, pid, sub, project, change }: { t: Ticket; pid: string; sub?: boolean; project?: string; change?: ReactNode }) {
  return (
    <li className={`tk-row ${sub ? 'tk-row-sub' : ''} ${t.status === 'closed' ? 'tk-row-closed' : ''}`}>
      <Link className="tk-row-link" href={href({ name: 'ticket', pid, n: t.number })}>
        <span className="tk-key">{t.key}</span>
        <span className="tk-row-text">
          <span className="tk-title" dir="auto">
            {t.title}
          </span>
          {change}
        </span>
      </Link>
      <span className="tk-row-meta">
        {project && <span className="pill pill-outline" dir="auto">{project}</span>}
        {!sub && <KindPill kind={t.kind} />}
        <PriorityPill priority={t.priority} />
        {t.recheck && (
          <span className={`pill ${t.recheck.still_there ? 'd-fix' : 'd-ok'}`} title={`Latest check, ${dayTime(t.recheck.at)}`}>
            {t.recheck.still_there ? 'Still there' : 'Not found in latest check'}
          </span>
        )}
        {t.subtasks.total > 0 && (
          <span className="pill pill-page" title="Sub-tickets closed">
            {t.subtasks.closed}/{t.subtasks.total}
          </span>
        )}
        <People people={t.assignees} none="Unassigned" />
        <StatusPill status={t.status} />
        <span className="tk-when" title={dayTime(t.updated)}>
          {ago(t.updated)}
        </span>
      </span>
    </li>
  )
}

/** /projects/:pid/tickets : the project's tickets, main tickets with their sub-tickets under them. */
export function Tickets({ pid }: { pid: string }) {
  const go = useGo()
  const { me } = useAuth()
  const [project, setProject] = useState<Project | null>(null)
  const [list, setList] = useState<Ticket[] | null>(null)
  const [people, setPeople] = useState<TeamPerson[]>([])
  const [role, setRole] = useState<Role | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [show, setShow] = useState<Show>('open')
  const [creating, setCreating] = useState(false)

  const load = useCallback(
    (signal?: AbortSignal) =>
      Promise.all([listTickets(pid, signal), getProject(pid, signal)]).then(
        ([t, p]) => {
          setList(t.tickets)
          setPeople(t.people)
          setRole(t.role)
          setProject(p)
          setError(null)
        },
        (e) => {
          if ((e as Error).name !== 'AbortError') setError(e instanceof Error ? e.message : String(e))
        },
      ),
    [pid],
  )
  useEffect(() => {
    const ac = new AbortController()
    void load(ac.signal)
    return () => ac.abort()
  }, [load])

  const groups = useMemo(() => {
    if (!list) return []
    const uid = me?.user.id
    const keep = (t: Ticket) =>
      show === 'all' || (show === 'open' && t.status !== 'closed') || (show === 'closed' && t.status === 'closed') || (show === 'mine' && t.status !== 'closed' && t.assignees.some((a) => a.id === uid))
    const mains = list.filter((t) => t.parent == null)
    return mains
      .map((m) => ({ main: m, subs: list.filter((s) => s.parent === m.number).sort((a, b) => a.number - b.number) }))
      .map((g) => ({ ...g, subs: show === 'all' || show === 'open' || show === 'closed' ? g.subs : g.subs.filter(keep), hit: keep(g.main) || g.subs.some(keep) }))
      .filter((g) => g.hit)
  }, [list, show, me])

  const crumbs = [
    { label: 'Companies', to: { name: 'companies' as const } },
    ...(project ? [{ label: project.company.name, to: { name: 'company' as const, coid: project.company.id } }] : []),
    { label: project?.name ?? '…', to: { name: 'project' as const, pid } },
    { label: 'Tickets' },
  ]
  const nOpen = list?.filter((t) => t.parent == null && t.status !== 'closed').length ?? 0

  return (
    <>
      <Header crumbs={crumbs} current={null} />
      <main className="screen">
        <div className="page">
          <div className="page-head">
            <div className="page-head-main">
              <h1>Tickets</h1>
              <p>
                {list == null
                  ? 'Problems to fix, raised from the differences of a check or written by hand.'
                  : list.length === 0
                    ? 'No tickets yet. Website tickets are raised from the differences of a check; content tickets are client change requests.'
                    : `${plural(nOpen, 'open ticket')} · website tickets go to the frontend team and are verified by the content team re-running the check.`}
              </p>
            </div>
            {can(role, 'manage') && (
              <button type="button" className="btn btn-primary btn-lg" onClick={() => setCreating(true)} title="A client change request, for the content team">
                New content ticket
              </button>
            )}
          </div>
          {error ? (
            <div role="alert" className="field-err">
              {error}
            </div>
          ) : list == null ? (
            <p className="muted">Loading tickets…</p>
          ) : (
            list.length > 0 && (
              <>
                <div className="list-tools">
                  <Segmented value={show} label="Which tickets" onChange={setShow} options={(Object.keys(SHOW_TEXT) as Show[]).map((v) => ({ value: v, label: SHOW_TEXT[v] }))} />
                </div>
                {groups.length === 0 ? (
                  <p className="muted">No tickets here.</p>
                ) : (
                  <ul className="card tk-list">
                    {groups.map((g) => (
                      <li key={g.main.id} className="tk-group">
                        <ul>
                          <TicketRow t={g.main} pid={pid} />
                          {g.subs.map((s) => (
                            <TicketRow key={s.id} t={s} pid={pid} sub />
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )
          )}
        </div>
      </main>
      {creating && <TicketDialog pid={pid} people={people} onClose={() => setCreating(false)} onCreated={(t) => go({ name: 'ticket', pid, n: t.number })} />}
    </>
  )
}

/** /tickets : open tickets assigned to you, or waiting for your sign-off, in every company you are on. */
export function MyTickets() {
  const [list, setList] = useState<Awaited<ReturnType<typeof myTickets>> | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const ac = new AbortController()
    myTickets(ac.signal).then(setList, (e) => {
      if ((e as Error).name !== 'AbortError') setError(e instanceof Error ? e.message : String(e))
    })
    return () => ac.abort()
  }, [])
  return (
    <>
      <Header crumbs={[{ label: 'My tickets' }]} current="tickets" />
      <main className="screen">
        <div className="page">
          <div className="page-head">
            <div className="page-head-main">
              <h1>My tickets</h1>
              <p>Tickets assigned to you, and (content team) tickets marked done that wait for you to verify them.</p>
            </div>
          </div>
          {error ? (
            <div role="alert" className="field-err">
              {error}
            </div>
          ) : list == null ? (
            <p className="muted">Loading tickets…</p>
          ) : list.length === 0 ? (
            <div className="empty card">
              <h2>Nothing is waiting for you</h2>
              <p>Tickets show here when the project manager assigns you, or when a fix is marked done and needs verifying.</p>
            </div>
          ) : (
            (['verify', 'work'] as const).map(
              (why) =>
                list.some((t) => t.why === why) && (
                  <section key={why} className="tk-section">
                    <h2>{why === 'verify' ? 'To verify: re-run the check, then close or reopen' : 'Assigned to you'}</h2>
                    <ul className="card tk-list">
                      {list
                        .filter((t) => t.why === why)
                        .map((t) => (
                          <TicketRow key={t.id} t={t} pid={t.project?.id ?? ''} project={t.project ? `${t.project.company} · ${t.project.name}` : undefined} />
                        ))}
                    </ul>
                  </section>
                ),
            )
          )}
        </div>
      </main>
    </>
  )
}
