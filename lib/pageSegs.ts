import type { RowM } from './model'
import { segments, type Seg } from './segments'

// Package B (PAGE_VIEW_PLAN.md P0-4, P0-5). Page-view-only post-pass; the workspace keeps using segments().

/** A segment of the checked side, with a hover title for markers that stand for whitespace. */
export interface PvSeg extends Seg {
  title?: string
}

/** Longest missing text shown whole inside a line; longer gaps keep the start and the end. */
const GHOST_MAX = 60

function ghost(t: string): string {
  const s = t.trim().replace(/\s+/g, ' ')
  return s.length > GHOST_MAX ? `${s.slice(0, 44)}…${s.slice(-12)}` : s
}

/**
 * The checked side of a row for the page view. Like segments(r)[1], plus:
 * - missing approved text keeps more of its words (k 'miss', `full` holds all of it);
 * - a deleted space or line break (words run together) becomes a visible `␣` marker (k 'ins');
 * - an inserted line break shows a `¶` before it.
 * A format-only match keeps its 'fmt' pieces, and text only the approved side has (a dropped comma or space)
 * becomes a small 'fmt' marker, so every format-only row has a piece to hover (P0-6).
 */
export function pvSegs(r: RowM): PvSeg[] {
  if (r.fmt && r.diff.length) return fmtSegs(r)
  if (r.status !== 'changed' || r.fmt || !r.diff.length) return segments(r)[1]
  const out: PvSeg[] = []
  const d = r.diff
  for (let k = 0; k < d.length; k++) {
    const [op, t] = d[k]
    if (op === 0) {
      out.push({ t, k: 'eq' })
    } else if (op === -1) {
      const next = d[k + 1]
      if (next && next[0] === 1) continue // replaced: the insertion shows it
      if (!t) continue
      if (!t.trim()) {
        const br = t.includes('\n')
        out.push({ t: '␣', k: 'ins', title: br ? 'Missing line break' : 'Missing space' })
      } else {
        out.push({ t: `⁁ ${ghost(t)}`, k: 'miss', full: t })
      }
    } else if (t && !t.trim() && t.includes('\n')) {
      out.push({ t: t.replace(/\n/g, '¶\n'), k: 'ins', title: 'Extra line break' })
    } else {
      out.push({ t, k: 'ins' })
    }
  }
  return out
}

/** Checked side of a format-only match: insertions as 'fmt', approved-only text as a small 'fmt' marker. */
function fmtSegs(r: RowM): PvSeg[] {
  const out: PvSeg[] = []
  const d = r.diff
  for (let k = 0; k < d.length; k++) {
    const [op, t] = d[k]
    if (op === 0) out.push({ t, k: 'eq' })
    else if (op === 1) out.push({ t, k: 'fmt' })
    else {
      const next = d[k + 1]
      if (!t || (next && next[0] === 1)) continue // replaced: the insertion shows it
      if (!t.trim()) out.push({ t: '␣', k: 'fmt', title: t.includes('\n') ? 'Missing line break' : 'Missing space' })
      else out.push({ t: '⁁', k: 'fmt', title: `Missing “${t.trim().slice(0, 20)}”` })
    }
  }
  return out
}
