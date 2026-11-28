# Website audit, 2026-11-27

Covers three things: **UI design** (shortfalls, bugs, complexity), **dead and redundant code**
(maintainability), and **security**. The fixes were applied on 2026-11-28 (see Status below). They were
sequenced in [the implementation plan](../superpowers/plans/2026-11-27-website-audit-fixes.md).

Email templates were dropped from scope: the app has none.

## Status (2026-11-28)

The fixes ran on branch `claude/website-audit-fixes-2026-11-27-aa3fd6`. At the end: lint and
`tsc --noEmit` clean, 365 unit tests and 215 integration tests pass (baseline 343 unit).

**Applied** (commit hashes on that branch):

| IDs | Commit |
| --- | --- |
| RM-1 (unit tests run in parallel) | 74dae58 |
| RM-9 (cursor helpers into `lib/snapshots.js`, tested) | 4ef8a4c |
| SEC-6 (log through `describeError`) | b277d8f |
| SEC-2, SEC-8 timeout (GET-only and query guard, `lib/api-guard.js`) | 8e75182 |
| SEC-1 (cron body redacted) | 4e73e04 |
| SEC-3 (`/_next/image` off) | a3102ca |
| SEC-4, do-now part | f2cecf9 |
| DC-1 (nine files from `public/`) | 45594c8 |
| DC-2 (seven exports) | d33562b |
| DC-3, DC-13 (PhotoPost props) | eac0ca6 |
| RM-5 (JSDoc of the client-safe files) | 8b267fb |
| DC-6, DC-8, DC-11 | 990308e |
| UP-1 (/stats on phones) | 001d91f |
| UP-2, UP-18 part 2 (drawer Close, dialog name) | 5704e4e |
| UP-12 (focus ring) | 9e99d32 |
| UP-5 shell parts (nav landmark, skip link, current page) | 78f6367 |
| UP-4, UP-5 part 2, UP-9, UP-18 part 3 (NowPlaying) | 892297b |
| UP-3 with D2, UP-16 | ccf3761 |
| UP-6, UP-13 with D3 (/contact) | 84c6d43 |
| UP-10, UP-11 (/snapshots) | d695152 |
| UP-17 (404 page) | 17efa68 |
| Link `underline` variant at full strength (Phase 4 review fix) | 86cc523 |
| UD-2, UD-3, UD-16 with `windowManager` unit tests | 20ebcd0 |
| UD-1, UD-11 with D7 | 6a465c9 |
| UD-5 | d36790f |
| UD-6 | daece40 |
| UD-7 | 05c705e |
| UD-4 | f065fc8 |
| UD-12, UD-14, UD-15 (Close during an import) | 203aac5 |
| Dock restores the frontmost of two minimizing windows (Phase 5 review fix) | 4b65a10 |
| RM-2 with D1 (CI workflow) | 7e249e6 |
| UP-7 with D4 | 68a851c |
| UP-14 with D6 | bee3415 |
| UD-9 with D8 | 12957ff |
| UD-10 with D9 | 81cec64 |
| UD-13 and UD-15 padding with D10, D11 | 1e07cda |
| DC-7, RM-16 and the docs (this commit) | the commit that adds this section |

**Skipped:**

- UP-8 / D5 (Task 29): Kevin chose to skip the shared `PageBody`.
- RM-15 / D12 (Task 34): Kevin said no; PhotoPost keeps its `seen` set.
- DC-4 / D13 (Task 35): skipped; the column needs a migration Kevin runs in production (P5), which therefore does not apply.
- DC-5 / D14 (Task 36): not checked whether `public/kw.jpg` is hotlinked, so the file stays.
- SEC-9 (Task 37): waits on P3, reading the `/api/snapshots` 500 log line.
- P1, P2, P4 are Kevin's production steps. All of these, and the deferred items (UP-15, UD-8, UD-17, RM-3, RM-11, SEC-7 and the rest of SEC-4 and SEC-8), are in TODO.md.

