import * as THREE from "three";
import type { FoeKind, ShipId } from "../sim/types";
import { CELL } from "./ship-atlas";
import { Kit, V, wave, cos, sin, PI } from "./ship-kit";
import { addSunny } from "./ship-sunny";
import { addMerry, type MerryParts } from "./ship-merry";

/** Models face +X, are ten units long and float with the waterline at y = 0. */
export type ShipKind = FoeKind | "trader" | ShipId;

const wood = 0x9a5529, plank = 0xe2ab63, iron = 0x3a3546, steel = 0x7f8fa6, gold = 0xf7b51e;
const navy = 0x2358c4, deepNavy = 0x173a86, paleHull = 0xf2f5f8, cream = 0xfff3d9;

/* The player's ships */

/** The Jade Heron, and the Night Heron in violet and gold: a crested heron with gilded wings folded back along the bow. */
function jadeHeron(kit: Kit, black: boolean) {
  const jade = black ? 0x6a3fd0 : 0x14a06a, dark = black ? 0x2c1f55 : 0x0b6b4c, pale = black ? gold : 0xfff6df;
  kit.hull({
    beam: 1.85, sheer: (t) => wave(t, 1.75, 1.05, 1.75), transom: 0.58, shoulder: 0.48, blunt: 2.1, rake: 1.25,
    bands: [[0.42, dark], [0.55, gold], [0.86, jade], [1, black ? 0x3b2a78 : pale]], deck: plank, rail: pale, bulwark: 0.42,
  });
  kit.ports(0.3, 0.66, black ? 5 : 4, 0.72, 0.17, 0x16302a, gold);
  kit.dress(-2.3, 1.8);
  // Stern gallery and a round chart house with a jade cone roof
  const top = kit.castle(0, 0.25, 1.05, cream, plank, black ? gold : jade);
  for (const s of [-1, 1]) for (const x of [-4.4, -3.6]) kit.box(x, top - 0.62, s * (x < -4 ? 1.13 : 1.36), 0.42, 0.42, 0.18, 0xffc53d, { heat: 2, line: 0.5 });
  kit.rod(V(-3.95, top), V(-3.95, top + 0.85), 0.72, cream, {}, 0.72, 10);
  kit.rod(V(-3.95, top + 0.85), V(-3.95, top + 1.65), 1.02, jade, {}, 0.06, 10);
  kit.ball(V(-3.95, top + 1.72), 0.16, gold);
  // Fore deck
  const fore = kit.castle(0.73, 0.93, 0.62, jade, plank, pale);
  kit.cannon(V(2.7, fore + 0.24, 0), V(1, 0.05), 0.2, 1, iron, gold);
  // Figurehead: neck, head, bill and the long crest
  kit.tube([V(3.9, 1.4), V(4.7, 1.75), V(5.0, 2.6), V(4.75, 3.25), V(5.05, 3.75)], 0.42, cream, {}, 12, 0.72);
  kit.ball(V(5.2, 3.85), [0.52, 0.4, 0.38], cream);
  kit.rod(V(5.5, 3.86), V(6.75, 3.55), 0.2, gold, {}, 0.02, 7);
  for (const s of [-1, 1]) {
    kit.ball(V(5.42, 3.98, s * 0.33), 0.1, 0x1b1430, { line: 0 }, 6);
    kit.tube([V(5.1, 4.1, s * 0.14), V(4.5, 4.45, s * 0.3), V(3.75, 4.3, s * 0.55)], 0.13, jade, { line: 0.8 }, 6, 0.15);
    kit.tube([V(5.0, 3.95, s * 0.26), V(4.45, 4.0, s * 0.48), V(3.9, 3.7, s * 0.75)], 0.11, gold, { line: 0.8 }, 6, 0.15);
    // Three feathers a side: wide at the bow, so the silhouette from above is an arrowhead with wings.
    [[3.0, 1.2, 0xffd25e], [2.3, 0.8, gold], [1.55, 0.42, 0xe08c12]].forEach(([length, y, color], i) =>
      kit.plate([[0, -0.2], [0.25, 0.2], [-length * 0.5, 0.42], [-length, 0.2], [-length * 0.75, -0.12], [-length * 0.4, -0.26]], 0.16, color, {}, (g) =>
        g.rotateX(s * 1.0).rotateY(s * 0.42).translate(3.9 - i * 0.12, y + 0.55, s * (0.8 + i * 0.1))));
  }
  const cell = black ? CELL.heronBlack : CELL.heron;
  kit.mast(0.95, 0.6, 6.6).nest(0.95, 6.1, black ? gold : wood);
  kit.sail(0.95, 5.95, 3.35, 2.15, cell, { yard: black ? gold : wood });
  kit.mast(-1.75, 0.6, 5.3);
  kit.sail(-1.75, 4.85, 2.45, 1.6, cell, { yard: black ? gold : wood });
  kit.jib(V(1.1, 5.4), V(4.1, 2.5), V(1.6, 2.4, 0.4), black ? cell : CELL.heronStripe);
  kit.flag(0.95, 7.55, 2, 0.95, cell).rod(V(0.95, 6.5), V(0.95, 7.6), 0.06, wood, { line: 0.6 });
  if (black) for (const s of [-1, 1]) kit.lantern(V(-4.75, 2.9, s * 1.1), 0.26);
}

