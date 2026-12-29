import * as THREE from "three";
import { Fittings, V, facing, patch } from "./goingMerry";
import {
  BAND, DECK, HALF_LENGTH, KEEL_Y, MAST_X, PAINT, detail, hullPoint, sides, stationAt,
} from "./foxLines";

const { cos, sin, PI } = Math;
const { lerp } = THREE.MathUtils;
const { cream, gold, crimson, crimsonDark, plum, plumDark, iron, ink, teak, teakLight, teakDark, mast, rope } = PAINT;
type Point = THREE.Vector3;
type Profile = [number, number][];
const up = () => V(0, 1);
const outward = (p: Point) => V(0.2 * p.x, 0, p.z);
const inward = (p: Point) => outward(p).negate();

// All the longitudinal sweeps share the same ribs, including the inside returns.
// Start the loop at the stem so both broadside highlights are uninterrupted.
function station(u: number) {
  return { s: cos(2 * PI * u), side: u < 0.5 ? 1 : -1 };
}

function shell(f: Fittings) {
  const cols = 2 * detail(64);
  const sweep = (color: number, profile: Profile, normal = outward) => {
    const rows = profile.length - 1;
    const g = patch(cols, rows, (u, v) => {
      const { s, side } = station(u);
      const [h, offset] = profile[Math.round(rows * v)];
      return hullPoint(s, h, side, offset);
    });
    facing(g, normal);
    // Average the two one-sided normals at the join of the closed sweep.
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i += cols + 1) {
      const a = V(0, 0).fromBufferAttribute(n, i).add(V(0, 0).fromBufferAttribute(n, i + cols)).normalize();
      n.setXYZ(i, a.x, a.y, a.z);
      n.setXYZ(i + cols, a.x, a.y, a.z);
    }
    f.add(g, color);
  };

  // Each board rolls back to the caulking. Joined edges share coordinates
  // even where the bilge turns almost horizontal beside the keel.
  function strakes(count: number, level: (t: number) => number, paint: number[], seam: number) {
    for (let i = 0; i < count; i++) {
      const a = level(i / count), b = level((i + 1) / count);
      const cut = (b - a) * 0.08;
      const face: Profile = [
        [a, 0], [a + cut * 0.72, 0.014], [a + cut * 1.8, 0.018],
        [b - cut * 2.8, 0.018], [b - cut * 1.72, 0.014], [b - cut, 0],
      ];
      sweep(paint[i % paint.length], face);
      sweep(seam, [[b - cut, 0], [b, 0]]);
    }
  }
  const garboard = 0.005;
  strakes(9, t => lerp(garboard, BAND.plum, t ** 1.42), [plum, 0x392633, 0x31202e, 0x362432], plumDark);
  sweep(plumDark, [[BAND.plum, 0], [BAND.gold, 0]]);
  strakes(5, t => lerp(BAND.gold, BAND.crimson, t), [crimson, 0xb21628, 0xbd1a2e, 0xb51629], crimsonDark);

  // Solid returns under the garboards and inside the bulwarks.
  const bottom = patch(cols / 2, 1, (u, v) => hullPoint(cos(PI * u), garboard, 2 * v - 1));
  // At both ends the quad has collapsed to a single triangle.
  bottom.setIndex(Array.from(bottom.index!.array.slice(3, -3)));
  f.add(facing(bottom, () => V(0, -1)), plumDark);
  sweep(crimsonDark, [[BAND.crimson, 0], [0.94, 0], [0.94, -0.16]]);
  f.add(facing(patch(cols, 1, (u, v) => {
    const { s, side } = station(u);
    const p = hullPoint(s, 0.94, side, -0.16);
    return p.setY(lerp(DECK.main - 0.11, p.y, v));
  }), inward), crimsonDark);

  // Rounded gold wale with a short rebate running inside both courses.
  const lo = BAND.plum, hi = BAND.gold;
  sweep(gold, [
    [lo, -0.052], [lo, 0.043], [lo + 0.003, 0.071], [lo + 0.01, 0.086],
    [hi - 0.01, 0.086], [hi - 0.003, 0.071], [hi, 0.043], [hi, -0.052],
  ]);
  sweep(gold, [[hi, -0.052], [lo, -0.052]], inward);

  // The cream cap overhangs both faces by about a palm. Split the sweep
  // on its flat lands to keep the fillets smooth around all four corners.
  const base = BAND.crimson, top = BAND.cap;
  sweep(cream, [
    [base, -0.08], [base, 0.043], [base + 0.004, 0.08], [base + 0.014, 0.094],
    [top - 0.014, 0.094], [top - 0.004, 0.08], [top, 0.043], [top, -0.08],
  ]);
  sweep(cream, [
    [top, -0.08], [top, -0.203], [top - 0.004, -0.24], [top - 0.014, -0.254],
    [base + 0.014, -0.254], [base + 0.004, -0.24], [base, -0.203], [base, -0.08],
  ], inward);
}

