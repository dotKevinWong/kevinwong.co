# Task 26: Admin panel fixes (UD-12, UD-14, UD-15 Close button)

## Implemented
- New `components/admin/colors.ts` (no imports): `ERROR_TEXT = { base: "red.700", _dark: "red.500" } as const`.
- `color="red.500"` -> `color={ERROR_TEXT}` at AdminPage (sign-out failed), SpotifyCard (2), InstagramCard (last cron error); import added to each.
- UD-14: RunsTable error cell now `<Table.Cell minW="2xs" maxW="xs" whiteSpace="normal" wordBreak="break-word">` (title/truncate removed); InstagramCard `lineClamp={2}` dropped.
- UD-15: `<CloseButton size="sm" disabled={busy === "import"} />`. Padding and timer not done (Task 33 / skipped).

## Checks
- Step 2 grep (client/server split): no output (as expected).
- `npm run lint`: clean. `npx tsc --noEmit`: clean.
- `npm test`: 364 pass, 0 fail. Integration (db:test reset + test:integration): 215 pass, 0 fail.
- No TDD RED step: the block says "Test first: none automatic".

## Not run (orchestrator / Kevin)
Check /admin on production after deploy: error text colour in light mode, a long run error on a phone, Close disabled during an import.

## Concerns
None.
