# Page view: critique and UX enhancement plan

## Context
The results workspace has an "Open page view" button (`content-qa-app/frontend/src/screens/results/PageView.tsx`, added in commit 0cfdd14). It opens the checked side as one Word-like page, with differences in red and the approved text on hover. The user asked for a critique and for UX improvements, using dynamic workflows to write the spec and to build it.

The spec below comes from workflow `wf_a073242c-18b`. Six read-only critics each took one lens (reading fidelity, reviewer workflow, a11y/RTL, perf, correctness, and a live look at mock screenshots). A skeptic re-checked every finding against the code, and a synthesis agent wrote the spec. The work is frontend only, with no backend changes. **Scope: P0 + P1. P2 is listed but not built.**

## How it will be executed (second dynamic workflow)
1. **Step 0 (inline, by me):** copy this spec to `content-qa-app/PAGE_VIEW_PLAN.md`, overwriting the old plan, so it survives a context loss. Then split the code: shell `PageView.tsx`, new `PageBlocks.tsx`, `PageTip.tsx`, `lib/pageTone.ts`, `lib/pageSegs.ts`, and `styles/pv-*.css`. The shell holds the stub contracts. The build must pass.
2. **Workflow, Build phase:** packages B (marks and structure) and C (detail card) run in parallel. Their file sets don't overlap. Package A (shell, nav, triage, a11y, perf, Workspace wiring) runs after them. Each package agent runs `npm run build && npm run lint` before it finishes.
3. **Workflow, Review phase:** independent reviewers check the diff for correctness, a11y and perf. Confirmed findings get fixed.
4. **Workflow, Verify phase:** headless Chromium on the mock variants (`docs`, `ar`, `big`), plus a 390px iframe, light and dark, following the Verification section below. Screenshots go in the scratchpad.
5. No commit unless the user asks. No scraper or regression runs; this work is frontend only.

---

# Page view: UX spec

## Critique summary

**What works.** Reading the checked side as one page is the right idea. The red bar plus the red inserted words show *where* the page differs. The overlay is quick to open and Esc closes it. All text goes in as text nodes. The feature is small (one 130-line component) and easy to change.

**What hurts the reviewer most:**
1. **Clicking loses your place.** A click anywhere on a changed paragraph, even inside its tooltip, closes the view. Reopening starts at page 1.
2. **No way to decide, and no next/previous.** F/X and j/k are switched off while the view is open (`Workspace.tsx:290`).
3. **Everything is the same red.** Real issues, AI likely false alarms, uncertain items and items already marked "Needs fix" look identical. The view also ignores the list's filter chips.
4. **Missing text is hidden.** Inline gaps show only a `⁁`, and missing paragraphs are cut to 60 characters.
5. **The tooltip gets in the way.** It covers the next lines, opens under the last line of long paragraphs, closes when you cross the 6px gap, cannot be used on touch, and catches clicks.
6. **The keyboard and screen readers are left out.** Focus is never moved into the dialog, there are thousands of tab stops, there is no focus ring, and the hidden workspace stays tabbable.
7. **Big results freeze.** All ~14k rows are rendered at once, each with a hidden tooltip subtree.

---

## P0: bugs and broken behaviour

### P0-1 Clicking a mark no longer closes the view
- **Why:** Reviewers are thrown out of the page view on every click, including when they try to select approved text in the tooltip.
- **Change:**
  - `PageView.tsx`: a click or Enter **selects and pins** the mark (local state `cur: number | null`). The jump to side-by-side moves to an explicit "Show side by side" button in the pinned card (P1-3) and to the `s` key.
  - The tooltip moves outside the mark (see P1-3), so its clicks cannot bubble up. Until then, add `onClick={e => e.stopPropagation()}` on `.pv-tip`.
- **Accept:** clicking a mark or the tooltip text leaves the overlay open. Text in the tip can be selected and copied.

