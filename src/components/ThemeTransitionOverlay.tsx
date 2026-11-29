"use client";

import React, { useEffect, useRef } from "react";
import type { ThemeMode } from "@/lib/theme";
import {
  NIKA_CLOUD_FILL_PATH,
  NIKA_FRAME_INK_PATH,
  NIKA_MOON,
  NIKA_SILHOUETTE_PATH,
} from "./NikaMoonSilhouetteData";

interface ThemeTransitionOverlayProps {
  targetTheme: ThemeMode | null;
  transitionKey: number;
  onCommitTheme: (mode: ThemeMode) => void;
  onComplete: () => void;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function drawCelCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  fill: string,
  shade: string,
  stroke: string
) {
  if (radius <= 2) return;
  const puffs = [
    { dx: 0, dy: 0, r: radius },
    { dx: -radius * 0.72, dy: radius * 0.14, r: radius * 0.72 },
    { dx: radius * 0.74, dy: radius * 0.16, r: radius * 0.7 },
    { dx: -radius * 0.36, dy: -radius * 0.42, r: radius * 0.62 },
    { dx: radius * 0.36, dy: -radius * 0.36, r: radius * 0.58 },
  ];

  ctx.save();
  ctx.fillStyle = stroke;
  for (const p of puffs) {
    ctx.beginPath();
    ctx.arc(cx + p.dx, cy + p.dy, p.r + 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = shade;
  for (const p of puffs) {
    ctx.beginPath();
    ctx.arc(cx + p.dx, cy + p.dy, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = fill;
  for (const p of puffs) {
    ctx.beginPath();
    ctx.arc(cx + p.dx - radius * 0.06, cy + p.dy - radius * 0.1, p.r * 0.92, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Draws a single cel-shaded logarithmic Dark Vortex spiral jaw/arm for Blackbeard's
 * Yami Yami no Mi (Kurouzu). Uses a closed tapered polygon with flickering dark-flame
 * serrations along its leading edge so the darkness visibly spirals and devours the page.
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
  rimWidth: number
) {
  if (outerR <= innerR + 4 || maxHalfWidth <= 0.004) return;

  const steps = 24;
  const leadPts: Array<[number, number]> = [];
  const trailPts: Array<[number, number]> = [];
  const midPts: Array<[number, number]> = [];

  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const r = innerR + Math.pow(s, 1.06) * (outerR - innerR);
    const spineA = baseAngle + twist * Math.pow(s, 0.84);

    // Wide engulfing belly through the mid-span, tapering sharply to a wicked tip at s=1
    const tipTaper = 1 - Math.pow(s, 4.8) * 0.94;
    const baseTaper = 0.24 + Math.pow(s, 0.58) * 0.88;
    const hw = maxHalfWidth * baseTaper * tipTaper;

    // Sharp licking Yami dark-flame serrations along the leading spiral edge (no round puffs!)
    const flameFlicker =
      (Math.sin(s * 19 - phase * 12 + armIdx * 1.9) * 0.042 +
        Math.sin(s * 33 - phase * 18 + armIdx * 3.7) * 0.018) *
      (1 - s * 0.35) *
      Math.min(1, maxHalfWidth * 3.4);

    const leadA = spineA + hw + flameFlicker;
    const trailA = spineA - hw * 0.88;
    const midA = spineA + hw * 0.44 + flameFlicker * 0.5;

    leadPts.push([cx + Math.cos(leadA) * r, cy + Math.sin(leadA) * r]);
    trailPts.push([cx + Math.cos(trailA) * r, cy + Math.sin(trailA) * r]);
    midPts.push([cx + Math.cos(midA) * r, cy + Math.sin(midA) * r]);
  }

  ctx.save();

  // 1. Main pitch-obsidian dark vortex jaw polygon
  ctx.beginPath();
  ctx.moveTo(leadPts[0][0], leadPts[0][1]);
  for (let i = 1; i <= steps; i++) {
    ctx.lineTo(leadPts[i][0], leadPts[i][1]);
  }
  for (let i = steps; i >= 0; i--) {
    ctx.lineTo(trailPts[i][0], trailPts[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = bodyFill;
  ctx.fill();

  // 2. Optional flat two-tone cel-shaded deep violet inner ribbon along leading edge
  if (shadeFill) {
    ctx.beginPath();
    ctx.moveTo(leadPts[0][0], leadPts[0][1]);
    for (let i = 1; i <= steps; i++) {
      ctx.lineTo(leadPts[i][0], leadPts[i][1]);
    }
    for (let i = steps; i >= 0; i--) {
      ctx.lineTo(midPts[i][0], midPts[i][1]);
    }
    ctx.closePath();
    ctx.fillStyle = shadeFill;
    ctx.fill();
  }

  // 3. Crisp electric Yami-violet rim highlight tracing the leading devouring edge
  if (rimStroke && rimWidth > 0.4) {
    ctx.beginPath();
    ctx.moveTo(leadPts[0][0], leadPts[0][1]);
    for (let i = 1; i <= steps; i++) {
      ctx.lineTo(leadPts[i][0], leadPts[i][1]);
    }
    ctx.strokeStyle = rimStroke;
    ctx.lineWidth = rimWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws a long, sweeping, razor-tapered spiral vortex streamline ribbon
 * hugging a logarithmic spiral trajectory around the singularity (zero clouds, zero leaf shapes!).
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
  rimColor: string
) {
  if (maxWidth <= 0.6 || Math.abs(arcSweep) <= 0.05) return;

  const segs = 14;
  const outerPts: Array<[number, number]> = [];
  const innerPts: Array<[number, number]> = [];

  for (let i = 0; i <= segs; i++) {
    const s = i / segs;
    const r = startR + (endR - startR) * s;
    const a = startAngle + arcSweep * s;
    // Razor-sharp taper at both ends, fullest at s ≈ 0.35
    const w = maxWidth * Math.sin(Math.PI * Math.pow(s, 0.78));
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    outerPts.push([cx + cos * (r + w * 0.5), cy + sin * (r + w * 0.5)]);
    innerPts.push([cx + cos * Math.max(4, r - w * 0.5), cy + sin * Math.max(4, r - w * 0.5)]);
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(outerPts[0][0], outerPts[0][1]);
  for (let i = 1; i <= segs; i++) {
    ctx.lineTo(outerPts[i][0], outerPts[i][1]);
  }
  for (let i = segs; i >= 0; i--) {
    ctx.lineTo(innerPts[i][0], innerPts[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(outerPts[0][0], outerPts[0][1]);
  for (let i = 1; i <= segs; i++) {
    ctx.lineTo(outerPts[i][0], outerPts[i][1]);
  }
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = Math.max(1.1, maxWidth * 0.24);
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws an elongated spaghettified void shard / gravitational debris needle
 * being ripped into Blackbeard's Kurouzu singularity.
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
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(length * 0.65, 0);
  ctx.lineTo(0, -width);
  ctx.lineTo(-length * 0.55, 0);
  ctx.lineTo(0, width);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(0.9, width * 0.28);
  ctx.stroke();
  ctx.restore();
}

/**
 * Traces an asymmetric razor-edged swirling whirlpool aperture (6 swept sawtooth
 * cyclone blades — reads unmistakably as a dark vortex, never a round flower!).
 */
function traceSwirlVortexAperture(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseR: number,
  bladeAmp: number,
  spin: number,
  counterClockwise: boolean
) {
  const segs = 96;
  const dir = counterClockwise ? -1 : 1;
  for (let i = 0; i <= segs; i++) {
    const a = dir * (i / segs) * Math.PI * 2;
    const phase = a * 6 - spin;
    // Sawtooth-skewed harmonic wave creates swept shark-fin vortex blades
    const sawWave =
      Math.sin(phase) +
      0.46 * Math.sin(phase * 2 - 0.55) +
      0.22 * Math.sin(phase * 3 - 1.1);
    const mod = 1 + bladeAmp * 0.65 * sawWave;
    const r = Math.max(0, baseR * mod);
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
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
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  let cx = x0;
  let cy = y0;
  let branchX = x0;
  let branchY = y0;
  let branchAngle = angle;
  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    const seg = length / steps;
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
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();

  ctx.strokeStyle = "#E0F2FE";
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

/**
 * Full-Viewport Anime Theme Transition Overlay:
 * - Going to Dark Mode (`blackbeard`): Blackbeard's Yami Yami Black Vortex devours everything
 *   with ONLY "ZEHAHAHA!!" stamping cleanly at peak before Gura Gura cracks clear it.
 * - Going to Light Mode (`gear5`): Exact traced Sun God Nika silhouette & Full Moon centerpiece
 *   bursting through billowing cel-shaded white Toon-Force clouds!
 */
export function ThemeTransitionOverlay({
  targetTheme,
  transitionKey,
  onCommitTheme,
  onComplete,
}: ThemeTransitionOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const moonCenterRef = useRef<HTMLDivElement | null>(null);
  const nikaSilRef = useRef<SVGGElement | null>(null);
  const labelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!targetTheme) return;

    const canvas = canvasRef.current;
    if (!canvas) {
      onCommitTheme(targetTheme);
      onComplete();
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      onCommitTheme(targetTheme);
      onComplete();
      return;
    }

    const duration = targetTheme === "blackbeard" ? 1060 : 1100;
    const commitPoint = 0.47;
    let committed = false;
    let rafId = 0;
    const start = performance.now();

    // Deterministic Blackbeard Kurouzu (Dark Vortex) ribbons, suction streaks & void shards — ZERO clouds
    const vortexRibbons = Array.from({ length: 18 }, (_, i) => ({
      angle: (i / 18) * Math.PI * 2 + (i % 3) * 0.21,
      startDist: 0.22 + ((i * 37) % 100) / 115,
      radialDrop: 0.14 + ((i * 19) % 24) / 100,
      arcSweep: 0.58 + (i % 4) * 0.16,
      width: 5.5 + (i % 4) * 2.6,
      spin: 1.15 + (i % 5) * 0.22,
      fill: i % 3 === 0 ? "#2E1065" : "#120C1F",
      rim: i % 6 === 0 ? "#F59E0B" : i % 2 === 0 ? "#A855F7" : "#7C3AED",
    }));

    const suctionStreaks = Array.from({ length: 28 }, (_, i) => ({
      angle: (i / 28) * Math.PI * 2 + (i % 4) * 0.09,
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
    }));

    const voidShards = Array.from({ length: 20 }, (_, i) => ({
      angle: (i / 20) * Math.PI * 2 + 0.14,
      distFactor: 0.26 + ((i * 41) % 100) / 120,
      length: 22 + ((i * 13) % 30),
      width: 2.8 + (i % 4) * 1.1,
      spin: 1.5 + (i % 4) * 0.36,
      fill: i % 6 === 0 ? "#F59E0B" : i % 2 === 0 ? "#08050E" : "#3B1278",
      stroke: i % 6 === 0 ? "#FEF3C7" : "#A855F7",
    }));

    const cloudRing = Array.from({ length: 14 }, (_, i) => ({
      angle: (i / 14) * Math.PI * 2,
      sizeFactor: 0.85 + (i % 3) * 0.22,
      phase: (i % 4) * 0.04,
    }));

    const isCoarse = window.matchMedia("(pointer: coarse)").matches;
    const maxDpr = isCoarse ? 1.5 : 2;

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };

    let { w, h } = resize();
    const onResize = () => {
      ({ w, h } = resize());
    };
    window.addEventListener("resize", onResize, { passive: true });

    const frame = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);

      if (!committed && t >= commitPoint) {
        committed = true;
        onCommitTheme(targetTheme);
      }

      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.hypot(w, h) * 0.72;

      if (targetTheme === "blackbeard") {
        // ============================================================
        // BLACKBEARD'S KUROUZU (DARK VORTEX) — DARKNESS EATS THE SITE
        // Continuous swirling logarithmic void, sharp vortex currents &
        // Gura Gura fractures (ZERO Gear 5 clouds, ZERO phase-snap pops!)
        // ============================================================
        const spinAngle = t * Math.PI * 3.8;
        const armCount = 6;
        const reachP = easeOutCubic(Math.min(1, t / 0.3));
        const continuousReach = maxR * (0.14 + reachP * 1.18);
        const continuousTwist = 1.75 + Math.min(1, t / 0.58) * 1.15;

        // Shared continuous swirling vortex currents rendered seamlessly across
        // BOTH devour/peak AND inside the clipped retreating shell during unwind!
        const drawRagingVortexCurrents = (reach: number, energy: number) => {
          if (energy <= 0.02) return;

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
              3.2 * energy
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
              4.2 * energy
            );
          }

          // Sweeping curved orbital vortex streamline ribbons (NO clouds, NO petals!)
          for (const rb of vortexRibbons) {
            const orbitPull = 1 - Math.min(1, t / 0.58) * 0.36;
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
              rb.rim
            );
          }
        };

        if (t < 0.58) {
          const eatRaw = Math.min(1, t / 0.45);
          const eatP = easeInOutCubic(eatRaw);
          const sealed = eatRaw >= 0.96;

          ctx.save();

          // 1. Gravitational vacuum suction streaks whipping inward from the edges
          if (t < 0.48) {
            const streakLife =
              t < 0.34 ? Math.min(1, t / 0.1) : Math.max(0, (0.48 - t) / 0.14);
            for (const s of suctionStreaks) {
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
              ctx.lineCap = "round";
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

              ctx.fillStyle = "#08050E";
              ctx.beginPath();
              ctx.rect(0, 0, w, h);
              traceSwirlVortexAperture(
                ctx,
                cx,
                cy,
                openR,
                bladeAmp,
                spinAngle * 1.15,
                true
              );
              ctx.fill("evenodd");

              if (openR > 18) {
                ctx.beginPath();
                traceSwirlVortexAperture(
                  ctx,
                  cx,
                  cy,
                  openR,
                  bladeAmp,
                  spinAngle * 1.15,
                  false
                );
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
                0
              );
            }
          }

          // 3. LAYER 2 — CONTINUOUS RAGING VORTEX CURRENTS (Always alive & seamless!)
          drawRagingVortexCurrents(continuousReach, 1);

          // 4. Compact, razor-edged sawtooth Black-Hole Singularity Core (NEVER a giant blob!)
          const coreR = Math.min(w, h) * (0.045 + reachP * 0.075);
          ctx.beginPath();
          traceSwirlVortexAperture(
            ctx,
            cx,
            cy,
            coreR,
            0.22,
            spinAngle * 1.75,
            false
          );
          ctx.fillStyle = "#08050E";
          ctx.fill();
          ctx.strokeStyle = "#4C1D95";
          ctx.lineWidth = 8;
          ctx.stroke();
          ctx.strokeStyle = "#A855F7";
          ctx.lineWidth = 3;
          ctx.stroke();

          // 5. Spaghettified angular void shards being pulled straight into the singularity
          for (const sh of voidShards) {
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
          for (let r = 0; r < 4; r++) {
            const rr = Math.max(22, (48 + r * 38) * (1.22 - eatP * 0.28));
            const arcStart = spinAngle * (1.42 + r * 0.2) + r * 1.5;
            ctx.beginPath();
            ctx.arc(cx, cy, rr, arcStart, arcStart + Math.PI * (1.02 - r * 0.14));
            ctx.strokeStyle =
              r === 0 ? "#F59E0B" : r === 1 ? "#A855F7" : "#6D28D9";
            ctx.lineWidth = r === 0 ? 4.2 : 4.6 - r * 0.8;
            ctx.lineCap = "round";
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
                ctx.lineCap = "round";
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
          // The still-spinning dark vortex itself peels open off-screen!
          // ============================================================
          const exitRaw = (t - 0.58) / 0.42;
          const exitP = Math.pow(exitRaw, 1.45);
          const remaining = Math.max(0, 1 - exitP);
          const exitSpin = spinAngle * 1.25 + exitP * Math.PI * 1.4;
          const holeR = maxR * 1.46 * exitP;
          const bladeAmp = 0.25 * Math.max(0.05, remaining);

          // 1. Clipped retreating obsidian shell WITH live spinning vortex currents inside it!
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, w, h);
          traceSwirlVortexAperture(ctx, cx, cy, holeR, bladeAmp, exitSpin, true);
          ctx.fillStyle = "#08050E";
          ctx.fill("evenodd");
          ctx.clip("evenodd");

          drawRagingVortexCurrents(maxR * 1.32, Math.max(0.18, remaining));
          ctx.restore();

          ctx.save();

          // 2. Razor two-tone electric violet sawtooth vortex rim thinning cleanly as it exits
          if (holeR > 8 && remaining > 0.03) {
            ctx.beginPath();
            traceSwirlVortexAperture(
              ctx,
              cx,
              cy,
              holeR + 12,
              bladeAmp,
              exitSpin,
              false
            );
            ctx.strokeStyle = "#4C1D95";
            ctx.lineWidth = 18 * remaining;
            ctx.stroke();

            ctx.beginPath();
            traceSwirlVortexAperture(
              ctx,
              cx,
              cy,
              holeR,
              bladeAmp,
              exitSpin,
              false
            );
            ctx.strokeStyle = "#A855F7";
            ctx.lineWidth = 8.5 * remaining;
            ctx.stroke();
          }

          // 3. Forked Gura Gura seismic ice-white & violet cracks shattering the dark void
          if (remaining > 0.08) {
            for (let c = 0; c < 10; c++) {
              const ca = (c / 10) * Math.PI * 2 + 0.28;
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
          if (remaining > 0.06) {
            for (const sh of voidShards) {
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
        if (labelRef.current) {
          const show = t >= 0.24 && t <= 0.63;
          if (show) {
            const local = (t - 0.24) / 0.39;
            const scale =
              local < 0.3
                ? 0.72 + easeOutBack(local / 0.3) * 0.34
                : local < 0.78
                ? 1.06 - (local - 0.3) * 0.08
                : Math.max(0.06, 1.02 - (local - 0.78) * 4.5);
            labelRef.current.style.opacity = local > 0.94 ? "0" : "1";
            labelRef.current.style.transform = `scale3d(${scale.toFixed(3)}, ${scale.toFixed(3)}, 1) rotate(-4deg)`;
          } else {
            labelRef.current.style.opacity = "0";
          }
        }
      } else {
        // ============================================================
        // SUN GOD NIKA MOON-JUMP + TOON-FORCE CLOUD LIBERATION!
        // Uses exact 1:1 traced reference Moon + Clouds + Nika Silhouette!
        // ============================================================
        const enterP = Math.min(1, t / 0.36);
        const exitP = t > 0.68 ? easeOutCubic((t - 0.68) / 0.32) : 0;
        const stayScale = 1 - exitP;

        ctx.save();
        if (t < 0.68) {
          const bgAlpha = Math.min(0.96, easeOutCubic(enterP) * 0.96);
          ctx.fillStyle =
            t < 0.47
              ? `rgba(27, 17, 54, ${bgAlpha})`
              : `rgba(252, 251, 248, ${bgAlpha})`;
          ctx.fillRect(0, 0, w, h);
        } else {
          ctx.fillStyle = "#FCFBF8";
          ctx.beginPath();
          ctx.rect(0, 0, w, h);
          const clearR = maxR * 1.2 * exitP;
          ctx.arc(cx, cy, clearR, 0, Math.PI * 2, true);
          ctx.fill("evenodd");
        }

        // Radial Sunburst Liberation Speed-Lines behind the Full Moon
        if (t > 0.14 && t < 0.86) {
          const rayScale =
            t < 0.44
              ? easeOutCubic((t - 0.14) / 0.3)
              : Math.max(0, 1 - (t - 0.65) / 0.21);
          const rayCount = 24;
          for (let i = 0; i < rayCount; i++) {
            const a = (i / rayCount) * Math.PI * 2 + t * 0.55;
            const innerR = Math.min(w, h) * 0.24;
            const outerR = maxR * (0.62 + rayScale * 0.54);
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
            ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
            ctx.strokeStyle = i % 2 === 0 ? "#F59E0B" : "#6D28D9";
            ctx.lineWidth = (i % 3 === 0 ? 7 : 3) * rayScale;
            ctx.lineCap = "round";
            ctx.stroke();
          }
        }

        // Billowing Puffy Cel-Shaded White Toon-Force Clouds around outer viewport perimeter
        const cloudBaseR = Math.max(66, Math.min(w, h) * 0.13);
        for (const c of cloudRing) {
          const cEnter = easeOutBack(Math.max(0, Math.min(1, (t - c.phase) / 0.34)));
          const ringDist =
            t < 0.68 ? maxR * (1.02 - cEnter * 0.42) : maxR * (0.6 + exitP * 0.85);
          const px = cx + Math.cos(c.angle + t * 0.35) * ringDist;
          const py = cy + Math.sin(c.angle + t * 0.35) * ringDist;
          const pr = cloudBaseR * c.sizeFactor * Math.max(0, cEnter * stayScale);
          drawCelCloud(ctx, px, py, pr, "#FFFFFF", "#D8CCF8", "#1B1136");
        }
        ctx.restore();

        // Centerpiece Full Moon + Swirling Reference Clouds scaling smoothly in & out
        if (moonCenterRef.current) {
          const moonEnter = easeOutBack(Math.min(1, t / 0.34));
          const ms = Math.max(0.01, moonEnter * stayScale);
          moonCenterRef.current.style.opacity = stayScale <= 0.04 ? "0" : "1";
          moonCenterRef.current.style.transform = `scale3d(${ms.toFixed(3)}, ${ms.toFixed(3)}, 1)`;
        }

        // Exact 1:1 Reference Nika Silhouette springing upward right into dead center of the Moon!
        if (nikaSilRef.current) {
          const jumpStart = 0.14;
          const jumpPeak = 0.46;
          if (t >= jumpStart && t <= 0.9) {
            const upT = Math.min(1, (t - jumpStart) / (jumpPeak - jumpStart));
            const bounce = easeOutBack(upT);
            const yOffset = (1 - bounce) * 120;
            const sx = upT < 0.45 ? 0.88 + upT * 0.32 : 1;
            const sy = upT < 0.45 ? 1.14 - upT * 0.28 : 1;
            nikaSilRef.current.style.opacity = "1";
            nikaSilRef.current.style.transform = `translate(0px, ${yOffset.toFixed(1)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
          } else {
            nikaSilRef.current.style.opacity = "0";
          }
        }

        if (labelRef.current) {
          const show = t >= 0.32 && t <= 0.78;
          if (show) {
            const local = (t - 0.32) / 0.46;
            const scale =
              local < 0.35
                ? 0.7 + easeOutBack(local / 0.35) * 0.34
                : Math.max(0.1, 1.04 - (local - 0.35) * 0.9);
            labelRef.current.style.opacity = local > 0.84 ? "0" : "1";
            labelRef.current.style.transform = `scale3d(${scale.toFixed(3)}, ${scale.toFixed(3)}, 1) rotate(-3deg)`;
          } else {
            labelRef.current.style.opacity = "0";
          }
        }
      }

      if (t < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        if (!committed) onCommitTheme(targetTheme);
        onComplete();
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, [targetTheme, transitionKey, onCommitTheme, onComplete]);

  if (!targetTheme) return null;

  return (
    <div
      key={`theme-tx-${transitionKey}`}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1000] flex items-center justify-center overflow-hidden"
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Exact 1:1 Traced Sun God Nika Silhouette + Full Moon + Swirling Reference Clouds */}
      {targetTheme === "gear5" && (
        <div
          ref={moonCenterRef}
          style={{ opacity: 0 }}
          className="relative z-10 flex items-center justify-center will-change-transform"
        >
          <svg
            viewBox="0 0 320 320"
            fill="none"
            className="h-[300px] w-[300px] drop-shadow-[0_10px_0_rgba(27,17,54,0.22)] sm:h-[420px] sm:w-[420px]"
          >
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

            {/* Exact 1:1 Traced Luffy Gear 5 Nika Silhouette leaping into dead center! */}
            <g
              ref={nikaSilRef}
              style={{
                opacity: 0,
                transformOrigin: "160px 160px",
              }}
            >
              <path
                d={NIKA_SILHOUETTE_PATH}
                fill="#0D0819"
                fillRule="evenodd"
              />
            </g>
          </svg>
        </div>
      )}

      {/* Callout Banner: ONLY "ZEHAHAHA!!" for Blackbeard Dark Mode; "SHI SHI SHI!!" for Nika Light */}
      <div
        ref={labelRef}
        style={{ opacity: 0 }}
        className={`absolute z-20 flex flex-col items-center text-center will-change-transform ${
          targetTheme === "gear5" ? "bottom-[8%] sm:bottom-[10%]" : ""
        }`}
      >
        <span
          className="font-sfx text-4xl tracking-wide sm:text-6xl"
          style={{
            color: targetTheme === "blackbeard" ? "#F59E0B" : "#FBBF24",
            textShadow:
              targetTheme === "blackbeard"
                ? "4px 4px 0 #4C1D95, -2px -2px 0 #08050E, 2px -2px 0 #08050E, -2px 2px 0 #08050E"
                : "4px 4px 0 #DC2626, -2px -2px 0 #1B1136, 2px -2px 0 #1B1136, -2px 2px 0 #1B1136",
          }}
        >
          {targetTheme === "blackbeard" ? "ZEHAHAHA!!" : "SHI SHI SHI!!"}
        </span>
      </div>
    </div>
  );
}
