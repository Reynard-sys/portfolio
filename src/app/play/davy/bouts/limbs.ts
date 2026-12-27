import type { Cast } from "../core/cast";
import type { Pen } from "../core/stage";

/** Two connected bones terminating at the world-space grip supplied by the trial. */
export function limb(
  cast: Cast,
  c: Pen,
  id: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  { bend, wide }: { bend: number; wide: number },
) {
  const dx = x1 - x0,
    dy = y1 - y0;
  const d = Math.hypot(dx, dy) || 1;
  const elbowX = (x0 + x1) * 0.5 - (dy * bend) / d;
  const elbowY = (y0 + y1) * 0.5 + (dx * bend) / d;
  cast.limb(c, id, [x0, y0], [elbowX, elbowY], [x1, y1], wide);
}
