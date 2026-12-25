import type { Pen } from "../cel";
import type { Run } from "./run";
import { COLS, TILE, world } from "./world";
import { inkMarks, lettersShown, type Shot, type Speaker, type Telling } from "./tale";

/* The story's pictures: a bell, a cartographer, a clerk with a bell for a head, and the water. */

const TAU = Math.PI * 2;
const S = Math.sin;
const NIGHT = "#0b0e1f", BONE = "#e9e2d0", INK = "#1b2350", LAMP = "#ffb454", HOT = "#ff6a2e", BRASS = "#8d6f3c";
const unit = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => { const u = unit(n); return u * u * (3 - 2 * u); };
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const rnd = (n: number) => { const v = S(n * 127.1) * 43758.5453; return v - Math.floor(v); };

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
function at(c: Pen, x: number, y: number, d: string, color: string) {
  c.save();
  c.translate(x, y);
  fill(c, d, color);
  c.restore();
}
function glow(c: Pen, x: number, y: number, r: number, color: string, a = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color + "00");
  c.save();
  c.globalAlpha *= unit(a);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}
function wash(c: Pen, w: number, h: number, stops: string[]) {
  const g = c.createLinearGradient(0, 0, 0, h);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  c.fillStyle = g;
  c.fillRect(-w, -h * 0.2, w * 3, h * 1.4);
}
type V = [number, number];
/** A limb with an elbow, wide at the shoulder and narrow at the wrist. */
function limb(c: Pen, a: V, b: V, e: V, w: number, color: string) {
  seg(c, ...a, ...b, color, w);
  seg(c, ...b, ...e, color, w * 0.76);
}
/** Where the elbow goes when the hand must be at `e`. */
function elbow(a: V, e: V, l1: number, l2: number, side: number): V {
  const dx = e[0] - a[0], dy = e[1] - a[1];
  const d = Math.max(1, Math.min(l1 + l2 - 0.1, Math.hypot(dx, dy)));
  const k = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const turn = Math.atan2(dy, dx) + side * k;
  return [a[0] + Math.cos(turn) * l1, a[1] + S(turn) * l1];
}

// ---------------------------------------------------------------- Orsa Vell
type Tones = { skin: string; shade: string; hair: string; hairDark: string; coat: string; coatLit: string; scarf: string; dark: string; lens: string };
const FLESH: Tones = { skin: "#b47d5c", shade: "#8a5744", hair: "#dcd9e4", hairDark: "#9a98b4", coat: "#28325f", coatLit: "#3d4b86", scarf: "#cf8431", dark: "#141531", lens: "#ffd98a" };
const INKED: Tones = { skin: "#aab8ff", shade: "#7484da", hair: "#e4e9ff", hairDark: "#8d9bea", coat: "#2a3aa0", coatLit: "#4b60d6", scarf: "#6f86ff", dark: "#0c1140", lens: "#ffffff" };
const blinkAt = (t: number) => { const u = t % 3.7; return u < 0.13 ? S((u / 0.13) * Math.PI) : 0; };

/** Head and collar, about 100 tall. The neck is at the origin and she faces right. */
function orsaHead(c: Pen, t: number, talk: number, tone: Tones, look = 0) {
  // The braid hangs behind and lags the head
  for (let i = 0; i < 7; i++) {
    const r = 8.6 - i * 0.7;
    disc(c, -24 - i * 1.4 + S(t * 1.3 - i * 0.45) * i * 0.8, -30 + i * 10.5, r, r * 0.86, i % 2 ? tone.hair : tone.hairDark);
  }
  fill(c, "M-15,8 L-12,-24 L14,-22 L16,8 Z", tone.shade);
  c.save();
  c.rotate(S(t * 0.9) * 0.022 + look * 0.06);
  fill(c, "M-32,-52 C-38,-86 -10,-104 14,-98 C34,-94 38,-74 33,-58 L20,-30 L-20,-22 C-29,-32 -31,-42 -32,-52 Z", tone.hairDark);
  fill(c, "M-17,-62 C-16,-84 8,-90 24,-80 C32,-72 32,-60 32,-54 L38,-43 C39,-40 36,-39 33,-39 L32,-25 C30,-14 18,-10 8,-14 C-6,-19 -16,-34 -17,-62 Z", tone.skin);
  fill(c, "M-17,-62 C-16,-34 -6,-19 8,-14 C12,-12 18,-12 22,-13 C10,-22 0,-36 -2,-60 Z", tone.shade);
  // Hair pulled back tight, with one loose strand
  fill(c, "M-32,-50 C-38,-90 -8,-106 16,-99 C32,-94 36,-84 31,-75 C16,-86 -2,-80 -8,-60 C-10,-50 -14,-44 -20,-40 C-26,-38 -31,-42 -32,-50 Z", tone.hair);
  line(c, "M-28,-58 C-26,-80 -6,-94 14,-92 M-22,-50 C-20,-70 -6,-84 8,-86", tone.hairDark, 1.6);
  line(c, "M20,-88 C29,-80 27,-70 32,-64", tone.hair, 2.4);
  disc(c, -13, -48, 5.4, 8, tone.skin);
  line(c, "M-14,-52 C-9,-52 -10,-46 -13,-44", tone.shade, 1.5);
  const shut = blinkAt(t);
  for (const [x, r] of [[8, 5.2], [26, 4.2]] as const) {
    disc(c, x, -50, r, 4.4 * (1 - shut * 0.92), "#fbf7ee");
    if (shut < 0.6) disc(c, x + 1.2 + look * 1.6, -49.6, 2.5, 2.9, tone.dark);
  }
  line(c, "M2,-52 Q8,-58 14,-52 M21,-52 Q26,-58 31,-52", tone.dark, 1.9);
  line(c, "M0,-62 Q8,-67 15,-63 M22,-63 Q28,-66 32,-62", tone.hairDark, 2.8);
  // A surveyor's lens on a wire, over the near eye
  c.strokeStyle = BRASS;
  c.lineWidth = 2.6;
  c.beginPath();
  c.arc(8, -50, 11, 0, TAU);
  c.stroke();
  line(c, "M-3,-52 L-14,-57", BRASS, 2);
  c.save();
  c.globalAlpha *= 0.4 + 0.2 * S(t * 0.8);
  line(c, "M2,-55 L8,-59", tone.lens, 3);
  c.restore();
  line(c, "M33,-44 L36,-40 L31,-38", tone.shade, 1.6);
  line(c, "M15,-34 Q13,-28 16,-23", tone.shade, 1.4);
  c.save();
  c.globalAlpha *= 0.55;
  fill(c, "M-3,-36 q5,-4 8,0 q-1,4 -5,4 q-4,0 -3,-4 Z", INK);
  c.restore();
  const open = talk ? 0.8 + 3.6 * Math.abs(S(t * 11) * S(t * 6.3 + 1)) : 0;
  if (open > 1) disc(c, 24, -26, 6, open, "#4d1b22");
  else line(c, "M17,-26 Q24,-23.5 30,-27", tone.dark, 1.9);
  c.restore();
  fill(c, "M-25,12 L-19,-13 C-6,-3 8,-3 19,-13 L26,12 Z", tone.scarf);
  line(c, "M-20,-4 C-6,6 10,5 21,-4", tone.dark, 1.4);
}

