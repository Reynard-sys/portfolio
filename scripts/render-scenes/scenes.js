// The places behind the portfolio's sections, modelled in metres.
import * as THREE from "three";
import { Kit, box, foliage, leafGeometry, shiftCamera, skyDome, surface } from "./kit.js";
import { ISLES } from "./islands.js";

const W = 1920;
const H = 2300;
const PI = Math.PI;
const FLOWERS = [0xb5243c, 0xd4607a, 0xe8d8d0, 0xc23a5a];
const GREENS = [0x4d7a24, 0x6a9430, 0x3b6420, 0x82a83a, 0x2f5420];

function world(sky, fog) {
  const scene = new THREE.Scene();
  scene.add(skyDome(sky));
  const skyScene = new THREE.Scene().add(skyDome({ ...sky, sunGlow: (sky.sunGlow ?? 1) * 0.5 }));
  if (fog) scene.fog = new THREE.FogExp2(fog[0], fog[1]);
  return { scene, skyScene };
}
function lamp(scene, x, y, z, color, power, distance = 9) {
  const l = new THREE.PointLight(color, power, distance, 1.8);
  l.position.set(x, y, z);
  scene.add(l);
}

/* ------------------------------------------------------------------ Old town */
const COBBLES = [0x8f857a, 0x857d75, 0x9a8f80, 0x7a746f, 0x8f8270, 0xa39785];
function cobbles(kit, x0, x1, z0, z1, wrap) {
  const sw = 0.16;
  const sd = 1.6 / 12;
  const cols = Math.round((x1 - x0) / sw);
  const rows = Math.round((z1 - z0) / sd);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = x0 + (i + 0.5 + (j % 2) * 0.5) * sw;
      const z = z0 + (j + 0.5) * sd;
      const gutter = !wrap && Math.abs(Math.abs(x) - 1.75) < 0.15;
      const a = [kit.between(-0.012, 0.012) - (gutter ? 0.02 : 0), kit.between(0.93, 0.985), kit.between(0.92, 0.985), kit.between(-0.06, 0.06), kit.between(-0.05, 0.05), kit.between(-0.05, 0.05), gutter ? 0x5f5a58 : kit.pick(COBBLES)];
      const place = (dx, dz) => kit.put("cobble", x + dx, -0.05 + a[0], z + dz, sw * a[1], 0.1, sd * a[2], a[3], a[4], a[5], a[6]);
      place(0, 0);
      if (wrap) for (const dx of [-wrap, 0, wrap]) for (const dz of [-wrap, 0, wrap]) if ((dx || dz) && Math.abs(x + dx - (x0 + x1) / 2) < wrap * 0.75 && Math.abs(z + dz - (z0 + z1) / 2) < wrap * 0.75) place(dx, dz);
    }
}
function townKit(scene, seed) {
  const kit = new Kit(scene, seed);
  const tile = new THREE.CylinderGeometry(0.1, 0.125, 0.4, 8, 1, true, -PI / 2, PI);
  return kit
    .part("cobble", box(0.13, 2), surface(0xffffff, "stone", { rough: 0.78 }))
    .part("wall", new THREE.BoxGeometry(1, 1, 1), surface(0xffffff, "plaster", { rough: 0.93 }))
    .part("beamX", box(0.09), surface(0xffffff, "wood", { axis: "x", rough: 0.72 }))
    .part("beamY", box(0.09), surface(0xffffff, "wood", { axis: "y", rough: 0.72 }))
    .part("block", box(0.09, 3), surface(0xffffff, "stone", { rough: 0.9 }))
    .part("tile", tile, surface(0xffffff, "stone", { rough: 0.82, side: THREE.DoubleSide }))
    .part("glass", new THREE.BoxGeometry(1, 1, 1), surface(0x18222c, "plain", { rough: 0.06, metal: 0.2, envMapIntensity: 4 }))
    .part("lit", new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 1.15, 0.36) }))
    .part("metal", box(0.12), surface(0x24211f, "metal", { rough: 0.5, metal: 0.8 }))
    .part("leaf", leafGeometry(0.5, 0.25, 3), surface(0xffffff, "leaf", { rough: 0.55, side: THREE.DoubleSide, thin: 1 }))
    .part("petal", new THREE.IcosahedronGeometry(0.5, 1), surface(0xffffff, "leaf", { rough: 0.7, thin: 0.6 }));
}
const OAK = [0x5a3a22, 0x4e321e, 0x664327];

