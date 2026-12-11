"use client";

import { clamp, easeInOutCubic, easeOutCubic, lerp } from "./toonHelpers";
import { traceWindTunnelCloudEdge } from "./toonBatAndRunHelpers";

export interface ProgressToRunwayOptions {
  viewportW: number;
  viewportH: number;
  barCenterX: number;
  barCenterY: number;
  barW: number;
  barH: number;
  progressFill: number;
  /** 0 = normal 40px pill, 1 = flattened 11px pancake dough */
  squashFrac: number;
  /** Vertical dip during Luffy's impact squash */
  dipY: number;
  /** 0 = squashed flat bar, 1 = full-width 2.5D marathon running track */
  runwayFrac: number;
  /** Checkered START line X coordinate (placed right in front of Luffy's toes) */
  startLineX: number;
  /** X coordinate where Luffy's feet are churning the rubber track (defaults to startLineX) */
  footX?: number;
  /** Elapsed time in seconds for elastic quiver oscillations */
  elapsedSec: number;
  /** Beat 3 normalized progress (0..1): waves race left, hit x=0 hard border, and stack */
  waveStackProgress?: number;
  /** 0..1 elastic strain pulsing through the stacked waves right before release */
  waveStrain?: number;
  /** Pre-run release normalized progress (0..1): stacked waves break loose & surge right */
  waveReleaseProgress?: number;
  /** Beat 4 dash normalized progress (0..1): released wave rides forward & settles */
  waveDashProgress?: number;
  /** Horizontal rubber surface drag (px) pulling lane lines & START line leftward under Luffy's feet */
  dragPx?: number;
  /** 0..1 subtle volume-preserving taffy-stretch ahead of Luffy's feet */
  taffyStretch?: number;
  /** Twin scorched skid-track end X during Beat 4 Mach-5 dash */
  skidEndX?: number | null;
  /** Left clip X for Beat 4 wind-tunnel wipe aligned to the scalloped cloud curtain */
  clipLeftX?: number | null;
  isDark?: boolean;
  /** Compact/mobile device flag to tune spline vertex and wave counts */
  isCompact?: boolean;
}

// ============================================================================
// PREALLOCATED MODULE-LEVEL SCRATCH BUFFERS (ZERO-GC PER FRAME)
// ============================================================================

const MAX_VERTS = 380;
const SCRATCH_REST_X = new Float32Array(MAX_VERTS + 1);
const SCRATCH_CX = new Float32Array(MAX_VERTS + 1);
const SCRATCH_CY = new Float32Array(MAX_VERTS + 1);
const SCRATCH_ARC = new Float32Array(MAX_VERTS + 1);
const SCRATCH_NX = new Float32Array(MAX_VERTS + 1);
const SCRATCH_NY = new Float32Array(MAX_VERTS + 1);
const SCRATCH_HALF_TH = new Float32Array(MAX_VERTS + 1);
const SCRATCH_MAX_HALF_TH = new Float32Array(MAX_VERTS + 1);
const SCRATCH_IS_ARCH = new Uint8Array(MAX_VERTS + 1);
const SCRATCH_TOP_X = new Float32Array(MAX_VERTS + 1);
const SCRATCH_TOP_Y = new Float32Array(MAX_VERTS + 1);
const SCRATCH_L1_X = new Float32Array(MAX_VERTS + 1);
const SCRATCH_L1_Y = new Float32Array(MAX_VERTS + 1);
const SCRATCH_L2_X = new Float32Array(MAX_VERTS + 1);
const SCRATCH_L2_Y = new Float32Array(MAX_VERTS + 1);
const SCRATCH_BOT_X = new Float32Array(MAX_VERTS + 1);
const SCRATCH_BOT_Y = new Float32Array(MAX_VERTS + 1);
const SCRATCH_LIP_Y = new Float32Array(MAX_VERTS + 1);

const MAX_ARCHES = 6;
const ARCH_LEFT = new Float32Array(MAX_ARCHES);
const ARCH_WIDTH = new Float32Array(MAX_ARCHES);
const ARCH_HEIGHT = new Float32Array(MAX_ARCHES);
const ARCH_HALF_TH = new Float32Array(MAX_ARCHES);
const ARCH_TROUGH_DIP = new Float32Array(MAX_ARCHES + 1);

// Non-overlapping sequential wave schedules (launch -> physical collision against wall / stack right edge)
// Wave 0 always collides with the hard left wall at stackP = 0.14 to sync with GrandSlamIntro's wall-hit puff.
const LAUNCH_5 = [0.0, 0.13, 0.26, 0.39, 0.52] as const;
const HIT_5 = [0.14, 0.26, 0.38, 0.5, 0.62] as const;
// Sketch-accurate expressive height cascade: towering wall canopy -> two sleek leaning folds -> two plump trailing curls
const HEIGHT_5 = [1.0, 0.78, 0.64, 0.4, 0.24] as const;
const WIDTH_W_5 = [1.14, 1.04, 1.0, 0.96, 0.88] as const;
const TROUGH_BIAS_5 = [2.5, 7.5, 3.8, 0.8, -0.5] as const;

const LAUNCH_4 = [0.0, 0.15, 0.31, 0.48] as const;
const HIT_4 = [0.14, 0.29, 0.44, 0.59] as const;
const HEIGHT_4 = [1.0, 0.75, 0.49, 0.26] as const;
const WIDTH_W_4 = [1.18, 1.04, 0.94, 0.84] as const;
const TROUGH_BIAS_4 = [2.5, 5.5, 2.0, 0.0] as const;

const LAUNCH_3 = [0.0, 0.2, 0.42] as const;
const HIT_3 = [0.14, 0.34, 0.55] as const;
const HEIGHT_3 = [1.0, 0.7, 0.38] as const;
const WIDTH_W_3 = [1.16, 0.98, 0.86] as const;
const TROUGH_BIAS_3 = [2.0, 4.5, 0.5] as const;

/**
 * Returns the normalized Beat 3 collision timestamps (`waveStackProgress` in 0..1)
 * for each incoming rubber fold slamming into the left wall / existing stack.
 */
export function getRubberStackHitTimes(
  availSpan: number,
  isCompact: boolean
): readonly number[] {
  return isCompact || availSpan < 380
    ? HIT_3
    : availSpan < 500
      ? HIT_4
      : HIT_5;
}

const TWO_PI = Math.PI * 2;

let sampledX = 0;
let sampledY = 0;

const LANE_NUM_SPECS = [
  { label: "1", f: 0.14, xOff: -26, szMul: 0.19 },
  { label: "2", f: 0.45, xOff: -20, szMul: 0.22 },
  { label: "3", f: 0.8, xOff: -12, szMul: 0.24 },
] as const;

