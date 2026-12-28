import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import type { RenderTracker } from "./tracker";

const CUSTOM_JOLLY_ROGER_SRC = "/images/player-one/flag-hat.webp?v=2";

const canvasCache = new Map<string, HTMLCanvasElement>();
const waitingTextures = new Set<THREE.CanvasTexture>();
const waitingCanvases = new Map<string, { canvas: HTMLCanvasElement; kind: "main" | "flag"; size: number }>();

let rogerImg: HTMLImageElement | null = null;
let rogerReady = false;

function drawSailBase(ctx: CanvasRenderingContext2D, kind: "main" | "lateen" | "flag", size: number) {
  ctx.save();
  ctx.setTransform(size / 1024, 0, 0, size / 1024, 0, 0);
  ctx.fillStyle = kind === "flag" ? "#100f1c" : "#fff7e2";
  ctx.fillRect(0, 0, 1024, 1024);

  if (kind === "lateen") {
    ctx.fillStyle = "#d32a20";
    for (let i = 0; i < 15; i += 2) ctx.fillRect((i * 1024) / 15, 0, 1024 / 15, 1024);
  }
  ctx.restore();
}

function drawSailSeams(ctx: CanvasRenderingContext2D, size: number) {
  ctx.save();
  ctx.setTransform(size / 1024, 0, 0, size / 1024, 0, 0);
  ctx.fillStyle = "rgba(85,52,31,.18)";
  for (let i = 1; i < 14; i++) ctx.fillRect((i * 1024) / 14, 0, 2, 1024);
  ctx.strokeStyle = "rgba(85,52,31,.35)";
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 1016, 1016);
  ctx.restore();
}

/**
 * Paints Reynard's customized Jolly Roger (flag-hat.webp, 880x678) onto the 1024x1024
 * sail/flag texture, compensated for each 3D cloth mesh's UV aspect ratio so it stays crisp and undistorted.
 */
function paintCustomRoger(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  kind: "main" | "flag",
  size: number
) {
  drawSailBase(ctx, kind, size);

  ctx.save();
  ctx.setTransform(size / 1024, 0, 0, size / 1024, 0, 0);
  const aspect = (img.naturalWidth || 880) / (img.naturalHeight || 678);
  // Match the exact UV-to-world aspect compensation of the Going Merry & Thousand Sunny sails/flags
  const uvStretch = kind === "flag" ? 1.9 / 1.12 : 1.96 / 1.3;
  const drawW = kind === "flag" ? 660 : 750;
  const drawH = drawW / (aspect / uvStretch);
  const cx = 512;
  const cy = kind === "main" ? 500 : 512;
  ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  ctx.restore();

  if (kind === "main") {
    drawSailSeams(ctx, size);
  }
}

function ensureRogerLoaded() {
  if (typeof window === "undefined" || rogerImg) return;
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    rogerReady = true;
    for (const { canvas, kind, size } of waitingCanvases.values()) {
      const ctx = canvas.getContext("2d");
      if (ctx) paintCustomRoger(ctx, img, kind, size);
    }
    waitingCanvases.clear();
    for (const tex of waitingTextures) {
      tex.needsUpdate = true;
    }
    waitingTextures.clear();
  };
  img.src = CUSTOM_JOLLY_ROGER_SRC;
  rogerImg = img;
}

export function merryCanvas(tracker: RenderTracker, kind: "main" | "lateen" | "flag") {
  const tier = getDetailTier();
  const size =
    kind === "main"
      ? tier === "high"
        ? 1024
        : 512
      : tier === "high"
        ? 512
        : 256;
  const key = `${kind}:${size}`;
  let canvas = canvasCache.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    drawSailBase(ctx, kind, size);

    if (kind !== "lateen") {
      ensureRogerLoaded();
      if (rogerReady && rogerImg) {
        paintCustomRoger(ctx, rogerImg, kind, size);
      } else {
        if (kind === "main") drawSailSeams(ctx, size);
        waitingCanvases.set(key, { canvas, kind, size });
      }
    }
    canvasCache.set(key, canvas);
  }
  const texture = tracker.trackTex(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = tier === "low" ? 2 : 4;
  if (kind !== "lateen" && !rogerReady) {
    waitingTextures.add(texture);
  }
  return texture;
}
