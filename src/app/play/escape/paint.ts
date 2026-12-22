import {
  ArenaTrap,
  BOSS_BY_ID,
  BossBlast,
  BossMirage,
  Bolt,
  Checkpoint,
  DashCrystal,
  Enemy,
  Escape,
  Lantern,
  Ledge,
  Pillar,
  RetractSpike,
  Saw,
  Signpost,
  SnareLine,
  Spring,
  Totem,
  Updraft,
  Wall,
  limit,
  retractSpikeState,
} from "./engine";
import { CamState, createCamState, updateCamera } from "./camera";
import { drawAntiPogoTell, drawGroundCracks, drawHakiArcs, drawUpwardStrike, drawBossParry, drawBossTell, drawCleave, drawEruption, drawSlam, drawWave } from "./bossEffects";
import { drawDeck, drawPier, drawRubble, drawSupports } from "./terrain";
import { phaseColor, drawRail, drawTribunal } from "./tribunal";
import { drawBrokenSeal, drawBump, drawChargeSlash, drawGuard, drawKoBurst, drawPerfectParry, drawRiposte, drawSweetspot } from "./combatInk";
import { drawSpells, drawIce, drawCharge, drawRush, drawMelee, drawHit, drawDust } from "./combatInk";
import {
  getBoltHitRadius,
  getEnemyChargeHitbox,
  getPlayerParryBox,
  getShieldGuardbox,
  type AABB,
  type Capsule,
} from "./hitboxes";
import { drawGalleries, drawDetails, drawHorizon, drawBilge, drawLamps } from "./galleries";
import { drawDock, drawUndertow } from "./dryDock";
import { cells, inDock, shrines } from "./world";
import { bells } from "./campaign";
import { drawArenaScenery, drawBell, drawDistrict, drawWick } from "./districtArt";
import { drawRunner, drawJailer, drawRoll } from "./sprites";
import { projectile, rushArt } from "./signatures";
import { collectedRelicCount } from "./relics";
import { cel, joint, sat } from "./cel";

type Pen = CanvasRenderingContext2D;

const INK = "#070916";
const GOLD = "#ffdc66";
const WHITE = "#fffbea";

type FloorTheme = {
  accent: string;
  washTop: string;
  washBot: string;
  rib: string;
  stoneA: string;
  stoneB: string;
  trim: string;
  torchCore: string;
  torchGlow: string;
  mist: string;
  mote: string;
};

const THEMES: FloorTheme[] = [
  // 0: Eternal Hell — deep indigo-slate & cold cyan mist
  {
    accent: "#60f6ff",
    washTop: "rgba(6, 10, 28, 0.72)",
    washBot: "rgba(10, 22, 46, 0.62)",
    rib: "rgba(74, 114, 168, 0.16)",
    stoneA: "#141d36",
    stoneB: "#1c2745",
    trim: "#44547a",
    torchCore: "#7bf6ff",
    torchGlow: "rgba(96, 246, 255, 0.24)",
    mist: "rgba(96, 246, 255, 0.10)",
    mote: "#8ff8ff",
  },
  // 1: Frozen Hell — glacial cyan & frost flecks
  {
    accent: "#9cd7ff",
    washTop: "rgba(8, 22, 46, 0.68)",
    washBot: "rgba(24, 68, 108, 0.56)",
    rib: "rgba(148, 214, 255, 0.18)",
    stoneA: "#162a48",
    stoneB: "#1e385c",
    trim: "#608cb8",
    torchCore: "#b8f4ff",
    torchGlow: "rgba(156, 215, 255, 0.28)",
    mist: "rgba(165, 226, 255, 0.14)",
    mote: "#d9f6ff",
  },
  // 2: Blazing Hell — charred obsidian, magma glow & embers
  {
    accent: "#ff8c4e",
    washTop: "rgba(26, 7, 14, 0.74)",
    washBot: "rgba(108, 24, 16, 0.56)",
    rib: "rgba(255, 114, 64, 0.14)",
    stoneA: "#231522",
    stoneB: "#311c29",
    trim: "#6b3b3d",
    torchCore: "#ffaa44",
    torchGlow: "rgba(255, 112, 48, 0.30)",
    mist: "rgba(255, 92, 44, 0.14)",
    mote: "#ffbe5c",
  },
  // 3: Starvation Hell — parched ochre dust & bronze vaults
  {
    accent: "#ffc353",
    washTop: "rgba(24, 16, 10, 0.74)",
    washBot: "rgba(84, 52, 22, 0.52)",
    rib: "rgba(232, 176, 92, 0.14)",
    stoneA: "#251e1e",
    stoneB: "#332924",
    trim: "#6c5844",
    torchCore: "#ffd166",
    torchGlow: "rgba(255, 195, 83, 0.25)",
    mist: "rgba(230, 174, 88, 0.11)",
    mote: "#ffd780",
  },
  // 4: Beast Hell — dank emerald-charcoal & amber smoke
  {
    accent: "#9bf060",
    washTop: "rgba(9, 20, 20, 0.75)",
    washBot: "rgba(20, 58, 44, 0.58)",
    rib: "rgba(132, 216, 110, 0.14)",
    stoneA: "#162426",
    stoneB: "#1e3230",
    trim: "#496858",
    torchCore: "#ffbe55",
    torchGlow: "rgba(255, 178, 72, 0.26)",
    mist: "rgba(196, 168, 86, 0.11)",
    mote: "#c5ff7a",
  },
  // 5: Crimson Hell — blood-iron gothic vault & crimson ash
  {
    accent: "#ff4e72",
    washTop: "rgba(24, 6, 18, 0.76)",
    washBot: "rgba(96, 14, 42, 0.58)",
    rib: "rgba(255, 76, 116, 0.15)",
    stoneA: "#221324",
    stoneB: "#30192e",
    trim: "#6b334c",
    torchCore: "#ff5c7c",
    torchGlow: "rgba(255, 68, 104, 0.28)",
    mist: "rgba(220, 42, 82, 0.12)",
    mote: "#ff728c",
  },
  // 6: Gates of Justice — imperial obsidian, gold & venom violet
  {
    accent: "#d580ff",
    washTop: "rgba(10, 6, 26, 0.76)",
    washBot: "rgba(52, 16, 74, 0.62)",
    rib: "rgba(218, 168, 255, 0.17)",
    stoneA: "#18142d",
    stoneB: "#241d40",
    trim: "#5e4c80",
    torchCore: "#d37aff",
    torchGlow: "rgba(183, 80, 253, 0.30)",
    mist: "rgba(164, 72, 232, 0.15)",
    mote: "#e5a6ff",
  },
];

type CamTracker = {
  cam: CamState;
  lastLevel: number;
  lastLocal: number;
  background?: HTMLCanvasElement;
  previous?: HTMLCanvasElement;
  fade?: number;
};

const camTrackers = new WeakMap<Escape, CamTracker>();


function makeOffscreenCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const el = document.createElement("canvas");
  el.width = Math.max(1, Math.round(w));
  el.height = Math.max(1, Math.round(h));
  return el;
}

function makeRadialSprite(size: number, innerR: number, color: string): HTMLCanvasElement | null {
  const el = makeOffscreenCanvas(size, size);
  if (!el) return null;
  const g = el.getContext("2d");
  if (!g) return null;
  const half = size * 0.5;
  const grad = g.createRadialGradient(half, half, innerR, half, half, half);
  grad.addColorStop(0, color);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return el;
}

// Bake only palette and shape. Position, extent and animated intensity never enter the cache.
type Stops = readonly (readonly [number, string])[];
const ramps = new Map<string, HTMLCanvasElement>();
function ramp(kind: "x" | "y" | "radial", stops: Stops) {
  const key = kind + stops.join("|");
  const cached = ramps.get(key);
  if (cached) return cached;
  const el = makeOffscreenCanvas(kind === "y" ? 1 : 192, kind === "x" ? 1 : 192);
  const g = el?.getContext("2d");
  if (!g || !el) return;
  const gradient = kind === "radial" ? g.createRadialGradient(96, 96, 0, 96, 96, 96)
    : g.createLinearGradient(0, 0, kind === "x" ? 192 : 0, kind === "y" ? 192 : 0);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  if (kind === "radial") {
    g.beginPath();
    g.arc(96, 96, 96, 0, Math.PI * 2);
    g.clip();
  }
  g.fillStyle = gradient;
  g.fillRect(0, 0, el.width, el.height);
  ramps.set(key, el);
  return el;
}

function wash(c: Pen, x: number, y: number, w: number, h: number, stops: Stops, horizontal = false, alpha = 1) {
  const sprite = ramp(horizontal ? "x" : "y", stops);
  if (!sprite) return;
  const previous = c.globalAlpha;
  c.globalAlpha *= alpha;
  c.drawImage(sprite, x, y, w, h);
  c.globalAlpha = previous;
}

function glowAt(c: Pen, x: number, y: number, r: number, stops: Stops, alpha = 1) {
  const sprite = ramp("radial", stops);
  if (!sprite) return;
  const previous = c.globalAlpha;
  c.globalAlpha *= alpha;
  c.drawImage(sprite, x - r, y - r, r * 2, r * 2);
  c.globalAlpha = previous;
}

const titleScrim: Stops = [[0, "#04061000"], [.28, "#04061094"], [.5, "#040610bd"], [.72, "#04061094"], [1, "#04061000"]];
function titleRule(c: Pen, x: number, y: number, half: number, color: string) {
  wash(c, x - half, y - 1, half * 2, 2,
    [[0, "#ffdc6600"], [.18, color + "d9"], [.5, WHITE], [.82, color + "d9"], [1, "#ffdc6600"]], true);
}

const torchGlowCache = new Map<number, HTMLCanvasElement>();
function getTorchGlowSprite(level: number, theme: FloorTheme): HTMLCanvasElement | null {
  const cached = torchGlowCache.get(level);
  if (cached) return cached;
  const sprite = makeRadialSprite(128, 4, theme.torchGlow);
  if (sprite) torchGlowCache.set(level, sprite);
  return sprite;
}

type GlowSpriteKind = "saw" | "lanternIdle" | "lanternHit" | "relicBeacon";
const glowSpriteCache = new Map<GlowSpriteKind, HTMLCanvasElement>();
function getGlowSprite(kind: GlowSpriteKind): HTMLCanvasElement | null {
  const cached = glowSpriteCache.get(kind);
  if (cached) return cached;
  const sprite =
    kind === "saw"
      ? makeRadialSprite(96, 14, "rgba(255, 43, 89, 0.28)")
      : kind === "lanternHit"
        ? makeRadialSprite(96, 4, "rgba(130, 255, 240, 0.72)")
        : kind === "relicBeacon"
          ? makeRadialSprite(144, 6, "rgba(255, 214, 96, 0.36)")
          : makeRadialSprite(96, 4, "rgba(255, 206, 96, 0.42)");
  if (sprite) glowSpriteCache.set(kind, sprite);
  return sprite;
}
type HaloKind = "normal" | "focus" | "glow";
const haloSpriteCache = new Map<HaloKind, HTMLCanvasElement>();
function getHaloSprite(kind: HaloKind): HTMLCanvasElement | null {
  const cached = haloSpriteCache.get(kind);
  if (cached) return cached;
  const color =
    kind === "focus"
      ? "rgba(104, 255, 233, 0.22)"
      : kind === "glow"
        ? "rgba(255, 224, 128, 0.22)"
        : "rgba(103, 213, 255, 0.27)";
  const sprite = makeRadialSprite(128, 4, color);
  if (sprite) haloSpriteCache.set(kind, sprite);
  return sprite;
}

type BgCacheEntry = {
  w: number;
  h: number;
  level: number;
  hasArt: boolean;
  canvas: HTMLCanvasElement;
};
let bgLayerCache: BgCacheEntry | null = null;

function getBgLayer(
  w: number,
  h: number,
  level: number,
  theme: FloorTheme,
  art: HTMLImageElement | null,
): HTMLCanvasElement | null {
  const hasArt = Boolean(art && art.naturalWidth > 0);
  const bw = Math.ceil(w * 1.24);
  const bh = Math.ceil(h * 1.28);
  if (
    bgLayerCache &&
    bgLayerCache.w === bw &&
    bgLayerCache.h === bh &&
    bgLayerCache.level === level &&
    bgLayerCache.hasArt === hasArt
  ) {
    return bgLayerCache.canvas;
  }
  const el = makeOffscreenCanvas(bw, bh);
  if (!el) return null;
  const g = el.getContext("2d", { alpha: false });
  if (!g) return null;

  g.fillStyle = "#060916";
  g.fillRect(0, 0, bw, bh);
  if (hasArt && art) {
    const k = Math.max(bw / art.width, bh / art.height);
    const dw = art.width * k;
    const dh = art.height * k;
    g.drawImage(art, (bw - dw) * 0.5, (bh - dh) * 0.5, dw, dh);
  }
  const wash = g.createLinearGradient(0, 0, 0, bh);
  wash.addColorStop(0, theme.washTop);
  wash.addColorStop(1, theme.washBot);
  g.fillStyle = wash;
  g.fillRect(0, 0, bw, bh);

  // Raking light through the grates, baked into the parallax layer.
  g.save();
  g.transform(1, 0, -.38, 1, bw * .56, 0);
  for (const [offset, width, strength] of [[-.28, .08, .06], [-.12, .026, .1], [.04, .19, .16], [.18, .05, .11], [.34, .13, .065]]) {
    const x = offset * bw, radius = width * bw;
    const shaft = g.createLinearGradient(x - radius, 0, x + radius, 0);
    shaft.addColorStop(0, "transparent");
    shaft.addColorStop(.55, hexToRgba(theme.accent, strength));
    shaft.addColorStop(1, "transparent");
    g.fillStyle = shaft;
    g.fillRect(x - radius, 0, 2 * radius, bh);
  }
  g.restore();
  bgLayerCache = { w: bw, h: bh, level, hasArt, canvas: el };
  return el;
}

type VigKind = "normal" | "low" | "parry" | `#${string}`;
let vigCacheW = 0;
let vigCacheH = 0;
const vigCache = new Map<VigKind, HTMLCanvasElement>();

function getVignetteCanvas(w: number, h: number, kind: VigKind): HTMLCanvasElement | null {
  const vw = Math.max(2, Math.ceil(w * 0.5));
  const vh = Math.max(2, Math.ceil(h * 0.5));
  if (vigCacheW !== vw || vigCacheH !== vh) {
    vigCache.clear();
    vigCacheW = vw;
    vigCacheH = vh;
  }
  const cached = vigCache.get(kind);
  if (cached) return cached;
  const el = makeOffscreenCanvas(vw, vh);
  if (!el) return null;
  const g = el.getContext("2d");
  if (!g) return null;
  const vig = g.createRadialGradient(
    vw * 0.5,
    vh * 0.48,
    Math.min(vw, vh) * 0.34,
    vw * 0.5,
    vh * 0.5,
    Math.max(vw, vh) * 0.72,
  );
  vig.addColorStop(0, "rgba(0, 0, 0, 0)");
  vig.addColorStop(
    1,
    kind === "low"
      ? "rgba(48, 4, 14, 0.58)"
      : kind === "parry" ? "#ffd454a8" : kind === "normal" ? "#04061085" : kind + "a6",
  );
  g.fillStyle = vig;
  g.fillRect(0, 0, vw, vh);
  vigCache.set(kind, el);
  return el;
}

function getCamTracker(g: Escape): CamTracker {
  let tr = camTrackers.get(g);
  if (!tr) {
    tr = { cam: createCamState(), lastLevel: g.level, lastLocal: g.local };
    camTrackers.set(g, tr);
  }
  return tr;
}

function posMod(v: number, m: number): number {
  return ((v % m) + m) % m;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }
  return `rgba(213, 128, 255, ${alpha})`;
}

function box(c: Pen, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function circle(c: Pen, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
  c.fill();
}

function label(c: Pen, x: number, y: number, text: string, color = WHITE, size = 14) {
  c.save();
  c.fillStyle = color;
  c.strokeStyle = INK;
  c.lineJoin = "round";
  c.lineWidth = 4;
  c.font = `900 ${size}px monospace`;
  c.textAlign = "center";
  c.strokeText(text, x, y);
  c.fillText(text, x, y);
  c.restore();
}

function star4(c: Pen, x: number, y: number, outerR: number, innerR: number, rot: number, color: string) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 4;
    if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
  c.fill();
  c.restore();
}

function drawTrackedText(c: Pen, text: string, cx: number, y: number, tracking: number) {
  const chars = Array.from(text);
  const widths = chars.map((ch) => c.measureText(ch).width);
  const totalW = widths.reduce((sum, w) => sum + w, 0) + Math.max(0, chars.length - 1) * tracking;
  let curX = cx - totalW * 0.5;
  c.textAlign = "left";
  for (let i = 0; i < chars.length; i++) {
    c.strokeText(chars[i], curX, y);
    c.fillText(chars[i], curX, y);
    curX += widths[i] + tracking;
  }
}

