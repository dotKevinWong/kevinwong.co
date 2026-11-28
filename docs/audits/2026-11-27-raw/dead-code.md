# Dead-code sweep, 2026-11-27 (raw)

Summary:
1. The 2026-11-05 sweep held up. No dead files, no dead dependencies, no unused CSS classes, no stale `eslint-disable`, and no Cloudinary or Listening Timeline code is left (only history in README, TODO and `sql/003` comments).
2. The largest item by size: 9 public files (about 1.8 MB), which TODO.md already lists and nothing references. It is the only "delete now" item with real weight.
3. The new findings are small: 6 exports used only inside their own file, a prop that is always the same value, and the still-present `caption_emojis` column with 2 tests that write or read it.
4. Stale docs: an old version number in TODO.md, gaps in the AGENTS.md map, and "not committed yet" in the 2026-11-05 audit.
5. Counts: A 3, B 2, C 4, D 6. About 25 source lines removable, plus about 1.8 MB of assets.

Method: every `export` in lib/, components/, scripts/ and tests/helpers/ was matched against importers by **resolved module path and imported name**. Static imports, re-exports, `await import()` with destructuring, and `new URL(..., import.meta.url)` preloads all count. A name-only `git grep -w` was used as a cross-check. `tsc --noUnusedLocals --noUnusedParameters` ran on the TS project (clean) and again with a scratch config that sets `checkJs` over lib/, pages/api/, scripts/ and tests/. That run found only the positional `context` parameter of Better Auth's `validateUserInfo` callback (`lib/auth.js:101`) and test fakes. `eslint --report-unused-disable-directives-severity error` on components, lib, pages and scripts: clean. Every Desktop.module.css class was checked against `styles.X` in components/desktop: all used (`.dark` is `:global`).

## (A) Safe to delete now

