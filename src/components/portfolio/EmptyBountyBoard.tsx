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

/** Glossy red pushpin matching the Project Bounty Board posters. */
function BoardPin({ className }: { className: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/images/board-pin.webp"
      alt=""
      aria-hidden="true"
      width={128}
      height={128}
      decoding="async"
      draggable={false}
      className={className}
    />
  );
}

/**
 * Empty state for the Goals / Unclaimed Bounty Board section.
 * Uses the same oak-framed corkboard as the Project Bounty Board, the glossy red
 * project pushpins, a swinging blank parchment scroll using the voyage scroll PNGs,
 * and an `.op-desk-note` weathered paper notice with the downloaded Treasuremap font.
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
    <div className="relative pt-4">
      {/* Hanging Wall Mounts matching Project Bounty Board */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-12 right-12 z-20 flex justify-between"
      >
        <span className={s.wallMount} />
        <span className={s.wallMount} />
      </div>

      <div
        ref={boardRef}
        role="region"
        aria-labelledby={headingId}
        data-in-view={activeMotion ? "true" : "false"}
        className={
          className
            ? `op-bounty-board power-rim ${s.board} ${className}`
            : `op-bounty-board power-rim ${s.board}`
        }
      >
        {/* Brass rivets on the four corners matching Project Bounty Board */}
        <span aria-hidden="true" className={`${s.frameStud} ${s.studTL}`} />
        <span aria-hidden="true" className={`${s.frameStud} ${s.studTR}`} />
        <span aria-hidden="true" className={`${s.frameStud} ${s.studBL}`} />
        <span aria-hidden="true" className={`${s.frameStud} ${s.studBR}`} />

        <div className={s.field}>
          {/* Background marks: unfaded poster ghosts, bare pins, and two pinned torn corners */}
          <div aria-hidden="true" className={s.marksLayer}>
            <div className={`${s.unfaded} ${s.ghostLeftTop}`} />
            <div className={`${s.unfaded} ${s.ghostRightTop}`} />
            <div className={`${s.unfaded} ${s.ghostLeftBottom}`} />
            <div className={`${s.unfaded} ${s.ghostRightBottom}`} />

            <BoardPin className={`${s.strayPin} ${s.pinLeftTop}`} />
            <BoardPin className={`${s.strayPin} ${s.pinRightTop}`} />
            <BoardPin className={`${s.strayPin} ${s.pinMidLeft}`} />
            <BoardPin className={`${s.strayPin} ${s.pinMidRight}`} />

            {/* Torn paper corner #1 still pinned from a claimed poster (left) */}
            <div className={`${s.tornWrap} ${s.tornLeft}`}>
              <svg viewBox="0 0 84 80" fill="none" aria-hidden="true" className={s.tornSvg}>
                <path
                  d="M10 10 L71 12 L64 21 L52 24 L48 37 L35 43 L31 57 L19 65 L11 72 Z"
                  fill="var(--eb-paper-scrap-curl)"
                />
                <path
                  d="M8 8 L70 10 L62 19 L50 22 L46 35 L33 41 L29 55 L17 63 L9 70 Z"
                  fill="var(--eb-paper-scrap)"
                  stroke="var(--eb-paper-scrap-edge)"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M16 54 L16 17 L53 18"
                  stroke="var(--eb-rule-color)"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                  strokeLinecap="round"
                />
              </svg>
              <BoardPin className={s.tornPinLeft} />
            </div>

            {/* Torn paper corner #2 still pinned from a claimed poster (right) */}
            <div className={`${s.tornWrap} ${s.tornRight}`}>
              <svg viewBox="0 0 84 80" fill="none" aria-hidden="true" className={s.tornSvg}>
                <path
                  d="M74 10 L16 12 L24 22 L35 28 L38 41 L51 47 L55 60 L66 67 L73 72 Z"
                  fill="var(--eb-paper-scrap-curl)"
                />
                <path
                  d="M76 8 L18 10 L26 20 L37 26 L40 39 L53 45 L57 58 L68 65 L75 70 Z"
                  fill="var(--eb-paper-scrap)"
                  stroke="var(--eb-paper-scrap-edge)"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M32 18 L68 17 L68 53"
                  stroke="var(--eb-rule-color)"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                  strokeLinecap="round"
                />
              </svg>
              <BoardPin className={s.tornPinRight} />
            </div>
          </div>

          {/* Centerpiece: one slightly crooked blank wanted scroll pinned with the project pushpin */}
          <div className={s.scrollStage}>
            <BoardPin className={s.anchorPin} />

            {/* Outer pendulum pivot: crooked rest angle + gentle on-screen idle sway */}
            <div className={s.swayPivot}>
              {/* Inner pendulum pivot: WAAPI-driven damped pendulum swing on hover or tap */}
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

                  <div className={s.scrollUnit}>
                    {/* Top Wooden Scroll Roller PNG */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/voyage-scroll-top.png"
                      alt=""
                      aria-hidden="true"
                      width={960}
                      height={48}
                      decoding="async"
                      draggable={false}
                      className={s.scrollRod}
                    />

                    {/* Blank Wanted Parchment Body PNG */}
                    <div className={s.parchment}>
                      <div aria-hidden="true" className={s.wantedBanner}>
                        WANTED
                      </div>

                      {/* Empty Photo Frame with Faint Skull Watermark */}
                      <div aria-hidden="true" className={s.photoFrame}>
                        <span className={s.skullWatermark} />
                      </div>

                      <div aria-hidden="true" className={s.blankNameRule} />

                      {/* Real-text Bounty Line */}
                      <div className={s.bountyRow}>
                        <span className={s.bountyValue}>฿ ———</span>
                      </div>
                    </div>

                    {/* Bottom Wooden Scroll Roller PNG */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/voyage-scroll-bottom.png"
                      alt=""
                      aria-hidden="true"
                      width={960}
                      height={48}
                      decoding="async"
                      draggable={false}
                      className={s.scrollRod}
                    />
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Paper Notice matching the section heading `.op-desk-note` paper with downloaded font */}
          <div className={`op-desk-note ${s.captionPlaque}`}>
            <BoardPin className={s.plaquePin} />
            <h3 id={headingId} className={s.heading}>
              No bounties posted yet
            </h3>
            <p className={s.line}>
              The next target is still being chosen. Check back soon.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
});
