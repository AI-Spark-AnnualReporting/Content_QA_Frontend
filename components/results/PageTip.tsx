'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { copyText } from '@/lib/export'
import { titleOf } from '@/lib/labels'
import type { Model, RowM } from '@/lib/model'
import { pvSegs, type PvSeg } from '@/lib/pageSegs'
import { toneOf } from '@/lib/pageTone'
import { segments, type Seg } from '@/lib/segments'
import { DECISION_TEXT, GROUP, severityWord, type Decision } from '@/lib/vocab'

/** Gap between the line and the card, and between the card and the viewport edge. */
const GAP = 6
const EDGE = 8
const MAX_W = 440

export interface PageTipProps {
  m: Model
  r: RowM
  decision: Decision | undefined
  /** The line box the card attaches to (see lineRectAt), or null to place it at the top of the viewport. */
  anchor: DOMRect | null
  /** peek: compact hover preview, no buttons. pinned: full card with actions. */
  mode: 'peek' | 'pinned'
  /** The scroll viewport the card must stay inside. */
  bounds: DOMRect
  onDecide: (pos: number, v: Decision | null) => void
  onJump: (pos: number) => void
  onClose: () => void
  /** Element id, for aria-describedby on the mark. */
  id?: string
  /** Bottom-sheet mode: called with the sheet's height once placed, and with 0 when it is no longer a sheet. */
  onSheet?: (height: number) => void
}

/** Pinned cards become a bottom sheet on small or touch screens. */
function sheetMode(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(max-width: 700px), (hover: none)').matches
}

/**
 * The client rect of the text line of `el` under the pointer. With no point (keyboard focus): the first line's
 * left/right with the whole mark's top/bottom. Screen-reader-only labels are skipped. Falls back to the element's own box.
 */
export function lineRectAt(el: Element, clientX?: number, clientY?: number): DOMRect {
  // Only visible text counts: a screen-reader label (`.sr-only`, a 1x1 box at the mark's corner) is not a line.
  const range = document.createRange()
  const rects: DOMRect[] = []
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.nodeValue || !n.nodeValue.trim() || n.parentElement?.closest('.sr-only')) continue
    range.selectNodeContents(n)
    for (const b of Array.from(range.getClientRects())) if (b.width >= 2 && b.height >= 2) rects.push(b)
  }
  range.detach()
  if (!rects.length) return el.getBoundingClientRect()
  if (clientY == null) {
    // Keyboard: the first line's inline edges (where reading starts), the whole mark's height, so a card placed
    // above or below covers none of its lines.
    const top = Math.min(...rects.map((b) => b.top))
    const bottom = Math.max(...rects.map((b) => b.bottom))
    return new DOMRect(rects[0].left, top, rects[0].width, bottom - top)
  }
  // The shortest rect that holds the point is the line box (element rects of nested spans can be taller).
  let best: DOMRect | null = null
  for (const b of rects) {
    const inY = clientY >= b.top - 1 && clientY <= b.bottom + 1
    const inX = clientX == null || (clientX >= b.left - 1 && clientX <= b.right + 1)
    if (inY && inX && (!best || b.height < best.height)) best = b
  }
  if (best) return best
  // Between lines or past the end: the line nearest the pointer.
  let near = rects[0]
  let dist = Infinity
  for (const b of rects) {
    const d = clientY < b.top ? b.top - clientY : clientY > b.bottom ? clientY - b.bottom : 0
    if (d < dist) {
      dist = d
      near = b
    }
  }
  return near
}

/** In the peek: how much unchanged text to keep before the first difference. */
const LEAD = 56

/**
 * The peek shows a window around the first difference: unchanged text before it is cut to its last LEAD characters
 * (at a word start) behind an ellipsis. CSS clamps the end.
 */
