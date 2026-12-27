import type { Pen } from "../cel";
import { pool } from "../prisonArt";
import type { Foe } from "./foes";
import type { Run } from "./run";
import { cel, lick, path, poly, puff, rnd, stamp, TAU, unit, type V } from "./shotArt";

/*
 * The venom rises behind Magellan. The skull follows his gaze, while the arms reach
 * from the moving shoulders to the hands and the fingers trail each blow.
 *
 * Everything is measured from the floor under its chest: x to the right, y negative upward.
 */

const S = Math.sin, C = Math.cos, PI = Math.PI;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (u: number) => u * u * (3 - 2 * u);
const INK = "#100716", DEEP = "#310b27", BODY = "#590e37", FLESH = "#97133e";
const LIT = "#ed3349", GLEAM = "#ff9290", HOT = "#ff8a5c";

const RISE = 1.35, FALL = 1.15;
/** The blow lands on the first tick of the live beat, so the hand starts down this far into the wind-up. */
const DROP = 0.79;

type Giant = {
  now: Record<string, number>; speed: Record<string, number>;
  last: number; dt: number;
  up: boolean; roseAt: number; fellAt: number;
  tick: number; clock: number; rate: number; progress: number;
  hits: { x: number; at: number }[];
  beat: string; hitAt: number;
  smear: { y: number; at: number }[];
};
const giants = new WeakMap<Foe, Giant>();

function spring(b: Giant, key: string, goal: number, stiff = 120, loose = 0.6) {
  if (b.now[key] === undefined) (b.now[key] = goal), (b.speed[key] = 0);
  const steps = Math.max(1, Math.ceil(b.dt * 120));
  const h = b.dt / steps, damp = 2 * loose * Math.sqrt(stiff);
  for (let i = 0; i < steps; i++) {
    b.speed[key] += ((goal - b.now[key]) * stiff - b.speed[key] * damp) * h;
    b.now[key] += b.speed[key] * h;
  }
  return b.now[key];
}
const put = (b: Giant, key: string, v: number) => ((b.now[key] = v), (b.speed[key] = 0), v);
const kick = (b: Giant, key: string, v: number) => void (b.speed[key] = (b.speed[key] ?? 0) + v);

// ---------------------------------------------------------------- paint
/** An inked shape with a shadow along its underside and light along its top. */
function form(c: Pen, p: Path2D, fill: string, dark: string, lit: string, line = 3.4, rim = 5) {
  c.lineJoin = "round";
  c.strokeStyle = INK;
  c.lineWidth = line * 2;
  c.stroke(p);
  c.fillStyle = fill;
  c.fill(p);
  c.save();
  c.clip(p);
  c.translate(0, -rim * 1.6);
  c.strokeStyle = dark;
  c.lineWidth = rim * 4;
  c.globalAlpha *= 0.75;
  c.stroke(p);
  c.translate(0, rim * 3);
  c.strokeStyle = lit;
  c.lineWidth = rim * 0.7;
  c.stroke(p);
  c.restore();
}

type Curve = (k: number) => V;
const bend = (a: V, m: V, b: V): Curve => (k) => [(1 - k) ** 2 * a[0] + 2 * (1 - k) * k * m[0] + k * k * b[0], (1 - k) ** 2 * a[1] + 2 * (1 - k) * k * m[1] + k * k * b[1]];
/** A limb along a curve, `wide(k)` thick. */
function tube(at: Curve, wide: (k: number) => number, from = 0, to = 1, n = 22) {
  const l: V[] = [], r: V[] = [];
  for (let i = 0; i <= n; i++) {
    const k = mix(from, to, i / n), [x, y] = at(k), [ax, ay] = at(Math.max(0, k - 0.02)), [bx, by] = at(Math.min(1, k + 0.02));
    const len = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / len, ny = -(bx - ax) / len, w = wide(k);
    l.push([x + nx * w, y + ny * w]);
    r.push([x + nx * -w, y + ny * -w]);
  }
  return path((p) => poly(p, [...l, ...r.reverse()]));
}

/** A strand lying along a limb, off its middle by `off`, `fat` of its width at the thickest and nothing at the ends. */
function ribbon(at: Curve, wide: (k: number) => number, from: number, to: number, off: number, fat: number) {
  const l: V[] = [], r: V[] = [], n = 18;
  for (let i = 0; i <= n; i++) {
    const s = i / n, k = mix(from, to, s), [x, y] = at(k), [ax, ay] = at(Math.max(0, k - 0.03)), [bx, by] = at(Math.min(1, k + 0.03));
    const len = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / len, ny = -(bx - ax) / len, w = wide(k), f = fat * S(s * PI) ** 0.7;
    l.push([x + nx * w * (off + f), y + ny * w * (off + f)]);
    r.push([x + nx * w * (off - f), y + ny * w * (off - f)]);
  }
  return path((p) => poly(p, [...l, ...r.reverse()]));
}

/** Stretch for distant targets. Close to the shoulder, fold outwards so the elbow
 * doesn't swing across the skull when the wrist passes over its pivot. */
function elbowAt(a: V, b: V, side: number): V {
  const x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y) || 1;
  const stretch = Math.max(1, d / 202), p = 119 * stretch, q = 98 * stretch;
  const cos = Math.max(-1, Math.min(1, (p * p + d * d - q * q) / (2 * p * d)));
  const ang = Math.atan2(y, x) - side * Math.acos(cos);
  const reach = ease(unit((d - 45) / 74));
  return [a[0] + mix(side * 108, C(ang) * p, reach), a[1] + mix(y * 0.5, S(ang) * p, reach)];
}

