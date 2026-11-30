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

const HIDDEN_SECTION_ATTR = "data-theme-cv-locked";
let releaseGuardRafId = 0;

/**
 * Prepares the document for a zero-jank full-screen theme transition:
 * 1. Measures exact rendered heights of off-screen `<section data-in-view="false">` elements
 *    while layout is clean so locking them to `content-visibility: hidden` causes 0px scroll shift.
 * 2. Sets `data-theme-switching="true"` on `<html>` so CSS suppresses 220–360ms background
 *    color/shadow transitions and skips style/paint on off-screen sections while the overlay runs.
 */
export function beginThemeTransitionPerfGuard(): void {
  if (typeof document === "undefined") return;
  if (releaseGuardRafId) {
    window.cancelAnimationFrame(releaseGuardRafId);
    releaseGuardRafId = 0;
  }

  const root = document.documentElement;
  if (root.dataset.themeSwitching === "true") return;

  // Read all off-screen border-box heights in one clean read pass before mutating styles.
  // Locking explicit `height` (border-box) preserves exact document flow height (0px scroll shift)
  // while `content-visibility: hidden` skips style/layout/paint on off-screen subtrees.
  const offscreen = Array.from(
    document.querySelectorAll<HTMLElement>('section[data-in-view="false"]')
  );
  const heights = offscreen.map((sec) => sec.getBoundingClientRect().height);

  for (let i = 0; i < offscreen.length; i++) {
    const h = heights[i];
    if (h > 0) {
      const sec = offscreen[i];
      sec.dataset.themePrevHeight = sec.style.height;
      sec.style.height = `${h}px`;
      sec.setAttribute(HIDDEN_SECTION_ATTR, "true");
    }
  }

  root.dataset.themeSwitching = "true";
}

/**
 * Releases the transition perf guard after the overlay completes.
 * Restores CSS transitions immediately and gently unhides off-screen sections
 * one per animation frame so post-transition scrolling stays smooth.
 */
export function endThemeTransitionPerfGuard(immediate = false): void {
  if (typeof document === "undefined") return;
  if (releaseGuardRafId) {
    window.cancelAnimationFrame(releaseGuardRafId);
    releaseGuardRafId = 0;
  }

  const root = document.documentElement;
  delete root.dataset.themeSwitching;

  const locked = Array.from(
    document.querySelectorAll<HTMLElement>(`section[${HIDDEN_SECTION_ATTR}="true"]`)
  );
  if (locked.length === 0) return;

  const unlockSection = (sec: HTMLElement) => {
    sec.style.contentVisibility = "";
    sec.style.height = sec.dataset.themePrevHeight ?? "";
    delete sec.dataset.themePrevHeight;
    sec.removeAttribute(HIDDEN_SECTION_ATTR);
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
      releaseGuardRafId = 0;
      return;
    }
    unlockSection(locked[idx++]);
    if (idx < locked.length) {
      releaseGuardRafId = window.requestAnimationFrame(step);
    } else {
      releaseGuardRafId = 0;
    }
  };
  releaseGuardRafId = window.requestAnimationFrame(step);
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