/* Navy */

const navyBands: [number, number][] = [[0.46, deepNavy], [0.62, paleHull], [0.82, navy], [1, paleHull]];

function cutter(kit: Kit) {
  kit.hull({ beam: 2.05, sheer: (t) => wave(t, 1.25, 0.9, 1.5), transom: 0.72, shoulder: 0.42, blunt: 1.7, rake: 1.3, bands: navyBands, deck: plank, rail: paleHull });
  kit.box(-3, 1.1, 0, 1.5, 0.8, 1.7, paleHull).box(-3, 1.56, 0, 1.75, 0.16, 1.95, navy);
  kit.mast(0.2, 0.5, 7.2);
  // One tall triangle, set wide so it reads as a white shark fin from above.
  kit.rod(V(0.2, 1.75), V(-4.3, 2.3, 1.1), 0.1, wood, { line: 0.8 });
  kit.jib(V(0.05, 6.9), V(0.05, 1.9), V(-4.2, 2.45, 1.05), CELL.navyBand, undefined, 0.6).dress(-1.8, 2.4);
  kit.jib(V(0.35, 5.6), V(4.3, 1.8), V(0.9, 1.9, 0.75), CELL.white, undefined, 0.3);
  kit.cannon(V(3.1, 1.35), V(1, 0.08), 0.32, 1.35, iron);
  kit.flag(0.2, 7.9, 1.9, 0.9, CELL.navyFlag).rod(V(0.2, 7), V(0.2, 8), 0.07, wood, { line: 0.6 });
}

function brig(kit: Kit) {
  kit.hull({ beam: 1.6, sheer: (t) => wave(t, 1.6, 1.05, 1.5), transom: 0.75, rake: 1.2, bands: navyBands, deck: plank, rail: paleHull });
  kit.ports(0.2, 0.74, 6, 0.72, 0.2, 0x10204a);
  const top = kit.castle(0, 0.18, 0.7, navy, plank, paleHull);
  kit.lantern(V(-4.7, top + 0.45), 0.24);
  kit.dress(-3, 3);
  kit.rod(V(3.9, 1.6), V(6.1, 2.35), 0.13, wood, { line: 0.8 }, 0.07);
  for (const [x, h, w] of [[1.6, 5.7, 1.95], [-1.7, 5.2, 1.7]]) {
    kit.mast(x, 0.6, h + 0.7).nest(x, h + 0.15, paleHull);
    kit.sail(x, h, 2.9, w, CELL.navyAnchor);
  }
  kit.jib(V(1.8, 5.2), V(5.6, 2.3), V(2.4, 2.2, 0.5), CELL.navyStripe);
  kit.flag(-1.7, 6.7, 1.8, 0.85, CELL.navyFlag).rod(V(-1.7, 5.8), V(-1.7, 6.8), 0.06, wood, { line: 0.6 });
}

function mortar(kit: Kit) {
  // Nearly as wide as it is long: a raft carrying one absurd gun.
  kit.hull({ beam: 2.9, sheer: (t) => wave(t, 0.95, 0.85, 1.15), transom: 0.86, shoulder: 0.6, blunt: 3.4, rake: 0.4, flare: 0.2, bands: [[0.6, deepNavy], [0.8, 0x54617a], [1, navy]], deck: 0xb98a55, rail: 0x54617a, bulwark: 0.28 });
  kit.rod(V(0, 0.55), V(0, 1.15), 2.1, 0x54617a, {}, 1.9, 14);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2 + 0.26;
    for (const [y, r] of [[1.0, 2.25], [1.38, 2.12]]) {
      kit.add(new THREE.SphereGeometry(1, 7, 5).scale(0.3, 0.23, 0.52).rotateY(-a - (y > 1.2 ? 0.26 : 0)).translate(cos(a + (y > 1.2 ? 0.26 : 0)) * r, y, sin(a + (y > 1.2 ? 0.26 : 0)) * r), y > 1.2 ? 0xf0d699 : 0xdcbb77, { line: 0.6 });
    }
  }
  kit.rod(V(-0.55, 1.2), V(0.75, 4.1), 1.15, iron, { gun: 0, heat: 0.45 }, 1.3, 12);
  kit.rod(V(0.55, 3.65), V(0.82, 4.25), 1.52, 0x5a5570, { gun: 0, heat: 1 }, 1.52, 12);
  kit.rod(V(0.815, 4.24), V(0.83, 4.275), 1.05, 0x0e0a18, { gun: 0, line: 0, heat: 1.2 }, 1.05, 12);
  for (const s of [-1, 1]) kit.box(0, 1.65, s * 1.32, 1.1, 1.1, 0.3, navy, { gun: 0 });
  for (const [x, z] of [[-3.6, 1.2], [-3.9, 0.3], [-3.5, -1.1]]) kit.ball(V(x, 1.05, z), 0.5, 0x2a2536, {}, 9);
  kit.flag(-4.2, 3.6, 1.6, 0.95, CELL.navyFlag).rod(V(-4.2, 0.6), V(-4.2, 3.7), 0.1, wood, { line: 0.7 });
}

