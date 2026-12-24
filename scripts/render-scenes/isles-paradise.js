// Paradise, the first half of the Grand Line: from Reverse Mountain to Marineford.
import * as THREE from "three";
import { recipe, surface } from "./kit.js";
import { MATS, PI, SEA, V, beach, blob, capsule, clamp, coast, fbm, ground, mix, peaks, plateau, sculpt, shallows, smin, step } from "./isle-kit.js";

const GREEN = [0x74a83a, 0x5c9330, 0x8dbb49, 0x47792a, 0x34621f];
const JUNGLE = [0x4f8f2e, 0x3d7a28, 0x6ba83a, 0x2f6320, 0x245018];
const homes = (k, n, r0, r1, ok, { wall, roof, size = [0.85, 1.15], gap = 0.8, tall = 0.35, pitch = 0.6, light = 0xff9a3c }) =>
  k.scatter(n, r0, r1, ok, (x, y, z) => {
    const two = k.r() < tall;
    k.house(x, y - 0.05, z, k.between(-0.5, 0.5) + x * 0.06, { w: k.between(...size), h: two ? 1.35 : 0.8, d: 0.85, wall: k.pick(wall), roof: k.pick(roof), floors: two ? 2 : 1, pitch });
    if (k.r() < 0.45) k.lamp(x, y + 0.6, z + 1, 4, light, 3);
  }, gap);
/** Water running down whatever is under a line of ground points. */
const stream = (k, h, points, w, mat = "fall") => {
  for (let i = 1; i < points.length; i++) {
    const [[x1, z1], [x2, z2]] = [points[i - 1], points[i]];
    const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 0.12);
    for (let j = 0; j < n; j++) {
      const [a, b] = [j / n, (j + 1) / n];
      const [xa, za, xb, zb] = [mix(x1, x2, a), mix(z1, z2, a), mix(x1, x2, b), mix(z1, z2, b)];
      const [ya, yb] = [h(xa, za), h(xb, zb)];
      const run = Math.hypot(xb - xa, zb - za);
      k.frame((xa + xb) / 2, (ya + yb) / 2 + 0.1, (za + zb) / 2, Math.atan2(xb - xa, zb - za));
      k.add(`box:${mat}`, 0, 0, 0, w, 0.16, Math.hypot(run, ya - yb) * 1.35, Math.atan2(ya - yb, run), 0, 0);
      k.frame(0, 0, 0);
    }
  }
};

/* ----------------------------------------- Reverse Mountain and the Twin Cape */
ground("isle-twincape", { rock: ".64, .20, .12", top: ".56, .27, .17", sand: ".78, .56, .42", extra: "c = mix(c, vec3(.36, .52, .16) * mix(.7, 1.2, n1), smoothstep(1.9, 1.5, y) * smoothstep(.8, .95, vN.y)); c = mix(c, vec3(.96, .95, .97), smoothstep(9.2, 10.2, y + n1) * .85);" });
const twincapeH = (() => {
  const base = plateau(8.8, 5.4, 0.9, 1.1, { rough: 0.2 });
  return (x, z) => {
    const r = Math.hypot(x * 0.82, z + 3.0);
    const crag = 1 + 0.16 * (fbm(x * 0.9, z * 0.9) - 0.5) + 0.05 * Math.sin(Math.atan2(z + 3, x) * 9);
    const m = Math.min(10.6, 13.5 * Math.max(0, 1 - r / (5.9 * crag)) ** 1.05);
    const channel = Math.exp(-((x / 0.75) ** 2)) * step(z, -3.2, -2.2);
    return base(x, z) + m * step(base.inland(x, z), 0.3, 1.5) * (1 - 0.1 * channel) - (z > 0 ? channel * 0.55 * step(base.inland(x, z), 0, 1) : channel * 0.3);
  };
})();
function twincape(k) {
  k.land(twincapeH, "isle-twincape");
  stream(k, twincapeH, [[0, -3.0], [0, 8.6]], 1.5);
  stream(k, twincapeH, [[-0.3, -3.2], [-3.4, -1.4], [-5.8, 0.6]], 0.7); stream(k, twincapeH, [[0.3, -3.2], [3.6, -1.6], [6.4, 0.2]], 0.7);
  k.spray(0, 0.1, 8.7, 1.1, 60, 0.34); k.spray(0, twincapeH(0, -3) + 0.1, -3.1, 0.9, 40, 0.4);
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const z = 3.4 + i * 0.52; k.add("rock:stone", s * (1.05 + k.r() * 0.3), twincapeH(s * 1.05, z) + 0.05, z, k.between(0.25, 0.6), 0.35, k.between(0.25, 0.5), 0, i, 0, 0xa5412c); }
  // Crocus' lighthouse
  const [x, z] = [4.6, 4.2]; const y = twincapeH(x, z);
  k.add("taper:plaster", x, y + 1.9, z, 1.7, 4.0, 1.7, 0, 0, 0, 0xfaf6ec); for (const h of [0.9, 2.3]) k.add("taper:plaster", x, y + h, z, 1.62 - h * 0.17, 0.62, 1.62 - h * 0.17, 0, 0, 0, 0xc8402f);
  k.add("cyl:wood", x, y + 3.9, z, 1.4, 0.14, 1.4, 0, 0, 0, 0x4d5a66); k.add("cyl:glow", x, y + 4.3, z, 0.7, 0.7, 0.7, 0, 0, 0, k.night ? 0xffe08a : 0xfff0b0); k.add("cone:tiles", x, y + 5.0, z, 1.25, 0.75, 1.25, 0, 0, 0, 0xc8402f);
  k.house(3.3, twincapeH(3.3, 4.6), 4.6, -0.1, { w: 1.1, h: 0.8, d: 0.9, wall: 0xf4e3c1, roof: 0x3f6f8c }); k.keep(x, z, 1.2); k.keep(3.3, 4.6, 0.9);
  k.palm(5.9, twincapeH(5.9, 3.6), 3.6, 1.1); k.palm(2.4, twincapeH(2.4, 5.6), 5.6, 0.9);
  // Laboon, scarred brow and all
  const W = (p) => { let d = blob(p, [0, 0, 0], [2.5, 3.6, 2.4]); d = smin(d, blob(p, [0, -1.0, 0.5], [2.7, 2.0, 2.4]), 0.6); return Math.max(d, -1.55 - p.y); };
  const L = new THREE.Matrix4().makeRotationY(0.35).setPosition(-5.3, 1.4, 6.5);
  const skin = k.mesh(sculpt(W, [-3, -3, -3], [3, 4, 3.3], 0.08), surface(0x2c4a72, "whale", { rough: 0.35, envMapIntensity: 1.4 })); skin.applyMatrix4(L);
  k.M.copy(L);
  for (const s of [-1, 1]) { k.add("ball:gloss", s * 1.95, 0.55, 1.65, 0.62, 0.68, 0.4, 0, s * 0.8, 0, 0xffffff); k.add("ball:gloss", s * 2.02, 0.55, 1.83, 0.28, 0.32, 0.22, 0, s * 0.8, 0, 0x0c1118); }
  for (const [u, v, a] of [[-0.7, 2.3, 0.7], [0.1, 2.6, -0.5], [0.7, 2.1, 0.5], [-0.1, 1.9, -0.8], [0.9, 2.7, -0.3], [-1.0, 1.7, -0.4]]) { const zz = 2.4 * Math.sqrt(Math.max(0, 1 - (u / 2.5) ** 2 - (v / 3.6) ** 2)); k.add("ball:soft", u, v, zz, 0.12, 0.95, 0.12, -0.55, 0, a, 0xc9d3dd); }
  k.frame(0, 0, 0);
  for (let i = 0; i < 90; i++) { const a = k.r() * 6.28; k.add("ball:soft", -5.15 + Math.cos(a) * 2.75, 0.06, 6.95 + Math.sin(a) * 2.55, k.between(0.12, 0.34), 0.12, 0.24, 0, 0, 0, 0xffffff); }
  k.boat(2.2, 8.9, 0.6, 1.2, { stripe: 0xc8402f });
  k.lamp(x, y + 4.4, z + 1.2, 16, 0xffe08a, 7); k.lamp(3.3, 2.4, 5.8, 7); k.lamp(-4, 3.4, 9, 9, 0x9fd0ff, 6); k.lamp(0, 8, 0.6, 9, 0x9fd0ff, 6);
}
recipe("whale", "float n = fbm(p * 1.2); float belly = smoothstep(-.9, -1.25, p.y + .12 * sin(p.x * 3.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .83, .86), belly); float g = abs(sin(p.x * 7.)) ; ht = belly * g * .05 + n * .02; tone = mix(.8, 1.15, n) * mix(1., mix(.75, 1., g), belly);");

/* --------------------------------------------------------------- Whisky Peak */
ground("isle-whisky", { rock: ".66, .52, .37", top: ".80, .66, .43", sand: ".92, .82, .58" });
const whiskyH = plateau(8.8, 3.7, 1.0, 1.0, { rough: 0.3 });
recipe("cactus", "float a = atan(p.z, p.x); float n = fbm(p * 1.3); tone = mix(.7, 1.15, n); ht = n * .04;");
function whisky(k) {
  k.land(whiskyH, "isle-whisky");
  const mound = (x, z, r, h, arms = []) => {
    const parts = [[[0, 0, 0], [0, h - r, 0], r, r * 0.92], ...arms.flatMap(([s, y, len, q]) => [[[0, y, 0], [s * (r + q * 1.3), y + 0.1, 0.2], q, q], [[s * (r + q * 1.3), y + 0.1, 0.2], [s * (r + q * 1.35), y + len, 0.2], q, q * 0.9]])];
    const f = (p) => { let d = 9; for (const [a, b, r1, r2] of parts) { const ang = Math.atan2(p.z - (a[2] + b[2]) / 2, p.x - (a[0] === b[0] ? a[0] : 0)); d = smin(d, capsule(p, a, b, r1, r2) + 0.07 * r * Math.abs(Math.sin(ang * 6)), 0.25); } return d; };
    const e = r + 2.2;
    k.mesh(sculpt(f, [-e, -0.4, -r - 0.3], [e, h + 0.4, r + 0.3], 0.1), surface(0x47703a, "cactus", { rough: 0.8 }), x, 0.8, z);
    // The thorns are gravestones
    for (let i = 0; i < 95 * r; i++) { const a = k.r() * PI * 2; const y = k.between(0.4, h - r); const sharp = 0.95; k.frame(x + Math.cos(a) * r * sharp, 0.8 + y, z + Math.sin(a) * r * sharp, PI / 2 - a); k.add("box:stone", 0, 0.12, 0.08, 0.1, 0.34, 0.07, 0.7, 0, 0, 0xf4efe2); k.add("box:stone", 0, 0.15, 0.1, 0.25, 0.08, 0.07, 0.7, 0, 0, 0xf4efe2); k.frame(0, 0, 0); }
    k.keep(x, z, r + 0.4);
  };
  mound(-4.3, -2.6, 1.75, 9.4, [[1, 4.6, 2.4, 0.72], [-1, 3.4, 2.6, 0.66]]); mound(4.4, -3.0, 1.9, 10.8, [[-1, 5.4, 2.4, 0.74], [1, 4.0, 3.0, 0.7]]); mound(0.4, -5.6, 1.4, 7.6, [[1, 3.8, 1.8, 0.55]]); mound(7.0, 0.7, 0.8, 4.6, [[-1, 2.0, 1.4, 0.36]]); mound(-7.0, 0.4, 0.75, 4.1, [[1, 1.8, 1.3, 0.34]]);
  // The river that lets ships sail straight into town
  const bed = Array.from({ length: 15 }, (_, i) => [0.5 * Math.sin(i * 0.5), -2.5 + i * 0.75]);
  bed.forEach(([x, z]) => { k.add("cyl:canal", x, Math.max(0.3, whiskyH(x, z)) + 0.03, z, 1.9, 0.08, 1.9); k.keep(x, z, 1.1); });
  for (const z of [1.2, 4.2]) for (let i = 0; i < 9; i++) { const t = i / 8; k.add("box:wood", mix(-1.35, 1.35, t) + 0.35, 1.2 + Math.sin(t * PI) * 0.45, z, 0.34, 0.09, 0.75, 0, 0, Math.cos(t * PI) * 0.45, 0x9a5f34); }
  homes(k, 34, 1, 7.6, (x, z, y) => y > 0.8 && z > -1.5, { wall: [0xf2d3a2, 0xe9b98a, 0xf6e6c8, 0xd9a878], roof: [0xa8452c, 0x8c5a3a, 0xc97a3f, 0x5f7d74], tall: 0.6, pitch: 0.42, gap: 0.72 });
  for (const [x, z] of [[-2.7, 1.4], [2.9, 1.0]]) { k.house(x, whiskyH(x, z), z, x > 0 ? -0.3 : 0.3, { w: 1.7, h: 1.7, d: 1.1, wall: 0xb9713f, roof: 0x7a3b28, floors: 2, pitch: 0.4 }); k.add("cyl:wood", x, whiskyH(x, z) + 3.0, z, 0.8, 0.9, 0.8, 0, 0, 0, 0x8a5a32); k.add("hoop:metal", x, whiskyH(x, z) + 3.0, z, 0.82, 0.82, 1.6, PI / 2, 0, 0, 0x4a4a4a); }
  k.scatter(30, 3, 8, (x, z, y) => y > 0.6, (x, y, z) => { const s = k.between(0.5, 0.95); k.add("cyl:leaf", x, y + s * 0.5, z, s * 0.34, s, s * 0.34, 0, 0, 0, 0x5f9a4a); k.add("ball:leaf", x, y + s, z, s * 0.34, undefined, undefined, 0, 0, 0, 0x5f9a4a); for (const q of [-1, 1]) { k.add("cyl:leaf", x + q * s * 0.3, y + s * 0.6, z, s * 0.2, s * 0.44, s * 0.2, 0, 0, 0, 0x5f9a4a); k.add("cyl:leaf", x + q * s * 0.2, y + s * 0.42, z, s * 0.18, s * 0.26, s * 0.18, 0, 0, PI / 2, 0x5f9a4a); } }, 0.45);
  k.boat(0.3, 8.4, 0.15, 1.6, { hull: 0x8a4f2a, stripe: 0xc97a3f }); k.pier(-3, 7.4, -0.2, 2, 0.8); k.boat(4.6, 8.2, 0.7, 0.9, {});
  k.lamp(-2.7, 2.4, 3, 11); k.lamp(2.9, 2.4, 2.6, 11); k.lamp(0, 2.4, 5.4, 9); k.lamp(-4, 5, 0.6, 8, 0x9fd0ff, 6); k.lamp(4.4, 5, 0.4, 8, 0x9fd0ff, 6);
}