function smoothstep01(t: number): number {
  const c = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

/**
 * Shared curved diagonal shear F(h) applied identically to every fold in the stack.
 * Because F depends strictly on height h (with F'(h) > 0 everywhere), any two folds
 * with clean horizontal separation in unsheared space can NEVER cross or overlap —
 * even under dramatic 35–40° curving rubber overhang!
 */
function evalCurvedShear(
  lift: number,
  leanSlope: number,
  curveBow: number,
  refH: number
): number {
  const s = lift / Math.max(40, refH);
  return lift * (leanSlope + curveBow * (1 - 0.5 * s));
}

function evalCurvedShearDeriv(
  lift: number,
  leanSlope: number,
  curveBow: number,
  refH: number
): number {
  const s = lift / Math.max(40, refH);
  return leanSlope + curveBow * (1 - s);
}

function evalCurvedShearSecondDeriv(curveBow: number, refH: number): number {
  return -curveBow / Math.max(40, refH);
}

/**
 * Leftmost wall-climbing plush rubber canopy (Fold 0).
 * As waves slam against the hard left screen border, the leading rubber edge climbs up
 * the left wall and arches broadly over into a towering, soft, rightward-leaning dome
 * whose descending leg shares the exact curved shear F(h) with Fold 1 (zero overlap!).
 */
function appendWallCanopyRubberLoop(
  leftX: number,
  xTrough0: number,
  W: number,
  H: number,
  restBotY: number,
  desiredHalfTh: number,
  leanSlope: number,
  curveBow: number,
  refH: number,
  wallClimbFrac: number,
  troughRightDip: number,
  steps = 42
): number {
  if (W <= 0.5) return 0;

  if (H <= 0.35) {
    SCRATCH_REST_X[0] = leftX;
    SCRATCH_CX[0] = leftX;
    SCRATCH_CY[0] = restBotY - desiredHalfTh;
    SCRATCH_NX[0] = 0;
    SCRATCH_NY[0] = -1;
    SCRATCH_HALF_TH[0] = desiredHalfTh;
    SCRATCH_MAX_HALF_TH[0] = desiredHalfTh;
    SCRATCH_IS_ARCH[0] = 0;
    SCRATCH_REST_X[1] = xTrough0;
    SCRATCH_CX[1] = xTrough0;
    SCRATCH_CY[1] = restBotY - desiredHalfTh;
    SCRATCH_NX[1] = 0;
    SCRATCH_NY[1] = -1;
    SCRATCH_HALF_TH[1] = desiredHalfTh;
    SCRATCH_MAX_HALF_TH[1] = desiredHalfTh;
    SCRATCH_IS_ARCH[1] = 0;
    return 1;
  }

  const climb = clamp(wallClimbFrac, 0, 0.62);
  const tallBlend = smoothstep01(H / Math.max(36, W * 0.8));
  // Lower c3 keeps top crowns round and circular rather than tabletop-flat
  const c3 = 0.066 * tallBlend;
  const invNorm = 1 / (1 - c3);
  // Bulbous circular crown + snug bottom-half contact from the floor force below
  const widthAmp = 0.094 * W * tallBlend;
  const bulgeAmp = 0.078 * W * tallBlend;
  const wPerRad = W / TWO_PI;

  const maxSlope = leanSlope + Math.max(0, curveBow);
  const wallMaxTh = Math.max(6.0, (W * 0.19) / Math.hypot(1, maxSlope));
  const loopDesiredTh = Math.min(desiredHalfTh, wallMaxTh);

  // Descending leg starts smoothly at thetaJoin (right shoulder, already rounding downward!)
  // so the ascending Bezier draws a plush, circular top dome from left wall -> crown -> right shoulder
  // with exact C1 tangent continuity and ZERO corner!
  const uOrigin = xTrough0 - W;
  const climbBlend = smoothstep01(climb / 0.32);
  const thetaJoin = lerp(0.08 * Math.PI, 0.29 * Math.PI, climbBlend);
  const uJoin = 0.5 + thetaJoin / TWO_PI;

  const sinJ = Math.sin(thetaJoin);
  const cosJ = Math.cos(thetaJoin);
  const sin2J = Math.sin(2 * thetaJoin);
  const cos2J = Math.cos(2 * thetaJoin);
  const sin3J = Math.sin(3 * thetaJoin);
  const cos3J = Math.cos(3 * thetaJoin);

  const harmJ = (cosJ - c3 * cos3J) * invNorm;
  const dHarmJ = (-sinJ + 3 * c3 * sin3J) * invNorm;
  const liftJ = H * (0.5 + 0.5 * harmJ);
  const dLiftJ = 0.5 * H * dHarmJ;
  const shearJ = evalCurvedShear(liftJ, leanSlope, curveBow, refH);
  const shearDJ = evalCurvedShearDeriv(liftJ, leanSlope, curveBow, refH);

  const p3x = uOrigin + W * uJoin + shearJ + widthAmp * sin2J + bulgeAmp * sinJ;
  const p3h = liftJ;
  // Exact descending tangent at thetaJoin (pointing downward along the rounded shoulder)
  const tanJx = wPerRad + shearDJ * dLiftJ + 2 * widthAmp * cos2J + bulgeAmp * cosJ;
  const tanJh = dLiftJ; // negative (descending)
  const tanLen = Math.hypot(tanJx, tanJh) || 1;
  const unitTx = tanJx / tanLen;
  const unitTh = tanJh / tanLen;

  const hWall = H * climb;
  // Tuck starting cap slightly behind x=0 when wall-climbing so the curve emerges cleanly out of the left border!
  const xWallCenter = lerp(
    leftX,
    leftX - loopDesiredTh * 1.15 - 2,
    climbBlend
  );
  const hWallStart = Math.max(0, hWall - loopDesiredTh * 1.2 * climbBlend);
  const spanX = Math.max(18, p3x - xWallCenter);

  // Circular dome proportions: place P1 and P2 symmetrically around a plump semicircular crown
  // (Bezier circle handle ratio ~0.55) with P2 strictly along P3's tangent for exact C1 smoothness!
  const desiredP2Lift = H * lerp(1.04, 1.2, climbBlend);
  const rawHandle =
    unitTh < -0.15
      ? clamp((desiredP2Lift - p3h) / -unitTh, spanX * 0.26, spanX * 0.64)
      : spanX * 0.42;
  const p2x = p3x - unitTx * rawHandle;
  const p2h = p3h - unitTh * rawHandle;

  const p0x = xWallCenter;
  const p0h = hWallStart;
  const p1x = lerp(xWallCenter + spanX * 0.3, leftX + spanX * 0.04, climbBlend);
  const p1h = lerp(hWallStart + (H - hWallStart) * 0.3, H * 1.12, climbBlend);

  const ascSteps = Math.max(16, Math.round(steps * 0.54));
  const descSteps = Math.max(14, steps - ascSteps);
  const baseBotY = restBotY + troughRightDip;
  const footSpan = Math.max(1, xTrough0 - leftX);

  let idx = -1;
  for (let s = 0; s <= ascSteps; s++) {
    const t = s / ascSteps;
    const it = 1 - t;
    const it2 = it * it;
    const t2 = t * t;

    const x =
      it2 * it * p0x +
      3 * it2 * t * p1x +
      3 * it * t2 * p2x +
      t2 * t * p3x;
    const lift =
      it2 * it * p0h +
      3 * it2 * t * p1h +
      3 * it * t2 * p2h +
      t2 * t * p3h;

    const dx =
      3 * it2 * (p1x - p0x) +
      6 * it * t * (p2x - p1x) +
      3 * t2 * (p3x - p2x);
    const dLift =
      3 * it2 * (p1h - p0h) +
      6 * it * t * (p2h - p1h) +
      3 * t2 * (p3h - p2h);

    const d2x = 6 * it * (p2x - 2 * p1x + p0x) + 6 * t * (p3x - 2 * p2x + p1x);
    const d2Lift = 6 * it * (p2h - 2 * p1h + p0h) + 6 * t * (p3h - 2 * p2h + p1h);

    const dy = -dLift;
    const d2y = -d2Lift;
    const speed2 = dx * dx + dy * dy;
    const speed = Math.sqrt(Math.max(1e-6, speed2));
    const nx = dy / speed;
    const ny = -dx / speed;

    const kappa = Math.abs(dx * d2y - dy * d2x) / Math.max(1e-4, speed2 * speed);
    const localR = kappa > 1e-4 ? 1 / kappa : 9999;
    const maxSafe = Math.max(4, localR - 2.0);
    const th = Math.min(loopDesiredTh, maxSafe);

    idx = Math.min(MAX_VERTS, idx + 1);
    SCRATCH_REST_X[idx] = leftX + footSpan * uJoin * t;
    SCRATCH_CX[idx] = x;
    SCRATCH_CY[idx] = lerp(restBotY, baseBotY, uJoin * t) - loopDesiredTh - lift;
    SCRATCH_NX[idx] = nx;
    SCRATCH_NY[idx] = ny;
    SCRATCH_HALF_TH[idx] = th;
    SCRATCH_MAX_HALF_TH[idx] = maxSafe;
    SCRATCH_IS_ARCH[idx] = 1;
  }

  // Descending leg: theta in (thetaJoin, PI] using shared curved shear F(h) -> 100% parallel with Fold 1!
  for (let s = 1; s <= descSteps; s++) {
    const f = s / descSteps;
    const theta = lerp(thetaJoin, Math.PI, f);
    const u = 0.5 + theta / TWO_PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const sin2T = Math.sin(2 * theta);
    const cos2T = Math.cos(2 * theta);
    const sin3T = Math.sin(3 * theta);
    const cos3T = Math.cos(3 * theta);

    const harmY = (cosT - c3 * cos3T) * invNorm;
    const dHarmY = (-sinT + 3 * c3 * sin3T) * invNorm;
    const d2HarmY = (-cosT + 9 * c3 * cos3T) * invNorm;

    const upFrac = 0.5 + 0.5 * harmY;
    const lift = H * upFrac;
    const dLift = 0.5 * H * dHarmY;
    const d2Lift = 0.5 * H * d2HarmY;

    const shear = evalCurvedShear(lift, leanSlope, curveBow, refH);
    const shearD = evalCurvedShearDeriv(lift, leanSlope, curveBow, refH);
    const shearD2 = evalCurvedShearSecondDeriv(curveBow, refH);

    const x = uOrigin + W * u + shear + widthAmp * sin2T + bulgeAmp * sinT;
    const dx = wPerRad + shearD * dLift + 2 * widthAmp * cos2T + bulgeAmp * cosT;
    const dy = -dLift;
    const d2x =
      shearD * d2Lift + shearD2 * dLift * dLift - 4 * widthAmp * sin2T - bulgeAmp * sinT;
    const d2y = -d2Lift;

    const speed2 = dx * dx + dy * dy;
    const speed = Math.sqrt(Math.max(1e-6, speed2));
    const nx = dy / speed;
    const ny = -dx / speed;

    const kappa = Math.abs(dx * d2y - dy * d2x) / Math.max(1e-4, speed2 * speed);
    const localR = kappa > 1e-4 ? 1 / kappa : 9999;
    const maxSafe = Math.max(5.5, localR - 1.2);
    const th = Math.min(loopDesiredTh, maxSafe);

    idx = Math.min(MAX_VERTS, idx + 1);
    SCRATCH_REST_X[idx] = leftX + footSpan * u;
    SCRATCH_CX[idx] = x;
    SCRATCH_CY[idx] = lerp(restBotY, baseBotY, u) - loopDesiredTh - lift;
    SCRATCH_NX[idx] = nx;
    SCRATCH_NY[idx] = ny;
    SCRATCH_HALF_TH[idx] = th;
    SCRATCH_MAX_HALF_TH[idx] = maxSafe;
    SCRATCH_IS_ARCH[idx] = 1;
  }

  return idx;
}

/**
 * Plush curved-shear harmonic rubber loop sampler:
 * 1) Shared curved diagonal shear F(h) so tall and short folds curve parallel with ZERO overlap.
 * 2) Generous bulbous top dome (`widthAmp * sin(2*theta)` + 3rd-harmonic crest rounder) tapering
 *    softly into cozy rounded teardrop troughs.
 * 3) Organic trough vertical give (`troughLeftDip -> troughRightDip`) for fleshy rubber bounce.
 * 4) Exact analytical normals and local curvature thickness bounds.
 */
function appendHarmonicRubberLoop(
  vCursor: number,
  xA: number,
  W: number,
  H: number,
  restBotY: number,
  desiredHalfTh: number,
  leanSlope: number,
  curveBow: number,
  refH: number,
  troughLeftDip = 0,
  troughRightDip = 0,
  steps = 36
): number {
  if (W <= 0.5 || vCursor >= MAX_VERTS - 2) return vCursor;

  if (H <= 0.35) {
    const idx = Math.min(MAX_VERTS, vCursor + 1);
    SCRATCH_REST_X[idx] = xA + W;
    SCRATCH_CX[idx] = xA + W;
    SCRATCH_CY[idx] = restBotY + troughRightDip - desiredHalfTh;
    SCRATCH_NX[idx] = 0;
    SCRATCH_NY[idx] = -1;
    SCRATCH_HALF_TH[idx] = desiredHalfTh;
    SCRATCH_MAX_HALF_TH[idx] = desiredHalfTh;
    SCRATCH_IS_ARCH[idx] = 0;
    return idx;
  }

  // Smoothly blend in the circular crown rounder, bulbous dome swell, and lower-half contact pinch
  // strictly as the loop grows tall (keeps short newly-landed folds pure, soft, pinch-free bells!)
  const tallBlend = smoothstep01(H / Math.max(36, W * 0.8));
  const c3 = 0.066 * tallBlend;
  const invNorm = 1 / (1 - c3);
  const widthAmp = 0.094 * W * tallBlend;
  const bulgeAmp = 0.078 * W * tallBlend;
  const wPerRad = W / TWO_PI;
  const maxSlope = leanSlope + Math.max(0, curveBow);
  const wallMaxTh = Math.max(6.0, (W * 0.19) / Math.hypot(1, maxSlope));
  const loopDesiredTh = Math.min(desiredHalfTh, wallMaxTh);

  let idx = vCursor;
  for (let s = 1; s <= steps; s++) {
    const u = s / steps;
    const theta = -Math.PI + u * TWO_PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const sin2T = Math.sin(2 * theta);
    const cos2T = Math.cos(2 * theta);
    const sin3T = Math.sin(3 * theta);
    const cos3T = Math.cos(3 * theta);

    const harmY = (cosT - c3 * cos3T) * invNorm;
    const dHarmY = (-sinT + 3 * c3 * sin3T) * invNorm;
    const d2HarmY = (-cosT + 9 * c3 * cos3T) * invNorm;

    const upFrac = 0.5 + 0.5 * harmY;
    const lift = H * upFrac;
    const dLift = 0.5 * H * dHarmY;
    const d2Lift = 0.5 * H * d2HarmY;

    const shear = evalCurvedShear(lift, leanSlope, curveBow, refH);
    const shearD = evalCurvedShearDeriv(lift, leanSlope, curveBow, refH);
    const shearD2 = evalCurvedShearSecondDeriv(curveBow, refH);

    const x = xA + W * u + shear + widthAmp * sin2T + bulgeAmp * sinT;
    const dx = wPerRad + shearD * dLift + 2 * widthAmp * cos2T + bulgeAmp * cosT;
    const dy = -dLift;
    const d2x =
      shearD * d2Lift + shearD2 * dLift * dLift - 4 * widthAmp * sin2T - bulgeAmp * sinT;
    const d2y = -d2Lift;

    const speed2 = dx * dx + dy * dy;
    const speed = Math.sqrt(Math.max(1e-6, speed2));
    const nx = dy / speed;
    const ny = -dx / speed;

    const kappa = Math.abs(dx * d2y - dy * d2x) / Math.max(1e-4, speed2 * speed);
    const localR = kappa > 1e-4 ? 1 / kappa : 9999;
    const maxSafe = Math.max(5.5, localR - 1.2);
    const th = Math.min(loopDesiredTh, maxSafe);

    const troughDip = lerp(troughLeftDip, troughRightDip, smoothstep01(u));

    idx = Math.min(MAX_VERTS, idx + 1);
    SCRATCH_REST_X[idx] = xA + W * u;
    SCRATCH_CX[idx] = x;
    SCRATCH_CY[idx] = restBotY + troughDip - loopDesiredTh - lift;
    SCRATCH_NX[idx] = nx;
    SCRATCH_NY[idx] = ny;
    SCRATCH_HALF_TH[idx] = th;
    SCRATCH_MAX_HALF_TH[idx] = maxSafe;
    SCRATCH_IS_ARCH[idx] = 1;
  }

  return idx;
}

/**
 * Fluid C1 quartic-bell rubber wave `(1 - v^2)^2` for racing traveling waves and the
 * sweeping release/dash surge crest — pure sweeping cartoon wave with zero boxiness
 * and curvature-safe elastic thinning across the stretched crest.
 */
function appendBellRubberWave(
  vCursor: number,
  xA: number,
  W: number,
  H: number,
  restBotY: number,
  edgeHalfTh: number,
  peakHalfTh: number,
  leanX: number,
  steps = 26
): number {
  if (W <= 0.5 || vCursor >= MAX_VERTS - 2) return vCursor;

  if (H <= 0.35) {
    const idx = Math.min(MAX_VERTS, vCursor + 1);
    SCRATCH_REST_X[idx] = xA + W;
    SCRATCH_CX[idx] = xA + W;
    SCRATCH_CY[idx] = restBotY - edgeHalfTh;
    SCRATCH_NX[idx] = 0;
    SCRATCH_NY[idx] = -1;
    SCRATCH_HALF_TH[idx] = edgeHalfTh;
    SCRATCH_MAX_HALF_TH[idx] = edgeHalfTh;
    SCRATCH_IS_ARCH[idx] = 0;
    return idx;
  }

  const halfW = W * 0.5;
  // Analytical curvature at crest (v=0) and feet (v=+-1) for (1 - v^2)^2:
  // R_crest = (halfW^2) / (4*H), R_foot = (halfW^2) / (8*H)
  const rCrest = H > 0.5 ? (halfW * halfW) / (4 * H) : 9999;
  const rFoot = H > 0.5 ? (halfW * halfW) / (8 * H) : 9999;
  const safeEdgeTh = Math.min(edgeHalfTh, Math.max(4, rFoot - 2.6));
  const safePeakTh = Math.min(peakHalfTh, Math.max(4, rCrest - 2.6));

  let idx = vCursor;
  for (let s = 1; s <= steps; s++) {
    const u = s / steps;
    const v = -1 + 2 * u;
    const k = 1 - v * v;
    const bell = k * k;
    const dBell = -4 * v * k;
    const d2Bell = -4 * (1 - 3 * v * v);

    const lift = H * bell;
    const x = xA + W * u + leanX * bell;
    const dx = halfW + leanX * dBell;
    const dy = -H * dBell;
    const d2x = leanX * d2Bell;
    const d2y = -H * d2Bell;

    const speed2 = dx * dx + dy * dy;
    const speed = Math.sqrt(Math.max(1e-6, speed2));
    const nx = dy / speed;
    const ny = -dx / speed;

    const kappa = Math.abs(dx * d2y - dy * d2x) / Math.max(1e-4, speed2 * speed);
    const localR = kappa > 1e-4 ? 1 / kappa : 9999;
    const maxSafe = Math.max(4, localR - 2.4);
    const desiredTh = lerp(safeEdgeTh, safePeakTh, bell);
    const th = Math.min(desiredTh, maxSafe);

    idx = Math.min(MAX_VERTS, idx + 1);
    SCRATCH_REST_X[idx] = xA + W * u;
    SCRATCH_CX[idx] = x;
    SCRATCH_CY[idx] = restBotY - th - lift;
    SCRATCH_NX[idx] = nx;
    SCRATCH_NY[idx] = ny;
    SCRATCH_HALF_TH[idx] = th;
    SCRATCH_MAX_HALF_TH[idx] = maxSafe;
    SCRATCH_IS_ARCH[idx] = 1;
  }

  return idx;
}

/**
 * Appends a flat horizontal runway span [x0, x1] with optional rubber feed ripples,
 * Beat 4 aftershocks, front dip, and taffy-stretch ahead of Luffy's feet.
 */
function appendFlatRunwaySpan(
  vCursor: number,
  x0: number,
  x1: number,
  steps: number,
  baseY: number,
  flatHalfTh: number,
  opts: {
    leftX: number;
    footX: number;
    originX: number;
    viewportW: number;
    feedActive: boolean;
    feedRamp: number;
    feedPhase: number;
    feedStartX: number;
    feedAmp: number;
    aftershockAmp: number;
    frontDipBase: number;
    taffyActive: boolean;
    taffyStretch: number;
    taffySpan: number;
    taffyThickSpan: number;
    widthT: number;
  }
): number {
  if (x1 <= x0 + 0.5 || steps <= 0 || vCursor >= MAX_VERTS) return vCursor;
  const startIdx = vCursor;
  let idx = vCursor;

  for (let s = 1; s <= steps; s++) {
    const u = s / steps;
    const restX = lerp(x0, x1, u);
    let x = restX;
    let dy = 0;
    let halfTh = flatHalfTh;

    if (opts.feedActive && restX > opts.feedStartX && restX < opts.originX) {
      const distFromFoot = opts.originX - restX;
      const feedFade =
        smoothstep01(distFromFoot / 26) *
        smoothstep01((restX - opts.feedStartX) / 34);
      const feedWave = Math.sin(distFromFoot * 0.056 - opts.feedPhase);
      dy -= feedWave * opts.feedAmp * opts.feedRamp * feedFade;
      x += Math.cos(distFromFoot * 0.056 - opts.feedPhase) * 1.8 * opts.feedRamp * feedFade;
    }

    if (opts.aftershockAmp !== 0 && restX < opts.footX + 60) {
      const uAfter = clamp((restX - opts.leftX) / Math.max(80, opts.footX - opts.leftX));
      dy -= opts.aftershockAmp * Math.sin(uAfter * Math.PI * 2);
    }

    if (restX > opts.originX && restX < opts.originX + 42 && opts.frontDipBase !== 0) {
      const frontEnv = 1 - (restX - opts.originX) / 42;
      dy += frontEnv * opts.frontDipBase;
    }

    if (opts.taffyActive && restX > opts.footX) {
      const uT = clamp((restX - opts.footX) / opts.taffySpan);
      dy += Math.sin(uT * Math.PI) * 5 * opts.taffyStretch;
      if (opts.widthT > 0.8) {
        const uTh = clamp((restX - opts.footX) / opts.taffyThickSpan);
        halfTh *= lerp(1, 0.72, Math.sin(uTh * Math.PI * 0.85) * opts.taffyStretch);
      }
    }

    idx = Math.min(MAX_VERTS, idx + 1);
    SCRATCH_REST_X[idx] = restX;
    SCRATCH_CX[idx] = Math.max(opts.leftX + 0.5, x);
    SCRATCH_CY[idx] = baseY + dy;
    SCRATCH_NX[idx] = 0;
    SCRATCH_NY[idx] = -1;
    SCRATCH_HALF_TH[idx] = halfTh;
    SCRATCH_MAX_HALF_TH[idx] = halfTh;
    SCRATCH_IS_ARCH[idx] = 0;
  }

  // Compute gentle finite-difference normals strictly inside the flat span (never crossing arch junctions!)
  for (let i = startIdx + 2; i < idx; i++) {
    const tx = SCRATCH_CX[i + 1] - SCRATCH_CX[i - 1];
    const ty = SCRATCH_CY[i + 1] - SCRATCH_CY[i - 1];
    const len = Math.hypot(tx, ty);
    if (len > 0.001) {
      SCRATCH_NX[i] = ty / len;
      SCRATCH_NY[i] = -tx / len;
    }
  }

  return idx;
}

/**
 * Fast O(log N) lookup mapping a resting material X coordinate onto the deformed
 * 2D rubber ribbon (`sampledX`, `sampledY`) with zero allocations.
 */
function sampleRibbonFromGrid(materialX: number, laneFrac: number, N: number): void {
  if (materialX <= SCRATCH_REST_X[0]) {
    sampledX = lerp(SCRATCH_TOP_X[0], SCRATCH_BOT_X[0], laneFrac);
    sampledY = lerp(SCRATCH_TOP_Y[0], SCRATCH_BOT_Y[0], laneFrac);
    return;
  }
  if (materialX >= SCRATCH_REST_X[N]) {
    sampledX = lerp(SCRATCH_TOP_X[N], SCRATCH_BOT_X[N], laneFrac);
    sampledY = lerp(SCRATCH_TOP_Y[N], SCRATCH_BOT_Y[N], laneFrac);
    return;
  }

  let lo = 0;
  let hi = N;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (SCRATCH_REST_X[mid] <= materialX) lo = mid;
    else hi = mid;
  }

  const x0 = SCRATCH_REST_X[lo];
  const x1 = SCRATCH_REST_X[hi];
  const span = x1 - x0;
  const f = span > 0.001 ? (materialX - x0) / span : 0;
  const topX = SCRATCH_TOP_X[lo] + (SCRATCH_TOP_X[hi] - SCRATCH_TOP_X[lo]) * f;
  const topY = SCRATCH_TOP_Y[lo] + (SCRATCH_TOP_Y[hi] - SCRATCH_TOP_Y[lo]) * f;
  const botX = SCRATCH_BOT_X[lo] + (SCRATCH_BOT_X[hi] - SCRATCH_BOT_X[lo]) * f;
  const botY = SCRATCH_BOT_Y[lo] + (SCRATCH_BOT_Y[hi] - SCRATCH_BOT_Y[lo]) * f;
  sampledX = topX + (botX - topX) * laneFrac;
  sampledY = topY + (botY - topY) * laneFrac;
}