// Static ink and shadow shapes are painted once per cel. All joints stay in world units.
function paint(c: Pen, d: string, color: string, line = 0) {
  const p = new Path2D(d);
  if (line) {
    c.lineWidth = line * 2;
    c.strokeStyle = INK;
    c.stroke(p);
  }
  c.fillStyle = color;
  c.fill(p);
}

function wing(c: Pen) {
  paint(c, `M0 10 C46 -2 65 -42 77 -72 Q83 -85 98 -78
    C138 -62 161 -17 161 5 Q161 14 155 9 C136 -18 108 -21 115 5
    Q121 16 113 15 C108 18 116 37 108 37 C97 37 107 18 99 11
    C86 -6 59 0 65 17 Q69 26 60 23 Q45 17 19 50Z`, LIT, 2.6);
  paint(c, `M5 14 Q68 -17 84 -72 C82 -49 80 -26 99 -1
    Q63 -22 57 14 L40 12 L18 36Z M93 -69 Q135 -48 153 -3
    Q121 -36 107 -1 Q91 -22 93 -69`, DEEP);
  paint(c, "M10 11 Q66 -13 81 -73 Q72 -33 58 -23 L66 -22 L46 3 L29 3 L13 25Z M95 -66 Q111 -47 115 -27 L107 -33 L106 -16Z", BODY);
  paint(c, "M71 -50 Q81 -89 101 -74 Q85 -79 71 -50 M110 -69 Q141 -47 149 -21 Q134 -49 110 -69", GLEAM);
  paint(c, "M107 21 Q109 31 111 30 Q105 36 107 21", GLEAM);
}

function mantle(c: Pen) {
  paint(c, `M-163 3 C-147 -14 -99 -7 -95 -58 C-85 -118 -143 -172 -133 -219
    C-127 -261 -61 -295 -6 -295 C56 -295 125 -268 134 -221
    C145 -166 78 -124 91 -58 C101 -6 130 -21 165 4 Z`, BODY, 3);
  // The folds pour into a dark centre behind the warden's coat.
  paint(c, `M-147 1 Q-90 -6 -93 -78 L-67 -151 Q-61 -194 -40 -161
    Q-28 -135 -23 -182 Q-11 -226 11 -168 Q21 -150 30 -184
    Q63 -218 62 -106 L102 -152 C77 -75 71 -19 137 1Z`, DEEP);
  paint(c, `M-162 3 C-114 -15 -74 -1 -89 -97 L-107 -140
    Q-125 -193 -100 -183 Q-91 -183 -90 -167 C-87 -135 -76 -144 -80 -181
    C-80 -199 -65 -200 -59 -169 C-56 -152 -64 -136 -56 -105
    C-51 -85 -64 -76 -70 -87 C-78 -98 -66 -125 -78 -137
    C-75 -101 -87 -65 -75 -53 C-62 -41 -82 -26 -70 -21 L-60 -19 Q-73 -9 -58 0Z
    M66 0 Q97 -21 81 -47 Q73 -57 80 -87 C89 -113 96 -166 87 -177
    C71 -177 89 -146 68 -124 Q56 -114 60 -135 C64 -156 64 -206 96 -208
    L121 -187 Q94 -129 89 -78 C86 -19 117 -17 158 2Z`, FLESH);
  paint(c, `M-147 0 Q-94 -6 -93 -44 C-88 -21 -108 -14 -92 -12 L-70 -10 Q-75 0 -147 0
    M-92 -113 Q-81 -94 -83 -67 Q-87 -99 -92 -113
    M79 0 Q100 -4 91 -39 Q101 -12 139 -5 Q118 -8 111 -5 L118 0Z
    M95 -141 Q84 -99 86 -68 Q80 -87 95 -141`, LIT);
  // Uneven curtains of fresh venom breaking across the shoulders.
  paint(c, `M-130 -218 Q-119 -259 -57 -280 L60 -278 Q122 -269 132 -216
    Q117 -237 111 -202 C109 -190 114 -169 103 -169 C89 -168 104 -211 90 -212
    C73 -215 86 -158 67 -156 C53 -155 70 -195 55 -199
    C44 -199 52 -178 44 -175 C28 -171 49 -216 25 -208
    L-27 -205 C-44 -202 -25 -159 -41 -159 C-54 -158 -44 -212 -62 -205
    C-80 -198 -57 -158 -75 -152 C-92 -148 -78 -209 -94 -208
    C-108 -208 -95 -170 -111 -179 Q-119 -185 -117 -205 Q-119 -223 -130 -218Z`, FLESH, 1.6);
  paint(c, `M-119 -232 Q-73 -287 -7 -285 Q80 -283 126 -231
    Q97 -256 99 -214 Q87 -248 78 -203 C77 -184 69 -158 65 -165
    Q62 -171 67 -196 Q73 -226 49 -211 L33 -220 L-15 -212 L-45 -224
    Q-60 -235 -69 -210 C-78 -200 -67 -170 -76 -164 Q-82 -161 -80 -191
    Q-79 -230 -96 -218 Q-110 -209 -106 -193 Q-112 -225 -119 -232Z`, BODY);
  paint(c, "M-112 -240 Q-78 -279 -29 -283 Q-79 -269 -112 -240 M48 -282 Q102 -267 116 -245 Q85 -268 48 -282", LIT);
}

