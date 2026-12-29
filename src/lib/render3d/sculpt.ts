import * as THREE from "three";

/* ============================================================================
   CARVING KIT
   Shapes are blended into one solid and skinned as a single closed surface, so
   a carved figure has no joints that could show. Markings are then cut into
   the skin along exact lines, like paint masked off with tape.
   Figures are symmetric: shapes are given for z >= 0 and mirrored.
   ============================================================================ */

type Vec3 = readonly [number, number, number];

/** Signed distance to one shape, plus the ball that holds it. */
export interface Shape {
  dist: (x: number, y: number, z: number) => number;
  center: Vec3;
  reach: number;
  /** Width of the blend into what is already there. */
  blend: number;
  /** Hollows the figure out instead of adding to it. */
  carve?: boolean;
}

/** Solid ellipsoid, turned by `turn` (Euler XYZ). */
export function egg(center: Vec3, radii: Vec3, blend = 0.1, turn?: Vec3): Shape {
  const [cx, cy, cz] = center;
  const [rx, ry, rz] = radii;
  const m = new THREE.Matrix3();
  if (turn) m.setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn))).transpose();
  const e = m.elements;
  return {
    center,
    reach: Math.max(rx, ry, rz),
    blend,
    dist(x, y, z) {
      const a = x - cx, b = y - cy, c = z - cz;
      const px = (e[0] * a + e[3] * b + e[6] * c) / rx;
      const py = (e[1] * a + e[4] * b + e[7] * c) / ry;
      const pz = (e[2] * a + e[5] * b + e[8] * c) / rz;
      const k0 = Math.sqrt(px * px + py * py + pz * pz);
      if (k0 < 1e-6) return -Math.min(rx, ry, rz);
      const k1 = Math.sqrt((px / rx) ** 2 + (py / ry) ** 2 + (pz / rz) ** 2);
      return (k0 * (k0 - 1)) / k1;
    },
  };
}

/**
 * A lock of fur, a limb or an ear: a curve through `points` swept with radius
 * `r[i]` at each. `flat` squashes it along direction `across`.
 */
export function lock(
  points: Vec3[],
  r: number[],
  blend = 0.08,
  flat = 1,
  across: Vec3 = [0, 0, 1],
  steps = 9
): Shape & { along: (x: number, y: number, z: number) => number } {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const n = steps;
  // Beads along the curve: position and girth, then their rates of change
  const P = new Float64Array((n + 1) * 8);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const girth = new THREE.CatmullRomCurve3(r.map((q, i) => new THREE.Vector3(i, q, 0)));
  for (let i = 0; i <= n; i++) {
    curve.getPoint(i / n, v);
    box.expandByPoint(v);
    P.set([v.x, v.y, v.z, Math.max(0.004, girth.getPoint(i / n).y)], i * 8);
  }
  for (let i = 0; i <= n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n, i + 1);
    for (let q = 0; q < 4; q++) P[i * 8 + 4 + q] = (P[b * 8 + q] - P[a * 8 + q]) / (b - a);
  }
  const c = box.getCenter(new THREE.Vector3());
  const [nx, ny, nz] = new THREE.Vector3(...across).normalize().toArray();
  const squash = 1 / flat - 1;
  let hit = 0;
  const dist = (x: number, y: number, z: number) => {
    let bead = 0;
    let least = Infinity;
    for (let i = 0; i <= n; i++) {
      const o = i * 8;
      const dx = x - P[o], dy = y - P[o + 1], dz = z - P[o + 2];
      const q = dx * dx + dy * dy + dz * dz;
      if (q < least) {
        least = q;
        bead = i;
      }
    }
    // Slide from the nearest bead to the true foot of the perpendicular
    let t = bead, dx = 0, dy = 0, dz = 0, w = 0;
    for (let pass = 0; ; pass++) {
      const i = Math.min(n - 1, Math.floor(t));
      const u = t - i, o = i * 8, e = o + 8;
      const u2 = u * u, u3 = u2 * u;
      const h1 = 3 * u2 - 2 * u3, h0 = 1 - h1, g0 = u3 - 2 * u2 + u, g1 = u3 - u2;
      dx = x - (h0 * P[o] + g0 * P[o + 4] + h1 * P[e] + g1 * P[e + 4]);
      dy = y - (h0 * P[o + 1] + g0 * P[o + 5] + h1 * P[e + 1] + g1 * P[e + 5]);
      dz = z - (h0 * P[o + 2] + g0 * P[o + 6] + h1 * P[e + 2] + g1 * P[e + 6]);
      w = h0 * P[o + 3] + g0 * P[o + 7] + h1 * P[e + 3] + g1 * P[e + 7];
      if (pass === 2) break;
      const j1 = 6 * u - 6 * u2, k0 = 3 * u2 - 4 * u + 1, k1 = 3 * u2 - 2 * u;
      const tx = -j1 * P[o] + k0 * P[o + 4] + j1 * P[e] + k1 * P[e + 4];
      const ty = -j1 * P[o + 1] + k0 * P[o + 5] + j1 * P[e + 1] + k1 * P[e + 5];
      const tz = -j1 * P[o + 2] + k0 * P[o + 6] + j1 * P[e + 2] + k1 * P[e + 6];
      const step = (dx * tx + dy * ty + dz * tz) / (tx * tx + ty * ty + tz * tz + 1e-9);
      t = Math.max(0, Math.min(n, t + Math.max(-0.7, Math.min(0.7, step))));
    }
    hit = t / n;
    if (squash) {
      const s = (dx * nx + dy * ny + dz * nz) * squash;
      dx += s * nx;
      dy += s * ny;
      dz += s * nz;
    }
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - w;
    // Squashed space overstates distance across the flat side
    return squash && d > 0 ? d * Math.max(flat, 0.55) : d;
  };
  return {
    center: [c.x, c.y, c.z],
    reach: box.getSize(v).length() / 2 + Math.max(...r),
    blend,
    dist,
    along(x, y, z) {
      dist(x, y, z);
      return hit;
    },
  };
}

