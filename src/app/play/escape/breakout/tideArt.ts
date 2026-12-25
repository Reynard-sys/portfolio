import type { Pen } from "../cel";
import { moveOf, type Foe } from "./foes";
import type { Run } from "./run";
import { path, smooth, TAU, unit, type V } from "./shotArt";
import type { Kind } from "./world";

/*
 * The Undertow's creatures, built joint by joint every frame. Nothing here is a picture that moves:
 * feet stay where they were put, limbs bend at a knee, cloth and tails trail the body that drags
 * them, and every blow is drawn back, thrown and paid for.
 *
 * All of it is drawn facing right with the soles at the origin.
 */

const INK = "#120b1a", BRASS = "#c9974a", BRASS_LIT = "#f2cf86", BRASS_DIM = "#7b5530";
const GLOW = "#ffb84d", TEAL = "#5fe0d0", BONE = "#e6dcc4";
const S = Math.sin, C = Math.cos, PI = Math.PI;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (u: number) => u * u * (3 - 2 * u);
const out = (u: number) => 1 - (1 - u) ** 3;

type Rope = { x: number; y: number; px: number; py: number }[];
type Body = {
  now: Record<string, number>;
  speed: Record<string, number>;
  ropes: Record<string, Rope>;
  last: number;
  dt: number;
  act: string;
  hitAt: number;
  /** Where the business end is, and the last few places it was. */
  tip: [number, number];
  smear: V[];
};
const bodies = new WeakMap<object, Body>();

/** Chases a value the way a muscle does: fast, then a little past, then still. */
function spring(b: Body, key: string, goal: number, stiff = 260, loose = 0.62) {
  if (b.now[key] === undefined) {
    b.now[key] = goal;
    b.speed[key] = 0;
  }
  const h = b.dt / 2, damp = 2 * loose * Math.sqrt(stiff);
  for (let i = 0; i < 2; i++) {
    b.speed[key] += ((goal - b.now[key]) * stiff - b.speed[key] * damp) * h;
    b.now[key] += b.speed[key] * h;
  }
  return b.now[key];
}

/** Cloth, chain or tail. Lives in the world, so it streams behind whatever carries it. */
function rope(b: Body, key: string, e: Foe, at: V, n: number, len: number, fall = 900, drift = 0, hang = 0.5): V[] {
  const x = e.x + e.face * at[0], y = e.y + at[1];
  let r = b.ropes[key];
  if (!r || Math.hypot(r[0].x - x, r[0].y - y) > 220)
    r = b.ropes[key] = Array.from({ length: n }, (_, i) => ({ x, y: y + i * len, px: x, py: y + i * len }));
  const h2 = b.dt * b.dt;
  for (let i = 1; i < n; i++) {
    const p = r[i], vx = (p.x - p.px) * 0.93, vy = (p.y - p.py) * 0.93;
    p.px = p.x;
    p.py = p.y;
    p.x += vx + Math.max(-900, Math.min(900, drift)) * h2;
    p.y += vy + fall * h2;
  }
  r[0].x = r[0].px = x;
  r[0].y = r[0].py = y;
  for (let k = 0; k < 3; k++)
    for (let i = 1; i < n; i++) {
      const a = r[i - 1], p = r[i], dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy) || 1;
      p.x = a.x + (dx / d) * len;
      p.y = a.y + (dy / d) * len;
      // Heavy cloth swings out behind a blow but never over its own shoulders
      if (hang && p.y < a.y + len * hang) {
        p.y = a.y + len * hang;
        p.x = a.x + (Math.sign(dx) || 1) * len * Math.sqrt(1 - hang * hang);
      }
      if (e.kind !== "veil") p.y = Math.min(p.y, e.base.y - 1);
    }
  return r.map((p) => [(p.x - e.x) * e.face, p.y - e.y] as V);
}

/** Knee for a hip and a foot. `bend` picks which way it folds. */
function knee(hip: V, foot: V, a: number, b: number, bend: number): V {
  const x = foot[0] - hip[0], y = foot[1] - hip[1];
  const c = Math.max(-1, Math.min(1, (x * x + y * y - a * a - b * b) / (2 * a * b)));
  const t2 = bend * Math.acos(c);
  const t1 = Math.atan2(y * (a + b * c) - x * b * S(t2), x * (a + b * c) + y * b * S(t2));
  return [hip[0] + C(t1) * a, hip[1] + S(t1) * a];
}

/** A sole that stays put while the body passes over it, then swings through. */
function step(e: Foe, b: Body, offset: number, span: number, lift: number): V {
  const going = spring(b, "going", Math.min(1, Math.abs(e.vx) / 40), 180, 1);
  const way = Math.sign(e.vx * e.face) || 1;
  const u = (((e.stride / span + offset) % 1) + 1) % 1, reach = (span / 4) * going * way;
  if (u < 0.5) return [mix(reach, -reach, u * 2), 0];
  const k = (u - 0.5) * 2;
  return [mix(-reach, reach, ease(k)), -lift * S(k * PI) * going];
}