function around<T extends Seg>(segs: T[]): T[] {
  const first = segs.findIndex((s) => s.k !== 'eq')
  if (first <= 0) return segs
  const lead = segs
    .slice(0, first)
    .map((s) => s.t)
    .join('')
  if (lead.length <= LEAD + 12) return segs
  let tail = lead.slice(-LEAD)
  const sp = tail.search(/\s/)
  if (sp >= 0 && sp < 20) tail = tail.slice(sp + 1)
  return [{ ...segs[0], t: `…${tail}`, k: 'eq' }, ...segs.slice(first)]
}

/** One side of the comparison, with its changed pieces marked. */
function Pieces({ segs }: { segs: PvSeg[] }) {
  return (
    <>
      {segs.map((s, k) =>
        s.k === 'gap' ? (
          <mark key={k} className="pvc-gap">
            {s.t}
          </mark>
        ) : s.k === 'ins' ? (
          <mark key={k} className="pvc-ins" title={s.title}>
            {s.t}
          </mark>
        ) : s.k === 'miss' ? (
          <span key={k} className="pvc-miss" title={s.full ? `Missing: ${s.full.trim()}` : undefined}>
            {s.t}
          </span>
        ) : s.k === 'fmt' ? (
          <mark key={k} className="pvc-fmt" title={s.title}>
            {s.t}
          </mark>
        ) : (
          <span key={k}>{s.t}</span>
        ),
      )}
    </>
  )
}

function CopyIcon() {
  return (
    <svg className="pvc-ico" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.6" />
      <path d="M10.5 3.2V3a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3v5A1.5 1.5 0 0 0 4 9.5h.3" />
    </svg>
  )
}
function CheckIcon() {
  return (
    <svg className="pvc-ico" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8.5l3.2 3L13 4.5" />
    </svg>
  )
}
function Dot() {
  return <span className="pvc-dot" aria-hidden="true" />
}
function ColumnsIcon() {
  return (
    <svg className="pvc-ico" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.8" />
      <path d="M8 2.5v11" />
    </svg>
  )
}

