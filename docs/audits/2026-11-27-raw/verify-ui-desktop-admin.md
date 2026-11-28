# Verification: UI audit of the /projects desktop and the admin panel (UD-1 … UD-17)

Sceptic pass over `docs/audits/2026-11-27-raw/ui-desktop-admin.md`, 2026-11-27. Every cited file and line was
read. UD-1, UD-2, UD-3 (plus a variant the auditor missed) and UD-5 were reproduced in my own browser tab
against the running dev server at 1280×800 and 375×700. The pane was hidden, so frames were forced with small
screenshots. The admin findings were verified from code, because /admin is a 404 locally. No file was changed
except this one.

Side note, not a finding: the running dev server's overlay reports **Next.js 16.4.2** with a security notice,
but this branch's HEAD (64bbfb9) pins 16.4.6. The dev server is serving a checkout whose `node_modules` predates
that commit. Kevin may want to reinstall before he trusts what the dev server shows.

## Can `windowManager.ts` be unit-tested from `.mjs` as it is?

**No, not as it is. One small enabling change makes it work, with no change to the source.**

```
$ export PATH=/Users/Kevin/.nvm/versions/node/v24.21.0/bin:$PATH; node --input-type=module -e "const m = await import('./components/desktop/windowManager.ts'); console.log(Object.keys(m))"
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../components/desktop/util' imported from .../components/desktop/windowManager.ts
  code: 'ERR_MODULE_NOT_FOUND'
Node.js v24.21.0
```

- **What already works.** The file uses only erasable syntax: no enums, no parameter properties, no
  namespaces and no path aliases. Its other two imports are `import type` (`../projects/data`, `./apps`), and
  `export type { AppId }` is erased as well. So it does not pull in TSX or the CSS module.
- **What fails.** The one runtime import is `import { clamp } from "./util"`. It has no extension, and Node's
  ESM resolver does not guess one.
- **Smallest enabling change (recommended, and the same as RM-3).** Extend
  `tests/helpers/resolve-extensionless.mjs` so that a missing relative specifier is retried with `.js` and
  then with `.ts`. This changes no source file and no tsconfig. I tried it with a scratch copy of the hook:
  ```js
  try { return nextResolve(`${specifier}.js`, context); } catch (e2) {
    if (e2?.code !== "ERR_MODULE_NOT_FOUND") throw e2;
    return nextResolve(`${specifier}.ts`, context);
  }
  ```
  Then `await import("…/components/desktop/windowManager.ts")` gives
  `MENUBAR_H,clampFrame,defaultFrame,initialWMState,isVisible,wmReducer,zoomFrame`. A scratch `node --test` file
  run with `--disable-warning=MODULE_TYPELESS_PACKAGE_JSON` passed 1 of 1, driving open → minimize → restore →
  stale phaseEnd.
- **Gotcha.** The test must import `./helpers/resolve-extensionless.mjs` first and then load windowManager
  with a **dynamic** `await import(...)`, the pattern `tests/admin-auth-route.test.mjs:7` already uses. A
  static import would be linked before the hook is registered.
- **Alternatives I rejected.**
  - `import { clamp } from "./util.ts"` needs `allowImportingTsExtensions` in tsconfig, which is a
    project-wide change.
  - Moving `clamp` into windowManager.ts would undo L30's consolidation of the helper into `util.ts`.
- **A constraint this creates for later work.** windowManager.ts must never import a `.tsx` file or the CSS
  module. That rules out the fix UD-16 proposed (see below).

## Verdicts

| ID | Verdict | Auditor severity → mine | Kind | Action | Needs Kevin |
|---|---|---|---|---|---|
| UD-1 | CONFIRMED (reproduced); fix CORRECTED | medium → medium | a11y | do now | tip wording only |
| UD-2 | CONFIRMED (reproduced) | medium → low | bug | do now | no |
| UD-3 | CORRECTED (wider than reported: also affects folders, and picks the wrong window) | medium → medium | bug | do now | no |
| UD-4 | CONFIRMED by measurement; fix narrowed | medium → low | a11y | do now (hit areas only) | "Double-tap" wording |
| UD-5 | CONFIRMED (reproduced); fix CORRECTED | low → low | bug | do now | no |
| UD-6 | CONFIRMED; fix CORRECTED | low → low | bug | do now | no |
| UD-7 | CONFIRMED | low → low | a11y | do now | no |
| UD-8 | CONFIRMED | low → low | valid HTML, nothing visible | defer | no |
| UD-9 | CORRECTED (the proposed DIM colour still fails, and so does label-2 in light mode) | low → low | a11y vs taste | owner decides | decision |
| UD-10 | CORRECTED (this is the normal idle state, not an error state) | low → low | taste | owner decides | decision |
| UD-11 | CONFIRMED (AT behaviour, medium confidence) | low → low | a11y | do now | no |
| UD-12 | CORRECTED (the token values were wrong) | low → low | a11y | do now | no |
| UD-13 | CONFIRMED from code | low → low | design | owner decides | decision |
| UD-14 | CONFIRMED | low → low | design | do now | no |
| UD-15 | CORRECTED (one proposed fix breaks a documented hydration rule) | low → low | polish | do now (Close button only); rest owner decides | decision (padding) |
| UD-16 | CORRECTED (the proposed import breaks testability) | low → low | maintainability | do now (comments only) | no |
| UD-17 | PARTLY REFUTED (the Window half); AppScreen half plausible | low → low | robustness | defer | no |

Counts:
- 10 confirmed: UD-1, -2, -4, -5, -6, -7, -8, -11, -13 and -14. Of these, UD-1, UD-5 and UD-6 needed their
  proposed fix corrected.
- 6 corrected: UD-3, -9, -10, -12, -15 and -16.
- 1 partly refuted: UD-17.
- 0 refuted outright.

