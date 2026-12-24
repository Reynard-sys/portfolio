"use client";

import React, { useEffect, useRef } from "react";
import type { GearLevel } from "./portfolioData";
import { getAmbientFrameIntervalMs, getCanvasDpr } from "@/lib/perfProfile";

const GEAR2_HOVER_SELECTOR =
  ".rubber-card, .bento-tile, .poneglyph-slab, .poster-swing, .logbook-row, .rubber-pill, .sea-island-gear, .manga-panel-interactive";

const GEAR4_HOVER_SELECTOR =
  ".rubber-card, .bento-tile, .poneglyph-slab, .poster-swing, .rubber-pill, .sea-island-gear";

// Gear 4 hover timing guards: hover-intent dwell + per-container re-trigger cooldown
const G4_TRIGGER_DELAY_MS = 85;
const G4_CONTAINER_COOLDOWN_MS = 520;
const G4_EDGE_HYSTERESIS_PX = 5;

interface SmokeEmitter {
  el: HTMLElement;
  hovered: boolean;
  intensity: number;
  seed: number;
  isCompact: boolean;
  isIsland: boolean;
  borderRadius: number;
  rect: DOMRect | null;
}

interface Gear4HoverEntry {
  active: boolean;
  restingRect: DOMRect;
  enterTimer: number | null;
  cooldownUntil: number;
}

// Pre-allocated scratch buffers for zero-GC wavy smoke ribbon tracing
const PLUME_STEPS = 12;
const plumeLX = new Float32Array(PLUME_STEPS + 1);
const plumeLY = new Float32Array(PLUME_STEPS + 1);
const plumeRX = new Float32Array(PLUME_STEPS + 1);
const plumeRY = new Float32Array(PLUME_STEPS + 1);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function pointInRect(x: number, y: number, r: DOMRect, pad = 0): boolean {
  return (
    x >= r.left - pad &&
    x <= r.right + pad &&
    y >= r.top - pad &&
    y <= r.bottom + pad
  );
}

function appendRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  ccw = false
) {
  const r = Math.max(0, Math.min(radius, w * 0.5, h * 0.5));
  if (!ccw) {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  } else {
    ctx.moveTo(x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.lineTo(x, y + h - r);
    ctx.quadraticCurveTo(x, y + h, x + r, y + h);
    ctx.lineTo(x + w - r, y + h);
    ctx.quadraticCurveTo(x + w, y + h, x + w, y + h - r);
    ctx.lineTo(x + w, y + r);
    ctx.quadraticCurveTo(x + w, y, x + w - r, y);
    ctx.lineTo(x + r, y);
    ctx.closePath();
  }
}

function drawWavySmokeRibbon(
  ctx: CanvasRenderingContext2D,
  xStart: number,
  yStart: number,
  xEnd: number,
  yEnd: number,
  halfWBase: number,
  waveAmp: number,
  waveFreq: number,
  speed: number,
  phase: number,
  elapsedSec: number,
  alpha: number,
  pinkBias: number
) {
  if (alpha <= 0.01) return;

  for (let i = 0; i <= PLUME_STEPS; i++) {
    const s = i / PLUME_STEPS;
    const baseX = xStart + (xEnd - xStart) * s;
    const y = yStart + (yEnd - yStart) * s;

    // Taper smoothly at the bottom base and evaporating tip
    const tipTaper = smoothstep(0, 0.22, s) * smoothstep(1.0, 0.72, s);
    // Upward traveling S-wave + harmonic curl
    const w1 = Math.sin(s * waveFreq - elapsedSec * speed + phase);
    const w2 = Math.sin(s * waveFreq * 1.75 - elapsedSec * speed * 1.28 + phase * 1.6);
    const cx = baseX + (w1 * waveAmp + w2 * waveAmp * 0.35) * (0.35 + s * 0.65);

    // Organic billowing pinch & swell along the plume
    const swellL =
      0.58 + 0.42 * Math.sin(s * 6.4 - elapsedSec * speed * 1.15 + phase + 0.4);
    const swellR =
      0.58 + 0.42 * Math.sin(s * 6.4 - elapsedSec * speed * 1.15 + phase + 1.55);

    const spread = 0.8 + s * 0.55;
    plumeLX[i] = cx - halfWBase * swellL * spread * tipTaper;
    plumeLY[i] = y;
    plumeRX[i] = cx + halfWBase * swellR * spread * tipTaper;
    plumeRY[i] = y;
  }

  // Pass 1: Soft rosy-pink / luminous-white outer steam halo
  const haloExpand = 1.48;
  ctx.beginPath();
  for (let i = 0; i <= PLUME_STEPS; i++) {
    const cx = (plumeLX[i] + plumeRX[i]) * 0.5;
    const lx = cx - (cx - plumeLX[i]) * haloExpand;
    const ly = plumeLY[i];
    if (i === 0) ctx.moveTo(lx, ly);
    else {
      const pcx = (plumeLX[i - 1] + plumeRX[i - 1]) * 0.5;
      const plx = pcx - (pcx - plumeLX[i - 1]) * haloExpand;
      ctx.quadraticCurveTo(
        plx,
        plumeLY[i - 1],
        (plx + lx) * 0.5,
        (plumeLY[i - 1] + ly) * 0.5
      );
    }
  }
  for (let i = PLUME_STEPS; i >= 0; i--) {
    const cx = (plumeLX[i] + plumeRX[i]) * 0.5;
    const rx = cx + (plumeRX[i] - cx) * haloExpand;
    const ry = plumeRY[i];
    if (i === PLUME_STEPS) ctx.lineTo(rx, ry);
    else {
      const ncx = (plumeLX[i + 1] + plumeRX[i + 1]) * 0.5;
      const nrx = ncx + (plumeRX[i + 1] - ncx) * haloExpand;
      ctx.quadraticCurveTo(
        nrx,
        plumeRY[i + 1],
        (nrx + rx) * 0.5,
        (plumeRY[i + 1] + ry) * 0.5
      );
    }
  }
  ctx.closePath();

  const haloGrad = ctx.createLinearGradient(0, yStart, 0, yEnd);
  haloGrad.addColorStop(
    0,
    `rgba(244, 114, 182, ${(alpha * (0.44 + pinkBias * 0.16)).toFixed(3)})`
  );
  haloGrad.addColorStop(0.48, `rgba(249, 168, 212, ${(alpha * 0.38).toFixed(3)})`);
  haloGrad.addColorStop(1, `rgba(232, 240, 254, ${(alpha * 0.16).toFixed(3)})`);
  ctx.fillStyle = haloGrad;
  ctx.fill();

  // Pass 2: Silky white anime steam ribbon core
  ctx.beginPath();
  ctx.moveTo(plumeLX[0], plumeLY[0]);
  for (let i = 1; i <= PLUME_STEPS; i++) {
    const mx = (plumeLX[i - 1] + plumeLX[i]) * 0.5;
    const my = (plumeLY[i - 1] + plumeLY[i]) * 0.5;
    ctx.quadraticCurveTo(plumeLX[i - 1], plumeLY[i - 1], mx, my);
  }
  ctx.lineTo(plumeLX[PLUME_STEPS], plumeLY[PLUME_STEPS]);
  ctx.lineTo(plumeRX[PLUME_STEPS], plumeRY[PLUME_STEPS]);
  for (let i = PLUME_STEPS - 1; i >= 0; i--) {
    const mx = (plumeRX[i + 1] + plumeRX[i]) * 0.5;
    const my = (plumeRY[i + 1] + plumeRY[i]) * 0.5;
    ctx.quadraticCurveTo(plumeRX[i + 1], plumeRY[i + 1], mx, my);
  }
  ctx.lineTo(plumeRX[0], plumeRY[0]);
  ctx.closePath();

  const coreGrad = ctx.createLinearGradient(0, yStart, 0, yEnd);
  coreGrad.addColorStop(0, `rgba(255, 232, 243, ${(alpha * 0.82).toFixed(3)})`);
  coreGrad.addColorStop(0.38, `rgba(255, 255, 255, ${(alpha * 0.92).toFixed(3)})`);
  coreGrad.addColorStop(0.82, `rgba(241, 247, 255, ${(alpha * 0.64).toFixed(3)})`);
  coreGrad.addColorStop(1, `rgba(255, 255, 255, ${(alpha * 0.14).toFixed(3)})`);
  ctx.fillStyle = coreGrad;
  ctx.fill();
}

function drawContainerGear2Smoke(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  emitter: SmokeEmitter,
  elapsedSec: number
) {
  const rect = (emitter.rect ??= emitter.el.getBoundingClientRect());
  if (
    rect.width <= 2 ||
    rect.height <= 2 ||
    rect.bottom < -90 ||
    rect.top > vh + 90 ||
    rect.right < -90 ||
    rect.left > vw + 90
  ) {
    return;
  }

  const env = smoothstep(0, 1, emitter.intensity);
  if (env <= 0.008) return;

  const compact = emitter.isCompact || rect.height < 64 || rect.width < 130;
  const topRise = compact ? 30 : Math.min(72, Math.max(46, rect.height * 0.24));
  const sideOffset = compact ? 5 : 9;
  const halfWBase = compact ? 7.5 : 14.5;
  const waveAmp = compact ? 7 : 14;

  ctx.save();

  // Clip out the container's interior (leaving a 3px rim overlap) so text & buttons inside stay 100% legible
  if (!emitter.isIsland) {
    const computedRadius = emitter.borderRadius || (compact ? 14 : 20);
    ctx.beginPath();
    ctx.rect(-120, -120, vw + 240, vh + 240);
    appendRoundedRectPath(
      ctx,
      rect.left + 3,
      rect.top + 3,
      Math.max(0, rect.width - 6),
      Math.max(0, rect.height - 6),
      Math.max(0, computedRadius - 2),
      true
    );
    ctx.clip("evenodd");
  }

  const s = emitter.seed;

  // 1. Soft light-pink steam aura hugging the container perimeter
  if (!emitter.isIsland) {
    const auraPad = compact ? 10 : 18;
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const rad = Math.hypot(rect.width, rect.height) * 0.56 + auraPad;
    const aura = ctx.createRadialGradient(cx, cy, Math.min(rect.width, rect.height) * 0.3, cx, cy, rad);
    aura.addColorStop(0, `rgba(249, 168, 212, ${(0.22 * env).toFixed(3)})`);
    aura.addColorStop(0.65, `rgba(251, 207, 232, ${(0.18 * env).toFixed(3)})`);
    aura.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(
      rect.left - auraPad - 12,
      rect.top - auraPad - 12,
      rect.width + (auraPad + 12) * 2,
      rect.height + (auraPad + 12) * 2
    );
  }

  // 2. Left & right flank plumes rising smoothly from bottom corners past the top corners
  const flankPairs = compact ? 1 : 2;
  for (let i = 0; i < flankPairs; i++) {
    const fracY = i === 0 ? 0.94 : 0.62;
    const startY = rect.top + rect.height * fracY;
    const endY = rect.top - topRise * (i === 0 ? 0.72 : 0.95);
    const outDrift = (compact ? 7 : 15) + i * 5;

    // Left flank
    drawWavySmokeRibbon(
      ctx,
      rect.left - sideOffset + i * 2,
      startY,
      rect.left - sideOffset - outDrift,
      endY,
      halfWBase * (i === 0 ? 0.95 : 0.8),
      waveAmp * 0.85,
      5.4 + i * 1.1,
      4.4 + i * 0.7,
      s + i * 2.1,
      elapsedSec,
      env * (i === 0 ? 0.82 : 0.68),
      0.55
    );

    // Right flank
    drawWavySmokeRibbon(
      ctx,
      rect.right + sideOffset - i * 2,
      startY,
      rect.right + sideOffset + outDrift,
      endY,
      halfWBase * (i === 0 ? 0.95 : 0.8),
      waveAmp * 0.85,
      5.6 + i * 1.1,
      4.6 + i * 0.65,
      s + 3.4 + i * 2.3,
      elapsedSec,
      env * (i === 0 ? 0.82 : 0.68),
      0.55
    );
  }

  // 3. Top-edge flowing steam columns rising and undulating upward
  const topPlumeCount = compact
    ? Math.max(2, Math.min(4, Math.round(rect.width / 55)))
    : Math.max(3, Math.min(6, Math.round(rect.width / 72)));

  for (let i = 0; i < topPlumeCount; i++) {
    const t = (i + 0.5) / topPlumeCount;
    const px = rect.left + rect.width * (0.1 + t * 0.8);
    const swayDrift = (t - 0.5) * (compact ? 12 : 26);
    const plumeHeight = topRise * (0.78 + ((i + Math.floor(s)) % 3) * 0.16);
    drawWavySmokeRibbon(
      ctx,
      px,
      rect.top + 4,
      px + swayDrift,
      rect.top - plumeHeight,
      halfWBase * (0.85 + (i % 2) * 0.22),
      waveAmp,
      4.8 + (i % 3) * 0.9,
      4.9 + (i % 3) * 0.65,
      s + i * 1.73,
      elapsedSec,
      env * 0.84,
      0.4
    );
  }

  // 4. Bottom-edge outward curling steam puffs so smoke surrounds the full frame
  if (!compact) {
    const bottomCount = Math.max(2, Math.min(4, Math.round(rect.width / 120)));
    for (let i = 0; i < bottomCount; i++) {
      const t = (i + 0.5) / bottomCount;
      const bx = rect.left + rect.width * (0.14 + t * 0.72);
      const driftX = (t - 0.5) * 34;
      drawWavySmokeRibbon(
        ctx,
        bx,
        rect.bottom + 8,
        bx + driftX,
        rect.bottom - 18,
        halfWBase * 0.82,
        waveAmp * 0.65,
        4.2,
        4.2,
        s + 5.1 + i * 1.9,
        elapsedSec,
        env * 0.58,
        0.7
      );
    }
  }

  // 5. Crisp rising vapor filaments curling upward around the sides & top
  ctx.lineCap = "round";
  const wispCount = compact ? 4 : 7;
  for (let k = 0; k < wispCount; k++) {
    const side = k % 3; // 0 = left, 1 = right, 2 = top
    const cycle = (elapsedSec * (1.25 + (k % 3) * 0.28) + s * 0.37 + k * 0.41) % 1;
    const wispFade = Math.sin(cycle * Math.PI) * env;
    if (wispFade <= 0.04) continue;

    let x0 = rect.left;
    let y0 = rect.top;
    if (side === 0) {
      x0 = rect.left - (compact ? 6 : 12) - (k % 2) * 6;
      y0 = rect.bottom - cycle * (rect.height + topRise * 0.55);
    } else if (side === 1) {
      x0 = rect.right + (compact ? 6 : 12) + (k % 2) * 6;
      y0 = rect.bottom - cycle * (rect.height + topRise * 0.55);
    } else {
      x0 = rect.left + rect.width * (0.15 + ((k * 0.27) % 0.7));
      y0 = rect.top - cycle * topRise * 0.95;
    }

    const len = compact ? 14 : 24 + (k % 3) * 8;
    const sway = Math.sin(elapsedSec * 7.5 + k * 2.1 + s) * (compact ? 4 : 7);

    ctx.beginPath();
    ctx.moveTo(x0, y0 + len);
    ctx.quadraticCurveTo(x0 + sway, y0 + len * 0.5, x0 - sway * 0.5, y0);
    ctx.strokeStyle =
      k % 2 === 0
        ? `rgba(255, 255, 255, ${(0.72 * wispFade).toFixed(3)})`
        : `rgba(251, 207, 232, ${(0.68 * wispFade).toFixed(3)})`;
    ctx.lineWidth = compact ? 1.8 : 2.5;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Coordinates Gear-specific pointer hover physics & canvas VFX:
 * - Gear 2: Continuous flowing white/pink-halo anime steam plumes around hovered containers (zero movement).
 * - Gear 4: Stationary resting-bounds hover latch with hover-intent delay & per-container cooldown
 *   so placing the cursor near any edge NEVER spams the Boundman bounce animation.
 */
export function GearHoverEffects({ gearMode }: { gearMode: GearLevel }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitProxyRef = useRef<HTMLDivElement | null>(null);

  // Gear 2: Flowing smoke around hovered containers
  useEffect(() => {
    if (gearMode !== 2 || typeof window === "undefined") return;
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!canHover || reduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const emitters = new Map<HTMLElement, SmokeEmitter>();
    let currentTarget: HTMLElement | null = null;
    let rafId = 0;
    let lastTime = 0;
    let lastDrawTime = 0;
    let seedCounter = 1;
    let cw = 0;
    let ch = 0;
    let cdpr = 1;

    const invalidateEmitterRects = () => {
      emitters.forEach((em) => {
        em.rect = null;
      });
    };

    const syncCanvasSize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = getCanvasDpr(1.5);
      invalidateEmitterRects();
      if (w === cw && h === ch && dpr === cdpr) return;
      cw = w;
      ch = h;
      cdpr = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const startLoop = () => {
      if (rafId) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const tick = (now: number) => {
      rafId = 0;
      if (document.hidden) {
        lastTime = now;
        if (emitters.size > 0) rafId = requestAnimationFrame(tick);
        return;
      }
      const minInterval = getAmbientFrameIntervalMs();
      if (minInterval > 0 && now - lastDrawTime < minInterval) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastDrawTime = now;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsedSec = now / 1000;

      ctx.clearRect(0, 0, cw, ch);

      let anyAlive = false;
      emitters.forEach((em, el) => {
        if (!el.isConnected) {
          emitters.delete(el);
          return;
        }
        if (em.hovered) {
          em.intensity = Math.min(1, em.intensity + dt * 7.2);
        } else {
          em.intensity = Math.max(0, em.intensity - dt * 3.8);
        }

        if (em.intensity <= 0.005 && !em.hovered) {
          emitters.delete(el);
          return;
        }

        anyAlive = true;
        drawContainerGear2Smoke(ctx, cw, ch, em, elapsedSec);
      });

      if (anyAlive) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, cw, ch);
      }
    };

    const setHoveredTarget = (next: HTMLElement | null) => {
      if (next === currentTarget) return;
      if (currentTarget) {
        const prev = emitters.get(currentTarget);
        if (prev) prev.hovered = false;
      }
      currentTarget = next;
      if (next) {
        let em = emitters.get(next);
        if (!em) {
          // Prune oldest inactive emitters if map grows past 6
          if (emitters.size >= 6) {
            for (const [k, v] of emitters) {
              if (!v.hovered) {
                emitters.delete(k);
                if (emitters.size < 6) break;
              }
            }
          }
          const isCompact = next.classList.contains("rubber-pill");
          const isIsland = next.classList.contains("sea-island-gear");
          const borderRadius = isIsland
            ? 0
            : parseFloat(window.getComputedStyle(next).borderTopLeftRadius) ||
              (isCompact ? 14 : 20);
          em = {
            el: next,
            hovered: true,
            intensity: 0.05,
            seed: (seedCounter++ * 2.17) % 100,
            isCompact,
            isIsland,
            borderRadius,
            rect: next.getBoundingClientRect(),
          };
          emitters.set(next, em);
        } else {
          em.hovered = true;
          em.rect = next.getBoundingClientRect();
        }
        startLoop();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const target = e.target as Element | null;
      const matched = target?.closest<HTMLElement>(GEAR2_HOVER_SELECTOR) ?? null;
      setHoveredTarget(matched);
    };

    const onPointerOutDoc = () => setHoveredTarget(null);

    syncCanvasSize();
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerOutDoc);
    window.addEventListener("blur", onPointerOutDoc);
    window.addEventListener("resize", syncCanvasSize, { passive: true });
    window.addEventListener("scroll", invalidateEmitterRects, { passive: true });

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerOutDoc);
      window.removeEventListener("blur", onPointerOutDoc);
      window.removeEventListener("resize", syncCanvasSize);
      window.removeEventListener("scroll", invalidateEmitterRects);
      if (rafId) cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, cw, ch);
      emitters.clear();
    };
  }, [gearMode]);

  // Gear 4: Edge-safe Boundman hover controller + invisible resting-bounds hit proxy
  useEffect(() => {
    if (gearMode !== 4 || typeof window === "undefined") return;
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!canHover || reduced) return;

    const hitProxy = hitProxyRef.current;
    const entries = new WeakMap<HTMLElement, Gear4HoverEntry>();
    const activeSet = new Set<HTMLElement>();
    let pendingTarget: HTMLElement | null = null;
    let primaryActiveEl: HTMLElement | null = null;
    let pressedEl: HTMLElement | null = null;
    let syncRafId = 0;
    let syncUntil = 0;
    let lastPointerX = -9999;
    let lastPointerY = -9999;

    const getEntry = (el: HTMLElement): Gear4HoverEntry => {
      let entry = entries.get(el);
      if (!entry) {
        entry = {
          active: false,
          restingRect: new DOMRect(),
          enterTimer: null,
          cooldownUntil: 0,
        };
        entries.set(el, entry);
      }
      return entry;
    };

    const hideHitProxy = () => {
      if (syncRafId) {
        cancelAnimationFrame(syncRafId);
        syncRafId = 0;
      }
      if (!hitProxy) return;
      hitProxy.style.display = "none";
      hitProxy.style.pointerEvents = "none";
    };

    const syncHitProxyPointerEvents = () => {
      if (!hitProxy || !primaryActiveEl || !primaryActiveEl.isConnected) return;
      if (hitProxy.style.display === "none") return;

      // Keep proxy interactive while pointer is pressed so click/mouseup never drops
      if (pressedEl === primaryActiveEl) {
        hitProxy.style.pointerEvents = "auto";
        return;
      }

      const prevPE = hitProxy.style.pointerEvents;
      hitProxy.style.pointerEvents = "none";
      const under =
        lastPointerX > -9000
          ? document.elementFromPoint(lastPointerX, lastPointerY)
          : null;
      const innerInteractive = under?.closest(
        "a, button, input, select, textarea, [role='button']"
      );

      // Let clicks/hovers directly on inner links/buttons/sliders pass straight through natively
      if (
        innerInteractive &&
        innerInteractive !== primaryActiveEl &&
        primaryActiveEl.contains(innerInteractive)
      ) {
        hitProxy.style.pointerEvents = "none";
      } else {
        hitProxy.style.pointerEvents = "auto";
        hitProxy.style.cursor = getComputedStyle(primaryActiveEl).cursor || "pointer";
      }
      void prevPE;
    };

    const startProxySyncWindow = () => {
      syncUntil = performance.now() + 680;
      if (syncRafId) return;
      const step = (now: number) => {
        syncRafId = 0;
        if (!primaryActiveEl || !primaryActiveEl.isConnected) {
          hideHitProxy();
          return;
        }
        syncHitProxyPointerEvents();
        if (now < syncUntil) {
          syncRafId = requestAnimationFrame(step);
        }
      };
      syncRafId = requestAnimationFrame(step);
    };

    const showHitProxyFor = (el: HTMLElement, rect: DOMRect) => {
      primaryActiveEl = el;
      if (!hitProxy) return;
      const z = el.closest("[role='dialog']")
        ? "95"
        : el.closest("header, aside")
        ? "45"
        : "34";
      hitProxy.style.left = `${rect.left}px`;
      hitProxy.style.top = `${rect.top}px`;
      hitProxy.style.width = `${rect.width}px`;
      hitProxy.style.height = `${rect.height}px`;
      hitProxy.style.zIndex = z;
      hitProxy.style.display = "block";
      syncHitProxyPointerEvents();
      startProxySyncWindow();
    };

    const pickNextPrimary = () => {
      let last: HTMLElement | null = null;
      activeSet.forEach((item) => {
        if (item.isConnected) last = item;
      });
      if (last) {
        const entry = entries.get(last);
        if (entry) {
          showHitProxyFor(last, entry.restingRect);
          return;
        }
      }
      primaryActiveEl = null;
      hideHitProxy();
    };

    const cancelPending = (onlyIfNotEl?: HTMLElement | null) => {
      if (!pendingTarget || pendingTarget === onlyIfNotEl) return;
      const entry = entries.get(pendingTarget);
      if (entry && entry.enterTimer !== null) {
        window.clearTimeout(entry.enterTimer);
        entry.enterTimer = null;
      }
      pendingTarget = null;
    };

    const deactivate = (el: HTMLElement, cooldownMs = G4_CONTAINER_COOLDOWN_MS) => {
      const entry = entries.get(el);
      if (entry) {
        if (entry.enterTimer !== null) {
          window.clearTimeout(entry.enterTimer);
          entry.enterTimer = null;
        }
        entry.active = false;
        entry.cooldownUntil = performance.now() + cooldownMs;
      }
      delete el.dataset.g4Hover;
      delete el.dataset.g4Pressed;
      if (pressedEl === el) pressedEl = null;
      activeSet.delete(el);
      if (primaryActiveEl === el) {
        pickNextPrimary();
      }
    };

    const clearAll = (cooldownMs = 0) => {
      cancelPending();
      Array.from(activeSet).forEach((el) => deactivate(el, cooldownMs));
      primaryActiveEl = null;
      pressedEl = null;
      hideHitProxy();
    };

    const scheduleActivate = (el: HTMLElement) => {
      const entry = getEntry(el);
      if (entry.active || entry.enterTimer !== null) return;

      cancelPending(el);
      pendingTarget = el;

      const now = performance.now();
      const waitMs = Math.max(G4_TRIGGER_DELAY_MS, entry.cooldownUntil - now);

      entry.enterTimer = window.setTimeout(() => {
        entry.enterTimer = null;
        if (pendingTarget === el) pendingTarget = null;
        if (!el.isConnected) return;

        // Verify pointer is still inside the container's resting rect at trigger time
        const rect = el.getBoundingClientRect();
        if (!pointInRect(lastPointerX, lastPointerY, rect, 1)) return;

        entry.restingRect = rect;
        entry.active = true;
        el.dataset.g4Hover = "on";
        activeSet.add(el);
        showHitProxyFor(el, rect);
      }, waitMs);
    };

    const onPointerMove = (e: PointerEvent) => {
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;

      // 1. Keep active containers latched against their stationary resting bounds
      //    so Boundman's deep squash/stretch NEVER drops hover near an edge!
      activeSet.forEach((el) => {
        if (!el.isConnected) {
          deactivate(el, 0);
          return;
        }
        const entry = entries.get(el);
        if (
          !entry ||
          !pointInRect(lastPointerX, lastPointerY, entry.restingRect, G4_EDGE_HYSTERESIS_PX)
        ) {
          deactivate(el);
        }
      });

      syncHitProxyPointerEvents();

      // 2. Check if pointer is over a new Gear 4 container
      let target = e.target as Element | null;
      if (hitProxy && target === hitProxy) {
        // Probe beneath hitProxy only if needed; primaryActiveEl is already active
        if (primaryActiveEl) return;
        hitProxy.style.pointerEvents = "none";
        target = document.elementFromPoint(e.clientX, e.clientY);
        syncHitProxyPointerEvents();
      }
      const matched = target?.closest<HTMLElement>(GEAR4_HOVER_SELECTOR) ?? null;

      if (!matched) {
        cancelPending();
        return;
      }

      const matchedEntry = entries.get(matched);
      if (matchedEntry?.active) {
        cancelPending();
        return;
      }

      scheduleActivate(matched);
    };

    const onHitProxyPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || !primaryActiveEl || !primaryActiveEl.isConnected) return;
      pressedEl = primaryActiveEl;
      primaryActiveEl.dataset.g4Pressed = "on";
    };

    const onHitProxyClick = (e: MouseEvent) => {
      const targetEl = primaryActiveEl;
      if (!targetEl || !targetEl.isConnected) {
        hideHitProxy();
        return;
      }

      // Probe real element under cursor before hiding & deactivating
      if (hitProxy) hitProxy.style.pointerEvents = "none";
      const realUnder = document.elementFromPoint(e.clientX, e.clientY);
      const innerInteractive = realUnder?.closest<HTMLElement>(
        "a, button, input, select, textarea, [role='button']"
      );

      // Deactivate BEFORE dispatching click so releasing never restarts g4-boundman-coil
      deactivate(targetEl, G4_CONTAINER_COOLDOWN_MS);

      if (innerInteractive && innerInteractive !== targetEl && targetEl.contains(innerInteractive)) {
        innerInteractive.click();
      } else {
        targetEl.click();
      }
    };

    const onWindowPointerDownCapture = (e: PointerEvent) => {
      if (hitProxy && e.target === hitProxy) return;
      const target = e.target as Element | null;
      const matched = target?.closest<HTMLElement>(GEAR4_HOVER_SELECTOR) ?? null;
      if (!matched) return;

      // Prevent delayed bounce right after clicking during dwell window
      if (pendingTarget === matched) {
        cancelPending();
        getEntry(matched).cooldownUntil = performance.now() + G4_CONTAINER_COOLDOWN_MS;
      }

      const entry = entries.get(matched);
      if (entry?.active) {
        const innerInteractive = target?.closest(
          "a, button, input, select, textarea, [role='button']"
        );
        if (!innerInteractive || innerInteractive === matched) {
          pressedEl = matched;
          matched.dataset.g4Pressed = "on";
        }
      }
    };

    const onWindowPointerUpOrCancel = () => {
      if (!pressedEl) return;
      const el = pressedEl;
      pressedEl = null;
      delete el.dataset.g4Pressed;
      // Clear active bounce on release AFTER click event fires (macrotask) so click on hitProxy
      // always completes first and mouseup never restarts g4-boundman-coil
      if (entries.get(el)?.active) {
        window.setTimeout(() => {
          if (entries.get(el)?.active) {
            deactivate(el, G4_CONTAINER_COOLDOWN_MS);
          }
        }, 0);
      }
    };

    const onScroll = () => {
      // Resting rects shift on scroll; reset active latches cleanly without long cooldown
      clearAll(140);
    };

    const onWindowLeave = () => {
      clearAll(180);
    };

    hitProxy?.addEventListener("pointerdown", onHitProxyPointerDown);
    hitProxy?.addEventListener("click", onHitProxyClick);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onWindowPointerDownCapture, {
      capture: true,
      passive: true,
    });
    window.addEventListener("pointerup", onWindowPointerUpOrCancel, { passive: true });
    window.addEventListener("pointercancel", onWindowPointerUpOrCancel, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("pointerleave", onWindowLeave);
    window.addEventListener("blur", onWindowLeave);

    return () => {
      hitProxy?.removeEventListener("pointerdown", onHitProxyPointerDown);
      hitProxy?.removeEventListener("click", onHitProxyClick);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onWindowPointerDownCapture, { capture: true });
      window.removeEventListener("pointerup", onWindowPointerUpOrCancel);
      window.removeEventListener("pointercancel", onWindowPointerUpOrCancel);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointerleave", onWindowLeave);
      window.removeEventListener("blur", onWindowLeave);
      clearAll(0);
    };
  }, [gearMode]);

  if (gearMode === 2) {
    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-35 h-screen w-screen"
      />
    );
  }

  if (gearMode === 4) {
    return (
      <div
        ref={hitProxyRef}
        data-g4-hit-proxy="true"
        aria-hidden="true"
        className="fixed hidden bg-transparent select-none"
      />
    );
  }

  return null;
}
