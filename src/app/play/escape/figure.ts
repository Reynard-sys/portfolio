import { ink, joint, type Pen, traceCel } from "./cel";

// The start and end of the light ramp live in the same coordinates as the
// drawing. Only static part coordinates are cached, never a pose or angle.
type Finish = "cloth" | "hide" | "skin" | "steel" | "lacquer" | "bone";
type Stop = readonly [offset: number, base: number, red: number, green: number, blue: number];
const profiles: Record<Finish, readonly Stop[]> = {
  cloth: [
    [0,.38,11,14,24], [.29,1,24,18,14], [.48,.92,6,0,1],
    [.65,.59,3,0,12], [.89,.33,4,8,19], [1,.49,15,28,36],
  ],
  skin: [
    [0,.61,22,6,13], [.29,.97,38,23,19], [.55,1,4,1,0],
    [.72,.79,22,0,1], [.91,.55,14,4,19], [1,.64,12,21,29],
  ],
  hide: [
    [0,.48,10,19,33], [.24,1,22,27,27], [.39,.93,3,6,11],
    [.63,.73,1,1,9], [.79,.45,2,9,23], [1,.51,14,29,35],
  ],
  steel: [
    [0,.4,10,12,25], [.22,1,29,35,39], [.295,.76,123,126,120],
    [.34,.98,17,25,29], [.49,.62,5,12,19], [.55,.36,6,10,21],
    [.82,.21,8,9,20], [.93,.57,13,31,44], [1,.9,56,68,74],
  ],
  bone: [
    [0,.54,12,11,27], [.24,.98,21,20,13], [.45,1,10,7,1],
    [.71,.74,13,6,9], [.9,.52,6,10,26], [1,.68,12,24,43],
  ],
  lacquer: [
    [0,.35,13,3,21], [.19,.8,41,35,65], [.26,.75,174,173,181],
    [.32,.6,24,19,41], [.56,.26,4,4,15], [.79,.14,6,4,16],
    [.95,.52,82,0,19], [1,.8,105,21,35],
  ],
};
const surfaces = new Map<string, CanvasGradient>();

export function surface(c: Pen, finish: Finish, color: string, x: number, y: number, dx: number, dy = 0) {
  const key = [finish, color, x, y, dx, dy].join();
  const cached = surfaces.get(key);
  if (cached) return cached;
  const gradient = c.createLinearGradient(x, y, x + dx, y + dy);
  const rgb = parseInt(color.slice(1), 16);
  const r = rgb >> 16, g = (rgb >> 8) & 255, b = rgb & 255;
  for (const [offset, base, red, green, blue] of profiles[finish]) {
    gradient.addColorStop(offset, `rgb(${r * base + red},${g * base + green},${b * base + blue})`);
  }
  surfaces.set(key, gradient);
  return gradient;
}

// Keep small expression lines crisp. Use a narrower, translucent contour on
// larger forms so adjacent planes can meet without a heavy black seam.
export function part(c: Pen, fill: string | CanvasGradient, d: string, width = 1.6, edge = ink) {
  const path = traceCel(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(path);
  }
  if (width) {
    const contour = edge === ink && fill && width > 1;
    c.strokeStyle = contour ? "#0c1227cf" : edge;
    c.lineWidth = contour ? width * .42 : edge === ink ? width * .7 : width;
    c.stroke(path);
  }
}

// Upper and lower segments share a rounded end. Axis scaling happens only
// along the length, leaving the wrist and ankle radii independent of reach.
function segment(c: Pen, x: number, y: number, dx: number, dy: number,
  width: number, color: string, finish: Finish, upper: boolean) {
  const span = Math.hypot(dx, dy);
  if (span < .01) return;
  joint(c, x, y, -Math.atan2(dx, dy));
  c.scale(width / 10, 1);
  const r = Math.min(span * .35, width * .39);
  c.beginPath();
  c.moveTo(-4.6, 0);
  c.bezierCurveTo(-4.7, -r * 1.5, 4.7, -r * 1.5, 4.6, 0);
  c.bezierCurveTo(upper ? 6.6 : 6.1, span * .24, 5.2, span * .62, 3.7, span);
  c.bezierCurveTo(3.2, span + r, -3.4, span + r, -3.8, span);
  c.bezierCurveTo(-3.4, span * .62, upper ? -6.4 : -7.2, span * .38, -4.6, 0);
  c.fillStyle = surface(c, finish, color, -5.6, 0, 11.2);
  c.fill();
  c.strokeStyle = "#12112c70";
  c.lineWidth = .62;
  c.stroke();
  c.restore();
}

export function limb(c: Pen, x: number, y: number, endX: number, endY: number,
  length: number, bend: number, width: number, color: string, finish: Finish = "cloth") {
  const dx = endX - x, dy = endY - y;
  const span = Math.hypot(dx, dy);
  if (!length || span >= length) {
    // An extended strike should have no seam half way along it.
    segment(c, x, y, dx, dy, width, color, finish, false);
    return;
  }
  const offset = bend * Math.sqrt(length ** 2 - span ** 2) / (2 * Math.max(.01, span));
  const u = dx / 2 - dy * offset, v = dy / 2 + dx * offset;
  segment(c, x, y, u, v, width, color, finish, true);
  segment(c, x + u, y + v, dx - u, dy - v, width * .9, color, finish, false);
}
