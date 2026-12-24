// Shared parts of the Voyage Sea Chart islands: camera, light, terrain, sculpting
// and small reusable models. The islands themselves are in the isles-*.js files.
// Every island shares one camera, so the point where it meets the sea always
// lands on the same spot in the picture and the page can moor it to the water.
import * as THREE from "three";
import { Kit, box, foliage, leafGeometry, recipe, skyDome, surface } from "./kit.js";

export const PI = Math.PI;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const mix = THREE.MathUtils.lerp;
export const clamp = THREE.MathUtils.clamp;
export const step = THREE.MathUtils.smoothstep;

/* ------------------------------------------------------------------ Picture */
const VIEW = 25.6; // width in world units
const PX = 1120;
const PY = 1040;
const RISE = 0.69; // share of the picture above the waterline centre
const TILT = (34 * PI) / 180; // matches the reef ellipse in oceanWaterEngine.ts

/** The same island from the deck of a ship, for the Log Pose. */
const AT_SEA = { tilt: (9 * PI) / 180, rise: 0.86 };

function camera({ tilt = TILT, rise = RISE } = {}) {
  const h = (VIEW * PY) / PX;
  const cam = new THREE.OrthographicCamera(-VIEW / 2, VIEW / 2, h * rise, -h * (1 - rise), 1, 160);
  cam.position.set(0, Math.sin(tilt) * 70, Math.cos(tilt) * 70);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  return cam;
}

/* -------------------------------------------------------------------- Noise */
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - i, y - j];
  const [u, v] = [f * f * (3 - 2 * f), g * g * (3 - 2 * g)];
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
export const fbm = (x, y) => noise(x, y) * 0.53 + noise(x * 2.1 + 7, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3 + 3) * 0.2;

/* ----------------------------------------------------------------- Surfaces */
export const ground = (name, { rock, top, sand, extra = "" }) =>
  recipe(name, `
    float n1 = fbm(wp * 1.1), n2 = fbm(wp * 6.), y = wp.y, d = -y;
    float strata = fbm(vec3(wp.xz * .55, wp.y * 3.2));
    vec3 c = vec3(${rock}) * mix(.5, 1.3, strata) * mix(.8, 1.15, n2);
    float flatness = smoothstep(.66, .84, vN.y + (n1 - .5) * .22);
    c = mix(c, vec3(${top}) * mix(.65, 1.3, n1) * mix(.8, 1.2, n2), flatness);
    ${extra}
    c = mix(c, vec3(${sand}) * mix(.85, 1.12, n2), smoothstep(.62, .3, y + (n1 - .5) * .3) * smoothstep(.45, .8, vN.y));
    c *= mix(1., .62, smoothstep(.13, .0, y));
    if (y < 0.) {
      c = mix(c * vec3(.75, 1.05, 1.), vec3(.10, .50, .55), smoothstep(0., .8, d));
      diffuseColor.a = 1. - smoothstep(.12, 1.15, d + (n1 - .5) * .5);
    }
    float edge = .05 + .13 * n1;
    float foam = smoothstep(.07, .015, abs(d - edge)) * smoothstep(.3, .5, n2 + .12);
    foam = max(foam, .55 * smoothstep(.05, .01, abs(d - edge - .3)) * smoothstep(.48, .6, n2));
    c = mix(c, vec3(1.), foam); diffuseColor.a = max(diffuseColor.a, foam);
    diffuseColor.rgb = c; ht = n2 * .05 + strata * .1 * (1. - flatness); if (y < .02) ht = 0.;`);