function torso(c: Pen, t: number, tall: number, lean: number, breath: number) {
  c.save();
  c.transform(1, 0, -lean * 0.18, tall * (1 - breath * 0.018), 0, 0);
  stamp(c, cel("giant-mantle", [-170, -301, 170, 10], mantle));
  for (const s of [-1, 1]) {
    const u = (t * 0.51 + s * 0.27 + 1) % 1;
    c.save();
    c.fillStyle = GLEAM;
    c.globalAlpha *= S(u * PI);
    c.beginPath();
    c.ellipse(s * (81 + 4 * S(u * PI)), -132 + u * 98, 1.6, 6, -s * 0.12, 0, TAU);
    c.fill();
    c.restore();
  }
  c.restore();
}

// A rounded run of venom, still attached at the top. Gravity stays vertical even on a raised arm.
function drip(c: Pen, x: number, y: number, w: number, h: number) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  stamp(c, cel("giant-drip", [-18, -8, 18, 44], (g) => {
    paint(g, "M-16 1 Q-7 2 -8 18 C-9 29 -12 41 -1 41 C10 41 7 27 6 21 Q4 4 16 0Z", INK);
    paint(g, "M-16 0 C-2 2 -13 39 -1 39 C12 39 -7 4 16 0Z", LIT);
    paint(g, "M-17 -1 C-2 -1 -10 31 -2 32 C6 33 -7 6 14 -1 Q-2 -12 -17 -1Z", FLESH);
    paint(g, "M-5 25 Q-5 36 2 35 Q-6 41 -5 25", GLEAM);
  }));
  c.restore();
}

function hand(c: Pen, b: Giant, side: number, x: number, y: number, t: number, spread: number, reach: number, flat: number, claw: number) {
  const key = side < 0 ? "l" : "r";
  c.save();
  c.translate(x, y);
  c.scale(side, 1);
  form(c, path((p) => p.ellipse(0, -3, 46, 32 * flat, 0, 0, TAU)), BODY, DEEP, FLESH, 2.8, 3);
  // Thumb and little finger curl around the outside. The middle knuckles overlap them.
  for (const i of [-2, 2, -1, 1, 0]) {
    const curl = t ? S(t * 3.6 - i * 0.91 + side) : 0;
    const long = reach * [0.74, 0.88, 1, 0.95, 1.18][i + 2] + curl * 5;
    const direction = i < 0 ? -1 : 1;
    c.save();
    c.scale(direction, 1);
    const tip = spring(b, key + "x" + i, x + side * i * spread, claw, 0.7);
    const tx = Math.abs(i) * spread + Math.max(-12, Math.min(12, (tip - x) * side - i * spread)) * direction;
    const ty = Math.max(9, Math.min(-y - 6, spring(b, key + "y" + i, Math.min(-6, y + long), claw, 0.7) - y));
    const outer = Math.abs(i) === 2, r = outer ? 12 : 15;
    const kx = tx + (outer ? -7 : 1) + curl * 2, ky = (outer ? 4 : -19 + i * i * 6) * flat + curl * 2;
    const base = Math.abs(i) * 15, pad = ty - (ty - ky) * 0.27;
    const finger = path((p) => {
      p.moveTo(base - 10, 5);
      p.bezierCurveTo(base - 10, -20 * flat, kx - r, ky - r, kx, ky - r);
      p.bezierCurveTo(kx + r, ky - r, tx + r * 1.12, pad - 8, tx + r * 0.85, ty);
      p.bezierCurveTo(tx + r * 0.75, ty + 13, tx - r, ty + 12, tx - r * 0.82, ty);
      p.quadraticCurveTo(tx - r, pad - 9, base - 10, 5);
    });
    form(c, finger, FLESH, DEEP, LIT, 2.2, 3.4);
    c.save();
    c.clip(finger);
    c.fillStyle = BODY;
    c.fill(path((p) => {
      p.moveTo(kx - r, ky + 10);
      p.quadraticCurveTo(kx, ky - 5, kx + r, ky + 7);
      p.bezierCurveTo(tx + r, ty + 12, tx - r, ty + 5, kx - r, ky + 10);
    }));
    c.fillStyle = DEEP;
    c.fill(path((p) => {
      p.moveTo(tx - r, pad - 5);
      p.quadraticCurveTo(tx, ty + 3, tx + r, pad - 8);
      p.quadraticCurveTo(tx + 1, ty + 13, tx - r, pad - 5);
    }));
    c.fillStyle = GLEAM;
    c.beginPath();
    c.ellipse(kx - 3, ky - r * 0.58, r * 0.36, 1.6, -0.4, 0, TAU);
    c.fill();
    c.restore();
    if ((i === -1 || i === 2) && y + ty < -14) drip(c, tx, ty - 3, 0.5, Math.min(0.48 + curl * 0.13, (-y - ty) / 42));
    c.restore();
  }
  c.restore();
}

