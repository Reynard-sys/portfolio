import type { Pen } from "../cel";
import { pool } from "../prisonArt";
import type { Foe } from "./foes";
import type { Run } from "./run";
import { lick, path, poly, puff, rnd, smooth, TAU, unit, type V } from "./shotArt";

/*
 * What the venom makes of itself once it has drowned enough of the prison: a hunched giant of dark ooze
 * in a cracked mask, crowned with cell bars it broke and still wearing the shackles. It is built joint by
 * joint every frame. Its hands stay where they were put and step when he moves, its weight goes into a blow
 * before the arm does, and it falls apart when its maker does.
 *
 * Everything is measured from the floor under its chest: x to the right, y negative upward.
 */

const S = Math.sin, C = Math.cos, PI = Math.PI;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (u: number) => u * u * (3 - 2 * u);
const INK = "#16020b", DEEP = "#35061a", BODY = "#5a1826", FLESH = "#7c2838", LIT = "#b93849", HOT = "#ff8a5c";
const IRON = "#2d2833", IRON_LIT = "#766d83", BONE = "#e7d9c4", BONE_DIM = "#a8927f", EMBER = "#ffc45a";

const RISE = 1.35, FALL = 1.15;
/** The blow lands on the first tick of the live beat, so the hand starts down this far into the wind-up. */
const DROP = 0.89;

type Link = { x: number; y: number; px: number; py: number };
type Giant = {
  now: Record<string, number>; speed: Record<string, number>;
  last: number; dt: number;
  up: boolean; roseAt: number; fellAt: number;
  /** Where each hand is planted in the world, and the step it is taking. */
  plant: [number, number]; stepAt: [number, number]; stepFrom: [number, number];
  chains: Record<string, Link[]>;
  hits: { x: number; at: number }[];
  beat: string; hitAt: number;
  smear: { y: number; at: number }[];
};
const giants = new WeakMap<Foe, Giant>();

function spring(b: Giant, key: string, goal: number, stiff = 120, loose = 0.6) {
  if (b.now[key] === undefined) (b.now[key] = goal), (b.speed[key] = 0);
  const h = b.dt / 2, damp = 2 * loose * Math.sqrt(stiff);
  for (let i = 0; i < 2; i++) {
    b.speed[key] += ((goal - b.now[key]) * stiff - b.speed[key] * damp) * h;
    b.now[key] += b.speed[key] * h;
  }
  return b.now[key];
}
const put = (b: Giant, key: string, v: number) => ((b.now[key] = v), (b.speed[key] = 0), v);
const kick = (b: Giant, key: string, v: number) => void (b.speed[key] = (b.speed[key] ?? 0) + v);

// ---------------------------------------------------------------- paint
/** An inked shape with a shadow along its underside and light along its top. */
function form(c: Pen, p: Path2D, fill: string | CanvasGradient, dark: string, lit: string, line = 3.4, rim = 5) {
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

/** Second joint of a two-boned limb. Liquid bones: what cannot reach stretches. */
function joint(a: V, b: V, l1: number, l2: number, way: number): V {
  const x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y) || 1, need = Math.max(1, d / ((l1 + l2) * 0.93));
  const p = l1 * need, q = l2 * need;
  const cos = Math.max(-1, Math.min(1, (p * p + d * d - q * q) / (2 * p * d))), ang = Math.atan2(y, x) + way * Math.acos(cos);
  return [a[0] + C(ang) * p, a[1] + S(ang) * p];
}

