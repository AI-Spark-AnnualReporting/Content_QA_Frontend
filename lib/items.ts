import { chipOf, type Model } from './model'
import type { ChipKey, Decision } from './vocab'

/** What the document pane renders: section bands, rows, and folds of matching rows. */
export type Item =
  | { t: 'band'; sec: number }
  | { t: 'row'; pos: number }
  | { t: 'fold'; from: number; count: number; hidden: number; fmt: number; moved: number }

export interface Items {
  items: Item[]
  /** Row position -> item index (-1 when the row is folded away or filtered out). */
  itemOf: Int32Array
  /** Item index -> section index of the band above it. */
  secOfItem: Int32Array
  /** Positions of the differences that can be selected with j / k, in reading order. */
  nav: number[]
}

export interface ItemOptions {
  filters: Record<ChipKey, boolean>
  decisions: Record<string, Decision>
  search: string
  showSame: boolean
  /** Only the differences: no matching rows, no context rows, no folds. */
  diffOnly: boolean
  openFolds: ReadonlySet<number>
}

const hay = new WeakMap<Model, string[]>()

function haystack(m: Model): string[] {
  let h = hay.get(m)
  if (!h) {
    h = m.rows.map((r) => `${r.L ?? ''}\u0000${r.R ?? ''}\u0000${r.sec}`.toLowerCase())
    hay.set(m, h)
  }
  return h
}

export function buildItems(m: Model, o: ItemOptions): Items {
  const rows = m.rows
  const n = rows.length
  const items: Item[] = []
  const itemOf = new Int32Array(n).fill(-1)
  const secs: number[] = []
  const nav: number[] = []
  let lastSec = -1
  const vis = (pos: number) => {
    const r = rows[pos]
    return r.issue && o.filters[chipOf(r, o.decisions[r.key])]
  }
  const push = (pos: number) => {
    const r = rows[pos]
    if (r.secIdx !== lastSec) {
      items.push({ t: 'band', sec: r.secIdx })
      secs.push(r.secIdx)
      lastSec = r.secIdx
    }
    itemOf[pos] = items.length
    items.push({ t: 'row', pos })
    secs.push(lastSec)
    if (r.issue) nav.push(pos)
  }
  const q = o.search.trim().toLowerCase()
  if (o.diffOnly) {
    const h = q ? haystack(m) : null
    for (let pos = 0; pos < n; pos++) if (rows[pos].issue && vis(pos) && (!h || h[pos].includes(q))) push(pos)
  } else if (q) {
    const h = haystack(m)
    for (let pos = 0; pos < n; pos++) if (h[pos].includes(q) && (!rows[pos].issue || vis(pos))) push(pos)
  } else {
    const keep = new Uint8Array(n)
    for (let pos = 0; pos < n; pos++) {
      const r = rows[pos]
      if (r.issue) {
        if (vis(pos)) {
          keep[pos] = 1
          // one matching row of context on each side
          if (pos > 0 && !rows[pos - 1].issue) keep[pos - 1] = 1
          if (pos < n - 1 && !rows[pos + 1].issue) keep[pos + 1] = 1
        }
      } else if (o.showSame || r.heading) keep[pos] = 1
    }
    let pos = 0
    while (pos < n) {
      if (keep[pos]) {
        push(pos)
        pos++
        continue
      }
      let j = pos
      let hidden = 0
      let fmt = 0
      let moved = 0
      while (j < n && !keep[j]) {
        const r = rows[j]
        if (r.issue) hidden++
        else if (r.fmt) fmt++
        else if (r.moved) moved++
        j++
      }
      if ((j - pos <= 1 && !hidden) || o.openFolds.has(pos)) for (let k = pos; k < j; k++) push(k)
      else {
        items.push({ t: 'fold', from: pos, count: j - pos, hidden, fmt, moved })
        secs.push(lastSec)
      }
      pos = j
    }
  }
  return { items, itemOf, secOfItem: Int32Array.from(secs), nav }
}

/** The fold that hides a row, if any. */
export function foldOf(it: Items, pos: number): number | null {
  for (const x of it.items) if (x.t === 'fold' && x.from <= pos && pos < x.from + x.count) return x.from
  return null
}
