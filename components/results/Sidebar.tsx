'use client'
import { memo } from 'react'
import { nf } from '@/lib/format'

export interface SecCount {
  real: number
  check: number
  fa: number
  else: number
  decided: number
}

export type OutlineEntry =
  | { kind: 'group'; name: string }
  | { kind: 'sec'; idx: number; name: string; pages: string; c: SecCount }

export interface Verdict {
  title: string
  dot: 'red' | 'amber' | 'green'
  sub: string
  /** Leftovers on a "Ready to send" result, said rather than hidden. */
  note: string | null
}

const Outline = memo(function Outline({ entries, cur, onSection }: { entries: OutlineEntry[]; cur: number | null; onSection: (idx: number) => void }) {
  return (
    <div className="outline" role="list">
      {entries.map((e) =>
        e.kind === 'group' ? (
          <div key={`g-${e.name}`} dir="auto" className="out-group" role="presentation">
            {e.name}
          </div>
        ) : (
          <OutlineItem key={e.idx} e={e} cur={cur === e.idx} onSection={onSection} />
        ),
      )}
    </div>
  )
})

function OutlineItem({ e, cur, onSection }: { e: Extract<OutlineEntry, { kind: 'sec' }>; cur: boolean; onSection: (idx: number) => void }) {
  const c = e.c
  const open = c.real + c.check + c.fa + c.else
  const tot = Math.max(1, open + c.decided)
  const w = (n: number) => `${(n / tot) * 100}%`
  const label = open ? `${nf(open)} open${c.real ? `, ${nf(c.real)} real` : ''}` : c.decided ? 'all decided' : 'no differences'
  return (
    <button type="button" role="listitem" className={`out-sec ${cur ? 'out-cur' : ''}`} aria-current={cur ? 'location' : undefined} onClick={() => onSection(e.idx)} aria-label={`${e.name}${e.pages}: ${label}`}>
      <span className="out-line">
        <span dir="auto" className="out-name">
          {e.name}
          {e.pages && <span className="out-pages">{e.pages}</span>}
        </span>
        <span className={`out-count ${open ? (c.real ? 'oc-real' : 'oc-open') : 'oc-done'}`}>{open ? nf(open) : '✓'}</span>
      </span>
      <span className="out-bar" aria-hidden>
        <span className="ob-real" style={{ width: w(c.real) }} />
        <span className="ob-check" style={{ width: w(c.check) }} />
        <span className="ob-fa" style={{ width: w(c.fa + c.else) }} />
        <span className="ob-done" style={{ width: w(c.decided) }} />
      </span>
    </button>
  )
}

export function Sidebar({
  verdict,
  aiNote,
  onDetails,
  fix,
  ok,
  total,
  suggestion,
  bulk,
  setBulk,
  onDismissAll,
  onOnlyFa,
  done,
  onCopyFix,
  onCsv,
  search,
  setSearch,
  outline,
  curSec,
  onSection,
  open,
}: {
  verdict: Verdict
  aiNote: string | null
  onDetails: () => void
  fix: number
  ok: number
  total: number
  suggestion: { count: number; text: string } | null
  bulk: boolean
  setBulk: (v: boolean) => void
  onDismissAll: () => void
  onOnlyFa: () => void
  done: string | null
  onCopyFix: () => void
  onCsv: () => void
  search: string
  setSearch: (v: string) => void
  outline: OutlineEntry[]
  curSec: number | null
  onSection: (idx: number) => void
  open: boolean
}) {
  return (
    <aside className={`side ${open ? 'side-open' : ''}`} aria-label="Summary and outline">
      <div className="side-top">
        <div className="vd-title">
          <span className={`vd-dot vd-${verdict.dot}`} aria-hidden />
          <span>{verdict.title}</span>
        </div>
        <button type="button" className="vd-sub" onClick={onDetails} title="Share of the approved text found on the checked side">
          {verdict.sub} <span className="vd-link">Details</span>
        </button>
        {verdict.note && <span className="vd-note">{verdict.note}</span>}
        {aiNote && (
          <button type="button" className="vd-warn" onClick={onDetails}>
            {aiNote}
          </button>
        )}
        {total > 0 && (
          <div className="tri">
            <div className="tri-bar" aria-hidden>
              <div className="tri-fix" style={{ width: `${(fix / total) * 100}%` }} />
              <div className="tri-ok" style={{ width: `${(ok / total) * 100}%` }} />
            </div>
            <span className="tri-text">
              {nf(fix + ok)} of {nf(total)} decided
            </span>
          </div>
        )}
      </div>

      {suggestion && (
        <div className="side-card">
          <div className="sc-row">
            <span className="ai-badge" aria-hidden>
              AI
            </span>
            <span className="sc-text">
              <b>
                {nf(suggestion.count)} likely false {suggestion.count === 1 ? 'alarm' : 'alarms'}.
              </b>{' '}
              {suggestion.text}
            </span>
          </div>
          {bulk ? (
            <div className="sc-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={onDismissAll}>
                Yes, mark {nf(suggestion.count)} “Not an issue”
              </button>
              <button type="button" className="btn-quiet small" onClick={() => setBulk(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <div className="sc-actions">
              <button type="button" className="btn btn-sm" onClick={() => setBulk(true)}>
                Dismiss all {nf(suggestion.count)}
              </button>
              <button type="button" className="btn-link small" onClick={onOnlyFa}>
                Show only these
              </button>
            </div>
          )}
        </div>
      )}

      {done && (
        <div className="side-card">
          <div className="sc-row sc-center">
            <span className="ok-badge" aria-hidden>
              ✓
            </span>
            <b>Review complete</b>
          </div>
          <span className="sc-text">{done}</span>
          <div className="sc-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={onCopyFix}>
              Copy fix list
            </button>
            <button type="button" className="btn btn-sm" onClick={onCsv}>
              Download CSV
            </button>
          </div>
        </div>
      )}

      <div className="side-search">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search text or section" aria-label="Search text or section" />
      </div>
      <div className="side-label">
        <span>Outline</span>
        <span>Open</span>
      </div>
      <Outline entries={outline} cur={curSec} onSection={onSection} />
      <div className="keys" aria-label="Keyboard shortcuts">
        <span>
          <b>J K</b> next / prev
        </span>
        <span>
          <b>Enter</b> focus
        </span>
        <span>
          <b>F</b> needs fix
        </span>
        <span>
          <b>X</b> not an issue
        </span>
        <span>
          <b>P</b> page view
        </span>
      </div>
    </aside>
  )
}
