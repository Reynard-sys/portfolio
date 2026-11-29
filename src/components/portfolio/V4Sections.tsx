"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Award,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Code2,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  Flame,
  Github,
  LayoutGrid,
  MapPin,
  Rows3,
  Shield,
  Sparkles,
  Stamp,
  Terminal,
  ThumbsUp,
  Trophy,
  Zap,
} from "lucide-react";
import { ProjectOnePieceIcon } from "./OnePieceArt";
import {
  ArmamentShineOverlay,
  ConquerorLightningOverlay,
  ObservationFutureSightOverlay,
} from "./HakiEffects";
import { RubberScrollReveal } from "./RubberScroll";
import {
  MOCKUP_CERTIFICATES,
  MOCKUP_EVENTS,
  MOCKUP_NOW_STATUS,
  MOCKUP_PLANNED_TODOS,
  MOCKUP_PROJECTS,
  type CertificateType,
  type CrewMatcherRole,
  type MockupCertificate,
  type MockupEvent,
  type MockupProject,
  type ProjectCategory,
} from "./portfolioData";
import { fireArmamentClang, fireGear5Pop } from "./sakugaHelpers";

/* =========================================================
   1. BENTO PROJECTS SECTION (Asymmetric 12-Col Bento Grid)
   Integrates Exclusive Haki Radio + Optional Playable Micro-Widgets
   + Optional Crew Role Highlight + Optional Live /now Bento Strip!
   ========================================================= */
