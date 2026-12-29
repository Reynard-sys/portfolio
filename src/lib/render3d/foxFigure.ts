import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import { Fittings, V, facing, patch } from "./goingMerry";
import { PAINT, detail, sides } from "./foxLines";
import { blendShapes, carve, egg, lock, meet, paintSkin, skinField, type Field, type Marking, type Skin } from "./sculpt";

/* ============================================================================
   THE FOX
   Head, ruff, chest and forelegs are one carving that swallows the stem of the
   ship, so she reads as a fox leaping out of her own bow. Three tails rise from
   a gold ring at the stern.
   ============================================================================ */

const { sin, cos, PI, abs } = Math;
const { lerp, smoothstep } = THREE.MathUtils;

type Vec = readonly [number, number, number];

/** Saw-toothed edge of a fur marking; `turns` teeth round the limb. */
const teeth = (angle: number, turns: number) => {
  const t = ((((angle / (2 * PI)) * turns) % 1) + 1) % 1;
  return 1 - abs(2 * t - 1);
};

/* ---- Shapes, port side; the kit mirrors them ---- */

const nose = egg([6.66, 3.56, 0], [0.2, 0.175, 0.24], 0.03, [0, 0, -0.25]);
const browSpot = egg([5.72, 4.1, 0.43], [0.15, 0.1, 0.2], 0.05, [-0.32, -0.6, 0.3]);
const eye = egg([5.84, 3.74, 0.52], [0.2, 0.225, 0.165], 0.02, [-0.25, 0.75, 0.16]);
const glint = egg([6.0, 3.83, 0.52], [0.12, 0.066, 0.052], 0.02);
const upperCheek = lock([[5.3, 3.22, 0.55], [4.85, 3.2, 1.05], [4.42, 3.42, 1.46], [4.18, 3.92, 1.74]], [0.4, 0.4, 0.27, 0.015], 0.05, 0.6, [0.55, 0.35, 0.75]);
const lowerCheek = lock([[5.3, 2.93, 0.45], [4.88, 2.78, 0.9], [4.5, 2.78, 1.24], [4.24, 3.06, 1.5]], [0.36, 0.34, 0.22, 0.015], 0.045, 0.6, [0.5, -0.3, 0.8]);
const ear = lock([[4.72, 3.92, 0.56], [4.68, 4.45, 0.78], [4.56, 5.02, 1.0], [4.4, 5.56, 1.16]], [0.56, 0.5, 0.29, 0.02], 0.12, 0.46, [0.9, 0.12, 0.28]);
const earHollow = lock([[5.03, 4.16, 0.74], [4.95, 4.57, 0.91], [4.76, 5.06, 1.09]], [0.26, 0.27, 0.03], 0.04, 0.7, [0.9, 0.12, 0.28]);
const muzzle = lock([[5.5, 3.3, 0], [6.0, 3.32, 0], [6.5, 3.42, 0]], [0.6, 0.43, 0.27], 0.34);
const jaw = egg([5.3, 2.98, 0], [0.88, 0.48, 0.74], 0.22, [0, 0, 0.16]);
const pads = egg([6.32, 3.3, 0.14], [0.3, 0.2, 0.22], 0.12);
const neck = lock([[4.75, 3.2, 0], [4.45, 2.4, 0], [4.15, 1.5, 0], [3.75, 0.7, 0]], [0.8, 0.76, 0.86, 0.6], 0.25);
const bib = lock([[4.62, 2.3, 0], [4.98, 1.78, 0], [5.0, 1.05, 0], [4.76, 0.35, 0], [4.5, -0.22, 0]], [0.34, 0.48, 0.44, 0.27, 0.02], 0.06);
const bibSide = lock([[4.52, 2.28, 0.34], [4.84, 1.82, 0.52], [4.84, 1.22, 0.56], [4.6, 0.6, 0.46]], [0.32, 0.38, 0.28, 0.02], 0.045);
const wing = lock([[4.45, 2.28, 0.42], [4.5, 2.05, 0.86], [4.24, 1.74, 1.16], [3.9, 1.56, 1.36]], [0.32, 0.38, 0.27, 0.015], 0.045, 0.62, [0.5, 0.45, 0.8]);
const leg = lock([[4.2, 1.6, 0.72], [4.36, 1.08, 0.88], [4.78, 0.76, 0.9], [5.26, 0.62, 0.84], [5.64, 0.44, 0.8]], [0.44, 0.45, 0.36, 0.27, 0.26], 0.09);
const paw = egg([5.8, 0.35, 0.8], [0.38, 0.235, 0.295], 0.1, [0, 0, -0.3]);
const toes = [-1, 0, 1].map((i) => egg([6.08 - 0.04 * abs(i), 0.25, 0.8 + i * 0.17], [0.16, 0.145, 0.108], 0.03, [0, 0, -0.3]));
const quiff = [
  lock([[4.85, 4.36, 0], [5.2, 4.66, 0], [5.56, 4.62, 0], [5.74, 4.4, 0]], [0.16, 0.17, 0.12, 0.015], 0.06),
  lock([[4.8, 4.34, 0.16], [5.12, 4.58, 0.25], [5.42, 4.52, 0.34], [5.55, 4.34, 0.38]], [0.14, 0.15, 0.1, 0.015], 0.05),
];
// Overlapping locks lie down the nape like feathers; this is the view from the foredeck
const NAPE: Vec = [1, 0.25, 0];
const scruff = [
  lock([[4.4, 4.28, 0], [3.98, 3.98, 0], [3.72, 3.55, 0], [3.5, 3.2, 0]], [0.3, 0.34, 0.25, 0.015], 0.035, 0.5, NAPE),
  lock([[4.4, 4.02, 0.36], [4.02, 3.78, 0.5], [3.78, 3.4, 0.6], [3.58, 3.08, 0.72]], [0.32, 0.34, 0.24, 0.015], 0.035, 0.5, [1, 0.25, 0.35]),
  lock([[4.4, 3.62, 0.62], [4.12, 3.35, 0.78], [3.95, 3.05, 0.88], [3.8, 2.8, 1.02]], [0.34, 0.32, 0.22, 0.015], 0.035, 0.5, [1, 0.25, 0.7]),
];

