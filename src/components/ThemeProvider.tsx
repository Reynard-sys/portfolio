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
import dynamic from "next/dynamic";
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

const ThemeTransitionOverlay = dynamic(
  () => import("./ThemeTransitionOverlay").then((m) => m.ThemeTransitionOverlay),
  { ssr: false }
);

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
  hasActive: () => boolean;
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
  }>({ target: null, key: 0 });
  const activeTargetRef = useRef<ThemeMode | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      start(next: ThemeMode) {
        activeTargetRef.current = next;
        setTransition((prev) => ({ target: next, key: prev.key + 1 }));
      },
      cancel() {
        activeTargetRef.current = null;
        setTransition((prev) =>
          prev.target === null ? prev : { target: null, key: prev.key }
        );
      },
      hasActive() {
        return activeTargetRef.current !== null;
      },
    }),
    []
  );

  const handleComplete = useCallback(
    (completedMode: ThemeMode) => {
      activeTargetRef.current = null;
      setTransition((prev) => ({ target: null, key: prev.key }));
      onFinishTheme(completedMode);
    },
    [onFinishTheme]
  );

  if (transition.target === null) return null;

  return (
    <ThemeTransitionOverlay
      targetTheme={transition.target}
      transitionKey={transition.key}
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

    return () => window.clearInterval(timer);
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
      const hasActive = transitionHostRef.current?.hasActive() ?? false;
      if (next === themeRef.current && !hasActive) return;

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (options?.instant || prefersReduced) {
        transitionHostRef.current?.cancel();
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