export const carve = <T extends Shape>(shape: T): T => ({ ...shape, carve: true });

export interface Field {
  (x: number, y: number, z: number): number;
  /** The same field for use within `r` of a point, without the shapes that cannot matter there. */
  within?: (x: number, y: number, z: number, r: number) => Field;
}

/** Blends the shapes, in order, into one distance field over |z|. */
export function blendShapes(shapes: Shape[]): Field {
  const list = shapes.map((s) => ({ s, x: s.center[0], y: s.center[1], z: s.center[2] }));
  const field: Field = (x, y, z) => {
    const w = Math.abs(z);
    let d = 1e3;
    for (const { s, x: cx, y: cy, z: cz } of list) {
      const far = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (w - cz) ** 2) - s.reach;
      if (s.carve) {
        if (far > s.blend - d) continue;
        const e = -s.dist(x, y, w);
        const h = Math.max(s.blend - Math.abs(d - e), 0) / s.blend;
        d = Math.max(d, e) + h * h * s.blend * 0.25;
      } else {
        if (far * 0.55 > d + s.blend) continue;
        const e = s.dist(x, y, w);
        const h = Math.max(s.blend - Math.abs(d - e), 0) / s.blend;
        d = Math.min(d, e) - h * h * s.blend * 0.25;
      }
    }
    return d;
  };
  field.within = (x, y, z, r) => {
    const w = Math.abs(z);
    const room = Math.abs(field(x, y, w)) + 2.4 * r;
    return blendShapes(shapes.filter((s) => s.dist(x, y, w) < room + s.blend));
  };
  return field;
}

/** A plain triangle skin with a normal per vertex. */
export interface Skin {
  pos: number[];
  nor: number[];
  tri: number[];
}