const body = [neck, egg([4.92, 3.52, 0], [0.98, 0.94, 0.99], 0.2), egg([5.42, 3.56, 0], [0.72, 0.62, 0.74], 0.35)];
const figure: Field = blendShapes([
  ...body, muzzle, jaw, pads, ear, carve(earHollow), ...scruff, ...quiff,
  upperCheek, lowerCheek, bib, bibSide, leg, paw, ...toes, wing, browSpot, nose,
]);
const neckOnly: Field = blendShapes([neck]);

/* ---- Paint ---- */

const both = (f: Field): Field => (x, y, z) => f(x, y, abs(z));
/** Lower face: cream from the lips back to the cheeks, dipping under each eye. */
const mask = both((x, y, z) => {
  // A rounded patch of orange hangs under each eye
  const hang = Math.sqrt(Math.max(0, 1 - ((x - 5.62) / 0.42) ** 2));
  const line = 3.5 + 0.1 * smoothstep(x, 5.9, 6.5) - 0.44 * hang * smoothstep(z, 0.22, 0.5);
  const face = Math.max(y - line , 4.55 - x);
  return Math.min(face, upperCheek.dist(x, y, z) - 0.035, lowerCheek.dist(x, y, z) - 0.035);
});
const underNeck = both((x, y, z) => Math.max(y - 3.0, 4.42 + 0.35 * z - x));
const MARKINGS: Marking[] = [
  { color: PAINT.cream, mask: underNeck },
  { color: PAINT.cream, mask },
  { color: PAINT.fur, mask: both((x, y, z) => leg.dist(x, y, z) - 0.05), on: [leg] },
  {
    color: PAINT.sock,
    on: [leg, paw],
    mask: both((x, y, z) => {
      const round = Math.atan2(z - 0.88, y - 0.64);
      return Math.max(5.08 - 0.2 * teeth(round, 6) - x, Math.min(leg.dist(x, y, z), paw.dist(x, y, z), ...toes.map((t) => t.dist(x, y, z))) - 0.09);
    }),
  },
  { color: PAINT.cream, mask: both((x, y, z) => Math.min(bib.dist(x, y, z), bibSide.dist(x, y, z), wing.dist(x, y, z)) - 0.022), on: [bib, bibSide, wing] },
  { color: PAINT.cream, mask: both((x, y, z) => earHollow.dist(x, y, z) - 0.025), on: [earHollow] },
  {
    color: PAINT.sock,
    on: [ear],
    mask: both((x, y, z) => 5.12 - 0.14 * teeth(Math.atan2(z - 1.0, x - 4.56), 5) - y),
  },
  { color: PAINT.cream, mask: both((x, y, z) => browSpot.dist(x, y, z) - 0.03), on: [browSpot] },
  // The lid slants down toward the nose: a fox with a plan
  { color: PAINT.ink, mask: both((x, y, z) => Math.max(eye.dist(x, y, z) - 0.012, y - 3.79 - 0.42 * (z - 0.35))), on: [eye] },
  { color: 0xffffff, mask: both(glint.dist), on: [glint] },
  { color: PAINT.ink, mask: both((x, y, z) => nose.dist(x, y, z) - 0.012), on: [nose] },
];

