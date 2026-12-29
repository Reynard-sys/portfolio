"use client";

import { memo, useRef } from "react";
import { Lightbulb, MessageSquare, Pin } from "lucide-react";
import type { GoalFilter } from "@/lib/content/community";
import { goalAccent, type BountyBoardGoal, type BountyTipItem } from "./GoalTipDialog";
import { fireGear5Pop } from "./sakugaHelpers";
import s from "./GoalFestival.module.css";

/** A goal written on a paper sky lantern. The wooden tag under it carries the bounty that feeds the flame. */
export const GoalLantern = memo(function GoalLantern({
  plan,
  totalBountyM,
  tipsCount,
  latestTip,
  isPinned,
  isJustRaised,
  armamentOn,
  observationOn,
  moored,
  onHoverReadout,
  onOpenRaiseModal,
  onPinTarget,
}: {
  plan: BountyBoardGoal;
  totalBountyM: number;
  tipsCount: number;
  latestTip: BountyTipItem | undefined;
  isPinned: boolean;
  isJustRaised: boolean;
  armamentOn: boolean;
  observationOn: boolean;
  /** Held by a rope to the pier, or loose in the sky. */
  moored: boolean;
  onHoverReadout?: (text: string) => void;
  onOpenRaiseModal: (plan: BountyBoardGoal, el?: Element | null) => void;
  onPinTarget: (planId: string, el: Element) => void;
}) {
  const claimed = plan.claimed === true;
  const tips = `${tipsCount} ${tipsCount === 1 ? "tip" : "tips"}`;
  return (
    <div
      className={s.float}
      data-raised={isJustRaised || undefined}
      onMouseEnter={() =>
        onHoverReadout?.(`${claimed ? "CLAIMED" : "UNCLAIMED"} TARGET · ฿${totalBountyM.toLocaleString()}M · ${tips}`)
      }
      onMouseLeave={() => onHoverReadout?.("OBSERVATION · X-RAY INVERT")}
    >
      {moored && <span aria-hidden="true" className={s.rope} />}
      <article
        data-dominion=""
        data-armament={armamentOn || undefined}
        data-observation={observationOn || undefined}
        className={`op-goal-lantern rubber-card poster-swing gear-reactive-frame ${s.lantern}`}
      >
        <div className={s.body}>
          <span aria-hidden="true" className={s.glow} />
          <span aria-hidden="true" className={s.paper} />
          <div className={s.wish}>
            <span className={s.kind} style={{ backgroundColor: `color-mix(in srgb, ${goalAccent(plan)} 76%, #1a0c04)` }}>
              {plan.category}
            </span>
            <h3>{plan.title}</h3>
            <p className={`gear-scalable-copy ${s.why}`}>{plan.why}</p>
            {latestTip && (
              <button type="button" onClick={(e) => onOpenRaiseModal(plan, e.currentTarget)} className={s.tip}>
                <span>
                  <Lightbulb aria-hidden="true" className="h-3 w-3 shrink-0" />
                  Tip from {latestTip.author}
                </span>
                <q>{latestTip.comment}</q>
              </button>
            )}
            {claimed && <span className={s.stamp}>Claimed</span>}
          </div>
        </div>

        <div className={s.tag} data-pinned={(!claimed && isPinned) || undefined}>
          <div className={s.bounty}>
            <span>{claimed ? "Final bounty" : "Bounty"}</span>
            <strong>฿ {totalBountyM.toLocaleString()}M</strong>
          </div>
          <div className={s.actions}>
            {!claimed && (
              <button
                type="button"
                onClick={(e) => onOpenRaiseModal(plan, e.currentTarget)}
                aria-label={`Suggest a tip for ${plan.title} and raise its bounty by 50 million`}
                className={`rubber-pill ${s.raise}`}
              >
                Suggest &amp; raise +50M
              </button>
            )}
            {(!claimed || tipsCount > 0) && (
              <button
                type="button"
                onClick={(e) => onOpenRaiseModal(plan, e.currentTarget)}
                aria-label={`Read ${tips} for ${plan.title}`}
                className={`rubber-pill ${s.small}`}
              >
                <MessageSquare aria-hidden="true" className="h-3.5 w-3.5" />
                {tipsCount}
              </button>
            )}
            {!claimed && (
              <button
                type="button"
                aria-pressed={isPinned}
                aria-label={`Pin ${plan.title} as top target`}
                onClick={(e) => onPinTarget(plan.id, e.currentTarget)}
                className={`rubber-pill ${s.small}`}
              >
                <Pin aria-hidden="true" className="h-3.5 w-3.5" fill={isPinned ? "currentColor" : "none"} />
              </button>
            )}
          </div>
        </div>
      </article>
    </div>
  );
});

export function GoalFilters({
  filters,
  current,
  onPick,
}: {
  filters: GoalFilter[];
  current: GoalFilter;
  onPick: (filter: GoalFilter) => void;
}) {
  return (
    <div role="group" aria-label="Filter goals" className="flex flex-wrap items-center gap-2">
      {filters.map((filter) => (
        <button
          key={filter}
          type="button"
          aria-pressed={current === filter}
          onClick={() => onPick(filter)}
          className={`rubber-pill ${s.filter}`}
        >
          {filter}
        </button>
      ))}
    </div>
  );
}

/** Nothing published: one lantern waits at the pier, its wick unlit and its paper blank. */
export function UnlitLantern() {
  const swing = useRef<HTMLDivElement>(null);
  const push = (el: Element) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    swing.current?.getAnimations().forEach((a) => a.cancel());
    swing.current?.animate(
      { transform: ["rotate(0)", "rotate(5deg)", "rotate(-3.4deg)", "rotate(2deg)", "rotate(-1deg)", "rotate(0)"] },
      { duration: 1700, easing: "ease-in-out" }
    );
    fireGear5Pop(el, { sfxText: "SHI SHI SHI!" });
  };
  return (
    <div className={s.waiting}>
      <div ref={swing} className={`${s.lantern} ${s.unlit}`}>
        <span aria-hidden="true" className={s.rope} />
        <button type="button" aria-label="Nudge the unlit lantern" onClick={(e) => push(e.currentTarget)} className={s.body}>
          <span aria-hidden="true" className={s.paper} />
        </button>
        <div className={s.blank}>
          <h3>No goals written yet</h3>
          <p>The next one is still being chosen. This lantern lights up when it is.</p>
        </div>
      </div>
    </div>
  );
}
