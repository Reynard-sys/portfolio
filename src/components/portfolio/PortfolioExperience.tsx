"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Gamepad2, Github, Linkedin, Menu, X } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { DevilFruitThemeSwitch } from "@/components/DevilFruitThemeSwitch";
import { StrawHatJollyRoger } from "@/components/portfolio/OnePieceArt";
import {
  ArmamentShineOverlay,
  ConquerorImpactOverlay,
  GlobalObservationCursor,
} from "@/components/portfolio/HakiEffects";
import { useDominion, type DominionWave } from "./useDominion";
import { GrandLineArcade } from "./GrandLineArcade";
import { CommentsSection } from "./CommentsSection";
import { GoingMerryNakamaSection } from "./GoingMerryNakamaSection";
import { HeroPortraitFrame } from "@/components/portfolio/HeroPortraitFrame";
import { useReliefTilt } from "@/components/portfolio/useReliefTilt";
import { HeroSeaStage } from "@/components/portfolio/HeroSeaStage";
import {
  ElasticHeroWords,
  Gear5ScrollStage,
  chapterProbe,
} from "@/components/portfolio/RubberScroll";
import {
  PORTFOLIO_GEARS,
  PORTFOLIO_NOW_STATUS,
  type GearLevel,
  type HakiKind,
  type PortfolioEvent,
  type PortfolioProject,
} from "@/components/portfolio/portfolioData";
import {
  BountyBoardProjectsSection,
  DispatchDeskContactSection,
  LogbookExperienceSection,
  MarineWarrantsCertsSection,
  PoneglyphEventsSection,
} from "@/components/portfolio/RedesignedSections";
import {
  Gear5HeaderControl,
} from "@/components/portfolio/V4InteractiveWidgets";
import { V4DetailModals } from "@/components/portfolio/V4DetailModals";
import { V6SeaChartSection } from "@/components/portfolio/V6SeaChartSection";
import { V6UnifiedHorizonSection } from "@/components/portfolio/V6UnifiedHorizonSection";
import {
  fireGear5Pop,
  scrollToSection,
} from "@/components/portfolio/sakugaHelpers";
import {
  getAudioPlaybackState,
  stopAllSiteAudio,
  subscribeAudioPlaybackState,
  syncSiteAudio,
  unlockSiteAudio,
  type AudioPlaybackState,
} from "@/lib/siteAudio";
import type { HakiActivation } from "@/lib/hakiActivationEffects";
import { GEAR_ACTIVATION_DURATIONS } from "@/lib/gearActivationEffects";
import type { SakugaButtonElement } from "@/types/sakuga";
import { IntroExperienceHost } from "@/components/intro/IntroExperienceHost";
import {
  Gear5CompanionHeaderToggle,
  Gear5CompanionHost,
} from "@/components/gear5-companion/Gear5CompanionHost";

const CHAPTERS = [
  { id: "gl-top", label: "Hero", short: "01 · Hero" },
  { id: "gl-projects", label: "Bounty Board", short: "02 · Projects" },
  { id: "gl-arcade", label: "Grand Line Arcade", short: "02+ · Arcade" },
  { id: "gl-experience", label: "Captain's Logbook", short: "03 · Experience" },
  { id: "gl-events", label: "Road Poneglyphs", short: "04 · Events" },
  { id: "gl-certs", label: "Treasure Vault", short: "05 · Certs" },
  { id: "gl-seachart", label: "Voyage Sea Chart", short: "06 · Sea Chart" },
  { id: "gl-bounties", label: "Bounty Goals", short: "07 · Bounties" },
  { id: "gl-comments", label: "Comments for Me", short: "08 · Comments" },
  { id: "gl-contact", label: "Dispatch Desk", short: "09 · Contact" },
  { id: "gl-nakama", label: "Sail With Nakama", short: "10 · Nakama" },
];

