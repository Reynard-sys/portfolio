import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import { Fittings, V, facing, oak, patch, pine, white } from "./goingMerry";

const { PI, sin, cos, sqrt } = Math;
const { lerp } = THREE.MathUtils;
export const sides = [-1, 1];
export const red = 0xc61924,
  gold = 0xffbd25,
  dark = 0x272333,
  cream = 0xffdd91;
const seam = 0x562a1c;
export const beam = 2.34,
  length = 4.42,
  lawn = 1.76;
type Point = THREE.Vector3;
type Path = (t: number) => Point;
const up = () => V(0, 1);
const outward = (p: Point) => V(p.x * 0.25, 0, p.z);

export function detail(n: number) {
  const tier = getDetailTier();
  return tier === "high" ? n : Math.ceil(n * (tier === "medium" ? 0.75 : 0.55));
}

export function line(f: Fittings, path: Path, color: number, radius: number, n = 24) {
  f.curve(
    Array.from({ length: n + 1 }, (_, i) => path(i / n)),
    color,
    radius,
    n,
  );
}

export function rail(f: Fittings, path: Path, count: number, height = 0.26) {
  for (const h of [0, height]) line(f, (t) => path(t).add(V(0, h)), white, 0.036, count + 2);
  for (let i = 0; i <= count; i++) {
    const p = path(i / count);
    f.rod(p, p.clone().add(V(0, height)), white, 0.025);
  }
}

// Cross sections narrow below the waterline. The forward frames lean out
// above it, supporting the tilted lion shield and the paw anchors.
function frame(x: number, y: number, s: number, out = 0) {
  const u = x / length,
    d = Math.max(0, 1.65 - y);
  const r = sqrt(Math.max(0, 1 - (d / 3.06) ** 2));
  const z = beam * sqrt(Math.max(0, 1 - u ** 4)) * r;
  return V(
    x * r + Math.max(0, y - 1.65) * 0.21 * Math.max(0, u) ** 6 + u ** 5 * out,
    y,
    s * (z + out * sqrt(Math.max(0, 1 - u ** 6))),
  );
}

function planking(f: Fittings) {
  for (const s of sides) {
    const at = (u: number, y: number, out = 0) => {
      // Tuck the stern beneath the wraparound gallery.
      const x = length * cos(PI * u);
      const cut = THREE.MathUtils.smoothstep(-x, 2.27, 2.76);
      const point = frame(x, y - cut * Math.max(0, y - 0.77) * 0.66, s, out);
      point.z *= 1 - 0.11 * cut * THREE.MathUtils.smoothstep(y, 0.63, lawn);
      return point;
    };
    for (let i = 0; i < 15; i++) {
      const a = Math.asin((1.65 - lawn) / 3.06);
      const level = (v: number) => 1.65 - 3.06 * sin(lerp(a, PI / 2, (i + v) / 15));
      const color = [0xc37d45, 0xd79659, 0xc68952, 0xde9d62, 0xc3804e][i % 5];
      for (const [lo, hi, tint] of [
        [0, 0.945, color],
        [0.945, 1, seam],
      ]) {
        f.add(
          facing(
            patch(detail(84), 2, (u, v) => at(u, level(lerp(lo, hi, v)))),
            outward,
          ),
          tint,
        );
      }
    }
    // Sweeping black wale and pair of lower stern ports.
    const wale = (u: number, v: number) => {
      const x = 3.01 - 6.8 * u;
      return frame(x, -0.31 + (1.015 + 0.31 * u) * (2 * u - 1) ** 4 + 0.22 * v, s, 0.057);
    };
    f.add(facing(patch(detail(64), 2, wale), outward), dark);
    for (const h of [0, 1]) line(f, (u) => wale(u, h), dark, 0.023, 42);
    for (const x of [-2.98, -3.65]) port(f, frame(x, 0.66, s, 0.06), V(-0.4, -0.25, s), 0.18);
  }
  // Centre keel
  for (const s of sides) {
    line(f, (t) => frame(s * length, 1.65 - 3.06 * sin((t * PI) / 2), 1, 0.02), dark, 0.117, 36);
  }
}

