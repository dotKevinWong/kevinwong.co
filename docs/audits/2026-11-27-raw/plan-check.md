# Plan check: 2026-11-27 website audit fixes

Checked `docs/superpowers/plans/2026-11-27-website-audit-fixes.md` against the four verify files, the audit
summary and the repo at HEAD 64bbfb9 (read-only; I ran only `git grep`, `ls`, and one scoped `tsc --noEmit`).
Items 1 to 11 will make an implementer fail, stop, or pass a check that proves nothing. Items 12 to 29 are
places where the plan says something the block does not support, or leaves out something the block requires.
Items 30 to 38 are low.

## High

1. **Global Constraints, Task 0 Step 4, Task 5 Step 2 (and every "integration if Docker" step): `npm run db:test` alone does nothing.**
   - Plan: "`npm run db:test`, then `npm run test:integration`".
   - Code: `scripts/test-db.mjs:218-221` returns 1 and prints `Usage: npm run db:test -- dump-schema | reset` unless
     given exactly one argument. `README.md:140-141` uses `npm run db:test -- reset`. (AGENTS.md:21 has the same
     slip as the plan.) With the bare command the `&&` chain stops, so integration tests never run.
   - Fix, wording for the plan: "`npm run db:test -- reset && npm run test:integration` (needs the `kw-test-pg`
     container running, `docker start kw-test-pg`, and `TEST_DATABASE_URL` in the environment or `.env.test.local`;
     if either is missing treat it as 'Docker not available')". Apply to Global Constraints, Task 0 Step 4 and Task 5 Step 2.

2. **Task 8 Step 1: the proof as written always hits.**
   - Plan: "`git grep -n "<name without extension>"` ... Expected: no reference outside TODO.md ... Any hit: stop and report."
   - Code: counted outside docs/TODO.md: `finder` 25, `spotify` 403, `terminal` 28, `vercel` 104, `books` 13 hits.
     The step would stop on the first file. The block (DC-1, "Safety net") uses the file names with extension.
   - Run today: `git grep -n -E "finder\.png|spotify\.png|terminal\.png|_folder\.png|vercel\.svg|books\.png"` prints only
     `TODO.md:95`, `:96`, `:97`. That is the right expectation.
   - Fix: replace Step 1 with "Run `git grep -n -E "finder\.png|spotify\.png|terminal\.png|_folder\.png|vercel\.svg|books\.png"`.
     Expected: hits only in `TODO.md` lines 95 to 97. Any other hit: stop and report." In Step 2 change "tick or remove that
     entry" to "delete the `TODO.md` bullet at lines 94-97 (the 'Delete unreferenced files in `public/`' entry); keep the
     'Shrink oversized images' bullet". Step 3: the block names `/projects` and `/projects/dragonbot` (dock icons, feature
     emojis); it says nothing about `/bookshelf`, and no page uses `books.png`.

