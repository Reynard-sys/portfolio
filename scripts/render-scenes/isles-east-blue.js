// East Blue: from Foosha Village to Loguetown.
import * as THREE from "three";
import { recipe, surface } from "./kit.js";
import { MATS, PI, SEA, V, beach, blob, capsule, fbm, ground, mix, peaks, plateau, sculpt, shallows, smin, step } from "./isle-kit.js";

const GREEN = [0x74a83a, 0x5c9330, 0x8dbb49, 0x47792a, 0x34621f];
const CREAM = [0xf6ead2, 0xf2dcc0, 0xfaf4e6, 0xeccfb4];
const TILE = [0xd0643a, 0xc4532f, 0xdb7d48, 0xb9482c];
/** Houses on free ground, turned roughly to the viewer. */
const homes = (k, n, r0, r1, ok, { wall = CREAM, roof = TILE, size = [0.85, 1.15], gap = 0.8, tall = 0.35 } = {}) =>
  k.scatter(n, r0, r1, ok, (x, y, z) => {
    const two = k.r() < tall;
    k.house(x, y - 0.05, z, k.between(-0.5, 0.5) + x * 0.06, { w: k.between(...size), h: two ? 1.35 : 0.8, d: 0.85, wall: k.pick(wall), roof: k.pick(roof), floors: two ? 2 : 1 });
    if (k.r() < 0.45) k.lamp(x, y + 0.6, z + 1, 4, 0xff9a3c, 3);
  }, gap);

/* ------------------------------------------------ Dawn Island, Foosha Village */
ground("isle-dawn", { rock: ".50, .43, .34", top: ".36, .54, .14", sand: ".86, .77, .56" });
const dawnH = (() => {
  const base = plateau(8.8, 3.3, 1.1, 1.1);
  return (x, z) => base(x, z) + peaks([[-3.2, -3.6, 7.2, 4.6], [1.2, -5.0, 5.0, 3.6], [-6.0, -1.0, 3.0, 2.6]], x, z, 1.3) * step(base.inland(x, z), 0.2, 1.6) + 1.7 * Math.exp(-((x - 4.6) ** 2 + (z + 0.6) ** 2) / 5);
})();
function dawn(k) {
  k.land(dawnH, "isle-dawn");
  for (const [x, z, s, r] of [[4.7, -0.7, 1.55, -0.25], [1.7, 0.4, 1.15, 0.1], [6.7, 1.6, 1.05, -0.35]]) { k.windmill(x, dawnH(x, z) - 0.1, z, s, r); k.keep(x, z, s * 1.1); k.lamp(x, dawnH(x, z) + 1, z + 1.6, 6); }
  // Makino's bar on the square
  k.house(-1.9, dawnH(-1.9, 3.4) - 0.05, 3.4, 0.15, { w: 2.0, h: 1.5, d: 1.3, wall: 0xf6e6c4, roof: 0xa9402c, floors: 2 });
  k.keep(-1.9, 3.4, 1.7);
  k.add("box:wood", -1.8, dawnH(-1.8, 4.4) + 1.15, 4.12, 1.2, 0.34, 0.08, 0, 0.15, 0, 0x7a4a28);
  homes(k, 13, 2, 7.2, (x, z, y) => z > 1.2 && y > 0.9 && y < 2.2);
  k.scatter(60, 1, 7.6, (x, z, y) => y > 1 && (y > 2.3 || z < 0.5) && y < 6.8, (x, y, z) => k.tree(x, y, z, k.between(0.6, 1.05), GREEN), 0.35);
  k.scatter(9, 5.5, 8.2, (x, z, y) => y < 1.4, (x, y, z) => k.palm(x, y, z, k.between(0.7, 1)), 0.6);
  k.pier(0.6, 7.4, 0.05, 2.6, 0.9);
  k.boat(2.7, 9.0, 0.5, 1.2, {}); k.boat(-3.6, 8.9, -0.8, 1.0, { hull: 0x9b3d2a }); k.boat(-6.4, 7.3, -0.9, 0.8, { hull: 0x31556b });
  k.lamp(-1.9, 2.4, 5.2, 9);
}

