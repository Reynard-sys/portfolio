"use client";

/**
 * Gear 5 Luffy Multi-Sheet Anime Sprite Atlas (24 hand-drawn cel frames across 4 sheets)
 * Each sheet is a uniform 3 cols x 2 rows transparent WebP atlas (1320x880, 440px cells)
 * chroma-keyed, despilled, and optically aligned for 60fps Canvas playback.
 */

export type LuffySheetId = "boing" | "snatch" | "tornado" | "laugh" | "batswing" | "looneyrun";

export const LUFFY_CELL_SIZE = 440;
export const LUFFY_SHEET_COLS = 3;
export const LUFFY_SHEET_ROWS = 2;

export const LUFFY_SHEET_URLS: Record<LuffySheetId, string> = {
  boing: "/images/intro-luffy/sheet-1-boing.webp",
  snatch: "/images/intro-luffy/sheet-2-snatch.webp",
  tornado: "/images/intro-luffy/sheet-3-tornado.webp",
  laugh: "/images/intro-luffy/sheet-5-laugh.webp",
  batswing: "/images/intro-luffy/sheet-6-batswing.webp",
  looneyrun: "/images/intro-luffy/sheet-7-looneyrun.webp",
};

export type LuffyFrameId =
  | "drop_kick"
  | "drop_plunge"
  | "boing_squash"
  | "boing_launch"
  | "air_tuck"
  | "air_dash"
  | "arm_reach"
  | "arm_yoink"
  | "hat_spin"
  | "helmet_slam"
  | "helmet_tip"
  | "bat_squat"
  | "windup_kick_a"
  | "coil_stance"
  | "tornado_back"
  | "tornado_vortex"
  | "windup_kick_b"
  | "batter_grin"
  | "laugh_hop"
  | "laugh_kick_a"
  | "laugh_kick_b"
  | "laugh_float"
  | "laugh_wave"
  | "laugh_exit"
  | "bat_squish"
  | "bat_callshot"
  | "bat_ready"
  | "bat_windup_kick"
  | "bat_contact"
  | "bat_followthrough"
  | "run_scramble_a"
  | "run_scramble_b"
  | "run_wheel_a"
  | "run_kick_wheel"
  | "run_peelout"
  | "run_doubletake";

export interface LuffyFrameSpec {
  sheet: LuffySheetId;
  col: number;
  row: number;
  /** Normalized hand/wrist socket offset (relative to sprite size, before flipX) */
  handOffset?: { x: number; y: number };
}

