'use client'
import { useState } from 'react'
import { ApiError, createTicket, type TeamPerson, type TicketDetail, type TicketPriority } from '@/lib/api'
import { Dialog } from '@/components/ui/dialog'
import { TICKET_PRIORITY_TEXT } from '@/lib/vocab'
import { PeoplePicker } from './parts'
import type { TicketItem } from '@/components/results/Workspace'

const PRIORITIES: TicketPriority[] = ['low', 'medium', 'high', 'urgent']

export interface TicketPreset {
  title?: string
  description?: string
  /** The difference the ticket is raised from (a website ticket). */
  check_id?: string
  diff_key?: string
  /** Number of the main ticket: the new one is its sub-ticket. */
  parent?: number
  /** The kind of the main ticket, for a sub-ticket. */
  kind?: 'website' | 'content'
  /** A fix list: one website ticket with a sub-ticket per item (shown by FixListDialog). */
  items?: TicketItem[]
  /** Fix list items left out because they already have a ticket. */
  alreadyTicketed?: number
}

/** New ticket (project manager): a website ticket from a difference, a content ticket for a client change request,
 * or a sub-ticket. A fix list has its own dialog (FixListDialog). */
export function TicketDialog({
  pid,
  people,
  preset,
  onClose,
  onCreated,
}: {
  pid: string
  people: TeamPerson[]
  preset?: TicketPreset
  onClose: () => void
  onCreated: (t: TicketDetail, skipped: number) => void
}) {
  const sub = preset?.parent != null
  const kind = preset?.check_id ? 'website' : (preset?.kind ?? 'content')
  const [title, setTitle] = useState(preset?.title ?? '')
  const [description, setDescription] = useState(preset?.description ?? '')
  const [priority, setPriority] = useState<TicketPriority>('medium')
  const [assignees, setAssignees] = useState<string[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const ready = !!title.trim() && !busy

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    setErr(null)
    const common = { title: title.trim(), description: description.trim(), priority, assignees }
    try {
      onCreated(await createTicket(pid, { ...common, parent: preset?.parent, check_id: preset?.check_id, diff_key: preset?.diff_key }), 0)
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : String(x))
      setBusy(false)
    }
  }

  const heading = sub ? 'New sub-ticket' : kind === 'website' ? 'New website ticket' : 'New content ticket'
  return (
    <Dialog title={heading} onClose={onClose} wide>
      <form className="dlg-form" onSubmit={(e) => void submit(e)}>
        {!sub && kind === 'content' && <p className="dlg-text">A client change request: the content team edits the original document and uploads a new version.</p>}
        <label className="fld">
          <span>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} dir="auto" required />
        </label>
        <label className="fld">
          <span>Description</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={6} dir="auto" />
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
        <div className="fld">
          <span>Who works on it</span>
          <PeoplePicker people={people} value={assignees} onChange={setAssignees} disabled={busy} kind={kind} />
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
          <button type="submit" className="btn btn-lg btn-primary" disabled={!ready}>
            {busy ? 'Creating…' : 'Create ticket'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
