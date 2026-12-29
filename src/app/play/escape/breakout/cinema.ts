import { drawCall, drawVivre, type StoryProps } from "./storyProps";
import type { Pen } from "../cel";
import type { PrisonArt } from "../prisonArt";
import { boards, crew } from "./allyArt";
import type { Run } from "./run";
import { deckSpot, drawShip, type ShipArt } from "./shipArt";
import type { Shot, Telling } from "./tale";
import { disc, ease, fill, line, mix, rnd, S, seg, TAU, unit } from "./taleArt";
import * as film from "./filmArt";
import { action, flank, onDeck } from "./filmArt";
import { sheetOf, stamp } from "./frameArt";
import { knocked, layer, scaleAt, viewAt, type Mark, type View } from "./lens";
import { flow, type Liquid } from "./liquid";
import { drawing, figure, loadReel, type Drawn } from "./reelArt";

/*
 * The film between the levels. Every shot in the script is played as a few cuts, and every cut is staged in depth:
 * a painted room far away, the cast on the mark, and something dark close to the lens. The camera in lens.ts does the moving.
 * Coordinates on a layer have 0,0 in the middle of a 960 x 540 frame. Captions cover the lowest quarter, so faces stay above it.
 */
type Art = PrisonArt & StoryProps & { depths: HTMLImageElement; navy: ShipArt };
type Frame = {
  c: Pen;
  a: Art;
  g: Run;
  w: number;
  h: number;
  cx: number;
  /** Narrow screens bring the marks in and the cast down in size. */
  k: number;
  /** Seconds into this cut, how far through it, and seconds into the whole shot. */
  t: number;
  u: number;
  age: number;
  calm: boolean;
  ending: boolean;
  v: View;
};
type Cut = {
  secs: number;
  cam: readonly Mark[];
  /** Seconds at which something lands, and how hard. */
  hits?: readonly (readonly [number, number])[];
  /** The lens travels sideways only when it is following somebody who runs. */
  follow?: boolean;
  /** A flash is one white drawing, then one dark. Anything else is a straight cut. */
  by?: "flash";
  draw: (f: Frame) => void;
};

const plates = new Map<string, HTMLImageElement>();
export type Plate = "prison" | "cell" | "ice" | "shaft";
export function preparePlate(name: Plate) {
  let img = plates.get(name);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.src = "/arcade/escape/story/" + name + ".webp";
    plates.set(name, img);
  }
  return img;
}
/** Everything the film needs, fetched behind the title: first the drawings, then the four painted rooms. */
export function prepareFilm() {
  loadReel(() => (["prison", "ice", "cell", "shaft"] as const).forEach((name) => void preparePlate(name).decode().catch(() => {})));
}

/** Pose on the beat of the drawings: twelve a second unless a move says otherwise. */
const on = (t: number, fps = 12) => Math.floor(t * fps + 1e-6) / fps;
/** Hold each drawing in turn. The marks are the seconds at which the next one goes up. */
const pose = (t: number, ...marks: number[]) => marks.filter((m) => t >= m).length;
const at = (f: Frame, depth: number, draw: (s: number) => void) => layer(f.c, f.v, f.w, f.h, depth, draw);

/** A painted room, always wide enough for the move. `over` is how much more of it there is than the frame shows. */
function room(f: Frame, image: Plate | Drawn | number, depth: number, over = 1.2, ox = 0, oy = 0) {
  const { c, a, v, w, h } = f;
  const tile = typeof image === "number";
  const story = image === "prison" || image === "cell" || image === "ice" || image === "shaft";
  const img = tile ? a.depths : story ? preparePlate(image) : drawing(image as Drawn);
  if (!img.naturalWidth) return;
  const sw = img.naturalWidth / (tile ? 2 : 1) - 2, sh = img.naturalHeight / (tile ? 4 : 1) - 2;
  const s = scaleAt(v, depth) / scaleAt({ ...v, z: 0, zoom: 1 }, depth);
  const slant = Math.abs(v.roll) * w;
  let size = Math.max(w / sw, h / sh) * over * s;
  size = Math.max(size, (w + slant) / sw, (h + slant) / sh);
  const near = scaleAt(v, depth), hw = (sw * size) / 2, hh = (sh * size) / 2;
  const hold = (n: number, half: number, frame: number) => Math.max(frame / 2 - half, Math.min(half - frame / 2, n));
  const x = hold((ox - v.x) * near, hw, w + slant), y = hold((oy - v.y) * near, hh, h + slant);
  c.save();
  c.translate(w / 2, h / 2);
  c.rotate(v.roll);
  c.drawImage(img, tile ? (image % 2) * (sw + 2) + 1 : 1, tile ? Math.floor(image / 2) * (sh + 2) + 1 : 1, sw, sh, x - hw, y - hh, hw * 2, hh * 2);
  c.restore();
}

/** The mark the cast stand on. A tall screen has more floor below it, so they come down with it. */
const mark = (f: Frame, y: number) => y + Math.max(0, f.h - 540) * 0.2;

/**
 * A painted room with its floor locked under the cast: `row` is how far down the painting their feet are, and `y` is their mark.
 * Whatever the lens does, that row stays at their feet, and there is always painted floor down to the edge of the frame.
 */
function footing(f: Frame, image: Plate, depth: number, over: number, ox: number, y: number, row = 0.83) {
  const { c, v, w, h } = f, img = preparePlate(image);
  if (!img.naturalWidth) return;
  const sw = img.naturalWidth - 2, sh = img.naturalHeight - 2, slant = Math.abs(v.roll) * w;
  const s = scaleAt(v, depth) / scaleAt({ ...v, z: 0, zoom: 1 }, depth);
  const feet = (y - v.y) * scaleAt(v, 0), above = feet + (h + slant) / 2, below = (h + slant) / 2 - feet;
  const size = Math.max(Math.max(w / sw, h / sh) * over * s, (w + slant) / sw, above / (row * sh), below / ((1 - row) * sh));
  const spare = (sw * size - w - slant) / 2, x = Math.max(-spare, Math.min(spare, (ox - v.x) * scaleAt(v, depth)));
  c.save();
  c.translate(w / 2, h / 2);
  c.rotate(v.roll);
  c.drawImage(img, 1, 1, sw, sh, x - (sw * size) / 2, feet - row * sh * size, sw * size, sh * size);
  c.restore();
}

/** What a body does to snow: a dark hollow under it, and a lip of white pushed up in front. */
function hollow(c: Pen, x: number, y: number, half: number) {
  disc(c, x, y, half, half * 0.13, "#2b6fb0");
  disc(c, x, y - half * 0.015, half * 0.72, half * 0.075, "#174a86");
  fill(c, `M${x - half * 1.06},${y + half * 0.05} Q${x - half * 0.5},${y + half * 0.13} ${x},${y + half * 0.12} Q${x + half * 0.6},${y + half * 0.13} ${x + half * 1.04},${y + half * 0.03} Q${x + half * 0.7},${y + half * 0.24} ${x},${y + half * 0.23} Q${x - half * 0.7},${y + half * 0.24} ${x - half * 1.06},${y + half * 0.05}Z`, "#a9dcf6");
}

function shade(c: Pen, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(0, 0, w, h);
}

/** Embers or snow at three distances, so they slide apart when the camera moves. */
function weather(f: Frame, kind: "ember" | "snow" | "rain" | "bubble", count = 60) {
  const { c, v, w, h } = f, t = on(f.age, 24);
  for (let i = 0; i < count; i++) {
    const depth = [700, 120, -330][i % 3], s = scaleAt(v, depth);
    if (!s) continue;
    const speed = (0.2 + rnd(i + 88) * 0.4) * (kind === "rain" ? 4 : kind === "bubble" ? 0.6 : 1), life = (t * speed + rnd(i + 18)) % 1;
    const wide = w / s + 240, tall = h / s + 200;
    const fall = kind === "snow" || kind === "rain" ? life : 1 - life;
    const wrap = (n: number, m: number) => (((n % m) + m) % m) - m / 2;
    const x = wrap(rnd(i) * wide - v.x * 1 + (kind === "snow" ? -life * 260 : S(t * 2 + i) * 14), wide) * s + w / 2;
    const y = wrap(fall * tall - v.y, tall) * s + h / 2, r = (1 + rnd(i + 5) * 2.2) * s;
    if (kind === "rain") seg(c, x, y, x - 7 * s, y + 34 * s, "#b9c6ea88", 1.1 * s);
    else if (kind === "bubble") {
      c.strokeStyle = "#bfeaf0b0";
      c.lineWidth = 1.3 * s;
      c.beginPath();
      c.arc(x, y, r * 2, 0, TAU);
      c.stroke();
    } else if (kind === "snow") disc(c, x, y, r * 1.5, r * 1.3, i % 4 ? "#e4f4ff" : "#a9d4ef");
    else {
      c.fillStyle = i % 3 ? "#ff8b2e" : "#ffe08a";
      c.save();
      c.translate(x, y);
      c.rotate(i + t * 3);
      c.fillRect(-r, -r * 0.7, r * 2, r * 1.4);
      c.restore();
    }
  }
}

/** The tide across the bottom of a layer. */
function surge(f: Frame, depth: number, level: number, kind: Liquid) {
  at(f, depth, (s) => {
    const reach = f.w / s / 2 + 60;
    flow(f.c, kind, { left: f.v.x - reach, right: f.v.x + reach, y: level, bottom: Math.max(level + 40, f.v.y + f.h / s / 2 + 60), t: f.age, strip: 14, shallow: kind === "sea" && depth >= 500 });
  });
}

/** Drawn speed: hard wedges aimed at a point, a new set on every other frame. */
function rush(f: Frame, x: number, y: number, ink: string, count = 34, hole = 0.52) {
  const { c, w, h } = f, n = Math.floor(f.age * 12), far = Math.hypot(w, h) * 0.62;
  c.fillStyle = ink;
  c.beginPath();
  for (let i = 0; i < count; i++) {
    const a = (i + rnd(i + n * 7)) * (TAU / count), r = far * (hole + 0.32 * rnd(i * 3 + n)), wide = 0.006 + 0.016 * rnd(i + n * 3);
    c.moveTo(w / 2 + x + Math.cos(a) * r, h / 2 + y + S(a) * r * 0.8);
    c.lineTo(w / 2 + x + Math.cos(a - wide) * far * 1.3, h / 2 + y + S(a - wide) * far * 1.3);
    c.lineTo(w / 2 + x + Math.cos(a + wide) * far * 1.3, h / 2 + y + S(a + wide) * far * 1.3);
  }
  c.fill();
}

