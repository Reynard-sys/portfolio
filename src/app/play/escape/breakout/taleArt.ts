import type { Pen } from "../cel";
import { heroCels } from "../heroCels";
import type { PrisonArt } from "../prisonArt";
import { drawAlly, type Ally } from "./allyArt";
import { bendCast, putPuppet, REST, type Puppet } from "./puppet";
import { rigs } from "./rigs";
import { lettersShown, type Speaker, type Telling } from "./tale";

const TAU = Math.PI * 2;
const S = Math.sin;
const BONE = "#e9e2d0",
  INK = "#1b2350",
  LAMP = "#ffb454",
  BRASS = "#8d6f3c";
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

const sheets = Object.keys(heroCels);
export function actor(
  c: Pen,
  a: PrisonArt,
  sheet: keyof typeof heroCels,
  index: number,
  x: number,
  y: number,
  height: number,
  face = 1,
) {
  const img = a.hero[sheets.indexOf(sheet)];
  if (!img.naturalWidth) return;
  const [sx, sy, sw, sh] = heroCels[sheet][index];
  const width = (height * sw) / sh;
  c.save();
  c.translate(x, y);
  c.scale(face, 1);
  c.drawImage(img, sx, sy, sw, sh, -width / 2, -height, width, height);
  c.restore();
}

/** The same joint rigs as in combat. The idle pose here responds to syllables and the other speaker. */
export function jailer(
  c: Pen,
  a: PrisonArt,
  row: number,
  cel: number,
  x: number,
  y: number,
  height: number,
  t: number,
  speech = 0,
  face = -1,
) {
  if (!a.keepers.naturalWidth) return;
  const breath = S(t * 2.9);
  const puppet: Puppet = {
    sheet: a.keepers,
    sx: cel * 288,
    sy: row * 288,
    size: 288,
    height,
    rig: rigs[row][cel],
    tip: [0, 0],
    bend: {
      ...REST,
      chest: breath * 0.045,
      sy: 1 + breath * 0.013,
      jaw: speech * 10,
      arm: S(t * 2.1) * 0.07 - speech * 0.11,
      head: S(t * 2.4) * 0.07 + speech * 0.08,
      wing: S(t * 2.7) * 0.13,
      hem: S(t * 3.1) * 11,
      lean: breath * 0.035 + speech * 0.048,
    },
    wash: { flash: 0, tint: [1, 1, 1], amount: 0, rim: [0.9, 0.5, 0.15], burn: 0, shade: 1 },
  };
  bendCast([puppet], Math.min(1.4, Math.abs(c.getTransform().a)));
  c.save();
  c.translate(x, y);
  c.scale(face, 1);
  putPuppet(c, puppet);
  c.restore();
}

const friends: Partial<Record<Speaker, Ally>> = {
  buggy: "Buggy",
  three: "Mr. 3",
  bon: "Bon Clay",
  inazuma: "Inazuma",
  iva: "Ivankov",
  jinbe: "Jinbe",
};
const rivals: Record<string, number> = {
  "fight:alpha": 0,
  "fight:pit": 4,
  "fight:gates": 8,
  "fight:duo": 5,
  "fight:cauldron": 6,
  roost: 3,
};

