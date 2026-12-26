export type ThemeMode = "gear5" | "blackbeard";

export const THEME_STORAGE_KEY = "onepiece-portfolio-theme";

export const SAKUGA_CANVAS_PALETTES: Record<
  ThemeMode,
  {
    fill: string;
    shade: string;
    line: string;
    accent: string;
    ink: string;
    sfx: [string, string];
  }
> = {
  gear5: {
    fill: "#FFFFFF",
    shade: "#D8CCF8",
    line: "#6D28D9",
    accent: "#D91B7A",
    ink: "#1B1136",
    sfx: ["#1B1136", "#FFFFFF"],
  },
  blackbeard: {
    fill: "#140D1F",
    shade: "#4C1D95",
    line: "#A855F7",
    accent: "#F59E0B",
    ink: "#E0F2FE",
    sfx: ["#F5F2FF", "#08050E"],
  },
};

export function syncSakugaCanvasPalette(mode: ThemeMode): void {
  if (typeof window === "undefined") return;
  const fx = window.SakugaFX;
  if (!fx?.P) return;
  const target = SAKUGA_CANVAS_PALETTES[mode];
  fx.P.fill = target.fill;
  fx.P.shade = target.shade;
  fx.P.line = target.line;
  fx.P.accent = target.accent;
  fx.P.ink = target.ink;
  fx.P.sfx = [...target.sfx] as [string, string];
}

const THEME_HIDDEN_SECTION_ATTR = "data-theme-cv-locked";
const INTRO_HIDDEN_SECTION_ATTR = "data-intro-cv-locked";
const perfGuardRafIds: { theme: number; intro: number } = { theme: 0, intro: 0 };

function lockOffscreenSections(
  attr: string,
  prevHeightDatasetKey: "themePrevHeight" | "introPrevHeight",
  checkViewportFallback: boolean
): void {
  const sections = Array.from(document.querySelectorAll<HTMLElement>("section"));
  const targets: HTMLElement[] = [];

  for (const sec of sections) {
    if (sec.hasAttribute(attr)) continue;
    if (sec.dataset.inView === "false") {
      targets.push(sec);
    } else if (checkViewportFallback && sec.dataset.inView !== "true") {
      targets.push(sec);
    }
  }

  if (targets.length === 0) return;

  // Single clean read pass before mutating any inline styles
  const rects = targets.map((sec) => sec.getBoundingClientRect());
  const cutoff = (typeof window !== "undefined" ? window.innerHeight : 900) + 120;

  for (let i = 0; i < targets.length; i++) {
    const sec = targets[i];
    const rect = rects[i];
    if (
      checkViewportFallback &&
      sec.dataset.inView !== "false" &&
      rect.top <= cutoff
    ) {
      continue;
    }
    if (rect.height > 0) {
      sec.dataset[prevHeightDatasetKey] = sec.style.height;
      sec.style.height = `${rect.height}px`;
      sec.setAttribute(attr, "true");
    }
  }
}

function unlockSectionsGradually(
  attr: string,
  prevHeightDatasetKey: "themePrevHeight" | "introPrevHeight",
  rafKey: "theme" | "intro",
  immediate: boolean
): void {
  const locked = Array.from(
    document.querySelectorAll<HTMLElement>(`section[${attr}="true"]`)
  );
  if (locked.length === 0) return;

  const unlockSection = (sec: HTMLElement) => {
    sec.style.contentVisibility = "";
    sec.style.height = sec.dataset[prevHeightDatasetKey] ?? "";
    delete sec.dataset[prevHeightDatasetKey];
    sec.removeAttribute(attr);
  };

  if (immediate || typeof window === "undefined") {
    for (const sec of locked) {
      unlockSection(sec);
    }
    return;
  }

  // Keep locked sections hidden via inline style briefly, then release 1 per frame
  // so Blink spreads their style/paint catch-up across idle frames instead of one burst.
  for (const sec of locked) {
    sec.style.contentVisibility = "hidden";
  }

  let idx = 0;
  const step = () => {
    if (idx >= locked.length) {
      perfGuardRafIds[rafKey] = 0;
      return;
    }
    unlockSection(locked[idx++]);
    if (idx < locked.length) {
      perfGuardRafIds[rafKey] = window.requestAnimationFrame(step);
    } else {
      perfGuardRafIds[rafKey] = 0;
    }
  };
  perfGuardRafIds[rafKey] = window.requestAnimationFrame(step);
}

