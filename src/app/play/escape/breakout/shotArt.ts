import { jointOf } from "./joints";
import { makeOffscreenCanvas, pool } from "../prisonArt";
import { loaded, type Pen } from "../cel";
import type { Bolt } from "./shots";
import type { Run } from "./run";

/*
 * Effects are drawn once as cels (flat tones and an ink line), then played back at 15 to 30
 * drawings a second. A frame of forty bolts is forty image copies.
 *
 * Colour language: whatever can hurt the hero carries a red hairline outside its ink. The
 * hero's own arts have a pale one, and a shot that was sent back has a mint one.
 */
export const TAU = Math.PI * 2;
export const rnd = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const unit = (n: number) => Math.max(0, Math.min(1, n));
const ink = "#0b0716";
const foeRim = "#ff4a5e", ownRim = "#fff8e0", sentRim = "#89ffdc";

/** Lighter above zero, darker below. */
export function tone(hex: string, k: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  const to = k > 0 ? 255 : 0;
  return "#" + [16, 8, 0].map((s) => {
    const v = (n >> s) & 255;
    return Math.round(v + (to - v) * Math.abs(k)).toString(16).padStart(2, "0");
  }).join("");
}

// ---------------------------------------------------------------- cels
export type Cel = { el: HTMLCanvasElement; x: number; y: number; w: number; h: number };
const cels = new Map<string, Cel>();
let inked = 0;

/** A drawing made once. `box` is left, top, right, bottom around its own origin. */
export function cel(key: string, box: readonly [number, number, number, number], draw: (g: Pen) => void, scale = 2) {
  const had = cels.get(key);
  if (had) return had;
  const [x, y, r, b] = box;
  const el = makeOffscreenCanvas((r - x) * scale, (b - y) * scale);
  const g = el?.getContext("2d");
  if (!el || !g) return;
  // Colours come from the simulation, so keep a ceiling on what is kept
  inked += el.width * el.height;
  if (inked > 48e6) {
    cels.clear();
    inked = el.width * el.height;
  }
  g.scale(scale, scale);
  g.translate(-x, -y);
  g.lineJoin = "round";
  draw(g);
  const made = { el, x, y, w: r - x, h: b - y };
  cels.set(key, made);
  return made;
}
export function stamp(c: Pen, k?: Cel) {
  if (k) c.drawImage(k.el, k.x, k.y, k.w, k.h);
}

/** The hero's sheets, for the fists. drawHero hands them over. */
let sheets: HTMLImageElement[] = [];
export function lendHero(images: HTMLImageElement[]) {
  sheets = images;
}
const cuts = {
  // sheet, source rectangle, quarter turns that make it point right
  haki: [6, 790, 1352, 206, 172, -1],
  bare: [6, 312, 1398, 112, 100, -1],
} as const;
/** A real drawn fist pointing right, `size` tall, its knuckles at x = 0. */
export function drawnFist(which: keyof typeof cuts, size: number, tint?: string) {
  const [sheet, sx, sy, sw, sh, turn] = cuts[which];
  const image = sheets[sheet];
  if (!loaded(image)) return;
  const long = (size * sh) / sw;
  return cel(`fist-${image.src}-${which}-${size}-${tint}`, [-long - 2, -size / 2 - 2, 2, size / 2 + 2], (g) => {
    g.save();
    g.rotate((turn * Math.PI) / 2);
    g.imageSmoothingQuality = "high";
    g.drawImage(image, sx, sy, sw, sh, -size / 2, -long, size, long);
    g.restore();
    if (tint) {
      g.globalCompositeOperation = "source-atop";
      g.fillStyle = tint;
      g.fillRect(-long - 2, -size, long + 4, size * 2);
    }
  });
}

// ---------------------------------------------------------------- shapes
export type V = readonly [number, number];
/** Every shape winds the same way, so shapes laid over each other join instead of cutting. */
function wound(pts: V[]) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
    area += x * y2 - x2 * y;
  }
  return area < 0 ? [...pts].reverse() : pts;
}
export function poly(p: Path2D, pts: V[]) {
  wound(pts).forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
}
export function smooth(p: Path2D, pts: V[]) {
  const q = wound(pts);
  const mid = (a: V, b: V): V => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const s = mid(q[q.length - 1], q[0]);
  p.moveTo(s[0], s[1]);
  q.forEach((v, i) => {
    const m = mid(v, q[(i + 1) % q.length]);
    p.quadraticCurveTo(v[0], v[1], m[0], m[1]);
  });
  p.closePath();
}
export function puff(p: Path2D, x: number, y: number, r: number) {
  if (r <= 0.3) return;
  p.moveTo(x + r, y);
  p.arc(x, y, r, 0, TAU);
  p.closePath();
}
/** A tapered tongue from a round root to a point: flame, smoke, ooze, spray and speed lines. */
export function lick(p: Path2D, x: number, y: number, a: number, len: number, w: number, bend = 0, belly = 0.25) {
  const dx = Math.cos(a), dy = Math.sin(a);
  const one: V[] = [], two: V[] = [];
  for (let i = 0; i <= 12; i++) {
    const s = i / 12;
    const half = w * (s < belly ? Math.sqrt(s / belly) : Math.pow((1 - s) / (1 - belly), 1.15));
    const along = len * s, off = bend * s * s;
    one.push([x + dx * along - dy * (off + half), y + dy * along + dx * (off + half)]);
    two.push([x + dx * along - dy * (off - half), y + dy * along + dx * (off - half)]);
  }
  poly(p, [...one, ...two.reverse()]);
}
/** The same tongue with a tip that rolls up, for smoke, darkness and lazy fire. `curl` is in radians. */
export function wisp(p: Path2D, x: number, y: number, a: number, len: number, w: number, curl = 1, belly = 0.3) {
  const one: V[] = [], two: V[] = [], n = 24;
  for (let i = 0; i <= n; i++) {
    const s = i / n, q = a + curl * s * s * s + Math.sin(s * 5) * 0.16 * Math.sign(curl);
    const half = w * (s < belly ? Math.sqrt(s / belly) : Math.pow((1 - s) / (1 - belly), 0.8));
    one.push([x - Math.sin(q) * half, y + Math.cos(q) * half]);
    two.push([x + Math.sin(q) * half, y - Math.cos(q) * half]);
    x += (Math.cos(q) * len) / n;
    y += (Math.sin(q) * len) / n;
  }
  poly(p, [...one, ...two.reverse()]);
}
/** A blade of an arc, thin at both tips. `lead` above 1 puts the weight near its front end. */
export function crescent(p: Path2D, rx: number, ry: number, a0: number, a1: number, thick: number, lead = 1) {
  const out: V[] = [], back: V[] = [];
  for (let i = 0; i <= 20; i++) {
    const s = i / 20, a = a0 + (a1 - a0) * s;
    const w = thick * Math.pow(Math.sin(Math.PI * Math.pow(s, lead)), 0.8);
    out.push([Math.cos(a) * rx, Math.sin(a) * ry]);
    back.push([Math.cos(a) * (rx - w), Math.sin(a) * (ry - w * (ry / rx))]);
  }
  poly(p, [...out, ...back.reverse()]);
}
/** A star with uneven rays. */
export function star(p: Path2D, rx: number, ry: number, rays: number, waist: number, seed: number) {
  const pts: V[] = [];
  for (let i = 0; i < rays * 2; i++) {
    const a = (i / (rays * 2)) * TAU + (rnd(seed + i) - 0.5) * 0.22;
    const k = i % 2 ? waist * (0.8 + rnd(seed + i * 3) * 0.4) : 0.62 + rnd(seed + i * 7) * 0.38;
    pts.push([Math.cos(a) * rx * k, Math.sin(a) * ry * k]);
  }
  poly(p, pts);
}
/** Forked lightning as one tapered shape. */
export function fork(p: Path2D, x: number, y: number, a: number, len: number, w: number, seed: number, depth = 1) {
  const n = 7, one: V[] = [], two: V[] = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n, half = (w * (1 - s)) / 2;
    const side = i && i < n ? (rnd(seed + i) - 0.5) * len * 0.2 : 0;
    const qx = x + Math.cos(a) * len * s - Math.sin(a) * side, qy = y + Math.sin(a) * len * s + Math.cos(a) * side;
    one.push([qx - Math.sin(a) * half, qy + Math.cos(a) * half]);
    two.push([qx + Math.sin(a) * half, qy - Math.cos(a) * half]);
    if (depth && (i === 2 || i === 4))
      fork(p, qx, qy, a + (rnd(seed + i * 9) > 0.5 ? 0.7 : -0.7), len * 0.42, w * 0.55, seed + i * 31, depth - 1);
  }
  poly(p, [...one, ...two.reverse()]);
}
export const path = (make: (p: Path2D) => void) => {
  const p = new Path2D();
  make(p);
  return p;
};
/** Rim, ink, then flat colour. The line sits outside, so the colour keeps its size. */
export function paint(g: Pen, p: Path2D, fill: string, line = 2, rim = "", edge = ink) {
  g.lineJoin = "round";
  if (rim) {
    g.strokeStyle = rim;
    g.lineWidth = line * 2 + 2.6;
    g.stroke(p);
  }
  if (line) {
    g.strokeStyle = edge;
    g.lineWidth = line * 2;
    g.stroke(p);
  }
  g.fillStyle = fill;
  g.fill(p);
}