3. **Task 26 Step 2: the `git grep` is wrong, and "no output" is the wrong expectation.**
   - Plan: `git grep -n "from \"" components/admin | grep -v -E "lib/admin/(format|messages|client)|react|@chakra-ui|\./|\.\./ui|next"`, "expected no output".
   - Run today (before any change): prints `components/admin/AdminPage.tsx:3:import useSWR from "swr";`. Worse, the filter
     `\./` matches the `./` inside every `../` path, so every relative import, including a forbidden
     `../../lib/admin/sync-limits`, is filtered away. The check can never fail on the thing it is meant to catch.
   - Run today with a corrected command, output is empty (right expectation):
     `git grep -n -E "from [\"']\.\./\.\./(lib|pages)" components/admin | grep -v -E "lib/admin/(format|messages|client|limits)|lib/fetcher"`
     (it allows `lib/fetcher`, which `AdminPage.tsx:6` already imports; DC-7's corrected rule allows it).
   - Also fix the sentence in Global Constraints: "`components/admin/` may import only `lib/admin/{format,messages,client}.js` and import-free local files"
     contradicts the tree (`AdminPage.tsx:6` imports `lib/fetcher`) and DC-7's corrected text. Use: "may import only
     `lib/admin/{format,messages,client,limits}.js`, `lib/fetcher.js` and import-free local files (`colors.ts`, `Card`, `types`)".

4. **Task 22 Step 3: UD-3 does not use `pickWindowToActivate` in `openProject`.**
   - Plan: "use `pickWindowToActivate` in `Desktop.tsx`'s `activate` and `openProject`".
   - Block (UD-3 Change): `activate` uses `pickWindowToActivate`; "In `openProject`, `if (existing.minimized)` becomes
     `if (isRestorable(existing))`." (`Desktop.tsx:98-101`).
   - Fix: "UD-3: add `isRestorable` and `pickWindowToActivate` after `isVisible`; `activate` calls `pickWindowToActivate`
     (focus -> `dispatch focus`, restore -> `restore(pick.id)`, null -> bounce and `openWindow`); `openProject` replaces
     `existing.minimized` with `isRestorable(existing)`." Also fix the Interfaces line: Task 23 builds on the changed
     `activate` and `openProject` bodies (UD-1 and UD-3 "both edit `activate` and `openProject`; land UD-3 first");
     it does not call `pickWindowToActivate` directly.

5. **Task 20 before Task 34 breaks UP-10's ordering when D12 is yes.**
   - Block UP-10 "Lands with / after: after DC-3, DC-13 and RM-15 ... If RM-15 has landed, drop the `opacity` line."
     Plan runs Task 20 (UP-10, which writes `opacity={isSeen ? 1 : 0.6}`) before Task 34 (RM-15).
   - Fix: in Task 20 Step 2 add "keep `isSeen` and the `opacity` line (D12 defaults to no)"; in Task 34 add "if UP-10
     (Task 20) has landed, also delete the `opacity={isSeen ? 1 : 0.6}` line in its dot". Task 34 also has no edit text in
     `verify-code.md` (see item 25).

6. **Task 28 note "Skip if D5 is also yes: Task 29 covers it" is false.**
   - UP-7's block says "If UP-8 is accepted, do this inside the PageBody work instead", but UP-8's Change (PageBody,
     `h1` `size="2xl"`, `maxW` "4xl") contains neither the 70ch column, the responsive `size={{ base: "2xl", md: "3xl" }}`
     title, nor the post edits (`posts/building-my-pfsense-router.mdx:29`, `posts/nas-update-2023.mdx:16,64,79,83,87,92`).
     Its `h1` also conflicts with UP-7's.
   - Fix: "If D4 and D5 are both yes: do Task 29 first, then apply UP-7's `70ch` and title size inside the PageBody for
     blog posts, and still make UP-7's two `.mdx` heading edits."

7. **Task 19 Step 1: "the block's darker-green option" does not exist as an edit.**
   - Block UP-13 Change has only `colorPalette="gray"` (and says an `bg` override "would not hold on hover" because
     the solid recipe's `_hover` sets green.600 again). The "Needs Kevin" line mentions "keep green with a custom
     darker solid" with no edit.
   - Fix: "If D3(a) is no: do not change the colour; record 'UP-13 colour: 3.30:1, open' in the ledger and TODO.md.
     Write no workaround (a `bg` override fails on hover)."

8. **Task 11 Step 1 and Step 2: no command in the block, and "comment and annotation lines only" is wrong.**
   - Block RM-5 gives no literal command, only "re-ran `tsc --checkJs` (strict ...) over [six files]: 17 errors".
   - I verified this command today (17 errors, pre-change):
     `npx tsc --ignoreConfig --noEmit --checkJs --allowJs --strict --skipLibCheck --target esnext --module esnext --moduleResolution bundler --lib esnext,dom,dom.iterable lib/admin/format.js lib/admin/messages.js lib/admin/client.js lib/admin/limits.js lib/site.js lib/fetcher.js`
     (`--ignoreConfig` is needed: TS5112 refuses file arguments next to a tsconfig). Put it in Step 1; expect 17 errors,
     and 0 after Step 2.
   - Step 2: "`git diff` must show comment and annotation lines only" contradicts the block: `fetcher.js:9` becomes
     `const error = /** @type {Error & { status?: number }} */ (new Error(...))`, a changed code line. Fix: "no
     runtime change: the only non-comment line that changes is `lib/fetcher.js:9` (a JSDoc cast, emitted JS identical)".
   - Add the missing AGENTS.md text: `:11-12` rewritten as the block gives (the six modules opt in with `// @ts-check`).

9. **Task 21 Step 2: the curl check is the right idea but wrong as written.**
   - Plan: `curl ... | grep -c -E 'rel="canonical"|og:url'` prints `0`.
   - Code: `components/Meta.tsx:26-43`: with `noindex`, the head drops the canonical, `og:*` and `twitter:*` tags and emits
     `<meta name="robots" content="noindex, nofollow">`. So after UP-17 both patterns are gone and `0` is correct. But
     `grep -c` counts lines, and a Next page's `<head>` is usually one line, so "1" before the fix and "0" after is all it can
     show, and it never confirms `robots`. The block's own checks are `grep -c 'rel="canonical"'` -> 0 and
     `grep -c 'name="robots"'` -> 1.
   - Fix: "`curl -s localhost:3000/nope | grep -o -E 'rel="canonical"|property="og:url"' | wc -l` prints 0, and
     `curl -s localhost:3000/nope | grep -o 'name="robots"' | wc -l` prints 1; `/` still prints 1 for the canonical;
     'Go home' navigates to `/` at 375 and 1440."

10. **Task 35 drops most of DC-4's Files and all of Kevin's steps.**
    - Plan: "Write `sql/008`, its undo and its migration test; fix the two tests. ... Give Kevin one command for production."
    - Block DC-4: also Modify `AGENTS.md:64,159,190` (`001-007` -> `001-008`, and the `caption_emojis` sentence), `README.md`
      migrations table row, `TODO.md:124-134` (sql/000 note); the instagram-sync-runs test at `:312-319` is **deleted**, not
      "fixed"; `tests/fixtures/prod-schema.sql:84-85` only after Kevin confirms the drop. Kevin's steps: (1) code deployed,
      (2) he confirms no Vercel rollback target predates e4a1eaa, backs up per README "Database migrations" step 1, then runs
      `npm run db:apply -- --yes sql/008_drop_caption_emojis.sql`, (3) he re-dumps with `npm run db:test -- dump-schema`
      (reads production, only he runs it).
    - Fix: list all those files, say "delete the test 'an imported post leaves caption_emojis to its column default'", and
      replace "one command" with the three steps above. Add them to Task 38's hand-off as "P5 (DC-4)".

11. **Task 0 Step 1 and Step 2 will not leave `git status --short` empty.**
    `git status --short` today also lists `?? docs/superpowers/plans/2026-11-27-website-audit-fixes-start-prompt.md`, which
    Step 1's `git add` list omits. Step 2 expects an empty status. Fix Step 1: add that path (or say "or leave the start
    prompt out and expect only that line").

## Medium

12. **Task 13 Step 2 "the `VStack` alignment" is not an edit in the block.** UP-1 names `VStack align="left"`
    (`GitHubStats.tsx:16`) as a second cause, but its Change list has only `Card w="full"` (GitHubStats:15), the four images
    (`w="full" h="auto" htmlWidth/htmlHeight`) and `TopTracks.tsx:27` `Card w="full"`. Fix: "(`Card w="full" maxW="420px"` in both
    files, and on the four `<Image>`s replace `maxW="420px"` with `w="full" h="auto"` plus `htmlWidth={467} htmlHeight={195}`
    for stats and `htmlWidth={300} htmlHeight={165}` for top-langs; do not change `VStack align`)". Step 1: the block compares
    `main section`'s `scrollWidth` with 375 (today 398) and reads the cards' `getBoundingClientRect` (today x = -22.5, width 420),
    not `clientWidth`.

13. **Task 25 Step 3 measurement is not in the block.** UD-4 gives no `getBoundingClientRect` check (a `::before` has no rect).
    Its checks: Safari Responsive Design Mode with touch at 1180x820, tap each light 5 times; at 1280 with a mouse
    `getComputedStyle(document.querySelector('[aria-label^="Close"]').parentElement).gap` is still `8px`; lights look
    identical with a mouse, inactive windows still grey, a narrow (<560 px) Finder's lights do not overlap Back on touch.
    "dragging the title bar next to them still works" is the plan's own addition. The hit sizes are 20 px (inset -4) and,
    on `pointer: coarse`, 24 px centres with `gap: 12px`. Replace Step 3's check with these.

14. **Task 19 Step 2: "email and PGP links are visibly links (colour and underline)".** Block UP-6: the email link and the three
    OS links (`Contact.tsx:34-38`) get colour only (`color="fg.info"`); only the inline keyserver link gets
    `variant="underline"`. Fix: "email and the OS links compute `fg.info` (`rgb(37,99,235)` light, `rgb(163,207,255)` dark); the
    inline 'MIT PGP keyserver' link is `fg.info` and underlined."

15. **Task 22 Step 5 / Review Focus 5: UD-3 cannot be tested "with reduced motion".** Block UD-3: "With reduced motion, minimize is
    instant, so the window never has a `minimizing` phase." Fix: "repeat only as a regression check: with reduced motion a Dock click
    on a minimized app restores the one window". Also the block's checks that the plan omits: drag right shrinks to minSize
    (Finder 420, Spotify 380, Terminal 360); nw and sw corners (west stops at the left edge, north still stops at the menu bar);
    1024x768 as well as 1280x800; a window half off the left can shrink but not grow; two minimized windows -> the newer one
    returns; no thumbnail left in the Dock. "the other seven edges" is not in the block (it names e, s, n and the nw/sw corners).

16. **Task 16 Step 2: `aria-current="page"` is not added by UP-5.** Block: the current link "`a[aria-current=page]` computes the same as
    the others"; `aria-current` already exists. The fix adds only `_currentPage={{ bg: "colorPalette.muted", fontWeight: "semibold" }}`.
    Also: "moves focus to the content" is wrong; the block says Enter on the skip link makes "the next Tab land on the first link
    inside `main`" (no `tabIndex` on `main`). `/blog/[id]` and `/projects/cahillclub` highlight nothing (out of scope, block's
    "optional follow-up"). Missing checks: collapsed sidebar highlights the icon tile; `/projects` at 1440, click the desktop
    background, `document.activeElement === document.body`. Fix wording: "The Statistics button on /stats has `aria-current="page"` (already
    true) and now a gray.200 / gray.800 background and semibold text, in the sidebar (1440), the drawer (375) and the collapsed sidebar."
    Also note: `complementary "Now playing on Spotify"` appears only after Task 17; after Task 16 alone there is still a `contentinfo`.

