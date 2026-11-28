# Task 4: method and query guard for the cached routes (SEC-2, with SEC-8's timeout)

Status: DONE

## What I implemented
- `lib/api-guard.js` (new, no imports): `rejectUncacheable(req, res, { allowedQuery = [] } = {})`, verbatim from
  the SEC-2 block. Non-GET/HEAD gets 405 with `Allow: GET, HEAD`; any query key not in `allowedQuery` gets 400.
  Returns `true` after sending.
- `pages/api/toptracks.js`: `handler(_, res)` became `handler(req, res)`, first line
  `if (rejectUncacheable(req, res)) return;`. Whitespace only otherwise: the trailing `res.setHeader`/`return`
  lines left by Task 3 at 4-space indent are now 2-space, the blank line before the closing brace is gone, and
  the file ends with a newline.
- `pages/api/bookshelf.js`: the block's two guard lines first in the handler (before the `feedUrl` check):
  `rejectUncacheable(req, res, { allowedQuery: ["limit"] })` and the `/^(all|[1-9]\d{0,2})$/` limit check
  (400 `{ error: "Bad limit" }`). `new Parser({ timeout: 10_000, customFields: … })` (SEC-8's do-now part).
- `/api/nowplaying` and `/api/snapshots`: untouched.

## Step 1 stop gate
`git grep -n -E "api/(toptracks|bookshelf)" -- components pages lib`:
```
components/TopTracks.tsx:18:    const { data, error } = useSWR("/api/toptracks", fetcher);
components/pages/Bookshelf.tsx:90:  const { data, error } = useSWR<BookshelfResponse>("/api/bookshelf?limit=all", fetcher, {
pages/api/bookshelf.js:150:    console.error("[api/bookshelf]", describeError(error));
pages/api/toptracks.js:42:    console.error("[api/toptracks]", describeError(error));
```
Exactly the expected callers (SWR fetches are GET; no query on toptracks, only `limit=all` on bookshelf); the
route hits are log prefixes. Passed.

## TDD evidence
RED: `node --test tests/api-guard.test.mjs` before creating `lib/api-guard.js`:
```
  code: 'ERR_MODULE_NOT_FOUND',
  url: 'file:///…/lib/api-guard.js'
✖ tests/api-guard.test.mjs
ℹ tests 1  ℹ pass 0  ℹ fail 1
```
Expected: the module did not exist yet.

GREEN: `node --test tests/api-guard.test.mjs tests/public-api-logging.test.mjs`:
```
✔ POST is refused with 405 and an Allow header
✔ an unknown query key is refused with 400
✔ bookshelf refuses a non-canonical limit before any fetch
✔ the snapshots route logs one redacted string, not the Error
✔ the bookshelf route logs one redacted string
ℹ tests 5  ℹ pass 5  ℹ fail 0
```
(Run bare, node prints the repo's usual MODULE_TYPELESS_PACKAGE_JSON warning for `lib/*.js`; `npm test`
disables it, so the suite output is clean.)

## Full checks
- `npm run lint`: clean. `npx tsc --noEmit`: clean (no output).
- `npm test` (test DB present): unit 352 pass / 0 fail (baseline 349 + 3 new); integration 215 pass / 0 fail.

## curl checks on the orchestrator's dev server (hot-reloaded, not restarted)
```
localhost:3000/api/toptracks?x=1              400
-X POST localhost:3000/api/toptracks          405   (headers: Allow: GET, HEAD; body {"error":"Method not allowed"})
localhost:3000/api/toptracks                  200
-I localhost:3000/api/toptracks               200
localhost:3000/api/bookshelf?limit=all        200   ({"configured":false,…} locally)
localhost:3000/api/bookshelf?limit=6a         400
localhost:3000/api/bookshelf?limit=1&limit=2  400
localhost:3000/api/bookshelf?x=1              400
-X POST localhost:3000/api/bookshelf          405
```

## Files changed
- `lib/api-guard.js` (new)
- `tests/api-guard.test.mjs` (new)
- `pages/api/toptracks.js`
- `pages/api/bookshelf.js`
- `docs/audits/2026-11-27-raw/impl/task-04.md` (this report)

## Self-review
- Matches the block: function text verbatim; guard lines verbatim and first; timeout added; nowplaying and
  snapshots untouched. Nothing extra.
- Behaviour change is exactly the block's: non-GET/HEAD → 405, unknown keys → 400, bookshelf `limit` outside
  `all|1..999` → 400 (was clamped; 201–999 still clamp to 200 in `resolveLimit`, unchanged), Goodreads stall
  fails after 10 s with the existing 502.
- Task 3's `public-api-logging` tests still pass (their fake requests carry `method: "GET"`, `query: {}`).
- The bookshelf limit line is one long line, as the block gives it; ESLint accepts it.

## Browser checks not run (for the orchestrator)
- Load `/bookshelf`: the data or the usual no-env state shows, with no 400 for `/api/bookshelf?limit=all` in the
  network list.
- Load `/stats`: top tracks (or the usual not-working state) shows, with no 400 for `/api/toptracks` in the
  network list.

## Concerns
None. (Kevin's SEC-2 items, the Firewall rate-limit decision and the Neon plan check, are outside this task.)
