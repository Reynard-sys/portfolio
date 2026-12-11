"use client";

import React, { useEffect, useRef, useState } from "react";
import { Flame, Shield, Sparkles, Zap } from "lucide-react";
import { ArmamentShineOverlay, ConquerorLightningOverlay } from "./HakiEffects";

interface HeroPortraitProps {
  variant:
  | "hagoromo"
  | "wanted"
  | "moon-cutout"
  | "wanted-clouds"
  | "wanted-manga"
  | "wanted-pedestal";
  isDark: boolean;
  drumsOn: boolean;
  armamentOn?: boolean;
  bountyOverride?: string;
  roleOverride?: string;
  onActionImpact?: (el: Element | null, sfxLabel?: string) => void;
}

const PORTRAIT_DEFAULT = "/images/portrait-default.webp";
const PORTRAIT_DEFAULT_ARMAMENT = "/images/portrait-default-armament.webp";
const PORTRAIT_GEAR5 = "/images/portrait-gear5.webp";
const PORTRAIT_GEAR5_ARMAMENT = "/images/portrait-armament.webp";

/**
 * Dual-layer portrait renderer:
 * 1. Base layer: swaps between Default <-> Gear 5 cleanly right inside the
 *    whole-site Vincent Chansard impact frame cut (~150ms) with crackling
 *    Conqueror's Haki lightning around the poster.
 * 2. Armament layer: matches the active pose (Default Armament when Gear 5 is OFF,
 *    Gear 5 Armament when Gear 5 is ON) and wipes smoothly & fast from
 *    BOTTOM to TOP (280ms clip-path inset, ZERO bounce!) with a rising
 *    Busoshoku Koka obsidian/violet sheen seam.
 */
