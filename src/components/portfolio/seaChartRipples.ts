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

/** A tap on open water: one crisp ring and a few beads. */
export function splashAt(ripples: WaterRipple[], droplets: WaterDroplet[], x: number, y: number) {
  if (ripples.length < 28) {
    ripples.push({ x, y, age: 0, life: 1.55, maxR: 68, alpha: 0.85, seed: Math.random() * 100, squash: 0.44, rings: 2 });
  }
  for (let i = 0; i < 6; i++) {
    const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
    const spd = 28 + Math.random() * 44;
    droplets.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd * 0.5 - 38,
      size: 1.8 + Math.random() * 2.0,
      age: 0,
      life: 0.42 + Math.random() * 0.2,
    });
  }
}

/** The Coup de Burst: a wide ring and a crown of spray round a hull. */
export function burstAt(ripples: WaterRipple[], droplets: WaterDroplet[], x: number, y: number, dropCount: number) {
  ripples.push({ x, y, age: 0, life: 1.85, maxR: 158, alpha: 0.95, seed: Math.random() * 100, squash: 0.38, rings: 2 });
  for (let i = 0; i < dropCount; i++) {
    const ang = (Math.PI * 2 * i) / dropCount + Math.random() * 0.25;
    const spd = 65 + Math.random() * 115;
    droplets.push({
      x: x + Math.cos(ang) * 20,
      y: y + Math.sin(ang) * 10,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd * 0.65 - 28,
      size: 3.4 + Math.random() * 3.8,
      age: 0,
      life: 0.65 + Math.random() * 0.35,
    });
  }
}

export interface GasPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
}

/** The fox lets one go: a string of puffs that shoot aft (`side` -1 or 1), stop and float up. */
export function tootAt(gas: GasPuff[], x: number, y: number, side: number, scale: number) {
  for (let i = 0; i < 11; i++) {
    const far = i / 10;
    gas.push({
      x,
      y,
      vx: side * (90 + 260 * far) * scale,
      vy: (Math.random() - 0.62) * 90 * scale,
      size: (9 + 13 * far + Math.random() * 5) * scale,
      age: -0.03 * (10 - i),
      life: 0.75 + Math.random() * 0.45,
    });
  }
}

/** Flat puffs in two tones: all the undersides first, so they read as one cloud. */
export function drawGas(
  ctx: CanvasRenderingContext2D,
  gas: GasPuff[],
  { dt, x, y, isDark }: { dt: number; x: number; y: number; isDark: boolean }
) {
  if (!gas.length) return;
  for (let i = gas.length - 1; i >= 0; i--) {
    const g = gas[i];
    g.age += dt;
    if (g.age >= g.life) {
      gas.splice(i, 1);
      continue;
    }
    if (g.age < 0) continue;
    const drag = Math.exp(-dt * 5);
    g.vx *= drag;
    g.vy = g.vy * drag - 34 * dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
  }
  const tones = isDark ? ["#2f7d5b", "#a5dc62"] : ["#8fbd45", "#e6ee7c"];
  tones.forEach((tone, lit) => {
    ctx.fillStyle = tone;
    ctx.beginPath();
    for (const g of gas) {
      if (g.age <= 0) continue;
      const p = g.age / g.life;
      const r = g.size * (1 - Math.exp(-g.age * 14)) * (1 + 0.5 * p) * (1 - Math.max(0, (p - 0.55) / 0.45) ** 2);
      const cx = g.x + x - (lit ? r * 0.14 : 0);
      const cy = g.y + y - (lit ? r * 0.2 : 0);
      const radius = Math.max(0, lit ? r * 0.78 : r);
      ctx.moveTo(cx + radius, cy);
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    }
    ctx.fill();
  });
}

/** Ages and draws every ring and bead, dropping the finished ones. `x`, `y` place the world on the canvas. */
export function drawSurface(
  ctx: CanvasRenderingContext2D,
  ripples: WaterRipple[],
  droplets: WaterDroplet[],
  { dt, x, y, height, isDark }: { dt: number; x: number; y: number; height: number; isDark: boolean }
) {
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    rp.age += dt;
    if (rp.age >= rp.life) {
      ripples.splice(i, 1);
      continue;
    }
    const ry = rp.y + y;
    if (ry < -180 || ry > height + 180) continue;
    drawOrganicSurfaceRipple(ctx, rp.x + x, ry, rp, isDark);
  }
  for (let i = droplets.length - 1; i >= 0; i--) {
    const d = droplets[i];
    d.age += dt;
    if (d.age >= d.life) {
      droplets.splice(i, 1);
      continue;
    }
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 140 * dt;
    const frac = 1 - d.age / d.life;
    ctx.beginPath();
    ctx.arc(d.x + x, d.y + y, d.size * (0.45 + frac * 0.65), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${(frac * 0.92).toFixed(2)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(125, 211, 252, ${(frac * 0.72).toFixed(2)})`;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
}

/** Drags a wake through the water from the pointer's last spot to its new one. */
export function trailTo(
  engine: { addDrop: (x: number, y: number, radius: number, strength: number) => void } | null,
  ptr: { x: number; y: number; px: number; py: number; active: boolean },
  x: number,
  y: number
) {
  if (!ptr.active) {
    ptr.px = x;
    ptr.py = y;
  }
  const dist = Math.hypot(x - ptr.px, y - ptr.py);
  const steps = Math.min(14, Math.floor(dist / 8));
  if (engine && steps > 0) {
    const strength = (0.14 + 0.28 * Math.min(1, dist / 55)) / Math.max(1, steps * 0.34);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      engine.addDrop(ptr.px + (x - ptr.px) * t, ptr.py + (y - ptr.py) * t, 10.5, strength);
    }
    ptr.px = x;
    ptr.py = y;
  }
  ptr.x = x;
  ptr.y = y;
  ptr.active = true;
}
