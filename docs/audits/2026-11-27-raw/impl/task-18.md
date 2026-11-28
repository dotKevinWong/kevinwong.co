# Task 18 report (UP-3, UP-16)

Implemented: Home's six links `color="fg.info" variant="underline"` (D2 = yes); MDX Link in `pages/blog/[id].tsx` `color="fg.info" variant="underline"`; `Emoji` alt `props.label ?? ""`; Back link's Emoji loses its label; `AvatarGroup` wrapper and import removed, avatar `alt=""`; `Blog.tsx` image NextLink gets `tabIndex={-1} aria-hidden="true"`.

Tests: lint clean, `npx tsc --noEmit` clean, `npm test` 358 pass / 0 fail, `npm run test:integration` 215 pass / 0 fail. No test-first step (markup-only change, no test covers it).

Files: components/pages/Home.tsx, pages/blog/[id].tsx, components/Emoji.tsx, components/pages/Blog.tsx.

Browser checks NOT run (orchestrator): / at 1440, light: `main a` colour `rgb(37, 99, 235)`, dark `rgb(163, 207, 255)`, Home links underlined; /blog/homebridge body links underlined in both themes; read_page on /blog/homebridge shows `link "Back"`; /blog Tab gives one stop per post and cover still clickable by mouse; avatar still renders.

Concerns: none.