/**
 * Traces a smooth closed 2D ribbon polygon using G1-continuous quadratic midpoint
 * splines so dense leaning rubber fabric folds stay plush and round.
 */
function traceBandPolySpline(
  ctx: CanvasRenderingContext2D,
  N: number,
  upperX: Float32Array,
  upperY: Float32Array,
  lowerX: Float32Array,
  lowerY: Float32Array,
  upperYOff = 0,
  lowerYOff = 0
): void {
  ctx.beginPath();
  ctx.moveTo(upperX[0], upperY[0] + upperYOff);
  for (let i = 1; i < N; i++) {
    const midX = (upperX[i] + upperX[i + 1]) * 0.5;
    const midY = (upperY[i] + upperY[i + 1]) * 0.5 + upperYOff;
    ctx.quadraticCurveTo(upperX[i], upperY[i] + upperYOff, midX, midY);
  }
  ctx.lineTo(upperX[N], upperY[N] + upperYOff);

  ctx.lineTo(lowerX[N], lowerY[N] + lowerYOff);
  for (let i = N - 1; i > 0; i--) {
    const midX = (lowerX[i] + lowerX[i - 1]) * 0.5;
    const midY = (lowerY[i] + lowerY[i - 1]) * 0.5 + lowerYOff;
    ctx.quadraticCurveTo(lowerX[i], lowerY[i] + lowerYOff, midX, midY);
  }
  ctx.lineTo(lowerX[0], lowerY[0] + lowerYOff);
  ctx.closePath();
}

