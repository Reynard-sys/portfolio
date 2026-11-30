"use client";

import React, { useEffect, useRef, useState } from "react";
import type { HakiKind } from "./portfolioData";
import {
  GEAR_ACTIVATION_DURATIONS,
  renderGear2SteamFrame,
  renderGear3BalloonPulseFrame,
  renderGear4TransformationFrame,
} from "@/lib/gearActivationEffects";

/**
 * Generates a jagged, branching recursive lightning polyline between two points
 * so every single frame of Conqueror's Haki feels wild, organic, and unpredictable.
 */
function drawJaggedBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  displacement: number,
  thickness: number,
  depth = 0
) {
  const segments = 6 + Math.floor(Math.random() * 5);
  const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const jitter = (Math.random() - 0.5) * 2 * displacement * Math.sin(t * Math.PI);
    pts.push({
      x: x1 + dx * t + nx * jitter,
      y: y1 + dy * t + ny * jitter,
    });
  }
  pts.push({ x: x2, y: y2 });

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
  };

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  trace();
  ctx.strokeStyle = "rgba(220, 38, 38, 0.45)";
  ctx.lineWidth = thickness * 2.9;
  ctx.stroke();

  trace();
  ctx.strokeStyle = "#7F1D1D";
  ctx.lineWidth = thickness * 1.65;
  ctx.stroke();

  trace();
  ctx.strokeStyle = "#EF4444";
  ctx.lineWidth = thickness;
  ctx.stroke();

  if (thickness >= 2.6) {
    trace();
    ctx.strokeStyle = "#FEE2E2";
    ctx.lineWidth = Math.max(1, thickness * 0.32);
    ctx.stroke();
  }
  ctx.restore();

  if (depth < 1) {
    const forkCount = 1 + Math.floor(Math.random() * 2);
    for (let f = 0; f < forkCount; f++) {
      const origin = pts[1 + Math.floor(Math.random() * Math.max(1, pts.length - 2))];
      const angle =
        Math.atan2(dy, dx) + (Math.random() > 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.75);
      const branchLen = len * (0.28 + Math.random() * 0.3);
      drawJaggedBolt(
        ctx,
        origin.x,
        origin.y,
        origin.x + Math.cos(angle) * branchLen,
        origin.y + Math.sin(angle) * branchLen,
        displacement * 0.55,
        thickness * 0.58,
        depth + 1
      );
    }
  }
}

/**
 * CONQUEROR'S HAKI SPLIT-SECOND RANDOM RED LIGHTNING SURGE (Container-level)
 */
export function ConquerorLightningOverlay({
  active = true,
  burstKey = 0,
  durationMs = 560,
}: {
  active?: boolean;
  burstKey?: number;
  durationMs?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [surging, setSurging] = useState(false);

  useEffect(() => {
    if (!active) {
      setSurging(false);
      return;
    }

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setSurging(false);
      return;
    }

    setSurging(true);
    const timeoutId = window.setTimeout(() => setSurging(false), durationMs);
    return () => window.clearTimeout(timeoutId);
  }, [active, burstKey, durationMs]);

  useEffect(() => {
    if (!surging) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastDraw = 0;
    const start = performance.now();
    const isCoarse = window.matchMedia("(pointer: coarse)").matches;
    const maxDpr = isCoarse ? 1.5 : 2;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const nextW = Math.max(1, Math.round(rect.width * dpr));
      const nextH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return rect;
    };

    let rect = resize();
    const onResize = () => {
      rect = resize();
    };
    window.addEventListener("resize", onResize, { passive: true });

    const drawFrame = (now: number) => {
      const elapsed = now - start;
      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, rect.width, rect.height);
        return;
      }

      if (now - lastDraw >= 46 || lastDraw === 0) {
        lastDraw = now;
        ctx.clearRect(0, 0, rect.width, rect.height);

        const w = rect.width;
        const h = rect.height;
        const progress = elapsed / durationMs;
        const scale = progress < 0.72 ? 1 : Math.max(0.2, 1 - (progress - 0.72) / 0.28);

        const boltCount = progress < 0.65 ? 7 : 4;
        for (let i = 0; i < boltCount; i++) {
          const edge = Math.floor(Math.random() * 4);
          let sx = 0;
          let sy = 0;
          let ex = w;
          let ey = h;

          if (edge === 0) {
            sx = Math.random() * w * 0.45;
            sy = 6 + Math.random() * 24;
            ex = sx + w * (0.28 + Math.random() * 0.42);
            ey = 4 + Math.random() * 42;
          } else if (edge === 1) {
            sx = w - 6 - Math.random() * 24;
            sy = Math.random() * h * 0.45;
            ex = w - 4 - Math.random() * 40;
            ey = sy + h * (0.3 + Math.random() * 0.45);
          } else if (edge === 2) {
            sx = Math.random() * w * 0.5;
            sy = h - 6 - Math.random() * 24;
            ex = sx + w * (0.28 + Math.random() * 0.42);
            ey = h - 4 - Math.random() * 40;
          } else {
            sx = 6 + Math.random() * 24;
            sy = Math.random() * h * 0.5;
            ex = 4 + Math.random() * 42;
            ey = sy + h * (0.3 + Math.random() * 0.45);
          }

          drawJaggedBolt(
            ctx,
            sx,
            sy,
            ex,
            ey,
            (18 + Math.random() * 20) * scale,
            (2.4 + Math.random() * 1.8) * scale
          );
        }

        if (Math.random() > 0.25) {
          const cx = Math.random() > 0.5 ? w * 0.14 : w * 0.86;
          const cy = Math.random() > 0.5 ? h * 0.18 : h * 0.82;
          const tx = cx + (Math.random() - 0.5) * w * 0.65;
          const ty = cy + (Math.random() - 0.5) * h * 0.65;
          drawJaggedBolt(ctx, cx, cy, tx, ty, 28 * scale, 3.2 * scale);
        }
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, [surging, durationMs]);

  if (!active || !surging) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute -inset-4 z-30 h-[calc(100%+32px)] w-[calc(100%+32px)]"
    />
  );
}

