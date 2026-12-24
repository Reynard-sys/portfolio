// The first five ports drawn for the Voyage Sea Chart.
import * as THREE from "three";
import { surface } from "./kit.js";
import { PI, SEA, V, beach, blob, capsule, coast, fbm, ground, mix, sculpt, smin, step } from "./isle-kit.js";

/* ------------------------------------------------------------------- Water 7 */
ground("isle-water7", { rock: ".62, .55, .44", top: ".70, .64, .52", sand: ".86, .76, .55" });
const water7H = (() => { const c = coast(8.7, 1.2, 0.55); return (x, z) => beach(c(x, z)); })();
function water7(k) {
  k.land(water7H, "isle-water7");
  const TIERS = [[7.3, 0.2, 1.5], [5.55, 1.7, 1.7], [3.95, 3.4, 1.8], [2.5, 5.2, 1.7]];
  const WALLS = [0xf6ead2, 0xf2dcc0, 0xfaf4e6, 0xeccfb4, 0xe5ecea];
  const ROOFS = [0xd0643a, 0xc4532f, 0xdb7d48, 0x3f86a8, 0xb9482c];
  const falls = [0.62, 1.57, 2.52, 3.9, 5.5];
  TIERS.forEach(([r, y, h], t) => {
    k.add("cyl:stone", 0, y + h / 2, 0, r * 2, h, r * 2, 0, 0, 0, [0xe6d6b8, 0xeadcc2, 0xf0e4cc, 0xf5ecd8][t]);
    k.add("rim:stone", 0, y + h + 0.02, 0, r * 2.02, 9, r * 2.02, 0, 0, 0, 0xfffaf0);
    k.add("rim:stone", 0, y + h * 0.66, 0, r * 2, 5, r * 2, 0, 0, 0, 0xc9b48e);
    const n = Math.round(r * 5.4);
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * PI * 2;
      if (falls.some((f) => Math.abs(Math.atan2(Math.sin(a - f), Math.cos(a - f))) < 0.55 / r)) continue;
      const lit = k.night && k.r() < 0.55;
      k.add(lit ? "arch:glow" : "arch:gloss", Math.cos(a) * r, y + 0.1, Math.sin(a) * r, 0.52, h * 0.5, 0.14, 0, PI / 2 - a, 0, lit ? 0xff9a35 : 0x1c5d7d);
    }
    // Canal around each terrace, then a ring of houses
    const inner = TIERS[t + 1]?.[0] ?? 0;
    if (inner) {
      k.add("cyl:canal", 0, y + h + 0.015, 0, (r - 0.1) * 2, 0.06, (r - 0.1) * 2);
      k.add("cyl:stone", 0, y + h + 0.03, 0, (r - 0.42) * 2, 0.1, (r - 0.42) * 2, 0, 0, 0, 0xe9dcc0);
      const m = Math.round((r - 0.85) * 5.6);
      for (let i = 0; i < m; i++) {
        const a = (i / m) * PI * 2 + t * 0.2;
        if (falls.some((f) => Math.abs(Math.atan2(Math.sin(a - f), Math.cos(a - f))) < 0.62 / r)) continue;
        const h2 = k.between(0.75, 1.35);
        k.house(Math.cos(a) * (r - 0.93), y + h + 0.05, Math.sin(a) * (r - 0.93), PI / 2 - a, { w: k.between(0.66, 0.86), h: h2, d: 0.72, wall: k.pick(WALLS), roof: k.pick(ROOFS), pitch: 0.55, floors: h2 > 1 ? 2 : 1 });
      }
    }
    for (const f of falls) {
      const [c, s] = [Math.cos(f), Math.sin(f)];
      k.add("box:fall", c * (r + 0.05), y + h / 2 + 0.03, s * (r + 0.05), 0.95, h + 0.08, 0.16, 0, PI / 2 - f, 0);
      if (inner) k.add("box:canal", (c * (r + inner)) / 2, y + h + 0.06, (s * (r + inner)) / 2, 0.8, 0.06, r - inner + 0.1, 0, PI / 2 - f, 0);
      for (let i = 0; i < 16; i++) { const q = k.between(-0.5, 0.5); k.add("ball:soft", c * (r + 0.16) - s * q, y + k.between(0, 0.16), s * (r + 0.16) + c * q, k.between(0.12, 0.3), undefined, undefined, 0, 0, 0, 0xffffff); }
    }
  });
  // The great fountain
  const Y = 6.9;
  const basin = (y, r) => { k.solid(new THREE.LatheGeometry([[0.2, -0.75], [r * 0.45, -0.55], [r * 0.9, -0.15], [r, 0], [r * 0.94, 0.03], [r * 0.86, -0.08]].map(([a, b]) => new THREE.Vector2(a, b)), 70), "stone", 0xf6eeda).position.y = y; k.add("cyl:canal", 0, y - 0.05, 0, r * 1.8, 0.05, r * 1.8); };
  const sheet = (y0, y1, r0, r1) => {
    const m = k.solid(new THREE.CylinderGeometry(r0, r1, y0 - y1, 80, 8, true), "fall");
    m.position.y = (y0 + y1) / 2;
    m.material.transparent = true; m.material.opacity = 0.62; m.material.side = THREE.DoubleSide; m.castShadow = false;
  };
  k.add("cyl:stone", 0, Y + 0.5, 0, 2.6, 1.1, 2.6, 0, 0, 0, 0xf3e8d0);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; k.add("cyl:stone", Math.cos(a) * 1.55, Y + 0.6, Math.sin(a) * 1.55, 0.2, 1.3, 0.2, 0, 0, 0, 0xffffff); k.add(k.night ? "arch:glow" : "arch:gloss", Math.cos(a + 0.26) * 1.3, Y + 0.1, Math.sin(a + 0.26) * 1.3, 0.4, 0.6, 0.1, 0, PI / 2 - a - 0.26, 0, k.night ? 0xffa640 : 0x1c5d7d); }
  basin(Y + 1.75, 2.15);
  k.add("cyl:stone", 0, Y + 2.2, 0, 1.25, 1.6, 1.25, 0, 0, 0, 0xf9f1df);
  basin(Y + 3.35, 1.4);
  k.add("cyl:stone", 0, Y + 3.7, 0, 0.62, 1.4, 0.62, 0, 0, 0, 0xffffff);
  basin(Y + 4.65, 0.8);
  sheet(Y + 1.75, Y + 0.05, 2.16, 2.34); sheet(Y + 3.35, Y + 1.7, 1.42, 1.62); sheet(Y + 4.65, Y + 3.3, 0.82, 0.96);
  for (let i = 0; i < 900; i++) { const a = k.r() * PI * 2; const t = k.r(); const q = t * 1.35; k.add("ball:soft", Math.cos(a) * q * (0.75 + 0.3 * k.r()), Y + 4.7 + 5.2 * t * (1 - t) + 0.35 * (1 - t) + k.between(-0.08, 0.08), Math.sin(a) * q * (0.75 + 0.3 * k.r()), k.between(0.05, 0.14), undefined, undefined, 0, 0, 0, k.pick([0xffffff, 0xe2f6ff, 0xb9e8fa])); }
  // Shipwrights' docks and the sea train
  for (const [a, l] of [[1.05, 2.1], [2.1, 2.2], [2.75, 1.9]]) k.pier(Math.cos(a) * 7.4, Math.sin(a) * 7.4, PI / 2 - a, l);
  k.boat(5.6, 7.3, 0.75, 1.35, {}); k.boat(-5.5, 7.5, -0.55, 1.25, { hull: 0x31556b, sail: 0xffffff }); k.boat(-8.6, 4.7, -1.1, 1.0, { hull: 0x9b3d2a });
  for (const [x, z, r] of [[-6.6, 4.2, -0.9], [6.1, 5.0, 0.9]]) {
    k.frame(x, 0.4, z, r);
    for (const s of [-0.28, 0.28]) k.add("box:wood", s, 1.1, 0, 0.13, 2.2, 0.13, 0, 0, s * -0.4, 0xb5542e);
    k.add("box:wood", 0, 2.35, 0.55, 0.14, 0.15, 2.3, -0.22, 0, 0, 0xc96436);
    k.add("cyl:metal", 0, 1.95, 1.5, 0.025, 1.1, 0.025, 0, 0, 0, 0x333333);
    k.add("box:wood", 0, 1.35, 1.5, 0.4, 0.26, 0.4, 0, 0.4, 0, 0xa8794a);
    k.frame(0, 0, 0);
  }
  const R = 0.18;
  k.frame(7.4, 0, 2.5, PI / 2 - R);
  for (let i = 0; i < 26; i++) k.add("box:wood", 0, 0.16, i * 0.17, 0.66, 0.06, 0.08, 0, 0, 0, 0x6d4a2c);
  for (const s of [-0.2, 0.2]) k.add("box:metal", s, 0.22, 2.1, 0.05, 0.07, 4.4, 0, 0, 0, 0x8d8f92);
  [[2.9, 0x2a5d78], [1.75, 0xc23f2b], [0.75, 0xc23f2b]].forEach(([z, c], i) => {
    k.add("box:wood", 0, 0.55, z, 0.52, 0.52, 0.92, 0, 0, 0, c);
    k.add("cyl:wood", 0, 0.8, z, 0.54, 0.95, 0.3, PI / 2, 0, 0, i ? 0xf3e4c4 : 0x1d3c4e);
    for (const s of [-1, 1]) for (const q of [-0.25, 0, 0.25]) k.window(s * 0.265, 0.62, z + q, 0.15, 0.18, PI / 2, 1);
  });
  k.add("cyl:metal", 0, 1.15, 3.1, 0.18, 0.55, 0.18, 0, 0, 0, 0x2b2b2b);
  k.add("cone:metal", 0, 0.42, 3.5, 0.5, 0.4, 0.4, PI / 2, 0, 0, 0xd49a30);
  k.frame(0, 0, 0);
  for (let i = 0; i < 6; i++) k.add("puff:soft", 10.2 - i * 0.28, 1.7 + i * 0.34, 3.1 + i * 0.02, 0.34 + i * 0.1, undefined, undefined, 0, i, 0, 0xf4f8fa);
  for (const f of falls) k.lamp(Math.cos(f + 0.4) * 6.6, 3, Math.sin(f + 0.4) * 6.6, 9);
  k.lamp(0, Y + 2.6, 2.6, 14, 0x9fe4ff, 5); k.lamp(0, 5.6, 4.6, 8);
}

