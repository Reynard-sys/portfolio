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

  const statusPill = (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 font-mono text-[10px] font-extrabold transition-colors ${armamentOn
        ? "border-[#FBBF24] bg-black/80 text-[#FDE047] shadow-[3px_3px_0_#A855F7]"
        : drumsOn
          ? "border-[#DC2626] bg-[#DC2626] text-white shadow-[3px_3px_0_var(--color-stroke-ink)]"
          : "border-border-ink bg-surface-alt text-ink shadow-[2px_2px_0_var(--color-shadow-cel)]"
        }`}
    >
      {drumsOn ? (
        <>
          <Flame className="h-3 w-3" />
          GEAR 5 LIVE
        </>
      ) : (
        <>
          <span className="h-2 w-2 rounded-full bg-[var(--color-feedback-succ)]" />
          OPEN TO WORK
        </>
      )}
    </span>
  );

  return (
    <div
      className={`g3-stack-item relative mx-auto max-w-[395px] ${drumsOn && !armamentOn ? "drum-sway" : ""
        } rotate-[1.6deg]`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-3 left-6 z-20 h-6 w-16 -rotate-12 rounded-sm border-2 border-border-ink bg-punch/85 shadow-[2px_2px_0_var(--color-stroke-ink)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-3 right-6 z-20 h-6 w-16 rotate-12 rounded-sm border-2 border-border-ink bg-accent/85 shadow-[2px_2px_0_var(--color-stroke-ink)]"
      />
      <div
        data-dominion="poster"
        className={`poster-swing gear-reactive-frame relative overflow-visible rounded-xl border-[3.5px] border-border-ink bg-surface p-5 text-center landscape-phone:p-3.5 ${conqSurgeActive
          ? "haki-conqueror-surface"
          : armamentOn
            ? "haki-armament-surface"
            : "shadow-[12px_13px_0_var(--color-stroke-ink)]"
          }`}
      >
        {/* Conqueror's Haki Crackling Red & Black Lightning Overlay around Poster */}
        <ConquerorLightningOverlay
          active={conqSurgeActive}
          burstKey={conqBurstKey}
          durationMs={740}
        />
        <ArmamentShineOverlay active={armamentOn} variant="hero" />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 font-mono text-[10px] font-extrabold landscape-phone:hidden ${armamentOn ? "text-[#FDE047]" : "text-muted"
              }`}
          >
            SHONEN ISSUE · NO. 1044
          </span>
          {statusPill}
        </div>

        <div
          className={`relative z-10 mt-2 font-display text-4xl font-extrabold tracking-[0.16em] sm:text-5xl landscape-phone:text-[28px] ${armamentOn
            ? "text-white drop-shadow-[0_2px_10px_rgba(251,191,36,0.45)]"
            : "text-ink"
            }`}
        >
          WANTED
        </div>

        {/* Framed Portrait Window */}
        <div
          data-dominion-portrait=""
          className={`relative z-10 mt-3 aspect-[4/4.2] w-full overflow-hidden rounded-lg border-[3px] border-border-ink bg-surface-alt transition-[border-color,box-shadow] duration-300 ${armamentOn ? "haki-armament-photo-frame" : ""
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
              className="absolute right-3 bottom-3 z-20 inline-flex motion-reduce:hidden min-h-11 -rotate-3 items-center gap-1.5 rounded-lg border-2 border-[#ff1745] bg-[#100818] px-3 font-display text-sm font-extrabold text-white shadow-[3px_4px_0_#ff1745] active:translate-y-0.5"
            >
              <Zap className="size-4 fill-[#ffda44] text-[#ffda44]" />
              Unleash Haki
            </button>
          ) : (
            <span
              aria-hidden="true"
              className={`op-sfx-stamp pointer-events-none absolute right-2 bottom-2 z-20 rounded-md border-2 px-2 py-0.5 text-sm -rotate-6 ${armamentOn
                ? "border-[#FBBF24] bg-black/85"
                : conqSurgeActive
                  ? "border-[#DC2626] bg-[#090512]"
                  : "border-border-ink bg-surface/92"
                }`}
            >
              {conqSurgeActive ? "HAOSHOKU!!" : drumsOn
                ? "GEAR 5!!" : isDark ? "ZEHAHAHA!" : "SHI SHI SHI!"}
            </span>
          )}
        </div>

        <div
          className={`relative z-10 mt-3 font-mono text-xs font-extrabold tracking-[0.26em] ${armamentOn ? "text-[#E9DFFC]" : "text-muted"
            }`}
        >
          {drumsOn ? "AWAKENED · SUN GOD NIKA" : "DEAD OR ALIVE"}
        </div>

        <div
          className={`relative z-10 mt-1 font-display text-xl font-extrabold uppercase tracking-tight sm:text-2xl ${armamentOn ? "text-white" : "text-ink"
            }`}
        >
          REYNARD JOHN RABANAL
        </div>
        <div
          className={`relative z-10 mt-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${armamentOn ? "text-[#C4B5FD]" : "text-muted"
            }`}
        >
          FULL-STACK · AI · WEB3 DEV · AGENTIC DEVELOPER
        </div>

        <div
          className={`relative z-10 mt-2 flex items-center justify-center gap-2 border-t-2 border-dashed pt-2.5 ${armamentOn ? "border-[#FBBF24]/55" : "border-border-ink"
            }`}
        >
          <span
            className={`font-mono text-2xl font-extrabold tracking-tight whitespace-nowrap tabular-nums landscape-phone:text-lg ${armamentOn ? "text-[#FDE047]" : "text-accent"
              }`}
          >
            {isDark ? "฿ 3,996,000,000-" : "฿ 3,000,000,000-"}
          </span>
        </div>
      </div>
    </div>
  );
});
