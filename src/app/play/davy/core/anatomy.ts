import type { Pirate } from "./costumes";
import { drawLeg } from "./limbArt";
import { type Pen } from "./stage";
import type { Joints } from "./motion";

// Hip height, jacket length, shoulder breadth, thigh and upper-arm radii, head size.
// All measurements are in the same 200-unit space as the contact points.
export const builds = {
  luffy: [71, 1.13, 1.09, 12, 9, 88],
  zoro: [69, 1.13, 1.24, 12, 10, 81],
  nami: [78, 1.07, 0.92, 9, 6.6, 79],
  sanji: [81, 1.1, 1, 9.2, 7.7, 77],
  robin: [77, 1.07, 0.93, 9, 6.8, 81],
  jinbe: [49, 1.5, 2.01, 14, 15, 95],
  usopp: [74, 1.14, 1.02, 11, 7.4, 84],
  chopper: [45, 0.86, 0.92, 8, 6, 128],
  franky: [58, 1.31, 1.68, 11, 14, 91],
  brook: [85, 1.01, 0.8, 6.8, 5.9, 83],
  makino: [75, 1.1, 0.95, 9, 7, 80],
  zeff: [66, 1.16, 1.35, 12, 10, 88],
  crocus: [65, 1.23, 1.4, 12, 10, 92],
  iceburg: [78, 1.12, 1.08, 10, 8, 78],
  rayleigh: [69, 1.1, 1.18, 11, 9.8, 84],
  morgan: [63, 1.25, 1.62, 11.7, 13, 86],
  lucci: [77, 1.09, 1.1, 10, 8.8, 84],
  akainu: [66, 1.26, 1.51, 13, 11, 88],
  reynard: [70, 1.12, 1.17, 11, 9.5, 95],
} satisfies Record<Pirate, number[]>;

export type Point = [number, number];
export const anchors = () => ({ near: [0, 0] as Point, far: [0, 0] as Point, mouth: [0, 0] as Point });
export type Anchors = ReturnType<typeof anchors>;
export function shoulder(id: Pirate, near: boolean, twist = 0): Point {
  const [, length, breadth] = builds[id];
  return [(near ? -15 : 15) * breadth + (near ? twist : -twist), -38 * length + (near ? -0.35 : 0.35) * twist];
}

// Trial props are drawn in world space. Carry the same transforms used to paint
// the torso into the trial, including its lean, squash, direction and head tilt.
export function project(out: Anchors, id: Pirate, j: Joints, x: number, y: number, sx: number, sy: number, turn: number) {
  const [hip, length, , , , w] = builds[id];
  if (id === "chopper") {
    sx *= 0.84;
    sy *= 0.82;
  }
  function place(dest: Point, [u, v]: Point) {
    const dx = sx * (j.shift + Math.cos(j.pitch) * u - Math.sin(j.pitch) * v);
    const dy = sy * (Math.sin(j.pitch) * u + Math.cos(j.pitch) * v - hip + j.drop);
    dest[0] = x + dx * Math.cos(turn) - dy * Math.sin(turn);
    dest[1] = y + dx * Math.sin(turn) + dy * Math.cos(turn);
  }
  place(out.near, shoulder(id, true, j.twist));
  place(out.far, shoulder(id, false, j.twist));
  place(out.mouth, [
    w * (0.11 * Math.cos(j.tilt) + 0.105 * Math.sin(j.tilt)),
    -45 * length + w * (0.11 * Math.sin(j.tilt) - 0.105 * Math.cos(j.tilt)),
  ]);
}
export function leg(c: Pen, id: Pirate, near: boolean, j: Joints) {
  const [hip, , , w] = builds[id],
    lift = near ? j.liftBack : j.liftFront;
  const a: Point = [j.shift + (near ? -1 : 1) * Math.min(w * 0.85, 11), -hip + j.drop],
    d: Point = [near ? j.back : j.front, -lift];
  const dx = d[0] - a[0],
    dy = d[1] - a[1];
  // Foot contact is the heel. Tuck the knee forward as the heel comes
  // off the ground, keeping the two segments similar in length on a kick.
  const air = Math.min(1, lift / hip),
    reach = Math.max(1, Math.hypot(dx, dy));
  const extension = Math.min(1, Math.abs(dx) / hip);
  const swing = Math.min(1, air * 2.2);
  const bend = (hip * 0.105 + 0.58 * j.drop + swing * hip * 0.31) * (1 - 0.92 * extension);
  // Fold the knee towards the chest on the passing drawing. A lifted leg
  // can swing beneath the hip without moving the supporting ankle.
  const b: Point = [a[0] + dx * (0.64 - 0.18 * swing) + (bend * dy) / reach, a[1] + dy * 0.48 - (bend * dx) / reach];
  const planted = Math.max(0, 1 - swing - Math.max(0, j.drop) / 22);
  b[0] += (d[0] - b[0]) * 0.55 * planted;
  drawLeg(c, id, near, a, b, d, w, near ? j.rollBack : j.rollFront);
}
