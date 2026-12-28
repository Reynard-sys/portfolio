"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { stageMargin } from "./calm";
import { getDetailTier } from "./perfProfile";

/**
 * One register of every 3D stage on the page, so the loading screen and the sea
 * crossing can stay up until the stages behind them have drawn a finished frame.
 */
const building = new Set<object>();
const listeners = new Set<() => void>();
let quietSince = 0;

const changed = () => {
  quietSince = performance.now();
  listeners.forEach((fn) => fn());
};

/** True while any stage is still being built, when slow frames say nothing about the device. */
export const stagesBusy = () => building.size > 0 || performance.now() - quietSince < 1200;

/** Resolves once every stage has drawn, or after `maxMs` so nobody is kept waiting on one. */
export function whenStagesReady(maxMs: number, quietMs = 180): Promise<void> {
  return new Promise((resolve) => {
    const began = performance.now();
    let timer = 0;
    const check = () => {
      window.clearTimeout(timer);
      const now = performance.now();
      const left = maxMs - (now - began);
      // Sections hydrate one after another, so wait for a short lull before calling it done
      const lull = quietMs - (now - Math.max(quietSince, began));
      if (left <= 0 || (building.size === 0 && lull <= 0)) {
        listeners.delete(check);
        resolve();
        return;
      }
      timer = window.setTimeout(check, Math.max(16, building.size ? left : Math.min(left, lull)));
    };
    listeners.add(check);
    check();
  });
}

/**
 * When to build a section's 3D stage. Capable devices build every stage on the page as
 * soon as it opens and keep it, so nobody scrolls into a half-made one. Weak devices
 * build only what is close and let it go again.
 */
export function useStage(
  ref: RefObject<HTMLElement | null>,
  enabled = true
): { near: boolean; settled: () => void } {
  const [near, setNear] = useState(false);
  const token = useRef({});
  const settled = useCallback(() => {
    if (building.delete(token.current)) changed();
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const el = ref.current;
    if (!el) return;
    const key = token.current;
    const begin = () => {
      building.add(key);
      changed();
    };
    if (getDetailTier() !== "low") {
      begin();
      setNear(true);
      return settled;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        const close = Boolean(entry?.isIntersecting);
        if (close && entry!.boundingClientRect.top < innerHeight) begin();
        else if (!close) settled();
        setNear(close);
      },
      { rootMargin: stageMargin(true) }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      settled();
    };
  }, [enabled, ref, settled]);

  return { near, settled };
}

/** True while the loading screen hides the page completely and its own animation needs the GPU. */
export const curtained = () => document.documentElement.dataset.introPerf === "true" && document.documentElement.dataset.introOpaque === "true";

/** Calls back when the loading screen starts to lift. */
export function onCurtain(fn: () => void): () => void {
  const watch = new MutationObserver(fn);
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-intro-opaque"] });
  return () => watch.disconnect();
}
