"use client";

import { getPerfTier } from "@/lib/perfProfile";
import { calm, stageMargin } from "@/lib/calm";
import { memo, useEffect, useRef, useState, type RefObject } from "react";
import type { ArcadeGame } from "./arcadeGames";
import type { WanoArcadeHandle } from "./wanoArcadeScene";

/**
 * Arcade backdrop: loads the 3D scene when the section comes near and frees its
 * WebGL context once it is well off-screen. The CSS sky underneath covers
 * loading and browsers without WebGL.
 */
export const WanoArcadeStage = memo(function WanoArcadeStage({
  games,
  scores,
  index,
  isDark,
  frameRef,
  handleRef,
  onIndex,
  onLaunch,
  onSupport,
}: {
  games: readonly ArcadeGame[];
  scores: readonly number[];
  index: number;
  isDark: boolean;
  /** Empty layout element the locked poster is placed inside. */
  frameRef: RefObject<HTMLElement | null>;
  handleRef: RefObject<WanoArcadeHandle | null>;
  onIndex: (index: number) => void;
  onLaunch: (game: ArcadeGame) => void;
  /** Reports whether posters can be drawn in 3D. */
  onSupport: (supported: boolean) => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const live = useRef({ scores, index, isDark, onIndex, onLaunch, onSupport });
  live.current = { scores, index, isDark, onIndex, onLaunch, onSupport };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const io = new IntersectionObserver(
      (entries) => setNear(Boolean(entries.at(-1)?.isIntersecting)),
      { rootMargin: stageMargin(getPerfTier() === "low") }
    );
    io.observe(host);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    handleRef.current?.wake();
  }, [isDark, handleRef]);
  useEffect(() => {
    handleRef.current?.setScores(scores);
  }, [scores, handleRef]);

  useEffect(() => {
    const host = hostRef.current;
    const frame = frameRef.current;
    if (!near || !host || !frame) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    Promise.all([import("./wanoArcadeScene"), calm()])
      .then(([{ mountWanoArcade }]) => {
        if (cancelled) return;
        const scene = mountWanoArcade(host, frame, {
          games,
          scores: live.current.scores,
          initialIndex: live.current.index,
          isDark: () => live.current.isDark,
          onIndex: (i) => live.current.onIndex(i),
          onLaunch: (game) => live.current.onLaunch(game),
          onReady: () => {
            setReady(true);
            live.current.onSupport(true);
          },
          onLost: () => {
            setReady(false);
            live.current.onSupport(false);
          },
        });
        live.current.onSupport(Boolean(scene));
        if (!scene) return;
        handleRef.current = scene;
        stop = scene.dispose;
      })
      .catch((error) => {
        console.error("Arcade scene failed to start", error);
        host.replaceChildren();
        live.current.onSupport(false);
      });
    return () => {
      cancelled = true;
      handleRef.current = null;
      stop?.();
      setReady(false);
    };
  }, [near, games, frameRef, handleRef]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-ready={ready || undefined}
      className="hero-sea-canvas absolute inset-0 z-0 select-none"
    />
  );
});