/** Half-timbered house: local x runs along the street, z faces it. */
function house(kit, { x, z, ry, w, floors, wall, roof, gable, night, depth = 5 }) {
  kit.frame(x, 0, z, ry);
  const oak = () => kit.pick(OAK);
  const fh = 2.55;
  const g = 0.55;
  kit.put("wall", 0, 1.5, -depth / 2, w, 3, depth, 0, 0, 0, wall);
  for (let row = 0; row < 3; row++) for (let i = 0; i < w / 0.42; i++) kit.put("block", -w / 2 + 0.21 + i * 0.42 + (row % 2) * 0.1 - 0.05, 0.1 + row * 0.22, 0.03, 0.41, 0.21, 0.16, 0, 0, 0, kit.pick([0x9b9084, 0x877d74, 0xada192, 0x7a736d]));
  const bays = Math.max(2, Math.round(w / 1.9));
  for (let f = 0; f < floors; f++) {
    const y = f * fh;
    const out = f * 0.16;
    if (f) kit.put("wall", 0, y + fh / 2 + 0.2, -depth / 2 + out / 2, w, fh, depth + out, 0, 0, 0, wall);
    // Sill and head beams, joist ends beneath the overhang
    if (f) {
      kit.put("beamX", 0, y + 0.32, out + 0.03, w + 0.08, 0.22, 0.16, 0, 0, 0, oak());
      for (let i = 0; i <= w / 0.55; i++) kit.put("block", -w / 2 + 0.1 + i * 0.55, y + 0.13, out - 0.02, 0.15, 0.16, 0.22, 0, 0, 0, 0x4a2f1c);
    }
    kit.put("beamX", 0, y + fh + 0.02 + (f ? 0.1 : 0), out + 0.02, w + 0.04, 0.17, 0.13, 0, 0, 0, oak());
    for (let i = 0; i <= bays; i++) {
      const bx = -w / 2 + 0.09 + (i * (w - 0.18)) / bays;
      const y0 = f ? y + 0.4 : 0.7;
      const y1 = y + fh;
      kit.put("beamY", bx, (y0 + y1) / 2, out + 0.015, 0.17, y1 - y0, 0.13, 0, 0, 0, oak());
      if (f && (i === 0 || i === bays)) kit.put("beamY", bx + (i ? -0.32 : 0.32), y + 0.95, out + 0.005, 0.13, 1.25, 0.11, 0, 0, i ? -0.5 : 0.5, oak());
    }
    for (let i = 0; i < bays; i++) {
      const bx = -w / 2 + 0.09 + ((i + 0.5) * (w - 0.18)) / bays;
      const door = !f && i === 1;
      const ww = 0.78;
      const wh = door ? 2.05 : 1.12;
      const wy = door ? 1.05 : y + (f ? 1.5 : 1.55);
      const lit = night && !door && kit.r() < 0.68;
      if (door) {
        for (let k = 0; k < 5; k++) kit.put("beamY", bx - 0.36 + k * 0.18, wy, out + 0.02, 0.172, 2.05, 0.06, 0, 0, 0, 0x3d5a55);
        kit.put("metal", bx + 0.3, 1.0, out + 0.09, 0.05, 0.14, 0.05);
      } else {
        kit.put(lit ? "lit" : "glass", bx, wy, out + 0.0, ww, wh, 0.03);
        for (const dx of [0]) kit.put("beamY", bx + dx, wy, out + 0.035, 0.045, wh, 0.045, 0, 0, 0, 0xe9dfcb);
        for (const dy of [-0.19, 0.19]) kit.put("beamX", bx, wy + dy, out + 0.035, ww, 0.035, 0.04, 0, 0, 0, 0xe9dfcb);
      }
      for (const s of [-1, 1]) kit.put("beamY", bx + s * (ww / 2 + 0.05), wy, out + 0.05, 0.11, wh + 0.16, 0.13, 0, 0, 0, oak());
      kit.put("beamX", bx, wy + wh / 2 + 0.06, out + 0.06, ww + 0.26, 0.12, 0.15, 0, 0, 0, oak());
      if (!door) kit.put("beamX", bx, wy - wh / 2 - 0.06, out + 0.09, ww + 0.3, 0.09, 0.22, 0, 0, 0, oak());
      if (f) {
        for (const s of [-1, 1]) {
          const sx = bx + s * (ww / 2 + 0.31);
          for (const e of [-0.19, 0.19]) kit.put("beamY", sx + e, wy, out + 0.09, 0.05, wh, 0.05, 0, 0, 0, 0x6e2f22);
          for (let k = 0; k < 11; k++) kit.put("beamX", sx, wy - wh / 2 + 0.06 + k * 0.1, out + 0.085, 0.36, 0.085, 0.016, 0.5, 0, 0, 0x7a3626);
        }
        const by = wy - wh / 2 - 0.2;
        kit.put("beamX", bx, by, out + 0.24, ww + 0.36, 0.2, 0.22, 0, 0, 0, 0x5d3a22);
        for (let k = 0; k < 110; k++) kit.put("leaf", bx + kit.between(-0.58, 0.58), by + kit.between(0.04, 0.22), out + 0.24 + kit.between(-0.1, 0.14), kit.between(0.08, 0.17), undefined, undefined, kit.between(-0.3, 2.3), kit.between(-1.4, 1.4), 0, kit.pick(GREENS));
        const hue = kit.pick(FLOWERS);
        for (let k = 0; k < 42; k++) kit.put("petal", bx + kit.between(-0.58, 0.58), by + kit.between(0.1, 0.3), out + 0.26 + kit.between(-0.08, 0.16), kit.between(0.045, 0.085), undefined, undefined, 0, 0, 0, kit.r() < 0.7 ? hue : kit.pick(FLOWERS));
      }
    }
  }
  // Roof, tile by tile
  const top = floors * fh + 0.18;
  const over = (floors - 1) * 0.16;
  const hue = roof === "red" ? [0x9c3d2a, 0xb04a30, 0x8a3324, 0xbd5a38] : [0xb8622f, 0xc87440, 0xa65328, 0xd08650];
  const slope = (len, run, rise, place) => {
    const L = Math.hypot(run, rise);
    const rows = Math.ceil(L / 0.32);
    for (let r = 0; r < rows; r++) for (let i = 0; i < len / 0.235; i++) place(-len / 2 + 0.12 + i * 0.235, (r + 0.4) / rows, kit.between(-0.03, 0.03));
  };
  if (gable) {
    const half = w / 2 + 0.35;
    const rise = half * 1.25;
    const geo = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, (w / 2) * 1.25)]);
    const m = kit.mesh(new THREE.ExtrudeGeometry(geo, { depth: depth, bevelEnabled: false }), kit.parts.wall.gable ?? (kit.parts.wall.gable = surface(wall, "plaster", { rough: 0.93 })));
    m.geometry.translate(0, top, -depth + over);
    m.applyMatrix4(kit.M);
    const ang = Math.atan2(rise, half);
    for (const s of [-1, 1]) {
      slope(depth + 0.7, half, rise, (u, t, j) => kit.put("tile", s * (half - t * half) , top - 0.3 + t * rise + 0.12, over + 0.35 - (depth + 0.7) / 2 + u, 1, 1.05, 0.8, 0, s > 0 ? PI / 2 : -PI / 2, 0, kit.pick(hue)) || fixTile(kit, ang, j));
      kit.put("beamY", (s * half) / 2, top - 0.3 + rise / 2 - 0.02, over + 0.3, 0.2, Math.hypot(half, rise), 0.1, 0, 0, s * (PI / 2 - ang), 0x6b4428);
    }
    kit.put("beamY", 0, top + (w / 2) * 0.6, over + 0.03, 0.17, (w / 2) * 1.2, 0.13, 0, 0, 0, 0x5a3a22);
    kit.put("beamX", 0, top + (w / 2) * 0.45, over + 0.03, w * 0.6, 0.16, 0.13, 0, 0, 0, 0x5a3a22);
    for (const s of [-1, 1]) kit.put("beamY", s * w * 0.14, top + w * 0.1, over + 0.025, 0.13, w * 0.24, 0.11, 0, 0, s * 0.65, 0x5a3a22);
  } else {
    const run = depth / 2 + 0.5;
    const rise = run * 1.15;
    const ang = Math.atan2(rise, run);
    slope(w + 0.4, run, rise, (u, t, j) => { kit.put("tile", u, top - 0.2 + t * rise + 0.08, over + 0.5 - t * run, 1, 1.05, 0.8, 0, 0, 0, kit.pick(hue)); fixTile(kit, ang, j); });
    kit.put("beamX", 0, top - 0.16, over + 0.45, w + 0.4, 0.14, 0.12, 0, 0, 0, 0x5a3a22);
    kit.put("wall", 0, top + rise / 2 - 0.4, -depth / 2 + over - 0.3, w - 0.1, rise * 0.9, 0.2, 0, 0, 0, wall);
  }
}
/** Lay the last tile down on its slope: tilt about its own horizontal axis. */
function fixTile(kit, ang, j) {
  const last = kit.lists.tile.at(-1);
  last[0].multiply(new THREE.Matrix4().makeRotationX(-(PI / 2 - ang) + j * 0.6)).multiply(new THREE.Matrix4().makeRotationY(j));
}

