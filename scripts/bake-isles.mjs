// Turns the islands of scripts/render-scenes into small, flat-coloured game models.
//   node scripts/bake-isles.mjs [name ...] [--masks]
// Writes public/arcade/king/isles/<name>.bin (read by view/world-isles.ts) and
// src/app/play/king/sim/isleMasks.ts (shorelines, read by sim/land.ts).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import * as THREE from "three";
import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import { EAST_BLUE } from "./render-scenes/isles-east-blue.js";
import { FIRST_VOYAGE } from "./render-scenes/isles-first-voyage.js";
import { PARADISE } from "./render-scenes/isles-paradise.js";
import { Isle, PI, SEA, clamp, fbm, mix } from "./render-scenes/isle-kit.js";

const ROOT = new URL("..", import.meta.url).pathname;
const NAMES = ["dawn", "baratie", "syrup", "gaimon", "shells", "twincape", "drum", "alabasta", "water7", "enies", "sabaody", "thriller", "marineford", "wano"];
const PORTS = { ...FIRST_VOYAGE, ...EAST_BLUE, ...PARADISE };

/* ---------------------------------------------------------------- Materials */
/** What the shader in view/world-isles.ts does with a colour besides lighting it. */
const FX = { none: 0, fall: 1, canal: 2, rock: 3, sand: 4, glass: 5, lamp: 6, eye: 7 };
const GLASS = 0x2c4a66;
/** Which corners are smoothed: none, up to 40 degrees, up to 72 degrees. */
const HARD = 0, CREASE = 1, SMOOTH = 2;

/* ------------------------------------------------------------------- Shapes */
const seg = (d, lo, hi) => clamp(Math.round(5 + 5.5 * Math.sqrt(d)), lo, hi);
const lattice = (N, M, at) => {
  const [pos, idx] = [[], []];
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) pos.push(...at(i / N, j / M));
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
  return raw(pos, idx);
};
const raw = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; };
const extrude = (points, holes = []) => {
  const s = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b))));
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
};
const lumpy = (detail, k) => {
  const g = new THREE.IcosahedronGeometry(0.5, detail);
  const a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)];
    const q = 1 + k * Math.sin(x * 9 + y * 6 + 1) * Math.sin(y * 8 + z * 9) + k * 0.6 * Math.sin(z * 13 + x * 11);
    a.setXYZ(i, x * q, Math.max(y * q, -0.36), z * q);
  }
  return g;
};
/** Each shape gets the number of sides its size on screen deserves. `d` is its largest width. */
const LOW = {
  box: [() => new THREE.BoxGeometry(1, 1, 1), HARD],
  cyl: [(d) => new THREE.CylinderGeometry(0.5, 0.5, 1, seg(d, 6, 30)), SMOOTH],
  cone: [(d) => new THREE.ConeGeometry(0.5, 1, seg(d, 7, 14)), SMOOTH],
  ball: [(d) => { const n = seg(d, 6, 14); return new THREE.SphereGeometry(0.5, n, Math.max(4, Math.round(n * 0.6))); }, SMOOTH],
  dome: [(d) => new THREE.SphereGeometry(0.5, seg(d, 8, 18), 5, 0, PI * 2, 0, PI / 2), SMOOTH],
  ring: [() => new THREE.TorusGeometry(0.5, 0.03, 4, 16).rotateX(PI / 2), SMOOTH],
  rim: [(d) => new THREE.TorusGeometry(0.5, 0.011, 4, seg(d, 12, 30)).rotateX(PI / 2), SMOOTH],
  arch: [() => { const p = [[-0.5, 0], [0.5, 0], [0.5, 0.6]]; for (let i = 1; i < 4; i++) p.push([Math.cos((i * PI) / 4) * 0.5, 0.6 + Math.sin((i * PI) / 4) * 0.5]); p.push([-0.5, 0.6]); return extrude(p); }, HARD],
  gable: [() => extrude([[-0.5, 0], [0.5, 0], [0, 1]]), HARD],
  // Two thick slopes, so the wall shows under the eaves
  roof: [() => extrude([[-0.5, 0], [-0.5, -0.14], [-0.38, -0.14], [0, 0.74], [0.38, -0.14], [0.5, -0.14], [0.5, 0], [0, 1.02]]), HARD],
  taper: [(d) => new THREE.CylinderGeometry(0.32, 0.5, 1, seg(d, 7, 16)), SMOOTH],
  hex: [() => new THREE.CylinderGeometry(0.5, 0.5, 1, 6), HARD],
  pyramid: [() => new THREE.ConeGeometry(0.7071, 1, 4).rotateY(PI / 4), HARD],
  wheel: [() => new THREE.TorusGeometry(0.5, 0.017, 4, 28), SMOOTH],
  hoop: [() => new THREE.TorusGeometry(0.5, 0.05, 4, 12), SMOOTH],
  rock: [() => lumpy(1, 0.2), HARD],
  onion: [(d) => new THREE.LatheGeometry([[0.4, 0], [0.52, 0.2], [0.47, 0.38], [0.24, 0.64], [0.07, 0.84], [0, 1]].map(([a, b]) => new THREE.Vector2(a, b)), seg(d, 9, 16)), SMOOTH],
  hip: [() => {
    const parts = [0, 1, 2, 3].map((side) => lattice(4, 3, (u, t) => {
      const s = u * 2 - 1, half = mix(0.5, 0.17, t);
      const p = new THREE.Vector3(s * half, t ** 1.55 + 0.34 * (1 - t) ** 3 * Math.abs(s) ** 3.5, half).applyAxisAngle(new THREE.Vector3(0, 1, 0), (side * PI) / 2);
      return [p.x, p.y, p.z];
    }));
    const [pos, idx] = [[], []];
    for (const g of parts) { const o = pos.length / 3; pos.push(...g.attributes.position.array); idx.push(...[...g.index.array].map((i) => i + o)); }
    const o = pos.length / 3; // flat top
    for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) pos.push(a * 0.17, 1, b * 0.17);
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    return raw(pos, idx);
  }, CREASE],
  puff: [(d) => lumpy(d > 1.3 ? 2 : 1, 0.13), SMOOTH],
  // Both faces; the hidden one is culled later
  pane: [() => raw([-0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 0.5, -0.5, 0.5, 0.5, -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, -0.5], [0, 1, 2, 0, 2, 3, 5, 4, 7, 5, 7, 6]), HARD],
  // Broad drooping palm frond, thick enough to carry an ink line
  frond: [() => { const [pos, idx] = [[], []]; const at = [[0, 0.05, 0.02], [0.38, 0.27, 0.12], [0.75, 0.2, -0.08], [1.02, 0.02, -0.42]]; at.forEach(([z, w, y], i) => { pos.push(-w, y - w * 0.4, z, 0, y, z, w, y - w * 0.4, z, 0, y - 0.1, z); if (i) { const a = (i - 1) * 4; for (const [p, q] of [[0, 1], [1, 2], [2, 3], [3, 0]]) idx.push(a + p, a + p + 4, a + q, a + q, a + p + 4, a + q + 4); } }); return raw(pos, idx); }, HARD],
  // Little hull: pointed at both ends, open on top with a deck inside
  hull: [() => { const [pos, idx] = [[], []]; const N = 6; for (let i = 0; i <= N; i++) { const t = (i / N) * 2 - 1, w = 0.28 * (1 - Math.abs(t) ** 2.6), y = 0.2 * Math.abs(t) ** 2.5; pos.push(-w, y, t * 0.9, -w * 0.6, -0.3 + y * 0.8, t * 0.72, w * 0.6, -0.3 + y * 0.8, t * 0.72, w, y, t * 0.9, 0, -0.06 + y * 0.7, t * 0.86); if (i) { const a = (i - 1) * 5, b = i * 5; for (const [p, q] of [[1, 0], [2, 1], [3, 2], [4, 3], [0, 4]]) idx.push(a + p, a + q, b + p, b + p, a + q, b + q); } } return raw(pos, idx); }, CREASE],
};

