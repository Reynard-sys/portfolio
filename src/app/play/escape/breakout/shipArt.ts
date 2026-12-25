import type { Pen } from "../cel";
import { pool } from "../prisonArt";
import { clamp, type Run } from "./run";
import { cloud, lick, paint, path, poly, puff, smooth, unit, type V } from "./shotArt";

/*
 * The Sunny: at anchor behind the pier through the last fight, alongside once the gates are won,
 * and away with everybody on deck. The whole ending is timed from here, in seconds since it began,
 * so the leaps and the landings can never disagree about where the ship is.
 */
const SCENE = 3.8, SAIL = 2.6, SIZE = 1.9;
/** Seconds into the ending, or -1 before it. It holds its last moment behind the results. */
export const sceneTime = (g: Run) => (g.ending ? SCENE - Math.max(0, g.ending) : -1);
/** When each of them jumps, and how long they are in the air. The hero is always last. */
export const FLIGHT = 0.68, heroGo = 1.72;
export const crewGo = (i: number) => 0.6 + (5 - i) * 0.17;
/** How big anyone looks on deck, next to the pier. */
export const FAR = 0.82;

type Berth = { x: number; y: number; tilt: number; pace: number; far: number };
const berths = new WeakMap<Run, Berth>();
const soft = (k: number) => { const u = unit(k); return u * u * (3 - 2 * u); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Where the ship lies this frame, in world units. Call it before anyone asks for a seat. */
export function moor(g: Run, w: number, t: number): Berth {
  const s = sceneTime(g), beat = t + Math.max(0, s), away = Math.max(0, s - SAIL);
  // At anchor it drifts a little slower than the pier. Then it comes alongside.
  const anchor = 8158 + g.camX * 0.1 + Math.sin(t * 0.2) * 18;
  const side = clamp(g.x + 125, g.camX + Math.min(240, w * 0.4), g.camX + w - Math.min(250, w * 0.4));
  const b = {
    x: mix(anchor, side, s < 0 ? 0 : soft(s / 0.8)) + away * away * 230,
    y: 542 + Math.sin(beat * 1.4) * 3,
    tilt: Math.sin(beat * 1.1) * 0.008 - soft(away / 0.6) * 0.035,
    far: s < 0 ? 1 : 1 - soft(s / 0.7),
    pace: s < 0 ? 0 : soft(away / 0.7),
  };
  berths.set(g, b);
  return b;
}
/** The swell it floats on, between the hull and the pier. */
export function swell(c: Pen, x: number, w: number, floor: number, t: number) {
  const crest = (p: Path2D, y: number, k: number) => {
    p.moveTo(x, floor);
    for (let i = 0; i <= w; i += 12) p.lineTo(x + i, y + Math.sin((x + i) * 0.03 * k + t * 1.6 * k) * 2.2 + Math.sin((x + i) * 0.011 - t) * 1.6);
    p.lineTo(x + w, floor);
    p.closePath();
  };
  c.fillStyle = "#3f86a6";
  c.fill(path((p) => crest(p, floor - 13, 1)));
  c.fillStyle = "#17425f";
  c.fill(path((p) => crest(p, floor - 10.5, 1)));
  c.fillStyle = "#0e2c45";
  c.fill(path((p) => crest(p, floor - 5, 1.3)));
}
/** The top of the rail, in the ship's own units. */
const rail = (x: number) => (x < 56 ? -13 - 8 * ((x + 24) / 80) ** 2 * (x < -24 ? 1 : 0.2) : -13.2 - ((x - 56) / 56) ** 1.4 * 17);
/** Six places from the stern forward, and his own on top of the figurehead. World units, soles on the deck. */
export function seat(g: Run, i: number): V {
  const b = berths.get(g) ?? moor(g, 960, g.time), lx = i > 5 ? 115 : -84 + i * 34, ly = i > 5 ? -46 : rail(lx) + 3;
  return [b.x + (lx * Math.cos(b.tilt) - ly * Math.sin(b.tilt)) * SIZE, b.y + (lx * Math.sin(b.tilt) + ly * Math.cos(b.tilt)) * SIZE];
}

/** 1 while it lies out in the rain behind the fight, 0 once it is the thing to look at. */
let haze = 0;
const dimmed = new Map<string, string>();
/** Every colour of the ship goes through the night air first. */
function air(color: string) {
  const step = Math.round(haze * 12), key = color + step;
  if (!step) return color;
  let out = dimmed.get(key);
  if (!out) {
    const n = parseInt(color.slice(1), 16), k = (step / 12) * 0.62;
    dimmed.set(key, (out = `rgb(${Math.round(mix(n >> 16, 34, k))},${Math.round(mix((n >> 8) & 255, 46, k))},${Math.round(mix(n & 255, 84, k))})`));
  }
  return out;
}
const INK = "#120c16";
const live = (c: Pen, make: (p: Path2D) => void, fill: string, line = 0.9) => paint(c, path(make), air(fill), line, "", air(INK));
function sail(c: Pen, x: number, top: number, w: number, h: number, fat: number) {
  const cloth = path((p) => {
    p.moveTo(x - w, top);
    p.lineTo(x + w, top);
    p.quadraticCurveTo(x + w + fat, top + h * 0.5, x + w * 1.08, top + h);
    p.quadraticCurveTo(x + fat * 0.7, top + h - 5, x - w * 1.08, top + h);
    p.quadraticCurveTo(x - w + fat * 0.8, top + h * 0.5, x - w, top);
    p.closePath();
  });
  paint(c, cloth, air("#e4d8bd"), 0.9, "", air(INK));
  c.save();
  c.clip(cloth);
  c.fillStyle = air("#a99c92");
  c.fill(path((p) => { p.moveTo(x - w * 1.2, top); p.lineTo(x - w * 0.62, top); p.quadraticCurveTo(x - w * 0.55 + fat, top + h * 0.5, x - w * 0.7, top + h); p.lineTo(x - w * 1.3, top + h); }));
  c.fillStyle = air("#c9bca6");
  c.fillRect(x - w * 1.2, top, w * 2.6, 3);
  c.restore();
  live(c, (p) => p.roundRect(x - w - 4, top - 2, w * 2 + 8, 3, 1.4), "#6b4128", 0.7);
}
/** The skull in the straw hat. */
function jolly(c: Pen, x: number, y: number, k: number) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  for (const s of [-1, 1]) live(c, (p) => { poly(p, [[-15 * s, -9], [-13 * s, -12], [15 * s, 10], [13 * s, 13]]); puff(p, -15 * s, -11, 2.6); puff(p, 15 * s, 12, 2.6); }, "#fffaf0", 0.7);
  live(c, (p) => smooth(p, [[-9, -4], [0, -10], [9, -4], [8, 4], [4, 6], [4, 10], [-4, 10], [-4, 6], [-8, 4]]), "#fffaf0", 0.8);
  c.fillStyle = air(INK);
  c.fill(path((p) => { p.ellipse(-3.8, 0.6, 2.2, 2.6, 0, 0, 7); p.ellipse(3.8, 0.6, 2.2, 2.6, 0, 0, 7); }));
  live(c, (p) => smooth(p, [[-8, -5], [-7, -12], [0, -14], [7, -12], [8, -5]]), "#e8b13a", 0.8);
  c.fillStyle = air("#c22f2c");
  c.fillRect(-7.8, -8, 15.6, 3);
  live(c, (p) => p.ellipse(0, -4.6, 14, 2.4, 0, 0, 7), "#e8b13a", 0.8);
  c.restore();
}
/** Draws the ship, with `aboard` painting whoever is on deck behind its rail and `atBow` whoever sits on the lion. The pen is in world units. */
export function drawShip(c: Pen, b: Berth, t: number, aboard: () => void, atBow: () => void) {
  haze = b.far;
  const place = (draw: () => void) => {
    c.save();
    c.translate(b.x, b.y);
    c.rotate(b.tilt);
    c.scale(SIZE, SIZE);
    draw();
    c.restore();
  };
  const wave = Math.sin(t * 2.3), fat = 4 + b.pace * 9 + wave * 0.8;
  place(() => {
    for (const [x, top] of [[-52, -112], [22, -132]]) live(c, (p) => p.roundRect(x - 2, top, 4, -top - 6, 1), "#6b4128", 0.8);
    // Pennant, then canvas
    live(c, (p) => lick(p, 22, -129, Math.PI + Math.sin(t * 3) * 0.12, 24 + b.pace * 6, 4.4, Math.sin(t * 5) * 4, 0.3), "#c22f2c", 0.7);
    sail(c, -52, -108, 21, 44, fat * 0.8);
    sail(c, 22, -120, 32, 62, fat);
    jolly(c, 22 + fat * 0.75, -90, 1.15);
    live(c, (p) => { p.moveTo(50, -116); p.quadraticCurveTo(74 + fat, -72, 104, -38); p.quadraticCurveTo(72, -52, 62, -54); p.closePath(); }, "#cfc2a8", 0.8);
    // The cabin, with the tangerine trees on its roof
    live(c, (p) => { puff(p, -98, -44, 7); puff(p, -88, -47, 8); puff(p, -78, -43, 6.4); }, "#3f7a46", 0.8);
    c.fillStyle = air("#f08a2c");
    c.fill(path((p) => { puff(p, -96, -44, 1.6); puff(p, -87, -49, 1.6); puff(p, -80, -43, 1.6); }));
    live(c, (p) => poly(p, [[-108, -39], [-70, -37], [-71, -12], [-106, -14]]), "#8a5a34", 0.9);
    pool(c, -88, -26, 15, 12, "#ffc96a99");
    live(c, (p) => p.ellipse(-88, -26, 4, 4, 0, 0, 7), "#ffd98a", 0.8);
  });
  aboard();
  place(() => {
    const hull = path((p) => {
      p.moveTo(-112, -24);
      p.quadraticCurveTo(-60, -11, 0, -12);
      p.quadraticCurveTo(66, -10, 112, -31);
      p.quadraticCurveTo(104, 12, 72, 28);
      p.lineTo(-82, 28);
      p.quadraticCurveTo(-104, 8, -112, -24);
      p.closePath();
    });
    paint(c, hull, air("#7a4a2c"), 1, "", air(INK));
    c.save();
    c.clip(hull);
    c.fillStyle = air("#4a2a20");
    c.fill(path((p) => { p.moveTo(-120, 2); p.quadraticCurveTo(0, 14, 112, -4); p.lineTo(112, 40); p.lineTo(-120, 40); }));
    c.strokeStyle = air("#2c1716");
    c.lineWidth = 0.7;
    c.beginPath();
    for (const y of [-3, 5, 13, 21]) { c.moveTo(-116, y - 8); c.quadraticCurveTo(0, y + 6, 112, y - 14); }
    c.stroke();
    c.strokeStyle = air("#e0a33e");
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(-112, -22);
    c.quadraticCurveTo(-60, -9, 0, -10);
    c.quadraticCurveTo(66, -8, 112, -29);
    c.stroke();
    c.restore();
    for (const x of [-60, -24, 12, 46]) {
      live(c, (p) => p.ellipse(x, 1, 4.2, 4.2, 0, 0, 7), "#e0a33e", 0.7);
      c.fillStyle = air("#26121a");
      c.fill(path((p) => p.ellipse(x, 1, 2.6, 2.6, 0, 0, 7)));
    }
    // The figurehead: a lion, or a sunflower, depending on who you ask
    pool(c, 116, -36, 30, 30, "#ffd36a88");
    live(c, (p) => { for (let k = 0; k < 11; k++) { const a = (k / 11) * Math.PI * 2; lick(p, 116 + Math.cos(a) * 7, -36 + Math.sin(a) * 7, a, 13, 5, 0, 0.45); } }, "#e8792a", 0.9);
    live(c, (p) => puff(p, 116, -36, 9.4), "#f7d070", 0.9);
    c.fillStyle = air(INK);
    c.fill(path((p) => { p.ellipse(115, -38.4, 1.3, 1.9, 0, 0, 7); p.ellipse(121, -38.4, 1.2, 1.9, 0, 0, 7); poly(p, [[117, -35.4], [120.6, -35.4], [118.8, -33.4]]); }));
    c.strokeStyle = air(INK);
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(113, -32.4);
    c.quadraticCurveTo(118, -28.6, 122.4, -32.6);
    c.stroke();
    if (b.pace > 0.02) {
      const k = b.pace;
      cloud(c, [0, 1, 2, 3, 4].map((i) => [-84 - i * 17 * k, 6 - (i % 2) * 3, (9 - i * 1.3) * k] as const), 0.9);
      cloud(c, [0, 1, 2].map((i) => [84 + i * 9, 5 - i * 5 - Math.abs(Math.sin(t * 9 + i)) * 3, (7.5 - i * 1.8) * k] as const), 0.9);
    }
  });
  atBow();
}