/* ------------------------------------------------------------------- Egghead */
ground("isle-egghead", { rock: ".34, .39, .47", top: ".90, .94, .98", sand: ".80, .86, .90" });
const eggheadH = (() => { const c = coast(8.3, 4.1, 1.1); return (x, z) => { const d = c(x, z); return beach(d) + 2.1 * step(d, 0.7, 1.7) + (d > 1 ? 0.5 * (fbm(x * 0.9, z * 0.9) - 0.4) : 0); }; })();
function egghead(k) {
  k.land(eggheadH, "isle-egghead");
  const CYAN = k.night ? 0x59f0ff : 0x35d6ea;
  const glow = (shape) => `${shape}:glow`;
  // Works around the foot of the lab
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * PI * 2 + k.between(-0.07, 0.07);
    const r = k.between(4.6, 6.1);
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const h = k.between(0.8, 2.0);
    if (k.r() < 0.55) {
      const w = k.between(0.7, 1.15);
      k.add("cyl:panel", x, 2.3 + h / 2, z, w, h, w, 0, 0, 0, k.pick([0xe9eef3, 0xcfd8e2, 0xf4b64c, 0xd96a4a]));
      k.add("dome:panel", x, 2.3 + h, z, w, w * 0.7, w, 0, 0, 0, 0xf4f7fa);
      k.add("ring:glow", x, 2.3 + h * 0.6, z, w * 1.02, w * 1.4, w * 1.02, 0, 0, 0, CYAN);
    } else {
      const w = k.between(0.7, 1.1);
      k.frame(x, 2.3, z, PI / 2 - a);
      k.add("box:panel", 0, h * 0.4, 0, w, h * 0.8, 0.8, 0, 0, 0, k.pick([0xdfe6ec, 0xbcc8d4, 0x8fa3b5]));
      for (let q = 0; q < 3; q++) k.add(glow("box"), (q - 1) * w * 0.28, h * 0.45, 0.41, w * 0.17, 0.13, 0.04, 0, 0, 0, k.pick([CYAN, 0xffd35a, 0xff6fb1]));
      k.frame(0, 0, 0);
    }
  }
  // Stem, ribs and the cloud the lab rests on
  k.solid(new THREE.LatheGeometry([[3.9, 2.0], [3.0, 2.6], [2.5, 3.6], [2.9, 4.5], [4.6, 5.1], [5.1, 5.35], [5.1, 5.65], [4.8, 5.75], [0, 5.75]].map(([a, b]) => new THREE.Vector2(a, b)), 90), "panel", 0xd6dee6);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * PI * 2; k.tube([[Math.cos(a) * 3.9, 2.2, Math.sin(a) * 3.9], [Math.cos(a) * 2.75, 3.6, Math.sin(a) * 2.75], [Math.cos(a) * 4.9, 5.2, Math.sin(a) * 4.9]], 0.09, "metal", i % 3 ? 0x8b9aa8 : 0xe08a3c); }
  k.add("ring:glow", 0, 5.5, 0, 10.24, 5, 10.24, 0, 0, 0, CYAN);
  for (let i = 0; i < 74; i++) { const a = (i / 74) * PI * 2 + k.between(-0.05, 0.05); const r = k.between(5.0, 6.7); const s = k.between(0.9, 2.0); k.add("puff:soft", Math.cos(a) * r, 4.65 + k.between(-0.35, 0.4) + (r < 5.6 ? 0.25 : 0), Math.sin(a) * r, s, s * 0.62, s, 0, k.r() * 6, 0, 0xfdfeff); }
  // The broken egg
  const zig = (a) => 0.52 + 0.075 * (Math.abs(((a * 11) / (PI * 2)) % 1 - 0.5) * 4 - 1) + 0.025 * Math.sin(a * 3);
  const shell = (from, to, grow = 1) => {
    const [N, M] = [264, 60];
    const pos = []; const idx = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const a = (i / N) * PI * 2;
      const t = mix(from(a), to(a), j / M) * PI;
      const y = -Math.cos(t);
      const r = Math.sin(t) * 3.25 * (1 - y * 0.13) * grow;
      pos.push(Math.cos(a) * r, y * 4.2 * grow, Math.sin(a) * r);
      if (i < N && j < M) { const q = j * (N + 1) + i; idx.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = k.mesh(g, surface(0xfff9ee, "shell", { rough: 0.42, side: THREE.DoubleSide, envMapIntensity: 1.4 }));
    return m;
  };
  const E = 9.0;
  for (const g of [1, 0.965]) {
    shell(() => 0.18, zig, g).position.y = E;
    const cap = shell(zig, () => 1, g);
    cap.position.set(0.28, E + 0.85, -0.1); cap.rotation.z = -0.13;
  }
  const core = k.mesh(new THREE.SphereGeometry(2.75, 60, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(CYAN).multiplyScalar(k.night ? 1.5 : 0.95) }), 0.1, E + 0.4, 0);
  core.scale.y = 1.12; core.castShadow = false;
  for (let i = 0; i < 22; i++) { const a = (i / 22) * PI * 2; k.add("box:metal", Math.cos(a) * 2.86, E + 0.65, Math.sin(a) * 2.86, 0.09, 1.8, 0.09, 0, -a, 0, 0x33424f); }
  k.add("ring:metal", 0.05, E + 0.6, 0, 5.8, 5, 5.8, 0, 0, 0, 0x33424f);
  // Door, portholes and the shell's orange stripe
  k.add("arch:panel", 0, 5.75, 2.72, 1.3, 1.5, 0.7, -0.12, 0, 0, 0xe8883a); k.add("arch:glow", 0, 5.75, 3.05, 0.86, 1.15, 0.12, -0.12, 0, 0, k.night ? 0xffc66b : 0x9ff2ff);
  for (const a of [0.55, 1.05, 2.1, 2.6]) { const [c, s] = [Math.cos(a), Math.sin(a)]; k.add("cyl:metal", c * 3.18, E - 0.9, s * 3.18, 0.72, 0.16, 0.72, PI / 2, 0, 0, 0xe08a3c); k.add("ball:glow", c * 3.2, E - 0.9, s * 3.2, 0.5, 0.5, 0.3, 0, PI / 2 - a, 0, CYAN); }
  // Domed labs on the rim, with aerials
  [[0.25, 1.5], [1.0, 1.05], [2.15, 1.15], [2.9, 1.5], [3.9, 1.2], [5.4, 1.2]].forEach(([a, s], i) => {
    const [x, z] = [Math.cos(a) * 4.25, Math.sin(a) * 4.25];
    k.add("cyl:panel", x, 5.95, z, s * 1.1, 0.5, s * 1.1, 0, 0, 0, 0xf1f4f7);
    k.add(k.night ? "dome:glow" : "dome:gloss", x, 6.2, z, s, s * 1.05, s, 0, 0, 0, k.night ? 0x2aa7bd : 0x4cc3d9);
    k.add("ring:metal", x, 6.2, z, s * 1.05, s * 1.5, s * 1.05, 0, 0, 0, 0xe08a3c);
    k.add("cyl:metal", x, 6.2 + s * 0.9, z, 0.05, s * 1.1, 0.05, 0, 0, 0, 0x5c6b78);
    k.add("ball:glow", x, 6.2 + s * 1.45, z, 0.2, undefined, undefined, 0, 0, 0, i % 2 ? 0xff5fa8 : CYAN);
  });
  for (const s of [-1, 1]) { k.tube([[s * 1.1, E + 4.6, 0], [s * 1.7, E + 5.6, 0], [s * 1.5, E + 6.3, 0.1]], 0.07, "metal", 0x5c6b78); k.add("ball:glow", s * 1.5, E + 6.35, 0.1, 0.42, undefined, undefined, 0, 0, 0, s > 0 ? CYAN : 0xff5fa8); }
  // Snowy pines and the landing
  for (let i = 0; i < 46; i++) { const a = k.r() * PI * 2; const r = k.between(6.3, 7.2); const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]; const y = eggheadH(x, z); if (y < 1.6) continue; const s = k.between(0.6, 1.1); for (let q = 0; q < 3; q++) { k.add("cone:leaf", x, y + s * (0.4 + q * 0.32), z, s * (0.72 - q * 0.17), s * 0.55, s * (0.72 - q * 0.17), 0, q, 0, 0x2f6b5b); k.add("cone:soft", x, y + s * (0.5 + q * 0.32), z, s * (0.56 - q * 0.15), s * 0.4, s * (0.56 - q * 0.15), 0, q, 0, 0xf6fbff); } }
  k.pier(-1.2, 7.3, -0.15, 2.4, 0.9); k.boat(1.4, 9.0, 1.2, 1.15, { hull: 0xe9eef3, sail: 0x59cfe0 });
  k.lamp(0, 7.2, 5.2, 18, 0x66e8ff, 7); k.lamp(-4.8, 4, 4.8, 12, 0x66e8ff, 6); k.lamp(4.8, 4, 4.8, 12, 0xffb45a, 6); k.lamp(0, 3.4, 6.6, 10, 0xffb45a, 5);
}

