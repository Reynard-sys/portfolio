import { drawCall, drawVivre, type StoryProps } from "./storyProps";
import type { Pen } from "../cel";
import type { PrisonArt } from "../prisonArt";
import { boards, crew } from "./allyArt";
import type { Run } from "./run";
import { deckSpot, drawShip, type ShipArt } from "./shipArt";
import type { Shot, Telling } from "./tale";
import { drawExchange, chain, disc, ease, fill, glow, line, mix, rnd, S, seg, TAU, unit } from "./taleArt";
import * as film from "./filmArt";
import { action, flank, onDeck } from "./filmArt";
import { floors } from "./world";
import { sheetOf, stamp } from "./frameArt";

type Plate = "prison" | "cell" | "ice" | "shaft";
type Art = PrisonArt & StoryProps & { depths: HTMLImageElement; navy: ShipArt };
type Frame = {
  c: Pen;
  a: Art;
  g: Run;
  w: number;
  h: number;
  cx: number;
  k: number;
  /** Time in seconds and normalized story time in this shot. */
  t: number;
  u: number;
  calm: boolean;
  ending: boolean;
};

const plates = new Map<Plate, HTMLImageElement>();
export function preparePlate(name: Plate) {
  if (plates.has(name)) return;
  const img = new Image();
  img.decoding = "async";
  img.src = "/arcade/escape/story/" + name + ".webp";
  plates.set(name, img);
}

function backdrop(f: Frame, name: Plate | number, zoom = 1, pan = 0, lift = 0) {
  const { c, w, h, a } = f;
  const atlas = typeof name === "number";
  if (!atlas) preparePlate(name);
  const img = atlas ? a.depths : plates.get(name)!;
  if (!img.naturalWidth) {
    if (!atlas) backdrop(f, { prison: 0, cell: 7, ice: 5, shaft: 4 }[name], zoom, pan, lift);
    return;
  }
  const sw = img.naturalWidth / (atlas ? 2 : 1),
    sh = img.naturalHeight / (atlas ? 4 : 1);
  const scale = Math.max(w / sw, h / sh) * zoom;
  c.drawImage(
    img,
    atlas ? (name % 2) * sw + 1 : 1,
    atlas ? Math.floor(name / 2) * sh + 1 : 1,
    sw - 2,
    sh - 2,
    (w - sw * scale) * (0.5 + pan),
    (h - sh * scale) * (0.5 + lift),
    sw * scale,
    sh * scale,
  );
}

function shade(c: Pen, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(0, 0, w, h);
}

function sparks({ c, t, w, h }: Frame, snow = false, x = w / 2, y = 0) {
  c.save();
  for (let i = 0; i < (snow ? 174 : 60); i++) {
    const speed = 0.2 + rnd(i + 88) * 0.55;
    const v = (t * speed + rnd(i + 18)) % 1;
    const dx = snow ? rnd(i) * (w + h) - v * h : x + (rnd(i) - 0.5) * (y ? 25 + 220 * v : w) + S(t * 3 + i) * 16;
    const dy = snow ? h * v : y ? y - 170 * v : h * (1 - v);
    c.globalAlpha = S(Math.PI * v) * 0.86;
    seg(
      c,
      dx,
      dy,
      dx + (snow ? speed * 9 : 1),
      dy - speed * 10,
      snow ? "#dbf7ff" : i % 3 ? "#ff8827" : "#fff4b6",
      speed * 3.4,
    );
  }
  c.restore();
}

/**
 * Eight drawings of each liquid, stacked in one column and tileable sideways. `surf` is where the
 * surface lies in a drawing, `order` the run of drawings that follow on from each other, and `at`
 * where the big swell stands in each, so it travels at one speed while its shape changes.
 */
const liquids = {
  sea: { sheet: "sea", surf: 112, rate: 5, order: [0, 1, 2, 1], at: [0, 24, 26, 24], deep: "#13294b", dim: "#0b1836" },
  venom: { sheet: "venom", surf: 94, rate: 8, order: [0, 1, 2, 3, 4, 5, 6, 7], at: [0, 0, 0, 0, 0, 0, 0, 0], deep: "#5a2b7c", dim: "#260b3a" },
  fire: { sheet: "lava", surf: 116, rate: 8, order: [1, 2, 3, 4, 5, 6], at: [0, 58, 80, 10, 8, 62], deep: "#6e1a12", dim: "#3a0b12" },
} as const;
const dimmed = new Map<string, HTMLCanvasElement>();
function inShade(img: HTMLImageElement, color: string) {
  let copy = dimmed.get(img.src);
  if (!copy) {
    copy = document.createElement("canvas");
    copy.width = img.naturalWidth;
    copy.height = img.naturalHeight;
    const g = copy.getContext("2d")!;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = "source-atop";
    g.globalAlpha = 0.5;
    g.fillStyle = color;
    g.fillRect(0, 0, copy.width, copy.height);
    dimmed.set(img.src, copy);
  }
  return copy;
}

/** A far row in shadow, the main swell, and a near row. The drawings change on their own beat while the surface rolls under them. */
function surge(f: Frame, level: number, kind: keyof typeof liquids) {
  const { c, w, h, t } = f;
  const { sheet, surf, rate, order, at, deep, dim } = liquids[kind];
  const img = f.a[sheet];
  c.fillStyle = deep;
  if (!img.naturalWidth) {
    c.fillRect(-20, level, w + 40, h + 150 - level);
    return;
  }
  const tw = img.naturalWidth, th = img.naturalHeight / 8;
  const rows = [
    { y: level - 15, size: 0.74, speed: 16, beat: 3, from: inShade(img, dim) },
    { y: level + 8, size: 1, speed: 34, beat: 0, from: img },
    { y: level + 92, size: 1.36, speed: 62, beat: 2, from: img },
  ];
  rows.forEach(({ y, size, speed, beat, from }, l) => {
    const i = (Math.floor(t * rate) + beat) % order.length, cel = order[i];
    const roll = t * speed - at[i] * size + l * 211;
    c.fillStyle = l ? deep : dim;
    c.fillRect(-20, y + (th - surf) * size - 10, w + 40, h + 170 - y);
    const strip = 6;
    for (let x = -18; x < w + 18; x += strip) {
      // Crests bunch up and stretch as each long wave passes through.
      const u = (x - roll + S(x * 0.017 - t * 1.9 + l * 2) * 7) / size;
      const from0 = ((u % tw) + tw) % tw, wide = Math.min((strip + 1) / size, tw - from0);
      const lift = (S(x * 0.011 - t * 1.5 + l * 2.2) * 7 + S(x * 0.027 - t * 2.3 + l) * 3) * size;
      c.drawImage(from, from0, cel * th + 1, wide, th - 2, x, y - surf * size + lift, wide * size, th * size + 12);
      if (wide * size < strip)
        c.drawImage(from, 0, cel * th + 1, strip / size - wide + 1, th - 2, x + wide * size - 0.5, y - surf * size + lift, strip - wide * size + 1.5, th * size + 12);
    }
  });
  const depth = c.createLinearGradient(0, level + 60, 0, level + 330);
  depth.addColorStop(0, dim + "00");
  depth.addColorStop(1, dim);
  c.fillStyle = depth;
  c.fillRect(-20, level + 60, w + 40, h + 120);
}