/** One of the six props, close enough to the lens to be a dark shape. */
const prop = (f: Frame, i: number, depth: number, x: number, y: number, size: number, dir: 1 | -1 = 1, turn = 0) =>
  at(f, depth, () => void figure(f.c, "props", i, x * f.k, y, size, { dir, turn, tint: "#0a0712", share: 0.62 }));

let lettering = "";
function display(c: Pen) {
  if (!lettering && typeof getComputedStyle === "function" && "nodeType" in c.canvas)
    lettering = getComputedStyle(c.canvas as unknown as Element).getPropertyValue("--font-dela").trim();
  return lettering || "Impact, sans-serif";
}
/** A name knocked onto the screen, letter by letter, the way the trailers do it. */
function title(f: Frame, words: string, small: string, from: number, till: number, y = -92, size = 66) {
  const { c, w, h, age } = f, t = on(age - from, 24);
  if (t < 0 || age > till) return;
  const gone = f.calm ? 0 : unit((age - till + 0.2) / 0.2);
  c.save();
  c.translate(w / 2, h / 2 + y);
  c.rotate(-0.035);
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  c.lineJoin = "round";
  let px = size;
  c.font = `400 ${px}px ${display(c)}`;
  px *= Math.min(1, (w * 0.86) / c.measureText(words).width);
  c.font = `400 ${px}px ${display(c)}`;
  let x = -c.measureText(words).width / 2;
  c.globalAlpha = 1 - gone;
  [...words].forEach((letter, i) => {
    const wide = c.measureText(letter).width, u = f.calm ? 1 : unit((t - i * 0.034) / 0.17), k = 1 + (1 - u) ** 2 * 0.9;
    if (u > 0) {
      c.save();
      c.translate(x + wide / 2, (1 - u) * -26);
      c.scale(k, k);
      c.lineWidth = px * 0.2;
      c.strokeStyle = "#120b18";
      c.strokeText(letter, -wide / 2 + 2, 4);
      c.strokeText(letter, -wide / 2, 0);
      c.fillStyle = "#f6ead0";
      c.fillText(letter, -wide / 2, 0);
      c.restore();
    }
    x += wide;
  });
  if (small && (f.calm || t > 0.3)) tag(c, small, 0, px * 0.52, 15);
  c.restore();
}
function tag(c: Pen, words: string, x: number, y: number, px: number) {
  c.font = `800 ${px}px system-ui, sans-serif`;
  c.textAlign = "center";
  const wide = c.measureText(words).width + px * 1.5;
  c.fillStyle = "#120b18";
  c.beginPath();
  c.moveTo(x - wide / 2 - 5, y - px * 1.2);
  c.lineTo(x + wide / 2 + 10, y - px * 1.32);
  c.lineTo(x + wide / 2 + 3, y + px * 0.62);
  c.lineTo(x - wide / 2 - 11, y + px * 0.7);
  c.fill();
  c.fillStyle = "#b3262b";
  c.beginPath();
  c.moveTo(x - wide / 2, y - px);
  c.lineTo(x + wide / 2 + 5, y - px * 1.1);
  c.lineTo(x + wide / 2 - 2, y + px * 0.4);
  c.lineTo(x - wide / 2 - 5, y + px * 0.48);
  c.fill();
  c.fillStyle = "#fff3da";
  c.fillText(words, x, y);
}
/** Who this is, thrown in from the side. */
function nameplate(f: Frame, name: string, small: string, from: number, side: 1 | -1) {
  const { c, w, h } = f, t = on(f.t - from, 24);
  if (t < 0 && !f.calm) return;
  const u = f.calm ? 1 : 1 - (1 - unit(t / 0.22)) ** 3;
  c.save();
  const px = Math.min(44, w * 0.062);
  c.font = `400 ${px}px ${display(c)}`;
  c.save();
  c.font = "800 13px system-ui, sans-serif";
  const under = c.measureText(small).width + 26;
  c.restore();
  const wide = Math.max(c.measureText(name).width, under);
  c.translate(side < 0 ? w * 0.055 - (1 - u) * (wide + 120) : w * 0.945 - wide + (1 - u) * (wide + 120), h * (w < 640 ? 0.25 : 0.61));
  c.rotate(-0.035);
  c.lineJoin = "round";
  c.lineWidth = px * 0.24;
  c.strokeStyle = "#120b18";
  c.strokeText(name, 2, 4);
  c.strokeText(name, 0, 0);
  c.fillStyle = "#f6ead0";
  c.fillText(name, 0, 0);
  c.textAlign = "left";
  c.font = "800 13px system-ui, sans-serif";
  tag(c, small, c.measureText(small).width / 2 + 10, -px * 1.12, 13);
  c.restore();
}

/** The order, slapped down and stamped. */
function notice({ c, calm }: Frame, x: number, y: number, k: number, t: number) {
  const fly = calm ? 1 : 1 - (1 - unit(t / 0.34)) ** 3, stamp = calm ? 1 : unit((t - 0.66) / 0.09);
  c.save();
  c.translate(x + (1 - fly) * 300, y - 430 * (1 - fly));
  c.rotate(-0.07 + (1 - fly) * 1.3);
  c.scale(k, k);
  const paper = "M-165,-115 H163 L166,-27 L161,-22 L166,-12 V122 L66,119 L61,114 L58,121 H-166 V34 L-157,31 L-166,28Z";
  c.save();
  c.translate(9, 12);
  fill(c, paper, "#0d0814");
  c.restore();
  line(c, paper, "#1b1018", 7);
  fill(c, paper, "#e6cf9c");
  fill(c, "M-166,122 H-166 V34 L-157,31 L-166,28 V122 H166 V96 L-140,104Z", "#c39a62");
  c.strokeStyle = c.fillStyle = "#38232a";
  c.lineWidth = 2;
  c.strokeRect(-153, -103, 306, 210);
  c.strokeRect(-149, -99, 298, 202);
  c.textAlign = "center";
  c.font = "bold 13px monospace";
  c.fillText("NAVY   /   EXECUTION ORDER", 0, -70);
  seg(c, -132, -56, 132, -56, "#38232a", 1);
  c.font = "900 33px Georgia, serif";
  c.fillText("PORTGAS D. ACE", 0, -16, 276);
  c.font = "bold 16px Georgia, serif";
  c.fillText("‘FIRE FIST’", 0, 11);
  for (let i = 0; i < 5; i++) seg(c, -129, 32 + i * 12, 125 - rnd(i) * 180, 32 + i * 12, "#57343166", 3);
  if (stamp) {
    c.translate(53, 60);
    c.rotate(-0.18);
    c.scale(2.2 - stamp * 1.2, 2.2 - stamp * 1.2);
    c.globalAlpha = stamp;
    c.strokeStyle = c.fillStyle = "#942d23";
    c.lineWidth = 3.5;
    c.strokeRect(-89, -21, 178, 42);
    c.font = "900 24px Georgia, serif";
    c.fillText("MARINEFORD", 0, 9, 160);
  }
  c.restore();
}

function ship(f: Frame, x: number, y: number, k: number, aboard: boolean) {
  const { c, a, g, t } = f;
  c.save();
  c.translate(x, y + S(t * 2.2) * 5);
  c.rotate(S(t * 1.7) * 0.026);
  c.scale(k, k);
  drawShip(
    c,
    a.navy,
    { x: 0, y: 0, tilt: 0, far: 0, pace: 0.96, scale: 1 },
    t,
    () => {
      if (aboard)
        crew.forEach((name, i) => {
          if (boards(g, name)) onDeck(c, name, ...deckSpot(i), 64, f.calm ? 1 : t + i * 0.27);
        });
    },
    () => {
      if (aboard) {
        const salute = t % 3;
        const pose = salute < 0.48 ? Math.floor(4 * salute / 0.48) : salute < 2.25 ? 3 : Math.floor(4 * (3 - salute) / 0.75);
        action(c, "rise", 12 + Math.min(3, pose), ...deckSpot(6), 85);
      }
    },
  );
  c.restore();
}

// Close-ups from the acting sheets. Their drawings stop behind the shoulder, so that edge stays off the screen
// and the camera's push is given to the figure instead.
type Bust = [frame: number, x: number, size: number, grow?: number, dir?: 1 | -1];
function bust(f: Frame, show: (x: number, y: number, size: number, dir: number) => void, [, x, size, grow = 0, dir = 1]: Bust) {
  const s = size * Math.min(1, 0.55 + 0.45 * f.k) + grow * ease(f.u);
  show(flank(f.cx + x * f.k - f.v.x * 0.6, s, dir, f.w), 548 - f.v.y * 0.4, s, dir);
}
const portrait = (f: Frame, who: film.Face, ...b: Bust) => bust(f, (x, y, s, d) => film.portrait(f.c, who, b[0], x, y, s, d), b);
const reaction = (f: Frame, who: Parameters<typeof film.reaction>[1], ...b: Bust) => bust(f, (x, y, s, d) => film.reaction(f.c, who, b[0], x, y, s, d), b);
const closeup = (f: Frame, sheet: Parameters<typeof film.closeup>[1], ...b: Bust) => bust(f, (x, y, s, d) => film.closeup(f.c, sheet, b[0], x, y, s, d), b);

/** Mouth shapes for acted lines that run on their own, whatever the caption says. */
const delivery = (t: number) => [0, 2, 3, 2, 0, 2, 3, 3, 2, 0, 0][Math.floor(t * 12) % 11];

/** A ring of the shaft inside the next ring, for as far as the eye goes. Travel is in rings. */
function tunnel(f: Frame, image: "up" | "down", travel: number, spin = 0) {
  const { c, w, h, v } = f, img = drawing(image);
  if (!img.naturalWidth) return room(f, "shaft", 0, 1.4);
  const step = image === "up" ? 4.6 : 2.7, whole = Math.floor(travel), part = travel - whole;
  const fit = Math.max(w / img.naturalWidth, h / img.naturalHeight) * 1.06 * v.zoom;
  c.save();
  c.translate(w / 2 - v.x, h / 2 - v.y);
  c.rotate(v.roll);
  for (let i = -1; i < 3; i++) {
    const s = fit * step ** (part - i), iw = img.naturalWidth * s, ih = img.naturalHeight * s;
    c.save();
    c.rotate((whole + i) * 0.7 * spin);
    if (i >= 0) {
      const r = ih * 0.495;
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.fillStyle = "#120b1a";
      c.fill();
      c.beginPath();
      c.arc(0, 0, r * 0.965, 0, TAU);
      c.clip();
    }
    if ((whole + i) % 2) c.scale(-1, 1);
    c.drawImage(img, -iw / 2, -ih / 2, iw, ih);
    c.restore();
  }
  c.restore();
}