/* -------------------------------------------------------------- Low-poly kit */
const D = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
class LowIsle extends Isle {
  constructor(seed, tune) {
    super(new THREE.Scene(), seed, true);
    this.items = [];
    this.poles = [];
    this.tune = tune;
  }
  add(name, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, color = 0xffffff) {
    const [shape, mat] = name.split(":");
    if (mat === "bubble" || mat === "flame") return;
    // Surf is drawn by the water
    if (shape === "ball" && mat === "soft" && color === 0xffffff && Math.max(sx, sy, sz) < 0.42) return;
    if (shape === "box" && [sx, sy, sz].sort((a, b) => a - b)[1] < 0.045) return;
    // From high up, wide eaves would hide every wall
    if (shape === "hip") [sx, sz] = [sx * (this.tune.eaves ?? 1), sz * (this.tune.eaves ?? 1)];
    this.o.position.set(x, y, z);
    this.o.rotation.set(rx, ry, rz);
    this.o.scale.set(sx, sy, sz);
    this.o.updateMatrix();
    const item = { shape, mat, color, m: this.M.clone().multiply(this.o.matrix) };
    if (!this.tune.skip?.(item, item.m.elements[12], item.m.elements[13], item.m.elements[14])) this.items.push(item);
  }
  solid(geometry, mat, color) {
    const m = this.mesh(geometry, new THREE.MeshBasicMaterial({ color: color ?? 0xffffff }));
    m.userData.mat = mat;
    return m;
  }
  land(h, name) {
    this.height = h;
    this.isSea = name === SEA;
    return {};
  }
  lamp() {}
  scatter(n, r0, r1, ok, fn, gap = 0) { super.scatter(n, r0, r1, ok, fn, gap * (this.tune.gap ?? 1)); }
  window(x, y, z, w, h, ry = 0, odds = 0.72) {
    this.add(this.r() < odds ? "pane:glass" : "pane:gloss", x, y, z, w * 1.35, h * 1.2, 0.06, 0, ry, 0, GLASS);
  }
  house(x, y, z, ry, { w = 0.9, h = 0.8, d = 0.8, wall, roof, pitch = 0.6, floors = 1, trim = 0x6b4a30 }) {
    this.frame(x, y, z, ry);
    this.add("box:plaster", 0, h / 2 - 0.1, 0, w, h + 0.2, d, 0, 0, 0, wall);
    this.add("roof:tiles", 0, h, 0, w * 1.34, w * pitch * 1.12, d * 1.24, 0, 0, 0, roof);
    this.add("gable:plaster", 0, h - 0.02, 0, w * 0.98, w * pitch * 0.86, d * 0.98, 0, 0, 0, wall);
    for (let f = 0; f < floors; f++) {
      const wy = (h / floors) * (f + 0.62);
      const n = Math.max(2, Math.round(w / 0.6));
      for (let i = 0; i < n; i++) this.window((i - (n - 1) / 2) * (w / n) * 1.05, wy, d / 2, w * (n > 2 ? 0.1 : 0.16), (h / floors) * 0.34);
      for (const s of [-1, 1]) this.window((s * w) / 2, wy, 0, d * 0.2, (h / floors) * 0.36, PI / 2);
    }
    this.add("box:wood", 0, 0.15, d / 2 + 0.01, 0.2, 0.36, 0.06, 0, 0, 0, trim);
    this.frame(0, 0, 0);
  }
  tree(x, y, z, s, colors, trunk = 0x6b4527) {
    this.add("cyl:wood", x, y + s * 0.4, z, s * 0.2, s * 1.0, s * 0.2, 0, 0, this.between(-0.12, 0.12), trunk);
    this.canopy(x, y + s * 1.12, z, s * 0.66, s * 0.56, s * 0.66, colors);
  }
  /** Chunky clumps: dark below, light where the sun hits. */
  canopy(x, y, z, rx, ry, rz, colors) {
    const [lit, mid, dark] = this.tune.leaves?.(colors) ?? [colors[2] ?? colors[0], colors[0], colors[1] ?? colors[0]];
    const a = this.r() * 6.28;
    if (rx < 0.36) { this.add("puff:leaf", x, y, z, rx * 2.3, ry * 2.2, rz * 2.3, 0, a, 0, mid); return; }
    this.add("puff:leaf", x, y - ry * 0.12, z, rx * 2.05, ry * 1.8, rz * 2.05, 0, a, 0, dark);
    this.add("puff:leaf", x - rx * 0.34, y + ry * 0.42, z + rz * 0.26, rx * 1.4, ry * 1.25, rz * 1.4, 0, a + 1, 0, mid);
    this.add("puff:leaf", x + rx * 0.42, y + ry * 0.24, z + rz * 0.42, rx * 1.05, ry * 0.95, rz * 1.05, 0, a + 2, 0, mid);
    this.add("puff:leaf", x - rx * 0.2, y + ry * 0.85, z + rz * 0.12, rx * 0.85, ry * 0.75, rz * 0.85, 0, a + 3, 0, lit);
  }
  tube(points, r, mat, color, closed = false, taper) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
    const n = Math.min(points.length * 3, 28);
    const g = new THREE.TubeGeometry(curve, n, r, 5, closed);
    if (taper !== undefined) {
      const a = g.attributes.position, at = new THREE.Vector3();
      for (let i = 0; i < a.count; i++) {
        const t = Math.floor(i / 6) / n, k = mix(1, taper, t);
        curve.getPointAt(t, at);
        a.setXYZ(i, at.x + (a.getX(i) - at.x) * k, at.y + (a.getY(i) - at.y) * k, at.z + (a.getZ(i) - at.z) * k);
      }
    }
    const m = this.solid(g, mat, color);
    m.userData.thin = r < 0.08;
    return m;
  }
  lathe(points, mat, color, x = 0, y = 0, z = 0) {
    const m = this.solid(new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a, b)), seg(Math.max(...points.map((p) => p[0])) * 2, 10, 32)), mat, color);
    m.position.set(x, y, z);
    return m;
  }
  palm(x, y, z, s, lean = 0.3) {
    const a = this.r() * 6.28;
    s *= 1.12;
    const at = (t) => [x + Math.cos(a) * lean * s * t * t, y + s * 1.6 * t, z + Math.sin(a) * lean * s * t * t];
    for (let i = 0; i < 3; i++) { const [p, q, r] = at((i + 0.5) / 3); this.add("cyl:wood", p, q, r, s * (0.21 - i * 0.03), s * 0.62, s * (0.21 - i * 0.03), Math.sin(a) * lean * 0.5, 0, -Math.cos(a) * lean * 0.5, i % 2 ? 0xa67c4c : 0x8f673c); }
    const [p, q, r] = at(1);
    const n = 7;
    for (let i = 0; i < n; i++) this.add("frond:leaf", p, q + (i % 3 ? 0 : 0.14 * s), r, s * 1.2, s, s * (i % 3 ? 1.2 : 0.95), i % 3 ? 0.12 : -0.3, (i / n) * 6.28 + a, 0, [0xa2d84e, 0x5aa53c, 0x74bd42][i % 3]);
  }
  pine(x, y, z, s, color, snow = false) {
    s *= 1.15;
    this.add("cyl:wood", x, y + 0.1 * s, z, 0.16 * s, 0.5 * s, 0.16 * s, 0, 0, 0, 0x5b3d28);
    for (let q = 0; q < 3; q++) {
      this.add("cone:leaf", x, y + s * (0.52 + q * 0.38), z, s * (0.92 - q * 0.22), s * 0.66, s * (0.92 - q * 0.22), 0, q, 0, color);
      if (snow) this.add("cone:soft", x, y + s * (0.66 + q * 0.38), z, s * (0.68 - q * 0.17), s * 0.5, s * (0.68 - q * 0.17), 0, q, 0, 0xf6fbff);
    }
  }
  deadTree(x, y, z, s, color = 0x3f3140) {
    const limb = (p, r1, depth, dir) => {
      const L = s * (depth === 2 ? 0.85 : 0.6 * 0.8 ** (2 - depth));
      const b = p.clone().addScaledVector(dir, L), m = p.clone().add(b).multiplyScalar(0.5);
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), "YXZ");
      this.add("taper:wood", m.x, m.y, m.z, r1, L * 1.1, r1, e.x, e.y, e.z, color);
      if (depth) for (let i = 0; i < (depth === 2 ? 3 : 2); i++) { const a = (i / 3) * 6.28 + this.r() * 1.5; limb(b, r1 * 0.62, depth - 1, dir.clone().multiplyScalar(0.8).add(new THREE.Vector3(Math.cos(a) * 0.9, this.between(0.1, 0.5), Math.sin(a) * 0.9)).normalize()); }
    };
    limb(new THREE.Vector3(x, y - 0.1, z), s * 0.3, 2, new THREE.Vector3(this.between(-0.15, 0.15), 1, this.between(-0.1, 0.1)).normalize());
  }
  // The game flies its own flags, blue or black
  flag(x, y, z, h, _color, w = 0.9) { this.poles.push(x, y + h, z, w); this.add("cyl:wood", x, y + h / 2, z, 0.12, h, 0.12, 0, 0, 0, 0x6b533c); }
  steps(x, z, ry, y0, y1, w, run, color = 0xe6dcc6) {
    const n = Math.max(3, Math.round((y1 - y0) / 0.28));
    this.frame(x, 0, z, ry);
    for (let i = 0; i < n; i++) { const y = mix(y0, y1, (i + 1) / n); this.add("box:stone", 0, y - (y - y0 + 0.3) / 2, -(i + 0.5) * (run / n), w, y - y0 + 0.3, run / n + 0.02, 0, 0, 0, i % 2 ? color : new THREE.Color(color).multiplyScalar(0.86).getHex()); }
    this.frame(0, 0, 0);
  }
  spray() {}
  cloud(x, y, z, s, n, color = 0xffffff) { for (let i = 0; i < 3; i++) { const w = s * (1.1 - i * 0.22); this.add("puff:soft", x + (i - 1) * s * 0.7, y + (i === 1 ? 0.2 : 0) * s, z + this.between(-0.2, 0.2) * s, w, w * 0.66, w, 0, i * 2, 0, color); } }
  pier(x, z, ry, len, w = 0.7) {
    this.frame(x, 0, z, ry);
    const n = Math.round(len / 0.42);
    for (let i = 0; i < n; i++) this.add("box:wood", 0, 0.42, (i + 0.5) * 0.42, w, 0.12, 0.38, 0, 0, 0, i % 2 ? 0xb07f4c : 0x9a6a3e);
    for (let i = 0.2; i <= len; i += 1.0) for (const s of [-1, 1]) this.add("cyl:wood", (s * w) / 2, 0.24, i, 0.2, 0.8, 0.2, 0, 0, 0, 0x6d4a2c);
    this.frame(0, 0, 0);
  }
  boat(x, z, ry, s, { hull = 0x8a4f2a, sail = 0xf6ecd6, stripe }) {
    s *= 1.1;
    this.frame(x, 0.2 * s, z, ry);
    this.add("hull:wood", 0, 0, 0, s, undefined, undefined, 0, 0, 0, hull);
    this.add("cyl:wood", 0, 0.62 * s, 0, 0.08 * s, 1.4 * s, 0.08 * s, 0, 0, 0, 0x6d4527);
    const rows = stripe ? 3 : 1;
    for (let q = 0; q < rows; q++) this.add("box:cloth", stripe ? (q - 1) * 0.31 * s : 0, 0.75 * s, 0.1 * s, (stripe ? 0.31 : 0.9) * s, 0.76 * s, 0.05 * s, 0.1, 0, 0, stripe && q % 2 ? stripe : sail);
    this.frame(0, 0, 0);
  }
  windmill(x, y, z, s, ry, { wall = 0xfff4dc, roof = 0xd1492e } = {}) {
    this.frame(x, y, z, ry);
    this.add("taper:plaster", 0, 1.25 * s, 0, 1.75 * s, 2.7 * s, 1.75 * s, 0, 0, 0, wall);
    this.add("cone:tiles", 0, 2.98 * s, 0, 1.6 * s, 1.0 * s, 1.6 * s, 0, 0, 0, roof);
    this.add("arch:wood", 0, 0.05, 0.72 * s, 0.42 * s, 0.6 * s, 0.24 * s, 0, 0, 0, 0x7a4f2e);
    this.window(0, 1.5 * s, 0.68 * s, 0.24 * s, 0.32 * s, 0, 1);
    this.add("cyl:wood", 0, 2.5 * s, 0.75 * s, 0.2 * s, 0.7 * s, 0.2 * s, PI / 2, 0, 0, 0x6b4527);
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + 0.4;
      const p = (u, v) => [(Math.cos(a) * u - Math.sin(a) * v) * s, (2.5 + Math.sin(a) * u + Math.cos(a) * v) * s, 1.08 * s];
      this.add("box:wood", ...p(0.88, 0), 1.85 * s, 0.11 * s, 0.09 * s, 0, 0, a, 0x7a4f2e);
      this.add("box:cloth", ...p(1.05, 0.24), 1.35 * s, 0.4 * s, 0.05 * s, 0, 0, a, 0xfffaf0);
    }
    this.frame(0, 0, 0);
  }
  /** Water running over the ground along a line of points. */
  ribbon(points, w, lift = 0.09, pitch = 0.45) {
    const line = [];
    for (let i = 1; i < points.length; i++) {
      const [[a, b], [c, d]] = [points[i - 1], points[i]];
      const n = Math.ceil(Math.hypot(c - a, d - b) / pitch);
      for (let j = i === 1 ? 0 : 1; j <= n; j++) line.push([mix(a, c, j / n), mix(b, d, j / n), Math.atan2(d - b, c - a)]);
    }
    const [pos, idx] = [[], []];
    line.forEach(([x, z, a], i) => {
      for (const s of [-1, -0.55, 0.55, 1]) { const [p, q] = [x - Math.sin(a) * s * w * 0.5, z + Math.cos(a) * s * w * 0.5]; pos.push(p, Math.max(-0.2, Math.max(this.height(p, q), this.height(x, z) - 0.1) + (Math.abs(s) < 1 ? lift : -0.12)), q); }
      if (i) for (let k = 0; k < 3; k++) { const p = (i - 1) * 4 + k, q = i * 4 + k; idx.push(p, p + 1, q, q, p + 1, q + 1); }
    });
    this.solid(raw(pos, idx), "fall", 0xffffff).userData.keepMesh = true;
  }
}