/* ---------------------------------------------------------------------- Wano */
ground("isle-wano", {
  rock: ".50, .41, .36", top: ".33, .48, .15", sand: ".84, .74, .54",
  extra: "float fj = length(wp.xz - vec2(-2.6, -2.6)); float hi = smoothstep(4.7, 3.9, fj); c = mix(c, vec3(.27, .31, .47) * mix(.7, 1.25, fbm(vec3(wp.xz * 2.2, wp.y * .5))), hi * smoothstep(3.9, 5.2, y)); c = mix(c, vec3(.97, .98, 1.), hi * smoothstep(-.35, .35, y - 9.2 + 2.6 * (fbm(vec3(atan(wp.z + 2.6, wp.x + 2.6) * 3.2, 1., 4.)) - .5) * 1.6));",
});
const wanoH = (() => {
  const c = coast(8.7, 2.6, 1.15);
  return (x, z) => {
    const d = c(x, z);
    const fj = Math.hypot(x + 2.6, z + 2.6);
    const cone = fj < 5.2 ? 9.6 * (1 - fj / 5.2) ** 1.55 : 0;
    const top = 3.0 + 0.35 * (fbm(x * 0.6, z * 0.6) - 0.5);
    let y = beach(d) + (top - 0.4) * step(d, 0.65, 1.75);
    const ridge = 1 + 0.07 * step(fj, 0.7, 2.2) * Math.sin(Math.atan2(z + 2.6, x + 2.6) * 9 + fj);
    y += Math.min(cone * ridge, 8.7 + 0.1 * Math.sin(x * 4 + z * 3)) * step(d, 0.9, 2.2);
    // River bed running to the front falls
    const river = Math.exp(-(((x - 0.6 - 0.8 * Math.sin(z * 0.6)) / 0.6) ** 2)) * step(z, 0.2, 1.2);
    return y - (d > 1 ? river * 0.45 : 0);
  };
})();
const SAKURA = [0xffb9d2, 0xff9dc2, 0xffd3e2, 0xf583ae, 0xe86a9c];
function wano(k) {
  k.land(wanoH, "isle-wano");
  // Falls: the river over the front, and two springs from the cliffs
  for (let i = 0; i < 22; i++) { const z = 1.3 + i * 0.25; const x = 0.6 + 0.8 * Math.sin(z * 0.6); const y = wanoH(x + 0.9, z); if (y > 2.4) k.add("cyl:canal", x, 2.86, z, 1.25, 0.05, 1.25); }
  const cascade = (a, w) => {
    const pts = []; for (let r = 5.2; r < 9.6; r += 0.05) { const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]; const y = wanoH(x, z); if (y < 0.05) break; pts.push([x, y, z]); }
    pts.slice(1).forEach((p, i) => { const q = pts[i]; const dy = q[1] - p[1]; const L = Math.hypot(p[0] - q[0], dy, p[2] - q[2]); k.frame((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 0.1, (p[2] + q[2]) / 2, PI / 2 - a); k.add("box:fall", 0, 0, 0.06, w, 0.14, L * 1.25, Math.atan2(dy, 0.05), 0, 0); k.frame(0, 0, 0); });
    const e = pts[pts.length - 1];
    for (let i = 0; i < 46; i++) k.add("ball:soft", e[0] + k.between(-w, w) * 0.62, k.between(0.02, 0.3), e[2] + k.between(-0.3, 0.35), k.between(0.12, 0.36), undefined, undefined, 0, 0, 0, 0xffffff);
  };
  cascade(1.5, 1.25); cascade(2.62, 0.7); cascade(0.62, 0.6);
  // Castle keep
  const [cx, cz] = [3.7, 0.2];
  k.frame(cx, 2.85, cz, -0.28);
  k.solid(new THREE.CylinderGeometry(1.95, 2.55, 1.3, 4).rotateY(PI / 4), "stone", 0x9b9184).applyMatrix4(new THREE.Matrix4().multiplyMatrices(k.M, new THREE.Matrix4().makeTranslation(0, 0.65, 0)));
  let y = 1.3;
  [[2.5, 0.86], [2.1, 0.8], [1.7, 0.74], [1.3, 0.68], [0.92, 0.62]].forEach(([w, h], i) => {
    k.add("box:plaster", 0, y + h / 2, 0, w, h, w, 0, 0, 0, 0xfdf6e8);
    for (const s of [-1, 1]) for (const q of [0, 1]) for (let j = 0; j <= 4; j++) { const u = ((j / 4) * 2 - 1) * (w / 2); k.add("box:wood", q ? (s * w) / 2 : u, y + h / 2, q ? u : (s * w) / 2, 0.09, h, 0.09, 0, 0, 0, 0xc3321f); }
    for (let j = 0; j < 4; j++) { const u = ((j - 1.5) / 4) * w; k.window(u, y + h * 0.45, w / 2 + 0.01, w * 0.14, h * 0.42, 0, 0.9); k.window(-w / 2 - 0.01, y + h * 0.45, u, w * 0.14, h * 0.42, PI / 2, 0.9); k.window(w / 2 + 0.01, y + h * 0.45, u, w * 0.14, h * 0.42, PI / 2, 0.9); }
    const e = w * 1.62;
    k.add("hip:tiles", 0, y + h - 0.06, 0, e, i === 4 ? 1.0 : 0.6, e, 0, 0, 0, 0x2f7a72);
    k.add("box:wood", 0, y + h - 0.03, 0, w * 1.18, 0.07, w * 1.18, 0, 0, 0, 0xc3321f);
    y += h + (i === 4 ? 0.9 : 0.34);
  });
  k.add("cyl:metal", 0, y + 0.3, 0, 0.09, 0.9, 0.09, 0, 0, 0, 0xe0a62e); for (let i = 0; i < 4; i++) k.add("ring:metal", 0, y + 0.1 + i * 0.17, 0, 0.34 - i * 0.05, 1.2, 0.34 - i * 0.05, 0, 0, 0, 0xe0a62e);
  k.frame(0, 0, 0);
  // Town, blossom, bridge
  const TOWN = [[-3.6, 3.7], [-2.4, 4.6], [-4.7, 2.6], [-1.1, 4.0], [-5.6, 1.4], [2.6, 3.9], [3.9, 3.5], [5.2, 2.7], [-2.9, 3.0], [6.2, 1.3]];
  TOWN.forEach(([x, z], i) => { const w = k.between(0.95, 1.25); k.frame(x, wanoH(x, z), z, k.between(-0.5, 0.5)); k.add("box:plaster", 0, 0.32, 0, w, 0.8, w * 0.85, 0, 0, 0, 0xf6ead4); k.add("box:wood", 0, 0.1, 0, w * 1.04, 0.3, w * 0.9, 0, 0, 0, 0x5c3a24); for (const u of [-0.28, 0, 0.28]) k.window(u * w, 0.42, w * 0.43, w * 0.18, 0.3, 0, 0.95); k.add("hip:tiles", 0, 0.68, 0, w * 1.7, 0.62, w * 1.55, 0, 0, 0, i % 3 ? 0x40566e : 0xb0402a); k.frame(0, 0, 0); });
  for (let i = 0; i < 260 && k.trees !== 30; i++) { const a = k.r() * PI * 2; const r = k.between(2, 7.4); const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]; const h = wanoH(x, z); if (h < 2.5 || h > 4.1 || Math.hypot(x - cx, z - cz) < 2.3 || Math.abs(x - 0.6) < 0.9 || TOWN.some(([p, q]) => Math.hypot(x - p, z - q) < 0.8)) continue; k.trees = (k.trees ?? 0) + 1; k.tree(x, h, z, k.between(0.85, 1.45), SAKURA, 0x4c3028); }
  const arc = Array.from({ length: 9 }, (_, i) => i / 8);
  arc.forEach((t) => { const x = -0.35 + t * 1.9; const yy = 3.0 + Math.sin(t * PI) * 0.42; k.add("box:wood", x, yy, 3.0, 0.27, 0.07, 0.62, 0, 0, Math.cos(t * PI) * 0.62, 0xc3321f); for (const s of [-0.3, 0.3]) k.add("box:wood", x, yy + 0.18, 3.0 + s, 0.06, 0.32, 0.06, 0, 0, 0, 0xc3321f); });
  // Gate standing in the shallows
  k.frame(-4.6, 0, 7.9, -0.45);
  for (const s of [-1, 1]) { k.add("cyl:wood", s * 0.85, 1.25, 0, 0.26, 2.6, 0.26, 0, 0, s * 0.05, 0xd13b22); k.add("cyl:stone", s * 0.9, 0.1, 0, 0.42, 0.3, 0.42, 0, 0, 0, 0x3a3a40); }
  k.add("box:wood", 0, 2.0, 0, 2.1, 0.18, 0.18, 0, 0, 0, 0xd13b22); k.add("box:wood", 0, 2.55, 0, 2.6, 0.22, 0.3, 0, 0, 0, 0xd13b22);
  for (const s of [-1, 1]) k.add("box:wood", s * 0.72, 2.76, 0, 1.5, 0.14, 0.42, 0, 0, s * 0.1, 0x26262e);
  k.add("box:wood", 0, 2.27, 0.02, 0.34, 0.4, 0.1, 0, 0, 0, 0x26262e);
  k.frame(0, 0, 0);
  k.pier(5.2, 6.1, 0.7, 2.2); k.boat(7.6, 6.6, 0.8, 1.2, { hull: 0x6b3322, sail: 0xf6ead4, stripe: 0xc3321f });
  k.lamp(cx, 5.2, cz + 2.4, 14); k.lamp(cx - 2, 4.2, cz + 1.8, 9); k.lamp(-3.4, 3.9, 4.4, 9); k.lamp(-1.4, 3.8, 4.9, 7, 0xff9a6a); k.lamp(-5.2, 3.9, 2.8, 7); k.lamp(3.6, 3.8, 4.4, 8); k.lamp(-4.6, 1.2, 8.4, 6);
}

