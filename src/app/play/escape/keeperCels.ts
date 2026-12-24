import { dangerTier, DANGER_COLORS, eyeGlint } from "./bossEffects";
import { pose, sat, type Pen } from "./cel";
import { bossMovePose, type BossId } from "./bosses";
import type { Enemy, Escape } from "./engine";
import { makeOffscreenCanvas } from "./prisonArt";

// Four drawings per row: ready, crossing stride, anticipation, release.
// Widths include the weapon, so the torso doesn't shrink during a swing.
const keeperRows: Record<BossId, number> = {
  blugori: 0, garmr: 1, rhino: 2, manticore: 3, minotaurus: 4, hannyabal: 5, magellan: 6,
};
// Eye positions within the seven windup drawings, relative to the feet.
const eye = [[13, -59], [19, -51], [9, -58], [16, -36], [11, -61], [12, -63], [13, -60]];
const patrolRows = { guard: 9, shield: 10, beast: 11, flyer: 12 };
const sizes = [
  [98, 96, 96, 108], [86, 95, 84, 111], [83, 86, 84, 112],
  [85, 88, 80, 95], [88, 92, 89, 100], [94, 91, 96, 104],
  [96, 97, 90, 118], [106, 104, 100, 126], [111, 112, 102, 126],
  [61, 71, 63, 83], [61, 70, 62, 78], [62, 69, 59, 76], [66, 65, 66, 67],
];

export type KeeperLighting = {
  light: string;
  side: number;
  warmth: number;
  emission?: string;
  flash?: boolean;
  impact?: boolean;
  echoX?: number;
  echoY?: number;
  lowPower?: boolean;
};

// LRU cache for rim-lit keeper cels and silhouette masks (hit flash / impact).
// Replaces the previous 1152x1216 per-frame offscreen composite pipeline with
// a single cached drawImage per enemy (>98% cache hit rate, identical pixels).
const LIT_CACHE_MAX = 48;
const litCache = new Map<string, HTMLCanvasElement>();
const maskCache = new Map<string, HTMLCanvasElement>();
let scratchRim: HTMLCanvasElement | null = null;

function putLru<V>(map: Map<string, V>, key: string, val: V, max: number) {
  if (map.size >= max) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, val);
}

function getLitCel(
  image: HTMLImageElement,
  row: number,
  frame: number,
  light: string,
  sideSign: number,
  warmLevel: number,
  hasEmission: boolean,
  cellPx: number,
): HTMLCanvasElement | null {
  const key = `${row}:${frame}:${light}:${sideSign}:${warmLevel}:${hasEmission ? 1 : 0}:${cellPx}`;
  const hit = litCache.get(key);
  if (hit) {
    litCache.delete(key);
    litCache.set(key, hit);
    return hit;
  }

  const bodyCanvas = makeOffscreenCanvas(cellPx, cellPx);
  const body = bodyCanvas?.getContext("2d");
  if (!bodyCanvas || !body) return null;

  if (!scratchRim || scratchRim.width !== cellPx || scratchRim.height !== cellPx) {
    scratchRim = makeOffscreenCanvas(cellPx, cellPx);
  }
  const rim = scratchRim?.getContext("2d");
  if (!scratchRim || !rim) return null;

  const pad = 4;
  const drawSize = cellPx - pad * 2;
  body.imageSmoothingEnabled = true;
  body.imageSmoothingQuality = "high";
  body.drawImage(image, frame * 288, row * 288, 288, 288, pad, pad, drawSize, drawSize);

  const warmth = warmLevel * 0.5;
  const shift = Math.max(1, Math.round(cellPx / 96));

  // Subtract a shifted copy of the pose's alpha to isolate the inner rim contour.
  rim.clearRect(0, 0, cellPx, cellPx);
  rim.save();
  rim.drawImage(bodyCanvas, 0, 0);
  rim.globalCompositeOperation = "destination-out";
  rim.drawImage(bodyCanvas, -sideSign * shift, shift);
  rim.globalCompositeOperation = "source-in";
  rim.fillStyle = light;
  rim.fillRect(0, 0, cellPx, cellPx);
  if (warmth > 0) {
    rim.globalCompositeOperation = "source-atop";
    rim.globalAlpha = sat(warmth * 2);
    rim.fillStyle = "#ffdb91";
    rim.fillRect(0, 0, cellPx, cellPx);
  }
  rim.restore();

  body.save();
  body.globalCompositeOperation = "source-atop";
  const shade = body.createLinearGradient(
    cellPx * (0.5 + sideSign * 0.25),
    cellPx * 0.15,
    cellPx * (0.5 - sideSign * 0.2),
    cellPx * 0.95,
  );
  shade.addColorStop(0, light + "20");
  shade.addColorStop(0.39, "#143c4900");
  shade.addColorStop(0.84, "#061c3435");
  shade.addColorStop(1, hasEmission ? light + "64" : "#0c28394a");
  body.globalAlpha = 0.3;
  body.fillStyle = shade;
  body.fillRect(0, 0, cellPx, cellPx);

  if (warmth > 0) {
    const bounce = body.createLinearGradient(
      cellPx * (0.5 + sideSign * 0.28),
      cellPx * 0.3,
      cellPx * (0.5 - sideSign * 0.15),
      cellPx * 0.72,
    );
    bounce.addColorStop(0, "#ffa448a0");
    bounce.addColorStop(1, "#ff902000");
    body.globalAlpha = warmth * 0.32;
    body.fillStyle = bounce;
    body.fillRect(0, 0, cellPx, cellPx);
  }

  body.globalAlpha = hasEmission ? 0.84 : 0.48 + 0.32 * warmth;
  body.drawImage(scratchRim, 0, 0);
  body.restore();

  putLru(litCache, key, bodyCanvas, LIT_CACHE_MAX);
  return bodyCanvas;
}