/**
 * Authentic Wano/Egghead Conqueror's Haki lightning: thick pitch-black ink core
 * wrapped in searing crimson-red aura with hairline hot-white fracture center.
 */
function drawChansardHaoshokuBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  displacement: number,
  thickness: number,
  depth = 0
) {
  const segments = 7 + Math.floor(Math.random() * 5);
  const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const jitter = (Math.random() - 0.5) * 2.2 * displacement * Math.sin(t * Math.PI);
    pts.push({
      x: x1 + dx * t + nx * jitter,
      y: y1 + dy * t + ny * jitter,
    });
  }
  pts.push({ x: x2, y: y2 });

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
  };

  ctx.save();
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";

  // Outer crimson Haoshoku bloom
  trace();
  ctx.strokeStyle = "rgba(220, 38, 38, 0.58)";
  ctx.lineWidth = thickness * 3.4;
  ctx.stroke();

  // Razor-sharp crimson rim
  trace();
  ctx.strokeStyle = "#EF4444";
  ctx.lineWidth = thickness * 1.95;
  ctx.stroke();

  // Signature pitch-black Conqueror's Haki ink core
  trace();
  ctx.strokeStyle = "#050308";
  ctx.lineWidth = thickness * 1.05;
  ctx.stroke();

  // Hot hairline fracture spark on thick main bolts
  if (thickness >= 3.2 && depth === 0) {
    trace();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = Math.max(1, thickness * 0.22);
    ctx.stroke();
  }
  ctx.restore();

  if (depth < 1) {
    const forkCount = 1 + Math.floor(Math.random() * 2);
    for (let f = 0; f < forkCount; f++) {
      const origin = pts[1 + Math.floor(Math.random() * Math.max(1, pts.length - 2))];
      const angle =
        Math.atan2(dy, dx) + (Math.random() > 0.5 ? 1 : -1) * (0.42 + Math.random() * 0.72);
      const branchLen = len * (0.26 + Math.random() * 0.34);
      drawChansardHaoshokuBolt(
        ctx,
        origin.x,
        origin.y,
        origin.x + Math.cos(angle) * branchLen,
        origin.y + Math.sin(angle) * branchLen,
        displacement * 0.55,
        thickness * 0.58,
        depth + 1
      );
    }
  }
}

/**
 * Vincent Chansard-style hand-inked tapered radial spike polygon (asymmetrical G-pen strokes).
 */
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
 * Jagged outer edge ink-teeth vignette (classic Chansard Wano/Egghead impact frame border).
 */
function drawJaggedEdgeTeeth(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  color: string,
  density: number,
  depthScale: number
) {
  const maxR = Math.hypot(w, h) * 0.72;
  ctx.fillStyle = color;
  for (let i = 0; i < density; i++) {
    const baseA = (i / density) * Math.PI * 2 + (Math.random() - 0.5) * 0.09;
    const reach = maxR * (0.28 + Math.random() * 0.42 * depthScale);
    const widthRad = 0.018 + Math.random() * 0.055;
    drawTaperedInkSpike(ctx, cx, cy, baseA, reach, maxR * 1.25, widthRad, color);
  }
}

/**
 * Renders one discrete frame (0..5) of a Vincent Chansard-inspired full-viewport
 * Sakuga impact frame cut, followed by crackling black/crimson Conqueror's Haki bolts.
 */
function renderChansardWholeSiteFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
  duration: number
) {
  const frameMs = 44; // True ~23fps stepped sakuga 1s/2s impact cadence
  const frameIdx = Math.floor(elapsed / frameMs);
  const cx = w * 0.5;
  const cy = h * 0.48;
  const maxR = Math.hypot(w, h) * 0.72;
  const minDim = Math.min(w, h);

  // FRAMES 0–4: Stark 2-tone monochrome & crimson Vincent Chansard full-screen impact cuts
  if (frameIdx === 0) {
    // FRAME 0: Pitch-Black Ink Void + Razor White Convergence Spikes + Fracture Core
    ctx.fillStyle = "#040308";
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
      const inner = minDim * (0.09 + Math.random() * 0.24);
      const spread = 0.005 + Math.random() * 0.022;
      drawTaperedInkSpike(
        ctx,
        cx,
        cy,
        a,
        inner,
        maxR * 1.2,
        spread,
        i % 7 === 0 ? "#DC2626" : "#FFFFFF"
      );
    }

    // Broken white fracture core ring
    ctx.save();
    ctx.strokeStyle = "#FFFFFF";
    for (let s = 0; s < 10; s++) {
      const a0 = (s / 10) * Math.PI * 2 + Math.random() * 0.2;
      const a1 = a0 + 0.24 + Math.random() * 0.22;
      ctx.beginPath();
      ctx.arc(cx, cy, minDim * (0.14 + (s % 2) * 0.03), a0, a1);
      ctx.lineWidth = s % 2 === 0 ? 11 : 4;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (frameIdx === 1) {
    // FRAME 1: Blinding White Polarity Flip + Brutal Black Ink Shatter + Sweeping Slash + Haoshoku Bolts
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);

    // Sweeping diagonal calligraphic ink slash tearing across viewport
    ctx.save();
    ctx.fillStyle = "#040308";
    ctx.beginPath();
    ctx.moveTo(-40, h * 0.78);
    ctx.quadraticCurveTo(w * 0.42, h * 0.56, w + 40, h * 0.14);
    ctx.lineTo(w + 40, h * 0.34);
    ctx.quadraticCurveTo(w * 0.54, h * 0.64, -40, h * 0.96);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    drawJaggedEdgeTeeth(ctx, w, h, cx, cy, "#040308", 34, 1.0);

    // Jagged shattered concentric ink arcs
    ctx.save();
    ctx.strokeStyle = "#040308";
    for (let r = 0; r < 3; r++) {
      const rad = minDim * (0.16 + r * 0.14);
      for (let seg = 0; seg < 6; seg++) {
        const a0 = (seg / 6) * Math.PI * 2 + r * 0.4;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, a0, a0 + 0.38 + Math.random() * 0.24);
        ctx.lineWidth = 10 - r * 2.5;
        ctx.stroke();
      }
    }
    ctx.restore();

    // 5 raw Conqueror's Haki bolts ripping outward
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      drawChansardHaoshokuBolt(
        ctx,
        cx + Math.cos(a) * minDim * 0.06,
        cy + Math.sin(a) * minDim * 0.06,
        cx + Math.cos(a) * maxR,
        cy + Math.sin(a) * maxR,
        42,
        4.6
      );
    }
    return;
  }

  if (frameIdx === 2) {
    // FRAME 2: Signature Chansard Crimson Blood-Flash + Heavy Black Silhouette Cut + White Lightning Crack
    ctx.fillStyle = "#DC2626";
    ctx.fillRect(0, 0, w, h);

    // Massive angled black ink shadow plane
    ctx.fillStyle = "#040308";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h * 0.32);
    ctx.lineTo(w * 0.54, h * 0.48);
    ctx.lineTo(0, h * 0.66);
    ctx.closePath();
    ctx.fill();

    drawJaggedEdgeTeeth(ctx, w, h, cx, cy, "#040308", 28, 0.9);

    // Blazing jagged white lightning fracture bisecting the entire viewport
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-20, h * 0.72);
    ctx.lineTo(w * 0.24, h * 0.54);
    ctx.lineTo(w * 0.21, h * 0.49);
    ctx.lineTo(w * 0.52, h * 0.44);
    ctx.lineTo(w * 0.48, h * 0.37);
    ctx.lineTo(w * 0.78, h * 0.26);
    ctx.lineTo(w + 20, h * 0.14);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 22;
    ctx.lineJoin = "miter";
    ctx.stroke();
    ctx.strokeStyle = "#040308";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();

    // Angular shattered ink debris shards
    ctx.fillStyle = "#FFFFFF";
    for (let d = 0; d < 22; d++) {
      const a = Math.random() * Math.PI * 2;
      const dist = minDim * (0.12 + Math.random() * 0.48);
      const px = cx + Math.cos(a) * dist;
      const py = cy + Math.sin(a) * dist;
      const sz = 6 + Math.random() * 18;
      ctx.beginPath();
      ctx.moveTo(px, py - sz);
      ctx.lineTo(px + sz * 1.4, py);
      ctx.lineTo(px - sz * 0.4, py + sz * 0.7);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  if (frameIdx === 3) {
    // FRAME 3: Pure Black Monochrome Negative Starburst (exact portrait swap beat!)
    ctx.fillStyle = "#040308";
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 52; i++) {
      const a = (i / 52) * Math.PI * 2 + (Math.random() - 0.5) * 0.06;
      const inner = i % 3 === 0 ? minDim * 0.04 : minDim * (0.14 + Math.random() * 0.22);
      const spread = i % 4 === 0 ? 0.028 : 0.008;
      drawTaperedInkSpike(ctx, cx, cy, a, inner, maxR * 1.25, spread, "#FFFFFF");
    }

    // Blazing white center core + black iris cutout
    ctx.beginPath();
    ctx.arc(cx, cy, minDim * 0.11, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();

    // Crossed Conqueror's Haki bolts erupting from center
    for (let b = 0; b < 7; b++) {
      const a = (b / 7) * Math.PI * 2 + Math.random() * 0.35;
      drawChansardHaoshokuBolt(
        ctx,
        cx,
        cy,
        cx + Math.cos(a) * maxR,
        cy + Math.sin(a) * maxR,
        48,
        5.2
      );
    }
    return;
  }

  if (frameIdx === 4) {
    // FRAME 4: Stark White Release Frame + Thin Radial Black Fracture + Debris
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + (Math.random() - 0.5) * 0.09;
      const inner = minDim * (0.24 + Math.random() * 0.28);
      drawTaperedInkSpike(ctx, cx, cy, a, inner, maxR * 1.2, 0.009, "#040308");
    }

    // Thick crimson/black expanding pressure wave ring
    ctx.beginPath();
    ctx.arc(cx, cy, minDim * 0.38, 0, Math.PI * 2);
    ctx.strokeStyle = "#040308";
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, minDim * 0.38, 0, Math.PI * 2);
    ctx.strokeStyle = "#DC2626";
    ctx.lineWidth = 5;
    ctx.stroke();

    for (let b = 0; b < 6; b++) {
      const a = Math.random() * Math.PI * 2;
      drawChansardHaoshokuBolt(
        ctx,
        cx + Math.cos(a) * minDim * 0.12,
        cy + Math.sin(a) * minDim * 0.12,
        cx + Math.cos(a) * maxR,
        cy + Math.sin(a) * maxR,
        44,
        4.4
      );
    }
    return;
  }

  // FRAMES 5+: Rapid Exposure Clear + Lingering Whole-Site Conqueror's Haki Lightning Aftershock
  const afterElapsed = elapsed - 5 * frameMs;
  const afterDuration = Math.max(1, duration - 5 * frameMs);
  const t = Math.min(1, afterElapsed / afterDuration);
  const fade = Math.max(0, 1 - t);

  if (frameIdx === 5) {
    // Final brief flash-through frame revealing the live awakened Gear 5 page
    ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
    ctx.fillRect(0, 0, w, h);
    drawJaggedEdgeTeeth(ctx, w, h, cx, cy, "rgba(4, 3, 8, 0.72)", 22, 0.45);
  }

  const boltCount = t < 0.5 ? 7 : 4;
  for (let b = 0; b < boltCount; b++) {
    const a = Math.random() * Math.PI * 2;
    const startR = minDim * (0.14 + Math.random() * 0.22);
    const endR = maxR * (0.68 + Math.random() * 0.34);
    drawChansardHaoshokuBolt(
      ctx,
      cx + Math.cos(a) * startR,
      cy + Math.sin(a) * startR,
      cx + Math.cos(a + (Math.random() - 0.5) * 0.45) * endR,
      cy + Math.sin(a + (Math.random() - 0.5) * 0.45) * endR,
      36 * (0.4 + fade * 0.6),
      (2.4 + Math.random() * 2.4) * (0.35 + fade * 0.65)
    );
  }
}

