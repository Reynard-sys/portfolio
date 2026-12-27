"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Lightbulb,
  MessageSquare,
  Send,
  TrendingUp,
  X,
} from "lucide-react";
import { useContent } from "@/lib/content/ContentProvider";
import { bold, useWording } from "@/lib/content/wording";
import {
  CommunityRequestError,
  DEFAULT_TIP_RAISE_BERRIES,
  berriesToM,
  communityErrorMessage,
  featuredGoalTip,
  fetchGoalTips,
  filterGoals,
  goalFilters,
  sortGoalTips,
  submitGoalTip,
  totalGoalBountyM,
  type GoalFilter,
  type GoalTip,
} from "@/lib/content/community";
import type { SiteGoal } from "@/lib/content/types";
import { MAX_MESSAGE_LEN } from "./commentsData";
import { EmptyBountyBoard } from "./EmptyBountyBoard";
import type {
  BountySuggestion,
  BountyTipKind,
  GearLevel,
  UndatedVoyagePlan,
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

/** Compatible with both published `SiteGoal` items and admin preview `UndatedVoyagePlan` items. */
export type BountyBoardGoal = (
  | Pick<SiteGoal, "id" | "title" | "category" | "why">
  | Pick<UndatedVoyagePlan, "id" | "title" | "category" | "why">
) & {
  accent?: string;
  accentHex?: string;
  bountyM?: number;
  bountyValueM?: number;
  claimed?: boolean;
};

export interface BountyTipItem extends Omit<BountySuggestion, "kind"> {
  kind: string;
  featured?: boolean;
}

const EMPTY_GOAL_TIPS: GoalTip[] = [];

function goalAccent(plan: BountyBoardGoal): string {
  return plan.accentHex ?? plan.accent ?? "#6d28d9";
}

function toTipView(tip: GoalTip): BountyTipItem {
  return {
    id: tip.id,
    author: tip.author,
    kind: tip.kind || "Feature Idea",
    comment: tip.message,
    time: tip.dateLabel || "Just now",
    boostM: tip.boostM,
    featured: tip.featured,
  };
}

export const BountyScrollCard = memo(function BountyScrollCard({
  plan,
  idx,
  totalBountyM,
  tipsCount,
  latestTip,
  isPinned,
  isJustRaised,
  isDark,
  armamentOn,
  observationOn,
  obsBurstKey,
  onHoverReadout,
  onOpenRaiseModal,
  onPinTarget,
}: {
  plan: BountyBoardGoal;
  idx: number;
  totalBountyM: number;
  tipsCount: number;
  latestTip: BountyTipItem | undefined;
  isPinned: boolean;
  isJustRaised: boolean;
  isDark: boolean;
  armamentOn: boolean;
  observationOn: boolean;
  obsBurstKey: number;
  onHoverReadout?: (text: string) => void;
  onOpenRaiseModal: (plan: BountyBoardGoal, el?: Element | null) => void;
  onPinTarget: (planId: string, el: Element) => void;
}) {
  const accentHex = goalAccent(plan);
  const isClaimed = plan.claimed === true;

  return (
    <RubberScrollReveal delayMs={idx * 60} direction="up" className="h-full">
      <div
        onMouseEnter={() =>
          onHoverReadout?.(
            `${isClaimed ? "CLAIMED TARGET" : "UNCLAIMED TARGET"} · ฿${totalBountyM.toLocaleString()}M · ${tipsCount} ${tipsCount === 1 ? "tip" : "tips"}`
          )
        }
        onMouseLeave={() => onHoverReadout?.("OBSERVATION · X-RAY INVERT")}
        className={`g3-stack-item relative flex h-full flex-col pt-1 [contain:layout_style] ${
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
          <div aria-hidden="true" className="op-scroll-dowel relative z-20 -mx-3 h-4" />

          {/* Unrolled Vertical Parchment Scroll Body */}
          <div
            className={`op-target-scroll relative flex flex-1 flex-col justify-between p-5 ${
              armamentOn
                ? "haki-armament-surface"
                : observationOn
                  ? "haki-observation-surface"
                  : !isClaimed && isPinned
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
                  style={{ backgroundColor: accentHex }}
                >
                  {plan.category.toUpperCase()}
                </span>
                {(!isClaimed || tipsCount > 0) && (
                  <button
                    type="button"
                    onClick={(e) => onOpenRaiseModal(plan, e.currentTarget)}
                    className={`tap inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-extrabold transition-colors ${
                      armamentOn
                        ? "border-[#FBBF24]/60 bg-black/60 text-[#FDE047] hover:bg-[#F59E0B] hover:text-black"
                        : isDark
                          ? "border-[#7D5E3F] bg-[#1A130D] text-[#F2E5CD] hover:border-[#F59E0B] hover:text-[#F5B942]"
                          : "border-border-ink bg-surface-alt text-accent hover:bg-accent hover:text-on-accent"
                    }`}
                  >
                    <MessageSquare className="h-2.5 w-2.5" />
                    {tipsCount} {tipsCount === 1 ? "Tip" : "Tips"}
                  </button>
                )}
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
                {isClaimed ? "CLAIMED TARGET" : "UNCLAIMED TARGET"}
              </div>

              {isClaimed && (
                <div className="mt-3 flex justify-center">
                  <span
                    className={`inline-block -rotate-6 select-none rounded-md border-[3px] px-3.5 py-1 font-display text-sm font-black tracking-[0.26em] uppercase shadow-[2px_2px_0_rgba(0,0,0,0.2)] ${
                      isDark
                        ? "border-[#F87171] bg-[#2D1014]/90 text-[#FCA5A5] ring-1 ring-inset ring-[#F87171]/50"
                        : "border-[#B91C1C] bg-[#FEE2E2]/85 text-[#991B1B] ring-1 ring-inset ring-[#B91C1C]/40"
                    }`}
                  >
                    CLAIMED
                  </span>
                </div>
              )}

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

              {/* Latest Featured Crew Tip Preview right on the Bounty Slip */}
              {latestTip && (
                <button
                  type="button"
                  onClick={() => onOpenRaiseModal(plan)}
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
                  {isClaimed ? "FINAL BOUNTY" : "AMBITION BOUNTY"}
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

              {!isClaimed && (
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => onOpenRaiseModal(plan, e.currentTarget)}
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
                      onClick={(e) => onPinTarget(plan.id, e.currentTarget)}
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
              )}
            </div>
          </div>

          {/* Bottom Turned Wooden Scroll Roller with Brass Finials */}
          <div aria-hidden="true" className="op-scroll-dowel relative z-20 -mx-3 h-4" />
        </article>
      </div>
    </RubberScrollReveal>
  );
});

export const RaiseBountyModal = memo(function RaiseBountyModal({
  plan,
  currentBountyM,
  tips,
  removedCount = 0,
  tipsError = false,
  onRetryTips,
  onClose,
  onSubmitTip,
}: {
  plan: BountyBoardGoal;
  currentBountyM: number;
  tips: ReadonlyArray<BountyTipItem>;
  removedCount?: number;
  tipsError?: boolean;
  onRetryTips?: () => void;
  onClose: () => void;
  onSubmitTip: (
    planId: string,
    payload: {
      author: string;
      kind: BountyTipKind;
      comment: string;
      website?: string;
      waited?: number;
    },
    submitBtn: Element | null
  ) => void | Promise<void>;
}) {
  const accentHex = goalAccent(plan);
  const isClaimed = plan.claimed === true;
  const [tipKind, setTipKind] = useState<BountyTipKind>(
    plan.category === "Certification" || plan.category === "Study"
      ? "Study Tip"
      : "Feature Idea"
  );
  const [tipAuthor, setTipAuthor] = useState("");
  const [tipComment, setTipComment] = useState("");
  const [website, setWebsite] = useState("");
  const [tipError, setTipError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const openedAtRef = useRef<number>(Date.now());
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setTipKind(
      plan.category === "Certification" || plan.category === "Study"
        ? "Study Tip"
        : "Feature Idea"
    );
    setTipComment("");
    setWebsite("");
    setTipError(null);
    setSubmitting(false);
    openedAtRef.current = Date.now();
    const timer = !isClaimed
      ? window.setTimeout(() => textareaRef.current?.focus(), 40)
      : 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [plan, isClaimed, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isClaimed || submitting) return;
    const cleaned = tipComment.trim().replace(/\s+/g, " ");
    if (cleaned.length < 4) {
      setTipError("Write a quick suggestion, tip, or idea first to raise the bounty.");
      return;
    }
    const submitBtn = (e.currentTarget as HTMLFormElement).querySelector(
      'button[type="submit"]'
    );
    setSubmitting(true);
    setTipError(null);
    try {
      await onSubmitTip(
        plan.id,
        {
          author: tipAuthor.trim().replace(/\s+/g, " ") || "Visiting Pirate",
          kind: tipKind,
          comment: cleaned,
          website,
          waited: Math.max(0, Date.now() - openedAtRef.current),
        },
        submitBtn
      );
      setTipComment("");
      setWebsite("");
      setTipError(null);
      openedAtRef.current = Date.now();
    } catch (error) {
      const code = error instanceof CommunityRequestError ? error.code : "unknown";
      setTipError(communityErrorMessage(code, "tip"));
    } finally {
      setSubmitting(false);
    }
  };

  const left = MAX_MESSAGE_LEN - tipComment.length;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        isClaimed
          ? `Tips for claimed goal ${plan.title}`
          : `Suggest a tip and raise bounty for ${plan.title}`
      }
    >
      <div className="fixed inset-0 bg-[var(--color-scrim)]" onClick={onClose} />
      <div className="animate-g5-boing relative z-10 flex max-h-[88dvh] w-full max-w-[680px] flex-col overflow-hidden rounded-[26px] border-[3px] border-border-ink bg-surface shadow-[10px_11px_0_var(--color-shadow-cel)]">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b-[2.5px] border-border-ink bg-surface-alt px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-extrabold">
              <span
                className="rounded px-2 py-0.5 text-white"
                style={{ backgroundColor: accentHex }}
              >
                {plan.category.toUpperCase()}
              </span>
              <span className="text-punch">
                {isClaimed
                  ? "CLAIMED GOAL"
                  : "DROP A SUGGESTION TO RAISE BOUNTY +฿50M"}
              </span>
            </div>
            <h3 className="mt-1 font-display text-xl font-extrabold text-ink sm:text-2xl">
              {plan.title}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
              <span className="text-muted">
                {isClaimed ? "Final Bounty" : "Current"}: ฿ {currentBountyM.toLocaleString()}M-
              </span>
              {!isClaimed && (
                <>
                  <span className="text-punch">→</span>
                  <span className="text-accent">
                    After Your Tip: ฿ {(currentBountyM + 50).toLocaleString()}M-
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close raise bounty modal"
            className="rubber-pill grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-border-ink bg-surface text-ink hover:bg-accent hover:text-on-accent"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body: Suggestion Form (open goals only) + Existing Crew Tips */}
        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-5">
          {!isClaimed && (
            <form
              onSubmit={handleSubmit}
              className="relative rounded-2xl border-2 border-border-ink bg-surface-alt p-4"
            >
              {/* Hidden trap field for automated spam; visitors never see or tab to it */}
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: "-9999px",
                  width: "1px",
                  height: "1px",
                  overflow: "hidden",
                  opacity: 0,
                  pointerEvents: "none",
                }}
              >
                <label htmlFor="bounty-tip-website">Website</label>
                <input
                  id="bounty-tip-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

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
                maxLength={MAX_MESSAGE_LEN}
                value={tipComment}
                onChange={(e) => {
                  setTipComment(e.target.value);
                  if (tipError) setTipError(null);
                }}
                placeholder={
                  plan.category === "Certification" || plan.category === "Study"
                    ? "Share a study tip, exam strategy, practice lab, or helpful course for this cert..."
                    : "Suggest a feature, UX twist, library, or creative idea I should include when building this..."
                }
                className="mt-2.5 w-full rounded-xl border-2 border-border-ink bg-surface px-3.5 py-2.5 text-sm font-medium text-ink placeholder:text-muted focus:outline-none"
              />

              <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[10.5px] text-muted">
                <span>Shown here right away. Reynard picks which tips appear on the card.</span>
                <span className="shrink-0 tabular-nums">{left} left</span>
              </div>

              {tipError && (
                <p
                  role="alert"
                  className="mt-2 font-mono text-[11px] font-extrabold text-[var(--color-feedback-error)]"
                >
                  {tipError}
                </p>
              )}

              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <input
                  type="text"
                  maxLength={60}
                  value={tipAuthor}
                  onChange={(e) => {
                    setTipAuthor(e.target.value);
                    if (tipError) setTipError(null);
                  }}
                  placeholder="Your name / handle (optional)"
                  className="rounded-xl border-2 border-border-ink bg-surface px-3 py-2 text-xs font-semibold text-ink placeholder:text-muted sm:w-56"
                />

                <button
                  type="submit"
                  disabled={submitting || tipComment.trim().length < 4}
                  className={`rubber-pill inline-flex items-center justify-center gap-2 rounded-xl border-2 border-border-ink px-4 py-2 font-mono text-xs font-extrabold transition-[transform,background-color,border-color,opacity] duration-150 ${
                    submitting || tipComment.trim().length < 4
                      ? "cursor-not-allowed bg-surface text-muted opacity-65"
                      : "bg-accent text-on-accent shadow-[4px_4px_0_var(--color-shadow-cel)]"
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  {submitting ? "Posting…" : "Post Suggestion & Raise +฿50M!"}
                </button>
              </div>
            </form>
          )}

          {/* All Crew Suggestions & Tips for this Target */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-extrabold uppercase text-muted">
              <span>
                CREW SUGGESTIONS &amp; TIPS ({tips.length}
                {removedCount > 0 ? ` · ${removedCount} removed` : ""})
              </span>
              {!isClaimed && <span className="text-accent">EACH TIP ADDS +฿50M</span>}
            </div>

            {tipsError && (
              <div
                role="alert"
                className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-border-ink bg-surface-alt px-3.5 py-2.5 text-xs font-semibold text-ink"
              >
                <span>Could not load tips right now.</span>
                {onRetryTips && (
                  <button
                    type="button"
                    onClick={onRetryTips}
                    className="rubber-pill cursor-pointer rounded-lg border-2 border-border-ink bg-accent px-3 py-1 font-mono text-[11px] font-extrabold text-on-accent"
                  >
                    Try again
                  </button>
                )}
              </div>
            )}

            <div className="space-y-2.5">
              {!tipsError && tips.length === 0 && (
                <p className="text-sm text-muted">No tips yet for this target.</p>
              )}
              {tips.map((tip) => (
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
                        +฿{tip.boostM.toLocaleString()}M
                      </span>
                      {tip.featured === false && (
                        <span className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 font-mono text-[9.5px] font-bold text-muted">
                          Not featured
                        </span>
                      )}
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
  );
});

/* =========================================================
   UNCLAIMED BOUNTY BOARD (Published Goals from Database)
   - Category Filters: All · Certification · Build · Study · Community (+ Claimed when any exist)
   - Shared database tips & raised bounties, loaded when the board comes near
   ========================================================= */
export const V6UnifiedHorizonSection = memo(function V6UnifiedHorizonSection({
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
  const { goals } = useContent();
  const words = useWording("goals");
  const hasOpenGoals = useMemo(() => goals.some((g) => !g.claimed), [goals]);
  const hasClaimedGoals = useMemo(() => goals.some((g) => g.claimed), [goals]);
  const filters = useMemo(() => goalFilters(goals), [goals]);

  const [category, setCategory] = useState<GoalFilter>(() =>
    goals.length > 0 && !goals.some((g) => !g.claimed) ? "Claimed" : "All"
  );
  const [pinnedTargetId, setPinnedTargetId] = useState<string | null>(
    () => goals.find((g) => !g.claimed)?.id ?? null
  );

  const [tipsByGoal, setTipsByGoal] = useState<Record<string, GoalTip[]>>({});
  const [removedByGoal, setRemovedByGoal] = useState<Record<string, number>>({});
  const [tipsErrorByGoal, setTipsErrorByGoal] = useState<Record<string, boolean>>({});

  // Raise-Bounty-With-Suggestion Modal state
  const [modalPlan, setModalPlan] = useState<BountyBoardGoal | null>(null);
  const [justRaisedId, setJustRaisedId] = useState<string | null>(null);

  const sectionRef = useRef<HTMLElement>(null);
  const fetchedIdsRef = useRef(new Set<string>());
  const nearRef = useRef(false);

  // Keep selected filter valid if goals change
  useEffect(() => {
    if (category === "Claimed" && !hasClaimedGoals) setCategory("All");
    else if (category === "All" && !hasOpenGoals && hasClaimedGoals) setCategory("Claimed");
  }, [category, hasOpenGoals, hasClaimedGoals]);

  const loadTipsForGoal = useCallback(async (goalId: string) => {
    fetchedIdsRef.current.add(goalId);
    try {
      const result = await fetchGoalTips(goalId);
      setTipsByGoal((prev) => {
        // Keep any newly posted tip from this session if the read did not include it yet
        const seen = new Set(result.tips.map((t) => t.id));
        const existing = (prev[goalId] ?? []).filter((t) => !seen.has(t.id));
        return { ...prev, [goalId]: sortGoalTips([...existing, ...result.tips]) };
      });
      setRemovedByGoal((prev) => ({ ...prev, [goalId]: result.removedCount }));
      setTipsErrorByGoal((prev) => ({ ...prev, [goalId]: false }));
    } catch {
      setTipsErrorByGoal((prev) => ({ ...prev, [goalId]: true }));
    }
  }, []);

  const loadAllTips = useCallback(() => {
    for (const goal of goals) {
      if (!fetchedIdsRef.current.has(goal.id)) {
        void loadTipsForGoal(goal.id);
      }
    }
  }, [goals, loadTipsForGoal]);

  // Load tips when the board comes near the screen
  useEffect(() => {
    if (goals.length === 0) return;
    if (nearRef.current) {
      loadAllTips();
      return;
    }
    const el = sectionRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      nearRef.current = true;
      loadAllTips();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          nearRef.current = true;
          io.disconnect();
          loadAllTips();
        }
      },
      { rootMargin: "800px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [goals, loadAllTips]);

  const openRaiseModal = useCallback(
    (plan: BountyBoardGoal, el?: Element | null) => {
      setModalPlan(plan);
      if (!fetchedIdsRef.current.has(plan.id)) {
        void loadTipsForGoal(plan.id);
      }
      if (el && !plan.claimed) {
        fireGear5Pop(el, { sfxText: "DROP A TIP!" });
      }
    },
    [loadTipsForGoal]
  );

  const closeRaiseModal = useCallback(() => setModalPlan(null), []);

  const handlePinTarget = useCallback((planId: string, el: Element) => {
    setPinnedTargetId(planId);
    fireGear5Pop(el, { sfxText: "TARGET SET!" });
  }, []);

  const handleSubmitTip = useCallback(
    async (
      planId: string,
      payload: {
        author: string;
        kind: BountyTipKind;
        comment: string;
        website?: string;
        waited?: number;
      },
      submitBtn: Element | null
    ) => {
      const { id } = await submitGoalTip({
        goalId: planId,
        author: payload.author,
        kind: payload.kind,
        message: payload.comment,
        website: payload.website ?? "",
        waited: payload.waited ?? 0,
      });

      const now = Date.now();
      const newTip: GoalTip = {
        id,
        goalId: planId,
        author: payload.author,
        kind: payload.kind,
        message: payload.comment,
        raisedAmount: DEFAULT_TIP_RAISE_BERRIES,
        boostM: berriesToM(DEFAULT_TIP_RAISE_BERRIES),
        createdAt: new Date(now).toISOString(),
        postedAt: now,
        dateLabel: "Just now",
        featured: false,
      };

      setTipsByGoal((prev) => ({
        ...prev,
        [planId]: sortGoalTips([newTip, ...(prev[planId] ?? []).filter((t) => t.id !== id)]),
      }));
      setJustRaisedId(planId);

      fireGear5Pop(submitBtn, {
        sfxText: "+฿50M!! BIG NEWS!",
        withBurst: true,
        withDonut: true,
      });

      window.setTimeout(() => {
        setJustRaisedId((cur) => (cur === planId ? null : cur));
      }, 1800);
    },
    []
  );

  const filtered = useMemo(() => filterGoals(goals, category), [goals, category]);

  const modalTips = useMemo(() => {
    if (!modalPlan) return [];
    return (tipsByGoal[modalPlan.id] ?? EMPTY_GOAL_TIPS).map(toTipView);
  }, [modalPlan, tipsByGoal]);

  const modalBountyM = useMemo(() => {
    if (!modalPlan) return 0;
    const base = modalPlan.bountyM ?? modalPlan.bountyValueM ?? 0;
    return totalGoalBountyM(base, tipsByGoal[modalPlan.id] ?? EMPTY_GOAL_TIPS);
  }, [modalPlan, tipsByGoal]);

  return (
    <>
      <section
        ref={sectionRef}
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
                  {words.heading}
                </h2>
                <p className="gear-scalable-copy mt-2 max-w-[62ch] text-sm font-medium text-muted sm:text-base">
                  {bold(words.intro)}
                </p>
              </div>

              {goals.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {filters.map((cat) => {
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
                  })}
                </div>
              )}
            </div>
          </RubberScrollReveal>

          {goals.length === 0 ? (
            <div className="mt-10">
              <EmptyBountyBoard />
            </div>
          ) : (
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
                  {category === "Claimed" ? "Claimed goals" : "Goals without a date yet"}
                </span>
                <span
                  aria-hidden="true"
                  className={`h-3 w-3 rounded-full border-2 bg-[#FACC15] ${
                    isDark ? "border-[#1A0D05]" : "border-[#1B1136]"
                  }`}
                />
              </div>

              {filtered.length === 0 ? (
                <p className="rounded-2xl border-2 border-dashed border-border-ink/40 bg-surface/60 px-6 py-10 text-center font-mono text-sm font-bold text-muted">
                  No open goals in this category yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
                  {filtered.map((goal, idx) => {
                    const tips = tipsByGoal[goal.id] ?? EMPTY_GOAL_TIPS;
                    const featured = featuredGoalTip(tips);
                    return (
                      <BountyScrollCard
                        key={goal.id}
                        plan={goal}
                        idx={idx}
                        totalBountyM={totalGoalBountyM(goal.bountyM, tips)}
                        tipsCount={tips.length}
                        latestTip={featured ? toTipView(featured) : undefined}
                        isPinned={pinnedTargetId === goal.id}
                        isJustRaised={justRaisedId === goal.id}
                        isDark={isDark}
                        armamentOn={armamentOn}
                        observationOn={observationOn}
                        obsBurstKey={obsBurstKey}
                        onHoverReadout={onHoverReadout}
                        onOpenRaiseModal={openRaiseModal}
                        onPinTarget={handlePinTarget}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {modalPlan && (
        <RaiseBountyModal
          plan={modalPlan}
          currentBountyM={modalBountyM}
          tips={modalTips}
          removedCount={removedByGoal[modalPlan.id] ?? 0}
          tipsError={Boolean(tipsErrorByGoal[modalPlan.id])}
          onRetryTips={() => {
            void loadTipsForGoal(modalPlan.id);
          }}
          onClose={closeRaiseModal}
          onSubmitTip={handleSubmitTip}
        />
      )}
    </>
  );
});