function chain(b: Giant, key: string, ox: number, x: number, y: number, n: number, len: number) {
  const wx = ox + x;
  let r = b.chains[key];
  if (!r || Math.hypot(r[0].x - wx, r[0].y - y) > 260) r = b.chains[key] = Array.from({ length: n }, (_, i) => ({ x: wx, y: y + i * len, px: wx, py: y + i * len }));
  const h2 = b.dt * b.dt;
  for (let i = 1; i < n; i++) {
    const p = r[i], vx = (p.x - p.px) * 0.95, vy = (p.y - p.py) * 0.95;
    (p.px = p.x), (p.py = p.y), (p.x += vx), (p.y += vy + 1500 * h2);
  }
  (r[0].x = r[0].px = wx), (r[0].y = r[0].py = y);
  for (let q = 0; q < 4; q++)
    for (let i = 1; i < n; i++) {
      const a = r[i - 1], p = r[i], dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy) || 1;
      p.x = a.x + (dx / d) * len;
      p.y = Math.min(-3, a.y + (dy / d) * len);
    }
  return r;
}
function drawChain(c: Pen, r: Link[], ox: number, size: number) {
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], p = r[i], q = Math.atan2(p.y - a.y, p.x - a.x), len = Math.hypot(p.x - a.x, p.y - a.y);
    c.save();
    c.translate((a.x + p.x) / 2 - ox, (a.y + p.y) / 2);
    c.rotate(q);
    // Links lie flat and on edge by turns
    const h = i % 2 ? size * 0.62 : size * 0.22;
    for (const [w, color] of [[size * 0.62, INK], [size * 0.32, i % 2 ? IRON_LIT : IRON]] as const) {
      c.beginPath();
      c.ellipse(0, 0, len * 0.62, h, 0, 0, TAU);
      c.lineWidth = w;
      c.strokeStyle = color;
      c.stroke();
    }
    c.restore();
  }
}

