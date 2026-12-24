// The New World, by way of Fish-Man Island.
import * as THREE from "three";
import { recipe, surface } from "./kit.js";
import { MATS, PI, V, beach, blob, capsule, coast, fbm, ground, mix, peaks, plateau, sculpt, smin, step } from "./isle-kit.js";

const GREEN = [0x74a83a, 0x5c9330, 0x8dbb49, 0x47792a, 0x34621f];

/* ----------------------------------------------------------- Fish-Man Island */
ground("isle-fishman", { rock: ".52, .44, .52", top: ".86, .78, .62", sand: ".94, .88, .74" });
const fishmanH = plateau(8.6, 1.4, 0.8, 0.8, { rough: 0.7 });
const CORAL = [0xff7f8f, 0xffa35e, 0xf6d05a, 0xc98be0, 0x5fd0c0, 0xff9ac4];
function fishman(k) {
  k.land(fishmanH, "isle-fishman");
  // Ryugu Palace, resting on its fish
  const [Z, Y] = [-2.4, 3.6];
  k.cloud(0, 2.9, Z, 3.4, 26, 0xfff2f6); k.keep(0, Z, 4.0);
  const fish = (p) => { let d = blob(p, [0, 0, 0], [3.7, 1.15, 2.0]); d = smin(d, blob(p, [-3.4, 0.1, 0.1], [1.2, 0.95, 1.4]), 0.6); return smin(d, Math.max(Math.abs(p.z) - 0.2, smin(blob(p, [4.5, 0.9, 0], [0.8, 1.4, 3]), blob(p, [3.6, 0.2, 0], [1.4, 0.5, 3]), 0.5)), 0.4); };
  k.mesh(sculpt(fish, [-5, -1.5, -2.3], [5.6, 2.6, 2.3], 0.08), surface(0xf28aa4, "koi", { rough: 0.4 }), 0, Y - 0.3, Z); for (const s of [1]) { k.add("ball:gloss", -3.7, Y + 0.05, Z + 1.35 * s, 0.6, 0.6, 0.4, 0, 0, 0, 0xffffff); k.add("ball:gloss", -3.78, Y + 0.05, Z + 1.55 * s, 0.28, 0.28, 0.2, 0, 0, 0, 0x14100e); }
  let y = Y + 0.6; [[4.2, 0.9], [3.1, 1.0], [2.2, 0.95], [1.4, 0.9]].forEach(([w, h], i) => { k.add("box:plaster", 0, y + h / 2, Z, w, h, w * 0.62, 0, 0, 0, 0xfff6ec); for (let j = 0; j < 7 - i; j++) { const u = (j - (6 - i) / 2) * 0.52; k.add("cyl:gloss", u, y + h / 2, Z + w * 0.32, 0.12, h, 0.12, 0, 0, 0, 0xe0556f); if (j) k.window(u - 0.26, y + h * 0.5, Z + w * 0.312, 0.2, h * 0.45, 0, 0.95); } k.add("hip:tiles", 0, y + h - 0.05, Z, w * 1.45, i === 3 ? 1.3 : 0.62, w * 1.0, 0, 0, 0, 0x35a0ae); y += h + 0.32; });
  k.add("ball:gold2", 0, y + 1.0, Z, 0.4, undefined, undefined, 0, 0, 0, 0xffd24a);
  for (const s of [-1, 1]) k.tower(s * 3.0, Y + 0.4, Z + 0.4, 0.45, 2.3, { wall: 0xfff6ec, roof: 0x35a0ae, shape: "onion", top: 2.4, trim: 0xe0556f });
  // Coral, kelp and shell houses
  const coral = (x, yy, z, s, c) => { const limb = (a, dir, r, n) => { const b = a.clone().addScaledVector(dir, r * 4.2); k.solid(new THREE.CapsuleGeometry(r, r * 4.2, 4, 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir)).translate(...a.clone().add(b).multiplyScalar(0.5).toArray()), "gloss", c); if (n) for (let i = 0; i < (n === 3 ? 4 : 2); i++) { const t = k.r() * 6.28; limb(b, V(Math.cos(t) * 0.75, 0.85, Math.sin(t) * 0.5).normalize(), r * 0.7, n - 1); } }; limb(V(x, yy - 0.1, z), V(0, 1, 0), 0.17 * s, 3); };
  k.scatter(17, 3.8, 7.7, (x, z, yy) => yy > 0.5, (x, yy, z) => coral(x, yy, z, k.between(0.8, 1.6), k.pick(CORAL)), 0.85);
  k.scatter(16, 2, 7.2, (x, z, yy) => yy > 0.5 && z > 0.4, (x, yy, z) => { const s = k.between(0.8, 1.15); k.add("ball:plaster", x, yy + 0.35 * s, z, 1.15 * s, 1.0 * s, 1.15 * s, 0, 0, 0, 0xfff3e2); k.add("onion:tiles", x, yy + 0.6 * s, z, 1.15 * s, 1.0 * s, 1.15 * s, 0, 0, 0, k.pick(CORAL)); k.add(k.night ? "arch:glow" : "arch:wood", x, yy, z + 0.52 * s, 0.32 * s, 0.5 * s, 0.12, 0, 0, 0, k.night ? 0xffc46a : 0x7a5a6a); if (k.r() < 0.5) k.lamp(x, yy + 0.7, z + 1, 4, 0xffb46a, 3); }, 0.62);
  k.scatter(40, 3, 7.9, (x, z, yy) => yy > 0.4, (x, yy, z) => { const h = k.between(1.2, 2.6); for (let i = 0; i < 4; i++) k.add("leaf:leaf", x + k.between(-0.15, 0.15), yy, z, 0.4, h * k.between(0.7, 1), 0.6, k.between(-0.15, 0.15), k.r() * 6, 0, k.pick([0x2f8f6a, 0x47b07a, 0x23705a])); }, 0.3);
  // The bubble that keeps the sea out
  const dome = (r, sy) => { const m = k.solid(new THREE.SphereGeometry(r, 96, 48, 0, PI * 2, 0, PI / 2), "bubble", 0xffffff); m.scale.y = sy; m.castShadow = m.receiveShadow = false; m.renderOrder = 5; };
  dome(8.75, 1.16);
  for (let i = 0; i < 30; i++) { const a = k.r() * 6.28; const r = 7.4 * Math.sqrt(k.r()); k.add("ball:bubble", Math.cos(a) * r, k.between(1.5, 8), Math.sin(a) * r, k.between(0.16, 0.6), undefined, undefined, 0, 0, 0, 0xffffff); }
  // A school passing through
  for (let i = 0; i < 16; i++) { const [x, yy, z] = [k.between(-5.5, 5.5), k.between(3.4, 6.6), k.between(0.5, 4)]; const c = k.pick(CORAL); k.add("ball:gloss", x, yy, z, 0.5, 0.26, 0.16, 0, 0, 0, c); k.add("cone:gloss", x + 0.3, yy, z, 0.26, 0.24, 0.08, 0, 0, PI / 2, c); }
  k.lamp(0, 5.6, 0.8, 15, 0xffc0d0, 7); k.lamp(-4, 2.4, 3.6, 10, 0x7ff0e0, 6); k.lamp(4, 2.4, 3.6, 10, 0xff9ac8, 6);
}
recipe("koi", "vec3 q = p * 2.4; float s = abs(fract(q.x + .5 * step(.5, fract(q.y * .5))) - .5) + abs(fract(q.y) - .5); ht = s * .04; tone = mix(.8, 1.12, s); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .96, .92), smoothstep(-.05, -.5, vN.y) * .8);");
MATS.gold2 = () => surface(0xffffff, "metal", { rough: 0.25, metal: 0.6, envMapIntensity: 2.4 });

