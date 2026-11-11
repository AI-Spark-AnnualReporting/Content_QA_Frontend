'use client'
import { useEffect, useRef } from 'react'
import type { CompareResult } from '@/types'
import { duration, nf, pageList, plural } from '@/lib/format'
import type { Model } from '@/lib/model'
import { pct } from '@/lib/result'
import { runStatusText } from '@/lib/vocab'

interface Tech {
  title: string
  badge: string
  ok: boolean
  rows: [string, string][]
}

function checkedList(m: Model): string[] {
  const r = m.result
  const out: string[] = []
  if (m.span) {
    const [a, b] = m.span
    out.push(
      m.scoped
        ? `Compared the part of the approved document this page covers: rows ${nf(a)}–${nf(b)} of ${nf(r.pairs.length)}.`
        : `Showing the whole approved document (${nf(r.pairs.length)} rows); this page covers rows ${nf(a)}–${nf(b)}.`,
    )
  } else out.push(m.kind === 'web' ? 'Compared every approved row that may belong on this page.' : 'Both documents compared in full, in reading order.')
  const s = r.scrape
  if (s) {
    const t = s.template
    if (t?.mode === 'none') out.push('Site menus and footers kept (not removed).')
    else if (t?.cache === 'learn-failed') out.push('Menus and footers could not be learned for this site, so they may show up as extra text on the page.')
    else if (t) out.push(`Site menus and footers removed${t.pages_learned ? ` (layout learned from ${plural(t.pages_learned, 'page')})` : ''}.`)
    out.push(`Page read in ${s.seconds.toFixed(1)} s, quality check ${s.quality === 'pass' ? 'passed' : 'flagged problems'}.`)
    for (const w of s.warnings ?? []) out.push(w)
    if (s.ai?.enabled) {
      const sm = s.ai.summary
      out.push(
        `AI clean-up${s.ai.model ? ` (${s.ai.model})` : ''}: ${s.ai.status ?? 'ran'}${sm ? ` · ${sm.dropped} dropped, ${sm.merged} merged, ${sm.reordered} moved, ${sm.restored} restored` : ''}.`,
      )
    }
  }
  const info = r.pdf ?? r.idml
  if (info) {
    const isIdml = !r.pdf
    out.push(`${plural(info.pages, 'page')} read${info.pages_read !== info.pages ? ` (${nf(info.pages_read)} of ${nf(info.pages)})` : ''}${(info.chrome_dropped_blocks ?? 0) > 0 ? '; running heads, footers and page numbers removed' : ''}.`)
    if (info.contents_pages.length) out.push(`Contents ${info.contents_pages.length === 1 ? 'page' : 'pages'} (p. ${pageList(info.contents_pages)}) not compared.`)
    if (info.ocr_pages.length) out.push(`p. ${pageList(info.ocr_pages)} read by text recognition: expect some misread words.`)
    if (isIdml && r.idml?.placed_graphics) out.push(`Text inside ${plural(r.idml.placed_graphics, 'placed image or chart', 'placed images and charts')} is not in the IDML, so it is not checked.`)
    if (!isIdml) out.push('Chart values drawn as shapes are not read.')
    for (const w of info.warnings) out.push(w)
  }
  for (const n of r.notes ?? []) out.push(n)
  const a = r.ai_review
  if (a?.enabled) {
    if (a.status === 'reviewed' || a.status === 'partial')
      out.push(`AI review labelled ${nf(a.reviewed ?? 0)} of ${nf(a.issues ?? 0)} differences.`)
    else out.push(`AI review: ${runStatusText(a.status)}.`)
    for (const f of a.fallbacks ?? []) out.push(f)
  } else if (a && !a.enabled) out.push('AI review was off: differences are not labelled.')
  return out
}

