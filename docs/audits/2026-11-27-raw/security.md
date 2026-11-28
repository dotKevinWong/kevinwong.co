# Security audit: kevinwong.co, 2026-11-27 (raw)

Scope: the whole repo at 64bbfb9. I reviewed the source, ran read-only local checks against `next dev` on :3000 (no .env), and ran `npm audit`. I sent nothing to production or to any third party.

## Summary

1. No critical, high or medium findings. 5 low, 3 info. The admin and auth surface held up under a full re-check.
2. The most important item, SEC-1: the cron route returns the raw `error.message` and the unredacted run summary in its response body, and a test pins that behaviour.
3. Denial of wallet (SEC-2, SEC-3): anonymous visitors can bypass the CDN cache on every public API route, and `/_next/image` is live even though no page uses `next/image`. The in-memory limiter does not hold back a determined client.
4. SEC-4: the server-side fetches trust URLs that come from Instagram's responses (media_url, paging.next with the token appended, permalink), and media downloads have no streaming size cap.
5. `npm audit`: 0 vulnerabilities, both with and without dev dependencies. The lockfile resolves only from registry.npmjs.org, and every entry has an integrity hash. No `.github/` workflows. Git history has no real secrets.
6. Blocker (local only): this worktree's `node_modules/next` is 16.4.2, while package.json and package-lock pin 16.4.6. The dev server I probed is therefore older than what deploys.

## Route table (pages/api)

| Route | Methods | Auth | Inputs | Output | Cache-Control | Upstream cost per uncached call |
|---|---|---|---|---|---|---|
| `/api/nowplaying` | any (no guard) | none | none | track JSON or `{isPlaying:false}` | `private, no-store, max-age=0, must-revalidate` | 1 Spotify API call (2 on a 401). Postgres only on a token refresh (~1/h) |
| `/api/toptracks` | any (no guard) | none | none (the query string is ignored but varies the cache key) | `{tracks}` or `{is_working:false}` | `public, s-maxage=86400, swr=86400` on success only | 1 Spotify API call |
| `/api/bookshelf` | any (no guard) | none | `limit` (1–200 or `all`) | `{configured, books, sourceTitle}`; 502 `{error}` on failure | `public, s-maxage=3600, swr=600` on success | 1 Goodreads RSS fetch (rss-parser: 60 s timeout, 5 redirects, unbounded body) |
| `/api/snapshots` | GET (405 otherwise) | none; per-instance limit of 60/min per XFF IP | `limit` (3–12), `cursor` (base64url JSON, UUID and date validated) | `{posts, pagination}`; 500 `{error}` | `public, s-maxage=300, swr=86400` | 2 Postgres queries (pool max 3) |
| `/api/cron/sync-instagram` | GET, POST | `Authorization: Bearer $CRON_SECRET`, compared in constant time; 500 if the secret is unset | `dryRun` | run summary JSON; 503/500 with `detail` | `no-store, max-age=0` | the full sync (Graph, Blob, Postgres) |
| `/api/admin/status` | GET (405 after the gate) | `requireAdmin` (404 / 401 / 500) | none (body parser off) | dashboard JSON, no token fields | `private, no-store…` plus admin headers | 12–14 queries |
| `/api/admin/instagram/sync` | POST | `requireAdmin({mutation:true})`: 404, then 403 on Origin, then 401 | JSON `{dryRun:boolean}`, ≤1 KiB, read after the gate | run result (shortcodes, counts, redacted blob/resize strings) | no-store | panel-limited sync |
| `/api/admin/spotify/authorize` | POST | enabled → 405 → Origin → owner session (303 to sign-in) | none | 303 to Spotify with a `__Host-` state cookie | no-store | none |
| `/api/admin/spotify/callback` | GET | enabled → 405 → owner session → state cookie (SHA-256 constant-time match) | `state`, `code`, `error` | 303 to `/admin?spotify…` | no-store, clears the state cookie | Spotify token exchange plus /v1/me |
| `/api/auth/[...all]` | exactly `POST /sign-in/social`, `GET /callback/github`, `POST /sign-out` | `isAdminEnabled` plus `AUTH_ALLOWLIST`; Better Auth's origin and CSRF checks pinned on | Better Auth body | Better Auth responses; 404 otherwise | no-store | a GitHub OAuth round trip |

