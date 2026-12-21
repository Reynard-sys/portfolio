"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Github, Linkedin, Menu, X } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { DevilFruitThemeSwitch } from "@/components/DevilFruitThemeSwitch";
import { StrawHatJollyRoger } from "@/components/portfolio/OnePieceArt";
import {
  ArmamentShineOverlay,
  ConquerorImpactOverlay,
  GlobalObservationCursor,
} from "@/components/portfolio/HakiEffects";
import { HeroPortraitFrame } from "@/components/portfolio/HeroPortraitFrame";
import {
  ElasticHeroWords,
  Gear5ScrollStage,
} from "@/components/portfolio/RubberScroll";
import {
  MOCKUP_GEARS,
  MOCKUP_NOW_STATUS,
  type GearLevel,
  type HakiKind,
  type MockupCertificate,
  type MockupEvent,
  type MockupProject,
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
import { GEAR_ACTIVATION_DURATIONS } from "@/lib/gearActivationEffects";
import type { SakugaButtonElement } from "@/types/sakuga";
import { IntroExperienceHost } from "@/components/intro/IntroExperienceHost";

const CHAPTERS = [
  { id: "gl-top", label: "Hero", short: "01 · Hero" },
  { id: "gl-projects", label: "Bounty Board", short: "02 · Projects" },
  { id: "gl-experience", label: "Captain's Logbook", short: "03 · Experience" },
  { id: "gl-events", label: "Road Poneglyphs", short: "04 · Events" },
  { id: "gl-certs", label: "Treasure Vault", short: "05 · Certs" },
  { id: "gl-seachart", label: "Voyage Sea Chart", short: "06 · Sea Chart" },
  { id: "gl-bounties", label: "Bounty Goals", short: "07 · Bounties" },
  { id: "gl-contact", label: "Dispatch Desk", short: "08 · Contact" },
];

export function PortfolioExperience() {
  const { theme } = useTheme();
  const isDark = theme === "blackbeard";

  const heroBtnRef = useRef<SakugaButtonElement | null>(null);

  const [gearMode, setGearMode] = useState<GearLevel>(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [gearBurst, setGearBurst] = useState<GearLevel | null>(null);
  const gearBurstTimerRef = useRef<number | null>(null);
  const gearBurstRafRef = useRef<number | null>(null);
  const [drumSound, setDrumSound] = useState(true);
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

  useEffect(() => {
    return () => {
      if (gearBurstTimerRef.current !== null) {
        window.clearTimeout(gearBurstTimerRef.current);
      }
      if (gearBurstRafRef.current !== null) {
        cancelAnimationFrame(gearBurstRafRef.current);
      }
    };
  }, []);

  const [activeHaki, setActiveHaki] = useState<HakiKind | null>(null);
  const [armamentVisualOn, setArmamentVisualOn] = useState(false);
  const armamentCommitTimerRef = useRef<number | null>(null);
  const [conqBurstKey, setConqBurstKey] = useState(0);
  const [obsBurstKey, setObsBurstKey] = useState(0);
  const [hoverReadout, setHoverReadout] = useState("OBSERVATION · X-RAY INVERT");

  useEffect(() => {
    return () => {
      if (armamentCommitTimerRef.current !== null) {
        window.clearTimeout(armamentCommitTimerRef.current);
      }
    };
  }, []);

  const [impact, setImpact] = useState<{
    tick: number;
    label: string;
    variant:
    | "conqueror"
    | "gear5-impact"
    | "armament"
    | "observation"
    | "gear2"
    | "gear3"
    | "gear4"
    | "dawn"
    | "eclipse";
  }>({ tick: 0, label: "", variant: "dawn" });

  const [selectedProject, setSelectedProject] = useState<MockupProject | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<MockupEvent | null>(null);
  const [selectedCert, setSelectedCert] = useState<MockupCertificate | null>(null);

  const observationOn = activeHaki === "observation";
  const armamentOn = armamentVisualOn;
  const conquerorOn = activeHaki === "conqueror";

  const triggerImpact = (
    el: Element | null,
    variant:
      | "conqueror"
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
      intensity: variant === "conqueror" ? "loud" : "soft",
      silentText: Boolean(label),
    });
  };

  const handleSelectHaki = (next: HakiKind | null, el: Element | null) => {
    if (armamentCommitTimerRef.current !== null) {
      window.clearTimeout(armamentCommitTimerRef.current);
      armamentCommitTimerRef.current = null;
    }

    setActiveHaki(next);

    if (next === "armament") {
      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (reducedMotion) {
        setArmamentVisualOn(true);
        return;
      }

      setArmamentVisualOn(false);
      setImpact((prev) => ({
        tick: prev.tick + 1,
        label: "",
        variant: "armament",
      }));
      armamentCommitTimerRef.current = window.setTimeout(() => {
        armamentCommitTimerRef.current = null;
        setArmamentVisualOn(true);
      }, GEAR_ACTIVATION_DURATIONS.armamentCommitMs);
      return;
    }

    setArmamentVisualOn(false);

    if (next === "observation") {
      setObsBurstKey((k) => k + 1);
      triggerImpact(el, "observation");
    } else if (next === "conqueror") {
      setConqBurstKey((k) => k + 1);
      triggerImpact(el, "conqueror");
    } else if (impact.variant === "armament") {
      setImpact({ tick: 0, label: "", variant: isDark ? "eclipse" : "dawn" });
    }
  };

  const triggerGearBurstDom = (level: GearLevel | null, durationMs: number) => {
    if (gearBurstTimerRef.current !== null) {
      window.clearTimeout(gearBurstTimerRef.current);
      gearBurstTimerRef.current = null;
    }
    if (gearBurstRafRef.current !== null) {
      cancelAnimationFrame(gearBurstRafRef.current);
      gearBurstRafRef.current = null;
    }
    if (!level || durationMs <= 0) {
      setGearBurst(null);
      return;
    }
    // Reset attribute briefly so re-clicking the same gear cleanly replays the CSS keyframes
    setGearBurst(null);
    gearBurstRafRef.current = requestAnimationFrame(() => {
      gearBurstRafRef.current = null;
      setGearBurst(level);
      gearBurstTimerRef.current = window.setTimeout(() => {
        gearBurstTimerRef.current = null;
        setGearBurst(null);
      }, durationMs);
    });
  };

  const handleShiftGear = (next: GearLevel, el: Element | null) => {
    // Unlock AudioContext on this exact click gesture and begin the seamless
    // crossfade between calm Lofi BGM <-> Drums of Liberation immediately!
    if (drumSound) {
      unlockSiteAudio();
    }
    syncSiteAudio(next === 5 ? "drums" : "lofi", drumSound);
    setGearMode(next);
    const spec = MOCKUP_GEARS.find((g) => g.level === next);
    if (next === 2) {
      setImpact((prev) => ({
        tick: prev.tick + 1,
        label: "GEAR SECOND!",
        variant: "gear2",
      }));
      triggerGearBurstDom(2, GEAR_ACTIVATION_DURATIONS.gear2);
    } else if (next === 3) {
      setImpact((prev) => ({
        tick: prev.tick + 1,
        label: "GEAR THIRD!",
        variant: "gear3",
      }));
      triggerGearBurstDom(3, GEAR_ACTIVATION_DURATIONS.gear3);
    } else if (next === 4) {
      setImpact((prev) => ({
        tick: prev.tick + 1,
        label: "GEAR FOURTH!",
        variant: "gear4",
      }));
      triggerGearBurstDom(4, GEAR_ACTIVATION_DURATIONS.gear4);
    } else if (next === 5) {
      setImpact((prev) => ({
        tick: prev.tick + 1,
        label: "GEAR FIFTH!",
        variant: "gear5-impact",
      }));
      triggerGearBurstDom(null, 0);
    } else {
      triggerGearBurstDom(null, 0);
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
      variant="manga"
      chapters={CHAPTERS}
    >
      <ConquerorImpactOverlay
        tick={impact.tick}
        label={impact.label}
        variant={impact.variant}
      />
      <GlobalObservationCursor active={observationOn} readout={hoverReadout} />
      <IntroExperienceHost
        soundOn={drumSound}
        audioState={audioPlaybackState}
        onToggleSound={handleToggleSiteSound}
      />

      {/* CLEAN MASTHEAD NAVBAR */}
      <header className="sticky top-0 z-40 border-b-[3px] border-border-ink bg-canvas">
        <div className="mx-auto flex h-[72px] max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a
            href="#gl-top"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("gl-top", gearMode);
            }}
            className="flex shrink-0 items-center gap-3"
          >
            <span className="grid h-10 w-10 -rotate-3 place-items-center rounded-xl border-[2.5px] border-border-ink bg-surface shadow-[3px_3px_0_var(--color-shadow-cel)]">
              <StrawHatJollyRoger className="h-8 w-8" isDark={isDark} />
            </span>
            <span className="font-display text-base font-extrabold tracking-tight text-ink sm:text-lg">
              REYNARD RABANAL
            </span>
          </a>

          <nav aria-label="Portfolio sections" className="hidden items-center gap-6 lg:flex">
            {[
              { id: "gl-projects", label: "Projects" },
              { id: "gl-experience", label: "Experience" },
              { id: "gl-events", label: "Events" },
              { id: "gl-certs", label: "Certs" },
              { id: "gl-seachart", label: "Sea Chart" },
              { id: "gl-contact", label: "Contact" },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.id, gearMode);
                }}
                className="font-display text-xs font-extrabold uppercase tracking-wider text-ink transition hover:text-accent"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Gear5HeaderControl
              gearMode={gearMode}
              soundOn={drumSound}
              audioState={audioPlaybackState}
              onToggleGear5={(el) => handleShiftGear(gearMode === 5 ? 0 : 5, el)}
              onToggleSound={handleToggleSiteSound}
            />

            <DevilFruitThemeSwitch />

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileNavOpen}
              className="grid h-10 w-10 cursor-pointer place-items-center rounded-xl border-2 border-border-ink bg-surface text-ink lg:hidden"
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileNavOpen ? (
          <nav
            aria-label="Mobile navigation"
            className="border-t-2 border-border-subtle bg-canvas px-4 py-3 lg:hidden"
          >
            <div className="flex flex-wrap gap-3">
              {[
                { id: "gl-projects", label: "Projects" },
                { id: "gl-experience", label: "Experience" },
                { id: "gl-events", label: "Events" },
                { id: "gl-certs", label: "Certs" },
                { id: "gl-seachart", label: "Sea Chart" },
                { id: "gl-contact", label: "Contact" },
              ].map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setMobileNavOpen(false);
                    scrollToSection(item.id, gearMode);
                  }}
                  className="px-2 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-ink hover:text-accent"
                >
                  {item.label}
                </a>
              ))}
            </div>
          </nav>
        ) : null}
      </header>

      <main id="main-content">
        {/* SECTION 01 · SHONEN DOUBLE-SPREAD HERO (Clean canvas, no chips above headline) */}
        <section
          id="gl-top"
          className="border-b-[3px] border-border-ink bg-canvas py-10 sm:py-16"
        >
          <div className="mx-auto grid max-w-[1360px] grid-cols-1 items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div
              className={`manga-panel-skew gear-reactive-frame relative flex flex-col justify-between rounded-xl p-6 sm:p-9 lg:col-span-7 ${armamentOn ? "haki-armament-surface" : ""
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
                  href={MOCKUP_NOW_STATUS.github}
                  target="_blank"
                  rel="noreferrer"
                  className="rubber-pill inline-flex items-center gap-2 rounded-xl border-[2.5px] border-border-ink bg-surface px-4 py-2.5 font-mono text-xs font-extrabold text-ink shadow-[4px_4px_0_var(--color-shadow-cel)] hover:bg-accent hover:text-on-accent"
                >
                  <Github className="h-4 w-4" />
                  GitHub
                </a>

                <a
                  href={MOCKUP_NOW_STATUS.linkedin}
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
                variant="wanted-manga"
                isDark={isDark}
                drumsOn={gearMode === 5}
                armamentOn={armamentOn}
                onActionImpact={(el, lbl) => triggerImpact(el, "conqueror", lbl)}
              />
            </div>
          </div>
        </section>

        {/* SECTION 02 · TAVERN / MARINE BOUNTY CORKBOARD (Pinned Projects) */}
        <BountyBoardProjectsSection
          sectionId="gl-projects"
          isDark={isDark}
          observationOn={observationOn}
          armamentOn={armamentOn}
          conquerorOn={conquerorOn}
          conqBurstKey={conqBurstKey}
          obsBurstKey={obsBurstKey}
          onSelectProject={setSelectedProject}
          onHoverReadout={setHoverReadout}
          onActionBurst={(el, variant) => triggerImpact(el, variant)}
        />

        {/* SECTION 03 · CAPTAIN'S OPEN LOGBOOK (About, Experience & Tech Stack) */}
        <LogbookExperienceSection
          sectionId="gl-experience"
          isDark={isDark}
          gearMode={gearMode}
        />

        {/* SECTION 04 · CARVED ROAD PONEGLYPHS (Hackathons & Community) */}
        <PoneglyphEventsSection
          sectionId="gl-events"
          isDark={isDark}
          gearMode={gearMode}
          onSelectEvent={setSelectedEvent}
          onHoverReadout={setHoverReadout}
          onActionBurst={(el, variant) => triggerImpact(el, variant)}
        />

        {/* SECTION 05 · TREASURE CHEST VERIFIED CREDENTIALS (Certificates) */}
        <MarineWarrantsCertsSection
          sectionId="gl-certs"
          isDark={isDark}
          onSelectCert={setSelectedCert}
          onHoverReadout={setHoverReadout}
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
          gearMode={gearMode}
          onHoverReadout={setHoverReadout}
        />

        {/* SECTION 08 · DEN DEN MUSHI DISPATCH DESK (Contact) */}
        <DispatchDeskContactSection
          sectionId="gl-contact"
          isDark={isDark}
          drumsOn={gearMode === 5}
          onImpact={(el, lbl) => triggerImpact(el, isDark ? "eclipse" : "dawn", lbl)}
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
              href={MOCKUP_NOW_STATUS.github}
              target="_blank"
              rel="noreferrer"
              className="text-ink hover:text-accent"
            >
              github.com/Reynard-sys
            </a>
            <span>·</span>
            <a
              href={MOCKUP_NOW_STATUS.linkedin}
              target="_blank"
              rel="noreferrer"
              className="text-ink hover:text-accent"
            >
              LinkedIn
            </a>
            <span>·</span>
            <a
              href={`mailto:${MOCKUP_NOW_STATUS.email}`}
              className="text-ink hover:text-accent"
            >
              {MOCKUP_NOW_STATUS.email}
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
    </Gear5ScrollStage>
  );
}
