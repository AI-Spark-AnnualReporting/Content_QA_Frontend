import { nf } from './format'
import { chipOf, type Model, type RowM } from './model'
import type { ChipKey, Decision } from './vocab'

// Package B (PAGE_VIEW_PLAN.md P1-1). Used by PageView (shell) and PageBlocks.

/**
 * How a difference is drawn in the page view:
 * real = red (AI says real issue), check = amber (uncertain / not reviewed; drawn red when AI review was off),
 * quiet = grey (likely false alarm, possibly on another page, or marked "Not an issue"),
 * fixed = red with a "Needs fix" tag (marked by the reviewer), fmt = a match that differs only in format.
 */
export type PvTone = 'real' | 'check' | 'quiet' | 'fixed' | 'fmt'

export function toneOf(r: RowM, decision: Decision | undefined): PvTone {
  if (!r.issue) return 'fmt'
  if (decision === 'fix') return 'fixed'
  if (decision === 'ok') return 'quiet'
  switch (chipOf(r, decision)) {
    case 'real':
      return 'real'
    case 'fa':
    case 'else':
      return 'quiet'
    default:
      return 'check'
  }
}

/** One worded part of the page view's legend. */
export interface LegendPart {
  /** Which tone's swatch to show next to it (null for a plain note). */
  tone: PvTone | null
  /** The count, or null for a note ("AI review was off"). */
  n: number | null
  /** Full wording: "212 real". */
  text: string
  /** The same part for small screens: just the count. */
  short: string
}

/**
 * The legend, worded from Workspace's chip counts (`counts.chip`) only, so every number equals a sidebar chip:
 * real, to check, one grey part (false alarms + possibly on another page), and the "Decided" chip.
 * Pass `fix` (how many decided items are marked Needs fix) to add it as a sub-note: "10 decided (6 Needs fix)".
 * Parts with a zero count are left out.
 * "212 real · 20 to check · 98 dismissed or on another page · 10 decided (4 Needs fix)"
 */
export function legendParts(counts: Record<ChipKey, number>, m: Model, fix?: number): LegendPart[] {
  const out: LegendPart[] = []
  const add = (tone: PvTone | null, n: number, words: string) => {
    if (n > 0) out.push({ tone, n, text: `${nf(n)} ${words}`, short: nf(n) })
  }
  if (m.reviewOn) {
    add('real', counts.real, 'real')
    add('check', counts.check, 'to check')
  } else {
    add('check', counts.real + counts.check, counts.real + counts.check === 1 ? 'difference' : 'differences')
  }
  add('quiet', counts.fa + counts.else, m.reviewOn ? 'dismissed or on another page' : 'possibly on another page or dismissed')
  add(null, counts.decided, fix ? `decided (${nf(fix)} Needs fix)` : 'decided')
  if (!m.reviewOn && m.issues.length) out.push({ tone: null, n: null, text: 'AI review was off', short: 'AI review off' })
  return out
}
