import { Fittings, V, facing, patch, white } from "./goingMerry";
import { dark, detail, gold, line, sides } from "./sunnyHull";

const { sin, cos, PI, sqrt } = Math;
const sun = 0xffcc12,
  ivory = 0xffecad,
  ink = 0x281623;

// The shield sits on a raked stem. Only the mane and crossbones share
// that rake, so the lion looks out towards the horizon.
function shield(x: number, y = 0, z = 0) {
  return V(4.91 + x * 0.977 - y * 0.213, 2.77 + y * 0.977 + x * 0.213, z);
}

export function buildLion(f: Fittings) {
  const polar = (x: number, r: number, a: number) => shield(x, r * cos(a), r * sin(a));
  for (const [a, b, r, R, c] of [
    [-0.81, -0.21, 1.36, 1.74, 0x851c18],
    [-0.21, -0.081, 1.74, 1.805, 0xb35b14],
    [-0.081, 0.048, 1.805, 1.784, gold],
    [0.048, 0.07, 1.304, 1.26, 0xae5214],
    [0.07, 0.086, 1.26, 1.26, dark],
    [0.086, 0.36, 0.891, 0.74, 0x492426],
  ])
    f.rod(shield(a), shield(b), c, r, R, 72);
  for (let i = 0; i < 12; i++) f.ball(polar(0.051, 1.532, (i * PI) / 6), sun, 0.146, 0.16, 0.16, 18);

  for (const s of sides)
    for (const d of sides) {
      const bone = (t: number, w = 0) => shield(0.28, d * t + s * w, s * t - d * w);
      f.rod(bone(0.35), bone(1.435), white, 0.128, 0.108, 16);
      for (const w of sides) f.ball(bone(1.445, 0.089 * w), white, 0.179, 0.18, 0.18, 20);
    }

  // Seven swept, tapered rays. Each section is a flattened oval with a
  // forward crest. The bottom pair curl up to leave the chin exposed.
  for (let i = -3; i <= 3; i++) {
    const a = [0, 0.738, 1.391, 2.24][Math.abs(i)] * Math.sign(i);
    const ray = (u: number, t: number) => {
      const angle = a - Math.sign(i) * 0.27 * t * t;
      const r = 0.49 + (Math.abs(i) === 3 ? 1.094 : 1.166) * t;
      const w = (0.294 + 0.219 * sin(t * PI)) * (1 - t) ** 0.81;
      const side = w * sin(2 * PI * u);
      const x = 0.757 - 0.274 * t + 0.515 * t ** 4 + w * 0.65 * cos(2 * PI * u);
      return shield(x, r * cos(angle) - side * sin(angle), r * sin(angle) + side * cos(angle));
    };
    const spine = shield(0.59);
    f.add(
      facing(patch(detail(24), detail(22), ray), (p) =>
        p
          .clone()
          .sub(spine)
          .addScaledVector(V(-0.213 * cos(a), 0.977 * cos(a), sin(a)), -1),
      ),
      0xff601b,
    );
  }

  const face = (x: number, y = 0, z = 0) => V(5.68 + x, 2.95 + y, z);
  f.ball(face(0), sun, 0.765, 0.805, 0.807, 56);
  for (const s of sides) {
    // Paint the eye rings directly around the curvature of the head.
    const eye = (y: number, z: number, offset: number) => {
      const h = 0.176 + y,
        w = s * 0.427 + z * 0.81 - s * y * 0.11;
      return face(0.765 * sqrt(1 - (h / 0.805) ** 2 - (w / 0.807) ** 2) + offset, h, w);
    };
    for (const [r, color, depth] of [
      [0.168, ink, 0.005],
      [0.154, white, 0.008],
      [0.12, 0x15101b, 0.012],
    ]) {
      const iris = patch(detail(36), 5, (u, v) => eye(r * v * sin(2 * PI * u), r * v * cos(2 * PI * u), depth));
      f.add(
        facing(iris, () => V(1, 0)),
        color,
      );
    }
    f.ball(eye(0.054, 0.039, 0.014), white, 0.02);
  }
  const muzzle = (y: number, z = 0) =>
    face(0.706 + 0.323 * sqrt(Math.max(0, 1 - (y / 0.365) ** 2 - (z / 0.38) ** 2)), y - 0.147, z);
  f.ball(face(0.706, -0.147), ivory, 0.323, 0.365, 0.38, 40);
  line(f, (t) => muzzle(0.102 * (2 * t - 1) ** 2 - 0.068, 0.376 * (2 * t - 1)), ink, 0.014);
  line(f, (t) => muzzle(0.217 * t - 0.068), ink, 0.014);
  f.ball(muzzle(0.169), 0x54271c, 0.063, 0.091, 0.107, 22);
  f.ball(muzzle(0.177).add(V(0.058, 0.023, 0.022)), 0xcd8f61, 0.013);
}