function port(f: Fittings, p: Point, axis: Point, r: number) {
  const at = (d: number) => p.clone().addScaledVector(axis, d);
  f.rod(at(-0.14), at(0.07), white, r * 1.05, r, 24);
  f.rod(at(0.067), at(0.08), 0x847677, r * 0.68, r * 0.66, 20);
  f.rod(at(0.079), at(0.085), 0x171322, r * 0.51, r * 0.55, 20);
  f.add(
    new THREE.TorusGeometry(r * 0.8, r * 0.16, 6, detail(28))
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), axis.clone().normalize()))
      .translate(...at(0.079).toArray()),
    white,
  );
}

function dock(f: Fittings, s: number) {
  const z = beam + 0.18,
    y = 0.612;
  const at = (d: number) => V(0, y, s * (z + d));
  f.rod(at(-0.58), at(0), dark, 1.09, 1.14, 64);
  f.rod(at(0), at(0.018), seam, 0.984, 0.984, 64);
  for (let i = 0; i < 7; i++) {
    const plank = patch(1, 8, (u, v) => {
      const h = ((i + 0.955 * v) * 2) / 7 - 1;
      return at(0.024).add(V((2 * u - 1) * 0.981 * sqrt(1 - h * h), h * 0.981));
    });
    f.add(
      facing(plank, () => V(0, 0, s)),
      [0xc58854, 0xd69b5d, 0xdc9e65][i % 3],
    );
  }
  for (const [r, t, c] of [
    [1.07, 0.081, dark],
    [0.984, 0.023, 0x775139],
  ]) {
    f.add(new THREE.TorusGeometry(r, t, 8, detail(64)).translate(0, y, s * (z + 0.031)), c);
  }
  // Raised, serifed channel numeral, mirrored into the local reading frame.
  for (const [a, b, w] of [
    [0, 0.038, 0.132],
    [0.038, 0.075, 0.106],
  ]) {
    const color = a ? red : 0x681622;
    const p = (x: number, h: number) => V(s * x, y + h, s * (z + 0.03 + (a + b) / 2));
    f.box(p(0.025, 0.04), color, w * 2, 1.32, b - a);
    f.box(p(0, -0.624), color, 0.5 + w * 0.6, w * 1.35, b - a + 0.003);
    f.add(
      new THREE.BoxGeometry(0.43, w * 1.5, b - a + 0.003).rotateZ(0.48 * s).translate(...p(-0.109, 0.557).toArray()),
      color,
    );
  }
}

// Red panels between nested quarter ellipses. The raised white edges follow
// the same surface so the trim stays flush as the hull curves away.
function bulwarks(f: Fittings, s: number, dir: number) {
  const fore = dir > 0,
    top = fore ? 3.43 : 2.84;
  const end = fore ? 3.04 : 2.71;
  const arc = (u: number, v: number, out = 0.09) => {
    const a = (u * PI) / 2;
    const x = dir * (0.36 + lerp(1.06, end - 0.36, v) * sin(a));
    return frame(x, top - (top - lerp(1.58, 0.458, v)) * cos(a), s, out);
  };
  const normal = () => V(0, 0, s);
  f.add(facing(patch(detail(48), 10, arc), normal), red);
  f.add(
    facing(
      patch(detail(42), 6, (u, v) => arc(u, v, -0.055)),
      () => V(0, 0, -s),
    ),
    white,
  );
  for (const v of [0, 1]) {
    const edge = (u: number, h: number) => arc(u, v, lerp(-0.068, 0.145, h));
    f.add(
      facing(patch(detail(40), 1, edge), () => V(dir * (v * 2 - 1), 1 - v * 2)),
      white,
    );
    line(f, (t) => arc(t, v, 0.113), white, 0.102, 44);
  }
  line(f, (t) => arc(1, t, 0.04), white, 0.122);
  for (const u of fore ? [0.342, 0.557, 0.788] : [0.458, 0.74]) {
    const p = arc(u, 0.51);
    port(f, p, V(dir * 0.14, 0, s), 0.202);
  }
  const wall = (u: number, v: number) =>
    frame(dir * (1.42 + (end - 1.42) * u), lerp(fore ? lawn : 0.964, top, v), s, -0.024);
  f.add(facing(patch(22, 1, wall), normal), red);
  if (!fore) {
    line(f, (t) => frame(-end, 0.984 + t * 1.856, s, 0.028), white, 0.108);
    return;
  }
  const center = arc(1, 0, 0.17);
  f.rod(center.clone().add(V(0, 0, -s * 0.29)), center, white, 0.453, 0.453, 44);
  line(
    f,
    (t) => {
      const a = 4.75 + 10.8 * t;
      return center.clone().add(V(-cos(a) * (0.45 - 0.43 * t), sin(a) * (0.45 - 0.43 * t), s * 0.004));
    },
    0x856253,
    0.014,
    52,
  );
}

