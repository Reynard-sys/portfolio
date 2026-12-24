"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Award,
  BadgeCheck,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Github,
  Layers,
  MapPin,
  Radio,
  Shield,
  Sparkles,
  Terminal,
  Trophy,
  Users,
} from "lucide-react";
import { ProjectOnePieceIcon, StrawHatDenDenMushi } from "./OnePieceArt";
import {
  ArmamentShineOverlay,
  ObservationFutureSightOverlay,
} from "./HakiEffects";
import {
  BountyBoardContainer,
  CaptainLogbookContainer,
  DispatchDeskContainer,
  MarineWarrantCard,
  PinnedPosterCard,
  PoneglyphSlab,
  TreasureChestContainer,
} from "./OnePieceContainers";
import { NavigatorDesk } from "./NavigatorDesk";
import { RubberScrollReveal } from "./RubberScroll";
import { JungleGlade, ShipDeck, TownSquare } from "./SceneBackdrops";
import {
  BOUNTY_ERAS,
  CREW_MATCHER_ROLES,
  PORTFOLIO_CERTIFICATES,
  PORTFOLIO_EVENTS,
  PORTFOLIO_NOW_STATUS,
  PORTFOLIO_PLANNED_TODOS,
  PORTFOLIO_PROJECTS,
  type GearLevel,
  type PortfolioCertificate,
  type PortfolioEvent,
  type PortfolioProject,
  type ProjectCategory,
} from "./portfolioData";
import { fireArmamentClang, fireGear5Pop, scrollToSection } from "./sakugaHelpers";

const POSTER_TILTS = [-1.1, 0.8, -0.6, 1.0, -0.8, 0.7];
const PIN_STYLES: Array<"pushpin" | "kunai" | "wax"> = [
  "pushpin",
  "wax",
  "kunai",
];

/* ============================================================================
   1. BOUNTY CORKBOARD PROJECTS SECTION
   Replaces the generic bento grid with a wooden/corkboard wall where
   projects are pinned as Wanted-style flyers with real metrics & links.
   ============================================================================ */
