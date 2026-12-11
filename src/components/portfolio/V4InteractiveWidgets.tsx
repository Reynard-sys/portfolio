"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Anchor,
  Check,
  Compass,
  Copy,
  Drum,
  Eye,
  Flame,
  Gauge,
  MessageSquarePlus,
  Newspaper,
  Search,
  Send,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import {
  BOUNTY_ERAS,
  CREW_MATCHER_ROLES,
  INITIAL_GUESTBOOK_ENTRIES,
  MOCKUP_GEARS,
  MOCKUP_NOW_STATUS,
  PLAYABLE_GEARS,
  type BountyEra,
  type CrewMatcherRole,
  type GearLevel,
  type GuestbookEntry,
  type HakiKind,
} from "./portfolioData";
import { StrawHatDenDenMushi } from "./OnePieceArt";
import { ArmamentShineOverlay } from "./HakiEffects";
import { fireGear5Pop, scrollToSection } from "./sakugaHelpers";
import {
  stopAllSiteAudio,
  syncSiteAudio,
  type AudioPlaybackState,
} from "@/lib/siteAudio";
import type {
  SakugaButtonElement,
  SakugaInputElement,
  SakugaToastElement,
} from "@/types/sakuga";

/* =========================================================
   1. DRUMS OF LIBERATION SEAMLESS WEB AUDIO LOOP + BEAT SYNC
   Plays the optimized, tempo-locked Drums of Liberation track
   (115.94 BPM -> 259ms eighth-note DOOM·DUT·DA·DA pulse) whenever
   Gear 5 is active and sound is enabled!
   ========================================================= */
export function useDrumsBeatAudio(gear5Active: boolean, soundEnabled: boolean) {
  const [beatIndex, setBeatIndex] = useState(0);

  useEffect(() => {
    syncSiteAudio(gear5Active ? "drums" : "lofi", soundEnabled);
    if (!gear5Active) {
      setBeatIndex(0);
      return;
    }

    let step = 0;
    const interval = window.setInterval(() => {
      setBeatIndex(step);
      step = (step + 1) % 4;
    }, 259);

    return () => {
      window.clearInterval(interval);
    };
  }, [gear5Active, soundEnabled]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      stopAllSiteAudio();
    };
  }, []);

  const beatWords = ["DOOM", "DUT", "DA", "DA"] as const;
  return { beatIndex, beatWord: beatWords[beatIndex] };
}

/* =========================================================
   2. HEADER GEAR 5 (DRUMS) QUICK CONTROL — REPLACES OLD DRUMS TOGGLE!
   ========================================================= */
const DRUM_BEAT_WORDS = ["DOOM", "DUT", "DA", "DA"] as const;

export function Gear5HeaderControl({
  gearMode,
  soundOn,
  audioState = "playing",
  onToggleGear5,
  onToggleSound,
}: {
  gearMode: GearLevel;
  soundOn: boolean;
  audioState?: AudioPlaybackState;
  onToggleGear5: (el: Element | null) => void;
  onToggleSound: () => void;
}) {
  const isGear5 = gearMode === 5;
  const beatSpanRef = useRef<HTMLSpanElement | null>(null);
  const isAudiblyOn = soundOn && audioState !== "waiting-gesture";

  useEffect(() => {
    if (!isGear5) return;

    let step = 0;
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      const el = beatSpanRef.current;
      if (el) {
        el.textContent = `GEAR 5 · ${DRUM_BEAT_WORDS[step]}!`;
      }
      step = (step + 1) % 4;
    }, 259);

    return () => {
      window.clearInterval(interval);
    };
  }, [isGear5]);

  const soundTooltip = isGear5
    ? isAudiblyOn
      ? "Mute Drums"
      : "Play Drums"
    : isAudiblyOn
    ? "Mute BGM"
    : "Play BGM";

  const soundAriaLabel = isGear5
    ? isAudiblyOn
      ? "Mute Gear 5 drums audio"
      : "Play Gear 5 drums beat audio"
    : isAudiblyOn
    ? "Mute background music"
    : "Play background music";

  return (
    <div className="inline-flex items-center gap-1">
      <sakuga-tooltip
        wrap="true"
        placement="bottom"
        text={isGear5 ? "Exit Gear 5" : "Gear 5 Drums"}
        className="inline-flex"
      >
        <button
          type="button"
          role="switch"
          aria-checked={isGear5}
          onClick={(e) => onToggleGear5(e.currentTarget)}
          className={`rubber-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-full border-2 px-3 py-1 font-mono text-xs font-extrabold transition-colors ${
            isGear5
              ? "border-border-ink bg-accent text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
              : "border-border-ink bg-surface text-ink shadow-[2px_2px_0_var(--color-shadow-cel)] hover:bg-surface-alt"
          }`}
        >
          <Drum className={`h-3.5 w-3.5 ${isGear5 ? "animate-g5-boing" : "text-punch"}`} />
          <span ref={beatSpanRef} className="hidden sm:inline">
            {isGear5 ? "GEAR 5 · DOOM!" : "GEAR 5"}
          </span>
        </button>
      </sakuga-tooltip>

      <sakuga-tooltip
        wrap="true"
        placement="bottom"
        text={soundTooltip}
        className="inline-flex"
      >
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundAriaLabel}
          aria-pressed={isAudiblyOn}
          className="rubber-pill grid h-[38px] w-[38px] place-items-center rounded-full border-2 border-border-ink bg-surface text-ink shadow-[2px_2px_0_var(--color-shadow-cel)] hover:bg-surface-alt"
        >
          {isAudiblyOn ? (
            <Volume2 className="h-3.5 w-3.5 text-punch" />
          ) : soundOn ? (
            <Volume2 className="h-3.5 w-3.5 text-muted" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-muted" />
          )}
        </button>
      </sakuga-tooltip>
    </div>
  );
}

/* =========================================================
   3. GLOBAL SITE GEAR SHIFTER HUD (Loved from Mockup 1 — Retained in EVERY Mockup!)
   ========================================================= */