export function BentoProjectsSection({
  sectionId,
  isDark,
  eyebrow,
  title,
  subtitle,
  observationOn,
  armamentOn,
  conquerorOn,
  conqBurstKey,
  obsBurstKey,
  playableWidgets = false,
  includeNowTile = false,
  crewHighlight = null,
  onSelectProject,
  onHoverReadout,
  onActionBurst,
  headerSlot,
}: {
  sectionId: string;
  isDark: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  observationOn: boolean;
  armamentOn: boolean;
  conquerorOn: boolean;
  conqBurstKey: number;
  obsBurstKey: number;
  playableWidgets?: boolean;
  includeNowTile?: boolean;
  crewHighlight?: CrewMatcherRole["id"] | null;
  onSelectProject: (p: MockupProject) => void;
  onHoverReadout?: (text: string) => void;
  onActionBurst?: (
    el: Element | null,
    variant: "conqueror" | "armament" | "dawn" | "eclipse" | "observation"
  ) => void;
  headerSlot?: React.ReactNode;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [projectFilter, setProjectFilter] = useState<
    "Flagships" | "All" | ProjectCategory
  >("Flagships");

  // Playable micro-widget states
  const [springTension, setSpringTension] = useState(340);
  const [pingMs, setPingMs] = useState<number | null>(34);
  const [miniQuery, setMiniQuery] = useState("");
  const [cartQty, setCartQty] = useState(2);

  const visibleProjects =
    projectFilter === "Flagships"
      ? MOCKUP_PROJECTS.filter((p) => p.isEmperorTier)
      : projectFilter === "All"
      ? MOCKUP_PROJECTS
      : MOCKUP_PROJECTS.filter((p) => p.category === projectFilter);

  const projectFilterOptions: Array<{
    id: "Flagships" | "All" | ProjectCategory;
    label: string;
  }> = [
    {
      id: "Flagships",
      label: `Flagships (${MOCKUP_PROJECTS.filter((p) => p.isEmperorTier).length})`,
    },
    { id: "All", label: `All (${MOCKUP_PROJECTS.length})` },
    { id: "Full-Stack", label: "Full-Stack" },
    { id: "AI & Vision", label: "AI & Vision" },
    { id: "Web3 & Security", label: "Web3 & Security" },
    { id: "Mobile", label: "Mobile" },
  ];

  const handleCopySnippet = (e: React.MouseEvent, project: MockupProject) => {
    e.stopPropagation();
    try {
      navigator.clipboard?.writeText(project.codeSnippet);
    } catch {
      // ignore clipboard errors
    }
    setCopiedId(project.id);
    fireArmamentClang(e.currentTarget, "COPIED · KOKA!");
    window.setTimeout(() => setCopiedId((cur) => (cur === project.id ? null : cur)), 1600);
  };

  return (
    <section id={sectionId} className="py-18 sm:py-24">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div className="flex flex-col justify-between gap-5 border-b-[3px] border-border-ink pb-6 lg:flex-row lg:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-border-ink bg-surface-alt px-3.5 py-1 font-mono text-xs font-extrabold text-accent">
                <Sparkles className="h-3.5 w-3.5 text-punch" />
                {eyebrow}
              </span>
              <h2 className="mt-3 font-display text-[36px] leading-[1.04] font-extrabold tracking-[-0.03em] text-ink sm:text-[52px]">
                {title}
              </h2>
              <p className="gear-scalable-copy mt-2 max-w-[58ch] text-sm font-medium text-muted sm:text-base">
                {subtitle}
              </p>
            </div>
            {headerSlot ?? (
              <div className="flex flex-wrap items-center gap-2">
                {projectFilterOptions.map((opt) => {
                  const active = projectFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={(e) => {
                        setProjectFilter(opt.id);
                        fireGear5Pop(e.currentTarget, {
                          sfxText: "GOMU GOMU NO!",
                          silentText: true,
                        });
                      }}
                      className={`rubber-pill rounded-full border-2 px-3 py-1.5 font-mono text-xs font-extrabold transition-colors ${
                        active
                          ? "border-border-ink bg-accent text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
                          : "border-border-ink bg-surface text-ink hover:bg-surface-alt"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </RubberScrollReveal>

        {/* Functional Exclusive Haki Active Status Strip */}
        {(observationOn || armamentOn || conquerorOn) && (
          <div className="mt-5 flex flex-wrap items-center gap-2.5 font-mono text-xs font-extrabold">
            {observationOn && (
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#D91B7A] bg-[#D91B7A]/10 px-3 py-1 text-[#D91B7A]">
                <Eye className="h-3.5 w-3.5" />
                OBSERVATION X-RAY INVERT: Move your cursor to peer through Light/Dark reality!
              </span>
            )}
            {armamentOn && (
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#FBBF24] bg-[#07050C] px-3 py-1 text-[#FDE047] shadow-[3px_3px_0_#F59E0B]">
                <Shield className="h-3.5 w-3.5 text-[#FBBF24]" />
                BUSOSHOKU KOKA ACTIVE: Hardened obsidian steel, Ryuo shine &amp; copyable commands
              </span>
            )}
            {conquerorOn && (
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#DC2626] bg-[#DC2626]/10 px-3 py-1 text-[#DC2626]">
                <Zap className="h-3.5 w-3.5" />
                CONQUEROR&apos;S SPOTLIGHT: Non-flagships knocked out — Emperor builds isolated
              </span>
            )}
          </div>
        )}

        <div
          className={`relative mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 ${
            observationOn ? "cursor-crosshair" : ""
          }`}
        >
          {visibleProjects.map((project, idx) => {
            const isEmperor = project.isEmperorTier;
            const isKnockedOut =
              (conquerorOn && !isEmperor) ||
              (crewHighlight !== null && project.crewRole !== crewHighlight);
            const isConqLit = conquerorOn && isEmperor;
            const isArm = armamentOn;
            const tileSpanClass =
              projectFilter === "Flagships" ? project.spanClass : "lg:col-span-6";

            return (
              <RubberScrollReveal
                key={project.id}
                delayMs={idx * 55}
                direction={idx % 2 === 0 ? "left" : "right"}
                className={tileSpanClass}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onMouseEnter={() =>
                    onHoverReadout?.(`X-RAY · ${project.perfMetric} · Click opens dossier`)
                  }
                  onMouseLeave={() => onHoverReadout?.("OBSERVATION · X-RAY INVERT")}
                  onClick={(e) => {
                    if (isArm) {
                      fireArmamentClang(e.currentTarget, "BUSOSHOKU KOKA!");
                    }
                    onActionBurst?.(
                      e.currentTarget,
                      isConqLit
                        ? "conqueror"
                        : isArm
                        ? "armament"
                        : observationOn
                        ? "observation"
                        : isDark
                        ? "eclipse"
                        : "dawn"
                    );
                    onSelectProject(project);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectProject(project);
                    }
                  }}
                  className={`bento-tile gear-reactive-frame rubber-card group relative flex h-full w-full cursor-pointer flex-col justify-between overflow-visible rounded-[24px] border-[3px] p-6 text-left transition-[transform,box-shadow,border-color,background-color,opacity] duration-300 ${
                    isKnockedOut ? "haki-knocked-out" : ""
                  } ${
                    isArm
                      ? "haki-armament-surface"
                      : isConqLit
                      ? "haki-conqueror-surface bg-surface"
                      : observationOn
                      ? "haki-observation-surface bg-surface"
                      : project.tone === "primary"
                      ? "border-border-ink bg-surface shadow-[7px_8px_0_var(--color-shadow-cel)]"
                      : "border-border-ink bg-surface-alt shadow-[6px_7px_0_var(--color-shadow-cel)]"
                  }`}
                >
                  <ConquerorLightningOverlay active={isConqLit} burstKey={conqBurstKey} />
                  <ArmamentShineOverlay active={isArm} />
                  <ObservationFutureSightOverlay
                    active={observationOn && !isArm}
                    burstKey={obsBurstKey}
                  />

                  {/* Top Row: Arc Tag, Emperor Crown / Busoshoku Seal, Bounty */}
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-lg border px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase ${
                          isArm
                            ? "border-[#A855F7]/60 bg-black/60 text-[#FCD34D]"
                            : isConqLit
                            ? "border-[#DC2626] bg-[#DC2626] text-white"
                            : "border-border-ink bg-surface text-accent"
                        }`}
                      >
                        {isArm ? "BUSOSHOKU · HARDENED" : project.arcTag}
                      </span>
                      <span
                        className={`rounded-lg border px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase ${
                          isArm
                            ? "border-white/25 bg-black/50 text-white"
                            : "border-border-subtle bg-surface-alt text-muted"
                        }`}
                      >
                        {project.ownership}
                      </span>
                      {isEmperor && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                            isArm
                              ? "bg-[#F59E0B]/20 text-[#FCD34D]"
                              : "bg-punch text-white"
                          }`}
                        >
                          <Flame className="h-3 w-3" />
                          FLAGSHIP
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-xs font-extrabold tabular-nums ${
                          isArm ? "text-[#FCD34D]" : "text-accent"
                        }`}
                      >
                        {project.bounty}
                      </span>
                      <ArrowUpRight
                        className={`h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                          isArm ? "text-white" : "text-ink"
                        }`}
                      />
                    </div>
                  </div>

                  {/* Middle Content */}
                  <div className="relative z-10 mt-5 flex flex-col gap-4 sm:flex-row sm:items-start">
                    <div
                      className={`manga-halftone grid h-20 w-20 shrink-0 place-items-center rounded-2xl border-[2.5px] ${
                        isArm
                          ? "border-[#A855F7]/65 bg-black/60 shadow-[inset_0_0_12px_rgba(168,85,247,0.3)]"
                          : "border-border-ink bg-surface"
                      }`}
                    >
                      <ProjectOnePieceIcon
                        kind={project.kind}
                        className="h-14 w-14"
                        isDark={isDark || isArm}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div
                        className={`font-mono text-[10px] font-extrabold uppercase tracking-wider ${
                          isArm ? "text-[#C4B5FD]" : "text-muted"
                        }`}
                      >
                        {project.epithet}
                      </div>
                      <h3
                        className={`mt-0.5 font-display text-2xl leading-tight font-extrabold ${
                          isArm ? "text-white" : "text-ink"
                        }`}
                      >
                        {project.title}
                      </h3>

                      {isArm ? (
                        <div className="mt-2.5 space-y-2">
                          <div className="rounded-xl border border-[#A855F7]/45 bg-black/55 p-2.5 font-mono text-[11px] text-[#E9DFFC]">
                            <span className="font-extrabold text-[#FCD34D]">RYUO PROOF: </span>
                            {project.securityProof}
                          </div>
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/20 bg-black/75 px-3 py-1.5 font-mono text-[11px] text-white">
                            <span className="flex items-center gap-1.5 truncate">
                              <Terminal className="h-3.5 w-3.5 shrink-0 text-[#A855F7]" />
                              <code className="truncate">{project.codeSnippet}</code>
                            </span>
                            <button
                              type="button"
                              onClick={(e) => handleCopySnippet(e, project)}
                              className="shrink-0 rounded-md border border-[#F59E0B]/60 bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#FCD34D] hover:bg-[#F59E0B]/30"
                            >
                              {copiedId === project.id ? (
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
                        <p className="gear-scalable-copy mt-2 text-sm leading-relaxed text-muted">
                          {project.summary}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Functional Observation Haki Live X-Ray Telemetry Strip */}
                  {observationOn && (
                    <div className="relative z-10 mt-4 grid grid-cols-1 gap-2 rounded-xl border-[1.5px] border-dashed border-[#D91B7A] bg-surface/95 p-3 font-mono text-[11px] sm:grid-cols-2">
                      <div>
                        <span className="text-[9px] font-extrabold uppercase text-muted">
                          LIVE TELEMETRY
                        </span>
                        <div className="font-extrabold text-[#D91B7A]">
                          {project.perfMetric}
                        </div>
                      </div>
                      <div>
                        <span className="text-[9px] font-extrabold uppercase text-muted">
                          BUNDLE / ENGINE
                        </span>
                        <div className="font-extrabold text-ink">{project.bundleSpec}</div>
                      </div>
                    </div>
                  )}

                  {/* Optional Playable Micro-Widgets */}
                  {playableWidgets && !isArm && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      className="relative z-10 mt-4 rounded-xl border-2 border-border-ink bg-surface-alt/90 p-3 font-mono text-[11px]"
                    >
                      {project.kind === "sunny" && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="font-extrabold text-ink">
                            LIVE SPRING STIFFNESS:{" "}
                            <span className="text-accent tabular-nums">{springTension}</span>
                          </label>
                          <input
                            type="range"
                            min={180}
                            max={520}
                            value={springTension}
                            onChange={(e) => setSpringTension(Number(e.target.value))}
                            className="w-36 accent-[var(--color-accent-primary)]"
                            aria-label="Tune live spring stiffness"
                          />
                        </div>
                      )}
                      {project.kind === "logpose" && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-ink">
                            EDGE SYNC:{" "}
                            <span className="text-accent tabular-nums">{pingMs}ms RTT</span>
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              setPingMs(22 + Math.floor(Math.random() * 24));
                              fireGear5Pop(e.currentTarget, { sfxText: "COUP DE BURST!" });
                            }}
                            className="rubber-pill rounded-lg border-2 border-border-ink bg-surface px-2.5 py-1 text-[10px] font-extrabold text-ink hover:bg-accent hover:text-on-accent"
                          >
                            Ping Crew
                          </button>
                        </div>
                      )}
                      {project.kind === "poneglyph" && (
                        <div className="flex items-center gap-2">
                          <Code2 className="h-3.5 w-3.5 shrink-0 text-accent" />
                          <input
                            type="text"
                            value={miniQuery}
                            onChange={(e) => setMiniQuery(e.target.value)}
                            placeholder="Try typing: gear5, haki..."
                            className="w-full rounded-md border border-border-subtle bg-surface px-2 py-1 text-[11px] text-ink placeholder:text-muted"
                          />
                          <span className="shrink-0 font-extrabold text-punch">
                            {miniQuery.trim() ? "18ms" : "120k"}
                          </span>
                        </div>
                      )}
                      {project.kind === "grandline" && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-ink">
                            SPRING CART ITEMS:{" "}
                            <span className="text-punch tabular-nums">{cartQty}</span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                setCartQty((q) => Math.max(0, q - 1));
                                fireGear5Pop(e.currentTarget, { sfxText: "YOHOHOHO!" });
                              }}
                              className="rubber-pill h-6 w-6 rounded-md border-2 border-border-ink bg-surface font-extrabold text-ink"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                setCartQty((q) => q + 1);
                                fireGear5Pop(e.currentTarget, {
                                  sfxText: "SUUUUPER!!",
                                  withDonut: true,
                                });
                              }}
                              className="rubber-pill h-6 w-6 rounded-md border-2 border-border-ink bg-accent font-extrabold text-on-accent"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Footer Stack Pills */}
                  <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-current/15 pt-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      {project.stack.map((tech) => (
                        <span
                          key={tech}
                          className={`rounded-lg border px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                            isArm
                              ? "border-white/25 bg-black/50 text-white"
                              : "border-border-subtle bg-surface text-ink"
                          }`}
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      {project.repoUrl && (
                        <a
                          href={project.repoUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Open ${project.title} GitHub repository`}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-[10px] font-extrabold transition-colors ${
                            isArm
                              ? "border-white/25 bg-black/60 text-white hover:border-[#FCD34D] hover:text-[#FCD34D]"
                              : "border-border-ink bg-surface text-ink hover:bg-accent hover:text-on-accent"
                          }`}
                        >
                          <Github className="h-3 w-3" />
                          Code
                        </a>
                      )}
                      {project.liveUrl && (
                        <a
                          href={project.liveUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Open ${project.title} live deployment`}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-[10px] font-extrabold transition-colors ${
                            isArm
                              ? "border-[#FCD34D]/60 bg-[#F59E0B]/20 text-[#FCD34D] hover:bg-[#F59E0B]/35"
                              : "border-border-ink bg-punch text-white hover:opacity-90"
                          }`}
                        >
                          <ExternalLink className="h-3 w-3" />
                          Live
                        </a>
                      )}
                      <span
                        className={`font-mono text-[10px] font-extrabold ${
                          isArm ? "text-[#FCD34D]" : "text-muted"
                        }`}
                      >
                        CASE STUDY →
                      </span>
                    </div>
                  </div>
                </div>
              </RubberScrollReveal>
            );
          })}

          {/* Optional Live "/now" Bento Strip */}
          {includeNowTile && (
            <RubberScrollReveal direction="up" delayMs={160} className="lg:col-span-12">
              <div
                className={`bento-tile gear-reactive-frame relative grid grid-cols-1 gap-4 rounded-[24px] border-[3px] border-border-ink bg-surface-alt p-5 shadow-[6px_7px_0_var(--color-shadow-cel)] sm:grid-cols-2 lg:grid-cols-4 ${
                  armamentOn ? "haki-armament-surface" : ""
                }`}
              >
                <ArmamentShineOverlay active={armamentOn} />
                {[
                  { k: "CURRENTLY BUILDING", v: MOCKUP_NOW_STATUS.building },
                  { k: "HOME PORT", v: MOCKUP_NOW_STATUS.location },
                  { k: "STATUS", v: MOCKUP_NOW_STATUS.availability },
                  { k: "ON REPEAT", v: MOCKUP_NOW_STATUS.listening },
                ].map((cell) => (
                  <div
                    key={cell.k}
                    className={`relative z-10 rounded-2xl border-2 p-3.5 ${
                      armamentOn
                        ? "border-[#FBBF24]/40 bg-black/55"
                        : "border-border-subtle bg-surface"
                    }`}
                  >
                    <div className="font-mono text-[10px] font-extrabold text-punch">
                      {cell.k}
                    </div>
                    <div
                      className={`mt-1 font-display text-sm font-extrabold ${
                        armamentOn ? "text-white" : "text-ink"
                      }`}
                    >
                      {cell.v}
                    </div>
                  </div>
                ))}
              </div>
            </RubberScrollReveal>
          )}
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   2. FEATURED EVENTS — ROAD PONEGLYPHS
   ========================================================= */
export function RoadPoneglyphEventsSection({
  sectionId,
  isDark = false,
  eyebrow,
  title,
  subtitle,
  observationOn,
  armamentOn,
  conquerorOn,
  conqBurstKey,
  onSelectEvent,
  onHoverReadout,
  onActionBurst,
}: {
  sectionId: string;
  isDark?: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  observationOn: boolean;
  armamentOn: boolean;
  conquerorOn: boolean;
  conqBurstKey: number;
  onSelectEvent: (ev: MockupEvent) => void;
  onHoverReadout?: (text: string) => void;
  onActionBurst?: (
    el: Element | null,
    variant: "conqueror" | "armament" | "dawn" | "eclipse" | "observation"
  ) => void;
}) {
  return (
    <section
      id={sectionId}
      className="border-t-[3px] border-border-ink bg-surface-alt/65 py-18 sm:py-24"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="left">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-1 font-mono text-xs font-extrabold ${
                  isDark
                    ? "border-[#F59E0B] bg-[#24132E] text-[#FCD34D]"
                    : "border-[#DC2626] bg-[#FEF2F2] text-[#B91C1C]"
                }`}
              >
                <Compass className="h-3.5 w-3.5 text-[#DC2626]" />
                {eyebrow}
              </span>
              <h2 className="mt-3 font-display text-[36px] leading-[1.05] font-extrabold tracking-[-0.03em] text-ink sm:text-[50px]">
                {title}
              </h2>
            </div>
            <p className="gear-scalable-copy max-w-[48ch] text-sm font-medium text-muted">
              {subtitle}
            </p>
          </div>
        </RubberScrollReveal>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {MOCKUP_EVENTS.map((ev, idx) => {
            const isKnockedOut = conquerorOn && !ev.isFeaturedWin;
            const isConqLit = conquerorOn && ev.isFeaturedWin;
            const isArm = armamentOn;

            return (
              <RubberScrollReveal
                key={ev.id}
                delayMs={idx * 80}
                direction={idx % 2 === 0 ? "left" : "right"}
              >
                <button
                  type="button"
                  onMouseEnter={() =>
                    onHoverReadout?.(`EVENT X-RAY · ${ev.placement} · ${ev.location}`)
                  }
                  onMouseLeave={() => onHoverReadout?.("OBSERVATION · X-RAY INVERT")}
                  onClick={(e) => {
                    if (isArm) {
                      fireArmamentClang(e.currentTarget, "BUSOSHOKU KOKA!");
                    }
                    onActionBurst?.(
                      e.currentTarget,
                      isConqLit ? "conqueror" : isArm ? "armament" : "dawn"
                    );
                    onSelectEvent(ev);
                  }}
                  className={`poneglyph-slab gear-reactive-frame rubber-card group relative flex h-full w-full flex-col justify-between overflow-visible rounded-2xl p-6 text-left transition-[transform,box-shadow,border-color,background-color,opacity] duration-300 ${
                    isKnockedOut ? "haki-knocked-out" : ""
                  } ${
                    isArm
                      ? "haki-armament-surface"
                      : isConqLit
                      ? "haki-conqueror-surface"
                      : observationOn
                      ? "haki-observation-surface"
                      : ""
                  }`}
                >
                  <ConquerorLightningOverlay active={isConqLit} burstKey={conqBurstKey} />
                  <ArmamentShineOverlay active={isArm} />

                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-2.5 right-3.5 font-mono text-[10px] tracking-[0.32em] ${
                      isArm
                        ? "text-[#FCD34D]/75"
                        : isDark
                        ? "text-[#F59E0B]/70"
                        : "text-[#DC2626]/65"
                    }`}
                  >
                    ◈ ⟐ ◈
                  </span>

                  <div className="relative z-10 flex items-start gap-4">
                    <div
                      className={`grid h-16 w-16 shrink-0 place-items-center rounded-xl border-2 ${
                        isArm
                          ? "border-[#A855F7]/70 bg-black/60 shadow-[inset_0_0_10px_rgba(168,85,247,0.3)]"
                          : isDark
                          ? "border-[#F59E0B]/70 bg-[#1B0F28]"
                          : "border-[#DC2626] bg-white shadow-[3px_3px_0_rgba(220,38,38,0.18)]"
                      }`}
                    >
                      <ProjectOnePieceIcon
                        kind={ev.kind}
                        className="h-11 w-11"
                        isDark={isDark || isArm}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div
                        className={`flex flex-wrap items-center gap-2 font-mono text-[10px] font-extrabold tracking-wider ${
                          isArm
                            ? "text-[#FCD34D]"
                            : isDark
                            ? "text-[#FCD34D]"
                            : "text-[#B91C1C]"
                        }`}
                      >
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 ${
                            isArm
                              ? "border border-[#A855F7]/50 bg-black/60 text-[#FCD34D]"
                              : isDark
                              ? "bg-[#F59E0B]/20 text-[#FCD34D]"
                              : "bg-[#DC2626] text-white"
                          }`}
                        >
                          <Trophy className="h-3 w-3" />
                          {isArm ? "KOKA · VERIFIED" : ev.eventType.toUpperCase()}
                        </span>
                        <span>·</span>
                        <span>{ev.placement}</span>
                      </div>

                      <h3
                        className={`mt-1.5 font-display text-xl font-extrabold sm:text-2xl ${
                          isArm || isDark ? "text-white" : "text-ink"
                        }`}
                      >
                        {ev.title}
                      </h3>

                      <div
                        className={`mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] font-semibold ${
                          isArm
                            ? "text-[#C4B5FD]"
                            : isDark
                            ? "text-[#C4B5FD]"
                            : "text-muted"
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" /> {ev.location}
                        </span>
                        <span>·</span>
                        <span>{ev.date}</span>
                      </div>

                      <p
                        className={`mt-2.5 text-xs leading-relaxed sm:text-sm ${
                          isArm
                            ? "text-white/85"
                            : isDark
                            ? "text-white/80"
                            : "text-muted"
                        }`}
                      >
                        {ev.summary}
                      </p>

                      {observationOn && (
                        <div
                          className={`mt-3 rounded-xl border border-dashed border-[#D91B7A] px-3 py-2 font-mono text-[11px] ${
                            isDark || isArm
                              ? "bg-black/55 text-[#F9A8D4]"
                              : "bg-white/90 text-[#9D174D]"
                          }`}
                        >
                          <strong>X-RAY TAKEAWAY:</strong> {ev.takeaway}
                        </div>
                      )}
                    </div>
                  </div>

                  <div
                    className={`relative z-10 mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-3.5 ${
                      isArm
                        ? "border-white/20"
                        : isDark
                        ? "border-white/15"
                        : "border-[#DC2626]/20"
                    }`}
                  >
                    <div className="flex flex-wrap gap-1.5">
                      {ev.stack.map((tag) => (
                        <span
                          key={tag}
                          className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${
                            isArm
                              ? "border-white/25 bg-black/50 text-white"
                              : isDark
                              ? "border-white/20 bg-white/10 text-[#E9DFFC]"
                              : "border-[#DC2626]/30 bg-white text-ink"
                          }`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <span
                      className={`font-mono text-xs font-extrabold ${
                        isArm
                          ? "text-[#FCD34D]"
                          : isDark
                          ? "text-[#FCD34D] group-hover:text-white"
                          : "text-[#B91C1C] group-hover:text-[#7F1D1D]"
                      }`}
                    >
                      DECIPHER EVENT →
                    </span>
                  </div>
                </button>
              </RubberScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   3. CERTIFICATIONS — WANTED CREDENTIALS LINE
   Pulley-Rigged Pirate Clothesline Carousel (supports any number of certs!)
   Every poster is physically clamped by a wooden clothespin directly onto
   its continuous sagging top rigging rope — zero floating gap at any width!
   ========================================================= */
export function WantedCredentialsRopeSection({
  sectionId,
  isDark,
  eyebrow,
  title,
  subtitle,
  observationOn,
  armamentOn,
  onSelectCert,
  onHoverReadout,
  onActionBurst,
}: {
  sectionId: string;
  isDark: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  observationOn: boolean;
  armamentOn: boolean;
  onSelectCert: (cert: MockupCertificate) => void;
  onHoverReadout?: (text: string) => void;
  onActionBurst?: (
    el: Element | null,
    variant: "conqueror" | "armament" | "dawn" | "eclipse" | "observation"
  ) => void;
}) {
  const [copiedCert, setCopiedCert] = useState<string | null>(null);
  const [certFilter, setCertFilter] = useState<"All" | CertificateType>("All");
  const [viewMode, setViewMode] = useState<"carousel" | "all">("carousel");
  const [visibleCount, setVisibleCount] = useState(4);
  const [startIdx, setStartIdx] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  const filteredCerts =
    certFilter === "All"
      ? MOCKUP_CERTIFICATES
      : MOCKUP_CERTIFICATES.filter((c) => c.certType === certFilter);

  const total = filteredCerts.length;

  useEffect(() => {
    setStartIdx(0);
  }, [certFilter]);

  useEffect(() => {
    const syncCols = () => {
      const w = window.innerWidth;
      const next = w >= 1280 ? 4 : w >= 1024 ? 3 : w >= 640 ? 2 : 1;
      setVisibleCount(next);
    };
    syncCols();
    window.addEventListener("resize", syncCols);
    return () => window.removeEventListener("resize", syncCols);
  }, []);

  const maxStart = Math.max(0, total - visibleCount);
  const clampedStart = Math.min(startIdx, maxStart);

  useEffect(() => {
    if (startIdx > maxStart) {
      setStartIdx(maxStart);
    }
  }, [maxStart, startIdx]);

  const handlePrev = (el?: Element | null) => {
    setStartIdx((cur) => (cur <= 0 ? maxStart : cur - 1));
    if (el) fireGear5Pop(el, { sfxText: "PULL!!", silentText: true });
  };

  const handleNext = (el?: Element | null) => {
    setStartIdx((cur) => (cur >= maxStart ? 0 : cur + 1));
    if (el) fireGear5Pop(el, { sfxText: "HEAVE!!", silentText: true });
  };

  const rangeStart = clampedStart + 1;
  const rangeEnd = Math.min(total, clampedStart + visibleCount);

  const renderPosterSlot = (cert: MockupCertificate, idx: number, inCarousel: boolean) => {
    const tilt = idx % 2 === 0 ? "-rotate-[1.2deg]" : "rotate-[1.2deg]";
    const ropeOutline = isDark ? "#08050E" : "#1B1136";
    const ropeCore = isDark ? "#A855F7" : "#B45309";
    const ropeTwist = isDark ? "#E9DFFC" : "#FCD34D";

    return (
      <div
        key={cert.id}
        style={
          inCarousel
            ? { flex: `0 0 ${100 / visibleCount}%`, maxWidth: `${100 / visibleCount}%` }
            : undefined
        }
        className="g3-stack-item relative flex flex-col px-3 pt-[44px] pb-6"
      >
        {/* Continuous Sagging Pirate Rigging Rope Segment — meets neighbor seamlessly at y=18 & dips to clothespin spring at y=35! */}
        <svg
          viewBox="0 0 200 48"
          fill="none"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 left-0 z-10 h-[48px] w-full"
        >
          <path
            d="M 0 18 Q 50 24 100 35 Q 150 24 200 18"
            stroke={ropeOutline}
            strokeWidth="9"
            strokeLinecap="butt"
          />
          <path
            d="M 0 18 Q 50 24 100 35 Q 150 24 200 18"
            stroke={ropeCore}
            strokeWidth="5"
            strokeLinecap="butt"
          />
          <path
            d="M 0 18 Q 50 24 100 35 Q 150 24 200 18"
            stroke={ropeTwist}
            strokeWidth="2.4"
            strokeDasharray="6 6"
            strokeLinecap="round"
          />
        </svg>

        {/* Back Wooden Clothespin Peg (sits behind the rope) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-[16px] left-1/2 z-0 h-[32px] w-[16px] -translate-x-1/2 rounded-sm border-2 border-border-ink bg-[#B45309]"
        />

        {/* Wanted Poster Card + Front Clothespin Jaw anchored together so swinging pivots right on the rope! */}
        <div
          className={`g3-stack-item relative z-10 flex h-full flex-col origin-top ${tilt}`}
        >
          <div
            role="button"
            tabIndex={0}
            onMouseEnter={() => onHoverReadout?.(`CERT ID · ${cert.credentialId}`)}
            onMouseLeave={() => onHoverReadout?.("OBSERVATION · X-RAY INVERT")}
            onClick={(e) => {
              if (armamentOn) {
                fireArmamentClang(e.currentTarget, "VERIFIED · KOKA!");
              }
              onActionBurst?.(
                e.currentTarget,
                armamentOn ? "armament" : isDark ? "eclipse" : "dawn"
              );
              onSelectCert(cert);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectCert(cert);
              }
            }}
            className={`poster-swing gear-reactive-frame relative flex h-full w-full cursor-pointer flex-col justify-between overflow-visible rounded-xl border-[3px] p-5 pt-7 text-center transition-[transform,box-shadow,border-color,background-color] duration-300 ${
              armamentOn
                ? "haki-armament-surface"
                : observationOn
                ? "haki-observation-surface bg-surface"
                : "border-border-ink bg-surface shadow-[7px_8px_0_var(--color-shadow-cel)]"
            }`}
          >
            <ArmamentShineOverlay active={armamentOn} />

            {/* Front Wooden Clothespin Jaw clamping directly OVER the rope (y=35) & onto the poster's top edge! */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-[32px] left-1/2 z-30 flex h-[42px] w-[22px] -translate-x-1/2 flex-col items-center justify-between rounded-[4px] border-[2.5px] border-border-ink bg-gradient-to-b from-[#FCD34D] via-[#F59E0B] to-[#D97706] py-1 shadow-[2px_3px_0_var(--color-stroke-ink)]"
            >
              {/* Top clothespin pinch slot */}
              <span className="h-[2.5px] w-2.5 rounded-full bg-border-ink/70" />
              {/* Metal spring coil gripping the rope right at y=31 */}
              <span className="h-[7px] w-[14px] rounded-full border-2 border-border-ink bg-[#E2E8F0]" />
              {/* Lower wood grip clamping the Wanted poster */}
              <span className="h-[3px] w-3 rounded-full bg-[#92400E]/55" />
            </span>

            <div className="relative z-10">
              <div
                className={`font-display text-2xl font-extrabold tracking-[0.14em] ${
                  armamentOn ? "text-white" : "text-ink"
                }`}
              >
                WANTED
              </div>

              <div
                className={`mt-2 flex h-28 flex-col items-center justify-center rounded-lg border-2 p-3 ${
                  armamentOn
                    ? "border-[#A855F7]/55 bg-black/60"
                    : "border-border-ink bg-surface-alt"
                }`}
              >
                <ProjectOnePieceIcon
                  kind={cert.kind}
                  className="h-14 w-14"
                  isDark={isDark || armamentOn}
                />
                <span
                  className={`mt-1 rounded px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-white ${
                    cert.certType === "Hackathon Cert"
                      ? "bg-punch"
                      : cert.certType === "Recognition"
                      ? "bg-[#D97706]"
                      : "bg-accent"
                  }`}
                >
                  {cert.rank}
                </span>
              </div>

              <div
                className={`mt-2 font-mono text-[10px] font-extrabold tracking-[0.16em] ${
                  armamentOn ? "text-[#C4B5FD]" : "text-muted"
                }`}
              >
                {cert.certType.toUpperCase()} · {cert.year}
              </div>

              <h3
                className={`mt-1.5 font-display text-lg leading-snug font-extrabold uppercase ${
                  armamentOn ? "text-white" : "text-ink"
                }`}
              >
                {cert.title}
              </h3>
              <p
                className={`mt-1 text-xs font-semibold ${
                  armamentOn ? "text-white/75" : "text-muted"
                }`}
              >
                {cert.issuer}
              </p>

              {(armamentOn || observationOn) && (
                <div className="mt-3 space-y-1.5">
                  <div className="flex flex-wrap justify-center gap-1">
                    {cert.verifiedSkills.map((sk) => (
                      <span
                        key={sk}
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-extrabold ${
                          armamentOn
                            ? "bg-white/15 text-[#DDD6FE]"
                            : "border border-[#D91B7A] bg-[#D91B7A]/10 text-[#D91B7A]"
                        }`}
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                  {armamentOn && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        try {
                          navigator.clipboard?.writeText(cert.credentialId);
                        } catch {
                          // ignore
                        }
                        setCopiedCert(cert.id);
                        fireArmamentClang(e.currentTarget, "ID COPIED!");
                        window.setTimeout(() => setCopiedCert(null), 1500);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/60 bg-black/65 px-2 py-0.5 font-mono text-[9px] font-bold text-[#FCD34D]"
                    >
                      <ClipboardCheck className="h-3 w-3" />
                      {copiedCert === cert.id ? "ID COPIED!" : cert.credentialId}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div
              className={`relative z-10 mt-4 border-t-2 border-dashed pt-2.5 font-mono text-base font-extrabold tabular-nums ${
                armamentOn
                  ? "border-white/25 text-[#FCD34D]"
                  : "border-border-ink text-accent"
              }`}
            >
              {cert.bounty}-
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <section
      id={sectionId}
      className="relative border-t-[3px] border-border-ink bg-canvas py-18 sm:py-24"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-border-ink bg-surface px-3.5 py-1 font-mono text-xs font-extrabold text-punch">
                <Award className="h-3.5 w-3.5" />
                {eyebrow}
              </span>
              <h2 className="mt-3 font-display text-[36px] leading-[1.05] font-extrabold tracking-[-0.03em] text-ink sm:text-[50px]">
                {title}
              </h2>
              <p className="gear-scalable-copy mt-2 max-w-[52ch] text-sm font-medium text-muted">
                {subtitle}
              </p>
            </div>

            {/* Category Filter + Rigging Pulley Controls + Line/All View Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "All", label: `All (${MOCKUP_CERTIFICATES.length})` },
                  {
                    id: "Learning Cert",
                    label: `Learning (${MOCKUP_CERTIFICATES.filter((c) => c.certType === "Learning Cert").length})`,
                  },
                  {
                    id: "Hackathon Cert",
                    label: `Hackathons (${MOCKUP_CERTIFICATES.filter((c) => c.certType === "Hackathon Cert").length})`,
                  },
                  {
                    id: "Recognition",
                    label: `Recognition (${MOCKUP_CERTIFICATES.filter((c) => c.certType === "Recognition").length})`,
                  },
                ] as const
              ).map((tab) => {
                const active = certFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={(e) => {
                      setCertFilter(tab.id);
                      fireGear5Pop(e.currentTarget, {
                        sfxText: "SUUUUPER!!",
                        silentText: true,
                      });
                    }}
                    className={`rubber-pill rounded-full border-2 px-3 py-1 font-mono text-[11px] font-extrabold transition-colors ${
                      active
                        ? "border-border-ink bg-accent text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
                        : "border-border-ink bg-surface text-ink hover:bg-surface-alt"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}

              <span className="rounded-full border-2 border-border-ink bg-surface-alt px-3 py-1.5 font-mono text-[11px] font-extrabold text-ink tabular-nums">
                {viewMode === "carousel"
                  ? `SHOWING ${rangeStart}–${rangeEnd} OF ${total}`
                  : `ALL ${total} CREDENTIALS`}
              </span>

              <button
                type="button"
                onClick={(e) => {
                  setViewMode((m) => (m === "carousel" ? "all" : "carousel"));
                  fireGear5Pop(e.currentTarget, {
                    sfxText: viewMode === "carousel" ? "ALL HANDS!!" : "RIGGING LINE!",
                  });
                }}
                className="rubber-pill inline-flex items-center gap-1.5 rounded-xl border-2 border-border-ink bg-surface px-3 py-2 font-mono text-xs font-extrabold text-ink shadow-[3px_3px_0_var(--color-shadow-cel)] hover:bg-surface-alt"
              >
                {viewMode === "carousel" ? (
                  <>
                    <LayoutGrid className="h-3.5 w-3.5 text-accent" />
                    <span>Show All ({total})</span>
                  </>
                ) : (
                  <>
                    <Rows3 className="h-3.5 w-3.5 text-punch" />
                    <span>Rope Carousel</span>
                  </>
                )}
              </button>

              {viewMode === "carousel" && maxStart > 0 && (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => handlePrev(e.currentTarget)}
                    aria-label="Pull rigging line left to previous credentials"
                    className="rubber-pill grid h-10 w-10 place-items-center rounded-xl border-[2.5px] border-border-ink bg-surface text-ink shadow-[3px_3px_0_var(--color-shadow-cel)] hover:bg-accent hover:text-on-accent"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleNext(e.currentTarget)}
                    aria-label="Pull rigging line right to next credentials"
                    className="rubber-pill grid h-10 w-10 place-items-center rounded-xl border-[2.5px] border-border-ink bg-accent text-on-accent shadow-[3px_3px_0_var(--color-stroke-ink)] hover:opacity-95"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </RubberScrollReveal>

        {viewMode === "carousel" ? (
          <div
            className="relative mt-8 touch-pan-y"
            tabIndex={0}
            role="region"
            aria-roledescription="carousel"
            aria-label="Wanted Credentials Rigging Line"
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") {
                e.preventDefault();
                handlePrev();
              } else if (e.key === "ArrowRight") {
                e.preventDefault();
                handleNext();
              }
            }}
            onTouchStart={(e) => {
              touchStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartXRef.current === null) return;
              const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
              const dx = endX - touchStartXRef.current;
              touchStartXRef.current = null;
              if (Math.abs(dx) > 45) {
                if (dx < 0) handleNext();
                else handlePrev();
              }
            }}
          >
            {/* Left & Right Ship-Mast Brass Pulley Anchor Knots pinned at exact rope edge height (y=26px = py-2 8px + rope 18px) */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[16px] -left-2 z-30 flex h-5 w-5 items-center justify-center rounded-full border-[2.5px] border-border-ink bg-[#F59E0B] shadow-[2px_2px_0_var(--color-stroke-ink)]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-border-ink" />
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[16px] -right-2 z-30 flex h-5 w-5 items-center justify-center rounded-full border-[2.5px] border-border-ink bg-[#F59E0B] shadow-[2px_2px_0_var(--color-stroke-ink)]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-border-ink" />
            </span>

            {/* Horizontal Clip Viewport — overflow-x-clip keeps vertical overflow visible for Gear 3 Balloon Hover! */}
            <div className="overflow-x-clip py-2">
              <div
                className="flex transition-transform duration-500 ease-[var(--ease-out)]"
                style={{
                  transform: `translate3d(-${(clampedStart * 100) / visibleCount}%, 0, 0)`,
                }}
              >
                {filteredCerts.map((cert, idx) =>
                  renderPosterSlot(cert, idx, true)
                )}
              </div>
            </div>

            {/* Interactive Rigging Line Position Dots */}
            {maxStart > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {Array.from({ length: maxStart + 1 }, (_, pageIdx) => {
                  const active = pageIdx === clampedStart;
                  return (
                    <button
                      key={pageIdx}
                      type="button"
                      onClick={() => setStartIdx(pageIdx)}
                      aria-label={`Slide rigging line to credential ${pageIdx + 1}`}
                      aria-current={active ? "true" : undefined}
                      className={`h-2.5 rounded-full border-2 border-border-ink transition-[width,background-color] duration-200 ${
                        active
                          ? "w-8 bg-accent"
                          : "w-2.5 bg-surface-alt hover:bg-punch/50"
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* Multi-Row Connected Clothesline Grid View (Every row has its own continuous connected top rope!) */
          <div className="mt-8 grid grid-cols-1 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredCerts.map((cert, idx) =>
              renderPosterSlot(cert, idx, false)
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/* =========================================================
   4. PLANNED ROADMAP — VERIFIED VOYAGE STAMPS (Mockup 3 Style Retained!)
   ========================================================= */
export function VoyageStampsTodoSection({
  sectionId,
  eyebrow,
  title,
  subtitle,
  mode = "stamp",
  observationOn,
  armamentOn = false,
  onHoverReadout,
}: {
  sectionId: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  mode?: "stamp" | "vote";
  observationOn: boolean;
  armamentOn?: boolean;
  onHoverReadout?: (text: string) => void;
}) {
  const [filter, setFilter] = useState<"All" | "Certification" | "Project" | "Activity">("All");
  const [stampedDone, setStampedDone] = useState<Record<string, boolean>>({});
  const [votes, setVotes] = useState<Record<string, number>>(() =>
    Object.fromEntries(MOCKUP_PLANNED_TODOS.map((t) => [t.id, t.initialVotes]))
  );
  const [votedIds, setVotedIds] = useState<Record<string, boolean>>({});

  const visibleItems =
    filter === "All"
      ? MOCKUP_PLANNED_TODOS
      : MOCKUP_PLANNED_TODOS.filter((item) => item.category === filter);

  const completedCount = Object.values(stampedDone).filter(Boolean).length;

  return (
    <section
      id={sectionId}
      className="border-y-[3px] border-border-ink bg-surface-alt/70 py-18 sm:py-24"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-border-ink bg-surface px-3.5 py-1 font-mono text-xs font-extrabold text-punch">
                <Stamp className="h-3.5 w-3.5" />
                {eyebrow}
              </span>
              <h2 className="mt-3 font-display text-[36px] leading-[1.05] font-extrabold tracking-[-0.03em] text-ink sm:text-[50px]">
                {title}
              </h2>
              <p className="gear-scalable-copy mt-2 max-w-[54ch] text-sm font-medium text-muted sm:text-base">
                {subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(["All", "Certification", "Project", "Activity"] as const).map((cat) => {
                const active = filter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={(e) => {
                      setFilter(cat);
                      fireGear5Pop(e.currentTarget, { sfxText: "SANTORYU!!" });
                    }}
                    className={`rubber-pill rounded-full border-2 px-3.5 py-1.5 font-mono text-xs font-extrabold transition-colors ${
                      active
                        ? "border-border-ink bg-accent text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
                        : "border-border-ink bg-surface text-ink hover:bg-surface-alt"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>
        </RubberScrollReveal>

        <RubberScrollReveal direction="pop" delayMs={80}>
          <div
            className={`gear-reactive-frame relative mt-9 overflow-hidden rounded-[26px] border-[3.5px] border-border-ink bg-surface shadow-[10px_11px_0_var(--color-shadow-cel)] ${
              armamentOn ? "haki-armament-surface" : ""
            }`}
          >
            <ArmamentShineOverlay active={armamentOn} />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 left-1/2 hidden w-4 -translate-x-1/2 border-x-2 border-dashed border-border-subtle bg-surface-alt/90 lg:block"
            />

            <div
              className={`relative z-10 flex flex-wrap items-center justify-between gap-2 border-b-[2.5px] border-border-ink px-6 py-3.5 font-mono text-xs font-extrabold ${
                armamentOn ? "bg-black/60 text-white" : "bg-surface-alt text-ink"
              }`}
            >
              <span>CAPTAIN&apos;S NEXT QUESTS · VOYAGE STAMPS ROADMAP</span>
              <span className="text-accent tabular-nums">
                {mode === "vote"
                  ? "CLICK ANY STAMP TO UPVOTE WHAT SHIPS NEXT"
                  : `${completedCount}/${MOCKUP_PLANNED_TODOS.length} QUESTS STAMPED CLEARED`}
              </span>
            </div>

            <div className="relative z-10 grid grid-cols-1 divide-y-2 divide-dashed divide-border-subtle lg:grid-cols-2 lg:divide-y-0">
              {visibleItems.map((todo, idx) => {
                const isDone = !!stampedDone[todo.id];
                const isVoted = !!votedIds[todo.id];
                const rot = idx % 2 === 0 ? "-rotate-6" : "rotate-6";

                return (
                  <button
                    key={todo.id}
                    type="button"
                    onMouseEnter={() =>
                      onHoverReadout?.(`QUEST · ${todo.progressPct}% · Target ${todo.targetWindow}`)
                    }
                    onMouseLeave={() => onHoverReadout?.("OBSERVATION · X-RAY INVERT")}
                    onClick={(e) => {
                      if (mode === "vote") {
                        setVotedIds((prev) => {
                          const next = !prev[todo.id];
                          setVotes((v) => ({
                            ...v,
                            [todo.id]: (v[todo.id] ?? todo.initialVotes) + (next ? 1 : -1),
                          }));
                          return { ...prev, [todo.id]: next };
                        });
                      } else {
                        setStampedDone((prev) => ({ ...prev, [todo.id]: !prev[todo.id] }));
                      }
                      fireGear5Pop(e.currentTarget, {
                        sfxText: isDone ? "GOMU GOMU NO!" : "SUUUUPER!!",
                        withBurst: true,
                        intensity: "soft",
                      });
                    }}
                    className={`logbook-row group relative flex items-center justify-between gap-5 border-border-subtle p-6 text-left transition-colors sm:p-7 ${
                      armamentOn ? "hover:bg-white/5" : "hover:bg-surface-alt/65"
                    } ${idx < visibleItems.length - 2 ? "lg:border-b-2 lg:border-dashed" : ""}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-extrabold">
                        <span className="rounded-md border border-border-ink bg-surface-alt px-2 py-0.5 uppercase text-accent">
                          {todo.category}
                        </span>
                        <span className={armamentOn ? "text-[#C4B5FD]" : "text-muted"}>
                          {todo.targetWindow}
                        </span>
                        <span>·</span>
                        <span className="text-punch">{todo.status}</span>
                      </div>

                      <h3
                        className={`mt-2 font-display text-lg font-extrabold sm:text-xl ${
                          isDone
                            ? "text-muted line-through"
                            : armamentOn
                            ? "text-white"
                            : "text-ink"
                        }`}
                      >
                        {todo.title}
                      </h3>
                      <p
                        className={`mt-1.5 text-xs leading-relaxed sm:text-sm ${
                          armamentOn ? "text-white/75" : "text-muted"
                        }`}
                      >
                        {todo.note}
                      </p>

                      <div className="mt-3 flex items-center gap-2.5">
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full border border-border-ink bg-surface-alt">
                          <div
                            className="h-full w-full origin-left rounded-full bg-accent transition-transform duration-300"
                            style={{ transform: `scaleX(${(isDone ? 100 : todo.progressPct) / 100})` }}
                          />
                        </div>
                        <span
                          className={`font-mono text-[10px] font-extrabold tabular-nums ${
                            armamentOn ? "text-[#FCD34D]" : "text-ink"
                          }`}
                        >
                          {isDone ? "100%" : `${todo.progressPct}%`}
                        </span>
                      </div>

                      {observationOn && (
                        <div className="mt-2 font-mono text-[10px] font-extrabold text-[#D91B7A]">
                          X-RAY: Click to {mode === "vote" ? "upvote priority" : "slam voyage stamp"}
                        </div>
                      )}
                    </div>

                    <div
                      className={`relative flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border-[3px] border-dashed p-2 text-center transition-transform duration-300 ${rot} ${
                        mode === "vote"
                          ? isVoted
                            ? "animate-g5-boing border-[#DC2626] bg-[#DC2626]/12 text-[#DC2626]"
                            : "border-accent bg-surface-alt text-accent group-hover:scale-105"
                          : isDone
                          ? "animate-g5-boing border-[var(--color-feedback-succ)] bg-[var(--color-feedback-succ)]/12 text-[var(--color-feedback-succ)]"
                          : "border-accent bg-surface-alt text-accent group-hover:scale-105"
                      }`}
                    >
                      {mode === "vote" ? (
                        <>
                          <ThumbsUp className="h-5 w-5" />
                          <span className="mt-0.5 font-mono text-xs font-extrabold tabular-nums">
                            +{votes[todo.id] ?? todo.initialVotes}
                          </span>
                          <span className="font-mono text-[8px] font-extrabold uppercase">
                            {isVoted ? "VOTED!!" : "VOTE NEXT"}
                          </span>
                        </>
                      ) : (
                        <>
                          {isDone ? (
                            <CheckCircle2 className="h-6 w-6" />
                          ) : (
                            <BadgeCheck className="h-6 w-6" />
                          )}
                          <span className="mt-0.5 font-mono text-[9px] leading-tight font-extrabold uppercase">
                            {isDone ? "CLEARED!!" : todo.stampText}
                          </span>
                          <span className="font-mono text-[8px] font-bold opacity-80">
                            {todo.targetWindow}
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </RubberScrollReveal>
      </div>
    </section>
  );
}
