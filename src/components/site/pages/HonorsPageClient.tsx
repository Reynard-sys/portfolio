"use client";

import {
  MarineWarrantsCertsSection,
  PoneglyphEventsSection,
} from "@/components/portfolio/RedesignedSections";
import { PageBar } from "../PageBar";
import { useSite } from "../SiteShell";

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