/** The one detail card of the page view: what changed against the source of truth, and what to do with it. */
export function PageTip({ m, r, decision, anchor, mode, bounds, onDecide, onJump, onClose, id = 'pv-card', onSheet }: PageTipProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState<number | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const pinned = mode === 'pinned'
  const sheet = pinned && sheetMode()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  // Place the card: below the line, above it when there is no room, kept inside the viewport.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const s = el.style
    if (sheet) {
      s.top = s.left = s.width = s.maxHeight = ''
      s.visibility = ''
      onSheet?.(el.offsetHeight)
      return
    }
    const vh = window.innerHeight
    const minX = bounds.left + EDGE
    const maxX = bounds.right - EDGE
    const minY = Math.max(bounds.top, 0) + EDGE
    const maxY = Math.min(bounds.bottom, vh) - EDGE
    const w = Math.max(160, Math.min(MAX_W, maxX - minX))
    s.width = `${w}px`
    s.maxHeight = `${Math.min(vh * 0.5, maxY - minY)}px`
    const h = el.offsetHeight
    const a = anchor ?? new DOMRect(minX, minY - GAP, 0, 0)
    // Start at the line's edge in reading direction, then clamp.
    let left = m.arabic ? a.right - w : a.left
    left = Math.min(Math.max(left, minX), maxX - w)
    const below = maxY - (a.bottom + GAP)
    const above = a.top - GAP - minY
    let top: number
    if (h <= below || below >= above) {
      top = a.bottom + GAP
      if (h > below) s.maxHeight = `${Math.max(80, below)}px`
    } else {
      const hh = Math.min(h, above)
      if (h > above) s.maxHeight = `${Math.max(80, above)}px`
      top = a.top - GAP - hh
    }
    top = Math.min(Math.max(top, minY), Math.max(minY, maxY - el.offsetHeight))
    s.left = `${left}px`
    s.top = `${top}px`
    s.visibility = ''
  }, [anchor, bounds, sheet, mode, r.pos, m.arabic, decision, copied, onSheet])

  // Leaving sheet mode, or closing, frees the space the sheet took (a layout effect, so its cleanup runs before
  // the next card's placement above reports the new height).
  useLayoutEffect(() => {
    if (!sheet || !onSheet) return
    return () => onSheet(0)
  }, [sheet, onSheet])

  // Undo removes its own button, so focus would drop to <body>. Put it on the first action button of the same card.
  const seen = useRef({ pos: r.pos, decision })
  useLayoutEffect(() => {
    const was = seen.current
    seen.current = { pos: r.pos, decision }
    if (!pinned || was.pos !== r.pos || was.decision === decision) return
    const a = document.activeElement
    if (a && a !== document.body) return
    ref.current?.querySelector<HTMLElement>('.pv-card-actions button')?.focus()
  }, [pinned, r.pos, decision])

  const tone = toneOf(r, decision)
  // With AI review off every difference is "to check", drawn red (PAGE_VIEW_PLAN P1-1).
  const toneCls = tone === 'check' && !m.reviewOn ? 'real' : tone
  const group = m.reviewOn && r.g ? GROUP[r.g].label : ''
  const sev = group && r.g === 'real_issue' && r.ai?.severity ? r.ai.severity.toLowerCase() : ''
  const status = r.status === 'same' ? (r.fmt ? 'Format only' : 'Match') : titleOf(m, r)
  const meta = [r.page != null ? `p. ${r.page}` : '', r.moved ? 'Moved' : ''].filter(Boolean)
  const reason = r.ai?.reason || (r.elsewhere ? r.reason : '')
  const reasonHead = r.ai?.reason ? 'AI review' : 'Why it may be elsewhere'
  const canCopy = !!(r.L && r.L.trim())

  const fit = <T extends Seg>(segs: T[]): T[] => (pinned ? segs : around(segs))
  const left: PvSeg[] | null = r.status === 'only_right' ? null : fit(segments(r)[0])
  // The peek shows the approved line only: the checked text is the page right under the pointer.
  const right: PvSeg[] | null = r.status === 'only_left' || !pinned ? null : fit(pvSegs(r))
  // A block only one side has: all of its text is the difference, so all of it takes the tone.
  const leftWhole = r.status === 'only_left' ? ' pvc-whole pvc-whole-miss' : ''
  const rightWhole = r.status === 'only_right' ? ' pvc-whole' : ''

  const copy = async () => {
    if (!r.L) return
    const ok = await copyText(r.L)
    if (!ok) return
    setCopied(r.pos)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(null), 1500)
  }

  const stop = (e: React.SyntheticEvent) => e.stopPropagation()
  const headId = `${id}-head`
  const isCopied = copied === r.pos
  const clamp = pinned ? '' : ' pvc-clamp'

  return (
    <div
      ref={ref}
      id={id}
      className={`pv-card pv-card-${mode} pv-card-t-${toneCls}${sheet ? ' pv-card-sheet' : ''}`}
      role={pinned ? 'dialog' : 'tooltip'}
      aria-labelledby={pinned ? headId : undefined}
      data-status={r.status}
      dir="ltr"
      lang="en"
      // hidden until placed, so it never flashes at the wrong spot
      style={sheet ? undefined : { visibility: 'hidden' }}
      onClick={stop}
      onPointerDown={stop}
      onMouseDown={stop}
    >
      <div className="pvc-head">
        <div id={headId} className="pvc-tags">
          <span className="pvc-status">{status}</span>
          {group && (
            <>
              <span className="sr-only">, </span>
              <span className="pvc-verdict">
                {group}
                {sev && (
                  <>
                    {' · '}
                    <b className={`pvc-sev pvc-sev-${sev}`}>{severityWord(sev)}</b>
                  </>
                )}
              </span>
            </>
          )}
          {!pinned && decision && (
            <>
              <span className="sr-only">, </span>
              <span className={`pvc-marked pvc-marked-${decision}`}>
                <CheckIcon />
                Marked {DECISION_TEXT[decision]}
              </span>
            </>
          )}
        </div>
        {meta.length > 0 && (
          <span className="pvc-meta">
            {meta.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </span>
        )}
        {pinned && (
          <button type="button" className="pvc-x" aria-label="Close card (Esc)" title="Close card (Esc)" onClick={onClose}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        )}
      </div>

      <div className="pvc-body">
        <dl className="pvc-cmp">
          <div className="pvc-side">
            <dt>Approved</dt>
            <dd className={left ? `pvc-text${clamp}${leftWhole}` : 'pvc-none'} dir={left ? 'auto' : undefined}>
              {left ? <Pieces segs={left} /> : 'Not in the approved document'}
            </dd>
          </div>
          {(pinned || r.status === 'only_left') && (
            <div className="pvc-side">
              <dt>{m.nouns.head}</dt>
              <dd className={right ? `pvc-text${clamp}${rightWhole}` : 'pvc-none'} dir={right ? 'auto' : undefined}>
                {right ? <Pieces segs={right} /> : r.elsewhere ? `Not ${m.nouns.where}, possibly elsewhere` : `Not ${m.nouns.where}`}
              </dd>
            </div>
          )}
        </dl>

        {reason && (
          <div className="pvc-reason">
            <span className="ai-badge pvc-ai" aria-hidden="true">
              AI
            </span>
            <div className="pvc-reason-body">
              <span className="pvc-reason-label">{reasonHead}</span>
              <p className={pinned ? '' : 'pvc-clamp1'} dir="auto">
                {reason}
              </p>
            </div>
          </div>
        )}
      </div>

      {pinned ? (
        <div className="pv-card-actions pvc-foot">
          {r.issue && (
            <div className={`pvc-decide${decision ? ' pvc-decided' : ''}`} role="group" aria-label="Decide">
              <button
                type="button"
                className={`pvc-btn pvc-fix${decision === 'fix' ? ' pvc-on' : ''}`}
                aria-pressed={decision === 'fix'}
                title={decision === 'fix' ? 'Marked Needs fix (click to undo)' : 'Mark as Needs fix (F)'}
                onClick={() => onDecide(r.pos, decision === 'fix' ? null : 'fix')}
              >
                {decision === 'fix' ? <CheckIcon /> : <Dot />}
                Needs fix <span className="kbd pvc-k" aria-hidden="true">F</span>
              </button>
              <button
                type="button"
                className={`pvc-btn pvc-ok${decision === 'ok' ? ' pvc-on' : ''}`}
                aria-pressed={decision === 'ok'}
                title={decision === 'ok' ? 'Marked Not an issue (click to undo)' : 'Mark as Not an issue (X)'}
                onClick={() => onDecide(r.pos, decision === 'ok' ? null : 'ok')}
              >
                {decision === 'ok' ? <CheckIcon /> : <Dot />}
                Not an issue <span className="kbd pvc-k" aria-hidden="true">X</span>
              </button>
              {decision && (
                <button type="button" className="pvc-undo" onClick={() => onDecide(r.pos, null)} title="Undo decision" aria-label="Undo decision">
                  Undo
                </button>
              )}
            </div>
          )}
          <div className="pvc-tools">
            {canCopy && (
              <button
                type="button"
                className={`pvc-tool${isCopied ? ' pvc-copied' : ''}`}
                onClick={copy}
                title={isCopied ? 'Copied' : 'Copy the approved text'}
                aria-label={isCopied ? 'Copied' : 'Copy approved text'}
              >
                {isCopied ? <CheckIcon /> : <CopyIcon />}
                <span className="pvc-copy-label">{isCopied ? 'Copied' : 'Copy'}</span>
              </button>
            )}
            <button type="button" className="pvc-tool" onClick={() => onJump(r.pos)} title="Show side by side (S)" aria-label="Show side by side">
              <ColumnsIcon />
              <span>Side by side</span>
              <span className="kbd pvc-k pvc-k-s" aria-hidden="true">S</span>
            </button>
          </div>
          <span className="sr-only" aria-live="polite">
            {isCopied ? 'Approved text copied' : ''}
          </span>
        </div>
      ) : (
        <p className="pvc-hint">Click the mark to pin it and decide</p>
      )}
    </div>
  )
}
