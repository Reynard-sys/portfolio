import { MASKS, MASK_BIAS, MASK_REACH, MASK_SIZE, MASK_STEP } from "./isleMasks";
import { ISLES, ROCKS, WORLD } from "./map";
import type { Isle, Vec } from "./types";

const CELL = 2;
const W = WORLD.width / CELL + 1;
const H = WORLD.height / CELL + 1;
/** Distances stop here. Nothing asks for more, and it bounds the work per rock. */
const FAR = 40;

/** Lower every cell near `at` to the distance `f` gives there. */
function carve(grid: Float32Array, at: Vec, reach: number, f: (x: number, y: number) => number) {
  const x0 = Math.max(0, Math.ceil((at.x - reach) / CELL));
  const x1 = Math.min(W - 1, Math.floor((at.x + reach) / CELL));
  const y0 = Math.max(0, Math.ceil((at.y - reach) / CELL));
  const y1 = Math.min(H - 1, Math.floor((at.y + reach) / CELL));
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      const d = f(i * CELL - at.x, j * CELL - at.y);
      if (d < grid[j * W + i]) grid[j * W + i] = d;
    }
}

/** Distance to the shore of one island around its centre, from its baked mask. */
function shore(isle: Isle) {
  const mask = Uint8Array.from(atob(MASKS[isle.id]), (c) => c.charCodeAt(0));
  const c = Math.cos(isle.turn);
  const s = Math.sin(isle.turn);
  const per = (MASK_SIZE - 1) / (MASK_REACH * 2);
  return (x: number, y: number) => {
    // Into model space (turn follows headings: clockwise from above), held to the edge of the mask
    const mx = (x * c + y * s) / isle.scale;
    const my = (y * c - x * s) / isle.scale;
    const hx = Math.min(MASK_REACH, Math.max(-MASK_REACH, mx));
    const hy = Math.min(MASK_REACH, Math.max(-MASK_REACH, my));
    const u = Math.min(MASK_SIZE - 1.001, (hx + MASK_REACH) * per);
    const v = Math.min(MASK_SIZE - 1.001, (hy + MASK_REACH) * per);
    const i = Math.floor(u);
    const k = Math.floor(v) * MASK_SIZE + i;
    const fu = u - i;
    const fv = v - Math.floor(v);
    const top = mask[k] + (mask[k + 1] - mask[k]) * fu;
    const low = mask[k + MASK_SIZE] + (mask[k + MASK_SIZE + 1] - mask[k + MASK_SIZE]) * fu;
    const inside = (top + (low - top) * fv) * MASK_STEP - MASK_BIAS;
    return (inside + Math.hypot(mx - hx, my - hy)) * isle.scale;
  };
}

function build() {
  const grid = new Float32Array(W * H).fill(FAR);
  for (const isle of ISLES) carve(grid, isle, MASK_REACH * 1.42 * isle.scale + FAR, shore(isle));
  for (const r of ROCKS) carve(grid, r, r.r + FAR, (x, y) => Math.sqrt(x * x + y * y) - r.r);
  return grid;
}
/** The raw grid, row by row from the north-west corner. The world's edge is not in it. */
export const LAND = { data: build(), width: W, height: H, cell: CELL } as const;

/** Units to the nearest shore: positive over water, negative on land. Outside the world is land. */
export function landDistance(x: number, y: number): number {
  const edge = Math.min(x, y, WORLD.width - x, WORLD.height - y);
  if (edge <= -FAR) return -FAR;
  const u = Math.min(W - 1.001, Math.max(0, x / CELL));
  const v = Math.min(H - 1.001, Math.max(0, y / CELL));
  const i = Math.floor(u);
  const j = Math.floor(v);
  const k = j * W + i;
  const g = LAND.data;
  const top = g[k] + (g[k + 1] - g[k]) * (u - i);
  const low = g[k + W] + (g[k + W + 1] - g[k + W]) * (u - i);
  return Math.min(top + (low - top) * (v - j), edge);
}

/** Unit vector pointing away from the nearest land. */
export function landNormal(x: number, y: number, out: Vec): Vec {
  const e = 1.5;
  const nx = landDistance(x + e, y) - landDistance(x - e, y);
  const ny = landDistance(x, y + e) - landDistance(x, y - e);
  const n = Math.hypot(nx, ny);
  // On a ridge between two shores any direction will do, as long as it is one
  out.x = n > 1e-4 ? nx / n : 1;
  out.y = n > 1e-4 ? ny / n : 0;
  return out;
}

/** True when a circle of radius `margin` can slide from a to b without touching land. */
export function clearLine(ax: number, ay: number, bx: number, by: number, margin: number): boolean {
  const length = Math.hypot(bx - ax, by - ay);
  const dx = (bx - ax) / (length || 1);
  const dy = (by - ay) / (length || 1);
  for (let t = 0; t < length; ) {
    const d = landDistance(ax + dx * t, ay + dy * t) - margin;
    if (d <= 0) return false;
    t += Math.max(d, 0.75);
  }
  return landDistance(bx, by) > margin;
}
