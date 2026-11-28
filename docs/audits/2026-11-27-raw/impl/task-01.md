# Task 1 (RM-1): run unit tests in parallel

Implemented: `package.json` gains `test:unit` (globs `tests/*.test.mjs`, `tests/admin/*.test.mjs`, parallel);
`test` is now `npm run test:unit && ... --test-concurrency=1 "tests/integration/**/*.test.mjs"`;
`test:integration` unchanged. AGENTS.md `npm test` row replaced verbatim from the block.

Results
- `npm run test:unit`: pass 343, fail 0 (3.3 s).
- `time npm test` with the local DB: unit 343 pass, then integration 215 pass, 0 fail; 21.8 s wall.
- `npm test` with `.env.test.local` hidden (restored afterwards): 343 pass, then 4 pass, 0 fail, the DB test skipped; 5.9 s wall.
- `npm run lint` and `npx tsc --noEmit`: clean.

TDD: not applicable (script change); the suite is the safety net.
Browser checks not run: none needed.
Concerns: none.
