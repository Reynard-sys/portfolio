/* ============================================================================
   CHEST PROPORTIONS
   The page decides how big the board of warrants is; the chest is built to fit
   around it. Pure maths, shared by the model and its camera.
   ============================================================================ */

/** Camera height above the horizon while the chest stands open, in radians. */
export const OPEN_PITCH = (17 * Math.PI) / 180;
/** The lining is always this wide in world units; everything else follows. */
export const LINING_W = 4;
/** Wooden frame around the lining, and thickness of the chest walls. */
export const RIM = 0.16;

export interface ChestShape {
  /** Outer width, depth, body height and the rise of the barrel lid. */
  w: number;
  d: number;
  h: number;
  arch: number;
  liningD: number;
  /** Camera distance that keeps the front of the chest inside `maxFront`. */
  dist: number;
  /** Pixels per world unit at the lining. */
  ppu: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Builds the chest around the page: its lid lining matches the board of
 * warrants exactly, its front stays within `maxFront` pixels and its feet land
 * `bodyPx` below the board.
 */
export function shapeChest({
  boardW,
  boardH,
  maxFront,
  bodyPx,
}: {
  boardW: number;
  boardH: number;
  maxFront: number;
  bodyPx: number;
}): ChestShape {
  const ppu = Math.max(1, boardW) / LINING_W;
  const liningD = clamp(Math.max(1, boardH) / ppu, 1, 8);
  const w = LINING_W + RIM * 2;
  const d = liningD + RIM * 2;
  const sin = Math.sin(OPEN_PITCH);
  const cos = Math.cos(OPEN_PITCH);

  // Nearer things look bigger; stand back until the front face fits.
  const grow = clamp(maxFront / (w * ppu), 1.045, 1.25);
  const dist = (d * cos * grow) / (grow - 1);

  // Solve the body height that puts the feet at the bottom of the space.
  const drop = liningD / 2 + bodyPx / ppu;
  const above = RIM + liningD / 2 + d * sin;
  let h = 1;
  for (let i = 0; i < 6; i++) {
    const near = dist / (dist - d * cos + h * sin);
    h = clamp((drop / near - above) / cos, 0.7, 2.6);
  }
  return { w, d, h, arch: clamp(d * 0.47, 0.72, 1.5), liningD, dist, ppu };
}
