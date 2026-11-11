'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { CompareError, compareDocs, compareDocUrl, type JobProgress } from '@/lib/api'
import { Header, type HandOff } from '@/components/layout/Header'
import { MOCK, PARAMS, useApp } from '@/contexts/AppContext'
import { failedView, isFileProblem, type FailedView } from '@/lib/errors'
import { fileKind } from '@/lib/files'
import { canCompare, type Form } from '@/lib/form'
import { advance, newTrack, runInfo, type ProgressTrack } from '@/lib/progress'
import { filesOf } from '@/lib/result'
import { useLocalTriage } from '@/lib/triage'
import { useForm } from '@/hooks/useForm'
import { mockFor, mockVariant } from '@/lib/mocks/mock'
import type { CompareResult } from '@/types'
import { Failed } from '@/components/compare/Failed'
import { Progress } from '@/components/compare/Progress'
import { Workspace } from '@/components/results/Workspace'
import { Setup } from '@/components/compare/Setup'

/** ?mock=1&variant=docs|near|off|fallback|crash|budget|noissues|legacy|big|bigoff|ar picks the sample shown on load. */
const MOCK_VARIANT = PARAMS.get('variant')
/** &screen=setup opens on the form; &fail=400|422|502|unreachable|old makes Compare fail that way. */
const MOCK_SCREEN = PARAMS.get('screen')
const MOCK_FAIL = PARAMS.get('fail')
const ASYNC_VARIANTS = new Set(['big', 'bigoff', 'ar'])

type Screen = 'setup' | 'progress' | 'failed' | 'results'

interface Run {
  form: Form
  names: string[]
  title: string
  hint: string
  startedAt: number
}

function abortError() {
  return new DOMException('The comparison was cancelled.', 'AbortError')
}

/** Mock mode: a scripted job through the real progress screen. */
async function mockJob(form: Form, names: string[], signal: AbortSignal, onProgress: (p: JobProgress) => void): Promise<CompareResult> {
  const sleep = (ms: number) =>
    new Promise<void>((res, rej) => {
      const t = setTimeout(res, ms)
      signal.addEventListener('abort', () => {
        clearTimeout(t)
        rej(abortError())
      })
    })
  if (MOCK_FAIL === 'unreachable') throw new CompareError('unreachable', 'Could not reach the server. Is the backend running at http://127.0.0.1:8020?')
  if (MOCK_FAIL === 'old')
    throw new CompareError('old_backend', 'The backend is running old code (no background comparisons). Restart it: press Ctrl+C in its terminal, run python main.py again, then compare again.')
  if (MOCK_FAIL === '400') throw new CompareError('http', `The approved document must be a Word .docx file ('${form.left?.name}' is a PDF)`, 400)
  const detail = [form.left?.name ?? '', form.mode === 'url' ? form.url : (form.right?.name ?? ''), '1,071 and 1,072 blocks', '']
  let seconds = 0
  for (let k = 0; k < names.length; k++) {
    const name = names[k]
    if (name === 'AI review') {
      const total = 6
      for (let d = 0; d <= total; d++) {
        onProgress({ status: 'running', stage: name, detail: null, ai: { issues: 214, total, done: d, cost_usd: d * 0.0042 }, seconds })
        await sleep(700)
      }
    } else {
      onProgress({ status: 'running', stage: name, detail: detail[k] || null, ai: null, seconds })
      await sleep(600)
      if (MOCK_FAIL === '422' && k === 1)
        throw new CompareError('job_failed', 'The site answered “page not found” for this address.\nGET → 404\npage looks like a not-found page (title “Page not found”)', 422, 'job')
      if (MOCK_FAIL === '502' && k === 1) throw new CompareError('job_failed', 'Timed out loading the page after 3 tries.\nnet::ERR_TIMED_OUT', 502, 'job')
    }
    seconds += 1
  }
  return mockFor(form.mode, form.aiReview)
}

