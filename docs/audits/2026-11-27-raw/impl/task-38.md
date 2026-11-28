# Task 38: docs brought in line

Files: AGENTS.md, TODO.md, docs/audits/2026-11-27-website-audit.md. Docs only.

## AGENTS.md facts and how each was verified
- Last remapped 2026-11-28: date of the run.
- Unit count 365: `npm run test:unit` printed 365 pass; `npm test` 365 unit + 215 integration (0 skipped, local DB up). The "4 tests that need no DB" figure is from the ledger (Task 27 clean-archive run).
- `npm run db:test -- reset` in the commands table (brief's instruction).
- CI line: read `.github/workflows/ci.yml` (lint, tsc, npm test; push to main + pull_request; no DB so integration skips).
- tests/helpers list: `ls tests/helpers` shows 7 files (admin-fakes, cli-fetch-stub, db, fake-blob-env, fetch-stub, github-stub, resolve-extensionless). The `.ts` retry in resolve-extensionless is from the brief/ledger (Task 22); `tests/desktop-window-manager.test.mjs` exists (ls).
- Map components line: `ls components` shows Card, Emoji, SiteTitle, SidebarToggle, SidebarContext, navItems.ts, theme.ts.
- `components/theme.ts`: read; it has the gray.focusRing semantic token (gray.500 light) and the link `underline` recipe with `textDecorationColor: currentColor`; imported by `components/ui/provider.tsx`.
- `components/admin/colors.ts`: read; exports ERROR_TEXT, no imports.
- `lib/api-guard.js`: read; GET/HEAD only (405 otherwise), unknown query keys 400; `grep rejectUncacheable pages` hits pages/api/toptracks.js and bookshelf.js only.
- `lib/snapshots.js` exports encodeCursor and decodeCursor (grep).
- lib/admin listing and `lib/site.js` (DC-7): `ls lib` / `ls lib/admin`.
- Desktop hooks (DC-7): `components/desktop/hooks.ts` has TIP_KEY "projects:tip-dismissed"; Desktop.tsx imports useAppScreenRoute, useKeyWindowFocus, useTipBanner from it.
- Admin import rule (DC-7): `AdminCard.tsx` imports `../Card`, `AdminPage` uses `lib/fetcher`; colors.ts and types.ts exist.
- No-tests note: windowManager.ts has unit tests, desktop components none; `lib/instagram.js` line added as the DC-7 text says.

## TODO.md
- "Headings": Home's sr-only h1 and the 404 h1 verified by the ledger (Tasks 18, 21); text rewritten, Sidebar h2 remark kept.
- New "From the 2026-11-27 website audit" section: hardening lines from verify-security.md, deferred items, RM-10 leftover sites (verify-code.md RM-10), optional items, skipped decisions D5/D12/D13/D14, P1-P4 (P3 not read, P5 n/a), and the deferred minors from deferred-for-todo.md. I did not re-check the minors against the code; they are the orchestrator's findings.
- `lib/image-resize.js` line number dropped from the sharp item (drifted).

## Audit doc
- Status section added at the top with hashes from commits.txt (all `git cat-file -e` OK). IDs per commit follow the ledger and commit subjects. The ruled deviations are the five from deferred-for-todo.md.
- Intro sentence "Nothing in the code has been changed" replaced.

## Checks
`npm run lint` clean, `npx tsc --noEmit` clean, `npm test` 365 unit + 215 integration pass.
No browser checks (docs only).

## Fix round 1
- Audit Status: 5704e4e row now 'UP-2, UP-18 part 2'; baseline now '343 unit'.
- AGENTS.md: Card written as `../Card` (components/Card.tsx, Chakra only), not as an admin-local file (checked: AdminCard.tsx imports ../Card).
- TODO.md D13 line reworded: P5 is Kevin's production step in the plan.
Docs only; no code run.