/**
 * Strokes a single interpolated lane curve across the precomputed 2D ribbon vertices.
 */
function strokeLaneSpline(
  ctx: CanvasRenderingContext2D,
  N: number,
  laneFrac: number
): void {
  ctx.beginPath();
  const x0 = lerp(SCRATCH_TOP_X[0], SCRATCH_BOT_X[0], laneFrac);
  const y0 = lerp(SCRATCH_TOP_Y[0], SCRATCH_BOT_Y[0], laneFrac);
  ctx.moveTo(x0, y0);
  for (let i = 1; i <= N; i++) {
    const xi = lerp(SCRATCH_TOP_X[i], SCRATCH_BOT_X[i], laneFrac);
    const yi = lerp(SCRATCH_TOP_Y[i], SCRATCH_BOT_Y[i], laneFrac);
    if (i < N) {
      const xNext = lerp(SCRATCH_TOP_X[i + 1], SCRATCH_BOT_X[i + 1], laneFrac);
      const yNext = lerp(SCRATCH_TOP_Y[i + 1], SCRATCH_BOT_Y[i + 1], laneFrac);
      const midX = (xi + xNext) * 0.5;
      const midY = (yi + yNext) * 0.5;
      ctx.quadraticCurveTo(xi, yi, midX, midY);
    } else {
      ctx.lineTo(xi, yi);
    }
  }
  ctx.stroke();
}

/**
 * Seamlessly morphs the loading progress bar pill -> flat squashed pancake dough ->
 * full-width 2.5D cel-shaded Awakened Rubber Marathon Running Track!
 *
 * When Luffy charges his sprint on Lane 2, his churning sandals drag the track surface
 * leftward and launch plush, round Gear 5 rubber waves whose spacing progressively
 * compresses toward the left edge so folded rubber layers stack tightly on the left
 * while retaining elastic volume-preserving bounciness.
 */
