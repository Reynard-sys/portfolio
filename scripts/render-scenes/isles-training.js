// The two years apart: where each of the crew trained, one Straw Hat to an island.
// Luffy's own, Rusukaina, is with the Paradise islands.
import * as THREE from "three";
import { recipe, surface } from "./kit.js";
import { MATS, PI, SEA, V, beach, blob, capsule, coast, fbm, ground, mix, peaks, plateau, sculpt, shallows, smin, step } from "./isle-kit.js";

const GREEN = [0x74a83a, 0x5c9330, 0x8dbb49, 0x47792a, 0x34621f];
const JUNGLE = [0x4f8f2e, 0x3d7a28, 0x6ba83a, 0x2f6320, 0x245018];

/* ---------------------------------------------- Weatheria, Nami's sky island */
const wC = coast(8.6, 2.2, 0.8);
const weatheriaH = (x, z) => { const d = wC(x, z); return d > 0 ? Math.min(d * 0.9, 0.9) : d * 0.5; };
ground("isle-weatheria", { rock: ".93, .95, .99", top: ".97, .98, 1.", sand: ".95, .97, 1." });
function weatheria(k) {
  k.land(weatheriaH, "isle-weatheria");
  for (let i = 0; i < 240; i++) { const a = k.r() * 6.283; const edge = i < 150; const r = edge ? k.between(6.6, 8.4) : 8 * Math.sqrt(k.r()); const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]; if (wC(x, z) < 0.35) continue; const s = edge ? k.between(1.2, 2.5) : k.between(1, 2); k.add("puff:soft", x, edge ? k.between(0.3, 1.0) : 0.7, z, s, s * 0.62, s, 0, a * 3, 0, 0xffffff); }
  const disc = (x, y, z, r, h, c) => { k.lathe([[0, -h], [r * 0.6, -h * 0.75], [r * 0.95, -h * 0.25], [r, 0], [0, 0.06]], "stone", c, x, y, z); };
  disc(0, 1.9, -0.8, 5.0, 1.2, 0xd9c49a); k.add("cyl:lawn", 0, 1.93, -0.8, 9.4, 0.12, 9.4, 0, 0, 0, 0x8fc05a);
  k.height = () => 1.98;
  // Haredas' observatory
  k.keep(0, -2, 2.2); k.tower(0, 1.9, -2, 1.5, 3.4, { wall: 0xf6efe0, trim: 0x4f8fc0, rows: 2 }); k.add("dome:gloss", 0, 5.5, -2, 3.0, 2.8, 3.0, 0, 0, 0, 0x4f9fd0); k.add("cyl:metal", 0.8, 6.9, -1.4, 0.5, 2.4, 0.5, 0.75, 0.5, 0, 0xe0ac3a); k.add("hoop:metal", 0, 5.6, -2, 3.9, 3.9, 1, PI / 2 - 0.35, 0, 0, 0xe0ac3a); k.add("ball:gloss", 1.95, 5.7, -1.6, 0.42, undefined, undefined, 0, 0, 0, 0xff8a3a); k.add("ball:gloss", -1.85, 5.2, -1.3, 0.32, undefined, undefined, 0, 0, 0, 0x7fd0e8);
  // Weather made to order, one sample a plinth
  const plinth = (x, z) => { k.add("cyl:stone", x, 2.25, z, 0.9, 0.6, 0.9, 0, 0, 0, 0xe8dcc0); k.keep(x, z, 0.8); };
  const sun = [-3.4, 0.4]; plinth(...sun); k.add("ball:glow", sun[0], 3.7, sun[1], 1.15, undefined, undefined, 0, 0, 0, 0xffb82a); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; k.add("cone:glow", sun[0] + Math.cos(a) * 0.86, 3.7 + Math.sin(a) * 0.86, sun[1], 0.2, 0.42, 0.2, 0, 0, a - PI / 2, 0xffd24a); }
  const storm = [3.5, 0.2]; plinth(...storm); k.cloud(storm[0], 4.2, storm[1], 1.4, 12, 0x6a7486); for (const [u, r] of [[-0.3, 0.5], [0.35, -0.4]]) for (let i = 0; i < 3; i++) k.add("box:glow", storm[0] + u + (i % 2 ? 0.14 : 0), 3.6 - i * 0.34, storm[1] + 0.5, 0.13, 0.46, 0.08, 0, 0, i % 2 ? -r : r, 0xffe04a);
  const rain = [-1.7, 2.2]; plinth(...rain); k.cloud(rain[0], 4.0, rain[1], 1.1, 9, 0xbcd0e0); for (let i = 0; i < 22; i++) k.add("cyl:gloss", rain[0] + k.between(-0.6, 0.6), k.between(2.7, 3.6), rain[1] + k.between(-0.3, 0.3), 0.045, 0.3, 0.045, 0, 0, 0.1, 0x4fa8e0);
  const snow = [1.8, 2.2]; plinth(...snow); k.cloud(snow[0], 4.0, snow[1], 1.1, 9, 0xffffff); for (let i = 0; i < 34; i++) k.add("ball:soft", snow[0] + k.between(-0.7, 0.7), k.between(2.6, 3.7), snow[1] + k.between(-0.35, 0.35), 0.1, undefined, undefined, 0, 0, 0, 0xffffff);
  // Rainbow over all of it
  [0xe8483a, 0xf39a2e, 0xf7d84a, 0x6cc05a, 0x4aa0dc, 0x7a62c4].forEach((c, i) => { const g = new THREE.TorusGeometry(6.4 - i * 0.24, 0.125, 10, 120, PI); const m = k.solid(g, "gloss", c); m.position.set(0, 1.4, -3.4); m.castShadow = false; });
  k.scatter(12, 1, 4.6, (x, z) => z < 0.4 || z > 3.1, (x, y, z) => k.house(x, y - 0.05, z, k.between(-0.4, 0.4), { w: 0.8, h: 0.75, d: 0.75, wall: 0xf6efe0, roof: k.pick([0x4f8fc0, 0xe58a4a, 0x7a62c4]), pitch: 0.95 }), 0.7);
  k.scatter(16, 3, 4.6, () => true, (x, y, z) => k.tree(x, y, z, k.between(0.5, 0.8), GREEN), 0.35);
  k.boat(-3.6, 8.2, 0.9, 1.1, { hull: 0xf0e2c4, sail: 0x8fc8e8 });
  k.lamp(...[sun[0], 3.7, sun[1] + 1.4], 14, 0xffc24a, 7); k.lamp(storm[0], 3.4, storm[1] + 1.6, 9, 0xffe86a, 5); k.lamp(0, 4.4, 1, 12); k.lamp(0, 2.8, 4, 8);
}
MATS.lawn = () => surface(0xffffff, "leaf", { rough: 0.95 });

