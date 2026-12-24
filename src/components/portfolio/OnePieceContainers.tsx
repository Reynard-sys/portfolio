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

const PONEGLYPH_RUNES = [
  "⟐", "◈", "⏣", "⏢", "◬", "⬡", "⟁", "⟠", "⌖", "⟡",
  "⟊", "⟑", "⧫", "◩", "◪", "⍾", "⎔", "⎊", "⟇", "⟀",
  "◰", "◳", "⟓", "⟔", "⟕", "⟖", "⟘", "⟙",
];

function buildRuneRows(seed: number, tick: number): string[][] {
  const rows: string[][] = [];
  for (let r = 0; r < 5; r++) {
    const row: string[] = [];
    for (let c = 0; c < 14; c++) {
      const idx =
        Math.abs((seed * 17 + r * 31 + c * 13 + tick * 7 + ((r + tick) % 5) * 3)) %
        PONEGLYPH_RUNES.length;
      row.push(PONEGLYPH_RUNES[idx]);
    }
    rows.push(row);
  }
  return rows;
}

/**
 * 4. Carved Road Poneglyph Stone Monolith.
 * Uses a double-bevel chamfered bezel so Gear 2–5, Armament, Observation,
 * and Conqueror's Haki rims & glows hug the exact octagonal stone silhouette.
 */
