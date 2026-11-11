'use client'
import { useEffect, useState } from 'react'
import { ApiError, getProject, startCheck, type Project } from '@/lib/api'
import { Header } from '@/components/layout/Header'
import { useApp } from '@/contexts/AppContext'
import { day } from '@/lib/dates'
import { useGo } from '@/hooks/useGo'
import { useForm } from '@/hooks/useForm'
import { Setup } from '@/components/compare/Setup'

/** "Compare to a new file or web page": the upload form with the project's source of truth as the approved side. */
export function ProjectCompare({ pid }: { pid: string }) {
  const go = useGo()
  const { config } = useApp()
  const { form, set, errors, setErrors } = useForm(config)
  const [p, setP] = useState<Project | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const ac = new AbortController()
    getProject(pid, ac.signal).then(setP, (e) => {
      if ((e as Error).name !== 'AbortError') setError(e instanceof Error ? e.message : String(e))
    })
    return () => ac.abort()
  }, [pid])

  const crumbs = [
    { label: 'Companies', to: { name: 'companies' as const } },
    ...(p ? [{ label: p.company.name, to: { name: 'company' as const, coid: p.company.id } }] : []),
    { label: p?.name ?? '…', to: { name: 'project' as const, pid } },
    { label: 'Compare' },
  ]
  if (error || !p)
    return (
      <>
        <Header crumbs={crumbs} current={null} />
        <main className="screen">
          <div className="page">{error ? <div role="alert" className="field-err">{error}</div> : <p className="muted">Loading…</p>}</div>
        </main>
      </>
    )
  const sot = p.versions.find((v) => v.id === p.sot)!

  async function compare() {
    setBusy(true)
    setBanner(null)
    try {
      const reviewOn = form.aiReview && config?.ai_review?.has_key !== false
      const input = form.mode === 'docs' ? { file: form.right! } : { url: form.url.trim(), template: form.template, aiScraper: form.aiScraper }
      const r = await startCheck(pid, input, reviewOn)
      go({ name: 'check', pid, cid: r.check.id })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (e instanceof ApiError && e.status === 400) setErrors(form.mode === 'docs' ? { right: msg } : { url: msg })
      else setBanner(msg)
      setBusy(false)
    }
  }

  return (
    <>
      <Header crumbs={crumbs} current={null} />
      <Setup
        form={form}
        set={set}
        errors={errors}
        setErrors={setErrors}
        config={config}
        banner={banner}
        clearBanner={() => setBanner(null)}
        onCompare={() => void compare()}
        onBack={() => go({ name: 'project', pid })}
        backLabel={`← Back to ${p.name}`}
        title="Compare to the source of truth"
        intro="Check a Word draft, the designed PDF or IDML, or a page of the website against the project’s source of truth. The file or page and the result are saved in the project."
        fixedLeft={{ name: sot.name, added: day(sot.added), note: sot.note }}
        busy={busy}
      />
    </>
  )
}