/* -------------------------------------------------------------- Punk Hazard */
ground("isle-punk", { rock: ".31, .29, .30", top: ".30, .24, .22", sand: ".52, .47, .45", extra: "float side = wp.x + (n1 - .5) * 1.6; float ice = smoothstep(-.1, .5, side); c = mix(c, vec3(.88, .95, 1.) * mix(.78, 1.08, n2), ice * smoothstep(.35, .7, vN.y)); c = mix(c, vec3(.55, .74, .88) * mix(.6, 1.2, strata), ice * (1. - smoothstep(.35, .7, vN.y)) * .75); float crack = smoothstep(.045, .0, abs(fbm(wp * .75 + 2.) - .5)); c = mix(c, vec3(2.4, .5, .05), crack * (1. - ice) * smoothstep(.35, .7, y));" });
const punkH = (() => {
  const base = plateau(9.0, 5.0, 1.2, 1.3, { rough: 0.5 });
  return (x, z) => { const d = base.inland(x, z); const lake = step(1.5 - Math.hypot(x / 1.0, (z - 3.4) / 1.4), 0, 0.5); return base(x, z) * (1 - lake * 0.25) + peaks([[-5.0, -2.6, 6.6, 2.9], [-3.0, -5.2, 5.2, 2.6], [-6.4, 0.8, 3.0, 1.7], [5.0, -2.8, 8.0, 2.4], [6.6, -0.2, 4.6, 1.6], [3.0, -5.4, 6.4, 2.3], [6.2, 2.2, 2.6, 1.2]], x, z) * step(d, 0.1, 1.1); };
})();
function punk(k) {
  k.land(punkH, "isle-punk");
  // Caesar's laboratory, straddling the line
  const [Z, Y] = [-1.6, 1.4]; const C = 0xaab4bd; k.keep(0, Z, 3.0);
  k.add("box:gate2", 0, Y + 1.2, Z, 4.4, 2.6, 2.8, 0, 0, 0, C); k.add("box:gate2", 0, Y + 2.9, Z - 0.2, 3.0, 1.2, 2.2, 0, 0, 0, 0xc3ccd3); k.add("dome:gate2", 0, Y + 3.4, Z - 0.2, 2.7, 2.6, 2.7, 0, 0, 0, 0xdbe2e6);
  for (const s of [-1, 1]) { k.add("cyl:gate2", s * 2.6, Y + 1.9, Z + 0.4, 1.4, 3.9, 1.4, 0, 0, 0, 0xc3ccd3); k.add("dome:gate2", s * 2.6, Y + 3.8, Z + 0.4, 1.4, 1.1, 1.4, 0, 0, 0, s < 0 ? 0xd9603a : 0x5fa6d0); for (const h of [1.1, 2.7]) k.add("ring:metal", s * 2.6, Y + h, Z + 0.4, 1.46, 2.4, 1.46, 0, 0, 0, 0x5c6872); }
  for (const [x, h] of [[-1.1, 3.4], [1.1, 4.0]]) { k.add("taper:gate2", x, Y + 3.2 + h / 2, Z - 1.2, 0.7, h, 0.7, 0, 0, 0, 0x7f8b95); for (let i = 0; i < 9; i++) k.add("puff:soft", x + i * 0.16, Y + 3.5 + h + i * 0.36, Z - 1.2, 0.5 + i * 0.13, undefined, undefined, i, i, 0, 0xcdb6dc); }
  k.add("box:metal", 0, Y + 1.0, Z + 1.45, 1.7, 2.0, 0.14, 0, 0, 0, 0x4a545e); for (let i = 0; i < 6; i++) k.add("box:gloss", -0.72 + i * 0.29, Y + 2.15, Z + 1.5, 0.16, 0.26, 0.1, 0, 0, 0.6, i % 2 ? 0x1d1d24 : 0xf2c232);
  for (let i = 0; i < 8; i++) k.window(-1.9 + (i % 2) * 0.5 + (i > 3 ? 2.9 : 0) + (i % 4 > 1 ? 0 : 0), Y + 0.8 + (i % 4 > 1 ? 1.0 : 0), Z + 1.42, 0.3, 0.42, 0, 0.9);
  for (const s of [-1, 1]) k.tube([[s * 2.6, Y + 0.6, Z + 1.0], [s * 2.9, Y + 0.5, Z + 1.9], [s * 1.6, Y + 0.4, Z + 2.4], [s * 0.8, Y - 0.1, Z + 3.4]], 0.17, "metal", 0x8a969f);
  // Fire on one side
  k.scatter(46, 3, 8, (x, z, y) => x < -1 && y > 0.6, (x, y, z) => { const s = k.between(0.45, 1.25); for (let i = 0; i < 4; i++) k.add("cone:flame", x + k.between(-0.2, 0.2) * s, y + s * (0.35 + i * 0.12), z + k.between(-0.2, 0.2) * s, s * (0.5 - i * 0.1), s * (1 + i * 0.25), s * (0.5 - i * 0.1), 0, 0, k.between(-0.15, 0.15), [0xff4a10, 0xff7a18, 0xffb030, 0xffe070][i]); }, 0.55);
  k.scatter(16, 3, 7.8, (x, z, y) => x < -1 && y > 0.6, (x, y, z) => k.add("rock:stone", x, y + 0.1, z, k.between(0.5, 1.0), undefined, undefined, 0, k.r() * 6, 0, 0x3a3230), 0.4);
  for (const [x, z] of [[-5, -2.6], [-3, -5.2]]) { const y = punkH(x, z); for (let i = 0; i < 12; i++) k.add("puff:soft", x + Math.sin(i) * 0.3 - i * 0.12, y + 0.2 + i * 0.42, z, 0.6 + i * 0.13, undefined, undefined, i, i, 0, new THREE.Color(0x4a3a36).lerp(new THREE.Color(0xa89c98), i / 12).getHex()); k.add("ball:glow", x, y - 0.1, z, 0.9, 0.4, 0.9, 0, 0, 0, 0xff5a14); }
  // Ice on the other
  k.scatter(34, 3, 8, (x, z, y) => x > 1 && y > 0.6, (x, y, z) => { for (let i = 0; i < 4; i++) { const h = k.between(0.6, 1.9); k.add("cone:ice", x + k.between(-0.25, 0.25), y + h * 0.42, z + k.between(-0.25, 0.25), h * 0.32, h, h * 0.32, k.between(-0.35, 0.35), 0, k.between(-0.35, 0.35), k.pick([0xd8f2ff, 0xb4e0fa, 0xeefaff])); } }, 0.5);
  k.scatter(15, 3, 7.8, (x, z, y) => x > 1 && y > 0.8 && y < 2.4, (x, y, z) => k.pine(x, y, z, k.between(0.7, 1.1), 0x3a6a6a, true), 0.5);
  k.boat(2.6, 8.9, 0.6, 1.2, { hull: 0x3a4650, sail: 0xe6e0ea }); k.pier(0, 7.4, 0, 2.2, 0.9); for (let i = 0; i < 8; i++) k.add("rock:ice", k.between(2.5, 8.5), 0.04, k.between(7, 9.4), k.between(0.4, 0.9), 0.24, 0.6, 0, i, 0, 0xe6f6ff);
  k.lamp(-4.4, 2.6, 2.6, 22, 0xff5a1e, 8); k.lamp(-4.4, 5, 0, 16, 0xff5a1e, 7); k.lamp(4.6, 3, 2.8, 14, 0x7fd0ff, 8); k.lamp(0, 3.4, 1.6, 12, 0xffd08a, 5);
}
MATS.ice = () => surface(0xffffff, "metal", { rough: 0.12, envMapIntensity: 2.4 });
recipe("plate", "vec2 g = abs(fract(vec2((abs(vN.x) > abs(vN.z) ? p.z : p.x) * 1.2, p.y * 1.3)) - .5); float s = smoothstep(.465, .49, max(g.x, g.y)); tone = mix(.72, 1.1, fbm(p * 1.8)) * mix(1., .55, s); ht = -s * .03;");
MATS.gate2 = () => surface(0xffffff, "plate", { rough: 0.45, metal: 0.3, envMapIntensity: 1.6 });

