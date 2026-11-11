'use client'
import { useEffect, useState } from 'react'
import type { JobProgress } from '@/lib/api'
import { Spinner } from '@/components/ui/primitives'
import { duration } from '@/lib/format'
import { estimate, stageViews, type ProgressTrack } from '@/lib/progress'

export function Progress({
  title,
  names,
  progress,
  track,
  startedAt,
  hint,
}: {
  title: string
  names: string[]
  progress: JobProgress | null
  track: ProgressTrack
  startedAt: number
  /** Also says how to stop the comparison: there is no Cancel button here. */
  hint: string
}) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(t)
  }, [])

  const stages = stageViews(names, track, progress)
  const eta = estimate(track, progress, now)
  const current = stages[track.cur]
  return (
    <main className="screen">
      <div className="narrow">
        <div className="narrow-head">
          <h1>Comparing…</h1>
          <span className="narrow-sub">{title}</span>
        </div>
        <div className="card stages">
          <ol>
            {stages.map((s) => (
              <li key={s.name} className={`stage stage-${s.state}`}>
                <span className="stage-mark">
                  {s.state === 'done' ? <span className="stage-check" aria-label="done">✓</span> : s.state === 'current' ? <Spinner /> : <span className="stage-dot" />}
                </span>
                <div className="stage-body">
                  <div className="stage-line">
                    <span className="stage-name">{s.name}</span>
                    <span className="stage-detail" title={s.detail}>
                      {s.detail}
                    </span>
                  </div>
                  {(s.bar != null || s.barText) && (
                    <>
                      {s.bar != null && (
                        <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s.bar * 100)} aria-label="AI review">
                          <div style={{ width: `${(s.bar * 100).toFixed(1)}%` }} />
                        </div>
                      )}
                      <span className="stage-bar-text">{s.barText}</span>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="sr-only" aria-live="polite">
          {current ? current.name : ''}
        </div>
        <div className="progress-foot">
          <span className="elapsed">{duration((now - startedAt) / 1000)} elapsed</span>
          {eta && <span className="muted">· {eta}</span>}
        </div>
        <p className="small-hint">{hint}</p>
      </div>
    </main>
  )
}
