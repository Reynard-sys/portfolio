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
import { StrawHatDenDenMushi } from "./OnePieceArt";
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
import { JungleGlade, ShipDeck, TownSquare } from "./SceneBackdrops";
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
      <TownSquare />
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div data-dominion="" className="op-desk-note rubber-card gear-reactive-frame power-frame mb-10 flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-7">
            <Title className="font-display text-3xl font-extrabold tracking-tight text-ink sm:shrink-0 lg:text-4xl">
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
                <h2 className="font-display text-lg leading-tight font-extrabold tracking-tight text-ink sm:text-2xl lg:shrink-0 lg:text-4xl">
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
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:shrink-0 lg:text-4xl">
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
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:shrink-0 lg:text-4xl">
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
      window.location.href = `mailto:${details.email}?subject=${encodeURIComponent(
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
    : isDark
      ? "w-full rounded-xl border-[2.5px] border-[#6D46B8] bg-[#0D0819] px-3.5 py-2.5 text-base font-medium text-[#F5F2FF] placeholder:text-[#9D8EC7] focus:border-[#F59E0B] focus:outline-none"
      : "w-full rounded-xl border-[2.5px] border-border-ink bg-surface px-3.5 py-2.5 text-base font-medium text-ink placeholder:text-muted/75 focus:border-accent focus:outline-none";

  return (
    <section id={sectionId} className="py-14 sm:py-20">
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:shrink-0 sm:text-4xl">
              {words.heading}
            </h2>
            <p className="gear-scalable-copy max-w-xl text-[15px] text-muted sm:text-base">
              {words.note}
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
                        {details.email}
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
                  {details.fullName}
                </p>
                <p
                  className={`mt-1 font-mono text-xs font-bold ${
                    armamentOn ? "text-[#C4B5FD]" : "text-muted"
                  }`}
                >
                  {details.availability}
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
                        href={`mailto:${details.email}`}
                        className="font-bold text-accent underline"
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