export const LUFFY_FRAMES: Record<LuffyFrameId, LuffyFrameSpec> = {
  // Sheet 1 — Sky Drop & Trampoline Boing (NO helmet, wild white flame hair)
  drop_kick: { sheet: "boing", col: 0, row: 0 },
  drop_plunge: { sheet: "boing", col: 1, row: 0 },
  boing_squash: { sheet: "boing", col: 2, row: 0 },
  boing_launch: { sheet: "boing", col: 0, row: 1 },
  air_tuck: { sheet: "boing", col: 1, row: 1 },
  air_dash: { sheet: "boing", col: 2, row: 1 },

  // Sheet 2 — Rubber Hat Snatch, Straw Hat Finger Spin & Red "56" Helmet Morph
  arm_reach: { sheet: "snatch", col: 0, row: 0, handOffset: { x: 0.223, y: -0.123 } },
  arm_yoink: { sheet: "snatch", col: 1, row: 0, handOffset: { x: 0.16, y: -0.11 } },
  hat_spin: { sheet: "snatch", col: 2, row: 0 },
  helmet_slam: { sheet: "snatch", col: 0, row: 1 },
  helmet_tip: { sheet: "snatch", col: 1, row: 1 },
  bat_squat: { sheet: "snatch", col: 2, row: 1 },

  // Sheet 3 — 360° Looney Tunes Rubber Tornado Wind-Up & Batter Stance (WITH Red "56" Helmet)
  windup_kick_a: { sheet: "tornado", col: 0, row: 0, handOffset: { x: 0.255, y: -0.155 } },
  coil_stance: { sheet: "tornado", col: 1, row: 0, handOffset: { x: 0.145, y: -0.115 } },
  tornado_back: { sheet: "tornado", col: 2, row: 0, handOffset: { x: 0.16, y: -0.06 } },
  tornado_vortex: { sheet: "tornado", col: 0, row: 1, handOffset: { x: 0.26, y: -0.15 } },
  windup_kick_b: { sheet: "tornado", col: 1, row: 1, handOffset: { x: 0.28, y: -0.16 } },
  batter_grin: { sheet: "tornado", col: 2, row: 1 },

  // Sheet 5 — Living Gear 5 Victory Laugh & Cloud Exit (WITH Red "56" Helmet)
  laugh_hop: { sheet: "laugh", col: 0, row: 0 },
  laugh_kick_a: { sheet: "laugh", col: 1, row: 0 },
  laugh_kick_b: { sheet: "laugh", col: 2, row: 0 },
  laugh_float: { sheet: "laugh", col: 0, row: 1 },
  laugh_wave: { sheet: "laugh", col: 1, row: 1 },
  laugh_exit: { sheet: "laugh", col: 2, row: 1 },

  // Sheet 6 — Clean Empty-Hand Bat Squish, Call-Shot, Ready Stance, Contact & Follow-Through
  bat_squish: { sheet: "batswing", col: 0, row: 0, handOffset: { x: -0.02, y: -0.02 } },
  bat_callshot: { sheet: "batswing", col: 1, row: 0, handOffset: { x: 0.21, y: 0.02 } },
  bat_ready: { sheet: "batswing", col: 2, row: 0, handOffset: { x: -0.29, y: -0.175 } },
  bat_windup_kick: { sheet: "batswing", col: 0, row: 1, handOffset: { x: -0.33, y: -0.23 } },
  bat_contact: { sheet: "batswing", col: 1, row: 1, handOffset: { x: 0.34, y: -0.23 } },
  bat_followthrough: { sheet: "batswing", col: 2, row: 1, handOffset: { x: -0.21, y: -0.28 } },

  // Sheet 7 — Iconic Gear 5 Looney Tunes Roadrunner Run Outro
  run_scramble_a: { sheet: "looneyrun", col: 0, row: 0 },
  run_scramble_b: { sheet: "looneyrun", col: 1, row: 0 },
  run_wheel_a: { sheet: "looneyrun", col: 2, row: 0 },
  run_kick_wheel: { sheet: "looneyrun", col: 0, row: 1 },
  run_peelout: { sheet: "looneyrun", col: 1, row: 1 },
  run_doubletake: { sheet: "looneyrun", col: 2, row: 1 },
};

/**
 * Computes the exact world-space pixel position of Luffy's hand/bat-grip socket
 * for a given sprite frame and transform so held props stay welded 1:1 to his fists.
 */
export function getLuffyHandWorldPos(opts: {
  frame: LuffyFrameId;
  x: number;
  y: number;
  size: number;
  flipX?: boolean;
  rotationRad?: number;
  scaleX?: number;
  scaleY?: number;
  overrideOffset?: { x: number; y: number };
}): { x: number; y: number } {
  const off = opts.overrideOffset ?? LUFFY_FRAMES[opts.frame].handOffset ?? { x: 0, y: 0 };
  const localX = off.x * opts.size * (opts.flipX ? -1 : 1) * (opts.scaleX ?? 1);
  const localY = off.y * opts.size * (opts.scaleY ?? 1);
  const rot = opts.rotationRad ?? 0;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  return {
    x: opts.x + localX * cos - localY * sin,
    y: opts.y + localX * sin + localY * cos,
  };
}

export type LoadedLuffySheets = Partial<Record<LuffySheetId, HTMLImageElement>>;

const sheetCache: LoadedLuffySheets = {};

/**
 * Loads & decodes all 4 Gear 5 Luffy sprite sheets into HTMLImageElements
 * (cached across replays so replays have 0ms load latency).
 */
