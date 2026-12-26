import type { Pen } from "../cel";
import type { PrisonArt } from "../prisonArt";
import { drawAlly, boards, crew } from "./allyArt";
import type { Run } from "./run";
import { deckSpot, drawShip, type ShipArt } from "./shipArt";
import type { Shot, Telling } from "./tale";
import { drawExchange, actor, jailer, chain, disc, ease, fill, glow, line, mix, rnd, S, seg, TAU, unit } from "./taleArt";
import { floors } from "./world";

type Plate = "prison" | "cell" | "ice" | "shaft";
type Art = PrisonArt & { depths: HTMLImageElement; navy: ShipArt };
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
    seg(c, dx, dy, dx + (snow ? speed * 9 : 1), dy - speed * 10, snow ? "#dbf7ff" : i % 3 ? "#ff8827" : "#fff4b6", speed * 3.4);
  }
  c.restore();
}

/** Three wave fronts pass at different speeds. Foam and the broken reflection travel with each crest. */
function surge(f: Frame, level: number, kind: "sea" | "venom" | "fire") {
  const { c, w, h, t } = f;
  const colors = {
    sea: ["#244e7d", "#102e5a", "#091c3b", "#bce6ff"],
    venom: ["#e573f9", "#9b42cf", "#391267", "#ffd7ff"],
    fire: ["#ffda66", "#ff8130", "#9d2030", "#fff4ab"],
  }[kind];
  for (let l = 0; l < 3; l++) {
    const top = level + 18 * l;
    const wave = (x: number) => top + S(x * 0.016 + t * (1.4 + l * 0.4) + l * 2) * 8 + S(x * 0.045 - t * 2.1 + l) * 4;
    const band = c.createLinearGradient(0, top, 0, top + 130);
    band.addColorStop(0, colors[l]);
    band.addColorStop(1, "#0a0b20");
    c.fillStyle = band;
    c.beginPath();
    c.moveTo(-8, h + 150);
    for (let x = -8; x <= w + 8; x += 6) c.lineTo(x, wave(x));
    c.lineTo(w + 8, h + 150);
    c.fill();
    for (let i = 0; i < 45; i++) {
      const x = ((rnd(i + 53) * w + t * (22 + l * 21)) % (w + 40)) - 40;
      const d = 4 + rnd(i) * 19;
      seg(c, x, wave(x), x + d, wave(x + d), colors[3] + "bb", 0.5 + rnd(i + 99) * 1.7);
    }
  }
  if (kind === "sea") return;
  for (let i = 0; i < 33; i++) {
    const p = (rnd(i + 2) + t * (0.3 + rnd(i) * 0.4)) % 1;
    const r = S(p * Math.PI) * (2 + rnd(i + 101) * 9);
    const x = w * rnd(i + 50),
      y = level + 30 - p * (60 + rnd(i + 80) * 144);
    disc(c, x, y, r, r, colors[0] + "aa");
    disc(c, x - r * 0.3, y - r * 0.3, r * 0.3, r * 0.18, colors[3]);
  }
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

/** The paper itself curls around a moving fold. The ragged burn line eats into the fold. */
function vivre(c: Pen, t: number, x: number, y: number, k: number, angle: number) {
  c.save();
  c.translate(x, y + S(t * 3) * k * 6);
  c.rotate(angle + S(t * 2.5) * 0.09);
  c.scale(k, k);
  const fold = (i: number) => 9 * S(i * 0.07 - t * 3.2) + i * S(t * 2.4) * 0.12;
  const edge = (i: number) => -44 + fold(i) + 11 * rnd(i) + 6 * S(i * 0.38 + t * 2.4);
  const paper = c.createLinearGradient(-40, -38, 33, 38);
  paper.addColorStop(0, "#e7a554");
  paper.addColorStop(0.5, "#ffedc3");
  paper.addColorStop(1, "#cf9054");
  c.beginPath();
  for (let i = -60; i <= 60; i += 4) c.lineTo(i, edge(i));
  for (let i = 60; i >= -60; i -= 4) c.lineTo(i, 45 + fold(i) + rnd(i) * 4);
  c.closePath();
  c.fillStyle = paper;
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = "#492b24";
  c.stroke();
  for (let i = -60; i < 60; i += 4) {
    const y0 = edge(i);
    const flame = 10 + (0.5 + 0.5 * S(i * 0.37 + t * 9)) ** 2 * 26;
    seg(c, i, y0, i + 4, edge(i + 4), "#ff5b19", 6);
    c.fillStyle = i % 3 ? "#ff8223d0" : "#fff3a8";
    c.beginPath();
    c.moveTo(i - 5, y0);
    c.quadraticCurveTo(i + S(t * 12 + i) * 8, y0 - flame / 2, i + 7, y0 - flame);
    c.quadraticCurveTo(i + 2, y0 - flame / 3, i + 5, y0 + 1);
    c.fill();
  }
  glow(c, 0, -42, 110, "#ff7122", 0.5 + 0.08 * S(t * 9));
  c.restore();
}

function notice({ c, cx, k, t, u }: Frame) {
  const fly = ease(u / 0.24),
    stamp = ease((u - 0.35) / 0.08);
  c.save();
  c.translate(cx + (1 - fly) * 216, 231 - 455 * (1 - fly) + 4 * S(t * 2.3));
  c.rotate(-0.08 + (1 - fly) * 1.5 + 0.018 * S(t * 1.9));
  c.scale(k, k);
  const sheet = c.createLinearGradient(-156, -124, 130, 112);
  sheet.addColorStop(0, "#a47040");
  sheet.addColorStop(0.4, "#fff1c7");
  sheet.addColorStop(1, "#ca9355");
  fill(c, "M-165,-115 H163 L166,-27 L161,-22 L166,-12 V122 L66,119 L61,114 L58,121 H-166 V34 L-157,31 L-166,28Z", sheet);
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
          if (boards(g, name)) drawAlly(c, name, ...deckSpot(i), 54, t, { look: S(t + i), near: 1, still: f.calm });
        });
    },
    () => {
      if (aboard) actor(c, a, "ready", Math.floor(t * 4) % 12, ...deckSpot(6), 68);
    },
  );
  c.restore();
}