/** A post turned on the lathe, standing at `p`. */
export function turned(f: Fittings, p: Point, color: number, section: Profile, segments: number, axis = up()) {
  const points = section.map(([radius, h]) => new THREE.Vector2(radius, h));
  f.add(new THREE.LatheGeometry(points, detail(segments, 6))
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up(), axis))
    .translate(p.x, p.y, p.z), color);
}

function balustrade(f: Fittings, side: number) {
  // Measure along the sheer, not X, so the turned posts keep their pitch
  // round the shoulders. Allow for the newel radii at the two openings.
  const point = (a: number) => hullPoint(cos(a), 1, side, -0.053);
  const stop = (stern: boolean, gap: number) => {
    let a = 0, b = PI / 2;
    for (let i = 0; i < 16; i++) {
      const mid = (a + b) / 2;
      if (Math.abs(point(stern ? PI - mid : mid).z) < gap + 0.112) a = mid;
      else b = mid;
    }
    return stern ? PI - b : b;
  };
  const bow = stop(false, 0.55), stern = stop(true, 0.4);
  const rail = new THREE.CatmullRomCurve3(
    Array.from({ length: 65 }, (_, i) => point(lerp(bow, stern, i / 64))),
  );
  const count = Math.round(rail.getLength() / 0.4);
  const lift = 0.42;
  f.add(new THREE.TubeGeometry(rail, detail(72), 0.067, detail(10, 6)).translate(0, lift, 0), cream);
  for (let i = 0; i <= count; i++) {
    const p = rail.getPointAt(i / count);
    if (i === 0 || i === count) {
      const at = (h: number) => p.clone().add(V(0, h));
      f.rod(at(-0.09), at(0.499), cream, 0.109, 0.094, 14);
      f.rod(at(0.447), at(0.523), gold, 0.108, 0.108, 14);
      f.ball(at(0.519), cream, 0.093, 0.085, 0.093, 12);
    } else {
      turned(f, p, cream, [
        [0.078, -0.074], [0.078, 0.037], [0.058, 0.066], [0.049, 0.232],
        [0.057, 0.319], [0.074, 0.349], [0.058, 0.401], [0.048, 0.423],
      ], 9);
    }
  }
}

// Clip parallel planks to a common plan, so the outer boards shorten at the
// ends instead of converging into a fan. The dark subdeck fills every seam.
function clip(plan: Point[], axis: "x" | "z", bound: number, dir: number) {
  const result: Point[] = [];
  for (let i = 0; i < plan.length; i++) {
    const a = plan[i], b = plan[(i + 1) % plan.length];
    const da = (a[axis] - bound) * dir, db = (b[axis] - bound) * dir;
    if (da >= 0) result.push(a);
    if (da * db < 0) result.push(a.clone().lerp(b, da / (da - db)));
  }
  return result;
}

