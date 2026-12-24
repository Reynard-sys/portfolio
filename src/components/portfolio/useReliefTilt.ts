"use client";

import { useEffect } from "react";
import { isLowEndDevice } from "@/lib/perfProfile";

const MAX_DEG = 5;

/**
 * Leans any `[data-relief-tilt]` prop toward the mouse. One delegated listener
 * caches the hovered element's bounding box (invalidated on scroll/resize) and
 * writes `style.rotate` directly (zero inherited CSS custom property cascade).
 * Runs only at Gear 0 on capable fine-pointer devices.
 */
export function useReliefTilt(enabled: boolean) {
  useEffect(() => {
    if (!enabled || isLowEndDevice()) return;
    const fine = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)"
    );
    let active: HTMLElement | null = null;
    let activeRect: DOMRect | null = null;
    let raf = 0;
    let x = 0;
    let y = 0;

    const release = () => {
      if (active) {
        active.style.rotate = "";
        active.removeAttribute("data-relief-live");
      }
      active = null;
      activeRect = null;
    };
    const invalidateRect = () => {
      activeRect = null;
    };
    const apply = () => {
      raf = 0;
      if (!active || !active.isConnected) return;
      const r = (activeRect ??= active.getBoundingClientRect());
      if (!r.width || !r.height) return;
      const nx = Math.max(-1, Math.min(1, ((x - r.left) / r.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((y - r.top) / r.height) * 2 - 1));
      const deg = Math.min(1, Math.hypot(nx, ny)) * MAX_DEG;
      active.style.rotate = `${(-ny).toFixed(3)} ${(nx + 0.0001).toFixed(4)} 0 ${deg.toFixed(2)}deg`;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !fine.matches) return;
      const target =
        e.target instanceof Element
          ? e.target.closest<HTMLElement>("[data-relief-tilt]")
          : null;
      if (target !== active) {
        release();
        active = target;
        if (active) {
          activeRect = active.getBoundingClientRect();
          active.setAttribute("data-relief-live", "");
        }
      }
      if (!active) return;
      x = e.clientX;
      y = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", release);
    window.addEventListener("scroll", invalidateRect, { passive: true });
    window.addEventListener("resize", invalidateRect, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", release);
      window.removeEventListener("scroll", invalidateRect);
      window.removeEventListener("resize", invalidateRect);
      cancelAnimationFrame(raf);
      release();
    };
  }, [enabled]);
}