/* -------------------------------------------------------------- Little Garden */
ground("isle-garden", { rock: ".38, .31, .25", top: ".25, .42, .10", sand: ".78, .70, .48", extra: "float vr = length(wp.xz - vec2(2.6, -3.4)); c = mix(c, vec3(.17, .13, .12) * mix(.6, 1.4, n1), smoothstep(3.6, 5.2, y + n1)); float rv = smoothstep(.055, .0, abs(fbm(vec3(atan(wp.z + 3.4, wp.x - 2.6) * 3.4, y * .25, 2.)) - .5)); c = mix(c, vec3(2.2, .42, .04), rv * smoothstep(4.6, 7.5, y));" });
const gardenH = (() => { const base = plateau(9.0, 2.9, 1.2, 1.3, { rough: 0.6 }); return (x, z) => { const r = Math.hypot(x - 2.6, z + 3.4); const cone = Math.min(9.6 * Math.max(0, 1 - r / 4.9) ** 1.25, 7.1 + 0.25 * Math.sin(Math.atan2(z + 3.4, x - 2.6) * 6)); return base(x, z) + (cone - 1.1 * step(1.1 - r, 0, 0.5)) * step(base.inland(x, z), 0.2, 1.4); }; })();
function garden(k) {
  k.land(gardenH, "isle-garden");
  const top = gardenH(2.6, -3.4);
  k.add("cyl:glow", 2.6, top + 0.35, -3.4, 2.0, 0.1, 2.0, 0, 0, 0, 0xff5a14);
  for (let i = 0; i < 26; i++) { const t = i / 26; k.add("puff:soft", 2.6 + Math.sin(t * 5) * 0.5 + t * 2.4, top + 1 + t * 4.6, -3.4 - t * 0.6, 0.9 + t * 1.7, undefined, undefined, i, i * 2, 0, new THREE.Color(0x4b4240).lerp(new THREE.Color(0xb9aeaa), t).getHex()); }
  for (let i = 0; i < 26; i++) { const a = k.r() * 6.28; const r = k.between(0.2, 1.5); k.add("rock:glow", 2.6 + Math.cos(a) * r, top + k.between(0.8, 3), -3.4 + Math.sin(a) * r, k.between(0.08, 0.22), undefined, undefined, 0, 0, 0, 0xff7a1e); }
  // A long-neck wading through the canopy
  const M = new THREE.Matrix4().makeRotationY(0.25).setPosition(-3.4, 1.2, 1.6);
  const dino = (p) => {
    let d = blob(p, [0, 2.2, 0], [1.9, 1.25, 1.1]);
    const neck = [[-1.3, 2.6, 0], [-2.2, 3.9, 0], [-2.5, 5.4, 0.1], [-2.4, 6.5, 0.2]]; for (let i = 0; i < 3; i++) d = smin(d, capsule(p, neck[i], neck[i + 1], 0.66 - i * 0.12, 0.52 - i * 0.1), 0.5);
    d = smin(d, blob(p, [-2.85, 6.75, 0.25], [0.72, 0.42, 0.4]), 0.25); d = smin(d, blob(p, [-3.4, 6.62, 0.27], [0.38, 0.24, 0.3]), 0.2);
    const tail = [[1.4, 2.2, 0], [2.8, 1.7, 0.2], [4.1, 1.9, 0.6], [5.0, 2.5, 0.9]]; for (let i = 0; i < 3; i++) d = smin(d, capsule(p, tail[i], tail[i + 1], 0.62 - i * 0.2, 0.42 - i * 0.17), 0.5);
    for (const [x, z] of [[-1.05, 0.65], [-1.05, -0.65], [1.05, 0.65], [1.05, -0.65]]) d = smin(d, capsule(p, [x, 1.9, z], [x, -0.4, z], 0.46, 0.4), 0.35);
    return d;
  };
  k.mesh(sculpt(dino, [-4, -0.5, -1.6], [5.4, 7.4, 1.9], 0.075), surface(0x6f9a86, "scales", { rough: 0.7 })).applyMatrix4(M);
  k.M.copy(M); for (const s of [-1, 1]) k.add("ball:gloss", -3.0, 6.95, 0.25 + s * 0.33, 0.16, undefined, undefined, 0, 0, 0, 0x14100e); for (let i = 0; i < 9; i++) k.add("cone:gloss", -0.9 + i * 0.28, 3.42 - Math.abs(i - 4) * 0.045, 0, 0.2, 0.36, 0.14, 0, 0, 0, 0xc9784a); k.frame(0, 0, 0);
  k.keep(-3.4, 1.8, 1.9); k.keep(-5.4, 2.4, 1.0);
  // What is left of something larger
  const S = (p) => { let d = blob(p, [0, 0.9, 0], [1.25, 1.0, 1.15]); d = smin(d, blob(p, [0, 0.2, 0.85], [0.82, 0.55, 0.95]), 0.3); for (const s of [-1, 1]) d = Math.max(d, -blob(p, [s * 0.52, 0.85, 1.0], [0.36, 0.36, 0.5])); return Math.max(d, -blob(p, [0, 0.42, 1.8], [0.2, 0.2, 0.3])); };
  const B = new THREE.Matrix4().makeRotationY(-0.25).setPosition(2.3, gardenH(2.3, 4.8), 4.8);
  k.mesh(sculpt(S, [-1.5, -0.5, -1.4], [1.5, 2.1, 2], 0.05), surface(0xf0e6d0, "stone", { rough: 0.8 })).applyMatrix4(B); k.M.copy(B);
  for (let i = 0; i < 7; i++) { k.add("cone:stone", (i - 3) * 0.2, 0.02, 1.55 - Math.abs(i - 3) * 0.06, 0.15, 0.36, 0.13, PI, 0, 0, 0xfffaf0); } for (const s of [-1, 1]) k.add("cone:stone", s * 1.15, 1.8, 0, 0.34, 1.2, 0.34, 0, 0, s * -0.7, 0xf0e6d0); k.frame(0, 0, 0);
  k.keep(2.3, 5.0, 1.7);
  for (let i = 0; i < 6; i++) { const x = 4.6 + i * 0.42; const z = 3.6 - i * 0.2; const y = gardenH(x, z) - 0.2; const h = 1.7 - Math.abs(i - 2) * 0.2; for (const s of [-1, 1]) k.tube([[x, y, z + s * 0.75], [x + 0.05, y + h * 0.7, z + s * 0.72], [x + 0.1, y + h, z + s * 0.12]], 0.09, "stone", 0xf0e6d0); } k.keep(5.5, 3.2, 1.3);
  k.scatter(120, 1, 8, (x, z, y) => y > 0.9 && y < 3.2 && !(z > 4.4 && x > 0.4), (x, y, z) => { const s = k.between(0.75, 1.55); k.r() < 0.4 ? k.palm(x, y, z, s) : k.tree(x, y, z, s, JUNGLE, 0x4a3522); }, 0.4);
  k.scatter(24, 4, 8, (x, z, y) => y > 0.5 && y < 3.2, (x, y, z) => { for (let i = 0; i < 9; i++) k.add("leaf:leaf", x, y, z, 0.42, 0.75, 1, 0.9, (i / 9) * 6.28, 0, k.pick(JUNGLE)); }, 0.3);
  k.boat(-1.6, 8.8, -0.6, 1.1, {});
  k.lamp(2.6, top + 1.2, -2, 26, 0xff5a1e, 9); k.lamp(4, 6, 0, 13, 0xff5a1e, 6); k.lamp(2.2, 2.6, 7, 7, 0xffa040, 5); k.lamp(-4.6, 6, 4.4, 9, 0x9fd0ff, 7);
}
recipe("scales", "float n = fbm(p * 1.5); float s = vn(p * 9.); tone = mix(.7, 1.15, n) * mix(.88, 1.08, s); ht = s * .02; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .72, .52), smoothstep(-.1, -.7, vN.y) * .7); diffuseColor.rgb *= mix(1., .62, smoothstep(.56, .66, fbm(p * vec3(1.6, .7, 1.2) + 4.)) * smoothstep(-.1, .4, vN.y));");

