# Verification of the public-site UI audit (UP-1 … UP-18), 2026-11-27

Sceptic pass over `ui-public.md`. Every cited file and line was opened. Layout and colour claims were
re-measured in my own Browser tab against the dev server (http://localhost:3000, Chakra
`@chakra-ui/react` 3.37.0 and next 16.4.2 in node_modules), and UP-1, UP-15 were re-checked on
production /stats (plain page views). Contrast ratios are computed from the Chakra 3.37.0 token
hex values (`node_modules/@chakra-ui/react/dist/esm/theme/tokens/colors.js`). The page background
is `bg` = white / `black` = **#09090b**; `SURFACE_BG` (sidebar, navbar, cards) = gray.100 #f4f4f5 /
#111111. Every token proposed below was checked to exist in the installed version (the one theme
override was built with `createSystem` from node_modules and its output read back).

| ID | Verdict | Severity (auditor → mine) | Kind | Do | Needs Kevin |
|---|---|---|---|---|---|
| UP-1 | CONFIRMED (detail corrected) | high → high | bug | do now | no |
| UP-2 | CONFIRMED (fix choice corrected) | high → high | bug / a11y | do now | no |
| UP-3 | CORRECTED (dark value, plus 1.4.1) | medium → medium | a11y | do now | no (Home underline: decision) |
| UP-4 | CONFIRMED | medium → medium | a11y | do now | no |
| UP-5 | CORRECTED (no tabIndex on main, skip link needs z-index) | medium → medium | a11y | do now | no |
| UP-6 | CONFIRMED | medium → medium | a11y | do now | no |
| UP-7 | CONFIRMED | medium → low | taste | defer | decision |
| UP-8 | CORRECTED ("scroll traps" overstated) | medium → low | taste / structure | defer | decision |
| UP-9 | CONFIRMED (code only) | medium → medium | a11y | do now | no |
| UP-10 | CORRECTED (2.5.8 passes by the equivalent-control exception) | medium → low | a11y | do now | no |
| UP-11 | CONFIRMED (error state only) | medium → low | a11y / copy | do now | no |
| UP-12 | CORRECTED (only light mode fails) | medium → medium | a11y | do now | no |
| UP-13 | CORRECTED (green.700 is 6.79:1, and bg override breaks hover) | low → low | a11y (+ taste) | do now | decision (colour, alignment) |
| UP-14 | CONFIRMED | low → low | taste | defer | decision |
| UP-15 | CORRECTED (icon claim refuted) | low → low | taste (loading state) | defer | no |
| UP-16 | CONFIRMED | low → low | a11y | do now | no |
| UP-17 | CORRECTED (SSR canonical is `/404`) | low → low | bug | do now | no |
| UP-18 | CORRECTED (7 not 14; `type` part dropped) | low → low | a11y | do now (2 of 3 parts) | no |

Verdict counts: 7 CONFIRMED, 11 CORRECTED, 0 REFUTED outright (one sub-claim each of UP-15 and
UP-18 refuted and dropped).

## Shared values

None of the findings needs a new colour. Chakra already ships a semantic token for each role, so
the fixes use those tokens rather than inventing constants. Only the focus ring needs a theme
override.

| Role | Use | Light | Dark | Contrast (light) | Contrast (dark) |
|---|---|---|---|---|---|
| Link text | `color="fg.info"` | blue.600 #2563eb | blue.300 #a3cfff | 5.17 white · 4.95 gray.50 · 4.70 gray.100 | 12.25 #09090b · 11.62 #111 |
| Inline link in running text | `fg.info` **plus** `variant="underline"` (Link recipe: `textDecoration: underline`, offset 3px) | | | vs body text gray.800: 2.88, vs fg.muted: 1.50, so colour alone fails 1.4.1 and the underline is required | vs gray.200 text: 1.28 (same reason) |
| Muted text | `color="fg.muted"` | gray.600 #52525b | gray.400 #a1a1aa | 7.73 white · 7.03 gray.100 | 7.76 #09090b · 7.37 #111 |
| Error text | `color="red.fg"` | red.700 #991919 | red.300 #fca5a5 | 8.37 white | 10.48 #09090b |
| Focus ring (all gray-palette controls) | override semantic token `gray.focusRing` | gray.500 #71717a (was gray.400) | gray.400 (unchanged) | 4.40 gray.100 · 4.83 white (was 2.33 / 2.56) | 7.37 #111 · 7.76 #09090b |
| Track / inactive fill | `bg="bg.emphasized"` | gray.200 | gray.800 | n/a | n/a |
| Current nav item | `bg="colorPalette.muted"` + semibold | gray.200 | gray.800 | text gray.800 on it 11.74 | text gray.200 on it 11.74 |

`fg.info` is the same pair `components/projects/ProjectPage.tsx:17` already hard-codes
(`{ base: "blue.600", _dark: "blue.300" }`), so it unifies with the one existing passing link.
Do **not** use `fg.error` for error text: its light value is red.500 (3.76:1, the failing colour).
Do **not** use Chakra's `blue.fg` for links: blue.700 is much darker than today's look.

The focus-ring override (UP-12) is the only theme change:

```ts
// components/theme.ts (new, import-free apart from Chakra)
import { createSystem, defaultConfig, defineConfig } from "@chakra-ui/react"

// Chakra's gray focus ring is gray.400 in light mode: 2.33:1 on the sidebar's gray.100
// and 2.56:1 on white, under WCAG 1.4.11's 3:1. Dark mode (gray.400 on #111, 7.37:1) is unchanged.
const config = defineConfig({
  theme: {
    semanticTokens: {
      colors: {
        gray: { focusRing: { value: { _light: "{colors.gray.500}", _dark: "{colors.gray.400}" } } },
      },
    },
  },
})

export const system = createSystem(defaultConfig, config)
```

