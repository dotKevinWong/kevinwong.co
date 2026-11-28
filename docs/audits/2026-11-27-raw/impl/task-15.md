# Task 15 (UP-12): light-mode focus ring to 3:1

Implemented: created `components/theme.ts` (exact listing from verify-ui-public.md "Shared values"),
and `components/ui/provider.tsx` now imports `system` from "../theme" and passes `value={system}`
(`defaultSystem` import removed). `defaultTheme="light"` untouched (UP-14's job).

Checks: `npm run lint`, `npx tsc --noEmit` clean; `npm test` all pass (baseline 358 unit + 215 integration).
No test added (config only; the spec check is a computed-style browser check).
Preview at :3000 returns 200.

Browser checks not run (orchestrator): light mode, 1440, Tab through the sidebar and to a Home link: focused
outline-color is rgb(113,113,122); dark mode rgb(161,161,170); Contact's blue buttons keep a blue.500 ring;
/, /projects, /stats otherwise unchanged.

Concerns: none.