// ---------------------------------------------------------------- materials
export type Tongue = readonly [x: number, y: number, a: number, len: number, w: number, bend: number];
export const fires = {
  red: ["#4a0c14", "#f2481c", "#ffa62e", "#fff3b0"],
  bug: ["#1f3d10", "#58b82a", "#c8f04a", "#fbffd0"],
  gold: ["#6a3a08", "#ffbe3c", "#ffe99a", "#fffdf0"],
} as const;
/** Tongues of one fire in flat tones, each inside the last. */
export function fire(g: Pen, tongues: Tongue[], pal: readonly string[], line = 2, rim = "") {
  // Only the thick tongues are hot enough to have a core
  const hot = Math.max(...tongues.map((t) => t[4])) * 0.6;
  for (const [k, w, tint] of [[1, 1, pal[1]], [0.72, 0.68, pal[2]], [0.46, 0.38, pal[3]]] as const) {
    const p = path((q) => tongues.forEach(([x, y, a, len, wide, bend]) => (k > 0.5 || wide >= hot) &&
      lick(q, x + Math.cos(a) * wide * (1 - w) * 0.5, y + Math.sin(a) * wide * (1 - w) * 0.5, a, len * k, wide * w, bend * k * k)));
    paint(g, p, tint, k === 1 ? line : 0, k === 1 ? rim : "", pal[0]);
  }
}
/** Living darkness: near black, a violet heart and a pale violet edge. */
export function murk(g: Pen, tongues: Tongue[], line = 2, rim = "") {
  for (const [w, tint] of [[1, "#12081f"], [0.42, "#3d1a69"]] as const)
    paint(g, path((q) => tongues.forEach(([x, y, a, len, wide, curl]) => wisp(q, x, y, a, len * (0.35 + w * 0.65), wide * w, curl * (0.4 + w * 0.6)))), tint, w === 1 ? line : 0, w === 1 ? rim : "", "#c07cff");
}
/** One facet lit, one in shade. */
export function crystal(g: Pen, x: number, y: number, a: number, len: number, w: number, line = 1.8, rim = "") {
  const dx = Math.cos(a), dy = Math.sin(a);
  const at = (s: number, o: number): V => [x + dx * len * s - dy * o, y + dy * len * s + dx * o];
  paint(g, path((p) => poly(p, [at(0, 0), at(0.2, w * 0.7), at(0.62, w), at(1, 0), at(0.62, -w), at(0.2, -w * 0.7)])), "#8fe0ff", line, rim, "#0d2f5c");
  g.fillStyle = "#e9fcff";
  g.fill(path((p) => poly(p, [at(0, 0), at(0.2, -w * 0.7), at(0.62, -w), at(1, 0), at(0.55, -w * 0.15)])));
  g.fillStyle = "#4d9fe0";
  g.fill(path((p) => poly(p, [at(0.1, w * 0.3), at(0.62, w), at(0.9, w * 0.2), at(0.55, w * 0.45)])));
}
export function rubble(g: Pen, x: number, y: number, r: number, seed: number, fill = "#a08c7c", rim = "") {
  const pts: V[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + rnd(seed + i) * 0.5, k = r * (0.78 + rnd(seed + i * 5) * 0.3);
    pts.push([x + Math.cos(a) * k, y + Math.sin(a) * k]);
  }
  paint(g, path((p) => poly(p, pts)), fill, Math.min(2, r * 0.18), rim);
  g.fillStyle = tone(fill, -0.42);
  g.fill(path((p) => poly(p, [pts[0], pts[1], pts[2], pts[3], [x - r * 0.1, y + r * 0.28], [x + r * 0.35, y + r * 0.1]])));
  g.fillStyle = tone(fill, 0.4);
  g.fill(path((p) => poly(p, [pts[4], pts[5], pts[6], [x - r * 0.05, y - r * 0.3], [x - r * 0.4, y - r * 0.05]])));
}
function shade(p: Path2D, x: number, y: number, r: number) {
  const pts: V[] = [], back: V[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = 0.2 + (i / 8) * 2.4;
    pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    back.push([x + Math.cos(a) * r * 0.7 - r * 0.08, y + Math.sin(a) * r * 0.7 - r * 0.12]);
  }
  poly(p, [...pts, ...back.reverse()]);
}
/** White cartoon cloud: one outline round all the lobes, one lilac shade under each. */
export function cloud(g: Pen, lobes: (readonly [number, number, number])[], line = 2) {
  paint(g, path((p) => lobes.forEach(([x, y, r]) => puff(p, x, y, r))), "#ffffff", line, "", "#5a4a94");
  g.fillStyle = "#cfc6f4";
  g.fill(path((p) => lobes.forEach(([x, y, r]) => r > 2 && shade(p, x, y, r * 0.82))));
}

// ---------------------------------------------------------------- memory of each bolt
type Born = { x: number; y: number; seed: number; side: number; from?: boolean };
const born = new WeakMap<Bolt, Born>();
let count = 0;
function origin(g: Run, b: Bolt) {
  let o = born.get(b);
  if (!o) {
    const at = b.part && !b.friendly ? jointOf(b.owner, b.part) : undefined;
    born.set(b, (o = { x: b.x, y: b.y, seed: ++count % 97, side: Math.sign(b.dx) || Math.sign(b.x - g.x) || 1, from: Boolean(at) && b.age < 0.1 }));
  }
  return o;
}
const rimOf = (b: Bolt) => (b.eaten ? "#c07cff" : !b.friendly ? foeRim : b.parry ? sentRim : ownRim);

type Art = (c: Pen, b: Bolt, o: Born, f: number, g: Run, reduce: boolean) => void;
/** Drawings per second. */
const RATE = 18;

// ---------------------------------------------------------------- hostile
const shot: Art = (c, b, _o, f) => {
  const r = b.r, i = f % 4, rim = rimOf(b);
  c.rotate(Math.atan2(b.dy, b.dx));
  const birth = unit(b.age / 0.07);
  c.scale(0.4 + birth * 0.6, 1.5 - birth * 0.5);
  stamp(c, cel(`shot-${b.color}-${r}-${rim}-${i}`, [-r * 5.4, -r * 2, r * 1.5 + 4, r * 2], (g) => {
    const w = (n: number) => Math.sin((i / 4) * TAU + n) * r;
    paint(g, path((p) => {
      lick(p, r, 0, Math.PI, r * 5, r * 0.98, w(0) * 0.6, 0.2);
      lick(p, r * 0.2, -r * 0.55, Math.PI + 0.3, r * 2.3 + w(1) * 0.4, r * 0.4, w(1) * 0.3);
      lick(p, r * 0.2, r * 0.55, Math.PI - 0.3, r * 2.3 + w(3) * 0.4, r * 0.4, w(3) * 0.3);
    }), b.color, 2, rim);
    g.fillStyle = tone(b.color, 0.55);
    g.fill(path((p) => lick(p, r * 0.78, -r * 0.08, Math.PI, r * 2.7, r * 0.6, w(0) * 0.25, 0.2)));
    g.fillStyle = "#fffdf2";
    g.fill(path((p) => lick(p, r * 0.62, -r * 0.14, Math.PI, r * 1.3, r * 0.34, 0, 0.25)));
  }));
};

const blob: Art = (c, b, _o, f) => {
  const r = b.r, i = f % 5, rim = rimOf(b);
  c.rotate(Math.atan2(b.dy, b.dx));
  // It swells out of the mouth and stretches with its speed
  const birth = unit(b.age / 0.12), pull = Math.min(0.35, Math.hypot(b.dx, b.dy) / 2600);
  c.scale((0.5 + birth * 0.5) * (1 + pull), (0.5 + birth * 0.5) * (1 - pull * 0.5));
  stamp(c, cel(`blob-${b.color}-${r}-${rim}-${i}`, [-r * 3.6, -r * 1.6, r * 1.6, r * 1.6], (g) => {
    const w = (n: number) => 1 + Math.sin((i / 5) * TAU + n) * 0.13;
    paint(g, path((p) => {
      smooth(p, [[r * 1.12 * w(0), 0], [r * 0.7, r * 0.95 * w(1)], [-r * 0.5, r * 0.98 * w(2)], [-r * 1.5 * w(3), r * 0.35], [-r * 1.5 * w(4), -r * 0.4], [-r * 0.4, -r * w(5)], [r * 0.7, -r * 0.95 * w(6)]]);
      lick(p, -r * 0.7, r * 0.15, Math.PI, r * 2.1 * w(2), r * 0.45, r * 0.3 * (w(4) - 1) * 6);
      puff(p, -r * 2.75, -r * 0.34 * w(1), r * 0.2 * w(3));
    }), b.color, 2, rim);
    g.fillStyle = tone(b.color, -0.42);
    g.fill(path((p) => smooth(p, [[r * 0.8, r * 0.3], [r * 0.4, r * 0.85], [-r * 0.6, r * 0.86], [-r * 1.4, r * 0.3], [-r * 0.4, r * 0.42]])));
    g.fillStyle = tone(b.color, 0.62);
    g.fill(path((p) => { lick(p, r * 0.6, -r * 0.62, Math.PI, r * 1.1, r * 0.17, r * 0.12); puff(p, r * 0.72, -r * 0.18, r * 0.13); }));
  }));
};

const isRed = (color: string) => {
  const n = parseInt(color.slice(1, 7), 16);
  return (n >> 16) > 190 && (n & 255) < 130;
};
/** Hell's Judgment does not pool, it grows. */
function infection(g: Pen, r: number, i: number, n: number) {
  const ph = (i / 8) * TAU;
  paint(g, path((p) => {
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n, x = (u * 2 - 1) * r * 0.86;
      lick(p, x, 1, -Math.PI / 2 + (u - 0.5) * 1.1 + Math.sin(ph + k * 2) * 0.09, 13 + rnd(k + r) * 13 * Math.sin(u * Math.PI), 6.5, Math.sin(ph + k) * 3, 0.1);
    }
    smooth(p, [[-r, 3], [-r * 0.8, -5], [0, -9], [r * 0.8, -5], [r, 3], [r * 0.7, 5], [-r * 0.7, 5]]);
  }), "#c4102c", 2, "#ffb0a0", "#2c0209");
  g.fillStyle = "#5e0416";
  g.fill(path((p) => smooth(p, [[-r * 0.9, 3], [-r * 0.5, -1], [0, 0], [r * 0.5, -2], [r * 0.9, 3], [0, 5]])));
  g.fillStyle = "#ff6a4c";
  g.fill(path((p) => {
    for (let k = 0; k < 4; k++) fork(p, (k - 1.5) * r * 0.42, 2, -Math.PI / 2 + (rnd(k + i) - 0.5) * 2, 12, 2.6, k + (i >> 1), 0);
  }));
  g.fillStyle = "#3a0713b0";
  g.fill(path((p) => {
    for (let k = 0; k < 3; k++) {
      const s = (i / 8 + k / 3) % 1;
      lick(p, (k - 1) * r * 0.55, -12 - s * 17, -Math.PI / 2, 15, 4.5 * Math.sin(s * Math.PI), Math.sin(ph + k) * 7);
    }
  }));
}
function venom(g: Pen, r: number, color: string, i: number, n: number) {
  const ph = (i / 8) * TAU, s = i / 8, bx = (rnd(r) - 0.5) * r;
  const top: V[] = [];
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    top.push([(u * 2 - 1) * r, -3 - 8 * Math.sin(u * Math.PI) ** 0.6 - Math.sin(ph + k * 1.9) * 2.2]);
  }
  paint(g, path((p) => {
    smooth(p, [...top, [r, 3], [r * 0.7, 5], [-r * 0.7, 5], [-r, 3]]);
    // Bubbles rise as domes and burst into a crown
    puff(p, bx, -9, 3 + s * 5);
    puff(p, -bx * 0.9 + 4, -7, i < 5 ? 2 + i : 0);
    if (i > 5) for (const a of [-0.7, 0, 0.7]) lick(p, -bx * 0.9 + 4, -8, -Math.PI / 2 + a, 13, 2, a * 4);
  }), color, 2, "#ff9ad8", "#1d0730");
  g.fillStyle = tone(color, -0.5);
  g.fill(path((p) => smooth(p, [[-r * 0.92, 3], [-r * 0.5, 0], [0, 2 + Math.sin(ph)], [r * 0.5, 0], [r * 0.92, 3], [0, 6]])));
  g.fillStyle = tone(color, 0.55);
  g.fill(path((p) => {
    lick(p, -r * 0.55, -6.5, 0, r * 0.5, 1.7, 1);
    lick(p, r * 0.62, -6, Math.PI, r * 0.3, 1.4, 1);
    puff(p, bx - 2, -11 - s * 3, 1.2 + s);
  }));
}
const spill: Art = (c, b, o, f) => {
  const r = b.r * 0.94, i = (f + o.seed) % 8, bad = isRed(b.color), n = Math.max(5, Math.round(r / 8));
  const open = unit((b.age - b.delay) / 0.13), dry = unit(b.life / 0.3);
  // Dry venom is flat and thin, which also says it is safe to walk on
  c.translate(0, 6);
  c.scale((0.25 + open * 0.75) * (0.55 + dry * 0.45), (1.7 - open * 0.7) * (0.25 + dry * 0.75));
  stamp(c, cel(`pool-${b.color}-${b.r}-${i}`, [-r - 8, bad ? -46 : -34, r + 8, 7], (g) => (bad ? infection(g, r, i, n) : venom(g, r, b.color, i, n))));
};

