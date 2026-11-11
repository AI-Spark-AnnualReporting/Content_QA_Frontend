export type Status = 'same' | 'changed' | 'only_left' | 'only_right'

export interface Side {
  label: string
  kind: string
  blocks: number
  chars: number
  /** Left is always "approved" (source of truth), right "checked". */
  role?: 'approved' | 'checked'
}

export interface Block {
  id: string | number
  text: string
  section?: string | null
  index?: number
  type?: string
  level?: number | null
  /** Optional page URL for web blocks (not in the base contract). */
  url?: string
  /** Web side: ids of the scraped blocks joined into this row (first = id). */
  parts?: (string | number)[]
}

/** [op, text]: -1 = only in left, 1 = only in right, 0 = equal. */
export type DiffOp = [number, string]

export interface Pair {
  status: Status
  left: Block | null
  right: Block | null
  similarity: number
  diff: DiffOp[]
  /** Matched, but at a different position in reading order. */
  moved?: boolean
  /** "same", but the texts differ in form only (digits, riyal sign, layout punctuation); diff kept. */
  format_only?: boolean
  /** only_left on a web page: the approved block may be on another page of the site (still shown as missing). */
  maybe_elsewhere?: boolean
  /** Why maybe_elsewhere was set (shown in a tooltip). */
  reason?: string
  /** The page shows only part of the approved block. */
  excerpt?: boolean
  /** AI review label (only on changed / only_left / only_right pairs, and only when AI review ran). */
  ai_review?: PairReview
  /** Document vs document with a PDF on the checked side: the PDF page (1-based) the right block was read from. */
  right_pdf_page?: number
  /**
   * Document vs document with an InDesign IDML on the checked side: the page (1-based position in the design,
   * the same number as the page of a PDF exported from it) the right block was read from.
   */
  right_idml_page?: number
}

/** AI fields on one scraped block (only blocks the AI changed or dropped carry them). */
export interface AiBlock {
  /** retype | merge | reorder | restore, or combinations ("reorder+retype"); drop_chrome | drop_duplicate on dropped blocks. */
  ai_decision: string
  ai_reason?: string
  ai_original?: { type?: string; level?: number | null; section_path?: string[] }
  ai_merged_from?: string[]
  ai_original_texts?: string[]
  ai_original_position?: number
  ai_restored_from?: { cid?: string; dropped_as?: string; source?: string }
  ai_duplicate_of?: string | null
}

export interface AiDropped extends AiBlock {
  id: string
  text: string
  type?: string
}

export interface AiTotals {
  calls: number
  cache_hits: number
  skipped?: number
  errors?: number
  input_tokens: number
  cached_input_tokens: number
  uncached_input_tokens?: number
  output_tokens: number
  /** null when the model's price is unknown (tokens only). */
  cost_usd: number | null
  saved_by_cache_usd?: number
  pages?: number
  pages_with_ai?: number
  avg_cost_per_page_usd?: number | null
}

export interface AiPrices {
  input: number | null
  cached_input: number | null
  output: number | null
  source: string
}

export interface AiRejection {
  kind: string
  ref?: string | null
  why: string
  page?: string
}

/** scrape.ai: the AI post-pass on the scraped page ({enabled: false} when it was off). */
export interface ScrapeAi {
  enabled: boolean
  requested?: boolean
  note?: string
  model?: string
  prompt_version?: string
  temperature?: number
  /** refined | unchanged | fallback | skipped-budget */
  status?: string
  page_review?: string | null
  page_fallback?: string | null
  /** The budget ran out part-way through a large page: AI applied to the first chunks only. */
  page_partial?: string | null
  /** Decisions aimed at fixed blocks (page markers, images): ignored, not counted as rejections. */
  ignored?: number
  decisions?: Record<string, number>
  rejections?: AiRejection[]
  budget_stopped?: boolean
  prices_per_1m?: AiPrices
  summary?: {
    kept: number
    dropped: number
    dropped_chrome?: number
    dropped_duplicate?: number
    restored: number
    merged: number
    merged_pieces?: number
    reordered: number
    retyped?: number
    rejected: number
    ignored?: number
    cost_usd: number | null
    calls: number
    cache_hits: number
    input_tokens: number
    cached_input_tokens: number
    output_tokens: number
  }
  cost?: {
    totals: AiTotals
    budget?: { max_usd: number; spent_usd: number; stopped: boolean }
    warnings?: string[]
    prices_per_1m?: AiPrices
  }
  /** AI-changed blocks still on the page, by block id. */
  blocks?: Record<string, AiBlock>
  /** Blocks the AI removed (not in the comparison). */
  dropped_blocks?: AiDropped[]
  dropped_total?: number
  /** Wall time of the AI step, when the backend reports it (page_scraper does not time it separately yet). */
  seconds?: number
}

export interface Scrape {
  url: string
  quality: 'pass' | 'fail' | string
  warnings: string[]
  blocks: number
  compared_blocks?: number
  seconds: number
  page?: { slug?: string; label?: string; lang?: string }
  template?: { mode?: string; cache?: string; pages_learned?: number; learned_at?: string | null }
  ai?: ScrapeAi
}

export interface Similarity {
  /** Levenshtein similarity of the whole texts (kept for compatibility; not the headline). */
  overall: number
  blocks_matched_pct: number
  /** Share of approved (left) characters found on the checked side. */
  approved_coverage_pct?: number
  /** Doc vs web page: coverage counting only confirmed matches on this page. */
  approved_coverage_confirmed_pct?: number
  /** Doc vs doc: share of checked characters not in the approved content. */
  extra_on_checked_pct?: number
  /** Doc vs web page: share of page characters not in the approved content. */
  extra_on_page_pct?: number
}

