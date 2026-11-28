# Task 11 (RM-5): JSDoc types of the client-safe lib files

Implemented the corrected RM-5 block: `// @ts-check` first line in the six files, the JSDoc annotations in
format.js, messages.js and fetcher.js (JSDoc cast on the `new Error(...)` line), and the AGENTS.md stack paragraph.

## Evidence
- Step 1 (before): the scoped `tsc --ignoreConfig ... checkJs` command reported 17 errors (format.js 5, messages.js 10,
  fetcher.js 2: lines 5 and 10), as expected.
- Step 3 (after): the same command exits 0 with no output; `npx tsc --noEmit` clean; `npm run lint` clean.
- `npm test`: 358 pass, 0 fail (unit). `npm run db:test -- reset && npm run test:integration`: 215 pass, 0 fail.

## Files
AGENTS.md, lib/admin/{format,messages,client,limits}.js, lib/site.js, lib/fetcher.js.

## Browser checks not run
None needed (comments and one JSDoc cast; no emitted JS change).

## Concerns
None.
