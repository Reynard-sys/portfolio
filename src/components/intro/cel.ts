// Small drawing vocabulary shared by the character and the effects cels.
export type Pen = CanvasRenderingContext2D;
export type Point = [number, number];
export const ink = "#211532",
  white = "#fffef7",
  gold = "#ffcf30";
export const rad = Math.PI / 180;

// Reuse the fixed ink shapes (dust, glints, speed lines). The bounded
// cache also handles the few paths with coordinates that change per frame.
const stamps = new Map<string, Path2D>();

export function path(c: Pen, d: string, fill?: string, weight = 1.6, line = ink) {
  let p = stamps.get(d);
  if (!p) {
    p = new Path2D(d);
    if (stamps.size >= 64) stamps.clear();
    stamps.set(d, p);
  }
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (weight) {
    c.strokeStyle = line;
    c.lineWidth = weight;
    c.stroke(p);
  }
}
export function oval(
  c: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  weight = 0,
  angle = 0,
) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
  c.fillStyle = color;
  c.fill();
  if (weight) {
    c.lineWidth = weight;
    c.strokeStyle = ink;
    c.stroke();
  }
}
export function at(c: Pen, x: number, y: number, angle = 0, sx = 1, sy = sx) {
  c.save();
  c.translate(x, y);
  c.rotate(angle * rad);
  c.scale(sx, sy);
}
export function glint(c: Pen, x: number, y: number, s: number, angle = 0) {
  if (s <= 0) return;
  at(c, x, y, angle, s / 20);
  path(c, "M0 -25 Q2 -3 16 0 Q2 3 0 25 Q-2 3 -16 0 Q-2 -3 0 -25", gold, 1.4);
  path(c, "M0 -14 L3 0 0 14 -3 0Z", white, 0);
  c.restore();
}
