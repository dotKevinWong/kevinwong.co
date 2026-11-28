import { useRouter } from "next/router";
import { useLayoutEffect, useReducer, useRef, useState } from "react";
import type { MacOSRelease } from "../../lib/macos";
import { PROJECTS, getProject, type ProjectId } from "../projects/data";
import { AppScreen } from "./AppScreen";
import { APPS, type AppId } from "./apps";
import styles from "./Desktop.module.css";
import { DesktopIcon } from "./DesktopIcon";
import { Dock, dockPreviewRect, type DockThumb } from "./Dock";
import { FinderApp, locationTitle } from "./FinderApp";
import { useMediaQuery } from "../hooks";
import { useAppScreenRoute, useKeyWindowFocus, useReducedMotion, useTipBanner } from "./hooks";
import { MenuBar } from "./MenuBar";
import { Notice } from "./Notice";
import { SpotifyApp } from "./SpotifyApp";
import { TERMINAL_TITLE, TerminalApp } from "./TerminalApp";
import { Window } from "./Window";
import {
  defaultFrame,
  initialWMState,
  isRestorable,
  isVisible,
  pickWindowToActivate,
  wmReducer,
  zoomFrame,
  type Bounds,
  type RectLike,
  type Win,
} from "./windowManager";

const windowTitle = (win: Win) =>
  win.app === "finder" ? locationTitle(win.history[win.index]) : win.app === "terminal" ? TERMINAL_TITLE : APPS.spotify.name;

const WINDOWED_QUERY = "(min-width: 64em)";

/**
 * The Projects page as a macOS desktop. On large screens folders open in
 * Finder windows and the Dock launches Spotify and Terminal. On smaller
 * screens folders open the project page and Dock apps open full screen.
 */