function rammer(kit: Kit) {
  // A steel wedge: no sails, all beak.
  kit.hull({ beam: 1.65, sheer: (t) => wave(t, 1.05, 1.0, 1.25), transom: 0.8, shoulder: 0.38, blunt: 1.5, rake: 0.2, flare: 0.1, bands: [[0.5, 0x2c3040], [1, 0x68758e]], deck: 0x4c566b, rail: 0x9aa7bd, bulwark: 0.1 });
  kit.add(new THREE.CylinderGeometry(0.9, 1.5, 6.4, 8, 1).rotateZ(PI / 2).scale(1, 0.75, 1).translate(-0.9, 0.95, 0), 0x7f8ca4);
  for (const x of [-3.1, -1.5, 0.1, 1.6]) kit.add(new THREE.CylinderGeometry(1.62 - (x + 4) * 0.095, 1.65 - (x + 4) * 0.095, 0.2, 8).rotateZ(PI / 2).scale(1, 0.8, 1).translate(x, 0.95, 0), 0x3c4458, { line: 0.5 });
  const beak: [number, number][] = [[0, -0.9], [0, 1.35], [1.1, 1.55], [2.9, 0.35], [1.4, -0.35]];
  kit.plate(beak, 0.95, 0xe2283a, { heat: 1 }, (g) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - (p.getX(i) / 2.9) * 0.93) * 1.5);
    g.translate(3.1, 0.35, 0);
    g.computeVertexNormals();
  });
  for (const s of [-1, 1]) {
    kit.plate([[0, 0], [2.6, 0], [0.4, 1.1]], 0.2, 0xe2283a, { heat: 0.8 }, (g) => g.rotateX(s * 1.25).translate(1.5, 0.75, s * 1.25));
    kit.ball(V(3.65, 1.35, s * 0.62), 0.22, 0xffd84a, { heat: 2, line: 0.6 }, 7);
  }
  kit.rod(V(-1.9, 1.5), V(-2.2, 4.1), 0.62, 0x2c3040, {}, 0.55, 10);
  kit.rod(V(-2.14, 3.5), V(-2.22, 4.25), 0.72, 0xe2283a, {}, 0.8, 10);
  kit.rod(V(-2.22, 4.24), V(-2.225, 4.28), 0.55, 0x0e0a18, { line: 0 }, 0.55, 10);
  kit.box(-3.9, 1.7, 0, 0.9, 0.75, 1.3, 0x4c566b).box(-3.44, 1.78, 0, 0.06, 0.25, 1, 0xffd84a, { heat: 2, line: 0 });
}

function powder(kit: Kit) {
  kit.hull({ beam: 2, sheer: (t) => wave(t, 1.15, 0.85, 1.35), transom: 0.7, shoulder: 0.45, bands: [[0.5, 0x7a1526], [0.78, 0xd6293a], [1, 0xb01e30]], deck: 0xb97a45, rail: 0xf0a24b });
  // Patches nailed over holes
  kit.box(1.4, 0.55, 1.95, 1.1, 0.5, 0.2, plank, { line: 0.6 }, 0.12).box(-1.8, 0.6, 1.95, 0.8, 0.6, 0.2, 0xc48a4c, { line: 0.6 });
  for (const [x, z] of [[-2.6, -0.8], [-2.6, 0.1], [-2.5, 1], [-1.5, -1.1], [-1.5, 0], [-1.4, 1.1], [-0.3, -1.1], [-0.3, 0], [-0.3, 1.1], [0.9, -0.9], [0.9, 0.2], [0.9, 1.1], [2, 0], [2, 0.9]])
    kit.barrel(x, 0.6, z, 0.6, (x * 10 + z * 10) % 2 ? 0x9b3a22 : 0xc2542b, 0x2a2536);
  for (const [x, z] of [[-1.95, -0.4], [-1.9, 0.6], [-0.8, -0.5], [-0.8, 0.6], [0.35, 0.2]]) kit.barrel(x, 1.85, z, 0.58, 0xd96a30, 0x2a2536);
  kit.barrel(-0.9, 3.1, 0.1, 0.72, 0xe2283a, 0xffe9b8);
  // The fuse stands up out of the pile with a spark on the end.
  kit.tube([V(-0.9, 4.6, 0.1), V(-0.7, 5.2, 0.2), V(-0.1, 5.5, 0.1), V(0.25, 5.9)], 0.1, cream, { line: 0.7 }, 8);
  kit.add(new THREE.OctahedronGeometry(0.75).scale(1, 1.3, 1).translate(0.3, 6.2, 0), 0xff8a1c, { heat: 2, line: 0.7 });
  kit.add(new THREE.OctahedronGeometry(0.34).scale(1, 1.5, 1).translate(0.36, 6.25, 0.5), 0xfff2a8, { heat: 2, line: 0 });
  kit.rod(V(-3.9, 0.7), V(-4, 3.3), 0.11, wood, { line: 0.7 }).flag(-4, 3.3, 1.7, 1, CELL.foxFlag);
}

