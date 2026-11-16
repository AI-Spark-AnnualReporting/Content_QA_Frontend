'use client'
import { useEffect, useRef, type ReactNode } from 'react'

/** A modal dialog: focus moves in (and back out on close), Tab stays inside, Esc and the scrim close it. */
export function Dialog({ title, onClose, children, wide, className }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const first = box.current?.querySelector<HTMLElement>('input:not([type=hidden]), textarea, button.btn-primary, button')
    first?.focus()
    // Esc closes even when focus has left the dialog (after an error, a click on the backdrop text…)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      opener?.focus?.()
    }
  }, [])
  return (
    <>
      <div className="scrim dlg-scrim" onClick={onClose} />
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`dlg ${wide ? 'dlg-wide' : ''} ${className ?? ''}`}
        onKeyDown={(e) => {
          if (e.key === 'Tab') {
            const f = [...(box.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not([type=hidden]):not(:disabled), textarea') ?? [])]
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
        <div className="dlg-head">
          <h2>{title}</h2>
          <button type="button" className="sq-btn" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="dlg-body">{children}</div>
      </div>
    </>
  )
}

/** "Delete X?" with what goes, and a red confirm button. */
export function Confirm({
  title,
  body,
  action,
  onConfirm,
  onClose,
  busy,
  error,
}: {
  title: string
  body: ReactNode
  action: string
  onConfirm: () => void
  onClose: () => void
  busy?: boolean
  error?: string | null
}) {
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="dlg-text">{body}</div>
      {error && (
        <div role="alert" className="field-err">
          {error}
        </div>
      )}
      <div className="dlg-actions">
        <button type="button" className="btn btn-lg" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-lg btn-danger" disabled={busy} onClick={onConfirm}>
          {busy ? 'Working…' : action}
        </button>
      </div>
    </Dialog>
  )
}