/* ---------------------------------------------------------------- Shells Town */
ground("isle-shells", { rock: ".56, .50, .42", top: ".62, .57, .44", sand: ".88, .80, .60" });
const shellsH = (() => { const base = plateau(8.7, 5.1, 0.9, 1.2, { rough: 0.15 }); return (x, z) => base(x, z) + 1.6 * step(4.3 - Math.hypot(x, z + 2), 0, 0.5); })();
function shells(k) {
  k.land(shellsH, "isle-shells");
  const [cz, Y, W, B] = [-2, 2.75, 0xf4f6f7, 0x2f6fae];
  // The Marine base: white drums banded in blue, Morgan's tower on top
  [[3.5, 2.3], [2.6, 2.6], [1.75, 2.9]].reduce((y, [r, h], t) => {
    k.add("cyl:plaster", 0, y + h / 2, cz, r * 2, h, r * 2, 0, 0, 0, W);
    k.add("cyl:gloss", 0, y + h * 0.82, cz, r * 2.03, h * 0.17, r * 2.03, 0, 0, 0, B);
    k.add("cyl:stone", 0, y + h, cz, r * 2.14, 0.16, r * 2.14, 0, 0, 0, 0xd5dbe0);
    const n = 9 - t * 2;
    for (let i = 0; i < n; i++) { const a = PI * (0.08 + (0.84 * i) / (n - 1)); k.window(Math.cos(a) * r, y + h * 0.42, cz + Math.sin(a) * r, 0.3, 0.55, PI / 2 - a); }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; k.add("box:plaster", Math.cos(a) * r, y + h + 0.2, cz + Math.sin(a) * r, r * 0.22, 0.28, 0.18, 0, PI / 2 - a, 0, W); }
    return y + h;
  }, Y);
  k.add("dome:gloss", 0, Y + 7.8, cz, 3.2, 2.6, 3.2, 0, 0, 0, B);
  k.add("ball:metal", 0, Y + 9.2, cz, 0.35, undefined, undefined, 0, 0, 0, 0xe0b04a);
  k.flag(0, Y + 9.1, cz, 1.9, W, 1.5);
  k.add("arch:gloss", 0, Y - 0.1, cz + 3.35, 1.3, 1.5, 0.5, 0, 0, 0, 0x27435c);
  // Gull over the gate
  for (const s of [-1, 1]) k.tube([[0, Y + 3.7, cz + 2.75], [s * 0.45, Y + 4.05, cz + 2.72], [s * 1.0, Y + 3.85, cz + 2.55]], 0.09, "gloss", B, false, 0.3);
  k.rampart([-4.6, 1.9], [-1.0, 3.0], 1.2, 1.1, 0xe9e6dc); k.rampart([4.6, 1.9], [1.0, 3.0], 1.2, 1.1, 0xe9e6dc);
  k.rampart([-4.6, 1.9], [-5.4, -2.2], 1.2, 1.1, 0xe9e6dc); k.rampart([4.6, 1.9], [5.4, -2.2], 1.2, 1.1, 0xe9e6dc);
  k.steps(0, 3.0, 0, 1.2, 2.75, 1.5, 1.6);
  k.keep(0, -1.6, 5.4);
  homes(k, 24, 4, 7.6, (x, z, y) => y > 1 && Math.abs(x) > 0.7, { roof: [0x4d7ea8, 0xc4532f, 0xd98a4a, 0x3d6484] });
  k.scatter(20, 4, 8, (x, z, y) => y > 0.6, (x, y, z) => k.palm(x, y, z, k.between(0.7, 1)), 0.4);
  k.pier(0, 7.3, 0, 2.6, 1);
  k.boat(2.6, 8.8, 0.5, 1.7, { hull: 0xe8edf0, sail: 0xffffff, stripe: B }); k.boat(-4.4, 8.4, -0.6, 1, {});
  k.lamp(0, 3.6, 3.6, 12); k.lamp(-3, 4.5, 2.2, 9); k.lamp(3, 4.5, 2.2, 9); k.lamp(0, 9.4, 1.4, 9);
}

/* ---------------------------------------------------------------- Orange Town */
ground("isle-orange", { rock: ".58, .47, .36", top: ".74, .62, .44", sand: ".90, .80, .58" });
const orangeH = plateau(8.8, 1.9, 0.9, 1.0, { rough: 0.12 });
recipe("bigtop", "float a = atan(p.z, p.x) / 6.28318 * 20.; float s = smoothstep(.45, .55, abs(fract(a) - .5) * 2.); diffuseColor.rgb = mix(vec3(.82, .05, .05), vec3(1., .95, .86), s); tone = mix(.8, 1.1, fbm(p * 1.4)); ht = fbm(vec3(a * 2., p.y, 1.)) * .05;");
MATS.bigtop = () => surface(0xffffff, "bigtop", { rough: 0.85, side: THREE.DoubleSide });
function orange(k) {
  k.land(orangeH, "isle-orange");
  // Buggy's big top
  const [X, Z, Y] = [-0.4, -2.2, 1.0];
  k.lathe([[3.7, 0], [3.6, 1.5], [3.95, 1.75], [2.4, 3.3], [1.15, 4.9], [0.35, 6.6], [0, 6.9]], "bigtop", 0xffffff, X, Y, Z, 120);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2; k.add("ball:gloss", X + Math.cos(a) * 3.95, Y + 1.7, Z + Math.sin(a) * 3.95, 0.24, undefined, undefined, 0, 0, 0, i % 2 ? 0xf2b632 : 0x2d7fc0); }
  k.add("arch:gloss", X, Y - 0.05, Z + 3.55, 1.5, 1.6, 0.3, 0, 0, 0, k.night ? 0xffa23a : 0x5a1a1a);
  k.flag(X, Y + 6.7, Z, 1.7, 0x1d1d24, 1.3);
  for (const [x, z] of [[-5.2, -0.6], [4.4, -0.8]]) { k.flag(x, Y, z, 3.2, 0xd8332a, 1); }
  // Red nose balloon over the entrance
  k.add("ball:gloss", X, Y + 2.7, Z + 3.7, 1.0, undefined, undefined, 0, 0, 0, 0xe22a22);
  k.keep(X, Z, 4.5);
  // The street Buggy's cannon blew open
  const ruin = (x, z) => Math.abs(x - 2.4 - z * 0.25) < 0.85 && z > 1.2;
  homes(k, 26, 3, 7.7, (x, z, y) => y > 0.8 && !ruin(x, z), { roof: [0xef8b2c, 0xe5772a, 0xf2a03c, 0xd9622b], tall: 0.6 });
  for (let i = 0; i < 60; i++) { const z = k.between(1.4, 7); const x = 2.4 + z * 0.25 + k.between(-0.8, 0.8); if (orangeH(x, z) > 0.7) k.add(i % 3 ? "rock:stone" : "box:wood", x, orangeH(x, z) + 0.08, z, k.between(0.12, 0.4), k.between(0.1, 0.24), k.between(0.12, 0.3), k.r(), k.r() * 6, k.r(), k.pick([0xd9c6a4, 0xb99b74, 0x8a5c34, 0xe5772a])); }
  k.frame(2.1, 1.15, 1.5, 0.25);
  k.add("cyl:metal", 0, 0.55, 0.2, 0.62, 1.7, 0.62, 1.25, 0, 0, 0xd8332a); k.add("hoop:metal", 0, 0.82, 1.0, 0.75, 0.75, 1.6, -0.32, 0, 0, 0xf2b632);
  for (const s of [-1, 1]) { k.add("cyl:wood", s * 0.45, 0.35, 0, 0.75, 0.14, 0.75, 0, 0, PI / 2, 0x6b4526); }
  k.frame(0, 0, 0);
  k.scatter(12, 5, 8.2, () => true, (x, y, z) => k.palm(x, y, z, k.between(0.7, 1)), 0.5);
  k.pier(-1.4, 7.4, -0.1, 2.4, 0.9); k.boat(0.9, 9.0, 0.6, 1.5, { hull: 0xb9402c, sail: 0xffffff, stripe: 0xd8332a, prow: true }); k.boat(-5, 8.0, -0.7, 0.9, {});
  k.lamp(X, 2.6, Z + 5, 15); k.lamp(-4, 2.4, 3, 8); k.lamp(4.8, 2.4, 3, 8); k.lamp(X, 6, Z + 3.4, 8, 0xffd08a);
}

