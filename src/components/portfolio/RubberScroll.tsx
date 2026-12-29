"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { GearLevel, HakiKind } from "./portfolioData";
import { isLowEndDevice } from "@/lib/perfProfile";

const GearHoverEffects = dynamic(
  () => import("./GearHoverEffects").then((m) => m.GearHoverEffects),
  { ssr: false }
);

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
 * Page-wide scroll stage: progress ribbon, elastic scroll springs, speed lines and
 * the ambient Gear effects. `pageKey` changes on navigation so the observers pick up
 * the new page's sections.
 */
export function Gear5ScrollStage({
  children,
  gearMode = 0,
  gearBurst = null,
  activeHaki = null,
  pageKey = "",
}: {
  children: React.ReactNode;
  gearMode?: GearLevel;
  gearBurst?: { level: GearLevel; duration: number } | null;
  activeHaki?: HakiKind | null;
  pageKey?: string;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const topProgressRef = useRef<HTMLDivElement | null>(null);
  const speedLinesRef = useRef<HTMLDivElement | null>(null);
  const visibleElasticNodesRef = useRef<Set<HTMLElement>>(new Set());

  const [bounceHint, setBounceHint] = useState<string | null>(null);
  // Read by the scroll loop, so a new Gear never tears it down and measures the page mid-switch
  const gearRef = useRef(gearMode);
  gearRef.current = gearMode;
  const isGear5 = gearMode === 5;
  const isGear4 = gearMode === 4;
  const isGear2 = gearMode === 2;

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
  }, [pageKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const weakDevice = isCoarsePointer || isLowEndDevice();
    const skipBaseSpring = () => weakDevice && gearRef.current === 0;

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
    let current = 0;

    const measureLayout = () => {
      cachedDocH = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      cachedChapterTops = Array.from(
        document.querySelectorAll("#main-content section[id]"),
        (el) => el.getBoundingClientRect().top + window.scrollY
      );
    };

    const applyProgressDom = (frac: number) => {
      if (topProgressRef.current) {
        topProgressRef.current.style.transform = `scaleX(${frac.toFixed(4)})`;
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
      if (reduced || document.hidden) {
        clearElasticTransforms();
        return;
      }

      const gearMode = gearRef.current;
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
      // On coarse touch or low-end devices in Base mode (0), skip skew so native momentum scroll stays fluid.
      if (!skipBaseSpring()) {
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

      const probe = y + chapterProbe();
      let next = 0;
      cachedChapterTops.forEach((top, i) => {
        if (top <= probe) next = i;
      });
      if (scrolling && next !== current && !reduced && gearRef.current !== 0 && y > 120) {
        setBounceHint(SCROLL_OP_CALLOUTS[next % SCROLL_OP_CALLOUTS.length]);
        window.clearTimeout(hintTimer);
        hintTimer = window.setTimeout(() => setBounceHint(null), 600);
      }
      current = next;
    };

    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      velocity = Math.max(-55, Math.min(55, dy));

      const gearMode = gearRef.current;
      if (!reduced && gearMode !== 0 && Math.abs(dy) > (gearMode === 2 ? 4 : 24)) {
        setSpeedLinesVisible(true);
      }

      if (!scrollHudRaf) {
        scrollHudRaf = requestAnimationFrame(() => {
          scrollHudRaf = 0;
          updateScrollHud(true);
        });
      }
      if (!reduced && (!skipBaseSpring() || speedLinesOn)) {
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
  }, [pageKey]);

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
      {(gearMode === 2 || gearMode === 4) && <GearHoverEffects gearMode={gearMode} />}
      {/* Top Elastic Rubber Scroll Progress Ribbon (GPU transform scaleX, zero layout thrash!) */}
      <div
        aria-hidden="true"
        data-scroll-ribbon=""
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
