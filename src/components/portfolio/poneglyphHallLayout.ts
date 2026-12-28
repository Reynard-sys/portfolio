/* ============================================================================
   THE BURIED HALL: WHERE EVERYTHING STANDS
   Every stone's face is parallel to the screen and the camera never turns, so a
   face is always a plain rectangle on screen. That lets page elements lie on the
   stones with nothing but a move and a scale, and lets the stones on the page
   change places with the 3D ones without a jump.

   Lengths are in stone widths. Row 0 is nearest; each row stands further in
   and higher up. `f` is where the visitor stands, counted in rows.
   ============================================================================ */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HallLayout {
  view: { w: number; h: number };
  /** Stones side by side in a row. */
  per: 1 | 2;
  /** Size on screen of a stone you are standing at. */
  stone: { w: number; h: number };
  /** Height of a stone, in stone widths. */
  H: number;
  /** Where the middle of that stone lands, from the top of the screen. */
  midY: number;
  /** Focal length in pixels. */
  focal: number;
  /** Step up and distance in from one row to the next. */
  rise: number;
  run: number;
  /** Sideways distance of a stone from the middle of the hall. */
  aside: number;
  count: number;
  /** Rows of events. The uncarved stone stands alone in the row after them. */
  rows: number;
  /** Little height to spare, such as a phone on its side. */
  low: boolean;
}

/** Distance from the visitor to the stones they stand at. */
export const REACH = 2.9;
/** Depth of the stone cubes. */
export const DEEP = 0.62;
/** Glyph cells across a face, and its plain margin. */
export const CELLS = 10;
export const CELL = 0.086;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
export const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function layoutHall(view: { w: number; h: number }, count: number): HallLayout {
  const low = view.h < 520;
  const per = view.w >= 700 && view.w > view.h * 0.95 ? 2 : 1;
  const top = low ? 62 : per === 2 ? clamp(view.h * 0.15, 104, 190) : 128;
  const bottom = low ? 14 : 92;
  const room = Math.max(200, view.h - top - bottom);
  const gap = per === 2 ? clamp(view.w * 0.1, 72, 190) : 0;
  const w =
    per === 2
      ? Math.min(room * 1.15, 620, (view.w - gap - 48) / 2)
      : Math.min(440, view.w * 0.86, room * 1.3);
  const h = Math.min(room, Math.max(w * 1.02, 530));
  const H = h / w;
  return {
    view,
    per,
    stone: { w, h },
    H,
    midY: view.h - bottom - h / 2 - Math.max(0, (room - h) * 0.4),
    focal: REACH * w,
    rise: H * 0.5 + 0.17,
    run: 2.4,
    aside: per === 2 ? 0.5 + gap / w / 2 : 0.36,
    count,
    rows: Math.ceil(count / per),
    low,
  };
}

/** Middle of a stone's face. Index `count` is the uncarved stone at the end. */
export function seat(l: HallLayout, i: number) {
  const last = i >= l.count;
  const row = last ? l.rows : Math.floor(i / l.per);
  // An event left alone in its row stands in the middle of it
  const alone = last || (l.per === 2 && i === l.count - 1 && l.count % 2 === 1);
  const side = (l.per === 2 ? i : row) % 2 ? 1 : -1;
  return { row, x: alone ? 0 : side * l.aside, y: row * l.rise + l.H / 2, z: -row * l.run };
}

export function eye(l: HallLayout, f: number) {
  let x = 0;
  if (l.per === 1) {
    const a = clamp(Math.floor(f), 0, l.rows);
    const b = Math.min(l.rows, a + 1);
    x = mix(seat(l, a).x, seat(l, b).x, smooth(clamp(f - a, 0, 1)));
  }
  return { x, y: f * l.rise + l.H / 2, z: REACH - f * l.run };
}

/** How far a stone has gone into the floor to let the visitor by, 0 to 1. */
export const sunk = (row: number, f: number) => smooth(span(f - row, 0.05, 0.62));