/* ----------------------------------------------- Island of the Rare Animals */
ground("isle-gaimon", { rock: ".55, .46, .37", top: ".30, .47, .12", sand: ".90, .82, .60" });
const gaimonH = (() => { const base = plateau(8.4, 6.4, 1.3, 1.0); return (x, z) => { const r = Math.hypot(x - 0.2, z + 1.8); return base(x, z) + 5.6 * step(3.1 + 0.35 * Math.sin(Math.atan2(z + 1.8, x) * 5) - r, 0, 0.8); }; })();
function gaimon(k) {
  k.land(gaimonH, "isle-gaimon");
  // Five chests on the unreachable rock
  const chest = (x, y, z, ry, s, open) => {
    k.frame(x, y, z, ry);
    k.add("box:wood", 0, 0.3 * s, 0, 1.15 * s, 0.6 * s, 0.75 * s, 0, 0, 0, 0x8f5526);
    if (!open) k.add("cyl:wood", 0, 0.6 * s, 0, 0.74 * s, 1.14 * s, 0.6 * s, 0, 0, PI / 2, 0xa4642e);
    for (const u of [-0.45, 0, 0.45]) { k.add("box:metal", u * s, 0.3 * s, 0, 0.12 * s, 0.64 * s, 0.79 * s, 0, 0, 0, 0xe0ac3a); if (!open) k.add("cyl:metal", u * s, 0.6 * s, 0, 0.79 * s, 0.12 * s, 0.65 * s, 0, 0, PI / 2, 0xe0ac3a); }
    k.add("ball:metal", 0, 0.45 * s, 0.4 * s, 0.2 * s, undefined, undefined, 0, 0, 0, 0xffd45a);
    k.frame(0, 0, 0);
  };
  const T = (x, z) => gaimonH(x, z) - 0.05;
  for (const [x, z, r, s] of [[-1.3, -1.0, 0.4, 1.15], [0.4, -0.6, 0, 1.35], [2.0, -1.2, -0.4, 1.15], [-0.6, -2.6, 0.2, 1.1], [1.3, -2.8, -0.2, 1.1]]) chest(x, T(x, z), z, r, s);
  k.keep(0.2, -1.8, 3.4);
  // Gaimon himself, chest and all
  const [gx, gz] = [-0.4, 5.0]; const gy = T(gx, gz);
  chest(gx, gy, gz, 0.12, 1.9, true);
  k.add("ball:soft", gx, gy + 1.75, gz + 0.1, 1.5, 1.4, 1.35, 0, 0, 0, 0xe7b48a);
  k.canopy(gx, gy + 3.0, gz - 0.25, 1.35, 0.85, 1.0, [0x4f9a34, 0x68b244, 0x3d7d28], 700, 0.32);
  k.canopy(gx, gy + 1.2, gz + 0.66, 0.62, 0.22, 0.22, [0x4f9a34, 0x3d7d28], 160, 0.2);
  for (const s of [-1, 1]) { k.add("ball:gloss", gx + s * 0.25, gy + 1.92, gz + 0.72, 0.24, 0.28, 0.14, 0, 0, 0, 0xffffff); k.add("ball:gloss", gx + s * 0.25, gy + 1.91, gz + 0.8, 0.09, undefined, undefined, 0, 0, 0, 0x111111); }
  k.add("ball:soft", gx, gy + 1.65, gz + 0.8, 0.26, undefined, undefined, 0, 0, 0, 0xd99c72);
  k.keep(gx, gz, 1.5);
  // Striped, spotted and long-eared locals
  const beast = (x, z, ry, s, coat, trim, ears) => {
    k.frame(x, T(x, z), z, ry);
    k.add("ball:cloth", 0, 0.62 * s, 0, 1.25 * s, 0.72 * s, 0.68 * s, 0, 0, 0, coat);
    k.add("ball:cloth", 0.7 * s, 0.98 * s, 0, 0.6 * s, 0.56 * s, 0.54 * s, 0, 0, 0, coat); k.add("ball:soft", 0.98 * s, 0.92 * s, 0, 0.28 * s, 0.24 * s, 0.3 * s, 0, 0, 0, trim);
    for (const q of [-1, 1]) { for (const u of [-0.4, 0.38]) k.add("cyl:cloth", u * s, 0.22 * s, q * 0.2 * s, 0.2 * s, 0.5 * s, 0.2 * s, 0, 0, 0, coat); k.add("cone:cloth", 0.66 * s, (1.28 + ears * 0.35) * s, q * 0.18 * s, 0.18 * s, (0.3 + ears) * s, 0.14 * s, q * 0.25, 0, 0.1, trim); k.add("ball:gloss", 0.9 * s, 1.06 * s, q * 0.18 * s, 0.09 * s, undefined, undefined, 0, 0, 0, 0x111111); }
    for (let i = 0; i < 4; i++) k.add("hoop:cloth", (i * 0.26 - 0.42) * s, 0.62 * s, 0, 0.66 * s, 0.7 * s, 0.8 * s, 0, PI / 2, 0, trim);
    k.add("ball:cloth", -0.75 * s, 0.85 * s, 0, 0.3 * s, undefined, undefined, 0, 0, 0, trim);
    k.frame(0, 0, 0); k.keep(x, z, s);
  };
  beast(-3.6, 4.7, 0.3, 1.1, 0xe59a3c, 0x5a3420, 0.1); beast(3.0, 4.2, 2.7, 1.15, 0xf0d9dc, 0xd2708a, 0.65); beast(4.9, 2.6, -2.6, 0.95, 0x8fb7cf, 0x38566b, 0.25); beast(-5.1, 2.6, -0.2, 0.9, 0xc8d06a, 0x5f7a2a, 0.5);
  k.scatter(80, 1, 7.6, (x, z, y) => y > 0.9 && y < 1.7 && !(z > 2.2 && Math.abs(x) < 5.6), (x, y, z) => (k.r() < 0.35 ? k.palm(x, y, z, k.between(0.8, 1.35)) : k.tree(x, y, z, k.between(0.8, 1.35), GREEN)), 0.42);
  k.scatter(26, 6.5, 8.2, (x, z, y) => y < 0.9, (x, y, z) => k.add("rock:stone", x, y, z, k.between(0.3, 0.7), undefined, undefined, 0, k.r() * 6, 0, 0xb7a68c), 0.4);
  k.boat(2.2, 8.4, 0.5, 1.0, {});
  k.lamp(gx, gy + 2, gz + 2, 9); k.lamp(0.4, 8.2, 0.8, 10, 0xffc55a, 5); k.lamp(-4, 2.4, 5.4, 6); k.lamp(4, 2.4, 5, 6);
}