/** A face-off across the room. Focus crosses the frame on each change of speaker. */
export function drawExchange(c: Pen, a: PrisonArt, tale: Telling, w: number, h: number, calm: boolean) {
  const { scene, beat, id } = tale;
  const who = scene.beats[beat].who;
  if (!who) return;
  const t = calm ? 1.45 : tale.total;
  const enter = ease(t / 0.38);
  const age = calm ? 1 : tale.age;
  const focus = ease(age / 0.26);
  const left = who === "luffy";
  const lastLeft = !beat ? left : scene.beats[beat - 1].who === "luffy";
  const pass = mix(Number(lastLeft), Number(left), focus);
  const partner = left
    ? (scene.beats
        .slice(0, beat)
        .reverse()
        .find((b) => b.who !== "luffy")?.who ?? scene.beats.find((b) => b.who !== "luffy")?.who)
    : who;
  const ally = partner && friends[partner];
  const fighting = id.startsWith("fight:");
  const opponent = rivals[id] ?? (partner === "magellan" ? 6 : partner === "guard" ? 9 : undefined);
  const solo = !partner && opponent === undefined;
  const size = Math.min(328, w * (solo ? 0.98 : 0.53));
  const distance = solo ? 0 : Math.min(w * 0.25, 265);
  const y = Math.min(395, 230 + size * 0.5);
  const speech = lettersShown(tale, calm) < scene.beats[beat].text.length ? Math.abs(S(t * 16) * (0.68 + 0.24 * S(t * 7))) : 0;
  c.save();
  c.fillStyle = "#050619aa";
  c.fillRect(0, 0, w, h);
  // A floor in perspective keeps both sets of feet planted over the moving background.
  const deck = c.createLinearGradient(0, y - 18, 0, y + 100);
  deck.addColorStop(0, "#19182a");
  deck.addColorStop(1, "#060610");
  c.fillStyle = deck;
  c.fillRect(0, y - 18, w, h);
  for (let i = -8; i <= 8; i++) seg(c, w / 2 + 64 * i, y - 18, w / 2 + 192 * i, h, "#5550725c", 2);
  for (const dy of [-18, -14, 11, 57]) seg(c, 0, y + dy, w, y + dy, "#68607b56", 2);
  // Streaks and light behind the silhouettes.
  for (const dir of [-1, 1]) {
    if (solo && dir > 0) continue;
    const lit = dir < 0 ? pass : 1 - pass;
    const x = w / 2 + (distance + (1 - enter) * size * 0.58) * dir;
    const color = dir < 0 ? "#ffbb55" : ally ? "#48d3ec" : "#fa4755";
    c.save();
    c.translate(x, y);
    const scale = 0.87 + 0.13 * lit;
    c.scale(scale, scale);
    glow(c, 0, -size * 0.55, size * 0.85, color, 0.23 + lit * 0.46);
    if (fighting) {
      c.save();
      c.scale(dir, 1);
      for (let i = 0; i < 68; i++) {
        const outer = size * (0.4 + rnd(i) * 1.65);
        const dy = (rnd(i + 89) - 0.55) * 520;
        const p = (rnd(i + 1) + t * 0.6) % 1;
        c.globalAlpha = (0.12 + lit * 0.36) * S(p * Math.PI);
        seg(c, outer * (0.46 + p), dy - size * 0.5, outer * (0.6 + p), dy * 1.09 - size * 0.5, color, 0.8 + rnd(i) * 2);
      }
      c.restore();
    }
    disc(c, 0, 0, size * 0.38, size * 0.026, "#070416ac");
    c.globalAlpha = 0.58 + lit * 0.42;
    if (dir < 0) {
      const hurt = id === "hell:6" || id === "empty";
      const ready = [0, 1, 2, 3, 4, 5, 6, 7, 7, 7, 8, 9, 10, 11, 0, 0];
      const frame = ready[Math.floor(t * 6) % ready.length];
      actor(c, a, hurt ? "guard" : "ready", hurt ? 9 : frame, 0, 0, size * (0.84 + 0.01 * S(t * 4)));
    } else if (ally) {
      const tall = ally === "Ivankov" || ally === "Jinbe";
      drawAlly(c, ally, 0, 0, size * (tall ? 0.71 : 0.9), t, {
        look: -1,
        near: 1,
        speech: left ? 0 : speech,
        still: calm,
        act: ally === "Bon Clay" ? 0.08 + 0.045 * S(t * 3) : undefined,
      });
    } else if (partner === "tally") {
      c.translate(0, -size * 0.26);
      c.scale(size / 160, size / 160);
      tallyHead(c, t, speech);
    } else if (opponent !== undefined) {
      // The axe, club or blades come up on the warning, then settle while Luffy answers.
      const brace = fighting && !calm && !left && age > 0.42 && age < 1.56;
      const attack = brace && [0, 4, 5, 6, 8].includes(opponent);
      const cel = attack ? 2 : 0;
      const recoil = attack ? S((Math.PI * (age - 0.42)) / 1.14) : 0;
      jailer(c, a, opponent, cel, -size * 0.04 * recoil, 0, size * 0.99 * rigs[opponent][cel].scale, t, left ? 0 : speech);
    }
    c.restore();
  }
  c.restore();
}
