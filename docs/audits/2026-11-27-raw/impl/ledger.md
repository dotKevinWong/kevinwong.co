# Implementation ledger: 2026-11-27 website audit fixes

Branch `claude/website-audit-fixes-2026-11-27-aa3fd6`, worktree `security-vulnerability-updates-3e3b4b`
(Kevin's start prompt overrides the plan's worktree). One line per finished task: commit, checks, and
anything not verified.

Decisions (from Kevin's start prompt, 2026-11-28): D1 yes, D2 yes, D3 yes (gray + left-align), D4 yes,
D5 skip, D6 yes, D7 yes, D8 yes, D9 yes, D10 yes, D11 yes, D12 no, D13 skip, D14 skip (not checked),
P3 not read (skip Task 37). P1, P2, P4: Kevin does them.

Phase 6 rows to run: 27 (D1), 28 (D4, D5 no), 30 (D6), 31 (D8), 32 (D9), 33 (D10+D11).
Skipped: 29 (D5), 34 (D12 no), 35 (D13), 36 (D14), 37 (P3).

| Task | Commit | Checks | Not verified / notes |
| --- | --- | --- | --- |
| 0 | 13fc106 | audit docs committed | |
| 0 (baseline) | — | `npm ci` clean (Next 16.4.6, 0 vulns); lint + tsc clean; `npm test` 347/347 without the test DB, 558/558 with it (343 unit + 215 integration); `db:test -- reset` + `test:integration` 215/215; preview `/`, `/stats`, `/projects` 200 | `.env.test.local` created from the `kw-test-pg` container (README's recipe) so integration runs |
| 1 | (amended) | RM-1 as specified; test:unit 343/343; npm test 343 + 215 (DB) / 343 + 4 (no DB); wall 21.8 s with DB, 5.9 s without; review: Sonnet, approved | none |
| 2 | (amended) | RM-9 as specified, bodies byte-identical; tests/snapshots.test.mjs RED (missing export) then 7/7; unit 347, integration 215/215 (snapshots-route unchanged, green); review: Sonnet, approved | /api/snapshots is 500 locally (no DB in the dev server), as at baseline |
| 3 | (amended) | SEC-6 as specified; focused RED 4 failing then 29/29; unit 349, integration 215/215; toptracks malformed item now 200 {is_working:false} (block-stated); review: Sonnet, approved (minor: mixed indent in toptracks.js) | none |
| 4 | (amended) | SEC-2 + SEC-8 timeout; callers: only TopTracks (no query) and Bookshelf (?limit=all); api-guard RED then 3/3; unit 352, integration 215/215; curl 400/405/200 (orchestrator re-ran); browser: /bookshelf requests ?limit=all → 200 and shows the no-env state, /stats /api/toptracks → 200; review: Sonnet, approved | none |
| 5 | (amended) | SEC-1 + plan pin; pin PASS before change; cron integration RED (214/215) then 215/215, cron file 2/2 ran (orchestrator re-ran: 0 skipped); unit 353; review: Sonnet + Opus, both approved | Kevin after deploy: README dry-run still shows "blob":"ok" and "resize":"ok (…)"; minor: a thrown non-Error now gives detail "" (plan-mandated text) |
| 6 | (amended) | SEC-3; next-config test RED 3/1 then 4/4; unit 354, integration 215/215; preview restarted: /_next/image → 404; /, /projects, /stats, /snapshots serve plain img sources, /projects images all load; review: Sonnet, approved | none |
| 7 | (squashed) | SEC-4 do-now; RED 2 fail then 9/9; fix round 1 (Opus reviewer found a bypass in the block code: check now runs on the fetched URL, rejects userinfo, warns on unparseable next) RED 2 fail then 11/11; unit 358, integration 215/215; review: Sonnet approved, Opus approved after fix | deviation from the block text, recorded in the commit message |
| Phase 2 review | — | Opus: approved; lint, tsc, 358 unit + 215 integration (0 skipped) re-run by the reviewer; 18 crafted paging.next probes, none sent the token off graph.instagram.com | 3 minors deferred to TODO (non-string paging.next throws; pagination stop not in summary.warnings; cron detail "" for a thrown non-Error) |
| 8 | (amended) | DC-1; proof grep: only TODO.md + docs/; no dynamic path reaches the deleted files; unit 358, integration 215/215; browser: /projects Dock icons + folders load, /projects/dragonbot 15 emojis load; review: Sonnet, approved | kw.jpg kept (D14) |
| 9 | (amended) | DC-2: seven export keywords removed; no name, namespace or dynamic importer; unit 358, integration 215/215; review: Sonnet, approved | none |
| 10 | (amended) | DC-3 + DC-13 (RM-15 kept, D12 no); grep = block sites (+2-line drift); media.length == old mediaCount (same group, 1:1 map); tsc/lint clean; unit 358, integration 215/215; browser: /snapshots error state unchanged; review: Sonnet, approved | carousel with real data not visible locally |
| 11 | (amended) | RM-5; strict checkJs 17 errors (format 5, messages 10, fetcher 2) then 0 (reviewer re-ran); only non-comment change is the fetcher.js JSDoc cast; unit 358, integration 215/215; review: Sonnet, approved | none |
| 12 | (amended) | DC-6, DC-8, DC-11 text as specified; statements checked true (16.4.6, e4a1eaa, 3c01b05, STORE_TOKEN_SQL); unit 358, integration 215/215; review: Sonnet, approved | minor: one long comment line in lib/instagram.js (block text) |
| 13 | (amended) | UP-1; before (375 light): GitHub card x −22.5 w 420, section scrollWidth 398; after: 375 light + dark both cards x 24 w 327, scrollWidth 375; 768 and 1024 stacked at 420; 1440 side by side at 420 (dark; light checked at 375 and 1440); image space reserved before load; unit 358, integration 215/215; review: Sonnet, approved | none |
| 14 | (amended) | UP-2 + UP-18 part 2; 375 light + dark: ✕ visible, elementFromPoint(292,32) → Close, role=dialog aria-label "Site menu", tap ✕ closes (focus back on Open Menu), keyboard open puts :focus-visible ring on ✕; unit 358, integration 215/215; review: Sonnet, approved | none |
| 15 | (amended) | UP-12; 1440 light: focused sidebar buttons and Home links compute outline rgb(113,113,122) 2px; dark: rgb(161,161,170); /contact blue buttons keep rgb(59,130,246), gray X button gets gray.500; unit 358, integration 215/215; review: Sonnet, approved | pre-existing: the "Collapse sidebar" button uses the browser default focus ring (not in UP-12) |
| 16 | (amended) | UP-5 shell parts; / at 1440: navigation "Main", main, skip link (contentinfo remains until Task 17); skip link first Tab stop, fixed at 23,23, z-index 1600, on top of the sidebar; Enter then Tab → "SAP" in main; /stats current item: gray.200/600 light, gray.800/600 dark at 1440, in the 375 drawer and on the collapsed icon tile; /projects 1440: background click leaves body focused, open/minimize/restore (thumb)/keyboard-close work; 375: ?app=spotify opens, Back closes; review: Sonnet, approved | minor: hover on the current item hides its highlight (spec-exact); skip link adds #main to the URL |
