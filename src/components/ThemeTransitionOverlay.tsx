"use client";

import React, { useEffect, useRef } from "react";
import {
  beginThemeTransitionPerfGuard,
  endThemeTransitionPerfGuard,
  type ThemeMode,
} from "@/lib/theme";
import {
  NIKA_CLOUD_FILL_PATH,
  NIKA_FRAME_INK_PATH,
  NIKA_MOON,
  NIKA_SILHOUETTE_PATH,
} from "./NikaMoonSilhouetteData";
import {
  createNikaHybridState,
  markNikaHybridResized,
  renderNikaHybridFrame,
  resetRubberStageStyles,
} from "@/lib/nikaLightTransition";
import { NIKA_RUBBER_FILTER_ID } from "@/lib/perfConstants";
import { getCanvasDpr, isLowEndDevice } from "@/lib/perfProfile";

interface ThemeTransitionOverlayProps {
  targetTheme: ThemeMode | null;
  transitionKey: number;
  onApplyThemeDom: (mode: ThemeMode) => void;
  onCommitThemeState: (mode: ThemeMode) => void;
  onComplete: (mode: ThemeMode) => void;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// ============================================================================
// PRECOMPUTED LUTS & REUSABLE SCRATCH BUFFERS FOR BLACKBEARD DARK VORTEX
// Eliminates thousands of per-frame Math.pow / trig calls & array allocations.
// ============================================================================

interface VortexArmLut {
  steps: number;
  rPow: Float32Array;
  twistPow: Float32Array;
  taper: Float32Array;
  s19: Float32Array;
  s33: Float32Array;
  flickerEnv: Float32Array;
}

const VORTEX_ARM_LUTS = new Map<number, VortexArmLut>();

function getVortexArmLut(steps: number): VortexArmLut {
  const cached = VORTEX_ARM_LUTS.get(steps);
  if (cached) return cached;

  const len = steps + 1;
  const rPow = new Float32Array(len);
  const twistPow = new Float32Array(len);
  const taper = new Float32Array(len);
  const s19 = new Float32Array(len);
  const s33 = new Float32Array(len);
  const flickerEnv = new Float32Array(len);

  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    rPow[i] = Math.pow(s, 1.06);
    twistPow[i] = Math.pow(s, 0.84);
    taper[i] = (0.24 + Math.pow(s, 0.58) * 0.88) * (1 - Math.pow(s, 4.8) * 0.94);
    s19[i] = s * 19;
    s33[i] = s * 33;
    flickerEnv[i] = 1 - s * 0.35;
  }

  const lut: VortexArmLut = { steps, rPow, twistPow, taper, s19, s33, flickerEnv };
  VORTEX_ARM_LUTS.set(steps, lut);
  return lut;
}

interface RibbonLut {
  segs: number;
  sVal: Float32Array;
  wProf: Float32Array;
}

const RIBBON_LUTS = new Map<number, RibbonLut>();

function getRibbonLut(segs: number): RibbonLut {
  const cached = RIBBON_LUTS.get(segs);
  if (cached) return cached;

  const len = segs + 1;
  const sVal = new Float32Array(len);
  const wProf = new Float32Array(len);
  for (let i = 0; i <= segs; i++) {
    const s = i / segs;
    sVal[i] = s;
    wProf[i] = Math.sin(Math.PI * Math.pow(s, 0.78));
  }
  const lut: RibbonLut = { segs, sVal, wProf };
  RIBBON_LUTS.set(segs, lut);
  return lut;
}

interface SwirlApertureLut {
  segs: number;
  a6: Float32Array;
  cosA: Float32Array;
  sinA: Float32Array;
}

const SWIRL_APERTURE_LUTS = new Map<number, SwirlApertureLut>();

function getSwirlApertureLut(segs: number): SwirlApertureLut {
  const cached = SWIRL_APERTURE_LUTS.get(segs);
  if (cached) return cached;

  const len = segs + 1;
  const a6 = new Float32Array(len);
  const cosA = new Float32Array(len);
  const sinA = new Float32Array(len);
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    a6[i] = a * 6;
    cosA[i] = Math.cos(a);
    sinA[i] = Math.sin(a);
  }
  const lut: SwirlApertureLut = { segs, a6, cosA, sinA };
  SWIRL_APERTURE_LUTS.set(segs, lut);
  return lut;
}

// Flat scratch buffers for zero-GC canvas path building
const MAX_ARM_STEPS = 24;
const ARM_LEAD_X = new Float32Array(MAX_ARM_STEPS + 1);
const ARM_LEAD_Y = new Float32Array(MAX_ARM_STEPS + 1);
const ARM_TRAIL_X = new Float32Array(MAX_ARM_STEPS + 1);
const ARM_TRAIL_Y = new Float32Array(MAX_ARM_STEPS + 1);
const ARM_MID_X = new Float32Array(MAX_ARM_STEPS + 1);
const ARM_MID_Y = new Float32Array(MAX_ARM_STEPS + 1);

const MAX_RIBBON_SEGS = 14;
const RIBBON_OUT_X = new Float32Array(MAX_RIBBON_SEGS + 1);
const RIBBON_OUT_Y = new Float32Array(MAX_RIBBON_SEGS + 1);
const RIBBON_IN_X = new Float32Array(MAX_RIBBON_SEGS + 1);
const RIBBON_IN_Y = new Float32Array(MAX_RIBBON_SEGS + 1);

const MAX_SWIRL_SEGS = 96;
const SWIRL_MOD = new Float32Array(MAX_SWIRL_SEGS + 1);