17. **Task 5 Step 1 adds a test the block rejects.** Block SEC-1: "No new test for the 200 path: it is `redact` on a plain object, which
    `tests/redact.test.mjs` covers." Files per block: `pages/api/cron/sync-instagram.js` and
    `tests/integration/cron-sync-instagram.test.mjs` only. Plan adds `tests/redact.test.mjs`. It is harmless (the block's author
    checked the deep-equal by hand), but it is a file the block does not list. Fix: either drop Step 1, or write "(an extra pin beyond
    the block; keep it)". Also: without Docker the cron integration file skips, and the block says "it must be run"; add "if Docker is
    unavailable, mark Task 5 'integration not run' and ask Kevin to run it".

18. **Task 2 leaves out two things in RM-9.** Block: four tests, not two (`encodeCursor`, `decodeCursor` round trip, `decodeCursor`
    returns null for junk, and a `clampInt` test; import `clampInt, decodeCursor, encodeCursor`), and `lib/snapshots.js:10` loses
    `export` from `UUID_REGEX`. Step 1's "FAIL (not exported yet)" is true for the whole file (a missing named import fails all of it).
    Fix: "Add the block's four tests ... In `lib/snapshots.js` also drop `export` from `UUID_REGEX` (no importer left)."

19. **Task 3 then Task 4: Task 3's new test may break once the guard lands.** `tests/public-api-logging.test.mjs` (SEC-6) calls the
    bookshelf handler with a fake request that the block does not specify. After Task 4 the handler runs `rejectUncacheable(req, res, ...)`
    and then reads `req.query.limit` (no `?.`). A fake `req` with no `method` gets a 405, and one with no `query` throws.
    Fix: in Task 3 Step 1 say "fake requests carry `method: "GET"` and `query: {}`"; in Task 4 Step 4 add "re-run
    `node --test tests/public-api-logging.test.mjs`".

