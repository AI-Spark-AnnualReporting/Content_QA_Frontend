'use client'
import { createContext, useContext } from 'react'
import type { Theme } from '@/hooks/useTheme'
import type { AppConfig } from '@/lib/api'

export { PARAMS, MOCK } from '@/lib/mockMode'

export interface AppCtxValue {
  theme: Theme
  toggleTheme: () => void
  /** GET /api/config; null while loading or when the server cannot be reached. */
  config: AppConfig | null
}

export const AppCtx = createContext<AppCtxValue>({ theme: 'light', toggleTheme: () => {}, config: null })

export function useApp(): AppCtxValue {
  return useContext(AppCtx)
}
