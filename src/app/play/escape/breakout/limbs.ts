import type { Pen } from "../cel";
import { worn } from "../gearFive";
import { heroCels } from "../heroCels";
import { cel, crystal, drawnFist, fires, lick, paint, path, poly, puff, rnd, smooth, stamp, unit, wristOf, crescent, type V } from "./shotArt";

/**
 * What leaves his sleeve. Every limb starts at the bare edge of the drawn arm, at the drawn thickness, and is painted in
 * the same group as the body, so one line runs round the man and the thing he throws. Nothing here is laid over him.
 */
export type Cuff = { x: number; y: number; half: number };
const skin = { line: "#3b1d14", mid: "#f9c288", low: "#dd9560", top: "#ffe0b4" };
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

/** A tapered run between two points. `half` is given along it from 0 to 1. */
function run(p: Path2D, a: V, b: V, half: (s: number) => number, sag: (s: number) => number = () => 0, n = 18) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  const one: V[] = [], two: V[] = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n, off = sag(s), x = a[0] + dx * s + nx * off, y = a[1] + dy * s + ny * off, w = half(s);
    one.push([x - nx * w, y - ny * w]);
    two.push([x + nx * w, y + ny * w]);
  }
  poly(p, [...one, ...two.reverse()]);
}

/** Slight organic bow on the way out, or one travelling whip-like bend on snap-back (never an S-wave). */
function rubberBend(s: number, span: number, bow: number, whip: number) {
  const t = unit((s - 0.07) / 0.93), scale = Math.min(1, Math.max(0, span) / 88);
  if (whip) {
    const dir = whip > 0 ? 1 : -1, stage = Math.abs(whip);
    const p = stage > 1 ? 0.72 : 1.55, amp = (stage > 1 ? 11 : 15) * dir * scale;
    return Math.sin(Math.PI * Math.pow(t, p)) ** 1.25 * amp;
  }
  return Math.sin(Math.PI * t) * (0.72 + 0.28 * t) * bow * scale;
}

/** Rubber: leaves the sleeve with no seam, arcs slightly on the way out, and snaps back with one whip-like bend. */
export function rubberArm(c: Pen, cuff: Cuff, x: number, size: number, bow = -4.5, black = false, whip = 0) {
  const wrist = wristOf(black ? "haki" : "bare"), end = Math.max(x, cuff.x + size * (wrist.long + 0.15)), to = end - size * (wrist.long - 0.06), drop = size * wrist.off;
  const span = Math.max(8, to - cuff.x);
  const half = (s: number) => cuff.half + (size * wrist.half - cuff.half) * s ** (black ? 0.8 : 1.55);
  const sag = (s: number) => rubberBend(s, span, bow, whip);
  const a0: V = [cuff.x - 8, cuff.y], a1: V = [to, cuff.y + drop];
  // It runs back inside the sleeve; the body is painted over that end
  const shape = (k: number) => path((p) => run(p, a0, a1, (s) => half(s) * k, sag, 24));
  paint(c, shape(1), skin.mid, 0.9, "", skin.line);
  c.save();
  c.clip(shape(1));
  c.fillStyle = skin.low;
  c.fill(path((p) => run(p, a0, a1, (s) => half(s) * 0.5, (s) => sag(s) + half(s) * 0.62, 24)));
  c.fillStyle = skin.top;
  c.fill(path((p) => run(p, a0, a1, (s) => half(s) * 0.24, (s) => sag(s) - half(s) * 0.58, 24)));
  if (black) {
    // Clean creeping gloss line of Armament coating the front half of the arm (no ragged spikes)
    const cutS = 0.44, cutX = cuff.x + span * cutS, cutY = cuff.y + drop * cutS + sag(cutS), ch = half(cutS);
    const coat = path((p) => {
      p.moveTo(to + 8, cuff.y - size);
      p.lineTo(cutX + ch * 0.55, cutY - ch * 1.45);
      p.quadraticCurveTo(cutX - ch * 0.65, cutY - ch * 0.15, cutX + ch * 0.15, cutY + ch * 1.45);
      p.lineTo(to + 8, cuff.y + size);
      p.closePath();
    });
    c.fillStyle = "#3f3f3e";
    c.fill(coat);
    c.save();
    c.clip(coat);
    c.fillStyle = "#1b1b1b";
    c.fill(path((p) => run(p, [cuff.x, cuff.y], [to + 2, cuff.y + drop], (s) => half(s) * ((wrist.to - wrist.from) / 2) * s, (s) => sag(s) + half(s) * ((wrist.from + wrist.to) / 2), 24)));
    // Hard-edged upper-left cel gloss band along the hardened forearm
    c.fillStyle = "#7e838e";
    c.fill(path((p) => run(p, [cutX - ch * 0.2, cutY], [to, cuff.y + drop], (s) => half(cutS + (1 - cutS) * s) * 0.22 * (0.35 + 0.65 * Math.sin(Math.PI * s)), (s) => {
      const u = cutS + (1 - cutS) * s;
      return sag(u) - half(u) * 0.56;
    }, 16)));
    c.restore();
    // Crisp dark ink seam along the creeping edge
    c.strokeStyle = "#14121b";
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(cutX + ch * 0.55, cutY - ch * 1.3);
    c.quadraticCurveTo(cutX - ch * 0.65, cutY - ch * 0.15, cutX + ch * 0.15, cutY + ch * 1.3);
    c.stroke();
  }
  c.restore();
  const ang = clamp(Math.atan2(sag(1) - sag(0.84), Math.max(12, span * 0.16)), -0.32, 0.32);
  c.save();
  c.translate(end, cuff.y + sag(1));
  c.rotate(ang);
  stamp(c, drawnFist(black ? "haki" : "bare", size));
  c.restore();
}