function techOf(m: Model): Tech[] {
  const r: CompareResult = m.result
  const out: Tech[] = []
  const a = r.ai_review
  if (a?.enabled) {
    const t = a.cost?.totals
    const changed = m.rows.filter((x) => x.ai && (x.ai.status === 'adjusted' || x.ai.status === 'downgraded'))
    out.push({
      title: 'AI review',
      badge: runStatusText(a.status),
      ok: a.status === 'reviewed' || a.status === 'no_issues',
      rows: [
        ['Model', [a.model, a.prompt_version].filter(Boolean).join(' · ') || 'n/a'],
        ['Differences', `${nf(a.issues ?? 0)} · ${nf(a.reviewed ?? 0)} labelled`],
        ['Batches', nf(a.chunks?.length ?? a.calls ?? 0)],
        ['Tokens in / out', t ? `${nf(t.input_tokens ?? 0)} / ${nf(t.output_tokens ?? 0)}` : 'n/a'],
        ['Time', a.seconds != null ? duration(a.seconds) : 'n/a'],
        ['Changed by checks', changed.length ? `${changed.slice(0, 5).map((x) => `#${x.i}`).join(', ')}${changed.length > 5 ? ` and ${nf(changed.length - 5)} more` : ''}` : 'none'],
        ['Refused labels', nf(a.rejections?.length ?? 0)],
      ],
    })
  }
  const s = r.scrape
  if (s) {
    out.push({
      title: 'Page read',
      badge: s.quality === 'pass' ? 'Quality passed' : 'Quality: check',
      ok: s.quality === 'pass',
      rows: [
        ['URL', s.url],
        ['Blocks', `${nf(s.blocks)} read${s.compared_blocks != null ? ` · ${nf(s.compared_blocks)} compared` : ''}`],
        ['Time', `${s.seconds.toFixed(1)} s`],
        ['Menus / footers', [s.template?.mode, s.template?.cache, s.template?.pages_learned != null ? `${s.template.pages_learned} pages` : null].filter(Boolean).join(' · ') || 'n/a'],
        ['AI clean-up', s.ai?.enabled ? (s.ai.model ?? 'on') : 'off'],
        ['Page', [s.page?.label, s.page?.lang].filter(Boolean).join(' · ') || 'n/a'],
      ],
    })
  }
  const info = r.pdf ?? r.idml
  if (info) {
    out.push({
      title: r.pdf ? 'PDF reader' : 'IDML reader',
      badge: plural(info.pages, 'page'),
      ok: !info.warnings.length,
      rows: [
        ['Pages read', `${nf(info.pages_read)} of ${nf(info.pages)}`],
        ['Furniture removed', info.chrome_dropped_blocks != null ? `${nf(info.chrome_dropped_blocks)} blocks` : 'n/a'],
        ['Contents pages', info.contents_pages.length ? pageList(info.contents_pages) : 'none'],
        ...(r.pdf ? ([['OCR pages', info.ocr_pages.length ? pageList(info.ocr_pages) : 'none']] as [string, string][]) : []),
        ...(r.idml ? ([['Placed graphics', nf(r.idml.placed_graphics ?? 0)]] as [string, string][]) : []),
      ],
    })
  }
  const sim = r.similarity
  out.push({
    title: 'Scores',
    badge: '0–100',
    ok: false,
    rows: [
      ['Approved coverage', [sim.approved_coverage_pct != null && `${sim.approved_coverage_pct.toFixed(2)} (all)`, sim.approved_coverage_confirmed_pct != null && `${sim.approved_coverage_confirmed_pct.toFixed(2)} (confirmed)`].filter(Boolean).join(' · ') || 'n/a'],
      ['Extra text', m.extra != null ? m.extra.toFixed(2) : 'n/a'],
      ['Blocks matched', sim.blocks_matched_pct.toFixed(2)],
      ['Overall similarity', sim.overall.toFixed(2)],
      ['Rows', `${nf(r.pairs.length)} · ${nf(m.differences)} differences`],
      ['Readers', [r.extractors?.left, r.extractors?.right].filter(Boolean).join(' → ') || 'n/a'],
    ],
  })
  return out
}

export function DetailsDrawer({
  m,
  onClose,
  onScope,
  persistent,
  storageNote,
  decidedCount,
  onClearDecisions,
}: {
  m: Model
  onClose: () => void
  onScope: (scoped: boolean) => void
  persistent: boolean
  storageNote?: string
  decidedCount: number
  onClearDecisions: () => void
}) {
  const close = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    close.current?.focus()
    return () => opener?.focus?.()
  }, [])
  const checked = checkedList(m)
  const tech = techOf(m)
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="About this result"
        className="drawer"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            onClose()
          } else if (e.key === 'Tab') {
            const f = [...(panel.current?.querySelectorAll<HTMLElement>('button, a, input') ?? [])]
            if (!f.length) return
            if (e.shiftKey && document.activeElement === f[0]) {
              e.preventDefault()
              f[f.length - 1].focus()
            } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
              e.preventDefault()
              f[0].focus()
            }
          }
        }}
      >
        <div className="drawer-head">
          <span>About this result</span>
          <button ref={close} type="button" className="sq-btn" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="drawer-body">
          <div className="dr-score">
            <div>
              <span className="dr-big">{m.coverage}</span> <span className="muted">of approved text found {m.nouns.where}</span>
            </div>
            {m.extra != null && <span className="small">Extra text not in the approved content: {pct(m.extra)}.</span>}
          </div>
          {m.span && (
            <div className="dr-sec">
              <span className="dr-label">Scope</span>
              <span className="small">
                {m.scoped ? 'Only the part of the approved document this page covers is shown.' : 'The whole approved document is shown.'}{' '}
                <button type="button" className="btn-link small" onClick={() => onScope(!m.scoped)}>
                  {m.scoped ? 'Show the whole document' : 'Show only this page’s part'}
                </button>
              </span>
            </div>
          )}
          <div className="dr-sec">
            <span className="dr-label">What was checked</span>
            <ul className="dr-list">
              {checked.map((c, k) => (
                <li key={k}>{c}</li>
              ))}
            </ul>
          </div>
          <div className="dr-sec">
            <span className="dr-label">Your decisions</span>
            <span className="small">
              {storageNote
                ? persistent
                  ? storageNote
                  : 'The last change could not be saved on the server: check that the backend is running.'
                : persistent
                  ? 'Saved in this browser, and kept when you run the same comparison again.'
                  : 'This browser does not allow saving: decisions are lost when the page closes.'}{' '}
              {decidedCount > 0 && (
                <button type="button" className="btn-link small" onClick={onClearDecisions}>
                  Clear {plural(decidedCount, 'decision')}
                </button>
              )}
            </span>
          </div>
          <div className="dr-sec">
            <span className="dr-label">Technical details</span>
            {tech.map((t) => (
              <div key={t.title} className="dr-tech">
                <div className="dr-tech-head">
                  <span>{t.title}</span>
                  <span className={`pill ${t.ok ? 'd-ok' : 'v-unreviewed'}`}>{t.badge}</span>
                </div>
                <div className="dr-kv">
                  {t.rows.map(([k, v]) => (
                    <div key={k} className="dr-kv-row">
                      <span className="muted">{k}</span>
                      <span className="mono">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </>
  )
}