function blizzard(f: Frame, close: boolean) {
  const { c, cx, a, u, t, k, w, h } = f;
  backdrop(f, "ice", close ? 1.1 + u * 0.94 : 1.25, close ? 0 : -0.32 + u * 0.38, close ? 0.17 : 0.08);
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
  } else {
    const run = ease(u / 0.61);
    const x = cx + k * mix(-276, -42, run);
    const jump = Math.max(0, S(Math.min(1, u / 0.61) * Math.PI * 6));
    for (let i = 0; i < 5; i++) {
      const p = unit(run - i * 0.13);
      disc(c, cx + k * mix(-276, -42, p), 360 + (i % 2) * 4, 9 * k, 2, "#172e55");
    }
    drawAlly(c, "Bon Clay", x, 361 - jump * 15, k * 172, t, {
      look: 1,
      near: 1,
      act: 0.12 * (1 - run),
      air: jump,
      still: f.calm,
    });
    const recover = ease((u - 0.68) / 0.32);
    actor(c, a, "guard", recover > 0.6 ? 9 : 8, cx + k * 41, 365, (98 + recover * 18 + S(t * 5) * 2) * k, -1);
    for (let i = 0; i < 2; i++) {
      const prowl = u * 3 + i * 1.4;
      jailer(
        c,
        a,
        1,
        Math.floor(prowl * 3) % 2,
        cx + (i ? -1 : 1) * k * (290 - 132 * S(u * Math.PI)),
        368,
        104 * k,
        t,
        0,
        i ? 1 : -1,
      );
    }
  }
  shade(c, w, h, "#56ccff12");
  sparks(f, true);
}