function board(f: Fittings, plan: Point[], y: number, thickness: number, color: number) {
  if (plan.length < 3) return;
  const shape = new THREE.Shape(plan.map(p => new THREE.Vector2(p.x, p.z)));
  for (const dir of sides) {
    const face = new THREE.ShapeGeometry(shape).rotateX(PI / 2).translate(0, dir > 0 ? y : y - thickness, 0);
    f.add(facing(face, () => V(0, dir)), color);
  }
  const center = plan.reduce((a, b) => a.add(b), V(0, 0)).divideScalar(plan.length);
  f.add(facing(patch(plan.length, 1, (u, v) => {
    const p = plan[Math.round(u * plan.length) % plan.length];
    return V(p.x, y - v * thickness, p.z);
  }), p => V(p.x - center.x, 0, p.z - center.z)), color);
}

function decks(f: Fittings) {
  const n = detail(112);
  function plan(inset: number) {
    return Array.from({ length: n }, (_, i) => {
      const { s, side } = station(i / n);
      return hullPoint(s, 1, side, -inset);
    });
  }
  const bed = plan(0.099), boards = plan(0.117);
  for (const [a, b, y] of [
    [-HALF_LENGTH, DECK.aftX - 0.025, DECK.aft],
    [DECK.aftX - 0.055, DECK.foreX + 0.055, DECK.main],
    [DECK.foreX + 0.025, HALF_LENGTH, DECK.fore],
  ]) {
    const span = (outline: Point[], lap = 0) => clip(clip(outline, "x", a - lap, 1), "x", b + lap, -1);
    board(f, span(bed, 0.024), y - 0.019, 0.144, teakDark);
    const area = span(boards);
    for (let i = -8; i <= 8; i++) {
      const z = i * 0.224;
      const plank = clip(clip(area, "z", z - 0.105, 1), "z", z + 0.105, -1);
      board(f, plank, y, 0.071, [teakLight, 0xbf8049, 0xd29057, 0xc3854e, 0xca854d][(i + 8) % 5]);
    }
  }
  for (const dir of sides) {
    const x = dir > 0 ? DECK.foreX : DECK.aftX;
    const y = dir > 0 ? DECK.fore : DECK.aft;
    const w = hullPoint(stationAt(x), 1, 1).z - 0.071;
    const rise = y - DECK.main;
    const at = (d: number, h: number, z = 0) => V(x + dir * d, DECK.main + h, z);

    // A solid waterway bridges the raised landing and the low part of the
    // cap at each break. Its square ends are housed in the cream nosing.
    const limit = Math.acos((Math.abs(x) + 0.04) / HALF_LENGTH);
    const section: Profile = [
      [-0.068, -0.117], [-0.068, 0.014], [-0.092, 0.037], [-0.257, 0.037],
      [-0.284, 0.014], [-0.284, -0.117], [-0.068, -0.117],
    ];
    const edge = patch(detail(56), section.length - 1, (u, v) => {
      const [offset, h] = section[Math.round(v * (section.length - 1))];
      return hullPoint(dir * cos((2 * u - 1) * limit), 1, u < 0.5 ? -1 : 1, offset).setY(y + h);
    });
    f.add(facing(edge, p => V(0, p.y - y + 0.05)), teak);

    f.box(at(0.061, rise / 2 - 0.066), mast, 0.184, rise + 0.053, w * 2);
    f.box(at(0.004, rise - 0.043), cream, 0.22, 0.205, w * 2 + 0.044);
    f.rod(at(-0.087, rise - 0.01, -w + 0.064), at(-0.087, rise - 0.01, w - 0.064), cream, 0.054);
    f.box(at(-0.037, 0.023), teakDark, 0.095, 0.139, w * 2 - 0.04);
    for (let i = -2; i <= 2; i++) {
      f.box(at(-0.021, 0.231, i * 0.263), i % 2 ? teak : teakLight, 0.098, 0.355, 0.235);
      f.box(at(-0.062, 0.245, i * 0.263), teak, 0.094, 0.24, 0.168);
    }
    for (const side of sides) {
      const stair = (t: number, h: number, z = 0) => at(-0.77 + t * 0.76, h, side * (1.085 + z));
      for (let i = 0; i < 4; i++) {
        const t = (i + 0.5) / 4, h = rise * (i + 1) / 5;
        const foot = -0.092 - 0.015 * i, top = h - 0.025;
        f.box(stair(t, (foot + top) / 2), i % 2 ? teak : mast, 0.263, top - foot, i % 2 ? 0.676 : 0.648);
        f.box(stair(t - 0.044, h - 0.036), teakLight, 0.244, 0.072, 0.787);
      }
      for (const z of [-0.345, 0.345]) {
        const hand = (t: number) => stair(t, 0.37 + rise * t, z);
        f.rod(hand(0), hand(1), cream, 0.042);
        for (const [t, base] of [[0, -0.049], [0.5, rise / 2 - 0.1], [1, rise - 0.085]]) {
          f.rod(stair(t, base, z), hand(t), cream, 0.048, 0.036);
          if (t !== 0.5) f.ball(hand(t), cream, 0.064);
        }
      }
    }
  }
}

