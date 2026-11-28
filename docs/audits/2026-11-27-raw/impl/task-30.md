# Task 30 (UP-14): follow the OS colour scheme on a first visit

Status: DONE

## Change
`components/ui/provider.tsx`: `defaultTheme="light"` -> `defaultTheme="system"`. Task 15's `value={system}` left as is.

## Theme-assumption grep
Searched components, pages, lib, tests, scripts and next.config.js for useTheme, resolvedTheme, theme ===, defaultTheme, setTheme, enableSystem, forcedTheme, useColorMode, ColorModeButton, colorMode, next-themes, prefers-color-scheme.
- Only `components/ui/color-mode.tsx` uses next-themes. The toggle is `setTheme(resolvedTheme === "dark" ? "light" : "dark")`, so on a first visit ("system" resolving to dark) it flips to light and stores an explicit choice. `colorMode` is `forcedTheme || resolvedTheme`, never "system".
- Only consumer: Sidebar.tsx (`ColorModeButton`). No `useColorModeValue`/`ColorModeIcon` outside color-mode.tsx. No `theme ===` checks, no `.light` class CSS dependence (Desktop.module.css `.light` is the traffic-light button; dark styling keys off `.dark`).
- Nothing breaks. `ColorModeProvider` uses `attribute="class"`, enableSystem defaults true.

## Checks
- `npm run lint`: clean. `npx tsc --noEmit`: clean.
- `npm test`: 365 unit pass, 215 integration pass, 0 fail.
- No test covers this (provider prop only); no RED step.

## Browser checks not run (orchestrator)
Clear `localStorage.theme`, emulate dark, load / at 1440: `<html class="dark">` from first paint; emulate light, reload: `light`. Toggle switches and stores an explicit choice that wins on reload. No hydration warnings in console.
