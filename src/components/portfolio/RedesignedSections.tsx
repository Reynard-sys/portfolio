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
  ConquerorLightningOverlay,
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
import {
  BOUNTY_ERAS,
  CREW_MATCHER_ROLES,
  MOCKUP_CERTIFICATES,
  MOCKUP_EVENTS,
  MOCKUP_NOW_STATUS,
  MOCKUP_PLANNED_TODOS,
  MOCKUP_PROJECTS,
  type GearLevel,
  type MockupCertificate,
  type MockupEvent,
  type MockupProject,
  type ProjectCategory,
} from "./portfolioData";
import { fireArmamentClang, scrollToSection } from "./sakugaHelpers";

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
  conquerorOn,
  conqBurstKey,
  obsBurstKey,
  onSelectProject,
  onHoverReadout,
  onActionBurst,
}: {
  sectionId: string;
  isDark: boolean;
  observationOn: boolean;
  armamentOn: boolean;
  conquerorOn: boolean;
  conqBurstKey: number;
  obsBurstKey: number;
  onSelectProject: (p: MockupProject) => void;
  onHoverReadout?: (text: string) => void;
  onActionBurst?: (
    el: Element | null,
    variant: "conqueror" | "armament" | "dawn" | "eclipse" | "observation"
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
        ? MOCKUP_PROJECTS
        : MOCKUP_PROJECTS.filter((p) => p.category === filter);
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
    <section id={sectionId} className="py-14 sm:py-20">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Project Bounty Board
          </h2>
          <p className="max-w-xl text-sm text-muted sm:text-base">
            Pinned builds from the Grand Line—flagships with architecture
            snapshots and real impact metrics first, followed by the full crew
            archive.
          </p>
        </div>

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
                onClick={() => {
                  setFilter(opt);
                  setShowAll(false);
                }}
                className={`rubber-pill cursor-pointer rounded-lg border-2 px-3 py-1.5 font-mono text-xs font-extrabold transition ${
                  active
                    ? isDark
                      ? "border-[#F59E0B] bg-[#F59E0B] text-[#08050E] shadow-[3px_3px_0_#4C1D95]"
                      : "border-[#1B1136] bg-[#6D28D9] text-white shadow-[3px_3px_0_#1B1136]"
                    : isDark
                      ? "border-purple-500/40 bg-[#1E1336] text-[#F5F2FF] hover:border-[#F59E0B]"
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
                <ProjectPosterItem
                  key={project.id}
                  project={project}
                  index={idx}
                  featured
                  isDark={isDark}
                  observationOn={observationOn}
                  armamentOn={armamentOn}
                  conquerorOn={conquerorOn}
                  conqBurstKey={conqBurstKey}
                  obsBurstKey={obsBurstKey}
                  onSelectProject={onSelectProject}
                  onHoverReadout={onHoverReadout}
                  onActionBurst={onActionBurst}
                />
              ))}
            </div>
          ) : null}

          {/* Even Grid for Remaining / Filtered Posters */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {boardProjects.map((project, idx) => (
              <ProjectPosterItem
                key={project.id}
                project={project}
                index={idx + featuredProjects.length}
                featured={false}
                isDark={isDark}
                observationOn={observationOn}
                armamentOn={armamentOn}
                conquerorOn={conquerorOn}
                conqBurstKey={conqBurstKey}
                obsBurstKey={obsBurstKey}
                onSelectProject={onSelectProject}
                onHoverReadout={onHoverReadout}
                onActionBurst={onActionBurst}
              />
            ))}
          </div>

          {/* See More / Show Less Board Control */}
          {sortedProjects.length > INITIAL_VISIBLE_COUNT ? (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className={`rubber-pill inline-flex cursor-pointer items-center gap-2 rounded-xl border-[3px] px-6 py-2.5 font-display text-sm font-extrabold uppercase tracking-wide shadow-[4px_4px_0_rgba(27,17,54,0.35)] transition ${
                  isDark
                    ? "border-[#F59E0B] bg-[#1E1336] text-[#F5F2FF] hover:bg-[#F59E0B] hover:text-[#08050E]"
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
  conquerorOn,
  conqBurstKey,
  obsBurstKey,
  onSelectProject,
  onHoverReadout,
  onActionBurst,
}: {
  project: MockupProject;
  index: number;
  featured: boolean;
  isDark: boolean;
  observationOn: boolean;
  armamentOn: boolean;
  conquerorOn: boolean;
  conqBurstKey: number;
  obsBurstKey: number;
  onSelectProject: (p: MockupProject) => void;
  onHoverReadout?: (text: string) => void;
  onActionBurst?: (
    el: Element | null,
    variant: "conqueror" | "armament" | "dawn" | "eclipse" | "observation"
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
    >
      <ArmamentShineOverlay active={armamentOn} variant="card" />
      <ObservationFutureSightOverlay
        active={observationOn}
        burstKey={obsBurstKey}
        insight={project.futureInsight}
        cursorLabel={`${project.title} · ${project.perfMetric}`}
      />
      <ConquerorLightningOverlay
        active={conquerorOn && project.isEmperorTier}
        burstKey={conqBurstKey}
      />

      {/* Poster Header: Position Only + Flagship */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span
          className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md border px-2.5 py-0.5 font-mono text-xs font-extrabold ${
            isDark
              ? "border-purple-500/40 bg-purple-950/60 text-purple-200"
              : "border-[#1B1136]/30 bg-[#F3EEFF] text-[#1B1136]"
          }`}
        >
          {project.ownership}
        </span>
        {project.isEmperorTier ? (
          <span
            className={`shrink-0 whitespace-nowrap font-mono text-xs font-extrabold uppercase ${
              isDark ? "text-[#F59E0B]" : "text-[#D91B7A]"
            }`}
          >
            ★ Flagship
          </span>
        ) : null}
      </div>

      {/* Visual Snapshot Box (Featured Posters get a rich preview frame) */}
      <div
        className={`relative z-10 mt-3 flex items-center gap-3 rounded-lg border-2 p-3 ${
          isDark
            ? "border-purple-500/30 bg-[#1C1230]/80"
            : "border-[#1B1136]/20 bg-[#FBF6E8]"
        }`}
      >
        <div
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-lg border-2 ${
            isDark
              ? "border-[#F59E0B]/50 bg-[#120C1F]"
              : "border-[#1B1136] bg-white"
          }`}
        >
          <ProjectOnePieceIcon kind={project.kind} className="h-8 w-8" />
        </div>
        <div className="min-w-0">
          <div className="truncate font-mono text-xs font-bold text-muted">
            {project.epithet}
          </div>
          <div
            className={`truncate font-mono text-xs font-extrabold ${
              isDark ? "text-[#F59E0B]" : "text-[#6D28D9]"
            }`}
          >
            {project.perfMetric}
          </div>
        </div>
      </div>

      {/* Title & Summary */}
      <div className="relative z-10 mt-3.5 flex-1">
        <h3 className="font-display text-xl font-extrabold leading-snug text-ink">
          {project.title}
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">
          {project.summary}
        </p>
      </div>

      {/* Stack Tags (12px minimum) */}
      <div className="relative z-10 mt-4 flex flex-wrap gap-1.5">
        {project.stack.slice(0, 4).map((tech) => (
          <span
            key={tech}
            className={`rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${
              isDark
                ? "border-purple-500/30 bg-[#1C1230] text-purple-200"
                : "border-[#1B1136]/20 bg-white text-ink"
            }`}
          >
            {tech}
          </span>
        ))}
      </div>

      {/* Poster Footer Actions */}
      <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-border-subtle pt-3">
        <button
          type="button"
          onMouseEnter={() =>
            onHoverReadout?.(`${project.title} · ${project.perfMetric}`)
          }
          onMouseLeave={() => onHoverReadout?.("")}
          onClick={(e) => {
            onActionBurst?.(e.currentTarget, isDark ? "eclipse" : "dawn");
            onSelectProject(project);
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs font-extrabold text-accent hover:underline"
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
              className="inline-flex items-center gap-1 rounded-md border border-border-subtle px-2 py-1 font-mono text-xs font-bold text-ink hover:border-accent hover:text-accent"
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
              className="inline-flex items-center gap-1 rounded-md border border-border-subtle px-2 py-1 font-mono text-xs font-bold text-ink hover:border-accent hover:text-accent"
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

export function LogbookExperienceSection({
  sectionId,
  isDark,
  gearMode,
}: {
  sectionId: string;
  isDark: boolean;
  gearMode: GearLevel;
}) {
  return (
    <section id={sectionId} className="py-14 sm:py-20">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            About, Experience &amp; Stack
          </h2>
          <p className="max-w-xl text-sm text-muted sm:text-base">
            BSIT student at PUP Sta. Mesa (1.18 GWA), GDG on Campus PUP
            developer, and full-stack builder shipping fast, reliable products.
          </p>
        </div>

        <CaptainLogbookContainer
          isDark={isDark}
          spreads={[
            {
              id: "bio-stack",
              tabLabel: "01–02 · Bio & Stack",
              leftPage: (
                <div className="flex h-full flex-col justify-between gap-6">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider text-accent">
                      <BookOpen className="h-4 w-4" />
                      Voyage Log · Manila, PH
                    </div>
                    <h3 className="mt-2 font-display text-2xl font-extrabold text-ink">
                      From East Blue Fundamentals to Full-Stack AI
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-muted">
                      I&apos;m Reynard John Rabanal—a builder who loves turning
                      ambitious ideas into shipped software, whether it&apos;s
                      real-time computer vision, agentic web apps, or high-craft
                      UI.
                    </p>

                    {/* Grand Line Voyage Timeline with Location Pins */}
                    <ol className="mt-6 space-y-5 border-l-2 border-dashed border-accent/45 pl-6">
                      {BOUNTY_ERAS.map((era) => (
                        <li key={era.id} className="relative">
                          <span
                            aria-hidden="true"
                            className="absolute -left-[35px] top-0.5 grid h-5 w-5 place-items-center rounded-full border-2 border-border-ink bg-surface text-accent shadow-sm"
                          >
                            <MapPin className="h-3 w-3" />
                          </span>
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="font-mono text-xs font-extrabold text-accent">
                              {era.year}
                            </span>
                            <span className="font-display text-sm font-extrabold text-ink">
                              {era.role}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-muted">
                            {era.milestone}
                          </p>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 border-t-2 border-dashed border-border-subtle pt-4">
                    <a
                      href="#gl-contact"
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToSection("gl-contact", gearMode);
                      }}
                      className="rubber-pill inline-flex items-center gap-2 rounded-xl border-2 border-border-ink bg-accent px-4 py-2 font-mono text-xs font-extrabold text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Request Résumé / Hire
                    </a>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-muted">
                      <MapPin className="h-3.5 w-3.5 text-accent" />
                      {MOCKUP_NOW_STATUS.availability}
                    </span>
                  </div>
                </div>
              ),
              rightPage: (
                <div className="flex h-full flex-col justify-between gap-6">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider text-accent">
                      <Layers className="h-4 w-4" />
                      Ship&apos;s Inventory · Tech Stack
                    </div>
                    <h3 className="mt-2 font-display text-2xl font-extrabold text-ink">
                      Core Tools &amp; Production Stack
                    </h3>
                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {SKILL_GROUPS.map((group) => (
                        <div
                          key={group.area}
                          className="rounded-xl border-2 border-border-subtle bg-surface/85 p-4"
                        >
                          <div className="font-mono text-xs font-extrabold uppercase text-ink">
                            {group.area}
                          </div>
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {group.items.map((item) => (
                              <span
                                key={item}
                                className="rounded-md border border-border-subtle bg-surface-alt px-2.5 py-1 font-mono text-xs font-bold text-ink"
                              >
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
                  <div className="flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider text-accent">
                    <Users className="h-4 w-4" />
                    Crew Roles &amp; Engineering Focus
                  </div>
                  <h3 className="font-display text-2xl font-extrabold text-ink">
                    How I Contribute on Any Crew
                  </h3>
                  <div className="grid grid-cols-1 gap-3">
                    {CREW_MATCHER_ROLES.map((role) => (
                      <div
                        key={role.id}
                        className="rounded-xl border-2 border-border-subtle bg-surface/85 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-display text-sm font-extrabold text-ink">
                            {role.title}
                          </span>
                          <span
                            style={{ borderColor: role.color, color: role.color }}
                            className="rounded-md border px-2 py-0.5 font-mono text-[11px] font-extrabold"
                          >
                            {role.character}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted">
                          {role.focus}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ),
              rightPage: (
                <div className="flex h-full flex-col justify-between gap-6">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider text-accent">
                      <Radio className="h-4 w-4" />
                      Live Ship Vitals
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border-2 border-border-subtle bg-surface/85 p-3">
                        <div className="font-mono text-[11px] font-bold uppercase text-muted">
                          Currently Building
                        </div>
                        <div className="mt-1 font-display text-sm font-extrabold text-ink">
                          {MOCKUP_NOW_STATUS.building}
                        </div>
                      </div>
                      <div className="rounded-xl border-2 border-border-subtle bg-surface/85 p-3">
                        <div className="font-mono text-[11px] font-bold uppercase text-muted">
                          Home Port
                        </div>
                        <div className="mt-1 font-display text-sm font-extrabold text-ink">
                          {MOCKUP_NOW_STATUS.location}
                        </div>
                      </div>
                      <div className="rounded-xl border-2 border-border-subtle bg-surface/85 p-3">
                        <div className="font-mono text-[11px] font-bold uppercase text-muted">
                          Availability
                        </div>
                        <div className="mt-1 font-display text-sm font-extrabold text-accent">
                          {MOCKUP_NOW_STATUS.availability}
                        </div>
                      </div>
                      <div className="rounded-xl border-2 border-border-subtle bg-surface/85 p-3">
                        <div className="font-mono text-[11px] font-bold uppercase text-muted">
                          On Repeat
                        </div>
                        <div className="mt-1 font-display text-sm font-extrabold text-ink">
                          {MOCKUP_NOW_STATUS.listening}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Upcoming Roadmap Goals with Progress */}
                  <div className="rounded-xl border-2 border-dashed border-border-subtle bg-surface/70 p-4">
                    <div className="flex items-center gap-2 font-mono text-xs font-extrabold uppercase text-accent">
                      <Compass className="h-3.5 w-3.5" />
                      Next Up on Deck
                    </div>
                    <ul className="mt-3 space-y-3">
                      {MOCKUP_PLANNED_TODOS.slice(0, 4).map((todo) => (
                        <li key={todo.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-ink">
                              {todo.title}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] font-bold text-muted">
                              {todo.progressPct}% · {todo.targetWindow}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-alt">
                            <div
                              style={{ width: `${todo.progressPct}%` }}
                              className="h-full rounded-full bg-accent"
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
  onSelectEvent,
  onHoverReadout,
  onActionBurst,
}: {
  sectionId: string;
  isDark: boolean;
  gearMode: GearLevel;
  onSelectEvent: (ev: MockupEvent) => void;
  onHoverReadout?: (text: string) => void;
  onActionBurst?: (
    el: Element | null,
    variant: "conqueror" | "armament" | "dawn" | "eclipse" | "observation"
  ) => void;
}) {
  return (
    <section id={sectionId} className="py-14 sm:py-20">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Road Poneglyphs &amp; Events
          </h2>
          <p className="max-w-xl text-sm text-muted sm:text-base">
            Carved milestones from hackathons, GDG on Campus PUP leadership, and
            live build sprints.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {MOCKUP_EVENTS.map((ev, idx) => (
            <PoneglyphSlab
              key={ev.id}
              isDark={isDark}
              decipherDelayMs={1100 + idx * 220}
              glyphSeed={idx + 1}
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
                <div className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#DDD6FE]/80">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#A855F7]" />
                  {ev.location}
                </div>
              </div>

              <p className="mt-4 flex-1 text-sm leading-relaxed text-[#E9E2F8]">
                {ev.summary}
              </p>

              {/* Event Tech Stack */}
              <div className="mt-4 flex flex-wrap gap-1.5">
                {ev.stack.slice(0, 4).map((tech) => (
                  <span
                    key={tech}
                    className="rounded border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-xs font-bold text-[#DDD6FE]"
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
                  onMouseLeave={() => onHoverReadout?.("")}
                  onClick={(e) => {
                    onActionBurst?.(e.currentTarget, "conqueror");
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
  onSelectCert,
  onHoverReadout,
}: {
  sectionId: string;
  isDark: boolean;
  onSelectCert: (c: MockupCertificate) => void;
  onHoverReadout?: (text: string) => void;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (e: React.MouseEvent, cert: MockupCertificate) => {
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
    <section id={sectionId} className="py-14 sm:py-20">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Marine HQ Warrants &amp; Certs
          </h2>
          <p className="max-w-xl text-sm text-muted sm:text-base">
            All {MOCKUP_CERTIFICATES.length} verified credentials in one view,
            led by accredited cybersecurity certification (ISC2 CC).
          </p>
        </div>

        <TreasureChestContainer
          isDark={isDark}
          chestLabel={`TREASURE VAULT · ${MOCKUP_CERTIFICATES.length} VERIFIED CREDENTIALS`}
          chestSublabel="ISC2 CC Accredited & Verified Certificates"
        >
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {MOCKUP_CERTIFICATES.map((cert) => {
            const isAccredited = cert.id === "cert-isc2-cc";
            const isCopied = copiedId === cert.id;
            return (
              <MarineWarrantCard
                key={cert.id}
                isAccredited={isAccredited}
                isDark={isDark}
              >
                <div className="flex flex-1 flex-col">
                  <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-border-subtle pb-2.5 pr-6">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-extrabold uppercase text-accent">
                      {isAccredited ? (
                        <Shield className="h-3.5 w-3.5" />
                      ) : (
                        <Award className="h-3.5 w-3.5" />
                      )}
                      {isAccredited ? "Accredited Cert" : cert.certType}
                    </span>
                    <span className="font-mono text-xs font-bold text-muted">
                      {cert.year}
                    </span>
                  </div>

                  <h3 className="mt-3 font-display text-lg font-extrabold leading-snug text-ink">
                    {cert.title}
                  </h3>
                  <p className="mt-1 font-mono text-xs font-bold text-accent">
                    {cert.issuer}
                  </p>

                  {/* Immediately Visible Credential ID Row */}
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface-alt/90 px-2.5 py-1.5">
                    <div className="min-w-0 font-mono text-xs">
                      <span className="font-extrabold text-muted">ID: </span>
                      <span
                        title={cert.credentialId}
                        className="block truncate font-bold text-ink"
                      >
                        {cert.credentialId}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleCopy(e, cert)}
                      aria-label={`Copy credential ID ${cert.credentialId}`}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-border-subtle bg-surface px-2 py-1 font-mono text-[11px] font-extrabold text-ink hover:border-accent hover:text-accent"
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

                  <p className="mt-2.5 text-xs leading-relaxed text-muted">
                    {cert.note}
                  </p>

                  {/* Verified Skills */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {cert.verifiedSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded border border-border-subtle bg-surface-alt px-2 py-0.5 font-mono text-[11px] font-bold text-ink"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-end border-t border-border-subtle pt-3">
                  <button
                    type="button"
                    onMouseEnter={() =>
                      onHoverReadout?.(`${cert.title} · ${cert.issuer}`)
                    }
                    onMouseLeave={() => onHoverReadout?.("")}
                    onClick={() => onSelectCert(cert)}
                    className="inline-flex cursor-pointer items-center gap-1 font-mono text-xs font-extrabold text-accent hover:underline"
                  >
                    <BadgeCheck className="h-3.5 w-3.5" />
                    Verify Credential <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </MarineWarrantCard>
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
  onImpact,
}: {
  sectionId: string;
  isDark: boolean;
  drumsOn: boolean;
  onImpact?: (el: Element | null, label: string) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSent(true);
    onImpact?.(e.currentTarget, "MESSAGE DISPATCHED!");
  };

  const handleCopyEmail = () => {
    try {
      navigator.clipboard?.writeText(MOCKUP_NOW_STATUS.email);
    } catch {
      // ignore clipboard errors
    }
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 1600);
  };

  return (
    <section id={sectionId} className="py-14 sm:py-20">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Den Den Mushi Dispatch Desk
          </h2>
          <p className="max-w-xl text-sm text-muted sm:text-base">
            Hiring for full-stack or frontend roles, or want to collaborate?
            Send a direct signal below.
          </p>
        </div>

        <DispatchDeskContainer
          isDark={isDark}
          consoleHeader={
            <>
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="h-3 w-3 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)]"
                />
                <span className="font-mono text-xs font-extrabold uppercase tracking-wider text-ink">
                  SIGNAL ACTIVE · MANILA (UTC+8)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="rubber-pill inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-2 border-border-ink bg-surface px-3 py-1.5 font-mono text-xs font-extrabold text-ink hover:border-accent"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" /> Email
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />{" "}
                      {MOCKUP_NOW_STATUS.email}
                    </>
                  )}
                </button>
              </div>
            </>
          }
        >
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            {/* Left: Den Den Mushi Transponder Unit */}
            <div className="flex flex-col items-center text-center lg:col-span-4">
              <div className="relative grid h-44 w-44 place-items-center rounded-2xl border-[3px] border-border-ink bg-surface-alt p-4 shadow-[5px_5px_0_var(--color-shadow-cel)]">
                <StrawHatDenDenMushi
                  className="h-32 w-32"
                  isDark={isDark}
                  ringing={drumsOn}
                />
              </div>
              <p className="mt-4 font-display text-lg font-extrabold text-ink">
                Reynard John B. Rabanal
              </p>
              <p className="mt-1 font-mono text-xs font-bold text-muted">
                {MOCKUP_NOW_STATUS.availability}
              </p>
            </div>

            {/* Right: Clean, Accessible Contact Form */}
            <div className="lg:col-span-8">
              {sent ? (
                <div className="rounded-xl border-[3px] border-emerald-500 bg-surface p-6 text-center">
                  <Sparkles className="mx-auto h-8 w-8 text-emerald-500" />
                  <h3 className="mt-3 font-display text-2xl font-extrabold text-ink">
                    Signal Received!
                  </h3>
                  <p className="mt-2 text-sm text-muted">
                    Thanks, {name}. You can also email{" "}
                    <a
                      href={`mailto:${MOCKUP_NOW_STATUS.email}`}
                      className="font-bold text-accent underline"
                    >
                      {MOCKUP_NOW_STATUS.email}
                    </a>{" "}
                    directly.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSent(false);
                      setMessage("");
                    }}
                    className="mt-4 cursor-pointer rounded-lg border-2 border-border-ink bg-surface-alt px-4 py-2 font-mono text-xs font-extrabold text-ink"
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
                        className="mb-1.5 block font-mono text-xs font-extrabold uppercase text-ink"
                      >
                        Name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name or company"
                        className="w-full rounded-xl border-[2.5px] border-border-ink bg-surface px-3.5 py-2.5 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="contact-email"
                        className="mb-1.5 block font-mono text-xs font-extrabold uppercase text-ink"
                      >
                        Email
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full rounded-xl border-[2.5px] border-border-ink bg-surface px-3.5 py-2.5 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="contact-message"
                      className="mb-1.5 block font-mono text-xs font-extrabold uppercase text-ink"
                    >
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      required
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell me about the role, project, or collaboration..."
                      className="w-full rounded-xl border-[2.5px] border-border-ink bg-surface px-3.5 py-2.5 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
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
                      href={`mailto:${MOCKUP_NOW_STATUS.email}?subject=Portfolio%20Inquiry`}
                      className="font-mono text-xs font-bold text-muted hover:text-accent"
                    >
                      Or open default mail client →
                    </a>
                  </div>
                </form>
              )}
            </div>
          </div>
        </DispatchDeskContainer>
      </div>
    </section>
  );
}