/**
 * Draws a single cel-shaded logarithmic Dark Vortex spiral jaw/arm for Blackbeard's
 * Yami Yami no Mi (Kurouzu). Uses precomputed LUTs & scratch buffers for zero GC churn.
 */
function drawDarkVortexArm(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseAngle: number,
  innerR: number,
  outerR: number,
  twist: number,
  maxHalfWidth: number,
  phase: number,
  armIdx: number,
  bodyFill: string,
  shadeFill: string | null,
  rimStroke: string | null,
  rimWidth: number,
  steps: number
) {
  if (outerR <= innerR + 4 || maxHalfWidth <= 0.004) return;

  const lut = getVortexArmLut(steps);
  const rSpan = outerR - innerR;
  const flickerScale = Math.min(1, maxHalfWidth * 3.4);
  const phase12 = phase * 12 - armIdx * 1.9;
  const phase18 = phase * 18 - armIdx * 3.7;
  const needMid = Boolean(shadeFill);

  for (let i = 0; i <= steps; i++) {
    const r = innerR + lut.rPow[i] * rSpan;
    const spineA = baseAngle + twist * lut.twistPow[i];
    const hw = maxHalfWidth * lut.taper[i];

    // Sharp licking Yami dark-flame serrations along the leading spiral edge
    const flameFlicker =
      (Math.sin(lut.s19[i] - phase12) * 0.042 +
        Math.sin(lut.s33[i] - phase18) * 0.018) *
      lut.flickerEnv[i] *
      flickerScale;

    const leadA = spineA + hw + flameFlicker;
    const trailA = spineA - hw * 0.88;

    ARM_LEAD_X[i] = cx + Math.cos(leadA) * r;
    ARM_LEAD_Y[i] = cy + Math.sin(leadA) * r;
    ARM_TRAIL_X[i] = cx + Math.cos(trailA) * r;
    ARM_TRAIL_Y[i] = cy + Math.sin(trailA) * r;

    if (needMid) {
      const midA = spineA + hw * 0.44 + flameFlicker * 0.5;
      ARM_MID_X[i] = cx + Math.cos(midA) * r;
      ARM_MID_Y[i] = cy + Math.sin(midA) * r;
    }
  }

  // 1. Main pitch-obsidian dark vortex jaw polygon
  ctx.beginPath();
  ctx.moveTo(ARM_LEAD_X[0], ARM_LEAD_Y[0]);
  for (let i = 1; i <= steps; i++) {
    ctx.lineTo(ARM_LEAD_X[i], ARM_LEAD_Y[i]);
  }
  for (let i = steps; i >= 0; i--) {
    ctx.lineTo(ARM_TRAIL_X[i], ARM_TRAIL_Y[i]);
  }
  ctx.closePath();
  ctx.fillStyle = bodyFill;
  ctx.fill();

  // 2. Optional flat two-tone cel-shaded deep violet inner ribbon along leading edge
  if (shadeFill) {
    ctx.beginPath();
    ctx.moveTo(ARM_LEAD_X[0], ARM_LEAD_Y[0]);
    for (let i = 1; i <= steps; i++) {
      ctx.lineTo(ARM_LEAD_X[i], ARM_LEAD_Y[i]);
    }
    for (let i = steps; i >= 0; i--) {
      ctx.lineTo(ARM_MID_X[i], ARM_MID_Y[i]);
    }
    ctx.closePath();
    ctx.fillStyle = shadeFill;
    ctx.fill();
  }

  // 3. Crisp electric Yami-violet rim highlight tracing the leading devouring edge
  if (rimStroke && rimWidth > 0.4) {
    ctx.beginPath();
    ctx.moveTo(ARM_LEAD_X[0], ARM_LEAD_Y[0]);
    for (let i = 1; i <= steps; i++) {
      ctx.lineTo(ARM_LEAD_X[i], ARM_LEAD_Y[i]);
    }
    ctx.strokeStyle = rimStroke;
    ctx.lineWidth = rimWidth;
    ctx.stroke();
  }
}

/**
 * Draws a long, sweeping, razor-tapered spiral vortex streamline ribbon
 * hugging a logarithmic spiral trajectory around the singularity.
 */