**Deviations from a spec block** (each ruled during the run):

- Task 7 (SEC-4): the origin check runs on the token-stripped URL that is actually fetched and rejects userinfo. The block's literal code let `https://evil.test&access_token=@graph.instagram.com/...` send the token to evil.test. An unparseable `paging.next` now warns.
- Phase 4 fix (86cc523): the Link `underline` variant is drawn at full strength; Chakra's default is `currentColor` at 20%.
- Task 28 (UP-7): the column is 60ch, not 70ch. 70ch measures 705 px in Inter, over the block's 640 px target.
- Phase 5 fix (4b65a10): the Dock picks the frontmost of two windows that are still minimizing.
- Admin (D10's minimal scope): after a stale Check is cleared, its "N new posts found" notice stays with no list. The optional "Check again" notice would fix it.

**Not verified in the run:** /admin in a browser (404 locally; check on production after deploy),
touch input for UD-4, real reduced-motion emulation, the carousel with real data, and the first
CI run (it happens when a branch is pushed).

## How this audit was run

- **Finding.** Five Opus auditors read the code at commit 64bbfb9: public-site UI, the /projects
  desktop and admin UI, dead code, redundancy and maintainability, and security. The two UI
  auditors also used the running dev server at 375, 768, 1024 and 1440 px, light and dark, and
  looked at a few public production pages.
- **Checking.** Every finding then went to one of four Opus sceptics, whose job was to refute it,
  re-measure it, and check that the fix is safe. They wrote each surviving fix as a spec with
  exact files, before and after, and the test or manual check that proves it.
- **Raw results.** 75 findings, plus 1 the sceptics added (SEC-9), so 76. After checking: 2 high,
  10 medium, the rest low or informational. 45 are ready to fix now, 16 wait on a decision or a
  production step from Kevin or are deferred as not worth the risk yet, and 15 were refuted or
  dropped.
- **Baseline before any change:** `npm run lint` and `npx tsc --noEmit` are clean, and `npm test`
  passes all 347 tests in about 40 to 50 seconds.

The specs are the source of truth for the fixes. Each ID below is a heading in one of these files:

| IDs | Findings | Verified spec |
| --- | --- | --- |
| UP-n | [raw/ui-public.md](2026-11-27-raw/ui-public.md) | [raw/verify-ui-public.md](2026-11-27-raw/verify-ui-public.md) |
| UD-n | [raw/ui-desktop-admin.md](2026-11-27-raw/ui-desktop-admin.md) | [raw/verify-ui-desktop-admin.md](2026-11-27-raw/verify-ui-desktop-admin.md) |
| SEC-n | [raw/security.md](2026-11-27-raw/security.md) | [raw/verify-security.md](2026-11-27-raw/verify-security.md) |
| DC-n, RM-n | [raw/dead-code.md](2026-11-27-raw/dead-code.md), [raw/redundancy-maintainability.md](2026-11-27-raw/redundancy-maintainability.md) | [raw/verify-code.md](2026-11-27-raw/verify-code.md) |

Where a raw finding and its verified spec disagree, the verified spec is right.

## Headline

- **Security is in good shape.** No critical, high or medium issue. Admin, auth, the cron secret
  check, SQL, and secrets handling all held up on re-check, and `npm audit` reports zero
  vulnerabilities. The five fixes are hardening: redact one response body, add method and query
  guards to two cached routes, close an unused image endpoint, and make five log lines (two
  public routes, the sync and two in the Spotify client) follow the redaction rule.
- **The UI has two real bugs on phones** and a cluster of accessibility failures (contrast,
  focus, landmarks). The /projects desktop has three interaction bugs. Most fixes are one to
  five lines.
- **The code is already lean.** The 2026-11-05 audit removed most dead code. This pass found
  about 25 dead source lines and 1.8 MB of unused images. The sceptic dropped 9 of 17 proposed
  refactors as not worth the churn. The two changes that matter are running unit tests in
  parallel (50 s down to about 13 s) and adding CI.
- **One environment problem:** this worktree's `node_modules` dates from 2026-11-05 and has
  Next 16.4.2, while `package.json` asks for `^16.4.6`. The plan starts with `npm ci`.

## Decisions for Kevin

The plan's first tasks need none of these. Each has a recommendation; the start prompt carries
them as defaults that Kevin can edit.

| # | Question | Recommendation | ID |
| --- | --- | --- | --- |
| D1 | Add a GitHub Actions CI workflow (lint, typecheck, tests on push and PR)? | Yes | RM-2 |
| D2 | Underline the six links on Home? They differ from the text by colour only. | Yes | UP-3 |
| D3 | /contact: GitHub button in gray instead of green (green fails contrast), and left-align the buttons? | Yes to both | UP-13 |
| D4 | Blog posts: 70-character column, 30 px title, small post edits? | Yes | UP-7 |
| D5 | One shared `PageBody` (same gutters, width and title style on every page)? | Yes, as a separate change after the fixes | UP-8 |
| D6 | Follow the visitor's OS light or dark setting on a first visit? | Yes | UP-14 |
| D7 | Desktop tip text: "Double-click a folder, or select it and press Return, to open a project." | Yes | UD-1, UD-11 |
| D8 | Raise the Terminal's two dim text colours (`LABEL` and `DIM`) to AA contrast, and leave the Finder "Favorites" heading? | Yes | UD-9 |
| D9 | Idle Spotify window: hide the `0:00 / -0:00` times (keep the buttons)? | Yes | UD-10 |
| D10 | Admin: clear a Check result once posts have been imported since? | Yes | UD-13 |
| D11 | Admin: tighter page padding on phones? | Yes | UD-15 |
| D12 | PhotoPost dots: drop the "seen" set (changes dot opacity)? | No, keep it | RM-15 |
| D13 | Drop the unused `caption_emojis` column? Needs a migration that Kevin runs (step P5 in the plan). | Yes, before `sql/000` | DC-4 |
| D14 | Is `public/kw.jpg` hotlinked from anywhere outside the site? If not, delete it. | Kevin checks | DC-5 |

Production steps and checks only Kevin can do (all read-only except the first):

| # | Step | Why | ID |
| --- | --- | --- | --- |
| P1 | Add a Vercel Firewall rate-limit rule on `/api/*` except `/api/cron/*` and `/api/auth/*` (for example 60 per minute per IP), if Hobby allows one | The only control that stops abuse before a function runs | SEC-2 |
| P2 | Check which Neon plan the project is on, and its scale-to-zero setting | A request every 5 minutes keeps the database awake; on the Free plan that can use up the compute allowance | SEC-2 |
| P3 | In Vercel Logs, find the `/api/snapshots` 500 from 2026-11-27 and read its error message | Tells which of two causes it was, before the retry fix goes in | SEC-9 |
| P4 | `curl -sI https://www.kevinwong.co \| grep -i strict-transport` | Confirms Vercel sends HSTS | SEC-7 |

## UI: public site

Checked in the browser at four widths in both themes. 9 confirmed (two with a corrected detail),
9 corrected, none refuted outright.

| ID | Sev | Finding | Action |
| --- | --- | --- | --- |
| UP-1 | high | /stats on a phone: the GitHub card is 420 px wide on a 375 px screen, and the page scrolls sideways | Fix now |
| UP-2 | high | The mobile drawer's Close button sits under the sidebar: invisible, can't be tapped, but takes focus | Fix now (`zIndex`) |
| UP-3 | medium | Home links fail contrast in light mode (3.68:1) and are told apart by colour only | Fix now; underline is D2 |
| UP-4 | medium | Muted grey text fails AA on the grey sidebar and cards (4.40:1) | Fix now |
| UP-5 | medium | No `<nav>` landmark, no skip link, no visible current page; NowPlaying's `<footer>` reads as the site footer | Fix now |
| UP-6 | medium | Links on /contact look like plain text; the PGP link is invisible | Fix now |
| UP-9 | medium | NowPlaying's marquee scrolls forever and ignores reduced motion | Fix now |
| UP-12 | medium | The focus ring is too faint in light mode (about 2.4:1) | Fix now (one theme token) |
| UP-10 | low | Snapshots carousel dots: current slide shown by colour only; alt text repeats the caption | Fix now |
| UP-11 | low | /snapshots error state: low contrast, no retry, says "database" | Fix now |
| UP-13 | low | /contact GitHub button fails contrast (3.30:1); buttons centred while the page is left-aligned | Fix now; colour and alignment are D3 |
| UP-16 | low | Blog "Back" link's name includes the emoji's alt text; blog cards have two links each | Fix now |
| UP-17 | low | 404 page has a canonical and `og:url`, and no link home | Fix now |
| UP-18 | low | The drawer dialog has no name; NowPlaying hard-codes a light track colour | Fix now (2 of 3 parts) |
| UP-7 | low | Blog posts: lines of about 115 characters, title the same size as section headings | D4 |
| UP-8 | low | Every page body has its own gutter, width and title style | D5 |
| UP-14 | low | The site ignores the OS dark-mode setting | D6 |
| UP-15 | low | Top Tracks shows an empty card while loading | Deferred |

All colour fixes use existing Chakra tokens (`fg.info`, `fg.muted`, `red.fg`, `bg.emphasized`).
The only theme change is the light-mode focus ring.

## UI: /projects desktop and admin

The desktop was exercised in the browser; /admin is a 404 locally, so its findings come from the
code. 10 confirmed, 6 corrected, 1 partly refuted.

| ID | Sev | Finding | Action |
| --- | --- | --- | --- |
| UD-1 | medium | Opening a window from the keyboard leaves focus on the folder or Dock button | Fix now |
| UD-3 | medium | Clicking a Dock icon while its window is minimizing opens a second window (also breaks re-opening a folder) | Fix now, with a reducer unit test |
| UD-2 | low | Dragging the west resize edge has no limit: the window's buttons can end up off-screen | Fix now, with a unit test |
| UD-4 | low | Traffic lights (12 px) are too small for touch at 64em and up | Fix now (hit areas only) |
| UD-5 | low | A visit below 64em permanently shrinks windows below their minimum size | Fix now |
| UD-6 | low | `?app=` stays in the URL after crossing to 64em, so Back does nothing visible | Fix now |
| UD-7 | low | A minimized window's Dock button has the same name as the app button | Fix now |
| UD-11 | low | The tip banner is a live region mounted together with its text, so it may not be announced | Fix now |
| UD-12 | low | Admin: red error text fails AA in light mode | Fix now |
| UD-14 | low | Admin: long run errors are cut off with no way to read them on a phone | Fix now |
| UD-15 | low | Admin: the dialog's Close button is active during an import | Fix now; padding is D11 |
| UD-16 | low | `DOCK_RESERVE` mirrors the Dock's CSS by hand and the docs don't list it | Fix now (comments) |
| UD-9 | low | The Terminal's dim text colours and the Finder sidebar heading are below AA | D8 |
| UD-10 | low | Idle Spotify window shows a meaningless `0:00 / -0:00` | D9 |
| UD-13 | low | Admin: a Check result never expires, so Import can act on stale numbers | D10 |
| UD-8 | low | The Dock preview clone duplicates SVG gradient ids | Deferred (nothing visible) |
| UD-17 | low | Closing a full-screen app depends only on an animation event | Deferred (the Window half was refuted) |

`windowManager.ts` has no tests today. It can be unit-tested from a `.mjs` test after a small
change to `tests/helpers/resolve-extensionless.mjs` (retry `.ts`), with no change to the source.

## Security

4 confirmed, 3 corrected, 1 refuted, 1 added.

| ID | Sev | Finding | Action |
| --- | --- | --- | --- |
| SEC-1 | low | The cron route returns unredacted error text and the raw run summary in its response body; a test pins that with a token-shaped example. Needs the cron secret to reach. | Fix now (redact, keep the shape) |
| SEC-2 | low | `/api/toptracks` and `/api/bookshelf` accept POST and any query string, both of which skip the CDN cache and reach Spotify or Goodreads | Fix now (method and query guard); P1 and P2 |
| SEC-3 | low | `/_next/image` is live although no page uses `next/image` | Fix now (`images.unoptimized`) |
| SEC-6 | low | Two public routes log raw Error objects; two more idioms elsewhere. Breaks the "never log raw errors" rule. Covers most of RM-10; its script sites go to TODO.md. | Fix now |
| SEC-4 | info | The sync follows Instagram's `paging.next` to any host with the token attached; the permalink regex is unanchored | Fix now (two small checks); rest deferred |
| SEC-8 | info | The Goodreads fetch has a 60 s timeout and an unbounded body | Fix now (10 s timeout, inside SEC-2); rest deferred |
| SEC-9 | low | Production's first `/api/snapshots` request returned 500, then 200. Most likely a cold Neon database passing the 5 s connect timeout. | Spec ready; waits on P3 |
| SEC-7 | info | Public pages send no script CSP or Permissions-Policy | Deferred (medium effort, no exposure today); P4 |
| SEC-5 | — | "No PGP fingerprint on /contact" | Refuted: the full fingerprint is on the page |

Checked and found sound: the admin gate and its check order, the auth allowlist and owner check,
CSRF on admin mutations, the Spotify OAuth state and redirect handling, the cron bearer compare,
every SQL query (all parameterized), TLS to Postgres, the status JSON (no token fields), and the
repo and git history for secrets.

## Dead code, redundancy and maintainability

| ID | Sev | Finding | Action |
| --- | --- | --- | --- |
| RM-1 | medium | `npm test` runs every file one at a time; only the integration files need that | Fix now (50 s to about 13 s for the unit files) |
| RM-2 | medium | There is no CI | D1 |
| DC-1 | low | 9 unreferenced files in `public/` (about 1.8 MB, already in TODO.md) | Delete now |
| DC-2 | low | 7 exports used only inside their own file | Remove the keyword |
| DC-3, DC-13 | low | `PhotoPost` props that are always the same value (`sourceName`, `mediaCount`) | Remove now |
| RM-5 | low | The client-safe `lib/` files' JSDoc is trusted by TSX but never checked: 17 type errors under `checkJs` | Fix the JSDoc now |
| RM-9 | low | The snapshots cursor parser handles untrusted input and has no unit test | Move it to `lib/snapshots.js` and test it |
| DC-6, DC-7, DC-8, DC-11, RM-16 | low | Stale statements in TODO.md, AGENTS.md, the 2026-11-05 audit and one comment | Correct now |
| DC-4 | low | The `caption_emojis` column is unused | D13 |
| DC-5 | low | `public/kw.jpg` duplicates `me.jpg` | D14 |
| RM-11 | low | The "36 hours" figure is mirrored in admin copy | Deferred |
| RM-3 | low | Untested areas (`media-probe`, `image-resize`, `blob-store`, `mdx`) | Backlog: write each test before changing that file |

Dropped, with the reason in [verify-code.md](2026-11-27-raw/verify-code.md): RM-4, RM-6, RM-7,
RM-8, RM-13, RM-14, RM-15, RM-17 (true but not worth the churn or the behaviour risk), RM-12
(refuted: misread AGENTS.md), and DC-9, DC-10, DC-12, DC-14, DC-15 (live API field, test seams,
generated code, or live until the Spotify reconnect).

## What was not checked

- /admin in a browser (404 locally by design) and real touch input at 64em and up.
- NowPlaying with a track playing: nothing was playing during the audit, so UP-9 is from code.
- The serial integration test step was not timed, and no integration test was run.
- Production was not probed. The only production contact was a handful of ordinary page views.
