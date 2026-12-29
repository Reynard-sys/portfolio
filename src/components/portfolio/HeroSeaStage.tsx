"use client";

import { calm } from "@/lib/calm";
import { useEffect, useRef, useState } from "react";
import { curtained, onCurtain, useStage } from "@/lib/stages";

const NOOP = () => {};

/**
 * Hero / footer backdrop: the Going Merry under sail on a live Grand Line sea.
 * In hero mode it builds behind the loading screen; in lazy footer mode it mounts
 * smoothly over the still fallback once the visitor scrolls near the footer.
 */
export function HeroSeaStage({
  isDark,
  framing = "hero",
  lazy = false,
}: {
  isDark: boolean;
  framing?: "hero" | "footer";
  lazy?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const isDarkRef = useRef(isDark);
  const wakeRef = useRef<(() => void) | null>(null);
  const stage = useStage(hostRef, !lazy);
  const [lazyNear, setLazyNear] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!lazy) return;
    const host = hostRef.current;
    if (!host) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setLazyNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "420px 0px" }
    );
    io.observe(host);
    return () => io.disconnect();
  }, [lazy]);

  const near = lazy ? lazyNear : stage.near;
  const settled = lazy ? NOOP : stage.settled;

  useEffect(() => {
    isDarkRef.current = isDark;
    wakeRef.current?.();
  }, [isDark]);

  useEffect(() => {
    const host = hostRef.current;
    if (!near || !host) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    Promise.all([import("./heroSeaScene"), calm()])
      .then(([{ mountHeroSea }]) => {
        if (cancelled) return;
        const scene = mountHeroSea(host, {
          framing,
          isDark: () => isDarkRef.current,
          onReady: () => {
            setReady(true);
            settled();
          },
        });
        if (!scene) return settled();
        wakeRef.current = scene.wake;
        const lifted = onCurtain(() => !curtained() && scene.wake());
        stop = () => {
          lifted();
          scene.dispose();
        };
      })
      // The CSS sky / still image underneath is a complete fallback
      .catch(settled);
    return () => {
      cancelled = true;
      wakeRef.current = null;
      stop?.();
      setReady(false);
    };
  }, [framing, lazy, near, settled]);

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
