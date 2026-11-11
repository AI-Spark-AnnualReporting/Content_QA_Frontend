import type { Check, CheckSummary } from '@/lib/api'
import { nf, plural } from './format'

/** "93.6%" of the approved text found; never "100%" while there are differences. */
export function coverageText(s: CheckSummary): string | null {
  if (s.coverage == null) return null
  return `${s.coverage >= 99.95 && s.differences ? '>99.9' : s.coverage.toFixed(1)}%`
}

/** "12 real issues · 3 to check · 214 differences · 93.6% found" for a saved check. */
export function summaryText(c: Check): string {
  const s = c.summary
  if (!s) return ''
  const pct = coverageText(s)
  const cov = pct ? ` · ${pct} found` : ''
  if (!s.differences) return `No differences${cov}`
  if (s.reviewed) {
    const parts = [s.real && plural(s.real, 'real issue'), s.check && `${nf(s.check)} to check`].filter(Boolean)
    return `${parts.length ? parts.join(' · ') : 'No real issues'} · ${plural(s.differences, 'difference')}${cov}`
  }
  return `${plural(s.differences, 'difference')}${cov}`
}
