"use client";

import {
  clamp,
  drawCartoonStarDing,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  lerp,
} from "@/components/intro/toonHelpers";

import {
  NIKA_RUBBER_FILTER_ID,
  THEME_RUBBER_STAGE_ID,
} from "@/lib/perfConstants";
import { isLowEndDevice } from "@/lib/perfProfile";

export { NIKA_RUBBER_FILTER_ID, THEME_RUBBER_STAGE_ID };

interface BoltSegment {
  pts: Array<[number, number]>;
  thickness: number;
  maxWidth: number;
  outerColor: string;
  midColor: string;
  coreColor: string;
  inkColor: string;
  mode: "tapered" | "chansard";
}

interface CachedSteppedBolts {
  stepIdx: number;
  bolts: BoltSegment[];
}

interface RubberRingLut {
  segs: number;
  sqX: Float32Array;
  sqY: Float32Array;
  sideFactor: Float32Array;
  cornerDamp: Float32Array;
  a4: Float32Array;
  a8: Float32Array;
  a12: Float32Array;
}

const RUBBER_RING_LUTS = new Map<number, RubberRingLut>();

function getRubberRingLut(segs: number): RubberRingLut {
  const cached = RUBBER_RING_LUTS.get(segs);
  if (cached) return cached;

  const sqX = new Float32Array(segs);
  const sqY = new Float32Array(segs);
  const sideFactor = new Float32Array(segs);
  const cornerDamp = new Float32Array(segs);
  const a4 = new Float32Array(segs);
  const a8 = new Float32Array(segs);
  const a12 = new Float32Array(segs);

  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const maxAbs = Math.max(Math.abs(cos), Math.abs(sin)) || 1;
    sqX[i] = cos / maxAbs;
    sqY[i] = sin / maxAbs;
    const cos4 = Math.cos(a * 4);
    sideFactor[i] = 0.5 + 0.5 * cos4;
    cornerDamp[i] = 1 - 0.55 * Math.pow(Math.max(0, -cos4), 4);
    a4[i] = a * 4;
    a8[i] = a * 8;
    a12[i] = a * 12;
  }

  const lut: RubberRingLut = {
    segs,
    sqX,
    sqY,
    sideFactor,
    cornerDamp,
    a4,
    a8,
    a12,
  };
  RUBBER_RING_LUTS.set(segs, lut);
  return lut;
}

const CORNER_ANGLES = [
  -Math.PI * 0.75,
  -Math.PI * 0.25,
  Math.PI * 0.25,
  Math.PI * 0.75,
] as const;

const CORNER_LUT = CORNER_ANGLES.map((a) => {
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const maxAbs = Math.max(Math.abs(cos), Math.abs(sin)) || 1;
  const cos4 = Math.cos(a * 4);
  return {
    sqX: cos / maxAbs,
    sqY: sin / maxAbs,
    sideFactor: 0.5 + 0.5 * cos4,
    cornerDamp: 1 - 0.55 * Math.pow(Math.max(0, -cos4), 4),
    a4: a * 4,
    a8: a * 8,
    a12: a * 12,
  };
});

// Unit puff offsets for cel-shaded clouds — hoisted once to eliminate per-call allocations
const CLOUD_PUFFS = [
  { dx: 0, dy: 0, r: 1 },
  { dx: -0.72, dy: 0.14, r: 0.72 },
  { dx: 0.74, dy: 0.16, r: 0.7 },
  { dx: -0.36, dy: -0.42, r: 0.62 },
  { dx: 0.36, dy: -0.36, r: 0.58 },
] as const;

// Reusable module-level scratch buffers for hot per-frame geometry
const MAX_RING_SEGS = 48;
const SCRATCH_LOCAL_X = new Float32Array(MAX_RING_SEGS);
const SCRATCH_LOCAL_Y = new Float32Array(MAX_RING_SEGS);
const SCRATCH_VP_X = new Float32Array(MAX_RING_SEGS);
const SCRATCH_VP_Y = new Float32Array(MAX_RING_SEGS);
const SCRATCH_POLY_PARTS: string[] = new Array(MAX_RING_SEGS);

const MAX_ARM_STEPS = 24;
const SCRATCH_ARM_X = new Float32Array(MAX_ARM_STEPS + 1);
const SCRATCH_ARM_Y = new Float32Array(MAX_ARM_STEPS + 1);

const MAX_BOLT_PTS = 32;
const SCRATCH_BOLT_NX = new Float32Array(MAX_BOLT_PTS);
const SCRATCH_BOLT_NY = new Float32Array(MAX_BOLT_PTS);
const SCRATCH_BOLT_HW = new Float32Array(MAX_BOLT_PTS);

export interface NikaHybridState {
  stageEl: HTMLElement | null;
  backdropEl: HTMLElement | null;
  dispEl: SVGFEDisplacementMapElement | null;
  turbEl: SVGFETurbulenceElement | null;
  initialScrollY: number;
  isCoarse: boolean;
  enableSvgFilter: boolean;
  activePhase: 0 | 1 | 2 | 3 | 4;
  stageSettled: boolean;
  lastFilterStep: number;
  lastPaintedImpactFrame: number;
  needsFullRepaint: boolean;
  steppedBolts: CachedSteppedBolts;
  chansardFrameCache: {
    frameIdx: number;
    spikes: Array<{ a: number; inner: number; spread: number; accent: boolean }>;
    teeth: Array<{ a: number; reach: number; widthRad: number }>;
    shards: Array<{ a: number; dist: number; sz: number }>;
    arcs: Array<{ a0: number; span: number }>;
    bolts: BoltSegment[];
  };
  cloudSpecs: Array<{
    angle: number;
    distFactor: number;
    sizeFactor: number;
    delay: number;
    stretchBias: number;
  }>;
  starSpecs: Array<{
    angle: number;
    distFactor: number;
    size: number;
    spin: number;
    phase: number;
  }>;
  rubberStrands: Array<{
    angle: number;
    width: number;
    color: string;
  }>;
}

export function createNikaHybridState(
  backdropEl: HTMLElement | null,
  dispEl: SVGFEDisplacementMapElement | null = null,
  turbEl: SVGFETurbulenceElement | null = null,
  isCoarse = false
): NikaHybridState {
  const stageEl =
    typeof document !== "undefined"
      ? document.getElementById(THEME_RUBBER_STAGE_ID)
      : null;
  const initialScrollY = typeof window !== "undefined" ? window.scrollY : 0;
  const isNarrowViewport =
    typeof window !== "undefined" && window.innerWidth < 768;
  // Full-document SVG feTurbulence + feDisplacementMap is costly on mobile/touch & weak GPUs;
  // restrict it to capable fine-pointer desktop screens and step it at ~22fps.
  const enableSvgFilter =
    !isCoarse &&
    !isNarrowViewport &&
    !isLowEndDevice() &&
    Boolean(dispEl && turbEl);

  const cloudCount = isCoarse ? 8 : 12;
  const starCount = isCoarse ? 7 : 10;
  const strandCount = isCoarse ? 8 : 12;

  return {
    stageEl,
    backdropEl,
    dispEl,
    turbEl,
    initialScrollY,
    isCoarse,
    enableSvgFilter,
    activePhase: 0,
    stageSettled: false,
    lastFilterStep: -1,
    lastPaintedImpactFrame: -1,
    needsFullRepaint: true,
    steppedBolts: { stepIdx: -1, bolts: [] },
    chansardFrameCache: {
      frameIdx: -1,
      spikes: [],
      teeth: [],
      shards: [],
      arcs: [],
      bolts: [],
    },
    cloudSpecs: Array.from({ length: cloudCount }, (_, i) => ({
      angle: (i / cloudCount) * Math.PI * 2 + (i % 2) * 0.14,
      distFactor: 0.56 + (i % 3) * 0.1,
      sizeFactor: 0.94 + (i % 4) * 0.18,
      delay: (i % 4) * 0.025,
      stretchBias: i % 2 === 0 ? 1.16 : 0.88,
    })),
    starSpecs: Array.from({ length: starCount }, (_, i) => ({
      angle: (i / starCount) * Math.PI * 2 + 0.18,
      distFactor: 0.24 + ((i * 23) % 32) / 100,
      size: 16 + (i % 4) * 6,
      spin: (i % 2 === 0 ? 1 : -1) * (1.8 + (i % 3) * 0.7),
      phase: (i % 5) * 0.03,
    })),
    rubberStrands: Array.from({ length: strandCount }, (_, i) => ({
      angle: (i / strandCount) * Math.PI * 2 + 0.18,
      width: 10 + (i % 3) * 4.5,
      color: i % 3 === 0 ? "#38BDF8" : i % 3 === 1 ? "#6D28D9" : "#FBBF24",
    })),
  };
}

