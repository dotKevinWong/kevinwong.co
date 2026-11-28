# Task 16 — UP-5 (shell parts): nav landmark, skip link, current-page style

**Status:** DONE_WITH_CONCERNS (one visual quirk to look at in the browser, see Concerns)

## What was implemented

From `verify-ui-public.md` `### UP-5 — CORRECTED`, changes 1, 3 and 4 exactly. Change 2 (NowPlaying
`<footer>` → `<aside>`) is Task 17 and was not touched, so one `contentinfo` (NowPlaying's footer)
remains for now, as expected.

1. `components/Sidebar.tsx`: the nav list `<Stack>` → `<Stack as="nav" aria-label="Main">`.
3. `components/PageShell.tsx`: `SkipNavLink` added to the Chakra import; inserted as the first child of
   the outer `<Flex>`: `<SkipNavLink id="main" zIndex="skipNav">Skip to content</SkipNavLink>`;
   `id="main"` added to `<Box as="main" …>`. No `tabIndex` on `<main>`.
4. `components/NavButton.tsx`: after `px={…}`, added
   `_currentPage={{ bg: 'colorPalette.muted', fontWeight: 'semibold' }}` (single quotes to match the
   file's style). `aria-current="page"` was already there and is unchanged.

All "before" texts were found as quoted. `components/theme.ts` (Task 15) was not touched.

Checked in node_modules: Chakra 3.37 `SkipNavLink` treats its `id` prop as the **target** id
(`href={"#" + id}`, the `id` is not put on the anchor), so `id="main"` yields `<a href="#main">` and
only `<main>` carries `id="main"`. `zIndex.skipNav` = 1600 exists. No other `id="main"` in
components, pages or posts.

## Tests and checks

No test-first step: the brief has none, and these are markup/style changes in untested shell
components (AGENTS.md lists no tests for them); verification is the SSR check below plus the
orchestrator's browser checks.

- `npm run lint` — clean.
- `npx tsc --noEmit` — clean.
- `npm test` (unit + integration, local test DB present) — unit: 358 tests, 358 pass, 0 fail;
  integration: 215 tests, 215 pass, 0 fail. Matches the baseline (358 + 215).

Non-visual SSR check with `curl` against the running preview (http://localhost:3000):

- `/`, `/stats`, `/projects` each contain `<a href="#main" …>Skip to content</a>`,
  `<nav … aria-label="Main">`, exactly one `id="main"` on `<main id="main" …>`, and still the one
  `<footer class="chakra-container …">` (Task 17).
- `/stats`: the `aria-current="page"` link is `href="/stats"`, and the generated CSS has
  `.css-180133y[aria-current=page]{background:var(--chakra-colors-color-palette-muted);…;font-weight:var(--chakra-font-weights-semibold);}`.
- `/projects` also has the pre-existing `<nav aria-label="Dock">` from the desktop, so it has two
  navigation landmarks there (unchanged by this task; the "one navigation landmark" check applies
  to / and /stats).

## Files changed

- `components/Sidebar.tsx`
- `components/PageShell.tsx`
- `components/NavButton.tsx`
- `docs/audits/2026-11-27-raw/impl/task-16.md` (this report)

## Self-review

- Complete against changes 1, 3, 4; change 2 deliberately left for Task 17.
- Nothing extra: no tabIndex, no new tokens, only the props the block names.
- Existing patterns followed (Chakra `as` prop, style-prop conditions, file quote styles).

## Browser checks NOT run (orchestrator's)

From the brief Step 2 and the block's Check list:
1. `read_page` on / at 1440: `navigation "Main"` and `main` present (plus `contentinfo` from
   NowPlaying until Task 17; the block's "complementary … no contentinfo" check belongs to Task 17).
2. /stats at 1440 (sidebar), at 375 (drawer open), and with the sidebar collapsed (icon tile), in
   light and dark: "Statistics" has the gray.200 (light) / gray.800 (dark) background and semibold text.
3. Fresh load at 1440, Tab once: "Skip to content" appears top left, **above** the sidebar
   (z-index 1600). Enter: the next Tab lands on the first link inside `main`.
4. Brief Step 3 (Review Focus 3), /projects at 1440: click the desktop background, confirm
   `document.activeElement === document.body`; open, focus, minimize, restore and close a window with
   mouse and keyboard, unchanged. At 375: open and close an app (`?app=`), unchanged.

## Concerns

- **Hover on the current item.** Chakra's ghost hover rule
  (`:is(:hover,[data-hover]):not(:disabled,[data-disabled])`, specificity 0,3,0) beats the
  `[aria-current=page]` rule (0,2,0), so while the pointer is over the current item its background
  becomes `colorPalette.subtle` (gray.100 light), which the spec notes is invisible on the gray.100
  sidebar. The highlight therefore disappears while hovered (text stays semibold), then returns.
  This is what the block's exact change produces; I did not deviate. If it matters, a follow-up
  could add `_hover={{ bg: 'colorPalette.muted' }}` only for the current item — a decision for the
  orchestrator/Kevin, not in the spec.
- **Fragment navigation.** Enter on the skip link changes the URL to `…#main` (a plain anchor, not a
  NextLink). On /projects with `?app=` this appends a hash; worth confirming in check 4 that it does
  not interfere with the `?app=` shallow-push Back behaviour.