/** Shoulders to hips, for a desk, a boat or the ink figure. The hips are at the origin. */
function orsaBust(c: Pen, t: number, talk: number, tone: Tones, hand: V, prop?: (c: Pen) => void, look = 0) {
  const breath = S(t * 1.7) * 0.7;
  const far: V = [-9, -31 - breath], near: V = [9, -31 - breath], rest: V = [2, -7];
  limb(c, near, elbow(near, rest, 15, 14, 1), rest, 7, tone.dark);
  fill(c, "M-13,2 C-15,-14 -16,-28 -11,-35 C-4,-39 6,-39 12,-34 C16,-26 13,-12 14,2 Z", tone.coat);
  fill(c, "M4,2 C7,-10 6,-26 2,-37 C8,-38 12,-35 12,-34 C16,-26 13,-12 14,2 Z", tone.coatLit);
  line(c, "M-12,-9 L14,-9", tone.scarf, 2.2);
  c.save();
  c.translate(0, -37 - breath);
  c.scale(0.28, 0.28);
  orsaHead(c, t, talk, tone, look);
  c.restore();
  const el = elbow(far, hand, 16, 16, 1);
  c.save();
  c.globalAlpha *= 0.5;
  limb(c, far, el, hand, 9.4, tone.dark);
  c.restore();
  limb(c, far, el, hand, 7.4, tone.coatLit);
  disc(c, hand[0], hand[1], 3.1, 2.8, tone.skin);
  c.save();
  c.translate(...hand);
  prop?.(c);
  c.restore();
}
const pen = (c: Pen) => { line(c, "M0,2 L-6,-15", BONE, 1.7); line(c, "M0,2 L1.8,6", "#0a0c1c", 1.4); };

/** Orsa as a drawing that climbs out of its own puddle. */
export function drawInkOrsa(c: Pen, g: Run, reduce: boolean) {
  const tale = g.tale;
  if (!tale) return;
  const t = tale.total, beat = tale.scene.beats[tale.beat];
  const solid = (x: number, y: number) => world.grid.solid[Math.floor(y / TILE) * COLS + Math.floor(x / TILE)] === 1;
  const footing = (x: number) => [-20, 20].every((d) => (solid(x + d, g.y + 6) && !solid(x + d, g.y - 6) && !solid(x + d, g.y - 70))
    || g.platforms.some((p) => Math.abs(p.y - g.y) < 3 && x + d > p.x && x + d < p.x + p.w));
  // Out of the way of whatever else is standing here
  const crowded = (x: number) => Number([...world.items, ...inkMarks].some((i) => Math.abs(i.x - x) < 78 && Math.abs(i.y - g.y) < 90));
  const x = [96, 74, -96, -74].map((d) => g.x + d * g.face).filter(footing)
    .sort((a, b) => crowded(a) - crowded(b))[0];
  if (x === undefined) return;
  const up = reduce ? 1 : ease(t / 0.7), time = reduce ? 0 : t;
  c.save();
  c.translate(x, g.y);
  glow(c, 0, -40, 96, "#6f86ff", 0.34 * up);
  disc(c, 0, 1, 34 * up, 5, "#0c1140");
  disc(c, 5, 1, 21 * up, 3, "#2a3aa0");
  c.beginPath();
  c.rect(-90, -130, 180, 131);
  c.clip();
  c.translate(0, (1 - up) * 96);
  c.scale((Math.sign(g.x - x) || 1) * 1.06, 1.06);
  // The coat never quite becomes cloth. It runs back down into the puddle.
  c.fillStyle = INKED.coat;
  c.beginPath();
  c.moveTo(-12, -44);
  c.bezierCurveTo(-18, -28, -21, -12, -26, 2);
  for (let i = 0; i <= 8; i++) c.lineTo(-26 + i * 6.4, 2 + S(time * 3 + i * 1.7) * 2.4);
  c.bezierCurveTo(20, -14, 15, -30, 13, -44);
  c.fill();
  line(c, "M-4,-42 C-7,-26 -8,-12 -11,1 M6,-42 C8,-26 9,-12 12,1", INKED.coatLit, 1.8);
  for (let i = 0; i < 5; i++) {
    const u = (time * 0.42 + rnd(i + 3)) % 1;
    c.globalAlpha = 1 - u;
    disc(c, -20 + i * 10, -34 + u * 34, 1.7, 3.4, "#4b60d6");
  }
  c.globalAlpha = 1;
  c.translate(0, -44);
  const speaking = beat.who === "orsa" && lettersShown(tale, reduce) < beat.text.length;
  orsaBust(c, time, speaking ? 1 : 0, INKED, speaking ? [25 + S(time * 3.1) * 3, -25 + S(time * 4.3) * 5] : [17, -10 + S(time * 1.6)], pen);
  c.restore();
}

// ---------------------------------------------------------------- The Tallyman
function tallyHead(c: Pen, t: number, talk: number) {
  for (let i = -4; i <= 4; i++) {
    c.save();
    c.translate(i * 9, 8);
    c.rotate(i * 0.17 + S(t * 1.4 + i) * 0.035);
    fill(c, "M-9,-16 L9,-14 L11,34 L-10,36 Z", i % 2 ? "#c9bc9c" : "#aa9c7e");
    line(c, "M-6,-6 L7,-5 M-6,2 L6,3 M-6,10 L7,11 M-6,18 L4,19", "#4b3f4a", 1.2);
    c.restore();
  }
  c.save();
  c.translate(0, -12);
  c.rotate(S(t * 0.8) * 0.03 + (talk ? S(t * 7) * 0.012 : 0));
  fill(c, "M-10,-92 C-10,-104 10,-104 10,-92 L7,-84 L-7,-84 Z", "#5f4826");
  fill(c, "M-15,-86 C-34,-78 -31,-42 -39,-18 L-47,-2 L47,-2 L39,-18 C31,-42 34,-78 15,-86 Z", BRASS);
  fill(c, "M-15,-86 C-34,-78 -31,-42 -39,-18 L-47,-2 L-16,-2 C-14,-32 -18,-66 -4,-86 Z", "#5a4223");
  fill(c, "M20,-82 C28,-70 25,-42 31,-20 L35,-8 L42,-10 L39,-18 C31,-42 34,-78 20,-82 Z", "#dcb469");
  line(c, "M-34,-28 Q0,-20 34,-28 M-39,-12 Q0,-4 39,-12", "#3c2a17", 2.4);
  line(c, "M-26,-72 L-20,-58 L-25,-48 M30,-6 L25,-19", "#3c2a17", 1.7);
  // One slit. The light behind it flickers as he speaks.
  const lit = 0.72 + (talk ? 0.28 * Math.abs(S(t * 12)) : 0.1 * S(t * 2));
  glow(c, 6, -48, 48, LAMP, lit * 0.7);
  fill(c, "M-22,-53 Q6,-61 33,-52 L32,-46 Q6,-53 -21,-46 Z", "#160d10");
  c.globalAlpha *= lit;
  fill(c, "M-15,-52 Q8,-58 29,-51 L28,-48 Q8,-54 -14,-48.5 Z", "#ffe0a0");
  c.restore();
}

