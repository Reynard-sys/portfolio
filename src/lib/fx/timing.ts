export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0..1 across a window of time. */
export const beat = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
export const smooth = (t: number, from: number, to: number) => {
  const k = beat(t, from, to);
  return k * k * (3 - 2 * k);
};
export const outCubic = (k: number) => 1 - (1 - k) ** 3;
export const outExpo = (k: number) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));
/** Under-damped settle: overshoots, then rings out. `k` may run past 1. */
export const spring = (k: number, bounce = 5.2, decay = 5) =>
  k <= 0 ? 0 : 1 - Math.exp(-decay * k) * Math.cos(bounce * k);
export const outBack = (k: number, s = 1.7) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
