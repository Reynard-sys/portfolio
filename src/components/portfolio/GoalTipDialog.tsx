"use client";

import React, { memo, useEffect, useRef, useState } from "react";
import { Lightbulb, Send, X } from "lucide-react";
import { CommunityRequestError, communityErrorMessage, type GoalTip } from "@/lib/content/community";
import type { SiteGoal } from "@/lib/content/types";
import { MAX_MESSAGE_LEN } from "./commentsData";
import type { BountySuggestion, BountyTipKind, UndatedVoyagePlan } from "./portfolioData";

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

export function goalAccent(plan: BountyBoardGoal): string {
  return plan.accentHex ?? plan.accent ?? "#6d28d9";
}

export function toTipView(tip: GoalTip): BountyTipItem {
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
      if (e.key !== "Escape") return;
      // Otherwise the same key press goes on to close the sky behind the form
      e.preventDefault();
      onClose();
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
            {plan.why ? <p className="mt-1 text-sm leading-relaxed text-muted">{plan.why}</p> : null}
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
