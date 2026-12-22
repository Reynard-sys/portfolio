"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  Cloud,
  Compass,
  Eye,
  Flame,
  Shield,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { PORTFOLIO_GEARS, type GearLevel, type HakiKind } from "./portfolioData";
import { GearHoverEffects } from "./GearHoverEffects";
import { scrollToSection } from "./sakugaHelpers";

const ElasticRegistryContext = createContext<React.MutableRefObject<Set<HTMLElement>> | null>(
  null
);

const SCROLL_OP_CALLOUTS = [
  "GOMU GOMU NO!",
  "SANTORYU!!",
  "SHI SHI SHI!",
  "SUUUUPER!!",
  "COUP DE BURST!",
];

export const chapterProbe = () => window.innerHeight * 0.35;

/**
 * Global GPU-composited Gear 5 Scroll Stage + Unified Middle-Right Voyage Map Dock
 * (includes docked Gear Shifter Base/G2–G5 + Exclusive Haki Radio Switcher so
 * visitors can switch Gears or Haki from ANYWHERE on the site!).
 */
export function Gear5ScrollStage({
  children,
  gearMode = 0,
  gearBurst = null,
  onSelectGear,
  activeHaki = null,
  onSelectHaki,
  drumSound = false,
  onToggleDrumSound,
  companionEnabled = false,
  onToggleCompanion,
  chapters = [],
}: {
  children: React.ReactNode;
  gearMode?: GearLevel;
  gearBurst?: { level: GearLevel; duration: number } | null;
  onSelectGear?: (next: GearLevel, el: Element | null) => void;
  activeHaki?: HakiKind | null;
  onSelectHaki?: (next: HakiKind | null, el: Element | null) => void;
  drumSound?: boolean;
  onToggleDrumSound?: () => void;
  companionEnabled?: boolean;
  onToggleCompanion?: () => void;
  chapters?: Array<{ id: string; label: string; short?: string; gearTag?: string }>;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const topProgressRef = useRef<HTMLDivElement | null>(null);
  const desktopPctRef = useRef<HTMLSpanElement | null>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileBtnPctRef = useRef<HTMLSpanElement | null>(null);
  const mobileSheetPctRef = useRef<HTMLSpanElement | null>(null);
  const mobileSheetBarRef = useRef<HTMLDivElement | null>(null);
  const speedLinesRef = useRef<HTMLDivElement | null>(null);
  const visibleElasticNodesRef = useRef<Set<HTMLElement>>(new Set());
  const scrollFracRef = useRef(0);

  const [activeChapter, setActiveChapter] = useState(0);
  const [bounceHint, setBounceHint] = useState<string | null>(null);
  const [mobileDockOpen, setMobileDockOpen] = useState(false);

  const isGear5 = gearMode === 5;
  const isGear4 = gearMode === 4;
  const isGear2 = gearMode === 2;
  const activeGearSpec =
    PORTFOLIO_GEARS.find((g) => g.level === gearMode) ?? PORTFOLIO_GEARS[0];

  const mapColors = {
    "--voyage-gear": gearMode ? activeGearSpec.accentHex : undefined,
  } as React.CSSProperties;

  useEffect(() => {
    if (!mobileDockOpen) return;
    const frac = scrollFracRef.current;
    const pctText = `${Math.round(frac * 100)}%`;
    if (mobileSheetPctRef.current) mobileSheetPctRef.current.textContent = pctText;
    if (mobileSheetBarRef.current) {
      mobileSheetBarRef.current.style.transform = `scaleX(${frac.toFixed(4)})`;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileDockOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileDockOpen]);

  // Replay the card keyframes without rerendering the portfolio at both ends.
  useEffect(() => {
    const stage = rootRef.current;
    if (!stage || !gearBurst) return;
    let timer: number | undefined;
    const reset = () => { stage.dataset.gearBurst = "none"; };
    const frame = requestAnimationFrame(() => {
      stage.dataset.gearBurst = String(gearBurst.level);
      timer = window.setTimeout(reset, gearBurst.duration);
    });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      reset();
    };
  }, [gearBurst]);

  // Tag only currently visible <section> elements with data-in-view="true"
  // so infinite Gear 5 drum animations pause off-screen (zero wasted GPU layers!).
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const sections = Array.from(root.querySelectorAll<HTMLElement>("section"));
    if (sections.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          (entry.target as HTMLElement).dataset.inView = entry.isIntersecting
            ? "true"
            : "false";
        }
      },
      { rootMargin: "120px 0px" }
    );
    sections.forEach((sec) => io.observe(sec));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;

    let lastY = window.scrollY;
    let velocity = 0;
    let springSkew = 0;
    let springVel = 0;
    let rafId = 0;
    let scrollHudRaf = 0;
    let hintTimer: number | undefined;
    let speedLinesOn = false;

    // Cache document scrollable height & chapter offsets off the scroll hot-path
    let cachedDocH = 1;
    let cachedChapterTops: number[] = [];

    const measureLayout = () => {
      cachedDocH = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      cachedChapterTops = chapters.map((ch) => {
        const el = document.getElementById(ch.id);
        return el ? el.getBoundingClientRect().top + window.scrollY : Infinity;
      });
    };

    const applyProgressDom = (frac: number) => {
      scrollFracRef.current = frac;
      const scaleVal = frac.toFixed(4);
      const pctText = `${Math.round(frac * 100)}%`;
      if (topProgressRef.current) {
        topProgressRef.current.style.transform = `scaleX(${scaleVal})`;
      }
      if (desktopPctRef.current) {
        desktopPctRef.current.textContent = pctText;
      }
      if (mobileBtnPctRef.current) {
        mobileBtnPctRef.current.textContent = pctText;
      }
      if (mobileSheetPctRef.current) {
        mobileSheetPctRef.current.textContent = pctText;
      }
      if (mobileSheetBarRef.current) {
        mobileSheetBarRef.current.style.transform = `scaleX(${scaleVal})`;
      }
    };

    const setSpeedLinesVisible = (on: boolean) => {
      if (speedLinesOn === on) return;
      speedLinesOn = on;
      if (speedLinesRef.current) {
        speedLinesRef.current.style.opacity = on ? "1" : "0";
      }
    };

    const clearElasticTransforms = () => {
      visibleElasticNodesRef.current.forEach((node) => {
        node.style.transform = "";
      });
    };

    // Demand-driven spring loop: wakes on scroll, auto-sleeps at rest (0 idle CPU/GPU!)
    const tickSpring = () => {
      rafId = 0;
      if (reduced) {
        clearElasticTransforms();
        return;
      }

      const mult =
        gearMode === 0
          ? 0.042
          : gearMode === 4
          ? 0.24
          : gearMode === 5
          ? 0.14
          : gearMode === 2
          ? 0.12
          : 0.08;
      const stiffness =
        gearMode === 0 ? 0.15 : gearMode === 2 ? 0.34 : gearMode === 4 ? 0.13 : 0.16;
      const damping =
        gearMode === 0 ? 0.68 : gearMode === 4 ? 0.84 : gearMode === 2 ? 0.58 : 0.72;

      const target = velocity * mult;
      const force = (target - springSkew) * stiffness;
      springVel = (springVel + force) * damping;
      springSkew += springVel;
      velocity *= 0.82;

      if (gearMode === 0 || Math.abs(velocity) < (gearMode === 2 ? 1.5 : 3)) {
        setSpeedLinesVisible(false);
      }

      const settled =
        Math.abs(springSkew) < 0.015 &&
        Math.abs(springVel) < 0.01 &&
        Math.abs(velocity) < 0.05;

      if (settled) {
        springSkew = 0;
        springVel = 0;
        velocity = 0;
        setSpeedLinesVisible(false);
        clearElasticTransforms();
        return;
      }

      // Apply transform directly ONLY to currently-visible reveal nodes (no inherited CSS vars!)
      // On coarse touch devices in Base mode (0), skip skew so native momentum scroll stays 120fps.
      if (!(isCoarsePointer && gearMode === 0)) {
        const maxClamp = gearMode === 0 ? 1.6 : gearMode === 4 ? 7.5 : 5;
        const clampedSkew = Math.max(-maxClamp, Math.min(maxClamp, springSkew));
        const stretchFactor = gearMode === 0 ? 0.006 : gearMode === 4 ? 0.017 : 0.011;
        const maxStretch = gearMode === 0 ? 0.018 : gearMode === 4 ? 0.11 : 0.06;
        const stretchY = 1 + Math.min(maxStretch, Math.abs(clampedSkew) * stretchFactor);
        const squashX = 1 / Math.sqrt(stretchY);
        const transformStr = `skewY(${clampedSkew.toFixed(3)}deg) scale3d(${squashX.toFixed(
          4
        )}, ${stretchY.toFixed(4)}, 1)`;

        visibleElasticNodesRef.current.forEach((node) => {
          node.style.transform = transformStr;
        });
      }

      rafId = requestAnimationFrame(tickSpring);
    };

    const ensureSpringRunning = () => {
      if (!rafId && !reduced) {
        rafId = requestAnimationFrame(tickSpring);
      }
    };

    const updateScrollHud = (scrolling = false) => {
      const y = window.scrollY;
      const frac = Math.max(0, Math.min(1, y / cachedDocH));
      applyProgressDom(frac);

      if (chapters.length > 0 && cachedChapterTops.length > 0) {
        const probe = y + chapterProbe();
        let current = 0;
        for (let i = 0; i < cachedChapterTops.length; i++) {
          if (cachedChapterTops[i] <= probe) {
            current = i;
          }
        }
        if (y >= cachedDocH - 1) current = chapters.length - 1;
        setActiveChapter((prev) => {
          if (scrolling && prev !== current && !reduced && gearMode !== 0 && y > 120) {
            setBounceHint(SCROLL_OP_CALLOUTS[current % SCROLL_OP_CALLOUTS.length]);
            window.clearTimeout(hintTimer);
            hintTimer = window.setTimeout(() => setBounceHint(null), 600);
          }
          return current;
        });
      }
    };

    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      velocity = Math.max(-55, Math.min(55, dy));

      if (!reduced && gearMode !== 0 && Math.abs(dy) > (gearMode === 2 ? 4 : 24)) {
        setSpeedLinesVisible(true);
      }

      if (!scrollHudRaf) {
        scrollHudRaf = requestAnimationFrame(() => {
          scrollHudRaf = 0;
          updateScrollHud(true);
        });
      }
      if (!reduced && (!(isCoarsePointer && gearMode === 0) || speedLinesOn)) {
        ensureSpringRunning();
      }
    };

    let resizeRaf = 0;
    const scheduleMeasure = () => {
      if (document.documentElement.dataset.themeSwitching === "true") return;
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (document.documentElement.dataset.themeSwitching === "true") return;
        measureLayout();
        updateScrollHud();
      });
    };

    measureLayout();
    updateScrollHud();

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(scheduleMeasure)
        : null;
    if (ro && document.body) ro.observe(document.body);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", scheduleMeasure, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", scheduleMeasure);
      ro?.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      if (scrollHudRaf) cancelAnimationFrame(scrollHudRaf);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      window.clearTimeout(hintTimer);
      clearElasticTransforms();
    };
  }, [chapters, gearMode]);

  return (
    <ElasticRegistryContext.Provider value={visibleElasticNodesRef}>
    <div
      ref={rootRef}
      data-drums={isGear5 ? "on" : "off"}
      data-gear={gearMode}
      data-gear-burst="none"
      data-haki={activeHaki ?? "none"}
      className="g5-scroll-stage relative min-h-screen"
    >
      <GearHoverEffects gearMode={gearMode} />
      {/* Top Elastic Rubber Scroll Progress Ribbon (GPU transform scaleX, zero layout thrash!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-1.5 bg-surface-alt/80"
      >
        <div
          ref={topProgressRef}
          className={`h-full w-full origin-left ${
            isGear2
              ? "bg-gradient-to-r from-[#E11D48] via-[#FDA4AF] to-[#E11D48]"
              : "bg-gradient-to-r from-accent via-punch to-accent"
          }`}
          style={{ transform: "scaleX(0)" }}
        />
      </div>

      {/* Fast-Scroll Anime Speed-Lines along viewport edges (Crimson-hot in Gear 2!) */}
      <div
        ref={speedLinesRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="pointer-events-none fixed inset-0 z-30 transition-opacity duration-200"
      >
        <div className="g5-edge-speedlines-left absolute inset-y-0 left-0 w-10 sm:w-16" />
        <div className="g5-edge-speedlines-right absolute inset-y-0 right-0 w-10 sm:w-16" />
      </div>

      {/* Gear 2 Ambient Rising Pink-Crimson Steam Puffs along bottom viewport edges */}
      {isGear2 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-between px-4 pb-6"
        >
          <div className="flex gap-3">
            <span className="g2-steam-wisp h-8 w-8 rounded-full border-2 border-[#E11D48]/50 bg-[#FFE4E6]/80" />
            <span
              className="g2-steam-wisp h-6 w-6 rounded-full border-2 border-[#E11D48]/45 bg-[#FECDD3]/75"
              style={{ animationDelay: "0.55s" }}
            />
          </div>
          <div className="flex gap-3">
            <span
              className="g2-steam-wisp h-6 w-6 rounded-full border-2 border-[#E11D48]/45 bg-[#FECDD3]/75"
              style={{ animationDelay: "0.3s" }}
            />
            <span
              className="g2-steam-wisp h-8 w-8 rounded-full border-2 border-[#E11D48]/50 bg-[#FFE4E6]/80"
              style={{ animationDelay: "0.9s" }}
            />
          </div>
        </div>
      )}

      {/* Gear 4 Ambient Boundman Pressurized White-and-Crimson Steam Puffs along bottom edges */}
      {isGear4 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-between px-4 pb-6"
        >
          <div className="flex items-end gap-2.5">
            <span className="g4-steam-wisp h-10 w-10 rounded-full border-2 border-[#DC2626]/45 bg-white/85 shadow-[0_0_14px_rgba(255,255,255,0.75)]" />
            <span
              className="g4-steam-wisp h-7 w-7 rounded-full border-2 border-[#991B1B]/40 bg-[#E2E8F0]/80 shadow-[0_0_10px_rgba(255,255,255,0.65)]"
              style={{ animationDelay: "0.5s" }}
            />
            <span
              className="g4-steam-wisp h-8 w-8 rounded-full border-2 border-[#DC2626]/35 bg-white/80 shadow-[0_0_12px_rgba(255,255,255,0.7)]"
              style={{ animationDelay: "1.05s" }}
            />
          </div>
          <div className="flex items-end gap-2.5">
            <span
              className="g4-steam-wisp h-8 w-8 rounded-full border-2 border-[#DC2626]/35 bg-white/80 shadow-[0_0_12px_rgba(255,255,255,0.7)]"
              style={{ animationDelay: "0.3s" }}
            />
            <span
              className="g4-steam-wisp h-7 w-7 rounded-full border-2 border-[#991B1B]/40 bg-[#E2E8F0]/80 shadow-[0_0_10px_rgba(255,255,255,0.65)]"
              style={{ animationDelay: "0.85s" }}
            />
            <span
              className="g4-steam-wisp h-10 w-10 rounded-full border-2 border-[#DC2626]/45 bg-white/85 shadow-[0_0_14px_rgba(255,255,255,0.75)]"
              style={{ animationDelay: "1.25s" }}
            />
          </div>
        </div>
      )}

      {/* Floating Authentic One Piece Chapter-Landing Callout on Scroll! */}
      {bounceHint && (
        <div
          aria-hidden="true"
          className="animate-g5-boing op-sfx-stamp pointer-events-none fixed top-24 right-6 z-40 rounded-2xl border-[2.5px] border-border-ink bg-surface/95 px-3.5 py-1 text-base shadow-[4px_4px_0_var(--color-shadow-cel)] -rotate-6 sm:right-10 sm:text-xl"
        >
          {bounceHint}
        </div>
      )}

      {/* Side Voyage Map + Docked Gear Shifter + Exclusive Haki Radio Rail (Desktop) */}
      {chapters.length > 0 && (
        <aside
          aria-label="Voyage map, Gear shifter, and Haki radio dock"
          className="voyage-dock fixed right-3.5 z-40 hidden -translate-y-1/2 xl:block"
        >
          <div style={mapColors} className="voyage-map voyage-rail relative w-[196px] rounded-2xl border-[2.5px] border-border-ink bg-surface/[0.97] p-2.5 shadow-[5px_6px_0_var(--color-shadow-cel)]">
            {/* Header strip */}
            <div className="voyage-progress mb-1.5 flex items-center justify-between border-b border-border-subtle px-1.5 pb-1.5 font-mono text-[9px] font-extrabold uppercase tracking-wider text-muted">
              <span className="voyage-label inline-flex items-center gap-1">
                VOYAGE MAP
                {isGear2 && (
                  <span className="rounded bg-[#E11D48] px-1 py-0.5 text-[8px] text-white">
                    5× JET
                  </span>
                )}
              </span>
              <span ref={desktopPctRef} className="text-accent tabular-nums">0%</span>
            </div>

            {/* Perfectly vertical spine track passing straight through every dot center */}
            <div className="relative flex flex-col gap-1">
              <div
                aria-hidden="true"
                className="voyage-spine pointer-events-none absolute inset-y-3 right-[16.5px] w-[3px] overflow-hidden rounded-full bg-border-subtle"
              >
                <div
                  className="voyage-route h-full w-full origin-top rounded-full"
                  style={{ transform: `scaleY(${activeChapter / Math.max(1, chapters.length - 1)})` }}
                />
              </div>

              {chapters.map((ch, idx) => {
                const isCurrent = activeChapter === idx;
                return (
                  <button
                    key={ch.id}
                    aria-label={ch.label}
                    data-passed={idx < activeChapter || undefined}
                    aria-current={isCurrent ? "location" : undefined}
                    type="button"
                    onClick={() => scrollToSection(ch.id, gearMode)}
                    className={`voyage-stop group relative z-10 grid w-full grid-cols-[1fr_20px] items-center gap-1.5 rounded-xl px-2 py-1.5 text-left font-mono text-[10px] font-extrabold transition-colors ${
                      isCurrent
                        ? "shadow-[2px_2px_0_var(--color-stroke-ink)]"
                        : "text-muted hover:bg-surface-alt hover:text-ink"
                    }`}
                  >
                    <span className="voyage-label flex items-center justify-between gap-1 truncate">
                      <span className="truncate">{ch.short ?? ch.label}</span>
                      {ch.gearTag && (
                        <span
                          className={`shrink-0 rounded px-1 py-0.5 text-[8px] leading-none ${
                            isCurrent
                              ? "bg-on-accent/20 text-on-accent"
                              : "bg-surface-alt text-punch"
                          }`}
                        >
                          {ch.gearTag}
                        </span>
                      )}
                    </span>
                    <span className="flex items-center justify-center">
                      <span className="voyage-dot" aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Docked Global Gear Shifter right below Voyage Map! */}
            {onSelectGear && (
              <div className="mt-2.5 border-t border-border-subtle pt-2">
                <div className="voyage-label mb-1.5 flex items-center justify-between px-1 font-mono text-[9px] font-extrabold uppercase tracking-wider text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Flame className="h-3 w-3 text-punch" />
                    GEARS
                  </span>
                  {onToggleDrumSound && (
                    <sakuga-tooltip
                      wrap="true"
                      placement="top"
                      text={
                        drumSound
                          ? isGear5
                            ? "Mute Drums"
                            : "Mute BGM"
                          : isGear5
                          ? "Play Drums"
                          : "Play BGM"
                      }
                      className="inline-flex"
                    >
                      <button
                        type="button"
                        onClick={onToggleDrumSound}
                        aria-label={
                          drumSound
                            ? isGear5
                              ? "Mute Gear 5 drums audio"
                              : "Mute background music"
                            : isGear5
                            ? "Play Gear 5 drums audio"
                            : "Play background music"
                        }
                        className="inline-flex items-center gap-0.5 rounded bg-surface-alt px-1.5 py-0.5 text-[8px] font-extrabold text-accent hover:bg-accent hover:text-on-accent"
                      >
                        {drumSound ? <Volume2 className="h-2.5 w-2.5" /> : <VolumeX className="h-2.5 w-2.5" />}
                        {drumSound ? (isGear5 ? "DRUMS" : "BGM") : "MUTE"}
                      </button>
                    </sakuga-tooltip>
                  )}
                </div>
                <div className="voyage-options grid grid-cols-5 gap-1">
                  {PORTFOLIO_GEARS.map((g) => {
                    const active = g.level === gearMode;
                    return (
                      <sakuga-tooltip
                        key={g.level}
                        wrap="true"
                        placement="top"
                        text={g.shortTip}
                        className="block w-full"
                      >
                        <button
                          type="button"
                          onClick={(e) => onSelectGear(g.level, e.currentTarget)}
                          className={`w-full rounded-lg border px-1 py-1 text-center font-mono text-[9px] font-extrabold transition-colors ${
                            active
                              ? "border-border-ink text-white shadow-[2px_2px_0_var(--color-stroke-ink)]"
                              : "border-border-subtle bg-surface-alt text-ink hover:border-border-ink"
                          }`}
                          style={active ? { backgroundColor: g.accentHex } : undefined}
                        >
                          {g.level === 0 ? "B" : g.shortCode}
                        </button>
                      </sakuga-tooltip>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Docked Exclusive Haki Radio Switcher right below Gears! */}
            {onSelectHaki && (
              <div className="mt-2.5 border-t border-border-subtle pt-2">
                <div className="voyage-label mb-1.5 flex items-center justify-between px-1 font-mono text-[9px] font-extrabold uppercase tracking-wider text-muted">
                  <span>{activeHaki === "conqueror" ? "King’s Dominion" : "HAKI RADIO"}</span>
                  {activeHaki && (
                    <button
                      type="button"
                      onClick={(e) => onSelectHaki(null, e.currentTarget)}
                      className="text-[8px] font-extrabold text-punch hover:underline"
                    >
                      OFF
                    </button>
                  )}
                </div>
                <div
                  role="radiogroup"
                  aria-label="Global Haki mode"
                  className="voyage-options grid grid-cols-3 gap-1"
                >
                  {(
                    [
                      {
                        id: "observation",
                        label: "Obs",
                        tip: "X-Ray Cursor",
                        icon: Eye,
                        activeClass: "border-[#D91B7A] bg-[#D91B7A] text-white",
                      },
                      {
                        id: "armament",
                        label: "Arm",
                        tip: "Armament Hardened Specs",
                        icon: Shield,
                        activeClass: "border-[#FBBF24] bg-[#07050C] text-[#FDE047]",
                      },
                      {
                        id: "conqueror",
                        label: "Conq",
                        tip: "King’s Dominion",
                        icon: Zap,
                        activeClass: "border-[#DC2626] bg-[#DC2626] text-white",
                      },
                    ] as const
                  ).map((h) => {
                    const checked = activeHaki === h.id;
                    const Icon = h.icon;
                    return (
                      <sakuga-tooltip
                        key={h.id}
                        wrap="true"
                        placement="top"
                        text={h.tip}
                        className="block w-full"
                      >
                        <button
                          type="button"
                          role="radio"
                          aria-checked={checked}
                          aria-label={h.id === "conqueror"
                            ? "Conqueror’s Haki · King’s Dominion"
                            : h.id === "observation" ? "Observation" : "Armament"}
                          onClick={(e) =>
                            onSelectHaki(checked ? null : h.id, e.detail || h.id === "conqueror" ? e.currentTarget : null)
                          }
                          className={`flex w-full flex-col items-center justify-center gap-0.5 rounded-lg border py-1.5 font-mono text-[8.5px] font-extrabold transition-colors ${
                            checked
                              ? `${h.activeClass} shadow-[2px_2px_0_var(--color-stroke-ink)]`
                              : "border-border-subtle bg-surface-alt text-ink hover:border-border-ink"
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          <span className="voyage-label">{h.label}</span>
                        </button>
                      </sakuga-tooltip>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Docked Gear 5 Luffy Companion Toggle */}
            {onToggleCompanion && (
              <div className="mt-2.5 border-t border-border-subtle pt-2">
                <div className="voyage-label mb-1.5 flex items-center justify-between px-1 font-mono text-[9px] font-extrabold uppercase tracking-wider text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Cloud className="h-3 w-3 text-accent" />
                    NIKA LUFFY
                  </span>
                  <span className={companionEnabled ? "text-punch" : "text-muted"}>
                    {companionEnabled ? "ON" : "OFF"}
                  </span>
                </div>
                <div className="voyage-options">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={companionEnabled}
                    onClick={onToggleCompanion}
                    className={`flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg border py-1.5 font-mono text-[9px] font-extrabold transition-colors ${
                      companionEnabled
                        ? "border-border-ink bg-gradient-to-r from-[#6D28D9] to-[#D91B7A] text-white shadow-[2px_2px_0_var(--color-stroke-ink)]"
                        : "border-border-subtle bg-surface-alt text-ink hover:border-border-ink"
                    }`}
                  >
                    <Cloud className="h-3 w-3" />
                    <span className="voyage-label">
                      {companionEnabled ? "ACTIVE · OFF" : "PLAY AS LUFFY"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Mobile & Tablet Floating Voyage Dock Trigger + Bottom Sheet (hidden on xl desktop) */}
      {(chapters.length > 0 || onSelectGear || onSelectHaki) && (
        <>
          <button
            type="button"
            ref={mobileTriggerRef}
            aria-expanded={mobileDockOpen}
            aria-controls="mobile-voyage-dock"
            aria-label={
              mobileDockOpen
                ? "Close Voyage Map, Gears, and Haki dock"
                : "Open Voyage Map, Gears, and Haki dock"
            }
            onClick={() => setMobileDockOpen((prev) => !prev)}
            style={{ bottom: "max(1rem, env(safe-area-inset-bottom))" }}
            className="rubber-pill fixed right-4 z-40 inline-flex min-h-[46px] items-center gap-2 rounded-full border-[2.5px] border-border-ink bg-surface/[0.97] px-3.5 py-2 font-mono text-[11px] font-extrabold tracking-wider text-ink uppercase shadow-[4px_5px_0_var(--color-shadow-cel)] xl:hidden"
          >
            {mobileDockOpen ? (
              <X className="h-4 w-4 text-punch" />
            ) : (
              <Compass className="h-4 w-4 text-accent" />
            )}
            <span>VOYAGE</span>

            {gearMode !== 0 && (
              <span
                className="rounded-md px-1.5 py-0.5 text-[10px] leading-none font-extrabold text-white"
                style={{ backgroundColor: activeGearSpec.accentHex }}
              >
                {activeGearSpec.shortCode}
              </span>
            )}

            {activeHaki && (
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-md border ${
                  activeHaki === "observation"
                    ? "border-[#D91B7A] bg-[#D91B7A] text-white"
                    : activeHaki === "armament"
                    ? "border-[#FBBF24] bg-[#07050C] text-[#FDE047]"
                    : "border-[#DC2626] bg-[#DC2626] text-white"
                }`}
              >
                {activeHaki === "observation" ? (
                  <Eye className="h-3 w-3" />
                ) : activeHaki === "armament" ? (
                  <Shield className="h-3 w-3" />
                ) : (
                  <Zap className="h-3 w-3" />
                )}
              </span>
            )}

            <span ref={mobileBtnPctRef} className="text-accent tabular-nums">0%</span>
          </button>

          {mobileDockOpen && (
            <>
              <div
                aria-hidden="true"
                onClick={() => setMobileDockOpen(false)}
                className="fixed inset-0 z-[70] bg-[var(--color-scrim)] xl:hidden"
              />

              <div
                id="mobile-voyage-dock"
                role="dialog"
                aria-modal="true"
                aria-label="Voyage Map, Gear Shifter, and Haki Radio"
                style={{ ...mapColors, bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
                className="voyage-map fixed inset-x-3 z-[75] mx-auto max-h-[82dvh] max-w-md overflow-y-auto overscroll-contain rounded-2xl border-[3px] border-border-ink bg-surface p-3.5 shadow-[6px_7px_0_var(--color-shadow-cel)] xl:hidden"
              >
                {/* Sheet Header */}
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
                  <div className="flex items-center gap-2 font-mono text-xs font-extrabold tracking-wider text-ink uppercase">
                    <Compass className="h-4 w-4 text-accent" />
                    <span>VOYAGE DOCK</span>
                    {isGear2 && (
                      <span className="rounded bg-[#E11D48] px-1.5 py-0.5 text-[9px] text-white">
                        5× JET
                      </span>
                    )}
                    <span ref={mobileSheetPctRef} className="text-accent tabular-nums">0%</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileDockOpen(false)}
                    aria-label="Close Voyage Dock"
                    className="grid h-9 w-9 place-items-center rounded-xl border-2 border-border-ink bg-surface-alt text-ink active:scale-95"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* 1. Voyage Map Chapters */}
                {chapters.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-extrabold tracking-wider text-muted uppercase">
                      <span>VOYAGE MAP</span>
                      <span className="text-[10px] text-ink">
                        {chapters[activeChapter]?.short ?? chapters[activeChapter]?.label}
                      </span>
                    </div>
                    <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-alt">
                      <div
                        ref={mobileSheetBarRef}
                        className="voyage-route h-full w-full origin-left rounded-full"
                        style={{ transform: "scaleX(0)" }}
                      />
                    </div>
                    <nav aria-label="Mobile voyage map sections" className="grid grid-cols-2 gap-1.5">
                      {chapters.map((ch, idx) => {
                        const isCurrent = activeChapter === idx;
                        return (
                          <button
                            key={ch.id}
                            data-passed={idx < activeChapter || undefined}
                            aria-current={isCurrent ? "location" : undefined}
                            type="button"
                            onClick={() => {
                              setMobileDockOpen(false);
                              scrollToSection(ch.id, gearMode);
                            }}
                            className={`voyage-stop flex min-h-[38px] items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left font-mono text-[11px] font-extrabold transition-colors active:scale-[0.98] ${
                              isCurrent
                                ? "border-border-ink shadow-[2px_2px_0_var(--color-stroke-ink)]"
                                : "border-border-subtle bg-surface-alt text-ink"
                            }`}
                          >
                            <span className="truncate">{ch.short ?? ch.label}</span>
                            <span className="voyage-dot" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </nav>
                  </div>
                )}

                {/* 2. Global Gear Shifter */}
                {onSelectGear && (
                  <div className="mt-3 border-t border-border-subtle pt-3">
                    <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[10px] font-extrabold tracking-wider text-muted uppercase">
                      <span className="inline-flex items-center gap-1">
                        <Flame className="h-3.5 w-3.5 text-punch" />
                        GEARS
                      </span>
                      <div className="flex items-center gap-1.5">
                        {onToggleDrumSound && (
                          <button
                            type="button"
                            onClick={onToggleDrumSound}
                            aria-label={
                              drumSound
                                ? isGear5
                                  ? "Mute Gear 5 drums audio"
                                  : "Mute background music"
                                : isGear5
                                ? "Play Gear 5 drums audio"
                                : "Play background music"
                            }
                            className="inline-flex min-h-[26px] items-center gap-1 rounded-lg border border-border-ink bg-surface-alt px-2 py-0.5 text-[10px] font-extrabold text-accent active:scale-95"
                          >
                            {drumSound ? (
                              <Volume2 className="h-3 w-3" />
                            ) : (
                              <VolumeX className="h-3 w-3" />
                            )}
                            {drumSound ? (isGear5 ? "DRUMS ON" : "BGM ON") : "MUTED"}
                          </button>
                        )}
                        <span
                          className="rounded-md px-1.5 py-0.5 text-[10px] font-extrabold text-white"
                          style={{ backgroundColor: activeGearSpec.accentHex }}
                        >
                          {activeGearSpec.code}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5">
                      {PORTFOLIO_GEARS.map((g) => {
                        const active = g.level === gearMode;
                        return (
                          <button
                            key={g.level}
                            type="button"
                            onClick={(e) => {
                              if (g.level === 4) {
                                // The full-screen cut replaces the burst at the sheet button.
                                setMobileDockOpen(false);
                                mobileTriggerRef.current?.focus({ preventScroll: true });
                                onSelectGear(4, null);
                              } else {
                                onSelectGear(g.level, e.currentTarget);
                              }
                            }}
                            className={`flex min-h-[42px] items-center justify-center rounded-xl border-2 px-1 py-1.5 font-mono text-xs font-extrabold transition-[transform,background-color,border-color,color] duration-150 active:scale-95 ${
                              active
                                ? "border-border-ink text-white shadow-[2px_2px_0_var(--color-stroke-ink)]"
                                : "border-border-subtle bg-surface-alt text-ink"
                            }`}
                            style={active ? { backgroundColor: g.accentHex } : undefined}
                          >
                            {g.level === 0 ? "Base" : g.shortCode}
                          </button>
                        );
                      })}
                    </div>

                    <p className="mt-2 font-mono text-[10px] font-semibold text-muted">
                      {activeGearSpec.shortTip}
                    </p>
                  </div>
                )}

                {/* 3. Exclusive Haki Radio Switcher */}
                {onSelectHaki && (
                  <div className="mt-3 border-t border-border-subtle pt-3">
                    <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-extrabold tracking-wider text-muted uppercase">
                      <span>{activeHaki === "conqueror" ? "King’s Dominion" : "HAKI RADIO"}</span>
                      {activeHaki && (
                        <button
                          type="button"
                          onClick={(e) => onSelectHaki(null, e.currentTarget)}
                          className="rounded-md border border-punch/40 bg-surface-alt px-2 py-0.5 text-[10px] font-extrabold text-punch active:scale-95"
                        >
                          TURN OFF
                        </button>
                      )}
                    </div>
                    <div
                      role="radiogroup"
                      aria-label="Mobile global Haki mode"
                      className="grid grid-cols-3 gap-1.5"
                    >
                      {(
                        [
                          {
                            id: "observation",
                            label: "Observation",
                            sub: "X-Ray Specs",
                            icon: Eye,
                            activeClass: "border-[#D91B7A] bg-[#D91B7A] text-white",
                          },
                          {
                            id: "armament",
                            label: "Armament",
                            sub: "Hardened",
                            icon: Shield,
                            activeClass: "border-[#FBBF24] bg-[#07050C] text-[#FDE047]",
                          },
                          {
                            id: "conqueror",
                            label: "Conqueror",
                            sub: "Dominion",
                            icon: Zap,
                            activeClass: "border-[#DC2626] bg-[#DC2626] text-white",
                          },
                        ] as const
                      ).map((h) => {
                        const checked = activeHaki === h.id;
                        const Icon = h.icon;
                        return (
                          <button
                            key={h.id}
                            type="button"
                            role="radio"
                            aria-checked={checked}
                            onClick={(e) => {
                              onSelectHaki(checked ? null : h.id, e.detail || h.id === "conqueror" ? e.currentTarget : null);
                              if (!checked) {
                                setMobileDockOpen(false);
                                mobileTriggerRef.current?.focus({ preventScroll: true });
                              }
                            }}
                            className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-1.5 py-2 font-mono transition-[transform,background-color,border-color,color] duration-150 active:scale-95 ${
                              checked
                                ? `${h.activeClass} shadow-[2px_2px_0_var(--color-stroke-ink)]`
                                : "border-border-subtle bg-surface-alt text-ink"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span className="text-[10px] leading-tight font-extrabold">
                              {h.label}
                            </span>
                            <span
                              className={`text-[9px] leading-tight font-semibold ${
                                checked ? "opacity-90" : "text-muted"
                              }`}
                            >
                              {h.sub}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}

      {children}
    </div>
    </ElasticRegistryContext.Provider>
  );
}

/**
 * Bouncy Gear 5 Scroll-Reveal Wrapper.
 */
export function RubberScrollReveal({
  children,
  className = "",
  delayMs = 0,
  direction = "up",
  elastic = true,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  direction?: "up" | "left" | "right" | "pop";
  elastic?: boolean;
}) {
  const elasticRegistry = useContext(ElasticRegistryContext);
  const outerRef = useRef<HTMLDivElement | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const outer = outerRef.current;
    const node = ref.current;
    if (!node) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      setShown(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShown(true);
            if (!elastic) observer.unobserve(entry.target);
          }
          if (elastic && elasticRegistry && outer) {
            if (entry.isIntersecting) {
              elasticRegistry.current.add(outer);
            } else {
              elasticRegistry.current.delete(outer);
              outer.style.transform = "";
            }
          }
        }
      },
      { threshold: 0.08, rootMargin: "80px 0px -24px 0px" }
    );

    observer.observe(outer ?? node);
    return () => {
      observer.disconnect();
      if (elasticRegistry && outer) {
        elasticRegistry.current.delete(outer);
        outer.style.transform = "";
      }
    };
  }, [elastic, elasticRegistry]);

  const dirClass =
    direction === "left"
      ? "g5-reveal-left"
      : direction === "right"
      ? "g5-reveal-right"
      : direction === "pop"
      ? "g5-reveal-pop"
      : "g5-reveal-up";

  return (
    <div ref={outerRef} className={`${elastic ? "g5-scroll-elastic" : ""} ${className}`}>
      <div
        ref={ref}
        style={{ animationDelay: `${delayMs}ms` }}
        className={shown ? `${dirClass} opacity-100` : "opacity-0 translate-y-6"}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Gear 5 Elastic Hover Headline Words!
 */
export function ElasticHeroWords({
  words,
  highlightWords = [],
  onHighlightPop,
  className = "",
  highlightClassName = "rounded-2xl border-[3px] border-border-ink bg-surface px-3 py-0.5 text-accent shadow-[6px_7px_0_var(--color-shadow-cel)]",
}: {
  words: string[];
  highlightWords?: string[];
  onHighlightPop?: (el: Element | null) => void;
  className?: string;
  highlightClassName?: string;
}) {
  const [hoveredWord, setHoveredWord] = useState<number | null>(null);
  const [bounceKeys, setBounceKeys] = useState<Record<number, number>>({});

  return (
    <h1 className={className}>
      {words.map((word, idx) => {
        const isHighlight = highlightWords.includes(word);
        const isBouncing = hoveredWord === idx;
        return (
          <span
            key={`${word}-${idx}-${bounceKeys[idx] ?? 0}`}
            onMouseEnter={(e) => {
              setHoveredWord(idx);
              setBounceKeys((prev) => ({ ...prev, [idx]: (prev[idx] ?? 0) + 1 }));
              if (isHighlight) {
                onHighlightPop?.(e.currentTarget);
              }
            }}
            onMouseLeave={() => setHoveredWord((cur) => (cur === idx ? null : cur))}
            className={`inline-block cursor-pointer select-none transition-colors ${
              isBouncing ? "animate-g5-boing text-accent" : ""
            } ${isHighlight ? highlightClassName : ""}`}
          >
            {word}
          </span>
        );
      })}
    </h1>
  );
}

/**
 * Fun Bouncy Section Jumper with authentic One Piece Callout + Gear-aware scroll speed!
 */
export function RubberBounceDivider({
  targetId,
  label,
  sfx = "GOMU GOMU NO!",
  gearMode = 0,
  onBounce,
}: {
  targetId: string;
  label: string;
  sfx?: string;
  gearMode?: GearLevel;
  onBounce?: (el: Element | null) => void;
}) {
  return (
    <div className="relative z-20 -my-5 flex justify-center">
      <button
        type="button"
        onClick={(e) => {
          onBounce?.(e.currentTarget);
          scrollToSection(targetId, gearMode);
        }}
        className="rubber-pill group inline-flex items-center gap-2.5 rounded-full border-[3px] border-border-ink bg-surface px-5 py-2 font-mono text-xs font-extrabold text-ink shadow-[5px_5px_0_var(--color-shadow-cel)] hover:bg-accent hover:text-on-accent"
      >
        <span className="op-sfx-stamp text-xs sm:text-sm">{sfx}</span>
        <span>{label}</span>
        <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-1" />
      </button>
    </div>
  );
}