### P0-2 Open at the selected difference; restore the place on reopen
- **Why:** Every round trip to side-by-side starts again at page 1.
- **Change:**
  - `Workspace.tsx`: add `pvScroll = useRef<{top: number; pos: number} | null>(null)`. Pass `startPos={selPos}` and `restore={pvScroll.current}` to `PageView`.
  - On close, PageView reports `{top, pos: cur}` through `onClose(state)`. Workspace stores it and, if `cur` is set, calls `select(cur, false, 'center')`.
  - Each block gets `data-pos={r.pos}`. In `useLayoutEffect`: if `startPos` differs from `restore?.pos`, scroll to `[data-pos=startPos]` with `block:'center'` and flash `.pv-flash` (1 s outline). Otherwise set `scrollTop = restore.top`.
- **Accept:**
  - Select difference #3,000 in `variant=big` and press P: the view opens centred on that mark.
  - Esc, then P again: same scroll position.

### P0-3 Focus, inert background, focus ring
- **Why:** Keyboard users cannot scroll the view, Tab walks the hidden workspace, and there is no visible focus (WCAG 2.4.7).
- **Change:**
  - `Workspace.tsx`: wrap the sidebar, `<main>` and the outline scrim in one `<div inert={pageView || undefined}>`. Keep a ref to the opener button, add `aria-haspopup="dialog"` to it, and focus it on close when nothing was pinned.
  - `PageView.tsx`: `.pv-scroll` gets `tabIndex={-1}` and is focused on mount (`preventScroll`).
  - CSS: remove `outline: none` from `.pv-mark` and add `.pv-mark:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px }`.
- **Accept:**
  - After P, PgDn scrolls the page view.
  - Tab never lands on sidebar or toolbar controls.
  - A focused mark shows a visible ring in both themes.
  - Esc returns focus to "Page view".

### P0-4 Show the missing words
- **Why:** The most important finding, approved text that is missing, shows as a bare caret or a 60-char pill.
- **Change:**
  - **Inline gaps:** render the `miss` segment as `<span className="pv-miss-in" title={s.full}><span aria-hidden>⁁ </span>{s.t.replace(/^⁁\s*/, '')}<span className="sr-only">missing text</span></span>`. The ghost text comes from `segments.ts:31`. Style it as small `--red` text with a dashed underline, matching the look of `.s-miss` in `Rows.tsx:33-35`.
  - **Missing paragraphs (only_left):** render a ghost paragraph `.pv-ghost`: full `r.L` in `--ink-3` with a dashed `--red-line` outline. The label comes from `statusLabel(m, r)` (uses `m.nouns.miss`), wrapped as `<span dir="ltr">`; the text goes in `<bdi dir="auto">`.
    - Over 300 characters, clamp with a "more" button.
    - A missing heading gets the "Missing heading" label and heading size.
    - Elsewhere rows use the grey tone.
- **Accept:** in mock `docs`, every gap shows its words without hovering. Arabic `ar` shows the label LTR and the text RTL.

### P0-5 Whitespace and line breaks
- **Why:** Multi-line cells run together. Glued words (which ai_review treats as real issues) show a red bar with nothing highlighted.
- **Change:**
  - CSS: `.pv-p, .pv-h { white-space: pre-wrap; overflow-wrap: anywhere }`.
  - New page-view-only post-pass `pvSegs(r)` in `lib/pageSegs.ts`, wrapping `segments(r)[1]` (the workspace stays unchanged):
    - a whitespace-only deletion becomes an `ins`-style `␣` marker with title "Missing space";
    - a whitespace-only insertion of `\n` gets a visible `¶`.
- **Accept:** a changed pair whose only difference is a deleted space shows a red `␣`.

### P0-6 Format-only rows are shown; dead branch removed
- **Why:** `.pv-fmt` never renders (format_only rows are `same`), so the "Format only" rows the workspace flags look clean here.
- **Change:**
  - In the `!r.issue` branch, when `r.fmt`, render `segments(r)[1]` with `fmt` pieces in `.pv-fmt` (dotted `--ink-3` underline, no bar).
  - Hover/focus gives a grey tip: "Match · Format only" plus the approved text.
  - These rows are not counted as differences.