/** Exact trouser hem X and shin Y bounds in kick.webp for both forms. */
const legMeta = {
  "straw-hat": [
    [100, 182, 117, 146], [100, 188, 120, 146], [104, 189, 106, 132], [104, 205, 106, 132],
    [100, 183, 119, 146], [100, 186, 119, 147], [112, 223, 107, 134], [112, 219, 111, 139],
  ],
  "gear-five": [
    [100, 195, 118, 145], [100, 221, 118, 145], [104, 205, 109, 133], [104, 232, 104, 129],
    [100, 192, 118, 146], [100, 217, 118, 145], [112, 232, 113, 139], [112, 230, 112, 139],
  ],
} as const;
const FOOT_X = 586, FOOT_W = 110;

/** A rubber kick that leaves the trouser hem seamlessly, bows slightly out, and snaps back with one whip bend. */
export function rubberLeg(c: Pen, src: HTMLImageElement | HTMLCanvasElement, index: number, height: number, lift: number, reach: number, bow = -5, whip = 0) {
  const [sx, sy, , sh] = heroCels.kick[index], [hip, hem, y0, y1] = legMeta[worn()][index], k = height / sh, top = -height - lift;
  const black = index === 4 || index === 5 || index === 7;
  const cuffX = (hem - hip) * k, cuffY = top + ((y0 + y1) / 2) * k, half = ((y1 - y0) / 2) * k;
  const to = Math.max(cuffX + 10, reach - FOOT_W * k), span = Math.max(8, to - cuffX);
  const sag = (s: number) => rubberBend(s, span, bow, whip);
  const a0: V = [cuffX - 9, cuffY], a1: V = [to + 4, cuffY];
  const shin = path((p) => run(p, a0, a1, () => half, sag, 24));
  paint(c, shin, black ? "#3f3f3e" : skin.mid, 0.9, "", black ? "#12101c" : skin.line);
  c.save();
  c.clip(shin);
  c.fillStyle = black ? "#1b1b1b" : skin.low;
  c.fill(path((p) => run(p, a0, a1, () => half * 0.5, (s) => sag(s) + half * 0.62, 24)));
  if (black) {
    c.fillStyle = "#7a808d";
    c.fill(path((p) => run(p, a0, a1, () => half * 0.22, (s) => sag(s) - half * 0.56, 24)));
  } else {
    c.fillStyle = skin.top;
    c.fill(path((p) => run(p, a0, a1, () => half * 0.24, (s) => sag(s) - half * 0.58, 24)));
  }
  c.restore();
  // Drawn foot and sandal stamped onto the ankle along the curve tangent
  const ang = clamp(Math.atan2(sag(1) - sag(0.84), Math.max(12, span * 0.16)), -0.32, 0.32);
  c.save();
  c.translate(to, cuffY + sag(1));
  c.rotate(ang);
  c.drawImage(src, sx + FOOT_X, sy, FOOT_W, sh, -2, -((y0 + y1) / 2) * k, FOOT_W * k, height);
  c.restore();
  // Torso and white trouser hem painted over the root of the leg so no seam can show
  c.save();
  c.beginPath();
  c.rect(-hip * k - 2, top - 2, (hem + 3) * k + 2, height + 4);
  c.clip();
  c.drawImage(src, sx, sy, hem + 3, sh, -hip * k, top, (hem + 3) * k, height);
  c.restore();
}

