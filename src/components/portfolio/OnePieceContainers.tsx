"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Wooden/brass corner rivet for physical board and desk containers.
 */
function CornerRivet({
  position,
  isDark,
}: {
  position: "tl" | "tr" | "bl" | "br";
  isDark: boolean;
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
          ? "border-[#F59E0B] bg-[#2E1E4D] shadow-[inset_0_1px_2px_rgba(255,255,255,0.25)]"
          : "border-[#3B1F0E] bg-[#D4A359] shadow-[inset_0_1px_2px_rgba(255,255,255,0.55)]"
      }`}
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
              ? "border-[#F59E0B] bg-[#1E1336]"
              : "border-[#3B1F0E] bg-[#A16207]"
          }`}
        />
        <span
          className={`h-6 w-4 rounded-t-full border-2 ${
            isDark
              ? "border-[#F59E0B] bg-[#1E1336]"
              : "border-[#3B1F0E] bg-[#A16207]"
          }`}
        />
      </div>

      <div className="op-bounty-board relative p-4 sm:p-6 lg:p-8">
        {/* Top Wooden/Brass Board Plaque + Filter Rail */}
        <div className="relative z-10 mb-6 flex flex-col gap-4 border-b-[3px] border-dashed border-[#6b4226]/40 pb-5 dark:border-purple-500/30 lg:flex-row lg:items-center lg:justify-between">
          <div
            className={`inline-flex w-fit items-center gap-3 rounded-sm border-2 px-4 py-2 shadow-[3px_4px_0_rgba(27,17,54,0.28)] ${
              isDark
                ? "border-[#F59E0B] bg-[#1E1336] text-[#F5F2FF]"
                : "border-[#3B1F0E] bg-[#FFF8E7] text-[#1B1136]"
            }`}
          >
            <div>
              <div className="font-display text-sm font-extrabold uppercase tracking-wider">
                {plaqueTitle}
              </div>
              {plaqueSubtitle ? (
                <div className="font-mono text-xs font-semibold opacity-75">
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
      className={`pointer-events-none absolute -top-2.5 left-1/2 z-20 h-5 w-5 -translate-x-1/2 rounded-full border-[2.5px] shadow-[0_3px_0_rgba(0,0,0,0.35)] ${
        isDark
          ? "border-[#1B1136] bg-[#F59E0B]"
          : "border-[#1B1136] bg-[#E11D48]"
      }`}
    >
      <span className="absolute top-0.5 left-1 h-1.5 w-1.5 rounded-full bg-white/70" />
    </span>
  );
}

/**
 * 2. Pinned Poster Card for the Bounty Corkboard.
 * Tilts slightly like a real pinned flyer and snaps straight on hover.
 */