/* --------------------------------------------------------------- Drum Island */
ground("isle-drum", { rock: ".47, .47, .53", top: ".90, .94, .98", sand: ".82, .86, .90" });
const DRUMS = [[0.2, -2.0, 2.35, 8.6], [-4.9, -2.6, 1.35, 5.6], [5.0, -3.0, 1.5, 6.6], [-2.4, -6.0, 1.1, 5.0], [3.0, -6.2, 1.1, 5.6]];
const drumH = (() => { const base = plateau(8.9, 1.1, 1.0, 1.2, { rough: 0.4 }); return (x, z) => { let y = base(x, z); for (const [a, b, r, h] of DRUMS) { const q = Math.hypot(x - a, z - b); if (q > r + 1.7) continue; const flute = 0.1 * Math.sin(Math.atan2(z - b, x - a) * 14) + 0.25 * (fbm(x * 1.5, z * 1.5) - 0.5); y = Math.max(y, 1.2 + h * step(r + flute - q, 0, 0.42) + 0.9 * Math.max(0, 1 - q / (r + 1.7)) ** 1.5); } return y; }; })();
function drum(k) {
  k.land(drumH, "isle-drum");
  const Y = 9.75; const [X, Z] = [0.2, -2.0];
  // Castle on the highest drum
  k.add("box:stone", X, Y + 0.75, Z, 2.0, 1.7, 1.6, 0, 0, 0, 0xc9ced8);
  for (const [a, b, r, h] of [[-1.15, 0.7, 0.42, 2.0], [1.15, 0.7, 0.42, 2.0], [-1.1, -0.8, 0.45, 2.7], [1.1, -0.8, 0.45, 2.7], [0, -0.2, 0.62, 3.6]]) { k.tower(X + a, Y - 0.1, Z + b, r, h, { wall: 0xd6dbe4, roof: 0x3f5f8c, trim: 0x9aa2b2, top: 2.6 }); k.add("cone:soft", X + a, Y + h + r * 2.1, Z + b, r * 1.45, r * 1.7, r * 1.45, 0, 0, 0, 0xffffff); }
  k.add("arch:wood", X, Y - 0.05, Z + 0.85, 0.6, 0.9, 0.16, 0, 0, 0, 0x5a3a24); k.flag(X, Y + 4.8, Z - 0.2, 1.3, 0x1d1d24, 0.95);
  // Hiluluk's cherry blossom snow
  for (let i = 0; i < 34; i++) { const a = (i / 34) * PI * 2; const r = k.between(2.4, 3.9); k.add("puff:soft", X + Math.cos(a) * r, 8.2 + k.between(-0.35, 0.35), Z + Math.sin(a) * r, k.between(0.8, 1.5), 0.6, 1, 0, a, 0, k.pick([0xffc4dc, 0xffafd0, 0xffdbe9])); }
  for (let i = 0; i < 150; i++) { const a = k.r() * 6.28; const r = k.between(1.5, 7); k.add("ball:soft", X + Math.cos(a) * r, k.between(2.6, 12), Z + 1 + Math.sin(a) * r * 0.8, k.between(0.07, 0.14), undefined, undefined, 0, 0, 0, 0xffb3d1); }
  // Ropeway from Bighorn
  k.tube([[-3.9, 2.6, 4.2], [-2.6, 5.4, 1.8], [-0.9, 9.6, -0.6]], 0.035, "metal", 0x33333a); k.add("cyl:wood", -3.9, 1.9, 4.2, 0.16, 1.7, 0.16, 0, 0, 0, 0x5a3a24);
  k.add("box:wood", -2.6, 4.9, 1.85, 0.62, 0.6, 0.5, 0, 0.5, 0, 0xb5402c); k.add("box:soft", -2.6, 5.24, 1.85, 0.7, 0.12, 0.58, 0, 0.5, 0, 0xffffff);
  homes(k, 17, 3, 7.6, (x, z, y) => z > 1.4 && y < 1.9 && y > 0.8, { wall: [0xb98a5e, 0xa87848, 0xd9b98c], roof: [0xf4f8fc, 0xe8f0f8], pitch: 0.8, tall: 0.3 });
  k.scatter(75, 2, 8, (x, z, y) => y > 0.9 && y < 2.2, (x, y, z) => k.pine(x, y, z, k.between(0.7, 1.35), 0x2f5f52, true), 0.42);
  k.pier(1, 7.5, 0.05, 2.2, 0.9); k.boat(3.4, 8.8, 0.6, 1.2, { hull: 0x6b3322 }); for (let i = 0; i < 7; i++) k.add("rock:gloss", k.between(-7, 7), 0.02, 9.2 + k.r(), k.between(0.4, 0.9), 0.24, 0.6, 0, i, 0, 0xe6f6ff);
  k.lamp(X, Y + 1, Z + 2.2, 14); k.lamp(X, 8.6, Z + 4.4, 12, 0xff9ac8, 7); k.lamp(-3, 2.4, 5, 9); k.lamp(3, 2.4, 5, 9);
}

/* ------------------------------------------------------------------ Alabasta */
ground("isle-alabasta", { rock: ".72, .52, .32", top: ".90, .72, .42", sand: ".94, .80, .52", extra: "c *= mix(.88, 1.08, smoothstep(.3, .7, abs(fract(wp.x * .7 + wp.z * 1.5 + n1 * 1.8) - .5) * 2.));" });
const alabastaH = (() => { const base = plateau(9.0, 5.9, 0.9, 0.95, { rough: 0.9 }); return (x, z) => base(x, z) + 2.5 * step(4.4 + 0.3 * Math.sin(Math.atan2(z + 2, x) * 7) - Math.hypot(x, z + 2.0), 0, 0.7); })();
function alabasta(k) {
  k.land(alabastaH, "isle-alabasta");
  const [Z, Y] = [-2.0, 3.3]; const W = 0xf8ead0; const D = 0x3f9a8f; const G = 0xe0ac3a;
  const pave = k.add("cyl:stone", 0, Y + 0.02, Z, 8.0, 0.3, 8.0, 0, 0, 0, 0xf0dcb6); void pave;
  // Palace of Alubarna
  k.add("box:stone", 0, Y + 0.7, Z - 0.6, 5.0, 1.4, 3.6, 0, 0, 0, 0xeed6a8); k.add("box:plaster", 0, Y + 2.2, Z - 0.8, 3.6, 1.8, 2.6, 0, 0, 0, W);
  for (let i = 0; i < 5; i++) k.add(k.night ? "arch:glow" : "arch:gloss", -1.36 + i * 0.68, Y + 1.5, Z + 0.52, 0.4, 0.85, 0.1, 0, 0, 0, k.night ? 0xffa23a : 0x2f5a68);
  k.add("cyl:plaster", 0, Y + 3.5, Z - 0.8, 2.3, 0.9, 2.3, 0, 0, 0, W); k.add("onion:gloss", 0, Y + 3.9, Z - 0.8, 2.8, 2.9, 2.8, 0, 0, 0, D); k.add("cone:metal", 0, Y + 7.1, Z - 0.8, 0.2, 0.9, 0.2, 0, 0, 0, G);
  for (const [x, z, h, s] of [[-2.5, 1.0, 3.1, 0.8], [2.5, 1.0, 3.1, 0.8], [-2.2, -2.2, 4.3, 0.85], [2.2, -2.2, 4.3, 0.85]]) { k.add("cyl:plaster", x, Y + h / 2, Z + z, s, h, s, 0, 0, 0, W); k.add("cyl:metal", x, Y + h, Z + z, s * 1.25, 0.12, s * 1.25, 0, 0, 0, G); k.add("onion:gloss", x, Y + h, Z + z, s * 1.35, s * 1.6, s * 1.35, 0, 0, 0, D); k.add("cone:metal", x, Y + h + s * 1.75, Z + z, 0.12, 0.5, 0.12, 0, 0, 0, G); k.window(x, Y + h * 0.7, Z + z + s / 2, 0.2, 0.5, 0, 1); }
  // Clock tower
  k.add("box:plaster", 3.4, Y + 1.9, Z - 0.4, 0.95, 3.8, 0.95, 0, 0, 0, 0xefd8ae); k.add("cyl:gloss", 3.4, Y + 3.2, Z + 0.1, 0.72, 0.08, 0.72, PI / 2, 0, 0, 0xffffff); k.add("box:gloss", 3.4, Y + 3.3, Z + 0.16, 0.05, 0.26, 0.03, 0, 0, 0, 0x222222); k.add("pyramid:tiles", 3.4, Y + 4.2, Z - 0.4, 1.2, 0.9, 1.2, 0, 0, 0, 0x8c4a34);
  k.steps(0, 3.9, 0, 0.9, Y + 0.1, 1.7, 2.3, 0xf0dcb6); k.keep(0, 3.0, 1.4);
  for (const s of [-1, 1]) { k.add("box:stone", s * 1.25, 1.6, 3.6, 0.5, 1.4, 0.5, 0, 0, 0, 0xe6c998); k.add("pyramid:stone", s * 1.25, 2.5, 3.6, 0.55, 0.6, 0.55, 0, 0, 0, G); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; const [x, z] = [Math.cos(a) * 3.75, Z + Math.sin(a) * 3.75]; if (z > 0.8 && Math.abs(x) < 1.2) continue; k.add("box:stone", x, Y + 0.45, z, 0.85, 0.7, 0.25, 0, PI / 2 - a, 0, 0xe6c998); }
  // Flat-roofed quarters below the rock
  k.keep(0, -2, 4.6);
  k.scatter(40, 4.6, 7.8, (x, z, y) => y > 0.6 && y < 2.2, (x, y, z) => { const [w, h] = [k.between(0.65, 1.05), k.between(0.55, 1.25)]; const c = k.pick([0xf4dfb8, 0xeccb98, 0xf9ecd2, 0xe3b985]); k.frame(x, y - 0.1, z, k.between(-0.3, 0.3)); k.add("box:plaster", 0, h / 2, 0, w, h, w * 0.9, 0, 0, 0, c); k.add("box:plaster", 0, h + 0.05, 0, w * 1.06, 0.12, w * 0.96, 0, 0, 0, 0xd9b98c); if (k.r() < 0.6) k.add("dome:plaster", 0, h + 0.06, 0, w * 0.75, w * 0.6, w * 0.75, 0, 0, 0, k.pick([D, W, 0xc97a4a])); k.window(-w * 0.2, h * 0.6, w * 0.455, 0.14, 0.24); k.window(w * 0.2, h * 0.6, w * 0.455, 0.14, 0.24); if (k.r() < 0.4) k.add("box:cloth", 0, h * 0.62, w * 0.62, w * 0.8, 0.03, 0.4, 0.4, 0, 0, k.pick([0xc8402f, 0x2f7fb0, 0xe5a63a])); k.frame(0, 0, 0); if (k.r() < 0.35) k.lamp(x, y + 0.6, z + 0.9, 4, 0xff9a3c, 3); }, 0.6);
  // Pyramids on the dunes, an oasis by the shore
  for (const [x, z, s] of [[-6.6, -1.4, 2.6], [-5.2, 0.8, 1.5], [6.6, -0.8, 2.0]]) k.add("pyramid:sandstone", x, alabastaH(x, z) + s * 0.38, z, s, s * 0.85, s, 0, 0.3, 0, 0xe0b878);
  k.add("cyl:canal", 4.6, 1.0, 5.2, 1.9, 0.12, 1.3); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; const [x, z] = [4.6 + Math.cos(a) * 1.3, 5.2 + Math.sin(a) * 0.95]; k.palm(x, alabastaH(x, z), z, k.between(0.8, 1.2)); }
  k.scatter(14, 5, 8.2, () => true, (x, y, z) => k.palm(x, y, z, k.between(0.7, 1.1)), 0.5);
  k.pier(-2.4, 7.5, -0.15, 2.2, 0.9); k.boat(-0.2, 9.1, 0.8, 1.3, { hull: 0x9a6236, sail: 0xf6e6c4, stripe: 0xe0ac3a }); k.boat(-5.6, 7.9, -0.7, 0.9, {});
  k.lamp(0, Y + 2, Z + 3, 16); k.lamp(-2.6, Y + 1.4, Z + 2.8, 9); k.lamp(2.8, Y + 1.4, Z + 2.8, 9); k.lamp(0, Y + 5, Z + 1.6, 9); k.lamp(0, 2, 5.4, 8);
}
recipe("sandstone", "float r = fract(p.y * 5.), q = fract((abs(vN.x) > abs(vN.z) ? p.z : p.x) * 3. + step(.5, fract(p.y * 2.5)) * .5); float e = max(smoothstep(.12, .0, r), smoothstep(.08, .0, q)); tone = mix(.8, 1.1, fbm(p * 2.)) * mix(1., .7, e); ht = -e * .04;");
MATS.sandstone = () => surface(0xffffff, "sandstone", { rough: 0.95 });

