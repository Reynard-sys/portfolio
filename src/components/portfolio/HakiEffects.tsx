"use client";

import React, { useEffect, useRef, useState } from "react";
import type { HakiActivation, HakiTargets } from "@/lib/hakiActivationEffects";
import { GEAR_ACTIVATION_DURATIONS } from "@/lib/perfConstants";
import { calm } from "@/lib/calm";
import { getCanvasDpr, isLowEndDevice } from "@/lib/perfProfile";

// Keep Haki activation timing constants inline so HakiEffects never pulls the
// canvas renderers into the initial page bundle before a user triggers them.
const HAKI_ACTIVATION_META = {
  pulse: { duration: 850, reveal: 0.42 },
  ink: { duration: 720, reveal: 0.48 },
} as const;

type GearVfxModule = typeof import("@/lib/gearActivationEffects");
type HakiVfxModule = typeof import("@/lib/hakiActivationEffects");

let gearVfxCache: GearVfxModule | null = null;
let gearVfxPromise: Promise<GearVfxModule> | null = null;
let hakiVfxCache: HakiVfxModule | null = null;
let hakiVfxPromise: Promise<HakiVfxModule> | null = null;

function loadGearVfx(): Promise<GearVfxModule> {
  if (gearVfxCache) return Promise.resolve(gearVfxCache);
  if (!gearVfxPromise) {
    gearVfxPromise = import("@/lib/gearActivationEffects").then((mod) => {
      gearVfxCache = mod;
      return mod;
    });
  }
  return gearVfxPromise;
}

function loadHakiVfx(): Promise<HakiVfxModule> {
  if (hakiVfxCache) return Promise.resolve(hakiVfxCache);
  if (!hakiVfxPromise) {
    hakiVfxPromise = import("@/lib/hakiActivationEffects").then((mod) => {
      hakiVfxCache = mod;
      return mod;
    });
  }
  return hakiVfxPromise;
}

let rehearsed = false;

/**
 * Fetches the power effects and draws one hidden frame of each, one per quiet moment, so
 * the first activation neither waits on the network nor stops to compile and allocate.
 */