const chloro: Art = (c, b, o, f) => {
  const r = b.r, i = (f + o.seed) % 8, rim = rimOf(b);
  const grow = unit(b.age / 0.16), wob = Math.sin(b.age * 17) * 0.07;
  c.scale((0.35 + grow * 0.65) * (1 + wob), (0.35 + grow * 0.65) * (1 - wob));
  c.rotate(Math.atan2(b.dy, b.dx));
  stamp(c, cel(`chloro-${b.color}-${r}-${rim}-${i}`, [-r * 2.5, -r * 1.5, r * 1.5, r * 1.5], (g) => {
    const ph = (i / 8) * TAU;
    const skin: V[] = [];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU, d = r * (1.06 + Math.sin(ph + a * 2) * 0.07 + (Math.cos(a) < -0.9 ? 0.12 : 0));
      skin.push([Math.cos(a) * d, Math.sin(a) * d]);
    }
    // The pinched neck it was blown from still trails behind it
    const body = path((p) => { smooth(p, skin); lick(p, -r * 0.9, 0, Math.PI, r * 1.1, r * 0.24, Math.sin(ph) * r * 0.5); });
    paint(g, body, tone(b.color, -0.25) + "e8", 2, rim, "#0a2450");
    g.save();
    g.clip(body);
    g.fillStyle = b.color;
    g.fill(path((p) => { for (let k = 0; k < 4; k++) puff(p, Math.cos(ph + k * 1.6) * r * 0.45, Math.sin(ph + k * 1.6) * r * 0.45, r * 0.48); }));
    g.fillStyle = tone(b.color, 0.45);
    g.rotate(ph);
    g.fill(path((p) => { crescent(p, r * 0.62, r * 0.62, 0, 2.6, r * 0.24, 1.6); crescent(p, r * 0.34, r * 0.34, 3, 5.6, r * 0.16, 1.6); }));
    g.restore();
    g.fillStyle = "#f6feff";
    g.fill(path((p) => { crescent(p, r * 0.88, r * 0.88, -2.5, -1.35, r * 0.2); puff(p, r * 0.52, -r * 0.62, r * 0.09); crescent(p, r * 0.9, r * 0.9, 0.5, 1.2, r * 0.1); }));
  }));
};

type Lobe = readonly [number, number, number];
/** Doku Gumo: the fog holds the shape of a spider, eight legs feeling their way toward him. */
function spider(r: number, ph: number, k0: number) {
  const lobes: Lobe[] = [], limbs: V[][] = [], thin = 1 - k0, loose = 1 + k0 * 0.5;
  for (const s of [1, -1])
    for (let k = 0; k < 4; k++) {
      // Legs move in two alternating fours. The near side is a little lower
      const step = Math.sin(ph + (k + (s > 0 ? 0 : 1)) * Math.PI), out = 0.5 - k * 0.34;
      const root: V = [0.12 - k * 0.09, -0.06], knee: V = [out * 1.5 + 0.02, -0.72 - (k === 1 || k === 2 ? 0.14 : 0) + step * 0.05 + (s < 0 ? -0.1 : 0)];
      const foot: V = [out * 2.7 + step * 0.13, 0.66 - Math.max(0, step) * 0.16 - (s < 0 ? 0.14 : 0)];
      const one: V[] = [], two: V[] = [], n = 14;
      for (let j = 0; j <= n; j++) {
        // A smooth bend with a hard knee in it, thinning to a claw
        const t = j / n, u = t < 0.45 ? t / 0.45 : (t - 0.45) / 0.55, [a, e] = t < 0.45 ? [root, knee] : [knee, foot];
        const x = (a[0] + (e[0] - a[0]) * u) * r * loose, y = (a[1] + (e[1] - a[1]) * u - Math.sin(u * Math.PI) * 0.05) * r * loose;
        const w = r * (0.085 * (1 - t) ** 0.7 + 0.014 + 0.02 * Math.exp(-(((t - 0.45) / 0.08) ** 2))) * thin, q = Math.atan2(e[1] - a[1], e[0] - a[0]);
        one.push([x - Math.sin(q) * w, y + Math.cos(q) * w]);
        two.push([x + Math.sin(q) * w, y - Math.cos(q) * w]);
        if (k0 && j % 2) lobes.push([x + (rnd(j + k) - 0.5) * r * k0 * 0.4, y - rnd(j * k + 2) * r * k0 * 0.3, w * 1.5]);
      }
      if (!k0) limbs.push([...one, ...two.reverse()]);
    }
  const body: Lobe[] = [[-0.5, -0.16, 0.36], [-0.74, -0.06, 0.25], [-0.36, -0.36, 0.22], [-0.58, 0.12, 0.24], [-0.24, 0.04, 0.26], [0.1, 0, 0.25], [0.32, 0.02, 0.2], [0.24, 0.14, 0.17]];
  body.forEach(([x, y, q], k) => lobes.push([(x * loose + Math.sin(ph + k) * 0.02) * r, (y * loose + Math.cos(ph + k * 2) * 0.02) * r, q * r * thin]));
  return { lobes, limbs };
}
const GUMO = "#8d6ab9";
const gumo: Art = (c, b, o, f, _g, reduce) => {
  // Each picks its feet up in its own time, and the small ones scuttle
  const r = b.r, form = unit(b.age / 0.34), end = 1 - unit(b.life / 0.4), i = reduce ? 0 : ((r < 70 ? f : f >> 1) + o.seed * 3) % 8, d = Math.min(5, Math.floor(Math.max(end, 1 - form) * 6));
  c.scale(o.side * (0.45 + 0.55 * form), 0.45 + 0.55 * form);
  c.globalAlpha *= 0.9;
  stamp(c, cel(`gumo-${r}-${d ? "d" + d : i}`, [-r * 2, -r * 1.25, r * 1.95, r * 0.95], (g) => {
    const { lobes, limbs } = spider(r, (i / 8) * TAU, d / 6);
    paint(g, path((p) => { limbs.forEach((l) => poly(p, l)); lobes.forEach(([x, y, q]) => puff(p, x, y, q)); }), tone(GUMO, -0.42), 1.8, d ? "" : foeRim + "c0", tone(GUMO, -0.8));
    g.fillStyle = GUMO;
    g.fill(path((p) => { limbs.slice(0, 4).forEach((l) => poly(p, l)); lobes.forEach(([x, y, q]) => puff(p, x - q * 0.12, y - q * 0.22, q * 0.76)); }));
    g.fillStyle = tone(GUMO, 0.42);
    g.fill(path((p) => lobes.slice(-8).forEach(([x, y, q], k) => { if (k % 2 === 0 && q > 3) shade(p, x - q * 0.1, y - q * 0.2, -q * 0.7); })));
    if (d) return;
    // A skull in the smoke of its back, the way Magellan marks what is his
    g.fillStyle = tone(GUMO, -0.62);
    g.fill(path((p) => { puff(p, -r * 0.62, -r * 0.2, r * 0.075); puff(p, -r * 0.4, -r * 0.2, r * 0.075); lick(p, -r * 0.51, -r * 0.12, Math.PI / 2, r * 0.08, r * 0.03); for (let k = -1; k <= 1; k++) lick(p, -r * 0.51 + k * r * 0.075, r * 0.0, Math.PI / 2, r * 0.13, r * 0.02); }));
    paint(g, path((p) => { for (const s of [-1, 1]) lick(p, r * (0.42 + s * 0.05), r * 0.14, Math.PI / 2 - 0.3 * s, r * 0.22, r * 0.045, 0, 0.3); }), "#f4e6ff", 1.4, "", tone(GUMO, -0.8));
    paint(g, path((p) => { puff(p, r * 0.44, -r * 0.03, r * 0.055); puff(p, r * 0.3, -r * 0.06, r * 0.045); puff(p, r * 0.38, -r * 0.14, r * 0.035); }), "#ffe45c", 1.6, "", "#a3122c");
  }));
};
const gas: Art = (c, b, o, f, _g, reduce) => {
  if (b.color === GUMO) return gumo(c, b, o, f, _g, reduce);
  const r = b.r, open = unit(b.age / 0.22), end = 1 - unit(b.life / 0.4);
  const i = reduce ? 0 : (f >> 1) % 8, d = Math.min(5, Math.floor(end * 6));
  const grow = 0.35 + 0.65 * (1 - (1 - open) ** 3);
  c.scale(grow * (o.seed % 2 ? 1 : -1), grow);
  c.globalAlpha *= 0.8;
  stamp(c, cel(`gas-${b.color}-${r}-${d ? "d" + d : i}`, [-r * 1.25, -r * 1.05, r * 1.25, r * 1.05], (g) => {
    const ph = (i / 8) * TAU, k0 = d / 6;
    // As it dies the lobes part and shrink
    const lobes = Array.from({ length: 13 }, (_, k) => {
      const a = (k / 10) * TAU + rnd(k) * 0.5, inner = k > 9 ? 0.25 : 1;
      return [Math.cos(a) * r * 0.6 * inner * (1 + k0 * 0.55) + Math.sin(ph + k) * r * 0.035, Math.sin(a) * r * 0.4 * inner * (1 + k0 * 0.4) + Math.cos(ph + k * 2) * r * 0.035,
        r * (0.27 + rnd(k + 4) * 0.12) * (1 - k0) * (k > 9 ? 1.3 : 1)] as const;
    });
    paint(g, path((p) => lobes.forEach(([x, y, q]) => puff(p, x, y, q))), tone(b.color, -0.35), 1.8, d ? "" : foeRim + "a0", tone(b.color, -0.78));
    g.fillStyle = b.color;
    g.fill(path((p) => lobes.forEach(([x, y, q]) => puff(p, x - q * 0.12, y - q * 0.2, q * 0.8))));
    g.fillStyle = tone(b.color, 0.42);
    g.fill(path((p) => lobes.forEach(([x, y, q], k) => { if (k % 2 === 0 && q > 3) shade(p, x - q * 0.1, y - q * 0.2, -q * 0.72); })));
    // Rolls of ink, the way a fog is drawn on paper
    g.fillStyle = tone(b.color, -0.6);
    g.fill(path((p) => {
      for (const [x, y, a, l, curl] of [[-0.62, 0.2, -0.5, 0.75, 6.4], [0.1, 0.42, -0.2, 0.7, -6.2], [0.05, -0.12, -0.35, 0.62, 6.2], [-0.25, -0.4, 0.3, 0.4, 5.6]])
        wisp(p, x * r, y * r + Math.sin(ph + x * 9) * r * 0.03, a, l * r * (1 - k0), 2.3 * (1 - k0) * (r / 74), curl, 0.5);
    }));
  }, r > 80 ? 1.5 : 2));
};

