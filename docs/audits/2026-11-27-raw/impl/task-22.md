# Task 22: window-manager unit tests, west resize limit, activate while minimizing (UD-2, UD-3, UD-16)

**Status:** DONE. Spec: `verify-ui-desktop-admin.md`, the section "Can `windowManager.ts` be unit-tested from
`.mjs` as it is?", UD-2, UD-3 (CORRECTED) and UD-16 (CORRECTED).

## What I implemented

- **Resolver (the section, RM-3).** `tests/helpers/resolve-extensionless.mjs` now retries a missing relative
  specifier with `.js` and then with `.ts`, exactly as the section shows. Its header comment names
  `components/desktop/*.ts` as a second user. No source file or tsconfig changed for this.
- **Test file** `tests/desktop-window-manager.test.mjs` (directly in `tests/`, so `test:unit`'s
  `tests/*.test.mjs` glob picks it up). It imports the hook first and then loads windowManager.ts with a dynamic
  `await import(...)`. Five tests:
  1. smoke: open → phaseEnd → minimize (animated) → phaseEnd → restore → phaseEnd (Step 1).
  2. UD-2's test verbatim: the west edge stops at x = 0; a window starting at x = −100 cannot grow; shrinking
     stops at minSize; the east edge characterization.
  3. UD-3's test verbatim: the Dock pick for a minimizing Spotify is `restore spotify-1` (plus
     `isRestorable` is true for it).
  4. UD-3's second test: one Spotify already minimized (`animate:false`), one minimizing; the pick is the
     minimizing one (`spotify-2`).
  5. UD-3's third test: restore on a minimizing window, then the minimize's stale `phaseEnd`, leaves phase
     `restoring`, `minimized:false` and `active` = the window.
- **UD-2.** `windowManager.ts` exports `ResizeDir` and
  `resizeFrame(dir, s, dx, dy, bounds, minSize): Frame`. Its body is Window.tsx's old `compute` closure moved
  verbatim; only the west line changed, to
  `w = Math.max(minSize.w, Math.min(s.w - dx, Math.max(s.w, s.x + s.w)));`. The e, s and n branches are
  byte-identical. `Window.tsx` imports `resizeFrame` and `type ResizeDir`, keeps `RESIZE_DIRS`, and its resize
  handler is now `track(e.currentTarget, e.pointerId, (dx, dy) => resizeFrame(dir, s, dx, dy, bounds, minSize), …)`.
  The `MENUBAR_H` import in Window.tsx became unused (its only use was the moved n branch), so I dropped it.
- **UD-3.** `isRestorable` and `pickWindowToActivate` are added right after `isVisible`, verbatim from the
  block. In `Desktop.tsx`, `activate`'s first five lines are replaced by the block's three
  (`pickWindowToActivate(wm, app)`, focus on `"focus"`, else `restore(pick.id)`), followed by the bounce and
  `openWindow` as before. In `openProject`, `if (existing.minimized)` became `if (isRestorable(existing))`.
  Nothing else in either body changed (Task 23 edits them next).
- **UD-16 (comments only).** The `DOCK_RESERVE` JSDoc now gives its sum and says it mirrors the CSS; the `.dock`
  CSS comment gained the block's sentence; AGENTS.md's mirror list gained "`DOCK_RESERVE` = `.dock` bottom +
  vertical padding + icon + 8" and the line "windowManager.ts imports nothing but types and `./util`, so tests
  can load it."

## TDD evidence

- **Step 1 (smoke) GREEN:** `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/desktop-window-manager.test.mjs`
  → `tests 1, pass 1`. `npm run test:unit` → `tests 359, pass 359` (358 + 1).
- **Step 2 RED:** same command after adding the UD-2/UD-3 tests →
  `tests 5, pass 2, fail 3`:
  ```
  ✖ west resize stops at the desktop's left edge — TypeError: resizeFrame is not a function
  ✖ the Dock restores a window that is still minimizing instead of opening another — TypeError: pickWindowToActivate is not a function
  ✖ the Dock prefers the window still minimizing over one already minimized — TypeError: pickWindowToActivate is not a function
  ```
  Expected: none of the three exports existed. The fifth test (restore → stale phaseEnd) passed already, which
  is also expected: the block says the reducer side is fine and asks for that test as a pin, not a fix.
- **Step 4 GREEN:** same command → `tests 5, pass 5, fail 0`.

## Full checks (run once)

- `npm run lint` → exit 0, no output.
- `npx tsc --noEmit` → exit 0.
- `npm test` → unit `tests 363, pass 363, fail 0` (baseline 358 + 5); integration `tests 215, pass 215, fail 0`.

## Files changed

- `tests/helpers/resolve-extensionless.mjs`
- `tests/desktop-window-manager.test.mjs` (new)
- `components/desktop/windowManager.ts`
- `components/desktop/Window.tsx`
- `components/desktop/Desktop.tsx`
- `components/desktop/Desktop.module.css` (comment only)
- `AGENTS.md` (mirror list)
- `docs/audits/2026-11-27-raw/impl/task-22.md` (this report)

## Self-review

- Every edit is the block's text; the only addition is removing the now-unused `MENUBAR_H` import (lint would
  flag it otherwise). `resizeFrame` got a one-line JSDoc; the block gave none.
- windowManager.ts still imports only types and `./util` (no `.tsx`, no CSS module), which the section and UD-16
  require.
- `pickWindowToActivate` walks `state.order` exactly as the old `ordered` did, so the visible/focus branch picks
  the same window as before. The only behaviour changes are the ones UD-2 and UD-3 state: the west edge stops at
  the desktop's left edge, and a minimizing window is restored (by the Dock and by its desktop folder) instead of
  a duplicate opening or a no-op focus.
- No data-* attribute, CSS value or `.windowHidden` handling was touched.

## Browser checks not run (Step 5, Review Focus 5: the orchestrator's)

At /projects, windowed mode (≥ 64em). UD-2 at **1280×800 and 1024×768, light and dark**:
1. Drag a window's west edge far left: it stops at x = 0 with the traffic lights visible.
2. Drag the west edge right: the window shrinks to the app's minSize (Finder 420, Spotify 380, Terminal 360).
3. The nw and sw corners: west stops at the left edge, and north (nw) still stops at the menu bar.
4. The e, s and n edges behave as before.
5. Drag a window half off the left with its title bar, then grab its west edge: it can shrink but not grow.

UD-3 at **1280×800, normal motion** (then the dark-mode pass):
1. Minimize Spotify and click its Dock icon at once: one Spotify window, and no thumbnail left in the Dock.
2. The same with a Finder showing a project: minimize it and at once re-open that project from its desktop folder
   (for example Enter on the Cahill Club folder): the window comes back, no duplicate, no thumbnail left.
3. A normal Dock click on a fully minimized app still flies the window out of its thumbnail.
4. With two windows of one app minimized, the Dock icon restores the newer one.
5. Repeat in dark mode.

With **reduced motion** a window never has a `minimizing` phase, so run only the regression check there: a Dock
click on a minimized app restores its one window.

## Concerns

- AGENTS.md still says "**No automated tests.**" under "/projects desktop", and "Areas with no tests" lists
  `components/desktop`. Both are now partly stale (windowManager.ts has unit tests). Neither block asks to change
  them, so I left them; worth a one-line follow-up.