// ---------------------------------------------------------------- the parts
function torso(c: Pen, b: Giant, t: number, up: number, lean: number, breath: number, sag: number) {
  const top = (x: number, y: number): V => [x + lean * (y / -240) * 46, y * up * (1 - sag * 0.2) + (y < -120 ? breath * 7 : 0)];
  const wob = (i: number) => S(t * 2.1 + i * 1.7) * 3;
  const shape = path((p) => smooth(p, [
    [-168 - sag * 40, 6], [-122, -22], top(-94 + wob(1), -96), top(-116 + wob(2), -170), top(-112, -220), top(-62, -254 + wob(3)), top(0, -262), top(62, -254 + wob(4)),
    top(112, -220), top(116 + wob(5), -170), top(94 + wob(6), -96), [122, -22], [168 + sag * 40, 6],
  ]));
  const g = c.createLinearGradient(0, -262 * up, 0, 0);
  // Kept dark, so the man standing in front of it stays easy to read
  g.addColorStop(0, "#5a1826");
  g.addColorStop(0.3, "#3d101c");
  g.addColorStop(0.62, "#2a0513");
  g.addColorStop(1, "#22040f");
  form(c, shape, g, "#1b030c", "#98303f", 4, 6);
  c.save();
  c.clip(shape);
  // Ooze runs down it in ropes, always
  for (let i = 0; i < 13; i++) {
    const x = -108 + i * 18, w = 6 + (i % 3) * 3, run = (t * (0.16 + rnd(i) * 0.12) + rnd(i + 9)) % 1;
    const at = bend(top(x * 0.86, -250), top(x * (0.92 + 0.1 * S(t + i)), -120), [x * 1.42, 8]);
    c.fillStyle = i % 2 ? "#1f030d" : "#5e1b2a";
    c.globalAlpha = 0.55;
    c.fill(ribbon(at, () => w, 0.02, 0.98, 0, 0.8));
    const [bx, by] = at(run);
    c.globalAlpha = 0.7 * S(run * PI);
    c.fillStyle = "#98303f";
    c.beginPath();
    c.ellipse(bx, by, w * 0.42, w * 1.25, 0, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  // A furnace where its heart should be, behind its own cell bars
  const heat = 0.72 + 0.28 * S(t * 3.1) + b.now.rage * 0.25, [hx, hy] = top(0, -138);
  const hole = path((p) => smooth(p, [top(-62, -196), top(0, -214), top(62, -196), top(70, -130), top(40, -66), top(0, -52), top(-40, -66), top(-70, -130)]));
  c.fillStyle = "#1c020c";
  c.fill(hole);
  c.save();
  c.clip(hole);
  pool(c, hx, hy + 24, 104, 104, "#ff5a2c" + Math.round(Math.min(1, heat) * 190).toString(16).padStart(2, "0"));
  pool(c, hx, hy + 34, 52, 60, "#ffd27a" + Math.round(Math.min(1, heat) * 170).toString(16).padStart(2, "0"));
  c.restore();
  c.strokeStyle = LIT;
  c.lineWidth = 3;
  c.globalAlpha = 0.8;
  c.stroke(hole);
  c.globalAlpha = 1;
  for (const [w, color] of [[11, INK], [6.5, IRON], [1.8, IRON_LIT]] as const) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = "round";
    c.beginPath();
    for (let i = -2; i <= 2; i++) {
      const [ax, ay] = top(i * 26, -210 + Math.abs(i) * 8), [mx, my] = top(i * 38, -136), [zx, zy] = top(i * 19, -58);
      c.moveTo(ax - (w < 2 ? 1.6 : 0), ay);
      c.quadraticCurveTo(mx + breath * i * 2 - (w < 2 ? 1.6 : 0), my, zx - (w < 2 ? 1.6 : 0), zy);
    }
    c.stroke();
  }
  c.restore();
}

/** Five fingers on a palm. Each tip has its own weight, so they trail a fast hand and splay when it lands. */
function hand(c: Pen, b: Giant, key: string, x: number, y: number, spread: number, reach: number, flat: number, claw: number, k: number) {
  const tips: V[] = [];
  for (let i = -2; i <= 2; i++) {
    const long = reach * [0.78, 1, 1.06, 0.96, 0.66][i + 2], gx = x + i * spread, gy = Math.min(-1, y + long);
    tips.push([spring(b, `${key}x${i}`, gx, claw, 0.7), Math.min(-1, Math.max(y + 16 * k, spring(b, `${key}y${i}`, gy, claw, 0.7)))]);
  }
  for (const i of [-2, 2, -1, 1, 0]) {
    const root: V = [x + i * 15 * k, y + (4 - Math.abs(i) * 3) * k], tip = tips[i + 2];
    const mid = joint(root, tip, 40 * k, 44 * k, i < 0 || (i === 0 && spread < 0) ? 1 : -1);
    const upper = path((p) => { p.addPath(tube(bend(root, [(root[0] + mid[0]) / 2, (root[1] + mid[1]) / 2 - 3], mid), (q) => (13.5 - q * 2.5) * k)); puff(p, mid[0], mid[1], 11.5 * k); });
    const lower = tube(bend(mid, [(mid[0] + tip[0]) / 2 + i * 2, (mid[1] + tip[1]) / 2 - 2], tip), (q) => (11 - q * 7) * k);
    form(c, lower, BODY, DEEP, LIT, 2.8, 2.6);
    form(c, upper, FLESH, BODY, LIT, 2.8, 2.6);
    // Bone claws, worn through the ooze
    const a = Math.atan2(tip[1] - mid[1], tip[0] - mid[0]);
    form(c, path((p) => lick(p, tip[0] - C(a) * 15 * k, tip[1] - S(a) * 15 * k, a, 25 * k, 5.6 * k, -Math.sign(i) * 3, 0.2)), BONE, BONE_DIM, "#fffaf0", 2, 1.4);
  }
  const palm = path((p) => smooth(p, [[x - 33 * k, y - 2], [x - 26 * k, y - 21 * k * flat], [x, y - 29 * k * flat], [x + 26 * k, y - 21 * k * flat], [x + 33 * k, y - 2], [x + 22 * k, y + 13 * k * flat], [x, y + 16 * k * flat], [x - 22 * k, y + 13 * k * flat]]));
  form(c, palm, FLESH, BODY, LIT, 3.2, 4);
  // Knuckles
  c.fillStyle = HOT;
  c.globalAlpha *= 0.55;
  for (let i = -2; i <= 2; i++) {
    c.beginPath();
    c.ellipse(x + i * 13.5 * k, y - (13 - Math.abs(i) * 4) * k * flat, 5 * k, 2.2 * k, i * 0.24, 0, TAU);
    c.fill();
  }
  c.globalAlpha /= 0.55;
}

function arm(c: Pen, b: Giant, side: number, ox: number, shoulder: V, x: number, y: number, t: number, spread: number, reach: number, flat: number, claw: number) {
  const key = side < 0 ? "l" : "r", wrist: V = [x - side * 4, y - 20 * flat];
  const elbow = joint(shoulder, wrist, 128, 138, side < 0 ? -1 : 1), far = Math.hypot(wrist[0] - shoulder[0], wrist[1] - shoulder[1]);
  // Stretched thin when it reaches, bunched when it does not
  const thick = Math.max(0.62, Math.min(1.12, 250 / Math.max(150, far)));
  const upper = bend(shoulder, [mix(shoulder[0], elbow[0], 0.5), mix(shoulder[1], elbow[1], 0.5) - 14], elbow);
  const fore = bend(elbow, [mix(elbow[0], wrist[0], 0.42) + side * 12, mix(elbow[1], wrist[1], 0.42) - 6], wrist);
  const one = (k: number) => (40 - 12 * k + 6 * S(k * PI)) * thick, two = (k: number) => (27 + 13 * S(Math.min(1, k * 1.5) * PI) - 9 * k) * thick;
  // One skin from shoulder to wrist: outline it all first, then fill, so no seam shows at the elbow
  const skin = [tube(upper, one), tube(fore, two), path((p) => puff(p, elbow[0], elbow[1], 27 * thick)), path((p) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; puff(p, shoulder[0] + C(a) * 9 * thick, shoulder[1] + S(a) * 7 * thick, 34 * thick); } })];
  const tone = c.createLinearGradient(shoulder[0], shoulder[1], wrist[0], wrist[1]);
  tone.addColorStop(0, BODY);
  tone.addColorStop(0.6, FLESH);
  tone.addColorStop(1, "#8b2f3f");
  c.lineJoin = "round";
  c.strokeStyle = INK;
  c.lineWidth = 7.6;
  for (const p of skin) c.stroke(p);
  c.fillStyle = tone;
  for (const p of skin) c.fill(p);
  // Shadow under it, light along the top, following the muscle and thinning out at both ends
  for (const [at, wide] of [[upper, one], [fore, two]] as const) {
    const under = (at(0.5)[0] < at(0.2)[0] ? 1 : -1);
    c.fillStyle = "#3c0719aa";
    c.fill(ribbon(at, wide, 0, 1, -under * 0.6, 0.34));
    c.fillStyle = "#c04a5a99";
    c.fill(ribbon(at, wide, 0.06, 0.96, under * 0.66, 0.11));
  }
  // Cords under the skin, and beads of venom running down them to the hand
  for (const [at, wide] of [[upper, one], [fore, two]] as const) {
    c.fillStyle = "#4b0719";
    c.fill(ribbon(at, wide, 0.1, 0.92, 0.1 + 0.05 * S(t * 1.6), 0.07));
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.55 + i / 3) % 1, [px, py] = at(k);
      c.fillStyle = HOT;
      c.globalAlpha = S(k * PI) * 0.75;
      c.beginPath();
      c.ellipse(px, py - wide(k) * 0.4, 5.5, 2.6, Math.atan2(at(Math.min(1, k + 0.03))[1] - py, at(Math.min(1, k + 0.03))[0] - px), 0, TAU);
      c.fill();
      c.globalAlpha = 1;
    }
  }
  // Drips from the underside
  for (let i = 0; i < 4; i++) {
    const [px, py] = (i < 2 ? upper : fore)(0.3 + (i % 2) * 0.35), f = (t * 0.85 + i * 0.27 + (side > 0 ? 0.5 : 0)) % 1, long = Math.min(1, f * 3);
    if (py > -30) continue;
    c.fillStyle = FLESH;
    c.globalAlpha = 1 - f ** 3;
    c.fill(path((p) => { lick(p, px, py + 17 * thick, PI / 2, 26 * long * (1 - f), 6, 0, 0.15); puff(p, px, Math.min(-3, py + 20 + f * f * 210), 4.2 - f * 1.6); }));
    c.globalAlpha = 1;
  }
  hand(c, b, key, x, y, spread, reach, flat, claw, 1.12);
  // The shackle it never took off
  const [wx, wy] = fore(0.86), [vx, vy] = fore(0.94), q = Math.atan2(vy - wy, vx - wx);
  c.save();
  c.translate(wx, wy);
  c.rotate(q);
  const w = two(0.86) + 5;
  form(c, path((p) => p.roundRect(-10, -w, 20, w * 2, 5)), IRON, "#17141c", IRON_LIT, 3, 2.6);
  c.fillStyle = IRON_LIT;
  for (const v of [-0.62, 0, 0.62]) {
    c.beginPath();
    c.arc(0, v * w, 2.7, 0, TAU);
    c.fill();
  }
  c.restore();
  drawChain(c, chain(b, key, ox, wx - S(q) * w * -0.9, wy + Math.abs(C(q)) * w, 7, 13), ox, 9);
}

