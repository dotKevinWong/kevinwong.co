# Task 24: Keep window sizes across a small-screen visit (UD-5)

**Status:** DONE

## What I implemented

This implements the corrected fix from `verify-ui-desktop-admin.md` `### UD-5`. The optional focus hand-off is left out, as the dispatch said.

`components/desktop/Desktop.tsx`:
- Added the module-level constant `const WINDOWED_QUERY = "(min-width: 64em)";` and changed the hook call to `useMediaQuery(WINDOWED_QUERY)`.
- In the ResizeObserver callback, `setBounds(next)` still runs on every resize. Only the clamp is now guarded:
  ```ts
  // Parked windows (below 64em) keep their frames; they're clamped when they come back.
  if (window.matchMedia(WINDOWED_QUERY).matches) dispatch({ type: "clamp", bounds: next });
  ```
- The constant did not exist before this change. A search for the query string found it in two places: `Desktop.tsx:41`, now replaced, and `components/Sidebar.tsx:52` (`useMediaQuery('(min-width: 64em)')`). The block changes only Desktop, so `Sidebar.tsx` is untouched and still has its own copy of the string.

`tests/desktop-window-manager.test.mjs`: added the block's optional characterization test. It opens a Finder frame of 820×560 and dispatches `clamp` to 375×700, then to 960×800. The frame stays 375×560 after both, which shows that `clamp` shrinks a frame and never grows it back. A comment in the test points at the guard in Desktop.tsx.

## TDD evidence

The block says to test the fix by hand only, because the reducer is correct and the bug is in Desktop's wiring. No unit test can go RED for this fix.
- The new test describes the reducer as it already behaves, so it passed on the first run, as it should. Command: `node --test tests/desktop-window-manager.test.mjs` gave 6 passed, 0 failed.
- The orchestrator reproduced the bug before the edit: at 1280×800 a Finder window opened at 820×560, and after a resize to 375×700 and back it was 375×560.

## Full checks (run once)

- `npm run lint`: clean.
- `npx tsc --noEmit`: clean.
- `npm test`: 364 of 364 unit tests passed (the baseline of 363 plus the new test). All 215 integration tests passed. 0 failed, 0 skipped.
- `curl http://localhost:3000/projects` returned 200 from the preview that was already running.

## Files changed

- `components/desktop/Desktop.tsx`
- `tests/desktop-window-manager.test.mjs`
- `docs/audits/2026-11-27-raw/impl/task-24.md` (this report)

## Self-review

- The change matches the block, with nothing extra.
- `setBounds` still runs on every resize, so `openWindow` and `defaultFrame` always get the real size.
- The media query is checked when the resize arrives, not read from React state, so the stale-`bounds` ordering problem described in the block does not apply.
- Crossing back above 64em changes the desktop's width, so the observer fires with the query already matching and clamps to the real size.
- `window.matchMedia` is called only inside the ResizeObserver callback, which runs only in the browser, so server rendering is unaffected.

## Browser checks not run (for the orchestrator)

The /projects desktop has no automated tests. These checks come from the block and the brief:
1. At 1280×800, open Finder (820 wide). Resize to 375×700, then back to 1280×800. Finder should be 820 wide again.
2. Rotate a tablet from 1024×768 to 768×1024 and back. The window sizes should be kept.
3. Narrow the window from 1440 to 1050 px while staying at or above 64em. Windows should still be pulled into view.
4. Zoom a window, then resize from 1280 to 375 and back to 1280. The window should fill the desktop.
5. Minimize a window during the visit below 64em. It should keep its Dock thumbnail.
6. Check light and dark themes.
7. With reduced motion on, nothing should animate.

## Concerns

None. One follow-up the block didn't ask for: `Sidebar.tsx` still has its own copy of the `(min-width: 64em)` string. I didn't add a shared constant because that is outside this task's scope.
