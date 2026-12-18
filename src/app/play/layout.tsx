import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Grand Line Arcade", template: "%s | Grand Line Arcade" },
  description:
    "Play King of the Seas, The Great Escape and Davy Back Fight in Reynard Rabanal’s Grand Line Arcade.",
};

export default function ArcadeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
