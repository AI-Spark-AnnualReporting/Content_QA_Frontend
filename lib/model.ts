import type { CompareResult, DiffOp, Pair, PairReview, Status } from '@/types'
import { differenceCount, headline, isArabic, pageOf, pageSpan, reviewRan, rightKind, scorePct } from './result'
import { triageKeys } from './triage'
import { nounsFor, type ChipKey, type Decision, type Group, type Nouns, type RightKind } from './vocab'

/** One pair of the comparison, flattened for the workspace. `i` is the pair index (what the AI's reasons use). */
export interface RowM {
  i: number
  /** Position in Model.rows. */
  pos: number
  status: Status
  L: string | null
  R: string | null
  heading: boolean
  sec: string
  secIdx: number
  page: number | null
  issue: boolean
  fmt: boolean
  moved: boolean
  excerpt: boolean
  /** only_left that may be on another page; the engine's reason. */
  elsewhere: boolean
  reason: string
  ai: PairReview | null
  /** Group of a difference (null for matches). */
  g: Group | null
  diff: DiffOp[]
  /** Triage key: stable across re-runs while the texts stay the same. */
  key: string
  rightId: string | null
  rightParts: string[]
  /** Block type of the checked side (the approved side for only_left): heading, paragraph, list_item, table_cell… Page view only. */
  type: string
  /** Heading or list level of the same block (null when unknown). Page view only. */
  level: number | null
}

export interface SecM {
  name: string
  top: string | null
  leaf: string
  /** Position (in Model.rows) of the first row. */
  first: number
  pmin: number | null
  pmax: number | null
}

export interface Model {
  result: CompareResult
  kind: RightKind
  nouns: Nouns
  rows: RowM[]
  /** Positions of differences, in reading order. */
  issues: number[]
  sections: SecM[]
  reviewOn: boolean
  arabic: boolean
  /** The whole result's difference count (any difference means the score can never read 100%). */
  differences: number
  coverage: string
  coverageValue: number
  extra: number | null
  /** Web results: the stretch of the document this page covers, and whether the model is limited to it. */
  span: [number, number] | null
  scoped: boolean
}

/**
 * The approved document's section names lead: a row only the checked side has inherits the section of the row
 * before it (the web page or design names its sections differently, and bands would flip back and forth). The
 * checked side's names are used only when the approved document has no headings at all.
 */
function sectionOf(p: Pair, leftLeads: boolean): string | null {
  const s = leftLeads ? p.left?.section : p.right?.section
  return (s ?? '').trim() || null
}

function groupOf(p: Pair, review: PairReview | null, on: boolean): Group | null {
  if (p.status === 'same') return null
  if (p.status === 'only_left' && p.maybe_elsewhere) return 'elsewhere'
  if (!on || !review) return 'unreviewed'
  const v = review.verdict
  return v === 'real_issue' || v === 'false_alarm' || v === 'uncertain' ? v : 'unreviewed'
}

export function buildModel(result: CompareResult, scoped: boolean): Model {
  const kind = rightKind(result)
  const on = reviewRan(result)
  const span = pageSpan(result)
  const useScope = scoped && span != null
  const [a, b] = useScope ? span : [0, result.pairs.length - 1]
  const keys = triageKeys(result)
  const rows: RowM[] = []
  const issues: number[] = []
  const sections: SecM[] = []
  const secIndex = new Map<string, number>()
  let lastSec = 'Start of document'
  const leftLeads = result.pairs.some((p) => !!p.left?.section)
  for (let i = a; i <= b; i++) {
    const p = result.pairs[i]
    const own = sectionOf(p, leftLeads)
    const sec = own ?? lastSec
    lastSec = sec
    let si = secIndex.get(sec)
    const page = pageOf(p)
    if (si == null) {
      si = sections.length
      secIndex.set(sec, si)
      const parts = sec.split(' › ')
      sections.push({ name: sec, top: parts.length > 1 ? parts[0] : null, leaf: parts[parts.length - 1], first: rows.length, pmin: page, pmax: page })
    } else if (page != null) {
      const s = sections[si]
      s.pmin = s.pmin == null ? page : Math.min(s.pmin, page)
      s.pmax = s.pmax == null ? page : Math.max(s.pmax, page)
    }
    const review = p.ai_review && typeof p.ai_review === 'object' ? p.ai_review : null
    const g = groupOf(p, review, on)
    const type = p.left?.type ?? p.right?.type ?? ''
    const shown = p.right ?? p.left
    const row: RowM = {
      i,
      pos: rows.length,
      status: p.status,
      L: p.left?.text ?? null,
      R: p.right?.text ?? null,
      heading: type === 'heading',
      sec,
      secIdx: si,
      page,
      issue: p.status !== 'same',
      fmt: !!p.format_only,
      moved: !!p.moved,
      excerpt: !!p.excerpt,
      elsewhere: p.status === 'only_left' && !!p.maybe_elsewhere,
      reason: p.reason ?? '',
      ai: review,
      g,
      diff: Array.isArray(p.diff) ? p.diff : [],
      key: keys[i],
      rightId: p.right ? String(p.right.id) : null,
      rightParts: (p.right?.parts ?? []).map(String),
      type: shown?.type ?? '',
      level: typeof shown?.level === 'number' ? shown.level : null,
    }
    if (row.issue) issues.push(rows.length)
    rows.push(row)
  }
  const differences = differenceCount(result)
  const h = headline(result)
  return {
    result,
    kind,
    nouns: nounsFor(kind),
    rows,
    issues,
    sections,
    reviewOn: on,
    arabic: isArabic(result),
    differences,
    coverage: scorePct(h.value, differences),
    coverageValue: h.value,
    extra: h.extra,
    span,
    scoped: useScope,
  }
}

/** Which chip a difference belongs to, given the reviewer's decision. */
export function chipOf(r: RowM, decision: Decision | undefined): ChipKey {
  if (decision) return 'decided'
  switch (r.g) {
    case 'real_issue':
      return 'real'
    case 'false_alarm':
      return 'fa'
    case 'elsewhere':
      return 'else'
    default:
      return 'check'
  }
}

export function statusLabel(m: Model, r: RowM): string {
  if (r.status === 'same') return r.fmt ? 'Match · Format only' : r.moved ? 'Match · Moved' : 'Match'
  if (r.status === 'changed') return 'Changed'
  if (r.status === 'only_left') return r.elsewhere ? 'Possibly on another page' : m.nouns.miss
  return m.nouns.extra
}

export function glyphOf(r: RowM): string {
  if (r.status === 'same') return r.moved ? '↕' : '='
  if (r.status === 'changed') return '≠'
  if (r.status === 'only_left') return r.elsewhere ? '→' : '−'
  return '+'
}