Verified: `createSystem(defaultConfig, config)` from node_modules yields
`colors.gray.focusRing = {_light: gray.500, _dark: gray.400}` and leaves every other palette's ring
(for example blue.500) unchanged. Page container width (UP-8) stays a decision, see there.

---

### UP-1 — CONFIRMED — high — do now
- What is true: at 375 px, after the SVGs load, the GitHub card measures x = −22.5, width 420
  (local and production, both themes; TopTracks is x 24, w 327). Correction: `main` does not scroll,
  but the page body `<section overflow="auto">` (`components/pages/Statistics.tsx:7`) does: its
  scrollWidth is 398 against 375, so the right 23 px can be scrolled to inside the section and the
  left 22 px never can. A second cause the auditor missed: `VStack align="left"`
  (`GitHubStats.tsx:16`) is not a valid `align-items` value, so it computes to `normal` (stretch).
  The images therefore stretch, and their intrinsic 467 px width sets the card's min-content width,
  which `maxW="420px"` caps at 420.
- Files: Modify `components/GitHubStats.tsx:15,19-22`, `components/TopTracks.tsx:27`.
- Change:
  - `GitHubStats.tsx:15` `<Card maxW="420px">` → `<Card w="full" maxW="420px">`
  - `GitHubStats.tsx:19` and `:20` (stats.svg, stats-dark.svg): replace `maxW="420px"` with
    `w="full" h="auto" htmlWidth={467} htmlHeight={195}`
  - `GitHubStats.tsx:21` and `:22` (top-langs*.svg): replace `maxW="420px"` with
    `w="full" h="auto" htmlWidth={300} htmlHeight={165}`
  - `TopTracks.tsx:27` `<Card maxW="420px">` → `<Card w="full" maxW="420px">`
  - Leave `Card.tsx` alone: it is shared with `components/admin/AdminCard.tsx` and PhotoPost.

  The `htmlWidth`/`htmlHeight` props (typed in Chakra's `factory.types.d.ts`) become the `<img>`
  `width`/`height` attributes, so the browser reserves `auto 467/195` and `auto 300/165` before
  load. The ratio comes from the attributes, so if the generated SVGs ever change size the real
  ratio wins once loaded (no distortion, unlike a hard-coded CSS `aspect-ratio`). Sizes were read
  from the four live SVGs: all `width="467" height="195"` or `width="300" height="165"`.
- Check: /stats at 375×812, light then dark. Wait for the SVGs, then
  `[...document.querySelectorAll('main section > div > div')].map(c => c.getBoundingClientRect())`:
  both cards x = 24, width = 327. `document.querySelector('main section').scrollWidth === 375`.
  At 768, 1024 and 1440 both cards stay 420 wide, stacked at 768 and 1024 and side by side at 1440.
  I tested these styles live with inline styles: 375 gave 24/327 for both cards and no section
  overflow; 768, 1024 and 1440 gave the same geometry as today.
- Rendered output changes: on phones the GitHub card fits the screen with its padding. Images keep
  their height before load (no jump). Wider screens are unchanged.
- Needs Kevin: no
- Implementer: Sonnet     Effort: S
- Lands with / after: UP-15 (same TopTracks file, can come any time later).

### UP-2 — CONFIRMED — high — do now
- What is true: the drawer (375 px, either theme) has `Drawer.CloseTrigger` (`components/Navbar.tsx:32-34`)
  at (272, 12, 40×40), `position:absolute; z-index:auto`, then `<Sidebar inDrawer/>`
  (`Sidebar.tsx:59-70`, `position="relative"`, opaque `SURFACE_BG`). `elementFromPoint` at the
  button's centre returns the Sidebar's div, and `document.activeElement` on open is the button
  labelled "Close". Setting `z-index:1` on it live made the ✕ visible with its focus ring, and
  `elementFromPoint` then returned the button's svg. The colour-mode toggle (x 200–236, y 24–60)
  does not overlap it.
- Correction to the fix: use `zIndex`, not the reorder. Rendering the Sidebar first would also move
  the dialog's initial focus (Ark focuses the first tabbable) from Close to the "KEVIN WONG" link.
- Files: Modify `components/Navbar.tsx:33`.
- Change: `<CloseButton />` → `<CloseButton zIndex="1" />`
- Check: 375×812, light and dark. Open the menu: a ✕ shows at top right. Run
  `document.elementFromPoint(292, 32).closest('button')?.getAttribute('aria-label') === 'Close'`.
  Tap ✕ and the drawer closes. Open with the keyboard (Tab to "Open Menu", Enter): the ring shows on ✕.
- Rendered output changes: a visible ✕ in the drawer (Navbar only, so below 64em).
- Needs Kevin: no
- Implementer: Sonnet     Effort: S
- Lands with / after: UP-18 (the drawer's name, same file).

### UP-3 — CORRECTED — medium — do now
- What is true: Home links compute `rgb(59,130,246)` (blue.500), 16 px, **weight 400 on the `<a>`**
  (the bold comes from the inner `<b>`, 700). That is 3.68:1 on white, an AA failure. Dark mode is
  5.41:1 on #09090b. The MDX `Link` (`pages/blog/[id].tsx:46`) uses the same token.
  Corrections:
  - The auditor's dark value blue.400 gives 7.83:1, not "about 7.6". This spec uses `fg.info`
    (blue.300 in dark, 12.25:1) instead, because it matches `ProjectPage.tsx:17`.
  - Missed by the auditor: blog body links sit in running text and differ from it by colour alone.
    blue.600 against gray.800 body text is 2.88:1 and blue.300 against gray.200 is 1.28:1, both under
    1.4.1's 3:1, so those links also need an underline.
- Files: Modify `components/pages/Home.tsx:29,35,43,51,57,63`, `pages/blog/[id].tsx:46`.
- Change:
  - Home.tsx, six times: `<Link color="blue.500"` → `<Link color="fg.info"`
  - `[id].tsx:46`: `<ChakraLink color="blue.500" rel="noopener noreferrer" {...props} />` →
    `<ChakraLink color="fg.info" variant="underline" rel="noopener noreferrer" {...props} />`
- Check: / at 1440, light: `getComputedStyle(document.querySelector('main a')).color` is
  `rgb(37, 99, 235)` (5.17:1 on white). Dark: `rgb(163, 207, 255)` (12.25:1). Then /blog/homebridge
  and any post with a `<Link>`: the links are underlined in both themes.
- Rendered output changes: Home links are a darker blue in light mode and a lighter blue in dark
  mode. Blog body links become underlined.
- Needs Kevin: decision. Should Home's six links also be underlined (`variant="underline"`)? They
  sit in short "Role at Org" lines and differ from the bold role text only by colour (blue.600 vs
  gray.800, 2.88:1), so strict 1.4.1 says yes. **Recommend yes.** This spec does not underline them
  until Kevin answers.
- Implementer: Sonnet     Effort: S
- Lands with / after: UP-6 (same link token). Also UP-7 and UP-16 touch `[id].tsx`, on other lines.

### UP-4 — CONFIRMED — medium — do now
- What is true: NowPlaying's muted line (`components/NowPlaying.tsx:132`) and TopTracks' error text
  (`components/TopTracks.tsx:32`) compute `rgb(113,113,122)` (gray.500) on gray.100 = 4.40:1 at 14 px
  (the "Not Playing" text is bold but only 14 px, so it doesn't count as large). Dark mode is
  7.37:1. `fg.muted` is gray.600 / gray.400, so dark mode stays the same colour.
- Files: Modify `components/NowPlaying.tsx:132`, `components/TopTracks.tsx:32`.
- Change:
  - `NowPlaying.tsx:132` `<HStack gap={2} color={{ base: 'gray.500', _dark: 'gray.400' }}>` →
    `<HStack gap={2} color="fg.muted">`
  - `TopTracks.tsx:32` `<Text color={{ base: 'gray.500', _dark: 'gray.400' }}>` → `<Text color="fg.muted">`
  - Leave `SidebarToggle.tsx:19` alone (an icon, 4.40:1 passes the 3:1 for non-text).
- Check: any page at 1440 in light mode. The sidebar "Not Playing" text computes `rgb(82, 82, 91)`,
  7.03:1 on gray.100. /stats locally (no Spotify) shows the "unavailable" text with the same colour.
  Dark mode is unchanged (`rgb(161,161,170)`).
- Rendered output changes: slightly darker grey in light mode only. The playing-track links inside
  this HStack keep their own Link colour (gray.800), as today.
- Needs Kevin: no
- Implementer: Sonnet     Effort: S
- Lands with / after: the NowPlaying group (UP-5 part 2, UP-9, UP-18 part 3). **RM-13 lands after
  them** (it is a no-behaviour refactor of lines 79-157; re-anchor it by text).

### UP-5 — CORRECTED — medium — do now
- What is true: the landmarks on / are only `FOOTER`, `MAIN` and Next's route announcer. The nav
  list is a plain `Stack` (`components/Sidebar.tsx:93`). NowPlaying is `<Container as="footer">`
  (`NowPlaying.tsx:123`). The current link `a[aria-current=page]` computes the same as the others
  (bg transparent, weight 500, gray.800). The `_currentPage` condition exists
  (`preset-base.js`: `currentPage: "&[aria-current=page]"`). Chakra 3.37 ships `SkipNavLink`
  (recipe: visually hidden, and on `:focus-visible` `position:fixed; top 6; insetStart 6`).
  Corrections to the fix:
  - **Don't put `tabIndex={-1}` on `<main>`.** On /projects a click on the desktop background would
    then focus `main` instead of leaving it on `<body>`. The desktop's focus-recovery check
    (`components/desktop/hooks.ts:128`, `focused === document.body`) and AppScreen's Escape
    handling (`AppScreen.tsx:34`) both assume body. An `id` alone is enough: browsers move the
    sequential focus starting point to a fragment target even when it isn't focusable.
  - **The skip link needs `zIndex="skipNav"`** (token 1600). It is fixed but has `z-index:auto`, so
    the later, positioned Sidebar would paint over it, the same cause as UP-2.
  - Highlight colour: the auditor's `whiteAlpha.100` in dark mode is barely visible on #111. Use
    `colorPalette.muted` (gray.200 / gray.800). Ghost hover is `colorPalette.subtle` = gray.100,
    which is invisible on the gray.100 sidebar today, so the active item must not rely on it.
- Files: Modify `components/Sidebar.tsx:93`, `components/NowPlaying.tsx:123`,
  `components/PageShell.tsx:1,19-26`, `components/NavButton.tsx:22-28`.
- Change:
  1. `Sidebar.tsx:93` `<Stack>` → `<Stack as="nav" aria-label="Main">`
  2. `NowPlaying.tsx:123` `<Container as="footer">` → `<Container as="aside" aria-label="Now playing on Spotify">`
  3. `PageShell.tsx:1` add `SkipNavLink` to the Chakra import. Insert as the first child of the outer
     `<Flex …>` (line 19): `<SkipNavLink id="main" zIndex="skipNav">Skip to content</SkipNavLink>`.
     Line 26: add `id="main"` to `<Box as="main" …>` (no tabIndex).
  4. `NavButton.tsx`, in the `<Button …>` props after `px={…}`, add
     `_currentPage={{ bg: "colorPalette.muted", fontWeight: "semibold" }}`
- Check:
  - `read_page` on / at 1440 lists `navigation "Main"`, `complementary "Now playing on Spotify"` and
    `main`, with no `contentinfo`.
  - /stats at 1440 (sidebar) and at 375 (drawer open), light and dark: "Statistics" has a grey
    background and semibold text. Collapse the sidebar: the icon tile is highlighted.
  - Fresh load at 1440, press Tab once: "Skip to content" appears at top left, above the sidebar.
    Enter: the next Tab lands on the first link inside `main`.
  - /projects at 1440: click the desktop background, then confirm `document.activeElement === document.body`
    (unchanged).
- Rendered output changes: an active-item highlight in the sidebar and drawer, and a skip link that
  appears only on keyboard focus. The SSR markup gains `<nav>` and `<aside>` (no hydration risk:
  static elements).
- Needs Kevin: no. Optional follow-up, not in this spec: highlight "Blog" on posts and "Projects" on
  project pages. Today `aria-current` is `pathname === href`, so `/blog/[id]` and
  `/projects/cahillclub` highlight nothing.
- Implementer: Opus (touches the shared shell, and /projects must be checked)     Effort: S
- Lands with / after: the NowPlaying group (UP-4). The NavButton edit lands with UP-18 if that part
  is ever done. Side note for TODO "Headings": Home already has an sr-only `<h1>Kevin Wong</h1>`
  (`components/pages/Home.tsx:9`), so the TODO line about Home is stale. Only 404 lacks an h1.

### UP-6 — CONFIRMED — medium — do now
- What is true (dark mode, re-measured): email `rgb(228,228,231)` weight 600, no underline. The OS
  links are the same colour, weight 700. "MIT PGP keyserver" is `rgb(161,161,170)` = the
  surrounding `fg.muted` text, weight 400, no underline. Light mode is the same pattern (gray.800 /
  gray.600). Cause: Chakra's Link recipe colours links `colorPalette.fg`, and the palette is gray,
  so a link gets body colour. The bare `<a>` inherits.
- Files: Modify `components/pages/Contact.tsx:23,26,34-38`.
- Change:
  - `:23` `<Link fontWeight="semibold" href="mailto:…">` → `<Link color="fg.info" fontWeight="semibold" href="mailto:…">`
  - `:26` `<a href="https://pgp.mit.edu/…" target="_blank" rel="noreferrer">MIT PGP keyserver</a>` →
    `<Link variant="underline" color="fg.info" href="https://pgp.mit.edu/…" target="_blank" rel="noreferrer">MIT PGP keyserver</Link>`
    (same href)
  - `:34-38` each `<Link fontWeight="bold" as="a" …>` → `<Link color="fg.info" fontWeight="bold" …>`
    (drop the redundant `as="a"`: Link already renders `<a>`)
- Check: /contact at 375 and 1440, light and dark. The email and OS links compute `fg.info`
  (light `rgb(37,99,235)`, dark `rgb(163,207,255)`). The keyserver link is underlined and blue.
- Rendered output changes: blue links, and an underlined inline link.
- Needs Kevin: no. The PGP text and URL will change when the key is renewed (TODO), so keep the
  Link wrapper when editing the href.
- Implementer: Sonnet     Effort: S
- Lands with / after: UP-3 (same token) and UP-13 (same file, one commit).

### UP-7 — CONFIRMED — low — defer
- What is true: on /blog/building-my-pfsense-router at 1440 the widest paragraph is 848 px at 16 px.
  The headings are H1 20px, H2 20px "Preface", H2 16px "Why I wanted a new router?" (`size="md"`).
  Heading's default size is `xl` = 1.25 rem. `nas-update-2023.mdx` uses `size="md"` for all six of
  its sections (lines 16, 64, 79, 83, 87, 92), so they are its top level, not sub-sections.
- Files: Modify `pages/blog/[id].tsx:70,72`; optionally `posts/building-my-pfsense-router.mdx:29`,
  `posts/nas-update-2023.mdx:16,64,79,83,87,92`.
- Change (recommended design):
  - `[id].tsx:70` `<VStack align="left" gap={8}>` → `<VStack align="left" gap={8} maxW="70ch">`
    (about 620 px at 16 px, roughly 75 characters a line; the Back button above stays outside)
  - `[id].tsx:72` `<Heading as="h1">` → `<Heading as="h1" size={{ base: "2xl", md: "3xl" }}>` (24 / 30 px)
  - Posts: `building-my-pfsense-router.mdx:29` `<Heading size="md">` → `<Heading as="h3" size="md">`.
    In `nas-update-2023.mdx` drop `size="md"` from the six headings, so they render as h2 at 20 px
    like the other posts.
- Check: the post at 1440 and 375, light and dark. The widest `main p` is ≤ 640 px, the h1 computes
  30 px at ≥ 48em (24 px below), and `read_page` shows h1 → h2 (→ h3 under "Background").
- Rendered output changes: narrower text column, a larger title, and nas-update's section headings
  4 px larger.
- Needs Kevin: decision. Accept the 70ch column and the 30 px title, and the post edits? Recommend
  yes to all three. If UP-8 is accepted, do this inside the PageBody work instead.
- Implementer: Sonnet once decided     Effort: S
- Lands with / after: UP-8 if accepted. RM-14 touches `[id].tsx:81` (date), with no conflict.

### UP-8 — CORRECTED — low — defer
- What is true: the per-page gutters, max widths and title treatments listed are accurate to the
  code (Home/Stats/Snapshots/Bookshelf `p="6"`; Blog `p="4" margin="4"`; Contact `Container p="6"
  maxW="5xl"` inside `maxW={{lg:"4xl"}}`; posts `marginLeft={{lg:4}}` + `p="6"`; 404 `p="6" mt="2"`).
  Correction: the nested `overflow="auto"` sections have auto height inside the scrolling `main`, so
  they never scroll vertically and can't trap the wheel. They only scroll **horizontally** when
  content overflows (that is how UP-1's 23 px became scrollable). Removing them is still right.
  Constraint the auditor missed: `ProjectDetail` is shared with the /projects desktop's Finder
  (`components/desktop/FinderApp.tsx`), so a PageBody may wrap `ProjectPage` only, never
  `ProjectDetail`.
- Files: Create `components/PageBody.tsx`. Modify the 7 page bodies, `pages/404.tsx`,
  `pages/blog/[id].tsx` and `pages/{index,contact}.tsx` (the outer `maxW={{lg:"4xl"}}` boxes).
- Change (recommended design): `PageBody({ title, hideTitle = false, maxW = "4xl", children })` →
  `<Box as="section" px={{ base: "4", md: "6" }} py="6" maxW={maxW}><Heading as="h1" size="2xl" mb="6" srOnly={hideTitle}>{title}</Heading>{children}</Box>`.
  Visible titles everywhere except Home, which keeps its hidden h1. `maxW`: "4xl" (896 px) for text
  pages, `"full"` for /snapshots and /stats (grids). Drop each body's own `p`, `margin` and
  `overflow="auto"`.
- Check: screenshots of /, /stats, /bookshelf, /snapshots, /blog, a post, /contact,
  /projects/cahillclub and a 404 at 375 and 1440, light and dark. The left content edge of every
  page is 16 px (375) or 24 px (≥ 48em) from `main`. `grep -rn 'overflow="auto"' components/pages`
  returns nothing. /projects (desktop) unchanged.
- Rendered output changes: gutters and titles become consistent, and several pages gain a visible h1.
- Needs Kevin: decision. Adopt a shared PageBody with visible titles (except Home), 16/24 px
  gutters and a 4xl measure? Recommend yes, as a separate change after the do-now fixes.
- Implementer: Opus     Effort: M
- Lands with / after: after UP-1, UP-6, UP-11, UP-13 and UP-17 (all edit page bodies). Closes the
  404 half of TODO "Headings".

### UP-9 — CONFIRMED (code only) — medium — do now
- What is true: `MarqueeText` (`components/NowPlaying.tsx:34-75`) sets an inline
  `animation: np-marquee 10s ease-in-out infinite` whenever the text overflows its column. Nothing
  outside `components/desktop` checks reduced motion. Nothing was playing during verification, so
  this is from the code only. WCAG 2.2.2 (Level A) applies: it moves for more than 5 s, starts
  automatically and sits beside other content.
- Files: Modify `components/NowPlaying.tsx:22-27,60-69`.
- Change (CSS only, no new hook, so no SSR difference):
  - In the injected `style.textContent`, after the `@keyframes` block, add:
    ```css
    .np-marquee:hover, .np-marquee:focus-visible { animation-play-state: paused !important; }
    @media (prefers-reduced-motion: reduce) { .np-marquee { animation: none !important; } }
    ```
    (`!important` in the stylesheet overrides the non-important inline `animation`.)
  - On the `<Link as="a" …>` at line 60 add `className="np-marquee"`.
  - Optional: give the container `<div>` a `title` holding the plain text (for the reduced-motion
    case where the text is clipped). This needs a string prop, so leave it out unless it's simple.
- Check: unit test not feasible (no DOM tests for components). By hand, on production or with
  `/api/nowplaying` stubbed to return a long title (≥ 40 chars), at 1440:
  - Emulate `prefers-reduced-motion: reduce`: `getComputedStyle(document.querySelector('.np-marquee')).animationName === 'none'`.
  - Without emulation, hover the title: `animationPlayState === 'paused'`.
- Rendered output changes: no motion for reduced-motion users, and the marquee pauses on hover or
  keyboard focus.
- Needs Kevin: no
- Implementer: Sonnet     Effort: S
- Lands with / after: the NowPlaying group (UP-4), before RM-13.

### UP-10 — CORRECTED — low — do now
- What is true: the dot buttons are `w="2" h="2"` (8 px) with `gap={1}` and no `aria-current`
  (`components/PhotoPost.tsx:168-186`). The image alt is the full caption (`:93`), which is also
  rendered as text (`:201-203`). Correction: WCAG 2.5.8 is **met** through its equivalent-control
  exception, because the Prev/Next `IconButton`s (size sm, 32 px) reach every slide. So the small
  dots are a usability issue, not a failure: severity low. Constraint the auditor missed: Instagram
  allows 20 slides, and 20 × 24 px = 480 px is wider than the card's 280 px content, so 24 px dots
  must be allowed to wrap.
- Files: Modify `components/PhotoPost.tsx:93,168-185`.
- Change:
  - `:93` `const altText = props.description || activeMedia?.publicId || "Snapshot"` →
    `const altText = mediaCount > 1 ? \`Photo ${normalizedIndex + 1} of ${mediaCount}\` : "Photo"`
    (the caption is visible text right below the image). Keep a local `mediaCount` even after DC-13.
  - `:168` `<Flex mt={2} gap={1} justify="center">` → `<Flex mt={1} justify="center" wrap="wrap">`
  - `:173-183` the dot: make the button the 24 px hit area and draw the 8 px dot inside it:
    ```tsx
    <chakra.button
        key={`${props.postId}-${index}`}
        type="button"
        aria-label={`View media ${index + 1}`}
        aria-current={index === normalizedIndex ? "true" : undefined}
        onClick={() => goToPosition(index)}
        boxSize="6"
        display="grid"
        placeItems="center"
        borderRadius="full"
    >
        <chakra.span
            boxSize="2"
            borderRadius="full"
            opacity={isSeen ? 1 : 0.6}
            bg={index === normalizedIndex ? "pink.500" : "gray.400"}
        />
    </chakra.button>
    ```
    (If RM-15 has landed, drop the `opacity` line.)
- Check: /snapshots (production data or a local DB) at 375 and 1440. Every
  `button[aria-label^="View media"]` measures 24×24, and exactly one per card has
  `aria-current="true"`. `read_page` shows image names "Photo 1 of N", with no caption text. Clicking
  a dot still switches slides. The dots look as before (8 px, pink for the current one), with 16 px
  between dot centres instead of 12 px.
- Rendered output changes: dots are spaced slightly wider apart, and posts with more than 11 slides
  wrap their dots onto two rows.
- Needs Kevin: no
- Implementer: Sonnet     Effort: S
- Lands with / after: **after DC-3, DC-13 and RM-15** (RM-15 needs Kevin's yes on dot opacity).
  Those delete the state this block's `isSeen` reads. If RM-15 is rejected, keep `isSeen` as shown.

### UP-11 — CONFIRMED — low — do now
- What is true: the first-load error (`components/pages/Snapshots.tsx:155`) and the load-more error
  (`:191`) are `red.500`, 3.76:1 on white. The first-load branch renders no retry control.
  `useSWRInfinite` (`:86`) returns `mutate`, which is not destructured. SWR already retries on
  error by itself, which is why this is low (error state only).
- Files: Modify `components/pages/Snapshots.tsx:86,155,191`.
- Change:
  - `:86` `const { data, error, isLoading, isValidating, setSize } = useSWRInfinite` → add `mutate`
  - `:155` `content = <Text color="red.500">Could not load snapshots from the database.</Text>` →
    ```tsx
    content = (
        <Flex direction="column" align="start" gap={3}>
            <Text color="red.fg" role="alert">Snapshots couldn&apos;t load.</Text>
            <Button variant="outline" size="sm" onClick={() => void mutate()}>Try again</Button>
        </Flex>
    )
    ```
  - `:191` `<Text color="red.500">` → `<Text color="red.fg">`
- Check: locally (no DB), /snapshots at 375 and 1440, light and dark. The text computes
  `rgb(153,25,25)` (8.37:1) or `rgb(252,165,165)` in dark (10.48:1). Pressing "Try again" sends a new
  `GET /api/snapshots?limit=…` (network list).
- Rendered output changes: error state only.
- Needs Kevin: no (the copy is the recommendation; Kevin can reword).
- Implementer: Sonnet     Effort: S
- Lands with / after: DC-3 edits Snapshots.tsx:172, with no conflict.

### UP-12 — CORRECTED — medium — do now
- What is true: Chakra 3.37's `gray.focusRing` is gray.400 in **both** modes
  (`semantic-tokens/colors.js:111-113`). In light mode that is 2.33:1 on gray.100 and 2.56:1 on
  white, a 1.4.11 failure. Correction: dark mode passes (7.37:1 on #111, 7.76:1 on #09090b), so only
  light mode needs to change. The auditor's alternative, `colorPalette="blue"` on the nav, would
  recolour the nav text (ghost `color: colorPalette.fg`), so don't use it.
- Files: Create `components/theme.ts` (exact content in *Shared values*). Modify
  `components/ui/provider.tsx:3,11`.
- Change:
  - `provider.tsx:3` `import { ChakraProvider, defaultSystem } from "@chakra-ui/react"` →
    `import { ChakraProvider } from "@chakra-ui/react"` plus `import { system } from "../theme"`
  - `provider.tsx:11` `<ChakraProvider value={defaultSystem}>` → `<ChakraProvider value={system}>`
  - `provider.tsx` is a generated snippet, but it already deviates (`defaultTheme="light"`), and
    this is a one-line swap. Keeping the config in `components/theme.ts` gives TODO "Trim Chakra's
    theme" a home later.
- Check: at 1440, light mode, Tab through the sidebar and to a Home link. Each focused element
  computes `outline-color: rgb(113, 113, 122)` (4.40:1 on gray.100, 4.83:1 on white). Dark mode
  computes `rgb(161,161,170)` as before. Spot-check /admin-free pages that use other palettes
  (Contact's blue buttons keep a blue.500 ring). `npx tsc --noEmit` stays clean.
- Rendered output changes: a darker keyboard focus ring in light mode, on every page including the
  /projects desktop's Chakra controls.
- Needs Kevin: no
- Implementer: Sonnet     Effort: S
- Lands with / after: UP-14 if accepted (same provider file).

### UP-13 — CORRECTED — low — do now
- What is true: the GitHub button is solid `colorPalette="green"`: white on green.600 = 3.30:1 in
  both modes (Chakra's `green.solid` is green.600 in both). The other buttons pass (blue 5.17, pink
  4.60, red 4.83, gray 17.72). Corrections: white on green.700 is **6.79:1**, not 5.0. Overriding
  `bg` would not hold on hover, because the solid recipe's `_hover: { bg: "colorPalette.solid/90" }`
  sets green.600 again. Change the palette instead.
- Files: Modify `components/pages/Contact.tsx:13,18,27,29`.
- Change:
  - `:18` `colorPalette="green"` → `colorPalette="gray"` (light: white on gray.900, 17.72:1; dark:
    #09090b on white, 19.90:1)
  - Alignment (taste): `:13` `<Wrap justify='center'>` → `<Wrap>`. `:27` `<Center>` and `:29`
    `</Center>` → remove, leaving the keyserver Button as a direct VStack child, with `alignSelf="start"`
    on the Button so it doesn't stretch. Then drop `Center` from the import at `:1`.
- Check: /contact at 375 and 1440, light and dark. The GitHub label contrast is ≥ 4.5:1. If the
  alignment is accepted, the buttons' left edge equals the h1's left edge.
- Rendered output changes: the GitHub button turns black (white in dark mode), like X. The buttons
  are left-aligned.
- Needs Kevin: decision. (a) GitHub in gray (recommended, GitHub's brand is black) or keep green with
  a custom darker solid. (b) Left-align the buttons and the keyserver CTA (recommended)?
- Implementer: Sonnet     Effort: S
- Lands with / after: UP-6 (same file, one commit).

### UP-14 — CONFIRMED — low — defer
- What is true: `components/ui/provider.tsx:12` sets `defaultTheme="light"`, so a dark-OS first visit
  renders `<html class="light">`. next-themes defaults `enableSystem` to true and injects its
  pre-paint script, so `"system"` cannot flash or mismatch. Every colour here already has a `_dark`
  value.
- Files: Modify `components/ui/provider.tsx:12`.
- Change: `<ColorModeProvider defaultTheme="light" {...props} />` → `<ColorModeProvider defaultTheme="system" {...props} />`
- Check: clear `localStorage.theme`, emulate dark, load / at 1440: `<html class="dark">` from first
  paint. Emulate light and reload: `light`. The toggle still switches and stores an explicit choice.
- Rendered output changes: first-time visitors on dark systems get dark mode.
- Needs Kevin: decision. Follow the OS colour scheme for first-time visitors? Recommend yes.
- Implementer: Sonnet     Effort: S
- Lands with / after: UP-12 (same file).

### UP-15 — CORRECTED — low — defer
- What is true: TopTracks renders only its intro until data arrives, then grows to about 1,418 px
  tall at 375 (production: 10 rows). The GitHub images grow from 0. The SVG half is fixed by UP-1's
  `htmlWidth`/`htmlHeight`. Refuted: "the icon would sit on its own line". Chakra's Link is
  `display:inline-flex`, and on production the `<p>` and the svg are on one row (p at y 199, svg at
  y 202). Keying the rows by `index` is harmless for a list that is replaced wholesale.
- Files: Modify `components/TopTracks.tsx:31-35,43`.
- Change (optional polish): import `Skeleton`. While `!data && !error`, render
  `Array.from({ length: 5 }, (_, i) => <Skeleton key={i} h="96px" />)` inside the VStack. Key the
  rows by `item.songUrl` instead of `index`.
- Check: /stats with DevTools "Slow 4G" at 375 and 1440: grey placeholders show, then rows replace
  them.
- Rendered output changes: loading state only.
- Needs Kevin: no
- Implementer: Sonnet     Effort: S
- Lands with / after: after UP-1 and UP-4 (same file).

### UP-16 — CONFIRMED — low — do now
- What is true: the Back link's HTML is
  `<a …><img … alt="Backhand Index Pointing Left">Back</a>`, so it is named "Backhand Index Pointing
  Left Back". `Emoji` (`components/Emoji.tsx:9`) passes `alt={props.label}`, and its only caller is
  `pages/blog/[id].tsx:66`. On /blog each card has an image link and a title link to the same post
  (`components/pages/Blog.tsx:21-32,42-53`). The avatar alt duplicates the author name next to it.
- Files: Modify `components/Emoji.tsx:9`, `pages/blog/[id].tsx:66,74-79`, `components/pages/Blog.tsx:22`.
- Change:
  - `Emoji.tsx:9` `alt={props.label}` → `alt={props.label ?? ""}`
  - `[id].tsx:66` `<Emoji symbol="backhand-index-pointing-left" label="Backhand Index Pointing Left" />` →
    `<Emoji symbol="backhand-index-pointing-left" />`
  - `[id].tsx:74-79` replace the `<AvatarGroup>…</AvatarGroup>` wrapper with its `<Avatar.Root …>`
    child, and change `alt={meta.author}` → `alt=""`. Remove `AvatarGroup` from the import (`:18`).
  - `Blog.tsx:22` `<NextLink href={`/blog/${post.slug}`}>` (the image link) →
    `<NextLink href={`/blog/${post.slug}`} tabIndex={-1} aria-hidden="true">`
- Check: `read_page` on /blog/homebridge shows `link "Back"`. On /blog, Tab moves once per post
  (4 posts = 4 stops in main). The cover is still clickable with the mouse.
- Rendered output changes: none visible.
- Needs Kevin: no
- Implementer: Sonnet     Effort: S
- Lands with / after: UP-3 and UP-7 (same `[id].tsx`, other lines).

### UP-17 — CORRECTED — low — do now
- What is true: `pages/404.tsx:23` renders `<Meta>` without `noindex`. Correction: the
  server-rendered HTML (what crawlers get, and production's statically built 404) has
  `canonical = https://www.kevinwong.co/404`. Only after hydration does it become the bad URL. Both
  are wrong, but a 404 status isn't indexed anyway, so this is low. The body has fake "•" bullets
  and no way back.
- Files: Modify `pages/404.tsx:1,8-15,23`, and the doc comment at `components/Meta.tsx:8-12`.
- Change:
  - `:23` `<Meta title="404: ERROR NOT FOUND • Kevin Wong" />` → `<Meta title="Page not found • Kevin Wong" noindex />`
  - `:11-14` replace the inner `VStack` of `• …` Texts with
    `<List.Root ps="5"><List.Item>There is an error in the URL entered into your web browser. Please check the URL and try again.</List.Item><List.Item>The page you are looking for has been moved or deleted.</List.Item></List.Root>`
  - After it, add `<Button asChild variant="outline" size="sm" alignSelf="start"><NextLink href="/">Go home</NextLink></Button>`
    (import `Button` and `List` from Chakra, and `NextLink` from `next/link`).
  - `Meta.tsx:9` comment: "for private pages (the admin panel)" → "for pages that must not be
    indexed (the admin panel, the 404 page)".
- Check: `curl -s http://localhost:3000/nope | grep -c 'rel="canonical"'` → 0, and
  `grep -c 'name="robots"'` → 1. In the browser at 375 and 1440, "Go home" navigates to /.
- Rendered output changes: 404 page title, real bullets and a Go home button.
- Needs Kevin: no
- Implementer: Sonnet     Effort: S
- Lands with / after: UP-8 (the 404's h1 is part of TODO "Headings"; add `as="h1"` to `:9` here if
  UP-8 is deferred, which costs nothing: `<Heading>` → `<Heading as="h1">`).

### UP-18 — CORRECTED — low — do now (parts 2 and 3)
- What is true:
  1. `<a type="button">` comes from Chakra's Button, which spreads `type: "button"` before `...rest`
     (`node_modules/@chakra-ui/react/dist/esm/components/button/button.js`). Correction: SSR has
     **7**, not 14, because the drawer's Sidebar is portalled and mounted only when open. The same
     pattern is on every `Button asChild` link (Contact ×7, the blog Back link, ProjectPage, admin).
     `type` on `<a>` is only a MIME hint with no accessibility effect, so this part is **dropped**.
  2. The drawer dialog has no `aria-label` and no `aria-labelledby` (re-measured: both null).
  3. The NowPlaying track `bg="gray.200"` (`components/NowPlaying.tsx:150`) is a raw token, so it is
     #e4e4e7 in dark mode too (from the code).
- Files: Modify `components/Navbar.tsx:31`, `components/NowPlaying.tsx:150`.
- Change:
  - `Navbar.tsx:31` `<Drawer.Content>` → `<Drawer.Content aria-label="Site menu">` (an aria-label adds
    no extra heading to the outline, unlike a `Drawer.Title`)
  - `NowPlaying.tsx:150` `bg="gray.200"` → `bg="bg.emphasized"` (gray.200 / gray.800)
- Check: at 375, open the drawer: `read_page` shows `dialog "Site menu"`. With a track playing (or
  `/api/nowplaying` stubbed) in dark mode, the progress track is dark grey under a green fill.
- Rendered output changes: the dark-mode progress track only.
- Needs Kevin: no
- Implementer: Sonnet     Effort: S
- Lands with / after: UP-2 (Navbar) and the NowPlaying group (UP-4).

## Landing order and groups

1. **Shell and stats:** UP-1, UP-2 + UP-18 (Navbar part), UP-5, UP-12. UP-5 needs an Opus
   implementer and the /projects check.
2. **NowPlaying group** (one task, `components/NowPlaying.tsx`): UP-4, UP-5 (part 2), UP-9 and UP-18
   (part 3). **Then RM-13** (refactor, no behaviour change, re-anchored by text).
3. **Links and colour:** UP-3, UP-6 + UP-13 (Contact, one commit), UP-11, UP-16, UP-17.
4. **PhotoPost:** DC-3, DC-13 and RM-15 (if Kevin accepts full-opacity dots) first, **then UP-10**.
   DC-3 also edits `Snapshots.tsx:172`, which doesn't conflict with UP-11.
5. **After Kevin decides:** UP-7, UP-8 (Opus, after everything above), UP-14 (with or after UP-12),
   UP-15.

`npm test`, `npm run lint` and `npx tsc --noEmit` after each group. None of these files has unit
tests (AGENTS.md: PhotoPost, components/desktop and the shell are untested), so every group needs
the browser check at 375, 768, 1024 and 1440, light and dark, plus /projects after groups 1 and 2.

## Refuted or dropped
- UP-15 sub-claim "the TopTracks external-link icon would sit on its own line": refuted. The Link is
  inline-flex, and on production the icon sits beside the title.
- UP-18 part 1 (`<a type="button">`): dropped. It has no accessibility or rendering effect, it occurs
  on every `Button asChild` link site-wide (not 7×2), and fixing it means `type={undefined}`
  everywhere for no visible gain.
- UP-8 sub-claim "nested `overflow:auto` can trap wheel and keyboard scrolling": refuted. The inner
  sections have auto height and never scroll vertically. (They are still worth removing.)
- UP-5 sub-fix `tabIndex={-1}` on `<main>`: dropped, because of the /projects desktop's
  `document.body` focus checks.
