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
  Calendar,
  Check,
  ChevronsDown,
  Copy,
  ExternalLink,
  Github,
  MapPin,
  Maximize2,
  Sparkles,
  Terminal,
  Trophy,
} from "lucide-react";
import { saveData, whenIdle } from "@/lib/calm";
import { useContent } from "@/lib/content/ContentProvider";
import { bold, useWording } from "@/lib/content/wording";
import { logbookSpreads } from "./logbookPages";
import { ProjectMark } from "./ProjectMark";
import {
  ArmamentShineOverlay,
  ObservationFutureSightOverlay,
} from "./HakiEffects";
import {
  boardFilters,
  BountyBoardContainer,
  CaptainLogbookContainer,
  DispatchDeskContainer,
  PinnedPosterCard,
  PoneglyphSlab,
  SmallPoster,
  type BoardFilter,
} from "./OnePieceContainers";
import { NavigatorDesk } from "./NavigatorDesk";
import { RubberScrollReveal } from "./RubberScroll";
import { JungleGlade, ShipDeck } from "./SceneBackdrops";
import {
  type GearLevel,
  type PortfolioEvent,
  type PortfolioProject,
} from "./portfolioData";
import { fireArmamentClang, fireGear5Pop } from "./sakugaHelpers";

const BountyWall = dynamic(
  () => import("./BountyWall").then((m) => m.BountyWall),
  { ssr: false }
);

