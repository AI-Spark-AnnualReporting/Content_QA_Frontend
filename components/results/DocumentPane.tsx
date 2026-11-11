'use client'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import type { Item, Items } from '@/lib/items'
import type { Model } from '@/lib/model'
import type { Decision } from '@/lib/vocab'
import { BandRow, FoldRow, PlainRow, SlimRow, type RowActions } from './Rows'

export interface ScrollReq {
  pos: number
  align: 'start' | 'center' | 'auto'
  n: number
}

const HEAD = 40

function estimate(m: Model, it: Item, slim: boolean, lens: boolean): number {
  if (it.t === 'band') return 38
  if (it.t === 'fold') return 36
  if (lens) return 440
  if (slim) return 36
  const r = m.rows[it.pos]
  const len = Math.max(r.L?.length ?? 0, r.R?.length ?? 0)
  return 48 + 22 * Math.floor(len / 80) + (r.issue ? 26 : 0)
}

/** The side-by-side document: virtualised rows, folds and section bands, with a sticky column header. */
export function DocumentPane({
  m,
  it,
  selPos,
  focus,
  decisions,
  notes,
  actions,
  secMeta,
  renderLens,
  scrollReq,
  onCurSec,
  showSame,
  setShowSame,
  empty,
}: {
  m: Model
  it: Items
  selPos: number
  focus: boolean
  decisions: Record<string, Decision>
  notes: Record<string, string>
  actions: RowActions
  secMeta: (sec: number) => string
  renderLens: (pos: number) => ReactNode
  scrollReq: ScrollReq | null
  onCurSec: (sec: number | null) => void
  showSame: boolean
  setShowSame: (v: boolean) => void
  empty: string
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const items = it.items
  const virt = useVirtualizer({
    count: items.length,
    getScrollElement: () => scroller.current,
    estimateSize: (i) => {
      const x = items[i]
      if (x.t !== 'row') return estimate(m, x, false, false)
      const r = m.rows[x.pos]
      const lens = focus && x.pos === selPos && r.issue
      return estimate(m, x, !!decisions[r.key] && x.pos !== selPos && r.issue, lens)
    },
    getItemKey: (i) => {
      const x = items[i]
      return x.t === 'row' ? `r${x.pos}` : x.t === 'fold' ? `f${x.from}` : `b${i}`
    },
    overscan: 8,
    scrollMargin: HEAD,
    scrollPaddingStart: HEAD + 38,
    scrollPaddingEnd: 40,
  })

  // scroll to a requested row once it is in the list (after filters / folds changed)
  const handled = useRef(0)
  useLayoutEffect(() => {
    if (!scrollReq || scrollReq.n === handled.current) return
    const idx = it.itemOf[scrollReq.pos]
    if (idx < 0) return
    handled.current = scrollReq.n
    const el = scroller.current
    const box = virt.measurementsCache[idx]
    if (el && box && scrollReq.align === 'auto') {
      const top = el.scrollTop + HEAD + 38
      const bottom = el.scrollTop + el.clientHeight - 40
      if (box.start >= top && box.end <= bottom) return
    }
    virt.scrollToIndex(idx, { align: scrollReq.align === 'auto' ? 'center' : scrollReq.align })
  }, [scrollReq, it, virt])

  const vItems = virt.getVirtualItems()
  const offset = virt.scrollOffset ?? 0
  const first = vItems.find((v) => v.end > offset + HEAD)
  const cur = first ? it.secOfItem[first.index] : null
  const curRef = useRef<number | null>(null)
  useEffect(() => {
    if (cur !== curRef.current) {
      curRef.current = cur
      onCurSec(cur)
    }
  })
  const showOverlay = first != null && cur != null && cur >= 0 && !(items[first.index].t === 'band' && first.start >= offset + HEAD - 2) && offset > 0

  return (
    <div ref={scroller} className="doc" data-focus={focus ? 'on' : undefined} role="region" aria-label="Differences">
      <div className="colhead">
        <div className="colhead-cell">
          <span className="col-label col-approved">Approved</span>
          <span className="colhead-name">{m.result.left.label}</span>
        </div>
        <div />
        <div className="colhead-cell">
          <span className="col-label">{m.nouns.head}</span>
          <span className="colhead-name">{m.result.scrape?.url ?? m.result.right.label}</span>
        </div>
        <label className="allrows">
          <input type="checkbox" checked={showSame} onChange={(e) => setShowSame(e.target.checked)} />
          All rows
        </label>
      </div>
      {showOverlay && cur != null && (
        <div className="band-sticky" aria-hidden>
          <BandRow name={m.sections[cur].name} meta={secMeta(cur)} />
        </div>
      )}
      {items.length === 0 ? (
        <div className="doc-empty">{empty}</div>
      ) : (
        <div className="vlist" style={{ height: virt.getTotalSize() }}>
          {vItems.map((v) => {
            const x = items[v.index]
            let body: ReactNode
            if (x.t === 'band') body = <BandRow name={m.sections[x.sec].name} meta={secMeta(x.sec)} />
            else if (x.t === 'fold') body = <FoldRow from={x.from} count={x.count} hidden={x.hidden} fmt={x.fmt} moved={x.moved} actions={actions} />
            else {
              const r = m.rows[x.pos]
              const sel = x.pos === selPos
              const d = decisions[r.key]
              if (sel && focus && r.issue) body = renderLens(x.pos)
              else if (r.issue && d && !sel) body = <SlimRow m={m} r={r} decision={d} note={notes[r.key] ?? ''} actions={actions} />
              else body = <PlainRow m={m} r={r} sel={sel} decision={d} actions={actions} />
            }
            return (
              <div key={v.key} data-index={v.index} ref={virt.measureElement} className={`vrow ${x.t === 'row' && x.pos === selPos ? 'vrow-sel' : ''}`} style={{ transform: `translateY(${v.start - HEAD}px)` }}>
                {body}
              </div>
            )
          })}
        </div>
      )}
      <div className="doc-tail" />
    </div>
  )
}