Local check (no .env): `/api/admin/status`, `/api/auth/get-session` and `/admin` answer 404 with no-store, `frame-ancestors 'none'`, `X-Frame-Options: DENY` and `X-Robots-Tag`. `/api/snapshots` answers 500 `{"error":"Failed to load snapshots"}` with no internals. The cron route answers 500 `{"error":"CRON_SECRET is not configured"}`.

## Overall posture

The parts that hold power are carefully built, and the unit tests pin their behaviour:
- **Admin and auth:** production-only on the exact `www` Host, Origin-only same-origin checks that fail closed, a three-route allowlist in front of Better Auth, an owner check by GitHub numeric id at both sign-in and session time, and a pinned `X-Forwarded-Proto`.
- **Integrations:** compare-and-swap writes for the Spotify and Instagram tokens, and a status JSON that never selects a token column.
- **Cron:** fails closed when its secret is unset.
- **SQL:** every query is parameterised.

What remains is at the edges:
- one response body that skips the redaction the rest of the codebase applies (SEC-1)
- cost exposure from anonymous traffic on Vercel Hobby and Neon, where the in-memory limiter is not a real control (SEC-2, SEC-3)
- third-party-supplied URLs fetched without host pinning (SEC-4)
- a PGP key published with no fingerprint (SEC-5)

There is no injection, XSS, CSRF or authorization bypass that I could make work.

---

### SEC-1. The cron route returns unredacted error text and the raw run summary in its response body
- Severity: low
- Kind: secrets
- Where:
  - pages/api/cron/sync-instagram.js:85 (`detail: error.message` on 503)
  - pages/api/cron/sync-instagram.js:91 (`detail: error.message` on 500)
  - pages/api/cron/sync-instagram.js:79 (`res.status(200).json(summary)`: `errors[].error`, `blob`, `resize`, `warnings`, captions)
  - pinned by tests/integration/cron-sync-instagram.test.mjs:46–48 and :63
- Attack:
  - Who: anyone holding `CRON_SECRET`. That includes Vercel's cron runner, and anyone the secret leaks to through a copied curl command, shell history or a Vercel log drain.
  - Steps: they call `GET /api/cron/sync-instagram` with the bearer token.
  - Result: on a failure, the body carries whatever the thrown message said. The test fixture shows the realistic case, a Meta error that quotes `access_token=IGQV…`: the log line is redacted, but the response is pinned as raw. The dry-run summary's `blob` field is `${error.name}: ${error.message}` from the Blob SDK, which can describe credentials. The 200 summary also returns `errors[].error` messages unredacted.
  - Escalation: a leaked cron secret, which on its own only triggers a bounded sync, can become the Instagram long-lived token.
- Preconditions and why guards don't stop it:
  - The bearer check is sound, so this is reachable only with the secret.
  - `describeError` and `redact` are applied to the log line (line 90) and to what `finishRun` stores in `sync_runs` (lib/sync-runs.js:115), but not to the HTTP body.
  - The admin route redacts these same fields (lib/admin/instagram-sync-route.js:134–135); the cron route does not.
  - Meta normally doesn't echo tokens, so in practice the leak needs an unusual upstream message.
- Fix:
  - pages/api/cron/sync-instagram.js: change both `detail: error.message` to `detail: redact(String(error?.message ?? ""))`.
  - On success, return `redact(summary)`, or better, the same trimmed shape the admin route builds: counts plus shortcodes, with no captions and no per-post error text. Vercel only needs the status.
  - Tests to change:
    - tests/integration/cron-sync-instagram.test.mjs, "a failed sync is logged as its redacted message, never the Error object": the expected `detail` becomes `…access_token=[redacted]`.
    - The empty-message test at :63 stays `""`.
  - No production step needed.
- Verify: extend that integration test to assert `!JSON.stringify(res.body).includes("IGQVJsecretvalue123")`. Add a unit test with a fake `syncInstagram` that returns `summary.blob = "BlobError: token=abc…"` and assert the body says `[redacted]`.
- Effort: S     Confidence: high

### SEC-2. Anonymous traffic can bypass every public cache, and the in-memory limiter does not bound it
- Severity: low (medium if the Neon project is on the Free plan; see below)
- Kind: dos/cost
- Where:
  - pages/api/nowplaying.js:4 (no-store by design)
  - pages/api/toptracks.js:38
  - pages/api/bookshelf.js:137
  - lib/snapshots.js:7–8
  - lib/rate-limit.js:15–30 (used only by `/api/snapshots`)
  - lib/db.js:39 (pool max 3)