/* ----------------------------------------------------------------- Dressrosa */
ground("isle-dressrosa", { rock: ".64, .50, .36", top: ".62, .60, .30", sand: ".92, .82, .58" });
const dressrosaH = (() => { const base = plateau(9.1, 3.1, 0.9, 1.1, { rough: 0.3 }); return (x, z) => { const r = Math.hypot(x + 1.0, z + 3.6); return base(x, z) + 4.4 * step(3.0 + 0.3 * Math.sin(Math.atan2(z + 3.6, x + 1) * 6) - r, 0, 0.7) + 1.1 * Math.exp(-((x - 5.6) ** 2 + (z + 1.6) ** 2) / 6); }; })();
function dressrosa(k) {
  k.land(dressrosaH, "isle-dressrosa");
  const W = 0xfbf0da; const T = 0xc9552f; const P = 0xd98aa6;
  // Royal palace on its plateau
  const [X, Z, Y] = [-1.0, -3.6, 5.4]; k.keep(X, Z, 3.9);
  k.add("box:plaster", X, Y + 0.95, Z, 3.4, 2.0, 2.2, 0, 0, 0, W); k.add("hip:tiles", X, Y + 1.9, Z, 4.1, 0.9, 2.8, 0, 0, 0, T); k.tower(X, Y + 1.6, Z, 0.85, 2.4, { wall: W, roof: P, shape: "onion", top: 2.3, trim: 0xe0ac3a });
  for (const [u, v, h] of [[-1.8, 0.9, 2.5], [1.8, 0.9, 2.5], [-1.7, -1.0, 3.4], [1.7, -1.0, 3.4]]) k.tower(X + u, Y - 0.1, Z + v, 0.48, h, { wall: W, roof: k.pick([P, T]), shape: "onion", top: 2.4, trim: 0xe0ac3a });
  for (let i = 0; i < 4; i++) k.add(k.night ? "arch:glow" : "arch:gloss", X - 1.05 + i * 0.7, Y + 0.3, Z + 1.12, 0.38, 0.95, 0.08, 0, 0, 0, k.night ? 0xffa23a : 0x3a4a60);
  // Corrida Colosseum
  const [cx, cz, cy] = [2.7, 3.2, 1.0]; k.keep(cx, cz, 3.2); const S = 0xecd2a0;
  k.lathe([[2.75, 0], [2.75, 2.5], [2.45, 2.5], [1.75, 0.6], [0, 0.55]], "stone", S, cx, cy, cz, 96); k.add("cyl:sandy", cx, cy + 0.6, cz, 3.4, 0.08, 3.4, 0, 0, 0, 0xf0d49a);
  for (let q = 0; q < 5; q++) k.add("rim:stone", cx, cy + 0.85 + q * 0.36, cz, 3.8 + q * 0.3, 5, 3.8 + q * 0.3, 0, 0, 0, q % 2 ? 0xc9553a : 0xf6e2b8);
  for (const f of [0, 1]) for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; const lit = k.night && k.r() < 0.7; k.add(lit ? "arch:glow" : "arch:gloss", cx + Math.cos(a) * 2.72, cy + 0.2 + f * 1.15, cz + Math.sin(a) * 2.72, 0.42, 0.85, 0.12, 0, PI / 2 - a, 0, lit ? 0xff9a35 : 0x5a3a2a); if (f) k.add("box:stone", cx + Math.cos(a + 0.12) * 2.6, cy + 2.62, cz + Math.sin(a + 0.12) * 2.6, 0.32, 0.3, 0.28, 0, PI / 2 - a, 0, S); }
  for (const s of [-1, 1]) k.flag(cx + s * 2.1, cy + 2.5, cz + 1.5, 1.4, s > 0 ? 0xd8332a : 0xf2b632, 0.7);
  // The statue in the ring
  k.add("cyl:stone", cx, cy + 0.9, cz, 0.9, 0.7, 0.9, 0, 0, 0, 0xcfc4ae); k.add("taper:bronze", cx, cy + 1.75, cz, 0.55, 1.2, 0.45, 0, 0, 0, 0xc98a3a); k.add("ball:bronze", cx, cy + 2.55, cz, 0.4, undefined, undefined, 0, 0, 0, 0xc98a3a); k.add("box:bronze", cx + 0.4, cy + 2.4, cz, 0.12, 1.1, 0.12, 0, 0, -0.5, 0xc98a3a); k.add("cone:bronze", cx + 0.85, cy + 3.2, cz, 0.14, 1.0, 0.1, 0, 0, -0.5, 0xe0b25a);
  // Sunflowers on the flower hill
  k.scatter(120, 3, 8, (x, z, y) => x > 3.4 && z < 0.6 && y > 1, (x, y, z) => { const h = k.between(0.55, 0.85); k.add("cyl:leaf", x, y + h / 2, z, 0.05, h, 0.05, 0, 0, 0, 0x4f8a2c); k.add("cyl:gloss", x, y + h, z + 0.05, 0.42, 0.06, 0.42, 1.0, 0, 0, 0xffc51e); k.add("cyl:cloth", x, y + h + 0.02, z + 0.09, 0.2, 0.06, 0.2, 1.0, 0, 0, 0x5a3218); k.add("leaf:leaf", x, y + h * 0.4, z, 0.4, 0.4, 0.4, -1, k.r() * 6, 0, 0x5c9330); }, 0.2);
  homes(k, 46, 3, 8, (x, z, y) => y > 0.8 && y < 2.2 && (x < 3 || z > 3), { wall: [W, 0xf6ddb8, 0xf4c9a4, 0xfaf4e6, 0xf0e0c0], roof: [T, 0xb8452a, 0xdb7d48, P], tall: 0.6, gap: 0.62 });
  k.scatter(12, 5, 8.4, (x, z, y) => y < 1.2, (x, y, z) => k.palm(x, y, z, k.between(0.8, 1.1)), 0.5);
  k.pier(-2.8, 7.6, -0.2, 2.2, 0.9); k.boat(-0.6, 9.3, 0.7, 1.4, { stripe: P }); k.boat(-6, 7.9, -0.7, 1.0, {});
  k.lamp(cx, cy + 2, cz, 13, 0xffb050, 5); k.lamp(cx, 2.2, cz + 3.6, 10); k.lamp(X, Y + 1.4, Z + 2.8, 14); k.lamp(-4, 2.4, 2.6, 9); k.lamp(-2, 2.4, 5, 8); k.lamp(5.6, 3, 0.4, 7);
}
MATS.sandy = () => surface(0xffffff, "soil", { rough: 1 });
MATS.bronze = () => surface(0xffffff, "metal", { rough: 0.35, metal: 0.55, envMapIntensity: 2 });
const homes = (k, n, r0, r1, ok, { wall, roof, size = [0.85, 1.15], gap = 0.8, tall = 0.35 }) =>
  k.scatter(n, r0, r1, ok, (x, y, z) => { const two = k.r() < tall; k.house(x, y - 0.05, z, k.between(-0.5, 0.5) + x * 0.06, { w: k.between(...size), h: two ? 1.35 : 0.8, d: 0.85, wall: k.pick(wall), roof: k.pick(roof), floors: two ? 2 : 1 }); if (k.r() < 0.45) k.lamp(x, y + 0.6, z + 1, 4, 0xff9a3c, 3); }, gap);