/* -------------------------------------------------------------- Syrup Village */
ground("isle-syrup", { rock: ".64, .56, .46", top: ".42, .60, .17", sand: ".90, .82, .62" });
const syrupH = (() => { const base = plateau(8.8, 2.2, 1.1, 2.0); return (x, z) => { const hill = base(x, z) + 2.2 * step(4.2 - Math.hypot(x - 1.4, z + 3.2), 0, 2.2); const path = step(1.5 - Math.abs(x + 3.4 - (z - 4) * 0.12), 0, 0.9) * step(z, 3.2, 4.4); return mix(hill, Math.min(hill, mix(2.0, 0.42, step(z, 3.8, 6.6))), path); }; })();
function syrup(k) {
  k.land(syrupH, "isle-syrup");
  // Kaya's mansion
  const Y = 4.1; const wall = 0xfbf1dc; const roof = 0x4b7f6c;
  k.house(1.4, Y, -3.3, 0, { w: 3.6, h: 2.3, d: 1.9, wall, roof, pitch: 0.34, floors: 2 });
  for (const s of [-1, 1]) { k.house(1.4 + s * 2.1, Y, -2.8, 0, { w: 1.5, h: 2.7, d: 2.2, wall, roof, pitch: 0.7, floors: 2 }); k.add("box:stone", 1.4 + s * 0.9, Y + 3.4, -3.4, 0.3, 1.1, 0.3, 0, 0, 0, 0xb0634a); }
  for (const s of [-0.6, 0.6]) k.add("cyl:plaster", 1.4 + s, Y + 0.75, -1.85, 0.18, 1.6, 0.18, 0, 0, 0, 0xffffff);
  k.add("gable:plaster", 1.4, Y + 1.55, -2.0, 1.8, 0.7, 0.9, 0, 0, 0, 0xffffff);
  k.steps(1.4, 0.7, 0, 2.6, 4.2, 1.1, 2.1); k.keep(1.4, -2.8, 3.4); k.keep(1.4, 0.3, 1); k.keep(-3.3, 5.2, 1.4);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const [x, z] = [1.4 + s * (0.95 + i * 0.75), -0.95 + i * 0.05]; k.canopy(x, syrupH(x, z) + 0.25, z, 0.32, 0.32, 0.32, GREEN, 60, 0.16); }
  homes(k, 14, 1.5, 7, (x, z, y) => z > 0.4 && y > 1.7 && y < 2.9, { roof: [0xc4532f, 0x9a5a34, 0xd98a4a] });
  k.scatter(60, 2, 7.6, (x, z, y) => y > 1.7 && (z < 0 || Math.abs(x) > 3.6), (x, y, z) => k.tree(x, y, z, k.between(0.7, 1.15), GREEN), 0.42);
  // Usopp's lookout pine
  k.add("cyl:wood", 6.2, 3.7, 1.9, 0.24, 3.8, 0.24, 0, 0, 0, 0x6d4a2e); k.add("cyl:wood", 6.2, 4.6, 1.9, 1.1, 0.12, 1.1, 0, 0, 0, 0x9a6a3e); k.canopy(6.2, 5.7, 1.9, 0.95, 0.7, 0.95, GREEN, 380, 0.3); k.flag(6.6, 4.6, 2.2, 1.0, 0x1d1d24, 0.6);
  // The Going Merry off the slope
  k.boat(0.3, 9.2, 0.85, 2.4, { hull: 0xb5713a, sail: 0xfbf4e2, prow: false });
  k.frame(0.3, 0.55, 9.2, 0.85);
  k.add("ball:soft", 0, 0.95, 2.0, 0.7, 0.66, 0.75, 0, 0, 0, 0xfaf3e4); k.add("cyl:soft", 0, 0.55, 1.85, 0.36, 0.7, 0.36, 0.3, 0, 0, 0xfaf3e4);
  for (const s of [-1, 1]) { k.add("hoop:wood", s * 0.4, 1.0, 1.95, 0.42, 0.42, 1.4, 0, PI / 2, 0, 0xb98545); k.add("ball:gloss", s * 0.2, 1.05, 2.33, 0.1, undefined, undefined, 0, 0, 0, 0x111111); }
  k.frame(0, 0, 0);
  k.pier(-4.7, 6.5, -0.4, 2.2, 0.8);
  k.lamp(1.4, 5.2, -0.6, 14); k.lamp(-2, 3.2, 3.4, 8); k.lamp(2.4, 3.2, 4, 8); k.lamp(-3.6, 1.8, 6.4, 6);
}

