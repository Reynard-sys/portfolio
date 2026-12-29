"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ChevronsUp } from "lucide-react";
import { useContent } from "@/lib/content/ContentProvider";
import { bold, useWording } from "@/lib/content/wording";
import {
  DEFAULT_TIP_RAISE_BERRIES,
  berriesToM,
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
import { GoalFilters, GoalLantern, UnlitLantern } from "./GoalLantern";
import { RaiseBountyModal, toTipView, type BountyBoardGoal } from "./GoalTipDialog";
import type { BountyTipKind } from "./portfolioData";
import { RubberScrollReveal } from "./RubberScroll";
import { fireGear5Pop } from "./sakugaHelpers";
import s from "./GoalFestival.module.css";

const loadSky = () => import("./LanternSky");
const LanternSky = dynamic(() => loadSky().then((m) => m.LanternSky), { ssr: false });

const EMPTY_GOAL_TIPS: GoalTip[] = [];

/** Two rows at the widest, three to a row. Narrower screens hide the rest in CSS. */
const TWO_ROWS = 6;

/* =========================================================
   FIRE FESTIVAL (Published Goals from Database)
   Goals are wishes on paper lanterns, moored at a riverside pier in Wano. Two rows wait
   here; "See all" lets go of the ropes and follows every lantern up (LanternSky).
   - Category Filters: All · Certification · Build · Study · Community (+ Claimed when any exist)
   - Shared database tips & raised bounties, loaded when the board comes near
   ========================================================= */
export const V6UnifiedHorizonSection = memo(function V6UnifiedHorizonSection({
  bountySectionId,
  armamentOn = false,
  observationOn = false,
  soundOn = true,
  onHoverReadout,
}: {
  bountySectionId: string;
  armamentOn?: boolean;
  observationOn?: boolean;
  soundOn?: boolean;
  onHoverReadout?: (text: string) => void;
}) {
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
  const doorRef = useRef<HTMLButtonElement>(null);
  const [inSky, setInSky] = useState(false);
  const flown = useRef(false);
  const land = useCallback(() => setInSky(false), []);
  // Only once the sky's dialog has gone can the page take focus again
  useEffect(() => {
    if (flown.current && !inSky) doorRef.current?.focus({ preventScroll: true });
    flown.current = inSky;
  }, [inSky]);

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
          void loadSky().then((m) => m.preloadSky());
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
      if (el && !plan.claimed) fireGear5Pop(el, { sfxText: "DROP A TIP!" });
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

  const bountyOf = useCallback(
    (goal: SiteGoal) => totalGoalBountyM(goal.bountyM, tipsByGoal[goal.id] ?? EMPTY_GOAL_TIPS),
    [tipsByGoal]
  );

  // The lanterns only sway while someone can see them
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const lantern = (goal: SiteGoal, inTheSky = false) => {
    const tips = tipsByGoal[goal.id] ?? EMPTY_GOAL_TIPS;
    const featured = featuredGoalTip(tips);
    return (
      <GoalLantern
        plan={goal}
        totalBountyM={totalGoalBountyM(goal.bountyM, tips)}
        tipsCount={tips.length}
        latestTip={featured ? toTipView(featured) : undefined}
        isPinned={pinnedTargetId === goal.id}
        isJustRaised={justRaisedId === goal.id}
        armamentOn={armamentOn}
        observationOn={observationOn}
        moored={!inTheSky}
        onHoverReadout={onHoverReadout}
        onOpenRaiseModal={openRaiseModal}
        onPinTarget={handlePinTarget}
      />
    );
  };

  const tipDialog = modalPlan && (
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
  );

  return (
    <>
      <section
        ref={sectionRef}
        id={bountySectionId}
        data-in-view={visible}
        className={`${s.festival} relative isolate`}
      >
        <div aria-hidden="true" className={s.scene}>
          <div className={s.view} />
        </div>
        <div className="voyage-content mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <RubberScrollReveal direction="up">
            <div data-dominion="" className="op-desk-note rubber-card gear-reactive-frame power-frame flex flex-col gap-3 p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-7">
              <h2 className="font-wanted text-2xl leading-tight font-extrabold tracking-[0.02em] text-ink sm:shrink-0 sm:text-3xl lg:text-[34px]">
                {words.heading}
              </h2>
              <p className="gear-scalable-copy max-w-xl text-sm text-muted sm:text-base">{bold(words.intro)}</p>
            </div>
            {goals.length > 0 && (
              <div className="mt-5">
                <GoalFilters filters={filters} current={category} onPick={setCategory} />
              </div>
            )}
          </RubberScrollReveal>

          {goals.length === 0 ? (
            <UnlitLantern />
          ) : filtered.length === 0 ? (
            <p className={s.none}>No open goals in this category yet.</p>
          ) : (
            <ul className={s.moorings}>
              {filtered.slice(0, TWO_ROWS).map((goal) => (
                <li key={goal.id} data-lantern={goal.id}>
                  {lantern(goal)}
                </li>
              ))}
            </ul>
          )}

          <div className={s.pier}>
            {goals.length > 0 && (
              <button
                ref={doorRef}
                type="button"
                aria-haspopup="dialog"
                onClick={() => setInSky(true)}
                className={`rubber-pill ${s.door}`}
              >
                {goals.length > 2 ? `See all ${goals.length} goals` : "Send the lanterns up"}
                <ChevronsUp aria-hidden="true" className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {inSky ? (
        <LanternSky
          sectionRef={sectionRef}
          goals={goals}
          bountyOf={bountyOf}
          soundOn={soundOn}
          renderLantern={(goal) => lantern(goal, true)}
          onClosed={land}
          tipDialog={tipDialog}
        />
      ) : (
        tipDialog
      )}
    </>
  );
});