/* --------------------------------------------------------- Whole Cake Island */
ground("isle-cake", { rock: ".62, .36, .20", top: ".95, .80, .78", sand: ".97, .90, .76", extra: "c = mix(c, vec3(.99, .95, .88) * mix(.9, 1.06, n2), (1. - flatness) * smoothstep(.12, .2, abs(fract(y * 1.5 + n1 * .3) - .5)) * .75);" });
const cakeH = plateau(9.0, 6.7, 0.9, 1.2, { rough: 0.3 });
recipe("sponge", "float b = fract(p.y * .55 + .25); float cream = smoothstep(.36, .4, b) * smoothstep(.64, .6, b); float pores = vn(p * 11.); diffuseColor.rgb = mix(diffuseColor.rgb * mix(.7, 1.12, pores), vec3(1., .96, .9), cream); ht = pores * .03 * (1. - cream) + cream * .04;");
recipe("icing", "float n = fbm(p * 1.4); tone = mix(.92, 1.05, n); ht = n * .015;");
MATS.sponge = () => surface(0xffffff, "sponge", { rough: 0.9 });
MATS.icing = () => surface(0xffffff, "icing", { rough: 0.3, envMapIntensity: 1.4 });
function wholecake(k) {
  k.land(cakeH, "isle-cake");
  const Z = -2.2; k.keep(0, Z, 4.5);
  const PINK = 0xf7a9c0; const CREAM = 0xfff4e4;
  // The chateau: three tiers of sponge, icing running over every edge
  const tier = (y, r, h, c, icing, n) => {
    k.add("cyl:sponge", 0, y + h / 2, Z, r * 2, h, r * 2, 0, 0, 0, c);
    const drip = (p) => { const a = Math.atan2(p.z, p.x); const q = Math.hypot(p.x, p.z); const len = 0.42 + 0.3 * Math.sin(a * n) * Math.sin(a * n * 0.5 + 1) + 0.22 * Math.sin(a * n * 1.5); const top = Math.max(q - r - 0.1, Math.abs(p.y) - 0.15); const side = Math.max(Math.abs(q - r) - 0.12, Math.max(-p.y - len * h * 0.55, p.y)); return smin(top, side, 0.2); };
    k.mesh(sculpt(drip, [-r - 0.4, -h * 0.75, -r - 0.4], [r + 0.4, 0.4, r + 0.4], 0.085), surface(icing, "icing", { rough: 0.3, envMapIntensity: 1.4 }), 0, y + h, Z);
    const m = Math.round(r * 6); for (let i = 0; i < m; i++) { const a = (i / m) * 6.283; k.add("onion:icing", Math.cos(a) * (r - 0.22), y + h + 0.1, Z + Math.sin(a) * (r - 0.22), 0.44, 0.48, 0.44, 0, 0, 0, CREAM); if (i % 2) k.add("ball:gloss", Math.cos(a) * (r - 0.22), y + h + 0.58, Z + Math.sin(a) * (r - 0.22), 0.26, undefined, undefined, 0, 0, 0, 0xd8203a); }
    for (let i = 0; i < 9; i++) { const a = PI * (0.1 + i * 0.1); k.window(Math.cos(a) * r, y + h * 0.3, Z + Math.sin(a) * r, 0.3, 0.5, PI / 2 - a, 0.95); }
  };
  tier(1.2, 3.7, 2.7, 0xe0a860, PINK, 14); tier(3.9, 2.75, 2.4, 0x9a5a34, CREAM, 11); tier(6.3, 1.85, 2.1, 0xe0a860, 0xf07a9a, 9);
  // Candles, a crown of cream, and the giant strawberry
  k.add("onion:icing", 0, 8.4, Z, 2.7, 2.0, 2.7, 0, 0, 0, CREAM); k.lathe([[0, -0.75], [0.5, -0.2], [0.72, 0.35], [0.55, 0.75], [0, 0.85]], "berry", 0xe02a3c, 0, 10.9, Z); for (let i = 0; i < 7; i++) k.add("leaf:leaf", 0, 11.65, Z, 0.6, 0.62, 0.5, -1.2, (i / 7) * 6.28, 0, 0x5aa03a);
  for (let i = 0; i < 6; i++) { const a = 0.35 + (i / 6) * 6.283; const [x, z] = [Math.cos(a) * 2.35, Z + Math.sin(a) * 2.35]; k.add("cyl:gloss", x, 7.0, z, 0.24, 1.5, 0.24, 0, 0, 0, [0x7fd0e0, 0xf4d06a, 0xc79ae0][i % 3]); k.add("cone:flame", x, 7.98, z, 0.24, 0.5, 0.24, 0, 0, 0, 0xffb040); k.lamp(x, 8.1, z + 0.3, 3, 0xffb060, 3); }
  k.add("arch:choc", 0, 1.1, Z + 3.65, 1.4, 1.75, 0.4, 0, 0, 0, 0x5a2f1a); k.add("arch:gloss", 0, 1.1, Z + 3.85, 1.0, 1.35, 0.1, 0, 0, 0, k.night ? 0xffa23a : 0xf4c46a);
  // Sweet City
  k.scatter(30, 3.5, 7.7, (x, z, y) => y > 0.9 && Math.abs(x) > 0.6, (x, y, z) => { const s = k.between(0.75, 1.1); const t = k.r(); if (t < 0.4) { k.add("cyl:sponge", x, y + 0.45 * s, z, 1.1 * s, 0.95 * s, 1.1 * s, 0, 0, 0, k.pick([0xe0a860, 0x9a5a34, 0xf4c8d0])); k.add("onion:icing", x, y + 0.85 * s, z, 1.3 * s, 0.95 * s, 1.3 * s, 0, 0, 0, k.pick([PINK, CREAM, 0xa8dcd0, 0xd8b8f0])); k.add("ball:gloss", x, y + 1.82 * s, z, 0.26 * s, undefined, undefined, 0, 0, 0, 0xd8203a); } else k.house(x, y - 0.05, z, k.between(-0.5, 0.5), { w: 0.95 * s, h: 0.85 * s, d: 0.85 * s, wall: k.pick([0xe6b06a, 0xf6e0b8, 0xf4c8d0]), roof: k.pick([0xf07a9a, 0x7a4224, 0xfff0dc, 0x8fd0c4]), pitch: 0.75, trim: 0x5a2f1a }); if (k.r() < 0.5) k.lamp(x, y + 0.6, z + 1, 4, 0xffa850, 3); }, 0.72);
  // Lollipops, candy canes and singing trees
  k.scatter(26, 3, 8.2, (x, z, y) => y > 0.7, (x, y, z) => { const s = k.between(0.7, 1.2); if (k.r() < 0.55) { k.add("cyl:gloss", x, y + 0.7 * s, z, 0.1, 1.5 * s, 0.1, 0, 0, 0, 0xffffff); k.add("cyl:gloss", x, y + 1.6 * s, z, 0.85 * s, 0.16, 0.85 * s, PI / 2, 0, 0, k.pick([0xf07a9a, 0x7fd0e0, 0xf4d06a, 0xa8dc7a])); k.add("wheel:gloss", x, y + 1.6 * s, z + 0.09, 0.5 * s, 0.5 * s, 3, 0, 0, 0, 0xffffff); } else for (let i = 0; i < 12; i++) { const t = i / 11; const a = Math.max(0, t - 0.6) * 7.5; k.add("ball:gloss", x + (t > 0.6 ? 0.25 * s * (1 - Math.cos(a)) : 0), y + (t < 0.6 ? t * 2.3 * s : 1.38 * s + Math.sin(a) * 0.28 * s), z, 0.2 * s, undefined, undefined, 0, 0, 0, i % 2 ? 0xe02a3c : 0xffffff); } }, 0.4);
  k.scatter(16, 4, 8, (x, z, y) => y > 0.7, (x, y, z) => { const s = k.between(0.9, 1.3); k.tree(x, y, z, s, [0x7fc05a, 0x68a848, 0x9ad070, 0x528a38], 0x8a5a34); for (const q of [-1, 1]) { k.add("ball:gloss", x + q * 0.17 * s, y + 1.2 * s, z + 0.62 * s, 0.22 * s, 0.26 * s, 0.1, 0, 0, 0, 0xffffff); k.add("ball:gloss", x + q * 0.17 * s, y + 1.18 * s, z + 0.67 * s, 0.09 * s, undefined, undefined, 0, 0, 0, 0x14100e); } }, 0.6);
  for (let i = 0; i < 9; i++) k.add("cyl:choc", (k.r() - 0.5) * 0.1, 1.05 - i * 0.075, 3 + i * 0.55, 1.05, 0.2, 0.5, 0, 0, 0, 0xc98a4a);
  k.boat(2.4, 9.0, 0.6, 1.5, { hull: 0x9a5a34, sail: 0xfff0f4, stripe: 0xf07a9a }); k.pier(-1.6, 7.6, -0.1, 2.0, 0.9);
  k.lamp(0, 3, 3.6, 13, 0xffa850); k.lamp(-3, 5, 1.6, 9, 0xffb0c8, 6); k.lamp(3, 5, 1.6, 9, 0xffb0c8, 6); k.lamp(0, 9.4, 1, 9, 0xffb060, 5);
}
recipe("berry", "float a = atan(p.z, p.x) * 5.; vec2 g = fract(vec2(a + step(.5, fract(p.y * 2.2)) * .5, p.y * 4.4)) - .5; float s = smoothstep(.2, .12, length(g * vec2(1.4, .8))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .82, .4), s); ht = -s * .04;");
MATS.choc = () => surface(0xffffff, "icing", { rough: 0.35 });

export const NEW_WORLD = { fishman: [fishman, 15, fishmanH], punk: [punk, 26, punkH], dressrosa: [dressrosa, 34, dressrosaH], wholecake: [wholecake, 42, cakeH] };
