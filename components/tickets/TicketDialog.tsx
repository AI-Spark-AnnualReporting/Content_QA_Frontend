'use client'
import { useState } from 'react'
import { ApiError, createFixList, createTicket, type TeamPerson, type TicketDetail, type TicketPriority } from '@/lib/api'
import { Dialog } from '@/components/ui/dialog'
import { plural } from '@/lib/format'
import { TICKET_PRIORITY_TEXT } from '@/lib/vocab'
import { PeoplePicker } from './parts'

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
  /** A fix list: one website ticket with a sub-ticket per item. */
  items?: { diff_key: string; title: string; description: string }[]
}

/** New ticket (project manager): a website ticket from a difference, a fix list, a content ticket for a client
 * change request, or a sub-ticket. */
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
  const items = preset?.items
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
      if (items && preset?.check_id) {
        const r = await createFixList(pid, { ...common, check_id: preset.check_id, items })
        onCreated(r.ticket, r.skipped.length)
      } else {
        onCreated(await createTicket(pid, { ...common, parent: preset?.parent, check_id: preset?.check_id, diff_key: preset?.diff_key }), 0)
      }
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : String(x))
      setBusy(false)
    }
  }

  const heading = items ? 'Create website tickets from the fix list' : sub ? 'New sub-ticket' : kind === 'website' ? 'New website ticket' : 'New content ticket'
  return (
    <Dialog title={heading} onClose={onClose} wide>
      <form className="dlg-form" onSubmit={(e) => void submit(e)}>
        {items ? (
          <p className="dlg-text">
            One ticket for the whole list, with <b>{plural(items.length, 'sub-ticket')}</b>: one for each item. The people you pick (usually the frontend team) are assigned to every sub-ticket. When they mark one done, the content team re-runs the check to verify it.
          </p>
        ) : (
          !sub &&
          kind === 'content' && <p className="dlg-text">A client change request: the content team edits the original document and uploads a new version.</p>
        )}
        <label className="fld">
          <span>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} dir="auto" required />
        </label>
        <label className="fld">
          <span>{items ? 'Note for the whole list (optional)' : 'Description'}</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={items ? 3 : 6} dir="auto" />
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
          <span>{items ? 'Who fixes them' : 'Who works on it'}</span>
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
            {busy ? 'Creating…' : items ? `Create ${plural(items.length + 1, 'ticket')}` : 'Create ticket'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