- **Accept:** in a result with `format_only` pairs, the dotted underline appears and the header count does not change.

### P0-7 Arabic: English labels drawn in the wrong order
- **Change:** `.pv-tip` root `dir="ltr" lang="en"`, with `dir="auto"` on `.pv-tip-text` and `.pv-tip-reason`. The missing label is fixed by P0-4.
- **Accept:** in `variant=ar`, the tip reads "Source of truth says:" with the colon on the right.

---

## P1: biggest UX wins

### P1-1 Tones that mean something, plus a legend
- **Why:** A wall of red. The reviewer cannot see what is real, what is a likely false alarm, or what is already decided.
- **Change:** new `lib/pageTone.ts`, `toneOf(r, decision): 'real' | 'check' | 'quiet' | 'fixed' | 'fmt'`, built on `chipOf` (`model.ts:163`):

  | Case | Tone | Look |
  |---|---|---|
  | `real` | `pv-real` | red |
  | `check` (uncertain / unreviewed) | `pv-check` | amber: `--amber`, `--amber-bg` |
  | `fa`, `else`, decision `ok` | `pv-quiet` | grey: `--ink-3` bar and text, dashed for false alarms, small `✓` before decided-ok marks |
  | decision `fix` | `pv-fixed` | red plus a small `Needs fix` tag in the margin (`.pv-tag`, `aria-hidden`; the state is also in the aria-label) |

  - When review did not run (`!m.reviewOn`), all differences are `check` but drawn **red**, not amber, with a legend line "AI review was off".
  - The grey bar uses `--ink-3`, not `--gap-line`, which is 2.5:1 on white.
  - Legend in `.pv-top` with counts from Workspace `counts.chip` (pass it as a prop), worded per `CHIP_LABEL` in `vocab.ts`: "212 real · 20 to check · 98 dismissed or on another page".
  - This replaces "N differences · hover a red mark".
- **Accept:**
  - In `variant=big`, false alarms are grey.
  - Pressing F on a mark (P1-2) turns it into the "Needs fix" look.
  - The legend counts equal the sidebar chip counts.

### P1-2 j/k navigation, F/X triage, N of M
- **Why:** Scrolling is the only way to move, and deciding needs a round trip.
- **Change:**
  - **Workspace:** pass `nav={it.nav}`, which already respects the filter chips and search, and `onDecide={(p, v) => decide(p, v)}`. `decide()` calls `select(next)` on the hidden list, which is harmless. The toast at z-index 60 sits above the overlay (z 50), so Undo already works.
  - **PageView key handler**, attached to the overlay:

    | Key | Action |
    |---|---|
    | j / k (and ↑ ↓ buttons) | `cur` moves along `nav`; the mark is scrolled to centre and focused, which pins its card |
    | f / x | decide `cur` if undecided, then move to the next undecided mark in `nav`, skipping false alarms first (the same rule as `decide`) |
    | Enter | pin / unpin |
    | s | show side by side (jump) |
    | Esc | unpin first, then close |

  - The `.pv-top` label reads "#12 of 340" using `r.i`, like `posText`.
  - **Roving tabindex:** only the `cur` mark (or the first one) has `tabIndex 0`; all others `-1`. Marks get `role="button"` and an `aria-label` of `${titleOf(m, r)}${decision ? ' · ' + DECISION_TEXT[d] : ''}`.
- **Accept:**
  - In `big`, j steps through marks with the counter updating. F marks the item and moves on, and the toast Undo restores it.
  - Tab from Close reaches one mark, not thousands.

