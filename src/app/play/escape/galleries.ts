import { arrow, makeOffscreenCanvas, pool, ramp, sprite, type PrisonArt } from "./prisonArt";
import { vessel, shrines, dock } from "./world";
import type { Bounce } from "./terrain";
import { cel, dot, joint, paper, type Pen } from "./cel";
import type { Escape } from "./engine";
import { guide } from "./guidance";

// Cached multi-stop radial glow (replaces per-frame createRadialGradient).
function glow(c: Pen, x: number, y: number, size: number, color: string) {
  const spriteGlow = ramp("radial", [
    [0, color + "92"],
    [0.44, color + "38"],
    [1, color + "00"],
  ]);
  if (spriteGlow) c.drawImage(spriteGlow, x - size, y - size, size * 2, size * 2);
}

function lamp(c: Pen, x: number, y: number, t: number, dir: number, assets: PrisonArt) {
  const art = assets.hardware;
  joint(c, x, y);
  glow(c, 0, -114, 128 + Math.cos(t * 3 + x) * 5, "#ff9d32");
  if (art?.naturalWidth) c.drawImage(art, 987, 15, 118, 383, -28, -158, 56, 162);
  else dot(c, 0, -114, 10, paper);
  if (dir) {
    c.translate(0, -55);
    arrow(c, assets, dir);
    pool(c, 0, -9, 46, 18, "#ffbc5d45");
  }
  c.restore();
}

function wheel(c: Pen, x: number, y: number, r: number, t: number, art?: HTMLImageElement) {
  joint(c, x, y, t * 0.065);
  c.scale(r / 110, r / 110);
  for (let i = 0; i < 18; i++) {
    c.rotate(Math.PI / 9);
    cel(c, "#322b30", "M-10 -99L-7 -122H7L10 -99Z", 3);
    if (i % 3 === 0) cel(c, "#312f39", "M-6 -11L-12 -98H12L6 -11Z", 4);
  }
  c.beginPath();
  c.arc(0, 0, 105, 0, Math.PI * 2);
  c.clip();
  if (art?.naturalWidth) c.drawImage(art, 70, 457, 285, 285, -106, -106, 212, 212);
  c.restore();
}

// Feather the painted landmarks into the gallery once per loaded image.
const backdrops = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
function alcove(c: Pen, image: HTMLImageElement) {
  if (!image.naturalWidth) return;
  let layer = backdrops.get(image);
  if (!layer) {
    layer = document.createElement("canvas");
    layer.width = 768;
    layer.height = 480;
    const brush = layer.getContext("2d");
    if (!brush) return;
    brush.drawImage(image, 0, 0, 768, 480);
    brush.globalCompositeOperation = "destination-in";
    pool(brush, 384, 222, 384, 246, "#ffffffff");
    backdrops.set(image, layer);
  }
  c.drawImage(layer, -570, -334, 1140, 715);
}

function landmark(c: Pen, id: number, t: number, assets: PrisonArt) {
  switch (id) {
    case 0:
      for (const x of [-150, 150]) sprite(c, assets, "column", x - 70, -300, 140, 537);
      sprite(c, assets, "sluice", -222, -332, 444, 71);
      wheel(c, 0, -14, 152, t, assets.hardware);
      wheel(c, 198, 56, 74, -t * 2, assets.hardware);
      break;
    case 1:
      for (const [x, h] of [
        [-195, 238],
        [172, 244],
        [-51, 342],
      ]) {
        joint(c, x, 286);
        if (x < 0) c.scale(-1, 1);
        pool(c, 0, -h * 0.48, h * 0.75, h * 0.74, "#5fb2db45");
        sprite(c, assets, "salt", -h * 0.52, -h, h * 1.04, h);
        c.restore();
      }
      break;
    case 3:
      for (const side of [-1, 1]) {
        sprite(c, assets, "column", side * 233 - 72, -155, 144, 570);
        for (let y = -276; y > -573; y -= 69) sprite(c, assets, "chain", side * 104 - 16, y, 32, 72);
      }
      pool(c, 0, 38, 272, 190, "#f574234d");
      sprite(c, assets, "cauldron", -129, -208, 258, 340);
      for (let i = 0; i < 6; i++) {
        const phase = (i * 0.36 + t * 0.24) % 1;
        pool(c, Math.sin(i * 9 + phase * 3) * 62, -81 - phase * 103, 47, 42, "#f6d6b617");
      }
      break;
    default:
      alcove(c, assets.ensureChamber(id));
      if (id === 2) glow(c, 0, 0, 221 + 9 * Math.sin(t * 3), "#ff7128");
  }
}