/**
 * Prepares the document for a zero-jank full-screen theme transition:
 * 1. Measures exact rendered heights of off-screen `<section data-in-view="false">` elements
 *    while layout is clean so locking them to `content-visibility: hidden` causes 0px scroll shift.
 * 2. Sets `data-theme-switching="true"` on `<html>` so CSS suppresses 220–360ms background
 *    color/shadow transitions and skips style/paint on off-screen sections while the overlay runs.
 */
export function beginThemeTransitionPerfGuard(): void {
  if (typeof document === "undefined") return;
  if (perfGuardRafIds.theme) {
    window.cancelAnimationFrame(perfGuardRafIds.theme);
    perfGuardRafIds.theme = 0;
  }

  const root = document.documentElement;
  if (root.dataset.themeSwitching === "true") return;

  lockOffscreenSections(THEME_HIDDEN_SECTION_ATTR, "themePrevHeight", false);
  root.dataset.themeSwitching = "true";
}

/**
 * Releases the transition perf guard after the overlay completes.
 * Restores CSS transitions immediately and gently unhides off-screen sections
 * one per animation frame so post-transition scrolling stays smooth.
 */
export function endThemeTransitionPerfGuard(immediate = false): void {
  if (typeof document === "undefined") return;
  if (perfGuardRafIds.theme) {
    window.cancelAnimationFrame(perfGuardRafIds.theme);
    perfGuardRafIds.theme = 0;
  }

  const root = document.documentElement;
  delete root.dataset.themeSwitching;

  unlockSectionsGradually(
    THEME_HIDDEN_SECTION_ATTR,
    "themePrevHeight",
    "theme",
    immediate
  );
}

/**
 * Mirrors the theme transition perf guard for the full-screen intro overlay:
 * pauses background CSS animations/transitions while the intro backdrop is opaque
 * and hides off-screen sections via `content-visibility: hidden` with locked heights.
 */
export function beginIntroPerfGuard(): void {
  if (typeof document === "undefined") return;
  if (perfGuardRafIds.intro) {
    window.cancelAnimationFrame(perfGuardRafIds.intro);
    perfGuardRafIds.intro = 0;
  }

  document.documentElement.dataset.introOpaque = "true";
}

/**
 * The page behind has been built and measured: put it to sleep so the intro's own
 * animation has the whole machine.
 */
export function freezeBehindIntro(): void {
  const root = document.documentElement;
  root.dataset.introPerf = "true";
  lockOffscreenSections(INTRO_HIDDEN_SECTION_ATTR, "introPrevHeight", true);
}

/**
 * Re-enables visible Hero animations right before Beat 4's wind-tunnel cloud wipe
 * begins revealing the page underneath, while keeping off-screen sections locked until finish.
 */
export function releaseIntroOpaqueGuard(): void {
  if (typeof document === "undefined") return;
  delete document.documentElement.dataset.introOpaque;
}

/**
 * Releases the intro perf guard on completion or skip, staggering off-screen
 * section reveals one per frame to prevent a main-thread paint stall.
 */
export function endIntroPerfGuard(immediate = false): void {
  if (typeof document === "undefined") return;
  if (perfGuardRafIds.intro) {
    window.cancelAnimationFrame(perfGuardRafIds.intro);
    perfGuardRafIds.intro = 0;
  }

  const root = document.documentElement;
  delete root.dataset.introOpaque;
  delete root.dataset.introPerf;

  unlockSectionsGradually(
    INTRO_HIDDEN_SECTION_ATTR,
    "introPrevHeight",
    "intro",
    immediate
  );
}

/**
 * Fast DOM-only theme flip for the mid-transition opaque beat.
 * Avoids synchronous localStorage I/O and browser theme-color IPC during active rAF animation.
 */
export function applyThemeDom(mode: ThemeMode): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = mode;
  document.documentElement.style.colorScheme =
    mode === "blackbeard" ? "dark" : "light";
  syncSakugaCanvasPalette(mode);
}

/**
 * Persists theme preference and updates mobile browser chrome color.
 * Safe to defer until the transition overlay completes.
 */
export function persistThemeMeta(mode: ThemeMode): void {
  if (typeof document === "undefined") return;
  const barColor = mode === "blackbeard" ? "#08050e" : "#fcfbf8";
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    m.content = barColor;
  });
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function applyTheme(mode: ThemeMode): void {
  applyThemeDom(mode);
  persistThemeMeta(mode);
}
