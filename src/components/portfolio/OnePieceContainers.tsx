"use client";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";
import dynamic from "next/dynamic";
import { Star } from "lucide-react";
import {
  ArmamentShineOverlay,
  ObservationFutureSightOverlay,
} from "./HakiEffects";
import { ProjectMark } from "./ProjectMark";
import type { PortfolioProject } from "./portfolioData";
import wallStyles from "./BountyWall.module.css";

const PaperFlipLogbook = dynamic(
  () => import("./PaperFlipLogbook").then((m) => m.PaperFlipLogbook),
  { ssr: true }
);

/** "All", or one of the projects' categories. */
export type BoardFilter = string;
const USUAL_ORDER = ["Full-Stack", "AI & Vision", "Web3 & Security", "Mobile"];

/** Every category in use: the usual four first, then new ones in the order they appear. */
export function boardFilters(projects: PortfolioProject[]): BoardFilter[] {
  const used = new Set(projects.map((project) => project.category).filter(Boolean));
  const known = USUAL_ORDER.filter((category) => used.has(category));
  return ["All", ...known, ...[...used].filter((category) => !known.includes(category))];
}

const SMALL_POSTER_LEANS = [-1.1, 0.8, -0.6, 1.0, -0.8, 0.7];

/** A poster as it looks from across the room, hung on the page itself (phones). */
export const SmallPoster = memo(function SmallPoster({
  project,
  index,
  isDark,
  armamentOn,
  observationOn,
  onPick,
}: {
  project: PortfolioProject;
  index: number;
  isDark: boolean;
  armamentOn: boolean;
  observationOn: boolean;
  onPick: (project: PortfolioProject, from?: Element | null) => void;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={`${project.title}, view case study`}
      onClick={(e) => onPick(project, e.currentTarget.querySelector("[data-dominion]"))}
      className={`op-poster-tilt-wrap ${wallStyles.small}`}
      style={
        { "--poster-tilt": `${SMALL_POSTER_LEANS[index % SMALL_POSTER_LEANS.length]}deg` } as CSSProperties
      }
    >
      <span
        data-dominion=""
        data-hardened={armamentOn || undefined}
        className={`op-pinned-poster rubber-card gear-reactive-frame ${wallStyles.smallSheet} ${
          armamentOn ? "haki-armament-surface" : observationOn ? "haki-observation-surface" : ""
        }`}
      >
        <PosterPin pinStyle={index < 3 ? "wax" : "pushpin"} isDark={isDark} />
        <span className={wallStyles.portrait}>
          <ProjectMark project={project} isDark={armamentOn} className={wallStyles.icon} />
        </span>
        <span className={wallStyles.title}>{project.title}</span>
        <span className={wallStyles.kind}>
          {project.isEmperorTier ? <Star aria-hidden="true" className={wallStyles.star} /> : null}
          {project.category}
        </span>
      </span>
    </button>
  );
});

/**
 * Wooden/brass corner rivet for physical board and desk containers.
 */