const NAV_LINKS = [
  { id: "gl-projects", label: "Projects" },
  { id: "gl-experience", label: "Experience" },
  { id: "gl-events", label: "Events" },
  { id: "gl-certs", label: "Certs" },
  { id: "gl-seachart", label: "Sea Chart" },
  { id: "gl-comments", label: "Comments" },
  { id: "gl-contact", label: "Contact" },
  { id: "gl-nakama", label: "Nakama" },
];

export function PortfolioExperience() {
  const { theme } = useTheme();
  const isDark = theme === "blackbeard";

  const heroBtnRef = useRef<SakugaButtonElement | null>(null);

  const [gearMode, setGearMode] = useState<GearLevel>(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [gearBurst, setGearBurst] = useState<{ level: GearLevel; duration: number } | null>(null);
  const [drumSound, setDrumSound] = useState(true);
  const [companionEnabled, setCompanionEnabled] = useState(false);
  const [audioPlaybackState, setAudioPlaybackState] =
    useState<AudioPlaybackState>("waiting-gesture");

  useEffect(() => {
    const unsubscribe = subscribeAudioPlaybackState(setAudioPlaybackState);
    return () => {
      unsubscribe();
      stopAllSiteAudio();
    };
  }, []);

  useEffect(() => {
    syncSiteAudio(gearMode === 5 ? "drums" : "lofi", drumSound);
  }, [gearMode, drumSound]);

  const handleToggleSiteSound = () => {
    const targetMode = gearMode === 5 ? "drums" : "lofi";
    // If audio is enabled but still waiting on browser autoplay gesture unlock,
    // clicking the audio toggle should start music right away instead of muting it.
    if (drumSound && getAudioPlaybackState() === "waiting-gesture") {
      unlockSiteAudio();
      syncSiteAudio(targetMode, true);
      return;
    }

    setDrumSound((prev) => {
      const next = !prev;
      if (next) {
        unlockSiteAudio();
      }
      syncSiteAudio(targetMode, next);
      return next;
    });
  };

  const [activeHaki, setActiveHaki] = useState<HakiKind | null>(null);
  const [hakiReady, setHakiReady] = useState(true);
  const [wave, setWave] = useState<DominionWave | null>(null);
  const [obsBurstKey, setObsBurstKey] = useState(0);
  const [hoverReadout, setHoverReadout] = useState("OBSERVATION · X-RAY INVERT");

  const [impact, setImpact] = useState<{
    tick: number;
    label: string;
    variant:
    | HakiActivation
    | "gear5-impact"
    | "armament"
    | "observation"
    | "gear2"
    | "gear3"
    | "gear4"
    | "dawn"
    | "eclipse";
  }>({ tick: 0, label: "", variant: "dawn" });

  const [selectedProject, setSelectedProject] = useState<PortfolioProject | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<PortfolioEvent | null>(null);

  // Another impact (e.g. a Gear change) can interrupt the cut before its reveal.
  const revealed = hakiReady || (impact.variant !== "pulse" && impact.variant !== "ink");
  const observationOn = revealed && activeHaki === "observation";
  const armamentOn = revealed && activeHaki === "armament";
  useReliefTilt(gearMode === 0 && activeHaki === null);
  const conquerorOn = activeHaki === "conqueror";
  const { fieldRef, trailRef } = useDominion(conquerorOn, wave);

  // Haki details and Gear Third typography can resize cards above the reader.
  const chapterAnchor = useRef<{ section: HTMLElement; top: number } | null>(null);
  const rememberChapter = useCallback(() => {
    chapterAnchor.current = null;
    const probe = chapterProbe();
    for (let i = CHAPTERS.length - 1; i > 0; i--) {
      const section = document.getElementById(CHAPTERS[i].id);
      if (!section) continue;
      const top = section.getBoundingClientRect().top;
      if (top <= probe) {
        chapterAnchor.current = { section, top };
        break;
      }
    }
  }, []);

  const revealHaki = useCallback(() => {
    rememberChapter();
    setHakiReady(true);
  }, [rememberChapter]);

  useLayoutEffect(() => {
    const anchor = chapterAnchor.current;
    if (!anchor) return;
    chapterAnchor.current = null;
    const delta = Math.round(anchor.section.getBoundingClientRect().top) - Math.round(anchor.top);
    if (delta) window.scrollBy({ top: delta, behavior: "instant" });
  }, [activeHaki, revealed, gearMode]);

  const triggerImpact = (
    el: Element | null,
    variant:
      | "armament"
      | "observation"
      | "gear2"
      | "gear4"
      | "dawn"
      | "eclipse" = isDark ? "eclipse" : "dawn",
    label = ""
  ) => {
    setImpact((prev) => ({ tick: prev.tick + 1, label, variant }));
    fireGear5Pop(el, {
      sfxText: label || (isDark ? "ZEHAHAHA!!" : "GOMU GOMU NO!"),
      withBurst: true,
      withDonut: true,
      intensity: "soft",
      silentText: Boolean(label),
    });
  };

  const releaseWave = (el: Element | null) => {
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cardEl = el.closest("[data-dominion]");
    const card = Boolean(cardEl) && cardEl?.getAttribute("data-dominion") !== "poster";
    const source = card ? cardEl : document.querySelector("[data-dominion-portrait]");
    const rect = source?.getBoundingClientRect();
    const y = rect && rect.top + rect.height * (card ? 0.5 : 0.22);
    const visible = y !== undefined && y > 76 && y < innerHeight;
    setWave({
      x: visible && rect ? rect.left + rect.width / 2 : innerWidth / 2,
      y: visible ? y : innerHeight / 2,
      card,
    });
  };

  const handleSelectHaki = (next: HakiKind | null, el: Element | null) => {
    rememberChapter();
    setActiveHaki(next);
    if (next === "conqueror") releaseWave(el);
    else setWave(null);

    if (next === "observation") setObsBurstKey((key) => key + 1);
    const animate =
      (next === "observation" || next === "armament") &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setHakiReady(!animate);
    if (animate) {
      setImpact((prev) => ({
        tick: prev.tick + 1,
        label: "",
        variant: next === "observation" ? "pulse" : "ink",
      }));
    } else if (
      next === "conqueror" ||
      impact.variant === "ink" || impact.variant === "pulse" ||
      impact.variant === "armament" || impact.variant === "observation"
    ) {
      setImpact({ tick: 0, label: "", variant: isDark ? "eclipse" : "dawn" });
    }
  };

  const handleShiftGear = (next: GearLevel, el: Element | null) => {
    // Unlock AudioContext on this exact click gesture and begin the seamless
    // crossfade between calm Lofi BGM <-> Drums of Liberation immediately!
    if (drumSound) {
      unlockSiteAudio();
    }
    syncSiteAudio(next === 5 ? "drums" : "lofi", drumSound);
    if (next !== gearMode) rememberChapter();
    setGearMode(next);
    setGearBurst(
      next === 2 || next === 3 || next === 4
        ? { level: next, duration: GEAR_ACTIVATION_DURATIONS[`gear${next}`] }
        : null
    );
    const spec = PORTFOLIO_GEARS.find((g) => g.level === next);
    if (next === 2) {
      setImpact((prev) => ({
        tick: prev.tick + 1,
        label: "GEAR SECOND!",
        variant: "gear2",
      }));
    } else if (next === 3) {
      setImpact((prev) => ({
        tick: prev.tick + 1,
        label: "GEAR THIRD!",
        variant: "gear3",
      }));
    } else if (next === 4) {
      setImpact((prev) => ({
        tick: prev.tick + 1,
        label: "GEAR FOURTH!",
        variant: "gear4",
      }));
    } else if (next === 5) {
      setImpact((prev) => ({
        tick: prev.tick + 1,
        label: "GEAR FIFTH!",
        variant: "gear5-impact",
      }));
    }
    fireGear5Pop(el, {
      sfxText: spec?.callout ?? "GOMU GOMU NO!",
      withBurst: next !== 0,
      withDonut: next >= 3,
      intensity: next === 5 || next === 4 ? "loud" : "soft",
      silentText: next === 2 || next === 3 || next === 4 || next === 5,
    });
  };

  const goToArcade = () => {
    scrollToSection("gl-arcade", gearMode);
    document.getElementById("arcade-title")?.focus({ preventScroll: true });
  };

  const headlineWords = ["FULL-STACK", "&", "AI", "SYSTEMS", "ENGINEER."];

  return (
    <Gear5ScrollStage
      gearMode={gearMode}
      gearBurst={gearBurst}
      onSelectGear={handleShiftGear}
      activeHaki={activeHaki}
      onSelectHaki={handleSelectHaki}
      drumSound={drumSound && audioPlaybackState !== "waiting-gesture"}
      onToggleDrumSound={handleToggleSiteSound}
      companionEnabled={companionEnabled}
      onToggleCompanion={() => setCompanionEnabled((prev) => !prev)}
      chapters={CHAPTERS}
    >
      {conquerorOn && (
        <>
          <canvas ref={fieldRef} aria-hidden="true" className="dominion-field" />
          <canvas ref={trailRef} aria-hidden="true" className="dominion-trail" />
        </>
      )}
      <ConquerorImpactOverlay
        tick={impact.tick}
        label={impact.label}
        variant={impact.variant}
        onHakiReveal={revealHaki}
      />
      <GlobalObservationCursor active={observationOn} readout={hoverReadout} />
      <IntroExperienceHost
        soundOn={drumSound}
        audioState={audioPlaybackState}
        onToggleSound={handleToggleSiteSound}
      />

      {/* CLEAN MASTHEAD NAVBAR */}
      <header className="sticky top-0 z-40 border-b-[3px] border-border-ink bg-canvas">
        <div className="mx-auto flex h-[72px] max-w-[1360px] items-center justify-between gap-2 px-3 min-[410px]:gap-3 min-[410px]:px-4 sm:px-6 lg:px-8">
          <a
            href="#gl-top"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("gl-top", gearMode);
            }}
            className="flex min-h-11 min-w-11 shrink-0 items-center gap-2 min-[410px]:gap-3"
            aria-label="Reynard Rabanal, home"
          >
            <span className="grid h-10 w-10 -rotate-3 place-items-center rounded-xl border-[2.5px] border-border-ink bg-surface shadow-[3px_3px_0_var(--color-shadow-cel)]">
              <StrawHatJollyRoger className="h-8 w-8" isDark={isDark} />
            </span>
            <span className="hidden font-display text-sm font-extrabold tracking-tight text-ink min-[360px]:inline sm:text-lg">
              REYNARD RABANAL
            </span>
          </a>

          <nav aria-label="Portfolio sections" className="hidden items-center gap-3 xl:flex">
            {NAV_LINKS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.id, gearMode);
                }}
                className="whitespace-nowrap font-display text-xs font-extrabold uppercase tracking-wider text-ink transition hover:text-accent"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <a
              href="#gl-arcade"
              aria-label="Play games at the Grand Line Arcade"
              title="Grand Line Arcade"
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                goToArcade();
              }}
              className="rubber-pill hidden min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border-2 border-border-ink bg-accent px-2.5 font-display text-xs font-extrabold text-on-accent shadow-[2px_2px_0_var(--color-shadow-cel)] hover:-translate-y-0.5 max-xl:min-h-11 md:inline-flex"
            >
              <Gamepad2 className="size-4" />
              <span className="xl:max-[90rem]:hidden">Arcade</span>
            </a>

            <div className="hidden items-center gap-2 md:flex">
              <Gear5HeaderControl
                gearMode={gearMode}
                soundOn={drumSound}
                audioState={audioPlaybackState}
                onToggleGear5={(el) => handleShiftGear(gearMode === 5 ? 0 : 5, el)}
                onToggleSound={handleToggleSiteSound}
              />

              <Gear5CompanionHeaderToggle
                enabled={companionEnabled}
                onToggle={() => setCompanionEnabled((prev) => !prev)}
              />
            </div>

            <DevilFruitThemeSwitch className="max-xl:h-11" />

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav"
              className="grid h-11 w-11 cursor-pointer place-items-center rounded-xl border-2 border-border-ink bg-surface text-ink xl:hidden"
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Overlays the page, so closing it never shifts the section being scrolled to. */}
        {mobileNavOpen ? (
          <nav
            id="mobile-nav"
            aria-label="Mobile navigation"
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-75px)] overflow-y-auto border-y-[3px] border-border-ink bg-canvas px-3 py-3 min-[410px]:px-4 sm:px-6 lg:px-8 xl:hidden"
          >
            <div className="grid grid-cols-2 gap-x-3 sm:grid-cols-3">
              {[NAV_LINKS[0], { id: "gl-arcade", label: "Arcade" }, ...NAV_LINKS.slice(1)].map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setMobileNavOpen(false);
                    if (item.id === "gl-arcade") goToArcade();
                    else scrollToSection(item.id, gearMode);
                  }}
                  className="flex min-h-11 items-center px-2 font-display text-sm font-extrabold uppercase tracking-wider text-ink hover:text-accent"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-3 border-t-2 border-border-subtle pt-4 pb-2 md:hidden">
              <Gear5HeaderControl
                labelled
                gearMode={gearMode}
                soundOn={drumSound}
                audioState={audioPlaybackState}
                onToggleGear5={(el) => handleShiftGear(gearMode === 5 ? 0 : 5, el)}
                onToggleSound={handleToggleSiteSound}
              />
              <Gear5CompanionHeaderToggle
                labelled
                enabled={companionEnabled}
                onToggle={() => setCompanionEnabled((prev) => !prev)}
              />
            </div>
          </nav>
        ) : null}
      </header>

      <main id="main-content">
        {/* SECTION 01 · SHONEN DOUBLE-SPREAD HERO (Clean canvas, no chips above headline) */}
        <section
          id="gl-top"
          className="hero-sea relative isolate overflow-hidden border-b-[3px] border-border-ink pt-8 pb-[330px] sm:pt-10 lg:min-h-[calc(100svh-75px)] lg:pb-10"
        >
          <HeroSeaStage isDark={isDark} />
          <div className="voyage-content relative z-10 mx-auto grid max-w-[1360px] grid-cols-1 items-start gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div
              data-dominion=""
              className={`manga-panel-skew gear-reactive-frame relative flex flex-col justify-between rounded-xl p-6 sm:p-9 lg:col-span-7 lg:mb-[clamp(300px,40svh,460px)] ${armamentOn ? "haki-armament-surface" : ""
                }`}
            >
              <ArmamentShineOverlay active={armamentOn} variant="hero" />

              <div className="relative z-10">
                <ElasticHeroWords
                  words={headlineWords}
                  highlightWords={["FULL-STACK", "AI"]}
                  onHighlightPop={(el) =>
                    fireGear5Pop(el, { sfxText: "SANTORYU!!", withDonut: true })
                  }
                  highlightClassName={
                    armamentOn
                      ? "-rotate-1 rounded-xl border-[3px] border-[#FBBF24] bg-black/75 px-3 text-[#FDE047] shadow-[6px_6px_0_#A855F7]"
                      : "-rotate-1 rounded-xl border-[3px] border-border-ink bg-surface-alt px-3 text-accent shadow-[6px_6px_0_var(--color-shadow-cel)]"
                  }
                  className={`flex flex-wrap gap-x-3.5 gap-y-2 font-display text-[40px] leading-[0.98] font-extrabold tracking-[-0.04em] uppercase sm:text-[54px] lg:text-[64px] ${armamentOn
                    ? "text-white drop-shadow-[0_2px_12px_rgba(251,191,36,0.32)]"
                    : "text-ink"
                    }`}
                />

                <p
                  className={`gear-scalable-copy mt-5 max-w-[50ch] text-base leading-relaxed font-medium sm:text-lg ${armamentOn ? "text-white/85" : "text-muted"
                    }`}
                >
                  I&apos;m{" "}
                  <strong className={armamentOn ? "text-[#FDE047]" : "text-ink"}>
                    Reynard John Rabanal
                  </strong>
                  , a software engineer, agentic developer, and AI enthusiast based in Manila. I design and build fast web apps, applied AI tools, and reliable products made for real-world use.
                </p>
              </div>

              <div className="relative z-10 mt-8 flex flex-wrap items-center gap-3.5">
                <sakuga-button
                  ref={heroBtnRef}
                  onClick={() => {
                    heroBtnRef.current?.done(1.4);
                    scrollToSection("gl-projects", gearMode);
                  }}
                >
                  View Projects
                </sakuga-button>

                <a
                  href="#gl-contact"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection("gl-contact", gearMode);
                  }}
                  className="rubber-pill inline-flex items-center gap-2 rounded-xl border-[2.5px] border-border-ink bg-accent px-4 py-2.5 font-mono text-xs font-extrabold text-on-accent shadow-[4px_4px_0_var(--color-shadow-cel)]"
                >
                  Contact
                </a>

                <a
                  href={PORTFOLIO_NOW_STATUS.github}
                  target="_blank"
                  rel="noreferrer"
                  className="rubber-pill inline-flex items-center gap-2 rounded-xl border-[2.5px] border-border-ink bg-surface px-4 py-2.5 font-mono text-xs font-extrabold text-ink shadow-[4px_4px_0_var(--color-shadow-cel)] hover:bg-accent hover:text-on-accent"
                >
                  <Github className="h-4 w-4" />
                  GitHub
                </a>

                <a
                  href={PORTFOLIO_NOW_STATUS.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  className="rubber-pill inline-flex items-center gap-2 rounded-xl border-[2.5px] border-border-ink bg-surface-alt px-4 py-2.5 font-mono text-xs font-extrabold text-ink shadow-[4px_4px_0_var(--color-shadow-cel)] hover:bg-accent hover:text-on-accent"
                >
                  <Linkedin className="h-4 w-4" />
                  LinkedIn
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div
                data-relief-tilt={observationOn ? undefined : ""}
                className="mx-auto max-w-[395px]"
              >
                <HeroPortraitFrame
                  isDark={isDark}
                  drumsOn={gearMode === 5}
                  armamentOn={armamentOn}
                  observationOn={observationOn}
                  onReleaseHaki={conquerorOn ? releaseWave : undefined}
                />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 02 · TAVERN / MARINE BOUNTY CORKBOARD (Pinned Projects) */}
        <BountyBoardProjectsSection
          sectionId="gl-projects"
          isDark={isDark}
          observationOn={observationOn}
          armamentOn={armamentOn}
          obsBurstKey={obsBurstKey}
          onSelectProject={setSelectedProject}
          onHoverReadout={setHoverReadout}
          onActionBurst={conquerorOn ? releaseWave : triggerImpact}
        />

        <GrandLineArcade isDark={isDark} onHoverReadout={setHoverReadout} />

        {/* SECTION 03 · CAPTAIN'S OPEN LOGBOOK (About, Experience & Tech Stack) */}
        <LogbookExperienceSection
          sectionId="gl-experience"
          isDark={isDark}
          gearMode={gearMode}
          soundOn={drumSound}
          armamentOn={armamentOn}
          observationOn={observationOn}
          obsBurstKey={obsBurstKey}
        />

        {/* SECTION 04 · CARVED ROAD PONEGLYPHS (Hackathons & Community) */}
        <PoneglyphEventsSection
          sectionId="gl-events"
          isDark={isDark}
          gearMode={gearMode}
          armamentOn={armamentOn}
          observationOn={observationOn}
          obsBurstKey={obsBurstKey}
          onSelectEvent={setSelectedEvent}
          onHoverReadout={setHoverReadout}
          onActionBurst={conquerorOn ? releaseWave : triggerImpact}
        />

        {/* SECTION 05 · 3D TREASURE CHEST (Certificates) */}
        <MarineWarrantsCertsSection
          sectionId="gl-certs"
          isDark={isDark}
          armamentOn={armamentOn}
          observationOn={observationOn}
          onHoverReadout={setHoverReadout}
          onActionBurst={conquerorOn ? releaseWave : triggerImpact}
        />

        {/* SECTION 06 · FULL-PAGE STICKY DEEP-OCEAN SEA CHART (Island Hopping) */}
        <V6SeaChartSection
          sectionId="gl-seachart"
          isDark={isDark}
          armamentOn={armamentOn}
          observationOn={observationOn}
          onHoverReadout={setHoverReadout}
        />

        {/* SECTION 07 · UNCLAIMED BOUNTY BOARD (Suggest to Raise Bounty!) */}
        <V6UnifiedHorizonSection
          bountySectionId="gl-bounties"
          isDark={isDark}
          armamentOn={armamentOn}
          observationOn={observationOn}
          obsBurstKey={obsBurstKey}
          gearMode={gearMode}
          onHoverReadout={setHoverReadout}
        />

        {/* SECTION 08 · COMMENTS FOR ME (Notes on the Knock-Up Stream) */}
        <CommentsSection sectionId="gl-comments" isDark={isDark} onHoverReadout={setHoverReadout} />

        {/* SECTION 09 · DEN DEN MUSHI DISPATCH DESK (Contact) */}
        <DispatchDeskContactSection
          sectionId="gl-contact"
          isDark={isDark}
          drumsOn={gearMode === 5}
          armamentOn={armamentOn}
          observationOn={observationOn}
          obsBurstKey={obsBurstKey}
          onImpact={(el, lbl) => triggerImpact(el, isDark ? "eclipse" : "dawn", lbl)}
        />

        {/* SECTION 10 · GOING MERRY AMPHITHEATER (Friends Portfolio Showcase) */}
        <GoingMerryNakamaSection
          sectionId="gl-nakama"
          isDark={isDark}
          armamentOn={armamentOn}
          observationOn={observationOn}
          onHoverReadout={setHoverReadout}
        />
      </main>

      <footer className="border-t-[3px] border-border-ink bg-canvas pt-10 pb-24 xl:pb-10">
        <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-4 px-4 text-sm text-muted sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p className="font-display font-extrabold text-ink">
            Reynard John B. Rabanal · Manila, PH
          </p>
          <div className="flex flex-wrap items-center gap-4 font-mono text-xs font-bold">
            <Link href="/lab" className="text-accent hover:underline">
              Grand Line Lab (Sea Chart &amp; Guestbook)
            </Link>
            <span>·</span>
            <a
              href={PORTFOLIO_NOW_STATUS.github}
              target="_blank"
              rel="noreferrer"
              className="text-ink hover:text-accent"
            >
              github.com/Reynard-sys
            </a>
            <span>·</span>
            <a
              href={PORTFOLIO_NOW_STATUS.linkedin}
              target="_blank"
              rel="noreferrer"
              className="text-ink hover:text-accent"
            >
              LinkedIn
            </a>
            <span>·</span>
            <a
              href={`mailto:${PORTFOLIO_NOW_STATUS.email}`}
              className="text-ink hover:text-accent"
            >
              {PORTFOLIO_NOW_STATUS.email}
            </a>
          </div>
        </div>
      </footer>

      <V4DetailModals
        selectedProject={selectedProject}
        selectedEvent={selectedEvent}
        onCloseProject={() => setSelectedProject(null)}
        onCloseEvent={() => setSelectedEvent(null)}
      />

      <Gear5CompanionHost
        enabled={companionEnabled}
        isDark={isDark}
        gearMode={gearMode}
        activeHaki={activeHaki}
        soundOn={drumSound}
        onToggleEnabled={() => setCompanionEnabled((prev) => !prev)}
      />
    </Gear5ScrollStage>
  );
}
