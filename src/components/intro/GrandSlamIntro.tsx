"use client";

import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import type { AudioPlaybackState } from "@/lib/siteAudio";
import { DetachableStrawHat, ExactStrawHatLogo, SunnyShipWheel } from "./IntroAssets";
import { loadLuffySpriteSheets, type LoadedLuffySheets } from "./luffySpriteAtlas";
import { clamp } from "./toonHelpers";
import { DURATION, pace, paintCut, paintSky, SNATCH, WIPE } from "./introCut";
import { createGlStage, type GlStage } from "@/lib/fx/glStage";
import { SKY_ROAD_FRAG } from "@/lib/fx/skyRoad";
import type { Scene } from "./rubberRunwayHelper";
import { beginIntroPerfGuard, endIntroPerfGuard, freezeBehindIntro, releaseIntroOpaqueGuard } from "@/lib/theme";
import { getCanvasDpr } from "@/lib/perfProfile";

export interface IntroStageProps {
  progress: number;
  statusLabel: string;
  complete: boolean;
  isDark: boolean;
  reducedMotion: boolean;
  soundOn?: boolean;
  audioState?: AudioPlaybackState;
  onToggleSound?: () => void;
  onFinish: () => void;
  onSkip: () => void;
}

const MAX_PRE_IMPACT_PROGRESS = 0.65;
/** Matches the CSS spin on [data-intro-wheel] in globals.css. */
const SPIN_MS = 2600;