export function drawProgressToRunway(
  ctx: CanvasRenderingContext2D,
  opts: ProgressToRunwayOptions
): void {
  const {
    viewportW,
    viewportH,
    barCenterX,
    barCenterY,
    barW,
    barH,
    progressFill,
    squashFrac,
    dipY,
    runwayFrac,
    startLineX,
    footX = startLineX,
    elapsedSec,
    waveStackProgress = 0,
    waveStrain = 0,
    waveReleaseProgress = 0,
    waveDashProgress = 0,
    dragPx = 0,
    taffyStretch = 0,
    skidEndX = null,
    clipLeftX = null,
    isDark = false,
    isCompact = false,
  } = opts;

  if (clipLeftX !== null && clipLeftX >= viewportW + 140) return;

  const ink = isDark ? "#A855F7" : "#1B1136";
  const darkInk = "#1B1136";
  const celShadow = isDark ? "#4C1D95" : "#C4B5FD";
  const trackWhite = isDark ? "#F5F2FF" : "#FFFFFF";
  const barProgFill = isDark ? "#F59E0B" : "#D91B7A";
  const barSheen = isDark ? "#A855F7" : "#FBBF24";

  // Marathon track two-tone cel palette (Dawn = Olympic terracotta-crimson, Eclipse = Abyssal plum + Gold)
  const laneTopCol = isDark ? "#26143B" : "#E0455A";
  const laneMidCol = isDark ? "#2F184A" : "#E85266";
  const laneBotCol = isDark ? "#1E0F30" : "#C93349";
  const curbLipCol = isDark ? "#3B1764" : "#881337";
  const laneLineCol = isDark ? "#F59E0B" : "#FFFFFF";
  const laneEdgeCol = isDark ? "#F5F2FF" : "#FFFFFF";

  ctx.save();
  if (clipLeftX !== null) {
    ctx.beginPath();
    traceWindTunnelCloudEdge(ctx, viewportW, viewportH, clipLeftX, isCompact, 140);
    ctx.clip();
  }

  // ── PHASE A: PROGRESS BAR PILL -> FLAT PANCAKE SQUASH ──
  if (runwayFrac <= 0.01) {
    const sq = clamp(squashFrac, 0, 1);
    const curW = lerp(barW, barW * 1.44, sq);
    const curH = lerp(barH, 11, sq);
    const rx = curH * 0.5;
    const x0 = barCenterX - curW * 0.5;
    const y0 = barCenterY + dipY - curH * 0.5;
    const shOff = lerp(6, 2, sq);

    ctx.beginPath();
    ctx.roundRect(x0 + shOff, y0 + shOff, curW, curH, rx);
    ctx.fillStyle = celShadow;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x0, y0, curW, curH, rx);
    ctx.fillStyle = trackWhite;
    ctx.fill();
    ctx.clip();

    const fillW = curW * clamp(progressFill, 0.05, 1);
    ctx.fillStyle = barProgFill;
    ctx.fillRect(x0, y0, fillW, curH);

    const sheenH = Math.max(2.5, curH * 0.25);
    ctx.fillStyle = barSheen;
    ctx.fillRect(x0, y0, fillW, sheenH);

    ctx.strokeStyle = darkInk;
    ctx.lineWidth = Math.max(1.5, lerp(2.2, 1.2, sq));
    ctx.beginPath();
    ctx.moveTo(x0, y0 + sheenH);
    ctx.lineTo(x0 + fillW, y0 + sheenH);
    ctx.stroke();

    if (progressFill < 0.99) {
      ctx.strokeStyle = darkInk;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x0 + fillW, y0);
      ctx.lineTo(x0 + fillW, y0 + curH);
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.roundRect(x0, y0, curW, curH, rx);
    ctx.strokeStyle = darkInk;
    ctx.lineWidth = 4;
    ctx.stroke();

    if (sq > 0.35) {
      const strain = (sq - 0.35) / 0.65;
      ctx.strokeStyle = darkInk;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (let side = -1; side <= 1; side += 2) {
        const ex = side === -1 ? x0 - 6 : x0 + curW + 6;
        const cy = y0 + curH * 0.5;
        for (let i = -1; i <= 1; i++) {
          const ang = i * 0.42;
          const r0 = 4;
          const r1 = 4 + 14 * strain;
          ctx.beginPath();
          ctx.moveTo(ex + side * Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
          ctx.lineTo(ex + side * Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
    return;
  }

  // ── PHASE B: FLATTENED BAR -> FULL-WIDTH 2.5D AWAKENED RUBBER MARATHON RUNWAY ──
  const rf = clamp(runwayFrac, 0, 1);
  const widthT = clamp(rf * 1.22, 0, 1);
  const openT = clamp((rf - 0.12) / 0.88, 0, 1);

  const startW = barW * 1.44;
  // Left edge locks cleanly at x = 2px (hard border flush against the left screen edge)
  const hardLeftX = 2;
  const fullW = viewportW + 85;
  const curW = lerp(startW, fullW, widthT);
  const leftX = lerp(barCenterX - startW * 0.5, hardLeftX, widthT);
  const rightX = leftX + curW;

  const targetTrackH = viewportW < 500 ? 52 : 64;
  const baseTrackH = lerp(11, targetTrackH, openT);
  const baseRunwayCY = barCenterY + lerp(dipY, 10, rf);
  const lipH = lerp(2, 9.5, openT);
  const cornerR = lerp(5.5, 0, widthT);

  const stackP = clamp(waveStackProgress, 0, 1);
  const strainP = clamp(waveStrain, 0, 1);
  const releaseP = clamp(waveReleaseProgress, 0, 1);
  const dashP = clamp(waveDashProgress, 0, 1);
  const waveActive =
    widthT > 0.8 && (stackP > 0.001 || releaseP > 0.001 || dashP > 0.001);

  const originX = footX - 6;
  const availSpan = Math.max(110, originX - leftX);
  const flatHalfTh = baseTrackH * 0.5;
  const restBotY = baseRunwayCY + flatHalfTh;

  // Rich multi-wave rubber stack (5 wide desktop matching sketch, 4 medium, 3 compact/mobile)
  const waveCount = isCompact || availSpan < 380 ? 3 : availSpan < 500 ? 4 : 5;
  const launches = waveCount === 3 ? LAUNCH_3 : waveCount === 4 ? LAUNCH_4 : LAUNCH_5;
  const hitTimes = waveCount === 3 ? HIT_3 : waveCount === 4 ? HIT_4 : HIT_5;
  const heightRatios = waveCount === 3 ? HEIGHT_3 : waveCount === 4 ? HEIGHT_4 : HEIGHT_5;
  const widthWeights = waveCount === 3 ? WIDTH_W_3 : waveCount === 4 ? WIDTH_W_4 : WIDTH_W_5;
  const troughBiases =
    waveCount === 3 ? TROUGH_BIAS_3 : waveCount === 4 ? TROUGH_BIAS_4 : TROUGH_BIAS_5;

  const maxStackSpan = isCompact
    ? Math.min(availSpan * 0.82, 178)
    : Math.min(availSpan * 0.84, 496);
  const restArchW = maxStackSpan / waveCount;

  // Sketch-measured curved diagonal overhang: bottoms tucked far left against the wall while
  // upper domes sweep boldly rightward into plush circular crowns!
  const baseLeanSlope = isCompact ? 0.29 : 0.36;
  const baseCurveBow = isCompact ? 0.13 : 0.16;
  const maxLeanHypot = Math.hypot(1, baseLeanSlope + baseCurveBow + 0.08);

  // Thick, chunky, plush rubber road thickness: sized so adjacent folds' bottom halves press firmly
  // together (ink-to-ink touching from the floor force below!) without crossing or overlapping.
  let minArchW = restArchW * 0.78;
  const minWeight = widthWeights[waveCount - 1];
  const foldedHalfTh = clamp(
    (minArchW * minWeight * 0.215) / maxLeanHypot,
    isCompact ? 9.0 : 14.2,
    isCompact ? 11.4 : 16.6
  );
  // Keep compressed slot width snug for clean ink-to-ink touching along the bottom half while
  // staying strictly left of Luffy's feet on every viewport.
  const touchMinW = ((foldedHalfTh * 2 + 0.6) * maxLeanHypot) / (0.375 * minWeight);
  minArchW = Math.min(availSpan * 0.84 / waveCount, Math.max(minArchW, touchMinW));
  const effectiveRestW = Math.min(
    (availSpan * 0.92) / waveCount,
    Math.max(restArchW, minArchW * 1.2)
  );

  const maxTallH = isCompact
    ? clamp(Math.min(availSpan * 0.9, viewportH * 0.3, baseTrackH * 3.6), 122, 192)
    : clamp(Math.min(availSpan * 0.56, viewportH * 0.39, baseTrackH * 4.55), 160, 290);

  // Fluid rolling bell wave racing across the flat runway -> buckles upward on collision!
  const travelW = clamp(
    effectiveRestW * 1.38,
    minArchW * 1.25,
    Math.max(minArchW * 1.25, Math.min(availSpan * 0.36, 148))
  );
  const travelH = Math.min(maxTallH * 0.23, travelW * 0.38);

  let stackedCount = 0;
  let stackRightX = leftX;
  let hasTravel = false;
  let travelLeftX = originX;
  let travelCurH = 0;

  let hasSurge = false;
  let surgeLeftX = footX;
  let surgeW = clamp(availSpan * 0.56, 136, 286);
  let surgeH = 0;

  let aftershockAmp = 0;
  let springImpactPulse = 0;
  let wallClimbFrac = 0;
  let totalPilePressure = 0;
  const feedPhase = elapsedSec * 36;

  ARCH_TROUGH_DIP[0] = 0;

  if (waveActive) {
    if (dashP > 0.001) {
      // Beat 4: Cohesive released spring wave surges across the right runway & dissipates
      stackedCount = 0;
      const surgeCx = lerp(footX + 20, rightX + 80, easeOutCubic(dashP));
      surgeW = lerp(surgeW, surgeW * 1.4, dashP);
      surgeLeftX = Math.max(leftX + 2, surgeCx - surgeW * 0.5);
      surgeH = Math.min(maxTallH * 0.44 * Math.exp(-dashP * 2.6), surgeW * 0.44);
      hasSurge = surgeH > 0.5 && surgeLeftX < rightX - 10;
      aftershockAmp =
        maxTallH * 0.065 * Math.exp(-dashP * 4.2) * Math.sin(dashP * Math.PI * 5);
    } else {
      // 1) Compute every already-collided stacked loop's width, height & trough bounce from
      //    soft, bouncy domino-compression rubber physics!
      let cursorX = leftX;
      for (let j = 0; j < waveCount; j++) {
        const tHit = hitTimes[j];
        if (stackP < tHit) break;

        const age = stackP - tHit;
        const wMul = widthWeights[j];
        const jRestW = effectiveRestW * wMul;
        const jMinW = minArchW * wMul;
        const targetH = maxTallH * heightRatios[j];

        // Soft bouncy impact handoff: incoming rubber wave squishes on contact, then pops up with plush overshoot
        const landT = easeOutCubic(clamp(age / 0.105));
        const baseW = lerp(Math.max(travelW * 0.92, jRestW), jRestW, landT);
        // Underdamped soft rubber bounce (~2.5 Hz equivalent in stackP time) — bouncy, not buzzy!
        const selfSquish =
          Math.sin(clamp(age / 0.22) * Math.PI * 1.65) * Math.exp(-age * 4.6) * 0.58;

        // Domino force-loading cascade: every later wave m > j slamming into the stack sends a
        // physical compression shockwave right-to-left AND permanently loads higher pressure!
        let shockCompress = 0;
        let shockHeightPump = 0;
        let staticPileLoad = 0;
        let troughBounce = 0;
        const maxPossibleHitsBehind = Math.max(1, waveCount - 1 - j);
        for (let m = j + 1; m < waveCount; m++) {
          if (stackP >= hitTimes[m]) {
            const propDelay = (m - j - 1) * 0.02;
            const sAge = stackP - hitTimes[m] - propDelay;
            if (sAge > 0) {
              const att = 1 / (1 + (m - j - 1) * 0.16);
              const loadRamp = smoothstep01(sAge / 0.085);
              staticPileLoad += loadRamp * (0.145 * att);
              if (sAge < 0.48) {
                const waveKick = Math.exp(-sAge * 4.8) * Math.sin(sAge * 18.5) * att;
                const impactPulse = Math.exp(-sAge * 6.2) * Math.sin(clamp(sAge / 0.14) * Math.PI) * att;
                shockCompress += waveKick * 0.46 + impactPulse * 0.22;
                shockHeightPump += Math.max(-0.08, waveKick) * 0.15 + impactPulse * 0.12;
                troughBounce += waveKick * 5.2;
                if (j === 0) springImpactPulse += waveKick * 0.85 + impactPulse * 0.55;
              }
            }
          }
        }
        if (j === 0 && age < 0.42) {
          springImpactPulse += Math.exp(-age * 4.8) * Math.sin(age * 18.5);
        }

        // Normalized accumulated pressure on fold j from subsequent hits (0 -> 1 as stack fills)
        const pileNorm = clamp(staticPileLoad / (0.145 * maxPossibleHitsBehind * 0.82), 0, 1);
        if (j === 0) totalPilePressure = pileNorm;

        // Continuous rubbery force loading during Beat 3 revving:
        // Heavy, rhythmic elastic compression swell + pressurized tremor ONLY near peak strain!
        const strainEase = easeInOutCubic(strainP);
        const strainLoad = strainEase * 0.62;
        const softBreathing =
          Math.sin(elapsedSec * 15 - j * 0.95) *
          (0.055 + 0.045 * strainEase) *
          smoothstep01(age / 0.08);
        const peakQuiver =
          strainP > 0.45
            ? Math.sin(elapsedSec * 36 - j * 1.1) *
              0.055 *
              smoothstep01((strainP - 0.45) / 0.55)
            : 0;

        // Leftmost folds against the hard wall take the highest compression force;
        // trailing short curls on the right stay slightly plumper & rounder like the sketch!
        const foldCompScale = lerp(1.0, 0.78, j / Math.max(1, waveCount - 1));
        const compFrac = clamp(
          (selfSquish + shockCompress + staticPileLoad + strainLoad + softBreathing + peakQuiver) *
            foldCompScale,
          -0.22,
          1.0
        );
        let curWArch = Math.max(jMinW, baseW - (jRestW - jMinW) * compFrac);

        // Volume-conserving rubber squash-and-stretch:
        // Older folds start softly (~78% height) and visibly PUMP TALLER & TAUTER as new folds slam into them!
        const actualComp = clamp(
          (jRestW - curWArch) / Math.max(1, jRestW - jMinW),
          -0.24,
          1.0
        );
        const settleT = clamp(age / 0.15);
        const impactOvershoot =
          Math.sin(settleT * Math.PI * 1.55) * Math.exp(-settleT * 1.8) * 0.28;
        // Soft, plush vertical rubber bob (lower frequency so it feels soft & bouncy, not jittery)
        const rubberBob =
          1 +
          Math.sin(elapsedSec * 14 - j * 0.85) * (0.042 + 0.032 * strainEase) +
          (strainP > 0.5
            ? Math.sin(elapsedSec * 34 - j * 0.7) * 0.025 * smoothstep01((strainP - 0.5) / 0.5)
            : 0);
        // Escalating height load: starts relaxed (~0.80 for Fold 0), pumps to ~1.12 as folds stack & strain loads!
        const startHeightFrac = j < waveCount - 1 ? lerp(0.79, 0.92, j / Math.max(1, waveCount - 1)) : 0.95;
        const loadedHeightMul =
          lerp(startHeightFrac, 1.04, pileNorm) +
          actualComp * 0.14 +
          shockHeightPump +
          strainEase * 0.06;
        const riseW = clamp(easeOutCubic(settleT) + impactOvershoot, 0, 1.26);
        let curHArch = lerp(travelH, targetH * loadedHeightMul * rubberBob, riseW);

        // Soft fleshy trough give (matches sketch's organic undulating bottom troughs + elastic bounce!)
        let curTroughDip =
          (troughBiases[j] * smoothstep01(age / 0.09) * (0.65 + 0.35 * strainEase) +
            troughBounce +
            Math.sin(elapsedSec * 13 - j * 1.1) * 1.8 * smoothstep01(age / 0.08)) *
          (isCompact ? 0.65 : 1);

        // Fold 0 climbs up the left wall as more folds cram into it & tension loads
        // (kept around ~36-52% so the top canopy maintains a lush, circular 1:1 arch!)
        if (j === 0) {
          const baseClimb = smoothstep01(age / 0.1) * (0.36 + 0.11 * pileNorm + 0.06 * strainEase);
          const climbBounce = Math.sin(elapsedSec * 14) * 0.022 * smoothstep01(age / 0.08);
          wallClimbFrac = clamp(baseClimb + climbBounce, 0, 0.55);
        }

        // Pre-run release: coiled spring visibly BOINGS open rightward as it fires the surge wave!
        if (releaseP > 0.001) {
          const expandT = easeOutCubic(clamp(releaseP / 0.36));
          const maxExpandW = Math.min(
            jRestW * 1.38,
            ((availSpan * 0.92) / waveCount) * wMul
          );
          curWArch = lerp(curWArch, Math.max(curWArch, maxExpandW), expandT);
          curTroughDip *= 1 - smoothstep01(releaseP / 0.25);
          if (j === 0) {
            wallClimbFrac *= 1 - smoothstep01(releaseP / 0.22);
          }

          const releaseFront = lerp(
            -0.9,
            waveCount + 0.55,
            easeOutCubic(clamp(releaseP / 0.58))
          );
          const collapseMask =
            smoothstep01((j - releaseFront) / 1.35) *
            (1 - smoothstep01(clamp((releaseP - 0.48) / 0.16)));
          curHArch *= collapseMask;
        }

        // Real rubber stretch-thinning: taller stretched folds thin slightly more, short curls stay plumper
        const stretchThinMul = lerp(1.12, 0.94, heightRatios[j]);
        const jHalfTh = lerp(
          flatHalfTh,
          foldedHalfTh * stretchThinMul,
          smoothstep01(curHArch / 18)
        );

        if (curHArch > 0.5) {
          ARCH_LEFT[stackedCount] = cursorX;
          ARCH_WIDTH[stackedCount] = curWArch;
          ARCH_HEIGHT[stackedCount] = curHArch;
          ARCH_HALF_TH[stackedCount] = jHalfTh;
          ARCH_TROUGH_DIP[stackedCount + 1] = curTroughDip;
          // Push the bottom base deeply left against the wall as Fold 0 climbs into the canopy
          // (keeping Trough 0 cleanly inside x > leftX with full road thickness!)
          const minTrough0Advance = jHalfTh * 1.45 + 6;
          const targetTrough0Advance = Math.max(minTrough0Advance, curWArch * 0.38);
          const advanceW =
            j === 0
              ? lerp(curWArch, targetTrough0Advance, smoothstep01(wallClimbFrac / 0.32))
              : curWArch;
          cursorX += advanceW;
          stackedCount++;
        } else {
          cursorX += curWArch;
        }
      }

      // Final trough returns smoothly to 0 right as it joins the flat marathon track
      if (stackedCount > 0) {
        ARCH_TROUGH_DIP[stackedCount] = 0;
      }

      stackRightX = stackedCount > 0 ? cursorX : leftX;

      // 2) Active traveling wave racing leftward from Luffy's sandals toward stackRightX (guaranteed zero overlap!)
      if (releaseP <= 0.001) {
        for (let m = 0; m < waveCount; m++) {
          if (stackP >= launches[m] && stackP < hitTimes[m]) {
            const uRaw =
              (stackP - launches[m]) / Math.max(0.001, hitTimes[m] - launches[m]);
            // Accelerating elastic whip toward the stack
            const uMove = lerp(uRaw, uRaw * uRaw, 0.28);
            const startLeft = Math.max(stackRightX + 4, originX - travelW);
            travelLeftX = lerp(startLeft, stackRightX, uMove);
            // Wave gathers rubber height as it approaches impact!
            travelCurH =
              travelH * smoothstep01(uRaw / 0.18) * lerp(0.85, 1.18, uRaw * uRaw);
            hasTravel = travelCurH > 0.5 && travelLeftX >= stackRightX - 0.1;
            break;
          }
        }
      } else {
        // 3) Pre-run release surge crest ejected rightward out of the uncoiling spring into Luffy's heels
        const relEase = easeInOutCubic(releaseP);
        const surgeTargetCx = lerp(
          Math.max(stackRightX + surgeW * 0.5, leftX + surgeW * 0.55),
          footX + 20,
          relEase
        );
        surgeLeftX = Math.max(stackRightX, surgeTargetCx - surgeW * 0.5);
        const riseIn = smoothstep01(clamp((releaseP - 0.06) / 0.26));
        const midBoost = Math.sin(releaseP * Math.PI) * maxTallH * 0.08;
        surgeH = Math.min((maxTallH * 0.44 + midBoost) * riseIn, surgeW * 0.44);
        hasSurge = surgeH > 0.5 && surgeLeftX < rightX - 10;
      }
    }
  }

  // Coherent shared curved diagonal shear:
  // On each slam, the stack briefly kicks back toward the wall, then bows forward more dramatically
  // as force & tension accumulate!
  const impactLeanSway = clamp(springImpactPulse, -1.1, 1.1) * -0.095;
  const loadLeanBoost = totalPilePressure * 0.075 + easeInOutCubic(strainP) * 0.065;
  const elasticSway =
    Math.sin(elapsedSec * 14.5) * (0.032 + 0.028 * strainP) +
    (strainP > 0.5
      ? Math.sin(elapsedSec * 36) * 0.022 * smoothstep01((strainP - 0.5) / 0.5)
      : 0);
  const releaseLeanFade = 1 - clamp(releaseP * 1.45);
  const stackLeanSlope = clamp(
    (baseLeanSlope + loadLeanBoost + impactLeanSway + elasticSway) * releaseLeanFade,
    0.1,
    isCompact ? 0.41 : 0.5
  );
  const stackCurveBow = clamp(
    (baseCurveBow + totalPilePressure * 0.04 + strainP * 0.035) * releaseLeanFade,
    0.04,
    isCompact ? 0.18 : 0.23
  );

  const frontDipBase =
    waveActive && dashP <= 0.001 && releaseP <= 0.001
      ? maxTallH * 0.032 * Math.sin(elapsedSec * 20) * clamp(stackP * 3)
      : 0;
  const taffyActive = taffyStretch > 0.02;
  const taffySpan = Math.max(180, viewportW - footX);
  const taffyThickSpan = Math.max(160, viewportW * 0.42);
  const feedActive =
    waveActive && dashP <= 0.001 && releaseP <= 0.001 && stackP > 0.1;
  const feedRamp = feedActive ? clamp((stackP - 0.1) / 0.25) : 0;
  const feedAmp = Math.min(maxTallH * 0.014, 3.8);

  const flatOpts = {
    leftX,
    footX,
    originX,
    viewportW,
    feedActive,
    feedRamp,
    feedPhase,
    feedStartX: (hasTravel ? travelLeftX + travelW : stackRightX) + 12,
    feedAmp,
    aftershockAmp,
    frontDipBase,
    taffyActive,
    taffyStretch,
    taffySpan,
    taffyThickSpan,
    widthT,
  };

  // Build exact non-overlapping plush curved-shear rubber ribbon polyline from leftX to rightX
  let vIdx = 0;
  const firstArchActive = waveActive && stackedCount > 0 && ARCH_LEFT[0] <= leftX + 0.5;
  const useWallCanopy = firstArchActive && wallClimbFrac > 0.02 && ARCH_HEIGHT[0] > 4;

  let curX = leftX;
  let startFoldIdx = 0;

  if (useWallCanopy) {
    // Fold 0 climbs up the hard left wall and arches over into a plush circular canopy dome!
    const minTrough0Advance = ARCH_HALF_TH[0] * 1.45 + 6;
    const targetTrough0Advance = Math.max(minTrough0Advance, ARCH_WIDTH[0] * 0.38);
    const xTrough0 =
      stackedCount > 1
        ? ARCH_LEFT[1]
        : leftX +
          lerp(ARCH_WIDTH[0], targetTrough0Advance, smoothstep01(wallClimbFrac / 0.32));
    vIdx = appendWallCanopyRubberLoop(
      leftX,
      xTrough0,
      ARCH_WIDTH[0],
      ARCH_HEIGHT[0],
      restBotY,
      ARCH_HALF_TH[0],
      stackLeanSlope,
      stackCurveBow,
      maxTallH,
      wallClimbFrac,
      ARCH_TROUGH_DIP[1],
      isCompact ? 36 : 42
    );
    curX = xTrough0;
    startFoldIdx = 1;
  } else {
    const startHalfTh = firstArchActive ? ARCH_HALF_TH[0] : flatHalfTh;
    SCRATCH_REST_X[0] = leftX;
    SCRATCH_CX[0] = leftX;
    SCRATCH_CY[0] = restBotY - startHalfTh;
    SCRATCH_NX[0] = 0;
    SCRATCH_NY[0] = -1;
    SCRATCH_HALF_TH[0] = startHalfTh;
    SCRATCH_MAX_HALF_TH[0] = startHalfTh;
    SCRATCH_IS_ARCH[0] = firstArchActive ? 1 : 0;
  }

  if (waveActive) {
    // Emit remaining plush curved-shear rubber loops (shared F(h) -> mathematically zero overlap!)
    const loopSteps = isCompact ? 32 : 36;
    for (let j = startFoldIdx; j < stackedCount; j++) {
      const aL = ARCH_LEFT[j];
      const aW = ARCH_WIDTH[j];
      const aH = ARCH_HEIGHT[j];
      if (aL > curX + 0.5) {
        const gapSteps = Math.max(2, Math.min(10, Math.round((aL - curX) / 18)));
        vIdx = appendFlatRunwaySpan(
          vIdx,
          curX,
          aL,
          gapSteps,
          baseRunwayCY,
          flatHalfTh,
          flatOpts
        );
        curX = aL;
      }
      vIdx = appendHarmonicRubberLoop(
        vIdx,
        aL,
        aW,
        aH,
        restBotY,
        ARCH_HALF_TH[j],
        stackLeanSlope,
        stackCurveBow,
        maxTallH,
        ARCH_TROUGH_DIP[j],
        ARCH_TROUGH_DIP[j + 1],
        loopSteps
      );
      curX = aL + aW;
    }

    // Emit fluid cosine-bell traveling wave racing leftward toward the stack
    if (hasTravel && travelLeftX >= curX - 0.1) {
      const gapToStack = travelLeftX - curX;
      const tL = gapToStack < 12 ? curX : travelLeftX;
      if (tL > curX + 0.5) {
        const gapSteps = Math.max(2, Math.min(18, Math.round((tL - curX) / 16)));
        vIdx = appendFlatRunwaySpan(
          vIdx,
          curX,
          tL,
          gapSteps,
          baseRunwayCY,
          flatHalfTh,
          flatOpts
        );
        curX = tL;
      }
      const travelBlend = smoothstep01(travelCurH / Math.max(12, travelH * 0.75));
      const approachThin = 1 - smoothstep01(gapToStack / 42);
      const edgeTh = lerp(flatHalfTh, foldedHalfTh, approachThin * 0.85);
      const peakTh = lerp(
        flatHalfTh,
        foldedHalfTh,
        clamp(Math.max(0.48 * travelBlend, approachThin * 0.92), 0, 1)
      );
      // Slight leftward-leaning breaking wave crest racing toward the stack
      const travelLeanX = -travelCurH * 0.14 * (1 - approachThin * 0.7);
      vIdx = appendBellRubberWave(
        vIdx,
        tL,
        travelW,
        travelCurH,
        restBotY,
        edgeTh,
        peakTh,
        travelLeanX,
        26
      );
      curX = tL + travelW;
    }

    // Emit sweeping rightward-leaning release / Beat-4 surge wave
    if (hasSurge && surgeLeftX >= curX - 0.1) {
      const sL = surgeLeftX - curX < 12 ? curX : surgeLeftX;
      if (sL > curX + 0.5) {
        const gapSteps = Math.max(2, Math.min(20, Math.round((sL - curX) / 18)));
        vIdx = appendFlatRunwaySpan(
          vIdx,
          curX,
          sL,
          gapSteps,
          baseRunwayCY,
          flatHalfTh,
          flatOpts
        );
        curX = sL;
      }
      const surgeBlend = smoothstep01(surgeH / Math.max(24, surgeW * 0.22));
      const surgePeakTh = lerp(flatHalfTh, foldedHalfTh, 0.44 * surgeBlend);
      const surgeLeanX = surgeH * 0.16 * surgeBlend;
      vIdx = appendBellRubberWave(
        vIdx,
        sL,
        surgeW,
        surgeH,
        restBotY,
        flatHalfTh,
        surgePeakTh,
        surgeLeanX,
        28
      );
      curX = sL + surgeW;
    }
  }

  // Emit remaining flat marathon runway out to rightX (always keep a clean flat endcap past any offscreen surge)
  const finalRightX = Math.max(rightX, curX + 24);
  if (finalRightX > curX + 0.5) {
    const remBudget = Math.max(8, MAX_VERTS - vIdx);
    const remSteps = Math.min(
      remBudget,
      Math.max(16, Math.round((finalRightX - curX) / (isCompact ? 22 : 18)))
    );
    vIdx = appendFlatRunwaySpan(
      vIdx,
      curX,
      finalRightX,
      remSteps,
      baseRunwayCY,
      flatHalfTh,
      flatOpts
    );
  }

  const N = vIdx;

  // Smooth thickness transitions strictly inside geometric curvature limits (NEVER inflates an arch!)
  if (waveActive) {
    // Keep the first flat vertex right after a leaning arch at the arch's thickness so the upward
    // thickness funnel clears the leaning curl's back wall cleanly with zero corner grazing.
    for (let i = 1; i < N; i++) {
      if (SCRATCH_IS_ARCH[i] === 0 && SCRATCH_IS_ARCH[i - 1] === 1) {
        const footTh = Math.min(SCRATCH_HALF_TH[i - 1] + 0.8, SCRATCH_MAX_HALF_TH[i]);
        SCRATCH_HALF_TH[i] = footTh;
        SCRATCH_MAX_HALF_TH[i] = footTh;
      }
    }
    const maxStep = (flatHalfTh - foldedHalfTh) * 0.095;
    for (let i = 1; i <= N; i++) {
      if (SCRATCH_HALF_TH[i] > SCRATCH_HALF_TH[i - 1] + maxStep) {
        SCRATCH_HALF_TH[i] = Math.min(
          SCRATCH_MAX_HALF_TH[i],
          SCRATCH_HALF_TH[i - 1] + maxStep
        );
      }
    }
    for (let i = N - 1; i >= 0; i--) {
      if (SCRATCH_HALF_TH[i] > SCRATCH_HALF_TH[i + 1] + maxStep) {
        SCRATCH_HALF_TH[i] = Math.min(
          SCRATCH_MAX_HALF_TH[i],
          SCRATCH_HALF_TH[i + 1] + maxStep
        );
      }
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < N; i++) {
        const avg =
          (SCRATCH_HALF_TH[i - 1] +
            SCRATCH_HALF_TH[i] * 2 +
            SCRATCH_HALF_TH[i + 1]) *
          0.25;
        SCRATCH_HALF_TH[i] = Math.min(SCRATCH_MAX_HALF_TH[i], avg);
      }
    }

    // Keep the bottom edge of flat funnel transitions flush with restBotY ground plane
    for (let i = 1; i <= N; i++) {
      if (SCRATCH_IS_ARCH[i] === 0 && SCRATCH_HALF_TH[i] < flatHalfTh - 0.05) {
        SCRATCH_CY[i] += flatHalfTh - SCRATCH_HALF_TH[i];
      }
    }
  }

  // Compute cumulative arc length along the ribbon for crisp painted lane dashes
  SCRATCH_ARC[0] = 0;
  for (let i = 1; i <= N; i++) {
    SCRATCH_ARC[i] =
      SCRATCH_ARC[i - 1] +
      Math.hypot(
        SCRATCH_CX[i] - SCRATCH_CX[i - 1],
        SCRATCH_CY[i] - SCRATCH_CY[i - 1]
      );
  }

  // Exact analytical normal offset pass -> guaranteed pinch-free & overlap-free ribbon boundaries
  for (let i = 0; i <= N; i++) {
    const nx = SCRATCH_NX[i];
    const ny = SCRATCH_NY[i];
    const halfTh = SCRATCH_HALF_TH[i];
    const cx = SCRATCH_CX[i];
    const cy = SCRATCH_CY[i];
    const lockLeftFlat = i === 0 && !useWallCanopy;
    // Allow wall-climbing canopy's left tail (i < 24) to tuck cleanly behind x=0 so the viewport clips it seamlessly!
    const allowOffLeft = useWallCanopy && i < 24;
    const topX = lockLeftFlat
      ? leftX
      : allowOffLeft
        ? cx + nx * halfTh
        : Math.max(leftX, cx + nx * halfTh);
    const botX = lockLeftFlat
      ? leftX
      : allowOffLeft
        ? cx - nx * halfTh
        : Math.max(leftX, cx - nx * halfTh);
    const topY = cy + ny * halfTh;
    const botY = cy - ny * halfTh;

    SCRATCH_TOP_X[i] = topX;
    SCRATCH_TOP_Y[i] = topY;
    SCRATCH_BOT_X[i] = botX;
    SCRATCH_BOT_Y[i] = botY;
    SCRATCH_L1_X[i] = topX + (botX - topX) * 0.28;
    SCRATCH_L1_Y[i] = topY + (botY - topY) * 0.28;
    SCRATCH_L2_X[i] = topX + (botX - topX) * 0.62;
    SCRATCH_L2_Y[i] = topY + (botY - topY) * 0.62;
  }

  // Horizontal surface drag: shifts painted lane dashes & checkered START line under Luffy's feet
  const dragLeftSpan = Math.max(240, viewportW * 0.42);
  const dragRightSpan = Math.max(260, viewportW * 0.45);
  const hasDrag = Math.abs(dragPx) >= 0.25;
  const mapPaintedX = (restX: number): number => {
    if (!hasDrag) return restX;
    const dist = restX - footX;
    const env =
      dist <= 0 ? Math.exp(dist / dragLeftSpan) : Math.exp(-dist / dragRightSpan);
    return restX - dragPx * env;
  };

  // 1) 3D Floor-Separation Cel Shadow (anchors cleanly underneath the folded spring arches!)
  if (openT > 0.05) {
    const restBotY = baseRunwayCY + baseTrackH * 0.5;
    const baseShThick = lerp(2, 7.5, openT);
    const getShadowLift = (idx: number): number =>
      SCRATCH_IS_ARCH[idx] === 1 && waveActive
        ? 0
        : Math.max(0, restBotY - SCRATCH_BOT_Y[idx]);

    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const shX =
        SCRATCH_IS_ARCH[i] === 1 && waveActive ? SCRATCH_REST_X[i] : SCRATCH_BOT_X[i];
      const liftAmt = getShadowLift(i);
      const shTop = restBotY + lipH - liftAmt * 0.08;
      if (i === 0) ctx.moveTo(shX, shTop);
      else if (i < N) {
        const shXNext =
          SCRATCH_IS_ARCH[i + 1] === 1 && waveActive
            ? SCRATCH_REST_X[i + 1]
            : SCRATCH_BOT_X[i + 1];
        const liftNext = getShadowLift(i + 1);
        const shNext = restBotY + lipH - liftNext * 0.08;
        ctx.quadraticCurveTo(shX, shTop, (shX + shXNext) * 0.5, (shTop + shNext) * 0.5);
      } else {
        ctx.lineTo(shX, shTop);
      }
    }
    for (let i = N; i >= 0; i--) {
      const shX =
        SCRATCH_IS_ARCH[i] === 1 && waveActive ? SCRATCH_REST_X[i] : SCRATCH_BOT_X[i];
      const liftAmt = getShadowLift(i);
      const shThick = Math.max(
        2.2,
        baseShThick * (1 - clamp(liftAmt / 140) * 0.52)
      );
      const shBot = restBotY + lipH - liftAmt * 0.08 + shThick;
      if (i === N) ctx.lineTo(shX, shBot);
      else if (i > 0) {
        const shXPrev =
          SCRATCH_IS_ARCH[i - 1] === 1 && waveActive
            ? SCRATCH_REST_X[i - 1]
            : SCRATCH_BOT_X[i - 1];
        const liftPrev = getShadowLift(i - 1);
        const shPrevThick = Math.max(
          2.2,
          baseShThick * (1 - clamp(liftPrev / 140) * 0.52)
        );
        const shPrev = restBotY + lipH - liftPrev * 0.08 + shPrevThick;
        ctx.quadraticCurveTo(shX, shBot, (shX + shXPrev) * 0.5, (shBot + shPrev) * 0.5);
      } else {
        ctx.lineTo(shX, shBot);
      }
    }
    ctx.closePath();
    ctx.fillStyle = celShadow;
    ctx.fill();
  }

  // 2) 3D Cel Front Curb Lip (normal-aware so vertical wall climbs stay crisp with zero dangling fang!)
  if (lipH > 1.5) {
    if (cornerR > 0.5 && !waveActive) {
      ctx.beginPath();
      ctx.roundRect(
        leftX,
        SCRATCH_BOT_Y[0] - 1,
        curW,
        lipH + 1,
        cornerR
      );
    } else {
      const archLipScale = waveActive && releaseP < 0.5 ? 0.38 : 1;
      for (let i = 0; i <= N; i++) {
        const horizWeight = clamp(-SCRATCH_NY[i], 0, 1);
        const scale = SCRATCH_IS_ARCH[i] === 1 ? archLipScale : 1;
        SCRATCH_LIP_Y[i] = SCRATCH_BOT_Y[i] + lipH * scale * horizWeight;
      }
      traceBandPolySpline(
        ctx,
        N,
        SCRATCH_BOT_X,
        SCRATCH_BOT_Y,
        SCRATCH_BOT_X,
        SCRATCH_LIP_Y,
        -1,
        0
      );
    }
    ctx.fillStyle = curbLipCol;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = waveActive ? 2.8 : 3.5;
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  // 3) Main 3-Lane Marathon Track Surface
  ctx.save();
  if (cornerR > 0.5 && !waveActive) {
    ctx.beginPath();
    ctx.roundRect(
      leftX,
      SCRATCH_TOP_Y[0],
      curW,
      SCRATCH_BOT_Y[0] - SCRATCH_TOP_Y[0],
      cornerR
    );
  } else {
    traceBandPolySpline(
      ctx,
      N,
      SCRATCH_TOP_X,
      SCRATCH_TOP_Y,
      SCRATCH_BOT_X,
      SCRATCH_BOT_Y
    );
  }
  ctx.fillStyle = laneMidCol;
  ctx.fill();
  ctx.clip();

  if (cornerR > 0.5 && !waveActive) {
    ctx.fillStyle = laneTopCol;
    ctx.fillRect(
      leftX,
      SCRATCH_TOP_Y[0] - 6,
      curW,
      SCRATCH_L1_Y[0] - SCRATCH_TOP_Y[0] + 6
    );
    ctx.fillStyle = laneBotCol;
    ctx.fillRect(
      leftX,
      SCRATCH_L2_Y[0],
      curW,
      SCRATCH_BOT_Y[0] - SCRATCH_L2_Y[0] + 6
    );
  } else {
    traceBandPolySpline(
      ctx,
      N,
      SCRATCH_TOP_X,
      SCRATCH_TOP_Y,
      SCRATCH_L1_X,
      SCRATCH_L1_Y,
      waveActive ? 0 : -6,
      0
    );
    ctx.fillStyle = laneTopCol;
    ctx.fill();

    traceBandPolySpline(
      ctx,
      N,
      SCRATCH_L2_X,
      SCRATCH_L2_Y,
      SCRATCH_BOT_X,
      SCRATCH_BOT_Y,
      0,
      waveActive ? 0 : 6
    );
    ctx.fillStyle = laneBotCol;
    ctx.fill();
  }

  // Brief early morph-blend carryover of the original progress bar's white right section
  if (rf < 0.45) {
    const remFrac = 1 - rf / 0.45;
    const splitX = leftX + curW * lerp(progressFill, 1, rf / 0.45);
    ctx.fillStyle = trackWhite;
    ctx.fillRect(
      splitX,
      baseRunwayCY - targetTrackH * 2,
      rightX - splitX + 20,
      targetTrackH * 4
    );
    if (remFrac > 0.1) {
      ctx.strokeStyle = darkInk;
      ctx.lineWidth = 3;
      ctx.beginPath();
      sampleRibbonFromGrid(splitX, 0, N);
      ctx.moveTo(sampledX, sampledY);
      sampleRibbonFromGrid(splitX, 1, N);
      ctx.lineTo(sampledX, sampledY);
      ctx.stroke();
    }
  }

  // 4) Painted Marathon Track Markings riding smoothly around every loop
  const markT = clamp((rf - 0.22) / 0.62, 0, 1);
  if (markT > 0.04) {
    ctx.strokeStyle = laneEdgeCol;
    ctx.lineWidth = Math.max(1.8, (waveActive ? 2.7 : baseTrackH * 0.055)) * markT;
    ctx.lineJoin = "round";
    strokeLaneSpline(ctx, N, 0.09);
    strokeLaneSpline(ctx, N, 0.91);

    // Two painted dashed lane dividers stepped continuously along shifted arc length
    ctx.strokeStyle = laneLineCol;
    ctx.lineWidth = Math.max(1.8, (waveActive ? 2.6 : baseTrackH * 0.05)) * markT;
    ctx.lineCap = "round";
    const dashStep = 44;
    const dashDuty = 25;
    for (let laneIdx = 0; laneIdx < 2; laneIdx++) {
      const laneFrac = laneIdx === 0 ? 0.28 : 0.62;
      ctx.beginPath();
      let drawing = false;
      let prevPx = lerp(SCRATCH_TOP_X[0], SCRATCH_BOT_X[0], laneFrac);
      let prevPy = lerp(SCRATCH_TOP_Y[0], SCRATCH_BOT_Y[0], laneFrac);
      let prevArc =
        SCRATCH_ARC[0] +
        (hasDrag
          ? dragPx * Math.exp((SCRATCH_REST_X[0] - footX) / dragLeftSpan)
          : 0);

      for (let i = 1; i <= N; i++) {
        const px = lerp(SCRATCH_TOP_X[i], SCRATCH_BOT_X[i], laneFrac);
        const py = lerp(SCRATCH_TOP_Y[i], SCRATCH_BOT_Y[i], laneFrac);
        const dist = SCRATCH_REST_X[i] - footX;
        const env = hasDrag
          ? dist <= 0
            ? Math.exp(dist / dragLeftSpan)
            : Math.exp(-dist / dragRightSpan)
          : 0;
        const curArc = SCRATCH_ARC[i] + dragPx * env;
        const segLen = curArc - prevArc;

        if (segLen > 0.001) {
          let k = Math.floor(prevArc / dashStep);
          while (k * dashStep < curArc) {
            const dStart = k * dashStep;
            const dEnd = dStart + dashDuty;
            const s0 = Math.max(prevArc, dStart);
            const s1 = Math.min(curArc, dEnd);
            if (s1 > s0 + 0.001) {
              const t0 = (s0 - prevArc) / segLen;
              const t1 = (s1 - prevArc) / segLen;
              const x0 = prevPx + (px - prevPx) * t0;
              const y0 = prevPy + (py - prevPy) * t0;
              const x1 = prevPx + (px - prevPx) * t1;
              const y1 = prevPy + (py - prevPy) * t1;
              if (!drawing || t0 > 0.001) {
                ctx.moveTo(x0, y0);
              }
              ctx.lineTo(x1, y1);
              drawing = t1 >= 0.999;
            } else {
              drawing = false;
            }
            if (dEnd >= curArc) break;
            drawing = false;
            k++;
          }
        }

        prevPx = px;
        prevPy = py;
        prevArc = curArc;
      }
      ctx.stroke();
    }

    // Slanted 2.5D Checkered START Line (batched into 2 fills total instead of 12)
    const restLineX = startLineX + 28;
    const checkerCols = 2;
    const checkerRows = 6;
    const cellW = 7.5;

    for (let parity = 0; parity < 2; parity++) {
      ctx.beginPath();
      for (let r = 0; r < checkerRows; r++) {
        const fA = r / checkerRows;
        const fB = (r + 1) / checkerRows;
        const slantA = fA * baseTrackH * 0.36;
        const slantB = fB * baseTrackH * 0.36;
        for (let c = 0; c < checkerCols; c++) {
          if ((r + c) % 2 !== parity) continue;
          const mTL = mapPaintedX(restLineX + slantA + c * cellW);
          const mTR = mapPaintedX(restLineX + slantA + (c + 1) * cellW);
          const mBR = mapPaintedX(restLineX + slantB + (c + 1) * cellW);
          const mBL = mapPaintedX(restLineX + slantB + c * cellW);
          sampleRibbonFromGrid(mTL, fA, N);
          ctx.moveTo(sampledX, sampledY);
          sampleRibbonFromGrid(mTR, fA, N);
          ctx.lineTo(sampledX, sampledY);
          sampleRibbonFromGrid(mBR, fB, N);
          ctx.lineTo(sampledX, sampledY);
          sampleRibbonFromGrid(mBL, fB, N);
          ctx.lineTo(sampledX, sampledY);
          ctx.closePath();
        }
      }
      ctx.fillStyle = parity === 0 ? "#FFFFFF" : darkInk;
      ctx.fill();
    }

    // Bold Painted Lane Numbers ("1", "2", "3") riding right behind the START line
    if (markT > 0.35 && baseTrackH > 32) {
      const numScale = clamp((markT - 0.35) / 0.65);
      ctx.save();
      ctx.fillStyle = laneEdgeCol;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < LANE_NUM_SPECS.length; i++) {
        const l = LANE_NUM_SPECS[i];
        const mPos = mapPaintedX(restLineX + l.xOff);
        sampleRibbonFromGrid(mPos - 8, l.f, N);
        const x0 = sampledX;
        const y0 = sampledY;
        sampleRibbonFromGrid(mPos + 8, l.f, N);
        const slope = Math.atan2(sampledY - y0, Math.max(2, sampledX - x0));
        sampleRibbonFromGrid(mPos, l.f, N);
        ctx.save();
        ctx.translate(sampledX, sampledY + 1);
        ctx.rotate(slope);
        ctx.transform(1, 0, 0.34, numScale, 0, 0);
        ctx.font = `900 ${Math.round(baseTrackH * l.szMul)}px "JetBrains Mono", monospace`;
        ctx.fillText(l.label, 0, 0);
        ctx.restore();
      }

      // Forward marathon sprint chevrons (>>>) down Lane 2 batched into 1 stroke
      const chevSpacing = Math.max(92, viewportW * 0.12);
      ctx.strokeStyle = isDark ? "#F59E0B" : "rgba(255, 255, 255, 0.9)";
      ctx.lineWidth = 3.2 * numScale;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let restCx = restLineX + 68; restCx < rightX + 80; restCx += chevSpacing) {
        for (let c = 0; c < 2; c++) {
          const rx = restCx + c * 11;
          const mTip = mapPaintedX(rx + 3);
          const mTail = mapPaintedX(rx - 6);
          if (mTip < leftX || mTail > rightX + 10) continue;
          sampleRibbonFromGrid(mTip, 0.45, N);
          const xTip = sampledX;
          const yTip = sampledY;
          sampleRibbonFromGrid(mTail, 0.45, N);
          ctx.moveTo(sampledX, sampledY - 6 * numScale);
          ctx.lineTo(xTip, yTip);
          ctx.lineTo(sampledX, sampledY + 6 * numScale);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    // Twin scorched Mach-5 marathon skid streaks riding right along Lane 2
    if (skidEndX !== null && skidEndX > startLineX - 10) {
      const s0 = Math.max(leftX, mapPaintedX(startLineX - 16));
      const s1 = Math.min(rightX, skidEndX);
      const skidSteps = isCompact ? 14 : 22;
      for (let laneIdx = 0; laneIdx < 2; laneIdx++) {
        const laneF = laneIdx === 0 ? 0.38 : 0.52;
        ctx.beginPath();
        for (let i = 0; i <= skidSteps; i++) {
          const sx = lerp(s0, s1, i / skidSteps);
          sampleRibbonFromGrid(sx, laneF, N);
          if (i === 0) ctx.moveTo(sampledX, sampledY);
          else ctx.lineTo(sampledX, sampledY);
        }
        ctx.strokeStyle = darkInk;
        ctx.lineWidth = 6.5;
        ctx.lineCap = "round";
        ctx.stroke();

        ctx.strokeStyle = "#FBBF24";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  }

  ctx.restore();

  // 5) Crisp outer top, bottom & hard-left-border manga ink outlines around the rubber loops
  if (cornerR > 0.5 && !waveActive) {
    ctx.beginPath();
    ctx.roundRect(
      leftX,
      SCRATCH_TOP_Y[0],
      curW,
      SCRATCH_BOT_Y[0] - SCRATCH_TOP_Y[0],
      cornerR
    );
  } else {
    traceBandPolySpline(
      ctx,
      N,
      SCRATCH_TOP_X,
      SCRATCH_TOP_Y,
      SCRATCH_BOT_X,
      SCRATCH_BOT_Y
    );
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = waveActive ? 3.5 : 4;
  ctx.lineJoin = "round";
  ctx.stroke();

  ctx.restore();
}