export function markNikaHybridResized(state: NikaHybridState) {
  state.lastPaintedImpactFrame = -1;
  state.needsFullRepaint = true;
}

export function resetRubberStageStyles(state: NikaHybridState) {
  const stage = state.stageEl;
  if (stage) {
    stage.style.position = "";
    stage.style.zIndex = "";
    stage.style.backgroundColor = "";
    stage.style.transform = "";
    stage.style.transformOrigin = "";
    stage.style.clipPath = "";
    stage.style.filter = "";
    stage.style.willChange = "";
    stage.style.pointerEvents = "";
  }
  if (state.dispEl) {
    state.dispEl.setAttribute("scale", "0");
  }
  if (state.backdropEl) {
    state.backdropEl.style.display = "none";
  }
  state.activePhase = 0;
  state.stageSettled = false;
  state.lastFilterStep = -1;
  state.lastPaintedImpactFrame = -1;
}

/**
 * Fills SCRATCH_LOCAL_X / SCRATCH_LOCAL_Y with a pinched-rubber silhouette in local space
 * [-halfW..+halfW] x [-halfH..+halfH], and returns the 4 exact stretched diagonal corners.
 * Uses precomputed angle LUTs to avoid per-frame trig/pow allocations.
 */
function fillWigglyRubberLocalPoints(
  halfW: number,
  halfH: number,
  pullP: number,
  phase: number,
  segs: number,
  outCorners: Array<[number, number]>
): void {
  const lut = getRubberRingLut(segs);
  const phase145 = phase * 1.45;
  const phase195 = phase * 1.95;

  for (let i = 0; i < segs; i++) {
    const edgePinch = 1 - 0.19 * pullP * lut.sideFactor[i];
    const wiggle =
      pullP *
      lut.cornerDamp[i] *
      (Math.sin(lut.a4[i] + phase) * 0.068 +
        Math.cos(lut.a8[i] - phase145) * 0.038 +
        Math.sin(lut.a12[i] + phase195) * 0.018);
    const rMod = Math.max(0.55, edgePinch + wiggle);
    SCRATCH_LOCAL_X[i] = lut.sqX[i] * halfW * rMod;
    SCRATCH_LOCAL_Y[i] = lut.sqY[i] * halfH * rMod;
  }

  for (let c = 0; c < 4; c++) {
    const cl = CORNER_LUT[c];
    const edgePinch = 1 - 0.19 * pullP * cl.sideFactor;
    const wiggle =
      pullP *
      cl.cornerDamp *
      (Math.sin(cl.a4 + phase) * 0.068 +
        Math.cos(cl.a8 - phase145) * 0.038 +
        Math.sin(cl.a12 + phase195) * 0.018);
    const rMod = Math.max(0.55, edgePinch + wiggle);
    outCorners[c][0] = cl.sqX * halfW * rMod;
    outCorners[c][1] = cl.sqY * halfH * rMod;
  }
}

function generateRandomizedBolt(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  displacement: number,
  maxWidth: number,
  mode: "tapered" | "chansard",
  palette: { outer: string; mid: string; core: string; ink: string },
  out: BoltSegment[],
  depth = 0
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 14) return;

  const nx = -dy / len;
  const ny = dx / len;
  const segments = (depth === 0 ? 7 : 4) + Math.floor(Math.random() * 4);
  const pts: Array<[number, number]> = [[x0, y0]];

  for (let i = 1; i < segments; i++) {
    const s = i / segments;
    const env = Math.sin(s * Math.PI);
    const jitter = (Math.random() - 0.5) * 2 * displacement * (0.45 + 0.55 * env);
    pts.push([x0 + dx * s + nx * jitter, y0 + dy * s + ny * jitter]);
  }
  pts.push([x1, y1]);

  out.push({
    pts,
    thickness: maxWidth,
    maxWidth,
    outerColor: palette.outer,
    midColor: palette.mid,
    coreColor: palette.core,
    inkColor: palette.ink,
    mode,
  });

  if (depth < 1 && maxWidth >= 5) {
    const forkCount = 1 + Math.floor(Math.random() * 2);
    const baseAng = Math.atan2(dy, dx);
    for (let f = 0; f < forkCount; f++) {
      const idx = 1 + Math.floor(Math.random() * Math.max(1, pts.length - 2));
      const origin = pts[idx];
      const side = Math.random() > 0.5 ? 1 : -1;
      const forkAng = baseAng + side * (0.42 + Math.random() * 0.72);
      const forkLen = len * (0.26 + Math.random() * 0.34);
      generateRandomizedBolt(
        origin[0],
        origin[1],
        origin[0] + Math.cos(forkAng) * forkLen,
        origin[1] + Math.sin(forkAng) * forkLen,
        displacement * 0.58,
        maxWidth * 0.54,
        mode,
        palette,
        out,
        depth + 1
      );
    }
  }
}

function drawBoltSegment(ctx: CanvasRenderingContext2D, bolt: BoltSegment) {
  const { pts } = bolt;
  const count = pts.length;
  if (count < 2) return;

  if (bolt.mode === "chansard") {
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < count; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    };
    ctx.lineCap = "square";
    ctx.lineJoin = "miter";

    // Outer electric blue rim
    trace();
    ctx.strokeStyle = bolt.outerColor;
    ctx.lineWidth = bolt.thickness * 3.1;
    ctx.stroke();

    // Vivid sky-cyan inner rim
    trace();
    ctx.strokeStyle = bolt.midColor;
    ctx.lineWidth = bolt.thickness * 1.85;
    ctx.stroke();

    // Signature Chansard stark ink core
    trace();
    ctx.strokeStyle = bolt.inkColor;
    ctx.lineWidth = bolt.thickness * 0.95;
    ctx.stroke();

    // Hot white fracture spark
    if (bolt.thickness >= 2.8) {
      trace();
      ctx.strokeStyle = bolt.coreColor;
      ctx.lineWidth = Math.max(1.2, bolt.thickness * 0.32);
      ctx.stroke();
    }
    return;
  }

  // Tapered cel-shaded razor lightning polygon — compute spine normals & half-widths ONCE!
  const last = Math.min(count - 1, MAX_BOLT_PTS - 1);
  for (let i = 0; i <= last; i++) {
    const s = i / last;
    const profile = Math.pow(1 - s, 0.72) * (0.35 + 0.75 * Math.min(1, s * 4));
    SCRATCH_BOLT_HW[i] = bolt.maxWidth * 0.5 * profile;

    const prev = pts[i > 0 ? i - 1 : 0];
    const next = pts[i < last ? i + 1 : last];
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const tLen = Math.hypot(tx, ty) || 1;
    SCRATCH_BOLT_NX[i] = -ty / tLen;
    SCRATCH_BOLT_NY[i] = tx / tLen;
  }

  const traceRibbon = (widthScale: number) => {
    ctx.beginPath();
    for (let i = 0; i <= last; i++) {
      const hw = SCRATCH_BOLT_HW[i] * widthScale;
      const lx = pts[i][0] + SCRATCH_BOLT_NX[i] * hw;
      const ly = pts[i][1] + SCRATCH_BOLT_NY[i] * hw;
      if (i === 0) ctx.moveTo(lx, ly);
      else ctx.lineTo(lx, ly);
    }
    for (let i = last; i >= 0; i--) {
      const hw = SCRATCH_BOLT_HW[i] * widthScale;
      ctx.lineTo(
        pts[i][0] - SCRATCH_BOLT_NX[i] * hw,
        pts[i][1] - SCRATCH_BOLT_NY[i] * hw
      );
    }
    ctx.closePath();
  };

  ctx.lineJoin = "miter";
  ctx.miterLimit = 5;

  traceRibbon(1);
  ctx.strokeStyle = bolt.inkColor;
  ctx.lineWidth = Math.max(4.5, bolt.maxWidth * 0.34);
  ctx.stroke();

  ctx.fillStyle = bolt.outerColor;
  ctx.fill();

  traceRibbon(0.68);
  ctx.fillStyle = bolt.midColor;
  ctx.fill();

  if (bolt.maxWidth >= 4.5) {
    traceRibbon(0.32);
    ctx.fillStyle = bolt.coreColor;
    ctx.fill();
  }
}

