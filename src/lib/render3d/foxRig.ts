import * as THREE from "three";
import { Fittings, V, facing, patch } from "./goingMerry";
import { DECK, MAST_X, PAINT, detail, hullPoint, sides } from "./foxLines";

/* ============================================================================
   RIG OF THE FOX SHIP
   One mast, one great crimson sail and a swallowtail flag. The tails stand
   where another ship would carry her mizzen.
   ============================================================================ */

const { sin, cos, PI, abs } = Math;
const { lerp } = THREE.MathUtils;

const YARD_Y = 8.2;
const YARD_HALF = 3.72;
const SAIL_HALF = 3.42;
const DROP = 4.5;
const GORES = 12;
const NEST_Y = 8.92;
const TOP = 10.95;

/** The yard is braced a little round, so the emblem looks out over the bow quarter. */
const yard = (z: number) => V(MAST_X + 0.3 - 0.13 * z, YARD_Y - 0.012 * z * z, z);

/** Point on the mainsail; `fill` swells it with the wind. */
export function sailPoint(u: number, v: number, fill = 1): THREE.Vector3 {
  const w = 1 - 2 * u;
  const belly = sin(PI * v ** 0.85);
  const p = yard(w * SAIL_HALF * (1 + 0.07 * belly - 0.1 * v ** 4));
  const flute = 1 - cos(2 * PI * GORES * u);
  p.x += 0.05 + fill * (1.42 * belly * (1 - 0.42 * w * w) + 0.5 * v * (1 - w * w)) + 0.018 * flute * (1 - 0.6 * belly);
  // Hem: a high arch over the foredeck, cut in shallow scallops
  p.y -= 0.14 + DROP * v + 0.03 * flute * (1 - v) ** 4;
  p.y += (0.78 * (1 - w * w) + 0.17 * abs(sin(PI * 6 * u)) ** 0.8) * v ** 5;
  return p;
}

export function sailGeometry(): THREE.BufferGeometry {
  return facing(patch(GORES * detail(7), detail(34, 12), (u, v) => sailPoint(u, v)), () => V(1, 0));
}

/** Ends of the yard, port then starboard. */
export const YARD_TIPS = sides.map((s) => yard(s * YARD_HALF));
/** Heights and width a scene needs to frame the sail. */
export const RIG = { yard: YARD_Y, clew: YARD_Y - DROP - 0.3, top: TOP + 0.2, width: 2 * YARD_HALF + 0.5 } as const;

/** Where the rig meets the ship that carries it. */
export interface RigFit {
  /** Foot of the mast. */
  foot: number;
  /** Deck end of the shrouds, from the aftermost (0) to the foremost (1). */
  shroud: (u: number, side: number) => THREE.Vector3;
  /** Foot of the iron strap that holds each shroud to the hull. */
  strap: (u: number, side: number) => THREE.Vector3;
  /** Where the sheet and the brace are made fast. */
  cleat: (side: number) => THREE.Vector3;
  quarter: (side: number) => THREE.Vector3;
}

const ownHull: RigFit = {
  foot: DECK.main - 0.4,
  shroud: (u, s) => hullPoint(lerp(-0.26, 0.02, u), 0.955, s, 0.1),
  strap: (u, s) => hullPoint(lerp(-0.26, 0.02, u), 0.8, s, 0.012),
  cleat: (s) => hullPoint(-0.1, 1, s, -0.02),
  quarter: (s) => hullPoint(-0.62, 1, s, -0.02),
};

