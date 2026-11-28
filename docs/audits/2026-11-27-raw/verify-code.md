# Sceptic's verification: dead code + redundancy/maintainability (2026-11-27)

Inputs: `dead-code.md` (DC-1 … DC-15) and `redundancy-maintainability.md` (RM-1 … RM-17). Every proof
below was re-run on HEAD 64bbfb9 in this worktree. No repo file was changed except this one; scratch
work (a `git archive HEAD` copy with a symlinked `node_modules`) lives in the session scratchpad.

## RM-1 measurements (Node v24.21.0, 10 cores, integration tests skipping as they do by default)

| Run | Command | Wall | Result |
| --- | --- | --- | --- |
| Today, serial | `time npm test` | **50.1 s** (10.4 s user, 27% CPU) | tests 347, pass 347, fail 0, skipped 0. The 18 integration files contribute 4 passing non-DB tests and 17 `﹣` skipped suites |
| Proposed unit step, parallel | `time node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test "tests/*.test.mjs" "tests/admin/*.test.mjs"` | **13.1 s** (7.0 s user, 68% CPU) | tests 343, pass 343, fail 0 |

343 + the 4 non-DB integration tests = 347, so the split loses nothing. The serial integration step of the
new `npm test` was **not timed**: the brief forbids running integration tests, and the permission
classifier refused the combined command. The implementer times `npm test` once after the change.

Isolation, confirmed by experiment rather than assumed: two scratch test files that each set
`process.env.X`, `globalThis.fetch` and a global, sleep 300 ms and re-assert, ran under plain
`node --test` in **different PIDs, concurrently** (489 ms total), and both passed. Node 24's default
`--test-isolation=process` runs each file in its own child process (`node --help` lists
`--test-isolation`). No unit file binds a port, uses a fixed path outside `mkdtemp`, or touches a database
(scan of `tests/*.test.mjs` and `tests/admin/*.test.mjs`: only `db-apply` and `test-db` spawn children,
into `mkdtemp` folders, and never connect; `spotify.test.mjs` uses `mock.timers` in-process).

## Verdicts