function gate(kit, z) {
  kit.frame(0, 0, z);
  const R = 1.9;
  const spring = 2.1;
  const stones = [0xc9b796, 0xb7a583, 0xd6c6a6, 0xa8977a, 0xc0a988];
  for (let r = 0; r < 24; r++)
    for (let i = -9; i < 9; i++) {
      const x = i * 0.56 + (r % 2) * 0.28 + 0.14;
      const y = 0.13 + r * 0.26;
      const inside = Math.abs(x) < R + 0.12 && (y < spring || Math.hypot(x, y - spring) < R + 0.22);
      if (!inside) kit.put("block", x, y, 0, 0.55, 0.255, 1 + kit.between(-0.04, 0.05), 0, 0, 0, kit.pick(stones));
    }
  for (let i = 0; i <= 18; i++) { const a = (i / 18) * PI; kit.put("block", Math.cos(a) * (R + 0.12), spring + Math.sin(a) * (R + 0.12), 0.05, 0.46, 0.34, 1.15, 0, 0, a, 0x9a8468); }
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) kit.put("block", s * (R + 0.12), 0.13 + i * 0.26, 0.05, 0.46, 0.25, 1.15, 0, 0, 0, 0x9a8468);
  for (let r = 0; r < 7; r++) for (let i = 0; i < 46; i++) { kit.put("tile", -5.3 + i * 0.235, 6.3 + r * 0.22, 0.9 - r * 0.24, 1, 1.05, 0.8, 0, 0, 0, kit.pick([0xa9472e, 0xb9573a, 0x953c28])); fixTile(kit, 0.75, kit.between(-0.03, 0.03)); }
  kit.put("beamX", 0, 6.2, 0.75, 10.6, 0.18, 0.2, 0, 0, 0, 0x5a3a22);
}