/* --------------------------------------------------- Meshes cut by contours */
/** Split triangles where a field changes sign, so colour borders are clean curves. */
function cut(mesh, field) {
  const { pos } = mesh;
  const val = [];
  for (let i = 0; i < pos.length; i += 3) { const v = field(pos[i], pos[i + 1], pos[i + 2], i / 3, mesh); val.push(Math.abs(v) < 1e-5 ? 1e-5 : v); }
  const made = new Map();
  const mid = (a, b) => {
    const k = a < b ? a * 4194304 + b : b * 4194304 + a;
    let v = made.get(k);
    if (v === undefined) {
      const t = clamp(val[a] / (val[a] - val[b]), 0.03, 0.97);
      v = pos.length / 3;
      for (let q = 0; q < 3; q++) pos.push(mix(pos[a * 3 + q], pos[b * 3 + q], t));
      if (mesh.up) mesh.up.push(mix(mesh.up[a], mesh.up[b], t));
      val.push(0);
      made.set(k, v);
    }
    return v;
  };
  const [tri, tag] = [[], []];
  const put = (a, b, c, t, s) => { tri.push(a, b, c); tag.push([...t, s]); };
  for (let i = 0; i < mesh.tri.length; i += 3) {
    let v = [mesh.tri[i], mesh.tri[i + 1], mesh.tri[i + 2]];
    const t = mesh.tag[i / 3];
    const up = v.map((q) => val[q] > 0);
    const n = up.filter(Boolean).length;
    if (n === 0 || n === 3) { put(...v, t, n === 3); continue; }
    const lone = up.findIndex((q) => q === (n === 1));
    v = [v[lone], v[(lone + 1) % 3], v[(lone + 2) % 3]];
    const [p, q] = [mid(v[0], v[1]), mid(v[0], v[2])];
    put(v[0], p, q, t, n === 1);
    put(p, v[1], v[2], t, n !== 1);
    put(p, v[2], q, t, n !== 1);
  }
  return { pos, tri, tag, up: mesh.up };
}
/** Fewer triangles, keeping the borders between colours. `keys` holds one colour key per triangle. */
function simplify(pos, tri, keys, target, error) {
  const seen = new Map();
  const [p, idx, own] = [[], [], []];
  tri.forEach((v, i) => {
    const k = v + ":" + keys[Math.floor(i / 3)];
    let id = seen.get(k);
    if (id === undefined) { id = p.length / 3; seen.set(k, id); p.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); own.push(keys[Math.floor(i / 3)]); }
    idx.push(id);
  });
  const P = new Float32Array(p);
  const attr = new Float32Array(own.length);
  const [out] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(idx), P, 3, attr, 1, [0], null, Math.min(Math.round(target) * 3, idx.length), error, ["ErrorAbsolute", "Regularize", "Prune"]);
  const names = [];
  for (let i = 0; i < out.length; i += 3) names.push(own[out[i]]);
  return { pos: P, tri: out, keys: names };
}
/** Merge vertices that share a position. */
function weld(pos, tri) {
  const seen = new Map();
  const p = [];
  const to = new Int32Array(pos.length / 3);
  for (let i = 0; i < to.length; i++) {
    const k = [0, 1, 2].map((q) => Math.round(pos[i * 3 + q] * 2000)).join();
    let id = seen.get(k);
    if (id === undefined) { id = p.length / 3; seen.set(k, id); p.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); }
    to[i] = id;
  }
  const t = [];
  for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [to[tri[i]], to[tri[i + 1]], to[tri[i + 2]]]; if (a !== b && b !== c && a !== c) t.push(a, b, c); }
  return { pos: p, tri: t };
}

