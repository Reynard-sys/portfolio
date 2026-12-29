"use client";

import { saveData, whenIdle } from "@/lib/calm";
import { useWording } from "@/lib/content/wording";
import React, { useEffect, useRef, useState } from "react";
import { Flame, Zap } from "lucide-react";
import { ArmamentShineOverlay, ConquerorLightningOverlay } from "./HakiEffects";

interface HeroPortraitProps {
  isDark: boolean;
  drumsOn: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  onReleaseHaki?: (el: Element) => void;
  /** Override outer poster tilt (defaults to `rotate-[1.4deg]`). */
  tiltClassName?: string;
  /** Hide wall masking tape when the poster floats airborne in the hero edition. */
  airborne?: boolean;
}

const PORTRAIT_DEFAULT = "/images/portrait-default.webp";
const PORTRAIT_DEFAULT_ARMAMENT = "/images/portrait-default-armament.webp";
const PORTRAIT_DEFAULT_OBSERVATION = "/images/portrait-default-observation.webp";
const PORTRAIT_GEAR5 = "/images/portrait-gear5.webp";
const PORTRAIT_GEAR5_ARMAMENT = "/images/portrait-armament.webp";
const PORTRAIT_GEAR5_OBSERVATION = "/images/portrait-gear5-observation.webp";

// Matches GlobalObservationCursor's 156px circular X-Ray lens diameter
const XRAY_LENS_RADIUS = 78;

function getCumulativeLinearMatrix(el: HTMLElement): {
  a: number;
  b: number;
  c: number;
  d: number;
} {
  let mat = new DOMMatrix();
  const chain: HTMLElement[] = [];
  let cur: HTMLElement | null = el;
  while (cur && cur !== document.documentElement) {
    chain.push(cur);
    cur = cur.parentElement;
  }
  for (let i = chain.length - 1; i >= 0; i--) {
    const t = window.getComputedStyle(chain[i]).transform;
    if (t && t !== "none") {
      const m = new DOMMatrix(t);
      mat = mat.multiply(new DOMMatrix([m.a, m.b, m.c, m.d, 0, 0]));
    }
  }
  return { a: mat.a, b: mat.b, c: mat.c, d: mat.d };
}

/**
 * Multi-layer portrait renderer:
 * 1. Base layer: swaps between Default <-> Gear 5 cleanly right inside the
 *    whole-site Vincent Chansard impact frame cut (~150ms) with crackling
 *    Conqueror's Haki lightning around the poster.
 * 2. Armament layer: matches the active pose (Default Armament when Gear 5 is OFF,
 *    Gear 5 Armament when Gear 5 is ON) and wipes smoothly & fast from
 *    BOTTOM to TOP (280ms clip-path inset, ZERO bounce!) with a rising
 *    Busoshoku Koka obsidian/violet sheen seam.
 * 3. Observation X-Ray layer: when Observation Haki is ON, reveals the matching
 *    skeleton portrait (Default or Gear 5) clipped 1:1 inside the global 156px
 *    X-Ray cursor lens.
 */
