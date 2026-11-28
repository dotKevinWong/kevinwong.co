# Website Audit Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the 45 verified fixes from the 2026-11-27 website audit (UI bugs and accessibility, security hardening, dead code, test speed), then the decision-gated ones Kevin approves.

**Architecture:** No new architecture. Each task implements one or more verified spec blocks: small, local edits with a test or an exact manual check. Work runs one phase at a time on branch `claude/website-audit-opus-8053fd`, one commit per task, with nothing pushed and nothing run against production.

**Tech Stack:** Next.js 16 (pages router), React 19, Chakra UI v3, plain ESM JS in `lib/` and `pages/api/`, `node --test` (`.mjs`), Postgres via `pg`.

**Spec:** [docs/audits/2026-11-27-website-audit.md](../../audits/2026-11-27-website-audit.md) and the four verified spec files it links, in `docs/audits/2026-11-27-raw/`:
`verify-security.md` (SEC-n), `verify-ui-public.md` (UP-n), `verify-ui-desktop-admin.md` (UD-n), `verify-code.md` (DC-n, RM-n).

**How to read a task.** Each task names its spec blocks by ID. A block is the `### <ID>` section of the verify file for that prefix. The block holds the exact edit (before and after), the test with its assertions, the run command, and the list of manual checks. This plan does not repeat them. The implementer reads the block in full and implements exactly that. This plan decides the order, the grouping, the model and the gates, and adds a few checks of its own (each marked "plan's addition"). Where the plan and a block disagree on the edit or on a check, the block is right. Where they disagree on order or scope, the plan is right. "Run the block's checks" means every item in the block's `Check`, `Run` or `Regression checks by hand` list, not a sample.

**The ledger** is `docs/audits/2026-11-27-raw/impl/ledger.md`: one line per finished task with its commit hash, the check results, and anything that could not be verified. Implementers write their own report to `docs/audits/2026-11-27-raw/impl/task-NN.md`.

## Global Constraints

