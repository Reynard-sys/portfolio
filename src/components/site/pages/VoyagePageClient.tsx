"use client";

import { V6SeaChartSection } from "@/components/portfolio/V6SeaChartSection";
import { V6UnifiedHorizonSection } from "@/components/portfolio/V6UnifiedHorizonSection";
import { PageBar } from "../PageBar";
import { useSite } from "../SiteShell";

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
