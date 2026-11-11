'use client'
import { useState } from 'react'
import type { FailedView } from '@/lib/errors'

export function Failed({ view, onEdit, onRetry, editLabel }: { view: FailedView; onEdit: () => void; onRetry: () => void; editLabel?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <main className="screen">
      <div role="alert" className="narrow failed">
        <span className="failed-icon" aria-hidden>
          !
        </span>
        <div className="narrow-head">
          <h1>{view.title}</h1>
          <p className="failed-msg">{view.message}</p>
        </div>
        <div className="failed-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={onEdit}>
            {editLabel ?? (view.edit === 'url' ? 'Edit the address' : 'Change the files')}
          </button>
          <button type="button" className="btn btn-lg" onClick={onRetry}>
            Try again
          </button>
          {view.details && (
            <button type="button" className="btn-quiet push-right" aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? 'Hide details' : 'Show details'}
            </button>
          )}
        </div>
        {open && view.details && <pre className="failed-details">{view.details}</pre>}
      </div>
    </main>
  )
}
