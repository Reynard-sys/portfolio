"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  ArmamentShineOverlay,
  ObservationFutureSightOverlay,
} from "./HakiEffects";
import { PaperFlipLogbook } from "./PaperFlipLogbook";

/**
 * Wooden/brass corner rivet for physical board and desk containers.
 */
function CornerRivet({
  position,
  isDark,
  className = "",
}: {
  position: "tl" | "tr" | "bl" | "br";
  isDark: boolean;
  className?: string;
}) {
  const posClass = {
    tl: "top-2.5 left-2.5",
    tr: "top-2.5 right-2.5",
    bl: "bottom-2.5 left-2.5",
    br: "bottom-2.5 right-2.5",
  }[position];

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute z-20 h-3.5 w-3.5 rounded-full border-2 ${posClass} ${
        isDark
          ? "border-[#1F1006] bg-gradient-to-br from-[#FDE047] via-[#D49B38] to-[#854D0E] shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_2px_4px_rgba(0,0,0,0.65)]"
          : "border-[#3B1F0E] bg-[#D4A359] shadow-[inset_0_1px_2px_rgba(255,255,255,0.55)]"
      } ${className}`}
    />
  );
}

/**
 * 1. Tavern / Marine Bounty Corkboard Container.
 * Houses pinned project posters with a timber/obsidian frame, corner rivets,
 * a wooden/brass header plaque, and an integrated filter rail.
 */
export function BountyBoardContainer({
  plaqueTitle,
  plaqueSubtitle,
  filterRail,
  isDark,
  children,
}: {
  plaqueTitle: string;
  plaqueSubtitle?: string;
  filterRail?: ReactNode;
  isDark: boolean;
  children: ReactNode;
}) {
  return (
    <div className="relative pt-4">
      {/* Hanging Rope / Iron Wall Mounts */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-12 right-12 z-20 flex justify-between"
      >
        <span
          className={`h-6 w-4 rounded-t-full border-2 ${
            isDark
              ? "border-[#D49B38] bg-[#3C2212] shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
              : "border-[#3B1F0E] bg-[#A16207]"
          }`}
        />
        <span
          className={`h-6 w-4 rounded-t-full border-2 ${
            isDark
              ? "border-[#D49B38] bg-[#3C2212] shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
              : "border-[#3B1F0E] bg-[#A16207]"
          }`}
        />
      </div>

      <div className="op-bounty-board relative p-4 sm:p-6 lg:p-8">
        <CornerRivet position="tl" isDark={isDark} className="hidden sm:block" />
        <CornerRivet position="tr" isDark={isDark} className="hidden sm:block" />
        <CornerRivet position="bl" isDark={isDark} className="hidden sm:block" />
        <CornerRivet position="br" isDark={isDark} className="hidden sm:block" />

        {/* Top Wooden/Brass Board Plaque + Filter Rail */}
        <div
          className={`relative z-10 mb-6 flex flex-col gap-4 border-b-[3px] border-dashed pb-5 lg:flex-row lg:items-center lg:justify-between ${
            isDark ? "border-[#A67C52]/40" : "border-[#6b4226]/40"
          }`}
        >
          <div
            className={`inline-flex w-fit items-center gap-3 rounded-sm border-2 px-4 py-2 ${
              isDark
                ? "border-[#D49B38] bg-[#1D140D] text-[#FAF2E1] shadow-[3px_4px_0_rgba(0,0,0,0.62)]"
                : "border-[#3B1F0E] bg-[#FFF8E7] text-[#1B1136] shadow-[3px_4px_0_rgba(27,17,54,0.28)]"
            }`}
          >
            <div>
              <div className="font-display text-sm font-extrabold uppercase tracking-wider">
                {plaqueTitle}
              </div>
              {plaqueSubtitle ? (
                <div
                  className={`font-mono text-xs font-semibold ${
                    isDark ? "text-[#D4C3A8]" : "opacity-75"
                  }`}
                >
                  {plaqueSubtitle}
                </div>
              ) : null}
            </div>
          </div>

          {filterRail ? <div className="flex flex-wrap gap-2">{filterRail}</div> : null}
        </div>

        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}

/**
 * Decorative Pin / Seal at the top of a PinnedPosterCard.
 */
function PosterPin({
  pinStyle,
  isDark,
}: {
  pinStyle: "pushpin" | "kunai" | "wax";
  isDark: boolean;
}) {
  if (pinStyle === "wax") {
    return (
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -top-3.5 left-1/2 z-20 grid h-7 w-7 -translate-x-1/2 place-items-center rounded-full border-2 font-display text-[11px] font-black shadow-[0_3px_0_rgba(0,0,0,0.3)] ${
          isDark
            ? "border-[#FDE047] bg-[#B45309] text-[#FFFBEB]"
            : "border-[#1B1136] bg-[#D91B7A] text-white"
        }`}
      >
        ★
      </span>
    );
  }

  if (pinStyle === "kunai") {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-3.5 left-1/2 z-20 -translate-x-1/2"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 2L15 11L12 14L9 11L12 2Z"
            fill={isDark ? "#E0F2FE" : "#475569"}
            stroke="#1B1136"
            strokeWidth="2"
          />
          <circle
            cx="12"
            cy="17.5"
            r="2.8"
            fill={isDark ? "#F59E0B" : "#D91B7A"}
            stroke="#1B1136"
            strokeWidth="2"
          />
        </svg>
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute -top-2.5 left-1/2 z-20 h-5 w-5 -translate-x-1/2 rounded-full border-[2.5px] shadow-[0_4px_6px_rgba(0,0,0,0.58)] ${
        isDark
          ? "border-[#1A0D06] bg-[#DC2626]"
          : "border-[#1B1136] bg-[#E11D48]"
      }`}
    >
      <span className="absolute top-0.5 left-1 h-1.5 w-1.5 rounded-full bg-white/75" />
    </span>
  );
}

/**
 * 2. Pinned Poster Card for the Bounty Corkboard.
 * Isolates resting tilt on an outer wrapper so Gear 0–5, Haki, and Gear 5
 * Companion animations operate conflict-free on the poster surface itself.
 */
export function PinnedPosterCard({
  tiltDeg = 0,
  pinStyle = "pushpin",
  isDark,
  featured = false,
  armamentOn = false,
  observationOn = false,
  className = "",
  children,
}: {
  tiltDeg?: number;
  pinStyle?: "pushpin" | "kunai" | "wax";
  isDark: boolean;
  featured?: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      style={{ "--poster-tilt": `${tiltDeg}deg` } as CSSProperties}
      data-relief-tilt={observationOn ? undefined : ""}
      className="op-poster-tilt-wrap g3-stack-item h-full"
    >
      <article
        data-dominion=""
        data-featured={featured || undefined}
        className={`op-pinned-poster rubber-card gear-reactive-frame relative flex h-full flex-col rounded-xl p-5 pt-6 ${
          armamentOn
            ? "haki-armament-surface"
            : observationOn
              ? "haki-observation-surface"
              : ""
        } ${
          featured && !isDark && !armamentOn && !observationOn
            ? "ring-2 ring-[#6D28D9]/45"
            : ""
        } ${className}`}
      >
        <PosterPin pinStyle={pinStyle} isDark={isDark} />
        {/* Inner Wanted-Poster Double Frame */}
        <div
          className={`flex h-full flex-col rounded-lg border-2 border-dashed p-3.5 sm:p-4 ${
            armamentOn
              ? "border-[#FBBF24]/45"
              : isDark
                ? featured
                  ? "border-[#E5A93C]/45"
                  : "border-[#C8A677]/30"
                : "border-[#1B1136]/20"
          }`}
        >
          {children}
        </div>
      </article>
    </div>
  );
}

export interface LogbookSpread {
  id: string;
  tabLabel: string;
  leftPage: ReactNode;
  rightPage: ReactNode;
}

/**
 * 3. Captain's Open Logbook Container (Flippable Multi-Spread Bound Journal).
 * Supports flipping between two-page spreads with multi-strip curved 3D paper
 * physics, organic non-repeating variations, corner-peel drag, and paper foley.
 */
export function CaptainLogbookContainer({
  isDark,
  spreads,
  soundOn = true,
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
}: {
  isDark: boolean;
  spreads: LogbookSpread[];
  soundOn?: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  obsBurstKey?: number;
}) {
  return (
    <PaperFlipLogbook
      isDark={isDark}
      spreads={spreads}
      soundOn={soundOn}
      armamentOn={armamentOn}
      observationOn={observationOn}
      obsBurstKey={obsBurstKey}
    />
  );
}

/**
 * 4. Road Poneglyph: a great cut cube of slate-blue stone standing in the grass.
 * The bezel is clipped to the cube's outline (front plus one receding side), so
 * Gear 2–5 and Haki rims and glows hug the whole block.
 */
export function PoneglyphSlab({
  isDark,
  decipherDelayMs = 1250,
  glyphSeed = 1,
  sideFace = "right",
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
  className = "",
  children,
}: {
  isDark: boolean;
  decipherDelayMs?: number;
  glyphSeed?: number;
  /** Which receding side of the cube is visible */
  sideFace?: "left" | "right";
  armamentOn?: boolean;
  observationOn?: boolean;
  obsBurstKey?: number;
  className?: string;
  children: ReactNode;
}) {
  const slabRef = useRef<HTMLElement | null>(null);
  const [phase, setPhase] = useState<"waiting" | "deciphering" | "revealed">(
    "waiting"
  );

  const startDecipher = useCallback(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setPhase("revealed");
      return;
    }
    setPhase("deciphering");
  }, []);

  // Trigger decipher when the slab scrolls into view
  useEffect(() => {
    const el = slabRef.current;
    if (!el || phase !== "waiting") return;

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setPhase("revealed");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          startDecipher();
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [phase, startDecipher]);

  // The carvings glow while the slab is read, then the translation appears
  useEffect(() => {
    if (phase !== "deciphering") return;
    const timerId = window.setTimeout(() => {
      setPhase("revealed");
    }, decipherDelayMs);

    return () => window.clearTimeout(timerId);
  }, [phase, decipherDelayMs]);

  return (
    <div
      data-relief-tilt={observationOn ? undefined : ""}
      className="g3-stack-item relative h-full"
    >
      <article
        ref={slabRef}
        data-dominion=""
        data-side={sideFace}
        className={`op-poneglyph-frame rubber-card gear-reactive-frame relative h-full ${
          armamentOn
            ? "haki-armament-surface"
            : observationOn
              ? "haki-observation-surface"
              : ""
        } ${className}`}
      >
        <div className="op-poneglyph-bezel relative h-full">
          <div aria-hidden="true" className="op-poneglyph-side" />
          <div
            data-phase={phase}
            style={{ "--glyph-shift": glyphSeed } as CSSProperties}
            className="op-poneglyph-slab relative flex h-full flex-col overflow-hidden"
          >
            {(["body", "last"] as const).map((row) => (
              <div key={row} aria-hidden="true" data-row={row} className="op-poneglyph-script">
                <div className="op-poneglyph-carving absolute inset-0" />
                <div className="op-poneglyph-glow absolute inset-0" />
              </div>
            ))}
            <ArmamentShineOverlay active={armamentOn} variant="card" />
            <ObservationFutureSightOverlay
              active={observationOn && !armamentOn}
              burstKey={obsBurstKey}
            />

            {/* Always laid out, so deciphering never shifts the page */}
            <div
              className={`op-poneglyph-plate relative z-10 flex min-h-[220px] flex-1 flex-col p-4 sm:p-5 ${
                armamentOn ? "border-2 border-[#FBBF24]/55 bg-black/45" : ""
              } ${phase === "revealed" ? "op-poneglyph-revealed" : "invisible"}`}
            >
              {children}
            </div>
          </div>
        </div>
      </article>
      <div aria-hidden="true" className="op-poneglyph-grass" />
    </div>
  );
}

/**
 * 5. Marine HQ Wax-Sealed Warrant Card.
 * Used for Certificates & Credentials in a clean scannable grid.
 */
export function MarineWarrantCard({
  isAccredited = false,
  isDark,
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
  className = "",
  children,
}: {
  isAccredited?: boolean;
  isDark: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  obsBurstKey?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-relief-tilt={observationOn ? undefined : ""}
      className="g3-stack-item h-full"
    >
      <article
        data-dominion=""
        data-accredited={isAccredited || undefined}
        className={`op-marine-warrant rubber-card gear-reactive-frame relative flex h-full flex-col justify-between rounded-xl p-5 ${
          armamentOn
            ? "haki-armament-surface"
            : observationOn
              ? "haki-observation-surface"
              : isAccredited && !isDark
                ? "ring-2 ring-[#6D28D9]"
                : ""
        } ${className}`}
      >
        <ArmamentShineOverlay active={armamentOn} variant="card" />
        <ObservationFutureSightOverlay
          active={observationOn && !armamentOn}
          burstKey={obsBurstKey}
        />

        {/* Subtle Inner Certificate Double-Rule Border */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-2 z-0 rounded-lg border border-dashed ${
            armamentOn
              ? "border-[#FBBF24]/30"
              : isDark
                ? isAccredited
                  ? "border-[#E5A93C]/35"
                  : "border-[#C8A677]/25"
                : "border-[#1B1136]/12"
          }`}
        />

        {/* Corner Wax Seal */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -top-2.5 -right-2.5 z-20 grid h-8 w-8 place-items-center rounded-full border-2 text-xs font-black shadow-[0_3px_8px_rgba(0,0,0,0.55)] ${
            isAccredited
              ? "border-[#1B0E06] bg-gradient-to-br from-[#FDE047] to-[#D97706] text-[#1B0E06]"
              : isDark
                ? "border-[#2B0A0A] bg-gradient-to-br from-[#DC2626] to-[#991B1B] text-[#FEF3C7]"
                : "border-[#1B1136] bg-[#D91B7A] text-white"
          }`}
        >
          {isAccredited ? "★" : "⚖"}
        </span>
        <div className="relative z-10 flex h-full flex-col justify-between">
          {children}
        </div>
      </article>
    </div>
  );
}

/**
 * 6. Den Den Mushi Transponder Dispatch Desk Container.
 * Framed signal station console that elevates cleanly in Dark Mode and
 * responds to Gear 0–5, Armament, Observation, and Conqueror's Haki.
 */
export function DispatchDeskContainer({
  isDark,
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
  consoleHeader,
  children,
}: {
  isDark: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  obsBurstKey?: number;
  consoleHeader?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="op-dispatch-desk relative">
      <div
        data-dominion=""
        className={`op-dispatch-panel gear-reactive-frame relative overflow-visible p-6 sm:p-8 lg:p-10 ${
          armamentOn
            ? "haki-armament-surface"
            : observationOn
              ? "haki-observation-surface"
              : ""
        }`}
      >
        <ArmamentShineOverlay active={armamentOn} variant="hero" />
        <ObservationFutureSightOverlay
          active={observationOn && !armamentOn}
          burstKey={obsBurstKey}
        />

        <div className="relative z-10">
          {consoleHeader ? (
            <div
              className={`mb-7 flex flex-wrap items-center justify-between gap-4 border-b-2 border-dashed pb-4 ${
                armamentOn
                  ? "border-[#FBBF24]/45"
                  : isDark
                    ? "border-[#A855F7]/35"
                    : "border-[#1B1136]/20"
              }`}
            >
              {consoleHeader}
            </div>
          ) : null}

          {children}
        </div>
      </div>
    </div>
  );
}

/**
 * 7. Navigator's Parchment Chart Desk Container (for /lab).
 */
export function NavigatorChartDesk({
  isDark,
  title,
  subtitle,
  children,
}: {
  isDark: boolean;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`relative rounded-2xl border-[4px] p-5 sm:p-7 ${
        isDark
          ? "border-[#A855F7] bg-[#120C1F] shadow-[8px_10px_0_#4C1D95]"
          : "border-[#5B341E] bg-[#FCF7E8] shadow-[8px_10px_0_#C4B5FD]"
      }`}
    >
      <CornerRivet position="tl" isDark={isDark} />
      <CornerRivet position="tr" isDark={isDark} />
      <CornerRivet position="bl" isDark={isDark} />
      <CornerRivet position="br" isDark={isDark} />
      <div className="mb-5 border-b-2 border-dashed border-border-subtle pb-4">
        <h2 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">
          {title}
        </h2>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

/** Forged steel strap with spear-point ends, riveted across the chest's rims. */
function SteelStrap({
  ends,
  className = "",
}: {
  ends: "left" | "right" | "both";
  className?: string;
}) {
  const left = ends === "right" ? "M0 5H90" : "M0 14 16 5l5 4 7-4H90";
  const right = ends === "left" ? "H180V23H90" : "H152l7 4 5-4 16 9-16 9-5-4-7 4H90";
  const close = ends === "right" ? "H0Z" : "H28l-7-4-5 4Z";
  const rivets = ends === "left" ? [40, 104, 168] : ends === "right" ? [12, 76, 140] : [40, 140];
  return (
    <svg viewBox="0 0 180 28" aria-hidden="true" className={`op-chest-steel-svg absolute ${className}`}>
      <path d={left + right + close} fill="var(--steel)" stroke="var(--steel-edge)" strokeWidth="1.5" strokeLinejoin="round" />
      <path d={ends === "right" ? "M2 7.5H150" : "M30 7.5H150"} stroke="#fff" strokeOpacity=".7" strokeWidth="1.5" />
      {rivets.map((x) => (
        <g key={x}>
          <circle cx={x} cy="14" r="3.6" fill="var(--steel-edge)" />
          <circle cx={x - 0.7} cy="13.2" r="2.3" fill="var(--steel-lit)" />
        </g>
      ))}
    </svg>
  );
}

/**
 * 8. Pirate Treasure Chest Container.
 * An open oak chest with steel fittings, seen from the front: raised lid,
 * hinges, a plank-lined well holding the credentials, then the front panel.
 */
export function TreasureChestContainer({
  isDark,
  chestLabel,
  chestSublabel,
  children,
}: {
  isDark: boolean;
  chestLabel: string;
  chestSublabel?: string;
  children: ReactNode;
}) {
  return (
    <div className="op-chest relative" data-night={isDark || undefined}>
      <div className="op-chest-lid relative">
        <div aria-hidden="true" className="op-chest-lid-shell absolute inset-0">
          <div className="op-chest-lid-lining absolute" />
        </div>
        <div aria-hidden="true" className="op-chest-beam absolute inset-x-0 top-0">
          <span className="op-chest-cap left-0" />
          <span className="op-chest-cap right-0" />
          <SteelStrap ends="right" className="bottom-1 left-[23px] w-[92px] sm:left-[29px] sm:w-[170px]" />
          <SteelStrap ends="left" className="right-[23px] bottom-1 w-[92px] sm:right-[29px] sm:w-[170px]" />
          <SteelStrap ends="both" className="bottom-1 left-1/2 hidden w-[230px] -translate-x-1/2 md:block" />
          <span className="op-chest-hasp absolute top-0 left-1/2 -translate-x-1/2" />
        </div>
        <div className="op-chest-label absolute inset-x-0 bottom-0 flex flex-col items-center justify-center text-center">
          <div className="font-display text-sm font-extrabold uppercase tracking-wider text-[#FFF3D6] sm:text-lg">
            {chestLabel}
          </div>
          {chestSublabel ? (
            <div className="mt-1 font-mono text-xs font-semibold text-[#FFE2A8] sm:text-sm">
              {chestSublabel}
            </div>
          ) : null}
        </div>
      </div>

      <div className="op-chest-well relative">
        <div aria-hidden="true" className="op-chest-well-frame absolute inset-0">
          <div className="op-chest-well-lining absolute" />
        </div>
        <span aria-hidden="true" className="op-chest-hinge left-[27%]" />
        <span aria-hidden="true" className="op-chest-hinge right-[27%]" />
        <div className="relative z-10">{children}</div>
        <svg viewBox="0 0 60 44" aria-hidden="true" className="op-chest-coin absolute">
          <ellipse cx="30" cy="25" rx="27" ry="17" fill="#a8740c" />
          <ellipse cx="30" cy="21" rx="27" ry="17" fill="#ffd83d" />
          <ellipse cx="30" cy="21" rx="21" ry="12.5" fill="#f5bf1f" stroke="#c98f10" strokeWidth="1.5" />
          <path d="M23 14.5h9q6 0 6 4t-6 4h-7m-3 0h9m-6-8v13" fill="none" stroke="#fff3b0" strokeWidth="2.6" />
        </svg>
      </div>

      <div aria-hidden="true" className="op-chest-front relative">
        <span className="op-chest-foot left-[2%]" />
        <span className="op-chest-foot right-[2%]" />
        <div className="op-chest-panel absolute inset-0">
          <svg viewBox="0 0 260 60" className="op-chest-brace left-0">
            <path d="M0 26C70 58 150 56 260 58L0 60Z" />
          </svg>
          <svg viewBox="0 0 260 60" className="op-chest-brace right-0 -scale-x-100">
            <path d="M0 26C70 58 150 56 260 58L0 60Z" />
          </svg>
          <span className="op-chest-corner left-0" />
          <span className="op-chest-corner right-0" />
        </div>
        <div className="op-chest-beam op-chest-rim absolute inset-x-0 top-0">
          <SteelStrap ends="right" className="bottom-0.5 left-0 w-[92px] sm:w-[170px]" />
          <SteelStrap ends="left" className="right-0 bottom-0.5 w-[92px] sm:w-[170px]" />
          <SteelStrap ends="both" className="bottom-0.5 left-1/2 hidden w-[230px] -translate-x-1/2 md:block" />
        </div>
        <span className="op-chest-lock absolute left-1/2 -translate-x-1/2" />
      </div>
    </div>
  );
}
