'use client'
import { useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import type { AiBlock } from '@/types'
import { statusLabel, type Model, type RowM } from '@/lib/model'
import { changes, segments } from '@/lib/segments'
import { confidenceText, DECISION_TEXT, GROUP, modelLabelText, TICKET_STATUS_TEXT, type Decision, type TicketStatusKey } from '@/lib/vocab'
import { Spans } from './Rows'
import { titleOf, verdictText } from '@/lib/labels'

function aiCleanup(m: Model, r: RowM): AiBlock | null {
  const ai = m.result.scrape?.ai
  if (!ai?.enabled || !ai.blocks || !r.rightId) return null
  for (const id of [r.rightId, ...r.rightParts]) if (ai.blocks[id]) return ai.blocks[id]
  return null
}

const DECISION_WORDS: Record<string, string> = {
  retype: 're-typed it',
  merge: 'merged pieces',
  reorder: 'moved it',
  restore: 'restored it',
}

/** The selected difference, large: what changed, both texts, the model's reason, and the decision. */
export function Lens({
  m,
  r,
  decision,
  note,
  posText,
  onDecide,
  onNote,
  onCopy,
  onPrev,
  onNext,
  onClose,
  onRelated,
  ticket,
  onTicket,
}: {
  m: Model
  r: RowM
  decision: Decision | undefined
  note: string
  posText: string
  onDecide: (v: Decision | null) => void
  onNote: (t: string) => void
  onCopy: () => void
  onPrev: () => void
  onNext: () => void
  onClose: () => void
  onRelated: (pairIndex: number) => void
  /** Project checks: the ticket this difference already has (a link to it). */
  ticket?: { key: string; status: TicketStatusKey; href: string } | null
  /** Project checks: raise a ticket from this difference (absent when the reviewer may not, or there is one). */
  onTicket?: () => void
}) {
  const [ls, rs] = useMemo(() => segments(r), [r])
  const ch = useMemo(() => changes(r), [r])
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.focus({ preventScroll: true })
  }, [r.pos])
  const a = r.ai
  const g = r.g!
  const showVerdict = m.reviewOn || g === 'elsewhere'
  const cleanup = aiCleanup(m, r)
  const guardHead = a?.status === 'adjusted' ? 'Adjusted by checks' : a?.status === 'downgraded' ? 'Downgraded by checks' : null
  const modelSaid = a && (a.status === 'adjusted' || a.status === 'downgraded') ? modelLabelText(a.model) : ''
  return (
    <div className="lens-wrap" data-pos={r.pos}>
      <div className="lens" ref={box} tabIndex={-1} role="group" aria-label={`Difference #${r.i}`}>
        <div className="lens-head">
          <div className="lens-title-col">
            <div dir="auto" className="lens-where">
              <span className="mono">#{r.i}</span>
              <span>·</span>
              <span>{r.sec}</span>
              {r.page != null && <span className="pill pill-page">p. {r.page}</span>}
            </div>
            <div className="lens-title-row">
              <span className="lens-title">{m.reviewOn ? titleOf(m, r) : statusLabel(m, r)}</span>
              {showVerdict && <span className={`pill lens-pill ${GROUP[g].cls}`}>{verdictText(r)}</span>}
            </div>
          </div>
          <div className="lens-nav">
            <span className="muted small">{posText}</span>
            <button type="button" className="sq-btn" aria-label="Previous difference (K)" onClick={onPrev}>
              ↑
            </button>
            <button type="button" className="sq-btn" aria-label="Next difference (J)" onClick={onNext}>
              ↓
            </button>
            <button type="button" className="esc-btn" aria-label="Close (Esc)" title="Close (Esc)" onClick={onClose}>
              Esc
            </button>
          </div>
        </div>
        {ch.length > 0 && (
          <div className="lens-changes">
            {ch.map((c, k) => (
              <span key={k} dir="auto" className="chg">
                {c.del && <span className="chg-del">{c.del}</span>}
                {c.del && c.ins && <span className="chg-arrow">→</span>}
                {c.ins && <span className="chg-ins">{c.ins}</span>}
              </span>
            ))}
          </div>
        )}
        <div className="lens-panes">
          <div className="lens-pane">
            <span className="col-label col-approved">Approved</span>
            {r.status === 'only_right' ? <span className="lens-empty">Not in the approved content.</span> : <Spans segs={ls} className="txt-lens" />}
          </div>
          <div className="lens-pane lens-pane-right">
            <span className="col-label">{m.nouns.head}</span>
            {r.status === 'only_left' && !r.elsewhere && <span className="miss-tag miss-tag-lg">⁁ {m.nouns.miss}</span>}
            {r.elsewhere && <span className="else-text">Not on this page. It may be on another page of the site.</span>}
            {r.status !== 'only_left' && <Spans segs={rs} className="txt-lens" />}
          </div>
        </div>
        {(a?.reason || (r.elsewhere && r.reason) || cleanup) && (
          <div className="lens-reason">
            <span className="ai-badge" aria-hidden>
              AI
            </span>
            <div className="lens-reason-body">
              {a?.reason ? (
                <>
                  <span className="lens-reason-head">Model’s reason{confidenceText(a.confidence) ? ` · ${confidenceText(a.confidence)} confident` : ''}</span>
                  <span dir="auto" className="lens-reason-text">
                    {a.reason}
                  </span>
                </>
              ) : r.elsewhere && r.reason ? (
                <>
                  <span className="lens-reason-head">Why it may be elsewhere</span>
                  <span className="lens-reason-text">The comparison noted: {r.reason}.</span>
                </>
              ) : null}
              {guardHead && (a?.guard || modelSaid) && (
                <span className="lens-guard">
                  <b>{guardHead}.</b> {a?.guard}
                  {modelSaid && ` The model said: ${modelSaid}.`}
                </span>
              )}
              {a && a.related.length > 0 && (
                <span className="lens-related">
                  Related:
                  {a.related.map((j) => (
                    <button key={j} type="button" className="btn-link" onClick={() => onRelated(j)}>
                      #{j}
                    </button>
                  ))}
                </span>
              )}
              {cleanup && (
                <span className="lens-guard">
                  <b>AI clean-up {cleanup.ai_decision.split('+').map((d) => DECISION_WORDS[d] ?? d).join(' and ')}.</b>
                  {cleanup.ai_reason ? ` ${cleanup.ai_reason}` : ''}
                </span>
              )}
            </div>
          </div>
        )}
        <div className="lens-foot">
          {decision ? (
            <>
              <span className={`done-label ${decision === 'fix' ? 'd-fix' : 'd-ok'}`}>Marked: {DECISION_TEXT[decision].toLowerCase()}</span>
              <button type="button" className="btn-quiet" onClick={() => onDecide(null)}>
                Change
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-primary btn-lens" onClick={() => onDecide('fix')}>
                Needs fix <span className="kbd">F</span>
              </button>
              <button type="button" className="btn btn-lens" onClick={() => onDecide('ok')}>
                Not an issue <span className="kbd">X</span>
              </button>
            </>
          )}
          {/* a note is saved with a decision (the database keeps notes on decided differences only) */}
          <input
            className="note-input"
            value={note}
            onChange={(e) => onNote(e.target.value)}
            disabled={!decision}
            aria-label="Note for the designer"
            placeholder={decision ? 'Note for the designer (optional)' : 'Decide first, then add a note'}
            title={decision ? undefined : 'Mark it Needs fix or Not an issue to add a note'}
          />
          {ticket ? (
            <Link className="btn btn-lens lens-ticket" href={ticket.href} title={`Ticket ${ticket.key}: ${TICKET_STATUS_TEXT[ticket.status]}`}>
              {ticket.key} · {TICKET_STATUS_TEXT[ticket.status]}
            </Link>
          ) : (
            onTicket && (
              <button type="button" className="btn btn-lens" title="Raise a ticket from this difference" onClick={onTicket}>
                Create ticket <span className="kbd">T</span>
              </button>
            )
          )}
          <button type="button" className="btn btn-lens" title="Copy as text for a ticket or email" onClick={onCopy}>
            Copy
          </button>
        </div>
      </div>
    </div>
  )
}