/* ------------------------------------- Torino Kingdom, Chopper's bird island */
ground("isle-torino", { rock: ".52, .43, .32", top: ".34, .50, .13", sand: ".90, .82, .60" });
const torinoH = plateau(8.8, 5.6, 1.1, 1.1, { rough: 0.5 });
function torino(k) {
  k.land(torinoH, "isle-torino");
  const T = [0, -1.6];
  const LIMBS = [[0.3, 3.9, 6.4], [1.2, 3.0, 5.2], [2.2, 3.4, 6.0], [3.1, 4.0, 7.2], [4.4, 3.0, 8.4], [5.5, 3.4, 8.2]];
  const bark = (p) => { let d = capsule(p, [0, 0.4, 0], [0.2, 8.6, 0], 1.6, 0.75) + 0.12 * Math.sin(Math.atan2(p.z, p.x) * 8 + p.y); for (const [a, r, y] of LIMBS) d = smin(d, capsule(p, [0, y - 2.0, 0], [Math.cos(a) * r, y, Math.sin(a) * r], 0.62, 0.3), 0.5); for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3; d = smin(d, capsule(p, [Math.cos(a) * 0.8, 1.4, Math.sin(a) * 0.8], [Math.cos(a) * 3.0, 0, Math.sin(a) * 3.0], 0.6, 0.2), 0.5); } return d; };
  k.mesh(sculpt(bark, [-4.8, -0.3, -4.8], [4.8, 9.6, 4.8], 0.09), surface(0x9a7048, "bark", { rough: 0.95 }), T[0], 0.9, T[1]); k.keep(...T, 2.9);
  for (const [x, y, z, s] of [[0.2, 10.2, 0, 2.6], [-1.8, 9.7, 0.4, 1.6], [2.0, 9.7, 0.2, 1.7], [0.2, 9.6, 1.6, 1.5]]) k.canopy(T[0] + x, y, T[1] + z, s, s * 0.5, s, GREEN, 1100, 0.42);
  // Nest villages on the limbs
  for (const [a, r, y] of LIMBS) { const [x, z] = [T[0] + Math.cos(a) * r, T[1] + Math.sin(a) * r]; const Y = y + 0.95; k.add("dome:straw2", x, Y + 0.5, z, 2.3, -1.3, 2.3, 0, 0, 0, 0xb58a4a); for (let i = 0; i < 34; i++) { const b = k.r() * 6.28; k.add("cyl:wood", x + Math.cos(b) * 1.08, Y + k.between(0.2, 0.62), z + Math.sin(b) * 1.08, 0.06, 0.95, 0.06, PI / 2 + k.between(-0.35, 0.35), -b, 0, k.pick([0xb58a4a, 0x9a6f38, 0xd0a65e])); } k.house(x, Y + 0.4, z, k.between(-0.3, 0.3), { w: 0.85, h: 0.65, d: 0.75, wall: 0xf0dcb0, roof: k.pick([0xc4532f, 0xd9a03a, 0x7a9a3a]), pitch: 0.9 }); k.lamp(x, Y + 1.1, z + 1.2, 5, 0xffa040, 3.4); }
  // The great birds
  const bird = (x, y, z, ry, s, c, c2) => {
    const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z).scale(V(s, s, s));
    const f = (p) => { let d = blob(p, [0, 0, 0], [0.7, 0.62, 1.25]); d = smin(d, blob(p, [0, 0.55, 1.25], [0.46, 0.46, 0.5]), 0.35); for (const q of [-1, 1]) d = smin(d, blob(p, [q * 1.7, 0.42 + 0.14 * Math.abs(p.x), -0.05], [1.75, 0.12, 0.72]), 0.2); return smin(d, blob(p, [0, 0.05, -1.7], [0.5, 0.1, 0.8]), 0.25); };
    k.mesh(sculpt(f, [-3.6, -0.8, -2.7], [3.6, 1.3, 2], 0.07), surface(c, "cloth", { rough: 0.85 })).applyMatrix4(M); k.M.copy(M); k.add("cone:gloss", 0, 0.48, 1.92, 0.3, 0.75, 0.3, PI / 2, 0, 0, 0xf2a62a); for (const q of [-1, 1]) { k.add("ball:gloss", q * 0.38, 0.72, 1.4, 0.18, undefined, undefined, 0, 0, 0, 0x14100e); for (let i = 0; i < 6; i++) k.add("leaf:leaf", q * (1.5 + i * 0.32), 0.86, -0.3, 0.6, 0.95, 0.2, -1.62, 0, 0, i % 2 ? c2 : c); } for (let i = 0; i < 4; i++) k.add("leaf:leaf", 0, 0.95, 1.1 - i * 0.08, 0.35, 0.55, 0.4, -0.5 - i * 0.25, 0, 0, c2); k.frame(0, 0, 0);
  };
  bird(-5.6, 9.0, 1.4, 0.7, 0.95, 0xd8432c, 0xf2b632); bird(5.8, 11.0, -0.6, -0.8, 0.8, 0x3f8fc0, 0xf6ead2);
  k.scatter(75, 3, 7.9, (x, z, y) => y > 0.8, (x, y, z) => (k.r() < 0.3 ? k.palm(x, y, z, k.between(0.8, 1.2)) : k.tree(x, y, z, k.between(0.7, 1.2), JUNGLE)), 0.45);
  k.boat(2.4, 8.8, 0.6, 1.1, {}); k.pier(-1, 7.4, -0.1, 2, 0.8); k.lamp(0, 3.4, 2.6, 11); k.lamp(-4, 2.4, 4.6, 7); k.lamp(4, 2.4, 4.6, 7);
}
recipe("twig", "float w = abs(sin(p.y * 26. + fbm(p * 5.) * 6.)); tone = mix(.55, 1.15, w); ht = w * .05;");
MATS.straw2 = () => surface(0xffffff, "twig", { rough: 0.95, side: THREE.DoubleSide });