function turret3(kit: Kit, x: number, y: number, r: number, body: number, trim: number, aft = false) {
  kit.rod(V(x, y - 0.3), V(x, y + 0.12), r * 1.12, 0x54617a, {}, r * 1.12, 12);
  const f = aft ? -1 : 1;
  kit.add(new THREE.CylinderGeometry(r * 0.72, r, r * 0.95, 8).rotateY(PI / 8).translate(x, y + r * 0.55, 0), body, { gun: x });
  for (const s of [-1, 0, 1]) kit.cannon(V(x + f * r * 0.55, y + r * 0.62, s * r * 0.5), V(f, 0.1), r * 0.17, r * 1.75, iron, trim);
}
function gunHouse(kit: Kit, x: number, y: number, r: number, body: number, trim: number, aft = false) {
  kit.spun(() => turret3(kit, x, y, r, body, trim, aft), x);
}

function warship(kit: Kit) {
  kit.hull({ beam: 1.5, sheer: (t) => wave(t, 1.55, 1.15, 1.75), transom: 0.78, shoulder: 0.56, rake: 1, bands: navyBands, deck: plank, rail: paleHull }, 18);
  kit.ports(0.16, 0.76, 8, 0.72, 0.13, 0x10204a);
  const top = kit.castle(0, 0.2, 0.9, paleHull, plank, navy);
  kit.box(-3.9, top + 0.4, 0, 1.0, 0.8, 1.3, paleHull).box(-3.9, top + 0.86, 0, 1.25, 0.16, 1.55, navy);
  kit.box(-3.38, top + 0.46, 0, 0.06, 0.26, 0.95, 0xffd84a, { heat: 2, line: 0 });
  kit.dress(-3, 2.2);
  gunHouse(kit, 3.0, 1.5, 0.62, navy, paleHull);
  gunHouse(kit, 0.5, 1.15, 0.58, navy, paleHull);
  for (const [x, h, w] of [[1.75, 4.9, 1.65], [-0.85, 5.6, 1.9], [-2.75, 4.7, 1.45]]) {
    kit.mast(x, 0.8, h + 0.6, wood, 0.13).nest(x, h + 0.08, navy);
    kit.sail(x, h, 2.35, w, x === -0.85 ? CELL.navyAnchor : CELL.navyStripe, { belly: 0.65 });
    kit.flag(x, h + 1.25, 1.2, 0.55, CELL.navyFlag).rod(V(x, h + 0.4), V(x, h + 1.3), 0.05, wood, { line: 0.5 });
  }
  kit.add(new THREE.ConeGeometry(0.42, 1.5, 6).rotateZ(-PI / 2).translate(5.5, 1.15, 0), gold);
}

/* Beasts and forts */

function seaking(kit: Kit) {
  // Ten units is the whole beast; what shows is the neck, the head and two coils.
  const skin = 0x12a08f, dark = 0x0b6f74, belly = 0xffeec4, fin = 0xff7a4d;
  const spine = new THREE.CatmullRomCurve3([V(-0.7, -1.8), V(-0.9, 0.6), V(-0.35, 2.6), V(0.7, 4.0), V(1.7, 4.6)]);
  const sway: (p: THREE.Vector3) => [number, number] = (p) => [-(Math.min(1, Math.max(0, p.y / 4.6)) ** 1.3) - 1e-4, 0];
  kit.rigged(() => {
    kit.add(new THREE.TubeGeometry(spine, 16, 1.02, 10), skin);
    for (let i = 1; i < 12; i++) {
      const t = i / 12, p = spine.getPointAt(t), d = spine.getTangentAt(t);
      const out = V(d.y, -d.x, 0).normalize();
      kit.add(new THREE.SphereGeometry(1, 9, 5).scale(0.3, 0.26, 0.74).translate(0, 0, 0)
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1), d)).translate(p.x + out.x * 0.86, p.y + out.y * 0.86, 0), belly, { line: 0.3 });
      // Sail-fin down the back
      kit.plate([[0, -0.5], [-1.15 - 0.45 * sin(t * PI), 0.35], [0, 0.5]], 0.14, i % 2 ? fin : 0xf2543d, { line: 0.7 }, (g) =>
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1), d)).translate(p.x - out.x * 0.85, p.y - out.y * 0.85, 0));
    }
    // Skull, brow and snout: a blunt wedge longer than it is wide
    kit.ball(V(2.1, 4.75), [1.5, 1.05, 1.25], skin, {}, 12);
    kit.add(new THREE.CylinderGeometry(0.62, 1.12, 2.3, 9).rotateZ(-PI / 2).scale(1, 0.62, 1).translate(3.65, 4.85, 0), skin);
    kit.ball(V(4.75, 4.86), [0.5, 0.42, 0.68], skin, {}, 9);
    for (const s of [-1, 1]) {
      kit.ball(V(3.0, 5.3, s * 0.92), [0.44, 0.38, 0.32], 0xffd84a, { heat: 1 }, 9);
      kit.ball(V(3.16, 5.4, s * 1.1), [0.17, 0.22, 0.15], 0x1b1430, { line: 0 }, 6);
      kit.add(new THREE.BoxGeometry(1.1, 0.3, 0.5).rotateX(s * 0.35).rotateZ(-0.3).translate(2.8, 5.5, s * 0.66), dark);
      kit.ball(V(4.95, 5.18, s * 0.3), 0.1, 0x0b3a40, { line: 0 }, 5);
      // Ear fins, the widest thing about it from above
      kit.plate([[0.4, 0], [-0.8, 2.2], [-1.3, 1.5], [-2.1, 1.7], [-1.7, 0.8], [-2.3, 0.2], [-0.8, -0.3]], 0.16, fin, {}, (g) => g.rotateX(s * 1.12).translate(1.7, 4.8, s * 0.85));
      for (let i = 0; i < 4; i++) kit.add(new THREE.ConeGeometry(0.17, 0.62, 5).rotateX(PI).translate(3.1 + i * 0.55, 4.15, s * (0.92 - i * 0.12)), 0xfffdf2, { line: 0.5 });
      kit.tube([V(4.7, 4.75, s * 0.55), V(5.4, 4.3, s * 1.3), V(5.0, 3.6, s * 1.9)], 0.09, fin, { line: 0.6 }, 7, 0.3);
    }
  }, sway);
  kit.rigged(() => {
    kit.add(new THREE.CylinderGeometry(0.48, 0.98, 2.9, 9).rotateZ(-PI / 2).scale(1, 0.42, 1).translate(3.2, 3.95, 0), belly);
    kit.box(3.2, 4.2, 0, 2.5, 0.12, 1.15, 0xc2243c, { line: 0 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) kit.add(new THREE.ConeGeometry(0.15, 0.55, 5).translate(3.2 + i * 0.6, 4.45, s * (0.72 - i * 0.12)), 0xfffdf2, { line: 0.5 });
  }, (p) => [-0.8, -Math.max(0.02, Math.min(1, (p.x - 1.6) / 3))]);
  // Coils breaking the surface behind
  for (const [x, z, r, w] of [[-2.7, 0.35, 1.55, 0.78], [-5.0, -0.25, 1.05, 0.55]]) {
    kit.add(new THREE.TorusGeometry(r, w, 8, 14, PI * 1.1).rotateY(0.35).rotateZ(0).translate(x, -0.35, z), skin);
    for (let i = 1; i < 5; i++) {
      const a = (i / 5) * PI;
      kit.plate([[-0.42, 0], [0, 0.85], [0.42, 0]], 0.14, fin, { line: 0.7 }, (g) => g.rotateZ(a - PI / 2).translate(cos(a) * (r + w * 0.9), sin(a) * (r + w * 0.9), 0).rotateY(0.35).translate(x, -0.35, z));
    }
  }
}

