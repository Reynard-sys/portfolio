import {
  BOSS_BY_ID,
  BossBlast,
  BossConfig,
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
  Spring,
  Totem,
  Updraft,
  Wall,
  limit,
  retractSpikeState,
} from "./engine";
import { CamState, createCamState, updateCamera } from "./camera";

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
};

const camTrackers = new WeakMap<Escape, CamTracker>();
const lowerPlayspaceCache = new WeakMap<Ledge, boolean>();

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

const torchGlowCache = new Map<number, HTMLCanvasElement>();
function getTorchGlowSprite(level: number, theme: FloorTheme): HTMLCanvasElement | null {
  const cached = torchGlowCache.get(level);
  if (cached) return cached;
  const sprite = makeRadialSprite(128, 4, theme.torchGlow);
  if (sprite) torchGlowCache.set(level, sprite);
  return sprite;
}

type GlowSpriteKind = "saw" | "lanternIdle" | "lanternHit";
const glowSpriteCache = new Map<GlowSpriteKind, HTMLCanvasElement>();
function getGlowSprite(kind: GlowSpriteKind): HTMLCanvasElement | null {
  const cached = glowSpriteCache.get(kind);
  if (cached) return cached;
  const sprite =
    kind === "saw"
      ? makeRadialSprite(96, 14, "rgba(255, 43, 89, 0.28)")
      : kind === "lanternHit"
        ? makeRadialSprite(96, 4, "rgba(130, 255, 240, 0.72)")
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
        : "rgba(180, 230, 255, 0.11)";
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

  bgLayerCache = { w: bw, h: bh, level, hasArt, canvas: el };
  return el;
}

type VigKind = "normal" | "low" | "magellan";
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
      : kind === "magellan"
        ? "rgba(38, 4, 24, 0.58)"
        : "rgba(4, 6, 16, 0.52)",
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
        const grad = c.createRadialGradient(tx, ty - 6, 3, tx, ty - 6, glowR);
        grad.addColorStop(0, theme.torchGlow);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = grad;
        c.beginPath();
        c.arc(tx, ty - 6, glowR, 0, Math.PI * 2);
        c.fill();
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
  const mistGrad = c.createLinearGradient(0, camY + viewH * 0.55, 0, camY + viewH);
  mistGrad.addColorStop(0, "rgba(0,0,0,0)");
  mistGrad.addColorStop(1, theme.mist);
  c.fillStyle = mistGrad;
  c.fillRect(camX, camY + viewH * 0.55, viewW, viewH * 0.45);

  // Rising lava underglow (Blazing Hell)
  if (g.hazard?.kind === "lava" && g.danger < camY + viewH + 260) {
    const glowTop = Math.max(camY, g.danger - 240);
    const glowBot = Math.min(camY + viewH, g.danger);
    if (glowBot > glowTop) {
      const lavaGlow = c.createLinearGradient(0, glowTop, 0, g.danger);
      lavaGlow.addColorStop(0, "rgba(255, 76, 32, 0)");
      lavaGlow.addColorStop(1, "rgba(255, 92, 36, 0.36)");
      c.fillStyle = lavaGlow;
      c.fillRect(camX, glowTop, viewW, glowBot - glowTop);
    }
  }

  // Magellan Phase 2+: Rising venom mist (when poisonTide enabled)
  if (g.activeBossConfig?.poisonTide && g.phase >= 2) {
    const vTop = Math.max(camY, g.danger - 200);
    const vBot = Math.min(camY + viewH, g.danger);
    if (vBot > vTop) {
      const vGrad = c.createLinearGradient(0, vTop, 0, g.danger);
      vGrad.addColorStop(0, "rgba(183, 80, 253, 0)");
      vGrad.addColorStop(1, g.phase === 3 ? "rgba(220, 32, 82, 0.34)" : "rgba(148, 56, 224, 0.32)");
      c.fillStyle = vGrad;
      c.fillRect(camX, vTop, viewW, vBot - vTop);
    }
  }

  // Magellan Phase 3: Conqueror crimson lightning sky flicker
  if (
    g.activeBossConfig?.id === "magellan" &&
    g.phase === 3 &&
    g.arenaState === "locked" &&
    !reduce &&
    Math.sin(t * 7.3) > 0.92
  ) {
    c.strokeStyle = "rgba(255, 92, 148, 0.42)";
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
  const count = 28;
  const speedY = g.level === 2 ? -34 : g.level === 1 ? 26 : g.level === 5 ? 18 : -14;
  if (g.level === 1) {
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
  } else if (g.level === 3) {
    c.fillStyle = "rgba(255, 206, 120, 0.32)";
    for (let i = 0; i < count; i++) {
      const seed = i * 173.3;
      const px = camX + posMod(seed * 13 + t * -32, viewW);
      const py = camY + posMod(seed * 7 + t * speedY, viewH);
      c.fillRect(px, py, 10 + (i % 4) * 3, 1.5);
    }
  } else if (g.level === 5) {
    for (let p = 0; p < 2; p++) {
      c.fillStyle = p ? "rgba(255, 86, 118, 0.55)" : "rgba(255, 190, 204, 0.35)";
      for (let i = p; i < count; i += 2) {
        const seed = i * 173.3;
        const px = camX + posMod(seed * 13 + t * Math.sin(t + i) * 8, viewW);
        const py = camY + posMod(seed * 7 + t * speedY, viewH);
        c.fillRect(px, py, 4, 2);
      }
    }
  } else if (g.level === 2 || g.level === 4) {
    const colA = g.level === 2 ? "#ff6430" : "rgba(155, 240, 96, 0.38)";
    const colB = g.level === 2 ? "#ffd15c" : "rgba(255, 198, 92, 0.35)";
    for (let p = 0; p < 2; p++) {
      c.fillStyle = p ? colB : colA;
      c.beginPath();
      for (let i = p; i < count; i += 2) {
        const seed = i * 173.3;
        const px = camX + posMod(seed * 13 + t * Math.sin(t + i) * 8, viewW);
        const py = camY + posMod(seed * 7 + t * speedY, viewH);
        const r = g.level === 2 ? 1.5 + (i % 3) * 0.8 : 2 + (i % 3);
        c.moveTo(px + r, py);
        c.arc(px, py, r, 0, Math.PI * 2);
      }
      c.fill();
    }
  } else {
    c.fillStyle = hexToRgba(theme.mote, 0.55);
    c.beginPath();
    for (let i = 0; i < count; i++) {
      const seed = i * 173.3;
      const px = camX + posMod(seed * 13 + t * Math.sin(t + i) * 8, viewW);
      const py = camY + posMod(seed * 7 + t * speedY, viewH);
      const r = 1.8 + (i % 2);
      c.moveTo(px + r, py);
      c.arc(px, py, r, 0, Math.PI * 2);
    }
    c.fill();
  }
  c.restore();
}

