/** The query string the app was opened with (read once at load; empty on the server). */
export const PARAMS = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)
/** ?mock=1: sample data, no backend (quick compare only; projects need the backend). */
export const MOCK = PARAMS.get('mock') === '1'
/** Carried on every in-app URL, so ?mock=1&variant=... survives navigation and refresh. */
export const SEARCH = typeof window === 'undefined' ? '' : window.location.search