export function PoneglyphSlab({
  isDark,
  decipherDelayMs = 1250,
  glyphSeed = 1,
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
  className = "",
  children,
}: {
  isDark: boolean;
  decipherDelayMs?: number;
  glyphSeed?: number;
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
  const [glyphTick, setGlyphTick] = useState(0);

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

  // Randomly flicker/mutate the Poneglyph runes while deciphering
  useEffect(() => {
    if (phase !== "deciphering") return;
    const intervalId = window.setInterval(() => {
      setGlyphTick((t) => t + 1);
    }, 95);
    const timerId = window.setTimeout(() => {
      setPhase("revealed");
    }, decipherDelayMs);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(timerId);
    };
  }, [phase, decipherDelayMs]);

  const runeRows = buildRuneRows(glyphSeed, glyphTick);

  return (
    <div
      data-relief-tilt={observationOn ? undefined : ""}
      className="g3-stack-item h-full"
    >
      <article
        ref={slabRef}
        data-dominion=""
        className={`op-poneglyph-frame rubber-card gear-reactive-frame relative h-full ${
          armamentOn
            ? "haki-armament-surface"
            : observationOn
              ? "haki-observation-surface"
              : ""
        } ${className}`}
      >
        <div className="op-poneglyph-bezel h-full">
          <div className="op-poneglyph-slab relative flex h-full flex-col overflow-hidden p-5 sm:p-7">
            <ArmamentShineOverlay active={armamentOn} variant="card" />
            <ObservationFutureSightOverlay
              active={observationOn && !armamentOn}
              burstKey={obsBurstKey}
            />

            <div
              className={`relative z-10 flex h-full min-h-[220px] flex-col border-2 p-5 sm:p-6 ${
                armamentOn
                  ? "border-[#FBBF24]/55 bg-black/45"
                  : isDark
                    ? "border-[#F59E0B]/45 bg-[#120A24]/60"
                    : "border-[#C4B5FD]/40 bg-[#1B1136]/45"
              }`}
            >
              {/* Ancient Poneglyph Rune Veil (pure flickering runes, zero chips/tags) */}
              {phase !== "revealed" ? (
                <div
                  aria-hidden="true"
                  className="flex flex-1 flex-col items-center justify-center py-6 text-center"
                >
                  <div className="select-none space-y-2.5 font-mono text-xl tracking-[0.3em] sm:text-2xl">
                    {runeRows.map((row, rIdx) => (
                      <div key={rIdx} className="flex justify-center gap-2.5">
                        {row.map((glyph, cIdx) => {
                          const bright = (rIdx + cIdx + glyphTick) % 3 === 0;
                          return (
                            <span
                              key={cIdx}
                              style={{
                                animationDelay: `${((rIdx * 7 + cIdx * 13) % 9) * 55}ms`,
                              }}
                              className={`op-poneglyph-glyph inline-block ${
                                bright
                                  ? "text-[#F59E0B]"
                                  : isDark
                                    ? "text-[#C084FC]"
                                    : "text-[#DDD6FE]"
                              }`}
                            >
                              {glyph}
                            </span>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="op-poneglyph-revealed flex h-full flex-col">
                  {children}
                </div>
              )}
            </div>
          </div>
        </div>
      </article>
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

/**
 * 8. Pirate Treasure Chest Container.
 * Open gold-banded wooden chest with a central keyhole clasp and velvet interior
 * where Verified Credentials sit like treasured loot.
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
    <div className="relative">
      {/* Arched Open Pirate Chest Lid Silhouette */}
      <div className="op-chest-lid relative mx-auto flex h-20 w-[94%] flex-col items-center justify-center overflow-hidden px-6 text-center sm:h-24">
        {/* Twin Forged-Brass Iron Bands on the Lid with Metal Rivets */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-[14%] flex w-5 flex-col items-center justify-between border-x-2 bg-gradient-to-b from-[#FDE047] via-[#D49B38] to-[#854D0E] py-2 ${
            isDark ? "border-[#1A0D05]" : "border-[#381d0b]"
          }`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#2A1508]/80" />
          <span className="h-1.5 w-1.5 rounded-full bg-[#2A1508]/80" />
        </span>
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 right-[14%] flex w-5 flex-col items-center justify-between border-x-2 bg-gradient-to-b from-[#FDE047] via-[#D49B38] to-[#854D0E] py-2 ${
            isDark ? "border-[#1A0D05]" : "border-[#381d0b]"
          }`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#2A1508]/80" />
          <span className="h-1.5 w-1.5 rounded-full bg-[#2A1508]/80" />
        </span>

        <div
          className={`relative z-10 rounded-md px-4 py-1 backdrop-blur-[2px] ${
            isDark
              ? "border border-[#D49B38]/60 bg-[#1B0F08]/90 shadow-[0_3px_10px_rgba(0,0,0,0.65)]"
              : "bg-black/35"
          }`}
        >
          <div className="font-display text-xs font-extrabold uppercase tracking-widest text-[#FEF3C7] sm:text-sm">
            {chestLabel}
          </div>
          {chestSublabel ? (
            <div className="font-mono text-[11px] font-semibold text-[#FDE68A]/90">
              {chestSublabel}
            </div>
          ) : null}
        </div>
      </div>

      {/* Central Forged-Brass Keyhole Lockplate overlapping Lid & Chest */}
      <div
        aria-hidden="true"
        className={`relative z-20 mx-auto -my-5 grid h-12 w-14 place-items-center rounded-b-xl border-[3px] bg-gradient-to-b from-[#FDE047] via-[#E5A93C] to-[#A16207] shadow-[0_6px_14px_rgba(0,0,0,0.62)] ${
          isDark ? "border-[#1A0D05]" : "border-[#381d0b]"
        }`}
      >
        <span className="absolute top-1 left-1 h-1 w-1 rounded-full bg-[#2A1508]/75" />
        <span className="absolute top-1 right-1 h-1 w-1 rounded-full bg-[#2A1508]/75" />
        <div className="flex flex-col items-center">
          <span className="h-3 w-3 rounded-full bg-[#1B0E06]" />
          <span className="-mt-0.5 h-3 w-1.5 rounded-b-sm bg-[#1B0E06]" />
        </div>
      </div>

      {/* Main Velvet-Lined Chest Body */}
      <div className="op-treasure-chest relative p-5 pt-10 sm:p-7 sm:pt-12">
        {/* Twin Vertical Forged-Brass Iron Straps continuing down the Chest Base */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-[12%] hidden w-4 bg-gradient-to-b from-[#F59E0B]/30 via-[#B45309]/18 to-[#F59E0B]/28 sm:block"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-[12%] hidden w-4 bg-gradient-to-b from-[#F59E0B]/30 via-[#B45309]/18 to-[#F59E0B]/28 sm:block"
        />

        {/* Bottom Brass Corner Reinforcement Studs */}
        <CornerRivet position="bl" isDark={isDark} className="hidden sm:block" />
        <CornerRivet position="br" isDark={isDark} className="hidden sm:block" />

        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}