function drawOrbitalVortexRibbon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  startR: number,
  endR: number,
  startAngle: number,
  arcSweep: number,
  maxWidth: number,
  fill: string,
  rimColor: string,
  segs: number
) {
  if (maxWidth <= 0.6 || Math.abs(arcSweep) <= 0.05) return;

  const lut = getRibbonLut(segs);
  const rDelta = endR - startR;

  for (let i = 0; i <= segs; i++) {
    const s = lut.sVal[i];
    const r = startR + rDelta * s;
    const a = startAngle + arcSweep * s;
    const hw = maxWidth * lut.wProf[i] * 0.5;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const rOut = r + hw;
    const rIn = r - hw > 4 ? r - hw : 4;
    RIBBON_OUT_X[i] = cx + cos * rOut;
    RIBBON_OUT_Y[i] = cy + sin * rOut;
    RIBBON_IN_X[i] = cx + cos * rIn;
    RIBBON_IN_Y[i] = cy + sin * rIn;
  }

  ctx.beginPath();
  ctx.moveTo(RIBBON_OUT_X[0], RIBBON_OUT_Y[0]);
  for (let i = 1; i <= segs; i++) {
    ctx.lineTo(RIBBON_OUT_X[i], RIBBON_OUT_Y[i]);
  }
  for (let i = segs; i >= 0; i--) {
    ctx.lineTo(RIBBON_IN_X[i], RIBBON_IN_Y[i]);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(RIBBON_OUT_X[0], RIBBON_OUT_Y[0]);
  for (let i = 1; i <= segs; i++) {
    ctx.lineTo(RIBBON_OUT_X[i], RIBBON_OUT_Y[i]);
  }
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = Math.max(1.1, maxWidth * 0.24);
  ctx.stroke();
}

/**
 * Draws an elongated spaghettified void shard / gravitational debris needle
 * directly in world coordinates (no per-shard ctx.save/translate/rotate/restore).
 */
function drawVoidShard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  fill: string,
  stroke: string
) {
  if (length <= 3 || width <= 0.7) return;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const fwd = length * 0.65;
  const back = length * 0.55;
  const wx = -sin * width;
  const wy = cos * width;

  ctx.beginPath();
  ctx.moveTo(x + cos * fwd, y + sin * fwd);
  ctx.lineTo(x - wx, y - wy);
  ctx.lineTo(x - cos * back, y - sin * back);
  ctx.lineTo(x + wx, y + wy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(0.9, width * 0.28);
  ctx.stroke();
}

/**
 * Computes the 6-blade sawtooth radial modulation ONCE into SWIRL_MOD so multiple
 * passes (evenodd clip + outer violet rim + inner electric rim) reuse the same trig.
 */
function computeSwirlApertureMod(
  segs: number,
  bladeAmp: number,
  spin: number
): SwirlApertureLut {
  const lut = getSwirlApertureLut(segs);
  const amp = bladeAmp * 0.65;
  for (let i = 0; i <= segs; i++) {
    const phase = lut.a6[i] - spin;
    const sawWave =
      Math.sin(phase) +
      0.46 * Math.sin(phase * 2 - 0.55) +
      0.22 * Math.sin(phase * 3 - 1.1);
    const mod = 1 + amp * sawWave;
    SWIRL_MOD[i] = mod > 0 ? mod : 0;
  }
  return lut;
}

/**
 * Emits the sawtooth swirl aperture subpath using the precomputed SWIRL_MOD buffer.
 */
function emitSwirlApertureFromMod(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseR: number,
  lut: SwirlApertureLut,
  counterClockwise: boolean
) {
  const segs = lut.segs;
  if (counterClockwise) {
    // Emit in reverse order (exact counter-clockwise counterpart of the same blades)
    for (let i = segs; i >= 0; i--) {
      const r = baseR * SWIRL_MOD[i];
      const px = cx + lut.cosA[i] * r;
      const py = cy + lut.sinA[i] * r;
      if (i === segs) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  } else {
    for (let i = 0; i <= segs; i++) {
      const r = baseR * SWIRL_MOD[i];
      const px = cx + lut.cosA[i] * r;
      const py = cy + lut.sinA[i] * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
}

function drawQuakeCrack(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  angle: number,
  length: number,
  seed: number,
  width: number
) {
  if (length <= 4 || width <= 0.4) return;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  let cx = x0;
  let cy = y0;
  let branchX = x0;
  let branchY = y0;
  let branchAngle = angle;
  const steps = 6;
  const seg = length / steps;
  for (let i = 1; i <= steps; i++) {
    const wobble = Math.sin(seed * 19.3 + i * 7.1) * 0.34;
    const a = angle + wobble;
    cx += Math.cos(a) * seg;
    cy += Math.sin(a) * seg;
    ctx.lineTo(cx, cy);
    if (i === 3) {
      branchX = cx;
      branchY = cy;
      branchAngle = a + (seed % 2 === 0 ? 0.52 : -0.52);
    }
  }
  // Forked secondary seismic fracture branch
  ctx.moveTo(branchX, branchY);
  const bLen = length * 0.34;
  ctx.lineTo(
    branchX + Math.cos(branchAngle) * bLen * 0.55,
    branchY + Math.sin(branchAngle) * bLen * 0.55
  );
  ctx.lineTo(
    branchX + Math.cos(branchAngle + 0.24) * bLen,
    branchY + Math.sin(branchAngle + 0.24) * bLen
  );

  ctx.strokeStyle = "#A855F7";
  ctx.lineWidth = width * 2.1;
  ctx.stroke();

  ctx.strokeStyle = "#E0F2FE";
  ctx.lineWidth = width;
  ctx.stroke();
}

/**
 * Full-Viewport Anime Theme Transition Overlay:
 * - Going to Dark Mode (`blackbeard`): Blackbeard's Yami Yami Black Vortex devours everything
 *   with ONLY "ZEHAHAHA!!" stamping cleanly at peak before Gura Gura cracks clear it.
 * - Going to Light Mode (`gear5`): Live Page Rubber Grab + Blue Kaminari + Vincent Chansard
 *   Gear 5 impact frames + exact traced Sun God Nika silhouette & Full Moon centerpiece!
 */
export const ThemeTransitionOverlay = React.memo(function ThemeTransitionOverlay({
  targetTheme,
  transitionKey,
  onApplyThemeDom,
  onCommitThemeState,
  onComplete,
}: ThemeTransitionOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dispRef = useRef<SVGFEDisplacementMapElement | null>(null);
  const turbRef = useRef<SVGFETurbulenceElement | null>(null);
  const moonCenterRef = useRef<HTMLDivElement | null>(null);
  const nikaSilRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!targetTheme) return;

    const canvas = canvasRef.current;
    if (!canvas) {
      onApplyThemeDom(targetTheme);
      onCommitThemeState(targetTheme);
      onComplete(targetTheme);
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      onApplyThemeDom(targetTheme);
      onCommitThemeState(targetTheme);
      onComplete(targetTheme);
      return;
    }

    // Engage transition perf guard up-front (suppresses hidden CSS transitions &
    // locks off-screen sections to content-visibility: hidden with exact heights).
    beginThemeTransitionPerfGuard();

    const isCoarse = window.matchMedia("(pointer: coarse)").matches;
    const isLow = isLowEndDevice();
    const isCompact = isCoarse || window.innerWidth < 768 || isLow;
    const isDarkTarget = targetTheme === "blackbeard";
    const duration = isDarkTarget ? 1060 : 1340;
    // Trigger CSS theme flip as soon as the canvas reaches 100% opaque coverage:
    // - blackbeard: sealed black at t=0.432 (opens at t=0.58)
    // - gear5: opaque Chansard impact cuts at t=0.36..0.56 + Dawn burst 0.56..0.70
    // Stagger React state commit to the following rAF (concurrent startTransition) so
    // style recalc and React reconciliation never collide on the same frame.
    const domCommitPoint = isDarkTarget ? 0.435 : 0.38;
    let domCommitted = false;
    let stateCommitted = false;
    let completed = false;
    let rafId = 0;
    let start = 0;

    const hybridState =
      targetTheme === "gear5"
        ? createNikaHybridState(
            backdropRef.current,
            dispRef.current,
            turbRef.current,
            isCompact
          )
        : null;

    // Only allocate Blackbeard vortex geometry when transitioning to Dark Mode
    const armSteps = isCompact ? 16 : 24;
    const ribbonSegs = isCompact ? 10 : 14;
    const swirlSegs = isCompact ? 64 : 96;
    const crackCount = isCompact ? 7 : 10;

    const ribbonCount = isCompact ? 12 : 18;
    const vortexRibbons = isDarkTarget
      ? Array.from({ length: ribbonCount }, (_, i) => ({
          angle: (i / ribbonCount) * Math.PI * 2 + (i % 3) * 0.21,
          startDist: 0.22 + ((i * 37) % 100) / 115,
          radialDrop: 0.14 + ((i * 19) % 24) / 100,
          arcSweep: 0.58 + (i % 4) * 0.16,
          width: 5.5 + (i % 4) * 2.6,
          spin: 1.15 + (i % 5) * 0.22,
          fill: i % 3 === 0 ? "#2E1065" : "#120C1F",
          rim: i % 6 === 0 ? "#F59E0B" : i % 2 === 0 ? "#A855F7" : "#7C3AED",
        }))
      : [];

    const streakCount = isCompact ? 18 : 28;
    const suctionStreaks = isDarkTarget
      ? Array.from({ length: streakCount }, (_, i) => ({
          angle: (i / streakCount) * Math.PI * 2 + (i % 4) * 0.09,
          startDist: 0.72 + ((i * 29) % 40) / 100,
          span: 0.26 + ((i * 17) % 26) / 100,
          width: 1.8 + (i % 4) * 0.9,
          phaseOffset: (i % 7) * 0.08,
          color:
            i % 9 === 0
              ? "#F59E0B"
              : i % 3 === 0
              ? "#A855F7"
              : i % 3 === 1
              ? "#4C1D95"
              : "#1C1230",
        }))
      : [];

    const shardCount = isCompact ? 14 : 20;
    const voidShards = isDarkTarget
      ? Array.from({ length: shardCount }, (_, i) => ({
          angle: (i / shardCount) * Math.PI * 2 + 0.14,
          distFactor: 0.26 + ((i * 41) % 100) / 120,
          length: 22 + ((i * 13) % 30),
          width: 2.8 + (i % 4) * 1.1,
          spin: 1.5 + (i % 4) * 0.36,
          fill: i % 6 === 0 ? "#F59E0B" : i % 2 === 0 ? "#08050E" : "#3B1278",
          stroke: i % 6 === 0 ? "#FEF3C7" : "#A855F7",
        }))
      : [];

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = getCanvasDpr(1.5);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };

    let { w, h } = resize();
    const onResize = () => {
      ({ w, h } = resize());
      if (hybridState) markNikaHybridResized(hybridState);
    };
    window.addEventListener("resize", onResize, { passive: true });

    // Track visibility of DOM overlays to avoid redundant style writes when hidden
    let labelVisible = false;
    let moonVisible = false;
    let nikaVisible = false;

    const frame = (now: number) => {
      if (start === 0) start = now;
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);

      // Step 1: Flip CSS theme tokens once canvas is 100% opaque
      if (!domCommitted && t >= domCommitPoint) {
        domCommitted = true;
        onApplyThemeDom(targetTheme);
      } else if (domCommitted && !stateCommitted) {
        // Step 2 (next frame): Schedule time-sliced React state commit
        stateCommitted = true;
        onCommitThemeState(targetTheme);
      }

      // Skip painting while tab is backgrounded; still let the transition finish cleanly
      if (document.hidden && t < 1) {
        rafId = requestAnimationFrame(frame);
        return;
      }

      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.hypot(w, h) * 0.72;

      if (isDarkTarget) {
        // ============================================================
        // BLACKBEARD'S KUROUZU (DARK VORTEX) — DARKNESS EATS THE SITE
        // ============================================================
        const spinAngle = t * Math.PI * 3.8;
        const armCount = 6;
        const reachP = easeOutCubic(Math.min(1, t / 0.3));
        const continuousReach = maxR * (0.14 + reachP * 1.18);
        const continuousTwist = 1.75 + Math.min(1, t / 0.58) * 1.15;

        const drawRagingVortexCurrents = (reach: number, energy: number) => {
          if (energy <= 0.02) return;

          ctx.lineCap = "round";
          ctx.lineJoin = "round";

          // Secondary deep-indigo spiral currents
          for (let a = 0; a < armCount; a++) {
            const baseA =
              ((a + 0.5) / armCount) * Math.PI * 2 + spinAngle * 0.94;
            drawDarkVortexArm(
              ctx,
              cx,
              cy,
              baseA,
              Math.max(10, maxR * 0.025),
              reach * 0.95,
              continuousTwist * 1.06,
              0.135 * (0.65 + 0.35 * energy),
              t,
              a + 10,
              "#120B24",
              "#3B1278",
              "#7C3AED",
              3.2 * energy,
              armSteps
            );
          }

          // Primary pitch-obsidian & electric-violet spiral ridges
          for (let a = 0; a < armCount; a++) {
            const baseA = (a / armCount) * Math.PI * 2 + spinAngle * 1.12;
            drawDarkVortexArm(
              ctx,
              cx,
              cy,
              baseA,
              Math.max(8, maxR * 0.02),
              reach * 1.08,
              continuousTwist,
              0.195 * (0.65 + 0.35 * energy),
              t,
              a,
              "#08050E",
              "#2E1065",
              "#A855F7",
              4.2 * energy,
              armSteps
            );
          }

          // Sweeping curved orbital vortex streamline ribbons
          const orbitPull = 1 - Math.min(1, t / 0.58) * 0.36;
          for (let i = 0; i < vortexRibbons.length; i++) {
            const rb = vortexRibbons[i];
            const rStart = Math.max(36, maxR * rb.startDist * orbitPull);
            const rEnd = Math.max(18, rStart - maxR * rb.radialDrop);
            const aStart = rb.angle + spinAngle * rb.spin * 0.65;
            drawOrbitalVortexRibbon(
              ctx,
              cx,
              cy,
              rStart,
              rEnd,
              aStart,
              rb.arcSweep,
              rb.width * energy,
              rb.fill,
              rb.rim,
              ribbonSegs
            );
          }
        };

        if (t < 0.58) {
          const eatRaw = Math.min(1, t / 0.45);
          const eatP = easeInOutCubic(eatRaw);
          const sealed = eatRaw >= 0.96;

          if (!sealed) {
            ctx.clearRect(0, 0, w, h);
          }

          ctx.save();

          // 1. Gravitational vacuum suction streaks whipping inward from the edges
          if (t < 0.48) {
            const streakLife =
              t < 0.34 ? Math.min(1, t / 0.1) : Math.max(0, (0.48 - t) / 0.14);
            ctx.lineCap = "round";
            for (let i = 0; i < suctionStreaks.length; i++) {
              const s = suctionStreaks[i];
              const pull = (eatP * 1.2 + s.phaseOffset) % 1;
              const rOuter = maxR * (s.startDist * (1.06 - pull * 0.72));
              const rInner = Math.max(
                14,
                rOuter - maxR * s.span * (0.65 + eatP * 0.55)
              );
              const aOuter = s.angle + spinAngle * 0.42;
              const aMid = aOuter + 0.48;
              const aInner = aOuter + 1.04;
              const rMid = (rOuter + rInner) * 0.52;

              ctx.beginPath();
              ctx.moveTo(
                cx + Math.cos(aOuter) * rOuter,
                cy + Math.sin(aOuter) * rOuter
              );
              ctx.quadraticCurveTo(
                cx + Math.cos(aMid) * rMid,
                cy + Math.sin(aMid) * rMid,
                cx + Math.cos(aInner) * rInner,
                cy + Math.sin(aInner) * rInner
              );
              ctx.strokeStyle = s.color;
              ctx.lineWidth = s.width * streakLife;
              ctx.stroke();
            }
          }

          // 2. LAYER 1 — THE CONSUMING VOID MASK (Darkness eats 0% -> 100% of the Light site)
          if (sealed) {
            ctx.fillStyle = "#08050E";
            ctx.fillRect(0, 0, w, h);
          } else {
            // Outer creeping sawtooth vortex perimeter pinching corners inward
            if (eatRaw > 0.24) {
              const pinchP = easeInCubic((eatRaw - 0.24) / 0.72);
              const openR = maxR * 1.26 * (1 - pinchP * 0.98);
              const bladeAmp = 0.2 * (1 - pinchP * 0.3);
              const apertureLut = computeSwirlApertureMod(
                swirlSegs,
                bladeAmp,
                spinAngle * 1.15
              );

              ctx.fillStyle = "#08050E";
              ctx.beginPath();
              ctx.rect(0, 0, w, h);
              emitSwirlApertureFromMod(ctx, cx, cy, openR, apertureLut, true);
              ctx.fill("evenodd");

              if (openR > 18) {
                ctx.beginPath();
                emitSwirlApertureFromMod(ctx, cx, cy, openR, apertureLut, false);
                ctx.strokeStyle = "#4C1D95";
                ctx.lineWidth = 12 * (1 - pinchP * 0.35);
                ctx.stroke();
                ctx.strokeStyle = "#A855F7";
                ctx.lineWidth = 4;
                ctx.stroke();
              }
            }

            // Six widening pitch-obsidian spiral jaws swallowing the Light Mode viewport
            const devourHalfW = 0.07 + Math.pow(eatP, 1.35) * 0.66;
            for (let a = 0; a < armCount; a++) {
              const baseA = (a / armCount) * Math.PI * 2 + spinAngle * 1.12;
              drawDarkVortexArm(
                ctx,
                cx,
                cy,
                baseA,
                4,
                continuousReach * 1.14,
                continuousTwist,
                devourHalfW,
                t,
                a,
                "#08050E",
                null,
                null,
                0,
                armSteps
              );
            }
          }

          // 3. LAYER 2 — CONTINUOUS RAGING VORTEX CURRENTS
          drawRagingVortexCurrents(continuousReach, 1);

          // 4. Compact, razor-edged sawtooth Black-Hole Singularity Core
          const coreR = Math.min(w, h) * (0.045 + reachP * 0.075);
          const coreLut = computeSwirlApertureMod(
            swirlSegs,
            0.22,
            spinAngle * 1.75
          );
          ctx.beginPath();
          emitSwirlApertureFromMod(ctx, cx, cy, coreR, coreLut, false);
          ctx.fillStyle = "#08050E";
          ctx.fill();
          ctx.strokeStyle = "#4C1D95";
          ctx.lineWidth = 8;
          ctx.stroke();
          ctx.strokeStyle = "#A855F7";
          ctx.lineWidth = 3;
          ctx.stroke();

          // 5. Spaghettified angular void shards being pulled straight into the singularity
          for (let i = 0; i < voidShards.length; i++) {
            const sh = voidShards[i];
            const pull = Math.max(0.08, sh.distFactor * (1 - eatP * 0.72));
            const sa = sh.angle + spinAngle * sh.spin * 0.52;
            const r = maxR * pull;
            const sx = cx + Math.cos(sa) * r;
            const sy = cy + Math.sin(sa) * r;
            const dirToCore = Math.atan2(cy - sy, cx - sx) + 0.36;
            drawVoidShard(
              ctx,
              sx,
              sy,
              dirToCore,
              sh.length * (0.75 + eatP * 0.75),
              sh.width * (1.05 - eatP * 0.2),
              sh.fill,
              sh.stroke
            );
          }

          // 6. Tight spinning event-horizon accretion arcs + scarce Marshall Sovereign Gold spark
          ctx.lineCap = "round";
          for (let r = 0; r < 4; r++) {
            const rr = Math.max(22, (48 + r * 38) * (1.22 - eatP * 0.28));
            const arcStart = spinAngle * (1.42 + r * 0.2) + r * 1.5;
            ctx.beginPath();
            ctx.arc(cx, cy, rr, arcStart, arcStart + Math.PI * (1.02 - r * 0.14));
            ctx.strokeStyle =
              r === 0 ? "#F59E0B" : r === 1 ? "#A855F7" : "#6D28D9";
            ctx.lineWidth = r === 0 ? 4.2 : 4.6 - r * 0.8;
            ctx.stroke();
          }

          // 7. Dynamic spinning broken anime singularity shock-arcs at total eclipse / theme commit
          if (t >= 0.45 && t <= 0.57) {
            const pulseT = (t - 0.45) / 0.12;
            const pulseR = Math.min(w, h) * (0.1 + easeOutCubic(pulseT) * 0.36);
            const pulseW = Math.max(0, (1 - pulseT) * 8.5);
            if (pulseW > 0.5) {
              for (let k = 0; k < 3; k++) {
                const sa = spinAngle * 1.6 + (k * Math.PI * 2) / 3;
                ctx.beginPath();
                ctx.arc(cx, cy, pulseR, sa, sa + Math.PI * 0.44);
                ctx.strokeStyle = "#A855F7";
                ctx.lineWidth = pulseW * 2.1;
                ctx.stroke();

                ctx.strokeStyle = k === 0 ? "#F59E0B" : "#E0F2FE";
                ctx.lineWidth = pulseW * 0.75;
                ctx.stroke();
              }
            }
          }

          ctx.restore();
        } else {
          // ============================================================
          // PHASE 2: GURA GURA FRACTURE + CLIPPED SWIRLING VORTEX UNWIND
          // ============================================================
          ctx.clearRect(0, 0, w, h);

          const exitRaw = (t - 0.58) / 0.42;
          const exitP = Math.pow(exitRaw, 1.45);
          const remaining = Math.max(0, 1 - exitP);
          const exitSpin = spinAngle * 1.25 + exitP * Math.PI * 1.4;
          const holeR = maxR * 1.46 * exitP;
          const bladeAmp = 0.25 * Math.max(0.05, remaining);

          // Cull retreating obsidian shell & clipped vortex currents once aperture clears all 4 viewport corners
          const viewportCornerR = Math.hypot(cx, cy);
          const minHoleR = holeR * (1 - bladeAmp * 1.1);
          const shellVisible = minHoleR < viewportCornerR + 28;

          if (shellVisible) {
            const exitLut = computeSwirlApertureMod(
              swirlSegs,
              bladeAmp,
              exitSpin
            );

            // 1. Clipped retreating obsidian shell WITH live spinning vortex currents inside it
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, w, h);
            emitSwirlApertureFromMod(ctx, cx, cy, holeR, exitLut, true);
            ctx.fillStyle = "#08050E";
            ctx.fill("evenodd");
            ctx.clip("evenodd");

            drawRagingVortexCurrents(maxR * 1.32, Math.max(0.18, remaining));
            ctx.restore();

            // 2. Razor two-tone electric violet sawtooth vortex rim (reuses exitLut!)
            if (holeR > 8 && remaining > 0.03) {
              ctx.beginPath();
              emitSwirlApertureFromMod(ctx, cx, cy, holeR + 12, exitLut, false);
              ctx.strokeStyle = "#4C1D95";
              ctx.lineWidth = 18 * remaining;
              ctx.stroke();

              ctx.beginPath();
              emitSwirlApertureFromMod(ctx, cx, cy, holeR, exitLut, false);
              ctx.strokeStyle = "#A855F7";
              ctx.lineWidth = 8.5 * remaining;
              ctx.stroke();
            }
          }

          ctx.save();

          // 3. Forked Gura Gura seismic ice-white & violet cracks shattering the dark void
          if (remaining > 0.08) {
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            for (let c = 0; c < crackCount; c++) {
              const ca = (c / crackCount) * Math.PI * 2 + 0.28;
              drawQuakeCrack(
                ctx,
                cx + Math.cos(ca) * holeR * 0.26,
                cy + Math.sin(ca) * holeR * 0.26,
                ca,
                maxR * 0.66 * remaining,
                c + 1,
                4.4 * remaining
              );
            }
          }

          // 4. Shrinking angular void shards flung tangentially off the retreating vortex rim
          if (remaining > 0.06 && shellVisible) {
            for (let i = 0; i < voidShards.length; i++) {
              const sh = voidShards[i];
              const dist = holeR * 0.82 + sh.distFactor * 165 * remaining;
              const sa = sh.angle + exitSpin * 0.28;
              const sx = cx + Math.cos(sa) * dist;
              const sy = cy + Math.sin(sa) * dist;
              drawVoidShard(
                ctx,
                sx,
                sy,
                sa + 0.35,
                sh.length * remaining * 1.35,
                sh.width * remaining,
                sh.fill,
                sh.stroke
              );
            }
          }

          ctx.restore();
        }

        // Retain ONLY "ZEHAHAHA!!" during Black Vortex night transition
        const labelEl = labelRef.current;
        if (labelEl) {
          const show = t >= 0.24 && t <= 0.63;
          if (show) {
            const local = (t - 0.24) / 0.39;
            const scale =
              local < 0.3
                ? 0.72 + easeOutBack(local / 0.3) * 0.34
                : local < 0.78
                ? 1.06 - (local - 0.3) * 0.08
                : Math.max(0.06, 1.02 - (local - 0.78) * 4.5);
            const nextVisible = local <= 0.94;
            if (nextVisible !== labelVisible) {
              labelVisible = nextVisible;
              labelEl.style.opacity = nextVisible ? "1" : "0";
            }
            if (nextVisible) {
              labelEl.style.transform = `scale3d(${scale.toFixed(3)},${scale.toFixed(3)},1) rotate(-4deg)`;
            }
          } else if (labelVisible) {
            labelVisible = false;
            labelEl.style.opacity = "0";
          }
        }
      } else {
        // ============================================================
        // SUN GOD NIKA: LIVE PAGE RUBBER GRAB + RANDOMIZED BLUE LIGHTNING
        // + VINCENT CHANSARD GEAR 5 IMPACT FRAMES + EXACT MOON & SHI SHI SHI!!
        // ============================================================
        const exitP = t > 0.7 ? easeOutCubic((t - 0.7) / 0.3) : 0;
        const stayScale = 1 - exitP;

        if (hybridState) {
          renderNikaHybridFrame(ctx, hybridState, w, h, t, elapsed);
        }

        // Exact Retained Centerpiece Full Moon + Swirling Reference Clouds scaling smoothly in & out
        const moonEl = moonCenterRef.current;
        if (moonEl) {
          const nextMoonVisible = stayScale > 0.04;
          if (nextMoonVisible !== moonVisible) {
            moonVisible = nextMoonVisible;
            moonEl.style.opacity = nextMoonVisible ? "1" : "0";
          }
          if (nextMoonVisible) {
            const moonEnter = easeOutBack(Math.min(1, t / 0.34));
            const ms = Math.max(0.01, moonEnter * stayScale);
            moonEl.style.transform = `scale3d(${ms.toFixed(3)},${ms.toFixed(3)},1)`;
          }
        }

        // Exact Retained 1:1 Reference Nika Silhouette springing upward right into dead center of the Moon!
        const nikaEl = nikaSilRef.current;
        if (nikaEl) {
          const jumpStart = 0.14;
          const jumpPeak = 0.46;
          const showNika = t >= jumpStart && t <= 0.9;
          if (showNika) {
            if (!nikaVisible) {
              nikaVisible = true;
              nikaEl.style.opacity = "1";
            }
            const upT = Math.min(1, (t - jumpStart) / (jumpPeak - jumpStart));
            const bounce = easeOutBack(upT);
            const yPct = (1 - bounce) * 37.5;
            const sx = upT < 0.45 ? 0.88 + upT * 0.32 : 1;
            const sy = upT < 0.45 ? 1.14 - upT * 0.28 : 1;
            nikaEl.style.transform = `translate3d(0,${yPct.toFixed(2)}%,0) scale3d(${sx.toFixed(3)},${sy.toFixed(3)},1)`;
          } else if (nikaVisible) {
            nikaVisible = false;
            nikaEl.style.opacity = "0";
          }
        }

        // Exact Retained "SHI SHI SHI!!" Laugh Banner
        const labelEl = labelRef.current;
        if (labelEl) {
          const show = t >= 0.32 && t <= 0.78;
          if (show) {
            const local = (t - 0.32) / 0.46;
            const nextVisible = local <= 0.84;
            if (nextVisible !== labelVisible) {
              labelVisible = nextVisible;
              labelEl.style.opacity = nextVisible ? "1" : "0";
            }
            if (nextVisible) {
              const scale =
                local < 0.35
                  ? 0.7 + easeOutBack(local / 0.35) * 0.34
                  : Math.max(0.1, 1.04 - (local - 0.35) * 0.9);
              labelEl.style.transform = `scale3d(${scale.toFixed(3)},${scale.toFixed(3)},1) rotate(-3deg)`;
            }
          } else if (labelVisible) {
            labelVisible = false;
            labelEl.style.opacity = "0";
          }
        }
      }

      if (t < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        completed = true;
        if (hybridState) resetRubberStageStyles(hybridState);
        if (!domCommitted) onApplyThemeDom(targetTheme);
        if (!stateCommitted) onCommitThemeState(targetTheme);
        onComplete(targetTheme);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      if (hybridState) resetRubberStageStyles(hybridState);
      if (!completed) endThemeTransitionPerfGuard(true);
    };
  }, [targetTheme, transitionKey, onApplyThemeDom, onCommitThemeState, onComplete]);

  if (!targetTheme) return null;

  return (
    <>
      {targetTheme === "gear5" && (
        <>
          <svg
            width="0"
            height="0"
            aria-hidden="true"
            className="pointer-events-none absolute"
          >
            <defs>
              <filter
                id={NIKA_RUBBER_FILTER_ID}
                x="-12%"
                y="-12%"
                width="124%"
                height="124%"
              >
                <feTurbulence
                  ref={turbRef}
                  type="turbulence"
                  baseFrequency="0.008 0.011"
                  numOctaves="1"
                  seed="3"
                  result="noise"
                />
                <feDisplacementMap
                  ref={dispRef}
                  in="SourceGraphic"
                  in2="noise"
                  scale="0"
                  xChannelSelector="R"
                  yChannelSelector="G"
                />
              </filter>
            </defs>
          </svg>
          <div
            ref={backdropRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0"
            style={{
              display: "none",
              backgroundColor: "#FCFBF8",
              backgroundImage: "radial-gradient(#C4B5FD 2.4px, transparent 2.5px)",
              backgroundSize: "26px 26px",
            }}
          />
        </>
      )}
      <div
        key={`theme-tx-${transitionKey}`}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1000] flex items-center justify-center overflow-hidden"
      >
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

        {/* Exact 1:1 Traced Sun God Nika Silhouette + Full Moon + Swirling Reference Clouds + Moon-Anchored "SHI SHI SHI!!" */}
        {targetTheme === "gear5" ? (
          <div className="relative z-10 flex items-center justify-center">
            <div
              ref={moonCenterRef}
              style={{ opacity: 0 }}
              className="relative flex items-center justify-center will-change-transform"
            >
              <svg
                viewBox="0 0 320 320"
                fill="none"
                className="h-[min(300px,70svh)] w-[min(300px,70svh)] sm:h-[min(420px,72svh)] sm:w-[min(420px,72svh)]"
              >
                {/* Flat cel-shaded shadow disc (replaces CSS drop-shadow filter to avoid per-frame SVG rasterization) */}
                <circle
                  cx={NIKA_MOON.cx}
                  cy={NIKA_MOON.cy + 10}
                  r={NIKA_MOON.r + 3}
                  fill="rgba(27,17,54,0.22)"
                />

                {/* Outer golden liberation dashed halo */}
                <circle
                  cx={NIKA_MOON.cx}
                  cy={NIKA_MOON.cy}
                  r={NIKA_MOON.r + 12}
                  stroke="#F59E0B"
                  strokeWidth="4"
                  strokeDasharray="12 9"
                />

                {/* Radiant Full Moon Disc aligned pixel-exact to the traced ring */}
                <circle
                  cx={NIKA_MOON.cx}
                  cy={NIKA_MOON.cy}
                  r={NIKA_MOON.r}
                  fill="#FFFBEB"
                />
                <circle
                  cx={NIKA_MOON.cx - 8}
                  cy={NIKA_MOON.cy - 8}
                  r={NIKA_MOON.r * 0.86}
                  fill="#FFFFFF"
                />

                {/* Opaque white fills for the two swirling reference clouds overlapping the moon */}
                <path
                  d={NIKA_CLOUD_FILL_PATH}
                  fill="#FFFFFF"
                  fillRule="evenodd"
                />

                {/* Exact traced Moon Circle + Swirling Japanese Cloud Ink Linework */}
                <path
                  d={NIKA_FRAME_INK_PATH}
                  fill="#1B1136"
                  fillRule="evenodd"
                />
              </svg>

              {/* Separate GPU-composited layer for the leaping Nika Silhouette so transforming it never repaints the Moon SVG */}
              <div
                ref={nikaSilRef}
                style={{ opacity: 0 }}
                className="pointer-events-none absolute inset-0 will-change-transform"
              >
                <svg
                  viewBox="0 0 320 320"
                  fill="none"
                  className="h-full w-full"
                >
                  <path
                    d={NIKA_SILHOUETTE_PATH}
                    fill="#0D0819"
                    fillRule="evenodd"
                  />
                </svg>
              </div>
            </div>

            {/* "SHI SHI SHI!!" anchored directly beneath the Moon on all screen sizes */}
            <div className="pointer-events-none absolute top-[calc(100%-6px)] left-1/2 z-20 -translate-x-1/2 whitespace-nowrap">
              <div
                ref={labelRef}
                style={{ opacity: 0 }}
                className="flex flex-col items-center text-center will-change-transform"
              >
                <span
                  className="font-sfx text-4xl tracking-wide sm:text-6xl"
                  style={{
                    color: "#FBBF24",
                    textShadow:
                      "4px 4px 0 #DC2626, -2px -2px 0 #1B1136, 2px -2px 0 #1B1136, -2px 2px 0 #1B1136",
                  }}
                >
                  SHI SHI SHI!!
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Callout Banner: ONLY "ZEHAHAHA!!" centered for Blackbeard Dark Mode */
          <div
            ref={labelRef}
            style={{ opacity: 0 }}
            className="absolute z-20 flex flex-col items-center text-center will-change-transform"
          >
            <span
              className="font-sfx text-4xl tracking-wide sm:text-6xl"
              style={{
                color: "#F59E0B",
                textShadow:
                  "4px 4px 0 #4C1D95, -2px -2px 0 #08050E, 2px -2px 0 #08050E, -2px 2px 0 #08050E",
              }}
            >
              ZEHAHAHA!!
            </span>
          </div>
        )}
      </div>
    </>
  );
});