/* ----------------------------------------------------------------- Terrain */
const n2 = (x, z, k = 0.8) => fbm(x * k + 40, z * k + 11) - 0.5;
/** Flat paint for each island's ground. `zones` win over grass, first match last. */
const GROUND = {
  dawn: { sand: 0xf6e3a6, top: 0x86cc46, top2: 0x62ad38, rock: 0xd2ab80, slope: 0.52 },
  syrup: { sand: 0xf8e6ae, top: 0x92d24e, top2: 0x6cb63e, rock: 0xd0a877, slope: 0.66 },
  gaimon: { sand: 0xf8e6ae, top: 0x6fbf44, top2: 0x4fa03a, rock: 0xcf9e6c, slope: 0.66 },
  shells: { sand: 0xf7e4aa, top: 0xe9d49a, top2: 0x9ccb5a, rock: 0xc7a47c, slope: 0.7 },
  twincape: { sand: 0xf0cf9c, top: 0xe06a44, top2: 0xcf5636, rock: 0xc64a30, slope: 0.72, zones: [[(x, y, z, up) => Math.min(2.0 - y, up - 0.72), 0x86c24a], [(x, y, z) => y - 8.6 + 1.2 * Math.sin(Math.atan2(z + 3, x) * 7), 0xffffff]] },
  drum: { sand: 0xd2e6f4, top: 0xf7fcff, top2: 0xe2f0fb, rock: 0x9aa0bd, slope: 0.62 },
  alabasta: { sand: 0xfbe6a8, top: 0xf5cd78, top2: 0xeab75e, rock: 0xd19a5c, slope: 0.66 },
  water7: { sand: 0xf8e4ae, top: 0xe9d5a2, top2: 0xe9d5a2, rock: 0xd0b384, slope: 0.6 },
  sabaody: { sand: 0xf0ecb4, top: 0xa6dc64, top2: 0x82c650, rock: 0xb09c70, slope: 0.66 },
  thriller: { sand: 0x9d92ac, top: 0x6d7a58, top2: 0x59664c, rock: 0x6c5c82, slope: 0.68 },
  marineford: { sand: 0xf0e4c0, top: 0xe4dcc4, top2: 0xd4cbb2, rock: 0xada8a4, slope: 0.7 },
  wano: { sand: 0xf4dfaa, top: 0x86c24c, top2: 0x64a63c, rock: 0xb48a68, slope: 0.66, zones: [[(x, y, z) => Math.min(4.55 - Math.hypot(x + 2.6, z + 2.6) + 0.3 * n2(x, z, 2), y - 3.6), 0x7284c4, FX.none], [(x, y, z) => Math.min(y - 7.0 + 1.15 * Math.sin(Math.atan2(z + 2.6, x + 2.6) * 6 + 1), 4.5 - Math.hypot(x + 2.6, z + 2.6)), 0xffffff, FX.none]] },
};
function ground(h, style) {
  const [cell, R, low] = [0.13, 11.6, -0.42];
  const n = Math.ceil((R * 2) / cell);
  const pos = [], up = [], tri = [];
  const e = 0.1;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const [x, z] = [-R + i * cell, -R + j * cell];
    pos.push(x, h(x, z), z);
    const [gx, gz] = [(h(x + e, z) - h(x - e, z)) / (2 * e), (h(x, z + e) - h(x, z - e)) / (2 * e)];
    up.push(1 / Math.hypot(gx, gz, 1));
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[d * 3 + 1]) < low) continue;
    // Fold along the flatter diagonal
    if (Math.abs(pos[a * 3 + 1] - pos[d * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[c * 3 + 1])) tri.push(a, d, b, a, c, d);
    else tri.push(a, c, b, b, c, d);
  }
  let m = { pos, tri, up, tag: Array.from({ length: tri.length / 3 }, () => []) };
  const zones = style.zones ?? [];
  m = cut(m, (x, y, z) => y - 0.5 - 0.1 * n2(x, z, 1.4));
  m = cut(m, (x, y, z, i, q) => q.up[i] - style.slope - 0.12 * n2(x, z, 0.9));
  m = cut(m, (x, y, z) => n2(x, z, 0.42) + 0.02);
  for (const [f] of zones) m = cut(m, (x, y, z, i, q) => f(x, y, z, q.up[i]));
  const paint = { sand: [style.sand, FX.sand], rock: [style.rock, FX.rock], top: [style.top, 0], top2: [style.top2, 0] };
  zones.forEach(([, c, fx], i) => (paint["zone" + i] = [c, fx ?? 0]));
  const keys = m.tag.map(([dry, flat, patch, ...z]) => {
    if (!dry) return "sand";
    let k = flat ? (patch ? "top2" : "top") : "rock";
    z.forEach((on, i) => { if (on) k = "zone" + i; });
    return k;
  });
  const s = simplify(m.pos, m.tri, keys, 3600, 0.05);
  const parts = [];
  for (const k of new Set(s.keys)) {
    const t = [];
    s.keys.forEach((q, i) => { if (q === k) t.push(s.tri[i * 3], s.tri[i * 3 + 1], s.tri[i * 3 + 2]); });
    parts.push({ tri: t, color: paint[k][0], fx: paint[k][1], crease: k === "rock" ? HARD : SMOOTH });
  }
  // One part, so light runs smoothly over the borders
  return [{ ...weldKeyed(s.pos, parts), ink: true, land: true }];
}
/** Join pieces that share vertices into one part with a colour and crease per triangle. */
function weldKeyed(pos, pieces) {
  const all = [], color = [], fx = [], crease = [];
  for (const p of pieces) for (let i = 0; i < p.tri.length; i += 3) { all.push(p.tri[i], p.tri[i + 1], p.tri[i + 2]); color.push(p.color); fx.push(p.fx); crease.push(p.crease); }
  const seen = new Map(), out = [], to = new Int32Array(pos.length / 3);
  for (let i = 0; i < to.length; i++) { const k = [0, 1, 2].map((q) => Math.round(pos[i * 3 + q] * 2000)).join(); let id = seen.get(k); if (id === undefined) { id = out.length / 3; seen.set(k, id); out.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); } to[i] = id; }
  const keep = { pos: out, tri: [], color: [], fx: [], crease: [] };
  for (let i = 0; i < color.length; i++) { const [a, b, c] = [0, 1, 2].map((q) => to[all[i * 3 + q]]); if (a === b || b === c || a === c) continue; keep.tri.push(a, b, c); keep.color.push(color[i]); keep.fx.push(fx[i]); keep.crease.push(crease[i]); }
  return keep;
}

