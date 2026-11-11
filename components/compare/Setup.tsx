'use client'
import { useState } from 'react'
import type { AppConfig } from '@/lib/api'
import { Dropzone } from '@/components/ui/dropzone'
import { FileTag, Segmented, Switch } from '@/components/ui/primitives'
import { fileKind } from '@/lib/files'
import { canCompare, urlOk, type FieldErrors, type Form } from '@/lib/form'

function aiReviewText(f: Form, config: AppConfig | null): { text: string; warn: string | null } {
  const r = config?.ai_review
  if (r && !r.has_key) return { text: 'No OpenAI key on the server: differences will be listed without AI labels.', warn: null }
  if (!f.aiReview) return { text: 'Differences are listed without AI labels.', warn: null }
  const base = `Labels each difference as a real issue, uncertain or a likely false alarm, with a reason${r?.model ? ` (${r.model})` : ''}. Sends difference text to OpenAI.`
  const k = f.mode === 'docs' && f.right ? fileKind(f.right) : null
  if (k === 'pdf' || k === 'idml')
    return {
      text: base,
      warn: `A designed ${k === 'pdf' ? 'PDF' : 'IDML'} can have thousands of differences: the AI review takes several minutes.`,
    }
  return { text: base, warn: null }
}

export function Setup({
  form,
  set,
  errors,
  setErrors,
  config,
  banner,
  clearBanner,
  onCompare,
  onBack,
  title = 'New comparison',
  intro = 'Check a copy of the report against the client-approved Word document. Every difference is listed. Nothing is edited.',
  fixedLeft,
  busy,
  backLabel = '← Back to results',
}: {
  form: Form
  set: (patch: Partial<Form>) => void
  errors: FieldErrors
  setErrors: (patch: Partial<FieldErrors>) => void
  config: AppConfig | null
  banner: string | null
  clearBanner: () => void
  onCompare: () => void
  /** "Back to results" while a result exists. */
  onBack: (() => void) | null
  title?: string
  intro?: string
  /** In a project: the source of truth is the approved document (shown locked, not uploaded). */
  fixedLeft?: { name: string; added: string; note: string }
  /** The comparison is being started (the upload is running). */
  busy?: boolean
  backLabel?: string
}) {
  const [urlTouched, setUrlTouched] = useState(false)
  const maxMb = config?.max_upload_mb ?? 50
  const ready = fixedLeft ? (form.mode === 'docs' ? !!form.right : urlOk(form.url)) : canCompare(form)
  const review = aiReviewText(form, config)
  const reviewAvailable = config?.ai_review?.has_key !== false
  const sends = [form.aiReview && reviewAvailable && 'difference text for the AI review', form.mode === 'url' && form.aiScraper && 'page text for the AI clean-up'].filter(Boolean)
  const hint = !form.left && !fixedLeft
    ? 'Add the approved document first.'
    : !ready
      ? form.mode === 'docs'
        ? 'Add the file to check.'
        : 'Enter the full page address, starting with https://'
      : `Files stay on this computer${sends.length ? `; ${sends.join(' and ')} ${sends.length > 1 ? 'are' : 'is'} sent to OpenAI` : ''}.`

  return (
    <main className="screen">
      <div className="setup">
        <div className="setup-head">
          <h1>{title}</h1>
          <p>{intro}</p>
          {onBack && (
            <button type="button" className="btn-link" onClick={onBack}>
              {backLabel}
            </button>
          )}
        </div>

        {banner && (
          <div role="status" className="banner">
            <span>{banner}</span>
            <button type="button" className="btn-quiet" onClick={clearBanner}>
              Dismiss
            </button>
          </div>
        )}

        <section className="card setup-card">
          <div className="step">
            <div className="step-head">
              <span className="step-n">1</span>
              <span className="step-title">Approved document</span>
              <span className="step-note">The source of truth · Word .docx</span>
            </div>
            {fixedLeft ? (
              <div className="dz-file dz-locked">
                <FileTag kind="docx" big />
                <div className="dz-file-info">
                  <div className="dz-file-name" title={fixedLeft.name}>
                    {fixedLeft.name}
                  </div>
                  <div className="dz-file-meta">
                    <span className="sot-badge">Source of truth</span> added {fixedLeft.added}
                    {fixedLeft.note ? ` · ${fixedLeft.note}` : ''}
                  </div>
                </div>
              </div>
            ) : (
              <Dropzone
                file={form.left}
                onChange={(f) => set({ left: f })}
                accept={['docx']}
                maxMb={maxMb}
                title="Drop the approved .docx, or browse"
                hint={`Up to ${maxMb} MB`}
                error={errors.left}
                onError={(e) => setErrors({ left: e })}
                label="Approved document (.docx)"
              />
            )}
          </div>

          <div className="step">
            <div className="step-head">
              <span className="step-n">2</span>
              <span className="step-title">What to check</span>
              <Segmented
                label="What to check"
                value={form.mode}
                onChange={(mode) => set({ mode })}
                options={[
                  { value: 'docs', label: 'A file' },
                  { value: 'url', label: 'A web page' },
                ]}
              />
            </div>
            {form.mode === 'docs' ? (
              <Dropzone
                file={form.right}
                onChange={(f) => set({ right: f })}
                accept={['docx', 'pdf', 'idml']}
                maxMb={maxMb}
                title="Drop a Word draft, PDF or InDesign .idml, or browse"
                hint={`Up to ${maxMb} MB · PDFs need selectable text`}
                error={errors.right}
                onError={(e) => setErrors({ right: e })}
                label="Document to check (.docx, .pdf or .idml)"
              />
            ) : (
              <div className="url-field">
                <input
                  type="url"
                  aria-label="Page address"
                  aria-invalid={!!errors.url}
                  className={`url-input ${errors.url ? 'url-bad' : ''}`}
                  value={form.url}
                  placeholder="https://www.example.com/annual-report/page"
                  onChange={(e) => {
                    set({ url: e.target.value })
                    if (errors.url) setErrors({ url: null })
                  }}
                  onBlur={() => {
                    setUrlTouched(true)
                    if (form.url.trim() && !urlOk(form.url)) setErrors({ url: 'Enter a full URL starting with https://' })
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && ready) onCompare()
                  }}
                />
                {errors.url && (urlTouched || errors.url.length > 40) && (
                  <div role="alert" className="field-err">
                    {errors.url}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="opts">
            <div className="opt">
              <div className="opt-text">
                <span className="opt-title">AI review</span>
                <span className="opt-desc">{review.text}</span>
                {review.warn && form.aiReview && reviewAvailable && <span className="opt-warn">{review.warn}</span>}
              </div>
              <Switch on={form.aiReview && reviewAvailable} disabled={!reviewAvailable} onChange={(v) => set({ aiReview: v })} label="AI review" />
            </div>
            {form.mode === 'url' && (
              <>
                <div className="opt">
                  <div className="opt-text">
                    <span className="opt-title">AI clean-up of the page</span>
                    <span className="opt-desc">
                      {form.aiScraper
                        ? 'Drops leftover button labels, joins split lines and fixes reading order. It never writes text.'
                        : 'Off: the page is read by the rules only. Measured on 94 pages, AI clean-up helped 1 and hurt 12.'}
                    </span>
                  </div>
                  <Switch on={form.aiScraper} onChange={(v) => set({ aiScraper: v })} label="AI clean-up of the page" />
                </div>
                <div className="opt opt-wrap">
                  <div className="opt-text">
                    <span className="opt-title">Site menus and footers</span>
                    <span className="opt-desc">A new site takes about a minute to learn the first time.</span>
                  </div>
                  <Segmented
                    label="Site menus and footers"
                    value={form.template}
                    onChange={(template) => set({ template })}
                    options={[
                      { value: 'auto', label: 'Remove' },
                      { value: 'none', label: 'Keep' },
                    ]}
                  />
                </div>
              </>
            )}
          </div>
        </section>

        <div className="compare-row">
          <button type="button" className="btn btn-primary compare-btn" disabled={!ready || busy} onClick={onCompare}>
            {busy ? 'Starting…' : 'Compare'}
          </button>
          <span className="compare-hint">{hint}</span>
        </div>
      </div>
    </main>
  )
}
