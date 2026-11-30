"use client";

/**
 * High-craft Canvas 2D anime activation VFX renderers for Luffy's Gears 2, 3, and 4:
 *
 * - Gear 2 (Enies Lobby Rooftop): Flushed rosy-pink pressurized heat glow + dense,
 *   continuous wavy white anime steam plumes billowing rapidly upward across the viewport.
 * - Gear 3 (Bone Balloon): Clean, non-obscuring golden-amber air-pump expansion waves
 *   and deflation hiss wisps synced with the whole-page CSS balloon inflate/deflate ripple.
 * - Gear 4 (Boundman Transformation): Faithful 4-beat anime cut:
 *     1) Armament obsidian-crimson pressure coil & whipping white steam wisps
 *     2) Deep violet Haki backdrop with thick white-and-charcoal smoky tendrils tracing
 *        the symmetrical ornate Boundman flame-spiral crest + dramatic camera pull-back
 *     3) Snap ignition to bold glossy obsidian & crimson-red flame armor markings
 *     4) Blinding white radial burst beams & billowing pale-blue steam parting outward
 */

export const GEAR_ACTIVATION_DURATIONS = {
  gear2: 1480,
  gear3: 1180,
  gear4: 1520,
} as const;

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
  const env = fadeIn * fadeOut * p.alpha;
  if (env <= 0.008) return;

  const baseHalfW = Math.max(12, w * p.halfWidthFrac);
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
  ctx.fillStyle = coreGrad;
  ctx.fill();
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
  const heatEnv = heatIn * heatOut;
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
  const bankEnv = bankIn * bankOut;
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

    const drawPumpRing = (p: number, width: number, color: string, haloColor: string) => {
      if (p <= 0 || p >= 1) return;
      const eased = easeOutCubic(p);
      const r = 36 + eased * maxR * 0.96;
      const alpha = (1 - smoothstep(0.42, 1.0, p)) * smoothstep(0, 0.12, p);
      if (alpha <= 0.01) return;

      ctx.save();
      ctx.globalAlpha = alpha;
      // Soft golden air cushion halo
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = haloColor;
      ctx.lineWidth = width * 2.4;
      ctx.stroke();

      // Crisp segmented anime air-puff ring
      ctx.setLineDash([r * 0.34, r * 0.12, r * 0.18, r * 0.14]);
      ctx.beginPath();
      ctx.arc(cx, cy, r, p * 0.6, p * 0.6 + Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();
    };

    drawPumpRing(p1, 5.5, "#F59E0B", "rgba(254, 243, 199, 0.42)");
    drawPumpRing(p2, 4.0, "#FFFFFF", "rgba(217, 119, 6, 0.28)");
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
        const rOuter = maxR * (0.94 - dp * 0.34);
        const rInner = rOuter - Math.min(w, h) * (0.09 + (i % 3) * 0.03) * (1 - dp * 0.4);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
        ctx.lineTo(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner);
        ctx.strokeStyle =
          i % 2 === 0
            ? `rgba(255, 255, 255, ${(0.62 * dAlpha).toFixed(3)})`
            : `rgba(245, 158, 11, ${(0.5 * dAlpha).toFixed(3)})`;
        ctx.lineWidth = (i % 2 === 0 ? 3.5 : 2.2) * (1 - dp * 0.35);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

// ============================================================================
// GEAR 4: BOUNDMAN WHITE-SMOKE FORMATION (Faithful Anime Video + Reference Frame)
// ============================================================================
// Renders the exact filled billowing white-and-charcoal-grey smoke mass with
// blazing pure-white luminous rims that sweeps across the screen, parts around
// the symmetrical Gear 4 Boundman Haki pattern (twin inward-curling spirals,
// hourglass collar, 4 rising tendrils, chunky lower lobes, and razor-sharp
// inward-pointing lower white crescent horns), pulls back dramatically, and
// bursts outward into pale-lavender steam.

let cachedG4SmokeTile: HTMLCanvasElement | null = null;
let cachedG4WorkCanvas: HTMLCanvasElement | null = null;
let cachedG4MaskCanvas: HTMLCanvasElement | null = null;
let cachedG4BloomCanvas: HTMLCanvasElement | null = null;

/**
 * Builds a seamless 512×512 tileable painted Toei anime smoke cloud texture once.
 * Velvety charcoal-grey cloud pockets + pure white billowing steam crests with
 * zero spotted dots and zero per-frame cost.
 */
function getG4SmokeTile(): HTMLCanvasElement | null {
  if (cachedG4SmokeTile) return cachedG4SmokeTile;
  if (typeof document === "undefined") return null;

  const size = 512;
  const tile = document.createElement("canvas");
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext("2d");
  if (!tctx) return null;

  // Silky bright mist base so grey billows stay atmospheric while edges blaze pure white
  tctx.fillStyle = "#DFE3EC";
  tctx.fillRect(0, 0, size, size);

  let seed = 7331;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const layers = [
    // Velvety charcoal-slate cloud billows (exact moody smoke core of the attached pic)
    { count: 16, minR: 115, maxR: 205, rgb: "66, 70, 84", a0: 0.46, a1: 0.18 },
    // Soft luminous white steam crests separating the grey pockets
    { count: 18, minR: 92, maxR: 170, rgb: "255, 255, 255", a0: 0.62, a1: 0.26 },
    // Mid-scale rolling smoke eddies
    { count: 16, minR: 68, maxR: 138, rgb: "78, 82, 98", a0: 0.36, a1: 0.14 },
    // Soft bright mist wisps
    { count: 16, minR: 56, maxR: 118, rgb: "250, 252, 255", a0: 0.50, a1: 0.20 },
  ];

  for (const layer of layers) {
    for (let i = 0; i < layer.count; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = layer.minR + rand() * (layer.maxR - layer.minR);
      const ry = rx * (0.68 + rand() * 0.64);
      for (let ox = -size; ox <= size; ox += size) {
        for (let oy = -size; oy <= size; oy += size) {
          const px = x + ox;
          const py = y + oy;
          if (px + rx < 0 || px - rx > size || py + ry < 0 || py - ry > size) continue;
          tctx.save();
          tctx.translate(px, py);
          tctx.scale(1, ry / rx);
          const g = tctx.createRadialGradient(0, 0, 0, 0, 0, rx);
          g.addColorStop(0, `rgba(${layer.rgb}, ${layer.a0})`);
          g.addColorStop(0.55, `rgba(${layer.rgb}, ${layer.a1})`);
          g.addColorStop(1, `rgba(${layer.rgb}, 0)`);
          tctx.fillStyle = g;
          tctx.beginPath();
          tctx.arc(0, 0, rx, 0, Math.PI * 2);
          tctx.fill();
          tctx.restore();
        }
      }
    }
  }

  cachedG4SmokeTile = tile;
  return tile;
}

/**
 * Reusable offscreen buffers for seamless Toei-style optical glow compositing:
 *  - workCanvas (1x capped at 1280w): crisp composited white-and-grey smoke mass
 *  - maskCanvas (0.35x): merged inverted silhouette mask for seamless Gaussian inner white rim
 *  - bloomCanvas (0.35x): merged white smoke mask for seamless Gaussian outer radiant bloom
 * Zero overlap seams at tendril/spiral roots and zero concentric stroke banding!
 */
function getG4Buffers(w: number, h: number): {
  workCanvas: HTMLCanvasElement;
  workCtx: CanvasRenderingContext2D;
  maskCanvas: HTMLCanvasElement;
  maskCtx: CanvasRenderingContext2D;
  bloomCanvas: HTMLCanvasElement;
  bloomCtx: CanvasRenderingContext2D;
  workScale: number;
  lowW: number;
  lowH: number;
} | null {
  if (typeof document === "undefined") return null;
  if (!cachedG4WorkCanvas) cachedG4WorkCanvas = document.createElement("canvas");
  if (!cachedG4MaskCanvas) cachedG4MaskCanvas = document.createElement("canvas");
  if (!cachedG4BloomCanvas) cachedG4BloomCanvas = document.createElement("canvas");

  const workScale = Math.min(1, 1280 / Math.max(w, 1));
  const bw = Math.max(1, Math.round(w * workScale));
  const bh = Math.max(1, Math.round(h * workScale));
  const lowW = Math.max(1, Math.round(bw * 0.36));
  const lowH = Math.max(1, Math.round(bh * 0.36));

  if (cachedG4WorkCanvas.width !== bw || cachedG4WorkCanvas.height !== bh) {
    cachedG4WorkCanvas.width = bw;
    cachedG4WorkCanvas.height = bh;
  }
  if (cachedG4MaskCanvas.width !== lowW || cachedG4MaskCanvas.height !== lowH) {
    cachedG4MaskCanvas.width = lowW;
    cachedG4MaskCanvas.height = lowH;
  }
  if (cachedG4BloomCanvas.width !== lowW || cachedG4BloomCanvas.height !== lowH) {
    cachedG4BloomCanvas.width = lowW;
    cachedG4BloomCanvas.height = lowH;
  }

  const workCtx = cachedG4WorkCanvas.getContext("2d");
  const maskCtx = cachedG4MaskCanvas.getContext("2d");
  const bloomCtx = cachedG4BloomCanvas.getContext("2d");
  if (!workCtx || !maskCtx || !bloomCtx) return null;

  return {
    workCanvas: cachedG4WorkCanvas,
    workCtx,
    maskCanvas: cachedG4MaskCanvas,
    maskCtx,
    bloomCanvas: cachedG4BloomCanvas,
    bloomCtx,
    workScale,
    lowW,
    lowH,
  };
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
const G4_RIBBON_STEPS = 40;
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
  const lowerSamples = 20;
  const upperSamples = 38;
  const tmp = { x: 0, y: 0 };

  const emitSide = (sign: -1 | 1, reverse: boolean) => {
    // Interpolate the razor white tip smoothly inward during early entry
    const tipPull = layout.tipRetract;

    const sampleLower = (i: number) => {
      const u = i / lowerSamples;
      const pt = sampleCatmullRom(G4_LOWER_WING_ARC, u);
      const pullWeight = smoothstep(0.35, 1.0, u) * tipPull;
      const nx = pt.x - pullWeight * 0.42;
      const ny = pt.y - pullWeight * 0.22;
      mapG4Pt(nx, ny, sign, layout, tmp);
    };

    const sampleUpper = (i: number) => {
      const u = i / upperSamples;
      const pt = sampleCatmullRom(G4_LOBE_TO_NECK_ARC, u);
      const pullWeight = (1 - smoothstep(0.0, 0.28, u)) * tipPull;
      const nx = pt.x - pullWeight * 0.42;
      const ny = pt.y - pullWeight * 0.22;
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
  const unit = Math.min(layout.sx, layout.sy);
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
  const upperHalfW = maxDim * (0.044 + swellFrac * swellFrac * 0.44);
  const lowerHalfW = maxDim * (0.036 + swellFrac * swellFrac * 0.34);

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

/**
 * Draws a soft billowing pale-lavender white steam cloud puff.
 */
function drawG4BurstSteamPuff(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rad: number,
  alpha: number
) {
  if (alpha <= 0.008 || rad <= 2) return;
  const g = ctx.createRadialGradient(x, y, rad * 0.05, x, y, rad);
  g.addColorStop(0, `rgba(255, 255, 255, ${(0.78 * alpha).toFixed(3)})`);
  g.addColorStop(0.48, `rgba(232, 234, 252, ${(0.44 * alpha).toFixed(3)})`);
  g.addColorStop(0.8, `rgba(196, 198, 236, ${(0.14 * alpha).toFixed(3)})`);
  g.addColorStop(1, "rgba(196, 198, 236, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.fill();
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

export function renderGear4TransformationFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
  duration: number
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
  //                  churning volumetric grey/charcoal clouds inside blazing pure-white
  //                  glowing rims, living heat-ripple tendrils & violet Haki depth
  //   0.66 -> 0.78 : Boundman Haki pressure lock + crimson-white rim flare
  //   0.74 -> 1.00 : White smoke parts wide outward + pale-lavender radial steam burst
  // ==========================================================================

  const rawEntryP = clamp01(progress / 0.34);
  const exitRaw = clamp01((progress - 0.74) / 0.26);
  const exitEase = exitRaw * exitRaw;

  // Dramatic anime camera pull-back during the hero hold (0:05 -> 0:06), then burst push-out!
  const pullBackT = smoothstep(0.22, 0.74, progress);
  const zoom = 1.16 - pullBackT * 0.18 + exitEase * 0.40;

  // Isotropic-safe pattern scale so twin spirals stay circular on narrow mobile screens too
  const sx = w * 0.50 * zoom;
  const sy =
    w < h
      ? Math.min(h * 0.50, w * 0.44) * zoom
      : h * 0.50 * zoom;

  const layout: G4FrameLayout = {
    cx,
    cy,
    sx,
    sy,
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
  // 2. SEAMLESS TOEI OPTICAL-GLOW COMPOSITED WHITE SMOKE MASS
  //    a) Build merged white smoke alpha mask on workCanvas (envelope - silhouette cutout)
  //    b) Capture exact merged cutout on low-res maskCanvas + merged white on bloomCanvas
  //    c) Fill workCanvas interior with churning 2-layer volumetric grey anime smoke (source-atop)
  //    d) Blur merged cutout back onto workCanvas (source-atop) -> ZERO-SEAM, ZERO-BANDING
  //       pure blazing #FFFFFF inner edge fading smoothly into charcoal-grey clouds!
  //    e) Draw blurred bloomCanvas onto main canvas -> ZERO-SEAM radiant outer white glow!
  // --------------------------------------------------------------------------
  const bufs = smokeEnv > 0.008 ? getG4Buffers(w, h) : null;
  if (bufs) {
    const {
      workCanvas,
      workCtx: sctx,
      maskCanvas,
      maskCtx: mctx,
      bloomCanvas,
      bloomCtx: bctx,
      workScale: bScale,
      lowW,
      lowH,
    } = bufs;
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

    // 2c. Fill ONLY the white smoke shape with churning 2-layer volumetric grey anime smoke!
    sctx.globalCompositeOperation = "source-atop";
    const tile = getG4SmokeTile();
    if (tile) {
      const pat = sctx.createPattern(tile, "repeat");
      if (pat) {
        // Layer 1: Primary billowing charcoal/silver smoke drifting smoothly upward
        const driftX1 = Math.sin(elapsedSec * 1.9) * 44 * bScale;
        const driftY1 = -elapsedSec * 175 * bScale;
        sctx.save();
        sctx.globalAlpha = 0.96;
        sctx.translate(driftX1, driftY1);
        sctx.fillStyle = pat;
        sctx.fillRect(-driftX1, -driftY1, bw, bh);
        sctx.restore();

        // Layer 2: Larger counter-swirling cloud layer for true volumetric Toei depth
        const driftX2 = -Math.sin(elapsedSec * 1.4 + 1.1) * 52 * bScale;
        const driftY2 = -elapsedSec * 96 * bScale;
        sctx.save();
        sctx.globalAlpha = 0.56;
        sctx.translate(driftX2, driftY2);
        sctx.scale(1.36, 1.36);
        sctx.fillStyle = pat;
        sctx.fillRect(-driftX2 / 1.36, -driftY2 / 1.36, bw / 1.36, bh / 1.36);
        sctx.restore();
      }
    }

    // 2d. ZERO-SEAM, ZERO-BANDING GAUSSIAN PURE-WHITE INNER RIM (source-atop!)
    //     Drawing the merged inverted cutout (`maskCanvas`) with Gaussian blur into `workCanvas`
    //     makes EVERY single boundary pixel blazing pure #FFFFFF fading organically ~28px
    //     inward into the velvety dark-grey smoke clouds (while outer viewport borders stay smoky!).
    const innerWidePx = Math.max(10, Math.round(Math.min(bw, bh) * 0.038));
    const innerTightPx = Math.max(4, Math.round(Math.min(bw, bh) * 0.014));
    const supportsFilter = typeof sctx.filter === "string";

    sctx.save();
    sctx.globalCompositeOperation = "source-atop";
    if (supportsFilter) {
      sctx.filter = `blur(${innerWidePx}px)`;
      sctx.globalAlpha = 0.96;
      sctx.drawImage(maskCanvas, 0, 0, bw, bh);

      sctx.filter = `blur(${innerTightPx}px)`;
      sctx.globalAlpha = 1.0;
      sctx.drawImage(maskCanvas, 0, 0, bw, bh);
      sctx.drawImage(maskCanvas, 0, 0, bw, bh);
      sctx.filter = "none";
    } else {
      sctx.shadowColor = "#FFFFFF";
      sctx.shadowBlur = innerWidePx;
      sctx.drawImage(maskCanvas, 0, 0, bw, bh);
      sctx.shadowBlur = innerTightPx;
      sctx.drawImage(maskCanvas, 0, 0, bw, bh);
    }
    sctx.restore();

    // Brighten the white smoke smoothly during the peak Haki lock flash
    if (lockPulse > 0.02) {
      sctx.fillStyle = `rgba(255, 255, 255, ${(0.32 * lockPulse).toFixed(3)})`;
      sctx.fillRect(0, 0, bw, bh);
    }

    sctx.restore();

    // ------------------------------------------------------------------------
    // 3. ZERO-SEAM RADIANT OUTER ANIME BLOOM + COMPOSITE WHITE SMOKE ONTO SCREEN!
    // ------------------------------------------------------------------------
    const outerWidePx = Math.max(10, Math.round(minDim * 0.030));
    const outerTightPx = Math.max(4, Math.round(minDim * 0.010));

    ctx.save();
    ctx.globalAlpha = smokeEnv;

    // 3a. Optional brief crimson Haki heat aura behind the white bloom at peak lock (0:06->0:07)
    if (lockPulse > 0.06) {
      ctx.save();
      ctx.globalAlpha = smokeEnv * lockPulse * 0.55;
      ctx.shadowColor = "rgba(239, 68, 68, 0.95)";
      ctx.shadowBlur = Math.max(14, minDim * 0.04);
      ctx.drawImage(bloomCanvas, 0, 0, w, h);
      ctx.restore();
    }

    // 3b. Silky radiant pure-white outer bloom bleeding off the merged white smoke onto the screen
    ctx.save();
    if (supportsFilter) {
      ctx.filter = `blur(${outerWidePx}px)`;
      ctx.globalAlpha = smokeEnv * 0.62;
      ctx.drawImage(bloomCanvas, 0, 0, w, h);

      ctx.filter = `blur(${outerTightPx}px)`;
      ctx.globalAlpha = smokeEnv * 0.88;
      ctx.drawImage(bloomCanvas, 0, 0, w, h);
      ctx.filter = "none";
    } else {
      ctx.shadowColor = "rgba(255, 255, 255, 0.96)";
      ctx.shadowBlur = outerWidePx;
      ctx.globalAlpha = smokeEnv * 0.85;
      ctx.drawImage(bloomCanvas, 0, 0, w, h);
    }
    ctx.restore();

    // 3c. Crisp composited volumetric white-and-grey anime smoke cleanly over the screen!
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