function town(night) {
  const sun = night ? [-0.5, 0.75, 0.35] : [0.62, 0.72, 0.42];
  const { scene, skyScene } = world(
    night ? { top: "#0a1638", horizon: "#2b3f78", cloud: "#5a6da6", shade: "#17224a", cover: 0.46, sun: [0.3, 0.35, -1], sunColor: "#c9d8ff", sunGlow: 0.13, stars: 1.2, gain: 0.55 }
      : { top: "#2f7fd0", horizon: "#bfe0f2", cloud: "#ffffff", shade: "#a9bcd2", cover: 0.5, sun, gain: 1.25, sunGlow: 0.4 },
    night ? ["#22315f", 0.012] : ["#cfe4f0", 0.006]
  );
  const kit = townKit(scene, 41);
  kit.frame(0, 0, 0);
  cobbles(kit, -5.2, 5.2, -27, 2);
  const under = kit.mesh(new THREE.PlaneGeometry(80, 80), surface(0x6b5d4c, "soil", { rough: 1 }), 0, -0.022, -20);
  under.rotation.x = -PI / 2;
  const X = 4.7;
  const L = { ry: PI / 2, night };
  const R = { ry: -PI / 2, night };
  const C = [0xe9d9ba, 0xf1e6d0, 0xe2c79c, 0xf4ead8];
  house(kit, { ...L, x: -X, z: -3.2, w: 6.6, floors: 2, wall: C[1], roof: "red", gable: true });
  house(kit, { ...L, x: -X, z: -9.6, w: 5.6, floors: 2, wall: C[2], roof: "orange" });
  house(kit, { ...L, x: -X, z: -15.2, w: 5.2, floors: 2, wall: C[0], roof: "red", gable: true });
  house(kit, { ...L, x: -X, z: -20.6, w: 5, floors: 2, wall: C[3], roof: "orange" });
  house(kit, { ...R, x: X, z: -3.0, w: 6.8, floors: 2, wall: C[3], roof: "red" });
  house(kit, { ...R, x: X, z: -9.6, w: 5.8, floors: 2, wall: C[0], roof: "orange", gable: true });
  house(kit, { ...R, x: X, z: -15.4, w: 5.2, floors: 2, wall: C[1], roof: "red" });
  house(kit, { ...R, x: X, z: -20.8, w: 5, floors: 2, wall: C[2], roof: "red", gable: true });
  gate(kit, -24.5);
  // Street beyond the gate, and the bell tower
  house(kit, { x: 0, z: -38, ry: 0, w: 9, floors: 2, wall: C[1], roof: "red", gable: true, night });
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 40);
  kit.mesh(new THREE.CylinderGeometry(1.5, 1.6, 11, 40), surface(0xe3d3b8, "plaster"), 3.6, 5.5, -34);
  kit.mesh(lathe([[1.9, 0], [1.85, 0.2], [1.75, 0.9], [1.3, 1.7], [0.6, 2.3], [0.12, 2.7], [0.05, 3.6]]), surface(0xa5492f, "stone", { rough: 0.8 }), 3.6, 11, -34);
  // Lanterns, tubs and climbing plants along the walls
  kit.frame(0, 0, 0);
  for (const [x, z] of [[-4.2, -6.4], [4.2, -6.2], [-4.2, -12.4], [4.2, -12.5]]) {
    const s = Math.sign(x);
    kit.put("metal", x + s * 0.2, 2.75, z, 0.75, 0.05, 0.05);
    kit.put("metal", x - s * 0.1, 2.62, z, 0.04, 0.25, 0.04);
    kit.put(night ? "lit" : "glass", x - s * 0.1, 2.36, z, 0.17, 0.26, 0.17);
    kit.put("metal", x - s * 0.1, 2.52, z, 0.26, 0.06, 0.26);
    kit.put("metal", x - s * 0.1, 2.21, z, 0.22, 0.04, 0.22);
    if (night) lamp(scene, x - s * 0.35, 2.3, z, 0xffa040, 3.4, 10);
  }
  for (const [x, z, k] of [[-4.0, -4.9, 1], [4.0, -4.3, 1.1], [-4.0, -8.0, 0.8], [4.05, -10.4, 0.9]]) {
    kit.mesh(lathe([[0.02, 0], [0.24, 0], [0.31, 0.42], [0.34, 0.44], [0.34, 0.5], [0.28, 0.5], [0.27, 0.4], [0.02, 0.4]]), surface(0xa8593a, "stone", { rough: 0.85 }), x, 0, z).scale.setScalar(k * 1.1);
    foliage(kit, "leaf", x, 0.98 * k, z, 0.46 * k, 0.55 * k, 0.46 * k, 900, 0.15, GREENS);
    for (let i = 0; i < 70; i++) { const a = kit.r() * 6.28; kit.put("petal", x + Math.cos(a) * 0.43 * k, 0.98 * k + kit.between(-0.3, 0.5) * k, z + Math.sin(a) * 0.43 * k, kit.between(0.05, 0.09), undefined, undefined, 0, 0, 0, kit.pick(FLOWERS)); }
  }
  for (const s of [-1, 1]) for (let i = 0; i < 1900; i++) { const u = kit.r(); const y = kit.r() ** 0.8 * 4.6; kit.put("leaf", s * (X - 0.12 - kit.r() * 0.16 - (y > 2.6 ? 0.16 : 0)), y, -6.55 + (u - 0.5) * (0.9 + Math.sin(y * 2.1) * 0.35), kit.between(0.09, 0.17), undefined, undefined, kit.between(1.6, 2.6), s * -PI / 2 + kit.between(-0.7, 0.7), 0, kit.pick(GREENS)); }
  if (night) for (const z of [-3, -10, -17]) for (const s of [-1, 1]) lamp(scene, s * 3.4, 3.6, z, 0xff9a3c, 1.5, 7);
  if (night) lamp(scene, 0, 2.2, -27, 0xffa24a, 9, 12);
  kit.finish();
  return {
    width: W, height: H, scene, skyScene, camera: shiftCamera(W, H, 430, 1020, 2.15, 1.1),
    look: night
      ? { sun, sunColor: "#8fb0ff", sunPower: 0.75, sunSize: 0.03, skyColor: "#4a63b0", horizon: "#2b3a78", skyPower: 0.75, bounce: "#2a2440", fill: 0.3, env: 0.3, radius: 19, focus: [0, 1, -10], exposure: 1.05, glow: 0.35, saturation: 1.05 }
      : { sun, sunColor: "#ffe6bd", sunPower: 3.9, skyColor: "#a9cdf2", horizon: "#e2ecf2", skyPower: 1.75, bounce: "#c9ad84", fill: 0.7, env: 0.35, radius: 19, focus: [0, 1, -10], exposure: 0.78, glow: 0.08, saturation: 1.16 },
  };
}

/** Straight-down square that tiles in both directions. */
function tileJob(size, build, look) {
  const scene = new THREE.Scene();
  const { skyScene } = world({ top: "#2f7fd0", horizon: "#bfe0f2" });
  build(scene, size);
  const camera = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0.1, 50);
  camera.position.set(0, 20, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  return { width: 768, height: 768, scene, skyScene, camera, frames: 180, look: { sun: [0.62, 0.72, 0.42], sunColor: "#ffe6bd", sunPower: 3.9, skyColor: "#a9cdf2", horizon: "#e2ecf2", skyPower: 1.75, bounce: "#c9ad84", fill: 0.7, radius: size, focus: [0, 0, 0], exposure: 0.78, glow: 0, saturation: 1.16, ...look } };
}
const townGround = () =>
  tileJob(1.6, (scene, S) => {
    const kit = townKit(scene, 5);
    kit.frame(0, 0, 0);
    cobbles(kit, -S / 2, S / 2, -S / 2, S / 2, S);
    kit.mesh(new THREE.PlaneGeometry(9, 9), surface(0x6b5d4c, "soil", { rough: 1 }), 0, -0.022, 0).rotation.x = -PI / 2;
    kit.finish();
  });

