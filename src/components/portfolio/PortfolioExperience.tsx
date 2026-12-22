"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Gamepad2, Flame, Github, Linkedin, Shield } from "lucide-react";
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
import { HeroPortraitFrame } from "@/components/portfolio/HeroPortraitFrame";
import {
  ElasticHeroWords,
  Gear5ScrollStage,
  RubberBounceDivider,
  chapterProbe,
} from "@/components/portfolio/RubberScroll";
import {
  PORTFOLIO_GEARS,
  PORTFOLIO_NOW_STATUS,
  type GearLevel,
  type HakiKind,
  type PortfolioCertificate,
  type PortfolioEvent,
  type PortfolioProject,
} from "@/components/portfolio/portfolioData";
import {
  BentoProjectsSection,
  RoadPoneglyphEventsSection,
  WantedCredentialsRopeSection,
} from "@/components/portfolio/V4Sections";
import {
  FusedBigNewsDenDenContactSection,
  Gear5HeaderControl,
  QuickCopyEmailPill,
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
  { id: "gl-top", label: "Hero & Gears", short: "01 · Hero" },
  { id: "gl-projects", label: "Featured Projects", short: "02 · Projects" },
  { id: "gl-arcade", label: "Grand Line Arcade", short: "02+ · Arcade" },
  { id: "gl-events", label: "Hackathons & Events", short: "03 · Events" },
  { id: "gl-certs", label: "Wanted Certs Line", short: "04 · Certs" },
  { id: "gl-seachart", label: "Voyage Sea Chart", short: "05 · Sea Chart" },
  { id: "gl-bounties", label: "Bounty Board", short: "06 · Bounties" },
  { id: "gl-contact", label: "Guestbook & News", short: "07 · Crew" },
];