/** Loose water off a hull: a handful of inked drops thrown clear of the painted waves. */
function spray(f: Frame, depth: number, x: number, y: number, size: number, count = 22) {
  const { c } = f;
  at(f, depth, () => {
    for (let i = 0; i < count; i++) {
      const p = on((f.age * 0.9 + rnd(i + 40)) % 1, 24), side = rnd(i + 60) - 0.5, r = (2 + 4.4 * rnd(i + 50)) * size * (1 - p * 0.5);
      const px = x + side * 240 * size * (1 + p * 1.3), py = y - (50 + 120 * rnd(i + 70)) * size * S(p * Math.PI);
      const fall = Math.cos(p * Math.PI), a = Math.atan2(-fall * 160, side * 300);
      c.save();
      c.translate(px, py);
      c.rotate(a);
      for (const [grow, color] of [[1.8, "#143250"], [0, "#eef6f3"]] as const) {
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(0, 0, r * 1.7 + grow, r * 0.8 + grow, 0, 0, TAU);
        c.fill();
      }
      c.restore();
    }
  });
}

/** Unpack a fighter's sheet while the shot before it is still on screen. */
const warmed = new Set<string>();
function warm(name: string) {
  if (warmed.has(name)) return;
  warmed.add(name);
  sheetOf(name).decode().catch(() => warmed.delete(name));
}

/** Stone coming off a ceiling and past the lens. */
function rubble(f: Frame, since: number, x: number, y: number, force: number, count = 26) {
  if (since < 0) return;
  for (let i = 0; i < count; i++) {
    const depth = 500 - since * (500 + 900 * rnd(i + 3)) * force;
    at(f, depth, () => {
      const { c } = f, a = rnd(i) * TAU, out = since * (120 + 330 * rnd(i + 8)) * force;
      c.save();
      c.translate(x + Math.cos(a) * out, y + S(a) * out * 0.7 + since * since * 330);
      c.rotate(i + on(since) * (rnd(i + 4) - 0.5) * 11);
      const r = 0.7 + rnd(i + 11) * 1.9;
      c.scale(r, r);
      fill(c, "M-12,-10 L9,-9 L15,3 L5,12 L-13,6Z", "#140c18");
      fill(c, "M-10,-8 L8,-7 L12,3 L4,9 L-10,4Z", "#4a3346");
      fill(c, "M-10,-8 L8,-7 L3,-2 L-8,-2Z", "#a97d62");
      c.restore();
    });
  }
}

const NIGHT = { tint: "#241a4a", share: 0.34, rim: "#8fb7ff" } as const;
const EMBER = { tint: "#4a1426", share: 0.28, rim: "#ffb25a" } as const;
const COLD = { tint: "#123a72", share: 0.32, rim: "#bfeaff" } as const;
const DUSK = { tint: "#3a1f58", share: 0.26, rim: "#ffb070", from: 1 } as const;
const TOXIC = { tint: "#2f0f4a", share: 0.3, rim: "#c98bf2" } as const;
const SHOW = { tint: "#4a1a52", share: 0.24, rim: "#ffd98a" } as const;

const levels = ["Crimson Hell", "Wild Beast Hell", "Starvation Hell", "Blazing Hell", "Freezing Hell", "Eternal Hell"];
const washes = ["#7a10243a", "#1f5a3a48", "#7a5a2230", "#b0481a14", "#2a78b058", "#05061888"];

/** The tower drawing is 2,340 deep. Its waterline is at 720 and the one lit window in Level 6 at 2,125. */
const TOWER = { wide: 1316, tall: 2340, sea: 725, light: 2126 };
function tower(f: Frame, depth: number) {
  const img = drawing("tower");
  at(f, depth, () => {
    if (img.naturalWidth) f.c.drawImage(img, -TOWER.wide / 2, -330, TOWER.wide, TOWER.tall);
  });
}