/** Exact shoulder X bounds in vertical.webp for both forms (up 0..3, down 4..7). */
const vertMeta = {
  "straw-hat": [
    [74, 94], [72, 94], [72, 93], [72, 94],
    [75, 99], [75, 100], [75, 100], [79, 106],
  ],
  "gear-five": [
    [76, 94], [72, 91], [73, 92], [72, 92],
    [87, 106], [86, 107], [86, 107], [83, 111],
  ],
} as const;
const vertFist = [54, 74, 112, 139, 77, 105, 141, 186] as const;

/** A vertical rubber strike (up or down) with curved stretch out, single whip bend back, and zero shoulder seam. */
export function rubberVertical(c: Pen, src: HTMLImageElement | HTMLCanvasElement, index: number, reach: number, bow = -5, whip = 0, heightScale = 1) {
  const [sx, sy, rw, rh] = heroCels.vertical[index], up = index < 4, black = (index & 2) > 0;
  const body = up ? 367 : 253, fist = vertFist[index], scale = (up ? 0.211 : 0.218) * heightScale;
  const [x0, x1] = vertMeta[worn()][index], left = (-rw * scale) / 2, width = rw * scale;
  const armX = left + ((x0 + x1) / 2) * scale, half = ((x1 - x0) / 2) * scale;
  const span = Math.max(reach + (up ? 28 : 32), scale * (body + fist) + 8);
  const top = up ? -span : -60 * heightScale, bottom = up ? 0 : top + span;
  const rootY = up ? -body * scale + 6 : top + body * scale - 6;
  const wristY = up ? top + fist * scale + 3 : bottom - fist * scale - 3;
  const armLen = Math.max(8, Math.abs(wristY - rootY));
  const sag = (s: number) => rubberBend(s, armLen, bow, whip);
  const a0: V = [armX, rootY], a1: V = [armX, wristY];
  const arm = path((p) => run(p, a0, a1, (s) => half * (1 + (black ? 0.22 : 0.08) * s), sag, 24));
  paint(c, arm, skin.mid, 0.9, "", skin.line);
  c.save();
  c.clip(arm);
  c.fillStyle = skin.low;
  c.fill(path((p) => run(p, a0, a1, () => half * 0.45, (s) => sag(s) + (up ? half * 0.55 : -half * 0.55), 24)));
  c.fillStyle = skin.top;
  c.fill(path((p) => run(p, a0, a1, () => half * 0.24, (s) => sag(s) + (up ? -half * 0.55 : half * 0.55), 24)));
  if (black) {
    // Clean creeping gloss line of Armament along the vertical forearm
    const cutS = 0.52, cutY = rootY + (wristY - rootY) * cutS, dir = up ? -1 : 1, offX = (up ? 1 : -1) * sag(cutS), ch = half * (1 + 0.22 * cutS);
    const coat = path((p) => {
      p.moveTo(armX - 36, wristY + dir * 8);
      p.lineTo(armX + offX - ch * 1.4, cutY - dir * ch * 0.5);
      p.quadraticCurveTo(armX + offX - ch * 0.1, cutY + dir * ch * 0.65, armX + offX + ch * 1.4, cutY - dir * ch * 0.15);
      p.lineTo(armX + 36, wristY + dir * 8);
      p.closePath();
    });
    c.fillStyle = "#3f3f3e";
    c.fill(coat);
    c.save();
    c.clip(coat);
    c.fillStyle = "#1b1b1b";
    c.fill(path((p) => run(p, a0, a1, () => half * 0.48, (s) => sag(s) + (up ? half * 0.52 : -half * 0.52), 24)));
    c.fillStyle = "#7e838e";
    c.fill(path((p) => run(p, a0, a1, () => half * 0.22, (s) => sag(s) + (up ? -half * 0.55 : half * 0.55), 24)));
    c.restore();
    c.strokeStyle = "#14121b";
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(armX + offX - ch * 1.3, cutY - dir * ch * 0.5);
    c.quadraticCurveTo(armX + offX - ch * 0.1, cutY + dir * ch * 0.65, armX + offX + ch * 1.3, cutY - dir * ch * 0.15);
    c.stroke();
  }
  c.restore();
  // Drawn fist from vertical.webp positioned along the curved end
  const endOff = sag(1), ang = clamp(Math.atan2((sag(1) - sag(0.84)) * (up ? -1 : 1), Math.max(12, armLen * 0.16)), -0.2, 0.2);
  c.save();
  c.translate(armX + (up ? endOff : -endOff), wristY);
  c.rotate(up ? ang : -ang);
  if (up) c.drawImage(src, sx, sy, rw, fist + 6, left - armX, -fist * scale - 3, width, (fist + 6) * scale);
  else c.drawImage(src, sx, sy + rh - fist - 6, rw, fist + 6, left - armX, -3, width, (fist + 6) * scale);
  c.restore();
  // Torso painted on top of the shoulder root so no seam shows
  if (up) c.drawImage(src, sx, sy + rh - body, rw, body, left, -body * scale, width, body * scale);
  else c.drawImage(src, sx, sy, rw, body, left, top, width, body * scale);
}

