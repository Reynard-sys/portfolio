/** Surface rings and spray drawn on the 2D canvas above the WebGL sea. */

export interface WaterRipple {
  x: number;
  y: number;
  age: number;
  life: number;
  maxR: number;
  alpha: number;
  seed: number;
  /** Aspect squash (0.38 = ship hull ellipse, 0.52 = open-sea perspective ring) */
  squash: number;
  /** Whether to draw dual concentric organic rings like Catherine's pixelfx ripples */
  rings: number;
}

export interface WaterDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
}

/** Deterministic fast 1D value noise for organic broken ripple arcs (PFX.ripple feel) */
function rippleNoise(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const hash = (n: number) => {
    const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453123;
    return v - Math.floor(v);
  };
  return (hash(i) + (hash(i + 1) - hash(i)) * u) * 2 - 1;
}

/**
 * Draw crisp broken concentric water rings inspired by pixelfx's PFX.ripple
 * on https://catherineemd-pond.vercel.app/ — sunlit white front highlights,
 * soft aquamarine/cerulean segments, and tiny sparkle glint on the leading arc.
 */
export function drawOrganicSurfaceRipple(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rp: WaterRipple,
  isDark: boolean
) {
  const p = rp.age / rp.life;
  if (p <= 0 || p >= 1) return;

  const ease = 1 - Math.pow(1 - p, 2.6);
  const rMain = 4 + (rp.maxR - 4) * ease;
  const fade = Math.pow(1 - p, 1.55) * Math.min(1, p / 0.08) * rp.alpha;
  if (fade <= 0.015) return;

  const sy = rp.squash;
  const ringGap = 5 + rp.age * 3.8;
  const hot = rp.age < 0.14;
  ctx.lineCap = "round";

  for (let ringIdx = 0; ringIdx < rp.rings; ringIdx++) {
    const r = rMain - ringIdx * ringGap;
    if (r < 3) break;

    const ringFade = fade * (1 - ringIdx * 0.42);
    const segments = Math.max(14, Math.min(36, Math.round(r * 0.72)));
    const thresh = 1.02 - 2.15 * Math.min(1, ringFade * 1.35);
    const step = (Math.PI * 2) / segments;
    const arcSpan = step * 0.72;

    for (let s = 0; s < segments; s++) {
      const a0 = s * step;
      const a1 = a0 + arcSpan;
      const aMid = a0 + arcSpan * 0.5;
      const nVal =
        rippleNoise(aMid * 4.5 + rp.seed * 13.1 + ringIdx * 5.3, rp.seed) * 0.65 +
        rippleNoise(aMid * 10.8 + rp.seed * 7.7, rp.seed + 3) * 0.35;
      if (nVal < thresh) continue;

      const sinM = Math.sin(aMid);
      const isFront = sinM > 0;
      const lit = ringFade * (isFront ? 1.0 : 0.68) * (0.88 - 0.12 * Math.cos(aMid));
      if (lit < 0.03) continue;
      const wob =
        (0.8 + rp.age * 1.4) *
        rippleNoise(aMid * 2.5 + rp.seed * 1.9 + ringIdx, rp.seed + 11);
      const rr = r + wob;

      ctx.beginPath();
      ctx.ellipse(cx, cy, rr, rr * sy, 0, a0, a1);
      if (hot && isFront && ringIdx === 0) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.95, lit * 1.25).toFixed(2)})`;
        ctx.lineWidth = 2.4;
      } else if (isDark) {
        ctx.strokeStyle =
          lit > 0.45
            ? `rgba(205, 241, 255, ${(lit * 0.78).toFixed(2)})`
            : `rgba(134, 211, 245, ${(lit * 0.62).toFixed(2)})`;
        ctx.lineWidth = ringIdx === 0 ? 1.9 : 1.35;
      } else {
        ctx.strokeStyle =
          lit > 0.45
            ? `rgba(248, 254, 255, ${(lit * 0.85).toFixed(2)})`
            : `rgba(186, 238, 248, ${(lit * 0.68).toFixed(2)})`;
        ctx.lineWidth = ringIdx === 0 ? 2.0 : 1.4;
      }
      ctx.stroke();
    }

    // Tiny sunlit glint dot on the leading ring crest
    if (ringIdx === 0 && rp.age > 0.08 && ringFade > 0.25) {
      const gx = cx + Math.cos(2.05) * r;
      const gy = cy + Math.sin(2.05) * r * sy;
      ctx.fillStyle = `rgba(255, 255, 255, ${(ringFade * 0.9).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(gx, gy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tiny vertical crown bead right after splash impact
  if (rp.age > 0.03 && rp.age < 0.28) {
    const x = rp.age - 0.03;
    const h = (82 * x - 330 * x * x) * Math.min(1.1, rp.maxR / 46);
    if (h > 1) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(Math.min(1, fade * 1.3) * 0.9).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy - h, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