// ============================================================================
// LAYER 0 & 1: 2D PARALLAX GOTHIC ARCHITECTURE, CHAINS, CAGES & TORCHES
// ============================================================================
function drawGothicArches(
  c: Pen,
  w: number,
  h: number,
  camX: number,
  camY: number,
  theme: FloorTheme,
  boss: boolean,
) {
  const spacingX = 220;
  const spacingY = 300;
  const offsetX = -posMod(camX * 0.18, spacingX);
  const offsetY = -posMod(camY * 0.16, spacingY);

  c.save();
  c.strokeStyle = theme.rib;
  c.lineWidth = 3;

  // Vertical fluted gothic columns spanning the entire tower (batched)
  c.fillStyle = "rgba(5, 7, 18, 0.42)";
  for (let x = offsetX - spacingX; x < w + spacingX; x += spacingX) {
    c.fillRect(x - 14, 0, 28, h);
  }
  c.fillStyle = "rgba(5, 8, 20, 0.36)";
  for (let tierY = offsetY - spacingY; tierY < h + spacingY; tierY += spacingY) {
    c.fillRect(0, tierY - 8, w, 16);
  }

  // Batch all column edges, frieze rails, lancet arches & inner ribs into ONE stroke pass
  c.beginPath();
  for (let x = offsetX - spacingX; x < w + spacingX; x += spacingX) {
    c.rect(x - 14, 0, 28, h);
  }
  for (let tierY = offsetY - spacingY; tierY < h + spacingY; tierY += spacingY) {
    c.moveTo(0, tierY - 8);
    c.lineTo(w, tierY - 8);
    c.moveTo(0, tierY + 8);
    c.lineTo(w, tierY + 8);

    const archTop = tierY + 24;
    const springY = tierY + 138;

    for (let x = offsetX - spacingX; x < w + spacingX; x += spacingX) {
      c.moveTo(x, springY);
      c.quadraticCurveTo(x + spacingX * 0.12, archTop + 26, x + spacingX * 0.5, archTop);
      c.quadraticCurveTo(x + spacingX * 0.88, archTop + 26, x + spacingX, springY);

      c.moveTo(x + 12, springY + 12);
      c.quadraticCurveTo(x + spacingX * 0.18, archTop + 42, x + spacingX * 0.5, archTop + 18);
      c.quadraticCurveTo(x + spacingX * 0.82, archTop + 42, x + spacingX - 12, springY + 12);
    }
  }
  c.stroke();

  // Batch all keystone diamonds into ONE fill pass
  c.fillStyle = theme.rib;
  c.beginPath();
  for (let tierY = offsetY - spacingY; tierY < h + spacingY; tierY += spacingY) {
    const archTop = tierY + 24;
    for (let x = offsetX - spacingX; x < w + spacingX; x += spacingX) {
      c.moveTo(x + spacingX * 0.5, archTop - 7);
      c.lineTo(x + spacingX * 0.5 + 7, archTop + 4);
      c.lineTo(x + spacingX * 0.5, archTop + 15);
      c.lineTo(x + spacingX * 0.5 - 7, archTop + 4);
      c.closePath();
    }
  }
  c.fill();

  // Floor 6: Monumental Gates of Justice twin pillars & cornice
  if (boss) {
    const cx = w * 0.5 - (camX - 240) * 0.12;
    const cyOff = -camY * 0.1;
    c.fillStyle = "rgba(10, 8, 24, 0.55)";
    c.fillRect(cx - 190, h * 0.06 + cyOff, 68, h * 0.96);
    c.fillRect(cx + 122, h * 0.06 + cyOff, 68, h * 0.96);
    c.fillRect(cx - 210, h * 0.05 + cyOff, 420, 34);
    c.strokeStyle = "rgba(255, 220, 102, 0.24)";
    c.lineWidth = 2;
    c.strokeRect(cx - 190, h * 0.06 + cyOff, 68, h * 0.96);
    c.strokeRect(cx + 122, h * 0.06 + cyOff, 68, h * 0.96);
    c.strokeRect(cx - 210, h * 0.05 + cyOff, 420, 34);
    c.beginPath();
    c.arc(cx, h * 0.21 + cyOff, 38, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

function drawParallaxPrisonLayer(
  c: Pen,
  w: number,
  h: number,
  camX: number,
  camY: number,
  t: number,
  level: number,
  theme: FloorTheme,
  reduce: boolean,
) {
  const spanX = 260;
  const spanY = 340;
  const pxScroll = camX * 0.36;
  const pyScroll = camY * 0.32;
  const baseCol = Math.floor(pxScroll / spanX) - 1;
  const baseRow = Math.floor(pyScroll / spanY) - 1;
  const startX = baseCol * spanX - pxScroll;
  const startY = baseRow * spanY - pyScroll;
  const torchSprite = getTorchGlowSprite(level, theme);

  c.save();

  // Continuous vertical background chains (batched into 2 total stroke calls!)
  c.strokeStyle = "rgba(12, 16, 32, 0.82)";
  c.lineWidth = 4;
  c.beginPath();
  for (let col = 0, x = startX; x < w + spanX; x += spanX, col++) {
    const worldCol = baseCol + col;
    const sway = reduce ? 0 : Math.sin(t * 1.05 + worldCol * 1.7) * 4;
    const chainX = x + 64;
    c.moveTo(chainX, 0);
    c.quadraticCurveTo(chainX + sway, h * 0.5, chainX, h);
  }
  c.stroke();

  c.strokeStyle = "rgba(116, 132, 174, 0.20)";
  c.lineWidth = 1.4;
  const linkStart = -posMod(pyScroll, 18);
  const invH = Math.PI / Math.max(1, h);
  c.beginPath();
  for (let col = 0, x = startX; x < w + spanX; x += spanX, col++) {
    const worldCol = baseCol + col;
    const sway = reduce ? 0 : Math.sin(t * 1.05 + worldCol * 1.7) * 4;
    const chainX = x + 64;
    for (let ly = linkStart; ly < h + 18; ly += 18) {
      const bend = sway === 0 ? 0 : sway * Math.sin(ly * invH);
      c.rect(chainX + bend - 3, ly - 5, 6, 10);
    }
  }
  c.stroke();

  // Modular 2D grid of hanging cages and flickering gothic torch sconces
  for (let row = 0, y = startY; y < h + spanY; y += spanY, row++) {
    const worldRow = baseRow + row;
    for (let col = 0, x = startX; x < w + spanX; x += spanX, col++) {
      const worldCol = baseCol + col;
      const hash = Math.abs(worldCol * 31 + worldRow * 17);
      const sway = reduce ? 0 : Math.sin(t * 1.05 + worldCol * 1.7 + worldRow * 0.9) * 4.5;

      // Hanging prisoner cage silhouette on alternating cells
      if ((worldCol + worldRow) % 2 === 0) {
        const cx = x + 64 + sway;
        const cy = y + 90 + (hash % 70);
        if (cy > -70 && cy < h + 40) {
          c.fillStyle = "rgba(8, 11, 24, 0.78)";
          c.fillRect(cx - 20, cy, 40, 52);
          c.strokeStyle = "rgba(116, 134, 178, 0.24)";
          c.lineWidth = 1.5;
          c.beginPath();
          c.rect(cx - 20, cy, 40, 52);
          for (let b = -12; b <= 12; b += 8) {
            c.moveTo(cx + b, cy);
            c.lineTo(cx + b, cy + 52);
          }
          c.stroke();
          c.beginPath();
          c.moveTo(cx - 22, cy);
          c.lineTo(cx, cy - 12);
          c.lineTo(cx + 22, cy);
          c.closePath();
          c.fill();
        }
      }

      // Flickering gothic torch sconce (cached sprite instead of per-torch radial gradient!)
      const tx = x + 190;
      const ty = y + 145 + ((hash % 3) - 1) * 32;
      if (ty < -60 || ty > h + 60) continue;

      const flick = reduce ? 1 : 0.88 + Math.sin(t * 14 + worldCol * 3.1 + worldRow * 2.3) * 0.12;
      const glowR = 54 * flick;
      if (torchSprite) {
        c.drawImage(torchSprite, tx - glowR, ty - 6 - glowR, glowR * 2, glowR * 2);
      } else {
        circle(c, tx, ty - 6, glowR, theme.torchGlow);
      }

      // Wrought-iron sconce bracket
      c.fillStyle = "#101428";
      c.fillRect(tx - 4, ty, 8, 18);
      c.fillRect(tx - 8, ty - 2, 16, 4);
      // Flame tongue
      c.fillStyle = theme.torchCore;
      c.beginPath();
      c.moveTo(tx - 5, ty - 2);
      c.quadraticCurveTo(
        tx + (reduce ? 0 : Math.sin(t * 18 + worldCol + worldRow) * 3),
        ty - 16 * flick,
        tx,
        ty - 20 * flick,
      );
      c.quadraticCurveTo(tx + 5, ty - 10, tx + 5, ty - 2);
      c.closePath();
      c.fill();
      circle(c, tx, ty - 6, 2.5, WHITE);
    }
  }
  c.restore();
}

// ============================================================================
// LAYER 2: FLOOR-SPECIFIC ATMOSPHERE
// ============================================================================
function drawFloorAtmosphere(
  c: Pen,
  g: Escape,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  t: number,
  theme: FloorTheme,
  reduce: boolean,
) {
  c.save();

  // Floor mist band
  wash(c, camX, camY + viewH * .55, viewW, viewH * .45, [[0, "transparent"], [1, theme.mist]]);

  // Rising lava underglow (Blazing Hell)
  if (g.hazard?.kind === "lava" && g.danger < camY + viewH + 260) {
    const glowTop = Math.max(camY, g.danger - 240);
    const glowBot = Math.min(camY + viewH, g.danger);
    if (glowBot > glowTop) {
      wash(c, camX, glowTop, viewW, g.danger - glowTop, [[0, "#ff4c2000"], [1, "#ff5c245c"]]);
    }
  }

  // Magellan Phase 2+: Rising venom mist (when poisonTide enabled)
  if (g.activeBossConfig?.poisonTide && g.phase >= 2) {
    const vTop = Math.max(camY, g.danger - 200);
    const vBot = Math.min(camY + viewH, g.danger);
    if (vBot > vTop) {
      wash(c, camX, vTop, viewW, g.danger - vTop, [[0, "#b750fd00"], [1, g.phase === 3 ? "#dc205257" : "#9438e052"]]);
    }
  }

  // Arena lightning and accelerated floor motes follow the committed phase.
  if (
    g.bossLastPhase === 3 &&
    g.arenaState === "locked" &&
    !reduce &&
    Math.sin(t * 7.3) > 0.92
  ) {
    c.strokeStyle = phaseColor(g) + "6b";
    c.lineWidth = 2;
    const lx = camX + ((Math.floor(t * 3) * 239) % Math.max(100, Math.floor(viewW)));
    c.beginPath();
    c.moveTo(lx, camY);
    c.lineTo(lx - 18, camY + 65);
    c.lineTo(lx + 12, camY + 120);
    c.lineTo(lx - 10, camY + 185);
    c.stroke();
  }

  // Floor-specific drifting particles (batched to avoid per-particle save/restore)
  if (g.arenaState === "locked" && g.bossLastPhase > 1) {
    t *= g.bossLastPhase === 3 ? 1.8 : 1.4;
    if (!reduce && g.bossLastPhase === 3 && (g.level === 1 || g.level === 3)) {
      c.fillStyle = phaseColor(g) + "52";
      for (let i = 0; i < 12; i++) {
        const x = camX + posMod(i * 149 - t * 260, viewW);
        const y = camY + posMod(i * 97 + Math.sin(t + i) * 24, viewH);
        c.fillRect(x, y, 30 + i * 4, 1.4);
      }
    }
  }
  const count = 28;
  const level = g.campaign && inDock(g.player) ? 0 : g.level;
  const speedY = level === 2 ? -34 : level === 1 ? 26 : level === 5 ? 18 : -14;
  if (level === 1) {
    c.fillStyle = "rgba(210, 246, 255, 0.65)";
    c.beginPath();
    for (let i = 0; i < count; i++) {
      const seed = i * 173.3;
      const px = camX + posMod(seed * 13 + t * -22, viewW);
      const py = camY + posMod(seed * 7 + t * speedY, viewH);
      c.moveTo(px, py - 2.8);
      c.lineTo(px + 2.8, py);
      c.lineTo(px, py + 2.8);
      c.lineTo(px - 2.8, py);
      c.closePath();
    }
    c.fill();
  } else if (level === 3) {
    c.fillStyle = "rgba(255, 206, 120, 0.32)";
    for (let i = 0; i < count; i++) {
      const seed = i * 173.3;
      const px = camX + posMod(seed * 13 + t * -32, viewW);
      const py = camY + posMod(seed * 7 + t * speedY, viewH);
      c.fillRect(px, py, 10 + (i % 4) * 3, 1.5);
    }
  } else if (level === 5) {
    for (let p = 0; p < 2; p++) {
      c.fillStyle = p ? "rgba(255, 86, 118, 0.55)" : "rgba(255, 190, 204, 0.35)";
      for (let i = p; i < count; i += 2) {
        const seed = i * 173.3;
        const px = camX + posMod(seed * 13 + Math.sin(t + i) * 12, viewW);
        const py = camY + posMod(seed * 7 + t * speedY, viewH);
        c.fillRect(px, py, 4, 2);
      }
    }
  } else if (level === 2 || level === 4) {
    const colA = level === 2 ? "#ff6430" : "rgba(155, 240, 96, 0.38)";
    const colB = level === 2 ? "#ffd15c" : "rgba(255, 198, 92, 0.35)";
    for (let p = 0; p < 2; p++) {
      c.fillStyle = p ? colB : colA;
      c.beginPath();
      for (let i = p; i < count; i += 2) {
        const seed = i * 173.3;
        const px = camX + posMod(seed * 13 + Math.sin(t + i) * 12, viewW);
        const py = camY + posMod(seed * 7 + t * speedY, viewH);
        const r = level === 2 ? 1.5 + (i % 3) * 0.8 : 2 + (i % 3);
        c.moveTo(px + r, py);
        c.arc(px, py, r, 0, Math.PI * 2);
      }
      c.fill();
    }
  } else {
    // Two planes of spores, each moving more slowly than the floor.
    for (let layer = 0; layer < 2; layer++) {
      const speed = layer ? .63 : .26;
      c.fillStyle = hexToRgba(theme.mote, layer ? .7 : .34);
      c.beginPath();
      for (let i = 1; i <= count; i++) {
        const seed = i * (i + 37 * layer);
        const px = camX + posMod(seed * 127.1 - camX * speed + Math.sin(t + i) * 12, viewW);
        const py = camY + posMod(seed * 311.7 - camY * speed + t * speedY * speed, viewH);
        const r = .48 + .28 * (i % 4) + layer * .48;
        c.moveTo(px + r, py);
        c.arc(px, py, r, 0, Math.PI * 2);
      }
      c.fill();
    }
  }
  c.restore();
}

// ============================================================================
// LAYER 3: PLAYABLE GEOMETRY & WHITE PALACE x CELESTE PARKOUR OBSTACLES
// ============================================================================
function drawUpdraft(c: Pen, u: Updraft, g: Escape, theme: FloorTheme, reduce: boolean) {
  c.save();
  const isHot = !g.campaign && (g.level === 2 || g.hazard?.kind === "lava");
  const baseCol = isHot ? "#ff8844" : "#69ffe6";
  const ribbonCol = isHot ? "#ffd685" : "#c4ffff";
  const t = reduce ? 0 : g.local;

  // Soft-edged flowing plume, with its widest point at the mouth of the vent.
  const cx = u.x + u.w * 0.5;
  c.save();
  c.translate(cx, u.y + u.h * 0.65);
  c.scale(u.w * 0.54, u.h * 0.68);
  c.beginPath();
  c.rect(-1, -1, 2, 1.55);
  c.clip();
  glowAt(c, 0, 0, 1, [[0, baseCol + "38"], [.65, baseCol + "17"], [1, baseCol + "00"]]);
  c.restore();

  const ribbonCount = Math.max(4, Math.floor(u.w / 18));
  const span = u.h + 90;
  for (let i = 0; i < ribbonCount; i++) {
    const frac = (i + 0.5) / ribbonCount;
    const rx = u.x + frac * u.w;
    const scroll = posMod(t * 340 + i * 73, span);
    const ry = u.y + u.h + 30 - scroll;
    const edgeFade = limit(Math.min((ry - u.y) / 48, (u.y + u.h - ry) / 48), 0, 1);
    const len = 34 + (i % 3) * 14;
    const sway = reduce ? 0 : Math.sin(t * 7 + i * 1.9) * 4.5;

    c.strokeStyle = hexToRgba(ribbonCol, 0.52 * edgeFade);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(rx + sway, ry);
    c.quadraticCurveTo(rx - sway, ry - len * 0.5, rx + sway * 0.6, ry - len);
    c.stroke();
  }

  // Subtle pulsing upward chevron guides
  const chevStep = 74;
  const chevShift = posMod(t * 110, chevStep);
  for (let cy = u.y + u.h - 24 - chevShift; cy > u.y + 14; cy -= chevStep) {
    const fade = limit(Math.min((cy - u.y) / 46, (u.y + u.h - cy) / 46), 0, 1);
    const pulse = reduce ? 0.65 : 0.45 + 0.35 * Math.sin(t * 5 + cy * 0.04);
    c.strokeStyle = hexToRgba(WHITE, fade * pulse * 0.72);
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(cx - 12, cy + 6);
    c.lineTo(cx, cy - 5);
    c.lineTo(cx + 12, cy + 6);
    c.stroke();
  }

  c.restore();

  // Floor vent grate glow at bottom of updraft
  c.save();
  glowAt(c, cx, u.y + u.h, u.w * .6, [[0, baseCol + "57"], [1, "transparent"]]);
  for (let i = 0; i < 18; i++) {
    const life = posMod(i * 0.618 + t * (0.36 + (i % 4) * 0.1), 1);
    const x = cx + Math.sin(i * 9 + life * 3) * u.w * 0.45;
    const y = u.y + u.h * (1 - life);
    circle(c, x, y, 1 + (i % 3) * 0.45, hexToRgba(theme.accent, 0.8 * Math.sin(Math.PI * life)));
  }
  c.restore();
}

function drawLedge(
  c: Pen,
  l: Ledge,
  g: Escape,
  theme: FloorTheme,
  t: number,
  reduce: boolean,
  camX: number,
  viewW: number,
  camY: number,
  viewH: number,
  masonry?: HTMLImageElement,
) {
  const lh = l.h ?? 26;

  // Moving cargo lift rail track (drawn behind platform)
  if (l.moveAxis && l.baseX !== undefined && l.baseY !== undefined) {
    const amp = l.moveAmp ?? 40;
    c.save();
    c.strokeStyle = "#3c4666";
    c.lineWidth = 4;
    c.beginPath();
    if (l.moveAxis === "x") {
      const ry = l.baseY + lh * 0.5;
      c.moveTo(l.baseX - amp + 14, ry);
      c.lineTo(l.baseX + amp + l.w - 14, ry);
      c.stroke();
      box(c, l.baseX - amp + 10, ry - 6, 6, 12, "#677398");
      box(c, l.baseX + amp + l.w - 16, ry - 6, 6, 12, "#677398");
    } else {
      const rx = l.baseX + l.w * 0.5;
      c.moveTo(rx, l.baseY - amp);
      c.lineTo(rx, l.baseY + amp + lh);
      c.stroke();
      box(c, rx - 7, l.baseY - amp - 3, 14, 5, "#677398");
      box(c, rx - 7, l.baseY + amp + lh - 2, 14, 5, "#677398");
    }
    c.restore();
  }

  if (l.broken) {
    drawRubble(c, l, reduce, masonry);
    return;
  }

  // Conjured Ice Ledge — solid glacial block of exact height lh with shadowed underside lip
  if (l.ice !== undefined) {
    const flicker = l.ice < 0.65 && !reduce ? (Math.sin(t * 36) > 0 ? 0.55 : 0.95) : 0.95;
    c.save();
    c.globalAlpha = flicker;
    // Crisp dark ink casing matching exact AABB
    box(c, l.x - 1, l.y - 1, l.w + 2, lh + 2, INK);
    const bodyH = Math.max(6, lh - 5);
    wash(c, l.x, l.y, l.w, bodyH, [[0, "#e4ffff"], [.28, "#7cf2ff"], [.76, "#2c82b0"], [1, "#16486e"]]);

    // Angled internal glacial crystal facets
    c.fillStyle = "rgba(255, 255, 255, 0.42)";
    for (let fx = l.x + 12; fx < l.x + l.w - 18; fx += 28) {
      c.beginPath();
      c.moveTo(fx, l.y + 2);
      c.lineTo(fx + 12, l.y + 2);
      c.lineTo(fx + 4, l.y + bodyH - 1);
      c.lineTo(fx - 4, l.y + bodyH - 1);
      c.closePath();
      c.fill();
    }

    // Heavy shadowed glacial underside soffit/lip at exact bottom of lh
    box(c, l.x - 2, l.y + lh - 5, l.w + 4, 6, INK);
    box(c, l.x, l.y + lh - 4, l.w, 3, "#103554");
    box(c, l.x + 1, l.y + lh - 5, l.w - 2, 1.5, "#59bee0");

    // Short decorative frost teeth along underside lip (compact so exact bottom soffit stays clear)
    c.fillStyle = "#8bf5ff";
    for (let ix = l.x + 12; ix < l.x + l.w - 12; ix += 24) {
      c.beginPath();
      c.moveTo(ix - 3.5, l.y + lh);
      c.lineTo(ix + 3.5, l.y + lh);
      c.lineTo(ix, l.y + lh + 4 + ((ix * 7) % 3));
      c.closePath();
      c.fill();
    }

    // Crisp snow-white beveled top rim
    box(c, l.x, l.y, l.w, 3, WHITE);
    box(c, l.x + 2, l.y + 3, l.w - 4, 1.5, "#9cf6ff");
    c.restore();
    return;
  }

  // Crumbling grate shake offset
  const shaking = l.crumble && (l.crumbleTimer ?? 0) > 0;
  const ox = shaking && !reduce ? Math.sin(t * 64) * 1.8 : 0;
  const oy = shaking && !reduce ? Math.cos(t * 74) * 1.2 : 0;
  const lx = l.x + ox;
  const ly = l.y + oy;
  const visLeft = Math.max(0, camX - 48 - lx);
  const visRight = Math.min(l.w, camX + viewW + 48 - lx);

  const strain = shaking ? limit(1 - (l.crumbleTimer ?? 0) / 0.42, 0, 1) : 0;
  c.save();
  c.translate(lx, ly);
  const block = g.campaign && !l.oneWay && !l.ice && lh >= 100;
  if (block) {
    c.beginPath();
    c.rect(0,0,l.w,lh);
    c.clip();
  }
  drawDeck(c, block ? {...l, foundation:true} : l, theme, g.level, masonry, visLeft, visRight, camY - ly - 24, camY - ly + viewH + 24, strain);
  c.restore();

  // Razor-sharp crimson-tipped ledge spikes
  if (l.spikes) {
    const cx = lx + l.w / 2;
    for (let i = -2; i <= 2; i++) {
      const sx = cx + i * 11;
      c.beginPath();
      c.moveTo(sx - 5, ly - 2);
      c.lineTo(sx, ly - 27);
      c.lineTo(sx + 5, ly - 2);
      c.closePath();
      c.fillStyle = "#7a85a8";
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 1.8;
      c.stroke();
      c.beginPath();
      c.moveTo(sx - 2.6, ly - 15);
      c.lineTo(sx, ly - 27);
      c.lineTo(sx + 2.6, ly - 15);
      c.closePath();
      c.fillStyle = "#ff2b59";
      c.fill();
      c.beginPath();
      c.moveTo(sx - 1, ly - 24);
      c.lineTo(sx - 1, ly - 8);
      c.strokeStyle = WHITE;
      c.lineWidth = 1;
      c.stroke();
    }
  }
}

function drawWall(c: Pen, w: Wall, theme: FloorTheme, camY: number, viewH: number, masonry?: HTMLImageElement) {
  const visTop = Math.max(w.y, camY - 40);
  const visBot = Math.min(w.y + w.h, camY + viewH + 40);
  if (visBot <= visTop) return;

  drawPier(c, w, theme, masonry, visTop, visBot);

  // Jagged crimson wall-spike zones protruding 14px outward (vertically culled & path-batched!)
  if (w.spikeZones) {
    c.save();
    for (const z of w.spikeZones) {
      const y0 = Math.max(w.y + 2, z.y0, visTop - 12);
      const y1 = Math.min(w.y + w.h - 2, z.y1, visBot + 12);
      if (y1 <= y0) continue;
      const drawSide = (side: "left" | "right") => {
        const dir = side === "left" ? -1 : 1;
        const baseX = side === "left" ? w.x : w.x + w.w;
        const tipX = baseX + dir * 14;
        box(c, side === "left" ? baseX - 3 : baseX - 1, y0, 4, y1 - y0, INK);
        box(c, side === "left" ? baseX - 2 : baseX, y0 + 2, 2, Math.max(0, y1 - y0 - 4), "#7e1f38");

        const firstTy =
          Math.max(w.y + 2, z.y0) +
          6 +
          Math.max(0, Math.floor((y0 - (Math.max(w.y + 2, z.y0) + 6)) / 11)) * 11;

        c.beginPath();
        for (let ty = firstTy; ty <= y1 - 6; ty += 11) {
          c.moveTo(baseX, ty - 5);
          c.lineTo(tipX, ty);
          c.lineTo(baseX, ty + 5);
          c.closePath();
        }
        c.fillStyle = "#7a85a8";
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 1.6;
        c.stroke();

        c.beginPath();
        for (let ty = firstTy; ty <= y1 - 6; ty += 11) {
          c.moveTo(baseX + dir * 6, ty - 2.8);
          c.lineTo(tipX, ty);
          c.lineTo(baseX + dir * 6, ty + 2.8);
          c.closePath();
        }
        c.fillStyle = "#ff2b59";
        c.fill();

        c.beginPath();
        for (let ty = firstTy; ty <= y1 - 6; ty += 11) {
          c.moveTo(baseX + dir * 3, ty - 2);
          c.lineTo(tipX - dir * 1.5, ty - 0.5);
        }
        c.strokeStyle = WHITE;
        c.lineWidth = 1;
        c.stroke();
      };

      if (z.side === "left" || z.side === "both") drawSide("left");
      if (z.side === "right" || z.side === "both") drawSide("right");
    }
    c.restore();
  }


}

function drawBossShutter(c: Pen, sh: Wall, progress: number) {
  const curH = Math.max(8, sh.h * limit(progress, 0, 1));
  c.save();

  // Top iron lintel housing
  box(c, sh.x - 4, sh.y - 10, sh.w + 8, 12, INK);
  box(c, sh.x - 2, sh.y - 8, sh.w + 4, 8, "#3e4868");
  box(c, sh.x - 2, sh.y - 8, sh.w + 4, 2, "#8795ba");

  // Portcullis body slamming down from sh.y
  box(c, sh.x - 2, sh.y, sh.w + 4, curH, INK);
  box(c, sh.x, sh.y, sh.w, curH, "#232a42");
  // Brushed steel center rib
  box(c, sh.x + Math.floor(sh.w * 0.25), sh.y, Math.max(3, Math.floor(sh.w * 0.5)), curH, "#364163");
  box(c, sh.x + 2, sh.y, 2, curH, "rgba(255,255,255,0.22)");

  // Horizontal riveted iron cross-braces
  for (let by = sh.y + 18; by < sh.y + curH - 12; by += 28) {
    box(c, sh.x - 2, by, sh.w + 4, 8, INK);
    box(c, sh.x, by + 1, sh.w, 6, "#515e85");
    box(c, sh.x + 3, by + 3, 3, 3, GOLD);
    box(c, sh.x + sh.w - 6, by + 3, 3, 3, GOLD);
  }

  // Menacing bottom portcullis spikes
  const botY = sh.y + curH;
  const spikes = Math.max(2, Math.floor(sh.w / 7));
  const step = sh.w / spikes;
  for (let i = 0; i < spikes; i++) {
    const sx = sh.x + (i + 0.5) * step;
    c.beginPath();
    c.moveTo(sx - step * 0.45, botY - 1);
    c.lineTo(sx, botY + 10);
    c.lineTo(sx + step * 0.45, botY - 1);
    c.closePath();
    c.fillStyle = "#8d9bc2";
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    c.stroke();
  }

  c.restore();
}

function drawSaw(c: Pen, s: Saw, g: Escape, reduce: boolean, art?: HTMLImageElement) {
  const bx = s.baseX ?? s.x;
  const by = s.baseY ?? s.y;

  // Pin the blade to a recessed iron rail or a rotating crank.
  c.save();
  c.translate(bx, by);
  if (s.axis === "x" || s.axis === "y") {
    if (s.axis === "y") c.rotate(Math.PI / 2);
    const reach = s.amp ?? (s.axis === "x" ? 90 : 80);
    box(c, -reach, -5, reach * 2, 10, INK);
    box(c, -reach, -4, reach * 2, 2, "#57617c");
    box(c, -reach, 2, reach * 2, 2, "#313a53");
    for (const x of [-reach, reach]) {
      circle(c, x, 0, 8, INK);
      circle(c, x, 0, 6, "#495571");
      circle(c, x, 0, 3, "#171d30");
      circle(c, x, -1, 1.5, "#dbc299");
    }
  } else if (s.axis === "orbit") {
    c.rotate(Math.atan2(s.y - by, s.x - bx));
    const radius = s.orbitR ?? s.amp ?? 85;
    box(c, 0, -5, radius, 10, INK);
    box(c, 0, -3, radius, 5, "#58627b");
    circle(c, 0, 0, 11, INK);
    circle(c, 0, 0, 8, "#8c785e");
    circle(c, 0, 0, 4, "#28354b");
  }
  c.restore();

  // 2. Spinning multi-tooth metallic buzzsaw
  const angle = reduce ? 0 : g.local * 12;
  const r = s.r;
  const teeth = 12;

  c.save();
  c.translate(s.x, s.y);

  // Subtle crimson danger aura (cached sprite!)
  const auraR = r * 1.35;
  const sawGlow = getGlowSprite("saw");
  if (sawGlow) {
    c.drawImage(sawGlow, -auraR, -auraR, auraR * 2, auraR * 2);
  } else {
    circle(c, 0, 0, auraR, "#ff2b5922");
  }

  c.rotate(angle);

  if (art?.naturalWidth) {
    c.drawImage(art,25,637,596,601,-r-1,-r-1,2*r+2,2*r+2);
    c.restore();
    return;
  }

  // Outer toothed saw blade (crimson outer teeth + steel roots)
  c.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const aTip = ((i + 0.34) / teeth) * Math.PI * 2;
    const aRoot = ((i + 0.72) / teeth) * Math.PI * 2;
    const x0 = Math.cos(a0) * (r * 0.74);
    const y0 = Math.sin(a0) * (r * 0.74);
    const xTip = Math.cos(aTip) * (r + 2);
    const yTip = Math.sin(aTip) * (r + 2);
    const xRoot = Math.cos(aRoot) * (r * 0.74);
    const yRoot = Math.sin(aRoot) * (r * 0.74);
    if (i === 0) c.moveTo(x0, y0);
    else c.lineTo(x0, y0);
    c.lineTo(xTip, yTip);
    c.lineTo(xRoot, yRoot);
  }
  c.closePath();
  c.fillStyle = "#ff2b59";
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.stroke();

  // Metallic brushed steel blade face
  circle(c, 0, 0, r * 0.76, "#9aa9cc");
  circle(c, 0, 0, r * 0.62, "#2b3452");

  // Bright specular rim
  c.strokeStyle = WHITE;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, r * 0.71, -0.8, 1.4);
  c.stroke();
  c.strokeStyle = "rgba(255, 251, 234, 0.45)";
  c.beginPath();
  c.arc(0, 0, r * 0.71, 2.2, 4.1);
  c.stroke();

  // Rotating vent spokes
  c.strokeStyle = "#11162a";
  c.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    c.beginPath();
    c.moveTo(Math.cos(a) * (r * 0.25), Math.sin(a) * (r * 0.25));
    c.lineTo(Math.cos(a) * (r * 0.56), Math.sin(a) * (r * 0.56));
    c.stroke();
  }

  // Inner hub glow
  circle(c, 0, 0, r * 0.3, INK);
  circle(c, 0, 0, r * 0.22, "#ff4b6e");
  circle(c, 0, 0, r * 0.11, WHITE);

  c.restore();
}