/* ------------------------------------------------------------------- Paint */
/** Two-tone paint for sculpted things: [field, colour where it is positive]. */
const TWO_TONE = {
  mangrove: { base: 0xcfae7a, cuts: [[(x, y) => Math.sin(y * 2.6 + 0.5 * Math.sin(Math.atan2(y, x) * 2)) - 0.15, 0x9fb765]] },
  whale: { base: 0x3a62a8, cuts: [[(x, y) => 0.55 - y, 0xdfe8ee]] },
  "isle-lobby": { base: 0xb9ab98, fx: FX.rock, cuts: [[(x, y) => y - 0.62, 0xe6dfcd, FX.none]] },
};
const recipeOf = (m) => m.userData.mat ?? m.material.customProgramCacheKey().replace(/[xyz]\d*(\.\d+)?$/, "");
const hsl = {};
/** The pictures were lit softly. Flat paint wants cleaner, stronger colour. */
const vivid = (hex) => {
  const c = new THREE.Color(hex);
  c.getHSL(hsl, THREE.SRGBColorSpace);
  if (hsl.s > 0.12) c.setHSL(hsl.h, Math.min(1, hsl.s * 1.16), clamp(hsl.l * 1.05 + 0.02, 0, 0.97), THREE.SRGBColorSpace);
  return c.getHex();
};
const surfaceOf = (mat, color) => {
  if (mat === "fall") return [0xe9fbff, FX.fall];
  if (mat === "canal") return [0x49c3dd, FX.canal];
  if (mat === "glass") return [GLASS, FX.glass];
  return [vivid(color), FX.none];
};

