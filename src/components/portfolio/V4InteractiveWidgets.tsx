"use client";

import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Drum,
  MessageSquarePlus,
  Newspaper,
  Search,
  Send,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  PORTFOLIO_NOW_STATUS,
  type GearLevel,
  type GuestbookEntry,
} from "./portfolioData";
import { StrawHatDenDenMushi } from "./OnePieceArt";
import { ArmamentShineOverlay } from "./HakiEffects";
import { fireGear5Pop } from "./sakugaHelpers";
import type { AudioPlaybackState } from "@/lib/siteAudio";
import type {
  SakugaButtonElement,
  SakugaInputElement,
  SakugaToastElement,
} from "@/types/sakuga";

/* =========================================================
   2. HEADER GEAR 5 (DRUMS) QUICK CONTROL — REPLACES OLD DRUMS TOGGLE!
   ========================================================= */
const DRUM_BEAT_WORDS = ["DOOM", "DUT", "DA", "DA"] as const;

export const Gear5HeaderControl = memo(function Gear5HeaderControl({
  gearMode,
  soundOn,
  audioState = "playing",
  onToggleGear5,
  onToggleSound,
  labelled = false,
}: {
  gearMode: GearLevel;
  soundOn: boolean;
  audioState?: AudioPlaybackState;
  onToggleGear5: (el: Element | null) => void;
  onToggleSound: () => void;
  /** Spell every control out, for the navigation menu where there is room. */
  labelled?: boolean;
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
        el.textContent = `${DRUM_BEAT_WORDS[step]}!`;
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
    <div className={`inline-flex items-center ${labelled ? "flex-wrap gap-3" : "gap-1"}`}>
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
          aria-label="Gear 5"
          onClick={(e) => onToggleGear5(e.currentTarget)}
          className={`rubber-pill inline-flex min-h-[38px] max-xl:min-h-11 whitespace-nowrap items-center gap-1.5 rounded-full border-2 px-3 py-1 font-mono text-xs font-extrabold transition-colors ${
            isGear5
              ? "border-border-ink bg-accent text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
              : "border-border-ink bg-surface text-ink shadow-[2px_2px_0_var(--color-shadow-cel)] hover:bg-surface-alt"
          }`}
        >
          <Drum className={`h-3.5 w-3.5 ${isGear5 ? "animate-g5-boing" : "text-punch"}`} />
          {isGear5 ? (
            <span>
              {/* The beat alone is no wider than "GEAR 5", so the tight header never grows. */}
              <span className={labelled ? undefined : "hidden lg:max-xl:inline"}>GEAR 5 · </span>
              <span ref={beatSpanRef}>DOOM!</span>
            </span>
          ) : (
            <span>GEAR 5</span>
          )}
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
          className={`rubber-pill inline-flex min-h-[38px] min-w-[38px] items-center justify-center gap-1.5 rounded-full border-2 border-border-ink bg-surface font-mono text-xs font-extrabold text-ink shadow-[2px_2px_0_var(--color-shadow-cel)] hover:bg-surface-alt max-xl:min-h-11 max-xl:min-w-11 ${
            labelled ? "px-3" : ""
          }`}
        >
          {isAudiblyOn ? (
            <Volume2 className="h-3.5 w-3.5 text-punch" />
          ) : soundOn ? (
            <Volume2 className="h-3.5 w-3.5 text-muted" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-muted" />
          )}
          {labelled && <span>{isAudiblyOn ? "SOUND · ON" : "SOUND · OFF"}</span>}
        </button>
      </sakuga-tooltip>
    </div>
  );
});

/* =========================================================
   5. CREW GUESTBOOK WIDGET + "VIEW ALL MESSAGES" ARCHIVE MODAL
   Shows latest 3 messages on card + searchable full Ship's Logbook modal!
   ========================================================= */
export const CrewGuestbookWidget = memo(function CrewGuestbookWidget({
  armamentOn = false,
}: {
  armamentOn?: boolean;
}) {
  const [entries, setEntries] = useState<GuestbookEntry[]>([]);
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

  const previewEntries = useMemo(() => entries.slice(0, 3), [entries]);
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return q
      ? entries.filter((entry) =>
          `${entry.name} ${entry.role} ${entry.msg} ${entry.crewTag ?? ""}`
            .toLowerCase()
            .includes(q)
        )
      : entries;
  }, [entries, searchQuery]);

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
            {entries.length > 0 && (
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
            )}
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
        {entries.length > 0 ? (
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
              Read All {entries.length} {entries.length === 1 ? "Message" : "Messages"} →
            </button>
          </div>
        ) : (
          <p className={`relative z-10 text-sm ${armamentOn ? "text-white/80" : "text-muted"}`}>
            No messages yet. Notes stay on this page until you reload.
          </p>
        )}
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
});