20. **Task 14 Step 2 "closes the drawer ... on Enter" is not in the block.** UP-2's checks: the ✕ is visible;
    `document.elementFromPoint(292, 32).closest('button')?.getAttribute('aria-label') === 'Close'`; tapping it closes the drawer; opening
    with the keyboard (Tab to "Open Menu", Enter) shows the focus ring on ✕. "Takes the first focus" is supported (block: initial focus
    is the Close button today, and a reorder would move it to "KEVIN WONG"). UP-18's check: `read_page` shows `dialog "Site menu"`
    (`<Drawer.Content aria-label="Site menu">`). Replace the Enter claim with the `elementFromPoint` check and the focus ring.

21. **Task 23 Step 3/4 omit most of UD-1's and UD-11's checks.** Add: next Tab from the new Finder window reaches "Close Cahill Club";
    Enter on an already-open Dock button moves focus back into its window; clicking a background window's list and pressing arrow keys
    scrolls the list with no ring; restore from a Dock thumbnail focuses the window; closing the last window sends focus to the desktop
    with no ring; crossing 64em with a window focused throws nothing. UD-11: the tip still shows, dismisses (x and click) and hides
    after 15 s; nothing visible is added; below 700 px it still sits above the Dock; with VoiceOver the tip is announced once. Step 1:
    `requestFocus()` must be called in every `activate` branch and the windowed branches of `openProject`, never in `Window`'s own
    dispatches; `useKeyWindowFocus(wm, rootRef, focusRequest)`.

