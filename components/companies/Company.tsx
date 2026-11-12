'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ApiError, can, createProject, deleteCompany, getCompany, renameCompany, type CompanyCard, type ProjectCard } from '@/lib/api'
import { Members } from '@/components/members/Members'
import { Confirm, Dialog } from '@/components/ui/dialog'
import { Dropzone } from '@/components/ui/dropzone'
import { Header } from '@/components/layout/Header'
import { useToast } from '@/contexts/ToastContext'
import { Segmented } from '@/components/ui/primitives'
import { useApp } from '@/contexts/AppContext'
import { ago } from '@/lib/dates'
import { nf, plural } from '@/lib/format'
import { useGo } from '@/hooks/useGo'
import { href } from '@/lib/routes'

/** A company's page: its projects, "New project", an inline rename, and "Delete company" while it is empty. */

function NewProject({ coid, onClose, maxMb }: { coid: string; onClose: () => void; maxMb: number }) {
  const go = useGo()
  const [name, setName] = useState('')
  const [language, setLanguage] = useState<'en' | 'ar'>('en')
  const [note, setNote] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [fileErr, setFileErr] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const ready = !!name.trim() && !!file && !busy
  async function submit() {
    if (!ready) return
    setBusy(true)
    setErr(null)
    try {
      const p = await createProject({ name: name.trim(), company: coid, language, note: note.trim(), file: file! })
      go({ name: 'project', pid: p.id })
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : String(e))
      setBusy(false)
    }
  }
  return (
    <Dialog title="New project" onClose={onClose} wide>
      <form
        className="dlg-form"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <div className="fld-row">
          <label className="fld">
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Annual Report 2025" required dir="auto" />
          </label>
          <div className="fld">
            <span id="lang-label">Language</span>
            <Segmented
              label="Language"
              value={language}
              onChange={setLanguage}
              options={[
                { value: 'en', label: 'English' },
                { value: 'ar', label: 'Arabic' },
              ]}
            />
          </div>
        </div>
        <div className="fld">
          <span>Approved document (the first source of truth)</span>
          <Dropzone
            file={file}
            onChange={setFile}
            accept={['docx']}
            maxMb={maxMb}
            title="Drop the approved .docx, or browse"
            hint={`Up to ${maxMb} MB`}
            error={fileErr}
            onError={setFileErr}
            label="Approved document (.docx)"
          />
        </div>
        <label className="fld">
          <span>Note (optional)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Approved by the client on 12 Oct" />
        </label>
        {err && (
          <div role="alert" className="field-err">
            {err}
          </div>
        )}
        <div className="dlg-actions">
          <button type="button" className="btn btn-lg" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-lg btn-primary" disabled={!ready}>
            {busy ? 'Creating…' : 'Create project'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function Card({ p }: { p: ProjectCard }) {
  return (
    <Link className="pcard" href={href({ name: 'project', pid: p.id })}>
      <div className="pcard-top">
        <span dir="auto" className="pcard-name">
          {p.name}
        </span>
        <span className="lang-tag">{p.language.toUpperCase()}</span>
      </div>
      {p.sot && (
        <span className="pcard-sot" title="The current source of truth">
          <span className="sot-dot" aria-hidden />
          <span className="sr-only">Source of truth: </span>
          <span dir="auto" className="pcard-file">
            {p.sot.name}
          </span>
        </span>
      )}
      <span className="pcard-foot">
        {nf(p.versions)} {p.versions === 1 ? 'version' : 'versions'} · {nf(p.checks)} {p.checks === 1 ? 'check' : 'checks'} · {ago(p.last_activity)}
        {p.running > 0 && <span className="pill run-pill">{p.running} running</span>}
      </span>
    </Link>
  )
}

/** The company name as a heading; a pencil turns it into a field (Enter saves, Esc cancels, blur saves). */
function CompanyName({ co, onRenamed }: { co: CompanyCard; onRenamed: (co: CompanyCard) => void }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(co.name)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (editing) input.current?.select()
  }, [editing])
  function start() {
    setName(co.name)
    setErr(null)
    setEditing(true)
  }
  async function save() {
    const n = name.trim()
    if (!n || n === co.name) {
      setEditing(false)
      return
    }
    setBusy(true)
    try {
      onRenamed(await renameCompany(co.id, n))
      setEditing(false)
      setErr(null)
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : String(e))
      input.current?.focus()
    } finally {
      setBusy(false)
    }
  }
  if (!editing)
    return (
      <div className="title-row">
        <h1 dir="auto">{co.name}</h1>
        <button type="button" className="icon-btn co-edit" onClick={start} aria-label="Rename company" title="Rename company">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
          </svg>
        </button>
      </div>
    )
  return (
    <div className="co-rename">
      <div className="title-row">
        <input
          ref={input}
          className="co-rename-input"
          value={name}
          dir="auto"
          maxLength={160}
          aria-label="Company name"
          disabled={busy}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            if (!busy && !err) void save()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void save()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              setEditing(false)
            }
          }}
        />
        <button type="button" className="btn btn-sm btn-primary" disabled={busy || !name.trim()} onMouseDown={(e) => e.preventDefault()} onClick={() => void save()}>
          {busy ? 'Saving…' : 'Save'}
        </button>
        <button type="button" className="btn btn-sm" disabled={busy} onMouseDown={(e) => e.preventDefault()} onClick={() => setEditing(false)}>
          Cancel
        </button>
      </div>
      {err && (
        <div role="alert" className="field-err">
          {err}
        </div>
      )}
    </div>
  )
}

