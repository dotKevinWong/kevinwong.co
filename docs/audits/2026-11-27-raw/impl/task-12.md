# Task 12 report (DC-6, DC-8, DC-11)

Applied the three blocks' corrected text exactly, found by quoted "before" text:
- TODO.md: `eslint-config-next` 16.4.2 -> 16.4.6 (the "Next 16.3.6 builds with it" line left as is).
- docs/audits/2026-11-05-codebase-audit.md: lines 31 and 65 now say it was committed in e4a1eaa (and 3c01b05 for the Cloudinary finish).
- lib/instagram.js: comment now names STORE_TOKEN_SQL (run by `npm run instagram:token`). storeToken and its export kept. The edited comment line is longer than the others, as the block's text dictates.

Checks: lint clean, tsc clean, npm test 358/358, integration (after db:test reset) 215/215. No TDD step (docs/comment only).
Browser checks not run: none needed.