/* ----------------------------------------------------------------------- Zou */
// A living island: the town rides on an elephant that has walked for a thousand years.
const LEGS = [[-2.9, 2.05], [-3.5, -1.6], [3.5, 1.95], [2.9, -1.8]];
const HERD = 0.42; // heading
const spin = (x, z, a = HERD) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
const zouSea = (() => { const feet = [...LEGS.map(([x, z]) => [...spin(x, z), 1.18]), [...spin(-8.35, 0.35), 0.5]]; return (x, z) => 0.03 - 0.5 * Math.max(0, Math.min(...feet.map(([a, b, r]) => Math.hypot(x - a, z - b) - r)) + (fbm(x, z) - 0.5) * 0.35); })();
function zou(k) {
  k.land(zouSea, SEA).castShadow = false;
  const turn = new THREE.Matrix4().makeRotationY(HERD);
  const body = (p) => {
    let d = blob(p, [0.2, 7.0, 0], [4.9, 2.75, 2.75]);
    d = smin(d, blob(p, [-2.9, 7.2, 0], [2.7, 2.9, 2.65]), 1.4);
    d = smin(d, blob(p, [3.5, 6.8, 0], [2.4, 2.75, 2.6]), 1.4);
    // Neck, skull, brow and cheeks
    d = smin(d, capsule(p, [-4.4, 7.8, 0], [-6.2, 8.3, 0], 2.0, 1.75), 1.0);
    d = smin(d, blob(p, [-6.7, 8.85, 0], [1.75, 1.95, 1.6]), 0.8);
    d = smin(d, blob(p, [-7.3, 9.5, 0], [0.95, 0.95, 1.05]), 0.6);
    for (const s of [-1, 1]) d = smin(d, blob(p, [-7.75, 8.5, s * 1.12], [0.42, 0.36, 0.36]), 0.35);
    d = smin(d, blob(p, [-6.9, 7.3, 0], [1.2, 1.2, 1.15]), 0.8);
    const trunk = [[-7.7, 7.9, 0], [-8.7, 6.5, 0.05], [-9.05, 4.8, 0.12], [-8.85, 3.0, 0.2], [-8.45, 1.4, 0.3], [-8.35, -0.6, 0.35]];
    for (let i = 0; i < 5; i++) d = smin(d, capsule(p, trunk[i], trunk[i + 1], 0.98 - i * 0.12, 0.86 - i * 0.12), 0.45);
    for (const [x, z] of LEGS) {
      d = smin(d, capsule(p, [x, 6.2, z * 0.86], [x * 1.0, 3.2, z], 1.42, 1.0), 0.9);
      d = smin(d, capsule(p, [x, 3.2, z], [x, -1, z], 0.98, 1.14), 0.5);
    }
    return d;
  };
  const hide = k.mesh(sculpt(body, [-10.4, -0.8, -4.7], [6.6, 11.2, 4.7], 0.085), surface(0xa79a8d, "hide", { rough: 0.92 }));
  hide.applyMatrix4(turn);
  // Ears: broad thin sheets with a scalloped hem, swung away from the neck
  for (const s of [-1, 1]) {
    const ear = sculpt((p) => {
      const hem = 1 + 0.05 * Math.sin(Math.atan2(p.y, p.x) * 9) * step(-p.y, -0.5, 1);
      const rim = Math.hypot((p.x - 0.25 * p.y * 0.4) / 1.75, p.y / (p.y > 0 ? 1.75 : 2.5)) / hem;
      const sheet = Math.abs(p.z - 0.16 * Math.sin(p.y * 1.9 + p.x * 1.2) - 0.09 * p.x * p.x) - 0.15 * (1.25 - rim);
      return Math.max(sheet, (rim - 1) * 1.3);
    }, [-2.4, -2.9, -0.8], [2.4, 2.2, 1.2], 0.07);
    const m = k.mesh(ear, surface(0x9c8a7e, "hide", { rough: 0.94 }));
    m.position.set(-4.75, 8.15, s * 2.65);
    m.rotation.y = s * -0.62;
    m.applyMatrix4(turn);
  }
  const placed = (g, mat, color) => { const m = k.solid(g, mat, color); m.applyMatrix4(turn); return m; };
  const tube = (pts, r, mat, color, taper) => k.tube(pts, r, mat, color, false, taper).applyMatrix4(turn);
  for (const s of [-1, 1]) {
    tube([[-7.3, 7.0, s * 0.85], [-8.3, 5.7, s * 1.25], [-9.5, 5.2, s * 1.3], [-10.4, 5.7, s * 1.15]], 0.27, "gloss", 0xf7ead0, 0.12);
    const eye = placed(new THREE.SphereGeometry(0.21, 20, 14), "gloss", 0x14100e); eye.position.applyMatrix4(turn); eye.position.add(V(-7.98, 8.5, s * 1.32).applyMatrix4(turn));
    for (const [x, z] of LEGS) if (Math.sign(z) === s) for (let i = 0; i < 3; i++) { const a = PI + (i - 1) * 0.55; const n = placed(new THREE.SphereGeometry(0.26, 16, 12), "stone", 0xd8ccb8); n.position.copy(V(x + Math.cos(a) * 1.08, 0.28, z + Math.sin(a) * 1.08).applyMatrix4(turn)); }
  }
  tube([[5.7, 7.4, 0], [6.5, 6.2, 0.1], [6.6, 4.4, 0.25], [6.35, 3.3, 0.3]], 0.2, "hide", 0xa79a8d, 0.4);
  // Green back: moss, forest, town, and the whale tree
  const back = (x, z) => 7.9 + 2.55 * Math.sqrt(Math.max(0, 1 - ((x - 0.4) / 4.9) ** 2 - (z / 2.75) ** 2));
  const turf = k.solid(sculpt((p) => blob(p, [0.4, 7.9, 0], [4.75, 2.52 + 0.14 * Math.sin(p.x * 3) * Math.sin(p.z * 4), 2.6]) , [-5, 8.2, -3.2], [6, 11.2, 3.2], 0.1), "leaf", 0x5f8f2f);
  turf.applyMatrix4(turn);
  const GREEN = [0x74a83a, 0x5c9330, 0x8dbb49, 0x47792a, 0x34621f];
  const put = (x, z) => { const [a, b] = spin(x, z); return [a, back(x, z), b]; };
  const whale = [-0.3, -0.35];
  const HUTS = [[2.0, 1.05], [3.0, 0.7], [1.25, 1.65], [2.5, 1.75], [-1.75, 1.5], [-2.7, 0.9], [3.7, 0.1], [0.3, 1.8]];
  HUTS.forEach(([x, z], i) => { const [a, y, b] = put(x, z); k.house(a, y - 0.12, b, HERD + k.between(-0.3, 0.3), { w: 0.74, h: 0.62, d: 0.66, wall: k.pick([0xf4e3c1, 0xecd3a8]), roof: [0xd9653b, 0xe0a53a, 0xb9462f][i % 3], pitch: 0.85 }); k.lamp(a, y + 0.4, b + 0.9, 3.2, 0xffa040, 2.6); });
  for (let i = 0; i < 150; i++) {
    const a = k.r() * PI * 2; const q = Math.sqrt(k.r()) * 0.97; const [x, z] = [0.4 + Math.cos(a) * q * 4.7, Math.sin(a) * q * 2.6];
    if (Math.hypot(x - whale[0], z - whale[1]) < 1.0 || HUTS.some(([p, r]) => Math.hypot(x - p, z - r) < 0.52) || (z > 0.4 && Math.abs(x - 0.5) < 0.5)) continue;
    const [px, y, pz] = put(x, z); const s = q > 0.8 ? k.between(0.32, 0.55) : k.between(0.55, 0.95);
    k.canopy(px, y + s * 0.35, pz, s * 0.62, s * 0.55, s * 0.62, GREEN, 60, s * 0.3);
  }
  const [wx, wy, wz] = put(...whale);
  k.tube([[wx, wy - 0.3, wz], [wx + 0.1, wy + 1.0, wz], [wx, wy + 1.9, wz]], 0.36, "wood", 0x6d4a2e, false, 0.75);
  const W = wy + 2.6;
  const local = (x, y, z, r, n, s = 0.3) => { const [a, b] = spin(x, z); k.canopy(wx + a, W + y, wz + b, ...r, GREEN, n, s); };
  local(-1.1, 0.12, 0, [1.4, 1.25, 1.15], 900); local(0.25, 0, 0, [1.35, 1.05, 1.0], 700); local(1.35, 0.15, 0, [0.95, 0.6, 0.62], 380); local(2.2, 0.55, 0, [0.6, 0.38, 0.4], 220, 0.24); local(2.7, 1.05, 0.42, [0.42, 0.2, 0.6], 170, 0.22); local(2.7, 1.05, -0.42, [0.42, 0.2, 0.6], 170, 0.22); local(-0.6, -0.55, 1.0, [0.55, 0.16, 0.42], 150, 0.22);
  { const [a, b] = spin(-1.75, 1.13); k.add("ball:gloss", wx + a, W + 0.1, wz + b, 0.26, undefined, undefined, 0, 0, 0, 0x15110f); }
  // Rain runs off the flank
  const flank = []; for (let t = 0; t <= 1; t += 0.05) { const z = 1.5 + 1.42 * Math.sin((t * PI) / 2); flank.push([0.5, t < 0.05 ? back(0.5, z) + 0.05 : 7.0 + 2.95 * Math.cos((t * PI) / 2) + 0.02, z]); }
  flank.slice(1).forEach((p, i) => { const q = flank[i]; const [a, b] = spin(0.5, (p[2] + q[2]) / 2); k.frame(a, (p[1] + q[1]) / 2, b, HERD); k.add("box:fall", 0, 0, 0, 0.55, 0.1, Math.hypot(p[1] - q[1], p[2] - q[2]) * 1.3, Math.atan2(q[1] - p[1], p[2] - q[2]), 0, 0); k.frame(0, 0, 0); });
  { const [a, b] = spin(0.5, 2.95); for (let i = 0; i < 13; i++) k.add("box:fall", a, 6.9 - i * 0.54, b, 0.5 - i * 0.008, 0.6, 0.07, 0, HERD, 0); for (let i = 0; i < 34; i++) k.add("ball:soft", a + k.between(-0.5, 0.5), k.between(0, 0.3), b + k.between(-0.2, 0.3), k.between(0.12, 0.34), undefined, undefined, 0, 0, 0, 0xffffff); }
  k.lamp(wx, wy + 0.8, wz + 1.8, 9, 0xffa040, 4);
}