function drawRetractSpike(c: Pen, rs: RetractSpike, g: Escape, reduce: boolean) {
  const st = retractSpikeState(rs, g.local);
  const down = rs.dir === "down";
  const dirSign = down ? 1 : -1;
  const jitter = st.phase === "warn" && !reduce ? Math.sin(g.local * 95) * 1.5 : 0;

  c.save();

  // Blade extension height by state
  let bladeH = 2.5;
  if (st.phase === "warn") {
    bladeH = 5 + st.ratio * 4.5;
  } else if (st.phase === "active" || st.phase === "retract") {
    bladeH = 2.5 + 18.5 * st.ratio;
  }

  // Razor blades emerging from base plate
  const step = 12;
  for (let bx = rs.x + 7; bx <= rs.x + rs.w - 7; bx += step) {
    const sx = bx + jitter;
    const baseY = rs.y;
    const tipY = rs.y + dirSign * bladeH;

    c.beginPath();
    c.moveTo(sx - 4.5, baseY);
    c.lineTo(sx, tipY);
    c.lineTo(sx + 4.5, baseY);
    c.closePath();
    c.fillStyle = st.phase === "warn" ? "#d99268" : "#8c99bd";
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    c.stroke();

    if (st.phase === "active" || st.phase === "retract") {
      // Crimson razor tip + gleaming edge
      const midY = baseY + dirSign * (bladeH * 0.48);
      c.beginPath();
      c.moveTo(sx - 2.3, midY);
      c.lineTo(sx, tipY);
      c.lineTo(sx + 2.3, midY);
      c.closePath();
      c.fillStyle = "#ff2b59";
      c.fill();

      c.strokeStyle = WHITE;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(sx - 1, baseY + dirSign * 3);
      c.lineTo(sx - 0.5, tipY - dirSign * 2);
      c.stroke();
    }
  }

  // Base iron plate housing
  const plateY = down ? rs.y - 7 : rs.y - 3;
  box(c, rs.x - 1, plateY - 1, rs.w + 2, 11, INK);
  box(c, rs.x, plateY, rs.w, 9, "#2d354f");
  box(c, rs.x + 2, plateY + 2, rs.w - 4, 3, "#58648a");

  // Amber-crimson warning rim during warn phase
  if (st.phase === "warn") {
    const pulse = reduce ? 0.8 : 0.55 + 0.45 * Math.abs(Math.sin(g.local * 26));
    c.strokeStyle = st.ratio > 0.6 ? `rgba(255, 56, 92, ${pulse})` : `rgba(255, 174, 54, ${pulse})`;
    c.lineWidth = 2.4;
    c.strokeRect(rs.x - 1, plateY - 1, rs.w + 2, 11);
  } else if (st.phase === "active") {
    box(c, rs.x + 2, down ? plateY + 7 : plateY, rs.w - 4, 2, "#ff4b6e");
  }

  // End rivets
  box(c, rs.x + 3, plateY + 3, 3, 3, "#9aa8cc");
  box(c, rs.x + rs.w - 6, plateY + 3, 3, 3, "#9aa8cc");

  c.restore();
}

function drawCrystal(c: Pen, cr: DashCrystal, t: number, reduce: boolean) {
  const ready = cr.timer <= 0;
  const bob = ready && !reduce ? Math.sin(t * 3.5 + cr.x * 0.04) * 4 : 0;
  const cx = cr.x;
  const cy = cr.y + bob;

  c.save();
  if (ready) {
    // Soft cyan Haki aura
    const pulse = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(t * 4.4 + cr.x * 0.03);
    glowAt(c, cx, cy, 32, [[0, "#7df9ff73"], [1, "#7df9ff00"]]);

    // Pulsing outer Haki ring
    c.strokeStyle = `rgba(125, 249, 255, ${0.32 + pulse * 0.45})`;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, 18 + pulse * 4.5, 0, Math.PI * 2);
    c.stroke();

    // Faceted cyan diamond crystal
    c.beginPath();
    c.moveTo(cx, cy - 16);
    c.lineTo(cx + 11, cy);
    c.lineTo(cx, cy + 16);
    c.lineTo(cx - 11, cy);
    c.closePath();
    c.fillStyle = "#7df9ff";
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 2.2;
    c.stroke();

    // Lower shadow facet
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + 10, cy);
    c.lineTo(cx, cy + 14.5);
    c.lineTo(cx - 10, cy);
    c.closePath();
    c.fillStyle = "#2ab4dc";
    c.fill();

    // Top-left bright specular facet
    c.beginPath();
    c.moveTo(cx, cy - 14.5);
    c.lineTo(cx - 9.5, cy);
    c.lineTo(cx, cy);
    c.closePath();
    c.fillStyle = "#e3ffff";
    c.fill();

    star4(c, cx, cy - 2, 6, 2, reduce ? 0 : t * 2.2, WHITE);
  } else {
    // Recharging: dim wireframe diamond + radial progress arc
    const progress = limit(1 - cr.timer / Math.max(0.01, cr.cooldown), 0, 1);

    c.strokeStyle = "rgba(125, 249, 255, 0.34)";
    c.lineWidth = 1.6;
    c.setLineDash([4, 3]);
    c.beginPath();
    c.moveTo(cx, cy - 14);
    c.lineTo(cx + 9.5, cy);
    c.lineTo(cx, cy + 14);
    c.lineTo(cx - 9.5, cy);
    c.closePath();
    c.stroke();
    c.setLineDash([]);

    // Faint circular recharge track
    c.strokeStyle = "rgba(125, 249, 255, 0.16)";
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(cx, cy, 17, 0, Math.PI * 2);
    c.stroke();

    // Active radial recharge progress arc
    c.strokeStyle = "#7df9ff";
    c.lineWidth = 2.8;
    c.beginPath();
    c.arc(cx, cy, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    c.stroke();
  }
  c.restore();
}

function drawSpring(c: Pen, sp: Spring, t: number, reduce: boolean) {
  const ext = sp.anim > 0 ? Math.sin(limit(sp.anim / 0.22, 0, 1) * Math.PI) : 0;
  const h = 14 + ext * 20;

  c.save();
  c.translate(sp.x, sp.y);
  if (sp.dir === "left") c.rotate(-Math.PI / 2);
  else if (sp.dir === "right") c.rotate(Math.PI / 2);

  // Subtle glow halo when ready / compressed
  const glow = reduce ? 0.22 : 0.2 + 0.12 * Math.sin(t * 5) + ext * 0.35;
  glowAt(c, 0, -h, 28 + ext * 10, [[0, "#69ffe6"], [.55, "#ffd85a99"], [1, "transparent"]], glow);

  // Metallic zig-zag coiled spring struts
  const coils = 4;
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(-10, -4);
  for (let i = 1; i <= coils; i++) {
    const cy = -4 - ((h - 4) * i) / coils;
    const cx = i % 2 === 1 ? 10 : -10;
    c.lineTo(cx, cy);
  }
  c.stroke();

  c.strokeStyle = "#a8b8dc";
  c.lineWidth = 2.6;
  c.stroke();

  // Iron base plate
  box(c, -17, -6, 34, 7, INK);
  box(c, -15, -5, 30, 5, "#3a4566");
  box(c, -13, -4, 3, 3, GOLD);
  box(c, 10, -4, 3, 3, GOLD);

  // Glowing amber-teal bounce cap
  const capY = -h - 7;
  box(c, -19, capY - 1, 38, 10, INK);
  wash(c, -17, capY, 34, 8, [[0, "#69ffe6"], [.5, "#ffd85a"], [1, "#69ffe6"]], true);
  box(c, -16, capY, 32, 2, WHITE);

  // Upward launch shock chevron when triggered
  if (ext > 0.08) {
    c.strokeStyle = `rgba(105, 255, 230, ${ext})`;
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-12, capY - 5 - ext * 8);
    c.lineTo(0, capY - 13 - ext * 12);
    c.lineTo(12, capY - 5 - ext * 8);
    c.stroke();
  }

  c.restore();
}

function drawSignpost(c: Pen, sg: Signpost, theme: FloorTheme) {
  const vertical = sg.dir === "up" || sg.dir === "down";
  c.save();
  c.translate(sg.x, sg.y);
  c.font = "bold 11px Georgia, serif";
  const label = sg.label ?? "";
  const w = label ? Math.ceil(c.measureText(label).width / 2) + 11 : 10;
  box(c, -5, -55, 10, 55, INK);
  box(c, -3, -55, 6, 55, "#5a4234");
  box(c, -3, -55, 2, 55, "#987665");
  box(c, -7, -8, 14, 8, "#131724");
  box(c, -6, -8, 12, 2, "#aa8456");
  c.translate(0, -44);
  c.save();
  if (sg.dir === "left") c.scale(-1, 1);
  if (vertical) c.rotate(sg.dir === "up" ? -Math.PI / 2 : Math.PI / 2);
  const half = vertical ? 12 : w;
  c.beginPath();
  c.moveTo(-half, -11);
  c.lineTo(half, -11);
  c.lineTo(half + 13, 0);
  c.lineTo(half, 11);
  c.lineTo(-half, 11);
  c.lineTo(-half + 4, 3);
  c.closePath();
  c.fillStyle = "#241e25";
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.stroke();
  c.fill();
  c.lineWidth = 1.2;
  c.strokeStyle = "#c4975a";
  c.stroke();
  c.beginPath();
  c.moveTo(half - 2, -6);
  c.lineTo(half + 6, 0);
  c.lineTo(half - 2, 6);
  c.strokeStyle = theme.mote;
  c.lineWidth = 2.5;
  c.stroke();
  circle(c, -half + 6, 0, 1.5, GOLD);
  c.restore();
  if (label) {
    c.textAlign = "center";
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.fillStyle = WHITE;
    c.strokeText(label, 0, vertical ? -31 : 4);
    c.fillText(label, 0, vertical ? -31 : 4);
  }
  c.restore();
}

function drawCheckpoint(c: Pen, cp: Checkpoint, t: number, reduce: boolean, art?: HTMLImageElement) {
  const { x, y, activated } = cp;
  const lampY = y - 54;

  c.save();

  // Soft Soul-cyan halo when activated
  if (activated) {
    const pulse = reduce ? 1 : 0.9 + Math.sin(t * 5.2) * 0.1;
    glowAt(c, x, lampY, 68 * pulse, [[0, "#69ffe68f"], [.45, "#69ffe633"], [1, "#69ffe600"]]);
  }

  if (art?.naturalWidth) {
    c.drawImage(art,288,477,192,543,x-15,y-79,30,81);
    if (activated) {
      glowAt(c,x,lampY-4,24,[[0,WHITE],[.26,"#79fff7"],[1,"#45ffe300"]]);
    }
  } else {
    box(c,x-5,y-55,10,55,INK);
    circle(c,x,lampY,11,activated ? "#69ffe6" : "#798ba4");
  }

  // Rising Soul wisps when lit
  if (activated && !reduce) {
    for (let i = 0; i < 3; i++) {
      const p = posMod(t * 0.9 + i * 0.33, 1);
      const wx = x + Math.sin(t * 4 + i * 2.2) * 9;
      const wy = lampY - 18 - p * 34;
      circle(c, wx, wy, (1 - p) * 3.5 + 1, hexToRgba("#69ffe6", 0.85 * (1 - p)));
    }
  }

  label(
    c,
    x,
    lampY - 32,
    activated ? "SAFE CELL" : "CELL",
    activated ? "#69ffe6" : "#8795ba",
    11,
  );
  c.restore();
}

