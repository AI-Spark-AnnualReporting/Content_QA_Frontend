import { apiUrl } from './client'
import { runJob, type JobProgress } from './jobs'

/** aiReview: label every issue with the AI review (form field ai_review). */
export function compareDocs(
  left: File,
  right: File,
  aiReview: boolean,
  signal?: AbortSignal,
  onProgress?: (p: JobProgress) => void,
) {
  const fd = new FormData()
  fd.append('left', left)
  fd.append('right', right)
  fd.append('ai_review', aiReview ? 'true' : 'false')
  return runJob(apiUrl('/jobs/compare/docs'), fd, signal, onProgress)
}

export function compareDocUrl(
  doc: File,
  url: string,
  template: 'auto' | 'none',
  ai: boolean,
  aiReview: boolean,
  signal?: AbortSignal,
  onProgress?: (p: JobProgress) => void,
) {
  const fd = new FormData()
  fd.append('doc', doc)
  fd.append('url', url)
  fd.append('template', template)
  fd.append('ai', ai ? 'true' : 'false')
  fd.append('ai_review', aiReview ? 'true' : 'false')
  return runJob(apiUrl('/jobs/compare/doc-url'), fd, signal, onProgress)
}
