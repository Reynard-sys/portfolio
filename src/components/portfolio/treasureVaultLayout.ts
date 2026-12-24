/* ============================================================================
   TREASURE VAULT LAYOUT
   Where every warrant lies once the chest fills the screen, and the timing
   curves that take it there. Pure functions, no DOM.
   ============================================================================ */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface Slot {
  x: number;
  y: number;
  w: number;
  h: number;
}

const MAX_CARD = { w: 400, h: 190 };

/**
 * Lays `n` warrants out so all of them fit one screen. When the last row would
 * be short, the first warrant takes the spare room instead of leaving a hole.
 */
export function layoutVault(
  n: number,
  view: { w: number; h: number },
  gap: number
): Slot[] {
  if (n < 1) return [];
  let best = { score: -1, cols: 1, rows: 1, span: 1, w: 0, h: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const spare = cols * rows - n;
    const span = rows > 1 && spare + 1 <= cols ? spare + 1 : 1;
    const cellW = (view.w - gap * (cols - 1)) / cols;
    const cellH = (view.h - gap * (rows - 1)) / rows;
    if (cellW <= 0 || cellH <= 0) continue;
    const w = Math.min(cellW, MAX_CARD.w, cellH * 2.3);
    const h = Math.min(cellH, MAX_CARD.h, w * 1.1);
    const score = w * h;
    if (score > best.score) best = { score, cols, rows, span, w, h };
  }
  const { cols, rows, span, w, h } = best;
  const left = (view.w - cols * w - (cols - 1) * gap) / 2;
  const top = (view.h - rows * h - (rows - 1) * gap) / 2;
  return Array.from({ length: n }, (_, i) => {
    const cell = i === 0 ? 0 : i + span - 1;
    return {
      x: left + (cell % cols) * (w + gap),
      y: top + Math.floor(cell / cols) * (h + gap),
      w: i === 0 ? span * w + (span - 1) * gap : w,
      h,
    };
  });
}

/** Slow out, slow in. Its inverse lets a finger scrub the same movement. */
export const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2;
export const easeInOutInverse = (y: number) =>
  y < 0.5 ? Math.cbrt(y / 4) : 1 - Math.cbrt((1 - y) * 2) / 2;

/** Part of a longer movement, as its own 0 to 1. */
export const span01 = (t: number, from: number, to: number) =>
  clamp((t - from) / (to - from), 0, 1);

/**
 * Lid travel for a movement of 0 to 1. It swings a little past its rest on the
 * way up. Run backwards, the same curve lifts first and then slams.
 */
export function lidSwing(t: number) {
  const k = span01(t, 0.1, 1) - 1;
  return k <= -1 ? 0 : 1 + 2.1 * k * k * k + 1.1 * k * k;
}
