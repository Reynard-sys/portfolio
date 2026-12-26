import type { Side } from "../core/bout";
import { Pen, blue, gold, paper, red, shape } from "../core/stage";

/** A move clock you can feel: a cord that burns toward whoever is on it. `k` runs 1 to 0. */
export function turnClock(c: Pen, x: number, y: number, w: number, k: number, side: Side, now: number, hot: boolean) {
  shape(c, "#3a2236", 3, () => c.roundRect(x - 2, y - 2, w + 4, 14, 7));
  if (k <= 0) return;
  const long = Math.max(14, w * k),
    from = side ? x + w - long : x,
    end = side ? from : from + long;
  shape(c, side ? blue : red, 0, () => c.roundRect(from, y, long, 10, 5));
  const r = (hot ? 17 : 11) + Math.sin(now * 40) * 2.5;
  for (const [size, tone, line] of [[r, gold, 3], [r * 0.5, paper, 0]] as const) shape(c, tone, line, () => spikes(c, end, y + 5, size, now * 9));
}
export function spikes(c: Pen, x: number, y: number, size: number, turn: number, points = 6, deep = 0.5) {
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + turn,
      q = i % 2 ? size * deep : size;
    if (i) c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    else c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
}
