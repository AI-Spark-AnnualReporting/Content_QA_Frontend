# Content QA – Frontend documentation

## 0. TL;DR
Next.js App Router app that renders entirely in the browser (as the old Vite app did). Its screens (companies, projects, checks, tickets, quick compare, sign-in), one API client,
plain CSS. Behaviour, wording, keys and localStorage keys are the same as the Vite version it was ported from.

## 1. Stack
Next.js 16.1.6, React 19, TypeScript 5, ESLint 9 (eslint-config-next), `@tanstack/react-virtual` (virtual lists),
`@fontsource` fonts (no third-party font requests). No CSS framework, no state library.

## 2. Structure
```
app/
├── layout.tsx                 # html/body, all CSS (fixed order), theme script, <Providers>
├── not-found.tsx              # unknown paths show Companies
├── icon.svg
├── (public)/                  # /login, /accept-invite
└── (protected)/               # route group (no URL segment): layout.tsx is the login guard
    ├── page.tsx               # /
    ├── quick/page.tsx         # /quick
    ├── companies/[coid]/page.tsx
    └── projects/[pid]/page.tsx, compare/page.tsx, checks/[cid]/page.tsx
components/
├── providers.tsx              # theme, server config, toasts, the .app frame, mock redirect, old #/ links
├── layout/Header.tsx          # header, breadcrumbs, hand-off menu
├── ui/                        # primitives (Logo, Switch, Segmented, Spinner, FileTag, Pill), dialog, dropzone
├── companies/, projects/, checks/, quick/   # the screens
├── compare/                   # Setup, Progress, Failed
└── results/                   # Workspace, Sidebar, DocumentPane, Rows, Lens, DetailsDrawer, PageView, PageBlocks, PageTip
contexts/                      # AppContext (theme, config), ToastContext
hooks/                         # useGo (navigation), useIsClient, useTheme, useForm
lib/
├── api/                       # client.ts (base URL, errors), config, jobs, compare, companies, projects, checks
├── mocks/                     # mock.ts, mockBig.ts (?mock=1)
├── routes.ts, mockMode.ts     # Route type, href(), parse(); ?mock=1 query handling
└── model, items, segments, triage, export, progress, errors, vocab, result, format, ...   # plain logic
styles/                        # tokens, base, screens, results, projects, pv-* (page view)
types/index.ts                 # API result types
```

## 3. Environment variables
| Name | Default | What |
|---|---|---|
| `BACKEND_URL` | `http://127.0.0.1:8020` | where `/api/v1` is forwarded (read when dev/build starts) |
| `NEXT_PUBLIC_API_BASE_URL` | empty | call another API origin directly instead (CORS allows :5180) |

## 4. Bootstrap
`app/layout.tsx` is a server component: it imports the CSS in the old cascade order and a small inline script that
sets `data-theme` before the first paint. `Providers` renders nothing on the server or during hydration
(`useIsClient`), then the app — the same as the old empty `#root` page, so browser-only code (localStorage, window
size, dates) is never run on the server.

## 5. Routing
Pages are thin: they read their ids with `use(params)` and render one screen with a `key`, so state never survives
between screens. Ids must match `/^[a-z0-9-]{1,80}$/`, else Companies shows. Navigation uses `useGo()` /
`<Link href={href(route)}>`; `href` appends the query string the app was opened with, so `?mock=1&variant=...`
survives. Old hash links (`#/projects/...`) are redirected once.

## 6. API client and transport
All calls go through `lib/api/client.ts` (`apiFetch`, `call`). Errors show the server's `detail` text. Jobs are
started with an upload and polled every second (`lib/api/jobs.ts`); a page leaving quick compare cancels its job
(`keepalive` DELETE). Next's rewrite proxy answers a stopped backend with a plain-text 500 where Vite answered 502;
`apiFetch` reads such a non-JSON 500 as `502 Bad Gateway`, so the "check and restart the backend" messages stay.