### DC-1. Nine unreferenced files in public/ (already tracked)
- Severity: low     Kind: dead-asset
- Where: `public/finder.png` (401 KB), `public/spotify.png` (626 KB), `public/terminal.png` (634 KB), `public/cahillclub_folder.png`, `public/dragonbot_folder.png`, `public/gray_folder.png`, `public/yellow_folder.png`, `public/vercel.svg`, `public/emojis/books.png`; TODO.md:94-97
- Proof: `git grep -n -F "<name>"` for each, over the whole repo (posts, CSS, docs and README included), finds only TODO.md:95-97. The `*-dock.png` variants are the ones `components/desktop/apps.ts` uses. Emoji images are loaded dynamically as `/emojis/${x}.png` from `components/Emoji.tsx:9` and `components/projects/ProjectDetail.tsx:115`. The values passed in are `symbol="backhand-index-pointing-left"` (`pages/blog/[id].tsx:66`) and the `emoji:` strings in `components/projects/data.ts:109-123`. `git grep -n '"books"\|symbol="books'` finds no match, and posts/*.mdx use no `Emoji`.
- Caveat: these are public URLs, so an outside site could hotlink one. TODO.md tracks the deletion as "Delete unreferenced files", so it is not a new finding.
- Fix: `git rm` the 9 files and tick or remove the TODO.md:94-97 bullet. The "Shrink oversized images" bullet below it stays.
- Behaviour change: the 9 URLs return 404
- Lines removed (rough): 3 (TODO), about 1.8 MB binary     Confidence: high

### DC-2. Six exports used only inside their own file
- Severity: low     Kind: dead-export
- Where:
  - `lib/snapshots.js:19` `normalizeMedia`, used only by `toSnapshotPost` at :38
  - `lib/blob-store.js:37` `folderFor`, used only by `pathnameFor` at :51. The function itself must stay, as the 2026-11-05 M1 correction says. Only the `export` keyword goes.
  - `scripts/test-db.mjs:30` `FIXTURE`, `:31` `TEST_ENV_FILE` and `:168` `dumpSchema`, used only inside the script: `main()` at :225 and :226, `loadTestEnv` at :126, and `resetTestDatabase` at :161.
  - `components/admin/api.ts:7` `postJson`, used only by the three wrappers in the same file.
- Proof: a path-aware importer scan (as described under Method) reports `prodImporters=0 testImporters=0` for all six. Cross-check: `git grep -nw normalizeMedia` finds only lib/snapshots.js:19 and :38. `git grep -nw folderFor -- lib scripts pages components tests` finds only lib/blob-store.js:37 and :51. `git grep -nw "FIXTURE\|TEST_ENV_FILE\|dumpSchema" -- tests scripts` finds only lines in scripts/test-db.mjs. `git grep -n "admin/api"` shows that AdminPage, InstagramCard and SignInPage import only `signOut`, `runInstagramSync` and `startGitHubSignIn`. The dynamic import in tests/test-db.test.mjs:52 loads `tests/helpers/db.mjs`, not the script.
- Caveat: none. This follows the same policy as 2026-11-05 L4. `postJson<T>` in api.ts is a deliberate typed wrapper: keep the function and drop only the `export`.
- Fix: delete the word `export` in the six places. Nothing else changes.
- Behaviour change: none
- Lines removed (rough): 0 (6 keywords)     Confidence: high

### DC-3. `PhotoPost`'s `sourceName` prop is always "Instagram"
- Severity: low     Kind: unreachable
- Where: `components/PhotoPost.tsx:29` (the prop), `:92` (`props.sourceName || "Instagram"`), `components/pages/Snapshots.tsx:172` (`sourceName="Instagram"`, the only caller)
- Proof: `git grep -n "<PhotoPost"` finds only Snapshots.tsx:164. `git grep -n sourceName` finds only the 3 lines above and the two render sites at PhotoPost.tsx:194 and :197.
- Caveat: it is a hook for other sources that never came. PhotoPost has no tests, so check /snapshots by hand. It renders the same text either way.
- Fix: drop the prop from the interface and the call site, and use the literal `"Instagram"`. Either inline it at :194 and :197, or keep `const sourceName = "Instagram"`.
- Behaviour change: none
- Lines removed (rough): 2     Confidence: high

## (B) Delete with a caveat

### DC-4. The `caption_emojis` column is still in the schema, and two tests still touch it
- Severity: low     Kind: leftover
- Where: production `instagram_posts.caption_emojis` (`tests/fixtures/prod-schema.sql:85`); `tests/integration/admin-status.test.mjs:44-45` (the seed insert writes `caption_emojis` explicitly with `'{}'::text[]`, the same as its default); `tests/integration/instagram-sync-runs.test.mjs:312-319` (asserts the default); AGENTS.md:159
- Proof: `git grep -n caption_emojis -- lib pages scripts components` finds no match. The only remaining references are the fixture, the two tests, AGENTS.md:159 and the history in the 2026-11-05 audit.
- Caveat: dropping the column is production DDL, which Kevin has to run. 2026-11-05 L7 left it as "⚠ data decision". It is not in TODO.md. Rollback safety: no deployed code since e4a1eaa reads or writes it, so dropping it does not break the rollback target. Confirm that before running.
- Fix:
  - **Now, zero-risk:** remove `caption_emojis` and its `'{}'::text[]` value from the seed insert in admin-status.test.mjs:44-45, because the default gives the same row.
  - **If Kevin decides to drop it:**
    - add `sql/008_drop_caption_emojis.sql` (begin, `set local lock_timeout`, `alter table instagram_posts drop column if exists caption_emojis`, commit) and an undo in sql/undo/
    - delete the instagram-sync-runs.test.mjs:312-319 test
    - re-dump or edit the fixture
    - update AGENTS.md:159, the `sql/` range in the AGENTS.md map, and the planned `sql/000` note in TODO.md:124
- Behaviour change: none for the site. One column fewer in the DB.
- Lines removed (rough): 10     Confidence: high (unused) / the drop needs a decision

### DC-5. `public/kw.jpg` (already tracked under "Needs a decision")
- Severity: low     Kind: dead-asset
- Where: `public/kw.jpg`; TODO.md:76-77
- Proof: `git grep -n -F kw.jpg` finds only TODO.md:76.
- Caveat: TODO.md asks Kevin to check for outside hotlinks first. Not new.
- Fix: delete it after his check, and remove the TODO bullet.
- Behaviour change: /kw.jpg returns 404
- Lines removed (rough): 2 (TODO)     Confidence: high

## (C) Stale docs and comments

### DC-6. TODO.md's ESLint 10 item names an old eslint-config-next version
- Severity: low     Kind: stale-doc
- Where: TODO.md:104
- Proof: it says "`eslint-config-next` 16.4.2 still depends on `eslint-plugin-react` 7.x". package.json and package-lock.json are at 16.4.6 (commit 64bbfb9), and lock:5550 still has `"eslint-plugin-react": "^7.37.0"`. The blocker still holds, but the version is stale.
- Caveat: none
- Fix: change "16.4.2" to "16.4.6".
- Behaviour change: none
- Lines removed (rough): 0     Confidence: high

### DC-7. The AGENTS.md map leaves out live files
- Severity: low     Kind: stale-doc
- Where: AGENTS.md:25-26, :45, :60-62, :84-86
- Proof: compared against `git ls-files`.
  - The components line (:45) leaves out `Card`, `Emoji`, `SiteTitle`, `SidebarToggle`, `SidebarContext` and `navItems`. `navItems` is described later.
  - The lib lines leave out `site.js` (described at :77 but not in the map) and `admin/limits.js` (described at :195 but not in the map's admin line at :60).
  - The tests/helpers list (:25-26) names 4 of 7 helpers. It leaves out `cli-fetch-stub`, `fake-blob-env` and `resolve-extensionless`.
  - :84-86 says `Desktop.tsx` "holds … the tip banner (localStorage `projects:tip-dismissed`) and the focus hand-off". Since L36 these live in `components/desktop/hooks.ts` (`TIP_KEY` at :35, `useTipBanner`, `useKeyWindowFocus` and `useAppScreenRoute`), and Desktop.tsx:12, :63 and :106 only call them.
- Caveat: none
- Fix: add the missing names to the map lines, and reword :84-86 as "uses `useTipBanner`, `useKeyWindowFocus` and `useAppScreenRoute` from `desktop/hooks.ts`".
- Behaviour change: none
- Lines removed (rough): 0     Confidence: high

### DC-8. The 2026-11-05 audit still says its changes are uncommitted
- Severity: low     Kind: stale-doc
- Where: docs/audits/2026-11-05-codebase-audit.md:31 ("It is not committed yet.") and :65 ("Nothing is committed yet.")
- Proof: `git log --oneline -- docs/audits/2026-11-05-codebase-audit.md` shows the work landed in e4a1eaa and 3c01b05.
- Caveat: it is a dated record. Annotate it rather than rewrite it.
- Fix: replace the two sentences with "Committed in e4a1eaa (and 3c01b05 for the Cloudinary finish)."
- Behaviour change: none
- Lines removed (rough): 0     Confidence: high

### DC-9. The `publicId` field name is left over from Cloudinary
- Severity: low     Kind: leftover
- Where:
  - `pages/api/snapshots/index.js:87` (`'publicId', m.asset_pathname`)
  - `lib/snapshots.js:26`
  - `components/PhotoPost.tsx:16` and `:93` (the alt-text fallback)
  - `tests/snapshots.test.mjs:18` and `tests/integration/snapshots-route.test.mjs:75` and `:80`
- Proof: `git grep -n publicId` finds only these places. The value is now the Blob pathname, but the name is Cloudinary's `public_id`.
- Caveat: **this is live, not dead.** It is part of the public `/api/snapshots` JSON body and feeds the `<img alt>` fallback when a caption is empty. Renaming it changes the response body, which AGENTS.md forbids for a refactor without approval. Using a pathname such as `snapshots/202610/abc-0.jpg` as alt text is also poor for accessibility. That belongs to the public-pages auditor.
- Fix: none for this sweep. If Kevin wants it, rename it to `pathname` in all 7 places in one change (a deliberate API change), or drop the field and use `"Snapshot"` as the alt fallback.
- Behaviour change: yes, if done (the API body, and the alt text for posts with no caption)
- Lines removed (rough): 0–3     Confidence: high (that it is a leftover)

## (D) Test-only exports and other "report, probably keep"

### DC-10. Exports with no production importer, imported only by tests
- Severity: low     Kind: dead-export
- Where and proof (path-aware scan, `prodImporters=0`). Each one is used inside its own module, so only the `export` exists for tests:
  - `lib/admin/spotify-reconnect.js:27-82`: `CLEAR_STATE_COOKIE`, `stateCookie`, `newState`, `readStateCookie`, `statesMatch`, `completeSpotifyReconnect`
  - `lib/admin/messages.js:215` and `:225`: `checkResultMessage` and `importResultMessage`
  - `lib/auth.js`: `validateOwner`, `githubProfileToUser`, `buildAuthOptions`
  - `lib/admin/guard.js:99` `AUTH_ALLOWLIST`; `lib/admin/audit-log.js:11` `ADMIN_EVENTS`
  - `lib/macos.ts`: `FALLBACK_MACOS`, `kernelFor`, `compareVersions`, `parseReleaseTitle`, `parseSofa`, `pickLatest` (the 2026-11-05 L4 tests)
  - `lib/spotify.js:17` and `:48`: `SpotifyReauthRequiredError` and `createSpotifyClient`
  - `lib/spotify-oauth.js:33` `SpotifyOAuthError`; `lib/spotify-token.js:23` and `:44`: `SPOTIFY_PROVIDER` and `STORE_QUERY_TIMEOUT_MS`
  - `lib/instagram-sync.js:560` `selectMissing` (L35); `lib/instagram.js:218` `storeRefreshedToken`
  - `scripts/db-apply.mjs`: `parseArgs`, `directUrlFrom`, `isPoolerUrl`; `scripts/test-db.mjs`: `majorFromVersionNum`, `cleanDump`, `pgEnvFromUrl`, `queryOverride`, `assertResettable`, `migrationFiles`, `loadTestEnv`, `resetTestDatabase`
  - `lib/admin/sync-limits.js:13`: the re-export of `CHECK_MIN_GAP_MINUTES` and `IMPORT_WINDOW_HOURS`, which only `tests/integration/sync-limits.test.mjs:5` uses. `messages.js` imports them straight from `limits.js`, and only `PANEL_UPLOAD_CEILING_30D` has a production user (status.js:6).
- Caveat: these are the test seams that AGENTS.md describes (factories, pinned allowlists, pure parsers). Tests assert several of them, such as `AUTH_ALLOWLIST`, `ADMIN_EVENTS` and the gate order.
- Fix: keep all of them.
- Behaviour change: none     Lines removed: 0     Confidence: high

### DC-11. `storeToken` in lib/instagram.js has no production caller
- Severity: low     Kind: dead-export
- Where: `lib/instagram.js:197-203`; the comment at :209
- Proof: `git grep -n "storeToken\b" -- lib scripts pages` finds only the definition and the comment at :209. The re-seed CLI imports `STORE_TOKEN_SQL` instead (`scripts/instagram-token.mjs:21`) and runs it on its own pool. The only callers are 3 integration tests, used as seed helpers: `admin-instagram-sync.test.mjs:12` and `:110`, `cron-sync-instagram.test.mjs:4` and `:27`, and `instagram-sync-runs.test.mjs:9` and `:88`.
- Caveat: it is a correct, tiny wrapper that the tests rely on. The comment at :209 ("storeToken above is the deliberate re-seed path") is now slightly inaccurate, because the re-seed path is the CLI running `STORE_TOKEN_SQL`.
- Fix (optional): keep it, and reword :209 to "`STORE_TOKEN_SQL` above (run by `npm run instagram:token`) is the deliberate re-seed path". Or move `storeToken` into tests/helpers/ and update the 3 imports.
- Behaviour change: none     Lines removed: 0–7     Confidence: high

### DC-12. TypeScript types exported but used only in their own file
- Severity: low     Kind: dead-export
- Where:
  - `components/admin/types.ts`: `SpotifyState`, `RunStatus`, `AdminEvent`, `AuditRow`, `SyncPost`, `AdminOwner`, `AdminFlash`
  - `components/admin/api.ts:4` `PostResult`
  - `components/desktop/windowManager.ts:13` `WindowPhase`
  - `components/hooks.ts` `NowPlayingData`
  - `components/projects/data.ts` `ProjectTag`, `ProjectFeature`
- Proof: path-aware scan, with no importer in production or tests. Each type is used only to build another exported type in the same file.
- Caveat: exporting a shared types module's members is normal, costs nothing at runtime, and lets a future component name the type. `NowPlayingData` was exported on purpose by 2026-11-05 M3.
- Fix: keep. Un-export them only if a stricter lint (for example knip) is ever added.
- Behaviour change: none     Lines removed: 0     Confidence: high

### DC-13. `PhotoPost`'s `mediaCount` prop is redundant since every slide ships with the list
- Severity: low     Kind: unreachable
- Where: `components/PhotoPost.tsx:25` and `:66` (`Math.max(props.mediaCount, props.media.length)`), `components/pages/Snapshots.tsx:168`
- Proof: `/api/snapshots` builds `mediaCount` as `count(*)` and `slides` as `json_agg` over the same `instagram_media` rows (`pages/api/snapshots/index.js:79-94`). So `mediaCount === slides.length` for every post, and the `Math.max` is a holdover from when only slide 0 was sent (2026-11-05 M2).
- Caveat: `mediaCount` stays in the API body (it is public). Only the component prop is redundant. No tests cover PhotoPost.
- Fix (optional): use `props.media.length` and drop the prop.
- Behaviour change: none     Lines removed: about 3     Confidence: medium (it depends on the SQL invariant)

### DC-14. Two components/ui snippets export unused helpers (vendored)
- Severity: low     Kind: dead-export
- Where: `components/ui/color-mode.tsx` (`useColorMode`, `useColorModeValue`, `ColorModeIcon`, `LightMode`, `DarkMode`, `UseColorModeReturn`), `components/ui/tooltip.tsx` (`TooltipProps`)
- Proof: no importer outside the file. Every snippet **file** is imported: provider (`pages/_app.tsx:2`), color-mode (`Sidebar.tsx:22`) and tooltip (4 components).
- Caveat: AGENTS.md and eslint.config.mjs keep these as generated. 2026-11-05 L10 recommended no change.
- Fix: none.
- Behaviour change: none     Lines removed: 0     Confidence: high

### DC-15. Tests that still mention the retired recently-played scope
- Severity: low     Kind: leftover
- Where: `tests/spotify-oauth.test.mjs:111-114`, `tests/integration/admin-status.test.mjs:106-110`, `tests/integration/undo-005-006.test.mjs:64`, `tests/integration/undo-007.test.mjs:111`; TODO.md:29-30
- Proof: `git grep -n recently-played`
- Caveat: **live.** The stored production token still carries the scope until the reconnect due by 2027-03-21. These tests pin that an old token "lacks nothing", and the undo tests seed realistic rows.
- Fix: none now. After the reconnect, the TODO.md:29-30 bullet can go, and the two "lacks nothing" tests can stay as regression tests.
- Behaviour change: none     Lines removed: 0     Confidence: high

## Checked and found clean

- **Whole files:** every file in lib/, components/, pages/ and scripts/ has an importer or is a route, except `scripts/auth.config.mjs`. That one is live: it is the Better Auth CLI config that README:356, sql/007 and lib/auth.js:12 use (`npx --no-install auth check --config scripts/auth.config.mjs`).
- **The `auth` devDependency:** it is the pinned Better Auth CLI (`node_modules/auth/package.json`: "The CLI for Better Auth") that the command above runs. Keep it.
- **Dependencies:** every dependency is imported, apart from `@emotion/react` (a required peer of `@chakra-ui/react`), `@types/*` and `typescript` (implicit). `rss-parser` is used by both bookshelf and lib/macos.ts.
- **`overrides`:** all three still bite. gray-matter's nested js-yaml is still 3.15.2 with `argparse ^1` (lock:6467). `@vercel/cli-config@0.3.0` (from `@vercel/blob` → `@vercel/oidc@3`) still declares `zod 4.1.11`. `@typescript-eslint/typescript-estree` resolves to minimatch 11.0.5.
- **npm scripts:** every one is documented and points at an existing file. Every documented CLI flag (`--dry-run`, `--max-posts`, `--max-uploads`, `--probe-caption`, `--exchange`, `--save`, `--whoami`, `--update`, `--yes`, `dump-schema`, `reset`) is parsed by its script.
- **tests/helpers/:** all 7 helpers are imported. `cli-fetch-stub` is preloaded through `new URL(...)` in instagram-sync-runs.test.mjs:48.
- **tests/fixtures/prod-schema.sql** is loaded by `scripts/test-db.mjs:30` and :161. It has no `cloudinary_*` columns and no L9 index.
- **sql/undo/*:** all 3 are referenced by README and by integration tests.
- **Retired features in code:** Cloudinary, the `cloudinary_*` columns, the per-slide `[postId]/media` route, `snapshots-blob-backfill`, `instagram:repair`, Listening Timeline, `chart.js`, `extractEmojis`, Footer, toaster and `styles/`. No code or config references any of them. Cloudinary appears only in history notes (README:540-555, `sql/003` header, the `lib/blob-store.js:3` and `lib/media-probe.js:3` explanatory comments) and in the TODO.md account-closing task.
- **Desktop.module.css:** every class is referenced through `styles.X` (`.dark` is `:global`).
- **`eslint-disable`:** all 9 are still needed (the unused-directive check is clean). There are no `@ts-ignore`, `@ts-expect-error` or TODO/FIXME comments in code.
- **Config:**
  - next.config.js: every key is used, and tests/next-config.test.mjs asserts the headers.
  - tsconfig: `allowJs` is needed for TS files that import lib/*.js under `strict`.
  - eslint.config.mjs: both overrides are still used (the components/ui empty interfaces exist at color-mode.tsx:10 and tooltip.tsx:4).
  - vercel.json: the cron path exists.
- **Optional props and parameters:** the props that look unused are all passed with varying values: `Window` `variant`, `minSize` and `floating`, `PageShell` `scroll`, `Meta` `noindex`, `FolderGlyph` `size`, `badge` and `badgeFit`, `Visualizer` `paused`, `useNowPlaying` `resetOnChangeOf`. Library options such as `fetchImpl`, `timeoutMs` and `db` are test seams.
- **Docs:** README env vars match `process.env` reads. Every repo path cited in README, AGENTS, TODO or code comments exists. The identifiers AGENTS.md names all exist (`resetOnChangeOf`, `requiredScopeCount`, `deadSince`, `LeaseLostError`, the data-attribute contract, `MENUBAR_H`, `ICON_W`, `max: 3`).

## Notes outside this sweep (for the other auditors)

- `pages/api/snapshots/index.js:125` and `pages/api/bookshelf.js:149` log the raw `error` object, not `describeError(error)` as the AGENTS.md rule asks. The cron route already does it the AGENTS.md way.
- The worktree's `node_modules` has eslint-config-next **16.4.2**, while package.json and the lock say 16.4.6 (`npm ls` reports "invalid"). It was not reinstalled after 64bbfb9, so this sweep's lint run used 16.4.2.
