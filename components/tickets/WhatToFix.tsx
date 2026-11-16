'use client'
import { useMemo } from 'react'
import Link from 'next/link'
import { Spans } from '@/components/results/Rows'
import { useToast } from '@/contexts/ToastContext'
import { copyText } from '@/lib/export'
import { titleOf } from '@/lib/labels'
import type { Model, RowM } from '@/lib/model'
import { changes, segments, type Change } from '@/lib/segments'
import { GROUP, severityWord } from '@/lib/vocab'

/** What the fixer does, in one line: by the kind of difference. */
function instruction(m: Model, r: RowM): { verb: string; hint: string } {
  if (r.status === 'only_left')
    return r.elsewhere
      ? { verb: 'Check whether this text is on another page', hint: `It is in the approved content but was not found ${m.nouns.where}. If it is not on another page either, add it.` }
      : { verb: 'Add the missing text', hint: `It is in the approved content but not ${m.nouns.where}.` }
  if (r.status === 'only_right') return { verb: 'Remove this text', hint: `It is ${m.nouns.where} but not in the approved content.` }
  return { verb: 'Correct the text', hint: `Make it read exactly as the approved content.` }
}

/** One change as the fixer reads it: what is there now → what it should be. (The diff's "del" is approved-only
 * text, "ins" is checked-only text.) */
export function FixChip({ c }: { c: Change }) {
  if (c.del && c.ins)
    return (
      <span className="chg tk-fix-chg" dir="auto">
        <span className="tk-fix-now">{c.ins}</span>
        <span className="chg-arrow">→</span>
        <span className="tk-fix-should">{c.del}</span>
      </span>
    )
  return (
    <span className="chg tk-fix-chg" dir="auto">
      <span className="tk-fix-tag">{c.del ? 'Add' : 'Remove'}</span>
      {c.del ? <span className="tk-fix-should">{c.del}</span> : <span className="tk-fix-now">{c.ins}</span>}
    </span>
  )
}

/** The change of a sub-ticket in one line, for the fix list. */
export function ChangeLine({ m, r }: { m: Model; r: RowM }) {
  const ch = changes(r, 2)
  if (ch.length) return <span className="tk-chg-line">{ch.map((c, k) => <FixChip key={k} c={c} />)}</span>
  if (r.status === 'only_left') return <span className="tk-chg-line"><span className="tk-fix-tag tk-fix-tag-miss">{m.nouns.miss}</span></span>
  if (r.status === 'only_right') return <span className="tk-chg-line"><span className="tk-fix-tag tk-fix-tag-extra">{m.nouns.extra}</span></span>
  return null
}

/**
 * A website ticket as an instruction: what to change, from what to what, where, and why. Built from the check it
 * was raised from (the same highlighting as the review screen).
 */
export function WhatToFix({
  m,
  r,
  note,
  url,
  label,
  checkHref,
}: {
  m: Model
  r: RowM
  note: string
  url: string | null
  label: string
  checkHref: string
}) {
  const toast = useToast()
  const [ls, rs] = useMemo(() => segments(r), [r])
  const ch = useMemo(() => changes(r), [r])
  const ins = instruction(m, r)
  const a = r.ai
  const copy = (t: string, what: string) => void copyText(t).then((ok) => toast(ok ? `${what} copied` : 'Could not copy: the browser refused'))
  const nowLabel = m.nouns.head
  return (
    <section className="card tk-fix" aria-labelledby="tk-fix-h">
      <div className="tk-fix-head">
        <span className="tk-fix-eyebrow">What to fix</span>
        <h2 id="tk-fix-h">{ins.verb}</h2>
        <p className="tk-fix-hint">{ins.hint}</p>
        {ch.length > 0 && (
          <div className="tk-fix-chgs">
            {ch.map((c, k) => (
              <FixChip key={k} c={c} />
            ))}
          </div>
        )}
      </div>

      <div className="tk-fix-panes">
        <div className="tk-fix-pane tk-fix-pane-now">
          <div className="tk-fix-pane-head">
            <span className="col-label">Now · {nowLabel.replace(/^(On|In) the /, '')}</span>
            {r.R != null && (
              <button type="button" className="btn-quiet tk-copy" onClick={() => copy(r.R ?? '', 'Current text')}>
                Copy
              </button>
            )}
          </div>
          {r.status === 'only_left' ? (
            <span className="miss-tag">⁁ {r.elsewhere ? 'Not found on this page' : m.nouns.miss}</span>
          ) : (
            <Spans segs={rs} className="tk-fix-txt" />
          )}
        </div>
        <div className="tk-fix-pane tk-fix-pane-should">
          <div className="tk-fix-pane-head">
            <span className="col-label col-approved">Should read · Approved</span>
            {r.L != null && (
              <button type="button" className="btn-quiet tk-copy" onClick={() => copy(r.L ?? '', 'Approved text')}>
                Copy
              </button>
            )}
          </div>
          {r.status === 'only_right' ? <span className="tk-fix-empty">Nothing: this text is not in the approved content.</span> : <Spans segs={ls} className="tk-fix-txt" />}
        </div>
      </div>

      <dl className="tk-fix-facts">
        <div>
          <dt>Where</dt>
          <dd dir="auto">
            {r.sec}
            {r.page ? <span className="tk-fix-page"> · p. {r.page}</span> : null}
            <span className="tk-fix-src" dir="auto">
              {url ? (
                <a href={url} target="_blank" rel="noreferrer" className="btn-link">
                  Open the live page ↗
                </a>
              ) : (
                label
              )}
            </span>
          </dd>
        </div>
        {(a || r.g) && (
          <div>
            <dt>Why</dt>
            <dd>
              <span className="tk-fix-why">
                <b>{titleOf(m, r)}</b>
                {r.g && <span className={`pill tk-fix-verdict ${GROUP[r.g].cls}`}>{GROUP[r.g].label}</span>}
                {a?.severity && r.g === 'real_issue' && <span className={`fx-sev fx-sev-${a.severity}`}>{severityWord(a.severity)} severity</span>}
              </span>
              {(a?.reason || (r.elsewhere && r.reason)) && (
                <span className="tk-fix-reason" dir="auto">
                  {a?.reason || `The comparison noted: ${r.reason}.`}
                </span>
              )}
            </dd>
          </div>
        )}
      </dl>

      {note && (
        <p className="fx-note tk-fix-note" dir="auto">
          <b>Project manager’s note</b> {note}
        </p>
      )}

      <Link className="btn-link small tk-fix-link" href={checkHref}>
        See it in the check →
      </Link>
    </section>
  )
}
