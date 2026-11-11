import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/** False on the server and during hydration, true afterwards: the app renders in the browser only, as before. */
export function useIsClient(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false)
}