export function BountyBoardProjectsSection({
  sectionId,
  isDark,
  observationOn,
  armamentOn,
  obsBurstKey,
  onSelectProject,
  onHoverReadout,
  onActionBurst,
}: {
  sectionId: string;
  isDark: boolean;
  observationOn: boolean;
  armamentOn: boolean;
  obsBurstKey: number;
  onSelectProject: (p: PortfolioProject) => void;
  onHoverReadout?: (text: string) => void;
  onActionBurst?: (
    el: Element | null,
    variant?: "armament" | "dawn" | "eclipse" | "observation"
  ) => void;
}) {
  const [filter, setFilter] = useState<"All" | ProjectCategory>("All");
  const [showAll, setShowAll] = useState(false);

  const INITIAL_VISIBLE_COUNT = 6;

  const filterOptions: Array<"All" | ProjectCategory> = [
    "All",
    "Full-Stack",
    "AI & Vision",
    "Web3 & Security",
    "Mobile",
  ];

  // Sort Flagships first so the top row always showcases the strongest work
  const sortedProjects = useMemo(() => {
    const base =
      filter === "All"
        ? PORTFOLIO_PROJECTS
        : PORTFOLIO_PROJECTS.filter((p) => p.category === filter);
    return [...base].sort(
      (a, b) => Number(b.isEmperorTier) - Number(a.isEmperorTier)
    );
  }, [filter]);

  const visibleList = showAll
    ? sortedProjects
    : sortedProjects.slice(0, INITIAL_VISIBLE_COUNT);
  const hiddenCount = Math.max(0, sortedProjects.length - visibleList.length);

  const featuredProjects = filter === "All" ? visibleList.slice(0, 3) : [];
  const boardProjects =
    filter === "All" ? visibleList.slice(3) : visibleList;

  return (
    <section id={sectionId} className="op-scene-section relative isolate">
      <TownSquare />
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div className="op-desk-note mb-10 flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-7">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:shrink-0 lg:text-4xl">
              Project Bounty Board
            </h2>
            <p className="gear-scalable-copy max-w-xl text-sm text-muted sm:text-base">
              Pinned builds from the Grand Line—flagships with architecture
              snapshots and real impact metrics first, followed by the full crew
              archive.
            </p>
          </div>
        </RubberScrollReveal>

        {(observationOn || armamentOn) && (
          <div className="mb-5 flex flex-wrap items-center gap-2.5 font-mono text-xs font-extrabold">
            {observationOn && (
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#D91B7A] bg-surface px-3 py-1 text-[#D91B7A]">
                <Eye className="h-3.5 w-3.5" />
                OBSERVATION X-RAY ACTIVE: Move your cursor to inspect telemetry &amp; Light/Dark reality
              </span>
            )}
            {armamentOn && (
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#FBBF24] bg-[#07050C] px-3 py-1 text-[#FDE047] shadow-[3px_3px_0_#F59E0B]">
                <Shield className="h-3.5 w-3.5 text-[#FBBF24]" />
                BUSOSHOKU KOKA ACTIVE: Hardened obsidian steel, Ryuo proofs &amp; copyable commands
              </span>
            )}
          </div>
        )}

        <BountyBoardContainer
          isDark={isDark}
          plaqueTitle={`WANTED BUILDS · ${sortedProjects.length} PINNED`}
          plaqueSubtitle="Click any poster for architecture & code"
          filterRail={filterOptions.map((opt) => {
            const active = filter === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={(e) => {
                  setFilter(opt);
                  setShowAll(false);
                  fireGear5Pop(e.currentTarget, {
                    sfxText: "GOMU GOMU NO!",
                    silentText: true,
                  });
                }}
                className={`rubber-pill cursor-pointer rounded-lg border-2 px-3 py-1.5 font-mono text-xs font-extrabold transition ${
                  active
                    ? isDark
                      ? "border-[#1E1006] bg-[#F59E0B] text-[#1A0E06] shadow-[3px_3px_0_rgba(0,0,0,0.65)]"
                      : "border-[#1B1136] bg-[#6D28D9] text-white shadow-[3px_3px_0_#1B1136]"
                    : isDark
                      ? "border-[#8C6239] bg-[#1E150E] text-[#FAF2E1] hover:border-[#F59E0B]"
                      : "border-[#3B1F0E]/60 bg-[#FFF8E7] text-[#1B1136] hover:bg-white"
                }`}
              >
                {opt}
              </button>
            );
          })}
        >
          {/* Top Row: 3 Featured Flagships with Visual Snapshot Header */}
          {featuredProjects.length > 0 ? (
            <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
              {featuredProjects.map((project, idx) => (
                <RubberScrollReveal
                  key={project.id}
                  delayMs={idx * 55}
                  direction={idx % 2 === 0 ? "left" : "right"}
                  className="h-full"
                >
                  <ProjectPosterItem
                    project={project}
                    index={idx}
                    featured
                    isDark={isDark}
                    observationOn={observationOn}
                    armamentOn={armamentOn}
                    obsBurstKey={obsBurstKey}
                    onSelectProject={onSelectProject}
                    onHoverReadout={onHoverReadout}
                    onActionBurst={onActionBurst}
                  />
                </RubberScrollReveal>
              ))}
            </div>
          ) : null}

          {/* Even Grid for Remaining / Filtered Posters */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {boardProjects.map((project, idx) => (
              <RubberScrollReveal
                key={project.id}
                delayMs={(idx % 3) * 55}
                direction={idx % 2 === 0 ? "up" : "pop"}
                className="h-full"
              >
                <ProjectPosterItem
                  project={project}
                  index={idx + featuredProjects.length}
                  featured={false}
                  isDark={isDark}
                  observationOn={observationOn}
                  armamentOn={armamentOn}
                  obsBurstKey={obsBurstKey}
                  onSelectProject={onSelectProject}
                  onHoverReadout={onHoverReadout}
                  onActionBurst={onActionBurst}
                />
              </RubberScrollReveal>
            ))}
          </div>

          {/* See More / Show Less Board Control */}
          {sortedProjects.length > INITIAL_VISIBLE_COUNT ? (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={(e) => {
                  setShowAll((prev) => !prev);
                  fireGear5Pop(e.currentTarget, {
                    sfxText: showAll ? "GOMU GOMU!" : "ALL HANDS!!",
                  });
                }}
                className={`rubber-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border-[3px] px-6 py-2.5 font-display text-sm font-extrabold uppercase tracking-wide shadow-[4px_4px_0_rgba(27,17,54,0.35)] transition ${
                  isDark
                    ? "border-[#D49B38] bg-[#221912] text-[#FAF2E1] shadow-[4px_4px_0_rgba(0,0,0,0.65)] hover:bg-[#F59E0B] hover:text-[#1A0E06]"
                    : "border-[#3B1F0E] bg-[#FFF8E7] text-[#1B1136] hover:bg-[#6D28D9] hover:text-white"
                }`}
              >
                {showAll ? (
                  <>
                    Show Fewer Posters <ChevronUp className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    See More Posters ({hiddenCount} more){" "}
                    <ChevronDown className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          ) : null}
        </BountyBoardContainer>
      </div>
    </section>
  );
}

function ProjectPosterItem({
  project,
  index,
  featured,
  isDark,
  observationOn,
  armamentOn,
  obsBurstKey,
  onSelectProject,
  onHoverReadout,
  onActionBurst,
}: {
  project: PortfolioProject;
  index: number;
  featured: boolean;
  isDark: boolean;
  observationOn: boolean;
  armamentOn: boolean;
  obsBurstKey: number;
  onSelectProject: (p: PortfolioProject) => void;
  onHoverReadout?: (text: string) => void;
  onActionBurst?: (
    el: Element | null,
    variant?: "armament" | "dawn" | "eclipse" | "observation"
  ) => void;
}) {
  const [copiedCmd, setCopiedCmd] = useState(false);
  const tilt = POSTER_TILTS[index % POSTER_TILTS.length];
  const pinStyle = featured ? "wax" : PIN_STYLES[index % PIN_STYLES.length];

  const handleCopySnippet = (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      navigator.clipboard?.writeText(project.codeSnippet);
    } catch {
      // ignore clipboard errors
    }
    setCopiedCmd(true);
    fireArmamentClang(e.currentTarget, "COPIED · KOKA!");
    window.setTimeout(() => setCopiedCmd(false), 1600);
  };

  return (
    <PinnedPosterCard
      tiltDeg={tilt}
      pinStyle={pinStyle}
      isDark={isDark}
      featured={featured}
      armamentOn={armamentOn}
      observationOn={observationOn}
    >
      <ArmamentShineOverlay active={armamentOn} variant="card" />
      <ObservationFutureSightOverlay
        active={observationOn && !armamentOn}
        burstKey={obsBurstKey}
        cursorLabel={`${project.title} · ${project.perfMetric}`}
      />

      {/* Poster Header: Position Only + Flagship */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span
          className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md border px-2.5 py-0.5 font-mono text-xs font-extrabold ${
            armamentOn
              ? "border-[#FBBF24]/60 bg-black/65 text-[#FDE047]"
              : isDark
                ? "border-[#7D5E3F] bg-[#36291D] text-[#FAF2E1]"
                : "border-[#1B1136]/30 bg-[#F3EEFF] text-[#1B1136]"
          }`}
        >
          {armamentOn ? "BUSOSHOKU · HARDENED" : project.ownership}
        </span>
        {project.isEmperorTier ? (
          <span
            className={`shrink-0 whitespace-nowrap font-mono text-xs font-extrabold uppercase ${
              armamentOn
                ? "text-[#FDE047]"
                : isDark
                  ? "text-[#F5B942]"
                  : "text-[#D91B7A]"
            }`}
          >
            ★ Flagship
          </span>
        ) : null}
      </div>

      {/* Visual Snapshot Box */}
      <div
        className={`relative z-10 mt-3 flex items-center gap-3 rounded-lg border-2 p-3 ${
          armamentOn
            ? "border-[#A855F7]/50 bg-black/55"
            : isDark
              ? featured
                ? "border-[#D99B38]/60 bg-[#17120D]"
                : "border-[#6E5338]/70 bg-[#17120D]"
              : "border-[#1B1136]/20 bg-[#FBF6E8]"
        }`}
      >
        <div
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-lg border-2 ${
            armamentOn
              ? "border-[#FBBF24]/65 bg-black/75"
              : isDark
                ? "border-[#C89646]/65 bg-[#241B14]"
                : "border-[#1B1136] bg-white"
          }`}
        >
          <ProjectOnePieceIcon
            kind={project.kind}
            className="h-8 w-8"
            isDark={isDark || armamentOn}
          />
        </div>
        <div className="min-w-0">
          <div
            className={`truncate font-mono text-xs font-bold ${
              armamentOn
                ? "text-[#C4B5FD]"
                : isDark
                  ? "text-[#C4B297]"
                  : "text-muted"
            }`}
          >
            {project.epithet}
          </div>
          <div
            className={`truncate font-mono text-xs font-extrabold ${
              armamentOn
                ? "text-[#FDE047]"
                : isDark
                  ? "text-[#F5B942]"
                  : "text-[#6D28D9]"
            }`}
          >
            {project.perfMetric}
          </div>
        </div>
      </div>

      {/* Title & Summary / Armament Ryuo Proof */}
      <div className="relative z-10 mt-3.5 flex-1">
        <h3
          className={`font-display text-xl font-extrabold leading-snug ${
            armamentOn
              ? "text-white"
              : isDark
                ? "text-[#FAF2E1]"
                : "text-ink"
          }`}
        >
          {project.title}
        </h3>
        {armamentOn ? (
          <div className="mt-2.5 space-y-2">
            <div className="rounded-lg border border-[#A855F7]/50 bg-black/60 p-2.5 font-mono text-[11px] leading-snug text-[#E9DFFC]">
              <span className="font-extrabold text-[#FCD34D]">RYUO PROOF: </span>
              {project.securityProof}
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-white/20 bg-black/75 px-2.5 py-1.5 font-mono text-[11px] text-white">
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <Terminal className="h-3.5 w-3.5 shrink-0 text-[#A855F7]" />
                <code className="truncate">{project.codeSnippet}</code>
              </span>
              <button
                type="button"
                onClick={handleCopySnippet}
                className="shrink-0 cursor-pointer rounded border border-[#F59E0B]/60 bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#FCD34D] hover:bg-[#F59E0B]/30"
              >
                {copiedCmd ? (
                  <span className="inline-flex items-center gap-1">
                    <Check className="h-3 w-3 text-[#4ADE80]" /> Copied
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Copy className="h-3 w-3" /> Copy
                  </span>
                )}
              </button>
            </div>
          </div>
        ) : (
          <p
            className={`gear-scalable-copy mt-2 line-clamp-3 text-sm leading-relaxed ${
              isDark ? "text-[#D0C1A8]" : "text-muted"
            }`}
          >
            {project.summary}
          </p>
        )}

        {observationOn && !armamentOn && (
          <div
            className={`mt-3 rounded-lg border border-dashed border-[#D91B7A] px-2.5 py-2 font-mono text-[11px] ${
              isDark ? "bg-[#150E0B]/95" : "bg-white/95"
            }`}
          >
            <div className="text-[9.5px] font-extrabold uppercase text-[#F472B6]">
              X-RAY TELEMETRY · {project.bounty}
            </div>
            <div
              className={`mt-0.5 truncate font-bold ${
                isDark ? "text-[#FAF2E1]" : "text-ink"
              }`}
            >
              {project.bundleSpec}
            </div>
            {project.futureInsight ? (
              <div
                className={`mt-0.5 truncate text-[10px] font-semibold ${
                  isDark ? "text-[#CBBBA3]" : "text-muted"
                }`}
              >
                {project.futureInsight}
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Stack Tags (12px minimum) */}
      <div className="relative z-10 mt-4 flex flex-wrap gap-1.5">
        {project.stack.slice(0, 4).map((tech) => (
          <span
            key={tech}
            className={`rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${
              armamentOn
                ? "border-white/25 bg-black/55 text-white"
                : isDark
                  ? "border-[#664D34] bg-[#33271D] text-[#F5EBD6]"
                  : "border-[#1B1136]/20 bg-white text-ink"
            }`}
          >
            {tech}
          </span>
        ))}
      </div>

      {/* Poster Footer Actions */}
      <div
        className={`relative z-10 mt-4 flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed pt-3 ${
          armamentOn
            ? "border-white/20"
            : isDark
              ? "border-[#8C6B46]/35"
              : "border-border-subtle"
        }`}
      >
        <button
          type="button"
          onMouseEnter={() =>
            onHoverReadout?.(`${project.title} · ${project.perfMetric}`)
          }
          onMouseLeave={() => onHoverReadout?.("OBSERVATION · X-RAY INVERT")}
          onClick={(e) => {
            const cardEl = e.currentTarget.closest("[data-dominion]") ?? e.currentTarget;
            if (armamentOn) {
              fireArmamentClang(cardEl, "BUSOSHOKU KOKA!");
            }
            onActionBurst?.(
              cardEl,
              armamentOn
                ? "armament"
                : observationOn
                  ? "observation"
                  : isDark
                    ? "eclipse"
                    : "dawn"
            );
            onSelectProject(project);
          }}
          className={`inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs font-extrabold hover:underline ${
            armamentOn
              ? "text-[#FDE047]"
              : isDark
                ? "text-[#F5B942]"
                : "text-accent"
          }`}
        >
          Case Study <ArrowUpRight className="h-3.5 w-3.5" />
        </button>

        <div className="flex items-center gap-2">
          {project.repoUrl ? (
            <a
              href={project.repoUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`${project.title} GitHub repository`}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-xs font-bold transition-colors ${
                armamentOn
                  ? "border-white/25 bg-black/60 text-white hover:border-[#FDE047] hover:text-[#FDE047]"
                  : isDark
                    ? "border-[#75583B] bg-[#19130E] text-[#FAF2E1] hover:border-[#F59E0B] hover:text-[#F5B942]"
                    : "border-border-subtle text-ink hover:border-accent hover:text-accent"
              }`}
            >
              <Github className="h-3.5 w-3.5" /> Code
            </a>
          ) : null}
          {project.liveUrl ? (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`${project.title} live demo`}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-xs font-bold transition-colors ${
                armamentOn
                  ? "border-[#FBBF24]/60 bg-[#F59E0B]/20 text-[#FDE047] hover:bg-[#F59E0B]/35"
                  : isDark
                    ? "border-[#D99B38]/65 bg-[#F59E0B]/15 text-[#FDE047] hover:bg-[#F59E0B] hover:text-[#1A0E06]"
                    : "border-border-subtle text-ink hover:border-accent hover:text-accent"
              }`}
            >
              <ExternalLink className="h-3.5 w-3.5" /> Live
            </a>
          ) : null}
        </div>
      </div>
    </PinnedPosterCard>
  );
}

/* ============================================================================
   2. CAPTAIN'S LOGBOOK: ABOUT, EXPERIENCE & TECH STACK
   Replaces scattered status strips with a bound two-page Captain's Journal.
   ============================================================================ */
const SKILL_GROUPS = [
  {
    area: "Frontend & UI",
    items: ["Next.js", "React 19", "TypeScript", "Tailwind CSS", "Three.js"],
  },
  {
    area: "Backend & Systems",
    items: ["Node.js", "Laravel / PHP", "Java / JDBC", "PostgreSQL", "MySQL"],
  },
  {
    area: "AI, Vision & Agents",
    items: ["Gemini API", "OpenCV", "Python", "Agentic Workflows", "RAG"],
  },
  {
    area: "Web3, Mobile & Security",
    items: ["Flutter", "Polkadot / Ink!", "Firebase", "ISC2 CC", "Docker"],
  },
];

const CREW_DARK_ROLE_COLORS: Record<string, string> = {
  captain: "#FCA5A5",
  swordsman: "#4ADE80",
  navigator: "#FBBF24",
  shipwright: "#38BDF8",
};

export function LogbookExperienceSection({
  sectionId,
  isDark,
  gearMode,
  soundOn = true,
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
}: {
  sectionId: string;
  isDark: boolean;
  gearMode: GearLevel;
  soundOn?: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  obsBurstKey?: number;
}) {
  const pageCardClass = armamentOn
    ? "rounded-xl border-2 border-[#FBBF24]/35 bg-black/55"
    : isDark
      ? "rounded-xl border border-[#8C6E4B]/40 bg-[#1B1510]/70"
      : "rounded-xl border-2 border-border-subtle bg-surface/85";

  const chipClass = armamentOn
    ? "rounded-md border border-white/20 bg-black/60 px-2.5 py-1 font-mono text-xs font-bold text-white"
    : isDark
      ? "rounded-md border border-[#6E543A] bg-[#31271E] px-2.5 py-1 font-mono text-xs font-bold text-[#F6ECD8]"
      : "rounded-md border border-border-subtle bg-surface-alt px-2.5 py-1 font-mono text-xs font-bold text-ink";

  const pageAccent = armamentOn
    ? "text-[#FDE047]"
    : isDark
      ? "text-[#F5B942]"
      : "text-accent";
  const pageInk = armamentOn
    ? "text-white"
    : isDark
      ? "text-[#FAF2E1]"
      : "text-ink";
  const pageMuted = armamentOn
    ? "text-white/75"
    : isDark
      ? "text-[#D0C1A8]"
      : "text-muted";

  return (
    <section
      id={sectionId}
      className="relative isolate py-14 pb-40 sm:py-20 sm:pb-52"
    >
      <NavigatorDesk />
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1080px]">
        <RubberScrollReveal direction="up">
          <div className="op-desk-note mb-10 flex flex-col gap-3 p-5 sm:gap-8 sm:flex-row sm:items-end sm:justify-between sm:px-7">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:shrink-0 lg:text-4xl">
              About, Experience &amp; Stack
            </h2>
            <p className="gear-scalable-copy max-w-xl text-sm text-muted sm:text-base">
              BSIT student at PUP Sta. Mesa (1.18 GWA), GDG on Campus PUP
              developer, and full-stack builder shipping fast, reliable products.
            </p>
          </div>
        </RubberScrollReveal>

        <RubberScrollReveal direction="up" delayMs={60}>
          <CaptainLogbookContainer
            isDark={isDark}
            soundOn={soundOn}
            armamentOn={armamentOn}
            observationOn={observationOn}
            obsBurstKey={obsBurstKey}
            spreads={[
              {
                id: "bio-stack",
                tabLabel: "01–02 · Bio & Stack",
                leftPage: (
                  <div className="flex h-full flex-col justify-between gap-6">
                    <div>
                      <div
                        className={`flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider ${pageAccent}`}
                      >
                        <BookOpen className="h-4 w-4" />
                        {armamentOn
                          ? "BUSOSHOKU LOG · MANILA, PH"
                          : "Voyage Log · Manila, PH"}
                      </div>
                      <h3 className={`mt-2 font-display text-2xl font-extrabold ${pageInk}`}>
                        From East Blue Fundamentals to Full-Stack AI
                      </h3>
                      <p className={`gear-scalable-copy mt-2.5 text-sm leading-relaxed ${pageMuted}`}>
                        I&apos;m Reynard John Rabanal—a builder who loves turning
                        ambitious ideas into shipped software, whether it&apos;s
                        real-time computer vision, agentic web apps, or high-craft
                        UI.
                      </p>

                      {/* Grand Line Voyage Timeline with Location Pins */}
                      <ol
                        className={`mt-6 space-y-5 border-l-2 border-dashed pl-6 ${
                          armamentOn
                            ? "border-[#FBBF24]/55"
                            : isDark
                              ? "border-[#C89646]/50"
                              : "border-accent/45"
                        }`}
                      >
                        {BOUNTY_ERAS.map((era) => (
                          <li key={era.id} className="relative">
                            <span
                              aria-hidden="true"
                              className={`absolute -left-[35px] top-0.5 grid h-5 w-5 place-items-center rounded-full border-2 shadow-sm ${
                                armamentOn
                                  ? "border-[#FBBF24] bg-black text-[#FDE047]"
                                  : isDark
                                    ? "border-[#C89646] bg-[#1E1711] text-[#F5B942]"
                                    : "border-border-ink bg-surface text-accent"
                              }`}
                            >
                              <MapPin className="h-3 w-3" />
                            </span>
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className={`font-mono text-xs font-extrabold ${pageAccent}`}>
                                {era.year}
                              </span>
                              <span className={`font-display text-sm font-extrabold ${pageInk}`}>
                                {era.role}
                              </span>
                            </div>
                            <p className={`mt-1 text-xs leading-relaxed ${pageMuted}`}>
                              {era.milestone}
                            </p>
                          </li>
                        ))}
                      </ol>

                      {observationOn && !armamentOn && (
                        <div className="mt-4 rounded-lg border border-dashed border-[#D91B7A] bg-[#D91B7A]/10 px-3 py-2 font-mono text-[11px] font-extrabold text-[#F472B6]">
                          X-RAY · 1.18 GWA · 15 Shipped Builds · PUP Sta. Mesa
                        </div>
                      )}
                    </div>

                    <div
                      className={`flex flex-wrap items-center gap-3 border-t-2 border-dashed pt-4 ${
                        armamentOn
                          ? "border-white/20"
                          : isDark
                            ? "border-[#9C7B53]/35"
                            : "border-border-subtle"
                      }`}
                    >
                      <a
                        href="#gl-contact"
                        onClick={(e) => {
                          e.preventDefault();
                          scrollToSection("gl-contact", gearMode);
                        }}
                        className={`rubber-pill inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2 font-mono text-xs font-extrabold ${
                          isDark && !armamentOn
                            ? "border-[#1E1007] bg-[#F59E0B] text-[#1A0E06] shadow-[3px_3px_0_rgba(0,0,0,0.6)]"
                            : "border-border-ink bg-accent text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
                        }`}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Request Résumé / Hire
                      </a>
                      <span className={`inline-flex items-center gap-1.5 font-mono text-xs font-bold ${pageMuted}`}>
                        <MapPin className={`h-3.5 w-3.5 ${pageAccent}`} />
                        {PORTFOLIO_NOW_STATUS.availability}
                      </span>
                    </div>
                  </div>
                ),
                rightPage: (
                  <div className="flex h-full flex-col justify-between gap-6">
                    <div>
                      <div
                        className={`flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider ${pageAccent}`}
                      >
                        <Layers className="h-4 w-4" />
                        Ship&apos;s Inventory · Tech Stack
                      </div>
                      <h3 className={`mt-2 font-display text-2xl font-extrabold ${pageInk}`}>
                        Core Tools &amp; Production Stack
                      </h3>
                      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {SKILL_GROUPS.map((group) => (
                          <div key={group.area} className={`${pageCardClass} p-4`}>
                            <div
                              className={`font-mono text-xs font-extrabold uppercase ${
                                armamentOn
                                  ? "text-[#FDE047]"
                                  : isDark
                                    ? "text-[#EBD5B0]"
                                    : "text-ink"
                              }`}
                            >
                              {group.area}
                            </div>
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {group.items.map((item) => (
                                <span key={item} className={chipClass}>
                                  {item}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                id: "crew-vitals",
                tabLabel: "03–04 · Crew & Vitals",
                leftPage: (
                  <div className="flex h-full flex-col gap-4">
                    <div
                      className={`flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider ${pageAccent}`}
                    >
                      <Users className="h-4 w-4" />
                      Crew Roles &amp; Engineering Focus
                    </div>
                    <h3 className={`font-display text-2xl font-extrabold ${pageInk}`}>
                      How I Contribute on Any Crew
                    </h3>
                    <div className="grid grid-cols-1 gap-3">
                      {CREW_MATCHER_ROLES.map((role) => {
                        const badgeColor =
                          isDark || armamentOn
                            ? (CREW_DARK_ROLE_COLORS[role.id] ?? "#F59E0B")
                            : role.color;
                        return (
                          <div key={role.id} className={`${pageCardClass} p-3.5`}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className={`font-display text-sm font-extrabold ${pageInk}`}>
                                {role.title}
                              </span>
                              <span
                                style={{
                                  borderColor: badgeColor,
                                  color: badgeColor,
                                }}
                                className="rounded-md border px-2 py-0.5 font-mono text-[11px] font-extrabold"
                              >
                                {role.character}
                              </span>
                            </div>
                            <p className={`mt-1.5 text-xs leading-relaxed ${pageMuted}`}>
                              {role.focus}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ),
                rightPage: (
                  <div className="flex h-full flex-col justify-between gap-6">
                    <div>
                      <div
                        className={`flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider ${pageAccent}`}
                      >
                        <Radio className="h-4 w-4" />
                        Live Ship Vitals
                      </div>
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className={`${pageCardClass} p-3`}>
                          <div className={`font-mono text-[11px] font-bold uppercase ${pageMuted}`}>
                            Currently Building
                          </div>
                          <div className={`mt-1 font-display text-sm font-extrabold ${pageInk}`}>
                            {PORTFOLIO_NOW_STATUS.building}
                          </div>
                        </div>
                        <div className={`${pageCardClass} p-3`}>
                          <div className={`font-mono text-[11px] font-bold uppercase ${pageMuted}`}>
                            Home Port
                          </div>
                          <div className={`mt-1 font-display text-sm font-extrabold ${pageInk}`}>
                            {PORTFOLIO_NOW_STATUS.location}
                          </div>
                        </div>
                        <div className={`${pageCardClass} p-3`}>
                          <div className={`font-mono text-[11px] font-bold uppercase ${pageMuted}`}>
                            Availability
                          </div>
                          <div className={`mt-1 font-display text-sm font-extrabold ${pageAccent}`}>
                            {PORTFOLIO_NOW_STATUS.availability}
                          </div>
                        </div>
                        <div className={`${pageCardClass} p-3`}>
                          <div className={`font-mono text-[11px] font-bold uppercase ${pageMuted}`}>
                            On Repeat
                          </div>
                          <div className={`mt-1 font-display text-sm font-extrabold ${pageInk}`}>
                            {PORTFOLIO_NOW_STATUS.listening}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Upcoming Roadmap Goals with Progress */}
                    <div
                      className={`rounded-xl border-2 border-dashed p-4 ${
                        armamentOn
                          ? "border-[#FBBF24]/40 bg-black/50"
                          : isDark
                            ? "border-[#8C6E4B]/45 bg-[#1B1510]/65"
                            : "border-border-subtle bg-surface/70"
                      }`}
                    >
                      <div
                        className={`flex items-center gap-2 font-mono text-xs font-extrabold uppercase ${pageAccent}`}
                      >
                        <Compass className="h-3.5 w-3.5" />
                        Next Up on Deck
                      </div>
                      <ul className="mt-3 space-y-3">
                        {PORTFOLIO_PLANNED_TODOS.slice(0, 4).map((todo) => (
                          <li key={todo.id} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className={`font-bold ${pageInk}`}>
                                {todo.title}
                              </span>
                              <span className={`shrink-0 font-mono text-[11px] font-bold ${pageMuted}`}>
                                {todo.progressPct}% · {todo.targetWindow}
                              </span>
                            </div>
                            <div
                              className={`h-1.5 w-full overflow-hidden rounded-full ${
                                armamentOn
                                  ? "bg-[#2A1B47]"
                                  : isDark
                                    ? "bg-[#3A2E22]"
                                    : "bg-surface-alt"
                              }`}
                            >
                              <div
                                style={{ width: `${todo.progressPct}%` }}
                                className={`h-full rounded-full ${
                                  isDark || armamentOn
                                    ? "bg-[#F59E0B]"
                                    : "bg-accent"
                                }`}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ),
              },
            ]}
          />
        </RubberScrollReveal>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   3. CARVED ROAD PONEGLYPH EVENTS SECTION
   Upgrades Hackathon & Community cards into chiseled stone monoliths.
   ============================================================================ */
export function PoneglyphEventsSection({
  sectionId,
  isDark,
  gearMode,
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
  onSelectEvent,
  onHoverReadout,
  onActionBurst,
}: {
  sectionId: string;
  isDark: boolean;
  gearMode: GearLevel;
  armamentOn?: boolean;
  observationOn?: boolean;
  obsBurstKey?: number;
  onSelectEvent: (ev: PortfolioEvent) => void;
  onHoverReadout?: (text: string) => void;
  onActionBurst?: (
    el: Element | null,
    variant?: "armament" | "dawn" | "eclipse" | "observation"
  ) => void;
}) {
  return (
    <section
      id={sectionId}
      className="relative isolate py-14 pb-36 sm:py-20 sm:pb-44"
    >
      <JungleGlade />
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="left">
          <div className="op-desk-note mb-10 flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-7">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:shrink-0 lg:text-4xl">
              Road Poneglyphs &amp; Events
            </h2>
            <p className="gear-scalable-copy max-w-xl text-sm text-muted sm:text-base">
              Carved milestones from hackathons, GDG on Campus PUP leadership, and
              live build sprints.
            </p>
          </div>
        </RubberScrollReveal>

        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 md:gap-x-8 md:gap-y-12">
          {PORTFOLIO_EVENTS.map((ev, idx) => (
            <RubberScrollReveal
              key={ev.id}
              delayMs={idx * 70}
              direction={idx % 2 === 0 ? "left" : "right"}
              className="h-full"
            >
              <PoneglyphSlab
                isDark={isDark}
                decipherDelayMs={1100 + idx * 220}
                glyphSeed={idx + 1}
                sideFace={idx % 2 === 0 ? "right" : "left"}
                armamentOn={armamentOn}
                observationOn={observationOn}
                obsBurstKey={obsBurstKey}
              >
                {/* Title First with Luminous Carved Gold Highlight Bar */}
                <div className="border-l-[4px] border-[#F59E0B] pl-3.5">
                  {armamentOn && (
                    <span className="mb-1.5 inline-flex items-center gap-1 rounded border border-[#FBBF24]/60 bg-black/65 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#FDE047]">
                      <Shield className="h-3 w-3" />
                      KOKA · VERIFIED RECORD
                    </span>
                  )}
                  <h3 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-white drop-shadow-[0_2px_10px_rgba(245,158,11,0.28)]">
                    {ev.title}
                  </h3>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5 text-[#FDE047]">
                      <Trophy className="h-3.5 w-3.5 shrink-0" />
                      {ev.placement}
                    </span>
                    <span className="text-white/35">·</span>
                    <span className="inline-flex items-center gap-1.5 text-[#C4B5FD]">
                      <Calendar className="h-3.5 w-3.5 shrink-0" />
                      {ev.date}
                    </span>
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#DDD6FE]/85">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C084FC]" />
                    {ev.location}
                  </div>
                </div>

                <p className="gear-scalable-copy mt-4 flex-1 text-sm leading-relaxed text-[#E9E2F8]">
                  {ev.summary}
                </p>

                {observationOn && !armamentOn && (
                  <div className="mt-3.5 rounded-lg border border-dashed border-[#D91B7A] bg-black/45 px-3 py-2 font-mono text-[11px] leading-snug text-[#FBCFE8]">
                    <strong className="text-[#F472B6]">X-RAY TAKEAWAY: </strong>
                    {ev.takeaway}
                  </div>
                )}

                {/* Event Tech Stack */}
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {ev.stack.slice(0, 4).map((tech) => (
                    <span
                      key={tech}
                      className={`rounded border px-2 py-0.5 font-mono text-xs font-bold ${
                        armamentOn
                          ? "border-white/25 bg-black/55 text-white"
                          : "border-white/15 bg-white/8 text-[#E9DFFC]"
                      }`}
                    >
                      {tech}
                    </span>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-3.5">
                  <button
                    type="button"
                    onMouseEnter={() =>
                      onHoverReadout?.(`${ev.title} · ${ev.placement}`)
                    }
                    onMouseLeave={() => onHoverReadout?.("OBSERVATION · X-RAY INVERT")}
                    onClick={(e) => {
                      const cardEl =
                        e.currentTarget.closest("[data-dominion]") ?? e.currentTarget;
                      if (armamentOn) {
                        fireArmamentClang(cardEl, "BUSOSHOKU KOKA!");
                      }
                      onActionBurst?.(
                        cardEl,
                        armamentOn
                          ? "armament"
                          : observationOn
                            ? "observation"
                            : isDark
                              ? "eclipse"
                              : "dawn"
                      );
                      onSelectEvent(ev);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs font-extrabold text-[#F59E0B] hover:underline"
                  >
                    View Details <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToSection("gl-projects", gearMode)}
                    className="inline-flex cursor-pointer items-center gap-1 font-mono text-xs font-bold text-[#C4B5FD] hover:text-white"
                  >
                    <Terminal className="h-3.5 w-3.5" /> See Build on Board
                  </button>
                </div>
              </PoneglyphSlab>
            </RubberScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   4. MARINE HQ WAX-SEALED WARRANTS (CERTIFICATES)
   Replaces the 4-control carousel with a compact, scannable 3x3 grid.
   ============================================================================ */
export function MarineWarrantsCertsSection({
  sectionId,
  isDark,
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
  onSelectCert,
  onHoverReadout,
  onActionBurst,
}: {
  sectionId: string;
  isDark: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  obsBurstKey?: number;
  onSelectCert: (c: PortfolioCertificate) => void;
  onHoverReadout?: (text: string) => void;
  onActionBurst?: (
    el: Element | null,
    variant?: "armament" | "dawn" | "eclipse" | "observation"
  ) => void;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (e: React.MouseEvent, cert: PortfolioCertificate) => {
    e.stopPropagation();
    try {
      navigator.clipboard?.writeText(cert.credentialId);
    } catch {
      // ignore clipboard errors
    }
    setCopiedId(cert.id);
    fireArmamentClang(e.currentTarget, "ID COPIED!");
    window.setTimeout(
      () => setCopiedId((cur) => (cur === cert.id ? null : cur)),
      1500
    );
  };

  return (
    <section id={sectionId} className="op-scene-section relative isolate">
      <ShipDeck />
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div className="op-desk-note mb-10 flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-7">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:shrink-0 lg:text-4xl">
              Marine HQ Warrants &amp; Certs
            </h2>
            <p className="gear-scalable-copy max-w-xl text-sm text-muted sm:text-base">
              All {PORTFOLIO_CERTIFICATES.length} verified credentials in one view,
              led by accredited cybersecurity certification (ISC2 CC).
            </p>
          </div>
        </RubberScrollReveal>

        <TreasureChestContainer
          isDark={isDark}
          chestLabel={`TREASURE VAULT · ${PORTFOLIO_CERTIFICATES.length} VERIFIED CREDENTIALS`}
          chestSublabel="ISC2 CC Accredited & Verified Certificates"
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-x-4">
            {PORTFOLIO_CERTIFICATES.map((cert, idx) => {
              const isAccredited = cert.id === "cert-isc2-cc";
              const isCopied = copiedId === cert.id;
              return (
                <RubberScrollReveal
                  key={cert.id}
                  delayMs={(idx % 3) * 50}
                  direction="up"
                  className="h-full"
                >
                  <MarineWarrantCard
                    isAccredited={isAccredited}
                    isDark={isDark}
                    armamentOn={armamentOn}
                    observationOn={observationOn}
                    obsBurstKey={obsBurstKey}
                  >
                    <div className="flex flex-1 flex-col">
                      <div
                        className={`flex items-center justify-between gap-2 border-b-2 border-dashed pb-2.5 pr-6 ${
                          armamentOn
                            ? "border-white/25"
                            : isDark
                              ? "border-[#8C6B46]/35"
                              : "border-border-subtle"
                        }`}
                      >
                        <span
                          className={`inline-flex items-center gap-1.5 font-mono text-xs font-extrabold uppercase ${
                            armamentOn
                              ? "text-[#FDE047]"
                              : isDark
                                ? isAccredited
                                  ? "text-[#F5B942]"
                                  : "text-[#E5C185]"
                                : "text-accent"
                          }`}
                        >
                          {isAccredited ? (
                            <Shield className="h-3.5 w-3.5" />
                          ) : (
                            <Award className="h-3.5 w-3.5" />
                          )}
                          {armamentOn
                            ? "KOKA · VERIFIED"
                            : isAccredited
                              ? "Accredited Cert"
                              : cert.certType}
                        </span>
                        <span
                          className={`font-mono text-xs font-bold ${
                            armamentOn
                              ? "text-[#C4B5FD]"
                              : isDark
                                ? "text-[#C7B69B]"
                                : "text-muted"
                          }`}
                        >
                          {cert.year}
                        </span>
                      </div>

                      <h3
                        className={`mt-3 font-display text-lg font-extrabold leading-snug ${
                          armamentOn
                            ? "text-white"
                            : isDark
                              ? "text-[#FAF2E1]"
                              : "text-ink"
                        }`}
                      >
                        {cert.title}
                      </h3>
                      <p
                        className={`mt-1 font-mono text-xs font-bold ${
                          armamentOn
                            ? "text-[#FDE047]"
                            : isDark
                              ? "text-[#E8B85B]"
                              : "text-accent"
                        }`}
                      >
                        {cert.issuer}
                      </p>

                      {/* Immediately Visible Credential ID Row (Recessed Dark Parchment Well!) */}
                      <div
                        className={`mt-3 flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 ${
                          armamentOn
                            ? "border-[#FBBF24]/45 bg-black/65"
                            : isDark
                              ? "border-[#6E5338]/70 bg-[#140F0B]"
                              : "border-border-subtle bg-surface-alt/90"
                        }`}
                      >
                        <div className="min-w-0 font-mono text-xs">
                          <span
                            className={`font-extrabold ${
                              armamentOn
                                ? "text-[#C4B5FD]"
                                : isDark
                                  ? "text-[#B8A58A]"
                                  : "text-muted"
                            }`}
                          >
                            ID:{" "}
                          </span>
                          <span
                            title={cert.credentialId}
                            className={`block truncate font-bold ${
                              armamentOn
                                ? "text-white"
                                : isDark
                                  ? "text-[#FAF2E1]"
                                  : "text-ink"
                            }`}
                          >
                            {cert.credentialId}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleCopy(e, cert)}
                          aria-label={`Copy credential ID ${cert.credentialId}`}
                          className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border px-2 py-1 font-mono text-[11px] font-extrabold transition-colors ${
                            armamentOn
                              ? "border-[#FBBF24]/60 bg-[#F59E0B]/15 text-[#FDE047] hover:bg-[#F59E0B]/30"
                              : isDark
                                ? "border-[#8C673E] bg-[#281F17] text-[#FAF2E1] hover:border-[#F59E0B] hover:text-[#F5B942]"
                                : "border-border-subtle bg-surface text-ink hover:border-accent hover:text-accent"
                          }`}
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-500" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Copy
                            </>
                          )}
                        </button>
                      </div>

                      <p
                        className={`gear-scalable-copy mt-2.5 text-xs leading-relaxed ${
                          armamentOn
                            ? "text-white/80"
                            : isDark
                              ? "text-[#D0C1A8]"
                              : "text-muted"
                        }`}
                      >
                        {cert.note}
                      </p>

                      {observationOn && !armamentOn && (
                        <div
                          className={`mt-2.5 rounded-lg border border-dashed border-[#D91B7A] px-2.5 py-1.5 font-mono text-[10.5px] font-extrabold text-[#F472B6] ${
                            isDark ? "bg-[#150E0B]/95" : "bg-white/90"
                          }`}
                        >
                          X-RAY · {cert.rank} · {cert.bounty}
                        </div>
                      )}

                      {/* Verified Skills */}
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {cert.verifiedSkills.map((skill) => (
                          <span
                            key={skill}
                            className={`rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${
                              armamentOn
                                ? "border-white/25 bg-black/55 text-white"
                                : isDark
                                  ? "border-[#664D34] bg-[#32271D] text-[#F5EBD6]"
                                  : "border-border-subtle bg-surface-alt text-ink"
                            }`}
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div
                      className={`mt-4 flex items-center justify-end border-t pt-3 ${
                        armamentOn
                          ? "border-white/20"
                          : isDark
                            ? "border-[#8C6B46]/30"
                            : "border-border-subtle"
                      }`}
                    >
                      <button
                        type="button"
                        onMouseEnter={() =>
                          onHoverReadout?.(`${cert.title} · ${cert.issuer}`)
                        }
                        onMouseLeave={() =>
                          onHoverReadout?.("OBSERVATION · X-RAY INVERT")
                        }
                        onClick={(e) => {
                          const cardEl =
                            e.currentTarget.closest("[data-dominion]") ??
                            e.currentTarget;
                          if (armamentOn) {
                            fireArmamentClang(cardEl, "VERIFIED · KOKA!");
                          }
                          onActionBurst?.(
                            cardEl,
                            armamentOn
                              ? "armament"
                              : observationOn
                                ? "observation"
                                : isDark
                                  ? "eclipse"
                                  : "dawn"
                          );
                          onSelectCert(cert);
                        }}
                        className={`inline-flex cursor-pointer items-center gap-1 font-mono text-xs font-extrabold hover:underline ${
                          armamentOn
                            ? "text-[#FDE047]"
                            : isDark
                              ? "text-[#F5B942]"
                              : "text-accent"
                        }`}
                      >
                        <BadgeCheck className="h-3.5 w-3.5" />
                        Verify Credential <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </MarineWarrantCard>
                </RubberScrollReveal>
              );
            })}
          </div>
        </TreasureChestContainer>
      </div>
    </section>
  );
}

/* ============================================================================
   5. DEN DEN MUSHI DISPATCH DESK (CONTACT)
   Full-width, high-conversion contact console with plain accessible labels.
   ============================================================================ */
export function DispatchDeskContactSection({
  sectionId,
  isDark,
  drumsOn,
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
  onImpact,
}: {
  sectionId: string;
  isDark: boolean;
  drumsOn: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  obsBurstKey?: number;
  onImpact?: (el: Element | null, label: string) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [snailRinging, setSnailRinging] = useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSent(true);
    setSnailRinging(true);
    onImpact?.(e.currentTarget, "MESSAGE DISPATCHED!");
    window.setTimeout(() => setSnailRinging(false), 1800);
  };

  const handleCopyEmail = (e: React.MouseEvent<HTMLButtonElement>) => {
    try {
      navigator.clipboard?.writeText(PORTFOLIO_NOW_STATUS.email);
    } catch {
      // ignore clipboard errors
    }
    setCopiedEmail(true);
    fireGear5Pop(e.currentTarget, { sfxText: "COUP DE BURST!", withDonut: true });
    window.setTimeout(() => setCopiedEmail(false), 1600);
  };

  const inputClass = armamentOn
    ? "w-full rounded-xl border-[2.5px] border-[#FBBF24]/55 bg-black/65 px-3.5 py-2.5 text-sm font-medium text-white placeholder:text-white/55 focus:border-[#FDE047] focus:outline-none"
    : isDark
      ? "w-full rounded-xl border-[2.5px] border-[#6D46B8] bg-[#0D0819] px-3.5 py-2.5 text-sm font-medium text-[#F5F2FF] placeholder:text-[#9D8EC7] focus:border-[#F59E0B] focus:outline-none"
      : "w-full rounded-xl border-[2.5px] border-border-ink bg-surface px-3.5 py-2.5 text-sm font-medium text-ink placeholder:text-muted/75 focus:border-accent focus:outline-none";

  return (
    <section id={sectionId} className="py-14 sm:py-20">
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Den Den Mushi Dispatch Desk
            </h2>
            <p className="gear-scalable-copy max-w-xl text-sm text-muted sm:text-base">
              Hiring for full-stack or frontend roles, or want to collaborate?
              Send a direct signal below.
            </p>
          </div>
        </RubberScrollReveal>

        <RubberScrollReveal direction="up" delayMs={60}>
          <DispatchDeskContainer
            isDark={isDark}
            armamentOn={armamentOn}
            observationOn={observationOn}
            obsBurstKey={obsBurstKey}
            consoleHeader={
              <>
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)]"
                  />
                  <span
                    className={`font-mono text-xs font-extrabold uppercase tracking-wider ${
                      armamentOn ? "text-[#FDE047]" : "text-ink"
                    }`}
                  >
                    {snailRinging
                      ? "PURU PURU PURU... GACHA! · RINGING"
                      : "SIGNAL ACTIVE · MANILA (UTC+8)"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className={`rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-2 px-3 py-1.5 font-mono text-xs font-extrabold transition-colors ${
                      armamentOn
                        ? "border-[#FBBF24] bg-black/70 text-[#FDE047] hover:bg-[#F59E0B] hover:text-black"
                        : isDark
                          ? "border-[#8B5CF6] bg-[#120B21] text-[#F5F2FF] hover:border-[#F59E0B] hover:text-[#F59E0B]"
                          : "border-border-ink bg-surface text-ink hover:border-accent"
                    }`}
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" /> Email
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />{" "}
                        {PORTFOLIO_NOW_STATUS.email}
                      </>
                    )}
                  </button>
                </div>
              </>
            }
          >
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              {/* Left: Interactive Den Den Mushi Transponder Unit */}
              <div className="flex flex-col items-center text-center lg:col-span-4">
                <button
                  type="button"
                  onClick={(e) => {
                    setSnailRinging(true);
                    fireGear5Pop(e.currentTarget, {
                      sfxText: "PURU PURU PURU!",
                      withDonut: true,
                    });
                    window.setTimeout(() => setSnailRinging(false), 1400);
                  }}
                  aria-label="Ring the Straw Hat Den Den Mushi"
                  className={`rubber-card relative grid h-44 w-44 cursor-pointer place-items-center rounded-2xl border-[3px] p-4 ${
                    armamentOn
                      ? "border-[#FBBF24] bg-black/65 shadow-[5px_5px_0_#A855F7]"
                      : isDark
                        ? "border-[#8B5CF6] bg-[#100920] shadow-[5px_5px_0_#4C1D95]"
                        : "border-border-ink bg-surface-alt shadow-[5px_5px_0_var(--color-shadow-cel)]"
                  }`}
                >
                  <StrawHatDenDenMushi
                    className="h-32 w-32"
                    isDark={isDark || armamentOn}
                    ringing={snailRinging || drumsOn}
                  />
                </button>
                <p
                  className={`mt-4 font-display text-lg font-extrabold ${
                    armamentOn ? "text-white" : "text-ink"
                  }`}
                >
                  Reynard John B. Rabanal
                </p>
                <p
                  className={`mt-1 font-mono text-xs font-bold ${
                    armamentOn ? "text-[#C4B5FD]" : "text-muted"
                  }`}
                >
                  {PORTFOLIO_NOW_STATUS.availability}
                </p>
                {observationOn && !armamentOn && (
                  <div className="mt-3 rounded-lg border border-dashed border-[#D91B7A] bg-[#D91B7A]/10 px-2.5 py-1 font-mono text-[10px] font-extrabold text-[#D91B7A]">
                    X-RAY · FREQ 1044.5 MHz · TAP SNAIL TO RING
                  </div>
                )}
              </div>

              {/* Right: Clean, Accessible Contact Form */}
              <div className="lg:col-span-8">
                {sent ? (
                  <div
                    className={`rounded-xl border-[3px] border-emerald-500 p-6 text-center ${
                      armamentOn
                        ? "bg-black/65"
                        : isDark
                          ? "bg-[#0F091D]"
                          : "bg-surface"
                    }`}
                  >
                    <Sparkles className="mx-auto h-8 w-8 text-emerald-500" />
                    <h3
                      className={`mt-3 font-display text-2xl font-extrabold ${
                        armamentOn ? "text-white" : "text-ink"
                      }`}
                    >
                      Signal Received!
                    </h3>
                    <p
                      className={`mt-2 text-sm ${
                        armamentOn ? "text-white/80" : "text-muted"
                      }`}
                    >
                      Thanks, {name}. You can also email{" "}
                      <a
                        href={`mailto:${PORTFOLIO_NOW_STATUS.email}`}
                        className="font-bold text-accent underline"
                      >
                        {PORTFOLIO_NOW_STATUS.email}
                      </a>{" "}
                      directly.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSent(false);
                        setMessage("");
                      }}
                      className="rubber-pill mt-4 cursor-pointer rounded-lg border-2 border-border-ink bg-surface-alt px-4 py-2 font-mono text-xs font-extrabold text-ink"
                    >
                      Send Another Message
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="contact-name"
                          className={`mb-1.5 block font-mono text-xs font-extrabold uppercase ${
                            armamentOn ? "text-[#FDE047]" : "text-ink"
                          }`}
                        >
                          Name
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          required
                          value={name}
                          onFocus={() => setSnailRinging(true)}
                          onBlur={() => setSnailRinging(false)}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Your name or company"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="contact-email"
                          className={`mb-1.5 block font-mono text-xs font-extrabold uppercase ${
                            armamentOn ? "text-[#FDE047]" : "text-ink"
                          }`}
                        >
                          Email
                        </label>
                        <input
                          id="contact-email"
                          type="email"
                          required
                          value={email}
                          onFocus={() => setSnailRinging(true)}
                          onBlur={() => setSnailRinging(false)}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@company.com"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="contact-message"
                        className={`mb-1.5 block font-mono text-xs font-extrabold uppercase ${
                          armamentOn ? "text-[#FDE047]" : "text-ink"
                        }`}
                      >
                        Message
                      </label>
                      <textarea
                        id="contact-message"
                        required
                        rows={4}
                        value={message}
                        onFocus={() => setSnailRinging(true)}
                        onBlur={() => setSnailRinging(false)}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Tell me about the role, project, or collaboration..."
                        className={inputClass}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <button
                        type="submit"
                        className="rubber-pill cursor-pointer rounded-xl border-[3px] border-border-ink bg-accent px-6 py-2.5 font-display text-sm font-extrabold uppercase tracking-wide text-on-accent shadow-[4px_4px_0_var(--color-shadow-cel)]"
                      >
                        Send Message
                      </button>

                      <a
                        href={`mailto:${PORTFOLIO_NOW_STATUS.email}?subject=Portfolio%20Inquiry`}
                        className={`font-mono text-xs font-bold hover:text-accent ${
                          armamentOn ? "text-[#C4B5FD]" : "text-muted"
                        }`}
                      >
                        Or open default mail client →
                      </a>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </DispatchDeskContainer>
        </RubberScrollReveal>
      </div>
    </section>
  );
}

