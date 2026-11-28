# Task 10: Remove PhotoPost's sourceName and mediaCount props (DC-3 + DC-13)

Implemented the DC-3 and DC-13 edits only (RM-15 untouched; the "seen" set and `mediaByPosition` stay).
- `components/PhotoPost.tsx`: deleted `mediaCount: number;` and `sourceName?: string;` from the props;
  `const mediaCount = props.media.length`; `const sourceName = "Instagram"`.
- `components/pages/Snapshots.tsx`: deleted `mediaCount={post.mediaCount}` and `sourceName="Instagram"`.

Block grep `git grep -n "sourceName\|props.mediaCount"` in code: only PhotoPost.tsx:90,192,195 (the block
says 92,194,197; the two deleted interface lines shift each by 2). Same three sites, nothing else.
Checks: `npx tsc --noEmit` clean; `npm run lint` clean; unit and integration tests all passing
(integration 215/215 after db:test reset). No TDD step (no DOM tests; the integration test pins the invariant).
Diff read: the rendered JSX is unchanged apart from the two removed props. The values are equal
(mediaCount == media.length by the API invariant, sourceName literal is the same).
Browser checks not run: /snapshots error state renders as before (orchestrator).
Concerns: none.
