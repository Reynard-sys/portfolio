"use client";

import { CommentsSection } from "@/components/portfolio/CommentsSection";
import { GoingMerryNakamaSection } from "@/components/portfolio/GoingMerryNakamaSection";
import { PageBar } from "../PageBar";
import { useSite } from "../SiteShell";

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
