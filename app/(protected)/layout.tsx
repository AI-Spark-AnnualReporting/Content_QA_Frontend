'use client'
import { useEffect, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { MOCK } from '@/lib/mockMode'
import { href } from '@/lib/routes'

/** Every screen of the app needs a signed-in person (mock data does not). It keeps no state of its own. */
export default function ProtectedLayout({ children }: { children: ReactNode }) {
  const { me } = useAuth()
  const router = useRouter()
  useEffect(() => {
    if (!MOCK && me === null) router.replace(href({ name: 'login' }))
  }, [me, router])
  if (MOCK) return <>{children}</>
  if (!me) return null
  return <>{children}</>
}
