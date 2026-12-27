"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import { Github, Linkedin } from "lucide-react";
import { ArmamentShineOverlay } from "@/components/portfolio/HakiEffects";
import { HeroPortraitFrame } from "@/components/portfolio/HeroPortraitFrame";
import { HeroSeaStage } from "@/components/portfolio/HeroSeaStage";
import {
  BountyBoardProjectsSection,
  DispatchDeskContactSection,
  LogbookExperienceSection,
} from "@/components/portfolio/RedesignedSections";
import { ElasticHeroWords } from "@/components/portfolio/RubberScroll";
import { fireGear5Pop, scrollToSection } from "@/components/portfolio/sakugaHelpers";
import { useShown, useWording } from "@/lib/content/wording";
import type { SakugaButtonElement } from "@/types/sakuga";
import { ContactLink } from "./ContactLink";
import { MOVED_SECTIONS } from "./siteNav";
import { useSite } from "./SiteShell";

const GrandLineArcade = dynamic(
  () => import("@/components/portfolio/GrandLineArcade").then((m) => m.GrandLineArcade),
  { ssr: true }
);
const LogPose = dynamic(
  () => import("./LogPose").then((m) => m.LogPose),
  { ssr: true }
);

const shout = (text: string, split: RegExp) => text.toUpperCase().split(split).filter(Boolean);

/** The pitch: who, the best three builds, the logbook, something to play, where to sail next, contact. */
export function LandingPage() {
  const shown = useShown();
  const hero = useWording("hero");
  const details = useWording("details");
  // Stable lists: the words animate again only when the text changes
  const headline = useMemo(() => shout(hero.headline, /\s+/), [hero.headline]);
  const highlight = useMemo(() => shout(hero.highlight, /[\s,]+/), [hero.highlight]);
  const site = useSite();
  const { isDark, gearMode, armamentOn, observationOn, conquerorOn, obsBurstKey } = site;
  const heroBtnRef = useRef<SakugaButtonElement | null>(null);
  const router = useRouter();

  useEffect(() => {
    const moved = MOVED_SECTIONS[window.location.hash.slice(1)];
    if (moved) router.replace(moved);
  }, [router]);

  return (
    <>
        <section
          id="gl-top"
          className="hero-sea relative isolate overflow-hidden border-b-[3px] border-border-ink pt-8 pb-[300px] sm:pb-[330px] landscape-phone:pt-5 landscape-phone:pb-[210px] sm:pt-10 lg:min-h-[calc(100svh-75px)] lg:pb-10"
        >
          <HeroSeaStage isDark={isDark} />
          <div className="voyage-content relative z-10 mx-auto grid max-w-[1360px] grid-cols-1 items-start gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8 landscape-phone:grid-cols-12">
            <div
              data-dominion=""
              className={`manga-panel-skew gear-reactive-frame relative flex flex-col justify-between rounded-xl p-6 sm:p-9 lg:col-span-7 landscape-phone:col-span-8 landscape-phone:p-6 lg:mb-[clamp(300px,40svh,460px)] ${armamentOn ? "haki-armament-surface" : ""
                }`}
            >
              <ArmamentShineOverlay active={armamentOn} variant="hero" />

              <div className="relative z-10">
                <ElasticHeroWords
                  words={headline}
                  highlightWords={highlight}
                  onHighlightPop={(el) =>
                    fireGear5Pop(el, { sfxText: "SANTORYU!!", withDonut: true })
                  }
                  highlightClassName={
                    armamentOn
                      ? "-rotate-1 rounded-xl border-[3px] border-[#FBBF24] bg-black/75 px-3 text-[#FDE047] shadow-[6px_6px_0_#A855F7]"
                      : "-rotate-1 rounded-xl border-[3px] border-border-ink bg-surface-alt px-3 text-accent shadow-[6px_6px_0_var(--color-shadow-cel)]"
                  }
                  className={`flex flex-wrap gap-x-3.5 gap-y-2 font-display text-[clamp(32px,10.2vw,40px)] leading-[0.98] font-extrabold tracking-[-0.04em] uppercase sm:text-[54px] landscape-phone:text-[34px] lg:text-[clamp(44px,4.4vw,64px)] ${armamentOn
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
                    {hero.name}
                  </strong>
                  , {hero.intro}
                </p>
              </div>

              <div className="relative z-10 mt-8 flex flex-wrap items-center gap-x-3 gap-y-3.5">
                {shown("gl-projects") && <sakuga-button
                  ref={heroBtnRef}
                  onClick={() => {
                    heroBtnRef.current?.done(1.4);
                    scrollToSection("gl-projects", gearMode);
                  }}
                >
                  View Projects
                </sakuga-button>}

                <ContactLink className="rubber-pill inline-flex min-h-12 items-center gap-2 rounded-xl border-[2.5px] border-border-ink bg-accent px-5 font-display text-base font-extrabold text-on-accent shadow-[4px_4px_0_var(--color-shadow-cel)]">
                  Contact
                </ContactLink>

                <a
                  href={details.github}
                  target="_blank"
                  rel="noreferrer"
                  className="rubber-pill inline-flex items-center gap-2 rounded-xl border-[2.5px] border-border-ink bg-surface min-h-12 px-4 font-display text-base font-extrabold text-ink shadow-[4px_4px_0_var(--color-shadow-cel)] hover:bg-accent hover:text-on-accent"
                >
                  <Github className="h-4 w-4" />
                  <span className="max-sm:sr-only lg:max-xl:sr-only">GitHub</span>
                </a>

                <a
                  href={details.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  className="rubber-pill inline-flex items-center gap-2 rounded-xl border-[2.5px] border-border-ink bg-surface-alt min-h-12 px-4 font-display text-base font-extrabold text-ink shadow-[4px_4px_0_var(--color-shadow-cel)] hover:bg-accent hover:text-on-accent"
                >
                  <Linkedin className="h-4 w-4" />
                  <span className="max-sm:sr-only lg:max-xl:sr-only">LinkedIn</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-5 landscape-phone:col-span-4">
              <div
                data-relief-tilt={observationOn ? undefined : ""}
                className="mx-auto max-w-[300px] sm:max-w-[395px] lg:max-w-[min(395px,46svh)]"
              >
                <HeroPortraitFrame
                  isDark={isDark}
                  drumsOn={gearMode === 5}
                  armamentOn={armamentOn}
                  observationOn={observationOn}
                  onReleaseHaki={conquerorOn ? site.releaseWave : undefined}
                />
              </div>
            </div>
          </div>
        </section>


      {shown("gl-projects") && <BountyBoardProjectsSection
        sectionId="gl-projects"
        isDark={isDark}
        observationOn={observationOn}
        armamentOn={armamentOn}
        obsBurstKey={obsBurstKey}
        onSelectProject={site.openProject}
        onHoverReadout={site.setHoverReadout}
        onActionBurst={site.actionBurst}
      />}

      {shown("gl-experience") && <LogbookExperienceSection
        sectionId="gl-experience"
        isDark={isDark}
        gearMode={gearMode}
        soundOn={site.soundOn}
        armamentOn={armamentOn}
        observationOn={observationOn}
        obsBurstKey={obsBurstKey}
      />}

      <GrandLineArcade isDark={isDark} onHoverReadout={site.setHoverReadout} />

      <LogPose />

      <DispatchDeskContactSection
        sectionId="gl-contact"
        isDark={isDark}
        drumsOn={gearMode === 5}
        armamentOn={armamentOn}
        observationOn={observationOn}
        obsBurstKey={obsBurstKey}
        onImpact={(el, label) => site.triggerImpact(el, undefined, label)}
      />
    </>
  );
}