// The axis is normal to the actual plank at the centre of the port. The
// socket passes through the seams, with the bore set back behind both lips.
function gunPort(f: Fittings, s: number, side: number) {
  const h = (BAND.gold + BAND.crimson) / 2;
  const point = (ds: number, dh: number) => hullPoint(s + ds, h + dh, side);
  const along = point(0.001, 0).sub(point(-0.001, 0));
  const rise = point(0, 0.001).sub(point(0, -0.001));
  const axis = along.cross(rise).normalize().multiplyScalar(side);
  const p = point(0, 0);
  const at = (d: number) => p.clone().addScaledVector(axis, d);
  f.rod(at(-0.081), at(0.054), ink, 0.302, 0.285, 28);
  turned(f, p, gold, [
    [0.328, -0.079], [0.336, 0.072], [0.331, 0.117], [0.31, 0.148],
    [0.277, 0.159], [0.249, 0.15], [0.228, 0.124], [0.225, 0.094],
    [0.225, 0.013],
  ], 32, axis);
  turned(f, p, iron, [
    [0.169, 0.006], [0.134, 0.089], [0.126, 0.122], [0.117, 0.137],
    [0.081, 0.137], [0.073, 0.12], [0.073, 0.012],
  ], 24, axis);
  turned(f, p, gold, [
    [0.112, 0.082], [0.14, 0.104], [0.142, 0.134], [0.129, 0.149],
    [0.102, 0.149], [0.096, 0.106],
  ], 24, axis);
}

function keel(f: Fittings) {
  // The flat keel covers the entire narrow opening between the garboards.
  f.box(V(0, KEEL_Y + 0.067), teak, 6.43, 0.134, 0.334);
  for (const dir of sides) {
    const points = [V(dir * 2.97, KEEL_Y + 0.138)];
    for (let i = 1; i <= 16; i++) {
      const h = 0.411 * (i / 16) ** 2;
      const p = hullPoint(dir, h, 1, 0.024);
      p.y = KEEL_Y + Math.hypot(0.138, p.y - KEEL_Y);
      points.push(p);
    }
    // Turn into the apron under the wale, well below the raised decks.
    points.push(hullPoint(dir, 0.456, 1, -0.027), hullPoint(dir, 0.485, 1, -0.246));
    f.curve(points, teak, 0.126, 40);
  }

  // Raked rudder stock, a heel timber running forward into the keel,
  // and a broad paddle with two through-straps and iron pintles.
  const stock = (y: number) => V(-4.294 - 0.155 * y, y);
  f.rod(stock(-1.188), stock(0.58), mast, 0.127, 0.143, 14);
  f.rod(stock(-1.064), V(-3.09, -1.153), teak, 0.113, 0.092, 12);
  const rake = Math.atan(0.155);
  const paddle = (back: number, y: number, z = 0) => stock(y).add(V(-back, 0, z));
  for (let i = 0; i < 6; i++) {
    const y = -1.029 + 0.234 * i;
    const w = [0.712, 0.799, 0.89, 0.821, 0.769, 0.522][i];
    f.add(new THREE.BoxGeometry(w, 0.28, 0.176 + 0.029 * (i % 2))
      .rotateZ(rake).translate(...paddle(w / 2 + (i % 2 ? 0.05 : 0.022), y).toArray()), i % 2 ? teak : 0xa66236);
  }
  for (const y of [-0.794, -0.091]) {
    f.rod(stock(y - 0.093), stock(y + 0.093), iron, 0.158, 0.158, 12);
    f.box(paddle(0.284, y), iron, 0.94, 0.123, 0.254);
    for (const back of [0.17, 0.624]) {
      f.rod(paddle(back, y, -0.15), paddle(back, y, 0.15), iron, 0.042);
    }
  }
}

