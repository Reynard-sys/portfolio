import type { Pen } from "../cel";
import { expression, portrait, reaction, closeup, flank, type Face } from "./filmArt";
import { lettersShown, PACE, type Telling } from "./tale";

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
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color + "00");
  c.save();
  c.globalAlpha *= unit(a);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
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

/** Establish the pair, then cut along the same eyeline for replies. */
export function drawExchange(c: Pen, tale: Telling, w: number, h: number, calm: boolean) {
  const { scene, beat, id } = tale;
  const { who, text } = scene.beats[beat];
  if (!who) return;
  const left = who === "luffy";
  const other = left
    ? (scene.beats
        .slice(0, beat)
        .reverse()
        .find((b) => b.who !== "luffy")?.who ?? scene.beats.find((b) => b.who !== "luffy")?.who)
    : who;
  // Start on the pair. On a reply keep the same screen direction, then
  // cut to the speaker for a gesture or a quiet look back.
  const close = !other || w < 650 || beat % 3 !== 0;
  const age = calm ? 1 : tale.age;
  const t = calm ? 1 : tale.total;
  const push = calm ? 0 : ease(age / 2.5);
  const impact = calm ? 0 : (1 - ease(age / 0.25)) ** 2;
  const hurt = id === "empty" || id === "hell:6";
  const happy = id === "rescue:Bon Clay" || id === "fight:riot" || id === "fight:lock";
  const danger = other === "magellan" || other === "guard" || other === "hanny";
  const size = close ? Math.min(536, 389 + w * 0.19) + push * 41 : 445 + push * 23;
  c.save();
  c.fillStyle = "#06092891";
  c.fillRect(0, 0, w, h);
  for (const hero of [true, false]) {
    const speaking = hero === left;
    if (close && !speaking) continue;
    const face: Face | undefined = hero ? (hurt ? "tears" : happy ? "laugh" : "luffy") : other;
    if (!face) continue;
    const d = hero ? 1 : -1;
    const distance = close ? Math.min(Math.max(106, w * 0.223), w * 0.3) : Math.min(w * 0.273, 281);
    // A gesture leans in by up to 20 and must not bring the cut shoulder with it.
    const x = flank(w / 2 - d * (distance - push * 13), size - 40, d, w) - d * impact * 21;
    const color = hero ? "#ffb453" : danger ? "#e14160" : "#4fddff";
    const shown = speaking ? lettersShown(tale, calm) : 0;
    const frame = calm ? 0 : expression(t, text, shown, hero ? 2.4 : 1.75);
    const accent = Math.min(1.5, Math.max(0.42, text.length / PACE - 0.26));
    const emphatic = /[!?]/.test(text);
    const gesture = !calm && speaking && !tale.revealed &&
      (emphatic || beat === 0 || id.startsWith("rescue:") || hurt) && (face !== "luffy" || emphatic);
    const p = (age - accent) / (emphatic ? 0.64 : 0.87);
    const beatAt = gesture ? ease(p / 0.55) - ease((p - 0.65) / 0.62) : 0;
    const answer = speaking ? 0 : ease((age - 0.28) / 0.28) - ease((age - 0.6) / 0.42);
    const recoil = face === "buggy" || face === "guard" || face === "laugh" ? -1 : 1;
    const lean = beatAt * recoil * (emphatic ? 19 : 9) - answer * 11;
    const breath = calm ? 0 : S(t * (hero ? 3.1 : 2.4) + d) * 4;
    const bottom = (close ? Math.max(492, size * 0.59 + 194) : 496) + breath + impact * 7;
    glow(c, x, 224, size * 0.79, color, speaking ? 0.68 : 0.24);
    c.save();
    c.globalAlpha = speaking ? 1 : 0.74;
    c.translate(x + d * lean, bottom + answer * 6);
    c.rotate(d * (lean * 0.002 + (calm ? 0 : 0.009 * S(t * 2.6))));
    if (gesture && p >= 0 && p < 1.35) {
      reaction(c, face, p > 0.95 ? (1.35 - p) * 1.8 : p, 0, 0, size + 16 * beatAt, d);
    } else if (!speaking && hero && !happy && !hurt && !calm) {
      closeup(c, "focus", Math.round(4 * answer + 3 * ease((age - 0.8) / 0.5)), 0, 0, size, d);
    } else portrait(c, face, frame, 0, 0, size, d);
    c.restore();
  }
  // Near embers travel faster than the light in the room.
  for (let i = 0; i < 25; i++) {
    const p = (rnd(i) + t * (0.08 + rnd(i + 24) * 0.15)) % 1;
    const x = rnd(i + 7) * w + S(i + t) * 23;
    c.globalAlpha = 0.72 * S(p * Math.PI);
    disc(c, x, 435 - 410 * p, 1 + rnd(i) * 2, 1.2, danger ? "#ffc373" : "#b8f5ff");
  }
  c.globalAlpha = 1;
  const fade = c.createLinearGradient(0, 310, 0, 476);
  fade.addColorStop(0, "#05081900");
  fade.addColorStop(1, "#04050c");
  c.fillStyle = fade;
  c.fillRect(0, 310, w, h - 310);
  c.restore();
}