/* ----------------------------------------------- Momoiro Island, Sanji's hell */
ground("isle-momoiro", { rock: ".80, .48, .58", top: ".97, .66, .76", sand: "1., .90, .88" });
const momoiroH = (() => { const base = plateau(8.8, 3.8, 1.0, 1.2, { rough: 0.5 }); return (x, z) => base(x, z) + 1.8 * step(3.6 - Math.hypot(x, z + 2.4), 0, 1.0); })();
const ROSE = [0xff9cc2, 0xff80b0, 0xffbcd6, 0xf26a9e, 0xe05590];
function momoiro(k) {
  k.land(momoiroH, "isle-momoiro");
  const [Z, Y] = [-2.4, 2.9]; const W = 0xfff0f4; const H = 0xf0508c; k.keep(0, Z, 3.6);
  k.add("box:plaster", 0, Y + 1.3, Z, 3.4, 2.7, 2.2, 0, 0, 0, W); k.add("hip:tiles", 0, Y + 2.6, Z, 4.2, 1.0, 2.9, 0, 0, 0, H);
  for (const [x, z, r, h] of [[-1.9, 0.9, 0.6, 3.4], [1.9, 0.9, 0.6, 3.4], [-1.7, -1.0, 0.65, 4.6], [1.7, -1.0, 0.65, 4.6], [0, -0.2, 0.95, 5.4]]) { k.tower(x, Y - 0.1, Z + z, r, h, { wall: W, roof: H, trim: 0xffb0cc, top: 2.2, rows: 3 }); k.add("heart:gloss", x, Y + h + r * 2.75 + 0.1, Z + z, r * 1.0, r * 1.0, r * 0.7, 0, 0, 0, 0xff3a78); }
  k.add("heart:gloss", 0, Y + 2.35, Z + 1.35, 1.7, 1.7, 0.4, 0, 0, 0, 0xff3a78); k.add("arch:gloss", 0, Y - 0.05, Z + 1.12, 0.9, 1.25, 0.14, 0, 0, 0, k.night ? 0xffa8c8 : 0xb03a68); k.steps(0, 2.5, 0, 1.2, 3.1, 1.3, 2.0, 0xffe4ec); k.keep(0, 1.8, 1.0);
  k.scatter(17, 2, 7.4, (x, z, y) => y > 0.9 && z > 0, (x, y, z) => { k.house(x, y - 0.05, z, k.between(-0.4, 0.4), { w: 0.95, h: 0.8, d: 0.85, wall: k.pick([W, 0xffd8e4, 0xffe8d8]), roof: k.pick([H, 0xff8ab4, 0xc850a0]), pitch: 0.8 }); k.add("heart:gloss", x, y + 1.72, z, 0.36, 0.36, 0.3, 0, 0, 0, 0xff3a78); if (k.r() < 0.5) k.lamp(x, y + 0.6, z + 1, 4, 0xff9ab0, 3); }, 0.85);
  k.scatter(60, 2, 8, (x, z, y) => y > 0.8, (x, y, z) => k.tree(x, y, z, k.between(0.8, 1.3), ROSE, 0x9a5a60), 0.5);
  k.scatter(22, 3, 8.2, (x, z, y) => y > 0.5, (x, y, z) => { const s = k.between(0.4, 0.7); k.add("cyl:gloss", x, y + 0.4 * s, z, 0.08, 0.9 * s, 0.08, 0, 0, 0, 0xffffff); k.add("heart:gloss", x, y + 1.1 * s, z, 0.8 * s, 0.8 * s, 0.25, 0, k.between(-0.4, 0.4), 0, k.pick([0xff3a78, 0xff8ab4, 0xffffff])); }, 0.35);
  k.cloud(-4.9, 7.4, -2.6, 1.4, 9, 0xffd8e6); k.cloud(4.8, 8.4, -3, 1.3, 9, 0xffd8e6);
  k.pier(1.2, 7.5, 0.1, 2.2, 0.9); k.boat(-1.8, 9.0, -0.6, 1.4, { hull: 0xd86a94, sail: 0xffffff, stripe: 0xff5a90 });
  k.lamp(0, Y + 1.6, 0.6, 14, 0xff9ac0); k.lamp(0, 8, 0, 10, 0xff8ab8, 6); k.lamp(-3.6, 2.4, 3.6, 9, 0xff9ab0); k.lamp(3.6, 2.4, 3.6, 9, 0xff9ab0);
}

/* ------------------------------------- Kuraigana, Zoro's castle in the gloom */
ground("isle-kuraigana", { rock: ".29, .29, .32", top: ".24, .27, .20", sand: ".46, .45, .45" });
const kuraiganaH = (() => { const base = plateau(8.9, 7.4, 1.2, 1.4, { rough: 0.6 }); return (x, z) => base(x, z) + 2.4 * step(3.6 + 0.4 * Math.sin(Math.atan2(z + 2.4, x) * 5) - Math.hypot(x, z + 2.4), 0, 1.0); })();
function kuraigana(k) {
  k.land(kuraiganaH, "isle-kuraigana");
  const [Z, Y] = [-2.4, 3.8]; const S = 0x77757f; const R = 0x2f3440; k.keep(0, Z, 3.4);
  k.add("box:stone", 0, Y + 1.7, Z, 2.8, 3.6, 2.2, 0, 0, 0, S); k.add("gable:tiles", 0, Y + 3.4, Z, 3.1, 2.1, 2.5, 0, 0, 0, R); k.add("gable:stone", 0, Y + 3.38, Z, 2.7, 1.8, 2.56, 0, 0, 0, S);
  k.add("cyl:gloss", 0, Y + 3.5, Z + 1.27, 0.95, 0.1, 0.95, PI / 2, 0, 0, k.night ? 0xff5a4a : 0x8c2f3a); if (k.night) k.add("cyl:glow", 0, Y + 3.5, Z + 1.31, 0.8, 0.06, 0.8, PI / 2, 0, 0, 0xc8302a);
  for (let i = 0; i < 4; i++) k.window(-0.9 + i * 0.6, Y + 1.9, Z + 1.12, 0.26, 1.0, 0, 0.8); k.add("arch:wood", 0, Y - 0.1, Z + 1.12, 0.9, 1.3, 0.16, 0, 0, 0, 0x241a1a);
  for (const [x, z, r, h, broke] of [[-1.9, 1.0, 0.6, 3.6], [1.9, 1.0, 0.6, 5.2], [-2.0, -1.0, 0.72, 6.6], [2.0, -1.0, 0.7, 4.4, 1]]) { k.tower(x, Y - 0.1, Z + z, r, h, { wall: 0x85838d, trim: 0x55535c, rows: 3, ...(broke ? {} : { roof: R, top: 3.4 }) }); }
  for (const x of [-0.9, 0.9]) k.add("cone:tiles", x, Y + 5.2, Z - 0.9, 0.7, 2.6, 0.7, 0, 0, 0, R);
  // Ruins, crosses and what the wars left standing
  k.scatter(12, 3.6, 7.2, (x, z, y) => y > 1 && z > 0, (x, y, z) => { const h = k.between(0.8, 1.9); k.frame(x, y - 0.1, z, k.between(-0.6, 0.6)); k.add("box:stone", 0, h / 2, 0, 1.2, h, 0.26, 0, 0, 0, 0x6f6d76); k.add("box:stone", 0.42, h + 0.18, 0, 0.36, 0.5, 0.26, 0, 0, 0, 0x6f6d76); k.add("arch:gloss", -0.15, 0.05, 0.03, 0.42, h * 0.6, 0.26, 0, 0, 0, 0x1a1a22); k.frame(0, 0, 0); }, 0.9);
  k.scatter(34, 2, 7.8, (x, z, y) => y > 1 && z > 0.4, (x, y, z) => { const t = k.between(-0.25, 0.25); const h = k.between(0.8, 1.4); k.add("box:stone", x, y + h * 0.42, z, 0.14, h, 0.12, 0, 0, t, 0xb4b2ba); k.add("box:stone", x - t * h * 0.3, y + h * 0.62, z, 0.55, 0.14, 0.12, 0, 0, t, 0xb4b2ba); }, 0.4);
  k.scatter(46, 2.5, 8, (x, z, y) => y > 0.9 && !(z > 3 && Math.abs(x) < 1.4), (x, y, z) => (k.r() < 0.6 ? k.deadTree(x, y, z, k.between(1.2, 2.3), 0x2e2a2e) : k.pine(x, y, z, k.between(0.9, 1.6), 0x24382f)), 0.6);
  // Three swords in the ground
  { const y = kuraiganaH(0, 4.8); for (const [x, t, c] of [[-0.55, 0.22, 0xffffff], [0, 0, 0xc8302a], [0.55, -0.22, 0x2f6a4a]]) { k.add("box:metal", x + t * -0.4, y + 0.75, 4.8, 0.13, 1.6, 0.05, 0, 0, t, 0xe6ecf0); k.add("cyl:metal", x - t * 1.5, y + 1.5, 4.8, 0.4, 0.07, 0.4, 0, 0, t, 0xe0ac3a); k.add("cyl:cloth", x - t * 1.85, y + 1.85, 4.8, 0.12, 0.7, 0.12, 0, 0, t, c); } k.lamp(0, y + 1.4, 6, 8, 0x9fd8a0, 4); }
  for (let i = 0; i < 11; i++) { const a = k.r() * 6.28; k.cloud(Math.cos(a) * 7.8, 0.5, Math.sin(a) * 7.8, 1.1, 5, 0xc4c6d0); }
  k.boat(-3.4, 8.6, -0.7, 1.2, { hull: 0x241f22, sail: 0x3a3640 });
  k.lamp(0, Y + 1.4, 0.6, 11, 0xff7a4a); k.lamp(0, Y + 4, 0.6, 7, 0xff4a3a, 5); k.lamp(-4, 2.6, 4, 8, 0x8fb0ff, 6); k.lamp(4, 2.6, 4, 8, 0x8fb0ff, 6);
}

