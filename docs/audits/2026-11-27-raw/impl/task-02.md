# Task 2 (RM-9): move the snapshots cursor helpers into lib/snapshots.js and unit-test them

Implemented exactly the `verify-code.md` RM-9 CORRECTED block:
- `encodeCursor` and `decodeCursor` moved from `pages/api/snapshots/index.js` into `lib/snapshots.js`,
  right after `clampInt`, as `export function encodeCursor(cursor)` / `export function decodeCursor(rawCursor)`.
  Bodies are byte-identical: `diff` of `git show HEAD:pages/api/snapshots/index.js | sed -n 4,40p` against the
  new `lib/snapshots.js:19-55` (with `export ` stripped) is empty.
- Route import is now verbatim from the block:
  `import { SNAPSHOTS_CACHE_HEADER, clampInt, decodeCursor, encodeCursor, rejectUnlessGet, toSnapshotPost } from "../../../lib/snapshots";`
- `UUID_REGEX` lost its `export`. `git grep UUID_REGEX -- lib pages tests components scripts` finds only
  `lib/snapshots.js:10` (definition) and `:39` (inside `decodeCursor`).
- `tests/snapshots.test.mjs` imports `clampInt, decodeCursor, encodeCursor` and adds the block's four tests with
  the block's names and values: encodeCursor equals `Buffer.from(JSON.stringify(c)).toString("base64url")`;
  decodeCursor round trip of `{id: POST_ROW.id, postedAt: "2024-06-01T08:00:00-04:00"}` →
  `postedAt: "2024-06-01T12:00:00.000Z"`; decodeCursor null for all ten junk inputs (`undefined`, `""`, `"%%%"`,
  encoded `null`, `42`, `[]`, `{id: 1, postedAt: "x"}`, `{id: "not-a-uuid", postedAt: valid}`,
  `{id: POST_ROW.id, postedAt: "not a date"}`, base64url of `"{"`); clampInt `"abc"`→6, `undefined`→6,
  `"100"`→12, `"1"`→3 with `{min: 3, max: 12, fallback: 6}`. The non-string inputs (`null`, `42`, `[]`, objects)
  are passed through `encodeCursor`, as the block's "encoded" wording implies for them.

## TDD evidence
- RED: `node --test tests/snapshots.test.mjs` after adding the tests, before the move:
  `SyntaxError: The requested module '../lib/snapshots.js' does not provide an export named 'decodeCursor'`;
  `tests 1, pass 0, fail 1`. Expected: a missing named import fails the whole file (plan Step 1).
- GREEN: same command after the move: `tests 7, pass 7, fail 0` (3 existing + 4 new).

## Full checks
- `npm run lint`: clean. `npx tsc --noEmit`: clean.
- `npm test` (local test DB present): unit 347 pass / 0 fail (343 + 4), then integration 215 pass / 0 fail.
- `npm run db:test -- reset && npm run test:integration`: 215 pass / 0 fail. `/api/snapshots (integration)`:
  "returns every slide with each post" and "keyset pagination still pages through in order" both pass;
  `tests/integration/snapshots-route.test.mjs` unchanged (`git diff --quiet HEAD` on it).

## Files changed
- `lib/snapshots.js`, `pages/api/snapshots/index.js`, `tests/snapshots.test.mjs`, this report.

## Self-review
- Complete against the block; nothing extra. Behaviour change: none (same function bodies; `Buffer` is a Node
  global in both places; the route's import graph is unchanged since it already imported `lib/snapshots`).

## Browser / preview checks not run
- None required by the brief or block (no rendered output change).
- Informational: `curl http://localhost:3000/api/snapshots?limit=3` (with and without a junk cursor) on the
  orchestrator's preview returns 500 `{"error":"Failed to load snapshots"}`, the handler's own catch-block body.
  That shows the route module loads and runs, but the query fails in the preview (no reachable DB there), so it
  says nothing either way about pagination. I did not compare it with the pre-change code. The orchestrator may
  want to confirm the preview returned the same 500 before this task.

## Concerns
- None.
