# Content QA: design brief

For the UI/UX designer, and for the Claude they work with. Written on 2026-10-19 from the app's code (branch `pdf-extraction`, commit `acd409d`) and from measurements on real files. The current frontend is a developer test UI. This brief asks for a real design.

> **Internal and confidential.** This file holds no client report text. All sample text is invented. Client names appear only in the test-set statistics (section 4).

How to read it: sections 1–3 cover the product, the users and the vocabulary. Sections 4–6 cover the documents, the algorithms and the data the UI receives. Sections 7–8 describe the current UI and its problems. Sections 9–12 list requirements, ideas, deliverables and open questions. The appendices hold the API, the data schema, a sample result and the current UI wording.

---

## TL;DR

- **What it is:** a local web app. It checks a copy of an annual report against the client-approved Word document and lists every content difference: changed words and figures, missing text, extra text.
- **The checked copy** can be another Word draft, the designed PDF, the InDesign file (IDML), or one page of the report website.
- **Scale:** an approved document has 1,000–4,300 blocks (up to about 230,000 characters or 52,000 words). A web-page comparison has 15–95 rows. A draft-vs-draft comparison has about 1,000–4,000 rows with tens of differences. A designed PDF of 170+ pages can produce 14,000+ rows and thousands of differences.
- **Noise is the core UX problem.** On web pages about 3 in 4 reported differences are not real errors (layout splits, site menu text, content that sits on another page, formatting). Between two Word drafts about 9 in 10 are real. An optional AI review labels each difference as a real issue, a likely false alarm or uncertain. It never hides anything.
- **Two languages:** English and Arabic (right to left). 37% of the Word files in the test library are mostly Arabic.
- **Waits:** a few seconds (two Word files, or a web page from a known site), about 1 minute (a 170-page PDF, or the first page of a new site), several minutes (an AI review of thousands of differences). Comparisons run as background jobs with stages and progress.
- **Today's UI** is one long page: the form, then a stack of info cards, then a side-by-side view and a list. Everything works, but it is dense and technical, and hard to triage at scale.
- **The ask:** a calm, reviewer-first design for setup → progress → results → triage → hand-off. Light and dark themes, an English (left-to-right) UI with Arabic (right-to-left) content, and layouts that work for 10 rows and for 15,000.

---

## 1. The product

### 1.1 The problem

The agency produces annual reports, sustainability (ESG) reports and CSR reports for Saudi companies, in English and Arabic. The client writes and approves the content as a Word document (exported from Google Docs). It goes through many drafts ("Draft 13", "Draft 24"…). The approved content is then:

1. typeset by designers in InDesign and exported as a PDF;
2. built into an interactive report website by the frontend team (first on a demo server, then live);
3. revised again in later drafts.

Every step can introduce errors: a changed figure (SAR 1,214 million becomes SAR 1,241 million), a missing paragraph, a typo, an old sentence left in, text in the wrong place. Today people find these by reading both versions side by side.

### 1.2 What Content QA does

Content QA takes the **approved Word document (the source of truth)** and a **copy to check**. It reads both into ordered lists of content blocks, matches the blocks, and reports every difference with a precise word or character diff. It never edits anything.

Two modes today:

| Mode | Approved (left) | Checked (right) |
|---|---|---|
| Document vs Document | Word `.docx` | Word `.docx`, PDF `.pdf` or InDesign `.idml` |
| Document vs Web page | Word `.docx` | one web page (an http/https URL) |

Two optional AI steps (OpenAI gpt-4.1). Each has its own on/off switch, costs money and shows its cost:

- **AI scraper** (web pages only) cleans up how the page was read: it drops leftover button labels, joins split lines and fixes reading order. It never writes text.
- **AI review** (both modes) labels each difference as a real issue, a likely false alarm or uncertain, with a reason. It only adds labels: every difference stays listed.

### 1.3 How it runs

- It is a local app on one computer: the frontend at `http://localhost:5180` (React) and the backend at `http://127.0.0.1:8020` (Python, FastAPI). One user, no login, no database, no saved history. A finished result stays on the server for 1 hour, and in the browser until the page reloads.
- The inputs are confidential client files and stay on the machine. The exception is the AI steps, which send text to OpenAI; the UI says so next to each switch.
- "Content QA" is the working name. The GitHub repo is `QA_Workflow_App`.

---

## 2. Users and what they need

These personas are assumptions; Ahmer should confirm them (section 12).

| Who | Goal | What they look at |
|---|---|---|
| Content QA reviewer (primary) | Prove that a page, PDF or draft matches the approved copy; find every real error, above all figures and missing text | the list of differences, the exact before/after, where each one is |
| Project or account manager | Know whether a chapter or page is ready to send to the client | one score, the number of real issues, their severity |
| InDesign designer or frontend developer | Fix what QA found | the exact text, the PDF page or URL, the section |
| Tool admin or developer (Ahmer) | Tune the engine; watch AI cost and accuracy | scrape quality checks, AI tokens and costs, refused AI labels |

Today all four views are mixed on one screen.

### 2.1 When the tool is used

| Moment | Approved | Checked | Typical result |
|---|---|---|---|
| Draft review | Draft N (approved) | Draft N+1 | about 1,000–4,000 rows, 10–50 differences, nearly all real |
| Design proofing | the approved draft | the PDF exported from InDesign, or the `.idml` file itself | up to 170+ pages; many differences caused by the layout |
| Website QA | the approved draft for that language | one page of the report site | 15–95 rows, 8–30 differences, most of them noise |

English and Arabic are separate documents and separate sites (`/` and `/ar/`). Each language is checked on its own.

### 2.2 Jobs to be done

1. **Is it right?** One trustworthy headline, and the number of differences that matter.
2. **What exactly is wrong, and where?** The before/after text with the change marked, plus the section, PDF page or page URL.
3. **Which ones matter?** Changed figures and missing approved text first, layout noise last.
4. **Hand it over.** Give the fix list to the designer or developer. Today the only output is "Export JSON".
5. **Check again after the fix.** Re-run with the same inputs.

---

## 3. Vocabulary