/* --------------------------------- Karakuri, Franky's island of machinery */
ground("isle-karakuri", { rock: ".45, .46, .50", top: ".90, .94, .98", sand: ".80, .85, .90" });
const karakuriH = (() => { const base = plateau(8.9, 0.8, 1.0, 1.2, { rough: 0.4 }); return (x, z) => base(x, z) + peaks([[-5.0, -3.6, 5.4, 2.8], [5.4, -3.4, 6.2, 2.8], [2.4, -6, 4.4, 2.4]], x, z) * step(base.inland(x, z), 0.2, 1.2); })();
function karakuri(k) {
  k.land(karakuriH, "isle-karakuri");
  const [Z, Y] = [-1.6, 1.3]; const BR = 0xc98a3a; const ST = 0x8c98a4; k.keep(0, Z, 3.6);
  // Vegapunk's boyhood laboratory, all gears
  k.add("cyl:plate2", 0, Y + 1.3, Z, 5.4, 2.7, 5.4, 0, 0, 0, 0xb4a48c); k.add("ring:metal", 0, Y + 2.65, Z, 5.6, 5, 5.6, 0, 0, 0, BR); k.add("cyl:plate2", 0, Y + 3.6, Z, 3.7, 2.0, 3.7, 0, 0, 0, 0xcfc2ac); k.add("dome:metal", 0, Y + 4.6, Z, 3.8, 3.0, 3.8, 0, 0, 0, 0xb8703a);
  k.add("cyl:gloss", 0, Y + 5.3, Z + 1.45, 0.95, 0.2, 0.95, 0.95, 0, 0, k.night ? 0xffd27a : 0x9fe0f0); k.add("hoop:metal", 0, Y + 5.32, Z + 1.48, 1.05, 1.05, 1.6, -0.6, 0, 0, 0xe0ac3a);
  for (const [x, y, z, r, s, ry] of [[-2.2, 2.3, 1.9, 2.3, 0.1, -0.7], [2.3, 1.9, 1.75, 2.6, -0.1, 0.75], [-0.9, 3.7, 1.72, 1.3, 0.3, -0.25], [0.55, 3.35, 1.86, 1.7, 0, 0.2], [-3.2, 0.7, 2.3, 1.7, 0.2, -0.7], [3.6, 0.6, 2.2, 1.5, 0.1, 0.75]]) { k.add("gear:metal", x, Y + y, Z + z, r, r, 0.34, 0, ry, s, k.pick([BR, 0xe0ac3a, ST])); k.add("cyl:metal", x, Y + y, Z + z, 0.4, 0.55, 0.4, PI / 2, 0, 0, 0x4a545e); }
  k.add("arch:metal", 0, Y - 0.05, Z + 2.65, 1.2, 1.5, 0.24, 0, 0, 0, 0x4a545e);
  for (const [x, h] of [[-1.6, 4.0], [1.7, 3.2], [-0.2, 4.6]]) { k.add("cyl:metal", x, Y + 4.4 + h / 2, Z - 1.3, 0.55, h, 0.55, 0, 0, 0, 0x7a6a5a); k.add("cyl:metal", x, Y + 4.4 + h, Z - 1.3, 0.72, 0.2, 0.72, 0, 0, 0, BR); for (let i = 0; i < 8; i++) k.add("puff:soft", x + i * 0.17, Y + 4.8 + h + i * 0.3, Z - 1.3, 0.5 + i * 0.13, undefined, undefined, i, i, 0, 0xf0f4f7); }
  for (const s of [-1, 1]) k.tube([[s * 2.6, Y + 0.8, Z + 0.6], [s * 3.7, Y + 1.0, Z + 1.2], [s * 3.9, Y - 0.1, Z + 2.4]], 0.24, "metal", BR);
  // Clockwork animals
  const beast = (x, z, ry, s, c) => { k.frame(x, karakuriH(x, z), z, ry); k.add("cyl:metal", 0, 0.85 * s, 0, 0.85 * s, 1.5 * s, 0.85 * s, 0, 0, PI / 2, c); for (const u of [-0.45, 0, 0.45]) k.add("ring:metal", u * s, 0.85 * s, 0, 0.88 * s, 1.6 * s, 0.88 * s, 0, 0, PI / 2, BR); k.add("ball:metal", 1.0 * s, 1.2 * s, 0, 0.72 * s, undefined, undefined, 0, 0, 0, c); k.add("box:metal", 1.4 * s, 1.08 * s, 0, 0.42 * s, 0.28 * s, 0.36 * s, 0, 0, 0, ST); for (const q of [-1, 1]) { k.add("ball:glow", 1.2 * s, 1.34 * s, q * 0.24 * s, 0.14 * s, undefined, undefined, 0, 0, 0, 0xffc84a); k.add("cone:metal", 0.9 * s, 1.62 * s, q * 0.22 * s, 0.22 * s, 0.32 * s, 0.14 * s, 0, 0, 0, c); for (const u of [-0.5, 0.5]) { k.add("cyl:metal", u * s, 0.3 * s, q * 0.3 * s, 0.2 * s, 0.7 * s, 0.2 * s, 0, 0, 0, ST); k.add("gear:metal", u * s, 0.7 * s, q * 0.46 * s, 0.5 * s, 0.5 * s, 0.1 * s, 0, 0, u, 0xe0ac3a); } } k.add("hoop:metal", -0.95 * s, 1.5 * s, 0, 0.5 * s, 0.32 * s, 1, 0, 0, 0, 0xe0ac3a); k.add("cyl:metal", -0.95 * s, 1.25 * s, 0, 0.09 * s, 0.35 * s, 0.09 * s, 0, 0, 0, 0xe0ac3a); k.frame(0, 0, 0); k.keep(x, z, 1.2 * s); };
  beast(-3.9, 3.7, -0.35, 1.05, 0xb0502c); beast(3.4, 4.2, 3.5, 1.2, 0x4f7f9c); beast(0.4, 5.4, -0.2, 0.75, 0x5f8f5a);
  k.scatter(9, 3.4, 7, (x, z, y) => y > 0.9 && y < 2, (x, y, z) => { k.house(x, y - 0.05, z, k.between(-0.4, 0.4), { w: 0.95, h: 0.75, d: 0.85, wall: 0xa87848, roof: 0xeaf2f8, pitch: 0.8 }); k.lamp(x, y + 0.6, z + 1, 4, 0xff9a3c, 3); }, 0.85);
  k.scatter(55, 3, 8, (x, z, y) => y > 0.9 && y < 2.4, (x, y, z) => k.pine(x, y, z, k.between(0.7, 1.3), 0x2f5f52, true), 0.45);
  k.pier(-1.4, 7.5, -0.1, 2.1, 0.9); k.boat(2.0, 8.9, 0.6, 1.2, { hull: 0x4a545e, sail: 0xe0c080 });
  k.lamp(0, 3, 2.8, 13); k.lamp(0, 7.4, 1.4, 10, 0xffc870, 5); k.lamp(-3, 3, 2, 8); k.lamp(3, 3, 2, 8);
}
recipe("plate2", "vec2 g = abs(fract(vec2(atan(p.z, p.x) * 2.55, p.y * 1.1)) - .5); float s = smoothstep(.465, .49, max(g.x, g.y)); float rivet = smoothstep(.07, .05, length(g - vec2(.42))); tone = mix(.7, 1.1, fbm(p * 1.8)) * mix(1., .55, s) * mix(1., 1.35, rivet); ht = -s * .03 + rivet * .03;");
MATS.plate2 = () => surface(0xffffff, "plate2", { rough: 0.5, metal: 0.3, envMapIntensity: 1.5 });