// ---------------------------------------------------------------- pieces
let wash = 0;
let cold = 0;
const seen = new Map<string, string>();
/** Colour as the light has it: white when struck, blue when frozen. */
function hue(hex: string) {
  if (!wash && !cold) return hex;
  const key = hex + (wash ? "w" + Math.round(wash * 6) : "c");
  let v = seen.get(key);
  if (!v) {
    const n = parseInt(hex.slice(1, 7), 16), k = wash ? Math.round(wash * 6) / 6 : 0.42;
    const to = wash ? [255, 244, 220] : [120, 205, 245];
    v = `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((p, i) => Math.round(mix(p, to[i], k))).join()})`;
    seen.set(key, v);
  }
  return v;
}
function solid(c: Pen, p: Path2D, fill: string, line = 2.4) {
  c.lineJoin = "round";
  c.lineWidth = line * 2;
  c.strokeStyle = INK;
  c.stroke(p);
  c.fillStyle = hue(fill);
  c.fill(p);
}
/** Shadow and lit edge inside a shape, from a light up and to the front. */
function shade(c: Pen, p: Path2D, dark: string, lit: string, dx = -5, dy = 4, rim = 2) {
  c.save();
  c.clip(p);
  c.strokeStyle = dark;
  c.lineWidth = 11;
  c.translate(dx * 0.6, dy * 0.6);
  c.stroke(p);
  c.translate(-dx * 0.6, -dy * 0.6);
  c.strokeStyle = lit;
  c.lineWidth = rim;
  c.translate(-1.4, 1.4);
  c.stroke(p);
  c.restore();
}
function limb(c: Pen, a: V, m: V, z: V, w: number, w2: number, fill: string) {
  for (const [grow, color] of [[2.2, INK], [0, hue(fill)]] as const) {
    c.strokeStyle = c.fillStyle = color;
    c.lineCap = c.lineJoin = "round";
    c.lineWidth = w + grow * 2;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(m[0], m[1]);
    c.stroke();
    c.lineWidth = w2 + grow * 2;
    c.beginPath();
    c.moveTo(m[0], m[1]);
    c.lineTo(z[0], z[1]);
    c.stroke();
  }
}
function stroke(c: Pen, pts: V[], w: number, color: string, alpha = 1) {
  c.save();
  c.globalAlpha *= alpha;
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.stroke();
  c.restore();
}
function glow(c: Pen, x: number, y: number, r: number, color: string, alpha: number) {
  if (alpha <= 0.01 || r <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.save();
  c.globalCompositeOperation = "lighter";
  c.globalAlpha *= Math.min(1, alpha);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}
/** Torn cloth between two hems. */
function cloth(left: V[], right: V[]) {
  return path((p) => {
    smooth(p, left);
    const n = 5, a = left[left.length - 1], z = right[right.length - 1];
    for (let i = 1; i <= n; i++) {
      const u = i / n, x = mix(a[0], z[0], u), y = mix(a[1], z[1], u);
      p.lineTo(mix(a[0], z[0], u - 0.5 / n), mix(a[1], z[1], u - 0.5 / n) - 8 - (i % 2) * 5);
      p.lineTo(x, y);
    }
    for (let i = right.length - 2; i >= 0; i--) p.lineTo(right[i][0], right[i][1]);
    p.closePath();
  });
}

// ---------------------------------------------------------------- reading a foe
type Read = { wind: number; live: number; rest: number; clip: string; act: string; u: number; dazed: number; dead: number; t: number };
function read(e: Foe, t: number): Read {
  const m = moveOf(e), u = e.span ? unit(e.clock / e.span) : 0;
  return {
    clip: m?.clip ?? "", act: e.act, u, t: t + e.seed,
    wind: m && e.beat === "wind" ? out(unit(u * 1.25)) : 0,
    live: m && e.beat === "live" ? out(unit(u * 2.4)) : 0,
    rest: m && e.beat === "rest" ? 1 - ease(unit((u - 0.35) / 0.65)) : 0,
    dazed: e.act === "stun" || e.act === "stagger" ? 1 : 0,
    dead: e.act === "corpse" ? 1 : e.act === "dying" ? u : 0,
  };
}
/** Value for idle, drawn back, thrown, and spent. */
const keyed = (r: Read, idle: number, coil: number, hit: number) =>
  r.wind ? mix(idle, coil, r.wind) : r.live ? hit : r.rest ? mix(idle, hit, r.rest) : idle;
const quick = (r: Read) => (r.live ? 2600 : r.wind ? 220 : 150);

// ---------------------------------------------------------------- Wickbearer
function wick(c: Pen, e: Foe, b: Body, r: Read) {
  const sway = S(r.t * 1.9), k = quick(r);
  const lean = spring(b, "lean", r.dead ? -0.3 : r.dazed ? 0.5 + sway * 0.1 : keyed(r, 0.1, r.clip === "cast" ? -0.34 : -0.26, 0.42), k, 0.55);
  const drop = spring(b, "drop", r.dazed ? 15 : keyed(r, sway * 1.4, 7, 9), k, 0.6);
  const hip: V = [spring(b, "hip", keyed(r, 0, -7, 13), k), -39 + drop];
  const chest: V = [hip[0] + S(lean) * 32, hip[1] - C(lean) * 32];
  for (const [i, col] of [[0, "#1d2233"], [1, "#2a3147"]] as const) {
    const f = step(e, b, i / 2, 58, 11), foot: V = [f[0] + (i ? 7 : -7), f[1] - 3];
    const kn = knee([hip[0] + (i ? 3 : -3), hip[1]], foot, 21, 21, -1);
    limb(c, hip, kn, foot, 6, 5, col);
    solid(c, path((p) => p.ellipse(foot[0] + 4, foot[1] + 1, 8, 3.6, 0, 0, TAU)), col, 2);
  }
  // Pole: carried upright, drawn far back, swept low
  const sweep = r.clip === "sweep", shove = r.clip === "thrust";
  const angle = spring(b, "pole", r.dazed ? -0.5 : sweep ? keyed(r, -1.32, -2.75, 0.14) : shove ? keyed(r, -1.32, -1.15, -0.95) : r.clip === "cast" ? keyed(r, -1.32, -1.62, -1.2) : -1.32 + sway * 0.03, r.live ? 1500 : k, 0.66);
  const grip: V = [
    spring(b, "gx", r.dazed ? 12 : keyed(r, 19, shove ? 6 : 2, sweep ? 42 : shove ? 40 : 22), k),
    spring(b, "gy", r.dazed ? -24 : keyed(r, -46, sweep ? -62 : -48, sweep ? -38 : -48), k),
  ];
  const dir: V = [C(angle), S(angle)], tip: V = [grip[0] + dir[0] * 112, grip[1] + dir[1] * 112], butt: V = [grip[0] - dir[0] * 34, grip[1] - dir[1] * 34];
  const back: V = [chest[0] - 4, chest[1] + 5];
  const h2: V = [grip[0] + dir[0] * 20, grip[1] + dir[1] * 20];
  limb(c, back, knee(back, h2, 25, 27, 1), h2, 6, 5, "#1d2233");
  // Coat, with the hem trailing
  const wind = -e.vx * 3;
  const l = rope(b, "coatL", e, [chest[0] - 11, chest[1] + 2], 5, 13, 900, wind), q = rope(b, "coatR", e, [chest[0] + 10, chest[1] + 4], 5, 11, 900, wind);
  const coat = cloth(l, q);
  solid(c, coat, "#4b5a80");
  shade(c, coat, "#232b47c0", "#aebfe8b0");
  stroke(c, [l[1], [hip[0], hip[1] - 4], q[2]], 2.4, hue(BRASS_DIM));
  // Pole and snuffer hook
  stroke(c, [butt, tip], 7.4, INK);
  stroke(c, [butt, tip], 3.6, hue("#8b6a48"));
  c.save();
  c.translate(tip[0], tip[1]);
  c.rotate(angle);
  const hook = path((p) => { p.moveTo(-10, -3); p.quadraticCurveTo(18, -8, 24, 12); p.quadraticCurveTo(24, 27, 8, 27); p.quadraticCurveTo(17, 20, 13, 11); p.quadraticCurveTo(8, 3, -10, 4); p.closePath(); });
  solid(c, hook, "#aeb8c8", 2.2);
  c.restore();
  limb(c, [chest[0] + 5, chest[1] + 5], knee([chest[0] + 5, chest[1] + 5], grip, 23, 23, 1), grip, 7, 5.6, "#4b5a80");
  solid(c, path((p) => p.arc(grip[0], grip[1], 4.6, 0, TAU)), BONE, 2);
  // Neck bows under the weight of the lamp
  const nod = spring(b, "nod", r.dazed ? 0.9 + sway * 0.2 : r.clip === "cast" ? keyed(r, 0.2, -0.75, 0.75) : keyed(r, 0.2 + sway * 0.05, 0, 0.35), k, 0.42);
  const head: V = [chest[0] + 8 + S(nod) * 17, chest[1] - 13 - C(nod) * 6];
  stroke(c, [[chest[0] + 1, chest[1] + 3], [chest[0] + 6, chest[1] - 8], head], 10, INK);
  stroke(c, [[chest[0] + 1, chest[1] + 3], [chest[0] + 6, chest[1] - 8], head], 5.4, hue("#26304a"));
  const heat = r.dead || r.dazed ? 0.12 : r.clip === "cast" && r.wind ? 1 + r.wind * 1.2 : e.awake ? 1 : 0.6, flick = 1 + S(r.t * 23) * 0.07 + S(r.t * 37) * 0.05;
  c.save();
  c.translate(head[0], head[1]);
  c.rotate(nod * 0.55);
  const glass = path((p) => p.roundRect(-11, -14, 23, 27, 5));
  solid(c, glass, "#3a2517");
  glow(c, 1, 0, 25 * heat * flick, GLOW, 0.9);
  if (heat > 0.2) {
    const f = path((p) => { p.moveTo(-5, 9); p.quadraticCurveTo(-9, -2 * heat, 1 - e.vx * 0.015, -10 * Math.min(1.3, heat) * flick); p.quadraticCurveTo(10, -1, 7, 9); p.closePath(); });
    c.fillStyle = hue("#ff9a35");
    c.fill(f);
    c.fillStyle = "#fff3c4";
    c.beginPath();
    c.ellipse(1, 5, 3.4, 5 * flick, 0, 0, TAU);
    c.fill();
  }
  // Two bars and the dark between them are all the face it has
  stroke(c, [[-4, -13], [-4, 12]], 2.6, INK);
  stroke(c, [[6, -13], [6, 12]], 2.6, INK);
  solid(c, path((p) => { p.moveTo(-15, -13); p.lineTo(-7, -23); p.lineTo(8, -23); p.lineTo(16, -13); p.closePath(); }), BRASS, 2.2);
  stroke(c, [[-11, -15], [8, -15]], 1.6, hue(BRASS_LIT));
  solid(c, path((p) => p.roundRect(-14, 11, 29, 6, 2)), BRASS, 2);
  c.restore();
  glow(c, head[0], head[1], 80, "#ff9a35", 0.2 * heat * flick);
  b.tip = [tip[0] + dir[0] * 14, tip[1] + dir[1] * 14];
}

// ---------------------------------------------------------------- Tollback
function toll(c: Pen, e: Foe, b: Body, r: Read) {
  const k = quick(r), peal = r.clip === "swell", breath = S(r.t * 2.1);
  const tuck = spring(b, "tuck", r.dead ? 0.5 : peal ? keyed(r, 0, 1, 1) : 0, 300, 0.6);
  const sway = spring(b, "sway", (r.dazed ? S(r.t * 5) * 0.2 : S(e.stride / 9) * 0.05 * (b.now.going ?? 0)) + (peal && r.live ? S(r.u * PI * 7) * 0.26 : 0) + (r.clip === "thrust" ? keyed(r, 0, -0.16, 0.18) : 0), 420, 0.34);
  const y = -25 + tuck * 19 + breath * 1.2 + (r.dazed ? 8 : 0), x = spring(b, "x", r.clip === "thrust" ? keyed(r, 0, -9, 13) : 0, k);
  // Six legs, tripod about
  for (let i = 0; i < 6; i++) {
    const far = i % 2, pair = (i >> 1) - 1, f = step(e, b, ((i * 3) % 6) / 6 + far * 0.5, 38, 8);
    const root: V = [x + pair * 13, y + 5], foot: V = [mix(pair * 25 + f[0] + (far ? 3 : -3), x + pair * 12, tuck), mix(f[1] - 2, -4, tuck)];
    limb(c, root, knee(root, foot, 17, 22, pair < 0 ? 1 : -1), foot, 6, 4, far ? "#5b2f35" : "#96505a");
  }
  // Claws: the near one does the work
  const near = spring(b, "claw", r.dazed ? 8 : r.clip === "thrust" ? keyed(r, 22, -4, 68) : 22 + breath * 2, r.live ? 1700 : k, 0.6);
  const open = spring(b, "open", r.clip === "thrust" ? (r.wind ? 0.75 : 0.04) : 0.24 + breath * 0.1, r.live ? 3000 : 300, 0.5);
  for (const far of [true, false]) {
    const root: V = [x + 20, y + 2], hand: V = [mix(x + 18 + (far ? 15 + breath * 2 : near), x + 14, tuck), mix(-21 + (far ? -9 : 0), -9, tuck)];
    limb(c, root, knee(root, hand, 26, 30, -1), hand, 8, 7, far ? "#5b2f35" : "#a85c64");
    c.save();
    c.translate(hand[0], hand[1]);
    for (const s of [-1, 1]) {
      c.save();
      c.rotate(s * open * 0.9);
      const jaw = path((p) => { p.moveTo(-5, 0); p.quadraticCurveTo(4, s * 15, 27, s * 3); p.quadraticCurveTo(14, s * 2, 8, 0); p.closePath(); });
      solid(c, jaw, far ? "#6d3a40" : "#c06c70", 2.2);
      c.restore();
    }
    c.restore();
    if (!far) b.tip = [hand[0] + 26, hand[1]];
  }
  // Body under the rim, with eyes on stalks that look before it moves
  const hide = 1 - tuck;
  for (const s of [0, 1]) {
    const top: V = [x + 27 + s * 9 + S(r.t * 1.3 + s) * 2, y - 11 * hide - s * 3 + (r.dazed ? 12 : 0)];
    if (hide > 0.15) {
      stroke(c, [[x + 19 + s * 5, y + 4], top], 6, INK);
      stroke(c, [[x + 19 + s * 5, y + 4], top], 2.6, hue("#a85c64"));
      solid(c, path((p) => p.arc(top[0], top[1], 4.4 * hide, 0, TAU)), e.awake ? "#fff0b8" : "#8d7d66", 1.8);
      c.fillStyle = INK;
      c.fillRect(top[0] + 0.6, top[1] - 2.4, 2.2, 4.8);
    }
  }
  c.save();
  c.translate(x - 3, y + 6);
  c.rotate(sway - 0.07);
  // Clapper hangs under the rim and lags the bell
  const clap = spring(b, "clap", -sway * 3 - e.vx * 0.002, 60, 0.16);
  stroke(c, [[0, -8], [S(clap) * 20, 9]], 6, INK);
  solid(c, path((p) => p.arc(S(clap) * 20, 9, 5, 0, TAU)), BRASS_DIM, 2);
  const bell = path((p) => { p.moveTo(-41, 3); p.quadraticCurveTo(-31, -6, -29, -24); p.bezierCurveTo(-27, -52, 21, -56, 27, -24); p.quadraticCurveTo(30, -6, 40, 2); p.quadraticCurveTo(0, 10, -41, 3); p.closePath(); });
  solid(c, bell, BRASS, 2.8);
  shade(c, bell, "#5c3a24b0", "#ffe3a6c0", 7, -5, 3);
  c.save();
  c.clip(bell);
  c.strokeStyle = hue(BRASS_DIM);
  c.lineWidth = 2.6;
  for (const by of [-9, -14, -37]) {
    c.beginPath();
    c.ellipse(0, by - 5, 36, 8, 0, 0.1, PI - 0.1);
    c.stroke();
  }
  // Verdigris, and the crack that let the sea in
  c.fillStyle = "#4fae9a66";
  c.fillRect(-32, -25, 14, 34);
  c.restore();
  stroke(c, [[9, -46], [4, -35], [12, -28], [6, -17]], 2.6, INK);
  if (e.awake && !r.dead) stroke(c, [[9, -46], [4, -35], [12, -28], [6, -17]], 1.2, GLOW, 0.35 + 0.65 * (peal ? r.wind + r.live : 0));
  solid(c, path((p) => p.roundRect(-8, -56, 15, 11, 4)), BRASS_DIM, 2.4);
  c.restore();
  if (peal) glow(c, x, y - 20, 74, GLOW, 0.5 * (r.wind + r.live));
}

// ---------------------------------------------------------------- Siltmaw
function silt(c: Pen, e: Foe, b: Body, r: Read) {
  const erupt = r.clip === "rise", k = quick(r);
  const up = spring(b, "up", r.dead ? 0.5 : r.dazed ? 0.55 : erupt ? (r.wind ? 0.04 : r.live ? 1 : mix(0.2, 0.62, r.rest)) : r.clip === "shoot" ? keyed(r, 0.2, 0.52, 0.46) : e.awake ? 0.2 : 0.13, r.live ? 1300 : 190, 0.55);
  const bow = spring(b, "bow", r.dazed ? 1.2 + S(r.t * 5) * 0.15 : erupt ? (r.rest ? 1.05 * r.rest : 0) : r.clip === "shoot" ? keyed(r, 0.25, -0.7, 0.8) : 0.25 + S(r.t * 2) * 0.1, r.live ? 1100 : 160, 0.5);
  const gape = spring(b, "gape", r.dazed ? 0.35 : erupt ? (r.live ? 1 : r.wind * 0.3) : r.clip === "shoot" ? keyed(r, 0.08, 0.3, 1) : 0.08, k, 0.5);
  const tall = 138 * up, n = 9, pts: V[] = [];
  let x = 0, y = 16, a = -PI / 2;
  for (let i = 0; i < n; i++) {
    pts.push([x, y]);
    const u = i / (n - 1);
    a = -PI / 2 + bow * u * 1.5 + S(r.t * 3 - i * 0.75) * 0.1 * (1 - u * 0.3) + (b.now.going ?? 0) * 0.12 * u;
    x += C(a) * ((tall + 14) / (n - 1));
    y += S(a) * ((tall + 14) / (n - 1));
  }
  step(e, b, 0, 60, 0);
  const head = pts[n - 1];
  c.save();
  c.beginPath();
  c.rect(-170, -260, 340, 261);
  c.clip();
  for (let i = 0; i < n - 1; i++) {
    const [px, py] = pts[i], w = 18 - i * 0.7 + S(r.t * 6 - i) * 1;
    const ring = path((p) => p.ellipse(px, py, w, 13, a * 0, 0, TAU));
    solid(c, ring, i % 2 ? "#566a4c" : "#6d8259", 2.4);
    c.fillStyle = hue("#cfd9a4");
    c.beginPath();
    c.ellipse(px + w * 0.45, py, w * 0.32, 9, 0, 0, TAU);
    c.fill();
    // Fins down the back flare when it comes up
    const f = 9 + gape * 11;
    solid(c, path((p) => { p.moveTo(px - w + 2, py - 7); p.lineTo(px - w - f, py - 3 - f * 0.5); p.lineTo(px - w + 1, py + 6); p.closePath(); }), "#c56a4a", 1.8);
  }
  c.translate(head[0], head[1]);
  c.rotate(a + PI / 2);
  glow(c, 0, -14, 30, "#9fd48a", gape * 0.8);
  c.fillStyle = hue("#4a1622");
  c.beginPath();
  c.ellipse(0, -9, 12 + gape * 9, 9 + gape * 6, 0, 0, TAU);
  c.fill();
  // Mouth opens like a flower
  for (const s of [-1, 1, 0]) {
    c.save();
    c.translate(s * 9, -2);
    c.rotate(s * gape * 0.95);
    const petal = path((p) => { p.moveTo(-10, 5); p.quadraticCurveTo(-13, -16, s * 3, -31 + Math.abs(s) * 0 + (s ? 0 : gape * 26)); p.quadraticCurveTo(13, -16, 10, 5); p.closePath(); });
    solid(c, petal, s ? "#7b9163" : "#93a873", 2.4);
    if (gape > 0.3 && s) for (let i = 0; i < 3; i++) solid(c, path((p) => { p.moveTo(-s * 8, -3 - i * 7); p.lineTo(-s * 16, -6 - i * 7); p.lineTo(-s * 7, -9 - i * 7); p.closePath(); }), BONE, 1.2);
    c.restore();
  }
  for (const s of [-1, 1]) {
    c.fillStyle = e.awake && !r.dead ? "#ffd86b" : "#59604a";
    c.beginPath();
    c.arc(s * 13, 2, 2.8, 0, TAU);
    c.fill();
  }
  c.restore();
  // Broken floor heaped round it, heaving as it travels
  const heave = 1 + (erupt && r.wind ? r.wind * 0.9 : 0) + Math.min(0.5, Math.abs(e.vx) / 500);
  for (let i = -3; i <= 3; i++) {
    const h = (11 - Math.abs(i) * 2.6) * heave + S(r.t * 14 + i * 2) * (Math.abs(e.vx) > 40 ? 2.4 : 0.3);
    solid(c, path((p) => { p.moveTo(i * 11 - 10, 2); p.lineTo(i * 11 - 5, -h); p.lineTo(i * 11 + 5, -h * 0.8); p.lineTo(i * 11 + 11, 2); p.closePath(); }), i % 2 ? "#4b3f45" : "#5d4f52", 2);
  }
  b.tip = [head[0], head[1] - 18];
}

// ---------------------------------------------------------------- Veilray
function veil(c: Pen, e: Foe, b: Body, r: Read) {
  const swoop = r.clip === "swoop", k = quick(r);
  const beat = r.t * (swoop && r.live ? 2 : r.wind ? 9 : 5.4), power = r.dead ? 0.15 : r.dazed ? 0.25 : swoop && r.live ? 0.2 : 1;
  const pitch = spring(b, "pitch", r.dazed ? 0.6 : swoop ? (r.live ? Math.cos(r.u * PI) * 0.62 : keyed(r, 0, -0.55, 0)) : r.clip === "shoot" ? keyed(r, 0, -0.45, 0.35) : Math.max(-0.3, Math.min(0.3, e.vy * 0.002)) + Math.abs(e.vx) * 0.001, k, 0.6);
  const bob = r.dead ? 0 : -S(beat - 0.9) * 5 * power;
  const tail = rope(b, "tail", e, [-20, -12 + bob], 9, 9, 150, -e.vx * 3 - e.face * 240, 0);
  for (let i = 1; i < tail.length; i++) stroke(c, [tail[i - 1], tail[i]], 10.5 - i, INK);
  for (let i = 1; i < tail.length; i++) {
    stroke(c, [tail[i - 1], tail[i]], Math.max(1, 5.5 - i * 0.6), hue(i % 2 ? "#4a5a86" : "#6f84b4"));
  }
  const end = tail[tail.length - 1];
  solid(c, path((p) => { p.moveTo(end[0] + 3, end[1] - 5); p.lineTo(end[0] - 13, end[1] + 1); p.lineTo(end[0] + 2, end[1] + 6); p.closePath(); }), TEAL, 1.8);
  c.save();
  c.translate(0, -13 + bob);
  c.rotate(pitch);
  // A wave runs out along each wing, so the tip is always late
  for (const far of [true, false]) {
    const s = far ? -1 : 1, edge: V[] = [], hem: V[] = [];
    for (let i = 0; i <= 5; i++) {
      const u = i / 5, flap = S(beat - u * 1.35) * u * 44 * power - (r.wind && swoop ? r.wind * 30 * u : 0) + (swoop && r.live ? -9 * u : 0);
      const wx = (far ? 8 : -4) - u * 24, wy = flap * (far ? 0.85 : 1) + s * u * 17;
      edge.push([wx + 22 * (1 - u), wy - 4 - u * 6]);
      hem.push([wx - 30 * (1 - u * 0.6), wy + 5 + S(beat * 1.2 - i) * 2]);
    }
    const wing = path((p) => { smooth(p, edge); for (let i = 5; i >= 0; i--) p.lineTo(hem[i][0] + (i % 2 ? 5 : 0), hem[i][1]); p.closePath(); });
    solid(c, wing, far ? "#3a4876" : "#7185ba", 2.4);
    if (!far) shade(c, wing, "#2b3560a0", "#cfdcff90", -4, 5);
    for (let i = 1; i < 5; i++) stroke(c, [edge[i], hem[i]], 1.4, far ? "#253058" : "#44548a");
  }
  const body = path((p) => { p.moveTo(29, 1); p.quadraticCurveTo(15, -14, -13, -8); p.quadraticCurveTo(-27, 0, -13, 8); p.quadraticCurveTo(15, 11, 29, 1); p.closePath(); });
  solid(c, body, "#8fa2d2", 2.6);
  shade(c, body, "#3a477890", "#f0f5ffb0", -3, 4);
  const lamp = r.clip === "shoot" ? r.wind : 0;
  for (let i = 0; i < 3; i++) {
    const on = r.dead || r.dazed ? 0.2 : 0.65 + 0.35 * S(r.t * 4 - i) + lamp;
    c.globalAlpha = Math.min(1, on);
    c.fillStyle = TEAL;
    c.beginPath();
    c.ellipse(9 - i * 8, -2, 2, 3.4, 0.3, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
  }
  glow(c, 5, -2, 26 + lamp * 22, TEAL, 0.25 + lamp * 0.7);
  c.fillStyle = INK;
  c.fillRect(17, -4, 5, 3);
  c.restore();
  b.tip = [28, -13 + bob];
}

// ---------------------------------------------------------------- The Tallyman
type Hold = readonly [number, number, number];
/** Hand and quill angle: drawn back, then thrown. */
const HOLDS: Record<string, readonly [Hold, Hold]> = {
  sweep: [[-46, -112, -2.7], [58, -52, 0.16]],
  thrust: [[-40, -84, -0.08], [54, -78, 0.02]],
  overhead: [[-14, -186, -2.15], [30, -54, 0.36]],
  command: [[20, -92, -1.2], [16, -78, -1.05]],
  leap: [[-34, -96, -2.4], [24, -120, -0.7]],
  roar: [[6, -70, 1.1], [44, -112, -0.55]],
};
function tally(c: Pen, e: Foe, b: Body, r: Read) {
  const k = quick(r), breath = S(r.t * 1.5), [coil, hit] = HOLDS[r.clip] ?? HOLDS.command;
  const kneel = r.dazed ? 1 : r.dead ? Math.min(1, r.dead * 2.4) : 0;
  const rise = r.act === "intro" ? ease(unit(r.u * 1.7)) : r.dead ? 1 - ease(unit((r.dead - 0.45) / 0.55)) : 1;
  const angry = e.phase > 1 ? 1 : 0, tremble = r.dead && r.dead < 0.5 ? S(r.t * 70) * 2.4 : 0;
  c.save();
  c.beginPath();
  c.rect(-320, -340, 640, 342);
  c.clip();
  c.translate(tremble, (1 - rise) * 178);
  const lean = spring(b, "lean", kneel ? 0.5 + breath * 0.05 : keyed(r, 0.17 + angry * 0.07, -0.2, r.clip === "roar" ? -0.16 : 0.44), k, 0.56);
  const drop = spring(b, "drop", kneel ? 38 : keyed(r, breath * 2, r.clip === "leap" ? 30 : 12, r.clip === "leap" && r.live ? -6 : 16), k, 0.6);
  const hip: V = [spring(b, "hip", keyed(r, -4, -16, r.clip === "command" ? 0 : 18), k), -68 + drop];
  const chest: V = [hip[0] + S(lean) * 54, hip[1] - C(lean) * 54];
  const air = e.y < e.base.y - 6;
  for (const [i, col] of [[0, "#1a1524"], [1, "#2a2238"]] as const) {
    const f = step(e, b, i / 2, 96, 17), foot: V = air ? [i ? 20 : -26, -16] : [f[0] + (i ? 17 : -19) + (kneel && !i ? -16 : 0), f[1] - 4];
    const kn = knee(hip, foot, 38, 38, -1);
    limb(c, hip, kn, foot, 13, 9, col);
    solid(c, path((p) => { p.moveTo(foot[0] - 9, foot[1] + 4); p.lineTo(foot[0] - 6, foot[1] - 7); p.lineTo(foot[0] + 7, foot[1] - 6); p.lineTo(foot[0] + 21, foot[1] + 4); p.closePath(); }), col, 2.4);
  }
  // The coat under the leaves, belted at the hip, so he is one body however the cloak swings
  const coat = path((p) => smooth(p, [[chest[0] - 24, chest[1] + 2], [chest[0] + 20, chest[1] + 4], [mix(chest[0], hip[0], 0.6) + 17, mix(chest[1], hip[1], 0.6)], [hip[0] + 22, hip[1] + 8], [hip[0] + 17, hip[1] + 25], [hip[0] - 3, hip[1] + 19], [hip[0] - 23, hip[1] + 27], [hip[0] - 23, hip[1] + 4], [mix(chest[0], hip[0], 0.6) - 20, mix(chest[1], hip[1], 0.6)]]));
  solid(c, coat, "#332844", 3);
  shade(c, coat, "#16101fc0", "#8d7ab280", -6, 5, 2.2);
  stroke(c, [[hip[0] - 21, hip[1] - 1], [hip[0], hip[1] + 4], [hip[0] + 20, hip[1] + 1]], 7, INK);
  stroke(c, [[hip[0] - 20, hip[1] - 1], [hip[0], hip[1] + 4], [hip[0] + 19, hip[1] + 1]], 3.4, hue(BRASS_DIM));
  // Far arm carries the counting rack
  const lift = spring(b, "rack", kneel ? 0.1 : r.clip === "command" ? keyed(r, 0.25, 1.15, 0.75) : r.clip === "roar" ? 0.85 : 0.25 + breath * 0.03, k, 0.45);
  const sh2: V = [chest[0] - 8, chest[1] + 8], hand2: V = [chest[0] + 34 - lift * 12, chest[1] + 50 - lift * 74];
  limb(c, sh2, knee(sh2, hand2, 35, 35, 1), hand2, 11, 9, "#241c33");
  c.save();
  c.translate(hand2[0], hand2[1]);
  c.rotate(-0.25 + lift * 0.4 + (r.clip === "command" && r.live ? S(r.u * 30) * 0.12 : 0));
  solid(c, path((p) => { p.roundRect(-9, -31, 46, 58, 4); p.roundRect(-4, -26, 36, 48, 2); }), BRASS_DIM, 2.4);
  c.fillStyle = "#160f1f";
  c.fillRect(-4, -26, 36, 48);
  for (let row = 0; row < 4; row++) {
    const ry = -19 + row * 12, slide = spring(b, "bead" + row, (r.clip === "command" && r.wind ? 15 : S(r.t * 0.8 + row * 2) > 0.3 ? 13 : 0) - lean * 4, 140, 0.4);
    stroke(c, [[-4, ry], [32, ry]], 1.6, hue(BRASS_DIM));
    for (let i = 0; i < 3; i++) solid(c, path((p) => p.arc(1 + i * 6.4 + Math.max(0, Math.min(14, slide)), ry, 3.4, 0, TAU)), angry ? "#ff8b4a" : GLOW, 1.2);
  }
  c.restore();
  // Ledger cloak: heavy leaves that lag behind him
  const drift = -e.vx * 2.4;
  const l = rope(b, "cloakL", e, [chest[0] - 25, chest[1] + 4 + (1 - rise) * 178], 7, 18, 1000, drift).map(([x, y]) => [x, y - (1 - rise) * 178] as V);
  const q = rope(b, "cloakR", e, [chest[0] + 19, chest[1] + 9 + (1 - rise) * 178], 7, 15, 1000, drift).map(([x, y]) => [x, y - (1 - rise) * 178] as V);
  const cloak = cloth(l, q);
  solid(c, cloak, "#463a58", 3.2);
  c.save();
  c.clip(cloak);
  for (let i = 1; i < 7; i++) {
    // Ruled lines, and entries struck through in red
    stroke(c, [l[i], [mix(l[i][0], q[i][0], 0.5), mix(l[i][1], q[i][1], 0.5) + 4], q[i]], 1.6, hue("#6d5d86"));
    if (i % 2) stroke(c, [[mix(l[i][0], q[i][0], 0.25), mix(l[i][1], q[i][1], 0.25) - 6], [mix(l[i][0], q[i][0], 0.7), mix(l[i][1], q[i][1], 0.7) - 6]], 2.2, angry ? "#ff6b4a" : "#a5483f");
  }
  c.restore();
  shade(c, cloak, "#1c1529c0", "#b9a5de90", -8, 6, 2.6);
  // Yoke of keys
  for (let i = 0; i < 4; i++) {
    const kx = chest[0] - 20 + i * 13, ks = S(r.t * 2.2 + i) * 0.14 - e.vx * 0.0012;
    const end: V = [kx + S(ks) * 23, chest[1] + 12 + C(ks) * 23];
    stroke(c, [[kx, chest[1] + 8], end], 5, INK);
    stroke(c, [[kx, chest[1] + 8], end], 2, hue(BRASS_LIT));
    solid(c, path((p) => p.rect(end[0] - 1, end[1] - 6, 6, 5)), BRASS, 1.4);
  }
  const yoke = path((p) => { p.moveTo(chest[0] - 33, chest[1] + 13); p.quadraticCurveTo(chest[0] - 25, chest[1] - 13, chest[0], chest[1] - 13); p.quadraticCurveTo(chest[0] + 26, chest[1] - 10, chest[0] + 29, chest[1] + 14); p.quadraticCurveTo(chest[0], chest[1] + 3, chest[0] - 33, chest[1] + 13); p.closePath(); });
  solid(c, yoke, "#5b4c72", 2.8);
  // Bell for a head: it hangs forward, and swings when he is hurt
  const nod = spring(b, "nod", kneel ? 0.62 + breath * 0.14 : keyed(r, 0.16 + breath * 0.02, r.clip === "roar" ? 0.4 : -0.1, r.clip === "roar" ? -0.5 + S(r.t * 40) * 0.07 : 0.32), k, 0.32);
  c.save();
  c.translate(chest[0] + 7, chest[1] - 8);
  c.rotate(nod);
  const bell = path((p) => { p.moveTo(-25, 3); p.quadraticCurveTo(-19, -5, -18, -20); p.bezierCurveTo(-17, -46, 17, -46, 19, -20); p.quadraticCurveTo(20, -5, 27, 3); p.quadraticCurveTo(0, 10, -25, 3); p.closePath(); });
  solid(c, bell, BRASS, 3);
  shade(c, bell, "#55341fc0", "#ffe6b0c0", 6, -4, 3);
  solid(c, path((p) => p.roundRect(-6, -50, 13, 10, 4)), BRASS_DIM, 2.4);
  const eye = r.dead > 0.5 ? 0 : kneel ? 0.35 + S(r.t * 26) * 0.25 : 1, slit = path((p) => p.roundRect(0, -19, 19, 5 + (r.clip === "roar" && r.live ? 6 : 0), 2));
  c.fillStyle = INK;
  c.fill(slit);
  c.globalAlpha = Math.max(0, eye);
  c.fillStyle = angry ? "#ff9a5c" : "#ffe9a8";
  c.fillRect(3 + S(r.t * 0.9) * 2, -18, 12, 3.2);
  c.globalAlpha = 1;
  glow(c, 11, -16, 40 + angry * 18, angry ? "#ff7a3c" : GLOW, 0.65 * eye);
  c.restore();
  // Near arm and the quill
  const at: V = [
    spring(b, "hx", kneel ? 40 : keyed(r, 34, coil[0], hit[0]), r.live ? 2400 : k, 0.7),
    spring(b, "hy", kneel ? -26 : keyed(r, -74 + breath * 2, coil[1], hit[1]), r.live ? 2400 : k, 0.7),
  ];
  const angle = spring(b, "quill", kneel ? 0.12 : keyed(r, -1.12 + breath * 0.03, coil[2], hit[2]), r.live ? 1700 : k, 0.68);
  const sh: V = [chest[0] + 12, chest[1] + 7];
  c.save();
  c.translate(at[0], at[1]);
  c.rotate(angle);
  const vane = path((p) => { p.moveTo(-46, 0); p.quadraticCurveTo(-34, -19, -4, -7); p.lineTo(-4, 5); p.quadraticCurveTo(-30, 13, -46, 0); p.closePath(); });
  solid(c, vane, BONE, 2.4);
  for (let i = 0; i < 4; i++) stroke(c, [[-10 - i * 8, 0], [-17 - i * 7, -9 + i]], 1.3, "#9c8f78");
  const blade = path((p) => { p.moveTo(-6, -3.4); p.lineTo(66, -5); p.quadraticCurveTo(108, -13, 140, 2); p.quadraticCurveTo(104, 7, 66, 5); p.lineTo(-6, 3.4); p.closePath(); });
  solid(c, blade, "#cfd6e2", 2.8);
  c.fillStyle = hue(angry ? "#ff7a4a" : "#1d3f52");
  c.fill(path((p) => { p.moveTo(94, -1); p.quadraticCurveTo(118, -8, 140, 2); p.quadraticCurveTo(116, 5, 94, 2); p.closePath(); }));
  c.restore();
  limb(c, sh, knee(sh, at, 38, 38, 1), at, 13, 10, "#5b4c72");
  solid(c, path((p) => p.arc(at[0], at[1], 7, 0, TAU)), BONE, 2.4);
  c.restore();
  // Ink wells up under him when he arrives, and takes him back at the end
  if (rise < 1) {
    const w = 78 * S(Math.min(1, rise * 0.9 + 0.1) * PI * 0.5 + 0.4);
    c.fillStyle = "#081c26";
    c.beginPath();
    c.ellipse(0, 1, w + 14, 9, 0, 0, TAU);
    c.fill();
    c.strokeStyle = TEAL;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(0, 1, w + S(r.t * 7) * 5, 6, 0, 0, TAU);
    c.stroke();
  }
  b.tip = [at[0] + C(angle) * 138, at[1] + S(angle) * 138];
}

const cast: Partial<Record<Kind, (c: Pen, e: Foe, b: Body, r: Read) => void>> = { wick, toll, silt, veil, tally };

/** The ribbon a blade leaves, widest at the edge that is still moving. */
function smear(c: Pen, b: Body, big: boolean) {
  const n = b.smear.length;
  if (n < 3) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  const o: V = [0, big ? -96 : -52], ribbon = (wide: number, from: number) => path((p) => {
    // One tapering blade: the outer edge follows the tip, the inner edge closes on it
    const pts = b.smear.slice(from), m = pts.length;
    pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    for (let i = m - 1; i >= 0; i--) {
      const k = 1 - (wide * (i / m)) / (Math.hypot(pts[i][0] - o[0], pts[i][1] - o[1]) || 1);
      p.lineTo(o[0] + (pts[i][0] - o[0]) * k, o[1] + (pts[i][1] - o[1]) * k);
    }
    p.closePath();
  });
  c.globalAlpha = 0.34;
  c.fillStyle = "#8fd8d0";
  c.fill(ribbon(big ? 62 : 36, 0));
  c.globalAlpha = 0.6;
  c.fillStyle = "#fff2cf";
  c.fill(ribbon(big ? 26 : 14, Math.floor(n * 0.35)));
  c.restore();
}

/**
 * Draws one creature where it stands. Returns the point its attack comes from, for the glint.
 * `key` lets a fallen body keep the springs it had when it was alive.
 */
export function drawTide(c: Pen, e: Foe, g: Run, key: object, reduce: boolean): [number, number] {
  let b = bodies.get(key);
  if (!b) bodies.set(key, (b = { now: {}, speed: {}, ropes: {}, last: g.time, dt: 0, act: "", hitAt: e.hitAt, tip: [0, -40], smear: [] }));
  b.dt = Math.max(0, Math.min(1 / 30, g.time - b.last));
  b.last = g.time;
  if (e.hitAt !== b.hitAt) {
    b.hitAt = e.hitAt;
    if (!reduce) {
      const way = e.hitDir * e.face, k = e.boss ? 0.5 : 1;
      for (const [name, push] of [["lean", 6], ["nod", 9], ["sway", 7], ["bow", 9], ["pitch", 8], ["x", 160], ["hip", 150]] as const)
        if (b.speed[name] !== undefined) b.speed[name] += way * push * k;
    }
  }
  const r = read(e, g.time);
  wash = Math.min(1, e.flash / 0.13) * (reduce ? 0.35 : 0.9);
  cold = e.slow > 0 ? 1 : 0;
  c.save();
  cast[e.kind]?.(c, e, b, r);
  wash = cold = 0;
  if (r.live && r.clip !== "command" && r.clip !== "roar" && r.clip !== "swell" && !reduce) {
    // A blade crosses half the screen between frames, so fill in the arc about the shoulder
    const o: V = [0, e.boss ? -96 : -52], from = b.smear[b.smear.length - 1] ?? b.tip;
    const a0 = Math.atan2(from[1] - o[1], from[0] - o[0]), r0 = Math.hypot(from[0] - o[0], from[1] - o[1]), r1 = Math.hypot(b.tip[0] - o[0], b.tip[1] - o[1]);
    let turn = Math.atan2(b.tip[1] - o[1], b.tip[0] - o[0]) - a0;
    // Over the top, the way the arm went
    if (turn < -0.6 && r.clip !== "thrust") turn += TAU;
    const n = Math.max(1, Math.min(14, Math.ceil(Math.abs(turn) / 0.16)));
    for (let i = 1; i <= n; i++) b.smear.push([o[0] + C(a0 + (turn * i) / n) * mix(r0, r1, i / n), o[1] + S(a0 + (turn * i) / n) * mix(r0, r1, i / n)]);
    while (b.smear.length > 22) b.smear.shift();
  } else if (b.dt && b.smear.length) b.smear.splice(0, 4);
  smear(c, b, e.boss);
  c.restore();
  return b.tip;
}