/* ----------------------------------------------------------------------- Jaya */
ground("isle-jaya", { rock: ".55, .46, .36", top: ".34, .52, .13", sand: ".92, .84, .62" });
const jayaH = plateau(8.9, 0.3, 1.25, 1.1, { rough: 0.5 });
function jaya(k) {
  k.land(jayaH, "isle-jaya");
  // The Knock-Up Stream, bursting up behind the island
  const [X, Z] = [3.6, -5.4];
  const jet = k.lathe([[2.1, 0], [1.25, 0.9], [0.95, 3], [0.9, 7], [1.05, 9.5], [1.7, 11.2]], "fall", 0xffffff, X, 0, Z); jet.material.side = THREE.DoubleSide;
  for (let i = 0; i < 90; i++) { const y = k.between(0.3, 11); const a = k.r() * 6.28; const r = 0.95 + (y < 1.5 ? 0.6 : 0.05); k.add("puff:soft", X + Math.cos(a) * r, y, Z + Math.sin(a) * r, k.between(0.25, 0.6), undefined, undefined, 0, a, 0, 0xf6fcff); }
  for (let i = 0; i < 40; i++) { const a = k.r() * 6.28; const r = 2.7 * Math.sqrt(k.r()); const s = k.between(0.9, 1.9); k.add("puff:soft", X + Math.cos(a) * r * 1.2, 11.6 + k.between(-0.4, 0.9), Z + Math.sin(a) * r, s, s * 0.65, s, 0, a, 0, 0xffffff); }
  k.keep(X, Z, 2.6);
  // Mock Town: bright, crooked and loud
  homes(k, 26, 2.5, 7.8, (x, z, y) => x < 0.6 && z > -2.2 && y > 0.8, { wall: [0xf2b36a, 0x8fc7b8, 0xf6e2b2, 0xe58c78, 0xa9c4e0], roof: [0xc4532f, 0x7a4a8c, 0x3f7f8c, 0xd98a3a], tall: 0.7, gap: 0.68 });
  for (const [x, z, s] of [[-3.4, -1.0, 1.0], [-0.9, -1.6, 0.85]]) { k.keep(x, z, 1.4); k.house(x, jayaH(x, z), z, 0.15, { w: 2.1 * s, h: 2.0 * s, d: 1.4 * s, wall: 0xf6d9a0, roof: 0xb03f5a, floors: 3, pitch: 0.4 }); k.tower(x + 1.35 * s, jayaH(x, z), z + 0.2, 0.42 * s, 2.7 * s, { wall: 0xf2b36a, roof: 0x3f7f8c, top: 2.4 }); }
  // Montblanc Cricket's half a house, with its painted castle front
  const [hx, hz] = [5.0, 3.6]; const hy = jayaH(hx, hz) - 0.05; k.keep(hx, hz, 1.8);
  k.house(hx - 0.4, hy, hz, -0.25, { w: 1.1, h: 1.0, d: 1.1, wall: 0xe6c998, roof: 0x9a5a34 });
  k.frame(hx, hy, hz, -0.25); k.add("box:wood", 0.55, 1.35, 0.0, 0.1, 2.7, 1.3, 0, 0, 0, 0x8a5c34);
  k.add("box:wood", 0.9, 1.0, 0.62, 2.2, 2.0, 0.1, 0, 0, 0, 0xc9bfae); for (let i = 0; i < 5; i++) k.add("box:wood", 0.02 + i * 0.44, 2.1, 0.62, 0.24, 0.26, 0.1, 0, 0, 0, 0xc9bfae); for (const u of [0.1, 1.7]) { k.add("box:wood", u, 1.6, 0.66, 0.5, 3.2, 0.1, 0, 0, 0, 0xb5aa98); k.add("gable:wood", u, 3.2, 0.66, 0.7, 0.8, 0.1, 0, 0, 0, 0xb0402c); } k.add("arch:wood", 0.9, 0, 0.7, 0.6, 0.95, 0.06, 0, 0, 0, 0x5a3a24); k.frame(0, 0, 0);
  k.scatter(85, 1, 8, (x, z, y) => y > 0.8 && (x > 0.8 || z < -2.4), (x, y, z) => (k.r() < 0.4 ? k.palm(x, y, z, k.between(0.8, 1.3)) : k.tree(x, y, z, k.between(0.8, 1.35), JUNGLE)), 0.42);
  k.pier(-2.6, 7.5, -0.15, 2.4, 0.9); k.pier(4.6, 6.4, 0.5, 1.8, 0.7); k.boat(-0.2, 9.1, 0.7, 1.5, { hull: 0x3a2a26, sail: 0x2a2a30 }); k.boat(-5.2, 8.0, -0.6, 1.1, { stripe: 0xb03f5a });
  k.lamp(-2.6, 2.4, 1.6, 11); k.lamp(-4.6, 2.4, 3.8, 9); k.lamp(-1, 2.4, 4.6, 9); k.lamp(5, 2.2, 5.2, 8); k.lamp(X, 6, Z + 3, 13, 0x9fdcff, 7);
}

/* -------------------------------------------------------------------- Skypiea */
const skyC = coast(9.1, 7.7, 0.9);
const skypieaH = (x, z) => { const d = skyC(x, z); return d > 0 ? Math.min(d * 0.9, 0.9) : d * 0.5; };
ground("isle-skypiea", { rock: ".93, .95, .99", top: ".97, .98, 1.", sand: ".95, .97, 1." });
function skypiea(k) {
  k.land(skypieaH, "isle-skypiea");
  // Island cloud
  for (let i = 0; i < 230; i++) { const a = k.r() * PI * 2; const edge = i < 150; const r = edge ? k.between(7.3, 8.9) : 8.6 * Math.sqrt(k.r()); const s = edge ? k.between(1.1, 2.3) : k.between(1, 2); const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]; if (skyC(x, z) < 0.35) continue; k.add("puff:soft", x, edge ? k.between(0.2, 0.75) : 0.62, z, s, s * 0.6, s, 0, a * 3, 0, 0xffffff); }
  // Upper Yard: the piece of Jaya that never came down
  const yard = (p) => { const r = Math.hypot(p.x - 0.6, (p.z + 1.8) * 1.15); const e = 5.0 + 0.4 * Math.sin(Math.atan2(p.z + 1.8, p.x - 0.6) * 5) + 0.8 * (fbm(p.x, p.z) - 0.5); return Math.max(r - e, p.y - 2.2 - 0.6 * fbm(p.x * 0.6, p.z * 0.6), 0.2 - p.y); };
  k.solid(sculpt(yard, [-6, 0, -7.6], [7, 3.2, 4], 0.11), "isle-yard", 0xffffff);
  const Y = 2.35;
  const G = 0xf0b83c;
  // Shandora
  [[2.5, 0.6], [1.9, 0.6], [1.3, 0.6], [0.75, 0.6]].reduce((y, [w, h]) => { k.add("box:gold", 2.9, y + h / 2, 0.2, w, h, w, 0, 0.2, 0, G); return y + h; }, Y); k.steps(2.9 + 0.22, 1.75, 0.2, Y, Y + 2.3, 0.55, 1.5, G, "gold"); k.keep(2.9, 0.4, 1.9);
  for (const [x, z, h] of [[-0.6, 1.9, 1.4], [0.3, 2.1, 0.9], [-1.5, 1.5, 1.7], [4.6, 1.1, 1.1]]) { k.add("cyl:gold", x, Y + h / 2, z, 0.34, h, 0.34, 0, 0, 0, G); k.add("box:gold", x, Y + h, z, 0.5, 0.14, 0.5, 0, 0, 0, G); }
  // Giant Jack, up to the golden belfry
  const vine = Array.from({ length: 13 }, (_, i) => { const t = i / 12; const a = t * 7; return [-1.5 + Math.cos(a) * 0.5 * (1 - t * 0.5), Y - 0.5 + t * 10.2, -2.2 + Math.sin(a) * 0.5]; });
  k.tube(vine, 0.72, "wood", 0x5f8a3a, false, 0.5); for (const o of [0, 2.1, 4.2]) k.tube(vine.map(([x, y, z], i) => [x + Math.cos(i * 1.3 + o) * 0.62 * (1 - i * 0.035), y, z + Math.sin(i * 1.3 + o) * 0.62 * (1 - i * 0.035)]), 0.16, "wood", 0x7fae48);
  for (let i = 0; i < 26; i++) { const t = i / 26; const [x, y, z] = vine[Math.floor(t * 12)]; const a = i * 2.4; k.add("leaf:leaf", x + Math.cos(a) * 0.5, y + 0.3, z + Math.sin(a) * 0.5, 1.5, 1.7, 1.6, 1.1, PI / 2 - a, 0, k.pick(GREEN)); } k.keep(-1.5, -2.2, 1.2);
  k.cloud(-1.4, 12.0, -2.2, 2.3, 16);
  k.frame(-1.4, 12.7, -2.0, 0.15); for (const s of [-1, 1]) k.add("box:gold", s * 0.95, 0.9, 0, 0.22, 2.0, 0.5, 0, 0, 0, G); k.add("box:gold", 0, 1.95, 0, 2.5, 0.24, 0.6, 0, 0, 0, G); k.add("onion:gold", 0, 2.05, 0, 0.7, 0.8, 0.7, 0, 0, 0, G); k.frame(0, 0, 0);
  k.lathe([[0.72, 0], [0.62, 0.18], [0.45, 0.55], [0.38, 0.95], [0.2, 1.15], [0, 1.2]], "gold", G, -1.4, 13.25, -1.95);
  // Angel Beach
  for (const [x, z, s] of [[-5.6, 2.6, 1.1], [-3.9, 4.4, 1.25], [-1.6, 5.6, 1.0], [1.2, 5.7, 1.15], [3.8, 4.9, 1.05], [6.0, 3.1, 1.0], [-6.9, 0.6, 0.85]]) { const y = 1.0; k.add("ball:plaster", x, y + 0.42 * s, z, 1.35 * s, 1.15 * s, 1.35 * s, 0, 0, 0, 0xfdf3e2); k.add("onion:tiles", x, y + 0.72 * s, z, 1.3 * s, 1.0 * s, 1.3 * s, 0, 0, 0, k.pick([0xf2a5b8, 0xf4c46a, 0x8cc8d8])); k.add(k.night ? "arch:glow" : "arch:wood", x, y - 0.1, z + 0.62 * s, 0.34 * s, 0.55 * s, 0.12, 0, 0, 0, k.night ? 0xffa23a : 0x8a5c34); k.palm(x + 1.05 * s, y - 0.1, z + 0.1, 0.8); k.lamp(x, y + 0.8, z + 1.2, 4, 0xff9a3c, 3); }
  k.height = () => Y;
  k.scatter(95, 0, 5.4, (x, z) => Math.hypot(x - 0.6, (z + 1.8) * 1.15) < 4.5 && !(z > 1.1 && x < 1), (x, y, z) => k.tree(x, y, z, k.between(0.9, 1.6), JUNGLE), 0.4);
  k.boat(-3.3, 8.4, 0.9, 1.1, { hull: 0xf6ecd6, sail: 0xf4c46a });
  k.lamp(2.9, 5, 2.4, 13, 0xffc24a, 6); k.lamp(-1.4, 14, 0.2, 13, 0xffc24a, 6); k.lamp(0, 3.4, 4, 8);
}
recipe("isle-yard", "float n1 = fbm(wp * 1.1), n2 = fbm(wp * 6.); vec3 c = vec3(.50, .40, .30) * mix(.5, 1.3, fbm(vec3(wp.xz * .6, wp.y * 3.))); c = mix(c, vec3(.30, .48, .12) * mix(.65, 1.3, n1), smoothstep(.6, .85, vN.y)); diffuseColor.rgb = c; ht = n2 * .06;");
recipe("gold", "vec3 g = abs(fract(p * vec3(2.6, 3.2, 2.6)) - .5); float seam = smoothstep(.44, .49, max(g.y, max(g.x, g.z))); float n = fbm(p * 4. + sd * 9.); tone = mix(.7, 1.15, n) * mix(1., .72, seam); ht = -seam * .02; rg += (n - .5) * .3;");
MATS.gold = () => surface(0xffffff, "gold", { rough: 0.34, metal: 0.55, envMapIntensity: 2.4 });

