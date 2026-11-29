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

export function applyTheme(mode: ThemeMode): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = mode;
  document.documentElement.style.colorScheme =
    mode === "blackbeard" ? "dark" : "light";
  const barColor = mode === "blackbeard" ? "#08050e" : "#fcfbf8";
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    m.content = barColor;
  });
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota or private browsing errors
  }
  syncSakugaCanvasPalette(mode);
}
