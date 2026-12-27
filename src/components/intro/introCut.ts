import { track, smooth } from "./spacing";
import { drawActor, exposure } from "./acting";
import { at, glint, gold, ink, oval, path, white, type Pen, type Point } from "./cel";
import { dust, frontier, pop, roadDust, snapInk, speed, stormFront } from "./introEffects";
import type { GlStage } from "@/lib/fx/glStage";
import { burst, seedInk } from "@/lib/fx/ink";
import { beat, ground, runway, squash, type Scene } from "./rubberRunwayHelper";
import { easeInOutCubic, easeOutCubic, lerp } from "./toonHelpers";

export const DURATION = 3360;

/** Seconds of story per second of clock. Contacts and anticipations are held; the rest breathes. */
export function pace(t: number) {
  const hold = (at: number, span: number, depth: number) => depth * Math.exp(-(((t - at) / span) ** 2));
  return 0.95 - Math.max(hold(250, 24, 0.62), hold(1052, 34, 0.68), hold(1300, 60, 0.3), hold(1446, 30, 0.55), hold(2752, 42, 0.62));
}

export const SNATCH = 1059;
export const WIPE = 2566;
interface Stage {
  sheets: import("./luffySpriteAtlas").LoadedLuffySheets;
  logo: HTMLElement;
  wheel: HTMLElement;
  hat: HTMLElement;
  badge: HTMLElement;
  hud: HTMLElement;
  camera: HTMLElement;
  sky: GlStage | null;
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

const SHOUTS = [
  [244, 820, "BOING!!", -10],
  [SNATCH, 1410, "YOINK!!", -7],
  [1646, 2600, "SHI SHI SHI!!", -6],
] as const;

function shout(c: Pen, s: Scene, font: string) {
  const { w, h, ms: t } = s;
  const line = SHOUTS.find(([from, to]) => t > from && t < to);
  if (!line) return;
  const [from, to, label, angle] = line;
  const phone = w / h < 1.12;
  const long = label.length > 9;
  const size = Math.min(long ? w * (phone ? 0.105 : 0.054) : w * (phone ? 0.16 : 0.085), h * 0.13, 112);
  c.font = `${size}px ${font || "sans-serif"}`;
  const letters = [...label];
  const widths = letters.map((letter) => c.measureText(letter).width * 0.985);
  const total = widths.reduce((sum, width) => sum + width, 0);
  const x = phone ? w * 0.48 : Math.max(total / 2 + w * 0.035, w * (long ? 0.2 : 0.21));
  const y = phone ? Math.max(94, h * 0.15) : h * 0.17;
  const pin = (v: number, mid: number, shift: number) => mid + (v - mid - shift) / lens.zoom;
  at(c, pin(x, w / 2, lens.x), pin(y, h / 2, lens.y), angle, 1 / lens.zoom);
  c.transform(1, 0, -0.14, 1, 0, 0);
  c.textAlign = "center";
  c.textBaseline = "middle";
  let cursor = -total / 2;
  const marks = letters.map((letter, i) => {
    const cx = cursor + widths[i] / 2;
    cursor += widths[i];
    const k = beat(t, from + i * 13, from + i * 13 + 190);
    const pop = k <= 0 ? 0 : 1 - Math.exp(-5.4 * k) * Math.cos(9 * k) * (1 - k * 0.2);
    const gone = beat(t, to - 130 + i * 6, to - 30 + i * 6) ** 2;
    const bounce = long ? Math.sin(t * 0.021 - i * 0.62) * size * 0.075 : Math.sin(Math.floor(t / 42) * 9 + i) * size * 0.012;
    return { letter, cx, scale: pop * (1 - gone), dy: bounce - (1 - Math.min(1, pop)) * size * 0.5, tilt: Math.sin(i * 2.7) * 5 };
  });
  // Whole word per pass, so no letter's outline cuts into its neighbour.
  for (const [dx, dy, color, weight] of [
    [0.05, 0.12, ink, 0.24],
    [0.05, 0.1, "#ed194d", 0.13],
    [0, 0, ink, 0.13],
    [0, 0, gold, 0],
  ] as const) {
    c.fillStyle = c.strokeStyle = color;
    c.lineWidth = size * weight;
    for (const mark of marks) {
      if (mark.scale < 0.02) continue;
      at(c, mark.cx + size * dx, mark.dy + size * dy, mark.tilt, mark.scale);
      if (weight) c.strokeText(mark.letter, 0, 0);
      c.fillText(mark.letter, 0, 0);
      c.restore();
    }
  }
  c.restore();
}

/** The camera's current move, so lettering can stay pinned to the lens. */
const lens = { x: 0, y: 0, zoom: 1 };

/** Pushes, whips and knocks. Always at least full-frame, so an edge never shows. */
function shoot(s: Scene, camera: HTMLElement) {
  const { ms: t, w, h, start, floor, unit } = s;
  const zoom = track(t, [
    [0, 1], [150, 1.03], [244, 1.1], [420, 1.05], [560, 1], [905, 1.01], [1059, 1.14], [1230, 1.03],
    [1430, 1.02], [1475, 1.16], [1640, 1.05], [1800, 1.03], [2500, 1.17], [2752, 1.3], [2850, 1.05], [3060, 1.1], [3360, 1],
  ]);
  const jolt = (at: number, size: number) => (t < at ? 0 : size * Math.exp(-(t - at) / 70));
  const rumble = 0.85 * beat(t, 1760, 2700) * (1 - beat(t, 2800, 2900));
  const shake = Math.min(w, h) * 0.0022 * (jolt(244, 9) + jolt(SNATCH, 5) + jolt(1430, 9) + jolt(2790, 17) + rumble);
  const n = Math.floor(t / 24);
  const slack = (zoom - 1) * 0.5;
  // On portrait screens the stretched arm spans most of the frame. Keep
  // the camera centered so the trailing foot has room on the right.
  const pan = lerp(0.08, -0.35, smooth(w / h, 0.6, 1.2));
  const focusX = lerp(pan * smooth(t, 700, 1040), start / w - 0.5, smooth(t, 1060, 1230));
  const focusY = lerp(0.1 - 0.2 * smooth(t, 420, 560), (floor - unit * 90) / h - 0.5, smooth(t, 1310, 1430));
  const x = Math.max(-slack, Math.min(slack, -focusX * (zoom - 1))) * w;
  const y = Math.max(-slack, Math.min(slack, -focusY * (zoom - 1))) * h;
  const safe = zoom + (shake * 2.4) / Math.min(w, h);
  lens.x = x;
  lens.y = y;
  lens.zoom = zoom;
  camera.style.transform = `translate3d(${(x + Math.sin(n * 12.9) * shake).toFixed(1)}px,${(y + Math.cos(n * 7.3) * shake).toFixed(1)}px,0) scale(${safe.toFixed(4)})`;
}

/** One or two held drawings on the hardest contacts. */
function impactCel(c: Pen, s: Scene) {
  const { ms: t, w, h } = s;
  const small = Math.min(w, h);
  if (t >= 1040 && t < 1100) {
    seedInk(Math.floor(t / 30));
    burst(c, w, h, 46, small * 0.62, white, 0.55);
    burst(c, w, h, 12, small * 0.68, ink, 0.4);
  }
  if (t >= 2752 && t < 2800) {
    c.fillStyle = t < 2778 ? "#120a26" : white;
    c.globalAlpha = 1;
    seedInk(9 + Math.floor(t / 26));
    burst(c, w, h, 60, small * 0.42, c.fillStyle, 1.1);
    burst(c, w, h, 9, small * 0.46, t < 2778 ? gold : "#ef225c", 0.8);
  }
}

function smokeDouble(c: Pen, s: Scene) {
  const k = beat(s.ms, 2806, 3200);
  if (!k || k === 1) return;
  const r = 1 - k * k;
  at(c, s.start, s.floor - k * 70, 0, s.unit * r);
  // Hair, goggles, elbow, heel, then the silhouette unravels.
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
  // The fist in the longest reach drawing is 145 scene units left of his spine.
  const grabX = hat[0] + 145 * size;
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
    const target = hat[1] + 21 * size;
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
  // Echoes of the last few positions carry the fastest moves between drawings.
  const drag = 46 * u * smooth(t, 2806, 2940) * (1 - smooth(t, 3130, 3205));
  const plunge = 34 * u * beat(t, 0, 60) * (1 - smooth(t, 130, 232));
  if (drag || plunge)
    for (let i = 3; i > 0; i--) {
      c.globalAlpha = 0.3 - i * 0.07;
      at(c, x - drag * i, y - plunge * i, angle, sx * (1 + (drag ? i * 0.05 : 0)), sy);
      c.translate(0, cel.height / 2);
      drawActor(c, t, cel, stage.sheets);
      c.restore();
    }
  c.globalAlpha = 1;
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
      lerp(hat[1], y - sy * lerp(108, 46, drop), arc) - Math.sin(arc * Math.PI) * Math.min(h * 0.1, 56 * u);
    const pinch = smooth(t, 1380, 1430);
    const scale = lerp(Math.min(0.94, w / 740, h / 480), size * lerp(0.49, 0.25, pinch), arc);
    // It leaves at the angle it was worn
    const tilt = 10 * (1 - arc) - 360 * arc + Math.sin(spinning * Math.PI * 4) * 13;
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
    const py = y - half + sy * 41;
    pop(c, x, py, k, u * 0.66);
    for (let i = 0; i < 6; i++)
      dust(
        c,
        x + Math.cos(i * 1.05) * u * (26 + k * 57),
        py + Math.sin(i * 1.05) * u * (23 + k * 37),
        u * (1 - k) * 25,
      );
    // The brim pinches shut on contact and the glints chase across the two lenses.
    for (const dir of [-1, 1]) {
      const flash = beat(t - dir * 21, 1490, 1620);
      glint(c, x + sx * (dir * 10 + 3), py - sy * 3, Math.sin(flash * Math.PI) ** 3 * u * 11, 12);
    }
  }
  if (squash(t)) oval(c, x, floor + 1, u * 51 * squash(t), 2, "#46154552");
}

