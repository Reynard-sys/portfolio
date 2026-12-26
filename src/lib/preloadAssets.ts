"use client";

import { useEffect, useState } from "react";
import { preloadSiteLofi } from "@/lib/siteAudio";
import { whenStagesReady } from "@/lib/stages";

/** The longest anyone waits for the 3D stages; past this they finish behind the page. */
const STAGES_MS = 8000;

// Only eagerly preload the portrait on the landing page;
// alternate Haki & Gear 5 portrait variants load lazily on demand when toggled.
const CRITICAL_IMAGES = [
  "/images/portrait-default.webp",
];

function preloadImage(src: string, timeoutMs = 2400): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }
    const img = new Image();
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().then(finish).catch(finish);
      } else {
        finish();
      }
    };
    img.onerror = finish;
    img.src = src;
  });
}

function waitForFonts(timeoutMs = 1800): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) {
    return Promise.resolve();
  }
  return Promise.race([
    document.fonts.ready.then(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}

function waitForSakuga(timeoutMs = 1800): Promise<void> {
  if (typeof window === "undefined" || !("customElements" in window)) {
    return Promise.resolve();
  }
  return Promise.race([
    Promise.all([
      customElements.whenDefined("sakuga-button"),
      customElements.whenDefined("sakuga-tooltip"),
    ]).then(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}

export interface PreloadState {
  progress: number;
  statusLabel: string;
  assetsReady: boolean;
  complete: boolean;
}

/**
 * Preloads critical fonts, images, and Sakuga custom elements while driving
 * a smooth anime-surging 0 -> 1 progress curve so the site opens buttery-smooth
 * with zero layout jank or missing assets.
 */
export function useAssetPreloader(
  runKey: number,
  options?: { minDurationMs?: number; enabled?: boolean }
): PreloadState {
  const minDurationMs = options?.minDurationMs ?? 2150;
  const enabled = options?.enabled ?? true;

  const [state, setState] = useState<PreloadState>({
    progress: 0,
    statusLabel: "Charting Grand Line fonts...",
    assetsReady: false,
    complete: !enabled,
  });

  useEffect(() => {
    if (!enabled) {
      setState({
        progress: 1,
        statusLabel: "Ready to set sail!",
        assetsReady: true,
        complete: true,
      });
      return;
    }

    let cancelled = false;
    let rafId = 0;

    // Track real asset completion fractions (fonts + images + sakuga + 3D stages)
    const totalTasks = CRITICAL_IMAGES.length + 3;
    let doneTasks = 0;
    let allAssetsResolved = false;

    const markTask = () => {
      doneTasks = Math.min(totalTasks, doneTasks + 1);
      if (doneTasks >= totalTasks) {
        allAssetsResolved = true;
      }
    };

    waitForFonts().then(markTask);
    waitForSakuga().then(markTask);
    // Fonts first: they move the layout the stages are framed against
    waitForFonts().then(() => whenStagesReady(STAGES_MS)).then(markTask);
    // Warm up the site BGM immediately so music starts right during the intro
    void preloadSiteLofi();
    for (const src of CRITICAL_IMAGES) {
      preloadImage(src).then(markTask);
    }

    const startTime = performance.now();
    let lastProgress = -1;
    let lastLabel = "";
    let lastReady = false;
    let lastEmitAt = 0;

    const tick = (now: number) => {
      if (cancelled) return;
      if (document.hidden) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const elapsed = now - startTime;
      const timeFrac = Math.min(1, elapsed / minDurationMs);

      // Anime surge curve: starts lively, surges through the middle, then hits 100% cleanly
      const surge =
        timeFrac +
        0.045 * Math.sin(timeFrac * Math.PI * 3) * (1 - timeFrac * 0.5);
      const paced = Math.max(0, Math.min(1, surge));

      const realFrac = doneTasks / totalTasks;
      // Never outrun real assets past 92% until everything is genuinely loaded & decoded
      const ceiling = allAssetsResolved ? 1 : Math.min(0.92, 0.4 + realFrac * 0.52);
      const displayP = Math.min(ceiling, paced);

      const statusLabel =
        displayP < 0.28
          ? "Charting Grand Line fonts..."
          : displayP < 0.58
          ? "Rigging the Going Merry..."
          : displayP < 0.88
          ? "Raising the arcade and Log Pose..."
          : allAssetsResolved && displayP >= 0.995
          ? "Drums of Liberation ready!"
          : "Hoisting the sails...";

      const complete = allAssetsResolved && timeFrac >= 1;
      const nextProgress = complete ? 1 : displayP;

      const enoughDelta =
        Math.abs(nextProgress - lastProgress) >= 0.05 && now - lastEmitAt >= 48;

      if (
        complete ||
        enoughDelta ||
        statusLabel !== lastLabel ||
        allAssetsResolved !== lastReady
      ) {
        lastProgress = nextProgress;
        lastLabel = statusLabel;
        lastReady = allAssetsResolved;
        lastEmitAt = now;
        setState({
          progress: nextProgress,
          statusLabel,
          assetsReady: allAssetsResolved,
          complete,
        });
      }

      if (!complete) {
        rafId = requestAnimationFrame(tick);
      }
    };

    setState({
      progress: 0,
      statusLabel: "Charting Grand Line fonts...",
      assetsReady: false,
      complete: false,
    });
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [runKey, minDurationMs, enabled]);

  return state;
}
