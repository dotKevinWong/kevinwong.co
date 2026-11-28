# Task 9 (DC-2): drop seven unused exports

Removed the `export` keyword (nothing else) from: `normalizeMedia` (lib/snapshots.js), `folderFor` (lib/blob-store.js),
`FIXTURE`, `TEST_ENV_FILE`, `dumpSchema` (scripts/test-db.mjs), `postJson` (components/admin/api.ts),
`OTHER_PROJECT_PORTS` string (tests/helpers/db.mjs).

Step 1: `git grep -n -w` per symbol found no importer outside the defining file. `lib/admin/client.js` postJson and the
non-exported Set in scripts/test-db.mjs are look-alikes, not importers.

Results: eslint clean; `tsc --noEmit` clean; `npm run test:unit` 358 pass / 0 fail; `npm run db:test -- reset` then
`npm run test:integration` 215 pass / 0 fail (REQUIRE_TEST_DB=1; `npm test` also 215 integration).
No TDD red step (no behaviour change). Browser checks not run: none needed.