/* ------------------------------------------------------------------- Baratie */
const baratieH = shallows((x, z) => (Math.hypot(x / 7.4, z / 3.9) - 1) * 3.9);
function baratie(k) {
  k.land(baratieH, SEA).castShadow = false;
  const TEAL = 0x3f9a8c;
  const hull = (p) => { const d = blob(p, [0, 1.6, 0], [7.6, 2.7, 3.8]); return Math.max(d, p.y - 2.0); };
  k.mesh(sculpt(hull, [-8, -0.8, -4.2], [8, 2.4, 4.2], 0.09), surface(TEAL, "wood", { rough: 0.7, axis: "x" }));
  k.add("cyl:wood", 0, 2.02, 0, 14.6, 0.16, 7.3, 0, 0, 0, 0xc08a52);
  for (let i = 0; i < 46; i++) { const a = (i / 46) * PI * 2; k.add("cyl:wood", Math.cos(a) * 7.2, 2.35, Math.sin(a) * 3.55, 0.09, 0.6, 0.09, 0, 0, 0, 0xf6ead2); }
  k.tube(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * PI * 2; return [Math.cos(a) * 7.2, 2.65, Math.sin(a) * 3.55]; }), 0.07, "wood", 0xf6ead2, true);
  // Fish head at the bow, tail at the stern
  const head = (p) => { let d = blob(p, [-7.0, 3.1, 0], [2.7, 2.2, 2.3]); d = smin(d, blob(p, [-8.6, 2.6, 0], [1.4, 1.1, 1.8]), 0.7); return Math.max(d, -blob(p, [-9.6, 2.75, 0.4], [2.7, 0.42, 3.4])); };
  k.mesh(sculpt(head, [-10.4, 0.6, -2.8], [-4, 5.6, 2.8], 0.08), surface(0x55b5a2, "hide2", { rough: 0.55 }));
  for (const s of [-1, 1]) {
    k.add("ball:gloss", -7.7, 4.0, s * 1.65, 1.15, 1.15, 0.8, 0, s * -0.3, 0, 0xffffff); k.add("ball:gloss", -7.95, 4.0, s * 1.98, 0.5, 0.5, 0.36, 0, 0, 0, 0x14161c);
    for (let i = 0; i < 7; i++) k.add("cone:gloss", -9.6 + i * 0.32, 2.95, s * (0.55 + i * 0.22), 0.28, 0.4, 0.28, PI, 0, 0, 0xffffff);
    k.mesh(sculpt((p) => Math.max(Math.abs(p.z) - 0.13, blob(p, [0, 0, 0], [1.7, 0.95, 4])), [-1.8, -1.1, -0.3], [1.8, 1.1, 0.3], 0.07), surface(0xf0a13a, "hide2", { rough: 0.6 }), -5.0, 2.7, s * 2.7).rotation.set(s * 0.5, s * -0.5, -0.4);
    k.mesh(sculpt((p) => Math.max(Math.abs(p.z) - 0.16, smin(blob(p, [0.5, 1.6, 0], [0.9, 2.1, 4]), blob(p, [-0.4, 0, 0], [1.5, 0.9, 4]), 0.6)), [-2.2, -1.2, -0.3], [1.8, 4, 0.3], 0.07), surface(0x55b5a2, "hide2", { rough: 0.6 }), 8.0, 2.6, s * 0.35).rotation.set(s * 0.45, s * 0.3, -0.5);
  }
  // Restaurant floors
  [[3.5, 2.1, 1.7, 0xf7efdc], [2.7, 3.8, 1.6, 0xfbf5e8], [1.7, 5.4, 1.35, 0xf7efdc]].forEach(([r, y, h, c], t) => {
    k.add("cyl:plaster", 0.4, y + h / 2, 0, r * 2, h, r * 1.55, 0, 0, 0, c);
    k.add("cyl:wood", 0.4, y + h, 0, r * 2.2, 0.16, r * 1.75, 0, 0, 0, 0xb5522f);
    const n = 9 - t * 2;
    for (let i = 0; i < n; i++) { const a = PI * (0.06 + (0.88 * i) / (n - 1)); k.window(0.4 + Math.cos(a) * r, y + h * 0.5, Math.sin(a) * r * 0.775, 0.42, 0.62, PI / 2 - a, 0.95); }
  });
  k.add("dome:tiles", 0.4, 6.8, 0, 3.6, 2.0, 2.9, 0, 0, 0, 0xd0643a);
  k.add("box:wood", 0.4, 4.35, 2.4, 2.9, 0.7, 0.14, -0.12, 0, 0, 0x7d3a24); for (let i = 0; i < 7; i++) k.add("box:metal", -0.62 + i * 0.34, 4.36, 2.5, 0.2, 0.36, 0.06, -0.12, 0, 0, 0xffd45a);
  k.add("arch:wood", 0.4, 2.1, 2.66, 0.95, 1.15, 0.2, 0, 0, 0, 0x7d3a24); for (const [x, z] of [[-2.8, 2.5], [-4.3, 1.6], [3.6, 2.4], [5.1, 1.4]]) { k.add("cyl:wood", x, 2.45, z, 0.7, 0.07, 0.7, 0, 0, 0, 0xffffff); k.add("cyl:wood", x, 2.8, z, 0.06, 1.5, 0.06, 0, 0, 0, 0x6b4526); k.add("cone:cloth", x, 3.6, z, 1.5, 0.45, 1.5, 0, 0, 0, x > 0 ? 0xd8432c : 0x2f7fb0); }
  // Masts dressed as knife and fork
  k.add("cyl:wood", 0.4, 10.2, 0, 0.26, 5, 0.26, 0, 0, 0, 0x7a5230); k.flag(0.4, 11.9, 0, 1.6, 0x1f2a44, 1.4);
  k.add("box:cloth", 0.4, 10.4, 0.15, 3.4, 1.9, 0.07, 0.08, 0, 0, 0xfaf3e2); k.add("box:wood", 0.4, 11.4, 0.1, 3.8, 0.12, 0.12, 0, 0, 0, 0x6d4527);
  k.boat(-3.4, 5.7, 1.3, 0.95, {}); k.boat(3.8, 6.0, 1.8, 1.1, { hull: 0x31556b, sail: 0xffffff });
  k.lamp(0.4, 3.4, 4.2, 15); k.lamp(-4, 3.4, 3.4, 9); k.lamp(4.6, 3.4, 3.2, 9); k.lamp(0.4, 6.2, 3, 9);
}
recipe("hide2", "vec3 q = p * 2.6; float s = abs(fract(q.x + .5 * step(.5, fract(q.y * .5))) - .5) + abs(fract(q.y) - .5); ht = s * .03; tone = mix(.78, 1.12, fbm(p * 1.1)) * mix(.9, 1.06, s);");

