import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { smoothNormals } from "./toon";
import { CELL, cellUv, type Cell } from "./ship-atlas";

export const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const { sin, cos, PI, max, min } = Math;
const { lerp, clamp, smoothstep } = THREE.MathUtils;

export type Look = {
  /** Ink weight. Small fittings go without a line or they clog into black blobs at play size. */
  line?: number;
  /** 0..1 heats up with the wind-up, 2 always glows. */
  heat?: number;
  /** Mast to swing around, for yards and sails. */
  mast?: number;
  /** Pivot of a gun that follows its target. */
  gun?: number;
};
type Rig = (p: THREE.Vector3, i: number) => [billow: number, flag: number];

export type HullShape = {
  /** Half beam. */
  beam: number;
  /** Height of the rail along the ship, t = 0 stern to 1 bow. */
  sheer: (t: number) => number;
  /** Width of the stern relative to the beam. */
  transom?: number;
  /** Where the bow starts to close, and how bluntly. */
  shoulder?: number;
  blunt?: number;
  /** How far the stem leans out at the rail. */
  rake?: number;
  /** Bands from keel to rail: upper edge (0..1 of the side) and colour. */
  bands: [number, number][];
  deck: number;
  rail: number;
  /** Depth of the deck below the rail. */
  bulwark?: number;
  flare?: number;
  heatBand?: number;
};

/** The same sheet of cloth with fewer rows and columns. */
export function resample(source: THREE.BufferGeometry, cols: number, rows: number) {
  const { widthSegments: w, heightSegments: h } = (source as THREE.PlaneGeometry).parameters;
  const g = new THREE.PlaneGeometry(1, 1, cols, rows);
  const p = g.attributes.position, from = source.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const c = Math.round(((i % (cols + 1)) / cols) * w), r = Math.round((Math.floor(i / (cols + 1)) / rows) * h);
    const j = r * (w + 1) + c;
    p.setXYZ(i, from.getX(j), from.getY(j), from.getZ(j));
  }
  return g;
}

/** Collects painted parts and merges them into the one geometry of a ship. Bow +X, ten units long. */
export class Kit {
  private parts: THREE.BufferGeometry[] = [];
  private shape!: HullShape;