/** The air a fist drags: one pale smear that tears into slivers and is gone in six ticks. It has no line, because it is not a thing. */
export function smear(c: Pen, cuff: Cuff, x: number, size: number, i: number, color = "#f3ecff") {
  if (i < 0 || i > 5) return;
  const long = x - cuff.x, w = [1, 0.95, 0.7, 0.46, 0.28, 0.14][i];
  c.save();
  c.globalAlpha *= [0.62, 0.58, 0.5, 0.42, 0.34, 0.26][i];
  c.fillStyle = color;
  if (i < 3) c.fill(path((p) => lick(p, x - size * 0.3, cuff.y + size * 0.03, Math.PI, long * [0.88, 0.7, 0.46][i], size * 0.54 * w, 0, 0.14)));
  c.fill(path((p) => {
    for (const [d, a, b] of [[-0.5, 0.8, 0.07], [0.52, 0.5, 0.09]] as const)
      lick(p, x - size * (0.55 + i * 0.2), cuff.y + d * size, Math.PI, long * a * (1 - i * 0.13), size * b * w + 0.4, d * -8, 0.2);
  }));
  c.restore();
}
/** The one bright edge ahead of the knuckles. */
export function bowWave(c: Pen, x: number, y: number, size: number, i: number, color = "#ffffff") {
  if (i < 0 || i > 4) return;
  const w = 1 - i / 5;
  c.fillStyle = color;
  c.fill(path((p) => {
    const t = new Path2D();
    crescent(t, size * (0.5 + i * 0.05), size * (0.82 + i * 0.12), -1.05, 1.05, size * 0.26 * w, 1);
    p.addPath(t, new DOMMatrix([1, 0, 0, 1, x - size * 0.34 + i * size * 0.16, y]));
  }));
}

