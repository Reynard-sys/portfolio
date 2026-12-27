"use client";

import {
  F10_SKY_ROAR_BLACK_INK_PATH,
  F3_MAUVE_WAVE_PATH,
  F3_STEAM_BRIGHT_PATH,
  F3_STEAM_MID_PATH,
  F4_RIM_BRIGHT_PATH,
  F4_RIM_LIGHT_PATH,
  F5_WHITE_INK_PATH,
  F6_GRIN_WHITE_INK_PATH,
  F9_ROAR_BLACK_INK_PATH,
  G5_VECTOR_H,
  G5_VECTOR_W,
} from "@/lib/gear5ImpactPaths";

/**
 * Gear 2 (Heat) layers rose-lit steam, bright filaments and condensation.
 * Gear 3 (Lens) pairs two amber pressure waves with the CSS balloon animation.
 * Gear 4 (Ink) parts cel-shaded smoke around a dark, outlined silhouette.
 */

import { GEAR_ACTIVATION_DURATIONS } from "@/lib/perfConstants";

export { GEAR_ACTIVATION_DURATIONS };

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

// ============================================================================
// GEAR 2: FLOWING ANIME STEAM PLUMES (Enies Lobby Transformation)
// ============================================================================

interface SteamPlumeSpec {
  baseX: number; // 0..1 across viewport width
  halfWidthFrac: number; // relative to min(w, h) or w
  riseSpeed: number; // vertical wave phase velocity
  waveFreq: number; // spatial sin frequency along Y
  waveAmp: number; // horizontal sway amplitude in px
  bulgeFreq: number; // billowing width pinch/swell frequency
  phase: number;
  bulgePhase: number;
  delay: number; // staggered ignition (0..0.16)
  alpha: number;
  layer: "back" | "mid" | "front";
}

const GEAR2_PLUMES: SteamPlumeSpec[] = [
  // Back broad billowing steam veil columns (like the massive white sky-veiling plumes behind Luffy)
  { baseX: 0.08, halfWidthFrac: 0.078, riseSpeed: 10.5, waveFreq: 0.0075, waveAmp: 34, bulgeFreq: 0.011, phase: 0.4, bulgePhase: 1.2, delay: 0.0, alpha: 0.52, layer: "back" },
  { baseX: 0.24, halfWidthFrac: 0.088, riseSpeed: 11.8, waveFreq: 0.0068, waveAmp: 40, bulgeFreq: 0.010, phase: 2.1, bulgePhase: 0.5, delay: 0.03, alpha: 0.56, layer: "back" },
  { baseX: 0.44, halfWidthFrac: 0.092, riseSpeed: 11.0, waveFreq: 0.0072, waveAmp: 36, bulgeFreq: 0.0115, phase: 4.0, bulgePhase: 2.8, delay: 0.02, alpha: 0.5, layer: "back" },
  { baseX: 0.65, halfWidthFrac: 0.086, riseSpeed: 12.2, waveFreq: 0.007, waveAmp: 38, bulgeFreq: 0.0105, phase: 1.3, bulgePhase: 4.1, delay: 0.04, alpha: 0.55, layer: "back" },
  { baseX: 0.86, halfWidthFrac: 0.082, riseSpeed: 10.8, waveFreq: 0.0074, waveAmp: 35, bulgeFreq: 0.011, phase: 3.5, bulgePhase: 1.9, delay: 0.01, alpha: 0.52, layer: "back" },

  // Midground sculpted wavy anime steam ribbons (rapid upward undulating billows)
  { baseX: 0.04, halfWidthFrac: 0.042, riseSpeed: 15.5, waveFreq: 0.0105, waveAmp: 28, bulgeFreq: 0.016, phase: 1.1, bulgePhase: 0.3, delay: 0.02, alpha: 0.78, layer: "mid" },
  { baseX: 0.16, halfWidthFrac: 0.05, riseSpeed: 16.8, waveFreq: 0.0098, waveAmp: 32, bulgeFreq: 0.015, phase: 3.4, bulgePhase: 2.2, delay: 0.05, alpha: 0.82, layer: "mid" },
  { baseX: 0.31, halfWidthFrac: 0.046, riseSpeed: 17.4, waveFreq: 0.011, waveAmp: 26, bulgeFreq: 0.017, phase: 5.2, bulgePhase: 4.0, delay: 0.01, alpha: 0.76, layer: "mid" },
  { baseX: 0.49, halfWidthFrac: 0.054, riseSpeed: 16.2, waveFreq: 0.0095, waveAmp: 30, bulgeFreq: 0.0145, phase: 0.7, bulgePhase: 1.5, delay: 0.06, alpha: 0.8, layer: "mid" },
  { baseX: 0.62, halfWidthFrac: 0.045, riseSpeed: 18.0, waveFreq: 0.0112, waveAmp: 25, bulgeFreq: 0.0165, phase: 2.8, bulgePhase: 3.6, delay: 0.03, alpha: 0.75, layer: "mid" },
  { baseX: 0.77, halfWidthFrac: 0.052, riseSpeed: 16.5, waveFreq: 0.010, waveAmp: 31, bulgeFreq: 0.0155, phase: 4.6, bulgePhase: 0.9, delay: 0.04, alpha: 0.82, layer: "mid" },
  { baseX: 0.93, halfWidthFrac: 0.044, riseSpeed: 15.8, waveFreq: 0.0108, waveAmp: 27, bulgeFreq: 0.016, phase: 1.9, bulgePhase: 5.1, delay: 0.02, alpha: 0.78, layer: "mid" },

  // Foreground fast-whipping luminous white/blush vapor wisps
  { baseX: 0.11, halfWidthFrac: 0.019, riseSpeed: 22.5, waveFreq: 0.0145, waveAmp: 22, bulgeFreq: 0.021, phase: 0.6, bulgePhase: 2.5, delay: 0.06, alpha: 0.9, layer: "front" },
  { baseX: 0.27, halfWidthFrac: 0.017, riseSpeed: 24.0, waveFreq: 0.0155, waveAmp: 20, bulgeFreq: 0.022, phase: 2.9, bulgePhase: 0.8, delay: 0.09, alpha: 0.86, layer: "front" },
  { baseX: 0.42, halfWidthFrac: 0.021, riseSpeed: 23.2, waveFreq: 0.014, waveAmp: 24, bulgeFreq: 0.020, phase: 4.3, bulgePhase: 3.9, delay: 0.04, alpha: 0.88, layer: "front" },
  { baseX: 0.58, halfWidthFrac: 0.018, riseSpeed: 24.8, waveFreq: 0.015, waveAmp: 21, bulgeFreq: 0.023, phase: 1.5, bulgePhase: 5.0, delay: 0.08, alpha: 0.86, layer: "front" },
  { baseX: 0.73, halfWidthFrac: 0.02, riseSpeed: 23.6, waveFreq: 0.0142, waveAmp: 23, bulgeFreq: 0.021, phase: 3.7, bulgePhase: 1.7, delay: 0.05, alpha: 0.9, layer: "front" },
  { baseX: 0.89, halfWidthFrac: 0.018, riseSpeed: 22.8, waveFreq: 0.0152, waveAmp: 21, bulgeFreq: 0.022, phase: 5.5, bulgePhase: 4.4, delay: 0.07, alpha: 0.88, layer: "front" },
];

// Scratch arrays to avoid per-frame GC allocations
const STEAM_STEPS = 22;
const steamLeftX = new Float32Array(STEAM_STEPS + 1);
const steamLeftY = new Float32Array(STEAM_STEPS + 1);
const steamRightX = new Float32Array(STEAM_STEPS + 1);
const steamRightY = new Float32Array(STEAM_STEPS + 1);

function traceSmoothRibbon(
  ctx: CanvasRenderingContext2D,
  lx: Float32Array,
  ly: Float32Array,
  rx: Float32Array,
  ry: Float32Array,
  count: number
) {
  ctx.beginPath();
  ctx.moveTo(lx[0], ly[0]);
  for (let i = 1; i < count; i++) {
    const mx = (lx[i - 1] + lx[i]) * 0.5;
    const my = (ly[i - 1] + ly[i]) * 0.5;
    ctx.quadraticCurveTo(lx[i - 1], ly[i - 1], mx, my);
  }
  ctx.lineTo(lx[count - 1], ly[count - 1]);
  ctx.lineTo(rx[count - 1], ry[count - 1]);
  for (let i = count - 2; i >= 0; i--) {
    const mx = (rx[i + 1] + rx[i]) * 0.5;
    const my = (ry[i + 1] + ry[i]) * 0.5;
    ctx.quadraticCurveTo(rx[i + 1], ry[i + 1], mx, my);
  }
  ctx.lineTo(rx[0], ry[0]);
  ctx.closePath();
}