recipe("tiles", "float face = abs(vN.x) > abs(vN.z) ? p.z : p.x; float r = fract(p.y * 5.5), q = abs(fract(face * 5.) - .5) * 2.; ht = r * .03 + q * .025; tone = mix(.62, 1.12, r) * mix(.78, 1.1, q) * mix(.85, 1.12, fbm(p * 3. + sd * 9.));");
recipe("fall", "float s1 = fbm(vec3(wp.xz * 7., wp.y * .7)), s2 = vn(vec3(wp.xz * 22., wp.y * 1.6)); diffuseColor.rgb = mix(vec3(.16, .58, .78), vec3(1.), smoothstep(.34, .62, s1 * .7 + s2 * .3)); ht = s2 * .02;");
recipe("canal", "float s1 = fbm(wp * vec3(3., 1., 3.)), s2 = vn(wp * 13.); diffuseColor.rgb = mix(vec3(.04, .36, .55), vec3(.22, .72, .82), s1) + smoothstep(.72, .85, s2) * .35;");
recipe("hide", "vec3 q = p; float w = fbm(q * vec3(.5, .5, .5)); float fold = abs(sin(q.y * 6.5 + w * 9. + sin(q.x * 1.3) * 1.2)); float fine = vn(q * vec3(5., 16., 5.)); float n = fbm(q * 1.6); fold = mix(1., fold, smoothstep(.35, .65, n)); ht = fold * .026 + fine * .03; tone = mix(.8, 1.06, fold) * mix(.72, 1.2, n) * mix(.86, 1.08, fine); float ms = smoothstep(.45, .8, vN.y + (n - .5) * .7) * smoothstep(8.4, 9.9, wp.y) * smoothstep(-6.2, -4.2, wp.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .27, .06), ms * .85); tone *= mix(.45, 1., smoothstep(.0, 1.2, wp.y));");
recipe("shell", "float n = fbm(p * 1.4), s = vn(p * 9.); tone = mix(.86, 1.04, n); ht = n * .02; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .78, .84), smoothstep(.72, .8, s) * .35);");
recipe("panel", "vec2 g = abs(fract(vec2((abs(vN.x) > abs(vN.z) ? p.z : p.x) * 1.6, p.y * 1.9)) - .5); float seam = smoothstep(.46, .49, max(g.x, g.y)); tone = mix(.85, 1.1, fbm(p * 3. + sd * 5.)) * mix(1., .55, seam); ht = -seam * .02;");
recipe("bubble", "float fr = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.6); diffuseColor.rgb *= mix(vec3(.75, .95, 1.), vec3(1., .82, .97), fbm(p * 1.3)); diffuseColor.a = mix(.03, .8, fr);");

export const SHAPES = {
  box: () => box(0.05, 2),
  cyl: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 40),
  cone: () => new THREE.ConeGeometry(0.5, 1, 32),
  ball: () => new THREE.SphereGeometry(0.5, 32, 22),
  dome: () => new THREE.SphereGeometry(0.5, 32, 14, 0, PI * 2, 0, PI / 2),
  ring: () => new THREE.TorusGeometry(0.5, 0.03, 12, 90).rotateX(PI / 2),
  rim: () => new THREE.TorusGeometry(0.5, 0.011, 12, 120).rotateX(PI / 2),
  arch: () => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(-0.5, 0.6); s.absarc(0, 0.6, 0.5, PI, 0, true); s.lineTo(0.5, 0); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -0.5); },
  gable: () => new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]), { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5),
  taper: () => new THREE.CylinderGeometry(0.32, 0.5, 1, 36),
  hex: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
  pyramid: () => new THREE.ConeGeometry(0.7071, 1, 4).rotateY(PI / 4),
  wheel: () => new THREE.TorusGeometry(0.5, 0.012, 10, 96),
  hoop: () => new THREE.TorusGeometry(0.5, 0.05, 12, 64),
  rock: () => { const g = new THREE.IcosahedronGeometry(0.5, 2); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)]; const n = 0.8 + 0.5 * noise(x * 4 + 9, y * 4 + z * 5); a.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals(); return g; },
  heart: () => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-0.75, 0, -0.5, 0.55, 0, 0.22); s.bezierCurveTo(0.5, 0.55, 0.75, 0, 0, -0.5); return new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 4, curveSegments: 24 }).translate(0, 0, -0.35); },
  gear: () => { const s = new THREE.Shape(); const n = 14; for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * PI * 2; const r = i % 4 < 2 ? 0.5 : 0.41; s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } s.holes.push(new THREE.Path().absarc(0, 0, 0.14, 0, PI * 2, true)); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5); },
  onion: () => new THREE.LatheGeometry([[0.4, 0], [0.5, 0.16], [0.49, 0.32], [0.36, 0.52], [0.17, 0.7], [0.06, 0.86], [0, 1]].map(([a, b]) => new THREE.Vector2(a, b)), 40),
  hip: () => pagodaRoof(),
  leaf: () => leafGeometry(0.62, 0.3, 2),
  puff: () => { const g = new THREE.IcosahedronGeometry(0.5, 5); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)]; const k = 1 + 0.14 * Math.sin(x * 13 + y * 8) * Math.sin(y * 12 + z * 11) + 0.07 * Math.sin(z * 25 + x * 19); a.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; },
};
export const MATS = {
  plaster: () => surface(0xffffff, "stone", { rough: 0.9 }),
  stone: () => surface(0xffffff, "stone", { rough: 0.92 }),
  wood: () => surface(0xffffff, "wood", { axis: "y", rough: 0.75 }),
  tiles: () => surface(0xffffff, "tiles", { rough: 0.72, side: THREE.DoubleSide }),
  fall: () => surface(0xffffff, "fall", { rough: 0.35 }),
  canal: () => surface(0xffffff, "canal", { rough: 0.12, envMapIntensity: 2 }),
  panel: () => surface(0xffffff, "panel", { rough: 0.45, metal: 0.25 }),
  metal: () => surface(0xffffff, "metal", { rough: 0.35, metal: 0.75, envMapIntensity: 2 }),
  gloss: () => surface(0xffffff, "plain", { rough: 0.22, envMapIntensity: 1.5 }),
  cloth: () => surface(0xffffff, "cloth", { rough: 0.95, side: THREE.DoubleSide }),
  leaf: () => surface(0xffffff, "leaf", { rough: 0.62, side: THREE.DoubleSide, thin: 0.8 }),
  soft: () => surface(0xffffff, "plain", { rough: 1 }),
  bubble: () => surface(0xffffff, "bubble", { rough: 0.08, transparent: true, depthWrite: false, envMapIntensity: 1.5 }),
  flame: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.5, 1.2), transparent: true, opacity: 0.9 }),
  glow: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.6) }),
};

