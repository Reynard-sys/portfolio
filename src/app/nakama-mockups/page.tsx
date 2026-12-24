"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  Minus,
  Orbit,
  Plus,
  Ship,
  Sparkles,
  Users,
  Waves,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { DevilFruitThemeSwitch } from "@/components/DevilFruitThemeSwitch";
import { NAKAMA_MOCK_CREW } from "@/components/portfolio/nakama-mockups/nakamaMockData";

const loadingFallback = (label: string) => (
  <div className="flex h-[calc(100svh-124px)] min-h-[580px] max-h-[840px] items-center justify-center rounded-[26px] border-[3px] border-border-ink bg-surface shadow-[8px_9px_0_var(--color-shadow-cel)]">
    <div className="text-center">
      <div className="font-display text-xl font-extrabold text-ink">{label}</div>
      <p className="mt-1 font-mono text-xs text-muted">
        Rigging cel-shaded Grand Line WebGL stage...
      </p>
    </div>
  </div>
);

const Barrel3DWebGL = dynamic(
  () =>
    import("@/components/portfolio/nakama-mockups/Barrel3DWebGL").then(
      (mod) => mod.Barrel3DWebGL
    ),
  { ssr: false, loading: () => loadingFallback("Loading 01 · Going Merry Amphitheater...") }
);

const Barrel3DCarousel = dynamic(
  () =>
    import("@/components/portfolio/nakama-mockups/Barrel3DCarousel").then(
      (mod) => mod.Barrel3DCarousel
    ),
  { ssr: false, loading: () => loadingFallback("Loading 02 · 3D Rotunda × Gear 2...") }
);

const Barrel6GHelix = dynamic(
  () =>
    import("@/components/portfolio/nakama-mockups/Barrel6GHelix").then(
      (mod) => mod.Barrel6GHelix
    ),
  { ssr: false, loading: () => loadingFallback("Loading 03 · Knock-Up Stream Helix...") }
);

type ShowcaseKey = "webgl" | "rotunda" | "helix6g";

const TABS: Array<{
  key: ShowcaseKey;
  num: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "webgl", num: "01", label: "Going Merry Amphitheater", icon: Ship },
  { key: "rotunda", num: "02", label: "Sunny Dock × Log Pose", icon: Orbit },
  { key: "helix6g", num: "03", label: "Knock-Up Stream Helix", icon: Waves },
];

const QUICK_CREW_PRESETS = [5, 8, 10, 12, 15] as const;

export default function NakamaMockupsPage() {
  const { theme } = useTheme();
  const isDark = theme === "blackbeard";

  const [activeTab, setActiveTab] = useState<ShowcaseKey>("webgl");
  const [crewSize, setCrewSize] = useState<number>(8);

  const clampedCrewSize = Math.max(5, Math.min(15, crewSize));
  const visibleCrew = useMemo(
    () => NAKAMA_MOCK_CREW.slice(0, clampedCrewSize),
    [clampedCrewSize]
  );

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Ultra-Compact Single-Row Sticky Studio Bar (zero backdrop-blur over WebGL!) */}
      <header className="sticky top-0 z-40 border-b-[3px] border-border-ink bg-canvas">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-6">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rubber-pill inline-flex items-center gap-1.5 rounded-xl border-2 border-border-ink bg-surface px-2.5 py-1 font-mono text-xs font-extrabold text-ink shadow-[2px_2px_0_var(--color-shadow-cel)] hover:text-accent"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Portfolio</span>
            </Link>
            <span className="hidden items-center gap-1.5 font-display text-sm font-extrabold text-ink 2xl:inline-flex">
              <Sparkles className="h-4 w-4 text-punch" />
              Nakama · Grand Line Finalists
            </span>
          </div>

          {/* Top 3 Finalist Mockup Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-2 px-3 py-1 font-mono text-[11px] font-extrabold transition ${
                    selected
                      ? "border-border-ink bg-accent text-on-accent shadow-[2px_2px_0_var(--color-shadow-cel)]"
                      : "border-border-subtle bg-surface text-ink hover:border-border-ink"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>
                    {tab.num} · {tab.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Dynamic 5-15 Crew Size Controls & Theme Toggle */}
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Preview crew size"
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-border-ink bg-surface px-2 py-1 font-mono text-[11px] font-extrabold shadow-[2px_2px_0_var(--color-shadow-cel)]"
            >
              <Users className="hidden h-3.5 w-3.5 text-accent sm:inline" />

              <button
                type="button"
                onClick={() => setCrewSize((s) => Math.max(5, s - 1))}
                disabled={clampedCrewSize <= 5}
                aria-label="Decrease crew size"
                className="grid h-5 w-5 cursor-pointer place-items-center rounded-md border border-border-subtle bg-surface-alt text-ink transition hover:border-border-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Minus className="h-3 w-3" />
              </button>

              <input
                type="range"
                min={5}
                max={15}
                step={1}
                value={clampedCrewSize}
                data-crew-slider="true"
                aria-label="Preview crew size slider (5 to 15)"
                onChange={(e) => setCrewSize(Number(e.target.value))}
                className="h-1.5 w-16 cursor-pointer accent-[var(--color-accent-primary)] sm:w-20"
              />

              <button
                type="button"
                onClick={() => setCrewSize((s) => Math.min(15, s + 1))}
                disabled={clampedCrewSize >= 15}
                aria-label="Increase crew size"
                className="grid h-5 w-5 cursor-pointer place-items-center rounded-md border border-border-subtle bg-surface-alt text-ink transition hover:border-border-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-3 w-3" />
              </button>

              <span className="min-w-[2.4ch] rounded-md bg-accent px-1.5 py-0.5 text-center text-[10.5px] font-extrabold tabular-nums text-on-accent">
                {clampedCrewSize}
              </span>

              <div className="hidden items-center gap-0.5 border-l border-border-subtle pl-1.5 xl:flex">
                {QUICK_CREW_PRESETS.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setCrewSize(size)}
                    className={`cursor-pointer rounded-md px-1.5 py-0.5 text-[10px] transition ${
                      clampedCrewSize === size
                        ? "bg-punch text-white"
                        : "text-muted hover:bg-surface-alt hover:text-ink"
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <DevilFruitThemeSwitch />
          </div>
        </div>
      </header>

      {/* 100% Single-Viewport Full-Bleed Showcase Container (Zero Scroll Needed!) */}
      <main className="mx-auto max-w-[1440px] px-3 py-2.5 sm:px-6 sm:py-3.5">
        {activeTab === "webgl" && (
          <Barrel3DWebGL crew={visibleCrew} isDark={isDark} />
        )}
        {activeTab === "rotunda" && (
          <Barrel3DCarousel crew={visibleCrew} isDark={isDark} />
        )}
        {activeTab === "helix6g" && (
          <Barrel6GHelix crew={visibleCrew} isDark={isDark} />
        )}
      </main>
    </div>
  );
}