function anchor(f: Fittings, side: number) {
  const s = 0.66;
  const foot = hullPoint(s, 1, side);
  const along = hullPoint(s + 0.001, 1, side).sub(hullPoint(s - 0.001, 1, side)).setY(0).normalize();
  const axis = along.clone().cross(up()).multiplyScalar(side);
  const at = (x: number, y: number, d = 0.32) =>
    foot.clone().addScaledVector(along, x).addScaledVector(axis, d).add(V(0, y - 0.265));

  // The eye seats over the cathead, captive behind the brass end stop.
  f.rod(at(0, 0.062, -0.091), at(0, 0.062, 0.448), mast, 0.119, 0.087, 10);
  f.rod(at(0, 0.062, 0.371), at(0, 0.062, 0.476), gold, 0.147, 0.135, 12);
  f.add(new THREE.TorusGeometry(0.122, 0.044, detail(8, 5), detail(20, 12))
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), axis))
    .translate(...at(0, 0).toArray()), iron);
  f.rod(at(0, -0.106), at(0, -1.031), iron, 0.052, 0.071, 12);
  f.rod(at(-0.3, -0.29), at(0.3, -0.29), iron, 0.055);
  f.rod(at(0, -0.219), at(0, -0.363), gold, 0.079, 0.079, 10);
  f.ball(at(0, -1.014), iron, 0.092);
  const arm = (d: number) => [at(d * 0.21, -0.945), at(d * 0.327, -0.842), at(d * 0.355, -0.756)];
  f.curve([...arm(-1).reverse(), at(0, -1.012), ...arm(1)], iron, 0.052, 20);
  for (const d of sides) {
    f.ball(at(d * 0.289, -0.29), iron, 0.07);
    const root = at(d * 0.355, -0.756);
    // Forged, spade-shaped flukes flattened across the local tangent plane.
    const tip = at(d * 0.417, -0.534);
    const y = tip.clone().sub(root).normalize();
    const basis = new THREE.Matrix4().makeBasis(y.clone().cross(axis), y, axis);
    f.add(new THREE.CylinderGeometry(0.013, 0.125, 0.29, detail(8, 6))
      .scale(1, 1, 0.77).applyMatrix4(basis).translate(...root.clone().lerp(tip, 0.403).toArray()), iron);
  }
}

function hatch(f: Fittings) {
  const at = (x: number, y: number, z: number) => V(MAST_X + 0.848 + x, DECK.main + y, z);
  f.box(at(0, 0.011, 0), teakDark, 0.922, 0.128, 1.056);
  f.box(at(0, 0.064, 0), ink, 0.81, 0.074, 0.97);
  for (const side of sides) {
    f.box(at(0.384 * side, 0.095, 0), mast, 0.112, 0.166, 1.102);
    f.box(at(0, 0.062, 0.462 * side), teak, 0.748, 0.204, 0.099);
    for (const d of sides) {
      f.rod(at(0.387 * side, 0.134, d * 0.464), at(0.387 * side, 0.199, d * 0.464), gold, 0.033);
    }
  }
  for (let i = -2; i <= 2; i++) f.box(at(i * 0.112, 0.103, 0), teak, 0.04, 0.092, 0.913);
  for (let i = -3; i <= 3; i++) f.box(at(0, 0.089, i * 0.105), teakLight, 0.711, 0.092, 0.043);
}