/* ----------------------------------------------------- Long Ring Long Land */
ground("isle-longring", { rock: ".58, .50, .38", top: ".52, .68, .22", sand: ".92, .85, .62" });
const longringH = plateau(9.0, 4.4, 0.8, 0.9, { rough: 0.4 });
function longring(k) {
  k.land(longringH, "isle-longring");
  // Everything here grew long: trees first
  k.scatter(26, 2, 7.6, (x, z, y) => y > 0.7 && (z < 0.6 || Math.abs(x) > 5), (x, y, z) => { const h = k.between(5.5, 10); const lean = k.between(-0.5, 0.5); k.tube([[x, y - 0.1, z], [x + lean * 0.3, y + h * 0.5, z], [x + lean, y + h, z]], 0.12, "wood", 0xa9845a, false, 0.6); for (let i = 0; i < 3; i++) k.canopy(x + lean + k.between(-0.3, 0.3), y + h - i * 0.42 + 0.3, z + k.between(-0.2, 0.2), 0.78 - i * 0.12, 0.34, 0.78 - i * 0.12, GREEN, 150, 0.24); }, 0.95);
  // Long dog, long horse
  const M = new THREE.Matrix4().makeRotationY(-0.14).setPosition(-0.6, longringH(-0.6, 3.6), 3.6);
  const dog = (p) => { let d = capsule(p, [-3.6, 1.0, 0], [3.4, 1.0, 0], 0.52, 0.5); d = smin(d, blob(p, [-4.2, 1.75, 0], [0.62, 0.58, 0.55]), 0.4); d = smin(d, blob(p, [-4.85, 1.6, 0], [0.42, 0.27, 0.3]), 0.2); d = smin(d, capsule(p, [3.6, 1.2, 0], [4.3, 2.1, 0], 0.18, 0.09), 0.2); for (const x of [-3.4, -2.8, 2.7, 3.3]) for (const s of [-1, 1]) d = smin(d, capsule(p, [x, 0.8, s * 0.26], [x, 0.0, s * 0.28], 0.19, 0.18), 0.15); return d; };
  k.mesh(sculpt(dog, [-5.5, -0.3, -0.9], [4.6, 2.6, 0.9], 0.055), surface(0xfaf5ea, "patches", { rough: 0.85 })).applyMatrix4(M); k.M.copy(M);
  for (const s of [-1, 1]) { k.add("ball:cloth", -3.95, 1.75, s * 0.55, 0.42, 0.95, 0.2, s * 0.25, 0, -0.2, 0x8c5a3a); k.add("ball:gloss", -4.6, 1.95, s * 0.36, 0.14, undefined, undefined, 0, 0, 0, 0x14100e); } k.add("ball:gloss", -5.25, 1.68, 0, 0.24, 0.2, 0.24, 0, 0, 0, 0x14100e); k.add("hoop:cloth", -3.6, 1.2, 0, 1.15, 1.15, 2.4, 0, PI / 2, 0, 0xd8432c); k.frame(0, 0, 0); k.keep(-0.6, 3.6, 1.2); k.keep(-4, 3.2, 1.4); k.keep(3, 4, 1.4);
  // Foxy's Davy Back stalls
  recipe("fair", "float a = atan(p.z, p.x) / 6.28318 * 12.; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .95, .84), smoothstep(.45, .55, abs(fract(a) - .5) * 2.)); tone = mix(.85, 1.1, fbm(p * 2.));");
  MATS.fair = () => surface(0xffffff, "fair", { rough: 0.9, side: THREE.DoubleSide });
  for (const [x, z, s, c] of [[-5.6, 0.9, 1.1, 0xd8332a], [-3.4, 0.4, 1.35, 0x7a4a9c], [2.9, 1.2, 1.2, 0xe58a2a], [5.2, 1.6, 1.0, 0x2f7fb0]]) { const y = longringH(x, z); k.lathe([[0.9 * s, 0], [0.88 * s, 1.0 * s], [1.12 * s, 1.08 * s], [0.45 * s, 1.75 * s], [0, 2.4 * s]], "fair", c, x, y, z); k.flag(x, y + 2.1 * s, z, 1.0, c, 0.6); k.keep(x, z, 1.2 * s); k.lamp(x, y + 1, z + 1.6, 8); }
  for (let i = 0; i < 60; i++) k.scatter(1, 1, 7.8, (x, z, y) => y > 0.7, (x, y, z) => { for (let q = 0; q < 6; q++) k.add("leaf:leaf", x, y, z, 0.12, 0.6, 0.5, 0.35, q, 0, k.pick(GREEN)); k.add("ball:soft", x, y + 0.55, z, 0.13, undefined, undefined, 0, 0, 0, k.pick([0xfff2a8, 0xffffff, 0xf7a6bd])); });
  k.house(6.2, longringH(6.2, 3.4), 3.4, -0.3, { w: 2.4, h: 0.7, d: 0.8, wall: 0xf4e3c1, roof: 0xb5653a, pitch: 0.3 });
  k.boat(3.4, 8.8, 1.2, 1.9, { hull: 0xb5713a, sail: 0xffffff, stripe: 0xd8332a, prow: true }); k.pier(0.4, 7.5, 0.05, 2.2, 0.8);
  k.lamp(-1, 2.8, 6, 8); k.lamp(5.8, 2, 4.8, 6);
}
recipe("patches", "float n = fbm(p * 1.1 + 3.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .22, .11), smoothstep(.55, .6, n)); tone = mix(.88, 1.06, vn(p * 12.)); ht = vn(p * 30.) * .01;");

/* --------------------------------------------------------------- Enies Lobby */
// An island hung over a hole in the sea, so the ocean pours in all the way round.
const eniesH = (x, z) => { const r = Math.hypot(x, z); return r > 8.6 ? 0.12 - 0.42 * Math.max(0, r - 9.0 + (fbm(x, z) - 0.5) * 0.5) : -7; };
function enies(k) {
  k.land(eniesH, SEA).castShadow = false;
  const pit = [[8.65, 0.14], [8.3, -0.1], [7.8, -1.6], [7.5, -4.2]];
  k.lathe(pit, "fall", 0xffffff).castShadow = false;
  // The near wall is under the sea: it hides what is behind it but is not drawn
  const near = k.lathe(pit, "soft", 0xffffff); near.material.side = THREE.BackSide; near.material.colorWrite = false; near.castShadow = false; near.renderOrder = -1;
  k.lathe([[7.2, -4.2], [0, -4.6]], "canal", 0x24506a).material.side = THREE.DoubleSide;
  for (let i = 0; i < 260; i++) { const a = k.r() * 6.28; if (Math.sin(a) < 0.1) k.add("puff:soft", Math.cos(a) * 7.3, k.between(-4.4, -3.6), Math.sin(a) * 7.3, k.between(0.4, 0.95), undefined, undefined, 0, a, 0, 0xeef8ff); k.add("ball:soft", Math.cos(a) * k.between(8.4, 8.75), 0.14, Math.sin(a) * 8.6, k.between(0.1, 0.24), undefined, undefined, 0, 0, 0, 0xffffff); }
  const cliff = (p) => { const a = Math.atan2(p.z, p.x); const r = Math.hypot(p.x, p.z); const e = 5.3 + 0.95 * step(p.y, -4, 0.6) + 0.18 * Math.sin(a * 11) + 0.9 * (fbm(a * 3 + 9, p.y * 0.5) - 0.5); return Math.max(r - e, p.y - 0.8); };
  k.solid(sculpt(cliff, [-7.2, -4.6, -7.2], [7.2, 1.0, 7.2], 0.14), "isle-lobby", 0xffffff);
  const W = 0xf2f0e8; const R = 0x54718c; const Y = 0.75;
  // Bridge from the sea train landing
  k.add("box:stone", 0, 0.62, 7.6, 1.5, 0.35, 3.4, 0, 0, 0, 0xddd6c6); for (const s of [-1, 1]) { k.rampart([s * 0.72, 5.9], [s * 0.72, 9.2], 0.75, 0.25, W, "stone", 0.14); k.tower(s * 1.6, Y - 0.1, 5.6, 0.55, 2.4, { wall: W, roof: R, top: 1.6 }); }
  k.add("box:stone", 0, Y + 1.0, 5.6, 2.3, 2.2, 0.6, 0, 0, 0, W); k.add("arch:gloss", 0, Y, 5.75, 1.1, 1.5, 0.7, 0, 0, 0, 0x2b3a46); k.height = () => Y;
  // Courthouse
  k.keep(0, 5.4, 2.0); k.keep(0, 1.2, 2.7); k.keep(0, -3.6, 2.3);
  k.add("box:stone", 0, Y + 1.2, 1.2, 4.2, 2.5, 2.2, 0, 0, 0, W); for (let i = 0; i < 7; i++) k.add("cyl:plaster", -1.8 + i * 0.6, Y + 1.2, 2.45, 0.24, 2.4, 0.24, 0, 0, 0, 0xffffff); k.add("gable:tiles", 0, Y + 2.45, 1.3, 4.7, 1.2, 2.8, 0, 0, 0, R); k.add("gable:plaster", 0, Y + 2.46, 1.34, 4.1, 0.95, 2.9, 0, 0, 0, W); for (let i = 0; i < 4; i++) k.add("box:stone", 0, Y + 0.1 - i * 0.02, 2.7 + i * 0.16, 4.4, 0.24 - i * 0.05, 0.3, 0, 0, 0, 0xddd6c6);
  // Tower of Justice behind it, and the Gates of Justice beyond
  [[1.75, 3.6], [1.45, 2.4], [1.1, 1.9]].reduce((y, [r, h], t) => { k.tower(0, y, -2.7, r, h, { wall: W, rows: 2, trim: R, ...(t === 2 ? { roof: R, top: 1.5 } : {}) }); return y + h + 0.1; }, Y); k.flag(0, Y + 9.4, -2.7, 1.9, 0xffffff, 1.5);
  for (const s of [-1, 1]) {
    k.add("box:gate", s * 2.75, 5.6, -7.3, 4.6, 12.2, 0.6, 0, s * -0.06, 0, 0xaeb9c2); k.add("box:stone", s * 5.6, 6.0, -7.3, 1.3, 13.4, 1.3, 0, 0, 0, 0xdfe2e2); k.add("pyramid:tiles", s * 5.6, 13.2, -7.3, 1.7, 1.1, 1.7, 0, 0, 0, R);
    for (let i = 0; i < 5; i++) k.add("box:metal", s * 2.75, 1.6 + i * 2.2, -6.95, 4.5, 0.18, 0.14, 0, s * -0.06, 0, 0x7d8c98);
  }
  for (const s of [-2.9, 2.9]) { const y = 8.4; for (let i = 0; i < 5; i++) { const a = (i * PI) / 2; const q = i < 4 ? 0.95 : 0; k.add("ball:gloss", s + Math.cos(a) * q, y + Math.sin(a) * q, -6.8, 0.68, 0.68, 0.2, 0, 0, 0, 0x2f5f8c); } k.add("box:gloss", s, y, -6.84, 0.16, 2, 0.12, 0, 0, 0, 0x2f5f8c); k.add("box:gloss", s, y, -6.84, 2, 0.16, 0.12, 0, 0, 0, 0x2f5f8c); }
  homes(k, 44, 1, 5.3, () => true, { wall: [W, 0xe6e2d6, 0xdcdcd6], roof: [R, 0x6d8aa4, 0x44607a], tall: 0.5, gap: 0.52, size: [0.7, 0.95] });
  k.lamp(0, 2.6, 4.4, 13); k.lamp(-3.4, 2.4, 3, 9); k.lamp(3.4, 2.4, 3, 9); k.lamp(0, 6.5, 0.4, 12); k.lamp(0, 7.4, -4.2, 14, 0x9fd0ff, 8); k.lamp(-5, -1, 6, 12, 0x6fc4ff, 7); k.lamp(5, -1, 6, 12, 0x6fc4ff, 7);
}
recipe("isle-lobby", "float n1 = fbm(wp * 1.1), n2 = fbm(wp * 6.); vec3 c = vec3(.56, .53, .48) * mix(.45, 1.25, fbm(vec3(wp.xz * .7, wp.y * 2.4))); c = mix(c, vec3(.80, .77, .69) * mix(.8, 1.1, n2), smoothstep(.6, .85, vN.y)); c *= mix(.4, 1., smoothstep(-4., -.4, wp.y)); diffuseColor.rgb = c; ht = n2 * .07;");
recipe("gate", "vec2 g = abs(fract(p.xy * vec2(.9, .55)) - .5); float s = smoothstep(.46, .49, max(g.x, g.y)); tone = mix(.7, 1.1, fbm(p * 1.4)) * mix(1., .6, s); ht = -s * .04;");
MATS.gate = () => surface(0xffffff, "gate", { rough: 0.5, metal: 0.35, envMapIntensity: 1.6 });

