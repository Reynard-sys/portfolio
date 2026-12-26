import type { Hull, Vec } from "./types";

export const TAU = Math.PI * 2;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
export const angleTo = (a: Vec, b: Vec) => Math.atan2(b.y - a.y, b.x - a.x);
/** Shortest signed turn from `a` to `b`. */
export const turnTo = (a: number, b: number) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
export const along = (p: Vec, a: number, d: number): Vec => ({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
export const side = (p: Vec, a: number, forward: number, right: number): Vec => ({
  x: p.x + Math.cos(a) * forward - Math.sin(a) * right,
  y: p.y + Math.sin(a) * forward + Math.cos(a) * right,
});
/** Distance from a point to the keel line of a hull covering `share` of its length. */
export function keelDistance(h: Hull, x: number, y: number, share = 0.7) {
  const c = Math.cos(h.a);
  const s = Math.sin(h.a);
  const dx = x - h.x;
  const dy = y - h.y;
  const half = (h.length * share) / 2;
  const f = clamp(dx * c + dy * s, -half, half);
  return Math.hypot(dx - c * f, dy - s * f);
}
export function segmentDistance(p: Vec, a: Vec, b: Vec) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}
export function random(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), h | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
