"use client";

import { CommentsSection } from "@/components/portfolio/CommentsSection";
import { GoingMerryNakamaSection } from "@/components/portfolio/GoingMerryNakamaSection";
import { useMemo } from "react";
import { useShown } from "@/lib/content/wording";
import { PageBar } from "../PageBar";
import { useSite } from "../SiteShell";

const CREW = [
  { id: "gl-nakama", label: "Nakama" },
  { id: "gl-comments", label: "Comments" },
];

export function CrewPage() {
  const { isDark, setHoverReadout } = useSite();
  const shown = useShown();
  const listed = CREW.filter(({ id }) => shown(id)).map(({ id }) => id).join();
  const sections = useMemo(() => CREW.filter(({ id }) => listed.split(",").includes(id)), [listed]);
  return (
    <>
      <PageBar title="Crew" sections={sections} />
      {shown("gl-nakama") && <GoingMerryNakamaSection sectionId="gl-nakama" isDark={isDark} onHoverReadout={setHoverReadout} />}
      {shown("gl-comments") && <CommentsSection sectionId="gl-comments" isDark={isDark} onHoverReadout={setHoverReadout} />}
    </>
  );
}