function drawWavyRubberArm(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  waveAmp: number,
  waveCycles: number,
  wavePhase: number,
  thickness = 15,
  handScale = 1.28,
  steps = 20
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  if (dist < 10) return;

  const clampedSteps = Math.min(steps, MAX_ARM_STEPS);
  const nx = -dy / dist;
  const ny = dx / dist;
  for (let i = 0; i <= clampedSteps; i++) {
    const s = i / clampedSteps;
    const env = Math.sin(s * Math.PI);
    const wave = Math.sin(s * Math.PI * waveCycles + wavePhase) * waveAmp * env;
    SCRATCH_ARM_X[i] = x0 + dx * s + nx * wave;
    SCRATCH_ARM_Y[i] = y0 + dy * s + ny * wave;
  }

  const trace = (oy: number) => {
    ctx.beginPath();
    ctx.moveTo(SCRATCH_ARM_X[0], SCRATCH_ARM_Y[0] + oy);
    for (let i = 1; i <= clampedSteps; i++) {
      ctx.lineTo(SCRATCH_ARM_X[i], SCRATCH_ARM_Y[i] + oy);
    }
  };

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  trace(0);
  ctx.strokeStyle = "#1B1136";
  ctx.lineWidth = thickness + 8;
  ctx.stroke();

  trace(0);
  ctx.strokeStyle = "#CF875B";
  ctx.lineWidth = thickness;
  ctx.stroke();

  trace(-2);
  ctx.strokeStyle = "#F1B789";
  ctx.lineWidth = thickness * 0.66;
  ctx.stroke();

  const pPrevX = SCRATCH_ARM_X[clampedSteps - 1];
  const pPrevY = SCRATCH_ARM_Y[clampedSteps - 1];
  const pTipX = SCRATCH_ARM_X[clampedSteps];
  const pTipY = SCRATCH_ARM_Y[clampedSteps];
  const ang = Math.atan2(pTipY - pPrevY, pTipX - pPrevX);
  const s = (thickness / 14) * handScale;

  ctx.translate(pTipX, pTipY);
  ctx.rotate(ang);
  ctx.scale(s, s);

  ctx.fillStyle = "#F1B789";
  ctx.strokeStyle = "#1B1136";
  ctx.lineWidth = 3.2;

  ctx.beginPath();
  ctx.roundRect(-2, -18, 15, 9, 4.5);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(-10, -13, 28, 26, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#CF875B";
  ctx.beginPath();
  ctx.roundRect(-6, 4, 21, 7, 3.5);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(4, -7);
  ctx.lineTo(16, -7);
  ctx.moveTo(5, 0);
  ctx.lineTo(17, 0);
  ctx.moveTo(4, 7);
  ctx.lineTo(16, 7);
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.restore();
}

/**
 * Batched 3-pass cel-shaded cloud renderer (3 fill flushes instead of 15, zero allocations).
 */
function drawCelCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  fill: string,
  shade: string,
  stroke: string,
  stretchX = 1,
  stretchY = 1,
  rotation = 0
) {
  if (radius <= 2) return;

  ctx.save();
  ctx.translate(cx, cy);
  if (rotation !== 0) ctx.rotate(rotation);
  if (stretchX !== 1 || stretchY !== 1) ctx.scale(stretchX, stretchY);

  // Pass 1: Ink outline union
  ctx.beginPath();
  for (let i = 0; i < CLOUD_PUFFS.length; i++) {
    const p = CLOUD_PUFFS[i];
    const px = p.dx * radius;
    const py = p.dy * radius;
    const pr = p.r * radius + 4.5;
    ctx.moveTo(px + pr, py);
    ctx.arc(px, py, pr, 0, Math.PI * 2);
  }
  ctx.fillStyle = stroke;
  ctx.fill();

  // Pass 2: Cel shade union
  ctx.beginPath();
  for (let i = 0; i < CLOUD_PUFFS.length; i++) {
    const p = CLOUD_PUFFS[i];
    const px = p.dx * radius;
    const py = p.dy * radius;
    const pr = p.r * radius;
    ctx.moveTo(px + pr, py);
    ctx.arc(px, py, pr, 0, Math.PI * 2);
  }
  ctx.fillStyle = shade;
  ctx.fill();

  // Pass 3: Sunlit highlight union
  const offX = radius * 0.06;
  const offY = radius * 0.1;
  ctx.beginPath();
  for (let i = 0; i < CLOUD_PUFFS.length; i++) {
    const p = CLOUD_PUFFS[i];
    const px = p.dx * radius - offX;
    const py = p.dy * radius - offY;
    const pr = p.r * radius * 0.92;
    ctx.moveTo(px + pr, py);
    ctx.arc(px, py, pr, 0, Math.PI * 2);
  }
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.restore();
}