/** Skins a mirror-symmetric field with cells of size `h` (surface nets). */
export function skinField(field: Field, min: Vec3, max: Vec3, h: number): Skin {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1;
  const ny = Math.ceil((max[1] - min[1]) / h) + 1;
  const nz = Math.ceil(max[2] / h) + 2;
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const X = (i: number) => min[0] + i * h;
  const Y = (j: number) => min[1] + j * h;
  // Sample 0 sits half a cell behind the mirror, so cell 0 straddles it
  const Z = (k: number) => (k - 0.5) * h;
  const values = new Float32Array(nx * ny * nz).fill(1);

  // Only blocks near the surface are sampled in full
  const B = 5;
  const near = h * B * 0.87 * 1.7;
  const wide = Math.ceil(nx / B), high = Math.ceil(ny / B);
  const local: Field[] = [];
  for (let bk = 0; bk < nz; bk += B)
    for (let bj = 0; bj < ny; bj += B)
      for (let bi = 0; bi < nx; bi += B) {
        const mx = X(bi + B / 2 - 0.5), my = Y(bj + B / 2 - 0.5), mz = Math.max(0, Z(bk + B / 2 - 0.5));
        const c = field(mx, my, mz);
        const full = Math.abs(c) < near;
        const f = full && field.within ? field.within(mx, my, mz, h * B) : field;
        local[bi / B + wide * (bj / B + high * (bk / B))] = f;
        for (let k = bk; k < Math.min(nz, bk + B); k++)
          for (let j = bj; j < Math.min(ny, bj + B); j++)
            for (let i = bi; i < Math.min(nx, bi + B); i++)
              values[at(i, j, k)] = full ? f(X(i), Y(j), Z(k)) : c;
      }

  const pos: number[] = [];
  const nor: number[] = [];
  const tri: number[] = [];
  const cell = new Int32Array(nx * ny * nz).fill(-1);
  const e = h * 0.35;
  const g = [0, 0, 0];
  const slope = (field: Field, x: number, y: number, z: number) => {
    const a = field(x + e, y - e, z - e), b = field(x - e, y - e, z + e);
    const c = field(x - e, y + e, z - e), d = field(x + e, y + e, z + e);
    g[0] = a - b - c + d;
    g[1] = -a - b + c + d;
    g[2] = -a + b - c + d;
    const l = Math.hypot(g[0], g[1], g[2]) || 1;
    g[0] /= l;
    g[1] /= l;
    g[2] /= l;
  };
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => at(c & 1, (c >> 1) & 1, c >> 2));
  const edges = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const o = at(i, j, k);
        let inside = 0;
        for (let c = 0; c < 8; c++) if (values[o + corners[c]] < 0) inside++;
        if (!inside || inside === 8) continue;
        let x = 0, y = 0, z = 0, n = 0;
        for (let q = 0; q < 24; q += 2) {
          const a = edges[q], b = edges[q + 1];
          const va = values[o + corners[a]], vb = values[o + corners[b]];
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          x += (a & 1) + t * ((b & 1) - (a & 1));
          y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1));
          z += (a >> 2) + t * ((b >> 2) - (a >> 2));
          n++;
        }
        let px = X(i) + (x / n) * h, py = Y(j) + (y / n) * h, pz = k ? Z(k) + (z / n) * h : 0;
        // Settle onto the true surface
        const f = local[Math.floor(i / B) + wide * (Math.floor(j / B) + high * Math.floor(k / B))];
        const d = THREE.MathUtils.clamp(f(px, py, pz), -h * 0.5, h * 0.5);
        slope(f, px, py, pz);
        px -= g[0] * d;
        py -= g[1] * d;
        if (k) pz = Math.max(h * 0.02, pz - g[2] * d);
        cell[o] = pos.length / 3;
        pos.push(px, py, pz);
        nor.push(g[0], g[1], k ? g[2] : 0);
      }

  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) tri.push(a, c, b, a, d, c);
    else tri.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = at(i, j, k);
        const s = values[o] < 0;
        if (s !== values[at(i + 1, j, k)] < 0)
          quad(cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[o], cell[at(i, j - 1, k)], !s);
        if (s !== values[at(i, j + 1, k)] < 0)
          quad(cell[at(i - 1, j, k - 1)], cell[at(i - 1, j, k)], cell[o], cell[at(i, j, k - 1)], !s);
        if (s !== values[at(i, j, k + 1)] < 0)
          quad(cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[o], cell[at(i - 1, j, k)], !s);
      }

  // Mirror. Vertices on the centre line are shared, so the halves are one skin.
  const count = pos.length / 3;
  const twin = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    if (pos[i * 3 + 2] === 0) {
      twin[i] = i;
      continue;
    }
    twin[i] = pos.length / 3;
    pos.push(pos[i * 3], pos[i * 3 + 1], -pos[i * 3 + 2]);
    nor.push(nor[i * 3], nor[i * 3 + 1], -nor[i * 3 + 2]);
  }
  for (let i = 0, n = tri.length; i < n; i += 3) tri.push(twin[tri[i]], twin[tri[i + 2]], twin[tri[i + 1]]);
  return { pos, nor, tri };
}

export interface Marking {
  color: number;
  /** Negative where the paint goes. */
  mask: Field;
  /** Shapes the paint stays close to; the rest of the skin is skipped. */
  on?: Shape[];
}