export function PinnedPosterCard({
  tiltDeg = 0,
  pinStyle = "pushpin",
  isDark,
  featured = false,
  className = "",
  children,
}: {
  tiltDeg?: number;
  pinStyle?: "pushpin" | "kunai" | "wax";
  isDark: boolean;
  featured?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <article
      data-dominion=""
      style={{ transform: `rotate(${tiltDeg}deg)` }}
      className={`op-pinned-poster relative flex flex-col rounded-xl p-5 pt-6 ${
        featured
          ? isDark
            ? "ring-2 ring-[#F59E0B]/70"
            : "ring-2 ring-[#6D28D9]/45"
          : ""
      } ${className}`}
    >
      <PosterPin pinStyle={pinStyle} isDark={isDark} />
      {/* Inner Wanted-Poster Double Frame */}
      <div
        className={`flex h-full flex-col rounded-lg border-2 border-dashed p-3.5 sm:p-4 ${
          isDark ? "border-purple-500/35" : "border-[#1B1136]/20"
        }`}
      >
        {children}
      </div>
    </article>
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
 * Supports flipping between two-page spreads with 3D page-turn animation,
 * bookmark tabs, page numbers, and corner flip controls.
 */
export function CaptainLogbookContainer({
  isDark,
  spreads,
}: {
  isDark: boolean;
  spreads: LogbookSpread[];
}) {
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [turningDir, setTurningDir] = useState<"next" | "prev" | null>(null);
  const [flipTick, setFlipTick] = useState(0);

  const activeSpread = spreads[spreadIndex] ?? spreads[0];
  const totalPages = spreads.length * 2;
  const leftPageNum = String(spreadIndex * 2 + 1).padStart(2, "0");
  const rightPageNum = String(spreadIndex * 2 + 2).padStart(2, "0");

  const goToSpread = (nextIndex: number) => {
    if (nextIndex === spreadIndex || nextIndex < 0 || nextIndex >= spreads.length) {
      return;
    }
    const dir = nextIndex > spreadIndex ? "next" : "prev";
    setTurningDir(dir);
    setFlipTick((t) => t + 1);
    setSpreadIndex(nextIndex);
    window.setTimeout(() => {
      setTurningDir((cur) => (cur === dir ? null : cur));
    }, 640);
  };

  return (
    <div className="op-logbook-cover relative rounded-2xl p-2.5 sm:p-4">
      {/* Top Spread Bookmark Tabs */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-2">
          {spreads.map((sp, idx) => {
            const active = idx === spreadIndex;
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => goToSpread(idx)}
                className={`cursor-pointer rounded-t-lg border-2 px-3 py-1.5 font-mono text-xs font-extrabold transition ${
                  active
                    ? isDark
                      ? "border-[#F59E0B] bg-[#F59E0B] text-[#08050E]"
                      : "border-[#1B1136] bg-[#FCF9F0] text-[#1B1136]"
                    : isDark
                      ? "border-purple-500/40 bg-[#120C1F]/80 text-purple-200 hover:border-[#F59E0B]"
                      : "border-[#3B1F0E] bg-[#7C4D2B] text-[#FFF8E7] hover:bg-[#935D36]"
                }`}
              >
                {sp.tabLabel}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-[#FFF8E7]/85">
            Pages {leftPageNum}–{rightPageNum} / {String(totalPages).padStart(2, "0")}
          </span>
          <button
            type="button"
            disabled={spreadIndex === 0}
            onClick={() => goToSpread(spreadIndex - 1)}
            aria-label="Previous logbook spread"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#1B1136] bg-[#FCF9F0] px-2.5 py-1 font-mono text-xs font-extrabold text-[#1B1136] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <button
            type="button"
            disabled={spreadIndex >= spreads.length - 1}
            onClick={() => goToSpread(spreadIndex + 1)}
            aria-label="Next logbook spread"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#1B1136] bg-[#FACC15] px-2.5 py-1 font-mono text-xs font-extrabold text-[#1B1136] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Flip <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Ribbon Bookmark */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-2 right-10 z-20 h-10 w-5 rounded-b-md border-2 border-t-0 shadow-md ${
          isDark
            ? "border-[#1B1136] bg-[#F59E0B]"
            : "border-[#1B1136] bg-[#D91B7A]"
        }`}
      />

      {/* Open Two-Page Spread with Layered Paper Stack & 3D Turning Paper Leaf */}
      <div className="op-logbook-spread-stack relative grid grid-cols-1 overflow-hidden rounded-md border-2 border-border-ink/60 lg:grid-cols-2">
        {/* Realistic Turning Paper Leaf Overlay */}
        {turningDir === "next" ? (
          <div
            key={`leaf-next-${flipTick}`}
            aria-hidden="true"
            className="op-logbook-page op-paper-leaf-next pointer-events-none absolute inset-y-0 right-0 z-30 hidden w-1/2 border-l-2 border-border-ink/30 lg:block"
          />
        ) : null}
        {turningDir === "prev" ? (
          <div
            key={`leaf-prev-${flipTick}`}
            aria-hidden="true"
            className="op-logbook-page op-paper-leaf-prev pointer-events-none absolute inset-y-0 left-0 z-30 hidden w-1/2 border-r-2 border-border-ink/30 lg:block"
          />
        ) : null}

        {/* Left Page */}
        <div className="op-logbook-page relative flex flex-col justify-between p-6 pb-14 sm:p-8 sm:pb-14 lg:border-r-[3px] lg:border-border-ink/40">
          {activeSpread.leftPage}
          <div className="pointer-events-none absolute bottom-3 left-6 font-mono text-xs font-extrabold text-muted/70">
            PAGE {leftPageNum}
          </div>
          {spreadIndex > 0 ? (
            <button
              type="button"
              onClick={() => goToSpread(spreadIndex - 1)}
              aria-label="Turn page back"
              className="group absolute bottom-0 left-0 z-20 flex h-12 w-36 cursor-pointer items-end justify-start pl-3 pb-2.5"
            >
              <span
                aria-hidden="true"
                className="op-page-curl-left absolute bottom-0 left-0 h-8 w-8 group-hover:h-11 group-hover:w-11"
              />
              <span className="relative z-10 inline-flex items-center gap-1 pl-5 font-mono text-xs font-extrabold text-accent group-hover:underline">
                <ChevronLeft className="h-3.5 w-3.5" /> Turn Back
              </span>
            </button>
          ) : null}
        </div>

        {/* Center Spine Shadow on Desktop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-8 -translate-x-1/2 bg-gradient-to-r from-black/15 via-black/5 to-black/15 lg:block"
        />

        {/* Right Page */}
        <div className="op-logbook-page relative flex flex-col justify-between border-t-[3px] border-border-ink/40 p-6 pb-14 sm:p-8 sm:pb-14 lg:border-t-0">
          {activeSpread.rightPage}
          <div className="pointer-events-none absolute bottom-3 left-6 font-mono text-xs font-extrabold text-muted/70">
            PAGE {rightPageNum}
          </div>
          {spreadIndex < spreads.length - 1 ? (
            <button
              type="button"
              onClick={() => goToSpread(spreadIndex + 1)}
              aria-label="Turn to next page"
              className="group absolute right-0 bottom-0 z-20 flex h-12 w-36 cursor-pointer items-end justify-end pr-8 pb-2.5"
            >
              <span
                aria-hidden="true"
                className="op-page-curl-right absolute right-0 bottom-0 h-8 w-8 group-hover:h-11 group-hover:w-11"
              />
              <span className="relative z-10 inline-flex items-center gap-1 font-mono text-xs font-extrabold text-accent group-hover:underline">
                Turn Page <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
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
 * Plays an ancient Poneglyph rune flicker/decipher sequence when entering the
 * viewport (or on manual replay), then smoothly reveals the deciphered content.
 */
export function PoneglyphSlab({
  isDark,
  decipherDelayMs = 1250,
  glyphSeed = 1,
  className = "",
  children,
}: {
  isDark: boolean;
  decipherDelayMs?: number;
  glyphSeed?: number;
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
    <article
      ref={slabRef}
      data-dominion=""
      className={`op-poneglyph-slab relative overflow-hidden p-5 sm:p-7 ${className}`}
    >
      <div
        className={`relative flex h-full min-h-[220px] flex-col border-2 p-5 sm:p-6 ${
          isDark
            ? "border-[#F59E0B]/40 bg-[#0B0617]/50"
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
    </article>
  );
}

/**
 * 5. Marine HQ Wax-Sealed Warrant Card.
 * Used for Certificates & Credentials in a clean scannable grid.
 */
export function MarineWarrantCard({
  isAccredited = false,
  isDark,
  className = "",
  children,
}: {
  isAccredited?: boolean;
  isDark: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <article
      data-dominion=""
      className={`op-marine-warrant relative flex flex-col justify-between rounded-xl p-5 ${
        isAccredited
          ? isDark
            ? "ring-2 ring-[#F59E0B]"
            : "ring-2 ring-[#6D28D9]"
          : ""
      } ${className}`}
    >
      {/* Corner Wax Seal */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -top-2.5 -right-2.5 grid h-8 w-8 place-items-center rounded-full border-2 text-xs font-black shadow-md ${
          isAccredited
            ? "border-[#1B1136] bg-[#F59E0B] text-[#1B1136]"
            : isDark
              ? "border-[#F59E0B] bg-[#6D28D9] text-white"
              : "border-[#1B1136] bg-[#D91B7A] text-white"
        }`}
      >
        {isAccredited ? "★" : "⚖"}
      </span>
      {children}
    </article>
  );
}

/**
 * 6. Den Den Mushi Transponder Dispatch Desk Container.
 * Used for Contact section.
 */
export function DispatchDeskContainer({
  isDark,
  consoleHeader,
  children,
}: {
  isDark: boolean;
  consoleHeader?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={`op-dispatch-desk relative border-t-[4px] border-b-[4px] py-8 sm:py-10 ${
        isDark ? "border-[#A855F7]/50" : "border-[#1B1136]/25"
      }`}
    >
      {consoleHeader ? (
        <div
          className={`mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-dashed pb-4 ${
            isDark ? "border-purple-500/30" : "border-[#1B1136]/15"
          }`}
        >
          {consoleHeader}
        </div>
      ) : null}

      {children}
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
        {/* Twin Gold Iron Bands on the Lid */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-[14%] w-5 border-x-2 border-[#381d0b] bg-gradient-to-b from-[#FDE047] via-[#D4A359] to-[#A16207]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-[14%] w-5 border-x-2 border-[#381d0b] bg-gradient-to-b from-[#FDE047] via-[#D4A359] to-[#A16207]"
        />

        <div className="relative z-10 rounded-md bg-black/35 px-4 py-1 backdrop-blur-[2px]">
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

      {/* Central Brass Keyhole Lockplate overlapping Lid & Chest */}
      <div
        aria-hidden="true"
        className="relative z-20 mx-auto -my-5 grid h-12 w-14 place-items-center rounded-b-xl border-[3px] border-[#381d0b] bg-gradient-to-b from-[#FDE047] to-[#CA8A04] shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
      >
        <div className="flex flex-col items-center">
          <span className="h-3 w-3 rounded-full bg-[#1B1136]" />
          <span className="-mt-0.5 h-3 w-1.5 rounded-b-sm bg-[#1B1136]" />
        </div>
      </div>

      {/* Main Velvet-Lined Chest Body */}
      <div className="op-treasure-chest relative p-5 pt-10 sm:p-7 sm:pt-12">
        {/* Twin Vertical Gold Iron Straps continuing down the Chest Base */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-[12%] hidden w-4 bg-gradient-to-b from-[#FACC15]/25 via-[#D4A359]/15 to-[#FACC15]/25 sm:block"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-[12%] hidden w-4 bg-gradient-to-b from-[#FACC15]/25 via-[#D4A359]/15 to-[#FACC15]/25 sm:block"
        />

        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}