const CornerRivet = memo(function CornerRivet({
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
});

/**
 * 1. Tavern / Marine Bounty Corkboard Container.
 * Houses pinned project posters with a timber/obsidian frame, corner rivets,
 * a wooden/brass header plaque, and an integrated filter rail.
 */
export const BountyBoardContainer = memo(function BountyBoardContainer({
  plaqueTitle,
  plaqueSubtitle,
  filterRail,
  isDark,
  boardRef,
  children,
}: {
  plaqueTitle: string;
  plaqueSubtitle?: string;
  filterRail?: ReactNode;
  isDark: boolean;
  boardRef?: Ref<HTMLDivElement>;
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

      <div ref={boardRef} className="op-bounty-board power-rim relative p-4 sm:p-6 lg:p-8">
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
                ? "border-[#D49B38] bg-[#1D140D] text-[#FAF2E1] shadow-[0_8px_12px_-6px_rgba(0,0,0,0.8)]"
                : "border-[#3B1F0E] bg-[#FFF8E7] text-[#1B1136] shadow-[0_8px_12px_-6px_rgba(34,18,6,0.6)]"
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
});

/**
 * Glossy red pushpin at the top center of each PinnedPosterCard & SmallPoster.
 */
export const PosterPin = memo(function PosterPin({
  pinStyle: _pinStyle,
  isDark: _isDark,
}: {
  pinStyle?: "pushpin" | "kunai" | "wax";
  isDark?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/images/board-pin.webp"
      alt=""
      aria-hidden="true"
      width={128}
      height={128}
      decoding="async"
      draggable={false}
      className="pointer-events-none absolute -top-3.5 left-1/2 z-20 h-9 w-9 -translate-x-1/2 select-none"
    />
  );
});

/**
 * 2. Pinned Poster Card for the Bounty Corkboard.
 * Isolates resting tilt on an outer wrapper so Gear 0–5, Haki, and Gear 5
 * Companion animations operate conflict-free on the poster surface itself.
 */
export const PinnedPosterCard = memo(function PinnedPosterCard({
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
      style={{ "--poster-tilt": `${tiltDeg}deg`, contain: "layout style" } as CSSProperties}
      data-relief-tilt={observationOn ? undefined : ""}
      className="op-poster-tilt-wrap g3-stack-item h-full"
    >
      <article
        data-dominion=""
        data-featured={featured || undefined}
        className={`op-pinned-poster rubber-card gear-reactive-frame relative flex h-full flex-col rounded-[3px] p-4 pt-5 sm:p-5 sm:pt-6 ${
          armamentOn
            ? "haki-armament-surface"
            : observationOn
              ? "haki-observation-surface"
              : ""
        } ${
          featured && !armamentOn && !observationOn
            ? "ring-1 ring-[#7a5a2b]/65"
            : ""
        } ${className}`}
      >
        <PosterPin pinStyle={pinStyle} isDark={isDark} />
        {/* Inner Wanted-Poster Weathered Frame */}
        <div
          className={`relative z-10 flex h-full flex-col border p-3.5 sm:p-4 ${
            armamentOn
              ? "rounded-lg border-2 border-dashed border-[#FBBF24]/45"
              : "border-[#4b3317]/40 bg-[#fdf5e2]/20"
          }`}
        >
          {children}
        </div>
      </article>
    </div>
  );
});

export interface LogbookSpread {
  id: string;
  tabLabel: string;
  leftPage: ReactNode;
  rightPage?: ReactNode;
}

/**
 * 3. Captain's Open Logbook Container (Flippable Multi-Spread Bound Journal).
 * Supports flipping between two-page spreads with multi-strip curved 3D paper
 * physics, organic non-repeating variations, corner-peel drag, and paper foley.
 */
export const CaptainLogbookContainer = memo(function CaptainLogbookContainer({
  spreads,
  soundOn = true,
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
}: {
  spreads: LogbookSpread[];
  soundOn?: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  obsBurstKey?: number;
}) {
  return (
    <PaperFlipLogbook
      spreads={spreads}
      soundOn={soundOn}
      armamentOn={armamentOn}
      observationOn={observationOn}
      obsBurstKey={obsBurstKey}
    />
  );
});

const GRASS_PALETTES = [
  ["#1f4a50", "#24594a", "#2b6a45"],
  ["#3b7f42", "#4c913f", "#6aa63f"],
  ["#5f9f40", "#93bf42", "#b9d04c"],
] as const;

interface GrassBlade {
  d: string;
  fill: string;
}

function createGrassRng(seed: number) {
  let s = (seed * 2654435761) | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildGrassBladePath(
  x: number,
  y: number,
  len: number,
  wide: number,
  deg: number,
  bend: number
): string {
  const a = (deg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const at = (u: number, v: number) =>
    `${(x + cos * u - sin * v).toFixed(1)} ${(y + sin * u + cos * v).toFixed(1)}`;
  return `M${at(0, 0)}C${at(len * 0.3, bend * 0.3 - wide)} ${at(len * 0.7, bend * 0.8 - wide * 0.8)} ${at(len, bend)}C${at(len * 0.7, bend * 0.8 + wide * 0.6)} ${at(len * 0.3, bend * 0.3 + wide)} ${at(0, 0)}Z`;
}

function generatePoneglyphGrassSet(seed: number): {
  leftFront: GrassBlade[];
  rightFront: GrassBlade[];
  leftBack: GrassBlade[];
  rightBack: GrassBlade[];
} {
  const r = createGrassRng(seed + 41);
  const between = (a: number, b: number) => a + r() * (b - a);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(r() * list.length)];

  const leftFront: GrassBlade[] = [];
  const rightFront: GrassBlade[] = [];
  const leftBack: GrassBlade[] = [];
  const rightBack: GrassBlade[] = [];

  // Back shadow fronds peeking behind the stone silhouette (left & chamfered right)
  for (let i = 0; i < 8; i++) {
    const t = Math.pow(i / 7, 1.35);
    leftBack.push({
      d: buildGrassBladePath(
        13.5,
        131 - t * 84,
        between(20, 36) * (1 - t * 0.42),
        between(2.2, 3.6),
        between(-134, -108),
        between(-6, 4)
      ),
      fill: pick(GRASS_PALETTES[0]),
    });
  }
  for (let i = 0; i < 10; i++) {
    const onChamfer = i < 4;
    if (onChamfer) {
      const s = (i + between(0.1, 0.9)) / 4;
      rightBack.push({
        d: buildGrassBladePath(
          41 + s * 26,
          152 - s * 19.5,
          between(22, 36),
          between(2.3, 3.8),
          between(-72, -46),
          between(-4, 6)
        ),
        fill: pick(GRASS_PALETTES[0]),
      });
    } else {
      const t = Math.pow((i - 4) / 5, 1.35);
      rightBack.push({
        d: buildGrassBladePath(
          66.5,
          132 - t * 88,
          between(20, 36) * (1 - t * 0.44),
          between(2.2, 3.6),
          between(-70, -44),
          between(-4, 6)
        ),
        fill: pick(GRASS_PALETTES[0]),
      });
    }
  }

  // Front silhouette blades across 3 painterly depth layers (matching glade-grass.webp)
  for (let layer = 0; layer < 3; layer++) {
    const palette = GRASS_PALETTES[layer];
    const layerScale = 1 - layer * 0.14;

    // 1. Left corner & front-left foot blend (viewBox 56 x 144; left edge x=13, bottom y=132)
    for (let i = 0; i < 10; i++) {
      const u = (i + between(0.05, 0.95)) / 10;
      const x = 11 + u * 42;
      const y = 132 + between(-1, 3);
      const len = between(22, 42) * layerScale * (0.85 + 0.25 * Math.sin(u * Math.PI));
      const deg = u < 0.2 ? between(-112, -84) : between(-104, -72);
      leftFront.push({
        d: buildGrassBladePath(x, y, len, between(2.0, 3.6), deg, between(-6, 6)),
        fill: pick(palette),
      });
    }

    // 2. Left vertical edge climbing blades (dense at corner, tapering sparse up the border)
    for (let i = 0; i < 6; i++) {
      const u = (i + between(0.1, 0.9)) / 6;
      const t = Math.pow(u, 1.45);
      const y = 130 - t * 98;
      const x = 13 + between(-1.4, 1.4);
      const len = (34 - t * 20) * layerScale * between(0.85, 1.12);
      // Mostly upward/outward; lower blades occasionally hug just inside the stone rim (safe < 12px)
      const deg =
        t < 0.45 && i % 3 === 1 ? between(-85, -76) : between(-116, -90);
      leftFront.push({
        d: buildGrassBladePath(x, y, len, between(1.8, 3.2), deg, between(-5, 5)),
        fill: pick(palette),
      });
    }

    // 3. Right front-bottom approach (viewBox 80 x 164; corner at (41,152))
    for (let i = 0; i < 8; i++) {
      const u = (i + between(0.05, 0.95)) / 8;
      const x = 4 + u * 37;
      const y = 152 + between(-1, 3);
      const len = between(22, 42) * layerScale;
      rightFront.push({
        d: buildGrassBladePath(
          x,
          y,
          len,
          between(2.0, 3.6),
          between(-108, -70),
          between(-6, 6)
        ),
        fill: pick(palette),
      });
    }

    // 4. Chamfered diagonal base trace: exact line from (41, 152) to (67, 132.5)
    for (let i = 0; i < 9; i++) {
      const s = (i + between(0.05, 0.95)) / 9;
      const x = 41 + s * 26;
      const y = 152 - s * 19.5 + between(-1, 2.2);
      const len = between(22, 38) * layerScale * (1 - s * 0.14);
      const deg = between(-108, -64);
      rightFront.push({
        d: buildGrassBladePath(x, y, len, between(2.0, 3.5), deg, between(-6, 6)),
        fill: pick(palette),
      });
    }

    // 5. Back-right vertical side climbing blades from (67, 132.5) upward
    for (let i = 0; i < 7; i++) {
      const u = (i + between(0.1, 0.9)) / 7;
      const t = Math.pow(u, 1.45);
      const y = 132 - t * 102;
      const x = 67 + between(-1.4, 1.4);
      const len = (34 - t * 21) * layerScale * between(0.85, 1.12);
      const deg =
        i % 3 === 0 ? between(-112, -96) : between(-94, -64);
      rightFront.push({
        d: buildGrassBladePath(x, y, len, between(1.8, 3.2), deg, between(-5, 5)),
        fill: pick(palette),
      });
    }
  }

  return { leftFront, rightFront, leftBack, rightBack };
}

export const PoneglyphGrassLayer = memo(function PoneglyphGrassLayer({
  seed,
  sideFace,
  layer,
}: {
  seed: number;
  sideFace: "left" | "right";
  layer: "back" | "front";
}) {
  const blades = useMemo(() => generatePoneglyphGrassSet(seed), [seed]);
  const leftPaths = layer === "back" ? blades.leftBack : blades.leftFront;
  const rightPaths = layer === "back" ? blades.rightBack : blades.rightFront;

  return (
    <div
      aria-hidden="true"
      data-side={sideFace}
      style={{ "--glyph-shift": seed } as CSSProperties}
      className={
        layer === "back" ? "op-poneglyph-grass-back" : "op-poneglyph-grass"
      }
    >
      {layer === "front" ? (
        <div className="op-poneglyph-grass-strip" />
      ) : null}
      <svg
        viewBox="0 0 56 144"
        fill="none"
        className="op-poneglyph-grass-left"
      >
        {leftPaths.map((blade, idx) => (
          <path key={idx} d={blade.d} fill={blade.fill} />
        ))}
      </svg>
      <svg
        viewBox="0 0 80 164"
        fill="none"
        className="op-poneglyph-grass-chamfer"
      >
        {rightPaths.map((blade, idx) => (
          <path key={idx} d={blade.d} fill={blade.fill} />
        ))}
      </svg>
    </div>
  );
});

/**
 * 4. Road Poneglyph: a great cut cube of slate-blue stone standing in the grass.
 * The bezel is clipped to the cube's outline (front plus subtle top and receding
 * side), so Gear 2–5 and Haki rims and glows hug the whole block.
 */
export const PoneglyphSlab = memo(function PoneglyphSlab({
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
      style={{ contain: "layout style" }}
      data-relief-tilt={observationOn ? undefined : ""}
      data-side={sideFace}
      className="op-poneglyph-wrap g3-stack-item relative h-full"
    >
      <div
        aria-hidden="true"
        data-side={sideFace}
        className="op-poneglyph-ground-shadow"
      >
        <span className="op-poneglyph-shadow-pool" />
        <span className="op-poneglyph-shadow-front" />
        <span className="op-poneglyph-shadow-chamfer" />
      </div>
      <PoneglyphGrassLayer seed={glyphSeed} sideFace={sideFace} layer="back" />
      <article
        ref={slabRef}
        data-dominion=""
        data-side={sideFace}
        className={`op-poneglyph-frame rubber-card gear-reactive-frame relative z-[2] h-full ${
          armamentOn
            ? "haki-armament-surface"
            : observationOn
              ? "haki-observation-surface"
              : ""
        } ${className}`}
      >
        <div className="op-poneglyph-bezel relative h-full">
          <div className="op-poneglyph-core relative flex h-full flex-col">
            <div aria-hidden="true" className="op-poneglyph-side" />
            <div aria-hidden="true" className="op-poneglyph-top" />
            <div
              data-phase={phase}
              style={{ "--glyph-shift": glyphSeed } as CSSProperties}
              className="op-poneglyph-slab relative z-[3] flex flex-1 flex-col overflow-hidden"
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
        </div>
      </article>
      <PoneglyphGrassLayer seed={glyphSeed} sideFace={sideFace} layer="front" />
    </div>
  );
});

/**
 * 6. Den Den Mushi Parchment Scroll Container (uses the rolled parchment scroll asset).
 * Expands cleanly to any content height while keeping crisp top/bottom wooden-paper rollers.
 */
export const DispatchDeskContainer = memo(function DispatchDeskContainer({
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
        className={`op-dispatch-panel gear-reactive-frame relative overflow-visible ${
          armamentOn
            ? "haki-armament-surface rounded-2xl p-6 sm:p-8"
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

        {armamentOn ? (
          <div className="relative z-10">
            {consoleHeader ? (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b-2 border-dashed border-[#FBBF24]/45 pb-4">
                {consoleHeader}
              </div>
            ) : null}
            {children}
          </div>
        ) : (
          <div className="op-scroll-shell relative z-10 drop-shadow-[0_16px_26px_rgba(24,12,4,0.42)]">
            {/* Top Rolled Parchment Cylinder */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/contact-scroll-top.webp"
              alt=""
              aria-hidden="true"
              width={960}
              height={52}
              decoding="async"
              draggable={false}
              className={`pointer-events-none relative z-20 block w-full select-none ${
                isDark ? "brightness-[0.84] contrast-[1.06]" : ""
              }`}
            />

            {/* Expandable Aged Parchment Sheet Body */}
            <div className="op-dispatch-scroll-body relative z-10 -my-[3px] mx-[4.4%] px-5 py-6 text-[#1a1006] sm:px-8 sm:py-7">
              <div className="relative z-10">
                {consoleHeader ? (
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-[#5a3e1e]/35 pb-3.5">
                    {consoleHeader}
                  </div>
                ) : null}
                {children}
              </div>
            </div>

            {/* Bottom Rolled Parchment Cylinder */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/contact-scroll-bottom.webp"
              alt=""
              aria-hidden="true"
              width={960}
              height={53}
              decoding="async"
              draggable={false}
              className={`pointer-events-none relative z-20 block w-full select-none ${
                isDark ? "brightness-[0.84] contrast-[1.06]" : ""
              }`}
            />
          </div>
        )}
      </div>
    </div>
  );
});

/**
 * 7. Navigator's Parchment Chart Desk Container (for /lab).
 */
export const NavigatorChartDesk = memo(function NavigatorChartDesk({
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
});
