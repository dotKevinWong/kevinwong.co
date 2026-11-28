# Task 25 report (UD-6, UD-7, UD-4)

Three commits, one per block. After each: `npm run lint` clean, `npx tsc --noEmit` clean, `npm test` 364 unit + 215 integration pass (DB present).
All three blocks have manual-only tests, so there was no RED step.

## UD-6 (components/desktop/hooks.ts)
Added `useEffectEvent` to the React import. Added `dropStaleScreen` and the effect inside `useAppScreenRoute`, exactly as in the block (`back()` after resetting `pushedScreen`, else shallow `replace`).

## UD-7 (components/desktop/Dock.tsx)
`DockItem` gets an optional `ariaLabel`; the button uses `aria-label={ariaLabel ?? label}`, the tooltip keeps `label`. App items pass "<name>, running" when running; thumbnails pass "<title>, minimized". `data-dock-*` untouched.

## UD-4 (components/desktop/Desktop.module.css)
Added `.light::before` (inset -4px, transparent) and a `@media (pointer: coarse)` block (`.traffic` gap 12px, `.light::before` inset -6px) before `.light svg`. Hit areas only. No JS constants touched.

## Browser checks not run (orchestrator)
- UD-6: at 900x700 click Dock Spotify (URL `?app=spotify`), resize to 1280x800: URL becomes /projects and one Back leaves the page. Fresh `/projects?app=terminal` at 1280 becomes `/projects`. At 375x812 open Terminal, Back closes it and focus returns to the Dock button; Escape same; fresh `?app=spotify` at 375 opens, Back replaces. Light and dark.
- UD-7: at 1280x800 minimize Spotify; `[...document.querySelectorAll('nav[aria-label="Dock"] button')].map(b => b.ariaLabel)` should give `["Finder, running","Spotify, running","Terminal","Spotify, minimized"]`. Tooltips unchanged on hover and keyboard focus; below 64em the current `?app=` app shows ", running"; Dock preview still renders; both themes.
- UD-4: at 1280 with mouse, lights look identical, `getComputedStyle(document.querySelector('[aria-label^="Close"]').parentElement).gap` is `8px`, hover shows glyphs, inactive windows grey, narrow Finder lights do not overlap Back. Touch check at 1180x820: not verified, check on a tablet.

## Concerns
None.