/** Paints `markings` over a base colour, in order, cutting triangles along every edge of the paint. */
export function paintSkin(skin: Skin, base: number, markings: Marking[]): THREE.BufferGeometry {
  const { pos, nor } = skin;
  let tri = skin.tri;
  let paint = new Array<number>(tri.length / 3).fill(base);
  for (const { color, mask, on } of markings) {
    const m = new Float32Array(pos.length / 3);
    for (let i = 0; i < m.length; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const close = !on || on.some(({ center: c, reach }) => (x - c[0]) ** 2 + (y - c[1]) ** 2 + (Math.abs(z) - c[2]) ** 2 < (reach + 0.12) ** 2);
      m[i] = close ? mask(x, y, z) : 1;
    }
    const cuts = new Map<number, number>();
    const limit = m.length;
    const cut = (a: number, b: number) => {
      const key = a < b ? a * limit + b : b * limit + a;
      let id = cuts.get(key);
      if (id === undefined) {
        // Two false-position steps put the edge on the line, not on the mesh
        let lo = 0, hi = 1, at = m[a], bt = m[b], t = 0.5;
        for (let r = 0; r < 3; r++) {
          t = THREE.MathUtils.clamp(lo + ((hi - lo) * at) / (at - bt), lo + (hi - lo) * 0.02, hi - (hi - lo) * 0.02);
          const q = mask(pos[a * 3] + t * (pos[b * 3] - pos[a * 3]), pos[a * 3 + 1] + t * (pos[b * 3 + 1] - pos[a * 3 + 1]), pos[a * 3 + 2] + t * (pos[b * 3 + 2] - pos[a * 3 + 2]));
          if (q < 0 === at < 0) {
            lo = t;
            at = q;
          } else {
            hi = t;
            bt = q;
          }
        }
        id = pos.length / 3;
        for (let c = 0; c < 3; c++) {
          pos.push(pos[a * 3 + c] + t * (pos[b * 3 + c] - pos[a * 3 + c]));
          nor.push(nor[a * 3 + c] + t * (nor[b * 3 + c] - nor[a * 3 + c]));
        }
        cuts.set(key, id);
      }
      return id;
    };
    const nextTri: number[] = [];
    const nextPaint: number[] = [];
    for (let i = 0; i < tri.length; i += 3) {
      const was = paint[i / 3];
      const v = [tri[i], tri[i + 1], tri[i + 2]];
      const inside = v.map((q) => m[q] < 0);
      const n = Number(inside[0]) + Number(inside[1]) + Number(inside[2]);
      if (n === 0 || n === 3) {
        nextTri.push(...v);
        nextPaint.push(n ? color : was);
        continue;
      }
      // The corner that is alone on its side of the line
      const lone = inside.findIndex((q) => q === (n === 1));
      const a = v[lone], b = v[(lone + 1) % 3], c = v[(lone + 2) % 3];
      const ab = cut(a, b), ac = cut(a, c);
      nextTri.push(a, ab, ac, ab, b, c, ab, c, ac);
      const [mine, rest] = n === 1 ? [color, was] : [was, color];
      nextPaint.push(mine, rest, rest);
    }
    tri = nextTri;
    paint = nextPaint;
  }

  // One vertex for each colour that meets there keeps every edge crisp
  const shades = new Map<number, THREE.Color>();
  const seen = new Map<number, number>();
  const outPos: number[] = [], outNor: number[] = [], outCol: number[] = [], index: number[] = [];
  const total = pos.length / 3;
  const slots = [...new Set(paint)];
  for (let i = 0; i < tri.length; i++) {
    const c = paint[(i / 3) | 0];
    const key = tri[i] + total * slots.indexOf(c);
    let id = seen.get(key);
    if (id === undefined) {
      id = outPos.length / 3;
      seen.set(key, id);
      const v = tri[i] * 3;
      let shade = shades.get(c);
      if (!shade) shades.set(c, (shade = new THREE.Color(c)));
      outPos.push(pos[v], pos[v + 1], pos[v + 2]);
      outNor.push(nor[v], nor[v + 1], nor[v + 2]);
      outCol.push(shade.r, shade.g, shade.b);
    }
    index.push(id);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(outPos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(outNor, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(outCol, 3));
  geo.setIndex(index);
  return geo;
}

/** Walks from `from` along `dir` to the surface of the field. */
export function meet(field: Field, from: THREE.Vector3, dir: THREE.Vector3, far = 3): THREE.Vector3 {
  const p = from.clone();
  let inside = 0;
  let outside = far;
  for (let t = 0.05; t < far; t += 0.05) {
    if (field(from.x + dir.x * t, from.y + dir.y * t, from.z + dir.z * t) > 0) {
      outside = t;
      break;
    }
    inside = t;
  }
  for (let i = 0; i < 12; i++) {
    const t = (inside + outside) / 2;
    if (field(from.x + dir.x * t, from.y + dir.y * t, from.z + dir.z * t) > 0) outside = t;
    else inside = t;
  }
  return p.addScaledVector(dir, inside);
}
