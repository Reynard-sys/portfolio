"use client";

import { GrandLineArcade } from "@/components/portfolio/GrandLineArcade";
import { useSite } from "../SiteShell";

export function ArcadePage() {
  const { isDark, setHoverReadout } = useSite();
  return <GrandLineArcade titleAs="h1" isDark={isDark} onHoverReadout={setHoverReadout} />;
}
