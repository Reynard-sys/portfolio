"use client";

import {
  createContext,
  forwardRef,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  applyTheme,
  applyThemeDom,
  endThemeTransitionPerfGuard,
  persistThemeMeta,
  syncSakugaCanvasPalette,
  THEME_STORAGE_KEY,
  type ThemeMode,
} from "@/lib/theme";
import { THEME_RUBBER_STAGE_ID } from "@/lib/perfConstants";
import { initPerfProfile } from "@/lib/perfProfile";
import { calm, whenIdle } from "@/lib/calm";
import { prepareSiteCue, type SiteCue } from "@/lib/siteAudio";

// Kept by hand rather than with `dynamic`: React holds a lazy component back about
// 300ms the first time it appears, which the first click on the switch would feel.
type Overlay = typeof import("./ThemeTransitionOverlay").ThemeTransitionOverlay;
let ThemeTransitionOverlay: Overlay | null = null;
const loadOverlay = async () => {
  ThemeTransitionOverlay = (await import("./ThemeTransitionOverlay")).ThemeTransitionOverlay;
};

/** Fetches the cinematic ahead of the click. Safe to call often. */
export function warmThemeTransition() {
  loadOverlay().catch(() => {});
  void import("@/lib/fx/ink").then((m) => m.loadHands());
}

/** Also compiles both cinematics' shaders, one per quiet moment, so even the first run is smooth. */
async function rehearseThemeTransitions() {
  warmThemeTransition();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { rehearse } = await import("@/lib/fx/themeCinema");
  for (const mode of ["blackbeard", "gear5"] as const) {
    await calm();
    rehearse(mode);
  }
}

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode, options?: { instant?: boolean }) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "gear5",
  setTheme: () => {},
  toggleTheme: () => {},
});

interface TransitionHostHandle {
  start: (next: ThemeMode) => void;
  cancel: () => void;
  /** The theme being changed to, if a change is under way. */
  target: () => ThemeMode | null;
}

/**
 * Isolated host for ThemeTransitionOverlay state so starting or completing
 * a theme transition NEVER re-renders ThemeProvider or its children.
 */
const ThemeTransitionHost = forwardRef<
  TransitionHostHandle,
  {
    onApplyThemeDom: (mode: ThemeMode) => void;
    onCommitThemeState: (mode: ThemeMode) => void;
    onFinishTheme: (mode: ThemeMode) => void;
  }
>(function ThemeTransitionHost(
  { onApplyThemeDom, onCommitThemeState, onFinishTheme },
  ref
) {
  const [transition, setTransition] = useState<{
    target: ThemeMode | null;
    key: number;
    cue?: SiteCue;
  }>({ target: null, key: 0 });
  const activeTargetRef = useRef<ThemeMode | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      start(next: ThemeMode) {
        activeTargetRef.current = next;
        const cue = prepareSiteCue(next);
        const show = () => setTransition((prev) => ({ target: next, key: prev.key + 1, cue }));
        if (ThemeTransitionOverlay) return show();
        loadOverlay().then(
          () => activeTargetRef.current === next && show(),
          () => {
            // Offline or a stale deploy: the theme still changes, just without the show.
            if (activeTargetRef.current !== next) return;
            activeTargetRef.current = null;
            cue?.play();
            onApplyThemeDom(next);
            onCommitThemeState(next);
            onFinishTheme(next);
          }
        );
      },
      cancel() {
        activeTargetRef.current = null;
        setTransition((prev) =>
          prev.target === null ? prev : { target: null, key: prev.key }
        );
      },
      target() {
        return activeTargetRef.current;
      },
    }),
    [onApplyThemeDom, onCommitThemeState, onFinishTheme]
  );

  const handleComplete = useCallback(
    (completedMode: ThemeMode) => {
      activeTargetRef.current = null;
      setTransition((prev) => ({ target: null, key: prev.key }));
      onFinishTheme(completedMode);
    },
    [onFinishTheme]
  );

  if (transition.target === null || !ThemeTransitionOverlay) return null;

  return (
    <ThemeTransitionOverlay
      key={transition.key}
      targetTheme={transition.target}
      cue={transition.cue}
      onApplyThemeDom={onApplyThemeDom}
      onCommitThemeState={onCommitThemeState}
      onComplete={handleComplete}
    />
  );
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("gear5");
  const themeRef = useRef<ThemeMode>("gear5");
  const transitionHostRef = useRef<TransitionHostHandle | null>(null);

  useEffect(() => {
    initPerfProfile();
    let initial: ThemeMode = "gear5";
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "blackbeard" || saved === "gear5") {
        initial = saved;
      }
    } catch {
      // Ignore storage access errors
    }
    themeRef.current = initial;
    setThemeState(initial);
    applyTheme(initial);

    // Sync Sakuga canvas palette once custom element scripts finish hydrating
    const timer = window.setInterval(() => {
      if (window.SakugaFX?.P) {
        syncSakugaCanvasPalette(
          (document.documentElement.dataset.theme as ThemeMode) || initial
        );
        window.clearInterval(timer);
      }
    }, 120);

    // Have the cinematic on hand before anyone reaches for the switch
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const unwarm = saveData ? undefined : whenIdle(() => void rehearseThemeTransitions(), 5000);

    return () => {
      window.clearInterval(timer);
      unwarm?.();
    };
  }, []);

  const commitInstant = useCallback((mode: ThemeMode) => {
    themeRef.current = mode;
    endThemeTransitionPerfGuard(true);
    applyTheme(mode);
    setThemeState(mode);
  }, []);

  const handleApplyThemeDom = useCallback((mode: ThemeMode) => {
    themeRef.current = mode;
    applyThemeDom(mode);
  }, []);

  const handleCommitThemeState = useCallback((mode: ThemeMode) => {
    themeRef.current = mode;
    // Concurrent time-sliced React reconciliation: yields every ~5ms so the
    // full-screen canvas transition rAF loop never freezes mid-animation.
    startTransition(() => {
      setThemeState(mode);
    });
  }, []);

  const handleFinishTheme = useCallback((mode: ThemeMode) => {
    persistThemeMeta(mode);
    endThemeTransitionPerfGuard(false);
  }, []);

  const setTheme = useCallback(
    (next: ThemeMode, options?: { instant?: boolean }) => {
      // Already there, or already on the way: a double tap must not start it over
      const heading = transitionHostRef.current?.target() ?? null;
      if (next === (heading ?? themeRef.current)) return;

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (options?.instant || prefersReduced) {
        transitionHostRef.current?.cancel();
        if (!options?.instant) prepareSiteCue(next)?.play();
        commitInstant(next);
        return;
      }

      transitionHostRef.current?.start(next);
    },
    [commitInstant]
  );

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = themeRef.current === "gear5" ? "blackbeard" : "gear5";
    setTheme(next);
  }, [setTheme]);

  const contextValue = useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      <div id={THEME_RUBBER_STAGE_ID}>{children}</div>
      <ThemeTransitionHost
        ref={transitionHostRef}
        onApplyThemeDom={handleApplyThemeDom}
        onCommitThemeState={handleCommitThemeState}
        onFinishTheme={handleFinishTheme}
      />
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

const noop = () => {};

/** Fixed theme with no storage or document writes, for admin previews. */
export function StillTheme({ theme, children }: { theme: ThemeMode; children: React.ReactNode }) {
  const value = useMemo<ThemeContextValue>(() => ({ theme, setTheme: noop, toggleTheme: noop }), [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