const cuts: Record<Shot, readonly Cut[]> = {
  // One take: the storm, the waterline, six floors, and a single light at the bottom.
  prison: [
    {
      secs: 7,
      cam: [
        [0, { x: -26, y: -20, z: -70, roll: -0.012 }],
        [0.34, { x: 0, y: 26, z: 60, roll: 0 }, "settle"],
        [0.88, { y: TOWER.light - 330, z: 250 }, "crane"],
        [1, { z: 800 }, "drop"],
      ],
      draw(f) {
        const { c, w, h, u, age } = f;
        shade(c, w, h, "#0a1c30");
        const wide = Math.max(1, w / 1150);
        c.save();
        c.translate(w / 2, h / 2);
        c.scale(wide, wide);
        c.translate(-w / 2, -h / 2);
        tower(f, 0);
        c.restore();
        // The ship that is smuggling him in rides across the front of the storm.
        const wet = ease((f.v.y - 190) / 190);
        if (wet < 1) {
          surge(f, -120, 238 + 8 * S(age * 1.6), "sea");
          prop(f, 4, -470, mix(-70, -330, u * 2.4), 318 + 8 * S(age * 2.1), 330, 1, 0.035 * S(age * 1.7));
          weather(f, "rain", 54);
        } else weather(f, "bubble", 46);
        // A sea king goes past between the lens and the wall.
        const pass = (age - 3.1) / 1.5;
        if (pass > 0 && pass < 1)
          void figure(c, "king", Math.floor(age * 7) % 4, f.v.x + mix(1000, -1000, pass), f.v.y + 170 + 26 * S(pass * 3), 470, { tint: "#061c33", share: 0.6 });
        title(f, "IMPEL DOWN", "THE GREAT UNDERSEA PRISON", 0.55, 2.5);
      },
    },
  ],
  orders: [
    {
      secs: 1.9,
      cam: [[0, { z: -60, roll: 0.02 }], [1, { z: 110, x: 14, roll: -0.012 }, "settle"]],
      hits: [[0.75, 1]],
      draw(f) {
        room(f, "hall", 700, 1.3);
        shade(f.c, f.w, f.h, "#160a1f8c");
        at(f, 0, () => notice(f, 0, -44, 1.18 * Math.min(1, f.w / 440), f.t));
        weather(f, "ember", 24);
      },
    },
    {
      secs: 1.5,
      cam: [[0, { x: -40 }], [1, { x: 12, y: -6 }, "settle"]],
      draw(f) {
        room(f, "bridge", 500, 1.35, 60);
        shade(f.c, f.w, f.h, "#120b2a66");
        reaction(f, "guard", 0.2 + f.t * 0.62, 120, 560, 46, -1);
        at(f, -140, () => {
          f.c.save();
          f.c.translate(-250 * f.k, 118);
          drawCall(f.c, f.a.phone, f.age, false, f.calm);
          f.c.restore();
        });
      },
    },
    {
      secs: 2.6,
      cam: [[0, { y: 40, z: -190 }], [0.62, { y: -28, z: 70 }], [1, { y: -84, z: 240 }, "crane"]],
      draw(f) {
        const { t } = f;
        room(f, "vault", 420, 1.25);
        // The chains run up out of the top of the frame, wherever the camera goes.
        at(f, 0, () => void figure(f.c, "ace", pose(t, 0.75, 0.95, 1.12), 0, 250, 560 * Math.max(0.74, f.k), { ...NIGHT, rim: "#9fd0ff" }));
        // The camera goes in between the bars, so they part to either side of him.
        // A narrow screen has no room for them beside his face.
        const part = 34 + 70 * ease(f.u);
        if (f.w >= 640) {
          prop(f, 0, -400, -250 - part, 330, 470);
          prop(f, 0, -400, 262 + part, 330, 470, -1);
        }
        weather(f, "ember", 12);
        nameplate(f, "PORTGAS D. ACE", "“FIRE FIST” · SENTENCED TO DIE", 1.15, -1);
      },
    },
  ],
  card: [
    {
      secs: 2.4,
      cam: [[0, { x: -26, y: 14, z: -40 }], [1, { x: 22, y: -16, z: 170, roll: -0.03 }, "crane"]],
      draw(f) {
        room(f, f.ending ? "prison" : "hall", 800, 1.3, 0, f.ending ? -30 : 0);
        shade(f.c, f.w, f.h, f.ending ? "#1a0c2a55" : "#0c0a2499");
        const i = pose(f.t, 0.7, 1.45, 2.02);
        at(f, 0, () => void figure(f.c, "palm", i, -30 * f.k, 262 - 150 * (1 - f.k), 560 * Math.max(0.58, f.k), f.ending ? DUSK : EMBER));
        weather(f, "ember", 30);
      },
    },
    {
      secs: 1.6,
      cam: [[0, { z: 20, roll: 0.025 }], [1, { z: 150, roll: 0 }, "settle"]],
      draw(f) {
        room(f, f.ending ? "prison" : "vault", 620, 1.5);
        shade(f.c, f.w, f.h, "#0d082488");
        at(f, 0, () => void figure(f.c, "face", pose(f.t, 0.5, 0.68), 0, 306, 620, EMBER));
        weather(f, "ember", 24);
      },
    },
    {
      secs: 9,
      cam: [[0, { x: 60, z: -30 }], [0.3, { x: -20, z: 60 }, "crane"], [1, { x: -30, z: 130 }]],
      draw(f) {
        const { c, a, t, ending } = f;
        if (ending) {
          room(f, "prison", 1500, 1.5, 0, 40);
          at(f, 640, () => ship(f, -60 + t * 16, 108, 0.62, true));
          surge(f, 420, 118, "sea");
        } else room(f, "hall", 900, 1.35);
        // It pulls against his grip, straight for the way ahead.
        const tug = ease(t / 1.6), flutter = on(f.age) * 5;
        at(f, 150 + tug * 90, () => drawVivre(c, a.vivre, f.age, (ending ? 96 : 118) * f.k + tug * 40 * f.k, -34 - tug * 26 + 5 * S(flutter), 62, 0.25 + 0.12 * S(flutter * 1.3)));
        at(f, -110, () => void figure(c, "back", t > 1.5 ? 3 : Math.floor(f.age * 7) % 3, -120 * f.k, 286, 520, ending ? DUSK : NIGHT));
        if (ending) prop(f, 4, -330, 160, 330, 300);
        weather(f, ending ? "rain" : "ember", ending ? 26 : 26);
      },
    },
  ],
  // Straight down, one floor for every beat.
  descent: [
    {
      secs: 5.8,
      cam: [[0, { roll: -0.09, zoom: 1.02 }], [0.5, { roll: 0.1, x: 18 }, "rail"], [0.86, { roll: -0.05, x: 0 }], [1, { roll: 0.02, zoom: 1.12 }, "drop"]],
      hits: [[0.1, 0.5]],
      draw(f) {
        const { c, w, h, t, u, age } = f, trip = u * 6 * 0.999, floor = Math.floor(trip), beat = (trip % 1) * (5.8 / 6);
        // Nobody in frame: this is what he sees. Each floor catches, then lets go, faster than the last
        tunnel(f, "down", t * 1.15 + t * t * 0.16 + 0.1 * S(unit(beat / 0.5) * Math.PI), 1);
        shade(c, w, h, washes[floor]);
        rush(f, 0, 0, "#f3e6d02e", 40, 0.44);
        // The paper pulls ahead, straight down the middle, and is all there is to follow
        const flap = on(age), ahead = 1 - (1 - unit(t / 0.6)) ** 3, gone = unit((t - 5.2) / 0.6) ** 2;
        at(f, -260 + 560 * ahead + 900 * gone, () => drawVivre(c, f.a.vivre, age, (30 * S(age * 1.9) + 9 * S(flap * 5)) * f.k, 34 + 20 * S(age * 2.6), 104, 0.4 * S(flap * 4) + age * 0.5));
        for (let i = 0; i < 9; i++) {
          // Broken stone falls alongside, some of it past the lens.
          const near = (age * 0.9 + rnd(i + 30)) % 1;
          at(f, 600 - near * 1250, () => {
            c.save();
            c.translate((rnd(i + 7) - 0.5) * 760, (rnd(i + 17) - 0.5) * 420);
            c.rotate(i + age * 2);
            fill(c, "M-12,-10 L9,-9 L15,3 L5,12 L-13,6Z", "#150d1c");
            c.restore();
          });
        }
        // The name of the floor lands with the floor.
        const u2 = f.calm ? 1 : unit(beat / 0.13), k = 1 + (1 - u2) ** 2 * 0.7;
        c.save();
        c.translate(w / 2, h * 0.25);
        c.rotate(-0.03);
        c.scale(k, k);
        c.globalAlpha = Math.min(u2 * 1.6, f.calm ? 1 : unit((0.96 - beat) / 0.08));
        c.textAlign = "center";
        c.lineJoin = "round";
        const px = Math.min(42, w * 0.066);
        c.font = `400 ${px}px ${display(c)}`;
        c.lineWidth = px * 0.24;
        c.strokeStyle = "#120b18";
        c.strokeText(levels[floor], 0, 4);
        c.strokeText(levels[floor], 0, 0);
        c.fillStyle = "#f6ead0";
        c.fillText(levels[floor], 0, 0);
        tag(c, "LEVEL " + (floor + 1), 0, -px * 1.1, 13);
        c.restore();
      },
    },
  ],
  venom: [
    {
      secs: 2.7,
      cam: [[0, { y: 90, z: 60 }], [0.46, { y: -46, z: 10 }, "crane"], [0.62, { y: -46, z: 40 }], [1, { y: -34, z: 210, roll: 0.03 }, "snap"]],
      hits: [[1.72, 1]],
      draw(f) {
        const { t } = f;
        warm("hydra");
        room(f, 4, 700, 1.5);
        shade(f.c, f.w, f.h, "#20062e99");
        if (t > 1.68) rush(f, 0, -30, "#b46be055", 40, 0.5);
        at(f, 0, () => void figure(f.c, "warden", pose(t, 0.85, 1.25, 1.68), 0, 292, 580 * Math.max(0.62, f.k), TOXIC));
        surge(f, -200, 246 - 30 * f.u, "venom");
        nameplate(f, "MAGELLAN", "CHIEF WARDEN", 0.35, 1);
      },
    },
    {
      secs: 2,
      cam: [[0, { x: 130, z: 60 }], [0.42, { x: 20, z: 110 }, "settle"], [1, { x: -110, z: 190, roll: -0.03 }, "settle"]],
      hits: [[0.62, 1.3]],
      draw(f) {
        const { c, t, k } = f;
        sheetOf("hydra");
        room(f, 4, 620, 1.5);
        shade(c, f.w, f.h, "#1b003655");
        ground(f, 104, "#3a1c46", "#1a0b24");
        const lance = [24, 26, 27, 28, 29, 30, 31, 31, 31, 32, 33, 34, 35];
        const back = ease((t - 0.62) / 0.5);
        at(f, 0, () => {
          disc(c, 130 * k, 104, 96 * k, 9, "#12071c");
          disc(c, (-96 - back * 86) * k, 104, 54 * k, 7, "#12071c");
          action(c, "rise", t < 0.5 ? 0 : t < 0.62 ? 1 : 1 + pose(t, 0.62, 0.74, 0.88, 1.02, 1.18, 1.36), (-96 - back * 86) * k, 105, 196 * k);
          c.save();
          c.translate(130 * k, 104);
          c.scale(-1, 1);
          const ready = stamp(c, "hydra", lance[Math.min(12, Math.floor(t * 10.5))], 1.36 * k);
          c.restore();
          if (!ready) action(c, "duel", 7, 118 * k, 104, 280 * k, -1);
        });
        prop(f, 2, -380, -250, 330, 520);
        surge(f, -210, 214 - 40 * ease(t / 2), "venom");
      },
    },
    {
      secs: 9,
      cam: [[0, { y: 20, z: -40, roll: 0.05 }], [0.24, { y: 0, z: 120, roll: 0 }, "crane"], [1, { z: 190 }]],
      draw(f) {
        room(f, 4, 700, 1.7, 0, 80);
        shade(f.c, f.w, f.h, "#12041fa8");
        at(f, 0, () => void figure(f.c, "burnt", pose(f.t, 0.5, 0.95, 1.5), 0, 276, 560 * Math.max(0.66, f.k), TOXIC));
        surge(f, -260, 214 - 34 * unit(f.t / 2), "venom");
      },
    },
  ],
  ice: [
    {
      // Found from above, very small.
      secs: 2.1,
      cam: [[0, { y: -150, z: -220, roll: 0.02 }], [1, { y: 36, z: 190, roll: 0 }, "crane"]],
      draw(f) {
        const { c } = f, y = mark(f, 122);
        footing(f, "ice", 700, 1.3, 0, y);
        at(f, 0, () => {
          hollow(c, 0, y - 3, 84);
          action(c, "rise", f.t < 1.5 ? 7 : 8, 0, y, 170);
        });
        // Low enough that their undersides never show, and clear of him on a narrow screen
        const low = Math.max(0, f.h - 540) * 0.62;
        prop(f, 5, -330, -300 - 40 * (1 - f.k), 330 + low, 420);
        prop(f, 5, -430, 320 + 40 * (1 - f.k), 360 + low, 380, -1);
        weather(f, "snow", 130);
      },
    },
    {
      // Alongside him, with the pack between him and the lens.
      secs: 2.5,
      follow: true,
      cam: [[0, { x: -150, z: 40 }], [0.72, { x: 70, z: 130 }, "crane"], [1, { x: 90, z: 200 }, "crane"]],
      hits: [[1.86, 0.5]],
      draw(f) {
        const { c, t, k, age } = f;
        // Every drawing of the run covers the ground its own stride covers, and he moves only when the drawing does
        const step = Math.floor(Math.min(t, 1.75) * 13), slide = pose(t, 1.8, 1.88, 1.98) / 3, x = (-506 + 27 * step + 23 * slide) * k, y = mark(f, 128);
        footing(f, "ice", 420, 1.5, 40, y);
        at(f, 60, () => {
          for (let i = 0; i < 2; i++) {
            const px = x - (210 + i * 120) * k;
            disc(c, px, y - 8, 46 * k, 5 * k, "#2b6fb0");
            action(c, "pack", Math.floor((age * 14 + i * 3) % 8), px, y - 7, 130 * k);
          }
        });
        at(f, 0, () => {
          // The tracks he has already made
          for (let i = 0; i < 9; i++) {
            const mx = (-300 + i * 44) * k;
            if (mx < x - 30 * k) disc(c, mx, y - (i % 2 ? 5 : 0), 12 * k, 2.6 * k, "#2b6fb0");
          }
          disc(c, x, y - 2, (slide > 0 ? 78 : 50) * k, 7 * k, "#2b6fb0");
          hollow(c, 170 * k, y - 3, 72 * k);
          action(c, "rise", 8, 176 * k, y, 172 * k, -1);
          action(c, "rescue", t < 1.75 ? step % 8 : 8 + pose(t, 1.88, 2, 2.14), x, y, 226 * k);
          for (let i = 0; i < 9; i++) {
            const p = (age * 2.6 + i / 9) % 1, r = (4 + 6 * rnd(i)) * (1 - p) * k * (t < 2.1 ? 1 : 0);
            disc(c, x - (20 + 70 * p) * k, y - 4 - 34 * S(p * 3) * rnd(i + 3), r, r, "#f3fbff");
          }
        });
        const leap = unit((t - 0.35) / 1.1);
        at(f, -330, () => action(c, "pack", Math.floor((age * 13) % 8), mix(-620, 640, leap), y + 66 - 60 * S(leap * Math.PI), 300));
        weather(f, "snow", 120);
      },
    },
    {
      secs: 9,
      cam: [[0, { x: 20 }], [1, { x: -20 }, "rail"]],
      draw(f) {
        room(f, "ice", 500, 1.9, -160);
        shade(f.c, f.w, f.h, "#10224a80");
        closeup(f, "cry", pose(f.t, 0.35, 0.6, 0.85, 1.15), -90, 560, 60);
        weather(f, "snow", 90);
      },
    },
  ],
  shelter: [
    {
      secs: 3.1,
      cam: [[0, { x: -40, y: 20, z: -120 }], [1, { x: 0, y: 0, z: 210 }, "crane"]],
      draw(f) {
        const { c, t, k } = f, step = Math.floor(t * 4), walk = -130 + step * 17, y = mark(f, 128);
        footing(f, "ice", 700, 1.25, 0, y);
        at(f, 0, () => {
          // Bent double under the weight of him.
          for (let i = 1; i < 9; i++) disc(c, (-130 + step * 17 - i * 34 + (step % 2) * 17) * k, y - (i % 2 ? 5 : 0), 12 * k, 2.6 * k, "#2b6fb0");
          disc(c, walk * k, y - 6, 66 * k, 7 * k, "#2b6fb0");
          figure(c, "carry", step % 4, walk * k, y + 4, 236 * Math.max(0.7, k), { ...COLD, share: 0.12 });
        });
        prop(f, 5, -300, 350, 400 + Math.max(0, f.h - 540) * 0.62, 430, -1);
        weather(f, "snow", 150);
      },
    },
    {
      // The wall opens, and the warm light is wider than the door.
      secs: 9,
      cam: [[0, { z: 60 }], [0.45, { z: 150 }, "crane"], [1, { z: 300, y: -10 }]],
      hits: [[0.3, 0.5]],
      draw(f) {
        const { c, t, w, h } = f, open = f.calm ? 1 : ease((t - 0.3) / 0.9);
        room(f, "ice", 420, 1.9, 0, 30);
        const wide = 190 * open;
        at(f, 380, () => {
          if (wide < 2) return;
          c.save();
          c.beginPath();
          c.roundRect(-wide / 2, -100, wide, 236, [wide / 2, wide / 2, 0, 0]);
          c.lineWidth = 9;
          c.strokeStyle = "#0d2342";
          c.stroke();
          c.fillStyle = "#ffcf73";
          c.fill();
          c.clip();
          const img = f.a.depths;
          if (img.naturalWidth) c.drawImage(img, 1, (img.naturalHeight / 4) * 3 + 1, img.naturalWidth / 2 - 2, img.naturalHeight / 4 - 2, -230, -106, 460, 244);
          c.restore();
          // Light on the snow, cut to the shape of the doorway.
          c.fillStyle = "#f3bd86";
          c.globalAlpha = 0.72;
          c.beginPath();
          c.moveTo(-wide / 2, 136);
          c.lineTo(wide / 2, 136);
          c.lineTo(wide * 1.5, 330);
          c.lineTo(-wide * 1.5, 330);
          c.fill();
          c.globalAlpha = 1;
        });
        if (t > 1.05) {
          const step = 1 - (1 - unit((t - 1.05) / 0.5)) ** 3;
          c.save();
          c.translate((1 - step) * w * 0.5, 0);
          reaction(f, "inazuma", (t - 1.3) * 0.5, 210, 500, 30, -1);
          c.restore();
        }
        weather(f, "snow", 110);
        void h;
      },
    },
  ],
  treatment: [
    {
      secs: 1.5,
      cam: [[0, { x: -70, y: 10, z: -60 }], [1, { x: 0, z: 110 }, "crane"]],
      draw(f) {
        const { c, t, k } = f;
        room(f, 6, 600, 1.45);
        shade(c, f.w, f.h, "#18082655");
        ground(f, 104, "#6b3a5e", "#2f1633");
        at(f, 0, () => {
          disc(c, 104 * k, 105, 90 * k, 8, "#1c0d22");
          disc(c, -72 * k, 105, 66 * k, 7, "#1c0d22");
          action(c, "rise", 7, -72 * k, 104, 200 * k);
          action(c, "duel", 8 + pose(t, 0.6, 0.9, 1.2), 104 * k, 105, 296 * k, -1);
        });
        crowd(f, 0, -300, 190);
      },
    },
    {
      // Up close, from where the patient lies.
      secs: 1.6,
      cam: [[0, { x: 20, y: 24, z: -30, roll: 0.03 }], [0.62, { x: 0, y: 0, z: 50 }, "settle"], [1, { x: -36, y: -6, z: 250, roll: -0.05 }, "snap"]],
      hits: [[1.16, 1.3]],
      draw(f) {
        const { t } = f;
        room(f, 6, 640, 1.7, 60);
        shade(f.c, f.w, f.h, "#1a082a80");
        if (t > 1.1) rush(f, -90 * f.k, 0, "#ffe9a455", 40, 0.44);
        at(f, 0, () => void figure(f.c, "ivan", pose(t, 0.42, 0.86, 1.12), f.w < 640 ? -70 : 30, 286, 590 * Math.max(0.6, f.k), SHOW));
        nameplate(f, "IVANKOV", "LEADER OF NEWKAMA LAND", 0.2, 1);
      },
    },
    {
      secs: 9,
      by: "flash",
      cam: [[0, { z: -40, roll: 0.09 }], [0.14, { z: 70, roll: 0.03 }, "settle"], [1, { z: 260, roll: -0.05 }]],
      hits: [[0, 0.8], [1.2, 0.6], [2.4, 0.7]],
      draw(f) {
        const { t } = f;
        room(f, 6, 600, 1.8);
        shade(f.c, f.w, f.h, "#200a30a8");
        rush(f, 0, 0, t % 1.2 < 0.5 ? "#e57bd94a" : "#8a4bc03a", 36, 0.5);
        const throe = Math.floor(t * 6) % 7;
        at(f, 0, () => void figure(f.c, "burnt", t < 0.3 ? 1 : t > 3 ? 3 : [0, 1, 1, 2, 2, 1, 0][throe], 5 * S(on(t) * 40), 276, 560 * Math.max(0.66, f.k), TOXIC));
      },
    },
  ],
  clock: [
    {
      secs: 3.4,
      cam: [[0, { x: 60, y: -40, z: -140 }], [1, { x: -20, y: 6, z: 130 }, "crane"]],
      draw(f) {
        const { c, t, k } = f;
        room(f, 6, 900, 1.5);
        shade(c, f.w, f.h, "#150a2c99");
        at(f, 380, () => dial(c, 0, -70, 150, 20 * ease(f.age / 6)));
        ground(f, 112, "#6b3a5e", "#2f1633");
        at(f, 0, () => {
          disc(c, 0, 113, 70 * k, 8, "#1c0d22");
          action(c, "rescue", 12 + pose(t, 0.7, 1, 1.3), 0, 114, 214 * k);
        });
        crowd(f, pose(t, 0.9, 1.7), -230, 214);
      },
    },
    {
      secs: 9,
      cam: [[0, { x: -14 }], [1, { x: 14, y: -8 }, "rail"]],
      draw(f) {
        const { c, t } = f;
        room(f, 6, 560, 1.8, 120);
        shade(c, f.w, f.h, "#150a2c80");
        at(f, 300, () => dial(c, 200 * f.k, -80, 118, 20 * ease(f.age / 6)));
        portrait(f, "bon", delivery(t), -170, 540, 70);
        crowd(f, 2 + (Math.floor(t * 4) % 2), -300, 236);
      },
    },
  ],
  recovery: [
    {
      secs: 1.5,
      cam: [[0, { z: 60 }], [1, { z: 210 }, "settle"]],
      draw(f) {
        room(f, 6, 600, 1.8);
        shade(f.c, f.w, f.h, "#1a0a2ca0");
        at(f, 0, () => void figure(f.c, "face", pose(f.t, 0.45, 0.62, 0.95), 0, 306, 620, SHOW));
      },
    },
    {
      secs: 2.2,
      by: "flash",
      cam: [[0, { y: 60, z: 40 }], [0.42, { y: -84, z: -10 }, "settle"], [0.8, { y: 0, z: 60 }, "drop"], [1, { y: 6, z: 100 }, "snap"]],
      hits: [[1.72, 1.2]],
      draw(f) {
        const { c, t, k } = f, p = unit(t / 1.72), air = S(Math.PI * p);
        room(f, 6, 700, 1.7, 0, -30);
        ground(f, 104, "#8a5168", "#3a1c3e");
        at(f, 160, () => action(c, "duel", 8 + pose(t, 0.4, 0.9), 220 * k, 96, 240 * k, -1));
        at(f, 0, () => {
          disc(c, 0, 106, (74 - 40 * air) * k, 8 - 4 * air, "#1c0d22");
          action(c, "vault", p < 1 ? 4 + Math.floor(p * 9.9) : 14 + pose(t, 1.95), 0, 105 - 172 * air, 200 * k);
        });
        crowd(f, 1 + pose(t, 0.6, 1.2), -260, 214);
        weather(f, "ember", 30);
      },
    },
    {
      // The whole house behind him, and he runs at us.
      secs: 9,
      cam: [[0, { z: -120, y: 14 }], [1, { z: 20, y: 0 }, "rail"]],
      draw(f) {
        room(f, "hall", 800, 1.35);
        shade(f.c, f.w, f.h, "#3a183033");
        charge(f, 0, SHOW);
        portraitCrowd(f);
      },
    },
  ],
  cell: [
    {
      secs: 2.9,
      cam: [[0, { x: 60, y: 30, z: -110 }], [1, { x: -10, y: -6, z: 260 }, "crane"]],
      draw(f) {
        const { c, age } = f;
        // Nobody. Two open cuffs, still wet.
        room(f, "cell", 300, 1.35);
        prop(f, 1, -260, 250, 60, 420, 1, 0.09 * S(age * 1.3));
        prop(f, 0, -420, -290, 330, 520);
        drops(c, f);
      },
    },
    {
      secs: 9,
      cam: [[0, { x: 34, y: 14, z: -20 }], [0.5, { x: 0, y: -14, z: 80 }, "crane"], [1, { y: -60, z: 130 }]],
      draw(f) {
        const { c, t } = f, pull = ease((t - 0.5) / 1.5), sway = on(f.age);
        room(f, "vault", 640, 1.4, 0, -30);
        at(f, 90, () => drawVivre(c, f.a.vivre, f.age, (100 - 30 * pull) * f.k, 40 - 190 * pull + 5 * S(sway * 5), 60, -0.5 + pull * 0.8 + 0.08 * S(sway * 7)));
        at(f, -110, () => void figure(c, "back", t > 2 ? 3 : Math.floor(f.age * 4) % 3, -130 * f.k, 292, 520, NIGHT));
        drops(c, f);
        weather(f, "ember", 18);
      },
    },
  ],
  alarm: [
    {
      // From the waterline, with the bow going over us.
      secs: 3.6,
      cam: [[0, { x: 30, y: 26, z: -170, roll: 0.03 }], [1, { x: -20, y: -36, z: 190, roll: -0.03 }, "crane"]],
      hits: [[1.5, 0.6]],
      draw(f) {
        const { t, age } = f;
        room(f, "prison", 1500, 1.7, 0, 60);
        surge(f, 500, 96, "sea");
        at(f, 0, () => void figure(f.c, "bow", 0, (60 - t * 30) * f.k, 188 + 11 * S(age * 1.5), 560, { ...DUSK, turn: 0.03 * S(age * 1.5 + 1) }));
        spray(f, -40, (-60 - t * 30) * f.k, 178, 1.2, 34);
        surge(f, -140, 176 + 12 * S(age * 1.6), "sea");
        weather(f, "rain", 60);
      },
    },
    {
      secs: 9,
      cam: [[0, { x: -70, z: -30 }], [1, { x: 40, z: 90 }]],
      draw(f) {
        const { t } = f;
        room(f, "prison", 1300, 1.5, 160);
        at(f, 420, () => ship(f, 10 + t * 46, 92, 0.98 - t * 0.09, false));
        surge(f, 420, 104, "sea");
        prop(f, 0, -330, -230, 340, 520);
        prop(f, 2, -420, 215, 330, 560, -1);
        weather(f, "rain", 40);
      },
    },
  ],
  climbing: [
    {
      secs: 3.1,
      cam: [[0, { x: 40, y: 20, z: -90 }], [0.6, { x: 0, y: 0, z: 90 }, "crane"], [1, { y: -76, z: 40 }, "snap"]],
      hits: [[2.02, 1.1]],
      draw(f) {
        room(f, "vault", 640, 1.5, 0, -30);
        shade(f.c, f.w, f.h, "#1e0f1a4d");
        at(f, 0, () => void figure(f.c, "sand", pose(f.t, 0.9, 1.6, 2), 0, 276, 560 * Math.max(0.66, f.k), NIGHT));
        if (f.t > 2) rubble(f, f.t - 2, 0, -260, 1, 16);
        nameplate(f, "CROCODILE", "FORMER WARLORD", 0.4, 1);
      },
    },
    {
      // From the floor of the shaft. The lid goes, and daylight comes down with the stones.
      secs: 9,
      cam: [[0, { z: 0 }], [0.4, { z: 160, roll: 0.05 }, "settle"], [1, { z: 380, roll: 0.14 }, "rail"]],
      hits: [[0.24, 1.4]],
      draw(f) {
        const { c, w, h, t } = f;
        room(f, "up", 0, 1.12);
        if (t < 0.24) {
          disc(c, w / 2, h / 2, 74, 74, "#150c1e");
          rush(f, 0, 0, "#120a1a", 30, 0.16);
        }
        rubble(f, t - 0.2, 0, 0, 1.1, 34);
        at(f, 160 + t * 130, () => void figure(c, "fall", 1, 0, 130 - t * 14, 250, { ...NIGHT, turn: 0.12 * S(f.age * 1.4) }));
        surge(f, -200, 250 - t * 52, "venom");
      },
    },
  ],
  upward: [
    {
      secs: 2.8,
      cam: [[0, { z: -90, y: 22 }], [1, { z: 40, y: 4 }, "rail"]],
      hits: [[0.9, 0.5], [1.9, 0.6]],
      draw(f) {
        room(f, "hall", 800, 1.4);
        shade(f.c, f.w, f.h, "#28083c59");
        // It fills the corridor behind him.
        at(f, 330, () => void figure(f.c, "warden", 3, 0, 430 - 60 * f.u - 22 * S(f.age * 4), 860, { tint: "#4a1a78", share: 0.52, rim: "#d9a0ff" }));
        charge(f, 0, TOXIC);
        surge(f, -90, 190 - 46 * f.u + 7 * S(f.age * 5), "venom");
      },
    },
    {
      secs: 9,
      cam: [[0, { roll: -0.08, zoom: 1 }], [1, { roll: 0.1, zoom: 1.25 }, "rail"]],
      draw(f) {
        const { t } = f;
        tunnel(f, "up", t * 0.62, 1);
        leaper(f, NIGHT);
        surge(f, -160, 206 + 14 * S(t * 2), "venom");
      },
    },
  ],
  shaft: [
    {
      secs: 3.4,
      cam: [[0, { roll: -0.1, z: 0 }], [1, { roll: 0.06, z: 420 }, "crane"]],
      draw(f) {
        room(f, "up", 0, 1.12);
        shade(f.c, f.w, f.h, "#5a16202e");
        prop(f, 1, -360, -240, 90, 460, 1, 0.08 * S(f.age * 1.4));
        prop(f, 1, -300, 280, 120, 460, -1, 0.06 * S(f.age * 1.2 + 1));
        weather(f, "ember", 60);
      },
    },
    {
      secs: 9,
      cam: [[0, { x: 26, z: 40, roll: 0.03 }], [1, { x: -10, z: 220, roll: 0 }, "crane"]],
      draw(f) {
        const { t } = f;
        room(f, "shaft", 640, 1.6, 0, 40);
        shade(f.c, f.w, f.h, "#3a0d2059");
        at(f, 0, () => void figure(f.c, "face", pose(t, 0.7, 0.9), 0, 306, 620, EMBER));
        surge(f, -260, 280 - 40 * unit(t / 3), "fire");
        weather(f, "ember", 60);
      },
    },
  ],
  wake: [
    {
      secs: 3.1,
      cam: [[0, { roll: 0.06, zoom: 1 }], [0.7, { roll: -0.06, zoom: 1.12 }, "rail"], [1, { roll: 0, zoom: 1.5 }, "drop"]],
      draw(f) {
        const { t } = f;
        tunnel(f, "down", t * 0.75 + t * t * 0.16);
        rush(f, 0, 0, "#ffe2b02e", 38, 0.44);
        weather(f, "ember", 60);
      },
    },
    {
      // It answers.
      secs: 9,
      by: "flash",
      cam: [[0, { y: 30, z: -60 }], [0.3, { y: -10, z: 60 }, "settle"], [1, { y: -40, z: 130 }]],
      hits: [[0, 1.4], [1.3, 0.6], [2.5, 0.6]],
      draw(f) {
        const { t } = f, up = ease(t / 0.8);
        room(f, "shaft", 700, 1.6, 0, 20);
        surge(f, 300, mix(300, 20, up) - t * 12, "fire");
        for (const s of [-1, 1]) gobs(f, 160, (t + (s > 0 ? 0.6 : 0)) % 1.7, s * 230 * f.k, 120, 14);
        charge(f, 6, EMBER);
        surge(f, -90, mix(420, 168, up) - t * 5, "fire");
        weather(f, "ember", 90);
      },
    },
  ],
  ledges: [
    {
      secs: 4,
      cam: [[0, { y: 40, z: 0 }], [1, { y: -640, z: 60 }, "rail"]],
      hits: [[0.86, 0.4], [1.86, 0.4], [2.86, 0.4]],
      draw: (f) => stairs(f),
    },
    {
      secs: 9,
      cam: [[0, { roll: 0.08, z: 40 }], [1, { roll: -0.06, z: 470 }, "crane"]],
      draw(f) {
        room(f, "up", 0, 1.12);
        shade(f.c, f.w, f.h, "#7a24141f");
        leaper(f, EMBER);
        surge(f, -160, 226, "fire");
        weather(f, "ember", 60);
      },
    },
  ],
  boat: [
    {
      secs: 2.6,
      cam: [[0, { x: -40, y: 20, z: -150, roll: -0.03 }], [1, { x: 20, y: -30, z: 150, roll: 0.02 }, "crane"]],
      hits: [[1.2, 0.6]],
      draw(f) {
        const { t, age } = f;
        room(f, "prison", 1500, 1.6, 0, 50);
        surge(f, 500, 96, "sea");
        at(f, 0, () => void figure(f.c, "bow", 0, (-20 + t * 24) * f.k, 188 + 11 * S(age * 1.5), 540, { ...DUSK, dir: -1, turn: -0.03 * S(age * 1.5 + 1) }));
        spray(f, -40, (90 + t * 24) * f.k, 178, 1.2, 34);
        surge(f, -140, 176 + 12 * S(age * 1.6), "sea");
        weather(f, "rain", 50);
      },
    },
    {
      secs: 2.2,
      cam: [[0, { x: -170, z: 200 }], [1, { x: 150, z: 240 }, "rail"]],
      draw(f) {
        room(f, "prison", 1300, 1.8, 60);
        at(f, 0, () => ship(f, 0, 126, 1.08, true));
        surge(f, -40, 128, "sea");
        prop(f, 4, -420, 60, 360, 360);
        weather(f, "rain", 40);
      },
    },
    {
      secs: 9,
      cam: [[0, { x: 20 }], [1, { x: -12, y: -6 }, "settle"]],
      draw(f) {
        if (boards(f.g, "Buggy")) {
          room(f, "prison", 900, 1.9, 200);
          shade(f.c, f.w, f.h, "#20103040");
          reaction(f, "buggy", f.t * 0.36, 110, 560, 80, -1);
        } else {
          room(f, "gates", 800, 1.3);
          at(f, -110, () => void figure(f.c, "back", Math.floor(f.age * 7) % 3, -120 * f.k, 286, 520, DUSK));
        }
        weather(f, "rain", 40);
      },
    },
  ],
  switch: [
    {
      secs: 1.5,
      cam: [[0, {}], [1, { y: -8 }, "rail"]],
      draw(f) {
        room(f, "bridge", 560, 1.7, -120);
        shade(f.c, f.w, f.h, "#1a0f2a55");
        portrait(f, "magellan", delivery(f.t), -110, 540, 70);
      },
    },
    {
      secs: 2,
      cam: [[0, { x: -90, z: 40 }], [0.7, { x: -30, z: 140 }, "crane"], [1, { x: 70, z: 70 }, "snap"]],
      hits: [[0.8, 0.7], [1.62, 1]],
      draw(f) {
        const { t } = f;
        control(f, pose(t, 0.3, 0.45, 0.6, 0.7), unit((t - 0.4) / 0.42), t < 1.5 ? 0 : ease((t - 1.5) / 0.3), false);
      },
    },
    {
      secs: 9,
      cam: [[0, { x: 0, z: 90 }], [0.2, { x: -60, z: 260 }, "snap"], [1, { x: -70, z: 330 }]],
      hits: [[0.75, 0.7]],
      draw(f) {
        const { c, t, k } = f, puff = unit((t - 0.7) / 0.6);
        control(f, 7, 1, 1, t > 0.88);
        if (puff > 0 && puff < 1)
          at(f, -10, () => {
            for (const [grow, color] of [[3, "#5b2f58"], [0, "#ffd7eb"]] as const)
              for (let i = 0; i < 18; i++) {
                const a = i * 2.4, r = k * (24 + 120 * puff) * (0.6 + 0.5 * rnd(i)), size = k * S(on(puff, 14) * Math.PI) * (22 + rnd(i + 24) * 44);
                if (size > 0) disc(c, -110 * k + r * Math.cos(a), -10 + r * S(a) * 0.95, size + grow, size + grow, color);
              }
          });
      },
    },
  ],
  gates: [
    {
      // Two leaves taller than the clouds.
      secs: 2.7,
      cam: [[0, { y: -60, z: -80 }], [1, { y: 26, z: 230 }, "crane"]],
      hits: [[0.45, 1.1]],
      draw(f) {
        leaves(f, ease((f.t - 0.45) / 2.6));
        weather(f, "rain", 60);
      },
    },
    {
      secs: 2.3,
      cam: [[0, { x: 40, z: -110 }], [1, { x: -10, z: 90 }, "crane"]],
      draw(f) {
        const { t } = f;
        room(f, "bridge", 420, 1.35);
        at(f, 0, () => {
          disc(f.c, 0, 206, 92, 9, "#160d1c");
          figure(f.c, "coat", t > 1.35 ? 3 : Math.floor(f.age * 7) % 3, 0, 214, 400, { ...DUSK, from: 1 });
        });
        weather(f, "ember", 14);
      },
    },
    {
      // The two ends of one call.
      secs: 9,
      by: "flash",
      cam: [[0, { x: -10 }], [1, { x: 10 }, "rail"]],
      draw(f) {
        const { c, t, w, h, cx } = f, slide = f.calm ? 1 : 1 - (1 - unit(t / 0.24)) ** 3;
        const top = cx * 1.1, foot = cx * 0.78;
        const side = (left: boolean, draw: () => void) => {
          c.save();
          c.translate((1 - slide) * (left ? -w : w) * 0.5, 0);
          c.beginPath();
          c.moveTo(left ? 0 : w, 0);
          c.lineTo(top, 0);
          c.lineTo(foot, h);
          c.lineTo(left ? 0 : w, h);
          c.clip();
          draw();
          c.restore();
        };
        side(false, () => {
          room(f, "prison", 900, 1.8, 180);
          shade(c, w, h, "#20103033");
          portrait(f, "tears", t < 1.35 ? 0 : delivery(t), 235, 500, 60, -1);
        });
        side(true, () => {
          room(f, "bridge", 560, 1.8, -160);
          shade(c, w, h, "#2a102a4d");
          const cry = t < 0.9 ? pose(t, 0.24, 0.45, 0.7) : t < 1.6 ? 3 + pose(t, 1, 1.15, 1.3) : 7;
          closeup(f, "cry", cry, -235, 500, 40);
        });
        c.save();
        c.translate((1 - slide) * -w * 0.5, 0);
        seg(c, top, -8, foot, h + 8, "#120b18", 13);
        seg(c, top, -8, foot, h + 8, "#f0cf86", 5);
        c.restore();
        c.save();
        c.translate(cx * 0.95, h * 0.66);
        const s = Math.min(1, w / 560) * slide;
        c.scale(s, s);
        drawCall(c, f.a.phone, f.age, t >= 2, f.calm);
        c.restore();
      },
    },
  ],
};

