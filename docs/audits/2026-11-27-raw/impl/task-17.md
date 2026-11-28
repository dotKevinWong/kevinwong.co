# Task 17: NowPlaying contrast, semantics and motion (UP-4, UP-5 part 2, UP-9, UP-18 part 3)

**Status:** DONE

## What I implemented

Every "before" text in the four blocks was present in the code exactly as written. I applied each edit as the block gives it:

- **UP-4.** `components/NowPlaying.tsx`: `<HStack gap={2} color={{ base: 'gray.500', _dark: 'gray.400' }}>` → `<HStack gap={2} color="fg.muted">`.
  `components/TopTracks.tsx`: the "unavailable" `<Text color={{ base: 'gray.500', _dark: 'gray.400' }}>` → `<Text color="fg.muted">`.
  I left `SidebarToggle.tsx` alone, as the block says.
- **UP-5, change 2.** `<Container as="footer">` → `<Container as="aside" aria-label="Now playing on Spotify">`.
- **UP-9.** I added two rules to the injected `style.textContent`, after the `@keyframes np-marquee` block:
  ```css
  .np-marquee:hover, .np-marquee:focus-visible { animation-play-state: paused !important; }
  @media (prefers-reduced-motion: reduce) { .np-marquee { animation: none !important; } }
  ```
  I also added `className="np-marquee"` to MarqueeText's `<Link as="a" …>`.
  I left out the optional `title`: it needs a plain-string prop, and the title's children are text plus an icon.
- **UP-18, part 3.** The progress track `bg="gray.200"` → `bg="bg.emphasized"`.

The following are unchanged: `useNowPlaying`, the SWR key `/api/nowplaying`, the collapsed branch, and the desktop's SpotifyApp.
I did not do RM-13.

## Tests

- RED/GREEN: not applicable. There are no DOM tests for components (AGENTS.md lists the shell as untested, and UP-9 says a unit test is not feasible). Verification is by browser checks.
- `npm run lint`: clean.
- `npx tsc --noEmit`: clean.
- `npm test`: 358/358 unit pass and 215/215 integration pass, 0 failures. This matches the baseline.
- A non-visual check with curl against the running preview: `curl -s http://localhost:3000/` contains `<aside aria-label="Now playing on Spotify" class="chakra-container css-1baunoy">`, and the count of `<footer` is 0.

## Files changed

- `components/NowPlaying.tsx`
- `components/TopTracks.tsx`
- `docs/audits/2026-11-27-raw/impl/task-17.md` (this report)

## Marquee markup, for stubbing and measuring

Each overflowing text renders this markup:

```html
<div style="overflow:hidden; white-space:nowrap; max-width:100%">
  <a class="np-marquee chakra-link css-…" href="…" target="_blank" rel="noopener noreferrer"
     style="display:inline-block; --marquee-offset:-Npx; animation:np-marquee 10s ease-in-out infinite">
    <span style="white-space:nowrap">TITLE <svg …/></span>
  </a>
</div>
```

- There are three marquees: the title (with an external-link svg), the artist and the album. They are inside `aside[aria-label="Now playing on Spotify"]`.
- Use `document.querySelector('aside .np-marquee')` to get the title.
- The inline `animation` is set only when `scrollWidth > clientWidth`. That is measured 100 ms after mount and again when the title changes. When the text does not overflow, the inline value is `none`.
- The rules are injected once, into `<style id="marquee-keyframes">`, on the first mount. A tab that injected the old style before this change (for example, kept open across HMR) keeps the old rules. **Do a full reload before checking.**
- The stub needs a response with `songUrl` (truthy), `title` (40 or more characters), `artist`, `album`, `albumUrl`, `artistUrl`, `albumImageUrl`, and the progress and duration fields that `useNowPlaying` reads.

## Browser checks not run (the orchestrator's)

1. **Step 2 (UP-4 and UP-5):**
   - At 1440, light mode: the sidebar "Not Playing" text computes `rgb(82, 82, 91)`.
   - In dark mode it is unchanged at `rgb(161, 161, 170)`.
   - `/stats` locally: "Top tracks are unavailable right now." has the same `fg.muted` colour in light and dark.
   - `read_page` on `/` at 1440 shows `complementary "Now playing on Spotify"` and no `contentinfo`.
2. **Step 3 (UP-9 and UP-18), with `/api/nowplaying` stubbed in the browser to a playing track with a title of 40 or more characters:**
   - Under reduced motion, `getComputedStyle(document.querySelector('.np-marquee')).animationName === 'none'`.
   - Without emulation, hover the title: `animationPlayState === 'paused'`.
   - In dark mode, the progress track (the 6px box behind the green fill) is the `bg.emphasized` colour, gray.800 `rgb(39, 39, 42)`. In light mode it is gray.200.
3. **Step 4 (/projects):** the Spotify window still shows its state and updates. The sidebar and the window still share one `/api/nowplaying` request per poll (check the network list).
4. **Block-level:** a general look at 375, 768, 1024 and 1440, light and dark.

## Self-review

- Each of the four blocks is complete, and nothing extra was added.
- Only the tokens the blocks name are used (`fg.muted`, `bg.emphasized`).
- The CSS has no new hook and no JS media query, so the SSR output is the same apart from `aside` replacing `footer`.
- Chakra's `Link` merges `className` with its generated class, so the `np-marquee` selector applies. I did not confirm this in a rendered marquee, because nothing is playing locally. Step 3 confirms it.

## Concerns

None.
