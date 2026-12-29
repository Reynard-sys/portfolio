"use client";

import { calm } from "@/lib/calm";
import { useEffect, useRef, useState } from "react";
import { curtained, onCurtain, useStage } from "@/lib/stages";

/**
 * Hero / footer backdrop: Captain Reynard's customized Fox Ship under sail on
 * a live Grand Line sea.
 */
export function HeroSeaStage({
  isDark,
  framing = "hero",
}: {
  isDark: boolean;
  framing?: "hero" | "footer";
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const isDarkRef = useRef(isDark);
  const wakeRef = useRef<(() => void) | null>(null);
  // The footer is reached at full scroll speed, so a weak device starts on it from further away
  const { near, settled } = useStage(hostRef, framing === "footer" ? "2400px 0px" : undefined);
  const [ready, setReady] = useState(false);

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
  }, [framing, near, settled]);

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