/* ------------------------------ Tequila Wolf, the bridge where Robin landed */
const PIERS = [-7.6, -3.8, 0, 3.8, 7.6];
const tequilaH = shallows((x, z) => Math.min(...PIERS.map((p) => Math.hypot(Math.max(0, Math.abs(x - p) - 0.6), Math.max(0, Math.abs(z) - 1.6)) - 0.75)) + 2 * Math.max(0, -0.4 - z));
function tequila(k) {
  k.land(tequilaH, SEA).castShadow = false;
  const S = 0xb7b2ac; const Y = 6.2; const half = 1.8;
  // Masonry with arches cut clean through
  const body = new THREE.Shape(); body.moveTo(-10.2, -0.8); body.lineTo(-10.2, Y); body.lineTo(8.2, Y); body.lineTo(8.6, Y - 1.4); body.lineTo(8.3, Y - 2.6); body.lineTo(8.6, -0.8); body.closePath();
  for (let i = 0; i < 4; i++) { const c = (PIERS[i] + PIERS[i + 1]) / 2; const h = new THREE.Path(); h.moveTo(c - 1.25, -0.7); h.lineTo(c + 1.25, -0.7); h.lineTo(c + 1.25, 3.4); h.absarc(c, 3.4, 1.25, 0, PI, false); h.closePath(); body.holes.push(h); }
  k.solid(new THREE.ExtrudeGeometry(body, { depth: half * 2, bevelEnabled: false, curveSegments: 28 }).translate(0, 0, -half), "masonry", S);
  for (const p of PIERS) if (p < 8) { k.add("box:masonry", p, 1.2, half + 0.25, 1.1, 4.4, 0.8, 0, 0, 0, 0xa8a39d); k.add("pyramid:masonry", p, 3.8, half + 0.25, 1.1, 0.9, 0.8, 0, 0, 0, 0xc4bfb8); k.add("box:masonry", p, 5.0, half + 0.1, 0.8, 2.6, 0.3, 0, 0, 0, 0xc4bfb8); }
  for (let i = 0; i < 4; i++) { const c = (PIERS[i] + PIERS[i + 1]) / 2; for (let j = 0; j <= 12; j++) { const a = (j / 12) * PI; k.add("box:stone", c + Math.cos(a) * 1.42, 3.4 + Math.sin(a) * 1.42, half + 0.03, 0.3, 0.36, 0.2, 0, 0, a, 0xd2cdc6); } }
  k.add("box:masonry", -9.5, 3.0, 0, 1.7, 7.8, half * 2 + 0.9, 0, 0, 0, 0xa8a39d); k.add("box:stone", -9.5, 6.95, 0, 1.95, 0.3, half * 2 + 1.15, 0, 0, 0, 0xd2cdc6); k.add("box:soft", -9.5, 7.14, 0, 1.9, 0.14, half * 2 + 1.1, 0, 0, 0, 0xffffff);
  for (const s of [-1, 1]) { k.add("box:stone", -1.1, Y + 0.3, s * (half - 0.05), 18.2, 0.6, 0.3, 0, 0, 0, 0xc8c3bc); k.add("box:soft", -1.1, Y + 0.64, s * (half - 0.05), 18.2, 0.16, 0.4, 0, 0, 0, 0xffffff); }
  k.add("box:soft", -1.1, Y + 0.05, 0, 18.1, 0.16, 3.3, 0, 0, 0, 0xf4f8fc);
  // Guard towers and the camp along the deck
  for (const [x, h] of [[-9.5, 3.4], [0.0, 3.0]]) { k.tower(x, Y, -0.5, 0.8, h, { wall: 0xa9a49e, roof: 0x4a5866, trim: 0x7a7670, top: 1.9 }); k.add("cone:soft", x, Y + h + 1.3, -0.5, 1.2, 0.9, 1.2, 0, 0, 0, 0xffffff); k.lamp(x, Y + 2, 1.2, 9); }
  for (const [x, z] of [[-6.6, -0.6], [-5.2, 0.4], [-3.6, -0.5], [-2.2, 0.5], [2.4, -0.5], [3.9, 0.4]]) { k.house(x, Y + 0.05, z, k.between(-0.2, 0.2), { w: 1.1, h: 0.8, d: 0.9, wall: k.pick([0x9a7048, 0x8a6a50, 0xb08a60]), roof: 0xe8f0f6, pitch: 0.75 }); k.lamp(x, Y + 0.7, z + 1.1, 6, 0xff9a3c, 3.5); }
  // Still building, after seven hundred years
  const crane = (x, z, r) => { k.frame(x, Y, z, r); k.add("box:wood", 0, 1.7, 0, 0.24, 3.4, 0.24, 0, 0, 0, 0x7a5230); k.add("box:wood", 1.2, 3.2, 0, 3.4, 0.2, 0.2, 0, 0, 0.12, 0x8f6238); k.add("box:wood", 0.7, 2.5, 0, 1.7, 0.13, 0.13, 0, 0, 0.85, 0x6b4526); k.add("cyl:metal", 2.7, 2.2, 0, 0.04, 2.4, 0.04, 0, 0, 0, 0x33333a); k.add("box:stone", 2.7, 0.85, 0, 0.85, 0.6, 0.7, 0, 0.3, 0, 0xd2cdc6); k.frame(0, 0, 0); };
  crane(6.4, -0.9, 0.1); for (let i = 0; i < 10; i++) k.add("box:stone", 5.2 + (i % 4) * 0.62, Y + 0.3 + Math.floor(i / 4) * 0.42, 0.95 - (i % 3) * 0.1, 0.56, 0.4, 0.5, 0, k.between(-0.1, 0.1), 0, 0xc4bfb8);
  for (let q = 0; q < 4; q++) { for (const z of [-1.5, 1.5]) k.add("cyl:wood", 9.5, 1.6 + q * 1.6, z, 0.13, 1.7, 0.13, 0, 0, 0, 0x8f6238); k.add("box:wood", 9.2, 2.3 + q * 1.35, 0, 1.0, 0.1, 3.4, 0, 0, 0, 0xa8794a); k.add("box:wood", 9.5, 1.6 + q * 1.5, 0, 0.1, 0.1, 4.2, 0.45 * (q % 2 ? 1 : -1), 0, 0, 0x6b4526); }
  for (let i = 0; i < 150; i++) k.add("ball:soft", k.between(-10, 10), k.between(0.8, 11.5), k.between(-1, 4), k.between(0.06, 0.13), undefined, undefined, 0, 0, 0, 0xffffff);
  for (const p of PIERS) if (p < 8) k.spray(p, 0.05, half + 0.6, 0.9, 16, 0.24);
  k.boat(-5.6, 5.0, 1.3, 1.3, { hull: 0x3a3430, sail: 0xe6e0d4 }); k.boat(4.6, 5.4, 1.8, 1.1, {});
  for (let i = 0; i < 9; i++) k.add("rock:ice2", k.between(-9, 9), 0.03, k.between(3.4, 7), k.between(0.5, 1.2), 0.24, 0.7, 0, i, 0, 0xe6f6ff);
  k.lamp(-1.9, 2.4, 3.6, 10, 0xffa050, 6); k.lamp(5.7, 2.4, 3.6, 10, 0x9fd0ff, 6); k.lamp(-5.7, 2.4, 3.6, 10, 0x9fd0ff, 6);
}
recipe("masonry", "vec2 u = vec2(abs(vN.x) > abs(vN.z) ? wp.z : wp.x, wp.y); float row = floor(u.y * 1.9); vec2 g = vec2(fract(u.x * 1.05 + mod(row, 2.) * .5), fract(u.y * 1.9)); float e = max(smoothstep(.06, .02, min(g.x, 1. - g.x)), smoothstep(.1, .04, min(g.y, 1. - g.y))); float n = fbm(wp * 2.); tone = mix(.68, 1.12, n) * mix(1., .55, e) * mix(.55, 1., smoothstep(-.2, 1.4, wp.y)); ht = -e * .05 + n * .03; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .97, 1.), smoothstep(.6, .8, vN.y));");
MATS.masonry = () => surface(0xffffff, "masonry", { rough: 0.95 });
MATS.ice2 = () => surface(0xffffff, "metal", { rough: 0.12, envMapIntensity: 2.4 });

