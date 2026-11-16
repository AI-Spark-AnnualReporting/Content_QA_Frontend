'use client'
import type { Person, TeamPerson, TicketKind, TicketPriority, TicketStatus } from '@/lib/api'
import { ROLE_TEXT, TICKET_KIND_TEXT, TICKET_PRIORITY_TEXT, TICKET_STATUS_TEXT } from '@/lib/vocab'

export function StatusPill({ status }: { status: TicketStatus }) {
  return <span className={`spill tk-${status}`}>{TICKET_STATUS_TEXT[status]}</span>
}

export function PriorityPill({ priority }: { priority: TicketPriority }) {
  if (priority === 'medium') return null
  return <span className={`pill tk-pri-${priority}`}>{TICKET_PRIORITY_TEXT[priority]}</span>
}

export function KindPill({ kind }: { kind: TicketKind }) {
  return (
    <span className={`pill tk-kind-${kind}`} title={kind === 'website' ? 'Raised from a difference: the frontend team fixes the website' : 'A client change request: the content team edits the document'}>
      {TICKET_KIND_TEXT[kind]}
    </span>
  )
}

export function People({ people, none = 'Nobody yet' }: { people: Person[]; none?: string }) {
  if (!people.length) return <span className="muted">{none}</span>
  return (
    <span className="tk-people" dir="auto">
      {people.map((p) => p.name).join(', ')}
    </span>
  )
}

/** Tick the people who work on a ticket; the team the ticket is for comes first. */
export function PeoplePicker({
  people,
  value,
  onChange,
  disabled,
  kind,
}: {
  people: TeamPerson[]
  value: string[]
  onChange: (ids: string[]) => void
  disabled?: boolean
  /** website: the frontend team first; content: the content team first. */
  kind?: TicketKind
}) {
  const first = kind === 'content' ? 'content' : 'frontend'
  const team = people.filter((p) => p.role !== 'client').sort((a, b) => Number(b.role === first) - Number(a.role === first))
  if (!team.length) return <p className="muted">Nobody on the team can be given work yet.</p>
  return (
    <div className="tk-pick" role="group" aria-label="Assignees">
      {team.map((p) => (
        <label key={p.id} className="tk-pick-item" title={ROLE_TEXT[p.role]}>
          <input
            type="checkbox"
            checked={value.includes(p.id)}
            disabled={disabled}
            onChange={(e) => onChange(e.target.checked ? [...value, p.id] : value.filter((x) => x !== p.id))}
          />
          <span dir="auto">{p.name}</span>
          <span className="tk-pick-role">{ROLE_TEXT[p.role]}</span>
        </label>
      ))}
    </div>
  )
}

const TRACK: TicketStatus[] = ['open', 'in_progress', 'resolved', 'closed']

/** Where the ticket is in its life: open → in progress → done, to verify → closed. */
export function StatusTrack({ status }: { status: TicketStatus }) {
  const at = TRACK.indexOf(status)
  return (
    <ol className="tk-track" aria-label={`Status: ${TICKET_STATUS_TEXT[status]}`}>
      {TRACK.map((s, k) => (
        <li key={s} className={`tk-track-step ${k < at ? 'done' : k === at ? `now tk-track-${s}` : ''}`} aria-current={k === at ? 'step' : undefined}>
          <span className="tk-track-dot" aria-hidden>
            {k < at || (k === at && s === 'closed') ? '✓' : ''}
          </span>
          <span className="tk-track-label">{TICKET_STATUS_TEXT[s]}</span>
        </li>
      ))}
    </ol>
  )
}
