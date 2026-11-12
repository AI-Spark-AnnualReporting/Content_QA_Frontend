'use client'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { AppCtx } from '@/contexts/AppContext'
import { AuthProvider } from '@/contexts/AuthContext'
import { ToastProvider } from '@/contexts/ToastContext'
import { useIsClient } from '@/hooks/useIsClient'
import { useTheme } from '@/hooks/useTheme'
import { getConfig, type AppConfig } from '@/lib/api'
import { MOCK } from '@/lib/mockMode'
import { MOCK_CONFIG } from '@/lib/mocks/mock'
import { href, parse } from '@/lib/routes'

/** App-wide state (theme, server config, toasts) and the `.app` frame every screen renders into. */
export function Providers({ children }: { children: ReactNode }) {
  const isClient = useIsClient()
  const pathname = usePathname()
  const router = useRouter()
  const [theme, toggleTheme] = useTheme()
  const [config, setConfig] = useState<AppConfig | null>(MOCK ? MOCK_CONFIG : null)
  useEffect(() => {
    if (MOCK) return
    const ac = new AbortController()
    getConfig(ac.signal).then(setConfig)
    return () => ac.abort()
  }, [])
  // mock data covers quick compare only (projects need the backend)
  useEffect(() => {
    if (MOCK && pathname !== '/quick') router.replace(href({ name: 'quick' }))
  }, [pathname, router])
  // links saved from the hash-routed app (#/projects/...) land on the same screen
  useEffect(() => {
    const h = window.location.hash
    if (h.startsWith('#/')) router.replace(href(parse(h)))
  }, [router])
  const ctx = useMemo(() => ({ theme, toggleTheme, config }), [theme, toggleTheme, config])
  if (!isClient) return null
  return (
    <AppCtx.Provider value={ctx}>
      <ToastProvider>
        <AuthProvider>
          <div className="app">
            {children}
            {MOCK && <span className="mock-flag">Mock data</span>}
          </div>
        </AuthProvider>
      </ToastProvider>
    </AppCtx.Provider>
  )
}
