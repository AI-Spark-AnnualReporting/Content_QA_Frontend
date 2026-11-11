'use client'
import { memo, useState, type ReactNode } from 'react'
import { nf } from '@/lib/format'
import { titleOf } from '@/lib/labels'
import { statusLabel, type Model, type RowM } from '@/lib/model'
import { pvSegs, type PvSeg } from '@/lib/pageSegs'
import { toneOf, type PvTone } from '@/lib/pageTone'
import { DECISION_TEXT, type Decision } from '@/lib/vocab'

// Package B (PAGE_VIEW_PLAN.md P0-4, P0-5, P0-6, P1-1, P1-4).
// Marks carry data-pos and class "pv-mark pv-<tone>"; no event handlers. PageView handles pointer, click and focus
// by delegation on <article> (closest('[data-pos]')). The only control here is the "more" button of a long
// missing paragraph: it carries data-pv-skip so the shell's delegated handlers can ignore clicks on it.

/** A missing paragraph longer than this is clamped, with a "more" button. */
const GHOST_CLAMP = 300

export interface PageBlocksProps {
  m: Model
  /** A slice of m.rows (one chunk); the shell owns chunking and content-visibility. */
  rows: RowM[]
  decisions: Record<string, Decision>
  /** Position of the current (pinned / focused) difference; it gets tabIndex 0 and class pv-cur. */
  cur: number | null
  /**
   * Optional filter (P1-5): false means the difference's chip is off in the list. Such a difference is drawn as
   * plain checked text (no mark, no bar); an only_left row is not drawn at all. Default: every difference is shown.
   * Pass a stable function (useCallback) so the memoised rows are not redrawn on every render.
   */
  visible?: (r: RowM, decision: Decision | undefined) => boolean
  /**
   * The checked side's page before the first row of `rows` (null: none). Pass it when known, so the chunk does
   * not scan back through earlier rows; omitted, it is looked up.
   */
  pageStart?: number | null
}

type Tag = 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'div'

function headTag(level: number | null): Tag {
  if (level === 0) return 'h1'
  if (level === 1) return 'h2'
  if (level === 2 || level == null) return 'h3'
  return 'h4'
}

function isHeading(r: RowM): boolean {
  return r.type === 'heading' || (r.type === '' && r.heading)
}

/** Element and class of a row's block, from the checked side's block type (P1-4). */
function shape(r: RowM): { Tag: Tag; cls: string; style?: React.CSSProperties } {
  if (isHeading(r)) {
    const Tag = headTag(r.level)
    return { Tag, cls: `pv-h pv-${Tag === 'h1' ? 'title-h' : Tag}` }
  }
  if (r.type === 'table_cell') return { Tag: 'div', cls: 'pv-cell' }
  if (r.type === 'list_item') {
    const lvl = Math.max(0, Math.min(6, r.level ?? 0))
    return { Tag: 'p', cls: 'pv-li', style: { '--pv-lvl': lvl } as React.CSSProperties }
  }
  return { Tag: 'p', cls: 'pv-p' }
}

/** The page of the last row before `pos` that has one (for a "Page N" marker at the start of a chunk). */
function pageBefore(m: Model, pos: number): number | null {
  for (let k = pos - 1, n = 0; k >= 0 && n < 2000; k--, n++) {
    const p = m.rows[k].page
    if (p != null) return p
  }
  return null
}

function SegText({ segs }: { segs: PvSeg[] }) {
  return (
    <>
      {segs.map((s, k) =>
        s.k === 'eq' ? (
          <span key={k}>{s.t}</span>
        ) : s.k === 'ins' ? (
          <span key={k} className={s.title ? 'pv-ins pv-ws' : 'pv-ins'} title={s.title}>
            {s.t}
            {s.title && <span className="sr-only">{` (${s.title.toLowerCase()})`}</span>}
          </span>
        ) : s.k === 'fmt' ? (
          <span key={k} className={s.title ? 'pv-fmt pv-ws' : 'pv-fmt'} title={s.title}>
            {s.title ? <span aria-hidden="true">{s.t}</span> : s.t}
            {s.title && <span className="sr-only">{` (${s.title.toLowerCase()})`}</span>}
          </span>
        ) : s.k === 'miss' ? (
          <span key={k} className="pv-miss-in" title={s.full}>
            <span aria-hidden="true">⁁ </span>
            {s.t.replace(/^⁁\s*/, '')}
            <span className="sr-only"> (missing text)</span>
          </span>
        ) : null,
      )}
    </>
  )
}