## 7. Mock mode
`?mock=1` serves quick compare from `lib/mocks/*` with no backend (README lists the variants). Other paths redirect
to `/quick`; a "Mock data" badge shows.

## 8. State and storage keys (unchanged)
`cqa-theme`, `content-qa-ai-scraper`, `content-qa-ai-review`, `cqa-tri:v1:<key>`, `cqa-tri:index` (quick compare
decisions and notes). Project checks save decisions on the server (`PUT .../triage`).

## 9. Styling
Plain CSS files, imported once in `app/layout.tsx` (tokens → base → screens → results → projects → pv-* → tickets). Light and
dark tokens in `tokens.css`. Class names are part of the design; the check card's link `::after` covers the card,
so never put `filter`/`transform` on it.

## 10. Keyboard
Workspace: j/k next/previous, Enter focus, Esc close, f needs fix, x not an issue, p page view, t create ticket
(project checks, project manager). Page view: j/k, f/x,
s side by side, Enter/Space pin, Esc unpin/close. Dialogs: Esc and a Tab trap.

## 11. Build and run
Ports: frontend 5180, backend 8020. Docker: `docker build --build-arg BACKEND_URL=http://backend:8020 .` (the rewrite
target is fixed at build time). CI (`.github/workflows/ci.yml`): lint, typecheck, build.

## 12. Lint notes
React Compiler lint rules that flag patterns the ported code relies on are warnings (see `eslint.config.mjs`); the
code was not changed to satisfy them. `<img>` is used on purpose for the logos (same DOM as before).

## 13. Sign-in, team and tickets
- **Session (as Centriton):** sign-in, accepting an invite and saving your account answer with a JWT
  (`access_token`, 5 hours) that `lib/api/client.ts` keeps in localStorage (`cqa_token`) and `apiFetch` sends on
  every call as `Authorization: Bearer`. `contexts/AuthContext.tsx` reads `GET /auth/me` once when there is a token
  (`me`: undefined while loading, null when signed out) and swaps the token for a fresh one every 40 minutes
  (`POST /auth/refresh-token`). Any 401 forgets the token and fires `cqa-signed-out`; the guard
  (`app/(protected)/layout.tsx`) sends the browser to `/login`. Signing out forgets the token. Mock mode skips all of it.
- **Pages:** `app/(public)/login`, `app/(public)/accept-invite` (`?token=&type=invite|recovery`; after it, a full page
  load, so the token never stays in the app's links), `/tickets` (mine), `/projects/:pid/tickets`,
  `/projects/:pid/tickets/:n`.
- **Roles** (the content accuracy workflow): `pm`, `content`, `frontend` (`client` does not sign in). Company cards,
  project views and the check view carry `role`; `can(role, 'manage' | 'decide' | 'check' | 'verify' | 'comment')`
  in `lib/api/auth.ts` hides what a role cannot do (the server refuses it anyway, with its own text). On a check,
  only the project manager can change decisions (others get a toast).
- **Team:** `components/members/Members.tsx`, opened from the company page: invite by link (copy, or "Email it") or
  "Set a password now" (works at once, no email: also for testing alone), change role, set password, new link,
  remove.
- **Tickets:** `components/tickets/` (list, ticket, dialogs). Website tickets come from a check: the lens shows
  "Create ticket" (key T, project manager) or the difference's ticket, and Hand off gets "Create tickets" (the fix
  list as one ticket with a sub-ticket per item). Content tickets are "New content ticket" on the ticket list. The
  ticket's buttons come from `TICKET_MOVES` in `lib/vocab.ts` (work / verify / manage). "My tickets" lists what is
  assigned to you and, for the content team, what waits to be verified. Quick compare has no tickets.
- Wording lives in `lib/vocab.ts` (`ROLE_TEXT`, `TICKET_STATUS_TEXT`, `TICKET_KIND_TEXT`, `TICKET_MOVES`, `ticketEventText`); styles in
  `styles/tickets.css` (imported last).

## 14. Homes for future features (from the ERD)
| Feature | Where |
|---|---|
| External links | `components/links/`, `lib/api/links.ts` |