- Attack:
  - Who: an anonymous visitor with a loop.
  - Steps: request `/api/toptracks?x=<n>`, `/api/bookshelf?limit=8&x=<n>` and `/api/snapshots?limit=6&x=<n>`, or a forged but valid `cursor`, since any UUID and date pair passes `decodeCursor`. `/api/nowplaying` needs no buster at all.
  - Why it works: Vercel's CDN keys on the full query string, so each request is a cache miss, which means a function invocation plus an upstream call: Spotify, Goodreads (up to 60 s of wall time when Goodreads stalls, since rss-parser defaults to a 60 s timeout), or two Postgres queries.
  - Results:
    - Hobby function and invocation quotas are used up.
    - Spotify returns 429 to the app, and the widgets show "Not Playing" for everyone. Note: 429 does not trip the dead latch, which reacts only to `invalid_grant`.
    - **Neon compute never scales to zero.** One snapshots request with a cache buster every ~4 minutes keeps the compute awake. On Neon's Free plan, a minimum-size compute running all month uses more than the plan's monthly compute allowance, and then Neon suspends the compute. That takes down /snapshots, Spotify token refreshes and /admin until the month resets.
- Preconditions and why guards don't stop it:
  - `rateLimit` is per instance (Fluid compute fans out across instances), runs inside the billed function after the invocation has already been paid for, and is easy to evade from a large IPv6 range.
  - Its `x-forwarded-for` key is fine on Vercel, which sets that header itself; spoofing is not the issue here.
  - TODO.md:147 already lists "Rate-limit the public API routes at the edge (maybe)". This finding adds the cache-busting and Neon angles that the TODO entry does not mention.
- Fix:
  1. **(Kevin, production step, Vercel dashboard)** Add a Vercel Firewall rate-limit rule on `/api/*` excluding `/api/cron/*` and `/api/auth/*`, for example 60 requests/min per IP with a deny/429 action. Check that the Hobby plan allows a rate-limit rule; I am not sure of the current Hobby allowance.
  2. Remove the cache-busting room in code. In `/api/toptracks`, `/api/bookshelf` and `/api/snapshots`, answer 400 to any query key outside the route's allowlist (`[]`, `["limit"]`, `["limit","cursor"]`). In bookshelf, also restrict `limit` to the values the page sends.
  3. Set `parser = new Parser({ timeout: 10_000, maxRedirects: 2, … })` in pages/api/bookshelf.js.
  4. Kevin: check which Neon plan the project is on. If it is Free, consider a spending-capped paid plan or accept the risk.

  No existing test asserts the current lenient query handling. tests/snapshots.test.mjs covers only `toSnapshotPost`.