/** Gear 5 leaves cloud, not lines: one bank that swells toward the fist and boils away from the sleeve outward. */
export function cloudBank(c: Pen, cuff: Cuff, x: number, size: number, i: number) {
  if (i < 0 || i > 8) return;
  const from = cuff.x + 12, long = x - size * 0.7 - from, gone = Math.max(0, (i - 1) / 8), lobes: [number, number, number][] = [];
  for (let k = 0; k < 13; k++) {
    const s = k / 12;
    if (s < gone * 0.85) continue;
    const r = size * (0.16 + 0.42 * s ** 1.2) * (1 - gone * 0.72) * (0.86 + rnd(k) * 0.28);
    for (const side of [-1, 1]) lobes.push([from + long * s + side * 3, cuff.y + side * (r * 0.62 + size * 0.04) - gone * 7, r]);
  }
  if (!lobes.length) return;
  const all = (k: number, dx = 0, dy = 0) => path((p) => lobes.forEach(([a, b, r]) => puff(p, a + r * dx, b + r * dy, r * k)));
  paint(c, all(1), "#cfc6f4", 1, "", "#5a4a94");
  c.fillStyle = "#ffffff";
  c.fill(all(0.84, -0.06, -0.16));
}

/** Tones of one burning shape, each the same path a little leaner. */
function burn(c: Pen, shape: (lean: number) => Path2D, pal: readonly string[], line = 1.1) {
  paint(c, shape(1), pal[1], line, "", pal[0]);
  c.fillStyle = pal[2];
  c.fill(shape(0.64));
  c.fillStyle = pal[3];
  c.fill(shape(0.3));
}
/** One body of flame from x0 to the knuckles at x, rolling back over itself and ending in a burning fist. `w` is how much of it is left. */
export function flameFist(c: Pen, x0: number, x: number, y: number, size: number, i: number, w: number) {
  const long = x - x0, neck = Math.max(x0 + 2, x - size * 0.7), mid = x - size * 0.5, u = size / 28;
  const wave = (s: number) => Math.sin(s * 5.5 - i * 1.1) * 2.6 * s * u;
  const shape = (k: number) => path((p) => {
    run(p, [x0, y], [neck + 4 * u, y], (s) => (1.2 + 9.4 * u * w * s ** 0.75) * k, wave, 24);
    // Large, medium, small: tongues that lie along the arm and only lift at their tips
    for (let n = 0; n < 6; n++) {
      const s = 1 - ((n * 0.171 + i * 0.05) % 1), side = n % 2 ? 1 : -1, big = [1, 0.55, 0.8, 0.4, 0.66, 0.5][n] * u;
      const len = Math.min(52 * big * (0.4 + s * 0.6), (neck - x0) * s + 14 * u) * (0.3 + k * 0.7);
      lick(p, x0 + 8 * u + (neck - x0) * s, y + wave(s) + side * 5.5 * s * w * u, Math.PI + side * (0.1 + (1 - w) * 0.4), len, 7.4 * big * (0.35 + s * 0.65) * w * k, -side * 15 * big * (len / (52 * u)), 0.26);
    }
    // The fist: a round head, and two locks of flame thrown back off it
    const q = size * 0.5 * (k === 1 ? 1 : k === 0.64 ? 0.78 : 0.5), back = Math.min(1, long / (size * 1.6));
    smooth(p, [[mid - q * 1.05, y - q * 0.62], [mid - q * 0.1, y - q * 1.04], [mid + q * 0.74, y - q * 0.94], [mid + q * 1.02, y - q * 0.36], [mid + q * 1.02, y + q * 0.4], [mid + q * 0.66, y + q * 0.98], [mid - q * 0.4, y + q * 1.02], [mid - q * 1.1, y + q * 0.5]]);
    lick(p, mid - q * 0.1, y - q * 0.55, Math.PI + 0.2, size * 1.5 * (0.3 + k * 0.7) * back, q * 0.52, (-8 - 2 * Math.sin(i * 1.4)) * u, 0.24);
    lick(p, mid - q * 0.1, y + q * 0.6, Math.PI - 0.1, size * 1.05 * (0.3 + k * 0.7) * back, q * 0.44, (7 + 2 * Math.sin(i * 1.7)) * u, 0.24);
  });
  burn(c, shape, fires.red, Math.min(1.8, 1.1 * u ** 0.5));
  c.strokeStyle = fires.red[1];
  c.lineWidth = 1.5 * u ** 0.8;
  c.lineCap = "round";
  c.beginPath();
  for (const [d, l] of [[-0.2, 0.3], [0.05, 0.34], [0.28, 0.26]]) {
    c.moveTo(x - size * 0.06, y + size * d);
    c.quadraticCurveTo(x - size * 0.2, y + size * (d - 0.03), x - size * l, y + size * (d + 0.03));
  }
  c.stroke();
}
/** The arm itself is fire from the elbow on. */
export function fireArm(c: Pen, cuff: Cuff, x: number, i: number) {
  const y = cuff.y, long = x - cuff.x;
  // Bare arm first, buried inside the sleeve. The flame has eaten it unevenly
  paint(c, path((p) => run(p, [cuff.x - 8, y], [cuff.x + long * 0.42, y], () => cuff.half, (s) => -2 * Math.sin(s * Math.PI))), skin.mid, 0.9, "", skin.line);
  flameFist(c, cuff.x + long * 0.2, x, y, [25, 29, 30, 29, 27, 26, 24, 22, 19, 16, 13][Math.min(10, Math.max(0, i))], Math.max(0, i), 1 - unit((i - 5) / 6) * 0.68);
}