/** The ending when Bon Clay was never freed: strangers jam the winch, and the ship shoots the gap. */
const stolen: Partial<typeof cuts> = {
  switch: [
    {
      secs: 1.6,
      cam: [[0, { x: -80, z: -40 }], [1, { x: 30, z: 120 }, "crane"]],
      draw(f) {
        winch(f, 0);
        crowd(f, 1 + (Math.floor(f.age * 8) % 3), -110, 125);
      },
    },
    {
      secs: 1.9,
      cam: [[0, { x: 30, y: 40, z: 210 }], [0.6, { x: 14, y: 30, z: 300 }, "snap"], [1, { x: 14, y: 30, z: 310 }]],
      hits: [[0.62, 1.2], [1.1, 0.5]],
      draw(f) {
        winch(f, unit((f.t - 0.42) / 0.4));
        crowd(f, f.t < 0.6 ? 1 : 3, -30, 150);
      },
    },
    {
      secs: 9,
      cam: [[0, { x: 60, z: 60 }], [1, { x: 90, z: 190 }, "rail"]],
      hits: [[0.5, 0.9]],
      draw(f) {
        winch(f, 1);
        at(f, 0, () => {
          const enter = ease(f.t / 0.5);
          disc(f.c, 190 * f.k, 112, 96 * f.k, 9, "#170d18");
          action(f.c, "duel", Math.floor(3.99 * enter), 190 * f.k, 112, 312 * f.k, -1);
        });
        crowd(f, f.t < 0.9 ? 3 : 0, -110, 130);
      },
    },
  ],
  gates: [
    cuts.gates[0],
    {
      secs: 2,
      cam: [[0, { x: -30, y: 10, z: -60, roll: -0.03 }], [1, { x: 30, y: -20, z: 190, roll: 0.03 }, "crane"]],
      hits: [[0.5, 0.9], [1.3, 0.6]],
      draw(f) {
        const { t, age } = f;
        room(f, "prison", 1500, 1.6, 0, 50);
        surge(f, 500, 96, "sea");
        at(f, 0, () => void figure(f.c, "bow", 0, (-60 + t * 70) * f.k, 186 + 13 * S(age * 2), 560, { ...DUSK, dir: -1, turn: -0.05 * S(age * 2 + 1) }));
        spray(f, -40, (50 + t * 70) * f.k, 176, 1.5, 44);
        surge(f, -140, 178 + 12 * S(age * 2), "sea");
        weather(f, "rain", 60);
      },
    },
    {
      secs: 9,
      cam: [[0, { x: -110, z: 60 }], [1, { x: 90, z: 150 }, "rail"]],
      draw(f) {
        room(f, "prison", 1300, 1.8, 60);
        at(f, 0, () => ship(f, (-150 + f.t * 74) * f.k, 126, 1.02, true));
        surge(f, -40, 128, "sea");
        weather(f, "rain", 50);
      },
    },
  ],
};
function winch(f: Frame, lever: number) {
  room(f, "bridge", 420, 1.5, 0, -40);
  at(f, 0, () => gateLever(f.c, f.a.lever, 14 * f.k, 122, 0.64 * f.k, Math.floor(7.99 * lever)));
}