function PortraitImageStack({
  baseIsGear5,
  armamentOn,
  seamWaveKey,
}: {
  baseIsGear5: boolean;
  armamentOn: boolean;
  seamWaveKey: number;
}) {
  const armamentSrc = baseIsGear5
    ? PORTRAIT_GEAR5_ARMAMENT
    : PORTRAIT_DEFAULT_ARMAMENT;

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Base Layer: Default or Gear 5 Portrait */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={baseIsGear5 ? PORTRAIT_GEAR5 : PORTRAIT_DEFAULT}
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

      {/* Top Layer: Matching Armament Haki Portrait — Smooth, fast bottom-to-top Busoshoku Koka wipe (zero bounce) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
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
export function HeroPortraitFrame({
  variant,
  isDark,
  drumsOn,
  armamentOn = false,
  bountyOverride,
  roleOverride,
}: HeroPortraitProps) {
  // Base photo follows Gear 5 (swaps cleanly at Frame 3 of the whole-site Chansard impact frames!)
  const [baseIsGear5, setBaseIsGear5] = useState(drumsOn);
  const [conqSurgeActive, setConqSurgeActive] = useState(false);
  const [conqBurstKey, setConqBurstKey] = useState(0);
  const [seamWaveKey, setSeamWaveKey] = useState(0);

  const prevDrumsRef = useRef(drumsOn);
  const prevArmamentRef = useRef(armamentOn);
  const timersRef = useRef<number[]>([]);

  // Warm-cache all 4 compressed WebP portraits immediately on mount
  useEffect(() => {
    [
      PORTRAIT_DEFAULT,
      PORTRAIT_DEFAULT_ARMAMENT,
      PORTRAIT_GEAR5,
      PORTRAIT_GEAR5_ARMAMENT,
    ].forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, []);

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
      {armamentOn ? (
        <>
          <Shield className="h-3 w-3 text-[#FBBF24]" />
          KOKA ACTIVE
        </>
      ) : drumsOn ? (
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

  // WANTED POSTER HERO PORTRAIT VARIANTS
  if (
    variant === "wanted" ||
    variant === "wanted-clouds" ||
    variant === "wanted-manga" ||
    variant === "wanted-pedestal"
  ) {
    const isClouds = variant === "wanted-clouds";
    const isManga = variant === "wanted-manga";
    const isPedestal = variant === "wanted-pedestal";

    return (
      <div
        className={`g3-stack-item relative mx-auto max-w-[395px] ${drumsOn && !armamentOn ? "drum-sway" : ""
          } ${isManga ? "rotate-[1.6deg]" : ""}`}
      >
        {isClouds && (
          <svg
            viewBox="0 0 130 82"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute -top-9 -right-7 z-30 h-20 w-32 rotate-[15deg] drop-shadow-[4px_4px_0_var(--color-shadow-cel)]"
          >
            <path
              d="M28 54C32 22 48 10 65 10C82 10 98 22 102 54Z"
              fill="#FCD34D"
              stroke="#1B1136"
              strokeWidth="4.5"
            />
            <path
              d="M28 44C48 52 82 52 102 44V54C82 62 48 62 28 54Z"
              fill="#DC2626"
              stroke="#1B1136"
              strokeWidth="4"
            />
            <ellipse
              cx="65"
              cy="56"
              rx="58"
              ry="13"
              fill="#FBBF24"
              stroke="#1B1136"
              strokeWidth="4.5"
            />
          </svg>
        )}

        {isManga ? (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-3 left-6 z-20 h-6 w-16 -rotate-12 rounded-sm border-2 border-border-ink bg-punch/85 shadow-[2px_2px_0_var(--color-stroke-ink)]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-3 right-6 z-20 h-6 w-16 rotate-12 rounded-sm border-2 border-border-ink bg-accent/85 shadow-[2px_2px_0_var(--color-stroke-ink)]"
            />
          </>
        ) : (
          <span
            aria-hidden="true"
            className="absolute -top-2.5 left-1/2 z-20 h-5 w-5 -translate-x-1/2 rounded-full border-[2.5px] border-border-ink bg-punch shadow-[2px_2px_0_var(--color-stroke-ink)]"
          />
        )}

        {isPedestal && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-5 -z-10 rounded-[36px] border-[3px] border-dashed border-accent/55 bg-surface-alt/55"
          />
        )}

        <div
          className={`poster-swing gear-reactive-frame relative overflow-visible rounded-xl border-[3.5px] border-border-ink bg-surface p-5 text-center ${conqSurgeActive
            ? "haki-conqueror-surface"
            : armamentOn
              ? "haki-armament-surface"
              : isManga
                ? "shadow-[12px_13px_0_var(--color-stroke-ink)]"
                : "shadow-[10px_11px_0_var(--color-shadow-cel)]"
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
              className={`inline-flex items-center gap-1 font-mono text-[10px] font-extrabold ${armamentOn ? "text-[#FDE047]" : "text-muted"
                }`}
            >
              {armamentOn && <Shield className="h-3 w-3 text-[#FBBF24]" />}
              {armamentOn
                ? "BUSOSHOKU · KOKA ARMOR"
                : isManga
                  ? "SHONEN ISSUE · NO. 1044"
                  : isPedestal
                    ? "GRAND LINE · YONKO LOG"
                    : "MARINE HQ · NO. 005"}
            </span>
            {statusPill}
          </div>

          <div
            className={`relative z-10 mt-2 font-display text-4xl font-extrabold tracking-[0.16em] sm:text-5xl ${armamentOn
              ? "text-white drop-shadow-[0_2px_10px_rgba(251,191,36,0.45)]"
              : "text-ink"
              }`}
          >
            WANTED
          </div>

          {/* Framed Portrait Window */}
          <div
            className={`relative z-10 mt-3 aspect-[4/4.2] w-full overflow-hidden rounded-lg border-[3px] border-border-ink bg-surface-alt transition-[border-color,box-shadow] duration-300 ${armamentOn ? "haki-armament-photo-frame" : ""
              }`}
          >
            <PortraitImageStack
              baseIsGear5={baseIsGear5}
              armamentOn={armamentOn}
              seamWaveKey={seamWaveKey}
            />

            {/* Dedicated metallic shining sweep directly over the photo container */}
            <ArmamentShineOverlay active={armamentOn} variant="photo" />

            {/* Authentic One Piece Dela Gothic One corner stamp */}
            <span
              aria-hidden="true"
              className={`op-sfx-stamp pointer-events-none absolute right-2 bottom-2 z-20 rounded-md border-2 px-2 py-0.5 text-sm -rotate-6 ${armamentOn
                ? "border-[#FBBF24] bg-black/85"
                : conqSurgeActive
                  ? "border-[#DC2626] bg-[#090512]"
                  : "border-border-ink bg-surface/92"
                }`}
            >
              {armamentOn
                ? "KOKA!!"
                : conqSurgeActive
                  ? "HAOSHOKU!!"
                  : drumsOn
                    ? "GEAR 5!!"
                    : isDark
                      ? "ZEHAHAHA!"
                      : "SHI SHI SHI!"}
            </span>
          </div>

          <div
            className={`relative z-10 mt-3 font-mono text-xs font-extrabold tracking-[0.26em] ${armamentOn ? "text-[#E9DFFC]" : "text-muted"
              }`}
          >
            {armamentOn
              ? "HARDENED · UNBREAKABLE"
              : drumsOn
                ? "AWAKENED · SUN GOD NIKA"
                : "DEAD OR ALIVE"}
          </div>

          <div
            className={`relative z-10 mt-1 font-display text-xl font-extrabold uppercase tracking-tight sm:text-2xl ${armamentOn ? "text-white" : "text-ink"
              }`}
          >
            {roleOverride ?? "REYNARD JOHN RABANAL"}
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
              className={`font-mono text-2xl font-extrabold tracking-tight tabular-nums ${armamentOn ? "text-[#FDE047]" : "text-accent"
                }`}
            >
              {bountyOverride ?? (isDark ? "฿ 3,996,000,000-" : "฿ 3,000,000,000-")}
            </span>
          </div>
        </div>

        {isPedestal && (
          <svg
            viewBox="0 0 380 78"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none relative z-10 -mt-5 w-full"
          >
            <path
              d="M16 66C8 40 34 22 64 34C82 10 134 8 162 30C186 8 238 10 260 32C290 14 340 22 352 46C370 52 368 72 344 72H36C20 72 18 70 16 66Z"
              fill={isDark ? "#1C1230" : "#FFFFFF"}
              stroke={isDark ? "#A855F7" : "#1B1136"}
              strokeWidth="4"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
    );
  }

  // BREAK-OUT NIKA FULL-MOON MAGAZINE PORTAL
  if (variant === "moon-cutout") {
    return (
      <div className="relative mx-auto flex max-w-[430px] flex-col items-center">
        <div
          className={`relative flex h-[340px] w-[340px] items-center justify-center sm:h-[380px] sm:w-[380px] ${drumsOn && !armamentOn ? "drum-sync" : ""
            }`}
        >
          <ConquerorLightningOverlay
            active={conqSurgeActive}
            burstKey={conqBurstKey}
            durationMs={740}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-[3px] border-dashed border-accent/60"
          />

          <div
            className={`relative h-[300px] w-[300px] overflow-hidden rounded-full border-[3.5px] border-border-ink bg-surface-alt shadow-[10px_10px_0_var(--color-shadow-cel)] sm:h-[336px] sm:w-[336px] ${armamentOn ? "haki-armament-surface haki-armament-photo-frame" : ""
              }`}
          >
            <PortraitImageStack
              baseIsGear5={baseIsGear5}
              armamentOn={armamentOn}
              seamWaveKey={seamWaveKey}
            />
            <ArmamentShineOverlay active={armamentOn} variant="photo" />
          </div>

          <div className="rubber-pill absolute top-3 left-0 z-20 flex items-center gap-2 rounded-full border-[2.5px] border-border-ink bg-surface px-3.5 py-1.5 shadow-[4px_4px_0_var(--color-shadow-cel)]">
            {isDark ? (
              <Zap className="h-4 w-4 text-punch" />
            ) : (
              <Sparkles className="h-4 w-4 text-accent" />
            )}
            <span className="font-mono text-xs font-extrabold text-ink">
              {isDark ? "ECLIPSE · YONKO" : "GEAR 5 · CAPTAIN"}
            </span>
          </div>

          <div className="absolute right-0 bottom-8 z-20">{statusPill}</div>

          <svg
            viewBox="0 0 380 86"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-5 left-1/2 z-10 w-[108%] -translate-x-1/2"
          >
            <path
              d="M16 74C8 46 34 26 64 38C82 14 134 10 162 34C186 10 238 12 260 36C290 16 340 24 352 52C370 58 368 80 344 80H36C20 80 18 78 16 74Z"
              fill={isDark ? "#1C1230" : "#FFFFFF"}
              stroke={isDark ? "#A855F7" : "#1B1136"}
              strokeWidth="4"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div className="relative z-20 mt-4 flex items-center gap-4 rounded-2xl border-[2.5px] border-border-ink bg-surface px-5 py-2.5 shadow-[5px_5px_0_var(--color-shadow-cel)]">
          <div className="text-left">
            <div className="font-display text-sm font-extrabold text-ink">
              Reynard John B. Rabanal
            </div>
            <div className="font-mono text-[11px] font-semibold text-muted">
              Full-Stack &amp; AI Systems Engineer
            </div>
          </div>
          <span className="rounded-xl border border-border-subtle bg-surface-alt px-3 py-1 font-mono text-xs font-extrabold text-accent tabular-nums">
            {isDark ? "฿ 3.99B" : "฿ 3.00B"}
          </span>
        </div>
      </div>
    );
  }

  // HAGOROMO AWAKENED PORTRAIT CARD
  return (
    <div
      className={`relative mx-auto max-w-[420px] ${drumsOn && !armamentOn ? "drum-sync-delay-1" : ""
        }`}
    >
      <svg
        viewBox="0 0 130 82"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute -top-9 -right-7 z-30 h-20 w-32 rotate-[16deg] drop-shadow-[4px_4px_0_var(--color-shadow-cel)]"
      >
        <path
          d="M28 54C32 22 48 10 65 10C82 10 98 22 102 54Z"
          fill="#FCD34D"
          stroke="#1B1136"
          strokeWidth="4.5"
        />
        <path
          d="M28 44C48 52 82 52 102 44V54C82 62 48 62 28 54Z"
          fill="#DC2626"
          stroke="#1B1136"
          strokeWidth="4"
        />
        <ellipse
          cx="65"
          cy="56"
          rx="58"
          ry="13"
          fill="#FBBF24"
          stroke="#1B1136"
          strokeWidth="4.5"
        />
      </svg>

      <div
        className={`manga-panel relative overflow-visible p-5 sm:p-6 ${armamentOn ? "haki-armament-surface" : ""
          }`}
      >
        <ConquerorLightningOverlay
          active={conqSurgeActive}
          burstKey={conqBurstKey}
          durationMs={740}
        />
        <ArmamentShineOverlay active={armamentOn} variant="hero" />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 font-mono text-[11px] font-extrabold ${armamentOn
              ? "border-[#FBBF24] bg-black/75 text-[#FDE047]"
              : "border-border-ink bg-surface-alt text-ink"
              }`}
          >
            <span className="h-2 w-2 rounded-full bg-[var(--color-feedback-succ)]" />
            {armamentOn ? "BUSOSHOKU · HARDENED" : "OPEN FOR VOYAGES"}
          </span>
          {statusPill}
        </div>

        <div
          className={`relative z-10 mt-4 aspect-[4/4.2] w-full overflow-hidden rounded-2xl border-[3px] border-border-ink bg-surface-alt ${armamentOn ? "haki-armament-photo-frame" : ""
            }`}
        >
          <PortraitImageStack
            baseIsGear5={baseIsGear5}
            armamentOn={armamentOn}
            seamWaveKey={seamWaveKey}
          />
          <ArmamentShineOverlay active={armamentOn} variant="photo" />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#1B1136]/80 via-[#1B1136]/30 to-transparent p-4 text-white">
            <div className="font-display text-xl font-extrabold leading-tight">
              Reynard John B. Rabanal
            </div>
            <div className="mt-0.5 flex items-center justify-between font-mono text-xs text-white/90">
              <span>Full-Stack &amp; AI Engineer</span>
              <span className="font-extrabold text-[#FCD34D]">
                {isDark ? "฿ 3.99B" : "฿ 3.00B"}
              </span>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-4 grid grid-cols-2 gap-3 font-mono text-xs">
          <div
            className={`rounded-xl border-2 p-2.5 ${armamentOn
              ? "border-[#FBBF24]/50 bg-black/55"
              : "border-border-subtle bg-surface-alt"
              }`}
          >
            <div className={armamentOn ? "text-[#C4B5FD]" : "text-muted"}>Devil Fruit</div>
            <div className={`mt-0.5 font-extrabold ${armamentOn ? "text-white" : "text-ink"}`}>
              {isDark ? "Yami · Gura" : "Hito Hito: Nika"}
            </div>
          </div>
          <div
            className={`rounded-xl border-2 p-2.5 ${armamentOn
              ? "border-[#FBBF24]/50 bg-black/55"
              : "border-border-subtle bg-surface-alt"
              }`}
          >
            <div className={armamentOn ? "text-[#C4B5FD]" : "text-muted"}>Drums Pulse</div>
            <div className={`mt-0.5 font-extrabold ${armamentOn ? "text-[#FDE047]" : "text-accent"}`}>
              {drumsOn ? "DOOM·DUT·DA·DA" : "Calm (Off)"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