const night = { fill: "#160a26", heart: "#4b2380", edge: "#c07cff" };
/** The dark climbs down his arm and is a hand for as long as he needs one. `hand` is drawn at its end, pointing right. */
export function darkArm(c: Pen, cuff: Cuff, x: number, i: number, thick: number, hand: (c: Pen) => void) {
  const long = x - cuff.x, y = cuff.y, fade = unit((i - 6) / 5), from = cuff.x + long * 0.18;
  paint(c, path((p) => run(p, [cuff.x - 8, y], [cuff.x + long * 0.4, y], () => cuff.half, (s) => -2 * Math.sin(s * Math.PI))), skin.mid, 0.9, "", skin.line);
  const wave = (s: number) => Math.sin(s * 4.6 - i * 0.7) * 2.8 * s;
  const body = (k: number) => path((p) => {
    run(p, [from, y], [x + 2, y], (s) => (1 + (thick - 1) * s ** 0.8) * k, wave, 24);
    // Smoke that cannot keep up: three long tails that lie along the arm, each its own size
    for (const [s, side, len, w] of [[1, -1, 74, 7.5], [0.86, 1, 52, 6], [0.6, -1, 34, 4]] as const)
      lick(p, from + (x - from) * s, y + wave(s) + side * thick * s * 0.5, Math.PI + side * (0.14 + 0.04 * Math.sin(i + s * 9)), Math.min(len, (x - from) * s) * (0.35 + 0.65 * k) * (1 - fade * 0.35), w * k, -side * (9 + 3 * Math.sin(i * 0.9 + s * 7)), 0.2);
  });
  paint(c, body(1), night.fill, 1, "", night.edge);
  c.save();
  c.translate(x, y + wave(1));
  hand(c);
  c.restore();
  c.fillStyle = night.heart;
  c.fill(path((p) => run(p, [from + 6, y], [x - 2, y], (s) => thick * 0.34 * Math.sin(Math.PI * Math.min(1, 0.08 + s * 0.9)), wave, 24)));
}