| Term | Meaning | Current UI wording |
|---|---|---|
| Approved content / source of truth | The client-approved Word document. Always the left side. | "Approved content", tag "source of truth" |
| Checked side | What is being checked: a Word draft, PDF, IDML or web page. Always the right side. | "Document / PDF / IDML being checked", "Web page (being checked)" |
| Block | One unit of content: a heading, paragraph, list item or table cell. Images are not compared. | "blocks" |
| Row (pair) | One approved block matched with its checked counterpart, or one side on its own. A result lists every block of both sides exactly once, in approved order. | "#12" |
| Same | Identical text, ignoring whitespace | "Same" |
| Changed | Matched, but the text differs; carries a diff | "Differs from approved" |
| Missing (`only_left`) | Approved text that the checked side lacks. This is the worst error. | "Missing from web page / document / PDF / IDML" |
| Possibly on another page | Missing from this web page, but it probably belongs to another page of the site. Comes with a reason. | "Missing here — may be on another page" |
| Extra (`only_right`) | Text on the checked side that is not in the approved content | "Not in approved content" |
| Format only | Counted as same: only the presentation differs (Arabic vs Latin digits, the riyal sign vs "SAR", % position, quote style) | badge "Format only" |
| Moved | Matched, but at a different position in reading order | badge "Moved", gutter mark ↕ |
| Partial on page | The web page shows less than half of a long approved paragraph | badge "Partial on page" |
| Section | A block's heading path, e.g. "Strategic Review › Human Capital" | grey label, section bands |
| Approved coverage | The share of approved characters found on the checked side. This is the headline number. | big % with "Approved content found on the web page" |
| Extra text % | The share of the checked side's text that is not in the approved content | "Extra text not in approved: 4.7%" |
| Scope (web) | The slice of the approved document that this page covers; the rest belongs to other pages | "Showing only the part of the approved document this page covers" |
| Chrome | Site or layout furniture that is not report content: menus, buttons, "Scroll to explore", page numbers, running heads. Removed automatically. | "Site interface text" |
| Designer note / needs update | The content team's Word conventions: cyan highlight or a whole-line `[note]` is a note for designers (not compared); yellow highlight means the text needs updating (still compared) | not shown in the app today |
| AI verdict | real issue, likely false alarm, uncertain, or not reviewed | "Real issue", "Likely false alarm", "Uncertain", "Not reviewed" |
| AI category | Why. Real issues: number changed, text changed, missing, extra. False alarms: arrangement, misaligned, chrome, formatting, other page, editorial. | see Appendix D |
| Severity | high, medium or low (real issues only; a changed figure is always high) | "High severity" |
| Label status | reviewed (the model's label kept), adjusted or downgraded (the code checks changed it), unreviewed | "Adjusted by checks", "Downgraded by checks" |
| Job | A comparison running on the server, with stages and progress | the status line under Compare |

File formats: `.docx` is Word. `.pdf` is the exported design. `.idml` is InDesign Markup, the open package InDesign exports via File > Export; the native `.indd` file cannot be read.

---

## 4. Inputs and scale

### 4.1 File rules

- **Approved side:** `.docx` only. A PDF or IDML there is refused with a message.
- **Checked side:** `.docx`, `.pdf` (it needs selectable text; scanned pages are read by OCR, up to 30 of them) or `.idml`, or an http(s) URL in web mode.
- **Size:** at most 50 MB per file, checked in the browser before upload and again on the server. One real report PDF in the test library is 62 MB, above this limit.
- **Language:** Arabic is detected automatically. When more than half of the letters are Arabic, the Arabic reader is used.

### 4.2 The test library (real client files, read in place)

| | Count | Size |
|---|---|---|
| Word files (drafts and planning docs) | 227 across 4 clients: Bank AlJazira 115, TAEF 72, Bupa Arabia 39, Catrion 1 | median 13,200 words (0.5 MB); 90th percentile 35,600 words; largest 52,400 words with 110 tables; largest file 6.2 MB |
| Mostly Arabic Word files | 85 of 227 (37%) | |
| PDFs | 11: six full reports of 63–177 pages (10–62 MB) and five short ones (1–13 pages) | |
| InDesign IDML | 1 (an annual report) | 177 pages, 1,548 text stories, 4 MB (its `.indd` is 53 MB) |

Two reference drafts, as the reader sees them:

| | Bupa Arabia AR 2025, Draft 13 (EN) | Bank AlJazira AR 2025, Draft 20 (EN) |
|---|---|---|
| Blocks (compared) | 4,259 (4,239) | 1,079 (1,071) |
| Characters compared | 231,022 | 133,832 |
| Headings / paragraphs / list items / table cells | 347 / 765 / 890 / 2,253 | 132 / 457 / 286 / 204 |
| Tables | 46 | 9 |

### 4.3 Report websites tested (each in English and Arabic)

| Site | Pages per language | Blocks per page, median / max | Characters per page, median / max |
|---|---|---|---|
| Bupa Arabia | 17 | 35 / 159 | 2,700 / 8,800 |
| Bank AlJazira | 30 | 44 / 107 | 4,600 / 10,800 |
| Catrion | 37 | 28 / 128 | 3,000 / 16,300 |
| AFG | 6 | 27 / 47 | 1,700 / 6,200 |
| TAEF | 21 | not measured | not measured |

All of these sites come from one frontend template: sliders, tabs, animated counters, stat cards, the riyal symbol drawn as an image, pop-up bios, and an Arabic mirror under `/ar/`.

### 4.4 Result sizes (14 real comparisons, measured 2026-10-19)

| Comparison | Rows | Differences | Headline coverage | Compute time |
|---|---|---|---|---|
| Approved draft vs one web page (12 pages, EN and AR) | 14–94 (median 37) | 8–30 (median 15) | 43–99.8% (index and summary pages are lowest) | 0.1–5 s, plus scraping |
| Draft vs the next draft (EN, AR) | 1,063–1,072 | 14–30 | 99.2–99.4% | 0.2–4.7 s |
| Word vs its own PDF (TAEF messages, 13 pages) | 20 | 0 | 100% | seconds |
| Stress test: a draft vs a 170+-page designed report of another year | 14,000+ (14,407 blocks on the PDF side) | 977 (IDML, pages 1–111) to 6,674 (a 177-page PDF) | – | about 40 s for the PDF, about 2 s for the IDML, plus minutes of AI review |

Per-page details worth designing for:

- "Possibly on another page" rows: none on most pages, about 20 on some (2 of the 12 pages).
- Format-only rows: 0–16 per page. Moved rows: 0–22 per page (index and summary pages move a lot).
- Text length: median 40–160 characters per row, longest about 1,000 characters. Table cells are short (numbers, labels).

### 4.5 How much of it is noise

252 differences from those 14 comparisons were labelled by hand:

| | Real issues | False alarms | Unsure |
|---|---|---|---|
| Document vs web page (208) | 54 (26%) | 151 (73%) | 3 |
| Document vs document (44) | 40 (91%) | 4 (9%) | 0 |

- Where the 155 false alarms come from: content that is on another page 47, formatting only 46, a sentence split or joined by the layout 37, paired with the wrong text 18, site interface text 6, an editor's note 1.
- The 94 real issues: text changed 79, number changed 9, extra text 3, missing text 3. Their severity: high 48, medium 24, low 22.

What this means for the design:

- There are three size classes: a page (tens of rows), a draft (about a thousand rows), a designed report (thousands to 15,000 rows). One design has to work for all three.
- Web results need fast triage of noise. Draft results need a precise change log.
- Long paragraphs sit next to one-word table cells and numbers, and the numbers matter most.
- A third of the work is right-to-left content.

---

## 5. How it works

```
Approved .docx ──► Word reader ──────────────┐
                                             ├──► Match + diff ──► AI review (optional) ──► Result JSON ──► UI
Checked side ────► reader for its format ────┘
                   .docx → Word reader
                   .pdf  → PDF reader (with OCR)
                   .idml → InDesign reader
                   URL   → web scraper (with optional AI scraper)
```

Every reader outputs the same thing: an ordered list of blocks, each with a type, the text, a section path and a few flags.

### 5.1 Word reader

- Walks the document in reading order, including content that Google Docs hides in content controls.
- Word heading styles (Title, Heading 1…N) give each block its section path.
- One-cell tables are callout boxes. Larger tables become one block per cell, with row and column.
- Lists keep their numbering. Empty and separator lines are dropped.
- Content-team conventions: cyan highlight or a whole-line `[note]` is a designer note (kept, not compared); yellow highlight means "needs update" (compared and flagged). Drafts usually start with the team's colour legend, which is expected.
- Arabic documents get an Arabic-aware reader: right to left, invisible marks stripped, headings inferred when the document has no heading styles, and a normalised copy of the text for matching (digit forms, letter forms, "ريال" = SAR).

### 5.2 PDF reader

- Reads the text layer in column order (right to left on Arabic pages), joins paragraphs across columns and pages, and removes hyphenation.
- Drops page furniture that repeats from page to page: running heads, page numbers, side navigation.
- Finds headings by font size, plus lists and tables (with guards against false tables). Contents pages are flagged and not compared.
- Reads scanned pages with OCR: English only, about 2–4 s per page. A PDF with more than 30 scanned pages has them skipped, with a warning.
- Keeps each block's page number, so the UI can show "p. 12".
- Limits: chart values drawn as shapes are not read, and KPI grids without boxes can be read across cards.
- Takes about 25 s for a 170-page report.

### 5.3 InDesign (IDML) reader

- Reads the InDesign package directly (stories, frames, styles) without rendering it. Reading order comes from frame positions and text threads.
- Drops running heads, page numbers, side tabs, pasteboard items, hidden layers, notes and tracked deletions. Turns the riyal-symbol font into "SAR". Reads tables, footnotes, and ✓/✗ marks drawn in table cells.
- A page number is the page's position in the document, the same as the page of the PDF exported from it.
- Limit: text inside placed images and charts is not in the IDML. The UI says how many there are ("text inside 12 placed images and charts is not checked").
- Takes about 2 s for 177 pages.

### 5.4 Web page reader (scraper)

- Opens the page in a headless browser with JavaScript off, because the site's own scripts damage the text: they swap "SAR" for an icon and animate counters from 0. If the page comes back empty it retries with JavaScript on.
- Finds the main content and removes site chrome: menus, footers, pagers, tab strips, "Scroll to explore", next/previous teasers, buttons. It recognises chrome by structure and by repetition across the site's pages. So the first page of a site in 24 hours first "learns the site template" by reading the other pages. Measured on a 30-page site: 53 s for that first page, 6 s for the next one. The "Keep everything on the page" option skips this step.
- Fixes the gap between what the HTML holds and what visitors see: counters take their final value, riyal icons become "SAR", units join their numbers ("4 Bn"), Arabic number order is corrected, and hidden tabs, slides and pop-ups are read.
- Writes a quality report: pass or fail, plus warnings (for example a broken menu link, a stylesheet that failed to load, English text on an Arabic page).
- Never fails just because header or footer detection failed. In that case it reads the whole page and warns that menus may show up as extra text.
- Failures the UI must explain: page not found (including pages that look like a "not found" page), a redirect to another site, a server error, a timeout (5 minutes).

### 5.5 AI scraper (optional, web pages only)

- Runs after the rules. gpt-4.1 may only return decisions about block ids: drop a UI label, change a block's type, merge 2–5 adjacent pieces, reorder up to 6 blocks, or restore exact text that the rules dropped. It never writes text.
- The code refuses unsafe decisions (such as dropping a heading or a number) and logs each refusal. Every change is labelled on its block ("AI: merged 2 pieces").
- Costs about $0.007 per page and adds a few seconds (usually one model call per page).
- Measured effect: mixed. On 94 pages, 1 got better, 12 got worse and 81 were unchanged, so it is off by default. Ahmer's to-do list says "Remove AI scraper toggle, always on": confirm this (section 12).

### 5.6 Matching two documents

1. Each block gets a matching key: whitespace collapsed, and quote, dash, Arabic letter and digit variants folded together. Keys are only for matching. The UI always shows the original text, so typos stay visible.
2. The two block sequences are aligned, like a text diff where each block is one "line".
3. Inside each stretch that does not line up, blocks are paired by similarity (60% or more, based on edit distance). Unpaired approved blocks are missing; unpaired checked blocks are extra.
4. Leftovers are paired once more across the whole document; those pairs are "moved".
5. Each pair is same (identical up to whitespace), changed (a character diff, cleaned up into readable word chunks; Arabic is diffed word by word), or same with "format only".
6. Scores: approved coverage (the headline), extra text %, blocks matched %, and overall similarity.

The result holds every block of both sides exactly once, in approved order, with extra blocks slotted in where they belong. That is what makes the side-by-side view possible.

### 5.7 Matching a document with one web page

A page shows a small slice of the document. It splits sentences across columns, separates stat values from their captions and reorders slides. So:

1. Every page block is located in the document, by exact text first and then by fuzzy matching (80% or more). Numbers also match by value (175,000 = 175 ألف; Bn = billion).
2. The page's **scope** is found: the document sections that hold the confident matches. The rest of the document is ignored, because it belongs to other pages.
3. Inside the scope, split pieces are grouped, so several page blocks can pair with one approved paragraph.
4. Rows are reported in document order. Approved text in scope that the page lacks is either missing, or "possibly on another page" with a reason. The reasons are: "the page shows nothing of this sub-section", "the site menu has another page for “X”", "a cell in the other language of a bilingual table…", "a top-level section after this page's sections that the page does not show", "a line of the document's own contents / planning table, not page text".
5. Page types (modes), each with a plain-language note in the result:
   - **page** — a normal page;
   - **summary** — a home or index page that quotes many chapters: matched anywhere in the document, and document text the page does not quote is not listed;
   - **menu** — none of the page's text is in the document, but the site menu names a document section, so that whole section is listed as missing;
   - **not in document** — under 20% of the page text is found, so nothing is compared.

The headline is the approved coverage of confirmed rows only (rows "possibly on another page" are left out of it).

### 5.8 AI review (optional)

- Every difference (changed, missing, extra) goes to gpt-4.1 in batches of up to 40 differences or 24,000 characters, with neighbouring rows as context, 8 batches at a time.
- For each one the model returns a verdict, a category, a severity (real issues only), a confidence, related rows and a reason of up to 200 characters.
- Code checks every label against the evidence and refuses what the evidence does not support. Examples: "formatting only" when letters or digits differ, a lost "not", "on another page" for a block the matcher did not mark that way. A refused label becomes uncertain ("Downgraded by checks"). A real issue whose figures differ becomes "Number changed", high severity ("Adjusted by checks").
- Labels only: nothing is hidden, and likely false alarms are dimmed.
- Measured on the 252 hand-labelled differences (fresh runs): no real issue was labelled a false alarm; 88–90% of real issues were labelled real, the rest uncertain; about half of the false alarms were recognised, none of them wrongly; about 3% of verdicts change from one run to the next.
- Cost: about $0.01–0.05 per web page, or about $0.0007–0.001 per difference. Thousands of differences take several minutes and a few dollars: a 6,674-difference review is 174 batches, roughly $4–7 (estimated from the per-difference cost).

### 5.9 Background jobs

The upload starts a job, and the app polls it every second and shows its stage.

- Document vs Document: Reading the approved document → Reading the document to check / Reading the PDF / Reading the IDML → Comparing ("4,239 and 14,407 blocks") → Checking the result → AI review ("6,674 differences in 174 batches", then "12 of 174 batches · $0.31 so far").
- Document vs Web page: Reading the approved document → Reading the web page (the URL) → Comparing → Checking the result → AI review.

Cancel stops the job: no new AI calls are made, and calls already in flight finish. Closing the tab cancels it too. A finished job is kept for 1 hour; a server restart loses it.

### 5.10 Timings and costs

| Comparison or step | Typical time | Cost |
|---|---|---|
| Two Word files | 1–5 s | $0 |
| Word vs a 170-page PDF | about 40 s (25 s reading, 13 s matching), plus 2–4 s per scanned page | $0 |
| Word vs a 177-page IDML | a few seconds | $0 |
| Word vs a web page | about 6 s on a known site; about 1 minute for the first page of a site in 24 h; hard timeout 5 minutes | $0 |
| AI scraper | adds a few seconds | about $0.007 per page |
| AI review | seconds for a page; several minutes for thousands of differences | $0.01–0.05 per page; a few dollars for a big PDF |

---

## 6. What the UI receives

The backend returns one JSON result; Appendix B has the full schema. In words:

- **Sides:** a label (file name or URL), the kind, block and character counts, and the role (approved or checked).
- **Scores:** approved coverage (all rows and confirmed only), extra text %, blocks matched % and overall similarity, all on a 0–100 scale.
- **Summary:** counts per status.
- **Rows (`pairs`):** the status; both blocks (id, text, section path, position, type, heading level); the similarity %; the diff (chunks marked −1 = only in the approved text, +1 = only in the checked text, 0 = equal); flags (moved, format only, possibly elsewhere plus its reason, partial); the PDF or IDML page of the checked block; the AI review label.
- **Notes:** plain sentences about the page type and about what is not reported.
- **Web only:** scrape info (URL, quality pass/fail, warnings, blocks read and compared, seconds, page name and language, header/footer template status) and AI scraper info (status, decision counts, changed and dropped blocks with the model's reasons, refusals, tokens, cost).
- **PDF / IDML only:** pages, pages read, page furniture removed, contents pages, OCR pages, placed graphics (IDML), and warnings already worded for reviewers.
- **AI review:** the run status (reviewed, partial, no issues, fallback, skipped-budget), the model, counts by verdict, category, severity and label status, refused labels, batches, tokens, cost and seconds.
- **Config** (`GET /api/config`): AI defaults and models, whether an OpenAI key is set, the accepted formats per side, the upload limit.

**Not available today** (each needs backend work):

- Page images or thumbnails for PDF and IDML. The readers know each block's page and position box but do not send it. No web page screenshots either.
- Saved history of comparisons, re-run, sharing links, user accounts.
- A status per issue (accepted, dismissed, fixed), comments, assignment.
- Whole-site runs in the app. The engine can crawl a whole site; the app checks one page at a time.
- Excel or PDF export. Only Export JSON exists; a CSV or Excel export could be done in the browser alone.
- The Word document's "designer note" and "needs update" flags. They are in the reader's output but not passed to the app.

---

## 7. The current app (as it is)

One page with a centred column. Light or dark follows the OS. From top to bottom:

### 7.1 Header

A "QA" logo tile, "Content QA" and the subtitle "Compare approved content against a document or a live web page." A "Mock data" flag in mock mode.

### 7.2 Compare form (card)

- Mode switch (segmented control): "Document vs Document" | "Document vs Web page".
- **Document vs Document:** two drop zones side by side.
  - "Approved document (source of truth)": `.docx` only.
  - "Document to check": `.docx`, `.pdf` or `.idml`.
- **Document vs Web page:**
  - the drop zone "Approved document (source of truth)";
  - the field "Web page to check (URL)" (placeholder `https://www.example.com/annual-report`; Enter runs the comparison; inline error "Enter a full URL starting with https://");
  - the "AI scraper" switch with a one-line explanation (on: what the model may do, and that the cost is shown with the results; off: "the page is read by the scraper rules only (no cost)");
  - the "Site header / footer" select: "Remove automatically (recommended)" or "Keep everything on the page";
  - the note "The first page from a new website can take about a minute, while the site layout is learned."
- "AI review" switch (both modes) with an explanation. On: what is sent, to which model, "usually a few cents per comparison", and a warning when the server has no OpenAI key. Off: "differences are listed without AI labels (no cost)".
- "Compare" button, disabled until the inputs are valid, with a hint such as "Add the approved document and the document to check."
- Drop zone states:
  - empty: "Drop a .docx file here" / "or click to choose a file";
  - drag-over;
  - file chosen: an icon (W, PDF or ID), the name, the kind, the size in KB, and "Remove";
  - refused: an inline error (wrong type, a PDF or IDML on the approved side, over 50 MB);
  - disabled while a comparison runs.
- Switch defaults: the server's setting until the user touches a switch; after that the choice is remembered in the browser.

### 7.3 Running

- The button becomes "⟳ Comparing… 37s" (disabled), with a "Cancel" link next to it.
- A live status line shows the current stage and its detail.
- During the AI review it shows "12 of 174 batches (6,674 differences) · $0.31 so far" and a progress bar.
- Hints: "Reading a long PDF can take up to a minute; scanned pages take a few seconds each." and "A large AI review takes several minutes. Cancel stops it; nothing more is spent."
- Errors appear as a red alert under the form, "Comparison failed. <message>" (the messages are listed in 7.12). Cancelling shows "Comparison cancelled."
- The previous result stays visible below while the new one runs.

### 7.4 Results header (card)

- **Score:** the approved coverage, e.g. "86.1%". It never reads "100%" while any difference exists; it shows ">99.9%" instead. Below it:
  - a line such as "8 differences · 3 possibly on another page";
  - the label "Approved content found on the web page";
  - "Extra text not in approved: 4.7%";
  - fine print: "Overall similarity 81.8% · 82.6% of blocks matched · 79% similar on this part".

  A tooltip lists every score.
- **The two sides:** "Approved content [source of truth]" with the file name, blocks and characters, then "vs", then the checked side's name (a link for a URL, a PDF/IDML tag, the page count), blocks and characters.
- **Status filter chips with counts:** Same · Differs from approved · Missing from … · Possibly on another page (only when there are any) · Not in approved content. A click filters; a second click shows all again.
- **A sentence:** "11 differences from the approved content to review. 3 more approved items are missing here but may be on another page."

### 7.5 AI review panel (when the review ran)

- A status badge: Reviewed / Partly reviewed / No issues to review / Not reviewed (fell back) / Skipped: budget reached. Then the model, the prompt version, and "Labels only: every difference stays listed."
- KPI tiles:
  - Real issues (with "4 high · 2 medium");
  - Likely false alarms ("dimmed, still shown");
  - Uncertain ("2 downgraded by checks");
  - Not reviewed;
  - Cost (e.g. $0.0123);
  - Calls ("took 6.2 s").
- A verdict filter: All issues / Real issues / Likely false alarms / Uncertain / Not reviewed, each with a count.
- Alerts when the review was partial, failed or hit the budget, or when the model's price is unknown.
- "Show AI review details" opens:
  - refused or corrected labels, with "#12" links to their rows and "the model said: …";
  - the batches (status, row range, size, errors);
  - token counts and the cost formula.

### 7.6 Info cards (stacked, when relevant)

- **Scrape (web):**
  - "Scrape quality: Passed / Failed" (with "the page text may be incomplete; check the warnings") and "Open page ↗";
  - facts: the page name and language, "21 of 21 blocks compared", seconds, the header/footer mode and cache, AI scraper on or off;
  - a note when the site template was learned on this run, or could not be learned ("Text repeated on every page of the site (menus, footers) may show up as page-only differences");
  - the raw warnings, in developer wording (e.g. `quality check failed: menu_pages {...}`).
- **PDF / IDML strip:** e.g. "Read from PDF: 177 pages · headers, footers and page numbers removed · contents pages (p. 2–3) not compared · 2 scanned pages read by text recognition (p. 45, 88), so expect some misread words". For an IDML it adds "text inside 12 placed images and charts is not in the IDML, so it is not checked". Up to 6 warnings.
- **AI scraper panel (web, AI on):**
  - status: Applied / No changes needed / Fell back to rules / Skipped (budget reached), with the model, temperature and prompt version;
  - tiles: Cost, Input tokens, Cached input, Output tokens, Calls, Cache hits;
  - decision counts: Kept, Dropped, Restored, Merged, Reordered, Re-typed, Rejected;
  - the cost formula and alerts;
  - details: the blocks the AI removed, with its reasons, and the refused decisions.
- **Notes (web):** the engine's sentences (summary page, menu page, not in the document, N possibly on another page, N paragraphs only partly shown).
- **Scope bar (web, when the page covers a small part of the document):** "Showing only the part of the approved document this page covers (37 of 1,072 rows). Counts above are for this part." with a "Show the whole document" link, and the reverse.

### 7.7 Toolbar and filters

- Tabs "Side by side" | "Differences list".
- Search: "Search text or section…".
- Checkbox "Show unchanged".
- Checkbox "Show “possibly on another page”" (only when there are any).
- "Clear filter" (when a chip or verdict filter is on). The two checkboxes are disabled while a filter is on.
- "Export JSON".

A legend line follows: "Errors are marked on the web page side: [extra] = not in approved content · [⁁ missing] = approved text that is missing there · in the approved column, soft underline = the part the web page lacks".

Filter rules:

- A status chip shows exactly that status. A verdict filter shows exactly that verdict.
- Without either, unchanged rows and "possibly on another page" rows follow the checkboxes.
- Search matches the text and the section on both sides.
- The AI review counts follow the "possibly on another page" checkbox and the scope.

### 7.8 Side-by-side view (the default)

- **Main area:** a scrolling three-column grid (approved | gutter | checked) at 72% of the window height.
  - Column heads carry the file names; the checked head has a PDF/IDML tag or a link to the page.
  - Section bands appear when a side's section changes, separately per side. On a PDF/IDML side they are hidden when the approved document has no headings.
- **Each row:**
  - Approved text: the parts the checked side lacks get a soft grey underline.
  - Gutter mark: `=` same, `≠` changed, `−` missing, `+` extra, `−?` possibly elsewhere, `↕` moved.
  - Checked text: extra text is highlighted red. Missing approved text appears as a ghost chip, `⁁ missing “the Bank…”`, at the spot where it should be.
  - Empty cells say "Not in approved content" (left side), "⁁ Missing from web page" (right side; an error), or "? Missing here — may be on another page" plus the reason.
  - Web pages add the section and "open ↗" per cell. PDF and IDML add a "p. 12" chip. Blocks the AI scraper changed get a badge.
  - Issue rows get an AI review note underneath: "#n", the chip "AI · Real issue · Number changed · High severity", "Adjusted / Downgraded by checks", "Related: #24", "Model's reason, 90% confident: …", "What the checks changed: …".
  - Likely false alarms are dimmed. A click selects a row, the selected row is highlighted, and a row reached by a jump flashes.
- **Right side:** a sticky "Differences (N)" panel, 300 px wide, with one item per difference: status badge, Moved / Partial / AI badges, similarity %, page chip, section, verdict chip and a short diff snippet. A click scrolls both areas to that row.
- **Navigation:** "↑ Prev / ↓ Next", "Item 3 of 11", and the keys j / k.
- Below 1,100 px the panel moves above the grid.

### 7.9 Differences list view

- A count, "11 of 37 items", then one card per row.
- Each card has: #n, the status badge, and as relevant Partial, Moved, the section, p. N, Format only, the verdict chip, "% similar" and the AI badge.
- The text shows the diff inline (changed rows), the missing text with a soft mark, or the extra text highlighted. "Possibly elsewhere" rows show their reason. Issue rows show the AI review note.
- 200 cards at a time, then "Show more (N remaining)". Empty state: "Nothing to show with the current filters."

### 7.10 Marking conventions

- Errors are always marked on the checked side. The approved side only gets a soft hint.
- Extra text: dark red text on light red, with a red underline.
- Missing text: a white ghost chip with a red caret ⁁, a "missing" tag, and the first ~32 and last ~20 characters. The full text is in the tooltip.
- Approved text the checked side lacks: grey background with a grey underline (the "gap").
- Format only: a blue tint.
- File kinds have their own colours, kept apart from the error red: Word blue, PDF rose, IDML violet.
- Every status is a word, never colour alone.

### 7.11 Behaviour details

- Keys: j for the next difference, k for the previous one (ignored while typing).
- Browser storage: `content-qa-ai-scraper` and `content-qa-ai-review` (on/off).
- The theme follows the OS; there is no toggle.
- All document and page text is inserted as plain text, never as HTML.
- Results disappear on reload; a new comparison replaces them.

### 7.12 Messages the UI has to handle

| Situation | Message today |
|---|---|
| Wrong file on the approved side | "'x.pdf' is a PDF: the approved document must be a Word .docx file" |
| Wrong type on the checked side | "'x.pptx' is not a .docx, .pdf or .idml file" |
| File too big | "'x.pdf' is 62.3 MB: files can be at most 50 MB" |
| Renamed or damaged file | "'x.docx' is a PDF file with a .docx name: rename it to .pdf and upload it again"; "not a valid IDML file (not a zip package): in InDesign use File > Export > InDesign Markup (IDML); an .indd cannot be read" |
| Password-protected PDF | "'x.pdf' is password protected: remove the password and upload it again" |
| Scanned PDF | "'x.pdf' is a scanned PDF (45 scanned pages): reading more than 30 scanned pages would take about 2 minutes, so it was not read…"; "has no readable text" |
| Bad URL | inline: "Enter a full URL starting with https://"; from the server (422): "the page could not be scraped …" followed by the scraper's log lines (page not found, HTTP 404, redirected out of scope) |
| Site trouble | 502: "scraping … timed out after 300 s", server errors |
| Backend not running | "Could not reach the server. Is the backend running at http://127.0.0.1:8020?" |
| Backend running old code | "The backend is running old code (no background comparisons). Restart it…" |
| Job gone | "this comparison is no longer on the server (it finished over an hour ago, or the server was restarted): run it again" |
| AI problems | alerts in the review panel: "The AI review did not run to the end…", budget reached, "The model's price is unknown" |

Several server messages include raw log lines. They need a friendlier presentation, with a "show details" option.

### 7.13 Seeing the current UI without the backend

```bash
cd content-qa-app/frontend && npm install && npm run dev
# then open http://localhost:5180/?mock=1
```

The default sample is document vs web page, partly reviewed. Other samples via `&variant=`:

| Variant | Shows |
|---|---|
| `docs` | document vs document, reviewed |
| `near` | two changed figures, headline ">99.9%" |
| `off` | no AI review |
| `fallback` | no OpenAI key |
| `crash` | the AI review failed |
| `budget` | AI budget reached |
| `noissues` | nothing to review |
| `legacy` | an older result without AI fields |

The mock data is small (26 blocks) and invented. Real results are much bigger (section 4).

---

## 8. Known UX problems (observations to validate)

1. **One long page.** On a typical result the first difference sits below several info cards. On a laptop the side-by-side grid starts below the fold.
2. **Reviewer and developer information are mixed:** tokens, prompt versions, temperature, batch lists, cost formulas, raw quality-check names and JSON.
3. **Three overlapping filters** (status chips, AI verdict filter, two checkboxes plus search) with hidden rules: for example, the checkboxes are disabled while a filter is on. It is hard to predict what is shown.
4. **Too many badges per row:** status, Moved, Partial, Format only, page chip, section, AI scraper badge, an AI verdict chip of up to three parts, and similarity.
5. **Scale:** side by side renders every row (14,000+ for a big PDF), and the list pages 200 at a time. Big results need virtualised rendering and a summary-first approach (for example counts per section or per PDF page).
6. **Long waits** show only a one-line status, with no time estimate. Leaving the page cancels the job. The AI review hint says "a few cents" even when a big PDF will cost dollars.
7. **No hand-off:** Export JSON is a developer format. There is no shareable report, no CSV or Excel, and no "copy this issue" for a ticket or email.
8. **No triage memory:** a reviewer cannot mark an item as checked, accepted or dismissed, so a 60-item page must be re-read after every run.
9. **No clear flow:** the form stays on top after the results, there is no "new comparison" vs "re-run" action and no history, and the old result stays on screen while a new one runs.
10. **Inconsistent naming:** "Differs from approved", "Not in approved content", "Possibly on another page", "Partial on page", "Format only"… A single, consistent vocabulary is needed.
11. **Arabic:** the UI is English only. Arabic content renders in system fonts, and long Arabic word-level diffs can be hard to read.
12. **Narrow windows:** mobile is not a use case, but the layout should not break in a narrow window.

---

## 9. Requirements and constraints

### 9.1 Product rules to keep

- The approved document is always the source of truth. It comes first (on the left) and is clearly labelled.
- Every difference is always listed. AI may label, rank, dim or group differences, never remove them.
- Errors are worded from the checked side: "missing from the PDF", "extra on the page".
- Never show 100%, or "identical", while any difference exists.
- "Possibly on another page" is not the same as missing. Keep it separate, and never hide it by default without saying how many there are.
- Figures matter most: a changed number is always high severity.
- Cost transparency: the AI switches say what is sent where and what it costs, and the results show the cost.
- The AI's reasons are the model's own words. Show them as such ("Model's reason"), together with any corrections made by the code checks.

### 9.2 Content and language

- The UI language is English; whether an Arabic UI is needed is an open question.
- Content is English or Arabic, sometimes both in one table. Every text block needs `dir="auto"` behaviour. The columns keep their approved/checked order while the text inside them runs right to left.
- Pick type that handles Arabic well (a Latin face plus a matching Arabic face), and test it with long Arabic paragraphs, Arabic-Indic digits (٠١٢٣), the riyal sign, and mixed numbers such as "+3.1 مليون".
- Diff marks must work inside right-to-left text and with word-level Arabic diffs.

### 9.3 Accessibility

- WCAG 2.2 AA contrast, in light and dark.
- Status and verdict always carry text, never colour alone (the rule today).
- Full keyboard use: next/previous difference (j/k today), filters, opening details. Visible focus.
- A live region for job progress, and support for reduced motion (today the only motion is the flash on a jump).

### 9.4 Scale and performance

- Design for 10 rows, for 1,000 rows, and for 15,000 rows with 7,000 differences.
- Long paragraphs (up to about 1,000 characters) sit next to one-word table cells and numbers.
- Section paths can be several levels deep ("A › B › C").

### 9.5 Platform and tech

- Desktop first: laptops at 1280–1440 px and large monitors. It should still work in a narrow window (today's breakpoints are 1100, 900, 720 and 480 px).
- Light and dark themes: follow the OS; a manual toggle is fine.
- Implementation: React 19, TypeScript and Vite, with plain CSS and CSS custom properties (no UI library today). A design delivered as tokens (colour, type, spacing, radius, elevation) plus components maps straight onto this. If you want a component library, say which and why.
- It is a local app, so the UI should use no third-party services: bundle or self-host fonts and icons.

### 9.6 Confidentiality and safety

- Client documents are confidential. Mockups and prototypes must use invented text; the mock data and Appendix C are a good base. Do not put real client files into design tools.
- All text from documents and pages is shown as plain text, never rendered as HTML. Links open in a new tab.

### 9.7 Tone

Plain, calm and precise. Say what was checked and what was not ("contents pages not compared", "text inside 12 images not checked"). State uncertainty instead of hiding it ("may be on another page"). No developer jargon in the reviewer view.

---

## 10. Ideas worth exploring (not built)

[UI] = frontend only. [BE] = needs backend work.

- Separate setup, progress and results screens, with the results as a workspace: an issue list, a document view and a detail panel. [UI]
- A triage flow: a verdict-first queue (Real issues → Uncertain → Likely false alarms) with keyboard actions. [UI] A status per issue (accepted, dismissed, fixed, note) that persists across runs. [BE, or browser storage]
- An overview for big results: differences per section or per PDF page (a heat strip or minimap), with jump-to-section. [UI]
- Group the noise: collapse "possibly on another page" and "likely false alarm" into expandable groups with counts. [UI]
- Hand-off: copy one issue as text, and export CSV, Excel or a printable report of the real issues. [UI] A shareable link. [BE]
- A cost and time estimate before the AI review spends money. The job already reports "N differences in M batches" before the review starts. [UI, plus a small BE change if a confirm step is wanted]
- A PDF or IDML page preview with the block outlined. [BE: page images and position boxes]
- A web page screenshot with the block outlined. [BE]
- History and re-run: the same inputs, compared with the last run to show what got fixed. [BE]
- A whole-site run: one approved document against every page of a site, with a per-page dashboard. [BE: the engine can already do it]
- A "technical details" drawer or admin view for AI tokens and costs, scrape checks and batches. [UI]
- Show the Word document's flags (needs update, designer note) on approved rows. [BE: small]

---

## 11. What we'd like from you

1. **User flows:** a new comparison (both modes), running (short and long jobs, cancel), results, triage, hand-off, errors.
2. **Screens, in light and dark:** setup, progress, results overview, side-by-side review, issues list, issue detail, technical details, and the empty and error states.
3. **The three sizes:** a web page (about 40 rows), a draft vs a draft (about 1,000 rows, about 20 differences), and a big PDF (about 14,000 rows, thousands of differences).
4. **One Arabic example** of the review screen (right-to-left content).
5. **Components with their states:** file drop, URL field, switches, status and verdict chips, diff marks (extra, missing, gap, format only, moved), page chips, score and KPI tiles, progress, alerts, filters, a row, an issue card.
6. **Tokens and specs** we can turn into CSS variables.
7. **A short rationale** for the vocabulary (the names of statuses and verdicts).

Please design for the data that exists today (section 6 and Appendix B), and mark anything that needs new data.

---

## 12. Open questions (for Ahmer)

- Who exactly will use it: only the content team, or PMs, designers and developers too? How many people? Will clients ever see the results?
- Keep the AI scraper switch, or make it always on (the to-do list says always on)?
- Should the AI review be on by default?
- Is an Arabic UI needed?
- Are history and sharing in scope for this redesign? (They need backend work.)
- Will whole-site comparison come to the app?
- Branding: the agency's brand, or a neutral product look?
- Will it stay a local app, or be hosted for the team?

---

## Appendix A: API

| Endpoint | What it does |
|---|---|
| `GET /api/health` | `{ok: true}` |
| `GET /api/config` | `{ai: {default, model, models[], has_key, max_cost_usd}, ai_review: {default, model, models[], has_key, max_cost_usd, chunk_chars, chunk_issues, prompt_version}, left_formats: ["docx"], right_formats: ["docx","pdf","idml"], max_upload_mb: 50, jobs: true}` |
| `POST /api/jobs/compare/docs` | multipart: `left` (.docx), `right` (.docx/.pdf/.idml), `ai_review` (true/false), optional `ai_review_model`. Returns a job view. Bad files are a 400 at once. |
| `POST /api/jobs/compare/doc-url` | multipart: `doc` (.docx), `url`, `template` (auto/none), `ai` (true/false), optional `ai_model`, `ai_review`, optional `ai_review_model`. Returns a job view. |
| `GET /api/jobs/{id}` | `{job_id, kind, status: running/done/failed/cancelled, stage, detail, ai: {issues, total, done, cost_usd} or null, seconds, result (when done), error: {status, detail} (when failed)}` |
| `DELETE /api/jobs/{id}` | cancels the job |
| `POST /api/compare/docs`, `POST /api/compare/doc-url` | older one-request versions of the same (used by tests) |

Errors: 400 bad input (the message is in `detail`), 422 the URL itself is wrong, 502 trouble on the site or upstream, 404 the job is gone.

---

## Appendix B: result schema (condensed from `frontend/src/types.ts`)

```ts
type Status = 'same' | 'changed' | 'only_left' | 'only_right'

interface CompareResult {
  reference?: 'left'                       // the left side is the source of truth
  left: Side                               // approved
  right: Side                              // checked
  similarity: {
    overall: number                        // 0..100
    blocks_matched_pct: number
    approved_coverage_pct?: number         // headline (doc vs doc)
    approved_coverage_confirmed_pct?: number // headline (doc vs web): leaves out "possibly elsewhere"
    extra_on_checked_pct?: number          // doc vs doc
    extra_on_page_pct?: number             // doc vs web
  }
  summary: Record<Status, number>
  pairs: Pair[]                            // every block of both sides once, in approved order
  notes?: string[]                         // doc vs web: plain-language notes
  scrape?: Scrape                          // doc vs web
  ai_review?: AiReview                     // {enabled: false} when off
  extractors?: { left?: string; right?: string }
  formats?: { left: 'docx'; right: 'docx' | 'pdf' | 'idml' }
  pdf?: PdfInfo                            // checked side is a PDF
  idml?: PdfInfo & { placed_graphics: number } // checked side is an IDML
}

interface Side { label: string; kind: 'doc' | 'web' | string; blocks: number; chars: number; role?: 'approved' | 'checked' }

interface Pair {
  status: Status
  left: Block | null
  right: Block | null
  similarity: number                       // 0..100
  diff: [number, string][]                 // -1 only in approved, 1 only in checked, 0 equal
  moved?: boolean
  format_only?: boolean                    // status "same", but the form differs (diff kept)
  maybe_elsewhere?: boolean                // only_left on a web page: may be on another page
  reason?: string                          // why maybe_elsewhere
  excerpt?: boolean                        // the page shows only part of the approved paragraph
  right_pdf_page?: number                  // 1-based page of the checked block (PDF)
  right_idml_page?: number                 // 1-based page of the checked block (IDML)
  ai_review?: PairReview
}

interface Block {
  id: string | number
  text: string
  section?: string | null                  // "Chapter › Sub-section"
  index?: number                           // position among that side's compared blocks
  type?: string                            // heading | paragraph | list_item | table_cell
  level?: number | null                    // heading level
  parts?: (string | number)[]              // web: the page blocks joined into this row
}

interface PairReview {
  verdict: 'real_issue' | 'false_alarm' | 'uncertain' | null   // null = not reviewed
  category: 'number_changed' | 'text_changed' | 'missing' | 'extra' | 'arrangement' | 'misaligned'
          | 'chrome' | 'formatting' | 'other_page' | 'editorial' | 'uncertain' | null
  severity: 'high' | 'medium' | 'low' | null                    // real issues only
  confidence: number | null                                     // 0..1
  related: number[]                                             // indexes into pairs
  reason: string                                                // the model's words, <= 200 chars
  status: 'reviewed' | 'adjusted' | 'downgraded' | 'unreviewed'
  model: { verdict?; category?; severity?; confidence? } | null // the model's own label, when the checks changed it
  guard: string | null                                          // what the checks changed, or why unreviewed
  chunk: number | null
}

interface AiReview {
  enabled: boolean
  status?: 'reviewed' | 'partial' | 'no_issues' | 'fallback' | 'skipped-budget'
  model?: string; prompt_version?: string; seconds?: number
  issues?: number; reviewed?: number; unreviewed?: number; calls?: number
  counts?: { verdict?: {}; category?: {}; severity?: {}; label_status?: {} }
  rejections?: { kind: string; pair?: number; why: string; model?: {} }[]
  chunks?: { chunk: number; pairs?: [number, number]; issues?: number; status?: string; error?: string }[]
  fallbacks?: string[]
  cost?: { totals?: { calls; input_tokens; cached_input_tokens; output_tokens; cost_usd } }
}

interface Scrape {
  url: string
  quality: 'pass' | 'fail' | string
  warnings: string[]
  blocks: number; compared_blocks?: number; seconds: number
  page?: { slug?: string; label?: string; lang?: string }
  template?: { mode?: string; cache?: 'hit' | 'miss' | 'learn-failed' | string; pages_learned?: number; learned_at?: string }
  ai?: ScrapeAi          // {enabled: false} when off; else status, summary counts, cost, blocks (by id), dropped_blocks, rejections
}

interface PdfInfo {
  pages: number; pages_read: number
  chrome_dropped_blocks: number | null     // running heads, page numbers removed
  contents_pages: number[]                 // not compared
  ocr_pages: number[]                      // read by text recognition
  warnings: string[]                       // already worded for reviewers (max 6)
}
```

Site comparisons also return a `scope` object (mode `page` / `summary` / `menu` / `not_in_document`, the in-scope block range, counts of missing and possibly-elsewhere rows, and the section names in scope). The app does not show it today.

---

## Appendix C: sample result (synthetic, document vs web page)

All text is invented. It covers a same row, a changed figure, a wording change, missing text, "possibly on another page", extra text and a moved row.

```json
{
  "reference": "left",
  "left":  { "label": "AR25 - English - Draft 20.docx", "kind": "doc", "blocks": 1071, "chars": 133834, "role": "approved" },
  "right": { "label": "https://example.com/ar25/chairman.php", "kind": "web", "blocks": 28, "chars": 3083, "role": "checked" },
  "similarity": { "overall": 91.2, "approved_coverage_pct": 88.6, "approved_coverage_confirmed_pct": 91.2,
                  "extra_on_page_pct": 2.9, "blocks_matched_pct": 85.7 },
  "summary": { "same": 2, "changed": 2, "only_left": 2, "only_right": 1 },
  "notes": ["1 approved block not on this page is marked “maybe elsewhere”: it sits in a part of the document this page does not show at all, or that the site menu gives to another page. Check that it appears on another page."],
  "pairs": [
    { "status": "same", "similarity": 100, "moved": false,
      "left":  { "id": "b00411-1f3a9c0d2e", "index": 410, "text": "Chairman's Message", "section": "Strategic Review › Chairman's Message", "type": "heading", "level": 2 },
      "right": { "id": "en-chairman-8c1d2e", "index": 0, "text": "Chairman's Message", "section": "Chairman's Message", "type": "heading", "level": 1 },
      "diff": [[0, "Chairman's Message"]] },

    { "status": "changed", "similarity": 96.4, "moved": false,
      "left":  { "id": "b00412-77ab01c9d3", "index": 411, "text": "In 2025, the Bank delivered a net profit of SAR 1,214 million, an increase of 18% on the previous year.", "section": "Strategic Review › Chairman's Message", "type": "paragraph" },
      "right": { "id": "en-chairman-0b9e41", "index": 1, "text": "In 2025, the Bank delivered a net profit of SAR 1,241 million, an increase of 81% on the previous year.", "section": "Chairman's Message", "type": "paragraph" },
      "diff": [[0, "In 2025, the Bank delivered a net profit of SAR 1,2"], [-1, "14"], [1, "41"], [0, " million, an increase of "], [-1, "18"], [1, "81"], [0, "% on the previous year."]],
      "ai_review": { "verdict": "real_issue", "category": "number_changed", "severity": "high", "confidence": 1.0, "related": [],
                     "reason": "The page shows SAR 1,241 million and 81% where the approved text says SAR 1,214 million and 18%.",
                     "status": "reviewed", "chunk": 0, "model": null, "guard": null } },

    { "status": "changed", "similarity": 91.8, "moved": false,
      "left":  { "id": "b00413-c4d5e6f701", "index": 412, "text": "We opened 12 new branches and expanded our ATM network to more than 900 machines.", "section": "Strategic Review › Chairman's Message", "type": "paragraph" },
      "right": { "id": "en-chairman-5d2a77", "index": 2, "text": "We opened 12 new branches and expanded our ATM network to over 900 machines.", "section": "Chairman's Message", "type": "paragraph" },
      "diff": [[0, "We opened 12 new branches and expanded our ATM network to "], [-1, "more than"], [1, "over"], [0, " 900 machines."]],
      "ai_review": { "verdict": "real_issue", "category": "text_changed", "severity": "low", "confidence": 0.9, "related": [],
                     "reason": "Wording differs (more than / over); the figure is the same.",
                     "status": "reviewed", "chunk": 0, "model": null, "guard": null } },

    { "status": "only_left", "similarity": 0, "moved": false,
      "left":  { "id": "b00414-9e8d7c6b5a", "index": 413, "text": "Our Vision 2030 alignment programme now covers every business line.", "section": "Strategic Review › Chairman's Message", "type": "paragraph" },
      "right": null,
      "diff": [[-1, "Our Vision 2030 alignment programme now covers every business line."]],
      "ai_review": { "verdict": "real_issue", "category": "missing", "severity": "medium", "confidence": 0.85, "related": [],
                     "reason": "This approved sentence is not on the page.",
                     "status": "reviewed", "chunk": 0, "model": null, "guard": null } },

    { "status": "same", "similarity": 100, "moved": true,
      "left":  { "id": "b00415-1234abcd56", "index": 414, "text": "Customer deposits grew to SAR 98.4 billion.", "section": "Strategic Review › Chairman's Message", "type": "paragraph" },
      "right": { "id": "en-chairman-7a7a7a", "index": 3, "text": "Customer deposits grew to SAR 98.4 billion.", "section": "Chairman's Message", "type": "paragraph" },
      "diff": [[0, "Customer deposits grew to SAR 98.4 billion."]] },

    { "status": "only_left", "similarity": 0, "moved": false, "maybe_elsewhere": true,
      "reason": "the site menu has another page for “Corporate Governance”",
      "left":  { "id": "b00416-aa11bb22cc", "index": 415, "text": "Board committees met 24 times during the year.", "section": "Strategic Review › Corporate Governance", "type": "paragraph" },
      "right": null,
      "diff": [[-1, "Board committees met 24 times during the year."]],
      "ai_review": { "verdict": "false_alarm", "category": "other_page", "severity": null, "confidence": 0.8, "related": [],
                     "reason": "Governance text; the site has a separate governance page.",
                     "status": "reviewed", "chunk": 0, "model": null, "guard": null } },

    { "status": "only_right", "similarity": 0, "moved": false,
      "left":  null,
      "right": { "id": "en-chairman-e3f019", "index": 5, "text": "Download the full report", "section": "Chairman's Message", "type": "paragraph" },
      "diff": [[1, "Download the full report"]],
      "ai_review": { "verdict": "false_alarm", "category": "chrome", "severity": null, "confidence": 0.9, "related": [],
                     "reason": "A download button label, not report content.",
                     "status": "reviewed", "chunk": 0, "model": null, "guard": null } }
  ],
  "scrape": {
    "url": "https://example.com/ar25/chairman.php", "quality": "pass", "warnings": [],
    "blocks": 28, "compared_blocks": 28, "seconds": 6.1,
    "page": { "slug": "chairman", "label": "Chairman's Message", "lang": "en" },
    "template": { "mode": "auto", "cache": "hit", "pages_learned": 30, "learned_at": "2026-10-19T10:01:12+00:00" },
    "ai": { "enabled": false }
  },
  "ai_review": {
    "enabled": true, "status": "reviewed", "model": "gpt-4.1", "prompt_version": "ai-review-v2", "right_kind": "web",
    "issues": 5, "reviewed": 5, "unreviewed": 0, "calls": 1, "seconds": 4.8,
    "counts": { "verdict": { "real_issue": 3, "false_alarm": 2 }, "severity": { "high": 1, "medium": 1, "low": 1 },
                "label_status": { "reviewed": 5 } },
    "cost": { "totals": { "calls": 1, "input_tokens": 2400, "cached_input_tokens": 0, "output_tokens": 160, "cost_usd": 0.0061 } }
  }
}
```

Arabic rows look like this. The diff is word level, and the second row is format only (Arabic-Indic digits):

```json
[
  { "status": "changed", "similarity": 96.9,
    "left":  { "text": "ارتفع صافي الربح بنسبة 18% ليصل إلى 1,214 مليون ريال سعودي." },
    "right": { "text": "ارتفع صافي الربح بنسبة 81% ليصل إلى 1,214 مليون ريال سعودي." },
    "diff": [[0, "ارتفع صافي الربح بنسبة "], [-1, "18%"], [1, "81%"], [0, " ليصل إلى 1,214 مليون ريال سعودي."]] },
  { "status": "same", "format_only": true, "similarity": 78.3,
    "left":  { "text": "بلغ عدد الموظفين 3,150 موظفاً" },
    "right": { "text": "بلغ عدد الموظفين ٣٬١٥٠ موظفاً" },
    "diff": [[0, "بلغ عدد الموظفين "], [-1, "3,150"], [1, "٣٬١٥٠"], [0, " موظفاً"]] }
]
```

---

## Appendix D: current UI wording

**Row kinds**

| Kind | Label | Tooltip |
|---|---|---|
| same | Same | The web page matches the approved content |
| changed | Differs from approved | The web page text differs from the approved content |
| only_left | Missing from web page | Approved content that the web page does not have |
| elsewhere | Missing here — may be on another page (chip: Possibly on another page) | Approved content not found on this web page, but it may be on another page of the site: *reason* |
| only_right | Not in approved content | Text on the web page that is not in the approved content |

"web page" changes to "document", "PDF" or "IDML" for the other checked sides.

**AI verdicts**

| Verdict | Label | Tooltip |
|---|---|---|
| real_issue | Real issue | The AI judged this a real content difference from the approved content |
| false_alarm | Likely false alarm | The AI judged this a side effect of how the text was read or matched, not a content error. Still shown: check it before dismissing |
| uncertain | Uncertain | The AI could not decide, or the code checks refused its label: check it yourself |
| unreviewed | Not reviewed | No AI label (the model returned none, the budget ran out, or the AI review failed) |

**AI categories**

| Category | Label | Meaning |
|---|---|---|
| number_changed | Number changed | A figure, unit or currency differs from the approved content |
| text_changed | Text changed | The wording differs from the approved content |
| missing | Missing | Approved content that the checked side does not have |
| extra | Extra text | Text on the checked side that the approved content does not have |
| arrangement | Split or joined by layout | Same words in another arrangement: a sentence split over columns, a value apart from its caption, a different reading order |
| misaligned | Paired with the wrong text | The comparison paired the wrong pieces; this text is in a related pair |
| chrome | Site interface text | A button, menu label or slide number, not report content |
| formatting | Formatting only | Only the presentation differs: digit form, case, punctuation, spacing or currency sign |
| other_page | On another page | The approved text is probably on another page of the site |
| editorial | Editor's note | A note for the designer or editor in the approved document, not report text |

**AI review run status:** Reviewed · Partly reviewed · No issues to review · Not reviewed (fell back) · Skipped: budget reached.

**AI scraper status:** Applied · No changes needed · Fell back to rules · Skipped (budget reached). Block badges: "AI: merged 2 pieces", "re-typed (was paragraph)", "moved", "restored (rules dropped it as …)", "dropped as chrome".

**Severity:** High severity · Medium severity · Low severity.

---

## Appendix E: older standalone viewers (not part of the app)

The project also has two offline HTML viewers from earlier work: `blocks-report.html`, a viewer for the Word reader's output, and `match-report.html`, the "Match Explorer". They are developer tools and are not in scope. One idea from them may be worth reusing for big results: a **document map** that shows every block in reading order as a thin strip, with section bands and dots for flagged blocks, where a click jumps to that block.
