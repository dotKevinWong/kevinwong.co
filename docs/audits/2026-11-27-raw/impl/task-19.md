# Task 19: /contact links and buttons (UP-6, UP-13, D3 = yes to both)

Implemented in components/pages/Contact.tsx:
- UP-6: email Link and the five OS Links get color="fg.info" (OS links drop as="a"); inline keyserver
  `<a>` became `<Link variant="underline" color="fg.info" ...>` with the same href and text.
- UP-13: GitHub Button colorPalette green -> gray; `<Wrap justify='center'>` -> `<Wrap>`; `<Center>` wrapper
  removed, keyserver Button has alignSelf="start"; Center dropped from the import.
- Fingerprint text and keyserver hrefs unchanged. No tests (no test covers this page; none required by the brief).

Checks: npm run lint clean; npx tsc --noEmit clean; npm test: 358 unit pass + 215 integration pass.

Browser checks NOT run (orchestrator): /contact at 375 and 1440, light and dark: email and OS links compute
fg.info (rgb(37,99,235) light, rgb(163,207,255) dark); keyserver inline link blue and underlined; GitHub label
contrast >= 4.5:1 incl. hover (black in light, white in dark); button row and keyserver button left edge equals
the h1's left edge; fingerprint text unchanged.

Concerns: none. GitHub button now matches the X button's look.
