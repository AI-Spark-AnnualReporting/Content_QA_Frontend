import { apiUrl, call, json, post, setToken } from './client'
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

/** What sign-in answers: the person, and the JWT the app keeps and sends as `Authorization: Bearer`. */
type SignedIn = Me & { access_token: string; token_type: 'bearer' }

/** Keep the new token; the screens get `Me` as before. */
function keep(r: SignedIn): Me {
  setToken(r.access_token)
  const { user, memberships, can_create_company } = r
  return { user, memberships, can_create_company }
}

export const getMe = (signal?: AbortSignal) => call<Me>(apiUrl('/auth/me'), { signal })
export const signIn = (email: string, password: string) => call<SignedIn>(apiUrl('/auth/login'), post({ email, password })).then(keep)
/** Change your own name, email or password (email and password need the current password). */
export const updateMe = (f: { name?: string; email?: string; new_password?: string; current_password?: string }) =>
  call<SignedIn>(apiUrl('/auth/me'), json(f)).then(keep)
/** Sign out: the token is forgotten here (a JWT cannot be taken back; it runs out by itself). */
export const signOut = () =>
  call<{ ok: boolean }>(apiUrl('/auth/logout'), { method: 'POST' }).finally(() => setToken(null))
/** Choose a password with an invite or reset link; signs the person in. */
export const acceptInvite = (f: { token: string; type: string; password: string; name: string }) =>
  call<SignedIn>(apiUrl('/auth/accept-invite'), post(f)).then(keep)