| ID | Verdict | Severity | Do now / defer / drop | Needs Kevin |
| --- | --- | --- | --- | --- |
| RM-1 | CORRECTED (the reason *is* recorded) | medium | do now | no |
| RM-2 | CONFIRMED (+ a correction on tsc) | medium | do now, once Kevin says yes | decision |
| DC-1 | CONFIRMED | low | do now | no |
| DC-2 (+ RM-8's dead export) | CONFIRMED, one more added | low | do now | no |
| DC-3 + DC-13 (+ RM-15) | CONFIRMED (DC-3, DC-13); RM-15 is a behaviour change | low | DC-3/13 do now; RM-15 drop unless Kevin wants it | decision (RM-15 only) |
| DC-4 | CONFIRMED | low | defer | decision + production step |
| DC-5 | CONFIRMED (already in TODO "Needs a decision") | low | defer | decision (existing) |
| DC-6 | CONFIRMED | low | do now | no |
| DC-7 + RM-16 | CORRECTED (one more drift found) | low | do now | no |
| DC-8 | CONFIRMED | low | do now | no |
| DC-11 | CONFIRMED (comment only) | low | do now | no |
| RM-3 | CORRECTED (scope) | low | defer (except the RM-9 tests) | no |
| RM-5 | CORRECTED (the fix as written leaves 4 errors) | low | do now | no |
| RM-9 | CORRECTED (lib/snapshots helpers are *not* unit-tested today) | low | do now | no |
| RM-10 | CONFIRMED (facts only; SEC-6 owns the spec) | low | owned by SEC-6 | — |
| RM-11 | CORRECTED (only the 36-hour mirror survives) | low | defer | no |
| DC-9 | true, but live API field | low | drop | no |
| DC-10, DC-12, DC-14, DC-15 | CONFIRMED "keep" | low | drop (no action) | no |
| RM-4 | NOT WORTH IT | — | drop | no |
| RM-6 | NOT WORTH IT | — | drop | no |
| RM-7 | NOT WORTH IT | — | drop | no |
| RM-8 | NOT WORTH IT (dead export moved to DC-2) | — | drop | no |
| RM-12 | REFUTED | — | drop | no |
| RM-13 | NOT WORTH IT | — | drop | no |
| RM-14 | NOT WORTH IT (behaviour risk) | — | drop | no |
| RM-17 | NOT WORTH IT | — | drop | no |

---

### RM-1 — CORRECTED — medium — do now
- What is true: `package.json:10` runs all 44 files with `--test-concurrency=1`. Only integration files
  need that. **Correction:** the reason is recorded, in `docs/superpowers/plans/2026-10-16-admin-panel.md:194-195`
  ("integration files rebuild one shared test database, and files running in parallel would rebuild it
  under each other"). It applies to `tests/integration/**` only. Proof re-run: see the measurements above
  (50.1 s → 13.1 s for the unit files, same 343 + 4 tests).
- Files: Modify `package.json:10` (and add one line), `AGENTS.md:20`.
- Change, `package.json` `scripts` (replace the `test` line, add `test:unit` above it; `test:integration` unchanged):
  ```json
  "test:unit": "node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test \"tests/*.test.mjs\" \"tests/admin/*.test.mjs\"",
  "test": "npm run test:unit && node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test --test-concurrency=1 \"tests/integration/**/*.test.mjs\"",
  "test:integration": "REQUIRE_TEST_DB=1 node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test --test-concurrency=1 \"tests/integration/**/*.test.mjs\"",
  ```
  `test:integration` keeps `--test-concurrency=1`, so it stays serial. `AGENTS.md:20` becomes:
  `| \`npm test\` | \`npm run test:unit\` (the files in \`tests/\` and \`tests/admin/\`, run in parallel, 343 tests), then \`tests/integration/**\` one file at a time (4 tests that need no DB; the rest skip themselves when there is no test DB). A new unit-test folder must be added to \`test:unit\`'s globs |`
- Safety net: the suite itself; `tests/smoke.test.mjs` asserts the warning flag reaches every test process.
- Run: `npm run test:unit` → `ℹ pass 343`, `ℹ fail 0`. `time npm test` → the first summary `pass 343`, the
  second `pass 4` with 17 `﹣ … # TEST_DATABASE_URL is not set` lines and `fail 0`. Record the wall time.
- Behaviour change: none to the product. Output now has two summaries instead of one.
- Needs Kevin: no.
- Implementer: Sonnet. Effort: S
- Touches the same files as: RM-2 (uses `npm test`), DC-7 (AGENTS.md).

### RM-2 — CONFIRMED — medium — do now after Kevin's yes
- What is true: there is no `.github/` (checked: `ls .github` → no such file). Vercel's build runs no
  lint and no tests. **Correction/addition:** `next-env.d.ts` is gitignored (`.gitignore:41`), so a fresh
  checkout has none; I ran `tsc --noEmit` on a clean `git archive HEAD` copy without it and it is **clean**
  (20 s), so CI needs no `next typegen` step. `.nvmrc` is `v24.21.0`. The remote is GitHub
  (`github.com/dotKevinWong/kevinwong.co`).
- Files: Create `.github/workflows/ci.yml`.
- Change (exact file; the two `uses:` SHAs are **not** given: I could not verify them locally, so the
  implementer must look up the current release commit of each action and pin the full 40-character SHA,
  with the tag in a trailing comment):
  ```yaml
  name: CI

  on:
    push:
      branches: [main]
    pull_request:

  permissions:
    contents: read

  concurrency:
    group: ci-${{ github.ref }}
    cancel-in-progress: true

  jobs:
    check:
      runs-on: ubuntu-24.04
      timeout-minutes: 15
      steps:
        - uses: actions/checkout@<FULL_SHA> # vX.Y.Z (implementer must look up and pin the SHA)
          with:
            persist-credentials: false
        - uses: actions/setup-node@<FULL_SHA> # vX.Y.Z (implementer must look up and pin the SHA)
          with:
            node-version-file: .nvmrc
            cache: npm
        - run: npm ci
        - run: npm run lint
        - run: npx tsc --noEmit
        - run: npm test
  ```
  No secrets, no DB: integration suites skip themselves without `TEST_DATABASE_URL`.
- Safety net: n/a. The first run is the test; if a unit test turns out to be macOS-specific it shows there.
- Run: push a branch and open a PR; the `check` job goes green. Locally, `npm ci` must not be run in this
  worktree (it rewrites `node_modules`); the lock is already the source of truth.
- Behaviour change: none to the site. Note: on a direct push to `main` the check runs alongside the Vercel
  deploy, so it reports but does not block; blocking needs PRs or branch protection.
- Needs Kevin: **decision**: add a GitHub Actions workflow (and keep Actions enabled on the repo)?
  Recommendation: yes, as specified; adding branch protection is a separate, later choice.
- Implementer: Sonnet (exactly specified; the SHA lookup must be done, not guessed). Effort: S
- Touches the same files as: RM-1 (relies on its `npm test`).

### DC-1 — CONFIRMED — low — do now
- What is true: the 9 files are unreferenced. Re-ran `git grep` for each basename with and without its
  extension across the whole repo (posts, CSS, docs, README, config): hits only in `TODO.md:95-97`.
  Dynamic paths checked: `/emojis/${x}.png` (`components/Emoji.tsx:9`, `components/projects/ProjectDetail.tsx:115`)
  receives only the 15 `emoji:` values in `components/projects/data.ts:109-123` and
  `backhand-index-pointing-left` (`pages/blog/[id].tsx:66`); none is `books`. Dock icons are the literal
  `/*-dock.png` paths in `components/desktop/apps.ts:10,13,19`. No web manifest exists; `Meta.tsx:44` links
  only `/favicon.ico`. posts/*.mdx use no `Emoji` and no local images.
- Files: Delete `public/finder.png`, `public/spotify.png`, `public/terminal.png`, `public/cahillclub_folder.png`,
  `public/dragonbot_folder.png`, `public/gray_folder.png`, `public/yellow_folder.png`, `public/vercel.svg`,
  `public/emojis/books.png`. Modify `TODO.md:94-97`.
- Change: `git rm` the 9 files; delete the `TODO.md:94-97` bullet ("Delete unreferenced files in `public/` …").
  Keep the "Shrink oversized images" bullet (`TODO.md:98-100`).
- Safety net: none needed beyond the grep. After deletion, re-run
  `git grep -n -E "finder\.png|spotify\.png|terminal\.png|_folder\.png|vercel\.svg|books\.png"` → only
  history docs, if anything.
- Run: `npm test`, `npm run lint`, `npx tsc --noEmit`, all clean. Optionally `npm run dev` and load
  /projects and /projects/dragonbot (dock icons and feature emojis render).
- Behaviour change: those 9 URLs return 404. TODO.md lists this under Housekeeping, not "Needs a decision".
- Needs Kevin: no.
- Implementer: Sonnet. Effort: S
- Touches the same files as: DC-5, DC-6 (TODO.md).

### DC-2 (+ RM-8's dead export) — CONFIRMED — low — do now
- What is true: each of these exports has no importer outside its own file, in production or tests.
  Re-ran `git grep -n -w` per name over the repo, and checked namespace imports (`import * as` exists
  only for owner, spotify, spotify-token and instagram) and dynamic imports (`scripts/blog-image.mjs:49`
  destructures only `downloadMedia, isBlobConfigured, uploadToBlob`):
  - `lib/snapshots.js:19` `normalizeMedia` (used at :38)
  - `lib/blob-store.js:37` `folderFor` (used at :51)
  - `scripts/test-db.mjs:30` `FIXTURE`, `:31` `TEST_ENV_FILE`, `:168` `dumpSchema` (tests import only
    `assertResettable, cleanDump, majorFromVersionNum, migrationFiles, pgEnvFromUrl, loadTestEnv,
    queryOverride, resetTestDatabase`)
  - `components/admin/api.ts:7` `postJson` (tests import `postJson` from `lib/admin/client.js`, not api.ts)
  - **Added from RM-8:** `tests/helpers/db.mjs:8` `OTHER_PROJECT_PORTS`, used only at :17.
- Files: Modify the 7 lines above.
- Change: delete the word `export ` (and nothing else) on each of the 7 lines.
- Safety net: tsc and the unit suite fail if anything imported them.
- Run: `npm test` (347 pass), `npm run lint`, `npx tsc --noEmit` clean.
- Behaviour change: none.
- Needs Kevin: no.
- Implementer: Sonnet. Effort: S
- Touches the same files as: RM-9 (lib/snapshots.js), RM-3 (if a blob-store test is ever written, test
  `pathnameFor`, not `folderFor`).

### DC-3 + DC-13 (+ RM-15) — CONFIRMED — low — DC-3/13 do now; RM-15 needs Kevin
- What is true:
  - DC-3: `<PhotoPost` has one caller (`components/pages/Snapshots.tsx:164`), which passes the literal
    `sourceName="Instagram"` (:172). `PhotoPost.tsx:92` falls back to the same literal.
  - DC-13: `/api/snapshots` builds `mediaCount` as `count(*)` and `slides` as `json_agg` over the same
    `group by m.post_id` rows with no filter (`pages/api/snapshots/index.js:79-97`); with no media row both
    are 0/[] (`lib/snapshots.js:38,45`). So `Math.max(props.mediaCount, props.media.length)`
    (`PhotoPost.tsx:66`) always equals `props.media.length`. `tests/integration/snapshots-route.test.mjs:60-85`
    pins mediaCount 3/1/0 against 3/1/0 slides.
  - RM-15: true that the "seen" set only reproduces M2's old fetch pattern, but **2026-11-05 M2 kept it on
    purpose** ("To keep the visuals identical, keep a 'seen' set"). Removing it changes the dots' opacity.
    Its proposed `props.media[index]` is **not** equivalent to `mediaByPosition[index]` if positions ever
    have a gap (`tests/snapshots.test.mjs` "…when slide 0 is missing" shows the API passes such slides
    through); keep `mediaByPosition` either way.
- Files: Modify `components/PhotoPost.tsx:25,29,66,92`, `components/pages/Snapshots.tsx:168,172`.
- Change:
  - `PhotoPost.tsx:25` delete `    mediaCount: number;`; `:29` delete `    sourceName?: string;`
  - `:66` `const mediaCount = Math.max(props.mediaCount, props.media.length)` → `const mediaCount = props.media.length`
  - `:92` `const sourceName = props.sourceName || "Instagram"` → `const sourceName = "Instagram"` (so :194 and :197 stay as they are)
  - `Snapshots.tsx` delete the lines `mediaCount={post.mediaCount}` (:168) and `sourceName="Instagram"` (:172).
    The API body keeps `mediaCount`.
- Safety net: no DOM tests exist. `npx tsc --noEmit` proves no other caller; the integration test above
  pins the invariant. A by-hand check of /snapshots with data is not possible locally without the
  production DB (forbidden to agents); Kevin can glance at the branch's Vercel preview.
- Run: `npm test`, `npm run lint`, `npx tsc --noEmit` clean; `git grep -n "sourceName\|props.mediaCount"` →
  only `PhotoPost.tsx:92,194,197`.
- Behaviour change: none (same text, same dot count for every response the API can produce).
- Needs Kevin: RM-15 only, **decision**: let every carousel dot show at full opacity (delete the "seen"
  set, about 15 lines)? Recommendation: no, keep it; it was kept deliberately in M2 and costs nothing.
- Implementer: Sonnet. Effort: S
- Touches the same files as: DC-9 (PhotoPost, no action).

### DC-4 — CONFIRMED — low — defer
- What is true: `git grep -n caption_emojis -- lib pages scripts components` → no match. Remaining refs:
  `tests/fixtures/prod-schema.sql:85`, `tests/integration/admin-status.test.mjs:44-45` (seeds `'{}'::text[]`,
  the default), `tests/integration/instagram-sync-runs.test.mjs:312-319` (asserts the default), `AGENTS.md:159`.
  2026-11-05 L7 left the drop as a "data decision"; it is not in TODO.md. No `select *` reads
  `instagram_posts` (`git grep` finds `select *` only on `sync_runs` and `integration_tokens`).
  Dropping loses the emoji arrays stored for posts imported before e4a1eaa (they can only be rebuilt from
  captions with the deleted `extractEmojis`).
- Files (only if Kevin says yes): Create `sql/008_drop_caption_emojis.sql`, `sql/undo/undo-008.sql`,
  `tests/integration/migration-008.test.mjs`. Modify `tests/integration/admin-status.test.mjs:44-45`,
  delete `tests/integration/instagram-sync-runs.test.mjs:312-319`, modify `AGENTS.md:64,159,190`,
  `README.md` migrations table (after the `007` row, ~line 78), `TODO.md:124-134` (sql/000 note),
  later `tests/fixtures/prod-schema.sql:84-85`.
- Change:
  - `sql/008_drop_caption_emojis.sql` (must start with `-- ` and contain these exact lines, which
    `tests/sql-files.test.mjs` asserts for any file with `alter table`):
    ```sql
    -- Drops instagram_posts.caption_emojis. Nothing has written it since e4a1eaa (2026-11-05) and nothing
    -- reads it. Destructive: the stored arrays go with it. Run it only after the deployed code, and any
    -- deployment Instant Rollback could return to, is e4a1eaa or later. Safe to run twice.
    begin;
    set local lock_timeout = '5s';
    alter table instagram_posts drop column if exists caption_emojis;
    commit;
    ```
  - `sql/undo/undo-008.sql`: comment block (restores the column, not its old values), then
    `begin;` / `set local lock_timeout = '5s';` /
    `alter table instagram_posts add column if not exists caption_emojis text[] default '{}'::text[] not null;` / `commit;`
  - `admin-status.test.mjs:44-45`: drop `, caption_emojis` from the column list and `, '{}'::text[]` from VALUES.
  - delete the test "an imported post leaves caption_emojis to its column default, an empty array".
  - `migration-008.test.mjs` (style of `undo-007.test.mjs`): `resetSchema()` (which applies 008) → the column
    is absent from `information_schema.columns`; applying 008 again succeeds; undo-008 restores
    `text[]`, default `'{}'::text[]`, not null; undo twice succeeds; 008 after undo drops it again.
  - `AGENTS.md:159` → "`caption_emojis` was dropped by `sql/008` on <date Kevin runs it>."; `:64` and
    `:190` `001–007` → `001–008`. README table row: `| [\`008\`](sql/008_drop_caption_emojis.sql) | Drops the unused \`caption_emojis\` column | Nothing (cleanup) |`.
- Safety net: `tests/sql-files.test.mjs` (unit), the new integration test, and the whole integration
  suite against the local `kw-test-pg` (`npm run db:test -- reset && npm run test:integration`).
- Run: `npm test`, then `npm run test:integration` → no failures.
- Behaviour change: none for the site; one column fewer in the DB.
- Needs Kevin: **decision** (recommendation: yes, before the planned `sql/000` baseline is dumped, so the
  baseline never carries it) and a **production step**. Order: (1) code, tests and docs above merged and
  deployed (safe: no code uses the column); (2) Kevin confirms no Vercel rollback target predates e4a1eaa,
  backs up per README "Database migrations" step 1, then runs
  `npm run db:apply -- --yes sql/008_drop_caption_emojis.sql`; (3) Kevin re-dumps the fixture with
  `npm run db:test -- dump-schema` (it reads production, so only he runs it), or the implementer hand-edits
  `prod-schema.sql:84-85` after Kevin confirms step 2. **Safe today without a decision:** nothing worth
  doing on its own; the seed edit is pointless unless the drop happens.
- Implementer: Opus (migration). Effort: S
- Touches the same files as: DC-7 (AGENTS.md), DC-1/DC-6 (TODO.md).

### DC-5 — CONFIRMED — low — defer
- What is true: `cmp public/kw.jpg public/me.jpg` → identical; `git grep -n -F kw.jpg` → only `TODO.md:76`.
- Files: Delete `public/kw.jpg`; Modify `TODO.md:76-77`.
- Change: after Kevin's hotlink check, `git rm public/kw.jpg` and delete the TODO bullet.
- Safety net / Run: as DC-1.
- Behaviour change: `/kw.jpg` returns 404.
- Needs Kevin: **decision** (already in TODO "Needs a decision"): is `kw.jpg` linked from anywhere outside
  the site? Recommendation: delete unless he knows of a link.
- Implementer: Sonnet. Effort: S
- Touches the same files as: DC-1, DC-6.

### DC-6 — CONFIRMED — low — do now
- What is true: `TODO.md:104` says 16.4.2; `package-lock.json:5539` is 16.4.6 and :5550 still has
  `"eslint-plugin-react": "^7.37.0"`, so the blocker holds.
- Files: Modify `TODO.md:104`.
- Change: `` `eslint-config-next` 16.4.2 `` → `` `eslint-config-next` 16.4.6 ``. (Leave `:108` "Next 16.3.6
  builds with it": it records the version that was tried.)
- Safety net / Run: none needed.  Behaviour change: none.  Needs Kevin: no.
- Implementer: Sonnet. Effort: S
- Touches the same files as: DC-1, DC-5.

### DC-7 + RM-16 — CORRECTED — low — do now
- What is true (checked against `git ls-files`):
  - `AGENTS.md:45` omits `Card`, `Emoji`, `SiteTitle`, `SidebarToggle`, `SidebarContext`, `navItems`.
  - `:25-26` lists 4 of the 7 helpers; missing `cli-fetch-stub`, `fake-blob-env`, `resolve-extensionless`.
  - `:60-62` omits `lib/admin/limits.js` and `lib/site.js`.
  - `:84-86` says Desktop.tsx holds the tip banner and focus hand-off; they live in
    `components/desktop/hooks.ts` (`TIP_KEY` :35, `useTipBanner` :46, `useAppScreenRoute` :74,
    `useKeyWindowFocus` :119), called at `Desktop.tsx:63,69,106`.
  - `:20` "about 340" (now 347; superseded by RM-1's text).
  - `:209-211` "no tests" list omits that `lib/instagram.js` runs only in DB-backed tests
    (no unit file imports it except for `InstagramReauthRequiredError`).
  - **New:** `:181-182` says admin components may import only `lib/admin/{format,messages,client}.js`,
    but `components/admin/AdminPage.tsx:6` imports `lib/fetcher` (import-free, so safe).
- Files: Modify `AGENTS.md:6,25-26,45,60-62,84-86,181-182,209-211`.
- Change (corrected text):
  - `:6` `Last remapped 2026-11-05.` → `Last remapped <implementation date>.`
  - `:25-26` → `` fakes (`admin-fakes`, `cli-fetch-stub`, `db`, `fake-blob-env`, `fetch-stub`, `github-stub`) and `resolve-extensionless` (lets a test import a `pages/api` file). `tests/fixtures/prod-schema.sql` is the ``
  - `:45` → `  PageShell, Sidebar, SidebarContext, SidebarToggle, Navbar, NavButton, SiteTitle, Card, Meta,`
    plus a new line `  NowPlaying, TopTracks, GitHubStats, PhotoPost, Emoji, navItems.ts (NAV_ITEMS)`
  - `:60-62` → `  admin/           guard, owner, status, sync-limits, audit-log, spotify-reconnect,` /
    `                   instagram-sync-route (server) + format, messages, client, limits (client-safe)` /
    `  site.js (no imports), mdx.js, formatter.js, fetcher.js, macos.ts`
  - `:84-86` → `` - `Desktop.tsx` orchestrates. It holds the `useReducer(wmReducer)` window state and a ResizeObserver for the bounds, and uses `useTipBanner` (localStorage `projects:tip-dismissed`), `useKeyWindowFocus` and `useAppScreenRoute` from `desktop/hooks.ts`. It runs in two modes, chosen by `useMediaQuery('(min-width: 64em)')`: ``
  - `:181-182` → `` components in `components/admin/` may import only `lib/admin/{format,messages,client,limits}.js` and `lib/fetcher.js` (all import-free or client-safe). ``
  - `:209-211`: after `` `lib/mdx.js` `` add `` , and `lib/instagram.js` outside the DB-backed integration tests ``.
- Safety net / Run: none (docs). Behaviour change: none. Needs Kevin: no.
- Implementer: Sonnet. Effort: S
- Touches the same files as: RM-1 (`:20`), RM-5 (`:12`), DC-4 (`:64,159,190`).

### DC-8 — CONFIRMED — low — do now
- What is true: `docs/audits/2026-11-05-codebase-audit.md:31` "It is not committed yet." and `:65` "Nothing is
  committed yet."; `git log` shows e4a1eaa and 3c01b05.
- Files: Modify `docs/audits/2026-11-05-codebase-audit.md:31,65`.
- Change: `:31` "It is not committed yet." → "It was committed in e4a1eaa."; `:65` "Nothing is committed yet."
  → "It was committed in e4a1eaa, and the Cloudinary finish in 3c01b05."
- Safety net / Run: none. Behaviour change: none. Needs Kevin: no.
- Implementer: Sonnet. Effort: S
- Touches the same files as: none.

### DC-11 — CONFIRMED — low — do now (comment only)
- What is true: `storeToken` (`lib/instagram.js:197`) has no production caller; 3 integration files use it
  as a seed helper. The comment at `:209` ("storeToken above is the deliberate re-seed path") is stale:
  the re-seed CLI runs `STORE_TOKEN_SQL` (`scripts/instagram-token.mjs:21`).
- Files: Modify `lib/instagram.js:209`.
- Change: `` storeToken above is the deliberate re-seed path and overwrites whatever is `` →
  `` STORE_TOKEN_SQL above (run by `npm run instagram:token`) is the deliberate re-seed path and overwrites whatever is ``.
  Keep `storeToken` and its export (the tests need it).
- Safety net / Run: lint. Behaviour change: none. Needs Kevin: no.
- Implementer: Sonnet. Effort: S
- Touches the same files as: none.

### RM-3 — CORRECTED (scope) — low — defer
- What is true: the listed areas lack unit tests (`AGENTS.md:209-211`). But a characterization test is
  needed only before a change, and of the confirmed items only RM-9 touches one of them (its tests are in
  RM-9). **Dropped:** the "pure moves" of `nowplaying`/`toptracks`/`bookshelf` mappings into lib (moving
  untested code to make it testable, with no change planned) and extracting `Window.tsx` resize maths.
- Files (backlog, each independent): Create `tests/media-probe.test.mjs`, `tests/image-resize.test.mjs`,
  `tests/blob-store.test.mjs`, `tests/mdx.test.mjs`; for windowManager, Modify
  `tests/helpers/resolve-extensionless.mjs` (retry `.ts` after `.js`) and Create `tests/desktop-window-manager.test.mjs`.
- Change: as the auditor wrote, with these fixes: test blob-store paths through `pathnameFor`, not
  `folderFor` (DC-2 un-exports it); in mdx tests `process.chdir` into a `mkdtemp` folder (safe: one
  process per file, confirmed above).
- Safety net: these are it. Run: `npm run test:unit`, all pass. Behaviour change: none (tests only).
- Needs Kevin: no.
- Implementer: Sonnet per file (Opus for media-probe/image-resize, which feed the Blob upload path). Effort: S each
- Touches the same files as: RM-1 (new unit files must sit in `tests/` or `tests/admin/` to be picked up).

### RM-5 — CORRECTED — low — do now
- What is true: re-ran `tsc --checkJs` (strict, repo tsconfig) on a clean copy over `lib/admin/{format,messages,client,limits}.js`,
  `lib/site.js`, `lib/fetcher.js`: **17 errors**, as reported, except fetcher's are `:5` (implicit any `url`)
  and `:10` (`status`). **Correction:** applying the auditor's fix (`Record<string,string>` on lookup
  tables) leaves 4 new errors at `messages.js:125,143` (scratch-copy lines 129,147): `spotifyBadge`/`runStatusBadge` promise
  `colorPalette: "green"|"red"|…` but their tables infer `string`, a real unchecked JSDoc claim the TSX
  relies on. With the edits below, the scoped `checkJs` run **and** the project `tsc --noEmit` are clean,
  and `tests/admin/*.test.mjs` + `tests/fetcher.test.mjs` pass (38/38), all verified on the scratch copy.
- Files: Modify `lib/admin/format.js`, `lib/admin/messages.js`, `lib/admin/client.js`, `lib/admin/limits.js`,
  `lib/site.js`, `lib/fetcher.js`, `AGENTS.md:11-12`.
- Change:
  - First line of all six files: `// @ts-check`
  - `format.js`: above `const DATE_OPTIONS` (:6) add `/** @type {Intl.DateTimeFormatOptions} */`; above
    `const isValidDate` (:19) add `/** @param {string | null | undefined} iso */`; above `const counted` (:76)
    add `/** @param {number} n @param {string} word */`.
  - `messages.js`: above `const SIGN_IN_ERRORS` (:17) add `/** @type {Record<string, string>} */`; replace the
    line above `const lookup` (:53, keep its `//` comment) by adding
    `/** @template T @param {Record<string, T>} table @param {unknown} key @returns {T | undefined} */`
    (multi-line form is fine); above `const plural` (:56) `/** @param {number} n @param {string} word */`;
    above `const SPOTIFY_BADGES` add
    `/** @typedef {{ label: string, colorPalette: "green" | "red" | "orange" | "gray" | "blue" }} Badge */` and
    `/** @type {Record<string, Badge>} */`; above `const RUN_STATUS_BADGES` add `/** @type {Record<string, Badge>} */`;
    above `function deferredTail` and `function runTail` add `/** @param {SyncSummary} body */`; before
    `let status = "warning";` (:244) add `/** @type {"success" | "warning" | "error"} */`; above
    `const blobCheckPassed` and `const resizeCheckPassed` add `/** @param {string} text */`.
  - `fetcher.js`: add ` * @param {string} url` to the JSDoc above `fetcher`; `:9` becomes
    `const error = /** @type {Error & { status?: number }} */ (new Error(\`Request to ${url} failed with ${res.status}\`));`
    (a JSDoc cast, not the auditor's `Object.assign`, so the emitted JS is unchanged).
  - `AGENTS.md:11-12` → `` Plain ESM JavaScript for `lib/`, `pages/api/` and `scripts/` (with `checkJs` off; the six modules client code imports, `lib/admin/{format,messages,client,limits}.js`, `lib/site.js` and `lib/fetcher.js`, opt in with `// @ts-check`). ``
- Safety net: `tests/admin/{client,dashboard-messages,format,messages}.test.mjs`, `tests/fetcher.test.mjs`, tsc.
- Run: `npx tsc --noEmit` clean; `npm test` 347 pass; `npm run lint` clean.
- Behaviour change: none (comments and one JSDoc cast).
- Needs Kevin: no.
- Implementer: Sonnet. Effort: S
- Touches the same files as: DC-7 (AGENTS.md).

### RM-9 — CORRECTED — low — do now
- What is true: `encodeCursor`/`decodeCursor` (`pages/api/snapshots/index.js:4-40`) parse an untrusted query
  value and have no unit test; `tests/integration/snapshots-route.test.mjs:88-100` covers only a valid
  round trip. **Correction:** `tests/snapshots.test.mjs` tests only `toSnapshotPost` (3 tests); `clampInt`,
  `rejectUnlessGet` and `UUID_REGEX` have no unit tests either. After the move, `UUID_REGEX`'s only user is
  inside `lib/snapshots.js`.
- Files: Modify `lib/snapshots.js`, `pages/api/snapshots/index.js:2-40`, `tests/snapshots.test.mjs`.
- Change:
  - Move both functions **byte for byte** into `lib/snapshots.js` after `clampInt`, as
    `export function encodeCursor(cursor)` and `export function decodeCursor(rawCursor)`; delete
    `index.js:4-40`. `index.js:2` →
    `import { SNAPSHOTS_CACHE_HEADER, clampInt, decodeCursor, encodeCursor, rejectUnlessGet, toSnapshotPost } from "../../../lib/snapshots";`
  - `lib/snapshots.js:10` drop `export` from `UUID_REGEX` (no importer left; same policy as DC-2).
  - Add to `tests/snapshots.test.mjs` (import `clampInt, decodeCursor, encodeCursor`):
    - "encodeCursor is the base64url of the cursor's JSON": equals `Buffer.from(JSON.stringify(c)).toString("base64url")`.
    - "decodeCursor round-trips encodeCursor and normalizes postedAt to ISO": `{id: POST_ROW.id, postedAt: "2024-06-01T08:00:00-04:00"}` → `{id, postedAt: "2024-06-01T12:00:00.000Z"}`.
    - "decodeCursor returns null for anything else": `undefined`, `""`, `"%%%"`, encoded `null`, `42`, `[]`,
      `{id: 1, postedAt: "x"}`, `{id: "not-a-uuid", postedAt: valid}`, `{id: POST_ROW.id, postedAt: "not a date"}`,
      and a non-JSON base64url string (`Buffer.from("{").toString("base64url")`).
    - "clampInt falls back on junk and clamps to its range": `("abc",…)`→fallback, `(undefined,…)`→fallback,
      `("100",{min:3,max:12,fallback:6})`→12, `("1",…)`→3.
- Safety net: the integration pagination test (route + cursor) and the new unit tests.
- Run: `npm test` → 347 + the new tests pass; lint, tsc clean.
- Behaviour change: none (same functions, same import graph for the route).
- Needs Kevin: no.
- Implementer: Sonnet. Effort: S
- Touches the same files as: DC-2 (lib/snapshots.js).

### RM-10 — CONFIRMED (facts only; the merged spec belongs to SEC-6)
- Raw Error object logged (stack, pg `detail`, hosts): `pages/api/snapshots/index.js:125`,
  `pages/api/bookshelf.js:149` (its comment :145-148 says the error names hosts and addresses).
- Raw, unredacted `error.message`: `lib/instagram-sync.js:679` (the same message is stored at :680 but is
  redacted on write, `lib/sync-runs.js:135`).
- Unredacted `String(error)`: `lib/macos.ts:154` (build/ISR-time feed fetch).
- `redact(error?.message)` (redacted, drops name/code): `lib/spotify.js:122,153`,
  `scripts/spotify-reauth.mjs:205,294`.
- CLI raw `err.message`/`error.message`: `scripts/db-apply.mjs:126,143`, `scripts/test-db.mjs:242`,
  `scripts/instagram-token.mjs:130`. (`scripts/spotify-reauth.mjs:306` logs the OAuth `error` query value,
  not an Error; `:330` an error from `spotify-oauth.js`, which by design carries no secret.)
- Everything else (17 sites) already uses `describeError`: `lib/admin/guard.js:67,92,138`,
  `lib/admin/instagram-sync-route.js:49,113,152`, `lib/admin/spotify-reconnect.js:67,154`,
  `lib/admin/status.js:194,206`, `lib/auth.js:113,176`, `lib/db.js:55`, `lib/instagram-sync.js:369`,
  `pages/admin/index.tsx:23`, `pages/api/cron/sync-instagram.js:82`.
- No test pins the five non-CLI lines (`git grep` of the prefixes in tests: none).

### RM-11 — CORRECTED — low — defer
- What is true: "36 hours" in `components/admin/InstagramCard.tsx:95,97` mirrors `CRON_OVERDUE_MS = 36 * 3_600_000`
  (`lib/admin/status.js:19`), the M4 class of drift. **Corrected:** the two domain literals are not worth
  touching: `SITE_HOST` (`lib/admin/owner.js:8`) is a pinned identity value that `tests/admin-owner.test.mjs:16`
  asserts literally and the admin gate compares against, and `SPOTIFY_ADMIN_REDIRECT_URI`
  (`lib/spotify-oauth.js:15`) must match the URI registered at Spotify byte for byte.
- Files: Modify `lib/admin/limits.js`, `lib/admin/status.js:19`, `components/admin/InstagramCard.tsx:95,97`.
- Change: `limits.js` add `/** The daily cron counts as missed after this long without a run. */ export const CRON_OVERDUE_HOURS = 36;`
  `status.js` import it and `const CRON_OVERDUE_MS = CRON_OVERDUE_HOURS * 3_600_000;`. InstagramCard imports
  it from `../../lib/admin/limits` (allowed by the DC-7 rule text) and renders each string as **one**
  template literal so React emits one text node, e.g. `<Alert.Title>{\`No cron run in ${CRON_OVERDUE_HOURS} hours\`}</Alert.Title>`
  (JSX `in {X} hours` would add `<!-- -->` markers to the SSR HTML).
- Safety net: `tests/integration/admin-status.test.mjs` (`cronOverdue`); the card copy has no test and /admin
  is a 404 locally, so the card is checked by reading the diff.
- Run: `npm test`, lint, tsc clean; `npm run test:integration` if the local DB is up.
- Behaviour change: none (same strings).
- Needs Kevin: no.
- Implementer: Sonnet. Effort: S
- Touches the same files as: DC-7 (AGENTS.md client-import rule).

---

## Refuted / not worth it

- **DC-9** (`publicId` holds a Blob pathname): true, but it is a field of the public `/api/snapshots` body; renaming changes the response. The alt-text fallback is the public-pages audit's call.
- **DC-10, DC-12, DC-14** (test-only exports, same-file types, vendored Chakra snippets): keep, as the auditor says; they are test seams or generated code (2026-11-05 L10).
- **DC-15** (`recently-played` in tests): live until the Spotify reconnect due by 2027-03-21.
- **RM-4** (derive admin types from lib): `AdminEvent` is used only inside `AuditRow`, and `activityLabel` falls back to `String(event)`, so drift has no effect; the `SyncSummary` typedef is a minimal "fields I read" parameter type, not a drifted copy; the route's object literal stays untyped either way, so the change would not close the gap. The real JSDoc lie it hints at is fixed by RM-5.
- **RM-6** (normalize twice): `normalizePosts` is one deterministic function called twice on the same ≤50 posts; nothing has to be kept in step. The module split moves code in the lease/sync path for one unit test's import chain.
- **RM-7** (integration helper): every file already ends its pool; the cost is hypothetical, and `restart identity` could change ids that tests check.
- **RM-8** (move the test-DB guard into scripts/): the guard protects production; the test's copy of the message is an independent expectation, which is what a test should hold; under RM-1 the file's 5 s no longer serializes the run. Its one real item (the unused `OTHER_PROJECT_PORTS` export) is in DC-2.
- **RM-12** (lease SQL into job-locks): misreads AGENTS.md, which gives job-locks only "the lock names and the one claim query"; the fenced renew/release and the deliberately unfenced panel release differ on purpose, and a shared `releaseLock(db, name, token = null)` makes forgetting the fence silent.
- **RM-13** (`hasTrack` in NowPlaying): the sidebar's `data?.songUrl` checks are the hook's own `!!data?.songUrl`; untested UI that cannot be checked locally with a song playing.
- **RM-14** (`Intl` for `shortUTCDate`): output then depends on the browser's ICU at hydration, and invalid dates throw instead of rendering; no cost removed.
- **RM-15**: re-proposes removing the "seen" set that 2026-11-05 M2 kept deliberately (see the DC-3 block's decision).
- **RM-17** (comments): the Cloudinary comparisons in `blob-store.js:3-5` and `media-probe.js:3-6` explain why the code measures bytes itself; the rest is cosmetic churn in untested files.
- Auditor's own "Not worth it" list: agreed throughout; none of it re-proposes a 2026-11-05 refuted item.