/** Cut-out object on a transparent ground, seen from standing height. */
function propJob(width, height, view, build, look = {}) {
  const scene = new THREE.Scene();
  const { skyScene } = world({ top: "#2f7fd0", horizon: "#cfe4ee", sun: [0.5, 0.7, 0.6] });
  build(scene);
  const camera = new THREE.PerspectiveCamera(view.fov, width / height, 0.1, 60);
  camera.position.set(...view.from);
  camera.lookAt(...view.at);
  camera.updateMatrixWorld();
  return { width, height, scene, skyScene, camera, transparent: true, frames: 200, look: { sun: [0.55, 0.75, 0.6], sunColor: "#ffe6bd", sunPower: 3.6, skyColor: "#b4d2f0", horizon: "#e2ecf2", skyPower: 1.7, bounce: "#c9ad84", fill: 0.7, radius: 4, focus: [0, 0.6, 0], exposure: 0.8, glow: 0, saturation: 1.14, env: 0.5, ...look } };
}

function barrel(kit, { x, z, s = 1, open = true, ry = 0, hoop = 0x3a4048, staves = [0x8a5a30, 0x9c6a3a, 0x7a4c27] }) {
  const h = 0.95 * s;
  const rad = (t) => (0.31 + 0.075 * Math.sin(PI * t)) * s;
  const N = 20;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * PI * 2 + ry;
    const c = kit.pick(staves);
    const n = 12;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const lean = Math.atan2(rad((k + 1) / n) - rad(k / n), h / n);
      kit.put("stave", x + Math.sin(a) * rad(t), t * h, z + Math.cos(a) * rad(t), (rad(t) * 2 * PI) / N * 0.985, (h / n) * 1.03, 0.035 * s, lean, a, 0, c);
    }
  }
  const g = (t, w) => new THREE.LatheGeometry([-1, -0.5, 0.5, 1].map((e) => new THREE.Vector2(rad(t + (e * w) / 2) + 0.024 * s, (t + (e * w) / 2) * h)), 48);
  const m = surface(hoop, "metal", { rough: 0.45, metal: 0.75, side: THREE.DoubleSide });
  for (const [t, w] of [[0.05, 0.07], [0.26, 0.055], [0.74, 0.055], [0.95, 0.07]]) kit.mesh(g(t, w), m, x, 0, z);
  const y = open ? h * 0.8 : h * 0.955;
  for (let i = -3; i <= 3; i++) { const e = i * 0.09 * s; kit.put("stave", x + e, y, z, 0.088 * s, 0.03, 2 * Math.sqrt(Math.max(0.01, (rad(0.95) - 0.02) ** 2 - e * e)), 0, 0, 0, kit.pick(staves)); }
}
const stavePart = (kit) => kit.part("stave", box(0.06, 1), surface(0xffffff, "wood", { axis: "y", rough: 0.68 }));

const planter = () =>
  propJob(420, 520, { fov: 24, from: [0, 1.75, 4.3], at: [0, 0.72, 0] }, (scene) => {
    const kit = stavePart(townKit(scene, 91));
    kit.frame(0, 0, 0);
    barrel(kit, { x: 0, z: 0, s: 0.86 });
    foliage(kit, "leaf", 0, 1.03, 0, 0.56, 0.42, 0.52, 3600, 0.13, GREENS);
    for (let i = 0; i < 230; i++) { const a = kit.r() * 6.283; const u = kit.between(-0.35, 1); const s = Math.sqrt(1 - u * u); const [px, py, pz] = [Math.cos(a) * s * 0.55, 1.05 + u * 0.43, Math.sin(a) * s * 0.52]; const c = kit.pick(FLOWERS); for (let k = 0; k < 5; k++) kit.put("petal", px + kit.between(-0.025, 0.025), py + kit.between(-0.02, 0.025), pz + kit.between(-0.025, 0.025), kit.between(0.035, 0.055), undefined, undefined, 0, 0, 0, c); }
    kit.finish();
  });
const sign = () =>
  propJob(400, 520, { fov: 24, from: [-0.7, 1.5, 3.7], at: [0, 0.6, 0] }, (scene) => {
    const kit = townKit(scene, 17);
    kit.frame(0, 0, 0, -0.12);
    const oak = 0x7a4c2a;
    const c = document.createElement("canvas");
    c.width = 512; c.height = 720;
    const x = c.getContext("2d");
    x.fillStyle = "#26302b"; x.fillRect(0, 0, 512, 720);
    x.filter = "blur(18px)"; x.strokeStyle = "rgba(230,235,225,.13)"; x.lineWidth = 60;
    for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(40, 90 + i * 140); x.bezierCurveTo(200, 30 + i * 140, 300, 190 + i * 140, 480, 80 + i * 140); x.stroke(); }
    x.filter = "none"; x.fillStyle = "#f1ecdc"; x.textAlign = "center";
    x.font = "bold 74px Georgia"; x.fillText("WANTED", 256, 120);
    x.font = "italic 44px Georgia"; x.fillText("good builders", 256, 190);
    x.strokeStyle = "#f1ecdc"; x.lineWidth = 4; x.beginPath(); x.moveTo(90, 222); x.lineTo(422, 222); x.stroke();
    x.fillStyle = "#f3cf7a"; x.font = "46px Georgia"; x.fillText("ask inside", 256, 300);
    x.strokeStyle = "#e9e2cf"; x.lineWidth = 7; x.lineCap = "round";
    x.beginPath(); x.arc(256, 480, 104, 0, 7); x.stroke();
    x.beginPath(); x.moveTo(256, 350); x.lineTo(280, 456); x.lineTo(386, 480); x.lineTo(280, 504); x.lineTo(256, 610); x.lineTo(232, 504); x.lineTo(126, 480); x.lineTo(232, 456); x.closePath(); x.stroke();
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const lean = -0.2;
    const at = (px, py, pz) => [px, py * Math.cos(lean) - pz * Math.sin(lean), py * Math.sin(lean) + pz * Math.cos(lean) + 0.26];
    const p = (n, px, py, sx, sy, sz, col = oak) => kit.put(n, ...at(px, py, 0), sx, sy, sz, lean, 0, 0, col);
    p("beamY", -0.36, 0.62, 0.08, 1.24, 0.055); p("beamY", 0.36, 0.62, 0.08, 1.24, 0.055);
    p("beamX", 0, 1.2, 0.8, 0.08, 0.06); p("beamX", 0, 0.2, 0.7, 0.07, 0.05);
    const b = kit.mesh(new THREE.PlaneGeometry(0.66, 0.94), new THREE.MeshStandardMaterial({ map, roughness: 0.92 }), 0, 0, 0);
    b.position.set(...at(0, 0.7, 0.008)); b.rotation.x = lean; b.applyMatrix4(kit.M);
    for (const s of [-1, 1]) kit.put("beamY", s * 0.36, 0.6, -0.24, 0.06, 1.22, 0.045, 0.2, 0, 0, 0x5f3a20);
    kit.finish();
  });