/** Carving is costly, so each figure is kept for every scene that sails the ship. */
const carvings = new Map<number, THREE.BufferGeometry>();
const fineCell = () => ({ high: 0.05, medium: 0.065, low: 0.085 })[getDetailTier()];

/** `cell` is the size of the chisel: larger is coarser. */
export function foxFigure(cell = fineCell()): THREE.BufferGeometry {
  let carved = carvings.get(cell);
  if (!carved) {
    carved = paintSkin(skinField(figure, [3.1, -0.5, 0], [7.05, 5.85, 1.95], cell), PAINT.fur, MARKINGS);
    carvings.set(cell, carved);
  }
  return carved.clone();
}

const COLLAR = V(4.5, 2.46);
const collarFore = V(0.95, -0.31).normalize();
const collarUp = V(0.31, 0.95).normalize();
/** Where the collar lies on the neck, `a` radians round from the front. */
function collarAt(a: number) {
  const dir = collarFore.clone().multiplyScalar(cos(a)).add(V(0, 0, sin(a)));
  return { dir, p: meet(neckOnly, COLLAR, dir) };
}

/** Where the bell hangs from the collar. */
export const bellAt = () => {
  const { dir, p } = collarAt(0);
  return p.addScaledVector(dir, 0.17).addScaledVector(collarUp, -0.06);
};

/** Smile and collar: fitted by walking out to the carved surface. */
export function dressFox(f: Fittings) {
  // The smile hangs from the nose and curls up into each cheek
  for (const s of sides) {
    const smile = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      const from = V(lerp(6.1, 5.55, t), 3.24 - 0.13 * sin(t * PI * 0.8) + 0.16 * t ** 3, 0);
      const dir = V(cos(t * 1.15), 0, s * sin(t * 1.15));
      return meet(figure, from, dir).addScaledVector(dir, 0.002);
    });
    f.curve(smile, PAINT.ink, 0.017, 30);
  }
  f.curve([0, 0.33, 0.66, 1].map((t) => meet(figure, V(6.1, lerp(3.42, 3.24, t)), V(1, 0))), PAINT.ink, 0.017, 10);

  const rounded = (h: number) => 0.13 * Math.sqrt(Math.max(0, 1 - h ** 4));
  f.add(
    facing(
      patch(detail(64), detail(12, 6), (u, v) => {
        const { dir, p } = collarAt(u * PI * 2);
        const h = v * 2 - 1;
        return p.addScaledVector(dir, rounded(h) - 0.02).addScaledVector(collarUp, h * 0.15);
      }),
      (p) => p.clone().sub(COLLAR)
    ),
    PAINT.crimson
  );
  for (const h of [-1, 1])
    f.curve(Array.from({ length: 41 }, (_, i) => {
      const { dir, p } = collarAt((i / 40) * PI * 2);
      return p.addScaledVector(dir, 0.04).addScaledVector(collarUp, h * 0.145);
    }), PAINT.gold, 0.026, 64);
}

/** The bell, hung from the origin so it can swing. */
export function buildBell(f: Fittings) {
  f.add(new THREE.TorusGeometry(0.085, 0.032, detail(10, 6), detail(24, 10)).rotateY(PI / 2), PAINT.gold);
  const c = V(0.13, -0.34);
  f.ball(c, PAINT.gold, 0.265, 0.255, 0.265, 32);
  f.add(new THREE.TorusGeometry(0.262, 0.036, detail(10, 6), detail(40, 14)).rotateX(PI / 2).translate(c.x, c.y - 0.03, 0), PAINT.gold);
  f.rod(V(0, -0.02), V(0.07, -0.16), PAINT.gold, 0.05, 0.09, 14);
  f.ball(V(c.x + 0.225, c.y - 0.1), PAINT.ink, 0.05, 0.05, 0.05, 14);
  f.rod(V(c.x + 0.215, c.y - 0.11), V(c.x + 0.1, c.y - 0.247), PAINT.ink, 0.022, 0.022, 8);
}

/* ---- Tails ---- */

/** Foot of the tails, inside the gold ring. */
export const TAIL_AT = V(-4.25, 2.62);
const TAIL_AXIS = V(-0.72, 0.69).normalize();

const TAILS = [
  { line: [V(0.3, -0.45), V(-0.2, 0.22), V(-0.95, 0.95), V(-1.62, 2.1), V(-1.66, 3.35), V(-1.2, 4.4), V(-0.35, 5.0), V(0.1, 5.75)], r: 1.02, paint: 0.62 },
  ...sides.map((s) => ({
    line: [V(0.3, -0.45), V(-0.16, 0.2, s * 0.1), V(-0.62, 0.72, s * 0.62), V(-1.02, 1.42, s * 1.4), V(-1.02, 2.3, s * 2.06), V(-0.72, 3.0, s * 2.3), V(-0.3, 3.4, s * 2.5), V(-0.1, 3.95, s * 2.85)],
    r: 0.74,
    paint: 0.63,
  })),
];