/* --------------------------------------------------------------------- Elbaf */
ground("isle-elbaf", { rock: ".40, .42, .47", top: ".34, .47, .14", sand: ".78, .72, .58", extra: "c = mix(c, vec3(.96, .98, 1.), smoothstep(3.3, 4.1, y + (n1 - .5) * 1.6) * smoothstep(.35, .6, vN.y + (n2 - .5) * .3));" });
const elbafH = (() => {
  const c = coast(8.8, 0.4, 1.25);
  const peaks = [[-5.4, -2.4, 6.2, 2.6], [-6.4, 0.6, 3.6, 1.7], [5.6, -2.6, 6.8, 2.7], [6.6, 0.3, 4.1, 1.8], [-3.0, -5.2, 5.0, 2.4], [3.2, -5.4, 5.4, 2.4]];
  return (x, z) => {
    const d = c(x, z);
    let y = beach(d) + 0.75 * step(d, 0.7, 1.6) + (d > 0.6 ? 0.45 * (fbm(x * 0.7, z * 0.7) - 0.4) : 0);
    for (const [px, pz, h, r] of peaks) { const q = Math.hypot(x - px, z - pz); const rough = 1 + 0.5 * (fbm(x * 1.3 + px, z * 1.3) - 0.5) + 0.14 * Math.sin(Math.atan2(z - pz, x - px) * 5 + px); y += h * Math.max(0, 1 - q / (r * rough)) ** 1.15 * step(d, 0.1, 1.0); }
    return y;
  };
})();
function elbaf(k) {
  k.land(elbafH, "isle-elbaf");
  // Adam, the treasure tree
  const T = [0, -1.4];
  const roots = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * PI * 2 + 0.25; const r = 3.0 + 0.7 * Math.sin(i * 2.3); return [[T[0] + Math.cos(a) * 0.7, 2.9, T[1] + Math.sin(a) * 0.7], [T[0] + Math.cos(a) * r * 0.62, 1.55, T[1] + Math.sin(a) * r * 0.62], [T[0] + Math.cos(a + 0.18) * r, 0.7, T[1] + Math.sin(a + 0.18) * r]]; });
  const LIMBS = [[0.2, 3.7, 9.4, 2.2], [1.15, 2.9, 8.4, 1.9], [2.05, 3.2, 9.0, 2.0], [3.0, 3.9, 9.9, 2.2], [4.1, 3.0, 11.2, 2.1], [5.3, 3.1, 11.4, 2.1], [0, 0, 13.3, 2.5]];
  const bark = (p) => {
    const twist = 0.13 * Math.sin(Math.atan2(p.z - T[1], p.x - T[0]) * 7 + p.y * 0.7);
    let d = capsule(p, [T[0], 0.8, T[1]], [T[0] - 0.1, 5.4, T[1]], 1.85, 1.25) + twist;
    d = smin(d, capsule(p, [T[0] - 0.1, 5.4, T[1]], [T[0], 11.6, T[1]], 1.25, 0.55) + twist * 0.5, 0.5);
    for (const [a, b, c] of roots) { d = smin(d, capsule(p, a, b, 0.8, 0.52), 0.6); d = smin(d, capsule(p, b, c, 0.52, 0.2), 0.35); }
    for (const [a, r, y] of LIMBS) if (r) { const m = [T[0] + Math.cos(a) * r * 0.55, y - 1.35, T[1] + Math.sin(a) * r * 0.55]; d = smin(d, capsule(p, [T[0], y - 3.2, T[1]], m, 0.72, 0.42), 0.55); d = smin(d, capsule(p, m, [T[0] + Math.cos(a) * r, y - 0.2, T[1] + Math.sin(a) * r], 0.42, 0.2), 0.3); }
    return d;
  };
  k.mesh(sculpt(bark, [-4.8, 0.2, -6.2], [4.8, 12.6, 3.4], 0.095), surface(0xa8794f, "bark", { rough: 0.95 }));
  const LEAF = [0x86b83c, 0x6ba335, 0xa6cc55, 0x528a2c, 0x3b6d22];
  for (const [a, r, y, s] of LIMBS) {
    const [x, z] = [T[0] + Math.cos(a) * r, T[1] + Math.sin(a) * r];
    k.canopy(x, y, z, s, s * 0.44, s, LEAF, 1500, 0.42);
    for (let i = 0; i < 6; i++) { const b = (i / 6) * PI * 2 + a; k.canopy(x + Math.cos(b) * s * 0.72, y - 0.12 + k.between(-0.15, 0.35), z + Math.sin(b) * s * 0.72, s * 0.46, s * 0.3, s * 0.46, LEAF, 330, 0.38); }
    k.canopy(x, y + s * 0.34, z, s * 0.62, s * 0.3, s * 0.62, LEAF, 520, 0.4);
  }
  // Clouds caught in the branches
  for (const [x, y, z, s] of [[-4.6, 7.4, 0.6, 1.3], [-5.3, 7.2, 0.4, 0.9], [-3.9, 7.2, 1.0, 0.9], [4.4, 7.0, 0.8, 1.2], [5.1, 7.15, 0.5, 0.9], [3.7, 6.9, 1.1, 0.8]]) k.add("puff:soft", x, y, z, s * 1.5, s * 0.7, s, 0, x, 0, 0xffffff);
  // Longhouses
  const hall = (x, z, ry, s, roof, wall = 0x9a6236) => {
    const y = elbafH(x, z) - 0.08;
    k.frame(x, y, z, ry);
    k.add("box:wood", 0, 0.32 * s, 0, 1.15 * s, 0.8 * s, 1.9 * s, 0, 0, 0, wall);
    k.add("gable:tiles", 0, 0.6 * s, 0, 1.75 * s, 1.35 * s, 2.15 * s, 0, 0, 0, roof);
    k.add("gable:wood", 0, 0.62 * s, 0, 1.35 * s, 1.1 * s, 2.2 * s, 0, 0, 0, 0xc48a4e);
    for (const e of [-1, 1]) for (const q of [-1, 1]) { k.add("box:wood", q * 0.42 * s, 1.36 * s, e * 1.12 * s, 0.1 * s, 1.75 * s, 0.09 * s, 0, 0, q * 0.575, 0x6b3a20); k.add("ball:metal", -q * 0.14 * s, 2.14 * s, e * 1.12 * s, 0.13 * s, undefined, undefined, 0, 0, 0, 0xd9a032); }
    k.add(k.night ? "arch:glow" : "arch:wood", 0, 0, 0.96 * s, 0.42 * s, 0.56 * s, 0.06, 0, 0, 0, k.night ? 0xffa23a : 0x4a2a18);
    for (let i = 0; i < 5; i++) for (const q of [-1, 1]) { k.add("cyl:gloss", q * 0.6 * s, 0.38 * s, (i - 2) * 0.36 * s, 0.3 * s, 0.06, 0.3 * s, 0, 0, PI / 2, [0xc9402a, 0x2d6fa3, 0xe3ae3a][i % 3]); k.add("ball:metal", q * 0.63 * s, 0.38 * s, (i - 2) * 0.36 * s, 0.09 * s, undefined, undefined, 0, 0, 0, 0xe8d5a0); }
    k.frame(0, 0, 0);
    k.lamp(x + Math.sin(ry) * 1.6 * s, y + 0.7, z + Math.cos(ry) * 1.6 * s, 6);
  };
  hall(0.2, 3.9, 0.12, 1.35, 0xb9432c); hall(-3.4, 3.5, 0.55, 1.0, 0x3b6e8f); hall(3.7, 3.6, -0.5, 1.0, 0x3b6e8f); hall(-5.3, 3.3, 0.95, 0.8, 0xc98a35); hall(5.7, 3.0, -0.85, 0.8, 0xb9432c); hall(-1.9, 5.5, 0.5, 0.75, 0xc98a35); hall(2.4, 5.6, -0.45, 0.75, 0xc98a35);
  for (let i = 0; i < 90; i++) { const a = k.r() * PI * 2; const r = k.between(3.4, 7.8); const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]; const y = elbafH(x, z); if (y < 0.7 || y > 3.0 || (z > 1.8 && Math.abs(x) < 6 && r < 6.6)) continue; const s = k.between(0.6, 1.15); k.add("cyl:wood", x, y + 0.15, z, 0.1, 0.4, 0.1, 0, 0, 0, 0x4b3220); for (let q = 0; q < 4; q++) k.add("cone:leaf", x, y + s * (0.42 + q * 0.27), z, s * (0.74 - q * 0.15), s * 0.52, s * (0.74 - q * 0.15), 0, q, 0, k.pick([0x2c5f3c, 0x376f43, 0x24503a])); }
  k.pier(0.4, 7.0, 0.05, 2.4, 0.85);
  k.boat(-2.4, 8.7, 1.35, 1.75, { hull: 0x7a4223, sail: 0xf8efdc, stripe: 0xc9402a, prow: true });
  k.boat(4.3, 8.3, -1.2, 1.35, { hull: 0x7a4223, sail: 0xf8efdc, stripe: 0x2d6fa3, prow: true });
  k.lamp(0, 3.4, 1.6, 10, 0xffa040, 6); k.lamp(-2.8, 7, 1.6, 6, 0xbfe07a, 5); k.lamp(2.8, 7, 1.6, 6, 0xbfe07a, 5);
}

export const FIRST_VOYAGE = { water7: [water7, 11, water7H], egghead: [egghead, 5, eggheadH], wano: [wano, 29, wanoH], zou: [zou, 17, zouSea], elbaf: [elbaf, 8, elbafH] };