/** Water off the ceiling, and its ring on the floor. */
function drops(c: Pen, f: Frame) {
  at(f, 60, () => {
    for (let i = 0; i < 5; i++) {
      const p = (f.age * 0.62 + i * 0.29) % 1, x = (rnd(i + 7) - 0.5) * 760;
      if (p < 0.52) seg(c, x, -300 + 430 * (p / 0.52) ** 2, x, -286 + 430 * (p / 0.52) ** 2, "#c6f4ff", 1.7);
      else {
        c.strokeStyle = "#8fdcea";
        c.lineWidth = 1.6 * (1 - p);
        c.beginPath();
        c.ellipse(x, 134, (p - 0.52) * 110, (p - 0.52) * 20, 0, 0, TAU);
        c.stroke();
      }
    }
  });
}

/** A floor that runs from the cast to the lens, in two flat values with boards or cracks drawn on it. */
function ground(f: Frame, y: number, top: string, near: string, roll = 0) {
  const { c, w, v } = f;
  at(f, 0, (s) => {
    const half = w / s / 2 + 40, x0 = v.x - half, x1 = v.x + half;
    c.fillStyle = "#120b1a";
    c.fillRect(x0, y - 20, half * 2, 5);
    c.fillStyle = top;
    c.fillRect(x0, y - 16, half * 2, 60);
    c.fillStyle = near;
    c.beginPath();
    c.moveTo(x0, y + 36);
    for (let i = 0; i <= 10; i++) c.lineTo(mix(x0, x1, i / 10), y + 30 + 7 * S(i * 2.1 + Math.floor(roll / 90)));
    c.lineTo(x1, y + 420);
    c.lineTo(x0, y + 420);
    c.fill();
    for (let i = -9; i <= 9; i++) {
      const at0 = i * 74 - (roll % 74);
      seg(c, at0, y - 13, at0 + (at0 - v.x) * 1.7, y + 260, "#00000030", 2.2);
    }
  });
}

