"use client";

import { V6SeaChartSection } from "@/components/portfolio/V6SeaChartSection";
import { V6UnifiedHorizonSection } from "@/components/portfolio/V6UnifiedHorizonSection";
import { useMemo } from "react";
import { useShown } from "@/lib/content/wording";
import { PageBar } from "../PageBar";
import { useSite } from "../SiteShell";

const VOYAGE = [
  { id: "gl-seachart", label: "Sea chart" },
  { id: "gl-bounties", label: "Goals" },
];

export function VoyagePage() {
  const { isDark, armamentOn, observationOn, obsBurstKey, gearMode, setHoverReadout } = useSite();
  const shown = useShown();
  const listed = VOYAGE.filter(({ id }) => shown(id)).map(({ id }) => id).join();
  const sections = useMemo(() => VOYAGE.filter(({ id }) => listed.split(",").includes(id)), [listed]);
  return (
    <>
      <PageBar title="Voyage" sections={sections} />
      {shown("gl-seachart") && <V6SeaChartSection
        sectionId="gl-seachart"
        isDark={isDark}
        armamentOn={armamentOn}
        observationOn={observationOn}
        onHoverReadout={setHoverReadout}
      />}
      {shown("gl-bounties") && <V6UnifiedHorizonSection
        bountySectionId="gl-bounties"
        isDark={isDark}
        armamentOn={armamentOn}
        observationOn={observationOn}
        obsBurstKey={obsBurstKey}
        gearMode={gearMode}
        onHoverReadout={setHoverReadout}
      />}
    </>
  );
}
