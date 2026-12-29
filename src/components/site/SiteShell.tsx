"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { usePagePath } from "./usePagePath";
import { useTheme } from "@/components/ThemeProvider";
import { IntroExperienceHost } from "@/components/intro/IntroExperienceHost";
import { Gear5ScrollStage, chapterProbe } from "@/components/portfolio/RubberScroll";
import {
  PORTFOLIO_GEARS,
  type GearLevel,
  type HakiKind,
  type PortfolioEvent,
  type PortfolioProject,
} from "@/components/portfolio/portfolioData";
import { fireGear5Pop } from "@/components/portfolio/sakugaHelpers";
import type { DominionWave } from "@/components/portfolio/useDominion";
import { useReliefTilt } from "@/components/portfolio/useReliefTilt";
import { saveData, whenIdle } from "@/lib/calm";
import { GEAR_ACTIVATION_DURATIONS } from "@/lib/perfConstants";
import type { HakiActivation } from "@/lib/hakiActivationEffects";
import {
  getAudioPlaybackState,
  prepareSiteCue,
  preloadSiteCues,
  stopAllSiteAudio,
  subscribeAudioPlaybackState,
  syncSiteAudio,
  unlockSiteAudio,
  type AudioPlaybackState,
} from "@/lib/siteAudio";
import { PowersDock } from "./PowersDock";
import { PowersMenu, type PowersProps } from "./PowersMenu";
import { SeaCrossing, useCrossing } from "./SeaCrossing";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { SiteTabBar } from "./SiteTabBar";
import type { SitePage } from "./siteNav";

const Gear5CompanionHost = dynamic(
  () => import("@/components/gear5-companion/Gear5CompanionHost").then((m) => m.Gear5CompanionHost),
  { ssr: false }
);
const ConquerorImpactOverlay = dynamic(
  () => import("@/components/portfolio/HakiEffects").then((m) => m.ConquerorImpactOverlay),
  { ssr: false }
);
const GlobalObservationCursor = dynamic(
  () => import("@/components/portfolio/HakiEffects").then((m) => m.GlobalObservationCursor),
  { ssr: false }
);
const DominionOverlay = dynamic(
  () => import("@/components/portfolio/DominionOverlay").then((m) => m.DominionOverlay),
  { ssr: false }
);
const V4DetailModals = dynamic(
  () => import("@/components/portfolio/V4DetailModals").then((m) => m.V4DetailModals),
  { ssr: false }
);
const LogPose = dynamic(
  () => import("./LogPose").then((m) => m.LogPose),
  { ssr: true }
);

const SOUND_KEY = "onepiece-portfolio-sound";

type BurstVariant = "armament" | "observation" | "gear2" | "gear4" | "dawn" | "eclipse";

interface SiteContextValue {
  isDark: boolean;
  gearMode: GearLevel;
  soundOn: boolean;
  armamentOn: boolean;
  observationOn: boolean;
  conquerorOn: boolean;
  obsBurstKey: number;
  setHoverReadout: (text: string) => void;
  /** `from` is the poster it comes off the board from. */
  openProject: (project: PortfolioProject, from?: Element | null) => void;
  openEvent: (event: PortfolioEvent) => void;
  triggerImpact: (el: Element | null, variant?: BurstVariant, label?: string) => void;
  releaseWave: (el: Element | null) => void;
  /** Leaves for another page in first person, riding the waves on the Going Merry. */
  setSail: (page: SitePage, to?: string) => void;
}

const SiteContext = createContext<SiteContextValue | null>(null);

export function useSite() {
  const site = useContext(SiteContext);
  if (!site) throw new Error("useSite must be used inside SiteShell");
  return site;
}

const noop = () => {};
const STILL: SiteContextValue = {
  isDark: false,
  gearMode: 0,
  soundOn: false,
  armamentOn: false,
  observationOn: false,
  conquerorOn: false,
  obsBurstKey: 0,
  setHoverReadout: noop,
  openProject: noop,
  openEvent: noop,
  triggerImpact: noop,
  releaseWave: noop,
  setSail: noop,
};
const STILL_DARK: SiteContextValue = { ...STILL, isDark: true };
/** Lets the admin app draw a piece of the site on its own, where its links lead nowhere. */
export function StillSite({ isDark = false, children }: { isDark?: boolean; children: ReactNode }) {
  return (
    <SiteContext.Provider value={isDark ? STILL_DARK : STILL}>
      <div className="contents" onClickCapture={(e) => { if ((e.target as Element).closest('a[href^="/"], a[href^="#"]')) { e.preventDefault(); e.stopPropagation(); } }}>
        {children}
      </div>
    </SiteContext.Provider>
  );
}