/** `bent: false` leaves out every line that is made fast to the sail. */
export function buildFoxRig(f: Fittings, bent = true, fit = ownHull) {
  const mast = (y: number) => V(MAST_X, y);
  f.rod(mast(fit.foot), mast(NEST_Y + 0.5), PAINT.mast, 0.25, 0.135, detail(24, 10));
  f.rod(mast(NEST_Y + 0.4), mast(TOP), PAINT.mast, 0.075, 0.05, detail(14, 7));
  f.ball(mast(TOP + 0.05), PAINT.gold, 0.125, 0.125, 0.125, 20);
  f.rod(mast(TOP - 0.1), mast(TOP - 0.02), PAINT.gold, 0.085, 0.085, 14);
  const girth = (y: number) => lerp(0.25, 0.135, (y - DECK.main + 0.4) / (NEST_Y + 0.9 - DECK.main));
  for (const y of [2.5, 3.4, 5.3, 6.9]) {
    for (const d of [0, 0.075, 0.15])
      f.rod(mast(y + d), mast(y + d + 0.07), PAINT.rope, girth(y) + 0.028, girth(y) + 0.028, detail(18, 8));
  }
  for (const y of [2.05, 7.55]) {
    f.rod(mast(y), mast(y + 0.13), PAINT.gold, girth(y) + 0.045, girth(y) + 0.045, detail(24, 10));
  }

  // Yard, its gold ferrules and the parrel that holds it to the mast
  const spar = Array.from({ length: 13 }, (_, i) => yard(lerp(-YARD_HALF, YARD_HALF, i / 12)));
  f.curve(spar, PAINT.mast, 0.115, 36);
  for (const s of sides) {
    const tip = yard(s * YARD_HALF);
    const out = tip.clone().sub(yard(s * (YARD_HALF - 0.1))).normalize();
    f.rod(tip.clone().addScaledVector(out, -0.22), tip.clone().addScaledVector(out, 0.05), PAINT.gold, 0.15, 0.15, 20);
    f.ball(tip.clone().addScaledVector(out, 0.09), PAINT.gold, 0.16, 0.16, 0.16, 20);
  }
  f.rod(mast(YARD_Y - 0.16), mast(YARD_Y + 0.16), PAINT.gold, 0.21, 0.21, detail(24, 10));
  f.rod(mast(YARD_Y), yard(0).add(V(0.05, 0)), PAINT.iron, 0.12, 0.12, 14);
  for (let i = 0; i <= GORES; i++) {
    const u = i / GORES;
    const z = (1 - 2 * u) * SAIL_HALF;
    f.rod(yard(z - 0.035), yard(z + 0.035), PAINT.rope, 0.135, 0.135, 12);
    if (bent) f.rod(yard(z), sailPoint(u, 0.012), PAINT.rope, 0.026, 0.026, 6);
  }
  // Bolt rope round the cloth
  const edge = (path: (t: number) => THREE.Vector3, n: number) =>
    f.curve(Array.from({ length: n + 1 }, (_, i) => path(i / n)), PAINT.gold, 0.026, n);
  if (bent) {
    edge((t) => sailPoint(0, t), 28);
    edge((t) => sailPoint(1, t), 28);
    edge((t) => sailPoint(t, 1), 72);
  }

  // Crow's nest: a planked tub with a floor, thick rim and iron hoops
  const tub = (a: number, y: number, r: number) => V(MAST_X + r * cos(a), y, r * sin(a));
  const staves = 14;
  f.rod(mast(NEST_Y - 0.42), mast(NEST_Y), PAINT.mast, 0.16, 0.44, detail(24, 10));
  f.rod(mast(NEST_Y - 0.03), mast(NEST_Y + 0.05), PAINT.teakDark, 0.5, 0.51, detail(28, 12));
  for (let i = 0; i < staves; i++) {
    const a = (i / staves) * PI * 2;
    const span = ((PI * 2) / staves) * 0.94;
    for (const [inner, r0, r1] of [[false, 0.5, 0.66], [true, 0.43, 0.59]] as const)
      f.add(
        facing(
          patch(3, 1, (u, v) => tub(a + (u - 0.5) * span, NEST_Y + 0.56 * v, lerp(r0, r1, v))),
          (p) => V(p.x - MAST_X, 0, p.z).multiplyScalar(inner ? -1 : 1)
        ),
        i % 2 ? PAINT.teak : PAINT.teakLight
      );
  }
  f.add(facing(patch(detail(40, 14), 1, (u, v) => tub(u * PI * 2, NEST_Y + 0.02 + 0.52 * v, lerp(0.485, 0.635, v))), (p) => V(p.x - MAST_X, 0, p.z)), PAINT.teakDark);
  const hoop = (y: number, r: number, t: number, color: number) =>
    f.add(new THREE.TorusGeometry(r, t, detail(10, 5), detail(44, 16)).rotateX(PI / 2).translate(MAST_X, y, 0), color);
  hoop(NEST_Y + 0.57, 0.625, 0.068, PAINT.cream);
  hoop(NEST_Y + 0.02, 0.505, 0.05, PAINT.cream);
  hoop(NEST_Y + 0.3, 0.585, 0.022, PAINT.iron);

  // Shrouds and ratlines run to chainplates bolted outside the cap rail
  for (const s of sides) {
    const foot = (u: number) => fit.shroud(u, s);
    const head = (u: number) => V(MAST_X - 0.16 + u * 0.13, NEST_Y - 0.36, s * 0.16);
    for (let i = 0; i < 4; i++) {
      const p = foot(i / 3);
      f.rod(p, head(i / 3), PAINT.rope, 0.026, 0.02, 6);
      f.ball(p, PAINT.iron, 0.085, 0.085, 0.085, 12);
      f.rod(p, fit.strap(i / 3, s), PAINT.iron, 0.038, 0.038, 8);
      f.ball(p.clone().lerp(head(i / 3), 0.075), PAINT.teakDark, 0.07, 0.085, 0.07, 10);
    }
    for (let i = 3; i < 25; i++) f.rod(foot(0).lerp(head(0), i / 27), foot(1).lerp(head(1), i / 27), PAINT.rope, 0.016, 0.016, 5);
    // Sheets from the clews to cleats on the rail, and a brace from each yardarm
    const cleat = fit.cleat(s);
    if (bent) {
      const clew = sailPoint(s > 0 ? 0 : 1, 0.995);
      f.rod(clew, cleat, PAINT.rope, 0.028, 0.028, 6);
      f.ball(clew, PAINT.gold, 0.07, 0.07, 0.07, 12);
    }
    f.ball(cleat, PAINT.iron, 0.08, 0.06, 0.08, 10);
    const quarter = fit.quarter(s);
    f.rod(yard(s * (YARD_HALF - 0.3)), quarter, PAINT.rope, 0.018, 0.018, 5);
    f.ball(quarter, PAINT.iron, 0.07, 0.055, 0.07, 10);
  }
}

const FLAG = { w: 2.35, h: 1.25, y: TOP - 0.16 };

/** Swallowtail flag flying aft from the masthead, `phase` radians into its ripple. */
export function flagPoint(u: number, v: number, phase = 0): THREE.Vector3 {
  const { w, h, y } = FLAG;
  const notch = 0.36 * u ** 4 * (1 - abs(v * 2 - 1)) * w;
  const loose = u ** 0.8;
  return V(
    MAST_X - 0.03 - w * u + notch,
    y - h * (v * (1 - 0.1 * u) + 0.05 * u) - 0.06 * loose * sin(u * 5.2 - phase),
    w * loose * (0.085 * sin(u * PI * 2.1 - phase + v * 0.5) - 0.1 * u)
  );
}

export const flagGrid = () => [detail(28, 12), detail(10, 5)] as const;
