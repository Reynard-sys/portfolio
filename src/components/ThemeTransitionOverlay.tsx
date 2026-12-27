"use client";

import React, { useEffect, useRef } from "react";
import {
  beginThemeTransitionPerfGuard,
  endThemeTransitionPerfGuard,
  type ThemeMode,
} from "@/lib/theme";
import { playThemeCinema } from "@/lib/fx/themeCinema";
import type { SiteCue } from "@/lib/siteAudio";
import {
  NIKA_CLOUD_FILL_PATH,
  NIKA_FRAME_INK_PATH,
  NIKA_MOON,
  NIKA_SILHOUETTE_PATH,
} from "./NikaMoonSilhouetteData";

interface ThemeTransitionOverlayProps {
  targetTheme: ThemeMode;
  cue?: SiteCue;
  onApplyThemeDom: (mode: ThemeMode) => void;
  onCommitThemeState: (mode: ThemeMode) => void;
  onComplete: (mode: ThemeMode) => void;
}

const WORDS: Record<ThemeMode, string> = { blackbeard: "ZEHAHAHA!!", gear5: "SHI SHI SHI!!" };

/**
 * The stage for the two theme cinematics. Motion lives in `lib/fx`:
 * - To dark: Blackbeard's Kurouzu tears the page into cards and drinks it, then the dark shatters.
 * - To light: four rubber arms crush the page, Nika dances on the moon, and the clouds part.
 */
export const ThemeTransitionOverlay = React.memo(function ThemeTransitionOverlay({
  targetTheme,
  cue,
  onApplyThemeDom,
  onCommitThemeState,
  onComplete,
}: ThemeTransitionOverlayProps) {
  const stageRef = useRef<HTMLCanvasElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const inkRef = useRef<HTMLCanvasElement | null>(null);
  const wordRef = useRef<HTMLDivElement | null>(null);
  const moonRef = useRef<HTMLDivElement | null>(null);
  const nikaRef = useRef<HTMLDivElement | null>(null);
  const light = targetTheme === "gear5";

  useEffect(() => {
    const [stage, host, ink, word] = [stageRef.current, hostRef.current, inkRef.current, wordRef.current];
    if (!stage || !host || !ink || !word) return;
    beginThemeTransitionPerfGuard();
    let completed = false;
    let left = false;
    let stop: (() => void) | undefined;
    // React's development double-run would otherwise use up this canvas's one WebGL context
    queueMicrotask(() => {
      if (left) return;
      stop = playThemeCinema(
        targetTheme,
        { host, stage, ink, word, letters: [...word.children] as HTMLElement[], moon: moonRef.current, nika: nikaRef.current },
        {
          cue,
          applyDom: () => onApplyThemeDom(targetTheme),
          commitState: () => onCommitThemeState(targetTheme),
          done: () => {
            completed = true;
            onComplete(targetTheme);
          },
        }
      );
    });
    return () => {
      left = true;
      stop?.();
      if (!completed) endThemeTransitionPerfGuard(true);
    };
  }, [targetTheme, cue, onApplyThemeDom, onCommitThemeState, onComplete]);

  return (
    <div data-theme-fx="" aria-hidden="true">
      <canvas ref={stageRef} className="theme-fx-stage" />
      <div ref={hostRef} className="theme-fx-host">
        <canvas ref={inkRef} className="absolute inset-0 h-full w-full" />
        {light && (
          <div ref={moonRef} className="theme-fx-moon">
            <svg viewBox="0 0 320 320" fill="none" className="h-full w-full">
              <circle cx={NIKA_MOON.cx} cy={NIKA_MOON.cy + 9} r={NIKA_MOON.r + 4} fill="#1B1136" />
              <circle cx={NIKA_MOON.cx} cy={NIKA_MOON.cy} r={NIKA_MOON.r + 4} fill="#FBBF24" />
              <circle cx={NIKA_MOON.cx} cy={NIKA_MOON.cy} r={NIKA_MOON.r} fill="#FDE9A9" />
              <circle cx={NIKA_MOON.cx - 7} cy={NIKA_MOON.cy - 8} r={NIKA_MOON.r * 0.915} fill="#FFFDF2" />
              <g fill="#FBEFC4">
                <circle cx="226" cy="118" r="13" />
                <circle cx="244" cy="146" r="6" />
                <circle cx="96" cy="222" r="10" />
                <circle cx="118" cy="244" r="5" />
                <circle cx="92" cy="104" r="7" />
                <circle cx="205" cy="246" r="8" />
              </g>
              <path d={NIKA_CLOUD_FILL_PATH} fill="#FFFFFF" fillRule="evenodd" />
              <path d={NIKA_FRAME_INK_PATH} fill="#1B1136" fillRule="evenodd" />
            </svg>
            {/* His own layer, so the leap never repaints the moon. */}
            <div ref={nikaRef} className="theme-fx-nika">
              <svg viewBox="0 0 320 320" fill="none" className="h-full w-full">
                <path d={NIKA_SILHOUETTE_PATH} fill="#0D0819" fillRule="evenodd" />
              </svg>
            </div>
          </div>
        )}
        <div ref={wordRef} className={`theme-fx-word ${light ? "is-dawn" : "is-dusk"}`}>
          {[...WORDS[targetTheme]].map((letter, i) => (
            <span key={i} data-letter={letter}>
              {letter === " " ? "\u00a0" : letter}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
});
