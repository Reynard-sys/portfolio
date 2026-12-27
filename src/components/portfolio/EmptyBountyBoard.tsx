"use client";

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from "react";
import s from "./EmptyBountyBoard.module.css";

export interface EmptyBountyBoardProps {
  className?: string;
}

/** Extract current 2D rotation in degrees from a computed CSS matrix transform. */
function readRotationDeg(el: HTMLElement): number {
  const raw = window.getComputedStyle(el).transform;
  if (!raw || raw === "none") return 0;
  const match = raw.match(/^matrix\(([^,]+),\s*([^,]+),/);
  if (!match) return 0;
  const a = Number.parseFloat(match[1]);
  const b = Number.parseFloat(match[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.atan2(b, a) * (180 / Math.PI);
}

/** Inline SVG iron/brass nail driven into a wooden plank. */
function BareNail({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 26"
      fill="none"
      aria-hidden="true"
      className={`${s.bareNail} ${className}`}
    >
      {/* Cast shadow on wood */}
      <path
        d="M12.5 11.5 L20.5 20.5"
        stroke="var(--eb-nail-cast)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Protruding shaft */}
      <path
        d="M11 10.5 L14.5 13.5"
        stroke="var(--eb-nail-ink)"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        d="M11 10.5 L14.5 13.5"
        stroke="var(--eb-nail-shade)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Beveled nail head */}
      <circle
        cx="10.5"
        cy="9.5"
        r="4.5"
        fill="var(--eb-nail-head)"
        stroke="var(--eb-nail-ink)"
        strokeWidth="2"
      />
      <path
        d="M8.4 8.2 A2.8 2.8 0 0 1 11.8 7.1"
        stroke="var(--eb-nail-hi)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Empty state for the Goals / Unclaimed Bounty Board section.
 * Shows a weathered wooden notice board with unfaded poster silhouettes, bare nails,
 * two torn paper corners still pinned, and one slightly crooked blank wanted scroll
 * that sways gently on its cord when visible and swings on hover or tap.
 */
export const EmptyBountyBoard = memo(function EmptyBountyBoard({
  className,
}: EmptyBountyBoardProps = {}) {
  const headingId = useId();
  const boardRef = useRef<HTMLDivElement>(null);
  const swingRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<Animation | null>(null);
  const lastDirRef = useRef<1 | -1>(1);
  const reducedMotionRef = useRef(false);
  const inViewRef = useRef(false);

  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);

  const cancelSwing = useCallback(() => {
    if (animRef.current) {
      animRef.current.cancel();
      animRef.current = null;
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotionRef.current = mq.matches;
    const onMotionChange = (event: MediaQueryListEvent) => {
      reducedMotionRef.current = event.matches;
      if (event.matches) cancelSwing();
    };
    mq.addEventListener("change", onMotionChange);

    const onVisChange = () => {
      const visible = document.visibilityState === "visible";
      setPageVisible(visible);
      if (!visible) cancelSwing();
    };
    document.addEventListener("visibilitychange", onVisChange);

    const node = boardRef.current;
    let observer: IntersectionObserver | null = null;
    if (node && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries.some((entry) => entry.isIntersecting);
          inViewRef.current = visible;
          setInView(visible);
          if (!visible) cancelSwing();
        },
        { threshold: 0 }
      );
      observer.observe(node);
    } else if (node) {
      inViewRef.current = true;
      setInView(true);
    }

    return () => {
      mq.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisChange);
      observer?.disconnect();
      cancelSwing();
    };
  }, [cancelSwing]);

  const triggerSwing = useCallback(
    (direction: 1 | -1, amplitudeDeg: number) => {
      const el = swingRef.current;
      if (!el || reducedMotionRef.current || !inViewRef.current) return;
      if (typeof el.animate !== "function") return;

      const startAngle = readRotationDeg(el);
      cancelSwing();

      const sineEase = "cubic-bezier(0.37, 0, 0.63, 1)";
      const a1 = direction * amplitudeDeg;
      const a2 = -direction * amplitudeDeg * 0.64;
      const a3 = direction * amplitudeDeg * 0.38;
      const a4 = -direction * amplitudeDeg * 0.19;
      const a5 = direction * amplitudeDeg * 0.08;

      const anim = el.animate(
        [
          { transform: `rotate(${startAngle.toFixed(2)}deg)`, offset: 0, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
          { transform: `rotate(${a1.toFixed(2)}deg)`, offset: 0.18, easing: sineEase },
          { transform: `rotate(${a2.toFixed(2)}deg)`, offset: 0.39, easing: sineEase },
          { transform: `rotate(${a3.toFixed(2)}deg)`, offset: 0.59, easing: sineEase },
          { transform: `rotate(${a4.toFixed(2)}deg)`, offset: 0.77, easing: sineEase },
          { transform: `rotate(${a5.toFixed(2)}deg)`, offset: 0.91, easing: sineEase },
          { transform: "rotate(0deg)", offset: 1 },
        ],
        {
          duration: 1500,
          fill: "none",
        }
      );

      animRef.current = anim;
      anim.onfinish = () => {
        if (animRef.current === anim) animRef.current = null;
      };
    },
    [cancelSwing]
  );

  const handlePointerEnter = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType !== "mouse") return;
      const rect = event.currentTarget.getBoundingClientRect();
      const midX = rect.left + rect.width / 2;
      const dir: 1 | -1 = event.clientX < midX ? 1 : -1;
      lastDirRef.current = dir;
      triggerSwing(dir, 6.2);
    },
    [triggerSwing]
  );

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      let dir: 1 | -1;
      if (event.detail === 0) {
        // Keyboard activation (Enter / Space): alternate swing side
        dir = lastDirRef.current === 1 ? -1 : 1;
      } else {
        const rect = event.currentTarget.getBoundingClientRect();
        const midX = rect.left + rect.width / 2;
        dir = event.clientX < midX ? 1 : -1;
      }
      lastDirRef.current = dir;
      triggerSwing(dir, 8.2);
    },
    [triggerSwing]
  );

  const activeMotion = inView && pageVisible;

  return (
    <div
      ref={boardRef}
      role="region"
      aria-labelledby={headingId}
      data-in-view={activeMotion ? "true" : "false"}
      className={className ? `${s.board} ${className}` : s.board}
    >
      {/* Brass studs on the four corners of the wooden frame */}
      <span aria-hidden="true" className={`${s.frameStud} ${s.studTL}`} />
      <span aria-hidden="true" className={`${s.frameStud} ${s.studTR}`} />
      <span aria-hidden="true" className={`${s.frameStud} ${s.studBL}`} />
      <span aria-hidden="true" className={`${s.frameStud} ${s.studBR}`} />

      <div className={s.field}>
        {/* Hand-drawn horizontal timber grain & wood knots (inline SVG, no images) */}
        <svg
          viewBox="0 0 1200 560"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
          className={s.woodGrain}
        >
          <path
            d="M0 32 C220 26, 460 39, 740 30 C940 24, 1080 35, 1200 31"
            stroke="var(--eb-grain-ink)"
            strokeWidth="2.2"
          />
          <path
            d="M0 104 C180 112, 420 96, 680 108 C900 116, 1060 100, 1200 106"
            stroke="var(--eb-grain-ink)"
            strokeWidth="2"
          />
          <path
            d="M0 176 C260 168, 520 184, 820 172 C1000 166, 1110 178, 1200 174"
            stroke="var(--eb-grain-hi)"
            strokeWidth="2"
          />
          <path
            d="M0 248 C210 256, 490 240, 770 252 C960 258, 1090 244, 1200 249"
            stroke="var(--eb-grain-ink)"
            strokeWidth="2.2"
          />
          <path
            d="M0 322 C240 314, 540 330, 840 318 C1010 312, 1120 326, 1200 320"
            stroke="var(--eb-grain-hi)"
            strokeWidth="1.8"
          />
          <path
            d="M0 396 C190 404, 440 388, 720 400 C930 408, 1070 392, 1200 398"
            stroke="var(--eb-grain-ink)"
            strokeWidth="2"
          />
          <path
            d="M0 472 C260 464, 520 480, 800 468 C990 462, 1110 476, 1200 470"
            stroke="var(--eb-grain-ink)"
            strokeWidth="2.2"
          />
          <path
            d="M0 532 C220 538, 490 524, 780 535 C970 541, 1090 528, 1200 533"
            stroke="var(--eb-grain-hi)"
            strokeWidth="1.8"
          />
          {/* Subtle wood knots */}
          <ellipse
            cx="210"
            cy="248"
            rx="28"
            ry="8"
            stroke="var(--eb-grain-ink)"
            strokeWidth="1.8"
          />
          <ellipse
            cx="210"
            cy="248"
            rx="13"
            ry="3.5"
            stroke="var(--eb-grain-ink)"
            strokeWidth="1.4"
          />
          <ellipse
            cx="985"
            cy="176"
            rx="32"
            ry="9"
            stroke="var(--eb-grain-ink)"
            strokeWidth="1.8"
          />
          <ellipse
            cx="985"
            cy="176"
            rx="15"
            ry="3.8"
            stroke="var(--eb-grain-ink)"
            strokeWidth="1.4"
          />
        </svg>

        {/* Background marks: unfaded poster ghosts, bare nails, and two pinned torn corners */}
        <div aria-hidden="true" className={s.marksLayer}>
          {/* Lighter unfaded rectangles where posters used to hang */}
          <div className={`${s.unfaded} ${s.ghostLeftTop}`} />
          <div className={`${s.unfaded} ${s.ghostRightTop}`} />
          <div className={`${s.unfaded} ${s.ghostLeftBottom}`} />
          <div className={`${s.unfaded} ${s.ghostRightBottom}`} />

          {/* Bare nails left behind */}
          <BareNail className={s.nailLeftTop} />
          <BareNail className={s.nailRightTop} />
          <BareNail className={s.nailMidLeft} />
          <BareNail className={s.nailMidRight} />
          <BareNail className={s.nailStray} />

          {/* Torn paper corner #1 still pinned from a claimed poster (left) */}
          <svg
            viewBox="0 0 84 80"
            fill="none"
            aria-hidden="true"
            className={`${s.tornCorner} ${s.tornLeft}`}
          >
            {/* Curled paper underside */}
            <path
              d="M10 10 L71 12 L64 21 L52 24 L48 37 L35 43 L31 57 L19 65 L11 72 Z"
              fill="var(--eb-paper-scrap-curl)"
            />
            {/* Jagged torn parchment corner */}
            <path
              d="M8 8 L70 10 L62 19 L50 22 L46 35 L33 41 L29 55 L17 63 L9 70 Z"
              fill="var(--eb-paper-scrap)"
              stroke="var(--eb-paper-scrap-edge)"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Remnant of the claimed poster's dashed inner rule */}
            <path
              d="M16 54 L16 17 L53 18"
              stroke="var(--eb-rule-color)"
              strokeWidth="1.6"
              strokeDasharray="4 3"
              strokeLinecap="round"
            />
            {/* Pinning nail */}
            <circle
              cx="23"
              cy="22"
              r="4.8"
              fill="var(--eb-brass-mid)"
              stroke="var(--eb-brass-ink)"
              strokeWidth="2"
            />
            <path
              d="M20.8 20.6 A2.6 2.6 0 0 1 24.4 19.8"
              stroke="var(--eb-brass-hi)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>

          {/* Torn paper corner #2 still pinned from a claimed poster (right) */}
          <svg
            viewBox="0 0 84 80"
            fill="none"
            aria-hidden="true"
            className={`${s.tornCorner} ${s.tornRight}`}
          >
            {/* Curled paper underside */}
            <path
              d="M74 10 L16 12 L24 22 L35 28 L38 41 L51 47 L55 60 L66 67 L73 72 Z"
              fill="var(--eb-paper-scrap-curl)"
            />
            {/* Jagged torn parchment corner */}
            <path
              d="M76 8 L18 10 L26 20 L37 26 L40 39 L53 45 L57 58 L68 65 L75 70 Z"
              fill="var(--eb-paper-scrap)"
              stroke="var(--eb-paper-scrap-edge)"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Remnant of the claimed poster's dashed inner rule */}
            <path
              d="M32 18 L68 17 L68 53"
              stroke="var(--eb-rule-color)"
              strokeWidth="1.6"
              strokeDasharray="4 3"
              strokeLinecap="round"
            />
            {/* Pinning nail */}
            <circle
              cx="61"
              cy="22"
              r="4.8"
              fill="var(--eb-nail-head)"
              stroke="var(--eb-nail-ink)"
              strokeWidth="2"
            />
            <path
              d="M58.8 20.6 A2.6 2.6 0 0 1 62.4 19.8"
              stroke="var(--eb-nail-hi)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Centerpiece: one slightly crooked blank wanted scroll hanging on its braided cord */}
        <div className={s.scrollStage}>
          {/* Stationary nail driven into the board */}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className={s.anchorNail}
          >
            <circle cx="13.5" cy="12" r="5" fill="var(--eb-nail-cast)" />
            <circle
              cx="12"
              cy="10"
              r="4.6"
              fill="var(--eb-brass-mid)"
              stroke="var(--eb-brass-ink)"
              strokeWidth="2"
            />
            <path
              d="M9.8 8.7 A2.6 2.6 0 0 1 13.4 7.8"
              stroke="var(--eb-brass-hi)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>

          {/* Outer pendulum pivot: crooked rest angle + gentle on-screen idle sway */}
          <div className={s.swayPivot}>
            {/* Inner pendulum pivot: hover & tap damped swing */}
            <div ref={swingRef} className={s.swingPivot}>
              <button
                type="button"
                className={s.scrollButton}
                onPointerEnter={handlePointerEnter}
                onClick={handleClick}
              >
                <span className={s.srOnly}>
                  Swing blank wanted scroll, bounty{" "}
                </span>
                {/* V-Shaped Braided Hanging Cord & Brass Ring */}
                <svg
                  viewBox="0 0 140 36"
                  fill="none"
                  aria-hidden="true"
                  className={s.cordSvg}
                >
                  {/* Dark ink cord backing */}
                  <path
                    d="M66 11 L20 34 M74 11 L120 34"
                    stroke="var(--eb-cord-ink)"
                    strokeWidth="4.4"
                    strokeLinecap="round"
                  />
                  {/* Primary hemp cord */}
                  <path
                    d="M66 11 L20 34 M74 11 L120 34"
                    stroke="var(--eb-cord-base)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  {/* Braided twist dashes */}
                  <path
                    d="M66 11 L20 34 M74 11 L120 34"
                    stroke="var(--eb-cord-twist)"
                    strokeWidth="2"
                    strokeDasharray="4.5 3.5"
                    strokeLinecap="round"
                  />
                  {/* Hanging brass ring looped over the stationary nail */}
                  <circle
                    cx="70"
                    cy="10"
                    r="5.5"
                    fill="none"
                    stroke="var(--eb-brass-ink)"
                    strokeWidth="3.6"
                  />
                  <circle
                    cx="70"
                    cy="10"
                    r="5.5"
                    fill="none"
                    stroke="var(--eb-brass-mid)"
                    strokeWidth="1.8"
                  />
                </svg>

                <div className={s.scrollUnit}>
                  {/* Top Turned Wooden Dowel with Brass Finials */}
                  <div aria-hidden="true" className={s.dowel} />

                  {/* Blank Wanted Parchment Body */}
                  <div className={s.parchment}>
                    <div aria-hidden="true" className={s.wantedBanner}>
                      WANTED
                    </div>

                    {/* Empty Photo Frame with Faint Skull Watermark */}
                    <div aria-hidden="true" className={s.photoFrame}>
                      <svg
                        viewBox="0 0 120 96"
                        fill="none"
                        aria-hidden="true"
                        className={s.skullWatermark}
                      >
                        {/* Crossbones behind skull */}
                        <path
                          d="M22 24 L98 76 M98 24 L22 76"
                          stroke="currentColor"
                          strokeWidth="7"
                          strokeLinecap="round"
                        />
                        <circle cx="19" cy="21" r="4.5" fill="currentColor" />
                        <circle cx="25" cy="18" r="4.5" fill="currentColor" />
                        <circle cx="101" cy="21" r="4.5" fill="currentColor" />
                        <circle cx="95" cy="18" r="4.5" fill="currentColor" />
                        <circle cx="19" cy="79" r="4.5" fill="currentColor" />
                        <circle cx="25" cy="82" r="4.5" fill="currentColor" />
                        <circle cx="101" cy="79" r="4.5" fill="currentColor" />
                        <circle cx="95" cy="82" r="4.5" fill="currentColor" />

                        {/* Cranium */}
                        <path
                          d="M36 46 C36 27, 46 16, 60 16 C74 16, 84 27, 84 46 C84 55, 79 61, 74 64 L74 74 C74 78, 70 81, 66 81 L54 81 C50 81, 46 78, 46 74 L46 64 C41 61, 36 55, 36 46 Z"
                          fill="var(--eb-paper-mid)"
                          stroke="currentColor"
                          strokeWidth="4.5"
                          strokeLinejoin="round"
                        />
                        {/* Eye sockets */}
                        <circle cx="50" cy="45" r="6.2" fill="currentColor" />
                        <circle cx="70" cy="45" r="6.2" fill="currentColor" />
                        {/* Nasal cavity */}
                        <path
                          d="M60 53 L56.5 60 L63.5 60 Z"
                          fill="currentColor"
                        />
                        {/* Jaw teeth */}
                        <path
                          d="M49 71 H71 M54.5 67 V78 M60 67 V78 M65.5 67 V78"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>

                    <div aria-hidden="true" className={s.blankNameRule} />

                    {/* Real-text Bounty Line */}
                    <div className={s.bountyRow}>
                      <span className={s.bountyValue}>฿ ———</span>
                    </div>
                  </div>

                  {/* Bottom Turned Wooden Dowel with Brass Finials */}
                  <div aria-hidden="true" className={s.dowel} />
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Real-text Notice Plaque */}
        <div className={s.captionPlaque}>
          <span aria-hidden="true" className={s.plaquePinLeft} />
          <span aria-hidden="true" className={s.plaquePinRight} />
          <h3 id={headingId} className={s.heading}>
            No bounties posted yet
          </h3>
          <p className={s.line}>
            The next target is still being chosen. Check back soon.
          </p>
        </div>
      </div>
    </div>
  );
});
