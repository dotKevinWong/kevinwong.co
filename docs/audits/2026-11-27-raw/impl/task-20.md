# Task 20: /snapshots error state and carousel dots (UP-11, UP-10)

Implemented both blocks as specified, in components/pages/Snapshots.tsx and components/PhotoPost.tsx.

- UP-11: destructured `mutate`; first-load error is now a column Flex with `Text color="red.fg" role="alert"` ("Snapshots couldn't load.") and an outline sm "Try again" button calling `mutate()`; load-more error uses `red.fg`.
- UP-10: altText is "Photo i of N" (or "Photo"); dots Flex is `mt={1} justify="center" wrap="wrap"` with no gap; each dot is a 24px (`boxSize="6"`) grid button with `aria-current`, containing an 8px span. `isSeen`, the seen set and the `opacity` line are kept (D12 = no).

Anchoring after Task 10: edits found by quoted text. `mediaCount` is the local `props.media.length`, already in scope, so altText uses it directly. All before strings matched exactly once.

Checks: lint clean, tsc clean, npm test: 215 tests pass (test DB present; run output shows the integration count). Not TDD: UI-only, no tests cover these components.

Browser checks not run (orchestrator): /snapshots error state at 375 and 1440, light and dark (red.fg computes rgb(153,25,25) / rgb(252,165,165); "Try again" sends a new GET /api/snapshots). Carousel dots and alt text cannot be seen locally (no data): check on production after deploy (24x24 buttons, one aria-current="true" per card, image names "Photo 1 of N", wrapping with more than 11 slides, clicking switches slides).