/** Track a series of wall kicks. The landing that arrests the flood is held for a beat. */
function climb(f: Frame, kind: "venom" | "fire", drop = false) {
  const { c, w, h, a, u, t, cx, k } = f;
  const fall = drop ? ease(u / 0.46) : 1;
  const climb = drop ? ease((u - 0.49) / 0.51) * 2 : ease(u) * 3.96;
  backdrop(f, kind === "fire" ? "shaft" : 7, 1.4, 0, mix(-0.38, 0.42, fall) - climb * 0.18);
  const stride = Math.floor(climb),
    phase = climb - stride,
    leap = unit(phase / 0.76);
  const side = stride % 2 ? -1 : 1;
  const floor = 323 + 8 * S(t * 2);
  const scroll = climb * 128;
  for (const sign of [-1, 1]) {
    chain(c, cx + sign * 178 * k, -60, 590 + (scroll % 21), 1.1, S(t + sign) * 8, "#110b1d");
  }
  for (let i = -2; i <= 5; i++) {
    const x = cx + (i % 2 ? 1 : -1) * 92 * k,
      y = floor - 128 * i + scroll;
    if (y < -50 || y > h + 40) continue;
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    const land = i === stride ? 1 - ease(phase / 0.36) : 0;
    glow(c, 0, 0, 90 + 58 * land, "#58eaff", 0.5 + land * 0.49);
    fill(c, "M-53,0 H53 L45,17 L18,22 L4,32 L-36,20Z", "#162640");
    line(c, "M-53,1 H53 M-35,8 H15", "#7cfaff", 4);
    if (land && phase > 0) {
      c.strokeStyle = "#95fcff";
      c.lineWidth = land * 5;
      c.beginPath();
      c.ellipse(0, 0, 20 + 140 * (1 - land), 8 + 42 * (1 - land), 0, 0, TAU);
      c.stroke();
    }
    c.restore();
  }
  const x = cx + side * 92 * k * (leap * 2 - 1);
  const y = floor - (1 - fall) * 280 - S(leap * Math.PI) * 132 + (phase - leap) * 128;
  const jumping = fall < 1 || leap < 1;
  actor(c, a, jumping ? "jump" : "ready", fall < 1 ? 8 : jumping ? Math.round(1 + leap * 9) : 4, x, y, 78 * k, side);
  const level = drop ? mix(535, 304, ease((u - 0.45) / 0.48)) : 375 - 50 * phase + 18 * S(t);
  glow(c, cx, level + 90, 370, kind === "fire" ? "#ff5823" : "#b345ea", 0.72);
  surge(f, level, kind);
  if (kind === "fire") sparks(f);
}

function gate(f: Frame) {
  const { c, w, h, cx, k, t, u, a } = f;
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
    drawAlly(c, "Bon Clay", cx * 0.48, 409, Math.min(318, w * 0.61), t, {
      look: 1,
      near: 1,
      act: 0.09,
      speech: Math.abs(S(t * 12)) * 0.72,
    });
    seg(c, cx * 1.06, 0, cx * 0.73, h, "#ffe5a2", 7);
    c.restore();
    // His answer arrives on the other end of the line.
    c.save();
    c.globalAlpha = reply;
    actor(c, a, "guard", 11, cx * (1.52 + (1 - reply) * 0.38), 425, Math.min(300, w * 0.48), -1);
    c.translate(cx, 336);
    c.scale(k, k);
    const wave = S(t * 12);
    disc(c, 0, 8, 47, 8, "#100e27");
    disc(c, -7, -16, 26, 26, "#994a32");
    disc(c, -7, -16, 22, 22, "#ffb644");
    c.beginPath();
    for (let i = 0; i < 13; i += 0.16) c.lineTo(-7 + Math.cos(i) * i * 1.47, -16 + S(i) * i * 1.47);
    c.lineWidth = 3;
    c.strokeStyle = "#bf5723";
    c.stroke();
    disc(c, 5, 0, 39, 10, "#ffda83");
    disc(c, 27, -9, 16, 15, "#ffda83");
    for (const d of [-1, 1]) {
      seg(c, 28 + d * 6, -16, 28 + d * 10, -34 + wave * 2, "#ffda83", 5);
      disc(c, 28 + d * 10, -34 + wave * 2, 8, 8, "#fff1c3");
      disc(c, 30 + d * 10, -34 + wave * 2, 3, 4, "#161021");
      for (let i = 0; i < 3; i++) {
        const v = (t * 1.5 + i / 3) % 1;
        c.strokeStyle = "rgba(255,224,148," + (1 - v) + ")";
        c.lineWidth = 2;
        c.beginPath();
        const start = d === 1 ? 0 : Math.PI;
        c.arc(2, -22, 53 + v * 41, start - 0.4, start + 0.4);
        c.stroke();
      }
    }
    c.restore();
  }
}

