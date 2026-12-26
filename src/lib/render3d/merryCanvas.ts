import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import type { RenderTracker } from "./tracker";

const canvasCache = new Map<string, HTMLCanvasElement>();

/**
 * The Straw Hat Jolly Roger, centred on 0,0 and 512 x 456 units. Same measured
 * outlines as the intro's ExactStrawHatLogo, so every emblem on the site matches.
 */
function paintRoger(ctx: CanvasRenderingContext2D) {
  const ink = "#0d0b14";
  const bone = "#fffefa";
  const straw = "#ffc926";
  const paint = (shape: string | Path2D, color: string) => {
    const path = new Path2D(shape);
    ctx.fillStyle = color;
    ctx.fill(path);
    ctx.stroke(path);
  };
  const dot = (x: number, y: number, rx: number, ry = rx) => {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  ctx.save();
  ctx.translate(-260, -230);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 9.5;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Crossbones
  paint("M155 112L106 68C115 44 102 18 78 14C55 10 34 26 34 50C12 56 3 79 12 100C21 122 48 128 68 114L122 162L352 364L396 402C388 422 400 442 421 446C442 450 462 434 462 412C483 406 492 384 483 364C474 344 450 338 430 350L386 312Z", bone);
  paint("M365 112L414 68C405 44 418 18 442 14C465 10 486 26 486 50C508 56 517 79 508 100C499 122 472 128 452 114L398 162L168 364L124 402C132 422 120 442 99 446C78 450 58 434 58 412C37 406 28 384 37 364C46 344 70 338 90 350L134 312Z", bone);

  // Jaw and grin
  paint("M176 284C166 324 166 356 174 384C185 424 218 442 260 442C302 442 335 424 346 384C354 356 354 324 344 284Z", bone);
  ctx.lineWidth = 8;
  ctx.stroke(new Path2D("M171 324Q260 364 349 324M173 358Q260 398 347 358M218 302L207 372M260 308V378M302 302L313 372"));
  ctx.lineWidth = 9.5;

  // Skull
  paint("M124 186C124 256 174 312 260 312C346 312 396 256 396 186Z", bone);
  dot(206, 232, 36.5);
  dot(314, 232, 36.5);
  dot(260, 283, 14.5, 10.5);

  // Straw hat: crown, weave marks, red band, brim
  paint("M126 164C130 82 186 34 260 34C334 34 390 82 394 164Z", straw);
  ctx.lineWidth = 8;
  ctx.stroke(new Path2D("M189 74C181 83 175 93 170 103M205 83C199 91 195 98 192 106M220 94C218 98 216 102 214 106M314 88C317 95 319 101 321 108M332 78C339 87 345 97 349 107"));
  ctx.lineWidth = 9.5;
  paint("M134 118H386C391 132 394 148 394 164H126C126 148 129 132 134 118Z", "#e4201d");
  const brim = new Path2D();
  brim.roundRect(56, 162, 408, 27, 13.5);
  paint(brim, straw);
  ctx.restore();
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
    ctx.scale(size / 1024, size / 1024);
    ctx.fillStyle = kind === "flag" ? "#100f1c" : "#fff7e2";
    ctx.fillRect(0, 0, 1024, 1024);

    if (kind === "lateen") {
      ctx.fillStyle = "#d32a20";
      for (let i = 0; i < 15; i += 2) ctx.fillRect(i * 1024 / 15, 0, 1024 / 15, 1024);
    } else {
      ctx.save();
      ctx.translate(512, kind === "main" ? 500 : 512);
      // Compensate for the proportions of each piece of canvas.
      if (kind === "flag") ctx.scale(1.12, 1.9);
      else ctx.scale(1.3, 1.96);
      paintRoger(ctx);
      ctx.restore();
    }

    if (kind === "main") {
      ctx.fillStyle = "rgba(85,52,31,.18)";
      for (let i = 1; i < 14; i++) ctx.fillRect(i * 1024 / 14, 0, 2, 1024);
      ctx.strokeStyle = "rgba(85,52,31,.35)";
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 1016, 1016);
    }
    canvasCache.set(key, canvas);
  }
  const texture = tracker.trackTex(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = tier === "low" ? 2 : 4;
  return texture;
}