const wave: Art = (c, b, o, f) => {
  const h = Math.max(24, b.h), r = b.r, i = f % 4, rim = rimOf(b);
  const open = unit(b.age / 0.08), end = unit(b.life / 0.16);
  c.scale(o.side, (0.3 + open * 0.7) * end);
  stamp(c, cel(`wave-${b.color}-${r}-${h}-${rim}-${i}`, [-r * 4.4, -h * 1.35, r * 2.4, 8], (g) => {
    const w = (n: number) => Math.sin((i / 4) * TAU + n);
    const curls = (k: number) => path((p) => {
      lick(p, -r * 0.55, 6, -Math.PI / 2 - 0.35, h * 1.1 * k, r * 0.95 * k, r * (1.35 + w(0) * 0.14), 0.12);
      lick(p, -r * 1.45, 6, -Math.PI / 2 - 0.35, h * (0.74 + w(1) * 0.08) * k, r * 0.72 * k, r * 0.95, 0.12);
      lick(p, -r * 2.25, 6, -Math.PI / 2 - 0.3, h * (0.46 + w(2) * 0.08) * k, r * 0.6 * k, r * 0.7, 0.12);
      lick(p, r * 0.25, 5, -0.32, r * 1.1 * k, r * 0.4 * k, -r * 0.2);
    });
    paint(g, curls(1), b.color, 2.2, rim);
    g.fillStyle = tone(b.color, 0.45);
    g.fill(curls(0.7));
    g.fillStyle = "#fffdf4";
    g.fill(path((p) => lick(p, -r * 0.28, 2, -Math.PI / 2 - 0.35, h * 0.66, r * 0.26, r * 0.8, 0.1)));
    // Broken floor rides in front of it and dust hangs behind
    for (let k = 0; k < 4; k++) rubble(g, r * (0.9 - k * 0.95), -h * (0.1 + rnd(k + i * 3) * 0.55) - (k ? 0 : 4), 3 + rnd(k) * 3, k * 9 + 2);
    paint(g, path((p) => { for (let k = 0; k < 4; k++) puff(p, -r * (1.6 + k * 0.62), 1 - rnd(k + i) * 5, 7.5 - k * 1.5); }), "#cdb9a8", 1.4);
  }));
};

const wheel: Art = (c, b, o, f, _g, reduce) => {
  const r = b.r, i = f % 6, rim = rimOf(b), spin = b.age * 19 * o.side;
  const open = unit(b.age / 0.1);
  c.scale(open, open);
  c.save();
  c.scale(o.side, 1);
  stamp(c, cel(`wheel-fire-${r}-${rim}-${i}`, [-r * 2.9, -r * 1.75, r * 1.75, r * 1.5], (g) => {
    const ph = (i / 6) * TAU, tongues: Tongue[] = [];
    for (let k = 0; k < 13; k++) {
      const a = (k / 13) * TAU + ph / 13, back = Math.cos(a) < 0 ? 1.25 : 0.82;
      tongues.push([Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, a - 1.05, r * (0.62 + rnd(k + i * 5) * 0.4) * back, r * 0.33, r * 0.16]);
    }
    // Fire dragged off the back as it runs
    for (let k = 0; k < 3; k++) tongues.push([-r * 0.6, r * (0.75 - k * 0.55), Math.PI + 0.12 * k, r * (1.5 + rnd(k + i) * 0.6), r * 0.3, -r * 0.35 * Math.sin(ph + k)]);
    fire(g, tongues, fires.red, 2.2, rim);
    g.fillStyle = "#3d0a10";
    g.fill(path((p) => puff(p, 0, 0, r * 0.62)));
    g.fillStyle = "#a3240f";
    g.rotate(ph / 3);
    g.fill(path((p) => { for (let k = 0; k < 3; k++) { const q = r * (0.58 - k * 0.13); crescent(p, q, q, k * 2, k * 2 + 2.7, r * 0.12, 1.8); } }));
  }));
  c.restore();
  c.rotate(reduce ? spin * 0.4 : Math.round(spin * 4) / 4);
  c.scale(o.side, 1);
  stamp(c, cel(`wheel-blade-${r}`, [-r * 1.3, -r * 1.3, r * 1.3, r * 1.3], (g) => {
    for (const s of [1, -1]) {
      g.save();
      g.scale(s, s);
      g.fillStyle = "#ffe9a0";
      g.fill(path((p) => crescent(p, r * 1.05, r * 1.05, -1.5, -0.08, r * 0.3, 2.2)));
      paint(g, path((p) => poly(p, [[r * 0.24, -3], [r * 0.7, -5.5], [r * 1.14, -9], [r * 1.02, 0], [r * 0.6, 4], [r * 0.24, 3.4]])), "#dfe8f5", 1.6);
      g.fillStyle = "#8492ad";
      g.fill(path((p) => poly(p, [[r * 0.24, 1], [r * 0.6, 1], [r * 1.03, -2.4], [r * 0.6, 4], [r * 0.24, 3.4]])));
      paint(g, path((p) => poly(p, [[r * 0.16, -7], [r * 0.25, -7], [r * 0.25, 7], [r * 0.16, 7]])), "#ffd15b", 1.3);
      g.restore();
    }
    paint(g, path((p) => poly(p, [[-r * 0.17, -3], [r * 0.17, -3], [r * 0.17, 3], [-r * 0.17, 3]])), "#7c2fae", 1.3);
  }));
};

const axe: Art = (c, b, o, _f, _g, reduce) => {
  const r = b.r, rim = rimOf(b);
  const turn = b.age * (reduce ? 9 : 21) * o.side;
  c.rotate(Math.round(turn * 3.2) / 3.2);
  c.scale(o.side, 1);
  stamp(c, cel(`axe-${r}-${rim}`, [-r * 1.5, -r * 1.5, r * 1.5, r * 1.5], (g) => {
    // The path the edge has just cut
    paint(g, path((p) => { crescent(p, r * 1.2, r * 1.2, -3.5, -1.15, r * 0.34, 2.4); crescent(p, r * 1.05, r * 1.05, 0.3, 1.9, r * 0.13, 2); }), "#f1f5ff", 0, rim);
    g.fillStyle = "#9db1d8";
    g.fill(path((p) => crescent(p, r * 0.95, r * 0.95, -3.1, -1.3, r * 0.16, 2.2)));
    paint(g, path((p) => poly(p, [[-3, -r * 0.7], [3, -r * 0.7], [3.6, r * 1.1], [-3.6, r * 1.1]])), "#8b5a35", 1.8, rim);
    g.fillStyle = "#e4c08a";
    for (const y of [0.25, 0.5, 0.75]) g.fillRect(-3.4, r * y, 6.8, 3.4);
    const bit = (s: number) => path((p) => {
      p.moveTo(s * 3, -r * 0.88);
      p.quadraticCurveTo(s * r * 0.45, -r * 0.86, s * r * 0.8, -r * 1.2);
      p.quadraticCurveTo(s * r * 1.12, -r * 0.62, s * r * 0.76, -r * 0.02);
      p.quadraticCurveTo(s * r * 0.45, -r * 0.4, s * 3, -r * 0.42);
      p.closePath();
    });
    for (const s of [1, -1]) {
      paint(g, bit(s), s > 0 ? "#c9d3e6" : "#8593af", 2, rim);
      g.fillStyle = s > 0 ? "#ffffff" : "#c9d3e6";
      g.fill(path((p) => poly(p, [[s * r * 0.8, -r * 1.16], [s * r * 0.95, -r * 0.62], [s * r * 0.76, -r * 0.08], [s * r * 0.8, -r * 0.62]])));
    }
    paint(g, path((p) => poly(p, [[-6, -r * 0.95], [6, -r * 0.95], [7, -r * 0.36], [-7, -r * 0.36]])), "#e2a53c", 1.6);
  }));
};

/** Where a stone will land: a patch of shadow that closes to its true width. */
function fallMark(c: Pen, b: Bolt, reduce: boolean) {
  if (b.floor > 1e8) return;
  const u = b.age < b.delay ? unit(b.age / b.delay) : 1, i = reduce ? 0 : Math.floor(b.age * 12) % 3;
  c.save();
  c.translate(b.x, b.floor);
  c.scale(0.35 + u * 0.65, 0.7 + u * 0.3);
  stamp(c, cel(`mark-${b.r}-${i}`, [-b.r * 2.2, -16, b.r * 2.2, 8], (g) => {
    const r = b.r * 1.35;
    paint(g, path((p) => smooth(p, [[-r, 0], [-r * 0.6, -3.4], [r * 0.1, -4], [r * 0.7, -3], [r, 0], [r * 0.5, 3.4], [-r * 0.5, 3]])), "#12060ed8", 0, foeRim);
    g.fillStyle = "#e6d3bf";
    g.fill(path((p) => { for (const s of [-1, 1]) for (let k = 0; k < 3; k++) lick(p, s * r * (0.95 - k * 0.3), -2, -Math.PI / 2 + s * (0.8 - k * 0.2), 6 + rnd(k + i * 7 + s) * 8, 2, s * 3); }));
  }));
  c.restore();
}
const rock: Art = (c, b, o) => {
  const r = b.r, k = o.seed % 3;
  c.save();
  c.scale(1, 0.3 + unit(b.dy / 900));
  stamp(c, cel(`rock-air-${r}`, [-r * 1.4, -r * 5, r * 1.4, r], (g) => {
    paint(g, path((p) => { for (const [x, l, w] of [[-0.75, 3, 0.16], [-0.25, 4.6, 0.24], [0.3, 3.6, 0.2], [0.78, 2.4, 0.14]]) lick(p, x * r, -r * 0.2, -Math.PI / 2, l * r, w * r, 0, 0.1); }), "#e9dccb", 0, "#5b3d3a80");
  }));
  c.restore();
  c.rotate(Math.round(b.age * 14) / 2 * (o.seed % 2 ? 1 : -1));
  stamp(c, cel(`rock-${r}-${b.color}-${k}`, [-r * 1.4, -r * 1.4, r * 1.4, r * 1.4], (g) => rubble(g, 0, 0, r * 1.05, k * 40, b.color, foeRim)));
};