/** A speaker's face for the dialogue box, in a square canvas of side `size`. */
export function drawPortrait(c: Pen, who: Speaker, size: number, t: number, talk: boolean) {
  const her = who === "orsa";
  c.save();
  c.scale(size / 132, size / 132);
  const bg = c.createLinearGradient(0, 0, 0, 132);
  bg.addColorStop(0, her ? "#2b3670" : "#33251f");
  bg.addColorStop(1, her ? "#10142e" : "#120c12");
  c.fillStyle = bg;
  c.fillRect(0, 0, 132, 132);
  // Her chart, or his ledger, faint behind the head
  c.save();
  c.globalAlpha = 0.2;
  if (her) line(c, "M-4,30 C30,18 38,52 74,38 S120,20 140,44 M-4,58 C24,44 50,78 82,62 S120,52 140,72 M96,-4 L104,140", BONE, 1.4);
  else for (let i = 0; i < 50; i++) at4(c, 8 + (i % 5) * 26, 12 + Math.floor(i / 5) * 13);
  c.restore();
  if (her) {
    fill(c, "M4,136 C10,108 34,99 58,98 C88,97 116,106 128,136 Z", FLESH.coat);
    fill(c, "M80,136 C84,118 82,106 76,99 C98,100 118,110 128,136 Z", FLESH.coatLit);
    c.translate(60, 110 + S(t * 1.7) * 0.8);
    c.scale(0.95, 0.95);
    orsaHead(c, t, talk ? 1 : 0, FLESH);
  } else {
    fill(c, "M2,136 C10,104 40,96 66,96 C94,96 122,104 130,136 Z", "#2a2030");
    c.translate(66, 118 + S(t * 1.1));
    tallyHead(c, t, talk ? 1 : 0);
  }
  c.restore();
}
/** Four strokes and one across. */
function at4(c: Pen, x: number, y: number) {
  c.save();
  c.translate(x, y);
  line(c, "M0,0 v8 M4,0 v8 M8,0 v8 M12,0 v8 M-3,7 l19,-6", BONE, 1.3);
  c.restore();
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
  fill(c, "M-13,-18 L11.5,-19.5 L14,16 L4,18.5 L-1,14.5 L-12,17.5 Z", read ? "#8d8879" : BONE);
  c.globalAlpha = read ? 0.45 : 1;
  line(c, "M-8,-11 L8,-12 M-8,-5 L9,-6 M-8,1 L5,0 M-8,7 L7,6", INK, 1.5);
  disc(c, 0, -20, 2.6, 2.6, LAMP);
  c.restore();
}

