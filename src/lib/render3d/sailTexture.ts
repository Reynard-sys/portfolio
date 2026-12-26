import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import type { RenderTracker } from "./tracker";

const sailCanvasCache = new Map<number, HTMLCanvasElement>();

/** Stitched canvas sail painted with the Straw Hat Jolly Roger. */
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
    ctx.scale(size / 512, size / 512);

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

    // Straw Hat Pirate Jolly Roger centered on the sail!
    ctx.save();
    ctx.translate(256, 266);

    // Crossbones
    ctx.strokeStyle = "#161124";
    ctx.lineWidth = 22;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-124, -84);
    ctx.lineTo(124, 92);
    ctx.moveTo(124, -84);
    ctx.lineTo(-124, 92);
    ctx.stroke();

    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 11;
    ctx.stroke();

    // Skull cranium + grin jaw
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#161124";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(0, 12, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(-44, 54, 88, 42, 14);
    ctx.fill();
    ctx.stroke();

    // Teeth lines
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-42, 74);
    ctx.lineTo(42, 74);
    ctx.moveTo(-18, 56);
    ctx.lineTo(-18, 94);
    ctx.moveTo(0, 56);
    ctx.lineTo(0, 94);
    ctx.moveTo(18, 56);
    ctx.lineTo(18, 94);
    ctx.stroke();

    // Eyes & Nose
    ctx.fillStyle = "#161124";
    ctx.beginPath();
    ctx.arc(-24, 14, 15, 0, Math.PI * 2);
    ctx.arc(24, 14, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 38, 7, 0, Math.PI * 2);
    ctx.fill();

    // Golden Straw Hat + Crimson Band!
    ctx.fillStyle = "#F59E0B";
    ctx.strokeStyle = "#161124";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, -34, 68, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red Hat Band
    ctx.fillStyle = "#DC2626";
    ctx.fillRect(-66, -46, 132, 18);
    ctx.strokeRect(-66, -46, 132, 18);

    // Wide Straw Hat Brim
    ctx.fillStyle = "#FBBF24";
    ctx.beginPath();
    ctx.ellipse(0, -28, 108, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    sailCanvasCache.set(size, canvas);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = tier === "low" ? 2 : 4;
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}
