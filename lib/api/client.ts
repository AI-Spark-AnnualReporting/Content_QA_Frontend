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
  const res = await fetch(input, withToken(init))
  // the token ran out or was refused: forget it and show the sign-in page (a wrong password at sign-in, or a used
  // link, is only an error on its own form)
  if (res.status === 401 && !MOCK && !/\/auth\/(login|accept-invite)$/.test(input)) {
    setToken(null)
    window.dispatchEvent(new Event(SIGNED_OUT))
  }
  if (res.status !== 500 || (res.headers.get('content-type') || '').toLowerCase().includes('json')) return res
  return new Response(res.body, { status: 502, statusText: 'Bad Gateway', headers: res.headers })
}

/** Fired on `window` when a request is refused with 401: the app shows the sign-in page. */
export const SIGNED_OUT = 'cqa-signed-out'

// ---------- the sign-in token (a JWT from /auth/login, kept in this browser as Centriton does) ----------

const TOKEN_KEY = 'cqa_token'

/** The stored sign-in token, or null (none, or storage is blocked). */
export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

/** Keep a new token, or forget it (null). */
export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* storage blocked: the token lasts for this page only (requests without it get 401) */
  }
}

/** The request with `Authorization: Bearer <token>` added, when there is a token and the call sets none itself. */
function withToken(init?: RequestInit): RequestInit | undefined {
  const token = getToken()
  if (!token) return init
  const headers = new Headers(init?.headers)
  if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`)
  return { ...init, headers }
}

let renewing: Promise<boolean> | null = null

/** Swap the still-valid token for a fresh one (one renewal for all callers); false when there is none to swap. */
export function renewSession(): Promise<boolean> {
  if (!getToken()) return Promise.resolve(false)
  renewing ??= apiFetch(apiUrl('/auth/refresh-token'), { method: 'POST' })
    .then(
      async (r) => {
        if (!r.ok) return false
        const { access_token } = (await r.json()) as { access_token?: string }
        if (access_token) setToken(access_token)
        return !!access_token
      },
      () => false,
    )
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
