/**
 * Lightweight shared constants split out from heavy canvas VFX modules so
 * ThemeProvider and SiteShell never pull thousands of lines of animation code
 * into the initial bundle before a user triggers a Gear or Theme transition.
 */

export const THEME_RUBBER_STAGE_ID = "theme-rubber-stage";
export const NIKA_RUBBER_FILTER_ID = "nika-rubber-warp-filter";

export const GEAR_ACTIVATION_DURATIONS = {
  gear2: 1480,
  gear3: 1180,
  gear4: 1520,
  gear5: 1280,
  armament: 720,
} as const;
