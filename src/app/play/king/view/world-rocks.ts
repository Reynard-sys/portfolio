import * as THREE from "three";
import { random } from "../sim/math";
import { GATES } from "../sim/map";
import type { Rock, SeaId } from "../sim/types";
import { FX, Pile } from "./world-mesh";

const TAU = Math.PI * 2;
type Rand = () => number;
type Plane = [x: number, y: number, z: number, d: number];
const C = (hex: number) => new THREE.Color(hex);
const M = new THREE.Matrix4();
const E = new THREE.Euler();
const Q = new THREE.Quaternion();
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Place, turn and scale. Reuses one matrix, so apply it before asking for the next. */
export const place = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
  M.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, "YXZ")), V(sx, sy, sz));

/** What is left of a big box after cutting it with planes: a clean chiselled block. */
function carve(planes: Plane[], size = 4): THREE.BufferGeometry {
  let faces: number[][][] = [];
  const s = size;
  for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]])
    for (const q of [-1, 1]) {
      const face = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
        const p = [0, 0, 0];
        p[a] = q * s;
        p[b] = u * s * q;
        p[c] = v * s;
        return p;
      });
      faces.push(face);
    }
  for (const [nx, ny, nz, d] of planes) {
    const side = (p: number[]) => p[0] * nx + p[1] * ny + p[2] * nz - d;
    const next: number[][][] = [];
    const rim: number[][] = [];
    for (const f of faces) {
      const kept: number[][] = [];
      f.forEach((p, i) => {
        const r = f[(i + 1) % f.length];
        const [a, b] = [side(p), side(r)];
        if (a <= 0) kept.push(p);
        if (a <= 0 !== b <= 0) {
          const t = a / (a - b);
          const m = p.map((v, k) => v + (r[k] - v) * t);
          kept.push(m);
          rim.push(m);
        }
      });
      if (kept.length > 2) next.push(kept);
    }
    if (rim.length > 2) {
      // Order the cut around its middle
      const mid = [0, 1, 2].map((k) => rim.reduce((q, p) => q + p[k], 0) / rim.length);
      const n = V(nx, ny, nz).normalize();
      const u = Math.abs(n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
      const x = u.clone().cross(n).normalize();
      const y = n.clone().cross(x);
      const turn = (p: number[]) => {
        const o = V(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]);
        return Math.atan2(o.dot(y), o.dot(x));
      };
      rim.sort((p, r) => turn(p) - turn(r));
      next.push(rim.filter((p, i) => { const r = rim[(i + 1) % rim.length]; return Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]) > 1e-4; }));
    }
    faces = next;
  }
  const pos: number[] = [];
  for (const f of faces) for (let i = 2; i < f.length; i++) pos.push(...f[0], ...f[i - 1], ...f[i]);
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
}
/** Upright block about 1 wide and 1 high standing on y = 0, `lean` 0 to 1 tilts its top. */
function block(r: Rand, sides: number, { taper = 0.16, bevel = 0.2, lean = 0.2 } = {}) {
  const planes: Plane[] = [];
  const off = r() * TAU;
  for (let i = 0; i < sides; i++) {
    const a = off + ((i + (r() - 0.5) * 0.55) / sides) * TAU;
    const slope = taper * (0.5 + r());
    const reach = 0.86 + r() * 0.16;
    planes.push([Math.cos(a), slope, Math.sin(a), reach]);
    if (r() < 0.75) planes.push([Math.cos(a + 0.2), 1.1 + r() * 0.5, Math.sin(a + 0.2), reach * 0.94 + 1.1 - bevel * (0.6 + r())]);
  }
  const t = r() * TAU;
  planes.push([Math.cos(t) * lean, 1, Math.sin(t) * lean, 1]);
  planes.push([0, -1, 0, 0.25]);
  return carve(planes);
}
/** Rounded clump, for leaves and clouds. */
export function lump(detail: number, k = 0.13, seed = 0) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)];
    const q = 1 + k * Math.sin(x * 4.5 + y * 3 + 1 + seed) * Math.sin(y * 4 + z * 4.5 + seed * 2) + k * 0.6 * Math.sin(z * 6.5 + x * 5.5 + seed);
    a.setXYZ(i, x * q, Math.max(y * q, -0.72), z * q);
  }
  return g;
}
/** Bent, tapering limb through some points. */
function limb(points: THREE.Vector3[], r0: number, r1: number, sides = 6, steps = 5) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, steps, 1, sides, false);
  const p = g.attributes.position;
  const at = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (sides + 1)) / steps;
    curve.getPointAt(t, at);
    const k = r0 + (r1 - r0) * t;
    p.setXYZ(i, at.x + (p.getX(i) - at.x) * k, at.y + (p.getY(i) - at.y) * k, at.z + (p.getZ(i) - at.z) * k);
  }
  return g;
}