export function Company({ coid }: { coid: string }) {
  const go = useGo()
  const { config } = useApp()
  const toast = useToast()
  const [co, setCo] = useState<CompanyCard | null>(null)
  const [list, setList] = useState<ProjectCard[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [team, setTeam] = useState(false)
  const [busy, setBusy] = useState(false)
  const [delErr, setDelErr] = useState<string | null>(null)

  const running = useRef(false)
  useEffect(() => {
    running.current = !!list?.some((p) => p.running)
  }, [list])

  useEffect(() => {
    const ac = new AbortController()
    const load = () =>
      getCompany(coid, ac.signal).then(
        (v) => {
          setCo(v.company)
          setList(v.projects)
          setError(null)
        },
        (e) => {
          if ((e as Error).name !== 'AbortError') setError(e instanceof Error ? e.message : String(e))
        },
      )
    void load()
    // refresh while a comparison runs somewhere (its "running" pill)
    const t = window.setInterval(() => {
      if (running.current) void load()
    }, 3000)
    return () => {
      ac.abort()
      window.clearInterval(t)
    }
  }, [coid])

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!list) return []
    return s ? list.filter((p) => `${p.name} ${p.sot?.name ?? ''}`.toLowerCase().includes(s)) : list
  }, [list, q])

  async function remove() {
    setBusy(true)
    setDelErr(null)
    try {
      await deleteCompany(coid)
      toast('Company deleted')
      go({ name: 'companies' })
    } catch (e) {
      setDelErr(e instanceof ApiError ? e.message : String(e))
      setBusy(false)
    }
  }

  if (error || !co || !list)
    return (
      <>
        <Header crumbs={[{ label: 'Companies', to: { name: 'companies' } }, { label: error ? 'Not found' : 'Loading…' }]} current={null} />
        <main className="screen">
          <div className="page">{error ? <div role="alert" className="field-err">{error}</div> : <p className="muted">Loading the company…</p>}</div>
        </main>
      </>
    )

  return (
    <>
      <Header crumbs={[{ label: 'Companies', to: { name: 'companies' } }, { label: co.name }]} current={null} />
      <main className="screen">
        <div className="page">
          <div className="page-head">
            <div className="page-head-main">
              {can(co.role, 'manage') ? (
                <CompanyName co={co} onRenamed={(c) => setCo({ ...c, role: co.role })} />
              ) : (
                <div className="title-row">
                  <h1 dir="auto">{co.name}</h1>
                </div>
              )}
              <p>
                {list.length === 0
                  ? 'No projects yet. A project is one report in one language: it keeps the approved Word versions and every check made against the source of truth.'
                  : `${plural(list.length, 'project')} · each keeps its approved Word versions and every check made against the source of truth.`}
              </p>
            </div>
            <div className="page-head-actions">
              <button type="button" className="btn btn-lg" onClick={() => setTeam(true)}>
                Team
              </button>
              {can(co.role, 'manage') && (
                <button type="button" className="btn btn-primary btn-lg" onClick={() => setCreating(true)}>
                  New project
                </button>
              )}
            </div>
          </div>
          {list.length === 0 ? (
            <div className="empty card">
              <h2>No projects in {co.name} yet</h2>
              <p>Create one with its approved Word document, then check drafts, PDFs, IDML files and web pages against it.</p>
              <div className="empty-actions">
                {can(co.role, 'manage') && (
                  <button type="button" className="btn btn-primary btn-lg" onClick={() => setCreating(true)}>
                    New project
                  </button>
                )}
                {can(co.role, 'manage') && (
                  <button type="button" className="btn btn-lg btn-soft" onClick={() => setDeleting(true)}>
                    Delete company
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="list-tools">
                <input type="search" className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" aria-label="Search projects" />
                <Link className="btn-link small" href={href({ name: 'quick' })}>
                  Quick compare without a project
                </Link>
              </div>
              {shown.length === 0 ? (
                <p className="muted">No project matches “{q}”.</p>
              ) : (
                <div className="pgrid">
                  {shown.map((p) => (
                    <Card key={p.id} p={p} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </main>
      {team && <Members coid={coid} company={co.name} onClose={() => setTeam(false)} />}
      {creating && <NewProject coid={coid} onClose={() => setCreating(false)} maxMb={config?.max_upload_mb ?? 50} />}
      {deleting && (
        <Confirm
          title={`Delete ${co.name}?`}
          body={<>The company has no projects, so nothing else is removed. This cannot be undone.</>}
          action="Delete company"
          busy={busy}
          error={delErr}
          onClose={() => setDeleting(false)}
          onConfirm={() => void remove()}
        />
      )}
    </>
  )
}
