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

const MAX_VERTS = 280;
const SCRATCH_REST_X = new Float32Array(MAX_VERTS + 1);
const SCRATCH_CX = new Float32Array(MAX_VERTS + 1);
const SCRATCH_CY = new Float32Array(MAX_VERTS + 1);
const SCRATCH_ARC = new Float32Array(MAX_VERTS + 1);
const SCRATCH_NX = new Float32Array(MAX_VERTS + 1);
const SCRATCH_NY = new Float32Array(MAX_VERTS + 1);
const SCRATCH_HALF_TH = new Float32Array(MAX_VERTS + 1);
const SCRATCH_TOP_X = new Float32Array(MAX_VERTS + 1);
const SCRATCH_TOP_Y = new Float32Array(MAX_VERTS + 1);
const SCRATCH_L1_X = new Float32Array(MAX_VERTS + 1);
const SCRATCH_L1_Y = new Float32Array(MAX_VERTS + 1);
const SCRATCH_L2_X = new Float32Array(MAX_VERTS + 1);
const SCRATCH_L2_Y = new Float32Array(MAX_VERTS + 1);
const SCRATCH_BOT_X = new Float32Array(MAX_VERTS + 1);
const SCRATCH_BOT_Y = new Float32Array(MAX_VERTS + 1);

const MAX_WAVES = 8;
const WAVE_CX = new Float32Array(MAX_WAVES);
const WAVE_AMP = new Float32Array(MAX_WAVES);
const WAVE_HALF_W = new Float32Array(MAX_WAVES);
const FOLD_WEIGHT = new Float32Array(MAX_WAVES);
const FOLD_WOBBLE = new Float32Array(MAX_WAVES);
const FOLD_AMP = new Float32Array(MAX_WAVES);

// Desktop (K = 8) & Compact/Mobile (K = 4) sculptural self-folding rubber fabric loops
// Launches span across Beat 3 so Luffy's entire running charge visibly builds a huge, thick stack
const DESKTOP_LAUNCH = [0.0, 0.07, 0.15, 0.24, 0.34, 0.45, 0.57, 0.69] as const;
const DESKTOP_HEIGHT_RATIO = [1.0, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3] as const;

const COMPACT_LAUNCH = [0.0, 0.15, 0.34, 0.56] as const;
const COMPACT_HEIGHT_RATIO = [1.0, 0.82, 0.64, 0.44] as const;

const TWO_PI = Math.PI * 2;

let cachedGridN = -1;
let cachedLeftX = NaN;
let cachedRightX = NaN;
let cachedSplitX = NaN;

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
 * Populates the non-uniform resting material X grid whenever runway bounds change.
 * Concentrates ~78% of vertices across the folded fabric loop zone so tight U-turns
 * and overhanging diagonal loops stay buttery round at 60fps.
 */
