"use client";

import {
  MarineWarrantsCertsSection,
  PoneglyphEventsSection,
} from "@/components/portfolio/RedesignedSections";
import { useCallback, useMemo } from "react";
import { useShown } from "@/lib/content/wording";
import { PageBar } from "../PageBar";
import { SITE_PAGES } from "../siteNav";
import { useSite } from "../SiteShell";

const VOYAGE = SITE_PAGES.find((page) => page.href === "/voyage")!;

const HONORS = [
  { id: "gl-events", label: "Hackathons" },
  { id: "gl-certs", label: "Certificates" },
];

export function HonorsPage() {
  const site = useSite();
  const { isDark, gearMode, armamentOn, observationOn, obsBurstKey, soundOn, setSail } = site;
  const shown = useShown();
  const listed = HONORS.filter(({ id }) => shown(id)).map(({ id }) => id).join();
  const sections = useMemo(() => HONORS.filter(({ id }) => listed.split(",").includes(id)), [listed]);
  const sailAhead = useCallback(() => setSail(VOYAGE, "/voyage#gl-seachart"), [setSail]);
  return (
    <>
      <PageBar title="Honors" sections={sections} sticky />
      {shown("gl-events") && <PoneglyphEventsSection
        sectionId="gl-events"
        isDark={isDark}
        gearMode={gearMode}
        armamentOn={armamentOn}
        observationOn={observationOn}
        obsBurstKey={obsBurstKey}
        soundOn={soundOn}
        onAhead={shown("gl-seachart") ? sailAhead : undefined}
        onSelectEvent={site.openEvent}
        onSelectProject={site.openProject}
        onHoverReadout={site.setHoverReadout}
        onActionBurst={site.actionBurst}
      />}
      {shown("gl-certs") && <MarineWarrantsCertsSection
        sectionId="gl-certs"
        isDark={isDark}
        armamentOn={armamentOn}
        observationOn={observationOn}
        onHoverReadout={site.setHoverReadout}
        onActionBurst={site.actionBurst}
      />}
    </>
  );
}