function arm(c: Pen, b: Giant, side: number, shoulder: V, x: number, y: number, t: number, spread: number, reach: number, flat: number, claw: number) {
  const wrist: V = [x, y - 14 * flat];
  const elbow = elbowAt(shoulder, wrist, side);
  const far = Math.hypot(wrist[0] - shoulder[0], wrist[1] - shoulder[1]);
  const thick = Math.max(0.65, Math.min(1.1, 230 / Math.max(150, far)));
  const upper = bend(shoulder, [mix(shoulder[0], elbow[0], 0.5), mix(shoulder[1], elbow[1], 0.5) - 14], elbow);
  const fore = bend(elbow, [mix(elbow[0], wrist[0], 0.42) + side * 12, mix(elbow[1], wrist[1], 0.42) - 6], wrist);
  const one = (k: number) => (43 - 15 * k + 5 * S(k * PI)) * thick, two = (k: number) => (28 + 9 * S(k * PI) - 6 * k) * thick;
  const skin = [tube(upper, one), tube(fore, two), path((p) => puff(p, ...elbow, 29 * thick)), path((p) => puff(p, ...shoulder, 44 * thick))];
  c.lineJoin = "round";
  c.strokeStyle = INK;
  c.lineWidth = 5.6;
  for (const p of skin) c.stroke(p);
  c.fillStyle = FLESH;
  for (const p of skin) c.fill(p);
  for (const [at, wide] of [[upper, one], [fore, two]] as const) {
    c.fillStyle = BODY;
    c.fill(ribbon(at, wide, 0, 1, -side * 0.32, 0.66));
    c.fillStyle = DEEP;
    c.fill(ribbon(at, wide, 0.1, 0.98, -side * 0.59, 0.32));
    c.fillStyle = LIT;
    c.fill(ribbon(at, wide, 0.01, 0.98, side * 0.79, 0.105));
    c.fillStyle = GLEAM;
    c.fill(ribbon(at, wide, 0.18, 0.39, side * 0.8, 0.036));
  }
  // Gravity pulls the scalloped edge out into beads between the wrist and shoulder.
  for (let i = 0; i < 5; i++) {
    const [px, py] = i < 3 ? upper(0.01 + i * 0.35) : fore(0.17 + (i - 3) * 0.44);
    const f = (t * 0.72 + i * 0.33 + (side > 0 ? 0.5 : 0)) % 1;
    const length = (i % 2 ? 0.86 : 1.25) * thick + 0.16 * S(t * 3 + i);
    drip(c, px, py - 8, (i % 2 ? 0.8 : 1.12) * thick, length);
    if (i === 1 || i === 4) {
      const by = py - 8 + 37 * length + 225 * f * f;
      if (by < -4) form(c, path((p) => p.ellipse(px, by, 3.4 - f, 5, 0, 0, TAU)), LIT, BODY, GLEAM, 1.3, 1);
    }
  }
  hand(c, b, side, x, y, t, spread, reach, flat, claw);
}

// Both horns and the crest grow out of the same sheet of venom that hangs over the eyes.
function crown(c: Pen) {
  paint(c, `M-35 4 C-50 -9 -32 -37 -56 -47 C-76 -56 -75 -78 -70 -99
    Q-68 -105 -66 -97 C-60 -64 -34 -75 -22 -48
    C-12 -62 -26 -97 -23 -105 C-20 -115 -7 -112 -9 -99
    C-12 -84 -13 -58 -7 -62 C-3 -67 -7 -90 1 -89 C8 -88 0 -66 6 -64
    C13 -63 7 -101 14 -106 C24 -115 29 -103 25 -92
    C21 -79 16 -59 23 -65 Q27 -68 30 -83 C35 -94 42 -87 38 -78 Q32 -64 34 -58
    C54 -66 62 -77 69 -98 Q72 -103 73 -98 C78 -65 64 -55 56 -49
    C42 -35 51 -10 35 3 Q31 5 32 -12 C31 -27 22 -23 23 -9
    Q20 2 15 -5 C12 -12 20 -26 9 -22 C4 -21 8 -9 2 -10
    Q-3 -9 -3 -20 C-4 -30 -12 -24 -12 -14 C-13 1 -21 0 -20 -9
    C-18 -29 -30 -19 -29 -9 Q-29 8 -35 4Z`, FLESH, 2.5);
  paint(c, `M-68 -93 C-67 -47 -31 -79 -30 -26 Q-35 -39 -47 -38
    Q-42 -30 -43 -23 C-45 -47 -80 -52 -68 -93
    M70 -92 Q70 -57 52 -53 C38 -47 49 -31 35 -21 Q41 -37 33 -43
    L22 -41 Q25 -57 45 -61 Q64 -69 70 -92
    M-40 -29 C-22 -13 -17 -46 -5 -30 Q1 -19 16 -30 Q26 -36 35 -28
    L35 -2 Q35 -23 27 -22 Q21 -20 19 -7 C14 -14 20 -32 7 -24
    Q3 -23 2 -14 Q-2 -31 -11 -24 L-16 -8 Q-22 -33 -32 -17 L-35 0Z`, BODY);
  paint(c, `M-69 -95 Q-62 -71 -45 -67 Q-29 -62 -25 -44 Q-32 -58 -46 -62 Q-66 -67 -69 -95
    M-21 -96 Q-14 -108 -14 -94 Q-19 -75 -15 -61 Q-20 -75 -21 -96
    M20 -102 Q23 -99 19 -89 Q15 -78 16 -65 Q12 -77 20 -102
    M-8 -35 Q4 -38 9 -48 Q14 -59 31 -59 C6 -52 18 -38 -8 -35
    M69 -95 Q61 -69 43 -62 Q58 -71 69 -95 M52 -49 Q41 -38 42 -20 Q38 -40 52 -49`, LIT);
  paint(c, "M-58 -74 Q-46 -69 -39 -62 Q-51 -67 -58 -74 M-20 -103 Q-17 -111 -13 -105Z M13 -49 Q20 -57 26 -55Z M49 -63 Q61 -74 64 -78 Q62 -70 49 -63", GLEAM);
}

