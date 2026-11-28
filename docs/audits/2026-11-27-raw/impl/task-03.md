# Task 3 (SEC-6): one way to log errors (route, Spotify and sync log lines go through describeError)

Implemented the `verify-security.md` SEC-6 block. Every "before" text was found (by text, not line number):
- `pages/api/snapshots/index.js`: added `import { describeError } from "../../../lib/redact";` (line 2);
  `console.error("[api/snapshots]", error)` → `console.error("[api/snapshots]", describeError(error))`.
- `pages/api/bookshelf.js`: added `import { describeError } from "../../lib/redact";`; same change with
  `"[api/bookshelf]"`. Comment kept and now reads "...so they go to the logs, as one redacted line, rather than the
  response. A 502 ..." (rewrapped to the existing width).
- `pages/api/toptracks.js`: added `import { describeError } from "../../lib/redact";`; the `.map(...)` now runs
  inside `try { tracks = ... } catch (error) { console.error("[api/toptracks]", describeError(error)); return
  res.status(200).json({ is_working: false }); }` with `let tracks;` declared before it. No Cache-Control on the
  catch path. Field access is unchanged (same seven keys, same order, same expressions). The block was reindented
  to 2 spaces as it moved into the try; the four untouched lines after it keep their old 4-space indent. Added one
  comment line in the catch: "A malformed item (no artists, no album) throws a TypeError here."
- `lib/instagram-sync.js`: per-post failure line `..., error.message)` → `..., describeError(error))`
  (`describeError` was already imported). `summary.errors.push({ id: post.shortcode, error: error.message })` is
  untouched.
- `lib/spotify.js`: import `describeError` instead of `redact` (no other `redact` use remains: grep shows only
  the import line); `redact(error?.message)` → `describeError(error)` in both lines ("Could not mark the stored
  token dead:" and "Could not store the rotated refresh token:").
- `lib/redact.js` describeError comment: dropped "Some older log lines don't yet: lib/spotify.js, the public API
  routes and the sync's per-post failures." and the users list now reads "The admin panel (lib/admin/,
  pages/admin/), lib/auth.js, lib/db.js, lib/spotify.js, the public API routes, the Instagram cron route and the
  sync's log lines use it." (The sync's only other console line, the 30-day ceiling `console.warn`, logs no error.)
- After the change, `grep -rn 'console\.\(error\|warn\)' pages/api | grep -v describeError` finds only the cron's
  "CRON_SECRET is not set" line, which logs no error.

Not done (by scope): RM-10's script sites and `lib/macos.ts:154` (they go to TODO.md in Task 38).

## Tests
- `tests/spotify.test.mjs`: "(g4)" expected second argument → `"Error: [spotify] Marking the stored token dead
  timed out"`; "(g5)" → `"Error: [spotify] Storing the rotated refresh token timed out"`.
- New `tests/public-api-logging.test.mjs` (unit, no DB, no third party; imports
  `./helpers/resolve-extensionless.mjs` first; uses `fakeRes`/`withEnv` from `tests/helpers/admin-fakes.mjs`):
  - "the snapshots route logs one redacted string, not the Error": `DATABASE_URL =
    "postgres://kw:pw@127.0.0.1:9/none"` set before the route import; GET with `x-forwarded-for`, `query: {}` →
    500, `{ error: "Failed to load snapshots" }`, one `console.error` call with exactly two args,
    `"[api/snapshots]"` and a string matching `/ECONNREFUSED/`. `after(() => getDbPool().end())`.
  - "the bookshelf route logs one redacted string": `node:http` server on `127.0.0.1:0` answering 500,
    `GOODREADS_RSS_URL = http://127.0.0.1:<port>/feed?key=abc` (via `withEnv`) → 502,
    `{ error: "Failed to load bookshelf" }`, args deep-equal `["[api/bookshelf]", "Error: Status code 500"]`.
    Server closed in `after`.
  - Plan's addition: both fake requests carry `method: "GET"` and `query: {}` (the bookshelf one also
    `headers: {}`).

## TDD evidence
- RED: `node --test --test-reporter=tap tests/spotify.test.mjs tests/public-api-logging.test.mjs` after the test
  edits, before the source edits: `tests 29, pass 25, fail 4`. Failing: the two new tests (snapshots:
  `typeof args[1]` actual `'object'` expected `'string'`; bookshelf: actual args held the Error object) and
  (g4)/(g5) (actual lacked the `Error: ` prefix). Expected: the routes still logged the Error, Spotify still used
  `redact(error?.message)`.
- GREEN: same command after the source edits: `tests 29, pass 29, fail 0`.

## Full checks
- `npm run lint`: clean. `npx tsc --noEmit`: clean.
- `npm test` (local test DB present): unit 349 pass / 0 fail (347 + 2), then integration 215 pass / 0 fail.
- `npm run db:test -- reset && npm run test:integration`: 215 pass / 0 fail (sync suites green;
  `summary.errors` unchanged).
- Extra, throwaway (scratchpad, not committed; `node --experimental-test-module-mocks` with `lib/spotify.js`
  mocked): toptracks good response → 200, same Cache-Control, body JSON byte-identical to the old mapping;
  item with `artists: []` → 200 `{ is_working: false }`, no Cache-Control, log args
  `["[api/toptracks]", "TypeError: Cannot read properties of undefined (reading 'name')"]`.

## Files changed
- `pages/api/snapshots/index.js`, `pages/api/bookshelf.js`, `pages/api/toptracks.js`, `lib/instagram-sync.js`,
  `lib/spotify.js`, `lib/redact.js` (comment), `tests/spotify.test.mjs`, `tests/public-api-logging.test.mjs` (new),
  this report.

## Self-review
- Complete against the block; behaviour change is log text only, plus toptracks' malformed-item path now 200
  `{is_working:false}` instead of a bare 500, as the block states. HTTP bodies/headers on existing paths and DB
  writes unchanged.
- Small extras beyond the block's literal text: the one-line comment in the toptracks catch, and the reindent of
  the moved `.map` block. Neither changes behaviour.
- Test output pristine: `console.error` is mocked in the new tests; no stray logs.

## Browser checks not run
- None are named by the brief or the block. The orchestrator may wish to glance at /bookshelf, /snapshots and
  the /stats top tracks on the preview to confirm they still render (no behaviour change expected on good paths).

## Concerns
- None.
