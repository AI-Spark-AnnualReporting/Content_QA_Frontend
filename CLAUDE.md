# Content QA – Frontend

Next.js 16 App Router port of the Vite app; backend in `../ContentQA-Backend`. Guide: FRONTEND_DOCUMENTATION.md.

## Commands
`npm run dev` (:5180, backend on :8020) · `npm run lint` · `npm run typecheck` · `npm run build`.
Mock data without a backend: http://localhost:5180/?mock=1 (variants in README.md).

## Rules
- Keep behaviour and wording: every visible string, class name, keyboard shortcut and localStorage key is part of the
  app (`lib/vocab.ts` holds most wording). Structure changes must not change what the user sees.
- Screens are client components; the server renders nothing until the browser takes over (`useIsClient`). Don't
  read `window`/`localStorage` at module scope except through `lib/mockMode.ts`.
- Navigate with `useGo()` or `<Link href={href(route)}>` (keeps `?mock=...`). No `layout.tsx` below the route group
  that would keep page state; quick compare must unmount on leave (it cancels its job).
- All API calls go through `lib/api/client.ts`; errors show the server's `detail` text.
- Costs are never shown in the app. The loading screen has no Cancel button.
- Check card: the Open link's `::after` covers the card; never put `filter`/`transform` on it.
- Never commit `.env*` (except `.env.example`).