/* -------------------------------------------------------------- Thriller Bark */
ground("isle-thriller", { rock: ".30, .27, .33", top: ".20, .22, .15", sand: ".42, .39, .42" });
const thrillerH = plateau(8.7, 6.1, 0.8, 1.2, { rough: 0.35 });
function thriller(k) {
  k.land(thrillerH, "isle-thriller");
  const S = 0x8b8596; const R = 0x4a3560;
  // Sea wall, broken in the middle by the lip gate
  for (let i = 0; i < 30; i++) { const [a, b] = [(i / 30) * 6.283, ((i + 1) / 30) * 6.283]; const m = (a + b) / 2; if (Math.abs(m - PI / 2) < 0.24) continue; k.rampart([Math.cos(a) * 7.7, Math.sin(a) * 7.7], [Math.cos(b) * 7.7, Math.sin(b) * 7.7], 0.2, 1.5, 0x6f6a78, "stone", 0.5); }
  const skull = (p) => { let d = blob(p, [0, 1.75, 0], [1.75, 1.55, 1.1]); d = smin(d, blob(p, [0, 0.55, 0.3], [1.25, 0.75, 0.95]), 0.35); for (const s of [-1, 1]) d = Math.max(d, -blob(p, [s * 0.68, 1.7, 1.0], [0.46, 0.48, 0.6])); d = Math.max(d, -blob(p, [0, 1.05, 1.25], [0.2, 0.26, 0.4])); return Math.max(d, -blob(p, [0, 0.0, 0.8], [0.85, 0.62, 2])); };
  k.mesh(sculpt(skull, [-2, -0.1, -1.4], [2, 3.5, 1.6], 0.055), surface(0xd8d0c4, "stone", { rough: 0.85 }), 0, 0.3, 7.5);
  for (const s of [-1, 1]) { k.add("ball:glow", s * 0.68, 2.0, 7.95, 0.42, 0.42, 0.3, 0, 0, 0, k.night ? 0xb8ff5a : 0x5a2f7a); k.tower(s * 2.2, 0.3, 7.3, 0.5, 2.6, { wall: S, roof: R, top: 2.6 }); } for (let i = 0; i < 6; i++) k.add("box:stone", (i - 2.5) * 0.25, 0.98, 8.55, 0.2, 0.26, 0.12, 0, 0, 0, 0xf4eee0);
  // Moria's mansion
  const Y = 1.3; const Z = -2.2; k.keep(0, Z, 3.6);
  k.add("box:stone", 0, Y + 1.5, Z, 4.4, 3.2, 2.6, 0, 0, 0, S); k.add("hip:tiles", 0, Y + 3.0, Z, 5.2, 2.0, 3.6, 0, 0, 0, R);
  for (const [x, z, r, h, t] of [[-2.4, 1.1, 0.62, 4.2, 3], [2.4, 1.1, 0.62, 4.2, 3], [-2.7, -1.3, 0.7, 5.6, 3], [2.7, -1.3, 0.7, 5.2, 3], [0.7, -0.4, 0.9, 7.2, 3.2]]) { k.tower(x, Y - 0.1, Z + z, r, h, { wall: 0x978fa4, roof: R, top: t, rows: 3, trim: 0x5d5668 }); k.lamp(x, Y + h * 0.6, Z + z + r + 0.7, 4, 0xb58aff, 3); }
  for (let i = 0; i < 6; i++) for (const f of [0, 1]) k.window(-1.5 + i * 0.6, Y + 0.95 + f * 1.15, Z + 1.31, 0.26, 0.6, 0, 0.8); k.add("arch:wood", 0, Y - 0.1, Z + 1.35, 0.95, 1.4, 0.2, 0, 0, 0, 0x2b1d20); for (const s of [-1.2, 0, 1.2]) k.add("gable:tiles", s, Y + 3.2, Z + 1.2, 0.9, 1.1, 0.9, 0, 0, 0, R);
  // The mast, and a sail the size of a cloud
  k.add("cyl:wood", -4.6, 6.6, -4.6, 0.6, 12, 0.6, 0, 0, 0, 0x4a3a36); for (const [y, w, h] of [[8.6, 5.6, 4.2], [11.8, 3.8, 1.9]]) { for (let i = 0; i < 9; i++) { const u = (i - 4) / 9; k.add("box:cloth", -4.6 + u * w, y, -4.2 + 0.5 * Math.cos(u * PI), w / 8.8, h, 0.06, 0, Math.atan((0.5 * PI * Math.sin(u * PI)) / w), 0, i % 2 ? 0x3a3244 : 0x443a50); } k.add("cyl:wood", -4.6, y + h / 2, -4.2, 0.2, w * 1.1, 0.2, 0, 0, PI / 2, 0x4a3a36); }
  k.scatter(46, 1, 7, (x, z, y) => y > 0.9 && z > 0.4 && Math.abs(x) > 0.7, (x, y, z) => { k.frame(x, y, z, k.between(-0.5, 0.5)); const tilt = k.between(-0.2, 0.2); if (k.r() < 0.5) { k.add("box:stone", 0, 0.45, 0, 0.14, 1.0, 0.14, 0, 0, tilt, 0xefeaf4); k.add("box:stone", 0, 0.62, 0, 0.56, 0.14, 0.14, 0, 0, tilt, 0xefeaf4); } else k.add("arch:stone", 0, 0, 0, 0.5, 0.75, 0.16, 0, 0, tilt, 0xdcd6e4); k.frame(0, 0, 0); }, 0.42);
  k.scatter(24, 2, 7, (x, z, y) => y > 0.9 && Math.abs(x) > 1.1, (x, y, z) => k.deadTree(x, y, z, k.between(1.1, 1.9)), 0.7);
  for (let i = 0; i < 16; i++) { const a = k.r() * 6.28; const r = k.between(8, 9.6); k.cloud(Math.cos(a) * r, 0.3, Math.sin(a) * r, 1.0, 5, 0xcfc8dc); }
  k.lamp(0, 2.6, 0.6, 12, 0xc79aff); k.lamp(0, 2.2, 9.6, 9, 0xb8ff5a, 5); k.lamp(-4, 2, 3.6, 8, 0x8affc0, 5); k.lamp(4, 2, 3.6, 8, 0x8affc0, 5);
}

/* ------------------------------------------------------- Sabaody Archipelago */
ground("isle-sabaody", { rock: ".48, .44, .34", top: ".44, .62, .24", sand: ".80, .80, .60" });
const sabaodyH = plateau(9.0, 8.2, 1.0, 0.9, { rough: 0.25 });
recipe("mangrove", "float a = atan(p.z, p.x); float band = smoothstep(.42, .5, abs(fract(wp.y * .42 + .12 * sin(a * 3.)) - .5) * 2.); diffuseColor.rgb = mix(vec3(.74, .62, .44), vec3(.40, .50, .28), band); float r = abs(sin(a * 9. + fbm(p) * 5.)); tone = mix(.7, 1.1, r); ht = r * .05;");
function sabaody(k) {
  k.land(sabaodyH, "isle-sabaody");
  const MANGROVE = [0x86bf4a, 0x6aa83a, 0xa5d468, 0x4f8c30, 0x3a6d24];
  const grove = (x, z, s) => {
    const y = 0.6; const legs = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * 6.283 + x; return [[Math.cos(a) * 0.4 * s, 1.7 * s, Math.sin(a) * 0.4 * s], [Math.cos(a) * 1.15 * s, 0.75 * s, Math.sin(a) * 1.15 * s], [Math.cos(a) * 1.5 * s, -0.4, Math.sin(a) * 1.5 * s]]; });
    const f = (p) => { let d = capsule(p, [0, 1.4 * s, 0], [0, 6.6 * s, 0], 0.72 * s, 0.5 * s); for (const [a, b, c] of legs) { d = smin(d, capsule(p, a, b, 0.32 * s, 0.24 * s), 0.3 * s); d = smin(d, capsule(p, b, c, 0.24 * s, 0.17 * s), 0.2 * s); } return d; };
    k.mesh(sculpt(f, [-2 * s, -0.4, -2 * s], [2 * s, 7.3 * s, 2 * s], 0.09), surface(0xffffff, "mangrove", { rough: 0.85 }), x, y, z);
    for (const [u, v, w, r] of [[0, 7.0, 0, 1.7], [-1.2, 6.5, 0.4, 1.05], [1.2, 6.6, 0.2, 1.1], [0.2, 6.4, 1.1, 1.0]]) k.canopy(x + u * s, y + v * s, z + w * s, r * s, r * 0.55 * s, r * s, MANGROVE, 620, 0.36); k.keep(x, z, 1.55 * s);
  };
  grove(-4.6, -2.6, 1.3); grove(0.4, -4.4, 1.5); grove(-6.0, 1.8, 0.85); grove(7.1, 3.0, 0.62);
  // Sabaody Park: the wheel
  const [X, Z, Y, R] = [4.1, -1.6, 4.2, 2.9]; k.keep(X, Z, 1.6); for (const o of [-0.3, 0.3]) { k.add("wheel:metal", X, Y, Z + o, R * 2, R * 2, 4, 0, 0, 0, 0xf3f6f8); k.add("wheel:metal", X, Y, Z + o, R * 1.35, R * 1.35, 4, 0, 0, 0, 0xe58cab); for (const s of [-1, 1]) k.add("box:metal", X + s * 0.85, Y / 2 + 0.3, Z + o * 1.6, 0.18, Y * 0.95, 0.18, 0, 0, s * -0.42 * -1, 0xdfe6ea); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; k.add("box:metal", X + (Math.cos(a) * R) / 2, Y + (Math.sin(a) * R) / 2, Z, R, 0.07, 0.07, 0, 0, a, 0xf3f6f8); const c = [0xe5487a, 0xf2b632, 0x2fa3c0, 0x7ac05a][i % 4]; k.add("ball:gloss", X + Math.cos(a) * R, Y + Math.sin(a) * R - 0.25, Z, 0.68, 0.6, 0.6, 0, 0, 0, c); if (k.night) k.add("ball:glow", X + Math.cos(a) * R, Y + Math.sin(a) * R, Z + 0.4, 0.16, undefined, undefined, 0, 0, 0, 0xffd890); }
  k.add("cyl:gloss", X, Y, Z, 0.7, 0.9, 0.7, PI / 2, 0, 0, 0xe5487a);
  k.lathe([[0.2, 0], [1.05, 0], [1.05, 0.9], [1.4, 1.0], [0, 1.9]], "tiles", 0xe58cab, 2.0, sabaodyH(2.0, 1.3), 1.3); k.keep(2, 1.3, 1.4);
  homes(k, 26, 1, 7.7, (x, z, y) => y > 0.7 && z > -0.8, { wall: [0xf6ead2, 0xf4d6c0, 0xe4eee6, 0xfaf4e6], roof: [0xe58cab, 0x5fa8b8, 0xe5a63a, 0x8f7fc0], tall: 0.5, gap: 0.7 });
  // Resin bubbles
  for (let i = 0; i < 46; i++) { const a = k.r() * 6.28; const r = 7.6 * Math.sqrt(k.r()); const s = k.between(0.35, 1.25); k.add("bubble:bubble".replace("bubble:", "ball:"), Math.cos(a) * r, k.between(1.6, 9.5), Math.sin(a) * r + 1, s, undefined, undefined, 0, 0, 0, 0xffffff); }
  k.pier(0.4, 7.6, 0.05, 2.2, 0.9); k.boat(2.9, 9.0, 0.6, 1.4, { hull: 0x6b3322, stripe: 0xe58cab }); k.boat(-4.2, 8.4, -0.7, 1.1, { hull: 0x31556b, sail: 0xffffff });
  k.lamp(X, Y, Z + 2.2, 14, 0xffd08a, 7); k.lamp(-2.6, 2.6, 2, 10); k.lamp(1.6, 2.4, 4, 10); k.lamp(-4.4, 5, 0.4, 8, 0x9fe8c8, 6);
}