function turret(kit: Kit) {
  const stone = 0xdfe2e6, shade = 0xb3bac6;
  kit.rod(V(0, -1), V(0, 1), 3.7, 0x8790a2, {}, 3.5, 12);
  kit.rod(V(0, 1), V(0, 4.8), 3.1, stone, {}, 2.55, 12);
  kit.rod(V(0, 2.4), V(0, 2.95), 2.98, navy, { line: 0 }, 2.92, 12);
  kit.rod(V(0, 4.7), V(0, 5.4), 2.8, shade, {}, 3.15, 12);
  kit.rod(V(0, 5.4), V(0, 5.44), 2.8, 0x9aa3b3, { line: 0 }, 2.8, 12);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + 0.35;
    kit.box(cos(a) * 2.75, 5.75, sin(a) * 2.75, 0.62, 0.72, 1.1, stone, {}, -a);
  }
  kit.rod(V(0, 5.4), V(0, 6.1), 1.35, navy, {}, 1.25, 10);
  // The whole entity turns, so the gun is simply along +X.
  kit.rod(V(-1.5, 6.4), V(3.9, 6.75), 0.78, iron, { heat: 0.4 }, 0.6, 10);
  kit.rod(V(3.3, 6.7), V(4.2, 6.78), 0.86, 0x5a5570, { heat: 1 }, 0.86, 10);
  kit.rod(V(4.19, 6.78), V(4.22, 6.78), 0.52, 0x0e0a18, { heat: 1.2, line: 0 }, 0.52, 10);
  for (const s of [-1, 1]) kit.box(0, 6.3, s * 0.85, 1.6, 1.1, 0.25, navy);
}

/* Bosses */

