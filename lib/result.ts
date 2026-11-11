import type { CompareResult, Pair } from '@/types'
import type { RightKind } from './vocab'

/** What the checked side is. */
export function rightKind(r: CompareResult): RightKind {
  if (r.right.kind === 'url' || r.right.kind === 'web' || r.scrape) return 'web'
  if (r.formats?.right === 'pdf' || r.pdf || r.extractors?.right === 'pdf_extractor') return 'pdf'
  if (r.formats?.right === 'idml' || r.idml || r.extractors?.right === 'idml_extractor') return 'idml'
  return 'docx'
}

/** Similarity values from the backend are percentages on a 0..100 scale. */
export function pct(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return '–'
  return `${v >= 99.95 || v === 0 ? v.toFixed(0) : v.toFixed(1)}%`
}

/**
 * A score for a result that still has differences: never "100%" (pct rounds 99.95+ up), so a result with two
 * changed numbers does not look identical. Shows ">99.9%" instead.
 */
export function scorePct(v: number | null | undefined, differences: number): string {
  if (differences > 0 && v != null && !Number.isNaN(v) && v >= 99.95) return '>99.9%'
  return pct(v)
}

/** Pairs that are not the same on both sides (changed, only_left including "possibly elsewhere", only_right). */
export function differenceCount(r: CompareResult): number {
  return r.pairs.reduce((n, p) => n + (p.status === 'same' ? 0 : 1), 0)
}

export interface Headline {
  /** 0..100 */
  value: number
  /** True when the backend sent a coverage figure (else the old overall similarity is shown). */
  coverage: boolean
  extra: number | null
}

export function headline(r: CompareResult): Headline {
  const s = r.similarity
  const cov = s.approved_coverage_confirmed_pct ?? s.approved_coverage_pct
  const extra = s.extra_on_page_pct ?? s.extra_on_checked_pct ?? null
  return cov != null ? { value: cov, coverage: true, extra } : { value: s.overall, coverage: false, extra }
}

/**
 * A web page usually covers a small part of a long document. The stretch of the document between the first and
 * last in-order match (plus page-only blocks around it), or null when the whole result is relevant.
 */
export function pageSpan(r: CompareResult): [number, number] | null {
  if (!(r.scrape || r.right.kind === 'web' || r.right.kind === 'url')) return null
  // site_diff already limits pairs to the page's scope; trimming here would hide approved text missing at the
  // start or end of the page.
  if ('scope' in r) return null
  let first = -1
  let last = -1
  r.pairs.forEach((p, i) => {
    if ((p.status === 'same' || p.status === 'changed') && !p.moved) {
      if (first < 0) first = i
      last = i
    }
  })
  if (first < 0) return null
  while (first > 0 && r.pairs[first - 1].status === 'only_right') first--
  while (last < r.pairs.length - 1 && r.pairs[last + 1].status === 'only_right') last++
  if (last - first + 1 > r.pairs.length * 0.8) return null
  return [first, last]
}

/** True when the AI review ran (or at least one pair carries a label). */
export function reviewRan(r: CompareResult): boolean {
  return !!r.ai_review?.enabled || r.pairs.some((p) => p.ai_review && typeof p.ai_review === 'object')
}

const ARABIC = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/g
const LETTER = /\p{L}/gu

/** Mostly Arabic content (bigger type and line height for the whole workspace). */
export function isArabic(r: CompareResult): boolean {
  if (r.extractors?.left === 'doc_extractor_ar' || r.scrape?.page?.lang === 'ar') return true
  let ar = 0
  let all = 0
  for (const p of r.pairs.slice(0, 200)) {
    const t = p.left?.text ?? p.right?.text ?? ''
    ar += (t.match(ARABIC) ?? []).length
    all += (t.match(LETTER) ?? []).length
  }
  return all > 0 && ar / all > 0.3
}

export function pageOf(p: Pair): number | null {
  if (!p.right) return null
  return p.right_pdf_page ?? p.right_idml_page ?? null
}

/** The header's "approved → checked" line for a result. */
export interface FilesInfo {
  left: string
  right: string
  rightKind: RightKind
  rightUrl: string | null
}

export function filesOf(r: CompareResult): FilesInfo {
  return {
    left: r.left.label,
    right: r.scrape?.url ? r.scrape.url.replace(/^https?:\/\//, '') : r.right.label,
    rightKind: rightKind(r),
    rightUrl: r.scrape?.url ?? null,
  }
}
