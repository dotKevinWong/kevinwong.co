# Task 33 report (UD-13 minimal, UD-15 padding)

Implemented:
- `components/admin/InstagramCard.tsx`: `checkResult` is now `{ result, libraryPosts } | null`, set with `libraryPosts: library.posts` after a Check. Added the during-render guard `if (checkResult && busy === null && checkResult.libraryPosts !== library.posts) { setCheckResult(null); setConfirmOpen(false); }`. It cannot loop: it only runs when `checkResult` is non-null and sets it to null. A derived `check = checkResult?.result ?? null` serves every reader (checkNotice, the list, Blob/Resize lines, Import button, dialog title, importConfirmText). No clock, no `Date.now()`. Optional notice skipped.
- `components/admin/AdminPage.tsx`: `p="6"` to `p={{ base: "4", md: "6" }}`; `mb="4"` on the loading row. Optional timer skipped.

Checks: client/server grep no output; lint clean; tsc clean; npm test 365 unit + 215 integration pass.
Browser checks not run: /admin is a 404 locally; Kevin checks the stale-Check clearing and phone padding in production.