/* ---------------------- Greenstone in the Boin Archipelago: Usopp's stomach */
ground("isle-boin", { rock: ".40, .30, .32", top: ".36, .54, .16", sand: ".80, .74, .50" });
const boinH = plateau(8.8, 9.2, 1.2, 1.0, { rough: 0.7 });
recipe("petal", "float n = fbm(p * 1.3); float spots = smoothstep(.6, .66, vn(p * 2.6)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .93, .72), spots * .8); tone = mix(.75, 1.12, n); ht = n * .05;");
MATS.petal = () => surface(0xffffff, "petal", { rough: 0.6, side: THREE.DoubleSide });
function boin(k) {
  k.land(boinH, "isle-boin");
  // The island's own mouth: a flower that shuts when it is hungry
  const [Z, Y] = [-1.8, 1.0]; k.keep(0, Z, 4.4);
  k.lathe([[2.5, -0.6], [2.2, 0.4], [1.5, 1.6], [1.4, 2.6], [2.0, 3.4], [2.5, 3.7], [2.3, 3.8], [1.4, 3.2], [0, 2.9]], "petal", 0x8fb84a, 0, Y, Z);
  for (const [n, L, tilt, c, off] of [[8, 5.4, 0.95, 0xe0486a, 0], [8, 4.2, 0.5, 0xf07a8c, 0.39]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + off; const g = new THREE.PlaneGeometry(1, 1, 16, 26); const p = g.attributes.position;
    for (let q = 0; q < p.count; q++) { const u = p.getX(q) * 2; const t = p.getY(q) + 0.5; const w = Math.sin(PI * Math.min(1, t * 0.86 + 0.12)) ** 0.7 * 1.35; const lift = tilt - t * t * 1.05; let rr = 1.7 + t * L * 0.78; const yy = 3.3 + t * L * Math.max(0.12, lift) * 0.9 + 0.32 * u * u * w; rr -= 0.1 * u * u; p.setXYZ(q, rr, yy, u * w * (0.7 + 0.3 * t)); }
    g.computeVertexNormals(); g.rotateY(-a); k.solid(g, "petal", c).position.set(0, Y, Z);
  }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; k.add("cone:gloss", Math.cos(a) * 1.95, Y + 4.0, Z + Math.sin(a) * 1.95, 0.28, 1.1, 0.28, Math.sin(a) * -0.35, 0, Math.cos(a) * 0.35, 0xfff8e4); }
  k.add("cyl:canal", 0, Y + 3.3, Z, 2.9, 0.1, 2.9); for (let i = 0; i < 9; i++) { const a = i * 0.7; k.tube([[Math.cos(a) * 0.5, Y + 3.2, Z + Math.sin(a) * 0.5], [Math.cos(a) * 0.7, Y + 5, Z + Math.sin(a) * 0.7], [Math.cos(a) * 1.3, Y + 6.3 + (i % 3) * 0.4, Z + Math.sin(a) * 1.3]], 0.07, "gloss", 0xf4d06a); k.add("ball:gloss", Math.cos(a) * 1.3, Y + 6.35 + (i % 3) * 0.4, Z + Math.sin(a) * 1.3, 0.42, undefined, undefined, 0, 0, 0, 0xff9a2e); }
  // Pitcher plants, fly traps and fat fruit
  k.scatter(9, 4, 7.4, (x, z, y) => y > 0.8, (x, y, z) => { const s = k.between(0.8, 1.35); const c = k.pick([0x9ac04a, 0xc9d86a, 0xd8806a]); k.lathe([[0.12, 0], [0.42, 0.35], [0.55, 0.9], [0.36, 1.6], [0.52, 2.0], [0.46, 2.02], [0.3, 1.6]].map(([a, b]) => [a * s, b * s]), "petal", c, x, y - 0.05, z, 32); k.add("ball:petal", x, y + 2.3 * s, z - 0.35 * s, 1.0 * s, 0.14 * s, 0.9 * s, 0.6, 0, 0, 0xd0405a); }, 1.0);
  k.scatter(8, 4, 7.6, (x, z, y) => y > 0.8 && z > 0, (x, y, z) => { const s = k.between(0.8, 1.2); const ry = k.between(-0.6, 0.6); k.tube([[x, y - 0.1, z], [x + 0.15 * s, y + 0.8 * s, z - 0.1], [x, y + 1.5 * s, z + 0.1]], 0.1 * s, "wood", 0x5f9a3a); k.frame(x, y + 1.6 * s, z + 0.1, ry); for (const q of [-1, 1]) { k.add("dome:petal", 0, q * 0.06 * s, 0, 1.1 * s, 0.62 * s * q, 0.9 * s, q * -0.32, 0, 0, 0x6fae3a); for (let i = 0; i < 7; i++) k.add("cone:gloss", (i - 3) * 0.14 * s, q * 0.16 * s, (0.44 - Math.abs(i - 3) * 0.05) * s, 0.09 * s, 0.26 * s, 0.09 * s, q > 0 ? PI : 0, 0, 0, 0xfff8e4); } k.add("ball:petal", 0, 0, 0, 0.8 * s, 0.24 * s, 0.66 * s, 0, 0, 0, 0xd0405a); k.frame(0, 0, 0); }, 0.95);
  k.scatter(20, 3, 8, (x, z, y) => y > 0.5, (x, y, z) => { const s = k.between(0.5, 1.0); k.add("cyl:plaster", x, y + 0.4 * s, z, 0.32 * s, 0.9 * s, 0.32 * s, 0, 0, 0, 0xf6ecd6); k.add("dome:petal", x, y + 0.8 * s, z, 1.1 * s, 0.85 * s, 1.1 * s, 0, 0, 0, k.pick([0xe0486a, 0xe58a2a, 0x7a5ab0])); }, 0.5);
  k.scatter(75, 3.5, 8, (x, z, y) => y > 0.8, (x, y, z) => (k.r() < 0.3 ? k.palm(x, y, z, k.between(0.8, 1.2)) : k.tree(x, y, z, k.between(0.7, 1.15), JUNGLE)), 0.45);
  k.boat(2.2, 8.8, 0.6, 1.0, {});
  k.lamp(0, Y + 5, Z + 2.6, 15, 0xffa05a, 7); k.lamp(-4, 2.8, 4, 9, 0xb8ff7a, 6); k.lamp(4, 2.8, 4, 9, 0xff8ab0, 6);
}