22. **Task 17 omits checks from UP-4 and UP-18.** UP-4: `/stats` locally (no Spotify) shows "Top tracks are unavailable" with the same
    `fg.muted` colour (that is the TopTracks `:32` site); dark mode unchanged `rgb(161,161,170)`; "Not Playing" computes `rgb(82,82,91)`.
    UP-18 part 3: the progress track is `bg.emphasized` (needs a stubbed playing track in dark mode). UP-9's block checks, from a stubbed
    `/api/nowplaying` title of 40+ characters: reduced motion gives `animationName === 'none'`; hover gives `animationPlayState === 'paused'`.
    The plan's version ("behaves as the block describes otherwise") should say that.

23. **Task 18 Step 2 omits UP-3's blog check.** Block: `/blog/homebridge` (and any post with a `<Link>`) shows the body links underlined in
    both themes (`[id].tsx:46` gets `color="fg.info" variant="underline"` unconditionally; D2 is only about Home). Also Task 18's
    `Emoji.tsx` edit is `alt={props.label ?? ""}` (the prop is already optional in `Emoji.tsx:5`) and the `[id].tsx` Back link drops
    its `label`; the avatar edit removes `AvatarGroup` and sets `alt=""`; `Blog.tsx:22` gets `tabIndex={-1} aria-hidden="true"`.