function drawToonCoil(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  angle: number,
  length: number,
  amp: number,
  coils: number,
  color: string,
  lineWidth: number
) {
  if (length < 8 || lineWidth < 0.8) return;
  const steps = coils * 4;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const nx = -sin;
  const ny = cos;

  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const env = Math.sin(s * Math.PI);
    const off = Math.sin(s * coils * Math.PI * 2) * amp * env;
    const px = x0 + cos * length * s + nx * off;
    const py = y0 + sin * length * s + ny * off;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = "#1B1136";
  ctx.lineWidth = lineWidth + 4.5;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function traceLightningFractureAperture(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseR: number,
  spikeAmp: number,
  rot: number,
  counterClockwise: boolean
) {
  const spikes = 16;
  const totalPts = spikes * 2;
  const dir = counterClockwise ? -1 : 1;

  for (let i = 0; i <= totalPts; i++) {
    const idx = i % totalPts;
    const a = dir * (idx / totalPts) * Math.PI * 2 + rot;
    const isPeak = idx % 2 === 0;
    const jag = Math.sin(idx * 3.7 + 1.1) * 0.24;
    const r = Math.max(
      0,
      baseR *
        (isPeak
          ? 1 + spikeAmp * (0.95 + jag)
          : 1 - spikeAmp * (0.55 - jag * 0.5))
    );
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function traceRubberTaffyAperture(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  wobbleAmp: number,
  phase: number,
  counterClockwise: boolean,
  segs = 72
) {
  const dir = counterClockwise ? -1 : 1;
  for (let i = 0; i <= segs; i++) {
    const a = dir * (i / segs) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const sx = Math.sign(cos) * Math.pow(Math.abs(cos), 0.78);
    const sy = Math.sign(sin) * Math.pow(Math.abs(sin), 0.78);
    const wave =
      1 +
      wobbleAmp *
        (Math.sin(a * 4 + phase) * 0.65 + Math.cos(a * 8 - phase * 1.4) * 0.35);
    const px = cx + sx * rx * wave;
    const py = cy + sy * ry * wave;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawTaperedInkSpike(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  innerR: number,
  outerR: number,
  tipSpreadRad: number,
  color: string
) {
  const ox = cx + Math.cos(angle) * outerR;
  const oy = cy + Math.sin(angle) * outerR;
  const ix = cx + Math.cos(angle) * innerR;
  const iy = cy + Math.sin(angle) * innerR;
  const leftX = cx + Math.cos(angle - tipSpreadRad) * outerR;
  const leftY = cy + Math.sin(angle - tipSpreadRad) * outerR;
  const rightX = cx + Math.cos(angle + tipSpreadRad) * outerR;
  const rightY = cy + Math.sin(angle + tipSpreadRad) * outerR;

  ctx.beginPath();
  ctx.moveTo(ix, iy);
  ctx.lineTo(leftX, leftY);
  ctx.lineTo(ox * 1.01 - cx * 0.01, oy * 1.01 - cy * 0.01);
  ctx.lineTo(rightX, rightY);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/**
 * Renders one discrete frame (0..4) of the Vincent Chansard Gear 5 whole-site impact sequence.
 * Only executes once per discrete frameIdx (duplicate 60/120fps ticks skip canvas redraw!).
 */
function renderGear5ChansardImpactCut(
  ctx: CanvasRenderingContext2D,
  state: NikaHybridState,
  w: number,
  h: number,
  frameIdx: number
) {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const maxR = Math.hypot(w, h) * 0.76;
  const minDim = Math.min(w, h);

  const cache = state.chansardFrameCache;
  if (cache.frameIdx !== frameIdx) {
    cache.frameIdx = frameIdx;
    const spikeScale = state.isCoarse ? 0.72 : 1;
    const spikeCount = Math.round(
      (frameIdx === 3 ? 52 : frameIdx === 0 ? 42 : 36) * spikeScale
    );
    cache.spikes = Array.from({ length: spikeCount }, (_, i) => ({
      a: (i / spikeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.08,
      inner:
        frameIdx === 3
          ? i % 3 === 0
            ? minDim * 0.06
            : minDim * (0.16 + Math.random() * 0.22)
          : frameIdx === 4
          ? minDim * (0.24 + Math.random() * 0.28)
          : minDim * (0.1 + Math.random() * 0.24),
      spread:
        frameIdx === 3
          ? i % 4 === 0
            ? 0.028
            : 0.008
          : 0.006 + Math.random() * 0.022,
      accent: i % 7 === 0,
    }));

    const teethCount = Math.round(
      (frameIdx === 1 ? 34 : 28) * spikeScale
    );
    cache.teeth = Array.from({ length: teethCount }, (_, i) => ({
      a: (i / teethCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.09,
      reach: maxR * (0.28 + Math.random() * 0.4),
      widthRad: 0.018 + Math.random() * 0.055,
    }));

    const shardCount = state.isCoarse ? 16 : 24;
    cache.shards = Array.from({ length: shardCount }, () => ({
      a: Math.random() * Math.PI * 2,
      dist: minDim * (0.18 + Math.random() * 0.48),
      sz: 7 + Math.random() * 19,
    }));

    cache.arcs = Array.from({ length: 10 }, (_, s) => ({
      a0: (s / 10) * Math.PI * 2 + Math.random() * 0.2,
      span: 0.24 + Math.random() * 0.24,
    }));

    const blueChansardPalette = {
      outer: "#1D4ED8",
      mid: "#38BDF8",
      core: "#FFFFFF",
      ink: "#040308",
    };

    cache.bolts = [];
    const boltCount = state.isCoarse
      ? frameIdx === 3
        ? 5
        : 4
      : frameIdx === 3
      ? 7
      : frameIdx === 4
      ? 6
      : 5;
    for (let b = 0; b < boltCount; b++) {
      const a = (b / boltCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      generateRandomizedBolt(
        cx + Math.cos(a) * minDim * 0.08,
        cy + Math.sin(a) * minDim * 0.08,
        cx + Math.cos(a) * maxR * 1.15,
        cy + Math.sin(a) * maxR * 1.15,
        46,
        frameIdx === 3 ? 5.2 : 4.6,
        "chansard",
        blueChansardPalette,
        cache.bolts
      );
    }
  }

  ctx.save();

  if (frameIdx === 0) {
    // CUT 0: Pitch-Black Ink Void + Razor White & Electric Blue Convergence Spikes + Broken Fracture Core
    ctx.fillStyle = "#040308";
    ctx.fillRect(0, 0, w, h);

    for (const sp of cache.spikes) {
      drawTaperedInkSpike(
        ctx,
        cx,
        cy,
        sp.a,
        sp.inner,
        maxR * 1.25,
        sp.spread,
        sp.accent ? "#38BDF8" : "#FFFFFF"
      );
    }

    ctx.strokeStyle = "#FFFFFF";
    cache.arcs.forEach((arc, s) => {
      ctx.beginPath();
      ctx.arc(cx, cy, minDim * (0.23 + (s % 2) * 0.04), arc.a0, arc.a0 + arc.span);
      ctx.lineWidth = s % 2 === 0 ? 11 : 4.5;
      ctx.stroke();
    });
  } else if (frameIdx === 1) {
    // CUT 1: Blinding White Polarity Flip + Brutal Black Calligraphic Slash + Edge Teeth + Blue Bolts
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#040308";
    ctx.beginPath();
    ctx.moveTo(-40, h * 0.78);
    ctx.quadraticCurveTo(w * 0.42, h * 0.56, w + 40, h * 0.14);
    ctx.lineTo(w + 40, h * 0.34);
    ctx.quadraticCurveTo(w * 0.54, h * 0.64, -40, h * 0.96);
    ctx.closePath();
    ctx.fill();

    for (const th of cache.teeth) {
      drawTaperedInkSpike(ctx, cx, cy, th.a, th.reach, maxR * 1.28, th.widthRad, "#040308");
    }

    ctx.strokeStyle = "#040308";
    for (let r = 0; r < 3; r++) {
      const rad = minDim * (0.24 + r * 0.14);
      ctx.lineWidth = 10 - r * 2.5;
      for (let seg = 0; seg < 6; seg++) {
        const arc = cache.arcs[seg];
        ctx.beginPath();
        ctx.arc(
          cx,
          cy,
          rad,
          arc.a0 + r * 0.45 + seg * 0.12,
          arc.a0 + r * 0.45 + seg * 0.12 + arc.span * 1.3
        );
        ctx.stroke();
      }
    }

    for (const bolt of cache.bolts) drawBoltSegment(ctx, bolt);
  } else if (frameIdx === 2) {
    // CUT 2 (EXACT THEME COMMIT BEAT!): Signature Chansard Electric Blue Flash + Heavy Black Plane + Blazing White Fracture
    ctx.fillStyle = "#1D4ED8";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#040308";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h * 0.34);
    ctx.lineTo(w * 0.54, h * 0.49);
    ctx.lineTo(0, h * 0.68);
    ctx.closePath();
    ctx.fill();

    for (const th of cache.teeth) {
      drawTaperedInkSpike(ctx, cx, cy, th.a, th.reach, maxR * 1.28, th.widthRad, "#040308");
    }

    // Blazing jagged white & cyan lightning fracture bisecting the viewport
    ctx.beginPath();
    ctx.moveTo(-20, h * 0.72);
    ctx.lineTo(w * 0.24, h * 0.54);
    ctx.lineTo(w * 0.21, h * 0.49);
    ctx.lineTo(w * 0.52, h * 0.44);
    ctx.lineTo(w * 0.48, h * 0.37);
    ctx.lineTo(w * 0.78, h * 0.26);
    ctx.lineTo(w + 20, h * 0.14);
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 34;
    ctx.lineJoin = "miter";
    ctx.stroke();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 18;
    ctx.stroke();
    ctx.strokeStyle = "#040308";
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    for (const sh of cache.shards) {
      const px = cx + Math.cos(sh.a) * sh.dist;
      const py = cy + Math.sin(sh.a) * sh.dist;
      ctx.moveTo(px, py - sh.sz);
      ctx.lineTo(px + sh.sz * 1.4, py);
      ctx.lineTo(px - sh.sz * 0.4, py + sh.sz * 0.7);
      ctx.closePath();
    }
    ctx.fill();
  } else if (frameIdx === 3) {
    // CUT 3: Pure Black Monochrome Negative Starburst + Crossed Electric Blue Bolts
    ctx.fillStyle = "#040308";
    ctx.fillRect(0, 0, w, h);

    for (const sp of cache.spikes) {
      drawTaperedInkSpike(
        ctx,
        cx,
        cy,
        sp.a,
        sp.inner,
        maxR * 1.28,
        sp.spread,
        sp.accent ? "#38BDF8" : "#FFFFFF"
      );
    }

    for (const bolt of cache.bolts) drawBoltSegment(ctx, bolt);
  } else {
    // CUT 4: Stark White Release Frame + Thin Black Radial Fracture + Electric Blue Pressure Ring
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);

    for (const sp of cache.spikes) {
      drawTaperedInkSpike(ctx, cx, cy, sp.a, sp.inner, maxR * 1.25, 0.009, "#040308");
    }

    ctx.beginPath();
    ctx.arc(cx, cy, minDim * 0.39, 0, Math.PI * 2);
    ctx.strokeStyle = "#040308";
    ctx.lineWidth = 15;
    ctx.stroke();
    ctx.strokeStyle = "#2563EB";
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    for (const bolt of cache.bolts) drawBoltSegment(ctx, bolt);
  }

  ctx.restore();
}

/**
 * Generates fresh stepped (~46ms) randomized blue lightning streaks for Phase 1 (grab),
 * Phase 3 (rebound storm), and Phase 4 (sky-split exit).
 */
function ensureSteppedBlueLightning(
  state: NikaHybridState,
  phase: "grab" | "storm" | "exit",
  stepIdx: number,
  w: number,
  h: number,
  cx: number,
  cy: number,
  minDim: number,
  maxR: number,
  energy: number,
  corners?: Array<[number, number]>
) {
  const key = (phase === "grab" ? 1000 : phase === "storm" ? 2000 : 3000) + stepIdx;
  if (state.steppedBolts.stepIdx === key) return state.steppedBolts.bolts;

  const bolts: BoltSegment[] = [];
  const brightBlue = {
    outer: "#2563EB",
    mid: "#38BDF8",
    core: "#FFFFFF",
    ink: "#1B1136",
  };
  const deepCyan = {
    outer: "#0284C7",
    mid: "#7DD3FC",
    core: "#FFFFFF",
    ink: "#1B1136",
  };

  if (phase === "grab") {
    const grabCount = state.isCoarse ? 2 : 3;
    for (let i = 0; i < grabCount; i++) {
      const fromTop = Math.random() > 0.35;
      const sx = fromTop ? Math.random() * w : Math.random() > 0.5 ? -20 : w + 20;
      const sy = fromTop ? -20 : Math.random() * h;
      const targetAngle = Math.atan2(cy - sy, cx - sx) + (Math.random() - 0.5) * 0.7;
      const reach = maxR * (0.75 + Math.random() * 0.55);
      generateRandomizedBolt(
        sx,
        sy,
        sx + Math.cos(targetAngle) * reach,
        sy + Math.sin(targetAngle) * reach,
        42 + Math.random() * 24,
        (14 + Math.random() * 14) * energy,
        "tapered",
        i % 2 === 0 ? brightBlue : deepCyan,
        bolts
      );
    }

    if (corners && corners.length === 4) {
      const skipChance = state.isCoarse ? 0.5 : 0.72;
      for (let c = 0; c < 4; c++) {
        if (Math.random() > skipChance) continue;
        const [kx, ky] = corners[c];
        const outAng = Math.atan2(ky - cy, kx - cx) + (Math.random() - 0.5) * 0.9;
        const len = minDim * (0.18 + Math.random() * 0.24);
        generateRandomizedBolt(
          kx,
          ky,
          kx + Math.cos(outAng) * len,
          ky + Math.sin(outAng) * len,
          26,
          (9 + Math.random() * 7) * energy,
          "tapered",
          c % 2 === 0 ? brightBlue : deepCyan,
          bolts
        );
      }
    }
  } else if (phase === "storm") {
    const count = state.isCoarse ? 5 : 8;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.42;
      const rIn = minDim * (0.21 + Math.random() * 0.05);
      const rOut = maxR * (0.58 + Math.random() * 0.52);
      generateRandomizedBolt(
        cx + Math.cos(a) * rIn,
        cy + Math.sin(a) * rIn,
        cx + Math.cos(a + (Math.random() - 0.5) * 0.25) * rOut,
        cy + Math.sin(a + (Math.random() - 0.5) * 0.25) * rOut,
        28 + Math.random() * 22,
        (11 + Math.random() * 11) * energy,
        "tapered",
        i % 2 === 0 ? brightBlue : deepCyan,
        bolts
      );
    }
  } else {
    const count = state.isCoarse ? 4 : 6;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const rIn = maxR * (0.28 + Math.random() * 0.25);
      const rOut = rIn + maxR * (0.34 + Math.random() * 0.35);
      generateRandomizedBolt(
        cx + Math.cos(a) * rIn,
        cy + Math.sin(a) * rIn,
        cx + Math.cos(a + (Math.random() - 0.5) * 0.35) * rOut,
        cy + Math.sin(a + (Math.random() - 0.5) * 0.35) * rOut,
        30,
        (10 + Math.random() * 9) * energy,
        "tapered",
        i % 2 === 0 ? brightBlue : deepCyan,
        bolts
      );
    }
  }

  state.steppedBolts = { stepIdx: key, bolts };
  return bolts;
}

// Reusable 4-corner tuple array to avoid allocating per frame in Phase 1
const SCRATCH_LOCAL_CORNERS: Array<[number, number]> = [
  [0, 0],
  [0, 0],
  [0, 0],
  [0, 0],
];
const SCRATCH_LIVE_CORNERS: Array<[number, number]> = [
  [0, 0],
  [0, 0],
  [0, 0],
  [0, 0],
];

/**
 * Renders one frame of the Combined Ultimate Gear 5 Light Mode Transition:
 * - Phase 1 (0.00–0.36): Luffy's 4 wavy rubber arms physically grab the LIVE SCREEN PAGE corners,
 *   warp/squash/shrink the real page inward over halftone Dawn paper + randomized BLUE lightning streaks!
 * - Phase 2 (0.36–0.56): 5-cut stepped Vincent Chansard Gear 5 Impact Frames (theme commits on Cut 2!)
 * - Phase 3 (0.56–0.70): Electric blue lightning storm + wobbly rubber shock-donuts + Hagoromo clouds
 * - Phase 4 (0.70–1.00): Blazing electric-blue jagged sky-split + rubber taffy coils + live page rubber settle!
 *
 * Manages its own canvas clearing so stepped Phase 2 frames skip redundant 60/120fps redraws.
 */
export function renderNikaHybridFrame(
  ctx: CanvasRenderingContext2D,
  state: NikaHybridState,
  w: number,
  h: number,
  t: number,
  elapsedMs: number
) {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const minDim = Math.min(w, h);
  const maxR = Math.hypot(w, h) * 0.72;
  const stepIdx = Math.floor(elapsedMs / 46);

  const exitP = t > 0.7 ? easeOutCubic((t - 0.7) / 0.3) : 0;
  const stayScale = 1 - exitP;

  // Subtle camera shake on grab snap & impact frame exit
  let shakeX = 0;
  let shakeY = 0;
  if (t >= 0.08 && t <= 0.16) {
    const amp = (1 - (t - 0.08) / 0.08) * 9;
    shakeX = Math.sin(t * 240) * amp;
    shakeY = Math.cos(t * 200) * amp;
  } else if (t >= 0.54 && t <= 0.64) {
    const amp = (1 - (t - 0.54) / 0.1) * 14;
    shakeX = Math.sin(t * 280) * amp;
    shakeY = Math.cos(t * 230) * amp;
  }

  // =========================================================================
  // PHASE 1 (0.00 → 0.36): WIGGLY LIVE SCREEN PAGE GRAB + RUBBER YANK + RANDOMIZED BLUE LIGHTNING
  // =========================================================================
  if (t < 0.36) {
    ctx.clearRect(0, 0, w, h);

    const grabP = clamp(t / 0.1);
    const pullP = easeInOutCubic(clamp((t - 0.04) / 0.32));
    const wiggleRamp = easeOutCubic(clamp(t / 0.14));

    // One-time Phase 1 DOM setup (avoids rewriting static styles on every rAF tick)
    if (state.activePhase !== 1) {
      state.activePhase = 1;
      if (state.backdropEl) {
        state.backdropEl.style.display = "block";
      }
      if (state.stageEl) {
        state.stageEl.style.position = "relative";
        state.stageEl.style.zIndex = "1";
        state.stageEl.style.backgroundColor = "var(--color-bg-canvas)";
        state.stageEl.style.willChange = "transform";
        state.stageEl.style.pointerEvents = "none";
        state.stageEl.style.transformOrigin = `${cx}px ${state.initialScrollY + cy}px`;
        if (state.enableSvgFilter) {
          state.stageEl.style.filter = `url(#${NIKA_RUBBER_FILTER_ID})`;
        }
      }
    } else if (state.needsFullRepaint && state.stageEl) {
      state.stageEl.style.transformOrigin = `${cx}px ${state.initialScrollY + cy}px`;
    }
    state.needsFullRepaint = false;

    // Physically warp, squash/stretch, skew-jiggle & pinch the REAL LIVE SCREEN PAGE like elastic rubber!
    const baseScale = lerp(1.0, 0.38, pullP);
    const rubberSquash = Math.sin(t * 44) * 0.085 * wiggleRamp;
    const sx = Math.max(0.24, baseScale * (1 + rubberSquash));
    const sy = Math.max(0.24, baseScale * (1 - rubberSquash));
    const rotDeg = Math.sin(t * 28) * 5.2 * wiggleRamp;
    const skXDeg = Math.sin(t * 38 + 0.8) * 6.5 * wiggleRamp;
    const skYDeg = Math.cos(t * 34 + 1.4) * 4.5 * wiggleRamp;
    const rotRad = (rotDeg * Math.PI) / 180;
    const tanSkX = Math.tan((skXDeg * Math.PI) / 180);
    const tanSkY = Math.tan((skYDeg * Math.PI) / 180);

    // Precomputed-LUT pinched-rubber ring (24 pts on coarse/mobile, 40 pts on desktop)
    const ringSegs = state.isCoarse ? 24 : 40;
    fillWigglyRubberLocalPoints(
      cx,
      cy,
      0.32 + pullP * 0.68,
      t * 26,
      ringSegs,
      SCRATCH_LOCAL_CORNERS
    );

    if (state.stageEl) {
      const originY = state.initialScrollY + cy;
      SCRATCH_POLY_PARTS.length = ringSegs;
      for (let i = 0; i < ringSegs; i++) {
        SCRATCH_POLY_PARTS[i] = `${(cx + SCRATCH_LOCAL_X[i]).toFixed(1)}px ${(originY + SCRATCH_LOCAL_Y[i]).toFixed(1)}px`;
      }

      state.stageEl.style.clipPath = `polygon(${SCRATCH_POLY_PARTS.join(",")})`;
      state.stageEl.style.transform = `rotate(${rotDeg.toFixed(2)}deg) skew(${skXDeg.toFixed(2)}deg,${skYDeg.toFixed(2)}deg) scale3d(${sx.toFixed(4)},${sy.toFixed(4)},1)`;

      // Desktop-only SVG rubber displacement warp stepped at ~22fps (skipped on coarse/mobile GPUs)
      if (state.enableSvgFilter && state.lastFilterStep !== stepIdx) {
        state.lastFilterStep = stepIdx;
        const warpScale = Math.round((10 + pullP * 28) * wiggleRamp);
        const freqX = (0.0075 + Math.sin(t * 24) * 0.0022).toFixed(4);
        const freqY = (0.0105 + Math.cos(t * 20) * 0.0025).toFixed(4);
        state.turbEl!.setAttribute("baseFrequency", `${freqX} ${freqY}`);
        state.dispEl!.setAttribute("scale", String(warpScale));
      }
    }

    // Transform local points through the exact same CSS matrix: scale -> skew -> rotate -> viewport!
    const cosR = Math.cos(rotRad);
    const sinR = Math.sin(rotRad);
    for (let i = 0; i < ringSegs; i++) {
      const x1 = SCRATCH_LOCAL_X[i] * sx;
      const y1 = SCRATCH_LOCAL_Y[i] * sy;
      const x2 = x1 + y1 * tanSkX;
      const y2 = y1 + x1 * tanSkY;
      SCRATCH_VP_X[i] = cx + x2 * cosR - y2 * sinR;
      SCRATCH_VP_Y[i] = cy + x2 * sinR + y2 * cosR;
    }
    for (let c = 0; c < 4; c++) {
      const x1 = SCRATCH_LOCAL_CORNERS[c][0] * sx;
      const y1 = SCRATCH_LOCAL_CORNERS[c][1] * sy;
      const x2 = x1 + y1 * tanSkX;
      const y2 = y1 + x1 * tanSkY;
      SCRATCH_LIVE_CORNERS[c][0] = cx + x2 * cosR - y2 * sinR;
      SCRATCH_LIVE_CORNERS[c][1] = cy + x2 * sinR + y2 * cosR;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Draw crisp wiggly cel-shaded rubber pinch outline hugging EVERY wave of the live screen page!
    if (wiggleRamp > 0.04) {
      ctx.beginPath();
      ctx.moveTo(SCRATCH_VP_X[0], SCRATCH_VP_Y[0]);
      for (let i = 1; i < ringSegs; i++) {
        ctx.lineTo(SCRATCH_VP_X[i], SCRATCH_VP_Y[i]);
      }
      ctx.closePath();
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#1B1136";
      ctx.lineWidth = 15;
      ctx.stroke();
      ctx.strokeStyle = "#38BDF8";
      ctx.lineWidth = 7.5;
      ctx.stroke();
      ctx.strokeStyle = "#E0F2FE";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Randomized stepped BLUE lightning streaks crackling across the grabbed screen!
    const bolts = ensureSteppedBlueLightning(
      state,
      "grab",
      stepIdx,
      w,
      h,
      cx,
      cy,
      minDim,
      maxR,
      0.7 + pullP * 0.45,
      SCRATCH_LIVE_CORNERS
    );
    for (const b of bolts) drawBoltSegment(ctx, b);

    // 4 WAVY CEL-SHADED LUFFY RUBBER ARMS LOCKED PIXEL-EXACT TO THE 4 LIVE SCREEN CORNERS!
    const reachEase = clamp(easeOutBack(grabP), 0.15, 1.04);
    const armSteps = state.isCoarse ? 14 : 20;
    const armThickness = Math.max(13, minDim * 0.022);
    const insetFactor = lerp(0.94, 0.96, pullP);
    for (let i = 0; i < 4; i++) {
      const cornerX = SCRATCH_LIVE_CORNERS[i][0];
      const cornerY = SCRATCH_LIVE_CORNERS[i][1];
      const targetX = cx + (cornerX - cx) * insetFactor * reachEase;
      const targetY = cy + (cornerY - cy) * insetFactor * reachEase;
      const waveAmp = 28 + Math.sin(t * 26 + i) * 16;

      drawWavyRubberArm(
        ctx,
        cx,
        cy,
        targetX,
        targetY,
        waveAmp * (i % 2 === 0 ? 1 : -1),
        2.6,
        t * 24 + i * 1.7,
        armThickness,
        1.32,
        armSteps
      );

      // Electric-blue + gold cartoon rubber wobble marks (( )) pulsing at each gripped screen corner!
      if (t > 0.06) {
        const ang = Math.atan2(targetY - cy, targetX - cx);
        ctx.save();
        ctx.translate(targetX, targetY);
        ctx.rotate(ang);
        ctx.strokeStyle = "#38BDF8";
        ctx.lineWidth = 4.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(18, 0, 24, -0.75, 0.75);
        ctx.stroke();
        ctx.strokeStyle = "#FBBF24";
        ctx.beginPath();
        ctx.arc(28, 0, 34, -0.55, 0.55);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
    return;
  }

  // =========================================================================
  // PHASE 2 (0.36 → 0.56): 5-FRAME VINCENT CHANSARD GEAR 5 IMPACT FRAMES!
  // =========================================================================
  if (t < 0.56) {
    // One-time Phase 2 DOM cleanup so Light Mode commits cleanly at scale(1) behind impact cuts
    if (state.activePhase !== 2) {
      state.activePhase = 2;
      state.lastPaintedImpactFrame = -1;
      if (state.backdropEl) {
        state.backdropEl.style.display = "none";
      }
      if (state.stageEl) {
        state.stageEl.style.backgroundColor = "";
        state.stageEl.style.clipPath = "";
        state.stageEl.style.filter = "";
        state.stageEl.style.transform = "";
        state.stageEl.style.transformOrigin = "";
        state.stageEl.style.willChange = "";
      }
      if (state.dispEl) {
        state.dispEl.setAttribute("scale", "0");
      }
    }

    const impactProgress = clamp((t - 0.36) / 0.2);
    const frameIdx = Math.min(4, Math.floor(impactProgress * 5));

    // Stepped Sakuga hold: skip redundant canvas clear/repaint on duplicate 60/120fps ticks!
    if (state.lastPaintedImpactFrame === frameIdx && !state.needsFullRepaint) {
      return;
    }
    state.lastPaintedImpactFrame = frameIdx;
    state.needsFullRepaint = false;

    renderGear5ChansardImpactCut(ctx, state, w, h, frameIdx);
    return;
  }

  // =========================================================================
  // PHASE 3 (0.56 → 0.70): ELECTRIC BLUE LIGHTNING STORM + RUBBER SHOCK-DONUTS
  // =========================================================================
  if (t < 0.7) {
    if (state.activePhase !== 3) {
      state.activePhase = 3;
      if (state.backdropEl) {
        state.backdropEl.style.display = "none";
      }
    }
    state.needsFullRepaint = false;

    const stormP = clamp((t - 0.56) / 0.14);
    const snapBounce =
      Math.sin(stormP * Math.PI * 2.2) * Math.exp(-stormP * 4.5);

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Opaque Cloud Paper White fill covers 100% of canvas (no prior clearRect needed)
    ctx.fillStyle = "#FCFBF8";
    ctx.fillRect(-40, -40, w + 80, h + 80);

    // Crisp Dawn sunburst wedges (batched by color: 3 fills instead of 20)
    const wedgeCount = state.isCoarse ? 12 : 20;
    const spreadHalf = ((Math.PI * 2) / wedgeCount) * 0.19;
    const wedgeR = maxR * 1.5;
    const wedgeColors = ["#E0F2FE", "#F3EEFF", "#FEF3C7"] as const;
    for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      for (let i = c; i < wedgeCount; i += 3) {
        const a = (i / wedgeCount) * Math.PI * 2 + stormP * 0.4;
        ctx.moveTo(cx, cy);
        ctx.lineTo(
          cx + Math.cos(a - spreadHalf) * wedgeR,
          cy + Math.sin(a - spreadHalf) * wedgeR
        );
        ctx.lineTo(
          cx + Math.cos(a + spreadHalf) * wedgeR,
          cy + Math.sin(a + spreadHalf) * wedgeR
        );
        ctx.closePath();
      }
      ctx.fillStyle = wedgeColors[c];
      ctx.fill();
    }

    // 3 Staggered Wobbly Rubber Shock-Donuts (Electric Blue, Awakening Violet, Sun Gold)
    const ringColors = ["#2563EB", "#38BDF8", "#6D28D9"];
    const taffySegs = state.isCoarse ? 44 : 72;
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const local = clamp((t - 0.56 - rIdx * 0.03) / 0.18);
      if (local <= 0 || local >= 1) continue;
      const ringR = minDim * 0.2 + easeOutCubic(local) * maxR * 0.95;
      const ringThick = Math.max(2, (20 - rIdx * 4) * (1 - local));
      const stretchX = 1 + Math.sin(local * Math.PI * 3 + rIdx) * 0.14 * (1 - local);
      const stretchY = 1 / stretchX;

      ctx.beginPath();
      traceRubberTaffyAperture(
        ctx,
        cx,
        cy,
        ringR * stretchX,
        ringR * stretchY,
        0.08 * (1 - local),
        t * 18 + rIdx * 2,
        false,
        taffySegs
      );
      ctx.strokeStyle = "#1B1136";
      ctx.lineWidth = ringThick + 7;
      ctx.stroke();
      ctx.strokeStyle = ringColors[rIdx];
      ctx.lineWidth = ringThick;
      ctx.stroke();
    }

    // Randomized BLUE lightning storm bursting around the Nika Moon!
    const bolts = ensureSteppedBlueLightning(
      state,
      "storm",
      stepIdx,
      w,
      h,
      cx,
      cy,
      minDim,
      maxR,
      1.05
    );
    for (const b of bolts) drawBoltSegment(ctx, b);

    // Billowing squash-and-stretch cel-shaded Hagoromo thunderclouds framing the perimeter
    const cloudBaseR = Math.max(74, minDim * 0.14);
    for (const c of state.cloudSpecs) {
      const cIn = easeOutBack(clamp((t - 0.52 - c.delay) / 0.18));
      const sx = c.stretchBias * (1 + snapBounce * 0.22);
      const sy = (1 / c.stretchBias) * (1 - snapBounce * 0.22);
      const dist = maxR * (1.06 - cIn * (1.06 - c.distFactor));
      const px = cx + Math.cos(c.angle + t * 0.35) * dist;
      const py = cy + Math.sin(c.angle + t * 0.35) * dist;
      const pr = cloudBaseR * c.sizeFactor * Math.max(0, cIn);
      drawCelCloud(ctx, px, py, pr, "#FFFFFF", "#D8CCF8", "#1B1136", sx, sy, c.angle * 0.25);
    }

    // Popping golden cartoon 4-point star-dings
    for (let i = 0; i < state.starSpecs.length; i++) {
      const st = state.starSpecs[i];
      const local = clamp((t - 0.56 - st.phase) / 0.36);
      if (local <= 0 || local >= 1) continue;
      const pop =
        local < 0.28
          ? easeOutBack(local / 0.28)
          : Math.max(0, 1 - (local - 0.28) / 0.72);
      const r = minDim * (0.28 + local * 0.38);
      const a = st.angle + local * 0.5;
      drawCartoonStarDing(
        ctx,
        cx + Math.cos(a) * r,
        cy + Math.sin(a) * r,
        st.size * pop,
        t * st.spin * 2
      );
    }

    ctx.restore();
    return;
  }

  // =========================================================================
  // PHASE 4 (0.70 → 1.00): BLAZING ELECTRIC-BLUE SKY-SPLIT + RUBBER COILS + PAGE SETTLE!
  // =========================================================================
  ctx.clearRect(0, 0, w, h);

  const splitRaw = clamp((t - 0.7) / 0.3);
  const splitP = Math.pow(splitRaw, 1.32);
  const remaining = Math.max(0, 1 - splitP);
  const holeR = maxR * 1.52 * splitP;
  const rot = splitP * 0.85;

  // One-time Phase 4 DOM setup
  if (state.activePhase !== 4) {
    state.activePhase = 4;
    state.stageSettled = false;
    if (state.stageEl) {
      state.stageEl.style.transformOrigin = `${cx}px ${state.initialScrollY + cy}px`;
      state.stageEl.style.willChange = "transform";
    }
  } else if (state.needsFullRepaint && state.stageEl && !state.stageSettled) {
    state.stageEl.style.transformOrigin = `${cx}px ${state.initialScrollY + cy}px`;
  }
  state.needsFullRepaint = false;

  // Joyous subtle toon-force rubber settle bounce on the freshly revealed Gear 5 Light Mode page!
  if (state.stageEl) {
    if (splitRaw < 0.94) {
      const settleAmp =
        Math.sin(splitRaw * Math.PI * 2.5) * Math.exp(-splitRaw * 4.5) * 0.032;
      const lsx = 1 + settleAmp;
      const lsy = 1 - settleAmp;
      state.stageEl.style.transform = `scale3d(${lsx.toFixed(4)},${lsy.toFixed(4)},1)`;
    } else if (!state.stageSettled) {
      state.stageSettled = true;
      state.stageEl.style.transform = "";
      state.stageEl.style.transformOrigin = "";
      state.stageEl.style.willChange = "";
    }
  }

  ctx.save();

  // Cull the clipped retreating shell & sky-split rim once the aperture clears all 4 viewport corners
  const spikeAmp = 0.25 * Math.max(0.12, remaining);
  const minApertureR = holeR * (1 - spikeAmp * 0.67);
  const viewportCornerR = Math.hypot(cx, cy);
  const shellVisible = minApertureR < viewportCornerR + 40;

  if (shellVisible) {
    // Retreating Cloud Paper White shell clipped by the jagged electric sky-split aperture!
    ctx.save();
    ctx.beginPath();
    ctx.rect(-40, -40, w + 80, h + 80);
    traceLightningFractureAperture(ctx, cx, cy, holeR, spikeAmp, rot, true);
    ctx.fillStyle = "#FCFBF8";
    ctx.fill("evenodd");
    ctx.clip("evenodd");

    // Batched 2-color sunburst wedges inside retreating shell (2 fills instead of 16)
    const exitWedges = state.isCoarse ? 10 : 16;
    const wedgeR = maxR * 1.5;
    for (let parity = 0; parity < 2; parity++) {
      ctx.beginPath();
      for (let i = parity; i < exitWedges; i += 2) {
        const a = (i / exitWedges) * Math.PI * 2 + rot * 0.5;
        ctx.moveTo(cx, cy);
        ctx.lineTo(
          cx + Math.cos(a - 0.08) * wedgeR,
          cy + Math.sin(a - 0.08) * wedgeR
        );
        ctx.lineTo(
          cx + Math.cos(a + 0.08) * wedgeR,
          cy + Math.sin(a + 0.08) * wedgeR
        );
        ctx.closePath();
      }
      ctx.fillStyle = parity === 0 ? "#E0F2FE" : "#F3EEFF";
      ctx.fill();
    }
    ctx.restore();

    // Blazing electric-blue + cyan + white cel-shaded lightning rim around the sky-split!
    if (holeR > 10 && remaining > 0.03) {
      ctx.beginPath();
      traceLightningFractureAperture(ctx, cx, cy, holeR, spikeAmp, rot, false);
      ctx.strokeStyle = "#1B1136";
      ctx.lineWidth = 28 * remaining;
      ctx.lineJoin = "miter";
      ctx.stroke();

      ctx.strokeStyle = "#2563EB";
      ctx.lineWidth = 18 * remaining;
      ctx.stroke();

      ctx.strokeStyle = "#38BDF8";
      ctx.lineWidth = 10 * remaining;
      ctx.stroke();

      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 4 * remaining;
      ctx.stroke();
    }
  }

  // Crackling randomized blue lightning forks leaping off the opening sky-split!
  if (remaining > 0.12) {
    const exitBolts = ensureSteppedBlueLightning(
      state,
      "exit",
      stepIdx,
      w,
      h,
      cx,
      cy,
      minDim,
      maxR,
      remaining * 0.95
    );
    for (const b of exitBolts) drawBoltSegment(ctx, b);
  }

  // Elastic rubber taffy coils snapping off the opening perimeter!
  if (remaining > 0.08 && shellVisible) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const rs of state.rubberStrands) {
      const px = cx + Math.cos(rs.angle) * holeR * 0.92;
      const py = cy + Math.sin(rs.angle) * holeR * 0.92;
      drawToonCoil(
        ctx,
        px,
        py,
        rs.angle,
        135 * remaining,
        18 * remaining,
        3,
        rs.color,
        rs.width * 0.72 * remaining
      );
    }
  }

  // Shrinking Hagoromo thunderclouds flying cleanly off-screen!
  const cloudBaseR = Math.max(74, minDim * 0.14);
  for (const c of state.cloudSpecs) {
    const dist = maxR * (c.distFactor + exitP * 0.96);
    const pr = cloudBaseR * c.sizeFactor * Math.max(0, stayScale);
    if (pr <= 2) continue;
    const px = cx + Math.cos(c.angle + t * 0.35) * dist;
    const py = cy + Math.sin(c.angle + t * 0.35) * dist;
    // Skip clouds already well beyond the viewport perimeter
    if (
      px + pr * 2 < 0 ||
      px - pr * 2 > w ||
      py + pr * 2 < 0 ||
      py - pr * 2 > h
    ) {
      continue;
    }
    drawCelCloud(ctx, px, py, pr, "#FFFFFF", "#D8CCF8", "#1B1136");
  }

  ctx.restore();
}