function parts(k) {
  const out = [];
  const v = new THREE.Vector3();
  for (const { shape, mat, color, m } of k.items) {
    m.decompose(D, Q, S);
    const size = [S.x, S.y, S.z].map(Math.abs);
    const [make, crease] = LOW[shape];
    const g = make(["cyl", "cone", "taper", "onion", "dome", "ring", "rim"].includes(shape) ? Math.max(size[0], size[2]) : Math.max(...size));
    const p = g.attributes.position;
    const pos = [];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); }
    const tri = g.index ? [...g.index.array] : Array.from({ length: p.count }, (_, i) => i);
    const w = weld(pos, tri);
    let [c, fx] = surfaceOf(mat, color);
    if (mat === "glow") [c, fx] = shape === "arch" || shape === "box" || shape === "pane" ? [GLASS, FX.glass] : color === 0xb8ff5a ? [0xa8f04a, FX.eye] : [vivid(color), FX.lamp];
    const slim = [...size].sort((a, b) => a - b)[1];
    out.push({ ...w, color: c, fx, crease, ink: slim > 0.13 && shape !== "pane" && mat !== "canal" && mat !== "fall" && shape !== "rim" });
  }
  k.scene.updateMatrixWorld(true);
  k.scene.traverse((m) => {
    if (!m.isMesh || m.material.colorWrite === false) return;
    if (k.tune.mesh) { k.tune.mesh(m); m.updateMatrixWorld(true); }
    const g = m.geometry, p = g.attributes.position, pos = [];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z); }
    let w = weld(pos, g.index ? [...g.index.array] : Array.from({ length: p.count }, (_, i) => i));
    const mat = recipeOf(m), tone = k.tune.tone ?? TWO_TONE[mat];
    let [c, fx] = surfaceOf(mat, tone?.base ?? m.material.color.getHex());
    if (tone?.fx) fx = tone.fx;
    let keys = new Array(w.tri.length / 3).fill("base");
    const paint = { base: [c, fx] };
    if (tone) {
      let q = { ...w, tag: keys.map(() => []) };
      tone.cuts.forEach(([f, col, zfx], i) => { q = cut(q, f); paint["c" + i] = [vivid(col), zfx ?? fx]; });
      keys = q.tag.map((t) => { let r = "base"; t.forEach((on, i) => on && (r = "c" + i)); return r; });
      w = q;
    }
    const box = new THREE.Box3().setFromArray(w.pos), size = box.getSize(S);
    const big = Math.max(size.x, size.y, size.z);
    if (w.tri.length > 600 * 3 && !m.userData.keepMesh) {
      const s = simplify(w.pos, w.tri, keys, clamp(big * 190, 260, mat === "isle-lobby" ? 1500 : 1000), 0.012 * big);
      w = s; keys = s.keys;
    }
    const pieces = [...new Set(keys)].map((key) => { const tri = []; keys.forEach((q, i) => q === key && tri.push(w.tri[i * 3], w.tri[i * 3 + 1], w.tri[i * 3 + 2])); return { tri, color: paint[key][0], fx: paint[key][1], crease: mat === "isle-lobby" ? HARD : mat === "stone" ? CREASE : SMOOTH }; });
    out.push({ ...weldKeyed(w.pos, pieces), ink: !m.userData.thin && mat !== "fall" && mat !== "canal" });
  });
  return out;
}

/* ------------------------------------------------- Throw away what is hidden */
/** Draws the island from all round into small id buffers and keeps what shows up. */
function visible(P, T, water) {
  const n = T.length / 3;
  const count = new Uint32Array(n);
  const [W, span] = [560, 27];
  const depth = new Float32Array(W * W), id = new Int32Array(W * W);
  const [sx, sy, sz] = [new Float32Array(P.length / 3), new Float32Array(P.length / 3), new Float32Array(P.length / 3)];
  const views = [[0, 1.5]];
  for (const pitch of [0.42, 0.72, 0.95, 1.2]) for (let i = 0; i < 12; i++) views.push([(i / 12) * PI * 2 + pitch, pitch]);
  for (const [yaw, pitch] of views) {
    const [cy, syw, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    const eye = [syw * cp, sp, cy * cp]; // towards the camera
    const right = [cy, 0, -syw];
    const upv = [eye[1] * right[2] - eye[2] * right[1], eye[2] * right[0] - eye[0] * right[2], eye[0] * right[1] - eye[1] * right[0]];
    for (let i = 0; i < sx.length; i++) {
      const [x, y, z] = [P[i * 3], P[i * 3 + 1] - 4, P[i * 3 + 2]];
      sx[i] = ((x * right[0] + y * right[1] + z * right[2]) / span + 0.5) * W;
      sy[i] = (0.5 - (x * upv[0] + y * upv[1] + z * upv[2]) / span) * W;
      sz[i] = x * eye[0] + y * eye[1] + z * eye[2];
    }
    depth.fill(-1e9); id.fill(-1);
    if (water) for (let j = 0; j < W; j++) { const v = (0.5 - (j + 0.5) / W) * span; const e = (-0.3 - 4 - v * upv[1]) / eye[1]; for (let i = 0; i < W; i++) depth[j * W + i] = e; }
    for (let t = 0; t < n; t++) {
      const [a, b, c] = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]];
      const area = (sx[b] - sx[a]) * (sy[c] - sy[a]) - (sx[c] - sx[a]) * (sy[b] - sy[a]);
      if (area >= 0) continue; // y points down, so front faces wind the other way
      const x0 = Math.max(0, Math.floor(Math.min(sx[a], sx[b], sx[c]) - 0.5)), x1 = Math.min(W - 1, Math.ceil(Math.max(sx[a], sx[b], sx[c]) - 0.5));
      const y0 = Math.max(0, Math.floor(Math.min(sy[a], sy[b], sy[c]) - 0.5)), y1 = Math.min(W - 1, Math.ceil(Math.max(sy[a], sy[b], sy[c]) - 0.5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        const u = ((sx[b] - px) * (sy[c] - py) - (sx[c] - px) * (sy[b] - py)) / area;
        const v = ((sx[c] - px) * (sy[a] - py) - (sx[a] - px) * (sy[c] - py)) / area;
        const w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        const d = u * sz[a] + v * sz[b] + w * sz[c], q = y * W + x;
        if (d > depth[q]) { depth[q] = d; id[q] = t; }
      }
    }
    for (let q = 0; q < id.length; q++) if (id[q] >= 0) count[id[q]]++;
  }
  return count;
}

