# Task P5-fix: restore the last-minimized window when two are still minimizing

Status: DONE

## What was implemented
Phase 5 review finding: `pickWindowToActivate` in `components/desktop/windowManager.ts` sorted restorable
windows by `minimizedSeq ?? Number.MAX_SAFE_INTEGER` descending. Two windows of one app that are both
still `minimizing` tie at MAX_SAFE_INTEGER, and the stable sort kept `state.order` (back to front), so the
Dock restored the window minimized FIRST. Every minimize raises its window first, so the last-minimized
window is the frontmost in `state.order`.

Fix: ties break by position in `state.order`, frontmost first:

    const pos = (w: Win) => state.order.indexOf(w.id);
    const hidden = wins.filter(isRestorable).sort((a, b) => seq(b) - seq(a) || pos(b) - pos(a));

Non-tie cases are unchanged: a still-minimizing window still beats one with a `minimizedSeq`, and of two
fully minimized windows the higher `minimizedSeq` wins (seq values are unique, since `finishMinimize`
increments `state.seq`, so fully minimized windows never tie).

## TDD evidence
New test in `tests/desktop-window-manager.test.mjs`: "the Dock restores the last-minimized window when
two are still minimizing". It builds the state through the real reducer (open spotify-1 and spotify-2;
focus + animated minimize spotify-2; focus + animated minimize spotify-1), asserts both are `minimizing`
and `order` is `["spotify-2", "spotify-1"]`, then expects `{ action: "restore", id: "spotify-1" }`.

RED (`node --test tests/desktop-window-manager.test.mjs`, before the source edit): 6 pass, 1 fail:

    ✖ the Dock restores the last-minimized window when two are still minimizing
      AssertionError: actual { action: 'restore', id: 'spotify-2' }, expected { action: 'restore', id: 'spotify-1' }

Expected: it reproduces the reviewer's probe (phase5-tie-probe.mjs) exactly.

GREEN (same command, after the fix): 7 tests, 7 pass, 0 fail.

## Full checks
- `npm run lint`: clean
- `npx tsc --noEmit`: clean
- `npm test`: 365 tests, 365 pass (baseline 364 + this test)
- `npm run test:integration`: 215 tests, 215 pass

## Files changed
- components/desktop/windowManager.ts (`pickWindowToActivate` tie-break, one comment line)
- tests/desktop-window-manager.test.mjs (one new test)
- docs/audits/2026-11-27-raw/impl/task-p5-fix.md (this report)

## Self-review
Pure-reducer change covered by a test that goes through the real reducer; existing tests for the
non-tie cases still pass unchanged. `wins` is already in `state.order` order, so `.reverse()` before the
stable sort would also work; the explicit comparator was chosen because it states the intent.

## Browser checks not run
- /projects at 64em and up: open two Spotify windows, minimize one then the other quickly (both
  animating), click the Spotify Dock icon during the animation: the window minimized last should restore.
  Reduced motion makes minimizes instant, so the tie cannot arise there; no change expected.

## Concerns
None.
