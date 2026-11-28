# Task 5: Redact the cron route's response body (SEC-1)

**Status:** DONE
**Spec:** `docs/audits/2026-11-27-raw/verify-security.md`, `### SEC-1: CONFIRMED`
**Commit:** `Redact the cron route's response body like its log line`

## What was implemented

`pages/api/cron/sync-instagram.js`, the block's three edits (all "before" texts were present verbatim):

- `:3` `import { describeError } from "../../../lib/redact";` → `import { describeError, redact } from "../../../lib/redact";`
- `:69` `res.status(200).json(summary)` → `res.status(200).json(redact(summary))`; the comment above it now
  says the body is the summary, redacted.
- `:76` (503) and `:83` (500) `detail: error.message` → `detail: redact(String(error?.message ?? ""))`.

Status codes, headers, log lines, `sync_runs` and the CLI are unchanged.

`tests/integration/cron-sync-instagram.test.mjs`, as the block says:

- "a failed sync is logged as its redacted message, never the Error object": expected `detail` is now
  `"[instagram] HTTP 500 code=2 type=OAuthException: Bad request for access_token=[redacted]"`; the comment is
  "The response body is redacted like the log line."; added
  `assert.ok(!JSON.stringify(res.body).includes("IGQVJsecretvalue123"));`.
- "a failed sync whose error has an empty message…": assertion unchanged (`redact("") === ""`); comment is now
  "the empty message".

`tests/redact.test.mjs` (plan's addition, Step 1): new test "redact leaves a dry-run summary readable". It builds a
summary in the real shape of `syncInstagram`'s dry-run result (`lib/instagram-sync.js:422-433`, `:491-492`,
`:633-639`, `:680`): `blob: "ok"`, `resize: "ok (sharp 0.34.5, libvips 8.17.3)"`, a dry-run `inserted` entry
(shortcode, ISO `postedAt`, caption with an emoji and hashtag), a warning, and an `errors[].error` of
`"[instagram] HTTP 400 code=100 type=OAuthException: …"`. It asserts `redact(summary)` deep-equals `summary`.

## TDD evidence

**Step 1 pin (expected PASS before any change):**
`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test --test-name-pattern="dry-run summary" tests/redact.test.mjs`
→ `✔ redact leaves a dry-run summary readable` (1 pass, 0 fail). So redact keeps `"blob":"ok"`,
`"resize":"ok (sharp …, libvips …)"` and `code=100` readable for Kevin's runbooks (README step 7, TODO.md).

**RED (Step 2, integration test edited, route not yet edited):**
`npm run db:test -- reset && npm run test:integration -- --test-reporter=spec` → exit 1, 214/215 pass:

```
▶ the Instagram sync cron route (integration)
  ✖ a failed sync is logged as its redacted message, never the Error object
  ✔ a failed sync whose error has an empty message is still logged by name and code
  + detail: '[instagram] HTTP 500 code=2 type=OAuthException: Bad request for access_token=IGQVJsecretvalue123',
  - detail: '[instagram] HTTP 500 code=2 type=OAuthException: Bad request for access_token=[redacted]',
```

Expected: the route still returned the raw `error.message`, token included.

**GREEN (Step 3 route edit, Step 4):**
`npm run db:test -- reset && npm run test:integration -- --test-reporter=spec` → exit 0:

```
▶ the Instagram sync cron route (integration)
  ✔ a failed sync is logged as its redacted message, never the Error object
  ✔ a failed sync whose error has an empty message is still logged by name and code
ℹ tests 215  pass 215  fail 0  skipped 0
```

The cron file ran against the local Docker DB (`127.0.0.1:55432/kw_test`); it did not skip (2 of 2 passed, suite
skipped count 0).

## Full checks

- `npm run lint`: clean (exit 0).
- `npx tsc --noEmit`: clean (exit 0, no output).
- `npm test` (with the test DB present): unit 353/353 pass (baseline 352 + 1 new), integration 215/215 pass.

## Files changed

- `pages/api/cron/sync-instagram.js`
- `tests/integration/cron-sync-instagram.test.mjs`
- `tests/redact.test.mjs`
- `docs/audits/2026-11-27-raw/impl/task-05.md` (this report)

## Self-review

- Complete against the block: import, 200 body, both `detail` values; integration test expectation, comments and
  the new `assert.ok`; the empty-message test's assertion untouched. No new 200-path test, as the block says
  (the Step 1 pin is the plan's addition and covers the summary shape).
- Nothing extra: no shape trimming, no change to logs or `sync_runs`.
- `redact(String(error?.message ?? ""))` keeps the empty-message case as `""` (pinned by the second test).
- Behaviour change is only the one the block states: token-shaped substrings in the cron body become
  `[redacted]`, and strings over 500 characters are cut (none in practice).

## Browser checks not run

None apply: this is a server route reachable only with `CRON_SECRET`; the block lists no browser check.
The production dry-run check in README step 7 is Kevin's (after deploy) and should still show `"blob":"ok"` and
`"resize":"ok (sharp …, libvips …)"`.

## Concerns

None for the change. Process note: the session scratchpad
(`/private/tmp/claude-502/…/05deabf4-…/scratchpad`) is shared with other agents; a file I wrote there
(`red.txt`) was overwritten by another agent's unit-test run. My RED evidence is from `red2.txt`, quoted above.
