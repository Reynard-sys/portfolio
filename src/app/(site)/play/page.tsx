import type { Metadata } from "next";
import { ArcadePage } from "@/components/site/pages/ArcadePageClient";

export const metadata: Metadata = {
  title: "Grand Line Arcade",
  description: "Play King of the Seas, The Great Escape and Davy Back Fight in Reynard Rabanal's Grand Line Arcade.",
};

export default function Page() {
  return <ArcadePage />;
}