/* --------------------------------------------------------------- Amazon Lily */
ground("isle-lily", { rock: ".47, .38, .32", top: ".30, .48, .13", sand: ".90, .81, .60" });
const lilyH = (() => { const base = plateau(9.0, 2.5, 1.1, 1.0, { rough: 0.5 }); return (x, z) => { const r = Math.hypot(x, z + 1.8); const a = Math.atan2(z + 1.8, x); const open = 1 - 0.85 * Math.exp(-(((a - PI / 2) / 0.62) ** 2)); const ring = Math.exp(-(((r - 4.3) / 0.85) ** 2)) * (5.6 + 1.1 * Math.sin(a * 5 + 1) + 1.6 * (fbm(x, z) - 0.5)); return base(x, z) + ring * open + (r < 4 ? 0.6 * step(4 - r, 0, 1) : 0); }; })();
function lily(k) {
  k.land(lilyH, "isle-lily");
  const [Z, Y] = [-2.2, 1.6]; const RED = 0xc23a2a; const T = 0xb5482f;
  // Kuja Castle
  let y = Y; [[3.7, 1.0], [2.9, 1.1], [2.2, 1.1], [1.5, 1.1]].forEach(([w, h], i) => { k.add("box:stone", 0, y + h / 2, Z, w, h, w * 0.8, 0, 0, 0, i ? 0xfaf0dc : 0xb0a08c); for (let j = 0; j < 6; j++) k.add("cyl:wood", ((j - 2.5) / 5.2) * w, y + h / 2, Z + w * 0.42, 0.13, h, 0.13, 0, 0, 0, RED); if (i) { for (let j = 0; j < 4; j++) k.window(((j - 1.5) / 5) * w, y + h * 0.5, Z + w * 0.405, w * 0.11, h * 0.45, 0, 0.95); k.add("hip:tiles", 0, y + h - 0.05, Z, w * 1.55, i === 3 ? 1.5 : 0.7, w * 1.35, 0, 0, 0, T); } y += h + (i ? 0.38 : 0); });
  k.add("ball:metal", 0, y + 1.2, Z, 0.35, undefined, undefined, 0, 0, 0, 0xe0ac3a); k.steps(0, 1.4, 0, 1.3, 2.7, 1.2, 1.9, 0xc9b89c); k.keep(0, -1.4, 3.2);
  k.add("cyl:gloss", 0, y - 1.75, Z + 1.0, 0.95, 0.1, 0.95, PI / 2, 0, 0, 0xffe9b0); k.add("hoop:metal", 0, y - 1.75, Z + 1.04, 1.0, 1.0, 1.4, 0, 0, 0, 0xe0ac3a);
  // Carved serpents watch the pass
  recipe("serpent", "float s = abs(fract(p.x * 3. + step(.5, fract(p.y * 1.5)) * .5) - .5) + abs(fract(p.y * 3.) - .5); tone = mix(.75, 1.1, s) * mix(.8, 1.1, fbm(p * 1.2)); ht = s * .05;");
  for (const s of [-1, 1]) {
    const c = s < 0 ? 0x6fae7a : 0xd98aa0; const at = [[s * 5.2, 0.4, 3.4], [s * 6.2, 1.3, 2.4], [s * 5.4, 2.4, 1.4], [s * 4.0, 3.4, 1.9], [s * 3.9, 5.0, 2.3], [s * 4.0, 6.4, 2.1], [s * 3.5, 7.2, 2.7]];
    k.tube(at, 0.62, "serpent", c, false, 0.72); k.tube([[s * 5.2, 0.6, 3.4], [s * 4.3, 1.15, 4.4], [s * 4.9, 1.2, 5.3], [s * 6.0, 1.2, 5.0]], 0.5, "serpent", c, false, 0.15);
    const head = (p) => smin(blob(p, [0, 0, 0], [0.72, 0.5, 0.85]), blob(p, [0, -0.1, 0.7], [0.5, 0.32, 0.6]), 0.3); k.mesh(sculpt(head, [-1, -0.8, -1.1], [1, 0.8, 1.6], 0.055), surface(c, "serpent", { rough: 0.7 }), s * 3.4, 7.35, 2.9).rotation.set(0.25, s * -0.3, 0);
    for (const q of [-1, 1]) k.add("ball:gloss", s * 3.4 + q * 0.42 - s * 0.1, 7.55, 3.3, 0.24, undefined, undefined, 0, 0, 0, 0xffd24a); k.keep(s * 5, 3.6, 1.7);
  }
  homes(k, 19, 1, 6.6, (x, z, yy) => yy > 0.8 && yy < 2.2 && z > 0.6 && Math.abs(x) > 0.8 && Math.abs(x) < 4.4, { wall: [0xfaf0dc, 0xf0d8b4], roof: [T, 0x8c5a3a, 0x5f8f7a], gap: 0.68, pitch: 0.7 });
  k.scatter(110, 3, 8.2, (x, z, yy) => yy > 0.8 && yy < 6 && (Math.abs(x) > 4 || z < 0), (x, yy, z) => (k.r() < 0.35 ? k.palm(x, yy, z, k.between(0.8, 1.3)) : k.tree(x, yy, z, k.between(0.8, 1.4), JUNGLE)), 0.42);
  k.pier(0, 7.5, 0, 2.3, 1.0); k.boat(3.0, 8.9, 0.8, 1.8, { hull: 0x8c2f2a, sail: 0xfbeef0, stripe: 0xd96a8c, prow: true });
  k.lamp(0, 3.4, 1.2, 13); k.lamp(0, 5.8, 0.6, 9); k.lamp(-2.6, 2.4, 4, 9); k.lamp(2.6, 2.4, 4, 9); k.lamp(-3.2, 7, 5, 7, 0xffd08a, 5); k.lamp(3.2, 7, 5, 7, 0xffd08a, 5);
}

/* --------------------------------------------------------------- Impel Down */
const impelH = shallows((x, z) => Math.hypot(x, z) - 7.0);
function impel(k) {
  k.land(impelH, SEA).castShadow = false;
  const W = 0xb9bec4; const D = 0x7d868f;
  // Only the top shows. Six levels carry on below.
  k.add("cyl:gate", 0, 0.1, 0, 14, 2.4, 14, 0, 0, 0, D); k.add("cyl:stone", 0, 1.35, 0, 14.4, 0.3, 14.4, 0, 0, 0, 0xcfd3d6);
  for (let i = 0; i < 34; i++) { const [a, b] = [(i / 34) * 6.283, ((i + 1) / 34) * 6.283]; if (Math.abs((a + b) / 2 - PI / 2) < 0.2) continue; k.rampart([Math.cos(a) * 6.85, Math.sin(a) * 6.85], [Math.cos(b) * 6.85, Math.sin(b) * 6.85], 1.4, 0.8, W, "stone", 0.4); }
  for (let i = 0; i < 6; i++) { const a = (i * PI) / 3; k.tower(Math.cos(a) * 6.7, 1.2, Math.sin(a) * 6.7, 0.75, 3.0, { wall: W, roof: 0x3d4e63, trim: D, top: 1.9, rows: 2 }); k.lamp(Math.cos(a) * 6.7, 4.6, Math.sin(a) * 6.7 + 1.2, 6, 0xffb060, 4); }
  let y = 1.4; [[4.6, 2.6], [3.5, 2.2], [2.4, 2.4]].forEach(([r, h], t) => { k.add("cyl:gate", 0, y + h / 2, -0.8, r * 2, h, r * 2, 0, 0, 0, [0xa9b1b8, 0xbcc3c8, 0xcfd4d8][t]); k.add("cyl:stone", 0, y + h, -0.8, r * 2.12, 0.26, r * 2.12, 0, 0, 0, 0xdadddf); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; k.add("box:stone", Math.cos(a) * r, y + h / 2, -0.8 + Math.sin(a) * r, 0.24, h, 0.3, 0, PI / 2 - a, 0, D); if (i > 0 && i < 12) k.window(Math.cos(a + 0.13) * r, y + h * 0.55, -0.8 + Math.sin(a + 0.13) * r, 0.3, 0.6, PI / 2 - a - 0.13, 0.75); } y += h; });
  k.add("dome:gate", 0, y + 0.1, -0.8, 4.4, 2.6, 4.4, 0, 0, 0, 0x3d4e63); k.add("cyl:metal", 0, y + 1.9, -0.8, 0.14, 1.6, 0.14, 0, 0, 0, 0x33404c); k.flag(0, y + 1.6, -0.8, 1.9, 0xffffff, 1.4);
  // Iron gate and landing stage
  k.add("box:stone", 0, 2.6, 6.6, 3.4, 3.2, 1.2, 0, 0, 0, W); k.add("arch:metal", 0, 1.3, 6.95, 1.8, 2.3, 0.7, 0, 0, 0, 0x2c343c); for (let i = 0; i < 7; i++) k.add("cyl:metal", -0.72 + i * 0.24, 2.3, 7.34, 0.07, 1.9, 0.07, 0, 0, 0, 0x8c98a2); for (const s of [-1, 1]) { k.add("cone:gloss", s * 1.35, 4.9, 6.6, 0.5, 1.5, 0.5, 0, 0, s * -0.35, 0xe8e2d2); } k.add("ball:stone", 0, 4.2, 7.1, 0.9, 0.9, 0.5, 0, 0, 0, 0xe8e2d2); for (const s of [-1, 1]) k.add("ball:gloss", s * 0.19, 4.25, 7.34, 0.22, 0.24, 0.1, 0, 0, 0, 0x14100e);
  k.add("box:stone", 0, 0.5, 8.4, 2.6, 0.9, 2.6, 0, 0, 0, 0xcfd3d6);
  // The Calm Belt's locals
  const king = (x, z, ry, s, c) => { const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z).scale(V(s, s, s)); const f = (p) => { const pts = [[0, -1, 0], [0.1, 1.4, 0], [0.6, 2.9, 0], [1.5, 3.4, 0]]; let d = 9; for (let i = 0; i < 3; i++) d = smin(d, capsule(p, pts[i], pts[i + 1], 0.85 - i * 0.1, 0.75 - i * 0.08), 0.4); d = smin(d, blob(p, [2.0, 3.35, 0], [1.1, 0.7, 0.75]), 0.35); return Math.max(d, -blob(p, [2.9, 3.1, 0], [1.0, 0.16, 1.2])); }; k.mesh(sculpt(f, [-1.2, -0.6, -1.2], [3.4, 4.4, 1.2], 0.07), surface(c, "scales", { rough: 0.45 })).applyMatrix4(M); k.M.copy(M); for (const q of [-1, 1]) { k.add("ball:gloss", 2.0, 3.75, q * 0.55, 0.36, undefined, undefined, 0, 0, 0, 0xffe07a); k.add("ball:gloss", 2.14, 3.78, q * 0.66, 0.15, undefined, undefined, 0, 0, 0, 0x14100e); } for (let i = 0; i < 7; i++) k.add("cone:gloss", -0.75 + i * 0.24, 1.2 + i * 0.42, 0, 0.3, 0.7, 0.12, 0, 0, 0.9 - i * 0.1, 0xe58a4a); for (let i = 0; i < 6; i++) for (const q of [-1, 1]) k.add("cone:gloss", 2.35 + i * 0.12, 3.12, q * (0.5 - i * 0.06), 0.1, 0.24, 0.1, PI, 0, 0, 0xffffff); k.frame(0, 0, 0); k.spray(x, 0.05, z, 1.4 * s, 26, 0.24); };
  king(-9.0, 4.2, -0.3, 0.95, 0x4f8f8c); king(9.4, 3.4, 3.4, 0.8, 0x9a6a8c);
  k.boat(3.4, 8.9, 0.8, 1.7, { hull: 0xe8edf0, sail: 0xffffff, stripe: 0x2f6fae }); k.boat(-3.4, 9.1, -0.8, 1.2, { hull: 0xe8edf0, sail: 0xffffff });
  k.lamp(0, 3, 8.8, 13, 0xff9a4a, 6); k.lamp(0, 5, 5.2, 11); k.lamp(-3, 4, 4.2, 8); k.lamp(3, 4, 4.2, 8);
}