### P1-3 Pinned detail card (replaces the per-mark CSS tooltip)
- **Why:** The hover tip covers the text, opens off-screen, fails on touch, and only shows the plain approved paragraph.
- **Change:** new `PageTip.tsx` renders **one** card outside `<article>`, filled from `m.rows[pos]`.
  - **Content:**
    - **Head:** `titleOf(m, r)` (`labels.ts:12`), plus ` · ${verdictText(r)}` when `m.reviewOn`, plus `p. N` when `r.page`, plus "Moved" when `r.moved`. Coloured by tone.
    - **Decision line:** "You marked: Needs fix".
    - **"Source of truth says":** `segments(r)[0]` with `gap` pieces in bold red, the same as `DocumentPane`; "Not in the approved document." for `only_right`.
    - **Reason:** the AI reason.
    - **Buttons:** `Needs fix (F)`, `Not an issue (X)` (or Undo-decision when decided), `Copy approved text`, `Show side by side (S)`.
  - **Positioning:** take the line box under the pointer, or the first rect for focus, from `getClientRects()`. Place the card below it, flip it above when there is no room, and clamp it to the `.pv-scroll` viewport. `max-height: 50vh; overflow: auto`. The card background uses `--surface-2` with a `--line-2` border, so it stands out from the paper in dark mode.
  - **Hover preview** (only `@media (hover: hover)`): after a 250 ms delay, the same card in compact mode (head plus up to 6 lines, no buttons) on `pointerover` of `.pv-ins`, `.pv-miss-in`, `.pv-fmt` or a whole-paragraph mark. The paragraph's eq text is not a hover target. It closes 150 ms after the pointer leaves both mark and card, so it can be reached (WCAG 1.4.13).
  - **Click / tap / Enter** pins the full card. A click outside or Esc unpins it.
  - **Event delegation** on `<article>`: `pointerover`, `click`, `focusin` read `data-pos`, so blocks need no callbacks.
  - The mark gets `aria-describedby="pv-card"` while the card is shown for it.
- **Accept:**
  - Hovering the first line of a long changed paragraph shows the card next to that line.
  - On a 390px iframe a tap pins the card, and "Show side by side" jumps.
  - Text in the card can be selected.

### P1-4 Document structure: heading levels, lists, page markers
- **Why:** Every heading looks the same, bullets look like body text, and PDF pages cannot be found.
- **Change:**
  - **Model:** `model.ts` RowM gains `type: string` and `level: number | null`, taken from `p.right ?? p.left` (the checked side drives this view). `types.ts:17-18` already has them. The workspace ignores the new fields.
  - **Headings:** level 0 is `h1.pv-title-h` (28px), level 1 `h2` (22), level 2 `h3` (18), level 3+ `h4` (16).
  - **Lists:** `list_item` becomes `p.pv-li` with a `•` pseudo-element, indented by `level`.
  - **Table cells:** consecutive `table_cell` rows render inside one `div.pv-cells` (a flex-wrap of small bordered boxes), so fragments read as a table, not loose lines.
  - **Page markers:** when `r.page` changes, insert a `div.pv-pagebreak` reading "Page N" (thin rule, `--ink-3`, `aria-hidden` none).
  - **Typography:** body 16px, line-height 1.7, paragraph gap 0.8em. `.pv-rtl { font-family: var(--font-ar); font-size: 17px; line-height: 1.85 }` (the rule is missing today).
- **Accept:**
  - `big` shows "Page N" rules, and the h1/h2 sizes differ.
  - Lists show bullets.
  - `ar` uses Plex Arabic.

### P1-5 Follow the list's filters and say what is shown
- **Change:**
  - Pass `filters`.
  - A difference whose chip is off renders as plain `r.R`: no mark, no bar, not in `nav`.
  - `only_left` rows whose chip is off are not drawn.
  - The header shows "Showing: Real issues, To check" (from `CHIP_LABEL`) when any chip is off.
  - It also shows the scope, "This page's part" or "Whole document", when `m.span` is set.
- **Accept:** turn off "False alarms" in the list, press P: no grey false-alarm marks, and j skips them.

