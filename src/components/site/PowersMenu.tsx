"use client";

import React, { useRef, type ReactNode } from "react";
import { Cloud, Eye, Flame, Shield, Volume2, VolumeX, X, Zap, type LucideIcon } from "lucide-react";
import { PORTFOLIO_GEARS, type GearLevel, type HakiKind } from "@/components/portfolio/portfolioData";
import type { AudioPlaybackState } from "@/lib/siteAudio";

export const PANEL_ID = "powers-panel";

export const GEAR_EFFECT: Record<GearLevel, string> = {
  0: "The plain site",
  2: "Super speed",
  3: "Giant type",
  4: "Spring bounce",
  5: "Drums of Liberation",
};

export const HAKI: { id: HakiKind; label: string; effect: string; icon: LucideIcon; on: string }[] = [
  { id: "observation", label: "Observation", effect: "X-ray cursor", icon: Eye, on: "border-[#D91B7A] bg-[#D91B7A] text-white" },
  { id: "armament", label: "Armament", effect: "Hardened", icon: Shield, on: "border-[#FBBF24] bg-[#07050C] text-[#FDE047]" },
  { id: "conqueror", label: "Conqueror", effect: "Shockwaves", icon: Zap, on: "border-[#DC2626] bg-[#DC2626] text-white" },
];

const TILE =
  "flex min-h-13 cursor-pointer flex-col justify-center rounded-xl border-2 px-3 py-2 text-left transition-[transform,background-color,border-color] duration-150 active:scale-[0.97]";
const TILE_OFF = "border-border-subtle bg-surface-alt text-ink hover:border-border-ink";

function Row({
  icon,
  label,
  hint,
  on,
  onToggle,
}: {
  icon: ReactNode;
  label: string;
  hint: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className="group flex min-h-13 w-full cursor-pointer items-center gap-3 text-left"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-alt text-accent">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-tight font-bold text-ink">{label}</span>
        <span className="block text-[13px] leading-tight text-muted">{hint}</span>
      </span>
      <span
        aria-hidden="true"
        className="h-7 w-12 shrink-0 rounded-full border-2 border-border-ink bg-surface-alt p-0.5 transition-colors group-aria-checked:bg-accent"
      >
        <span className="block size-5 rounded-full bg-ink transition-transform group-aria-checked:translate-x-5 group-aria-checked:bg-on-accent" />
      </span>
    </button>
  );
}

export interface PowersProps {
  gearMode: GearLevel;
  onSelectGear: (next: GearLevel, el: Element | null) => void;
  activeHaki: HakiKind | null;
  onSelectHaki: (next: HakiKind | null, el: Element | null) => void;
  companionEnabled: boolean;
  onToggleCompanion: () => void;
  soundOn: boolean;
  audioState: AudioPlaybackState;
  onToggleSound: () => void;
}

/**
 * Every playful mode in one place: Gears, Haki, playable Luffy and music. It is a
 * native popover, so it closes on Escape or an outside tap and hands focus back.
 */