const vaults: [number, number, number, number, number][] = [
  [1510, 3890, 480, 423, 3],
  [2820, 3960, 380, 525, 3],
  [4010, 3980, 360, 560, 3],
  [1510, 2910, 404, 632, 5],
  [3740, 3020, 375, 596, 4],
  [1510, 2060, 480, 740, 4],
  [3740, 1870, 451, 720, 3],
];
const landmarks = [
  [2170, 3620],
  [2140, 2630],
  [4630, 3750],
  [4410, 2660],
  [2110, 1730],
  [4460, 1610],
];
const lamps = [
  [3030, 3960],
  [2700, 3860],
  [2120, 3860],
  [1550, 3670],
  [1660, 2740],
  [2650, 2780],
  [3940, 3480],
  [4260, 3820],
  [5030, 3770],
  [4050, 2830],
  [4900, 2800],
  [1690, 1810],
  [2280, 1880],
  [3020, 1950],
  [3810, 1880],
  [4830, 1670],
];

export function drawGalleries(
  c: Pen,
  g: Escape,
  t: number,
  x: number,
  y: number,
  w: number,
  h: number,
  assets: PrisonArt,
) {
  const art = assets.hardware;
  const near = (a: number, b: number, pad: number) => a > x - pad && a < x + w + pad && b > y - pad && b < y + h + pad;
  // Let the painted dock show through between districts. Fade the
  // foreground arches back in as the player leaves the ship.
  const distance = Math.abs(g.player.x - dock.x);
  const opacity = Math.max(0, Math.min(1, (distance - 330) / 320));
  if (!opacity) return;
  c.save();
  const baseAlpha = 0.45 * opacity * (1 - g.shutterProgress);
  if (art?.naturalWidth) {
    c.globalAlpha = baseAlpha * 0.68;
    for (const [start, base, span, rise, n] of vaults) {
      for (let i = 0; i < n; i++) {
        const center = start + (i + 0.5) * span;
        if (!near(center, base, rise + 100)) continue;
        c.drawImage(art, 450, 428, 355, 389, center - span * 0.535, base - rise, span * 1.07, rise);
      }
    }
  }
  c.globalAlpha = baseAlpha;
  for (const [i, [cx, cy]] of landmarks.entries()) {
    if (!near(cx, cy, 530)) continue;
    joint(c, cx, cy);
    landmark(c, i, t, assets);
    c.restore();
  }
  // The high walkways have visible piers behind the lower passage.
  for (const [cx, cy, height] of [
    [1910, 2620, 280],
    [2420, 2620, 280],
    [4550, 2680, 370],
    [4810, 2680, 270],
    [1560, 1580, 230],
    [1820, 1580, 370],
    [2190, 1660, 410],
    [2390, 1660, 220],
    [4160, 1510, 220],
    [4380, 1510, 220],
  ]) {
    if (!near(cx, cy, 420)) continue;
    sprite(c, assets, "column", cx - 26, cy, 84, height);
  }
  c.restore();
}

export function drawLamps(
  c: Pen,
  g: Escape,
  t: number,
  x: number,
  y: number,
  w: number,
  h: number,
  assets: PrisonArt,
  cachedQuest?: ReturnType<typeof guide>,
) {
  if (g.arenaState === "locked") return;
  const quest = cachedQuest ?? guide(g);
  const horizontalGuide = quest.arrow === "←" || quest.arrow === "→";
  for (const [lx, ly] of lamps) {
    if (lx < x - 120 || lx > x + w + 120 || ly < y - 40 || ly > y + h + 240) continue;
    lamp(
      c,
      lx,
      ly,
      t,
      horizontalGuide && Math.abs(ly - g.player.y) < 450 && Math.abs(lx - g.player.x) < 760
        ? Math.sign(quest.path[0].x - lx)
        : 0,
      assets,
    );
  }
}

const bilgeStops = [
  [0, "#123c51f5"],
  [0.42, "#071b30"],
  [1, "#030a18"],
] as const;

