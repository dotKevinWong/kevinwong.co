# Task 6 (SEC-3): turn off the unused /_next/image optimizer

## Implemented
- `next.config.js`: added `images: { unoptimized: true }` (with the block's comment) after `poweredByHeader: false`. Headers untouched.
- `tests/next-config.test.mjs`: new test "image optimisation is off".

## TDD
- RED: `node --test tests/next-config.test.mjs` -> 3 pass, 1 fail (`actual: undefined, expected: true`), as expected.
- GREEN: same command -> 4 pass, 0 fail.

## Full checks
- `npm run lint` clean; `npx tsc --noEmit` clean.
- `npm test`: 354 unit pass (baseline 353 + 1) and 215 integration pass.

## Browser checks not run (orchestrator)
- Restart preview (config change), then `curl -s -o /dev/null -w '%{http_code}' 'http://localhost:3000/_next/image?url=%2Fme.jpg&w=640&q=75'` -> expect 404.
- `/`, `/projects`, `/stats`, `/snapshots` still show their images.

## Concerns
None.
