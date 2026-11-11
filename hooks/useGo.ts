import { useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { href, type Route } from '@/lib/routes'

/** In-app navigation: go(route) pushes a history entry, go(route, true) replaces the current one. */
export function useGo(): (r: Route, replace?: boolean) => void {
  const router = useRouter()
  return useCallback((r: Route, replace = false) => (replace ? router.replace(href(r)) : router.push(href(r))), [router])
}
