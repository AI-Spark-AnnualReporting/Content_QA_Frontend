import { apiUrl, call, json, post } from './client'
import type { CompanyRef } from './companies'

/** A person's role in one company (the content accuracy workflow). Clients do not sign in. */
export type Role = 'pm' | 'content' | 'frontend' | 'client'

/** The roles a team member can be given. */
export const ROLES: Role[] = ['pm', 'content', 'frontend']

/** What a role may do; the server decides the same way (access_service.CAN). */
const CAN = {
  read: ['pm', 'content', 'frontend'],
  comment: ['pm', 'content', 'frontend'],
  check: ['pm', 'content'],
  verify: ['pm', 'content'],
  decide: ['pm'],
  manage: ['pm'],
} as const

export type Ability = keyof typeof CAN

export const can = (role: Role | null | undefined, what: Ability) => !!role && (CAN[what] as readonly string[]).includes(role)

export interface User {
  id: string
  email: string
  name: string
}

export interface Me {
  user: User
  memberships: { company: CompanyRef; role: Role }[]
  can_create_company: boolean
}

export const getMe = (signal?: AbortSignal) => call<Me>(apiUrl('/auth/me'), { signal })
export const signIn = (email: string, password: string) => call<Me>(apiUrl('/auth/login'), post({ email, password }))
/** Change your own name, email or password (email and password need the current password). */
export const updateMe = (f: { name?: string; email?: string; new_password?: string; current_password?: string }) => call<Me>(apiUrl('/auth/me'), json(f))
export const signOut = () => call<{ ok: boolean }>(apiUrl('/auth/logout'), { method: 'POST' })
/** Choose a password with an invite or reset link; signs the person in. */
export const acceptInvite = (f: { token: string; type: string; password: string; name: string }) => call<Me>(apiUrl('/auth/accept-invite'), post(f))
