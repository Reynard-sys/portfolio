"use client";

import React, { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { CommunityRequestError, communityErrorMessage, type GoalTip } from "@/lib/content/community";
import type { SiteGoal } from "@/lib/content/types";
import { MAX_MESSAGE_LEN } from "./commentsData";
import type { BountySuggestion, BountyTipKind, UndatedVoyagePlan } from "./portfolioData";
import { useModal } from "./useModal";
import s from "./GoalTipDialog.module.css";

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

/** Each kind of tip hangs on its own colour of wish slip, as at a Japanese star festival. */
const SLIP: Record<string, string> = {
  "Feature Idea": "#b3261e",
  "Study Tip": "#22548f",
  Resource: "#2d6b46",
  "Tool Rec": "#9a6412",
};

const RAISE_M = 50;
const MIN_TIP_LEN = 4;

export function goalAccent(plan: BountyBoardGoal): string {
  const accent = plan.accentHex ?? plan.accent;
  // The site's default violet has no place at the festival: indigo dye stands in for it
  return !accent || accent.toLowerCase() === "#6d28d9" ? "#27518c" : accent;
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
  from,
  currentBountyM,
  tips,
  removedCount = 0,
  tipsError = false,
  onRetryTips,
  onClose,
  onSubmitTip,
}: {
  plan: BountyBoardGoal;
  /** The lantern on the pier or in the sky, which this one is while it is open. */
  from?: Element | null;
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
    }
  ) => void | Promise<void>;
}) {
  const lanternRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { dialogRef, close, dialogProps } = useModal(onClose, {
    paper: lanternRef,
    from,
    swing: "rotate(-1.4deg)",
    otherwise: [
      { transform: "translateY(70px) rotate(-2.5deg)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    duration: 640,
  });
  // The lower rod rides down with the paper as it unrolls
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    scroll?.style.setProperty("--drop", `${scroll.offsetHeight - 40}px`);
  }, []);
  const isClaimed = plan.claimed === true;
  const studying = plan.category === "Certification" || plan.category === "Study";
  const [tipKind, setTipKind] = useState<BountyTipKind>(studying ? "Study Tip" : "Feature Idea");
  const [tipAuthor, setTipAuthor] = useState("");
  const [tipComment, setTipComment] = useState("");
  const [website, setWebsite] = useState("");
  const [tipError, setTipError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** The tip just posted. It stays on the lantern as it lifts. */
  const [posted, setPosted] = useState<string | null>(null);
  const openedAtRef = useRef<number>(Date.now());
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // A phone keyboard would cover the lantern before anyone has seen it
  useEffect(() => {
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) textareaRef.current?.focus({ preventScroll: true });
  }, []);

  const cleaned = tipComment.trim().replace(/\s+/g, " ");
  const ready = cleaned.length >= MIN_TIP_LEN;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isClaimed || submitting) return;
    if (!ready) {
      setTipError("Write a short tip first, at least 4 characters.");
      textareaRef.current?.focus();
      return;
    }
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
        }
      );
      setPosted(cleaned);
      setTipComment("");
      setWebsite("");
      openedAtRef.current = Date.now();
    } catch (error) {
      const code = error instanceof CommunityRequestError ? error.code : "unknown";
      setTipError(communityErrorMessage(code, "tip"));
    } finally {
      setSubmitting(false);
    }
  };

  const left = MAX_MESSAGE_LEN - tipComment.length;
  const wish = cleaned || posted;
  // The flame is fed by the writing, and is full by about two sentences
  const fed = posted && !cleaned ? 1 : Math.min(1, cleaned.length / 120);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="goal-tip-title"
      className={s.dialog}
      style={{ "--fed": fed } as React.CSSProperties}
      {...dialogProps}
    >
      <div ref={lanternRef} className={s.lantern} data-lifted={(posted && !cleaned) || undefined}>
        <div className={s.body}>
          <span aria-hidden="true" className={s.glow} />
          <span aria-hidden="true" className={s.paper} />
          <div className={s.wish}>
            <span className={s.category} style={{ backgroundColor: `color-mix(in srgb, ${goalAccent(plan)} 76%, #1a0c04)` }}>
              {plan.category}
            </span>
            <h2 id="goal-tip-title">{plan.title}</h2>
            {isClaimed ? (
              <span className={s.stamp}>Claimed</span>
            ) : (
              <p aria-hidden="true" className={s.written} data-empty={!wish || undefined}>
                {wish || "Your tip gets written here"}
              </p>
            )}
          </div>
        </div>
        <div className={s.tag}>
          <span>{isClaimed ? "Final bounty" : "Bounty"}</span>
          <strong>
            ฿ {currentBountyM.toLocaleString()}M
            {!isClaimed && ready && (
              <em>
                <ArrowRight aria-hidden="true" />
              <span className="sr-only">rises to</span>
                {(currentBountyM + RAISE_M).toLocaleString()}M
              </em>
            )}
          </strong>
        </div>
      </div>

      <div ref={scrollRef} className={s.scroll}>
        <span aria-hidden="true" className={s.rod} />
        <div className={`op-heat ${s.sheet}`}>
          <button type="button" onClick={close} aria-label="Close tips" className={`rubber-pill ${s.close}`}>
            <X aria-hidden="true" />
          </button>

          <h3 className={s.heading}>{isClaimed ? "Tips that helped" : "Suggest a tip"}</h3>
          {plan.why && <p className={s.why}>{plan.why}</p>}

          {!isClaimed && (
            <form noValidate onSubmit={handleSubmit} className={s.form}>
              {/* Hidden trap field for automated spam; visitors never see or tab to it */}
              <div aria-hidden="true" className={s.trap}>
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

              <fieldset className={s.kinds}>
                <legend>What kind of tip?</legend>
                {TIP_KINDS.map((kind) => (
                  <label key={kind} style={{ "--slip": SLIP[kind] } as React.CSSProperties}>
                    <input type="radio" name="kind" value={kind} checked={tipKind === kind} onChange={() => setTipKind(kind)} />
                    <span>{kind === "Tool Rec" ? "Tool" : kind}</span>
                  </label>
                ))}
              </fieldset>

              <div>
                <label htmlFor="bounty-tip-textarea">Your tip</label>
                <textarea
                  ref={textareaRef}
                  id="bounty-tip-textarea"
                  rows={4}
                  maxLength={MAX_MESSAGE_LEN}
                  value={tipComment}
                  onChange={(e) => {
                    setTipComment(e.target.value);
                    if (tipError) setTipError(null);
                  }}
                  aria-invalid={Boolean(tipError)}
                  aria-describedby={tipError ? "bounty-tip-error" : "bounty-tip-note"}
                  placeholder={studying ? "A practice lab, a course, an exam strategy…" : "A feature, a library, a twist worth building…"}
                />
                <p id="bounty-tip-error" role="alert" className={s.error}>
                  {tipError}
                </p>
                {!tipError && (
                  <p id="bounty-tip-note" className={s.note}>
                    {left} {left === 1 ? "character" : "characters"} left
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="bounty-tip-author">
                  Your name <span>(optional)</span>
                </label>
                <input
                  id="bounty-tip-author"
                  type="text"
                  maxLength={60}
                  autoComplete="name"
                  value={tipAuthor}
                  onChange={(e) => setTipAuthor(e.target.value)}
                />
              </div>

              <div className={s.send}>
                <button type="submit" disabled={submitting} className={`rubber-pill ${s.raise}`}>
                  {submitting ? "Posting…" : `Suggest & raise +${RAISE_M}M`}
                </button>
                <p role="status">
                  {posted && !cleaned
                    ? "Your tip is up, and the bounty rose."
                    : "Posted here right away. Reynard picks which tips show on the lantern."}
                </p>
              </div>
            </form>
          )}

          <section className={s.tips}>
            <h3>
              {tips.length ? `${tips.length} ${tips.length === 1 ? "tip" : "tips"} so far` : "No tips yet"}
              {removedCount > 0 && <span>{removedCount} removed</span>}
            </h3>
            {tipsError && (
              <div role="alert" className={s.failed}>
                <p>The tips could not load.</p>
                {onRetryTips && (
                  <button type="button" onClick={onRetryTips} className="rubber-pill">
                    Try again
                  </button>
                )}
              </div>
            )}
            {!tipsError && tips.length === 0 && !isClaimed && <p className={s.none}>Yours would be the first to feed this flame.</p>}
            {tips.length > 0 && (
              <ul>
                {tips.map((tip) => (
                  <li key={tip.id} style={{ "--slip": SLIP[tip.kind] ?? "#7a4d25" } as React.CSSProperties}>
                    <p>{tip.comment}</p>
                    <footer>
                      <strong>{tip.author}</strong>
                      <span>{tip.kind}</span>
                      <span>{tip.time}</span>
                      <span>+{tip.boostM.toLocaleString()}M</span>
                      {tip.featured === false && <span>Not on the lantern</span>}
                    </footer>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <span aria-hidden="true" className={s.rod} />
      </div>
    </dialog>
  );
});
