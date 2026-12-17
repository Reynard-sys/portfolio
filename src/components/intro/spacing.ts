import { clamp } from "./toonHelpers";

// Shape-preserving cubic Hermite interpolation. Share velocity across poses,
// but stop at reversals so a planted hand or heel can't overshoot its mark.
export function between(prev: number, a: number, b: number, next: number, k: number, before = 1, after = 1) {
  const delta = b - a;
  const slope = (v: number) => (v * delta <= 0 ? 0 : (2 * v * delta) / (v + delta));
  const start = slope((a - prev) / before);
  const end = slope((next - b) / after);
  return a + k * (start + k * (3 * delta - 2 * start - end + k * (start + end - 2 * delta)));
}

export function track(t: number, keys: [number, number][]) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1],
      b = keys[i];
    if (t > b[0]) continue;
    const prev = keys[i - 2] ?? a,
      next = keys[i + 1] ?? b;
    const dt = b[0] - a[0];
    return between(
      prev[1],
      a[1],
      b[1],
      next[1],
      (t - a[0]) / dt,
      (a[0] - prev[0]) / dt || 1,
      (next[0] - b[0]) / dt || 1,
    );
  }
  return keys[keys.length - 1][1];
}
export function smooth(t: number, from: number, to: number) {
  const k = clamp((t - from) / (to - from));
  return k * k * (3 - 2 * k);
}
