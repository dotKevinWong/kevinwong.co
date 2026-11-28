# Task 28 (UP-7): blog post typography

Implemented per verify-ui-public.md UP-7 (D4 yes, D5 no, so edits direct in `pages/blog/[id].tsx`):
- `<VStack align="left" gap={8}>` -> `<VStack align="left" gap={8} maxW="70ch">`
- `<Heading as="h1">` -> `<Heading as="h1" size={{ base: "2xl", md: "3xl" }}>`
- `posts/building-my-pfsense-router.mdx`: "Why I wanted a new router?" -> `<Heading as="h3" size="md">`
- `posts/nas-update-2023.mdx`: confirmed exactly six `size="md"` headings (Hardware, Software, Why the U-NAS Case?, What are all the drives for?, What troubles have I run into?, What's next?); dropped `size="md"` from all six.

Checks: `npm run lint` clean, `npx tsc --noEmit` clean, `npm test` 365 unit + 215 integration pass, 0 fail.
No test applies (visual change), so no RED step.

Browser checks NOT run (orchestrator): /blog/building-my-pfsense-router at 1440 and 375, light and dark:
widest `main p` <= 640 px; h1 computes 30 px at >= 48em and 24 px below; read_page shows h1 -> h2 (-> h3 under "Background");
/blog/nas-update-2023 section headings render as h2 at 20 px.

Concerns: none.

## Fix round 1
Orchestrator measured 70ch = 705 px in Inter (target <= 640 px). Changed `maxW="70ch"` to `maxW="60ch"` (about 605 px) in `pages/blog/[id].tsx`, with a comment saying why. Lint clean, tsc clean, `npm run test:unit` 365 pass, 0 fail. Browser re-measure is the orchestrator's.
