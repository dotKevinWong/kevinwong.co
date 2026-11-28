# UI audit: /projects desktop and admin panel UI (2026-11-27)

**Summary**
1. 17 findings: 0 high, 4 medium, 13 low. No console errors from app code (the only errors are Next's own HMR `isrManifest` messages).
2. The desktop holds up well. Focus hand-off on close, minimize and restore works, Dock clones are `inert` and `aria-hidden`, and the `?app=` screen is a proper modal. Back closes it and returns focus to the Dock button.
3. The real bugs are edge cases in window geometry: the west resize edge is unbounded (UD-2), and a visit below 64em shrinks windows below their minimum size for good (UD-5). There is also a race between minimize and the Dock (UD-3).
4. The main a11y gaps are that keyboard-opened windows never get focus (UD-1) and that the 12 px traffic lights are too small on touch tablets (UD-4).
5. Admin: red error text fails AA contrast in light mode (UD-12), and the Check result goes stale with no date on it (UD-13). The rest is minor.

**How I looked.** I used the browser (my own tab) against the dev server, which has no `.env`, so Spotify shows its failure state, which reads the same as "Not Playing".
- **Viewports:** 1280×800, 1440×900, 1024×768, 900×700, 375×812 (mobile preset) and 375×700. Themes: light, and dark (forced by switching the `<html>` class, because the shared `theme` key in localStorage holds "light").
- **Interactions:**
  - Opened a folder by double-click and by Enter.
  - Opened Spotify and Terminal from the Dock.
  - Minimized and restored windows, and zoomed and un-zoomed them.
  - Dragged a window by its title bar to the bottom-left limit, and dragged the west resize edge.
  - Crossed 64em both ways with windows open and minimized.
  - Opened the `?app=spotify` and `?app=terminal` screens and closed them with browser Back.
  - Tabbed through the desktop and cleared the tip key to see the tip banner.
- **Not tested in the browser:** real touch input at ≥64em (the emulator only fakes touch below 768 px), `prefers-reduced-motion` emulation (checked in code), and /admin, which is a 404 locally by design, so the admin part is a code review.
- **Caveat:** the browser pane was hidden, so CSS and Web Animations only advanced when a screenshot forced a frame. Some mid-animation screenshots and the "stuck" closing screen in UD-17 come from that, not from the app.

---

### UD-1. Opening a window from the keyboard leaves focus on the desktop icon or Dock button
- Severity: medium     Kind: a11y
- Where: `components/desktop/Desktop.tsx:71-75` (`openWindow`), `:81-90` (`activate`), `:92-102` (`openProject`); `components/desktop/hooks.ts:119-134` (`useKeyWindowFocus` acts only when focus is stranded). Shows at /projects, ≥64em, either theme.
- Evidence: I focused "Cahill Club folder" and pressed Enter, and `finder-1` opened. `document.activeElement` was still `BUTTON "Cahill Club folder"`. The next Tab went to "DragonBot folder", and only the Tab after that reached "Close Cahill Club". From the Dock it's worse: the Dock comes after the windows in the DOM, so a Tab from the Spotify button moves *away* from the new Spotify window. Nothing announces that a window opened. The tip text also says only "Double-click a folder" (`Desktop.tsx:210`), with no keyboard hint.
- Why it matters: a keyboard or screen-reader visitor presses Enter and hears nothing. They have to hunt backwards to find the window they opened. On macOS the new window becomes the key window.
- Fix: in `useKeyWindowFocus`, also hand focus to the new key window when `wm.active` changes to a window that was just opened or restored. The cleanest signal is a window whose phase is `opening` or `restoring`, or the `animate: false` case with an id that was not active before. Reuse `handOffFocus(windowEl)` (tabindex -1, no ring after a mouse click because `:focus-visible` follows the last input modality). Keep the existing stranded-focus branch. Optionally, add "or press Return" to the windowed tip. Behaviour changes on purpose: focus moves into new windows.
- Verify: no unit test is possible (DOM focus). By hand at /projects, 1280×800, light and dark:
  1. Tab to a folder and press Enter. `document.activeElement` should be the Finder window, and the next Tab should reach "Close …".
  2. Focus the Dock's Terminal button and press Enter. Focus should be in the Terminal window.
  3. Repeat with the mouse: no focus ring should appear on the window.
- Effort: S     Confidence: high

### UD-2. Dragging the west resize edge extends the window past the desktop's left edge without limit
- Severity: medium     Kind: bug
- Where: `components/desktop/Window.tsx:207-210`:
  ```ts
  if (dir.includes("w")) {
    w = Math.max(minSize.w, s.w - dx);
    x = s.x + s.w - w;
  }
  ```
  The `e`, `s` and `n` branches are all capped (`bounds.w - s.x`, `bounds.h - s.y`, `s.y + s.h - MENUBAR_H`); only `w` is not. The committed frame is not clamped (`dispatch({type:"frame"})` at `:174`).
- Evidence: 1280×800, with a Finder window at desktop x=30, w=820. I dragged its west edge to the far left of the viewport and got `left:-320px; width:1170px`, wider than the 960 px desktop. The traffic lights, the Finder sidebar and the Back/Forward buttons were all off-screen. At 1024×768 the window clamped to w=704 but stayed at x=-320, with its close, minimize and zoom buttons still hidden.
- Why it matters: a visitor who widens a window to the left loses its close and minimize buttons and half its content. The only way back is to find the title bar and drag the window right.
- Fix: cap the west growth like the east edge, without shrinking a window that already starts off-screen:
  `w = Math.min(Math.max(minSize.w, s.w - dx), Math.max(s.w, s.x + s.w));`
  `x` stays `s.x + s.w - w`. Behaviour changes on purpose: the left edge stops at the desktop edge.
- Verify: windowManager has no resize helper. Extracting the `compute` closure into a pure `resizeFrame(dir, start, dx, dy, bounds, minSize)` in `windowManager.ts` makes it unit-testable: west with dx=-10000 should give x=0 when s.x ≥ 0. By hand at 1280×800: drag a window's west edge far left. The left edge should stop at the desktop edge, and the traffic lights should stay visible.
- Effort: S     Confidence: high

### UD-3. Clicking the app's Dock icon while its window is minimizing opens a second window
- Severity: medium     Kind: bug
- Where: `components/desktop/Desktop.tsx:81-90`. `visible` uses `isVisible`, which excludes phase `minimizing`. `minimized` filters on `w.minimized`, which is only true after the 420 ms animation. So a `minimizing` window falls into neither group and `openWindow(app)` runs.
- Evidence: with Spotify open, I clicked its Minimize button and then the Dock's Spotify icon 100 ms later. Windows afterwards were `spotify-2:open:hidden` (minimized) and `spotify-5:open:visible` (new), and the bounce played.
- Why it matters: minimizing by mistake and clicking the icon straight away (a natural "bring it back") leaves one Spotify in the Dock and another on screen. For Spotify that is two visualizers.
- Fix: in `activate`, treat a minimizing window as restorable: `const minimized = wins.filter((w) => w.minimized || w.phase === "minimizing")`. Restore it with `from: undefined`; the reducer's `restore` already handles a window with no Dock rect and fades it in, and the minimize animation's cleanup cancels it. Better still, move the pick into a pure `windowToActivate(state, app)` in `windowManager.ts` so it can be tested. Behaviour changes on purpose: no duplicate window.
- Verify: with the pure helper, a unit test where state has one `spotify` win in phase `minimizing` should return "restore spotify-N". By hand at 1280×800: minimize Spotify and click its Dock icon at once. There should be one Spotify window, and no thumbnail left in the Dock.
- Effort: S     Confidence: high

### UD-4. The traffic lights (12×12 px) and other chrome are too small to hit on a touch tablet at ≥64em
- Severity: medium     Kind: a11y / design
- Where: `components/desktop/Desktop.module.css:395-403` (`.light` 12×12, gap 8 px at `:380-385`), `.resize` handles of 7 px (`:442-480`), `.noticeClose` 20×20 (`:1254-1270`), `components/desktop/Window.tsx:38-53`. Shows on an iPad in landscape (1024–1366 px), where the windowed mode is active.
- Evidence: measured `Close Spotify` at 12×12 px with centres 20 px apart. WCAG 2.5.8 needs 24 px, or 24 px spacing circles. The tip also says "Double-click a folder" there, although it's a double-tap (`Desktop.tsx:210`). Not tested with real touch: the emulator only fakes touch below 768 px.
- Why it matters: on a tablet, closing or minimizing a window takes several tries, and it's easy to hit the wrong light. Resizing is effectively impossible.
- Fix: keep the visuals and enlarge only the hit area. Add `.light::before { content:""; position:absolute; inset:-4px; border-radius:50%; }`, which gives 20 px targets without overlap at the current 8 px gap. Under `@media (pointer: coarse)` raise `.traffic` `gap` to 12 px and `inset` to -6 px, and `.noticeClose` to 28 px, then check that the floating Finder lights (`.trafficFloating`, `left:20px`) still clear the toolbar's `padding-left: 82px` in the `<560px` container query. Optionally use "Double-tap" in the tip under `(pointer: coarse)`. Rendered output changes only on coarse pointers.
- Verify: by hand in a real iPad or Safari's responsive mode with touch at 1180×820. Tap each light 5 times; each tap should hit its own light. Check light and dark mode, and the mouse look at 1280 should be unchanged.
- Effort: S     Confidence: medium

### UD-5. A visit below 64em permanently shrinks windows below their minimum size
- Severity: low     Kind: bug
- Where: `components/desktop/Desktop.tsx:51-61`. The ResizeObserver dispatches `clamp` for every size, including while the windows are parked. The `clamp` case is at `windowManager.ts:195-206`, and `clampFrame` at `:80-89`.
- Evidence: with a Finder window at 820×560 at 1280 px, I resized to 375×700 and back to 1280×800. The window was then 375×560, below Finder's `minSize` of 420, and the Finder sidebar was hidden by the `<560px` container query. Rotating a tablet between portrait and landscape does the same. Related: if focus was inside a window when it gets parked, it falls to `<body>`.
- Why it matters: after rotating an iPad, a visitor's windows come back narrow and cramped, and they have to resize each one by hand.
- Fix: don't clamp parked windows. Keep `windowed` in a ref that the observer reads (`if (windowedRef.current) dispatch(clamp)`), and dispatch one `clamp` with the current `bounds` in an effect when `windowed` turns true. The desktop also resizes then (the sidebar appears), so the observer fires anyway; the ref is enough if it is updated during render. Behaviour changes on purpose.
- Verify: the reducer part can be unit-tested: `clamp` with `{w:375}` gives w=375 today. The fix is in Desktop, so check by hand: at 1280×800 open Finder, resize to 375, then back to 1280. Finder should still be 820 wide.
- Effort: S     Confidence: high

### UD-6. `?app=` stays in the URL after crossing to ≥64em, so Back then does nothing visible
- Severity: low     Kind: bug
- Where: `components/desktop/hooks.ts:74-91` (`useAppScreenRoute`). `screenApp` is null when `windowed`, but the query param and the pushed history entry stay.
- Evidence: at 900 px I opened Spotify (URL `/projects?app=spotify`) and resized to 1280. The screen closed and `__next` was no longer inert, which is good, but the URL was still `?app=spotify`. Browser Back then only removed the param. Also, a link to `/projects?app=terminal` opened at ≥64em is ignored, and it pops the full-screen app open later if the window narrows.
- Why it matters: a visitor who rotates a tablet with an app open finds Back "broken" once, and a shared phone link does nothing on a laptop.
- Fix: in `useAppScreenRoute`, when `windowed` becomes true and `router.query.app` is set, call `router.replace({ pathname: router.pathname }, undefined, { shallow: true, scroll: false })` and set `pushedScreen.current = false`. Optionally, open the matching window in windowed mode for a direct `?app=` load. Behaviour changes on purpose.
- Verify: by hand. At 900×700 open Spotify from the Dock, resize to 1280×800, and the URL should be `/projects`. On a fresh load of `/projects?app=terminal` at 1280 the URL should be cleaned, or a Terminal window should open.
- Effort: S     Confidence: high

### UD-7. A minimized window's Dock button has the same name as the app button and doesn't say it's minimized
- Severity: low     Kind: a11y
- Where: `components/desktop/Dock.tsx:215-226` (`label={thumb.title}`), `:138-148` (the label feeds both `aria-label` and the visible tooltip). The running dot (`:148`) is `aria-hidden`.
- Evidence: with Spotify minimized, the Dock's buttons read "Finder, Spotify, Terminal, Spotify". With Terminal minimized, the last one is "Kevin — -zsh — 80×24". Nothing tells a screen-reader user which apps are running or which button restores a window.
- Why it matters: a screen-reader user can't tell the two "Spotify" buttons apart, and clicking the app one may restore, focus or launch.
- Fix: give `DockItem` a separate `ariaLabel`. For thumbnails use `Restore ${thumb.title}` (or "${title}, minimized"), and for running apps `${name}, running`. Keep the visible tooltip as it is. Rendered pixels don't change; only the accessible names do.
- Verify: by hand with `read_page`, or VoiceOver, at 1280×800. Minimize Spotify; the Dock should list "Spotify, running" and "Restore Spotify".
- Effort: S     Confidence: high

### UD-8. The Dock preview clone duplicates SVG gradient ids
- Severity: low     Kind: a11y (valid HTML)
- Where: `components/desktop/Dock.tsx:55-86` (`snapshotWindow`); `components/desktop/icons.tsx:49-66` (`FolderGlyph` `useId` gradient ids).
- Evidence: with a Finder window at the Projects root minimized, the document had duplicate ids `_r_0_b`, `_r_0_f`, `_r_1_b`, `_r_1_f`. The clone strips `data-window-id`, `role` and `aria-label`, but not inner `id`s. It renders correctly, because `url(#…)` resolves to the original, which stays laid out.
- Why it matters: invalid HTML. If the original ever came later in the DOM, or were removed first, the preview's folders would lose their fill. Nothing visible today.
- Fix: in `snapshotWindow`, after cloning, rename each `[id]` in the clone (`id + "-dock"`) and rewrite `fill`/`stroke` attributes that reference `url(#old)`. Zero visual change.
- Verify: by hand at 1280×800. Open Finder from the Dock (Projects root), minimize it, and run `ids=[...document.querySelectorAll('[id]')].map(e=>e.id)`. There should be no duplicates, and the folder icons in the Dock preview should still be blue.
- Effort: S     Confidence: high

### UD-9. Terminal label and prompt colours and the Finder sidebar heading are below AA contrast
- Severity: low     Kind: design / a11y
- Where: `components/desktop/TerminalApp.tsx:38-40` (`LABEL = "#3a71a4"`, `DIM = "#2f5d86"` on `#141920`, CSS `:963-975`); `components/desktop/Desktop.module.css:502-507` (`.sidebarHeading` uses `--mac-label-3`, `rgba(0,0,0,.25)` on the sidebar material).
- Evidence (computed): `#3a71a4` on `#141920` is about 3.4:1 (the "OS / Host / Kernel" labels and the host name, 12 px). `#2f5d86` on `#141920` is about 2.5:1 ("(base)" in the prompt). The "Favorites" heading is about 2:1 on `#e8e8ed`. The inactive window titles also use label-3, but WCAG exempts inactive UI.
- Why it matters: the neofetch labels are the readable part of the Terminal joke, and they are hard to read on a dim screen or for low-vision visitors.
- Fix: lift `LABEL` to about `#5b93c7` (≥4.5:1 on `#141920`, same hue) and `DIM` to about `#4a7aa6`. Give `.sidebarHeading` `--mac-label-2`. This is a deliberate small visual change from the "Aritim Dark" palette, so ask Kevin.
- Verify: by hand at 1280×800, light and dark. Open Terminal, then check the contrast of the label colour in devtools (or `getComputedStyle`) to be ≥4.5:1.
- Effort: S     Confidence: high

### UD-10. Spotify's decorative transport controls look tappable, and the "not playing" (error) state shows a meaningless 0:00 / -0:00
- Severity: low     Kind: design (error state)
- Where: `components/desktop/SpotifyApp.tsx:231-249` (window), `:285-297` (full screen). They are `aria-hidden`, so screen readers are fine.
- Evidence: with no Spotify credentials (`/api/nowplaying` → `{"isPlaying":false}`), the phone screen shows "Not Playing / Spotify", a progress bar at "0:00 … -0:00" and a large white Play button. The window shows the same, plus a volume bar at 65 %. Tapping Play does nothing. This is the state every visitor sees whenever Kevin isn't listening.
- Why it matters: on a phone, a 56 px Play button is a strong invitation to tap, and nothing happens.
- Fix: when `!hasTrack`, dim the controls and the progress (`opacity: 0.35`, via a `.spIdle` class on `.spBar`/`.spMobile`), and hide the times instead of showing `0:00`/`-0:00`. Rendered output changes on purpose in the idle state only.
- Verify: by hand on the dev server (no `.env`), at 375×812 with Spotify open from the Dock, and at 1280×800 with the Spotify window, in light and dark. The controls should be visibly dimmed and no times shown.
- Effort: S     Confidence: high

### UD-11. The tip banner is a live region mounted together with its text
- Severity: low     Kind: a11y
- Where: `components/desktop/Notice.tsx:6` (`role="status"` on the element that appears), `components/desktop/Desktop.tsx:206-213`, `hooks.ts:46-68`.
- Evidence: the `role="status"` node is inserted already holding its text, 800 ms after load. VoiceOver and NVDA usually announce only changes inside a live region that already existed. The banner also hides itself after 15 s.
- Why it matters: the one hint about how the desktop works is likely never spoken. When it is, it says "Double-click" to a keyboard user (see UD-1).
- Fix: render an always-present, visually empty `<div role="status" className={srOnly}>` in `Desktop` and put the tip text into it when `tip === "shown"`. Keep the visual `Notice` without the role. No visual change.
- Verify: by hand with VoiceOver at 1280×800. After clearing `localStorage['projects:tip-dismissed']` and reloading, the tip should be announced once.
- Effort: S     Confidence: medium

### UD-12. Admin: red error text fails AA contrast in light mode
- Severity: low     Kind: a11y
- Where: `components/admin/AdminPage.tsx:72` ("Sign-out failed", on the page background), `components/admin/SpotifyCard.tsx:49,55` (wrong account, missing scopes), `components/admin/InstagramCard.tsx:112` (last cron error). They are all `color="red.500"`, and the cards are `gray.100` (`components/Card.tsx:4`).
- Evidence (computed): `red.500` `#ef4444` on `gray.100` `#f4f4f5` is about 3.4:1, and on white about 3.8:1. AA needs 4.5:1 for this 16 px text. In dark mode, on `#111111`, it's about 5:1 and passes.
- Why it matters: the lines that tell Kevin something is wrong are the faintest text on the card in light mode.
- Fix: use `color={{ base: "red.700", _dark: "red.300" }}` (`red.700` on `gray.100` is about 5.9:1), ideally as one exported constant in a client-safe place, such as `components/admin/` or a semantic token. Small visual change in light mode only.
- Verify: the admin is a 404 locally. Check the colour pair in devtools, or render `SpotifyCard` with `accountMatches:false` in a scratch page, in light and dark mode.
- Effort: S     Confidence: high

### UD-13. Admin: the Check result doesn't expire and carries no time, so Import can act on stale numbers
- Severity: low     Kind: design
- Where: `components/admin/InstagramCard.tsx:25, 155-221`. `checkResult` lives until reload. `lib/admin/messages.js:279-285` (`importConfirmText` mixes the old `check.uploads` with the current `uploads30d`).
- Evidence: from the code. After a Check, the post list and the "Import N posts" button stay while the 30 s poll keeps updating the rest of the card. The daily cron can import those posts in the meantime, and the confirm dialog would still say "Import 5 posts … brings uploads to X". The server recomputes, so the actual import is correct and reports "No new posts". Not seen live, because /admin is a 404 locally.
- Why it matters: Kevin confirms an import whose numbers are already wrong, and only learns afterwards that it did nothing.
- Fix: store the time with the result (`{ result, at: Date.now() }`) and show "Checked at HH:MM" under the list. Clear `checkResult` when `instagram.lastCron?.startedAt` or `library.posts` changes (compare in render, as `useNowPlaying` does), or after 10 minutes. Behaviour changes on purpose.
- Verify: unit-test a pure `isCheckStale(check, instagram)` if one is extracted; otherwise review the code. Manual check in production is Kevin's.
- Effort: S     Confidence: medium

### UD-14. Admin: long run errors are cut off with no way to read them on a phone
- Severity: low     Kind: design
- Where: `components/admin/RunsTable.tsx:34` (`truncate maxW="xs" title={run.error}`), `components/admin/InstagramCard.tsx:112` (`lineClamp={2}`).
- Evidence: from the code. The full text exists only in a `title` tooltip, which needs a mouse hover and isn't reachable by touch or keyboard.
- Why it matters: when a sync fails, the panel shows the start of the message, and the useful end (the Graph error code, for example) is hidden unless Kevin has a mouse or opens Vercel's logs.
- Fix: render the error as `<details><summary>` with the truncated text, expanding to the full text with `whiteSpace="normal"` and `wordBreak="break-word"`. Or let the cell wrap at `maxW="xs"` instead of truncating. Visual change on purpose.
- Verify: code review, plus a scratch render of `RunsTable` with a 300-character error at 375 px. The full error should be readable after a tap.
- Effort: S     Confidence: high

### UD-15. Admin: smaller state gaps (the close button during an import, Check enabled late, phone padding)
- Severity: low     Kind: design
- Where and evidence (all from code):
  - `components/admin/InstagramCard.tsx:213`. During an import, Cancel is disabled and Escape and outside clicks are blocked (`:186`, `:208`), but the X `CloseTrigger` stays active, so the dialog can be closed mid-import. That is inconsistent, though harmless, because the notice still arrives.
  - `lib/admin/messages.js:296-314` (`panelAvailability`) compares `nextCheckAt` with the server's `generatedAt`. "Check for new posts" stays disabled for up to 30 s after the hint's time has passed, and the hint shows a time already in the past.
  - `components/admin/AdminPage.tsx:58` (`p="6"`) plus the card's `p={{ base: "6" }}` (`components/Card.tsx`) leave about 279 px of content at 375 px. The loading row at `:96` has no `mb`, unlike the other banners.
- Why it matters: small rough edges, felt mostly on a phone.
- Fix: put `disabled={busy === "import"}` on the `CloseButton`. Schedule `mutate()` at `nextCheckAt` with a `setTimeout` in `InstagramCard`, or compare against `Date.now()` in render. Use `p={{ base: "4", md: "6" }}` on the admin section and `mb="4"` on the loading row.
- Verify: code review, and the existing `tests/admin-*` for `panelAvailability` if its signature stays.
- Effort: S     Confidence: medium

### UD-16. `DOCK_RESERVE` is a hand-kept mirror of the Dock's geometry that the docs don't list
- Severity: low     Kind: complexity
- Where: `components/desktop/windowManager.ts:10` (`DOCK_RESERVE = 78`), used by `zoomFrame` (`:96`) and `defaultFrame` (`:219`); the Dock geometry is in `Desktop.module.css:1025-1047` (`bottom: 6px`, `padding: 5px 5px 9px`, `--dock-icon: 50px`, so 70 px plus an 8 px gap). The same goes for `ICON_H = 100` ("roughly", measured at 98) in `DesktopIcon.tsx:10`.
- Evidence: AGENTS.md lists `MENUBAR_H`, the Dock ICON/SLOT/SEPARATOR/PADDING and `ICON_W` as mirrors, but not `DOCK_RESERVE`. Changing the Dock's padding would leave zoomed windows under it, or leave a gap.
- Fix: export `DOCK_HEIGHT = PADDING + ICON + 9` and `DOCK_BOTTOM = 6` from `Dock.tsx` (Dock only imports types from windowManager, so there's no runtime cycle), and set `DOCK_RESERVE = DOCK_BOTTOM + DOCK_HEIGHT + 8`. Or at least add the "mirrors .dock" comment on both sides and a line in AGENTS.md. Zero behaviour change (78 = 78).
- Verify: `npx tsc --noEmit`. Zoom a window at 1280×800: it should end 8 px above the Dock, as now.
- Effort: S     Confidence: high

### UD-17. Closing the full-screen app and every window phase depend only on animation events
- Severity: low     Kind: complexity (robustness)
- Where: `components/desktop/AppScreen.tsx:58-60` (`setShown(null)` only on `animationend`; until then `#__next` stays `inert`, `:35-47`); `components/desktop/Window.tsx:146` (`phaseEnd` only on `anim.onfinish`).
- Evidence: in my hidden browser pane, which renders no frames, the `appClose` animation sat at `currentTime 0` with `#__next.inert === true` until a screenshot forced a frame. Then it closed correctly and focus returned to the Dock's Terminal button. I could **not** reproduce a real stuck state in a visible tab. The risk is limited to setups where the animation never ends, such as user styles or extensions that force `animation: none` without `prefers-reduced-motion`. Then the whole page would stay inert.
- Why it matters: rare, but the failure mode is an unusable page.
- Fix: in `AppScreen`, when `closing` starts, also `setTimeout(() => setShown(null), 500)` (cleared on unmount or reopen). In `Window`, a matching timeout of duration + 200 ms that dispatches `phaseEnd` (the reducer already ignores a stale `phaseEnd`). No visible change.
- Verify: by hand at 375×812. Add `*{animation:none!important}` in devtools, open Terminal from the Dock, and press Back. The screen should close and the page should be usable within 0.5 s.
- Effort: S     Confidence: low

---

## Looked at and found fine
- **Focus hand-off:** closing or minimizing the key window by keyboard moves focus to the next window, or to the desktop (`useKeyWindowFocus`). Restoring from the Dock focuses the restored window. Focus is not lost to `<body>`.
- **Dock clones:** inside `aria-hidden` and `inert`, with no focusable or tabbable copies, and `role`/`aria-label` stripped from the clone root. Canvas pixels and scroll offsets are copied, and the Spotify canvas is paused while minimized.
- **`?app=` on phones:** a real modal. `#__next` goes inert, focus starts on Back, Escape closes it, and browser Back closes it and returns focus to the Dock button.
- **Dragging limits:** title-bar drag stops at the menu bar at the top, keeps 120 px on screen at the left and right, and keeps 44 px above the bottom. The Dock never fully covers a title bar at the tested sizes.
- **Zoom and un-zoom:** they round-trip exactly, and a zoomed window re-fills the desktop on resize.
- **Hydration:** no hydration warnings. `useMediaQuery` reports false on the server, `useMinuteClock` is null on the server, and the Terminal's random memory value is built only on mount.
- **Layout at each size:** at 1024 (desktop 704 px), 1280, 1440, 900, 768 and 375, the menu bar collapses its menus by container query, the folders keep clear of the Dock and the tip, and there's no horizontal scroll. The tip sits above the Dock below 700 px.
- **Dark mode:** the wallpaper, windows, Dock, Terminal and Spotify tones all switch through `.dark`. No light-only colours were spotted apart from UD-9 and UD-12.
- **Reduced motion (code):** windows open, close and minimize with no animation (`animate=false`), there's no Dock bounce, the visualizer draws one still frame, the Terminal skips typing, and the CSS caps all `.theme` animations at 1 ms.
- **Pointer-capture listeners** in `Window.track` are removed on up, cancel or lost capture, and only the pointer that started a drag moves the window.
- **Admin pieces:** the client/server import split is respected (`components/admin/*` import only `lib/admin/{format,messages,client}.js`). The destructive-ish Import has an alertdialog confirmation with a disabled Cancel and focus moved to the result. Loading and disabled states exist on every button, and `role="alert"`/`"status"` are used appropriately.
- **CSS module:** no unused classes (every class in `Desktop.module.css` is referenced from the TSX).