const loadHall = () => import("./PoneglyphHall");
const PoneglyphHall = dynamic(() => loadHall().then((m) => m.PoneglyphHall), { ssr: false });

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

  const { projects } = useContent();
  const words = useWording("projects");
  // Sort Flagships first so the top row always showcases the strongest work
  const allProjects = useMemo(
    () =>
      [...projects].sort(
        (a, b) => Number(b.isEmperorTier) - Number(a.isEmperorTier)
      ),
    [projects]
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
      <div aria-hidden="true" className="op-sticky-scene-wrap">
        <div className="op-sticky-scene op-projects-scene" />
      </div>
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div data-dominion="" className="op-desk-note rubber-card gear-reactive-frame power-frame mb-10 flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-7">
            <Title className="font-wanted text-2xl leading-tight font-extrabold tracking-[0.02em] text-ink sm:shrink-0 sm:text-3xl lg:text-[34px]">
              {words.heading}
            </Title>
            <p className="gear-scalable-copy max-w-xl text-sm text-muted sm:text-base">
              {bold(words.intro)}
            </p>
          </div>
        </RubberScrollReveal>


        <BountyBoardContainer
          isDark={isDark}
          boardRef={boardRef}
          plaqueTitle={`WANTED BUILDS · ${sortedProjects.length} PINNED`}
          plaqueSubtitle="Pick any poster for architecture & code"
          filterRail={boardFilters(allProjects).map((opt) => {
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

export const ProjectPosterItem = memo(function ProjectPosterItem({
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
        {project.ownership ? (
          <span
            className={`min-w-0 rounded-md border px-2.5 py-0.5 font-mono text-xs font-extrabold [overflow-wrap:anywhere] ${
              armamentOn
                ? "border-[#FBBF24]/60 bg-black/65 text-[#FDE047]"
                : "border-[#1B1136]/30 bg-[var(--poster-chip)] text-[#1B1136]"
            }`}
          >
            {project.ownership}
          </span>
        ) : null}
        {project.isEmperorTier ? (
          <span
            className={`ml-auto shrink-0 whitespace-nowrap font-mono text-xs font-extrabold uppercase ${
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
          <ProjectMark
            project={project}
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
          className={`font-wanted text-xl leading-snug font-extrabold tracking-[0.02em] ${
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

    const { logbook } = useContent();
    const words = useWording("logbook");
    const spreads = useMemo(
      () => logbookSpreads(logbook, !isDesktopLogbook, armamentOn),
      [logbook, isDesktopLogbook, armamentOn]
    );

    return (
      <section
        id={sectionId}
        data-theme-keep-together=""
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
                <h2 className="font-wanted text-lg leading-tight font-extrabold tracking-[0.02em] text-ink sm:text-2xl lg:shrink-0 lg:text-[34px]">
                  {words.heading}
                </h2>
                <p className="gear-scalable-copy hidden max-w-xl text-sm text-muted lg:block lg:text-base">
                  {bold(words.intro)}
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

interface InscriptionProps {
  ev: PortfolioEvent;
  /** The project that came out of it. */
  build?: PortfolioProject;
  isDark: boolean;
  armamentOn: boolean;
  observationOn: boolean;
  onSelectEvent: (ev: PortfolioEvent) => void;
  onSelectProject: (project: PortfolioProject) => void;
  onHoverReadout?: (text: string) => void;
  onActionBurst?: (
    el: Element | null,
    variant?: "armament" | "dawn" | "eclipse" | "observation"
  ) => void;
}

/** What a stone says about its event, on the page and in the hall below it. */
const EventInscription = memo(function EventInscription({
  ev,
  build,
  isDark,
  armamentOn,
  observationOn,
  onSelectEvent,
  onSelectProject,
  onHoverReadout,
  onActionBurst,
}: InscriptionProps) {
  return (
    <>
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

      <p data-part="summary" className="gear-scalable-copy mt-4 flex-1 text-sm leading-relaxed text-[#E9E2F8]">
        {ev.summary}
      </p>

      {/* Event Tech Stack */}
      <div data-part="stack" className="mt-4 flex flex-wrap gap-1.5">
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

      <div data-part="actions" className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-3.5">
        <button
          type="button"
          onMouseEnter={() =>
            onHoverReadout?.(`${ev.title} · ${ev.placement}`)
          }
          onMouseLeave={() => onHoverReadout?.("OBSERVATION · X-RAY INVERT")}
          onClick={(e) => {
            const cardEl =
              e.currentTarget.closest("[data-dominion], [data-plate]") ?? e.currentTarget;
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
    </>
  );
});

/** One hackathon or event, carved on its own stone. */
export const EventSlab = memo(function EventSlab({
  idx,
  obsBurstKey,
  ...words
}: InscriptionProps & { idx: number; obsBurstKey: number }) {
  return (
    <PoneglyphSlab
      isDark={words.isDark}
      decipherDelayMs={250 + (idx % 2) * 120}
      glyphSeed={idx + 1}
      sideFace={idx % 2 === 0 ? "right" : "left"}
      armamentOn={words.armamentOn}
      observationOn={words.observationOn}
      obsBurstKey={obsBurstKey}
    >
      <EventInscription {...words} />
    </PoneglyphSlab>
  );
});

/* ============================================================================
   3. CARVED ROAD PONEGLYPH EVENTS SECTION
   Upgrades Hackathon & Community cards into chiseled stone monoliths. The first
   few stand in the glade; all of them stand in the hall buried under it.
   ============================================================================ */
const IN_THE_GLADE = 4;

export const PoneglyphEventsSection = memo(
  function PoneglyphEventsSection({
    sectionId,
    isDark,
    armamentOn = false,
    observationOn = false,
    obsBurstKey = 0,
    soundOn = false,
    onSelectEvent,
    onSelectProject,
    onHoverReadout,
    onActionBurst,
    onAhead,
  }: {
    sectionId: string;
    isDark: boolean;
    gearMode: GearLevel;
    armamentOn?: boolean;
    observationOn?: boolean;
    obsBurstKey?: number;
    soundOn?: boolean;
    onSelectEvent: (ev: PortfolioEvent) => void;
    onSelectProject: (project: PortfolioProject) => void;
    onHoverReadout?: (text: string) => void;
    onActionBurst?: (
      el: Element | null,
      variant?: "armament" | "dawn" | "eclipse" | "observation"
    ) => void;
    /** Leaves for the events still to come. */
    onAhead?: () => void;
  }) {
  const { hackathons, projects } = useContent();
  const words = useWording("hackathons");
  const sectionRef = useRef<HTMLElement>(null);
  const [below, setBelow] = useState(false);
  const surface = useCallback(() => setBelow(false), []);
  const leave = useCallback(() => {
    setBelow(false);
    onAhead?.();
  }, [onAhead]);

  // The hall's code and pictures arrive while the stones are being read
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || saveData()) return;
    let cancel = () => {};
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        cancel = whenIdle(() => {
          void loadHall().catch(() => {});
          void import("./poneglyphHallScene").then((m) => m.loadHallArt()).catch(() => {});
        }, 400);
      },
      { rootMargin: "200px 0px" }
    );
    io.observe(section);
    return () => {
      io.disconnect();
      cancel();
    };
  }, []);

  const inscribe = (ev: PortfolioEvent) => (
    <EventInscription
      ev={ev}
      build={projects.find((p) => p.id === ev.projectId)}
      isDark={isDark}
      armamentOn={armamentOn}
      observationOn={observationOn}
      onSelectEvent={onSelectEvent}
      onSelectProject={onSelectProject}
      onHoverReadout={onHoverReadout}
    />
  );

  return (
    <section
      ref={sectionRef}
      id={sectionId}
      className="relative isolate py-14 pb-36 sm:py-20 sm:pb-44"
    >
      <JungleGlade />
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="left">
          <div data-dominion="" className="op-desk-note rubber-card gear-reactive-frame power-frame mb-10 flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-7">
            <h2 className="font-wanted text-2xl leading-tight font-extrabold tracking-[0.02em] text-ink sm:shrink-0 sm:text-3xl lg:text-[34px]">
              {words.heading}
            </h2>
            <p className="gear-scalable-copy max-w-xl text-sm text-muted sm:text-base">
              {bold(words.intro)}
            </p>
          </div>
        </RubberScrollReveal>

        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 md:gap-x-8 md:gap-y-12">
          {hackathons.slice(0, IN_THE_GLADE).map((ev, idx) => {
            const build = projects.find((p) => p.id === ev.projectId);
            return (
            <RubberScrollReveal
              key={ev.id}
              delayMs={idx * 70}
              direction={idx % 2 === 0 ? "left" : "right"}
              className="h-full"
            >
              <div data-stone={ev.id} className="h-full">
              <EventSlab
                ev={ev}
                build={build}
                idx={idx}
                isDark={isDark}
                armamentOn={armamentOn}
                observationOn={observationOn}
                obsBurstKey={obsBurstKey}
                onSelectEvent={onSelectEvent}
                onSelectProject={onSelectProject}
                onHoverReadout={onHoverReadout}
                onActionBurst={onActionBurst}
              />
              </div>
            </RubberScrollReveal>
            );
          })}
        </div>

        {hackathons.length > 0 && (
          <div className="relative z-10 mt-14 flex justify-center sm:mt-16">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setBelow(true)}
              className="op-hall-door rubber-pill"
            >
              {hackathons.length > IN_THE_GLADE ? `See all ${hackathons.length} events` : "Enter the buried hall"}
              <ChevronsDown aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>
      {below && (
        <PoneglyphHall
          sectionRef={sectionRef}
          events={hackathons}
          isDark={isDark}
          armamentOn={armamentOn}
          soundOn={soundOn}
          renderInscription={inscribe}
          onAhead={onAhead && leave}
          onClosed={surface}
        />
      )}
    </section>
  );
  },
  (prev, next) =>
    prev.sectionId === next.sectionId &&
    prev.isDark === next.isDark &&
    prev.armamentOn === next.armamentOn &&
    prev.observationOn === next.observationOn &&
    prev.obsBurstKey === next.obsBurstKey &&
    prev.soundOn === next.soundOn &&
    prev.onAhead === next.onAhead &&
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
  const { certificates } = useContent();
  const words = useWording("certificates");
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
            <h2 className="font-wanted text-2xl leading-tight font-extrabold tracking-[0.02em] text-ink sm:shrink-0 sm:text-3xl lg:text-[34px]">
              {words.heading}
            </h2>
            <p className="gear-scalable-copy max-w-xl text-sm text-muted sm:text-base">
              {bold(words.intro.replaceAll("{count}", String(certificates.length)))}
            </p>
          </div>
        </RubberScrollReveal>
      </div>
      <TreasureVault
        certs={certificates}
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
    const details = useWording("details");
    const words = useWording("contact");
    const [name, setName] = useState("");
    const [message, setMessage] = useState("");
    const [sent, setSent] = useState(false);
    const [copiedEmail, setCopiedEmail] = useState(false);
    const [copiedMessage, setCopiedMessage] = useState(false);
    const [inputFocused, setInputFocused] = useState(false);
    const [manualRinging, setManualRinging] = useState(false);
    const snailRinging = inputFocused || manualRinging;
    const eyesRef = useRef<HTMLSpanElement>(null);

    const triggerManualRing = (durationMs = 1600) => {
      setManualRinging(true);
      if (ringTimerRef.current) window.clearTimeout(ringTimerRef.current);
      ringTimerRef.current = window.setTimeout(() => setManualRinging(false), durationMs);
    };

    useEffect(() => {
      const eyes = eyesRef.current;
      if (!eyes) return;
      const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
      function lookAt(event: PointerEvent) {
        if (!eyes || !motion.matches || event.pointerType === "touch") return;
        const rect = eyes.getBoundingClientRect();
        if (!rect.width || rect.bottom < 0 || rect.top > window.innerHeight) return;
        const dx = event.clientX - rect.left - rect.width / 2;
        const dy = event.clientY - rect.top - rect.height / 2;
        const distance = Math.max(rect.width, Math.hypot(dx, dy));
        eyes.style.setProperty("--look-x", (dx / distance) * 48 + "%");
        eyes.style.setProperty("--look-y", (dy / distance) * 32 + "%");
      }
      window.addEventListener("pointermove", lookAt);
      return () => window.removeEventListener("pointermove", lookAt);
    }, []);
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
      window.location.href = `mailto:${details.email}?subject=${encodeURIComponent(
        `Portfolio message from ${name.trim()}`
      )}&body=${encodeURIComponent(`${message.trim()}\n\n${name.trim()}`)}`;
      setSent(true);
      triggerManualRing(1800);
      onImpact?.(e.currentTarget, "PURU PURU PURU!");
    };

    const handleCopyEmail = (e: React.MouseEvent<HTMLButtonElement>) => {
      try {
        navigator.clipboard?.writeText(details.email);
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
    : "w-full rounded-lg border-2 border-[#5a3e1e]/55 bg-[#fffdf6]/82 px-3.5 py-2.5 text-base font-medium text-[#1a1006] placeholder:text-[#6b5336]/75 focus:border-[#5b21b6] focus:bg-[#fffdf8] focus:outline-none";

  return (
    <section
      id={sectionId}
      className="op-signal-station relative isolate overflow-x-clip border-t-[3px] border-border-ink py-14 sm:py-20 lg:py-24"
    >
      {/* Full-bleed sunlit wooden ship deck backdrop (viewport-locked for any screen height) */}
      <div aria-hidden="true" className="op-sticky-scene-wrap">
        <div className="op-sticky-scene op-contact-scene" />
      </div>

      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div
            data-dominion=""
            className="op-desk-note rubber-card gear-reactive-frame power-frame mb-10 flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-7"
          >
            <h2 className="font-wanted text-2xl leading-tight font-extrabold tracking-[0.02em] text-ink sm:shrink-0 sm:text-3xl lg:text-[34px]">
              {words.heading}
            </h2>
            <p className="gear-scalable-copy max-w-xl text-[15px] text-muted sm:text-base">
              {words.note}
            </p>
          </div>
        </RubberScrollReveal>

        <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
          {/* Left: Full-Size Custom Stylized Den Den Mushi resting directly on the ship deck */}
          <RubberScrollReveal direction="left" delayMs={40} className="lg:col-span-6">
            <div className="relative mx-auto flex w-full max-w-[440px] flex-col items-center justify-end lg:max-w-none">
              {snailRinging && (
                <div
                  aria-live="polite"
                  className="animate-g5-boing op-sfx-stamp pointer-events-none absolute -top-10 -right-2 z-20 rounded-xl border-2 border-[#2a1a0a] bg-[#fff8e7] px-3 py-1 text-sm -rotate-3 shadow-[3px_4px_0_rgba(42,26,10,0.45)] sm:-top-9 sm:-right-4 sm:text-base"
                >
                  PURU PURU PURU!
                </div>
              )}

              <button
                type="button"
                onClick={(e) => {
                  triggerManualRing(1600);
                  fireGear5Pop(e.currentTarget, {
                    sfxText: "PURU PURU PURU!",
                    withDonut: true,
                  });
                }}
                aria-label="Ring Reynard's Den Den Mushi"
                className={`group relative w-full cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent ${
                  snailRinging || drumsOn ? "op-denden-ring" : ""
                }`}
              >
                {/* Grounded contact shadow on the wooden deck */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[8%] bottom-[2%] left-[6%] h-[12%] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(48,24,6,0.48)_0%,rgba(48,24,6,0.18)_55%,transparent_76%)] blur-[3px]"
                />
                <span
                  className={`relative z-10 mx-auto block w-full max-w-[540px] drop-shadow-[0_14px_22px_rgba(32,16,4,0.34)] transition-transform duration-300 ease-[var(--ease-out)] group-hover:-translate-y-1.5 group-hover:scale-[1.015] group-active:scale-[0.985] motion-reduce:transform-none ${
                    isDark && !armamentOn ? "brightness-[0.9] contrast-[1.04]" : ""
                  }`}
                >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/contact-den-den-mushi.webp?v=2"
                  alt="Reynard's Straw Hat Den Den Mushi"
                  width={960}
                  height={840}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="block h-auto w-full"
                />
                {/* Anime Den Den Mushi phone slot, receiver handset, coiled teal cord & ring arcs */}
                <DenDenPhoneOverlay ringing={snailRinging} />
                <span ref={eyesRef} aria-hidden="true" className="op-snail-eyes">
                  <span /><span />
                </span>
                </span>
              </button>
            </div>
          </RubberScrollReveal>

          {/* Right: Viewer Contact Form inside the Rolled Parchment Scroll */}
          <RubberScrollReveal direction="right" delayMs={80} className="lg:col-span-6">
            <DispatchDeskContainer
              isDark={isDark}
              armamentOn={armamentOn}
              observationOn={observationOn}
              obsBurstKey={obsBurstKey}
            >
              <div>
                {sent ? (
                  <div
                    className={`rounded-xl border-2 border-emerald-700/60 p-6 text-center ${
                      armamentOn ? "bg-black/65" : "bg-[#fffdf6]/80"
                    }`}
                  >
                    <Sparkles className="mx-auto h-8 w-8 text-emerald-700" />
                    <h3
                      className={`mt-3 font-wanted text-2xl font-normal tracking-[0.02em] ${
                        armamentOn ? "text-white" : "text-[#1a1006]"
                      }`}
                    >
                      Your email is ready to send
                    </h3>
                    <p
                      className={`mt-2 text-sm ${
                        armamentOn ? "text-white/80" : "text-[#463119]"
                      }`}
                    >
                      Press send in your email app and it reaches me directly. If
                      nothing opened, copy your message and email{" "}
                      <a
                        href={`mailto:${details.email}`}
                        className="font-bold text-[#5b21b6] underline"
                      >
                        {details.email}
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
                        className="rubber-pill min-h-11 cursor-pointer rounded-lg border-2 border-[#2a1a0a] bg-[#5b21b6] px-4 font-display text-sm font-extrabold text-white"
                      >
                        {copiedMessage ? "Message copied" : "Copy message"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSent(false)}
                        className="rubber-pill min-h-11 cursor-pointer rounded-lg border-2 border-[#3d2b15] bg-[#fff8e7] px-4 font-display text-sm font-extrabold text-[#1a1006]"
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
                        className={`mb-1.5 block font-mono text-xs font-extrabold uppercase tracking-wider ${
                          armamentOn ? "text-[#FDE047]" : "text-[#2a1a0a]"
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
                        onFocus={() => setInputFocused(true)}
                        onClick={() => {
                          setInputFocused(true);
                          triggerManualRing(1200);
                        }}
                        onBlur={() => setInputFocused(false)}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name or company"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="contact-message"
                        className={`mb-1.5 block font-mono text-xs font-extrabold uppercase tracking-wider ${
                          armamentOn ? "text-[#FDE047]" : "text-[#2a1a0a]"
                        }`}
                      >
                        Message
                      </label>
                      <textarea
                        id="contact-message"
                        required
                        rows={4}
                        value={message}
                        onFocus={() => setInputFocused(true)}
                        onClick={() => {
                          setInputFocused(true);
                          triggerManualRing(1200);
                        }}
                        onBlur={() => setInputFocused(false)}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Tell me about the role, project, or collaboration..."
                        className={inputClass}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <button
                        type="submit"
                        className="rubber-pill cursor-pointer rounded-xl border-[2.5px] border-[#2a1a0a] bg-[#5b21b6] px-6 py-2.5 font-display text-base font-extrabold text-white shadow-[3px_4px_0_rgba(42,26,10,0.45)] hover:bg-[#4c1d95]"
                      >
                        Write the email
                      </button>

                      <p className={`text-sm ${armamentOn ? "text-white/80" : "text-[#463119]"}`}>
                        Opens in your email app, ready to send.
                      </p>
                    </div>

                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 border-t border-dashed pt-3 font-mono text-xs font-bold ${
                        armamentOn
                          ? "border-[#FBBF24]/35 text-[#C4B5FD]"
                          : "border-[#5a3e1e]/35 text-[#463119]"
                      }`}
                    >
                      <span className={armamentOn ? "text-white" : "text-[#1a1006]"}>
                        {details.fullName}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyEmail}
                        className={`inline-flex cursor-pointer items-center gap-1.5 underline-offset-4 hover:underline ${
                          armamentOn ? "text-[#FDE047]" : "text-[#5b21b6]"
                        }`}
                      >
                        {copiedEmail ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-700" /> Email copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> {details.email}
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </DispatchDeskContainer>
          </RubberScrollReveal>
        </div>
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

/**
 * Hand-inked Den Den Mushi phone cradle slot, olive-sage handset, and coiled teal cord
 * mounted on the upper back of the Straw Hat Den Den Mushi (960x840 coordinate space).
 * Lifts and rattles with radiating comic sound arcs whenever the visitor clicks or enters
 * a contact input field.
 */
function DenDenPhoneOverlay({ ringing }: { ringing: boolean }) {
  // Overlapping coil loop centers tracing the right contour from handset cheek down to shell socket
  const coils: Array<[number, number, number]> = [
    [820, 152, -16],
    [838, 178, -12],
    [854, 206, -8],
    [870, 236, -6],
    [886, 266, -4],
    [900, 298, -2],
    [912, 330, 0],
    [918, 362, 3],
    [920, 394, 5],
    [918, 426, 7],
    [914, 458, 9],
    [908, 490, 11],
    [900, 520, 13],
    [888, 548, 16],
  ];

  return (
    <svg
      viewBox="0 0 960 840"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible select-none"
    >
      <defs>
        <linearGradient id="ddm-handset-body" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a7ad80" />
          <stop offset="48%" stopColor="#868b60" />
          <stop offset="100%" stopColor="#5c613f" />
        </linearGradient>
        <linearGradient id="ddm-handset-cap" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#b5bb8f" />
          <stop offset="100%" stopColor="#777c54" />
        </linearGradient>
        <linearGradient id="ddm-slot-cradle" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#4f5437" />
          <stop offset="50%" stopColor="#2f2617" />
          <stop offset="100%" stopColor="#4f5437" />
        </linearGradient>
        <linearGradient id="ddm-cord-teal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3b90a0" />
          <stop offset="52%" stopColor="#216573" />
          <stop offset="100%" stopColor="#123c46" />
        </linearGradient>
      </defs>

      {/* 1. Stationary cord plug jack mounted on the lower-right back of the red shell */}
      <g>
        <ellipse
          cx="868"
          cy="568"
          rx="26"
          ry="18"
          transform="rotate(24 868 568)"
          fill="#174a55"
          stroke="#2b190d"
          strokeWidth="6"
        />
        <ellipse
          cx="862"
          cy="565"
          rx="12"
          ry="8"
          transform="rotate(24 862 565)"
          fill="#2e7f8e"
          stroke="#2b190d"
          strokeWidth="3.5"
        />
      </g>

      {/* 2. Coiled teal-blue telephone cord descending along the back edge of the shell */}
      <g className={`op-denden-cord ${ringing ? "op-denden-cord-ring" : ""}`}>
        {/* Subtle drop shadow behind coils */}
        <path
          d="M 812 140 C 862 200, 926 300, 922 410 C 918 485, 898 538, 874 564"
          stroke="rgba(32, 16, 6, 0.28)"
          strokeWidth="38"
          strokeLinecap="round"
        />
        {coils.map(([cx, cy, rot], idx) => (
          <g key={idx} transform={`translate(${cx} ${cy}) rotate(${rot})`}>
            {/* Back coil return */}
            <ellipse
              cx="-4"
              cy="7"
              rx="28"
              ry="13"
              fill="#123b45"
              stroke="#24150b"
              strokeWidth="5.5"
            />
            {/* Front sunlit coil crest */}
            <ellipse
              cx="2"
              cy="0"
              rx="29"
              ry="12.5"
              fill="url(#ddm-cord-teal)"
              stroke="#24150b"
              strokeWidth="5.5"
            />
            {/* Specular cel highlight on upper-left of each loop */}
            <path
              d="M -16 -3 C -7 -8, 7 -8, 15 -4"
              stroke="#6cc3d2"
              strokeWidth="3.2"
              strokeLinecap="round"
              opacity="0.72"
            />
          </g>
        ))}
      </g>

      {/* 3. Stationary Phone Slot / Cradle mounted along the upper back of the Den Den Mushi */}
      <g transform="translate(684 74) rotate(18)">
        {/* Recessed dark phone slot saddle hugging the top-back curve */}
        <path
          d="M -128 36 C -90 12, 90 12, 128 36 C 136 42, 130 58, 114 62 C 62 46, -62 46, -114 62 C -130 58, -136 42, -128 36 Z"
          fill="url(#ddm-slot-cradle)"
          stroke="#2b190d"
          strokeWidth="6.5"
          strokeLinejoin="round"
        />
        {/* Inner slot hook prongs revealed as the handset lifts and rattles */}
        <rect
          x="-52"
          y="10"
          width="18"
          height="24"
          rx="6"
          fill="#6e734c"
          stroke="#2b190d"
          strokeWidth="5"
        />
        <rect
          x="34"
          y="10"
          width="18"
          height="24"
          rx="6"
          fill="#6e734c"
          stroke="#2b190d"
          strokeWidth="5"
        />
        {/* Slot groove line */}
        <path
          d="M -96 42 C -46 28, 46 28, 96 42"
          stroke="#19100a"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </g>

      {/* 4. Olive-sage Telephone Handset (lifts & rattles off the slot while ringing) */}
      <g className={`op-denden-handset ${ringing ? "op-denden-handset-ring" : ""}`}>
        <g transform="translate(684 62) rotate(18)">
          {/* Soft cast shadow onto the cradle slot */}
          <ellipse cx="0" cy="40" rx="116" ry="18" fill="rgba(34, 18, 6, 0.28)" />

          {/* Main flared olive-sage saddle handset body (matching Image 2 silhouette) */}
          <path
            d="M -126 30
               C -128 10, -104 4, -92 -12
               C -80 -34, -78 -62, -62 -76
               C -36 -94, 36 -94, 62 -76
               C 78 -62, 80 -34, 92 -12
               C 104 4, 128 10, 126 30
               C 122 46, 98 48, 72 38
               C 32 22, -32 22, -72 38
               C -98 48, -122 46, -126 30 Z"
            fill="url(#ddm-handset-body)"
            stroke="#2b190d"
            strokeWidth="7"
            strokeLinejoin="round"
          />

          {/* Lower contoured lip seam */}
          <path
            d="M -112 24 C -94 34, -76 26, -54 17 C -22 4, 22 4, 54 17 C 76 26, 94 34, 112 24"
            stroke="#3a2a18"
            strokeWidth="4.5"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Sunlit highlight along left shoulder */}
          <path
            d="M -78 -18 C -72 -44, -64 -62, -46 -72"
            stroke="#c5cb9e"
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.6"
          />

          {/* Anime cel-shading hatch lines on right shoulder (just like Image 2) */}
          <g stroke="#2b190d" strokeWidth="3.5" strokeLinecap="round" opacity="0.65">
            <path d="M 52 -42 C 60 -40, 68 -36, 73 -31" />
            <path d="M 56 -30 C 64 -28, 72 -24, 78 -19" />
            <path d="M 62 -18 C 70 -16, 77 -12, 83 -8" />
            <path d="M 66 -6 C 74 -4, 81 -1, 87 3" />
          </g>

          {/* Top circular speaker dome & rim */}
          <ellipse
            cx="0"
            cy="-72"
            rx="62"
            ry="23"
            fill="url(#ddm-handset-cap)"
            stroke="#2b190d"
            strokeWidth="6"
          />
          <ellipse
            cx="0"
            cy="-73"
            rx="44"
            ry="15"
            fill="#6c714a"
            stroke="#2b190d"
            strokeWidth="4.2"
          />

          {/* Perforated acoustic speaker holes (6 ring + center) */}
          <g fill="#1d130b">
            <ellipse cx="0" cy="-73" rx="6" ry="3.2" />
            <ellipse cx="-26" cy="-73" rx="5.5" ry="3" />
            <ellipse cx="26" cy="-73" rx="5.5" ry="3" />
            <ellipse cx="-14" cy="-81" rx="5" ry="2.7" />
            <ellipse cx="14" cy="-81" rx="5" ry="2.7" />
            <ellipse cx="-14" cy="-65" rx="5" ry="2.7" />
            <ellipse cx="14" cy="-65" rx="5" ry="2.7" />
          </g>

          {/* Teal rubber cord strain-relief boot on the right cheek of the handset */}
          <path
            d="M 76 -4 C 94 -10, 114 -4, 120 12 C 122 20, 112 28, 102 24 C 92 20, 82 14, 72 10 Z"
            fill="url(#ddm-cord-teal)"
            stroke="#2b190d"
            strokeWidth="5.5"
            strokeLinejoin="round"
          />
        </g>
      </g>

      {/* 5. Animated comic ringing sound-wave arcs (visible when ringing) */}
      {ringing && (
        <g transform="translate(684 42) rotate(18)">
          {/* Left ringing arcs */}
          <g className="op-denden-wave-1">
            <path
              d="M -112 -52 C -126 -72, -124 -96, -104 -112"
              stroke="#2b190d"
              strokeWidth="11"
              strokeLinecap="round"
            />
            <path
              d="M -112 -52 C -126 -72, -124 -96, -104 -112"
              stroke="#fde047"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <path
              d="M 112 -52 C 126 -72, 124 -96, 104 -112"
              stroke="#2b190d"
              strokeWidth="11"
              strokeLinecap="round"
            />
            <path
              d="M 112 -52 C 126 -72, 124 -96, 104 -112"
              stroke="#fde047"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
          </g>
          {/* Outer wider ringing arcs */}
          <g className="op-denden-wave-2">
            <path
              d="M -142 -42 C -162 -72, -158 -108, -128 -134"
              stroke="#2b190d"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <path
              d="M -142 -42 C -162 -72, -158 -108, -128 -134"
              stroke="#fff7d6"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M 142 -42 C 162 -72, 158 -108, 128 -134"
              stroke="#2b190d"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <path
              d="M 142 -42 C 162 -72, 158 -108, 128 -134"
              stroke="#fff7d6"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </g>
        </g>
      )}
    </svg>
  );
}

