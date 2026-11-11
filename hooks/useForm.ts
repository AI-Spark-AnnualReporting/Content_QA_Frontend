import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppConfig } from '@/lib/api'
import type { FieldErrors, Form } from '@/lib/form'

const AI_SCRAPER_KEY = 'content-qa-ai-scraper'
const AI_REVIEW_KEY = 'content-qa-ai-review'

function readSwitch(key: string): boolean | null {
  try {
    const v = localStorage.getItem(key)
    return v === 'on' ? true : v === 'off' ? false : null
  } catch {
    return null
  }
}

function writeSwitch(key: string, on: boolean) {
  try {
    localStorage.setItem(key, on ? 'on' : 'off')
  } catch {
    /* not remembered */
  }
}

/**
 * The compare form's state. The AI switches start from the reviewer's last choice (localStorage), else from the
 * server's defaults (AI_SCRAPER / AI_REVIEW in .env).
 */
export function useForm(config: AppConfig | null) {
  const [form, setForm] = useState<Form>(() => ({
    mode: 'docs',
    left: null,
    right: null,
    url: '',
    template: 'auto',
    aiScraper: readSwitch(AI_SCRAPER_KEY) ?? false,
    aiReview: readSwitch(AI_REVIEW_KEY) ?? false,
  }))
  const touched = useRef({ scraper: readSwitch(AI_SCRAPER_KEY) != null, review: readSwitch(AI_REVIEW_KEY) != null })
  const [errors, setErrorsState] = useState<FieldErrors>({ left: null, right: null, url: null })

  useEffect(() => {
    if (!config) return
    setForm((f) => ({
      ...f,
      aiScraper: touched.current.scraper ? f.aiScraper : !!config.ai?.default,
      aiReview: touched.current.review ? f.aiReview : !!config.ai_review?.default,
    }))
  }, [config])

  const set = useCallback((patch: Partial<Form>) => {
    if ('aiScraper' in patch) {
      touched.current.scraper = true
      writeSwitch(AI_SCRAPER_KEY, !!patch.aiScraper)
    }
    if ('aiReview' in patch) {
      touched.current.review = true
      writeSwitch(AI_REVIEW_KEY, !!patch.aiReview)
    }
    if ('left' in patch) setErrorsState((e) => ({ ...e, left: null }))
    if ('right' in patch) setErrorsState((e) => ({ ...e, right: null }))
    if ('url' in patch) setErrorsState((e) => ({ ...e, url: null }))
    setForm((f) => ({ ...f, ...patch }))
  }, [])
  const setErrors = useCallback((patch: Partial<FieldErrors>) => setErrorsState((e) => ({ ...e, ...patch })), [])
  return { form, setForm, set, errors, setErrors }
}
