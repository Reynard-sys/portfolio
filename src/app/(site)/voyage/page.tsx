import type { Metadata } from "next";
import { VoyagePage } from "@/components/site/pages/VoyagePageClient";

export const metadata: Metadata = {
  title: "Voyage",
  description: "The events and goals ahead for Reynard John Rabanal, plotted on a sea chart.",
};

export default function Page() {
  return <VoyagePage />;
}