export function GlobalSiteGearShifterHud({
  gearMode,
  drumSound,
  onShiftGear,
  onToggleDrumSound,
}: {
  gearMode: GearLevel;
  drumSound: boolean;
  onShiftGear: (next: GearLevel, el: Element | null) => void;
  onToggleDrumSound: () => void;
}) {
  const activeGearSpec =
    MOCKUP_GEARS.find((g) => g.level === gearMode) ?? MOCKUP_GEARS[0];

  return (
    <div className="manga-panel gear-reactive-frame mt-6 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-extrabold text-ink">
          <Gauge className="h-4 w-4 text-accent" />
          GLOBAL SITE GEAR SHIFTER
        </span>
        <div className="flex items-center gap-2">
          {gearMode === 5 && (
            <button
              type="button"
              onClick={onToggleDrumSound}
              className="inline-flex items-center gap-1 rounded-full border border-border-ink bg-surface-alt px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-ink hover:bg-accent hover:text-on-accent"
            >
              {drumSound ? (
                <>
                  <Volume2 className="h-3 w-3 text-punch" /> Beat ON
                </>
              ) : (
                <>
                  <VolumeX className="h-3 w-3 text-muted" /> Beat Audio
                </>
              )}
            </button>
          )}
          <span
            className="rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-white"
            style={{ backgroundColor: activeGearSpec.accentHex }}
          >
            {activeGearSpec.code} · {activeGearSpec.domain}
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {MOCKUP_GEARS.map((g) => {
          const active = g.level === gearMode;
          const shortSub =
            g.level === 0
              ? "Calm Default"
              : g.level === 2
              ? "5× Jet Scroll"
              : g.level === 3
              ? "Balloon Hover"
              : g.level === 4
              ? "Red Armor Coil"
              : "Nika Drums!";

          return (
            <button
              key={g.level}
              type="button"
              onClick={(e) => onShiftGear(g.level, e.currentTarget)}
              className={`rubber-pill flex flex-col items-start rounded-xl border-2 px-2.5 py-2 text-left transition-[transform,background-color,border-color,color] duration-150 ${
                active
                  ? "border-border-ink text-white shadow-[3px_3px_0_var(--color-stroke-ink)]"
                  : "border-border-ink bg-surface-alt text-ink hover:bg-surface"
              }`}
              style={active ? { backgroundColor: g.accentHex } : undefined}
            >
              <span className="font-mono text-xs font-extrabold">{g.code}</span>
              <span
                className={`mt-0.5 text-[10px] font-semibold leading-tight ${
                  active ? "text-white/90" : "text-muted"
                }`}
              >
                {shortSub}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-2.5 text-xs font-medium text-muted">
        <Sparkles className="mr-1 inline h-3.5 w-3.5 text-punch" />
        {activeGearSpec.behaviorDesc}
      </p>
    </div>
  );
}

/* =========================================================
   4. FUNCTIONAL HAKI RADIO BELT (Strictly Mutually Exclusive — Max 1 Active!)
   ========================================================= */
export function FunctionalHakiBelt({
  activeHaki,
  onSelectHaki,
}: {
  activeHaki: HakiKind | null;
  onSelectHaki: (next: HakiKind | null, el: Element | null) => void;
}) {
  const options: Array<{
    id: HakiKind;
    label: string;
    icon: typeof Eye;
    activeClass: string;
    tip: string;
  }> = [
    {
      id: "observation",
      label: "Observation X-Ray",
      icon: Eye,
      activeClass:
        "border-[#D91B7A] bg-[#D91B7A] text-white shadow-[3px_3px_0_var(--color-stroke-ink)]",
      tip: "X-Ray Cursor",
    },
    {
      id: "armament",
      label: "Armament Koka",
      icon: Shield,
      activeClass:
        "border-[#FBBF24] bg-[#07050C] text-[#FDE047] shadow-[3px_3px_0_#F59E0B]",
      tip: "Armament Hardened Specs",
    },
    {
      id: "conqueror",
      label: "Conqueror Spotlight",
      icon: Zap,
      activeClass:
        "border-[#DC2626] bg-[#DC2626] text-white shadow-[3px_3px_0_#1B1136]",
      tip: "Flagship Spotlight",
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="radiogroup"
        aria-label="Exclusive Haki Power Selector"
        className="flex flex-wrap items-center gap-2"
      >
        {options.map((opt) => {
          const checked = activeHaki === opt.id;
          const Icon = opt.icon;
          return (
            <sakuga-tooltip
              key={opt.id}
              wrap="true"
              placement="top"
              text={opt.tip}
              className="inline-flex"
            >
              <button
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={(e) => onSelectHaki(checked ? null : opt.id, e.currentTarget)}
                className={`rubber-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-full border-2 px-3.5 py-1.5 font-mono text-xs font-extrabold transition-colors ${
                  checked
                    ? opt.activeClass
                    : "border-border-ink bg-surface text-ink hover:bg-surface-alt"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full border-2 ${
                    checked
                      ? "border-white bg-white"
                      : "border-current bg-transparent"
                  }`}
                />
                <Icon className="h-3.5 w-3.5" />
                <span>{opt.label}</span>
              </button>
            </sakuga-tooltip>
          );
        })}

        {activeHaki && (
          <sakuga-tooltip
            wrap="true"
            placement="top"
            text="Disable Haki"
            className="inline-flex"
          >
            <button
              type="button"
              onClick={(e) => onSelectHaki(null, e.currentTarget)}
              className="rubber-pill inline-flex min-h-[38px] items-center gap-1 rounded-full border-2 border-border-subtle bg-surface-alt px-3 py-1.5 font-mono text-[11px] font-extrabold text-muted hover:border-border-ink hover:text-ink"
            >
              <X className="h-3 w-3" />
              Off
            </button>
          </sakuga-tooltip>
        )}
      </div>
    </div>
  );
}

/* =========================================================
   5. CREW GUESTBOOK WIDGET + "VIEW ALL MESSAGES" ARCHIVE MODAL
   Shows latest 3 messages on card + searchable full Ship's Logbook modal!
   ========================================================= */
export function CrewGuestbookWidget({ armamentOn = false }: { armamentOn?: boolean }) {
  const [entries, setEntries] = useState<GuestbookEntry[]>(INITIAL_GUESTBOOK_ENTRIES);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [showAllModal, setShowAllModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!showAllModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowAllModal(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showAllModal]);

  const handleSign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !msg.trim()) return;
    setEntries((prev) => [
      {
        id: `g-${Date.now()}`,
        name: name.trim(),
        role: "Visiting Crew",
        msg: msg.trim(),
        time: "Just now",
        crewTag: "Grand Fleet",
      },
      ...prev,
    ]);
    setName("");
    setMsg("");
  };

  const previewEntries = entries.slice(0, 3);
  const q = searchQuery.trim().toLowerCase();
  const filteredEntries = q
    ? entries.filter((entry) =>
        `${entry.name} ${entry.role} ${entry.msg} ${entry.crewTag ?? ""}`
          .toLowerCase()
          .includes(q)
      )
    : entries;

  return (
    <>
      <div
        className={`manga-panel gear-reactive-frame relative flex h-full flex-col justify-between p-6 sm:p-7 ${
          armamentOn ? "haki-armament-surface" : ""
        }`}
      >
        <ArmamentShineOverlay active={armamentOn} />
        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-border-subtle pb-4">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-5 w-5 text-accent" />
              <h3
                className={`font-display text-xl font-extrabold ${
                  armamentOn ? "text-white" : "text-ink"
                }`}
              >
                Grand Line Crew Guestbook
              </h3>
            </div>
            <button
              type="button"
              onClick={(e) => {
                fireGear5Pop(e.currentTarget, { sfxText: "BIG NEWS!!" });
                setShowAllModal(true);
              }}
              className={`rubber-pill inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-1 font-mono text-[10px] font-extrabold transition-colors ${
                armamentOn
                  ? "border-[#FCD34D]/70 bg-black/55 text-[#FCD34D] hover:bg-[#FCD34D] hover:text-black"
                  : "border-border-ink bg-surface-alt text-accent hover:bg-accent hover:text-on-accent"
              }`}
            >
              <span>VIEW ALL ({entries.length})</span>
            </button>
          </div>

          <form onSubmit={handleSign} className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name / handle"
              className="rounded-xl border-2 border-border-ink bg-surface-alt px-3 py-2 text-xs font-semibold text-ink placeholder:text-muted sm:col-span-4"
            />
            <input
              type="text"
              value={msg}
              onChange={(e) => setMsg(e.target.value)}
              placeholder="Leave a note on the ship's log..."
              className="rounded-xl border-2 border-border-ink bg-surface-alt px-3 py-2 text-xs font-semibold text-ink placeholder:text-muted sm:col-span-6"
            />
            <button
              type="submit"
              onClick={(e) => {
                if (name.trim() && msg.trim()) {
                  fireGear5Pop(e.currentTarget, {
                    sfxText: "SUUUUPER!!",
                    withDonut: true,
                  });
                }
              }}
              className="rubber-pill inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-border-ink bg-accent px-3 py-2 font-mono text-xs font-extrabold text-on-accent sm:col-span-2"
            >
              <Send className="h-3.5 w-3.5" />
              Sign
            </button>
          </form>

          <div className="mt-4 space-y-2.5">
            {previewEntries.map((entry) => (
              <div
                key={entry.id}
                className={`animate-g5-boing flex flex-wrap items-baseline justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                  armamentOn
                    ? "border-white/20 bg-black/50 text-white"
                    : "border-border-subtle bg-surface-alt"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <span
                    className={`font-display font-extrabold ${
                      armamentOn ? "text-white" : "text-ink"
                    }`}
                  >
                    {entry.name}
                  </span>
                  <span className="ml-2 rounded bg-surface px-1.5 py-0.5 font-mono text-[9px] font-bold text-accent">
                    {entry.role}
                  </span>
                  <p className={`mt-1 ${armamentOn ? "text-white/80" : "text-muted"}`}>
                    {entry.msg}
                  </p>
                </div>
                <span className={`font-mono text-[10px] ${armamentOn ? "text-[#C4B5FD]" : "text-muted"}`}>
                  {entry.time}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Dedicated Footer Option to Inspect All Guestbook Messages */}
        <div className="relative z-10 mt-4 flex items-center justify-between gap-2 border-t-2 border-dashed border-border-subtle pt-3.5">
          <span
            className={`font-mono text-[10px] font-bold ${
              armamentOn ? "text-[#C4B5FD]" : "text-muted"
            }`}
          >
            Showing latest {previewEntries.length} of {entries.length} logs
          </span>
          <button
            type="button"
            onClick={(e) => {
              fireGear5Pop(e.currentTarget, { sfxText: "SHI SHI SHI!", withDonut: true });
              setShowAllModal(true);
            }}
            className="rubber-pill inline-flex items-center gap-1.5 rounded-xl border-2 border-border-ink bg-surface-alt px-3.5 py-1.5 font-mono text-[11px] font-extrabold text-ink shadow-[3px_3px_0_var(--color-shadow-cel)] hover:bg-accent hover:text-on-accent"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            Read All {entries.length} Messages →
          </button>
        </div>
      </div>

      {/* ALL GUESTBOOK MESSAGES ARCHIVE MODAL */}
      {showAllModal && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="All Grand Line Crew Guestbook Messages"
        >
          <div
            className="fixed inset-0 bg-[var(--color-scrim)]"
            onClick={() => setShowAllModal(false)}
          />
          <div className="animate-g5-boing relative z-10 flex max-h-[86dvh] w-full max-w-[700px] flex-col overflow-hidden rounded-[26px] border-[3px] border-border-ink bg-surface shadow-[10px_11px_0_var(--color-shadow-cel)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-[2.5px] border-border-ink bg-surface-alt px-6 py-4">
              <div>
                <div className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-punch">
                  THOUSAND SUNNY SHIP&apos;S LOGBOOK ARCHIVE
                </div>
                <h3 className="mt-0.5 font-display text-2xl font-extrabold text-ink">
                  All Crew Guestbook Messages ({entries.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAllModal(false)}
                aria-label="Close all guestbook messages"
                className="rubber-pill grid h-10 w-10 place-items-center rounded-xl border-2 border-border-ink bg-surface text-ink hover:bg-accent hover:text-on-accent"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Search + Quick Sign Bar inside Archive Modal */}
            <div className="border-b-2 border-border-subtle bg-canvas px-6 py-3.5">
              <div className="flex items-center gap-2 rounded-xl border-2 border-border-ink bg-surface px-3 py-2">
                <Search className="h-4 w-4 shrink-0 text-accent" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search messages by crew name, role, or keyword..."
                  className="w-full bg-transparent text-xs font-semibold text-ink outline-none placeholder:text-muted"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="font-mono text-[10px] font-extrabold text-punch hover:underline"
                  >
                    CLEAR
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable All Messages List */}
            <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-6 py-4">
              {filteredEntries.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-border-subtle bg-surface-alt p-8 text-center font-mono text-xs font-bold text-muted">
                  No logbook messages matched &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                filteredEntries.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="rounded-2xl border-2 border-border-ink bg-surface-alt p-4 shadow-[3px_4px_0_var(--color-shadow-cel)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] font-extrabold text-muted">
                          #{entries.length - idx}
                        </span>
                        <span className="font-display text-base font-extrabold text-ink">
                          {entry.name}
                        </span>
                        <span className="rounded-md border border-border-ink bg-surface px-2 py-0.5 font-mono text-[10px] font-extrabold text-accent">
                          {entry.role}
                        </span>
                        {entry.crewTag && (
                          <span className="rounded-md bg-punch/12 px-2 py-0.5 font-mono text-[9px] font-extrabold text-punch">
                            {entry.crewTag}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] font-bold text-muted">
                        {entry.time}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-ink/90">{entry.msg}</p>
                  </div>
                ))
              )}
            </div>

            {/* Quick Sign Footer inside Modal */}
            <form
              onSubmit={handleSign}
              className="grid grid-cols-1 gap-2 border-t-[2.5px] border-border-ink bg-surface-alt px-6 py-3.5 sm:grid-cols-12"
            >
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="rounded-xl border-2 border-border-ink bg-surface px-3 py-2 text-xs font-semibold text-ink placeholder:text-muted sm:col-span-3"
              />
              <input
                type="text"
                value={msg}
                onChange={(e) => setMsg(e.target.value)}
                placeholder="Add your signature to the archive..."
                className="rounded-xl border-2 border-border-ink bg-surface px-3 py-2 text-xs font-semibold text-ink placeholder:text-muted sm:col-span-7"
              />
              <button
                type="submit"
                className="rubber-pill inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-border-ink bg-accent px-3 py-2 font-mono text-xs font-extrabold text-on-accent sm:col-span-2"
              >
                <Send className="h-3.5 w-3.5" />
                Sign
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

/* =========================================================
   7. FUSED CONTACT & CREW SECTION (Retained in EVERY Mockup!)
   Combines:
   - Mockup 2's World Economic Journal / BIG NEWS!! email dispatch design
   - Mockup 1's interactive ringing Den Den Mushi + 1-click Copy Email pill
   - Mockup 3's signable Grand Line Crew Guestbook!
   ========================================================= */
export function FusedBigNewsDenDenContactSection({
  sectionId,
  isDark,
  drumsOn,
  armamentOn = false,
  mockupBadge,
  onImpact,
}: {
  sectionId: string;
  isDark: boolean;
  drumsOn: boolean;
  armamentOn?: boolean;
  mockupBadge: string;
  onImpact?: (el: Element | null, label?: string) => void;
}) {
  const submitBtnRef = useRef<SakugaButtonElement | null>(null);
  const nameRef = useRef<SakugaInputElement | null>(null);
  const emailRef = useRef<SakugaInputElement | null>(null);
  const toastRef = useRef<SakugaToastElement | null>(null);

  const [snailRinging, setSnailRinging] = useState(false);
  const [brief, setBrief] = useState("");

  const handleDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    setSnailRinging(true);
    submitBtnRef.current?.done(2.0);
    onImpact?.(submitBtnRef.current, "BIG NEWS!!");
    toastRef.current?.show("PURU PURU PURU... GACHA! Big News dispatch transmitted!");
    setBrief("");
    window.setTimeout(() => setSnailRinging(false), 1800);
  };

  return (
    <section
      id={sectionId}
      className="border-t-[3px] border-border-ink bg-surface-alt/55 py-18 sm:py-24"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left (5 cols): Grand Line Crew Guestbook (Mockup 3) */}
          <div className="lg:col-span-5">
            <CrewGuestbookWidget armamentOn={armamentOn} />
          </div>

          {/* Right (7 cols): Mockup 2 Big News Editorial Email Dispatch + Mockup 1 Ringing Den Den Mushi & Copy Email */}
          <div className="lg:col-span-7">
            <div
              className={`manga-panel-skew gear-reactive-frame relative rounded-2xl p-6 sm:p-8 ${
                armamentOn ? "haki-armament-surface" : ""
              }`}
            >
              <ArmamentShineOverlay active={armamentOn} />
              {/* Mockup 2 World Economic Journal Masthead */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b-[3px] border-border-ink pb-4">
                <div className="flex items-center gap-3">
                  <Newspaper className="h-7 w-7 text-accent" />
                  <div>
                    <div className="font-mono text-[10px] font-extrabold uppercase tracking-widest text-punch">
                      WORLD ECONOMIC JOURNAL · SPECIAL DISPATCH
                    </div>
                    <h2
                      className={`font-display text-2xl font-extrabold uppercase sm:text-3xl ${
                        armamentOn ? "text-white" : "text-ink"
                      }`}
                    >
                      BIG NEWS! Send a Brief
                    </h2>
                  </div>
                </div>
                <span className="op-sfx-stamp text-xl rotate-2 sm:text-2xl">
                  BIG NEWS!!
                </span>
              </div>

              <div className="relative z-10 mt-6 grid grid-cols-1 items-center gap-6 md:grid-cols-12">
                {/* Mockup 1 Interactive Ringing Den Den Mushi + 1-Click Copy Email */}
                <div
                  className={`flex min-w-0 flex-col items-center overflow-visible rounded-2xl border-2 p-4 text-center md:col-span-5 ${
                    armamentOn
                      ? "border-white/25 bg-black/50"
                      : "border-border-ink bg-surface-alt"
                  }`}
                >
                  <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-border-ink bg-surface px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-ink">
                    <Volume2 className="h-3 w-3 text-punch" />
                    {snailRinging ? "PURU PURU... GACHA!" : "DEN DEN MUSHI"}
                  </div>

                  <sakuga-tooltip
                    wrap="true"
                    placement="top"
                    text="Ring Den Den"
                    className="mt-2 inline-flex"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        setSnailRinging(true);
                        fireGear5Pop(e.currentTarget, {
                          sfxText: "PURU PURU PURU!",
                          withDonut: true,
                        });
                        window.setTimeout(() => setSnailRinging(false), 1400);
                      }}
                      className="cursor-pointer transition-transform hover:scale-105"
                      aria-label="Ring the Straw Hat Den Den Mushi"
                    >
                      <StrawHatDenDenMushi
                        className="h-32 w-40"
                        isDark={isDark || armamentOn}
                        ringing={snailRinging || drumsOn}
                      />
                    </button>
                  </sakuga-tooltip>

                  <p
                    className={`mt-1 text-xs font-medium ${
                      armamentOn ? "text-white/80" : "text-muted"
                    }`}
                  >
                    Focus any field (or tap the snail) to ring!
                  </p>

                  <div className="mt-3 flex w-full min-w-0 justify-center">
                    <QuickCopyEmailPill armamentOn={armamentOn} compact />
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 font-mono text-[10px] font-extrabold">
                    <a
                      href={MOCKUP_NOW_STATUS.github}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-border-ink bg-surface px-2.5 py-1 text-ink hover:bg-accent hover:text-on-accent"
                    >
                      GitHub
                    </a>
                    <a
                      href={MOCKUP_NOW_STATUS.linkedin}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-border-ink bg-surface px-2.5 py-1 text-ink hover:bg-accent hover:text-on-accent"
                    >
                      LinkedIn
                    </a>
                    <a
                      href={`tel:${MOCKUP_NOW_STATUS.phone.replace(/\s+/g, "")}`}
                      className="rounded-lg border border-border-ink bg-surface px-2.5 py-1 text-ink hover:bg-accent hover:text-on-accent"
                    >
                      {MOCKUP_NOW_STATUS.phone}
                    </a>
                  </div>
                </div>

                {/* Email Dispatch Form */}
                <form onSubmit={handleDispatch} className="space-y-4 md:col-span-7">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor={`${sectionId}-name`}
                        className={`text-xs font-bold ${
                          armamentOn ? "text-white" : "text-ink"
                        }`}
                      >
                        Captain Name
                      </label>
                      <sakuga-input
                        id={`${sectionId}-name`}
                        ref={nameRef}
                        label="Captain Name"
                        placeholder="Roronoa Zoro"
                        onFocus={() => setSnailRinging(true)}
                        onBlur={() => setSnailRinging(false)}
                        style={{ ["--sk-input-width" as string]: "100%" }}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor={`${sectionId}-email`}
                        className={`text-xs font-bold ${
                          armamentOn ? "text-white" : "text-ink"
                        }`}
                      >
                        Email Address
                      </label>
                      <sakuga-input
                        id={`${sectionId}-email`}
                        ref={emailRef}
                        type="email"
                        label="Email"
                        placeholder="crew@grandline.dev"
                        onFocus={() => setSnailRinging(true)}
                        onBlur={() => setSnailRinging(false)}
                        style={{ ["--sk-input-width" as string]: "100%" }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor={`${sectionId}-brief`}
                      className={`text-xs font-bold ${
                        armamentOn ? "text-white" : "text-ink"
                      }`}
                    >
                      Project Brief
                    </label>
                    <textarea
                      id={`${sectionId}-brief`}
                      rows={3}
                      value={brief}
                      onFocus={() => setSnailRinging(true)}
                      onBlur={() => setSnailRinging(false)}
                      onChange={(e) => setBrief(e.target.value)}
                      placeholder="What chapter are we building next?"
                      className="w-full rounded-xl border-[2.5px] border-border-ink bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-muted"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <sakuga-button ref={submitBtnRef} type="submit">
                      Publish Dispatch!
                    </sakuga-button>
                    <span
                      className={`font-mono text-[11px] font-bold ${
                        armamentOn ? "text-[#C4B5FD]" : "text-muted"
                      }`}
                    >
                      {mockupBadge}
                    </span>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="fixed right-6 bottom-20 z-50">
        <sakuga-toast ref={toastRef} duration={3200} />
      </div>
    </section>
  );
}

/* =========================================================
   8. QUICK COPY EMAIL PILL (Retained from Mockup 1!)
   ========================================================= */
export function QuickCopyEmailPill({
  armamentOn = false,
  compact = false,
}: {
  armamentOn?: boolean;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <sakuga-tooltip
      wrap="true"
      placement="top"
      text={copied ? "Email Copied!" : "Copy Email"}
      className="inline-flex max-w-full min-w-0"
    >
      <button
        type="button"
        onClick={(e) => {
          try {
            navigator.clipboard?.writeText(MOCKUP_NOW_STATUS.email);
          } catch {
            // ignore
          }
          setCopied(true);
          fireGear5Pop(e.currentTarget, {
            sfxText: "COUP DE BURST!",
            withDonut: true,
          });
          window.setTimeout(() => setCopied(false), 1800);
        }}
        className={`rubber-pill inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border-2 font-mono font-extrabold transition-colors ${
          compact ? "px-3 py-1 text-[11px]" : "px-3.5 py-1.5 text-xs"
        } ${
          armamentOn
            ? "border-[#FBBF24] bg-black/80 text-[#FDE047] shadow-[3px_3px_0_#A855F7] hover:bg-[#F59E0B] hover:text-black"
            : "border-border-ink bg-surface text-ink shadow-[3px_3px_0_var(--color-shadow-cel)] hover:bg-surface-alt"
        }`}
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 shrink-0 text-[var(--color-feedback-succ)]" />
            <span className="truncate">Copied Email!</span>
          </>
        ) : (
          <>
            <Copy
              className={`h-3.5 w-3.5 shrink-0 ${
                armamentOn ? "text-[#FBBF24]" : "text-accent"
              }`}
            />
            <span className="truncate">{MOCKUP_NOW_STATUS.email}</span>
          </>
        )}
      </button>
    </sakuga-tooltip>
  );
}

/* =========================================================
   9. V5 MOCKUP 1 NEW IDEA: INTERACTIVE BOUNTY PROGRESSION TIMELINE
   Scrubbing career arcs updates the Hero WANTED Poster bounty & unlocks skills live!
   ========================================================= */
export function BountyProgressionStrip({
  activeEra,
  onSelectEra,
}: {
  activeEra: BountyEra;
  onSelectEra: (era: BountyEra, el: Element | null) => void;
}) {
  return (
    <section className="border-b-[3px] border-border-ink bg-surface-alt/65 py-10">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-border-ink bg-surface px-3 py-0.5 font-mono text-[10px] font-extrabold text-punch">
              <Flame className="h-3 w-3" />
              NEW V5 IDEA · INTERACTIVE BOUNTY GROWTH TIMELINE
            </span>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-ink sm:text-3xl">
              From East Blue Rookie to Yonko Engineer
            </h2>
          </div>
          <span className="op-sfx-stamp text-lg sm:text-2xl">{activeEra.callout}</span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {BOUNTY_ERAS.map((era) => {
            const active = era.id === activeEra.id;
            return (
              <button
                key={era.id}
                type="button"
                onClick={(e) => onSelectEra(era, e.currentTarget)}
                className={`rubber-card gear-reactive-frame flex flex-col justify-between rounded-2xl border-[2.5px] p-4 text-left transition-all ${
                  active
                    ? "border-border-ink bg-accent text-on-accent shadow-[6px_7px_0_var(--color-stroke-ink)]"
                    : "border-border-ink bg-surface text-ink shadow-[4px_5px_0_var(--color-shadow-cel)]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between font-mono text-[10px] font-extrabold">
                    <span>{era.arc.toUpperCase()}</span>
                    <span className="opacity-80">{era.year}</span>
                  </div>
                  <div className="mt-1 font-mono text-base font-extrabold tabular-nums">
                    {era.bounty}
                  </div>
                  <div className="mt-1 font-display text-sm font-extrabold">{era.role}</div>
                  <p
                    className={`mt-1.5 text-xs leading-relaxed ${
                      active ? "text-on-accent/90" : "text-muted"
                    }`}
                  >
                    {era.milestone}
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {era.unlocked.map((sk) => (
                    <span
                      key={sk}
                      className={`rounded-md px-2 py-0.5 font-mono text-[9px] font-extrabold ${
                        active
                          ? "bg-on-accent/20 text-on-accent"
                          : "border border-border-subtle bg-surface-alt text-ink"
                      }`}
                    >
                      +{sk}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   10. V5 MOCKUP 2 NEW IDEA: STRAW HAT CREW ROLE STACK MATCHER
   Click a crew role to highlight matching projects & trigger authentic crew shouts!
   ========================================================= */
export function StrawHatCrewStackMatcher({
  selectedRole,
  onSelectRole,
}: {
  selectedRole: CrewMatcherRole["id"] | null;
  onSelectRole: (role: CrewMatcherRole["id"] | null, el: Element | null) => void;
}) {
  const activeSpec = CREW_MATCHER_ROLES.find((r) => r.id === selectedRole) ?? null;

  return (
    <section className="border-b-[3px] border-border-ink bg-surface-alt/65 py-12">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-border-ink bg-surface px-3 py-0.5 font-mono text-[10px] font-extrabold text-accent">
              <Swords className="h-3.5 w-3.5 text-punch" />
              NEW V5 IDEA · STRAW HAT CREW ROLE STACK MATCHER
            </span>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-ink sm:text-3xl">
              Pick a Crew Role to Spotlight My Skills &amp; Projects
            </h2>
          </div>

          {selectedRole && (
            <button
              type="button"
              onClick={(e) => onSelectRole(null, e.currentTarget)}
              className="rubber-pill rounded-full border-2 border-border-ink bg-surface px-3.5 py-1.5 font-mono text-xs font-extrabold text-ink"
            >
              Show All Crew Roles
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {CREW_MATCHER_ROLES.map((role) => {
            const active = selectedRole === role.id;
            return (
              <button
                key={role.id}
                type="button"
                onClick={(e) => {
                  const next = active ? null : role.id;
                  onSelectRole(next, e.currentTarget);
                  fireGear5Pop(e.currentTarget, {
                    sfxText: role.callout,
                    withBurst: true,
                    withDonut: true,
                  });
                }}
                className={`rubber-card gear-reactive-frame flex flex-col justify-between rounded-2xl border-[2.5px] p-4 text-left transition-all ${
                  active
                    ? "border-border-ink text-white shadow-[6px_7px_0_var(--color-stroke-ink)]"
                    : "border-border-ink bg-surface text-ink shadow-[4px_5px_0_var(--color-shadow-cel)]"
                }`}
                style={active ? { backgroundColor: role.color } : undefined}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-extrabold uppercase">
                      {role.character}
                    </span>
                    <span className="op-sfx-stamp text-xs">{role.callout}</span>
                  </div>
                  <div className="mt-1.5 font-display text-base font-extrabold">
                    {role.title}
                  </div>
                  <p
                    className={`mt-1 text-xs leading-relaxed ${
                      active ? "text-white/90" : "text-muted"
                    }`}
                  >
                    {role.focus}
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {role.skills.map((s) => (
                    <span
                      key={s}
                      className={`rounded-md px-2 py-0.5 font-mono text-[9px] font-bold ${
                        active
                          ? "bg-black/25 text-white"
                          : "border border-border-subtle bg-surface-alt text-ink"
                      }`}
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {activeSpec && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border-2 border-border-ink bg-surface px-4 py-1.5 font-mono text-xs font-extrabold text-ink">
            <Sparkles className="h-3.5 w-3.5 text-punch" />
            Spotlighting <strong>{activeSpec.character}</strong> projects right below in the Bento Grid!
          </div>
        )}
      </div>
    </section>
  );
}

/* =========================================================
   11. V5 MOCKUP 3 NEW IDEA: INTERACTIVE GRAND LINE ARCHIPELAGO SEA CHART
   Click any island to sail the Thousand Sunny directly to that portfolio chapter
   (5x faster in Gear 2 Jet Turbo!).
   ========================================================= */
export function GrandLineArchipelagoMap({
  chapters,
  gearMode,
}: {
  chapters: Array<{ id: string; label: string; short?: string }>;
  gearMode: GearLevel;
}) {
  const [selectedIdx, setSelectedIdx] = useState(0);

  const islands = [
    { name: "Dawn Island", x: 95, y: 120, callout: "SHI SHI SHI!" },
    { name: "Water 7", x: 255, y: 66, callout: "SUUUUPER!!" },
    { name: "Egghead", x: 430, y: 128, callout: "GEAR SECOND!" },
    { name: "Zou", x: 610, y: 64, callout: "SANTORYU!!" },
    { name: "Marineford", x: 780, y: 126, callout: "BUSOSHOKU!" },
    { name: "Elbaf", x: 935, y: 68, callout: "HONE FUUSEN!" },
    { name: "Laugh Tale", x: 1095, y: 112, callout: "KAIZOKU OU!" },
  ];

  const activeIsland = islands[selectedIdx] ?? islands[0];

  return (
    <section className="border-b-[3px] border-border-ink bg-surface-alt/65 py-10">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-border-ink bg-surface px-3 py-0.5 font-mono text-[10px] font-extrabold text-accent">
              <Compass className="h-3.5 w-3.5 text-punch" />
              NEW V5 IDEA · INTERACTIVE GRAND LINE SEA CHART
            </span>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-ink sm:text-3xl">
              Chart Your Course Across My Portfolio Islands
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-border-ink bg-surface px-3 py-1 font-mono text-xs font-extrabold text-ink">
            <Anchor className="h-3.5 w-3.5 text-accent" />
            {gearMode === 2 ? "5× JET SPEED SAILING!" : "Click an island to warp"}
          </span>
        </div>

        <div className="manga-panel gear-reactive-frame mt-5 overflow-x-auto p-4 sm:p-5">
          <svg
            viewBox="0 0 1190 190"
            fill="none"
            className="h-[175px] w-full min-w-[760px]"
            role="img"
            aria-label="Interactive Grand Line portfolio island chart"
          >
            {/* Dashed Log Pose Grand Line Route */}
            <path
              d="M95 120 Q 175 45, 255 66 T 430 128 T 610 64 T 780 126 T 935 68 T 1095 112"
              stroke="var(--color-accent-primary)"
              strokeWidth="4"
              strokeDasharray="10 8"
              strokeLinecap="round"
            />

            {/* Animated Thousand Sunny Ship Marker sailing along the islands! */}
            <g
              style={{
                transform: `translate(${activeIsland.x}px, ${activeIsland.y - 34}px)`,
                transition:
                  gearMode === 2
                    ? "transform 0ms linear"
                    : "transform 300ms cubic-bezier(0.23, 1, 0.32, 1)",
              }}
            >
              <circle r="16" fill="#F59E0B" stroke="#1B1136" strokeWidth="3" />
              <path d="M-8 3 L8 3 L5 10 L-5 10 Z" fill="#FFFFFF" stroke="#1B1136" strokeWidth="2" />
              <path d="M0 -10 L0 3 M0 -9 L9 -2 L0 -2 Z" fill="#DC2626" stroke="#1B1136" strokeWidth="1.8" />
            </g>

            {chapters.slice(0, islands.length).map((ch, idx) => {
              const isl = islands[idx];
              const isCurrent = idx === selectedIdx;
              return (
                <g
                  key={ch.id}
                  className="cursor-pointer"
                  onClick={(e) => {
                    setSelectedIdx(idx);
                    fireGear5Pop(e.currentTarget, {
                      sfxText: isl.callout,
                      withDonut: true,
                    });
                    scrollToSection(ch.id, gearMode);
                  }}
                >
                  <circle
                    cx={isl.x}
                    cy={isl.y}
                    r={isCurrent ? 20 : 15}
                    fill={isCurrent ? "var(--color-accent-primary)" : "var(--color-bg-surface)"}
                    stroke="var(--color-stroke-ink)"
                    strokeWidth="3.5"
                  />
                  <text
                    x={isl.x}
                    y={isl.y + 4}
                    textAnchor="middle"
                    fill={isCurrent ? "var(--color-on-accent-primary)" : "var(--color-text-primary)"}
                    fontSize="11"
                    fontWeight="800"
                    fontFamily="var(--font-jetbrains), monospace"
                  >
                    0{idx + 1}
                  </text>
                  <text
                    x={isl.x}
                    y={isl.y + 37}
                    textAnchor="middle"
                    fill="var(--color-text-primary)"
                    fontSize="12"
                    fontWeight="800"
                    fontFamily="var(--font-bricolage), sans-serif"
                  >
                    {isl.name}
                  </text>
                  <text
                    x={isl.x}
                    y={isl.y + 52}
                    textAnchor="middle"
                    fill="var(--color-text-muted)"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="var(--font-jetbrains), monospace"
                  >
                    {ch.short ?? ch.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   12. GEAR MASTERY LOADOUT LABS (Mockup 3 Playable Mini-Labs!)
   ========================================================= */
export function GearMasteryLoadoutSection({
  sectionId,
  activeGear,
  onSelectGear,
}: {
  sectionId: string;
  activeGear: GearLevel;
  onSelectGear: (g: GearLevel, el: Element | null) => void;
}) {
  const displayGear = activeGear === 0 ? 2 : activeGear;
  const spec = PLAYABLE_GEARS.find((g) => g.level === displayGear) ?? PLAYABLE_GEARS[0];

  const [raceRun, setRaceRun] = useState(false);
  const [scaleUsers, setScaleUsers] = useState(25000);
  const [bounceHits, setBounceHits] = useState(0);
  const [boingAnimKey, setBoingAnimKey] = useState(0);

  return (
    <section
      id={sectionId}
      className="border-y-[3px] border-border-ink bg-canvas py-18 sm:py-24"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-border-ink bg-surface-alt px-3.5 py-1 font-mono text-xs font-extrabold text-accent">
              <Flame className="h-3.5 w-3.5 text-punch" />
              LUFFY&apos;S GEARS AS PLAYABLE ENGINEERING LABS
            </span>
            <h2 className="mt-3 font-display text-[36px] leading-[1.05] font-extrabold tracking-[-0.03em] text-ink sm:text-[50px]">
              Gear Mastery Engine
            </h2>
            <p className="gear-scalable-copy mt-2 max-w-[60ch] text-sm font-medium text-muted sm:text-base">
              Selecting a Gear shifts BOTH the entire website AND unlocks its interactive engineering mini-lab below!
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {PLAYABLE_GEARS.map((g) => {
              const active = g.level === displayGear;
              return (
                <button
                  key={g.level}
                  type="button"
                  onClick={(e) => onSelectGear(g.level, e.currentTarget)}
                  className={`rubber-pill inline-flex min-h-[42px] items-center gap-2 rounded-full border-[2.5px] px-4 py-1.5 font-mono text-xs font-extrabold transition-all ${
                    active
                      ? "border-border-ink text-white shadow-[4px_4px_0_var(--color-shadow-cel)]"
                      : "border-border-ink bg-surface text-ink hover:bg-surface-alt"
                  }`}
                  style={active ? { backgroundColor: g.accentHex } : undefined}
                >
                  <span>{g.code}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          key={spec.level}
          className="animate-g5-boing gear-reactive-frame mt-9 grid grid-cols-1 gap-6 rounded-[26px] border-[3px] border-border-ink bg-surface p-6 shadow-[9px_10px_0_var(--color-shadow-cel)] lg:grid-cols-12 sm:p-8"
        >
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="rounded-lg px-2.5 py-1 font-mono text-xs font-extrabold text-white"
                style={{ backgroundColor: spec.accentHex }}
              >
                {spec.code} · {spec.domain.toUpperCase()}
              </span>
              <span className="op-sfx-stamp text-base sm:text-xl">{spec.callout}</span>
            </div>

            <h3 className="mt-3 font-display text-2xl font-extrabold text-ink sm:text-3xl">
              {spec.name}
            </h3>
            <p className="mt-1.5 text-sm text-muted sm:text-base">{spec.tagline}</p>

            <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              {spec.skills.map((sk) => (
                <div
                  key={sk.name}
                  className="rubber-card rounded-2xl border-2 border-border-ink bg-surface-alt p-4"
                >
                  <div className="font-mono text-[10px] font-extrabold text-punch">
                    {sk.metric}
                  </div>
                  <div className="mt-1 font-display text-base font-extrabold text-ink">
                    {sk.name}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{sk.note}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border-[2.5px] border-border-ink bg-surface-alt p-5 lg:col-span-5">
            <div>
              <div className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-accent">
                PLAYABLE {spec.code} MINI-LAB
              </div>

              {spec.level === 2 && (
                <div className="mt-3 space-y-3">
                  <div className="text-sm font-bold text-ink">
                    Jet Speed Render Race: Edge RSC vs Legacy Bundle
                  </div>
                  <div className="space-y-2 font-mono text-xs">
                    <div>
                      <div className="flex justify-between">
                        <span>Gear 2 · Edge RSC</span>
                        <span className="font-extrabold text-accent">
                          {raceRun ? "380ms ✓" : "Ready"}
                        </span>
                      </div>
                      <div className="mt-1 h-3 overflow-hidden rounded-full border border-border-ink bg-surface">
                        <div
                          className="h-full bg-[#E11D48] transition-all duration-200"
                          style={{ width: raceRun ? "100%" : "8%" }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-muted">
                        <span>Unoptimized SPA</span>
                        <span>{raceRun ? "2,420ms..." : "Ready"}</span>
                      </div>
                      <div className="mt-1 h-3 overflow-hidden rounded-full border border-border-subtle bg-surface">
                        <div
                          className="h-full bg-muted/45 transition-all duration-1000"
                          style={{ width: raceRun ? "62%" : "8%" }}
                        />
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      setRaceRun((r) => !r);
                      fireGear5Pop(e.currentTarget, {
                        sfxText: "JET PISTOL!!",
                        withBurst: true,
                      });
                    }}
                    className="rubber-pill w-full rounded-xl border-2 border-border-ink bg-[#E11D48] px-4 py-2 font-mono text-xs font-extrabold text-white shadow-[3px_3px_0_var(--color-stroke-ink)]"
                  >
                    {raceRun ? "Reset Jet Race" : "Run Jet Speed Race →"}
                  </button>
                </div>
              )}

              {spec.level === 3 && (
                <div className="mt-3 space-y-3">
                  <div className="text-sm font-bold text-ink">
                    Bone Balloon Traffic Inflator
                  </div>
                  <input
                    type="range"
                    min={500}
                    max={100000}
                    step={500}
                    value={scaleUsers}
                    onChange={(e) => setScaleUsers(Number(e.target.value))}
                    className="w-full accent-[#D97706]"
                    aria-label="Scale concurrent users"
                  />
                  <div className="grid grid-cols-2 gap-2.5 font-mono text-xs">
                    <div className="rounded-xl border border-border-ink bg-surface p-3">
                      <div className="text-[10px] text-muted">CONCURRENT USERS</div>
                      <div className="mt-0.5 text-lg font-extrabold text-[#D97706] tabular-nums">
                        {scaleUsers.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl border border-border-ink bg-surface p-3">
                      <div className="text-[10px] text-muted">PGVECTOR P99</div>
                      <div className="mt-0.5 text-lg font-extrabold text-ink tabular-nums">
                        {Math.round(14 + scaleUsers / 5000)}ms
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {spec.level === 4 && (
                <div className="mt-3 space-y-3 text-center">
                  <div className="text-left text-sm font-bold text-ink">
                    Boundman Kong-Gun Coiled Spring Pad
                  </div>
                  <button
                    key={boingAnimKey}
                    type="button"
                    onClick={(e) => {
                      setBounceHits((h) => h + 1);
                      setBoingAnimKey((k) => k + 1);
                      fireGear5Pop(e.currentTarget, {
                        sfxText: "KONG GUN!!",
                        withBurst: true,
                        withDonut: true,
                        intensity: "loud",
                      });
                    }}
                    className="animate-g5-boing mx-auto flex h-24 w-full flex-col items-center justify-center rounded-2xl border-[3px] border-[#100814] bg-gradient-to-br from-[#180C1F] via-[#7F1D1D] to-[#DC2626] font-display text-lg font-extrabold text-white shadow-[inset_0_0_0_2px_#EF4444,5px_6px_0_#100814]"
                  >
                    <span>SLAM KONG GUN!</span>
                    <span className="font-mono text-xs text-white/90 tabular-nums">
                      Rebounds: {bounceHits}
                    </span>
                  </button>
                </div>
              )}

              {spec.level === 5 && (
                <div className="mt-3 space-y-3">
                  <div className="text-sm font-bold text-ink">
                    Sun God Nika · Whole-Page Drums Awakening
                  </div>
                  <p className="text-xs text-muted">
                    Gear 5 replaces the old Drums toggle — shifting into Gear 5 awakens the Drums of Liberation so every card, heading &amp; poster dances!
                  </p>
                  <button
                    type="button"
                    onClick={(e) =>
                      onSelectGear(activeGear === 5 ? 0 : 5, e.currentTarget)
                    }
                    className="rubber-pill inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-border-ink bg-accent px-4 py-2.5 font-mono text-xs font-extrabold text-on-accent shadow-[4px_4px_0_var(--color-stroke-ink)]"
                  >
                    <Drum className="h-4 w-4" />
                    {activeGear === 5
                      ? "Gear 5 Active — Return to Base"
                      : "Awaken Gear 5 Drums!"}
                  </button>
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border-subtle pt-3 font-mono text-[10px]">
              {spec.stats.map((st) => (
                <div key={st.label} className="text-center">
                  <div className="text-muted">{st.label}</div>
                  <div className="font-extrabold text-ink">{st.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
