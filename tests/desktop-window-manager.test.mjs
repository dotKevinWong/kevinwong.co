import { test } from "node:test";
import assert from "node:assert/strict";
import "./helpers/resolve-extensionless.mjs";

// The real components/desktop/windowManager.ts, loaded through tests/helpers/resolve-extensionless.mjs. It must be a
// dynamic import: a static one would be linked before the hook is registered.
const { initialWMState, isRestorable, pickWindowToActivate, resizeFrame, wmReducer } = await import("../components/desktop/windowManager.ts");

const F = { x: 100, y: 60, w: 600, h: 440 };

test("a window opens, minimizes and restores", () => {
  let s = wmReducer(initialWMState, { type: "open", app: "spotify", frame: F, animate: true });
  assert.deepEqual(s.order, ["spotify-1"]);
  assert.equal(s.active, "spotify-1");
  assert.equal(s.wins[0].phase, "opening");
  s = wmReducer(s, { type: "phaseEnd", id: "spotify-1", phase: "opening" });
  assert.equal(s.wins[0].phase, "open");

  s = wmReducer(s, { type: "minimize", id: "spotify-1", animate: true });
  assert.equal(s.wins[0].phase, "minimizing");
  assert.equal(s.wins[0].minimized, false);
  assert.equal(s.active, null);
  s = wmReducer(s, { type: "phaseEnd", id: "spotify-1", phase: "minimizing" });
  assert.equal(s.wins[0].minimized, true);
  assert.equal(s.wins[0].phase, "open");
  assert.equal(s.wins[0].minimizedSeq, 2);

  s = wmReducer(s, { type: "restore", id: "spotify-1", animate: true });
  assert.equal(s.wins[0].minimized, false);
  assert.equal(s.wins[0].minimizedSeq, undefined);
  assert.equal(s.wins[0].phase, "restoring");
  assert.equal(s.active, "spotify-1");
  s = wmReducer(s, { type: "phaseEnd", id: "spotify-1", phase: "restoring" });
  assert.equal(s.wins[0].phase, "open");
});

test("west resize stops at the desktop's left edge", () => {
  const s = { x: 30, y: 40, w: 820, h: 560 }, b = { w: 960, h: 776 }, min = { w: 420, h: 300 };
  assert.deepEqual(resizeFrame("w", s, -10000, 0, b, min), { x: 0, y: 40, w: 850, h: 560 });
  assert.deepEqual(resizeFrame("w", { ...s, x: -100 }, -50, 0, b, min), { x: -100, y: 40, w: 820, h: 560 });
  assert.deepEqual(resizeFrame("w", s, 1000, 0, b, min), { x: 430, y: 40, w: 420, h: 560 });
  assert.deepEqual(resizeFrame("e", s, 10000, 0, b, min), { x: 30, y: 40, w: 930, h: 560 }); // characterization
});

test("the Dock restores a window that is still minimizing instead of opening another", () => {
  let s = wmReducer(initialWMState, { type: "open", app: "spotify", frame: F, animate: true });
  s = wmReducer(s, { type: "minimize", id: "spotify-1", animate: true });
  assert.deepEqual(pickWindowToActivate(s, "spotify"), { action: "restore", id: "spotify-1" });
  assert.equal(isRestorable(s.wins[0]), true);
});

test("the Dock prefers the window still minimizing over one already minimized", () => {
  let s = wmReducer(initialWMState, { type: "open", app: "spotify", frame: F, animate: false });
  s = wmReducer(s, { type: "open", app: "spotify", frame: F, animate: false });
  s = wmReducer(s, { type: "minimize", id: "spotify-1", animate: false });
  s = wmReducer(s, { type: "minimize", id: "spotify-2", animate: true });
  assert.equal(s.wins.find((w) => w.id === "spotify-1").minimized, true);
  assert.equal(s.wins.find((w) => w.id === "spotify-2").phase, "minimizing");
  assert.deepEqual(pickWindowToActivate(s, "spotify"), { action: "restore", id: "spotify-2" });
});

test("the Dock restores the last-minimized window when two are still minimizing", () => {
  let s = wmReducer(initialWMState, { type: "open", app: "spotify", frame: F, animate: false });
  s = wmReducer(s, { type: "open", app: "spotify", frame: F, animate: false });
  // Each minimize raises its window first, so the one minimized last is frontmost in order.
  s = wmReducer(s, { type: "focus", id: "spotify-2" });
  s = wmReducer(s, { type: "minimize", id: "spotify-2", animate: true });
  s = wmReducer(s, { type: "focus", id: "spotify-1" });
  s = wmReducer(s, { type: "minimize", id: "spotify-1", animate: true });
  assert.equal(s.wins.find((w) => w.id === "spotify-1").phase, "minimizing");
  assert.equal(s.wins.find((w) => w.id === "spotify-2").phase, "minimizing");
  assert.deepEqual(s.order, ["spotify-2", "spotify-1"]);
  assert.deepEqual(pickWindowToActivate(s, "spotify"), { action: "restore", id: "spotify-1" });
});

test("restoring a minimizing window ignores the minimize's stale phaseEnd", () => {
  let s = wmReducer(initialWMState, { type: "open", app: "spotify", frame: F, animate: false });
  s = wmReducer(s, { type: "minimize", id: "spotify-1", animate: true });
  s = wmReducer(s, { type: "restore", id: "spotify-1", animate: true });
  s = wmReducer(s, { type: "phaseEnd", id: "spotify-1", phase: "minimizing" });
  assert.equal(s.wins[0].phase, "restoring");
  assert.equal(s.wins[0].minimized, false);
  assert.equal(s.active, "spotify-1");
});

// Characterization: clamp shrinks a frame to the bounds and never grows it back. That's why Desktop.tsx's
// ResizeObserver only dispatches clamp while WINDOWED_QUERY matches: a visit below 64em must not shrink parked windows.
test("clamp shrinks a frame to narrow bounds and does not grow it back", () => {
  const finder = { x: 30, y: 40, w: 820, h: 560 };
  let s = wmReducer(initialWMState, { type: "open", app: "finder", frame: finder, animate: false });
  s = wmReducer(s, { type: "clamp", bounds: { w: 375, h: 700 } });
  assert.deepEqual(s.wins[0].frame, { x: 30, y: 40, w: 375, h: 560 });
  s = wmReducer(s, { type: "clamp", bounds: { w: 960, h: 800 } });
  assert.deepEqual(s.wins[0].frame, { x: 30, y: 40, w: 375, h: 560 });
});
