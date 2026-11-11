import type { JobProgress } from '@/lib/api'
import type { FileFormat } from '@/types'
import { duration, nf } from './format'

/** The stage names the backend reports (main.py _stage), in order, for one comparison. */
export function stageNames(mode: 'docs' | 'url', rightKind: FileFormat | null, aiReview: boolean): string[] {
  const read =
    mode === 'url' ? 'Reading the web page' : rightKind === 'pdf' ? 'Reading the PDF' : rightKind === 'idml' ? 'Reading the IDML' : 'Reading the document to check'
  const names = ['Reading the approved document', read, 'Comparing', 'Checking the result']
  if (aiReview) names.push('AI review')
  return names
}

export interface StageView {
  name: string
  detail: string
  state: 'done' | 'current' | 'waiting'
  /** AI review bar: 0..1 and its text. */
  bar: number | null
  barText: string
}

export interface ProgressTrack {
  /** Index of the current stage (kept when the server reports a stage name we don't know). */
  cur: number
  /** Last detail seen per stage. */
  details: string[]
  /** When the AI review stage was first seen (ms), for the estimate. */
  aiStart: number | null
}

export function newTrack(n: number): ProgressTrack {
  return { cur: 0, details: new Array(n).fill(''), aiStart: null }
}

/** Fold one poll into the track. Earlier stages count as done (1 s polling can skip a fast stage). */
export function advance(t: ProgressTrack, names: string[], p: JobProgress | null, now: number): ProgressTrack {
  if (!p) return t
  const k = names.indexOf(p.stage)
  const cur = k >= 0 ? Math.max(k, t.cur) : t.cur
  const details = t.details.slice()
  if (k >= 0 && p.detail) details[k] = p.detail
  else if (k < 0 && p.stage && p.stage !== 'Starting') details[cur] = p.stage + (p.detail ? `: ${p.detail}` : '')
  const aiStart = names[cur] === 'AI review' && t.aiStart == null ? now : t.aiStart
  return { cur, details, aiStart }
}

export function stageViews(names: string[], t: ProgressTrack, p: JobProgress | null): StageView[] {
  return names.map((name, k) => {
    const state = k < t.cur ? 'done' : k === t.cur ? 'current' : 'waiting'
    let detail = t.details[k]
    if (k === 0 && !detail && state === 'current') detail = 'Uploading…'
    let bar: number | null = null
    let barText = ''
    if (name === 'AI review' && state === 'current' && p?.ai) {
      const a = p.ai
      if (a.total > 0) {
        bar = a.done / a.total
        barText = `${nf(a.done)} of ${nf(a.total)} batches · ${nf(a.issues)} differences`
      } else barText = 'No differences to review'
    }
    return { name, detail, state, bar, barText }
  })
}

/** An honest estimate: only during the AI review, from the batch rate seen so far. */
export function estimate(t: ProgressTrack, p: JobProgress | null, now: number): string | null {
  const a = p?.ai
  if (!a || t.aiStart == null || a.done < 1 || a.total <= a.done) return null
  const spent = (now - t.aiStart) / 1000
  if (spent < 10) return null
  const left = (spent / a.done) * (a.total - a.done)
  return `about ${duration(left)} left`
}

/** A comparison's names, stage list and hint (shared with project checks). */
export function runInfo(mode: 'docs' | 'url', rightKind: FileFormat | null, reviewOn: boolean) {
  const names = stageNames(mode, rightKind, reviewOn)
  const big = rightKind === 'pdf' || rightKind === 'idml'
  const hint = big ? `A long ${rightKind === 'pdf' ? 'PDF' : 'IDML'} takes up to a minute to read.` : ''
  return { names, hint }
}