const paintings: Record<Shot, (f: Frame) => void> = {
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
    notice(f);
    sparks(f);
  },
  card(f) {
    const { c, a, cx, k, t, u, w, h, ending } = f;
    backdrop(f, ending ? "prison" : 7, 1.24 + u * 0.2, u * 0.6 - 0.3);
    shade(c, w, h, "#0a0c20ad");
    const pull = ease((u - 0.22) / 0.69);
    const x = cx + (ending ? 100 * pull : 53 - 32 * pull) * k;
    const y = ending ? 208 - pull * 36 : 148 + pull * 131;
    actor(c, a, "ready", Math.floor(t * 4) % 12, cx - 117 * k, 396, 287 * k);
    glow(c, x, y, 213, "#ff7a28", 0.46);
    vivre(c, t, x, y, 1.02 * k, ending ? -0.35 : 0.32);
    sparks(f, false, x, y - 37 * k);
  },
  descent(f) {
    const { c, w, h, u, cx, a, k } = f;
    const scroll = ease(u) * 5;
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
    actor(c, a, "jump", Math.round(1 + u * 9), cx + 34 * k * S(u * TAU), 316 + air * 31, 132 * k);
    vivre(c, f.t, cx + 45 * k, 338 + air * 14, 0.23 * k, 0.25);
  },
  venom(f) {
    const { c, a, w, h, cx, k, t, u } = f;
    backdrop(f, 4, 1.05 + u * 0.24);
    shade(c, w, h, "#1b003669");
    const rise = ease(u / 0.3),
      hit = ease((u - 0.43) / 0.15);
    const high = 209 + rise * 65;
    jailer(c, a, 6, rise < 0.55 ? 2 : u < 0.43 ? 0 : 3, cx + 76 * k, 350, high * k, t);
    actor(c, a, hit ? "guard" : "ready", hit ? (u < 0.63 ? 4 : 8) : 5, cx - (62 + hit * 42) * k, 363, (136 - hit * 30) * k);
    const front = mix(cx + 78 * k, cx - 177 * k, hit);
    if (hit)
      for (let i = 0; i < 3; i++) {
        const y = 233 + i * 30;
        c.beginPath();
        c.moveTo(cx + 88 * k, 220);
        c.quadraticCurveTo(cx, 75 + i * 44, front, y + S(8 * t + i) * 16);
        c.strokeStyle = i === 1 ? "#ee94ff" : "#ac39dc";
        c.lineWidth = (20 - i * 3) * k;
        c.stroke();
      }
    glow(c, front, 224, 165, "#ed63ff", hit * 0.8);
    surge(f, 447 - 224 * ease((u - 0.51) / 0.49), "venom");
  },
  ice: (f) => blizzard(f, false),
  shelter: (f) => blizzard(f, true),
  treatment(f) {
    const { c, a, t, u, cx, k, w, h } = f;
    backdrop(f, 6, 1.22 + u * 0.22, 0.1);
    shade(c, w, h, "#14081c96");
    const pulse = ease((u - 0.24) / 0.25);
    const x = cx - 69 * k;
    glow(c, x, 280, 214, "#e664fc", 0.26 + 0.36 * pulse);
    drawAlly(c, "Ivankov", cx + 81 * k, 369, k * 198, t, { look: -1, near: 1, act: ease(u) });
    actor(c, a, "guard", u < 0.46 ? 8 : u < 0.58 ? 5 : 6, x, 366, k * (130 + 24 * pulse + S(t * 7) * 3));
    for (let i = 0; i < 38; i++) {
      const p = unit((u - 0.36 - rnd(i) * 0.32) * 3.2);
      const angle = i * 2.4 + p * 2;
      const r = p * k * 155;
      if (p > 0 && p < 1) disc(c, x + Math.cos(angle) * r, 287 + S(angle) * r, 4 * S(p * Math.PI), 4 * S(p * Math.PI), "#fff6ad");
    }
  },
  clock(f) {
    const { c, t, u, cx, k, w, h } = f;
    backdrop(f, 6, 1.26, 0.4 - u * 0.64);
    shade(c, w, h, "#120627bf");
    c.save();
    c.translate(cx, 218);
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
    drawAlly(c, "Bon Clay", cx, 402, 174 * k, t, { look: 0, near: 1, act: 0.09, joy: 0.7, speech: Math.abs(S(8 * t)) });
    for (let i = 0; i < 18; i++) {
      const d = 1 - 2 * (i % 2),
        x = cx + d * k * (94 + Math.floor(i / 2) * 49);
      const top = mix(514, 336 + 12 * S(7 * t + i), ease((u - i * 0.033) * 4));
      disc(c, x, top, 19 * k, 23 * k, "#110e21");
      disc(c, x, top + 59, 36 * k, 44 * k, "#110e21");
      seg(c, x, top + 42, x + d * 36 * k, top - 25 + S(7 * t) * 17, "#110e21", 16 * k);
    }
  },
  recovery(f) {
    const { c, a, cx, w, h, u, t, k } = f;
    backdrop(f, 6, 1.4 - u * 0.37, -0.2);
    shade(c, w, h, "#10092854");
    const progress = unit((u - 0.26) / 0.47);
    const airborne = progress > 0 && progress < 1;
    const leap = S(Math.PI * progress);
    glow(c, cx, 252, 210, "#ffdf82", 0.32 + leap * 0.53);
    drawAlly(c, "Ivankov", cx + 116 * k, 360, 181 * k, t, { look: -1, near: 1, act: 0.21, speech: Math.abs(S(t * 12)) });
    drawAlly(c, "Bon Clay", cx - 122 * k, 360, 173 * k, t, { look: 1, near: 1, act: ease((u - 0.18) / 0.8) });
    const rising = u < 0.26;
    actor(
      c,
      a,
      rising ? "guard" : airborne ? "jump" : "ready",
      rising ? 9 : airborne ? Math.floor(11 * progress) : 6,
      cx,
      366 - 111 * leap,
      k * (rising ? 128 : 159),
    );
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
    const pull = ease((u - 0.32) / 0.58);
    vivre(c, t, cx + k * (112 - 97 * pull), 342 - 212 * pull, 0.45 * k, -0.62 + pull * 0.9);
    sparks(f, false, cx + k * (112 - 97 * pull), 332 - 212 * pull);
  },
  alarm(f) {
    backdrop(f, "prison", 1.06, -0.2 + 0.5 * f.u);
    ship(f, f.cx + (f.u - 0.42) * f.w, 355, f.k * (1.03 - f.u * 0.61), false);
    surge(f, 357, "sea");
    for (let i = -3; i <= 3; i++) seg(f.c, f.cx + i * 195 - f.u * 240, 0, f.cx + i * 195 - f.u * 240, 540, "#080d21", 16);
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
    for (const s of [-1, 1]) chain(f.c, f.cx + s * 152 * f.k, -50, 600 - ((f.t * 120) % 46), 1.21, S(f.t * 2) * 12, "#1b1021");
    sparks(f);
    surge(f, 555 - 166 * ease(f.u), "fire");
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
  },
  switch(f) {
    const { c, a, t, u, cx, k, w, h } = f;
    backdrop(f, 3, 1.24);
    shade(c, w, h, "#120b20a1");
    const reveal = ease((u - 0.53) / 0.34);
    const flick = ease((u - 0.76) / 0.2);
    if (flick < 0.5) jailer(c, a, 6, u < 0.34 ? 0 : 1, cx - 67 * k, 367, 256 * k, t, Math.abs(S(t * 13)), 1);
    else drawAlly(c, "Bon Clay", cx - 67 * k, 367, 216 * k, t, { look: 1, near: 1, act: 0.74 + 0.26 * flick });
    if (flick > 0 && flick < 1) {
      for (let i = 0; i < 28; i++) {
        const angle = i * 2.4;
        const r = k * (32 + 129 * flick);
        const radius = k * S(flick * Math.PI) * (16 + rnd(i + 24) * 55);
        disc(c, cx - 67 * k + r * Math.cos(angle), 244 + r * S(angle) * 1.25, radius, radius, "#ffd7ebe6");
      }
      glow(c, cx - 67 * k, 225, 160 * k, "#ffecfa", S(flick * Math.PI));
    }
    jailer(c, a, 6, 0, cx + mix(490, 88, reveal) * k, 372, 290 * k, t);
    const x = cx - 34 * k,
      end = ease((u - 0.31) / 0.15);
    shadePanel(c, cx, 359, k);
    seg(c, x, 355, x + (-34 + 68 * end) * k, 302, "#7e8b9d", 8);
    disc(c, x + (-34 + 68 * end) * k, 302, 12, 12, "#ff5041");
    glow(c, cx + 65 * k, 365, 115, end ? "#3affcf" : "#ff6729", 0.8);
  },
  gates: gate,
};

function shadePanel(c: Pen, x: number, y: number, k: number) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  fill(c, "M-109,-6 L102,-6 L129,74 H-120Z", "#202441");
  for (let i = 0; i < 6; i++) disc(c, 12 + i * 14, 6, 4, 4, i < 3 ? "#53f4c2" : "#ffd286");
  c.restore();
}

export function drawPainting(c: Pen, g: Run, a: Art, tale: Telling, w: number, h: number, calm: boolean) {
  const { shot, secs = 6 } = tale.scene.beats[tale.beat];
  if (!shot) return;
  if (shot === "venom") preparePlate("ice");
  if (shot === "descent") preparePlate("cell");
  const u = calm ? 0.8 : unit(tale.age / secs);
  c.save();
  c.lineJoin = c.lineCap = "round";
  shade(c, w, h, "#060915");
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
  backdrop(frame, room, 1.1 + 0.035 * S(t * 0.7), 0.16 * S(t * 0.21));
  if (room === 4 || room === 1) sparks(frame);
  drawExchange(c, a, tale, w, h, calm);
  c.restore();
}