export const Desktop = ({ macos }: { macos: MacOSRelease }) => {
  const router = useRouter();
  const windowed = useMediaQuery(WINDOWED_QUERY);
  const reducedMotion = useReducedMotion();
  const animate = !reducedMotion;

  const rootRef = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [wm, dispatch] = useReducer(wmReducer, initialWMState);
  const [selected, setSelected] = useState<ProjectId | null>(null);
  const [bouncing, setBouncing] = useState<AppId | null>(null);

  // Track the desktop's size (it changes with the window and the sidebar) and
  // pull windows back into view when it shrinks.
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const next = { w: Math.round(entry.contentRect.width), h: Math.round(entry.contentRect.height) };
      setBounds(next);
      // Parked windows (below 64em) keep their frames; they're clamped when they come back.
      if (window.matchMedia(WINDOWED_QUERY).matches) dispatch({ type: "clamp", bounds: next });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { tip, dismissTip } = useTipBanner();
  const tipText = windowed
    ? "Double-click a folder, or select it and press Return, to open a project."
    : "Tap a folder to open a project.";

  /* ─── Windows (large screens) ─── */

  const ordered = wm.order.map((id) => wm.wins.find((w) => w.id === id)!);

  // Bumped only by the Dock and desktop-folder paths, never by a window's own pointer or Tab focus.
  const [focusRequest, requestFocus] = useReducer((n: number) => n + 1, 0);
  useKeyWindowFocus(wm, rootRef, focusRequest);

  const openWindow = (app: AppId, location?: ProjectId) => {
    if (!bounds) return;
    const count = wm.wins.filter(isVisible).length;
    dispatch({ type: "open", app, location, frame: defaultFrame(app, bounds, count), animate });
  };

  const restore = (id: string, from: RectLike | undefined = dockPreviewRect(id)) => {
    dispatch({ type: "restore", id, from, animate });
  };

  /** Brings an app forward: focus a visible window, else restore a minimized one, else launch. */
  const activate = (app: AppId) => {
    const pick = pickWindowToActivate(wm, app);
    requestFocus();
    if (pick?.action === "focus") return dispatch({ type: "focus", id: pick.id });
    if (pick) return restore(pick.id);
    if (app !== "finder" && animate) setBouncing(app);
    openWindow(app);
  };

  const openProject = (id: ProjectId) => {
    dismissTip();
    if (!windowed) {
      router.push(getProject(id).href);
      return;
    }
    const existing = ordered.findLast((w) => w.app === "finder" && w.phase !== "closing" && w.history[w.index] === id);
    requestFocus();
    if (!existing) return openWindow("finder", id);
    if (isRestorable(existing)) restore(existing.id);
    else dispatch({ type: "focus", id: existing.id });
  };

  /* ─── Full-screen apps (small screens) ─── */

  const { screenApp, openScreen, closeScreen } = useAppScreenRoute(windowed);

  /* ─── Render ─── */

  const activeWin = windowed ? wm.wins.find((w) => w.id === wm.active) : undefined;
  const running = new Set<AppId>(["finder"]);
  if (windowed) wm.wins.forEach((w) => running.add(w.app));
  else if (screenApp) running.add(screenApp);

  const thumbs: DockThumb[] = windowed
    ? wm.wins
        .filter((w) => w.minimized)
        .sort((a, b) => (a.minimizedSeq ?? 0) - (b.minimizedSeq ?? 0))
        .map((w) => ({ id: w.id, app: w.app, title: windowTitle(w), frame: w.frame }))
    : [];

  return (
    <div ref={rootRef} className={`${styles.theme} ${styles.desktop}`}>
      <div
        className={styles.wallpaper}
        onPointerDown={() => {
          setSelected(null);
          dispatch({ type: "blur" });
        }}
      />

      <MenuBar app={activeWin?.app ?? "finder"} />

      <div className={styles.icons}>
        {PROJECTS.map((project) => (
          <DesktopIcon
            key={project.id}
            project={project}
            selected={selected === project.id}
            focused={!activeWin}
            openOnTap={!windowed}
            onSelect={() => {
              setSelected(project.id);
              dispatch({ type: "blur" });
            }}
            onOpen={() => openProject(project.id)}
          />
        ))}
      </div>

      {/* Below the windowed breakpoint windows are parked, not unmounted, so they come
          back as they were (scroll, Terminal output, Dock previews). */}
      {bounds && (
        <div className={windowed ? undefined : styles.windowsParked}>
          {wm.wins.map((win) => {
            const z = 10 + wm.order.indexOf(win.id);
            const common = {
              win,
              zIndex: z,
              active: wm.active === win.id,
              bounds,
              full: zoomFrame(bounds),
              dispatch,
              animate,
              title: windowTitle(win),
            };
            if (win.app === "finder") {
              return (
                <Window key={win.id} {...common} variant="unified" minSize={{ w: 420, h: 300 }}>
                  <FinderApp
                    location={win.history[win.index]}
                    canBack={win.index > 0}
                    canForward={win.index < win.history.length - 1}
                    onNavigate={(location) => dispatch({ type: "navigate", id: win.id, location })}
                    onGo={(delta) => dispatch({ type: "go", id: win.id, delta })}
                  />
                </Window>
              );
            }
            if (win.app === "spotify") {
              return (
                <Window key={win.id} {...common} variant="untitled" minSize={{ w: 380, h: 300 }}>
                  <SpotifyApp paused={win.minimized || !windowed} />
                </Window>
              );
            }
            return (
              <Window key={win.id} {...common}>
                <TerminalApp macos={macos} />
              </Window>
            );
          })}
        </div>
      )}

      <Dock
        running={running}
        thumbs={thumbs}
        bouncing={bouncing}
        magnify={windowed}
        onLaunch={(app) => (windowed ? activate(app) : openScreen(app))}
        onRestore={(id, from) => {
          requestFocus();
          restore(id, from);
        }}
        onBounceEnd={() => setBouncing(null)}
      />

      {/* Always mounted, so screen readers announce the tip when it arrives. */}
      <div role="status" className={styles.srOnly}>
        {tip === "shown" ? tipText : ""}
      </div>
      {tip === "shown" && <Notice title="Finder" icon={APPS.finder.icon} body={tipText} onDismiss={dismissTip} />}

      <AppScreen app={screenApp} macos={macos} onBack={closeScreen} />
    </div>
  );
};
