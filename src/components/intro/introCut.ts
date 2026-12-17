import { track, smooth } from "./spacing";
import { drawActor, exposure } from "./acting";
import { at, glint, gold, ink, oval, path, white, type Pen, type Point } from "./cel";
import { dust, pop, roadDust, sky, speed, wipe, snapInk } from "./introEffects";
import { beat, ground, runway, squash, type Scene } from "./rubberRunwayHelper";
import { easeInOutCubic, easeOutCubic, lerp } from "./toonHelpers";

export const DURATION = 3360;
export const SNATCH = 1059;
export const WIPE = 2566;
interface Stage {
  sheets: import("./luffySpriteAtlas").LoadedLuffySheets;
  logo: HTMLElement;
  wheel: HTMLElement;
  hat: HTMLElement;
  badge: HTMLElement;
  hud: HTMLElement;
  logoY: number;
  angle: number;
  font: string;
}

function emblem(s: Scene, stage: Stage): Point {
  const { ms: t, w, h, unit } = s;
  const spread = easeInOutCubic(beat(t, 248, 855));
  const recoil = beat(t, SNATCH, 1620);
  const tug = beat(t, 990, SNATCH) * (1 - beat(t, SNATCH, 1150));
  const bob = Math.sin(15 * recoil) * (1 - recoil) ** 2;
  const exit = beat(t, 1350, 1880) ** 2;
  const x = w * (0.5 - 0.252 * spread - 0.55 * exit) + tug * unit * 11;
  const y = lerp(stage.logoY, h * 0.46, spread) + unit * (bob * 29 - tug * 10 - exit * 37);
  const z = lerp(1, Math.min(0.94, w / 740, h / 480), spread);
  const sy = 1 + 0.1 * tug - 0.2 * bob;
  stage.logo.style.transform = `translate3d(${x - w * 0.5}px,${y - stage.logoY}px,0) rotate(${bob * 14 - exit * 120}deg) scale(${z / sy},${z * sy})`;
  stage.wheel.style.transform = `rotate(${stage.angle + Math.min(t, SNATCH) * 0.19 - 185 * recoil}deg)`;
  return [x, y - (w < 640 ? 44 : 53) * z * sy];
}

