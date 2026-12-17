"use client";

export function clamp(v: number, a = 0, b = 1) {
  return Math.min(b, Math.max(a, v));
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

export function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutBack(t: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Draws a cel-shaded classic cartoon 4-point *DING!* star twinkle (for deep-space home run!).
 */
export function drawCartoonStarDing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number
) {
  if (size < 2) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const q = size * 0.18;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(q, -q, size, 0);
  ctx.quadraticCurveTo(q, q, 0, size);
  ctx.quadraticCurveTo(-q, q, -size, 0);
  ctx.quadraticCurveTo(-q, -q, 0, -size);
  ctx.closePath();
  ctx.fillStyle = "#FBBF24";
  ctx.strokeStyle = "#1B1136";
  ctx.lineWidth = 4;
  ctx.fill();
  ctx.stroke();

  // Inner bright white sparkle core
  const s2 = size * 0.52;
  const q2 = s2 * 0.18;
  ctx.beginPath();
  ctx.moveTo(0, -s2);
  ctx.quadraticCurveTo(q2, -q2, s2, 0);
  ctx.quadraticCurveTo(q2, q2, 0, s2);
  ctx.quadraticCurveTo(-q2, q2, -s2, 0);
  ctx.quadraticCurveTo(-q2, -q2, 0, -s2);
  ctx.closePath();
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.restore();
}
