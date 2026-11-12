'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useApp } from '@/contexts/AppContext'
import { useAuth } from '@/contexts/AuthContext'
import type { FilesInfo } from '@/lib/result'
import { href, type Route } from '@/lib/routes'
import { FileTag, Logo } from '@/components/ui/primitives'

export interface HandOff {
  copyFixList: () => void
  downloadCsv: () => void
  exportJson: () => void
  /** All real issues decided: the hand-off is the next step, so the button is primary. */
  ready: boolean
  /** Project checks only: turn the fix list into tickets. */
  createTickets?: () => void
}

export interface Crumb {
  label: string
  to?: Route
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  )
}

function HandOffMenu({ h, open, setOpen }: { h: HandOff; open: boolean; setOpen: (v: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const first = box.current?.querySelector<HTMLElement>('[role="menuitem"]')
    first?.focus()
    const onDown = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, setOpen])
  const pick = (f: () => void) => () => {
    setOpen(false)
    btn.current?.focus()
    f()
  }
  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`btn ${h.ready ? 'btn-primary' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Hand off ▾
      </button>
      {open && (
        <div
          ref={box}
          role="menu"
          aria-label="Hand off"
          className="menu"
          onKeyDown={(e) => {
            const items = [...(box.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
            const i = items.indexOf(document.activeElement as HTMLElement)
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus()
            } else if (e.key === 'Escape') {
              e.stopPropagation()
              setOpen(false)
              btn.current?.focus()
            }
          }}
        >
          <button type="button" role="menuitem" className="menu-item" onClick={pick(h.copyFixList)}>
            <b>Copy fix list</b>
            <span>Real issues and “Needs fix” items as plain text</span>
          </button>
          <button type="button" role="menuitem" className="menu-item" onClick={pick(h.downloadCsv)}>
            <b>Download CSV</b>
            <span>Every difference with labels and your decisions</span>
          </button>
          {h.createTickets && (
            <button type="button" role="menuitem" className="menu-item" onClick={pick(h.createTickets)}>
              <b>Create tickets</b>
              <span>One ticket for the fix list, a sub-ticket for each item</span>
            </button>
          )}
          <div className="menu-sep" />
          <button type="button" role="menuitem" className="menu-item minor" onClick={pick(h.exportJson)}>
            Export JSON (developers)
          </button>
        </div>
      )}
    </>
  )
}

/** Who is signed in, and the way out. */
function UserMenu() {
  const { me, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])
  if (!me) return null
  const label = me.user.name || me.user.email
  return (
    <div className="user-menu" ref={box}>
      <button type="button" className="user-btn" aria-haspopup="menu" aria-expanded={open} title={me.user.email} onClick={() => setOpen(!open)}>
        <span className="user-dot" aria-hidden>
          {label.trim().charAt(0).toUpperCase()}
        </span>
        <span className="user-name" dir="auto">
          {label}
        </span>
      </button>
      {open && (
        <div role="menu" aria-label="Account" className="menu user-pop">
          <div className="user-who">
            <b dir="auto">{label}</b>
            <span>{me.user.email}</span>
          </div>
          <div className="menu-sep" />
          <Link role="menuitem" className="menu-item" href={href({ name: 'account' })} onClick={() => setOpen(false)}>
            Account settings
          </Link>
          <button type="button" role="menuitem" className="menu-item minor" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export function Header({
  crumbs,
  current,
  files,
  onRerun,
  handOff,
}: {
  crumbs: Crumb[]
  /** Which nav link is the current page. */
  current: 'companies' | 'quick' | 'tickets' | null
  files?: FilesInfo | null
  onRerun?: (() => void) | null
  handOff?: HandOff | null
}) {
  const { theme, toggleTheme } = useApp()
  const { me } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const themeLabel = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
  return (
    <header className="hdr">
      <Link className="hdr-home" href={href({ name: 'companies' })} aria-label="Content QA: companies">
        <Logo />
        <span className="hdr-sep" />
        <span className="hdr-name">Content QA</span>
      </Link>
      <nav className="crumbs" aria-label="Breadcrumb">
        {crumbs.map((c, k) => (
          <span key={k} className="crumb">
            {k > 0 && <span className="crumb-sep" aria-hidden>›</span>}
            {c.to && k < crumbs.length - 1 ? (
              <Link href={href(c.to)} dir="auto">
                {c.label}
              </Link>
            ) : (
              <span dir="auto" aria-current={k === crumbs.length - 1 ? 'page' : undefined}>
                {c.label}
              </span>
            )}
          </span>
        ))}
      </nav>
      {files ? (
        <>
          <div className="hdr-files">
            <FileTag kind="docx" />
            <span className="hdr-file" title={`Approved: ${files.left}`}>
              {files.left}
            </span>
            <span className="hdr-arrow" aria-label="compared with">
              →
            </span>
            <FileTag kind={files.rightKind} />
            {files.rightUrl ? (
              <a className="hdr-file" href={files.rightUrl} target="_blank" rel="noopener noreferrer" title={files.rightUrl}>
                {files.right}
              </a>
            ) : (
              <span className="hdr-file" title={files.right}>
                {files.right}
              </span>
            )}
          </div>
          <div className="hdr-actions">
            {onRerun && (
              <button type="button" className="btn" onClick={onRerun}>
                Run again
              </button>
            )}
            {handOff && <HandOffMenu h={handOff} open={menuOpen} setOpen={setMenuOpen} />}
          </div>
        </>
      ) : (
        <div className="hdr-spacer" />
      )}
      <nav className="hdr-nav" aria-label="App">
        <Link className="nav-btn" href={href({ name: 'companies' })} aria-current={current === 'companies' ? 'page' : undefined}>
          Companies
        </Link>
        {me && (
          <Link className="nav-btn" href={href({ name: 'myTickets' })} aria-current={current === 'tickets' ? 'page' : undefined}>
            My tickets
          </Link>
        )}
        <Link className="nav-btn" href={href({ name: 'quick' })} aria-current={current === 'quick' ? 'page' : undefined}>
          Quick compare
        </Link>
        <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel}>
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>
        <UserMenu />
      </nav>
    </header>
  )
}
