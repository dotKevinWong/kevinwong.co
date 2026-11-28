# Task 23: focus follows a window opened from the keyboard (UD-1, UD-11)

Status: DONE_WITH_CONCERNS (one small concern, below). Built on 20ebcd0 (Task 22).

## What I implemented

### UD-1 (corrected fix: an explicit focus request)
- `components/desktop/Desktop.tsx`
  - `const [focusRequest, requestFocus] = useReducer((n: number) => n + 1, 0);` and
    `useKeyWindowFocus(wm, rootRef, focusRequest)`.
  - `activate`: `requestFocus()` is called once, right after `pickWindowToActivate`, before the three
    branches (focus, restore, open). Every path through `activate` therefore requests focus. This is the
    same effect as one call per branch, with less repetition.
  - `openProject`: `requestFocus()` is called once after the `!windowed` early return and before the
    three windowed branches (open, restore, focus). The `!windowed` branch does not request focus.
  - Dock: `onRestore={(id, from) => { requestFocus(); restore(id, from); }}`.
  - `Window`'s own `focus` dispatches (pointer-down capture and Tab focus, `Window.tsx:224, 228`) are
    untouched and never request focus.
- `components/desktop/hooks.ts` `useKeyWindowFocus`: takes a third parameter, `focusRequest: number`.
  It tracks `lastRequest` in a ref, and the effect follows the block's code: it returns early only when
  neither the key window nor the request changed. On a request with a target window, it hands focus to
  the window (`handOffFocus`) unless focus is already inside it. Otherwise it runs the existing stranded
  branch unchanged, reusing `next`. The deps are `[wm.active, wm.wins, rootRef, focusRequest]`. The JSDoc
  now covers both cases.
- `data-focus-handoff` and `tabindex=-1` are applied and released by the existing `handOffFocus`. No
  data-* contract changed. `.windowHidden` is untouched.
- The focus-recovery check `focused === document.body` is unchanged, so Task 16's skip link and
  `id="main"` (no tabIndex) do not affect it.

### Tip text (D7 = YES)
The windowed tip is now "Double-click a folder, or select it and press Return, to open a project." The
block's wording is identical to D7's. The small-screen text ("Tap a folder to open a project.") is
unchanged. Both live in one `tipText` const that the live region and `Notice` share.

### UD-11
- `components/desktop/Notice.tsx`: removed `role="status"` from the root. Click-to-dismiss stays.
- `components/desktop/Desktop.tsx`: always renders
  `<div role="status" className={styles.srOnly}>{tip === "shown" ? tipText : ""}</div>`, followed by the
  visual `Notice` when `tip === "shown"`.
- `components/desktop/Desktop.module.css`: added `.srOnly` with exactly the block's declarations, placed
  in the Notification section.
- curl check: the server HTML for /projects now contains
  `<div role="status" class="Desktop-module__…__srOnly"></div>` (empty, as expected before the 800 ms show).

## Tests and results
- No test file. Both blocks say "Manual only" (DOM focus). I extracted no pure helper, so no unit test
  was added.
- `npm run lint`: clean. `npx tsc --noEmit`: clean.
- `npm test`: unit 363/363 pass, integration 215/215 pass (578 in total; the baseline was 363 + 215).

## TDD evidence
Not applicable: the blocks' test-first steps are manual browser checks (listed below for the
orchestrator). No automated RED/GREEN.

## Files changed
- components/desktop/Desktop.tsx
- components/desktop/hooks.ts
- components/desktop/Notice.tsx
- components/desktop/Desktop.module.css
- docs/audits/2026-11-27-raw/impl/task-23.md (this report)

## Self-review
- Complete against both blocks: focus request state, all call sites, never from `Window`, hook signature
  and effect body as given, deps, JSDoc, tip text, `.srOnly`, `role` moved, `tipText` shared.
- The one deviation in form: one `requestFocus()` per function before the branches, not one per branch.
  The behaviour is identical. If the reviewer wants it literally per branch, that is a mechanical change.
- In `activate`'s open branch, `openWindow` returns early when `bounds` is null. The request still bumps.
  The effect then finds no `next` and falls through to the stranded check. The focused Dock button is not
  stranded, so nothing happens. This is harmless.
- The window is mounted in the same commit as the `open`/`restore` dispatch (both are batched with
  `requestFocus` in one handler), so the effect's querySelector finds it. Restore clears `minimized` in
  the same reducer step, so `.windowHidden` (visibility: hidden) is already gone and `focus()` succeeds.

## Browser checks not run (the orchestrator's; I started no dev server)

UD-1 test-first (at 1280×800, light):
1. Tab to "Cahill Club folder" and press Enter. `document.activeElement` should be
   `[data-window-id="finder-…"]`, with a focus ring, and the next Tab should reach "Close Cahill Club".
2. Focus the Dock's Terminal button and press Enter. Focus should be in the Terminal window.
3. Press Enter on the Dock's Terminal button again (the window is already open). Focus should move back
   into it. Also check an already-open folder: Return on a folder whose Finder window is open but not key.
4. Repeat 1 and 2 with the mouse (double-click the folder, click the Dock button). The window takes focus
   with no ring.
5. Click inside a background window's list, then press the arrow keys. The list scrolls, not the window,
   and there is no ring.

UD-1 regression:
- Close the key window from the keyboard (focus Close, press Enter): focus moves to the next window.
  Closing the last one sends focus to the desktop, with no ring.
- Restore from a Dock thumbnail: the restored window is focused.
- Reduced motion (DevTools emulation): repeat 1 and 2, then repeat in dark mode.
- Below 64em: the Dock opens `?app=`, the AppScreen's own focus handling is unchanged, and Back closes it.
  Check at 375 px (Review Focus 5).
- Cross 64em with a window focused: nothing throws (console clean).

UD-11:
- Test-first: clear `localStorage['projects:tip-dismissed']`, reload at 1280×800 with VoiceOver on. The
  tip should be announced once.
- The tip still shows, dismisses (× and click on the banner) and hides after 15 s.
- Nothing visible is added in light or dark mode (the `.srOnly` div is invisible and causes no scroll).
- Below 700 px the tip still sits above the Dock, with the new longer text wrapping cleanly.

## Concerns
- Landscape phones (container `max-height: 280px`) hide `.notice` with `display: none`. Before this
  change, its `role="status"` went with it, so nothing was announced. The always-mounted live region now
  announces the tip there even though it is not shown. That is arguably fine (the hint is still true), but
  it is a small difference the block did not mention. To keep it silent there, the region could be
  hidden under the same container query.
- The new windowed tip text is longer. Check that it still fits the 340 px banner without awkward
  wrapping (a visual check).
