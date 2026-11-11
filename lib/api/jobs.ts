import type { CompareResult } from '@/types'
import { apiFetch, apiUrl, errorDetail, OLD_BACKEND, UNREACHABLE } from './client'

/** Progress of a comparison running on the server (GET /api/jobs/{id}). */
export interface JobProgress {
  status: 'running' | 'done' | 'failed' | 'cancelled'
  stage: string
  detail: string | null
  /** AI review progress: batches of differences sent to the model, and the cost so far. */
  ai: { issues: number; total: number; done: number; cost_usd: number } | null
  seconds: number
}

/** Why a comparison did not finish; `phase` says whether the upload was refused or the job failed later. */
export type CompareErrorKind = 'unreachable' | 'old_backend' | 'upload_dropped' | 'http' | 'job_failed' | 'job_gone' | 'lost_contact'

export class CompareError extends Error {
  kind: CompareErrorKind
  status: number | null
  detail: string
  phase: 'start' | 'job'
  constructor(kind: CompareErrorKind, detail: string, status: number | null = null, phase: 'start' | 'job' = 'start') {
    super(detail)
    this.name = 'CompareError'
    this.kind = kind
    this.detail = detail
    this.status = status
    this.phase = phase
  }
}

export const POLL_MS = 1000

export const MAX_POLL_FAILURES = 15

export function abortError() {
  return new DOMException('The comparison was cancelled.', 'AbortError')
}

export function wait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(abortError())
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    function onAbort() {
      clearTimeout(t)
      reject(abortError())
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

/** Ask the server to stop a job (no new AI calls). keepalive: still sent while the page is closing. */
export function cancelJob(id: string) {
  apiFetch(apiUrl(`/jobs/${id}`), { method: 'DELETE', keepalive: true }).catch(() => {})
}

/**
 * Start a comparison as a server job and poll it until it ends, so a long one (a big PDF, an AI review of
 * thousands of differences) never depends on one HTTP request staying open. Cancelling (signal), or closing
 * the page, cancels the job on the server. A backend without jobs (old code still running) is reported.
 */
export async function runJob(
  startPath: string,
  body: FormData,
  signal?: AbortSignal,
  onProgress?: (p: JobProgress) => void,
): Promise<CompareResult> {
  const id = await startJob(startPath, body, signal)
  return followJob(id, signal, onProgress, true)
}

/** Check the server supports jobs (without uploading), then POST the job; returns the job id. */
export async function startJob(startPath: string, body: FormData, signal?: AbortSignal): Promise<string> {
  // Ask first, without uploading: a server still running old code cuts a big upload (the proxy then says 502)
  let cfg: Response
  try {
    cfg = await apiFetch(apiUrl('/config'), { signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new CompareError('unreachable', UNREACHABLE)
  }
  if (cfg.status >= 500) throw new CompareError('unreachable', UNREACHABLE, cfg.status)
  const info = cfg.ok ? ((await cfg.json().catch(() => ({}))) as { jobs?: boolean }) : {}
  if (!info.jobs) throw new CompareError('old_backend', OLD_BACKEND)
  let res: Response
  try {
    res = await apiFetch(startPath, { method: 'POST', body, signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new CompareError('unreachable', UNREACHABLE)
  }
  if (res.status === 404 || res.status === 405) throw new CompareError('old_backend', OLD_BACKEND, res.status)
  if (res.status === 502 || res.status === 503 || res.status === 504)
    throw new CompareError(
      'upload_dropped',
      `The backend dropped the upload (HTTP ${res.status}). Check its terminal for an error, restart it ` +
        '(Ctrl+C, then python main.py) and compare again.',
      res.status,
    )
  if (!res.ok) throw new CompareError('http', await errorDetail(res), res.status)
  return ((await res.json()) as { job_id: string }).job_id
}

/**
 * Poll a job until it ends. cancelOnLeave: closing the page cancels the job (quick compare); project checks keep
 * running on the server and are saved there.
 */
export async function followJob(
  id: string,
  signal?: AbortSignal,
  onProgress?: (p: JobProgress) => void,
  cancelOnLeave = false,
): Promise<CompareResult> {
  const onPageHide = () => cancelJob(id)
  if (cancelOnLeave) window.addEventListener('pagehide', onPageHide)
  try {
    let failures = 0
    for (;;) {
      await wait(POLL_MS, signal)
      let poll: Response
      try {
        poll = await apiFetch(apiUrl(`/jobs/${id}`), { signal })
      } catch (e) {
        if ((e as Error).name === 'AbortError') throw e
        if (++failures >= MAX_POLL_FAILURES)
          throw new CompareError(
            'lost_contact',
            'Lost contact with the server (is the backend still running at http://127.0.0.1:8020?).',
            null,
            'job',
          )
        continue
      }
      if (!poll.ok) {
        if (poll.status >= 500 && ++failures < MAX_POLL_FAILURES) continue
        throw new CompareError(poll.status === 404 ? 'job_gone' : 'http', await errorDetail(poll), poll.status, 'job')
      }
      failures = 0
      const v = (await poll.json()) as JobProgress & {
        result?: CompareResult
        error?: { status: number; detail: string }
      }
      onProgress?.(v)
      if (v.status === 'done' && v.result) return v.result
      if (v.status === 'failed')
        throw new CompareError('job_failed', v.error?.detail || 'The comparison failed.', v.error?.status ?? null, 'job')
      if (v.status === 'cancelled') throw abortError()
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError' && cancelOnLeave) cancelJob(id)
    throw e
  } finally {
    if (cancelOnLeave) window.removeEventListener('pagehide', onPageHide)
  }
}

/** One look at a job (the project page shows the stage of a running check). null when the job is gone. */
export async function peekJob(id: string, signal?: AbortSignal): Promise<JobProgress | null> {
  try {
    const r = await apiFetch(apiUrl(`/jobs/${id}`), { signal })
    return r.ok ? ((await r.json()) as JobProgress) : null
  } catch {
    return null
  }
}