/** The three brushes, each about its own foot so it can sway inside the ring. `grain` thins the mesh. */
export function foxTails(grain = 1): THREE.BufferGeometry[] {
  return TAILS.map(({ line, r, paint }) => {
    const curve = new THREE.CatmullRomCurve3(line);
    const around = Math.ceil(detail(40, 16) * grain);
    const rows = Math.ceil(detail(64, 24) * grain);
    const skin: Skin = { pos: [], nor: [], tri: [] };
    const length = curve.getLength();
    const frames = Array.from({ length: rows + 1 }, (_, j) => {
      // Rows crowd together at the point
      const t = 1 - (1 - j / rows) ** 1.25;
      const p = curve.getPoint(t);
      const tangent = curve.getTangent(t);
      const side = V(0, 0, 1).cross(tangent).normalize();
      return { t, p, side, other: tangent.clone().cross(side).normalize() };
    });
    const width = (t: number) => {
      const swell = lerp(0.24, 1, smoothstep(t, 0.06, 0.52)) * r;
      return swell * (t < 0.5 ? 1 : (1 - ((t - 0.5) / 0.5) ** 1.9) ** 1.08);
    };
    for (const { t, p, side, other } of frames)
      for (let i = 0; i <= around; i++) {
        const a = (i / around) * PI * 2;
        // Soft lengthwise locks in the fur, gathering toward the point
        const w = width(t) * (1 - 0.055 * smoothstep(t, 0.2, 0.6) * abs(sin(a * 2.5 + t * 2.2)) ** 6);
        const q = p.clone().addScaledVector(side, cos(a) * w).addScaledVector(other, sin(a) * w * 0.94);
        skin.pos.push(q.x, q.y, q.z);
      }
    const stride = around + 1;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < around; i++) {
        const o = j * stride + i;
        skin.tri.push(o, o + 1, o + stride, o + 1, o + stride + 1, o + stride);
      }
    const plain = new THREE.BufferGeometry();
    plain.setAttribute("position", new THREE.Float32BufferAttribute(skin.pos, 3));
    plain.setIndex(skin.tri);
    plain.computeVertexNormals();
    const n = plain.attributes.normal as THREE.BufferAttribute;
    // Close the shading where the skin meets itself
    for (let j = 0; j <= rows; j++) {
      const a = j * stride, b = a + around;
      const m = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, m.x, m.y, m.z);
      n.setXYZ(b, m.x, m.y, m.z);
    }
    const mid = Math.floor(rows / 2) * stride;
    const flip = V(n.getX(mid), n.getY(mid), n.getZ(mid)).dot(V(skin.pos[mid * 3], skin.pos[mid * 3 + 1], skin.pos[mid * 3 + 2]).sub(frames[Math.floor(rows / 2)].p)) < 0;
    if (flip) for (let i = 0; i < skin.tri.length; i += 3) [skin.tri[i], skin.tri[i + 1]] = [skin.tri[i + 1], skin.tri[i]];
    skin.nor = Array.from(n.array, (v) => (flip ? -v : v));
    plain.dispose();

    // Cream tip with a toothed edge, measured on the brush itself
    const v = V(0, 0);
    const tip: Field = (x, y, z) => {
      v.set(x, y, z);
      let best = Infinity, at = frames[0];
      for (const fr of frames) {
        const d = fr.p.distanceToSquared(v);
        if (d < best) {
          best = d;
          at = fr;
        }
      }
      // Slide between rows so the edge is smooth
      const d = v.sub(at.p);
      const t = at.t + d.dot(at.side.clone().cross(at.other)) / length;
      return paint - 0.02 + 0.13 * teeth(Math.atan2(d.dot(at.other), d.dot(at.side)), 6) - t;
    };
    return paintSkin(skin, PAINT.fur, [{ color: PAINT.cream, mask: tip }]);
  });
}

/** Gold ring that holds the tails, and the carved knee that ties it to the hull. */
export function buildTailRing(f: Fittings) {
  const at = (d: number) => TAIL_AT.clone().addScaledVector(TAIL_AXIS, d);
  // Solid stock from inside the counter up through the rail
  f.rod(at(-1.35), at(0.05), PAINT.fur, 0.42, 0.4, 28);
  f.rod(at(-0.22), at(0.3), PAINT.gold, 0.47, 0.5, 36);
  for (const [d, r, t] of [[-0.22, 0.47, 0.075], [0.04, 0.49, 0.04], [0.3, 0.485, 0.085]] as const) {
    f.add(
      new THREE.TorusGeometry(r, t, detail(12, 6), detail(48, 16))
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), TAIL_AXIS))
        .translate(...at(d).toArray()),
      PAINT.gold
    );
  }
}