function drawLantern(c: Pen, ln: Lantern, t: number, reduce: boolean) {
  const hit = ln.hit > 0;
  const sway = reduce ? 0 : Math.sin(t * 2.2 + ln.x * 0.03) * 2.5 + (hit ? Math.sin(t * 60) * 4 : 0);
  const lx = ln.x + sway;
  const ly = ln.y;
  const anchorY = Math.max(0, ln.y - 220);

  c.save();
  joint(c, ln.x, anchorY, -Math.atan2(sway, ly - anchorY));
  for (let y = 0; y < ly - anchorY - 22; y += 13) {
    joint(c, 0, y);
    cel(c, "", "M-2 3 Q-2 -1 0 -1 Q2 -1 2 3 V6 Q2 10 0 10 Q-2 10 -2 6Z M0 7 V15", 3.6, INK);
    cel(c, "", "M-2 4 Q-2 -1 0 -1 M2 4 V7 M0 9 V13", 1.25, "#71809b");
    c.restore();
  }
  c.restore();
  if (anchorY > 0) {
    circle(c, ln.x, anchorY, 7, INK);
    circle(c, ln.x, anchorY, 4, "#877053");
    circle(c, ln.x, anchorY, 2, INK);
  }

  // Warm/cyan radial lantern halo (cached sprite!)
  const glowR = hit ? 88 : 74;
  const lnSprite = getGlowSprite(hit ? "lanternHit" : "lanternIdle");
  if (lnSprite) {
    c.drawImage(lnSprite, lx - glowR, ly - glowR, glowR * 2, glowR * 2);
  } else {
    circle(c, lx, ly, glowR, hit ? "#82fff038" : "#ffce6024");
  }

  joint(c, lx, ly, -sway * .025);
  c.lineJoin = "round";
  const metal = hit ? "#8afff0" : "#f8bc65";
  cel(c, "#222444", "M0 -24 L5 -17 Q6 -14 13 -11 L10 -8 L8 10 L11 12 L4 15 L0 22 L-4 15 L-11 12 L-8 10 L-10 -8 L-13 -11 Q-6 -14 -5 -17Z", 2);
  cel(c, metal, "M-9 -9 Q0 -13 9 -9 L6 9 Q0 12 -6 9Z", 1.3);
  cel(c, hit ? "#2eceda" : "#ff7e31", "M-8 -9 Q0 -11 8 -9 L6 6 L3 -6 L-4 -6 L-6 7Z", 0);
  cel(c, WHITE, "M-4 4 Q-4 1 -2 -1 L-2 2 Q1 -1 0 -7 C7 0 5 9 0 9 Q-4 8 -4 4", 0);
  cel(c, "", "M-8 -9 Q-3 -4 -5 10 M8 -9 Q3 -4 5 10", 1.5, "#402245");
  cel(c, metal, "M-12 -11 L-4 -16 L-2 -20 L-1 -16 L5 -14 L-3 -14Z M-9 12 Q0 15 9 12 L1 16 L0 19 L-2 15Z", 0);
  cel(c, "", "M-10 -6 L-15 1 L-8 8 M10 -6 L15 1 L8 8", 1.2, metal);
  c.restore();

  if (hit) {
    const p = 1 - ln.hit / 0.22;
    c.strokeStyle = "#8afff0";
    c.lineWidth = 2.5 * (1 - p);
    c.beginPath();
    c.arc(lx, ly, 14 + p * 26, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

function drawTotem(c: Pen, tm: Totem, t: number, reduce: boolean, art?: HTMLImageElement) {
  const { x, y, charges, hit } = tm;
  c.save();
  const active = charges > 0;
  const flash = hit > 0;

  if (active || flash) {
    const r = flash ? 54 : 38;
    glowAt(c, x, y - 34, r, [[0, flash ? "#b4fffa99" : "#60ffe847"], [1, "transparent"]]);
  }

  if (art?.naturalWidth) {
    c.save();
    if (!active) c.globalAlpha *= .48;
    c.drawImage(art,709,624,458,619,x-20,y-54,40,55);
    c.restore();
    if (flash) glowAt(c,x,y-28,26,[[0,WHITE],[1,"#6fffff00"]]);
  } else {
    box(c,x-16,y-42,32,42,INK);
    circle(c,x,y-26,8,active ? "#69ffe6" : "#3a405c");
  }
  for (let i = 0; i < charges; i++) {
    const a = (reduce ? 0 : t * 2.6) + (i * Math.PI * 2) / Math.max(1, charges);
    const ox = x + Math.cos(a) * 18;
    const oy = y - 50 + Math.sin(a * 1.4) * 5;
    circle(c, ox, oy, 6, "rgba(105, 255, 230, 0.35)");
    circle(c, ox, oy, 3.8, "#69ffe6");
    circle(c, ox, oy, 1.8, WHITE);
  }
  c.restore();
}

function drawBossPillar(c: Pen, pl: Pillar, g: Escape, t: number, reduce: boolean) {
  const col = pl.color ?? g.activeBossConfig?.accent ?? "#d580ff";
  c.save();
  c.translate(pl.x, pl.y);
  const half = pl.w * 0.5;
  if (pl.warn > 0) {
    const urgency = 1 - limit(pl.warn / 0.56, 0, 1);
    wash(c, -half, -255, pl.w, 255, [[0, col + "16"], [1, col + "b8"]], false, .42 + urgency * .58);
    box(c, -half, -5, pl.w, 5, col);
    box(c, -half * urgency, -5, pl.w * urgency, 3, WHITE);
    for (const side of [-1, 1]) {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(side * half, 0);
      c.lineTo(side * half, -14 - urgency * 36);
      c.lineTo(side * half * 0.52, 0);
      c.fill();
    }
    star4(c, 0, -10, 5 + urgency * 10, 3, 0, WHITE);
  } else if (pl.active > 0) {
    // Keep the hit area visible through the final damaging frame.
    c.globalAlpha = 0.62 + 0.38 * Math.min(1, pl.active / 0.12);
    drawEruption(c, half, col, g.activeBossConfig.id, reduce ? 0 : t + pl.x);
  }
  c.restore();
}

// ============================================================================
// CHARACTERS, ENEMIES & 7 DISTINCT IMPEL DOWN BOSSES (ZERO ctx.filter!)
// ============================================================================
// Flatten each articulated pose once. The alpha mask keeps the key light
// on the upper, source-facing edge regardless of the actor's facing.
let actor: Pen | null = null;
let edge: Pen | null = null;
let patina: HTMLCanvasElement | null = null;
function litPose(c: Pen, g: Escape, x: number, facing: number, paint: (target: Pen) => void) {
  actor ??= makeOffscreenCanvas(544, 608)?.getContext("2d") ?? null;
  edge ??= makeOffscreenCanvas(544, 608)?.getContext("2d") ?? null;
  if (!actor || !edge) return paint(c);
  const a = actor,
    rim = edge;
  const arena = g.arenaState === "locked" ? g.activeArena : undefined;
  const source = arena ? arena.x + arena.w * 0.5 : x - 1;
  const side = (x < source ? 1 : -1) * facing;
  const light = THEMES[g.campaign && inDock(g.player) ? 0 : g.level].mote;
  a.clearRect(0, 0, 544, 608);
  a.save();
  a.setTransform(2, 0, 0, 2, 272, 336);
  paint(a);
  a.restore();
  rim.clearRect(0, 0, 544, 608);
  rim.drawImage(a.canvas, 0, 0);
  rim.globalCompositeOperation = "source-in";
  rim.fillStyle = light;
  rim.fillRect(0, 0, 544, 608);
  rim.globalCompositeOperation = "source-over";
  a.save();
  a.globalCompositeOperation = "source-atop";
  const grade = a.createLinearGradient(272 + side * 55, 202, 272 - side * 28, 342);
  grade.addColorStop(0, light + "4a");
  grade.addColorStop(0.32, light + "10");
  grade.addColorStop(0.68, "#12203935");
  grade.addColorStop(1, "#080f226b");
  a.fillStyle = grade;
  a.fillRect(0, 0, 544, 608);
  // Fixed grain, never regenerated per frame or sampled from the screen.
  if (!patina) {
    patina = makeOffscreenCanvas(544, 608);
    const brush = patina?.getContext("2d");
    if (brush) {
      const grain = brush.createImageData(544, 608);
      let seed = 47;
      for (let i = 0; i < grain.data.length; i += 4) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        grain.data[i] = grain.data[i + 1] = grain.data[i + 2] = seed & 256 ? 255 : 0;
        grain.data[i + 3] = (seed >>> 24) * 0.085;
      }
      brush.putImageData(grain, 0, 0);
    }
  }
  if (patina) a.drawImage(patina, 0, 0);
  a.restore();
  c.save();
  c.globalAlpha *= 0.72;
  c.drawImage(rim.canvas, -136 + side * 0.85, -169.1, 272, 304);
  c.restore();
  c.drawImage(a.canvas, -136, -168, 272, 304);
}

function contact(c: Pen, x: number, y: number, radius: number, strength = 1) {
  const shadow = ramp("radial", [
    [0, "#010410f5"],
    [0.52, "#030511a6"],
    [1, "#03051100"],
  ]);
  if (!shadow) return;
  c.save();
  c.globalAlpha *= strength;
  const h = 3 + radius * 0.096;
  c.drawImage(shadow, x - radius, y - h, radius * 2, h * 2);
  c.restore();
}

function groundShadow(c: Pen, g: Escape, x: number, y: number, radius: number) {
  let distance = 150;
  for (const l of g.ledges) {
    if (!l.broken && l.x <= x && x <= l.x + l.w && l.y >= y - 3) distance = Math.min(distance, l.y - y);
  }
  if (distance < 150) contact(c, x, y + distance, radius + distance * 0.08, sat(1 - distance / 150) ** 2);
}

function drawPlayer(
  c: Pen,
  g: Escape,
  t: number,
  reduce: boolean,
  camState: CamState,
) {
  const p = g.player;
  const dir = g.parryTimer > 0 ? g.face : g.dash > 0 ? g.dashDir :
    g.showingStrike && (g.cutting || g.swing > g.swingDuration * 0.18) ? g.strike : g.wallSlide !== 0 ? -g.wallSlide : g.face;
  joint(c, p.x, p.y);
  c.scale(dir, 1);
  litPose(c, g, p.x, dir, target => drawRunner(target, g, reduce, camState.landSquash, g.shadeActive));
  c.restore();

  // Wall-slide friction sparks
  if (g.wallSlide !== 0 && !reduce) {
    const wx = p.x + g.wallSlide * 11;
    for (let i = 0; i < 3; i++) {
      const sy = p.y - 16 - posMod(t * 140 + i * 19, 28);
      const sxOff = -g.wallSlide * (2 + posMod(t * 50 + i * 7, 8));
      circle(c, wx + sxOff, sy, 2, i === 0 ? WHITE : "#ffdc66");
    }
  }
}

function drawEnemy(c: Pen, e: Enemy, g: Escape, t: number, reduce: boolean) {
  const hurt = e.hit > 0;
  const isBoss = e.kind === "boss";
  const cfg = isBoss
    ? (e.bossId ? BOSS_BY_ID[e.bossId] : undefined) ?? g.activeBossConfig
    : undefined;
  const k = isBoss && cfg ? cfg.scale : e.large ? 1.46 : 1;
  c.save();
  groundShadow(c,g,e.x,e.y,(cfg ? 35 : 25)*k);
  if (cfg) drawBossTell(c, g, e, cfg, reduce);
  else if (e.windup > 0 && e.frozen <= 0) {
    const len = e.large ? 140 : 100;
    c.save();
    c.translate(e.x, e.y);
    c.scale(e.dir, 1);
    drawCharge(c, len, e.windup, reduce);
    c.restore();
  }

  c.save();
  c.translate(e.x, e.y);
  // Crisp kinetic hit-squash & knockback tilt when struck!
  if (hurt && !reduce) {
    const hRatio = sat(e.hit / 0.16);
    const tilt = Math.sign(e.push || -e.dir) * 0.12 * hRatio;
    c.rotate(tilt);
    c.scale(1 - 0.12 * hRatio, 1 + 0.12 * hRatio);
  }
  c.scale(e.dir * k, k);
  if (!cfg && e.lunge > 0 && !reduce && !e.frozen) rushArt(c, e, t);
  if (cfg) drawBossBody(c, g, e, cfg, reduce);
  else litPose(c,g,e.x,e.dir,target => drawJailer(target, e, g, undefined, reduce));
  c.restore();

  if (isBoss && cfg) {
    if (e.sweepActive && e.sweepActive > 0) drawCleave(c, g, e, cfg, reduce);

    if (e.parryStance > 0) {
      const parryCol = cfg.id === "magellan" && g.phase >= 3 ? "#ff4969" : cfg.accent;
      drawBossParry(c, g, e, cfg, reduce);
      label(c, e.x, e.y - (cfg.id === "magellan" ? 98 : 88) * k, "GUARD", parryCol, 13);
    }

    if (e.stagger > 0) {
      const starY = e.y - 78 * k;
      for (let i = 0; i < 3; i++) {
        const a = (reduce ? 0 : t * 4.6) + (i * Math.PI * 2) / 3;
        const sx = e.x + Math.cos(a) * (18 * k);
        const sy = starY + Math.sin(a) * 8;
        star4(c, sx, sy, 8, 3, a, GOLD);
      }
      label(c, e.x, starY - 16, "STAGGERED", "#69ffe6", 13);
    } else if (g.bossExposed !== null) {
      const tagY = e.y - 82 * k;
      const tagText =
        g.bossExposed === "overheat"
          ? "OVERHEAT 1.5×"
          : g.bossExposed === "wedged"
            ? "WEDGED"
            : g.bossExposed === "dazed"
              ? "DIZZY"
              : g.bossExposed === "recoil"
                ? "RECOIL"
                : "EXHAUSTED";
      const tagCol = g.bossExposed === "overheat" ? "#ff9b54" : "#69ffe6";
      label(c, e.x, tagY, tagText, tagCol, 13);
    }
  }

  // Danger telegraph glint (rotating 4-point star flare on windup)
  if (!cfg && e.kind !== "flyer" && e.windup > 0 && e.frozen <= 0) {
    const gx = e.x + e.dir * (e.kind === "beast" ? 16 : 18) * k;
    const gy = e.y - (e.kind === "beast" ? 24 : e.kind === "shield" ? 34 : 38) * k;
    const gCol = e.kind === "beast" ? "#cdff82" : e.kind === "shield" ? "#60dbff" : "#ff893a";
    const pulse = reduce ? 1 : 0.85 + Math.sin(t * 36) * 0.25;
    star4(c, gx, gy, 18 * pulse, 4.2 * pulse, reduce ? 0 : t * 8, gCol);
    star4(c, gx, gy, 10 * pulse, 2.3 * pulse, reduce ? 0 : -t * 10, WHITE);
  }

  // Status effects: Frozen, Chill, Burn, Stun
  if (e.frozen > 0) {
    c.save();
    c.translate(e.x, e.y);
    c.scale(k, k);
    drawIce(c, e.kind === "flyer");
    c.restore();
  } else if (e.chill > 0) {
    circle(c, e.x, e.y - 28 * k, 18 * k, "rgba(121, 235, 255, 0.18)");
  }
  if (e.burn > 0) {
    for (let i = 0; i < 3; i++) {
      const fx = e.x + (i - 1) * 10 * k;
      const fy = e.y - 18 * k - posMod(t * 60 + i * 17, 28 * k);
      circle(c, fx, fy, 4.5, i % 2 ? "#ff6830" : "#ffd85a");
    }
  }
  if (e.stun > 0 && !reduce) {
    c.strokeStyle = "#fff752";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(e.x - 14, e.y - 44 * k);
    c.lineTo(e.x - 4, e.y - 36 * k);
    c.lineTo(e.x + 6, e.y - 46 * k);
    c.lineTo(e.x + 14, e.y - 38 * k);
    c.stroke();
  }

  // Compact health bar & boss nameplate
  const showBar = isBoss ? g.arenaState !== "locked" && e.hp < e.max : !g.campaign || e.hp < e.max;
  if (showBar) {
    const barY = e.kind === "flyer" ? e.y - 39 * k : e.y - (isBoss ? 91 : 80) * k;
    const barW = isBoss ? 92 : 44;
    const barCol =
      isBoss && cfg
        ? cfg.id === "magellan" && g.phase >= 3
          ? "#ff3b6b"
          : cfg.accent
        : "#ff4d5a";
    joint(c, e.x, barY + 3.5);
    c.scale(barW / 44, 1);
    cel(c, INK, "M-28 0 L-23 -4 H23 L28 0 L23 4 H-23Z", 0);
    cel(c, "#70566d", "M-25 0 L-22 -2 H22 L25 0 L22 2 H-22Z", 0);
    cel(c, "#361e36", "M-22 -1.5 H22 V1.5 H-22Z", 0);
    c.restore();
    box(c, e.x - barW / 2, barY + 2, (barW * Math.max(0, e.hp)) / e.max, 3, barCol);
    if (isBoss && cfg) {
      label(c, e.x, barY - 8, cfg.name.toUpperCase(), GOLD, 12);
    }
  }

  c.restore();
}

// ============================================================================
// FRUIT-COLORED 4-DIRECTIONAL MELEE SMEARS, SPELLS & IMPACTS
// ============================================================================
function drawImpacts(c: Pen, g: Escape, reduce: boolean) {
  for (const f of g.effects) {
    if (f.kind === "slam") continue;
    const maxAge = f.kind === "roar" || f.kind === "ko" ? .44 : .24;
    const t = limit(f.age / maxAge, 0, 1);
    c.save();
    c.translate(f.x, f.y);
    c.globalAlpha = 1 - t * t;

    if (f.kind === "parryPerfect") {
      c.globalAlpha = 1;
      drawPerfectParry(c, t, Math.sign(f.x - g.player.x) || g.face, reduce);
    } else if (f.kind === "postureBreak") {
      drawBrokenSeal(c, t, reduce);
    } else if (f.kind === "riposte") {
      drawRiposte(c, t, f.angle < 0 ? -1 : 1, reduce);
    } else if (f.kind === "chargeSlash") {
      c.rotate(f.angle);
      drawChargeSlash(c, t, g.spec.reach, reduce);
    } else if (f.kind === "sweetspot") {
      c.globalAlpha = 1;
      drawSweetspot(c, t, f.color, reduce);
    } else if (f.kind === "bump") {
      c.globalAlpha = 1;
      drawBump(c, t, f.color, reduce);
    } else if (f.kind === "ko") {
      c.globalAlpha = 1;
      drawKoBurst(c, t, f.color, reduce);
    } else if (f.kind === "wallSlam") {
      c.globalAlpha = 1;
      drawBump(c, t, "#ffe47a", reduce);
      star4(c, 0, 0, 28 * (1 - t * 0.4), 5, t * 3, WHITE);
    } else if (f.kind === "antiPogoStrike") {
      // Keep the full active volume visible via the tell even after this impulse ends.
      if (!g.bossAntiPogoTell && !g.parryFlashTimer) drawUpwardStrike(c, 86, 86, t, reduce);
    } else if (f.kind === "relicPickup") {
      c.globalAlpha = 1;
      if (g.relicBanner?.kind !== "collected") drawRelicBurst(c, t, reduce);
    } else if (f.kind === "dust") {
      if (!reduce) drawDust(c, t, f.angle);
    } else if (f.kind === "roar") {
      const transition = g.phaseBanner && g.bossMove === "roar";
      const r1 = 22 + t * (transition && !reduce ? 338 : 195);
      const r2 = 12 + t * (transition && !reduce ? 248 : 135);
      if (transition && !reduce) for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5;
        star4(c, Math.cos(a) * r2, Math.sin(a) * r2, 12 * (1 - t), 3 * (1 - t), a, GOLD);
      }
      c.strokeStyle = f.color;
      c.lineWidth = 6 * (1 - t);
      c.beginPath();
      c.arc(0, 0, r1, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = WHITE;
      c.lineWidth = 3 * (1 - t);
      c.beginPath();
      c.arc(0, 0, r2, 0, Math.PI * 2);
      c.stroke();
    } else if (f.kind === "crystal") {
      // Cyan diamond shatter burst
      const r = 14 + t * 44;
      c.strokeStyle = f.color;
      c.lineWidth = 3 * (1 - t);
      c.beginPath();
      c.moveTo(0, -r);
      c.lineTo(r * 0.72, 0);
      c.lineTo(0, r);
      c.lineTo(-r * 0.72, 0);
      c.closePath();
      c.stroke();
      star4(c, 0, 0, 20 * (1 - t * 0.5), 4, t * 2, WHITE);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + 0.3;
        const d = (12 + t * 34) * (reduce ? 0.4 : 1);
        circle(c, Math.cos(a) * d, Math.sin(a) * d, 3 * (1 - t), i % 2 ? WHITE : f.color);
      }
    } else if (f.kind === "pogo") {
      c.strokeStyle = f.color;
      c.lineWidth = 4 * (1 - t);
      c.beginPath();
      c.ellipse(0, 0, 16 + t * 34, 8 + t * 14, 0, 0, Math.PI * 2);
      c.stroke();
      for (let i = -2; i <= 2; i++) {
        const sx = i * (8 + t * 14);
        const sy = 4 + t * 22;
        circle(c, sx, sy, 3 * (1 - t), i % 2 ? WHITE : f.color);
      }
    } else if (f.kind === "clink") {
      star4(c, 0, 0, 22 * (1 - t * 0.4), 3, 0.3, WHITE);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + 0.25;
        const d = (14 + t * 44) * (reduce ? 0.4 : 1);
        c.strokeStyle = i % 2 ? WHITE : f.color;
        c.lineWidth = 2.5 * (1 - t);
        c.beginPath();
        c.moveTo(Math.cos(a) * d * 0.5, Math.sin(a) * d * 0.5);
        c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
        c.stroke();
      }
    } else if (f.kind === "parry") {
      star4(c, 0, 0, 32 * (1 - t * 0.3), 5, t * 2, WHITE);
      c.strokeStyle = f.color;
      c.lineWidth = 3.5 * (1 - t);
      c.beginPath();
      c.arc(0, 0, 14 + t * 42, 0, Math.PI * 2);
      c.stroke();
    } else {
      c.rotate(f.angle);
      drawHit(c, t, f.color, reduce);
    }

    c.restore();
  }
}