- Work only in `/Users/Kevin/Git/kevinwong.co/.claude/worktrees/website-audit-opus-8053fd`, on branch `claude/website-audit-opus-8053fd`. Commit per task. Never push, never open a PR, never deploy.
- **Production is Kevin's.** Nothing runs against the production DB, Blob or Vercel. Never read `/Users/Kevin/Git/kevinwong.co/.env`. Steps P1 to P5 and any DDL are his.
- Every shell command starts with `export PATH=/Users/Kevin/.nvm/versions/node/v24.21.0/bin:$PATH` (the shell's default Node is too old).
- After every task: `npm test`, `npm run lint` and `npx tsc --noEmit` must be clean. Baseline is 347 passing tests; the count only goes up.
- Integration tests run only against the local Docker DB: `npm run db:test -- reset && npm run test:integration`. This needs the `kw-test-pg` container running (`docker start kw-test-pg`) and `TEST_DATABASE_URL` in the environment or `.env.test.local`. If either is missing, treat it as "Docker not available": do the task, mark it "integration not run" in the ledger and the final report, and never claim it verified. (`npm run db:test` with no argument only prints its usage and exits 1.)
- Never log tokens, secrets or raw errors: use `redact` and `describeError` from `lib/redact.js`.
- Keep the security headers in `next.config.js` and the admin gate order as they are. Tests assert them.
- Do not change behaviour beyond what a block's "Behaviour change" or "Rendered output changes" line states.
- Line numbers in the blocks are from commit 64bbfb9 and drift as tasks land. Find the edit by the quoted "before" text, not by the number.
- Desktop contracts (AGENTS.md "/projects desktop"): the `data-*` attributes, JS constants that mirror CSS, `.windowHidden` never `display:none`, two modes chosen by `useMediaQuery('(min-width: 64em)')`. `PageShell` renders both Sidebar and Navbar; no JS media queries for layout.
- `components/admin/` may import only `lib/admin/{format,messages,client,limits}.js`, `lib/fetcher.js` and import-free local files (`colors.ts`, `Card`, `types`).
- Chakra is v3. Use only the props and tokens the block names; they were checked against the installed version.
- Models (Kevin's global CLAUDE.md): Opus implements anything touching security, tokens, saving, concurrency, window-manager state, focus management or shared layout; Sonnet implements exactly specified routine edits; Sonnet reviews one task; Opus reviews a whole phase. A Sonnet implementer that fails review twice hands the task to Opus.
- Run one phase at a time and one implementer at a time. Tick each step's checkbox in this file as it finishes and commit the tick with the task, so a stopped run resumes from this file.

## Review Focus

1. **A real caller sends a query key or method the new guard rejects.** Expected: every request the site itself makes to `/api/toptracks` and `/api/bookshelf` still returns 200. Pinned in Task 4, Step 1.
2. **Kevin's runbooks read the cron response body.** The README's dry-run step reads `"blob":"ok"` and `"resize":"ok (sharp …)"`, and TODO.md reads `code=100`. Expected: redaction leaves those intact. Pinned in Task 5, Step 1.
3. **A sidebar change breaks the /projects desktop.** NowPlaying, the shell and `components/hooks.ts` are shared with the desktop's Spotify app and its `document.body` focus checks. Expected: /projects works in both modes after every shell or NowPlaying task. Pinned in Task 16, Step 3 and Task 17, Step 4.
4. **A UI fix that is right at one width or theme is wrong at another.** Expected: each visual fix holds at 375, 768, 1024 (exactly 64em) and 1440 px, in light and dark. Pinned in the last manual step of every Phase 4 and 5 task.
5. **Keyboard focus with reduced motion on.** Window phases are driven by animation events, and the focus fix must not depend on them. Expected: with `prefers-reduced-motion: reduce`, a window opened from the keyboard still receives focus, and a Dock click on a minimized app restores its one window. Pinned in Task 22, Step 5 and Task 23, Step 4.

---

## Phase 0: Setup

### Task 0: Fresh install and baseline (orchestrator, no subagent)

- [x] **Step 1: Commit the audit documents** if they are still uncommitted: `git add docs/audits/2026-11-27-website-audit.md docs/audits/2026-11-27-raw docs/superpowers/plans/2026-11-27-website-audit-fixes.md docs/superpowers/plans/2026-11-27-website-audit-fixes-start-prompt.md && git commit -m "Add the 2026-11-27 website audit and its fix plan"`. Expected afterwards: `git status --short` is empty.
- [x] **Step 2: Stop any dev server, then run `npm ci`** in the background (it takes over two minutes). Expected afterwards: `node -p "require('./node_modules/next/package.json').version"` prints `16.4.6` or later, and `git status --short` is still empty.
- [x] **Step 3: Baseline.** `npm run lint && npx tsc --noEmit && npm test`. Expected: lint and tsc silent, `ℹ pass 347`, `ℹ fail 0`. If anything fails on a clean tree, stop and report; do not start Phase 1.
- [x] **Step 4: Check the integration suite.** `docker start kw-test-pg`, then `npm run db:test -- reset && npm run test:integration`. Record in the ledger whether it ran and its pass count. If Docker is not available, note it and carry on.
- [x] **Step 5: Start the preview** (`dev` in `.claude/launch.json`) and confirm `/`, `/stats`, `/projects` load.

---

## Phase 1: Tooling and safety net

### Task 1: Run unit tests in parallel (RM-1)

**Spec:** `verify-code.md` RM-1. **Model:** Sonnet. **Files:** Modify `package.json` (`scripts.test`, add `scripts.test:unit`), `AGENTS.md` (the `npm test` row of the commands table).

**Interfaces:** Produces `npm run test:unit`. New unit test files must sit directly in `tests/` or `tests/admin/` to be picked up; every later task relies on this.

- [x] **Step 1:** Make the `package.json` and `AGENTS.md` edits exactly as the block gives them.
- [x] **Step 2:** `npm run test:unit`. Expected: `ℹ pass 343`, `ℹ fail 0`.
- [x] **Step 3:** `time npm test`. Expected: two summaries, 343 then 4 passing, 0 failing. Record the wall time in the commit message.
- [x] **Step 4:** Commit: `Run unit test files in parallel; keep integration files serial`.

### Task 2: Unit-test the snapshots cursor parser (RM-9)

**Spec:** `verify-code.md` RM-9. **Model:** Opus (parses untrusted input on a public route). **Files:** Modify `lib/snapshots.js`, `pages/api/snapshots/index.js`, `tests/snapshots.test.mjs`.

- [x] **Step 1:** Add the block's four tests to `tests/snapshots.test.mjs` (`encodeCursor`, the `decodeCursor` round trip, `decodeCursor` returning null for junk, and `clampInt`), importing `clampInt`, `decodeCursor` and `encodeCursor` from `lib/snapshots.js`. Run `node --test tests/snapshots.test.mjs`. Expected: the whole file FAILS (a missing named import).
- [x] **Step 2:** Move both functions byte for byte into `lib/snapshots.js` and import them in the route, as the block specifies. Also drop `export` from `UUID_REGEX` in `lib/snapshots.js` (no importer is left).
- [x] **Step 3:** `node --test tests/snapshots.test.mjs` passes. Integration suite (if available): the `snapshots-route` file is unchanged and green.
- [x] **Step 4:** Full checks, then commit: `Move the snapshots cursor helpers into lib/snapshots.js and unit-test them`.

**Phase 1 review:** one Sonnet reviewer per task. No separate phase review (two small tasks).

---

## Phase 2: Security

Order matters: Tasks 3 and 4 both edit `pages/api/toptracks.js` and `pages/api/bookshelf.js`; Task 3 also edits the snapshots route that Task 2 changed.

### Task 3: One way to log errors (SEC-6)

**Spec:** `verify-security.md` SEC-6. It covers RM-10's route, sync and Spotify sites; RM-10's six script and `lib/macos.ts` sites go to TODO.md in Task 38. **Model:** Opus (the block says Sonnet; it edits lines in the token and sync paths, so Kevin's table puts it on Opus). **Files:** Modify `pages/api/snapshots/index.js`, `pages/api/bookshelf.js`, `pages/api/toptracks.js`, `lib/instagram-sync.js`, `lib/spotify.js`, `lib/redact.js` (comment). Test: modify `tests/spotify.test.mjs`, create `tests/public-api-logging.test.mjs`.

- [x] **Step 1:** Write `tests/public-api-logging.test.mjs` with the block's two tests. Every fake request carries `method: "GET"` and `query: {}` (plan's addition: Task 4's guard reads both). Change the two expected strings in `tests/spotify.test.mjs` (tests "(g4)" and "(g5)"). Run both files. Expected: the new tests and the two edited ones FAIL.
- [x] **Step 2:** Make the block's edits in the six source files. Leave `summary.errors.push({ id, error: error.message })` in `lib/instagram-sync.js` untouched (integration tests pin it).
- [x] **Step 3:** `node --test tests/spotify.test.mjs tests/public-api-logging.test.mjs` passes. Full checks. Integration suite if available.
- [x] **Step 4:** Commit: `Log errors through describeError in the public routes, Spotify and the sync`.

### Task 4: Method and query guard for the cached routes (SEC-2, with SEC-8's timeout)

**Spec:** `verify-security.md` SEC-2 and the "Do now" line of SEC-8. **Model:** Opus. **Files:** Create `lib/api-guard.js`, `tests/api-guard.test.mjs`. Modify `pages/api/toptracks.js`, `pages/api/bookshelf.js`.

**Interfaces:** Produces `rejectUncacheable(req, res, { allowedQuery = [] } = {}): boolean` in `lib/api-guard.js` (no imports). Returns `true` after sending 405 or 400.

- [x] **Step 1 (Review Focus 1, plan's addition):** `git grep -n -E "api/(toptracks|bookshelf)" -- components pages lib`. Expected callers: `components/TopTracks.tsx` (`useSWR("/api/toptracks", fetcher)`) and `components/pages/Bookshelf.tsx` (`"/api/bookshelf?limit=all"`); the hit in `pages/api/bookshelf.js` is a log prefix. If any other caller sends another key or method, stop and report before writing code.
- [x] **Step 2:** Write `tests/api-guard.test.mjs` with the block's three tests. Run it. Expected: FAIL (module missing).
- [x] **Step 3:** Create `lib/api-guard.js` with the block's function, and wire it into both routes with the block's `limit` check and `timeout: 10_000`. Do not touch `/api/nowplaying` or `/api/snapshots`.
- [x] **Step 4:** `node --test tests/api-guard.test.mjs tests/public-api-logging.test.mjs` passes (the second is Task 3's file: plan's addition). Restart the preview and run the block's three `curl` checks (400, 405, 200). Load `/bookshelf` and `/stats` in the browser: the data or the usual no-env state shows, with no 400 in the network list.
- [x] **Step 5:** Full checks, then commit: `Refuse non-GET methods and unknown query keys on the cached API routes`.

### Task 5: Redact the cron route's response body (SEC-1)

**Spec:** `verify-security.md` SEC-1. **Model:** Opus. **Review:** two independent reviewers (one Opus). **Files:** Modify `pages/api/cron/sync-instagram.js`, `tests/integration/cron-sync-instagram.test.mjs`, `tests/redact.test.mjs` (plan's addition).

- [x] **Step 1 (Review Focus 2, plan's addition: an extra pin beyond the block, keep it):** Add a unit test to `tests/redact.test.mjs`, "redact leaves a dry-run summary readable": build a summary object from the README's dry-run example (the `"blob":"ok"` and `"resize":"ok (sharp …)"` fields) plus an error string containing `code=100`; assert `redact(summary)` deep-equals `summary`. Run it. Expected: PASS today (it pins what the fix relies on).
- [x] **Step 2:** Change the integration test's expected `detail` and comments as the block says, and add its `assert.ok(!JSON.stringify(res.body).includes("IGQVJsecretvalue123"))`. Run the integration suite. Expected: the cron file FAILS.
- [x] **Step 3:** Make the block's three edits in the route (import `redact`; redact the 200 body; redact both `detail` values).
- [x] **Step 4:** Integration suite green (cron file 2 of 2). Full checks. If Docker is not available, the cron file skips and proves nothing: mark the task "integration not run" and put "Kevin: run `npm run db:test -- reset && npm run test:integration`" in the final report.
- [x] **Step 5:** Commit: `Redact the cron route's response body like its log line`.

### Task 6: Close the unused image optimizer (SEC-3)

**Spec:** `verify-security.md` SEC-3. **Model:** Sonnet. **Files:** Modify `next.config.js`, `tests/next-config.test.mjs`.

- [x] **Step 1:** Add the block's test "image optimisation is off". `node --test tests/next-config.test.mjs`. Expected: 3 pass, 1 FAIL.
- [x] **Step 2:** Add `images: { unoptimized: true }` with the block's comment. Test file: 4 of 4.
- [x] **Step 3:** Restart the preview. The block's `curl` to `/_next/image` returns 404; `/`, `/projects`, `/stats`, `/snapshots` still show their images.
- [x] **Step 4:** Full checks, then commit: `Turn off the unused /_next/image optimizer`.

### Task 7: Bound what the sync trusts from Instagram (SEC-4, do-now parts)

**Spec:** `verify-security.md` SEC-4 ("Change" and "Test first" only; the "Deferred" paragraph is out of scope). **Model:** Opus. **Review:** two independent reviewers (one Opus): this is the token and import path. **Files:** Modify `lib/instagram.js`. Test: modify `tests/instagram-sync-select.test.mjs`, create `tests/instagram-fetch.test.mjs`.

- [x] **Step 1:** Add the block's two tests. Run both files. Expected: the two new tests FAIL, the existing 7 pass.
- [x] **Step 2:** Add the `paging.next` origin check in `fetchRecentMedia` and anchor the regex in `shortcodeFromPermalink`, exactly as given. The capture group must not change.
- [x] **Step 3:** Both files pass. Full checks. Integration suite if available (the sync suites must stay green).
- [x] **Step 4:** Commit: `Stop pagination that leaves graph.instagram.com and anchor the permalink check`.

**Phase 2 review (Opus):** read the whole phase diff against the five SEC blocks. Confirm no response body, status or header changed beyond the blocks' "Behaviour change" lines, and that no log line prints an Error object or a token.

---

## Phase 3: Dead code and types

### Task 8: Delete the unreferenced public files (DC-1)

**Spec:** `verify-code.md` DC-1. **Model:** Sonnet. **Files:** Delete `public/finder.png`, `public/spotify.png`, `public/terminal.png`, `public/cahillclub_folder.png`, `public/dragonbot_folder.png`, `public/gray_folder.png`, `public/yellow_folder.png`, `public/vercel.svg`, `public/emojis/books.png`. Modify `TODO.md`.

- [x] **Step 1:** `git grep -n -E "finder\.png|spotify\.png|terminal\.png|_folder\.png|vercel\.svg|books\.png"`. Expected: hits only in `TODO.md` (the "Delete unreferenced files in `public/`" bullet) and in `docs/audits/`. Any other hit: stop and report.
- [x] **Step 2:** `git rm` the 9 files. Delete that TODO.md bullet; keep the "Shrink oversized images" bullet. Do **not** delete `public/kw.jpg` (D14).
- [x] **Step 3:** Preview: `/projects` (Dock icons, folders) and `/projects/dragonbot` (feature emojis) render as before. Full checks.
- [x] **Step 4:** Commit: `Delete nine unreferenced files from public/`.

### Task 9: Un-export what only its own file uses (DC-2)

**Spec:** `verify-code.md` DC-2. **Model:** Sonnet. **Files:** Modify `lib/snapshots.js` (`normalizeMedia`), `lib/blob-store.js` (`folderFor`), `scripts/test-db.mjs` (`FIXTURE`, `TEST_ENV_FILE`, `dumpSchema`), `components/admin/api.ts` (`postJson`), `tests/helpers/db.mjs` (`OTHER_PROJECT_PORTS`).

- [x] **Step 1:** For each symbol, `git grep -n "<symbol>"` and confirm no import from another file, tests included. (`lib/admin/client.js` has its own `postJson`, which tests import; that is not an importer of `api.ts`.)
- [x] **Step 2:** Remove the `export` keyword on each. Full checks: tsc catches a missed TSX importer, `npm run test:unit` catches a missed `.mjs` importer.
- [x] **Step 3:** Commit: `Drop seven exports nothing imports`.

### Task 10: Remove PhotoPost's constant props (DC-3 + DC-13)

**Spec:** `verify-code.md` "DC-3 + DC-13 (+ RM-15)", the DC-3 and DC-13 parts only. Keep the "seen" set and `mediaByPosition` (RM-15 is D12, default no). **Model:** Sonnet. **Files:** Modify `components/PhotoPost.tsx`, `components/pages/Snapshots.tsx`.

- [x] **Step 1:** Make the block's edits. Then run the block's grep, `git grep -n "sourceName\|props.mediaCount"`, and compare with the result the block states. `npx tsc --noEmit` clean.
- [x] **Step 2:** `/snapshots` cannot load data locally. Confirm the page renders its error state as before, and read the diff to confirm the rendered JSX is identical apart from the two removed props.
- [x] **Step 3:** Full checks, then commit: `Remove PhotoPost's sourceName and mediaCount props`.

### Task 11: Make the client-safe lib JSDoc true (RM-5)

**Spec:** `verify-code.md` RM-5 (the corrected fix). **Model:** Sonnet. **Files:** Modify `lib/admin/format.js`, `lib/admin/messages.js`, `lib/admin/client.js`, `lib/admin/limits.js`, `lib/site.js`, `lib/fetcher.js`, `AGENTS.md` (the stack paragraph, rewritten as the block gives it).

- [ ] **Step 1:** Run `npx tsc --ignoreConfig --noEmit --checkJs --allowJs --strict --skipLibCheck --target esnext --module esnext --moduleResolution bundler --lib esnext,dom,dom.iterable lib/admin/format.js lib/admin/messages.js lib/admin/client.js lib/admin/limits.js lib/site.js lib/fetcher.js`. Expected: 17 errors.
- [ ] **Step 2:** Apply the block's edits. No runtime change: the only non-comment line that changes is the `new Error(...)` line in `lib/fetcher.js`, which gains a JSDoc cast (the emitted JS is identical).
- [ ] **Step 3:** The Step 1 command reports 0 errors, and the project `npx tsc --noEmit` is clean. Full checks.
- [ ] **Step 4:** Commit: `Fix the JSDoc types of the client-safe lib files`.

### Task 12: Small stale-text fixes (DC-6, DC-8, DC-11)

**Spec:** `verify-code.md` DC-6, DC-8, DC-11. **Model:** Sonnet. **Files:** Modify `TODO.md`, `docs/audits/2026-11-05-codebase-audit.md`, `lib/instagram.js` (one comment).

- [ ] **Step 1:** Apply the three blocks' corrected text. Full checks.
- [ ] **Step 2:** Commit: `Correct stale notes in TODO.md, the 2026-11-05 audit and one comment`.

**Phase 3 review:** one Sonnet reviewer per task; no phase review.

---

## Phase 4: Public UI

None of these files has unit tests. Every task's last manual step is "run the block's checks" at 375, 768, 1024 and 1440 px, light and dark (Review Focus 4). Keep the Browser pane visible, or take a small screenshot to force a frame before measuring: a hidden pane pauses rendering. The orchestrator does the browser checks itself and records the results in the ledger.

### Task 13: /stats cards fit a phone (UP-1)

**Spec:** `verify-ui-public.md` UP-1. **Model:** Sonnet. **Files:** Modify `components/GitHubStats.tsx`, `components/TopTracks.tsx`.

- [ ] **Step 1:** Before, at 375 px on `/stats`: `main section`'s `scrollWidth` is larger than 375 (398 at audit time) and the GitHub card's `getBoundingClientRect()` shows a negative `x` and width 420.
- [ ] **Step 2:** Apply the block's edits: `w="full"` on the `Card` in both files, and the four `<Image>`s as the block gives them (`w="full" h="auto"` with `htmlWidth` and `htmlHeight`). Do not change `VStack align`.
- [ ] **Step 3:** Run the block's checks: no horizontal scroll at 375 px; the block's values at 768, 1024 and 1440 px; both themes.
- [ ] **Step 4:** Full checks, then commit: `Fit the /stats cards to narrow screens`.

### Task 14: A reachable, named mobile drawer (UP-2, UP-18 part 2)

**Spec:** `verify-ui-public.md` UP-2 and UP-18 (the Navbar part only; part 1 was dropped). **Model:** Sonnet. **Files:** Modify `components/Navbar.tsx`.

- [ ] **Step 1:** Apply `zIndex="1"` on the CloseButton (not a reorder) and `aria-label="Site menu"` on `Drawer.Content`.
- [ ] **Step 2:** Run both blocks' checks at 375 px: the ✕ is visible; the block's `document.elementFromPoint(...)` expression finds the Close button; tapping it closes the drawer; opening with the keyboard (Tab to "Open Menu", Enter) shows the focus ring on ✕; `read_page` shows `dialog "Site menu"`. Both themes.
- [ ] **Step 3:** Full checks, then commit: `Make the mobile drawer's Close button reachable and name the dialog`.

### Task 15: A visible focus ring in light mode (UP-12)

**Spec:** `verify-ui-public.md` "Shared values" (the `components/theme.ts` listing) and UP-12. **Model:** Sonnet. **Files:** Create `components/theme.ts`. Modify `components/ui/provider.tsx`.

- [ ] **Step 1:** Create `components/theme.ts` with the listed content and pass `system` to the provider as the block shows.
- [ ] **Step 2:** Run the block's checks: in light mode a focused sidebar button's ring is gray.500 (`#71717a`); dark mode is unchanged (gray.400); a blue-palette control's ring is unchanged; `/`, `/projects` and `/stats` look the same otherwise.
- [ ] **Step 3:** Full checks, then commit: `Raise the light-mode focus ring to 3:1`.

### Task 16: Landmarks, skip link and current page (UP-5, shell parts)

**Spec:** `verify-ui-public.md` UP-5, all parts except the NowPlaying `<footer>` (that is Task 17, so one `contentinfo` landmark remains until then). **Model:** Opus (shared shell). **Files:** Modify `components/Sidebar.tsx`, `components/PageShell.tsx`, `components/NavButton.tsx`.

- [ ] **Step 1:** Apply the block's edits. `aria-current="page"` already exists; the fix adds the `_currentPage` style, not the attribute. Do not add `tabIndex` to `<main>` (the block explains why).
- [ ] **Step 2:** Run the block's checks: one `navigation` landmark and one `main`; the skip link is the first Tab stop and is visible when focused (above the sidebar); after Enter on it, the next Tab lands on the first link inside `main`; on `/stats` the Statistics button has the gray.200 (light) or gray.800 (dark) background and semibold text in the sidebar (1440 px), the drawer (375 px) and the collapsed sidebar (the icon tile).
- [ ] **Step 3 (Review Focus 3):** `/projects` at 1440 px: click the desktop background and confirm `document.activeElement === document.body`; open, focus, minimize, restore and close a window with the mouse and the keyboard, unchanged. At 375 px: open and close an app, unchanged.
- [ ] **Step 4:** Full checks, then commit: `Add a nav landmark, a skip link and a current-page style`.

### Task 17: NowPlaying contrast, semantics and motion (UP-4, UP-5 part 2, UP-9, UP-18 part 3)

**Spec:** `verify-ui-public.md` UP-4, UP-5 (the NowPlaying part), UP-9, UP-18 (part 3). One task because all four edit `components/NowPlaying.tsx`. **Model:** Opus (shares `useNowPlaying` with the desktop). **Files:** Modify `components/NowPlaying.tsx`, `components/TopTracks.tsx` (UP-4's second site, the "unavailable" text).

- [ ] **Step 1:** Apply the four blocks' edits.
- [ ] **Step 2:** Run UP-4's and UP-5's checks: "Not Playing" computes `rgb(82, 82, 91)` in light mode and is unchanged in dark (`rgb(161, 161, 170)`); `/stats` locally shows "Top tracks are unavailable" in the same `fg.muted` colour; `read_page` shows `complementary "Now playing on Spotify"` and no `contentinfo`.
- [ ] **Step 3:** Run UP-9's and UP-18's checks with a stubbed `/api/nowplaying` response (a playing track with a title of 40 or more characters, stubbed in the browser, no file change): under reduced motion the marquee's `animationName` is `none`; on hover its `animationPlayState` is `paused`; in dark mode the progress track is the `bg.emphasized` colour.
- [ ] **Step 4 (Review Focus 3):** `/projects`: the Spotify window still shows its state and updates; the sidebar and the window still share one `/api/nowplaying` request per poll (network list).
- [ ] **Step 5:** Full checks, then commit: `Fix NowPlaying's contrast, landmark role and reduced-motion marquee`.

### Task 18: Link colour and names on Home and the blog (UP-3, UP-16)

**Spec:** `verify-ui-public.md` UP-3 and UP-16. **Model:** Sonnet. **Files:** Modify `components/pages/Home.tsx`, `pages/blog/[id].tsx`, `components/Emoji.tsx`, `components/pages/Blog.tsx`.

- [ ] **Step 1:** Apply both blocks' edits. UP-3: Home's six links get `color="fg.info"`, and the MDX link in `pages/blog/[id].tsx` gets `color="fg.info" variant="underline"` (unconditional). Only if D2 is yes, also add `variant="underline"` to the six Home links. UP-16: the `Emoji` alt, the Back link's label, the avatar and the blog card's second link, as given.
- [ ] **Step 2:** Run both blocks' checks: Home links compute `fg.info` (blue.600 light, blue.300 dark); on `/blog/homebridge` the body links are underlined in both themes; the Back link's accessible name has no emoji text; each blog card exposes one link to assistive tech.
- [ ] **Step 3:** Full checks, then commit: `Give Home and blog links a passing colour and clean names`.

### Task 19: /contact links and buttons (UP-6, UP-13)

**Spec:** `verify-ui-public.md` UP-6 and UP-13. One commit: same file. **Model:** Sonnet. **Files:** Modify `components/pages/Contact.tsx`.

- [ ] **Step 1:** Apply UP-6. Apply UP-13 with D3's answers. Colour: if yes, `colorPalette="gray"` on the GitHub button as the block gives it; if no, leave the colour alone, write no workaround (a `bg` override fails on hover), and record "UP-13 colour: 3.30:1, open" in the ledger and TODO.md. Alignment: left-align only if yes.
- [ ] **Step 2:** Run both blocks' checks: the email link and the three OS links compute `fg.info` (`rgb(37, 99, 235)` light, `rgb(163, 207, 255)` dark); the inline keyserver link is `fg.info` and underlined; the GitHub button's contrast and hover state are as the block states; the fingerprint text is unchanged.
- [ ] **Step 3:** Full checks, then commit: `Make /contact's links visible and its buttons pass contrast`.

### Task 20: /snapshots error state and carousel dots (UP-11, UP-10)

**Spec:** `verify-ui-public.md` UP-11 and UP-10. **After Task 10.** **Model:** Sonnet. **Files:** Modify `components/pages/Snapshots.tsx`, `components/PhotoPost.tsx`.

- [ ] **Step 1:** Apply UP-11 and run its checks. Locally `/snapshots` is in its error state: the text uses `red.fg`, the copy is the block's, and "Try again" refetches (one new request in the network list).
- [ ] **Step 2:** Apply UP-10. Keep `isSeen` and the dot's `opacity` line (D12 defaults to no). It cannot be seen locally (no data): a second reviewer reads the diff against the block, and "check the carousel dots and alt text on production after deploy" goes in the final report.
- [ ] **Step 3:** Full checks, then commit: `Improve the /snapshots error state and the carousel's dots and alt text`.

### Task 21: An honest 404 (UP-17)

**Spec:** `verify-ui-public.md` UP-17. **Model:** Sonnet. **Files:** Modify `pages/404.tsx`, `components/Meta.tsx` (doc comment).

- [ ] **Step 1:** Apply the block's edits. Also change the page's `<Heading>` to `<Heading as="h1">` (the block's note for when UP-8 is deferred).
- [ ] **Step 2:** `curl -s localhost:3000/nope | grep -o -E 'rel="canonical"|property="og:url"' | wc -l` prints 0. `curl -s localhost:3000/nope | grep -o 'name="robots"' | wc -l` prints 1. `curl -s localhost:3000/ | grep -o 'rel="canonical"' | wc -l` prints 1. "Go home" navigates to `/` at 375 and 1440 px.
- [ ] **Step 3:** Full checks, then commit: `Mark the 404 page noindex, drop its canonical and add a way home`.

**Phase 4 review (Opus):** read the whole phase diff against the UP blocks, then walk `/`, `/stats`, `/blog`, a post, `/bookshelf`, `/snapshots`, `/contact`, a 404 and `/projects` at 375 and 1440 px in both themes. Check the console for hydration warnings.

---

## Phase 5: /projects desktop and admin UI

The desktop has no automated tests apart from what Task 22 adds. Every task ends with the block's "Regression checks by hand" in full: they name the viewports (1280×800, 1024×768, 375 px), the themes and the reduced-motion cases.

### Task 22: Window-manager tests, resize limit, activate-while-minimizing (UD-2, UD-3, UD-16)

**Spec:** `verify-ui-desktop-admin.md`: the section "Can `windowManager.ts` be unit-tested from `.mjs` as it is?", then UD-2, UD-3 and UD-16. One session: all three edit `components/desktop/windowManager.ts`. **Model:** Opus. **Files:** Modify `tests/helpers/resolve-extensionless.mjs`, `components/desktop/windowManager.ts`, `components/desktop/Window.tsx`, `components/desktop/Desktop.tsx`, `components/desktop/Desktop.module.css` (comment), `AGENTS.md` (mirror list). Create `tests/desktop-window-manager.test.mjs`.

**Interfaces:** Produces, in `windowManager.ts`: `resizeFrame(dir: ResizeDir, s: Frame, dx: number, dy: number, bounds: Bounds, minSize: { w: number; h: number }): Frame`, the `ResizeDir` type, `isRestorable(w: Win): boolean`, and `pickWindowToActivate` with the signature the UD-3 block gives. Task 23 then edits the same `activate` and `openProject` bodies in `Desktop.tsx`; it does not call `pickWindowToActivate` itself.

- [ ] **Step 1:** Extend the resolver hook to retry `.ts` after `.js`, as the section shows. Create the test file: import `./helpers/resolve-extensionless.mjs` first, then `await import(".../windowManager.ts")` (dynamic, or the hook is not yet registered). Add one smoke test (open, minimize, restore). `node --test tests/desktop-window-manager.test.mjs` passes; `npm run test:unit` still passes everything else.
- [ ] **Step 2:** Add the UD-2 and UD-3 blocks' tests. Run. Expected: FAIL (`resizeFrame`, `isRestorable`, `pickWindowToActivate` not exported).
- [ ] **Step 3:** UD-2: move the resize maths into `resizeFrame` verbatim, changing only the west branch as given; `Window.tsx` calls it and keeps `RESIZE_DIRS`. UD-3: add `isRestorable` and `pickWindowToActivate` after `isVisible`; `activate` calls `pickWindowToActivate` and acts on its result as the block gives; in `openProject`, `existing.minimized` becomes `isRestorable(existing)`. UD-16: the three comment and doc edits.
- [ ] **Step 4:** Tests pass. Full checks.
- [ ] **Step 5 (Review Focus 5):** Run UD-2's and UD-3's regression checks by hand in full (they include the west edge stopping at x = 0, shrinking to each app's minimum, the nw and sw corners, a window half off the left edge, 1024×768 as well as 1280×800, a Dock click during a minimize, re-opening a folder whose window is minimizing, two minimized windows, and no thumbnail left in the Dock). With reduced motion a window never has a `minimizing` phase, so there run only the regression check: a Dock click on a minimized app restores its one window.
- [ ] **Step 6:** Commit: `Unit-test the window manager; bound west resize; restore a minimizing window`.

### Task 23: Focus follows a window opened from the keyboard (UD-1, UD-11)

**Spec:** `verify-ui-desktop-admin.md` UD-1 (the corrected fix: an explicit focus request, not the opening phase) and UD-11. **After Task 22.** **Model:** Opus. **Files:** Modify `components/desktop/Desktop.tsx`, `components/desktop/hooks.ts`, `components/desktop/Notice.tsx`, `components/desktop/Desktop.module.css`.

- [ ] **Step 1:** Apply UD-1 as the block gives it: `requestFocus()` in every `activate` branch and in the windowed branches of `openProject`, never in `Window`'s own dispatches; `useKeyWindowFocus(wm, rootRef, focusRequest)`. Tip text: D7's wording if yes, else unchanged.
- [ ] **Step 2:** Apply UD-11 (live region always mounted, `.srOnly`, `role="status"` removed from `Notice`).
- [ ] **Step 3:** Run UD-1's and UD-11's regression checks by hand in full (they include: Return on a folder and on a Dock button puts focus inside the window; the next Tab reaches the window's Close button; Enter on an already-open app's Dock button moves focus back into its window; a mouse click shows no focus ring; restoring from a Dock thumbnail focuses the window; closing the last window sends focus to the desktop; crossing 64em with a window focused throws nothing; the tip still shows, dismisses and hides after 15 s).
- [ ] **Step 4 (Review Focus 5):** Repeat the keyboard-open cases with reduced motion. At 375 px: `?app=` opens and Back closes, unchanged.
- [ ] **Step 5:** Full checks, then commit: `Move focus into a window opened from the keyboard; fix the tip's live region`.

### Task 24: Keep window sizes across a small-screen visit (UD-5)

**Spec:** `verify-ui-desktop-admin.md` UD-5 (the corrected fix). **Model:** Opus. **Files:** Modify `components/desktop/Desktop.tsx`. Optional, per the block: one characterization test in `tests/desktop-window-manager.test.mjs`.

- [ ] **Step 1:** Reproduce first: open a window at 1280 px, resize the viewport to 375 px and back; the window is smaller than its minimum.
- [ ] **Step 2:** Apply the block's edit. Run its regression checks in full (they include 1280 to 375 and back, a tablet rotate 1024×768 to 768×1024 and back, a zoomed window, a window minimized during the visit, a genuine desktop narrowing from 1440 to 1050 px that still pulls windows into view, both themes and reduced motion).
- [ ] **Step 3:** Full checks, then commit: `Don't shrink windows while the desktop is in small-screen mode`.

### Task 25: Three small desktop fixes (UD-6, UD-7, UD-4)

**Spec:** `verify-ui-desktop-admin.md` UD-6, UD-7, UD-4 (hit areas only). **Model:** Sonnet. **Files:** Modify `components/desktop/hooks.ts`, `components/desktop/Dock.tsx`, `components/desktop/Desktop.module.css`. Three commits, one per block; full checks after each.

- [ ] **Step 1 (UD-6):** Apply and run the block's checks (open an app at 375 px so `?app=` appears, widen to 1280 px: `?app=` is gone and Back leaves the page). Commit: `Clear ?app= when the desktop leaves small-screen mode`.
- [ ] **Step 2 (UD-7):** Apply and run the block's checks (a minimized window's Dock button has its own accessible name saying it is minimized; the Dock preview still renders). Commit: `Name minimized windows in the Dock`.
- [ ] **Step 3 (UD-4):** Apply the CSS and run the block's checks: at 1280 px with a mouse the lights look identical and `getComputedStyle(document.querySelector('[aria-label^="Close"]').parentElement).gap` is still `8px`; inactive windows are still grey; a narrow Finder's lights do not overlap Back. The block's touch check (a touch-emulating browser at 1180×820) cannot be run in the preview pane: record it as "not verified, check on a tablet" in the ledger. Commit: `Enlarge the traffic lights' hit areas for touch`.

### Task 26: Admin panel fixes (UD-12, UD-14, UD-15 Close button)

**Spec:** `verify-ui-desktop-admin.md` UD-12, UD-14 and the "Do now" line of UD-15. /admin is a 404 locally, so this is verified by typecheck, lint, the admin unit tests and a careful diff read. **Model:** Sonnet. **Review:** one Opus reviewer (it cannot be seen locally). **Files:** Create `components/admin/colors.ts` (no imports). Modify `components/admin/AdminPage.tsx`, `components/admin/SpotifyCard.tsx`, `components/admin/InstagramCard.tsx`, `components/admin/RunsTable.tsx`.

- [ ] **Step 1:** Apply the three blocks: `ERROR_TEXT` (`red.700` light, `red.500` dark) at the four `color="red.500"` call sites; the long-error edits in `RunsTable.tsx` and `InstagramCard.tsx`; `<CloseButton size="sm" disabled={busy === "import"} />`.
- [ ] **Step 2 (plan's addition):** `git grep -n -E "from [\"']\.\./\.\./(lib|pages)" components/admin | grep -v -E "lib/admin/(format|messages|client|limits)|lib/fetcher"`. Expected: no output (the client/server split holds).
- [ ] **Step 3:** Full checks. Add to the final report: "check /admin on production after deploy: error text colour in light mode, a long run error on a phone, Close disabled during an import".
- [ ] **Step 4:** Commit: `Fix admin error contrast, long run errors on phones, and Close during an import`.

**Phase 5 review (Opus):** read the whole phase diff against the UD blocks and AGENTS.md's desktop contracts, then exercise `/projects` end to end at 1280 px and 375 px, light and dark, with and without reduced motion.

---

## Phase 6: Decision-gated work

Do only the rows whose gate Kevin has answered yes (or whose production step he has done). Each row is one task with the same shape as above: read the block, test first where the block has a test, run the block's checks, full checks, one commit. A row with no answer is skipped and listed in the final report.

| Task | Gate | Spec block | Model | Notes |
| --- | --- | --- | --- | --- |
| 27 | D1 yes | `verify-code.md` RM-2 | Opus | Create `.github/workflows/ci.yml` exactly as given. Pin each action to a full commit SHA with the tag in a comment: `gh api repos/actions/checkout/commits/<tag> --jq .sha` (this resolves annotated tags to the commit), and confirm it equals `git ls-remote https://github.com/actions/checkout '<tag>^{}'`. Never invent a SHA. It takes effect only when Kevin pushes. |
| 28 | D4 yes | `verify-ui-public.md` UP-7 | Sonnet | If D5 is also yes, do Task 29 first, then apply UP-7's 70ch column and title size inside the PageBody for blog posts, and still make UP-7's `.mdx` heading edits. |
| 29 | D5 yes | `verify-ui-public.md` UP-8 | Opus | After all of Phase 4. Wrap `ProjectPage` only, never `ProjectDetail` (shared with the Finder). Its own review at every page, 375 and 1440 px, both themes. |
| 30 | D6 yes | `verify-ui-public.md` UP-14 | Sonnet | Check a first visit with the OS in dark mode, and that the manual toggle still wins afterwards. |
| 31 | D8 yes | `verify-ui-desktop-admin.md` UD-9 | Sonnet | `TerminalApp.tsx` only: `LABEL` `#3a71a4` to `#5b93c7`, `DIM` `#2f5d86` to `#4f86b8`. Leave the Finder "Favorites" heading. |
| 32 | D9 yes | `verify-ui-desktop-admin.md` UD-10 | Sonnet | Hide the times only. |
| 33 | D10 yes, D11 yes | `verify-ui-desktop-admin.md` UD-13, UD-15 (padding) | Sonnet | Same file as Task 26. No `Date.now()` in render (the block explains the hydration rule). Skip UD-15's optional timer and UD-13's optional notice. |
| 34 | D12 yes | `redundancy-maintainability.md` RM-15, with the caveats in `verify-code.md` "DC-3 + DC-13 (+ RM-15)" | Sonnet | Default is no. Keep `mediaByPosition`. If Task 20 has landed, also delete the `opacity={isSeen ? 1 : 0.6}` line in its dot. |
| 35 | D13 yes | `verify-code.md` DC-4 | Opus, two reviewers | Create `sql/008_drop_caption_emojis.sql`, `sql/undo/undo-008.sql`, `tests/integration/migration-008.test.mjs`. Modify `tests/integration/admin-status.test.mjs`; delete the test "an imported post leaves caption_emojis to its column default" in `tests/integration/instagram-sync-runs.test.mjs`; update `AGENTS.md`, the README migrations table and TODO.md's `sql/000` note as the block lists. Leave `tests/fixtures/prod-schema.sql` until Kevin confirms the drop. Run it only on the local test DB. Kevin's steps become P5 (below). |
| 36 | D14: Kevin says nothing hotlinks it | `verify-code.md` DC-5 | Sonnet | `git rm public/kw.jpg`, tick TODO.md. |
| 37 | P3 done: Kevin reports the log message | `verify-security.md` SEC-9 | Opus | Implement only if the message matches cause 1 or 2. Otherwise report it back. |

**P5 (only if Task 35 ran), Kevin's steps in order:** (1) deploy the code; (2) confirm no Vercel rollback target predates e4a1eaa, back up as the README's "Database migrations" step 1 says, then run `cd /Users/Kevin/Git/kevinwong.co && npm run db:apply -- --yes sql/008_drop_caption_emojis.sql`; (3) re-dump the fixture with `npm run db:test -- dump-schema` (it reads production, so only he runs it).

---

## Phase 7: Wrap-up

### Task 38: Bring the docs in line (DC-7 + RM-16, and this plan's own changes)

**Spec:** `verify-code.md` "DC-7 + RM-16"; `verify-security.md` "Hardening items worth a line in TODO.md". **Model:** Sonnet, checked by a Sonnet reviewer against the tree. **Files:** Modify `AGENTS.md`, `TODO.md`, `docs/audits/2026-11-27-website-audit.md`.

- [ ] **Step 1:** Apply the DC-7 + RM-16 corrections to AGENTS.md. Then add what this plan changed: `lib/api-guard.js`, `components/theme.ts` and `components/admin/colors.ts` in the map; the cursor helpers now in `lib/snapshots.js`; under the desktop's "No automated tests" note, that `windowManager.ts` now has unit tests (`tests/desktop-window-manager.test.mjs`) and the components do not; the unit test count from `npm run test:unit`; `npm run db:test -- reset` in the commands table (today's row omits the argument); and "Last remapped" with today's date.
- [ ] **Step 2:** TODO.md, add: the hardening lines; the deferred items (UP-15, UD-8, UD-17, RM-3's backlog tests, RM-11, SEC-7, the deferred parts of SEC-4 and SEC-8); RM-10's leftover raw-error sites (`lib/macos.ts`, `scripts/db-apply.mjs`, `scripts/test-db.mjs`, `scripts/instagram-token.mjs`, `scripts/spotify-reauth.mjs`); the optional items nobody asked for, each marked "optional, default no" (UD-4's "Double-tap" wording, UD-15's timer, UD-13's "new posts were imported" notice, UP-5's "highlight Blog on posts", SEC-5's keyserver link); every skipped Phase 6 row with its question; P1 to P5 where not done. Remove the stale "Headings" line about Home (Home already has an sr-only `<h1>`).
- [ ] **Step 3:** Add a "Status" section at the top of the audit document: which IDs were applied (with commit hashes), which were skipped and why.
- [ ] **Step 4:** Full checks, then commit: `Update AGENTS.md, TODO.md and the audit status after the fixes`.

### Task 39: Final review and hand-off (orchestrator)

- [ ] **Step 1:** One Opus reviewer reads `git diff 64bbfb9..HEAD` whole, against AGENTS.md "Rules for changes" and this plan's Review Focus. Fix what it finds (a fix is a new task with its own commit).
- [ ] **Step 2:** `npm run lint && npx tsc --noEmit && npm test`, and the integration suite if available. Record the counts.
- [ ] **Step 3:** Final report to Kevin: commits by phase; what changed for a visitor; what could not be verified locally (Task 20's carousel, Task 25's touch check, Task 26's admin, anything "integration not run"); the after-deploy checks; open decisions; P1 to P5. Do not push. Offer the push and PR as his call.
