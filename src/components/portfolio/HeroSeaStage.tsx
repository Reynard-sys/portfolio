"use client";

import { calm } from "@/lib/calm";
import { useEffect, useRef, useState } from "react";

/**
 * Hero backdrop: the Going Merry under sail on a live Grand Line sea.
 * three.js loads on demand once the intro has cleared, and the WebGL context is
 * released when the hero is well off-screen so the page never holds too many.
 */
export function HeroSeaStage({ isDark }: { isDark: boolean }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const isDarkRef = useRef(isDark);
  const wakeRef = useRef<(() => void) | null>(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    isDarkRef.current = isDark;
    wakeRef.current?.();
  }, [isDark]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const root = document.documentElement;
    let inRange = false;
    const sync = () => setNear(inRange && root.dataset.introOpaque !== "true");
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        inRange = Boolean(entry?.isIntersecting);
        sync();
      },
      { rootMargin: "300px 0px" }
    );
    io.observe(host);
    const intro = new MutationObserver(sync);
    intro.observe(root, {
      attributes: true,
      attributeFilter: ["data-intro-opaque"],
    });
    return () => {
      io.disconnect();
      intro.disconnect();
    };
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!near || !host) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    Promise.all([import("./heroSeaScene"), calm()])
      .then(([{ mountHeroSea }]) => {
        if (cancelled) return;
        const scene = mountHeroSea(host, {
          isDark: () => isDarkRef.current,
          onReady: () => setReady(true),
        });
        if (!scene) return;
        wakeRef.current = scene.wake;
        stop = scene.dispose;
      })
      // The CSS sky underneath is a complete fallback
      .catch(() => undefined);
    return () => {
      cancelled = true;
      wakeRef.current = null;
      stop?.();
      setReady(false);
    };
  }, [near]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-ready={ready || undefined}
      style={{ contain: "layout style paint" }}
      className="hero-sea-canvas pointer-events-none absolute inset-0 z-0"
    />
  );
}
