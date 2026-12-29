import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import type { RenderTracker } from "./tracker";

const CUSTOM_JOLLY_ROGER_SRC = "/images/player-one/flag-hat.webp?v=2";
const sailCanvasCache = new Map<number, HTMLCanvasElement>();
const pendingTextures = new Set<THREE.CanvasTexture>();
const pendingCanvases = new Map<number, HTMLCanvasElement>();

let customRogerImg: HTMLImageElement | null = null;
let customRogerReady = false;

function drawStitchedSail(ctx: CanvasRenderingContext2D, size: number, img?: HTMLImageElement) {
  ctx.save();
  ctx.setTransform(size / 512, 0, 0, size / 512, 0, 0);
  ctx.fillStyle = "#EFE6D0";
  ctx.fillRect(0, 0, 512, 512);

  // Subtle stitched canvas sail panels
  ctx.strokeStyle = "rgba(120, 96, 68, 0.24)";
  ctx.lineWidth = 2;
  for (let y = 64; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  if (img) {
    const aspect = (img.naturalWidth || 880) / (img.naturalHeight || 678);
    const drawW = 340;
    const drawH = drawW / aspect;
    ctx.drawImage(img, 256 - drawW / 2, 260 - drawH / 2, drawW, drawH);
  }
  ctx.restore();
}

function ensureCustomRogerLoaded() {
  if (typeof window === "undefined" || customRogerImg) return;
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    customRogerReady = true;
    for (const [size, canvas] of pendingCanvases.entries()) {
      const ctx = canvas.getContext("2d");
      if (ctx) drawStitchedSail(ctx, size, img);
    }
    pendingCanvases.clear();
    for (const tex of pendingTextures) {
      tex.needsUpdate = true;
    }
    pendingTextures.clear();
  };
  img.src = CUSTOM_JOLLY_ROGER_SRC;
  customRogerImg = img;
}

/** Stitched canvas sail painted with Reynard's customized Jolly Roger. */
export function createJollyRogerSailTexture(
  tracker: RenderTracker
): THREE.CanvasTexture {
  const tier = getDetailTier();
  const size = tier === "high" ? 1024 : 512;
  let canvas = sailCanvasCache.get(size);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ensureCustomRogerLoaded();
    if (customRogerReady && customRogerImg) {
      drawStitchedSail(ctx, size, customRogerImg);
    } else {
      drawStitchedSail(ctx, size);
      pendingCanvases.set(size, canvas);
    }
    sailCanvasCache.set(size, canvas);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = tier === "low" ? 2 : 4;
  tex.needsUpdate = true;
  if (!customRogerReady) {
    pendingTextures.add(tex);
  }
  return tracker.trackTex(tex);
}
