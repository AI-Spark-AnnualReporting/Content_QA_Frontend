import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { saveTriage, type TriageData } from '@/lib/api'
import type { CompareResult } from '@/types'
import type { Decision } from './vocab'

/**
 * The reviewer's decisions ("Needs fix" / "Not an issue") and notes, kept in this browser.
 *
 * A comparison is keyed by its inputs (approved file name + checked file name or page URL), and each difference by
 * a hash of its status and both texts. So "Run again" after a fix keeps the decisions on differences that are still
 * there, and fixed ones simply disappear. Identical differences (186 "✓" cells) are told apart by their occurrence
 * number in reading order.
 */

const PREFIX = 'cqa-tri:v1:'
const INDEX = 'cqa-tri:index'
const KEEP = 40

/** cyrb53: a fast 53-bit string hash, as base 36. */
export function hash(s: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed
  let h2 = 0x41c6ce57 ^ seed
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

function normUrl(u: string): string {
  try {
    const x = new URL(u)
    return `${x.host.toLowerCase().replace(/^www\./, '')}${x.pathname.replace(/\/+$/, '')}${x.search}`
  } catch {
    return u.trim().toLowerCase()
  }
}

export function comparisonKey(r: CompareResult): string {
  const right = r.scrape?.url ? normUrl(r.scrape.url) : r.right.label.trim().toLowerCase()
  return hash(`${r.left.label.trim().toLowerCase()}\u0000${right}`)
}

/** One key per pair index: hash(status, left text, right text) + "." + occurrence. */
export function triageKeys(r: CompareResult): string[] {
  const seen = new Map<string, number>()
  return r.pairs.map((p) => {
    if (p.status === 'same') return ''
    const h = hash(`${p.status}\u0000${p.left?.text ?? ''}\u0000${p.right?.text ?? ''}`)
    const n = seen.get(h) ?? 0
    seen.set(h, n + 1)
    return `${h}.${n}`
  })
}

interface Stored {
  v: 1
  at: number
  left: string
  right: string
  d: Record<string, Decision>
  n: Record<string, string>
}

function storage(): Storage | null {
  try {
    const s = window.localStorage
    return s ?? null
  } catch {
    return null
  }
}

function load(key: string): Stored | null {
  try {
    const raw = storage()?.getItem(PREFIX + key)
    if (!raw) return null
    const v = JSON.parse(raw) as Stored
    return v && v.v === 1 ? { ...v, d: v.d ?? {}, n: v.n ?? {} } : null
  } catch {
    return null
  }
}

function readIndex(s: Storage): Record<string, number> {
  try {
    return JSON.parse(s.getItem(INDEX) || '{}') as Record<string, number>
  } catch {
    return {}
  }
}

/** Drop the oldest comparisons beyond KEEP (and `extra` more when space ran out). */
function prune(s: Storage, keepKey: string, extra = 0) {
  const idx = readIndex(s)
  const keys = Object.keys(idx).filter((k) => k !== keepKey).sort((x, y) => idx[x] - idx[y])
  const drop = Math.max(0, keys.length + 1 - KEEP) + extra
  for (const k of keys.slice(0, drop)) {
    s.removeItem(PREFIX + k)
    delete idx[k]
  }
  s.setItem(INDEX, JSON.stringify(idx))
}

/** Save; false when this browser refuses (private mode, full, blocked). */
function save(key: string, v: Stored): boolean {
  const s = storage()
  if (!s) return false
  const write = () => {
    s.setItem(PREFIX + key, JSON.stringify(v))
    const idx = readIndex(s)
    idx[key] = v.at
    s.setItem(INDEX, JSON.stringify(idx))
  }
  try {
    write()
    if (Object.keys(readIndex(s)).length > KEEP) prune(s, key)
    return true
  } catch {
    try {
      prune(s, key, 5)
      write()
      return true
    } catch {
      return false
    }
  }
}

export interface Triage {
  decisions: Record<string, Decision>
  notes: Record<string, string>
  /** False when decisions cannot be saved in this browser (they live in memory until the page closes). */
  persistent: boolean
  set: (key: string, v: Decision | null) => void
  /** Set many at once; returns a function that restores the previous decisions. */
  setMany: (keys: string[], v: Decision) => () => void
  setNote: (key: string, text: string) => void
  clear: () => void
}

/** Quick compare: decisions in this browser (localStorage), kept across re-runs of the same inputs. */
export function useLocalTriage(r: CompareResult): Triage {
  const key = useMemo(() => comparisonKey(r), [r])
  return useTriage(key, r.left.label, r.scrape?.url ?? r.right.label)
}

function useTriage(cmpKey: string, left: string, right: string): Triage {
  const [state, setState] = useState(() => {
    const s = load(cmpKey)
    return { d: s?.d ?? {}, n: s?.n ?? {} }
  })
  const [persistent, setPersistent] = useState(() => storage() != null)
  /** The latest decisions and notes (every change goes through the setters below, which update it first). */
  const ref = useRef(state)
  const noteTimer = useRef<number | null>(null)

  const persist = useCallback(
    (d: Record<string, Decision>, n: Record<string, string>) => {
      const ok = save(cmpKey, { v: 1, at: Date.now(), left, right, d, n })
      if (!ok) setPersistent(false)
    },
    [cmpKey, left, right],
  )

  const flush = useCallback(() => {
    if (noteTimer.current != null) {
      window.clearTimeout(noteTimer.current)
      noteTimer.current = null
      persist(ref.current.d, ref.current.n)
    }
  }, [persist])

  useEffect(() => {
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [flush])

  const set = useCallback(
    (key: string, v: Decision | null) => {
      const d = { ...ref.current.d }
      if (v) d[key] = v
      else delete d[key]
      const next = { d, n: ref.current.n }
      ref.current = next
      setState(next)
      persist(d, next.n)
    },
    [persist],
  )

  const setMany = useCallback(
    (keys: string[], v: Decision) => {
      const prev = ref.current.d
      const d = { ...prev }
      for (const k of keys) d[k] = v
      const next = { d, n: ref.current.n }
      ref.current = next
      setState(next)
      persist(d, next.n)
      return () => {
        const back = { d: prev, n: ref.current.n }
        ref.current = back
        setState(back)
        persist(prev, back.n)
      }
    },
    [persist],
  )

  const setNote = useCallback(
    (key: string, text: string) => {
      const n = { ...ref.current.n }
      if (text) n[key] = text
      else delete n[key]
      const next = { d: ref.current.d, n }
      ref.current = next
      setState(next)
      if (noteTimer.current != null) window.clearTimeout(noteTimer.current)
      noteTimer.current = window.setTimeout(() => {
        noteTimer.current = null
        persist(ref.current.d, ref.current.n)
      }, 400)
    },
    [persist],
  )

  const clear = useCallback(() => {
    const next = { d: {}, n: {} }
    ref.current = next
    setState(next)
    persist({}, {})
  }, [persist])

  return { decisions: state.d, notes: state.n, persistent, set, setMany, setNote, clear }
}

/**
 * A project check: decisions and notes saved with the check on the server (PUT, debounced; flushed when the page
 * closes). `initial` is what the server had when the check was opened.
 */
export function useServerTriage(pid: string, cid: string, initial: TriageData): Triage {
  const [state, setState] = useState(() => ({ d: initial.d ?? {}, n: initial.n ?? {} }))
  const [persistent, setPersistent] = useState(true)
  const ref = useRef(state)
  const timer = useRef<number | null>(null)

  const push = useCallback(
    (keepalive = false) => {
      if (timer.current != null) {
        window.clearTimeout(timer.current)
        timer.current = null
      }
      saveTriage(pid, cid, ref.current, keepalive).then(
        () => setPersistent(true),
        () => setPersistent(false),
      )
    },
    [pid, cid],
  )
  const schedule = useCallback(
    (ms: number) => {
      if (timer.current != null) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => push(), ms)
    },
    [push],
  )
  useEffect(() => {
    const flush = () => {
      if (timer.current != null) push(true)
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [push])

  const apply = useCallback(
    (next: { d: Record<string, Decision>; n: Record<string, string> }, ms: number) => {
      ref.current = next
      setState(next)
      schedule(ms)
    },
    [schedule],
  )

  const set = useCallback(
    (key: string, v: Decision | null) => {
      const d = { ...ref.current.d }
      if (v) d[key] = v
      else delete d[key]
      apply({ d, n: ref.current.n }, 150)
    },
    [apply],
  )
  const setMany = useCallback(
    (keys: string[], v: Decision) => {
      const prev = ref.current.d
      const d = { ...prev }
      for (const k of keys) d[k] = v
      apply({ d, n: ref.current.n }, 150)
      return () => apply({ d: prev, n: ref.current.n }, 150)
    },
    [apply],
  )
  const setNote = useCallback(
    (key: string, text: string) => {
      const n = { ...ref.current.n }
      if (text) n[key] = text
      else delete n[key]
      apply({ d: ref.current.d, n }, 400)
    },
    [apply],
  )
  const clear = useCallback(() => apply({ d: {}, n: {} }, 0), [apply])
  return { decisions: state.d, notes: state.n, persistent, set, setMany, setNote, clear }
}