// ============================================================================
// LAYER 3: PLAYABLE GEOMETRY & WHITE PALACE x CELESTE PARKOUR OBSTACLES
// ============================================================================
function drawUpdraft(c: Pen, u: Updraft, g: Escape, theme: FloorTheme, reduce: boolean) {
  c.save();
  const isHot = g.level === 2 || g.hazard?.kind === "lava";
  const baseCol = isHot ? "#ff8844" : "#69ffe6";
  const ribbonCol = isHot ? "#ffd685" : "#c4ffff";
  const t = reduce ? 0 : g.local;

  // Soft translucent rising thermal column
  const hGrad = c.createLinearGradient(u.x, u.y, u.x + u.w, u.y);
  hGrad.addColorStop(0, hexToRgba(baseCol, 0));
  hGrad.addColorStop(0.2, hexToRgba(baseCol, 0.13));
  hGrad.addColorStop(0.5, hexToRgba(baseCol, 0.2));
  hGrad.addColorStop(0.8, hexToRgba(baseCol, 0.13));
  hGrad.addColorStop(1, hexToRgba(baseCol, 0));
  c.fillStyle = hGrad;
  c.fillRect(u.x, u.y, u.w, u.h);

  // Subtle side boundary wisps
  c.strokeStyle = hexToRgba(theme.accent, 0.22);
  c.lineWidth = 1.5;
  c.setLineDash([8, 10]);
  c.lineDashOffset = reduce ? 0 : t * 180;
  c.beginPath();
  c.moveTo(u.x + 3, u.y + 8);
  c.lineTo(u.x + 3, u.y + u.h - 8);
  c.moveTo(u.x + u.w - 3, u.y + 8);
  c.lineTo(u.x + u.w - 3, u.y + u.h - 8);
  c.stroke();
  c.setLineDash([]);

  // Clip inside column for scrolling upward wind ribbons (340 px/s)
  c.beginPath();
  c.rect(u.x, u.y, u.w, u.h);
  c.clip();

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
  const cx = u.x + u.w * 0.5;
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
  const ventGrad = c.createRadialGradient(
    u.x + u.w * 0.5,
    u.y + u.h,
    4,
    u.x + u.w * 0.5,
    u.y + u.h,
    u.w * 0.6,
  );
  ventGrad.addColorStop(0, hexToRgba(baseCol, 0.34));
  ventGrad.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = ventGrad;
  c.fillRect(u.x - 10, u.y + u.h - 26, u.w + 20, 30);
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

  // Broken crumbling grate: subtle respawn outline matching exact solid block height
  if (l.broken) {
    c.save();
    c.strokeStyle = "rgba(140, 156, 198, 0.28)";
    c.setLineDash([6, 6]);
    c.lineWidth = 2;
    c.strokeRect(l.x + 2, l.y + 2, l.w - 4, Math.max(8, lh - 4));
    c.restore();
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
    const iceGrad = c.createLinearGradient(l.x, l.y, l.x, l.y + lh);
    iceGrad.addColorStop(0, "#e4ffff");
    iceGrad.addColorStop(0.28, "#7cf2ff");
    iceGrad.addColorStop(0.76, "#2c82b0");
    iceGrad.addColorStop(1, "#16486e");
    c.fillStyle = iceGrad;
    c.fillRect(l.x, l.y, l.w, bodyH);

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
  const ox = shaking && !reduce ? Math.sin(t * 95) * 3.5 : 0;
  const oy = shaking && !reduce ? Math.cos(t * 110) * 1.5 : 0;
  const lx = l.x + ox;
  const ly = l.y + oy;
  const visLeft = Math.max(0, camX - 48 - lx);
  const visRight = Math.min(l.w, camX + viewW + 48 - lx);

  // Determine if this floor is an anchored lower-spine ground column vs. a finite solid block of exact height lh
  const isSolidFloor = !l.upper && !l.crumble && !l.moveAxis && lh >= 32;
  let hasLowerPlayspace = false;
  if (isSolidFloor) {
    const cached = lowerPlayspaceCache.get(l);
    if (cached !== undefined) {
      hasLowerPlayspace = cached;
    } else {
      hasLowerPlayspace =
        g.ledges.some(
          (o) =>
            o !== l &&
            o.ice === undefined &&
            o.y > l.y + 14 &&
            o.x < l.x + l.w - 24 &&
            o.x + o.w > l.x + 24,
        ) ||
        g.updrafts.some(
          (u) => u.y + u.h > l.y + 14 && u.x < l.x + l.w - 12 && u.x + u.w > l.x + 12,
        );
      lowerPlayspaceCache.set(l, hasLowerPlayspace);
    }
  }

  if (isSolidFloor && !hasLowerPlayspace) {
    // Full lower-spine basalt column anchored cleanly to g.worldHeight + 80 (culled in BOTH X and Y!)
    const colH = Math.max(48, g.worldHeight - ly + 80);
    const drawX = Math.max(lx, camX - 16);
    const drawW = Math.min(lx + l.w, camX + viewW + 16) - drawX;
    if (drawW > 0) box(c, drawX, ly, drawW, colH, INK);

    const startRow = Math.max(0, Math.floor((camY - 24 - (ly + 14)) / 22));
    const maxBy = Math.min(ly + colH - 6, camY + viewH + 40);
    const maxBx = Math.min(l.w - 6, visRight);

    // Batch bricks by row color (avoids switching fillStyle twice per brick!)
    for (let row = startRow; ; row++) {
      const by = ly + 14 + row * 22;
      if (by > maxBy) break;
      const stagger = (row % 2) * 18;
      const firstK = Math.max(0, Math.floor((visLeft + stagger - 42) / 42));
      const startBx = -stagger + firstK * 42;
      c.fillStyle = row % 2 ? theme.stoneA : theme.stoneB;
      for (let bx = startBx; bx < maxBx; bx += 42) {
        const sx = Math.max(4, bx + 4);
        const sw = Math.min(36, l.w - sx - 4);
        if (sw < 6) continue;
        c.fillRect(Math.round(lx + sx), Math.round(by), Math.round(sw), 18);
      }
      c.fillStyle = "rgba(255,255,255,0.06)";
      for (let bx = startBx; bx < maxBx; bx += 42) {
        const sx = Math.max(4, bx + 4);
        const sw = Math.min(36, l.w - sx - 4);
        if (sw < 6) continue;
        c.fillRect(Math.round(lx + sx), Math.round(by), Math.round(sw), 2);
      }
    }
  } else if (l.crumble) {
    // Crumbling iron grate block of exact height lh with solid shadowed bottom soffit
    box(c, lx - 2, ly - 1, l.w + 4, lh + 2, INK);
    const innerH = Math.max(6, lh - 12);
    box(c, lx + 2, ly + 6, l.w - 4, innerH, "#24283e");
    c.fillStyle = "#0d1020";
    const gStart = Math.max(10, Math.floor(visLeft / 14) * 14 + 10);
    const gEnd = Math.min(l.w - 8, visRight);
    for (let gx = gStart; gx < gEnd; gx += 14) {
      c.fillRect(Math.round(lx + gx), Math.round(ly + 6), 4, Math.round(innerH));
    }
    // Mid-height iron cross-brace for heavy grate silhouette
    box(c, lx + 3, ly + 6 + Math.floor(innerH * 0.45), l.w - 6, 2.5, "#3a4364");
    // Heavy shadowed bottom iron soffit/lip flush at ly + lh
    box(c, lx - 3, ly + lh - 6, l.w + 6, 7, INK);
    box(c, lx - 1, ly + lh - 5, l.w + 2, 4, "#131729");
    box(c, lx + 1, ly + lh - 6, l.w - 2, 1.5, shaking ? "#ff7654" : "#444e70");
  } else if (l.moveAxis) {
    // Moving cargo lift block of exact height lh with steel truss web & under-girder soffit
    box(c, lx - 2, ly - 1, l.w + 4, lh + 2, INK);
    const webH = Math.max(6, lh - 12);
    box(c, lx + 2, ly + 6, l.w - 4, webH, "#28314d");

    // Diagonal steel girder struts inside web
    c.save();
    c.strokeStyle = "#46557d";
    c.lineWidth = 2;
    c.beginPath();
    const step = 20;
    for (let gx = lx + 10; gx < lx + l.w - 14; gx += step) {
      const nextX = Math.min(lx + l.w - 10, gx + step);
      c.moveTo(gx, ly + 7);
      c.lineTo(nextX, ly + 6 + webH - 1);
      c.moveTo(nextX, ly + 7);
      c.lineTo(gx, ly + 6 + webH - 1);
    }
    c.stroke();
    c.restore();

    // Heavy shadowed steel under-girder soffit flush at ly + lh
    box(c, lx - 3, ly + lh - 6, l.w + 6, 7, INK);
    box(c, lx - 1, ly + lh - 5, l.w + 2, 4, "#14192e");
    box(c, lx + 1, ly + lh - 6, l.w - 2, 1.5, "#5c6d99");

    // End brass bumper plates spanning full height lh
    box(c, lx - 2, ly + 1, 10, lh - 2, "#8e733b");
    box(c, lx + l.w - 8, ly + 1, 10, lh - 2, "#8e733b");
    box(c, lx, ly + 3, 2, lh - 6, "#d4b36a");
    box(c, lx + l.w - 6, ly + 3, 2, lh - 6, "#d4b36a");

    // Central golden drive hub
    circle(c, lx + l.w * 0.5, ly + lh * 0.52, 5, GOLD);
    circle(c, lx + l.w * 0.5, ly + lh * 0.52, 2, INK);
  } else {
    // Non-ground solid stone/iron block (culled horizontally!)
    box(c, lx - 2, ly - 1, l.w + 4, lh + 2, INK);
    const bodyTop = ly + 7;
    const bodyH = Math.max(6, lh - 13);
    box(c, lx + 2, bodyTop, l.w - 4, bodyH, theme.stoneA);

    const rows = lh >= 32 ? 2 : 1;
    const rowStep = bodyH / rows;
    const maxBx = Math.min(l.w - 8, visRight);
    for (let row = 0; row < rows; row++) {
      const by = bodyTop + Math.round(row * rowStep) + 1;
      const bh = Math.max(4, Math.round(rowStep) - 2);
      const stagger = (row % 2) * 18;
      const firstK = Math.max(0, Math.floor((visLeft + stagger - 38) / 38));
      const startBx = -stagger + firstK * 38;
      for (let bx = startBx; bx < maxBx; bx += 38) {
        const sx = Math.max(5, bx + 4);
        const sw = Math.min(32, l.w - sx - 5);
        if (sw < 5) continue;
        if ((row + Math.floor((bx + 38) / 38)) % 2) {
          c.fillStyle = theme.stoneB;
          c.fillRect(Math.round(lx + sx), Math.round(by), Math.round(sw), bh);
        }
      }
      c.fillStyle = "rgba(255,255,255,0.09)";
      for (let bx = startBx; bx < maxBx; bx += 38) {
        const sx = Math.max(5, bx + 4);
        const sw = Math.min(32, l.w - sx - 5);
        if (sw < 5) continue;
        c.fillRect(Math.round(lx + sx), Math.round(by), Math.round(sw), 1.5);
      }
      c.fillStyle = "rgba(4,6,16,0.55)";
      for (let bx = startBx; bx < maxBx; bx += 38) {
        const sx = Math.max(5, bx + 4);
        const sw = Math.min(32, l.w - sx - 5);
        if (sw < 5) continue;
        c.fillRect(Math.round(lx + sx), Math.round(by + bh - 1), Math.round(sw), 1);
      }
    }

    // Bolted wrought-iron side end-caps so block reads as heavy architectural masonry
    box(c, lx, bodyTop - 1, 5, bodyH + 1, "#27304d");
    box(c, lx + l.w - 5, bodyTop - 1, 5, bodyH + 1, "#27304d");
    box(c, lx + 1.5, bodyTop + Math.floor(bodyH * 0.4), 2, 2, "#8a98bd");
    box(c, lx + l.w - 3.5, bodyTop + Math.floor(bodyH * 0.4), 2, 2, "#8a98bd");

    // Heavy shadowed bottom stone soffit/lip (unmistakably solid ceiling boundary at ly + lh!)
    box(c, lx - 3, ly + lh - 6, l.w + 6, 7, INK);
    box(c, lx - 1, ly + lh - 5, l.w + 2, 4, "#0c1024");
    box(c, lx + 1, ly + lh - 6, l.w - 2, 1.5, theme.trim);
    c.fillStyle = "#1f2742";
    const dStart = Math.max(8, Math.floor(visLeft / 24) * 24 + 8);
    const dEnd = Math.min(l.w - 10, visRight);
    for (let dx = dStart; dx < dEnd; dx += 24) {
      c.fillRect(Math.round(lx + dx), Math.round(ly + lh - 4), 8, 2);
    }
  }

  // Beveled top rim & crisp iron rivets (horizontally culled!)
  box(c, lx - 3, ly - 3, l.w + 6, 10, INK);
  box(c, lx, ly, l.w, 4, l.crumble ? (shaking ? "#ff7654" : "#9ba4c4") : theme.accent);
  box(c, lx, ly + 4, l.w, 3, theme.trim);
  box(c, lx, ly, l.w, 1.5, "rgba(255,255,255,0.45)");
  const rStart = Math.max(10, Math.floor(visLeft / 26) * 26 + 10);
  const rEnd = Math.min(l.w - 6, visRight);
  c.fillStyle = "#7d88ad";
  for (let rx = rStart; rx < rEnd; rx += 26) {
    if (l.moveAxis && Math.abs(rx + 2 - l.w * 0.5) < 11) continue;
    c.fillRect(Math.round(lx + rx), Math.round(ly + 8), 4, 3);
  }
  c.fillStyle = "#d8e4ff";
  for (let rx = rStart; rx < rEnd; rx += 26) {
    if (l.moveAxis && Math.abs(rx + 2 - l.w * 0.5) < 11) continue;
    c.fillRect(Math.round(lx + rx), Math.round(ly + 8), 2, 1);
  }

  // Glowing fracture cracks when crumbling
  if (shaking) {
    const progress = 1 - (l.crumbleTimer ?? 0) / 0.42;
    c.save();
    c.strokeStyle = progress > 0.5 ? "#ff9852" : "#ffdc66";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(lx + l.w * 0.3, ly);
    c.lineTo(lx + l.w * 0.35, ly + lh * 0.45);
    c.lineTo(lx + l.w * 0.28, ly + lh - 2);
    c.moveTo(lx + l.w * 0.68, ly);
    c.lineTo(lx + l.w * 0.62, ly + lh * 0.5);
    c.lineTo(lx + l.w * 0.72, ly + lh - 1);
    c.stroke();
    c.restore();
  }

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

function drawWall(c: Pen, w: Wall, theme: FloorTheme, camY: number, viewH: number) {
  const visTop = Math.max(w.y, camY - 40);
  const visBot = Math.min(w.y + w.h, camY + viewH + 40);
  if (visBot <= visTop) return;

  box(c, w.x - 2, visTop - 2, w.w + 4, visBot - visTop + 4, INK);
  box(c, w.x, visTop, w.w, visBot - visTop, theme.stoneA);

  // Carved stone blocks (vertically culled & color-batched!)
  const bStart = w.y + 4 + Math.max(0, Math.floor((visTop - (w.y + 4)) / 24)) * 24;
  const bEnd = Math.min(w.y + w.h - 10, visBot);
  c.fillStyle = theme.stoneB;
  for (let by = bStart; by < bEnd; by += 24) {
    c.fillRect(Math.round(w.x + 2), Math.round(by), Math.round(w.w - 4), 20);
  }
  c.fillStyle = "rgba(255,255,255,0.08)";
  for (let by = bStart; by < bEnd; by += 24) {
    c.fillRect(Math.round(w.x + 2), Math.round(by), Math.round(w.w - 4), 2);
  }

  // Iron banding straps (vertically culled!)
  const sStart = w.y + 30 + Math.max(0, Math.floor((visTop - (w.y + 30)) / 68)) * 68;
  const sEnd = Math.min(w.y + w.h - 20, visBot);
  for (let sy = sStart; sy < sEnd; sy += 68) {
    box(c, w.x - 1, sy, w.w + 2, 7, "#2c344f");
    box(c, w.x + 3, sy + 2, 3, 3, "#8a96ba");
    box(c, w.x + w.w - 6, sy + 2, 3, 3, "#8a96ba");
  }

  const isSpiked = (side: "left" | "right", yPos: number) => {
    if (!w.spikeZones) return false;
    return w.spikeZones.some(
      (z) => (z.side === side || z.side === "both") && yPos >= z.y0 - 4 && yPos <= z.y1 + 4,
    );
  };

  // Crisp chalk/cyan climbable grip notches ONLY on safe faces (vertically culled!)
  const gStart = w.y + 10 + Math.max(0, Math.floor((visTop - (w.y + 10)) / 16)) * 16;
  const gEnd = Math.min(w.y + w.h - 10, visBot);
  c.fillStyle = theme.accent;
  for (let gy = gStart; gy < gEnd; gy += 16) {
    if (!isSpiked("left", gy + 4)) c.fillRect(Math.round(w.x - 1), Math.round(gy), 3, 8);
    if (!isSpiked("right", gy + 4)) c.fillRect(Math.round(w.x + w.w - 2), Math.round(gy), 3, 8);
  }
  c.fillStyle = WHITE;
  for (let gy = gStart; gy < gEnd; gy += 16) {
    if (!isSpiked("left", gy + 4)) c.fillRect(Math.round(w.x), Math.round(gy + 1), 2, 3);
    if (!isSpiked("right", gy + 4)) c.fillRect(Math.round(w.x + w.w - 2), Math.round(gy + 1), 2, 3);
  }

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

  // Top & bottom caps
  if (w.y >= visTop - 8) box(c, w.x - 3, w.y - 2, w.w + 6, 5, theme.trim);
  if (w.y + w.h <= visBot + 8) box(c, w.x - 3, w.y + w.h - 3, w.w + 6, 5, theme.trim);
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

function drawSaw(c: Pen, s: Saw, g: Escape, reduce: boolean) {
  const bx = s.baseX ?? s.x;
  const by = s.baseY ?? s.y;

  // 1. Dashed steel track or orbit ring behind buzzsaw
  c.save();
  if (s.axis === "x") {
    const amp = s.amp ?? 90;
    c.strokeStyle = "rgba(128, 146, 186, 0.45)";
    c.lineWidth = 3;
    c.setLineDash([7, 6]);
    c.beginPath();
    c.moveTo(bx - amp, by);
    c.lineTo(bx + amp, by);
    c.stroke();
    c.setLineDash([]);
    box(c, bx - amp - 4, by - 6, 6, 12, "#59668c");
    box(c, bx + amp - 2, by - 6, 6, 12, "#59668c");
  } else if (s.axis === "y") {
    const amp = s.amp ?? 80;
    c.strokeStyle = "rgba(128, 146, 186, 0.45)";
    c.lineWidth = 3;
    c.setLineDash([7, 6]);
    c.beginPath();
    c.moveTo(bx, by - amp);
    c.lineTo(bx, by + amp);
    c.stroke();
    c.setLineDash([]);
    box(c, bx - 6, by - amp - 4, 12, 6, "#59668c");
    box(c, bx - 6, by + amp - 2, 12, 6, "#59668c");
  } else if (s.axis === "orbit") {
    const orbitR = s.orbitR ?? s.amp ?? 85;
    c.strokeStyle = "rgba(128, 146, 186, 0.4)";
    c.lineWidth = 2.5;
    c.setLineDash([7, 6]);
    c.beginPath();
    c.arc(bx, by, orbitR, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
    // Tether arm & axle pivot
    c.strokeStyle = "rgba(110, 124, 162, 0.45)";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(s.x, s.y);
    c.stroke();
    circle(c, bx, by, 6, INK);
    circle(c, bx, by, 3.5, "#8794ba");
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
    const aura = c.createRadialGradient(0, 0, r * 0.4, 0, 0, auraR);
    aura.addColorStop(0, "rgba(255, 43, 89, 0.28)");
    aura.addColorStop(1, "rgba(255, 43, 89, 0)");
    c.fillStyle = aura;
    c.beginPath();
    c.arc(0, 0, auraR, 0, Math.PI * 2);
    c.fill();
  }

  c.rotate(angle);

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
    const halo = c.createRadialGradient(cx, cy, 2, cx, cy, 32);
    halo.addColorStop(0, "rgba(125, 249, 255, 0.45)");
    halo.addColorStop(1, "rgba(125, 249, 255, 0)");
    c.fillStyle = halo;
    c.beginPath();
    c.arc(cx, cy, 32, 0, Math.PI * 2);
    c.fill();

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
  const grad = c.createRadialGradient(0, -h, 2, 0, -h, 28 + ext * 10);
  grad.addColorStop(0, `rgba(105, 255, 230, ${glow})`);
  grad.addColorStop(0.55, `rgba(255, 216, 90, ${glow * 0.6})`);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = grad;
  c.beginPath();
  c.arc(0, -h, 28 + ext * 10, 0, Math.PI * 2);
  c.fill();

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
  const capGrad = c.createLinearGradient(-17, capY, 17, capY);
  capGrad.addColorStop(0, "#69ffe6");
  capGrad.addColorStop(0.5, "#ffd85a");
  capGrad.addColorStop(1, "#69ffe6");
  c.fillStyle = capGrad;
  c.fillRect(-17, capY, 34, 8);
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

function drawSignpost(c: Pen, sg: Signpost, theme: FloorTheme, t: number, reduce: boolean) {
  const x = sg.x;
  const y = sg.y;
  const cy = y - 40;
  const pulse = reduce ? 0.85 : 0.72 + 0.28 * Math.sin(t * 4.2 + x * 0.02);
  const nudge = reduce ? 0 : Math.sin(t * 4.5 + x * 0.03) * 2.2;

  c.save();

  // Wrought-iron gothic pedestal post
  box(c, x - 9, y - 6, 18, 6, INK);
  box(c, x - 7, y - 5, 14, 4, "#3b4668");
  box(c, x - 3, y - 28, 6, 23, INK);
  box(c, x - 1.5, y - 27, 3, 21, "#55638c");

  // Arched gothic stone/iron wall sconce plaque
  c.fillStyle = INK;
  c.beginPath();
  c.moveTo(x - 17, cy + 14);
  c.lineTo(x - 17, cy - 8);
  c.quadraticCurveTo(x - 17, cy - 19, x, cy - 22);
  c.quadraticCurveTo(x + 17, cy - 19, x + 17, cy - 8);
  c.lineTo(x + 17, cy + 14);
  c.closePath();
  c.fill();

  c.fillStyle = "#182038";
  c.beginPath();
  c.moveTo(x - 14, cy + 11);
  c.lineTo(x - 14, cy - 7);
  c.quadraticCurveTo(x - 14, cy - 15, x, cy - 18);
  c.quadraticCurveTo(x + 14, cy - 15, x + 14, cy - 7);
  c.lineTo(x + 14, cy + 11);
  c.closePath();
  c.fill();
  c.strokeStyle = hexToRgba(theme.accent, 0.45);
  c.lineWidth = 1.4;
  c.stroke();

  // Soft sconce glow
  const glow = c.createRadialGradient(x, cy - 2, 2, x, cy - 2, 26);
  glow.addColorStop(0, hexToRgba(theme.accent, 0.3 * pulse));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = glow;
  c.beginPath();
  c.arc(x, cy - 2, 26, 0, Math.PI * 2);
  c.fill();

  // Glowing directional vector chevron
  c.save();
  const dx = sg.dir === "right" ? nudge : sg.dir === "left" ? -nudge : 0;
  const dy = sg.dir === "down" ? nudge : sg.dir === "up" ? -nudge : 0;
  c.translate(x + dx, cy - 2 + dy);
  if (sg.dir === "down") c.rotate(Math.PI);
  else if (sg.dir === "left") c.rotate(-Math.PI / 2);
  else if (sg.dir === "right") c.rotate(Math.PI / 2);

  // Outer chevron glow + white core (pointing up before rotation)
  c.strokeStyle = theme.accent;
  c.lineWidth = 4;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(-7, 4);
  c.lineTo(0, -5);
  c.lineTo(7, 4);
  c.stroke();

  c.strokeStyle = WHITE;
  c.lineWidth = 1.8;
  c.stroke();
  c.restore();

  // Optional subtle micro-label
  if (sg.label) {
    c.fillStyle = hexToRgba(WHITE, 0.9);
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.lineJoin = "round";
    c.font = "800 10px monospace";
    c.textAlign = "center";
    c.strokeText(sg.label, x, cy - 26);
    c.fillText(sg.label, x, cy - 26);
  }

  c.restore();
}

function drawCheckpoint(c: Pen, cp: Checkpoint, t: number, reduce: boolean) {
  const { x, y, activated } = cp;
  const lampY = y - 54;

  c.save();

  // Soft Soul-cyan halo when activated
  if (activated) {
    const pulse = reduce ? 1 : 0.9 + Math.sin(t * 5.2) * 0.1;
    const halo = c.createRadialGradient(x, lampY, 4, x, lampY, 68 * pulse);
    halo.addColorStop(0, "rgba(105, 255, 230, 0.56)");
    halo.addColorStop(0.45, "rgba(105, 255, 230, 0.2)");
    halo.addColorStop(1, "rgba(105, 255, 230, 0)");
    c.fillStyle = halo;
    c.beginPath();
    c.arc(x, lampY, 68 * pulse, 0, Math.PI * 2);
    c.fill();
  }

  // Carved stone plinth & tall wrought-iron lantern post
  box(c, x - 14, y - 9, 28, 9, INK);
  box(c, x - 11, y - 7, 22, 6, "#3a4566");
  box(c, x - 4, y - 42, 8, 34, INK);
  box(c, x - 2, y - 41, 4, 32, activated ? "#5d749c" : "#323b59");
  // Subtle soul rune on post
  box(c, x - 1.5, y - 30, 3, 12, activated ? "#69ffe6" : "#222940");

  // Ornate gothic lantern housing
  box(c, x - 12, lampY - 12, 24, 24, INK);
  box(c, x - 9, lampY - 9, 18, 18, activated ? "#69ffe6" : "#1d253d");
  if (activated) {
    circle(c, x, lampY, 6.5, WHITE);
  } else {
    circle(c, x, lampY, 2.5, "#4a5c82");
  }

  // Lantern iron crossbars & spire hood
  box(c, x - 1, lampY - 10, 2, 20, INK);
  box(c, x - 14, lampY - 14, 28, 4, "#4b577c");
  box(c, x - 12, lampY + 10, 24, 4, "#4b577c");
  c.beginPath();
  c.moveTo(x - 13, lampY - 14);
  c.lineTo(x, lampY - 26);
  c.lineTo(x + 13, lampY - 14);
  c.closePath();
  c.fillStyle = activated ? "#465a82" : "#262e47";
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 1.6;
  c.stroke();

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

  // Iron suspension chain anchored to local ceiling (never hardcoded -40!)
  c.save();
  c.strokeStyle = "#323c5c";
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(ln.x, anchorY);
  c.lineTo(lx, ly - 15);
  c.stroke();
  if (anchorY > 0) {
    box(c, ln.x - 5, anchorY - 2, 10, 5, "#475378");
  }

  // Warm/cyan radial lantern halo (cached sprite!)
  const glowR = hit ? 56 : 36;
  const lnSprite = getGlowSprite(hit ? "lanternHit" : "lanternIdle");
  if (lnSprite) {
    c.drawImage(lnSprite, lx - glowR, ly - glowR, glowR * 2, glowR * 2);
  } else {
    const grad = c.createRadialGradient(lx, ly, 3, lx, ly, glowR);
    grad.addColorStop(0, hit ? "rgba(130, 255, 240, 0.72)" : "rgba(255, 206, 96, 0.42)");
    grad.addColorStop(0.5, hit ? "rgba(96, 246, 255, 0.25)" : "rgba(255, 168, 64, 0.14)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = grad;
    c.beginPath();
    c.arc(lx, ly, glowR, 0, Math.PI * 2);
    c.fill();
  }

  // Gothic lantern frame
  box(c, lx - 10, ly - 14, 20, 26, INK);
  box(c, lx - 7, ly - 10, 14, 18, hit ? "#8afff0" : "#ffb84d");
  circle(c, lx, ly - 1, hit ? 6 : 4.5, WHITE);
  box(c, lx - 1, ly - 11, 2, 20, INK);
  box(c, lx - 12, ly - 15, 24, 4, "#4b577c");
  box(c, lx - 10, ly + 10, 20, 4, "#4b577c");
  c.beginPath();
  c.moveTo(lx - 11, ly - 15);
  c.lineTo(lx, ly - 23);
  c.lineTo(lx + 11, ly - 15);
  c.closePath();
  c.fillStyle = "#2b334f";
  c.fill();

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

function drawTotem(c: Pen, tm: Totem, t: number, reduce: boolean) {
  const { x, y, charges, hit } = tm;
  c.save();
  const active = charges > 0;
  const flash = hit > 0;

  if (active || flash) {
    const r = flash ? 54 : 38;
    const grad = c.createRadialGradient(x, y - 34, 4, x, y - 34, r);
    grad.addColorStop(0, flash ? "rgba(180, 255, 250, 0.6)" : "rgba(96, 255, 232, 0.28)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = grad;
    c.beginPath();
    c.arc(x, y - 34, r, 0, Math.PI * 2);
    c.fill();
  }

  box(c, x - 18, y - 8, 36, 8, INK);
  box(c, x - 15, y - 6, 30, 5, "#4d5575");
  box(c, x - 11, y - 34, 22, 26, INK);
  box(c, x - 8, y - 31, 16, 21, flash ? WHITE : "#232a45");
  box(c, x - 17, y - 40, 34, 9, INK);
  box(c, x - 14, y - 38, 28, 5, GOLD);
  box(c, x - 2, y - 27, 4, 13, active ? "#69ffe6" : "#3a405c");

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
  if (pl.warn > 0) {
    const pulse = reduce ? 0.7 : 0.45 + 0.55 * Math.abs(Math.sin(t * 24));
    const urgency = 1 - limit(pl.warn / 0.62, 0, 1);
    c.fillStyle = hexToRgba(col, 0.12 + urgency * 0.22);
    c.fillRect(pl.x - pl.w * 0.5, pl.y - 260, pl.w, 260);
    c.fillStyle = hexToRgba(col, 0.58 * pulse);
    c.fillRect(pl.x - pl.w * 0.55, pl.y - 6, pl.w * 1.1, 8);
    c.strokeStyle = WHITE;
    c.lineWidth = 2;
    c.strokeRect(pl.x - pl.w * 0.5, pl.y - 10, pl.w, 12);
    label(c, pl.x, pl.y - 22, "▲", col, 16);
  } else if (pl.active > 0) {
    const fade = Math.min(1, pl.active / 0.2);
    const h = 255;
    c.globalAlpha = fade;
    const grad = c.createLinearGradient(pl.x - pl.w * 0.6, pl.y, pl.x + pl.w * 0.6, pl.y);
    grad.addColorStop(0, hexToRgba(col, 0.78));
    grad.addColorStop(0.28, hexToRgba(col, 0.96));
    grad.addColorStop(0.5, "rgba(255, 251, 234, 0.96)");
    grad.addColorStop(0.72, hexToRgba(col, 0.96));
    grad.addColorStop(1, hexToRgba(col, 0.78));
    c.fillStyle = grad;
    c.fillRect(pl.x - pl.w * 0.48, pl.y - h, pl.w * 0.96, h);

    // Rising energy / magma / venom bubbles
    for (let i = 0; i < 8; i++) {
      const by = pl.y - posMod(t * 360 + i * 38, h);
      const bx = pl.x + Math.sin(t * 9 + i * 2.1) * (pl.w * 0.34);
      circle(c, bx, by, 5 + (i % 3) * 2, i % 2 ? WHITE : col);
    }
    circle(c, pl.x, pl.y - 4, pl.w * 0.55, col);
    circle(c, pl.x, pl.y - 4, pl.w * 0.32, WHITE);
  }
  c.restore();
}

// ============================================================================
// CHARACTERS, ENEMIES & 7 DISTINCT IMPEL DOWN BOSSES (ZERO ctx.filter!)
// ============================================================================
function drawPlayer(
  c: Pen,
  g: Escape,
  t: number,
  reduce: boolean,
  camState: CamState,
  ghostAlpha = 1,
  overrideX?: number,
  overrideY?: number,
  overrideDir?: number,
  voidTint = false,
) {
  const p = g.player;
  const x = overrideX ?? p.x;
  const y = overrideY ?? p.y;
  const dir = overrideDir ?? (g.wallSlide !== 0 ? -g.wallSlide : g.swing > g.swingDuration * 0.45 ? g.strike : g.face);
  const step = !g.ground ? 1.3 : Math.abs(g.vx) > 20 ? t * 19 : 0;
  const isGhost = ghostAlpha < 1;

  let sx = 1.06;
  let sy = 1.06;
  if (!reduce && !isGhost) {
    if (camState.landSquash > 0.04) {
      sx *= 1 + 0.16 * camState.landSquash;
      sy *= 1 - 0.14 * camState.landSquash;
    } else if (!g.ground && g.wallSlide === 0 && g.dash <= 0) {
      const stretch = limit(Math.abs(g.vy) / 1400, 0, 0.12);
      sx *= 1 - stretch * 0.6;
      sy *= 1 + stretch;
    }
  }

  c.save();
  c.globalAlpha =
    ghostAlpha *
    (!isGhost && g.invincible > 0 && !g.shadeActive && !reduce && Math.floor(t * 24) % 2 === 0 ? 0.55 : 1);
  c.translate(Math.round(x), Math.round(y));
  c.scale(dir * sx, sy);

  const inkCol = voidTint ? "#050714" : INK;
  const redCol = voidTint ? "#213258" : "#ff364d";
  const tunicCol = voidTint ? "#121b38" : "#165780";
  const skinCol = voidTint ? "#456396" : "#ffbe88";
  const strawCol = voidTint ? "#64f0ff" : "#f5cf58";
  const strawShade = voidTint ? "#2b89a8" : "#c79628";

  // Flowing cloak / scarf
  const cloakWave = reduce ? 0 : Math.sin(t * 14 + step) * 4;
  const speedDrag = limit(Math.abs(g.vx) / 260, 0, 1.3);
  c.fillStyle = voidTint ? "#0b142c" : "#b81d38";
  c.beginPath();
  c.moveTo(-8, -32);
  c.quadraticCurveTo(-24 - speedDrag * 14, -28 + cloakWave * 0.6, -34 - speedDrag * 16, -15 + cloakWave);
  c.lineTo(-28 - speedDrag * 12, -10 + cloakWave);
  c.quadraticCurveTo(-18, -18, -6, -18);
  c.closePath();
  c.fill();
  c.strokeStyle = voidTint ? "#60f6ff" : inkCol;
  c.lineWidth = 1.6;
  c.stroke();

  // Legs
  const foot = g.wallSlide !== 0 ? 3 : Math.round(Math.sin(step) * 6);
  for (const side of [-1, 1]) {
    const leg = side * (6 + foot * 0.8);
    box(c, leg - 4, -15, 9, 14, inkCol);
    box(c, leg - 2, -14, 5, 8, voidTint ? "#223b66" : "#3a4c82");
    box(c, leg - 3, -5, 11, 5, inkCol);
    box(c, leg - 1, -4, 7, 3, voidTint ? "#60f6ff" : "#9c553a");
  }

  // Torso
  box(c, -12, -32, 24, 20, inkCol);
  box(c, -9, -30, 18, 12, tunicCol);
  box(c, -10, -19, 20, 5, redCol);
  box(c, 0, -19, 6, 5, voidTint ? "#60f6ff" : GOLD);

  // Back arm
  if (g.wallSlide !== 0) {
    box(c, -17, -36, 9, 14, inkCol);
    box(c, -15, -34, 5, 9, skinCol);
  } else {
    box(c, -16, -30, 8, 14, inkCol);
    box(c, -14, -28, 5, 7, redCol);
    box(c, -14, -21, 5, 4, skinCol);
  }

  // Head
  box(c, -11, -50, 23, 20, inkCol);
  box(c, -8, -46, 18, 14, skinCol);
  box(c, 3, -42, 7, 5, WHITE);
  box(c, 6, -42, 3, 4, inkCol);

  // Iconic Straw Hat silhouette with crimson ribbon
  box(c, -19, -51, 38, 6, inkCol);
  box(c, -17, -50, 34, 4, strawCol);
  box(c, -11, -59, 22, 10, inkCol);
  box(c, -9, -57, 18, 7, strawCol);
  box(c, -9, -53, 18, 2, strawShade);
  box(c, -10, -52, 20, 3, redCol);

  // Scarf collar & trailing tail
  box(c, -12, -32, 25, 5, redCol);
  box(c, -26, -33 + cloakWave * 0.4, 15, 4, voidTint ? "#60f6ff" : "#ff4b66");

  // Front arm
  const armReach = !isGhost && g.glow > 0 && g.fruit === "Rubber" ? 18 : 0;
  box(c, 8, -28, armReach + 11, 9, inkCol);
  box(c, 9, -27, armReach + 8, 5, skinCol);
  box(c, armReach + 13, -30, 10, 12, inkCol);
  box(c, armReach + 15, -28, 6, 8, redCol);

  c.restore();

  // Wall-slide friction sparks
  if (!isGhost && g.wallSlide !== 0 && !reduce) {
    const wx = x + g.wallSlide * 11;
    for (let i = 0; i < 3; i++) {
      const sy = y - 16 - posMod(t * 140 + i * 19, 28);
      const sxOff = -g.wallSlide * (2 + posMod(t * 50 + i * 7, 8));
      circle(c, wx + sxOff, sy, 2, i === 0 ? WHITE : "#ffdc66");
    }
  }
}

function drawBossSilhouette(
  c: Pen,
  e: Enemy,
  g: Escape,
  cfg: BossConfig,
  t: number,
  reduce: boolean,
  hurt: boolean,
) {
  const id = e.bossId ?? cfg.id;
  const phase = g.phase;
  const step = e.windup > 0 || e.stagger > 0 ? 0 : t * (e.lunge > 0 ? 22 : 9);
  const foot = Math.round(Math.sin(step) * 5);
  const windLift = e.windup > 0 ? -0.35 : 0;
  const inkC = hurt ? WHITE : INK;

  // -------------------------------------------------------------------------
  // 1. BLUGORI ALPHA — Aquatic blue-slate horned brute & crescent cleaver
  // -------------------------------------------------------------------------
  if (id === "blugori") {
    const body = hurt ? WHITE : "#2f5f86";
    const light = hurt ? WHITE : "#4b85b3";
    const fin = hurt ? WHITE : "#60f6ff";
    const sash = hurt ? WHITE : "#d8c7a3";

    // Dorsal aquatic back fins
    c.fillStyle = fin;
    c.beginPath();
    c.moveTo(-14, -44);
    c.lineTo(-27, -40);
    c.lineTo(-16, -32);
    c.lineTo(-25, -24);
    c.lineTo(-14, -18);
    c.closePath();
    c.fill();

    // Thick legs
    for (const side of [-1, 1]) {
      const leg = side * (7 + foot * 0.7);
      box(c, leg - 5, -16, 11, 16, inkC);
      box(c, leg - 3, -14, 7, 10, body);
    }

    // Broad hunch-shouldered brute torso
    box(c, -18, -40, 36, 26, inkC);
    box(c, -15, -38, 30, 18, body);
    box(c, -13, -36, 26, 7, light);
    // Bandaged waist sash
    box(c, -16, -20, 32, 6, sash);
    box(c, -2, -20, 8, 6, hurt ? WHITE : GOLD);

    // Aquatic skull-like head & curved bull horns
    box(c, -12, -56, 24, 19, inkC);
    box(c, -9, -53, 19, 13, light);
    // Glowing cyan predator eyes
    box(c, -8, -49, 20, 6, inkC);
    box(c, 3, -47, 7, 3, hurt ? WHITE : "#60f6ff");
    // Wide curved bull horns
    c.fillStyle = hurt ? WHITE : "#f2e5b8";
    c.strokeStyle = inkC;
    c.lineWidth = 1.6;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 10, -53);
      c.quadraticCurveTo(s * 24, -56, s * 22, -70);
      c.quadraticCurveTo(s * 15, -60, s * 12, -49);
      c.closePath();
      c.fill();
      c.stroke();
    }

    // Massive forearm + Oversized Crescent Executioner Cleaver
    box(c, 10, -34, 12, 10, inkC);
    box(c, 12, -32, 8, 6, body);

    c.save();
    c.translate(18, -30);
    c.rotate(windLift);
    // Long haft
    box(c, -2, -36, 4.5, 50, hurt ? WHITE : "#8e733b");
    // Oversized crescent executioner cleaver blade
    c.fillStyle = hurt ? WHITE : "#a8badc";
    c.strokeStyle = inkC;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(2, -36);
    c.quadraticCurveTo(28, -32, 26, -6);
    c.quadraticCurveTo(16, -12, 2, -12);
    c.closePath();
    c.fill();
    c.stroke();
    // Honed edge gleam
    c.strokeStyle = WHITE;
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(14, -33);
    c.quadraticCurveTo(25, -24, 24, -8);
    c.stroke();
    c.restore();
    return;
  }

  // -------------------------------------------------------------------------
  // 2. GARMR — Lean frost-wolf commander, billowing cape & icicle halberd
  // -------------------------------------------------------------------------
  if (id === "garmr") {
    const armor = hurt ? WHITE : "#24476e";
    const frost = hurt ? WHITE : "#9be8ff";
    const fur = hurt ? WHITE : "#d8f2ff";
    const wave = reduce ? 0 : Math.sin(t * 10) * 4;

    // Billowing arctic cape
    c.fillStyle = hurt ? WHITE : "#17304f";
    c.beginPath();
    c.moveTo(-10, -40);
    c.quadraticCurveTo(-28, -28 + wave, -36, -8 + wave);
    c.lineTo(-16, -10 - wave * 0.4);
    c.lineTo(-4, -36);
    c.closePath();
    c.fill();
    c.strokeStyle = frost;
    c.lineWidth = 1.8;
    c.stroke();

    // Lean agile wolf-commander legs
    for (const side of [-1, 1]) {
      const leg = side * (6 + foot * 0.9);
      box(c, leg - 3.5, -17, 7, 17, inkC);
      box(c, leg - 2, -15, 4, 10, armor);
    }

    // Lean armored torso + frost fur mantle
    box(c, -11, -37, 22, 22, inkC);
    box(c, -8, -35, 16, 15, armor);
    box(c, -14, -40, 28, 8, fur);
    box(c, -9, -20, 18, 4, frost);

    // Lupine wolf head + snout + pointed wolf ears
    box(c, -10, -54, 20, 16, inkC);
    box(c, -7, -51, 15, 11, hurt ? WHITE : "#466e96");
    // Wolf snout projecting forward
    box(c, 5, -48, 12, 8, inkC);
    box(c, 6, -47, 9, 5, hurt ? WHITE : "#6c95bd");
    // Pointed lupine ears
    c.fillStyle = hurt ? WHITE : "#2c547d";
    c.strokeStyle = inkC;
    c.lineWidth = 1.6;
    for (const ex of [-7, 2]) {
      c.beginPath();
      c.moveTo(ex, -53);
      c.lineTo(ex - 2, -67);
      c.lineTo(ex + 6, -53);
      c.closePath();
      c.fill();
      c.stroke();
    }
    // Glowing frost eye
    box(c, 2, -49, 6, 3, hurt ? WHITE : "#9be8ff");
    box(c, 5, -49, 2, 2, WHITE);

    // Arm & Crystalline Icicle Halberd
    box(c, 7, -31, 11, 7, inkC);
    box(c, 9, -30, 7, 4, fur);
    c.save();
    c.translate(16, -28);
    c.rotate(windLift);
    box(c, -1.5, -40, 3.5, 58, hurt ? WHITE : "#597ca6");
    // Jagged icicle halberd blade
    c.fillStyle = frost;
    c.strokeStyle = inkC;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(0, -48);
    c.lineTo(14, -34);
    c.lineTo(6, -28);
    c.lineTo(17, -20);
    c.lineTo(2, -14);
    c.lineTo(-4, -34);
    c.closePath();
    c.fill();
    c.stroke();
    // Bright crystal core
    c.fillStyle = WHITE;
    c.beginPath();
    c.moveTo(0, -44);
    c.lineTo(7, -33);
    c.lineTo(1, -22);
    c.closePath();
    c.fill();
    c.restore();
    return;
  }

  // -------------------------------------------------------------------------
  // 3. MINORHINOCEROS — Spiked magma-armored juggernaut / Spinning wheel blur!
  // -------------------------------------------------------------------------
  if (id === "rhino") {
    if (e.rolling) {
      // Spinning spiked iron wheel blur trailing magma embers!
      const spin = reduce ? 0 : t * 24;
      c.save();
      c.translate(0, -25);

      // Trailing molten fire embers behind roll direction (remember local x is already flipped by e.dir)
      if (!reduce) {
        for (let i = 0; i < 6; i++) {
          const ex = -18 - i * 8;
          const ey = Math.sin(t * 20 + i * 1.7) * 14;
          circle(c, ex, ey, 5.5 - i * 0.6, i % 2 ? "#ff6830" : "#ffd85a");
        }
      }

      // Outer motion-blur heat halo
      circle(c, 0, 0, 29, "rgba(255, 112, 48, 0.35)");
      c.rotate(spin);

      // 10 jagged steel wheel spikes
      const spikes = 10;
      c.beginPath();
      for (let i = 0; i < spikes; i++) {
        const a0 = (i / spikes) * Math.PI * 2;
        const aTip = ((i + 0.4) / spikes) * Math.PI * 2;
        const a1 = ((i + 0.8) / spikes) * Math.PI * 2;
        if (i === 0) c.moveTo(Math.cos(a0) * 21, Math.sin(a0) * 21);
        else c.lineTo(Math.cos(a0) * 21, Math.sin(a0) * 21);
        c.lineTo(Math.cos(aTip) * 31, Math.sin(aTip) * 31);
        c.lineTo(Math.cos(a1) * 21, Math.sin(a1) * 21);
      }
      c.closePath();
      c.fillStyle = hurt ? WHITE : "#98a6c4";
      c.fill();
      c.strokeStyle = inkC;
      c.lineWidth = 2;
      c.stroke();

      // Armored volcanic shell core + glowing magma cracks
      circle(c, 0, 0, 21, hurt ? WHITE : "#4e211b");
      c.strokeStyle = hurt ? WHITE : "#ff8c4e";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, 14, 0, Math.PI * 1.5);
      c.stroke();
      c.strokeStyle = "#ffd85a";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 9, 0.8, Math.PI * 1.9);
      c.stroke();
      circle(c, 0, 0, 5, WHITE);
      c.restore();
      return;
    }

    const plate = hurt ? WHITE : "#4f221c";
    const armor = hurt ? WHITE : "#7a3022";
    const magma = hurt ? WHITE : "#ff8c4e";
    const steel = hurt ? WHITE : "#8b98b8";

    // Heavy armored legs
    for (const side of [-1, 1]) {
      const leg = side * (8 + foot * 0.65);
      box(c, leg - 6, -16, 12, 16, inkC);
      box(c, leg - 4, -14, 8, 10, plate);
    }

    // Hulking spiked rhino chestplate with glowing magma fissures
    box(c, -20, -44, 40, 30, inkC);
    box(c, -17, -41, 34, 24, armor);
    // Glowing magma fissure cracks across chest
    c.strokeStyle = magma;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(-12, -36);
    c.lineTo(-2, -29);
    c.lineTo(8, -34);
    c.moveTo(-4, -29);
    c.lineTo(4, -20);
    c.moveTo(-14, -22);
    c.lineTo(-6, -24);
    c.stroke();
    // Steel shoulder spikes
    c.fillStyle = steel;
    c.strokeStyle = inkC;
    c.lineWidth = 1.6;
    for (const sx of [-16, -8]) {
      c.beginPath();
      c.moveTo(sx - 4, -42);
      c.lineTo(sx - 6, -56);
      c.lineTo(sx + 4, -42);
      c.closePath();
      c.fill();
      c.stroke();
    }

    // Armored rhino head + prominent curved nasal horn
    box(c, -9, -56, 24, 18, inkC);
    box(c, -6, -53, 18, 12, plate);
    box(c, 4, -49, 7, 3.5, hurt ? WHITE : "#ffd85a");
    // Giant curved rhino horn!
    c.fillStyle = hurt ? WHITE : "#d4deef";
    c.beginPath();
    c.moveTo(12, -46);
    c.quadraticCurveTo(28, -48, 25, -67);
    c.quadraticCurveTo(17, -55, 11, -54);
    c.closePath();
    c.fill();
    c.stroke();
    // Secondary brow horn
    c.beginPath();
    c.moveTo(6, -55);
    c.lineTo(12, -65);
    c.lineTo(12, -54);
    c.closePath();
    c.fill();
    c.stroke();

    // Heavy iron gauntlets / club arm
    box(c, 11, -34, 14, 13, inkC);
    box(c, 13, -32, 10, 9, steel);
    box(c, 16, -30, 5, 5, magma);
    return;
  }

  // -------------------------------------------------------------------------
  // 4. MANTICORE MATRIARCH — Hovering winged bronze lion-phantom & stinger tail
  // -------------------------------------------------------------------------
  if (id === "manticore") {
    const bronze = hurt ? WHITE : "#8a5a26";
    const goldFur = hurt ? WHITE : "#c78e42";
    const mask = hurt ? WHITE : "#f2e6cf";
    const glow = hurt ? WHITE : "#ffd166";
    const flap = reduce ? 0 : Math.sin(t * 14) * 14;
    const tailSway = reduce ? 0 : Math.sin(t * 6) * 5;

    // Articulated curving scorpion stinger tail arching overhead
    c.save();
    c.strokeStyle = inkC;
    c.lineWidth = 7;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-12, -20);
    c.bezierCurveTo(-34, -22, -36, -64 + tailSway, -6, -66 + tailSway);
    c.stroke();
    c.strokeStyle = bronze;
    c.lineWidth = 4;
    c.stroke();
    // Segmented chitin bands + glowing venomous stinger tip
    circle(c, -28, -36 + tailSway * 0.4, 4, goldFur);
    circle(c, -26, -54 + tailSway * 0.8, 4, goldFur);
    c.fillStyle = glow;
    c.beginPath();
    c.moveTo(-6, -69 + tailSway);
    c.lineTo(10, -64 + tailSway);
    c.lineTo(-4, -60 + tailSway);
    c.closePath();
    c.fill();
    circle(c, 8, -64 + tailSway, 4, WHITE);
    c.restore();

    // Flapping feathered wings (back & front wing)
    for (const [wingCol, ox, oy] of [
      [hurt ? WHITE : "#593514", -8, -36],
      [goldFur, -4, -34],
    ] as const) {
      c.fillStyle = wingCol;
      c.strokeStyle = inkC;
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(ox, oy);
      c.quadraticCurveTo(ox - 26, oy - 24 + flap, ox - 42, oy - 8 + flap);
      c.lineTo(ox - 32, oy + 4 + flap * 0.6);
      c.lineTo(ox - 24, oy + 8 + flap * 0.4);
      c.lineTo(ox - 6, oy + 8);
      c.closePath();
      c.fill();
      c.stroke();
    }

    // Hovering bronze lion body & clawed forepaws
    box(c, -15, -36, 30, 22, inkC);
    box(c, -12, -34, 24, 17, bronze);
    // Claws poised below
    for (const lx of [-8, 6]) {
      box(c, lx - 3, -15, 7, 13, inkC);
      box(c, lx - 2, -14, 5, 9, goldFur);
      box(c, lx - 2, -4, 6, 3, glow);
    }

    // Flowing golden mane ruff
    circle(c, 4, -42, 16, inkC);
    circle(c, 4, -42, 13.5, goldFur);
    // Eerie pale phantom human-lion mask
    box(c, -3, -52, 17, 19, inkC);
    box(c, -1, -50, 13, 15, mask);
    // Hollow dark mask eye sockets + glowing amber pupils
    box(c, 2, -46, 4, 4, inkC);
    box(c, 8, -46, 4, 4, inkC);
    box(c, 3, -45, 2, 2, glow);
    box(c, 9, -45, 2, 2, glow);
    box(c, 3, -39, 7, 2, inkC);
    return;
  }

  // -------------------------------------------------------------------------
  // 5. MINOTAURUS — Towering cow-headed Awakened Zoan brute & spiked kanabo
  // -------------------------------------------------------------------------
  if (id === "minotaurus") {
    const hide = hurt ? WHITE : "#6b5d47";
    const muscle = hurt ? WHITE : "#87765c";
    const stripeA = hurt ? WHITE : "#1b2421";
    const stripeB = hurt ? WHITE : "#c7d4be";
    const accent = hurt ? WHITE : "#9bf060";

    // Massive hooved legs
    for (const side of [-1, 1]) {
      const leg = side * (8 + foot * 0.7);
      box(c, leg - 5, -17, 11, 17, inkC);
      box(c, leg - 3, -15, 7, 10, hide);
      box(c, leg - 5, -5, 11, 5, inkC);
    }

    // Towering barrel-chested torso in tattered striped prison tunic
    box(c, -18, -44, 36, 29, inkC);
    box(c, -15, -42, 30, 24, stripeA);
    for (let sy = -39; sy <= -22; sy += 6) {
      box(c, -15, sy, 30, 2.5, stripeB);
    }
    // Tattered waist rope & emerald Awakened emblem
    box(c, -17, -21, 34, 5, hurt ? WHITE : "#3f5a30");
    box(c, -3, -21, 7, 5, accent);

    // Cow-headed Awakened Zoan head + brass nose-ring + bull horns
    box(c, -12, -60, 24, 20, inkC);
    box(c, -9, -57, 18, 14, muscle);
    // Broad pale cow snout
    box(c, 1, -50, 15, 10, inkC);
    box(c, 3, -48, 11, 6, hurt ? WHITE : "#cbb79e");
    // Gleaming brass nose-ring!
    c.strokeStyle = hurt ? WHITE : GOLD;
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(12, -42, 4.5, 0, Math.PI * 2);
    c.stroke();
    // Wild crazed glowing eyes
    box(c, 2, -55, 6, 4, WHITE);
    box(c, 4, -54, 3, 2.5, accent);
    // Curved ivory bull horns
    c.fillStyle = hurt ? WHITE : "#f2e8cc";
    c.strokeStyle = inkC;
    c.lineWidth = 1.6;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 9, -57);
      c.quadraticCurveTo(s * 21, -60, s * 18, -73);
      c.quadraticCurveTo(s * 12, -64, s * 11, -54);
      c.closePath();
      c.fill();
      c.stroke();
    }

    // Bulging arm + wrist iron shackle + Colossal Spiked Iron Kanabo Club!
    box(c, 10, -37, 13, 12, inkC);
    box(c, 12, -35, 9, 8, muscle);
    box(c, 17, -36, 4, 10, "#677396");

    c.save();
    c.translate(20, -32);
    c.rotate(windLift - 0.15);
    // Massive tapering iron kanabo club
    c.fillStyle = hurt ? WHITE : "#3a4258";
    c.strokeStyle = inkC;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-2, 12);
    c.lineTo(3, 12);
    c.lineTo(9, -42);
    c.lineTo(-7, -42);
    c.closePath();
    c.fill();
    c.stroke();
    // Iron club spikes
    c.fillStyle = hurt ? WHITE : "#c6d4f0";
    for (const sy of [-38, -28, -18, -8]) {
      box(c, -10, sy, 4, 4, hurt ? WHITE : "#d8e4ff");
      box(c, 7, sy, 4, 4, hurt ? WHITE : "#d8e4ff");
    }
    if (phase >= 2 && !hurt) {
      box(c, -1, -38, 3, 36, accent);
    }
    c.restore();
    return;
  }

  // -------------------------------------------------------------------------
  // 6. VICE WARDEN HANNYABAL — Horned pharaoh, bat wings & blazing Kessui
  // -------------------------------------------------------------------------
  if (id === "hannyabal") {
    const crimson = hurt ? WHITE : "#8c1d3d";
    const flame = hurt ? WHITE : "#ff4e72";
    const skin = hurt ? WHITE : "#d6c0b2";
    const flap = reduce ? 0 : Math.sin(t * 9) * 4;

    // Spread crimson-obsidian bat wings behind shoulders
    c.fillStyle = hurt ? WHITE : "#240917";
    c.strokeStyle = inkC;
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(-10, -38);
    c.lineTo(-38, -56 + flap);
    c.lineTo(-30, -34 + flap * 0.5);
    c.lineTo(-35, -22);
    c.lineTo(-10, -24);
    c.closePath();
    c.fill();
    c.stroke();
    // Wing membrane accent
    c.strokeStyle = crimson;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-12, -36);
    c.lineTo(-34, -52 + flap);
    c.moveTo(-12, -32);
    c.lineTo(-30, -26);
    c.stroke();

    // Legs & crimson waist skirt
    for (const side of [-1, 1]) {
      const leg = side * (6 + foot * 0.85);
      box(c, leg - 4, -16, 8, 16, inkC);
      box(c, leg - 2, -14, 4, 10, "#29182c");
    }

    // Torso with ornate Egyptian gold collar & crimson sash
    box(c, -13, -38, 26, 23, inkC);
    box(c, -10, -36, 20, 16, skin);
    // Gold pharaoh collar
    box(c, -13, -38, 26, 6, hurt ? WHITE : GOLD);
    box(c, -10, -35, 20, 2, crimson);
    // Crimson waist sash
    box(c, -14, -20, 28, 7, crimson);
    box(c, -2, -20, 6, 7, hurt ? WHITE : GOLD);

    // Demonic-pharaoh head + striped nemes headdress + curving demon horns
    box(c, -13, -55, 26, 21, inkC);
    // Pharaoh headdress side flaps (dark purple & gold stripes)
    box(c, -15, -52, 6, 17, "#2a1632");
    box(c, -15, -48, 6, 2.5, hurt ? WHITE : GOLD);
    box(c, -15, -41, 6, 2.5, hurt ? WHITE : GOLD);
    // Pale skull-like demonic face
    box(c, -8, -51, 18, 14, skin);
    box(c, 2, -47, 7, 3.5, flame);
    box(c, 5, -47, 2.5, 2.5, WHITE);
    // Curved demon horns
    c.fillStyle = hurt ? WHITE : "#1a0a16";
    c.strokeStyle = flame;
    c.lineWidth = 1.4;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 8, -54);
      c.quadraticCurveTo(s * 18, -62, s * 14, -71);
      c.quadraticCurveTo(s * 10, -61, s * 10, -52);
      c.closePath();
      c.fill();
      c.stroke();
    }

    // Arm & Spinning Double-Bladed Blazing "Kessui" Naginata!
    box(c, 8, -31, 11, 7, inkC);
    box(c, 10, -30, 7, 4, skin);

    c.save();
    c.translate(18, -28);
    const spin =
      (e.lunge > 0 || (e.sweepActive ?? 0) > 0 || phase >= 2) && !reduce
        ? t * (e.lunge > 0 ? 18 : 6)
        : windLift - 0.35;
    c.rotate(spin);

    // Long brass shaft
    box(c, -2, -38, 4, 76, hurt ? WHITE : GOLD);
    // Top & bottom blazing crescent blades
    for (const s of [-1, 1]) {
      c.fillStyle = hurt ? WHITE : "#ffd85a";
      c.beginPath();
      c.moveTo(0, s * 22);
      c.quadraticCurveTo(s * 16, s * 32, s * 4, s * 46);
      c.lineTo(0, s * 36);
      c.closePath();
      c.fill();

      c.strokeStyle = flame;
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(0, s * 20);
      c.quadraticCurveTo(s * 20, s * 33, s * 5, s * 48);
      c.stroke();
    }
    if (phase >= 2 && !reduce) {
      c.strokeStyle = hexToRgba(flame, 0.45);
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, 40, 0, Math.PI * 1.4);
      c.stroke();
    }
    c.restore();
    return;
  }

  // -------------------------------------------------------------------------
  // 7. CHIEF WARDEN MAGELLAN — Dark-violet & gold + Twin Hydra Heads / P3 Venom Demon!
  // -------------------------------------------------------------------------
  const isDemon = phase >= 3;
  const coatCol = hurt ? WHITE : isDemon ? "#5e0c24" : "#2e104d";
  const accentCol = hurt ? WHITE : isDemon ? "#ff3b6b" : "#b750fd";
  const dripCol = hurt ? WHITE : isDemon ? "#ff90a8" : "#8eff7a";
  const wave = reduce ? 0 : Math.sin(t * 7) * 3;

  // Phase 3: Looming translucent crimson Venom Demon skull-aura behind shoulders!
  if (isDemon && !hurt) {
    c.save();
    const demonPulse = reduce ? 0.32 : 0.28 + Math.sin(t * 8) * 0.08;
    c.fillStyle = `rgba(220, 20, 60, ${demonPulse})`;
    c.beginPath();
    c.arc(0, -56, 36, 0, Math.PI * 2);
    c.fill();
    // Demon skull silhouette crest
    c.fillStyle = "rgba(255, 59, 107, 0.36)";
    c.beginPath();
    c.moveTo(-24, -46);
    c.quadraticCurveTo(-28, -86, 0, -90);
    c.quadraticCurveTo(28, -86, 24, -46);
    c.lineTo(14, -36);
    c.lineTo(-14, -36);
    c.closePath();
    c.fill();
    // Hollow glowing skull eyes of the Venom Demon
    box(c, -12, -72, 7, 5, "#ffe6ea");
    box(c, 5, -72, 7, 5, "#ffe6ea");
    c.restore();
  }

  // Twin rising Hydra dragon heads behind BOTH shoulders!
  c.save();
  for (const side of [-1, 1]) {
    const neckSway = reduce ? 0 : Math.sin(t * 5.2 + side * 1.4) * 4;
    const hx = side * 26 + neckSway;
    const hy = -62 + (reduce ? 0 : Math.cos(t * 4.6 + side) * 3);

    // Sinuous Hydra neck
    c.strokeStyle = inkC;
    c.lineWidth = 9;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(side * 10, -34);
    c.quadraticCurveTo(side * 28, -44, hx, hy);
    c.stroke();
    c.strokeStyle = accentCol;
    c.lineWidth = 5.5;
    c.stroke();

    // Fanged Hydra dragon head
    c.fillStyle = accentCol;
    c.strokeStyle = inkC;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(hx - side * 5, hy - 6);
    c.lineTo(hx + side * 12, hy - 3);
    c.lineTo(hx + side * 5, hy + 2);
    c.lineTo(hx + side * 11, hy + 7);
    c.lineTo(hx - side * 5, hy + 6);
    c.closePath();
    c.fill();
    c.stroke();
    // Glowing Hydra eye & fangs
    box(c, hx + side * 2, hy - 4, 3, 2.5, dripCol);
    box(c, hx + side * 7, hy, 2, 3, WHITE);
  }
  c.restore();

  // Sweeping imperial trench coat & bat wings
  c.fillStyle = coatCol;
  c.beginPath();
  c.moveTo(-15, -45);
  c.lineTo(-32, -8 + wave);
  c.lineTo(18, -6 - wave * 0.5);
  c.lineTo(15, -45);
  c.closePath();
  c.fill();
  // Dripping toxic / crimson venom hem
  box(c, -30, -12, 46, 6, accentCol);
  box(c, -26, -8, 38, 3, dripCol);

  // Obsidian demon back wings
  c.fillStyle = hurt ? WHITE : "#1b0b2e";
  c.beginPath();
  c.moveTo(-12, -40);
  c.lineTo(-34, -56);
  c.lineTo(-26, -34);
  c.closePath();
  c.fill();

  // Legs
  for (const side of [-1, 1]) {
    const leg = side * (6 + foot * 0.8);
    box(c, leg - 4, -15, 9, 14, inkC);
    box(c, leg - 2, -14, 5, 8, hurt ? WHITE : "#3a4266");
    box(c, leg - 3, -5, 11, 5, inkC);
  }

  // Imperial Warden Torso with gold epaulettes & buttons
  box(c, -14, -36, 28, 23, inkC);
  box(c, -11, -34, 22, 16, coatCol);
  box(c, -16, -37, 8, 5, hurt ? WHITE : GOLD);
  box(c, 8, -37, 8, 5, hurt ? WHITE : GOLD);
  box(c, -12, -19, 24, 5, accentCol);
  box(c, -1, -19, 6, 5, hurt ? WHITE : GOLD);

  // Head & Horned Chief Warden Cap
  box(c, -12, -54, 24, 21, inkC);
  box(c, -9, -49, 19, 14, hurt ? WHITE : "#96a3c4");
  box(c, -10, -45, 22, 6, inkC);
  box(c, 3, -43, 8, 3, hurt ? WHITE : isDemon ? "#ff3b6b" : "#d580ff");
  box(c, -14, -57, 28, 10, inkC);
  box(c, -11, -54, 22, 5, hurt ? WHITE : isDemon ? "#8f1436" : "#531d7a");
  box(c, -15, -49, 31, 3, hurt ? WHITE : GOLD);
  box(c, -3, -63, 6, 9, hurt ? WHITE : GOLD);

  // Curved Warden horns
  c.fillStyle = hurt ? WHITE : isDemon ? "#ff9cb5" : "#e8d2ff";
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 10, -54);
    c.lineTo(s * 20, -69);
    c.lineTo(s * 14, -51);
    c.closePath();
    c.fill();
  }

  // Weapon / Venom Trident Arm
  box(c, 8, -28, 12, 8, inkC);
  box(c, 9, -27, 9, 4, hurt ? WHITE : "#96a3c4");
  if (e.parryStance <= 0) {
    c.save();
    c.translate(18, -26);
    c.rotate(windLift);
    box(c, -1.5, -32, 3.5, 42, hurt ? WHITE : GOLD);
    box(c, -5, -34, 13, 15, accentCol);
    box(c, -5, -34, 13, 3.5, WHITE);
    c.restore();
  }
}