function axehand(kit: Kit) {
  const blue = 0x33527f, pale = 0xcfd8e4;
  kit.hull({ beam: 1.6, sheer: (t) => wave(t, 1.6, 1.2, 1.45), transom: 0.82, shoulder: 0.6, blunt: 2.6, rake: 0.4, bands: [[0.45, 0x22304c], [0.62, pale], [0.84, blue], [1, pale]], deck: 0xc99a62, rail: pale }, 17);
  kit.ports(0.2, 0.62, 6, 0.72, 0.15, 0x141d33);
  // A steel jaw bites round the bow, and the axe stands out of it.
  for (const s of [-1, 1]) {
    kit.plate([[-1.7, -0.7], [1.5, -0.5], [1.9, 0.5], [-1.5, 1.1]], 0.35, steel, {}, (g) => g.rotateY(s * 0.52).translate(3.0, 0.6, s * 1.05));
    for (let i = 0; i < 4; i++) kit.add(new THREE.ConeGeometry(0.32, 1.05, 4).translate(1.9 + i * 0.72, 1.85 - i * 0.05, s * (1.62 - i * 0.36)), 0xf4f7fb, { line: 0.7 });
  }
  // A double axe laid flat over the bow, so the whole blade faces the camera.
  const blade: [number, number][] = [[-0.45, 0.5], [0.1, 1.5], [-0.9, 2.5], [-2.3, 3.0], [-0.6, 3.55], [1.0, 3.1], [2.1, 1.75], [2.45, 0], [2.1, -1.75], [1.0, -3.1], [-0.6, -3.55], [-2.3, -3.0], [-0.9, -2.5], [0.1, -1.5], [-0.45, -0.5]];
  kit.plate(blade, 0.4, 0x93a4bc, { heat: 0.5 }, (g) => g.rotateX(PI / 2).rotateZ(0.12).translate(4.6, 1.95, 0));
  const edge: [number, number][] = [[-2.6, 3.0], [-0.65, 3.85], [1.2, 3.35], [2.42, 1.9], [2.85, 0], [2.42, -1.9], [1.2, -3.35], [-0.65, -3.85], [-2.6, -3.0], [-0.6, -3.15], [0.7, -2.65], [1.6, -1.5], [1.9, 0], [1.6, 1.5], [0.7, 2.65], [-0.6, 3.15]];
  kit.plate(edge, 0.5, 0xf7fafd, { heat: 1 }, (g) => g.rotateX(PI / 2).rotateZ(0.12).translate(4.6, 1.98, 0));
  kit.rod(V(4.75, 1.7), V(4.72, 2.4), 0.62, gold, { line: 0.8 }, 0.5, 8);
  kit.rod(V(1.2, 1.9), V(5.2, 2.15), 0.34, 0x6b3a22, {}, 0.34, 8);
  for (const x of [2.1, 3.2]) kit.rod(V(x, 1.96), V(x + 0.3, 1.98), 0.45, gold, { line: 0.6 }, 0.45, 8);
  gunHouse(kit, 0.45, 1.35, 0.72, blue, pale);
  const top = kit.castle(0, 0.24, 1.0, pale, 0xc99a62, blue);
  kit.box(-3.9, top + 0.55, 0, 1.3, 1.1, 1.5, blue).box(-3.9, top + 1.18, 0, 1.6, 0.2, 1.8, pale);
  kit.box(-3.23, top + 0.65, 0, 0.06, 0.32, 1.1, 0xffd84a, { heat: 2, line: 0 });
  for (const [x, h, w] of [[-0.7, 5.6, 2.1], [-2.5, 5.0, 1.75]]) {
    kit.mast(x, 0.9, h + 0.7, 0x55402f).nest(x, h + 0.12, blue);
    kit.sail(x, h, 2.6, w, CELL.axe, { yard: 0x55402f });
  }
  kit.flag(-0.7, 7.1, 1.9, 0.9, CELL.navyFlag).rod(V(-0.7, 6.2), V(-0.7, 7.2), 0.07, wood, { line: 0.6 });
}

function gatekeeper(kit: Kit) {
  const black = 0x2b2836, mid = 0x474356;
  kit.hull({ beam: 1.45, sheer: (t) => wave(t, 1.5, 1.35, 1.6), transom: 0.9, shoulder: 0.62, blunt: 2.8, rake: 0.3, flare: 0.15, bands: [[0.5, 0x191622], [0.62, gold], [1, black]], deck: mid, rail: gold }, 17);
  // Tall leaves of a gate along both sides, gold-studded, leaning out like raised shields.
  for (const s of [-1, 1]) for (const [x, h] of [[-3.3, 2.6], [-1.35, 3.0], [0.6, 3.0], [2.5, 2.6]]) {
    const place = (g: THREE.BufferGeometry) => g.rotateX(s * 0.24).translate(x, 0.3, s * (x > 2 ? 1.62 : 1.78));
    kit.plate([[-0.84, 0], [0.84, 0], [0.84, h * 0.73], [0.42, h * 0.96], [-0.42, h * 0.96], [-0.84, h * 0.73]], 0.3, black, { heat: 0.35 }, place);
    kit.plate([[-0.88, h * 0.76], [-0.45, h], [0.45, h], [0.88, h * 0.76], [0.66, h * 0.7], [0.34, h * 0.88], [-0.34, h * 0.88], [-0.66, h * 0.7]], 0.42, gold, { heat: 0.8, line: 0.7 }, place);
    kit.plate([[-0.8, h * 0.32], [0.8, h * 0.32], [0.8, h * 0.44], [-0.8, h * 0.44]], 0.42, gold, { line: 0.5 }, place);
    kit.plate([[-0.1, 0.1], [0.1, 0.1], [0.1, h * 0.86], [-0.1, h * 0.86]], 0.4, mid, { line: 0 }, place);
  }
  // Portcullis prow
  for (const z of [-0.7, -0.23, 0.23, 0.7]) kit.add(new THREE.ConeGeometry(0.22, 1.9, 5).rotateZ(-PI / 2).translate(5.0 - Math.abs(z) * 0.7, 1.35, z), gold);
  kit.rod(V(4.3, 1.35, -1.05), V(4.3, 1.35, 1.05), 0.2, black, { line: 0.7 });
  // Central keep with a brazier
  kit.rod(V(-2.2, 1), V(-2.2, 3.6), 1.05, black, {}, 0.9, 8);
  kit.rod(V(-2.2, 3.5), V(-2.2, 3.95), 1.2, gold, {}, 1.35, 8);
  for (let i = 0; i < 6; i++) kit.box(-2.2 + cos((i * PI) / 3) * 1.1, 4.2, sin((i * PI) / 3) * 1.1, 0.4, 0.55, 0.5, black, { line: 0.7 }, (-i * PI) / 3);
  kit.add(new THREE.OctahedronGeometry(0.75).scale(1, 1.4, 1).translate(-2.2, 4.6, 0), 0xff8a1c, { heat: 2 });
  kit.add(new THREE.OctahedronGeometry(0.42).scale(1, 1.5, 1).translate(-2.05, 4.75, 0.4), 0xffe27a, { heat: 2, line: 0 });
  gunHouse(kit, 2.1, 1.55, 0.66, mid, gold);
  kit.mast(0.15, 1, 5.9, 0x3a3546, 0.2);
  kit.sail(0.15, 5.6, 2.5, 1.5, CELL.gate, { yard: gold });
  kit.flag(0.15, 6.9, 1.7, 0.8, CELL.gate).rod(V(0.15, 5.9), V(0.15, 7), 0.08, gold, { line: 0.6 });
}