/* ---------------------------------------------------------------- Marineford */
ground("isle-marineford", { rock: ".58, .57, .55", top: ".74, .72, .66", sand: ".86, .82, .70" });
const bay = (x, z) => Math.hypot(x / 3.3, (z - 7.2) / 4.0) - 1;
const marinefordH = (() => { const base = plateau(9.3, 0.6, 0.6, 1.3, { rough: 0.08 }); return (x, z) => { const y = base(x, z); const b = bay(x, z); return b < 0.22 ? mix(Math.min(y, mix(-0.55, 1.3, step(b, -0.02, 0.2))), y, step(z, 8.8, 10.4)) : y; }; })();
function marineford(k) {
  k.land(marinefordH, "isle-marineford");
  const W = 0xf6f6f2; const R = 0x3a6a9c; const Z = -3.2; let y = 1.35;
  // Headquarters: a castle keep in Marine blue
  k.keep(0, Z, 3.7); k.solid(new THREE.CylinderGeometry(3.3, 3.9, 1.5, 4).rotateY(PI / 4), "stone", 0xa9aba8).position.set(0, y + 0.7, Z); y += 1.45;
  [[4.2, 1.25], [3.4, 1.15], [2.7, 1.1], [2.0, 1.05], [1.4, 1.0]].forEach(([w, h], i) => { k.add("box:plaster", 0, y + h / 2, Z, w, h, w * 0.8, 0, 0, 0, W); k.add("box:gloss", 0, y + 0.1, Z, w * 1.01, 0.14, w * 0.81, 0, 0, 0, R); const n = 6 - i; for (let j = 0; j < n; j++) k.window(((j - (n - 1) / 2) / n) * w * 0.9, y + h * 0.5, Z + w * 0.405, 0.26, h * 0.42, 0, 0.9); k.add("hip:tiles", 0, y + h - 0.05, Z, w * 1.5, i === 4 ? 1.3 : 0.68, w * 1.28, 0, 0, 0, R); y += h + 0.36; });
  k.add("cyl:gloss", 0, y - 2.7, Z + 1.3, 1.15, 0.12, 1.15, PI / 2 - 0.05, 0, 0, W); for (const s of [-1, 1]) k.tube([[0, y - 2.85, Z + 1.42], [s * 0.2, y - 2.62, Z + 1.42], [s * 0.45, y - 2.72, Z + 1.42]], 0.055, "gloss", R, false, 0.4); k.flag(0, y + 0.9, Z, 1.8, W, 1.5);
  for (const s of [-1, 1]) { const x = s * 4.1; k.keep(x, -2.6, 1.3); k.tower(x, 1.3, -2.6, 0.9, 4.2, { wall: W, roof: R, trim: R, top: 1.7, rows: 3 }); }
  // Execution platform and plaza at the head of the bay
  k.add("cyl:stone", 0, 1.36, 1.5, 5.0, 0.18, 3.0, 0, 0, 0, 0xe6e2d6); k.keep(0, 1.5, 2.5); k.add("box:stone", 0, 2.3, 1.0, 1.3, 2.0, 1.1, 0, 0, 0, 0xcfc9ba); for (const s of [-1, 1]) for (const q of [-1, 1]) k.add("box:wood", s * 0.55, 3.8, 1 + q * 0.45, 0.14, 1.2, 0.14, 0, 0, 0, 0x7a5230); k.add("box:wood", 0, 4.4, 1.0, 1.7, 0.14, 1.4, 0, 0, 0, 0xa8794a); k.steps(0, 2.9, 0, 1.4, 3.3, 0.8, 1.35, 0xddd8c8);
  // Bay walls with their guns, and the great harbour gate
  const rim = Array.from({ length: 19 }, (_, i) => { const a = -PI * 0.05 - (i / 18) * PI * 0.9 ; return [Math.cos(a) * 3.3 * 1.24, 7.2 + Math.sin(a) * 4.0 * 1.24]; }).filter(([x, z]) => z < 7.3 && Math.abs(x) > 1.4);
  rim.forEach((p, i) => { const q = rim[i + 1]; if (!q || Math.sign(p[0]) !== Math.sign(q[0])) return; k.rampart(p, q, 0.6, 1.4, 0xcfd2d0, "stone", 0.45); const [x, z] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; k.keep(x, z, 0.5); const a = Math.atan2(7.4 - z, -x); k.frame(x, 1.6, z, PI / 2 - a); k.add("cyl:metal", 0, 0, 0.4, 0.2, 0.7, 0.2, PI / 2, 0, 0, 0x2f3840); k.frame(0, 0, 0); });
  for (const s of [-1, 1]) k.tower(s * 3.9, 0.4, 7.6, 0.75, 3.2, { wall: W, roof: R, trim: R, top: 1.6 });
  homes(k, 46, 3, 8.2, (x, z, yy) => yy > 1.1 && bay(x, z) > 0.5, { wall: [W, 0xe9e6da, 0xf4ecd8], roof: [R, 0x5a86b0, 0xb0553a], gap: 0.6, tall: 0.5 });
  // Frozen wave left from the war
  for (let i = 0; i < 16; i++) k.add("rock:gloss", k.between(-2.4, 2.4), 0.05, k.between(5.2, 9.4), k.between(0.5, 1.2), 0.22, 0.8, 0, i, 0, 0xdff4ff);
  k.boat(0.6, 7.0, 0.3, 1.5, { hull: 0xe8edf0, sail: 0xffffff, stripe: R }); k.boat(-6.6, 8.2, -0.8, 1.2, { hull: 0xe8edf0, sail: 0xffffff }); k.boat(6.8, 8.0, 0.8, 1.2, { hull: 0xe8edf0, sail: 0xffffff });
  k.lamp(0, 3.2, 3.6, 13); k.lamp(0, 5.4, 0.4, 12); k.lamp(-3.8, 3, 1.4, 9); k.lamp(3.8, 3, 1.4, 9); k.lamp(-4, 2.4, 9, 7); k.lamp(4, 2.4, 9, 7);
}

/* ----------------------------------------------------------------- Rusukaina */
// Forty-eight seasons, shown as four of them meeting at one mountain.
ground("isle-rusukaina", { rock: ".46, .41, .37", top: ".33, .52, .14", sand: ".86, .78, .58", extra: "float sa = atan(wp.z + 1.5, wp.x) + (n1 - .5) * .7; float win = smoothstep(2.2, 2.45, sa) + smoothstep(-2.3, -2.55, sa); float aut = smoothstep(1.45, 1.6, sa) * (1. - smoothstep(2.2, 2.45, sa)); float spr = smoothstep(.62, .75, sa) * (1. - smoothstep(1.45, 1.6, sa)); c = mix(c, vec3(.95, .97, 1.) * mix(.85, 1.05, n2), clamp(win, 0., 1.) * flatness); c = mix(c, vec3(.66, .40, .13) * mix(.7, 1.2, n1), aut * flatness); c = mix(c, vec3(.55, .66, .25) * mix(.8, 1.2, n1), spr * flatness);" });
const rusukainaH = (() => { const base = plateau(9.0, 7.1, 1.3, 1.3, { rough: 0.6 }); return (x, z) => base(x, z) + peaks([[0, -2.0, 9.6, 3.6], [-4.8, -3.0, 5.0, 2.8], [4.6, -3.2, 5.4, 2.8]], x, z) * step(base.inland(x, z), 0.2, 1.4); })();
function rusukaina(k) {
  k.land(rusukainaH, "isle-rusukaina");
  k.keep(0, 4.4, 1.3);
  k.scatter(165, 1, 8.1, (x, z, y) => y > 0.9 && y < 4.8, (x, y, z) => {
    const a = Math.atan2(z + 1.5, x); const s = k.between(0.8, 1.5);
    if (a > 2.3 || a < -2.4) return k.pine(x, y, z, s, 0x3a6a5c, true);
    if (a > 1.52) return k.tree(x, y, z, s, [0xe07a24, 0xc9481f, 0xf0a432, 0xb03a1c, 0x8c2f18], 0x4a3324);
    if (a > 0.68) return k.tree(x, y, z, s, [0xffb9d2, 0xff9dc2, 0xffd3e2, 0xf583ae, 0xe86a9c], 0x4c3028);
    return k.r() < 0.5 ? k.palm(x, y, z, s) : k.tree(x, y, z, s, JUNGLE);
  }, 0.42);
  // Luffy's camp, the bell of a farewell, and the hat on the rock
  const y = rusukainaH(0, 4.4); k.add("rock:stone", 0, y + 0.45, 4.3, 1.7, 1.4, 1.4, 0, 0.4, 0, 0xa89c8c); k.add("cyl:straw", 0, y + 1.12, 4.35, 1.35, 0.07, 1.35, 0.12, 0, 0, 0xe8bb52); k.add("dome:straw", 0, y + 1.14, 4.35, 0.78, 0.85, 0.78, 0.12, 0, 0, 0xe8bb52); k.add("cyl:cloth", 0, y + 1.22, 4.36, 0.8, 0.16, 0.8, 0.12, 0, 0, 0xc8281e);
  for (let i = 0; i < 7; i++) { const a = i * 0.9; k.add("cyl:wood", 1.5 + Math.cos(a) * 0.16, y + 0.2, 5.0 + Math.sin(a) * 0.16, 0.09, 0.55, 0.09, Math.sin(a) * -0.6, 0, Math.cos(a) * 0.6, 0x5d3f26); } k.add("cone:flame", 1.5, y + 0.5, 5.0, 0.32, 0.75, 0.32, 0, 0, 0, 0xff8a2a);
  k.boat(-2.2, 8.9, -0.6, 1.0, {}); k.lamp(1.5, y + 0.9, 5.6, 10, 0xff8a2a, 5); k.lamp(-4.5, 3, 3.6, 7, 0xffa860, 5); k.lamp(-5.6, 3, 1, 7, 0x9fd0ff, 5); k.lamp(3.4, 3, 4, 7, 0xffa8d0, 5); k.lamp(0, 7.4, 2, 9, 0x9fd0ff, 7);
}
recipe("straw", "float a = atan(p.z, p.x); float w = abs(sin(length(p.xz) * 34.)) * abs(sin(a * 26.)); tone = mix(.7, 1.12, w); ht = w * .02;");
MATS.straw = () => surface(0xffffff, "straw", { rough: 0.85 });

export const PARADISE = {
  twincape: [twincape, 14, twincapeH], whisky: [whisky, 23, whiskyH], garden: [garden, 37, gardenH], drum: [drum, 41, drumH], alabasta: [alabasta, 7, alabastaH],
  jaya: [jaya, 19, jayaH], skypiea: [skypiea, 33, skypieaH], longring: [longring, 12, longringH], enies: [enies, 25, eniesH], thriller: [thriller, 44, thrillerH],
  sabaody: [sabaody, 16, sabaodyH], lily: [lily, 38, lilyH], impel: [impel, 3, impelH], marineford: [marineford, 20, marinefordH], rusukaina: [rusukaina, 48, rusukainaH],
};
