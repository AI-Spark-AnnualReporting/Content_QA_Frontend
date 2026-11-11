import { statusLabel, type Model, type RowM } from './model'
import { categoryText, GROUP, severityWord } from './vocab'

/** "Real issue · High" */
export function verdictText(r: RowM): string {
  if (!r.g) return ''
  const sev = r.ai?.severity && r.g === 'real_issue' ? ` · ${severityWord(r.ai.severity)}` : ''
  return GROUP[r.g].label + sev
}

/** The row's headline: the AI category when it has one, else the status. */
export function titleOf(m: Model, r: RowM): string {
  return r.ai?.category && r.ai.category !== 'uncertain' ? categoryText(r.ai.category) : statusLabel(m, r)
}
