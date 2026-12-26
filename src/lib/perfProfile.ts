"use client";

/**
 * Unified device & runtime performance profiler for the portfolio website.
 *
 * Classifies hardware into "high" | "medium" | "low" once per session, stamps
 * `data-perf-tier` on `<html>` for CSS paint adaptations, and lets live WebGL
 * stages downgrade the shared session tier whenever a weak GPU misses frame
 * budgets — keeping potato laptops and budget phones smooth without sacrificing
 * visual fidelity on capable hardware.
 */

export type PerfTier = "high" | "medium" | "low";

const TIER_ORDER: readonly PerfTier[] = ["high", "medium", "low"];

let cachedTier: PerfTier | null = null;
let gpuProbeDone = false;
let initializedDom = false;
const listeners = new Set<(tier: PerfTier) => void>();

function probeWeakGpu(): boolean {
  if (gpuProbeDone || typeof document === "undefined") return false;
  gpuProbeDone = true;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const gl =
      (canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) as WebGL2RenderingContext | null) ||
      (canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false }) as WebGLRenderingContext | null);
    if (!gl) return true;

    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const rendererStr = (
      ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    ) as string | null;

    // Immediately release the probe context so we never hold a WebGL slot.
    gl.getExtension("WEBGL_lose_context")?.loseContext();

    if (!rendererStr) return false;
    const lower = rendererStr.toLowerCase();
    // Software renderers, very old Intel HD/UHD integrated chips, low-end mobile GPUs
    return (
      /swiftshader|llvmpipe|software|microsoft basic|warp|mesa offscreen/.test(lower) ||
      /intel.*hd graphics\s*(2|3|4|5)\d{2}/.test(lower) ||
      /intel.*uhd graphics\s*(600|605|610|615|620)/.test(lower) ||
      /mali-4\d{2}|mali-t[678]\d{2}|mali-g31|mali-g51|mali-g52|adreno.*(3\d{2}|4\d{2}|50\d|51\d|610)|powervr/.test(
        lower
      )
    );
  } catch {
    return false;
  }
}

export function detectInitialPerfTier(): PerfTier {
  if (typeof window === "undefined") return "medium";

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };

  if (nav.connection?.saveData) return "low";
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return "low";

  const cores = nav.hardwareConcurrency ?? 4;
  const mem = nav.deviceMemory ?? 8;
  const isTouch = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const smallViewport = Math.min(window.innerWidth, window.innerHeight) <= 480;

  // Classic potato laptop / budget phone heuristics
  if (cores <= 2 || mem <= 2) return "low";
  if (isTouch && (cores <= 4 || mem <= 4 || smallViewport)) return "low";
  if (probeWeakGpu()) return "low";

  if (isTouch || cores <= 4 || mem <= 4) return "medium";
  return "high";
}

function syncDomAttribute(tier: PerfTier) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.perfTier = tier;
}

export function initPerfProfile(): PerfTier {
  if (!cachedTier) {
    cachedTier = getDetailTier();
  }
  if (!initializedDom) {
    initializedDom = true;
    syncDomAttribute(cachedTier);
  }
  return cachedTier;
}

export function getPerfTier(): PerfTier {
  if (!cachedTier) {
    cachedTier = getDetailTier();
    syncDomAttribute(cachedTier);
  }
  return cachedTier;
}

let detailTier: PerfTier | null = null;

/**
 * What the hardware can hold, fixed for the visit. Shapes and materials are built once,
 * so they follow this and never the live tier: a busy moment while the page loads must
 * not leave later stages with low-poly models.
 */
export function getDetailTier(): PerfTier {
  detailTier ??= detectInitialPerfTier();
  return detailTier;
}

export function setSessionPerfTier(tier: PerfTier): void {
  if (cachedTier === tier) return;
  cachedTier = tier;
  syncDomAttribute(tier);
  listeners.forEach((fn) => fn(tier));
}

export function stepDownPerfTier(): PerfTier {
  const current = getPerfTier();
  const idx = TIER_ORDER.indexOf(current);
  const next = TIER_ORDER[Math.min(TIER_ORDER.length - 1, idx + 1)];
  setSessionPerfTier(next);
  return next;
}

export function subscribePerfTier(fn: (tier: PerfTier) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function isLowEndDevice(): boolean {
  return getPerfTier() === "low";
}

export function isCoarsePointerDevice(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(pointer: coarse)").matches ?? false;
}

/**
 * DPR cap for 2D canvases & WebGL stages by performance tier.
 * Keeps text/art crisp on HiDPI screens while preventing 3x-DPR phones from
 * burning 9x the fragment fill rate.
 */
export function getCanvasDpr(maxHigh = 1.75): number {
  if (typeof window === "undefined") return 1;
  const raw = window.devicePixelRatio || 1;
  const tier = getPerfTier();
  if (tier === "low") return Math.min(raw, 1);
  if (tier === "medium") return Math.min(raw, 1.25);
  return Math.min(raw, maxHigh);
}

/**
 * Target frame interval in ms for ambient animations. Interactive drag/input
 * always runs at native refresh rate; ambient idle loops can pace at ~30fps on
 * low-end hardware to cut GPU/CPU heat and battery draw in half.
 */
export function getAmbientFrameIntervalMs(): number {
  const tier = getPerfTier();
  if (tier === "low") return 32; // ~30fps ambient
  return 0; // native vsync
}