/* ------------------------------------------------------------------- Output */
const planes = (a) => { const b = Buffer.alloc(a.length * 2); a.forEach((v, i) => { b[i] = v & 255; b[a.length + i] = v >> 8; }); return b; };
const zigzag = (v) => { v = ((v + 32768) & 65535) - 32768; return ((v << 1) ^ (v >> 31)) & 65535; };
function pack(list, poles) {
  // Sort by [ink, crease] so those need no bytes per triangle
  const runs = [];
  for (const ink of [1, 0]) for (const crease of [0, 1, 2]) runs.push({ ink, crease, tri: [], col: [] });
  const pos = [], palette = new Map();
  for (const p of list) {
    const o = pos.length / 3;
    pos.push(...p.pos);
    for (let i = 0; i < p.tri.length; i += 3) {
      const t = i / 3, one = Array.isArray(p.color);
      const key = (one ? p.color[t] : p.color) * 16 + (one ? p.fx[t] : p.fx);
      if (!palette.has(key)) palette.set(key, palette.size);
      const run = runs.find((r) => r.ink === +p.ink && r.crease === (one ? p.crease[t] : p.crease));
      run.tri.push(p.tri[i] + o, p.tri[i + 1] + o, p.tri[i + 2] + o);
      run.col.push(palette.get(key));
    }
  }
  if (palette.size > 255) throw new Error(`${palette.size} colours`);
  const to = new Int32Array(pos.length / 3).fill(-1), from = [], codes = [], cols = [];
  let high = 0;
  for (const r of runs) { for (const v of r.tri) { if (to[v] < 0) { to[v] = high++; from.push(v); codes.push(0); } else codes.push(high - to[v]); } cols.push(...r.col); }
  if (high > 65535) throw new Error(`${high} vertices`);
  const box = new THREE.Box3().setFromArray(from.flatMap((v) => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]]));
  const q = [[], [], []], last = [0, 0, 0];
  for (const v of from) for (let a = 0; a < 3; a++) { const s = "xyz"[a]; const u = Math.round(((pos[v * 3 + a] - box.min[s]) / (box.max[s] - box.min[s])) * 16383); q[a].push(zigzag(u - last[a])); last[a] = u; }
  const head = Buffer.alloc(68 + poles.length * 4);
  [0x4b495345, high, cols.length, palette.size].forEach((v, i) => head.writeUInt32LE(v, i * 4));
  [...box.min, ...box.max].forEach((v, i) => head.writeFloatLE(v, 16 + i * 4));
  runs.forEach((r, i) => head.writeUInt32LE(r.col.length, 40 + i * 4));
  head.writeUInt32LE(poles.length / 4, 64);
  poles.forEach((v, i) => head.writeFloatLE(v, 68 + i * 4));
  const pal = Buffer.from([...palette.keys()].flatMap((k) => { const c = Math.floor(k / 16); return [c >> 16, (c >> 8) & 255, c & 255, k % 16]; }));
  return { bytes: gzipSync(Buffer.concat([head, pal, planes(q[0]), planes(q[1]), planes(q[2]), planes(codes), Buffer.from(cols)]), { level: 9 }), tris: cols.length, inked: runs.slice(0, 3).reduce((s, r) => s + r.col.length, 0), verts: high };
}

/* -------------------------------------------------------------- Shorelines */
const MASK = 64, REACH = 12.5;
/** Distance to the shore in model units over a 64 x 64 grid, positive over water. */
function shoreline(h, list, tune) {
  const N = 512, cell = (REACH * 2) / N;
  const solid = new Uint8Array(N * N);
  const at = (i) => -REACH + (i + 0.5) * cell;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) solid[j * N + i] = h(at(i), at(j)) > 0.02 ? 1 : 0;
  // Piers, hulls and towers standing in the water are solid as well
  for (const p of list) if (!p.land) for (let t = 0; t < p.tri.length; t += 3) {
    const v = [0, 1, 2].map((q) => p.tri[t + q] * 3).map((o) => [p.pos[o], p.pos[o + 1], p.pos[o + 2]]);
    if (Math.min(v[0][1], v[1][1], v[2][1]) > 0.7 || Math.max(v[0][1], v[1][1], v[2][1]) < 0) continue;
    const g = v.map(([x, , z]) => [(x + REACH) / cell - 0.5, (z + REACH) / cell - 0.5]);
    const a = (g[1][0] - g[0][0]) * (g[2][1] - g[0][1]) - (g[2][0] - g[0][0]) * (g[1][1] - g[0][1]);
    if (Math.abs(a) < 1e-6) continue;
    for (let y = Math.max(0, Math.floor(Math.min(...g.map((q) => q[1])))); y <= Math.min(N - 1, Math.max(...g.map((q) => q[1]))); y++) for (let x = Math.max(0, Math.floor(Math.min(...g.map((q) => q[0])))); x <= Math.min(N - 1, Math.max(...g.map((q) => q[0]))); x++) {
      const u = ((g[1][0] - x) * (g[2][1] - y) - (g[2][0] - x) * (g[1][1] - y)) / a, w = ((g[2][0] - x) * (g[0][1] - y) - (g[0][0] - x) * (g[2][1] - y)) / a;
      if (u >= 0 && w >= 0 && u + w <= 1) solid[y * N + x] = 1;
    }
  }
  /** Exact distance to the nearest cell whose value is `v`. */
  const dist = (v) => {
    const d = new Float64Array(N * N);
    for (let i = 0; i < d.length; i++) d[i] = solid[i] === v ? 0 : 1e12;
    const f = new Float64Array(N), z = new Float64Array(N + 1), q = new Int32Array(N);
    const line = (o, s) => {
      for (let i = 0; i < N; i++) f[i] = d[o + i * s];
      let k = 0; q[0] = 0; z[0] = -1e18; z[1] = 1e18;
      for (let i = 1; i < N; i++) { let s2; do { const r = q[k]; s2 = (f[i] + i * i - f[r] - r * r) / (2 * i - 2 * r); } while (s2 <= z[k] && --k > -1); q[++k] = i; z[k] = s2; z[k + 1] = 1e18; }
      k = 0;
      for (let i = 0; i < N; i++) { while (z[k + 1] < i) k++; d[o + i * s] = (i - q[k]) ** 2 + f[q[k]]; }
    };
    for (let i = 0; i < N; i++) line(i, N);
    for (let j = 0; j < N; j++) line(j * N, 1);
    return d.map((x) => Math.sqrt(x) * cell);
  };
  // Close coves too narrow to sail into, then fill lagoons
  const close = tune.close ?? 0.7;
  let d = dist(1);
  for (let i = 0; i < d.length; i++) solid[i] = d[i] <= close ? 1 : 0;
  d = dist(0);
  for (let i = 0; i < d.length; i++) solid[i] = d[i] > close ? 1 : 0;
  const open = new Uint8Array(N * N), todo = [0];
  open[0] = 1;
  while (todo.length) { const i = todo.pop(), x = i % N; for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < N - 1], [i - N, i >= N], [i + N, i < N * N - N]]) if (ok && !open[j] && !solid[j]) { open[j] = 1; todo.push(j); } }
  for (let i = 0; i < open.length; i++) solid[i] = open[i] ? 0 : 1;
  const [out, inn] = [dist(1), dist(0)];
  const bytes = Buffer.alloc(MASK * MASK);
  for (let j = 0; j < MASK; j++) for (let i = 0; i < MASK; i++) {
    const q = Math.round((j / (MASK - 1)) * (N - 1)) * N + Math.round((i / (MASK - 1)) * (N - 1));
    bytes[j * MASK + i] = clamp(Math.round((out[q] - inn[q] + 4) / 0.05), 0, 255);
  }
  return bytes.toString("base64");
}