/** A stone's face on screen, or null once it is beside or behind the visitor. */
export function faceOf(l: HallLayout, i: number, f: number): Rect | null {
  const at = seat(l, i);
  const from = eye(l, f);
  const d = from.z - at.z;
  if (d < 0.2) return null;
  const k = l.focal / d;
  const y = at.y - sunk(at.row, f) * (l.H + 0.1);
  return {
    x: l.view.w / 2 + (at.x - from.x) * k - k / 2,
    y: l.midY - (y - from.y) * k - (l.H * k) / 2,
    w: k,
    h: l.H * k,
  };
}

/** The place in the hall that fills a given rectangle on screen, seen from `f`. */
export function poseFor(l: HallLayout, r: Rect, f: number) {
  const from = eye(l, f);
  const d = l.focal / r.w;
  return {
    x: from.x + ((r.x + r.w / 2 - l.view.w / 2) * d) / l.focal,
    y: from.y - ((r.y + r.h / 2 - l.midY) * d) / l.focal,
    z: from.z - d,
    stretch: r.h / (r.w * l.H),
  };
}

/** Between two rectangles, with size changing at an even pace to the eye. */
export function between(a: Rect, b: Rect, t: number): Rect {
  const w = Math.exp(mix(Math.log(a.w), Math.log(b.w), t));
  const h = w * mix(a.h / a.w, b.h / b.w, t);
  return {
    x: mix(a.x + a.w / 2, b.x + b.w / 2, t) - w / 2,
    y: mix(a.y + a.h / 2, b.y + b.h / 2, t) - h / 2,
    w,
    h,
  };
}

/** Row to stop at after a pull from `start` to `f`, let go at `speed` rows a second. */
export function settle(l: HallLayout, start: number, f: number, speed: number) {
  const moved = f - start;
  const reach = moved + clamp(speed * 0.22, -0.6, 0.6);
  let to = Math.round(start + reach);
  if (to === start && Math.abs(reach) > 0.16) to = start + Math.sign(reach);
  return clamp(to, 0, l.rows);
}

/** Events standing in a row, as indexes. Empty at the uncarved stone. */
export function rowOf(l: HallLayout, row: number): number[] {
  const first = row * l.per;
  return Array.from({ length: l.per }, (_, i) => first + i).filter((i) => i < l.count);
}

/** Script rows on a face, and where the translation sits between them. */
export function faceLayout(l: HallLayout) {
  const rows = Math.max(3, Math.floor((l.H - 0.1) / CELL));
  const margin = (l.H - rows * CELL) / 2;
  const above = l.low ? 1 : 2;
  const below = l.low ? 0 : 1;
  // Wide stones keep a column of script on either side, like the ones on the page
  const beside = l.stone.w >= 540 ? 1 : 0;
  return {
    rows,
    margin,
    plate: {
      x: (1 - CELLS * CELL) / 2 + beside * CELL + (beside && 0.012),
      y: margin + above * CELL + 0.012,
      w: (CELLS - beside * 2) * CELL - (beside && 0.024),
      h: (rows - above - below) * CELL - 0.024,
    },
  };
}

/* ---- The way down ---- */

/** Seconds to go down, and back up. */
export const DOWN_S = 2.3;
export const UP_S = 1.35;
/** When the stones touch the floor of the hall. */
export const LANDING = 0.88;

/**
 * The way down at `t` (0 to 1). `wake`: script lit. `fall`: how far the ground has
 * passed. `ride`: page place to hall place. `hang`: height left to drop at the end.
 */
export function descent(t: number, i = 0) {
  const u = span(t, 0.13, 0.84);
  // Slow to break the turf, quick through the earth, gentle into the hall
  const fall = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
  const drop = span(t, LANDING - 0.075, LANDING);
  return {
    wake: smooth(span(t, 0, 0.13)),
    fall,
    ride: smooth(span(t, 0.2 + (i % 4) * 0.025, 0.74 + (i % 4) * 0.025)),
    hang: smooth(span(t, 0.12, 0.34)) * (1 - drop * drop),
  };
}
