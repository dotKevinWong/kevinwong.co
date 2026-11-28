# Task 21 (UP-17): honest 404

Implemented: `pages/404.tsx` now has `<Meta title="Page not found • Kevin Wong" noindex />`, `<Heading as="h1">`,
a `List.Root ps="5"` with two `List.Item`s instead of "•" Texts, and a `Button asChild` "Go home" link to `/`
(imports Button, List, NextLink). `components/Meta.tsx` doc comment now reads "pages that must not be indexed (the admin panel, the 404 page)".

Checks (curl, dev server :3000): /nope canonical + og:url count = 0; /nope name="robots" = 1; / canonical = 1.
Full checks: lint clean, tsc clean, 358 unit + 215 integration pass. No TDD step (no test in the brief).

Not run (orchestrator): "Go home" navigates to / at 375 and 1440 px; visual check of bullets.
Concerns: none.