export function loadLuffySpriteSheets(): Promise<LoadedLuffySheets> {
  const entries = Object.entries(LUFFY_SHEET_URLS) as Array<[LuffySheetId, string]>;
  return Promise.all(
    entries.map(
      ([id, url]) =>
        new Promise<void>((resolve) => {
          const cached = sheetCache[id];
          if (cached && cached.complete && cached.naturalWidth > 0) {
            resolve();
            return;
          }
          const img = new Image();
          img.decoding = "async";
          img.onload = () => {
            sheetCache[id] = img;
            if (typeof img.decode === "function") {
              img.decode().then(() => resolve()).catch(() => resolve());
            } else {
              resolve();
            }
          };
          img.onerror = () => resolve();
          img.src = url;
        })
    )
  ).then(() => ({ ...sheetCache }));
}

export interface DrawLuffyFrameOptions {
  frame: LuffyFrameId;
  x: number;
  y: number;
  size: number;
  flipX?: boolean;
  rotationRad?: number;
  scaleX?: number;
  scaleY?: number;
  alpha?: number;
  /** Optional cel-tinted silhouette tint for afterimage trails or manga impact frames */
  tintColor?: string | null;
  /** Cel drop shadow beneath Luffy */
  dropShadow?: boolean;
  /** Canvas image smoothing quality ("low" on compact/mobile GPUs for higher frame rate) */
  smoothingQuality?: ImageSmoothingQuality;
}

// Shared reusable offscreen buffer for zero-GC tinted silhouettes (impact frames & afterimages)
let tintBuffer: HTMLCanvasElement | null = null;
let tintCtx: CanvasRenderingContext2D | null = null;

function getTintBuffer(size: number) {
  const dim = Math.max(64, Math.ceil(size));
  if (!tintBuffer) {
    tintBuffer = document.createElement("canvas");
    tintCtx = tintBuffer.getContext("2d");
  }
  if (tintBuffer.width !== dim || tintBuffer.height !== dim) {
    tintBuffer.width = dim;
    tintBuffer.height = dim;
  }
  return { canvas: tintBuffer, ctx: tintCtx };
}

/**
 * Draws a single hand-drawn Gear 5 Luffy cel frame onto a 2D Canvas context
 * with crisp alignment, optional flipX/squash/rotation, cel drop shadow,
 * or silhouette tinting for anime afterimages & high-contrast impact frames.
 */
export function drawLuffySpriteFrame(
  ctx: CanvasRenderingContext2D,
  sheets: LoadedLuffySheets,
  opts: DrawLuffyFrameOptions
) {
  const spec = LUFFY_FRAMES[opts.frame];
  const img = sheets[spec.sheet];
  if (!img || !img.complete || img.naturalWidth === 0) return;

  const alpha = opts.alpha ?? 1;
  if (alpha <= 0.01) return;

  const sx = spec.col * LUFFY_CELL_SIZE;
  const sy = spec.row * LUFFY_CELL_SIZE;
  const half = opts.size * 0.5;
  const sxMul = (opts.flipX ? -1 : 1) * (opts.scaleX ?? 1);
  const syMul = opts.scaleY ?? 1;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(opts.x, opts.y);
  if (opts.rotationRad) ctx.rotate(opts.rotationRad);
  ctx.scale(sxMul, syMul);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = opts.smoothingQuality ?? "medium";

  if (opts.tintColor) {
    const { canvas: buf, ctx: bctx } = getTintBuffer(LUFFY_CELL_SIZE);
    if (bctx) {
      bctx.clearRect(0, 0, buf.width, buf.height);
      bctx.globalCompositeOperation = "source-over";
      bctx.drawImage(
        img,
        sx,
        sy,
        LUFFY_CELL_SIZE,
        LUFFY_CELL_SIZE,
        0,
        0,
        buf.width,
        buf.height
      );
      bctx.globalCompositeOperation = "source-in";
      bctx.fillStyle = opts.tintColor;
      bctx.fillRect(0, 0, buf.width, buf.height);
      bctx.globalCompositeOperation = "source-over";
      ctx.drawImage(buf, -half, -half, opts.size, opts.size);
    }
  } else {
    if (opts.dropShadow !== false) {
      ctx.shadowColor = "rgba(27, 17, 54, 0.24)";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 6;
    }
    ctx.drawImage(
      img,
      sx,
      sy,
      LUFFY_CELL_SIZE,
      LUFFY_CELL_SIZE,
      -half,
      -half,
      opts.size,
      opts.size
    );
  }

  ctx.restore();
}
