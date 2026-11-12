'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getMe, renewSession, signOut as apiSignOut, SIGNED_OUT, type Me, type Role } from '@/lib/api'
import { MOCK } from '@/lib/mockMode'

export interface AuthValue {
  /** undefined while the session is being read, null when nobody is signed in. */
  me: Me | null | undefined
  setMe: (me: Me | null) => void
  /** Your role in a company (null when you are not on its team). */
  roleIn: (companyId: string | null | undefined) => Role | null
  /** Read the session again (after a company was created or a role changed). */
  reload: () => void
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthValue>({ me: undefined, setMe: () => undefined, roleIn: () => null, reload: () => undefined, signOut: async () => undefined })

export const useAuth = () => useContext(Ctx)

/** The session renews itself well before the hour is up, so a save made while the page closes is never refused. */
const RENEW_MS = 40 * 60 * 1000

export function AuthProvider({ children }: { children: ReactNode }) {
  // mock data needs no backend and no sign-in
  const [me, setMe] = useState<Me | null | undefined>(MOCK ? null : undefined)

  const reload = useCallback(() => {
    if (MOCK) return
    getMe().then(setMe, () => setMe(null))
  }, [])

  useEffect(() => {
    if (MOCK) return
    reload()
    const out = () => setMe(null)
    window.addEventListener(SIGNED_OUT, out)
    const t = window.setInterval(() => void renewSession(), RENEW_MS)
    return () => {
      window.removeEventListener(SIGNED_OUT, out)
      window.clearInterval(t)
    }
  }, [reload])

  const value = useMemo<AuthValue>(
    () => ({
      me,
      setMe,
      reload,
      roleIn: (id) => me?.memberships.find((m) => m.company.id === id)?.role ?? null,
      signOut: async () => {
        try {
          await apiSignOut()
        } finally {
          setMe(null)
        }
      },
    }),
    [me, reload],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
