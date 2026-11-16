'use client'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import {
  addComment,
  ApiError,
  can,
  deleteComment,
  editComment,
  editTicket,
  getProject,
  getTicket,
  moveTicket,
  setAssignees,
  type Project,
  type TicketDetail,
  type TicketPriority,
  type TicketStatus,
} from '@/lib/api'
import { Dialog } from '@/components/ui/dialog'
import { Header } from '@/components/layout/Header'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { ago, dayTime } from '@/lib/dates'
import { href } from '@/lib/routes'
import { TICKET_MOVES, TICKET_PRIORITY_TEXT, TICKET_STATUS_TEXT, ticketEventText } from '@/lib/vocab'
import { KindPill, People, PeoplePicker, PriorityPill, StatusTrack } from './parts'
import { useDifference } from './useDifference'
import { ChangeLine, WhatToFix } from './WhatToFix'
import { TicketDialog } from './TicketDialog'
import { TicketRow } from './Tickets'

const PRIORITIES: TicketPriority[] = ['low', 'medium', 'high', 'urgent']

function EditDialog({ pid, t, onClose, onSaved }: { pid: string; t: TicketDetail; onClose: () => void; onSaved: (t: TicketDetail) => void }) {
  const [title, setTitle] = useState(t.title)
  const [description, setDescription] = useState(t.description)
  const [priority, setPriority] = useState(t.priority)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      onSaved(
        await editTicket(pid, t.number, {
          title: title.trim(),
          description: description.trim(),
          priority,
          expected_rev: t.rev,
        }),
      )
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : String(x))
      setBusy(false)
    }
  }
  return (
    <Dialog title={`Edit ${t.key}`} onClose={onClose} wide>
      <form className="dlg-form" onSubmit={(e) => void submit(e)}>
        <label className="fld">
          <span>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} dir="auto" required />
        </label>
        <label className="fld">
          <span>Description</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={8} dir="auto" />
        </label>
        <label className="fld tk-fld-narrow">
          <span>Priority</span>
          <select value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {TICKET_PRIORITY_TEXT[p]}
              </option>
            ))}
          </select>
        </label>
        {err && (
          <div role="alert" className="field-err">
            {err}
          </div>
        )}
        <div className="dlg-actions">
          <button type="button" className="btn btn-lg" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-lg btn-primary" disabled={busy || !title.trim()}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function AssignDialog({ pid, t, onClose, onSaved }: { pid: string; t: TicketDetail; onClose: () => void; onSaved: (t: TicketDetail) => void }) {
  const [ids, setIds] = useState(t.assignees.map((a) => a.id))
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // someone assigned earlier who has since left the team stays listed, so they can be unticked
  const people = [...t.people, ...t.assignees.filter((a) => !t.people.some((p) => p.id === a.id)).map((a) => ({ ...a, role: 'frontend' as const }))]
  return (
    <Dialog title={`Who works on ${t.key}`} onClose={onClose}>
      <PeoplePicker people={people} value={ids} onChange={setIds} disabled={busy} kind={t.kind} />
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
          onClick={() => {
            setBusy(true)
            setAssignees(pid, t.number, ids).then(onSaved, (x) => {
              setErr(x instanceof ApiError ? x.message : String(x))
              setBusy(false)
            })
          }}
        >
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </Dialog>
  )
}

