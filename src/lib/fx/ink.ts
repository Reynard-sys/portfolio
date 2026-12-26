import { clamp } from "./timing";

/** Brushwork for the 2D layer: lightning, rubber arms and the painted hands on their ends. */

export const INK = "#1b1136";

export interface Bolt {
  points: number[];
  width: number;
}

let state = 1;
/** Repeatable per seed, so a held drawing can be redrawn identically. */
export function seedInk(seed: number) {
  state = (Math.imul(seed | 0, 48271) & 0x7fffffff) || 1;
}
export function random() {
  state = Math.imul(state, 48271) & 0x7fffffff;
  return state / 0x7fffffff;
}

function crack(x0: number, y0: number, x1: number, y1: number, sway: number, depth: number, out: number[]) {
  if (depth === 0) {
    out.push(x1, y1);
    return;
  }
  const k = 0.35 + random() * 0.3;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const push = (random() - 0.5) * sway;
  const mx = x0 + dx * k - dy * push;
  const my = y0 + dy * k + dx * push;
  crack(x0, y0, mx, my, sway * 0.78, depth - 1, out);
  crack(mx, my, x1, y1, sway * 0.78, depth - 1, out);
}

/** A forked bolt from one point to another. */
export function forkBolt(x0: number, y0: number, x1: number, y1: number, width: number, forks = 3): Bolt[] {
  const points = [x0, y0];
  crack(x0, y0, x1, y1, 0.62, 4, points);
  const bolts: Bolt[] = [{ points, width }];
  const length = Math.hypot(x1 - x0, y1 - y0);
  const aim = Math.atan2(y1 - y0, x1 - x0);
  for (let i = 0; i < forks; i++) {
    const at = 2 * (2 + Math.floor(random() * 11));
    const angle = aim + (random() > 0.5 ? 1 : -1) * (0.35 + random() * 0.6);
    const reach = length * (0.14 + random() * 0.24);
    const branch = [points[at], points[at + 1]];
    crack(points[at], points[at + 1], points[at] + Math.cos(angle) * reach, points[at + 1] + Math.sin(angle) * reach, 0.6, 3, branch);
    bolts.push({ points: branch, width: width * (0.32 + random() * 0.2) });
  }
  return bolts;
}