// ---------------------------------------------------------------- the hero's arts
/** A rubber arm from (x, y) to (x2, y2): skin at the shoulder, wider at the wrist. */
export function stretchArm(c: Pen, x: number, y: number, x2: number, y2: number, w: number, w2: number, sway: number) {
  if (x2 - x < 4) return;
  const mx = (x + x2) / 2, my = (y + y2) / 2 + Math.sin(sway * 30) * Math.min(5, (x2 - x) * 0.02), wide = (w + w2) * 0.4;
  for (const [k, tint] of [[1.8, ink], [0, "#f5b97d"]] as const) {
    c.beginPath();
    c.moveTo(x, y - w - k);
    c.quadraticCurveTo(mx, my - wide - k, x2, y2 - w2 - k);
    c.lineTo(x2, y2 + w2 + k);
    c.quadraticCurveTo(mx, my + wide + k, x, y + w + k);
    c.fillStyle = tint;
    c.fill();
  }
  c.beginPath();
  c.moveTo(x, y + w * 0.3);
  c.quadraticCurveTo(mx, my + w * 0.35, x2, y2 + w2 * 0.3);
  c.lineTo(x2, y2 + w2);
  c.quadraticCurveTo(mx, my + wide, x, y + w);
  c.fillStyle = "#dc9560";
  c.fill();
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** The Gear 5 arm: thin at his fist, swelling like blown rubber, black from the wrist where the Armament creeps up it. */
function giantArm(c: Pen, x: number, y: number, x2: number, y2: number, w2: number, time: number, wobble: number) {
  const long = x2 - x, N = 22;
  if (long < 8) return;
  const spine: V[] = [], half: number[] = [];
  for (let n = 0; n <= N; n++) {
    const t = n / N, loose = Math.sin(t * Math.PI);
    // It hangs under its own weight and carries a wave from the last pump
    const sway = loose * Math.min(20, long * 0.06) + Math.sin(t * 7 - time * 26) * loose * wobble * Math.min(1, long / 170);
    spine.push([x + long * t, lerp(y, y2, t * t * (3 - 2 * t)) + sway]);
    half.push(lerp(5.5, w2, t ** 1.7) * (1 + 0.16 * Math.sin(t * t * Math.PI) - 0.16 * Math.exp(-(((t - 0.9) / 0.09) ** 2))));
  }
  // A strip of the arm between two heights, -1 its upper edge and 1 its lower
  const strip = (from: number, to: number, a: (t: number) => number, b: (t: number) => number) => path((p) => {
    const i0 = Math.round(from * N), i1 = Math.round(to * N), at = (n: number, k: (t: number) => number) => p.lineTo(spine[n][0], spine[n][1] + half[n] * k(n / N));
    for (let n = i0; n <= i1; n++) at(n, a);
    for (let n = i1; n >= i0; n--) at(n, b);
    p.closePath();
  });
  const top = () => -1, bottom = () => 1, skin = strip(0, 1, top, bottom), line = Math.max(1.8, Math.min(3.4, w2 * 0.075));
  paint(c, skin, "#f5b97d", line);
  c.save();
  c.clip(skin);
  c.fillStyle = "#dc9560";
  c.fill(strip(0, 1, (t) => 0.3 + 0.16 * Math.sin(t * 9 + 1), bottom));
  c.fillStyle = "#b87048";
  c.fill(strip(0.1, 1, (t) => 0.74 + 0.08 * Math.sin(t * 13), bottom));
  c.fillStyle = "#ffd9ae";
  c.fill(strip(0.08, 0.66, (t) => -0.72 + 0.1 * Math.sin(t * 8), (t) => -0.72 + 0.3 * Math.sin(unit((t - 0.08) / 0.58) * Math.PI)));
  // Fingers of Armament run back along the arm, no two the same length
  const [wx, wy] = spine[N], reach = Math.min(long * 0.5, w2 * 2.1);
  const creep = path((p) => {
    const teeth = [0.72, 0.3, 1, 0.42, 0.8, 0.26, 0.6];
    p.moveTo(wx + 9, wy - w2 * 2.4);
    teeth.forEach((k, n) => {
      const h = lerp(-1.5, 1.5, n / 6), gap = 0.5 * w2;
      const root = wx - reach * 0.34, tip = wx - reach * (0.4 + k * 0.6);
      p.lineTo(root, wy + (h - 0.22) * w2);
      p.quadraticCurveTo(lerp(root, tip, 0.6), wy + h * w2 - gap * 0.36, tip, wy + h * w2 * 0.86);
      p.quadraticCurveTo(lerp(root, tip, 0.5), wy + h * w2 + gap * 0.3, root, wy + (h + 0.22) * w2);
    });
    p.lineTo(wx + 9, wy + w2 * 2.4);
    p.closePath();
  });
  paint(c, creep, "#141217", line * 0.5, "", "#5b2a2c");
  c.clip(creep);
  c.fillStyle = "#8d8a99";
  c.fill(strip(0.4, 1, (t) => 0.8 + 0.04 * Math.sin(t * 20), () => 0.92));
  c.fillStyle = "#ffffff";
  c.fill(path((p) => smooth(p, [[wx - w2 * 0.5, wy - w2 * 0.42], [wx - w2 * 0.8, wy - w2 * 0.56], [wx - w2 * 1.15, wy - w2 * 0.4], [wx - w2 * 0.8, wy - w2 * 0.36]])));
  c.restore();
}
/** Gear 5: the arm really is that long, and it comes home. */
const fist: Art = (c, b, o, f, g, reduce) => {
  const s = o.side, size = b.h * 2.1, i = f % 4;
  // Three pumps of air to fill it, then it is let go
  const t = b.age - b.delay, fill = b.delay ? unit(b.age / b.delay) : 1;
  const pump = fill < 1 ? 0.16 + (Math.min(2, Math.floor(fill * 3)) + (1 - (1 - ((fill * 3) % 1)) ** 3)) * 0.3 : 1;
  const pop = t < 0 ? pump : 1 + 0.2 * Math.exp(-t * 14) * Math.cos(t * 42);
  const home = unit(1 - b.life / 0.14);
  const hand = (g.x + s * 32 - b.x) * s, reach = b.r * (1 - home) + (hand + 30) * home;
  const k = pop * (1 - home * 0.62);
  c.scale(s, 1);
  // The drawn fist ends at its wrist, so the arm runs on underneath it
  const sx = k * (1 + (1 - pop) * 0.4);
  giantArm(c, hand, g.y - 45 - b.y, reach - size * 0.76 * sx, size * 0.045 * k, size * 0.2 * k, b.age, reduce ? 0 : 7 * Math.exp(-Math.max(0, t) * 5));
  c.translate(reach, 0);
  c.scale(sx, k);
  if (!home && t >= 0) stamp(c, cel(`fist-wind-${b.h}-${i}`, [-size * 1.9, -size * 0.95, size * 0.45, size * 0.95], (p) => {
    const ph = (i / 4) * TAU, lobes: [number, number, number][] = [];
    for (const t of [-1, 1])
      for (let n = 0; n < 9; n++) lobes.push([-size * (0.16 + n * 0.12), t * size * (0.47 + 0.06 * Math.sin(n * 1.7 + ph) - n * 0.02), size * (0.17 - n * 0.013) * (0.8 + rnd(n + t) * 0.4)]);
    cloud(p, lobes);
  }));
  stamp(c, drawnFist("haki", size));
  if (!reduce && !home && t >= 0) stamp(c, cel(`fist-press-${b.h}-${f % 2}`, [-size, -size * 0.8, size * 0.5, size * 0.8], (p) =>
    paint(p, path((q) => q.addPath(path((z) => crescent(z, size * 0.3, size * 0.56, -1.2 + (f % 2) * 0.1, 1.2, size * 0.08)), new DOMMatrix([1, 0, 0, 1, -size * 0.2, 0]))), "#ffffff", 1.4, "", "#6d5bb0")));
};
const gatling: Art = (c, b, o) => {
  c.scale(o.side, 1);
  c.translate(b.r, 0);
  stamp(c, drawnFist("bare", b.r * 2));
};

const HIKEN = 330;
const hiken: Art = (c, b, o, f) => {
  const r = b.r, i = f % 6, travel = Math.abs(b.x - o.x), end = unit(1 - b.life / 0.14);
  c.scale(o.side, 1);
  const swell = 0.55 + 0.45 * unit(b.age / 0.07) + 0.18 * Math.exp(-b.age * 14);
  c.save();
  // The column thins and tears away from the back once it is spent
  c.scale(Math.min(1, (travel + 70) / HIKEN) * (1 - end * 0.35), swell * (1 - end * 0.72));
  stamp(c, cel(`hiken-${r}-${i}`, [-HIKEN - 10, -r * 2.1, r * 1.5, r * 2.1], (p) => {
    const ph = (i / 6) * TAU, tongues: Tongue[] = [[r * 0.9, 0, Math.PI, HIKEN * 0.92, r * 0.98, Math.sin(ph) * 10]];
    // Uneven tongues peel off and slide back, a full gap per loop
    for (let k = 0; k < 6; k++)
      for (const s of [-1, 1]) {
        const q = rnd(k * 5 + s * 2), fade = 1 - k / 8;
        tongues.push([r * 0.45 - (k + i / 6 + (s > 0 ? 0.45 : 0)) * 44, s * r * 0.5 * fade, Math.PI + s * (0.3 + q * 0.3), 46 + q * 78, (9 + q * 11) * fade, -s * (14 + q * 34 + 8 * Math.sin(ph + k))]);
      }
    fire(p, tongues, fires.red, 2.4, ownRim);
    p.fillStyle = "#fff3b0";
    p.fill(path((q) => { for (let k = 0; k < 4; k++) lick(q, r * 0.3 - k * 46 - i * 7, (rnd(k + 2) - 0.5) * r, Math.PI, 66, 5, k % 2 ? 9 : -9); }));
  }, 1.6));
  c.restore();
  if (end >= 0.75) return;
  const k = swell * (1 - end * 0.5);
  c.translate(r * 1.12, 0);
  c.scale(k, k);
  stamp(c, drawnFist("bare", r * 1.7, "#ff7a10a8"));
  stamp(c, cel(`hiken-cap-${r}-${i}`, [-r * 2.1, -r * 1.5, r * 0.5, r * 1.5], (p) => {
    const ph = (i / 6) * TAU, tongues: Tongue[] = [];
    for (const s of [-1, 1]) for (let n = 0; n < 3; n++) tongues.push([-r * (0.12 + n * 0.3), s * r * (0.72 + n * 0.1), Math.PI + s * 0.35, r * (0.9 + 0.25 * Math.sin(ph + n * 2)), r * 0.2, -s * r * 0.24]);
    fire(p, tongues, fires.red, 1.6);
    p.fillStyle = "#fff6c4";
    p.fill(path((q) => crescent(q, r * 0.22, r * 0.86, -1.15, 1.15, r * 0.12)));
  }));
};

const firefly: Art = (c, b, o, f, _g, reduce) => {
  const r = b.r, i = (f + o.seed) % 6;
  const beat = reduce ? 1 : 0.86 + 0.18 * Math.sin(b.age * 26 + o.seed), open = unit(b.age / 0.08);
  pool(c, 0, 0, r * 2.5 * beat, r * 2.5 * beat, "#b8ff4a66");
  c.rotate(Math.atan2(b.dy, b.dx) * 0.35);
  c.scale(open, open);
  stamp(c, cel(`firefly-${r}-${i}`, [-r * 2.6, -r * 1.9, r * 2.6, r * 1.6], (g) => {
    const s = Math.sin((i / 6) * TAU), up = -Math.PI / 2;
    // Two beating wings of flame and an ember for a body
    fire(g, [[0, r * 0.1, up - 0.85, r * (1.5 + 0.35 * s), r * 0.26, -r * 0.6], [0, r * 0.1, up + 0.85, r * (1.5 - 0.35 * s), r * 0.26, r * 0.6],
      [0, r * 0.95, up, r * 2.5, r * 0.92, s * r * 0.5]], fires.bug, 1.8, ownRim);
    g.fillStyle = "#ffffff";
    g.fill(path((p) => star(p, r * 0.7, r * 0.7, 4, 0.2, 3)));
  }));
};

const pillar: Art = (c, b, o, f) => {
  const r = b.r, h = b.h * 2, i = (f + o.seed) % 6, age = b.age - b.delay, up = -Math.PI / 2;
  c.translate(0, b.h - 10);
  if (age < 0) {
    // The floor splits a moment before
    const u = unit(b.age / b.delay);
    c.scale(0.3 + u * 0.7, u);
    stamp(c, cel(`pillar-seed-${r}`, [-r * 1.4, -20, r * 1.4, 7], (g) => fire(g, [[0, 3, -0.12, r * 1.2, 4, 0], [0, 3, Math.PI + 0.12, r * 1.2, 4, 0], [0, 3, up, 17, 6, 3]], fires.red, 1.4)));
    return;
  }
  const rise = 1 - (1 - unit(age / 0.09)) ** 2, end = unit(1 - b.life / 0.2);
  c.scale((1.5 - 0.5 * unit(age / 0.12)) * (1 - end * 0.85), rise * (1 + end * 0.16));
  stamp(c, cel(`pillar-${r}-${h}-${o.seed % 3}-${i}`, [-r * 2.1, -h * 1.2, r * 2.1, 9], (g) => {
    const tongues: Tongue[] = [[0, 4, up, h * 1.12, r * 0.98, Math.sin((i / 6) * TAU) * 12]];
    for (let k = 0; k < 4; k++)
      for (const s of [-1, 1]) {
        const q = rnd(k * 7 + s * 3 + (o.seed % 3) * 11);
        tongues.push([s * r * 0.35, 4 - ((k + i / 6 + (s > 0 ? 0.5 : 0)) / 4.6) * h * 0.8, up + s * (0.3 + q * 0.35), 38 + q * 52, 8 + q * 9, -s * (8 + q * 26)]);
      }
    tongues.push([-r * 0.6, 4, Math.PI + 0.25, r * 1.1, 8, 5], [r * 0.6, 4, -0.25, r * 1.1, 8, -5]);
    fire(g, tongues, fires.red, 2.2, ownRim);
    // Bands that climb it, so it reads as rising rather than standing
    g.fillStyle = "#ffd75e";
    g.fill(path((p) => { for (let k = 0; k < 4; k++) lick(p, r * 0.5 * (k % 2 ? 1 : -1), -((k + i / 6) / 4) * h * 0.86, up + (k % 2 ? -0.7 : 0.7), r * 1.3, 4.5, 0); }));
  }));
};

const blade: Art = (c, b, _o, f) => {
  const h = Math.max(b.r, b.h) * 1.08, i = f % 3;
  c.rotate(Math.atan2(b.dy, b.dx));
  const open = unit(b.age / 0.06), end = unit(b.life / 0.12);
  c.scale((0.5 + open * 0.5) * (0.35 + end * 0.65), (0.6 + open * 0.4) * (1.15 - end * 0.15));
  stamp(c, cel(`crescent-${b.color}-${h}-${i}`, [-h * 1.9, -h * 1.25, h * 0.8, h * 1.25], (g) => {
    g.translate(-h * 0.2, 0);
    // Slivers of cut air peel off behind the edge
    paint(g, path((p) => {
      for (const [x, y, l] of [[-0.45, -0.8, 1], [-0.1, -0.35, 1.3], [-0.15, 0.3, 1.1], [-0.5, 0.78, 0.9]]) lick(p, x * h, y * h + (i - 1) * 2, Math.PI, l * h * (0.8 + rnd(i + y) * 0.4), h * 0.045);
      crescent(p, h * 0.42, h * 0.8, -1.3, 1.3, h * 0.1);
    }), b.color, 0, tone(b.color, -0.55));
    paint(g, path((p) => crescent(p, h * 0.72, h * 1.08, -1.42, 1.42, h * 0.36)), b.color, 2, ownRim);
    g.fillStyle = "#ffffff";
    g.fill(path((p) => crescent(p, h * 0.72, h * 1.04, -1.3, 1.3, h * 0.2)));
  }));
};

const beam: Art = (c, b, o, _f, g) => {
  const s = o.side;
  c.scale(s, 1);
  if (b.age < b.delay) {
    // First only a line of light and the point it has already reached
    const u = unit(b.age / b.delay);
    c.fillStyle = "#fffbe0";
    c.beginPath();
    c.moveTo((g.x - b.x) * s + 20, -1);
    c.lineTo(0, -5 * u);
    c.lineTo(16 * u, 0);
    c.lineTo(0, 5 * u);
    c.fill();
    c.scale(0.2 + u * 0.4, 0.2 + u * 0.4);
    stamp(c, cel("beam-glint", [-60, -60, 60, 60], (p) => {
      paint(p, path((q) => star(q, 56, 56, 4, 0.09, 5)), "#ffd95a", 0);
      p.fillStyle = "#fff";
      p.fill(path((q) => star(q, 38, 38, 4, 0.1, 5)));
    }));
    return;
  }
  stamp(c, blast(b.r * 1.12, b.h * 1.12, Math.min(7, Math.floor(unit((b.age - b.delay) / (b.span - b.delay)) * 8))));
};
/** A burst of light that opens at full size, hollows out and splinters. Frame 0 to 7. */
function blast(rx: number, ry: number, i: number) {
  return cel(`blast-${rx}-${i}`, [-rx * 2, -ry * 1.5, rx * 2, ry * 1.5], (g) => {
    const u = i / 7;
    const lance = (p: Path2D, len: number, w: number) => { lick(p, 0, 0, 0, len, w, 0, 0.05); lick(p, 0, 0, Math.PI, len, w, 0, 0.05); };
    if (i < 3) {
      const k = [0.8, 1.12, 1.05][i];
      paint(g, path((p) => { star(p, rx * k, ry * k, 11, 0.56, 4 + i); lance(p, rx * 1.9 * k, 9); }), "#ffb928", 2.4, ownRim, "#7a3c08");
      g.fillStyle = "#ffef9e";
      g.fill(path((p) => star(p, rx * 0.82 * k, ry * 0.82 * k, 11, 0.6, 4 + i)));
      g.fillStyle = "#ffffff";
      g.fill(path((p) => { star(p, rx * (0.6 - i * 0.16), ry * (0.6 - i * 0.16), 9, 0.55, 9 + i); lance(p, rx * 1.6, 3); }));
      return;
    }
    paint(g, path((p) => {
      for (let k = 0; k < 13; k++) {
        const a = (k / 13) * TAU + rnd(k) * 0.45, q = rnd(k + 3), d = 0.3 + q * 0.35 + u * 0.5;
        lick(p, Math.cos(a) * rx * d, Math.sin(a) * ry * d, a, rx * (1 - u * 0.75) * (0.35 + q * 0.9) * (1 + Math.abs(Math.cos(a)) * 0.6), (5 + q * 8) * (1.1 - u), 0, 0.35);
      }
    }), i < 5 ? "#ffe47c" : "#ffc23a", 1.8, "", "#7a3c08");
  }, 1.6);
}

const magatama: Art = (c, b, o, f) => {
  const r = b.r, age = b.age - b.delay;
  c.rotate(Math.atan2(b.dy, b.dx));
  c.save();
  c.scale(unit(age / 0.1), 1);
  stamp(c, cel(`magatama-tail-${r}`, [-r * 6, -r, r, r], (g) => {
    paint(g, path((p) => lick(p, 0, 0, Math.PI, r * 5.6, r * 0.62, 0, 0.1)), "#ffcf3e", 0, "#fff3b8");
    g.fillStyle = "#ffffff";
    g.fill(path((p) => lick(p, 0, 0, Math.PI, r * 3.4, r * 0.26, 0, 0.1)));
  }));
  c.restore();
  c.rotate((f + o.seed) * 1.1);
  const k = 1.5 - 0.5 * unit(age / 0.08);
  c.scale(k, k);
  stamp(c, cel(`magatama-${r}`, [-r * 1.8, -r * 1.8, r * 1.8, r * 1.8], (g) => {
    paint(g, path((p) => { puff(p, 0, -r * 0.35, r * 0.78); lick(p, r * 0.2, -r * 0.3, Math.PI / 2 + 0.05, r * 1.75, r * 0.62, r * 0.95, 0.05); }), "#ffe46a", 1.8, "#fff", "#8a5208");
    g.fillStyle = "#fffdf0";
    g.fill(path((p) => crescent(p, r * 0.62, r * 0.8, -2.8, -0.6, r * 0.3)));
    g.fillStyle = "#8a5208";
    g.fill(path((p) => puff(p, 0, -r * 0.38, r * 0.22)));
  }));
};

const bird: Art = (c, b, o, _f, _g, reduce) => {
  const r = b.r, i = reduce ? 1 : [0, 1, 2, 3, 2, 1][Math.floor(b.age * 15) % 6];
  const open = 0.35 + 0.65 * unit(b.age / 0.12), end = unit(b.life / 0.12);
  c.scale(o.side * open, open * (0.4 + 0.6 * end));
  if (!reduce) c.translate(0, Math.sin(b.age * 15) * 3);
  stamp(c, cel(`bird-${r}-${i}`, [-r * 2.7, -r * 2.3, r * 1.6, r * 2], (g) => pheasant(g, r, i / 3), 1.6));
};
/** Aokiji's Pheasant Beak: a hunting bird made of slabs of ice. `flap` 0 is wings up. */
function pheasant(g: Pen, r: number, flap: number) {
  const wing = (x: number, y: number, far: boolean) => {
    const up = -1.95 - (far ? 0.25 : 0) + flap * (far ? -2 : -2.5);
    for (let k = 5; k >= 0; k--) crystal(g, x - k * 3.4, y, up - k * (0.24 - flap * 0.02), r * (1.95 - k * 0.17), r * 0.16, 1.5, k ? "" : ownRim);
  };
  wing(r * 0.12, -r * 0.16, true);
  for (let k = 0; k < 5; k++) crystal(g, -r * 0.45, r * 0.05, Math.PI + (k - 2) * 0.17 + flap * 0.12, r * (2 - Math.abs(k - 2) * 0.32), r * 0.1, 1.5);
  // Breast and neck
  paint(g, path((p) => poly(p, [[-r * 0.8, r * 0.02], [-r * 0.3, -r * 0.34], [r * 0.3, -r * 0.42], [r * 0.62, -r * 0.62], [r * 0.95, -r * 0.42], [r * 0.7, -r * 0.05], [r * 0.4, r * 0.36], [-r * 0.2, r * 0.42]])), "#8fe0ff", 2, ownRim, "#0d2f5c");
  g.fillStyle = "#4d9fe0";
  g.fill(path((p) => poly(p, [[-r * 0.8, r * 0.04], [r * 0.1, r * 0.06], [r * 0.66, -r * 0.08], [r * 0.4, r * 0.34], [-r * 0.2, r * 0.4]])));
  g.fillStyle = "#eefdff";
  g.fill(path((p) => poly(p, [[-r * 0.28, -r * 0.3], [r * 0.3, -r * 0.38], [r * 0.6, -r * 0.56], [r * 0.4, -r * 0.18], [-r * 0.1, -r * 0.1]])));
  // Open beak, crest and a hard little eye
  paint(g, path((p) => { poly(p, [[r * 0.84, -r * 0.6], [r * 1.34, -r * 0.42], [r * 0.9, -r * 0.36]]); poly(p, [[r * 0.84, -r * 0.34], [r * 1.18, -r * 0.18], [r * 0.76, -r * 0.16]]); }), "#e9fcff", 1.8, ownRim, "#0d2f5c");
  for (let k = 0; k < 3; k++) crystal(g, r * 0.6, -r * 0.52, -2.35 - k * 0.32, r * (0.62 - k * 0.1), r * 0.07, 1.4);
  g.fillStyle = "#0b2145";
  g.fill(path((p) => poly(p, [[r * 0.68, -r * 0.5], [r * 0.86, -r * 0.42], [r * 0.7, -r * 0.38]])));
  wing(r * 0.06, -r * 0.1, false);
}

const partisan: Art = (c, b) => {
  const r = b.r, open = unit(b.age / 0.08);
  c.rotate(Math.atan2(b.dy, b.dx));
  c.scale(0.3 + open * 0.7, 1.5 - open * 0.5);
  stamp(c, cel(`partisan-${r}`, [-r * 5.6, -r * 1.3, r * 1.8, r * 1.3], (g) => {
    g.fillStyle = "#d8f6ffb0";
    g.fill(path((p) => { lick(p, -r, -r * 0.6, Math.PI, r * 3.4, 2); lick(p, -r * 0.6, r * 0.7, Math.PI, r * 4.2, 2); }));
    crystal(g, -r * 4.2, 0, 0, r * 4.6, r * 0.2, 1.8, ownRim);
    for (const s of [-1, 1]) crystal(g, -r * 0.5, s * r * 0.1, s * 0.62, r * 1.25, r * 0.22, 1.7, ownRim);
    crystal(g, -r * 0.7, 0, 0, r * 2.3, r * 0.34, 1.8, ownRim);
    for (const s of [-1, 1]) crystal(g, -r * 0.72, 0, s * 1.9, r * 0.7, r * 0.15, 1.4);
  }));
};

/** Smoky arms falling into a hole. */
export function swirl(g: Pen, r: number, flat: number, ph: number) {
  const arms = (k: number) => path((p) => {
    for (let n = 0; n < 5; n++) {
      const a = (n / 5) * TAU + ph, one: V[] = [], two: V[] = [];
      for (let j = 0; j <= 14; j++) {
        const s = j / 14, d = r * (0.18 + 1.05 * s), q = a + s * 2.3, w = r * 0.17 * k * Math.sin(Math.min(1, (1 - s) * 1.25 + 0.02) * Math.PI * 0.5);
        one.push([Math.cos(q) * (d + w), Math.sin(q) * (d + w) * flat]);
        two.push([Math.cos(q) * Math.max(0, d - w), Math.sin(q) * Math.max(0, d - w) * flat]);
      }
      poly(p, [...one, ...two.reverse()]);
    }
  });
  const hole = (k: number) => path((p) => smooth(p, Array.from({ length: 9 }, (_, n) => {
    const a = (n / 9) * TAU + ph, d = r * k * (1 + 0.12 * (n % 2));
    return [Math.cos(a) * d, Math.sin(a) * d * flat] as V;
  })));
  const all = arms(1);
  all.addPath(hole(0.5));
  paint(g, all, "#1b0b2e", 2.2, "", "#c07cff");
  g.fillStyle = "#6a35a8";
  g.fill(arms(0.42));
  g.fillStyle = "#04010a";
  g.fill(hole(0.36));
}
/** Kurouzu: a palm-sized drain that pulls the light in with it. */
const kurouzu: Art = (c, b, o, f, g) => {
  const r = b.r, i = f % 6, u = 1 - b.life / b.span;
  const k = (0.55 + 0.6 * unit(u * 4)) * (1 - unit((u - 0.6) / 0.4) * 0.75);
  // Under a down-strike it opens beneath him and pulls upward
  if (o.y > g.y + 10) c.rotate(Math.PI / 2);
  else c.scale(o.side, 1);
  c.scale(k, k);
  stamp(c, cel(`kurouzu-${r}-${i}`, [-r * 1.5, -r * 1.5, r * 3.1, r * 1.5], (p0) => {
    p0.fillStyle = "#b98af0";
    p0.fill(path((p) => { for (let n = 0; n < 6; n++) { const a = (n - 2.5) * 0.24; lick(p, Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, a, r * (2 - ((i + n * 2) % 6) * 0.22), 3.4, 0, 0.12); } }));
    swirl(p0, r, 1, -(i / 6) * (TAU / 5));
  }));
};
/** Black Hole: darkness poured over the floor, with fingers. */
/** Every shot it has swallowed makes it a little larger, and so does what comes back out. */
const fed = (power: number) => 1 + Math.max(0, power - 2.9) * 0.09;
const blackHole: Art = (c, b, o, f, g, reduce) => {
  const r = b.r, i = reduce ? 0 : (f + o.seed) % 6, u = 1 - b.life / b.span;
  const open = 1 - (1 - unit(u / 0.2)) ** 3, shut = unit((u - 0.86) / 0.14);
  const more = b.friendly ? fed(g.bolts.find((d) => d.kind === "debris" && d.friendly)?.power ?? 0) : 1;
  c.translate(0, 4);
  c.scale(more, more);
  c.scale(open * (1 - shut * 0.8), (0.4 + 0.6 * open) * (1 + shut * 0.3));
  stamp(c, cel(`hole-${r}-${i}`, [-r * 1.12, -b.h * 1.15, r * 1.12, r * 0.34], (g) => {
    const ph = (i / 6) * TAU, tongues: Tongue[] = [];
    for (let k = 0; k < 13; k++) {
      const s = (k / 12) * 2 - 1, up = Math.sqrt(1 - s * s * 0.86), turn = s ? -Math.sign(s) : 1;
      tongues.push([s * r * 0.92, 4, -Math.PI / 2 - turn * 0.2, b.h * (0.6 + rnd(k) * 0.75) * up * (1 + 0.14 * Math.sin(ph + k * 2)), 10 + rnd(k + 5) * 6, turn * (3.2 + rnd(k + 8) * 1.8 + 0.5 * Math.sin(ph + k))]);
    }
    murk(g, tongues, 1.8);
    swirl(g, r * 0.84, 0.26, -(i / 6) * (TAU / 5));
    // Light and grit going in
    g.fillStyle = "#e6c8ff";
    g.fill(path((p) => { for (let k = 0; k < 7; k++) { const a = k * 0.9 + 0.3, d = r * (1 - ((i + k * 2) % 6) / 8); lick(p, Math.cos(a) * d, Math.sin(a) * d * 0.26, Math.atan2(Math.sin(a) * 0.26, Math.cos(a)), 17, 1.7, 0, 0.1); } }));
  }, 1.5));
};
// The shadows stretch back along the flight path while the stone turns independently.
const darkness: Art = (c, b, o, f) => {
  const r = b.r, stone = b.kind === "wreckage", i = (f + o.seed) % 6;
  c.rotate(Math.atan2(b.dy, b.dx));
  const trail = unit(b.age / 0.14);
  murk(c, [-1, 0, 1].map(n => [
    0, n * r * 0.45, Math.PI - n * 0.16,
    r * (1 + trail * (2.7 - Math.abs(n) + 0.3 * Math.sin(i + n))), r * 0.57, n * 3 + Math.sin(i),
  ]), 1.4);
  if (stone) {
    c.rotate(o.seed + o.side * b.age * 8);
    rubble(c, 0, 0, r, o.seed, "#958097", rimOf(b));
  } else swirl(c, r, 1, -i * TAU / 30);
};

const vortex: Art = (c, b, o, f, g, reduce) => (b.r < 100 ? kurouzu : blackHole)(c, b, o, f, g, reduce);

/** Liberation: everything swallowed comes back up. */
const debris: Art = (c, b, _o, f) => {
  const age = b.age - b.delay;
  c.translate(0, b.h * 0.52);
  if (age >= 0) return erupt(c, b, Math.floor(age * 30));
  if (age < -0.16) return;
  const k = unit((age + 0.16) / 0.16), i = f % 2;
  c.scale(1.3 - k * 0.5, k);
  stamp(c, cel(`debris-swell-${b.r}-${i}`, [-b.r * 0.7, -40, b.r * 0.7, 9], (g) =>
    murk(g, [-2, -1, 0, 1, 2].map((n) => [n * b.r * 0.2, 4, -Math.PI / 2 + n * 0.16, 36 - Math.abs(n) * 7 + i * 4, 15, n || 1] as const), 1.8)));
};
function erupt(c: Pen, b: Bolt, i: number) {
  if (i > 13) return;
  const r = b.r, h = b.h * 2;
  c.scale(fed(b.power), fed(b.power));
  stamp(c, cel(`debris-${r}-${i}`, [-r * 1.35, -h * 1.25, r * 1.35, 14], (g) => {
    const t = (i + 1) / 14, up = 1 - (1 - Math.min(1, t * 2.6)) ** 2, thin = 1 - unit((t - 0.45) / 0.55);
    if (thin > 0) {
      const tongues: Tongue[] = [];
      for (let k = 0; k < 9; k++) {
        const s = k / 4 - 1;
        tongues.push([s * r * 0.42, 12, -Math.PI / 2 + s * 0.45, h * (1.15 - Math.abs(s) * 0.4) * up * (0.72 + rnd(k) * 0.45), r * (0.085 + rnd(k + 3) * 0.07) * thin, (s < 0 ? -1 : 1) * (1.6 + rnd(k + 6) * 2.4)]);
      }
      // Cut off level with the stone it bursts from
      g.save();
      g.beginPath();
      g.rect(-r * 2, -h * 2, r * 4, h * 2 + 3);
      g.clip();
      murk(g, tongues, 2.2, thin > 0.5 ? ownRim : "");
      g.restore();
    }
    for (let k = 0; k < 15; k++) {
      const s = (k / 14) * 2 - 1 + (rnd(k) - 0.5) * 0.2, v = 1.1 + rnd(k * 3 + 7) * 1.5;
      const y = -h * (v * t * 1.5 - 2.6 * t * t);
      if (y < 6) rubble(g, s * r * (0.3 + t * 0.85), y, 6 + rnd(k + 3) * 9, k * 13 + (i >> 2), k % 3 ? "#8d7b92" : "#c9b3a0");
    }
  }, 1.5));
}

const arts: Record<Bolt["kind"], Art> = {
  shot, shade: darkness, wreckage: darkness, blob, pool: spill, chloro, gas, wave, wheel, axe, rock,
  fist, gatling, hiken, firefly, pillar, crescent: blade, beam, magatama, bird, partisan, vortex, debris,
};
/** These show themselves before they bite. */
const early = new Set<Bolt["kind"]>(["pillar", "beam", "debris", "fist"]);

/** Draws one technique or projectile at its place in the world. */
export function drawShot(c: Pen, g: Run, b: Bolt, _t: number, reduce: boolean) {
  const o = origin(g, b);
  if (b.kind === "rock") fallMark(c, b, reduce);
  if (b.age < b.delay && !early.has(b.kind)) return;
  if (b.x < g.camX - 500 || b.x > g.camX + 1700) return;
  c.save();
  // Out of the mouth or the hand, and onto its own path within a few frames
  const near = o.from ? Math.max(0, 1 - b.age / (b.owner?.kind === "teach" ? 0.07 : 0.32)) ** 1.5 : 0;
  const mouth = near ? jointOf(b.owner, b.part!) : undefined;
  c.translate(b.x + (mouth ? mouth[0] - b.x : 0) * near, b.y + (mouth ? mouth[1] - b.y : 0) * near);
  if (near) c.scale(1 - near * 0.62, 1 - near * 0.62);
  // Swallowed shots dwindle on their way down the hole
  if (b.eaten) c.scale(0.25 + 1.5 * unit(b.life), 0.25 + 1.5 * unit(b.life));
  arts[b.kind](c, b, o, Math.floor(b.age * (reduce ? 8 : RATE)), g, reduce);
  c.restore();
}

// ---------------------------------------------------------------- how each of them ends
type Ghost = { b: Bolt; x: number; y: number; at: number };
const ghosts = new WeakMap<Run, { live: Bolt[]; dead: Ghost[]; time: number }>();
const LAST = 8, SPEED = 45;
/** A bolt leaves the list the tick it lands, so its last drawings are played from here. */
export function drawEndings(c: Pen, g: Run) {
  let m = ghosts.get(g);
  if (!m) ghosts.set(g, (m = { live: [], dead: [], time: g.time }));
  if (g.time !== m.time) {
    const now = new Set(g.bolts);
    for (const b of m.live) if (!now.has(b) && b.age >= b.delay && !b.eaten) m.dead.push({ b, x: b.x, y: b.y, at: g.time });
    m.live = [...g.bolts];
    m.dead = m.dead.filter((d) => g.time - d.at < LAST / SPEED && g.time >= d.at);
    m.time = g.time;
  }
  for (const d of m.dead) {
    c.save();
    c.translate(d.x, d.y);
    ending(c, d.b, Math.min(LAST - 1, Math.floor((g.time - d.at) * SPEED)));
    c.restore();
  }
}
type Break = "splash" | "ice" | "fire" | "bug" | "light" | "rubble" | "bubble" | "wind" | "cloud";
const breaks: Partial<Record<Bolt["kind"], Break>> = {
  shade: "wind", wreckage: "rubble", shot: "light", blob: "splash", chloro: "bubble", wave: "wind", wheel: "fire", rock: "rubble", gatling: "cloud",
  hiken: "fire", firefly: "bug", crescent: "wind", magatama: "light", bird: "ice", partisan: "ice",
};
function ending(c: Pen, b: Bolt, i: number) {
  if (b.kind === "debris") {
    c.translate(0, b.h * 0.52);
    erupt(c, b, 8 + Math.floor(i * 0.8));
    return;
  }
  const how = breaks[b.kind];
  if (!how) return;
  if (b.kind === "rock") c.translate(0, b.floor < 1e8 ? b.floor - b.y : 0);
  const r = b.kind === "firefly" ? 34 : Math.max(16, Math.min(54, b.r * 1.5));
  if (how !== "rubble" && how !== "splash") c.rotate(Math.atan2(b.dy, b.dx));
  stamp(c, shatter(how, b.color, r, i));
}
type Shatter = (g: Pen, r: number, u: number, color: string, i: number) => void;
const ray = (k: number, n: number, r: number) => (k / n) * TAU + rnd(k + r) * 0.5;
const ease = (u: number) => 1 - (1 - u) ** 3;
const burn = (pal: readonly string[]): Shatter => (g, r, u) => {
  const tongues: Tongue[] = [];
  for (let k = 0; k < 9; k++) {
    const a = ray(k, 9, r), d = r * ease(u) * 1.15;
    tongues.push([Math.cos(a) * d, Math.sin(a) * d - u * r * 0.3, a, r * (1.05 - u * 0.75), r * 0.34 * (1 - u) + 0.4, (k % 2 ? 1 : -1) * r * 0.25]);
  }
  fire(g, tongues, pal, 1.8 * (1 - u) + 0.4);
};
const shatters: Record<Break, Shatter> = {
  fire: burn(fires.red),
  bug: burn(fires.bug),
  ice(g, r, u) {
    for (let k = 0; k < 9; k++) {
      const a = ray(k, 9, r), d = r * 1.7 * ease(u) * (0.5 + rnd(k) * 0.6);
      crystal(g, Math.cos(a) * d, Math.sin(a) * d + r * u * u * 0.7, a + u * 3 * (k % 2 ? 1 : -1), r * 0.8 * (1 - u) + 2, r * 0.17 * (1 - u) + 0.6, 1.4);
    }
  },
  rubble(g, r, u, color, i) {
    paint(g, path((p) => { for (let k = 0; k < 8; k++) { const s = (k / 7) * 2 - 1; puff(p, s * r * (0.7 + ease(u) * 1.1), -r * 0.2 - rnd(k) * r * 0.5 * ease(u), r * 0.4 * (1 - u) * (1.2 - Math.abs(s) * 0.4)); } }), "#d8c6b2", 1.6, "", "#4a372f");
    for (let k = 0; k < 7; k++) {
      const s = (k / 6) * 2 - 1, y = -r * (2.6 + rnd(k)) * u + r * 3 * u * u;
      if (y < 0) rubble(g, s * r * 1.9 * u, y, r * 0.26 * (0.7 + rnd(k + 2) * 0.6), k * 11 + i, color);
    }
  },
  splash(g, r, u, color) {
    paint(g, path((p) => {
      for (let k = 0; k < 7; k++) {
        const s = (k / 6) * 2 - 1, a = -Math.PI / 2 + s * 1.15, d = r * 0.9 * ease(u);
        lick(p, Math.cos(a) * d * 0.5, Math.sin(a) * d * 0.5 + r * 0.3, a, r * (1.3 - u * 0.6), r * 0.22 * (1 - u) + 0.5, s * r * 0.5 * u);
        puff(p, Math.cos(a) * d * 1.9, Math.sin(a) * d * 1.7 + r * 1.5 * u * u, r * 0.13 * (1 - u));
      }
    }), color, 1.8, "", "#1d0730");
  },
  bubble(g, r, u) {
    // The skin tears into petals
    paint(g, path((p) => {
      for (let k = 0; k < 6; k++) {
        const a = ray(k, 6, r), d = r * (0.75 + ease(u) * 0.7);
        crescent(p, d, d, a, a + 0.75 * (1 - u) + 0.1, r * 0.22 * (1 - u));
        lick(p, Math.cos(a) * r * (0.9 + ease(u)), Math.sin(a) * r * (0.9 + ease(u)), a, r * 0.6 * (1 - u), r * 0.08);
      }
    }), "#d6f3ff", 1.6, "", "#0a2450");
  },
  cloud(g, r, u) {
    cloud(g, Array.from({ length: 8 }, (_, k) => { const a = ray(k, 8, r); return [Math.cos(a) * r * (0.4 + ease(u) * 1.1), Math.sin(a) * r * (0.4 + ease(u) * 0.9), r * 0.42 * (1 - u)] as const; }), 1.8);
  },
  wind(g, r, u, color) {
    paint(g, path((p) => { for (let k = 0; k < 6; k++) lick(p, r * (0.2 + ease(u)) * (0.6 + rnd(k) * 0.4), (k / 5 - 0.5) * r * 2.2, (k / 5 - 0.5) * 0.8, r * 1.1 * (1 - u), r * 0.1 * (1 - u) + 0.3); }), "#ffffff", 0, tone(color, -0.2));
  },
  light(g, r, u, color, i) {
    paint(g, path((p) => { for (let k = 0; k < 8; k++) { const a = ray(k, 8, r), d = r * ease(u) * 0.9; lick(p, Math.cos(a) * d, Math.sin(a) * d, a, r * (k % 2 ? 0.6 : 1.15) * (1 - u), r * 0.16 * (1 - u) + 0.4, 0, 0.35); } }), tone(color, 0.35), 1.4, "", tone(color, -0.75));
    if (i > 1) return;
    g.fillStyle = "#fffdf0";
    g.fill(path((p) => star(p, r * 0.7, r * 0.7, 6, 0.4, 2)));
  },
};
function shatter(how: Break, color: string, r: number, i: number) {
  return cel(`end-${how}-${color}-${r}-${i}`, [-r * 2.4, -r * 2.4, r * 2.4, r * 2.4], (g) => shatters[how](g, r, (i + 1) / LAST, color, i));
}
