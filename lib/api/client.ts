import { MOCK } from '@/lib/mockMode'

/** '/api/v1' on this server (next.config.ts forwards it to BACKEND_URL), or an absolute URL from NEXT_PUBLIC_API_BASE_URL. */
export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || '/api/v1').trim().replace(/\/+$/, '')
export const apiUrl = (path: string) => `${API_BASE}${path}`

/**
 * fetch() for every API call. Next's rewrite proxy answers a backend that is down with a plain-text
 * "500 Internal Server Error" where Vite's proxy answered 502. The backend answers every error with JSON, so a
 * 500 that is not JSON can only come from the proxy: it is read as 502 Bad Gateway, and every message stays as it was.
 */
export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  let res = await fetch(input, init)
  if (res.status === 401 && !MOCK && !input.includes('/auth/')) {
    // the session ran out: renew it once (one renewal for all requests waiting on it) and ask again
    if (await renewSession()) res = await fetch(input, init)
    if (res.status === 401) window.dispatchEvent(new Event(SIGNED_OUT))
  }
  if (res.status !== 500 || (res.headers.get('content-type') || '').toLowerCase().includes('json')) return res
  return new Response(res.body, { status: 502, statusText: 'Bad Gateway', headers: res.headers })
}

/** Fired on `window` when a request is refused for good with 401: the app shows the sign-in page. */
export const SIGNED_OUT = 'cqa-signed-out'

let renewing: Promise<boolean> | null = null

/** A new session from the refresh cookie; false when there is none (sign in again). */
export function renewSession(): Promise<boolean> {
  renewing ??= fetch(apiUrl('/auth/refresh'), { method: 'POST' })
    .then((r) => r.ok, () => false)
    .finally(() => {
      renewing = null
    })
  return renewing
}

export const UNREACHABLE = 'Could not reach the server. Is the backend running at http://127.0.0.1:8020?'
export const OLD_BACKEND =
  'The backend is running old code (no background comparisons). Restart it: press Ctrl+C in its terminal, run ' +
  'python main.py again, then compare again.'

export async function errorDetail(res: Response): Promise<string> {
  let detail = `${res.status} ${res.statusText}`
  try {
    const data = await res.json()
    if (data && typeof data.detail === 'string') detail = data.detail
    else if (data && data.detail) detail = JSON.stringify(data.detail)
  } catch {
    /* not JSON */
  }
  return detail
}

/** A failed project request: the server's message (in `detail`) and status. */
export class ApiError extends Error {
  status: number
  constructor(status: number, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await apiFetch(path, init)
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError(0, UNREACHABLE)
  }
  if (!res.ok) {
    const detail = await errorDetail(res)
    // FastAPI's own "Not Found" (no such route): a backend still running code from before projects
    if ((res.status === 404 || res.status === 405) && (detail === 'Not Found' || detail === 'Method Not Allowed'))
      throw new ApiError(404, OLD_BACKEND)
    throw new ApiError(res.status, detail)
  }
  return (await res.json()) as T
}

export const json = (body: unknown): RequestInit => ({ method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export const put = (body: unknown): RequestInit => ({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
