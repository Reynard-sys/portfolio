import type { Metadata } from "next";
import { ProjectsPage } from "@/components/site/pages/ProjectsPageClient";

export const metadata: Metadata = {
  title: "Projects",
  description: "Every build by Reynard John Rabanal, from SnappyStrip and DeskAtlas to computer vision, Web3 and security work, with case studies and code.",
};

export default function Page() {
  return <ProjectsPage />;
}