/** Four-sided roof with swept eaves. Eaves span 1 x 1, the rise is 1. */
function pagodaRoof() {
  const pos = [];
  const idx = [];
  const [N, M] = [16, 9];
  for (let side = 0; side < 4; side++) {
    const base = pos.length / 3;
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const t = j / M;
      const s = (i / N) * 2 - 1;
      const half = mix(0.5, 0.17, t);
      const y = t ** 1.55 + 0.34 * (1 - t) ** 3 * Math.abs(s) ** 3.5;
      const p = V(s * half, y, half).applyAxisAngle(V(0, 1, 0), (side * PI) / 2);
      pos.push(p.x, p.y, p.z);
      if (i < N && j < M) { const a = base + j * (N + 1) + i; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------------------------------------------------------- Smooth sculpting */
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const capsule = (p, a, b, r1, r2) => {
  const [bx, by, bz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [px, py, pz] = [p.x - a[0], p.y - a[1], p.z - a[2]];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - mix(r1, r2, t);
};
export const blob = (p, c, r) => {
  const [x, y, z] = [(p.x - c[0]) / r[0], (p.y - c[1]) / r[1], (p.z - c[2]) / r[2]];
  const k = Math.hypot(x, y, z);
  return (k - 1) * Math.min(r[0], r[1], r[2]);
};
/** Turns a distance function into a smooth mesh (surface nets). */
export function sculpt(f, lo, hi, cell) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1);
  const at = (i, j, k) => i + n[0] * (j + n[1] * k);
  const val = new Float32Array(n[0] * n[1] * n[2]);
  const p = V(0, 0, 0);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) val[at(i, j, k)] = f(p.set(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell));
  const vert = new Int32Array(val.length).fill(-1);
  const pos = [];
  const nor = [];
  const idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const e = cell * 0.5;
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const c = [];
    for (let q = 0; q < 8; q++) c.push(val[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]);
    let [sx, sy, sz, m] = [0, 0, 0, 0];
    for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) {
      const t = c[a] / (c[a] - c[b]);
      sx += mix(a & 1, b & 1, t); sy += mix((a >> 1) & 1, (b >> 1) & 1, t); sz += mix(a >> 2, b >> 2, t); m++;
    }
    if (!m) continue;
    vert[at(i, j, k)] = pos.length / 3;
    const [X, Y, Z] = [lo[0] + (i + sx / m) * cell, lo[1] + (j + sy / m) * cell, lo[2] + (k + sz / m) * cell];
    pos.push(X, Y, Z);
    const g = V(f(p.set(X + e, Y, Z)) - f(p.set(X - e, Y, Z)), f(p.set(X, Y + e, Z)) - f(p.set(X, Y - e, Z)), f(p.set(X, Y, Z + e)) - f(p.set(X, Y, Z - e))).normalize();
    nor.push(g.x, g.y, g.z);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const a = val[at(i, j, k)] < 0;
    const quad = (inside, q) => { if (q.some((v) => v < 0)) return; const [r, s, t, u] = inside ? q : [q[0], q[3], q[2], q[1]]; idx.push(r, s, t, r, t, u); };
    if (a !== val[at(i + 1, j, k)] < 0) quad(a, [vert[at(i, j - 1, k - 1)], vert[at(i, j, k - 1)], vert[at(i, j, k)], vert[at(i, j - 1, k)]]);
    if (a !== val[at(i, j + 1, k)] < 0) quad(a, [vert[at(i - 1, j, k - 1)], vert[at(i - 1, j, k)], vert[at(i, j, k)], vert[at(i, j, k - 1)]]);
    if (a !== val[at(i, j, k + 1)] < 0) quad(a, [vert[at(i - 1, j - 1, k)], vert[at(i, j - 1, k)], vert[at(i, j, k)], vert[at(i - 1, j, k)]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.setIndex(idx);
  return g;
}

/* ------------------------------------------------------------- Shared pieces */
export function terrain(h, reach = 11.8) {
  const [R, A] = [300, 520];
  const pos = [0, h(0, 0), 0];
  const idx = [];
  for (let i = 1; i <= R; i++) for (let j = 0; j < A; j++) {
    const r = (i / R) * reach;
    const a = (j / A) * PI * 2;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    pos.push(x, h(x, z), z);
    const at = (q, w) => (q === 0 ? 0 : 1 + (q - 1) * A + (w % A));
    if (i === 1) idx.push(0, at(1, j + 1), at(1, j));
    else idx.push(at(i - 1, j), at(i - 1, j + 1), at(i, j), at(i - 1, j + 1), at(i, j + 1), at(i, j));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** Distance inland from a wobbly coast: positive on land, negative at sea. */
export const coast = (R, seed, wob = 1) => (x, z) => {
  const a = Math.atan2(z, x);
  return R * (1 + wob * (0.05 * Math.sin(a * 3 + seed) + 0.035 * Math.sin(a * 5 + seed * 2.3) + 0.02 * Math.sin(a * 11 + seed))) + (fbm(x * 0.7 + seed, z * 0.7) - 0.5) * 1.5 * wob - Math.hypot(x, z);
};
export const beach = (d) => (d > 0 ? Math.min(d * 0.32, 0.42) : d * 0.5);

export class Isle extends Kit {
  constructor(scene, seed, night) {
    super(scene, seed);
    this.night = night;
    this.mats = {};
    this.kept = [];
  }
  /** `add("box:wood", ...)` makes the part the first time it is used. */
  add(name, ...rest) {
    if (!this.parts[name]) {
      const [shape, mat] = name.split(":");
      this.part(name, SHAPES[shape](), (this.mats[mat] ??= MATS[mat]()), !["glow", "bubble", "flame"].includes(mat));
    }
    this.put(name, ...rest);
  }
  solid(geometry, mat, color) {
    const m = MATS[mat]?.() ?? surface(0xffffff, mat, { rough: 0.95 });
    m.color.set(color ?? 0xffffff);
    return this.mesh(geometry, m);
  }
  land(h, name) {
    const m = this.mesh(terrain(h), surface(0xffffff, name, { rough: 0.96, transparent: true }));
    m.castShadow = true;
    this.height = h;
    return m;
  }
  lamp(x, y, z, power = 9, color = 0xff9a3c, reach = 5) {
    if (!this.night) return;
    const l = new THREE.PointLight(color, power, reach, 1.7);
    l.position.set(x, y, z);
    this.scene.add(l);
  }
  window(x, y, z, w, h, ry = 0, odds = 0.72) {
    const lit = this.night && this.r() < odds;
    this.add(lit ? "box:glow" : "box:gloss", x, y, z, w, h, 0.05, 0, ry, 0, lit ? this.pick([0xffb347, 0xff9d2e, 0xffc56b]) : 0x23384a);
  }
  house(x, y, z, ry, { w = 0.9, h = 0.8, d = 0.8, wall, roof, pitch = 0.6, floors = 1, trim = 0x6b4a30 }) {
    this.frame(x, y, z, ry);
    this.add("box:plaster", 0, h / 2 - 0.1, 0, w, h + 0.2, d, 0, 0, 0, wall);
    this.add("gable:tiles", 0, h - 0.03, 0, w * 1.22, w * pitch, d * 1.2, 0, 0, 0, roof);
    this.add("gable:plaster", 0, h - 0.02, 0, w * 0.98, w * pitch * 0.82, d * 1.02, 0, 0, 0, wall);
    for (let f = 0; f < floors; f++) {
      const wy = (h / floors) * (f + 0.6);
      const n = Math.max(2, Math.round(w / 0.34));
      for (let i = 0; i < n; i++) this.window((i - (n - 1) / 2) * (w / n), wy, d / 2 + 0.005, w * 0.13, (h / floors) * 0.36);
      for (const s of [-1, 1]) for (const q of [-0.22, 0.22]) this.window(s * (w / 2 + 0.005), wy, q * d, d * 0.15, (h / floors) * 0.36, PI / 2);
    }
    this.add("box:wood", 0, 0.16, d / 2 + 0.02, 0.16, 0.36, 0.05, 0, 0, 0, trim);
    this.frame(0, 0, 0);
  }
  tree(x, y, z, s, colors, trunk = 0x5b3b22) {
    this.add("cyl:wood", x, y + s * 0.45, z, s * 0.14, s * 1.1, s * 0.14, 0, 0, this.between(-0.12, 0.12), trunk);
    this.canopy(x, y + s * 1.15, z, s * 0.62, s * 0.5, s * 0.62, colors, 130, s * 0.24);
    this.canopy(x + s * 0.35, y + s * 0.9, z + s * 0.12, s * 0.4, s * 0.32, s * 0.4, colors, 60, s * 0.22);
  }
  /** Leaves over a dark core, so no sky shows through. */
  canopy(x, y, z, rx, ry, rz, colors, count, size) {
    const core = new THREE.Color(colors[colors.length - 1]).multiplyScalar(0.6).getHex();
    this.add("puff:soft", x, y, z, rx * 1.55, ry * 1.55, rz * 1.55, 0, this.r() * 6, 0, core);
    this.lists["leaf:leaf"] ?? (this.add("leaf:leaf", 0, -9, 0, 0.001), 0);
    foliage(this, "leaf:leaf", x, y, z, rx, ry, rz, count, size, colors);
  }
  tube(points, r, mat, color, closed = false, taper) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => V(...p)), closed);
    const g = new THREE.TubeGeometry(curve, points.length * 14, r, 14, closed);
    if (taper !== undefined) {
      const a = g.attributes.position;
      const at = V(0, 0, 0);
      for (let i = 0; i < a.count; i++) {
        const t = Math.floor(i / 15) / (points.length * 14);
        curve.getPointAt(t, at);
        const k = mix(1, taper, t);
        a.setXYZ(i, at.x + (a.getX(i) - at.x) * k, at.y + (a.getY(i) - at.y) * k, at.z + (a.getZ(i) - at.z) * k);
      }
    }
    return this.solid(g, mat, color);
  }
  /* Reusable models. `y` is always where the thing stands. */
  /** Keep scattered things away from here. */
  keep(x, z, r) { this.kept.push([x, z, r]); }
  /** Up to `n` random spots between two radii that pass `ok(x, z, y)`. */
  scatter(n, r0, r1, ok, fn, gap = 0) {
    let got = 0;
    for (let i = 0; i < n * 40 && got < n; i++) {
      const a = this.r() * PI * 2;
      const r = Math.sqrt(mix(r0 * r0, r1 * r1, this.r()));
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      const y = this.height(x, z);
      if (y < 0.3 || this.kept.some(([p, q, s]) => Math.hypot(x - p, z - q) < s + gap) || !ok(x, z, y)) continue;
      got++;
      if (gap) this.keep(x, z, gap);
      fn(x, y, z, a);
    }
  }
  /** Moves a mesh into the current local frame. */
  here(mesh) { mesh.updateMatrix(); mesh.applyMatrix4(this.M); return mesh; }
  lathe(points, mat, color, x = 0, y = 0, z = 0, seg = 72) {
    const m = this.solid(new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a, b)), seg), mat, color);
    m.position.set(x, y, z);
    return m;
  }
  palm(x, y, z, s, lean = 0.3) {
    const a = this.r() * 6.28;
    const at = (t) => [x + Math.cos(a) * lean * s * t * t, y + s * 1.7 * t, z + Math.sin(a) * lean * s * t * t];
    for (let i = 0; i < 7; i++) { const [p, q, r] = at((i + 0.5) / 7); this.add("cyl:wood", p, q, r, s * (0.17 - i * 0.012), s * 0.28, s * (0.17 - i * 0.012), Math.sin(a) * lean * 0.5, 0, -Math.cos(a) * lean * 0.5, i % 2 ? 0x8d6a42 : 0x7a5834); }
    const [p, q, r] = at(1);
    for (let i = 0; i < 20; i++) this.add("leaf:leaf", p, q, r, s * 0.46, s * this.between(1.1, 1.4), s * 2.3, i % 2 ? -1.15 : -0.6, (i / 16) * 6.28 + this.between(-0.1, 0.1), 0, this.pick([0x5f9a2f, 0x7ab23c, 0x4a8228]));
    for (let i = 0; i < 3; i++) this.add("ball:wood", p + Math.cos(i * 2.1) * s * 0.1, q - s * 0.06, r + Math.sin(i * 2.1) * s * 0.1, s * 0.15, undefined, undefined, 0, 0, 0, 0x6b4526);
  }
  pine(x, y, z, s, color, snow = false) {
    this.add("cyl:wood", x, y + 0.15 * s, z, 0.12 * s, 0.5 * s, 0.12 * s, 0, 0, 0, 0x4b3220);
    for (let q = 0; q < 4; q++) {
      this.add("cone:leaf", x, y + s * (0.45 + q * 0.28), z, s * (0.78 - q * 0.16), s * 0.54, s * (0.78 - q * 0.16), 0, q, 0, color);
      if (snow) this.add("cone:soft", x, y + s * (0.54 + q * 0.28), z, s * (0.62 - q * 0.14), s * 0.42, s * (0.62 - q * 0.14), 0, q, 0, 0xf6fbff);
    }
  }
  deadTree(x, y, z, s, color = 0x3a3036) {
    const limb = (p, q, r1, depth, dir) => {
      const L = s * (depth === 3 ? 0.8 : 0.5 * 0.8 ** (3 - depth));
      const b = p.clone().addScaledVector(dir, L);
      const m = p.clone().add(b).multiplyScalar(0.5);
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir), "YXZ");
      this.add("taper:wood", m.x, m.y, m.z, r1, L * 1.06, r1, e.x, e.y, e.z, color);
      if (depth) for (let i = 0; i < (depth === 3 ? 4 : 2); i++) { const a = this.r() * 6.28; limb(b, 0, r1 * 0.6, depth - 1, dir.clone().multiplyScalar(0.9).add(V(Math.cos(a) * 0.8, this.between(0, 0.45), Math.sin(a) * 0.8)).normalize()); }
    };
    limb(V(x, y - 0.1, z), 0, s * 0.22, 3, V(this.between(-0.15, 0.15), 1, this.between(-0.1, 0.1)).normalize());
  }
  flag(x, y, z, h, color, w = 0.9) {
    this.add("cyl:wood", x, y + h / 2, z, 0.07, h, 0.07, 0, 0, 0, 0x5d4a3a);
    for (let i = 0; i < 5; i++) this.add("box:cloth", x + w * (0.1 + i * 0.2), y + h - w * 0.32 + Math.sin(i * 1.4) * 0.04, z + Math.sin(i * 1.5) * 0.07, w * 0.215, w * 0.6, 0.03, 0, Math.cos(i * 1.5) * -0.35, 0, color);
  }
  /** Round tower with windows and a pointed, domed or battlemented top. */
  tower(x, y, z, r, h, { wall = 0xe9e2d2, roof, mat = "stone", top = 1.5, shape = "cone", roofMat = "tiles", rows = 2, trim = 0x8f8676 } = {}) {
    this.add(`cyl:${mat}`, x, y + h / 2 - 0.2, z, r * 2, h + 0.4, r * 2, 0, 0, 0, wall);
    this.add(`cyl:${mat}`, x, y + h, z, r * 2.25, r * 0.3, r * 2.25, 0, 0, 0, trim);
    for (let f = 0; f < rows; f++) for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 1.3 - 0.2 + f * 0.25; this.window(x + Math.cos(a) * r, y + (h * (f + 0.65)) / rows, z + Math.sin(a) * r, r * 0.26, Math.min(0.5, (h / rows) * 0.3), PI / 2 - a); }
    if (roof !== undefined) this.add(`${shape}:${roofMat}`, x, y + h + r * 0.12 + (shape === "cone" ? (r * top) / 2 : 0), z, r * 2.5, r * top, r * 2.5, 0, 0, 0, roof);
    else for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; this.add(`box:${mat}`, x + Math.cos(a) * r, y + h + r * 0.28, z + Math.sin(a) * r, r * 0.34, r * 0.34, r * 0.2, 0, PI / 2 - a, 0, wall); }
  }
  /** Straight wall with battlements between two points on the ground plan. */
  rampart([x1, z1], [x2, z2], y, h, color, mat = "stone", t = 0.4) {
    const L = Math.hypot(x2 - x1, z2 - z1);
    this.frame((x1 + x2) / 2, y, (z1 + z2) / 2, -Math.atan2(z2 - z1, x2 - x1));
    this.add(`box:${mat}`, 0, h / 2 - 0.2, 0, L + t * 0.5, h + 0.4, t, 0, 0, 0, color);
    const n = Math.max(2, Math.round(L / 0.42));
    for (let i = 0; i < n; i++) this.add(`box:${mat}`, ((i + 0.5) / n - 0.5) * L, h + 0.1, 0, (L / n) * 0.55, 0.24, t * 1.05, 0, 0, 0, color);
    this.frame(0, 0, 0);
  }
  windmill(x, y, z, s, ry, { wall = 0xf4ead6, roof = 0xb9472f } = {}) {
    this.frame(x, y, z, ry);
    this.add("taper:plaster", 0, 1.25 * s, 0, 1.7 * s, 2.7 * s, 1.7 * s, 0, 0, 0, wall);
    this.add("cone:tiles", 0, 2.95 * s, 0, 1.5 * s, 0.9 * s, 1.5 * s, 0, 0, 0, roof);
    this.add("arch:wood", 0, 0, 0.72 * s, 0.34 * s, 0.5 * s, 0.2 * s, 0, 0, 0, 0x6b4a30);
    for (const h of [1.1, 1.8]) this.window(0, h * s, (0.82 - h * 0.13) * s, 0.2 * s, 0.28 * s, 0, 0.95);
    this.add("cyl:wood", 0, 2.5 * s, 0.75 * s, 0.16 * s, 0.7 * s, 0.16 * s, PI / 2, 0, 0, 0x5b3b22);
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + 0.4;
      const p = (u, v) => [(Math.cos(a) * u - Math.sin(a) * v) * s, (2.5 + Math.sin(a) * u + Math.cos(a) * v) * s, 1.08 * s];
      this.add("box:wood", ...p(0.85, 0), 1.75 * s, 0.07 * s, 0.06 * s, 0, 0, a, 0x6b4a30);
      this.add("box:cloth", ...p(1.0, 0.2), 1.3 * s, 0.36 * s, 0.03 * s, 0, 0, a, 0xfaf3e2);
      for (let q = 0; q < 5; q++) this.add("box:wood", ...p(0.4 + q * 0.3, 0.2), 0.035 * s, 0.38 * s, 0.05 * s, 0, 0, a, 0x8a6642);
    }
    this.frame(0, 0, 0);
  }
  steps(x, z, ry, y0, y1, w, run, color = 0xe6dcc6, mat = "stone") {
    const n = Math.max(3, Math.round((y1 - y0) / 0.13));
    this.frame(x, 0, z, ry);
    for (let i = 0; i < n; i++) { const y = mix(y0, y1, (i + 1) / n); this.add(`box:${mat}`, 0, y - (y - y0 + 0.3) / 2, -(i + 0.5) * (run / n), w, y - y0 + 0.3, run / n + 0.02, 0, 0, 0, color); }
    this.frame(0, 0, 0);
  }
  spray(x, y, z, r, n, s = 0.3) { for (let i = 0; i < n; i++) { const a = this.r() * 6.28; const q = r * Math.sqrt(this.r()); this.add("ball:soft", x + Math.cos(a) * q, y + this.r() * s, z + Math.sin(a) * q, this.between(s * 0.4, s * 1.1), undefined, undefined, 0, 0, 0, 0xffffff); } }
  cloud(x, y, z, s, n = 7, color = 0xffffff) { for (let i = 0; i < n; i++) { const a = this.r() * 6.28; const q = s * 0.6 * Math.sqrt(this.r()); const w = s * this.between(0.6, 1); this.add("puff:soft", x + Math.cos(a) * q * 1.4, y + this.between(-0.1, 0.15) * s, z + Math.sin(a) * q * 0.7, w, w * 0.62, w, 0, a, 0, color); } }
  pier(x, z, ry, len, w = 0.7) {
    this.frame(x, 0, z, ry);
    for (let i = 0; i < len / 0.17; i++) this.add("box:wood", this.between(-0.02, 0.02), 0.34, i * 0.17, w, 0.07, 0.15, 0, 0, 0, this.pick([0x9a6a3e, 0x8a5c34, 0xa87848]));
    for (let i = 0; i <= len; i += 0.9) for (const s of [-1, 1]) this.add("cyl:wood", (s * w) / 2, 0.22, i, 0.13, 0.62, 0.13, 0, 0, 0, 0x5d3f26);
    this.frame(0, 0, 0);
  }
  boat(x, z, ry, s, { hull = 0x8a4f2a, sail = 0xf6ecd6, stripe, prow = false }) {
    const g = new THREE.SphereGeometry(0.5, 40, 24, 0, PI * 2, PI / 2, PI / 2);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const [px, py, pz] = [a.getX(i), a.getY(i), a.getZ(i)]; const t = Math.abs(pz) * 2; a.setXYZ(i, px * 0.52 * (1 - t ** 3 * 0.6), py * 0.55 + t ** 3 * (prow ? 0.34 : 0.14), pz * 1.6); }
    g.computeVertexNormals();
    const m = this.solid(g, "wood", hull);
    m.material.side = THREE.DoubleSide;
    m.position.set(x, 0.2 * s, z); m.rotation.y = ry; m.scale.setScalar(s);
    this.frame(x, 0.2 * s, z, ry);
    this.add("box:wood", 0, -0.02 * s, 0, 0.4 * s, 0.03 * s, 1.1 * s, 0, 0, 0, 0xb98a58);
    this.add("cyl:wood", 0, 0.62 * s, 0, 0.05 * s, 1.35 * s, 0.05 * s, 0, 0, 0, 0x6d4527);
    const rows = stripe ? 6 : 1;
    for (let q = 0; q < rows; q++) this.add("box:cloth", stripe ? (q - 2.5) * 0.16 * s : 0, 0.75 * s, 0.1 * s, (stripe ? 0.155 : 0.86) * s, 0.72 * s, 0.035 * s, 0.1, 0, 0, stripe && q % 2 ? stripe : sail);
    this.add("box:wood", 0, 1.12 * s, 0.05 * s, 1.02 * s, 0.045 * s, 0.045 * s, 0, 0, 0, 0x6d4527);
    if (prow) for (const e of [-1, 1]) this.add("ball:metal", 0, 0.42 * s, e * 0.84 * s, 0.13 * s, 0.2 * s, 0.13 * s, 0, 0, 0, 0xd49a30);
    this.frame(0, 0, 0);
  }
}

