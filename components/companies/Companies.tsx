'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ApiError, createCompany, listCompanies, type CompanyCard } from '@/lib/api'
import { Dialog } from '@/components/ui/dialog'
import { Header } from '@/components/layout/Header'
import { useApp } from '@/contexts/AppContext'
import { useAuth } from '@/contexts/AuthContext'
import { ago } from '@/lib/dates'
import { nf, plural } from '@/lib/format'
import { useGo } from '@/hooks/useGo'
import { href } from '@/lib/routes'

/** The first screen: one tile per company. Projects live inside a company. */

function NewCompany({ onClose }: { onClose: () => void }) {
  const go = useGo()
  const [name, setName] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const ready = !!name.trim() && !busy
  async function submit() {
    if (!ready) return
    setBusy(true)
    setErr(null)
    try {
      const co = await createCompany(name.trim())
      go({ name: 'company', coid: co.id })
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : String(e))
      setBusy(false)
    }
  }
  return (
    <Dialog title="Add company" onClose={onClose}>
      <form
        className="dlg-form"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <label className="fld">
          <span>Company name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Bupa Arabia" required dir="auto" maxLength={160} />
        </label>
        <p className="muted small">Its projects (one per report and language) are created inside the company.</p>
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
            {busy ? 'Adding…' : 'Add company'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function Initials({ name }: { name: string }) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const text = (parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2)).toUpperCase()
  return (
    <span className="cocard-mark" aria-hidden>
      {text}
    </span>
  )
}

function Tile({ co }: { co: CompanyCard }) {
  return (
    <Link className="pcard cocard" href={href({ name: 'company', coid: co.id })}>
      <div className="cocard-head">
        <Initials name={co.name} />
        <span dir="auto" className="pcard-name cocard-name">
          {co.name}
        </span>
      </div>
      <span className="pcard-foot">
        {co.projects === 0 ? 'No projects yet' : `${nf(co.projects)} ${co.projects === 1 ? 'project' : 'projects'}`}
        {co.projects > 0 && ` · ${ago(co.last_activity)}`}
        {co.running > 0 && <span className="pill run-pill">{co.running} running</span>}
      </span>
    </Link>
  )
}

export function Companies() {
  const { config } = useApp()
  const { me } = useAuth()
  const canAdd = !!me?.can_create_company
  const [list, setList] = useState<CompanyCard[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)

  const running = useRef(false)
  useEffect(() => {
    running.current = !!list?.some((co) => co.running)
  }, [list])

  useEffect(() => {
    const ac = new AbortController()
    const load = () =>
      listCompanies(ac.signal).then(
        (l) => {
          setList(l)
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
  }, [])

  const oldBackend = config != null && !config.companies
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!list) return []
    return s ? list.filter((co) => co.name.toLowerCase().includes(s)) : list
  }, [list, q])
  const nProjects = list?.reduce((n, co) => n + co.projects, 0) ?? 0

  return (
    <>
      <Header crumbs={[{ label: 'Companies' }]} current="companies" />
      <main className="screen">
        <div className="page">
          <div className="page-head">
            <div className="page-head-main">
              <h1>Companies</h1>
              <p>
                Each company holds its projects: one per report and language, with the approved Word versions and the checks made against them.
                {list && list.length > 0 && ` ${plural(list.length, 'company', 'companies')}, ${plural(nProjects, 'project')}.`}
              </p>
            </div>
            {canAdd && (
              <button type="button" className="btn btn-primary btn-lg" onClick={() => setAdding(true)}>
                Add company
              </button>
            )}
          </div>
          {oldBackend ? (
            <div role="alert" className="field-err">
              The server is running code from before companies. Restart the backend, then reload this page.
            </div>
          ) : error ? (
            <div role="alert" className="field-err">
              {error}
            </div>
          ) : list == null ? (
            <p className="muted">Loading companies…</p>
          ) : list.length === 0 ? (
            <div className="empty card">
              <h2>No companies yet</h2>
              <p>
                {canAdd
                  ? 'Add the client company first, then create its projects with their approved Word documents.'
                  : 'You are not on any company’s team yet. Ask an owner or admin of the company to invite you.'}
              </p>
              <div className="empty-actions">
                {canAdd && (
                  <button type="button" className="btn btn-primary btn-lg" onClick={() => setAdding(true)}>
                    Add company
                  </button>
                )}
                <Link className="btn btn-lg" href={href({ name: 'quick' })}>
                  Quick compare without a project
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="list-tools">
                <input type="search" className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search companies" aria-label="Search companies" />
                <Link className="btn-link small" href={href({ name: 'quick' })}>
                  Quick compare without a project
                </Link>
              </div>
              {shown.length === 0 ? (
                <p className="muted">No company matches “{q}”.</p>
              ) : (
                <div className="pgrid cogrid">
                  {shown.map((co) => (
                    <Tile key={co.id} co={co} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </main>
      {adding && <NewCompany onClose={() => setAdding(false)} />}
    </>
  )
}