/** Leopard claws: three tapering cuts of different length that start right at his fingertips and drag behind them through the strike zone. */
export function clawSlash(c: Pen, hand: V, reach: number, mode: "jab" | "two" | "three" | "up" | "down", i: number) {
  if (i < 1 || i > 7) return;
  // Trailing peel: full bold cuts on ticks 1-3, peeling toward the fingertips on ticks 4-7
  const fade = [0, 1.0, 1.06, 0.94, 0.72, 0.5, 0.32, 0.18][i];
  const peel = [0, 0.0, 0.06, 0.2, 0.4, 0.6, 0.76, 0.87][i];
  const sweep = [0, 0.78, 1, 1, 1, 1, 1, 1][i];
  const R = Math.max(46, Math.min(78, reach * (mode === "three" ? 0.82 : 0.7)));
  // Curve control points relative to fingertips (hand): P0 = fingertips, P1 = forward-bulging strike apex, P2 = trailing tail
  const shapes: Record<typeof mode, readonly [V, V, V]> = {
    // Downward-forward rake: starts at outstretched fingers, bulges forward across the strike zone and trails up-forward behind the swipe
    jab: [[2, 0], [R * 0.9, -R * 0.34], [R * 0.14, -R * 0.96]],
    // Upward-forward slash: starts at raised fingers, bulges forward and trails down-forward above the floor
    two: [[2, 0], [R * 0.86, R * 0.36], [R * 0.1, R * 0.82]],
    // Heavy overhead-to-forward finisher: wider, bolder forward arc
    three: [[3, 0], [R * 1.0, -R * 0.42], [R * 0.06, -R * 1.04]],
    // Upward overhead swipe: starts at high raised fingers, arches high and forward-right-down
    up: [[2, -2], [R * 0.72, -R * 0.36], [R * 0.94, R * 0.54]],
    // Downward air swipe: starts at downward-thrust fingers, arches forward-right-up
    down: [[2, 2], [R * 0.8, R * 0.16], [R * 0.94, -R * 0.66]],
  };
  const [p0, p1, p2] = shapes[mode];
  // Three fingers: cleanly separated large / medium / small tapering cuts of distinct length and thickness
  const cuts = [
    { len: 1.0, thick: 3.4, fOff: 0, lead: 2, spread: 1.0 },
    { len: 0.74, thick: 2.6, fOff: -6.8, lead: 0, spread: 0.8 },
    { len: 0.5, thick: 2.0, fOff: 6.8, lead: -1, spread: 1.22 },
  ] as const;
  const evalQuad = (a: V, b: V, d: V, t: number): V => {
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * b[0] + t * t * d[0], u * u * a[1] + 2 * u * t * b[1] + t * t * d[1]];
  };
  const drift = i > 3 ? (i - 3) * 3.4 : 0;
  const tx = p1[0] - p0[0], ty = p1[1] - p0[1], tl = Math.hypot(tx, ty) || 1;
  const ux = tx / tl, uy = ty / tl, nx = -uy, ny = ux;
  for (const cut of cuts) {
    const tMax = Math.min(1, cut.len * sweep);
    const tEnd = tMax * (1 - peel * 0.9);
    if (tEnd < 0.08) continue;
    const a: V = [hand[0] + p0[0] + nx * cut.fOff + ux * (drift + cut.lead), hand[1] + p0[1] + ny * cut.fOff + uy * (drift + cut.lead)];
    const b: V = [hand[0] + p1[0] * cut.spread + nx * cut.fOff * 1.65, Math.min(-4, hand[1] + p1[1] * cut.spread + ny * cut.fOff * 1.65)];
    const d: V = [hand[0] + p2[0] * cut.spread + nx * cut.fOff * 1.9, Math.min(-3, hand[1] + p2[1] * cut.spread + ny * cut.fOff * 1.9)];
    const band = (k: number) => path((p) => {
      const out: V[] = [], back: V[] = [], steps = 16;
      for (let n = 0; n <= steps; n++) {
        const s = n / steps; // 0 = at fingertips, 1 = trailing tail
        const t = s * tEnd;
        const pt = evalQuad(a, b, d, t);
        const pt2 = evalQuad(a, b, d, Math.min(1, t + 0.03));
        const dx = pt2[0] - pt[0], dy = pt2[1] - pt[1], dl = Math.hypot(dx, dy) || 1;
        const mx = -dy / dl, my = dx / dl;
        // Sharp tip at fingertips, bold just behind them (s ~ 0.16), tapering smoothly to a needle tail
        const env = s < 0.16 ? Math.sqrt(s / 0.16) : Math.pow((1 - s) / 0.84, 1.3);
        const hw = cut.thick * fade * k * env;
        out.push([pt[0] + mx * hw, pt[1] + my * hw]);
        back.push([pt[0] - mx * hw, pt[1] - my * hw]);
      }
      poly(p, [...out, ...back.reverse()]);
    });
    paint(c, band(1), "#f5a638", 0.9 * fade + 0.25, "", "#4a1f08");
    c.fillStyle = "#fff8e6";
    c.fill(band(0.46));
  }
}

