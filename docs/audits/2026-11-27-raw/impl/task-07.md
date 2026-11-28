# Task 7 report: SEC-4 do-now parts (paging.next origin check, anchored permalink regex)

**Status:** DONE

## What was implemented
Exactly the "Change" part of `verify-security.md` `### SEC-4: CORRECTED`; the "Deferred" paragraph (streaming
byte cap in `downloadMedia`, CDN host check at the sync's download call site) is untouched.

- `lib/instagram.js` `fetchRecentMedia`: before the `url = next.replace(…)` line, the block's code verbatim:
  parse `paging.next` with `new URL` (a parse failure ends pagination), and if its origin is not `GRAPH_HOST`
  (`https://graph.instagram.com`) log one fixed warn line (no URL, no token) and stop. The access token is
  therefore never appended to a URL on another origin.
- `lib/instagram.js` `shortcodeFromPermalink`: regex
  `/instagram\.com\/(?:p|reel|tv)\/([^/?#]+)/i` → `/^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel|tv)\/([^/?#]+)/i`.
  The capture group `([^/?#]+)` is unchanged.
- No other line or comment in `lib/instagram.js` changed.

## Tests (test first)
- `tests/instagram-sync-select.test.mjs`: new test "selectMissing skips a post whose permalink is not an https
  instagram.com URL" (permalink `javascript:alert(1)//instagram.com/p/EVIL/` → `missing` empty, `invalid` =
  `[{ id: "id-EVIL", reason: "no permalink/shortcode" }]`).
- `tests/instagram-fetch.test.mjs` (new): "fetchRecentMedia does not follow paging.next to another host".
  `stubFetch` routes only `https://graph.instagram.com/v25.0/me/media` (path checked against
  `GRAPH_HOST`/`API_VERSION` in the test), returning one item and `paging.next` on `https://evil.test/…`.
  Asserts the result is `[{ id: "1" }]`, fetch was called once, and `console.warn` (mocked) was called once
  with a message that names neither the foreign host nor `access_token`.

### RED
`node --test tests/instagram-sync-select.test.mjs tests/instagram-fetch.test.mjs` → tests 9, pass 7, fail 2.
- fetch test failed with `Error: unexpected fetch: https://evil.test/v25.0/me/media` (the unpatched code followed
  the foreign `paging.next`, with the token appended; the stub's message leaves out the query string).
- select test failed with `missing.length` actual 1, expected 0 (the unanchored regex matched inside the
  `javascript:` string).
The existing 7 passed. Both failures are the expected ones.

### GREEN
Same command → tests 9, pass 9, fail 0.

## Full checks
- `npm run lint`: clean. `npx tsc --noEmit`: clean (exit 0).
- `npm test`: 356 pass, 0 fail (baseline 354 + 2 new).
- `npm run db:test -- reset && npm run test:integration`: 215 pass, 0 fail (sync suites
  `instagram-sync-runs`, `admin-instagram-sync`, `cron-sync-instagram` green).

## Files changed
- `lib/instagram.js`
- `tests/instagram-sync-select.test.mjs`
- `tests/instagram-fetch.test.mjs` (new)
- `docs/audits/2026-11-27-raw/impl/task-07.md` (this report)

## Self-review
- Completeness: both "Change" bullets and both "Test first" tests are in; Deferred items are not.
- Only caller of `shortcodeFromPermalink` is `lib/instagram-sync.js:77` (`normalize`). Every fixture and test
  permalink in the repo is `https://www.instagram.com/p/<code>/`, and real Meta permalinks are
  `https://www.instagram.com/{p,reel,tv}/…`, so existing `ig:<shortcode>` keys are unaffected.
- Behaviour change is exactly the block's line: a foreign-origin `paging.next` ends pagination with one warn line;
  a non-`https://(www.)instagram.com/(p|reel|tv)/…` permalink is skipped as "no permalink/shortcode". No HTTP
  response, DB write shape or other log line changed. The warn line logs no URL or token.
- The extra assertion on the warn text (no host, no `access_token`) goes slightly beyond the block's "Mock
  console.warn"; it pins the block's "Logs no URL" property.

## Browser checks not run
None apply: the block names no browser or visual check.

## Concerns
None.

## Fix round 1 (reviewer findings Important 1 and Minor 1)

### What changed
- **Important 1 (bypass):** the block's check ran on `paging.next`, but the code fetched the token-stripped string.
  Because `&` is legal in URL userinfo, `https://evil.test&access_token=@graph.instagram.com/v25.0/me/media?after=x`
  parsed with origin `https://graph.instagram.com`, then the strip turned it into `https://evil.test`, and `graphGet`
  sent the live token there. `fetchRecentMedia` now builds `stripped` first and checks that exact string: it must
  parse, have origin `GRAPH_HOST`, and have no username or password. Only then does `url = stripped`. The strip
  regex itself is unchanged.
- **Minor 1:** an unparseable `paging.next` now logs one fixed line,
  `[instagram] paging.next is not a valid URL; stopping pagination.` (no URL, no token), before it stops.
- New tests in `tests/instagram-fetch.test.mjs`:
  - "fetchRecentMedia checks the paging URL it actually fetches, after the token is stripped" (the URL above):
    every fetched URL is on graph.instagram.com, exactly 1 fetch, result `[{ id: "1" }]`, 1 warn whose text names
    neither the host, `access_token` nor the token.
  - "fetchRecentMedia warns and stops when paging.next is not a URL" (`"not a url"`): 1 fetch, result
    `[{ id: "1" }]`, 1 warn with no URL in it.
- The anchored permalink regex and its test are unchanged.

### RED (tests written first, against commit 28d66a7)
`node --test tests/instagram-fetch.test.mjs tests/instagram-sync-select.test.mjs` → tests 11, pass 9, fail 2:
- bypass test: `AssertionError: fetched only graph.instagram.com` (actual false). A scratch probe that ran the real
  `fetchRecentMedia` (printing only origin, path and whether the token was present) showed
  `https://graph.instagram.com/v25.0/me/media tokenInQuery=true` and then `https://evil.test/ tokenInQuery=true`.
- not-a-URL test: warn call count actual 0, expected 1.

### GREEN
- Same command → tests 11, pass 11, fail 0. The probe now shows only the one graph.instagram.com fetch.
- `npm run lint` clean; `npx tsc --noEmit` exit 0; `npm test` 358 pass, 0 fail (356 + 2).
- `npm run db:test -- reset && npm run test:integration` → 215 pass, 0 fail.

### Note
`/private/tmp/…/scratchpad/probe.mjs` already existed (the reviewer's probe). zsh noclobber kept it from being
overwritten, so it ran once unchanged. My own probe is `t7-fix-probe.mjs` in the same scratchpad.
