import type { Pen } from "../cel";
import { celHalo } from "./shotArt";

const TAU = Math.PI * 2;
const S = Math.sin;
const BONE = "#e9e2d0",
  INK = "#1b2350",
  LAMP = "#ffb454";
const unit = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => {
  const u = unit(n);
  return u * u * (3 - 2 * u);
};
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const rnd = (n: number) => {
  const v = S(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

const shapes = new Map<string, Path2D>();
const shape = (d: string) => {
  let p = shapes.get(d);
  if (!p) shapes.set(d, (p = new Path2D(d)));
  return p;
};
/** Only for outlines that never change, since each is kept. */
const fill = (c: Pen, d: string, color: string | CanvasGradient) => {
  c.fillStyle = color;
  c.fill(shape(d));
};
const line = (c: Pen, d: string, color: string, w: number) => {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = c.lineJoin = "round";
  c.stroke(shape(d));
};
function seg(c: Pen, x: number, y: number, x2: number, y2: number, color: string, w: number) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x2, y2);
  c.stroke();
}
const disc = (c: Pen, x: number, y: number, rx: number, ry: number, color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
};
function glow(c: Pen, x: number, y: number, r: number, color: string, a = 1) {
  celHalo(c, x, y, r * 0.72, r * 0.72, color, 0.12 * unit(a), 0.2 * unit(a), Math.round(x + y));
}
// ---------------------------------------------------------------- Notes in the world
export function drawInkMark(c: Pen, x: number, y: number, t: number, read: boolean) {
  c.save();
  c.translate(x, y - 46);
  glow(c, 0, 0, 46, "#6f86ff", read ? 0.14 : 0.36 + 0.08 * S(t * 2));
  // Pinned to a stake, so it never seems to float
  line(c, "M0,-20 L0,45", "#0a0c1c", 6);
  line(c, "M0,-20 L0,45", "#4a3a34", 3);
  c.rotate(-0.05 + S(t * 0.9 + x) * 0.02);
  fill(c, "M-15,-20 L13,-22 L16,18 L4,21 L-1,17 L-14,20 Z", "#0a0c1c");
  const paper = c.createLinearGradient(-12, -5, 14, 2);
  paper.addColorStop(0, "#ac7648");
  paper.addColorStop(0.18, "#edc886");
  paper.addColorStop(0.62, BONE);
  paper.addColorStop(1, "#ba8251");
  fill(c, "M-13,-18 L11.5,-19.5 L14,16 L4,18.5 L-1,14.5 L-12,17.5 Z", read ? "#8d8879" : paper);
  c.globalAlpha = read ? 0.45 : 1;
  line(c, "M-6,-11 L6,-12 M-8,-6 L-3,-6 M0,-6 L8,-7 M-8,-2 L6,-3 M-7,2 L-2,2 M1,2 L8,1 M-7,6 L1,5", INK, 1.1);
  if (!read) {
    disc(c, 7, 10, 5, 4.8, "#541124");
    disc(c, 7, 9, 4.3, 4.1, "#bf2836");
    disc(c, 7, 9, 2.8, 2.6, "#8b142b");
    disc(c, 6, 6, 1.5, 0.6, "#ffc285");
  }
  disc(c, 0, -20, 2.6, 2.6, LAMP);
  c.restore();
}

function chain(c: Pen, x: number, y0: number, y1: number, k: number, sway = 0, color = "#3d3b52") {
  const step = 19 * k,
    n = Math.ceil((y1 - y0) / step);
  c.strokeStyle = color;
  c.lineWidth = 4.4 * k;
  for (let i = 0; i < n; i++) {
    c.beginPath();
    c.ellipse(x + S(i * 0.35) * sway * (i / n), y1 - i * step, (i % 2 ? 2.4 : 6.6) * k, 12 * k, 0, 0, TAU);
    c.stroke();
  }
}

export { TAU, S, unit, ease, mix, rnd, seg, disc, glow, chain, fill, line };