### P1-6 Stop the freeze on big results
- **Why:** About 14k rows and 6.5k hidden tooltips are mounted at once.
- **Change:**
  - **Chunks:** group rows into chunks of 200 rows (or by `m.sections[].first`), each a `section.pv-chunk { content-visibility: auto; contain-intrinsic-size: auto 1200px }`. No virtual list, so browser Ctrl+F keeps working.
  - **Staged mounting:** mount the chunks up to and including the one holding `startPos` (plus one) first, then the rest in `startTransition` batches. Show "Loading the rest of the page…" until the last batch is in.
  - **Shared card:** the single shared card (P1-3) removes the per-row `<Tip>`.
  - **Memoising:** `Block` becomes `React.memo` on `(r, decision, isCur, tone)`.
  - **Stable callbacks:** callbacks are read through a ref (the `api.current` pattern, `Workspace.tsx:236-244`), and the mount effect runs once (`[]`).
- **Accept:** `variant=big`, select #3,000, press P: the first paint shows the mark in under 500 ms, and the main-thread long task stays under 200 ms after that (measured in the probe below).

### P1-7 The open button
- **Change:**
  - `Workspace.tsx:494`: `btn btn-sm` with a small page glyph, label "Page view", title "Read the checked side as one page (P)", moved into `.tb-right` before the ↑↓ buttons.
  - Add `p` to the key handler.
  - Add "P page view" to the sidebar shortcut strip.
- **Accept:** P opens the view; the button no longer looks like the "Differences only" toggle.

### P1-8 Small screens
- **Change:**
  - Under 700px: `.pv-top { flex-wrap: wrap }`, the title takes its own line, and the legend is shortened to the counts.
  - The pinned card becomes a bottom sheet: `position: fixed; inset: auto 0 0 0; max-height: 60vh`.
  - `@media (hover: none)`: hint text "Tap a mark to see the approved text".
- **Accept:** a 390px iframe has no horizontal scroll, and tap → sheet → buttons work.

---

## P2: nice to have
- **Sections menu** in `.pv-top`, built from `m.sections` with open counts from `counts.sec`. Choosing a section scrolls to `section.first`.
- **Minimap:** a thin right-edge strip with one tick per visible difference (`pos / rows.length`), coloured by tone. Clicking a tick scrolls there.
- **Moved order:** a "↕ Moved" tag on moved rows is already in the P1-3 card head. Option to order rows by `right.index` (`types.ts:16`), with only_left ghosts kept next to their approved neighbour.
- **Real table grid** with rows and columns. **Needs backend:** `doc_diff`/`site_diff` would have to put `table_index`, `row` and `col` on the pair sides, so it is out of scope for the frontend-only work.
- **Chip row inside the page view**, sharing state with the workspace, instead of the read-only "Showing:" line.

## Rejected / not worth it
- **Virtualised list (react-virtual):** it breaks browser Ctrl+F and in-page scroll restore. `content-visibility` chunks are enough.
- **Search box inside the page view:** browser find covers the checked text, and workspace search already narrows `nav` (P1-5).
- **Hand-written focus trap:** `inert` on the background does the same job.
- **floating-ui or another positioning library:** about 30 lines of rect maths cover it, and the project avoids new deps.
- **A separate "Hide false alarms" toggle:** following the list's filters (P1-5) covers it without a second control.
- **Real page breaks or paper per PDF page:** row page numbers are approximate. Thin "Page N" markers are honest.

---

## Work packages

**Step 0, by the lead, sequential, about 30 minutes.** Lay down the split and the contracts so the packages do not collide:
- `PageView.tsx` keeps the shell. `Block` moves to new `PageBlocks.tsx` and `Tip` to new `PageTip.tsx`.
- The CSS `pv-` block moves out of `results.css` into three files, each imported by its own TSX: `styles/pv-shell.css`, `styles/pv-marks.css` and `styles/pv-card.css`.
- The contracts:
  - `PageBlocks`: `({ m, rows, decisions, tones, cur }) => JSX`. Every mark carries `data-pos` and `class pv-mark`; no event props.
  - `PageTip`: `({ m, r, decision, anchor: DOMRect | null, mode: 'peek' | 'pinned', bounds: DOMRect, onDecide, onJump, onClose })`.
  - `lib/pageTone.ts`: `toneOf` (P1-1), used by both shell and blocks.