function skull(c: Pen) {
  paint(c, `M-39 -20 Q-35 -44 0 -42 Q40 -44 39 -16 L35 8 Q34 19 24 22
    L22 35 C22 43 15 43 15 36 L14 29 L13 39 Q10 46 6 40 L5 30 L4 41
    Q0 48 -4 41 L-5 30 L-6 40 Q-10 46 -13 39 L-14 29 L-15 36
    C-15 43 -22 43 -22 35 L-24 22 Q-37 18 -39 -20Z`, LIT, 2);
  paint(c, `M-37 -18 L34 -20 Q37 14 22 18 L13 15 Q10 24 6 24 L0 22 L-8 25
    L-14 15 Q-36 23 -37 -18Z`, BODY);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    paint(c, "M5 6 C5 -5 23 -13 29 -2 C38 16 8 26 5 6Z", "#090413", 2);
    paint(c, "M5 0 Q11 -13 24 -9 Q12 -8 5 0 M6 9 Q15 22 29 10 Q24 18 17 18 Q9 18 6 9", LIT);
    paint(c, "M22 22 L19 34 Q18 23 13 21Z M8 27 L9 39 Q11 34 11 26Z", GLEAM);
    c.restore();
  }
  paint(c, "M-5 18 Q0 10 5 18 Q8 24 0 23 Q-8 24 -5 18", INK, 1);
}

function chin(c: Pen) {
  paint(c, `M-24 -20 Q-20 -27 -18 -16 L-16 -10 L-14 -21 Q-10 -25 -8 -20 L-7 -10
    L-4 -19 Q0 -26 4 -19 L6 -11 L8 -20 Q12 -25 14 -19 L16 -10 L19 -20
    Q24 -26 24 -17 Q27 3 9 6 Q4 6 6 14 C6 23 -4 22 -2 14 Q0 6 -8 6 Q-27 4 -24 -20Z`, LIT, 2);
  paint(c, "M-22 -16 Q-21 0 -10 -5 Q-6 -7 -3 -4 Q3 0 11 -5 Q20 -2 22 -13 Q25 0 9 3 L-8 4 Q-25 2 -22 -16", FLESH);
  paint(c, "M-19 -5 Q-15 0 -9 0 Q-16 3 -19 -5 M0 12 Q1 18 4 15 Q1 22 0 12", GLEAM);
}

function head(c: Pen, rot: number, look: number, jaw: number, t: number) {
  c.save();
  c.rotate(rot);
  c.translate(look * 7, 0);
  const drop = 66 + jaw * 18;
  const mouth = path((p) => {
    p.moveTo(-26, 12);
    p.lineTo(26, 12);
    p.quadraticCurveTo(28, drop, 16, drop);
    p.lineTo(-16, drop);
    p.quadraticCurveTo(-28, drop, -26, 12);
  });
  form(c, mouth, INK, DEEP, FLESH, 2, 2);
  for (const s of [-1, 1]) {
    c.fillStyle = FLESH;
    c.fill(ribbon(bend([s * 22, 21], [s * 17, drop - 26], [s * 20, drop]), () => 3 - jaw, 0, 1, 0, 1));
  }
  c.save();
  c.translate(0, drop);
  stamp(c, cel("giant-chin", [-29, -29, 29, 25], chin));
  c.restore();
  stamp(c, cel("giant-skull", [-44, -47, 44, 50], skull));
  c.save();
  c.translate(-look * 4, -5);
  c.scale(1, 1 + S(t * 2.3) * 0.024);
  stamp(c, cel("giant-horns", [-80, -116, 80, 12], crown));
  c.restore();
  // A thin plume escapes between the teeth, drifting away from the sockets.
  c.scale(-look, 1);
  c.translate(10, 45 + jaw * 9);
  c.rotate(S(t * 2) * 0.08);
  c.globalAlpha *= 0.48 + jaw * 0.27;
  stamp(c, cel("giant-breath", [-5, -86, 70, 9], (g) => {
    paint(g, `M-4 0 Q2 -8 13 -6 Q26 -4 23 -16 Q21 -28 32 -29
      Q43 -27 42 -37 Q36 -53 48 -56 Q60 -58 57 -69 L68 -85
      Q62 -78 63 -68 Q65 -57 56 -51 Q50 -48 56 -39
      Q61 -28 46 -23 Q36 -22 38 -15 Q38 -2 27 -1 Q21 7 11 3 Q4 8 -4 0Z`, "#ea81b7");
    paint(g, "M-3 0 Q5 -6 12 -4 Q28 -3 26 -18 Q29 -28 38 -26 Q47 -29 44 -40 Q40 -52 52 -55 Q44 -49 49 -43 Q56 -29 41 -25 Q30 -24 33 -15 Q34 -4 25 -5 Q19 3 11 0 Q5 4 -3 0", "#ffd1e9");
  }));
  c.restore();
}

/** Where it rises from, and where it goes back to. */
function mire(c: Pen, t: number, wide: number, front: boolean) {
  if (wide < 4) return;
  const lip = path((p) => {
    const pts: V[] = [];
    for (let i = 0; i <= 18; i++) pts.push([-wide + (wide * i) / 9, -S((i / 18) * PI) * (front ? 9 : 16) * (0.72 + 0.28 * S(t * 3.4 + i * 1.9))]);
    poly(p, [...pts, [wide, 7], [-wide, 7]]);
  });
  form(c, lip, front ? BODY : DEEP, DEEP, LIT, 2.6, 3);
  if (!front) return;
  const alpha = c.globalAlpha;
  for (let i = 0; i < 7; i++) {
    const f = (t * 0.8 + i * 0.31) % 1, x = (rnd(i) * 2 - 1) * wide * 0.8, r = (3 + rnd(i + 4) * 5) * Math.min(1, f * 2);
    c.globalAlpha = alpha * (f < 0.8 ? 1 : (1 - f) * 5);
    c.strokeStyle = LIT;
    c.fillStyle = FLESH;
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(x, -6 - f * 7, r, 0, TAU);
    c.fill();
    c.stroke();
  }
  c.globalAlpha = alpha;
}