/** Heads and fists between us and the stage. */
function crowd(f: Frame, frame: number, depth: number, y: number) {
  const beat = f.calm ? 0 : S(f.age * 6);
  at(f, depth, (s) => {
    const half = f.w / s / 2;
    for (let i = -1; i <= 1; i++) figure(f.c, "crowd", (frame + (i ? 1 : 0)) % 4, f.v.x * 0.15 + i * 560, y + 128 + beat * (i ? -4 : 5), 330, { dir: i ? -1 : 1 });
    void half;
  });
}
function portraitCrowd(f: Frame) {
  crowd(f, 2 + (Math.floor(f.age * 4) % 2), -330, 252);
}

/** Straight at the lens. Four drawings, and the ground drops away a little on every stride. */
function charge(f: Frame, sink: number, light: Parameters<typeof figure>[6]) {
  const step = Math.floor(f.age * 10) % 4, bob = step % 2 ? -9 : 0;
  at(f, 0, () => {
    disc(f.c, 0, 178 + sink, 76 - (step % 2) * 16, 9, "#0d0714");
    figure(f.c, "run", step, 0, 190 + sink + bob, 420, light);
  });
}

/** He goes up the shaft from wall to wall, seen from under his feet. */
function leaper(f: Frame, light: Parameters<typeof figure>[6]) {
  const beat = f.age * 1.5, hop = beat % 1, side = Math.floor(beat) % 2 ? 1 : -1, x = mix(-150, 150, side > 0 ? ease(hop) : 1 - ease(hop)) * f.k;
  at(f, 130, () => {
    const { c } = f, y = 60 - 90 * S(hop * Math.PI);
    c.save();
    c.translate(x, y);
    c.rotate(side * (0.3 - hop * 0.5));
    action(c, "vault", hop < 0.12 ? 3 : 4 + Math.min(7, Math.floor(hop * 9)), 0, 74, 176, side as 1 | -1);
    c.restore();
    if (hop < 0.3)
      for (let i = 0; i < 6; i++) disc(c, (-side * 168 + side * i * 7) * f.k, 100 + (rnd(i) - 0.5) * 60 * hop * 5, 9 * (1 - hop * 3.2), 9 * (1 - hop * 3.2), "#e8d5c4");
  });
  void light;
}

