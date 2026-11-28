# UI audit: public site (excluding /projects desktop and admin), 2026-11-27

**Summary**
1. Two real layout bugs. On phones the GitHub Statistics card is wider than the screen and its left edge is cut off (UP-1). The mobile drawer's Close button is hidden under the sidebar, can't be tapped, and gets focus when the drawer opens (UP-2).
2. Contrast: the home-page links fail AA (3.68:1). So do the light-mode muted text (4.40:1), the /snapshots error text (3.76:1), the GitHub button on /contact (3.30:1) and the focus ring (about 2.4:1).
3. Navigation semantics: there is no `<nav>` landmark, no skip link and no visible current-page state. NowPlaying's `<footer>` becomes the page's `contentinfo`.
4. Readability: blog posts run to about 110–120 characters a line at 1440px, and the post `<h1>` is the same size as its `<h2>`s. Links on /contact look like plain text.
5. Page bodies use 5 different gutters, 6 different max widths and 3 different title treatments. A shared page-body component would fix this and remove the duplicated code.

**How I looked.** I read every in-scope file, then used the in-app browser in my own tab (tab-1) against the dev server at http://localhost:3000. I checked 375×812, 768×1024, 1024×768 (exactly 64em) and 1440×900, in light and dark mode. I measured contrast and layout with computed styles. I also loaded a few public production pages (https://www.kevinwong.co/snapshots) for the happy path. Locally, Spotify, Top Tracks, snapshots and the bookshelf all fail or are unconfigured, so the local runs exercised the **error states**. Each finding says when it is about an error state.

**Environment caveat (not a site bug).** The Browser pane was hidden, so `requestAnimationFrame` was paused and pages did not hydrate until I took a screenshot. Before that, /bookshelf and /snapshots looked stuck on "Loading…". Once frames ran, they rendered correctly. Ignore any "stuck loading" you see in a hidden pane. The dev server also shows Next's "Upgrade Next.js 16.4.2" insight overlay. node_modules still holds 16.4.2 although package.json says 16.4.6, so the running server has not picked up the upgrade. That belongs to another auditor.

Already tracked, so not repeated here: TODO "Headings" (404 and Home have no visible `<h1>`, and the site title is an `<h2>`), the per-page meta descriptions, the PGP key and keyserver, the Top Tracks `offset=5`, the oversized `me.jpg`, `album.png` and emoji images, and the 2026-11-05 audit items L26, L27, L29 and L38.

---

### UP-1. GitHub Statistics card overflows the screen on phones, and its left edge is clipped
- Severity: high     Kind: bug
- Where: `components/GitHubStats.tsx:15-22` (`<Card maxW="420px">`, images `maxW="420px"`), `components/pages/Statistics.tsx:9` (`justify={{ base: "center", ... }}`). URL /stats at 375px, both themes.
- Evidence: at 375px, after the lazy SVGs load, the card measures `x=-22, width=420` (the TopTracks card is `x=24, width=327`). The images are 372px wide. The card is a flex item with `min-width:auto`, and the SVGs' intrinsic width (467px) pushes it to its 420px cap. `justify="center"` then centres it, so it overflows on both sides. `main` reports `scrollWidth 375 / clientWidth 375`, so the left 22px can't be reached by scrolling. In the screenshot the "GitHub Statistics" heading starts at the screen edge, and the card's padding is gone on the left. Before the images load the card fits, so it jumps sideways when they arrive.
- Why it matters: on every phone the card hangs off both edges of the screen, and the start of its heading and text is cut off.
- Fix: in `GitHubStats.tsx`, give the card `w="full"` (keep `maxW="420px"`) and give the four `<Image>`s `w="full"` instead of `maxW="420px"`. Give `TopTracks`'s `<Card>` the same `w="full"` so both cards behave alike. This also gives the images a definite width, so add `height="auto"` and an `aspectRatio` taken from each SVG's `viewBox` (stats.svg is 467px wide natively and top-langs.svg 300px; read the heights from the files) to reserve space and stop the jump. Rendered output changes on purpose: the card fits the screen.
- Verify: /stats at 375×812 in light and dark mode. Wait for the SVGs, then run `document.querySelectorAll('main section > div > div')[1].getBoundingClientRect()` and check that `x ≥ 24` and `width ≤ 327`. Check 768, 1024 and 1440 still show the two cards side by side or stacked as before.
- Effort: S     Confidence: high