Do now: 12 (UD-1 to UD-7, UD-11, UD-12, UD-14, UD-15's Close button, UD-16). Defer: 2 (UD-8, UD-17). Owner
decides: UD-9, UD-10, UD-13, and the padding part of UD-15.

Ordering:
- RM-3 (the resolver extension and `tests/desktop-window-manager.test.mjs`) should land first, or together with
  UD-2 and UD-3, since their tests depend on it.
- UD-2, UD-3 and UD-16 all touch `windowManager.ts`. Do them in one session.
- UD-1 and UD-3 both edit `activate` and `openProject` in `Desktop.tsx`. Land UD-3 first, then UD-1.
- RM-11 does not touch the desktop constants. Its only overlap is admin copy (`InstagramCard` "36 hours"),
  which is a different line from UD-12, UD-13 and UD-15.
- RM-4 retypes `components/admin/types.ts`. UD-13 adds a field to local state, not to `SyncResult`, so the two
  are independent.

---

### UD-1 — CONFIRMED, fix corrected — medium — do now
- **What is true.** Reproduced at 1280×800:
  - Focus "Cahill Club folder" and press Enter. `finder-1` opens, and `document.activeElement` is still the
    folder button.
  - Focus the Dock's Spotify button and activate it. `spotify-2` opens, and focus stays on the Dock button.
  - Cause: `useKeyWindowFocus` (`components/desktop/hooks.ts:119-134`) acts only when focus is *stranded*.
  - The auditor missed two cases with the same cause: bringing an already-open window forward from the Dock or
    from a folder (`activate`'s `focus` branch, `Desktop.tsx:85`, and `openProject`'s `focus`, `:101`). Neither
    moves focus. When the window is already the key window, the reducer returns the same state and the effect
    does not even run.
  - **Correction to the fix.** "Phase is `opening`/`restoring`" is the wrong signal. It misses the `focus` case
    and all reduced-motion opens (`animate: false` gives phase `open`). Moving focus whenever `active` changes
    would also misfire on a mouse click on a background window. That click dispatches `focus` from
    `onPointerDownCapture`, React flushes the effect in a microtask before `mousedown`'s default focus, and
    `mousedown` would then land on the now-focusable window root. That is exactly what the `handOffFocus`
    comment warns against. The right signal is an explicit focus request, made only by the Dock and
    desktop-folder paths.
- **Files.** Modify `components/desktop/Desktop.tsx:69, 82-102, 202` and `components/desktop/hooks.ts:114-134`.
  No test file: this is DOM focus.
- **Change.**
  1. In `Desktop.tsx`, add `const [focusRequest, requestFocus] = useReducer((n: number) => n + 1, 0);`.
     - Call `requestFocus()` in every branch of `activate`: focus, restore and open.
     - Call it in the windowed branches of `openProject`: open, restore and focus. Not in the `!windowed`
       branch.
     - Call it in the Dock's `onRestore`: `onRestore={(id, from) => { requestFocus(); restore(id, from); }}`.
     - Never call it from `Window`'s own `focus` dispatches (pointer and Tab).
     - Pass it on: `useKeyWindowFocus(wm, rootRef, focusRequest)`.
  2. In `hooks.ts`, give `useKeyWindowFocus` a third parameter, `focusRequest: number`, and add
     `const lastRequest = useRef(focusRequest);`. In the effect:
     ```ts
     const prev = lastActive.current;
     lastActive.current = wm.active;
     const requested = lastRequest.current !== focusRequest;
     lastRequest.current = focusRequest;
     if (prev === wm.active && !requested) return;
     const focused = document.activeElement;
     const next = wm.active ? rootRef.current?.querySelector<HTMLElement>(`[data-window-id="${CSS.escape(wm.active)}"]`) : null;
     // Opened, restored or brought forward from the Dock or a desktop folder: the key window takes focus, as on macOS.
     if (requested && next) {
       if (!next.contains(focused)) handOffFocus(next);
       return;
     }
     // …existing stranded branch unchanged (reuse `next`)…
     ```
     The deps become `[wm.active, wm.wins, rootRef, focusRequest]`. Update the JSDoc to say it also focuses a
     window opened or brought forward from the Dock or a folder.
  - **How this works with `data-focus-handoff`.** It reuses `handOffFocus`, which sets `tabindex=-1` and
    `data-focus-handoff` and releases both on blur or on a pointerdown inside the window. The ring
    (`Desktop.module.css:290`) shows only under `:focus-visible`, so it appears after keyboard activation and
    not after a mouse click.
  - **Safari** does not focus buttons on click, so there focus already falls to `<body>`, and today's stranded
    path already hands it off. The new path makes Chrome and Firefox behave the same way.
  - **Dock clones** are unaffected. `snapshotWindow` strips `data-window-id`, so the querySelector finds only
    the real window. The clone host is `inert`, so a copied `tabindex` could never take focus. In any case,
    minimizing moves focus off the root first, which releases the hand-off.
- **Test first.** Manual only.
  1. /projects at 1280×800, light. Tab to "Cahill Club folder" and press Enter. `document.activeElement` should
     be `[data-window-id="finder-…"]`, with a focus ring, and the next Tab should reach "Close Cahill Club".
  2. Focus the Dock's Terminal button and press Enter. Focus should be in the Terminal window.
  3. Press Enter on the Dock's Terminal button again (the window is already open). Focus should move back into
     it.
  4. Repeat steps 1 and 2 with the mouse: the window takes focus with no ring.
  5. Click inside a background window's list, then press the arrow keys. The list scrolls, not the window, and
     there is no ring.
- **Regression checks by hand.**
  - The existing stranded hand-off still works. Close the key window with the keyboard (focus on Close, press
    Enter) and focus should move to the next window. Close the last one and focus should go to the desktop,
    with no ring (`.desktop:focus-visible`).
  - Restore from a Dock thumbnail: the restored window should be focused.
  - With reduced motion (DevTools rendering emulation), repeat steps 1 and 2. Then repeat in dark mode.
  - Below 64em, the Dock opens `?app=` and the AppScreen's own focus handling should be unchanged.
  - Cross 64em with a window focused: nothing should throw.
- **Behaviour or rendered output changes.** On purpose: focus moves into windows opened or brought forward from
  the Dock or a folder.
- **Needs Kevin.** Decision: the tip text at `Desktop.tsx:210`. I recommend
  `"Double-click a folder, or select it and press Return, to open a project."`. The fix works without it.
- **Implementer.** Opus (focus management). Effort: S.
- **Lands with or after.** After UD-3 (same functions). With UD-11 if the tip text changes.

### UD-2 — CONFIRMED — low — do now
- **What is true.**
  - `Window.tsx:207-210` leaves west growth unbounded. Reproduced with synthetic pointer events on Spotify's
    `[data-dir="w"]` handle (x=168, w=600, desktop 960 px). After a move to clientX −5000 and pointerup, the
    window ended at `left:-5321px; width:6089px`. That is committed to the reducer state, because the `frame`
    action at `windowManager.ts:150-151` does not clamp.
  - A real mouse stops at the viewport, so the realistic case is the auditor's −320/1170.
  - Severity is lowered: the title bar is still reachable, so the window is recoverable. A title-bar drag can
    already legitimately put the traffic lights off-screen (`clampFrame` keeps only 120 px), so the real defect
    is a width larger than the desktop and an unbounded x.
  - The auditor's formula is correct.
- **Files.**
  - Modify `components/desktop/windowManager.ts`: add an exported `ResizeDir` type and an exported
    `resizeFrame`.
  - Modify `components/desktop/Window.tsx:18, 195-220`: import `ResizeDir` and `resizeFrame`, and keep
    `RESIZE_DIRS` in Window.tsx.
  - Test `tests/desktop-window-manager.test.mjs`.
- **Change.** Move the `compute` closure verbatim into
  `export const resizeFrame = (dir: ResizeDir, s: Frame, dx: number, dy: number, bounds: Bounds, minSize: { w: number; h: number }): Frame`.
  Change only the west branch, to match the north branch's style:
  - before: `w = Math.max(minSize.w, s.w - dx);`
  - after: `w = Math.max(minSize.w, Math.min(s.w - dx, Math.max(s.w, s.x + s.w)));`

  `x = s.x + s.w - w` stays. When `s.x ≥ 0`, growth stops at x = 0. A window that already starts off-screen
  (`s.x < 0`) can shrink but not grow. In Window.tsx the call becomes
  `(dx, dy) => resizeFrame(dir, s, dx, dy, bounds, minSize)`. The e, s and n branches stay byte-identical.
- **Test first** (fails today because `resizeFrame` doesn't exist; after the move, the first assertion fails
  without the formula):
  ```js
  test("west resize stops at the desktop's left edge", () => {
    const s = { x: 30, y: 40, w: 820, h: 560 }, b = { w: 960, h: 776 }, min = { w: 420, h: 300 };
    assert.deepEqual(resizeFrame("w", s, -10000, 0, b, min), { x: 0, y: 40, w: 850, h: 560 });
    assert.deepEqual(resizeFrame("w", { ...s, x: -100 }, -50, 0, b, min), { x: -100, y: 40, w: 820, h: 560 });
    assert.deepEqual(resizeFrame("w", s, 1000, 0, b, min), { x: 430, y: 40, w: 420, h: 560 });
    assert.deepEqual(resizeFrame("e", s, 10000, 0, b, min), { x: 30, y: 40, w: 930, h: 560 }); // characterization
  });
  ```
- **Regression checks by hand** at /projects, 1280×800 and 1024×768, light and dark.
  - Drag the west edge far left. The window should stop at x = 0 with the traffic lights visible.
  - Drag it right. The window should shrink to the app's minSize (Finder 420, Spotify 380, Terminal 360).
  - Check the nw and sw corners: west stops at the left edge, and north still stops at the menu bar.
  - The e, s and n edges should behave as before.
  - Drag a window half off the left with its title bar, then grab its west edge. It can shrink but not grow.
- **Behaviour or rendered output changes.** On purpose: the left edge stops at the desktop edge.
- **Needs Kevin.** No.
- **Implementer.** Opus (window geometry). Effort: S.
- **Lands with or after.** RM-3 (resolver and test file). In the same session as UD-3 and UD-16.

### UD-3 — CORRECTED — medium — do now
- **What is true.**
  - Reproduced: with Spotify open, I clicked Minimize and 100 ms later the Dock's Spotify. The result was
    `spotify-2:minimizing` plus a new `spotify-3:opening`.
  - **The auditor missed a second case.** `openProject` (`Desktop.tsx:98-101`) treats a `minimizing` Finder as
    visible and dispatches `focus`. Reproduced: minimize the Finder that shows Cahill Club, then press Enter on
    the Cahill Club folder. Nothing happens, and the window finishes minimizing. The reducer's `focus` raises it,
    then `finishMinimize` moves `active` away again.
  - **A wrong pick as well.** The sort `(b.minimizedSeq ?? 0) - (a.minimizedSeq ?? 0)` puts a minimizing window
    (no `minimizedSeq`) *after* every already-minimized one. Adding `w.phase === "minimizing"` to the filter, as
    proposed, would restore an older minimized window instead of the one just sent to the Dock.
  - The reducer side is fine. I confirmed it in a scratch test: `restore` on a minimizing window gives phase
    `restoring`, `minimized:false` and `active` = id, and the stale `phaseEnd {phase:"minimizing"}` is then
    ignored (`windowManager.ts:180`). In Window.tsx, the phase change runs the cleanup, which nulls `onfinish` and
    cancels the minimize animation. The restore then fades in, because `dockPreviewRect(id)` is undefined: there
    is no thumbnail yet.
- **Files.** Modify `components/desktop/windowManager.ts` (add two exports after `isVisible`, `:99`) and
  `components/desktop/Desktop.tsx:81-90, 98-101`. Test `tests/desktop-window-manager.test.mjs`.
- **Change.**
  ```ts
  /** On its way to the Dock or already there: bring it back with `restore`, not `focus`. */
  export const isRestorable = (w: Win) => w.minimized || w.phase === "minimizing";

  /** What the Dock does for an app: focus its frontmost visible window, else restore the most recently minimized one. Null means launch. */
  export const pickWindowToActivate = (state: WMState, app: AppId): { action: "focus" | "restore"; id: string } | null => {
    const wins = state.order
      .map((id) => state.wins.find((w) => w.id === id)!)
      .filter((w) => w.app === app && w.phase !== "closing");
    const visible = wins.filter(isVisible);
    if (visible.length) return { action: "focus", id: visible[visible.length - 1].id };
    const seq = (w: Win) => w.minimizedSeq ?? Number.MAX_SAFE_INTEGER; // still minimizing = the newest
    const hidden = wins.filter(isRestorable).sort((a, b) => seq(b) - seq(a));
    return hidden.length ? { action: "restore", id: hidden[0].id } : null;
  };
  ```
  - `activate` becomes:
    ```ts
    const pick = pickWindowToActivate(wm, app);
    if (pick?.action === "focus") return dispatch({ type: "focus", id: pick.id });
    if (pick) return restore(pick.id);
    ```
    followed by the bounce and `openWindow` as today.
  - In `openProject`, `if (existing.minimized)` becomes `if (isRestorable(existing))`.
- **Test first:**
  ```js
  test("the Dock restores a window that is still minimizing instead of opening another", () => {
    let s = wmReducer(initialWMState, { type: "open", app: "spotify", frame: F, animate: true });
    s = wmReducer(s, { type: "minimize", id: "spotify-1", animate: true });
    assert.deepEqual(pickWindowToActivate(s, "spotify"), { action: "restore", id: "spotify-1" });
  });
  ```
  Add a second test: two Spotify windows, one already minimized (`animate:false`) and one minimizing. The pick
  should be the minimizing one. A third test pins restore → stale `phaseEnd` → phase `restoring`.
- **Regression checks by hand** at 1280×800 in normal motion. With reduced motion, minimize is instant, so the
  window never has a `minimizing` phase.
  1. Minimize Spotify and click its Dock icon at once. You should get one Spotify window and no thumbnail left in
     the Dock.
  2. The same with a Finder showing a project, re-opening it from its desktop folder.
  3. A normal Dock click on a fully minimized app should still fly the window out of its thumbnail.
  4. With two windows minimized, the Dock icon should restore the newer one.
  5. Check dark mode.
- **Behaviour or rendered output changes.** On purpose: no duplicate window, and re-opening a folder during the
  minimize brings its window back.
- **Needs Kevin.** No.
- **Implementer.** Opus (window-manager state). Effort: S.
- **Lands with or after.** RM-3. Before UD-1. With UD-2.

### UD-4 — CONFIRMED, fix narrowed — low — do now (hit areas only)
- **What is true.**
  - `.light` is 12×12 with an 8 px gap (`Desktop.module.css:380-403`), so the centres are 20 px apart. That
    fails WCAG 2.2 SC 2.5.8 only on touch at ≥64em: tablets in landscape.
  - `.noticeClose` (`:1254-1270`) is 20×20 and has `opacity:0` until hover. On touch the whole notice is
    tappable (`Notice.tsx:6`, `onClick={onDismiss}`), so its small × does not matter. **Drop that part.**
  - **Leave the resize handles alone.** Making the n-edge thicker would put it (z-index 4) over the lights
    (z-index 2) in the title bar. The Zoom button covers the tablet use case.
  - Severity is lowered: mouse users are unaffected, and this is a showpiece rather than a task-critical UI.
- **Files.** Modify `components/desktop/Desktop.module.css` after `.light` (`:395-403`).
- **Change** (CSS only; no JS constant mirrors these):
  ```css
  /* A larger, invisible hit area (24px between centres on touch screens: WCAG 2.5.8). */
  .light::before { content: ""; position: absolute; inset: -4px; border-radius: 50%; }
  @media (pointer: coarse) {
    .traffic { gap: 12px; }
    .light::before { inset: -6px; }
  }
  ```
  - On touch the traffic group is 60 px wide. The floating Finder lights (`left:20px`) then end at 80 px, which
    still clears `.finderToolbar { padding-left: 82px }` in the `<560px` container query.
  - Both themes are unaffected: the pseudo-element has no paint.
- **Test first.** Manual only.
  - Safari Responsive Design Mode with touch, or a real iPad, at 1180×820. Tap each light 5 times; each tap
    should hit its own light.
  - At 1280 with a mouse, `getComputedStyle(document.querySelector('[aria-label^="Close"]').parentElement).gap`
    should still be `8px`.
- **Regression checks by hand.**
  - At 1280×800 with a mouse, the lights look identical in light and dark mode, and hovering shows the glyphs.
  - Inactive windows still grey their lights.
  - On a narrow (<560 px container) Finder window on touch, the lights should not overlap the Back button.
- **Behaviour or rendered output changes.** On coarse pointers only, the gap grows from 8 to 12 px.
- **Needs Kevin.** Decision, optional: say "Double-tap" in the tip on coarse pointers. I recommend leaving the
  text alone and taking UD-1's wording instead.
- **Implementer.** Sonnet (fully specified CSS). Effort: S.
- **Lands with or after.** Independent.

### UD-5 — CONFIRMED, fix corrected — low — do now
- **What is true.**
  - Reproduced. Finder opened by keyboard at `left:30px; width:820px`; resizing to 375×700 and back to 1280×800
    left `width:375px`.
  - In the reducer, the scratch run of `clamp {w:375,h:700}` then `{w:960,h:800}` gives `{w:375,h:560}`.
  - The cause is the ResizeObserver at `Desktop.tsx:51-61`, which clamps parked windows.
  - **Correction to the fix.** The proposed "one `clamp` with the current `bounds` when `windowed` turns true"
    would itself reproduce the bug. When the media query flips, its `change` event and React's re-render run
    before the ResizeObserver delivers the new size, so `bounds` still holds the narrow size. A ref updated in
    an effect has a similar ordering risk. The robust test is to ask the media query at the moment of the
    resize.
- **Files.** Modify `components/desktop/Desktop.tsx:39, 51-61`.
- **Change.**
  - Add `const WINDOWED_QUERY = "(min-width: 64em)";` at module level, and use it in
    `useMediaQuery(WINDOWED_QUERY)`.
  - In the observer callback, keep `setBounds(next)` unconditional, but change the dispatch to
    `if (window.matchMedia(WINDOWED_QUERY).matches) dispatch({ type: "clamp", bounds: next });`.
  - Add the comment: `// Parked windows (below 64em) keep their frames; they're clamped when they come back.`
  - Crossing 64em always changes the desktop's width, so the observer fires on the way back with the query
    already matching, and clamps to the real size.
  - Zoomed windows re-fill the desktop on return, because `clamp` maps a `restoreFrame` window to `zoomFrame`.
  - Optional, not required: also hand focus to the desktop when `windowed` turns false while focus sits inside a
    parked window. The auditor's side note says focus falls to `<body>`.
- **Test first.** Manual only. The reducer is correct; this is a Desktop wiring bug. If RM-3's test file exists,
  add a characterization test that `clamp` shrinks a frame, with a comment pointing at Desktop's guard.
  1. At 1280×800, open Finder (820 wide).
  2. Resize to 375×700, then back to 1280×800. Finder should be 820 wide again.
  3. Do the same at 1024×768 ↔ 768×1024 (tablet rotate).
- **Regression checks by hand.**
  - Shrinking the window while staying at or above 64em still pulls windows in, for example 1440 → 1050.
  - A zoomed window resized from 1280 to 375 to 1280 fills the desktop.
  - A window minimized during the visit keeps its Dock thumbnail.
  - Check both themes.
  - With reduced motion, nothing animates.
- **Behaviour or rendered output changes.** On purpose: windows keep their size across a visit below 64em.
- **Needs Kevin.** No.
- **Implementer.** Opus (window-manager wiring). Effort: S.
- **Lands with or after.** Independent.

### UD-6 — CONFIRMED, fix corrected — low — do now
- **What is true.**
  - `useAppScreenRoute` (`hooks.ts:74-91`) only hides the screen when `windowed`. `?app=` and the pushed
    history entry remain.
  - **Correction to the fix.** The proposed `router.replace` cleans the URL but leaves the pushed entry, so the
    history becomes `/projects, /projects` and the first Back *still* does nothing visible.
  - `closeScreen` already does the right thing: `back()` if we pushed, otherwise `replace`.
- **Files.** Modify `components/desktop/hooks.ts:74-91`. Add `useEffectEvent` to the React import, as
  `AppScreen.tsx:1` already does.
- **Change.** Add inside `useAppScreenRoute`:
  ```ts
  // Crossing to the windowed layout (or a ?app= link opened there) drops the full-screen app from the URL and history.
  const dropStaleScreen = useEffectEvent(() => {
    if (pushedScreen.current) { pushedScreen.current = false; router.back(); }
    else router.replace({ pathname: router.pathname }, undefined, { shallow: true, scroll: false });
  });
  useEffect(() => { if (windowed && queryApp !== undefined) dropStaleScreen(); }, [windowed, queryApp]);
  ```
  - Resetting `pushedScreen` before `back()` guards against a double `back()` if the breakpoint flips twice
    before `popstate`.
  - Opening the matching window in windowed mode instead is not recommended, because no such links are shared
    today.
- **Test first.** Manual only.
  1. At 900×700, click the Dock's Spotify. The URL becomes `?app=spotify`.
  2. Resize to 1280×800. The URL should be `/projects`, and one browser Back should leave /projects for the
     previous page.
  3. Load `/projects?app=terminal` fresh at 1280. The URL should become `/projects`.
- **Regression checks by hand.**
  - At 375×812, open Terminal from the Dock, then press browser Back. The screen closes and focus returns to the
    Dock button.
  - Escape closes it the same way.
  - Load `/projects?app=spotify` fresh at 375: the screen opens, and Back replaces rather than leaving the site.
  - Check light and dark mode.
- **Behaviour or rendered output changes.** On purpose: the URL and history are cleaned on crossing.
- **Needs Kevin.** No.
- **Implementer.** Sonnet (fully specified). Effort: S.
- **Lands with or after.** Independent.

### UD-7 — CONFIRMED — low — do now
- **What is true.** `DockItem` uses `label` for both `aria-label` and the tooltip (`Dock.tsx:138-147`).
  Thumbnails pass `thumb.title` (`:217`), so a minimized Spotify reads "Spotify" twice. The running dot is
  `aria-hidden` (`:148`).
- **Files.** Modify `components/desktop/Dock.tsx:110-150, 198-227`.
- **Change.**
  - Add an optional `ariaLabel?: string` prop to `DockItem`, and render the button with
    `aria-label={ariaLabel ?? label}`. The tooltip keeps `label`.
  - App items: `ariaLabel={running.has(app) ? `${APPS[app].name}, running` : undefined}`.
  - Thumbnails: `ariaLabel={`${thumb.title}, minimized`}`.
  - The `data-dock-*` attributes are untouched.
- **Test first.** Manual only. At 1280×800, minimize Spotify, then run
  `[...document.querySelectorAll('nav[aria-label="Dock"] button')].map(b => b.ariaLabel)`. It should give
  `["Finder, running", "Spotify, running", "Terminal", "Spotify, minimized"]`.
- **Regression checks by hand.**
  - Tooltips are visually unchanged on hover and on keyboard focus (`.dockHit:focus-visible ~ .dockTooltip`).
  - Below 64em, the current `?app=` app shows ", running".
  - Check both themes.
- **Behaviour or rendered output changes.** Accessible names only.
- **Needs Kevin.** No.
- **Implementer.** Sonnet. Effort: S.
- **Lands with or after.** Independent.

### UD-8 — CONFIRMED — low — defer
- **What is true.**
  - `snapshotWindow` (`Dock.tsx:55-86`) clones `FolderGlyph`'s `useId` gradient ids (`icons.tsx:49-73`), so ids
    are duplicated while a Finder window at the root is minimized. `url(#…)` resolves to the original, which
    stays laid out (`.windowHidden` is visibility only).
  - A minimized window cannot be closed (there is no UI for it). The original therefore always outlives the
    clone, and nothing visible can break.
- **Files and change, if done.**
  - In `snapshotWindow`, after cloning, map every `[id]` in the clone to `${id}-dock`.
  - Then rewrite `fill` and `stroke` attributes whose value is `url(#old)` to `url(#new)`.
- **Test first.** Manual only. Run `ids=[...document.querySelectorAll('[id]')].map(e=>e.id)`; there should be no
  duplicates, and the Dock preview folders should still be blue.
- **Regression checks by hand.** Light and dark previews at 1280×800.
- **Behaviour or rendered output changes.** None.
- **Needs Kevin.** No.
- **Implementer.** Sonnet. Effort: S.
- **Lands with or after.** Any. The value is low, so defer.

### UD-9 — CORRECTED — low — owner decides
- **What is true.** Computed contrast:
  - `LABEL #3a71a4` on `#141920` is 3.43:1.
  - `DIM #2f5d86` is 2.55:1.
  - **The proposed DIM `#4a7aa6` is 3.89:1, which still fails.** The proposed LABEL `#5b93c7` (5.42:1) passes.
  - `.sidebarHeading` in light mode with `--mac-label-3` on about `#e8e8ed` is 1.8:1. **The proposed
    `--mac-label-2` is 3.8:1, which also fails** for 11 px bold text. Dark mode with label-2 is 5.3:1.
  - The sidebar is translucent over the wallpaper, so the light-mode numbers are approximate.
  - This is a deliberate imitation (the Aritim Dark palette, and the macOS tertiary label), so it is taste
    against AA.
- **Files and change, if Kevin agrees.**
  - `TerminalApp.tsx:39-40`: `LABEL` `#3a71a4` → `#5b93c7` (5.42:1), and `DIM` `#2f5d86` → `#4f86b8`
    (4.57:1).
  - `Desktop.module.css:502-507`: `.sidebarHeading { color: var(--mac-label-3) }` → `color: rgba(0, 0, 0, 0.6)`
    (about 5.4:1). Add a `.dark .sidebarHeading { color: var(--mac-label-2) }` override; use the selector the
    file already uses for dark-only rules.
- **Test first.** Manual only, with the DevTools contrast picker in both themes at 1280×800.
- **Regression checks by hand.** The Terminal neofetch block and the Finder sidebar, light and dark.
- **Behaviour or rendered output changes.** Small colour shifts.
- **Needs Kevin.** Decision: lift the Terminal label colours and the Favorites heading to AA? I recommend yes for
  the Terminal (`#5b93c7` and `#4f86b8`; it is the readable part of the joke) and no for "Favorites", which is a
  faithful macOS detail and a single non-essential word.
- **Implementer.** Sonnet. Effort: S.
- **Lands with or after.** Independent.

### UD-10 — CORRECTED — low — owner decides
- **What is true.**
  - The controls at `SpotifyApp.tsx:231-249` and `:285-297` are `aria-hidden` decoration.
  - "Error state" is wrong: `{"isPlaying":false}` is what every visitor sees whenever Kevin isn't listening. A
    real Spotify client also shows a Play button when idle.
  - The `0:00 / -0:00` is real but cosmetic.
- **Change, if wanted.** Add `.spIdle { opacity: 0.35 }`, applied to `.spControls` and `.spMobileControls` when
  `!hasTrack`, and render the time spans empty when `!hasTrack` (`:240`, `:242`, `:286-287`). Both themes inherit
  the change.
- **Test first.** Manual only. With the local dev server (no `.env`), at 375×812 with the Dock's Spotify open and
  at 1280×800 in the Spotify window, light and dark.
- **Needs Kevin.** Decision: dim the idle player? I recommend hiding only the times (`0:00 / -0:00` looks broken)
  and leaving the buttons as they are, since that is how Spotify itself looks.
- **Implementer.** Sonnet. Effort: S.
- **Lands with or after.** Independent.

### UD-11 — CONFIRMED — low — do now
- **What is true.**
  - The `Notice` root carries `role="status"` (`Notice.tsx:6`) and is mounted already holding its text, 800 ms
    after load (`hooks.ts:50`, `Desktop.tsx:206-213`).
  - Screen readers often ignore a live region whose content arrives with the region itself. I am medium
    confident of this, because the behaviour varies between VoiceOver and NVDA.
  - The class `srOnly` does not exist yet.
- **Files.**
  - Modify `components/desktop/Notice.tsx:6`: remove `role="status"`.
  - Modify `components/desktop/Desktop.tsx:206-215`.
  - Modify `components/desktop/Desktop.module.css`: add `.srOnly`.
- **Change.**
  - Add the CSS:
    `.srOnly { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }`
  - In Desktop, always render
    `<div role="status" className={styles.srOnly}>{tip === "shown" ? tipText : ""}</div>`, with `tipText` being
    the existing ternary pulled into a const and shared with the visual `Notice`.
  - The `.notice` click-to-dismiss stays.
- **Test first.** Manual only. Clear `localStorage['projects:tip-dismissed']`, reload at 1280×800 with VoiceOver
  on, and the tip should be announced once.
- **Regression checks by hand.**
  - The tip still shows, dismisses (× and click) and hides after 15 s.
  - Nothing visible is added in light or dark mode.
  - Below 700 px the tip still sits above the Dock.
- **Behaviour or rendered output changes.** None visible. The live region moves.
- **Needs Kevin.** No. Its text follows UD-1's decision.
- **Implementer.** Sonnet. Effort: S.
- **Lands with or after.** With UD-1's tip text, if any.

### UD-12 — CORRECTED — low — do now
- **What is true.**
  - `color="red.500"` at `AdminPage.tsx:72`, `SpotifyCard.tsx:49, 55` and `InstagramCard.tsx:112`. `#ef4444` on
    `gray.100` `#f4f4f5` is 3.42:1, on white 3.76:1, and on `#111111` 5.02:1. Light mode fails; dark mode
    passes.
  - **Corrections.**
    - In Chakra v3 (`node_modules/@chakra-ui/react/dist/esm/theme/tokens/colors.js:56`), `red.700` is
      `#991919`, not `#b91c1c`. That gives 7.62:1 on gray.100, not 5.9.
    - `red.600` `#dc2626` gives 4.39:1 and still fails.
    - The semantic `fg.error` is `red.500` in light mode as well, so it is no fix.
  - The auditor's `_dark: "red.300"` changes dark mode, which already passes. Leave dark mode as it is.
- **Files.**
  - Create `components/admin/colors.ts`, with no imports, so it is client-safe.
  - Modify the four lines above to import from it.
- **Change.**
  - In the new file: `export const ERROR_TEXT = { base: "red.700", _dark: "red.500" } as const;`
  - At each call site: `color="red.500"` → `color={ERROR_TEXT}`.
  - This keeps `components/admin/` importing only `lib/admin/{format,messages,client}.js` plus import-free local
    files.
- **Test first.** None automatic. `npx tsc --noEmit` confirms that the conditional colour type checks. Verify
  the pair in DevTools on any page by temporarily rendering `<Text color={{base:"red.700",_dark:"red.500"}}>` in
  light and dark mode.
- **Regression checks by hand.** Admin is production-only, so Kevin checks the Spotify and Instagram cards there
  after deploy, in both themes.
- **Behaviour or rendered output changes.** In light mode the error text becomes dark red.
- **Needs Kevin.** No.
- **Implementer.** Sonnet. Effort: S.
- **Lands with or after.** After RM-4 if RM-4 rewrites these files' imports; otherwise independent.

### UD-13 — CONFIRMED from code — low — owner decides
- **What is true.**
  - `checkResult` (`InstagramCard.tsx:25`) persists until reload. `importConfirmText` (`lib/admin/messages.js:279-285`)
    adds the stale `check.uploads` to the live `uploads30d`.
  - The server recomputes on Import. The dialog already says "Posts that appeared since the check are
    included…" (`:200-202`).
  - The harm is a confusing confirmation, not a wrong import.
- **Change, if wanted** (minimal, with no clock):
  - Store `{ result, libraryPosts: library.posts }` in `checkResult`.
  - During render:
    ```ts
    if (checkResult && busy === null && checkResult.libraryPosts !== library.posts) { setCheckResult(null); setConfirmOpen(false); }
    ```
    Posts only change through an import, from the cron or the panel.
  - Optionally, set an info notice: "New posts were imported since the check. Check again."
- **Test first.** None. The comparison is one line. If Kevin wants a test, extract
  `isCheckStale(libraryPostsAtCheck, libraryPostsNow)` into `lib/admin/messages.js` (client-safe) and add a case
  to `tests/admin-messages.test.mjs` (or the existing messages test file).
- **Needs Kevin.** Decision: clear the Check result once posts were imported since? I recommend yes, the minimal
  version above, without a time stamp or a 10-minute expiry.
- **Implementer.** Sonnet. Effort: S.
- **Lands with or after.** UD-15.

### UD-14 — CONFIRMED — low — do now
- **What is true.**
  - `RunsTable.tsx:34` truncates `run.error` and puts the rest in `title`, which needs a mouse.
  - `InstagramCard.tsx:112` clamps it to 2 lines.
  - The stored errors are already capped at 500 characters by `redact` (`lib/redact.js:7, 46`;
    `lib/sync-runs.js:136`), so showing the whole message is bounded.
- **Files.** Modify `components/admin/RunsTable.tsx:34` and `components/admin/InstagramCard.tsx:112`.
- **Change.**
  - In RunsTable:
    `<Table.Cell truncate maxW="xs" title={run.error ?? undefined}>` →
    `<Table.Cell minW="2xs" maxW="xs" whiteSpace="normal" wordBreak="break-word">`
  - In InstagramCard, drop `lineClamp={2}`.
- **Test first.** Manual only. A scratch render of `RunsTable` with a 300-character error at 375 px should show
  the whole error, wrapped, inside the horizontal ScrollArea.
- **Regression checks by hand.** Kevin checks /admin in production in both themes. Short errors still sit on one
  line.
- **Behaviour or rendered output changes.** Long errors wrap.
- **Needs Kevin.** No.
- **Implementer.** Sonnet. Effort: S.
- **Lands with or after.** UD-12 (the same line in InstagramCard).

### UD-15 — CORRECTED — low — do now (Close button); the rest owner decides
- **What is true.**
  - The X `CloseTrigger` (`InstagramCard.tsx:213`) stays active during an import, although Escape and outside
    clicks are blocked (`:186`) and Cancel is disabled (`:208`). That is real and harmless.
  - "Check enabled late" is real: up to the 30 s SWR poll (`AdminPage.tsx:24`).
  - **Correction.** "Compare against `Date.now()` in render" would break the documented rule in
    `lib/admin/messages.js:287-290` (it compares against `generatedAt` "so a render is the same on the server
    and in the browser"). Use a timer instead.
  - The padding item is taste.
- **Change.**
  - Do now: `<CloseButton size="sm" disabled={busy === "import"} />`.
  - Optional: in `InstagramCard`, add an effect that, when `instagram.panel.nextCheckAt` is in the future, sets
    `setTimeout(onChanged, Date.parse(nextCheckAt) - Date.now() + 500)` and clears it on change or unmount.
  - Taste: `AdminPage.tsx:58` `p="6"` → `p={{ base: "4", md: "6" }}`, and `mb="4"` on the loading row at `:96`.
- **Test first.** Existing `panelAvailability` tests are unaffected (the signature is unchanged). Otherwise
  manual, in production.
- **Needs Kevin.** Decision: tighten the admin page padding on phones? I recommend yes; it is cheap. The timer
  is optional, with low value.
- **Implementer.** Sonnet. Effort: S.
- **Lands with or after.** With UD-13 and UD-14 (the same file).

### UD-16 — CORRECTED — low — do now (comments only)
- **What is true.**
  - `DOCK_RESERVE = 78` (`windowManager.ts:10`) equals `.dock` bottom 6 + padding 5 + `--dock-icon` 50 +
    padding-bottom 9 + an 8 px gap (`Desktop.module.css:1025-1037`).
  - AGENTS.md's mirror list (line 97) omits it.
  - **Correction.** Exporting the values from `Dock.tsx` and importing them into `windowManager.ts` would make
    windowManager import a `.tsx` that imports `Desktop.module.css` and React. That breaks unit-testing it from
    `.mjs` (UD-2, UD-3, RM-3).
  - The 2026-11-05 audit (L4) already un-exported `DOCK_RESERVE` on purpose.
- **Files.** Modify `components/desktop/windowManager.ts:9-10`, `components/desktop/Desktop.module.css:1026-1027`
  and `AGENTS.md:97`.
- **Change.**
  - In windowManager.ts: `/** Space kept clear above the bottom edge for the Dock when zooming windows. */` →
    `/** Space kept clear for the Dock when zooming windows: .dock's bottom (6) + padding (5 + 9) + --dock-icon (50) + an 8px gap. Mirrors Desktop.module.css; change both together. */`
  - In the CSS `.dock` comment, add: `bottom, the vertical padding and --dock-icon also add up to DOCK_RESERVE (78) in windowManager.ts.`
  - In AGENTS.md: add "`DOCK_RESERVE` = `.dock` bottom + vertical padding + icon + 8" to the mirror list, and
    the line "windowManager.ts imports nothing but types and `./util`, so tests can load it."
  - `ICON_H` in `DesktopIcon.tsx:10` is already commented as "roughly". Leave it.
- **Test first.** None. Zero behaviour change. Run `npx tsc --noEmit` and `npm run lint`.
- **Needs Kevin.** No.
- **Implementer.** Sonnet. Effort: S.
- **Lands with or after.** With UD-2 and UD-3 (the same file).

### UD-17 — PARTLY REFUTED — low — defer
- **What is true.**
  - **AppScreen.** Closing depends on a CSS `animationend` (`AppScreen.tsx:58-60`; `appClose` is 0.3 s,
    `Desktop.module.css:1303-1305`). An extension forcing `animation: none` would leave `#__next` inert. That is
    plausible but unobserved; reduced motion is already handled (`:21`, and the CSS caps the duration at 1 ms, so
    the event still fires).
  - **Window (refuted).** It uses `element.animate()`, which CSS `animation:none` does not affect. In a hidden
    tab, the animation finishes once the tab renders again. A stuck `opening` or `restoring` phase is
    harmless anyway, because `isVisible` treats it as visible.
- **Change, if done (AppScreen only).** In AppScreen, add an effect on `closing`. When it is true:
  `const t = setTimeout(() => setShown(null), 450); return () => clearTimeout(t);`. The 450 ms timeout runs
  longer than the 300 ms animation, so it never cuts the animation short.
- **Test first.** Manual only. At 375×812, add `*{animation:none!important}` in DevTools, open Terminal from the
  Dock, and press Back. The page should be usable within 0.5 s.
- **Needs Kevin.** No.
- **Implementer.** Sonnet. Effort: S.
- **Lands with or after.** Any. Defer.

## Refuted or dropped
- UD-4, the `.noticeClose` enlargement: dropped. On touch the whole notice dismisses on tap.
- UD-4, the resize handles: dropped. A thicker n-edge would cover the traffic lights, and Zoom covers the
  tablet case.
- UD-17, the Window `phaseEnd` timeout: refuted. Web Animations are not affected by CSS `animation:none`, and a
  stuck opening or restoring phase is harmless.
- UD-16, importing the Dock constants into windowManager.ts: rejected. It breaks the `.mjs` testability; use
  comments instead.
- UD-6, `router.replace` alone: rejected. It leaves the pushed history entry, so Back still does nothing.
- UD-5, a `clamp` with the `bounds` state when `windowed` turns true: rejected. `bounds` is stale at that moment,
  so it would shrink the windows again.