/* ------------------------------------------------------------------ Paints */
type Stone = { side: number; top: number; moss?: number };
const REEF: Record<SeaId, Stone[]> = {
  0: [{ side: 0xdba878, top: 0xf6dcaa, moss: 0x93cf55 }, { side: 0xcf9a70, top: 0xefcf9c, moss: 0x7fbf48 }, { side: 0xe3b98a, top: 0xfae6bb }],
  1: [{ side: 0x8c9cc0, top: 0xc9d6e8 }, { side: 0x7d8db4, top: 0xb9c8de, moss: 0x6fb58a }, { side: 0x9aa8c6, top: 0xd6e0ee }],
  2: [{ side: 0x6b5a92, top: 0x9f8dc4 }, { side: 0x5c4d82, top: 0x8c7ab4 }, { side: 0x78659c, top: 0xb09ed0 }],
};
const SPIRE: Record<SeaId, Stone[]> = {
  0: [{ side: 0xdc8f5c, top: 0xf7c68c, moss: 0x93cf55 }, { side: 0xcf8250, top: 0xf0b87c }],
  1: [{ side: 0xe2a062, top: 0xfbd592 }, { side: 0xd6925a, top: 0xf4c784 }],
  2: [{ side: 0x7d4f86, top: 0xb585bb }, { side: 0x6c4478, top: 0xa375ad }],
};
const RED: Record<SeaId, Stone> = {
  0: { side: 0xa9503a, top: 0xd58a62, moss: 0x86b552 },
  1: { side: 0x9f4a3c, top: 0xcb7d60, moss: 0x7aa957 },
  2: { side: 0x7f3d58, top: 0xad647e },
};
/** Lit tops, layered sides, sometimes grass on the flat part. */
const stone = (s: Stone, mossy: boolean) => {
  const [side, top, moss, edge] = [C(s.side), C(s.top), C(s.moss ?? s.top), C(s.side).lerp(C(s.top), 0.5)];
  return {
    paint: (_x: number, _y: number, _z: number, up: number) => (up > 0.86 ? (mossy ? moss : top) : up > 0.45 ? (mossy ? top : edge) : side),
    fx: (up: number) => (up > 0.45 ? FX.none : FX.rock),
  };
};