// Floodwater catches the light below the quay. Batched into 3 fillStyle passes
// instead of 450 per-rect style switches.
export function drawBilge(c: Pen, x: number, w: number, t: number, maxY = Infinity) {
  const line = 4040;
  const grad = ramp("y", bilgeStops);
  if (grad) c.drawImage(grad, x, line, w, 165);
  c.fillStyle = "#030a18";
  c.fillRect(x, line + 165, w, 1635);
  const startI = Math.floor(x / 36) - 1;
  const endI = Math.ceil((x + w) / 36) + 2;
  const maxR = Math.min(10, Math.ceil(Math.sqrt(Math.max(0, (maxY - line + 16) / 1.35))));

  c.fillStyle = "#79cadb94";
  for (let i = startI; i < endI; i++) {
    const sx = 36 * i + 9 * Math.sin(i * 7 + t * 1.8);
    const sy = line + Math.sin(i * 0.68 + t * 1.8) * 2;
    c.fillRect(sx, sy, 45, 3);
  }
  c.fillStyle = "#72bac032";
  for (let r = 1; r < maxR; r += 3) {
    const rOff = r * r * 1.35;
    for (let i = startI; i < endI; i++) {
      const sx = 36 * i + 9 * Math.sin(i * 7 + r + t * 1.8);
      const sy = line + Math.sin(i * 0.68 + t * 1.8) * 2 + rOff;
      c.fillRect(sx, sy, 10 + 8 * Math.sin(i * 13 + r), 1.8);
    }
  }
  c.fillStyle = "#0e263f";
  for (let r = 2; r < maxR; r++) {
    if (r % 3 === 1) continue;
    const rOff = r * r * 1.35;
    for (let i = startI; i < endI; i++) {
      const sx = 36 * i + 9 * Math.sin(i * 7 + r + t * 1.8);
      const sy = line + Math.sin(i * 0.68 + t * 1.8) * 2 + rOff;
      c.fillRect(sx, sy, 10 + 8 * Math.sin(i * 13 + r), 1.8);
    }
  }
}

// A tide gauge and two rails tie the three mouths of a shaft together.
// Oxidised brass marks a drain. Pale steam marks an operating pump.
function shaft(c: Pen, x: number, top: number, bottom: number, on: boolean, assets: PrisonArt, camY: number, viewH: number) {
  joint(c, x, top);
  const h = bottom - top;
  const spans = Math.ceil(h / 164);
  const spanH = h / spans;
  const visTop = Math.max(0, camY - top - 60);
  const visBot = Math.min(h, camY + viewH - top + 60);
  c.fillStyle = on ? "#27496c59" : "#13284985";
  c.fillRect(-101, visTop, 202, Math.max(0, visBot - visTop));
  const firstSpan = Math.max(0, Math.floor(visTop / spanH));
  const lastSpan = Math.min(spans - 1, Math.ceil(visBot / spanH));
  for (const side of [-1, 1]) {
    joint(c, side * 101, 0, Math.PI / 2);
    c.scale(1, side);
    c.globalAlpha *= on ? 0.91 : 0.66;
    for (let i = firstSpan; i <= lastSpan; i++) sprite(c, assets, "sluice", i * spanH - 3, -27, spanH + 6, 54);
    c.restore();
  }
  if (on && bottom >= camY - 260 && bottom <= camY + viewH + 260) pool(c, 0, h, 170, 248, "#65ddff55");
  c.restore();
}

const cargo = [
  [3135, 3960],
  [2340, 3860],
  [3900, 2940],
  [4620, 2580],
  [3900, 1880],
  [3140, 1950],
];
const compass = [3030, 2940];

// Pre-bake the static compass glass & bevel overlay once (zero per-frame clip/gradients/shadowBlur).
let compassLens: HTMLCanvasElement | null = null;
function getCompassLens(): HTMLCanvasElement | null {
  if (compassLens) return compassLens;
  const el = makeOffscreenCanvas(96, 96);
  const g = el?.getContext("2d");
  if (!el || !g) return null;
  g.translate(48, 48);
  g.beginPath();
  g.arc(0, 0, 44, 0, 2 * Math.PI);
  g.clip();
  const glass = g.createLinearGradient(-33, -34, 27, 28);
  for (const [offset, alpha] of [
    [0, "40"],
    [0.2, "0c"],
    [0.27, "65"],
    [0.32, "10"],
    [0.39, "2a"],
    [0.42, "00"],
    [1, "12"],
  ] as const) {
    glass.addColorStop(offset, "#d5f6ff" + alpha);
  }
  g.fillStyle = glass;
  g.fillRect(-45, -45, 90, 90);
  const bevel = g.createRadialGradient(0, 1, 32, 0, 0, 45);
  bevel.addColorStop(0, "#11203500");
  bevel.addColorStop(1, "#100d1abe");
  g.fillStyle = bevel;
  g.fillRect(-45, -45, 90, 90);
  compassLens = el;
  return el;
}

export function deckLights(g: Escape) {
  const lights: Bounce[] = [];
  if (g.campaign && g.arenaState !== "locked") {
    for (const [x, y] of lamps) lights.push({ x, y: y - 83, radius: 175 });
    const ship = vessel(g.campaign.cleared.size);
    for (const offset of [-49, 61]) lights.push({ x: ship.x + offset, y: ship.y - 123, radius: 224 });
  }
  for (const relic of g.campaign ? shrines : [g.blueprint.relic]) {
    if (g.relicLedger[relic.floor] === "available") lights.push({ x: relic.x, y: relic.y, radius: 119 });
  }
  return lights;
}

