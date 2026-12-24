import type { Metadata } from "next";
import { CrewPage } from "@/components/site/pages/CrewPageClient";

export const metadata: Metadata = {
  title: "Crew",
  description: "Portfolios of the friends Reynard John Rabanal builds with, and comments from visitors.",
};

export default function Page() {
  return <CrewPage />;
}
