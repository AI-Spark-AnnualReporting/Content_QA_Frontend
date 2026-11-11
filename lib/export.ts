import { statusLabel, type Model, type RowM } from './model'
import { categoryText, DECISION_TEXT, GROUP, type Decision } from './vocab'

/** One difference as plain text, for a ticket or an email. */
export function issueText(m: Model, r: RowM, note: string | undefined): string {
  const g = r.g ? GROUP[r.g].label : statusLabel(m, r)
  const cat = r.ai?.category && r.ai.category !== 'uncertain' ? ` · ${categoryText(r.ai.category)}` : ''
  const sev = r.ai?.severity ? ` (${r.ai.severity})` : ''
  const lines = [`#${r.i} · ${statusLabel(m, r)} · ${g}${cat}${sev}`, `Section: ${r.sec}${r.page ? ` · p. ${r.page}` : ''}`]
  if (r.L != null) lines.push(`Approved: ${r.L}`)
  lines.push(r.R != null ? `${m.nouns.head}: ${r.R}` : `${r.elsewhere ? 'Possibly on another page' : m.nouns.miss}.`)
  if (r.ai?.reason) lines.push(`Model’s reason: ${r.ai.reason}`)
  else if (r.elsewhere && r.reason) lines.push(`Why it may be elsewhere: ${r.reason}`)
  if (note) lines.push(`Note: ${note}`)
  return lines.join('\n')
}

/** Real issues not dismissed, plus everything marked "Needs fix", in reading order. */
export function fixRows(m: Model, decisions: Record<string, Decision>): RowM[] {
  return m.issues
    .map((pos) => m.rows[pos])
    .filter((r) => decisions[r.key] === 'fix' || (r.g === 'real_issue' && decisions[r.key] !== 'ok'))
}

export function fixList(m: Model, decisions: Record<string, Decision>, notes: Record<string, string>): { text: string; count: number } {
  const rows = fixRows(m, decisions)
  const head = [
    `Content QA: ${m.result.left.label} → ${m.result.scrape?.url ?? m.result.right.label}`,
    `${new Date().toISOString().slice(0, 10)} · ${m.coverage} of approved text found ${m.nouns.where}${m.scoped ? ' (the part of the document this page covers)' : ''}`,
    `${rows.length} ${rows.length === 1 ? 'item' : 'items'} to fix`,
  ]
  return { text: `${head.join('\n')}\n\n${rows.map((r) => issueText(m, r, notes[r.key])).join('\n\n')}`, count: rows.length }
}

/** A CSV cell: quoted, and a leading formula character neutralised (but "+3.1" and "-5%" stay numbers). */
function cell(v: unknown): string {
  let s = v == null ? '' : String(v)
  if (/^[=@\t\r]/.test(s) || /^[+-][^\d.]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

export function csv(m: Model, decisions: Record<string, Decision>, notes: Record<string, string>): string {
  const head = ['Row', 'Status', 'AI verdict', 'Category', 'Severity', 'Decision', 'Section', 'Page', 'Approved text', 'Checked text', 'Model reason', 'Note']
  const lines = [head.map(cell).join(',')]
  for (const pos of m.issues) {
    const r = m.rows[pos]
    const d = decisions[r.key]
    lines.push(
      [
        r.i,
        statusLabel(m, r),
        r.g ? GROUP[r.g].label : '',
        r.ai?.category ? categoryText(r.ai.category) : '',
        r.ai?.severity ?? '',
        d ? DECISION_TEXT[d] : 'To review',
        r.sec,
        r.page ?? '',
        r.L ?? '',
        r.R ?? '',
        r.ai?.reason || (r.elsewhere ? r.reason : ''),
        notes[r.key] ?? '',
      ]
        .map(cell)
        .join(','),
    )
  }
  return `﻿${lines.join('\r\n')}`
}

export function exportJson(m: Model, decisions: Record<string, Decision>, notes: Record<string, string>): string {
  const byIndex: Record<number, Decision> = {}
  const notesByIndex: Record<number, string> = {}
  for (const r of m.rows) {
    if (!r.issue) continue
    if (decisions[r.key]) byIndex[r.i] = decisions[r.key]
    if (notes[r.key]) notesByIndex[r.i] = notes[r.key]
  }
  return JSON.stringify({ ...m.result, review: { decisions: byIndex, notes: notesByIndex } }, null, 2)
}

function slug(s: string): string {
  return s.replace(/^https?:\/\//, '').replace(/\.[a-z0-9]+$/i, '').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').slice(0, 40)
}

export function fileStem(m: Model): string {
  return `content-qa-${slug(m.result.left.label)}-vs-${slug(m.result.scrape?.url ?? m.result.right.label)}-${new Date().toISOString().slice(0, 10)}`
}

export function download(name: string, text: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch {
      return false
    }
  }
}