/* ------------------------------------------------------------ Per island */
/** What to leave out and what to redraw where the detailed version does not survive. */
const TUNE = {
  dawn: { gap: 1.55 }, syrup: { gap: 1.5 }, gaimon: { gap: 1.45 },
  drum: {
    gap: 1.35,
    skip: ({ shape, mat, color }, x, y) => shape === "ball" && mat === "soft" && color === 0xffb3d1,
  },
  twincape: {
    skip: ({ shape, mat }) => shape === "box" && (mat === "fall" || mat === "canal"),
    after: (k) => { k.ribbon([[0, -3.0], [0, 8.7]], 1.7); k.ribbon([[-0.3, -3.2], [-3.4, -1.4], [-5.8, 0.6]], 0.85); k.ribbon([[0.3, -3.2], [3.6, -1.6], [6.4, 0.2]], 0.85); },
  },
  wano: {
    eaves: 0.8,
    skip: ({ shape, mat }) => shape === "box" && mat === "fall",
    after: (k) => { for (const [a, w, r] of [[1.5, 1.5, 6.2], [2.62, 0.95, 5.9], [0.62, 0.9, 5.9]]) k.ribbon([[Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a) * 9.1, Math.sin(a) * 9.1]], w, 0.1, 0.22); },
  },
  water7: {
    skip: ({ shape, mat }, x, y) => shape === "ball" && mat === "soft",
    // The jet: a plume that breaks into four falling arms
    after: (k) => {
      const Y = 11.5;
      k.add("cyl:fall", 0, Y + 0.5, 0, 0.42, 1.9, 0.42);
      k.add("puff:soft", 0, Y + 1.6, 0, 1.25, 0.95, 1.25, 0, 0, 0, 0xffffff);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; k.add("puff:soft", Math.cos(a) * 0.72, Y + 1.15, Math.sin(a) * 0.72, 0.66, 0.6, 0.66, 0, i, 0, 0xe4f7ff); k.add("ball:leaf", Math.cos(a) * 1.08, Y + 0.45, Math.sin(a) * 1.08, 0.2, 0.62, 0.2, 0, 0, 0, 0xffffff); }
    },
  },
  thriller: {
    gap: 1.25,
    // Its own eyes sit too deep once it leans, so new ones go in below
    skip: ({ shape, mat }, x, y, z) => shape === "ball" && mat === "glow" && !(y === 3.2 && z === 7.68),
    // Lean the skull gate back so its face shows from above
    mesh: (m) => { m.scale.setScalar(1.3); m.rotation.x = -0.62; m.position.set(0, 0.5, 7.9); },
    after: (k) => { for (const s of [-1, 1]) { k.add("ball:soft", s * 0.88, 2.9, 7.42, 1.08, 1.08, 1.0, 0, 0, 0, 0x33204a); k.add("ball:glow", s * 0.86, 3.2, 7.68, 0.62, 0.62, 0.62, 0, 0, 0, 0xb8ff5a); } },
  },
  shells: { after: (k) => { for (const s of [-1, 1]) k.flag(s * 5.0, 1.9, -0.2, 3.4, 0, 1.4); } },
  enies: { after: (k) => { for (const s of [-1, 1]) k.flag(s * 1.6, 4.0, 5.6, 1.9, 0, 1.2); } },
  marineford: { close: 3.2, eaves: 0.8, after: (k) => { for (const s of [-1, 1]) { k.flag(s * 3.9, 4.8, 7.6, 1.8, 0, 1.3); k.flag(s * 4.1, 7.0, -2.6, 1.7, 0, 1.3); } } },
};

/* --------------------------------------------------------------------- Run */
await MeshoptSimplifier.ready;
const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith("--"));
mkdirSync(ROOT + "public/arcade/king/isles", { recursive: true });
const masks = {};
let [sumBytes, sumTris] = [0, 0];
console.log = ((log) => (...a) => { if (!/k triangles/.test(a[0])) log(...a); })(console.log);
for (const name of NAMES) {
  if (only.length && !only.includes(name)) continue;
  const [build, seedNo, h] = PORTS[name];
  const tune = TUNE[name] ?? {};
  const k = new LowIsle(seedNo, tune);
  k.frame(0, 0, 0);
  build(k);
  tune.after?.(k);
  const list = parts(k);
  if (!k.isSea) list.push(...ground(h, GROUND[name]));
  masks[name] = shoreline(h, list, tune);
  // Cull, one flat index over all parts
  const P = [], T = [];
  for (const p of list) { const o = P.length / 3; for (const v of p.pos) P.push(v); for (const v of p.tri) T.push(v + o); }
  const seen = visible(P, T, name !== "enies");
  let [t, before] = [0, T.length / 3];
  for (const p of list) {
    const one = Array.isArray(p.color), n = p.tri.length / 3;
    const next = { tri: [], color: [], fx: [], crease: [] };
    for (let i = 0; i < n; i++, t++) {
      const v = [p.tri[i * 3], p.tri[i * 3 + 1], p.tri[i * 3 + 2]];
      if (seen[t] < 2 || v.every((q) => p.pos[q * 3 + 1] < -0.3 && (name !== "enies" || Math.hypot(p.pos[q * 3], p.pos[q * 3 + 2]) > 8.75))) continue;
      next.tri.push(...v);
      if (one) { next.color.push(p.color[i]); next.fx.push(p.fx[i]); next.crease.push(p.crease[i]); }
    }
    p.tri = next.tri;
    if (one) Object.assign(p, next);
  }
  const { bytes, tris, inked, verts } = pack(list, k.poles);
  writeFileSync(`${ROOT}public/arcade/king/isles/${name}.bin`, bytes);
  sumBytes += bytes.length; sumTris += tris;
  console.log(name.padEnd(11), `${before} -> ${tris} triangles, ${inked} inked, ${verts} vertices, ${(bytes.length / 1024).toFixed(0)} KB`);
}
console.log(`total ${sumTris} triangles, ${(sumBytes / 1024).toFixed(0)} KB`);

const file = ROOT + "src/app/play/king/sim/isleMasks.ts";
if (only.length) try { const old = readFileSync(file, "utf8"); for (const [, n, v] of old.matchAll(/^ {2}(\w+): "(.*)",$/gm)) masks[n] ??= v; } catch {}
writeFileSync(file, `// Made by scripts/bake-isles.mjs. Do not edit.
import type { IsleModel } from "./types";

/** Samples along each side of a mask. */
export const MASK_SIZE = ${MASK};
/** A mask covers -MASK_REACH to MASK_REACH in model units. */
export const MASK_REACH = ${REACH};
/** Bytes b stand for a distance of b * MASK_STEP - MASK_BIAS, positive over open water. */
export const MASK_STEP = 0.05;
export const MASK_BIAS = 4;
export const MASKS: Record<IsleModel, string> = {
${NAMES.filter((n) => masks[n]).map((n) => `  ${n}: "${masks[n]}",`).join("\n")}
};
`);
