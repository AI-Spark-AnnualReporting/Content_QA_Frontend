'use client'
import { useEffect, useState } from 'react'
import { getCheck, type CheckView } from '@/lib/api'
import { buildModel, type Model, type RowM } from '@/lib/model'

/** The check a website ticket was raised from, ready to show its differences on the ticket page. */
export interface DiffSource {
  m: Model
  byKey: Map<string, RowM>
  /** The project manager's review notes, by difference key. */
  notes: Record<string, string>
  /** The live page, on a web check. */
  url: string | null
  /** The checked file or page, as the check names it. */
  label: string
}

export type DiffState = { status: 'none' } | { status: 'loading' } | { status: 'missing' } | ({ status: 'ready' } & DiffSource)

// A check's result is large and does not change: one download per check per visit, shared by a fix list and its
// sub-tickets as you move between them.
const cache = new Map<string, Promise<DiffSource | null>>()

function load(pid: string, cid: string): Promise<DiffSource | null> {
  const k = `${pid}/${cid}`
  let p = cache.get(k)
  if (!p) {
    p = getCheck(pid, cid).then(
      (v: CheckView) => {
        if (!v.result) return null
        // the whole result, not the part of the document the page covers: every ticketed difference is in it
        const m = buildModel(v.result, false)
        const byKey = new Map<string, RowM>()
        for (const pos of m.issues) byKey.set(m.rows[pos].key, m.rows[pos])
        return { m, byKey, notes: v.triage?.n ?? {}, url: v.checked_url ?? null, label: v.check.label }
      },
      () => null,
    )
    p.then((r) => r ?? cache.delete(k)) // a failure is not remembered: the next visit tries again
    cache.set(k, p)
  }
  return p
}

/** Load (in the background, never blocking the ticket) the check a ticket was raised from. */
export function useDifference(pid: string, checkId: string | null): DiffState {
  const [state, setState] = useState<{ cid: string | null; v: DiffState }>({ cid: null, v: { status: 'none' } })
  useEffect(() => {
    if (!checkId) return
    let live = true
    load(pid, checkId).then((src) => {
      if (live) setState({ cid: checkId, v: src ? { status: 'ready', ...src } : { status: 'missing' } })
    })
    return () => {
      live = false
    }
  }, [pid, checkId])
  if (!checkId) return { status: 'none' }
  return state.cid === checkId ? state.v : { status: 'loading' }
}
