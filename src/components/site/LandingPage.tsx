"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import dynamic from "next/dynamic";
import { HeroNewsEdition } from "@/components/portfolio/HeroNewsEdition";
import {
  BountyBoardProjectsSection,
  DispatchDeskContactSection,
  LogbookExperienceSection,
} from "@/components/portfolio/RedesignedSections";
import { useShown, useWording } from "@/lib/content/wording";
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

/** The pitch: who, the best three builds, the logbook, something to play, where to sail next, contact. */
export function LandingPage() {
  const shown = useShown();
  const hero = useWording("hero");
  const details = useWording("details");
  const site = useSite();
  const { isDark, gearMode, armamentOn, observationOn, conquerorOn, obsBurstKey } = site;
  const router = useRouter();

  useEffect(() => {
    const moved = MOVED_SECTIONS[window.location.hash.slice(1)];
    if (moved) router.replace(moved);
  }, [router]);

  return (
    <>
      <HeroNewsEdition
        name={hero.name}
        intro={hero.intro}
        place={details.place}
        githubUrl={details.github}
        linkedinUrl={details.linkedin}
        showProjects={shown("gl-projects")}
        isDark={isDark}
        gearMode={gearMode}
        armamentOn={armamentOn}
        observationOn={observationOn}
        onReleaseHaki={conquerorOn ? site.releaseWave : undefined}
      />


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