function drawEnemy(c: Pen, e: Enemy, g: Escape, t: number, reduce: boolean) {
  const hurt = e.hit > 0;
  const isBoss = e.kind === "boss";
  const cfg = isBoss
    ? (e.bossId ? BOSS_BY_ID[e.bossId] : undefined) ?? g.activeBossConfig
    : undefined;
  const k = isBoss && cfg ? cfg.scale : e.large ? 1.46 : 1;
  const floorY = g.activeArena?.floorY ?? e.baseY;

  c.save();

  // Boss Leap Slam / Wall Dive Apex Targeting Lock Beam (bossSubPhase === 1)
  if (
    isBoss &&
    cfg &&
    (g.bossMove === "leapSlam" || g.bossMove === "wallDive") &&
    g.bossSubPhase === 1
  ) {
    const tx = g.bossDiveTargetX;
    const isWallDive = g.bossMove === "wallDive";
    const sx = isWallDive ? e.x : tx;
    const sy = isWallDive ? e.y - 24 * k : e.y;
    const beamCol = cfg.accent;

    c.save();
    if (isWallDive) {
      // Diagonal lock corridor from wall-perched boss to landing reticle
      c.strokeStyle = hexToRgba(beamCol, 0.34);
      c.lineWidth = 24;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(tx, floorY);
      c.stroke();

      c.strokeStyle = "#ff5c8a";
      c.lineWidth = 2.5;
      c.setLineDash([10, 6]);
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(tx, floorY);
      c.stroke();
      c.setLineDash([]);
    } else {
      const beamGrad = c.createLinearGradient(tx, sy, tx, floorY);
      beamGrad.addColorStop(0, "rgba(255, 75, 110, 0.7)");
      beamGrad.addColorStop(1, hexToRgba(beamCol, 0.2));
      c.fillStyle = beamGrad;
      c.fillRect(tx - 18, sy, 36, Math.max(0, floorY - sy));
      c.strokeStyle = "#ff5c8a";
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(tx, sy);
      c.lineTo(tx, floorY);
      c.stroke();
    }

    // Pulsing floor impact reticle
    const pulse = reduce ? 1 : 0.88 + Math.sin(t * 28) * 0.14;
    c.strokeStyle = GOLD;
    c.lineWidth = 2.6;
    c.beginPath();
    c.ellipse(tx, floorY - 2, 30 * pulse, 7.5 * pulse, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = WHITE;
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(tx, floorY - 2, 16 * pulse, 4 * pulse, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  // Animated floor lunge / windup warning lane
  if (e.windup > 0 && e.frozen <= 0) {
    const len = isBoss ? 210 : e.large ? 140 : 100;
    const laneX = e.dir > 0 ? e.x : e.x - len;
    const laneY = isBoss && cfg?.flying ? floorY : e.y;
    c.save();
    c.fillStyle = isBoss && cfg ? hexToRgba(cfg.accent, 0.28) : "rgba(255, 52, 92, 0.34)";
    c.fillRect(laneX, laneY - 7, len, 7);
    c.fillStyle = "#ff9eb0";
    const stepOff = reduce ? 0 : posMod(t * 180, 24);
    for (let cx = 8; cx < len - 10; cx += 24) {
      const px = e.dir > 0 ? e.x + posMod(cx + stepOff, len) : e.x - posMod(cx + stepOff, len);
      c.fillRect(px - 3, laneY - 6, 6, 4);
    }
    c.restore();
  }

  // Flyer (Hovering Horned Prison Drone)
  if (e.kind === "flyer") {
    c.save();
    c.translate(Math.round(e.x), Math.round(e.y));
    c.scale(e.dir, 1);
    const flap = reduce ? 0 : Math.sin(t * 28 + e.x) * 10;

    c.fillStyle = hurt ? WHITE : "#2b2f4d";
    c.strokeStyle = INK;
    c.lineWidth = 2;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(side * 8, -6);
      c.lineTo(side * 30, -18 + flap);
      c.lineTo(side * 24, 2 + flap * 0.5);
      c.closePath();
      c.fill();
      c.stroke();
    }
    circle(c, 0, 0, 17, INK);
    circle(c, 0, 0, 14, hurt ? WHITE : "#3e466e");
    c.fillStyle = hurt ? WHITE : GOLD;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 8, -11);
      c.lineTo(s * 17, -24);
      c.lineTo(s * 14, -8);
      c.closePath();
      c.fill();
    }
    circle(c, 5, -1, 6, INK);
    circle(c, 6, -1, 4, hurt ? WHITE : "#ff365b");
    circle(c, 7, -2, 1.5, WHITE);
    c.strokeStyle = "#5c668a";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-2, 15);
    c.lineTo(-4 + (reduce ? 0 : Math.sin(t * 9) * 3), 27);
    c.stroke();
    c.restore();
  } else if (isBoss && cfg) {
    // 7 Distinct Impel Down Bosses
    const isStaggered = e.stagger > 0;
    c.save();
    c.translate(Math.round(e.x), Math.round(e.y));
    if (isStaggered) {
      // Kneeling stagger posture
      c.translate(0, Math.round(7 * k));
      c.scale(e.dir * k * 1.05, k * 0.8);
    } else {
      c.scale(e.dir * k, k);
    }

    drawBossSilhouette(c, e, g, cfg, t, reduce, hurt);

    // Crossed-weapon reflective guard stance inside local transform
    if (e.parryStance > 0) {
      c.save();
      c.strokeStyle = hurt ? WHITE : WHITE;
      c.lineWidth = 4.2;
      c.beginPath();
      c.moveTo(2, -48);
      c.lineTo(26, -12);
      c.moveTo(26, -48);
      c.lineTo(2, -12);
      c.stroke();
      c.strokeStyle = cfg.accent;
      c.lineWidth = 2.2;
      c.stroke();
      c.restore();
    }

    c.restore();

    // World-space Dramatic Boss Weapon Cleave Arc (e.sweepActive > 0)
    if (e.sweepActive && e.sweepActive > 0) {
      const p = 1 - limit(e.sweepActive / 0.18, 0, 1);
      const reach = cfg.id === "magellan" ? 205 : cfg.id === "minotaurus" ? 165 : 148;
      const arcCol = cfg.id === "magellan" && g.phase >= 3 ? "#ff3b6b" : cfg.accent;
      c.save();
      c.translate(e.x, e.y - 30 * k);
      c.scale(e.dir, 1);
      c.globalAlpha = 1 - p * p;

      for (const [sc, col] of [
        [1.08, hexToRgba(arcCol, 0.4)],
        [1.0, arcCol],
        [0.88, WHITE],
      ] as const) {
        c.save();
        c.scale(sc, sc);
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(-10, -56 * (0.7 + p * 0.3));
        c.bezierCurveTo(reach * 1.15, -62, reach * 1.18, 52, 8, 58);
        c.bezierCurveTo(reach * 0.78, 36, reach * 0.78, -36, -10, -56 * (0.7 + p * 0.3));
        c.closePath();
        c.fill();
        c.restore();
      }
      c.restore();
    }

    // World-space Boss Phase Auras, Parry Shield & Stagger Stars
    const auraCol = cfg.id === "magellan" && g.phase >= 3 ? "#ff3b6b" : cfg.accent;
    if (g.phase >= 2 && g.arenaState === "locked") {
      const orbCount = g.phase === 3 ? 4 : 3;
      for (let i = 0; i < orbCount; i++) {
        const a = (reduce ? 0 : t * 2.5) + (i * Math.PI * 2) / orbCount;
        const ox = e.x + Math.cos(a) * (30 * k);
        const oy = e.y - 32 * k + Math.sin(a) * (14 * k);
        circle(c, ox, oy, 7.5, hexToRgba(auraCol, 0.36));
        circle(c, ox, oy, 4.5, auraCol);
        circle(c, ox, oy, 2, WHITE);
      }
    }

    if (g.phase >= 3 && g.arenaState === "locked" && !reduce) {
      c.save();
      c.strokeStyle = Math.sin(t * 24) > 0 ? "#ff4b7d" : auraCol;
      c.lineWidth = 2.2;
      for (let i = 0; i < 2; i++) {
        const a = t * 5 + i * 3.1;
        const sx = e.x + Math.cos(a) * (18 * k);
        const sy = e.y - 30 * k + Math.sin(a) * (22 * k);
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx + Math.cos(a + 1) * 16, sy - 14);
        c.lineTo(sx + Math.cos(a + 2) * 22, sy - 26);
        c.stroke();
      }
      c.restore();
    }

    if (e.parryStance > 0) {
      const midY = e.y - 30 * k;
      const rx = 25 * k;
      const ry = 32 * k;
      c.save();
      c.strokeStyle = WHITE;
      c.fillStyle = hexToRgba(cfg.accent, 0.22);
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(e.x, midY - ry);
      c.lineTo(e.x + rx, midY);
      c.lineTo(e.x, midY + ry);
      c.lineTo(e.x - rx, midY);
      c.closePath();
      c.fill();
      c.stroke();
      label(c, e.x, midY - ry - 10, "GUARD", cfg.accent, 13);
      c.restore();
    }

    if (e.stagger > 0) {
      const starY = e.y - 50 * k;
      for (let i = 0; i < 3; i++) {
        const a = (reduce ? 0 : t * 4.6) + (i * Math.PI * 2) / 3;
        const sx = e.x + Math.cos(a) * (18 * k);
        const sy = starY + Math.sin(a) * 8;
        star4(c, sx, sy, 8, 3, a, GOLD);
      }
      label(c, e.x, starY - 16, "STAGGERED", "#69ffe6", 13);
    }
  } else {
    // Grounded regular enemies: guard, shield, beast
    const isBeast = e.kind === "beast";
    const isShield = e.kind === "shield";
    const step = e.windup > 0 ? 0 : t * (e.lunge > 0 ? 22 : 9);
    const foot = Math.round(Math.sin(step) * 5);

    c.save();
    c.translate(Math.round(e.x), Math.round(e.y));
    c.scale(e.dir * k, k);

    const inkC = hurt ? WHITE : INK;
    const accentC = hurt ? WHITE : isBeast ? "#86d94a" : isShield ? "#4fa3ff" : "#ff6b35";
    const bodyC = hurt ? WHITE : isBeast ? "#3d4c32" : "#3a4266";
    const skinC = hurt ? WHITE : isBeast ? "#98d85a" : "#96a3c4";

    for (const side of [-1, 1]) {
      const leg = side * (6 + foot * 0.8);
      box(c, leg - 4, -15, 9, 14, inkC);
      box(c, leg - 2, -14, 5, 8, hurt ? WHITE : "#3a4266");
      box(c, leg - 3, -5, 11, 5, inkC);
    }

    box(c, -13, -33, 26, 21, inkC);
    box(c, -10, -31, 20, 14, bodyC);
    box(c, -11, -19, 22, 5, accentC);
    box(c, 0, -19, 6, 5, hurt ? WHITE : GOLD);

    box(c, -12, -52, 24, 21, inkC);
    box(c, -9, -47, 19, 14, skinC);
    box(c, -10, -43, 22, 6, inkC);
    box(c, 3, -41, 8, 3, hurt ? WHITE : "#ff3d57");
    box(c, -14, -55, 28, 10, inkC);
    box(c, -11, -52, 22, 5, hurt ? WHITE : "#9aaed4");
    box(c, -15, -47, 31, 3, accentC);

    if (isBeast) {
      c.fillStyle = hurt ? WHITE : GOLD;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(s * 10, -52);
        c.lineTo(s * 20, -67);
        c.lineTo(s * 14, -49);
        c.closePath();
        c.fill();
      }
    }

    box(c, 8, -28, 12, 8, inkC);
    box(c, 9, -27, 9, 4, skinC);

    if (!isShield) {
      box(c, 18, -56, 3.5, 36, hurt ? WHITE : GOLD);
      box(c, 14, -57, 13, 15, hurt ? WHITE : "#a8b8dc");
      box(c, 14, -57, 13, 3.5, WHITE);
    } else {
      const guarding = e.frozen <= 0 && e.stun <= 0 && e.lunge <= 0 && e.recovery <= 0.45;
      c.save();
      if (!guarding) {
        c.translate(10, -24);
        c.rotate(-0.65);
        c.translate(-10, 24);
      }
      box(c, 13, -46, 12, 42, inkC);
      box(c, 15, -44, 8, 38, hurt ? WHITE : "#6b7ba6");
      box(c, 19, -44, 3, 38, hurt ? WHITE : "#a8b9e0");
      box(c, 15, -28, 8, 8, hurt ? WHITE : GOLD);
      for (const ry of [-40, -32, -16, -10]) {
        box(c, 16, ry, 2, 2, WHITE);
      }
      c.restore();
    }

    c.restore();
  }

  // Danger telegraph glint (rotating 4-point star flare on windup)
  if (e.windup > 0 && e.frozen <= 0) {
    const gx = e.x + e.dir * 18 * k;
    const gy = e.y - 44 * k;
    const pulse = reduce ? 1 : 0.85 + Math.sin(t * 36) * 0.25;
    star4(c, gx, gy, 20 * pulse, 4.5 * pulse, reduce ? 0 : t * 8, "#ff4d6d");
    star4(c, gx, gy, 11 * pulse, 2.5 * pulse, reduce ? 0 : -t * 10, WHITE);
  }

  // Status effects: Frozen, Chill, Burn, Stun
  if (e.frozen > 0) {
    c.fillStyle = "rgba(120, 240, 255, 0.48)";
    c.fillRect(e.x - 20 * k, e.y - 58 * k, 40 * k, 58 * k);
    c.strokeStyle = WHITE;
    c.lineWidth = 2;
    c.strokeRect(e.x - 20 * k, e.y - 58 * k, 40 * k, 58 * k);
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
  const showBar = !isBoss || g.arenaState === "locked" || e.hp < e.max;
  if (showBar) {
    const barY = e.kind === "flyer" ? e.y - 32 : e.y - 72 * k;
    const barW = isBoss ? 92 : 44;
    const barCol =
      isBoss && cfg
        ? cfg.id === "magellan" && g.phase >= 3
          ? "#ff3b6b"
          : cfg.accent
        : "#ff4d5a";
    box(c, e.x - barW / 2 - 2, barY, barW + 4, 7, INK);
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
function drawMelee(c: Pen, g: Escape, reduce: boolean) {
  const { x, y } = g.player;
  const spec = g.spec;
  const age = g.swingDuration - g.swing;
  const smearWindow = Math.min(0.16, g.swingDuration * 0.68);
  const attacking = g.swing > 0 && age < smearWindow;

  c.save();
  c.translate(x, y - 28);
  c.scale(attacking ? g.strike : g.face, 1);

  if (attacking) {
    c.rotate((g.aim * Math.PI) / 2);
    c.scale(1, g.combo);
    const t = Math.min(1, age / (smearWindow * 0.68));
    const fade = Math.min(1, (smearWindow - age) / (smearWindow * 0.45));
    c.globalAlpha = fade;

    const reach = spec.reach;
    const side = g.aim ? spec.sideV : spec.sideH;

    if (g.fruit === "Rubber") {
      const ext = reach * (0.45 + 0.55 * Math.sin(t * Math.PI * 0.65));
      c.fillStyle = spec.color + "55";
      c.beginPath();
      c.moveTo(10, -side * 0.65);
      c.lineTo(ext + 14, -side * 0.95);
      c.lineTo(ext + 22, 0);
      c.lineTo(ext + 14, side * 0.95);
      c.lineTo(10, side * 0.65);
      c.closePath();
      c.fill();

      box(c, 8, -5, ext - 12, 10, INK);
      box(c, 8, -3, ext - 12, 6, "#ffb885");
      circle(c, ext, 0, 14, INK);
      circle(c, ext, 0, 11, spec.color);
      circle(c, ext + 2, -2, 5, spec.accent);
      c.strokeStyle = spec.accent;
      c.lineWidth = 2.5;
      c.beginPath();
      c.ellipse(ext - 12, 0, 7, side * 0.85, 0, 0, Math.PI * 2);
      c.stroke();
    } else if (g.fruit === "Lightning") {
      c.strokeStyle = spec.color;
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(8, -side * 0.7);
      c.lineTo(reach * 0.45, -side * 0.25);
      c.lineTo(reach * 0.68, -side * 0.5);
      c.lineTo(reach + 10, 0);
      c.lineTo(reach * 0.65, side * 0.45);
      c.lineTo(reach * 0.4, side * 0.2);
      c.lineTo(10, side * 0.7);
      c.stroke();

      c.strokeStyle = WHITE;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(10, 0);
      c.lineTo(reach * 0.35, -8);
      c.lineTo(reach * 0.65, 9);
      c.lineTo(reach + 12, 0);
      c.stroke();
    } else {
      const rx = reach * 1.06;
      const ry = side * 1.48;
      for (const [sc, col] of [
        [1.06, spec.color + "66"],
        [1.0, spec.color],
        [0.92, spec.accent],
        [0.84, WHITE],
      ] as const) {
        c.save();
        c.scale(sc, sc);
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(4, -ry);
        c.bezierCurveTo(rx * 1.15, -ry * 1.1, rx * 1.22, ry * 0.75, 10, ry * 1.05);
        c.bezierCurveTo(rx * 0.78, ry * 0.65, rx * 0.85, -ry * 0.72, 4, -ry);
        c.closePath();
        c.fill();
        c.restore();
      }
      if (g.fruit === "Ice") {
        for (let i = -2; i <= 2; i++) {
          const ay = i * (ry * 0.34);
          const ax = rx * (0.94 - Math.abs(i) * 0.14);
          star4(c, ax, ay, 7, 2, 0.4, WHITE);
        }
      } else {
        for (let i = -2; i <= 2; i++) {
          const ay = i * (ry * 0.36);
          const ax = rx * (0.96 - Math.abs(i) * 0.12);
          circle(c, ax + 6, ay, 4, "#ffe074");
        }
      }
    }

    c.rotate(reduce ? 0 : -0.82 + 1.68 * (1 - (1 - t) ** 3));
  } else {
    c.rotate(-0.84);
  }

  c.translate(18, 2);
  box(c, 2, -8, 4, 16, INK);
  box(c, 3, -7, 2, 14, GOLD);
  c.beginPath();
  c.moveTo(6, -2.5);
  const length = attacking ? 54 : 30;
  c.quadraticCurveTo(length * 0.76, 0, length, -7);
  c.quadraticCurveTo(length * 0.84, 3.5, 6, 3.5);
  c.closePath();
  c.lineWidth = 2;
  c.strokeStyle = INK;
  c.stroke();
  c.fillStyle = attacking ? spec.accent : WHITE;
  c.fill();

  c.restore();
}

function drawSpells(c: Pen, g: Escape, camY: number) {
  for (const s of g.spells) {
    const p = limit(s.age / s.duration, 0, 1);
    const alpha = 1 - p * p;
    const col =
      s.fruit === "Rubber"
        ? "#ff4b6e"
        : s.fruit === "Flame"
          ? "#ff7238"
          : s.fruit === "Ice"
            ? "#79ebff"
            : "#fff752";
    const accent =
      s.fruit === "Rubber"
        ? "#ffd5df"
        : s.fruit === "Flame"
          ? "#ffe074"
          : s.fruit === "Ice"
            ? "#e8ffff"
            : "#9bf8ff";

    c.save();
    c.globalAlpha = alpha;

    if (s.aim === 1) {
      const r = 34 + p * (s.range * 0.75);
      c.strokeStyle = col;
      c.lineWidth = 6 * (1 - p);
      c.beginPath();
      c.arc(s.x, s.y + p * 60, r * 0.65, 0, Math.PI * 2);
      c.stroke();
      circle(c, s.x, s.y + p * 45, 22 * (1 - p * 0.5), col + "66");
      circle(c, s.x, s.y + p * 45, 11 * (1 - p * 0.5), WHITE);
    } else if (s.aim === -1) {
      if (s.fruit === "Lightning") {
        const topY = Math.min(s.y - 420, camY - 60);
        const spanH = s.y + 40 - topY;
        const w = (s.tier === 2 ? 48 : 30) * (1 - p * 0.45);
        c.fillStyle = col + "66";
        c.fillRect(s.x - w * 0.8, topY, w * 1.6, spanH);
        c.fillStyle = WHITE;
        c.fillRect(s.x - w * 0.32, topY, w * 0.64, spanH);
        c.strokeStyle = accent;
        c.lineWidth = 3;
        c.beginPath();
        for (let yy = topY; yy < s.y + 40; yy += 36) {
          const jitter = posMod(Math.round(yy) * 13, 28) - 14;
          if (yy === topY) c.moveTo(s.x + jitter, yy);
          else c.lineTo(s.x + jitter, yy);
        }
        c.stroke();
      } else {
        const h = 220 * Math.min(1, p * 2.2);
        const w = (s.tier === 2 ? 78 : 54) * (1 - p * 0.35);
        const grad = c.createLinearGradient(s.x, s.y + 20, s.x, s.y - h);
        grad.addColorStop(0, col);
        grad.addColorStop(0.6, accent);
        grad.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(s.x - w * 0.65, s.y + 18);
        c.lineTo(s.x - w * 0.3, s.y - h);
        c.lineTo(s.x + w * 0.3, s.y - h);
        c.lineTo(s.x + w * 0.65, s.y + 18);
        c.closePath();
        c.fill();
      }
    } else {
      const dist = s.range * Math.min(1, p * 1.65);
      const endX = s.x + s.dir * dist;
      const beamH = s.tier === 2 ? 46 : 30;

      if (s.fruit === "Lightning") {
        c.fillStyle = col + "44";
        c.fillRect(Math.min(s.x, endX), s.y - beamH * 0.45, Math.abs(endX - s.x), beamH * 0.9);
        c.strokeStyle = WHITE;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(s.x, s.y);
        for (let i = 1; i <= 6; i++) {
          const bx = s.x + ((endX - s.x) * i) / 6;
          const by = s.y + (i % 2 === 0 ? -11 : 11);
          c.lineTo(bx, by);
        }
        c.stroke();
      } else if (s.fruit === "Ice") {
        c.fillStyle = col + "aa";
        c.beginPath();
        c.moveTo(s.x, s.y + 16);
        for (let i = 1; i <= 5; i++) {
          const sx = s.x + (s.dir * dist * i) / 5;
          c.lineTo(sx - s.dir * 12, s.y - beamH * (0.4 + i * 0.12));
          c.lineTo(sx, s.y + 16);
        }
        c.closePath();
        c.fill();
        c.strokeStyle = WHITE;
        c.lineWidth = 2;
        c.stroke();
      } else {
        const grad = c.createLinearGradient(s.x, s.y, endX, s.y);
        grad.addColorStop(0, "rgba(255,255,255,0)");
        grad.addColorStop(0.55, col);
        grad.addColorStop(1, accent);
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(s.x, s.y - beamH * 0.25);
        c.lineTo(endX, s.y - beamH * 0.65);
        c.lineTo(endX + s.dir * 26, s.y);
        c.lineTo(endX, s.y + beamH * 0.65);
        c.lineTo(s.x, s.y + beamH * 0.25);
        c.closePath();
        c.fill();
        circle(c, endX, s.y, beamH * 0.45, accent);
        circle(c, endX + s.dir * 6, s.y, beamH * 0.22, WHITE);
      }
    }
    c.restore();
  }
}

function drawImpacts(c: Pen, g: Escape, reduce: boolean) {
  for (const f of g.effects) {
    const maxAge = f.kind === "roar" ? 0.42 : 0.22;
    const t = limit(f.age / maxAge, 0, 1);
    c.save();
    c.translate(f.x, f.y);
    c.globalAlpha = 1 - t * t;

    if (f.kind === "roar") {
      const r1 = 22 + t * 195;
      const r2 = 12 + t * 135;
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
      if (t < 0.45) circle(c, 0, 0, 14 * (1 - t), WHITE);
      c.fillStyle = WHITE;
      c.beginPath();
      c.moveTo(-48 * (0.4 + t * 0.7), 0);
      c.lineTo(0, -4 * (1 - t));
      c.lineTo(48 * (0.4 + t * 0.7), 0);
      c.lineTo(0, 4 * (1 - t));
      c.closePath();
      c.fill();
      for (let i = 0; i < 8; i++) {
        c.rotate(Math.PI / 4);
        const dist = (i % 2 === 0 ? 52 : 28) * (reduce ? 0.35 : Math.sqrt(t));
        const len = (i % 2 === 0 ? 34 : 18) * (1 - t);
        c.fillStyle = i % 2 ? WHITE : f.color;
        c.beginPath();
        c.moveTo(dist, -2.5);
        c.lineTo(dist + len, 0);
        c.lineTo(dist, 2.5);
        c.fill();
      }
    }

    c.restore();
  }
}

function drawBossBlast(c: Pen, bl: BossBlast, t: number, reduce: boolean) {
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
      const bandGrad = c.createLinearGradient(0, y0, 0, bl.y);
      bandGrad.addColorStop(0, `rgba(116, 18, 92, ${0.08 + warnP * 0.1})`);
      bandGrad.addColorStop(0.65, `rgba(210, 28, 86, ${0.18 + warnP * 0.16})`);
      bandGrad.addColorStop(1, `rgba(255, 56, 106, ${0.32 + warnP * 0.24})`);
      c.fillStyle = bandGrad;
      c.fillRect(x0, y0, bw, bh);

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
      const mistGrad = c.createLinearGradient(0, y0, 0, bl.y);
      mistGrad.addColorStop(0, "rgba(24, 4, 24, 0.12)");
      mistGrad.addColorStop(0.35, "rgba(42, 6, 30, 0.42)");
      mistGrad.addColorStop(1, "rgba(18, 4, 20, 0.64)");
      c.fillStyle = mistGrad;
      c.fillRect(ax0, y0, reach, bh);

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
      const vortGrad = c.createRadialGradient(bl.x, bl.y, r * 0.08, bl.x, bl.y, r);
      vortGrad.addColorStop(0, "rgba(235, 253, 255, 0.68)");
      vortGrad.addColorStop(0.45, hexToRgba(col, 0.4));
      vortGrad.addColorStop(0.82, hexToRgba(col, 0.22));
      vortGrad.addColorStop(1, "rgba(186, 245, 255, 0.52)");
      c.fillStyle = vortGrad;
      c.beginPath();
      c.arc(bl.x, bl.y, r, 0, Math.PI * 2);
      c.fill();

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
    const warnGrad = c.createRadialGradient(bl.x, bl.y, 4, bl.x, bl.y, r);
    warnGrad.addColorStop(0, hexToRgba(col, 0.24 + warnP * 0.16));
    warnGrad.addColorStop(0.7, hexToRgba(col, 0.08 + warnP * 0.12));
    warnGrad.addColorStop(1, hexToRgba(col, 0.2 + warnP * 0.18));
    c.fillStyle = warnGrad;
    c.beginPath();
    c.arc(bl.x, bl.y, r, 0, Math.PI * 2);
    c.fill();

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
    const orbGrad = c.createRadialGradient(bl.x, bl.y, r * 0.08, bl.x, bl.y, r);
    orbGrad.addColorStop(0, "rgba(255, 251, 234, 0.94)");
    orbGrad.addColorStop(0.35, hexToRgba(col, 0.78));
    orbGrad.addColorStop(0.78, hexToRgba(col, 0.44));
    orbGrad.addColorStop(1, hexToRgba(col, 0.74));
    c.fillStyle = orbGrad;
    c.beginPath();
    c.arc(bl.x, bl.y, r, 0, Math.PI * 2);
    c.fill();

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
      } else {
        const r = bl.r;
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
    const trailGrad = c.createLinearGradient(b.x, b.y, b.x - dir * trailLen, b.y);
    trailGrad.addColorStop(0, "rgba(255, 78, 114, 0.65)");
    trailGrad.addColorStop(0.5, "rgba(255, 148, 64, 0.34)");
    trailGrad.addColorStop(1, "rgba(255, 78, 114, 0)");
    c.fillStyle = trailGrad;
    c.beginPath();
    c.moveTo(b.x, b.y - 12);
    c.lineTo(b.x - dir * trailLen, b.y);
    c.lineTo(b.x, b.y + 12);
    c.closePath();
    c.fill();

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

  // 3. Manticore Orbiting Constellation (golden runic diamond-star orbs)
  if (b.kind === "spiral") {
    c.save();
    const halo = c.createRadialGradient(b.x, b.y, 2, b.x, b.y, 24);
    halo.addColorStop(0, "rgba(255, 232, 128, 0.62)");
    halo.addColorStop(0.5, "rgba(255, 196, 72, 0.24)");
    halo.addColorStop(1, "rgba(255, 174, 54, 0)");
    c.fillStyle = halo;
    c.beginPath();
    c.arc(b.x, b.y, 24, 0, Math.PI * 2);
    c.fill();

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

  // 4. Manticore Stinger Needles (sharp downward-pointing glowing amber stinger darts)
  if (b.kind === "needle") {
    const ang = Math.hypot(b.dx, b.dy) > 1 ? Math.atan2(b.dy, b.dx) : Math.PI * 0.5;
    c.save();
    c.translate(b.x, b.y);
    c.rotate(ang);

    // Glowing amber wake streak behind dart
    const wake = c.createLinearGradient(0, 0, -28, 0);
    wake.addColorStop(0, "rgba(255, 209, 102, 0.68)");
    wake.addColorStop(1, "rgba(255, 148, 42, 0)");
    c.fillStyle = wake;
    c.beginPath();
    c.moveTo(-4, -5);
    c.lineTo(-28, 0);
    c.lineTo(-4, 5);
    c.closePath();
    c.fill();

    // Soft amber glow aura
    circle(c, 2, 0, 14, "rgba(255, 204, 82, 0.28)");

    // Sharp barbed stinger dart silhouette (pointing along +x -> downward when dy > 0)
    c.fillStyle = col;
    c.strokeStyle = INK;
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(19, 0);
    c.lineTo(-4, -6.5);
    c.lineTo(-1, -2.5);
    c.lineTo(-14, -3.5);
    c.lineTo(-10, 0);
    c.lineTo(-14, 3.5);
    c.lineTo(-1, 2.5);
    c.lineTo(-4, 6.5);
    c.closePath();
    c.fill();
    c.stroke();

    // Blazing white specular spine ridge straight to tip
    c.strokeStyle = WHITE;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-6, 0);
    c.lineTo(16, 0);
    c.stroke();
    c.restore();
    return;
  }

  // Standard heavy / normal projectile orbs
  if (b.heavy) {
    circle(c, b.x, b.y, 20, hexToRgba(col, 0.42));
    circle(c, b.x, b.y, 14, col);
    circle(c, b.x, b.y, 7, GOLD);
    circle(c, b.x, b.y, 3.5, WHITE);
  } else {
    circle(c, b.x, b.y, 12, hexToRgba(col, 0.34));
    circle(c, b.x, b.y, 8, col);
    circle(c, b.x, b.y, 4, WHITE);
  }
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
  const vScrim = c.createLinearGradient(0, cy - scrimH * 0.5, 0, cy + scrimH * 0.5);
  vScrim.addColorStop(0, "rgba(4, 6, 16, 0)");
  vScrim.addColorStop(0.28, "rgba(4, 6, 16, 0.58)");
  vScrim.addColorStop(0.5, "rgba(4, 6, 16, 0.74)");
  vScrim.addColorStop(0.72, "rgba(4, 6, 16, 0.58)");
  vScrim.addColorStop(1, "rgba(4, 6, 16, 0)");
  c.fillStyle = vScrim;
  c.fillRect(0, cy - scrimH * 0.5, w, scrimH);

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
  const ruleGrad = c.createLinearGradient(cx - ruleHalfW, ruleY, cx + ruleHalfW, ruleY);
  ruleGrad.addColorStop(0, "rgba(255, 220, 102, 0)");
  ruleGrad.addColorStop(0.18, hexToRgba(cfg.accent, 0.85));
  ruleGrad.addColorStop(0.5, WHITE);
  ruleGrad.addColorStop(0.82, hexToRgba(cfg.accent, 0.85));
  ruleGrad.addColorStop(1, "rgba(255, 220, 102, 0)");
  c.strokeStyle = ruleGrad;
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(cx - ruleHalfW, ruleY);
  c.lineTo(cx + ruleHalfW, ruleY);
  c.stroke();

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
  const glow = c.createRadialGradient(0, 0, 2, 0, 0, 28);
  glow.addColorStop(0, `rgba(96, 255, 224, ${0.38 * pulse})`);
  glow.addColorStop(1, "rgba(96, 255, 224, 0)");
  c.fillStyle = glow;
  c.beginPath();
  c.arc(0, 0, 28, 0, Math.PI * 2);
  c.fill();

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
  const heat = c.createLinearGradient(0, h - barH, 0, h);
  heat.addColorStop(0, "rgba(255, 62, 28, 0)");
  heat.addColorStop(0.65, `rgba(255, 92, 34, ${0.32 * proximity * pulse})`);
  heat.addColorStop(1, `rgba(255, 190, 68, ${0.65 * proximity * pulse})`);
  c.fillStyle = heat;
  c.fillRect(0, h - barH, w, barH);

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
) => {
  const c = ctx;
  const theme = THEMES[limit(g.level, 0, THEMES.length - 1)];
  const t = reduce ? 0 : g.elapsed;

  // Smart 2D Camera (resets cleanly on floor change or floor retry)
  const tracker = getCamTracker(g);
  if (g.level !== tracker.lastLevel || g.local < tracker.lastLocal - 0.1) {
    tracker.cam.init = false;
    tracker.cam.lastTime = 0;
  }
  tracker.lastLevel = g.level;
  tracker.lastLocal = g.local;

  const camState = tracker.cam;
  const { camX, camY, zoom, viewW, viewH } = updateCamera(g, camState, w, h, reduce, stepDt);

  // 2D Viewport Culling helpers (X and Y!)
  const inView = (x0: number, y0: number, x1: number, y1: number, pad = 60) =>
    x1 >= camX - pad &&
    x0 <= camX + viewW + pad &&
    y1 >= camY - pad &&
    y0 <= camY + viewH + pad;

  // -------------------------------------------------------------------------
  // LAYER 0: CACHED PRE-SCALED BACKGROUND + COLOR WASH & 2D TILED ARCHES
  // -------------------------------------------------------------------------
  const bgLayer = getBgLayer(w, h, g.level, theme, art);
  if (bgLayer) {
    const tx = g.width > viewW ? limit(camX / Math.max(1, g.width - viewW), 0, 1) : 0.5;
    const ty = g.worldHeight > viewH ? limit(camY / Math.max(1, g.worldHeight - viewH), 0, 1) : 0.5;
    const parallaxX = Math.round(-(bgLayer.width - w) * tx);
    const parallaxY = Math.round(-(bgLayer.height - h) * ty);
    c.drawImage(bgLayer, parallaxX, parallaxY);
  } else {
    c.fillStyle = "#060916";
    c.fillRect(0, 0, w, h);
    const wash = c.createLinearGradient(0, 0, 0, h);
    wash.addColorStop(0, theme.washTop);
    wash.addColorStop(1, theme.washBot);
    c.fillStyle = wash;
    c.fillRect(0, 0, w, h);
  }

  drawGothicArches(c, w, h, camX, camY, theme, g.boss);

  // -------------------------------------------------------------------------
  // LAYER 1: 2D PARALLAX CHAINS, HANGING CAGES & FLICKERING TORCH SCONCES
  // -------------------------------------------------------------------------
  drawParallaxPrisonLayer(c, w, h, camX, camY, t, g.level, theme, reduce);

  // -------------------------------------------------------------------------
  // WORLD SPACE (LAYERS 2 & 3)
  // -------------------------------------------------------------------------
  c.save();
  if (g.shake > 0 && !reduce) {
    c.translate(Math.sin(t * 163) * g.shake * 30, Math.cos(t * 191) * g.shake * 18);
  }
  c.scale(zoom, zoom);
  c.translate(-camX, -camY);

  // LAYER 2: FLOOR-SPECIFIC ATMOSPHERE
  drawFloorAtmosphere(c, g, camX, camY, viewW, viewH, t, theme, reduce);

  // LAYER 3: PLAYABLE GEOMETRY & PARKOUR OBSTACLES (ALL 2D-CULLED!)
  // Thermal Updrafts (behind ledges & characters)
  for (const u of g.updrafts) {
    if (!inView(u.x, u.y, u.x + u.w, u.y + u.h, 30)) continue;
    drawUpdraft(c, u, g, theme, reduce);
  }

  // Climbable walls (safe grip notches + crimson spiked wall zones)
  for (const wall of g.walls) {
    if (!inView(wall.x - 16, wall.y, wall.x + wall.w + 16, wall.y + wall.h, 40)) continue;
    drawWall(c, wall, theme, camY, viewH);
  }

  // Iron Boss Shutters (slamming downward when arena locks)
  if (g.activeArena && g.shutterProgress > 0.02) {
    for (const sh of g.activeArena.shutters) {
      if (!inView(sh.x - 6, sh.y - 12, sh.x + sh.w + 6, sh.y + sh.h + 14, 40)) continue;
      drawBossShutter(c, sh, g.shutterProgress);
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
    const maxY = !l.upper && !l.crumble && !l.moveAxis && l.ice === undefined && lh >= 32
      ? g.worldHeight + 80
      : (l.moveAxis === "y" ? Math.max(l.y, by + amp) : l.y) + lh + 20;
    if (!inView(minX, minY, maxX, maxY, 60)) continue;
    drawLedge(c, l, g, theme, t, reduce, camX, viewW, camY, viewH);
  }

  // Retracting Spikes
  for (const rs of g.retractSpikes) {
    if (!inView(rs.x, rs.y - 26, rs.x + rs.w, rs.y + 26, 30)) continue;
    drawRetractSpike(c, rs, g, reduce);
  }

  // Directional Signposts
  for (const sg of g.signposts) {
    if (!inView(sg.x - 36, sg.y - 84, sg.x + 36, sg.y + 8, 40)) continue;
    drawSignpost(c, sg, theme, t, reduce);
  }

  // Mid-Floor Safe Cell Checkpoints
  for (const cp of g.checkpoints) {
    if (!inView(cp.x - 68, cp.y - 110, cp.x + 68, cp.y + 12, 40)) continue;
    drawCheckpoint(c, cp, t, reduce);
  }

  // Hanging pogo-able prison lanterns (ceiling-anchored locally!)
  for (const ln of g.lanterns) {
    const anchorY = Math.max(0, ln.y - 220);
    if (!inView(ln.x - 56, anchorY, ln.x + 56, ln.y + 56, 30)) continue;
    drawLantern(c, ln, t, reduce);
  }

  // Impel Down Haki/Soul Totems
  for (const tm of g.totems) {
    if (!inView(tm.x - 54, tm.y - 88, tm.x + 54, tm.y + 10, 30)) continue;
    drawTotem(c, tm, t, reduce);
  }

  // 2D Exit Gate at g.gatePos
  if (!g.boss) {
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
        const pGrad = c.createRadialGradient(gx, gy - 54, 4, gx, gy - 54, 44);
        pGrad.addColorStop(0, WHITE);
        pGrad.addColorStop(1, "rgba(84, 255, 226, 0)");
        c.fillStyle = pGrad;
        c.fillRect(gx - 33, gy - 116, 66, 116);
      } else {
        for (let j = -2; j <= 2; j++) box(c, gx + j * 11 - 2, gy - 108, 4, 108, INK);
        box(c, gx - 33, gy - 56, 66, 6, GOLD);
      }
      label(c, gx, gy - 134, g.key ? "EXIT →" : "LOCKED", g.key ? "#66ffda" : GOLD, 13);
      c.restore();
    }
  }

  // Captive Mate (local ceiling chain!)
  if (g.captive) {
    const { x, y } = g.captive;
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
      box(c, x - 22, y - 22 + bob, 44, 45, INK);
      box(c, x - 12, y - 13 + bob, 24, 24, "#ff9761");
      for (let j = -2; j <= 2; j++) box(c, x + j * 10 - 2, y - 20 + bob, 4, 42, "#98a1c5");
      box(c, x - 24, y - 25 + bob, 48, 5, GOLD);
      box(c, x - 24, y + 21 + bob, 48, 5, GOLD);
      label(c, x, y - 36 + bob, "RESCUE", GOLD, 13);
      c.restore();
    }
  }

  // All Feast Meats in g.meats
  for (const m of g.meats) {
    const { x, y } = m;
    if (!inView(x - 32, y - 40, x + 32, y + 24, 30)) continue;
    const bob = reduce ? 0 : Math.sin(t * 3.4 + x * 0.03) * 3;
    box(c, x - 22, y - 3 + bob, 44, 7, WHITE);
    for (const s of [-1, 1]) box(c, x + s * 21 - 3, y - 8 + bob, 7, 17, WHITE);
    circle(c, x, y + bob, 16, "#8b2c21");
    circle(c, x, y - 4 + bob, 11, "#fb7540");
    circle(c, x - 4, y - 7 + bob, 3.5, "#ffd099");
    label(c, x, y - 26 + bob, "+1 HP", "#9cffa0", 13);
  }

  // Bounce Springs
  for (const sp of g.springs) {
    if (!inView(sp.x - 42, sp.y - 46, sp.x + 42, sp.y + 42, 30)) continue;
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
    drawSaw(c, s, g, reduce);
  }

  // Boss Pillars (color-matched to boss config)
  for (const pl of g.pillars) {
    if (!inView(pl.x - pl.w, pl.y - 270, pl.x + pl.w, pl.y + 24, 30)) continue;
    drawBossPillar(c, pl, g, t, reduce);
  }

  // Enemies & Floor Bosses (2D-culled!)
  for (const e of g.enemies) {
    if (e.hp <= 0) continue;
    const padX = e.kind === "boss" ? 230 : 110;
    const topPad = e.kind === "boss" ? 220 : 95;
    if (!inView(e.x - padX, e.y - topPad, e.x + padX, e.y + 45, 20)) continue;
    drawEnemy(c, e, g, t, reduce);
  }

  // Player & Movement VFX
  const p = g.player;

  if (g.dash > 0 && !reduce) {
    c.save();
    for (let i = 3; i > 0; i--) {
      const gx = p.x - g.dashDir * i * 22;
      drawPlayer(c, g, t, reduce, camState, 0.48 - i * 0.12, gx, p.y, g.dashDir, g.shadeActive);
      box(
        c,
        p.x - g.dashDir * 12,
        p.y - 8 - i * 11,
        -g.dashDir * (44 + i * 18),
        3.5,
        g.shadeActive ? "#60f6ff" : "#c6ffff",
      );
    }
    c.restore();
  }

  if (g.shadeActive) {
    c.save();
    circle(c, p.x, p.y - 26, 36, "rgba(8, 12, 32, 0.58)");
    c.strokeStyle = "#60f6ff";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(p.x, p.y - 26, 34, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  } else if (g.invincible > 0) {
    circle(c, p.x, p.y - 28, 35, "rgba(156, 239, 255, 0.18)");
  }

  if (g.diveActive) {
    c.save();
    circle(c, p.x, p.y - 24, 34, g.spec.color + "55");
    c.strokeStyle = g.spec.accent;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(p.x - 24, p.y - 46);
    c.lineTo(p.x, p.y + 8);
    c.lineTo(p.x + 24, p.y - 46);
    c.stroke();
    c.restore();
  }

  if (g.focus > 0) {
    const fp = limit(g.focus / 0.85, 0, 1);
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

  drawPlayer(c, g, t, reduce, camState, 1, undefined, undefined, undefined, g.shadeActive);

  if (g.dash <= 0 && !g.diveActive) {
    drawMelee(c, g, reduce);
  }

  drawSpells(c, g, camY);
  drawImpacts(c, g, reduce);

  // Creative Boss Set-Piece Blasts (Garmr Frost Cyclone, Magellan Focus Spheres & Void Tendrils)
  drawBossBlasts(c, g, reduce, inView);

  // Magellan Phase 3 Ceiling Justice Beam warning shaft (dynamic arena bounds!)
  if (
    g.activeBossConfig?.id === "magellan" &&
    g.phase === 3 &&
    g.arenaState === "locked" &&
    g.activeArena &&
    g.collapse <= 0.85
  ) {
    const topY = g.activeArena.y;
    const botY = g.activeArena.floorY;
    c.save();
    c.fillStyle = "rgba(255, 58, 77, 0.28)";
    c.fillRect(g.impactX - 22, topY, 44, Math.max(0, botY - topY));
    c.strokeStyle = "#ff5c7c";
    c.lineWidth = 2;
    c.strokeRect(g.impactX - 22, topY, 44, Math.max(0, botY - topY));
    label(c, g.impactX, topY + 64, "!", GOLD, 26);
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
    const bodyGrad = c.createLinearGradient(0, g.danger, 0, g.danger + 160);
    bodyGrad.addColorStop(0, isCrimsonVenom ? "#d9214e" : isVenom ? "#a63ef2" : "#ff5a2b");
    bodyGrad.addColorStop(1, isCrimsonVenom ? "#360516" : isVenom ? "#2d0a4d" : "#6e100d");
    c.fillStyle = bodyGrad;
    c.fillRect(camX - 20, g.danger, viewW + 40, fillH);

    // Undulating glowing surface crest
    c.fillStyle = isCrimsonVenom ? "#ff90a8" : isVenom ? "#8eff7a" : "#ffdc66";
    for (let i = -20; i < viewW + 40; i += 14) {
      const wave = reduce ? 0 : Math.sin(t * 5.2 + (camX + i) * 0.06) * 4;
      c.fillRect(camX + i, g.danger - 4 + wave, 14, 7);
    }
  }

  c.restore();

  // -------------------------------------------------------------------------
  // LAYER 4: FOREGROUND CHAINS, PLAYER LANTERN HALO & RADIAL VIGNETTE
  // -------------------------------------------------------------------------
  const fgSpanX = 420;
  const fgBaseCol = Math.floor((camX * 1.24) / fgSpanX) - 1;
  const fgStartX = fgBaseCol * fgSpanX - camX * 1.24;
  c.save();
  c.fillStyle = "rgba(4, 6, 15, 0.34)";
  for (let i = 0, x = fgStartX; x < w + fgSpanX; x += fgSpanX, i++) {
    const colIdx = fgBaseCol + i;
    const chainTopH = h * 0.24 + Math.sin(camY * 0.004 + colIdx * 1.9) * 26;
    c.fillRect(x, 0, 10, chainTopH);
    c.fillRect(x - 3, chainTopH, 16, 14);
  }
  c.restore();

  // Subtle player lantern halo (bounded cached sprite instead of full-screen radial gradient!)
  const screenPx = (g.player.x - camX) * zoom;
  const screenPy = (g.player.y - 28 - camY) * zoom;
  const haloBoost = g.focus > 0 ? 1.55 : g.glow > 0 ? 1.45 : 1;
  const haloR = 135 * zoom * haloBoost;
  const haloKind: HaloKind = g.focus > 0 ? "focus" : g.glow > 0 ? "glow" : "normal";
  const haloSprite = getHaloSprite(haloKind);
  if (haloSprite) {
    c.drawImage(haloSprite, screenPx - haloR, screenPy - haloR, haloR * 2, haloR * 2);
  } else {
    const halo = c.createRadialGradient(screenPx, screenPy, 8, screenPx, screenPy, haloR);
    const haloCol =
      g.focus > 0
        ? "rgba(104, 255, 233, 0.22)"
        : g.glow > 0
          ? "rgba(255, 224, 128, 0.22)"
          : "rgba(180, 230, 255, 0.11)";
    halo.addColorStop(0, haloCol);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = halo;
    c.fillRect(screenPx - haloR, screenPy - haloR, haloR * 2, haloR * 2);
  }

  // Off-screen rising lava heat warning bar (bottom screen edge)
  drawOffscreenLavaWarning(c, g, w, h, camY, viewH, t, reduce);

  // Off-screen unlocked Exit Gate edge arrow
  drawOffscreenExitArrow(c, g, w, h, camX, camY, zoom, t, reduce);

  // Screen-space radial vignette (cached half-res offscreen canvas, rebuilt only on resize!)
  const vigKind: VigKind =
    g.hp <= 2
      ? "low"
      : g.activeBossConfig?.id === "magellan" && g.phase === 3 && g.arenaState === "locked"
        ? "magellan"
        : "normal";
  const vigCanvas = getVignetteCanvas(w, h, vigKind);
  if (vigCanvas) {
    c.drawImage(vigCanvas, 0, 0, w, h);
  }

  // -------------------------------------------------------------------------
  // LAYER 5: 1.0s HOLLOW KNIGHT-STYLE BOSS TITLE CARD
  // -------------------------------------------------------------------------
  drawBossTitleCard(c, g, w, h, reduce);
};