function drawBossBlast(c: Pen, bl: BossBlast, t: number, reduce: boolean) {
  // Magellan Kinjite Tidal Wall — towering full-height crimson venom curtain (Shade Cloak test!)
  if (bl.kind === "tidalWall") {
    const hw = (bl.width ?? 46) * 0.5;
    const bh = bl.height ?? 390;
    const d = bl.dir ?? 1;
    const col = bl.color || "#ff3b6b";
    c.save();
    if (bl.warn > 0) {
      const pulse = reduce ? 0.8 : 0.55 + 0.45 * Math.abs(Math.sin(t * 26));
      c.fillStyle = hexToRgba(col, 0.24 * pulse);
      c.fillRect(bl.x - hw, bl.y - bh, hw * 2, bh);
      c.strokeStyle = col;
      c.lineWidth = 3;
      c.setLineDash([12, 8]);
      c.beginPath();
      c.moveTo(bl.x + d * hw, bl.y - bh);
      c.lineTo(bl.x + d * hw, bl.y);
      c.stroke();
      c.setLineDash([]);
      label(c, bl.x + d * 44, bl.y - bh * 0.5, d > 0 ? "TIDAL →" : "← TIDAL", col, 13);
    } else if (bl.active > 0) {
      wash(c, bl.x - hw, bl.y - bh, hw * 2, bh, [[0, "#1c041ee0"], [.5, col + "eb"], [1, "#ffdce8f2"]], true);
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.strokeRect(bl.x - hw, bl.y - bh, hw * 2, bh);
      // Swirling vertical venom veins inside wall
      c.strokeStyle = WHITE;
      c.lineWidth = 2.2;
      c.beginPath();
      for (let i = 0; i < 4; i++) {
        const vx = bl.x - hw * 0.5 + i * (hw * 0.35);
        c.moveTo(vx, bl.y);
        for (let y = bl.y; y >= bl.y - bh; y -= 32) {
          c.lineTo(vx + Math.sin(t * 18 + y * 0.04 + i) * 5, y);
        }
      }
      c.stroke();
    }
    c.restore();
    return;
  }

  // Garmr Glacial Breath — sweeping frost cone (0° -> 55° upward)
  if (bl.kind === "breath") {
    const dir = bl.dir ?? 1;
    const ang = bl.angle ?? 0;
    const spread = bl.spread ?? 0.22;
    const col = bl.color || "#9be8ff";
    c.save();
    c.translate(bl.x, bl.y);
    c.scale(dir, 1);
    const fade = limit(bl.active / 0.16, 0, 1);
    c.globalAlpha = fade;
    c.save();
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, bl.r, ang - spread, ang + spread);
    c.closePath();
    c.clip();
    glowAt(c, 0, 0, bl.r, [[0, "#ffffffeb"], [.42, col + "ad"], [1, col + "14"]]);
    c.restore();
    c.strokeStyle = WHITE;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(ang - spread) * bl.r, Math.sin(ang - spread) * bl.r);
    c.moveTo(0, 0);
    c.lineTo(Math.cos(ang + spread) * bl.r, Math.sin(ang + spread) * bl.r);
    c.stroke();
    // Frost shard streaks streaming through the cone
    if (!reduce) {
      for (let i = 0; i < 8; i++) {
        const frac = posMod(t * 2.8 + i * 0.17, 1);
        const a = ang + ((i % 5) - 2) * (spread * 0.42);
        const d0 = 24 + frac * (bl.r - 48);
        c.strokeStyle = i % 2 ? WHITE : col;
        c.lineWidth = 2.5 * (1 - frac * 0.5);
        c.beginPath();
        c.moveTo(Math.cos(a) * d0, Math.sin(a) * d0);
        c.lineTo(Math.cos(a) * (d0 + 36), Math.sin(a) * (d0 + 36));
        c.stroke();
      }
    }
    c.restore();
    return;
  }

  if (bl.kind === "tendril") {
    const d = bl.dir ?? 1;
    const bw = bl.width ?? 680;
    const bh = bl.height ?? 92;
    if (bw <= 1 || bh <= 1) return;
    const x0 = d > 0 ? bl.x : bl.x - bw;
    const x1 = d > 0 ? bl.x + bw : bl.x;
    const y0 = bl.y - bh;
    const col = bl.color || "#ff3b6b";

    c.save();
    if (bl.warn > 0) {
      const warnP = 1 - limit(bl.warn / 0.42, 0, 1);
      const pulse = reduce ? 0.8 : 0.5 + 0.5 * Math.abs(Math.sin(t * 28));

      // Low crimson-violet floor warning band across [x0..x1] x [y - height..y]
      wash(c, x0, y0, bw, bh, [[0, "#74125c2e"], [.65, "#d21c5657"], [1, "#ff386a8f"]], false, .55 + .45 * warnP);

      // Dashed top ceiling clearance boundary so player reads exact 92px jump height
      c.strokeStyle = hexToRgba(col, 0.58 + 0.34 * pulse);
      c.lineWidth = 2.2;
      c.setLineDash([12, 8]);
      c.lineDashOffset = reduce ? 0 : -d * t * 150;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y0);
      c.stroke();
      c.setLineDash([]);

      // Glowing crimson floor surge rail
      c.fillStyle = hexToRgba(col, 0.75 * pulse);
      c.fillRect(x0, bl.y - 4, bw, 4);

      // Flickering directional warning chevrons marching across the band
      const chevStep = 64;
      const chevShift = reduce ? 0 : posMod(t * 210, chevStep);
      const midY = bl.y - bh * 0.48;
      c.lineWidth = 3;
      c.lineCap = "round";
      c.lineJoin = "round";
      for (let off = 24; off < bw - 18; off += chevStep) {
        const cx = d > 0 ? bl.x + posMod(off + chevShift, bw - 12) : bl.x - posMod(off + chevShift, bw - 12);
        const flick = reduce ? 0.85 : 0.45 + 0.55 * Math.abs(Math.sin(t * 32 + off * 0.09));
        c.strokeStyle = flick > 0.8 ? hexToRgba(WHITE, flick * 0.85) : hexToRgba(col, flick);
        c.beginPath();
        c.moveTo(cx - d * 9, midY - 12);
        c.lineTo(cx + d * 6, midY);
        c.lineTo(cx - d * 9, midY + 12);
        c.stroke();
      }

      // Gathering dark obsidian-crimson coil flare at origin
      circle(c, bl.x, midY, 16 + warnP * 14, "rgba(18, 6, 28, 0.72)");
      star4(c, bl.x, midY, 18 + warnP * 14, 4, reduce ? 0 : t * 7, col);
      circle(c, bl.x, midY, 5, WHITE);
    } else if (bl.active > 0) {
      const p = 1 - limit(bl.active / 0.72, 0, 1);
      const fade = limit(bl.active / 0.16, 0, 1);
      const ext = limit(p / 0.15, 0.24, 1);
      const reach = bw * ext;
      const ax0 = d > 0 ? bl.x : bl.x - reach;
      c.globalAlpha = fade;

      // Dark void-crimson low mist backing across active tendril sweep
      wash(c, ax0, y0, reach, bh, [[0, "#1804181f"], [.35, "#2a061e6b"], [1, "#120414a3"]]);

      // 6 writhing jagged obsidian-crimson Hydra tendrils filling height = 92px above floor
      const tendrilCount = 6;
      const segs = 11;
      c.lineCap = "round";
      c.lineJoin = "miter";
      for (let ti = 0; ti < tendrilCount; ti++) {
        const laneFrac = ti / (tendrilCount - 1);
        const laneY = bl.y - 10 - laneFrac * (bh - 20);
        const lenScale = 0.88 + ((ti * 7) % 3) * 0.06;
        const pts: [number, number][] = [];

        for (let s = 0; s <= segs; s++) {
          const frac = s / segs;
          const px = bl.x + d * reach * frac * lenScale;
          const wave = reduce
            ? Math.sin(s * 1.35 + ti * 1.8) * 7
            : Math.sin(t * 24 - s * 1.15 + ti * 1.75) * (5 + frac * 11);
          const jag = s === 0 ? 0 : ((s + ti) % 2 === 0 ? 1 : -1) * (4.2 * (1 - frac * 0.45));
          const py = limit(laneY + wave + jag, y0 + 3, bl.y - 3);
          pts.push([px, py]);
        }

        const trace = () => {
          c.beginPath();
          c.moveTo(pts[0][0], pts[0][1]);
          for (let s = 1; s < pts.length; s++) {
            c.lineTo(pts[s][0], pts[s][1]);
          }
        };

        // Obsidian outer tendril body
        trace();
        c.strokeStyle = "#090414";
        c.lineWidth = ti % 2 === 0 ? 13 : 11;
        c.stroke();

        // Crimson-violet Hydra inner body
        trace();
        c.strokeStyle = ti % 2 === 0 ? col : "#9e1754";
        c.lineWidth = ti % 2 === 0 ? 7.5 : 6;
        c.stroke();

        // Hot luminous specular spine
        trace();
        c.strokeStyle = ti % 2 === 0 ? "#ffb6ca" : "#e59aff";
        c.lineWidth = 2;
        c.stroke();

        // Jagged barbed whip tip
        const [tipX, tipY] = pts[pts.length - 1];
        c.fillStyle = ti % 2 === 0 ? col : "#d580ff";
        c.strokeStyle = INK;
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(tipX + d * 14, tipY);
        c.lineTo(tipX - d * 5, tipY - 6);
        c.lineTo(tipX - d * 2, tipY);
        c.lineTo(tipX - d * 5, tipY + 6);
        c.closePath();
        c.fill();
        c.stroke();
      }

      // Eruption void-maw origin burst
      const mawY = bl.y - bh * 0.48;
      c.fillStyle = "#0a0416";
      c.beginPath();
      c.ellipse(bl.x, mawY, 18, bh * 0.46, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = col;
      c.lineWidth = 2.8;
      c.stroke();
      star4(c, bl.x + d * 6, mawY, 22, 5, reduce ? 0 : t * 11, WHITE);
    }
    c.restore();
    return;
  }

  // Circular blasts: "cyclone" (Garmr) and "focus" (Magellan)
  const r = bl.r;
  if (r <= 1) return;

  if (bl.kind === "cyclone") {
    const col = bl.color || "#9be8ff";
    c.save();
    if (bl.warn > 0) {
      const warnP = 1 - limit(bl.warn / 0.34, 0, 1);
      const pulse = reduce ? 0.85 : 0.65 + 0.35 * Math.abs(Math.sin(t * 28));

      // Translucent glacial fill preview
      circle(c, bl.x, bl.y, r, hexToRgba(col, 0.08 + warnP * 0.14));

      // Pulsing dashed glacial ring
      c.strokeStyle = hexToRgba(col, 0.62 + 0.36 * pulse);
      c.lineWidth = 3.2;
      c.setLineDash([12, 8]);
      c.lineDashOffset = reduce ? 0 : -t * 95;
      c.beginPath();
      c.arc(bl.x, bl.y, r, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);

      c.strokeStyle = hexToRgba(WHITE, 0.38 * pulse);
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(bl.x, bl.y, Math.max(8, r - 6), 0, Math.PI * 2);
      c.stroke();

      // Inward-spinning frost needles
      const needles = 8;
      for (let i = 0; i < needles; i++) {
        const baseA = (i * Math.PI * 2) / needles + (reduce ? 0 : t * 4.8 + warnP * 2.1);
        const dist = r * (1.06 - warnP * 0.54);
        const nx = bl.x + Math.cos(baseA) * dist;
        const ny = bl.y + Math.sin(baseA) * dist;
        c.save();
        c.translate(nx, ny);
        c.rotate(baseA + Math.PI + 0.38);
        c.fillStyle = i % 2 === 0 ? WHITE : col;
        c.strokeStyle = INK;
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(13, 0);
        c.lineTo(0, -3.4);
        c.lineTo(-9, 0);
        c.lineTo(0, 3.4);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }

      star4(c, bl.x, bl.y, 12 + warnP * 16, 3.5, reduce ? 0 : t * 6, WHITE);
    } else if (bl.active > 0) {
      const fade = limit(bl.active / 0.16, 0, 1);
      c.globalAlpha = fade;

      // Swirling translucent frost vortex fill
      glowAt(c, bl.x, bl.y, r, [[0, "#ebfdffad"], [.45, col + "66"], [.82, col + "38"], [1, "#baf5ff85"]]);

      // Concentric rotating ice crescents
      const rings: [number, number, number][] = [
        [r * 0.38, 10.5, 3],
        [r * 0.66, -7.8, 3],
        [r * 0.88, 12.2, 4],
      ];
      c.lineCap = "round";
      for (let ri = 0; ri < rings.length; ri++) {
        const [rr, spd, count] = rings[ri];
        const rot = reduce ? ri * 0.7 : t * spd + ri * 1.1;
        for (let i = 0; i < count; i++) {
          const a0 = rot + (i * Math.PI * 2) / count;
          const span = ri === 2 ? 0.85 : 1.05;
          c.strokeStyle = i % 2 === 0 ? WHITE : col;
          c.lineWidth = ri === 2 ? 5.5 : 4.2;
          c.beginPath();
          c.arc(bl.x, bl.y, rr, a0, a0 + span);
          c.stroke();

          // Leading crystal crescent tip
          const tipA = a0 + span;
          const tx = bl.x + Math.cos(tipA) * rr;
          const ty = bl.y + Math.sin(tipA) * rr;
          star4(c, tx, ty, 7, 2.2, tipA, WHITE);
        }
      }

      // Orbiting frost crystal shards inside vortex
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI * 2) / 10 + (reduce ? 0 : t * (6 + (i % 3) * 2.5));
        const dist = r * (0.28 + ((i * 23) % 62) / 100);
        const sx = bl.x + Math.cos(a) * dist;
        const sy = bl.y + Math.sin(a) * dist;
        c.save();
        c.translate(sx, sy);
        c.rotate(a + Math.PI / 4);
        c.fillStyle = i % 2 === 0 ? WHITE : col;
        c.fillRect(-3, -3, 6, 6);
        c.restore();
      }

      // Bright white-cyan outer rim
      c.strokeStyle = hexToRgba(col, 0.75);
      c.lineWidth = 6.5;
      c.beginPath();
      c.arc(bl.x, bl.y, r, 0, Math.PI * 2);
      c.stroke();

      c.strokeStyle = WHITE;
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(bl.x, bl.y, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
    return;
  }

  // kind === "focus" (Magellan Pure Vessel Focus Spheres)
  const col = bl.color || "#d580ff";
  const estWarn = r >= 130 ? 0.62 : 1.15;
  const estActive = r >= 130 ? 0.45 : 0.36;

  c.save();
  if (bl.warn > 0) {
    const remainFrac = limit(bl.warn / estWarn, 0, 1);
    const warnP = 1 - remainFrac;
    const urgent = bl.warn < 0.22;
    const pulse = reduce ? 0.85 : 0.62 + 0.38 * Math.abs(Math.sin(t * (urgent ? 36 : 18)));

    // Soft gothic warning field filling exact blast radius
    glowAt(c, bl.x, bl.y, r, [[0, col + "66"], [.7, col + "33"], [1, col + "61"]], .55 + .45 * warnP);

    // Clean pulsing gothic warning circle perimeter
    c.strokeStyle = hexToRgba(col, 0.72 + 0.26 * pulse);
    c.lineWidth = 3;
    c.beginPath();
    c.arc(bl.x, bl.y, r, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = hexToRgba(WHITE, 0.38 * pulse);
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(bl.x, bl.y, Math.max(8, r - 6), 0, Math.PI * 2);
    c.stroke();

    // 4 Pure Vessel gothic cardinal seal diamonds on the blast circumference
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const dx = bl.x + Math.cos(a) * r;
      const dy = bl.y + Math.sin(a) * r;
      c.fillStyle = urgent ? WHITE : col;
      c.strokeStyle = INK;
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(dx, dy - 5);
      c.lineTo(dx + 5, dy);
      c.lineTo(dx, dy + 5);
      c.lineTo(dx - 5, dy);
      c.closePath();
      c.fill();
      c.stroke();
    }

    // Inward-shrinking concentric charge ring (exact detonation timer cue!)
    const chargeR = r * Math.max(0.08, remainFrac);
    c.strokeStyle = hexToRgba(col, 0.52);
    c.lineWidth = 6;
    c.beginPath();
    c.arc(bl.x, bl.y, chargeR, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = WHITE;
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(bl.x, bl.y, chargeR, 0, Math.PI * 2);
    c.stroke();

    // Center focus sigil
    star4(c, bl.x, bl.y, 10 + warnP * 16, 3 + warnP * 2.5, reduce ? 0 : t * 4.5, urgent ? WHITE : col);
    circle(c, bl.x, bl.y, 3.5 + warnP * 3, WHITE);
  } else if (bl.active > 0) {
    const p = 1 - limit(bl.active / estActive, 0, 1);
    const fade = limit(bl.active / 0.14, 0, 1);
    c.globalAlpha = fade;

    // Radiant venom / crimson orb blast
    glowAt(c, bl.x, bl.y, r, [[0, "#fffbeaf0"], [.35, col + "c7"], [.78, col + "70"], [1, col + "bd"]]);

    // Bright luminous inner core
    circle(c, bl.x, bl.y, r * Math.max(0.18, 0.42 - p * 0.14), WHITE);

    // Jagged radial energy arcs crackling across sphere
    const arcCount = 8;
    for (let i = 0; i < arcCount; i++) {
      const a = (i * Math.PI * 2) / arcCount + (reduce ? 0 : t * 3.5);
      const perp = a + Math.PI * 0.5;
      const j1 = reduce ? 6 : Math.sin(t * 34 + i * 2.3) * 14;
      const j2 = reduce ? -6 : Math.cos(t * 29 + i * 1.9) * 14;
      const r1 = r * 0.25;
      const r2 = r * 0.55;
      const r3 = r * 0.8;
      const r4 = r * 0.98;

      c.strokeStyle = i % 2 === 0 ? WHITE : col;
      c.lineWidth = i % 2 === 0 ? 2.6 : 3.2;
      c.beginPath();
      c.moveTo(bl.x + Math.cos(a) * r1, bl.y + Math.sin(a) * r1);
      c.lineTo(bl.x + Math.cos(a) * r2 + Math.cos(perp) * j1, bl.y + Math.sin(a) * r2 + Math.sin(perp) * j1);
      c.lineTo(bl.x + Math.cos(a) * r3 + Math.cos(perp) * j2, bl.y + Math.sin(a) * r3 + Math.sin(perp) * j2);
      c.lineTo(bl.x + Math.cos(a) * r4, bl.y + Math.sin(a) * r4);
      c.stroke();
    }

    // Crisp blast rim at exact r
    c.strokeStyle = WHITE;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(bl.x, bl.y, r, 0, Math.PI * 2);
    c.stroke();

    // Expanding outer shock-ring
    const shockR = r * (0.86 + p * 0.34);
    c.strokeStyle = col;
    c.lineWidth = Math.max(1.5, 6 * (1 - p));
    c.beginPath();
    c.arc(bl.x, bl.y, shockR, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = WHITE;
    c.lineWidth = Math.max(1, 2.5 * (1 - p));
    c.beginPath();
    c.arc(bl.x, bl.y, shockR - 2, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

function drawSnareLines(c: Pen, lines: SnareLine[], t: number, reduce: boolean) {
  for (const sn of lines) {
    c.save();
    if (sn.warn > 0) {
      const pulse = reduce ? 0.8 : 0.5 + 0.5 * Math.abs(Math.sin(t * 26));
      c.strokeStyle = hexToRgba(sn.color, 0.45 + 0.45 * pulse);
      c.lineWidth = 2.2;
      c.setLineDash([10, 8]);
      c.lineDashOffset = reduce ? 0 : -t * 140;
      c.beginPath();
      c.moveTo(sn.x1, sn.y1);
      c.lineTo(sn.x2, sn.y2);
      c.stroke();
      c.setLineDash([]);
      circle(c, sn.x1, sn.y1, 5, sn.color);
      circle(c, sn.x2, sn.y2, 5, sn.color);
    } else if (sn.active > 0) {
      const fade = limit(sn.active / 0.12, 0, 1);
      c.globalAlpha = fade;
      c.strokeStyle = hexToRgba(sn.color, 0.45);
      c.lineWidth = 11;
      c.beginPath();
      c.moveTo(sn.x1, sn.y1);
      c.lineTo(sn.x2, sn.y2);
      c.stroke();
      c.strokeStyle = sn.color;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(sn.x1, sn.y1);
      c.lineTo(sn.x2, sn.y2);
      c.stroke();
      c.strokeStyle = WHITE;
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(sn.x1, sn.y1);
      c.lineTo(sn.x2, sn.y2);
      c.stroke();
    }
    c.restore();
  }
}

function drawArenaTraps(c: Pen, traps: ArenaTrap[], t: number, reduce: boolean) {
  for (const tr of traps) {
    c.save();
    if (tr.kind === "caltrop") {
      if (tr.warn > 0) {
        const pulse = reduce ? 0.8 : 0.5 + 0.5 * Math.abs(Math.sin(t * 24));
        c.strokeStyle = hexToRgba(tr.color, 0.55 * pulse);
        c.lineWidth = 2.5;
        c.setLineDash([8, 6]);
        c.beginPath();
        c.moveTo(tr.x, tr.y - 240);
        c.lineTo(tr.x, tr.y);
        c.stroke();
        c.setLineDash([]);
        star4(c, tr.x, tr.y - 6, 12, 3, reduce ? 0 : t * 7, WHITE);
      } else {
        // Jagged upright glowing cyan Ice Fang (destructible & pogoable!)
        c.translate(tr.x, tr.y);
        c.fillStyle = "#296999";
        c.strokeStyle = INK;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(-16, 0);
        c.lineTo(-10, -22);
        c.lineTo(-4, -12);
        c.lineTo(0, -32);
        c.lineTo(5, -13);
        c.lineTo(11, -21);
        c.lineTo(16, 0);
        c.closePath();
        c.fill();
        c.stroke();
        c.fillStyle = tr.color;
        c.beginPath();
        c.moveTo(-8, -2);
        c.lineTo(0, -29);
        c.lineTo(8, -2);
        c.closePath();
        c.fill();
        c.fillStyle = WHITE;
        c.beginPath();
        c.moveTo(-2, -6);
        c.lineTo(0, -27);
        c.lineTo(3, -10);
        c.closePath();
        c.fill();
      }
    } else if (tr.kind === "slag") {
      const fade = limit(tr.life / 0.35, 0, 1);
      c.globalAlpha = tr.warn > 0 ? 0.45 : fade;
      c.fillStyle = hexToRgba(tr.color, 0.32);
      c.beginPath();
      c.ellipse(tr.x, tr.y - 2, tr.r * 1.18, 9, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = tr.color;
      c.beginPath();
      c.ellipse(tr.x, tr.y - 2, tr.r, 5.5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#ffe074";
      c.beginPath();
      c.ellipse(tr.x, tr.y - 3, tr.r * 0.58, 2.8, 0, 0, Math.PI * 2);
      c.fill();
      if (!reduce && tr.warn <= 0) {
        const by = tr.y - 6 - posMod(t * 28 + tr.x, 12);
        circle(c, tr.x + Math.sin(t * 8 + tr.x) * (tr.r * 0.45), by, 2.4, WHITE);
      }
    } else if (tr.kind === "chloroMine") {
      // Magellan Chloro-Ball Mine with crisp circular blast-zone countdown ring!
      const blastR = tr.blastR ?? 88;
      const frac = limit(tr.warn / 1.25, 0, 1);
      const pulse = reduce ? 0.8 : 0.6 + 0.4 * Math.abs(Math.sin(t * (tr.warn < 0.35 ? 36 : 16)));
      c.strokeStyle = hexToRgba(tr.color, 0.58 + 0.38 * pulse);
      c.lineWidth = 2.4;
      c.setLineDash([8, 6]);
      c.beginPath();
      c.arc(tr.x, tr.y, blastR, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      // Shrinking detonation timer ring
      c.strokeStyle = WHITE;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(tr.x, tr.y, Math.max(10, blastR * frac), 0, Math.PI * 2);
      c.stroke();
      // Pulsing toxic orb core
      circle(c, tr.x, tr.y, tr.r * (0.9 + 0.16 * pulse), INK);
      circle(c, tr.x, tr.y, tr.r * (0.76 + 0.14 * pulse), tr.color);
      circle(c, tr.x - 4, tr.y - 4, 4.5, WHITE);
    }
    c.restore();
  }
}

function drawBossMirages(c: Pen, mirages: BossMirage[], t: number, reduce: boolean) {
  for (const mr of mirages) {
    c.save();
    const isWarn = (mr.warn ?? 0) > 0;
    const alpha = isWarn ? 0.48 : 0.65 * limit(mr.life / 0.25, 0, 1);
    c.globalAlpha = alpha;
    if (isWarn && mr.targetX !== undefined && mr.targetY !== undefined) {
      c.strokeStyle = hexToRgba(mr.color, 0.55);
      c.lineWidth = 2.2;
      c.setLineDash([8, 6]);
      c.beginPath();
      c.moveTo(mr.x, mr.y);
      c.lineTo(mr.targetX, mr.targetY);
      c.stroke();
      c.setLineDash([]);
    }
    c.translate(mr.x, mr.y);
    c.scale(mr.dir, 1);
    if (mr.kind === "wolf") {
      // Spectral frost-wolf leaping silhouette (pogoable!)
      cel(c, mr.color, "M-34 -16 Q-20 -34 6 -28 L26 -36 L22 -24 L36 -18 L20 -10 L8 0 L-8 -6 L-28 0 L-22 -12Z", 1.8, WHITE);
      circle(c, 18, -22, 3, WHITE);
      if (!reduce) {
        c.strokeStyle = WHITE;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(-26, -16);
        c.lineTo(-56, -12 + Math.sin(t * 24) * 4);
        c.stroke();
      }
    } else {
      // Golden translucent Manticore Dune Mirage silhouette!
      cel(c, mr.color, "M-36 -28 Q-12 -52 14 -38 L34 -24 L18 -14 L26 -4 L-6 -8 L-28 4 L-18 -14Z", 1.8, WHITE);
      circle(c, 16, -26, 3.5, WHITE);
    }
    c.restore();
  }
}

function drawBossBlasts(
  c: Pen,
  g: Escape,
  reduce: boolean,
  inView?: (x0: number, y0: number, x1: number, y1: number, pad?: number) => boolean,
) {
  const t = reduce ? 0 : g.local;

  for (const bl of g.blasts) {
    if (inView) {
      if (bl.kind === "tendril") {
        const d = bl.dir ?? 1;
        const bw = bl.width ?? 680;
        const bh = bl.height ?? 92;
        const x0 = d > 0 ? bl.x : bl.x - bw;
        const x1 = d > 0 ? bl.x + bw : bl.x;
        if (!inView(x0 - 24, bl.y - bh - 24, x1 + 24, bl.y + 18, 30)) continue;
      } else if (bl.kind === "tidalWall") {
        const hw = (bl.width ?? 46) * 0.5;
        const bh = bl.height ?? 390;
        if (!inView(bl.x - hw - 30, bl.y - bh - 24, bl.x + hw + 30, bl.y + 18, 30)) continue;
      } else {
        const r = Math.max(bl.r, 40);
        if (!inView(bl.x - r - 30, bl.y - r - 30, bl.x + r + 30, bl.y + r + 30, 30)) continue;
      }
    }
    drawBossBlast(c, bl, t, reduce);
  }
}

function drawBolt(c: Pen, b: Bolt, g: Escape, t: number, reduce: boolean) {
  const col = b.color ?? "#ff3354";

  // Delayed telegraph: crisp pulsing translucent charge glint / reticle before launch
  if ((b.delay ?? 0) > 0) {
    const pulse = reduce ? 0.85 : 0.6 + 0.4 * Math.abs(Math.sin(t * 30 + b.x * 0.05));
    const r = (b.heavy ? 18 : 13) * (0.86 + 0.22 * pulse);

    c.save();
    circle(c, b.x, b.y, r * 1.45, hexToRgba(col, 0.22 * pulse));

    // Pulsing reticle ring
    c.strokeStyle = hexToRgba(col, 0.78 + 0.2 * pulse);
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(b.x, b.y, r, 0, Math.PI * 2);
    c.stroke();

    // 4 crisp reticle crosshair ticks
    c.strokeStyle = hexToRgba(WHITE, 0.72 * pulse);
    c.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      c.beginPath();
      c.moveTo(b.x + Math.cos(a) * (r - 3), b.y + Math.sin(a) * (r - 3));
      c.lineTo(b.x + Math.cos(a) * (r + 5), b.y + Math.sin(a) * (r + 5));
      c.stroke();
    }

    // Subtle launch-direction dashed preview vector (for Grimm spears, needles, debris)
    const spd = Math.hypot(b.dx, b.dy);
    if (spd > 10) {
      const ang = Math.atan2(b.dy, b.dx);
      c.strokeStyle = hexToRgba(col, 0.52 * pulse);
      c.lineWidth = 2;
      c.setLineDash([5, 4]);
      c.beginPath();
      c.moveTo(b.x + Math.cos(ang) * (r + 2), b.y + Math.sin(ang) * (r + 2));
      c.lineTo(b.x + Math.cos(ang) * (r + 26), b.y + Math.sin(ang) * (r + 26));
      c.stroke();
      c.setLineDash([]);
    }

    // Rotating translucent charge glint core
    star4(c, b.x, b.y, r * 0.95, 3, reduce ? 0 : t * 9, col);
    star4(c, b.x, b.y, r * 0.52, 2, reduce ? 0 : -t * 11, WHITE);
    c.restore();
    return;
  }

  // 1. Blugori Yo-Yo Harpoon (pogo-able barbed iron harpoon on taut glowing cyan chain)
  if (b.kind === "yoyo") {
    const ox = b.originX ?? b.x;
    const oy = b.originY ?? b.y;
    c.save();

    // Taut glowing cyan chain line from (originX, originY) to (b.x, b.y)
    c.strokeStyle = "rgba(96, 246, 255, 0.34)";
    c.lineWidth = 8.5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(ox, oy);
    c.lineTo(b.x, b.y);
    c.stroke();

    c.strokeStyle = INK;
    c.lineWidth = 4.6;
    c.beginPath();
    c.moveTo(ox, oy);
    c.lineTo(b.x, b.y);
    c.stroke();

    c.strokeStyle = "#8ff8ff";
    c.lineWidth = 2.4;
    c.setLineDash([7, 5]);
    c.lineDashOffset = reduce ? 0 : b.returning ? t * 200 : -t * 200;
    c.beginPath();
    c.moveTo(ox, oy);
    c.lineTo(b.x, b.y);
    c.stroke();
    c.setLineDash([]);

    // Chain origin anchor ring
    circle(c, ox, oy, 6, INK);
    circle(c, ox, oy, 3.5, "#60f6ff");

    // Large spinning barbed iron harpoon head (unmistakably pogo-able!)
    c.translate(b.x, b.y);
    circle(c, 0, 0, 26, "rgba(96, 246, 255, 0.24)");
    c.strokeStyle = "rgba(96, 246, 255, 0.62)";
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(0, 0, 22, 0, Math.PI * 2);
    c.stroke();

    c.rotate(reduce ? 0 : g.local * 16 * (b.returning ? -1 : 1));
    for (let i = 0; i < 3; i++) {
      c.save();
      c.rotate((i * Math.PI * 2) / 3);
      // Barbed iron fluke
      c.fillStyle = "#314161";
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, -4);
      c.lineTo(22, 0);
      c.lineTo(9, 8);
      c.lineTo(13, 3);
      c.lineTo(0, 4);
      c.closePath();
      c.fill();
      c.stroke();

      // Bright #60f6ff specular cutting edge
      c.strokeStyle = "#60f6ff";
      c.lineWidth = 2.3;
      c.beginPath();
      c.moveTo(5, -2.5);
      c.lineTo(21, 0);
      c.lineTo(11, 6.5);
      c.stroke();

      // White tip glint
      circle(c, 19.5, 0, 1.8, WHITE);
      c.restore();
    }

    circle(c, 0, 0, 8.5, INK);
    circle(c, 0, 0, 5.8, "#60f6ff");
    circle(c, 0, 0, 2.5, WHITE);
    c.restore();
    return;
  }

  // 2. Hannyabal Converging Boomerang Fire-Sickles
  if (b.kind === "boomerang") {
    const dir = Math.sign(b.dx) || 1;
    c.save();

    // Glowing fiery comet trail behind boomerang travel direction
    const trailLen = 46;
    joint(c, b.x, b.y);
    c.scale(-dir, 1);
    c.beginPath();
    c.moveTo(0, -12);
    c.lineTo(trailLen, 0);
    c.lineTo(0, 12);
    c.clip();
    wash(c, 0, -12, trailLen, 24, [[0, "#ff4e72a6"], [.5, "#ff944057"], [1, "#ff4e7200"]], true);
    c.restore();

    if (!reduce) {
      for (let i = 1; i <= 3; i++) {
        const ex = b.x - dir * (11 * i + 4);
        const ey = b.y + Math.sin(t * 26 + i * 2.1) * 7;
        circle(c, ex, ey, 4.2 - i * 0.9, i % 2 ? "#ffd85a" : "#ff4e72");
      }
    }

    // Soft crimson flame aura
    circle(c, b.x, b.y, 24, "rgba(255, 78, 114, 0.32)");

    // Fast-rotating double-curved blazing crimson crescent blade (g.local * 18)
    c.translate(b.x, b.y);
    c.rotate(reduce ? 0 : g.local * 18);

    for (let i = 0; i < 2; i++) {
      c.save();
      c.rotate(i * Math.PI);
      // Sweeping blazing crescent blade
      c.fillStyle = "#c91c46";
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(2, -4);
      c.quadraticCurveTo(18, -16, 21, 5);
      c.quadraticCurveTo(13, 18, -2, 16);
      c.quadraticCurveTo(10, 9, 11, 0);
      c.quadraticCurveTo(10, -5, 2, -4);
      c.closePath();
      c.fill();
      c.stroke();

      // Blazing crimson-gold outer rim
      c.strokeStyle = "#ff4e72";
      c.lineWidth = 2.8;
      c.beginPath();
      c.moveTo(4, -5);
      c.quadraticCurveTo(19, -15, 21, 5);
      c.quadraticCurveTo(14, 17, 0, 16);
      c.stroke();

      // White-gold molten edge gleam
      c.strokeStyle = "#ffe074";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(10, -9);
      c.quadraticCurveTo(19, -5, 18, 7);
      c.stroke();
      c.restore();
    }

    circle(c, 0, 0, 6.5, INK);
    circle(c, 0, 0, 4.5, GOLD);
    circle(c, 0, 0, 2, WHITE);
    c.restore();
    return;
  }

  // 3. Deflectable Iron Boulders / Slag Rocks (bright parry rim -> emerald-cyan when deflected!)
  if (b.kind === "boulder") {
    c.save();
    c.translate(b.x, b.y);
    const r = b.friendly ? 18 : 16;
    const rimCol = b.friendly ? "#69ffe6" : b.deflectable ? "#ffe074" : col;
    circle(c, 0, 0, r + 6, hexToRgba(rimCol, 0.34));
    c.rotate(reduce ? 0 : g.local * (b.friendly ? 18 : 9));
    c.fillStyle = b.friendly ? "#206b6a" : "#3a384f";
    c.strokeStyle = INK;
    c.lineWidth = 2.4;
    c.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      const rad = r * (i % 2 === 0 ? 1 : 0.82);
      if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = rimCol;
    c.lineWidth = 2.2;
    c.stroke();
    star4(c, 0, 0, 8, 2.5, 0, WHITE);
    c.restore();
    return;
  }

  // 4. Blugori Prison-Bell Iron Shackle Weight
  if (b.kind === "shackle") {
    c.save();
    c.translate(b.x, b.y);
    c.strokeStyle = "#8ff8ff";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, -14);
    c.lineTo(0, -46);
    c.stroke();
    circle(c, 0, 0, 17, INK);
    circle(c, 0, 0, 14, "#384c6b");
    c.strokeStyle = col;
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(0, 0, 14, 0, Math.PI * 2);
    c.stroke();
    circle(c, -4, -4, 4, WHITE);
    c.restore();
    return;
  }

  // 5. Crescent Gusts & Hydra Fangs
  if (b.kind === "crescent" || b.kind === "fang") {
    c.save();
    c.translate(b.x, b.y);
    c.rotate(Math.atan2(b.dy, b.dx));
    cel(c, col, "M-16 -18 Q18 -14 22 0 Q18 14 -16 18 Q4 8 4 0 Q4 -8 -16 -18Z", 2, INK);
    cel(c, WHITE, "M-4 -10 Q13 -7 16 0 Q13 7 -4 10 Q6 4 6 0 Q6 -4 -4 -10Z", 0);
    c.restore();
    return;
  }

  // 6. Manticore Orbiting Constellation (golden runic diamond-star orbs)
  if (b.kind === "spiral") {
    c.save();
    glowAt(c, b.x, b.y, 24, [[0, "#ffe8809e"], [.5, "#ffc4483d"], [1, "#ffae3600"]]);

    // Rotating runic ring
    c.save();
    c.translate(b.x, b.y);
    c.rotate(reduce ? 0 : g.local * 3.5);
    c.strokeStyle = "rgba(255, 218, 106, 0.62)";
    c.lineWidth = 1.6;
    c.setLineDash([4, 4]);
    c.beginPath();
    c.arc(0, 0, 13, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);

    // Golden diamond casing
    c.fillStyle = "#c9821e";
    c.strokeStyle = INK;
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(0, -10.5);
    c.lineTo(10.5, 0);
    c.lineTo(0, 10.5);
    c.lineTo(-10.5, 0);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();

    // Golden runic 4-point star + white core star
    star4(c, b.x, b.y, 13.5, 4.2, reduce ? 0 : g.local * 5.5, col);
    star4(c, b.x, b.y, 6.5, 2.4, reduce ? 0 : -g.local * 5.5, WHITE);
    c.restore();
    return;
  }

  if (b.kind === "wave") {
    c.save();
    c.translate(b.x, b.y);
    drawWave(c, Math.sign(b.dx), col, reduce ? 0 : t, g.activeBossConfig.id);
    c.restore();
    return;
  }

  projectile(c, b, g.activeBossConfig.id, col, reduce ? 0 : t);
}

function drawBolts(
  c: Pen,
  g: Escape,
  reduce: boolean,
  inView?: (x0: number, y0: number, x1: number, y1: number, pad?: number) => boolean,
) {
  const t = reduce ? 0 : g.local;

  for (const b of g.bolts) {
    // Include chain origin in 2D culling bounds for yo-yo harpoons
    if (inView) {
      if (b.kind === "yoyo" && b.originX !== undefined && b.originY !== undefined) {
        const minX = Math.min(b.x, b.originX) - 34;
        const maxX = Math.max(b.x, b.originX) + 34;
        const minY = Math.min(b.y, b.originY) - 34;
        const maxY = Math.max(b.y, b.originY) + 34;
        if (!inView(minX, minY, maxX, maxY, 30)) continue;
      } else if (!inView(b.x - 42, b.y - 42, b.x + 42, b.y + 42, 30)) {
        continue;
      }
    }
    drawBolt(c, b, g, t, reduce);
  }
}

// ============================================================================
// LAYER 5: HOLLOW KNIGHT-STYLE 1.0s BOSS TITLE CARD & OFF-SCREEN GUIDES
// ============================================================================
function drawBossTitleCard(c: Pen, g: Escape, w: number, h: number, reduce: boolean) {
  if (g.bossIntroTimer <= 0 || !g.activeBossConfig) return;

  const cfg = g.activeBossConfig;
  const elapsed = limit(1.0 - g.bossIntroTimer, 0, 1);

  // Envelope: fade in 0..0.16s, hold 0.16..0.78s, fade out 0.78..1.0s
  let alpha = 1;
  if (elapsed < 0.16) {
    const p = elapsed / 0.16;
    alpha = 1 - (1 - p) * (1 - p);
  } else if (elapsed > 0.78) {
    const p = (1.0 - elapsed) / 0.22;
    alpha = limit(p * p, 0, 1);
  }
  if (alpha <= 0.005) return;

  const cy = h * 0.22;
  const cx = w * 0.5;
  const expandP = reduce ? 1 : limit(elapsed / 0.28, 0, 1);
  const expand = 1 - (1 - expandP) ** 3;
  const ruleHalfW = Math.min(w * 0.34, 250) * (0.15 + 0.85 * expand);

  c.save();
  c.globalAlpha = alpha;

  // Subtle dark horizontal gradient scrim
  const scrimH = 98;
  wash(c, 0, cy - scrimH * .5, w, scrimH, titleScrim);

  // Uppercase tracked boss name
  const nameSize = Math.round(limit(w * 0.032, 18, 30));
  const tracking = Math.round(limit(w * 0.005, 3, 6));
  c.font = `700 ${nameSize}px Georgia, "Times New Roman", serif`;
  c.fillStyle = WHITE;
  c.strokeStyle = "rgba(5, 7, 18, 0.92)";
  c.lineWidth = 4;
  c.lineJoin = "round";
  drawTrackedText(c, cfg.name.toUpperCase(), cx, cy - 8, tracking);

  // Expanding filigree rule with center diamond & end-flourishes
  const ruleY = cy + 8;
  titleRule(c, cx, ruleY, ruleHalfW, cfg.accent);

  // Center diamond ornament
  c.fillStyle = GOLD;
  c.strokeStyle = INK;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(cx, ruleY - 6);
  c.lineTo(cx + 6, ruleY);
  c.lineTo(cx, ruleY + 6);
  c.lineTo(cx - 6, ruleY);
  c.closePath();
  c.fill();
  c.stroke();
  circle(c, cx, ruleY, 2, WHITE);

  // Small flanking filigree diamonds
  for (const s of [-1, 1]) {
    const fx = cx + s * ruleHalfW * 0.62;
    c.fillStyle = cfg.accent;
    c.beginPath();
    c.moveTo(fx, ruleY - 3);
    c.lineTo(fx + 3, ruleY);
    c.lineTo(fx, ruleY + 3);
    c.lineTo(fx - 3, ruleY);
    c.closePath();
    c.fill();
  }

  // Italic subtitle below filigree rule
  const subSize = Math.round(limit(w * 0.017, 12, 17));
  c.font = `italic 500 ${subSize}px Georgia, "Times New Roman", serif`;
  c.textAlign = "center";
  c.strokeStyle = "rgba(5, 7, 18, 0.88)";
  c.lineWidth = 3;
  c.fillStyle = cfg.accent;
  c.strokeText(cfg.title, cx, cy + 30);
  c.fillText(cfg.title, cx, cy + 30);

  c.restore();
}

function drawOffscreenExitArrow(
  c: Pen,
  g: Escape,
  w: number,
  h: number,
  camX: number,
  camY: number,
  zoom: number,
  t: number,
  reduce: boolean,
) {
  if (!g.key || g.boss) return;

  const sx = (g.gatePos.x - camX) * zoom;
  const sy = (g.gatePos.y - 60 - camY) * zoom;
  if (sx >= 24 && sx <= w - 24 && sy >= 24 && sy <= h - 24) return;

  const padX = 42;
  const padY = 52;
  const angle = Math.atan2(sy - h * 0.5, sx - w * 0.5);
  const ax = limit(sx, padX, w - padX);
  const ay = limit(sy, padY, h - padY);
  const pulse = reduce ? 1 : 0.78 + 0.22 * Math.sin(t * 6.2);

  c.save();
  c.translate(ax, ay);

  // Subtle teal glow pill
  glowAt(c, 0, 0, 28, [[0, "#60ffe061"], [1, "#60ffe000"]], pulse);

  c.save();
  c.rotate(angle);
  c.fillStyle = "#54ffe2";
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(15, 0);
  c.lineTo(-7, -10);
  c.lineTo(-3, 0);
  c.lineTo(-7, 10);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();

  label(c, 0, 23, "EXIT", "#69ffe6", 11);
  c.restore();
}

function drawOffscreenLavaWarning(
  c: Pen,
  g: Escape,
  w: number,
  h: number,
  camY: number,
  viewH: number,
  t: number,
  reduce: boolean,
) {
  if (g.hazard?.kind !== "lava" || g.arenaState !== "idle") return;
  const viewBot = camY + viewH;
  if (g.danger < viewBot - 8) return;

  const dist = g.danger - viewBot;
  const proximity = limit(1 - dist / 480, 0.25, 1);
  const pulse = reduce ? 0.75 : 0.55 + 0.45 * Math.sin(t * (7 + proximity * 8));
  const barH = 18 + proximity * 14;

  c.save();
  wash(c, 0, h - barH, w, barH, [[0, "#ff3e1c00"], [.65, "#ff5c2252"], [1, "#ffbe44a6"]], false, proximity * pulse);

  // Crisp glowing bottom rim line
  c.fillStyle = `rgba(255, 134, 54, ${0.75 * pulse})`;
  c.fillRect(0, h - 3, w, 3);
  c.restore();
}

// ============================================================================
// MAIN DRAW ENTRYPOINT
// ============================================================================
export const draw = (
  ctx: CanvasRenderingContext2D,
  g: Escape,
  w: number,
  h: number,
  art: HTMLImageElement | null,
  reduce: boolean,
  stepDt?: number,
  tribunal?: HTMLImageElement,
  masonry?: HTMLImageElement,
  rigging?: HTMLImageElement,
  ironwork?: HTMLImageElement,
) => {
  const c = ctx;
  const biome = g.campaign && inDock(g.player) ? 0 : g.level;
  const theme = THEMES[limit(biome, 0, THEMES.length - 1)];
  const t = reduce ? 0 : g.elapsed;

  // Smart 2D Camera (resets cleanly on floor change or floor retry)
  const tracker = getCamTracker(g);
  if ((!g.campaign && g.level !== tracker.lastLevel) || g.local < tracker.lastLocal - 0.1) {
    tracker.cam.init = false;
    tracker.cam.lastTime = 0;
  }
  tracker.lastLevel = g.level;
  tracker.lastLocal = g.local;

  const camState = tracker.cam;
  const { camX, camY, zoom, viewW, viewH, dt: camStateDelta } = updateCamera(g, camState, w, h, reduce, stepDt);

  // 2D Viewport Culling helpers (X and Y!)
  const inView = (x0: number, y0: number, x1: number, y1: number, pad = 60) =>
    x1 >= camX - pad &&
    x0 <= camX + viewW + pad &&
    y1 >= camY - pad &&
    y0 <= camY + viewH + pad;

  // -------------------------------------------------------------------------
  // LAYER 0: CACHED PRE-SCALED BACKGROUND + COLOR WASH & 2D TILED ARCHES
  // -------------------------------------------------------------------------
  const blend = tribunal?.naturalWidth ? limit(camState.arenaBlend * 1.03, 0, 1) : 0;
  if (blend < 1) {
    const bgLayer = getBgLayer(w, h, biome, theme, art);
    if (bgLayer) {
      const tx = g.width > viewW ? limit(camX / Math.max(1, g.width - viewW), 0, 1) : 0.5;
      const ty = g.worldHeight > viewH ? limit(camY / Math.max(1, g.worldHeight - viewH), 0, 1) : 0.5;
      const parallaxX = Math.round(-(bgLayer.width - w) * tx);
      const parallaxY = Math.round(-(bgLayer.height - h) * ty);
      c.drawImage(bgLayer, parallaxX, parallaxY);
      // Keep the two washes aligned to the same world coordinates as
      // the camera follows a jump, even while the district changes.
      if (g.campaign) {
        if (tracker.background !== bgLayer) {
          tracker.previous = tracker.background;
          tracker.background = bgLayer;
          tracker.fade = 1;
        }
        const old = tracker.previous;
        if (old && old.width === bgLayer.width && old.height === bgLayer.height) {
          tracker.fade = Math.max(0, (tracker.fade ?? 0) - camStateDelta * 2);
          c.save();
          c.globalAlpha = tracker.fade;
          c.drawImage(old, parallaxX, parallaxY);
          c.restore();
          if (!tracker.fade) tracker.previous = undefined;
        } else tracker.previous = undefined;
      }
    } else {
      c.fillStyle = "#060916";
      c.fillRect(0, 0, w, h);
      wash(c, 0, 0, w, h, [[0, theme.washTop], [1, theme.washBot]]);
    }

    c.save();
    c.globalAlpha = g.boss ? 0.58 : 0.15;
    drawGothicArches(c, w, h, camX, camY, theme, g.boss);
    c.restore();

    // -------------------------------------------------------------------------
    // LAYER 1: 2D PARALLAX CHAINS, HANGING CAGES & FLICKERING TORCH SCONCES
    // -------------------------------------------------------------------------
    c.save();
    c.globalAlpha = 0.48;
    drawParallaxPrisonLayer(c, w, h, camX, camY, t, biome, theme, reduce);
    c.restore();
  }
  if (tribunal && blend > 0.001) drawTribunal(c, g, tribunal, w, h, blend, t);

  // -------------------------------------------------------------------------
  // WORLD SPACE (LAYERS 2 & 3)
  // -------------------------------------------------------------------------
  c.save();
  if (!reduce && (g.shake > 0 || Math.abs(g.shakeX) > 0.1 || Math.abs(g.shakeY) > 0.1)) {
    const trauma = Math.min(1, g.shake * (g.campaign ? 1.8 : 2.5));
    const amp = trauma * trauma * 18;
    const sx = Math.sin(t * 163) * amp + g.shakeX;
    const sy = Math.cos(t * 191) * amp * 0.72 + g.shakeY;
    c.translate(sx, sy);
  }
  c.scale(zoom, zoom);
  c.translate(-camX, -camY);

  // LAYER 2: FLOOR-SPECIFIC ATMOSPHERE
  // The six paintings already carry their keeper's insignia. Retain
  // the hanging pieces as a fallback while a chamber is loading.
  if (g.level === 6 || !tribunal?.naturalWidth) {
    if (camState.arenaBlend > .001) drawArenaScenery(c, g, t, camState.arenaBlend);
  }
  if (blend > 0.001) drawRail(c, g, blend, t);
  drawFloorAtmosphere(c, g, camX, camY, viewW, viewH, t, theme, reduce);

  if (g.campaign) {
    drawGalleries(c, g, t, camX, camY, viewW, viewH, ironwork, rigging);
    if (camY < 470) drawHorizon(c, t, blend);
    drawDetails(c, g, t, camX, camY, viewW, viewH, rigging);
    drawDock(c, g, t, rigging);
    drawLamps(c, g, t, camX, camY, viewW, viewH, rigging);
    drawDistrict(c, g, t);
    if (g.shutterProgress > .01) drawUndertow(c, g, t);
  }

  // LAYER 3: PLAYABLE GEOMETRY & PARKOUR OBSTACLES (ALL 2D-CULLED!)
  // Thermal Updrafts (behind ledges & characters)
  for (const u of g.updrafts) {
    if (!inView(u.x, u.y, u.x + u.w, u.y + u.h, 30)) continue;
    drawUpdraft(c, u, g, theme, reduce);
  }

  for (const l of g.ledges) {
    if (g.campaign && (!l.oneWay || l.drain)) continue;
    if (l.y < camY - 90 || l.x + l.w < camX || l.x > camX + viewW) continue;
    if (g.campaign && l.y > camY + viewH + 440) continue;
    const ceiling = g.ledges.reduce((above, other) => {
      const underside = other.y + (other.h ?? 26);
      if (other.moveAxis || other.crumble || other.ice !== undefined || underside >= l.y) return above;
      return other.x < l.x + l.w && other.x + other.w > l.x ? Math.max(above, underside - 2) : above;
    }, -10);
    drawSupports(c, l, g.walls, g.campaign ? Math.max(ceiling,l.y-440) : ceiling);
  }

  // Exclude the upper storey from the locked view without obscuring
  // airborne effects or the chamber painting behind the fighting lane.
  c.save();
  if (blend > .98 && g.activeArena) {
    c.beginPath();
    c.rect(camX-32, g.activeArena.y + 1, viewW+64, viewH+64);
    c.clip();
  }
  // Climbable walls (safe grip notches + crimson spiked wall zones)
  for (const wall of g.walls) {
    if (!inView(wall.x - 16, wall.y, wall.x + wall.w + 16, wall.y + wall.h, 40)) continue;
    drawWall(c, wall, theme, camY, viewH, masonry);
  }

  // Iron Boss Shutters (slamming downward when arena locks)
  if (g.activeArena && g.shutterProgress > 0.02) {
    for (const sh of g.activeArena.shutters) {
      if (!inView(sh.x - 6, sh.y - 12, sh.x + sh.w + 6, sh.y + sh.h + 14, 40)) continue;
      const rattle = g.boss && g.gateSealRejectTimer > 0 && !reduce
        ? Math.sin(t * 68) * 4 * sat(g.gateSealRejectTimer / 0.4)
        : 0;
      c.save();
      if (rattle) c.translate(rattle, 0);
      drawBossShutter(c, sh, g.shutterProgress);
      if (g.boss && g.gateSealRejectTimer > 0 && g.relicPickup) {
        const sy = sh.y + sh.h * 0.52;
        const p = 1 - sat(g.gateSealRejectTimer / 0.4);
        c.strokeStyle = "#ff4e72";
        c.lineWidth = Math.max(1, 3.5 * (1 - p));
        c.beginPath();
        c.arc(sh.x + sh.w * 0.5, sy, 14 + p * 44, 0, Math.PI * 2);
        c.stroke();
        label(c, sh.x + sh.w + 54, sy - 24, "SEALED · RELIC BEHIND", "#ff6b85", 10.5);
      }
      c.restore();
    }
  }
  if (g.boss && g.relicWarning && g.arenaState === "idle") {
    const tx = g.blueprint.bossArena.triggerX;
    const ty = g.blueprint.bossArena.floorY - 124;
    if (inView(tx - 130, ty - 30, tx + 130, ty + 30)) {
      const wx = limit(tx, camX + 124, camX + viewW - 124);
      joint(c, wx, ty);
      cel(c, "#120d23", "M-118 0 L-109 -11 H109 L118 0 L109 11 H-109Z", 1.2, GOLD);
      label(c, 0, 4, "RELIC BEHIND · LOCKS ON ENTRY", GOLD, 10);
      c.restore();
    }
  }

  // Basalt ledges, elevated tower decks, ice ledges, moving lifts, crumbling grates, spikes
  for (const l of g.ledges) {
    const lh = l.h ?? 26;
    const amp = l.moveAmp ?? 40;
    const bx = l.baseX ?? l.x;
    const by = l.baseY ?? l.y;
    const minX = l.moveAxis === "x" ? Math.min(l.x, bx - amp) : l.x;
    const maxX = l.moveAxis === "x" ? Math.max(l.x + l.w, bx + amp + l.w) : l.x + l.w;
    const minY = (l.moveAxis === "y" ? Math.min(l.y, by - amp) : l.y) - (l.spikes ? 30 : 6);
    const maxY = (l.moveAxis === "y" ? Math.max(l.y, by + amp) : l.y) + lh + (l.broken ? 160 : 20);
    if (!inView(minX, minY, maxX, maxY, 60)) continue;
    drawLedge(c, l, g, theme, t, reduce, camX, viewW, camY, viewH, masonry);
  }

  if (g.campaign && camY + viewH >= 4035) drawBilge(c, camX - 20, viewW + 40, t);
  drawGroundCracks(c, g.groundCracks);

  for (const wall of g.walls) {
    if (inView(wall.x,wall.y+wall.h,wall.x+wall.w,wall.y+wall.h)) {
      contact(c,wall.x+wall.w/2,wall.y+wall.h,wall.w*.8+14);
    }
  }

  // Retracting Spikes
  for (const rs of g.retractSpikes) {
    if (!inView(rs.x, rs.y - 26, rs.x + rs.w, rs.y + 26, 30)) continue;
    drawRetractSpike(c, rs, g, reduce);
  }

  // Directional Signposts
  for (const sg of g.signposts) {
    if (!inView(sg.x - 36, sg.y - 84, sg.x + 36, sg.y + 8, 40)) continue;
    contact(c,sg.x,sg.y,22);
    drawSignpost(c, sg, theme);
  }

  // Mid-Floor Safe Cell Checkpoints
  for (const cp of g.checkpoints) {
    if (g.campaign && cp === g.checkpoints[0]) continue;
    if (!inView(cp.x - 68, cp.y - 110, cp.x + 68, cp.y + 12, 40)) continue;
    contact(c,cp.x,cp.y,23);
    drawCheckpoint(c, cp, t, reduce, rigging);
  }

  // Hanging pogo-able prison lanterns (ceiling-anchored locally!)
  for (const ln of g.lanterns) {
    const anchorY = Math.max(0, ln.y - 220);
    if (!inView(ln.x - 56, anchorY, ln.x + 56, ln.y + 56, 30)) continue;
    drawLantern(c, ln, t, reduce);
  }

  if (g.campaign) {
    for (const [i, b] of bells.entries()) {
      if (!g.campaign.calls.has(i) && inView(b.x - 22, b.y - 780, b.x + 22, b.y + 26)) drawBell(c, g, t, b);
    }
  }

  // Impel Down Haki/Soul Totems
  for (const tm of g.totems) {
    if (!inView(tm.x - 54, tm.y - 88, tm.x + 54, tm.y + 10, 30)) continue;
    contact(c,tm.x,tm.y,25);
    drawTotem(c, tm, t, reduce, ironwork);
  }

  for (const relic of g.campaign ? shrines : [g.blueprint.relic]) {
    if (!inView(relic.x - 70, relic.y - 240, relic.x + 70, relic.y + 38)) continue;
    const status = g.relicLedger[relic.floor];
    if (status === "available" || status === "collected") drawRelicShrine(c, g, t, status === "collected", reduce, relic);
  }

  // 2D Exit Gate at g.gatePos
  if (!g.campaign && !g.boss && g.arenaState !== "locked") {
    const gx = g.gatePos.x;
    const gy = g.gatePos.y;
    if (inView(gx - 50, gy - 150, gx + 50, gy + 10, 40)) {
      c.save();
      c.fillStyle = INK;
      c.beginPath();
      c.moveTo(gx - 42, gy);
      c.lineTo(gx - 42, gy - 84);
      c.quadraticCurveTo(gx - 42, gy - 118, gx, gy - 128);
      c.quadraticCurveTo(gx + 42, gy - 118, gx + 42, gy - 84);
      c.lineTo(gx + 42, gy);
      c.closePath();
      c.fill();

      c.fillStyle = g.key ? "#54ffe2" : "#2f2c47";
      c.beginPath();
      c.moveTo(gx - 33, gy);
      c.lineTo(gx - 33, gy - 80);
      c.quadraticCurveTo(gx - 33, gy - 108, gx, gy - 116);
      c.quadraticCurveTo(gx + 33, gy - 108, gx + 33, gy - 80);
      c.lineTo(gx + 33, gy);
      c.closePath();
      c.fill();

      if (g.key) {
        c.save();
        c.beginPath();
        c.rect(gx - 33, gy - 116, 66, 116);
        c.clip();
        glowAt(c, gx, gy - 54, 44, [[0, WHITE], [1, "#54ffe200"]]);
        c.restore();
      } else {
        for (let j = -2; j <= 2; j++) box(c, gx + j * 11 - 2, gy - 108, 4, 108, INK);
        box(c, gx - 33, gy - 56, 66, 6, GOLD);
      }
      if (ironwork?.naturalWidth) {
        if (g.key) c.drawImage(ironwork,40,0,562,626,gx-57,gy-128,114,129);
        else c.drawImage(ironwork,646,0,582,621,gx-56,gy-128,112,129);
      }
      if (g.relicWarning && g.key) {
        const x = limit(gx, camX + 114, camX + viewW - 114);
        joint(c, x, gy - 159);
        cel(c, "#120d23", "M-111 0 L-102 -11 H102 L111 0 L102 11 H-102Z", 1.2, GOLD);
        label(c, 0, 4, "RELIC UNCLAIMED · SEALS ON EXIT", GOLD, 10.5);
        c.restore();
      }
      label(c, gx, gy - 134, g.key ? "EXIT →" : "LOCKED", g.key ? "#66ffda" : GOLD, 13);
      c.restore();
    }
  }

  // Captive Mate (local ceiling chain!)
  const cages = g.campaign ? cells : g.captive ? [g.captive] : [];
  for (const [i, {x, y}] of cages.entries()) {
    if (g.campaign && g.saved.includes(i)) continue;
    const anchorY = Math.max(0, y - 220);
    if (inView(x - 40, anchorY, x + 40, y + 36, 40)) {
      const bob = reduce ? 0 : Math.sin(t * 2.5) * 3;
      c.save();
      c.strokeStyle = "#4c577a";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, anchorY);
      c.lineTo(x, y - 24 + bob);
      c.stroke();
      joint(c, x, y + bob);
      c.lineJoin = "round";
      cel(c, "#110f23", "M-22 20 V-8 Q-22 -21 0 -26 Q22 -21 22 -8 V20Z", 2);
      cel(c, "#63304a", "M-17 12 V-6 Q-14 -19 0 -19 Q17 -16 17 -5 V12Z", 0);
      cel(c, "#ffab74", "M-10 4 Q-15 -9 0 -10 Q14 -9 10 4 L7 9 L11 20 H-11 L-7 9Z");
      cel(c, INK, "M-11 4 Q-18 -11 -7 -9 Q1 -17 8 -11 L15 -12 L12 -7 L15 -5 L10 3 L7 -5 L3 -2 L2 -5 L-10 0Z", 0);
      cel(c, "", "M-7 2 L-3 3 M7 2 L3 3", 1.6);
      cel(c, WHITE, "M-4 7 Q0 4 4 7Z", 1);
      cel(c, "#6280a7", "M-22 -11 H-18 V20 H-22Z M-12 -12 H-8 V20 H-12Z M8 -12 H12 V20 H8Z M18 -12 H22 V20 H18Z", 1.2);
      cel(c, "#ffbc78", "M-15 6 Q-16 0 -11 1 Q-4 0 -5 7 Q-10 11 -15 6Z M5 6 Q4 0 10 1 Q16 0 15 7 Q10 11 5 6Z", 1.3);
      cel(c, GOLD, "M-25 -9 Q-21 -18 0 -27 Q21 -18 25 -9 L17 -12 Q0 -16 -17 -12Z M-25 19 H25 L22 24 H-22Z");
      cel(c, "#2c354f", "M-19 -14 Q0 -26 19 -14 Q0 -18 -19 -14", 0);
      cel(c, GOLD, "M-6 16 L0 12 L6 16 V25 L0 29 L-6 25Z");
      circle(c, 0, 20, 2.5, INK);
      c.restore();
      label(c, x, y - 36 + bob, "RESCUE", GOLD, 13);
      c.restore();
    }
  }

  // All Feast Meats in g.meats
  for (const m of g.meats) {
    const { x, y } = m;
    if (!inView(x - 32, y - 40, x + 32, y + 24, 30)) continue;
    const bob = reduce ? 0 : Math.sin(t * 3.4 + x * 0.03) * 3;
    joint(c, x, y + bob, -.27);
    c.lineJoin = "round";
    cel(c, WHITE, "M-21 -3 C-21 -13 -32 -8 -27 0 C-32 7 -22 11 -20 3 H20 C22 11 32 7 27 0 C32 -8 21 -13 21 -3Z", 2);
    cel(c, "#983224", "M-16 -6 Q-11 -21 3 -15 Q18 -15 17 4 Q15 19 -5 15 Q-20 13 -16 -6Z", 2);
    cel(c, "#fc7433", "M-15 1 Q-16 -16 0 -14 Q18 -13 15 5 Q9 11 5 9 L6 4 L-1 10 Q-10 11 -15 1", 0);
    cel(c, "#b3402d", "M-10 -11 L-6 -13 L-9 -4Z M-1 -13 L4 -13 L0 -3Z M8 -11 L12 -7 L6 -3Z", 0);
    cel(c, "#ffdfa1", "M-14 0 Q-14 -8 -9 -8 L-11 -3 L-8 -5Z M-6 -7 L-3 -9 L-4 -6Z", 0);
    c.restore();
    label(c, x, y - 26 + bob, "+1 HP", "#9cffa0", 13);
  }

  // Bounce Springs
  for (const sp of g.springs) {
    if (!inView(sp.x - 42, sp.y - 46, sp.x + 42, sp.y + 42, 30)) continue;
    contact(c,sp.x,sp.y,32);
    drawSpring(c, sp, t, reduce);
  }

  // Dash Refill Crystals
  for (const cr of g.crystals) {
    if (!inView(cr.x - 36, cr.y - 36, cr.x + 36, cr.y + 36, 30)) continue;
    drawCrystal(c, cr, t, reduce);
  }

  // Buzzsaws (with track/orbit culling bounds)
  for (const s of g.saws) {
    const bx = s.baseX ?? s.x;
    const by = s.baseY ?? s.y;
    const spanR = s.axis === "orbit" ? (s.orbitR ?? s.amp ?? 85) + s.r : (s.amp ?? 0) + s.r;
    const minX = Math.min(s.x - s.r, bx - (s.axis === "x" || s.axis === "orbit" ? spanR : s.r));
    const maxX = Math.max(s.x + s.r, bx + (s.axis === "x" || s.axis === "orbit" ? spanR : s.r));
    const minY = Math.min(s.y - s.r, by - (s.axis === "y" || s.axis === "orbit" ? spanR : s.r));
    const maxY = Math.max(s.y + s.r, by + (s.axis === "y" || s.axis === "orbit" ? spanR : s.r));
    if (!inView(minX, minY, maxX, maxY, 30)) continue;
    drawSaw(c, s, g, reduce, ironwork);
  }

  // Boss Pillars (color-matched to boss config)
  for (const pl of g.pillars) {
    if (!inView(pl.x - pl.w, pl.y - 270, pl.x + pl.w, pl.y + 24, 30)) continue;
    drawBossPillar(c, pl, g, t, reduce);
  }

  for (const f of g.effects) {
    if (f.kind !== "slam") continue;
    c.save();
    c.translate(f.x, f.y);
    c.globalAlpha = 1 - f.age / 0.44;
    drawSlam(c, f.age, f.color, reduce, g.activeBossConfig.id);
    c.restore();
  }

  c.restore();

  // Enemies & Floor Bosses (2D-culled!)
  for (const e of g.enemies) {
    if (e.hp <= 0) continue;
    const padX = e.kind === "boss" ? g.activeArena?.w ?? 230 : 110;
    const topPad = e.kind === "boss" ? 220 : 95;
    if (!inView(e.x - padX, e.y - topPad, e.x + padX, e.y + 45, 20)) continue;
    drawEnemy(c, e, g, t, reduce);
  }

  // Hide distant floors below the fighting deck in portrait view.
  if (camState.arenaBlend > 0.01 && g.activeArena && viewH > 585) {
    const deck = g.activeArena.floorY;
    c.save();
    c.globalAlpha = Math.min(1, camState.arenaBlend * 1.03);
    const falloff = Math.min(270, viewH * .16);
    wash(c, camX - 16, deck, viewW + 32, falloff, [[0, "#05081700"], [1, "#050817"]]);
    box(c, camX - 16, deck + falloff, viewW + 32, viewH, "#050817");
    c.restore();
  }

  if (g.bossAntiPogoTell) drawAntiPogoTell(c, g.bossAntiPogoTell, g.local, reduce);

  // Player & Movement VFX
  const p = g.player;

  // Backlight the silhouette without tinting the ink or the attack.
  const px = p.x;
  const py = p.y - 34;
  const haloBoost = g.focus > 0 ? 1.55 : g.glow > 0 ? 1.45 : 1;
  const haloR = 112 * haloBoost;
  const haloKind: HaloKind = g.focus > 0 ? "focus" : g.glow > 0 ? "glow" : "normal";
  const haloSprite = getHaloSprite(haloKind);
  if (haloSprite) {
    c.drawImage(haloSprite, px - haloR, py - haloR, haloR * 2, haloR * 2);
  } else {
    circle(c, px, py, haloR, "#67d5ff12");
  }

  if (g.dash > 0 && !reduce) {
    // A single brushed silhouette per echo keeps the face sharp and
    // avoids painting all of the hero's internal linework four times.
    joint(c, p.x, p.y - 27);
    c.scale(g.dashDir, 1);
    if (g.vy < 0) c.rotate(-Math.PI / 4);
    for (let i = 3; i > 0; i--) {
      joint(c, -i * 23, 0);
      c.globalAlpha = .42 - i * .1;
      cel(c, g.shadeActive ? "#64f3ff" : "#b5dfff",
        "M-49 -7 L-8 -13 L10 -13 L-5 -19 L11 -19 Q25 -43 42 -17 L53 -10 L38 -10 L35 1 L21 4 L9 12 L-34 18 L-20 11 L-54 10 L-19 3 L-61 1 L-17 -3Z", 0);
      c.restore();
    }
    c.restore();
    drawRush(c, g, false);
  }

  if (g.shadeActive || g.invincible > 0) {
    joint(c, p.x, p.y - 33, reduce ? 0 : t * 3.5);
    const edge = g.shadeActive ? "#5cffff" : "#b2f6ff";
    if (!g.shadeActive) c.globalAlpha = limit(g.invincible * 5, 0, 1) * .84;
    for (let side = 0; side < 2; side++) {
      c.rotate(Math.PI);
      cel(c, edge, "M-38 1 C-39 -26 -13 -45 14 -36 Q-31 -43 -38 1", 0);
      cel(c, WHITE, "M-28 -32 L-27 -27 L-23 -26 L-27 -25 L-28 -20 L-29 -25 L-33 -26 L-29 -27Z", 0);
    }
    c.restore();
  }

  if (g.diveActive && !reduce) drawRush(c, g, true);

  if (g.focus > 0) {
    const fp = limit(g.focus / g.healDuration, 0, 1);
    c.save();
    circle(c, p.x, p.y - 28, 32 + fp * 16, "rgba(104, 255, 233, 0.16)");
    c.strokeStyle = "#68ffe9";
    c.lineWidth = 4.5;
    c.beginPath();
    c.arc(p.x, p.y - 28, 40, -Math.PI / 2, Math.PI * 2 * fp - Math.PI / 2);
    c.stroke();
    c.strokeStyle = WHITE;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(p.x, p.y - 28, 28 - fp * 6, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  groundShadow(c,g,p.x,p.y,26);
  if (g.wallSlide) {
    joint(c,p.x+11*g.wallSlide,p.y-23,Math.PI/2);
    contact(c,0,0,25);
    c.restore();
  }
  if (g.riposteTimer > 0) glowAt(c, px, py, 62, [[0, "#ffdc6688"], [1, "#ffb83000"]], sat(g.riposteTimer * 8));
  if (g.campaign) drawWick(c, g, t);
  drawPlayer(c, g, t, reduce, camState);
  drawGuard(c, g, reduce);

  if (g.dash <= 0 && !g.diveActive) {
    drawMelee(c, g, reduce);
  }

  drawSpells(c, g, reduce);
  drawImpacts(c, g, reduce);
  // The toast outlives the engine's short contact sprites. Use its simulation
  // clock to carry the beacon and confetti through the full follow-through.
  if (g.relicBanner?.kind === "collected") {
    const { timer, maxTimer, relic } = g.relicBanner;
    const age = maxTimer - timer;
    if (age < .72) {
      joint(c, relic.x, relic.y);
      drawRelicBurst(c, age / .72, reduce);
      c.restore();
    }
  }

  // Creative Boss Set-Piece Blasts, Silksong Venom-Silk Snares, Arena Traps & Mirages
  drawSnareLines(c, g.snareLines, t, reduce);
  drawArenaTraps(c, g.traps, t, reduce);
  drawBossMirages(c, g.mirages, t, reduce);
  drawBossBlasts(c, g, reduce, inView);

  // Manticore Sirocco Gale directional wind streaks across the arena!
  if (g.windForce !== 0 && g.activeArena && !reduce) {
    const a = g.activeArena;
    const wDir = Math.sign(g.windForce);
    c.save();
    c.strokeStyle = "rgba(255, 214, 118, 0.34)";
    c.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const sx = a.x + posMod(t * 520 * wDir + i * 137, a.w);
      const sy = a.y + 80 + ((i * 73) % Math.max(120, a.h - 110));
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx - wDir * 72, sy);
      c.stroke();
    }
    c.restore();
  }

  // Projectiles, Yo-Yo Harpoons, Boomerang Fire-Sickles, Spiral Orbs & Stinger Needles (2D-culled!)
  drawBolts(c, g, reduce, inView);

  // Floating combat callouts
  for (const f of g.sparks) {
    if (!inView(f.x - 80, f.y - 80, f.x + 80, f.y + 30, 30)) continue;
    label(c, f.x, f.y - 42 * (0.65 - f.life), f.word, f.color, 16);
  }

  // Rising Lava or Poison Tide (dynamically bounded by g.worldHeight, NEVER hardcoded < 540!)
  if (g.danger < g.worldHeight + 60 && g.danger < camY + viewH + 40) {
    const isVenom = Boolean(g.activeBossConfig?.poisonTide && g.hazard?.kind !== "lava");
    const isCrimsonVenom = isVenom && g.phase >= 3;
    const fillH = Math.max(260, Math.max(g.worldHeight + 140, camY + viewH + 80) - g.danger);
    const deep = isCrimsonVenom ? "#360516" : isVenom ? "#2d0a4d" : "#6e100d";
    wash(c, camX - 20, g.danger, viewW + 40, 160,
      [[0, isCrimsonVenom ? "#d9214e" : isVenom ? "#a63ef2" : "#ff5a2b"], [1, deep]]);
    box(c, camX - 20, g.danger + 160, viewW + 40, fillH - 160, deep);

    // Undulating glowing surface crest
    c.fillStyle = isCrimsonVenom ? "#ff90a8" : isVenom ? "#8eff7a" : "#ffdc66";
    for (let i = -20; i < viewW + 40; i += 14) {
      const wave = reduce ? 0 : Math.sin(t * 5.2 + (camX + i) * 0.06) * 4;
      c.fillRect(camX + i, g.danger - 4 + wave, 14, 7);
    }
  }

  // Developer 3-layer Hitbox / Hurtbox / Pushbox Visualizer (toggle with H key)
  if (g.showHitboxes) {
    drawHitboxOverlay(c, g);
  }

  c.restore();

  // -------------------------------------------------------------------------
  // LAYER 4: FOREGROUND CHAINS & RADIAL VIGNETTE
  // -------------------------------------------------------------------------
  const fgSpanX = 420;
  const fgBaseCol = Math.floor((camX * 1.24) / fgSpanX) - 1;
  const fgStartX = fgBaseCol * fgSpanX - camX * 1.24;
  c.save();
  c.globalAlpha = 1 - blend;
  for (let i = 0, x = fgStartX; x < w + fgSpanX; x += fgSpanX, i++) {
    if (g.campaign && Math.abs(x - w/2) < w * .22) continue;
    const colIdx = fgBaseCol + i;
    const chainTopH = h * 0.24 + Math.sin(camY * 0.004 + colIdx * 1.9) * 26;
    for (let y = chainTopH; y > -44; y -= 39) {
      joint(c, x, y);
      cel(c, "", "M0 -14 C10 -14 9 -3 9 3 Q9 15 0 15 Q-9 15 -9 3 C-9 -3 -10 -14 0 -14Z M0 -7 V-31", 9, "#040718a3");
      cel(c, "", "M-11 0 Q-12 -10 -6 -14 M-3 -23 V-11", 2, "#5374a545");
      c.restore();
    }
  }
  c.restore();

  // Off-screen rising lava heat warning bar (bottom screen edge)
  drawOffscreenLavaWarning(c, g, w, h, camY, viewH, t, reduce);

  // Off-screen unlocked Exit Gate edge arrow
  if (!g.campaign) drawOffscreenExitArrow(c, g, w, h, camX, camY, zoom, t, reduce);

  // Screen-space radial vignette (cached half-res offscreen canvas, rebuilt only on resize!)
  const vigKind: VigKind = g.hp <= 2 ? "low"
    : g.bossLastPhase === 3 && g.arenaState === "locked"
      ? g.level === 1 ? "#081537" : g.level === 3 ? "#411809" : g.level === 6 ? "#360720" : "#390a15"
      : "normal";
  const vigCanvas = getVignetteCanvas(w, h, vigKind);
  if (vigCanvas) {
    c.drawImage(vigCanvas, 0, 0, w, h);
  }

  // -------------------------------------------------------------------------
  // LAYER 5: 1.0s HOLLOW KNIGHT-STYLE BOSS TITLE CARD
  // -------------------------------------------------------------------------
  if (!reduce) drawScreenImpacts(c, g, w, h, camX, camY, zoom, t);
  if (!g.campaign && g.comboChain >= 2) drawComboCounter(c, g, w, h, reduce);
  if (g.showHitboxes) drawHitboxLegend(c, w, h);
  drawBossTitleCard(c, g, w, h, reduce);
  if (g.phaseBanner) drawPhaseBanner(c, g, w, h, reduce);
  if (g.relicBanner) drawRelicBanner(c, g, w, h, reduce);
};

// One shared pair of transparent cels, in the rig's local units. Drawing the
// silhouette from the finished pose keeps its rim on every moving joint.
let figure: Pen | null = null;
let mask: Pen | null = null;
function drawBossBody(c: Pen, g: Escape, e: Enemy, cfg: Escape["activeBossConfig"], reduce: boolean) {
  const stage = g.bossLastPhase;
  const t = reduce ? 0 : g.local + e.frozen;
  const color = phaseColor(g);
  const diving = g.bossSubPhase === 2 && !g.bossAntiPogoTell && g.bossDiveDuration > 0 &&
    (g.bossMove === "perchPounce" || g.bossMove === "anvilFlop" || g.bossMove === "seismicVault" ||
     g.bossMove === "heliLancer" || g.bossMove === "perchPounceManticore" || g.bossMove === "mirageChorus" ||
     g.bossMove === "mirageTwinDive");
  const echo = !reduce && !e.frozen && (e.lunge > 0 || diving);
  const awakened = stage === 3;
  const impact = !reduce && g.phaseBanner && g.phaseBanner.timer === g.phaseBanner.maxTimer && g.freeze > .035;
  if (stage > 1) {
    glowAt(c, 0, -38, 70, [[0, color + "8c"], [1, color + "00"]]);
    if (awakened) {
      for (const side of [-1, 1]) {
        joint(c, 0, -5, side * .06 * Math.sin(t * 7));
        c.scale(side, 1);
        cel(c, color + "59", "M4 -2 Q-46 -6 -44 -50 L-34 -37 Q-48 -62 -33 -87 Q-33 -64 -21 -62 L-19 -98 Q-3 -82 3 -44Z", 0);
        cel(c, color + "93", "M-9 -5 Q-36 -18 -39 -35 L-26 -23 L-34 -58 L-23 -42 L-17 -75 L-5 -35Z", 0);
        c.restore();
      }
      drawHakiArcs(c, 0, -41, .86, t, cfg.id === "garmr" ? "#c0a3ff" : color, 4, reduce);
    }
    for (let i = 0; i < (awakened ? 9 : 5); i++) {
      const u = posMod(t * (awakened ? 1.35 : .85) + i * .37, 1);
      const a = i * 2.4 + t * 2;
      const x = (i % 2 ? 1 : -1) * (33 + Math.sin(a) * 12);
      const y = -4 - u * 86;
      const r = 1 - u * .8;
      joint(c, x, y, Math.sin(a) * .38);
      c.scale(r, r);
      if (cfg.id === "magellan" || cfg.id === "rhino") {
        circle(c, 0, 0, 5, color + "99");
        circle(c, -1.6, -2, 1.5, WHITE);
      } else if (cfg.id === "garmr" || cfg.id === "manticore") {
        cel(c, color, "M0 -7 L3 0 L0 7 L-3 0Z", .8, WHITE);
      } else {
        cel(c, cfg.id === "minotaurus" ? "#9bf060" : color, "M0 2 Q-6 -2 1 -12 L1 -6 L4 -8 Q4 -2 0 2Z", .8);
      }
      c.restore();
    }
  }

  function poseBody(target: Pen) {
    if (cfg.id === "rhino" && e.rolling) drawRoll(target, t, reduce, e.hit > 0 && !reduce);
    else drawJailer(target, e, g, cfg, reduce);
  }
  if (!awakened && !echo && !impact) return litPose(c,g,e.x,e.dir,poseBody);
  figure ??= makeOffscreenCanvas(512, 448)?.getContext("2d") ?? null;
  mask ??= makeOffscreenCanvas(512, 448)?.getContext("2d") ?? null;
  if (!figure || !mask) return poseBody(c);
  figure.clearRect(0, 0, 512, 448);
  figure.save();
  figure.setTransform(2, 0, 0, 2, 256, 340);
  litPose(figure,g,e.x,e.dir,poseBody);
  figure.restore();
  mask.clearRect(0, 0, 512, 448);
  mask.drawImage(figure.canvas, 0, 0);
  mask.globalCompositeOperation = "source-in";
  mask.fillStyle = impact ? INK : color;
  mask.fillRect(0, 0, 512, 448);
  mask.globalCompositeOperation = "source-over";
  c.save();
  if (echo) {
    const dx = diving ? Math.cos(g.bossDiveAngle) * e.dir : 1;
    const dy = diving ? Math.sin(g.bossDiveAngle) : 0;
    for (const d of [38, 18]) {
      c.globalAlpha = d === 38 ? .15 : .32;
      c.drawImage(mask.canvas, -128 - d * dx / cfg.scale, -170 - d * dy / cfg.scale, 256, 224);
    }
  }
  if (awakened && !impact) {
    const r = 2.5 / cfg.scale;
    c.globalAlpha = .68 + Math.sin(t * 9) * .23;
    for (const s of [-1, 1]) {
      c.drawImage(mask.canvas, -128 + s * r, -170, 256, 224);
      c.drawImage(mask.canvas, -128, -170 + s * r, 256, 224);
    }
  }
  c.restore();
  c.drawImage(impact ? mask.canvas : figure.canvas, -128, -170, 256, 224);
}

function drawScreenImpacts(c: Pen, g: Escape, w: number, h: number, camX: number, camY: number, zoom: number, t: number) {
  if (!g.phaseBanner && !g.parryFlashTimer && g.impactFlash <= 0) return;
  const trauma = Math.min(1, g.shake * 2.5);
  const amp = trauma * trauma * 18;
  const dx = Math.sin(t * 163) * amp + g.shakeX - camX * zoom;
  const dy = Math.cos(t * 191) * amp * 0.72 + g.shakeY - camY * zoom;
  c.save();
  if (g.impactFlash > 0) {
    // Crisp single-beat anime impact frame flash on kills, posture breaks, parries, heavy blows
    const alpha = sat(g.impactFlash / 0.055) * 0.14;
    c.globalAlpha = alpha;
    box(c, 0, 0, w, h, WHITE);
    c.globalAlpha = 1;
  }
  if (g.parryFlashTimer > 0) {
    const f = g.effects.find(f => f.kind === "parryPerfect");
    const x = (f?.x ?? g.player.x) * zoom + dx;
    const y = (f?.y ?? g.player.y - 30) * zoom + dy;
    const strength = sat(g.parryFlashTimer / .18);
    glowAt(c, x, y, 280, [[0, WHITE], [.35, "#ffe49694"], [1, "#ffcf4000"]], .34 * strength ** 2);
    const vig = getVignetteCanvas(w, h, "parry");
    c.globalAlpha = .33 * strength;
    if (vig) c.drawImage(vig, 0, 0, w, h);
  }
  const banner = g.phaseBanner;
  const e = g.chief;
  if (banner && e) {
    const age = banner.maxTimer - banner.timer;
    const color = phaseColor(g);
    // Simulation timers pause during hitstop. Use the remaining freeze for the two exposure beats.
    if (age === 0 && g.freeze > 0) {
      c.globalAlpha = g.freeze > .035 ? .35 : .18;
      box(c, 0, 0, w, h, g.freeze > .035 ? WHITE : color);
    }
    if (age > 0 && age < .48) {
      const x = dx + e.x * zoom;
      const y = dy + (e.y - g.activeBossConfig.scale * 36) * zoom;
      const k = 1 - age / .48;
      c.globalAlpha = .68;
      for (let i = 0; i < 18; i++) {
        const side = i % 4, u = ((i * 7) % 19) / 19;
        const sx = side < 2 ? w * u : side === 2 ? 0 : w;
        const sy = side >= 2 ? h * u : side === 0 ? 0 : h;
        const len = Math.hypot(x - sx, y - sy) * k * (.26 + (i % 3) * .08);
        joint(c, sx, sy, Math.atan2(y - sy, x - sx));
        c.scale(len / 100, k);
        cel(c, i % 3 ? WHITE : color, "M-10 -4 L100 0 L-10 4Z", 0);
        c.restore();
      }
    }
  }
  c.restore();
}

function drawPhaseBanner(c: Pen, g: Escape, w: number, h: number, reduce: boolean) {
  const b = g.phaseBanner;
  if (!b) return;
  const age = b.maxTimer - b.timer;
  const awakened = b.phase === 3;
  const edge = awakened ? "#ff5474" : GOLD;
  const rule = Math.min(260, w * .38) * (reduce ? 1 : 1 - (1 - sat(age / .34)) ** 3);
  joint(c, w / 2, h * .23);
  c.globalAlpha = Math.min(sat(age / .16), sat(b.timer / .42));
  wash(c, -w / 2, -58, w, 116, titleScrim);
  const tag = awakened ? "PHASE III — AWAKENED" : "PHASE II";
  label(c, 0, -16, tag, edge, 12);
  for (const side of [-1, 1]) star4(c, side * (awakened ? 88 : 48), -20, 5, 2, 0, GOLD);
  const title = b.title.toUpperCase();
  c.font = '700 ' + limit(w * .036, 22, 34) + 'px Georgia, serif';
  c.lineJoin = "round";
  c.lineWidth = 4;
  c.strokeStyle = "#050712";
  c.fillStyle = WHITE;
  c.save();
  const fit = Math.min(1, w * .88 / (c.measureText(title).width + title.length * 3));
  c.scale(fit, fit);
  drawTrackedText(c, title, 0, 16, 3);
  c.restore();
  titleRule(c, 0, 30, rule, edge);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    if (awakened) cel(c, edge, "M-5 34 L16 23 L12 29 L37 25 L8 35 L10 30Z", 0);
    star4(c, rule * .8, 30, 4, 1.8, 0, GOLD);
    c.restore();
  }
  cel(c, GOLD, "M0 23 L7 30 L0 37 L-7 30Z", 1.5);
  if (!reduce && age > .18 && age < .42) {
    const u = (age - .18) / .24;
    star4(c, rule * (2 * u - 1), 30, 13 * Math.sin(Math.PI * u), 2, 0, WHITE);
  }
  c.restore();
}

function drawRelicShrine(c: Pen, g: Escape, t: number, claimed: boolean, reduce: boolean, relic: Escape["blueprint"]["relic"]) {
  const { x, y, accent } = relic;
  c.save();

  if (!claimed) {
    const pulse = reduce ? 0.92 : 0.84 + 0.16 * Math.sin(t * 3.6);
    // Soft vertical sky-shaft so shrines read cleanly from across a chamber
    wash(
      c,
      x - 20,
      y - 166,
      40,
      194,
      [[0, "#ffd66000"], [0.45, "#ffd66024"], [0.85, "#ffdc661c"], [1, "#ffdc6600"]],
      false,
      0.85 * pulse,
    );
    // Cached radial beacon sprite (zero per-frame gradient allocation!)
    const beacon = getGlowSprite("relicBeacon");
    if (beacon) {
      c.save();
      c.globalAlpha *= 0.88 * pulse;
      c.drawImage(beacon, x - 72, y - 82, 144, 144);
      c.restore();
    } else {
      glowAt(c, x, y - 10, 72, [[0, "#ffd6605c"], [1, "#ffd66000"]], 0.88 * pulse);
    }
  }

  // Tiered obsidian-basalt altar pedestal (bottom at y + 30 sits flush on ledges)
  joint(c, x, y + 30);
  c.lineJoin = "round";
  // Bottom plinth bevel + subtle floating socket crystal for aerial alcoves
  cel(c, "#1a2038", "M-24 0 L-22 -8 H22 L24 0Z", 2);
  cel(c, "#4d5575", "M-21 -7 H21 L22 -4 H-22Z", 0);
  // Central altar stone block
  cel(c, "#232a45", "M-19 -8 L-17 -22 H17 L19 -8Z", 2);
  cel(c, "#394468", "M-16 -21 H-5 L-6 -9 H-17Z", 0);
  // Top altar slab cap
  cel(c, "#2d3556", "M-23 -22 L-21 -27 H21 L23 -22Z", 2);
  cel(c, "#616c94", "M-20 -26 H20 L21 -24 H-21Z", 0);
  // Twin brass Impel Down corner rivets
  circle(c, -16, -24.5, 2.1, GOLD);
  circle(c, 16, -24.5, 2.1, GOLD);
  // Engraved center rune slot
  box(c, -4, -20, 8, 10, INK);
  box(c, -2.5, -18.5, 5, 7, claimed ? "#3a405c" : "#ffd966");
  if (!claimed) box(c, -1, -17, 2, 4, WHITE);
  c.restore();

  if (claimed) {
    // Claimed pedestal retains a quiet warm ember glow
    glowAt(c, x, y + 3, 24, [[0, "#ffd66047"], [1, "#ffd66000"]], 0.72);
    c.restore();
    return;
  }

  const bob = reduce ? 0 : Math.sin(t * 3.2) * 4.5;
  const ry = y - 16 + bob;

  // Two counter-rotating broken sacred filigree rings
  c.save();
  c.translate(x, ry);
  c.lineCap = "round";
  const ringA = reduce ? 0.35 : t * 1.35;
  const ringB = reduce ? -0.45 : -t * 0.9;
  for (let seg = 0; seg < 3; seg++) {
    const a0 = ringA + seg * ((Math.PI * 2) / 3);
    c.strokeStyle = GOLD;
    c.lineWidth = 1.9;
    c.beginPath();
    c.arc(0, 0, 22, a0, a0 + 1.15);
    c.stroke();

    const b0 = ringB + seg * ((Math.PI * 2) / 3);
    c.strokeStyle = seg % 2 === 0 ? "#70fff0" : accent;
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, 0, 30, b0, b0 + 0.92);
    c.stroke();
  }
  c.restore();

  // Hovering Golden Ancient Scroll / Poneglyph Medallion
  joint(c, x, ry, -0.12 + (reduce ? 0 : Math.sin(t * 2.1) * 0.05));
  c.lineJoin = "round";
  cel(c, "#ffca4b", "M0 -15 L12 -8 L12 8 L0 15 L-12 8 L-12 -8Z", 2);
  cel(c, "#b45b26", "M0 15 L12 8 L12 -8 L5 -4 L5 5 L0 9Z", 0);
  cel(c, "#fff1a8", "M0 -13 L-10 -7 L-10 3 L-5 0 L-5 -5 L0 -8Z", 0);
  cel(c, "#17142b", "M-7 -6 H7 V6 H-7Z", 1.2);
  cel(c, "#70fff0", "M0 -6.5 L5.5 0 L0 6.5 L-5.5 0Z", 1);
  circle(c, -1.2, -1.6, 1.8, WHITE);
  // Decorative scroll end-caps in relic's signature accent
  cel(c, accent, "M-14 -10 H-9 V-7 H-14Z M9 7 H14 V10 H9Z", 1);
  c.restore();

  star4(c, x + 10, ry - 11, reduce ? 5.5 : 5 + Math.sin(t * 6.5) * 1.8, 1.6, reduce ? 0 : t * 1.4, WHITE);

  // 6 rising diamond-shaped cel sparks spiraling upward around the pedestal
  for (let i = 0; i < 6; i++) {
    const rise = reduce ? ((i + 0.5) / 6) * 64 : posMod(t * 24 + i * 19, 64);
    const u = rise / 64;
    const ang = i * 1.05 + (reduce ? 0 : t * 2.1 + u * 2.8);
    const mx = x + Math.cos(ang) * (16 + (1 - u) * 10);
    const my = y + 6 - rise;
    const s = Math.max(0.1, (1 - u) * 4.4);
    if (s <= 0.35) continue;
    joint(c, mx, my);
    c.scale(s / 4, s / 4);
    cel(c, i % 2 === 0 ? GOLD : "#70fff0", "M0 -5 L3.2 0 L0 5 L-3.2 0Z", 0.9);
    c.restore();
  }

  // Subtle proximity prompt when within 190px
  if (Math.hypot(g.player.x - x, g.player.y - 22 - y) < 190) {
    label(c, x, y - 52 + bob * 0.4, "RELIC", GOLD, 11);
  }
  c.restore();
}

function drawRelicBurst(c: Pen, progress: number, reduce: boolean) {
  const p = sat(progress);
  if (p >= 1) return;
  const inv = 1 - p;
  const ease = 1 - inv * inv * inv;

  c.save();

  // Vertical Golden Sky-Beam (44px -> 0px wide, 240px tall)
  const beamW = Math.max(0.5, 44 * inv);
  wash(
    c,
    -beamW * 0.5,
    -220,
    beamW,
    244,
    [[0, "#ffdc6600"], [0.35, "#ffdc6696"], [0.85, "#fffbea9e"], [1, "#ffdc6600"]],
    false,
    0.82 * inv,
  );
  const coreW = Math.max(0.4, 14 * inv);
  wash(
    c,
    -coreW * 0.5,
    -210,
    coreW,
    230,
    [[0, "#fffbea00"], [0.5, "#fffbeae6"], [1, "#fffbea00"]],
    false,
    0.9 * inv,
  );

  // Warm radiant burst at relic core
  glowAt(c, 0, -14, 108 * (0.42 + 0.58 * ease), [[0, "#fffbeacc"], [0.45, "#ffdc6678"], [1, "#ffdc6600"]], inv * 0.88);

  // Twin spiraling halo rings (#ffdc66 + #70fff0, 18 -> 115px)
  const r1 = 18 + 97 * ease;
  c.strokeStyle = GOLD;
  c.lineWidth = Math.max(0.75, 5.2 * inv);
  c.beginPath();
  c.arc(0, -14, r1, 0, Math.PI * 2);
  c.stroke();

  const p2 = sat((p - 0.08) / 0.92);
  if (p2 > 0) {
    const inv2 = 1 - p2;
    const r2 = 14 + 86 * (1 - inv2 * inv2 * inv2);
    c.strokeStyle = "#70fff0";
    c.lineWidth = Math.max(0.6, 3.4 * inv2);
    c.beginPath();
    c.arc(0, -14, r2, 0, Math.PI * 2);
    c.stroke();
  }

  // Crisp flash starburst at core
  star4(c, 0, -14, 34 * inv, 6 * inv, reduce ? 0 : p * 1.5, WHITE);

  // 12 sparkling 4-point star confetti motes drifting upward with sinusoidal sway
  if (!reduce) {
    for (let i = 0; i < 12; i++) {
      const spread = ((i % 2 === 0 ? 1 : -1) * (10 + (i * 17) % 44));
      const mx = spread * (0.35 + 0.95 * ease) + Math.sin(p * 9 + i * 1.3) * 8;
      const my = -12 - ease * (58 + (i % 4) * 32);
      const sz = (7.5 - (i % 3) * 1.4) * inv;
      if (sz <= 0.6) continue;
      star4(
        c,
        mx,
        my,
        sz,
        sz * 0.32,
        p * 3.2 + i * 0.7,
        i % 3 === 0 ? WHITE : i % 3 === 1 ? GOLD : "#70fff0",
      );
    }
  }

  c.restore();
}

function drawRelicBanner(c: Pen, g: Escape, w: number, h: number, reduce: boolean) {
  const b = g.relicBanner;
  if (!b) return;
  const age = Math.max(0, b.maxTimer - b.timer);
  const alpha = Math.min(sat(age / 0.16), sat(b.timer / 0.36));
  if (alpha <= 0.01) return;

  const collected = b.kind === "collected";
  const border = collected ? GOLD : "#ff5474";
  const accent = collected ? b.relic.accent : "#ff92a8";
  const plateBg = collected ? "#0b0f24eb" : "#1c0a16eb";
  const slide = reduce ? 0 : (1 - sat(age / 0.22)) ** 3 * -16;
  const halfW = limit(w * 0.44, 152, 234);
  const halfH = 31;
  const cy = limit(h * 0.125, 58, 92) + slide;

  c.save();
  c.translate(w * 0.5, cy);
  c.globalAlpha = alpha;

  // Chamfered Impel Down obsidian plaque (zero ctx.filter / shadowBlur)
  c.fillStyle = plateBg;
  c.strokeStyle = border;
  c.lineWidth = 2;
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(-halfW, 0);
  c.lineTo(-halfW + 14, -halfH);
  c.lineTo(halfW - 14, -halfH);
  c.lineTo(halfW, 0);
  c.lineTo(halfW - 14, halfH);
  c.lineTo(-halfW + 14, halfH);
  c.closePath();
  c.fill();
  c.stroke();

  // Inner filigree rule along top edge
  titleRule(c, 0, -halfH + 4, halfW - 26, border);

  // Subtle gleam sweep across top rule on arrival
  if (!reduce && age > 0.12 && age < 0.44) {
    const u = (age - 0.12) / 0.32;
    star4(c, (halfW - 28) * (2 * u - 1), -halfH + 4, 10 * Math.sin(Math.PI * u), 2, 0, WHITE);
  }

  const eyebrow = collected
    ? `RELIC CLAIMED — ${collectedRelicCount(g.relicLedger)} / 7`
    : "RELIC PERMANENTLY SEALED";
  label(c, 0, -14, eyebrow, border, 10);

  // Flanking ornaments
  for (const s of [-1, 1]) {
    star4(c, s * (halfW - 22), 0, 5.5, 2, 0, border);
  }

  // Relic name (bold serif, scaled safely to fit narrow viewports)
  const title = b.relic.name.toUpperCase();
  c.font = `700 ${Math.round(limit(w * 0.022, 13, 17))}px Georgia, "Times New Roman", serif`;
  c.lineJoin = "round";
  c.lineWidth = 3.5;
  c.strokeStyle = "#050712";
  c.fillStyle = collected ? WHITE : "#ffd2dc";
  c.textAlign = "center";
  const maxTextW = halfW * 1.72;
  const titleW = c.measureText(title).width;
  c.save();
  if (titleW > maxTextW) c.scale(maxTextW / titleW, maxTextW / titleW);
  c.strokeText(title, 0, 5);
  c.fillText(title, 0, 5);
  c.restore();

  // Short effect or sealed subcopy
  const sub = collected ? b.relic.shortEffect : "LEFT BEHIND · SEALED FOR THIS RUN";
  c.font = `700 ${Math.round(limit(w * 0.014, 9.5, 11))}px monospace`;
  c.lineWidth = 3;
  c.strokeStyle = "#050712";
  c.fillStyle = accent;
  const subW = c.measureText(sub).width;
  c.save();
  if (subW > maxTextW) c.scale(maxTextW / subW, maxTextW / subW);
  c.strokeText(sub, 0, 21);
  c.fillText(sub, 0, 21);
  c.restore();

  c.restore();
}

// ============================================================================
// COMBO CHAIN HUD INDICATOR & 3-LAYER GAME-DEV HITBOX VISUALIZER (H KEY)
// ============================================================================

function drawComboCounter(c: Pen, g: Escape, w: number, h: number, reduce: boolean) {
  const pulse = reduce ? 1 : 1 + Math.min(0.18, sat((g.comboTimer - 2.35) / 0.25) * 0.18);
  const fade = sat(g.comboTimer / 0.4);
  const hot = g.comboChain >= 6;
  const col = hot ? "#ffe47a" : g.spec.color;
  c.save();
  c.globalAlpha = fade;
  c.translate(w - Math.max(82, w * 0.08), Math.min(148, h * 0.24));
  c.scale(pulse, pulse);
  c.font = "900 26px Georgia, serif";
  c.textAlign = "right";
  c.lineWidth = 5;
  c.strokeStyle = "#050712";
  c.fillStyle = col;
  const txt = `${g.comboChain} HIT`;
  c.strokeText(txt, 0, 0);
  c.fillText(txt, 0, 0);
  c.font = "700 10px monospace";
  c.fillStyle = WHITE;
  c.lineWidth = 3;
  const sub = hot ? "CONQUEROR FLOW" : "COMBO CHAIN";
  c.strokeText(sub, 0, 14);
  c.fillText(sub, 0, 14);
  c.restore();
}

function strokeDebugBox(c: Pen, b: AABB, stroke: string, fill: string, dashed = false) {
  c.save();
  c.fillStyle = fill;
  c.fillRect(b.x, b.y, b.w, b.h);
  c.strokeStyle = stroke;
  c.lineWidth = 1.6;
  if (dashed) c.setLineDash([4, 3]);
  c.strokeRect(b.x, b.y, b.w, b.h);
  c.restore();
}

function strokeDebugCapsule(c: Pen, cap: Capsule, stroke: string, fill: string) {
  const dx = cap.x2 - cap.x1;
  const dy = cap.y2 - cap.y1;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  c.save();
  c.translate(cap.x1, cap.y1);
  c.rotate(ang);
  c.beginPath();
  c.arc(0, 0, cap.r, Math.PI / 2, -Math.PI / 2);
  c.arc(len, 0, cap.r, -Math.PI / 2, Math.PI / 2);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = stroke;
  c.lineWidth = 1.8;
  c.stroke();
  c.restore();
}

function drawHitboxOverlay(c: Pen, g: Escape) {
  c.save();
  // 1. Player Pushbox (cyan dashed) & Favor-the-Player Hurtbox (lime green)
  strokeDebugBox(c, g.getPlayerPushbox(), "#38e8ff", "rgba(56, 232, 255, 0.10)", true);
  strokeDebugBox(c, g.getPlayerHurtbox(), "#5cff7a", "rgba(92, 255, 122, 0.18)");

  // 2. Active Parry Box (gold)
  if (g.parryTimer > 0) {
    strokeDebugBox(c, getPlayerParryBox(g.playerBoxState()), "#ffe066", "rgba(255, 224, 102, 0.22)");
  }

  // 3. Active Player Melee Hitbox (red capsule + core, gold tipper sweetspot!)
  if (g.activeMeleeHitbox && g.cutting) {
    const hb = g.activeMeleeHitbox;
    strokeDebugBox(c, hb.core, "#ff5b73", "rgba(255, 91, 115, 0.14)", true);
    strokeDebugCapsule(c, hb.capsule, "#ff3b5c", "rgba(255, 59, 92, 0.18)");
    if (!hb.isDown) {
      strokeDebugCapsule(c, hb.sweetspot, "#ffd84d", "rgba(255, 216, 77, 0.22)");
    }
  }

  // 4. Enemies & Bosses (Pushbox cyan, Hurtbox green, Contact Hitbox red, Shield Guardbox gold)
  for (const e of g.enemies) {
    if (e.hp <= 0) continue;
    if (e.kind === "boss" && g.arenaState === "idle") continue;
    strokeDebugBox(c, g.getEnemyPushbox(e), "#38e8ff", "rgba(56, 232, 255, 0.08)", true);
    strokeDebugBox(c, g.getEnemyHurtbox(e), "#5cff7a", "rgba(92, 255, 122, 0.14)");
    strokeDebugBox(c, e.lunge > 0 && e.kind !== "boss" ? getEnemyChargeHitbox(e) : g.getEnemyContactHitbox(e), "#ff4b66", "rgba(255, 75, 102, 0.18)");
    const shield = getShieldGuardbox(e);
    if (shield) {
      strokeDebugBox(c, shield, "#ffd84d", "rgba(255, 216, 77, 0.24)");
    }
  }

  // 5. Active Bolts (swept hit circles)
  for (const b of g.bolts) {
    if ((b.delay ?? 0) > 0) continue;
    const r = getBoltHitRadius(b.kind, b.heavy, b.friendly);
    c.beginPath();
    c.arc(b.x, b.y, r, 0, Math.PI * 2);
    c.fillStyle = b.friendly ? "rgba(105, 255, 230, 0.25)" : "rgba(255, 75, 102, 0.28)";
    c.fill();
    c.strokeStyle = b.friendly ? "#69ffe6" : "#ff4b66";
    c.lineWidth = 1.5;
    c.stroke();
  }
  c.restore();
}

function drawHitboxLegend(c: Pen, _w: number, h: number) {
  const padX = 14;
  // Position cleanly above the bottom action dock (and clear of top-left HUD) at 1280x720
  const y = Math.max(126, h - 104);
  c.save();
  c.fillStyle = "rgba(7, 10, 24, 0.84)";
  c.strokeStyle = "rgba(148, 178, 218, 0.45)";
  c.lineWidth = 1;
  c.fillRect(padX, y - 16, 368, 24);
  c.strokeRect(padX, y - 16, 368, 24);
  c.font = "700 10.5px monospace";
  c.textAlign = "left";
  c.fillStyle = WHITE;
  c.fillText("[H] BOXES:", padX + 8, y);
  c.fillStyle = "#38e8ff";
  c.fillText("PUSH", padX + 82, y);
  c.fillStyle = "#5cff7a";
  c.fillText("HURT", padX + 124, y);
  c.fillStyle = "#ff4b66";
  c.fillText("HIT", padX + 168, y);
  c.fillStyle = "#ffd84d";
  c.fillText("SWEETSPOT / GUARD", padX + 204, y);
  c.restore();
}
