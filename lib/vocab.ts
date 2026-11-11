import type { ReviewModelLabel } from '@/types'

/**
 * One word per idea, always worded from the checked side. Status is what the engine found, the verdict is the
 * AI's opinion and the decision is the reviewer's. The three never share a word.
 */

/** A difference's group: the AI verdict, or "elsewhere" (approved text that may be on another page). */
export type Group = 'real_issue' | 'uncertain' | 'unreviewed' | 'false_alarm' | 'elsewhere'

export const GROUP: Record<Group, { label: string; cls: string; glyph: string }> = {
  real_issue: { label: 'Real issue', cls: 'v-real', glyph: '!' },
  uncertain: { label: 'Uncertain', cls: 'v-uncertain', glyph: '?' },
  unreviewed: { label: 'Not reviewed', cls: 'v-unreviewed', glyph: '·' },
  false_alarm: { label: 'Likely false alarm', cls: 'v-fa', glyph: '~' },
  elsewhere: { label: 'Possibly on another page', cls: 'v-else', glyph: '→' },
}

/** Lower number = more urgent. */
export const PRIORITY: Record<Group, number> = { real_issue: 0, uncertain: 1, unreviewed: 2, false_alarm: 3, elsewhere: 4 }

/** Filter chips (what the reviewer still has to look at). */
export type ChipKey = 'real' | 'check' | 'fa' | 'else' | 'decided'

export const CHIP_LABEL: Record<ChipKey, string> = {
  real: 'Real issues',
  check: 'To check',
  fa: 'False alarms',
  else: 'Other page',
  decided: 'Decided',
}

export const CHIP_TIP: Record<ChipKey, string> = {
  real: 'Real issues the AI found, still undecided',
  check: 'Uncertain or not reviewed by the AI',
  fa: 'Likely false alarms, dimmed in the document',
  else: 'Approved text that may be on another page; not in the score',
  decided: 'Items you marked. Shown as slim lines',
}

export type Decision = 'fix' | 'ok'

export const DECISION_TEXT: Record<Decision, string> = { fix: 'Needs fix', ok: 'Not an issue' }

const CATEGORY_TEXT: Record<string, string> = {
  number_changed: 'Number changed',
  text_changed: 'Text changed',
  missing: 'Missing',
  extra: 'Extra text',
  arrangement: 'Split or joined by layout',
  misaligned: 'Paired with the wrong text',
  chrome: 'Site interface text',
  formatting: 'Formatting only',
  other_page: 'On another page',
  editorial: 'Editor’s note',
  uncertain: 'Could not decide',
}

const CATEGORY_HINT: Record<string, string> = {
  number_changed: 'A figure, unit or currency differs from the approved content',
  text_changed: 'The wording differs from the approved content',
  missing: 'Approved content that the checked side does not have',
  extra: 'Text on the checked side that the approved content does not have',
  arrangement:
    'Same words, read in another arrangement: a sentence split over columns, a value apart from its caption, or a different reading order',
  misaligned: 'The comparison paired the wrong pieces: this text is in a related pair',
  chrome: 'Site interface text (a button, menu label or slide number), not report content',
  formatting: 'Only the presentation differs: digit form, case, punctuation, spacing or currency sign',
  other_page: 'The approved text is probably on another page of the site',
  editorial: 'A note for the designer or editor in the approved document, not report text',
  uncertain: 'The model could not decide',
}

export function categoryText(c: string | null | undefined): string {
  return c ? (CATEGORY_TEXT[c] ?? c.replace(/_/g, ' ')) : ''
}

export function categoryHint(c: string | null | undefined): string {
  return c ? (CATEGORY_HINT[c] ?? '') : ''
}

export function severityWord(s: string | null | undefined): string {
  return s ? `${s.charAt(0).toUpperCase()}${s.slice(1)}` : ''
}

const RUN_STATUS_TEXT: Record<string, string> = {
  reviewed: 'Reviewed',
  partial: 'Partly reviewed',
  no_issues: 'No differences to review',
  fallback: 'Not reviewed (it failed)',
  'skipped-budget': 'Skipped: budget reached',
}

export function runStatusText(s: string | undefined): string {
  return s ? (RUN_STATUS_TEXT[s] ?? s) : 'Unknown'
}

const VERDICT_WORD: Record<string, string> = {
  real_issue: 'Real issue',
  false_alarm: 'Likely false alarm',
  uncertain: 'Uncertain',
}

/** "78%" for a 0..1 confidence; "" when unknown. */
export function confidenceText(c: number | null | undefined): string {
  return typeof c === 'number' && Number.isFinite(c) ? `${Math.round(c * 100)}%` : ''
}

/** The model's own label in words: "Likely false alarm · Site interface text · 80% confident". */
export function modelLabelText(m: ReviewModelLabel | null | undefined): string {
  if (!m) return ''
  const parts = [m.verdict ? (VERDICT_WORD[m.verdict] ?? m.verdict) : '']
  if (m.category && m.category !== 'uncertain') parts.push(categoryText(m.category))
  if (m.severity && m.severity !== 'none') parts.push(`${m.severity} severity`)
  const c = confidenceText(m.confidence)
  if (c) parts.push(`${c} confident`)
  return parts.filter(Boolean).join(' · ')
}

/** Words for the checked side, by kind. */
export type RightKind = 'web' | 'pdf' | 'idml' | 'docx'

export interface Nouns {
  /** For sentences: "page", "PDF", "IDML", "draft". */
  noun: string
  /** "on this page", "in the PDF" … */
  where: string
  miss: string
  extra: string
  /** Column header of the checked side. */
  head: string
}

export function nounsFor(k: RightKind): Nouns {
  switch (k) {
    case 'web':
      return { noun: 'page', where: 'on this page', miss: 'Missing from page', extra: 'Extra on page', head: 'On the page' }
    case 'pdf':
      return { noun: 'PDF', where: 'in the PDF', miss: 'Missing from PDF', extra: 'Extra in PDF', head: 'In the PDF' }
    case 'idml':
      return { noun: 'IDML', where: 'in the IDML', miss: 'Missing from IDML', extra: 'Extra in IDML', head: 'In the IDML' }
    default:
      return { noun: 'draft', where: 'in the draft', miss: 'Missing from draft', extra: 'Extra in draft', head: 'In the draft' }
  }
}