### UP-2. The mobile drawer's Close button is invisible and can't be tapped, but takes focus when the drawer opens
- Severity: high     Kind: bug / a11y
- Where: `components/Navbar.tsx:32-35` (`<Drawer.CloseTrigger>` before `<Sidebar inDrawer />`), `components/Sidebar.tsx:59-70` (`position="relative"`, `bg={SURFACE_BG}`). Any page below 64em, both themes.
- Evidence: with the drawer open at 375px, the Close button sits at (272, 12, 40×40) with `position:absolute; z-index:auto`. `document.elementFromPoint(292, 32)` returns the Sidebar's `DIV`, not the button. The screenshot shows no ✕ at all. `document.activeElement` after opening is `<button aria-label="Close">`. The Sidebar is a later positioned sibling with an opaque background, so it paints over the button.
- Why it matters: touch users have no visible close control (only the backdrop and swiping). Keyboard and screen-reader users start on a control they can't see, which fails WCAG 2.4.7 and 2.4.11.
- Fix: in `Navbar.tsx`, render `<Sidebar inDrawer />` first and `<Drawer.CloseTrigger>` after it, or give the CloseTrigger `zIndex="1"`. Also check it doesn't overlap the colour-mode button: the toggle is at x 200–236 and Close at 272–312 in a 320px drawer, so it fits. Rendered output changes on purpose: a visible ✕.
- Verify: at 375×812, open the menu and check that the ✕ shows at the top right. `elementFromPoint` at its centre must return the button or its svg. Tap it and the drawer closes. Open with the keyboard (Tab to the menu button, Enter) and the focus ring is visible on ✕. Repeat in dark mode.
- Effort: S     Confidence: high

