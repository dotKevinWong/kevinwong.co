# Task 39: final-review fix wave

1. AGENTS.md "Areas with no tests": `lib/instagram.js` now said to lack DB-free tests only apart from `fetchRecentMedia`'s paging guard (tests/instagram-fetch.test.mjs) and `shortcodeFromPermalink` (covered through selectMissing in tests/instagram-sync-select.test.mjs; no direct test).
2. Desktop.module.css: inside the existing `@container (max-width: 560px)` block, after the 82px rule, a nested `@media (pointer: coarse)` sets `.finderToolbar { padding-left: 88px }`. It sits after the 82px rule because a coarse-only rule placed in the earlier coarse block (~line 413) would lose the cascade. No JS-mirrored constant involves the toolbar padding.
3. TODO.md: removed the Zoom hit-area item; added three optional minor follow-ups.

Browser checks not run: narrow Finder under touch emulation (Back button clear of Zoom hit area), mouse layout unchanged at 82px.