function admiral(kit: Kit) {
  const white = 0xfffaf0, lava = 0xff5a1c, hot = 0xffd23f;
  kit.hull({ beam: 1.55, sheer: (t) => wave(t, 1.85, 1.25, 1.9), transom: 0.8, shoulder: 0.54, rake: 1.3, bands: [[0.42, 0x8d1f1a], [0.52, gold], [0.88, white], [1, gold]], deck: 0x5a3b3a, rail: white }, 18);
  kit.ports(0.24, 0.72, 7, 0.72, 0.14, 0x4a1616, gold);
  // Cracked basalt vents down the deck
  for (const [x, z, r] of [[2.6, 0, 0.8], [0.35, 0.5, 0.66], [-1.75, 0.05, 0.78]]) {
    kit.add(new THREE.CylinderGeometry(r * 0.7, r * 1.3, 0.75, 7).translate(x, 1.25, z), 0x33262e);
    kit.rod(V(x, 1.6, z), V(x, 1.68, z), r * 0.66, lava, { heat: 2, line: 0 }, r * 0.62, 7).rod(V(x, 1.66, z), V(x, 1.72, z), r * 0.36, hot, { heat: 2, line: 0 }, r * 0.34, 6);
    for (let i = 0; i < 5; i++) kit.box(x + cos(i * 1.26 + x) * r * 1.25, 0.95, z + sin(i * 1.26 + x) * r * 1.1, r * 1.3, 0.16, 0.2, lava, { heat: 2, line: 0 }, -(i * 1.26 + x));
  }
  const top = kit.castle(0, 0.23, 1.2, white, 0xc9935a, gold);
  kit.rod(V(-3.95, top), V(-3.95, top + 1.0), 0.82, white, {}, 0.78, 10);
  kit.ball(V(-3.95, top + 1.0), [0.95, 0.75, 0.95], gold, {}, 10);
  kit.rod(V(-3.95, top + 1.6), V(-3.95, top + 2.5), 0.09, gold, { line: 0.6 }, 0.02);
  const fore = kit.castle(0.76, 0.93, 0.5, white, 0xc9935a, gold);
  // Sunburst prow: seven gold blades around a molten core
  for (let i = -3; i <= 3; i++) kit.add(new THREE.ConeGeometry(0.24, 1.8 - Math.abs(i) * 0.16, 4).translate(0, 1.15, 0).rotateX(i * 0.52).rotateZ(-1.0).translate(4.6, fore + 0.35, 0), i % 2 ? 0xffd25e : gold, { heat: 0.5 });
  kit.ball(V(4.75, fore + 0.45), 0.5, lava, { heat: 2 }, 9);
  for (const [x, h, w] of [[1.45, 5.3, 1.85], [-0.75, 6.1, 2.15], [-2.7, 5.2, 1.6]]) {
    kit.mast(x, 0.9, h + 0.7, 0x7b2c1f).nest(x, h + 0.1, gold);
    kit.sail(x, h, 2.45, w, CELL.admiral, { belly: 0.7, yard: gold });
  }
  kit.flag(-0.75, 7.6, 2.1, 1, CELL.admiral).rod(V(-0.75, 6.6), V(-0.75, 7.7), 0.07, gold, { line: 0.6 });
}