// ---------------------------------------------------------------- Pieces of the paintings
function bell(c: Pen, x: number, y: number, k: number, swing: number, t: number) {
  c.save();
  c.translate(x, y);
  c.rotate(swing);
  c.scale(k, k);
  line(c, "M0,-14 L0,6", "#241b26", 13);
  // The clapper lags and shows below the lip
  c.save();
  c.translate(0, 60);
  c.rotate(-swing * 1.8);
  line(c, "M0,0 L0,112", "#1a141d", 9);
  disc(c, 0, 118, 15, 17, "#2b2129");
  c.restore();
  const body = c.createLinearGradient(-92, 0, 92, 0);
  for (const [o, col] of [[0, "#15131f"], [0.34, "#38323a"], [0.7, "#7d6440"], [0.88, "#d9b06a"], [1, "#6b5030"]] as const) body.addColorStop(o, col);
  fill(c, "M-24,2 C-62,8 -56,72 -70,116 C-76,136 -92,146 -98,162 C-40,178 40,178 98,162 C92,146 76,136 70,116 C56,72 62,8 24,2 C14,-6 -14,-6 -24,2 Z", body);
  line(c, "M-55,38 Q0,48 55,38 M-68,110 Q0,126 68,110 M-77,130 Q0,147 77,130", "#0f0d18", 3.4);
  line(c, "M-55,42 Q0,52 55,42", "#c79c58", 1);
  // Tally strokes cut into the band
  for (let i = -1.5; i <= 1.5; i++) {
    c.save();
    c.translate(i * 25 - 7, 70 - i * i * 1.4);
    line(c, "M0,0 v22 M4.6,0 v22 M9.2,0 v22 M13.8,0 v22 M-3,17 L17,5", "#17131f", 1.9);
    c.restore();
  }
  line(c, "M34,158 L26,134 L36,118 L30,102", "#0f0d18", 2.4);
  line(c, "M45,20 Q56,40 56,60 Q58,84 65,102", "#ffdf9f", 1.6);
  c.restore();
  if (Math.abs(swing) > 0.02 && t) glow(c, x, y + 110 * k, 210 * k, LAMP, 0.1 + 0.06 * S(t * 9));
}
function chain(c: Pen, x: number, y0: number, y1: number, k: number, sway = 0, color = "#3d3b52") {
  const step = 19 * k, n = Math.ceil((y1 - y0) / step);
  c.strokeStyle = color;
  c.lineWidth = 4.4 * k;
  for (let i = 0; i < n; i++) {
    c.beginPath();
    c.ellipse(x + S(i * 0.35) * sway * (i / n), y1 - i * step, (i % 2 ? 2.4 : 6.6) * k, 12 * k, 0, 0, TAU);
    c.stroke();
  }
}
/** A cell with somebody in it, or an open door. */
function cell(c: Pen, x: number, y: number, k: number, t: number, seed: number, open: boolean) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  fill(c, "M-34,34 L-34,-18 C-34,-46 34,-46 34,-18 L34,34 Z", "#0a0b18");
  fill(c, "M-28,30 L-28,-16 C-28,-39 28,-39 28,-16 L28,30 Z", open ? "#e9a24c" : "#6b4230");
  if (!open) {
    glow(c, 0, 0, 40, LAMP, 0.36 + 0.06 * S(t * 5 + seed));
    c.save();
    c.translate(S(seed * 9) * 7, 30);
    c.rotate(S(t * 0.9 + seed) * 0.05);
    fill(c, "M-13,0 C-14,-20 -8,-26 0,-27 C9,-26 14,-18 13,0 Z", "#0d0c18");
    disc(c, 1 + S(t * 0.7 + seed) * 2, -31, 7, 7.6, "#0d0c18");
    c.restore();
    line(c, "M-22,-24 L-22,30 M-11,-31 L-11,30 M0,-33 L0,30 M11,-31 L11,30 M22,-24 L22,30 M-28,-2 L28,-2", "#1a1c33", 3.4);
  } else {
    glow(c, 0, 8, 74, LAMP, 0.4);
    fill(c, "M28,30 L28,-17 L52,-25 L52,40 Z", "#1a1c33");
    line(c, "M34,-16 L34,30 M40,-18 L40,33 M46,-20 L46,36", "#4a4c70", 2);
  }
  line(c, "M-34,34 L-34,-18 C-34,-46 34,-46 34,-18 L34,34", "#565a80", 2.4);
  c.restore();
}
/** The Undertow. Dark at the bottom of the world, or lit from inside once it has been through the furnaces. */
function water(c: Pen, w: number, y: number, h: number, t: number, hot = false, faces = 0) {
  for (let l = 0; l < 3; l++) {
    const top = y + l * 26, g = c.createLinearGradient(0, top, 0, Math.max(top + 1, h));
    g.addColorStop(0, hot ? ["#6b1f2b", "#b8371f", "#ff7a33"][l] : ["#1d3158", "#142449", "#0c1833"][l]);
    g.addColorStop(1, hot ? "#2a0a18" : "#050814");
    const crest = () => {
      for (let x = -60; x <= w + 60; x += 14) c.lineTo(x, top + S(x * 0.012 + t * (0.7 + l * 0.3) + l * 2) * 8 + S(x * 0.031 - t * 1.1 + l) * 4);
    };
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-60, h * 1.2);
    crest();
    c.lineTo(w + 60, h * 1.2);
    c.fill();
    c.strokeStyle = hot ? "#ffbf78" : "#8fb3d8";
    c.globalAlpha = 0.5 - l * 0.13;
    c.lineWidth = 1.6;
    c.beginPath();
    crest();
    c.stroke();
    c.globalAlpha = 1;
  }
  // Those who drowned drift just under the surface, always looking up
  if (faces)
    for (let i = 0; i < 9; i++) {
      const near = i % 3, k = 0.8 + near * 0.28 + rnd(i * 3) * 0.2;
      c.save();
      c.globalAlpha = faces * (0.5 + near * 0.18);
      c.translate(((i + 0.5) / 9) * w + S(t * 0.4 + i * 2) * 14, y + 58 + near * 34 + S(t * 0.8 + i * 1.7) * 9);
      c.rotate(S(t * 0.6 + i) * 0.14);
      c.scale(k, k);
      fill(c, "M-17,74 C-26,30 -16,4 0,-20 C17,4 27,30 18,74 C8,64 -8,64 -17,74 Z", hot ? "#3a0d1c" : "#070d20");
      fill(c, "M-9,-3 C-9,-16 9,-16 9,-3 C9,8 4,15 0,15 C-4,15 -9,8 -9,-3 Z", hot ? "#ffd3a0" : "#9db4d6");
      disc(c, -3.4, -3, 2.1, 3.2, "#1a0b18");
      disc(c, 3.4, -3, 2.1, 3.2, "#1a0b18");
      disc(c, 0, 7, 1.8, 2.6 + S(t * 1.6 + i) * 0.6, "#1a0b18");
      c.restore();
    }
}
function motes(c: Pen, w: number, h: number, t: number, color: string, up = 1) {
  c.fillStyle = color;
  for (let i = 0; i < 26; i++) {
    const u = (t * (0.03 + rnd(i) * 0.05) + rnd(i + 40)) % 1, r = 0.8 + rnd(i + 9) * 1.6;
    c.globalAlpha = S(u * Math.PI) * 0.6;
    c.fillRect(rnd(i + 70) * w + S(t + i) * 9, up > 0 ? h * (1 - u) : h * u, r, r);
  }
  c.globalAlpha = 1;
}
/** Walls on both sides, `inset` deep. Stack two for something near and something far. */
function rock(c: Pen, w: number, h: number, inset: number, color: string, seed: number) {
  c.fillStyle = color;
  for (const side of [-1, 1]) {
    const edge = side < 0 ? -80 : w + 80;
    c.beginPath();
    c.moveTo(edge, -60);
    for (let i = -1; i * 46 < h + 92; i++) {
      const x = inset + (rnd(i + seed + side * 5) - 0.5) * 30;
      c.lineTo(side < 0 ? x : w - x, i * 46);
    }
    c.lineTo(edge, h + 60);
    c.fill();
  }
}
function lamp(c: Pen, x: number, y: number, t: number, k = 1) {
  glow(c, x, y, 220 * k, LAMP, 0.38 + 0.03 * S(t * 7) + 0.025 * S(t * 13.7));
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  line(c, "M-7,12 L7,12 M-6,12 L-5,-9 M6,12 L5,-9 M-6,-9 L6,-9 M0,-9 C-7,-20 7,-20 0,-9", "#241c26", 2.6);
  fill(c, "M0,-7 C5,0 4,9 0,10 C-4,9 -5,0 0,-7 Z", "#ffe5a8");
  c.restore();
}
/** A line that is still being drawn. `long` is its rough length. */
function drawn(c: Pen, d: string, long: number, u: number, color: string, w: number) {
  c.save();
  c.setLineDash([long]);
  c.lineDashOffset = long * (1 - unit(u));
  line(c, d, color, w);
  c.restore();
}
/** A table in a cell, with the map growing as she draws. */
function desk({ c, w, h, u, t, cx }: Frame, barred: boolean) {
  wash(c, w, h, ["#0d1022", "#1f2144", "#2c2030"]);
  for (let y = 0; y < 9; y++) for (let x = -1; x < w / 74 + 1; x++) {
    c.fillStyle = rnd(x * 7 + y * 13) > 0.5 ? "#ffffff08" : "#0000001c";
    c.fillRect(x * 74 + (y % 2) * 37, y * 40, 71, 37);
  }
  // Maps pinned over every wall she has
  for (let i = 0; i < 5; i++) {
    c.save();
    c.translate(cx + (i - 2) * 112 + 14, 96 + rnd(i) * 40);
    c.rotate((rnd(i + 5) - 0.5) * 0.2 + S(t * 0.7 + i) * 0.008);
    fill(c, "M-36,-27 L36,-27 L36,27 L-36,27 Z", "#8c8370");
    line(c, "M-26,-14 L-4,-14 L-4,6 L18,6 M-4,-4 L24,-4 L24,-17 M-26,15 L8,15", INK, 2);
    c.restore();
  }
  if (barred) for (let i = -9; i <= 9; i++) seg(c, cx + i * 54, -20, cx + i * 54, 64, "#070812", 7);
  lamp(c, cx + 88, 296, t, 1.3);
  c.save();
  c.translate(cx - 34, 326);
  c.scale(2.5, 2.5);
  orsaBust(c, t, 0, FLESH, [22 + S(t * 2.6) * 4, -7 + S(t * 5.2) * 1.2], pen, 0.4);
  c.restore();
  c.fillStyle = "#1c1216";
  c.fillRect(cx - 184, 330, 18, 240);
  c.fillRect(cx + 166, 330, 18, 240);
  c.fillStyle = "#37241f";
  c.fillRect(cx - 210, 318, 420, 20);
  c.fillStyle = "#7d563c";
  c.fillRect(cx - 210, 315, 420, 5);
  // The sheet hangs over the edge, and the line she is drawing runs down it
  c.save();
  c.translate(cx + 14, 313);
  fill(c, "M-66,0 L70,0 L66,150 L-60,158 Z", BONE);
  drawn(c, "M30,4 L30,24 L-34,24 L-34,46 L18,46 L18,68 L-22,68 L-22,90 L38,90 L38,140", 400, u / 6, INK, 3);
  c.restore();
}
/** Floors of the prison in section, going down into the dark. */
function section(c: Pen, cx: number, y: number, t: number, k: number, floors: number) {
  for (let i = 0; i < floors; i++) {
    const half = (122 - i * 7) * k, top = y + i * 50 * k;
    c.fillStyle = "#1d2140";
    c.fillRect(cx - half, top, half * 2, 44 * k);
    c.fillStyle = "#414873";
    c.fillRect(cx - half, top, half * 2, 3 * k);
    for (let j = 0; j < 5; j++) {
      const x = cx + ((j - 2) * half * 1.7) / 5, lit = rnd(i * 5 + j) > 0.25;
      c.fillStyle = lit ? "#d98a3e" : "#0b0d1d";
      c.globalAlpha = lit ? 0.75 + 0.2 * S(t * 3 + i * 3 + j * 7) : 1;
      c.fillRect(x - 7 * k, top + 15 * k, 14 * k, 21 * k);
      c.globalAlpha = 1;
      c.fillStyle = "#1d2140";
      for (let b = 0; b < 3; b++) c.fillRect(x + (-4 + b * 4 - 0.7) * k, top + 15 * k, 1.5 * k, 21 * k);
    }
  }
}