/* --------------------------------------------------------------- Ship's deck */
const PLANKS = [0xa86c38, 0xb57a43, 0x9a6030, 0xbd8550, 0xa3683a];
function deckKit(scene, seed) {
  return new Kit(scene, seed)
    .part("plank", box(0.035, 1), surface(0xffffff, "wood", { axis: "z", rough: 0.58 }))
    .part("beamX", box(0.06), surface(0xffffff, "wood", { axis: "x", rough: 0.6 }))
    .part("beamY", box(0.06), surface(0xffffff, "wood", { axis: "y", rough: 0.6 }))
    .part("stave", box(0.06, 1), surface(0xffffff, "wood", { axis: "y", rough: 0.68 }))
    .part("nail", new THREE.CylinderGeometry(0.5, 0.5, 1, 10), surface(0x2c2622, "metal", { rough: 0.55, metal: 0.7 }))
    .part("gold", new THREE.SphereGeometry(0.5, 20, 14), surface(0xb07a2c, "metal", { rough: 0.38, metal: 0.9, envMapIntensity: 1.2 }))
    .part("baluster", new THREE.LatheGeometry([[0.05, 0], [0.05, 0.08], [0.028, 0.12], [0.06, 0.26], [0.064, 0.34], [0.03, 0.52], [0.03, 0.58], [0.05, 0.62], [0.05, 0.7]].map(([a, b]) => new THREE.Vector2(a, b)), 20), surface(0xffffff, "wood", { axis: "y", rough: 0.5 }))
    .part("leaf", leafGeometry(0.6, 0.2, 2), surface(0xffffff, "leaf", { rough: 0.7, side: THREE.DoubleSide, thin: 0.6 }));
}
function planks(kit, x0, x1, z0, z1, wrap) {
  const pw = 0.2;
  for (let i = 0; i < Math.round((x1 - x0) / pw); i++) {
    const x = x0 + (i + 0.5) * pw;
    let z = z0;
    const shift = wrap ? ((i * 0.618) % 1) * wrap : 0;
    while (z < z1 - 0.01) {
      const len = wrap ? wrap : z === z0 ? kit.between(0.8, 4) : kit.between(2.6, 4.4);
      const c = kit.pick(PLANKS);
      const y = -0.03 + kit.between(-0.003, 0.003);
      for (const dx of wrap ? [-wrap, 0, wrap] : [0]) for (const dz of wrap ? [-wrap, 0, wrap] : [0]) {
        const cz = z + len / 2 + shift + dz;
        kit.put("plank", x + dx, y, cz, pw - 0.011, 0.06, len - 0.008, 0, 0, 0, c);
        for (const e of [-1, 1]) for (const s of [-0.055, 0.055]) kit.put("nail", x + dx + s, 0.001, cz + e * (len / 2 - 0.06), 0.016, 0.006, 0.016);
      }
      z += len;
    }
  }
}
function ropeMesh(kit, pts, rad = 0.035, closed = false) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed);
  const len = curve.getLength();
  const g = new THREE.TubeGeometry(curve, Math.ceil(len * 40), rad, 12, closed);
  const uv = g.attributes.uv;
  // Twist: three strands wound along the length
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len * 9, uv.getY(i) * 1.5);
  return kit.mesh(g, ropeMat ?? (ropeMat = surface(0xb8935e, "rope", { rough: 0.95 })));
}
let ropeMat;
function sack(kit, x, z, s, ry) {
  const g = new THREE.SphereGeometry(0.5, 64, 48);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)];
    const t = b + 0.5;
    const ang = Math.atan2(c, a);
    const neck = t > 0.82 ? 1 + (t - 0.82) * 2.4 : 1;
    const pinch = 1 - 0.62 * THREE.MathUtils.smoothstep(t, 0.62, 0.84);
    const fold = 1 + 0.07 * Math.sin(ang * 9 + s * 9) * THREE.MathUtils.smoothstep(t, 0.35, 0.8);
    const k = pinch * neck * fold * (t < 0.3 ? 1.12 : 1);
    p.setXYZ(i, a * k * 1.1, Math.max(0, t * 1.12 - 0.07), c * k);
  }
  g.computeVertexNormals();
  const m = kit.mesh(g, surface(0x94784f, "cloth", { rough: 0.96 }), x, 0, z);
  m.scale.setScalar(s);
  m.rotation.y = ry;
  const n = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; n.push([x + Math.cos(a) * 0.17 * s, 0.86 * s, z + Math.sin(a) * 0.16 * s]); }
  ropeMesh(kit, n, 0.02 * s, true);
}
function deck(night) {
  ropeMat = undefined;
  const sun = night ? [0.35, 0.6, -0.72] : [-0.55, 0.62, -0.3];
  const { scene, skyScene } = world(
    night ? { top: "#07112e", horizon: "#2a4a86", cloud: "#5670ac", shade: "#13204a", cover: 0.5, sun: [0.18, 0.2, -1], sunColor: "#dfe8ff", sunGlow: 0.2, stars: 1.3, gain: 0.6 }
      : { top: "#2b83d6", horizon: "#cdeaf5", cloud: "#ffffff", shade: "#a6bdd6", cover: 0.53, sun, gain: 1.25, sunGlow: 0.6 },
    night ? ["#20376b", 0.0035] : ["#cfe8f2", 0.0028]
  );
  const kit = deckKit(scene, 23);
  kit.frame(0, 0, 0);
  planks(kit, -4.8, 4.8, -8.7, 2);
  kit.mesh(new THREE.BoxGeometry(9.8, 0.2, 10.7), new THREE.MeshStandardMaterial({ color: 0x17100b, roughness: 1 }), 0, -0.135, -3.35);
  const DARK = [0x6a3a20, 0x743f22, 0x5f331c, 0x7d4726];
  // Bulwarks down both sides, dropping to an open rail across the stern
  const SX = 4.55;
  for (const s of [-1, 1]) {
    for (let z = -8.6; z < 2; z += 1.25) kit.put("beamY", s * (SX - 0.06), 0.55, z, 0.14, 1.1, 0.16, 0, 0, 0, 0x5b321b);
    for (let r = 0; r < 5; r++) for (let z = -9; z < 2; z += 3) kit.put("plank", s * (SX + 0.05), 0.12 + r * 0.215, z + 1.5, 0.07, 0.207, 2.99, 0, 0, 0, kit.pick(DARK));
    kit.put("plank", s * SX, 1.15, -3.5, 0.42, 0.11, 11.2, 0, 0, 0, 0x9c5f2c);
    kit.put("plank", s * (SX - 0.03), 1.05, -3.5, 0.28, 0.08, 11.2, 0, 0, 0, 0xa87229);
    kit.put("plank", s * (SX - 0.05), 0.05, -3.5, 0.16, 0.14, 11.2, 0, 0, 0, 0x5b321b);
    // Shrouds with ratlines
    const feet = [-6.4, -5.7, -5.0, -4.3, -3.6].map((z) => [s * (SX + 0.1), 1.2, z]);
    const head = [s * (SX - 1.1), 11, -5.4];
    for (const f of feet) { ropeMesh(kit, [f, [(f[0] + head[0]) / 2, (f[1] + head[1]) / 2, (f[2] + head[2]) / 2], head], 0.026); kit.put("gold", f[0], 1.3, f[2], 0.14); }
    for (let k = 1; k < 15; k++) { const t = k * 0.05; ropeMesh(kit, feet.map((f, i) => [f[0] + (head[0] - f[0]) * t, f[1] + (head[1] - f[1]) * t - (i % 2 ? 0.02 : 0), f[2] + (head[2] - f[2]) * t]), 0.013); }
    // Scrolled end where the bulwark meets the stern rail
    const pts = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60; const a = t * PI * 3.4; const q = 0.34 * (1 - t * 0.8); pts.push(new THREE.Vector3(s * (3.45 + Math.cos(a) * q * 1.0), 1.3 + Math.sin(a) * q, -8.6)); }
    kit.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.07, 14), kit.parts.gold.material);
    for (let r = 0; r < 5; r++) kit.put("beamX", s * 4.1, 0.12 + r * 0.215, -8.6, 1, 0.207, 0.1, 0, 0, 0, kit.pick(DARK));
    kit.put("beamX", s * 4.1, 1.16, -8.6, 1.1, 0.1, 0.3, 0, 0, 0, 0xa87229);
  }
  for (let i = 0; i <= 26; i++) kit.put("baluster", -3.5 + (i * 7) / 26, 0.1, -8.6, 1.15, 1.12, 1.15, 0, 0, 0, 0xb97a3c);
  kit.put("beamX", 0, 0.94, -8.6, 7.4, 0.12, 0.24, 0, 0, 0, 0xa96a31);
  kit.put("beamX", 0, 0.05, -8.6, 7.4, 0.12, 0.22, 0, 0, 0, 0x6a3a20);
  // Stores lashed along the sides
  barrel(kit, { x: -3.45, z: -3.5, s: 1.05, open: false }); barrel(kit, { x: -3.7, z: -4.5, s: 1, open: true }); barrel(kit, { x: 3.75, z: -5, s: 1.05, open: false });
  sack(kit, 3.4, -3.2, 0.85, 0.3); sack(kit, 2.85, -3.5, 0.68, 1.4); sack(kit, 3.6, -3.95, 0.95, 2.2);
  const coil = (x, z, k) => { const p = []; for (let i = 0; i < 150; i++) { const a = i * 0.32; const layer = Math.floor(a / (PI * 2 * 3)); const q = (layer % 2 ? 0.3 + ((a / 6.283) % 3) * 0.07 : 0.5 - ((a / 6.283) % 3) * 0.07) * k; p.push([x + Math.cos(a) * q, 0.035 + layer * 0.06, z + Math.sin(a) * q]); } p.push([x + 0.8 * k, 0.04, z + 0.35], [x + 1.25 * k, 0.035, z + 0.1], [x + 1.6 * k, 0.035, z + 0.4]); ropeMesh(kit, p, 0.033); };
  coil(-2.6, -2.5, 0.9);
  coil(2.3, -1.9, 0.7);
  for (const s of [-1, 1]) {
    // Lantern on the stern corner posts
    kit.put("beamY", s * 3.45, 0.95, -8.6, 0.18, 1.9, 0.18, 0, 0, 0, 0x6a3a20);
    kit.mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.34, 8), night ? new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.6, 0.5) }) : surface(0xd9c08a, "plain", { rough: 0.15 }), s * 3.45, 2.12, -8.6);
    kit.mesh(new THREE.ConeGeometry(0.2, 0.2, 8), kit.parts.gold.material, s * 3.45, 2.39, -8.6);
    kit.mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.07, 8), kit.parts.gold.material, s * 3.45, 1.93, -8.6);
    if (night) { lamp(scene, s * 3.2, 2.1, -8.2, 0xff9d42, 4.5, 9); lamp(scene, s * 3.6, 2.2, -2.6, 0xff9d42, 2.2, 7); }
  }
  // Open sea and two green headlands
  const seaGeo = new THREE.PlaneGeometry(1400, 900, 700, 450);
  seaGeo.rotateX(-PI / 2);
  const sp = seaGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) { const [x, z] = [sp.getX(i), sp.getZ(i)]; sp.setY(i, Math.sin(x * 0.11 + z * 0.23) * 0.3 + Math.sin(x * 0.31 - z * 0.17) * 0.17 + Math.sin(z * 0.53 + x * 0.07) * 0.14); }
  seaGeo.computeVertexNormals();
  const sea = surface(night ? 0x0a2350 : 0x0b5f98, "plain", { rough: 0.16, envMapIntensity: night ? 2.2 : 2.6 });
  const compile = sea.onBeforeCompile;
  sea.onBeforeCompile = (sh) => { compile(sh); sh.fragmentShader = sh.fragmentShader.replace("ht = 0.; tone = 1.;", "tone = 1.; float dd = length(vViewPosition); ht = (fbm(vec3(wp.xz * vec2(.35, .9), 1.)) * .55 + fbm(vec3(wp.xz * vec2(1.6, 3.4), 4.)) * .16) * smoothstep(420., 20., dd); float cap = smoothstep(.63, .72, fbm(vec3(wp.xz * vec2(.18, .7), 9.))); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.2, 1.9, 1.7) + vec3(.02), cap);"); };
  sea.customProgramCacheKey = () => "sea";
  const seaMesh = kit.mesh(seaGeo, sea, 0, -6, -455);
  seaMesh.castShadow = false;
  const isle = (cx, cz, rx, rz, h) => {
    const g = new THREE.PlaneGeometry(2, 2, 90, 60).rotateX(-PI / 2);
    const p = g.attributes.position;
    const hgt = (u, v) => { const d = Math.hypot(u, v); return Math.max(-0.05, (1 - d * d) * (0.75 + 0.25 * Math.sin(u * 5 + cx) * Math.cos(v * 4)) + 0.05 * Math.sin(u * 17) * Math.sin(v * 13)) * h; };
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * rx, hgt(p.getX(i), p.getZ(i)), p.getZ(i) * rz);
    g.computeVertexNormals();
    kit.mesh(g, surface(0x6f6a45, "soil", { rough: 1 }), cx, -6.2, cz).castShadow = false;
    for (let i = 0; i < 5200; i++) { const a = kit.r() * 6.283; const q = Math.sqrt(kit.r()) * 0.93; const [u, v] = [Math.cos(a) * q, Math.sin(a) * q]; const y = hgt(u, v); if (y < h * 0.09) continue; kit.put("tree", cx + u * rx, -6.2 + y + 0.8, cz + v * rz, kit.between(1.6, 3.8), kit.between(1.8, 3.6), kit.between(1.6, 3.8), 0, kit.r() * 3, 0, kit.pick([0x3f6b2a, 0x56802f, 0x2f5a2c, 0x6d9238])); }
  };
  const bush = new THREE.IcosahedronGeometry(0.8, 3);
  const bp = bush.attributes.position;
  for (let i = 0; i < bp.count; i++) { const [a, b, c] = [bp.getX(i), bp.getY(i), bp.getZ(i)]; const k = 1 + 0.16 * Math.sin(a * 9 + b * 5) * Math.sin(b * 8 + c * 7) + 0.1 * Math.sin(c * 17 + a * 13); bp.setXYZ(i, a * k, b * k, c * k); }
  bush.computeVertexNormals();
  kit.part("tree", bush, surface(0xffffff, "stone", { rough: 0.95 }), false);
  isle(-118, -170, 72, 40, 34);
  isle(150, -230, 86, 46, 40);
  kit.finish();
  return {
    width: W, height: H, scene, skyScene, camera: shiftCamera(W, H, 235, 1180, 2.35, 1.1),
    look: night
      ? { sun, sunColor: "#a5c0ff", sunPower: 0.95, sunSize: 0.03, skyColor: "#4a68b8", horizon: "#2f4a8c", skyPower: 0.7, bounce: "#2a2236", fill: 0.3, env: 0.35, radius: 9, focus: [0, 0.5, -3.5], exposure: 1.05, glow: 0.35, saturation: 1.05 }
      : { sun, sunColor: "#ffe2b4", sunPower: 4.1, skyColor: "#a9cdf2", horizon: "#e2ecf2", skyPower: 1.75, bounce: "#b98a58", fill: 0.6, env: 0.4, radius: 9, focus: [0, 0.5, -3.5], exposure: 0.76, glow: 0.08, saturation: 1.12 },
  };
}
const deckGround = () =>
  tileJob(1.6, (scene, S) => {
    const kit = deckKit(scene, 8);
    kit.frame(0, 0, 0);
    planks(kit, -S / 2, S / 2, -S / 2, S / 2, S);
    kit.mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshStandardMaterial({ color: 0x17100b, roughness: 1 }), 0, -0.05, 0).rotation.x = -PI / 2;
    kit.finish();
  }, { sun: [-0.55, 0.62, -0.3], sunColor: "#ffe2b4", exposure: 0.76, saturation: 1.12 });
const barrels = () =>
  propJob(620, 480, { fov: 20, from: [0.12, 2.1, 5], at: [0.08, 0.5, 0] }, (scene) => {
    ropeMat = undefined;
    const kit = deckKit(scene, 61);
    kit.frame(0, 0, 0);
    barrel(kit, { x: -0.5, z: 0.1, s: 1.1, open: false });
    barrel(kit, { x: 0.42, z: -0.45, s: 1.0, open: true, ry: 0.4 });
    sack(kit, 0.78, 0.35, 0.62, 0.4);
    kit.finish();
  });

export const JOBS = {
  town: () => town(false), "town-night": () => town(true), "town-ground": townGround, "town-planter": planter, "town-sign": sign,
  deck: () => deck(false), "deck-night": () => deck(true), "deck-ground": deckGround, "deck-barrels": barrels,
  ...ISLES,
};
