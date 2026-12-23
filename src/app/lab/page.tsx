"use client";

import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { DevilFruitThemeSwitch } from "@/components/DevilFruitThemeSwitch";
import { NavigatorChartDesk } from "@/components/portfolio/OnePieceContainers";
import { V6SeaChartSection } from "@/components/portfolio/V6SeaChartSection";
import { V6UnifiedHorizonSection } from "@/components/portfolio/V6UnifiedHorizonSection";

export default function LabPage() {
  const { theme } = useTheme();
  const isDark = theme === "blackbeard";

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-40 h-[72px] border-b-[3px] border-border-ink bg-canvas">
        <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="rubber-pill inline-flex items-center gap-2 rounded-xl border-2 border-border-ink bg-surface px-3.5 py-2 font-mono text-xs font-extrabold text-ink shadow-[3px_3px_0_var(--color-shadow-cel)] hover:text-accent"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Portfolio
          </Link>

          <div className="hidden items-center gap-2 font-display text-base font-extrabold text-ink sm:flex">
            <Compass className="h-5 w-5 text-accent" />
            Grand Line Lab &amp; Navigator&apos;s Desk
          </div>

          <DevilFruitThemeSwitch />
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] space-y-12 px-4 py-10 sm:px-6 lg:px-8">
        <NavigatorChartDesk
          isDark={isDark}
          title="Nami's Navigator Chart & Interactive Lab"
          subtitle="Experimental One Piece playground: live Voyage Sea Chart, upcoming Bounty Goals, and the Tavern Guestbook."
        >
          <div className="space-y-12">
            <V6SeaChartSection
              sectionId="lab-seachart"
              isDark={isDark}
              armamentOn={false}
              observationOn={false}
            />

            <V6UnifiedHorizonSection
              bountySectionId="lab-bounties"
              isDark={isDark}
              armamentOn={false}
              observationOn={false}
              gearMode={0}
            />
          </div>
        </NavigatorChartDesk>
      </main>
    </div>
  );
}