24. **Task 24 differs from UD-5.** Block checks also: 1024x768 <-> 768x1024 (tablet rotate); a zoomed window resized 1280 -> 375 -> 1280
    fills the desktop; a window minimized during the visit keeps its Dock thumbnail; both themes; reduced motion. The "still pulls
    windows in" example in the block is 1440 -> 1050 (plan: 1100). The block's optional characterization test (`clamp` shrinks a
    frame) in `tests/desktop-window-manager.test.mjs` is not in Task 22; add "optional".

25. **Task 34 and Task 29 point to blocks that lack the edit.** `verify-code.md` "DC-3 + DC-13 (+ RM-15)" gives RM-15 only as a
    decision ("delete the 'seen' set, about 15 lines") with no before/after. The edit is in `redundancy-maintainability.md` RM-15
    (which the sceptic says is not equivalent for `props.media[index]`; keep `mediaByPosition`). Fix: "Spec: `redundancy-maintainability.md`
    RM-15 with `verify-code.md` DC-3's caveats; apply UP-10's note". Task 29 should also say "wrap `ProjectPage` only, never
    `ProjectDetail` (shared with the Finder)" and "after UP-1, UP-6, UP-11, UP-13 and UP-17" (the plan's "after all of Phase 4" covers it).

26. **Task 27 (RM-2): the SHA lookup command is unsafe for annotated tags.** `gh api repos/<owner>/<repo>/git/ref/tags/<tag>` returns the
    tag object's SHA when the tag is annotated, not the commit SHA that `uses:` needs. Fix: `gh api repos/actions/checkout/commits/<tag> --jq .sha`
    (resolves to the commit for either tag type), then check it equals `git ls-remote https://github.com/actions/checkout <tag>^{}`.
    Also keep the block's note that `npm ci` and a push are Kevin's.

27. **Task 31 (D8) wording.** Audit D8: "Terminal label and prompt colours". Block UD-9: `TerminalApp.tsx:39-40` `LABEL` `#3a71a4` -> `#5b93c7`
    and `DIM` `#2f5d86` -> `#4f86b8`; "prompt" is not a name in the block. Fix D8 to "Terminal LABEL and DIM colours", and the Task 31
    note to name both constants and both values.

28. **Task 26 Files is vague.** "the four call sites UD-12 lists ... and the dialog UD-15 names" is four lines in three files. Fix: Modify
    `components/admin/AdminPage.tsx` (`:72`), `components/admin/SpotifyCard.tsx` (`:49`, `:55`), `components/admin/InstagramCard.tsx`
    (`:112` colour, `lineClamp={2}` removed there too, and the `:213` `<CloseButton size="sm" disabled={busy === "import"} />`),
    `components/admin/RunsTable.tsx` (`:34`). Dark mode for `ERROR_TEXT` is `red.500` (block: leave dark as is), not `red.fg`; the
    plan's Task 20 uses `red.fg` for /snapshots correctly (that is UP-11's value).

29. **Task 10 omits the block's grep.** Add: "`git grep -n "sourceName\|props.mediaCount"` -> only `components/PhotoPost.tsx:92,194,197`."

## Low

30. **Task 4 Step 1 grep result.** Run today: `git grep -n -E "api/(toptracks|bookshelf)" -- components pages lib` prints
    `components/TopTracks.tsx:18` (`useSWR("/api/toptracks", fetcher)`), `components/pages/Bookshelf.tsx:90`
    (`useSWR(... "/api/bookshelf?limit=all" ...)`) and one false positive, `pages/api/bookshelf.js:149` (the log prefix
    `"[api/bookshelf]"`). Over the whole repo outside docs the only other hit is `AGENTS.md:40`. Expectation in the plan is right.
    "(plus any `limit=<n>`)" matches no caller. "The block's four `curl` checks" are three curls and one page load.