/* ------------------------- Namakura, where Brook was summoned as a demon king */
ground("isle-namakura", { rock: ".56, .42, .31", top: ".66, .52, .32", sand: ".88, .76, .52" });
const namakuraH = (() => { const base = plateau(8.8, 4.0, 1.2, 1.1, { rough: 0.6 }); return (x, z) => base(x, z) + peaks([[-5.2, -3.2, 5.6, 2.4], [5.2, -3.6, 6.4, 2.6], [0.4, -6.0, 5.0, 2.6]], x, z, 0.9) * step(base.inland(x, z), 0.2, 1.2); })();
function namakura(k) {
  k.land(namakuraH, "isle-namakura");
  const [Z, Y] = [-1.4, 1.2];
  // Summoning ring and altar
  k.keep(0, Z, 3.7); k.add("cyl:stone", 0, Y + 0.12, Z, 6.6, 0.5, 6.6, 0, 0, 0, 0xb8a284); k.add("cyl:stone", 0, Y + 0.5, Z, 4.6, 0.4, 4.6, 0, 0, 0, 0xcbb696);
  const C = k.night ? "glow" : "gloss"; const V1 = k.night ? 0xb05aff : 0x7a3a9c; k.add(`rim:${C}`, 0, Y + 0.72, Z, 4.1, 3, 4.1, 0, 0, 0, V1); k.add(`rim:${C}`, 0, Y + 0.72, Z, 2.7, 3, 2.7, 0, 0, 0, V1); for (let i = 0; i < 5; i++) { const [a, b] = [(i * 4 * PI) / 5 + PI / 2, ((i + 1) * 4 * PI) / 5 + PI / 2]; const [x1, z1, x2, z2] = [Math.cos(a) * 1.95, Math.sin(a) * 1.95, Math.cos(b) * 1.95, Math.sin(b) * 1.95]; k.add(`box:${C}`, (x1 + x2) / 2, Y + 0.72, Z + (z1 + z2) / 2, Math.hypot(x2 - x1, z2 - z1), 0.05, 0.09, 0, -Math.atan2(z2 - z1, x2 - x1), 0, V1); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + PI / 2 + 0.35; const [x, z] = [Math.cos(a) * 3.0, Z + Math.sin(a) * 3.0]; const h = z > 0.4 ? 1.5 : 2.7; k.add("box:stone", x, Y + h / 2, z, 0.72, h, 0.5, 0, PI / 2 - a, k.between(-0.05, 0.05), 0xa8927a); if (i % 3 === 0 && z < 0) k.add("box:stone", x, Y + h + 0.16, z, 1.7, 0.34, 0.62, 0, PI / 2 - a, 0, 0xb8a284); }
  // The Soul King has arrived: skull idol, afro, top hat and guitar
  const y = Y + 0.7; const skull = (p) => { let d = blob(p, [0, 0.35, 0], [1.05, 0.98, 1.0]); d = smin(d, blob(p, [0, -0.5, 0.25], [0.68, 0.52, 0.62]), 0.25); for (const s of [-1, 1]) d = Math.max(d, -blob(p, [s * 0.4, 0.22, 0.95], [0.29, 0.33, 0.4])); return Math.max(d, -blob(p, [0, -0.16, 0.98], [0.13, 0.17, 0.3])); };
  k.add("taper:stone", 0, y + 0.8, Z, 1.6, 1.7, 1.4, 0, 0, 0, 0x8c7860); k.mesh(sculpt(skull, [-1.3, -1.2, -1.2], [1.3, 1.5, 1.2], 0.045), surface(0xf6eedc, "stone", { rough: 0.7 }), 0, y + 2.6, Z + 0.1).scale.setScalar(1.4); for (const s of [-1, 1]) k.add("ball:soft", s * 0.56, y + 2.92, Z + 1.22, 0.62, 0.7, 0.4, 0, 0, 0, 0x120e14); k.add("ball:soft", 0, y + 2.38, Z + 1.46, 0.24, 0.32, 0.2, 0, 0, 0, 0x120e14);
  for (let i = 0; i < 7; i++) k.add("box:gloss", (i - 3) * 0.2, y + 1.78, Z + 1.32 - Math.abs(i - 3) * 0.07, 0.16, 0.32, 0.1, 0, 0, 0, 0xffffff); if (k.night) for (const s of [-1, 1]) k.add("ball:glow", s * 0.56, y + 2.92, Z + 1.42, 0.26, undefined, undefined, 0, 0, 0, 0xb05aff);
  k.add("puff:soft", 0, y + 4.4, Z - 0.45, 3.9, 2.9, 3.0, 0, 0, 0, 0x17141a); k.canopy(0, y + 4.5, Z - 0.45, 2.05, 1.5, 1.6, [0x1c181f, 0x26212b, 0x121014], 900, 0.26); k.add("cyl:cloth", 0, y + 5.9, Z - 0.3, 2.0, 0.1, 2.0, 0, 0, 0.1, 0x17171d); k.add("cyl:cloth", -0.1, y + 6.65, Z - 0.3, 1.15, 1.5, 1.15, 0, 0, 0.1, 0x17171d); k.add("cyl:cloth", -0.03, y + 6.15, Z - 0.3, 1.2, 0.3, 1.2, 0, 0, 0.1, 0x7a3a9c);
  k.frame(1.75, y + 1.35, Z + 0.95, -0.3); k.add("cyl:wood", 0, -0.2, 0, 1.0, 0.24, 1.0, PI / 2, 0, 0, 0xc8302a); k.add("cyl:wood", 0, 0.42, 0, 0.74, 0.24, 0.74, PI / 2, 0, 0, 0xc8302a); k.add("cyl:gloss", 0, 0.05, 0.13, 0.3, 0.04, 0.3, PI / 2, 0, 0, 0x14100e); k.add("box:wood", 0, 1.35, 0.06, 0.16, 1.9, 0.1, 0, 0, 0, 0x5a3a24); k.add("box:wood", 0, 2.35, 0.06, 0.28, 0.4, 0.1, 0, 0, 0, 0x2a1a14); k.frame(0, 0, 0);
  // Poor huts, torches and bones
  k.scatter(17, 4, 7.4, (x, z, yy) => yy > 0.8 && yy < 2.2 && z > -2, (x, yy, z) => { const s = k.between(0.8, 1.1); k.add("cyl:wood", x, yy + 0.36 * s, z, 1.05 * s, 0.85 * s, 1.05 * s, 0, 0, 0, k.pick([0xa87a4a, 0x94683c])); k.add("cone:thatch", x, yy + 1.15 * s, z, 1.75 * s, 1.05 * s, 1.75 * s, 0, 0, 0, k.pick([0xd0a65e, 0xc0944a])); k.add(k.night ? "arch:glow" : "arch:gloss", x, yy, z + 0.5 * s, 0.36 * s, 0.56 * s, 0.1, 0, 0, 0, k.night ? 0xff9a35 : 0x3a2418); if (k.r() < 0.6) k.lamp(x, yy + 0.6, z + 1.1, 4, 0xff9a3c, 3); }, 0.85);
  for (const [x, z] of [[-1.7, 2.5], [1.7, 2.5], [-3.7, 0.8], [3.7, 0.8]]) { const yy = namakuraH(x, z); k.add("cyl:wood", x, yy + 0.7, z, 0.13, 1.5, 0.13, 0, 0, 0, 0x5d3f26); k.add("cone:flame", x, yy + 1.75, z, 0.36, 0.8, 0.36, 0, 0, 0, 0xff8a2a); k.lamp(x, yy + 1.9, z + 0.4, 7, 0xff8a2a, 4); }
  k.scatter(24, 4, 8, (x, z, yy) => yy > 0.6 && yy < 3, (x, yy, z) => k.deadTree(x, yy, z, k.between(0.8, 1.4), 0x7a5a3c), 0.7);
  k.scatter(16, 4, 8.1, (x, z, yy) => yy > 0.5, (x, yy, z) => k.palm(x, yy, z, k.between(0.7, 1.05)), 0.6);
  k.boat(-2.6, 8.7, -0.6, 1.0, { hull: 0x7a5230, sail: 0xd9c08a }); k.boat(3.6, 8.5, 0.7, 0.9, { sail: 0x7a3a9c });
  k.lamp(0, y + 2.4, Z + 3, 14, 0xb98aff, 7);
}
MATS.thatch = () => surface(0xffffff, "twig", { rough: 0.98 });

export const TRAINING = {
  weatheria: [weatheria, 10, weatheriaH], torino: [torino, 22, torinoH], momoiro: [momoiro, 30, momoiroH], kuraigana: [kuraigana, 36, kuraiganaH],
  karakuri: [karakuri, 43, karakuriH], tequila: [tequila, 2, tequilaH], boin: [boin, 28, boinH], namakura: [namakura, 39, namakuraH],
};
