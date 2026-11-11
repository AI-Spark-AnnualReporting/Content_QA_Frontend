import { apiFetch, apiUrl } from './client'

export interface AppConfig {
  ai: { default: boolean; model: string | null; models: string[]; has_key: boolean; max_cost_usd: number | null }
  /** Missing on older backends. */
  ai_review?: {
    default: boolean
    model: string | null
    models: string[]
    has_key: boolean
    max_cost_usd: number | null
    chunk_chars?: number | null
    chunk_issues?: number | null
    prompt_version?: string | null
  }
  /** File kinds per side: the approved document is Word only, the checked document Word or PDF. */
  left_formats?: string[]
  right_formats?: string[]
  /** Upload limit per file, in MB. */
  max_upload_mb?: number
  jobs?: boolean
  /** Projects exist (/api/projects). */
  projects?: boolean
  /** Companies above projects exist (/api/companies); an older server is told to restart. */
  companies?: boolean
}

/** The backend's AI defaults (AI_SCRAPER / AI_REVIEW in .env) and models; null when the server cannot be reached. */
export async function getConfig(signal?: AbortSignal): Promise<AppConfig | null> {
  try {
    const res = await apiFetch(apiUrl('/config'), { signal })
    return res.ok ? ((await res.json()) as AppConfig) : null
  } catch {
    return null
  }
}
