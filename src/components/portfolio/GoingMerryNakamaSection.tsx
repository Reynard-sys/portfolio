"use client";

import React, { useMemo } from "react";
import { Compass, Users } from "lucide-react";
import { RubberScrollReveal } from "./RubberScroll";
import { ViewportStageGuard } from "./ViewportStageGuard";
import { Barrel3DWebGL } from "./nakama-mockups/Barrel3DWebGL";
import { NAKAMA_MOCK_CREW } from "./nakama-mockups/nakamaMockData";

/**
 * SECTION 10 · SAIL WITH MY NAKAMA (Friends Portfolio Showcase)
 * Powered by the Going Merry 3D Amphitheater engine (#1).
 * Placed right after Contact as a generous community finale so recruiters
 * experience Reynard's full pitch & Contact CTA uninterrupted before exploring
 * his developer friends' portfolios.
 */
export function GoingMerryNakamaSection({
  sectionId = "gl-nakama",
  isDark,
  armamentOn = false,
  observationOn = false,
  onHoverReadout,
}: {
  sectionId?: string;
  isDark: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  onHoverReadout?: (text: string) => void;
}) {
  // 9 crew = ideal 2-tier Going Merry Amphitheater formation (5 front + 4 elevated back)
  // with crisp billboard legibility and instant hover preview dossier before clicking.
  const featuredCrew = useMemo(() => NAKAMA_MOCK_CREW.slice(0, 9), []);

  return (
    <section
      id={sectionId}
      aria-labelledby="nakama-title"
      className="scroll-mt-[84px] border-t-[3px] border-border-ink bg-surface-alt py-14 sm:py-20"
      style={{
        backgroundImage:
          "radial-gradient(color-mix(in srgb, var(--color-accent-primary) 10%, transparent) 1px, transparent 1.3px)",
        backgroundSize: "10px 10px",
      }}
      onMouseEnter={() =>
        onHoverReadout?.("OBSERVATION · GOING MERRY NAKAMA AMPHITHEATER")
      }
    >
      <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <RubberScrollReveal direction="up">
          <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-1 font-mono text-xs font-extrabold ${
                  armamentOn
                    ? "border-[#FBBF24] bg-black/85 text-[#FDE047]"
                    : observationOn
                      ? "border-sky-400 bg-surface text-sky-600 dark:text-sky-300"
                      : "border-border-ink bg-surface text-accent"
                }`}
              >
                <Users className="size-4 text-punch" />
                {armamentOn
                  ? "KOKA · GRAND FLEET CREW ROLL"
                  : "CREW ROLL · FRIENDS' PORTFOLIOS"}
              </span>
              <h2
                id="nakama-title"
                className="mt-3 font-display text-[36px] leading-[1.04] font-extrabold tracking-[-0.03em] text-ink sm:text-[48px]"
              >
                Sail With My Nakama
              </h2>
              <p className="gear-scalable-copy mt-2.5 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
                Great software is never built alone. Board the Going Merry to
                preview and visit the portfolios of the engineers, designers,
                and hackathon teammates I sail alongside—hover any 3D card for a
                live site preview, or stomp the oak barrel to pledge the crew.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 rounded-xl border-2 border-border-ink bg-surface px-3.5 py-2 font-mono text-xs font-extrabold text-ink shadow-[3px_3px_0_var(--color-shadow-cel)]">
                <Compass className="h-4 w-4 text-accent" />
                <span>{featuredCrew.length} Crew Portfolios</span>
                <span className="text-muted">·</span>
                <span className="text-punch">Live Preview</span>
              </div>
            </div>
          </div>
        </RubberScrollReveal>

        <div data-dominion="">
          <ViewportStageGuard
            isDark={isDark}
            label="Going Merry · Friends Portfolio Amphitheater"
            sublabel="Hoisting the mainsail & loading nakama portfolios..."
            heightClassName="h-[640px] sm:h-[700px] lg:h-[740px]"
            accentHex="#D91B7A"
          >
            <Barrel3DWebGL
              crew={featuredCrew}
              isDark={isDark}
              embedded
              stageBadge="GOING MERRY DECK · NAKAMA AMPHITHEATER · DRAG TO ORBIT"
            />
          </ViewportStageGuard>
        </div>
      </div>
    </section>
  );
}