/* =========================================================
   7. CONTACT AND CREW
   ========================================================= */
export const FusedBigNewsDenDenContactSection = memo(function FusedBigNewsDenDenContactSection({
  sectionId,
  isDark,
  drumsOn,
  armamentOn = false,
  contactSignature,
  onImpact,
}: {
  sectionId: string;
  isDark: boolean;
  drumsOn: boolean;
  armamentOn?: boolean;
  contactSignature: string;
  onImpact?: (el: Element | null, label?: string) => void;
}) {
  const submitBtnRef = useRef<SakugaButtonElement | null>(null);
  const nameRef = useRef<SakugaInputElement | null>(null);
  const emailRef = useRef<SakugaInputElement | null>(null);
  const toastRef = useRef<SakugaToastElement | null>(null);
  const ringTimerRef = useRef<number>(0);

  const [snailRinging, setSnailRinging] = useState(false);
  const [brief, setBrief] = useState("");

  useEffect(() => {
    return () => {
      if (ringTimerRef.current) window.clearTimeout(ringTimerRef.current);
    };
  }, []);

  const handleDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    setSnailRinging(true);
    submitBtnRef.current?.done(2.0);
    onImpact?.(submitBtnRef.current, "BIG NEWS!!");
    toastRef.current?.show("PURU PURU PURU... GACHA! Big News dispatch transmitted!");
    setBrief("");
    if (ringTimerRef.current) window.clearTimeout(ringTimerRef.current);
    ringTimerRef.current = window.setTimeout(() => setSnailRinging(false), 1800);
  };

  return (
    <section
      id={sectionId}
      className="border-t-[3px] border-border-ink bg-surface-alt/55 py-18 sm:py-24"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left (5 cols): Grand Line Crew Guestbook */}
          <div className="lg:col-span-5">
            <CrewGuestbookWidget armamentOn={armamentOn} />
          </div>

          {/* Right (7 cols): Big News dispatch and email contact */}
          <div className="lg:col-span-7">
            <div
              className={`manga-panel-skew gear-reactive-frame relative rounded-2xl p-6 sm:p-8 ${
                armamentOn ? "haki-armament-surface" : ""
              }`}
            >
              <ArmamentShineOverlay active={armamentOn} />
              {/* World Economic Journal Masthead */}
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
                {/* Interactive Ringing Den Den Mushi + 1-Click Copy Email */}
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
                        if (ringTimerRef.current) window.clearTimeout(ringTimerRef.current);
                        ringTimerRef.current = window.setTimeout(() => setSnailRinging(false), 1400);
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
                      href={PORTFOLIO_NOW_STATUS.github}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-border-ink bg-surface px-2.5 py-1 text-ink hover:bg-accent hover:text-on-accent"
                    >
                      GitHub
                    </a>
                    <a
                      href={PORTFOLIO_NOW_STATUS.linkedin}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-border-ink bg-surface px-2.5 py-1 text-ink hover:bg-accent hover:text-on-accent"
                    >
                      LinkedIn
                    </a>
                    <a
                      href={`tel:${PORTFOLIO_NOW_STATUS.phone.replace(/\s+/g, "")}`}
                      className="rounded-lg border border-border-ink bg-surface px-2.5 py-1 text-ink hover:bg-accent hover:text-on-accent"
                    >
                      {PORTFOLIO_NOW_STATUS.phone}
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
                      {contactSignature}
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
});

/* =========================================================
   8. QUICK COPY EMAIL PILL
   ========================================================= */
export const QuickCopyEmailPill = memo(function QuickCopyEmailPill({
  armamentOn = false,
  compact = false,
}: {
  armamentOn?: boolean;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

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
            navigator.clipboard?.writeText(PORTFOLIO_NOW_STATUS.email);
          } catch {
            // ignore
          }
          setCopied(true);
          fireGear5Pop(e.currentTarget, {
            sfxText: "COUP DE BURST!",
            withDonut: true,
          });
          if (timerRef.current) window.clearTimeout(timerRef.current);
          timerRef.current = window.setTimeout(() => setCopied(false), 1800);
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
            <span className="truncate">{PORTFOLIO_NOW_STATUS.email}</span>
          </>
        )}
      </button>
    </sakuga-tooltip>
  );
});