export function GrandSlamIntro({
  progress,
  statusLabel,
  complete,
  isDark,
  reducedMotion,
  soundOn = true,
  audioState = "waiting-gesture",
  onToggleSound,
  onFinish,
  onSkip,
}: IntroStageProps) {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const emblemGroupRef = useRef<HTMLDivElement | null>(null);
  const wheelWrapRef = useRef<HTMLDivElement | null>(null);

  const barTrackRef = useRef<HTMLDivElement | null>(null);
  const barPctRef = useRef<HTMLSpanElement | null>(null);
  const cameraRef = useRef<HTMLDivElement | null>(null);
  const skyRef = useRef<GlStage | null>(null);
  const flyingHatRef = useRef<HTMLDivElement | null>(null);
  const hudSkipRef = useRef<HTMLDivElement | null>(null);
  const [sheets, setSheets] = useState<LoadedLuffySheets | null | undefined>(undefined);
  const playhead = useRef(0);
  useEffect(() => {
    // The host learns the OS preference after hydration. Check before fetching.
    if (reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    playhead.current = 0;
    setSheets(undefined);
    return loadLuffySpriteSheets(setSheets);
  }, [reducedMotion]);

  const [climaxStarted, setClimaxStarted] = useState(false);
  const [hatRemoved, setHatRemoved] = useState(false);
  const wheelAngleRef = useRef(0);
  const frozenProgressRef = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const perfGuardReleasedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const completeIntro = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (!perfGuardReleasedRef.current) {
      perfGuardReleasedRef.current = true;
      endIntroPerfGuard(false);
    }
    onFinishRef.current();
  };

  const handleSkipClick = () => {
    if (!perfGuardReleasedRef.current) {
      perfGuardReleasedRef.current = true;
      endIntroPerfGuard(false);
    }
    finishedRef.current = true;
    onSkip();
  };

  // Engage the same off-screen content-visibility & CSS transition perf guard used by ThemeTransitionOverlay
  useEffect(() => {
    perfGuardReleasedRef.current = false;
    document.documentElement.dataset.introLive = "";
    beginIntroPerfGuard();
    return () => {
      if (!perfGuardReleasedRef.current) {
        perfGuardReleasedRef.current = true;
        endIntroPerfGuard(true);
      }
    };
  }, []);

  const visualProgress = reducedMotion
    ? progress
    : frozenProgressRef.current !== null
      ? frozenProgressRef.current
      : progress * MAX_PRE_IMPACT_PROGRESS;
  const visualProgressRef = useRef(visualProgress);
  visualProgressRef.current = visualProgress;

  // Spin the ship's wheel while the page loads
  useEffect(() => {
    const wheel = wheelWrapRef.current;
    if (climaxStarted || reducedMotion || !wheel) return;
    // The server's markup is already turning; carry on from its angle.
    const began = new DOMMatrix(getComputedStyle(wheel).transform);
    const from = (Math.atan2(began.b, began.a) * 180) / Math.PI;
    // Runs on the compositor, so it stays smooth while the page behind is being built.
    const spin = wheel.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${from + 360}deg)` }], {
      duration: SPIN_MS,
      iterations: Infinity,
    });
    return () => {
      wheelAngleRef.current = (from + ((Number(spin.currentTime ?? 0) % SPIN_MS) / SPIN_MS) * 360 + 360) % 360;
      wheel.style.transform = `rotate(${wheelAngleRef.current.toFixed(1)}deg)`;
      spin.cancel();
    };
  }, [climaxStarted, reducedMotion]);

  // Trigger climax once preload reaches threshold (or finish cleanly under reducedMotion)
  useEffect(() => {
    if (reducedMotion) {
      if (!complete) return;
      const id = window.setTimeout(() => {
        completeIntro();
      }, 280);
      return () => window.clearTimeout(id);
    }

    // Everything behind the curtain has to be standing before Luffy pulls it away.
    if (!complete || sheets === undefined) return;
    if (!sheets) {
      completeIntro();
      return;
    }
    if (climaxStarted) return;
    frozenProgressRef.current = visualProgressRef.current;
    freezeBehindIntro();
    setClimaxStarted(true);
  }, [complete, climaxStarted, reducedMotion, sheets]);

  // One sky for the whole intro: paper while loading, then the real thing.
  useEffect(() => {
    const canvas = bgCanvasRef.current;
    if (!canvas || reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sky = createGlStage(canvas, { frag: SKY_ROAD_FRAG, maxDpr: 1.25 });
    skyRef.current = sky;
    return () => {
      skyRef.current = null;
      // StrictMode remounts onto this same canvas, so only let go of the GPU once it is really gone.
      window.setTimeout(() => {
        if (!canvas.isConnected) sky?.destroy();
      }, 0);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (climaxStarted || reducedMotion) return;
    let raf = 0;
    let previous = 0;
    const began = performance.now();
    const fit = () => skyRef.current?.resize(window.innerWidth, window.innerHeight);
    const paint = (now: number) => {
      raf = requestAnimationFrame(paint);
      // Paper only drifts, so half rate leaves the thread to the loading page.
      if (document.hidden || now - previous < 32) return;
      previous = now;
      if (skyRef.current)
        paintSky(skyRef.current, { w: window.innerWidth, h: window.innerHeight, barY: 0, dark: isDark }, Math.min(0, now - began - 9000));
    };
    fit();
    window.addEventListener("resize", fit, { passive: true });
    raf = requestAnimationFrame(paint);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", fit);
    };
  }, [climaxStarted, isDark, reducedMotion]);

  useEffect(() => {
    if (!climaxStarted || !sheets || reducedMotion) return;
    const camera = cameraRef.current;
    const c = fxCanvasRef.current?.getContext("2d");
    const logo = emblemGroupRef.current;
    const wheel = wheelWrapRef.current;
    const hat = flyingHatRef.current;
    const track = barTrackRef.current;
    const badge = barPctRef.current;
    const hud = hudSkipRef.current;
    if (!camera || !c || !logo || !wheel || !hat || !track || !badge || !hud) {
      completeIntro();
      return;
    }

    const stage = {
      sheets,
      camera,
      sky: skyRef.current,
      logo,
      wheel,
      hat,
      badge,
      hud,
      angle: wheelAngleRef.current,
      logoY: 0,
      font: getComputedStyle(logo).getPropertyValue("--font-dela"),
    };
    const measure = (): Scene => {
      const w = window.innerWidth,
        h = window.innerHeight;
      // Keep the cels sharp on small HiDPI displays without allocating a 3x full-screen buffer.
      const budget = Math.sqrt(5_000_000 / (w * h));
      const target = sheets.scale < 1 ? Math.min(window.devicePixelRatio || 1, 1.5) : getCanvasDpr(2);
      const ratio = Math.min(budget, target);
      c.canvas.width = Math.round(w * ratio);
      c.canvas.height = Math.round(h * ratio);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      stage.sky?.resize(w, h);
      camera.style.transform = "";
      logo.style.transform = "";
      const box = logo.getBoundingClientRect();
      stage.logoY = box.top + box.height / 2;
      const rect = track.getBoundingClientRect();
      return {
        w,
        h,
        barY: rect.top + rect.height / 2,
        barW: rect.width,
        barH: rect.height,
        floor: h * 0.766,
        start: w * 0.49,
        unit: Math.min(w / 300, h / 395, 2.32),
        fill: frozenProgressRef.current ?? MAX_PRE_IMPACT_PROGRESS,
        dark: isDark,
        // A theme change can restart this effect after earlier sheets have closed.
        ms: playhead.current,
      };
    };
    let scene = measure();
    const resize = () => {
      scene = { ...measure(), ms: scene.ms };
    };
    window.addEventListener("resize", resize);
    track.style.visibility = "hidden";
    let previous = performance.now(),
      raf = 0;
    const frame = (now: number) => {
      if (finishedRef.current) return;
      if (document.hidden) {
        previous = now;
        raf = requestAnimationFrame(frame);
        return;
      }
      const before = scene.ms;
      const dt = clamp(now - previous, 0, 50);
      const next = before + dt * pace(before);
      previous = now;
      if (!sheets.advance(next)) {
        raf = requestAnimationFrame(frame);
        return;
      }
      scene.ms = playhead.current = next;
      if (before < SNATCH && scene.ms >= SNATCH) setHatRemoved(true);
      if (before < WIPE && scene.ms >= WIPE) releaseIntroOpaqueGuard();
      paintCut(c, scene, stage, dt);
      if (scene.ms < DURATION) raf = requestAnimationFrame(frame);
      else completeIntro();
    };
    frame(previous);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [climaxStarted, isDark, reducedMotion, sheets]);

  const pct = Math.round(clamp(visualProgress) * 100);

  return (
    <div
      className="fixed inset-0 z-[900] flex flex-col items-center justify-center overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      data-site-intro=""
      aria-label="Loading Grand Line portfolio"
    >
      <div ref={cameraRef} className="absolute inset-0 flex flex-col items-center justify-center will-change-transform">
      <canvas
        ref={bgCanvasRef}
        className={`pointer-events-none absolute inset-0 z-[1] h-full w-full ${climaxStarted ? "" : "bg-[var(--intro-paper)]"}`}
        aria-hidden="true"
      />

      {/* Center Stage */}
      <div className="relative z-10 flex -translate-y-8 flex-col items-center justify-center">
        <div
          ref={emblemGroupRef}
          className="relative grid h-[270px] w-[270px] place-items-center will-change-transform sm:h-[320px] sm:w-[320px]"
        >
          <div ref={wheelWrapRef} data-intro-wheel="" className="absolute inset-0 grid place-items-center will-change-transform">
            <SunnyShipWheel className="h-[256px] w-[256px] sm:h-[310px] sm:w-[310px]" isDark={isDark} />
          </div>
          <div className="relative z-10">
            <ExactStrawHatLogo
              className="h-[172px] w-[198px] sm:h-[208px] sm:w-[238px]"
              hatRemoved={hatRemoved}
            />
          </div>
        </div>

        <div className="relative z-20 mt-4 flex w-[min(86vw,360px)] flex-col items-center">
          <div
            ref={barTrackRef}
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Loading portfolio assets"
            className="relative h-10 w-full overflow-hidden rounded-full border-4 border-[#1B1136]"
            style={{
              backgroundColor: "var(--intro-track)",
              boxShadow: "6px 6px 0 var(--intro-shadow)",
            }}
          >
            <div
              className="relative h-full border-r-[3.5px] border-[#1B1136]"
              style={{
                width: `${(clamp(visualProgress) * 100).toFixed(1)}%`,
                backgroundColor: "var(--intro-fill)",
              }}
            >
              <div
                className="h-2.5 w-full border-b-2 border-[#1B1136]"
                style={{ backgroundColor: "var(--intro-shine)" }}
              />
            </div>
          </div>
          <span
            ref={barPctRef}
            className="mt-3 inline-block -skew-x-10 rounded-lg border-[3px] border-[#1B1136] bg-white px-3.5 py-0.5 font-display text-base font-black text-[#1B1136] will-change-transform"
            style={{
              boxShadow: "4px 4px 0 var(--intro-shadow)",
            }}
          >
            {pct}%
          </span>
          <p
            className={`mt-2.5 font-mono text-xs font-semibold tracking-wide text-muted ${
              climaxStarted ? "invisible" : ""
            }`}
          >
            {statusLabel}
          </p>
        </div>
      </div>

      {/* Awakened Rubber Runway, Rubber Arm, Cloud Puffs, Speed Lines & Smoke Silhouette Canvas */}
      <canvas
        ref={fxCanvasRef}
        className="pointer-events-none absolute inset-0 z-25 h-full w-full"
        aria-hidden="true"
      />

      {/* Flying Straw Hat during Beat 2 snatch arc */}
      <div
        ref={flyingHatRef}
        className="pointer-events-none absolute top-0 left-0 z-35 invisible will-change-transform"
      >
        <DetachableStrawHat className="h-20 w-44 sm:h-24 sm:w-52" />
      </div>
      </div>

      {/* Top HUD — Brand tag during pre-load; Skip Intro stays clickable until Beat 4 wipe */}
      <div className="pointer-events-none fixed top-4 right-4 left-4 z-50 flex items-center justify-between gap-2 sm:top-5 sm:right-5 sm:left-5 sm:gap-3">
        {!climaxStarted ? (
          <span className="inline-flex min-w-0 items-center gap-2 rounded-xl border-[2.5px] border-border-ink bg-surface px-2.5 py-1.5 font-mono text-[11px] font-bold text-ink shadow-[4px_4px_0_var(--color-shadow-cel)] sm:px-3.5 sm:text-xs">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />
            <span className="truncate">
              {isDark ? "REYNARD RABANAL · ECLIPSE" : "REYNARD RABANAL · SETTING SAIL"}
            </span>
          </span>
        ) : (
          <span />
        )}
        <div ref={hudSkipRef} className="pointer-events-auto flex shrink-0 items-center gap-2">
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={
                soundOn && audioState !== "waiting-gesture"
                  ? "Mute background music"
                  : "Play background music"
              }
              className="rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-[2.5px] border-border-ink bg-surface px-2.5 py-1.5 font-mono text-[11px] font-bold text-ink shadow-[4px_4px_0_var(--color-shadow-cel)] hover:bg-surface-alt sm:px-3 sm:text-xs"
            >
              {soundOn && audioState !== "waiting-gesture" ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-punch" />
                  <span className="hidden sm:inline">BGM</span>
                </>
              ) : soundOn ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-accent" />
                  <span>Tap for BGM</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-muted" />
                  <span className="hidden sm:inline">Muted</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={handleSkipClick}
            className="rubber-pill shrink-0 cursor-pointer rounded-xl border-[2.5px] border-border-ink bg-surface px-3 py-1.5 font-mono text-[11px] font-bold text-ink shadow-[4px_4px_0_var(--color-shadow-cel)] hover:bg-surface-alt sm:px-3.5 sm:text-xs"
          >
            Skip Intro →
          </button>
        </div>
      </div>
    </div>
  );
}