/**
 * FULL-VIEWPORT HAKI / ACTION IMPACT OVERLAY
 * Supports Vincent Chansard Whole-Site Impact Frames (`gear5-impact`), Conqueror's Crimson Lightning,
 * Armament Busoshoku Steel-Clang Wave, Observation Eye-Glint Sonar, Gear 2 Flowing Anime Steam,
 * Gear 3 Bone Balloon Air-Pressure Pulse, Gear 4 Boundman Spiral Transformation, Dawn & Eclipse!
 */
export function ConquerorImpactOverlay({
  tick,
  label,
  variant = "conqueror",
}: {
  tick: number;
  label?: string;
  variant?:
    | "conqueror"
    | "gear5-impact"
    | "armament"
    | "observation"
    | "gear2"
    | "gear3"
    | "gear4"
    | "dawn"
    | "eclipse";
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visible, setVisible] = useState(false);

  const getVariantDuration = (v: typeof variant) => {
    if (v === "gear2") return GEAR_ACTIVATION_DURATIONS.gear2;
    if (v === "gear3") return GEAR_ACTIVATION_DURATIONS.gear3;
    if (v === "gear4") return GEAR_ACTIVATION_DURATIONS.gear4;
    if (v === "gear5-impact") return 620;
    if (v === "conqueror") return 480;
    if (v === "armament") return 440;
    return 320;
  };

  useEffect(() => {
    if (tick === 0) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    setVisible(true);
    const duration = getVariantDuration(variant);
    const timer = window.setTimeout(() => setVisible(false), duration);
    return () => window.clearTimeout(timer);
  }, [tick, variant]);

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const duration = getVariantDuration(variant);
    let rafId = 0;
    let lastDraw = 0;
    let lastSteppedFrame = -1;
    const start = performance.now();
    const isCoarse = window.matchMedia("(pointer: coarse)").matches;
    const maxDpr = isCoarse ? 1.5 : 2;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });

    const isFluidGearCut =
      variant === "gear2" || variant === "gear3" || variant === "gear4";

    const draw = (now: number) => {
      const elapsed = now - start;
      if (elapsed >= duration) {
        ctx.clearRect(0, 0, w, h);
        return;
      }

      const isChansard = variant === "gear5-impact";
      const currentSteppedFrame = isChansard ? Math.floor(elapsed / 44) : -1;
      const shouldDraw = isFluidGearCut
        ? true
        : isChansard
        ? currentSteppedFrame !== lastSteppedFrame
        : now - lastDraw >= 36 || lastDraw === 0;

      if (shouldDraw) {
        lastDraw = now;
        lastSteppedFrame = currentSteppedFrame;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        if (isChansard) {
          renderChansardWholeSiteFrame(ctx, w, h, elapsed, duration);
          rafId = requestAnimationFrame(draw);
          return;
        }

        if (variant === "gear2") {
          renderGear2SteamFrame(ctx, w, h, elapsed, duration);
          rafId = requestAnimationFrame(draw);
          return;
        }

        if (variant === "gear3") {
          renderGear3BalloonPulseFrame(ctx, w, h, elapsed, duration);
          rafId = requestAnimationFrame(draw);
          return;
        }

        if (variant === "gear4") {
          renderGear4TransformationFrame(ctx, w, h, elapsed, duration);
          rafId = requestAnimationFrame(draw);
          return;
        }

        const progress = elapsed / duration;
        const scale = progress < 0.7 ? 1 : Math.max(0.15, 1 - (progress - 0.7) / 0.3);
        const cx = w / 2;
        const cy = h / 2;
        const maxR = Math.hypot(w, h) * 0.65;

        if (variant === "conqueror") {
          const washAlpha = progress < 0.25 ? 0.28 : 0.14 * scale;
          ctx.fillStyle = `rgba(220, 38, 38, ${washAlpha})`;
          ctx.fillRect(0, 0, w, h);

          ctx.save();
          for (let i = 0; i < 28; i++) {
            const angle = (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
            const innerR = Math.min(w, h) * (0.22 + Math.random() * 0.16);
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
            ctx.lineTo(cx + Math.cos(angle) * maxR, cy + Math.sin(angle) * maxR);
            ctx.strokeStyle = i % 3 === 0 ? "#EF4444" : "#DC2626";
            ctx.lineWidth = (i % 2 === 0 ? 5.5 : 2.5) * scale;
            ctx.stroke();
          }
          ctx.restore();

          const bolts = progress < 0.65 ? 9 : 5;
          for (let b = 0; b < bolts; b++) {
            const angle = Math.random() * Math.PI * 2;
            const startR = Math.min(w, h) * (0.14 + Math.random() * 0.16);
            const endR = maxR * (0.72 + Math.random() * 0.28);
            drawJaggedBolt(
              ctx,
              cx + Math.cos(angle) * startR,
              cy + Math.sin(angle) * startR,
              cx + Math.cos(angle + (Math.random() - 0.5) * 0.45) * endR,
              cy + Math.sin(angle + (Math.random() - 0.5) * 0.45) * endR,
              36 * scale,
              (3.2 + Math.random() * 2.2) * scale
            );
          }
        } else if (variant === "armament") {
          // Upgraded Busoshoku Koka Metallic Hardening Shockwave + Blazing Ryuo Gold-Chrome Sparks!
          ctx.fillStyle = `rgba(8, 5, 16, ${0.3 * scale})`;
          ctx.fillRect(0, 0, w, h);

          // Expanding forged-steel obsidian, chrome & Ryuo molten-gold shock rings
          const ringR = Math.max(20, progress * maxR * 1.12);
          ctx.beginPath();
          ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = "#080510";
          ctx.lineWidth = 24 * scale;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = "#FBBF24";
          ctx.lineWidth = 7 * scale;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx, cy, ringR * 0.86, 0, Math.PI * 2);
          ctx.strokeStyle = "#E879F9";
          ctx.lineWidth = 4.5 * scale;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx, cy, ringR * 0.68, 0, Math.PI * 2);
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 3 * scale;
          ctx.stroke();

          // Twin metallic diagonal chrome & gold specular slashes across viewport
          ctx.save();
          const sweepX = -w * 0.35 + progress * w * 1.75;
          ctx.fillStyle = `rgba(255, 255, 255, ${0.34 * scale})`;
          ctx.beginPath();
          ctx.moveTo(sweepX, 0);
          ctx.lineTo(sweepX + 108, 0);
          ctx.lineTo(sweepX - 115, h);
          ctx.lineTo(sweepX - 223, h);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = `rgba(251, 191, 36, ${0.28 * scale})`;
          ctx.beginPath();
          ctx.moveTo(sweepX + 128, 0);
          ctx.lineTo(sweepX + 162, 0);
          ctx.lineTo(sweepX - 61, h);
          ctx.lineTo(sweepX - 95, h);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (variant === "observation") {
          ctx.fillStyle = `rgba(109, 40, 217, ${0.12 * scale})`;
          ctx.fillRect(0, 0, w, h);

          for (let r = 0; r < 3; r++) {
            const rad = (120 + progress * 520 + r * 110) * scale;
            ctx.beginPath();
            ctx.arc(cx, cy, Math.max(10, rad), 0, Math.PI * 2);
            ctx.strokeStyle = r === 0 ? "#D91B7A" : "#A855F7";
            ctx.lineWidth = (4 - r) * scale;
            ctx.stroke();
          }

          ctx.save();
          ctx.fillStyle = "#D91B7A";
          ctx.beginPath();
          ctx.moveTo(cx - w * 0.46 * scale, cy);
          ctx.quadraticCurveTo(cx, cy - 16 * scale, cx + w * 0.46 * scale, cy);
          ctx.quadraticCurveTo(cx, cy + 16 * scale, cx - w * 0.46 * scale, cy);
          ctx.fill();
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.moveTo(cx - w * 0.34 * scale, cy);
          ctx.quadraticCurveTo(cx, cy - 6 * scale, cx + w * 0.34 * scale, cy);
          ctx.quadraticCurveTo(cx, cy + 6 * scale, cx - w * 0.34 * scale, cy);
          ctx.fill();
          ctx.restore();
        } else {
          const isEclipse = variant === "eclipse";
          ctx.fillStyle = isEclipse
            ? `rgba(76, 29, 149, ${0.2 * scale})`
            : `rgba(109, 40, 217, ${0.13 * scale})`;
          ctx.fillRect(0, 0, w, h);

          for (let i = 0; i < 20; i++) {
            const angle = (i / 20) * Math.PI * 2;
            const innerR = Math.min(w, h) * 0.25;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
            ctx.lineTo(cx + Math.cos(angle) * maxR, cy + Math.sin(angle) * maxR);
            ctx.strokeStyle = isEclipse ? "#F59E0B" : "#6D28D9";
            ctx.lineWidth = (i % 2 === 0 ? 5.5 : 2.5) * scale;
            ctx.stroke();
          }
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [visible, variant, tick]);

  if (!visible) return null;

  const showCenterLabel =
    Boolean(label) &&
    variant !== "conqueror" &&
    variant !== "gear5-impact" &&
    variant !== "observation";

  const labelClassName =
    variant === "gear2"
      ? "gear2-sfx-stamp op-sfx-stamp absolute text-4xl sm:text-6xl"
      : variant === "gear3"
      ? "gear3-sfx-stamp op-sfx-stamp absolute top-24 text-3xl sm:text-5xl"
      : variant === "gear4"
      ? "gear4-sfx-stamp op-sfx-stamp absolute text-4xl sm:text-6xl"
      : "animate-g5-boing op-sfx-stamp absolute text-4xl -rotate-6 sm:text-6xl";

  return (
    <div
      key={`conq-impact-${tick}`}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[999] flex items-center justify-center overflow-hidden"
    >
      <canvas ref={canvasRef} className="h-full w-full" />
      {showCenterLabel && <span className={labelClassName}>{label}</span>}
    </div>
  );
}

/**
 * Upgraded Busoshoku Koka (Armament Haki) Metallic Obsidian + Ryuo Aura Overlay
 * Two-layer design:
 *  1) Backdrop static diagonal anime lacquer reflections (behind card text)
 *  2) Foreground sweeping dual chrome-and-gold glare + pulsing Ryuo rim + anime steel star-glints
 */
export function ArmamentShineOverlay({
  active = true,
  variant = "card",
}: {
  active?: boolean;
  variant?: "card" | "hero" | "photo";
}) {
  if (!active) return null;

  const isPhoto = variant === "photo";
  const isHero = variant === "hero";

  return (
    <>
      {/* Layer 1: Static anime metallic diagonal lacquer facets (sits beneath text content) */}
      {!isPhoto && (
        <div className="haki-armament-backdrop" aria-hidden="true">
          <svg
            viewBox="0 0 400 220"
            fill="none"
            preserveAspectRatio="none"
            className={`h-full w-full ${isHero ? "opacity-85" : "opacity-75"}`}
          >
            <path d="M12 0 L68 0 L12 220 L-18 220 Z" fill="rgba(255,255,255,0.22)" />
            <path d="M78 0 L92 0 L38 220 L24 220 Z" fill="rgba(255,255,255,0.18)" />
            <path d="M276 0 L322 0 L264 220 L218 220 Z" fill="rgba(192,132,252,0.24)" />
            <path d="M334 0 L356 0 L300 220 L278 220 Z" fill="rgba(251,191,36,0.24)" />
            <path d="M366 0 L376 0 L324 220 L314 220 Z" fill="rgba(255,255,255,0.26)" />
          </svg>
        </div>
      )}

      {/* Layer 2: Single-pass foreground sweeping chrome sheen, Ryuo rim & specular glints */}
      <div className="haki-armament-sheen" aria-hidden="true">
        {/* Luminous pulsing Ryuo inner border rim */}
        <span className="haki-armament-rim-glow" />

        {/* Twinkling 4-point anime metallic specular star-glints */}
        <svg
          viewBox="0 0 28 28"
          fill="none"
          className={`haki-star-glint absolute ${
            isHero
              ? "top-3.5 right-4 h-7 w-7"
              : isPhoto
              ? "top-2.5 right-2.5 h-6 w-6"
              : "top-2.5 right-3 h-5 w-5"
          } drop-shadow-[0_0_8px_rgba(253,224,71,0.95)]`}
        >
          <path
            d="M14 0 L16.8 11.2 L28 14 L16.8 16.8 L14 28 L11.2 16.8 L0 14 L11.2 11.2 Z"
            fill="#FFFFFF"
          />
          <circle cx="14" cy="14" r="2.8" fill="#FDE047" />
        </svg>

        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={`haki-star-glint-delay absolute ${
            isHero
              ? "bottom-4 left-4 h-6 w-6"
              : isPhoto
              ? "bottom-3 left-3 h-5 w-5"
              : "bottom-2.5 left-3 h-4 w-4"
          } drop-shadow-[0_0_7px_rgba(232,121,249,0.95)]`}
        >
          <path
            d="M12 0 L14.4 9.6 L24 12 L14.4 14.4 L12 24 L9.6 14.4 L0 12 L9.6 9.6 Z"
            fill="#FDE047"
          />
        </svg>

        {/* Forged Busoshoku corner steel rivets (on card & hero frames) */}
        {!isPhoto && (
          <>
            <span className="absolute top-2 left-2 h-2.5 w-2.5 rounded-full border border-[#FDE047] bg-gradient-to-br from-white via-[#C084FC] to-[#4C1D95] shadow-[0_0_6px_rgba(251,191,36,0.75)]" />
            <span className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full border border-[#FDE047] bg-gradient-to-br from-white via-[#C084FC] to-[#4C1D95] shadow-[0_0_6px_rgba(251,191,36,0.75)]" />
            <span className="absolute bottom-2 left-2 h-2.5 w-2.5 rounded-full border border-[#FDE047] bg-gradient-to-br from-white via-[#C084FC] to-[#4C1D95] shadow-[0_0_6px_rgba(251,191,36,0.75)]" />
            <span className="absolute right-2 bottom-2 h-2.5 w-2.5 rounded-full border border-[#FDE047] bg-gradient-to-br from-white via-[#C084FC] to-[#4C1D95] shadow-[0_0_6px_rgba(251,191,36,0.75)]" />
          </>
        )}
      </div>
    </>
  );
}

/**
 * V5 OBSERVATION HAKI (Surface Perimeter Overlay — NO duplicate misaligned reticle!)
 * The single pixel-accurate dead-center X-Ray Inversion Lens is rendered globally by GlobalObservationCursor.
 */
export function ObservationFutureSightOverlay({
  active = true,
  insight,
  burstKey = 0,
}: {
  active?: boolean;
  insight?: string;
  burstKey?: number;
  cursor?: { x: number; y: number; inside: boolean };
  cursorLabel?: string;
}) {
  const [glint, setGlint] = useState(false);

  useEffect(() => {
    if (!active) {
      setGlint(false);
      return;
    }
    setGlint(true);
    const t = window.setTimeout(() => setGlint(false), 380);
    return () => window.clearTimeout(t);
  }, [active, burstKey]);

  if (!active) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[inherit]"
      aria-hidden="true"
    >
      {/* Subtle blueprint scanline */}
      <div className="haki-obs-scanline absolute inset-x-0 h-12 bg-gradient-to-b from-transparent via-[#D91B7A]/14 to-transparent" />

      {/* Crisp dashed Future Sight perimeter */}
      <div className="absolute inset-1.5 rounded-[inherit] border border-dashed border-[#D91B7A]/60" />

      {/* Split-second thin horizontal gleam on activation */}
      {glint && (
        <div className="haki-obs-glint-flash absolute inset-0 z-30 flex items-center justify-center">
          <div className="h-1 w-[88%] rounded-full bg-[#D91B7A] shadow-[0_0_0_2px_rgba(255,255,255,0.85)]" />
        </div>
      )}

      {insight && (
        <div className="absolute right-3 bottom-3 z-20 flex items-center gap-1.5 rounded-full border-2 border-[#D91B7A] bg-surface/95 px-3 py-1 font-mono text-[10px] font-extrabold text-[#D91B7A] shadow-[3px_3px_0_var(--color-shadow-cel)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#D91B7A]" />
          {insight}
        </div>
      )}
    </div>
  );
}

/**
 * V5 PIXEL-ACCURATE GLOBAL OBSERVATION HAKI X-RAY LENS!
 * - Fixed alignment bug: anchors a 0x0 container at (0,0) and updates `translate3d(clientX, clientY, 0)`
 *   directly via DOM ref (zero Tailwind `-translate-x-1/2` double-offset, zero lag!).
 * - Bullseye center dot is pinned mathematically at (0,0) = DEAD CENTER on your real cursor tip!
 * - Circular 156px X-Ray Lens uses `backdrop-filter: invert(1) hue-rotate(180deg)` so hovering in
 *   Light Mode literally reveals Dark Mode X-Ray inside the circle, and hovering in Dark Mode reveals Light Mode!
 */
export function GlobalObservationCursor({
  active,
}: {
  active: boolean;
  readout?: string;
}) {
  const anchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!active) {
      if (anchorRef.current) anchorRef.current.style.opacity = "0";
      return;
    }
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches
    ) {
      return;
    }

    let shown = false;
    const onMove = (e: MouseEvent) => {
      const node = anchorRef.current;
      if (!node) return;
      node.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      if (!shown) {
        shown = true;
        node.style.opacity = "1";
      }
    };
    const onLeave = () => {
      shown = false;
      if (anchorRef.current) anchorRef.current.style.opacity = "0";
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      ref={anchorRef}
      aria-hidden="true"
      style={{
        left: 0,
        top: 0,
        transform: "translate3d(-300px, -300px, 0)",
        opacity: 0,
      }}
      className="pointer-events-none fixed z-[990] h-0 w-0 will-change-transform"
    >
      {/* Circular 156px X-Ray Light/Dark Invert Lens centered EXACTLY at (0,0) via -78px margins */}
      <div
        className="relative -mt-[78px] -ml-[78px] flex h-[156px] w-[156px] items-center justify-center rounded-full border-[2.5px] border-[#D91B7A] shadow-[0_0_0_2px_rgba(168,85,247,0.35)]"
        style={{
          backdropFilter: "invert(1) hue-rotate(180deg) contrast(1.12)",
          WebkitBackdropFilter: "invert(1) hue-rotate(180deg) contrast(1.12)",
        }}
      >
        {/* Rotating Kenbunshoku outer precision dashed ring */}
        <span className="haki-obs-reticle-spin absolute -inset-2 rounded-full border-2 border-dashed border-[#D91B7A]/90" />

        {/* Inner targeting ring */}
        <span className="absolute inset-5 rounded-full border border-[#F59E0B]/70" />

        {/* Precision Crosshair Ticks aligned to dead-center */}
        <span className="absolute top-2 left-1/2 h-3.5 w-[2px] -translate-x-1/2 bg-[#D91B7A]" />
        <span className="absolute bottom-2 left-1/2 h-3.5 w-[2px] -translate-x-1/2 bg-[#D91B7A]" />
        <span className="absolute top-1/2 left-2 h-[2px] w-3.5 -translate-y-1/2 bg-[#D91B7A]" />
        <span className="absolute top-1/2 right-2 h-[2px] w-3.5 -translate-y-1/2 bg-[#D91B7A]" />

        {/* Exact Bullseye Center Dot (pinned 1:1 to real mouse pointer!) */}
        <span className="h-2 w-2 rounded-full border border-white bg-[#D91B7A] shadow-[0_0_0_2px_rgba(217,27,122,0.45)]" />
      </div>
    </div>
  );
}

/**
 * Backward-compatible hook (kept lightweight so any consumer continues working seamlessly)
 */
export function useObservationReticle() {
  const [cursor] = useState({ x: 0, y: 0, inside: false });
  const handlers = {};
  return { cursor, handlers };
}

export function getHakiSurfaceClass(kind: HakiKind, isSurging = false): string {
  if (kind === "armament") return "haki-armament-surface";
  if (kind === "conqueror") {
    return isSurging
      ? "haki-conqueror-surface haki-conqueror-tremor"
      : "haki-conqueror-surface";
  }
  return "haki-observation-surface";
}

export const ImpactFrameOverlay = ConquerorImpactOverlay;