/** Compare two files or a file and a page without a project: nothing is saved (decisions stay in this browser). */
export function Quick() {
  const { config } = useApp()
  const { form, setForm, set, errors, setErrors } = useForm(config)
  const [screen, setScreen] = useState<Screen>(MOCK && MOCK_SCREEN !== 'setup' ? 'results' : 'setup')
  const [banner, setBanner] = useState<string | null>(null)
  const [result, setResult] = useState<CompareResult | null>(() =>
    MOCK && MOCK_SCREEN !== 'setup' && !ASYNC_VARIANTS.has(MOCK_VARIANT ?? '') ? mockVariant(MOCK_VARIANT) : null,
  )
  const [runId, setRunId] = useState(0)
  const [run, setRun] = useState<Run | null>(null)
  const [lastRun, setLastRun] = useState<Form | null>(null)
  const [progress, setProgress] = useState<JobProgress | null>(null)
  const [track, setTrack] = useState<ProgressTrack>(() => newTrack(5))
  const [failed, setFailed] = useState<FailedView | null>(null)
  const [handOff, setHandOff] = useState<HandOff | null>(null)
  const abort = useRef<AbortController | null>(null)

  // big / Arabic samples are generated on demand (kept out of the main bundle)
  useEffect(() => {
    if (!MOCK || MOCK_SCREEN === 'setup' || !ASYNC_VARIANTS.has(MOCK_VARIANT ?? '')) return
    import('@/lib/mocks/mockBig').then((mod) => {
      setResult(MOCK_VARIANT === 'ar' ? mod.arResult() : mod.bigResult(MOCK_VARIANT === 'big'))
    })
  }, [])

  // leaving quick compare cancels a running comparison (nothing is saved here)
  useEffect(() => () => abort.current?.abort(), [])

  const start = useCallback(
    async (f: Form) => {
      if (!canCompare(f)) {
        setScreen('setup')
        return
      }
      const reviewOn = f.aiReview && config?.ai_review?.has_key !== false
      const rk = f.mode === 'docs' && f.right ? fileKind(f.right) : null
      const { names, hint } = runInfo(f.mode, rk, reviewOn)
      const title = `${f.left!.name}  →  ${f.mode === 'url' ? f.url.trim() : f.right!.name}`
      abort.current?.abort()
      const ac = new AbortController()
      abort.current = ac
      setRun({ form: f, names, title, hint: `Leaving this page or closing the tab cancels the comparison. ${hint}`.trim(), startedAt: Date.now() })
      setProgress(null)
      setTrack(newTrack(names.length))
      setBanner(null)
      setFailed(null)
      setScreen('progress')
      const onProgress = (p: JobProgress) => {
        setProgress(p)
        setTrack((t) => advance(t, names, p, Date.now()))
      }
      try {
        let r: CompareResult
        if (MOCK) r = await mockJob({ ...f, aiReview: reviewOn }, names, ac.signal, onProgress)
        else if (f.mode === 'docs') r = await compareDocs(f.left!, f.right!, reviewOn, ac.signal, onProgress)
        else r = await compareDocUrl(f.left!, f.url.trim(), f.template, f.aiScraper, reviewOn, ac.signal, onProgress)
        if (ac.signal.aborted) return
        setResult(r)
        setLastRun(f)
        setRunId((n) => n + 1)
        setScreen('results')
      } catch (e) {
        if (abort.current !== ac) return
        if ((e as Error).name === 'AbortError') {
          setBanner('Comparison cancelled.')
          setScreen('setup')
          return
        }
        if (isFileProblem(e)) {
          const msg = e.detail
          if (f.left && msg.includes(f.left.name) && !(f.right && msg.includes(f.right.name))) setErrors({ left: msg })
          else if (f.right && msg.includes(f.right.name)) setErrors({ right: msg })
          else if (f.mode === 'url') setErrors({ url: msg })
          else setBanner(msg)
          setScreen('setup')
          return
        }
        setFailed(failedView(e, f.mode))
        setScreen('failed')
      } finally {
        if (abort.current === ac) abort.current = null
      }
    },
    [config, setErrors],
  )

  const files = screen === 'results' && result ? filesOf(result) : null
  const canRerun = !!lastRun && !!lastRun.left
  const crumbs = [{ label: 'Quick compare' }]

  return (
    <>
      <Header crumbs={crumbs} files={files} onRerun={files && canRerun ? () => void start(lastRun!) : null} handOff={files ? handOff : null} current="quick" />
      {screen === 'setup' && (
        <Setup
          form={form}
          set={set}
          errors={errors}
          setErrors={setErrors}
          config={config}
          banner={banner}
          clearBanner={() => setBanner(null)}
          onCompare={() => void start(form)}
          onBack={result ? () => setScreen('results') : null}
          title="Quick compare"
          intro="Check a copy of the report against an approved Word document, without a project. Nothing is saved."
        />
      )}
      {screen === 'progress' && run && (
        <Progress title={run.title} names={run.names} progress={progress} track={track} startedAt={run.startedAt} hint={run.hint} />
      )}
      {screen === 'failed' && failed && run && (
        <Failed
          view={failed}
          onEdit={() => {
            setForm(run.form)
            setScreen('setup')
          }}
          onRetry={() => void start(run.form)}
        />
      )}
      {result && (
        <div className="ws-host" hidden={screen !== 'results'}>
          <LocalWorkspace key={runId} result={result} active={screen === 'results'} registerHandOff={setHandOff} />
        </div>
      )}
      {screen === 'results' && !result && (
        <main className="screen">
          <div className="narrow">
            <p className="muted">Loading the sample…</p>
          </div>
        </main>
      )}
    </>
  )
}

function LocalWorkspace({ result, active, registerHandOff }: { result: CompareResult; active: boolean; registerHandOff: (h: HandOff | null) => void }) {
  const triage = useLocalTriage(result)
  return <Workspace result={result} active={active} registerHandOff={registerHandOff} triage={triage} />
}