/* --------------------------------------------- Arlong Park, Cocoyasi Village */
ground("isle-cocoyasi", { rock: ".56, .48, .38", top: ".40, .56, .16", sand: ".90, .82, .60" });
const cocoyasiH = (() => { const base = plateau(8.8, 4.7, 1.0, 1.0, { rough: 0.2 }); return (x, z) => base(x, z) + 2.4 * Math.exp(-((x + 5) ** 2 + (z + 0.4) ** 2) / 5.5); })();
function cocoyasi(k) {
  k.land(cocoyasiH, "isle-cocoyasi");
  const [X, Z, Y] = [1.6, -2.6, 0.95];
  // Arlong's tower
  let y = Y;
  [[3.9, 1.5], [3.1, 1.4], [2.4, 1.35], [1.75, 1.3], [1.2, 1.1]].forEach(([w, h], i) => {
    k.add("box:plaster", X, y + h / 2, Z, w, h, w * 0.85, 0, 0, 0, i % 2 ? 0xf2e0b8 : 0xf8ecd0);
    for (let j = 0; j < 5; j++) k.add("box:wood", X + ((j - 2) / 4.4) * w, y + h / 2, Z + w * 0.43, 0.1, h, 0.07, 0, 0, 0, 0x2d6f7f);
    for (let j = 0; j < 4; j++) k.window(X + ((j - 1.5) / 4.4) * w, y + h * 0.5, Z + w * 0.432, w * 0.13, h * 0.4, 0, 0.9);
    k.add("hip:tiles", X, y + h - 0.05, Z, w * 1.5, i === 4 ? 1.3 : 0.62, w * 1.35, 0, 0, 0, 0x2c8c9c);
    y += h + 0.32;
  });
  k.add("box:wood", X, Y + 3.95, Z + 1.62, 2.5, 0.62, 0.12, -0.1, 0, 0, 0xc23a2a); for (let i = 0; i < 6; i++) k.add("box:gloss", X - 0.95 + i * 0.38, Y + 3.95, Z + 1.7, 0.22, 0.36, 0.06, -0.1, 0, 0, 0xfff3d0);
  // Saw shark standard on the roof
  k.mesh(sculpt((p) => smin(blob(p, [0, 0, 0], [0.55, 1.1, 0.5]), Math.max(Math.abs(p.z) - 0.08, blob(p, [0, 0.1, 0], [1.1, 0.45, 2])), 0.2), [-1.3, -1.3, -0.7], [1.3, 1.3, 0.7], 0.05), surface(0x3d7fa6, "plain", { rough: 0.4 }), X, y + 1.7, Z);
  k.add("cyl:wood", X, y + 0.6, Z, 0.12, 1.4, 0.12, 0, 0, 0, 0x5d4a3a); k.add("cone:gloss", X, y + 3.2, Z, 0.24, 1.1, 0.14, 0, 0, 0, 0xe6eef2);
  // Walled court with its sea pool
  const W = 0xe9dcc0;
  k.rampart([-1.9, -1.6], [-1.9, 4.6], 0.9, 1.0, W); k.rampart([5.2, -1.6], [5.2, 4.6], 0.9, 1.0, W); k.rampart([-1.9, 4.6], [0.6, 5.2], 0.9, 1.0, W); k.rampart([5.2, 4.6], [2.6, 5.2], 0.9, 1.0, W);
  for (const s of [0.5, 2.7]) { k.add("box:stone", s, 1.8, 5.2, 0.6, 1.9, 0.6, 0, 0, 0, 0x2d8794); k.add("pyramid:tiles", s, 3.0, 5.2, 0.9, 0.5, 0.9, 0, 0, 0, 0xc23a2a); }
  k.add("box:stone", X, 1.03, 2.2, 4.6, 0.12, 3.9, 0, 0, 0, 0xf6ecd2); k.add("box:canal", X, 1.08, 2.2, 3.9, 0.1, 3.2, 0, 0, 0);
  k.keep(X, 1.4, 5.2); k.keep(X, -2.6, 3.4);
  // Belle-mère's mikan grove above the village
  const grove = [-5, -0.4]; k.house(grove[0], cocoyasiH(...grove) - 0.05, grove[1], 0.35, { w: 1.3, h: 0.95, d: 1, wall: 0xf4e3c1, roof: 0xb5653a }); k.keep(...grove, 1.0);
  k.scatter(34, 3, 7.4, (x, z, yy) => Math.hypot(x + 5, z + 0.4) < 3 && yy > 1.2, (x, yy, z) => { const s = k.between(0.6, 0.8); k.tree(x, yy, z, s, [0x4a8a2c, 0x5fa036, 0x376e20]); for (let i = 0; i < 12; i++) { const a = k.r() * 6.28; k.add("ball:gloss", x + Math.cos(a) * s * 0.55, yy + s * k.between(0.85, 1.45), z + Math.sin(a) * s * 0.55, 0.16, undefined, undefined, 0, 0, 0, 0xff8a1e); } }, 0.42);
  homes(k, 12, 4, 7.6, (x, z, yy) => x < 0 && z > 1.4 && yy > 0.8, { roof: [0xb5653a, 0x8c6a48, 0xc98a4c] });
  k.scatter(26, 3, 8.1, (x, z, yy) => yy < 1.6 && !(z > 4 && x > -2.4 && x < 5.8), (x, yy, z) => k.palm(x, yy, z, k.between(0.75, 1.15)), 0.45);
  k.pier(-3.0, 7.2, -0.2, 2.2, 0.8); k.boat(3.3, 8.6, 0.8, 1.4, { hull: 0x31556b, sail: 0xf4e9cf, stripe: 0x2c8c9c, prow: true }); k.boat(-5.4, 7.9, -0.7, 0.9, {});
  k.lamp(X, 2.6, 0.4, 14); k.lamp(X, 5.4, 0.2, 9); k.lamp(-4.6, 3.6, 1.2, 7); k.lamp(-3.6, 2.2, 5, 8);
}