// ---------------------------------------------------------------- the whole of it
export function drawGiant(c: Pen, g: Run, e: Foe, back: V, t: number, reduce: boolean, alpha = 0) {
  let b = giants.get(e);
  if (!b) {
    if (!e.giant) return;
    b = {
      now: {}, speed: {}, last: g.time, dt: 0, up: false, roseAt: g.time, fellAt: -9,
      tick: g.time, clock: e.clock, rate: 1, progress: 0,
      hits: [], beat: "", hitAt: e.hitAt, smear: [],
    };
    giants.set(e, b);
  }
  // Sample between the 60 Hz simulation ticks. Measure the actual attack tempo
  // so haste and slow effects carry through to the hand and its landing ring.
  const beat = e.act + e.beat;
  if (g.time > b.tick) {
    if (beat === b.beat && e.clock > b.clock) b.rate = (e.clock - b.clock) / (g.time - b.tick);
    b.tick = g.time;
    b.clock = e.clock;
  }
  const fraction = g.freeze || g.slowmo || g.panel !== "play" ? 0 : alpha / 60;
  const now = Math.max(b.last, g.time + fraction), floor = e.base.y;
  b.dt = Math.min(1 / 20, now - b.last);
  b.last = now;
  b.progress = e.span ? unit((e.clock + (now - g.time) * b.rate) / e.span) : 0;
  if (!reduce) t += now - g.time;
  if (e.giant && !b.up) {
    b.up = true;
    b.roseAt = now;
    b.smear = [];
    b.now = {};
    b.speed = {};
  } else if (!e.giant && b.up) {
    b.up = false;
    b.fellAt = now;
  }
  const falling = b.up ? 0 : unit((now - b.fellAt) / FALL);
  if (!b.up && falling >= 1) return;

  const rise = reduce ? 1 : unit((now - b.roseAt) / RISE);
  const slam = e.act === "judgment", u = b.progress;
  const wind = slam && e.beat === "wind", live = slam && e.beat === "live", rest = slam && e.beat === "rest";
  const m = !slam && (e.beat === "wind" || e.beat === "live") && !["idle", "walk", "roar"].includes(e.act) && Boolean(e.span);
  const ox = spring(b, "ox", e.x - e.face * 22, 34, 1), look = spring(b, "look", slam ? Math.sign(e.mark - e.x) || e.face : e.face, 90, 0.8);
  if (e.hitAt !== b.hitAt) {
    b.hitAt = e.hitAt;
    kick(b, "rot", e.hitDir * 1.1);
    kick(b, "headX", e.hitDir * 130);
    kick(b, "lean", e.hitDir * 1.4);
  }
  const mark = e.mark - ox, side = Math.sign(mark) || 1, dropping = wind && u > DROP;
  if (beat !== b.beat) {
    if (live) {
      b.hits.push({ x: e.mark, at: now });
      kick(b, "headY", 420);
      kick(b, "hunch", 2.6);
    }
    b.beat = beat;
  }
  b.hits = b.hits.filter((h) => now - h.at < 0.9);

  // The weight goes back before the arm does, hangs there, and comes down ahead of it
  const descent = dropping ? unit((u - DROP) / (1 - DROP)) : 0;
  const load = wind ? ease(unit(u / 0.42)) * (1 - ease(descent)) : 0;
  const blow = live ? 1 : rest ? 1 - ease(u) : ease(descent);
  const lunge = m && e.beat === "live" ? 1 : 0, coil = m && e.beat === "wind" ? 1 : 0;
  const breath = reduce ? 0 : S(t * 1.55);
  const up = ease(unit((rise - 0.22) / 0.62)) * (1 - ease(falling) * 0.96) + (rise < 1 && rise > 0.5 ? S(unit((rise - 0.5) / 0.5) * PI) * 0.07 : 0);
  const lean = spring(b, "lean", side * (blow * 0.75 - load * 0.55) + e.face * (lunge * 0.4 - coil * 0.3), blow ? 420 : 70, 0.55);
  const hunch = spring(b, "hunch", blow * 0.75 - load * 0.45 + lunge * 0.4 - coil * 0.25 + falling, blow ? 420 : 80, 0.5);
  const jaw = spring(b, "jaw", Math.max(rise < 1 && rise > 0.55 ? 1 : 0, live ? 1 : dropping ? 0.9 : wind ? 0.25 + load * 0.35 : rest ? 0.4 : lunge ? 0.85 : coil ? 0.3 : 0.06 + 0.05 * S(t * 1.55 + 0.6)), blow ? 700 : 150, 0.5);

  // Hands
  const spots: { x: number; y: number; spread: number; reach: number; flat: number; claw: number }[] = [];
  for (const i of [0, 1] as const) {
    const s = i ? 1 : -1, key = i ? "r" : "l";
    // The hands hang in the air. Each trails its own shoulder, then curls
    // on the way up and fans open just before contact.
    const sway = reduce ? 0 : S(t * 2.1 + s * 1.2);
    let gx = s * (178 + sway * 7) + lean * 25;
    let gy = -111 - s * 13 + breath * 5 + sway * 7;
    let spread = 29 + sway * 1.4, reach = 36, flat = 1, stiff = 130, claw = 420;
    if (rise < 0.66) {
      const lift = ease(unit(rise / 0.31)), settle = ease(unit((rise - 0.31) / 0.35));
      gx = mix(s * (92 + lift * 86), gx, settle);
      gy = mix(50 - lift * 225, gy, settle);
      spread = mix(36, spread, settle);
      stiff = 300;
    }
    if (falling) (gx *= 1 + falling * 0.35), (gy = mix(gy, 34, ease(unit(falling * 1.5)))), (spread = 44), (stiff = 60);
    const mine = slam && s === side;
    if (mine && wind) {
      const lift = ease(unit(u / 0.46)), over = ease(unit((u - 0.2) / 0.42));
      gx = mix(s * 196, mark, over);
      gy = mix(gy, -262, lift) - 16 * ease(unit((u - 0.5) / 0.28));
      (spread = 24 + 14 * over), (reach = 66 - 10 * over), (stiff = 170), (claw = 190);
    } else if (mine && live) {
      spread = 41;
      reach = 40;
      flat = 0.72;
      claw = 1600;
    } else if (mine && rest) {
      // Fingers drag through the boards before the hand comes up
      const drag = ease(unit(u / 0.6));
      (gx = mix(mark, mix(mark, s * 178, 0.26), drag)), (gy = mix(-22, -50, drag)), (spread = 38), (reach = 52), (stiff = 210);
    } else if (slam || coil || lunge) (spread = 37), (gy += 12);
    // Make contact on the damage tick even if a frame was skipped.
    let hx = mine && live ? put(b, key + "x", mark) : spring(b, key + "x", gx, stiff, 0.72);
    let hy = mine && live ? put(b, key + "y", -20) : spring(b, key + "y", gy, stiff, 0.72);
    if (mine && dropping) {
      const from = (b.now[key + "from"] ??= hy), q = descent ** 2.2;
      hx = put(b, key + "x", mix(hx, mark, Math.max(0.35, q)));
      hy = put(b, key + "y", mix(from, -20, q));
      spread = 38 + 5 * S(descent * PI);
      reach = 56 - 16 * descent;
      claw = 1500;
      if (b.dt > 0 && !reduce) b.smear.push({ y: hy, at: now });
    } else delete b.now[key + "from"];
    if (mine && wind && !reduce) hx += S(t * 26) * 2 * ease(unit((u - 0.42) / 0.3)) * (1 - descent);
    spread = spring(b, key + "spread", spread, mine ? 700 : 200, 0.76);
    flat = spring(b, key + "flat", flat, 850, 0.6);
    if (hy > -20 && rise >= 1 && !falling) hy = -20;
    spots.push({ x: hx, y: hy, spread, reach, flat, claw });
  }
  b.smear = b.smear.filter((v) => now - v.at < 0.1);

  c.save();
  c.translate(ox, floor);
  c.globalAlpha = 1 - unit((falling - 0.8) / 0.2);
  mire(c, t, (90 + 100 * unit(rise * 3)) * (1 - 0.7 * unit((falling - 0.6) / 0.4)), false);
  pool(c, 0, -150 * up, 270, 220, "#ff2a3828");
  c.save();
  c.beginPath();
  c.rect(-1400, -900, 2800, 902);
  c.clip();
  const sink = hunch * 26, tall = up * (1 - hunch * 0.07);
  const shoulders = [-1, 1].map((s): V => {
    const shrug = spring(b, "shrug" + s, s === side ? -load * 26 + blow * 22 : load * 12, 340, 0.74);
    return [s * 82 + lean * 40, (-242 + breath * 5) * tall + sink * 0.3 + shrug];
  });
  // Keep the striking hand in front of the cords.
  const order = side > 0 ? [0, 1] : [1, 0];
  const limb = (i: number) => {
    const h = spots[i];
    if (falling > 0.94) return;
    c.save();
    if (falling) c.translate(0, 165 * ease(unit((falling - 0.5) / 0.44)));
    arm(c, b, i ? 1 : -1, shoulders[i], h.x, h.y, t, h.spread, h.reach, h.flat, h.claw);
    c.restore();
  };
  const unfold = ease(unit((up - 0.15) / 0.78));
  for (const [sx, sy] of shoulders) {
    const s = sx < 0 ? -1 : 1;
    c.save();
    c.translate(sx - s * 2, sy - 40 * tall);
    c.scale(s * 1.12 * unfold, tall * 0.94);
    const flutter = reduce ? 0 : S(t * 2.6 + s * 0.7) * 0.055;
    c.rotate(spring(b, "wing" + s, -0.05 + breath * 0.07 + flutter + load * 0.12 - blow * 0.16, 90, 0.48));
    stamp(c, cel("giant-wing", [-4, -86, 166, 55], wing));
    c.restore();
  }
  torso(c, t, tall, lean, breath);
  limb(order[0]);
  // The cords drain into the pool along with the rest of the venom.
  const drain = 1 - ease(unit(falling / 0.68));
  for (const [k, w] of [[-1, 9], [1, 11]] as const) {
    if (!drain) break;
    const at = bend(
      [back[0] - ox, (back[1] - floor) * drain],
      [back[0] - ox + k * 38 + S(t * 2 + k) * 7, (back[1] - floor - 34) * drain],
      [k * 34 + lean * 20, -150 * tall * drain],
    );
    form(c, tube(at, (q) => w * drain * (1.15 - 0.4 * q + 0.14 * S(q * 13 - t * 7))), FLESH, DEEP, LIT, 2.6 * drain, 2.4);
  }
  const headX = spring(b, "headX", lean * 88 + look * 18 + S(t * 0.8) * 5, 95, 0.55);
  const headY = spring(b, "headY", -281 + load * -7 + blow * 32 + lunge * 16 + breath * 5 + (1 - up) * 290 + falling * 60, 110, 0.5);
  const rot = spring(b, "rot", lean * 0.24 + (slam ? side * 0.07 : 0) + S(t * 0.8 + 1) * 0.03 + falling * look * 0.7, 100, 0.5);
  // The blow, as it falls: the air it drags down with it
  if (b.smear.length > 1) {
    const h = spots[side > 0 ? 1 : 0], first = b.smear[0].y;
    c.fillStyle = LIT;
    c.globalAlpha *= 0.5;
    c.fill(path((p) => { for (let i = -2; i <= 2; i++) lick(p, h.x + i * 26, h.y + 10, -PI / 2, Math.max(20, h.y - first + 60) * (1 - Math.abs(i) * 0.12), 13, 0, 0.1); }));
    c.globalAlpha /= 0.5;
  }
  limb(order[1]);
  const emerge = ease(unit((up - 0.3) / 0.5));
  if (emerge > 0) {
    c.save();
    c.translate(headX, headY);
    c.scale(Math.sqrt(emerge), emerge);
    head(c, rot, look, Math.max(0, jaw), t);
    c.restore();
  }
  c.restore();
  mire(c, t, (100 + 78 * unit(rise * 3)) * (1 - 0.7 * unit((falling - 0.6) / 0.4)), true);
  c.restore();
}