function reynard(kit: Kit) {
  const crimson = 0xb3152b, black = 0x231a2e, fur = 0xe5592b, bone = 0xfff1dc;
  kit.hull({ beam: 1.6, sheer: (t) => wave(t, 2.2, 1.15, 1.75), transom: 0.82, shoulder: 0.5, rake: 1.4, bands: [[0.46, 0x15101d], [0.6, crimson], [0.7, gold], [1, black]], deck: 0x8a5233, rail: crimson }, 18);
  kit.ports(0.26, 0.72, 7, 0.74, 0.16, crimson, gold);
  const low = kit.castle(0, 0.28, 1.0, crimson, 0x8a5233, gold);
  kit.box(-4.05, low + 0.5, 0, 1.3, 1, 2.0, black).box(-4.05, low + 1.05, 0, 1.6, 0.18, 2.3, gold);
  for (const z of [-0.6, 0, 0.6]) kit.box(-3.38, low + 0.5, z, 0.06, 0.5, 0.34, 0xffb52e, { heat: 2, line: 0 });
  for (const s of [-1, 1]) kit.lantern(V(-4.95, low + 1.7, s * 0.95), 0.32, 0xff9a2a);
  kit.lantern(V(-4.95, low + 2.2, 0), 0.4, 0xffc53d);
  // Fox prow: long muzzle, white cheeks and two tall ears that read from above
  kit.tube([V(3.4, 1.2), V(4.3, 1.7), V(4.7, 2.5)], 0.75, fur, {}, 6, 0.9);
  kit.ball(V(4.8, 2.75), [0.95, 0.72, 0.92], fur, {}, 10);
  kit.add(new THREE.ConeGeometry(0.62, 2.1, 7).rotateZ(-PI / 2 - 0.12).scale(1, 0.75, 1).translate(6.1, 2.4 - 0.45, 0).translate(0, 0.55, 0), fur, { heat: 0.4 });
  kit.ball(V(7.05, 2.5), 0.2, black, { line: 0.6 }, 7);
  for (const s of [-1, 1]) {
    kit.add(new THREE.ConeGeometry(0.42, 1.6, 4).rotateX(s * 0.35).rotateZ(0.5).translate(4.2, 3.75, s * 0.62), fur);
    kit.add(new THREE.ConeGeometry(0.22, 1.0, 4).rotateX(s * 0.35).rotateZ(0.5).translate(4.36, 3.68, s * 0.64), black, { line: 0 });
    kit.add(new THREE.ConeGeometry(0.45, 1.5, 5).rotateX(s * 1.9).rotateY(s * 0.6).translate(4.6, 2.35, s * 1.0), bone);
    kit.ball(V(5.45, 3.02, s * 0.5), [0.22, 0.14, 0.14], 0xffd84a, { heat: 2, line: 0.5 }, 7);
    // Brush of a tail curling up each quarter
    kit.tube([V(-4.6, 1.3, s * 1.45), V(-5.6, 1.7, s * 1.9), V(-6.3, 2.8, s * 1.6)], 0.42, fur, {}, 8, 0.75);
    kit.ball(V(-6.35, 3.0, s * 1.55), [0.36, 0.5, 0.36], bone, {}, 8);
  }
  for (const [x, h, w] of [[1.7, 5.7, 2.0], [-0.7, 6.6, 2.4], [-2.85, 5.9, 1.75]]) {
    kit.mast(x, 0.8, h + 0.8, 0x3a2430, 0.17).nest(x, h + 0.12, crimson);
    kit.sail(x, h, 2.75, w, CELL.fox, { rag: 0.9, yard: 0x3a2430 });
  }
  kit.flag(-0.7, 8.4, 2.4, 1.15, CELL.foxFlag, 0xffffff, 0.45).rod(V(-0.7, 7.2), V(-0.7, 8.5), 0.08, black, { line: 0.6 });
}

function trader(kit: Kit) {
  kit.hull({ beam: 1.75, sheer: (t) => wave(t, 1.7, 0.95, 1.6), transom: 0.86, shoulder: 0.55, blunt: 2.8, rake: 0.8, bands: [[0.5, 0x5c2f1c], [0.8, 0xa65a2a], [1, 0x7c3f1f]], deck: plank, rail: 0xf3c26b });
  const top = kit.castle(0, 0.2, 0.7, 0xa65a2a, plank, 0xf3c26b);
  kit.plate([[-1.15, 0], [-0.75, 0.55], [0.75, 0.55], [1.15, 0]], 2.4, 0x2d8f86, {}, (g) => g.translate(-3.9, top + 0.7, 0)).box(-3.9, top + 0.35, 0, 1.3, 0.75, 1.7, cream);
  for (const [x, z, s, c] of [[2.4, 0.4, 0.85, 0xd99a4e], [2.5, -0.55, 0.75, 0xc27f3a], [-1.6, 0.6, 0.85, 0xc27f3a], [-1.4, -0.5, 0.95, 0xd99a4e], [-1.5, 0.05, 0.7, 0xe8b368]])
    kit.box(x, (s === 0.7 ? 1.6 : 0.62) + s / 2, z, s, s, s, c, { line: 0.8 }, x * z);
  kit.barrel(3.3, 0.75, 0, 0.36).lantern(V(3.9, 2.2), 0.28, 0xff6a3c);
  for (const [x, h, w] of [[0.7, 5.7, 1.95], [-2.5, 4.9, 1.5]]) {
    kit.mast(x, 0.6, h + 0.5);
    // Battened fans: narrow at the yard and wide at the foot
    kit.sail(x, h, 3.1, w * 0.72, CELL.trader, { foot: 1.5, belly: 0.4 });
  }
  kit.flag(0.7, 6.6, 1.5, 0.7, CELL.white, 0xffd25e, 0.4);
}

const makers: Record<Exclude<ShipKind, "merry">, (kit: Kit) => void> = {
  sunny: addSunny, heron: (k) => jadeHeron(k, false), night: (k) => jadeHeron(k, true),
  cutter, brig, mortar, rammer, powder, warship, seaking, turret, axehand, gatekeeper, admiral, reynard, trader,
};

export function shipGeometry(kind: ShipKind, merry: MerryParts) {
  const kit = new Kit();
  if (kind === "merry") addMerry(kit, merry);
  else makers[kind](kit);
  return kit.bake();
}