function ensureRunwayGrid(
  N: number,
  leftX: number,
  rightX: number,
  foldEndX: number
): void {
  const splitX = clamp(foldEndX, leftX + 40, rightX - 20);
  if (
    cachedGridN === N &&
    Math.abs(cachedLeftX - leftX) < 0.25 &&
    Math.abs(cachedRightX - rightX) < 0.25 &&
    Math.abs(cachedSplitX - splitX) < 0.25
  ) {
    return;
  }

  cachedGridN = N;
  cachedLeftX = leftX;
  cachedRightX = rightX;
  cachedSplitX = splitX;

  const leftVerts = Math.round(N * 0.78);
  const rightVerts = N - leftVerts;

  for (let i = 0; i <= N; i++) {
    if (i <= leftVerts) {
      const s = i / leftVerts;
      SCRATCH_REST_X[i] = lerp(leftX, splitX, s);
    } else {
      const s = (i - leftVerts) / rightVerts;
      SCRATCH_REST_X[i] = lerp(splitX, rightX, s);
    }
  }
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

  const N = isCompact ? 168 : 248;

  const stackP = clamp(waveStackProgress, 0, 1);
  const strainP = clamp(waveStrain, 0, 1);
  const releaseP = clamp(waveReleaseProgress, 0, 1);
  const dashP = clamp(waveDashProgress, 0, 1);
  const waveActive =
    widthT > 0.8 && (stackP > 0.001 || releaseP > 0.001 || dashP > 0.001);

  const foldVerts = Math.round(N * 0.78);
  const waveCount = isCompact ? 4 : 8;
  const launches = isCompact ? COMPACT_LAUNCH : DESKTOP_LAUNCH;
  const heightRatios = isCompact ? COMPACT_HEIGHT_RATIO : DESKTOP_HEIGHT_RATIO;

  const originX = footX - 6;
  const availSpan = Math.max(110, originX - leftX);
  const baseStackSpan = isCompact
    ? Math.min(availSpan * 0.62, 150)
    : Math.min(availSpan * 0.72, 440);

  // Horizontal spring compression: each wave impact squishes the pile, strain coils it tighter against leftX,
  // and release springs it outward!
  let impactSquish = 0;
  if (waveActive && dashP <= 0.001) {
    for (let m = 0; m < waveCount; m++) {
      const slotEstX = lerp(
        leftX + 10,
        leftX + baseStackSpan - 12,
        waveCount > 1 ? m / (waveCount - 1) : 0
      );
      const tTravel =
        (Math.max(40, originX - slotEstX) / Math.max(40, originX - leftX)) * 0.13;
      const age = stackP - launches[m] - tTravel;
      if (age > 0 && age < 0.35) {
        impactSquish += Math.exp(-age * 11) * Math.sin(age * 34) * 0.045;
      }
    }
  }
  const springStrainSquish =
    waveActive && dashP <= 0.001
      ? strainP * 0.14 + Math.sin(elapsedSec * 30) * 0.018 * strainP
      : 0;
  const releaseExpand = releaseP > 0.001 ? easeOutCubic(clamp(releaseP / 0.45)) * 0.22 : 0;
  const springCompressScale = clamp(
    1 - springStrainSquish - impactSquish + releaseExpand,
    0.76,
    1.22
  );
  const stackSpan = baseStackSpan * springCompressScale;
  const foldEndX = leftX + stackSpan;
  ensureRunwayGrid(N, leftX, rightX, foldEndX);

  const maxTallH = isCompact
    ? clamp(Math.min(availSpan * 0.88, viewportH * 0.29, baseTrackH * 3.5), 118, 184)
    : clamp(Math.min(availSpan * 0.6, viewportH * 0.4, baseTrackH * 4.7), 148, 298);
  const slotSpacing = stackSpan / Math.max(1, waveCount);
  // Chunky, meaty rubber ribbon scaled safely to slot spacing so loops stay thick without tangling
  const foldedHalfTh = isCompact
    ? clamp(slotSpacing * 0.34, 10.5, 13.5)
    : clamp(slotSpacing * 0.34, 14.5, 19.5);
  const flatHalfTh = baseTrackH * 0.5;

  const travelH = maxTallH * 0.22;
  const travelHalfW = clamp(availSpan * 0.155, 48, 96);
  const maxTravelSpan = Math.max(40, originX - leftX);

  let activeTravelCount = 0;
  let surgeCx = footX + 20;
  let surgeAmp = 0;
  let surgeHw = clamp(availSpan * 0.3, 74, 158);
  let surgeLean = 0;
  let aftershockAmp = 0;
  let feedPhase = 0;

  if (waveActive) {
    if (dashP > 0.001) {
      // Beat 4: Cohesive released wave surges across the right runway & dissipates
      for (let m = 0; m < waveCount; m++) {
        FOLD_WEIGHT[m] = 0;
        FOLD_WOBBLE[m] = 0;
        FOLD_AMP[m] = 0;
      }
      surgeCx = lerp(footX + 20, rightX + 80, easeOutCubic(dashP));
      surgeAmp = maxTallH * 0.44 * Math.exp(-dashP * 2.6);
      surgeHw = lerp(surgeHw, surgeHw * 1.4, dashP);
      surgeLean = maxTallH * 0.065 * Math.exp(-dashP * 3.0);
      aftershockAmp =
        maxTallH * 0.065 * Math.exp(-dashP * 4.2) * Math.sin(dashP * Math.PI * 5);
    } else {
      feedPhase = elapsedSec * 40;

      for (let m = 0; m < waveCount; m++) {
        const foldSlotX = lerp(
          leftX + 12,
          foldEndX - 16,
          waveCount > 1 ? m / (waveCount - 1) : 0
        );
        const tLaunch = launches[m];
        const targetH = maxTallH * heightRatios[m];

        if (stackP <= tLaunch) {
          FOLD_WEIGHT[m] = 0;
          FOLD_WOBBLE[m] = 0;
          FOLD_AMP[m] = targetH;
        } else {
          const elapsed = stackP - tLaunch;
          const tTravel =
            (Math.max(40, originX - foldSlotX) / maxTravelSpan) * 0.13;
          if (elapsed < tTravel) {
            // Fast leftward wave racing across the track toward the left pile
            const uRaw = elapsed / tTravel;
            const uMove = lerp(uRaw, easeOutCubic(uRaw), 0.2);
            WAVE_CX[activeTravelCount] = lerp(originX, foldSlotX, uMove);
            WAVE_AMP[activeTravelCount] =
              travelH *
              smoothstep01(uRaw / 0.16) *
              (1 - smoothstep01((uRaw - 0.82) / 0.18) * 0.25);
            WAVE_HALF_W[activeTravelCount] = travelHalfW;
            activeTravelCount++;

            FOLD_WEIGHT[m] = 0;
            FOLD_WOBBLE[m] = 0;
            FOLD_AMP[m] = targetH;
          } else {
            const stackAge = elapsed - tTravel;
            const settleT = clamp(stackAge / 0.12);
            const overshoot =
              Math.sin(settleT * Math.PI * 1.45) * (1 - settleT) * 0.28;
            // Coiled spring vertical + axial oscillation as folds compress against the left wall
            const springRipple =
              1 +
              Math.sin(elapsedSec * 28 - m * 0.7) * (0.045 + 0.065 * strainP);
            const strainSwell = 1 + strainP * (m === 0 ? 0.12 : 0.08);

            FOLD_WEIGHT[m] = clamp(easeOutCubic(settleT) + overshoot, 0, 1.24);
            // Spring-like lateral compression & rebound sway
            const impactBounce =
              Math.sin(stackAge * 36) * Math.exp(-stackAge * 8.0) * 0.12;
            const springTremor =
              Math.sin(elapsedSec * 26 - m * 0.9) * (0.04 + 0.06 * strainP);
            FOLD_WOBBLE[m] = impactBounce + springTremor;
            FOLD_AMP[m] = targetH * springRipple * strainSwell;
          }
        }
      }

      if (releaseP > 0.001) {
        // Pre-run release: stacked loops uncoil swiftly left-to-right ahead of the rising surge crest
        const uncoilT = clamp(releaseP / 0.56);
        const releaseSweepX = lerp(
          leftX - 30,
          foldEndX + 55,
          easeOutCubic(uncoilT)
        );

        for (let m = 0; m < waveCount; m++) {
          const foldSlotX = lerp(
            leftX + 12,
            foldEndX - 16,
            waveCount > 1 ? m / (waveCount - 1) : 0
          );
          const distAhead = foldSlotX - releaseSweepX;
          const unfoldMask =
            smoothstep01((distAhead + 18) / 56) *
            (1 - smoothstep01(clamp((releaseP - 0.52) / 0.16)));
          FOLD_WEIGHT[m] *= unfoldMask;
          FOLD_WOBBLE[m] *= unfoldMask;
        }

        const relEase = easeInOutCubic(releaseP);
        surgeCx = lerp(leftX - 10, footX + 20, relEase);
        const riseIn = smoothstep01(clamp((releaseP - 0.1) / 0.3));
        const midBoost = Math.sin(releaseP * Math.PI) * maxTallH * 0.08;
        surgeAmp = (maxTallH * 0.44 + midBoost) * riseIn;
        surgeLean = maxTallH * 0.065 * riseIn;
      }
    }
  }

  const frontDipBase =
    waveActive && dashP <= 0.001 && releaseP <= 0.001
      ? maxTallH * 0.045 * Math.sin(elapsedSec * 28) * clamp(stackP * 3)
      : 0;
  const taffyActive = taffyStretch > 0.02;
  const taffySpan = Math.max(180, viewportW - footX);
  const taffyThickSpan = Math.max(160, viewportW * 0.42);
  const feedActive =
    waveActive && dashP <= 0.001 && releaseP <= 0.001 && stackP > 0.1;
  const feedRamp = feedActive ? clamp((stackP - 0.1) / 0.25) : 0;

  const thetaStart = -0.96 * Math.PI;
  const thetaEnd = (waveCount - 1) * TWO_PI + Math.PI;
  const tailFoldWeight = clamp(FOLD_WEIGHT[waveCount - 1], 0, 1);

  for (let i = 0; i <= N; i++) {
    const restX = SCRATCH_REST_X[i];
    let x = restX;
    let dy = 0;
    let localFoldEnv = 0;
    let effHOut = 0;

    if (waveActive) {
      if (i <= foldVerts) {
        const s = i / foldVerts;
        const theta = lerp(thetaStart, thetaEnd, s);
        // Peak-centered loop ownership: loop m spans from trough (m-0.5)*2PI to trough (m+0.5)*2PI
        // so active folds land cleanly on the flat ground with zero half-loop stump or kink!
        const loopPos = (theta + Math.PI) / TWO_PI;
        const mOwn = clamp(Math.floor(loopPos), 0, waveCount - 1);
        const fWeight = FOLD_WEIGHT[mOwn];
        const fWobble = FOLD_WOBBLE[mOwn];
        const fAmp = FOLD_AMP[mOwn];

        const effH = fAmp * clamp(fWeight, 0, 1.25);
        effHOut = effH;
        localFoldEnv = clamp(fWeight, 0, 1);

        if (effH > 0.2) {
          const cosT = Math.cos(theta);
          const sin2T = Math.sin(2 * theta);
          const upFrac = 0.5 + 0.5 * cosT;
          const downFrac = 1 - upFrac;

          // Tall rounded arch + subtle bottom U-loop sag only between active neighbors
          const nextW = mOwn + 1 < waveCount ? clamp(FOLD_WEIGHT[mOwn + 1], 0, 1) : 0;
          const sagMask = mOwn === 0 ? 1 : Math.min(localFoldEnv, nextW);
          const lift = effH * upFrac;
          const sag = effH * 0.065 * downFrac * sagMask;
          dy -= lift - sag;

          // Clean forward diagonal lean anchored at the ground (upFrac=0 at troughs -> C1-smooth exit!)
          // Capped relative to slotSpacing so chunky loops press shoulder-to-shoulder without tangling
          const maxLean = slotSpacing * 1.18;
          const rawLean = effH * (0.28 + fWobble);
          const leanAmp = Math.min(rawLean, maxLean);
          // sin(2*theta) widens both top crest & bottom trough for plush, pinch-free U-turns
          const widthAmp =
            (isCompact ? 5.2 : 8.4) * smoothstep01(effH / 26) +
            Math.min(effH * 0.048, slotSpacing * 0.28);
          x += leanAmp * upFrac + widthAmp * sin2T;
        }
      }

      // Fast traveling waves & pre-run/Beat-4 release surge wave
      let waveThin = 0;
      for (let tIdx = 0; tIdx < activeTravelCount; tIdx++) {
        const dx = restX - WAVE_CX[tIdx];
        const hw = WAVE_HALF_W[tIdx];
        if (dx > -hw && dx < hw) {
          const u = dx / hw;
          const k = 1 - u * u;
          const bell = k * k;
          dy -= WAVE_AMP[tIdx] * bell;
          x -= WAVE_AMP[tIdx] * 0.07 * bell;
          waveThin = Math.max(waveThin, bell * 0.45);
        }
      }

      if (surgeAmp > 0.35) {
        const dx = restX - surgeCx;
        if (dx > -surgeHw && dx < surgeHw) {
          const u = dx / surgeHw;
          const u2 = u * u;
          const k = 1 - u2;
          const bell = k * k * (1 + 0.65 * u2);
          // Suppress surge inside active loops so uncoiling folds never double-twist
          const surgeMask = 1 - smoothstep01(effHOut / 12);
          dy -= surgeAmp * bell * surgeMask;
          x += surgeLean * bell * surgeMask;
          waveThin = Math.max(waveThin, bell * 0.42 * surgeMask);
        }
      }

      // Fast continuous rubber feed ripples shooting leftward from Luffy's sandals into the pile
      if (feedActive && restX >= foldEndX + 12 && restX < originX) {
        const distFromFoot = originX - restX;
        const feedFade =
          smoothstep01(distFromFoot / 28) *
          smoothstep01((restX - (foldEndX + 12)) / 42);
        const feedWave = Math.sin(distFromFoot * 0.056 - feedPhase);
        const feedAmp = Math.min(maxTallH * 0.028, 7.5);
        dy -= feedWave * feedAmp * feedRamp * feedFade;
        x += Math.cos(distFromFoot * 0.056 - feedPhase) * 2.2 * feedRamp * feedFade;
      }

      if (aftershockAmp !== 0 && restX < footX + 60) {
        const uAfter = clamp((restX - leftX) / Math.max(80, footX - leftX));
        dy -= aftershockAmp * Math.sin(uAfter * Math.PI * 2);
      }

      if (restX > originX && restX < originX + 42 && frontDipBase !== 0) {
        const frontEnv = 1 - (restX - originX) / 42;
        dy += frontEnv * frontDipBase;
      }

      // Hard left border guarantee: vertex 0 stays pinned at leftX, and all points stay >= leftX
      if (i === 0) {
        x = leftX;
      } else {
        x = Math.max(leftX + 0.5, x);
      }

      let thinFactor = 0;
      if (i <= foldVerts) {
        const s = i / foldVerts;
        const tailFlare = 1 - smoothstep01((s - 0.88) / 0.12) * 0.35;
        thinFactor = Math.max(
          localFoldEnv * tailFlare,
          smoothstep01(effHOut / 14)
        );
      } else if (restX < foldEndX + 72) {
        thinFactor =
          tailFoldWeight * 0.65 * (1 - smoothstep01((restX - foldEndX) / 72));
      }
      SCRATCH_HALF_TH[i] = lerp(
        flatHalfTh,
        foldedHalfTh,
        clamp(Math.max(thinFactor, waveThin), 0, 1)
      );
    } else {
      SCRATCH_HALF_TH[i] = flatHalfTh;
    }

    if (taffyActive && restX > footX) {
      const uT = clamp((restX - footX) / taffySpan);
      dy += Math.sin(uT * Math.PI) * 5 * taffyStretch;
      if (widthT > 0.8) {
        const uTh = clamp((restX - footX) / taffyThickSpan);
        SCRATCH_HALF_TH[i] *= lerp(
          1,
          0.72,
          Math.sin(uTh * Math.PI * 0.85) * taffyStretch
        );
      }
    }

    SCRATCH_CX[i] = x;
    SCRATCH_CY[i] = baseRunwayCY + dy;
    SCRATCH_ARC[i] =
      i === 0
        ? 0
        : SCRATCH_ARC[i - 1] +
          Math.hypot(x - SCRATCH_CX[i - 1], SCRATCH_CY[i] - SCRATCH_CY[i - 1]);
  }

  // Enforce bounded thickness slope & smooth passes so fold->flat junctions always form a soft funnel
  if (waveActive) {
    const maxStep = (flatHalfTh - foldedHalfTh) * 0.06;
    for (let i = 1; i <= N; i++) {
      if (SCRATCH_HALF_TH[i] > SCRATCH_HALF_TH[i - 1] + maxStep) {
        SCRATCH_HALF_TH[i] = SCRATCH_HALF_TH[i - 1] + maxStep;
      }
    }
    for (let i = N - 1; i >= 0; i--) {
      if (SCRATCH_HALF_TH[i] > SCRATCH_HALF_TH[i + 1] + maxStep) {
        SCRATCH_HALF_TH[i] = SCRATCH_HALF_TH[i + 1] + maxStep;
      }
    }
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 1; i < N; i++) {
        SCRATCH_HALF_TH[i] =
          (SCRATCH_HALF_TH[i - 1] +
            SCRATCH_HALF_TH[i] * 2 +
            SCRATCH_HALF_TH[i + 1]) *
          0.25;
      }
    }
  }

  // 2D Ribbon Normal Offset Pass (+ 3-pass normal smoothing so thick U-turns & valleys never pinch)
  for (let i = 0; i <= N; i++) {
    let nx = 0;
    let ny = -1;
    if (waveActive && i > 0) {
      const iPrev = i - 1;
      const iNext = i < N ? i + 1 : N;
      const tx = SCRATCH_CX[iNext] - SCRATCH_CX[iPrev];
      const ty = SCRATCH_CY[iNext] - SCRATCH_CY[iPrev];
      const len = Math.hypot(tx, ty);
      if (len > 0.001) {
        nx = ty / len;
        ny = -tx / len;
      }
    }
    SCRATCH_NX[i] = nx;
    SCRATCH_NY[i] = ny;
  }

  if (waveActive) {
    for (let pass = 0; pass < 3; pass++) {
      let prevNx = SCRATCH_NX[0];
      let prevNy = SCRATCH_NY[0];
      for (let i = 1; i < N; i++) {
        const curNx = SCRATCH_NX[i];
        const curNy = SCRATCH_NY[i];
        let sx = (prevNx + curNx * 2 + SCRATCH_NX[i + 1]) * 0.25;
        let sy = (prevNy + curNy * 2 + SCRATCH_NY[i + 1]) * 0.25;
        const nLen = Math.hypot(sx, sy);
        if (nLen > 0.001) {
          sx /= nLen;
          sy /= nLen;
        }
        prevNx = curNx;
        prevNy = curNy;
        SCRATCH_NX[i] = sx;
        SCRATCH_NY[i] = sy;
      }
    }
  }

  for (let i = 0; i <= N; i++) {
    const nx = SCRATCH_NX[i];
    const ny = SCRATCH_NY[i];

    const halfTh = SCRATCH_HALF_TH[i];
    const cx = SCRATCH_CX[i];
    const cy = SCRATCH_CY[i];
    const topX = i === 0 ? leftX : Math.max(leftX, cx + nx * halfTh);
    const botX = i === 0 ? leftX : Math.max(leftX, cx - nx * halfTh);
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

  // 1) 3D Floor-Separation Cel Shadow (anchors cleanly underneath the folded loops!)
  if (openT > 0.05) {
    const restBotY = baseRunwayCY + baseTrackH * 0.5;
    const baseShThick = lerp(2, 7.5, openT);
    const getShadowLift = (idx: number): number =>
      idx <= foldVerts && waveActive
        ? 0
        : Math.max(0, restBotY - SCRATCH_BOT_Y[idx]);

    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const shX = i <= foldVerts && waveActive ? SCRATCH_REST_X[i] : SCRATCH_BOT_X[i];
      const liftAmt = getShadowLift(i);
      const shTop = restBotY + lipH - liftAmt * 0.08;
      if (i === 0) ctx.moveTo(shX, shTop);
      else if (i < N) {
        const shXNext = i + 1 <= foldVerts && waveActive ? SCRATCH_REST_X[i + 1] : SCRATCH_BOT_X[i + 1];
        const liftNext = getShadowLift(i + 1);
        const shNext = restBotY + lipH - liftNext * 0.08;
        ctx.quadraticCurveTo(shX, shTop, (shX + shXNext) * 0.5, (shTop + shNext) * 0.5);
      } else {
        ctx.lineTo(shX, shTop);
      }
    }
    for (let i = N; i >= 0; i--) {
      const shX = i <= foldVerts && waveActive ? SCRATCH_REST_X[i] : SCRATCH_BOT_X[i];
      const liftAmt = getShadowLift(i);
      const shThick = Math.max(
        2.2,
        baseShThick * (1 - clamp(liftAmt / 140) * 0.52)
      );
      const shBot = restBotY + lipH - liftAmt * 0.08 + shThick;
      if (i === N) ctx.lineTo(shX, shBot);
      else if (i > 0) {
        const shXPrev = i - 1 <= foldVerts && waveActive ? SCRATCH_REST_X[i - 1] : SCRATCH_BOT_X[i - 1];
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

  // 2) 3D Cel Front Curb Lip (subtle on stretched loops, full thickness on flat track)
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
      traceBandPolySpline(
        ctx,
        N,
        SCRATCH_BOT_X,
        SCRATCH_BOT_Y,
        SCRATCH_BOT_X,
        SCRATCH_BOT_Y,
        -1,
        lipH * (waveActive && releaseP < 0.5 ? 0.68 : 1)
      );
    }
    ctx.fillStyle = curbLipCol;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = waveActive ? 3 : 3.5;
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
      -6,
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
      6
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
