"use client";

import { CommentsSection } from "@/components/portfolio/CommentsSection";
import { GoingMerryNakamaSection } from "@/components/portfolio/GoingMerryNakamaSection";
import { GrandLineArcade } from "@/components/portfolio/GrandLineArcade";
import {
  BountyBoardProjectsSection,
  MarineWarrantsCertsSection,
  PoneglyphEventsSection,
} from "@/components/portfolio/RedesignedSections";
import { V6SeaChartSection } from "@/components/portfolio/V6SeaChartSection";
import { V6UnifiedHorizonSection } from "@/components/portfolio/V6UnifiedHorizonSection";
import { PageBar } from "./PageBar";
import { useSite } from "./SiteShell";

export function ProjectsPage() {
  const site = useSite();
  return (
    <BountyBoardProjectsSection
      sectionId="gl-projects"
      titleAs="h1"
      isDark={site.isDark}
      observationOn={site.observationOn}
      armamentOn={site.armamentOn}
      obsBurstKey={site.obsBurstKey}
      onSelectProject={site.openProject}
      onHoverReadout={site.setHoverReadout}
      onActionBurst={site.actionBurst}
    />
  );
}

const HONORS = [
  { id: "gl-events", label: "Hackathons" },
  { id: "gl-certs", label: "Certificates" },
];

export function HonorsPage() {
  const site = useSite();
  const { isDark, gearMode, armamentOn, observationOn, obsBurstKey } = site;
  return (
    <>
      <PageBar title="Honors" sections={HONORS} sticky />
      <PoneglyphEventsSection
        sectionId="gl-events"
        isDark={isDark}
        gearMode={gearMode}
        armamentOn={armamentOn}
        observationOn={observationOn}
        obsBurstKey={obsBurstKey}
        onSelectEvent={site.openEvent}
        onSelectProject={site.openProject}
        onHoverReadout={site.setHoverReadout}
        onActionBurst={site.actionBurst}
      />
      <MarineWarrantsCertsSection
        sectionId="gl-certs"
        isDark={isDark}
        armamentOn={armamentOn}
        observationOn={observationOn}
        onHoverReadout={site.setHoverReadout}
        onActionBurst={site.actionBurst}
      />
    </>
  );
}

const VOYAGE = [
  { id: "gl-seachart", label: "Sea chart" },
  { id: "gl-bounties", label: "Goals" },
];

export function VoyagePage() {
  const { isDark, armamentOn, observationOn, obsBurstKey, gearMode, setHoverReadout } = useSite();
  return (
    <>
      <PageBar title="Voyage" sections={VOYAGE} />
      <V6SeaChartSection
        sectionId="gl-seachart"
        isDark={isDark}
        armamentOn={armamentOn}
        observationOn={observationOn}
        onHoverReadout={setHoverReadout}
      />
      <V6UnifiedHorizonSection
        bountySectionId="gl-bounties"
        isDark={isDark}
        armamentOn={armamentOn}
        observationOn={observationOn}
        obsBurstKey={obsBurstKey}
        gearMode={gearMode}
        onHoverReadout={setHoverReadout}
      />
    </>
  );
}

const CREW = [
  { id: "gl-nakama", label: "Nakama" },
  { id: "gl-comments", label: "Comments" },
];

export function CrewPage() {
  const { isDark, setHoverReadout } = useSite();
  return (
    <>
      <PageBar title="Crew" sections={CREW} />
      <GoingMerryNakamaSection sectionId="gl-nakama" isDark={isDark} onHoverReadout={setHoverReadout} />
      <CommentsSection sectionId="gl-comments" isDark={isDark} onHoverReadout={setHoverReadout} />
    </>
  );
}

export function ArcadePage() {
  const { isDark, setHoverReadout } = useSite();
  return <GrandLineArcade titleAs="h1" isDark={isDark} onHoverReadout={setHoverReadout} />;
}