  add(g: THREE.BufferGeometry, color: number, look: Look = {}, rig?: Rig, uv?: (i: number) => [number, number]) {
    const n = g.attributes.position.count;
    const c = new THREE.Color(color);
    const colors = new Float32Array(n * 3), rigs = new Float32Array(n * 4), spin = new Float32Array(n * 2), uvs = new Float32Array(n * 2);
    const p = V(0, 0);
    const plain = cellUv(CELL.white, 0.5, 0.5);
    for (let i = 0; i < n; i++) {
      c.toArray(colors, i * 3);
      const [billow, flag] = rig ? rig(p.fromBufferAttribute(g.attributes.position, i), i) : [0, 0];
      rigs.set([billow, flag, look.heat ?? 0, look.line ?? 1], i * 4);
      if (look.mast !== undefined) spin.set([1, look.mast], i * 2);
      else if (look.gun !== undefined) spin.set([2, look.gun], i * 2);
      uvs.set(uv ? uv(i) : plain, i * 2);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    smoothNormals(g);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.setAttribute("rig", new THREE.BufferAttribute(rigs, 4));
    g.setAttribute("spin", new THREE.BufferAttribute(spin, 2));
    g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    if (!g.index) g.setIndex([...Array(n).keys()]);
    this.parts.push(g);
    return this;
  }

  /** A part that brings its own paint in vertex colours. */
  painted(g: THREE.BufferGeometry, look?: Look) {
    const paint = g.attributes.color;
    this.add(g, 0xffffff, look);
    g.setAttribute("color", paint);
    return this;
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, look?: Look, turn = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z), color, look);
  }
  ball(p: THREE.Vector3, r: number | [number, number, number], color: number, look?: Look, n = 8) {
    const [x, y, z] = typeof r === "number" ? [r, r, r] : r;
    return this.add(new THREE.SphereGeometry(1, n, max(5, n - 2)).scale(x, y, z).translate(p.x, p.y, p.z), color, look);
  }
  rod(a: THREE.Vector3, b: THREE.Vector3, r: number, color: number, look?: Look, end = r, n = 7) {
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1), b.clone().sub(a).normalize());
    const m = a.clone().lerp(b, 0.5);
    return this.add(
      new THREE.CylinderGeometry(end, r, a.distanceTo(b), n).applyQuaternion(q).translate(m.x, m.y, m.z), color, look);
  }
  tube(points: THREE.Vector3[], r: number, color: number, look?: Look, n = 14, taper = 1) {
    const curve = new THREE.CatmullRomCurve3(points);
    const g = new THREE.TubeGeometry(curve, n, r, 7);
    const p = g.attributes.position, v = V(0, 0), m = V(0, 0);
    for (let i = 0; i < p.count; i++) {
      const t = Math.floor(i / 8) / n;
      curve.getPointAt(t, m);
      v.fromBufferAttribute(p, i).sub(m).multiplyScalar(lerp(1, taper, t)).add(m);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    return this.add(g, color, look);
  }
  /** A flat outline given a thickness, standing in the x-y plane. */
  plate(outline: [number, number][], thick: number, color: number, look?: Look, place?: (g: THREE.BufferGeometry) => void) {
    const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -thick / 2);
    place?.(g);
    return this.add(g, color, look);
  }

  /** Surface point of the hull: t along the ship, f from keel to rail, side -1 or 1. */
  side(t: number, f: number, side: number, out = 0) {
    const s = this.shape;
    const m = s.shoulder ?? 0.52;
    const w = t < m
      ? lerp(s.transom ?? 0.7, 1, sin((t / m) * PI * 0.5))
      : max(0, 1 - ((t - m) / (1 - m)) ** (s.blunt ?? 2)) ** 0.8;
    const y = lerp(-1.1, s.sheer(t), f);
    const flare = lerp(1 - (s.flare ?? 0.34), 1, smoothstep(f, 0, 0.8));
    const lean = (s.rake ?? 1) * (f - 0.45) * clamp((t - 0.55) / 0.45, 0, 1) ** 2;
    const aft = -0.35 * f * clamp((0.2 - t) / 0.2, 0, 1);
    return V(-5 + t * 9.4 + lean + aft, y, (w * flare * s.beam + (w > 0 ? out : 0)) * side);
  }
  /** Rail height minus the bulwark: where things stand. */
  deckAt(t: number) {
    return this.shape.sheer(t) - (this.shape.bulwark ?? 0.32);
  }
  t(x: number) {
    return clamp((x + 5) / 9.4, 0, 1);
  }

  hull(shape: HullShape, n = 15) {
    this.shape = shape;
    const s = shape;
    const strip = (rows: ((t: number, side: number) => THREE.Vector3)[], color: number, look?: Look, flip = false) => {
      for (const side of [-1, 1]) {
        const pos: number[] = [], index: number[] = [];
        for (const row of rows) for (let i = 0; i <= n; i++) pos.push(...row(i / n, side).toArray());
        for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) {
          const a = r * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
          if (side > 0 !== flip) index.push(a, b, d, a, d, c);
          else index.push(a, d, b, a, c, d);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex(index);
        this.add(g, color, look);
      }
    };
    let low = 0;
    s.bands.forEach(([high, color], i) => {
      const from = low;
      strip([(t, z) => this.side(t, from, z), (t, z) => this.side(t, (from + high) / 2, z), (t, z) => this.side(t, high, z)],
        color, { heat: i === s.heatBand ? 1 : 0 });
      low = high;
    });
    const thick = 0.17;
    const inner = (t: number, side: number, drop: number) => {
      const p = this.side(t, 1, side);
      p.z = side * max(0, Math.abs(p.z) - thick);
      p.x -= smoothstep(t, 0.8, 1) * thick;
      p.y -= drop;
      return p;
    };
    const lift = (p: THREE.Vector3, y: number) => ((p.y += y), p);
    // A thick pale rail draws the ship's outline from above, where the camera is.
    strip([(t, z) => this.side(t, 0.97, z, 0.07), (t, z) => lift(this.side(t, 1, z, 0.07), 0.07), (t, z) => inner(t, z, -0.07), (t, z) => inner(t, z, 0.02)], s.rail, { line: 0.7 });
    const well = s.bulwark ?? 0.32;
    strip([(t, z) => inner(t, z, 0), (t, z) => inner(t, z, well)], s.rail, { line: 0 });
    strip([(t, z) => inner(t, z, well), (t, z) => { const p = inner(t, z, well); p.z = 0; return p; }], s.deck, { line: 0 });
    // Stern plate
    let from = 0;
    for (const [high, color] of s.bands) {
      const a = this.side(0, from, -1), b = this.side(0, from, 1), c = this.side(0, high, 1), d = this.side(0, high, -1);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap((q) => q.toArray()), 3));
      this.add(g, color);
      from = high;
    }
    const l = this.side(0, 1, -1, 0.07), r = this.side(0, 1, 1, 0.07);
    return this.box(l.x + 0.06, l.y, 0, 0.2, 0.2, r.z - l.z, s.rail, { line: 0.7 });
  }

  /** A raised deck that follows the hull, with its own rail. */
  castle(t0: number, t1: number, height: number, wall: number, deck: number, rail: number, inset = 0.06) {
    const n = 5;
    const y0 = min(this.deckAt(t0), this.deckAt(t1)) - 0.1, y1 = y0 + height;
    const edge = (i: number, y: number, side: number) => {
      const p = this.side(lerp(t0, t1, i / n), 1, side);
      return V(p.x, y, side * max(0.05, Math.abs(p.z) - inset));
    };
    const ring: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) ring.push(edge(i, 0, 1));
    for (let i = n; i >= 0; i--) ring.push(edge(i, 0, -1));
    const slab = (lo: number, hi: number, color: number, grow: number, line: number) => {
      const pos: number[] = [], index: number[] = [];
      const mid = V((ring[0].x + ring[n].x) / 2, 0);
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length], k = pos.length / 3;
        const g = (p: THREE.Vector3) => p.clone().sub(mid).multiplyScalar(1 + grow).add(mid);
        const p = g(a), q = g(b);
        pos.push(p.x, lo, p.z, q.x, lo, q.z, q.x, hi, q.z, p.x, hi, p.z);
        index.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
      const top = pos.length / 3;
      for (const a of ring) pos.push(a.x + (a.x - mid.x) * grow, hi, a.z * (1 + grow));
      for (let i = 0; i < ring.length / 2 - 1; i++) {
        const a = top + i, b = a + 1, c = top + ring.length - 1 - i, d = c - 1;
        index.push(a, b, d, a, d, c);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(index);
      const flat = geo.toNonIndexed();
      flat.computeVertexNormals();
      this.add(flat, color, { line });
    };
    slab(y0, y1, wall, 0, 1);
    slab(y1, y1 + 0.16, rail, 0.06, 0.7);
    slab(y1 + 0.15, y1 + 0.18, deck, -0.07, 0);
    return y1 + 0.18;
  }

  mast(x: number, foot: number, top: number, color = 0x8a4d28, r = 0.15) {
    return this.rod(V(x, foot), V(x, top), r, color, { line: 0.8 }, r * 0.65);
  }
  nest(x: number, y: number, color = 0x8a4d28) {
    return this.rod(V(x, y), V(x, y + 0.42), 0.34, color, { line: 0.8 }, 0.5, 8);
  }

  /** Cloth with a front, a back and an edge, so the ink shell closes around it. */
  private cloth(cols: number, rows: number, point: (u: number, v: number) => THREE.Vector3, cell: Cell, look: Look, billow: (u: number, v: number) => number, flag?: (u: number) => number, tint = 0xffffff, flip = false) {
    const pos: number[] = [], uvs: [number, number][] = [], weights: [number, number][] = [], index: number[] = [];
    const stride = cols + 1, count = stride * (rows + 1);
    const e = 0.004, half = 0.035;
    for (const face of [1, -1]) for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows, p = point(u, v);
      const du = point(min(1, u + e), v).sub(point(max(0, u - e), v)), dv = point(u, min(1, v + e)).sub(point(u, max(0, v - e)));
      const n = dv.cross(du).normalize();
      pos.push(p.x + n.x * half * face, p.y + n.y * half * face, p.z + n.z * half * face);
      uvs.push(cellUv(cell, flip ? 1 - u : u, v));
      weights.push([billow(u, v), flag ? flag(u) + 0.001 : 0]);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = j * stride + i, b = a + 1, c = a + stride, d = c + 1;
      index.push(a, c, d, a, d, b, count + a, count + d, count + c, count + a, count + b, count + d);
    }
    const seam = (a: number, b: number) => index.push(a, b, count + b, a, count + b, count + a);
    for (let i = 0; i < cols; i++) { seam(i, i + 1); seam(rows * stride + i + 1, rows * stride + i); }
    for (let j = 0; j < rows; j++) { seam((j + 1) * stride, j * stride); seam(j * stride + cols, (j + 1) * stride + cols); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return this.add(g, tint, look, (_, i) => weights[i], (i) => uvs[i]);
  }

  /** A single sheet with its own uv, doubled so it has an ink line and shows from both sides. */
  sheet(g: THREE.BufferGeometry, cell: Cell, mast?: number, tint = 0xffffff) {
    const { position: p, normal: q, uv } = g.attributes, n = p.count, index = g.index!, tris: number[] = [];
    const pos = new Float32Array(n * 6);
    for (let i = 0; i < n * 2; i++) {
      const j = i % n, k = i < n ? 0.04 : -0.04;
      pos.set([p.getX(j) + q.getX(j) * k, p.getY(j) + q.getY(j) * k, p.getZ(j) + q.getZ(j) * k], i * 3);
    }
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
      tris.push(a, b, c, a + n, c + n, b + n);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    out.setIndex(tris);
    return this.add(out, tint, { mast }, undefined, (i) => cellUv(cell, uv.getX(i % n), 1 - uv.getY(i % n)));
  }

  /** Square sail on a yard, bellied towards the bow. `rag` tears the foot. */
  sail(x: number, top: number, drop: number, w: number, cell: Cell, o: { foot?: number; belly?: number; rag?: number; yard?: number; rake?: number } = {}) {
    const { foot = 1.08, belly = 0.85, rag = 0, yard = 0x8a4d28, rake = 0.4 } = o;
    const at = (u: number, v: number) => {
      const s = u * 2 - 1;
      // An arched foot shows the deck, and the yard leads the foot so the cloth faces the sky.
      const arch = 0.2 * drop * (1 - s * s) * v ** 3;
      const tear = rag * v ** 6 * (0.5 + 0.5 * sin(u * 40)) * (0.6 + 0.4 * sin(u * 13 + 1));
      return V(x + 0.24 + sin(v * PI * 0.86) * belly * (1 - 0.45 * s * s) + rake * v, top - drop * v + arch + tear, s * w * lerp(1, foot, v));
    };
    this.cloth(rag ? 14 : 8, 5, at, cell, { mast: x, line: 1 }, (u, v) => sin(v * PI) * (1 - (u * 2 - 1) ** 2 * 0.6), undefined, 0xffffff, true);
    return this.rod(V(x + 0.2, top + 0.05, -w - 0.3), V(x + 0.2, top + 0.05, w + 0.3), 0.1, yard, { mast: x, line: 0.8 });
  }
  /** Three-cornered sail: a luff from `a` to `b` and a clew at `c`. */
  jib(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, cell: Cell, mast?: number, bulge = 0.35) {
    const at = (u: number, v: number) => {
      const p = a.clone().lerp(b, v).lerp(c, u);
      p.z += bulge * sin(u * PI) * sin(v * PI * 0.9 + 0.1) * (1 - u * 0.4);
      return p;
    };
    return this.cloth(5, 6, at, cell, { mast, line: 1 }, () => 0);
  }
  flag(x: number, y: number, w: number, h: number, cell: Cell, tint = 0xffffff, fork = 0) {
    const at = (u: number, v: number) => V(x - w * u + fork * u ** 4 * (1 - Math.abs(v * 2 - 1)) * w, y - h * (v * (1 - 0.25 * u) + 0.12 * u), 0);
    return this.cloth(8, 2, at, cell, { line: 0.8 }, () => 0, (u) => u, tint);
  }

  /** A gun on deck or in a port. Its muzzle heats up during the wind-up. */
  cannon(p: THREE.Vector3, dir: THREE.Vector3, r = 0.15, long = 0.7, color = 0x35303f, trim?: number) {
    const d = dir.clone().normalize();
    const at = (k: number) => p.clone().addScaledVector(d, k * long);
    this.rod(at(-0.3), at(0.8), r * 1.15, color, { line: 0.7, heat: 0.5 }, r * 0.85);
    this.rod(at(0.76), at(1), r * 1.25, trim ?? color, { line: 0.7, heat: 1 }, r * 1.25);
    return this.rod(at(0.99), at(1.02), r * 0.75, 0x0e0a18, { line: 0, heat: 1.2 }, r * 0.7);
  }
  /** Gun ports along both sides, between two points of the hull. */
  ports(t0: number, t1: number, count: number, f = 0.7, r = 0.17, frame = 0x1b1430, trim?: number) {
    for (const s of [-1, 1]) for (let i = 0; i < count; i++) {
      const t = count === 1 ? t0 : lerp(t0, t1, i / (count - 1));
      const p = this.side(t, f, s);
      this.box(p.x, p.y, p.z, r * 3, r * 3, 0.1, frame, { line: 0, heat: 1 });
      this.cannon(p, V(0, 0.08, s), r, 0.62, 0x35303f, trim);
    }
    return this;
  }
  barrel(x: number, y: number, z: number, r = 0.24, color = 0xb5662e, band = 0x4a3a46) {
    const h = r * 2.3;
    this.rod(V(x, y, z), V(x, y + h / 2, z), r * 0.82, color, { line: 0.7 }, r);
    this.rod(V(x, y + h / 2, z), V(x, y + h, z), r, color, { line: 0.7 }, r * 0.82);
    return this.rod(V(x, y + h * 0.42, z), V(x, y + h * 0.58, z), r * 1.07, band, { line: 0 });
  }
  lantern(p: THREE.Vector3, r = 0.2, glow = 0xffc53d, frame = 0xb97a1c) {
    this.rod(p.clone().add(V(0, -r * 1.3)), p.clone().add(V(0, r)), r, glow, { heat: 2, line: 0.8 }, r * 0.85, 6);
    this.rod(p.clone().add(V(0, r)), p.clone().add(V(0, r * 1.8)), r * 1.1, frame, { line: 0.6 }, 0.02, 6);
    return this;
  }

  /** Plank seams, a hatch and a coil of rope, so an open deck does not read as a flat card. */
  dress(x0: number, x1: number, seam = 0xc08a48, hatch = 0x8a4d28) {
    const y = this.deckAt(this.t((x0 + x1) / 2)) + 0.02;
    const w = Math.abs(this.side(this.t(x1), 1, 1).z) - 0.3;
    for (const z of [-0.75, -0.42, -0.1, 0.24, 0.58, 0.88]) this.box((x0 + x1) / 2, y, z * w, x1 - x0, 0.03, 0.045, seam, { line: 0 });
    const m = lerp(x0, x1, 0.52);
    this.box(m, y + 0.08, 0, 1.0, 0.18, 0.95, hatch, { line: 0.6 });
    for (const z of [-0.26, 0, 0.26]) this.box(m, y + 0.18, z, 0.84, 0.04, 0.12, 0xffe0a0, { line: 0 });
    return this.add(new THREE.TorusGeometry(0.24, 0.09, 5, 9).rotateX(PI / 2).translate(lerp(x0, x1, 0.86), y + 0.08, w * 0.45), 0xf6dfa6, { line: 0.5 });
  }

  /** Everything built inside turns with the guns around x. */
  spun(build: () => void, x: number) {
    const from = this.parts.length;
    build();
    for (const g of this.parts.slice(from)) for (let i = 0; i < g.attributes.position.count; i++) g.attributes.spin.setXY(i, 2, x);
    return this;
  }
  /** Re-rig the parts made by `build`, e.g. to sway with a neck. */
  rigged(build: () => void, rig: Rig) {
    const from = this.parts.length;
    build();
    const p = V(0, 0);
    for (const g of this.parts.slice(from)) {
      for (let i = 0; i < g.attributes.position.count; i++) {
        const [a, b] = rig(p.fromBufferAttribute(g.attributes.position, i), i);
        g.attributes.rig.setXY(i, a, b);
      }
    }
    return this;
  }

  bake() {
    const g = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    return g;
  }
}
export const wave = (t: number, stern: number, waist: number, bow: number) =>
  t < 0.45 ? lerp(stern, waist, smoothstep(t, 0.05, 0.42)) : lerp(waist, bow, smoothstep(t, 0.5, 1));
export { cos, sin, PI };
