import type { Pen } from "../cel";
import { unit } from "./taleArt";

/*
 * The film camera. A cut is a short list of layers standing at real distances from a lens that moves through them,
 * so a push, a crane or a whip pan slides near and far things apart by the right amounts without anyone placing them by hand.
 *
 * A layer at depth 0 is drawn at its own size when the lens is at z 0. Positive depth is further away.
 */
const FOCAL = 900;
export type View = {
  /** Where the lens is, and how far it has travelled into the picture. */
  x: number;
  y: number;
  z: number;
  /** A tilt of the head, in radians, and the length of the lens. */
  roll: number;
  zoom: number;
};
type Move = Partial<View>;
const still: View = { x: 0, y: 0, z: 0, roll: 0, zoom: 1 };

export const curves = {
  /** A steady dolly on rails. */
  rail: (u: number) => u,
  /** Leaves gently and arrives gently. */
  crane: (u: number) => u * u * (3 - 2 * u),
  /** Lands hard and settles, for a cut that begins in the middle of a move. */
  settle: (u: number) => 1 - (1 - u) ** 3,
  /** Hangs, then goes. */
  drop: (u: number) => u * u * u,
  /** Past the mark and back to it. */
  snap: (u: number) => {
    const v = 1 - u;
    return 1 - v * v * v * Math.cos(u * 5.4);
  },
} as const;
export type Curve = keyof typeof curves;

/** One stop on the way: when the lens gets there, in parts of the cut, and how it travels. */
export type Mark = readonly [at: number, move: Move, curve?: Curve];

export function viewAt(marks: readonly Mark[], u: number): View {
  let from: View = { ...still, ...marks[0][1] };
  let start = marks[0][0];
  for (let i = 1; i < marks.length; i++) {
    const [at, move, curve = "crane"] = marks[i];
    const to = { ...from, ...move };
    if (u < at) {
      const k = curves[curve](unit((u - start) / (at - start || 1)));
      return {
        x: from.x + (to.x - from.x) * k,
        y: from.y + (to.y - from.y) * k,
        z: from.z + (to.z - from.z) * k,
        roll: from.roll + (to.roll - from.roll) * k,
        zoom: from.zoom + (to.zoom - from.zoom) * k,
      };
    }
    from = to;
    start = at;
  }
  return from;
}

/** A blow lands and the frame gives once, downwards, and comes back. `since` is seconds after it. */
export function knocked(v: View, since: number, force: number): View {
  if (since < 0 || since > 0.5) return v;
  const u = since / 0.5;
  return { ...v, y: v.y - force * 9 * Math.sin(Math.PI * Math.sqrt(u)) * (1 - u) };
}

/** How large something at this depth looks. Zero once it is behind the lens. */
export function scaleAt(v: View, depth: number) {
  const away = FOCAL + depth - v.z;
  return away < FOCAL * 0.16 ? 0 : (FOCAL / away) * v.zoom;
}

/**
 * Draw one layer in its own plain coordinates: 0,0 is the middle of the frame when the lens is at rest.
 * The pen is moved, never the layer.
 */
export function layer(c: Pen, v: View, w: number, h: number, depth: number, draw: (scale: number) => void) {
  const s = scaleAt(v, depth);
  if (!s) return;
  c.save();
  c.translate(w / 2, h / 2);
  if (v.roll) c.rotate(v.roll);
  c.scale(s, s);
  c.translate(-v.x, -v.y);
  draw(s);
  c.restore();
}
