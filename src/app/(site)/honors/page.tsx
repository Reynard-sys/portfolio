import type { Metadata } from "next";
import { HonorsPage } from "@/components/site/pages/HonorsPageClient";

export const metadata: Metadata = {
  title: "Honors",
  description: "Hackathons, community events and certificates earned by Reynard John Rabanal.",
};

export default function Page() {
  return <HonorsPage />;
}
