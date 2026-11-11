import { short } from './format'
import type { RowM } from './model'

/** A piece of text in a row: equal, a gap (approved text the checked side lacks), extra, format-only, or a "missing" ghost. */
export interface Seg {
  t: string
  k: 'eq' | 'gap' | 'ins' | 'fmt' | 'miss'
  /** Full text of a shortened "missing" ghost. */
  full?: string
}

/** The left and right spans of a row, from the backend's diff ([op, text]: -1 left only, 1 right only). */
export function segments(r: RowM): [Seg[], Seg[]] {
  if (r.status === 'only_right') return [[], [{ t: r.R ?? '', k: 'eq' }]]
  if (r.status === 'only_left') return [[{ t: r.L ?? '', k: 'eq' }], []]
  if (r.status === 'same' && !r.fmt) return [[{ t: r.L ?? '', k: 'eq' }], [{ t: r.R ?? '', k: 'eq' }]]
  const d = r.diff
  if (!d.length) return [[{ t: r.L ?? '', k: 'eq' }], [{ t: r.R ?? '', k: 'eq' }]]
  const L: Seg[] = []
  const R: Seg[] = []
  for (let k = 0; k < d.length; k++) {
    const [op, t] = d[k]
    if (op === 0) {
      L.push({ t, k: 'eq' })
      R.push({ t, k: 'eq' })
    } else if (op === -1) {
      L.push({ t, k: r.fmt ? 'fmt' : 'gap' })
      const next = d[k + 1]
      if (!r.fmt && !(next && next[0] === 1) && t.trim()) {
        const s = t.trim()
        R.push({ t: `⁁ ${s.length > 34 ? `${s.slice(0, 22)}…${s.slice(-10)}` : s}`, k: 'miss', full: t })
      }
    } else {
      R.push({ t, k: r.fmt ? 'fmt' : 'ins' })
    }
  }
  return [L, R]
}

export interface Change {
  del: string
  ins: string
}

/** The first few "was → now" changes of a changed row, for the focus view. */
export function changes(r: RowM, max = 4): Change[] {
  if (r.status !== 'changed') return []
  const out: Change[] = []
  const d = r.diff
  for (let k = 0; k < d.length && out.length < max; k++) {
    const [op, t] = d[k]
    if (op === -1) {
      const next = d[k + 1]
      if (next && next[0] === 1) {
        out.push({ del: short(t, 40), ins: short(next[1], 40) })
        k++
      } else if (t.trim()) out.push({ del: short(t, 40), ins: '' })
    } else if (op === 1 && t.trim()) out.push({ del: '', ins: short(t, 40) })
  }
  return out
}
