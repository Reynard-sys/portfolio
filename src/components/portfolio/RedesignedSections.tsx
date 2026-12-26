"use client";

import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import dynamic from "next/dynamic";
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  Compass,
  Copy,
  ExternalLink,
  FileText,
  Github,
  Layers,
  MapPin,
  Maximize2,
  Radio,
  Sparkles,
  Terminal,
  Trophy,
  Users,
} from "lucide-react";
import { ContactLink } from "@/components/site/ContactLink";
import { ProjectOnePieceIcon, StrawHatDenDenMushi } from "./OnePieceArt";
import {
  ArmamentShineOverlay,
  ObservationFutureSightOverlay,
} from "./HakiEffects";
import {
  BOARD_FILTERS,
  BountyBoardContainer,
  CaptainLogbookContainer,
  DispatchDeskContainer,
  PinnedPosterCard,
  PoneglyphSlab,
  SmallPoster,
  type BoardFilter,
  type LogbookSpread,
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
  type PortfolioEvent,
  type PortfolioProject,
} from "./portfolioData";
import { fireArmamentClang, fireGear5Pop } from "./sakugaHelpers";

const BountyWall = dynamic(
  () => import("./BountyWall").then((m) => m.BountyWall),
  { ssr: false }
);

const TreasureVault = dynamic(
  () => import("./TreasureVault").then((m) => m.TreasureVault),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="mx-auto my-8 h-[544px] max-w-[930px] sm:h-[620px] lg:h-[682px]"
      />
    ),
  }
);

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
export const BountyBoardProjectsSection = memo(function BountyBoardProjectsSection({
  sectionId,
  isDark,
  observationOn,
  armamentOn,
  obsBurstKey,
  onSelectProject,
  onHoverReadout,
  onActionBurst,
  titleAs: Title = "h2",
}: {
  sectionId: string;
  /** The heading level; it looks the same either way. */
  titleAs?: "h1" | "h2";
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
  const [filter, setFilter] = useState<BoardFilter>("All");
  const [wallOpen, setWallOpen] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const closeWall = useCallback(() => setWallOpen(false), []);

  const INITIAL_VISIBLE_COUNT = 6;
  const PHONE_VISIBLE_COUNT = 4;

  // Sort Flagships first so the top row always showcases the strongest work
  const allProjects = useMemo(
    () =>
      [...PORTFOLIO_PROJECTS].sort(
        (a, b) => Number(b.isEmperorTier) - Number(a.isEmperorTier)
      ),
    []
  );
  const sortedProjects = useMemo(
    () =>
      filter === "All"
        ? allProjects
        : allProjects.filter((p) => p.category === filter),
    [allProjects, filter]
  );

  const visibleList = sortedProjects.slice(0, INITIAL_VISIBLE_COUNT);
  const hiddenCount = sortedProjects.length - visibleList.length;

  const featuredProjects = filter === "All" ? visibleList.slice(0, 3) : [];
  const boardProjects =
    filter === "All" ? visibleList.slice(3) : visibleList;

  const renderPoster = useCallback(
    (project: PortfolioProject, index: number, featured: boolean) => (
      <ProjectPosterItem
        project={project}
        index={index}
        featured={featured}
        isDark={isDark}
        observationOn={observationOn}
        armamentOn={armamentOn}
        obsBurstKey={obsBurstKey}
        onSelectProject={onSelectProject}
        onHoverReadout={onHoverReadout}
        onActionBurst={onActionBurst}
      />
    ),
    [
      isDark,
      observationOn,
      armamentOn,
      obsBurstKey,
      onSelectProject,
      onHoverReadout,
      onActionBurst,
    ]
  );

  const renderWallPoster = useCallback(
    (project: PortfolioProject, index: number) =>
      renderPoster(project, index, index < 3),
    [renderPoster]
  );

  return (
    <section id={sectionId} className="op-scene-section relative isolate">
      <TownSquare />
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div data-dominion="" className="op-desk-note rubber-card gear-reactive-frame power-frame mb-10 flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-7">
            <Title className="font-display text-3xl font-extrabold tracking-tight text-ink sm:shrink-0 lg:text-4xl">
              Project Bounty Board
            </Title>
            <p className="gear-scalable-copy max-w-xl text-sm text-muted sm:text-base">
              Pinned builds from the Grand Line—flagships with architecture
              snapshots and real impact metrics first, followed by the full crew
              archive.
            </p>
          </div>
        </RubberScrollReveal>


        <BountyBoardContainer
          isDark={isDark}
          boardRef={boardRef}
          plaqueTitle={`WANTED BUILDS · ${sortedProjects.length} PINNED`}
          plaqueSubtitle="Pick any poster for architecture & code"
          filterRail={BOARD_FILTERS.map((opt) => {
            const active = filter === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={(e) => {
                  setFilter(opt);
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
          {/* Phones: a two-by-two of small posters; tapping one opens its case study */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 min-[560px]:grid-cols-4 md:hidden">
            {sortedProjects.slice(0, PHONE_VISIBLE_COUNT).map((project, idx) => (
              <div key={project.id} data-poster-slot={project.id} data-slot-face="wall">
                <SmallPoster
                  project={project}
                  index={idx}
                  isDark={isDark}
                  armamentOn={armamentOn}
                  observationOn={observationOn}
                  onPick={onSelectProject}
                />
              </div>
            ))}
          </div>

          {/* Top Row: 3 Featured Flagships with Visual Snapshot Header */}
          {featuredProjects.length > 0 ? (
            <div className="mb-8 hidden gap-6 md:grid lg:grid-cols-3">
              {featuredProjects.map((project, idx) => (
                <RubberScrollReveal
                  key={project.id}
                  delayMs={idx * 55}
                  direction={idx % 2 === 0 ? "left" : "right"}
                  className="h-full"
                >
                  <div data-poster-slot={project.id} className="h-full">
                    {renderPoster(project, idx, true)}
                  </div>
                </RubberScrollReveal>
              ))}
            </div>
          ) : null}

          {/* Even Grid for Remaining / Filtered Posters */}
          <div className="hidden gap-6 md:grid md:grid-cols-2 xl:grid-cols-3">
            {boardProjects.map((project, idx) => (
              <RubberScrollReveal
                key={project.id}
                delayMs={(idx % 3) * 55}
                direction={idx % 2 === 0 ? "up" : "pop"}
                className="h-full"
              >
                <div data-poster-slot={project.id} className="h-full">
                  {renderPoster(project, idx + featuredProjects.length, false)}
                </div>
              </RubberScrollReveal>
            ))}
          </div>

          {/* Steps up to the full-screen board, where every poster fits */}
          {sortedProjects.length > PHONE_VISIBLE_COUNT ? (
            <div
              className={`mt-7 flex justify-center md:mt-8 ${hiddenCount > 0 ? "" : "md:hidden"}`}
            >
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setWallOpen(true)}
                className={`rubber-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border-[3px] px-6 py-2.5 font-display text-sm font-extrabold uppercase tracking-wide shadow-[4px_4px_0_rgba(27,17,54,0.35)] transition ${
                  isDark
                    ? "border-[#D49B38] bg-[#221912] text-[#FAF2E1] shadow-[4px_4px_0_rgba(0,0,0,0.65)] hover:bg-[#F59E0B] hover:text-[#1A0E06]"
                    : "border-[#3B1F0E] bg-[#FFF8E7] text-[#1B1136] hover:bg-[#6D28D9] hover:text-white"
                }`}
              >
                <span className="md:hidden">See all {sortedProjects.length} posters</span>
                <span className="hidden md:inline">See More Posters ({hiddenCount} more)</span>
                <Maximize2 className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </BountyBoardContainer>
      </div>
      {wallOpen ? (
        <BountyWall
          boardRef={boardRef}
          projects={allProjects}
          startFilter={filter}
          isDark={isDark}
          armamentOn={armamentOn}
          renderPoster={renderWallPoster}
          onClosed={closeWall}
        />
      ) : null}
    </section>
  );
});

const ProjectPosterItem = memo(function ProjectPosterItem({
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
  const tilt = POSTER_TILTS[index % POSTER_TILTS.length];
  const pinStyle = featured ? "wax" : PIN_STYLES[index % PIN_STYLES.length];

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
              : "border-[#1B1136]/30 bg-[var(--poster-chip)] text-[#1B1136]"
          }`}
        >
          {project.ownership}
        </span>
        {project.isEmperorTier ? (
          <span
            className={`shrink-0 whitespace-nowrap font-mono text-xs font-extrabold uppercase ${
              armamentOn
                ? "text-[#FDE047]"
                : "text-[var(--poster-red)]"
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
            : "border-[#1B1136]/20 bg-[var(--poster-inset)]"
        }`}
      >
        <div
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-lg border-2 ${
            armamentOn
              ? "border-[#FBBF24]/65 bg-black/75"
              : "border-[#1B1136] bg-[var(--poster-chip)]"
          }`}
        >
          <ProjectOnePieceIcon
            kind={project.kind}
            className="h-8 w-8"
            isDark={armamentOn}
          />
        </div>
        <div className="min-w-0">
          <div
            className={`truncate font-mono text-xs font-bold ${
              armamentOn
                ? "text-[#C4B5FD]"
                : "text-muted"
            }`}
          >
            {project.epithet}
          </div>
          <div
            className={`truncate font-mono text-xs font-extrabold ${
              armamentOn
                ? "text-[#FDE047]"
                : "text-accent"
            }`}
          >
            {project.perfMetric}
          </div>
        </div>
      </div>

      {/* Title & Summary */}
      <div className="relative z-10 mt-3.5 flex-1">
        <h3
          className={`font-display text-xl font-extrabold leading-snug ${
            armamentOn
              ? "text-white"
              : "text-ink"
          }`}
        >
          {project.title}
        </h3>
        <p
          className={`gear-scalable-copy mt-2 line-clamp-3 text-sm leading-relaxed ${
            armamentOn ? "text-white/80" : "text-muted"
          }`}
        >
          {project.summary}
        </p>

      </div>

      {/* Stack Tags (12px minimum) */}
      <div className="relative z-10 mt-4 flex flex-wrap gap-1.5">
        {project.stack.slice(0, 4).map((tech) => (
          <span
            key={tech}
            className={`rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${
              armamentOn
                ? "border-white/25 bg-black/55 text-white"
                : "border-[#1B1136]/20 bg-[var(--poster-chip)] text-ink"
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
          className={`tap inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs font-extrabold hover:underline ${
            armamentOn
              ? "text-[#FDE047]"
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
              className={`tap inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-xs font-bold transition-colors ${
                armamentOn
                  ? "border-white/25 bg-black/60 text-white hover:border-[#FDE047] hover:text-[#FDE047]"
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
              className={`tap inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-xs font-bold transition-colors ${
                armamentOn
                  ? "border-[#FBBF24]/60 bg-[#F59E0B]/20 text-[#FDE047] hover:bg-[#F59E0B]/35"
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
});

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

const DESKTOP_LOGBOOK_QUERY = "(min-width: 1024px)";

function subscribeDesktopLogbook(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia(DESKTOP_LOGBOOK_QUERY);
  mql.addEventListener("change", onStoreChange);
  return () => mql.removeEventListener("change", onStoreChange);
}

function getDesktopLogbookSnapshot() {
  if (typeof window === "undefined") return true;
  return window.matchMedia(DESKTOP_LOGBOOK_QUERY).matches;
}

function getDesktopLogbookServerSnapshot() {
  return true;
}

export const LogbookExperienceSection = memo(
  function LogbookExperienceSection({
    sectionId,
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
    const isDesktopLogbook = useSyncExternalStore(
      subscribeDesktopLogbook,
      getDesktopLogbookSnapshot,
      getDesktopLogbookServerSnapshot
    );

    const spreads = useMemo<LogbookSpread[]>(() => {
      const pageCardClass = armamentOn
        ? "rounded-xl border-2 border-[#FBBF24]/35 bg-black/55"
        : "rounded-xl border-2 border-border-subtle bg-surface/85";

      const chipClass = armamentOn
        ? "rounded-md border border-white/20 bg-black/60 px-2.5 py-1 font-mono text-xs font-bold text-white"
        : "rounded-md border border-border-subtle bg-surface-alt px-2.5 py-1 font-mono text-xs font-bold text-ink";

      const pageAccent = armamentOn
        ? "text-[#FDE047]"
        : "text-accent";
      const pageInk = armamentOn
        ? "text-white"
        : "text-ink";
      const pageMuted = armamentOn
        ? "text-white/75"
        : "text-muted";

      if (!isDesktopLogbook) {
        const pocketCardClass = armamentOn
          ? "rounded-lg border border-[#FBBF24]/35 bg-black/55 sm:rounded-xl sm:border-2"
          : "rounded-lg border border-border-subtle bg-surface/85 sm:rounded-xl sm:border-2";

        const pocketChipClass = armamentOn
          ? "rounded-md border border-white/20 bg-black/60 px-2 py-0.5 font-mono text-xs font-bold text-white"
          : "rounded-md border border-border-subtle bg-surface-alt px-2 py-0.5 font-mono text-xs font-bold text-ink";

        const dividerBorder = armamentOn
          ? "border-white/20"
          : "border-border-subtle";

        return [
          {
            id: "bio",
            tabLabel: "Bio",
            leftPage: (
              <div className="flex h-full flex-col justify-between gap-4">
                <div>
                  <div
                    className={`flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider ${pageAccent}`}
                  >
                    <BookOpen className="h-4 w-4 shrink-0" />
                    Voyage Log · Manila, PH
                  </div>
                  <h3 className={`mt-1.5 font-display text-lg leading-snug font-extrabold sm:text-2xl ${pageInk}`}>
                    From East Blue Fundamentals to Full-Stack AI
                  </h3>
                  <p className={`gear-scalable-copy mt-2 text-sm leading-relaxed sm:text-base ${pageMuted}`}>
                    I&apos;m Reynard John Rabanal—a builder who loves turning
                    ambitious ideas into shipped software, whether it&apos;s
                    real-time computer vision, agentic web apps, or high-craft
                    UI.
                  </p>
                  <p className={`gear-scalable-copy mt-2 text-sm leading-relaxed sm:text-base ${pageMuted}`}>
                    BSIT student at PUP Sta. Mesa (1.18 GWA), GDG on Campus PUP
                    developer, and full-stack builder shipping fast, reliable
                    products.
                  </p>

                </div>

                <div
                  className={`flex flex-col items-start gap-2.5 border-t-2 border-dashed pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 ${dividerBorder}`}
                >
                  <ContactLink
                    className="rubber-pill inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-border-ink bg-accent px-4 py-2 font-mono text-xs font-extrabold text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Request my résumé
                  </ContactLink>
                  <span className={`inline-flex items-center gap-1.5 font-mono text-xs font-bold ${pageMuted}`}>
                    <MapPin className={`h-3.5 w-3.5 shrink-0 ${pageAccent}`} />
                    {PORTFOLIO_NOW_STATUS.availability}
                  </span>
                </div>
              </div>
            ),
          },
          {
            id: "journey",
            tabLabel: "Journey",
            leftPage: (
              <div className="flex h-full flex-col gap-2.5 sm:gap-3">
                <div
                  className={`flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider ${pageAccent}`}
                >
                  <MapPin className="h-4 w-4 shrink-0" />
                  Experience Timeline
                </div>
                <ol
                  className={`space-y-2 border-l-2 border-dashed pl-5 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0 sm:border-l-0 sm:pl-0 ${
                    armamentOn
                      ? "border-[#FBBF24]/55"
                      : "border-accent/45"
                  }`}
                >
                  {BOUNTY_ERAS.map((era) => (
                    <li
                      key={era.id}
                      className={`relative sm:rounded-xl sm:border-2 sm:p-3.5 ${
                        armamentOn
                          ? "sm:border-[#FBBF24]/35 sm:bg-black/55"
                          : "sm:border-border-subtle sm:bg-surface/85"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute -left-[29px] top-0.5 grid h-4 w-4 place-items-center rounded-full border-2 shadow-sm sm:hidden ${
                          armamentOn
                            ? "border-[#FBBF24] bg-black text-[#FDE047]"
                            : "border-border-ink bg-surface text-accent"
                        }`}
                      >
                        <MapPin className="h-2.5 w-2.5" />
                      </span>
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                        <span className={`font-mono text-xs font-extrabold ${pageAccent}`}>
                          {era.year}
                        </span>
                        <span className={`font-display text-sm leading-snug font-extrabold ${pageInk}`}>
                          {era.role}
                        </span>
                      </div>
                      <p className={`mt-0.5 text-sm leading-[1.3] ${pageMuted}`}>
                        {era.milestone}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            ),
          },
          {
            id: "stack",
            tabLabel: "Stack",
            leftPage: (
              <div className="flex h-full flex-col gap-2 sm:gap-3">
                <div
                  className={`flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider ${pageAccent}`}
                >
                  <Layers className="h-4 w-4 shrink-0" />
                  Core Tools &amp; Production Stack
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 sm:gap-3">
                  {SKILL_GROUPS.map((group) => (
                    <div key={group.area} className={`${pocketCardClass} px-2.5 py-1.5 sm:p-3.5`}>
                      <div
                        className={`font-mono text-xs font-extrabold uppercase ${
                          armamentOn ? "text-[#FDE047]" : "text-ink"
                        }`}
                      >
                        {group.area}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1 sm:mt-2 sm:gap-1.5">
                        {group.items.map((item) => (
                          <span key={item} className={pocketChipClass}>
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ),
          },
          {
            id: "crew",
            tabLabel: "Crew",
            leftPage: (
              <div className="flex h-full flex-col gap-2 sm:gap-3">
                <div
                  className={`flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider ${pageAccent}`}
                >
                  <Users className="h-4 w-4 shrink-0" />
                  How I Contribute on Any Crew
                </div>
                <div
                  className={`divide-y divide-dashed sm:grid sm:grid-cols-2 sm:gap-3 sm:divide-y-0 ${
                    armamentOn ? "divide-white/20" : "divide-border-subtle"
                  }`}
                >
                  {CREW_MATCHER_ROLES.map((role) => {
                    const badgeColor = armamentOn
                      ? (CREW_DARK_ROLE_COLORS[role.id] ?? "#F59E0B")
                      : role.color;
                    return (
                      <div
                        key={role.id}
                        className={`py-1.5 first:pt-0 last:pb-0 sm:rounded-xl sm:border-2 sm:p-3.5 sm:first:pt-3.5 sm:last:pb-3.5 ${
                          armamentOn
                            ? "sm:border-[#FBBF24]/35 sm:bg-black/55"
                            : "sm:border-border-subtle sm:bg-surface/85"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 sm:flex-wrap sm:gap-y-0.5">
                          <span className={`font-display text-sm leading-snug font-extrabold ${pageInk}`}>
                            {role.title}
                          </span>
                          <span
                            style={{
                              borderColor: badgeColor,
                              color: badgeColor,
                            }}
                            className="shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-xs leading-none font-extrabold"
                          >
                            {role.character.split(" · ")[0]}
                            <span className="max-sm:sr-only"> · {role.character.split(" · ")[1]}</span>
                          </span>
                        </div>
                        <p className={`mt-1 text-sm leading-[1.3] ${pageMuted}`}>
                          {role.focus}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ),
          },
          {
            id: "now",
            tabLabel: "Now",
            leftPage: (
              <div className="flex h-full flex-col justify-between gap-2.5 sm:gap-4">
                <div>
                  <div
                    className={`flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider ${pageAccent}`}
                  >
                    <Radio className="h-4 w-4 shrink-0" />
                    Live Ship Vitals
                  </div>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:mt-2.5 sm:gap-3">
                    <div className={`${pocketCardClass} px-2 py-1.5 sm:p-3`}>
                      <div className={`font-mono text-xs font-bold uppercase ${pageMuted}`}>
                        Currently Building
                      </div>
                      <div className={`mt-0.5 font-display text-sm leading-tight font-extrabold ${pageInk}`}>
                        {PORTFOLIO_NOW_STATUS.building}
                      </div>
                    </div>
                    <div className={`${pocketCardClass} px-2 py-1.5 sm:p-3`}>
                      <div className={`font-mono text-xs font-bold uppercase ${pageMuted}`}>
                        Home Port
                      </div>
                      <div className={`mt-0.5 font-display text-sm leading-tight font-extrabold ${pageInk}`}>
                        {PORTFOLIO_NOW_STATUS.location}
                      </div>
                    </div>
                    <div className={`${pocketCardClass} px-2 py-1.5 sm:p-3`}>
                      <div className={`font-mono text-xs font-bold uppercase ${pageMuted}`}>
                        Availability
                      </div>
                      <div className={`mt-0.5 font-display text-sm leading-tight font-extrabold ${pageAccent}`}>
                        {PORTFOLIO_NOW_STATUS.availability}
                      </div>
                    </div>
                    <div className={`${pocketCardClass} px-2 py-1.5 sm:p-3`}>
                      <div className={`font-mono text-xs font-bold uppercase ${pageMuted}`}>
                        On Repeat
                      </div>
                      <div className={`mt-0.5 font-display text-sm leading-tight font-extrabold ${pageInk}`}>
                        {PORTFOLIO_NOW_STATUS.listening}
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  className={`border-t-2 border-dashed pt-2.5 sm:rounded-xl sm:border-2 sm:p-3.5 ${
                    armamentOn
                      ? "border-[#FBBF24]/40 sm:bg-black/50"
                      : "border-border-subtle sm:bg-surface/70"
                  }`}
                >
                  <div
                    className={`flex items-center gap-2 font-mono text-xs font-extrabold uppercase ${pageAccent}`}
                  >
                    <Compass className="h-3.5 w-3.5 shrink-0" />
                    Next Up on Deck
                  </div>
                  <ul className="mt-1.5 space-y-1.5 sm:mt-2.5 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0">
                    {PORTFOLIO_PLANNED_TODOS.slice(0, 4).map((todo) => (
                      <li key={todo.id} className="space-y-0.5">
                        <div className={`text-sm leading-snug font-bold ${pageInk}`}>
                          {todo.title}
                        </div>
                        <div className="flex items-center gap-2">
                          <div
                            className={`h-1.5 flex-1 overflow-hidden rounded-full ${
                              armamentOn ? "bg-[#2A1B47]" : "bg-surface-alt"
                            }`}
                          >
                            <div
                              style={{ width: `${todo.progressPct}%` }}
                              className={`h-full rounded-full ${
                                armamentOn ? "bg-[#F59E0B]" : "bg-accent"
                              }`}
                            />
                          </div>
                          <span className={`shrink-0 font-mono text-xs font-bold ${pageMuted}`}>
                            {todo.progressPct}% · {todo.targetWindow}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ),
          },
        ];
      }

      return [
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
                  Voyage Log · Manila, PH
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

              </div>

              <div
                className={`flex flex-wrap items-center gap-3 border-t-2 border-dashed pt-4 ${
                  armamentOn
                    ? "border-white/20"
                    : "border-border-subtle"
                }`}
              >
                <ContactLink
                  className={`rubber-pill inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2 font-mono text-xs font-extrabold ${
                    "border-border-ink bg-accent text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Request my résumé
                </ContactLink>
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
                    armamentOn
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
                            : "bg-surface-alt"
                        }`}
                      >
                        <div
                          style={{ width: `${todo.progressPct}%` }}
                          className={`h-full rounded-full ${
                            armamentOn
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
      ];
    }, [isDesktopLogbook, armamentOn, observationOn]);

    return (
      <section
        id={sectionId}
        className="relative isolate flex flex-col py-1.5 max-sm:min-h-[calc(100svh-75px-var(--tabbar))] sm:py-4 lg:block lg:min-h-0 lg:py-20 lg:pb-52"
      >
        <NavigatorDesk />
        <div className="voyage-content mx-auto flex w-full max-w-[1360px] flex-1 flex-col px-2.5 sm:px-6 lg:block lg:px-8">
          <div className="mx-auto flex w-full max-w-[1080px] flex-1 flex-col lg:block">
            <RubberScrollReveal direction="up">
              <div
                data-dominion=""
                className="op-desk-note rubber-card gear-reactive-frame power-frame mb-1.5 flex flex-col gap-3 px-3 py-1 max-sm:[@media(max-height:719px)]:sr-only sm:mb-3 sm:px-5 sm:py-2.5 lg:mb-10 lg:flex-row lg:items-end lg:justify-between lg:gap-8 lg:px-7 lg:py-5"
              >
                <h2 className="font-display text-lg leading-tight font-extrabold tracking-tight text-ink sm:text-2xl lg:shrink-0 lg:text-4xl">
                  About, Experience &amp; Stack
                </h2>
                <p className="gear-scalable-copy hidden max-w-xl text-sm text-muted lg:block lg:text-base">
                  BSIT student at PUP Sta. Mesa (1.18 GWA), GDG on Campus PUP
                  developer, and full-stack builder shipping fast, reliable products.
                </p>
              </div>
            </RubberScrollReveal>

            <RubberScrollReveal
              direction="up"
              delayMs={60}
              className="flex flex-1 flex-col [&>div]:flex [&>div]:flex-1 [&>div]:flex-col lg:block lg:[&>div]:block"
            >
              <CaptainLogbookContainer
                soundOn={soundOn}
                armamentOn={armamentOn}
                observationOn={observationOn}
                obsBurstKey={obsBurstKey}
                spreads={spreads}
              />
            </RubberScrollReveal>
          </div>
        </div>
      </section>
    );
  },
  (prev, next) =>
    prev.sectionId === next.sectionId &&
    prev.isDark === next.isDark &&
    prev.soundOn === next.soundOn &&
    prev.armamentOn === next.armamentOn &&
    prev.observationOn === next.observationOn &&
    prev.obsBurstKey === next.obsBurstKey
);

/* ============================================================================
   3. CARVED ROAD PONEGLYPH EVENTS SECTION
   Upgrades Hackathon & Community cards into chiseled stone monoliths.
   ============================================================================ */
export const PoneglyphEventsSection = memo(
  function PoneglyphEventsSection({
    sectionId,
    isDark,
    armamentOn = false,
    observationOn = false,
    obsBurstKey = 0,
    onSelectEvent,
    onSelectProject,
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
    onSelectProject: (project: PortfolioProject) => void;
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
          <div data-dominion="" className="op-desk-note rubber-card gear-reactive-frame power-frame mb-10 flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-7">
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
          {PORTFOLIO_EVENTS.map((ev, idx) => {
            const build = PORTFOLIO_PROJECTS.find((p) => p.id === ev.projectId);
            return (
            <RubberScrollReveal
              key={ev.id}
              delayMs={idx * 70}
              direction={idx % 2 === 0 ? "left" : "right"}
              className="h-full"
            >
              <PoneglyphSlab
                isDark={isDark}
                decipherDelayMs={250 + (idx % 2) * 120}
                glyphSeed={idx + 1}
                sideFace={idx % 2 === 0 ? "right" : "left"}
                armamentOn={armamentOn}
                observationOn={observationOn}
                obsBurstKey={obsBurstKey}
              >
                {/* Title First with Luminous Carved Gold Highlight Bar */}
                <div className="border-l-[4px] border-[#F59E0B] pl-3.5">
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
                    className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-mono text-[13px] font-extrabold text-[#F59E0B] hover:underline"
                  >
                    View Details <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>

                  {build && (
                    <button
                      type="button"
                      onClick={() => onSelectProject(build)}
                      className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-mono text-xs font-bold text-[#C4B5FD] hover:text-white"
                    >
                      <Terminal className="h-3.5 w-3.5" /> See {build.title}
                    </button>
                  )}
                </div>
              </PoneglyphSlab>
            </RubberScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
  },
  (prev, next) =>
    prev.sectionId === next.sectionId &&
    prev.isDark === next.isDark &&
    prev.armamentOn === next.armamentOn &&
    prev.observationOn === next.observationOn &&
    prev.obsBurstKey === next.obsBurstKey &&
    prev.onSelectEvent === next.onSelectEvent &&
    prev.onSelectProject === next.onSelectProject &&
    prev.onHoverReadout === next.onHoverReadout &&
    prev.onActionBurst === next.onActionBurst
);

/* ============================================================================
   4. MARINE HQ WARRANTS (CERTIFICATES)
   A 3D treasure chest: four warrants inside the lid, all of them full screen,
   or shut to put everything away.
   ============================================================================ */
export const MarineWarrantsCertsSection = memo(function MarineWarrantsCertsSection({
  sectionId,
  isDark,
  armamentOn = false,
  observationOn = false,
  onHoverReadout,
  onActionBurst,
}: {
  sectionId: string;
  isDark: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  onHoverReadout?: (text: string) => void;
  onActionBurst?: (
    el: Element | null,
    variant?: "armament" | "dawn" | "eclipse" | "observation"
  ) => void;
}) {
  const handlePicked = useCallback(
    (el: HTMLElement) => {
      const sheet = el.querySelector("[data-dominion]") ?? el;
      if (armamentOn) fireArmamentClang(sheet, "VERIFIED · KOKA!");
      onActionBurst?.(
        sheet,
        armamentOn ? "armament" : observationOn ? "observation" : isDark ? "eclipse" : "dawn"
      );
    },
    [armamentOn, observationOn, isDark, onActionBurst]
  );

  return (
    <section id={sectionId} className="op-scene-section op-vault-section relative isolate">
      <ShipDeck />
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div data-dominion="" className="op-desk-note rubber-card gear-reactive-frame power-frame flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-7">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:shrink-0 lg:text-4xl">
              Marine HQ Warrants &amp; Certs
            </h2>
            <p className="gear-scalable-copy max-w-xl text-sm text-muted sm:text-base">
              {PORTFOLIO_CERTIFICATES.length} credentials in one chest, led by the
              accredited ISC2 Certified in Cybersecurity. Pick one to read it.
            </p>
          </div>
        </RubberScrollReveal>
      </div>
      <TreasureVault
        certs={PORTFOLIO_CERTIFICATES}
        isDark={isDark}
        armamentOn={armamentOn}
        observationOn={observationOn}
        onHoverReadout={onHoverReadout}
        onPicked={handlePicked}
      />
    </section>
  );
});

/* ============================================================================
   5. DEN DEN MUSHI DISPATCH DESK (CONTACT)
   Full-width, high-conversion contact console with plain accessible labels.
   ============================================================================ */
export const DispatchDeskContactSection = memo(
  function DispatchDeskContactSection({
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
    const [message, setMessage] = useState("");
    const [sent, setSent] = useState(false);
    const [copiedEmail, setCopiedEmail] = useState(false);
    const [copiedMessage, setCopiedMessage] = useState(false);
    const [snailRinging, setSnailRinging] = useState(false);
    const ringTimerRef = useRef<number>(0);
    const copyTimerRef = useRef<number>(0);

    useEffect(() => {
      return () => {
        if (ringTimerRef.current) window.clearTimeout(ringTimerRef.current);
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      };
    }, []);

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!name.trim() || !message.trim()) return;
      // There is no mail server behind this site, so the visitor's own email app sends it
      window.location.href = `mailto:${PORTFOLIO_NOW_STATUS.email}?subject=${encodeURIComponent(
        `Portfolio message from ${name.trim()}`
      )}&body=${encodeURIComponent(`${message.trim()}\n\n${name.trim()}`)}`;
      setSent(true);
      setSnailRinging(true);
      onImpact?.(e.currentTarget, "PURU PURU PURU!");
      if (ringTimerRef.current) window.clearTimeout(ringTimerRef.current);
      ringTimerRef.current = window.setTimeout(() => setSnailRinging(false), 1800);
    };

    const handleCopyEmail = (e: React.MouseEvent<HTMLButtonElement>) => {
      try {
        navigator.clipboard?.writeText(PORTFOLIO_NOW_STATUS.email);
      } catch {
        // ignore clipboard errors
      }
      setCopiedEmail(true);
      fireGear5Pop(e.currentTarget, { sfxText: "COUP DE BURST!", withDonut: true });
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedEmail(false), 1600);
    };

  const inputClass = armamentOn
    ? "w-full rounded-xl border-[2.5px] border-[#FBBF24]/55 bg-black/65 px-3.5 py-2.5 text-base font-medium text-white placeholder:text-white/55 focus:border-[#FDE047] focus:outline-none"
    : isDark
      ? "w-full rounded-xl border-[2.5px] border-[#6D46B8] bg-[#0D0819] px-3.5 py-2.5 text-base font-medium text-[#F5F2FF] placeholder:text-[#9D8EC7] focus:border-[#F59E0B] focus:outline-none"
      : "w-full rounded-xl border-[2.5px] border-border-ink bg-surface px-3.5 py-2.5 text-base font-medium text-ink placeholder:text-muted/75 focus:border-accent focus:outline-none";

  return (
    <section id={sectionId} className="py-14 sm:py-20">
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:shrink-0 sm:text-4xl">
              Call the Den Den Mushi
            </h2>
            <p className="gear-scalable-copy max-w-xl text-[15px] text-muted sm:text-base">
              Hiring for a full-stack or frontend role, or want to build
              something together? Write to me.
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
            <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
              {/* Left: Interactive Den Den Mushi Transponder Unit */}
              <div className="flex items-center gap-4 text-left lg:col-span-4 lg:flex-col lg:gap-0 lg:text-center">
                <button
                  type="button"
                  onClick={(e) => {
                    setSnailRinging(true);
                    fireGear5Pop(e.currentTarget, {
                      sfxText: "PURU PURU PURU!",
                      withDonut: true,
                    });
                    if (ringTimerRef.current) window.clearTimeout(ringTimerRef.current);
                    ringTimerRef.current = window.setTimeout(() => setSnailRinging(false), 1400);
                  }}
                  aria-label="Ring the Straw Hat Den Den Mushi"
                  className={`rubber-card relative grid size-24 shrink-0 cursor-pointer place-items-center rounded-2xl border-[3px] p-2 lg:size-44 lg:p-4 ${
                    armamentOn
                      ? "border-[#FBBF24] bg-black/65 shadow-[5px_5px_0_#A855F7]"
                      : isDark
                        ? "border-[#8B5CF6] bg-[#100920] shadow-[5px_5px_0_var(--color-shadow-cel)]"
                        : "border-border-ink bg-surface-alt shadow-[5px_5px_0_var(--color-shadow-cel)]"
                  }`}
                >
                  <StrawHatDenDenMushi
                    className="size-18 lg:size-32"
                    isDark={isDark || armamentOn}
                    ringing={snailRinging || drumsOn}
                  />
                </button>
                <div>
                <p
                  className={`font-display lg:mt-4 text-lg font-extrabold ${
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
                </div>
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
                      Your email is ready to send
                    </h3>
                    <p
                      className={`mt-2 text-sm ${
                        armamentOn ? "text-white/80" : "text-muted"
                      }`}
                    >
                      Press send in your email app and it reaches me directly. If
                      nothing opened, copy your message and email{" "}
                      <a
                        href={`mailto:${PORTFOLIO_NOW_STATUS.email}`}
                        className="font-bold text-accent underline"
                      >
                        {PORTFOLIO_NOW_STATUS.email}
                      </a>
                      .
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-3">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(message);
                            setCopiedMessage(true);
                            window.setTimeout(() => setCopiedMessage(false), 1600);
                          } catch {
                            setSent(false); // Back to the form, where the text can be selected
                          }
                        }}
                        className="rubber-pill min-h-11 cursor-pointer rounded-lg border-2 border-border-ink bg-accent px-4 font-display text-sm font-extrabold text-on-accent"
                      >
                        {copiedMessage ? "Message copied" : "Copy message"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSent(false)}
                        className="rubber-pill min-h-11 cursor-pointer rounded-lg border-2 border-border-ink bg-surface-alt px-4 font-display text-sm font-extrabold text-ink"
                      >
                        Edit message
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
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
                          autoComplete="name"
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
                        className="rubber-pill cursor-pointer rounded-xl border-[3px] border-border-ink bg-accent px-6 py-2.5 font-display text-base font-extrabold text-on-accent shadow-[4px_4px_0_var(--color-shadow-cel)]"
                      >
                        Write the email
                      </button>

                      <p className={`text-sm ${armamentOn ? "text-white/80" : "text-muted"}`}>
                        Opens in your email app, ready to send.
                      </p>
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
  },
  (prev, next) =>
    prev.sectionId === next.sectionId &&
    prev.isDark === next.isDark &&
    prev.drumsOn === next.drumsOn &&
    prev.armamentOn === next.armamentOn &&
    prev.observationOn === next.observationOn &&
    prev.obsBurstKey === next.obsBurstKey
);

