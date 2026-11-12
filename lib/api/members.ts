import { apiUrl, call, json, post } from './client'
import type { Role } from './auth'

export interface Member {
  id: string
  email: string
  name: string
  role: Role
  status: 'active' | 'disabled'
  /** Invited, but the invite link was never used. */
  pending: boolean
  added: string
}

const base = (coid: string) => apiUrl(`/companies/${coid}/members`)

export const listMembers = (coid: string, signal?: AbortSignal) => call<{ members: Member[]; role: Role }>(base(coid), { signal })
/** `invite_link` is null when the person already had an account (they were simply added), or when a password was
 * given (`password_set`: they can sign in at once, no email needed). */
export const inviteMember = (coid: string, f: { email: string; role: Role; name: string; password?: string }) =>
  call<{ member: Member; invite_link: string | null; password_set: boolean }>(base(coid), post(f))
/** Give a team member a new password: they can sign in with it at once. */
export const setMemberPassword = (coid: string, uid: string, password: string) => call<{ ok: boolean }>(`${base(coid)}/${uid}/password`, post({ password }))
export const setMemberRole = (coid: string, uid: string, role: Role) => call<Member>(`${base(coid)}/${uid}`, json({ role }))
export const removeMember = (coid: string, uid: string) => call<{ deleted: string }>(`${base(coid)}/${uid}`, { method: 'DELETE' })
/** A fresh invite link (while unused) or a password-reset link. */
export const memberLink = (coid: string, uid: string) => call<{ link: string; kind: 'invite' | 'recovery' }>(`${base(coid)}/${uid}/link`, { method: 'POST' })
