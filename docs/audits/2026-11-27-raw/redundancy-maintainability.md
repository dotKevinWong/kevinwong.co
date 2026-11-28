# Redundancy, complexity and maintainability audit (raw), 2026-11-27

**Summary**
1. 17 findings: 4 medium, 13 low, plus a "Not worth it" list. None of the 2026-11-05 items is re-reported; several below are what those fixes left half-done (L13, L27, L31, L35, M2/M3, L30).
2. Most valuable: RM-1 (run the unit tests in parallel), RM-2 (there is no CI at all), RM-3 (the characterization tests tomorrow's refactor needs), RM-4 (admin JSON types written three times by hand).
3. Slow suite: the "30 minutes" does not reproduce (the memory note dated today already says about 40 s). The real cost is `--test-concurrency=1` forcing 44 files through one process at a time, and `tests/test-db.test.mjs` spawning about 16 Node child processes (5.0 s measured). Nothing in the code sleeps for long.
4. The TS/JS boundary is the main maintainability gap: TSX trusts JSDoc in `lib/admin/*.js` that no tool checks (17 errors when checked), and the admin types mirror `lib/` by hand.
5. Timing: 3 of the allowed 5 files were timed. Two more timings were refused by the permission classifier, so the parallel-run saving in RM-1 is estimated, not measured.

---

### RM-1. `npm test` runs every unit file one at a time for the sake of the integration suites
- Severity: medium     Kind: tests
- Where: `package.json:10` (`"test"`) and `:11` (`"test:integration"`). The flag dates from the first test commit, 9c1912a, and no reason is recorded.
- Evidence: `--test-concurrency=1` over `"tests/**/*.test.mjs"` runs 26 unit files and 18 integration files in series, each in a fresh Node process. Timed single files: `tests/test-db.test.mjs` 4.98 s, `tests/admin-spotify-reconnect.test.mjs` 2.34 s, `tests/auth.test.mjs` 2.18 s. The memory note `shell-node-and-git-push.md:13` records the whole run at about 40 s on 2026-11-27, and says the earlier "30 minutes" did not reproduce. Nothing in `tests/` waits longer than 50 ms (`setTimeout` at `auth.test.mjs:163`, `integration/admin-sign-in.test.mjs:25` and `integration/auth-sign-in-request.test.mjs:48`). Only the integration suites need to run in series: they share one database and each calls `resetSchema()`. The unit files share nothing. They bind no ports, use `mkdtemp` for files, and get their own process each, so changes to `process.env` stay isolated. The machine has 10 cores.
- Why it matters: the loop agents run after every change ("run `npm test`, lint and tsc") pays for the integration suites' constraint on every run. Each of those runs costs about 40 s where roughly 10 s should do.
- Fix: split the glob.
  ```json
  "test:unit": "node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test \"tests/*.test.mjs\" \"tests/admin/**/*.test.mjs\"",
  "test": "npm run test:unit && node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test --test-concurrency=1 \"tests/integration/**/*.test.mjs\"",
  ```
  `test:integration` stays as it is. Update AGENTS.md's command table, which also says "about 340" tests (now 347).
- Behaviour change: none to the product. `npm test` still runs and skips the same tests. `tests/smoke.test.mjs` still sees the warning flag.
- Safety net: the suite itself. Compare the pass/skip counts before and after.
- Effort: S     Risk: low     Confidence: high (about the cause). The size of the saving is an estimate.

### RM-2. There is no CI: lint, typecheck and tests run only when someone remembers
- Severity: medium     Kind: tooling
- Where: there is no `.github/` folder. The Vercel build runs only `next build`, which does a typecheck. Next 16 no longer lints during the build.
- Evidence: AGENTS.md "Rules for changes" makes lint, `tsc` and `npm test` the gate for every refactor, but nothing enforces it. TODO.md (Housekeeping) already expects GitHub to flag advisories for Better Auth.
- Why it matters: tomorrow's refactor session and every later one rely on agents running the checks by hand. One missed run ships a broken test or lint rule to `main`, and Vercel deploys it anyway.
- Fix: add one workflow, `.github/workflows/ci.yml`, on push and pull_request. It runs `actions/setup-node` with `node-version-file: .nvmrc`, then `npm ci`, `npm run lint`, `npx tsc --noEmit` and `npm run test:unit` (RM-1). The integration tests skip without `TEST_DATABASE_URL`. A later step could add a `postgres` service on port 55432 with a `kw_test` database, which `tests/helpers/db.mjs` already accepts. The workflow needs no secrets.
- Behaviour change: none.
- Safety net: n/a.
- Effort: S     Risk: low     Confidence: high

### RM-3. The characterization tests that make tomorrow's refactors safe (cheapest per area)
- Severity: medium     Kind: tests
- Where: the areas AGENTS.md lists as untested, plus `lib/instagram.js`, which only the DB-backed integration suites cover (`tests/integration/instagram-token.test.mjs`), so `npm test` without Docker never exercises it.
- Evidence and fix, in order of value per hour:
  - **`components/desktop/windowManager.ts`** (232 lines, a pure reducer plus geometry). Node 24 already imports `.ts` (see `tests/macos.test.mjs:3`), but `windowManager.ts` imports `./util` with no extension. Extend `tests/helpers/resolve-extensionless.mjs` to try `.ts` after `.js`. Then `tests/desktop-window-manager.test.mjs` can drive `wmReducer` through open → focus → minimize → phaseEnd → restore → close, and check `clampFrame`, `defaultFrame` and `zoomFrame`. While there, the resize maths inside `Window.tsx:195-220` (`onResizeStart`) can move to a pure `resizeFrame(start, dir, dx, dy, minSize, bounds, menubarH)` in `windowManager.ts` and be tested the same way.
  - **`lib/media-probe.js`** (`probeMedia(buf)`, pure). Generate 1×1 JPEG, PNG, WebP and GIF buffers with `sharp` inside the test (it is a dependency already), add a hand-built `ftypheic` header and a minimal MP4 (`ftyp` + `moov/mvhd` + `trak/tkhd`). Assert `{kind, format, ext, mime, width, height}`, and that garbage (an HTML error page) throws.
  - **`lib/image-resize.js`**. Cover `needsResize` as a table (jpeg in bounds → false, png → true, missing size → true, 1441 wide → true). Then run `resizeForWeb` on a `sharp`-made 4000×3000 PNG with alpha and assert a 1440×1080 JPEG, then on a 1000×1000 image and assert it is not enlarged.
  - **`lib/blob-store.js`**. `folderFor` and `pathnameFor` are pure. `downloadMedia` takes `tests/helpers/fetch-stub.mjs`: cover a non-2xx response, a declared content-length over the limit, and an actual size over the limit. Leave `uploadToBlob` to the existing integration path.
  - **`lib/mdx.js`**. `process.chdir()` into a `mkdtemp` folder with `posts/a.mdx`, `posts/b.mdx` and a stray `posts/c.md`. Assert `getPostSlugs()` (only `.mdx`), the defaults `getPost()` fills in, and `getAllPosts()` sorted newest first. Also check `getPostSlugs()` → `[]` when `posts/` is missing. Each test file runs in its own process, so `chdir` is safe.
  - **`pages/api/snapshots/index.js`**. See RM-9: once the cursor codec moves to `lib/snapshots.js`, it gets unit tests. The SQL is covered by `tests/integration/snapshots-route.test.mjs`.
  - **`pages/api/nowplaying.js`, `toptracks.js`, `bookshelf.js`**. Each handler is a fetch plus a pure mapping. Move each mapping, unchanged, to an exported pure function: `nowPlayingJson(song)` and `topTracksJson(list)` in `lib/spotify.js`, and `bookFromFeedItem(item)` and `resolveLimit(q)` in a new `lib/bookshelf.js`. Test them with recorded JSON and RSS item fixtures, including a local file (`is_local`, no album) and an item with no `bookId`. Moving the code is the only untested step, and it is a pure move.
  - **`components/PhotoPost.tsx`, `NowPlaying.tsx` and the Desktop UI**. There is no DOM test setup, and adding one costs more than it buys. Use the by-hand checklist AGENTS.md already gives (both breakpoints, light and dark, reduced motion), with before and after screenshots.
- Behaviour change: none. Everything above only adds tests, except the pure moves noted.
- Safety net: these are the safety net.
- Effort: M (all of it), S each     Risk: low     Confidence: high

### RM-4. The admin JSON is typed three times by hand, and the copies can drift unnoticed
- Severity: medium     Kind: types
- Where:
  - `components/admin/types.ts:9-10`: `AdminEvent` mirrors `ADMIN_EVENTS` in `lib/admin/audit-log.js:11-19`.
  - `types.ts:2` (`RunStatus`) and `:4` (`trigger`) mirror the check constraints in `sql/006_sync_runs.sql:22,26`.
  - `types.ts:37-40` (`SyncResult`), `lib/admin/instagram-sync-route.js:123-135` (the object the route builds) and `lib/admin/messages.js:195-197` (`@typedef SyncSummary`) describe the same response.
- Evidence: the three descriptions of the panel sync result already differ. The typedef in `messages.js` has `status: string, posts: unknown[]` and no `fetched`, `alreadyPresent`, `blob` or `resize` (`:258` adds those two by hand). `types.ts` says `status: "ok" | "partial" | "skipped"`. The typedef's name, `SyncSummary`, suggests `syncInstagram`'s `summary`, which is a different shape (`inserted`, not `posts`). `messages.js:247` declares a union return type but builds `let status = "warning"` as a plain string. TS trusts the JSDoc, so nothing reports it. The comment at `types.ts:19` shows why these copies exist: importing `lib/` would pull `pg` into the client. A type-only import is erased, so that reason does not apply to types.
- Why it matters: add an admin event or a run status, or change what the route returns, and the client types stay as they were, with no error. M4 in the last audit was the same kind of drift in a different place.
- Fix:
  1. `lib/admin/audit-log.js`: `export const ADMIN_EVENTS = Object.freeze(/** @type {const} */ ([...]))`. In `types.ts`: `import type { ADMIN_EVENTS } from "../../lib/admin/audit-log"` and `export type AdminEvent = (typeof ADMIN_EVENTS)[number]`. Verified in a scratch project with this repo's `tsc` 6.0.3: with the `@type {const}` cast the type is the exact union, without it, `string`.
  2. Rename the typedef in `messages.js` to `PanelSyncResult`, give it every field the route sends and `status: "ok" | "partial" | "skipped"`, and use it on all four functions. `types.ts` then does `export type { PanelSyncResult as SyncResult } from "../../lib/admin/messages"`. TS exports JSDoc typedefs from JS modules.
  3. Leave `RunStatus` and `trigger` hand-written (SQL is their source), but add a comment on each pointing at `sql/006`.
- Behaviour change: none (types only). `npx tsc --noEmit` proves it, and no emitted JS changes.
- Safety net: tsc, plus `tests/admin/dashboard-messages.test.mjs` for `messages.js`.
- Effort: S     Risk: low     Confidence: high

### RM-5. The client-safe `lib/` files' JSDoc is trusted by TSX but never checked
- Severity: low     Kind: types / tooling
- Where: `lib/admin/format.js`, `lib/admin/messages.js`, `lib/admin/client.js`, `lib/admin/limits.js`, `lib/site.js`, `lib/fetcher.js`. `tsconfig.json` has `allowJs` and no `checkJs`.
- Evidence: running `tsc --checkJs --strict` on copies of those six files (in the scratchpad) gives 17 errors:
  - `format.js` (5): `DATE_OPTIONS` (`:6`) widens `year: "numeric"` to `string`, so both `Intl.DateTimeFormat` calls fail to type, and 3 parameters have an implicit `any` (`:19`, `:76`).
  - `messages.js` (10): `:47` indexes `SIGN_IN_ERRORS` with a string, `:247` is the `status` widening from RM-4, and the rest are implicit `any`s on small helpers (`:53`, `:56`, `:200`, `:206`).
  - `fetcher.js` (2): `error.status` is not declared on `Error` (`:10`).
  None of them is a runtime bug today. Each one is a place where the JSDoc a component relies on is unchecked.
- Why it matters: these are the only `lib/` modules that TSX imports for values. The admin dashboard's types are only as right as that JSDoc, and nothing checks the JSDoc.
- Fix: add `// @ts-check` at the top of those six files. Add the missing annotations: `/** @type {Intl.DateTimeFormatOptions} */` on `DATE_OPTIONS`, `@param`s on the small helpers, `/** @type {Record<string,string>} */` on the lookup tables, `/** @type {"success"|"warning"|"error"} */` on `status`, and in `fetcher.js` `Object.assign(new Error(...), { status })`. Do not turn on `checkJs` globally.
- Behaviour change: none. The annotations are comments, except `fetcher.js`, where `Object.assign` keeps the same object and property. `tests/fetcher.test.mjs` covers it.
- Safety net: `tests/admin/{format,messages,dashboard-messages,client}.test.mjs`, `tests/fetcher.test.mjs`, tsc.
- Effort: S     Risk: low     Confidence: high

### RM-6. `runSync` normalizes the API posts twice, a leftover of L35's extraction
- Severity: low     Kind: duplication / structure
- Where: `lib/instagram-sync.js:588` calls `normalizePosts(raw)`, then `:591` calls `selectMissing(raw, existing)`, which calls `normalizePosts(raw)` again at `:561`. Its `invalid` result is thrown away.
- Evidence: every post is normalized twice per run, and the "invalid" list exists in two copies. The comment at `:586-587` is why the first pass exists: the invalid posts must reach the summary before the DB lookup can throw. Also, the module is 685 lines with seven jobs (mapping the API, lazy sharp, media prep, the lease, the insert, recording, orchestration). The unit test `tests/instagram-sync-select.test.mjs` imports it for one pure function, which loads `db.js`, `blob-store.js` (which writes `process.env.VERCEL_BLOB_RETRIES` on import), `instagram.js` and `sync-runs.js`.
- Why it matters: two copies of one decision have to be kept in step, and a unit test pulls in a side-effecting import chain.
- Fix: move the pure mapping to a new `lib/instagram-posts.js`: `kindFor`, `mediaItemsFor`, `normalize`, `SNAPSHOTS_START`, `export normalizePosts(raw)` and `export selectMissing(posts, existingKeys)`. It has no imports except `shortcodeFromPermalink` and `sourceKeyForShortcode`, which could move with it from `lib/instagram.js` (that module would re-export them). `selectMissing` takes the **normalized** posts and returns `{ missing, alreadyPresent, beforeStart }`. `runSync` passes the `posts` it already has. The test calls `selectMissing(normalizePosts(raw).posts, keys)` and asserts `invalid` from `normalizePosts`.
- Behaviour change: none. The summary's `skipped` order is unchanged: invalid first, then before-start.
- Safety net: `tests/instagram-sync-select.test.mjs` (unit). `tests/integration/instagram-sync-runs.test.mjs` (DB) covers the whole run.
- Effort: S     Risk: low     Confidence: high

### RM-7. Eight integration files repeat the same lib-pool setup, and forgetting one line costs 30 s
- Severity: low     Kind: tests
- Where: the `process.env.DATABASE_URL = process.env.TEST_DATABASE_URL` line (or the `withEnv` equivalent) together with `after(async () => { await getDbPool().end(); await db.close(); })`:
  - `instagram-sync-runs.test.mjs:25,90`
  - `instagram-token.test.mjs:11,37`
  - `cron-sync-instagram.test.mjs:16,29`
  - `snapshots-route.test.mjs:12,58`
  - `auth-sign-in-request.test.mjs:16,66`
  - `admin-instagram-sync.test.mjs:27,114`
  - `admin-sign-in.test.mjs:80,89`
  - `admin-auth-route.test.mjs:46,56`

  Nine files also clear their tables before each test by hand, some with `truncate` and some with `delete from` loops: `admin-status.test.mjs:60`, `sync-limits.test.mjs:37`, `sync-runs.test.mjs:28`, `cron-sync-instagram.test.mjs:26`, `instagram-sync-runs.test.mjs:86`, among others.
- Evidence: `lib/db.js:41` sets `idleTimeoutMillis: 30000`. A file that points lib code at the test DB but forgets `getDbPool().end()` keeps its process alive for up to 30 s after the last query. With `--test-concurrency=1` that adds 30 s to the run, silently. Today every file remembers.
- Why it matters: the next integration test copies the boilerplate, and a missed line is invisible except as wall-clock time.
- Fix: in `tests/helpers/db.mjs`, add `testDb({ libPool: true })`. With the DB present it sets `DATABASE_URL` from `TEST_DATABASE_URL`, and its `close()` ends `getDbPool()` before its own pool. Add `db.clear(...tables)`, which runs `truncate <tables> restart identity cascade`. Where a file uses `delete from` rather than truncate, keep it if a test depends on the sequence, as `sync-runs` ids may. Change the eight call sites.
- Behaviour change: none to the product. Check that the integration pass count is identical.
- Safety net: `npm run test:integration` against `kw-test-pg`.
- Effort: S     Risk: low     Confidence: medium. `restart identity` may differ from today's `delete from` in tests that check ids.

### RM-8. `tests/test-db.test.mjs` spawns about 16 Node processes to test pure URL checks, and L31's shared port string is half-done
- Severity: low     Kind: tests / duplication
- Where:
  - `tests/test-db.test.mjs:23-55` (`importHelper`, 12 call sites, one of them looping 4 times)
  - `tests/helpers/db.mjs:7-19` (`TEST_DB_PORT`, `OTHER_PROJECT_PORTS`, the private `notTheTestDatabase`)
  - `tests/test-db.test.mjs:57` (`OTHER_PORTS`, a byte-identical copy of the string)
  - `scripts/test-db.mjs:36` (the same four ports as a `Set`)
- Evidence: 4.98 s for this one file, the slowest measured. `OTHER_PROJECT_PORTS` is exported from `helpers/db.mjs:8`, but nothing imports it any more (`git grep` finds only its definition and its own use). The test cannot import it, because importing `helpers/db.mjs` runs the guard, so the test keeps its own copy. That means the port list exists three times.
- Why it matters: change a port and three places must change. The file is also about an eighth of the serial run.
- Fix: move `notTheTestDatabase(url)` and the port constants to `scripts/test-db.mjs`, which the test already imports: `export const TEST_DB_PORT = 55432`, `export const OTHER_PROJECT_PORTS` (the Set, already there), `export const OTHER_PROJECT_PORTS_NOTE` (built from the Set so the text stays byte-identical), and `export function testDatabaseProblem(url)`. `helpers/db.mjs` imports them. Cover the URL cases (remote, host override, wrong port, each loopback spelling) in-process, and keep about 4 spawn tests for the import-time wiring: a remote URL refused, none loads, the env-file precedence, `REQUIRE_TEST_DB`.
- Behaviour change: none. The refusal messages are byte-identical, and the existing assertions check them.
- Safety net: `tests/test-db.test.mjs` itself (unit, no DB).
- Effort: S     Risk: low     Confidence: high

### RM-9. After 3c01b05, `lib/snapshots.js` holds one route's helpers while the route keeps the untested part
- Severity: low     Kind: structure / tests
- Where: `lib/snapshots.js:10-17, 54-67` (`UUID_REGEX`, `clampInt`, `rejectUnlessGet`, each with one consumer now). `pages/api/snapshots/index.js:4-40` (`encodeCursor` and `decodeCursor`, 37 lines, untested).
- Evidence: the module was made so the two routes could share helpers. 3c01b05 deleted the second route, so the pure helpers stay in `lib/` (and `tests/snapshots.test.mjs` tests them) while the cursor codec, which parses untrusted input, sits in the route with no unit test.
- Why it matters: the boundary no longer follows a reason. The riskiest pure code in the route is the one piece without a test.
- Fix: move `encodeCursor` and `decodeCursor` into `lib/snapshots.js` as exports, and import them in the route. Add tests to `tests/snapshots.test.mjs`: a round trip, non-base64 input, JSON that is not an object, an id that is not a UUID, an unparsable date, and a date normalized to ISO.
- Behaviour change: none.
- Safety net: `tests/snapshots.test.mjs` (unit), `tests/integration/snapshots-route.test.mjs` (pagination with DB).
- Effort: S     Risk: low     Confidence: high

### RM-10. Errors are logged four ways, two of which break the "never log raw errors" rule
- Severity: low     Kind: duplication
- Where:
  - `describeError(error)`: most call sites.
  - `redact(error?.message)`: `lib/spotify.js:122, 153`.
  - Raw `error.message`: `lib/instagram-sync.js:679`.
  - The raw Error object: `pages/api/snapshots/index.js:125` and `pages/api/bookshelf.js:149`. These print the stack and, for pg, `detail`. The comment at `bookshelf.js:145-148` admits the error carries hosts and addresses.
- Evidence: AGENTS.md "Rules for changes" says "Never log tokens, secrets or raw errors. Use `redact` and `describeError`."
- Why it matters: four idioms for one job. The two public routes log what the rule forbids, and a pg error there can include a connection string.
- Fix: use `describeError(error)` at all five call sites. `lib/redact.js` already exports it.
- Behaviour change: log text only. HTTP status, headers and body are unchanged. No test pins these lines (`git grep` finds none).
- Safety net: `tests/redact.test.mjs` covers `describeError`, and `tests/spotify.test.mjs` exercises the two spotify paths.
- Effort: S     Risk: low     Confidence: high

### RM-11. Hard-coded mirrors that M4 and L27 missed
- Severity: low     Kind: duplication
- Where:
  - "36 hours" in `components/admin/InstagramCard.tsx:95, 97` mirrors `CRON_OVERDUE_MS = 36 * 3_600_000` in `lib/admin/status.js:19`.
  - `SPOTIFY_ADMIN_REDIRECT_URI = "https://www.kevinwong.co/api/admin/spotify/callback"` (`lib/spotify-oauth.js:15`) repeats `SITE_ORIGIN` (`lib/site.js:2`).
  - `SITE_HOST = "www.kevinwong.co"` (`lib/admin/owner.js:8`) repeats it again.
- Evidence: the same class of drift as M4 (a client copy of a server constant).
- Why it matters: change the overdue window and the alert lies. A domain change has to find three literals.
- Fix: add `CRON_OVERDUE_HOURS = 36` to the import-free `lib/admin/limits.js`. `status.js` builds `CRON_OVERDUE_MS` from it, and `InstagramCard` interpolates it. Write `SPOTIFY_ADMIN_REDIRECT_URI = \`${SITE_ORIGIN}/api/admin/spotify/callback\`` and `SITE_HOST = new URL(SITE_ORIGIN).host`.
- Behaviour change: none. The strings are identical.
- Safety net: `tests/spotify-oauth.test.mjs`, `tests/admin-owner.test.mjs`, `tests/admin-guard.test.mjs` (host check), `tests/integration/admin-status.test.mjs` (`cronOverdue`). The card copy is checked by hand.
- Effort: S     Risk: low     Confidence: high

### RM-12. Lease renew and release SQL sits outside `lib/job-locks.js`, which AGENTS.md says owns it
- Severity: low     Kind: duplication / structure
- Where: `lib/instagram-sync.js:243-249` (renew, fenced) and `:255-258` (release, fenced). `lib/admin/sync-limits.js:101` (release, unfenced) and `:88-92` (the read of a held slot's wait).
- Evidence: AGENTS.md says "The lock names and the one claim query live in `lib/job-locks.js`". The release statement exists twice with and without the fence: `update job_locks set locked_until = 'epoch' where name = $1 [and locked_until = $2::timestamptz]`.
- Why it matters: a change to how `job_locks` is written (the next fencing fix, say) has to find three files.
- Fix: add `renewLock(db, name, interval, token)` (returns the new token or null) and `releaseLock(db, name, token = null)` to `job-locks.js`. Keep each SQL string byte-identical to today's. `renewLease` and `releaseLease` become wrappers, and `releasePanelImportSlot` calls `releaseLock(db, PANEL_IMPORT_SLOT)`.
- Behaviour change: none.
- Safety net: integration only: `tests/integration/sync-limits.test.mjs` and `instagram-sync-runs.test.mjs` (lease fencing). Run `npm run test:integration`.
- Effort: S     Risk: low     Confidence: high

### RM-13. `NowPlaying.tsx` re-derives what `useNowPlaying` already returns (M3 left half-done)
- Severity: low     Kind: duplication
- Where:
  - `components/NowPlaying.tsx:79-157`: `data?.songUrl` appears 8 times, although the hook returns `hasTrack` (`components/hooks.ts:62`).
  - The album art fallback `(<has track> && albumImageUrl) || "/album.png"` is written 5 times: `NowPlaying.tsx:101, 133` and `desktop/SpotifyApp.tsx:219, 260` (used twice).
- Evidence: SpotifyApp uses `hasTrack`, and the sidebar does not.
- Why it matters: the "is there a track" rule lives in two forms, so changing it (say, to also require `title`) needs edits in two styles.
- Fix: return `art: (hasTrack && data?.albumImageUrl) || "/album.png"` from `useNowPlaying`. Use `hasTrack` and `art` in `NowPlaying.tsx`. The collapsed branch's `data.albumImageUrl || "/album.png"` inside the `songUrl` guard is the same value.
- Behaviour change: none.
- Safety net: none. This UI is untested: check the sidebar (expanded and collapsed) and the Spotify window by hand, with a song playing and with none.
- Effort: S     Risk: low     Confidence: high

### RM-14. `lib/formatter.js` hand-rolls a date format `Intl` already gives, under a misleading name
- Severity: low     Kind: duplication / naming
- Where: `lib/formatter.js:1-26` (`shortUTCDate`, a 12-entry month table), used by `components/pages/Blog.tsx:54` and `pages/blog/[id].tsx:81`. `lib/admin/format.js:6,13` builds the same format with `Intl` (en-US, UTC, short month).
- Evidence: for a valid date, both produce "Oct 1, 2026". The module name says "formatter" but it holds one function. It also uses tab indentation, unlike its neighbours.
- Why it matters: small, but two implementations of one format.
- Fix: write `tests/formatter.test.mjs` with 3 dates first. Then reimplement as `const SHORT_UTC = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" })`, with the body `SHORT_UTC.format(new Date(payload))`. Optionally rename the file to `lib/dates.js`.
- Behaviour change: none for valid dates. For an invalid date the old output is "undefined NaN, NaN" and the new code throws. Every input is a post's front-matter date at build time.
- Safety net: the new test, and `next build` output for /blog.
- Effort: S     Risk: low     Confidence: high

### RM-15. PhotoPost keeps state that only imitates the per-slide fetching M2 removed
- Severity: low     Kind: complexity
- Where: `components/PhotoPost.tsx:47-82` (`initialSeen`, `seenPositions`, the `shownMedia` reset at render time, `newlySeen`) and `:65-68, 170` (`mediaByPosition`, `Math.max(props.mediaCount, props.media.length)`, `Boolean(mediaByPosition[index])`).
- Evidence: the comment at `:47-49` says the "seen" set reproduces which dots used to be fetched. Every slide now arrives with the list (`pages/api/snapshots/index.js:107`), and `mediaCount` and `slides.length` come from the same `group by`, so the `Math.max` and the hole check are always no-ops.
- Why it matters: about 25 lines of state machine with no purpose but keeping the dot opacity as it was.
- Fix (⚠ behaviour): if Kevin accepts every dot at full opacity, delete `seenPositions`, `initialSeen` and the `setSeenPositions` call, and use `props.media[index]` directly. Keep the `shownMedia` reset, which still restarts the carousel on a new media array.
- Behaviour change: the unvisited dots go from opacity 0.6 to 1. Nothing else changes.
- Safety net: none. Check by hand: wrap-around, dot clicks, video, a single-image post.
- Effort: S     Risk: low     Confidence: high

### RM-16. AGENTS.md's map has drifted from the tree
- Severity: low     Kind: structure
- Where:
  - `AGENTS.md:45` lists the components but not `Card`, `SiteTitle`, `SidebarToggle`, `SidebarContext`, `Emoji` or `navItems`.
  - `:25` lists the helpers but not `cli-fetch-stub`, `fake-blob-env` or `resolve-extensionless`.
  - `:60-61` lists `lib/admin/` without `limits.js` (it appears only further down).
  - `:20` says "about 340 unit tests", and the latest count is 347.
  - "Areas with **no tests**" leaves out that `lib/instagram.js` is covered only by DB-backed tests.
- Why it matters: agents use the map to place new code and choose a safety net.
- Fix: update those lines. Mention the `.ts` resolve hook if RM-3 adds it.
- Behaviour change: none.     Safety net: n/a.
- Effort: S     Risk: low     Confidence: high

### RM-17. Comments that restate code or record history
- Severity: low     Kind: comments
- Where:
  - `lib/mdx.js:26` ("use fs to read the file as a string"), `:57` ("Create a function to get all the posts…"), `:65` ("sort the filtered posts by date…"). The variable `filtered` (`:60`) is a map, not a filter.
  - `pages/api/toptracks.js:24` ("loop through the list and get the data we need"). Its lines 25-42 are also indented 4 spaces in a 2-space file.
  - History that belongs in git: `lib/blob-store.js:3-5` ("unlike Cloudinary…") and `lib/media-probe.js:3` ("Cloudinary used to report these…"). Both can say what they do without the comparison.
- Why it matters: noise in a codebase whose comments otherwise carry constraints, so a reader learns to skip them.
- Fix: delete or reword those lines. Rename `filtered` to `metas`. Re-indent `toptracks.js`. Keep every comment that records a constraint, including PhotoPost's until RM-15 is decided.
- Behaviour change: none.     Safety net: lint, tsc.
- Effort: S     Risk: low     Confidence: high

---

## Not worth it

- **Merge the fetch-and-fallback skeleton of `nowplaying.js` and `toptracks.js`.** It saves about 8 lines in untested routes. Do RM-3's pure mappers instead.
- **Replace `summary.leaseHeld`, `ceilingReached` and `notRecorded` with one enum.** It changes the stored `sync_runs.summary` JSON and the cron's response body.
- **Prettier or a repo-wide reformat.** There are three indentation styles (tabs, 2-space with semicolons, 4-space without), but reformatting churns every file and every blame. Fix files as they are touched.
- **Fold `createSpotifyClient`'s five state variables into a state object.** It is heavily tested (`tests/spotify.test.mjs`) and each variable is documented.
- **Move the per-app `variant`/`minSize`/title from `Desktop.tsx:28-29, 162-185` into `apps.ts`.** That finishes L30, but it is untested UI for about 10 lines.
- **Unify date formatting across /snapshots (New York), /bookshelf (the viewer's locale) and /admin (UTC).** The differences are deliberate or visible.
- **Swap `scripts/load-env.mjs`'s parser for Node's `util.parseEnv`.** It changes parsing, and TODO.md already tracks `@next/env`.
- **Rename `publicId` (it holds `asset_pathname`) in `/api/snapshots`.** It changes the response body.
- **Drop `toRunJson`'s re-normalisation (`lib/admin/status.js:41-57`).** The unit route tests pass partial fake runs, so the output for those would change.
- **One error-code table shared between `spotify-reconnect.js` and `messages.js` `SPOTIFY_ERRORS`.** The client split keeps them apart. At most, add a test asserting each emitted code has a message.
