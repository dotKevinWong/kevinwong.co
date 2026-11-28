# Verification of the 2026-11-27 security findings (sceptic pass)

Input: `docs/audits/2026-11-27-raw/security.md` at 64bbfb9, plus RM-10 (`redundancy-maintainability.md`) and the
"Notes outside this sweep" in `dead-code.md`. I read every cited file, ran `tests/next-config.test.mjs` and
`tests/instagram-sync-select.test.mjs` (both pass today: 3/3 and 7/7), and probed the local dev server (Next 16.4.2,
no .env). No request went to production or any third party. Line numbers below are today's, several differ from
the auditor's.

| ID | Verdict | Auditor sev → mine | Do now / defer / drop | Needs Kevin |
|---|---|---|---|---|
| SEC-1 | CONFIRMED (line numbers corrected) | low → low | do now | no |
| SEC-2 | CORRECTED (POST bypass missed; `limit`/`cursor` keep snapshots bustable; query allowlist alone does not help Neon) | low (medium on Neon Free) → low | do now (code part) + Kevin's dashboard steps | yes: Firewall rule, Neon plan check |
| SEC-3 | CONFIRMED | low → low | do now | no |
| SEC-4 | CORRECTED (`downloadMedia` also serves `scripts/blog-image.mjs` with arbitrary URLs; host allowlist cannot live there) | low → info | do now: `paging.next` origin check and anchored permalink; defer the rest | no |
| SEC-5 | REFUTED (the full fingerprint is on the page) | low → — | drop (one TODO line) | optional content decision |
| SEC-6 | CONFIRMED, merged with RM-10 and the dead-code note | info → low (rule breach per AGENTS.md) | do now | no |
| SEC-7 | CONFIRMED (no exploit today) | info → info | defer | yes: one read-only `curl -sI` for HSTS |
| SEC-8 | CORRECTED (`maxRedirects: 0` is silently ignored by rss-parser) | info → info | do now: timeout only (folded into SEC-2); defer the rest | no |
| SEC-9 | NEW (availability): first `/api/snapshots` 500 then 200 | — → low | defer the fix until Kevin reads one log line; spec ready | yes: read the Vercel log |

---