/** Over everything: the warning on the floor, and what the hand throws up when it lands. */
export function drawGiantFront(c: Pen, g: Run, e: Foe, t: number, reduce: boolean) {
  const b = giants.get(e), floor = e.base.y;
  const now = b?.last ?? g.time;
  if (!reduce) t += now - g.time;
  if (e.act === "judgment" && e.beat === "wind") {
    const u = b?.progress ?? unit(e.clock / e.span), set = e.clock / e.span > 0.46, near = unit((u - 0.46) / 0.54);
    c.save();
    c.translate(e.mark, floor - 3);
    // The shadow of the hand, darker as it settles
    const dark = c.createRadialGradient(0, 0, 10, 0, 0, 92);
    dark.addColorStop(0, `rgba(20,0,8,${0.35 + u * 0.45})`);
    dark.addColorStop(0.82, `rgba(70,2,16,${0.25 + u * 0.4})`);
    dark.addColorStop(1, "rgba(70,2,16,0)");
    c.save();
    c.scale(1, 0.15);
    c.fillStyle = dark;
    c.beginPath();
    c.arc(0, 0, 92, 0, TAU);
    c.fill();
    c.restore();
    // Its edge: broken while it hunts, whole once it has made up its mind
    for (const [w, color] of [[set ? 8 : 5, INK], [set ? 3.6 : 2, set ? "#fff0e0" : "#ff7a72"]] as const) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.setLineDash(set ? [] : [24, 17]);
      c.lineDashOffset = -t * 60;
      c.beginPath();
      c.ellipse(0, 0, 82, 11, 0, 0, TAU);
      c.stroke();
    }
    c.setLineDash([]);
    if (set) {
      // A second ring closes on the first. When they meet, it lands
      const r = 82 + 96 * (1 - near);
      c.strokeStyle = HOT;
      c.lineWidth = 3;
      c.globalAlpha = 0.35 + near * 0.65;
      c.beginPath();
      c.ellipse(0, 0, r, r * 0.135, 0, 0, TAU);
      c.stroke();
      c.globalAlpha = 1;
    }
    for (const s of [-1, 1]) {
      const h = (set ? 44 : 30) + S(t * 9 + s) * 4;
      c.fillStyle = set ? "#ffd9c8" : "#ff7a72";
      c.fill(path((p) => lick(p, s * 82, 0, -PI / 2, h, 4, -s * 9, 0.1)));
    }
    c.restore();
  }
  for (const h of b?.hits ?? []) {
    const s = now - h.at;
    c.save();
    c.translate(h.x, floor);
    // Cracks, lit from under
    const heat = 1 - unit((s - 0.25) / 0.65);
    for (const [w, color] of [[7, INK], [3, HOT]] as const) {
      c.strokeStyle = color;
      c.lineWidth = w * heat;
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const d = i % 2 ? 1 : -1, far = (34 + i * 17) * Math.min(1, s * 14);
        c.moveTo(d * 14, 2);
        c.lineTo(d * far * 0.5, 4 + (i % 3) * 3);
        c.lineTo(d * far, 1 + ((i + 1) % 3) * 5);
      }
      c.stroke();
    }
    if (s < 0.5 && !reduce) {
      // A crown of ooze, thrown up and out, that stretches, thins and falls back
      const v = s / 0.5, high = S(Math.min(1, v * 1.25 + 0.12) * PI * 0.82), out = 1 - (1 - v) ** 2;
      const crown = path((p) => {
        // It squeezes out from under the hand to either side, so the hand itself stays in view
        for (let i = 0; i < 10; i++) {
          const d = i % 2 ? 1 : -1, k = (i >> 1) / 4;
          lick(p, d * (62 + k * 34 + out * 44), 3, -PI / 2 + d * (0.35 + k * 0.62 + out * 0.3), (96 - k * 44 + rnd(i + 2) * 22) * high, (15 - k * 7) * (1 - v * 0.6), d * (18 + k * 16), 0.14);
        }
      });
      form(c, crown, FLESH, BODY, LIT, 2.8, 3);
      for (let i = 0; i < 16; i++) {
        const k = rnd(i) * 2 - 1, x = k * (50 + 250 * v * (0.5 + rnd(i + 7) * 0.5)), y = -(150 + rnd(i + 3) * 250) * v + 460 * v * v;
        if (y > 0) continue;
        form(c, path((p) => puff(p, x, y, (8 - (i % 4) * 1.5) * (1 - v * 0.55))), FLESH, BODY, LIT, 1.8, 1.2);
      }
    }
    c.restore();
  }
}
