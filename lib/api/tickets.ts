import { apiUrl, call, json, post, put } from './client'
import type { Role } from './auth'

/** resolved = done, waiting for the content team to verify. */
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed'
/** website: raised from a difference, fixed by the frontend team; content: a client change request. */
export type TicketKind = 'website' | 'content'
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface Person {
  id: string
  name: string
}

/** Someone on the project's company team (who can be assigned). */
export interface TeamPerson extends Person {
  role: Role
}

export interface Ticket {
  id: string
  number: number
  /** "QA-12" */
  key: string
  kind: TicketKind
  title: string
  description: string
  status: TicketStatus
  priority: TicketPriority
  /** Number of the main ticket, on a sub-ticket. */
  parent: number | null
  check_id: string | null
  diff_key: string | null
  reporter: Person | null
  assignees: Person[]
  created: string
  updated: string
  /** Exact version of the ticket: sent back with an edit so two people do not overwrite each other. */
  rev: string
  subtasks: { total: number; closed: number }
  comments: number
  /** What the latest check of the same file or page found for this ticket's difference. */
  recheck: { still_there: boolean; check_id: string | null; sot_changed: boolean; at: string | null } | null
}

export interface TicketComment {
  id: string
  parent: string | null
  author: Person | null
  body: string
  deleted: boolean
  created: string
  edited: boolean
}

export interface TicketEvent {
  id: number
  action: string
  changes: Record<string, unknown>
  at: string
  by: Person | null
}

export interface TicketDetail extends Omit<Ticket, 'comments'> {
  subtickets: Ticket[]
  comments: TicketComment[]
  history: TicketEvent[]
  people: TeamPerson[]
  role: Role
}

/** On a check screen: the ticket of a difference. */
export interface TicketRef {
  number: number
  key: string
  status: TicketStatus
}

export interface NewTicket {
  title: string
  description?: string
  priority?: TicketPriority
  parent?: number
  check_id?: string
  diff_key?: string
  assignees?: string[]
}

export interface FixList {
  title: string
  description?: string
  priority?: TicketPriority
  check_id: string
  items: { diff_key: string; title: string; description: string }[]
  assignees?: string[]
}

const base = (pid: string) => apiUrl(`/projects/${pid}/tickets`)

export const listTickets = (pid: string, signal?: AbortSignal) => call<{ tickets: Ticket[]; people: TeamPerson[]; role: Role }>(base(pid), { signal })
export const myTickets = (signal?: AbortSignal) =>
  call<{ tickets: (Ticket & { project: { id: string; name: string; company: string } | null; why: 'work' | 'verify' })[] }>(apiUrl('/tickets/mine'), { signal }).then(
    (r) => r.tickets,
  )
export const getTicket = (pid: string, n: number, signal?: AbortSignal) => call<TicketDetail>(`${base(pid)}/${n}`, { signal })
export const createTicket = (pid: string, f: NewTicket) => call<TicketDetail>(base(pid), post(f))
export const createFixList = (pid: string, f: FixList) => call<{ ticket: TicketDetail; skipped: string[] }>(`${base(pid)}/fix-list`, post(f))
export const editTicket = (
  pid: string,
  n: number,
  f: { title?: string; description?: string; priority?: TicketPriority; expected_rev?: string },
) => call<TicketDetail>(`${base(pid)}/${n}`, json(f))
export const moveTicket = (pid: string, n: number, to: TicketStatus, comment = '') => call<TicketDetail>(`${base(pid)}/${n}/status`, post({ to, comment }))
export const setAssignees = (pid: string, n: number, user_ids: string[]) => call<TicketDetail>(`${base(pid)}/${n}/assignees`, put({ user_ids }))
export const addComment = (pid: string, n: number, body: string, parent?: string) => call<TicketDetail>(`${base(pid)}/${n}/comments`, post({ body, parent }))
export const editComment = (pid: string, n: number, id: string, body: string) => call<TicketDetail>(`${base(pid)}/${n}/comments/${id}`, json({ body }))
export const deleteComment = (pid: string, n: number, id: string) => call<TicketDetail>(`${base(pid)}/${n}/comments/${id}`, { method: 'DELETE' })