/**
 * Everything that outlives a page: the masthead, music, Gears, Haki, Luffy and the
 * detail dialogs. It sits in the (site) layout, so moving between pages never
 * restarts the music or drops a power.
 */
export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePagePath();
  const { theme } = useTheme();
  const isDark = theme === "blackbeard";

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

  // Someone who muted the site last time stays muted.
  useEffect(() => {
    try {
      if (localStorage.getItem(SOUND_KEY) === "off") setDrumSound(false);
    } catch {
      // Storage is optional.
    }
  }, []);

  useEffect(() => {
    syncSiteAudio(gearMode === 5 ? "drums" : "lofi", drumSound);
  }, [gearMode, drumSound]);

  useEffect(() => {
    if (drumSound && !saveData()) return whenIdle(preloadSiteCues, 600);
  }, [drumSound]);

  const handleToggleSiteSound = () => {
    const targetMode = gearMode === 5 ? "drums" : "lofi";
    // If audio is enabled but still waiting on browser autoplay gesture unlock,
    // clicking the audio toggle should start music right away instead of muting it.
    if (drumSound && getAudioPlaybackState() === "waiting-gesture") {
      unlockSiteAudio();
      syncSiteAudio(targetMode, true);
      return;
    }

    const next = !drumSound;
    if (next) unlockSiteAudio();
    syncSiteAudio(targetMode, next);
    setDrumSound(next);
    try {
      localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {
      // Private browsing can disable storage; the choice still holds for this visit.
    }
  };

  const [activeHaki, setActiveHaki] = useState<HakiKind | null>(null);
  const [hakiReady, setHakiReady] = useState(true);
  const [wave, setWave] = useState<DominionWave | null>(null);
  const [obsBurstKey, setObsBurstKey] = useState(0);
  const [hoverReadout, setHoverReadout] = useState("OBSERVATION · X-RAY INVERT");

  const [impact, setImpact] = useState<{
    tick: number;
    label: string;
    onStart?: () => void;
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

  const [selectedProject, setSelectedProject] = useState<{ project: PortfolioProject; from?: Element | null } | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<PortfolioEvent | null>(null);
  // Whatever was open belongs to the page it was opened on
  useEffect(() => {
    setSelectedProject(null);
    setSelectedEvent(null);
  }, [pathname]);

  // On stage before anyone picks a power: React holds a lazy component back the first time it shows
  const [powersReady, setPowersReady] = useState(false);
  useEffect(() => (saveData() ? undefined : whenIdle(() => setPowersReady(true), 3000)), []);

  // Another impact (e.g. a Gear change) can interrupt the cut before its reveal.
  const revealed = hakiReady || (impact.variant !== "pulse" && impact.variant !== "ink");
  const observationOn = revealed && activeHaki === "observation";
  const armamentOn = revealed && activeHaki === "armament";
  useReliefTilt(gearMode === 0 && activeHaki === null);
  const conquerorOn = activeHaki === "conqueror";

  // Haki details and Gear Third typography can resize cards above the reader.
  const chapterAnchor = useRef<{ section: HTMLElement; top: number } | null>(null);

  const rememberChapter = useCallback(() => {
    chapterAnchor.current = null;
    const probe = chapterProbe();
    const sections = document.querySelectorAll<HTMLElement>("#main-content section[id]");
    // The first section has nothing above it that could push it around.
    for (let i = sections.length - 1; i > 0; i--) {
      const top = sections[i].getBoundingClientRect().top;
      if (top <= probe) {
        chapterAnchor.current = { section: sections[i], top };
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
    prepareSiteCue(next)?.play();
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

  const handleShiftGear = (picked: GearLevel, el: Element | null) => {
    // Picking the gear you are already in drops back to base
    const next = picked === gearMode ? 0 : picked;
    // Unlock AudioContext on this exact click gesture and begin the seamless
    // crossfade between calm Lofi BGM <-> Drums of Liberation immediately!
    if (drumSound) {
      unlockSiteAudio();
    }
    syncSiteAudio(next === 5 ? "drums" : "lofi", drumSound);
    const onStart = prepareSiteCue(next)?.play;
    if (next !== gearMode) rememberChapter();
    setGearMode(next);
    setGearBurst(
      next === 2 || next === 3 || next === 4
        ? { level: next, duration: GEAR_ACTIVATION_DURATIONS[`gear${next}`] }
        : null
    );
    const spec = PORTFOLIO_GEARS.find((g) => g.level === next);
    if (next) {
      const names = { 2: "SECOND", 3: "THIRD", 4: "FOURTH", 5: "FIFTH" };
      setImpact((prev) => ({
        tick: prev.tick + 1,
        label: `GEAR ${names[next]}!`,
        variant: next === 5 ? "gear5-impact" : `gear${next}` as const,
        onStart,
      }));
    } else if (impact.variant.startsWith("gear")) {
      setImpact({ tick: 0, label: "", variant: isDark ? "eclipse" : "dawn" });
    }
    // Steam and Haki fill the screen on their own in Gear 2 and 4
    if (next !== 2 && next !== 4) {
      fireGear5Pop(el, {
        sfxText: spec?.callout ?? "GOMU GOMU NO!",
        withBurst: next !== 0,
        withDonut: next >= 3,
        intensity: next === 5 ? "loud" : "soft",
        silentText: next === 3 || next === 5,
      });
    }
  };


  const { crossing, setSail, hurry } = useCrossing(pathname, drumSound);

  const context = useMemo<SiteContextValue>(
    () => ({
      isDark,
      gearMode,
      soundOn: drumSound,
      armamentOn,
      observationOn,
      conquerorOn,
      obsBurstKey,
      setHoverReadout,
      openProject: (project, from) => {
        setSelectedEvent(null);
        setSelectedProject({ project, from });
      },
      openEvent: (event) => {
        setSelectedProject(null);
        setSelectedEvent(event);
      },
      triggerImpact,
      releaseWave,
      setSail,
    }),
    // The two effects read only the values already listed here
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isDark, gearMode, drumSound, armamentOn, observationOn, conquerorOn, obsBurstKey, setSail]
  );

  const powers: PowersProps = {
    gearMode: gearMode,
    onSelectGear: handleShiftGear,
    activeHaki: activeHaki,
    onSelectHaki: handleSelectHaki,
    companionEnabled: companionEnabled,
    onToggleCompanion: () => setCompanionEnabled((on) => !on),
    soundOn: drumSound,
    audioState: audioPlaybackState,
    onToggleSound: handleToggleSiteSound,
  };

  return (
    <SiteContext.Provider value={context}>
      <Gear5ScrollStage gearMode={gearMode} gearBurst={gearBurst} activeHaki={activeHaki} pageKey={pathname}>
        {conquerorOn && <DominionOverlay enabled={conquerorOn} wave={wave} />}
        {(powersReady || impact.tick > 0) && (
          <ConquerorImpactOverlay
            tick={impact.tick}
            label={impact.label}
            variant={impact.variant}
            onStart={impact.onStart}
            onHakiReveal={revealHaki}
          />
        )}
        {observationOn && (
          <GlobalObservationCursor active={observationOn} readout={hoverReadout} />
        )}
        <IntroExperienceHost
          soundOn={drumSound}
          audioState={audioPlaybackState}
          onToggleSound={handleToggleSiteSound}
        />

        <SiteHeader
          soundOn={drumSound}
          audioState={audioPlaybackState}
          onToggleSound={handleToggleSiteSound}
          powers={
            <PowersMenu {...powers} />
          }
        />

        <main id="main-content">
          {children}
          {pathname !== "/" && <LogPose key={pathname} />}
        </main>

        <PowersDock {...powers} />
        <SiteFooter />
        <SiteTabBar />
        <SeaCrossing crossing={crossing} isDark={isDark} onHurry={hurry} />

        {(selectedProject !== null || selectedEvent !== null) && (
          <V4DetailModals
            selectedProject={selectedProject?.project ?? null}
            from={selectedProject?.from}
            selectedEvent={selectedEvent}
            onCloseProject={() => setSelectedProject(null)}
            onCloseEvent={() => setSelectedEvent(null)}
            armamentOn={armamentOn}
            observationOn={observationOn}
          />
        )}

        {companionEnabled && (
          <Gear5CompanionHost
            key={pathname}
            enabled={companionEnabled}
            isDark={isDark}
            gearMode={gearMode}
            activeHaki={activeHaki}
            soundOn={drumSound}
            onToggleEnabled={() => setCompanionEnabled((on) => !on)}
          />
        )}
      </Gear5ScrollStage>
    </SiteContext.Provider>
  );
}