function shout(c: Pen, s: Scene, font: string) {
  const { w, h, ms: t } = s;
  const [from, to, label, angle] =
    t < 885
      ? ([244, 820, "BOING!!", -10] as const)
      : t < 1646
        ? ([SNATCH, 1410, "YOINK!!", -7] as const)
        : ([1646, 2600, "SHI SHI SHI!!", -6] as const);
  if (t <= from || t >= to) return;
  const phone = w / h < 1.12;
  const rise = beat(t, from, from + 164);
  const scale = (1 - (1 - rise) ** 3 * Math.cos(6 * rise)) * (1 - beat(t, to - 118, to) ** 2);
  const size = Math.min(label.length > 9 ? w * (phone ? 0.095 : 0.048) : w * 0.135, h * 0.087, 82);
  const x = phone ? w * 0.46 : w * (from === 1646 ? 0.155 : 0.223);
  const y = phone ? Math.max(76, h * 0.132) : h * (from === SNATCH ? 0.125 : 0.16);
  at(c, x, y, angle + Math.sin(rise * Math.PI) * 8, scale);
  c.transform(1, 0, -0.17, 1, 0, 0);
  c.font = `${size}px ${font || "sans-serif"}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const maxWidth = w * (phone ? 0.73 : from === 1646 ? 0.257 : 0.35);
  for (const [dy, color, line] of [
    [0.11, ink, 0.2],
    [0.08, "#ed194d", 0.12],
    [0, ink, 0.091],
    [0, gold, 0],
  ] as const) {
    c.lineWidth = size * line;
    c.strokeStyle = c.fillStyle = color;
    if (line) c.strokeText(label, 0, size * dy, maxWidth);
    c.fillText(label, 0, size * dy, maxWidth);
  }
  c.restore();
}

function smokeDouble(c: Pen, s: Scene) {
  const k = beat(s.ms, 2806, 3200);
  if (!k || k === 1) return;
  const r = 1 - k * k;
  at(c, s.start, s.floor - k * 70, 0, s.unit * r);
  // Helmet, nose, elbow, heel, then the silhouette unravels.
  for (const [x, y, size] of [
    [-62, -25, 21],
    [-26, -41, 27],
    [6, -54, 33],
    [45, -48, 27],
    [64, -89, 38],
    [95, -79, 13],
    [57, -20, 19],
  ]) {
    dust(c, x + k * x, y + k * y * 0.42, size);
  }
  c.restore();
}

function perform(c: Pen, s: Scene, stage: Stage, hat: Point) {
  const { w, h, ms: t, unit: u, start } = s;
  const cel = exposure(t);
  const dive = beat(t, 0, 244);
  const rise = beat(t, 490, 875);
  const steal = smooth(t, 905, 1020);
  const back = smooth(t, 1080, 1228);
  const land = beat(t, 1228, 1430);
  const race = beat(t, 2806, 3205);
  const turn = smooth(t, 576, 875);
  const angle = 360 * turn;
  const side = Math.min(w * 0.186, 192 * u);
  const size = Math.min(w / 360, h / 462, u);
  // The fist in the longest reach drawing is 142 scene units left of his spine.
  const grabX = hat[0] + 142 * size;
  const x0 = w / 2 + Math.min(90, w * 0.1) * (1 - dive) ** 2 + side * (1 - (1 - rise) ** 2);
  const x = lerp(lerp(x0, grabX, steal), start, back) + race ** 1.8 * (w + u * 205 - start);
  const floor = ground(s, x);
  const compression = track(t, [
    [220, 1],
    [244, 1.03],
    [359, 0.82],
    [405, 0.91],
    [491, 1.04],
    [560, 1],
    [1430, 1],
    [1480, 0.83],
    [1535, 1.025],
    [1590, 1],
    [1730, 1],
    [2180, 1],
    [2290, 0.96],
    [2390, 1],
    [2480, 0.97],
    [2570, 1.02],
    [2670, 1],
    [2782, 0.87],
    [2838, 1],
    [2970, 1],
    [3170, 0.94],
  ]);
  const zoom = track(t, [
    [1790, 1],
    [2200, 1.11],
    [2460, 1.16],
    [2600, 1.12],
    [2730, 0.92],
    [2780, 0.85],
    [2820, 0.94],
    [2930, 1.19],
    [3050, 1.29],
    [3205, 1.08],
  ]);
  const base = lerp(size, u, smooth(t, 1430, 1660)) * zoom;
  const sx = base / Math.sqrt(compression),
    sy = base * compression;
  const half = cel.height * sy * 0.5;
  // Feet stay on the contact patch. Airborne drawings turn around the middle
  // of the silhouette so bringing the knees up cannot pull the head down.
  let y = floor - half + (t >= 244 ? 2 * sy : 0);
  if (t < 244) {
    const contact = s.barY - s.barH / 2 - 114 * size;
    const hang = Math.min(contact - 10, 130 * size + Math.max(0, h * 0.13 - size * 44));
    y =
      t < 139
        ? lerp(-105 * u, hang, easeOutCubic(beat(t, 0, 139)))
        : lerp(hang, contact, beat(t, 139, 244) ** 2);
  } else if (t >= 490 && t < 1430) {
    const lift = s.barY - 5 - 107 * size;
    const apex = Math.max(0.43 * h, 113 * size + 10);
    const top = Math.max(99 * size, Math.min(apex - 60 * size, lift - 56 * size));
    y = track(t, [
      [490, lift],
      [555, lerp(lift, top, 0.49)],
      [684, top],
      [750, top + size * 3],
      [875, apex],
    ]);
    const target = hat[1] + 5 * size;
    y =
      lerp(lerp(y, target, steal), Math.max(0.405 * h, 152 * size), back) -
      Math.sin(back * Math.PI) * size * 12;
    y = lerp(y, s.floor - half, land ** 2) - Math.sin(land * Math.PI) * 14 * u;
  } else if (t >= 2806) {
    const flight = beat(t, 2806, 3020);
    const launch = ground({ ...s, ms: 2806 }, start) + u * 2;
    const bottom = lerp(launch, s.floor, flight * flight) - u * 17 * Math.sin(Math.PI * flight);
    y = Math.max(bottom - half, half + h * 0.025);
  }
  if (t < 244 || t > 1330) speed(c, s, x, y);
  if (t >= 244 && t < 490) pop(c, x, floor - 14, beat(t, 244, 488), u);
  if (t >= 1430 && t < 2806) oval(c, x, floor + 3, u * (64 - 40 * smooth(t, 2670, 2806)), u * 7, "#49123988");
  roadDust(c, s, floor);
  smokeDouble(c, s);
  snapInk(c, s, start, s.floor - u * 103);
  if (t >= 2806) {
    pop(c, start, s.floor - u * 75, beat(t, 2850, 3060), u * 0.85);
    for (let i = 0; i < 5; i++) {
      const yy = y + u * (i * 22 - 33);
      path(
        c,
        `M${x - 21 * u} ${yy - 6} L${x - (125 + race * (i + 1) * 77) * u} ${yy + 8} L${x} ${yy + 4}Z`,
        i % 2 ? gold : white,
        0,
      );
    }
  }
  // Carry the direction of the snatch across the two fast changes of pose.
  if (t > 1060 && t < 1150) {
    const k = beat(t, 1060, 1150);
    const length = (x - hat[0]) * 0.64;
    at(c, hat[0] + k * length, hat[1], -12, (length / 120) * Math.sin(k * Math.PI), u);
    path(c, "M0 -10 Q51 -3 115 -15 Q43 2 0 -10 M18 8 Q76 11 97 5 L64 11Z", white, 0.85);
    c.restore();
  }
  if (t > 610 && t < 864) {
    for (let i = 0; i < 4; i++) {
      at(c, x, y, angle * 1.6 + i * 90, u * Math.sin(turn * Math.PI) ** 0.26);
      path(c, "M-123 10 Q-117 -95 -27 -112 Q-126 -104 -123 10", white, 1.2);
      c.restore();
    }
  }
  at(c, x, y, angle, sx, sy);
  c.translate(0, cel.height / 2);
  drawActor(c, t, cel, stage.sheets);
  c.restore();

  stage.hat.style.visibility = t >= SNATCH && t < 1430 ? "visible" : "hidden";
  if (t >= SNATCH && t < 1430) {
    const drop = smooth(t, 1352, 1430);
    const spinning = beat(t, 1200, 1390);
    const arc = smooth(t, SNATCH, 1215);
    const px = lerp(hat[0], x + sx * lerp(43, 0, drop), arc);
    const py =
      lerp(hat[1], y - sy * lerp(108, 78, drop), arc) - Math.sin(arc * Math.PI) * Math.min(h * 0.1, 56 * u);
    const scale = lerp(Math.min(0.94, w / 740, h / 480), size * 0.49, arc);
    const tilt = -360 * arc + Math.sin(spinning * Math.PI * 4) * 13;
    stage.hat.style.transform = `translate3d(${px}px,${py}px,0) translate(-50%,-50%) rotate(${tilt}deg) scale(${scale},${scale * (1 - 0.68 * Math.sin(spinning * Math.PI * 2) ** 2)})`;
    if (spinning > 0 && spinning < 1) {
      glint(c, px - u * 50, py - 12, u * 14 * Math.sin(spinning * Math.PI));
      at(c, px, py, tilt, u);
      path(c, "M-66 -6 Q-84 14 38 15 Q-77 22 -66 -6 M65 7 Q81 -12 7 -14 Q88 -16 65 7", white, 1);
      c.restore();
    }
  }
  if (t >= 1430 && t < 1650) {
    const k = beat(t, 1430, 1650);
    const py = y - half + sy * 20;
    pop(c, x, py, k, u * 0.66);
    for (let i = 0; i < 6; i++)
      dust(
        c,
        x + Math.cos(i * 1.05) * u * (26 + k * 57),
        py + Math.sin(i * 1.05) * u * (23 + k * 37),
        u * (1 - k) * 25,
      );
    if (t > 1490) glint(c, x + sy * 16, py, Math.sin(beat(t, 1490, 1650) * Math.PI) * u * 16);
  }
  if (squash(t)) oval(c, x, floor + 1, u * 51 * squash(t), 2, "#46154552");
}

export function paintCut(bg: Pen, c: Pen, s: Scene, stage: Stage) {
  const { ms: t, w, h } = s;
  const hat = emblem(s, stage);
  stage.badge.style.transform = `translateY(${beat(t, 244, 378) * 24}px) scale(${1 - beat(t, 244, 378)}) skewX(-10deg)`;
  stage.hud.style.opacity = String(1 - beat(t, 2806, 2980));
  for (const pen of [bg, c]) {
    pen.save();
    pen.clearRect(0, 0, w, h);
    pen.lineJoin = pen.lineCap = "round";
    wipe(pen, s, pen === bg);
  }
  sky(bg, s);
  runway(c, s);
  shout(c, s, stage.font);
  perform(c, s, stage, hat);
  c.restore();
  bg.restore();
}