/** /projects/:pid/tickets/:n : one ticket with its sub-tickets, people, sign-off, comments and history. */
export function TicketView({ pid, n }: { pid: string; n: number }) {
  const { me } = useAuth()
  const toast = useToast()
  const [t, setT] = useState<TicketDetail | null>(null)
  const [project, setProject] = useState<Project | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState<'edit' | 'assign' | 'sub' | null>(null)
  const [text, setText] = useState('')
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null)

  const load = useCallback(
    (signal?: AbortSignal) =>
      Promise.all([getTicket(pid, n, signal), getProject(pid, signal)]).then(
        ([ticket, p]) => {
          setT(ticket)
          setProject(p)
          setError(null)
        },
        (e) => {
          if ((e as Error).name !== 'AbortError') setError(e instanceof Error ? e.message : String(e))
        },
      ),
    [pid, n],
  )
  useEffect(() => {
    const ac = new AbortController()
    void load(ac.signal)
    return () => ac.abort()
  }, [load])

  /** Run a change; the server answers with the whole ticket, or says why not. */
  const act = (work: () => Promise<TicketDetail>, done?: string) => {
    setBusy(true)
    work()
      .then(
        (v) => {
          setT(v)
          if (done) toast(done)
        },
        (x) => toast(x instanceof ApiError ? x.message : String(x)),
      )
      .finally(() => setBusy(false))
  }

  const diff = useDifference(pid, t && (t.diff_key || t.subtickets.some((x) => x.diff_key)) ? t.check_id : null)
  const parentNo = t?.parent ?? null
  const [parentTitle, setParentTitle] = useState<string | null>(null)
  useEffect(() => {
    if (parentNo == null) return
    const ac = new AbortController()
    getTicket(pid, parentNo, ac.signal).then(
      (p) => setParentTitle(p.title),
      () => undefined,
    )
    return () => ac.abort()
  }, [pid, parentNo])

  const crumbs = [
    { label: 'Companies', to: { name: 'companies' as const } },
    ...(project ? [{ label: project.company.name, to: { name: 'company' as const, coid: project.company.id } }] : []),
    { label: project?.name ?? '…', to: { name: 'project' as const, pid } },
    { label: 'Tickets', to: { name: 'tickets' as const, pid } },
    { label: t?.key ?? `QA-${n}` },
  ]
  if (error || !t)
    return (
      <>
        <Header crumbs={crumbs} current={null} />
        <main className="screen">
          <div className="page">{error ? <div role="alert" className="field-err">{error}</div> : <p className="muted">Loading the ticket…</p>}</div>
        </main>
      </>
    )

  const uid = me?.user.id
  const manage = can(t.role, 'manage')
  const assigned = t.assignees.some((a) => a.id === uid)
  const mayComment = can(t.role, 'comment')
  const moves = TICKET_MOVES.filter(
    (m) => m.from === t.status && (m.who === 'work' ? assigned || manage : m.who === 'verify' ? can(t.role, 'verify') : manage),
  )
  const move = (to: TicketStatus) => act(() => moveTicket(pid, n, to))
  /** A website ticket marked done waits for the content team to re-run the check of the same file or page. */
  const toVerify = t.status === 'resolved' && t.kind === 'website' && can(t.role, 'verify')
  const openSubs = t.subtasks.total - t.subtasks.closed
  const isFixList = t.parent == null && t.subtickets.length > 0
  const ready = diff.status === 'ready' ? diff : null
  const row = ready && t.diff_key ? ready.byKey.get(t.diff_key) : undefined
  const checkHref = t.check_id ? href({ name: 'check', pid, cid: t.check_id }) : null
  const noun = ready?.m.nouns.noun ?? (t.kind === 'website' ? 'page' : 'document')

  // who acts now, in a sentence, before the buttons
  const working = t.status === 'open' || t.status === 'in_progress'
  const names = t.assignees.map((a) => (a.id === uid ? 'you' : a.name))
  let nextHead: string
  let nextText: ReactNode = null
  if (working) {
    if (assigned) {
      nextHead = t.status === 'open' ? 'This is yours to fix' : 'You are fixing this'
      nextText =
        t.kind === 'website'
          ? isFixList
            ? 'Work through the sub-tickets; each one is verified on its own.'
            : `When the ${noun} reads exactly like the approved text, mark it done. The content team then re-runs the check.`
          : 'When the new version of the document is uploaded, mark it done.'
    } else if (!t.assignees.length) {
      nextHead = 'Nobody is on it yet'
      nextText = manage ? 'Assign someone so the work can start.' : 'The project manager assigns it.'
    } else {
      nextHead = `Waiting on ${names.join(', ')}`
      nextText = t.status === 'in_progress' ? 'Work has started.' : 'Not started yet.'
    }
  } else if (t.status === 'resolved') {
    nextHead = toVerify ? 'Verify the fix' : can(t.role, 'verify') ? 'Check the new version' : 'Done, waiting to be verified'
    nextText = toVerify
      ? 'Re-run the check of the same page or file: if the difference is gone the ticket closes by itself; if it is still there it reopens.'
      : can(t.role, 'verify')
        ? 'Close it if the change is in, or reopen it.'
        : 'The content team re-runs the check. Fixed items close by themselves.'
  } else {
    nextHead = 'Closed'
    nextText = 'Nothing left to do.'
  }

  return (
    <>
      <Header crumbs={crumbs} current={null} />
      <main className="screen">
        <div className="page tk-page">
          <div className="page-head tk-head">
            <div className="page-head-main">
              <div className="title-row">
                <span className="tk-key tk-key-lg">{t.key}</span>
                <KindPill kind={t.kind} />
                <PriorityPill priority={t.priority} />
                {isFixList && <span className="pill pill-outline">Fix list</span>}
              </div>
              <h1 dir="auto">{t.title}</h1>
              {t.parent != null && (
                <p className="tk-parent">
                  Part of{' '}
                  <Link className="btn-link" href={href({ name: 'ticket', pid, n: t.parent })}>
                    QA-{t.parent}
                    {parentTitle ? ` · ${parentTitle}` : ''}
                  </Link>
                </p>
              )}
            </div>
            {manage && (
              <div className="page-head-actions">
                <button type="button" className="btn btn-lg" onClick={() => setDialog('edit')}>
                  Edit
                </button>
              </div>
            )}
          </div>

          <StatusTrack status={t.status} />

          {t.recheck && (
            <div className={`tk-banner ${t.recheck.still_there ? 'tk-banner-bad' : 'tk-banner-good'}`} role="status">
              <b>{t.recheck.still_there ? 'Still there in the latest check.' : 'Not found in the latest check.'}</b>{' '}
              {t.recheck.still_there
                ? 'The same file or page was checked again and this difference is still in it, so a ticket marked done was reopened.'
                : 'The same file or page was checked again and this exact difference is gone, so a ticket marked done was closed. If a different wrong text replaced it, the check shows that as a new difference.'}
              {t.recheck.sot_changed && ' The source of truth changed between the two checks.'}{' '}
              {t.recheck.check_id && (
                <Link className="btn-link" href={href({ name: 'check', pid, cid: t.recheck.check_id })}>
                  Open that check
                </Link>
              )}{' '}
              <span className="muted">{ago(t.recheck.at)}</span>
            </div>
          )}

          <div className="tk-cols">
            <div className="tk-main">
              {row && ready && checkHref ? (
                <>
                  <WhatToFix m={ready.m} r={row} note={ready.notes[row.key] ?? ''} url={ready.url} label={ready.label} checkHref={checkHref} />
                  {t.description && (
                    <details className="tk-raw">
                      <summary>Ticket text</summary>
                      <p className="tk-desc" dir="auto">
                        {t.description}
                      </p>
                    </details>
                  )}
                </>
              ) : t.diff_key && diff.status === 'loading' ? (
                <section className="card tk-fix tk-fix-loading" aria-busy="true">
                  <span className="tk-fix-eyebrow">What to fix</span>
                  <span className="tk-skel tk-skel-h" />
                  <div className="tk-fix-panes">
                    <span className="tk-skel tk-skel-box" />
                    <span className="tk-skel tk-skel-box" />
                  </div>
                </section>
              ) : (
                (t.description || !isFixList) && (
                  <section className="card tk-card">
                    <h2>{t.kind === 'content' ? 'Request' : isFixList ? 'About this fix list' : 'Description'}</h2>
                    {t.diff_key && diff.status !== 'none' && (
                      <p className="small-hint">The check this came from is no longer available, so this is the text saved with the ticket.</p>
                    )}
                    {t.description ? (
                      <p className="tk-desc" dir="auto">
                        {t.description}
                      </p>
                    ) : (
                      <p className="muted">No description.</p>
                    )}
                    {checkHref && (
                      <Link className="btn-link small" href={checkHref}>
                        Open the check it was raised from
                      </Link>
                    )}
                  </section>
                )
              )}

              {t.parent == null && (t.subtickets.length > 0 || manage) && (
                <section className="tk-section">
                  <div className="tk-section-head">
                    <h2>
                      Sub-tickets{' '}
                      {t.subtickets.length > 0 && (
                        <span className="muted">
                          {t.subtasks.closed} of {t.subtasks.total} closed
                        </span>
                      )}
                    </h2>
                    {manage && t.status !== 'closed' && (
                      <button type="button" className="btn btn-sm" onClick={() => setDialog('sub')}>
                        Add sub-ticket
                      </button>
                    )}
                  </div>
                  {t.subtasks.total > 0 && (
                    <div className="tk-progress" role="progressbar" aria-valuemin={0} aria-valuemax={t.subtasks.total} aria-valuenow={t.subtasks.closed} aria-label="Sub-tickets closed">
                      {(['closed', 'resolved', 'in_progress', 'open'] as const).map((s) => {
                        const k = t.subtickets.filter((x) => x.status === s).length
                        return k ? <span key={s} className={`tk-progress-${s}`} style={{ flexGrow: k }} title={`${k} ${TICKET_STATUS_TEXT[s].toLowerCase()}`} /> : null
                      })}
                    </div>
                  )}
                  {t.subtasks.total > 0 && (
                    <p className="tk-legend">
                      {(['closed', 'resolved', 'in_progress', 'open'] as const).map((st) => {
                        const k = t.subtickets.filter((x) => x.status === st).length
                        return k ? (
                          <span key={st}>
                            <i className={`tk-progress-${st}`} aria-hidden />
                            {k} {TICKET_STATUS_TEXT[st].toLowerCase()}
                          </span>
                        ) : null
                      })}
                    </p>
                  )}
                  {t.subtickets.length > 0 && (
                    <ul className="card tk-list">
                      {t.subtickets.map((s) => {
                        const sr = ready && s.diff_key ? ready.byKey.get(s.diff_key) : undefined
                        return <TicketRow key={s.id} t={s} pid={pid} sub change={sr && ready ? <ChangeLine m={ready.m} r={sr} /> : undefined} />
                      })}
                    </ul>
                  )}
                </section>
              )}

              <section className="tk-section">
                <h2>
                  Comments {t.comments.length > 0 && <span className="muted">{t.comments.length}</span>}
                </h2>
                {t.comments.length === 0 && <p className="muted">No comments yet. Questions about this fix go here.</p>}
                <ul className="tk-comments">
                  {t.comments.map((c) => (
                    <li key={c.id} className={`card tk-comment ${c.parent ? 'tk-comment-reply' : ''}`}>
                      <div className="tk-comment-head">
                        <span className="tk-avatar" aria-hidden>
                          {(c.author?.name ?? '?').charAt(0).toUpperCase()}
                        </span>
                        <b dir="auto">{c.author?.name ?? 'Someone'}</b>
                        <span className="muted" title={dayTime(c.created)}>
                          {ago(c.created)}
                          {c.edited && ' · edited'}
                        </span>
                        {!c.deleted && mayComment && (c.author?.id === uid || manage) && (
                          <span className="tk-comment-acts">
                            {c.author?.id === uid && (
                              <button type="button" className="btn-quiet" onClick={() => setEditing({ id: c.id, body: c.body })}>
                                Edit
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-quiet"
                              onClick={() => {
                                if (window.confirm('Delete this comment?')) act(() => deleteComment(pid, n, c.id))
                              }}
                            >
                              Delete
                            </button>
                          </span>
                        )}
                      </div>
                      {c.deleted ? (
                        <p className="muted">This comment was deleted.</p>
                      ) : editing?.id === c.id ? (
                        <form
                          className="tk-comment-form"
                          onSubmit={(e) => {
                            e.preventDefault()
                            const body = editing.body.trim()
                            if (!body) return
                            setEditing(null)
                            act(() => editComment(pid, n, c.id, body))
                          }}
                        >
                          <textarea value={editing.body} onChange={(e) => setEditing({ id: c.id, body: e.target.value })} rows={3} dir="auto" aria-label="Comment" />
                          <div className="dlg-actions">
                            <button type="button" className="btn btn-sm" onClick={() => setEditing(null)}>
                              Cancel
                            </button>
                            <button type="submit" className="btn btn-sm btn-primary" disabled={!editing.body.trim()}>
                              Save
                            </button>
                          </div>
                        </form>
                      ) : (
                        <p className="tk-desc" dir="auto">
                          {c.body}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
                {mayComment && (
                  <form
                    className={`tk-comment-form ${text ? 'tk-comment-form-open' : ''}`}
                    onSubmit={(e) => {
                      e.preventDefault()
                      const body = text.trim()
                      if (!body) return
                      setText('')
                      act(() => addComment(pid, n, body))
                    }}
                  >
                    <textarea value={text} onChange={(e) => setText(e.target.value)} rows={text ? 3 : 1} placeholder="Write a comment…" aria-label="New comment" dir="auto" />
                    {text && (
                      <div className="dlg-actions">
                        <button type="button" className="btn btn-sm" onClick={() => setText('')}>
                          Cancel
                        </button>
                        <button type="submit" className="btn btn-sm btn-primary" disabled={busy || !text.trim()}>
                          Comment
                        </button>
                      </div>
                    )}
                  </form>
                )}
              </section>
            </div>

            <aside className="tk-side">
              <section className={`card tk-card tk-next tk-next-${t.status}`}>
                <span className="tk-fix-eyebrow">Next step</span>
                <h2>{nextHead}</h2>
                {nextText && <p className="tk-next-text">{nextText}</p>}
                {toVerify && checkHref && (
                  <Link className="btn btn-primary btn-lg" href={checkHref}>
                    Open the check to re-run it
                  </Link>
                )}
                {moves.map((m, k) => (
                  <button key={m.to} type="button" className={`btn btn-lg ${k === 0 && !toVerify ? 'btn-primary' : ''}`} disabled={busy} onClick={() => move(m.to)}>
                    {m.label}
                  </button>
                ))}
                {manage && working && !t.assignees.length && (
                  <button type="button" className={`btn btn-lg ${moves.length ? '' : 'btn-primary'}`} onClick={() => setDialog('assign')}>
                    Assign someone
                  </button>
                )}
                {openSubs > 0 && t.status !== 'closed' && (
                  <p className="small-hint">{openSubs === 1 ? '1 sub-ticket is' : `${openSubs} sub-tickets are`} still open: this ticket closes when they all are.</p>
                )}
              </section>
              <section className="card tk-card">
                <dl className="proj-facts tk-facts">
                  <dt>Working on it</dt>
                  <dd>
                    <People people={t.assignees} />
                    {manage && (
                      <button type="button" className="btn-link small" onClick={() => setDialog('assign')}>
                        Change
                      </button>
                    )}
                  </dd>
                  <dt>Raised by</dt>
                  <dd dir="auto">{t.reporter?.name ?? 'Someone'}</dd>
                  <dt>Created</dt>
                  <dd title={dayTime(t.created)}>{ago(t.created)}</dd>
                  <dt>Updated</dt>
                  <dd title={dayTime(t.updated)}>{ago(t.updated)}</dd>
                  {checkHref && (
                    <>
                      <dt>From check</dt>
                      <dd dir="auto">
                        <Link className="btn-link" href={checkHref}>
                          {ready?.label ?? 'Open'}
                        </Link>
                      </dd>
                    </>
                  )}
                </dl>
              </section>
              <section className="card tk-card">
                <h2>History</h2>
                <ol className="tk-history tk-timeline">
                  {t.history.map((h) => (
                    <li key={h.id}>
                      <span>
                        {h.action === 'ticket.rechecked' ? (
                          ticketEventText(h.action, h.changes).replace(/^./, (c) => c.toUpperCase())
                        ) : (
                          <>
                            <b dir="auto">{h.by?.name ?? 'The system'}</b> {ticketEventText(h.action, h.changes)}
                          </>
                        )}
                      </span>
                      <span className="muted" title={dayTime(h.at)}>
                        {ago(h.at)}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            </aside>
          </div>
        </div>
      </main>
      {dialog === 'edit' && (
        <EditDialog
          pid={pid}
          t={t}
          onClose={() => setDialog(null)}
          onSaved={(v) => {
            setT(v)
            setDialog(null)
          }}
        />
      )}
      {dialog === 'assign' && (
        <AssignDialog
          pid={pid}
          t={t}
          onClose={() => setDialog(null)}
          onSaved={(v) => {
            setT(v)
            setDialog(null)
          }}
        />
      )}
      {dialog === 'sub' && (
        <TicketDialog
          pid={pid}
          people={t.people}
          preset={{ parent: t.number, kind: t.kind }}
          onClose={() => setDialog(null)}
          onCreated={() => {
            setDialog(null)
            void load()
          }}
        />
      )}
    </>
  )
}