/** A held blade and the air it has just passed through. Both turn round the hand, so the trail is always the blade's own. */
export function heldBlade(c: Pen, kind: "Light" | "Ice", hand: V, long: number, from: number, to: number, i: number, thin: number) {
  if (thin <= 0.05) return;
  c.save();
  c.translate(hand[0], hand[1]);
  const w = i >= 1 ? ([0, 1, 1, 0.76, 0.48, 0.24][i] ?? 0) : 0, span = to - from;
  if (w && Math.abs(span) > 0.05) {
    // It lags the edge and closes up from the back
    const tail = from + span * ([0, 0, 0.12, 0.4, 0.68, 0.86][i] ?? 0.9), pts = (k: number, depth: number) => path((p) => {
      const out: V[] = [], back: V[] = [];
      for (let n = 0; n <= 22; n++) {
        const s = n / 22, a = tail + (to - tail) * s, d = long * depth * k * w * Math.sin(Math.PI * Math.min(1, 0.04 + s * 0.8)) ** 0.9, r = long * (0.93 + 0.07 * s);
        out.push([Math.cos(a) * r, Math.sin(a) * r]);
        back.push([Math.cos(a) * (r - d), Math.sin(a) * (r - d)]);
      }
      poly(p, [...out, ...back.reverse()]);
    });
    paint(c, pts(1, 0.3), kind === "Light" ? "#ffd34a" : "#7fd2f5", 1, "", kind === "Light" ? "#7a4708" : "#123a68");
    c.fillStyle = kind === "Light" ? "#fffbe0" : "#f2fdff";
    c.fill(pts(0.55, 0.3));
  }
  c.rotate(to);
  if (kind === "Light") {
    // Ticks 6..8: the blade breaks up into 2-3 light slivers drifting apart instead of lying flat
    if (i >= 6) {
      const stage = i - 6; // 0, 1, 2
      if (stage > 2) { c.restore(); return; }
      const slivers = stage < 2
        ? [
          { x0: long * 0.56 + stage * 8, len: long * (0.44 - stage * 0.12), y: -2.5 - stage * 2.5, w: 3.4 - stage * 1.1 },
          { x0: long * 0.24 + stage * 4, len: long * (0.3 - stage * 0.09), y: 2.2 + stage * 2.4, w: 2.8 - stage * 0.9 },
          { x0: 8 + stage * 2, len: long * (0.18 - stage * 0.06), y: -0.8 - stage * 1.1, w: 2.1 - stage * 0.7 },
        ]
        : [
          { x0: long * 0.68, len: long * 0.22, y: -6.5, w: 1.5 },
          { x0: long * 0.34, len: long * 0.16, y: 6.2, w: 1.3 },
        ];
      const shard = (k: number) => path((p) => {
        for (const s of slivers) {
          const hw = s.w * k;
          poly(p, [[s.x0, s.y], [s.x0 + s.len * 0.28, s.y - hw], [s.x0 + s.len, s.y], [s.x0 + s.len * 0.28, s.y + hw]]);
        }
      });
      paint(c, shard(1), "#ffd34a", 0.9, "", "#7a4708");
      c.fillStyle = "#fffef2";
      c.fill(shard(0.45));
      c.restore();
      return;
    }
    c.scale(1, thin);
    // Pommel behind the fist and small crossguard flare ahead of knuckles so the grip reads clearly in his fist
    paint(c, path((p) => poly(p, [
      [-13, -1.6], [-5, -2.2], [5, -2.2], [8, -6.5], [12, -3.5], [long * 0.72, -4.4], [long, 0],
      [long * 0.72, 4.4], [12, 3.5], [8, 6.5], [5, 2.2], [-5, 2.2], [-13, 1.6],
    ])), "#ffd34a", 1, "", "#7a4708");
    c.fillStyle = "#fffef2";
    c.fill(path((p) => poly(p, [[-10, -0.8], [9, -1.6], [long * 0.72, -2.1], [long - 6, 0], [long * 0.72, 2.1], [9, 1.6], [-10, 0.8]])));
  } else {
    c.scale(1, thin);
    stamp(c, cel(`held-ice-${long}`, [-10, -14, long + 6, 14], (g) => {
      crystal(g, long * 0.34, 0, 0.5, 15, 3.4, 1);
      crystal(g, long * 0.55, 0, -0.5, 14, 3.2, 1);
      crystal(g, -4, 0, 0, long + 4, 6, 1.1);
    }));
  }
  c.restore();
}
