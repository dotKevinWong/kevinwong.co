# Task 32 (UD-10, hide the times only)
Implemented: in `components/desktop/SpotifyApp.tsx` the time spans (windowed player: current and total; mobile: current and remaining) render empty when `!hasTrack`. Span elements kept so layout is stable. No `.spIdle`, buttons unchanged.
Tests: none (manual-only block). lint, tsc, npm test run before commit.
Browser checks not run (orchestrator): idle Spotify at 375x812 (Dock app) and 1280x800 window, light and dark: no "0:00 / -0:00", layout does not jump; with a track the times still show.