/** A missing paragraph, drawn whole as a ghost (P0-4). */
function Ghost({ m, r, isCur, mark }: { m: Model; r: RowM; isCur: boolean; mark: (body: ReactNode, cls: string) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const text = r.L ?? ''
  const long = text.length > GHOST_CLAMP
  const head = isHeading(r)
  const label = head && !r.elsewhere ? 'Missing heading' : statusLabel(m, r)
  const sizeCls = head ? ` pv-ghost-${headTag(r.level)}` : r.type === 'table_cell' ? ' pv-ghost-cell' : ''
  return (
    <div className={`pv-ghost${sizeCls}`} data-pos={r.pos}>
      {mark(
        <>
          <span dir="ltr" lang="en" className="pv-ghost-label" aria-hidden="true">
            {label}
          </span>
          <bdi dir="auto" className="pv-ghost-text">
            {long && !open ? `${text.slice(0, GHOST_CLAMP).trimEnd()}…` : text}
          </bdi>
        </>,
        'pv-ghost-mark',
      )}
      {long && (
        <button
          type="button"
          className="pv-more"
          data-pv-skip=""
          tabIndex={isCur ? 0 : -1}
          aria-expanded={open}
          onClick={(e) => {
            e.stopPropagation()
            setOpen((o) => !o)
          }}
        >
          {open ? 'less' : 'more'}
        </button>
      )}
    </div>
  )
}

interface BlockProps {
  m: Model
  r: RowM
  decision: Decision | undefined
  isCur: boolean
  tone: PvTone
  /** False: the difference's chip is off; draw it as plain text (P1-5). */
  shown: boolean
}

/** One row of the checked side as page text, with its difference marked. Memoised on its props. */
export const PvBlock = memo(function PvBlock({ m, r, decision, isCur, tone, shown }: BlockProps) {
  const { Tag, cls, style } = shape(r)

  // Matches, and differences filtered off: plain checked text. Format-only matches get a dotted underline (P0-6).
  if (!r.issue || !shown) {
    if (r.status === 'only_left' || r.R == null) return null
    if (r.fmt && r.issue === false) {
      return (
        <Tag dir="auto" className={`${cls} pv-fmt-row`} style={style} data-pos={r.pos} tabIndex={-1}>
          <SegText segs={pvSegs(r)} />
          <span className="sr-only"> (format differs from approved)</span>
        </Tag>
      )
    }
    return (
      <Tag dir="auto" className={cls} style={style} data-pos={r.pos}>
        {r.R}
      </Tag>
    )
  }

  const off = !m.reviewOn && tone === 'check' ? ' pv-off' : ''
  const label = `${titleOf(m, r)}${decision ? ` · ${DECISION_TEXT[decision]}` : ''}`
  const mark = (body: ReactNode, kind: string) => (
    <span
      className={`pv-mark pv-${tone}${off} ${kind}${isCur ? ' pv-cur' : ''}`}
      data-pos={r.pos}
      data-g={r.g ?? undefined}
      role="button"
      tabIndex={isCur ? 0 : -1}
    >
      <span className="sr-only" dir="ltr" lang="en">{`${label}: `}</span>
      {decision === 'ok' && (
        <span className="pv-tick" aria-hidden="true">
          ✓{' '}
        </span>
      )}
      {body}
    </span>
  )
  const tag =
    tone === 'fixed' ? (
      <span className="pv-tag" aria-hidden="true">
        {DECISION_TEXT.fix}
      </span>
    ) : null

  if (r.status === 'only_left') return <Ghost m={m} r={r} isCur={isCur} mark={mark} />

  const body = r.status === 'only_right' ? mark(r.R ?? '', 'pv-whole') : mark(<SegText segs={pvSegs(r)} />, 'pv-inline')
  return (
    <Tag dir="auto" className={`${cls} pv-bar pv-bar-${tone}${off}`} style={style} data-pos={r.pos} data-g={r.g ?? undefined}>
      {body}
      {tag}
    </Tag>
  )
})

/**
 * The page content for a slice of rows: blocks, "Page N" markers where the checked side's page changes, and
 * runs of table cells grouped in one div.pv-cells. Renders fragments only; the shell wraps them in <article>.
 */
export function PageBlocks({ m, rows, decisions, cur, visible, pageStart }: PageBlocksProps) {
  const out: ReactNode[] = []
  let cells: ReactNode[] = []
  let cellsKey = -1
  const flushCells = () => {
    if (cells.length) out.push(<div key={`c${cellsKey}`} className="pv-cells">{cells}</div>)
    cells = []
  }
  let lastPage = pageStart !== undefined ? pageStart : rows.length ? pageBefore(m, rows[0].pos) : null
  for (const r of rows) {
    const decision = r.issue ? decisions[r.key] : undefined
    const shown = !r.issue || !visible || visible(r, decision)
    if (r.status === 'only_left' && !shown) continue
    if (r.page != null && r.page !== lastPage) {
      flushCells()
      out.push(
        <div key={`p${r.pos}`} className="pv-pagebreak" dir="ltr" lang="en">
          <span>Page {nf(r.page)}</span>
        </div>,
      )
      lastPage = r.page
    }
    const el = (
      <PvBlock key={r.pos} m={m} r={r} decision={decision} isCur={r.pos === cur} tone={toneOf(r, decision)} shown={shown} />
    )
    if (r.type === 'table_cell') {
      if (!cells.length) cellsKey = r.pos
      cells.push(el)
    } else {
      flushCells()
      out.push(el)
    }
  }
  flushCells()
  return <>{out}</>
}