### SEC-1: CONFIRMED, low, do now
- What is true: `pages/api/cron/sync-instagram.js:76` (503, `detail: error.message`), `:83` (500,
  `detail: error.message`) and `:69` (`res.status(200).json(summary)`) send unredacted text, while the log line at
  `:82` uses `describeError`. (Auditor's :85/:91/:79 are off by ~9.) The integration test pins the raw body:
  `tests/integration/cron-sync-instagram.test.mjs:46-48` ("The response body is unchanged: its detail is still the
  raw message") with a Meta message containing `access_token=IGQVJsecretvalue123`. Reachable only with
  `CRON_SECRET`, so low is right. The admin route already redacts the same fields
  (`lib/admin/instagram-sync-route.js:134-135`).
- Why redact rather than trim the shape (auditor's "better" option): README step 7 (`README.md:493-505`) tells
  Kevin to read `"blob":"ok"` and `"resize":"ok (sharp …)"` from the dry-run body, and TODO.md:36-37 tells him to
  look for `code=100` in the cron's `detail`. `redact` keeps both (`code=` with 1-5 digits is kept by
  `redactParam`, `lib/redact.js:10-11`). I checked: `redact(summary)` returns a deep-equal copy for a realistic
  dry-run summary, and turns the fixture message into `…access_token=[redacted]`.
- Files: Modify `pages/api/cron/sync-instagram.js:3, 69, 76, 83`. Test `tests/integration/cron-sync-instagram.test.mjs`.
- Change:
  - `:3` `import { describeError } from …` → `import { describeError, redact } from "../../../lib/redact";`
  - `:69` `res.status(200).json(summary)` → `res.status(200).json(redact(summary))` (and update the comment above it:
    the body is the summary, redacted).
  - `:76` and `:83` `detail: error.message` → `detail: redact(String(error?.message ?? ""))`.
- Test first (integration file, needs the local Docker DB):
  - "a failed sync is logged as its redacted message, never the Error object": expected body
    `detail` changes from `"…Bad request for access_token=IGQVJsecretvalue123"` to
    `"[instagram] HTTP 500 code=2 type=OAuthException: Bad request for access_token=[redacted]"`; replace the comment
    on :46 ("The response body is unchanged…") with "The response body is redacted like the log line."; add
    `assert.ok(!JSON.stringify(res.body).includes("IGQVJsecretvalue123"));`
  - "a failed sync whose error has an empty message…" (:63): unchanged, `redact("") === ""`; update only its
    comment ("the empty message").
  - No new test for the 200 path: it is `redact` on a plain object, which `tests/redact.test.mjs` covers.
- Run: `export PATH=/Users/Kevin/.nvm/versions/node/v24.21.0/bin:$PATH; npm run db:test && npm run test:integration`
  (the cron file passes 2/2), then `npm test`, `npm run lint`, `npx tsc --noEmit` clean. Without Docker the
  integration file skips, so it must be run.
- Behaviour change: the cron's response body has any token-shaped substring replaced with `[redacted]`, and any
  string over 500 characters cut (none in practice). Status codes, headers, logs, `sync_runs` and the CLI are
  unchanged.
- Needs Kevin: no.
- Implementer: Opus (secrets handling)     Effort: S
- Touches the same files as: SEC-6 (`lib/instagram-sync.js:679` feeds `summary.errors`, which this redacts on the way out).

### SEC-2: CORRECTED, low, do now (code) + Kevin's dashboard steps
- What is true: each cache-buster costs one invocation plus one upstream call (`pages/api/toptracks.js:38`,
  `pages/api/bookshelf.js:137`, `lib/snapshots.js:7-8`). Corrections:
  1. **The auditor missed the method bypass.** `/api/toptracks` and `/api/bookshelf` have no method guard, and a
     POST is never served from the CDN. Locally, `curl -X POST localhost:3000/api/toptracks` → 200. A query-key
     allowlist without a GET/HEAD guard closes nothing.
  2. **A key allowlist does not close `/api/snapshots`.** `clampInt` (`lib/snapshots.js:13-17`) parses `limit=6a`,
     `6b`, … as 6, and any well-formed `cursor` (random UUID + date) passes `decodeCursor`
     (`pages/api/snapshots/index.js:8-40`). Cursor busting is inherent to keyset paging; signing cursors is not worth
     it here. Leave snapshots to its existing limiter and the Firewall rule.
  3. **The Neon angle does not need a buster.** With `s-maxage=300, stale-while-revalidate=86400`, one plain request
     to `/api/snapshots?limit=9` every ~5 minutes makes the CDN revalidate, which runs both queries and keeps the
     compute awake. No code change in this repo stops that; only the Neon plan (or accepting the risk) does.
  Severity stays low: on Hobby, quota exhaustion pauses features rather than billing.
- Files: Create `lib/api-guard.js`. Modify `pages/api/toptracks.js:3-4`, `pages/api/bookshelf.js:3, 98-99`.
  Create test `tests/api-guard.test.mjs`.
- Change:
  - `lib/api-guard.js` (no imports, plain ESM):
    ```js
    // For the CDN-cached public routes: only GET/HEAD with known query keys reach the upstream call.
    export function rejectUncacheable(req, res, { allowedQuery = [] } = {}) {
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.setHeader("Allow", "GET, HEAD");
        res.status(405).json({ error: "Method not allowed" });
        return true;
      }
      if (Object.keys(req.query ?? {}).some((key) => !allowedQuery.includes(key))) {
        res.status(400).json({ error: "Unknown query parameter" });
        return true;
      }
      return false;
    }
    ```
  - toptracks: `export default async function handler(_, res)` → `handler(req, res)`, first line
    `if (rejectUncacheable(req, res)) return;`.
  - bookshelf: first lines of the handler (before the `feedUrl` check):
    `if (rejectUncacheable(req, res, { allowedQuery: ["limit"] })) return;` then
    `if (req.query.limit !== undefined && !/^(all|[1-9]\d{0,2})$/.test(String(req.query.limit))) return res.status(400).json({ error: "Bad limit" });`
    (the page only sends `limit=all`, `components/pages/Bookshelf.tsx:90`; a repeated `limit` becomes "1,2" and fails).
  - bookshelf `:3`: `new Parser({ customFields: … })` → `new Parser({ timeout: 10_000, customFields: … })` (this is
    SEC-8's only do-now part; 60 s → 10 s).
  - `/api/nowplaying` and `/api/snapshots`: no change (no-store by design; cursor busting is inherent).
- Test first: `tests/api-guard.test.mjs` with `fakeRes` from `tests/helpers/admin-fakes.mjs`:
  - "POST is refused with 405 and an Allow header": `rejectUncacheable({method:"POST",query:{}}, res)` → `true`,
    `res.statusCode === 405`, `res.headers.allow === "GET, HEAD"`.
  - "an unknown query key is refused with 400": `({method:"GET",query:{x:"1"}})` → 400; with
    `{allowedQuery:["limit"]}` and `{limit:"all"}` → `false`, nothing sent.
  - "bookshelf refuses a non-canonical limit before any fetch": with `GOODREADS_RSS_URL` deleted, import
    `pages/api/bookshelf.js` (load `tests/helpers/resolve-extensionless.mjs` first), `{limit:"6a"}` → 400;
    `{limit:"all"}` → 200 `{configured:false,…}`.
  - No existing test asserts the lenient handling (checked).
- Run: `node --test tests/api-guard.test.mjs` passes; `npm test`, lint, tsc clean. By hand on the dev server:
  `curl -s -o /dev/null -w '%{http_code}' 'localhost:3000/api/toptracks?x=1'` → 400, `-X POST` → 405,
  `/api/toptracks` → 200, `/bookshelf` and `/stats` still render.
- Behaviour change: non-GET/HEAD to toptracks/bookshelf → 405 (was 200); unknown query keys → 400 (was 200);
  bookshelf `limit` outside `all|1..999` → 400 (was clamped); a Goodreads stall fails after 10 s with the existing 502.
- Needs Kevin:
  - decision: add a Vercel Firewall rate-limit rule on `/api/*` excluding `/api/cron/*` and `/api/auth/*`
    (e.g. 60/min per IP, deny 429)? Recommendation: yes if the Hobby plan offers a rate-limit rule; it is the only
    control that stops cost before the function runs. Independent of the deploy order.
  - production step (read-only): check the Neon plan and its scale-to-zero setting. On the Free plan, a request
    every ~5 min keeps the compute up all month and Neon suspends it at the allowance (that would take down
    /snapshots, Spotify refreshes and /admin). Recommendation: if Free, either accept it (no attacker has a reason)
    or move to a spend-capped paid plan. No code depends on this.
- Implementer: Opus (security control)     Effort: S (code) + S (Kevin)
- Touches the same files as: SEC-6 (toptracks, bookshelf), SEC-8 (bookshelf), RM-3 (route mapping extraction for
  toptracks/bookshelf), RM-9 (`lib/snapshots.js` helpers; this spec deliberately does not reuse `rejectUnlessGet`,
  which also rate-limits).

### SEC-3: CONFIRMED, low, do now
- What is true: `next.config.js:12-36` has no `images` key; nothing imports `next/image` (grep over components,
  pages, lib, posts: no hit; `GitHubStats.tsx:19-22` and everything else use Chakra `Image`, a plain `<img>`).
  Locally `/_next/image?url=%2Fme.jpg&w=640&q=75` → 200. `node_modules/next/dist/server/next-server.js:193` skips the
  optimizer when `imagesConfig.unoptimized` is set.
- Files: Modify `next.config.js:12-14`. Test `tests/next-config.test.mjs`.
- Change: add to `nextConfig`, after `poweredByHeader: false,`:
  ```js
  // No page uses next/image; this closes /_next/image so nobody can spend the image quota.
  images: { unoptimized: true },
  ```
- Test first: new test in `tests/next-config.test.mjs`, "image optimisation is off":
  `assert.equal(nextConfig.images?.unoptimized, true);`. The three existing tests are untouched.
- Run: `node --test tests/next-config.test.mjs` → 4/4. After restarting the dev server,
  `curl -s -o /dev/null -w '%{http_code}' 'http://localhost:3000/_next/image?url=%2Fme.jpg&w=640&q=75'` → 404 (not
  200); `/`, `/projects`, `/stats`, `/snapshots` render their images as before.
- Behaviour change: `/_next/image` answers 404. Rendered pages unchanged.
- Needs Kevin: no.
- Implementer: Sonnet (one config line + one assertion)     Effort: S
- Touches the same files as: SEC-7 (next.config.js, tests/next-config.test.mjs).

### SEC-4: CORRECTED, info, do now (two small parts), defer the rest
- What is true: `lib/instagram.js:381-385` follows `paging.next` with the live token appended by `graphGet`
  (`:330-333`), with no origin check. `shortcodeFromPermalink` (`:411-414`) is unanchored, and the raw permalink is
  stored as `instagram_url` (`lib/instagram-sync.js:286-293`) and rendered as an href. `downloadMedia`
  (`lib/blob-store.js:62-78`) buffers the whole body before its size check. Corrections:
  - **`downloadMedia` is also the download path for `scripts/blog-image.mjs:58`**, which fetches any http(s) URL Kevin
    passes. The auditor's host allowlist inside `downloadMedia` would break `npm run blog:image -- https://…`. Any
    allowlist belongs at the sync's call site (`lib/instagram-sync.js:156`), not in `downloadMedia`.
  - Only Meta (behind TLS) controls these values, so info, not low.
  - Rebuilding `instagram_url` from the shortcode (auditor's suggestion) changes DB writes (reels would become `/p/`
    links). Not needed: anchoring the regex is enough.
- Files: Modify `lib/instagram.js:381-385` and `:413`. Test `tests/instagram-sync-select.test.mjs`, Create
  `tests/instagram-fetch.test.mjs`.
- Change:
  - `fetchRecentMedia`: before the `url = next.replace(…)` line,
    ```js
    let nextUrl;
    try { nextUrl = new URL(next); } catch { break; }
    if (nextUrl.origin !== GRAPH_HOST) {
      console.warn("[instagram] paging.next left graph.instagram.com; stopping pagination.");
      break;
    }
    ```
    (Logs no URL. If Meta ever moves hosts, the sync degrades to the first page of 25, which still holds every new post.)
  - `shortcodeFromPermalink`: regex `/instagram\.com\/(?:p|reel|tv)\/([^/?#]+)/i` →
    `/^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel|tv)\/([^/?#]+)/i`. The capture group is unchanged, so every
    existing `ig:<shortcode>` key and every valid permalink produce the same result.
- Test first:
  - `tests/instagram-sync-select.test.mjs`, new test "selectMissing skips a post whose permalink is not an
    https instagram.com URL": `selectMissing([post("EVIL", "2026-10-01T00:00:00Z", { permalink: "javascript:alert(1)//instagram.com/p/EVIL/" })], new Set())`
    → `r.missing.length === 0`, `r.invalid` deep-equals `[{ id: "id-EVIL", reason: "no permalink/shortcode" }]`.
    The existing 7 tests use `https://www.instagram.com/p/<code>/` and stay green.
  - `tests/instagram-fetch.test.mjs`, "fetchRecentMedia does not follow paging.next to another host": `stubFetch`
    with only `"https://graph.instagram.com/v25.0/me/media"` returning `{ data: [{ id: "1" }], paging: { next: "https://evil.test/v25.0/me/media?after=x" } }`;
    `await fetchRecentMedia({ accessToken: "T", maxPosts: 50 })` deep-equals `[{ id: "1" }]` and
    `stub.mock.callCount() === 1`. Mock `console.warn`. (Check `API_VERSION` in `lib/instagram.js` for the path.)
- Run: `node --test tests/instagram-sync-select.test.mjs tests/instagram-fetch.test.mjs` pass; `npm test`, lint, tsc clean.
- Behaviour change: a `paging.next` on another origin ends pagination with one warn line; a permalink that is not
  `https://(www.)instagram.com/(p|reel|tv)/…` is skipped as "no permalink/shortcode". Nothing changes for real Meta data.
- Deferred (with RM-3's blob-store characterization tests first): a streaming byte cap in `downloadMedia` (count
  chunks of `response.body`, abort past `MAX_DOWNLOAD_BYTES`, then `Buffer.concat`; the buffered-for-retry reason in
  the comment still holds), and an `https:` + `*.cdninstagram.com`/`*.fbcdn.net` check at `lib/instagram-sync.js:156`.
  Both guard against Meta itself; `blob-store` has no tests today.
- Needs Kevin: no.
- Implementer: Opus (token handling)     Effort: S
- Touches the same files as: RM-6 (`runSync` normalizes twice; same `normalize`/`selectMissing` path), RM-3 (blob-store tests).

### SEC-6: CONFIRMED (merged), low, do now
- What is true: two routes log the raw Error object, against AGENTS.md "Never log … raw errors":
  `pages/api/snapshots/index.js:125` and `pages/api/bookshelf.js:149` (auditor's :131/:148 are off).
  `lib/instagram-sync.js:679` logs `error.message` unredacted. `lib/spotify.js:122, 153` use `redact(error?.message)`,
  which is compliant but a fourth idiom. `pages/api/toptracks.js:28, 33` (`item.artists[0]…`) can throw a TypeError
  outside any try, giving a bare 500 and Next's own raw log. `lib/redact.js:88-90` lists these as not yet converted.
- Closes also: RM-10; the dead-code.md "Notes outside this sweep" bullet on `snapshots/index.js:125` and `bookshelf.js:149`.
- Correction to RM-10: it says no test pins these lines. `tests/spotify.test.mjs:200` and `:214` do pin the two
  spotify lines, so those assertions change (below).
- Files: Modify `pages/api/snapshots/index.js:1-2, 125`, `pages/api/bookshelf.js:1, 149` (and the comment at :145-148),
  `pages/api/toptracks.js:1, 24-36`, `lib/instagram-sync.js:679`, `lib/spotify.js:2, 122, 153`, `lib/redact.js:88-90`
  (comment). Test `tests/spotify.test.mjs`, Create `tests/public-api-logging.test.mjs`.
- Change:
  - snapshots: `import { describeError } from "../../../lib/redact";`; `console.error("[api/snapshots]", error)` →
    `console.error("[api/snapshots]", describeError(error))`.
  - bookshelf: `import { describeError } from "../../lib/redact";`; same change with `"[api/bookshelf]"`. Keep the
    comment, ending it "…go to the logs, as one redacted line, rather than the response."
  - toptracks: wrap the `.map(…)` in `try { … } catch (error) { console.error("[api/toptracks]", describeError(error)); return res.status(200).json({ is_working: false }); }`
    (no Cache-Control on that path, like the other failure paths). Field access unchanged, so a good response is
    byte-identical.
  - `lib/instagram-sync.js:679`: `console.error(\`[instagram-sync] ${post.shortcode} failed:\`, error.message)` →
    `…, describeError(error))`. Leave `summary.errors.push({ id, error: error.message })` at :680 as is: integration
    tests pin it (`tests/integration/instagram-sync-runs.test.mjs:113, 267`, `tests/integration/sync-runs.test.mjs:51`),
    `finishRun` redacts it for `sync_runs`, and SEC-1 redacts it in the cron body.
  - `lib/spotify.js`: import `describeError` instead of `redact` (redact has no other use there);
    `redact(error?.message)` → `describeError(error)` at :122 and :153.
  - `lib/redact.js:88-90`: drop the sentence "Some older log lines don't yet: lib/spotify.js, the public API routes
    and the sync's per-post failures." and add the public API routes and lib/spotify.js to the list of users.
- Test first:
  - `tests/spotify.test.mjs` "(g4) a stalled markSpotifyDead…": `:200` expected second argument
    `"[spotify] Marking the stored token dead timed out"` → `"Error: [spotify] Marking the stored token dead timed out"`.
    "(g5) a stalled rotation write…": `:214` `"[spotify] Storing the rotated refresh token timed out"` →
    `"Error: [spotify] Storing the rotated refresh token timed out"`.
  - New `tests/public-api-logging.test.mjs` (unit, no DB, no third party; import
    `tests/helpers/resolve-extensionless.mjs` first):
    - "the snapshots route logs one redacted string, not the Error": set
      `process.env.DATABASE_URL = "postgres://kw:pw@127.0.0.1:9/none"` before importing the route; GET with an
      `x-forwarded-for` header → `res.statusCode === 500`, body `{ error: "Failed to load snapshots" }`, the mocked
      `console.error` got `["[api/snapshots]", <string>]` with `typeof args[1] === "string"` and `/ECONNREFUSED/`;
      `after(() => getDbPool().end())`.
    - "the bookshelf route logs one redacted string": a `node:http` server on `127.0.0.1:0` answering 500;
      `GOODREADS_RSS_URL = http://127.0.0.1:<port>/feed?key=abc`; → 502, args deep-equal
      `["[api/bookshelf]", "Error: Status code 500"]`. Close the server in `after`.
- Run: `node --test tests/spotify.test.mjs tests/public-api-logging.test.mjs` pass; `npm test`, lint, tsc clean;
  `npm run test:integration` unchanged (the instagram-sync suites only check `summary.errors`).
- Behaviour change: log text only (one string instead of an Error object; per-post sync failures and the two spotify
  lines gain an `Error: ` prefix, which `npm run instagram:sync` also prints on stderr). toptracks: a malformed Spotify
  item now answers 200 `{is_working:false}` instead of a bare 500. HTTP bodies, headers, DB writes unchanged.
- Needs Kevin: no.
- Implementer: Sonnet (exact before/after; tests stated)     Effort: S
- Touches the same files as: SEC-1 (`lib/instagram-sync.js`), SEC-2 and SEC-8 (toptracks, bookshelf), SEC-9
  (snapshots route), RM-3 and RM-9 (same routes).

### SEC-7: CONFIRMED, info, defer
- What is true: public paths get only `nosniff`, `Referrer-Policy` and `frame-ancestors 'self'`
  (`next.config.js:24-29`). No `dangerouslySetInnerHTML` outside `components/ui`, MDX is repo-authored, so there is
  nothing for a script CSP to stop today.
- Why defer: an enforcing script CSP needs nonces through middleware (the pages router's inline `__NEXT_DATA__`,
  next-themes' inline script, Emotion's inline `<style>`), and a policy must also allow Blob images
  (`*.public.blob.vercel-storage.com`), Spotify art (`i.scdn.co`), Goodreads covers and
  `raw.githubusercontent.com` (`components/GitHubStats.tsx:4`). That is M effort for no current exposure.
  `Permissions-Policy`/COOP are near-zero value on a site with no third-party frames or scripts.
- If done later: add keys to the generic rule only; `tests/next-config.test.mjs` "admin and auth paths deny framing…"
  asserts the exact CSP value on `/`, `/blog`, `/administrator`, `/api/nowplaying`, so any CSP edit must keep
  `frame-ancestors 'self'` in the same value and update that assertion; "admin header keys use the generic rule's
  casing…" fixes key casing.
- Needs Kevin: production step (read-only, any time): `curl -sI https://www.kevinwong.co | grep -i strict-transport`.
  Vercel normally sends HSTS itself; if it does, nothing to do.
- Implementer: Opus     Effort: M (CSP) / S (headers)
- Touches the same files as: SEC-3.

### SEC-8: CORRECTED, info, do now (timeout only, inside SEC-2), defer the rest
- What is true: `pages/api/bookshelf.js:3` uses rss-parser defaults: 60 s timeout, 5 redirects, picking `http.get`
  or `https.get` per hop, unbounded `xml += chunk` (`node_modules/rss-parser/lib/parser.js:14-15, 72-98`).
- Correction: the auditor's fallback `{ maxRedirects: 0 }` does nothing. rss-parser's constructor runs
  `if (!options.maxRedirects) options.maxRedirects = DEFAULT_MAX_REDIRECTS;` (parser.js:25), so 0 becomes 5. Also,
  its timeout only rejects the promise; it does not abort the socket (still worth setting: the function returns).
- Do now: `timeout: 10_000`, specified under SEC-2.
- Defer: replacing `parseURL` with our own `fetch(feedUrl, { redirect: "manual" | "error", signal: AbortSignal.timeout(10_000) })`,
  a ~2 MB body cap and `parser.parseString(text)`. Only Goodreads can trigger it, and `redirect: "error"` could
  break the feed if Goodreads ever redirects. Do it with RM-3's `bookFromFeedItem` extraction.
- Needs Kevin: no.
- Implementer: Sonnet     Effort: S
- Touches the same files as: SEC-2, SEC-6.

### SEC-9: NEW (availability), low, defer the fix until one log line is read
- What is true: on a CDN miss (each deployment starts with an empty cache, and with low traffic the
  `s-maxage=300, stale-while-revalidate=86400` entry for `?limit=9` also lapses after a quiet day), the route runs
  `getDbPool()` then two sequential queries (`pages/api/snapshots/index.js:49-100`) on one client. The pool
  (`lib/db.js:36-42`) has `connectionTimeoutMillis: 5000`, no query timeout and no retry; any throw becomes 500
  (`:124-126`). SWR retries ~5 s later and gets 200. A 500 sets no Cache-Control, so the CDN does not keep it.
  `rateLimit` cannot produce a 500 (it answers 429), and `max: 3` is irrelevant for one request using one client.
- Most plausible causes, in order (confidence: medium that it is one of the first two, low on which):
  1. **Cold path over the connect timeout**: a fresh Fluid instance after the 64bbfb9 deploy plus a Neon compute that
     scaled to zero. The first connection does DNS, TCP, TLS and auth through Neon's proxy while the compute wakes;
     if that passes 5 s, pg-pool rejects with `timeout exceeded when trying to connect`
     (`node_modules/pg-pool/index.js:224`). Five seconds later the compute is up, so the retry succeeds. This fits
     "first request after a quiet period" best.
  2. **A dead pooled socket**: an instance that kept an idle client while Neon closed it (compute suspend or pooler
     idle). pg hands out the idle client without a liveness check and the query fails with
     `Connection terminated unexpectedly` (`node_modules/pg/lib/client.js:204`), ECONNRESET or `57P01`.
     `attachDatabasePool` (`lib/db.js:51`) should prevent this by keeping the instance alive for the 30 s idle
     timeout, so I rank it second.
  3. Anything else (an SQL error, `DATABASE_URL is not set`) would not succeed on retry, so it is unlikely.
- Diagnostic (Kevin, read-only, do first): Vercel → project → Logs, filter path `/api/snapshots`, status 500, on
  2026-11-27 (the UI audit session). The `[api/snapshots]` line already prints the whole error today (and after
  SEC-6, `describeError` keeps name, code and message, which is enough). `timeout exceeded when trying to connect` → cause 1;
  `Connection terminated…`/ECONNRESET/`57P01` → cause 2. Also note the Neon compute's scale-to-zero setting (see SEC-2).
- Fix (ready; implement once the log shows cause 1 or 2; both are covered):
  - Files: Modify `lib/db.js` (add an export), `pages/api/snapshots/index.js:48-100`. Test `tests/db.test.mjs`.
  - Change: in `lib/db.js` add
    ```js
    // Failures of the connection itself, where repeating a read is safe: not SQL errors.
    const CONNECTION_CODES = new Set(["ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "EPIPE", "57P01", "57P03", "08000", "08001", "08003", "08006"]);
    export function isConnectionError(error) {
      return CONNECTION_CODES.has(error?.code) ||
        /^(timeout exceeded when trying to connect|Connection terminated)/.test(String(error?.message ?? ""));
    }
    ```
    In the route, move the two queries into `async function loadPage(pool, cursor, limit)` returning
    `{ pageRows, mediaByPostId, hasMore }`, and call it as
    `try { page = await loadPage(pool, cursor, limit); } catch (error) { if (!isConnectionError(error)) throw error; console.warn("[api/snapshots] retrying after:", describeError(error)); page = await loadPage(pool, cursor, limit); }`
    inside the existing try. Only this read-only route retries; do not raise `connectionTimeoutMillis` globally (it
    also bounds the Spotify refresh path and the sync).
  - Test first: `tests/db.test.mjs`, "isConnectionError matches connection failures, not SQL errors":
    true for `new Error("timeout exceeded when trying to connect")`, `new Error("Connection terminated unexpectedly")`,
    `{ code: "57P01" }`; false for `{ code: "42P01" }` and `new Error("DATABASE_URL is not set")`. The route's SQL
    stays covered by `tests/integration/snapshots-route.test.mjs` (unchanged, must stay green).
  - Run: `node --test tests/db.test.mjs`; `npm run test:integration`; `npm test`, lint, tsc clean.
  - Behaviour change: a connection-class failure is retried once (worst case ~10 s instead of a 500 at ~5 s). Bodies,
    headers and SQL unchanged.
- Client side: UP-11 (`ui-public.md`) adds a "Try again" button and kinder copy; that covers what a visitor sees.
- Needs Kevin: production step (read-only): read that one log line and say which message it was.
- Implementer: Opus (DB / availability)     Effort: S
- Touches the same files as: SEC-6 (snapshots log line), RM-9 (snapshots route helpers), UP-11.

---

## Refuted or dropped

- SEC-5: refuted. `components/pages/Contact.tsx:45-49` prints the full 40-hex fingerprint
  (`EC93 2702 D4C5 9E90 0168 C776 1006 2475 CF2E DFB7`), whose last 16 hex digits are the key ID in the link, so a
  correspondent can verify whatever the keyserver returns. What remains (pgp.mit.edu is a poor keyserver; no copy on
  the site) is a content choice, not a vulnerability.
- SEC-4's host allowlist inside `downloadMedia` and the rebuilt `instagram_url`: dropped as specified (they would
  break `npm run blog:image` and change DB writes); smaller versions above.
- SEC-2's query allowlist for `/api/snapshots`: dropped (`limit` variants and `cursor` keep it bustable).
- SEC-8's `maxRedirects: 0`: dropped (rss-parser replaces 0 with 5).

## Hardening items worth a line in TODO.md

- Vercel Firewall rate-limit rule on `/api/*` (except `/api/cron/*`, `/api/auth/*`) if Hobby allows one; check the Neon plan's compute allowance (extends TODO.md:147).
- /contact: link keys.openpgp.org instead of pgp.mit.edu, or serve the armoured key as `public/pgp.asc` (Kevin supplies it).
- Security headers: `Permissions-Policy`, COOP, and a report-only script CSP with middleware nonces, when there is a reason (SEC-7); confirm Vercel sends HSTS.
- `downloadMedia`: streaming byte cap, and an https + Instagram-CDN host check at the sync call site, after RM-3's blob-store tests.
- Bookshelf: fetch the feed ourselves with a redirect policy and a ~2 MB cap (SEC-8), with RM-3's `bookFromFeedItem`.
- `.gitignore`: `.env*` plus `!.env.example`, so a `.env.production` can't be committed.
- `sharp(buffer, { failOn: "error", limitInputPixels: 40_000_000 })` in `lib/image-resize.js:53`.
- Encrypt the Spotify and Instagram tokens in `integration_tokens` at rest (Better Auth's are already encrypted).
- A least-privilege runtime DB role (DML only), separate from the DDL role (Kevin runs the grants).
- `spotify:reauth` without `--save` prints the refresh token; require `--print` for that.
- `lib/mdx.js:28`: disable gray-matter's `js` engine.
- Cron route: accept GET only (Vercel sends GET; README's curl uses GET).
- Refresh this worktree's node_modules (`npm ci`) so local checks run Next 16.4.6.