function ribbon(c: CanvasRenderingContext2D, bolt: Bolt, grow: number, from: number, to: number) {
  const { points, width } = bolt;
  const n = points.length / 2;
  const a = Math.floor(from * (n - 1));
  const b = Math.ceil(to * (n - 1));
  if (b <= a) return;
  for (const side of [1, -1]) {
    for (let j = 0; j <= b - a; j++) {
      const i = side === 1 ? a + j : b - j;
      const p = Math.max(a, i - 1) * 2;
      const q = Math.min(b, i + 1) * 2;
      const tx = points[q] - points[p];
      const ty = points[q + 1] - points[p + 1];
      const l = Math.hypot(tx, ty) || 1;
      const k = (i - a) / (b - a);
      const half = i === a || i === b ? 0.4 : width * 0.5 * Math.sin(Math.PI * (0.12 + 0.88 * k) ** 0.8) + grow;
      const x = points[i * 2] - (ty / l) * half * side;
      const y = points[i * 2 + 1] + (tx / l) * half * side;
      if (side === 1 && j === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
  }
  c.closePath();
}

/** Ink, then blue, then a white-hot heart. `from`..`to` lets a bolt strike and burn out. */
export function strike(c: CanvasRenderingContext2D, bolts: Bolt[], from = 0, to = 1) {
  c.lineJoin = "miter";
  for (const [grow, color, floor] of [
    [3.4, INK, 0],
    [0, "#2f7bff", 0],
    [-0.27, "#8be4ff", 3],
    [-0.4, "#ffffff", 6],
  ] as const) {
    c.beginPath();
    for (const bolt of bolts) {
      if (bolt.width < floor) continue;
      ribbon(c, bolt, grow < 0 ? bolt.width * grow : grow * clamp(bolt.width / 9, 0.45, 1.1), from, to);
    }
    c.fillStyle = color;
    c.fill();
  }
}

const HANDS = "/images/gear5-companion/dawn_hands.webp";
/** Cells of the painted sheet, both seen from the back: source box, and the middle of the cuff the sleeve runs into. */
const GRIPS = {
  fist: { box: [0, 0, 540, 450], wrist: [104, 285] },
  open: { box: [540, 0, 640, 450], wrist: [646, 285] },
} as const;
/** Source pixels that make up one `size`. */
const HAND_UNIT = 365;
let sheet: HTMLImageElement | null = null;

export function loadHands() {
  if (sheet) return;
  sheet = new Image();
  sheet.decoding = "async";
  sheet.src = HANDS;
}

function hand(c: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number, grip: keyof typeof GRIPS) {
  if (!sheet?.complete || !sheet.naturalWidth) return;
  const { box, wrist } = GRIPS[grip];
  const left = Math.cos(angle) < 0;
  const scale = size / HAND_UNIT;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  // Mirror on the left so both thumbs stay on top.
  c.scale(scale, left ? -scale : scale);
  c.drawImage(sheet, box[0], box[1], box[2], box[3], box[0] - wrist[0], box[1] - wrist[1], box[2], box[3]);
  c.restore();
}

/** A stretched sleeve with a wave running down it, ending in a painted hand. */
export function rubberArm(
  c: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  { thick, wave, phase, grip, size }: { thick: number; wave: number; phase: number; grip: "open" | "fist"; size: number }
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const length = Math.hypot(dx, dy);
  if (length < 24) return;
  const nx = -dy / length;
  const ny = dx / length;
  const steps = 22;
  const at = (k: number): [number, number] => {
    const off = Math.sin(k * Math.PI) * Math.sin(k * 8 - phase) * wave;
    return [x0 + dx * k + nx * off, y0 + dy * k + ny * off];
  };
  const spine = new Path2D();
  const lower = new Path2D();
  for (let i = 0; i <= steps; i++) {
    const [x, y] = at(i / steps);
    if (i) spine.lineTo(x, y);
    else spine.moveTo(x, y);
    const down = ny > 0 ? 1 : -1;
    if (i) lower.lineTo(x + nx * thick * 0.27 * down, y + ny * thick * 0.27 * down);
    else lower.moveTo(x + nx * thick * 0.27 * down, y + ny * thick * 0.27 * down);
  }
  c.lineCap = "butt";
  c.lineJoin = "round";
  for (const [path, color, width] of [
    [spine, INK, thick + 7],
    [spine, "#ffffff", thick],
    [lower, "#c9bdf4", thick * 0.44],
  ] as const) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(path);
  }
  // Stretch creases bunch up behind the wrist.
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    const [x, y] = at(0.93 - i * i * 0.022 - i * 0.03);
    c.moveTo(x + nx * thick * 0.5, y + ny * thick * 0.5);
    c.quadraticCurveTo(x + (dx / length) * thick * 0.28, y + (dy / length) * thick * 0.28, x + nx * thick * 0.02, y + ny * thick * 0.02);
  }
  c.strokeStyle = INK;
  c.lineWidth = 2.2;
  c.stroke();
  const [px, py] = at(0.95);
  hand(c, x1, y1, Math.atan2(y1 - py, x1 - px), size, grip);
}

/** Wedges of ink aimed at the middle, for a held impact drawing. */
export function burst(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  inner: number,
  color: string,
  fat = 1
) {
  const reach = Math.hypot(w, h);
  c.beginPath();
  for (let i = 0; i < count; i++) {
    const a = ((i + random() * 0.8) / count) * Math.PI * 2;
    const spread = (0.004 + random() ** 2 * 0.045) * fat;
    const start = inner * (0.8 + random() * 0.9);
    c.moveTo(w / 2 + Math.cos(a) * start, h / 2 + Math.sin(a) * start);
    c.lineTo(w / 2 + Math.cos(a - spread) * reach, h / 2 + Math.sin(a - spread) * reach);
    c.lineTo(w / 2 + Math.cos(a + spread) * reach, h / 2 + Math.sin(a + spread) * reach);
  }
  c.fillStyle = color;
  c.fill();
}

/** Brush ring that thins as it grows: a drum beat you can see. */
export function drumRing(c: CanvasRenderingContext2D, x: number, y: number, radius: number, weight: number, color: string, phase: number) {
  if (weight < 0.6) return;
  const n = 64;
  for (const [extra, tone] of [
    [6, INK],
    [0, color],
  ] as const) {
    c.beginPath();
    for (const side of [1, -1]) {
      for (let i = 0; i <= n; i++) {
        const a = ((side === 1 ? i : n - i) / n) * Math.PI * 2;
        const wobble = 1 + 0.018 * Math.sin(a * 6 + phase) + 0.012 * Math.sin(a * 11 - phase * 1.7);
        const brush = weight * (0.55 + 0.45 * Math.sin(a * 2 + phase)) + extra;
        const r = radius * wobble + (side * brush) / 2;
        if (i === 0) c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        else c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      c.closePath();
    }
    c.fillStyle = tone;
    c.fill("evenodd");
  }
}