function forecastle(f: Fittings, s: number) {
  const edge = (u: number, v: number, out = 0.075) => {
    const x = length - (length - 3.04) * (1 - u) ** 2;
    return frame(x, lerp(0.51 + 0.39 * u, 3.43 + 0.33 * u, v), s, out);
  };
  f.add(facing(patch(detail(40), 12, edge), outward), red);
  f.add(
    facing(
      patch(detail(40), 10, (u, v) => edge(u, v, -0.088)),
      (p) => outward(p).negate(),
    ),
    white,
  );
  for (const h of [0, 0.56, 1]) line(f, (u) => edge(u, h, 0.104), white, h === 0.56 ? 0.064 : 0.104, 36);
  for (const u of [0, 0.38, 1]) line(f, (v) => edge(u, v, 0.107), white, 0.096);
  for (const u of [0.153, 0.446]) {
    const p = edge(u, 0.29, 0.11);
    f.ball(p, gold, 0.204, 0.221, 0.21, 20);
    f.rod(p, p.clone().add(V(0, 0.26)), gold, 0.082, 0.115);
  }
  const paw = edge(0.164, 0.795, 0.152);
  f.ball(paw, 0xffcb17, 0.42, 0.415, 0.4, 28);
  for (let i = -1; i <= 1; i++) {
    const base = paw.clone().add(V(i * 0.184, -0.09, s * 0.326));
    const tip = base.clone().add(V(-0.04, -0.54, s * 0.06));
    f.rod(base, base.clone().lerp(tip, 0.53), 0x633222, 0.083, 0.052, 12);
    f.rod(base.add(V(0, -0.188, s * 0.086)), tip.add(V(0, -0.01, s * 0.04)), white, 0.087, 0.009, 16);
  }
}

export function buildSunnyHull(f: Fittings) {
  planking(f);
  for (const s of sides) {
    forecastle(f, s);
    for (const dir of sides) bulwarks(f, s, dir);
    dock(f, s);
    rail(f, (t) => V(lerp(-1.39, 1.39, t), lawn, s * 2.31), 15, 0.22);
    rail(f, (t) => frame(lerp(1.45, 3.01, t), 3.38, s), 10);
  }
  f.add(
    facing(
      patch(32, 1, (u, v) => frame(lerp(-2.32, 1.46, u), lawn, 2 * v - 1)),
      up,
    ),
    0x8ebc45,
  );
  // Foredeck and the curved wall beneath the helm
  for (let i = 0; i < 14; i++) {
    const plank = (u: number, v: number) => {
      const x = length - (length - 1.43) * (1 - u) ** 2;
      return frame(x, 3.28, (2 * (i + v)) / 14 - 1);
    };
    f.add(facing(patch(30, 1, plank), up), i % 2 ? pine : 0xe4a960);
    line(f, (t) => plank(t, 0), oak, 0.007);
  }
  f.box(V(1.48, 2.5), cream, 0.14, 1.55, 4.57);
  for (const y of [1.84, 2.63, 3.29]) f.box(V(1.4, y), white, 0.13, 0.088, 4.61);
  rail(f, (t) => V(1.46, 3.32, lerp(-1.15, 1.15, t)), 13, 0.23);
}