export function PortfolioExperience() {
  const { theme } = useTheme();
  const isDark = theme === "blackbeard";

  const heroBtnRef = useRef<SakugaButtonElement | null>(null);

  const [gearMode, setGearMode] = useState<GearLevel>(0);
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
  const [selectedCert, setSelectedCert] = useState<PortfolioCertificate | null>(null);

  // Another impact (e.g. a Gear change) can interrupt the cut before its reveal.
  const revealed = hakiReady || (impact.variant !== "pulse" && impact.variant !== "ink");
  const observationOn = revealed && activeHaki === "observation";
  const armamentOn = revealed && activeHaki === "armament";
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
    const card = el.matches("[data-dominion]");
    const source = card ? el : document.querySelector("[data-dominion-portrait]");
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

      {/* UNIFIED SHONEN MASTHEAD HEADER */}
      <header className="sticky top-0 z-40 h-[76px] border-b-[3px] border-border-ink bg-canvas">
        <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between gap-1.5 px-3 min-[410px]:gap-3 min-[410px]:px-4 sm:px-6 lg:px-8">
          <a
            href="#gl-top"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("gl-top", gearMode);
            }}
            className="flex items-center gap-1.5 min-[410px]:gap-3"
            aria-label="Reynard Rabanal, home"
          >
            <span className="grid h-11 w-11 -rotate-3 place-items-center rounded-xl border-[3px] border-border-ink bg-surface shadow-[4px_4px_0_var(--color-shadow-cel)]">
              <StrawHatJollyRoger className="h-9 w-9" isDark={isDark} />
            </span>
            <div className="hidden min-[360px]:block">
              <div className="font-display text-xs leading-tight font-extrabold tracking-tight text-ink min-[410px]:text-sm sm:text-lg">
                REYNARD RABANAL
              </div>
              <div className="hidden font-mono text-[10px] font-bold text-punch min-[460px]:block">
                FULL-STACK &amp; AI ENGINEER
              </div>
            </div>
          </a>

          <nav aria-label="Portfolio sections" className="hidden items-center gap-1 min-[1140px]:gap-2 xl:gap-4 lg:flex">
            {[
              { id: "gl-projects", label: "Projects" },
              { id: "gl-events", label: "Events" },
              { id: "gl-certs", label: "Certs" },
              { id: "gl-seachart", label: "Sea Chart" },
              { id: "gl-bounties", label: "Bounties" },
              { id: "gl-contact", label: "Crew" },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.id, gearMode);
                }}
                className="rubber-pill inline-flex items-center px-1.5 py-2 font-display text-xs font-extrabold uppercase tracking-wide text-ink hover:text-accent"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <a
              href="#gl-arcade"
              aria-label="Play games at the Grand Line Arcade"
              title="Grand Line Arcade"
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                scrollToSection("gl-arcade", gearMode);
                document.getElementById("arcade-title")?.focus({ preventScroll: true });
              }}
              className="rubber-pill inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border-2 border-border-ink bg-accent px-2.5 font-display text-xs font-extrabold text-on-accent shadow-[2px_2px_0_var(--color-shadow-cel)] hover:-translate-y-0.5"
            >
              <Gamepad2 className="size-4" />
              <span className="hidden min-[480px]:inline lg:max-[1139px]:hidden">Arcade</span>
            </a>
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

            <DevilFruitThemeSwitch />
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* SECTION 01 · SHONEN DOUBLE-SPREAD HERO (Clean canvas, no dotted background) */}
        <section
          id="gl-top"
          className="border-b-[3px] border-border-ink bg-canvas py-10 sm:py-16"
        >
          <div className="voyage-content mx-auto grid max-w-[1360px] grid-cols-1 items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div
              data-dominion=""
              className={`manga-panel-skew gear-reactive-frame relative flex flex-col justify-between rounded-xl p-6 sm:p-9 lg:col-span-7 ${armamentOn ? "haki-armament-surface" : ""
                }`}
            >
              <ArmamentShineOverlay active={armamentOn} variant="hero" />

              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <span
                  className={`inline-flex -rotate-1 items-center gap-2 rounded-lg border-[2.5px] px-3.5 py-1 font-mono text-xs font-extrabold ${armamentOn
                    ? "border-[#FBBF24] bg-black/80 text-[#FDE047] shadow-[3px_3px_0_#A855F7]"
                    : "border-border-ink bg-accent text-on-accent shadow-[3px_3px_0_var(--color-stroke-ink)]"
                    }`}
                >
                  {armamentOn ? (
                    <Shield className="h-3.5 w-3.5 text-[#FBBF24]" />
                  ) : (
                    <Flame className="h-3.5 w-3.5" />
                  )}
                  {armamentOn
                    ? "BUSOSHOKU KOKA · ISC2 CC HARDENED"
                    : isDark
                      ? "REYNARD RABANAL · ECLIPSE MODE"
                      : gearMode === 0
                        ? "PUP MANILA"
                        : `REYNARD RABANAL · GEAR ${gearMode} ACTIVE`}
                </span>
                <QuickCopyEmailPill armamentOn={armamentOn} />
              </div>

              <div className="relative z-10 mt-5">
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
                  Explore 15 Projects
                </sakuga-button>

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
              <HeroPortraitFrame
                isDark={isDark}
                drumsOn={gearMode === 5}
                armamentOn={armamentOn}
                observationOn={observationOn}
                onReleaseHaki={conquerorOn ? releaseWave : undefined}
              />
            </div>
          </div>
        </section>

        <RubberBounceDivider
          targetId="gl-projects"
          label="Explore Featured Projects"
          sfx="GOMU GOMU NO!"
          gearMode={gearMode}
          onBounce={(el) =>
            fireGear5Pop(el, { sfxText: "GOMU GOMU NO!", withDonut: true, silentText: true })
          }
        />

        {/* SECTION 02 · FEATURED PROJECTS (Asymmetric Bento Grid + Live /now Strip) */}
        <BentoProjectsSection
          sectionId="gl-projects"
          isDark={isDark}
          eyebrow="SECTION 02 · PUBLIC REPOS, COMMITTED BUILDS & SHIP VITALS"
          title="Shipped Projects"
          subtitle="Explore the flagships or browse all 15 projects. Open a case study for the architecture, tradeoffs, and results."
          observationOn={observationOn}
          armamentOn={armamentOn}
          obsBurstKey={obsBurstKey}
          includeNowTile
          onSelectProject={setSelectedProject}
          onHoverReadout={setHoverReadout}
          onActionBurst={conquerorOn ? releaseWave : triggerImpact}
        />

        <GrandLineArcade />

        <RubberBounceDivider
          targetId="gl-events"
          label="Decipher Hackathons & Tech Events"
          sfx="SANTORYU!!"
          gearMode={gearMode}
          onBounce={(el) =>
            fireGear5Pop(el, { sfxText: "SANTORYU!!", withBurst: true, silentText: true })
          }
        />

        {/* SECTION 03 · HACKATHONS & TECH EVENTS (Light-Mode-Friendly Road Poneglyphs) */}
        <RoadPoneglyphEventsSection
          sectionId="gl-events"
          isDark={isDark}
          eyebrow="SECTION 03 · HACKATHONS & COMMUNITY · ROAD PONEGLYPHS"
          title="Hackathons & Tech Events"
          subtitle="SparkFest 2026, Polkadot Hackathon, InnOlympics 2026, and GDG on Campus PUP leadership — summarized with concise STAR/CAR impact."
          observationOn={observationOn}
          armamentOn={armamentOn}
          onSelectEvent={setSelectedEvent}
          onHoverReadout={setHoverReadout}
          onActionBurst={conquerorOn ? releaseWave : triggerImpact}
        />

        <RubberBounceDivider
          targetId="gl-certs"
          label="Inspect Wanted Credentials Line"
          sfx="SUUUUPER!!"
          gearMode={gearMode}
          onBounce={(el) =>
            fireGear5Pop(el, { sfxText: "SUUUUPER!!", withDonut: true, silentText: true })
          }
        />

        {/* SECTION 04 · WANTED CREDENTIALS LINE */}
        <WantedCredentialsRopeSection
          sectionId="gl-certs"
          isDark={isDark}
          eyebrow="SECTION 04 · VERIFIED CERTIFICATES · LEARNING VS HACKATHONS"
          title="Wanted Credentials Line"
          subtitle="9 verified credentials clearly categorized into Learning Certs (6), Hackathon Certs (2), and Org Recognition (1) — toggle Armament Haki to copy exact Credential IDs."
          observationOn={observationOn}
          armamentOn={armamentOn}
          onSelectCert={setSelectedCert}
          onHoverReadout={setHoverReadout}
          onActionBurst={conquerorOn ? releaseWave : triggerImpact}
        />

        <RubberBounceDivider
          targetId="gl-seachart"
          label="Sail the Live Calendar Sea Chart"
          sfx="COUP DE BURST!"
          gearMode={gearMode}
          onBounce={(el) =>
            fireGear5Pop(el, { sfxText: "COUP DE BURST!", withDonut: true, silentText: true })
          }
        />

        {/* SECTION 05 · FULL-PAGE STICKY DEEP-OCEAN SEA CHART (Dated Luma + GCal Events) */}
        <V6SeaChartSection
          sectionId="gl-seachart"
          isDark={isDark}
          armamentOn={armamentOn}
          observationOn={observationOn}
          onHoverReadout={setHoverReadout}
        />

        {/* SECTION 06 · UNCLAIMED BOUNTY BOARD (Suggest to Raise Bounty!) */}
        <V6UnifiedHorizonSection
          bountySectionId="gl-bounties"
          isDark={isDark}
          armamentOn={armamentOn}
          observationOn={observationOn}
          gearMode={gearMode}
          onHoverReadout={setHoverReadout}
        />

        {/* SECTION 07 · GRAND LINE CREW GUESTBOOK (View All Messages Modal) + BIG NEWS DEN DEN CONTACT */}
        <FusedBigNewsDenDenContactSection
          sectionId="gl-contact"
          isDark={isDark}
          drumsOn={gearMode === 5}
          armamentOn={armamentOn}
          contactSignature="Reynard John B. Rabanal · Quezon City, PH"
          onImpact={(el, lbl) => triggerImpact(el, isDark ? "eclipse" : "dawn", lbl)}
        />
      </main>

      <footer className="border-t-[3px] border-border-ink bg-canvas pt-10 pb-24 xl:pb-10">
        <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-4 px-4 text-sm text-muted sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p className="font-display font-extrabold text-ink">
            Reynard John B. Rabanal · BSIT PUP Sta. Mesa
          </p>
          <div className="flex flex-wrap items-center gap-4 font-mono text-xs font-bold">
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
        selectedCert={selectedCert}
        onCloseProject={() => setSelectedProject(null)}
        onCloseEvent={() => setSelectedEvent(null)}
        onCloseCert={() => setSelectedCert(null)}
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