export const PowersMenu = React.memo(function PowersMenu({
  gearMode,
  onSelectGear,
  activeHaki,
  onSelectHaki,
  companionEnabled,
  onToggleCompanion,
  soundOn,
  audioState,
  onToggleSound,
}: PowersProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const gear = PORTFOLIO_GEARS.find((g) => g.level === gearMode);
  const haki = HAKI.find((h) => h.id === activeHaki);
  const audible = soundOn && audioState !== "waiting-gesture";
  const active = [gearMode ? `Gear ${gearMode}` : "", haki?.label ?? "", companionEnabled ? "Luffy" : ""].filter(Boolean);

  // The page plays the change, so the panel gets out of its way
  const use = (apply: (el: Element | null) => void) => {
    const pill = panelRef.current?.dataset.from === "dock" && document.querySelector(".powers-pill");
    panelRef.current?.hidePopover();
    apply(pill || triggerRef.current);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        popoverTarget={PANEL_ID}
        onClick={() => { if (panelRef.current) panelRef.current.dataset.from = "header"; }}
        aria-label={active.length ? `Powers, ${active.join(" and ")} on` : "Powers"}
        className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-border-ink bg-surface font-display text-[15px] font-extrabold text-ink hover:bg-surface-alt md:w-auto md:px-3.5"
        style={gearMode && gear ? { backgroundColor: gear.accentHex, color: "#fff" } : undefined}
      >
        {haki ? (
          <haki.icon className="size-[18px]" aria-hidden="true" />
        ) : companionEnabled ? (
          <Cloud className="size-[18px]" aria-hidden="true" />
        ) : (
          <Flame className={`size-[18px] ${gearMode ? "" : "text-punch"}`} aria-hidden="true" />
        )}
        <span className="hidden md:inline">{gearMode ? `Gear ${gearMode}` : (haki?.label ?? "Powers")}</span>
      </button>

      <div
        ref={panelRef}
        id={PANEL_ID}
        popover="auto"
        role="dialog"
        aria-label="Powers"
        className="powers-panel m-0 w-auto overflow-y-auto overscroll-contain rounded-2xl border-[3px] border-border-ink bg-surface p-4 text-ink shadow-[6px_7px_0_var(--color-shadow-cel)] backdrop:bg-transparent max-sm:backdrop:bg-[var(--color-scrim)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight">Powers</h2>
            <p className="text-sm text-muted">Change how the site looks and moves.</p>
          </div>
          <button
            type="button"
            popoverTarget={PANEL_ID}
            popoverTargetAction="hide"
            aria-label="Close powers"
            className="-mt-1 -mr-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-ink hover:bg-surface-alt"
          >
            <X className="size-5" />
          </button>
        </div>

        <h3 id="powers-gears" className="mt-4 mb-2 text-sm font-bold text-ink">
          Gears
        </h3>
        <div role="group" aria-labelledby="powers-gears" className="grid grid-cols-2 gap-2">
          {PORTFOLIO_GEARS.map((g) => {
            const on = g.level === gearMode;
            return (
              <button
                key={g.level}
                type="button"
                aria-pressed={on}
                onClick={() => use((el) => onSelectGear(g.level, el))}
                className={`${TILE} ${on ? "border-border-ink text-white" : TILE_OFF} ${g.level === 0 ? "col-span-2" : ""}`}
                style={on ? { backgroundColor: g.accentHex } : undefined}
              >
                <span className="font-display text-[15px] leading-tight font-extrabold">
                  {g.level ? `Gear ${g.level}` : "Base"}
                </span>
                <span className={`text-[13px] leading-tight ${on ? "text-white" : "text-muted"}`}>{GEAR_EFFECT[g.level]}</span>
              </button>
            );
          })}
        </div>

        <h3 id="powers-haki" className="mt-4 mb-2 text-sm font-bold text-ink">
          Haki
        </h3>
        <div role="group" aria-labelledby="powers-haki" className="grid grid-cols-3 gap-2">
          {HAKI.map(({ id, label, effect, icon: Icon, on }) => {
            const checked = activeHaki === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={checked}
                onClick={() => use((el) => onSelectHaki(checked ? null : id, el))}
                className={`${TILE} items-center px-1.5 text-center ${checked ? on : TILE_OFF}`}
              >
                <Icon className="mb-1 size-4" aria-hidden="true" />
                <span className="text-[13px] leading-tight font-bold">{label}</span>
                <span className={`text-xs leading-tight ${checked ? "" : "text-muted"}`}>{effect}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid gap-1.5 border-t-2 border-border-subtle pt-3">
          <Row
            icon={<Cloud className="size-5" />}
            label="Play as Luffy"
            hint="Run and jump across the page"
            on={companionEnabled}
            onToggle={() => use(onToggleCompanion)}
          />
          <Row
            icon={soundOn ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
            label="Music"
            hint={gearMode === 5 ? "Drums of Liberation" : "Calm background lo-fi"}
            on={audible}
            onToggle={onToggleSound}
          />
        </div>
      </div>
    </>
  );
});
