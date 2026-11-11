# Content QA – Frontend

Web UI for checking client-approved content: compare an approved Word document with another document (Word, PDF,
InDesign IDML) or a web page, review every difference, and keep the work in projects. Next.js 16 (App Router),
React 19, TypeScript, plain CSS. Backend: `../ContentQA-Backend`.

Full guide: [FRONTEND_DOCUMENTATION.md](FRONTEND_DOCUMENTATION.md).

## Quick start

```bash
npm install
cp .env.example .env.local      # optional: BACKEND_URL if the backend is not on http://127.0.0.1:8020
npm run dev                     # http://localhost:5180 (start the backend first)
```

| Script | What |
|---|---|
| `npm run dev` | dev server on :5180 |
| `npm run build` / `npm run start` | production build / serve it on :5180 |
| `npm run lint` | ESLint (next core-web-vitals + typescript) |
| `npm run typecheck` | TypeScript, no emit |

The browser calls `/api/v1/...` on the same origin; `next.config.ts` forwards it to `BACKEND_URL` (1 h timeout,
uploads up to 128 MB).

## Without the backend

Open http://localhost:5180/?mock=1 (it moves to `/quick`). The page opens on a sample result (`lib/mocks/mock.ts`); Compare runs a scripted job through the real progress screen.

- `&variant=` picks the sample:
  - none: document vs web page, review `partial`
  - `docs`: document vs document, `reviewed`
  - `near`: score ≥ 99.95 with differences, shows ">99.9%"
  - `off`: review off (`{enabled: false}`)
  - `crash`: `{enabled: true, status: 'fallback', fallbacks}` only
  - `fallback`: no OpenAI key
  - `budget`: `skipped-budget`
  - `noissues`: `no_issues`
  - `legacy`: no `ai_review` key
  - `big` / `bigoff`: about 14,400 rows with about 6,500 differences, a 177-page "PDF", review on or off, for performance (`lib/mocks/mockBig.ts`)
  - `ar`: an Arabic web page
- `&screen=setup` opens on the form.
- `&fail=400|422|502|unreachable|old` makes Compare fail that way.

## Screens

| URL | Screen |
|---|---|
| `/` | Companies |
| `/companies/<id>` | A company's projects |
| `/projects/<id>` | A project: approved versions (newest = source of truth) and checks |
| `/projects/<id>/compare` | Compare a new file or web page with the source of truth |
| `/projects/<id>/checks/<cid>` | A saved check (results workspace; decisions saved on the server) |
| `/quick` | Quick compare: nothing is saved on the server |

Old `#/...` links still open the same screen.

**Decisions and notes** ("Needs fix" / "Not an issue", F / X) are kept in this browser:
- Storage key: `cqa-tri:v1:<hash of approved name + checked name or URL>`.
- Each difference is keyed by a hash of its status and both texts, so Run again keeps the decisions on differences that are still there.
- At most 40 comparisons are kept.
- The Details drawer has "Clear decisions".

**Keys:** j / k next and previous, Enter focus view, Esc close, f needs fix, x not an issue.

Similarity values from the backend are percentages (0 to 100).

## AI review

The "AI review" switch (both modes) sends `ai_review=true|false`. Until the viewer touches it, it starts from the server default (`ai_review.default` in `GET /api/config`, from `AI_REVIEW` in `.env`); after that the choice is kept in localStorage `content-qa-ai-review`. The AI scraper switch works the same way with `content-qa-ai-scraper`.

With the review on, every difference gets a label: real issue (with category and severity), likely false alarm (dimmed, never hidden), uncertain, or not reviewed. The chips filter by what is left to do: Real issues, To check (uncertain + not reviewed), False alarms, Other page and Decided. Labels the code checks adjusted or downgraded say so in the focus view, with the reason. "#n" links go to the related pair (pair index, the number the model's reasons use). The AI card offers to mark all likely false alarms "Not an issue" at once (with Undo).