31. **Task 3 model.** Block says Sonnet, but it edits `lib/spotify.js` and `lib/instagram-sync.js` (token and sync paths). Kevin's global table
    puts "security" work on Opus and the plan's own Models line says "Opus implements anything touching ... tokens". Edits are log
    lines only; keep Sonnet if intended, but state it ("log-line edits only; Sonnet per the block").

32. **404 heading.** UP-17: "add `as="h1"` to `:9` here if UP-8 is deferred, which costs nothing." Task 21 does not, and Task 29 is gated on D5.
    Add to Task 21 Step 1: "also change `<Heading>` at `:9` to `<Heading as="h1">`".

33. **UP-5 ordering text conflicts inside the spec.** UP-5's own "Lands with / after: the NowPlaying group (UP-4)" says after; the spec's
    "Landing order" puts UP-5 (shell) in group 1 before group 2 (NowPlaying). The plan follows the landing order (Task 16 before 17), which is
    safe since UP-5 edits `NowPlaying.tsx:123` and UP-4 `:132`. Similarly UP-3 says "after UP-6" and UP-6 says "after UP-3". No action,
    but note it in the ledger.

34. **Decisions with no D or P number.** (a) DC-4's production steps (rollback target check, backup, run, fixture re-dump), see item 10;
    (b) UD-4 optional "Double-tap" tip wording (recommended: leave); (c) UD-15 optional `setTimeout` for the "Check enabled late" case
    (recommended: skip, low value); (d) UD-13 optional "New posts were imported" notice; (e) UP-5 optional "highlight Blog on posts";
    (f) SEC-5's optional content choice (keyserver link). Add (b) to (e) as "optional, default no" in Task 38's TODO list; Task 33's note
    should say "skip UD-15's timer".

35. **SEC-6 "closes RM-10" is only partly true.** RM-10 also lists `lib/macos.ts:154` (`String(error)`), `scripts/db-apply.mjs:126,143`,
    `scripts/test-db.mjs:242`, `scripts/instagram-token.mjs:130`, `scripts/spotify-reauth.mjs:205,294` (raw message or `redact(error?.message)`).
    SEC-6's Files do not touch them. Fix: Task 38 Step 2 adds "leftover raw-error sites from RM-10: those six".

36. **Stale TODO "Headings" line.** UP-5 side note: Home already has an sr-only `<h1>`, so the TODO line about Home is stale; only the 404 lacks
    one (fixed by item 32 or by UP-8). Add to Task 38 Step 2.

37. **Task 38 and Task 9 details.** Task 38 Step 1 should also list `components/admin/colors.ts` (Task 26) and the new `lib/snapshots.js`
    cursor exports. Task 9 "Files: the 7 lines" should name them: `lib/snapshots.js:19` `normalizeMedia`, `lib/blob-store.js:37` `folderFor`,
    `scripts/test-db.mjs:30` `FIXTURE`, `:31` `TEST_ENV_FILE`, `:168` `dumpSchema`, `components/admin/api.ts:7` `postJson`,
    `tests/helpers/db.mjs:8` `OTHER_PROJECT_PORTS`. For `postJson`, `git grep` also finds `lib/admin/client.js`'s own `postJson`; the block
    says tests import that one, so it is not an importer of `api.ts`. Step 2's "tsc and lint catch a missed importer" is true only for TSX;
    the `.mjs` importers show up in `npm run test:unit`.