/** Beach, then a cliff up to a gently rolling top. `f.inland` is the distance from the shore. */
export const plateau = (R, seed, wob, top, { from = 0.65, to = 1.75, rough = 0.35 } = {}) => {
  const c = coast(R, seed, wob);
  const f = (x, z) => { const d = c(x, z); return beach(d) + Math.max(0, top - 0.4) * step(d, from, to) + (d > 1 ? rough * (fbm(x * 0.7, z * 0.7) - 0.45) : 0); };
  f.inland = c;
  return f;
};
/** Rugged peaks to add to a height: [x, z, height, radius]. */
export const peaks = (list, x, z, power = 1.15) => {
  let y = 0;
  for (const [px, pz, h, r] of list) { const rough = 1 + 0.5 * (fbm(x * 1.3 + px, z * 1.3) - 0.5) + 0.14 * Math.sin(Math.atan2(z - pz, x - px) * 5 + px); y += h * Math.max(0, 1 - Math.hypot(x - px, z - pz) / (r * rough)) ** power; }
  return y;
};
/** Open sea with foam where something stands in it. `dist` is the distance to it. */
export const shallows = (dist) => (x, z) => 0.03 - 0.5 * Math.max(0, dist(x, z) + (fbm(x, z) - 0.5) * 0.35);
export const SEA = "isle-sea";
recipe(SEA, `
  float d = -wp.y, n1 = fbm(wp * vec3(1.1, 0., 1.1)), n2 = fbm(vec3(wp.x * 5., 1., wp.z * 5.));
  vec3 c = vec3(.10, .50, .55); diffuseColor.a = .5 * (1. - smoothstep(.1, 1.1, d));
  float foam = smoothstep(.16, .03, abs(d - .06 - .1 * n1)) * smoothstep(.3, .5, n2 + .1);
  foam = max(foam, .7 * smoothstep(.07, .01, abs(d - .42 - .14 * n1)) * smoothstep(.42, .55, n2));
  c = mix(c, vec3(1.), foam); diffuseColor.a = max(diffuseColor.a, foam); diffuseColor.rgb = c;`);


