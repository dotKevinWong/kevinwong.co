# Task 8 (DC-1): delete nine unreferenced files from public/

Status: DONE

## Implemented
- `git rm` of public/finder.png, spotify.png, terminal.png, cahillclub_folder.png, dragonbot_folder.png,
  gray_folder.png, yellow_folder.png, vercel.svg, emojis/books.png.
- Removed the TODO.md "Delete unreferenced files in `public/`" bullet (4 lines); kept "Shrink oversized images".
- `public/kw.jpg` untouched.

## Checks
- Pre-grep (excluding docs/): hits only TODO.md:95-97. Post-grep (excluding docs/): no hits.
- Dynamic paths: `components/Emoji.tsx:9` and `components/projects/ProjectDetail.tsx:115` build `/emojis/${...}.png`.
  Inputs: the 15 `emoji:` values in `components/projects/data.ts` and `backhand-index-pointing-left` in
  `pages/blog/[id].tsx:66`. None is `books`. No other template-built public paths found.
- `npm run lint` clean; `npx tsc --noEmit` clean; `npm test`: 358 unit pass, 215 integration pass, 0 fail.
- No TDD step (file deletion).

## Browser checks not run (orchestrator)
- /projects: Dock icons (finder/spotify/terminal -dock.png) and folders render as before.
- /projects/dragonbot: all feature emojis render (no broken images).
- Optionally: curl the 9 deleted URLs return 404.

## Concerns
None.