function head(c: Pen, b: Giant, ox: number, x: number, y: number, rot: number, look: number, jaw: number, t: number, glare: number) {
  // Hanging bars and links are carried by the head but keep their own time
  for (const s of [-1, 1]) drawChain(c, chain(b, "h" + s, ox, x + s * 37 * C(rot), y - 20 + s * 37 * S(rot), 5, 11), ox, 7);
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  // Turned a little to whichever side it is watching
  const turn = look * 9;
  // Throat and jaw
  const open = 8 + jaw * 40;
  const mouth = path((p) => smooth(p, [[-27, 20], [27 + turn * 0.4, 20], [26 + turn * 0.6, 34 + open * 0.7], [turn, 46 + open], [-24 + turn * 0.4, 34 + open * 0.7]]));
  form(c, mouth, "#22030e", INK, FLESH, 4, 3);
  c.save();
  c.clip(mouth);
  pool(c, turn * 0.5, 36 + open * 0.5, 34, 22 + open * 0.6, "#ff5a2c" + Math.round(90 + jaw * 130).toString(16).padStart(2, "0"));
  // Strings of ooze between the jaws
  c.strokeStyle = LIT;
  for (let i = -2; i <= 2; i++) {
    c.lineWidth = Math.max(0.8, 4 - jaw * 2.4);
    c.beginPath();
    c.moveTo(i * 10, 20);
    c.quadraticCurveTo(i * 9 + S(t * 6 + i) * 3, 34 + open * 0.4, i * 9 + turn * 0.7, 48 + open);
    c.stroke();
  }
  c.restore();
  const chin = path((p) => smooth(p, [[-31, 18], [-23 + turn * 0.4, 32 + open * 0.66], [turn, 42 + open * 0.96], [25 + turn * 0.6, 32 + open * 0.66], [31 + turn * 0.3, 18], [36 + turn * 0.3, 40 + open * 0.7], [turn, 62 + open], [-36 + turn * 0.3, 40 + open * 0.7]]));
  form(c, chin, FLESH, DEEP, LIT, 3.4, 3.4);
  // Teeth are the ends of bars, below and above
  for (let i = -2; i <= 2; i++) {
    const lx = i * 10.5 + turn * 0.7, ly = 45 + open * 0.94 - Math.abs(i) * (4 + open * 0.13);
    form(c, path((p) => poly(p, [[lx - 4, ly], [lx - 2.4, ly - 15], [lx + 1, ly - 19], [lx + 4, ly]])), IRON_LIT, IRON, "#b6acc2", 1.8, 1);
  }
  // Crown of broken bars
  for (let i = -3; i <= 3; i++) {
    const a = -PI / 2 + i * 0.23 + S(t * 1.7 + i) * 0.012, long = [36, 50, 41, 62, 46, 55, 34][i + 3], bx = i * 11.5 + turn * 0.3, by = -36 + Math.abs(i) * 3.4;
    c.save();
    c.translate(bx, by);
    c.rotate(a);
    form(c, path((p) => poly(p, [[-6, -4.6], [long - 7, -4.6], [long, i % 2 ? -4 : 2], [long - 5, 4.6], [-6, 4.6]])), IRON, "#17141c", IRON_LIT, 2.4, 1.7);
    c.restore();
  }
  // The mask
  const mask = path((p) => smooth(p, [[-41, -22], [-30, -45], [0, -52], [30, -45], [42, -22], [40, 4], [28, 27], [12, 41], [0, 45], [-13, 41], [-29, 27], [-41, 4]].map(([px, py]) => [px + turn * (1 - Math.abs(px) / 90) * 0.4, py] as V)));
  const g = c.createLinearGradient(-40, -40, 40, 46);
  g.addColorStop(0, look > 0 ? BONE_DIM : BONE);
  g.addColorStop(0.55, BONE);
  g.addColorStop(1, look > 0 ? BONE : BONE_DIM);
  form(c, mask, g, "#8d7466", "#fffdf4", 3.6, 3);
  c.save();
  c.clip(mask);
  // Ooze soaking up from below and down from the crown
  c.fillStyle = BODY;
  c.fill(path((p) => { for (let i = -3; i <= 3; i++) lick(p, i * 13, -56, PI / 2 + i * 0.05, 19 + rnd(i + 5) * 17 + S(t * 1.8 + i) * 3, 7, 0, 0.1); }));
  c.strokeStyle = "#6d5548";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(18 + turn, -50);
  for (const [px, py] of [[13, -33], [21, -21], [15, -9]]) c.lineTo(px + turn, py);
  c.moveTo(21 + turn, -21);
  c.lineTo(34 + turn, -16);
  c.moveTo(-30 + turn, 30);
  c.lineTo(-20 + turn, 17);
  c.lineTo(-24 + turn, 8);
  c.stroke();
  // Breathing slits
  c.fillStyle = "#2a0712";
  for (const i of [-1, 0, 1]) c.fillRect(i * 8 - 1.6 + turn * 1.1, 22 - Math.abs(i) * 2, 3.2, 14);
  c.restore();
  // Eyes: two slants and a third above, all three on him
  const sockets: [number, number, number, number, number][] = [[-18, -8, 14, 9, 0.42], [18, -8, 14, 9, -0.42], [0, -29, 5.5, 10, 0]];
  for (const [ex, ey, rw, rh, q] of sockets) {
    c.save();
    c.translate(ex + turn, ey);
    c.rotate(q);
    c.fillStyle = "#1c020c";
    c.beginPath();
    c.ellipse(0, 0, rw, rh, 0, 0, TAU);
    c.fill();
    const lid = Math.max(0.12, glare);
    pool(c, look * 3, 1, rw * 1.5, rh * 1.7, "#ff7a2ca0");
    c.fillStyle = EMBER;
    c.beginPath();
    c.ellipse(look * 3, 1, rw * 0.62, rh * 0.5 * lid, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#fffbe6";
    c.beginPath();
    c.ellipse(look * 4.2, 1, rw * 0.24, rh * 0.32 * lid, 0, 0, TAU);
    c.fill();
    c.restore();
  }
  // It weeps what it is made of
  for (const s of [-1, 1]) {
    const f = (t * 0.6 + (s > 0 ? 0.4 : 0)) % 1;
    c.fillStyle = BODY;
    c.fill(path((p) => { lick(p, s * 19 + turn, 0, PI / 2 + s * 0.08, 36 + S(t * 2 + s) * 5, 3.6, s * 3, 0.1); puff(p, s * 20 + turn, 4 + f * 34, 3.4 * S(f * PI)); }));
  }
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
  for (let i = 0; i < 7; i++) {
    const f = (t * 0.8 + i * 0.31) % 1, x = (rnd(i) * 2 - 1) * wide * 0.8, r = (3 + rnd(i + 4) * 5) * Math.min(1, f * 2);
    c.globalAlpha = f < 0.8 ? 1 : (1 - f) * 5;
    c.strokeStyle = LIT;
    c.fillStyle = FLESH;
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(x, -6 - f * 7, r, 0, TAU);
    c.fill();
    c.stroke();
    c.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- the whole of it
export function drawGiant(c: Pen, g: Run, e: Foe, back: V, t: number, reduce: boolean) {
  let b = giants.get(e);
  if (!b) {
    if (!e.giant) return;
    b = { now: {}, speed: {}, last: g.time, dt: 0, up: false, roseAt: g.time, fellAt: -9, plant: [e.x - 178, e.x + 178], stepAt: [-9, -9], stepFrom: [0, 0], chains: {}, hits: [], beat: "", hitAt: e.hitAt, smear: [] };
    giants.set(e, b);
  }
  const now = g.time, floor = e.base.y;
  b.dt = Math.max(0, Math.min(1 / 30, now - b.last));
  b.last = now;
  if (e.giant && !b.up) {
    b.up = true;
    b.roseAt = now;
    b.plant = [e.x - 178, e.x + 178];
    b.now = {};
    b.speed = {};
    b.chains = {};
  } else if (!e.giant && b.up) {
    b.up = false;
    b.fellAt = now;
  }
  const falling = b.up ? 0 : unit((now - b.fellAt) / FALL);
  if (!b.up && falling >= 1) return;

  const rise = reduce ? 1 : unit((now - b.roseAt) / RISE);
  const slam = e.act === "judgment", u = e.span ? unit(e.clock / e.span) : 0;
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
  const beat = e.act + e.beat;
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
  const load = wind ? ease(unit(u / 0.42)) * (dropping ? 0 : 1) : 0;
  const blow = live || dropping ? 1 : rest ? 1 - ease(u) : 0;
  const lunge = m && e.beat === "live" ? 1 : 0, coil = m && e.beat === "wind" ? 1 : 0;
  const breath = reduce ? 0 : S(t * 1.55);
  const up = ease(unit((rise - 0.22) / 0.62)) * (1 - ease(falling) * 0.96) + (rise < 1 && rise > 0.5 ? S(unit((rise - 0.5) / 0.5) * PI) * 0.07 : 0);
  const lean = spring(b, "lean", side * (blow * 0.75 - load * 0.55) + e.face * (lunge * 0.4 - coil * 0.3), blow ? 420 : 70, 0.55);
  const hunch = spring(b, "hunch", blow * 0.75 - load * 0.45 + lunge * 0.4 - coil * 0.25 + falling, blow ? 420 : 80, 0.5);
  spring(b, "rage", slam ? 1 : m ? 0.6 : 0, 60, 1);
  const jaw = spring(b, "jaw", Math.max(rise < 1 && rise > 0.55 ? 1 : 0, live ? 1 : dropping ? 0.9 : wind ? 0.25 + load * 0.35 : rest ? 0.4 : lunge ? 0.85 : coil ? 0.3 : 0.06 + 0.05 * S(t * 1.55 + 0.6)), blow ? 700 : 150, 0.5);
  const glare = spring(b, "glare", falling ? 0 : wind || live ? 1.5 : 1 - Math.max(0, S(t * 0.9 + 1) - 0.965) * 26, 300, 0.7);

  // Hands
  const spots: { x: number; y: number; spread: number; reach: number; flat: number; claw: number }[] = [];
  for (const i of [0, 1] as const) {
    const s = i ? 1 : -1, key = i ? "r" : "l", home = ox + s * 178;
    if (now - b.stepAt[i] > 0.42 && Math.abs(home - b.plant[i]) > 58) (b.stepAt[i] = now), (b.stepFrom[i] = b.plant[i]), (b.plant[i] = home);
    const k = unit((now - b.stepAt[i]) / 0.42);
    let gx = (k < 1 ? mix(b.stepFrom[i], b.plant[i], ease(k)) : b.plant[i]) - ox, gy = -58 - S(k * PI) * 62 * (k < 1 ? 1 : 0) + breath * 2;
    let spread = 31, reach = 62, flat = 1, stiff = 130, claw = 420;
    if (rise < 1) {
      // Out of the pool first, up as far as they go, then down hard to haul the rest after them
      const v = rise / 0.42;
      if (v < 1) (gx = s * (92 + v * 86)), (gy = v < 0.72 ? 50 - 240 * Math.sin(unit(v / 0.72) * PI * 0.5) : -190 + 140 * unit((v - 0.72) / 0.28) ** 2), (spread = 36), (stiff = 300);
    }
    if (falling) (gx *= 1 + falling * 0.35), (gy = mix(gy, 34, ease(unit(falling * 1.5)))), (spread = 44), (stiff = 60);
    const mine = slam && s === side;
    if (mine && wind) {
      const lift = ease(unit(u / 0.46)), over = ease(unit((u - 0.2) / 0.42));
      gx = mix(s * 196, mark, over);
      gy = mix(-58, -262, lift) - 16 * unit((u - 0.62) / 0.24);
      (spread = 24 + 14 * over), (reach = 66 - 10 * over), (stiff = 170), (claw = 190);
    } else if (mine && live) (gx = mark), (gy = -20), (spread = 41), (reach = 40), (flat = 0.72), (stiff = 1400), (claw = 1600);
    else if (mine && rest) {
      // Claws drag through the boards before the hand comes up
      const drag = ease(unit(u / 0.6));
      (gx = mix(mark, mix(mark, s * 178, 0.26), drag)), (gy = mix(-22, -50, drag)), (spread = 38), (reach = 52), (stiff = 210);
    } else if (slam || coil || lunge) (spread = 37), (gy += 12);
    let hx = spring(b, key + "x", gx, stiff, 0.72), hy = spring(b, key + "y", gy, stiff, 0.72);
    if (mine && dropping) {
      const from = (b.now[key + "from"] ??= hy), q = unit((u - DROP) / (1 - DROP)) ** 1.9;
      hx = put(b, key + "x", mix(hx, mark, Math.max(0.35, q)));
      hy = put(b, key + "y", mix(from, -20, q));
      (spread = 46 - q * 6), (reach = 30 + 10 * q), (claw = 1500);
      b.smear.push({ y: hy, at: now });
    } else delete b.now[key + "from"];
    if (mine && wind && !reduce && u > 0.5 && !dropping) hx += S(t * 74) * 2.4 * unit((u - 0.5) / 0.3);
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
  const shoulders = [-1, 1].map((s) => [s * 100 + lean * 40, (-212 + breath * 5) * tall + sink * 0.3 + (s === side ? -load * 26 + blow * 22 : load * 12)] as V);
  // The hand that is not working goes behind, the one that is comes across the front
  const order = side > 0 ? [0, 1] : [1, 0];
  const limb = (i: number) => {
    const h = spots[i];
    if (tall > 0.12 || rise < 0.5) arm(c, b, i ? 1 : -1, ox, [shoulders[i][0], Math.min(20, shoulders[i][1])], h.x, h.y, t, h.spread, h.reach, h.flat, h.claw);
  };
  limb(order[0]);
  torso(c, b, t, Math.max(0.02, tall), lean, breath, Math.max(0, falling));
  // Two cords tie it to his back: it is still his
  for (const [k, w] of [[-1, 9], [1, 11]] as const) {
    const at = bend([back[0] - ox, back[1] - floor], [back[0] - ox + k * 38 + S(t * 2 + k) * 7, back[1] - floor - 34], [k * 34 + lean * 20, -150 * tall]);
    form(c, tube(at, (q) => w * (1.15 - 0.4 * q + 0.14 * S(q * 13 - t * 7))), FLESH, DEEP, LIT, 2.6, 2.4);
  }
  const headX = spring(b, "headX", lean * 74 + look * 18 + S(t * 0.8) * 5, 95, 0.55);
  const headY = spring(b, "headY", -258 + load * -14 + blow * 44 + lunge * 24 + breath * 5 + (1 - up) * 250 + falling * 60, 110, 0.5);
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
  // Neck, thick with cords, then the mask
  const nape: V = [lean * 44, -226 * tall], neck = bend(nape, [mix(nape[0], headX, 0.4), mix(nape[1], headY, 0.4) - 12], [headX, headY + 14]);
  if (up > 0.3) form(c, tube(neck, (k) => 44 - 12 * k), BODY, DEEP, LIT, 3.4, 4);
  if (up > 0.3) head(c, b, ox, headX, headY, rot, look, Math.max(0, jaw), t, glare);
  c.restore();
  mire(c, t, (100 + 78 * unit(rise * 3)) * (1 - 0.7 * unit((falling - 0.6) / 0.4)), true);
  c.restore();
}

/** Over everything: the warning on the floor, and what the hand throws up when it lands. */
export function drawGiantFront(c: Pen, g: Run, e: Foe, t: number, reduce: boolean) {
  const b = giants.get(e), floor = e.base.y;
  if (e.act === "judgment" && e.beat === "wind") {
    const u = unit(e.clock / e.span), set = u > 0.46, near = unit((u - 0.46) / 0.54);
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
    const s = g.time - h.at;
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