### UP-3. The home-page links fail text contrast in light mode (3.68:1)
- Severity: medium     Kind: a11y
- Where: `components/pages/Home.tsx:29,35,43,51,57,63` (`<Link color="blue.500">`). The same token is in the MDX `Link` override, `pages/blog/[id].tsx:46`. URL / at any width, light mode.
- Evidence: computed `rgb(59,130,246)` on white, 16px, weight 700. That is **3.68:1**, and AA needs 4.5:1 (bold text counts as large only from 18.66px). In dark mode it is 5.41:1, which passes.
- Why it matters: the six employer and school names are the main content of the home page and are hard to read for low-vision visitors. The blog body links are affected the same way.
- Fix: use one colour that passes in both modes, e.g. `color={{ base: "blue.600", _dark: "blue.400" }}` (blue.600 on white is 5.17:1). Better, define it once as a semantic token or a shared `const LINK_COLOR`, and use it in Home.tsx, the MDX `Link` and Contact (see UP-6). Rendered output changes on purpose: slightly darker links in light mode.
- Verify: / in light mode. Compute the contrast of `main a` (it should be at least 4.5). Check dark mode still reads well (blue.400 on #09090b is about 7.6:1).
- Effort: S     Confidence: high

### UP-4. The light-mode muted grey fails AA on the grey sidebar and cards (4.40:1)
- Severity: medium     Kind: a11y
- Where: `components/NowPlaying.tsx:132` (`color={{ base: 'gray.500', _dark: 'gray.400' }}`: artist, album and "Not Playing"), `components/TopTracks.tsx:32` (the "Top tracks are unavailable right now." error state), `components/SidebarToggle.tsx:19` (icon, which passes the 3:1 icon minimum). All on `SURFACE_BG` gray.100.
- Evidence: `rgb(113,113,122)` on `rgb(244,244,245)` at 14px is **4.40:1**. Dark mode is 7.37:1 and passes.
- Why it matters: the "Not Playing" / song text on every page, and the Top Tracks error message, fall just below AA.
- Fix: in light mode, change `gray.500` to `gray.600` (#52525b on gray.100 is about 7.0:1), or use Chakra's `fg.muted` token, which already adapts to the mode. Change `NowPlaying.tsx:132` and `TopTracks.tsx:32` to `color="fg.muted"`, and leave the toggle as it is. Rendered output changes slightly (darker grey).
- Verify: any page at 1440, light mode. The sidebar "Not Playing" text should compute to at least 4.5:1. Also /stats with no Spotify env (error state): the "unavailable" text should be at least 4.5:1.
- Effort: S     Confidence: high

### UP-5. There is no `<nav>` landmark, no skip link and no visible current-page state, and the NowPlaying `<footer>` becomes the page's contentinfo
- Severity: medium     Kind: a11y
- Where: `components/Sidebar.tsx:93-97` (the nav list is a plain `<Stack>`), `components/PageShell.tsx:19-29` (no skip link), `components/NavButton.tsx:22-32` (`aria-current` is set but has no styling), `components/NowPlaying.tsx:123` (`<Container as="footer">`). Every page, all widths.
- Evidence: the landmarks on / are only `FOOTER` and `MAIN`, with no `nav`. The `<footer>` is not inside an article or section, so it is exposed as `contentinfo` and holds only the Spotify widget. The current link `a[aria-current=page]` and a normal link both compute to `background: transparent`, `font-weight: 500`, `color: rgb(39,39,42)`, so nothing marks the current page. From the top of the page, a keyboard user tabs through the title, the colour toggle, the collapse button and 7 links before reaching the content.
- Why it matters: screen-reader users can't jump to the navigation, and NowPlaying is announced as the site footer. Sighted users can't tell which page they're on from the sidebar (the home link's label, "I am", doesn't help either).
- Fix:
  1. In `Sidebar.tsx`, render the nav list as `<Stack as="nav" aria-label="Main">`.
  2. In `NowPlaying.tsx:123`, change `as="footer"` to `as="section" aria-label="Spotify now playing"` (or `as="aside"`).
  3. In `PageShell.tsx`, add a visually hidden "Skip to content" link as its first child (`<Link href="#main" srOnly _focus={{ srOnly: false, ... }}>`) and give `<Box as="main" id="main" tabIndex={-1}>`.
  4. In `NavButton.tsx`, style the active state: `_currentPage={{ bg: { base: "gray.200", _dark: "whiteAlpha.100" }, fontWeight: "semibold" }}`. Chakra v3 has the `_currentPage` condition for `[aria-current=page]`.

  Rendered output changes on purpose: an active-item highlight and a skip link that shows on focus.
- Verify: `read_page` on / lists `navigation "Main"`, `main` and no `contentinfo`. On /stats, the Statistics item is highlighted in light and dark mode, both in the sidebar at 1440 and in the drawer at 375. Pressing Tab once from a fresh load shows "Skip to content", and Enter moves focus into `main`.
- Effort: S     Confidence: high

### UP-6. Links on /contact look like plain text (the PGP link can't be seen at all)
- Severity: medium     Kind: a11y / design
- Where: `components/pages/Contact.tsx:23` (email), `:26` (bare `<a>` "MIT PGP keyserver" inside `color="fg.muted"` text), `:34-38` (the Windows, macOS, Linux, iOS and Android links). URL /contact, all widths, both themes.
- Evidence: computed styles show "MIT PGP keyserver" as `rgb(82,82,91)` with `text-decoration: none` and weight 400, exactly like the paragraph around it. The email link is `rgb(39,39,42)` with no underline, the same colour as body text. The OS links are body-coloured bold text. Chakra's preflight resets `a { color: inherit; text-decoration: inherit }`. The MDX map works around this for posts (comment at `pages/blog/[id].tsx:44-45`), but Contact doesn't.
- Why it matters: visitors can't see that the email address or the OS guides are clickable, and the inline keyserver link is invisible. This fails WCAG 1.4.1 (use of colour). The PGP content itself is tracked in TODO, but this styling problem stays after the key is renewed.
- Fix: use the shared link colour from UP-3 on these `Link`s, plus `textDecoration="underline"` for inline links in running text. Replace the bare `<a>` on line 26 with `<Link ...>`. Rendered output changes on purpose.
- Verify: /contact in light and dark mode. Every `main a` that isn't a button must differ from its surrounding text in colour (at least 3:1 against the text) or be underlined.
- Effort: S     Confidence: high

### UP-7. Blog posts are hard to read: lines of about 115 characters, and the title is the same size as the section headings
- Severity: medium     Kind: design
- Where: `pages/blog/[id].tsx:57-85` (`maxW="4xl"` outer box, `p="6"` inner section), `:72` (`<Heading as="h1">` with the default size). The posts use `<Heading>` (h2, 20px) and `<Heading size="md">` (h2, 16px). URL /blog/building-my-pfsense-router at 1440.
- Evidence: the widest paragraph is 848px at 16px/24px, about 110–120 characters per line (the comfortable range is 60–80). The headings compute to H1 20px/600 "Building my pfsense router", H2 20px/600 "Preface", H2 20px/600 "Background", and H2 16px/600 "Why I wanted a new router?". The page title doesn't stand out from its own sections. The "md" sub-heading is an `<h2>` that looks like an `<h3>`.
- Why it matters: long-form reading is the main use of a blog post, and very long lines with a flat heading scale make the posts tiring to read and scan.
- Fix:
  1. Set the text column to `maxW="70ch"` (about 650px) on the inner `<Box>` that holds `MDXRemote`. Keep `4xl` for the header and images if you want them wider.
  2. Make the post title `<Heading as="h1" size={{ base: "2xl", md: "3xl" }}>`.
  3. In the MDX component map, map `Heading` to a wrapper that defaults to `as="h2" size="xl"`. In the two posts that use `<Heading size="md">` (`building-my-pfsense-router.mdx:29`, `nas-update-2023.mdx:16,64`), add `as="h3"`. Note that in nas-update-2023.mdx those are the post's *top-level* sections, so keep them as `h2` with a larger size instead.

  Rendered output changes on purpose.
- Verify: /blog/building-my-pfsense-router at 1440 and 375, light and dark mode. Paragraph width ≤ about 700px, h1 ≥ 30px, and h2 visibly smaller than h1. `read_page` shows a logical h1 → h2 → h3 outline.
- Effort: S     Confidence: high

### UP-8. Every page body has its own gutter, max width and title style
- Severity: medium     Kind: design / complexity
- Where (each page body sets its own):
  - `components/pages/Home.tsx:8`: `p="6"`, plus `pages/index.tsx:11` `maxW={{lg:"4xl"}}`, srOnly h1
  - `Statistics.tsx:7`: `p="6"`, srOnly h1
  - `Snapshots.tsx:208`: `p="6"`, inner `maxW="1640px"`, srOnly h1
  - `Bookshelf.tsx:100,103`: `p="6"`, visible h1 `size="2xl"`
  - `Contact.tsx:9,12`: `<Container p="6" maxW="5xl">` inside `pages/contact.tsx:11` `maxW={{lg:"4xl"}}`, so 5xl never applies. Visible h1 at the default size (20px)
  - `Blog.tsx:13`: `p="4" margin="4"` (32px gutter), srOnly h1
  - `pages/blog/[id].tsx:57-63`: two nested `section`s, `marginLeft={{lg:4}}` + `p="6"`
  - `ProjectPage.tsx:16` + `ProjectDetail.tsx:46`: `px 2/3`, then `p 5/6`, `maxW="3xl"`, h1 24px
  - `pages/404.tsx:7`: `p="6" marginTop="2"`, h2
- Evidence: switching between pages at 1440, the content edge moves (24px, 32px, 40px), and the title is sometimes visible, sometimes hidden, sometimes 20px and sometimes 30px. Nearly every body also has `overflow="auto"` inside `main`, which already scrolls, so there are nested scroll containers.
- Why it matters: the site feels assembled rather than designed. Each new page copies a different variant, and nested `overflow:auto` boxes can trap wheel and keyboard scrolling.
- Fix: add one `components/PageBody.tsx`, e.g. `({ title, hideTitle, maxW = "4xl", children }) => <Box as="section" px={{base:4, md:6}} py="6" maxW={maxW}><Heading as="h1" size="2xl" srOnly={hideTitle} mb="6">{title}</Heading>{children}</Box>`. Use it in all page bodies and drop the per-page `p`/`margin`/`overflow="auto"`. Whether each title is visible is Kevin's call; a visible h1 on every page except Home is the obvious default. This also closes the "404 has no h1" half of TODO "Headings". Rendered output changes on purpose: gutters and titles become consistent.
- Verify: take screenshots of /, /stats, /bookshelf, /snapshots, /blog, a post, /contact, /projects/cahillclub and a 404 at 375 and 1440, light and dark. The left content edge and h1 style should be identical. `grep -n 'overflow="auto"' components/pages` should be empty.
- Effort: M     Confidence: high

### UP-9. NowPlaying's marquee scrolls forever and ignores reduced motion
- Severity: medium     Kind: a11y
- Where: `components/NowPlaying.tsx:16-30` (the injected `@keyframes np-marquee`), `:68` (`animation: "np-marquee 10s ease-in-out infinite"`), `components/Sidebar.tsx:67` (`transition="all 0.2s ease-in-out"`). Outside `components/desktop/`, nothing in the repo checks `prefers-reduced-motion`.
- Evidence: from the code. I couldn't see it running because nothing was playing locally or on production during the audit. Any title, artist or album wider than the roughly 170px column scrolls back and forth every 10s indefinitely, on every page, with no pause control.
- Why it matters: WCAG 2.2.2 requires that moving content lasting more than 5s can be paused. Visitors with vestibular disorders who set "reduce motion" still get permanent motion in their peripheral vision.
- Fix: in `MarqueeText`, skip the animation when `useMediaQuery('(prefers-reduced-motion: reduce)')` (from `components/hooks.ts`) is true, and show the text truncated with `textOverflow="ellipsis"` and the full text in `title`. Also pause it on hover and focus (`animationPlayState: paused` via `_hover`/`_focusWithin`). Moving the keyframes into a Chakra `keyframes` token in the system (or `globalCss`) would remove the DOM-injection code (`ensureMarqueeStyle`). Rendered output changes for reduced-motion users only.
- Verify: on production while a long-titled track plays, or locally by stubbing `/api/nowplaying` (e.g. temporarily make the fetch return a long title in devtools). Emulate `prefers-reduced-motion: reduce` and check `getComputedStyle(footerLink).animationName === "none"`.
- Effort: S     Confidence: medium (code only)

### UP-10. Snapshots carousel dots are 8×8px, show the current slide only by colour, and the alt text repeats the caption
- Severity: medium     Kind: a11y
- Where: `components/PhotoPost.tsx:168-186` (dots `w="2" h="2"`, `gap={1}`, active = `pink.500` vs `gray.400`), `:93` (`altText = props.description || …`), `:201-203` (the caption is rendered again). Observed on https://www.kevinwong.co/snapshots at 1440.
- Evidence: the dot buttons measure 8×8px with 4px spacing. `outerHTML` is `<button type="button" aria-label="View media 1" class="…"></button>`, with no `aria-current` or `aria-pressed`. The first image's alt is the full caption including `\n\n` line breaks ("two nights of indulgence\n\nfall ball and cigars…"), and the same caption follows as text. Card images have no width or height attributes (`w=null h=null`); the `AspectRatio` box reserves the space, so that part is fine.
- Why it matters: the dots are far below the 24×24px target size (WCAG 2.5.8) and nearly impossible to hit on a phone. Screen readers can't tell which slide is shown, and they read every caption twice, once per slide.
- Fix: keep the 8px visual dot but make the button 24×24 with the dot drawn inside it (`chakra.button boxSize="6" display="grid" placeItems="center"` containing a `Box boxSize="2" rounded="full"`). Add `aria-current={index === normalizedIndex ? "true" : undefined}`. Set the image alt to `` `Photo ${normalizedIndex + 1} of ${mediaCount}` `` (or `""` with the card labelled by its caption), since the caption is already visible text. Rendered output: the visual is unchanged, the hit area is bigger.
- Verify: /snapshots (production data, or a local DB) at 375. Each dot button's `getBoundingClientRect()` is ≥ 24×24, the active one has `aria-current="true"`, and `read_page` no longer shows the caption as image alt.
- Effort: S     Confidence: high

### UP-11. The /snapshots error and empty states: low contrast, no retry when nothing has loaded, and the wording says "database"
- Severity: medium     Kind: design / a11y (error state)
- Where: `components/pages/Snapshots.tsx:146-158` (first-load error: `<Text color="red.500">Could not load snapshots from the database.</Text>`), `:191` (the load-more error, same colour).
- Evidence: locally (no DB), /snapshots shows the red line at **3.76:1** on white (`rgb(239,68,68)`). It has no `role="alert"` and no retry button, because the retry button only renders when `hasMore` and posts exist. On production, the first `GET /api/snapshots?limit=9` in my session returned **500** and SWR's automatic retry then returned 200. From the code, a visitor in that gap sees the red "database" message for one retry interval (SWR's ~5s backoff) before the grid appears. I didn't capture that frame (hidden pane). The production 500 itself is a server-side matter for the API/DB auditor.
- Why it matters: on a transient failure the visitor gets an alarming, low-contrast message that mentions internals and offers nothing to do but reload.
- Fix: show the first-load error as `<Text color={{ base: "red.600", _dark: "red.300" }} role="alert">Snapshots couldn't load.</Text>` plus a `<Button size="sm" variant="outline" onClick={() => mutate()}>Try again</Button>`, taking `mutate` from `useSWRInfinite`. Use the same colour on line 191. red.600 on white is 4.83:1. Rendered output changes for the error state only.
- Verify: locally without a DB, /snapshots at 375 and 1440, light and dark. The text should be at least 4.5:1, and the button should send a new `/api/snapshots` request (check the network list).
- Effort: S     Confidence: high (contrast, missing retry) / medium (the production transient)

### UP-12. The focus ring is too faint on the sidebar and on white (about 2.4:1)
- Severity: medium     Kind: a11y
- Where: Chakra's default `focusRing` for `colorPalette="gray"` ghost buttons and links: every `NavButton`, the `ColorModeButton`, and `main a` links (including Home and Contact). `components/ui/provider.tsx:11` uses `defaultSystem` unchanged.
- Evidence: with `el.focus({focusVisible:true})`, nav links, the colour toggle and the home links compute to `outline: solid 2px rgb(161,161,170)` (gray.400). Against gray.100 that is **2.35:1**, and against white 2.59:1. WCAG 1.4.11 needs 3:1 for a focus indicator. `SidebarToggle`, a `Flex as="button"`, falls back to the browser's own ring, which is fine.
- Why it matters: keyboard users struggle to see where they are in the sidebar.
- Fix: set one global focus colour. Either pass `colorPalette="blue"` to the nav `Button` (its ring is blue.500, 3.35:1 on gray.100), or better, create the system with `createSystem(defaultConfig, { theme: { semanticTokens: { colors: { "gray.focusRing": { value: { _light: "{colors.gray.600}", _dark: "{colors.gray.300}" } } } } } })`. That pairs naturally with the TODO "Trim Chakra's theme". Rendered output changes for keyboard focus only.
- Verify: at 1440 in light and dark mode, Tab through the sidebar. Every ring should be clearly visible and compute to at least 3:1 against `SURFACE_BG`.
- Effort: S     Confidence: high

### UP-13. The /contact GitHub button fails contrast (3.30:1), and the social buttons are centred while everything else is left-aligned
- Severity: low     Kind: a11y / design
- Where: `components/pages/Contact.tsx:13` (`<Wrap justify='center'>`), `:18` (`colorPalette="green"`), `:27` (`<Center>` around the keyserver button).
- Evidence: white on `rgb(22,163,74)` (green.600) at 14px/500 is **3.30:1**. The other buttons measure LinkedIn 5.17, Instagram 4.60, YouTube 4.83 and X 17.7. On 375 and 1440 the buttons and the keyserver CTA are centred under a left-aligned heading and left-aligned paragraphs.
- Fix: give GitHub `colorPalette="gray"` (GitHub's brand is black, like X) or green with `bg="green.700"` (5.0:1). Change `justify='center'` to `justify="start"` and drop the `<Center>`. Rendered output changes on purpose.
- Verify: /contact at 375 and 1440, light and dark. Every button label should be at least 4.5:1, and the buttons should line up with the heading.
- Effort: S     Confidence: high

### UP-14. The site ignores the visitor's OS dark-mode setting
- Severity: low     Kind: design
- Where: `components/ui/provider.tsx:12` (`<ColorModeProvider defaultTheme="light" {...props} />`).
- Evidence: with `prefers-color-scheme: dark` emulated and no stored `theme`, `<html class="light">` is what renders.
- Why it matters: visitors on dark systems get a white page at night and must find the small sun icon. The site has a complete dark theme, so this is free to fix.
- Fix: `defaultTheme="system"` (next-themes' `enableSystem` is on by default). Rendered output changes on purpose for dark-OS first-time visitors. Check `GitHubStats`' CSS-based light/dark images and the bookshelf colours. They already use `_dark` conditions, so no flash is expected.
- Verify: clear `localStorage.theme`, emulate dark, and load / at 1440. `<html class="dark">` with no light flash. Then emulate light and reload.
- Effort: S     Confidence: high (that it ignores the setting) / Kevin's call (whether he wants that)

### UP-15. Top Tracks shows an empty card while loading, and GitHub Stats images shift the layout as they arrive
- Severity: low     Kind: design (loading state)
- Where: `components/TopTracks.tsx:31-67` (nothing renders while `!data && !error`, and `index` is used as the key), `components/GitHubStats.tsx:19-22` (lazy SVGs with no height reserved).
- Evidence: on /stats, the cards first render with only their intro text. The "unavailable" text and the SVGs appear seconds later, growing the cards from about 120px to over 600px tall (screenshots at 1024 and 375 before and after). The TopTracks link markup puts `<p>` inside `<a>` with the external-link icon after it, so on production the icon would sit on its own line under the title (from the code, not seen locally).
- Fix: while loading, render 5 `Skeleton` rows (`<Skeleton h="96px" />`) in TopTracks, and use `item.songUrl` as the key. Reserve the SVG space (UP-1's `aspectRatio`). Make the title link `<Link …><Text as="span" fontWeight="bold">{item.name}</Text> <FiExternalLink /></Link>`. Rendered output changes for the loading state only.
- Verify: /stats with throttled network (DevTools "Slow 4G"), at 375 and 1440. The cards should not jump when content arrives.
- Effort: S     Confidence: medium (production happy path not seen: Spotify isn't configured locally)

### UP-16. The blog "Back" link's accessible name includes the emoji's alt text, and blog cards have two links each
- Severity: low     Kind: a11y
- Where: `pages/blog/[id].tsx:64-69` (`<Emoji symbol="backhand-index-pointing-left" label="Backhand Index Pointing Left" />` + "Back"), `components/Emoji.tsx:9`, `components/pages/Blog.tsx:21-53` (the cover image link and the title link both go to `/blog/<slug>`). The post page also puts `<Avatar.Image alt={meta.author}>` before the author's name as text (`:76-80`, an `AvatarGroup` around one avatar).
- Evidence: the Back link's text is "Back", but its image alt is "Backhand Index Pointing Left", so it is announced as "Backhand Index Pointing Left Back". On /blog, each post has two consecutive links named "NAS Update: 2023 Edition", so there are 8 tab stops for 4 posts.
- Fix: `Emoji` should default to `alt=""` (decorative) unless a label is passed, and the Back link shouldn't pass one. On blog cards, give the image link `tabIndex={-1} aria-hidden`, or wrap the whole card in one link. Give the avatar `alt=""` and drop the `AvatarGroup` wrapper. Visuals are unchanged.
- Verify: `read_page` on /blog/homebridge shows `link "Back"`. On /blog, Tab moves once per post.
- Effort: S     Confidence: high

### UP-17. The 404 page has a canonical and og:url pointing at the bad URL, and no way back
- Severity: low     Kind: bug / design
- Where: `pages/404.tsx:5-28` (`<Meta title=…/>` without `noindex`; body text only).
- Evidence: /this-does-not-exist (HTTP 404) emits `<link rel="canonical" href="https://www.kevinwong.co/this-does-not-exist">` and the matching `og:url`. The body has two bullet sentences written as `<Text>• …</Text>` (fake bullets), and no link to the home page or the blog.
- Fix: `<Meta title="Page not found • Kevin Wong" noindex />`. Add a `Button asChild` link to "/" (and maybe to /blog). Use a real list (`List.Root`) or drop the bullets. The missing h1 is tracked in TODO "Headings". Rendered output changes on purpose.
- Verify: `curl -s http://localhost:3000/nope | grep -c canonical` returns 0, and the page shows a working "Go home" link at 375 and 1440.
- Effort: S     Confidence: high

### UP-18. Small markup issues in the shell: `<a type="button">`, a nameless drawer dialog, and NowPlaying hard-coding a light track colour
- Severity: low     Kind: a11y / complexity
- Where:
  - `components/NavButton.tsx:22-30`: Chakra `Button asChild` passes `type="button"` onto the `<a>`. The server HTML has `<a type="button" class="chakra-button …" href="/stats">`, 7 links × 2 copies.
  - `components/Navbar.tsx:31`: `Drawer.Content` has no `Drawer.Title`, so the dialog has neither `aria-label` nor `aria-labelledby` (measured `label:null, labelledby:null`).
  - `components/NowPlaying.tsx:150`: the progress-bar track `bg="gray.200"` has no `_dark` value, so it would draw a light bar on #111 (code only, since nothing was playing). The bar also has no `role="progressbar"`/`aria-valuenow`, which is acceptable because the times below it are text.
- Fix: pass `type={undefined}` in NavButton (or render `NextLink` with the `buttonRecipe` class instead of `Button asChild`). Add `<Drawer.Title srOnly>Menu</Drawer.Title>` (or `aria-label="Menu"` on `Drawer.Content`). Set the track to `bg={{ base: "gray.200", _dark: "whiteAlpha.300" }}`. Visuals are unchanged apart from the dark track.
- Verify: `curl -s localhost:3000/ | grep -c '<a type="button"'` returns 0. `read_page` at 375 with the drawer open shows `dialog "Menu"`.
- Effort: S     Confidence: high (first two) / medium (third)

---

## Looked at and found fine
- **No hydration warnings** in the console on /, /stats, /bookshelf, /snapshots, /contact, /blog or a post. The only console noise is dev-only HMR "isrManifest" messages.
- **The PageShell CSS switch works at the boundary.** At exactly 1024px the sidebar shows (main is 704px wide). At 768 and 375 the navbar shows. No horizontal page scroll at 375, 768, 1024 or 1440 on any page except /stats (UP-1).
- **The Home photo** reserves its space (`aspectRatio`), scales to 327px at 375, and has no overflow. **Dark mode** link contrast is fine (5.41:1). Sidebar text in dark mode is 7.37:1 or better.
- **Bookshelf error and empty states** (`Loading…`, `unavailable`, `not configured`, `No books`) all render. The "Add GOODREADS_RSS_URL to your environment" text only shows without the env var, which production has.
- **The /snapshots first-load spinner** turns into the error text within about 100ms locally. The production grid renders with correct aspect-ratio frames and lazy images.
- **The drawer** closes on navigation (checked by navigating from it to /stats) and returns focus to the menu button.
- **Focus visibility exists** on every interactive element I tried, but the colour is too faint (UP-12). `SidebarToggle` uses the browser ring.
- **Project detail pages** (/projects/dragonbot, /projects/cahillclub) are the most consistent pages: clear type scale, no overflow at 375, the back link (blue.600) at 5.17:1, and decorative emoji with `alt=""`. Use them as the reference for UP-8.
- **Meta** emits `charset` and `viewport` first. The OG width and height appear only for the default image, as intended. Canonical URLs drop the query and hash.
- **`GitHubStats`' dual light/dark images** use CSS `display`, which avoids the hydration mismatch as its comment says. Only the hidden variant stays un-downloaded thanks to `loading="lazy"`.
- **The Bookshelf `useBreakpointValue`** only changes how books are grouped into shelves after client-side data arrives, so it causes no SSR mismatch. I left it alone.
