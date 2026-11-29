"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  applyTheme,
  syncSakugaCanvasPalette,
  THEME_STORAGE_KEY,
  type ThemeMode,
} from "@/lib/theme";
import { ThemeTransitionOverlay } from "./ThemeTransitionOverlay";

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

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("gear5");
  const themeRef = useRef<ThemeMode>("gear5");
  const [transition, setTransition] = useState<{
    target: ThemeMode | null;
    key: number;
  }>({ target: null, key: 0 });

  useEffect(() => {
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

  const commitTheme = useCallback((mode: ThemeMode) => {
    themeRef.current = mode;
    setThemeState(mode);
    applyTheme(mode);
  }, []);

  const setTheme = useCallback(
    (next: ThemeMode, options?: { instant?: boolean }) => {
      if (next === themeRef.current && !transition.target) return;

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (options?.instant || prefersReduced) {
        commitTheme(next);
        setTransition((prev) => ({ target: null, key: prev.key }));
        return;
      }

      setTransition((prev) => ({ target: next, key: prev.key + 1 }));
    },
    [commitTheme, transition.target]
  );

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = themeRef.current === "gear5" ? "blackbeard" : "gear5";
    setTheme(next);
  }, [setTheme]);

  const handleTransitionComplete = useCallback(() => {
    setTransition((prev) => ({ target: null, key: prev.key }));
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
      <ThemeTransitionOverlay
        targetTheme={transition.target}
        transitionKey={transition.key}
        onCommitTheme={commitTheme}
        onComplete={handleTransitionComplete}
      />
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