function coil(f: Fittings, x: number, z: number, angle: number) {
  const at = (a: number, r: number, h: number) => V(x + cos(a) * r, DECK.main + h, z + sin(a) * r);
  const points = Array.from({ length: 49 }, (_, i) =>
    at(angle + i * PI / 6, 0.066 + i * 0.0048, i === 0 ? -0.062 : 0.008));
  points.push(at(angle + 0.39, 0.286, 0.054), at(angle + 0.63, 0.221, 0.064),
    at(angle + 0.77, 0.173, -0.058));
  f.curve(points, rope, 0.042, 84);
}

function barrels(f: Fittings) {
  for (const x of [-0.417, 0.159]) {
    const at = (h: number, z = 0) => V(x, DECK.main + h, 1.36 + z);
    turned(f, at(0), teak, [
      [0.201, -0.058], [0.226, 0.062], [0.251, 0.25], [0.245, 0.411],
      [0.211, 0.557], [0.168, 0.557], [0.168, 0.465],
    ], 16);
    f.rod(at(0.46), at(0.526), teakLight, 0.196, 0.196, 16);
    for (const [h, r] of [[0.065, 0.249], [0.448, 0.255]]) {
      f.rod(at(h - 0.033), at(h + 0.033), iron, r, r, 16);
    }
    f.rod(at(0.488, 0.087), at(0.544, 0.087), mast, 0.035);
    for (const d of sides) {
      const lash = (dx: number, h: number, z: number) => at(h, z).add(V(d * dx, 0));
      f.curve([
        lash(0.215, 0.257, 0.46), lash(0.253, 0.318, 0.055),
        lash(0.231, 0.296, -0.107), lash(0.147, 0.272, -0.211),
        lash(0, 0.219 + d * 0.012, -0.249), lash(-0.16, 0.158, -0.19),
        lash(-0.223, 0.081, -0.109), lash(-0.211, -0.076, -0.073),
      ], rope, 0.036, 24);
    }
  }
}

function deckGear(f: Fittings) {
  const foot = (h: number) => V(MAST_X, DECK.main + h);
  f.rod(foot(-0.09), foot(0.079), mast, 0.364, 0.342, 28);
  f.rod(foot(0.034), foot(0.135), gold, 0.318, 0.305, 28);
  f.rod(foot(0.095), foot(0.208), teakDark, 0.273, 0.242, 24);
  hatch(f);
  barrels(f);
  coil(f, -0.406, -1.174, -1.2);
  coil(f, 0.665, -0.777, 1.71);

  // Keep the capstan below the bow rail and the camera's sight line.
  const p = (h: number) => V(2.7, DECK.fore + h);
  f.rod(p(-0.058), p(0.063), iron, 0.246, 0.224, 20);
  f.rod(p(0.019), p(0.277), mast, 0.168, 0.123, 16);
  f.rod(p(0.19), p(0.298), teak, 0.191, 0.204, 20);
  f.rod(p(0.248), p(0.329), gold, 0.219, 0.212, 20);
  f.rod(p(0.26), p(0.353), mast, 0.164, 0.154, 20);
  for (const a of [0.44, 0.44 + PI / 2]) {
    const handle = (r: number) => p(0.213).add(V(cos(a) * r, 0, sin(a) * r));
    f.rod(handle(-0.332), handle(0.332), teakLight, 0.032);
  }
}

export function buildFoxHull(f: Fittings, glass: Fittings): void {
  void glass;
  shell(f);
  keel(f);
  for (const side of sides) {
    balustrade(f, side);
    for (const s of [-0.52, -0.2, 0.12, 0.42]) gunPort(f, s, side);
    anchor(f, side);
  }
  decks(f);
  deckGear(f);
}