/* ------------------------------------------------------------------- Rocks */
function reef(pile: Pile, k: Rock, r: Rand) {
  const s = REEF[k.sea][Math.floor(r() * 3)];
  const { paint, fx } = stone(s, !!s.moss && k.r > 5.4 && r() < 0.7);
  const sharp = k.sea === 2;
  const turn = r() * TAU;
  // One leader, one that leans on it, crumbs in the surf
  const lead = 0.8 + r() * 0.1;
  const o = k.r * (1 - lead);
  const put = (x: number, z: number, w: number, h: number, tilt: number) =>
    pile.add(block(r, 6 + Math.floor(r() * 3), { taper: sharp ? 0.42 : 0.22, bevel: 0.26, lean: sharp ? 0.6 : 0.26 }), place(k.x + x, -0.4, k.y + z, w, h, w * (0.8 + r() * 0.25), tilt * (r() - 0.5), r() * TAU, tilt * (r() - 0.5)), paint, { fx });
  put(-Math.cos(turn) * o, -Math.sin(turn) * o, k.r * lead, k.h * 0.95 + 0.4, 0.26);
  put(Math.cos(turn) * k.r * 0.5, Math.sin(turn) * k.r * 0.5, k.r * 0.55, k.h * (0.42 + r() * 0.22) + 0.4, 0.4);
  if (k.r > 4) put(Math.cos(turn + 1.9) * k.r * 0.62, Math.sin(turn + 1.9) * k.r * 0.62, k.r * 0.38, k.h * 0.34 + 0.3, 0.5);
  for (let i = 0; i < 3; i++) {
    const a = turn + 2.6 + i * 0.9 + r() * 0.5;
    put(Math.cos(a) * k.r * 0.93, Math.sin(a) * k.r * 0.93, k.r * (0.12 + r() * 0.12), k.r * (0.1 + r() * 0.14) + 0.4, 0.6);
  }
}
function spire(pile: Pile, k: Rock, r: Rand) {
  const s = SPIRE[k.sea][Math.floor(r() * 2)];
  const { paint, fx } = stone(s, !!s.moss && r() < 0.6);
  const column = (x: number, z: number, w: number, h: number, lean: number) => {
    // Stacked blocks, worn thin between the hard layers
    const a = r() * TAU;
    let y = -0.5;
    const n = h > 14 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const tall = (h / n) * (i === 0 ? 1.15 : 0.9 + r() * 0.3);
      const wide = w * (1 - t * 0.72) * (i % 2 ? 0.86 : 1);
      pile.add(block(r, 7, { taper: 0.14, bevel: 0.18, lean: i === n - 1 ? 0.4 : 0.1 }), place(x + Math.cos(a) * lean * y, y, z + Math.sin(a) * lean * y, wide, tall + 0.4, wide * (0.85 + r() * 0.2), 0, r() * TAU, 0), paint, { fx });
      y += tall * 0.93;
    }
  };
  const turn = r() * TAU;
  column(k.x - Math.cos(turn) * k.r * 0.12, k.y - Math.sin(turn) * k.r * 0.12, k.r * 0.84, k.h, 0.08);
  if (k.r > 3.6) column(k.x + Math.cos(turn) * k.r * 0.58, k.y + Math.sin(turn) * k.r * 0.58, k.r * 0.42, k.h * (0.42 + r() * 0.2), 0.12);
  for (let i = 0; i < 3; i++) {
    const a = turn + 1.6 + i * 1.3;
    const w = k.r * (0.16 + r() * 0.16);
    pile.add(block(r, 6), place(k.x + Math.cos(a) * k.r * 0.86, -0.4, k.y + Math.sin(a) * k.r * 0.86, w, w * 0.8 + 0.5, w, 0.3 * (r() - 0.5), r() * TAU, 0.3 * (r() - 0.5)), paint, { fx });
  }
}
function ice(pile: Pile, k: Rock, r: Rand) {
  const [snow, face, deep] = [C(0xffffff), C(0xb9e2f8), C(0x7fc0ea)];
  const paint = (_x: number, y: number, _z: number, up: number) => (up > 0.6 ? snow : up > 0.2 ? face : y < 1.1 ? deep : r() < 0.5 ? face : C(0x98d0f2));
  const floe = (x: number, z: number, w: number, h: number) => pile.add(block(r, 8, { taper: 0.1, bevel: 0.12, lean: 0.04 }), place(x, -0.5, z, w, h, w * (0.78 + r() * 0.2), 0.05 * (r() - 0.5), r() * TAU, 0.05 * (r() - 0.5)), paint);
  floe(k.x, k.y, k.r * 0.98, 1.5 + r() * 0.5);
  const turn = r() * TAU;
  if (k.r > 3.4) floe(k.x + Math.cos(turn) * k.r * 0.3, k.y + Math.sin(turn) * k.r * 0.3, k.r * 0.6, 2.3 + r() * 0.6);
  // Bergs: leaning wedges with one long snowy face
  const peaks = k.h > 7.5 ? 3 : k.r > 5.6 ? 2 : k.r > 4 && r() < 0.6 ? 1 : 0;
  for (let i = 0; i < peaks; i++) {
    const a = turn + 2.4 + i * 2.2;
    const w = k.r * (0.52 - i * 0.12);
    pile.add(block(r, 6, { taper: 0.34, bevel: 0.1, lean: 0.95 }), place(k.x + Math.cos(a) * k.r * 0.3 * (i ? 1.3 : 0.6), 0.4, k.y + Math.sin(a) * k.r * 0.3 * (i ? 1.3 : 0.6), w, k.h * (1.25 - i * 0.35), w * 0.8, 0, r() * TAU, 0.12), paint);
  }
}
function mangrove(pile: Pile, k: Rock, r: Rand) {
  const [bark, stripe, lit, mid, dark] = [C(0xcfae7a), C(0x9fb765), C(0xb6e06c), C(0x83c552), C(0x529a3e)];
  const s = k.r / 8;
  const [tall, base] = [k.h * 0.72, k.h * 0.3];
  const skin = (_x: number, y: number) => (Math.sin(y * 1.15 + k.x) > 0.2 ? stripe : bark);
  const n = k.r > 4 ? 7 : 5;
  const off = r() * TAU;
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * TAU + (r() - 0.5) * 0.4;
    const [c, q] = [Math.cos(a), Math.sin(a)];
    const reach = k.r * (0.86 + r() * 0.14);
    pile.add(limb([V(k.x + c * 0.5 * s, base * 1.35, k.y + q * 0.5 * s), V(k.x + c * reach * 0.5, base * 1.02, k.y + q * reach * 0.5), V(k.x + c * reach * 0.86, base * 0.4, k.y + q * reach * 0.86), V(k.x + c * reach, -1, k.y + q * reach)], 1.25 * s, 0.62 * s, 6, 5), null, skin, { crease: 2 });
  }
  const bend = (r() - 0.5) * 4 * s;
  pile.add(limb([V(k.x, base * 0.7, k.y), V(k.x + bend * 0.4, tall * 0.6, k.y), V(k.x + bend, tall, k.y + bend * 0.3)], 2.3 * s, 1.35 * s, 8, 5), null, skin, { crease: 2 });
  const crown = [[0, 0, 0, 1, dark], [-0.75, 0.05, 0.35, 0.72, mid], [0.78, -0.05, 0.25, 0.7, mid], [0.1, 0.05, 0.85, 0.66, mid], [-0.1, 0.6, 0.05, 0.72, lit]] as const;
  for (const [x, y, z, w, c] of crown) {
    const q = w * 6.2 * s;
    pile.add(lump(w > 0.7 ? 2 : 1, 0.13, r() * 9), place(k.x + bend + x * 5.4 * s, tall + 2 * s + y * 5 * s, k.y + z * 5 * s, q, q * 0.62, q, 0, r() * TAU, 0), c, { crease: 2 });
  }
}
function wreck(pile: Pile, k: Rock, r: Rand) {
  const cold = k.sea === 2;
  const [wood, dark, pale, sail] = cold ? [C(0x7c6a72), C(0x54465a), C(0xa08c90), C(0xb9adc4)] : [C(0xa06c42), C(0x744a32), C(0xc8935c), C(0xeadfc0)];
  const box = new THREE.BoxGeometry(1, 1, 1);
  const turn = r() * TAU;
  if (k.r < 4.4) {
    // Flotsam: a mast stump, a crate, a plank
    const spar = new THREE.CylinderGeometry(0.4, 0.55, 1, 7);
    pile.add(spar, place(k.x, k.r * 0.5, k.y, 0.9, k.r * 2, 0.9, 0.35, turn, 0.3), wood, { crease: 2 });
    pile.add(box, place(k.x + Math.cos(turn) * k.r * 0.55, 0.3, k.y + Math.sin(turn) * k.r * 0.55, k.r * 0.55, k.r * 0.5, k.r * 0.55, 0.3, turn, 0.2), pale);
    pile.add(box, place(k.x - Math.cos(turn) * k.r * 0.5, 0.15, k.y - Math.sin(turn) * k.r * 0.5, k.r * 1.1, 0.35, k.r * 0.3, 0.05, turn + 1, 0.06), dark);
    return;
  }
  const L = k.r * 1.55;
  const hull = new THREE.Matrix4().compose(V(k.x, -0.3, k.y), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.34, turn, 0.17, "YXZ")), V(1, 1, 1));
  const at = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(hull);
  const wide = (t: number) => k.r * 0.6 * (1 - Math.abs(t) ** 2.4 * 0.75);
  // Keel, then ribs that stand like a carcass
  pile.add(limb([at(-L, 2.4, 0), at(-L * 0.6, -0.4, 0), at(L * 0.5, -0.4, 0), at(L, 3.6, 0)], 0.6, 0.5, 5, 7), null, dark, { crease: 1 });
  for (let i = 0; i < 7; i++) {
    const t = (i / 6) * 1.7 - 0.85;
    for (const s of [-1, 1]) {
      const high = k.r * (0.5 + r() * 0.5) * (s < 0 ? 1.1 : 0.75);
      pile.add(limb([at(t * L, -0.5, 0), at(t * L, 0.3, s * wide(t) * 0.75), at(t * L, high * 0.6, s * wide(t) * 1.05), at(t * L, high, s * wide(t) * 0.9)], 0.42, 0.26, 5, 4), null, i % 2 ? wood : pale, { crease: 1 });
    }
  }
  // Planking still hanging on one flank
  for (let row = 0; row < 4; row++) {
    const y = 0.5 + row * 1.05;
    const [from, to] = [-0.85 + r() * 0.35, 0.9 - row * 0.2 - r() * 0.3];
    for (let i = 0; i < 4; i++) {
      const [a, b] = [from + ((to - from) * i) / 4, from + ((to - from) * (i + 1)) / 4];
      const [p, q] = [at(a * L, y, -wide(a) * 1.04), at(b * L, y, -wide(b) * 1.04)];
      const d = q.clone().sub(p);
      const m = new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.34, Math.atan2(-d.z, d.x), Math.asin(d.y / d.length()), "YXZ")), V(d.length() * 1.04, 0.96, 0.24));
      pile.add(box, m, row % 2 ? wood : dark);
    }
  }
  // Mast with a torn sail
  const [foot, tip] = [at(L * 0.12, 0, 0), at(L * 0.12 + 1.4, k.r * 2, k.r * 0.35)];
  pile.add(limb([foot, foot.clone().lerp(tip, 0.5), tip], 0.52, 0.34, 6, 3), null, wood, { crease: 2 });
  const yard = foot.clone().lerp(tip, 0.78);
  // The sail turns its face to the south, where it is seen from
  const across = V(Math.cos(0.5 * Math.sin(turn)), 0.16, Math.sin(0.5 * Math.sin(turn)));
  const half = k.r * 0.85;
  pile.add(limb([yard.clone().addScaledVector(across, -half), yard, yard.clone().addScaledVector(across, half)], 0.24, 0.24, 5, 2), null, dark, { crease: 2 });
  const rag: number[] = [];
  const steps = 5;
  const drop = [0.95, 0.5, 0.86, 0.34, 0.62, 0.2];
  const edge = (i: number, low: boolean) => yard.clone().addScaledVector(across, (i / steps - 0.5) * 1.8 * half).add(V(0, low ? -k.r * 1.15 * drop[i] : 0, low ? 0.5 : 0.1));
  for (let i = 0; i < steps; i++) {
    const [a, b, c, d] = [edge(i, false), edge(i + 1, false), edge(i, true), edge(i + 1, true)];
    for (const v of [a, c, b, b, c, d, a, b, c, b, d, c]) rag.push(v.x, v.y, v.z);
  }
  // Two faces on their own points, or their normals would cancel out
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(rag.map((v, i) => (Math.floor(i / 9) % 4 > 1 && i % 3 === 2 ? v - 0.12 : v)), 3));
  pile.add(g, null, sail, { ink: false });
}
/** Cliffs step down towards a gate, so its towers stand clear of them. */
const nearGate = (x: number, z: number) => {
  let d = 1e9;
  for (const g of GATES) for (const p of [g.a, g.b]) d = Math.min(d, Math.hypot(p.x - x, p.y - z));
  const t = Math.min(1, Math.max(0, (d - 12) / 46));
  return 0.26 + 0.74 * t;
};
/** One buttress of the great wall. `next` is its neighbour, so the gap between them is filled as well. */
function cliff(pile: Pile, k: Rock, r: Rand, next?: Rock) {
  const s = RED[k.sea];
  const bare = stone(s, false);
  const green = stone(s, !!s.moss);
  const [leaf, leafLit, trunk] = k.sea === 2 ? [C(0x6b4f8a), C(0x8d6cab), C(0x4a3550)] : [C(0x5f9f45), C(0x8cc456), C(0x7a4a34)];
  const put = (x: number, y: number, z: number, w: number, h: number, sides: number, lean: number, mossy: boolean) => {
    const t = mossy ? green : bare;
    pile.add(block(r, sides, { taper: 0.08, bevel: 0.13, lean }), place(x, y, z, w, h, w * (0.88 + r() * 0.16), 0, r() * TAU, 0), t.paint, { fx: t.fx });
  };
  const mass = (x: number, z: number, w: number, tall: number) => {
    const h = tall * nearGate(x, z);
    // A broad foot, then a crowd of pillars of different heights on top of it
    const foot = h * (0.38 + r() * 0.12);
    put(x, -0.6, z, w, foot + 0.6, 9, 0.05, r() < 0.4);
    const n = w > 11 ? 5 : 4;
    const off = r() * TAU;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * TAU + (r() - 0.5) * 0.5;
      const q = w * (0.4 + r() * 0.08);
      const o = w - q * 1.04;
      // The northern pillars are the tall ones: a slope towards the camera shows every step
      const rise = (h - foot) * (0.42 + 0.34 * (0.5 - 0.5 * Math.sin(a)) + r() * 0.24);
      const [px, pz] = [x + Math.cos(a) * o, z + Math.sin(a) * o];
      put(px, foot - 1, pz, q, rise + 1, 7, 0.24, r() < 0.55);
      if (r() < 0.5) put(px + q * 0.5 * (r() - 0.5), foot + rise - 0.6, pz + q * 0.5 * (r() - 0.5), q * 0.5, h * 0.13 + 0.6, 6, 0.3, r() < 0.4);
      else if (r() < 0.62) {
        // Wind-bent trees keep the scale readable
        const y = foot + rise * 0.98;
        const t = 1.5 + r() * 0.9;
        const [tx, tz] = [px + q * 0.35 * (r() - 0.5), pz + q * 0.35 * (r() - 0.5)];
        pile.add(new THREE.CylinderGeometry(0.16, 0.26, 1, 5), place(tx, y + t * 0.5, tz, t, t * 1.3, t, 0, 0, 0.14), trunk, { crease: 2 });
        pile.add(lump(1, 0.13, r() * 9), place(tx, y + t * 1.5, tz, t * 1.15, t * 0.8, t * 1.15), leaf, { crease: 2 });
        pile.add(lump(1, 0.13, r() * 9), place(tx - t * 0.35, y + t * 2, tz + t * 0.3, t * 0.75, t * 0.55, t * 0.75), leafLit, { crease: 2 });
      }
    }
    put(x, foot - 1, z, w * 0.5, (h - foot) * (0.75 + r() * 0.25) + 1, 7, 0.2, r() < 0.5);
  };
  mass(k.x, k.y, k.r * 1.02, k.h);
  if (next) {
    const gap = Math.hypot(next.x - k.x, next.y - k.y) / 2;
    const w = Math.sqrt(Math.max(40, Math.min(k.r, next.r) ** 2 - gap * gap));
    const [x, z] = [(k.x + next.x) / 2, (k.y + next.y) / 2];
    put(x, -0.6, z, w, Math.min(k.h, next.h) * (0.5 + r() * 0.3) * nearGate(x, z), 8, 0.14, r() < 0.5);
  }
  for (let i = 0; i < 4; i++) {
    const a = r() * TAU;
    const w = 1.2 + r() * 2.2;
    pile.add(block(r, 6), place(k.x + Math.cos(a) * k.r * 0.97, -0.5, k.y + Math.sin(a) * k.r * 0.97, w, w * (0.7 + r() * 0.6) + 0.4, w, 0.3 * (r() - 0.5), r() * TAU, 0.3 * (r() - 0.5)), bare.paint, { fx: bare.fx });
  }
}

const MAKE = { rock: reef, spire, ice, mangrove, wreck };
/** Adds one authored rock to a pile. Same rock, same shape, every visit. */
export function addRock(pile: Pile, k: Rock, next?: Rock) {
  const r = random(`${k.kind}${Math.round(k.x * 10)}:${Math.round(k.y * 10)}`);
  for (let i = 0; i < 4; i++) r();
  if (k.kind === "cliff") cliff(pile, k, r, next);
  else MAKE[k.kind](pile, k, r);
}