type Frame = { c: Pen; w: number; h: number; u: number; t: number; k: number; cx: number };
const paintings: Record<Shot, (f: Frame) => void> = {
  prison({ c, w, h, t, u, k, cx }) {
    wash(c, w, h, ["#26234d", "#a86a66", "#17305a", "#0a1631", NIGHT]);
    c.save();
    // The view sinks past floor after floor
    c.translate(0, 70 - ease(u / 6) * 150);
    disc(c, cx + 104 * k, 66, 19, 19, "#ffe6c0");
    glow(c, cx + 104 * k, 66, 130, "#ffb98a", 0.5);
    c.save();
    c.translate(cx, 150);
    c.scale(k * 1.3, k * 1.3);
    fill(c, "M-78,8 L-66,-10 L-66,-50 L-52,-50 L-52,-76 L-40,-90 L-28,-76 L-28,-58 L-14,-58 L-14,-98 L0,-118 L14,-98 L14,-58 L30,-58 L30,-72 L42,-86 L54,-72 L54,-46 L68,-46 L68,-10 L80,8 Z", "#171833");
    for (let i = 0; i < 6; i++) disc(c, -46 + i * 19, -32 - (i % 2) * 14, 2, 3.4, LAMP);
    c.restore();
    const sea = c.createLinearGradient(0, 150, 0, h + 80);
    sea.addColorStop(0, "#2f5f8c");
    sea.addColorStop(0.35, "#12284e");
    sea.addColorStop(1, "#060a18");
    c.fillStyle = sea;
    c.beginPath();
    c.moveTo(-40, h * 1.5);
    for (let x = -40; x <= w + 40; x += 12) c.lineTo(x, 150 + S(x * 0.03 + t * 1.2) * 3);
    c.lineTo(w + 40, h * 1.5);
    c.fill();
    section(c, cx, 160, t, k, 9);
    c.restore();
    motes(c, w, h, t, "#a9cbe8");
  },
  bell({ c, w, h, t, k, cx }) {
    wash(c, w, h, ["#0a0c1b", "#1d2348", "#0a0d1e"]);
    glow(c, cx + 70, 200, 300, "#6a6fc4", 0.4);
    rock(c, w, h, w * 0.16, "#11142a", 3);
    chain(c, cx, -20, 86, 1.3 * k);
    bell(c, cx, 92, 1.34 * k, S(t * 0.7) * 0.015, t);
    rock(c, w, h, w * 0.05, "#05060f", 11);
    motes(c, w, h, t, "#c9c3e8", -1);
  },
  weights({ c, w, h, t, u, k, cx }) {
    wash(c, w, h, ["#0b0d1e", "#22254a", "#0c0e20"]);
    rock(c, w, h, w * 0.08, "#101226", 21);
    chain(c, cx, -40, h + 40, 1.5 * k, 0, "#5a5878");
    for (let i = 0; i < 8; i++) {
      const y = 50 + i * 92 - ease(u / 6) * 90, x = cx + (i % 2 ? 78 : -78) * k;
      seg(c, cx, y - 40, x, y - 40 * k, "#5a5878", 4);
      cell(c, x, y, k, t, i + 1, false);
    }
  },
  undertow({ c, w, h, t, u, k, cx }) {
    wash(c, w, h, ["#0c0f22", "#1b2850", "#0a1024"]);
    // The last stairwell in the prison, seen from the landing below the door
    glow(c, cx, 70, 190, LAMP, 0.5);
    c.save();
    c.translate(cx, 98);
    c.scale(k, k);
    fill(c, "M-40,0 L-40,-46 C-40,-88 40,-88 40,-46 L40,0 Z", "#e0a052");
    line(c, "M-40,0 L-40,-46 C-40,-88 40,-88 40,-46 L40,0", "#5a6194", 5);
    c.restore();
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i % 2 ? "#2f3460" : "#272c52";
      c.fillRect(cx - 150 * k, 98 + i * (20 + i * 1.6), 300 * k, 60);
      c.fillStyle = "#6a72a8";
      c.fillRect(cx - 150 * k, 98 + i * (20 + i * 1.6), 300 * k, 2.5);
    }
    rock(c, w, h, w / 2 - 92 * k, "#161a36", 13);
    rock(c, w, h, w / 2 - 150 * k, "#0b0d1e", 17);
    water(c, w, mix(390, 214, ease(u / 5.4)), h, t, false, ease((u - 1.6) / 2.5));
  },
  desk: (f) => desk(f, false),
  alarm({ c, w, h, t, u, k, cx }) {
    const beat = 0.5 + 0.5 * S(t * 6);
    wash(c, w, h, ["#1b0b18", "#4a1424", "#1a0a18"]);
    section(c, cx, 20, t, 1.35 * k, 8);
    glow(c, cx, 180, 420, "#ff2f45", 0.24 + 0.34 * beat);
    // A horn on the wall, shaking
    c.save();
    c.translate(cx - 40 * k + S(t * 60) * 1.8, 200);
    c.scale(1.9 * k, 1.9 * k);
    fill(c, "M-20,-24 L18,-24 L18,24 L-20,24 Z", "#0e0a14");
    fill(c, "M14,-9 L56,-34 C64,-14 64,14 56,34 L14,9 Z", "#a63a32");
    fill(c, "M54,-34 C66,-14 66,14 54,34 C47,14 47,-14 54,-34 Z", "#ef8a66");
    disc(c, -1, 0, 6, 6, beat > 0.5 ? "#ffd9a0" : "#5a2a2a");
    c.restore();
    for (let i = 0; i < 3; i++) {
      const r = 20 + ((u * 0.9 + i / 3) % 1) * 260;
      c.strokeStyle = "#ff9a80";
      c.globalAlpha = unit(1 - r / 280) * 0.7;
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(cx + 60 * k, 200, r, -0.7, 0.7);
      c.stroke();
    }
    c.globalAlpha = 1;
  },
  toll({ c, w, h, t, u, k, cx }) {
    wash(c, w, h, ["#0b0c1a", "#3a2632", "#0c0c1a"]);
    rock(c, w, h, w * 0.12, "#14121f", 3);
    for (let i = 0; i < 4; i++) {
      const r = u * 210 - i * 120;
      if (r < 10) continue;
      c.strokeStyle = LAMP;
      c.globalAlpha = unit(1 - r / 640) * 0.5;
      c.lineWidth = 5;
      c.beginPath();
      c.arc(cx, 250, r, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
    chain(c, cx, -20, 82, 1.3 * k, 6);
    bell(c, cx, 86, 1.34 * k, S(u * 2.3 + 0.5) * 0.34 * Math.exp(-u * 0.07), t);
    for (let i = 0; i < 16; i++)
      at(c, rnd(i + 20) * w, ((u * (190 + rnd(i) * 160) + rnd(i + 5) * 600) % 640) - 40, "M-5,-3 L3,-5 L6,2 L-1,6 Z", "#6a5760");
    rock(c, w, h, w * 0.04, "#06060e", 11);
  },
  climbing({ c, w, h, t, u, k, cx }) {
    wash(c, w, h, ["#10142c", "#222c5e", "#0a1026"]);
    for (let r = 0; r < 4; r++) for (const s of [-1, 1]) cell(c, cx + s * 80 * k, 74 + r * 106 * k, 1.15 * k, t, r * 2 + s + 2, false);
    rock(c, w, h, w * 0.04, "#070912", 31);
    water(c, w, mix(440, 214, ease(u / 6)), h, t, false, 1);
    motes(c, w, h, t, "#9db4d6");
  },
  upward({ c, w, h, t, u, k, cx }) {
    wash(c, w, h, ["#8a6a78", "#2d3264", "#0c0f22"]);
    glow(c, cx, -10, 320, "#ffd9a0", 0.75);
    rock(c, w, h, w / 2 - 128 * k, "#171a35", 41);
    rock(c, w, h, w / 2 - 176 * k, "#0a0c1a", 47);
    for (const [y, s] of [[420, -1], [320, 1], [220, -1], [130, 1]] as const) {
      c.fillStyle = "#262b50";
      c.fillRect(s < 0 ? cx - 140 * k : cx + 46 * k, y, 94 * k, 14);
      c.fillStyle = "#5a6194";
      c.fillRect(s < 0 ? cx - 140 * k : cx + 46 * k, y, 94 * k, 3);
    }
    // Her line climbs the wall from ledge to ledge
    c.save();
    c.translate(cx, 0);
    c.scale(k, 1);
    drawn(c, "M-90,470 C-94,440 -84,424 -84,404 C-70,360 50,370 84,304 C80,270 -60,270 -86,204 C-80,170 56,180 84,114 C70,70 10,60 0,-20", 960, u / 4.6, "#9fb0ff", 5);
    c.restore();
    motes(c, w, h, t, "#ffe3b8");
  },
  shaft({ c, w, h, t, k, cx }) {
    wash(c, w, h, ["#0c0c1c", "#3a1a2a", "#a03a24"]);
    glow(c, cx, h - 60, 430, HOT, 0.7 + 0.08 * S(t * 2));
    for (let i = 0; i < 5; i++) {
      c.fillStyle = "#4a2b38";
      c.fillRect(cx - 170 * k, 70 + i * 82, 340 * k, 5);
    }
    rock(c, w, h, w / 2 - 150 * k, "#24172a", 51);
    rock(c, w, h, w / 2 - 205 * k, "#0c0a16", 57);
    chain(c, cx - 60 * k, -20, 330, k, 8, "#5a4654");
    chain(c, cx + 82 * k, -20, 230, k, 8, "#5a4654");
    water(c, w, 372 + S(t * 0.8) * 8, h, t, true);
    motes(c, w, h, t, "#ffb070");
  },
  drowned({ c, w, h, t, u }) {
    wash(c, w, h, ["#1a0c18", "#5a1f24", "#a8401f"]);
    glow(c, w / 2, 150, 300, HOT, 0.4);
    water(c, w, mix(230, 130, ease(u / 5)), h, t, true, ease(u / 1.6));
    motes(c, w, h, t, "#ffcf9a");
  },
  wake({ c, w, h, t, u, k, cx }) {
    wash(c, w, h, ["#0b0a18", "#341422", "#8a2f1f"]);
    rock(c, w, h, w / 2 - 190 * k, "#150e1c", 61);
    // It has no shape of its own, so it wears the bell's, and it is full of people
    const up = ease((u - 0.6) / 3.2), y = mix(480, 92, up), open = ease((u - 2.4) / 1.2);
    glow(c, cx, y + 120, 340, HOT, 0.75 * up);
    c.save();
    c.translate(cx + S(t * 0.7) * 8, y);
    c.scale(k * 1.1, k * 1.1);
    const body = c.createLinearGradient(0, 0, 0, 380);
    body.addColorStop(0, "#ffb05a");
    body.addColorStop(0.3, "#d9481f");
    body.addColorStop(1, "#4a1220");
    const wob = (n: number) => S(t * 1.6 + n) * 7;
    c.fillStyle = body;
    c.beginPath();
    c.moveTo(-230, 460);
    c.bezierCurveTo(-200 + wob(1), 330, -118 + wob(2), 270, -112 + wob(3), 150);
    c.bezierCurveTo(-108, 50 + wob(4), -62, 4, 0, wob(5));
    c.bezierCurveTo(62, 4, 108, 50 + wob(6), 112 + wob(7), 150);
    c.bezierCurveTo(118 + wob(8), 270, 200 + wob(9), 330, 230, 460);
    c.fill();
    c.strokeStyle = "#ffd9a0";
    c.lineWidth = 2.4;
    c.stroke();
    for (let i = 0; i < 9; i++) {
      const v = (t * 0.07 + rnd(i + 2)) % 1, side = i % 2 ? 1 : -1;
      c.save();
      c.globalAlpha = S(v * Math.PI) * 0.75;
      c.translate(side * (74 + rnd(i) * 26 + (1 - v) * 40), 330 - v * 240);
      c.rotate(side * -0.2);
      c.scale(0.9 + rnd(i + 4) * 0.5, 0.9 + rnd(i + 4) * 0.5);
      fill(c, "M-9,-3 C-9,-16 9,-16 9,-3 C9,8 4,15 0,15 C-4,15 -9,8 -9,-3 Z", "#ffc58a");
      disc(c, -3.4, -3, 2.1, 3.2, "#4a1220");
      disc(c, 3.4, -3, 2.1, 3.2, "#4a1220");
      disc(c, 0, 7, 1.8, 2.8, "#4a1220");
      c.restore();
    }
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * 38, 104);
      c.rotate(s * -0.38);
      disc(c, 0, 0, 23, 1.5 + 11 * open, "#1c0713");
      if (open > 0.4) disc(c, -s * 3, 0, 3.4, 5 * open, "#fff0c8");
      c.restore();
    }
    // A mouth like the bell's: wide, dark and still swinging
    c.fillStyle = "#1c0713";
    c.beginPath();
    c.moveTo(-52, 236);
    c.bezierCurveTo(-44, 236 - 96 * open, 44, 236 - 96 * open, 52, 236);
    c.quadraticCurveTo(0, 236 - 22 * open + S(t * 3) * 4 * open, -52, 236);
    c.fill();
    c.restore();
    water(c, w, 400, h, t, true, up);
    motes(c, w, h, t, "#ffb070");
  },
  ledges({ c, w, h, t, u, k, cx }) {
    wash(c, w, h, ["#1a2148", "#3a2440", "#7a2c22"]);
    rock(c, w, h, w / 2 - 180 * k, "#130f1e", 71);
    for (const [x, y] of [[-82, 330], [78, 226], [-62, 122]] as const) {
      const left = cx + (x - 58) * k;
      glow(c, cx + x * k, y, 100 * k, "#6fd8ff", 0.5);
      c.fillStyle = "#1a2c46";
      c.fillRect(left, y, 116 * k, 15);
      c.fillStyle = "#8be6ff";
      c.fillRect(left, y, 116 * k, 4);
    }
    // It reaches the first ledge, stops and shivers there
    water(c, w, mix(480, 358, ease(u / 3)) + (u > 3 ? S(t * 9) * 1.6 : 0), h, t, true, 0.8);
    motes(c, w, h, t, "#ffb070");
  },
  fall({ c, w, h, t, u, k, cx }) {
    wash(c, w, h, ["#5a3a48", "#22306a", "#070b1a"]);
    glow(c, cx, -10, 300, "#ffcf98", 0.5);
    const y = mix(-150, 170, ease(u / 5.2));
    chain(c, cx + 8, y - 420, y - 4, 1.2 * k, 70, "#6a6684");
    bell(c, cx, y, 1.16 * k, 0.28 + S(u * 0.8) * 0.16, 0);
    c.strokeStyle = "#b9d6ef";
    c.lineWidth = 1.4;
    for (let i = 0; i < 26; i++) {
      const v = (u * (0.22 + rnd(i) * 0.2) + rnd(i + 8)) % 1;
      c.globalAlpha = (1 - v) * 0.6;
      c.beginPath();
      c.arc(cx + (rnd(i + 3) - 0.5) * 260 * k + S(t * 2 + i) * 6, h * (1 - v), 2 + rnd(i + 6) * 6, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
  },
  mud({ c, w, h, t, u, k, cx }) {
    wash(c, w, h, ["#1d3a70", "#142650", "#0a0f20"]);
    for (let i = 0; i < 4; i++) {
      c.save();
      c.globalAlpha = 0.1;
      c.translate(cx + (i - 1.5) * 90 * k, 0);
      c.rotate(0.12 + S(t * 0.3 + i) * 0.03);
      fill(c, "M-20,-40 L24,-40 L80,560 L-70,560 Z", "#bfe0ff");
      c.restore();
    }
    bell(c, cx, 168, 1.2 * k, 0.09, 0);
    c.fillStyle = "#23233a";
    c.beginPath();
    c.moveTo(-40, h * 1.2);
    for (let x = -40; x <= w + 40; x += 20) c.lineTo(x, 168 + 178 * k + S(x * 0.02) * 7 - 20 * Math.exp(-(((x - cx) / (120 * k)) ** 2)));
    c.lineTo(w + 40, h * 1.2);
    c.fill();
    for (let i = 0; i < 12; i++)
      disc(c, cx + (rnd(i) - 0.5) * 330 * k * (0.6 + u * 0.09), 160 + 178 * k - rnd(i + 4) * 60 * unit(u / 2), 26 + u * 5, 13 + u * 2, `rgba(86,84,112,${(0.34 * unit(1 - u / 7)).toFixed(3)})`);
    // Small fish have already found it
    for (let i = 0; i < 7; i++) {
      c.save();
      c.translate(((t * 26 + i * 90) % (w + 120)) - 60, 130 + i * 24 + S(t * 2 + i) * 7);
      c.scale(1.2, 1 + 0.2 * S(t * 9 + i));
      fill(c, "M9,0 C4,-5 -4,-4 -8,0 L-14,-5 L-14,5 L-8,0 C-4,4 4,5 9,0 Z", "#a9cbe8");
      c.restore();
    }
  },
  open({ c, w, h, t, u, k, cx }) {
    wash(c, w, h, ["#3a3254", "#4b3444", "#1a1526"]);
    for (let r = 0; r < 4; r++) for (const s of [-1, 1])
      cell(c, cx + s * 80 * k, 74 + r * 106 * k, 1.15 * k, t, r + 1, u > 0.5 + r * 0.35 + (s > 0 ? 0.18 : 0));
    water(c, w, mix(300, 460, ease((u - 1) / 5)), h, t);
    motes(c, w, h, t, "#ffdca4");
  },
  boat({ c, w, h, t, u, k, cx }) {
    wash(c, w, h, ["#4a5a94", "#e0957a", "#ffd9a8", "#3a6a92", "#17385f"]);
    disc(c, cx - 90 * k, 206, 30, 30, "#fff0cf");
    glow(c, cx - 90 * k, 206, 240, "#ffe2ac", 0.7);
    // The prison, small and behind her now
    at(c, cx + 128 * k, 252, "M-42,4 L-42,-28 L-34,-28 L-34,-46 L-24,-56 L-14,-46 L-14,-36 L-4,-36 L-4,-62 L4,-74 L12,-62 L12,-34 L28,-34 L28,4 Z", "#6d6890");
    const sea = (y: number, color: string, s: number) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(-40, h * 1.2);
      for (let x = -40; x <= w + 40; x += 12) c.lineTo(x, y + S(x * 0.022 + t * s) * 5);
      c.lineTo(w + 40, h * 1.2);
      c.fill();
    };
    sea(252, "#4a7fa6", 0.7);
    c.save();
    c.translate(cx - 8 + u * 2.4, 330 + S(t * 1.4) * 4);
    c.rotate(S(t * 1.1) * 0.03);
    c.scale(1.6 * k, 1.6 * k);
    line(c, "M-46,-22 L-66,14", "#5a3b2c", 3.4);
    c.save();
    c.translate(-8, 0);
    c.scale(1.4, 1.4);
    orsaBust(c, t, 0, FLESH, [21 + S(t * 1.2), -12], (p) => {
      fill(p, "M-6,-17 L21,-21 L23,2 L-3,5 Z", BONE);
      line(p, "M-6,-17 L21,-21 L23,2 L-3,5 Z", "#a89c80", 0.9);
    }, 0.5);
    c.restore();
    fill(c, "M-78,-8 C-60,18 -30,22 6,22 C40,22 62,14 76,-10 C40,2 -40,2 -78,-8 Z", "#4a2f2a");
    line(c, "M-78,-8 C-40,2 40,2 76,-10", "#c98b58", 3);
    line(c, "M-66,4 C-30,13 34,13 66,1", "#2f1d1e", 1.6);
    c.restore();
    sea(350, "#2a5f8a", 1.1);
    sea(400, "#1a426c", 1.4);
  },
  gates({ c, w, h, t, u, k, cx }) {
    wash(c, w, h, ["#33406e", "#c07a70", "#23426a", "#0c1a34"]);
    const shut = ease(u / 3.6);
    glow(c, cx, 200, 220, "#ffd9a0", 0.8 * (1 - shut));
    for (const s of [-1, 1]) {
      c.save();
      c.translate(cx + s * mix(62, 0, shut) * k, 0);
      c.scale(s * k, 1);
      fill(c, "M0,64 L132,40 L132,340 L0,340 Z", "#20233f");
      fill(c, "M0,64 L132,40 L132,54 L0,78 Z", "#5a6090");
      fill(c, "M10,90 l18,-3 l0,240 l-18,0 Z M40,86 l18,-3 l0,244 l-18,0 Z M70,81 l18,-3 l0,250 l-18,0 Z M100,76 l18,-3 l0,254 l-18,0 Z", "#333860");
      disc(c, 13, 206, 8, 11, BRASS);
      c.restore();
    }
    rock(c, w, h, w / 2 - 108 * k, "#151832", 23);
    water(c, w, 312, h, t);
  },
  still(f) {
    const { c, w, h, t, u, k, cx } = f;
    for (const s of [-1, 1]) for (let r = 0; r < 4; r++) cell(c, cx + s * 128 * k, 74 + r * 106 * k, k, t, r * 2 + s + 2, false);
    c.fillStyle = "#0a0c1b70";
    c.fillRect(-20, -20, w + 40, h + 40);
    glow(c, cx, 200, 240, "#6a6fc4", 0.4);
    chain(c, cx, -20, 104, 1.2 * k);
    bell(c, cx, 108, 0.98 * k, S(u * 2.2) * 0.13 * Math.exp(-u * 0.55), t);
  },
  ebb: (f) => paintings.undertow({ ...f, u: 5.4 * (1 - ease(f.u / 5)) }),
  cell: (f) => desk(f, true),
};