function PortraitImageStack({
  baseIsGear5,
  armamentOn,
  observationOn,
  drumsOn,
  seamWaveKey,
}: {
  baseIsGear5: boolean;
  armamentOn: boolean;
  observationOn: boolean;
  drumsOn: boolean;
  seamWaveKey: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const xrayImgRef = useRef<HTMLImageElement | null>(null);
  // Mounted once the page is idle (or on the first Armament), so the initial load never
  // fetches the other portraits and the first power never waits for one.
  const [armamentMounted, setArmamentMounted] = useState(armamentOn);

  useEffect(() => {
    if (armamentOn) setArmamentMounted(true);
  }, [armamentOn]);

  const own = useWording("hero");
  const armamentSrc = baseIsGear5
    ? own.gear5Armament || PORTRAIT_GEAR5_ARMAMENT
    : own.portraitArmament || PORTRAIT_DEFAULT_ARMAMENT;
  const observationSrc = baseIsGear5
    ? own.gear5Observation || PORTRAIT_GEAR5_OBSERVATION
    : own.portraitObservation || PORTRAIT_DEFAULT_OBSERVATION;

  const gear5Src = own.gear5 || PORTRAIT_GEAR5;
  const warmed = useRef<HTMLImageElement[]>([]);
  useEffect(() => {
    if (saveData()) return;
    return whenIdle(() => {
      setArmamentMounted(true);
      warmed.current = [gear5Src, own.gear5Armament || PORTRAIT_GEAR5_ARMAMENT, observationSrc].map((src) => {
        const img = new Image();
        img.src = src;
        img.decode().catch(() => {});
        return img;
      });
    }, 3000);
  }, [gear5Src, own.gear5Armament, observationSrc]);

  useEffect(() => {
    const img = xrayImgRef.current;
    if (!observationOn) {
      if (img) {
        img.style.opacity = "0";
        img.style.clipPath = "circle(0px at -200px -200px)";
      }
      return;
    }

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches
    ) {
      return;
    }

    let pointerX = -9999;
    let pointerY = -9999;
    let pointerActive = false;
    let rafId = 0;
    let moveRafId = 0;
    let cachedRect: DOMRect | null = null;
    let cachedMatrix: { a: number; b: number; c: number; d: number } | null = null;

    const invalidateGeometry = () => {
      cachedRect = null;
      cachedMatrix = null;
    };

    const hideLayer = () => {
      const node = xrayImgRef.current;
      if (!node) return;
      node.style.opacity = "0";
      node.style.clipPath = "circle(0px at -200px -200px)";
    };

    const syncClip = () => {
      const container = containerRef.current;
      const node = xrayImgRef.current;
      if (!container || !node || !pointerActive || document.hidden) {
        hideLayer();
        return false;
      }

      // Only re-measure rect & ancestor transform matrix per frame when Drum Sway is active;
      // otherwise reuse cached geometry until scroll/resize invalidates it.
      const rect = drumsOn
        ? container.getBoundingClientRect()
        : (cachedRect ??= container.getBoundingClientRect());
      const pad = XRAY_LENS_RADIUS + 8;
      const inRange =
        pointerX >= rect.left - pad &&
        pointerX <= rect.right + pad &&
        pointerY >= rect.top - pad &&
        pointerY <= rect.bottom + pad;

      if (!inRange) {
        hideLayer();
        return false;
      }

      const { a, b, c, d } = drumsOn
        ? getCumulativeLinearMatrix(container)
        : (cachedMatrix ??= getCumulativeLinearMatrix(container));
      const det = a * d - b * c;
      const dx = pointerX - (rect.left + rect.width / 2);
      const dy = pointerY - (rect.top + rect.height / 2);

      let localX: number;
      let localY: number;
      let radius = XRAY_LENS_RADIUS;

      if (Math.abs(det) > 1e-6) {
        localX = (d * dx - c * dy) / det + container.offsetWidth / 2;
        localY = (-b * dx + a * dy) / det + container.offsetHeight / 2;
        const scale = Math.sqrt(Math.abs(det)) || 1;
        radius = XRAY_LENS_RADIUS / scale;
      } else {
        localX = pointerX - rect.left;
        localY = pointerY - rect.top;
      }

      node.style.opacity = "1";
      node.style.clipPath = `circle(${radius.toFixed(2)}px at ${localX.toFixed(2)}px ${localY.toFixed(2)}px)`;
      return true;
    };

    const stopRaf = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (moveRafId) {
        cancelAnimationFrame(moveRafId);
        moveRafId = 0;
      }
    };

    const ensureSwaySync = () => {
      if (!drumsOn || rafId) return;
      const tick = () => {
        if (document.hidden) {
          rafId = 0;
          return;
        }
        const stillInRange = syncClip();
        if (stillInRange && drumsOn) {
          rafId = requestAnimationFrame(tick);
        } else {
          rafId = 0;
        }
      };
      rafId = requestAnimationFrame(tick);
    };

    const flushPointer = () => {
      moveRafId = 0;
      const inRange = syncClip();
      if (inRange) {
        ensureSwaySync();
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onMove = (e: MouseEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
      pointerActive = true;
      if (!moveRafId) moveRafId = requestAnimationFrame(flushPointer);
    };

    const onScroll = () => {
      invalidateGeometry();
      if (!pointerActive) return;
      if (!moveRafId) moveRafId = requestAnimationFrame(flushPointer);
    };

    const onLeave = () => {
      pointerActive = false;
      stopRaf();
      hideLayer();
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", invalidateGeometry, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    return () => {
      stopRaf();
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", invalidateGeometry);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [observationOn, drumsOn]);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      {/* Base Layer: Default or Gear 5 Portrait */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={baseIsGear5 ? gear5Src : own.portrait || PORTRAIT_DEFAULT}
        alt={
          baseIsGear5
            ? "Reynard John Rabanal — Gear 5 Awakened Portrait"
            : "Reynard John Rabanal — Default Portrait"
        }
        width={780}
        height={780}
        decoding="async"
        fetchPriority="high"
        className="h-full w-full object-cover object-top"
      />

      {/* Top Layer: Matching Armament Haki Portrait — clipped away until Armament turns on */}
      {armamentMounted && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={armamentSrc}
          alt={
            baseIsGear5
              ? "Reynard John Rabanal — Gear 5 Armament Haki Portrait"
              : "Reynard John Rabanal — Armament Haki Portrait"
          }
          width={780}
          height={780}
          decoding="async"
          aria-hidden={!armamentOn}
          className={`armament-wipe-layer pointer-events-none absolute inset-0 z-10 h-full w-full object-cover object-top ${
            armamentOn ? "armament-wipe-active" : ""
          }`}
        />
      )}

      {/* Observation Haki X-Ray Skeleton Layer — Clipped 1:1 inside the global 156px X-Ray cursor */}
      {observationOn && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          ref={xrayImgRef}
          src={observationSrc}
          alt={
            baseIsGear5
              ? "Reynard John Rabanal — Gear 5 Observation Haki X-Ray Portrait"
              : "Reynard John Rabanal — Observation Haki X-Ray Portrait"
          }
          width={780}
          height={780}
          decoding="async"
          aria-hidden="true"
          style={{
            opacity: 0,
            clipPath: "circle(0px at -200px -200px)",
          }}
          className="pointer-events-none absolute inset-0 z-15 h-full w-full object-cover object-top will-change-[clip-path]"
        />
      )}

      {/* Rising Busoshoku Koka Metallic Seam Line tracking the bottom-to-top wipe */}
      {seamWaveKey > 0 && armamentOn && (
        <div
          key={seamWaveKey}
          aria-hidden="true"
          className="armament-seam-wave pointer-events-none absolute inset-0 z-15 flex items-start"
        >
          <div
            className="h-4 w-full"
            style={{
              background:
                "linear-gradient(180deg, rgba(251,191,36,0) 0%, rgba(251,191,36,0.92) 32%, rgba(168,85,247,0.95) 58%, rgba(8,5,16,0.9) 82%, rgba(8,5,16,0) 100%)",
              boxShadow: "0 0 18px rgba(168, 85, 247, 0.85)",
            }}
          />
        </div>
      )}
    </div>
  );
}

function BerrySymbol({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 88"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Calligraphic double-struck One Piece Berry (฿) symbol matching the poster reference */}
      <path
        d="M27.5 14.5C27.5 8.2 31.8 4 36.8 4C40.3 4 42.6 6.2 42.6 9.1C42.6 11.7 40.5 13.5 38.2 13.5C36.4 13.5 35.1 12.2 35.1 10.6C35.1 9.5 35.7 8.8 36.5 8.5C35.5 7.9 33.4 8.5 33.4 13.2V73.6C33.4 79.9 29.1 84 24.1 84C20.5 84 18.2 81.8 18.2 78.9C18.2 76.2 20.3 74.4 22.6 74.4C24.4 74.4 25.7 75.7 25.7 77.3C25.7 78.4 25.1 79.1 24.3 79.4C25.4 80 27.5 79.4 27.5 74.7V14.5Z"
        fill="currentColor"
      />
      <path
        d="M20.2 19.5H24.6V69.5H20.2V19.5Z"
        fill="currentColor"
      />
      <path
        d="M11 26.5C12.8 23.2 16.5 21.2 21.8 21.2H35.2C44.8 21.2 50.8 25.4 50.8 32.8C50.8 38.2 47.4 41.8 42.2 43.3C49.2 44.8 53.6 49.4 53.6 56.2C53.6 64.9 46.6 70.2 35.4 70.2H18.4C14.8 70.2 11.9 68.7 10.2 66.2C11.6 64.8 13.3 64.3 15.1 64.8C16.2 65.1 17.5 65.3 19.5 65.3H34.4C41.8 65.3 46.2 61.8 46.2 55.9C46.2 50.1 41.8 46.6 34.1 46.6H19.6V41.6H33.5C40.1 41.6 43.8 38.6 43.8 33.4C43.8 28.4 40.2 26 33.8 26H21.2C18.1 26 15.8 27.1 14.3 29.1L11 26.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * Hero Portrait Frame featuring Reynard's compressed WebP portraits:
 * - Default: portrait-default.webp
 * - Gear 5: portrait-gear5.webp (swaps mid-cut during whole-site Vincent Chansard impact frames + Conqueror's Haki lightning)
 * - Armament Haki: portrait-armament.webp (fast, smooth bottom-to-top Busoshoku wipe with zero bounce)
 */
export const HeroPortraitFrame = React.memo(function HeroPortraitFrame({
  isDark,
  drumsOn,
  armamentOn = false,
  observationOn = false,
  onReleaseHaki,
  tiltClassName = "rotate-[1.4deg]",
  airborne = false,
}: HeroPortraitProps) {
  // Base photo follows Gear 5 (swaps cleanly at Frame 3 of the whole-site Chansard impact frames!)
  const [baseIsGear5, setBaseIsGear5] = useState(drumsOn);
  const [conqSurgeActive, setConqSurgeActive] = useState(false);
  const [conqBurstKey, setConqBurstKey] = useState(0);
  const [seamWaveKey, setSeamWaveKey] = useState(0);

  const prevDrumsRef = useRef(drumsOn);
  const prevArmamentRef = useRef(armamentOn);
  const timersRef = useRef<number[]>([]);

  // Synchronize Default <-> Gear 5 portrait swap with whole-site Chansard impact frames + Conqueror's lightning
  useEffect(() => {
    if (prevDrumsRef.current === drumsOn) return;
    prevDrumsRef.current = drumsOn;

    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion) {
      setBaseIsGear5(drumsOn);
      setConqSurgeActive(false);
      return;
    }

    if (drumsOn) {
      // Pure Canvas 2D Gear 5 awakening impact frames run opaque 0..624ms (white blowout 414..492ms);
      // swap portrait cleanly behind the opaque blowout (~445ms) so it bursts live at 624ms!
      setConqSurgeActive(true);
      setConqBurstKey((k) => k + 1);

      const swapId = window.setTimeout(() => setBaseIsGear5(true), 445);
      const endId = window.setTimeout(() => setConqSurgeActive(false), 1280);
      timersRef.current.push(swapId, endId);
    } else {
      setBaseIsGear5(false);
      setConqSurgeActive(false);
    }

    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, [drumsOn]);

  // Trigger rising Busoshoku Koka metallic seam line when Armament turns ON (no bounce!)
  useEffect(() => {
    if (prevArmamentRef.current === armamentOn) return;
    prevArmamentRef.current = armamentOn;
    if (armamentOn) {
      setSeamWaveKey((k) => k + 1);
    }
  }, [armamentOn]);

  const statusStamp = (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[3px] border-[2.5px] px-2.5 py-1 font-mono text-[10px] leading-none font-extrabold tracking-[0.12em] uppercase transition-colors sm:text-[11px] ${
        armamentOn
          ? "border-[#FBBF24] bg-black/90 text-[#FDE047] shadow-[3px_3px_0_#A855F7]"
          : drumsOn
            ? "border-[#DC2626] bg-[#DC2626] text-white shadow-[3px_3px_0_var(--color-stroke-ink)]"
            : "border-[#245133] bg-[#F6EBD5]/95 text-[#245133] outline-1 outline-offset-[-4px] outline-[#245133]/55 shadow-[0_2px_6px_rgba(33,28,25,0.22)]"
      }`}
    >
      {drumsOn ? (
        <>
          <Flame className="h-3 w-3 shrink-0" />
          GEAR 5 LIVE
        </>
      ) : (
        <>
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#245133]"
          />
          OPEN TO WORK
        </>
      )}
    </span>
  );

  return (
    <div
      className={`g3-stack-item @container relative mx-auto w-full max-w-[395px] ${
        drumsOn && !armamentOn ? "drum-sway" : ""
      } ${tiltClassName}`}
    >
      {/* Wall masking tape (hidden when airborne in the Special Edition hero) */}
      {!airborne && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-3 left-6 z-30 h-5 w-14 -rotate-12 rounded-sm border-2 border-[#2a1a0a]/80 bg-[#e6d5b1]/90 shadow-[2px_2px_0_rgba(27,17,54,0.35)]"
        />
      )}

      {/* Deep green rubber availability stamp near the top edge (keeps face & WANTED clear) */}
      <div
        className={`absolute z-30 ${
          airborne
            ? "-top-4 right-2 -rotate-[5deg] sm:-top-4.5 sm:right-3"
            : "-top-8 right-1"
        }`}
      >
        {statusStamp}
      </div>

      <div
        data-dominion="poster"
        style={{ "--wanted-slice": "26px" } as React.CSSProperties}
        className={`op-wanted-parchment poster-swing gear-reactive-frame relative flex w-full flex-col items-center overflow-visible rounded-[3px] px-5 pt-6 pb-7 text-center sm:px-7 sm:pt-7 sm:pb-8 landscape-phone:px-4 landscape-phone:pt-4 landscape-phone:pb-5 ${
          conqSurgeActive
            ? "haki-conqueror-surface"
            : armamentOn
              ? "haki-armament-surface"
              : airborne
                ? "shadow-[-10px_14px_22px_rgba(22,14,6,0.32),0_18px_36px_rgba(16,10,4,0.28)]"
                : "shadow-[12px_14px_24px_rgba(18,10,4,0.42),6px_7px_0_rgba(27,17,54,0.48)]"
        }`}
      >
        {/* Conqueror's Haki Crackling Red & Black Lightning Overlay around Poster */}
        <ConquerorLightningOverlay
          active={conqSurgeActive}
          burstKey={conqBurstKey}
          durationMs={740}
        />
        <ArmamentShineOverlay active={armamentOn} variant="hero" />

        {/* Top Parchment Band — "WANTED" */}
        <div
          className={`relative z-20 font-wanted text-[14.2cqw] leading-none font-normal tracking-[0.08em] select-none ${
            armamentOn
              ? "text-[#FDE047] drop-shadow-[0_2px_10px_rgba(251,191,36,0.5)]"
              : "text-[#382611]"
          }`}
        >
          WANTED
        </div>

        {/* Framed Portrait Window with authentic weathered sepia border */}
        <div
          data-dominion-portrait=""
          className={`relative z-20 mt-4 aspect-[1.08/1] w-full overflow-hidden border-[2.5px] bg-[#d8c39b] transition-[border-color,box-shadow] duration-300 sm:mt-5 ${
            armamentOn
              ? "haki-armament-photo-frame border-[#FBBF24]"
              : "border-[#3d2b15] shadow-[inset_0_0_0_1px_rgba(255,244,214,0.35),0_1px_3px_rgba(38,22,8,0.28)]"
          }`}
        >
          <PortraitImageStack
            baseIsGear5={baseIsGear5}
            armamentOn={armamentOn}
            observationOn={observationOn}
            drumsOn={drumsOn}
            seamWaveKey={seamWaveKey}
          />

          {/* Dedicated metallic shining sweep directly over the photo container */}
          <ArmamentShineOverlay active={armamentOn} variant="photo" />

          {onReleaseHaki ? (
            <button
              type="button"
              onClick={(event) => onReleaseHaki(event.currentTarget)}
              className="absolute right-2.5 bottom-2.5 z-20 inline-flex motion-reduce:hidden min-h-10 -rotate-3 items-center gap-1.5 rounded-lg border-2 border-[#ff1745] bg-[#100818] px-2.5 font-display text-xs font-extrabold text-white shadow-[3px_4px_0_#ff1745] active:translate-y-0.5"
            >
              <Zap className="size-3.5 fill-[#ffda44] text-[#ffda44]" />
              Unleash Haki
            </button>
          ) : (
            <span
              aria-hidden="true"
              className={`op-sfx-stamp pointer-events-none absolute right-2 bottom-2 z-20 rounded-md border-2 px-2 py-0.5 text-xs sm:text-sm -rotate-6 ${armamentOn
                ? "border-[#FBBF24] bg-black/85"
                : conqSurgeActive
                  ? "border-[#DC2626] bg-[#090512]"
                  : "border-[#2a1a0a] bg-[#fcf4df]/92"
                }`}
            >
              {conqSurgeActive ? "HAOSHOKU!!" : drumsOn
                ? "GEAR 5!!" : isDark ? "ZEHAHAHA!" : "SHI SHI SHI!"}
            </span>
          )}
        </div>

        {/* Bottom Parchment Band — generous vertical spacing for status, name, roles, divider & bounty */}
        <div className="relative z-20 mt-5 flex w-full flex-col items-center sm:mt-6">
          <div
            className={`font-mono text-[3.7cqw] leading-none font-semibold tracking-[0.28em] uppercase ${
              armamentOn ? "text-[#E9DFFC]" : "text-[#3B2915]"
            }`}
          >
            {drumsOn ? "AWAKENED · SUN GOD NIKA" : "DEAD OR ALIVE"}
          </div>

          <div
            className={`mt-2.5 font-wanted text-[6.7cqw] leading-[1.1] font-normal tracking-[0.015em] whitespace-nowrap sm:mt-3 ${
              armamentOn
                ? "text-white drop-shadow-[0_2px_8px_rgba(168,85,247,0.45)]"
                : "text-[#0D0803]"
            }`}
          >
            Reynard John Rabanal
          </div>

          <div
            className={`mt-2 font-mono text-[3.25cqw] leading-none font-semibold tracking-[0.16em] uppercase whitespace-nowrap sm:mt-2.5 ${
              armamentOn ? "text-[#C4B5FD]" : "text-[#3B2915]"
            }`}
          >
            FULL STACK - AI - WEB3 - AGENTIC
          </div>

          <div
            aria-hidden="true"
            className={`my-3.5 h-[1.5px] w-[92%] sm:my-4 ${
              armamentOn ? "bg-[#FBBF24]/50" : "bg-[#7A5D34]/50"
            }`}
          />

          <div
            className={`flex items-center justify-center gap-2.5 sm:gap-3 ${
              armamentOn ? "text-[#FDE047]" : "text-[#0D0803]"
            }`}
          >
            <BerrySymbol className="h-[10.5cqw] w-auto shrink-0" />
            <span className="font-wanted text-[9.8cqw] leading-none font-normal tracking-[0.02em] whitespace-nowrap tabular-nums">
              {isDark ? "3,996,000,000-" : "3,000,000,000-"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});