- Verify: add tests/snapshots-route-query.test.mjs (unit, with a fake pool): `GET /api/snapshots?x=1` gets 400 and the pool is never queried; `?limit=6&cursor=<valid>` still gets 200. Locally, `curl -s -o /dev/null -w '%{http_code}' 'localhost:3000/api/toptracks?x=1'` gets 400.
- Effort: S (code) + S (Kevin's dashboard rule)     Confidence: medium (the Neon consequence depends on the plan)

### SEC-3. `/_next/image` is live even though no page uses `next/image`, so anonymous traffic can spend the Hobby image-optimisation quota
- Severity: low
- Kind: dos/cost
- Where: next.config.js:12–36 (no `images` key). No `next/image` import anywhere in components/ or pages/ (I grepped).
- Attack:
  - Who: an anonymous visitor.
  - Steps: request `/_next/image?url=/<public image>&w=<allowed width>&q=75` across the ~36 images in public/ (including public/emojis) and every allowed width. Locally, `url=/me.jpg&w=640&q=75` and `w=3840` both return 200; an off-list width or quality returns 400, and a remote URL returns 400.
  - Result: several hundred distinct transformations, which repeat whenever the 4-hour default cache TTL lapses. That spends Vercel Hobby's monthly image transformation and cache-write allowance on a feature the site does not use.
- Preconditions and why guards don't stop it: Next 16's qualities default (`[75]`) and the fixed widths bound each sweep, but nothing bounds how often it repeats. No `remotePatterns` are set, so this is not SSRF.
- Fix: in next.config.js add `images: { unoptimized: true }`. With that set, next-server.js:193 answers 404 for `/_next/image`, and Vercel provisions no optimiser. Nothing renders differently, because no component uses `next/image`. Add an assertion to tests/next-config.test.mjs: a new test "image optimisation is off", asserting `config.images.unoptimized === true`. No production step needed.
- Verify: after the change, `curl -s -o /dev/null -w '%{http_code}' 'http://localhost:3000/_next/image?url=%2Fme.jpg&w=640&q=75'` returns 404.
- Effort: S     Confidence: medium (I am sure of the mechanism; the size of the Hobby quota is from memory)

### SEC-4. Server-side fetches trust URLs from Instagram's responses, and media downloads have no streaming size cap
- Severity: low
- Kind: ssrf
- Where:
  - lib/blob-store.js:62–78 (`downloadMedia(url)`: any scheme or host, redirects followed, `response.arrayBuffer()` before the size check)
  - lib/instagram-sync.js:59, 70 (`media_url` straight from the Graph response)
  - lib/instagram.js:381–385 (`paging.next` is fetched with the current `access_token` appended, with no check that it is still `graph.instagram.com`)
  - lib/instagram.js:411–414 (`shortcodeFromPermalink` regex is unanchored, so `permalink` is stored as `instagram_url` without validation)
  - components/PhotoPost.tsx:193 (that URL rendered as an href)
- Attack:
  - Who: a third-party content source, meaning Meta's API response, or anything that can alter it.
  - Results:
    - A `paging.next` naming another host receives the live Instagram token.
    - A `media_url` pointing at an internal or metadata address is fetched from the function. On Vercel there is little to reach, and the bytes must still pass `probeMedia`'s magic-byte sniff before upload.
    - A chunked response with no Content-Length is read fully into memory before the 100 MB check, so it can exhaust the function's memory.
    - A permalink such as `javascript:…//instagram.com/p/x` would pass the regex. React 19 blocks `javascript:` hrefs, so this is not XSS today.
- Preconditions and why guards don't stop it:
  - TLS to graph.instagram.com means only Meta controls these values, so realistic exploitability is low. The fix is cheap defence in depth.
  - `probeMedia` (lib/media-probe.js:73) stops non-media from being stored, but not from being fetched.
- Fix:
  - lib/instagram.js `fetchRecentMedia`: parse `next` with `new URL(next)` and stop paginating unless `origin === GRAPH_HOST`.
  - lib/blob-store.js `downloadMedia`: require `https:`, and a hostname ending in `.cdninstagram.com` or `.fbcdn.net` (both before the fetch and on `response.url` after redirects). Read `response.body` with a running byte count, and abort past `MAX_DOWNLOAD_BYTES`.
  - lib/instagram.js `shortcodeFromPermalink`: anchor the regex to `^https:\/\/(www\.)?instagram\.com\/(p|reel|tv)\/([A-Za-z0-9_-]+)\/?`. Store a rebuilt `https://www.instagram.com/p/<shortcode>/` rather than the raw permalink.
  - Tests to change: check tests/instagram-sync-select.test.mjs for fixtures whose permalinks use other forms, and update them. No production step needed.
- Verify: add tests/blob-store.test.mjs with tests/helpers/fetch-stub.mjs:
  - `downloadMedia("http://169.254.169.254/x")` rejects before the stub is called.
  - A stub that streams 101 MB with no content-length rejects without buffering all of it.

  Add a test of `fetchRecentMedia` with a stubbed page whose `paging.next` is `https://evil.test/…`: the second fetch is never made.
- Effort: S–M     Confidence: high (the code facts) / low (the exploitability)

### SEC-5. The /contact PGP key has no fingerprint on the page and is fetched by 64-bit key ID from pgp.mit.edu
- Severity: low
- Kind: other (integrity)
- Where: components/pages/Contact.tsx:26 and :28
- Attack:
  - Who: anyone who can upload to the keyserver. pgp.mit.edu accepts unverified uploads and third-party signatures and UIDs; it is an SKS-era server.
  - Result: a correspondent following the page's instructions gets whatever the keyserver returns for `0x10062475CF2EDFB7`. The page gives no full fingerprint to check it against. A 64-bit ID collision is expensive, but a flooded or substituted result, or the server simply being down, is not. The page tells people to use the key for "secure communication", so the integrity of that key is the whole point.
- Preconditions and why guards don't stop it: nothing on the site pins the key. No copy is served from the site, and the site has no WKD.
- Fix:
  - Components/pages/Contact.tsx: print the full 40-hex fingerprint.
  - Serve the armoured key from the site itself, for example `public/pgp.asc`. Add a next.config.js header rule for `/pgp.asc` with `Content-Type: application/pgp-keys`. The generic rule's `nosniff` already applies.
  - Optionally add WKD (`public/.well-known/openpgpkey/hu/<hash>`) or link keys.openpgp.org instead of pgp.mit.edu.
  - No test asserts this today; extend tests/next-config.test.mjs if a header rule is added.
- Verify: `curl -sI localhost:3000/pgp.asc` returns 200 with `content-type: application/pgp-keys`. Running `gpg --show-keys public/pgp.asc` prints the same fingerprint that the page shows.
- Effort: S     Confidence: high

### SEC-6. Public API routes log raw Error objects, bypassing describeError
- Severity: info
- Kind: logging
- Where:
  - pages/api/bookshelf.js:148 (`console.error("[api/bookshelf]", error)`)
  - pages/api/snapshots/index.js:131 (`console.error("[api/snapshots]", error)`: a pg error object with stack, `detail` and `where`)
  - pages/api/toptracks.js:27–35 (an unguarded `item.artists[0].name` throws a TypeError that Next logs whole and answers with a bare 500)
  - lib/instagram-sync.js:679 (`error.message` unredacted)
  - lib/spotify.js:113/122/153 (already passes through `redact`)
- Attack: no external attacker. A hostile or broken upstream response can put its text into Vercel's runtime logs, and AGENTS.md says "Never log tokens, secrets or raw errors". lib/redact.js:88–90 itself lists these as not yet converted. pg and rss-parser errors carry host names and SQL context, not credentials, so this is consistency, not a leak.
- Fix:
  - Replace each call with `console.error("[api/…]", describeError(error))`.
  - In toptracks, use optional chaining (`item.artists?.[0]?.name ?? ""`, the same for `album` and `external_urls`) and wrap the map in try/catch, returning `{is_working:false}`.
  - At lib/instagram-sync.js:679, use `redact(error.message)` for both the log and `summary.errors`.
- Verify: a unit test for the bookshelf handler whose parser rejects with `new Error("x access_token=abc")`: assert the logged line contains `[redacted]` and is a string, not an Error.
- Effort: S     Confidence: high

### SEC-7. Public pages send no script CSP, HSTS or Permissions-Policy
- Severity: info
- Kind: headers
- Where: next.config.js:24–29 (public pages get `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Content-Security-Policy: frame-ancestors 'self'` only)
- Attack: none today. Every piece of third-party text is rendered as React text: Instagram captions, Goodreads titles and reviews (HTML-stripped server-side), Spotify names. Hrefs from data get React 19's `javascript:` blocking, the site has no `dangerouslySetInnerHTML`, and MDX comes from the repo only. A CSP would be a second layer if that ever changed.
- Preconditions: Vercel normally adds HSTS on its edge. Kevin should confirm that once himself with `curl -sI https://www.kevinwong.co | grep -i strict` (I did not send it).
- Fix:
  - Add to the generic rule:
    - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`
    - `Strict-Transport-Security: max-age=63072000; includeSubDomains`, but only if every subdomain is HTTPS (Kevin decides)
    - `Cross-Origin-Opener-Policy: same-origin`
  - Start any script CSP as `Content-Security-Policy-Report-Only`. The pages router's inline `__NEXT_DATA__`, the next-themes inline script and Emotion's inline styles mean an enforcing policy needs nonces (via middleware) or `'unsafe-inline'`.
  - Keep `frame-ancestors` in the same header value. tests/next-config.test.mjs ("admin and auth paths deny framing and indexing; public paths keep 'self'") asserts the exact CSP value, so it must change with any CSP edit. "admin header keys use the generic rule's casing…" constrains the key casing.
- Verify: update tests/next-config.test.mjs to assert the new headers on `/` and `/api/nowplaying`, then `curl -sI localhost:3000/ | grep -iE 'permissions-policy|strict-transport'`.
- Effort: S (headers) / M (CSP)     Confidence: high

### SEC-8. The Goodreads fetch can follow a redirect from https to http, and reads an unbounded body
- Severity: info
- Kind: config
- Where: pages/api/bookshelf.js:3 (default `Parser` options); node_modules/rss-parser/lib/parser.js:72–94
  - rss-parser picks `http.get` or `https.get` per hop from the `Location` header.
  - It accumulates the body with `xml += chunk`, with no cap.
  - It defaults to `maxRedirects` 5 and `timeout` 60 s.
- Attack: if Goodreads, or anything on its redirect path, answered with `Location: http://…`, the next hop would carry the feed URL in cleartext. Goodreads shelf-feed URLs normally include a per-user `key=` parameter, which I could not confirm without the env. A huge body costs memory and time.
- Preconditions: Goodreads is the only realistic actor. xml2js 0.5.0 with sax does not expand external or DTD entities, so there is no XXE or billion-laughs exposure (checked).
- Fix: fetch the feed yourself with `fetch(feedUrl, { redirect: "error", signal: AbortSignal.timeout(10_000) })`, cap the body at about 2 MB while reading it, then call `parser.parseString(text)`. Or at least pass `{ timeout: 10_000, maxRedirects: 0 }`.
- Verify: a unit test with a fetch stub that returns a 302 to an `http:` URL: the handler answers 502 and the stub sees one call.
- Effort: S     Confidence: medium

---

## Hardening worth doing (not vulnerabilities)

- `.gitignore`: replace `.env*.local` and `.env` with `.env*`, plus `!.env.example` if one is ever added, so a `.env.production` can never be committed.
- `sharp(buffer, { failOn: "error", limitInputPixels: 40_000_000 })` in lib/image-resize.js:53. Instagram's largest is about 21 MP; the default of about 268 MP lets a decompression bomb take about 1 GB.
- Spotify and Instagram tokens are stored in plaintext in `integration_tokens`, while Better Auth's GitHub tokens are encrypted (`encryptOAuthTokens`). Consider encrypting them at rest with a key derived from an env secret.
- The app connects with the role that also runs DDL. A separate least-privilege runtime role (DML only on the app's tables) would limit the damage from any future injection. Production step: Kevin runs it.
- `npm run spotify:reauth` with no flag prints the refresh token to the terminal (scripts/spotify-reauth.mjs:233–240). Consider making `--save` the default, or requiring `--print`, so tokens don't end up in scrollback or in agent transcripts.
- gray-matter executes `---js` front matter. Posts are repo-authored, so this is fine, but `matter(source, { engines: { js: () => { throw new Error("js front matter disabled"); } } })` in lib/mdx.js:27 closes it off.
- The cron route accepts POST as well as GET. Vercel only sends GET, so narrowing to GET removes a surface.
- Turn on Dependabot alerts (already TODO.md:83).
- Refresh this worktree's node_modules (`npm ci`) so local checks run Next 16.4.6, not 16.4.2.

## Checked and found sound

- **Admin gate** (lib/admin/guard.js):
  - `isAdminEnabled` needs `VERCEL_ENV=production` and the exact Host, and reads Host only, never X-Forwarded-Host (tests/admin-guard.test.mjs:21–51). Vercel routes by Host, so the Host can't be spoofed into production.
  - Order: no-store, then 404, then 403, then 500/401, pinned at :111–171.
  - `isSameOrigin` is Origin-only, with exact match, and a missing Origin fails (:67, :127, :136).
- **Auth allowlist:** `AUTH_ALLOWLIST` is frozen and matched exactly on METHOD plus path, with no URL parsing (:192–228). `forwardAuthRequest` pins X-Forwarded-Proto and drops `:authority` (:269).
- **Better Auth configuration** (lib/auth.js):
  - GitHub only, no scopes, and `validateOwner` on the numeric id, which never returns false.
  - Account linking off, email and password off.
  - Sessions last 24 h with no refresh and no cookie cache. Secure cookies are forced, and the origin and CSRF checks are pinned on.
  - Production refuses `TEST`, `BETTER_AUTH_TRUSTED_ORIGINS` and `BETTER_AUTH_SECRETS`.
  - `disabledPaths` covers every router path (integration test).
  - The `/sign-in/social` body allowlist stops `scopes` and `idToken`.
  - The placeholder email domain is `.invalid`.
- **/admin pages:** `ownerForPage` runs first, a 404 when disabled, a redirect when signed out, and it throws rather than render on an owner-check failure. The pages also send noindex and `frame-ancestors 'none'`.
- **CSRF on admin mutations:** both POST routes (instagram/sync, spotify/authorize) check Origin before reading the session, and the instagram route's body parser is off until after the gate. The status route is GET-only and not readable cross-site (no CORS).
- **Spotify reconnect:**
  - A 32-byte state in a `__Host-` HttpOnly, Secure, Lax cookie with a 600 s lifetime, cleared on every answer and compared in constant time.
  - The redirect_uri is fixed, and no open redirect is possible: every location is a constant or an enum code.
  - Code replay is stopped by Spotify's single use plus the one-shot cookie.
  - Owner session is rechecked, and only the `crypticpixel` account with every scope is accepted.
- **No token material reaches the client:** `readSpotifyStatusRow` and `INSTAGRAM_TOKEN_SQL` select no token column, `dead_reason` is redacted, and the activity details pass through `redact`.
- **Audit log:** an event allowlist; refusals capped at 1/hour per id and 5/hour overall in SQL; strangers' rows are excluded from the activity list; everything is rendered as React text. Its growth is bounded by owner actions.
- **Cron authentication:**
  - Fails closed on an unset or empty secret.
  - Constant-time comparison over SHA-256 digests.
  - A replay can only run a bounded sync: the lease, the 1,800-per-30-days ceiling, and only posts that are missing.
- **SQL:** every value is a bind parameter. The only interpolations are module constants (lib/admin/status.js:34/39, lib/sync-runs.js:85–87/156/169). The snapshots cursor is JSON-parsed, UUID-regex checked, date-normalised and bound.
- **`sslFor`:** TLS verification is on for every non-loopback host and for any URL carrying host, hostaddr or service parameters. It is never `rejectUnauthorized: false`.
- **Scripts:**
  - `db:apply` refuses non-local targets without `--yes` and refuses pooler hosts.
  - `db:test reset` refuses anything but a local `kw_test*` database, and checks the name against a regex before using it in `create database`.
- **Migrations:** idempotent. No grants, drops of data, or `security definer`. Undo scripts are manual only.
- **Secrets in the repo and its history:** I scanned all refs for realistic GitHub, Blob, Instagram, Spotify, Stripe and Postgres secret shapes, plus PEM blocks.
  - The only hits are placeholder Neon URLs (`ep-quiet-sky-123456…`) in tests/db-apply.test.mjs:18–20 and tests/test-db.test.mjs:17/205, plus a superseded plan doc.
  - No `.env` file was ever committed.
  - No `NEXT_PUBLIC_*` variables. No browser source maps.
  - tests/fixtures/prod-schema.sql is schema-only, with no owners, grants, roles or data.
- **Client side:**
  - No `dangerouslySetInnerHTML` outside the Chakra snippets.
  - Every `target="_blank"` carries `rel` with noreferrer or noopener.
  - Data-driven hrefs get React 19's `javascript:` blocking.
  - Meta renders a constant origin plus the path, with no JSON-LD.
  - The Dock's `cloneNode` copies only the site's own DOM (cloned scripts don't run).
  - localStorage holds only a tip-dismissed flag.
  - Clickjacking: `frame-ancestors 'self'` on public pages and `'none'` on admin.
- **lib/macos.ts:** fixed URLs, 5 s timeouts, output used as text only.
- **Goodreads XML parsing:** xml2js 0.5.0 (past the 0.4.x prototype-pollution fix) on sax, with no external entities and no DTD expansion.
- **Sitemap and robots:** the sitemap lists only `NAV_ITEMS`, `PROJECTS` and post slugs, with no /admin or API paths. robots.txt names only `/api/cron/`, which is already behind a secret.
- **Dependencies:**
  - `npm audit` and `npm audit --omit=dev` both report 0.
  - better-auth is exact-pinned at 1.7.12. I know of no advisory affecting 1.7.12, but I am not certain of the full advisory list.
  - The `auth` dev dependency is Better Auth's own CLI: package.json repository `better-auth/better-auth`, directory `packages/cli`, same version, used by scripts/auth.config.mjs. It is not a typosquat by its metadata.
  - The only install script is `unrs-resolver`, an ESLint dependency.
  - No `.github/` workflows.
- **Spotify dead latch and job_locks:** neither can be reached by an anonymous caller. The latch trips only on Spotify's `invalid_grant`, the lease is touched only by authenticated sync paths, and ISR on /projects can't be triggered on demand (there is no revalidate API).
