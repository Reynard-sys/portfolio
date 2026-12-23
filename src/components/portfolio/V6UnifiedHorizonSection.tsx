"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Flame,
  Lightbulb,
  MessageSquare,
  Pin,
  Send,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import {
  UNDATED_VOYAGE_PLANS,
  type BountySuggestion,
  type BountyTipKind,
  type GearLevel,
  type UndatedVoyagePlan,
} from "./portfolioData";
import { RubberScrollReveal } from "./RubberScroll";
import {
  ArmamentShineOverlay,
  ObservationFutureSightOverlay,
} from "./HakiEffects";
import { fireGear5Pop } from "./sakugaHelpers";

const TIP_KINDS: BountyTipKind[] = [
  "Feature Idea",
  "Study Tip",
  "Resource",
  "Tool Rec",
];

/* =========================================================
   UNCLAIMED BOUNTY BOARD (Undated Plans & Goals)
   - Category Filters: All · Certification · Build · Study · Community
   - Required "Drop a Suggestion / Tip to Raise Bounty (+฿50M)" Modal
   ========================================================= */
export function V6UnifiedHorizonSection({
  bountySectionId,
  isDark,
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
  gearMode = 0,
  onHoverReadout,
}: {
  bountySectionId: string;
  isDark: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  obsBurstKey?: number;
  gearMode?: GearLevel;
  onHoverReadout?: (text: string) => void;
}) {
  void gearMode;
  const [category, setCategory] = useState<
    "All" | "Certification" | "Build" | "Study" | "Community"
  >("All");

  const [pinnedTargetId, setPinnedTargetId] = useState<string>(UNDATED_VOYAGE_PLANS[0].id);
  const [suggestionsByPlan, setSuggestionsByPlan] = useState<
    Record<string, BountySuggestion[]>
  >({});
  const [extraBoostsM, setExtraBoostsM] = useState<Record<string, number>>({});

  // Raise-Bounty-With-Suggestion Modal state
  const [modalPlan, setModalPlan] = useState<UndatedVoyagePlan | null>(null);
  const [tipKind, setTipKind] = useState<BountyTipKind>("Feature Idea");
  const [tipAuthor, setTipAuthor] = useState("");
  const [tipComment, setTipComment] = useState("");
  const [tipError, setTipError] = useState<string | null>(null);
  const [justRaisedId, setJustRaisedId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!modalPlan) return;
    setTipError(null);
    window.setTimeout(() => textareaRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalPlan(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalPlan]);

  const getBountyM = (plan: UndatedVoyagePlan) =>
    plan.bountyValueM + (extraBoostsM[plan.id] ?? 0);

  const getTips = (planId: string) => suggestionsByPlan[planId] ?? [];

  const openRaiseModal = (plan: UndatedVoyagePlan, el?: Element | null) => {
    setModalPlan(plan);
    setTipKind(plan.category === "Certification" || plan.category === "Study" ? "Study Tip" : "Feature Idea");
    setTipComment("");
    setTipError(null);
    if (el) {
      fireGear5Pop(el, { sfxText: "DROP A TIP!" });
    }
  };

  const handleSubmitSuggestionAndRaise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalPlan) return;
    const cleaned = tipComment.trim();
    if (cleaned.length < 4) {
      setTipError("Write a quick suggestion, tip, or idea first to raise the bounty!");
      return;
    }

    const newTip: BountySuggestion = {
      id: `tip-${Date.now()}`,
      author: tipAuthor.trim() || "Visiting Pirate",
      kind: tipKind,
      comment: cleaned,
      time: "Just now",
      boostM: 50,
    };

    setSuggestionsByPlan((prev) => ({
      ...prev,
      [modalPlan.id]: [newTip, ...(prev[modalPlan.id] ?? [])],
    }));
    setExtraBoostsM((prev) => ({
      ...prev,
      [modalPlan.id]: (prev[modalPlan.id] ?? 0) + 50,
    }));
    setJustRaisedId(modalPlan.id);
    setTipComment("");
    setTipError(null);

    const submitBtn = (e.currentTarget as HTMLFormElement).querySelector(
      'button[type="submit"]'
    );
    fireGear5Pop(submitBtn, {
      sfxText: "+฿50M!! BIG NEWS!",
      withBurst: true,
      withDonut: true,
    });

    window.setTimeout(() => {
      setJustRaisedId((cur) => (cur === modalPlan.id ? null : cur));
    }, 1800);
  };

  const filtered =
    category === "All"
      ? UNDATED_VOYAGE_PLANS
      : UNDATED_VOYAGE_PLANS.filter((p) => p.category === category);

  return (
    <>
      {/* =========================================================
          UNCLAIMED BOUNTY BOARD — RAISE THE BOUNTY WITH SUGGESTIONS
          ========================================================= */}
      <section
        id={bountySectionId}
        className={`border-t-[3px] border-border-ink py-18 sm:py-24 ${
          isDark ? "bg-[#0B0616]" : "bg-surface-alt/65"
        }`}
      >
        <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <RubberScrollReveal direction="up">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div>
                <h2 className="font-display text-[34px] leading-[1.05] font-extrabold tracking-[-0.03em] text-ink sm:text-[48px]">
                  Unclaimed Targets — Raise the Bounty
                </h2>
                <p className="gear-scalable-copy mt-2 max-w-[62ch] text-sm font-medium text-muted sm:text-base">
                  Want to push a certification or future app build higher on my priority list? Drop a <strong>feature idea, study tip, or resource</strong> on any target to raise its bounty by <strong>+฿50M</strong>!
                </p>
              </div>

              {/* Category Filters: All · Certification · Build · Study · Community */}
              <div className="flex flex-wrap items-center gap-2">
                {(["All", "Certification", "Build", "Study", "Community"] as const).map(
                  (cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={(e) => {
                          setCategory(cat);
                          fireGear5Pop(e.currentTarget, { sfxText: "SANTORYU!!" });
                        }}
                        className={`rubber-pill rounded-full border-2 px-3.5 py-1.5 font-mono text-xs font-extrabold transition-colors ${
                          active
                            ? "border-border-ink bg-accent text-on-accent shadow-[3px_3px_0_var(--color-shadow-cel)]"
                            : "border-border-ink bg-surface text-ink hover:bg-surface-alt"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          </RubberScrollReveal>

          {/* Cross-Guild Wooden Scroll Rack Beam */}
          <div className="mt-10">
            <div className="op-scroll-rack-beam relative mx-auto mb-8 flex h-5 items-center justify-between px-6">
              <span
                aria-hidden="true"
                className={`h-3 w-3 rounded-full border-2 bg-[#FACC15] ${
                  isDark ? "border-[#1A0D05]" : "border-[#1B1136]"
                }`}
              />
              <span
                className={`rounded-sm px-3 py-0.5 font-mono text-[11px] font-extrabold uppercase tracking-widest text-[#FDE68A] ${
                  isDark
                    ? "border border-[#D49B38]/75 bg-[#22140B] shadow-[0_2px_8px_rgba(0,0,0,0.65)]"
                    : "bg-[#1B1136]"
                }`}
              >
                Cross-Guild Target Scrolls · Someday (TBD)
              </span>
              <span
                aria-hidden="true"
                className={`h-3 w-3 rounded-full border-2 bg-[#FACC15] ${
                  isDark ? "border-[#1A0D05]" : "border-[#1B1136]"
                }`}
              />
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((plan, idx) => {
                const totalBountyM = getBountyM(plan);
                const tips = getTips(plan.id);
                const latestTip = tips[0];
                const isPinned = pinnedTargetId === plan.id;
                const isJustRaised = justRaisedId === plan.id;

                return (
                  <RubberScrollReveal
                    key={plan.id}
                    delayMs={idx * 60}
                    direction="up"
                    className="h-full"
                  >
                    <div
                      onMouseEnter={() =>
                        onHoverReadout?.(
                          `UNCLAIMED TARGET · ฿${totalBountyM.toLocaleString()}M · ${tips.length} tips`
                        )
                      }
                      onMouseLeave={() => onHoverReadout?.("OBSERVATION · X-RAY INVERT")}
                      className={`g3-stack-item relative flex h-full flex-col pt-1 ${
                        isJustRaised ? "animate-g5-boing" : ""
                      }`}
                    >
                      {/* V-Shaped Braided Hanging Cord & Brass Ring */}
                      <svg
                        viewBox="0 0 120 26"
                        fill="none"
                        aria-hidden="true"
                        className="pointer-events-none mx-auto -mb-1 h-6 w-28 overflow-visible"
                      >
                        <path
                          d="M58 6 L16 25 M62 6 L104 25"
                          stroke={isDark ? "#C49558" : "#8B5A2B"}
                          strokeWidth="2.4"
                          strokeDasharray="4.5 2.5"
                          strokeLinecap="round"
                        />
                        <circle
                          cx="60"
                          cy="5"
                          r="4"
                          fill={isDark ? "#E5A93C" : "#D97706"}
                          stroke={isDark ? "#1A0D05" : "#3B1F0E"}
                          strokeWidth="2"
                        />
                      </svg>

                      {/* Cohesive Scroll Unit: Both Dowels + Parchment Body move together under Gears & Haki */}
                      <article
                        data-dominion=""
                        className="op-target-scroll-card rubber-card poster-swing gear-reactive-frame relative flex h-full flex-col"
                      >
                        {/* Top Turned Wooden Scroll Roller with Brass Finials */}
                        <div
                          aria-hidden="true"
                          className="op-scroll-dowel relative z-20 -mx-3 h-4"
                        />

                        {/* Unrolled Vertical Parchment Scroll Body */}
                        <div
                          className={`op-target-scroll relative flex flex-1 flex-col justify-between p-5 ${
                            armamentOn
                              ? "haki-armament-surface"
                              : observationOn
                                ? "haki-observation-surface"
                                : isPinned
                                  ? "ring-2 ring-[#DC2626]"
                                  : ""
                          }`}
                        >
                          <ArmamentShineOverlay active={armamentOn} />
                          <ObservationFutureSightOverlay
                            active={observationOn && !armamentOn}
                            burstKey={obsBurstKey}
                          />

                          <div className="relative z-10">
                            <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] font-extrabold">
                              <span
                                className="rounded px-2 py-0.5 text-white"
                                style={{ backgroundColor: plan.accentHex }}
                              >
                                {plan.category.toUpperCase()}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => openRaiseModal(plan, e.currentTarget)}
                                className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-extrabold transition-colors ${
                                  armamentOn
                                    ? "border-[#FBBF24]/60 bg-black/60 text-[#FDE047] hover:bg-[#F59E0B] hover:text-black"
                                    : isDark
                                      ? "border-[#7D5E3F] bg-[#1A130D] text-[#F2E5CD] hover:border-[#F59E0B] hover:text-[#F5B942]"
                                      : "border-border-ink bg-surface-alt text-accent hover:bg-accent hover:text-on-accent"
                                }`}
                              >
                                <MessageSquare className="h-2.5 w-2.5" />
                                {tips.length} {tips.length === 1 ? "Tip" : "Tips"}
                              </button>
                            </div>

                            <div
                              className={`mt-2 border-y-2 border-dashed py-1.5 text-center font-display text-sm font-extrabold tracking-[0.2em] ${
                                armamentOn
                                  ? "border-[#FBBF24]/45 text-[#FDE047]"
                                  : isDark
                                    ? "border-[#C89646]/45 text-[#F5B942]"
                                    : "border-border-ink/40 text-punch"
                              }`}
                            >
                              {armamentOn ? "HARDENED TARGET" : "UNCLAIMED TARGET"}
                            </div>

                            <h3
                              className={`mt-3 font-display text-lg leading-snug font-extrabold sm:text-xl ${
                                armamentOn
                                  ? "text-white"
                                  : isDark
                                    ? "text-[#FAF2E1]"
                                    : "text-ink"
                              }`}
                            >
                              {plan.title}
                            </h3>
                            <p
                              className={`gear-scalable-copy mt-1.5 text-xs leading-relaxed ${
                                armamentOn
                                  ? "text-white/80"
                                  : isDark
                                    ? "text-[#D0C1A8]"
                                    : "text-muted"
                              }`}
                            >
                              {plan.why}
                            </p>

                            {observationOn && !armamentOn && (
                              <div
                                className={`mt-3 rounded-lg border border-dashed border-[#D91B7A] px-2.5 py-1.5 font-mono text-[10.5px] ${
                                  isDark ? "bg-[#150E0B]/95" : "bg-white/95"
                                }`}
                              >
                                <div className="font-extrabold text-[#F472B6]">
                                  X-RAY · {plan.islandCodename}
                                </div>
                                <div
                                  className={`mt-0.5 ${
                                    isDark ? "text-[#FAF2E1]" : "text-ink"
                                  }`}
                                >
                                  Stage: {plan.stage} · {plan.milestones.length} milestones
                                </div>
                              </div>
                            )}

                            {/* Latest Crew Tip Preview right on the Bounty Slip */}
                            {latestTip && (
                              <button
                                type="button"
                                onClick={() => openRaiseModal(plan)}
                                className={`mt-3 block w-full cursor-pointer rounded-xl border border-dashed p-2.5 text-left transition-colors ${
                                  armamentOn
                                    ? "border-white/25 bg-black/45 hover:bg-black/65"
                                    : isDark
                                      ? "border-[#8C6B46]/55 bg-[#19130D] hover:bg-[#221A12]"
                                      : "border-border-ink/45 bg-surface-alt/85 hover:bg-surface-alt"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 font-mono text-[9px] font-extrabold">
                                  <span
                                    className={`inline-flex items-center gap-1 ${
                                      isDark ? "text-[#F5B942]" : "text-accent"
                                    }`}
                                  >
                                    <Lightbulb className="h-2.5 w-2.5 text-punch" />
                                    LATEST TIP · {latestTip.author}
                                  </span>
                                  <span className="text-punch">{latestTip.kind}</span>
                                </div>
                                <p
                                  className={`mt-1 line-clamp-2 text-[11px] leading-snug ${
                                    armamentOn
                                      ? "text-white/85"
                                      : isDark
                                        ? "text-[#E8DAC2]"
                                        : "text-ink/85"
                                  }`}
                                >
                                  &ldquo;{latestTip.comment}&rdquo;
                                </p>
                              </button>
                            )}
                          </div>

                          <div
                            className={`relative z-10 mt-4 border-t-2 border-dashed pt-3 ${
                              armamentOn
                                ? "border-[#FBBF24]/45"
                                : isDark
                                  ? "border-[#8C6B46]/45"
                                  : "border-border-ink"
                            }`}
                          >
                            <div className="flex items-baseline justify-between">
                              <span
                                className={`font-mono text-[10px] font-bold ${
                                  armamentOn
                                    ? "text-[#C4B5FD]"
                                    : isDark
                                      ? "text-[#C4B297]"
                                      : "text-muted"
                                }`}
                              >
                                AMBITION BOUNTY
                              </span>
                              <span
                                className={`font-mono text-base font-extrabold tabular-nums ${
                                  armamentOn
                                    ? "text-[#FCD34D]"
                                    : isDark
                                      ? "text-[#F5B942]"
                                      : "text-accent"
                                }`}
                              >
                                ฿ {totalBountyM.toLocaleString()}M-
                              </span>
                            </div>

                            <div className="mt-2.5 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={(e) => openRaiseModal(plan, e.currentTarget)}
                                className={`rubber-pill inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-1.5 font-mono text-[10.5px] font-extrabold ${
                                  isDark && !armamentOn
                                    ? "border-[#1E1007] bg-[#F59E0B] text-[#1A0E06] shadow-[3px_3px_0_rgba(0,0,0,0.6)] hover:bg-[#FBBF24]"
                                    : "border-border-ink bg-accent text-on-accent"
                                }`}
                              >
                                <TrendingUp className="h-3.5 w-3.5" />
                                Suggest &amp; Raise (+50M)
                              </button>
                              <sakuga-tooltip
                                wrap="true"
                                placement="top"
                                text={isPinned ? "Pinned Top Target" : "Pin Top Target"}
                                className="inline-flex shrink-0"
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    setPinnedTargetId(plan.id);
                                    fireGear5Pop(e.currentTarget, { sfxText: "TARGET SET!" });
                                  }}
                                  className={`rubber-pill cursor-pointer rounded-xl border-2 px-2.5 py-1.5 font-mono text-[10.5px] font-extrabold ${
                                    isPinned
                                      ? "border-[#1E1007] bg-[#DC2626] text-white"
                                      : isDark
                                        ? "border-[#8C673E] bg-[#1A130D] text-[#FAF2E1] hover:border-[#F59E0B]"
                                        : "border-border-ink bg-surface-alt text-ink hover:bg-surface"
                                  }`}
                                >
                                  {isPinned ? "Top ★" : "Pin"}
                                </button>
                              </sakuga-tooltip>
                            </div>
                          </div>
                        </div>

                        {/* Bottom Turned Wooden Scroll Roller with Brass Finials */}
                        <div
                          aria-hidden="true"
                          className="op-scroll-dowel relative z-20 -mx-3 h-4"
                        />
                      </article>
                    </div>
                  </RubberScrollReveal>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          COMMENT / SUGGESTION TO RAISE THE BOUNTY MODAL
          Visitor MUST leave a suggestion, tip, or idea to raise +฿50M!
          ========================================================= */}
      {modalPlan && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Suggest a tip and raise bounty for ${modalPlan.title}`}
        >
          <div
            className="fixed inset-0 bg-[var(--color-scrim)]"
            onClick={() => setModalPlan(null)}
          />
          <div className="animate-g5-boing relative z-10 flex max-h-[88dvh] w-full max-w-[680px] flex-col overflow-hidden rounded-[26px] border-[3px] border-border-ink bg-surface shadow-[10px_11px_0_var(--color-shadow-cel)]">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b-[2.5px] border-border-ink bg-surface-alt px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-extrabold">
                  <span
                    className="rounded px-2 py-0.5 text-white"
                    style={{ backgroundColor: modalPlan.accentHex }}
                  >
                    {modalPlan.category.toUpperCase()}
                  </span>
                  <span className="text-punch">
                    DROP A SUGGESTION TO RAISE BOUNTY +฿50M
                  </span>
                </div>
                <h3 className="mt-1 font-display text-xl font-extrabold text-ink sm:text-2xl">
                  {modalPlan.title}
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
                  <span className="text-muted">
                    Current: ฿ {getBountyM(modalPlan).toLocaleString()}M-
                  </span>
                  <span className="text-punch">→</span>
                  <span className="text-accent">
                    After Your Tip: ฿ {(getBountyM(modalPlan) + 50).toLocaleString()}M-
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setModalPlan(null)}
                aria-label="Close raise bounty modal"
                className="rubber-pill grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-border-ink bg-surface text-ink hover:bg-accent hover:text-on-accent"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body: Suggestion Form + Existing Crew Tips */}
            <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-5">
              {/* Required Suggestion Form */}
              <form
                onSubmit={handleSubmitSuggestionAndRaise}
                className="rounded-2xl border-2 border-border-ink bg-surface-alt p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="bounty-tip-textarea"
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] font-extrabold uppercase text-ink"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-punch" />
                    Your Suggestion, Tip, or Feature Idea (Required)
                  </label>
                  <div className="flex flex-wrap gap-1">
                    {TIP_KINDS.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setTipKind(k)}
                        className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-extrabold transition-colors ${
                          tipKind === k
                            ? "border-border-ink bg-accent text-on-accent"
                            : "border-border-subtle bg-surface text-muted hover:text-ink"
                        }`}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  ref={textareaRef}
                  id="bounty-tip-textarea"
                  rows={3}
                  value={tipComment}
                  onChange={(e) => {
                    setTipComment(e.target.value);
                    if (tipError) setTipError(null);
                  }}
                  placeholder={
                    modalPlan.category === "Certification" || modalPlan.category === "Study"
                      ? "Share a study tip, exam strategy, practice lab, or helpful course for this cert..."
                      : "Suggest a feature, UX twist, library, or creative idea I should include when building this..."
                  }
                  className="mt-2.5 w-full rounded-xl border-2 border-border-ink bg-surface px-3.5 py-2.5 text-sm font-medium text-ink placeholder:text-muted focus:outline-none"
                />

                {tipError && (
                  <p className="mt-1.5 font-mono text-[11px] font-extrabold text-[var(--color-feedback-error)]">
                    {tipError}
                  </p>
                )}

                <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <input
                    type="text"
                    value={tipAuthor}
                    onChange={(e) => setTipAuthor(e.target.value)}
                    placeholder="Your name / handle (optional)"
                    className="rounded-xl border-2 border-border-ink bg-surface px-3 py-2 text-xs font-semibold text-ink placeholder:text-muted sm:w-56"
                  />

                  <button
                    type="submit"
                    disabled={tipComment.trim().length < 4}
                    className={`rubber-pill inline-flex items-center justify-center gap-2 rounded-xl border-2 border-border-ink px-4 py-2 font-mono text-xs font-extrabold transition-[transform,background-color,border-color,opacity] duration-150 ${
                      tipComment.trim().length < 4
                        ? "cursor-not-allowed bg-surface text-muted opacity-65"
                        : "bg-accent text-on-accent shadow-[4px_4px_0_var(--color-shadow-cel)]"
                    }`}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Post Suggestion &amp; Raise +฿50M!
                  </button>
                </div>
              </form>

              {/* All Crew Suggestions & Tips for this Target */}
              <div>
                <div className="mb-2.5 flex items-center justify-between font-mono text-[11px] font-extrabold uppercase text-muted">
                  <span>
                    CREW SUGGESTIONS &amp; TIPS ({getTips(modalPlan.id).length})
                  </span>
                  <span className="text-accent">EACH TIP ADDS +฿50M</span>
                </div>

                <div className="space-y-2.5">
                  {getTips(modalPlan.id).length === 0 && (
                    <p className="text-sm text-muted">No tips yet for this target.</p>
                  )}
                  {getTips(modalPlan.id).map((tip) => (
                    <div
                      key={tip.id}
                      className="rounded-2xl border-2 border-border-ink bg-surface-alt p-3.5 shadow-[3px_3px_0_var(--color-shadow-cel)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-extrabold text-ink">
                            {tip.author}
                          </span>
                          <span className="rounded-md border border-border-ink bg-surface px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-accent">
                            {tip.kind}
                          </span>
                          <span className="rounded-md bg-punch/15 px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-punch">
                            +฿{tip.boostM}M
                          </span>
                        </div>
                        <span className="font-mono text-[10px] font-bold text-muted">
                          {tip.time}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink/90">
                        {tip.comment}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