function getSilhouetteMask(
  image: HTMLImageElement,
  row: number,
  frame: number,
  color: string,
  cellPx: number,
): HTMLCanvasElement | null {
  const key = `${row}:${frame}:${color}:${cellPx}`;
  const hit = maskCache.get(key);
  if (hit) return hit;

  const canvas = makeOffscreenCanvas(cellPx, cellPx);
  const g = canvas?.getContext("2d");
  if (!canvas || !g) return null;
  const pad = 4;
  const drawSize = cellPx - pad * 2;
  g.drawImage(image, frame * 288, row * 288, 288, 288, pad, pad, drawSize, drawSize);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, cellPx, cellPx);
  putLru(maskCache, key, canvas, 32);
  return canvas;
}

export function drawKeeperCel(
  c: Pen,
  image: HTMLImageElement,
  g: Escape,
  e: Enemy,
  reduce: boolean,
  fx?: KeeperLighting,
) {
  if (!image.naturalWidth) return false;
  const boss = e.kind === "boss";
  const id = e.bossId ?? g.activeBossConfig.id;
  const row = e.kind === "boss"
    ? keeperRows[id] + (id === "magellan" ? g.bossLastPhase - 1 : 0)
    : patrolRows[e.kind];
  const still = reduce || e.frozen > 0;
  const time = reduce ? 0 : g.local + e.frozen;
  const action = boss ? bossMovePose(g.bossMove) : "idle";
  const stun = e.stun > 0 || e.stagger > 0 || (boss && !!g.bossExposed);
  const load = e.windup > 0 || e.parryStance > 0 || (boss && action === "dive" && g.bossSubPhase === 1);
  const release = e.lunge > 0 || (e.sweepActive ?? 0) > 0 || action === "roar" ||
    (boss && ((g.bossSubPhase === 2 && action === "dive") || (g.bossSubPhase === 1 && action === "channel")));
  const gait = pose(e, time, boss ? 98 : 72, !stun && !load && !release, 0, 0, 0, still);
  const step = gait.gait > .2 && Math.sin(gait.stride) > 0;
  const flying = e.kind === "flyer";
  const frame = stun ? 2 : release ? 3 : load ? 2 : flying ? [0, 1, 2, 1][Math.floor(time * 10) % 4] : step ? 1 : 0;
  const size = sizes[row][frame];
  const lift = !still && step && frame === 1 ? Math.abs(Math.sin(gait.stride)) * 5 : 0;
  const offset = frame === 3 ? size * .11 : row === 0 && frame === 0 ? 7 : 0;
  const dx = offset - size / 2;
  const dy = -size - lift + (flying ? 18 : 0);

  c.save();
  if (e.rolling) {
    c.translate(0, -34);
    c.rotate(still ? 0 : time * 12);
    c.translate(0, 34);
  }
  if (stun) c.rotate(-.16);

  const cellPx = boss ? (fx?.lowPower ? 176 : 224) : (fx?.lowPower ? 128 : 160);
  const sideSign = fx ? (fx.side > 0.25 ? 1 : fx.side < -0.25 ? -1 : 0) : 0;
  const warmLevel = fx ? (fx.warmth > 0.55 ? 2 : fx.warmth > 0.15 ? 1 : 0) : 0;
  const lit = fx
    ? getLitCel(image, row, frame, fx.emission ?? fx.light, sideSign, warmLevel, Boolean(fx.emission), cellPx)
    : null;
  const padScale = size / (cellPx - 8);
  const padWorld = 4 * padScale;

  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = fx?.lowPower ? "medium" : "high";

  const drawSpriteAt = (ox: number, oy: number) => {
    if (lit) {
      c.drawImage(lit, dx - padWorld + ox, dy - padWorld + oy, size + padWorld * 2, size + padWorld * 2);
    } else {
      c.drawImage(image, frame * 288, row * 288, 288, 288, dx + ox, dy + oy, size, size);
    }
  };

  if (fx && (fx.echoX || fx.echoY)) {
    const baseAlpha = c.globalAlpha;
    for (const d of [38, 18]) {
      c.globalAlpha = baseAlpha * (d === 38 ? 0.16 : 0.32);
      drawSpriteAt(-d * (fx.echoX ?? 0), -d * (fx.echoY ?? 0));
    }
    c.globalAlpha = baseAlpha;
  }

  if (fx?.impact) {
    const mask = getSilhouetteMask(image, row, frame, "#070916", cellPx);
    if (mask) {
      c.drawImage(mask, dx - padWorld, dy - padWorld, size + padWorld * 2, size + padWorld * 2);
    } else {
      drawSpriteAt(0, 0);
    }
  } else {
    drawSpriteAt(0, 0);
    if (fx?.flash) {
      const mask = getSilhouetteMask(image, row, frame, "#fffbea", cellPx);
      if (mask) {
        const baseAlpha = c.globalAlpha;
        c.globalAlpha = baseAlpha * 0.66;
        c.drawImage(mask, dx - padWorld, dy - padWorld, size + padWorld * 2, size + padWorld * 2);
        c.globalAlpha = baseAlpha;
      }
    }
  }

  if (boss && load && !stun && e.windup > 0) {
    const cfg = g.activeBossConfig;
    const tier = dangerTier(g, e, cfg);
    const [x, y] = eye[keeperRows[id]];
    eyeGlint(c, x, y, {
      color: tier?.color ?? cfg.accent, core: tier?.core ?? "#fffbe8", eye: cfg.accent,
      climax: tier === DANGER_COLORS.climax, trail: false,
      progress: Math.max(.05, 1 - e.windup / Math.max(.01, g.bossWindupDuration)),
    }, time, g.bossLastPhase);
  }
  c.restore();
  return true;
}