/* --------------------------------------------------------------------- Light */
const DAY = { sun: [-0.62, 0.8, 0.5], sunColor: "#ffe8c0", sunPower: 3.9, sunSize: 0.05, skyColor: "#a9d2f5", horizon: "#e4f4f8", skyPower: 1.75, bounce: "#5fb4c4", fill: 0.75, env: 0.35, radius: 15, focus: [0, 4, 0], exposure: 0.8, glow: 0.03, saturation: 1.16 };
const NIGHT = { sun: [0.55, 0.8, 0.25], sunColor: "#a9c4ff", sunPower: 1.05, sunSize: 0.04, skyColor: "#5a7bd0", horizon: "#33529a", skyPower: 0.72, bounce: "#1d4a72", fill: 0.5, env: 0.3, radius: 15, focus: [0, 4, 0], exposure: 0.95, glow: 0.1, saturation: 1.08 };

export const picture = (build, seed, night, atSea = false) => () => {
  const scene = new THREE.Scene();
  const sky = night ? { top: "#0a1638", horizon: "#2a4a86", cover: 0.4, gain: 0.6, sunGlow: 0.2 } : { top: "#2b83d6", horizon: "#cdeaf5", cover: 0.5, gain: 1.2, sunGlow: 0.4 };
  const kit = new Isle(scene, seed, night);
  kit.frame(0, 0, 0);
  build(kit);
  kit.finish();
  return { width: PX, height: PY, frames: 160, transparent: true, scene, skyScene: new THREE.Scene().add(skyDome(sky)), camera: camera(atSea ? AT_SEA : {}), look: night ? NIGHT : DAY };
};

/** Just the surf, white on nothing. The page swells it in and out. */
export const surf = (h) => () => {
  const scene = new THREE.Scene();
  recipe("surf", "float d = -wp.y, n1 = fbm(wp * vec3(1.1, 0., 1.1) + 3.), n2 = fbm(vec3(wp.x * 4., 2., wp.z * 4.)); float f = smoothstep(.09, .02, abs(d - .3 - .16 * n1)) * smoothstep(.36, .54, n2); f = max(f, .5 * smoothstep(.06, .01, abs(d - .62 - .16 * n1)) * smoothstep(.46, .6, n2)); diffuseColor = vec4(vec3(1.), f);");
  const m = new THREE.Mesh(terrain(h), surface(0xffffff, "surf", { rough: 1, transparent: true }));
  scene.add(m);
  return { width: PX / 2, height: PY / 2, frames: 40, transparent: true, scene, camera: camera(), look: { ...DAY, skyPower: 3, exposure: 1.4 } };
};
