import type { CompareResult } from '@/types'
import { apiUrl, call } from './client'
import type { JobProgress } from './jobs'
import type { Role } from './auth'
import type { Project, ProjectCard } from './projects'
import type { TicketRef } from './tickets'

export interface CheckSummary {
  differences: number
  real: number
  check: number
  fa: number
  elsewhere: number
  coverage: number | null
  cost_usd: number
  reviewed: boolean
}

export interface Check {
  id: string
  created: string
  finished: string | null
  status: 'running' | 'done' | 'failed' | 'cancelled' | 'interrupted'
  job_id: string | null
  against: string
  checked: { type: 'version' | 'target'; id: string }
  label: string
  options: { ai_review?: boolean; ai_scraper?: boolean; template?: string | null }
  summary?: CheckSummary
  error?: { status: number; detail: string }
  decided?: { fix: number; ok: number }
  orphan?: boolean
}

export interface TriageData {
  d: Record<string, 'fix' | 'ok'>
  n: Record<string, string>
}

export interface CheckView {
  check: Check
  project: ProjectCard
  triage: TriageData
  sot: string
  checked_kind: 'docx' | 'pdf' | 'idml' | 'web' | null
  checked_url?: string | null
  against_name: string | null
  result?: CompareResult
  /** Your role in the project's company. */
  role?: Role
  /** Difference key -> its ticket (raised on this check, or on an earlier check of the same file or page). */
  tickets?: Record<string, TicketRef>
}

export type CheckInput =
  | { versionId: string }
  | { targetId: string; template?: 'auto' | 'none' | null; aiScraper?: boolean }
  | { file: File }
  | { url: string; template: 'auto' | 'none'; aiScraper: boolean }

/** Start a comparison against the project's source of truth; it runs (and is saved) on the server. */
export function startCheck(pid: string, input: CheckInput, aiReview: boolean) {
  const fd = new FormData()
  if ('versionId' in input) fd.append('version_id', input.versionId)
  else if ('targetId' in input) {
    fd.append('target_id', input.targetId)
    if (input.template) fd.append('template', input.template)
    if (input.aiScraper != null) fd.append('ai', input.aiScraper ? 'true' : 'false')
  }
  else if ('file' in input) fd.append('file', input.file)
  else {
    fd.append('url', input.url)
    fd.append('template', input.template)
    fd.append('ai', input.aiScraper ? 'true' : 'false')
  }
  fd.append('ai_review', aiReview ? 'true' : 'false')
  return call<{ check: Check; job: JobProgress & { job_id: string } }>(apiUrl(`/projects/${pid}/checks`), { method: 'POST', body: fd })
}

export const getCheck = (pid: string, cid: string, signal?: AbortSignal) => call<CheckView>(apiUrl(`/projects/${pid}/checks/${cid}`), { signal })
export const deleteCheck = (pid: string, cid: string) => call<Project>(apiUrl(`/projects/${pid}/checks/${cid}`), { method: 'DELETE' })

export function saveTriage(pid: string, cid: string, t: TriageData, keepalive = false) {
  return call<TriageData>(apiUrl(`/projects/${pid}/checks/${cid}/triage`), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(t),
    keepalive,
  })
}
