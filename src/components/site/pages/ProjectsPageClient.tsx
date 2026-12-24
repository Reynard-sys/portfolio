"use client";

import { BountyBoardProjectsSection } from "@/components/portfolio/RedesignedSections";
import { useSite } from "../SiteShell";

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
