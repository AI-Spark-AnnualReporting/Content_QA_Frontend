/**
 * Large and Arabic samples for ?mock=1&variant=big|bigoff|ar (invented text only). Ported from the Claude Design
 * prototype's generator: a 177-page "designed PDF" with ~14k rows and thousands of differences, mostly layout noise.
 */
import type { AiReview, CompareResult, DiffOp, Pair, PairReview, ReviewCategory, ReviewVerdict } from '@/types'

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

const tok = (s: string) => s.match(/\s+|[^\s]+/g) ?? []

/** Word-level diff (LCS), merged into [op, text] runs like the backend's. */
function diff(a: string, b: string): DiffOp[] {
  const A = tok(a)
  const B = tok(b)
  const n = A.length
  const m = B.length
  const dp: Uint16Array[] = []
  for (let i = 0; i <= n; i++) dp.push(new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const raw: DiffOp[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (A[i] === B[j]) {
      raw.push([0, A[i]])
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) raw.push([-1, A[i++]])
    else raw.push([1, B[j++]])
  }
  while (i < n) raw.push([-1, A[i++]])
  while (j < m) raw.push([1, B[j++]])
  const out: DiffOp[] = []
  for (const [op, t] of raw) {
    const last = out[out.length - 1]
    if (last && last[0] === op) last[1] += t
    else out.push([op, t])
  }
  return out
}

const nf = (n: number) => n.toLocaleString('en-US')
const SUBJ = ['The Bank', 'Retail Banking', 'Corporate Banking', 'The Treasury division', 'The Group', 'Our digital team', 'The Risk Committee', 'The Sustainability Committee', 'Our branch network', 'The Board']
const PRED = [
  'continued to invest in its digital channels.',
  'expanded its product range for small and medium enterprises.',
  'reviewed the risk appetite statement twice during the year.',
  'grew its customer base by {p}% compared with 2024.',
  'opened {n} new service points across the Kingdom.',
  'reduced processing times by {s}% through automation.',
  'reported income of SAR {m} million for the year.',
  'trained more than {k} employees during the year.',
  'strengthened its controls over third-party suppliers.',
  'introduced new tools to help customers manage their savings.',
  'aligned its plans with the national development programmes.',
]
const CELLS = ['Net income', 'Total assets', 'Customer deposits', 'Operating expenses', '2025', '2024', 'Change', 'SAR million', 'Retail', 'Corporate', 'Treasury', 'Total']
const SWAPS: [string, string][] = [
  ['continued', 'began'],
  ['expanded', 'broadened'],
  ['twice', 'three times'],
  ['more than', 'over'],
  ['strengthened', 'improved'],
  ['introduced', 'launched'],
  ['reviewed', 'approved'],
  ['new', 'updated'],
  ['aligned', 'linked'],
  ['invest', 'reinvest'],
]
const SECS = [
  'Overview › About the Bank',
  'Overview › 2025 Highlights',
  "Strategic Review › Chairman's Message",
  "Strategic Review › CEO's Review",
  'Strategic Review › Our Strategy',
  'Business Review › Retail Banking',
  'Business Review › Corporate Banking',
  'Business Review › Treasury',
  'Sustainability › Human Capital',
  'Sustainability › Community Investment',
  'Corporate Governance › Board of Directors',
  'Corporate Governance › Board Committees',
  'Risk Management › Credit Risk',
  'Financial Statements › Income Statement',
  'Financial Statements › Notes to the Financial Statements',
]

function fill(t: string, r: () => number) {
  return t
    .replace('{p}', String(2 + Math.floor(r() * 38)))
    .replace('{n}', String(10 + Math.floor(r() * 290)))
    .replace('{s}', String(4 + Math.floor(r() * 26)))
    .replace('{m}', nf(45 + Math.floor(r() * 1900)))
    .replace('{k}', nf(50000 + Math.floor(r() * 900) * 1000))
}
function sentence(r: () => number, numeric: boolean) {
  const pool = numeric ? PRED.filter((p) => p.includes('{')) : PRED
  return `${SUBJ[Math.floor(r() * SUBJ.length)]} ${fill(pool[Math.floor(r() * pool.length)], r)}`
}
function cell(r: () => number) {
  return r() < 0.55 ? (r() < 0.5 ? nf(100 + Math.floor(r() * 4000)) : `${(r() * 30).toFixed(1)}%`) : CELLS[Math.floor(r() * CELLS.length)]
}
function numSwap(t: string) {
  const mm = t.match(/\d[\d,.]*\d|\d/)
  if (!mm) return `${t} 1`
  const s = mm[0]
  const a = s.split('')
  let idx = -1
  for (let k = a.length - 1; k > 0; k--)
    if (/\d/.test(a[k]) && /\d/.test(a[k - 1]) && a[k] !== a[k - 1]) {
      idx = k
      break
    }
  let o: string
  if (idx < 0) o = s.replace(/\d$/, (d) => String((+d + 1) % 10))
  else {
    ;[a[idx], a[idx - 1]] = [a[idx - 1], a[idx]]
    o = a.join('')
  }
  return t.replace(s, o)
}
function wordSwap(t: string, r: () => number) {
  for (const [a, b] of SWAPS) if (t.includes(a)) return t.replace(a, b)
  return t.replace(/^(\S+\s\S+)\s/, `$1 ${['also ', 'now '][Math.floor(r() * 2)]}`)
}

function review(verdict: ReviewVerdict | null, category: ReviewCategory | null, severity: PairReview['severity'], conf: number, reason: string, related: number[] = []): PairReview {
  return { verdict, category, severity, confidence: conf, related, reason, status: verdict ? 'reviewed' : 'unreviewed', chunk: 0, model: null, guard: verdict ? null : 'no label' }
}

interface Row {
  L: string | null
  R: string | null
  sec: string
  type: string
  page: number
  ai: PairReview | null
  fmt?: boolean
}

function toResult(rows: Row[], reviewOn: boolean, meta: Partial<CompareResult>): CompareResult {
  const pairs: Pair[] = rows.map((x, i) => {
    const status = x.L == null ? 'only_right' : x.R == null ? 'only_left' : x.L === x.R || x.fmt ? 'same' : 'changed'
    return {
      status,
      left: x.L == null ? null : { id: `l${i}`, text: x.L, section: x.sec, type: x.type },
      right: x.R == null ? null : { id: `r${i}`, text: x.R, section: x.sec, type: x.type },
      similarity: status === 'same' ? 100 : 60,
      diff: status === 'changed' || x.fmt ? diff(x.L ?? '', x.R ?? '') : [],
      format_only: x.fmt || undefined,
      ai_review: reviewOn && status !== 'same' ? (x.ai ?? review(null, null, null, 0, '')) : undefined,
      right_pdf_page: x.R == null ? undefined : x.page,
    }
  })
  const summary = { same: 0, changed: 0, only_left: 0, only_right: 0 }
  for (const p of pairs) summary[p.status]++
  const issues = pairs.length - summary.same
  const ai: AiReview = reviewOn
    ? {
        enabled: true,
        status: 'reviewed',
        model: 'gpt-4.1',
        prompt_version: 'ai-review-v2',
        issues,
        reviewed: pairs.filter((p) => p.ai_review?.verdict).length,
        unreviewed: pairs.filter((p) => p.ai_review && !p.ai_review.verdict).length,
        calls: Math.ceil(issues / 40),
        chunks: Array.from({ length: Math.ceil(issues / 40) }, (_, k) => ({ chunk: k })),
        cost: { totals: { input_tokens: issues * 480, output_tokens: issues * 32, cost_usd: issues * 0.00076 } },
        seconds: 330,
      }
    : { enabled: false }
  return {
    reference: 'left',
    left: { label: 'AR25 - English - Draft 20.docx', kind: 'doc', blocks: pairs.filter((p) => p.left).length, chars: 900000, role: 'approved' },
    right: { label: 'AR25 - Final Design.pdf', kind: 'doc', blocks: pairs.filter((p) => p.right).length, chars: 950000, role: 'checked' },
    similarity: { overall: 47.2, blocks_matched_pct: 61.4, approved_coverage_pct: 93.3, extra_on_checked_pct: 12.1 },
    summary,
    pairs,
    ai_review: ai,
    extractors: { left: 'doc_extractor', right: 'pdf_extractor' },
    formats: { left: 'docx', right: 'pdf' },
    pdf: { pages: 177, pages_read: 177, chrome_dropped_blocks: 2914, contents_pages: [2, 3], ocr_pages: [45, 88], warnings: [] },
    ...meta,
  }
}

/** ~14,400 rows, ~6,700 differences, pages 4–177. */
export function bigResult(reviewOn: boolean): CompareResult {
  const r = rng(5)
  const n = 14407
  const w = SECS.map(() => 0.5 + r())
  const tw = w.reduce((a, b) => a + b, 0)
  const rows: Row[] = []
  let si = 0
  let acc = 0
  for (let i = 0; i < n; i++) {
    while (si < SECS.length - 1 && i >= Math.round(((acc + w[si]) / tw) * n)) {
      acc += w[si]
      si++
    }
    const sec = SECS[si]
    const first = !rows.length || rows[rows.length - 1].sec !== sec
    const tbl = /Highlights|Income|Notes/.test(sec)
    let L: string
    let type = 'paragraph'
    if (first) {
      L = sec.split(' › ').pop()!
      type = 'heading'
    } else if (tbl && r() < 0.65) {
      L = cell(r)
      type = 'table_cell'
    } else {
      L = sentence(r, r() < 0.4)
      if (r() < 0.15) type = 'list_item'
    }
    rows.push({ L, R: L, sec, type, page: Math.min(177, 4 + Math.floor((i / n) * 173)), ai: null })
  }
  const g = rng(3)
  for (const row of rows) {
    if (row.type === 'heading' || g() > 0.463) continue
    const u = g()
    const L = row.L!
    const words = L.split(' ')
    if (row.type === 'table_cell' && u < 0.7) {
      row.R = L.includes('%') ? L.replace('%', ' %') : `${L}*`
      row.ai = review('false_alarm', 'formatting', null, 0.8, 'Only spacing or a footnote mark differs.')
    } else if (u < 0.4 && words.length > 4) {
      row.R = words.slice(0, Math.ceil(words.length / 2)).join(' ')
      row.ai = review('false_alarm', 'arrangement', null, 0.8, 'The sentence is split over two columns; the rest is in the next block.')
    } else if (u < 0.52) {
      row.L = null
      row.R = words.slice(Math.floor(words.length / 2)).join(' ') || 'continued'
      row.ai = review('false_alarm', 'arrangement', null, 0.75, 'The second half of a sentence split by the layout.')
    } else if (u < 0.62) {
      row.R = L.replace(/^(\S+)/, (s) => s.toUpperCase())
      row.ai = review('false_alarm', 'formatting', null, 0.85, 'Only the capitalisation differs.')
    } else if (u < 0.68) {
      row.R = sentence(g, false)
      row.ai = review('false_alarm', 'misaligned', null, 0.6, 'The comparison paired this with the wrong text; the approved sentence is in a nearby row.')
    } else if (u < 0.79) {
      row.R = wordSwap(L, g)
      row.ai = review('uncertain', 'uncertain', null, 0.5, 'Wording differs slightly; could be a late approved edit.')
    } else if (u < 0.86) {
      row.R = wordSwap(L, g)
      row.ai = review(null, null, null, 0, '')
    } else if (u < 0.9) {
      row.R = null
      row.ai = review('uncertain', 'missing', null, 0.5, 'Not found in the PDF text. It may be inside a placed image or chart.')
    } else if (u < 0.945) {
      row.R = wordSwap(L, g)
      row.ai = review('real_issue', 'text_changed', g() < 0.4 ? 'medium' : 'low', 0.85, 'Wording differs from the approved text.')
    } else if (u < 0.985) {
      if (!/\d/.test(L)) row.L = sentence(g, true)
      row.R = numSwap(row.L!)
      row.ai = review('real_issue', 'number_changed', 'high', 0.95, 'A figure on the PDF differs from the approved text.')
    } else {
      row.R = null
      row.ai = review('real_issue', 'missing', 'medium', 0.85, 'This approved text is not in the PDF.')
    }
  }
  return toResult(rows, reviewOn, {})
}

const ACH = 'المراجعة الاستراتيجية › كلمة رئيس مجلس الإدارة'
const AGOV = 'المراجعة الاستراتيجية › الحوكمة'

/** An Arabic web page result (right to left content, English UI). */
export function arResult(): CompareResult {
  const rows: (Row & { elsewhere?: string; moved?: boolean })[] = [
    { L: 'كلمة رئيس مجلس الإدارة', R: 'كلمة رئيس مجلس الإدارة', sec: ACH, type: 'heading', page: 0, ai: null },
    { L: 'حضرات السادة المساهمين،', R: 'حضرات السادة المساهمين،', sec: ACH, type: 'paragraph', page: 0, ai: null },
    { L: 'يسرني أن أقدم لكم التقرير السنوي للبنك لعام 2025، وهو عام حققنا فيه تقدماً ثابتاً في جميع ركائز استراتيجيتنا.', R: 'يسرني أن أقدم لكم التقرير السنوي للبنك لعام 2025، وهو عام حققنا فيه تقدماً ثابتاً في جميع ركائز استراتيجيتنا.', sec: ACH, type: 'paragraph', page: 0, ai: null },
    { L: 'ارتفع صافي الربح بنسبة 18% ليصل إلى 1,214 مليون ريال سعودي.', R: 'ارتفع صافي الربح بنسبة 81% ليصل إلى 1,214 مليون ريال سعودي.', sec: ACH, type: 'paragraph', page: 0, ai: review('real_issue', 'number_changed', 'high', 1, 'The page shows 81% where the approved text says 18%.') },
    { L: 'بلغ إجمالي الأصول 142.6 مليار ريال سعودي.', R: 'بلغ إجمالي الأصول 142.6 مليار ريال سعودي.', sec: ACH, type: 'paragraph', page: 0, ai: null },
    { L: 'بلغ عدد الموظفين 3,150 موظفاً', R: 'بلغ عدد الموظفين ٣٬١٥٠ موظفاً', sec: ACH, type: 'paragraph', page: 0, ai: null, fmt: true },
    { L: 'افتتحنا 12 فرعاً جديداً ووسعنا شبكة أجهزة الصراف الآلي إلى أكثر من 900 جهاز.', R: 'افتتحنا 12 فرعاً جديداً ووسعنا شبكة أجهزة الصراف الآلي إلى ما يزيد عن 900 جهاز.', sec: ACH, type: 'paragraph', page: 0, ai: review('real_issue', 'text_changed', 'low', 0.85, 'Wording differs (أكثر من / ما يزيد عن); the figure is the same.') },
    { L: 'يغطي برنامج المواءمة مع رؤية 2030 الآن جميع قطاعات الأعمال.', R: null, sec: ACH, type: 'paragraph', page: 0, ai: review('real_issue', 'missing', 'medium', 0.85, 'This approved sentence is not on the page.') },
    { L: 'نحو مستقبل مستدام', R: 'نحو مستقبل مستدام', sec: ACH, type: 'heading', page: 0, ai: null },
    { L: 'نشرنا تقرير الاستدامة المستقل الثاني ووضعنا أهدافاً مرحلية لعام 2030.', R: 'نشرنا تقرير الاستدامة المستقل الثاني ووضعنا أهدافاً مرحلية لعام 2030.', sec: ACH, type: 'paragraph', page: 0, ai: null },
    { L: 'تمثل المرأة الآن 31% من القوى العاملة، مقارنة بـ 27% في عام 2024.', R: 'تمثل المرأة الآن 31% من القوى العاملة، مقارنة بـ 27% في عام 2024.', sec: ACH, type: 'paragraph', page: 0, ai: null },
    { L: 'عبدالله الراشد', R: 'عبدالله الراشد', sec: ACH, type: 'paragraph', page: 0, ai: null },
    { L: null, R: 'تحميل التقرير الكامل', sec: ACH, type: 'paragraph', page: 0, ai: review('false_alarm', 'chrome', null, 0.9, 'A download button label, not report content.') },
    { L: 'عقدت لجان المجلس 24 اجتماعاً خلال العام.', R: null, sec: AGOV, type: 'paragraph', page: 0, ai: review('false_alarm', 'other_page', null, 0.8, 'Governance text; the site has a separate governance page.'), elsewhere: 'the site menu has another page for “الحوكمة”' },
  ]
  const r = toResult(rows, true, {
    left: { label: 'AR25 - Arabic - Draft 20.docx', kind: 'doc', blocks: 13, chars: 900, role: 'approved' },
    right: { label: 'example.com/ar25/ar/chairman.php', kind: 'web', blocks: 12, chars: 850, role: 'checked' },
    similarity: { overall: 91.2, blocks_matched_pct: 78, approved_coverage_pct: 92.4, approved_coverage_confirmed_pct: 91.8, extra_on_page_pct: 2.1 },
    extractors: { left: 'doc_extractor_ar', right: 'site_scraper' },
    formats: undefined,
    pdf: undefined,
    scrape: {
      url: 'https://example.com/ar25/ar/chairman.php',
      quality: 'pass',
      warnings: [],
      blocks: 12,
      compared_blocks: 12,
      seconds: 5.8,
      page: { slug: 'chairman', label: 'كلمة رئيس مجلس الإدارة', lang: 'ar' },
      template: { mode: 'auto', cache: 'hit', pages_learned: 30 },
      ai: { enabled: false },
    },
  })
  rows.forEach((x, i) => {
    const p = r.pairs[i]
    delete p.right_pdf_page
    if (x.elsewhere) {
      p.maybe_elsewhere = true
      p.reason = x.elsewhere
    }
  })
  return r
}
