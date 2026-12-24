"use client";

import { useEffect } from "react";

const MAX_DEG = 5;

/**
 * Leans any `[data-relief-tilt]` prop toward the mouse. One delegated listener
 * writes --relief-x / --relief-y / --relief-deg; globals.css does the rest.
 * Runs only at Gear 0, so the Gear and Haki choreography keeps full control of
 * the same elements, and never for touch or reduced motion.
 */
export function useReliefTilt(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const fine = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)"
    );
    let active: HTMLElement | null = null;
    let raf = 0;
    let x = 0;
    let y = 0;

    const release = () => {
      active?.style.setProperty("--relief-deg", "0deg");
      active?.removeAttribute("data-relief-live");
      active = null;
    };
    const apply = () => {
      raf = 0;
      if (!active) return;
      const r = active.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = Math.max(-1, Math.min(1, ((x - r.left) / r.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((y - r.top) / r.height) * 2 - 1));
      active.style.setProperty("--relief-x", (-ny).toFixed(3));
      active.style.setProperty("--relief-y", (nx + 0.0001).toFixed(4));
      active.style.setProperty(
        "--relief-deg",
        `${(Math.min(1, Math.hypot(nx, ny)) * MAX_DEG).toFixed(2)}deg`
      );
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
        active?.setAttribute("data-relief-live", "");
      }
      if (!active) return;
      x = e.clientX;
      y = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", release);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", release);
      cancelAnimationFrame(raf);
      release();
    };
  }, [enabled]);
}