// Trace a tapered highlight between the current plume's left and right contours.
function drawSteamFilament(
  ctx: CanvasRenderingContext2D,
  from: number,
  to: number,
  center: number,
  width: number,
  color: string,
  alpha: number
) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  const steps = 24;
  for (let i = 0; i <= steps * 2; i++) {
    const u = 1 - Math.abs(i / steps - 1);
    const sample = (from + (to - from) * u) * STEAM_STEPS;
    const j = Math.min(STEAM_STEPS - 1, Math.floor(sample));
    const f = sample - j;
    const left = steamLeftX[j] + (steamLeftX[j + 1] - steamLeftX[j]) * f;
    const right = steamRightX[j] + (steamRightX[j + 1] - steamRightX[j]) * f;
    const y = steamLeftY[j] + (steamLeftY[j + 1] - steamLeftY[j]) * f;
    const offset = width * Math.sin(u * Math.PI) ** 0.85;
    ctx.lineTo(left + (right - left) * (center + (i <= steps ? -offset : offset)), y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawGear2SteamPlume(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: SteamPlumeSpec,
  progress: number,
  elapsedSec: number
) {
  const localP = clamp01((progress - p.delay) / (1 - p.delay));
  if (localP <= 0 || localP >= 1) return;

  // Plume head shoots rapidly from bottom to above top during 0..0.34
  const headRise = easeOutCubic(clamp01(localP / 0.34));
  // Plume tail stays anchored at bottom until 0.58, then lifts cleanly up & off-screen!
  const tailLift = smoothstep(0.58, 0.98, localP);

  const yBottom = h + 72 - tailLift * (h + 210);
  const yTop = h + 40 - headRise * (h + 190);
  if (yBottom <= yTop + 12) return;

  // Overall opacity envelope (fast surge in, lush sustain, silky evaporation out)
  const fadeIn = smoothstep(0, 0.14, localP);
  const fadeOut = 1 - smoothstep(0.68, 1.0, localP);
  // Leave more of the portfolio visible through the center of the steam.
  const density = Math.abs(p.baseX - 0.5) < 0.22 ? 0.52 : 0.91;
  const env = fadeIn * fadeOut * p.alpha * density;
  if (env <= 0.008) return;

  const baseHalfW = Math.max(12, w * p.halfWidthFrac) * 0.76;
  const ampScale = Math.min(1.15, Math.max(0.65, w / 1280));
  const amp = p.waveAmp * ampScale;

  // Compute wavy left/right contours
  // NOTE: + elapsedSec * riseSpeed makes wave crests travel UPWARD (decreasing y)
  const span = yBottom - yTop;
  for (let i = 0; i <= STEAM_STEPS; i++) {
    const s = i / STEAM_STEPS; // 0 = bottom tail, 1 = top leading head
    const y = yBottom - s * span;

    // Taper smoothly at the rising tip and trailing tail
    const headTaper = smoothstep(1.0, 0.82, s);
    const tailTaper = tailLift > 0.02 ? smoothstep(0.0, 0.18, s) : 1.0;
    const tipEnv = headTaper * tailTaper;

    // Traveling upward sine + harmonic curl
    const wave1 = Math.sin(y * p.waveFreq + elapsedSec * p.riseSpeed + p.phase);
    const wave2 = Math.sin(
      y * p.waveFreq * 1.85 + elapsedSec * p.riseSpeed * 1.32 + p.phase * 1.7
    );
    const centerX = p.baseX * w + (wave1 * amp + wave2 * amp * 0.36);

    // Organic billowing width pinch & swell (slightly phase-offset left vs right for anime curl)
    const bulgeL =
      0.56 +
      0.44 * Math.sin(y * p.bulgeFreq + elapsedSec * p.riseSpeed * 1.12 + p.bulgePhase);
    const bulgeR =
      0.56 +
      0.44 *
        Math.sin(y * p.bulgeFreq + elapsedSec * p.riseSpeed * 1.12 + p.bulgePhase + 1.15);

    // Slight expansion as steam rises higher into the air
    const altitudeSpread = 0.85 + s * 0.42;
    const hwL = baseHalfW * bulgeL * altitudeSpread * tipEnv;
    const hwR = baseHalfW * bulgeR * altitudeSpread * tipEnv;

    steamLeftX[i] = centerX - hwL;
    steamLeftY[i] = y;
    steamRightX[i] = centerX + hwR;
    steamRightY[i] = y;
  }

  // Pass 1: Soft luminous rose-white outer steam halo (echoes Luffy's pink-lit white steam)
  const auraExpand = p.layer === "back" ? 1.48 : p.layer === "mid" ? 1.38 : 1.55;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= STEAM_STEPS; i++) {
    const cx = (steamLeftX[i] + steamRightX[i]) * 0.5;
    const lx = cx - (cx - steamLeftX[i]) * auraExpand;
    const ly = steamLeftY[i];
    if (i === 0) ctx.moveTo(lx, ly);
    else {
      const prevCx = (steamLeftX[i - 1] + steamRightX[i - 1]) * 0.5;
      const plx = prevCx - (prevCx - steamLeftX[i - 1]) * auraExpand;
      ctx.quadraticCurveTo(plx, steamLeftY[i - 1], (plx + lx) * 0.5, (steamLeftY[i - 1] + ly) * 0.5);
    }
  }
  for (let i = STEAM_STEPS; i >= 0; i--) {
    const cx = (steamLeftX[i] + steamRightX[i]) * 0.5;
    const rx = cx + (steamRightX[i] - cx) * auraExpand;
    const ry = steamRightY[i];
    if (i === STEAM_STEPS) ctx.lineTo(rx, ry);
    else {
      const nextCx = (steamLeftX[i + 1] + steamRightX[i + 1]) * 0.5;
      const nrx = nextCx + (steamRightX[i + 1] - nextCx) * auraExpand;
      ctx.quadraticCurveTo(nrx, steamRightY[i + 1], (nrx + rx) * 0.5, (steamRightY[i + 1] + ry) * 0.5);
    }
  }
  ctx.closePath();

  const auraGrad = ctx.createLinearGradient(0, yBottom, 0, yTop);
  if (p.layer === "back") {
    auraGrad.addColorStop(0, `rgba(244, 168, 196, ${(env * 0.46).toFixed(3)})`);
    auraGrad.addColorStop(0.45, `rgba(205, 224, 252, ${(env * 0.38).toFixed(3)})`);
    auraGrad.addColorStop(1, `rgba(240, 247, 255, ${(env * 0.16).toFixed(3)})`);
  } else {
    auraGrad.addColorStop(0, `rgba(251, 164, 194, ${(env * 0.44).toFixed(3)})`);
    auraGrad.addColorStop(0.55, `rgba(224, 236, 255, ${(env * 0.36).toFixed(3)})`);
    auraGrad.addColorStop(1, `rgba(255, 255, 255, ${(env * 0.18).toFixed(3)})`);
  }
  ctx.fillStyle = auraGrad;
  ctx.fill();

  // Pass 2: Dense glowing white anime steam ribbon core
  traceSmoothRibbon(ctx, steamLeftX, steamLeftY, steamRightX, steamRightY, STEAM_STEPS + 1);
  const coreGrad = ctx.createLinearGradient(0, yBottom, 0, yTop);
  coreGrad.addColorStop(0, `rgba(255, 242, 247, ${(env * 0.88).toFixed(3)})`);
  coreGrad.addColorStop(0.35, `rgba(255, 255, 255, ${(env * 0.95).toFixed(3)})`);
  coreGrad.addColorStop(0.78, `rgba(248, 252, 255, ${(env * 0.78).toFixed(3)})`);
  coreGrad.addColorStop(1, `rgba(255, 255, 255, ${(env * 0.24).toFixed(3)})`);
  ctx.shadowBlur = Math.min(w, h) * 0.021;
  ctx.shadowColor = "#fff0dfeb";
  ctx.fillStyle = coreGrad;
  ctx.fill();

  if (p.layer !== "back") {
    ctx.shadowBlur = 0;
    drawSteamFilament(ctx, 0.015, 0.94, 0.14, 0.166, "#ff607b", env * 0.42);
    drawSteamFilament(ctx, 0.065, 0.995, 0.89, 0.12, "#fff6df", env * 0.89);

    // Condensation rises along the two edges at slightly different speeds.
    ctx.fillStyle = "#fff5df";
    for (let i = 0; i < 5; i++) {
      const life = (elapsedSec * (0.8 + 0.09 * i) + i * 0.63 + p.phase) % 1;
      const j = Math.floor(life * STEAM_STEPS);
      const edge = i % 2 ? steamLeftX[j] - 9 : steamRightX[j] + 12;
      const x = edge + 8 * Math.sin(elapsedSec * 4 + p.phase + i);
      const size = 1.15 + (i % 3);
      ctx.globalAlpha = env * Math.sin(life * Math.PI);
      ctx.beginPath();
      ctx.ellipse(x, yBottom - span * life, size * 0.54, size * (i % 2 ? 1.8 : 3.2), 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function renderGear2SteamFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
  duration: number
) {
  const progress = clamp01(elapsed / duration);
  const elapsedSec = elapsed / 1000;

  // 1. Flushed rosy-pink pressurized heat-pump aura (like Luffy's glowing pink skin in Gear 2)
  const heatIn = smoothstep(0, 0.14, progress);
  const heatOut = 1 - smoothstep(0.58, 0.96, progress);
  const heatEnv = heatIn * heatOut * 1.9;
  if (heatEnv > 0.005) {
    // Heart-pump double-throb at the start of Gear 2
    const pumpPulse =
      1 + 0.25 * Math.sin(progress * Math.PI * 5) * (1 - smoothstep(0.2, 0.55, progress));
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.55,
      Math.min(w, h) * 0.16,
      w * 0.5,
      h * 0.5,
      Math.hypot(w, h) * 0.62
    );
    vig.addColorStop(0, `rgba(255, 118, 152, ${(0.06 * heatEnv * pumpPulse).toFixed(3)})`);
    vig.addColorStop(0.58, `rgba(244, 63, 94, ${(0.18 * heatEnv * pumpPulse).toFixed(3)})`);
    vig.addColorStop(1, `rgba(225, 29, 72, ${(0.34 * heatEnv * pumpPulse).toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    const heat = ctx.createLinearGradient(0, 0, 0, h);
    heat.addColorStop(0, "#ec254800");
    heat.addColorStop(0.63, "#fa14351f");
    heat.addColorStop(1, "#ff385ab5");
    ctx.save();
    ctx.globalAlpha = heatIn * heatOut;
    ctx.fillStyle = heat;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 2. Back billowing veil plumes
  for (let i = 0; i < GEAR2_PLUMES.length; i++) {
    if (GEAR2_PLUMES[i].layer === "back") {
      drawGear2SteamPlume(ctx, w, h, GEAR2_PLUMES[i], progress, elapsedSec);
    }
  }

  // 3. Low-lying pressurized steam bank surging upward from the bottom edge
  const bankIn = smoothstep(0.0, 0.16, progress);
  const bankOut = 1 - smoothstep(0.56, 0.92, progress);
  const bankEnv = bankIn * bankOut * 0.61;
  if (bankEnv > 0.008) {
    const bankLift = smoothstep(0.45, 0.92, progress) * h * 0.34;
    const bankGrad = ctx.createLinearGradient(0, h + 10 - bankLift, 0, h * 0.52 - bankLift);
    bankGrad.addColorStop(0, `rgba(255, 245, 248, ${(0.76 * bankEnv).toFixed(3)})`);
    bankGrad.addColorStop(0.42, `rgba(255, 255, 255, ${(0.44 * bankEnv).toFixed(3)})`);
    bankGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = bankGrad;
    ctx.fillRect(0, h * 0.45 - bankLift, w, h * 0.62);

    // Undulating cloud domes rising along bottom floor
    const domeCount = 9;
    for (let d = 0; d < domeCount; d++) {
      const fx = (d + 0.5) / domeCount;
      const dx =
        fx * w + Math.sin(elapsedSec * 5.2 + d * 1.9) * Math.min(34, w * 0.03);
      const rise = (elapsedSec * (95 + (d % 3) * 32)) % (h * 0.28);
      const dy = h + 28 - rise - bankLift * 0.85;
      const rad = Math.max(48, w * (0.075 + (d % 3) * 0.022));
      const domeFade = (1 - rise / (h * 0.28)) * bankEnv;
      if (domeFade <= 0.01) continue;

      const rg = ctx.createRadialGradient(dx, dy, rad * 0.1, dx, dy, rad);
      rg.addColorStop(0, `rgba(255, 255, 255, ${(0.68 * domeFade).toFixed(3)})`);
      rg.addColorStop(0.62, `rgba(255, 232, 240, ${(0.32 * domeFade).toFixed(3)})`);
      rg.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(dx, dy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Midground undulating anime steam columns
  for (let i = 0; i < GEAR2_PLUMES.length; i++) {
    if (GEAR2_PLUMES[i].layer === "mid") {
      drawGear2SteamPlume(ctx, w, h, GEAR2_PLUMES[i], progress, elapsedSec);
    }
  }

  // 5. Crisp rising jet-steam pressure streaks & foreground curling vapor wisps
  for (let i = 0; i < GEAR2_PLUMES.length; i++) {
    if (GEAR2_PLUMES[i].layer === "front") {
      drawGear2SteamPlume(ctx, w, h, GEAR2_PLUMES[i], progress, elapsedSec);
    }
  }

  // Subtle upward hissing vapor filaments (adds that rapid-rise Enies Lobby speed feel)
  const wispEnv = smoothstep(0.04, 0.18, progress) * (1 - smoothstep(0.65, 0.96, progress));
  if (wispEnv > 0.01) {
    ctx.save();
    ctx.lineCap = "round";
    for (let k = 0; k < 14; k++) {
      const x = ((k * 0.073 + 0.03) % 0.96 + 0.02) * w;
      const speed = 640 + (k % 4) * 180;
      const yHead = h + 60 - ((elapsedSec * speed + k * 117) % (h + 240));
      const len = 54 + (k % 3) * 34;
      const sway = Math.sin(elapsedSec * 14 + k * 2.1) * 8;
      ctx.beginPath();
      ctx.moveTo(x, yHead + len);
      ctx.quadraticCurveTo(x + sway, yHead + len * 0.5, x - sway * 0.4, yHead);
      ctx.strokeStyle =
        k % 3 === 0
          ? `rgba(255, 180, 204, ${(0.52 * wispEnv).toFixed(3)})`
          : `rgba(255, 255, 255, ${(0.64 * wispEnv).toFixed(3)})`;
      ctx.lineWidth = k % 2 === 0 ? 3.2 : 1.8;
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ============================================================================
// GEAR 3: BONE BALLOON AIR-PRESSURE PULSE (Synced with whole-page balloon inflate/deflate!)
// ============================================================================

export function renderGear3BalloonPulseFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
  duration: number
) {
  const progress = clamp01(elapsed / duration);
  const cx = w * 0.5;
  const cy = h * 0.5;
  const maxR = Math.hypot(w, h) * 0.56;

  // Keep viewport crystal-clear so the visitor clearly sees EVERY element ballooning & deflating!
  // Beat 1 (0.00 -> 0.54): Dual Bone Balloon air-pump shock rings expanding outward
  if (progress < 0.62) {
    const p1 = clamp01(progress / 0.46);
    const p2 = clamp01((progress - 0.14) / 0.48);

    const scale = Math.max(0.61, Math.min(1.45, Math.min(w, h) / 730));
    const drawPumpRing = (p: number, highlight: string) => {
      if (p <= 0 || p >= 1) return;
      const r = 36 + easeOutCubic(p) * maxR * 0.96;
      const alpha = (1 - smoothstep(0.42, 1.0, p)) * smoothstep(0, 0.12, p);
      if (alpha <= 0.01) return;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.rotate(p * 0.6);
      ctx.lineCap = "round";

      // A narrow white ridge between the two amber bands catches the light.
      const inner = Math.max(0, r - 42 * scale);
      const outer = r + 42 * scale;
      const lens = ctx.createRadialGradient(0, 0, inner, 0, 0, outer);
      lens.addColorStop(0, "#ffc75b00");
      lens.addColorStop(0.28, "#ffd87a35");
      lens.addColorStop(0.415, "#be650637");
      lens.addColorStop(0.48, "#ffc340a6");
      lens.addColorStop(0.51, "#fffef6fc");
      lens.addColorStop(0.57, "#fff1a57a");
      lens.addColorStop(1, "#fff8d800");

      const arc = (radius: number, start: number, end: number, width: number, color: string | CanvasGradient) => {
        ctx.beginPath();
        ctx.arc(0, 0, radius, start, end);
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.stroke();
      };
      arc((inner + outer) / 2, 0, Math.PI * 2, outer - inner, lens);
      arc(r, 0, Math.PI * 2, 1.25 * scale, "#ba6207b3");
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.12;
        arc(r - 4 * scale, a, a + 0.89, 5 * scale, highlight);
        arc(r - 6 * scale, a + 0.06, a + 0.52, 2 * scale, "#fff");
        arc(r + 6 * scale, a + 0.21, a + 0.73, 2 * scale, "#fff");
        arc(r - 14 * scale, a + 0.85, a + 1.31, 1.5 * scale, "#df79067a");
      }
      ctx.restore();
    };

    drawPumpRing(p1, "#ffae1b");
    drawPumpRing(p2, "#fffaf2");
  }

  // Subtle warm amber vignette pulse peaking right at full balloon inflation (~0.48)
  const inflatePeak = Math.sin(clamp01(progress / 0.88) * Math.PI);
  if (inflatePeak > 0.02) {
    const vig = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.28, cx, cy, maxR * 1.15);
    vig.addColorStop(0, "rgba(245, 158, 11, 0)");
    vig.addColorStop(1, `rgba(217, 119, 6, ${(0.14 * inflatePeak).toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  // Beat 2 (0.64 -> 0.96): Playful inward deflation air-hiss streaks as all elements shrink back!
  if (progress > 0.6) {
    const dp = clamp01((progress - 0.6) / 0.36);
    const dAlpha = smoothstep(0, 0.2, dp) * (1 - smoothstep(0.6, 1.0, dp));
    if (dAlpha > 0.01) {
      ctx.save();
      ctx.lineCap = "round";
      const count = 16;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + 0.18;
        // Measure to the viewport edge so both strokes stay visible on narrow screens.
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        const reach = Math.min(cx / Math.abs(dx), cy / Math.abs(dy));
        const rOuter = reach * (0.94 - dp * 0.34);
        const rInner = rOuter - Math.min(w, h) * (0.09 + (i % 3) * 0.03) * (1 - dp * 0.4);
        const width = (i % 2 === 0 ? 3.5 : 2.2) * (1 - dp * 0.35);
        ctx.beginPath();
        ctx.moveTo(cx + dx * rOuter, cy + dy * rOuter);
        ctx.lineTo(cx + dx * rInner, cy + dy * rInner);
        ctx.strokeStyle = `rgba(185, 95, 5, ${dAlpha * 0.34})`;
        ctx.lineWidth = width + 2.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx + dx * rInner - dy * 6, cy + dy * rInner + dx * 6);
        ctx.lineTo(cx + dx * rOuter - dy * 6, cy + dy * rOuter + dx * 6);
        ctx.strokeStyle =
          i % 2 === 0
            ? `rgba(255, 255, 255, ${(0.62 * dAlpha).toFixed(3)})`
            : `rgba(245, 158, 11, ${(0.5 * dAlpha).toFixed(3)})`;
        ctx.lineWidth = width;
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

// ============================================================================
// GEAR 4: INK — cel-shaded smoke, white inner rim and dark outer contour
// ============================================================================

// Load the seamless five-tone tile ahead of the first activation. The solid white
// smoke mask also works while the texture is loading or if it is unavailable.
const g4SmokeTile = typeof Image === "undefined" ? null : new Image();
if (g4SmokeTile) g4SmokeTile.src = "/images/gear4-ink.webp";

interface G4Buffers {
  w: number;
  h: number;
  workScale: number;
  workCtx: CanvasRenderingContext2D;
  maskCtx: CanvasRenderingContext2D;
  bloomCtx: CanvasRenderingContext2D;
  glowCtx: CanvasRenderingContext2D;
  pattern: CanvasPattern | null;
}

let cachedG4Buffers: G4Buffers | null = null;

function getG4Buffers(w: number, h: number, portrait: number, workScale: number): G4Buffers | null {
  if (typeof document === "undefined") return null;
  if (
    !cachedG4Buffers ||
    cachedG4Buffers.w !== w ||
    cachedG4Buffers.h !== h ||
    cachedG4Buffers.workScale !== workScale
  ) {
    const bw = Math.max(1, Math.round(w * workScale));
    const bh = Math.max(1, Math.round(h * workScale));
    const makeLayer = (scale: number) => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bw * scale));
      canvas.height = Math.max(1, Math.round(bh * scale));
      return canvas.getContext("2d");
    };
    const workCtx = makeLayer(1);
    const maskCtx = makeLayer(0.36);
    const bloomCtx = makeLayer(0.36);
    const glowCtx = makeLayer(0.36);
    if (!workCtx || !maskCtx || !bloomCtx || !glowCtx) return null;
    cachedG4Buffers = { w, h, workScale, workCtx, maskCtx, bloomCtx, glowCtx, pattern: null };
  }

  const buffers = cachedG4Buffers;
  if (!buffers.pattern && g4SmokeTile?.complete && g4SmokeTile.naturalWidth) {
    // Preserve the original tile density up to the 1280px reference width.
    const scale = (1 - 0.42 * portrait) * buffers.workScale * Math.max(1, w / 1280);
    // Scaled once here: a pattern straight from the image is resampled on every fill.
    const tile = document.createElement("canvas");
    tile.width = Math.max(1, Math.round(g4SmokeTile.naturalWidth * scale));
    tile.height = Math.max(1, Math.round(g4SmokeTile.naturalHeight * scale));
    const tileCtx = tile.getContext("2d");
    if (tileCtx) {
      tileCtx.imageSmoothingQuality = "high";
      tileCtx.drawImage(g4SmokeTile, 0, 0, tile.width, tile.height);
      buffers.pattern = buffers.workCtx.createPattern(tile, "repeat");
    }
  }
  return buffers;
}

interface TracePt {
  x: number; // normalized [-1..1] around viewport center (left half; mirrored across x = 0)
  y: number; // normalized [-1..1] around viewport center
}

/**
 * Evaluates a smooth Catmull-Rom spline along `pts` at parameter `u ∈ [0, 1]`.
 */
function sampleCatmullRom(pts: TracePt[], u: number): TracePt {
  const n = pts.length;
  if (n === 0) return { x: 0, y: 0 };
  if (n === 1) return pts[0];
  const scaled = clamp01(u) * (n - 1);
  const i1 = Math.min(n - 2, Math.floor(scaled));
  const t = scaled - i1;

  const p0 = pts[Math.max(0, i1 - 1)];
  const p1 = pts[i1];
  const p2 = pts[Math.min(n - 1, i1 + 1)];
  const p3 = pts[Math.min(n - 1, i1 + 2)];

  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

// ============================================================================
// EXACT SYMMETRICAL GEAR 4 SILHOUETTE GEOMETRY (LEFT HALF, MIRRORED TO RIGHT)
// Carved out of the billowing white smoke via destination-out so the white
// forms the exact attached-picture clouds, spiral eyes, channels & razor tips!
// ============================================================================

// Segment 1: Far-left lower edge sweeping down-inward to the razor-sharp horizontal white horn tip
const G4_LOWER_WING_ARC: TracePt[] = [
  { x: -1.16, y: 0.04 },
  { x: -1.00, y: 0.17 },
  { x: -0.87, y: 0.39 },
  { x: -0.71, y: 0.58 },
  { x: -0.53, y: 0.70 },
  { x: -0.37, y: 0.745 },
  { x: -0.275, y: 0.738 }, // Razor-sharp inward-pointing white crescent tip!
];

// Segment 2: Upper wall of the white crescent channel wrapping around the chunky rounded lower thumb-lobe
// and rising seamlessly into the torso shoulder, pinched hourglass neck, and top-center collar bulb
const G4_LOBE_TO_NECK_ARC: TracePt[] = [
  { x: -0.275, y: 0.738 }, // Sharp tip corner (joins G4_LOWER_WING_ARC cleanly)
  { x: -0.42, y: 0.68 },
  { x: -0.56, y: 0.57 },
  { x: -0.66, y: 0.42 },
  { x: -0.705, y: 0.26 }, // Outer wall of chunky lower thumb-lobe
  { x: -0.675, y: 0.155 },// Plump rounded top-left cap of thumb-lobe
  { x: -0.595, y: 0.15 }, // Rounded top-right cap of thumb-lobe
  { x: -0.545, y: 0.27 }, // Smooth inner slope of thumb-lobe
  { x: -0.495, y: 0.365 },// Soft rounded glowing white bay between thumb-lobe & chest
  { x: -0.435, y: 0.355 },// Smoothly curves up into chest side wall (no sharp notch)
  { x: -0.395, y: 0.20 }, // Chest side wall
  { x: -0.365, y: 0.05 }, // Upper shoulder transition
  { x: -0.305, y: -0.10 },// Upper chest curve
  { x: -0.22, y: -0.26 }, // Collarbone taper
  { x: -0.135, y: -0.43 },// Lower hourglass neck
  { x: -0.095, y: -0.60 },// Narrowest hourglass neck pinch (between the two white spiral eyes!)
  { x: -0.145, y: -0.78 },// Upper collar flare
  { x: -0.215, y: -0.94 },// Top-center bulb edge
  { x: -0.235, y: -1.32 },// Exits cleanly above top edge
];

// Twin Iconic Inward-Curling Spiral Horns (flared root -> graceful arch -> tight droplet tip)
const G4_SPIRAL_HORN: TracePt[] = [
  { x: -0.15, y: -0.23 },  // Anchored cleanly inside upper chest
  { x: -0.26, y: -0.28 },  // Sweeps left-up under the white spiral eye
  { x: -0.35, y: -0.40 },  // Outer lower-left curve
  { x: -0.385, y: -0.55 }, // Outer belly of spiral
  { x: -0.345, y: -0.71 }, // Upper-left arch
  { x: -0.245, y: -0.765 },// Top crest of spiral arch
  { x: -0.165, y: -0.69 }, // Curls back inward-down toward the hourglass neck
  { x: -0.18, y: -0.58 },  // Inner curl tightening
  { x: -0.238, y: -0.55 }, // Iconic One Piece round droplet center inside the bright white eye!
];

// Outer Long Graceful Sweeping Flame-Tendril (slicing through upper-left white cloud to top-left corner)
const G4_OUTER_TENDRIL: TracePt[] = [
  { x: -0.34, y: 0.14 },
  { x: -0.53, y: 0.00 },
  { x: -0.71, y: -0.18 },
  { x: -0.84, y: -0.42 },
  { x: -0.90, y: -0.70 },
  { x: -0.91, y: -0.98 },
  { x: -0.90, y: -1.36 },
];

// Inner Tall Wavy Flame-Tendril (rising beside the spiral horn to ~24% from left edge)
const G4_INNER_TENDRIL: TracePt[] = [
  { x: -0.32, y: 0.00 },
  { x: -0.46, y: -0.15 },
  { x: -0.55, y: -0.36 },
  { x: -0.585, y: -0.60 },
  { x: -0.555, y: -0.84 },
  { x: -0.525, y: -1.06 },
  { x: -0.515, y: -1.36 },
];

// Sweeping Entrance Smoke Curl Paths (frames 0:01–0:04 whipping smoky-white hook arcs!)
const G4_SWEEP_UPPER_CURL: TracePt[] = [
  { x: -1.18, y: -0.98 },
  { x: -0.82, y: -0.62 },
  { x: -0.48, y: -0.34 },
  { x: -0.24, y: -0.46 },
  { x: -0.20, y: -0.68 },
  { x: -0.38, y: -0.76 },
];

const G4_SWEEP_LOWER_HOOK: TracePt[] = [
  { x: -1.20, y: 0.08 },
  { x: -0.92, y: 0.34 },
  { x: -0.70, y: 0.56 },
  { x: -0.48, y: 0.70 },
  { x: -0.275, y: 0.735 },
];

// Reusable scratch buffers for zero-GC ribbon building
const G4_RIBBON_STEPS = 108;
const g4Px = new Float32Array(G4_RIBBON_STEPS + 1);
const g4Py = new Float32Array(G4_RIBBON_STEPS + 1);
const g4Lx = new Float32Array(G4_RIBBON_STEPS + 1);
const g4Ly = new Float32Array(G4_RIBBON_STEPS + 1);
const g4Rx = new Float32Array(G4_RIBBON_STEPS + 1);
const g4Ry = new Float32Array(G4_RIBBON_STEPS + 1);

interface G4FrameLayout {
  cx: number;
  cy: number;
  sx: number; // horizontal half-extent in canvas coords
  sy: number; // vertical half-extent in canvas coords
  portrait: number; // blend from the wide composition to a phone close-up
  partOffsetX: number; // horizontal parting slide on exit (> 0 shifts each half outward)
  partOffsetY: number; // upward drift on exit
  tipRetract: number; // 0 = full razor tip, 1 = retracted outward during early entry
  tendrilGrow: number; // 0..1 tendril upward slice progress
  spiralGrow: number; // 0..1 twin spiral uncurl progress
  waveTime: number; // elapsed seconds for gentle organic heat ripple
}

function mapG4Pt(
  nx: number,
  ny: number,
  side: -1 | 1,
  layout: G4FrameLayout,
  out: { x: number; y: number }
) {
  // Stored left-half coordinates have nx <= 0; `-nx` is the positive distance from center.
  // side = -1 maps to the LEFT half (pushed further left by partOffsetX on exit);
  // side = +1 maps to the RIGHT half (pushed further right by partOffsetX on exit).
  if (layout.portrait > 0) {
    // Open the upper spirals out to the edges. Sweep the lower crescents
    // back in so the wider framing still shows their curved tips.
    const arc = smoothstep(0.02, 0.65, ny);
    const curl = smoothstep(0.1, 0.55, -ny);
    nx *= 1 + layout.portrait * (0.10 * curl - 0.33 * arc);
    ny += layout.portrait * 0.09 * curl;
  }
  out.x = layout.cx + (-nx * layout.sx + layout.partOffsetX) * side;
  out.y = layout.cy + ny * layout.sy + layout.partOffsetY;
}

/**
 * Traces the main symmetrical Gear 4 cutout body (sweeping lower basin + chunky lower
 * thumb-lobes + shoulder + pinched hourglass neck + top collar bulb) as one closed path.
 * When `halfSign` is provided during exit parting, each side splits cleanly outward.
 */
function traceG4MainBodyPath(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  layout: G4FrameLayout
) {
  const lowerSamples = 68;
  const upperSamples = 152;
  const tmp = { x: 0, y: 0 };

  const emitSide = (sign: -1 | 1, reverse: boolean) => {
    // Interpolate the razor white tip smoothly inward during early entry
    const tipPull = layout.tipRetract;

    const sampleLower = (i: number) => {
      const u = i / lowerSamples;
      const pt = sampleCatmullRom(G4_LOWER_WING_ARC, u);
      const pullWeight = smoothstep(0.35, 1.0, u) * tipPull;
      const nx = pt.x - pullWeight * 0.42;
      // Give the bottom edge a deeper bow while keeping its sharp tip fixed.
      const bow = layout.portrait * 0.075 * Math.sin(Math.PI * u) ** 2;
      const ny = pt.y - pullWeight * 0.22 + bow;
      mapG4Pt(nx, ny, sign, layout, tmp);
    };

    const sampleUpper = (i: number) => {
      const u = i / upperSamples;
      const pt = sampleCatmullRom(G4_LOBE_TO_NECK_ARC, u);
      const pullWeight = (1 - smoothstep(0.0, 0.28, u)) * tipPull;
      const nx = pt.x - pullWeight * 0.42;
      // Thicken only the crescent, leaving the shoulder and neck unchanged.
      const bow = layout.portrait * 0.04 * Math.sin(Math.PI * Math.min(1, u * 5)) ** 2;
      const ny = pt.y - pullWeight * 0.22 - bow;
      mapG4Pt(nx, ny, sign, layout, tmp);
    };

    if (!reverse) {
      // Far bottom-left anchor -> far left wing -> razor tip -> lobe -> neck -> top edge
      ctx.moveTo(-w * 0.25, h * 1.25);
      sampleLower(0);
      ctx.lineTo(tmp.x, tmp.y);
      for (let i = 1; i <= lowerSamples; i++) {
        sampleLower(i);
        ctx.lineTo(tmp.x, tmp.y);
      }
      // Sharp anime corner right at the razor white tip!
      for (let i = 1; i <= upperSamples; i++) {
        sampleUpper(i);
        ctx.lineTo(tmp.x, tmp.y);
      }
    } else {
      // Right side in reverse: top edge -> neck -> lobe -> razor tip -> far right wing -> far bottom-right
      for (let i = upperSamples; i >= 0; i--) {
        sampleUpper(i);
        ctx.lineTo(tmp.x, tmp.y);
      }
      for (let i = lowerSamples - 1; i >= 0; i--) {
        sampleLower(i);
        ctx.lineTo(tmp.x, tmp.y);
      }
      ctx.lineTo(w * 1.25, h * 1.25);
    }
  };

  ctx.beginPath();
  emitSide(-1, false);
  emitSide(1, true);
  ctx.closePath();
}

/**
 * Traces a single tapered curved ribbon path (used for the 4 tall rising tendrils
 * and the twin inward-curling spiral horns) into `ctx.beginPath()`.
 */
function traceG4TaperedAppendagePath(
  ctx: CanvasRenderingContext2D,
  pts: TracePt[],
  sign: -1 | 1,
  layout: G4FrameLayout,
  grow: number,
  baseHalfW: number,
  tipHalfW: number,
  waveAmp: number,
  wavePhase: number,
  dropletTipRadius: number
) {
  if (grow <= 0.02) return false;
  const steps = Math.max(10, Math.round(grow * G4_RIBBON_STEPS));
  const tmp = { x: 0, y: 0 };

  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * grow;
    const pt = sampleCatmullRom(pts, u);
    // Gentle upward-traveling anime steam ripple along tendrils (zero at anchored root)
    const ripple =
      waveAmp > 0
        ? Math.sin(u * 4.8 - layout.waveTime * 7.8 + wavePhase) *
          waveAmp *
          smoothstep(0.14, 0.72, u)
        : 0;
    mapG4Pt(pt.x + ripple, pt.y, sign, layout, tmp);
    g4Px[i] = tmp.x;
    g4Py[i] = tmp.y;
  }

  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * grow;
    const prev = Math.max(0, i - 1);
    const next = Math.min(steps, i + 1);
    const tx = g4Px[next] - g4Px[prev];
    const ty = g4Py[next] - g4Py[prev];
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;

    // Smooth calligraphic flare at root -> sleek ribbon -> graceful tip (or spiral droplet swell)
    const rootFlare = 1 + (1 - smoothstep(0.0, 0.24, u)) * 0.55;
    const taper = baseHalfW * (1 - u * 0.72) + tipHalfW * u;
    const dropletSwell =
      dropletTipRadius > 0 ? smoothstep(0.84, 1.0, u) * dropletTipRadius * 0.45 : 0;
    const hw = taper * rootFlare + dropletSwell;

    g4Lx[i] = g4Px[i] + nx * hw;
    g4Ly[i] = g4Py[i] + ny * hw;
    g4Rx[i] = g4Px[i] - nx * hw;
    g4Ry[i] = g4Py[i] - ny * hw;
  }

  ctx.beginPath();
  ctx.moveTo(g4Lx[0], g4Ly[0]);
  for (let i = 1; i <= steps; i++) {
    ctx.lineTo(g4Lx[i], g4Ly[i]);
  }
  // Smooth rounded tip cap
  ctx.quadraticCurveTo(
    g4Px[steps] + (g4Px[steps] - g4Px[steps - 1]) * 0.8,
    g4Py[steps] + (g4Py[steps] - g4Py[steps - 1]) * 0.8,
    g4Rx[steps],
    g4Ry[steps]
  );
  for (let i = steps - 1; i >= 0; i--) {
    ctx.lineTo(g4Rx[i], g4Ry[i]);
  }
  ctx.closePath();
  return true;
}

/**
 * Helper to either fill (for destination-out carving) or stroke (for blazing inner/outer
 * white anime glow) every part of the symmetrical Gear 4 Boundman silhouette.
 */
function renderG4SilhouetteParts(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  layout: G4FrameLayout,
  mode: "fill" | "stroke"
) {
  const unit = Math.min(layout.sx, layout.sy) * (1 + 0.42 * layout.portrait);
  const sides: Array<-1 | 1> = [-1, 1];

  // 1. Main sweeping lower basin + chunky thumb-lobes + hourglass neck + top bulb
  traceG4MainBodyPath(ctx, w, h, layout);
  if (mode === "fill") ctx.fill();
  else ctx.stroke();

  for (const sign of sides) {
    // 2. Outer long graceful sweeping S-tendril (slender anime flame wisp)
    if (
      traceG4TaperedAppendagePath(
        ctx,
        G4_OUTER_TENDRIL,
        sign,
        layout,
        layout.tendrilGrow,
        unit * 0.036,
        unit * 0.010,
        0.011,
        0.0,
        0
      )
    ) {
      if (mode === "fill") ctx.fill();
      else ctx.stroke();
    }

    // 3. Inner tall wavy S-tendril
    if (
      traceG4TaperedAppendagePath(
        ctx,
        G4_INNER_TENDRIL,
        sign,
        layout,
        layout.tendrilGrow,
        unit * 0.029,
        unit * 0.0085,
        0.010,
        1.5,
        0
      )
    ) {
      if (mode === "fill") ctx.fill();
      else ctx.stroke();
    }

    // 4. Iconic twin inward-curling spiral horn + plump One Piece droplet tip
    if (
      traceG4TaperedAppendagePath(
        ctx,
        G4_SPIRAL_HORN,
        sign,
        layout,
        layout.spiralGrow,
        unit * 0.029,
        unit * 0.017,
        0.004,
        2.8,
        unit * 0.028
      )
    ) {
      if (mode === "fill") ctx.fill();
      else ctx.stroke();

      // Crisp plump round spiral droplet right inside the bright glowing circular white eye!
      if (layout.spiralGrow > 0.72) {
        const dropScale = easeOutCubic(clamp01((layout.spiralGrow - 0.72) / 0.28));
        const tipPt = sampleCatmullRom(G4_SPIRAL_HORN, layout.spiralGrow);
        const out = { x: 0, y: 0 };
        mapG4Pt(tipPt.x, tipPt.y, sign, layout, out);
        ctx.beginPath();
        ctx.arc(out.x, out.y, unit * 0.042 * dropScale, 0, Math.PI * 2);
        if (mode === "fill") ctx.fill();
        else ctx.stroke();
      }
    }
  }
}

/**
 * Draws a razor-tapered calligraphic anime smoke tongue (thick billowing tail -> sharp curved tip)
 * for the sweeping entrance curls (echoing frames 0:01–0:04 of the video).
 */
function fillTaperedEntranceSweep(
  sctx: CanvasRenderingContext2D,
  pts: TracePt[],
  sign: -1 | 1,
  layout: G4FrameLayout,
  whipFrac: number,
  baseHalfW: number
) {
  if (whipFrac <= 0.02) return;
  const steps = Math.max(10, Math.round(whipFrac * 30));
  const tmp = { x: 0, y: 0 };

  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * whipFrac;
    const pt = sampleCatmullRom(pts, u);
    mapG4Pt(pt.x, pt.y, sign, layout, tmp);
    g4Px[i] = tmp.x;
    g4Py[i] = tmp.y;
  }

  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = thick incoming root, 1 = razor-sharp whipping tip!
    const prev = Math.max(0, i - 1);
    const next = Math.min(steps, i + 1);
    const tx = g4Px[next] - g4Px[prev];
    const ty = g4Py[next] - g4Py[prev];
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;

    // Thick flowing base -> dramatic curved swell -> razor-sharp anime flame tip!
    const tipTaper = Math.pow(1 - t, 0.78);
    const swell = 0.85 + 0.35 * Math.sin(t * Math.PI * 0.85);
    const hw = baseHalfW * tipTaper * swell;

    g4Lx[i] = g4Px[i] + nx * hw;
    g4Ly[i] = g4Py[i] + ny * hw;
    g4Rx[i] = g4Px[i] - nx * hw;
    g4Ry[i] = g4Py[i] - ny * hw;
  }

  sctx.beginPath();
  sctx.moveTo(g4Lx[0], g4Ly[0]);
  for (let i = 1; i <= steps; i++) {
    sctx.lineTo(g4Lx[i], g4Ly[i]);
  }
  sctx.lineTo(g4Px[steps], g4Py[steps]);
  for (let i = steps - 1; i >= 0; i--) {
    sctx.lineTo(g4Rx[i], g4Ry[i]);
  }
  sctx.closePath();
  sctx.fill();
}

/**
 * Draws the sweeping white-smoke entrance curls (echoing frames 0:01–0:04 of the video)
 * that whip inward as razor-sharp smoky-white hooks and rapidly billow out into the full wings.
 */
function fillG4WhiteSmokeEnvelope(
  sctx: CanvasRenderingContext2D,
  bw: number,
  bh: number,
  layout: G4FrameLayout,
  rawEntryP: number
) {
  sctx.fillStyle = "#FFFFFF";

  // Once rawEntryP reaches 0.96+, the upper/outer smoke wings fully fill the frame
  if (rawEntryP >= 0.96) {
    sctx.fillRect(0, 0, bw, bh);
    return;
  }

  const maxDim = Math.hypot(bw, bh);
  const sides: Array<-1 | 1> = [-1, 1];
  const tmp = { x: 0, y: 0 };

  // Beat 1a (0.00 -> 0.56): Razor-sharp smoky-white curved hook tongues whip inward!
  // Beat 1b (0.34 -> 0.96): Ribbons rapidly billow & swell outward into giant smoke clouds!
  const whipFrac = easeOutCubic(clamp01(rawEntryP / 0.56));
  const swellFrac = smoothstep(0.32, 0.96, rawEntryP);
  const upperHalfW = maxDim * (0.044 + layout.portrait * 0.024 + swellFrac * swellFrac * 0.44);
  const lowerHalfW = maxDim * (0.036 + layout.portrait * 0.024 + swellFrac * swellFrac * 0.34);

  for (const sign of sides) {
    // Upper sweeping razor-tipped spiral-curl tongue whipping from top-outer corner
    fillTaperedEntranceSweep(sctx, G4_SWEEP_UPPER_CURL, sign, layout, whipFrac, upperHalfW);

    // Lower sweeping razor-tipped crescent-hook tongue slicing down along the wing
    const lFrac = easeOutCubic(clamp01((rawEntryP - 0.08) / 0.56));
    if (lFrac > 0.02) {
      fillTaperedEntranceSweep(sctx, G4_SWEEP_LOWER_HOOK, sign, layout, lFrac, lowerHalfW);
    }

    // Expanding billowing smoke cloud dome fusing the curls into the upper-left & upper-right sky
    if (swellFrac > 0.12) {
      const domeP = clamp01((swellFrac - 0.12) / 0.88);
      mapG4Pt(-0.66, -0.44, sign, layout, tmp);
      sctx.beginPath();
      sctx.arc(tmp.x, tmp.y, maxDim * (0.08 + domeP * domeP * 1.05), 0, Math.PI * 2);
      sctx.fill();
    }
  }
}

// All ambient and release puffs share a single soft gradient.
let g4Puff: HTMLCanvasElement | null = null;
function drawG4BurstSteamPuff(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rad: number,
  alpha: number
) {
  if (alpha <= 0.008 || rad <= 2) return;
  if (!g4Puff) {
    const puff = document.createElement("canvas");
    puff.width = puff.height = 128;
    const c = puff.getContext("2d");
    if (!c) return;
    const g = c.createRadialGradient(64, 64, 3.2, 64, 64, 64);
    g.addColorStop(0, "rgba(255, 255, 255, 0.78)");
    g.addColorStop(0.48, "rgba(232, 234, 252, 0.44)");
    g.addColorStop(0.8, "rgba(196, 198, 236, 0.14)");
    g.addColorStop(1, "rgba(196, 198, 236, 0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    g4Puff = puff;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(g4Puff, x - rad, y - rad, 2 * rad, 2 * rad);
  ctx.restore();
}

/**
 * Draws a gentle, curling anime steam wisp rising off the Gear 4 white-smoke contours
 * so the formation feels actively pressurized and billowing without obscuring the silhouette.
 */
function drawG4RisingSteamWisp(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  height: number,
  baseHalfW: number,
  swayAmp: number,
  phase: number,
  elapsedSec: number,
  alpha: number
) {
  if (alpha <= 0.008 || height <= 8) return;
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps; // 0 = base, 1 = rising tip
    const y = y0 - u * height;
    const x =
      x0 +
      Math.sin(u * 4.4 - elapsedSec * 6.8 + phase) * swayAmp * (0.35 + u * 0.85);
    const bulge = 0.7 + 0.3 * Math.sin(u * 7.2 - elapsedSec * 5.2 + phase);
    const hw = baseHalfW * bulge * smoothstep(1.0, 0.2, u) * smoothstep(0.0, 0.18, u);
    g4Lx[i] = x - hw;
    g4Ly[i] = y;
    g4Rx[i] = x + hw;
    g4Ry[i] = y;
  }

  traceSmoothRibbon(ctx, g4Lx, g4Ly, g4Rx, g4Ry, steps + 1);
  const grad = ctx.createLinearGradient(0, y0, 0, y0 - height);
  grad.addColorStop(0, `rgba(255, 255, 255, ${(0.04 * alpha).toFixed(3)})`);
  grad.addColorStop(0.28, `rgba(255, 255, 255, ${(0.58 * alpha).toFixed(3)})`);
  grad.addColorStop(0.72, `rgba(230, 234, 248, ${(0.34 * alpha).toFixed(3)})`);
  grad.addColorStop(1, "rgba(230, 234, 248, 0)");
  ctx.fillStyle = grad;
  ctx.fill();
}

function drawG4Contour(
  ctx: CanvasRenderingContext2D,
  mask: HTMLCanvasElement,
  offset: number
) {
  ctx.drawImage(mask, 0, offset);
  ctx.drawImage(mask, 0, -offset);
  ctx.drawImage(mask, -offset, 0);
  ctx.drawImage(mask, offset, 0);
}

export function renderGear4TransformationFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
  duration: number,
  renderScale: number
) {
  const progress = clamp01(elapsed / duration);
  const elapsedSec = elapsed / 1000;
  const cx = w * 0.5;
  const cy = h * 0.52;
  const minDim = Math.min(w, h);

  // ==========================================================================
  // TIMELINE CHOREOGRAPHY (1520ms total, 60fps):
  //   0.00 -> 0.30 : Sweeping smoky-white hook-curls whip across & swell into wings
  //   0.14 -> 0.42 : Symmetrical Gear 4 spirals, tendrils & sharp tips carve outward
  //   0.30 -> 0.74 : HERO REFERENCE FRAME — Smooth camera pull-back (1.14 -> 0.98),
  //                  drifting cel-shaded clouds framed by white rims and dark ink
  //                  with heat-ripple tendrils over the violet Haki backdrop
  //   0.66 -> 0.78 : Boundman Haki pressure lock + crimson-white rim flare
  //   0.74 -> 1.00 : White smoke parts wide outward + pale-lavender radial steam burst
  // ==========================================================================

  const rawEntryP = clamp01(progress / 0.34);
  const exitRaw = clamp01((progress - 0.74) / 0.26);
  const exitEase = exitRaw * exitRaw;

  // Dramatic anime camera pull-back during the hero hold (0:05 -> 0:06), then burst push-out!
  const pullBackT = smoothstep(0.22, 0.74, progress);
  const zoom = 1.16 - pullBackT * 0.18 + exitEase * 0.40;

  // Crop the outside wings on phones. Frame the twin curls at full height
  // and keep their centers in view even at the closest point of the pullback.
  const portrait = smoothstep(1, 1.75, h / Math.max(1, w));
  const sx = w * (0.5 + 0.36 * portrait) * zoom;
  const sy = h * 0.5 * zoom;

  const layout: G4FrameLayout = {
    cx,
    cy,
    sx,
    sy,
    portrait,
    partOffsetX: exitEase * w * 0.32,
    partOffsetY: -exitEase * h * 0.12,
    tipRetract: 1 - easeOutCubic(clamp01((progress - 0.12) / 0.26)),
    tendrilGrow: easeOutCubic(clamp01((progress - 0.15) / 0.28)),
    spiralGrow: easeOutCubic(clamp01((progress - 0.12) / 0.30)),
    waveTime: elapsedSec,
  };

  // Visibility & intensity envelopes
  const backdropIn = smoothstep(0.0, 0.14, progress);
  const backdropOut = 1 - smoothstep(0.70, 0.90, progress);
  const backdropEnv = backdropIn * backdropOut;

  const smokeIn = smoothstep(0.0, 0.06, progress);
  const smokeOut = 1 - smoothstep(0.78, 0.99, progress);
  const smokeEnv = smokeIn * smokeOut;

  // Brief Boundman crimson-white lock pulse right before the steam parts (echoing 0:06 -> 0:07)
  const lockPulse =
    smoothstep(0.64, 0.73, progress) * (1 - smoothstep(0.75, 0.86, progress));

  // --------------------------------------------------------------------------
  // 1. TRANSLUCENT VIOLET-INDIGO HAKI SCREEN BACKDROP (makes white pop on Light & Dark!)
  //    Keeps the live portfolio visible underneath while echoing the anime's deep purple.
  // --------------------------------------------------------------------------
  if (backdropEnv > 0.008) {
    const vig = ctx.createRadialGradient(
      cx,
      cy + h * 0.06,
      minDim * 0.06,
      cx,
      cy,
      Math.hypot(w, h) * 0.68
    );
    // Rich translucent royal-violet center -> deeper Haki indigo edges
    vig.addColorStop(0, `rgba(94, 68, 196, ${(0.52 * backdropEnv).toFixed(3)})`);
    vig.addColorStop(0.55, `rgba(72, 50, 166, ${(0.64 * backdropEnv).toFixed(3)})`);
    vig.addColorStop(1, `rgba(42, 26, 112, ${(0.76 * backdropEnv).toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  // --------------------------------------------------------------------------
  // Darken the violet underlay to separate it from the light smoke.
  ctx.save();
  ctx.globalAlpha = backdropEnv * (0.67 + portrait * 0.19);
  ctx.fillStyle = "#1b1232";
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // 1b. SOFT AMBIENT BILLOWING STEAM CLOUDS BEHIND THE WHITE SILHOUETTE
  //     Adds atmospheric anime smoke depth rising along the lower & side edges.
  // --------------------------------------------------------------------------
  const ambientSmokeEnv =
    smoothstep(0.06, 0.24, progress) * (1 - smoothstep(0.74, 0.96, progress));
  if (ambientSmokeEnv > 0.01) {
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const idx = Math.floor(i / 2);
      const cycle = (elapsedSec * (0.48 + (idx % 3) * 0.14) + idx * 0.23) % 1;
      const px =
        cx +
        side * w * (0.12 + idx * 0.095) +
        Math.sin(elapsedSec * 2.6 + i * 1.4) * Math.min(28, w * 0.025);
      const py = h * (0.98 - cycle * 0.56 - (idx % 2) * 0.12);
      const rad = minDim * (0.14 + (idx % 3) * 0.042) * (0.85 + cycle * 0.35);
      const life = smoothstep(0.0, 0.22, cycle) * (1 - smoothstep(0.62, 1.0, cycle));
      drawG4BurstSteamPuff(ctx, px, py, rad, ambientSmokeEnv * life * 0.42);
    }
  }

  // --------------------------------------------------------------------------
  // Both the white rim and the ink outline follow the same merged silhouette.
  const bufs = smokeEnv > 0.008 ? getG4Buffers(w, h, portrait, renderScale) : null;
  if (bufs) {
    const { workCtx: sctx, maskCtx: mctx, bloomCtx: bctx, glowCtx, workScale: bScale, pattern } = bufs;
    const workCanvas = sctx.canvas;
    const maskCanvas = mctx.canvas;
    const bloomCanvas = bctx.canvas;
    const lowW = maskCanvas.width;
    const lowH = maskCanvas.height;
    const bw = workCanvas.width;
    const bh = workCanvas.height;

    const bLayout: G4FrameLayout = {
      ...layout,
      cx: layout.cx * bScale,
      cy: layout.cy * bScale,
      sx: layout.sx * bScale,
      sy: layout.sy * bScale,
      partOffsetX: layout.partOffsetX * bScale,
      partOffsetY: layout.partOffsetY * bScale,
    };

    // 2a. Build merged crisp white smoke alpha mask
    sctx.save();
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, bw, bh);
    sctx.globalCompositeOperation = "source-over";
    fillG4WhiteSmokeEnvelope(sctx, bw, bh, bLayout, rawEntryP);

    if (progress > 0.10) {
      sctx.globalCompositeOperation = "destination-out";
      sctx.fillStyle = "#000000";
      renderG4SilhouetteParts(sctx, bw, bh, bLayout, "fill");
    }

    // 2b. Capture exact merged masks at 0.36x resolution for silky zero-seam Gaussian glows!
    //     - bloomCanvas: exact merged white-smoke shape (solid #FFFFFF) for OUTER radiant bloom
    //     - maskCanvas: exact inverted merged cutout (solid #FFFFFF) for INNER blazing white rim
    bctx.save();
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.clearRect(0, 0, lowW, lowH);
    bctx.globalCompositeOperation = "source-over";
    bctx.drawImage(workCanvas, 0, 0, lowW, lowH);
    bctx.restore();

    mctx.save();
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.clearRect(0, 0, lowW, lowH);
    mctx.globalCompositeOperation = "source-over";
    mctx.fillStyle = "#FFFFFF";
    mctx.fillRect(0, 0, lowW, lowH);
    mctx.globalCompositeOperation = "destination-out";
    mctx.drawImage(workCanvas, 0, 0, lowW, lowH);
    mctx.restore();

    // Keep both drifting layers inside the shared smoke silhouette.
    sctx.globalCompositeOperation = "source-atop";
    if (pattern) {
      // Layer 1: Primary billowing charcoal/silver smoke drifting smoothly upward
      const driftX1 = Math.sin(elapsedSec * 1.9) * 44 * bScale;
      const driftY1 = -elapsedSec * 175 * bScale;
      sctx.save();
      sctx.globalAlpha = 0.96;
      sctx.translate(driftX1, driftY1);
      sctx.fillStyle = pattern;
      sctx.fillRect(-driftX1, -driftY1, bw, bh);
      sctx.restore();

      // A faint, larger second layer moves against the primary drift.
      const driftX2 = -Math.sin(elapsedSec * 1.4 + 1.1) * 52 * bScale;
      const driftY2 = -elapsedSec * 96 * bScale;
      sctx.save();
      sctx.globalAlpha = 0.08;
      sctx.translate(driftX2, driftY2);
      sctx.scale(1.36, 1.36);
      sctx.fillStyle = pattern;
      sctx.fillRect(-driftX2 / 1.36, -driftY2 / 1.36, bw / 1.36, bh / 1.36);
      sctx.restore();
    }

    // Keep all blur passes at mask size, including the shadow fallback.
    const maskScale = lowW / w;
    const innerWidePx = Math.max(10, minDim * 0.015) * maskScale;
    const innerTightPx = Math.max(4, minDim * 0.005) * maskScale;
    const supportsFilter = typeof glowCtx.filter === "string";
    glowCtx.clearRect(0, 0, lowW, lowH);
    glowCtx.save();
    if (supportsFilter) {
      glowCtx.filter = `blur(${innerWidePx}px)`;
      glowCtx.globalAlpha = 0.96;
      glowCtx.drawImage(maskCanvas, 0, 0);
      glowCtx.filter = `blur(${innerTightPx}px)`;
      glowCtx.globalAlpha = 1;
      glowCtx.drawImage(maskCanvas, 0, 0);
      glowCtx.drawImage(maskCanvas, 0, 0);
    } else {
      glowCtx.shadowColor = "#FFFFFF";
      glowCtx.shadowBlur = innerWidePx;
      glowCtx.drawImage(maskCanvas, 0, 0);
      glowCtx.shadowBlur = innerTightPx;
      glowCtx.drawImage(maskCanvas, 0, 0);
    }
    glowCtx.restore();

    // Offset the inverse mask inside the smoke so the rim follows all the
    // spiral joins without drawing outlines across overlapping shapes.
    const rim = Math.max(1, minDim * bScale * (0.008 + portrait * 0.006));
    drawG4Contour(glowCtx, maskCanvas, rim * lowW / bw);
    sctx.drawImage(glowCtx.canvas, 0, 0, bw, bh);

    // Brighten the white smoke smoothly during the peak Haki lock flash
    if (lockPulse > 0.02) {
      sctx.fillStyle = `rgba(255, 255, 255, ${(0.32 * lockPulse).toFixed(3)})`;
      sctx.fillRect(0, 0, bw, bh);
    }

    sctx.restore();

    // ------------------------------------------------------------------------
    // 3. Composite the light and ink around the smoke.
    // ------------------------------------------------------------------------
    const outerWidePx = Math.max(10, minDim * 0.03) * maskScale;
    const outerTightPx = Math.max(4, minDim * 0.01) * maskScale;

    // Merge the short crimson flash and white haze before scaling to the screen.
    glowCtx.clearRect(0, 0, lowW, lowH);
    if (lockPulse > 0.06) {
      glowCtx.save();
      glowCtx.globalAlpha = lockPulse * 0.55;
      glowCtx.shadowColor = "rgba(239, 68, 68, 0.95)";
      glowCtx.shadowBlur = Math.max(14, minDim * 0.04) * maskScale;
      glowCtx.drawImage(bloomCanvas, 0, 0);
      glowCtx.restore();
    }

    glowCtx.save();
    if (supportsFilter) {
      glowCtx.filter = `blur(${outerWidePx}px)`;
      glowCtx.globalAlpha = 0.02;
      glowCtx.drawImage(bloomCanvas, 0, 0);
      glowCtx.filter = `blur(${outerTightPx}px)`;
      glowCtx.globalAlpha = 0.04;
    } else {
      glowCtx.shadowColor = "rgba(255, 255, 255, 0.96)";
      glowCtx.shadowBlur = outerWidePx;
      glowCtx.globalAlpha = 0.06;
    }
    glowCtx.drawImage(bloomCanvas, 0, 0);
    glowCtx.restore();
    ctx.save();
    ctx.globalAlpha = smokeEnv;
    ctx.drawImage(glowCtx.canvas, 0, 0, w, h);

    // The bloom pass is finished. Reuse its mask for the outer ink line,
    // compositing underneath the smoke before applying the shared fade.
    bctx.save();
    bctx.globalCompositeOperation = "source-in";
    bctx.fillStyle = "#130d27";
    bctx.fillRect(0, 0, lowW, lowH);
    bctx.restore();
    sctx.save();
    sctx.globalCompositeOperation = "destination-over";
    glowCtx.clearRect(0, 0, lowW, lowH);
    const outline = Math.max(1.5, minDim * bScale * (0.004 + portrait * 0.002));
    drawG4Contour(glowCtx, bloomCanvas, outline * lowW / bw);
    sctx.drawImage(glowCtx.canvas, 0, 0, bw, bh);
    sctx.restore();

    ctx.drawImage(workCanvas, 0, 0, w, h);
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 3d. FOREGROUND PRESSURIZED STEAM WISPS & CURLING SMOKE PUFFS
  //     Soft vapor ribbons peeling upward off the white wings & lower crescent tips.
  // --------------------------------------------------------------------------
  const wispEnv =
    smoothstep(0.14, 0.34, progress) * (1 - smoothstep(0.76, 0.98, progress));
  if (wispEnv > 0.01) {
    ctx.save();
    const anchors: Array<{ nx: number; ny: number; hFrac: number; wFrac: number; phase: number }> = [
      { nx: -0.34, ny: 0.72, hFrac: 0.24, wFrac: 0.022, phase: 0.4 },
      { nx: -0.62, ny: 0.56, hFrac: 0.28, wFrac: 0.028, phase: 1.9 },
      { nx: -0.86, ny: 0.32, hFrac: 0.30, wFrac: 0.032, phase: 3.3 },
      { nx: -0.44, ny: -0.14, hFrac: 0.22, wFrac: 0.020, phase: 4.7 },
    ];
    const out = { x: 0, y: 0 };
    const sides: Array<-1 | 1> = [-1, 1];
    for (const sign of sides) {
      for (let a = 0; a < anchors.length; a++) {
        const an = anchors[a];
        mapG4Pt(an.nx, an.ny, sign, layout, out);
        const riseDrift = ((elapsedSec * 0.75 + a * 0.27) % 1) * h * 0.10;
        drawG4RisingSteamWisp(
          ctx,
          out.x,
          out.y - riseDrift * 0.4,
          h * an.hFrac,
          minDim * an.wFrac,
          Math.min(20, w * 0.018),
          an.phase + (sign > 0 ? 1.1 : 0),
          elapsedSec,
          wispEnv * 0.56
        );

        // Soft misty puff rolling right off the lower crescent tip & wing curve
        if (a < 2) {
          drawG4BurstSteamPuff(
            ctx,
            out.x + sign * riseDrift * 0.25,
            out.y - riseDrift * 0.9,
            minDim * (0.068 + a * 0.022),
            wispEnv * 0.34
          );
        }
      }
    }
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 4. EXPLOSIVE WHITE-LAVENDER RADIAL STEAM BURST & PARTING CLOUDS (0.74 -> 1.00)
  //    Echoes 0:07–0:09 of the video as the white smoke flashes and clears the screen!
  // --------------------------------------------------------------------------
  if (progress > 0.72) {
    const burstT = clamp01((progress - 0.72) / 0.28);

    // 4a. Crisp radial anime speed-beams flashing outward from bottom-center (0:07–0:08)
    const beamEnv = smoothstep(0.0, 0.20, burstT) * (1 - smoothstep(0.32, 0.78, burstT));
    if (beamEnv > 0.01) {
      ctx.save();
      const originX = cx;
      const originY = h * 1.04;
      const maxLen = Math.hypot(w, h) * 1.32;
      const beamCount = 9;
      for (let i = 0; i < beamCount; i++) {
        const frac = (i + 0.5) / beamCount;
        const angle = -Math.PI * (0.08 + frac * 0.84);
        const spread = (0.028 + (i % 3) * 0.018) * (1 + burstT * 0.35);
        const rStart = maxLen * (0.04 + burstT * 0.18);
        const rEnd = maxLen;

        ctx.beginPath();
        ctx.moveTo(originX + Math.cos(angle - spread * 0.45) * rStart, originY + Math.sin(angle - spread * 0.45) * rStart);
        ctx.lineTo(originX + Math.cos(angle - spread) * rEnd, originY + Math.sin(angle - spread) * rEnd);
        ctx.lineTo(originX + Math.cos(angle + spread) * rEnd, originY + Math.sin(angle + spread) * rEnd);
        ctx.lineTo(originX + Math.cos(angle + spread * 0.45) * rStart, originY + Math.sin(angle + spread * 0.45) * rStart);
        ctx.closePath();
        ctx.fillStyle =
          i % 2 === 0
            ? `rgba(255, 255, 255, ${(0.52 * beamEnv).toFixed(3)})`
            : `rgba(232, 234, 255, ${(0.34 * beamEnv).toFixed(3)})`;
        ctx.fill();
      }
      ctx.restore();
    }

    // 4b. Billowing pale-lavender white steam clouds parting outward & evaporating (0:08–0:09)
    const puffEnv = smoothstep(0.04, 0.26, burstT) * (1 - smoothstep(0.52, 1.0, burstT));
    if (puffEnv > 0.01) {
      for (let i = 0; i < 16; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const lane = Math.floor(i / 2);
        const px =
          cx +
          side * w * (0.08 + lane * 0.072 + burstT * 0.24) +
          Math.sin(elapsedSec * 5.0 + i * 1.7) * 22;
        const py =
          h * (0.16 + (lane % 4) * 0.22) - burstT * h * 0.24;
        const rad = minDim * (0.15 + (lane % 3) * 0.05) * (0.85 + burstT * 0.56);
        drawG4BurstSteamPuff(ctx, px, py, rad, puffEnv * 0.84);
      }
    }
  }
}

// ============================================================================
// GEAR 5: PURE VECTOR & PROCEDURAL CANVAS 2D FRAME-BY-FRAME IMPACT SEQUENCE
// ============================================================================
// 100% resolution-independent vector + procedural Canvas 2D rendering matching
// the iconic Gear 5 awakening cut cadence beat-for-beat, plus Conqueror's Haki lightning:
//   0–44ms   (F1–2):   Pitch-black punch-in + crimson Haki pre-spark
//   44–90ms  (F3):     Cel silhouette + billowing mint steam + mauve wave + 7 glowing red orbs
//   90–140ms (F4):     Edge-to-edge rose-white cross-grid + red-eyed kick-back silhouette
//   140–188ms (F5):    Stark B&W fiery silhouette + wide white grin + Conqueror's Haki slash
//   188–314ms (F6–8):  3-frame held iconic extreme close-up white-on-black hatched toothy grin
//   314–364ms (F9):    Wide-open roaring "AHAHA" black-ink explosion + Conqueror's Haki bolts
//   364–414ms (F10):   Expanding white-sky roar + billowing pitch-black smoke borders
//   414–492ms (F11–12):2-frame blinding pure-white blowout + razor-fine charcoal ghost lines
//   492–558ms (F13):   Procedural 3D cel-shaded sage-teal Gomu Gomu no Mi Devil Fruit in void
//   558–624ms (F14):   Procedural inverted white-paper fountain-pen ink Devil Fruit sketch
//   624–1120ms (F15+): Live awakened Gear 5 reveal with golden/cyan 4-point cross flares,
//                      blazing horizontal magenta-pink lightning rip & Conqueror's Haki bolts!

const G5_OPAQUE_END_MS = 624;

interface G5PathCache {
  f3SteamMid: Path2D;
  f3SteamBright: Path2D;
  f3MauveWave: Path2D;
  f4RimLight: Path2D;
  f4RimBright: Path2D;
  f5WhiteInk: Path2D;
  f6GrinWhiteInk: Path2D;
  f9RoarBlackInk: Path2D;
  f10SkyRoarBlackInk: Path2D;
}

let cachedG5Paths: G5PathCache | null = null;

function getG5Paths(): G5PathCache | null {
  if (cachedG5Paths) return cachedG5Paths;
  if (typeof Path2D === "undefined") return null;
  cachedG5Paths = {
    f3SteamMid: new Path2D(F3_STEAM_MID_PATH),
    f3SteamBright: new Path2D(F3_STEAM_BRIGHT_PATH),
    f3MauveWave: new Path2D(F3_MAUVE_WAVE_PATH),
    f4RimLight: new Path2D(F4_RIM_LIGHT_PATH),
    f4RimBright: new Path2D(F4_RIM_BRIGHT_PATH),
    f5WhiteInk: new Path2D(F5_WHITE_INK_PATH),
    f6GrinWhiteInk: new Path2D(F6_GRIN_WHITE_INK_PATH),
    f9RoarBlackInk: new Path2D(F9_ROAR_BLACK_INK_PATH),
    f10SkyRoarBlackInk: new Path2D(F10_SKY_ROAR_BLACK_INK_PATH),
  };
  return cachedG5Paths;
}

/**
 * Deterministic fast hash for repeatable stepped sakuga lightning jitter.
 */
function g5Hash(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Authentic Wano/Egghead Conqueror's Haki (Haoshoku) lightning bolt:
 * razor-tapered pitch-black ink core wrapped in searing crimson-red aura with hairline
 * hot-white fracture spine and jagged branching forks. Deterministic per `seed`.
 */
function drawG5HaoshokuBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  displacement: number,
  thickness: number,
  seed: number,
  depth = 0
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 12 || thickness <= 0.35) return;

  const segments = (depth === 0 ? 8 : 5) + Math.floor(g5Hash(seed * 3.1) * 4);
  const pts: Array<[number, number]> = [[x1, y1]];
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const jitter = (g5Hash(seed * 19.7 + i * 7.3) - 0.5) * 2.25 * displacement * Math.sin(t * Math.PI);
    pts.push([x1 + dx * t + nx * jitter, y1 + dy * t + ny * jitter]);
  }
  pts.push([x2, y2]);

  // Build razor-tapered polygon ribbon (thick jagged trunk -> needle-sharp electric tip!)
  const count = pts.length;
  const leftX: number[] = new Array(count);
  const leftY: number[] = new Array(count);
  const rightX: number[] = new Array(count);
  const rightY: number[] = new Array(count);

  const traceTapered = (halfWScale: number) => {
    for (let i = 0; i < count; i++) {
      const s = i / (count - 1);
      // Taper cleanly to a razor needle at both ends (stronger root, razor tip)
      const profile = Math.pow(1 - s, 0.78) * (0.42 + 0.68 * Math.min(1, s * 5));
      const hw = thickness * 0.5 * halfWScale * profile;
      const prev = pts[i > 0 ? i - 1 : 0];
      const next = pts[i < count - 1 ? i + 1 : count - 1];
      const tx = next[0] - prev[0];
      const ty = next[1] - prev[1];
      const tLen = Math.hypot(tx, ty) || 1;
      const pnx = -ty / tLen;
      const pny = tx / tLen;
      leftX[i] = pts[i][0] + pnx * hw;
      leftY[i] = pts[i][1] + pny * hw;
      rightX[i] = pts[i][0] - pnx * hw;
      rightY[i] = pts[i][1] - pny * hw;
    }
    ctx.beginPath();
    ctx.moveTo(leftX[0], leftY[0]);
    for (let i = 1; i < count; i++) ctx.lineTo(leftX[i], leftY[i]);
    for (let i = count - 1; i >= 0; i--) ctx.lineTo(rightX[i], rightY[i]);
    ctx.closePath();
  };

  ctx.save();
  ctx.lineJoin = "miter";
  ctx.miterLimit = 4;

  // 1. Soft searing crimson Haoshoku outer bloom
  traceTapered(3.4);
  ctx.fillStyle = "rgba(220, 38, 38, 0.46)";
  ctx.fill();

  // 2. Razor-sharp electric scarlet aura sheath
  traceTapered(2.05);
  ctx.fillStyle = "#EF4444";
  ctx.fill();

  // 3. Signature pitch-black Conqueror's Haki ink core
  traceTapered(1.12);
  ctx.fillStyle = "#050308";
  ctx.fill();

  // 4. Blazing white hairline fracture center on primary trunks
  if (depth === 0 && thickness >= 2.2) {
    traceTapered(0.28);
    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    ctx.fill();
  }
  ctx.restore();

  if (depth < 1) {
    const forkCount = 1 + Math.floor(g5Hash(seed * 11.3) * 2);
    for (let f = 0; f < forkCount; f++) {
      const idx = 1 + Math.floor(g5Hash(seed * 23.1 + f * 5.7) * Math.max(1, pts.length - 3));
      const origin = pts[idx];
      const side = g5Hash(seed * 31.7 + f * 9.1) > 0.5 ? 1 : -1;
      const angle =
        Math.atan2(dy, dx) + side * (0.42 + g5Hash(seed * 41.3 + f * 13.7) * 0.72);
      const branchLen = len * (0.28 + g5Hash(seed * 17.9 + f * 3.3) * 0.34);
      drawG5HaoshokuBolt(
        ctx,
        origin[0],
        origin[1],
        origin[0] + Math.cos(angle) * branchLen,
        origin[1] + Math.sin(angle) * branchLen,
        displacement * 0.55,
        thickness * 0.62,
        seed * 7.3 + f * 19.1 + 101,
        depth + 1
      );
    }
  }
}

/**
 * Maps our 640x336 vector stage cleanly onto any viewport (edge-to-edge cover on
 * landscape/desktop; portrait-safe wide framing on mobile with zero subject cropping).
 */
function computeG5StageTransform(
  w: number,
  h: number,
  scaleBoost = 1.0,
  jx = 0,
  jy = 0,
  portraitSafe = false
) {
  const vpAspect = w / Math.max(1, h);
  const isPortrait = vpAspect < 1.15;
  const s = !isPortrait
    ? Math.max(w / G5_VECTOR_W, h / G5_VECTOR_H) * scaleBoost
    : Math.max(w / G5_VECTOR_W, (h * (portraitSafe ? 0.56 : 0.68)) / G5_VECTOR_H) * scaleBoost;
  const drawW = G5_VECTOR_W * s;
  const drawH = G5_VECTOR_H * s;
  const dx = (w - drawW) * 0.5 + jx;
  const dy = (h - drawH) * 0.5 + jy;
  return { s, dx, dy, drawW, drawH, isPortrait };
}

/**
 * Draws a single glowing crimson-red anime energy orb (Frame 3).
 */
function drawG5RedOrb(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  // Soft outer crimson aura
  ctx.save();
  ctx.scale(1, ry / Math.max(1, rx));
  const halo = ctx.createRadialGradient(0, 0, rx * 0.35, 0, 0, rx * 1.9);
  halo.addColorStop(0, "rgba(255, 36, 56, 0.85)");
  halo.addColorStop(0.55, "rgba(220, 20, 42, 0.38)");
  halo.addColorStop(1, "rgba(220, 20, 42, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp vivid crimson oval ring
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#F41E36";
  ctx.fill();

  // Hot blush-white center core
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.56, ry * 0.62, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#FFE8EA";
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a hand-inked One Piece steam swirl spiral accent (Frame 3).
 */
function drawG5InkSwirl(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rMax: number,
  turns: number,
  startAng: number,
  dir: 1 | -1,
  color: string,
  lineW: number
) {
  const steps = Math.round(turns * 22);
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = startAng + dir * t * turns * Math.PI * 2;
    const r = rMax * t;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  ctx.lineCap = "round";
  ctx.stroke();
}

/**
 * Renders Frame 3: Dark Gear 5 silhouette + billowing mint-sage steam + mauve wave + 7 glowing crimson orbs.
 */
function drawG5Frame3(ctx: CanvasRenderingContext2D, w: number, h: number, paths: G5PathCache) {
  ctx.fillStyle = "#060609";
  ctx.fillRect(0, 0, w, h);

  const { s, dx, dy } = computeG5StageTransform(w, h, 1.015);
  ctx.save();
  ctx.translate(dx, dy);
  ctx.scale(s, s);

  // Layer 1: Mid-tone cel sage steam clouds
  ctx.fillStyle = "#85A79E";
  ctx.fill(paths.f3SteamMid, "evenodd");

  // Layer 2: Bright luminous pale-mint billowing steam & face highlights
  ctx.fillStyle = "#E0F3EB";
  ctx.fill(paths.f3SteamBright, "evenodd");

  // Layer 3: Dusty mauve-rose jagged bottom surge wave & chest rib hints
  ctx.fillStyle = "#9A6676";
  ctx.fill(paths.f3MauveWave, "evenodd");

  // Layer 3b: Crisp silhouetted Gear 5 laughing face oval + curved dark eyes & wide dark grin
  ctx.save();
  ctx.fillStyle = "#EEE2E6";
  ctx.beginPath();
  ctx.ellipse(306, 54, 34, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  // Dark brow/hair shadow framing top of face
  ctx.fillStyle = "#08070B";
  ctx.beginPath();
  ctx.moveTo(266, 36);
  ctx.quadraticCurveTo(306, 20, 346, 36);
  ctx.lineTo(344, 18);
  ctx.quadraticCurveTo(306, 6, 268, 18);
  ctx.closePath();
  ctx.fill();
  // Stylized dark eye arcs + wide roaring mouth silhouette
  ctx.beginPath();
  ctx.ellipse(289, 44, 8, 9, -0.2, 0, Math.PI * 2);
  ctx.ellipse(323, 44, 8, 9, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(306, 73, 18, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Warm rose-brown chest rib stripes
  ctx.strokeStyle = "#8C5962";
  ctx.lineWidth = 4.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(264, 140);
  ctx.quadraticCurveTo(286, 134, 304, 144);
  ctx.quadraticCurveTo(320, 134, 336, 140);
  ctx.stroke();
  ctx.restore();

  // Layer 4: Crisp dark hand-inked cloud spiral curls matching anime key art
  drawG5InkSwirl(ctx, 114, 48, 18, 1.6, 0.3, 1, "#182422", 2.2);
  drawG5InkSwirl(ctx, 64, 174, 15, 1.5, 1.2, -1, "#182422", 2.0);
  drawG5InkSwirl(ctx, 504, 58, 15, 1.5, 2.0, -1, "#182422", 2.0);
  drawG5InkSwirl(ctx, 560, 154, 17, 1.6, 0.5, 1, "#182422", 2.2);
  drawG5InkSwirl(ctx, 250, 272, 13, 1.4, 2.6, 1, "#E5F5EE", 2.2);

  // Layer 5: 7 luminous crimson-red oval energy orbs at exact key-frame positions
  drawG5RedOrb(ctx, 184, 14, 7.5, 12, -0.35);
  drawG5RedOrb(ctx, 449, 41, 10, 17, 0.36);
  drawG5RedOrb(ctx, 533, 69, 4.5, 6.5, 0.2);
  drawG5RedOrb(ctx, 261, 122, 6, 10, -0.1);
  drawG5RedOrb(ctx, 536, 149, 8, 15, 0.48);
  drawG5RedOrb(ctx, 119, 188, 16, 30, -0.44);
  drawG5RedOrb(ctx, 365, 276, 6.5, 13, 0.42);

  ctx.restore();
}

/**
 * Renders Frame 4: Full-bleed glowing rose-white cross-grid lens flare + pitch-black kick-back
 * Gear 5 silhouette with chalky mint rim lighting + TWO GLOWING CRIMSON-RED EYES.
 */
function drawG5Frame4(ctx: CanvasRenderingContext2D, w: number, h: number, paths: G5PathCache) {
  ctx.fillStyle = "#050507";
  ctx.fillRect(0, 0, w, h);

  const { s, dx, dy } = computeG5StageTransform(w, h, 1.0);

  // 1. Edge-to-edge glowing rose-white rectangular cross-grid lattice (behind Luffy!)
  const vx1 = dx + 108 * s;
  const vx2 = dx + 481 * s;
  const hy1 = dy + 65 * s;
  const hy2 = dy + 177 * s;

  const drawGridBeamV = (x: number, thick: number) => {
    const outer = thick * 3.6;
    const g = ctx.createLinearGradient(x - outer, 0, x + outer, 0);
    g.addColorStop(0, "rgba(244, 168, 190, 0)");
    g.addColorStop(0.35, "rgba(244, 186, 204, 0.42)");
    g.addColorStop(0.5, "rgba(255, 248, 250, 0.96)");
    g.addColorStop(0.65, "rgba(244, 186, 204, 0.42)");
    g.addColorStop(1, "rgba(244, 168, 190, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - outer, 0, outer * 2, h);
  };

  const drawGridBeamH = (y: number, xStart: number, xEnd: number, thick: number) => {
    const outer = thick * 3.4;
    const g = ctx.createLinearGradient(0, y - outer, 0, y + outer);
    g.addColorStop(0, "rgba(244, 168, 190, 0)");
    g.addColorStop(0.35, "rgba(244, 186, 204, 0.4)");
    g.addColorStop(0.5, "rgba(255, 248, 250, 0.95)");
    g.addColorStop(0.65, "rgba(244, 186, 204, 0.4)");
    g.addColorStop(1, "rgba(244, 168, 190, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(xStart, y - outer, xEnd - xStart, outer * 2);
  };

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  drawGridBeamV(vx1, Math.max(3, 4.6 * s));
  drawGridBeamV(vx2, Math.max(2.4, 3.6 * s));
  drawGridBeamH(hy1, dx + 350 * s, w, Math.max(2.6, 3.8 * s));
  drawGridBeamH(hy2, 0, w, Math.max(2.6, 3.8 * s));

  // Crisp 4-point star sparkles scattered on the right of the grid
  drawG5MiniStarFlare(ctx, dx + 415 * s, dy + 84 * s, 18 * s, 0.95, "255, 224, 232");
  drawG5MiniStarFlare(ctx, dx + 448 * s, dy + 152 * s, 11 * s, 0.85, "255, 224, 232");
  drawG5MiniStarFlare(ctx, dx + 526 * s, dy + 142 * s, 9 * s, 0.78, "255, 224, 232");
  ctx.restore();

  // 2. Luffy dark silhouette occlusion (blocks the glowing cross-grid behind his body!)
  ctx.save();
  ctx.translate(dx, dy);
  ctx.scale(s, s);

  ctx.fillStyle = "#050507";
  // Head & cloud hair halo
  ctx.beginPath();
  ctx.ellipse(295, 50, 74, 54, -0.08, 0, Math.PI * 2);
  ctx.fill();
  // Bent right arm
  ctx.beginPath();
  ctx.ellipse(212, 92, 42, 48, -0.45, 0, Math.PI * 2);
  ctx.fill();
  // Torso & shorts
  ctx.beginPath();
  ctx.moveTo(234, 102);
  ctx.lineTo(354, 112);
  ctx.lineTo(426, 178);
  ctx.lineTo(378, 286);
  ctx.lineTo(192, 294);
  ctx.lineTo(188, 206);
  ctx.closePath();
  ctx.fill();
  // Left kicked-out leg & sandal (viewer's left)
  ctx.beginPath();
  ctx.moveTo(205, 212);
  ctx.lineTo(106, 252);
  ctx.lineTo(46, 222);
  ctx.lineTo(0, 146);
  ctx.lineTo(0, 336);
  ctx.lineTo(196, 336);
  ctx.closePath();
  ctx.fill();
  // Right kicked-out leg & sandal (viewer's right)
  ctx.beginPath();
  ctx.moveTo(376, 190);
  ctx.lineTo(506, 206);
  ctx.lineTo(564, 198);
  ctx.lineTo(614, 120);
  ctx.lineTo(640, 126);
  ctx.lineTo(640, 266);
  ctx.lineTo(564, 326);
  ctx.lineTo(492, 264);
  ctx.lineTo(374, 270);
  ctx.closePath();
  ctx.fill();

  // 3. Chalky luminous mint-white rim lighting (2-tone vector pass)
  ctx.fillStyle = "#7EA29A";
  ctx.fill(paths.f4RimLight, "evenodd");

  ctx.fillStyle = "#ECFAF4";
  ctx.fill(paths.f4RimBright, "evenodd");

  // 4. TWO INTENSE GLOWING CRIMSON-RED EYES piercing through the dark head!
  const drawGlowingEye = (ex: number, ey: number, r: number) => {
    const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, r * 2.8);
    g.addColorStop(0, "rgba(255, 210, 216, 1)");
    g.addColorStop(0.28, "rgba(255, 34, 48, 0.98)");
    g.addColorStop(0.62, "rgba(220, 18, 34, 0.52)");
    g.addColorStop(1, "rgba(220, 18, 34, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ex, ey, r * 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#FF2236";
    ctx.beginPath();
    ctx.ellipse(ex, ey, r * 1.15, r * 0.92, -0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#FFCFD4";
    ctx.beginPath();
    ctx.ellipse(ex, ey, r * 0.42, r * 0.34, -0.1, 0, Math.PI * 2);
    ctx.fill();
  };

  drawGlowingEye(275, 51, 7.6);
  drawGlowingEye(305, 47, 7.6);

  // Subtle chalky-white grinning teeth glints inside Luffy's roaring dark face
  ctx.strokeStyle = "rgba(210, 232, 224, 0.78)";
  ctx.lineWidth = 2.0;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(276, 68);
  ctx.quadraticCurveTo(294, 62, 312, 66);
  ctx.moveTo(280, 88);
  ctx.quadraticCurveTo(294, 92, 308, 88);
  ctx.stroke();
  for (let t = 0; t < 5; t++) {
    const tx = 281 + t * 6.5;
    ctx.beginPath();
    ctx.moveTo(tx, 65);
    ctx.lineTo(tx, 71);
    ctx.moveTo(tx + 0.5, 86);
    ctx.lineTo(tx + 0.5, 91);
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Renders Frames 11–12: Blinding pure-white impact blowout with razor-fine tapered
 * charcoal pen-ink ghost lines tracing the roaring wide-open mouth & rushing wind streaks.
 */
function drawG5Frame11Blowout(ctx: CanvasRenderingContext2D, w: number, h: number, holdStep: number) {
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);

  const scaleBoost = holdStep === 0 ? 1.0 : 1.028;
  const { s, dx, dy } = computeG5StageTransform(w, h, scaleBoost, holdStep * 1.5, -holdStep * 2.5);
  ctx.save();
  ctx.translate(dx, dy);
  ctx.scale(s, s);
  ctx.lineCap = "round";

  const drawTaperStroke = (
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    lw: number,
    alpha: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.strokeStyle = `rgba(34, 34, 42, ${alpha.toFixed(2)})`;
    ctx.lineWidth = lw;
    ctx.stroke();
  };

  // Faint tall roaring mouth contour in center-top (exact Frame 11 geometry)
  drawTaperStroke(236, 56, 232, 140, 266, 224, 1.8, 0.58);
  drawTaperStroke(246, 134, 250, 186, 276, 238, 1.2, 0.42);
  drawTaperStroke(392, 46, 386, 128, 348, 248, 2.3, 0.72);
  drawTaperStroke(414, 34, 404, 130, 356, 228, 2.1, 0.65);
  drawTaperStroke(406, 36, 400, 96, 376, 152, 1.4, 0.52);

  // Subtle vertical pen-hatch ticks tracing upper & lower teeth arches inside the blown-out mouth
  const upperArcPts = [
    [258, 86], [268, 76], [279, 68], [292, 54], [304, 46],
    [326, 56], [338, 56], [352, 62], [364, 76],
  ];
  for (let i = 0; i < upperArcPts.length; i++) {
    const [tx, ty] = upperArcPts[i];
    const len = 10 + (i % 3) * 6;
    drawTaperStroke(tx, ty - len * 0.5, tx + 1, ty, tx + 2, ty + len * 0.5, 1.15, 0.46);
  }

  // Mid tongue & lower teeth arch ghost ticks
  const midArcPts = [
    [290, 140], [301, 132], [314, 124], [326, 128], [338, 142], [348, 158],
  ];
  for (let i = 0; i < midArcPts.length; i++) {
    const [tx, ty] = midArcPts[i];
    drawTaperStroke(tx, ty - 8, tx, ty, tx + 1, ty + 8, 1.1, 0.42);
  }

  const lowerArcPts = [
    [262, 198], [274, 190], [286, 210], [299, 206], [312, 212], [328, 212], [344, 204], [312, 250],
  ];
  for (let i = 0; i < lowerArcPts.length; i++) {
    const [tx, ty] = lowerArcPts[i];
    drawTaperStroke(tx, ty - 9, tx + 0.5, ty, tx + 1, ty + 9, 1.25, 0.48);
  }

  // Sweeping vertical rushing speed-lines across left & right borders
  const windArcs: Array<[number, number, number, number, number, number, number, number]> = [
    [18, 28, 28, 84, 42, 146, 1.1, 0.36],
    [42, 60, 56, 118, 76, 178, 1.25, 0.44],
    [108, 0, 114, 42, 124, 86, 1.4, 0.48],
    [152, 10, 162, 68, 186, 126, 1.15, 0.4],
    [194, 96, 208, 162, 198, 282, 1.5, 0.55],
    [118, 164, 124, 218, 138, 294, 1.2, 0.44],
    [26, 224, 34, 280, 44, 336, 1.1, 0.38],
    [444, 28, 434, 88, 412, 146, 1.35, 0.48],
    [474, 10, 466, 54, 456, 98, 1.2, 0.42],
    [534, 12, 514, 96, 488, 168, 1.4, 0.5],
    [608, 0, 594, 96, 558, 196, 1.6, 0.58],
    [556, 260, 546, 298, 536, 336, 1.25, 0.46],
    [476, 266, 466, 302, 456, 336, 1.35, 0.5],
    [378, 246, 378, 292, 376, 336, 1.2, 0.44],
  ];
  for (const [x0, y0, cx0, cy0, x1, y1, lw, a] of windArcs) {
    drawTaperStroke(x0, y0, cx0, cy0, x1, y1, lw, a);
  }

  // Vertical short hatch clusters on left & lower-right (matching Frame 11)
  for (let i = 0; i < 6; i++) {
    drawTaperStroke(88 + i * 9, 178 + (i % 2) * 10, 90 + i * 9, 200, 92 + i * 9, 220, 1.1, 0.38);
  }
  for (let i = 0; i < 5; i++) {
    drawTaperStroke(436 + i * 8, 256 + (i % 2) * 5, 437 + i * 8, 270, 438 + i * 8, 282, 1.1, 0.36);
  }

  ctx.restore();
}

// Shared 3D perspective spiral coordinates on the Gomu Gomu no Mi / Nika Devil Fruit sphere
// (normalized to fruit radius R = 1, matching exact spiral placements in Frames 13 & 14)
interface DevilFruitSpiralSpec {
  nx: number;
  ny: number;
  r: number;
  sx: number; // horizontal foreshortening
  sy: number; // vertical foreshortening
  rot: number;
  startAng: number;
  dir: 1 | -1;
}

const DEVIL_FRUIT_SPIRALS: readonly DevilFruitSpiralSpec[] = [
  // Top crown spiral (strongly foreshortened)
  { nx: -0.02, ny: -0.82, r: 0.32, sx: 1.05, sy: 0.48, rot: -0.08, startAng: 0.4, dir: 1 },
  // Upper-left & upper-right bold signature twin spirals
  { nx: -0.42, ny: -0.42, r: 0.36, sx: 0.92, sy: 0.88, rot: -0.35, startAng: 1.2, dir: -1 },
  { nx: 0.28, ny: -0.44, r: 0.38, sx: 0.94, sy: 0.9, rot: 0.25, startAng: 0.2, dir: 1 },
  // Far-left & far-right side-wrapping spirals
  { nx: -0.82, ny: -0.14, r: 0.32, sx: 0.56, sy: 0.94, rot: -0.2, startAng: 0.8, dir: 1 },
  { nx: 0.74, ny: -0.16, r: 0.33, sx: 0.62, sy: 0.92, rot: 0.22, startAng: 2.1, dir: -1 },
  // Bold centerpiece spiral
  { nx: -0.04, ny: 0.06, r: 0.39, sx: 1.0, sy: 0.96, rot: 0.1, startAng: 2.5, dir: 1 },
  // Lower-left & lower-right prominent spirals
  { nx: -0.58, ny: 0.38, r: 0.36, sx: 0.82, sy: 0.88, rot: -0.3, startAng: 0.6, dir: -1 },
  { nx: 0.46, ny: 0.36, r: 0.38, sx: 0.88, sy: 0.86, rot: 0.32, startAng: 1.8, dir: 1 },
  // Far-right lower side curl
  { nx: 0.88, ny: 0.24, r: 0.26, sx: 0.44, sy: 0.84, rot: 0.15, startAng: 0.4, dir: -1 },
  // Bottom underside spirals (fading into shadow / heavy ink hatching)
  { nx: -0.06, ny: 0.68, r: 0.32, sx: 0.95, sy: 0.62, rot: 0.05, startAng: 1.4, dir: -1 },
  { nx: -0.78, ny: 0.58, r: 0.24, sx: 0.54, sy: 0.68, rot: -0.4, startAng: 2.0, dir: 1 },
];

/**
 * Traces a bold Archimedean One Piece Devil Fruit spiral curve in local coordinates.
 */
function traceDevilFruitSpiralPath(
  ctx: CanvasRenderingContext2D,
  rMax: number,
  turns: number,
  startAng: number,
  dir: 1 | -1
) {
  const steps = 34;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = startAng + dir * t * turns * Math.PI * 2;
    const r = rMax * Math.pow(t, 0.92);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
}

/**
 * Renders Frame 13: 100% Procedural Toei Cel-Shaded Gomu Gomu no Mi / Model: Nika Devil Fruit
 * floating in a pitch-black void surrounded by eerie glowing pale-sage wispy smoke-ribbon loops!
 */
function drawG5Frame13DevilFruitCel(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#050608";
  ctx.fillRect(0, 0, w, h);

  const { s, dx, dy } = computeG5StageTransform(w, h, 1.0, 0, 0, true);
  ctx.save();
  ctx.translate(dx, dy);
  ctx.scale(s, s);

  // 1. Eerie swirling pale-sage wispy smoke-ribbon loops in pitch-black void (exact Frame 13 layout)
  const drawVoidRibbon = (pts: Array<[number, number]>, alpha = 0.72, lw = 2.6) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
      const my = (pts[i][1] + pts[i + 1][1]) * 0.5;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.strokeStyle = `rgba(116, 140, 134, ${(alpha * 0.42).toFixed(2)})`;
    ctx.lineWidth = lw * 2.4;
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.strokeStyle = `rgba(182, 206, 198, ${alpha.toFixed(2)})`;
    ctx.lineWidth = lw;
    ctx.stroke();
  };

  // Left eerie wispy loops
  drawVoidRibbon([[2, 118], [32, 68], [58, 48], [52, 92], [22, 146], [0, 168]], 0.74, 2.5);
  drawVoidRibbon([[68, 0], [34, 24], [8, 56]], 0.65, 2.2);
  drawVoidRibbon([[144, 0], [108, 42], [78, 84], [96, 86], [134, 42], [174, 0]], 0.55, 2.0);
  drawVoidRibbon([[166, 78], [138, 128], [116, 112], [156, 62], [186, 40], [224, 34], [218, 72], [184, 114], [152, 134]], 0.72, 2.4);
  drawVoidRibbon([[66, 146], [28, 224], [6, 294], [48, 326], [88, 306], [70, 236], [56, 206]], 0.68, 2.4);
  drawVoidRibbon([[124, 186], [112, 244], [148, 272], [176, 274], [132, 286], [96, 256], [106, 198]], 0.66, 2.2);

  // Right eerie wispy loops
  drawVoidRibbon([[406, 36], [428, 56], [452, 108], [468, 54], [480, 132], [478, 162], [446, 138], [420, 82]], 0.72, 2.5);
  drawVoidRibbon([[512, 0], [522, 82], [534, 146], [502, 152], [490, 74]], 0.56, 2.1);
  drawVoidRibbon([[544, 42], [574, 58], [608, 104], [588, 186], [546, 228], [532, 202], [564, 136], [542, 62]], 0.72, 2.4);
  drawVoidRibbon([[592, 0], [600, 56], [624, 78], [640, 52]], 0.62, 2.2);
  drawVoidRibbon([[476, 248], [488, 236], [482, 256], [472, 254]], 0.6, 1.8);

  // 2. Sculpted 3D Cel-Shaded Spherical Gomu Gomu no Mi Devil Fruit (dead center!)
  const fcx = 310;
  const fcy = 148;
  const fR = 110;

  // Organic scalloped bumpy Devil Fruit silhouette (raised swirl bumps protrude subtly around rim!)
  const traceBumpyFruit = (rScale = 1.0) => {
    const segs = 72;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const bump =
        1 +
        0.042 * Math.sin(a * 7 + 0.4) +
        0.024 * Math.cos(a * 11 - 0.8);
      const rx = fR * 1.05 * rScale * bump;
      const ry = fR * 0.99 * rScale * bump;
      const px = fcx + Math.cos(a) * rx;
      const py = fcy + Math.sin(a) * ry;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  ctx.save();
  traceBumpyFruit(1.0);
  ctx.clip();

  // Base dramatic moonlight sphere shading (bright pale sage top -> deep teal shadow -> obsidian underside)
  const sphereGrad = ctx.createRadialGradient(
    fcx - fR * 0.14,
    fcy - fR * 0.46,
    fR * 0.08,
    fcx,
    fcy + fR * 0.05,
    fR * 1.15
  );
  sphereGrad.addColorStop(0, "#E0F2EA");
  sphereGrad.addColorStop(0.36, "#96B7AD");
  sphereGrad.addColorStop(0.68, "#45635C");
  sphereGrad.addColorStop(0.88, "#162422");
  sphereGrad.addColorStop(1, "#050608");
  ctx.fillStyle = sphereGrad;
  ctx.fillRect(fcx - fR * 1.2, fcy - fR * 1.2, fR * 2.4, fR * 2.4);

  // 11 sculpted raised 3D One Piece spiral medallions across the sphere
  for (const sp of DEVIL_FRUIT_SPIRALS) {
    const sx = fcx + sp.nx * fR;
    const sy = fcy + sp.ny * fR;
    const sr = sp.r * fR;
    // Overhead moonlight factor (brighter on top dome, darker near bottom)
    const light = clamp01(0.72 - sp.ny * 0.56);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(sp.rot);
    ctx.scale(sp.sx, sp.sy);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Pass 1: Deep cel shadow crevice underneath the raised spiral ridge
    ctx.save();
    ctx.translate(2.5, 4.5);
    traceDevilFruitSpiralPath(ctx, sr, 1.58, sp.startAng, sp.dir);
    ctx.strokeStyle = "#101B19";
    ctx.lineWidth = Math.max(7, sr * 0.42);
    ctx.stroke();
    ctx.restore();

    // Pass 2: Sculpted sage-teal midtone spiral coil
    traceDevilFruitSpiralPath(ctx, sr, 1.58, sp.startAng, sp.dir);
    ctx.strokeStyle = light > 0.55 ? "#95B7AD" : light > 0.3 ? "#628279" : "#2D423D";
    ctx.lineWidth = Math.max(5.5, sr * 0.34);
    ctx.stroke();

    // Pass 3: Crisp bright sunlit mint-white crest highlight along top side of coil
    ctx.save();
    ctx.translate(-1.8, -2.4);
    traceDevilFruitSpiralPath(ctx, sr * 0.96, 1.52, sp.startAng, sp.dir);
    ctx.strokeStyle =
      light > 0.62
        ? "#EBF8F2"
        : light > 0.35
        ? "#BDD9CF"
        : "rgba(138, 174, 164, 0.72)";
    ctx.lineWidth = Math.max(2.6, sr * 0.16);
    ctx.stroke();
    ctx.restore();

    // Pass 4: Crisp inner dark coil crease line separating the loops
    traceDevilFruitSpiralPath(ctx, sr * 0.88, 1.48, sp.startAng + 0.18 * sp.dir, sp.dir);
    ctx.strokeStyle = "rgba(14, 24, 22, 0.65)";
    ctx.lineWidth = Math.max(1.4, sr * 0.06);
    ctx.stroke();

    ctx.restore();
  }

  // Deep underside shadow vignette blending the bottom of the fruit seamlessly into pitch-black void
  const botShadow = ctx.createLinearGradient(0, fcy + fR * 0.18, 0, fcy + fR * 1.04);
  botShadow.addColorStop(0, "rgba(5, 6, 8, 0)");
  botShadow.addColorStop(0.58, "rgba(5, 6, 8, 0.72)");
  botShadow.addColorStop(1, "rgba(5, 6, 8, 0.98)");
  ctx.fillStyle = botShadow;
  ctx.fillRect(fcx - fR * 1.2, fcy, fR * 2.4, fR * 1.2);

  ctx.restore(); // end sphere clip

  // Subtle top moonlight rim arc hugging the upper bumpy dome
  ctx.save();
  traceBumpyFruit(1.0);
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(fcx, fcy + 4, fR * 1.04, fR * 0.96, 0, -Math.PI * 0.88, -Math.PI * 0.12);
  ctx.strokeStyle = "rgba(224, 244, 236, 0.58)";
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * Renders Frame 14: 100% Procedural Inverted White-Paper Fountain-Pen Ink Sketch of the
 * Gomu Gomu no Mi Devil Fruit with fine G-pen spirals, dense curved lower-hemisphere
 * crosshatching, and expressive sweeping wind/steam ribbon loops!
 */
function drawG5Frame14DevilFruitSketch(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);

  const { s, dx, dy } = computeG5StageTransform(w, h, 1.0, 0, 0, true);
  ctx.save();
  ctx.translate(dx, dy);
  ctx.scale(s, s);

  const ink = "#16121E";
  const inkSoft = "rgba(24, 18, 34, 0.62)";
  const fcx = 310;
  const fcy = 152;
  const fR = 114;

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // 1. Expressive flowing wind & cloud ribbon loops sweeping upward around the fruit
  const drawSketchLoop = (pts: Array<[number, number]>, lw = 1.45, color = ink) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
      const my = (pts[i][1] + pts[i + 1][1]) * 0.5;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
  };

  // Sweeping outer framing wind arcs (left & right)
  drawSketchLoop([[16, 134], [52, 144], [88, 114], [110, 48], [122, 0]], 1.4);
  drawSketchLoop([[122, 0], [108, 128], [130, 236], [198, 336]], 1.5);
  drawSketchLoop([[64, 162], [68, 256], [108, 336]], 1.35);
  drawSketchLoop([[0, 224], [18, 304], [32, 336]], 1.3);
  drawSketchLoop([[604, 0], [606, 98], [616, 198], [588, 294], [562, 336]], 1.5);
  drawSketchLoop([[580, 0], [560, 126], [534, 248], [468, 336]], 1.45);
  drawSketchLoop([[540, 0], [506, 54], [486, 108], [472, 152]], 1.3);
  drawSketchLoop([[476, 196], [492, 236], [468, 294], [422, 336]], 1.45);

  // Expressive upper cloud/smoke squiggles crowning the Devil Fruit
  drawSketchLoop([[184, 34], [224, 18], [244, 34], [218, 52], [278, 40], [322, 22], [352, 34], [300, 48]], 1.6);
  drawSketchLoop([[378, 30], [388, 10], [412, 12], [408, 34], [392, 38], [396, 22]], 1.7);
  drawSketchLoop([[416, 70], [438, 126], [462, 92], [452, 46], [476, 26]], 1.5);

  // Expressive wavy ripple contours swirling beneath & around the fruit (rich Frame 14 density)
  drawSketchLoop([[114, 254], [164, 294], [216, 332]], 1.5);
  drawSketchLoop([[156, 134], [148, 84], [174, 62], [192, 92], [174, 148], [156, 118]], 1.55);
  drawSketchLoop([[134, 72], [152, 26], [194, 4]], 1.4);
  drawSketchLoop([[226, 268], [286, 278], [254, 288], [336, 292], [274, 306], [362, 314], [292, 328]], 1.75);
  drawSketchLoop([[184, 240], [210, 274], [238, 294]], 1.6);
  drawSketchLoop([[438, 212], [422, 258], [386, 298], [344, 318]], 1.65);
  drawSketchLoop([[444, 152], [468, 178], [488, 218], [462, 278], [412, 326]], 1.5);
  drawSketchLoop([[512, 132], [534, 176], [516, 224], [526, 186], [510, 156]], 1.45);

  // 2. Organic sketchy bumpy Devil Fruit outer contour (breaks rigid geometric circle!)
  const traceSketchBumpyFruit = (rScale: number, phase: number) => {
    const segs = 68;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const bump =
        1 +
        0.04 * Math.sin(a * 7 + phase) +
        0.022 * Math.cos(a * 11 - phase * 1.4);
      const px = fcx + Math.cos(a) * fR * 1.04 * rScale * bump;
      const py = fcy + Math.sin(a) * fR * 0.99 * rScale * bump;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  traceSketchBumpyFruit(1.0, 0.4);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.9;
  ctx.stroke();

  traceSketchBumpyFruit(1.03, 0.7);
  ctx.strokeStyle = inkSoft;
  ctx.lineWidth = 1.15;
  ctx.stroke();

  // 3. Hand-inked One Piece spirals across the sphere (fine dark G-pen linework!)
  for (const sp of DEVIL_FRUIT_SPIRALS) {
    const sx = fcx + sp.nx * fR;
    const sy = fcy + sp.ny * fR;
    const sr = sp.r * fR;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(sp.rot);
    ctx.scale(sp.sx, sp.sy);

    traceDevilFruitSpiralPath(ctx, sr, 1.55, sp.startAng, sp.dir);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.75;
    ctx.stroke();

    // Fine vertical sketch-hatching ticks tucked beneath each spiral curl
    for (let hIdx = -3; hIdx <= 3; hIdx++) {
      const hx = hIdx * sr * 0.22;
      const hy = sr * 0.35 + Math.abs(hIdx) * sr * 0.05;
      ctx.beginPath();
      ctx.moveTo(hx, hy - 5);
      ctx.lineTo(hx + hIdx * 0.4, hy + 8);
      ctx.strokeStyle = inkSoft;
      ctx.lineWidth = 0.95;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. SIGNATURE DENSE FOUNTAIN-PEN CROSSHATCHING shading the lower hemisphere of the fruit!
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(fcx, fcy, fR * 1.03, fR * 0.99, 0, 0, Math.PI * 2);
  ctx.clip();

  const hatchCount = 68;
  for (let i = 0; i < hatchCount; i++) {
    const u = (i / (hatchCount - 1)) * 2 - 1; // -1 .. +1 across width
    const x = fcx + u * fR * 1.02;
    const edgeLift = Math.pow(Math.abs(u), 1.7) * fR * 0.42;
    const yStart =
      fcy +
      fR * 0.22 -
      edgeLift +
      (g5Hash(i * 11.7) - 0.5) * 18;
    const yEnd = fcy + fR * 1.06;
    const slant = u * 16;

    ctx.beginPath();
    ctx.moveTo(x, yStart);
    ctx.quadraticCurveTo(x + slant * 0.45, (yStart + yEnd) * 0.5, x + slant, yEnd);
    ctx.strokeStyle = i % 3 === 0 ? ink : inkSoft;
    ctx.lineWidth = i % 4 === 0 ? 1.45 : 0.95;
    ctx.stroke();
  }

  // Secondary tighter curved cross-strokes near bottom rim for rich genga ink density
  for (let i = 0; i < 40; i++) {
    const u = (i / 39) * 1.84 - 0.92;
    const x = fcx + u * fR;
    const y0 = fcy + fR * (0.48 + (g5Hash(i * 19.3) - 0.5) * 0.14) - Math.pow(Math.abs(u), 2) * 26;
    const y1 = fcy + fR * 1.04;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + u * 10 - 4, y1);
    ctx.strokeStyle = "rgba(22, 16, 30, 0.72)";
    ctx.lineWidth = 1.05;
    ctx.stroke();
  }
  ctx.restore();

  // Subtle diagonal shading hatches outside the lower-left & lower-right fruit rim
  for (let side of [-1, 1] as const) {
    for (let i = 0; i < 14; i++) {
      const a = side < 0 ? Math.PI * (0.72 + i * 0.025) : Math.PI * (0.04 + i * 0.024);
      const r0 = fR * 1.04;
      const r1 = fR * (1.16 + (i % 3) * 0.04);
      ctx.beginPath();
      ctx.moveTo(fcx + Math.cos(a) * r0, fcy + Math.sin(a) * r0);
      ctx.lineTo(fcx + Math.cos(a + 0.05 * side) * r1, fcy + Math.sin(a + 0.05 * side) * r1);
      ctx.strokeStyle = inkSoft;
      ctx.lineWidth = 1.05;
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Helper for monochrome high-contrast vector cuts (Frames 5, 6–8, 9, 10) with clean
 * aspect-ratio framing and soft portrait edge blend.
 */
function drawG5MonoVectorCut(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bg: "#050507" | "#FFFFFF",
  fg: "#06050A" | "#FFFFFF",
  path: Path2D,
  scaleBoost = 1.0,
  jx = 0,
  jy = 0
) {
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const { s, dx, dy, drawH, isPortrait } = computeG5StageTransform(w, h, scaleBoost, jx, jy);
  ctx.save();
  ctx.translate(dx, dy);
  ctx.scale(s, s);
  ctx.fillStyle = fg;
  ctx.fill(path, "evenodd");
  ctx.restore();

  // Softly blend top/bottom edges into matching solid ground on portrait mobile screens
  if (isPortrait && dy > 4) {
    const feather = Math.min(44, drawH * 0.14);
    const rgb = bg === "#FFFFFF" ? "255, 255, 255" : "5, 5, 7";

    const topGrad = ctx.createLinearGradient(0, dy, 0, dy + feather);
    topGrad.addColorStop(0, `rgba(${rgb}, 1)`);
    topGrad.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, dy - 2, w, feather + 2);

    const botY = dy + drawH;
    const botGrad = ctx.createLinearGradient(0, botY - feather, 0, botY);
    botGrad.addColorStop(0, `rgba(${rgb}, 0)`);
    botGrad.addColorStop(1, `rgba(${rgb}, 1)`);
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, botY - feather, w, feather + 2);
  }
}

/**
 * Draws a dramatic Toei-style 4-point glowing anime cross lens flare
 * (matching the massive golden-yellow and electric cyan-blue cross flares in Frames 15–22).
 */
function drawG5CrossLensFlare(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: number,
  fy: number,
  intensity: number,
  palette: { outer: string; mid: string; core: string },
  beamScale = 1.0,
  hubRadius = 110
) {
  if (intensity <= 0.01) return;

  ctx.save();
  ctx.globalCompositeOperation = "screen";

  // 1. Soft atmospheric radial hub bloom
  const rHub = hubRadius * (0.75 + 0.45 * beamScale);
  const hubGrad = ctx.createRadialGradient(fx, fy, 0, fx, fy, rHub);
  hubGrad.addColorStop(0, `rgba(${palette.core}, ${(0.95 * intensity).toFixed(3)})`);
  hubGrad.addColorStop(0.24, `rgba(${palette.mid}, ${(0.62 * intensity).toFixed(3)})`);
  hubGrad.addColorStop(0.62, `rgba(${palette.outer}, ${(0.24 * intensity).toFixed(3)})`);
  hubGrad.addColorStop(1, `rgba(${palette.outer}, 0)`);
  ctx.fillStyle = hubGrad;
  ctx.beginPath();
  ctx.arc(fx, fy, rHub, 0, Math.PI * 2);
  ctx.fill();

  // 2. Full-height vertical radiant cross beam (3 stacked bands: wide halo -> bright mid -> hot core)
  const vHalfOuter = Math.max(18, Math.min(w, h) * 0.068 * beamScale);
  const vHalfMid = vHalfOuter * 0.42;
  const vHalfCore = Math.max(3, vHalfOuter * 0.14);

  const vGradOuter = ctx.createLinearGradient(fx - vHalfOuter, 0, fx + vHalfOuter, 0);
  vGradOuter.addColorStop(0, `rgba(${palette.outer}, 0)`);
  vGradOuter.addColorStop(0.5, `rgba(${palette.outer}, ${(0.58 * intensity).toFixed(3)})`);
  vGradOuter.addColorStop(1, `rgba(${palette.outer}, 0)`);
  ctx.fillStyle = vGradOuter;
  ctx.fillRect(fx - vHalfOuter, 0, vHalfOuter * 2, h);

  const vGradMid = ctx.createLinearGradient(fx - vHalfMid, 0, fx + vHalfMid, 0);
  vGradMid.addColorStop(0, `rgba(${palette.mid}, 0)`);
  vGradMid.addColorStop(0.5, `rgba(${palette.mid}, ${(0.84 * intensity).toFixed(3)})`);
  vGradMid.addColorStop(1, `rgba(${palette.mid}, 0)`);
  ctx.fillStyle = vGradMid;
  ctx.fillRect(fx - vHalfMid, 0, vHalfMid * 2, h);

  const vGradCore = ctx.createLinearGradient(fx - vHalfCore, 0, fx + vHalfCore, 0);
  vGradCore.addColorStop(0, `rgba(${palette.core}, 0)`);
  vGradCore.addColorStop(0.5, `rgba(${palette.core}, ${(0.96 * intensity).toFixed(3)})`);
  vGradCore.addColorStop(1, `rgba(${palette.core}, 0)`);
  ctx.fillStyle = vGradCore;
  ctx.fillRect(fx - vHalfCore, 0, vHalfCore * 2, h);

  // 3. Full-width horizontal radiant cross beam
  const hHalfOuter = Math.max(14, Math.min(w, h) * 0.052 * beamScale);
  const hHalfMid = hHalfOuter * 0.42;
  const hHalfCore = Math.max(2.5, hHalfOuter * 0.15);

  const hGradOuter = ctx.createLinearGradient(0, fy - hHalfOuter, 0, fy + hHalfOuter);
  hGradOuter.addColorStop(0, `rgba(${palette.outer}, 0)`);
  hGradOuter.addColorStop(0.5, `rgba(${palette.outer}, ${(0.54 * intensity).toFixed(3)})`);
  hGradOuter.addColorStop(1, `rgba(${palette.outer}, 0)`);
  ctx.fillStyle = hGradOuter;
  ctx.fillRect(0, fy - hHalfOuter, w, hHalfOuter * 2);

  const hGradMid = ctx.createLinearGradient(0, fy - hHalfMid, 0, fy + hHalfMid);
  hGradMid.addColorStop(0, `rgba(${palette.mid}, 0)`);
  hGradMid.addColorStop(0.5, `rgba(${palette.mid}, ${(0.8 * intensity).toFixed(3)})`);
  hGradMid.addColorStop(1, `rgba(${palette.mid}, 0)`);
  ctx.fillStyle = hGradMid;
  ctx.fillRect(0, fy - hHalfMid, w, hHalfMid * 2);

  const hGradCore = ctx.createLinearGradient(0, fy - hHalfCore, 0, fy + hHalfCore);
  hGradCore.addColorStop(0, `rgba(${palette.core}, 0)`);
  hGradCore.addColorStop(0.5, `rgba(${palette.core}, ${(0.95 * intensity).toFixed(3)})`);
  hGradCore.addColorStop(1, `rgba(${palette.core}, 0)`);
  ctx.fillStyle = hGradCore;
  ctx.fillRect(0, fy - hHalfCore, w, hHalfCore * 2);

  ctx.restore();
}

/**
 * Draws a crisp 4-point anime star glint (like the small cyan star on Frame 15).
 */
function drawG5MiniStarFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  intensity: number,
  rgb: string
) {
  if (intensity <= 0.01 || size <= 2) return;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const g = ctx.createRadialGradient(x, y, 0, x, y, size * 0.85);
  g.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * intensity).toFixed(3)})`);
  g.addColorStop(0.35, `rgba(${rgb}, ${(0.65 * intensity).toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.92 * intensity).toFixed(3)})`;
  ctx.lineWidth = Math.max(1.5, size * 0.06);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - size * 0.65, y);
  ctx.lineTo(x + size * 0.65, y);
  ctx.moveTo(x, y - size * 1.15);
  ctx.lineTo(x, y + size * 1.15);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the blazing horizontal magenta-pink & white Gear 5 electric lightning bolt
 * ripping left-to-right across the lower viewport (matching Frames 16–26 of the video).
 */
function drawG5HorizontalPinkLightning(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rt: number, // reveal progress 0..1
  stepIdx: number
) {
  // Ignites on lower-left at rt=0.08, rips across to full width by rt=0.38, crackles & fragments out by rt=0.94
  if (rt < 0.07 || rt > 0.96) return;

  const growP = easeOutCubic(clamp01((rt - 0.07) / 0.30));
  const fadeOut = 1 - smoothstep(0.60, 0.96, rt);
  const intensity = smoothstep(0.07, 0.16, rt) * fadeOut;
  if (intensity <= 0.01) return;

  const yBase = h * 0.79;
  const xStart = w * (0.12 - growP * 0.05);
  const xEnd = w * (0.24 + growP * 0.70);
  const span = Math.max(24, xEnd - xStart);
  const minDim = Math.min(w, h);
  const peakSurge = Math.sin(clamp01((rt - 0.14) / 0.42) * Math.PI); // biggest plasma flare on Frames 18–20!

  ctx.save();
  ctx.globalCompositeOperation = "screen";

  // 1. Wide luminous magenta-pink plasma bed beneath the lightning bolt
  const bedRx = span * 0.56;
  const bedRy = minDim * (0.048 + 0.052 * peakSurge);
  const bedCx = (xStart + xEnd) * 0.5;
  ctx.save();
  ctx.translate(bedCx, yBase);
  ctx.scale(1, Math.max(0.08, bedRy / Math.max(1, bedRx)));
  const bedGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, bedRx);
  bedGrad.addColorStop(0, `rgba(255, 240, 252, ${(0.72 * intensity * (0.55 + 0.45 * peakSurge)).toFixed(3)})`);
  bedGrad.addColorStop(0.32, `rgba(244, 114, 182, ${(0.62 * intensity).toFixed(3)})`);
  bedGrad.addColorStop(0.68, `rgba(192, 38, 211, ${(0.34 * intensity).toFixed(3)})`);
  bedGrad.addColorStop(1, "rgba(192, 38, 211, 0)");
  ctx.fillStyle = bedGrad;
  ctx.beginPath();
  ctx.arc(0, 0, bedRx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Jagged multi-strand crackling pink/white plasma bolts (stepped at 30fps)
  const strandCount = rt < 0.65 ? 3 : 2;
  const segs = 22;

  for (let sIdx = 0; sIdx < strandCount; sIdx++) {
    const pts: Array<[number, number]> = [];
    const amp = minDim * (sIdx === 0 ? 0.028 : 0.044) * (0.55 + 0.65 * peakSurge);
    const yOff = (sIdx - 1) * minDim * 0.014;

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const env = Math.sin(u * Math.PI);
      const n1 = g5Hash(stepIdx * 53 + sIdx * 19 + i * 7.3) - 0.5;
      const n2 = g5Hash(stepIdx * 29 + sIdx * 41 + i * 13.7) - 0.5;
      const px = xStart + span * u;
      const py = yBase + yOff + (n1 * 1.4 + n2 * 0.6) * amp * (0.25 + 0.75 * env);
      pts.push([px, py]);
    }

    const tracePts = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i][0], pts[i][1]);
      }
    };

    // During late dissipation (rt > 0.64), break the horizontal bolt into crackling glowing segments
    const dashLen = rt > 0.64 ? [span * 0.14, span * 0.09, span * 0.08, span * 0.12] : [];
    ctx.setLineDash(dashLen);
    ctx.lineCap = "round";
    ctx.lineJoin = "miter";

    const baseW = (sIdx === 0 ? 1 : 0.58) * (4.5 + 8.5 * peakSurge) * (0.45 + 0.55 * intensity);

    // Outer vivid magenta aura
    tracePts();
    ctx.strokeStyle = `rgba(192, 38, 211, ${(0.58 * intensity).toFixed(3)})`;
    ctx.lineWidth = baseW * 3.4;
    ctx.stroke();

    // Hot neon pink sheath
    tracePts();
    ctx.strokeStyle = `rgba(244, 114, 182, ${(0.88 * intensity).toFixed(3)})`;
    ctx.lineWidth = baseW * 1.85;
    ctx.stroke();

    // Blinding pure-white electric core
    tracePts();
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.96 * intensity).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.8, baseW * 0.78);
    ctx.stroke();
  }

  // 3. Whipping pink-white spark forks flying off the bolt
  ctx.setLineDash([]);
  const forkCount = rt < 0.72 ? 6 : 3;
  for (let f = 0; f < forkCount; f++) {
    const u = 0.12 + g5Hash(stepIdx * 37 + f * 11) * 0.78;
    const ox = xStart + span * u;
    const oy = yBase + (g5Hash(stepIdx * 17 + f * 23) - 0.5) * minDim * 0.03;
    const dirY = f % 2 === 0 ? -1 : 1;
    const len = minDim * (0.04 + g5Hash(stepIdx * 13 + f * 29) * 0.08) * (0.5 + 0.5 * intensity);
    const angle = dirY * (0.35 + g5Hash(stepIdx * 43 + f * 5) * 0.75) + (f % 3 === 0 ? Math.PI : 0);
    const mx = ox + Math.cos(angle) * len * 0.52 + (g5Hash(stepIdx + f * 31) - 0.5) * 14;
    const my = oy + Math.sin(angle) * len * 0.52 + (g5Hash(stepIdx + f * 19) - 0.5) * 12;
    const ex = ox + Math.cos(angle) * len;
    const ey = oy + Math.sin(angle) * len;

    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(mx, my);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = `rgba(244, 114, 182, ${(0.76 * intensity).toFixed(3)})`;
    ctx.lineWidth = 4.2 * intensity;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.92 * intensity).toFixed(3)})`;
    ctx.lineWidth = 1.6 * intensity;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Renders the 100% vector + procedural Canvas 2D Gear 5 Awakening frame-by-frame impact sequence:
 *   - 0..624ms (Frames 1–14): Crisp hand-drawn/vector-traced awakening impact cuts with
 *     accent Conqueror's Haki lightning flashes on peak ink bursts
 *   - 624..1120ms (Frames 15–28): Live awakened Gear 5 portfolio reveal overlaid with
 *     golden-yellow & cyan-blue 4-point cross lens flares, horizontal magenta-pink Gear 5
 *     lightning rip, AND crackling black-and-crimson Conqueror's Haki lightning bolts!
 */
export function renderGear5ImpactFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
  duration: number
) {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const minDim = Math.min(w, h);
  const maxR = Math.hypot(w, h) * 0.72;

  // --------------------------------------------------------------------------
  // PART 1 (0 -> 624ms): 14-FRAME OPAQUE PURE-DRAWN GEAR 5 IMPACT CUTS
  // --------------------------------------------------------------------------
  if (elapsed < G5_OPAQUE_END_MS) {
    const paths = getG5Paths();

    // Beat 0 (0..44ms, Video F1–2): Pitch-black punch-in + subtle crimson Haki pre-crack
    if (elapsed < 44) {
      ctx.fillStyle = "#050507";
      ctx.fillRect(0, 0, w, h);
      if (elapsed >= 22) {
        drawG5HaoshokuBolt(
          ctx,
          cx - minDim * 0.08,
          cy + minDim * 0.04,
          cx + minDim * 0.22,
          cy - minDim * 0.14,
          18,
          2.2,
          11
        );
      }
      return;
    }

    // Beat 1 (44..90ms, Video F3): Silhouette + mint steam + mauve wave + 7 glowing red orbs
    if (elapsed < 90 && paths) {
      drawG5Frame3(ctx, w, h, paths);
      return;
    }

    // Beat 2 (90..140ms, Video F4): Rose-white cross-grid + red-eyed kick-back silhouette
    if (elapsed < 140 && paths) {
      drawG5Frame4(ctx, w, h, paths);
      return;
    }

    // Beat 3 (140..188ms, Video F5): Stark B&W fiery silhouette + wide white grin + outer Haki bolts
    if (elapsed < 188 && paths) {
      drawG5MonoVectorCut(ctx, w, h, "#050507", "#FFFFFF", paths.f5WhiteInk, 1.016);
      drawG5HaoshokuBolt(ctx, w * 0.24, h * 0.34, w * 0.02, h * 0.06, 34, 4.4, 53);
      drawG5HaoshokuBolt(ctx, w * 0.74, h * 0.62, w * 0.98, h * 0.92, 38, 4.6, 59);
      return;
    }

    // Beat 4 (188..314ms, Video F6–8 — HELD 3 FRAMES): Iconic hatched toothy grin!
    if (elapsed < 314 && paths) {
      const holdIdx = elapsed < 230 ? 0 : elapsed < 272 ? 1 : 2;
      const scaleBoost = 1.0 + holdIdx * 0.022;
      const jx = holdIdx === 1 ? -1.8 : holdIdx === 2 ? 1.6 : 0;
      const jy = holdIdx === 1 ? 1.2 : holdIdx === 2 ? -1.4 : 0;
      drawG5MonoVectorCut(ctx, w, h, "#050507", "#FFFFFF", paths.f6GrinWhiteInk, scaleBoost, jx, jy);
      return;
    }

    // Beat 5 (314..364ms, Video F9): Wide-open roaring "AHAHA" ink burst + Conqueror's Haki bolts!
    if (elapsed < 364 && paths) {
      drawG5MonoVectorCut(ctx, w, h, "#FFFFFF", "#06050A", paths.f9RoarBlackInk, 1.012);
      drawG5HaoshokuBolt(ctx, cx * 0.85, cy * 0.72, w * 0.04, h * 0.16, 42, 4.0, 91);
      drawG5HaoshokuBolt(ctx, cx * 1.15, cy * 0.78, w * 0.96, h * 0.88, 44, 4.2, 97);
      return;
    }

    // Beat 6 (364..414ms, Video F10): High white-sky roar + billowing black smoke border
    if (elapsed < 414 && paths) {
      drawG5MonoVectorCut(ctx, w, h, "#FFFFFF", "#06050A", paths.f10SkyRoarBlackInk, 1.016);
      return;
    }

    // Beat 7 (414..492ms, Video F11–12 — HELD 2 FRAMES): Blinding white blowout + charcoal lines
    if (elapsed < 492) {
      const holdStep = elapsed < 452 ? 0 : 1;
      drawG5Frame11Blowout(ctx, w, h, holdStep);
      return;
    }

    // Beat 8 (492..558ms, Video F13): Procedural 3D cel-shaded Gomu Gomu no Mi Devil Fruit
    if (elapsed < 558) {
      drawG5Frame13DevilFruitCel(ctx, w, h);
      return;
    }

    // Beat 9 (558..624ms, Video F14): Procedural inverted white-paper pen-and-ink Devil Fruit sketch
    drawG5Frame14DevilFruitSketch(ctx, w, h);
    return;
  }

  // --------------------------------------------------------------------------
  // PART 2 (624 -> 1120ms): FRAMES 15–28 AWAKENING REVEAL + CONQUEROR'S HAKI LIGHTNING!
  // Golden-yellow cross flare (left) + Cyan-blue cross flares (right/left)
  // + Blazing horizontal magenta-pink Gear 5 lightning rip + Radial Haoshoku Haki bolts!
  // --------------------------------------------------------------------------
  const revealElapsed = elapsed - G5_OPAQUE_END_MS;
  const revealDuration = Math.max(1, duration - G5_OPAQUE_END_MS);
  const rt = clamp01(revealElapsed / revealDuration);
  const fade = Math.max(0, 1 - rt);
  const stepIdx = Math.floor(revealElapsed / 36); // crisp ~28fps stepped sakuga lightning cadence

  // 1. Brief luminous warm-white exposure flash bridging Frame 14 white ink into live page
  if (rt < 0.16) {
    const flashA = (1 - rt / 0.16) * 0.46;
    ctx.fillStyle = `rgba(255, 253, 244, ${flashA.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // 2. Giant Golden-Yellow 4-Point Cross Lens Flare (left: x=17.5%, y=36%)
  //    Peaks strongly on Frame 15 (rt=0..0.22), surges back on Frame 20 (rt=0.34..0.64)
  const goldPulse1 = (1 - smoothstep(0.08, 0.28, rt)) * 1.0;
  const goldPulse2 = smoothstep(0.32, 0.44, rt) * (1 - smoothstep(0.52, 0.78, rt)) * 0.92;
  const goldIntensity = Math.max(goldPulse1, goldPulse2);
  if (goldIntensity > 0.01) {
    drawG5CrossLensFlare(
      ctx,
      w,
      h,
      w * 0.175,
      h * 0.36,
      goldIntensity,
      { outer: "245, 158, 11", mid: "253, 224, 71", core: "255, 253, 232" },
      0.95 + 0.22 * goldIntensity,
      minDim * 0.28
    );
  }

  // 3. Electric Cyan-Blue 4-Point Cross Lens Flares (Frames 15–22)
  if (rt < 0.16) {
    const starA = (1 - rt / 0.16) * 0.95;
    drawG5MiniStarFlare(ctx, w * 0.82, h * 0.56, minDim * 0.085, starA, "56, 189, 248");
  }

  const cyanMain = smoothstep(0.07, 0.16, rt) * (1 - smoothstep(0.24, 0.42, rt));
  if (cyanMain > 0.01) {
    drawG5CrossLensFlare(
      ctx,
      w,
      h,
      w * 0.86,
      h * 0.72,
      cyanMain,
      { outer: "14, 165, 233", mid: "125, 211, 252", core: "255, 255, 255" },
      0.85 + 0.3 * cyanMain,
      minDim * 0.24
    );
  }

  const cyanEcho = smoothstep(0.28, 0.40, rt) * (1 - smoothstep(0.50, 0.74, rt)) * 0.55;
  if (cyanEcho > 0.01) {
    drawG5CrossLensFlare(
      ctx,
      w,
      h,
      w * 0.12,
      h * 0.52,
      cyanEcho * 0.85,
      { outer: "37, 99, 235", mid: "96, 165, 250", core: "224, 242, 254" },
      0.7,
      minDim * 0.18
    );
    drawG5CrossLensFlare(
      ctx,
      w,
      h,
      w * 0.85,
      h * 0.44,
      cyanEcho,
      { outer: "14, 165, 233", mid: "96, 165, 250", core: "224, 242, 254" },
      0.65,
      minDim * 0.16
    );
  }

  // 4. Blazing Horizontal Magenta-Pink & White Gear 5 Lightning Rip across lower viewport (Frames 16–26)
  drawG5HorizontalPinkLightning(ctx, w, h, rt, stepIdx);

  // 5. FULL-VIEWPORT CONQUEROR'S HAKI (HAOSHOKU) LIGHTNING AFTERSHOCK!
  //    Crackling pitch-black ink core + searing crimson-red aura bolts ripping radially outward
  const hakiFade = 1 - smoothstep(0.62, 1.0, rt);
  if (hakiFade > 0.02) {
    const boltCount = rt < 0.45 ? 7 : rt < 0.76 ? 5 : 3;
    for (let b = 0; b < boltCount; b++) {
      const seed = stepIdx * 71 + b * 17 + 13;
      const a =
        (b / boltCount) * Math.PI * 2 +
        (g5Hash(seed * 1.9) - 0.5) * 0.65 +
        stepIdx * 0.37;
      const startR = minDim * (0.12 + g5Hash(seed * 2.7) * 0.2);
      const endR = maxR * (0.68 + g5Hash(seed * 4.3) * 0.34);
      const drift = (g5Hash(seed * 5.9) - 0.5) * 0.42;
      drawG5HaoshokuBolt(
        ctx,
        cx + Math.cos(a) * startR,
        cy + Math.sin(a) * startR,
        cx + Math.cos(a + drift) * endR,
        cy + Math.sin(a + drift) * endR,
        38 * (0.45 + fade * 0.55),
        (2.6 + g5Hash(seed * 8.1) * 2.4) * (0.38 + hakiFade * 0.62),
        seed
      );
    }
  }
}

// ============================================================================
// ARMAMENT HAKI: CARD ACTION SWEEP (the Haki Radio uses Ink)
// ============================================================================
// Pure directional left-to-right obsidian lacquer wave (zero circles, zero text):
//   - Phase 1 (0..295ms): Leading Busoshoku Koka wavefront sweeps left -> right
//     across the entire viewport and page, coating it in glossy obsidian steel.
//   - Phase 2 (315..720ms): Trailing metallic release seam glides left -> right,
//     peeling the obsidian veil off the page background and leaving the hardening
//     exclusively on the components.

const ARMAMENT_EDGE_STEPS = 20;
const armamentLeadXs = new Float32Array(ARMAMENT_EDGE_STEPS + 1);
const armamentTrailXs = new Float32Array(ARMAMENT_EDGE_STEPS + 1);
const armamentYs = new Float32Array(ARMAMENT_EDGE_STEPS + 1);

export function renderArmamentSweepFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
  duration: number,
  isDark = false
) {
  const leadDuration = 295;
  const trailStart = 315;
  const trailDuration = Math.max(1, duration - trailStart);

  const pLead = clamp01(elapsed / leadDuration);
  const pTrail = clamp01((elapsed - trailStart) / trailDuration);

  // Strong ease-out matching --ease-out: cubic-bezier(0.23, 1, 0.32, 1)
  const eLead = 1 - Math.pow(1 - pLead, 3.0);
  const eTrail = 1 - Math.pow(1 - pTrail, 2.7);

  const slant = Math.min(w * 0.085, 110);
  const waveAmp = Math.min(w * 0.012, 15);
  const overshoot = slant + waveAmp + 48;

  const leadBaseX = -waveAmp - 24 + eLead * (w + overshoot + 24);
  const trailBaseX =
    elapsed <= trailStart
      ? -waveAmp - 28
      : -waveAmp - 28 + eTrail * (w + overshoot + 36);

  if (trailBaseX - slant - waveAmp > w + 24) return;

  const leadPhase = pLead * 5.2;
  const trailPhase = 1.9 + pTrail * 4.8;

  for (let i = 0; i <= ARMAMENT_EDGE_STEPS; i++) {
    const f = i / ARMAMENT_EDGE_STEPS;
    armamentYs[i] = f * h;
    const leadRipple =
      Math.sin(f * Math.PI * 3.5 + leadPhase) * waveAmp * 0.65 +
      Math.sin(f * Math.PI * 7.0 - leadPhase * 1.35) * waveAmp * 0.35;
    const trailRipple =
      Math.sin(f * Math.PI * 3.5 + trailPhase) * waveAmp * 0.6 +
      Math.sin(f * Math.PI * 6.5 - trailPhase * 1.25) * waveAmp * 0.32;

    armamentLeadXs[i] = leadBaseX - f * slant + leadRipple;
    armamentTrailXs[i] = trailBaseX - f * slant + trailRipple;
  }

  const traceEdge = (xs: Float32Array) => {
    ctx.beginPath();
    ctx.moveTo(xs[0], armamentYs[0]);
    for (let i = 1; i <= ARMAMENT_EDGE_STEPS; i++) {
      ctx.lineTo(xs[i], armamentYs[i]);
    }
  };

  // 1. Clipped Glossy Busoshoku Koka Obsidian Lacquer Sheet between [trailEdge, leadEdge]
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(armamentTrailXs[0], armamentYs[0]);
  for (let i = 0; i <= ARMAMENT_EDGE_STEPS; i++) {
    ctx.lineTo(armamentLeadXs[i], armamentYs[i]);
  }
  for (let i = ARMAMENT_EDGE_STEPS; i >= 0; i--) {
    ctx.lineTo(armamentTrailXs[i], armamentYs[i]);
  }
  ctx.closePath();
  ctx.clip();

  // Mirror-lacquered obsidian steel base gradient matching .haki-armament-surface
  const baseGrad = ctx.createLinearGradient(0, 0, w, h * 0.85);
  if (isDark) {
    baseGrad.addColorStop(0.0, "rgba(38, 28, 60, 0.95)");
    baseGrad.addColorStop(0.22, "rgba(5, 3, 10, 0.97)");
    baseGrad.addColorStop(0.46, "rgba(27, 20, 44, 0.95)");
    baseGrad.addColorStop(0.55, "rgba(64, 46, 94, 0.94)");
    baseGrad.addColorStop(0.68, "rgba(4, 3, 8, 0.98)");
    baseGrad.addColorStop(1.0, "rgba(34, 24, 54, 0.95)");
  } else {
    baseGrad.addColorStop(0.0, "rgba(30, 20, 48, 0.94)");
    baseGrad.addColorStop(0.24, "rgba(7, 5, 13, 0.96)");
    baseGrad.addColorStop(0.48, "rgba(25, 17, 40, 0.94)");
    baseGrad.addColorStop(0.56, "rgba(48, 32, 74, 0.93)");
    baseGrad.addColorStop(0.7, "rgba(5, 3, 9, 0.97)");
    baseGrad.addColorStop(1.0, "rgba(32, 21, 52, 0.94)");
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Gliding diagonal anime lacquer reflection facets sweeping slightly faster left -> right
  const progress = clamp01(elapsed / duration);
  const facetShift = -w * 0.25 + progress * w * 1.55;
  const drawFacet = (offsetX: number, widthPx: number, fill: string) => {
    const x0 = facetShift + offsetX;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + widthPx, 0);
    ctx.lineTo(x0 + widthPx - slant * 2.1, h);
    ctx.lineTo(x0 - slant * 2.1, h);
    ctx.closePath();
    ctx.fill();
  };

  drawFacet(-w * 0.24, w * 0.11, isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(255, 255, 255, 0.11)");
  drawFacet(-w * 0.1, w * 0.032, isDark ? "rgba(253, 224, 71, 0.24)" : "rgba(192, 132, 252, 0.22)");
  drawFacet(w * 0.04, w * 0.16, isDark ? "rgba(232, 121, 249, 0.16)" : "rgba(168, 85, 247, 0.17)");
  drawFacet(w * 0.22, w * 0.045, isDark ? "rgba(255, 255, 255, 0.3)" : "rgba(255, 255, 255, 0.24)");
  drawFacet(w * 0.29, w * 0.065, isDark ? "rgba(251, 191, 36, 0.22)" : "rgba(251, 191, 36, 0.16)");

  // Subtle horizontal left-to-right metallic speed sheen streaks inside the obsidian coating
  ctx.lineCap = "round";
  for (let s = 0; s < 10; s++) {
    const y = ((s + 0.5) / 10) * h + Math.sin(s * 2.3) * 18;
    const len = w * (0.14 + (s % 3) * 0.08);
    const xStart = -len + ((progress * 1.65 + s * 0.19) % 1.35) * (w + len);
    const streakGrad = ctx.createLinearGradient(xStart, y, xStart + len, y);
    streakGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    streakGrad.addColorStop(
      0.55,
      s % 3 === 0
        ? isDark
          ? "rgba(251, 191, 36, 0.26)"
          : "rgba(192, 132, 252, 0.24)"
        : "rgba(255, 255, 255, 0.18)"
    );
    streakGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.strokeStyle = streakGrad;
    ctx.lineWidth = s % 2 === 0 ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(xStart, y);
    ctx.lineTo(xStart + len, y);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Luminous Leading Wavefront Seam (Phase 1: Left -> Right Coating Edge)
  if (pLead > 0.005 && pLead < 0.995) {
    const leadAlpha = smoothstep(0, 0.08, pLead) * (1 - smoothstep(0.86, 1.0, pLead));
    if (leadAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = leadAlpha;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      // Soft outer Ryuo aura
      traceEdge(armamentLeadXs);
      ctx.strokeStyle = isDark ? "rgba(251, 191, 36, 0.36)" : "rgba(168, 85, 247, 0.38)";
      ctx.lineWidth = 34;
      ctx.stroke();

      // Vibrant Busoshoku purple-magenta rim
      traceEdge(armamentLeadXs);
      ctx.strokeStyle = isDark ? "#F59E0B" : "#C084FC";
      ctx.lineWidth = 13;
      ctx.stroke();

      // Molten Ryuo accent rim
      traceEdge(armamentLeadXs);
      ctx.strokeStyle = isDark ? "#E879F9" : "#FBBF24";
      ctx.lineWidth = 5.5;
      ctx.stroke();

      // Razor-sharp chrome specular core
      traceEdge(armamentLeadXs);
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Crisp metallic sparks trailing just behind the advancing leading edge
      for (let k = 0; k < 12; k++) {
        const idx = Math.min(ARMAMENT_EDGE_STEPS, Math.round((k + 0.5) * (ARMAMENT_EDGE_STEPS / 12)));
        const ex = armamentLeadXs[idx] - 10 - (k % 4) * 14;
        const ey = armamentYs[idx] + Math.sin(k * 3.1 + leadPhase) * 10;
        const sparkLen = 14 + (k % 3) * 12;
        ctx.strokeStyle = k % 3 === 0 ? "#FDE047" : "#FFFFFF";
        ctx.lineWidth = k % 2 === 0 ? 2.2 : 1.4;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - sparkLen, ey + 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 3. Luminous Trailing Release Seam (Phase 2: Left -> Right Unveil Leaving Components Coated)
  if (pTrail > 0.005 && pTrail < 0.995) {
    const trailAlpha = smoothstep(0, 0.1, pTrail) * (1 - smoothstep(0.84, 1.0, pTrail));
    if (trailAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = trailAlpha;

      // Soft fading specular feather just left of the trailing edge so the page reveals liquid-smooth
      const featherW = 92;
      ctx.beginPath();
      ctx.moveTo(armamentTrailXs[0], armamentYs[0]);
      for (let i = 1; i <= ARMAMENT_EDGE_STEPS; i++) {
        ctx.lineTo(armamentTrailXs[i], armamentYs[i]);
      }
      for (let i = ARMAMENT_EDGE_STEPS; i >= 0; i--) {
        ctx.lineTo(armamentTrailXs[i] - featherW, armamentYs[i]);
      }
      ctx.closePath();
      const midTrailX = armamentTrailXs[ARMAMENT_EDGE_STEPS >> 1];
      const featherGrad = ctx.createLinearGradient(midTrailX - featherW, 0, midTrailX, 0);
      featherGrad.addColorStop(0, "rgba(168, 85, 247, 0)");
      featherGrad.addColorStop(
        0.72,
        isDark ? "rgba(251, 191, 36, 0.18)" : "rgba(168, 85, 247, 0.22)"
      );
      featherGrad.addColorStop(1, "rgba(255, 255, 255, 0.34)");
      ctx.fillStyle = featherGrad;
      ctx.fill();

      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      traceEdge(armamentTrailXs);
      ctx.strokeStyle = isDark ? "rgba(251, 191, 36, 0.34)" : "rgba(168, 85, 247, 0.36)";
      ctx.lineWidth = 24;
      ctx.stroke();

      traceEdge(armamentTrailXs);
      ctx.strokeStyle = isDark ? "#FBBF24" : "#E879F9";
      ctx.lineWidth = 7;
      ctx.stroke();

      traceEdge(armamentTrailXs);
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.restore();
    }
  }
}