export interface CompareResult {
  /** Which side is the source of truth (always "left"). */
  reference?: 'left' 
  left: Side
  right: Side
  similarity: Similarity
  summary: Record<Status, number>
  pairs: Pair[]
  scrape?: Scrape
  /** What the comparison does not report as missing (web pages in Arabic: summary page, partial sections). */
  notes?: string[]
  /** AI review of the issues: {enabled: false} when off; absent from older backends. */
  ai_review?: AiReview
  /** Extractor per side: "doc_extractor" | "doc_extractor_ar" | "pdf_extractor" | "idml_extractor" (right only). */
  extractors?: { left?: string; right?: string }
  /** Document vs document: the file format of each side (absent from older backends). */
  formats?: { left: FileFormat; right: FileFormat }
  /** Present when the checked document is a PDF: how it was read. */
  pdf?: PdfInfo
  /** Present when the checked document is an InDesign IDML: how it was read (same shape as pdf). */
  idml?: IdmlInfo
}

/** The approved (left) side is always a Word .docx; the checked side may be a .docx, a PDF or an InDesign IDML. */
export type FileFormat = 'docx' | 'pdf' | 'idml'

/** result.idml: how the checked IDML was read. ocr_pages is always empty (an IDML holds its text). */
export interface IdmlInfo extends PdfInfo {
  /** Placed images, charts and PDFs: text inside them is not in the IDML, so it is not checked. */
  placed_graphics?: number
}

/** result.pdf: how the checked PDF was read. */
export interface PdfInfo {
  pages: number
  pages_read: number
  /** Repeated page headers, footers and page numbers removed; null when that step did not run. */
  chrome_dropped_blocks: number | null
  /** Table-of-contents pages (1-based), not compared. */
  contents_pages: number[]
  /** Pages read by OCR (scanned pages; their text may have recognition errors). */
  ocr_pages: number[]
  /** Short notes for the reviewer. */
  warnings: string[]
}

/* ---- AI review (engine ai_review.py) ---- */

export type ReviewVerdict = 'real_issue' | 'false_alarm' | 'uncertain'
export type ReviewCategory =
  | 'number_changed'
  | 'text_changed'
  | 'missing'
  | 'extra'
  | 'arrangement'
  | 'misaligned'
  | 'chrome'
  | 'formatting'
  | 'other_page'
  | 'editorial'
  | 'uncertain'
export type ReviewSeverity = 'high' | 'medium' | 'low'
/** reviewed: the model's label as is; adjusted / downgraded: changed by the code checks; unreviewed: no label. */
export type ReviewLabelStatus = 'reviewed' | 'adjusted' | 'downgraded' | 'unreviewed'

/** The model's own label, kept when the code checks adjusted or downgraded it. Severity may be "none". */
export interface ReviewModelLabel {
  verdict?: string | null
  category?: string | null
  severity?: string | null
  confidence?: number | null
}

/** pair.ai_review */
export interface PairReview {
  /** null = not reviewed. */
  verdict: ReviewVerdict | null
  category: ReviewCategory | null
  /** Real issues only. */
  severity: ReviewSeverity | null
  /** 0..1 */
  confidence: number | null
  /** Indexes into result.pairs that hold this pair's missing or extra words. */
  related: number[]
  /** Written by the model (<= 200 characters); empty when unreviewed. */
  reason: string
  status: ReviewLabelStatus
  chunk: number | null
  model: ReviewModelLabel | null
  /** Why the label was adjusted / downgraded, or why the pair is unreviewed. */
  guard: string | null
}

export interface ReviewRejection {
  kind: string
  pair?: number | null
  chunk?: number | null
  why: string
  model?: ReviewModelLabel
}

export interface ReviewChunk {
  chunk: number
  /** [first, last] issue pair index of the chunk. */
  pairs?: [number, number]
  issues?: number
  context?: number
  chars?: number
  status?: string
  error?: string | null
  responses?: unknown[]
}

export interface ReviewCost {
  model?: string
  prompt_version?: string
  prices_per_1m?: AiPrices
  /** One row per chunk (the engine's ledger calls them pages). */
  pages?: ({ page: string } & Partial<AiTotals>)[]
  steps?: ({ step: string } & Partial<AiTotals>)[]
  totals?: Partial<AiTotals>
  budget?: { max_usd: number | null; spent_usd: number; stopped: boolean }
  cache_hits?: { page?: string; step?: string; chunk?: number; saved_usd?: number }[]
  warnings?: string[]
}

type CountMap = Partial<Record<string, number>>

/** result.ai_review. Off: {enabled: false}. A backend crash: {enabled: true, status: 'fallback', fallbacks} only. */
export interface AiReview {
  enabled: boolean
  /** reviewed | partial | no_issues | fallback | skipped-budget */
  status?: string
  model?: string
  prompt_version?: string
  prices_per_1m?: AiPrices
  max_cost_usd?: number | null
  chunk_chars?: number
  chunk_issues?: number
  min_confidence?: number
  use_cache?: boolean
  right_kind?: 'web' | 'doc' | string
  issues?: number
  reviewed?: number
  unreviewed?: number
  calls?: number
  counts?: { verdict?: CountMap; category?: CountMap; severity?: CountMap; label_status?: CountMap }
  rejections?: ReviewRejection[]
  chunks?: ReviewChunk[]
  fallbacks?: string[]
  budget_stopped?: boolean
  cost?: ReviewCost | null
  /** Wall time of the review call, in seconds. */
  seconds?: number
}