export function propShadows(c: Pen, g: Escape, camX = -Infinity, camY = -Infinity, viewW = Infinity, viewH = Infinity) {
  const inX = (x: number, r: number) => x + r >= camX && x - r <= camX + viewW;
  const inY = (y: number, r: number) => y + r >= camY && y - r <= camY + viewH;
  for (const [x, y] of cargo) {
    if (inX(x, 96) && inY(y, 18)) pool(c, x, y, 93, 11, "#040815ef");
  }
  if (g.arenaState !== "locked") {
    for (const [x, y] of lamps) {
      if (inX(x, 38) && inY(y, 14)) pool(c, x, y, 33, 8, "#030818ff");
    }
  }
  if (inX(compass[0], 66) && inY(compass[1], 14)) pool(c, compass[0], compass[1], 62, 9, "#020812ff");
}

export function drawShafts(c: Pen, g: Escape, x: number, y: number, w: number, h: number, assets: PrisonArt) {
  for (const [cx, top, bottom] of [
    [1400, 1810, 2740],
    [1400, 2740, 3800],
    [3570, 1950, 2940],
    [3570, 2940, 3960],
    [5195, 1560, 2930],
    [5195, 2930, 3630],
    [2800, 460, 1950],
  ]) {
    if (cx < x - 132 || cx > x + w + 132 || top > y + h || bottom < y) continue;
    const powered = g.updrafts.some((u) => cx > u.x && cx < u.x + u.w && u.y < bottom && u.y + u.h >= bottom);
    shaft(c, cx, top, bottom, powered, assets, y, h);
  }
}

export function drawFittings(
  c: Pen,
  g: Escape,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  assets: PrisonArt,
) {
  const near = (cx: number, cy: number) => cx > x - 140 && cx < x + w + 140 && cy > y - 20 && cy < y + h + 200;
  const art = assets.hardware;
  for (const [cx, cy] of cargo) {
    if (near(cx, cy) && art?.naturalWidth) {
      c.drawImage(art, 458, 114, 358, 262, cx - 73, cy - 90, 146, 95);
    }
  }
  for (const [cx, cy] of [
    [1590, 1810],
    [1750, 1810],
    [1910, 1950],
    [2140, 2070],
    [2170, 2070],
    [2360, 1880],
    [2590, 1950],
    [2730, 1950],
    [3440, 1950],
  ]) {
    if (!near(cx, cy)) continue;
    const size = 59 + ((cx * 23) % 54);
    joint(c, cx, cy, 0.028 * Math.sin(cx + t * 1.4));
    c.scale(cx % 3 === 0 ? -1 : 1, 1);
    sprite(c, assets, "weeds", -size * 0.55, -size * 0.59, size * 1.1, size * 0.67);
    c.restore();
  }
  // Each pair of released moorings advances the Log Pose one division.
  const [cx, cy] = compass;
  if (near(cx, cy) && sprite(c, assets, "compass", cx - 66, cy - 164, 132, 166)) {
    joint(c, cx, cy - 92);
    pool(c, 48, 16, 87, 95, "#ffae4838");
    joint(c, 0, 0, -1.35 + Math.min(3, Math.floor(g.campaign!.cleared.size / 2)) * 0.9 + 0.025 * Math.sin(t * 5));
    // Crisp offset shadow polygon replaces expensive Canvas2D shadowBlur.
    c.save();
    c.translate(0, 3);
    cel(c, "#0e112770", "M-5 0L0 -39L5 0L0 26Z", 0);
    c.restore();
    cel(c, "#812416", "M-5 0L0 -39L5 0L0 26Z", 0);
    cel(c, "#ff9561", "M-5 0L0 -39V0Z", 0);
    cel(c, "#33425a", "M-5 0H5L0 26Z", 0);
    cel(c, "#a8c0c5", "M-5 0H0V26Z", 0);
    dot(c, 0, 0, 5, "#4a2818");
    dot(c, 0, 0, 3, "#e8b369");
    dot(c, -1, -1, 1.5, paper);
    c.restore();
    const lens = getCompassLens();
    if (lens) c.drawImage(lens, -48, -48);
    c.restore();
  }
}

// A strip of daylight through the sea wall is visible from the top of
// the chimney. The silhouettes recede behind the final arena on entry.
export function drawGulls(c: Pen, t: number, blend: number) {
  joint(c, 2190, 0);
  c.globalAlpha = 1 - blend;
  for (let i = 0; i < 6; i++) {
    joint(c, 610 + i * 35, 120 + Math.sin(i * 3.6) * 32);
    c.scale(0.65 + i * 0.08, 0.8 + Math.sin(i + t * 3) * 0.24);
    cel(c, "#1a233a", "M-13 -5Q-5 -7 0 0Q4 -7 16 -4Q3 -3 0 6Q-6 -4 -13 -5Z", 0);
    c.restore();
  }
  c.restore();
}