- Build must pass after the step-0 commit.

| Package | Owns (only these files) | Items |
|---|---|---|
| **A: Shell, navigation, triage, a11y, perf** | `PageView.tsx`, `Workspace.tsx`, `styles/pv-shell.css`, sidebar shortcut strip in `Sidebar.tsx` | P0-1 (selection state), P0-2, P0-3, P1-2, P1-5, P1-6, P1-7, P1-8 (top bar) |
| **B: Marks and structure** | `PageBlocks.tsx`, `lib/pageSegs.ts`, `lib/pageTone.ts`, `model.ts` (type/level only), `styles/pv-marks.css` | P0-4, P0-5, P0-6, P1-1 (tones, legend text helper `legendParts(counts, m)` exported from `pageTone.ts`), P1-4 |
| **C: Detail card** | `PageTip.tsx`, `styles/pv-card.css` | P0-7, P1-3, P1-8 (bottom sheet) |

- **A wires the pieces together.** It uses B's `toneOf`/`legendParts` and renders C's `PageTip` from delegated events, against the step-0 stubs.
- **Order of merging:** merge B and C first, then A, which resolves any final prop mismatch.
- **Shared file:** `model.ts` is touched only by B.

---

## Verification

**Build and lint** (from `content-qa-app/frontend`):

```bash
npm run build      # tsc -b && vite build
npm run lint       # oxlint
```

**Mock runs** (`npm run dev`, port 5180; quick compare in mock mode; headless Chromium at `/Applications/Chromium.app/Contents/MacOS/Chromium`):

1. **Screenshots**, `--screenshot --window-size=1440,1000`, of `?mock=1&variant=docs`, `variant=ar` and `variant=big` with the page view open (probe presses `p`), in light and dark theme. Check:
   - three tones and a legend whose counts match the sidebar chips;
   - "Page N" rules (`big`);
   - Arabic in Plex Arabic, with tip labels LTR (`ar`);
   - ghost missing paragraphs and inline `⁁ words`.
2. **`--dump-dom` probe on `variant=big`** (about 14.4k rows, about 6.5k differences, 177 pages), injected script:
   - **Opening:** select difference #3,000 (press `j` until `posText` shows it, or click the row), press `p`, `performance.now()` around it. Assert:
     - `document.activeElement` is inside `.pv-backdrop`;
     - `[data-pos=<sel>]` is in the viewport;
     - first paint is under 500 ms;
     - a `PerformanceObserver('longtask')` max under 200 ms after the first paint.
   - **Navigation and triage:**
     - `j` ×5: the counter goes +5 and the focused element is a `.pv-mark[tabindex="0"]`. Only one mark has `tabindex="0"`.
     - `f`: the mark gets `pv-fixed`, the toast exists, its Undo restores the mark.
     - `Escape` ×2: the first unpins, the second closes. Focus is on the "Page view" button, and `p` reopens at the same `scrollTop`.
   - **Background and clicks:**
     - `inert` is set on the workspace wrapper while open.
     - Tab ×3 never leaves `.pv-backdrop`.
     - Clicking the `.pv-card` text does not close the overlay.
3. **Filters:** turn off the "False alarms" chip, open the view: no `.pv-quiet[data-g=false_alarm]` marks, and `j` never lands on one.
4. **Phone:** load the app in a 390px-wide iframe (headless Chromium has a minimum window width). Check that `scrollWidth <= 390`, the top bar wraps, and a tap shows the bottom-sheet card with "Show side by side", which closes the view and selects the row.
5. **Hover:** with the pointer over the first line of a long changed paragraph, the card's top is within 24px of that line's rect and fully inside `.pv-scroll`. Moving the pointer onto the card keeps it open.

The spec was not saved to a file; the markdown above is the whole output.