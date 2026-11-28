# Task 13: /stats cards fit a phone (UP-1)

Implemented Step 2 only. `components/GitHubStats.tsx`: `<Card w="full" maxW="420px">`; the two stats
images got `w="full" h="auto" htmlWidth={467} htmlHeight={195}` and the two top-langs images
`w="full" h="auto" htmlWidth={300} htmlHeight={165}` (replacing `maxW="420px"`). `components/TopTracks.tsx`:
`<Card w="full" maxW="420px">`. `VStack align` and `Card.tsx` untouched.

Checks: `npm run lint`, `npx tsc --noEmit`, `npm test` all clean: 358 unit pass, 215 integration pass.
No TDD (no tests cover these files).

Browser checks NOT run (orchestrator): /stats at 375x812 light then dark after SVGs load: both cards
x 24, width 327; `document.querySelector('main section').scrollWidth === 375`. At 768, 1024, 1440: both
cards 420 wide, stacked at 768/1024, side by side at 1440; no image distortion or jump before load.

Concerns: none.