38. **Audit summary (`docs/audits/2026-11-27-website-audit.md`): no wrong severity or action cell found; counts verified.**
    - Counted: 75 raw (UP 18, UD 17, SEC 8, DC 15, RM 17) + SEC-9 = 76. Fix now 45 = SEC-1,2,3,4,6,8 (6) + UP-1,2,3,4,5,6,9,10,11,12,13,16,17,18 (14)
      + UD-1,2,3,4,5,6,7,11,12,14,15,16 (12) + RM-1, DC-1, DC-2, DC-3, DC-13, RM-5, RM-9, DC-6, DC-7, RM-16, DC-8, DC-11 (12) + RM-10 (1).
      Waiting or deferred 16 = UP-7,8,14,15; UD-8,9,10,13,17; SEC-7, SEC-9; RM-2, DC-4, DC-5, RM-3, RM-11. Refuted or dropped 15 = SEC-5;
      DC-9,10,12,14,15; RM-4,6,7,8,12,13,14,15,17. Total 76. High 2 (UP-1, UP-2); medium 10 (UP-3,4,5,6,9,12; UD-1, UD-3; RM-1, RM-2). All match.
    - Per-section tallies: UD "10 confirmed, 6 corrected, 1 partly refuted" and SEC "4 confirmed, 3 corrected, 1 refuted, 1 added" match the verdict
      columns. UP "7 confirmed, 11 corrected" matches the verify file's sentence but not its own table's leading words (9 CONFIRMED, 9 CORRECTED;
      UP-1 and UP-2 read "CONFIRMED (...corrected)"). Nit: write "9 confirmed (two with a corrected detail), 9 corrected".
    - Nit, Headline: "make two log lines follow the redaction rule" understates SEC-6: it is two routes, the sync's per-post line and two Spotify lines.
    - Nit, "three-line change to `resolve-extensionless.mjs`": the block's snippet adds a nested try/catch of about six lines.
    - Decision rows D1 to D14 and P1 to P4 match the blocks' recommendations, apart from D8's "prompt" (item 27).

## Per-task coverage, files, models, order (the other checks asked for)

- **Files.** Match the union of the blocks' Files lists except: Task 5 (extra `tests/redact.test.mjs`, item 17), Task 2 (also drops the `UUID_REGEX` export,
  item 18), Task 10 and Task 9 (named only by line, items 29, 37), Task 26 (vague, item 28), Task 35 (missing six files, item 10). Every path
  exists today or is marked Create (`lib/api-guard.js`, `tests/api-guard.test.mjs`, `tests/public-api-logging.test.mjs`, `tests/instagram-fetch.test.mjs`,
  `components/theme.ts`, `components/admin/colors.ts`, `tests/desktop-window-manager.test.mjs`, `.github/workflows/ci.yml`; all absent now).
  `node_modules` in the worktree is a real directory (not a link into the main checkout), so Task 0's `npm ci` is safe.
- **Model.** No task is below its block's Implementer tier. (Opus in the plan over Sonnet in the block for Tasks 2, 27 is fine.) See item 31 for Task 3.
- **Order.** Respected: RM-3 before UD-2/UD-3 (Task 22 Step 1); UD-3 before UD-1 (22 before 23); SEC-6 before SEC-2/SEC-8 (3 before 4); SEC-6 before
  SEC-1 (3 before 5); DC-3/DC-13 before UP-10/UP-11 (10 before 20); UP-1 and UP-4 before UP-15 (UP-15 deferred); UP-8 after UP-1/6/11/13/17; UP-12 before UP-14;
  UD-13 after UD-15 (33 after 26). Violated: UP-10 vs RM-15 (item 5). Same-lines pairs with an explicit order: Tasks 3/4 (toptracks, bookshelf),
  22/23 (`activate`, `openProject`). No other two tasks edit the same lines.
- **Coverage.** Every "do now" block is in a Phase 1 to 5 task or Task 38. Every defer/decision block is in Phase 6, Task 38 Step 2 or the audit tables.
  Gaps are items 34 to 36.

Consistent (no problems found beyond the cross-cutting items above): Task 1, 6, 7, 9, 12, 15, 30, 32, 33, 36, 37, and Task 39.
