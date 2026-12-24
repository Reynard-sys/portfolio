import * as THREE from "three";
import type { RenderTracker } from "./tracker";

/** The same print is used on the square sail and both masthead flags. */
function paintRoger(ctx: CanvasRenderingContext2D) {
  const ink = "#161523";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  function paint(path: Path2D, color = "#fffefa") {
    ctx.fillStyle = color;
    ctx.fill(path);
    ctx.stroke(path);
  }
  function circle(x: number, y: number, r: number, color: string) {
    const p = new Path2D();
    p.arc(x, y, r, 0, Math.PI * 2);
    paint(p, color);
  }

  for (const angle of [-0.69, 0.69]) {
    ctx.save();
    ctx.rotate(angle);
    paint(new Path2D("M-280 -19 Q-320 -54 -334 -23 Q-340 -9 -324 0 Q-340 9 -334 23 Q-320 54 -280 19 L280 19 Q320 54 334 23 Q340 9 324 0 Q340 -9 334 -23 Q320 -54 280 -19 Z"));
    ctx.restore();
  }

  paint(new Path2D("M-72 22 L-83 137 C-89 219 89 219 83 137 L72 22 Z"));
  ctx.save();
  ctx.lineWidth = 4;
  ctx.stroke(new Path2D("M-79 88 Q0 130 79 88 M-82 126 Q0 168 82 126 M0 68 V147 M-43 58 L-46 140 M43 58 L46 140"));
  ctx.restore();
  const skull = new Path2D();
  skull.ellipse(0, -43, 139, 121, 0, 0, Math.PI * 2);
  paint(skull);
  for (const x of [-62, 62]) circle(x, -21, 42, ink);
  circle(0, 35, 17, ink);

  paint(new Path2D("M-139 -88 C-126 -244 126 -244 139 -88 Z"), "#ffc43b");
  paint(new Path2D("M-131 -126 Q0 -143 131 -126 L139 -92 H-139 Z"), "#e12627");
  paint(new Path2D("M-215 -75 C-209 -122 209 -122 215 -75 Q0 -92 -215 -75 Z"), "#ffc43b");
}

export function merryCanvas(tracker: RenderTracker, kind: "main" | "lateen" | "flag") {
  const canvas = document.createElement("canvas");
  canvas.width = kind === "main" ? 1024 : 256;
  canvas.height = canvas.width;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / 1024, canvas.height / 1024);
  ctx.fillStyle = kind === "flag" ? "#100f1c" : "#fff7e2";
  ctx.fillRect(0, 0, 1024, 1024);

  if (kind === "lateen") {
    ctx.fillStyle = "#d32a20";
    for (let i = 0; i < 15; i += 2) ctx.fillRect(i * 1024 / 15, 0, 1024 / 15, 1024);
  } else {
    ctx.save();
    ctx.translate(512, kind === "main" ? 488 : 504);
    // Compensate for the proportions of each piece of canvas.
    if (kind === "flag") ctx.scale(1.02, 1.94);
    else ctx.scale(1.27, 1.92);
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
  const texture = tracker.trackTex(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
