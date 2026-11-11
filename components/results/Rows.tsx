'use client'
import { memo, useMemo } from 'react'
import { glyphOf, statusLabel, type Model, type RowM } from '@/lib/model'
import { segments, type Seg } from '@/lib/segments'
import { nf } from '@/lib/format'
import { categoryText, DECISION_TEXT, GROUP, type Decision } from '@/lib/vocab'
import { titleOf, verdictText } from '@/lib/labels'

export interface RowActions {
  select: (pos: number, focus?: boolean) => void
  decide: (pos: number, v: Decision | null) => void
  openFold: (from: number) => void
}

/** Document text as plain text nodes (never HTML), with the diff marks. */
export function Spans({ segs, className }: { segs: Seg[]; className: string }) {
  return (
    <div dir="auto" className={`txt ${className}`}>
      {segs.map((s, k) =>
        s.k === 'eq' ? (
          <span key={k}>{s.t}</span>
        ) : s.k === 'gap' ? (
          <span key={k} className="s-gap">
            {s.t}
          </span>
        ) : s.k === 'ins' ? (
          <span key={k} className="s-ins">
            {s.t}
          </span>
        ) : s.k === 'fmt' ? (
          <span key={k} className="s-fmt">
            {s.t}
          </span>
        ) : (
          <span key={k} className="s-miss" title={s.full}>
            {s.t}
          </span>
        ),
      )}
    </div>
  )
}

interface RowProps {
  m: Model
  r: RowM
  sel: boolean
  decision: Decision | undefined
  actions: RowActions
}

export const PlainRow = memo(function PlainRow({ m, r, sel, decision, actions }: RowProps) {
  const [ls, rs] = useMemo(() => segments(r), [r])
  const g = r.g
  const showVerdict = !!g && (m.reviewOn || g === 'elsewhere')
  const status = statusLabel(m, r)
  const big = r.heading ? 'txt-heading' : r.issue ? 'txt-issue' : 'txt-same'
  return (
    <div
      className={`row ${sel ? 'row-sel' : ''} ${r.issue ? 'row-issue' : ''} ${g === 'false_alarm' && !sel ? 'row-dim' : ''}`}
      onClick={r.issue ? () => actions.select(r.pos, sel ? true : undefined) : undefined}
      data-pos={r.pos}
    >
      <div className="cell">
        {r.status === 'only_right' ? <span className="cell-empty">—</span> : <Spans segs={ls} className={big} />}
      </div>
      <div className="gut">
        <span className={`glyph ${r.issue && g ? GROUP[g].cls : ''}`} title={status}>
          <span aria-hidden>{glyphOf(r)}</span>
          <span className="sr-only">{status}</span>
        </span>
      </div>
      <div className="cell cell-right">
        {r.status === 'only_left' && !r.elsewhere && <span className="miss-tag">⁁ {m.nouns.miss}</span>}
        {r.elsewhere && <span className="else-tag">May be on another page</span>}
        {r.status !== 'only_left' && <Spans segs={rs} className={big} />}
        <div className="meta">
          {r.issue && showVerdict && <span className={`pill ${GROUP[g!].cls}`}>{verdictText(r)}</span>}
          {r.issue && !showVerdict && r.status !== 'only_left' && <span className="pill pill-outline">{status}</span>}
          {r.issue && r.ai?.category && r.ai.category !== 'uncertain' && <span className="pill pill-plain">{categoryText(r.ai.category)}</span>}
          {decision && <span className={`pill ${decision === 'fix' ? 'd-fix' : 'd-ok'}`}>{DECISION_TEXT[decision]}</span>}
          {!r.issue && (r.fmt || r.moved) && <span className="pill pill-outline">{r.fmt ? 'Format only' : 'Moved'}</span>}
          {r.issue && r.moved && <span className="pill pill-outline">Moved</span>}
          {r.excerpt && <span className="pill pill-outline">Part of the approved text</span>}
          {r.page != null && <span className="pill pill-page">p. {r.page}</span>}
        </div>
      </div>
      <div className="acts">
        {r.issue && !decision && (
          <>
            <button
              type="button"
              className="act act-ok"
              title="Not an issue (X)"
              aria-label={`Not an issue: #${r.i}`}
              onClick={(e) => {
                e.stopPropagation()
                actions.decide(r.pos, 'ok')
              }}
            >
              ✓
            </button>
            <button
              type="button"
              className="act act-fix"
              title="Needs fix (F)"
              aria-label={`Needs fix: #${r.i}`}
              onClick={(e) => {
                e.stopPropagation()
                actions.decide(r.pos, 'fix')
              }}
            >
              !
            </button>
            <button
              type="button"
              className="act act-focus"
              title="Focus (Enter)"
              aria-label={`Open #${r.i} large`}
              onClick={(e) => {
                e.stopPropagation()
                actions.select(r.pos, true)
              }}
            >
              ⤢
            </button>
          </>
        )}
      </div>
    </div>
  )
})

export const SlimRow = memo(function SlimRow({ m, r, decision, note, actions }: Omit<RowProps, 'sel'> & { note: string; decision: Decision }) {
  return (
    <div className="slim" onClick={() => actions.select(r.pos)} data-pos={r.pos}>
      <span className={`pill ${decision === 'fix' ? 'd-fix' : 'd-ok'}`}>{DECISION_TEXT[decision]}</span>
      <span className="mono slim-n">#{r.i}</span>
      <span dir="auto" className="slim-text">
        {titleOf(m, r)} · {r.L ?? r.R}
      </span>
      {note && <span className="slim-note">“{note}”</span>}
      <button
        type="button"
        className="btn-quiet slim-undo"
        onClick={(e) => {
          e.stopPropagation()
          actions.decide(r.pos, null)
        }}
      >
        Undo
      </button>
    </div>
  )
})

export function FoldRow({ from, count, hidden, fmt, moved, actions }: { from: number; count: number; hidden: number; fmt: number; moved: number; actions: RowActions }) {
  const parts = [`${nf(count)} matching ${count === 1 ? 'row' : 'rows'}`]
  if (hidden) parts[0] = `${nf(count)} rows · ${nf(hidden)} hidden by filters`
  if (fmt) parts.push(`${nf(fmt)} format only`)
  if (moved) parts.push(`${nf(moved)} moved`)
  return (
    <div className="fold">
      <span className="fold-line" />
      <button type="button" className="fold-btn" onClick={() => actions.openFold(from)}>
        {parts.join(' · ')}
      </button>
      <span className="fold-line" />
    </div>
  )
}

export function BandRow({ name, meta }: { name: string; meta: string }) {
  return (
    <div className="band">
      <span dir="auto" className="band-name">
        {name}
      </span>
      <span className="band-meta">{meta}</span>
    </div>
  )
}
