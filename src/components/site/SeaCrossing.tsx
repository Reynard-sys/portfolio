"use client";

import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { playSetSail } from "@/lib/sailAudio";
import s from "./SeaCrossing.module.css";
import type { SitePage } from "./siteNav";

const RISE_MS = 560;
/** Long enough to read the name of the next island. */
const HOLD_MS = 460;
const FALL_MS = 640;
/** Never leave anyone at sea if a page is slow to answer. */
const LOST_MS = 7000;

export interface Crossing {
  page: SitePage;
  /** The page, or one section of it. */
  to: string;
  phase: "rise" | "hold" | "fall";
}

export function useCrossing(pathname: string, soundOn: boolean) {
  const router = useRouter();
  const [crossing, setCrossing] = useState<Crossing | null>(null);
  const sound = useRef(soundOn);
  sound.current = soundOn;

  const setSail = useCallback((page: SitePage, to = page.href) => {
    if (sound.current) playSetSail();
    setCrossing({ page, to, phase: "rise" });
  }, []);

  const phase = crossing?.phase;
  const href = crossing?.page.href;
  const to = crossing?.to;
  const arrived = pathname === href;
  useEffect(() => {
    if (!phase || !to) return;
    const go = (next: Crossing["phase"] | null) => () =>
      setCrossing((now) => (now && next ? { ...now, phase: next } : null));
    if (phase === "rise") {
      const timer = setTimeout(() => {
        router.push(to);
        go("hold")();
      }, RISE_MS);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(go(phase === "hold" ? "fall" : null), phase === "fall" ? FALL_MS : arrived ? HOLD_MS : LOST_MS);
    return () => clearTimeout(timer);
  }, [phase, to, arrived, router]);

  return { crossing, setSail };
}

/* One crest that repeats every 480 units; the layer slides by exactly one. */
const CREST = "M0 92 C70 92 96 30 176 22 C238 16 262 52 236 70 C224 78 208 68 214 56 C196 74 214 104 262 102 C340 98 380 92 480 92";
const WAVES = [0, 1, 2, 3, 4, 5, 6, 7, 8];

function Swell({ className }: { className: string }) {
  return (
    <div className={`${s.swell} ${className}`}>
      <svg viewBox="0 0 4320 120" preserveAspectRatio="none">
        {WAVES.map((i) => (
          <g key={i} transform={`translate(${i * 480} 0)`}>
            <path d={`${CREST} V122 H0 Z`} className={s.water} />
            <path d={CREST} className={s.ink} />
            <path d={CREST} className={s.foam} />
          </g>
        ))}
      </svg>
    </div>
  );
}

/** The sea closes over the page, the Thousand Sunny makes for the next island, and the water drops away. */
export const SeaCrossing = React.memo(function SeaCrossing({ crossing, isDark }: { crossing: Crossing | null; isDark: boolean }) {
  if (!crossing) return null;
  return (
    <div className={s.sea} data-phase={crossing.phase} aria-hidden="true">
      <Swell className={s.far} />
      <div className={s.isle}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/textures/scene-sea-${crossing.page.island}${isDark ? "-night" : ""}.webp`} alt="" decoding="async" />
      </div>
      <p className={s.sign}>
        <span>Land ho!</span>
        {crossing.page.label}
      </p>
      <div className={s.ship}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/thousand-sunny.webp" alt="" decoding="async" />
      </div>
      <Swell className={s.mid} />
      <Swell className={s.close} />
    </div>
  );
});