function searchlight(c: Pen, x: number, y: number, angle: number, length: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  const beam = c.createLinearGradient(0, 0, length, 0);
  beam.addColorStop(0, "#fffedba6");
  beam.addColorStop(1, "#ffeeae00");
  c.fillStyle = beam;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(length, -52);
  c.lineTo(length, 52);
  c.fill();
  glow(c, 0, 0, 24, "#fff4b4");
  c.restore();
}

function vivre(f: Frame, x: number, y: number, k: number, angle: number) {
  drawVivre(f.c, f.a.vivre, f.t, x, y + S(f.t * 3) * k * 6, 120 * k, angle + S(f.t * 2.5) * 0.09);
}

function notice({ c, w, cx, k, t, u }: Frame) {
  const fly = ease(u / 0.24),
    stamp = ease((u - 0.35) / 0.08);
  // Clear the guard's face when he leans in beside it.
  const aside = ease((u - 0.66) / 0.1) * Math.max(0, 660 - w / 2);
  c.save();
  c.translate(cx + (1 - fly) * 216 - aside, 231 - 455 * (1 - fly) + 4 * S(t * 2.3));
  c.rotate(-0.08 + (1 - fly) * 1.5 + 0.018 * S(t * 1.9));
  c.scale(k, k);
  const sheet = c.createLinearGradient(-156, -124, 130, 112);
  sheet.addColorStop(0, "#a47040");
  sheet.addColorStop(0.4, "#fff1c7");
  sheet.addColorStop(1, "#ca9355");
  fill(
    c,
    "M-165,-115 H163 L166,-27 L161,-22 L166,-12 V122 L66,119 L61,114 L58,121 H-166 V34 L-157,31 L-166,28Z",
    sheet,
  );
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
    c.scale(2 - stamp, 2 - stamp);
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

function blizzard(f: Frame, close: boolean) {
  const { c, cx, u, t, k, w, h } = f;
  backdrop(f, "ice", close ? 1.1 + u * 0.94 : 1.25, close ? 0 : -0.06, close ? 0.17 : 0.56);
  if (close) {
    // The entrance opens onto a sliver of Newkama Land.
    const open = ease((u - 0.24) / 0.66);
    const width = 147 * open * k;
    if (width > 0) {
      c.save();
      c.beginPath();
      c.roundRect(cx - width / 2, 112, width, 260, [width / 2, width / 2, 0, 0]);
      c.clip();
      backdrop(f, 6);
      glow(c, cx, 250, 172, "#ffce70", 0.45);
      c.restore();
    }
    glow(c, cx, 348, 240 * k, "#ffc059", 0.22 + open * 0.65);
    if (u > 0.42) {
      const entry = ease((u - 0.42) / 0.32);
      reaction(f, "inazuma", (u - 0.52) * 2.9, cx + mix(w * 0.62, w * 0.19, entry), 526, 438 + 71 * entry, -1);
    }
  } else {
    // Everyone stands on the snow in front of the steps.
    const ground = 424;
    const start = -cx - 120 * k, rest = -78 * k, far = rest - start;
    const run = unit((u - 0.12) / 0.27), skid = unit((u - 0.39) / 0.09);
    const gone = far * (0.88 * run + 0.12 * ease(skid));
    const x = cx + start + gone;
    // One drawing for every quarter of a stride covered, so a planted foot stays planted.
    const pace = 152 * k, step = Math.floor((gone / pace) * 4) % 8;
    const chase = (t * 14) % 8;
    action(c, "pack", Math.floor(chase), mix(w + 92, -112, ease(u / 0.68)), 386 - 5 * S((chase * Math.PI) / 4), 122 * k, -1);
    // Prints stay in the snow behind each landing, and every landing kicks some up.
    const lead = 62 * k;
    for (let i = 0; i < Math.floor(gone / pace) + 1; i++) {
      const px = cx + start + i * pace + lead, since = (gone - i * pace) / pace;
      if (px > cx + rest + lead) break;
      disc(c, px, ground + (i % 2 ? 1 : -3), 17 * k, 3.6 * k, "#2f6fae");
      disc(c, px + 2 * k, ground + (i % 2 ? 2.4 : -1.6), 13 * k, 2 * k, "#1f5190");
      if (since < 0.85 && !f.calm)
        for (let j = 0; j < 7; j++) {
          const out = (rnd(i * 9 + j) - 0.72) * 88 * k * since, up = (18 + 26 * rnd(i + j * 5)) * k * S(Math.PI * unit(since / 0.85));
          const r = (3 + 5 * rnd(j + 31)) * k * (1 - since / 0.85);
          disc(c, px + out, ground - up, r + 1.2, r + 1.2, "#3f86bd");
          disc(c, px + out, ground - up, r, r, "#e6f7ff");
        }
    }
    disc(c, x + 4 * k, ground, 66 * k, 7, "#173f7cb0");
    disc(c, cx + 86 * k, ground + 1, 80 * k, 8, "#173f7cb0");
    action(c, "rise", u < 0.88 ? 7 : 8, cx + k * 90, ground + 2, 172 * k, -1);
    action(c, "rescue", run < 1 ? step : 8 + Math.floor(3.99 * unit((u - 0.39) / 0.13)), x, ground + 2, 224 * k);
    if (skid > 0 && skid < 1)
      for (let j = 0; j < 12; j++) {
        const r = (4 + 8 * rnd(j)) * k * (1 - skid);
        disc(c, x + (50 + 74 * skid * rnd(j + 7)) * k, ground - 46 * k * rnd(j + 3) * S(Math.PI * skid), r, r, "#e6f7ff");
      }
    // Loose snow lies over the soles, so they stand in it.
    for (const [sx, wide] of [[x, 78], [cx + 86 * k, 84]])
      for (let j = -3; j <= 3; j++) disc(c, sx + (j * wide * k) / 3.4, ground + 5, 17 * k, 3.4, j % 2 ? "#5aa6dc" : "#6fb9e8");
    if (u < 0.68)
      action(c, "pack", Math.floor(chase), mix(-180, w + 180, unit(u / 0.6)), 492 - 8 * S((chase * Math.PI) / 4), 270 * k);
    if (u > 0.78) {
      backdrop(f, "ice", 1.56, 0.18);
      shade(c, w, h, "#1420447d");
      closeup(f, "cry", Math.floor(4.99 * ease((u - 0.78) / 0.19)), cx - 0.1 * w, 528, 489 + (u - 0.78) * 246);
    }
  }
  shade(c, w, h, "#56ccff12");
  sparks(f, true);
}

const truss = [838, 968, 402, 156] as const;
/** The camera climbs the shaft with the flood behind it. Each ledge it leaves is tipped over and swallowed. */
function climb(f: Frame, kind: "venom" | "fire", drop = false) {
  const { c, w, h, u, t, cx, k } = f;
  const fall = drop ? unit(u / 0.46) ** 2 : 1;
  const rise = drop ? unit((u - 0.5) / 0.5) ** 1.4 * 1.9 : u * 3.7;
  backdrop(f, kind === "fire" ? "shaft" : 7, 1.4, 0, mix(-0.38, 0.42, fall) - rise * 0.19);
  const scroll = rise * 128 - (1 - fall) * 1500;
  for (const sign of [-1, 1]) chain(c, cx + sign * 206 * k, -60, 590 + (((scroll % 21) + 21) % 21), 1.1, S(t + sign) * 8, "#110b1d");
  const level = drop ? mix(640, 318, ease((u - 0.44) / 0.22)) : 372 - 26 * S(u * Math.PI) + 9 * S(t * 1.3);
  if (!drop && kind === "fire") glow(c, cx, 30, 250, "#ffd36b", 0.75 * ease((u - 0.55) / 0.4));
  glow(c, cx, level + 40, 330, kind === "fire" ? "#ff5823" : "#8a35c4", 0.42);
  const iron = f.a.iron;
  for (let i = -14; i <= 8; i++) {
    const side = i % 2 ? 1 : -1, base = 330 - 128 * i + scroll;
    if (base < -90 || base > h + 160) continue;
    const under = unit((base + 26 - level) / 120);
    c.save();
    c.translate(cx + side * 98 * k, base + S(t * 2 + i) * 2 + under * 20);
    c.rotate(side * under * 0.42);
    c.scale(k, k);
    if (iron.naturalWidth) c.drawImage(iron, ...truss, -76, -4, 152, 59);
    if (kind === "fire" && ((i % 3) + 3) % 3 === 1) stamp(c, "snail", Math.floor(t * 9 + i * 3 + 90) % 8, 1.25);
    c.restore();
  }
  surge(f, level, kind);
  if (kind === "fire") sparks(f);
}

function gate(f: Frame) {
  const { c, w, h, cx, k, t, u } = f;
  backdrop(f, "prison", 1.12);
  const open = ease(u / 0.55) - ease((u - 0.77) / 0.23);
  const gap = open * Math.min(w * 0.44, 310);
  glow(c, cx, 238, 330, "#fff2a6", open * 0.95);
  for (const d of [-1, 1]) {
    c.save();
    c.translate(cx + d * gap, 0);
    c.scale(d, 1);
    const iron = c.createLinearGradient(0, 0, 380, 120);
    iron.addColorStop(0, "#58627c");
    iron.addColorStop(0.22, "#263450");
    iron.addColorStop(1, "#090d20");
    c.fillStyle = iron;
    c.fillRect(0, 0, w, 422);
    for (let i = 20; i < w / 2; i += 64) {
      seg(c, i, 0, i, 420, "#00081b80", 21);
      seg(c, i + 11, 0, i + 11, 420, "#8996ab80", 2);
      for (let j = 0; j < 6; j++) disc(c, i, 58 + j * 63, 5, 5, "#636f8e");
    }
    seg(c, 0, 0, 0, 430, "#efcd83", 7);
    chain(c, 32, -10, 390, 1.7, S(t * 3) * 8);
    c.restore();
  }
  ship(f, cx + (u - 0.44) * w * 1.23, 353, k * (0.24 + u * 0.66), true);
  surge(f, 355, "sea");
  // Cut back to the control room for the last words.
  const reply = ease((u - 0.42) / 0.18);
  if (reply) {
    c.save();
    c.translate((1 - reply) * -w * 0.56, 0);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(cx * 1.06, 0);
    c.lineTo(cx * 0.73, h);
    c.lineTo(0, h);
    c.closePath();
    c.clip();
    backdrop(f, 7, 1.2);
    glow(c, cx * 0.46, 238, 180, "#ff9387", 0.7);
    const goodbye =
      u < 0.69
        ? Math.floor(3.99 * ease((u - 0.54) / 0.15))
        : u < 0.8
          ? 4 + Math.floor(2.99 * ease((u - 0.69) / 0.08))
          : 7;
    closeup(f, "cry", goodbye, cx * 0.39 - Math.max(0, 109 - w * 0.2), 526, 470 + 17 * reply);
    seg(c, cx * 1.06, 0, cx * 0.73, h, "#ffe5a2", 7);
    c.restore();
    // His answer arrives on the other end of the line.
    c.save();
    c.globalAlpha = reply;
    c.save();
    c.beginPath();
    c.moveTo(cx * 1.06 + 2, 0);
    c.lineTo(w, 0);
    c.lineTo(w, h);
    c.lineTo(cx * 0.73 + 2, h);
    c.clip();
    portrait(
      f,
      "tears",
      u < 0.78 ? 0 : delivery(t),
      cx * (1.52 + (1 - reply) * 0.38) + Math.max(0, 148 - w * 0.23),
      535,
      464 + 42 * reply,
      -1,
    );
    c.restore();
    c.translate(cx, w < 550 ? 377 : 363);
    const scale = Math.min(1, w / 500);
    c.scale(scale, scale);
    drawCall(c, f.a.phone, t, u >= 0.8, f.calm);
    c.restore();
  }
}

/** Light spilling across the stage and a contact shadow beneath the cast. */
function stage({ c, cx, w, h, t, k }: Frame, y: number, color: string) {
  const floor = c.createLinearGradient(0, y - 21, 0, h);
  floor.addColorStop(0, "#241528");
  floor.addColorStop(0.22, "#59344a");
  floor.addColorStop(1, "#070818");
  c.fillStyle = floor;
  c.fillRect(0, y - 21, w, h - y + 21);
  seg(c, 0, y - 21, w, y - 21, color + "85", 2);
  for (let i = -12; i <= 12; i++) seg(c, cx + i * 47, y - 20, cx + i * 130, h, "#180d2273", 2);
  for (const dy of [0, 32, 94]) seg(c, 0, y + dy, w, y + dy, "#210d2080", 2);
  c.save();
  c.translate(cx + 12 * S(t), y);
  c.scale(k, 0.18);
  glow(c, 0, 0, 337, color, 0.73);
  c.restore();
  disc(c, cx, y + 1, 221 * k, 11, "#100e2399");
}

// Close-ups over a painted room. Each keeps the back of its drawing off screen.
type Closing = [frame: number, x: number, bottom: number, size: number, dir?: number];
const portrait = (f: Frame, who: film.Face, ...[i, x, y, size, dir = 1]: Closing) =>
  film.portrait(f.c, who, i, flank(x, size, dir, f.w), y, size, dir);
const reaction = (f: Frame, who: film.Face, ...[p, x, y, size, dir = 1]: Closing) =>
  film.reaction(f.c, who, p, flank(x, size, dir, f.w), y, size, dir);
const closeup = (f: Frame, sheet: Parameters<typeof film.closeup>[1], ...[i, x, y, size, dir = 1]: Closing) =>
  film.closeup(f.c, sheet, i, flank(x, size, dir, f.w), y, size, dir);

// Mouth shapes for acted lines that run independently of the captions.
const delivery = (t: number) => [0, 2, 3, 2, 0, 2, 3, 3, 2, 0, 0][Math.floor(t * 12) % 11];

// Teach stays on the right side of the axis. The reach comes across the
// screen from the actual palm positions on the twelve attack drawings.
function darkHand(f: Frame, beat: number, x: number, feet: number, size: number, reach: number) {
  const { c, t, k } = f;
  const hand = [[146, 177], [225, 111], [239, 97], [247, 83], [232, 92], [209, 113], [200, 121], [124, 132]];
  const [hx, hy] = hand[beat - 8];
  const px = x + size * (0.5 - hx / 314), py = feet - size * (1 - hy / 314);
  c.save();
  c.translate(px, py);
  for (let n = 0; n < 8; n++) {
    const p = (t * 1.8 + n * 0.37) % 1;
    const a = -0.08 + n * 0.115, len = (90 + 365 * p) * k * reach;
    const y = len * a + 18 * S(n + t * 8);
    const curl = (n % 2 ? -1 : 1) * (42 + 35 * S(t * 5 + n)) * reach;
    c.beginPath();
    c.moveTo(3, 0);
    c.bezierCurveTo(-len * 0.35, curl, -len * 0.72, y - curl, -len, y);
    c.bezierCurveTo(-len * 0.69, y - curl + 7, -len * 0.33, curl + 42 * reach, 3, 0);
    c.globalAlpha = (1 - p ** 3) * reach;
    c.strokeStyle = "#b383e6";
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = n % 3 ? "#0d0619" : "#301543";
    c.fill();
  }
  c.restore();
  action(c, "incursion", beat, x, feet, size, -1);
  // Stone chips accelerate inwards, the heavy pieces lag behind the dust.
  for (let i = 0; i < 37; i++) {
    const v = 1 - (rnd(i) + t * (0.74 + rnd(i + 1))) % 1;
    const r = (2 + 7 * rnd(i + 2)) * reach * k;
    const dx = px - k * (v * (190 + 387 * rnd(i + 7)));
    const dy = mix(py, feet, v * v) + 51 * S(Math.PI * v) * S(i * 39);
    c.save();
    c.translate(dx, dy);
    c.rotate(7 * v + i);
    c.scale(r, r);
    fill(c, "M-1,-0.6 L0,-1 L1,0 L0.7,1 L-1,0.4Z", "#140e25");
    fill(c, "M-1,-0.6 L0,-1 L1,0 L-0.3,-0.2Z", "#b497d7");
    c.restore();
  }
}

function encounter(f: Frame, shot: "arrival" | "accusation" | "grasp" | "breakaway") {
  const { c, w, h, k, cx, t, u } = f;
  const push = ease(u);
  const distance = Math.min(w * 0.23, 206);
  backdrop(f, "cell", 1.15 + 0.27 * push, 0.32 - 0.64 * push, 0.12);
  shade(c, w, h, "#0e071c70");
  glow(c, cx + distance, 190, 336, "#8455d1", 0.47);
  if (shot === "arrival" && u < 0.44) {
    stage(f, 371, "#956bbd");
    const step = t * 5, walk = ease(u / 0.41);
    const x = cx + mix(w * 0.49, 55 * k, walk);
    const bob = 6 * Math.abs(S(step * Math.PI / 2));
    disc(c, x, 372, 123 * k, 10, "#070416ad");
    action(c, "incursion", u > 0.38 ? 4 : [0, 1, 2, 3, 2, 1][Math.floor(step) % 6], x, 373 - bob, (210 + 126 * walk) * k, -1);
    for (let i = 0; i < 4; i++) chain(c, (i - 0.18 - u * 1.42) * w * 0.49, -80, 599, 2.6, 4 * S(t), "#080616");
  } else if (shot === "arrival" || (shot === "grasp" && u < 0.31)) {
    const laugh = shot === "arrival" && t < 3.66;
    const cel = laugh ? [4, 5, 6, 7, 6, 6, 7, 5][Math.floor((t - 2.49) * 10) % 8] : delivery(t);
    const size = Math.min(513 + 45 * u, w * 0.69 + 262) + (laugh ? 8 * S(t * 16) : 0);
    closeup(f, "teach", cel, cx + Math.min(0.27 * w, 240), 543 + (laugh ? 6 * S(t * 16) : 0), size, -1);
  } else if (shot === "accusation") {
    const heat = ease((u - 0.33) / 0.14);
    glow(c, cx - distance, 247, 345, "#e65533", 0.29 + heat * 0.54);
    const x = cx - Math.min(162, w * 0.31) + 24 * heat;
    const scale = Math.min(1, 0.61 + w / 1620);
    if (u < 0.38) closeup(f, "focus", Math.floor(7.99 * ease(u / 0.37)), x, 523, (493 + 120 * u) * scale);
    else if (u < 0.72) portrait(f, "luffy", delivery(t), x, 533, (565 + 30 * heat) * scale);
    else reaction(f, "luffy", ease((u - 0.72) / 0.24), x, 530, (525 + 48 * push) * scale);
    sparks(f);
  } else {
    const dodge = shot === "breakaway";
    const snatch = dodge ? ease((u - 0.09) / 0.36) : ease((u - 0.39) / 0.25);
    const air = dodge ? unit((u - 0.34) / 0.39) : 0;
    const reach = dodge ? 1 - snatch : snatch;
    const pull = dodge ? 0.49 + snatch * 0.49 - 0.93 * air : snatch * 0.49;
    const x = cx + distance * 0.81;
    const y = 367, hero = cx - distance + distance * pull;
    const beat = dodge ? 12 + Math.floor(snatch * 3.99) : 8 + Math.floor(4.99 * snatch);
    stage(f, y, "#ba79f7");
    darkHand(f, beat, x, y, (294 + 14 * snatch + 3 * S(5 * t)) * k, reach);
    disc(c, hero, y + 2, 52 * k, 6, "#090415aa");
    const height = 164 * S(Math.PI * air);
    if (air > 0) action(c, "vault", Math.min(15, Math.floor(air * 15) + 2), hero, y - height, 169 * k);
    else action(c, "rise", Math.floor(3.99 * pull), hero, y, 158 * k);
    if (dodge && u > 0.83) {
      backdrop(f, "cell", 1.5, -0.22);
      glow(c, cx, 181, 307, "#d85924", 0.5);
      reaction(f, "luffy", (u - 0.83) * 6, cx - Math.min(135, w * 0.33), 523, Math.min(552, w * 0.5 + 271));
      sparks(f);
    }
    if (dodge && u > 0.72) {
      const land = ease((u - 0.72) / 0.24);
      c.globalAlpha = 1 - land;
      for (let i = 0; i < 17; i++) {
        const dx = (rnd(i) - 0.5) * 258 * land * k;
        disc(c, hero + dx, y - 34 * land * rnd(1 + i), 17 * k, 8, "#c9bad9");
      }
      c.globalAlpha = 1;
    }
  }
}

const paintings: Record<Shot, (f: Frame) => void> = {
  arrival: f => encounter(f, "arrival"),
  accusation: f => encounter(f, "accusation"),
  grasp: f => encounter(f, "grasp"),
  breakaway: f => encounter(f, "breakaway"),
  prison(f) {
    const { c, w, h, u, t, cx, k } = f;
    const zoom = 1 + ease(u) * 0.16;
    backdrop(f, "prison", zoom, 0, 0.12);
    const width = Math.max((h * 16) / 9, w) * zoom;
    for (const d of [-1, 1]) {
      const x = cx + d * width * 0.262;
      const y = h * 0.62 - width * 0.065;
      searchlight(c, x, y, (d > 0 ? Math.PI : 0) + S(t * 0.78 + d) * 0.52, width * 0.56);
    }
    glow(c, cx, h * 0.72, 85, "#ff9829", 0.5 + 0.1 * S(t * 4));
    ship(f, mix(cx - w * 0.56, cx - k * 48, ease(u)), 396 - 11 * u, k * (0.68 - u * 0.28), false);
    surge(f, 401 - 11 * u, "sea");
    // Rail posts on the near boat cross the lens first.
    for (let i = -1; i < 4; i++) {
      const x = (i * 0.56 - u * 0.62) * w;
      seg(c, x, 376, x, 575, "#080d1c", 24);
      seg(c, x - 10, 375, x + 10, 375, "#aa6845", 5);
    }
  },
  orders(f) {
    backdrop(f, 4, 1.22, 0.24 * S(f.t * 0.4));
    shade(f.c, f.w, f.h, "#160a15a3");
    if (f.u > 0.7)
      reaction(f, "guard", (f.u - 0.7) * 5, f.cx + Math.min(249, f.w * 0.24), 523, 467 + 135 * (f.u - 0.7), -1);
    if (f.u <= 0.7 || f.w > 790) notice(f);
    sparks(f);
  },
  card(f) {
    const { c, cx, k, u, w, h, ending } = f;
    backdrop(f, ending ? "prison" : 7, 1.24 + u * 0.2, u * 0.6 - 0.3);
    shade(c, w, h, "#0a0c20ad");
    const pull = ease((u - 0.22) / 0.69);
    const narrow = 1 - ease((w - 290) / 190);
    const x =
      cx +
      mix(
        (ending ? 60 + 78 * pull : 132 - 49 * pull) * k,
        w * (ending ? 0.28 + 0.06 * pull : 0.34 - 0.04 * pull),
        narrow,
      );
    const y = ending ? 208 - pull * 36 : 164 + pull * 115;
    // Follow the scrap with his eyes. On the open sea he lifts his
    // head again as the current carries the paper toward the horizon.
    const look = ending ? 4 + Math.floor(3.99 * pull) : Math.floor(4.99 * pull);
    closeup(
      f,
      "focus",
      look,
      cx - Math.min(225, w * 0.49) - narrow * 43,
      539 - narrow * 36,
      483 + pull * 56 - narrow * 90,
    );
    glow(c, x, y, 213, "#ff7a28", 0.46);
    vivre(f, x, y, (1.02 - 0.28 * narrow) * k, ending ? -0.35 : 0.32);
    sparks(f, false, x, y - 37 * k);
  },
  descent(f) {
    const { c, w, h, u, cx, k } = f;
    const scroll = (0.6 * u + 0.4 * ease(u)) * 5;
    for (let i = 0; i < 6; i++) {
      const y = (i - scroll) * h;
      if (Math.abs(y) >= h) continue;
      c.save();
      c.translate(0, y);
      c.beginPath();
      c.rect(0, 0, w, h);
      c.clip();
      backdrop(f, i === 5 ? 7 : i + 1);
      shade(c, w, h, "#060b1c66");
      c.fillStyle = "#080b13";
      c.fillRect(0, 0, w, 22);
      c.restore();
    }
    for (const s of [-1, 1]) chain(c, cx + s * 158 * k, -60, 600 - ((scroll * h) % 38), 1);
    const level = Math.round(scroll) + 1;
    c.save();
    c.textAlign = "center";
    c.font = "900 24px Georgia, serif";
    c.fillStyle = "#fff4d5";
    c.shadowColor = "#030511";
    c.shadowBlur = 7;
    c.fillText(level + "   /   " + floors[level === 6 ? 7 : level].toUpperCase(), cx, 133, w * 0.84);
    c.restore();
    const air = S(Math.PI * u);
    for (let i = 0; i < 35; i++) {
      const y = h - h * ((rnd(i) + f.t * (0.84 + rnd(i + 2))) % 1);
      const x = cx + (i % 2 ? -1 : 1) * (95 * k + rnd(i + 3) * 0.44 * w);
      seg(c, x, y, x, y - 97 * air * rnd(i + 1), "#b4daf552", i % 3 ? 1 : 2);
    }
    // Ace’s card burns its way down, always toward him.
    vivre(f, cx + 16 * k * S(u * TAU), 300 + air * 26, 1.05 * k, 0.16 * S(u * TAU));
  },
  venom(f) {
    const { c, w, h, cx, k, t, u } = f;
    backdrop(f, 4, 1.05 + u * 0.24);
    shade(c, w, h, "#1b003669");
    sheetOf("hydra");
    if (u < 0.27) {
      closeup(f, "rage", Math.floor(7.99 * ease((u - 0.065) / 0.162)), cx + w * 0.15, 539, 504 + 255 * u, -1);
      sparks(f);
      return;
    }
    stage(f, 372, "#8d5bc4");
    // His own drawings carry the venom: the tail comes down, then the lance goes through.
    const whip = [36, 37, 38, 39, 40, 41, 42, 43, 43, 44], lance = [24, 26, 27, 28, 29, 30, 31, 31, 31, 32, 33, 34, 35];
    const cel = u < 0.445 ? whip[Math.floor(9.99 * unit((u - 0.27) / 0.175))]
      : u < 0.7 ? lance[Math.floor(12.99 * unit((u - 0.445) / 0.255))]
      : Math.floor(t * 9) % 12;
    const step = ease((u - 0.445) / 0.08) * 34 - ease((u - 0.62) / 0.12) * 10;
    const hit = ease((u - 0.53) / 0.13);
    const luffy = u < 0.39 ? 0 : u < 0.53 ? 1 : Math.floor(7.99 * unit((u - 0.53) / 0.17));
    disc(c, cx + (118 - step) * k, 373, 92 * k, 9, "#12071cb8");
    disc(c, cx - (84 + hit * 52) * k, 373, 52 * k, 7, "#12071cb8");
    action(c, "rise", luffy, cx - (84 + hit * 52) * k, 374, 188 * k);
    c.save();
    c.translate(cx + (118 - step) * k, 373);
    c.scale(-1, 1);
    const ready = stamp(c, "hydra", cel, 1.3 * k);
    c.restore();
    if (!ready) action(c, "duel", 7, cx + 104 * k, 372, 274 * k, -1);
    surge(f, 520 - 118 * ease((u - 0.55) / 0.4), "venom");
  },
  ice: (f) => blizzard(f, false),
  shelter: (f) => blizzard(f, true),
  treatment(f) {
    const { c, u, cx, k, w, h } = f;
    backdrop(f, 6, 1.22 + u * 0.22, 0.1);
    shade(c, w, h, "#14081c96");
    stage(f, 369, "#f88be3");
    const pulse = ease((u - 0.24) / 0.25);
    const x = cx - 69 * k;
    glow(c, x, 280, 214, "#e664fc", 0.26 + 0.36 * pulse);
    action(c, "duel", 8 + Math.floor(7.99 * ease((u - 0.23) / 0.32)), cx + 90 * k, 369, k * 278, -1);
    const shudder = u < 0.42 ? 0 : Math.exp(-6 * (u - 0.42)) * S((u - 0.42) * 81);
    action(c, "rise", shudder > 0.28 ? 9 : shudder > 0.04 ? 8 : 7, x, 366 - shudder * 9, k * 191);
    for (let i = 0; i < 38; i++) {
      const p = unit((u - 0.36 - rnd(i) * 0.32) * 3.2);
      const angle = i * 2.4 + p * 2;
      const r = p * k * 155;
      if (p > 0 && p < 1)
        disc(c, x + Math.cos(angle) * r, 287 + S(angle) * r, 4 * S(p * Math.PI), 4 * S(p * Math.PI), "#fff6ad");
    }
  },
  clock(f) {
    const { c, t, u, cx, k, w, h } = f;
    backdrop(f, 6, 1.26, 0.4 - u * 0.64);
    shade(c, w, h, "#120627bf");
    c.save();
    c.translate(cx + ease((u - 0.43) / 0.14) * Math.min(w * 0.24, 135), 188);
    c.scale(k, k);
    disc(c, 0, 0, 115, 115, "#fff0be");
    disc(c, 0, 0, 107, 107, "#241735");
    for (let i = 0; i < 60; i++) {
      c.rotate(TAU / 60);
      seg(c, 0, -102, 0, i % 5 ? -98 : -89, "#fed886", i % 5 ? 1 : 3);
    }
    const hours = 20 * ease(u);
    for (const [turn, length] of [
      [hours / 12, 55],
      [hours, 82],
    ]) {
      const angle = turn * TAU;
      seg(c, 0, 0, S(angle) * length, -Math.cos(angle) * length, "#fff4df", length === 55 ? 7 : 3);
    }
    disc(c, 0, 0, 7, 7, "#ec6845");
    c.restore();
    if (u <= 0.54) {
      stage(f, 400, "#ffb556");
      action(c, "rescue", 12 + Math.floor(3.99 * ease(u / 0.42)), cx, 400, 205 * k);
    }
    for (let i = 0; i < 18; i++) {
      const d = 1 - 2 * (i % 2),
        x = cx + d * k * (94 + Math.floor(i / 2) * 49);
      const top = mix(514, 336 + 12 * S(7 * t + i), ease((u - i * 0.033) * 4));
      disc(c, x, top, 19 * k, 23 * k, "#110e21");
      c.fillStyle = "#110e21";
      c.fillRect(x - 29 * k, top + 47 * k, 58 * k, h - top);
      disc(c, x, top + 51 * k, 30 * k, 37 * k, "#110e21");
      seg(c, x, top + 42, x + d * 36 * k, top - 25 + S(7 * t) * 17, "#110e21", 16 * k);
    }
    if (u > 0.54) portrait(f, "bon", delivery(t), cx - Math.min(w * 0.34, 221), 526, 465 + 138 * (u - 0.54));
  },
  recovery(f) {
    const { c, cx, w, h, u, t, k } = f;
    backdrop(f, 6, 1.4 - u * 0.37, -0.2);
    shade(c, w, h, "#10092854");
    stage(f, 361, "#ffd994");
    const progress = unit((u - 0.26) / 0.47);
    const airborne = progress > 0 && progress < 1;
    const leap = S(Math.PI * progress);
    glow(c, cx, 252, 210, "#ffdf82", 0.32 + leap * 0.53);
    if (u > 0.78) {
      reaction(f, "iva", (u - 0.78) * 5.4, cx + w * 0.12, 519, 477 + 220 * (u - 0.78), -1);
    } else {
      action(c, "duel", 8 + Math.floor((1 - progress) * 6), cx + 147 * k, 360, 231 * k, -1);
      action(c, "rescue", 12 + Math.round(3 * progress), cx - 150 * k, 360, 203 * k);
      if (u < 0.26) action(c, "rise", 7 + Math.floor(4.99 * unit(u / 0.24)), cx, 366, 176 * k);
      else action(c, "vault", airborne ? Math.floor(3 + 12 * progress) : 15, cx, 366 - 111 * leap, 177 * k);
    }
    sparks(f);
  },
  cell(f) {
    const { c, cx, w, t, u, k } = f;
    backdrop(f, "cell", 1 + 0.14 * u, -0.24);
    for (let i = 0; i < 4; i++) {
      const p = (t * 0.62 + i * 0.32) % 1;
      const x = w * rnd(i + 7);
      if (p < 0.52) seg(c, x, 350 * (p / 0.52) ** 2, x, 350 * (p / 0.52) ** 2 + 10, "#bbffff", 1.4);
      else {
        c.strokeStyle = "#95f5ff83";
        c.beginPath();
        c.ellipse(x, 360, (p - 0.52) * 100, (p - 0.52) * 18, 0, 0, TAU);
        c.stroke();
      }
    }
    if (u > 0.48) {
      const look = ease((u - 0.51) / 0.34);
      closeup(f, "focus", 4 + Math.floor(3.99 * look), cx - Math.min(212, w * 0.46), 543, 444 + look * 97);
    }
    const pull = ease((u - 0.32) / 0.58);
    vivre(f, cx + k * (112 - 97 * pull), 342 - 212 * pull, 0.45 * k, -0.62 + pull * 0.9);
    sparks(f, false, cx + k * (112 - 97 * pull), 332 - 212 * pull);
  },
  alarm(f) {
    backdrop(f, "prison", 1.06, -0.2 + 0.5 * f.u);
    ship(f, f.cx + (f.u - 0.42) * f.w, 355, f.k * (1.03 - f.u * 0.61), false);
    surge(f, 357, "sea");
    for (let i = -3; i <= 3; i++)
      seg(f.c, f.cx + i * 195 - f.u * 240, 0, f.cx + i * 195 - f.u * 240, 540, "#080d21", 16);
  },
  climbing(f) {
    backdrop(f, 7, 1.26, 0, 0.44 - f.u * 0.82);
    for (const s of [-1, 1]) chain(f.c, f.cx + s * 127 * f.k, -50, 584 + ((f.t * 90) % 38), 1, S(f.t * 3) * 12);
    // Chunks of the broken ceiling fan out and fall through the rising cloud.
    const burst = ease((f.u - 0.22) / 0.42);
    glow(f.c, f.cx, 28, 286, "#ffcc76", burst * 0.83);
    for (let i = 0; i < 34; i++) {
      const p = unit((f.u - 0.24 - rnd(i) * 0.24) * 2.4);
      f.c.save();
      f.c.translate(f.cx + (rnd(i + 4) - 0.5) * f.w * p, 570 * p * p);
      f.c.rotate(i + p * 7);
      const size = rnd(i + 85) * 1.6 + 0.3;
      f.c.scale(size, size);
      fill(f.c, "M-9,-8 L8,-7 L12,3 L4,9 L-10,4Z", "#39243c");
      line(f.c, "M-9,-8 L8,-7 L12,3", "#e2b568", 1.4);
      f.c.restore();
    }
    surge(f, 433 - ease(f.u) * 305, "venom");
  },
  upward: (f) => climb(f, "venom"),
  shaft(f) {
    backdrop(f, "shaft", 1.38, 0, f.u - 0.5);
    for (const s of [-1, 1])
      chain(f.c, f.cx + s * 152 * f.k, -50, 600 - ((f.t * 120) % 46), 1.21, S(f.t * 2) * 12, "#1b1021");
    sparks(f);
    surge(f, 555 - 166 * ease(f.u), "fire");
    if (f.u > 0.72)
      closeup(
        f,
        "focus",
        Math.floor(4 * ease((f.u - 0.73) / 0.18)),
        f.cx - 0.18 * f.w,
        532,
        474 + (f.u - 0.72) * 215,
      );
  },
  wake: (f) => climb(f, "fire", true),
  ledges: (f) => climb(f, "fire"),
  boat(f) {
    backdrop(f, "prison", 1.1, 0.3 - f.u * 0.6);
    // Keep both ends in shot when the crew is on deck, even in portrait.
    const size = Math.min(1.08, f.w / 520);
    const travel = Math.min(f.w * 0.35, f.w - 470 * size);
    ship(f, f.cx + (f.u - 0.5) * travel, 367, size, true);
    surge(f, 368, "sea");
    if (f.u > 0.69 && boards(f.g, "Buggy")) {
      const x = f.cx + Math.min(f.w * 0.27, 255);
      reaction(f, "buggy", (f.u - 0.69) * 3.76, x, 520, 454 + 190 * (f.u - 0.69), -1);
    }
  },
  switch(f) {
    const { c, u, cx, k, w, h } = f;
    backdrop(f, 3, 1.24);
    shade(c, w, h, "#120b20a1");
    stage(f, 369, "#ed8356");
    const reveal = ease((u - 0.53) / 0.34);
    const flick = ease((u - 0.76) / 0.2);
    if (u < 0.23) {
      portrait(f, "magellan", delivery(f.t), cx - 0.14 * w, 528, 461 + 280 * u);
      return;
    }
    if (flick < 0.5) action(c, "duel", Math.floor(7.99 * ease((u - 0.25) / 0.21)), cx - 106 * k, 367, 284 * k);
    else action(c, "rescue", 12 + Math.round(3 * flick), cx - 106 * k, 367, 243 * k);
    if (flick > 0 && flick < 1) {
      for (let i = 0; i < 28; i++) {
        const angle = i * 2.4;
        const r = k * (32 + 129 * flick);
        const radius = k * S(flick * Math.PI) * (16 + rnd(i + 24) * 55);
        disc(c, cx - 67 * k + r * Math.cos(angle), 244 + r * S(angle) * 1.25, radius, radius, "#ffd7ebe6");
      }
      glow(c, cx - 67 * k, 225, 160 * k, "#ffecfa", S(flick * Math.PI));
    }
    action(c, "duel", Math.floor(3.99 * reveal), cx + mix(0.5 * w + 168, 186 * k, reveal), 372 - 6 * Math.abs(S(reveal * TAU)), 306 * k, -1);
    gateLever(c, f.a.lever, cx + 14 * k, 384, 0.62 * k, Math.floor(7.99 * unit((u - 0.31) / 0.17)));
  },
  gates: gate,
};

/** The master gate lever, thrown over eight drawings. Its base never moves. */
function gateLever(c: Pen, img: HTMLImageElement, x: number, y: number, size: number, frame: number) {
  if (!img.naturalWidth) return;
  const sw = img.naturalWidth / 4, sh = img.naturalHeight / 2;
  disc(c, x, y - 1, 150 * size, 9, "#0a0712b8");
  c.drawImage(img, frame % 4 * sw, Math.floor(frame / 4) * sh, sw, sh, x - 167 * size, y - 362 * size, sw * size, sh * size);
}

const contacts: Partial<Record<Shot, number>> = {
  venom: 0.51, ice: 0.41, treatment: 0.42, recovery: 0.73, climbing: 0.26,
  arrival: 0.43, accusation: 0.37, grasp: 0.61, breakaway: 0.72, wake: 0.46, switch: 0.43,
};

export function drawPainting(c: Pen, g: Run, a: Art, tale: Telling, w: number, h: number, calm: boolean) {
  const { shot, secs = 6 } = tale.scene.beats[tale.beat];
  if (!shot) return;
  if (shot === "venom") preparePlate("ice");
  if (shot === "descent") preparePlate("cell");
  const u = calm ? 0.8 : unit(tale.age / secs);
  c.save();
  c.lineJoin = c.lineCap = "round";
  shade(c, w, h, "#060915");
  // A short physical jolt at contact, separate from the much slower camera move.
  const contact = contacts[shot];
  const after = contact === undefined ? -1 : (u - contact) * secs;
  const jolt = !calm && after >= 0 ? Math.exp(-after * 10) : 0;
  const zoom = calm ? 1 : 1 + 0.035 * ease(u) + 0.042 * jolt;
  c.save();
  c.translate(w / 2 + jolt * 8 * S(after * 60), h / 2 + jolt * 6 * S(after * 84));
  c.scale(zoom, zoom);
  c.translate(-w / 2, -h / 2);
  paintings[shot]({
    c,
    a,
    g,
    w,
    h,
    cx: w / 2,
    k: Math.min(1, w / 427),
    u,
    t: u * secs,
    calm,
    ending: tale.id.startsWith("end:"),
  });
  c.restore();
  const veil = c.createLinearGradient(0, 362, 0, 479);
  veil.addColorStop(0, "#04050c00");
  veil.addColorStop(1, "#04050c");
  c.fillStyle = veil;
  c.fillRect(0, 362, w, h - 362);
  const v = c.createRadialGradient(w / 2, h * 0.41, h * 0.24, w / 2, h * 0.42, Math.hypot(w, h) * 0.59);
  v.addColorStop(0, "#03040c00");
  v.addColorStop(1, "#03040cca");
  c.fillStyle = v;
  c.fillRect(0, 0, w, h);
  if (!calm) {
    // Close and reopen the shutter at every edit without strobing the frame.
    const edge = Math.min(tale.age, secs - tale.age);
    c.globalAlpha = 1 - ease(edge / 0.27);
    shade(c, w, h, "#04050c");
  }
  c.restore();
}

/** The conversation is staged in its original district even on a later notebook replay. */
const location: Record<string, number> = {
  "rescue:Buggy": 1,
  "fight:alpha": 1,
  "rescue:Mr. 3": 2,
  roost: 2,
  "rescue:Bon Clay": 3,
  "fight:lock": 3,
  "fight:pit": 3,
  "rescue:Inazuma": 4,
  "fight:cauldron": 4,
  cured: 6,
  "fight:forgotten": 7,
  "rescue:Jinbe": 7,
  empty: 7,
  "fight:clash": 7,
  "fight:lift": 4,
  "fight:duo": 4,
  "fight:riot": 1,
  daylight: 0,
  "fight:gates": 0,
};
export function drawConversation(c: Pen, g: Run, a: Art, tale: Telling, w: number, h: number, calm: boolean) {
  if (tale.id === "empty") preparePlate("cell");
  if (tale.id === "fight:riot") preparePlate("shaft");
  const stage = location[tale.id] ?? g.zone.scene;
  const room = tale.id.startsWith("hell:") ? Number(tale.id.slice(5)) : stage;
  const t = calm ? 1 : tale.total;
  const frame = { c, g, a, w, h, cx: w / 2, k: Math.min(1, w / 426), u: 0, t, calm, ending: false };
  c.save();
  shade(c, w, h, "#07132a");
  const direction = tale.scene.beats[tale.beat].who === "luffy" ? 1 : -1;
  const pan = ease((calm ? 1 : tale.age) / 2.5);
  backdrop(frame, room, 1.12 + 0.08 * pan, direction * (0.21 - 0.12 * pan));
  if (room === 5) sparks(frame, true);
  if (room === 7 || room === 3) {
    for (const side of [-1, 1]) chain(c, frame.cx + side * w * 0.42 + direction * 35 * pan, -30, h, 1.6, 6 * S(t), "#08091d");
  }
  if (room === 4 || room === 1) sparks(frame);
  drawExchange(c, tale, w, h, calm);
  c.restore();
}