async function rehearsePowers(showSteel: (on: boolean) => void) {
  if (rehearsed || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  rehearsed = true;
  try {
    const [gear, haki] = await Promise.all([loadGearVfx(), loadHakiVfx()]);
    const w = window.innerWidth;
    const h = window.innerHeight;
    const frame = { w, h, t: 0.4, origin: { x: w / 2, y: h / 2 }, cards: [] };
    const acts: ((c: CanvasRenderingContext2D, dpr: number) => void)[] = [
      (c) => gear.renderGear2SteamFrame(c, w, h, 600, GEAR_ACTIVATION_DURATIONS.gear2),
      (c) => gear.renderGear3BalloonPulseFrame(c, w, h, 400, GEAR_ACTIVATION_DURATIONS.gear3),
      (c, dpr) => gear.renderGear4TransformationFrame(c, w, h, 700, GEAR_ACTIVATION_DURATIONS.gear4, dpr),
      (c) => gear.renderGear5ImpactFrame(c, w, h, 700, GEAR_ACTIVATION_DURATIONS.gear5),
      (c) => haki.renderPulse({ c, ...frame }),
      (c) => haki.renderInk({ c, ...frame }),
    ];
    for (const [i, act] of acts.entries()) {
      await calm();
      const canvas = document.createElement("canvas");
      const dpr = i === 2 ? gear4Dpr(w, h, gear4Budget()) : getCanvasDpr(1.75);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      const c = canvas.getContext("2d");
      if (!c) return;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.save();
      act(c, dpr);
      c.restore();
      canvas.width = canvas.height = 0;
    }
    await calm();
    showSteel(true);
    window.setTimeout(() => showSteel(false), 1100);
  } catch {
    // The effects load again on the first click.
  }
}

// The Gear 4 smoke and its masks share a pixel budget
const gear4Budget = () => (isLowEndDevice() ? 160_000 : 320_000);
const gear4Dpr = (w: number, h: number, pixels: number) =>
  Math.min(1, Math.sqrt(pixels / Math.max(1, w * h)));

/** The most one late frame may move an effect on, so a stall slows it rather than skipping ahead. */
const MAX_STEP_MS = 50;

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

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = getCanvasDpr(1.75);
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

      if (document.hidden) {
        rafId = requestAnimationFrame(drawFrame);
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
 * FULL-VIEWPORT HAKI / ACTION IMPACT OVERLAY
 * Supports Gear 5 Awakening Frame-by-Frame Impact Sequence (`gear5-impact`),
 * Armament Ink, Observation Pulse, card action feedback, Gear 2 Flowing Anime Steam,
 * Gear 3 Bone Balloon Air-Pressure Pulse, Gear 4 Boundman Spiral Transformation, Dawn & Eclipse!
 */
export function ConquerorImpactOverlay({
  tick,
  label,
  variant,
  onStart,
  onHakiReveal,
}: {
  onStart?: () => void;
  onHakiReveal: () => void;
  tick: number;
  label?: string;
  variant:
    | HakiActivation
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
  const [steel, setSteel] = useState(false);

  const activation =
    variant === "pulse" || variant === "ink" ? HAKI_ACTIVATION_META[variant] : null;
  const duration = activation?.duration ?? (
    variant === "gear5-impact" ? GEAR_ACTIVATION_DURATIONS.gear5 :
    variant === "gear2" || variant === "gear3" || variant === "gear4" || variant === "armament"
      ? GEAR_ACTIVATION_DURATIONS[variant]
      : 320
  );

  useEffect(() => {
    if (!tick || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(false);
      if (tick) onStart?.();
      if (activation) onHakiReveal();
      return;
    }

    // The reveal and cleanup follow the painted frames, even on slow devices.
    setVisible(true);
  }, [tick, variant, activation, onHakiReveal, onStart]);

  useEffect(() => {
    void rehearsePowers(setSteel);
  }, []);

  useEffect(() => {
    if (!visible || !tick) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      onStart?.();
      if (activation) onHakiReveal();
      setVisible(false);
      return;
    }

    const isFluidGearCut =
      variant === "gear2" ||
      variant === "gear3" ||
      variant === "gear4" ||
      variant === "gear5-impact" ||
      variant === "armament";

    let cancelled = false;
    let targets: HakiTargets | null = null;
    const invalidateTargets = () => { targets = null; };
    let revealed = false;
    let rafId = 0;
    let lastDraw = 0;
    let elapsed = 0;
    let lastTick = 0;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let dpr = 1;
    // Positions remain in CSS pixels and the title stays at the screen's native resolution.
    let gear4Pixels = gear4Budget();
    let slowFrames = 0;

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = variant === "gear4"
        ? gear4Dpr(w, h, gear4Pixels)
        : getCanvasDpr(1.75);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      invalidateTargets();
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });

    if (activation) window.addEventListener("scroll", invalidateTargets, { passive: true });

    const isDarkTheme = document.documentElement.dataset.theme === "blackbeard";

    const runLoop = (gearMod: GearVfxModule | null, hakiMod: HakiVfxModule | null) => {
      if (cancelled) return;

      const draw = (now: number) => {
        if (cancelled) return;
        // Gear audio starts here, after the renderer has loaded. Follow real
        // time through dropped frames so the pressure hits stay on the cut.
        if (!lastTick) onStart?.();
        else elapsed += onStart ? now - lastTick : Math.min(MAX_STEP_MS, now - lastTick);
        lastTick = now;
        if (elapsed >= duration) {
          ctx.clearRect(0, 0, w, h);
          if (activation && !revealed) onHakiReveal();
          setVisible(false);
          return;
        }

        if (document.hidden) {
          if (activation && !revealed && elapsed / duration >= activation.reveal) {
            revealed = true;
            onHakiReveal();
          }
          rafId = requestAnimationFrame(draw);
          return;
        }

        if (activation && hakiMod) {
          targets ??= hakiMod.measureHakiTargets(w, h);
          const t = elapsed / duration;
          ctx.clearRect(0, 0, w, h);
          ctx.save();
          const render = variant === "pulse" ? hakiMod.renderPulse : hakiMod.renderInk;
          render({ c: ctx, w, h, t, ...targets });
          ctx.restore();
          if (!revealed && t >= activation.reveal) {
            revealed = true;
            onHakiReveal();
            // Re-sample the cards once their extra details have changed the grid.
            invalidateTargets();
          }
          rafId = requestAnimationFrame(draw);
          return;
        }

        const shouldDraw = isFluidGearCut ? true : now - lastDraw >= 36 || lastDraw === 0;

        if (shouldDraw) {
          // Step down once during sustained jank. Ignore isolated startup delays
          // and avoid resizing in the middle of the final smoke burst.
          if (variant === "gear4" && lastDraw && elapsed < duration * 0.65) {
            slowFrames = now - lastDraw > 30 ? slowFrames + 1 : 0;
            if (slowFrames === 3 && canvas.width * canvas.height > 130_000) {
              gear4Pixels = 128_000;
              resize();
            }
          }
          lastDraw = now;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);

          if (variant === "gear5-impact" && gearMod) {
            gearMod.renderGear5ImpactFrame(ctx, w, h, elapsed, duration);
            rafId = requestAnimationFrame(draw);
            return;
          }

          if (variant === "gear2" && gearMod) {
            gearMod.renderGear2SteamFrame(ctx, w, h, elapsed, duration);
            rafId = requestAnimationFrame(draw);
            return;
          }

          if (variant === "gear3" && gearMod) {
            gearMod.renderGear3BalloonPulseFrame(ctx, w, h, elapsed, duration);
            rafId = requestAnimationFrame(draw);
            return;
          }

          if (variant === "gear4" && gearMod) {
            gearMod.renderGear4TransformationFrame(ctx, w, h, elapsed, duration, dpr);
            rafId = requestAnimationFrame(draw);
            return;
          }

          if (variant === "armament" && gearMod) {
            gearMod.renderArmamentSweepFrame(ctx, w, h, elapsed, duration, isDarkTheme);
            rafId = requestAnimationFrame(draw);
            return;
          }

          const progress = elapsed / duration;
          const scale = progress < 0.7 ? 1 : Math.max(0.15, 1 - (progress - 0.7) / 0.3);
          const cx = w / 2;
          const cy = h / 2;
          const maxR = Math.hypot(w, h) * 0.65;

          if (variant === "observation") {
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
    };

    if (activation) {
      if (hakiVfxCache) {
        runLoop(null, hakiVfxCache);
      } else {
        loadHakiVfx()
          .then((mod) => runLoop(null, mod))
          .catch(() => {
            if (!cancelled) {
              onHakiReveal();
              setVisible(false);
            }
          });
      }
    } else if (isFluidGearCut) {
      if (gearVfxCache) {
        runLoop(gearVfxCache, null);
      } else {
        loadGearVfx()
          .then((mod) => runLoop(mod, null))
          .catch(() => {
            if (!cancelled) {
              onStart?.();
              setVisible(false);
            }
          });
      }
    } else {
      runLoop(null, null);
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", invalidateTargets);
    };
  }, [visible, variant, tick, activation, duration, onHakiReveal, onStart]);

  if (!visible) return steel ? <SteelRehearsal /> : null;

  const showCenterLabel =
    Boolean(label) &&
    variant !== "armament" &&
    variant !== "observation";

  const labelClassName =
    variant === "gear2"
      ? "gear2-sfx-stamp op-sfx-stamp absolute text-4xl sm:text-6xl"
      : variant === "gear3"
      ? "gear3-sfx-stamp op-sfx-stamp absolute text-4xl sm:text-6xl"
      : variant === "gear4"
      ? "gear4-sfx-stamp op-sfx-stamp absolute text-4xl sm:text-6xl"
      : variant === "gear5-impact"
      ? "gear5-sfx-stamp op-sfx-stamp absolute text-4xl sm:text-6xl"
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
 * A scrap of Armament steel, too faint to see. The GPU compiles its shaders the first time it
 * draws the shine, which cost a visible hitch when that was the reveal itself. It has to be
 * on screen and above zero opacity, or the browser never draws it.
 */
const SteelRehearsal = () => (
  <div aria-hidden="true" className="pointer-events-none fixed bottom-0 left-0 z-[999] h-24 w-40 opacity-[0.004]">
    <div className="haki-armament-surface relative h-full w-full rounded-xl border-[3px]">
      <ArmamentShineOverlay variant="hero" />
      <div className="haki-armament-photo-frame absolute inset-6 overflow-hidden rounded-lg border-[3px]">
        <ArmamentShineOverlay variant="photo" />
      </div>
    </div>
  </div>
);

/**
 * Upgraded Busoshoku Koka (Armament Haki) Metallic Obsidian + Ryuo Aura Overlay
 * Two-layer design:
 *  1) Backdrop static diagonal anime lacquer reflections (behind card text)
 *  2) Foreground sweeping dual chrome-and-gold glare + pulsing Ryuo rim + anime steel star-glints
 */
export const ArmamentShineOverlay = React.memo(function ArmamentShineOverlay({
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
});

/**
 * V5 OBSERVATION HAKI (Surface Perimeter Overlay — NO duplicate misaligned reticle!)
 * The single pixel-accurate dead-center X-Ray Inversion Lens is rendered globally by GlobalObservationCursor.
 */
export const ObservationFutureSightOverlay = React.memo(function ObservationFutureSightOverlay({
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
});

/**
 * V5 PIXEL-ACCURATE GLOBAL OBSERVATION HAKI X-RAY LENS!
 * - Fixed alignment bug: anchors a 0x0 container at (0,0) and updates `translate3d(clientX, clientY, 0)`
 *   directly via DOM ref (zero Tailwind `-translate-x-1/2` double-offset, zero lag!).
 * - Bullseye center dot is pinned mathematically at (0,0) = DEAD CENTER on your real cursor tip!
 * - Circular 156px X-Ray Lens uses `backdrop-filter: invert(1) hue-rotate(180deg)` so hovering in
 *   Light Mode literally reveals Dark Mode X-Ray inside the circle, and hovering in Dark Mode reveals Light Mode!
 */
export const GlobalObservationCursor = React.memo(function GlobalObservationCursor({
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
    let rafId = 0;
    let nextX = -300;
    let nextY = -300;

    const flush = () => {
      rafId = 0;
      const node = anchorRef.current;
      if (!node) return;
      node.style.transform = `translate3d(${nextX}px, ${nextY}px, 0)`;
      if (!shown) {
        shown = true;
        node.style.opacity = "1";
      }
    };

    const onMove = (e: MouseEvent) => {
      nextX = e.clientX;
      nextY = e.clientY;
      if (!rafId) rafId = requestAnimationFrame(flush);
    };
    const onLeave = () => {
      shown = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (anchorRef.current) anchorRef.current.style.opacity = "0";
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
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
});
