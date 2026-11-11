import { CompareError } from '@/lib/api'

export interface FailedView {
  title: string
  message: string
  /** The rest of the server's message, for "Show details". */
  details: string
  /** The setup field the problem is about (for "Edit"). */
  edit: 'url' | 'files'
}

/** A failed comparison, worded for a reviewer. Costs are not shown in the app (the server prints them). */
export function failedView(e: unknown, mode: 'docs' | 'url'): FailedView {
  const ce = e instanceof CompareError ? e : new CompareError('http', e instanceof Error ? e.message : String(e))
  const [first, ...rest] = ce.detail.split('\n')
  const edit = mode === 'url' ? 'url' : 'files'
  const base = { message: first, details: rest.join('\n'), edit } as const
  switch (ce.kind) {
    case 'unreachable':
      return { ...base, title: 'The server could not be reached' }
    case 'old_backend':
      return { ...base, title: 'The backend needs a restart' }
    case 'upload_dropped':
      return { ...base, title: 'The upload was dropped' }
    case 'lost_contact':
      return { ...base, title: 'Lost contact with the server' }
    case 'job_gone':
      return { ...base, title: 'This comparison is no longer on the server' }
    default:
      break
  }
  if (ce.status === 422) return { ...base, title: 'The page could not be read' }
  if (ce.status === 502 && mode === 'url')
    return { ...base, title: /time/i.test(ce.detail) ? 'The page took too long to load' : 'The site could not be read' }
  if (ce.status === 400) return { ...base, title: 'The file could not be read' }
  if (ce.status != null && ce.status >= 500) return { ...base, title: 'Something went wrong on the server' }
  return { ...base, title: 'The comparison failed' }
}

/** A 400 on upload is about the files: show it on the setup screen, not as a failure. */
export function isFileProblem(e: unknown): e is CompareError {
  return e instanceof CompareError && e.phase === 'start' && e.kind === 'http' && e.status === 400
}