/* ------------------------------------------------------------------ Loguetown */
ground("isle-logue", { rock: ".50, .47, .44", top: ".66, .62, .55", sand: ".84, .77, .60" });
const logueH = (() => { const base = plateau(9.0, 0.9, 0.8, 1.3, { rough: 0.08 }); return (x, z) => base(x, z) + 1.3 * step(Math.hypot(x, z + 0.6), 4.3, 5.2) * step(-z, 0.4, 1.8) * step(base.inland(x, z), 1, 1.8); })();
function logue(k) {
  k.land(logueH, "isle-logue");
  // The platform where the age began
  const Z = -0.6;
  k.add("cyl:stone", 0, 1.32, Z, 7.6, 0.16, 7.6, 0, 0, 0, 0xd9cfba); k.add("cyl:stone", 0, 1.42, Z, 4.6, 0.2, 4.6, 0, 0, 0, 0xc2b69c);
  for (const s of [-1, 1]) for (const q of [-1, 1]) {
    for (let i = 0; i < 6; i++) { const t = i / 6; const u = mix(1.55, 0.95, t + 0.08); k.add("box:wood", s * u, 2.1 + i * 1.12, Z + q * u, 0.24, 1.2, 0.24, q * -0.09, 0, s * 0.09, 0x7a5230); }
  }
  for (let i = 0; i < 6; i++) { const u = mix(1.5, 0.98, i / 5); const y = 2.3 + i * 1.12; for (const s of [-1, 1]) { k.add("box:wood", 0, y, Z + s * u, u * 2.1, 0.13, 0.13, 0, 0, 0, 0x8f6238); k.add("box:wood", s * u, y, Z, 0.13, 0.13, u * 2.1, 0, 0, 0, 0x8f6238); if (i < 5) { k.add("box:wood", 0, y + 0.56, Z + s * (u - 0.05), Math.hypot(u * 2, 1.1), 0.09, 0.08, 0, 0, s * (i % 2 ? 1 : -1) * Math.atan2(1.1, u * 2), 0x6b4526); k.add("box:wood", s * (u - 0.05), y + 0.56, Z, 0.08, 0.09, Math.hypot(u * 2, 1.1), (i % 2 ? 1 : -1) * Math.atan2(1.1, u * 2), 0, 0, 0x6b4526); } } }
  k.add("box:wood", 0, 8.6, Z, 3.0, 0.2, 3.0, 0, 0, 0, 0xa8794a); for (const s of [-1, 1]) { k.add("cyl:wood", s * 0.5, 9.5, Z - 0.6, 0.14, 1.8, 0.14, 0, 0, 0, 0x6b4526); for (const q of [-1, 1]) k.add("cyl:wood", s * 1.4, 9.0, Z + q * 1.4, 0.08, 0.7, 0.08, 0, 0, 0, 0x8f6238); }
  k.add("cyl:wood", 0, 10.3, Z - 0.6, 0.12, 1.5, 0.12, 0, 0, PI / 2, 0x6b4526);
  for (let i = 0; i < 22; i++) { k.add("box:wood", 1.75, 1.6 + i * 0.32, Z + 0.95 - i * 0.02, 0.5, 0.06, 0.08, 0, 0.3, 0, 0x9a6a3e); }
  k.keep(0, Z, 3.7);
  // A town grown rich on pirates: tall fronts packed round the square
  const road = (x, z) => Math.abs(x) < 0.75 && z > 0;
  homes(k, 62, 3.9, 8.0, (x, z, y) => y > 1.1 && !road(x, z), { wall: [0xf0dcc0, 0xe9c9a8, 0xf4ead8, 0xd9c8b8, 0xe6d3a4], roof: [0x5c7288, 0xa8492f, 0x7a4a3a, 0x3f5a70, 0xc4703a], size: [0.8, 1.05], gap: 0.52, tall: 0.85 });
  for (const [x, z, r, h, c] of [[-4.6, -4.4, 0.7, 4.4, 0x3f5a70], [4.9, -4.0, 0.62, 3.7, 0xa8492f], [6.3, 1.9, 0.5, 2.6, 0x3f5a70]]) k.tower(x, logueH(x, z), z, r, h, { roof: c, wall: 0xeee2cc, rows: 3, top: 2.2 });
  // Town gate on the quay
  for (const s of [-1, 1]) { k.add("box:stone", s * 1.0, 2.1, 6.5, 0.55, 2.4, 0.55, 0, 0, 0, 0xe2d6bf); k.add("pyramid:tiles", s * 1.0, 3.55, 6.5, 0.8, 0.6, 0.8, 0, 0, 0, 0x3f5a70); }
  k.add("box:wood", 0, 3.0, 6.55, 1.9, 0.6, 0.16, 0, 0, 0, 0x7d3a24); for (let i = 0; i < 9; i++) k.add("box:metal", -0.68 + i * 0.17, 3.0, 6.66, 0.1, 0.26, 0.04, 0, 0, 0, 0xffd45a);
  k.pier(0, 7.6, 0, 2.6, 1.1); k.boat(2.5, 9.0, 0.5, 1.5, { hull: 0x6b3322 }); k.boat(-3.4, 8.9, -0.5, 1.3, { hull: 0x31556b, sail: 0xffffff }); k.boat(6.3, 7.4, 0.8, 1.0, {});
  k.lamp(0, 2.6, 2.6, 13); k.lamp(-3.4, 2.8, 1.4, 9); k.lamp(3.4, 2.8, 1.4, 9); k.lamp(0, 9.6, 1.2, 7); k.lamp(-5.2, 3, 4.6, 7); k.lamp(5.2, 3, 4.6, 7);
}

export const EAST_BLUE = {
  dawn: [dawn, 21, dawnH], shells: [shells, 4, shellsH], orange: [orange, 9, orangeH], gaimon: [gaimon, 13, gaimonH],
  syrup: [syrup, 31, syrupH], baratie: [baratie, 6, baratieH], cocoyasi: [cocoyasi, 18, cocoyasiH], logue: [logue, 27, logueH],
};