export function paintCut(c: Pen, s: Scene, stage: Stage, dt: number) {
  const { ms: t, w, h } = s;
  shoot(s, stage.camera);
  const hat = emblem(s, stage);
  const drop = beat(t, 244, 378);
  stage.badge.style.transform = `translateY(${drop * 24}px) scale(${1 - drop}) skewX(-10deg)`;
  stage.hud.style.opacity = String(1 - beat(t, 2806, 2980));
  const cut = frontier(s);
  if (stage.sky) {
    stage.sky.pace(dt);
    paintSky(stage.sky, s, t, cut);
  }
  c.clearRect(0, 0, w, h);
  c.save();
  c.lineJoin = c.lineCap = "round";
  if (cut > 0) {
    c.beginPath();
    c.rect(cut, -h, w * 2, h * 3);
    c.clip();
  }
  if (!stage.sky) {
    c.fillStyle = s.dark ? "#292261" : "#6cd9ff";
    c.fillRect(0, 0, w, h);
  }
  runway(c, s);
  shout(c, s, stage.font);
  perform(c, s, stage, hat);
  impactCel(c, s);
  c.restore();
  c.save();
  c.lineJoin = c.lineCap = "round";
  stormFront(c, s);
  c.restore();
}

/** `t` runs below zero while the page is still loading. */
export function paintSky(sky: GlStage, s: Pick<Scene, "w" | "h" | "barY" | "dark">, t: number, cut = -999) {
  const wind = beat(t, 1646, 2806) ** 2 * 1.1 + beat(t, 2806, 3240) * 2.6;
  sky.draw({
    uTime: 20 + t / 1000,
    uScroll: wind,
    uReveal: beat(t, 244, 560) ** 0.8,
    uHit: [s.w / 2 / s.h, 1 - s.barY / s.h],
    uSun: Math.exp(-Math.max(0, t - 400) / 260) * (t > 244 ? 1 : 0),
    uNight: s.dark ? 1 : 0,
    uCut: cut / s.h,
  });
}