/** One painted beat, filling the view. */
export function drawPainting(c: Pen, tale: Telling, w: number, h: number, reduce: boolean) {
  const beat = tale.scene.beats[tale.beat];
  if (!beat.shot) return;
  // Under reduced motion each picture stands still near its fullest moment
  const u = reduce ? (beat.secs ?? 6) * 0.8 : tale.age;
  const t = reduce ? 1 : tale.total;
  c.save();
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
  c.fillStyle = NIGHT;
  c.fillRect(0, 0, w, h);
  const push = 1.02 + (reduce ? 0 : Math.min(u, 10) * 0.005);
  c.translate(w / 2, h * 0.45);
  c.scale(push, push);
  c.translate(-w / 2, -h * 0.45);
  paintings[beat.shot]({ c, w, h, u, t, k: Math.max(0.68, Math.min(1.12, w / 380)), cx: w / 2 });
  c.restore();
  const v = c.createRadialGradient(w / 2, h * 0.42, h * 0.3, w / 2, h * 0.45, Math.hypot(w, h) * 0.62);
  v.addColorStop(0, "#03040c00");
  v.addColorStop(1, "#03040ce0");
  c.fillStyle = v;
  c.fillRect(0, 0, w, h);
  const cut = reduce ? 0 : 1 - unit(tale.age / 0.55);
  if (!cut) return;
  c.save();
  c.globalAlpha = cut * cut;
  c.fillStyle = "#04050c";
  c.fillRect(0, 0, w, h);
  c.restore();
}