const truss = [838, 968, 402, 156] as const;
/** The real climb: he bounces off the snails, and every ledge he leaves goes under. */
function stairs(f: Frame) {
  const { c, t, k, a } = f, level = 250 - t * 158;
  room(f, "shaft", 900, 1.9, 0, 200);
  const beat = t + 0.14, hop = Math.floor(beat), p = beat % 1;
  const spot = (i: number) => [(i % 2 ? 118 : -118) * k, 110 - i * 170] as const;
  at(f, 0, () => {
    for (let i = 0; i < 6; i++) {
      const [x, y] = spot(i), under = unit((y + 40 - level) / 110), dip = i === hop ? 9 * Math.exp(-p * 9) : 0;
      c.save();
      c.translate(x, y + dip + under * 26);
      c.rotate((i % 2 ? 1 : -1) * under * 0.4);
      c.scale(k, k);
      if (a.iron.naturalWidth) c.drawImage(a.iron, ...truss, -92, -4, 184, 71);
      stamp(c, "snail", Math.floor(t * 9 + i * 3) % 8, 1.45);
      c.restore();
    }
    const [x0, y0] = spot(hop), [x1, y1] = spot(hop + 1), x = mix(x0, x1, ease(p)), y = mix(y0, y1, p) - 52 - 150 * p * (1 - p) * 2;
    action(c, "vault", Math.min(12, 4 + Math.floor(p * 9)), x, y, 156 * k, x1 > x0 ? 1 : -1);
  });
  surge(f, 0, level, "fire");
  prop(f, 1, -330, -270, f.v.y + 60, 470, 1, 0.07 * S(t * 2));
  surge(f, -200, level + 60, "fire");
  weather(f, "ember", 70);
}

/** Gobs of lava thrown up when it answers, each with its own tail. */
function gobs(f: Frame, depth: number, since: number, x: number, y: number, count = 16) {
  if (since < 0) return;
  at(f, depth, () => {
    const { c } = f;
    for (let i = 0; i < count; i++) {
      const life = on(since - rnd(i + 2) * 0.5);
      if (life < 0) continue;
      const vx = (rnd(i) - 0.5) * 520, vy = -(420 + 420 * rnd(i + 6)), px = x + (rnd(i + 12) - 0.5) * 300 + vx * life, py = y + vy * life + 620 * life * life;
      if (py > y + 40) continue;
      const a = Math.atan2(vy + 1240 * life, vx), r = 4 + 9 * rnd(i + 21);
      c.save();
      c.translate(px, py);
      c.rotate(a);
      for (const [grow, color] of [[3.4, "#2b0a14"], [0, "#e2491f"], [-r * 0.36, "#ffb03a"]] as const) {
        const q = r + grow;
        c.fillStyle = color;
        c.beginPath();
        c.arc(0, 0, q, -Math.PI / 2, Math.PI / 2);
        c.quadraticCurveTo(-q * 1.7, q * 0.7, -q * 3.4 - Math.max(0, grow) * 2, 0);
        c.quadraticCurveTo(-q * 1.7, -q * 0.7, 0, -q);
        c.fill();
      }
      c.restore();
    }
  });
}

/** Twenty hours, on a face big enough to stand in front of. */
function dial(c: Pen, x: number, y: number, r: number, hours: number) {
  c.save();
  c.translate(x, y);
  disc(c, 0, 0, r + 12, r + 12, "#170d1f");
  disc(c, 0, 0, r + 7, r + 7, "#b98a3f");
  disc(c, 0, 0, r - 3, r - 3, "#170d1f");
  disc(c, 0, 0, r - 7, r - 7, "#f0deb2");
  disc(c, 5, 7, r - 14, r - 14, "#e2c78f");
  for (let i = 0; i < 12; i++) {
    c.save();
    c.rotate((i * TAU) / 12);
    seg(c, 0, -r + 18, 0, -r + (i % 3 ? 28 : 38), "#2a1826", i % 3 ? 4 : 8);
    c.restore();
  }
  // The hands jump from mark to mark, like any clock with a heavy movement.
  for (const [turn, long, wide] of [[Math.floor(hours * 4) / 48, 0.52, 11], [Math.floor(hours * 12) / 12, 0.78, 7]] as const) {
    const a = turn * TAU;
    seg(c, -S(a) * 14, Math.cos(a) * 14, S(a) * r * long, -Math.cos(a) * r * long, "#2a1826", wide);
  }
  disc(c, 0, 0, 12, 12, "#2a1826");
  disc(c, 0, 0, 6, 6, "#c23a2e");
  c.restore();
}

/** The control room: one warden at the lever, and then another at the door. */
function control(f: Frame, act: number, lever: number, enter: number, unmasked: boolean) {
  const { c, k } = f;
  room(f, "bridge", 420, 1.5, 0, -40);
  at(f, 0, () => {
    disc(c, -110 * k, 108, 84 * k, 8, "#170d18");
    if (unmasked) action(c, "rescue", 15, -110 * k, 108, 250 * k);
    else action(c, "duel", act, -110 * k, 108, 292 * k);
    gateLever(c, f.a.lever, 14 * k, 122, 0.64 * k, Math.floor(7.99 * lever));
    if (enter > 0) {
      disc(c, 208 * k, 112, 96 * k, 9, "#170d18");
      action(c, "duel", Math.floor(3.99 * enter), 208 * k, 112, 312 * k, -1);
    }
  });
}

/** The gates are one painting cut down the join. Each half swings back with the sky behind it. */
function leaves(f: Frame, open: number) {
  const { c, w, h, v } = f, img = drawing("gates");
  room(f, "prison", 1600, 1.4, 0, 70);
  if (!img.naturalWidth) return;
  at(f, 300, () => ship(f, 0, 168, 0.42 + f.t * 0.07, true));
  const s = scaleAt(v, 300) / scaleAt({ ...v, z: 0 }, 300), size = Math.max(w / img.naturalWidth, h / img.naturalHeight) * 1.24 * s;
  const iw = img.naturalWidth * size, ih = img.naturalHeight * size;
  c.save();
  c.translate(w / 2 - v.x * s, h / 2 - v.y * 0.4);
  for (const d of [-1, 1]) {
    c.save();
    c.beginPath();
    c.rect(d < 0 ? -iw : 0, -ih, iw, ih * 2);
    c.translate(d * open * iw * 0.2, 0);
    // Turning on the hinge makes the leaf narrower, with its thick edge toward us.
    const narrow = 1 - open * 0.34;
    c.translate((d * iw) / 2, 0);
    c.scale(narrow, 1);
    c.translate((-d * iw) / 2, 0);
    c.drawImage(img, d < 0 ? 0 : img.naturalWidth / 2, 0, img.naturalWidth / 2, img.naturalHeight, d < 0 ? -iw / 2 : 0, -ih / 2, iw / 2, ih);
    c.fillStyle = "#0d0a18";
    if (open > 0.01) c.fillRect(d < 0 ? -10 - 16 * open : -2, -ih / 2, 12 + 16 * open, ih);
    c.restore();
  }
  c.restore();
  surge(f, 60, 150, "sea");
  if (open > 0.02 && open < 0.98) for (const d of [-1, 1]) spray(f, 40, d * (60 + open * 300), 170, 0.9, 14);
  surge(f, -160, 196, "sea");
}

/** The master gate lever, thrown over eight drawings. Its base never moves. */
function gateLever(c: Pen, img: HTMLImageElement, x: number, y: number, size: number, frame: number) {
  if (!img.naturalWidth) return;
  const sw = img.naturalWidth / 4, sh = img.naturalHeight / 2;
  disc(c, x, y - 1, 150 * size, 9, "#0a0712b8");
  c.drawImage(img, frame % 4 * sw, Math.floor(frame / 4) * sh, sw, sh, x - 167 * size, y - 362 * size, sw * size, sh * size);
}

export function drawPainting(c: Pen, g: Run, a: Art, tale: Telling, w: number, h: number, calm: boolean) {
  const { shot, secs = 6 } = tale.scene.beats[tale.beat];
  if (!shot) return;
  const list = (!g.has("Bon Clay") && stolen[shot]) || cuts[shot];
  // Reduced motion holds the last cut at its resting frame. The words still change at the reader's own pace.
  let from = 0, i = 0;
  const age = Math.min(tale.age, secs - 1e-3);
  if (calm) {
    i = list.length - 1;
    for (let j = 0; j < i; j++) from += list[j].secs;
  } else while (i < list.length - 1 && age >= from + list[i].secs) from += list[i++].secs;
  const cut = list[i], long = Math.min(cut.secs, secs - from);
  const t = calm ? long * (list.length > 1 ? 0.7 : 0.24) : age - from, u = unit(t / long);
  const k = Math.min(1, w / 640);
  let v = viewAt(cut.cam, u);
  // On a tripod: one plain move to a shot, level, and nothing trembling
  v = { ...v, x: (cut.follow ? v.x : (viewAt(cut.cam, 1).x)) * k, roll: 0 };
  if (!calm) {
    for (const [when, force] of cut.hits ?? []) v = knocked(v, t - when, force);
  }
  c.save();
  c.lineJoin = c.lineCap = "round";
  shade(c, w, h, "#060915");
  cut.draw({ c, a, g, w, h, cx: w / 2, k, t, u, age: calm ? from + t : tale.age, calm, ending: tale.id.startsWith("end:"), v });
  if (!calm) {
    if (cut.by === "flash" && t < 0.09) shade(c, w, h, t < 0.045 ? "#fff6e2" : "#1a0d22");
  }
  if (!calm) {
    // The scene opens out of black and closes into it. Edits inside it are straight cuts.
    const first = tale.beat === 0 ? tale.age / 0.4 : 1, last = tale.beat === tale.scene.beats.length - 1 ? (secs - tale.age) / 0.35 : 1;
    const dark = 1 - unit(Math.min(first, last));
    if (dark > 0) {
      c.globalAlpha = Math.ceil(dark * 5) / 5;
      shade(c, w, h, "#04050c");
    }
  }
  c.restore();
}

