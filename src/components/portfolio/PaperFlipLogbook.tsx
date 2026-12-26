"use client";

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getPerfTier } from "@/lib/perfProfile";
import {
  ArmamentShineOverlay,
  ObservationFutureSightOverlay,
} from "./HakiEffects";
import type { LogbookSpread } from "./OnePieceContainers";
import {
  COMPANION_STRIP_COUNT,
  FlipVariationDeck,
  MOBILE_STRIP_COUNT,
  createDragPreviewProfile,
  evaluateDragHandoff,
  evaluateMobileLeafFrame,
  evaluatePaperLeafFrame,
  type FlipDirection,
  type FlipTriggerSource,
  type MobileLeafFrame,
  type PaperFlipProfile,
  type PaperLeafFrame,
} from "./paperFlipPhysics";
import { playPaperFlipSound, playPaperSoftRustle } from "./paperFlipAudio";

interface ActiveFlipSession {
  id: number;
  fromIndex: number;
  toIndex: number;
  dir: FlipDirection;
  profile: PaperFlipProfile;
  mobileStripCount: number;
  skipSheen: boolean;
  isDesktop: boolean;
  /** True while user is actively holding & dragging the page corner. */
  isDragging: boolean;
  /** Initial progress for the rAF animation segment (0 on normal flip, live p on drag release). */
  startProgress: number;
}

function adaptProfileForDevice(base: PaperFlipProfile): {
  profile: PaperFlipProfile;
  mobileStripCount: number;
  skipSheen: boolean;
} {
  const tier = getPerfTier();
  if (tier === "low") {
    return {
      profile: {
        ...base,
        stripCount: 6,
        companionMode: "none",
        companionIntensity: 0,
      },
      mobileStripCount: 6,
      skipSheen: true,
    };
  }
  if (tier === "medium") {
    return {
      profile: {
        ...base,
        stripCount: 8,
      },
      mobileStripCount: 8,
      skipSheen: false,
    };
  }
  return {
    profile: {
      ...base,
      stripCount: Math.min(base.stripCount, 12),
    },
    mobileStripCount: MOBILE_STRIP_COUNT,
    skipSheen: false,
  };
}

interface StageMetrics {
  pageWidth: number;
  fullWidth: number;
  height: number;
}

interface AnimSegment {
  fromP: number;
  toP: number;
  startTimeMs: number;
  durationMs: number;
  commitOnEnd: boolean;
}

/**
 * Renders the exact interior surface of a single logbook page.
 * Shared identically between static pages and the 3D turning leaf slices so
 * typography, ruled lines, and page numbers match down to the subpixel.
 */
const LogbookPageContent = memo(function LogbookPageContent({
  content,
  pageNumber,
  side,
  cornerAction,
  sizerOnly = false,
  pocket = false,
}: {
  content: ReactNode;
  pageNumber: string;
  side: "left" | "right";
  cornerAction?: ReactNode;
  sizerOnly?: boolean;
  pocket?: boolean;
}) {
  return (
    <div
      className={`op-logbook-page relative flex h-full w-full flex-1 flex-col justify-between ${
        pocket ? "p-3 sm:p-5" : "p-6 pb-14 sm:p-8 sm:pb-14"
      } ${
        side === "left" ? "op-logbook-page-left" : "op-logbook-page-right"
      }`}
    >
      {!sizerOnly ? (
        <>
          {/* Subtle organic paper grain & spine curvature vignette (static, zero per-frame cost) */}
          <span
            aria-hidden="true"
            className="op-paper-grain pointer-events-none absolute inset-0"
          />
          {!pocket ? (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 hidden w-16 lg:block ${
                side === "left"
                  ? "op-page-inner-curve-left right-0"
                  : "op-page-inner-curve-right left-0"
              }`}
            />
          ) : null}
        </>
      ) : null}

      <div className="relative z-10 flex h-full flex-1 flex-col justify-between">
        {content}
      </div>

      {!sizerOnly && !pocket ? (
        <div
          className={`pointer-events-none absolute bottom-3 z-10 font-mono text-xs font-extrabold ${
            "text-muted/70"
          } ${side === "left" ? "right-6" : "left-6"}`}
        >
          PAGE {pageNumber}
        </div>
      ) : null}

      {cornerAction}
    </div>
  );
});

/**
 * Captain's Open Logbook with true multi-strip 3D curved paper physics,
 * non-repeating organic flip variations, dynamic paper lighting & cast shadows,
 * companion draft/riffle parchment sheets, interactive corner-peel dragging,
 * mobile single-column page turns, and subtle procedural paper-rustle foley.
 */
export const PaperFlipLogbook = memo(function PaperFlipLogbook({
  spreads,
  soundOn = true,
  armamentOn = false,
  observationOn = false,
  obsBurstKey = 0,
}: {
  spreads: LogbookSpread[];
  soundOn?: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  obsBurstKey?: number;
}) {
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [activeFlip, setActiveFlip] = useState<ActiveFlipSession | null>(null);
  const [reducedFadeTick, setReducedFadeTick] = useState(0);
  const [metrics, setMetrics] = useState<StageMetrics>({
    pageWidth: 600,
    fullWidth: 1200,
    height: 560,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const cachedStageSizeRef = useRef<{ width: number; height: number }>({
    width: 1200,
    height: 560,
  });
  const deckRef = useRef<FlipVariationDeck | null>(null);
  const flipSeqRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const liveProgressRef = useRef(0);
  const activeFlipRef = useRef<ActiveFlipSession | null>(null);
  const animSegmentRef = useRef<AnimSegment | null>(null);
  const suppressClickUntilRef = useRef(0);

  // Last-written opacity caches so zero-valued faces skip redundant DOM style writes per frame
  const lastFrontShadeRef = useRef<string[]>([]);
  const lastFrontSheenRef = useRef<string[]>([]);
  const lastBackShadeRef = useRef<string[]>([]);
  const lastBackSheenRef = useRef<string[]>([]);

  const isPocket = spreads.length > 0 && spreads.every((sp) => sp.rightPage == null);
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Drag gesture state (all refs — zero re-renders while dragging)
  const dragRef = useRef<{
    pointerId: number;
    mode: "desktop" | "mobile";
    dir: FlipDirection | null;
    axisLock: "horizontal" | "vertical" | null;
    fromIndex: number;
    toIndex: number;
    startX: number;
    startY: number;
    engaged: boolean;
    reducedSwipe: boolean;
    stageLeft: number;
    stageTop: number;
    stageWidth: number;
    stageHeight: number;
    lastP: number;
    lastTimeMs: number;
    velocityPerSec: number;
    profile: PaperFlipProfile | null;
    mobileStripCount: number;
  } | null>(null);

  // Imperative DOM refs mutated directly inside rAF (zero React re-renders per frame)
  const perspectiveStageRef = useRef<HTMLDivElement | null>(null);
  const leafRootRef = useRef<HTMLDivElement | null>(null);
  const stripNodeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const frontShadeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const frontSheenRefs = useRef<Array<HTMLDivElement | null>>([]);
  const backShadeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const backSheenRefs = useRef<Array<HTMLDivElement | null>>([]);
  const departShadowRef = useRef<HTMLDivElement | null>(null);
  const arriveShadowRef = useRef<HTMLDivElement | null>(null);
  const gutterShadowRef = useRef<HTMLDivElement | null>(null);
  const mobileShadowRef = useRef<HTMLDivElement | null>(null);

  // Companion draft / vellum riffle sheet refs
  const companionRootRef = useRef<HTMLDivElement | null>(null);
  const companionStripRefs = useRef<Array<HTMLDivElement | null>>([]);
  const companionShadeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const companionSheenRefs = useRef<Array<HTMLDivElement | null>>([]);

  activeFlipRef.current = activeFlip;

  const getDeck = useCallback(() => {
    if (!deckRef.current) {
      deckRef.current = new FlipVariationDeck();
    }
    return deckRef.current;
  }, []);

  const prefersReducedMotion = useCallback(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const isDesktopViewport = useCallback(() => {
    if (typeof window === "undefined") return true;
    return window.matchMedia("(min-width: 1024px)").matches;
  }, []);

  const cancelActiveRaf = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    animSegmentRef.current = null;
  }, []);

  // Reset active flip/drag and clamp spreadIndex if viewport crosses lg (2 spreads <-> 5 pocket pages)
  useEffect(() => {
    cancelActiveRaf();
    dragRef.current = null;
    setActiveFlip(null);
    setSpreadIndex((prev) => Math.min(prev, Math.max(0, spreads.length - 1)));
  }, [spreads.length, isPocket, cancelActiveRaf]);

  // Keep cached inner stage dimensions fresh via ResizeObserver & font load so flip starts
  // always match the constant max-spread stage size without forcing synchronous layout.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let cancelled = false;
    const syncSize = (w: number, h: number) => {
      if (w > 0 && h > 0) {
        cachedStageSizeRef.current = { width: w, height: h };
      }
    };
    const syncFromDom = () => {
      if (!cancelled) syncSize(el.clientWidth, el.clientHeight);
    };
    syncFromDom();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const box = entry.contentBoxSize?.[0];
        if (box) syncSize(box.inlineSize, box.blockSize);
        else syncSize(entry.contentRect.width, entry.contentRect.height);
      });
      ro.observe(el);
    }

    if (typeof document !== "undefined" && "fonts" in document) {
      document.fonts.ready.then(syncFromDom).catch(() => {});
    }

    return () => {
      cancelled = true;
      ro?.disconnect();
    };
  }, []);

  /**
   * Writes a desktop PaperLeafFrame directly to GPU-composited transform & opacity styles.
   */
  const applyDesktopFrameToDom = useCallback((frame: PaperLeafFrame) => {
    const leafRoot = leafRootRef.current;
    if (leafRoot) {
      // Inner spine stays 100% anchored flush in the binding (zero X/Z tilt, zero float)
      leafRoot.style.transform = `translate3d(0, 0, ${frame.rootAttitude.liftZPx.toFixed(2)}px)`;
    }

    const strips = frame.strips;
    const lastFShade = lastFrontShadeRef.current;
    const lastFSheen = lastFrontSheenRef.current;
    const lastBShade = lastBackShadeRef.current;
    const lastBSheen = lastBackSheenRef.current;

    for (let i = 0; i < strips.length; i++) {
      const s = strips[i];
      const node = stripNodeRefs.current[i];
      if (node) {
        node.style.transform =
          s.skewYDeg !== 0
            ? `rotateY(${s.deltaAngleDeg.toFixed(3)}deg) skewY(${s.skewYDeg.toFixed(3)}deg)`
            : `rotateY(${s.deltaAngleDeg.toFixed(3)}deg)`;
      }
      const fShade = frontShadeRefs.current[i];
      if (fShade) {
        const val = s.frontShadeOpacity.toFixed(3);
        if (lastFShade[i] !== val) {
          lastFShade[i] = val;
          fShade.style.opacity = val;
        }
      }
      const fSheen = frontSheenRefs.current[i];
      if (fSheen) {
        const val = s.frontSheenOpacity.toFixed(3);
        if (lastFSheen[i] !== val) {
          lastFSheen[i] = val;
          fSheen.style.opacity = val;
        }
      }
      const bShade = backShadeRefs.current[i];
      if (bShade) {
        const val = s.backShadeOpacity.toFixed(3);
        if (lastBShade[i] !== val) {
          lastBShade[i] = val;
          bShade.style.opacity = val;
        }
      }
      const bSheen = backSheenRefs.current[i];
      if (bSheen) {
        const val = s.backSheenOpacity.toFixed(3);
        if (lastBSheen[i] !== val) {
          lastBSheen[i] = val;
          bSheen.style.opacity = val;
        }
      }
    }

    // Synchronized cast shadows on departing & arriving pages + spine gutter
    const departShadow = departShadowRef.current;
    if (departShadow) {
      departShadow.style.transform = `scaleX(${Math.max(0.001, frame.shadows.departingScaleX).toFixed(3)})`;
      departShadow.style.opacity = frame.shadows.departingOpacity.toFixed(3);
    }
    const arriveShadow = arriveShadowRef.current;
    if (arriveShadow) {
      arriveShadow.style.transform = `scaleX(${Math.max(0.001, frame.shadows.arrivingScaleX).toFixed(3)})`;
      arriveShadow.style.opacity = frame.shadows.arrivingOpacity.toFixed(3);
    }
    const gutterShadow = gutterShadowRef.current;
    if (gutterShadow) {
      gutterShadow.style.opacity = frame.shadows.gutterOpacity.toFixed(3);
    }

    // Companion draft-lifted under-leaf or flipbook vellum sheet
    const comp = frame.companion;
    const compRoot = companionRootRef.current;
    if (compRoot) {
      compRoot.style.opacity = comp.visible ? comp.opacity.toFixed(3) : "0";
      if (comp.visible) {
        // Keep companion sheet anchored on the exact same spine axis (sub-pixel Z separation only)
        const compZ = comp.mode === "lead-vellum" ? 0.85 : 0.2;
        compRoot.style.transform = `translate3d(0, 0, ${compZ}px)`;
        const cShadeStr = comp.shadeOpacity.toFixed(3);
        const cSheenStr = comp.sheenOpacity.toFixed(3);
        for (let i = 0; i < comp.deltaAnglesDeg.length; i++) {
          const cStrip = companionStripRefs.current[i];
          if (cStrip) {
            cStrip.style.transform = `rotateY(${comp.deltaAnglesDeg[i].toFixed(3)}deg)`;
          }
          const cShade = companionShadeRefs.current[i];
          if (cShade) cShade.style.opacity = cShadeStr;
          const cSheen = companionSheenRefs.current[i];
          if (cSheen) cSheen.style.opacity = cSheenStr;
        }
      }
    }
  }, []);

  /**
   * Writes a single-column MobileLeafFrame directly to transform & opacity styles.
   */
  const applyMobileFrameToDom = useCallback((frame: MobileLeafFrame) => {
    const leafRoot = leafRootRef.current;
    if (leafRoot) {
      leafRoot.style.opacity = frame.rootOpacity.toFixed(3);
      leafRoot.style.transform = "translate3d(0, 0, 0.5px)";
    }

    const strips = frame.strips;
    const lastFShade = lastFrontShadeRef.current;
    const lastFSheen = lastFrontSheenRef.current;
    for (let i = 0; i < strips.length; i++) {
      const s = strips[i];
      const node = stripNodeRefs.current[i];
      if (node) {
        node.style.transform =
          s.skewYDeg !== 0
            ? `rotateY(${s.deltaAngleDeg.toFixed(3)}deg) skewY(${s.skewYDeg.toFixed(3)}deg)`
            : `rotateY(${s.deltaAngleDeg.toFixed(3)}deg)`;
      }
      const fShade = frontShadeRefs.current[i];
      if (fShade) {
        const val = s.frontShadeOpacity.toFixed(3);
        if (lastFShade[i] !== val) {
          lastFShade[i] = val;
          fShade.style.opacity = val;
        }
      }
      const fSheen = frontSheenRefs.current[i];
      if (fSheen) {
        const val = s.frontSheenOpacity.toFixed(3);
        if (lastFSheen[i] !== val) {
          lastFSheen[i] = val;
          fSheen.style.opacity = val;
        }
      }
    }

    const mobShadow = mobileShadowRef.current;
    if (mobShadow) {
      mobShadow.style.transform = `scaleX(${Math.max(0.001, frame.underShadowScaleX).toFixed(3)})`;
      mobShadow.style.opacity = frame.underShadowOpacity.toFixed(3);
    }
  }, []);

  /**
   * Starts (or smoothly redirects) the rAF playback loop for the active flip session.
   */
  const startAnimationSegment = useCallback(
    (
      session: ActiveFlipSession,
      fromP: number,
      toP: number,
      durationMs: number,
      commitOnEnd: boolean
    ) => {
      cancelActiveRaf();
      const segment: AnimSegment = {
        fromP,
        toP,
        startTimeMs: performance.now(),
        durationMs: Math.max(90, durationMs),
        commitOnEnd,
      };
      animSegmentRef.current = segment;

      const tick = (nowMs: number) => {
        const curSession = activeFlipRef.current;
        const curSeg = animSegmentRef.current;
        if (!curSession || curSession.id !== session.id || !curSeg) {
          return;
        }

        const rawT = Math.min(
          1,
          Math.max(0, (nowMs - curSeg.startTimeMs) / curSeg.durationMs)
        );
        // When starting from a partial drag or reversing mid-flight, apply a gentle
        // ease-out to the segment travel while full flips (0 -> 1) use linear time
        // so the physics solver's own custom asymmetric S-curve shapes the motion.
        const isFullForward = curSeg.fromP === 0 && curSeg.toP === 1;
        const segT = isFullForward ? rawT : 1 - Math.pow(1 - rawT, 2.15);
        const p = curSeg.fromP + (curSeg.toP - curSeg.fromP) * segT;
        liveProgressRef.current = p;

        if (curSession.isDesktop) {
          const frame = evaluatePaperLeafFrame(curSession.profile, p, curSession.dir);
          applyDesktopFrameToDom(frame);
        } else {
          const frame = evaluateMobileLeafFrame(
            curSession.profile,
            p,
            curSession.dir,
            curSession.mobileStripCount
          );
          applyMobileFrameToDom(frame);
        }

        if (rawT < 1 && !document.hidden) {
          rafIdRef.current = window.requestAnimationFrame(tick);
        } else {
          rafIdRef.current = null;
          animSegmentRef.current = null;
          liveProgressRef.current = curSeg.toP;
          if (curSeg.commitOnEnd) {
            setSpreadIndex(curSession.toIndex);
          }
          setActiveFlip(null);
        }
      };

      rafIdRef.current = window.requestAnimationFrame(tick);
    },
    [applyDesktopFrameToDom, applyMobileFrameToDom, cancelActiveRaf]
  );

  // Immediately apply frame 0 right before the first animated frame paints using
  // cached ResizeObserver metrics (avoiding forced synchronous layout after mounting 3D strips).
  useLayoutEffect(() => {
    if (!activeFlip || !stageRef.current) return;

    // Reset per-flip style caches so fresh strip DOM nodes always receive their frame-0 values
    lastFrontShadeRef.current.length = 0;
    lastFrontSheenRef.current.length = 0;
    lastBackShadeRef.current.length = 0;
    lastBackSheenRef.current.length = 0;

    if (perspectiveStageRef.current) {
      perspectiveStageRef.current.style.perspective = `${activeFlip.profile.perspectivePx}px`;
      perspectiveStageRef.current.style.perspectiveOrigin = `50% ${activeFlip.profile.perspectiveOriginY}%`;
    }

    const p0 = activeFlip.startProgress;
    liveProgressRef.current = p0;
    if (activeFlip.isDesktop) {
      applyDesktopFrameToDom(
        evaluatePaperLeafFrame(activeFlip.profile, p0, activeFlip.dir)
      );
    } else {
      applyMobileFrameToDom(
        evaluateMobileLeafFrame(
          activeFlip.profile,
          p0,
          activeFlip.dir,
          activeFlip.mobileStripCount
        )
      );
    }

    if (!activeFlip.isDragging) {
      startAnimationSegment(
        activeFlip,
        p0,
        1,
        activeFlip.profile.durationMs,
        true
      );
    }
  }, [
    activeFlip,
    applyDesktopFrameToDom,
    applyMobileFrameToDom,
    startAnimationSegment,
  ]);

  // Complete flip cleanly if tab goes hidden, and clean up rAF on unmount
  useEffect(() => {
    const onVisibility = () => {
      if (!document.hidden) return;
      const curSession = activeFlipRef.current;
      const curSeg = animSegmentRef.current;
      if (curSession && curSeg) {
        cancelActiveRaf();
        if (curSeg.commitOnEnd) {
          setSpreadIndex(curSession.toIndex);
        }
        setActiveFlip(null);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      cancelActiveRaf();
    };
  }, [cancelActiveRaf]);

  /**
   * Navigates to target spread index with full physical paper-flip animation
   * (or graceful mid-air reversal if interrupted back toward the origin spread).
   */
  const goToSpread = useCallback(
    (nextIndex: number, trigger: FlipTriggerSource = "button") => {
      if (nextIndex < 0 || nextIndex >= spreads.length) return;

      const currentFlip = activeFlipRef.current;

      // Case 1: User interrupted a live flip!
      if (currentFlip && !currentFlip.isDragging) {
        if (nextIndex === currentFlip.fromIndex) {
          // Catch the page mid-air and reverse it smoothly back down onto its origin!
          const curP = liveProgressRef.current;
          const reverseMs = Math.round(
            Math.max(180, Math.min(420, currentFlip.profile.durationMs * curP * 0.78))
          );
          playPaperSoftRustle("settle-back", soundOn);
          startAnimationSegment(currentFlip, curP, 0, reverseMs, false);
          return;
        }
        if (nextIndex === currentFlip.toIndex) {
          // Already heading here (or reversing away — redirect smoothly forward again!)
          const curP = liveProgressRef.current;
          if (animSegmentRef.current && !animSegmentRef.current.commitOnEnd) {
            const forwardMs = Math.round(
              Math.max(180, currentFlip.profile.durationMs * (1 - curP) * 0.85)
            );
            startAnimationSegment(currentFlip, curP, 1, forwardMs, true);
          }
          return;
        }

        // Different third target spread: commit current target immediately and launch fresh flip
        cancelActiveRaf();
        setSpreadIndex(currentFlip.toIndex);
      } else if (nextIndex === spreadIndex) {
        return;
      }

      // Reduced motion: gentle opacity crossfade, zero 3D transforms
      if (prefersReducedMotion()) {
        setSpreadIndex(nextIndex);
        setReducedFadeTick((t) => t + 1);
        return;
      }

      const fromIdx = currentFlip ? currentFlip.toIndex : spreadIndex;
      if (fromIdx === nextIndex) return;

      const dir: FlipDirection = nextIndex > fromIdx ? "next" : "prev";
      const adapted = adaptProfileForDevice(getDeck().next(trigger));
      const desktop = isDesktopViewport() && !isPocket;

      // Use ResizeObserver-cached inner stage dimensions (fallback to clientWidth/Height)
      const cached = cachedStageSizeRef.current;
      const stageW = cached.width || stageRef.current?.clientWidth || 1200;
      const stageH = cached.height || stageRef.current?.clientHeight || 560;
      setMetrics({
        pageWidth: desktop ? stageW / 2 : stageW,
        fullWidth: stageW,
        height: stageH,
      });

      const session: ActiveFlipSession = {
        id: ++flipSeqRef.current,
        fromIndex: fromIdx,
        toIndex: nextIndex,
        dir,
        profile: adapted.profile,
        mobileStripCount: adapted.mobileStripCount,
        skipSheen: adapted.skipSheen,
        isDesktop: desktop,
        isDragging: false,
        startProgress: 0,
      };

      playPaperFlipSound(adapted.profile, { enabled: soundOn, startProgress: 0 });
      setActiveFlip(session);
    },
    [
      cancelActiveRaf,
      getDeck,
      isDesktopViewport,
      isPocket,
      prefersReducedMotion,
      soundOn,
      spreadIndex,
      spreads.length,
      startAnimationSegment,
    ]
  );

  const handleTabKeyDown = useCallback(
    (idx: number, e: ReactKeyboardEvent<HTMLButtonElement>) => {
      let targetIdx: number | null = null;
      if (e.key === "ArrowRight") {
        targetIdx = (idx + 1) % spreads.length;
      } else if (e.key === "ArrowLeft") {
        targetIdx = (idx - 1 + spreads.length) % spreads.length;
      } else if (e.key === "Home") {
        targetIdx = 0;
      } else if (e.key === "End") {
        targetIdx = spreads.length - 1;
      }
      if (targetIdx === null) return;
      e.preventDefault();
      goToSpread(targetIdx, "tab");
      tabButtonRefs.current[targetIdx]?.focus();
    },
    [goToSpread, spreads.length]
  );

  /**
   * Interactive desktop corner/edge drag-to-peel handlers.
   * Clicking (< 8px move) still triggers the full varied flip; dragging (>= 8px)
   * tracks the pointer 1:1 with live 3D curved paper + vertical tilt + momentum handoff.
   */
  const beginCornerDrag = useCallback(
    (dir: FlipDirection, e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (!isDesktopViewport() || isPocket || prefersReducedMotion()) return;
      if (activeFlipRef.current) return;

      const toIndex = dir === "next" ? spreadIndex + 1 : spreadIndex - 1;
      if (toIndex < 0 || toIndex >= spreads.length) return;
      if (!stageRef.current) return;

      const rect = stageRef.current.getBoundingClientRect();
      dragRef.current = {
        pointerId: e.pointerId,
        mode: "desktop",
        dir,
        axisLock: null,
        fromIndex: spreadIndex,
        toIndex,
        startX: e.clientX,
        startY: e.clientY,
        engaged: false,
        reducedSwipe: false,
        stageLeft: rect.left,
        stageTop: rect.top,
        stageWidth: rect.width,
        stageHeight: rect.height,
        lastP: 0,
        lastTimeMs: performance.now(),
        velocityPerSec: 0,
        profile: null,
        mobileStripCount: MOBILE_STRIP_COUNT,
      };
    },
    [isDesktopViewport, isPocket, prefersReducedMotion, spreadIndex, spreads.length]
  );

  /**
   * Mobile/pocket swipe-anywhere handler. Vertical gestures pass straight through
   * via touch-action: pan-y; horizontal swipes peel the page 1:1 with mobile curl physics.
   */
  const handleStagePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (isDesktopViewport() && !isPocket) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (activeFlipRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("a, button, input, textarea, select")) return;
      if (!stageRef.current) return;

      const rect = stageRef.current.getBoundingClientRect();
      dragRef.current = {
        pointerId: e.pointerId,
        mode: "mobile",
        dir: null,
        axisLock: null,
        fromIndex: spreadIndex,
        toIndex: spreadIndex,
        startX: e.clientX,
        startY: e.clientY,
        engaged: false,
        reducedSwipe: false,
        stageLeft: rect.left,
        stageTop: rect.top,
        stageWidth: rect.width,
        stageHeight: rect.height,
        lastP: 0,
        lastTimeMs: performance.now(),
        velocityPerSec: 0,
        profile: null,
        mobileStripCount: MOBILE_STRIP_COUNT,
      };
    },
    [isDesktopViewport, isPocket, spreadIndex]
  );

  const handleStagePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;

      if (drag.mode === "mobile") {
        if (drag.axisLock === "vertical") return;

        if (!drag.axisLock) {
          if (Math.hypot(dx, dy) < 10) return;
          if (Math.abs(dy) > Math.abs(dx) * 1.15) {
            drag.axisLock = "vertical";
            return;
          }
          const dir: FlipDirection = dx < 0 ? "next" : "prev";
          const toIndex = dir === "next" ? drag.fromIndex + 1 : drag.fromIndex - 1;
          if (toIndex < 0 || toIndex >= spreads.length) {
            drag.axisLock = "vertical";
            return;
          }
          drag.axisLock = "horizontal";
          drag.dir = dir;
          drag.toIndex = toIndex;

          if (prefersReducedMotion()) {
            drag.reducedSwipe = true;
            return;
          }

          drag.engaged = true;
          try {
            stageRef.current?.setPointerCapture(e.pointerId);
          } catch {
            // ignore capture failure
          }

          const grabRatioY =
            (e.clientY - drag.stageTop) / Math.max(1, drag.stageHeight);
          const adapted = adaptProfileForDevice(createDragPreviewProfile(grabRatioY));
          drag.profile = adapted.profile;
          drag.mobileStripCount = adapted.mobileStripCount;

          const innerW = stageRef.current?.clientWidth || drag.stageWidth;
          const innerH = stageRef.current?.clientHeight || drag.stageHeight;
          setMetrics({
            pageWidth: innerW,
            fullWidth: innerW,
            height: innerH,
          });

          const directionalDx = dir === "next" ? -dx : dx;
          const initialP = Math.min(
            0.96,
            Math.max(0.02, directionalDx / Math.max(120, drag.stageWidth * 0.68))
          );
          drag.lastP = initialP;
          drag.lastTimeMs = performance.now();

          playPaperSoftRustle("peel", soundOn);

          const session: ActiveFlipSession = {
            id: ++flipSeqRef.current,
            fromIndex: drag.fromIndex,
            toIndex,
            dir,
            profile: adapted.profile,
            mobileStripCount: adapted.mobileStripCount,
            skipSheen: adapted.skipSheen,
            isDesktop: false,
            isDragging: true,
            startProgress: initialP,
          };
          setActiveFlip(session);
          return;
        }

        if (drag.reducedSwipe || !drag.engaged || !drag.profile || !drag.dir) {
          return;
        }

        const nowMs = performance.now();
        const directionalDx = drag.dir === "next" ? -dx : dx;
        const nextP = Math.min(
          0.985,
          Math.max(0.01, directionalDx / Math.max(120, drag.stageWidth * 0.68))
        );
        const dtSec = Math.max(0.008, (nowMs - drag.lastTimeMs) / 1000);
        const instVel = (nextP - drag.lastP) / dtSec;
        drag.velocityPerSec = drag.velocityPerSec * 0.55 + instVel * 0.45;
        drag.lastP = nextP;
        drag.lastTimeMs = nowMs;
        liveProgressRef.current = nextP;

        const frame = evaluateMobileLeafFrame(
          drag.profile,
          nextP,
          drag.dir,
          drag.mobileStripCount
        );
        applyMobileFrameToDom(frame);
        return;
      }

      if (!drag.dir) return;
      // Directional horizontal travel: negative X for "next" (right -> left), positive X for "prev"
      const directionalDx = drag.dir === "next" ? -dx : dx;

      if (!drag.engaged) {
        if (directionalDx < 8 || Math.abs(dx) < Math.abs(dy) * 0.75) {
          return;
        }
        // Engage live interactive 3D peel!
        drag.engaged = true;
        try {
          stageRef.current?.setPointerCapture(e.pointerId);
        } catch {
          // ignore capture failure
        }

        const grabRatioY = (e.clientY - drag.stageTop) / Math.max(1, drag.stageHeight);
        const adapted = adaptProfileForDevice(createDragPreviewProfile(grabRatioY));
        const previewProfile = adapted.profile;
        drag.profile = previewProfile;

        const innerW = stageRef.current?.clientWidth || drag.stageWidth;
        const innerH = stageRef.current?.clientHeight || drag.stageHeight;
        setMetrics({
          pageWidth: innerW / 2,
          fullWidth: innerW,
          height: innerH,
        });

        const initialP = Math.min(0.96, Math.max(0.02, directionalDx / (drag.stageWidth * 0.8)));
        drag.lastP = initialP;
        drag.lastTimeMs = performance.now();

        playPaperSoftRustle("peel", soundOn);

        const session: ActiveFlipSession = {
          id: ++flipSeqRef.current,
          fromIndex: drag.fromIndex,
          toIndex: drag.toIndex,
          dir: drag.dir,
          profile: previewProfile,
          mobileStripCount: adapted.mobileStripCount,
          skipSheen: adapted.skipSheen,
          isDesktop: true,
          isDragging: true,
          startProgress: initialP,
        };
        setActiveFlip(session);
        return;
      }

      // Already dragging: update paper bend 1:1 with zero React re-renders
      const curProfile = drag.profile;
      if (!curProfile) return;

      const nowMs = performance.now();
      const nextP = Math.min(
        0.985,
        Math.max(0.01, directionalDx / (drag.stageWidth * 0.82))
      );
      const dtSec = Math.max(0.008, (nowMs - drag.lastTimeMs) / 1000);
      const instVel = (nextP - drag.lastP) / dtSec;
      drag.velocityPerSec = drag.velocityPerSec * 0.55 + instVel * 0.45;
      drag.lastP = nextP;
      drag.lastTimeMs = nowMs;
      liveProgressRef.current = nextP;

      // Live vertical corner focus follows pointer height while spine stays 100% glued
      const liveRatioY = Math.min(
        0.92,
        Math.max(0.08, (e.clientY - drag.stageTop) / Math.max(1, drag.stageHeight))
      );
      const verticalBias = (liveRatioY - 0.5) * 2;
      curProfile.conicalDrapeDeg = verticalBias * 2.5;
      curProfile.perspectiveOriginY = Math.min(
        84,
        Math.max(16, 50 + verticalBias * 32)
      );
      if (perspectiveStageRef.current) {
        perspectiveStageRef.current.style.perspectiveOrigin = `50% ${curProfile.perspectiveOriginY.toFixed(1)}%`;
      }

      const frame = evaluatePaperLeafFrame(curProfile, nextP, drag.dir);
      applyDesktopFrameToDom(frame);
    },
    [
      applyDesktopFrameToDom,
      applyMobileFrameToDom,
      prefersReducedMotion,
      soundOn,
      spreads.length,
    ]
  );

  const finishCornerDrag = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      dragRef.current = null;

      if (drag.reducedSwipe && drag.dir && e.type !== "pointercancel") {
        const dx = e.clientX - drag.startX;
        const directionalDx = drag.dir === "next" ? -dx : dx;
        if (directionalDx >= 40) {
          goToSpread(drag.toIndex, "drag");
        }
        return;
      }

      if (!drag.engaged) return;

      // Suppress the synthetic click that follows pointerup on the corner button
      suppressClickUntilRef.current = performance.now() + 260;

      try {
        if (stageRef.current?.hasPointerCapture(e.pointerId)) {
          stageRef.current.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }

      const curSession = activeFlipRef.current;
      if (!curSession) return;

      const handoff =
        e.type === "pointercancel"
          ? {
              commit: false,
              fromProgress: liveProgressRef.current,
              toProgress: 0,
              durationMs: 220,
            }
          : evaluateDragHandoff(
              liveProgressRef.current,
              drag.velocityPerSec,
              curSession.profile.durationMs
            );

      if (handoff.commit) {
        // Pick a subtle audio cue matching the completion velocity
        playPaperFlipSound(curSession.profile, {
          enabled: soundOn,
          startProgress: handoff.fromProgress,
        });
      } else {
        playPaperSoftRustle("settle-back", soundOn);
      }

      startAnimationSegment(
        curSession,
        handoff.fromProgress,
        handoff.toProgress,
        handoff.durationMs,
        handoff.commit
      );
    },
    [goToSpread, soundOn, startAnimationSegment]
  );

  const handleCornerClick = useCallback(
    (nextIndex: number, trigger: FlipTriggerSource) => {
      if (performance.now() < suppressClickUntilRef.current) return;
      goToSpread(nextIndex, trigger);
    },
    [goToSpread]
  );

  // Determine which spread indexes occupy the static Left & Right base slots.
  // Display index for header controls updates immediately to the target spread so
  // bookmark tabs and page counters feel instant & responsive.
  const safeSpreadIndex = Math.min(spreadIndex, Math.max(0, spreads.length - 1));
  const rawDisplayIndex = activeFlip ? activeFlip.toIndex : safeSpreadIndex;
  const displayIndex = Math.min(rawDisplayIndex, Math.max(0, spreads.length - 1));
  const totalPages = isPocket ? spreads.length : spreads.length * 2;
  const displayLeftNum = String(displayIndex * 2 + 1).padStart(2, "0");
  const displayRightNum = String(displayIndex * 2 + 2).padStart(2, "0");

  // Resolve static page assignments during resting vs active flip
  const activeSpread = spreads[safeSpreadIndex] ?? spreads[0];
  let staticLeftIdx = safeSpreadIndex;
  let staticRightIdx = safeSpreadIndex;

  if (activeFlip) {
    if (activeFlip.isDesktop) {
      if (activeFlip.dir === "next") {
        staticLeftIdx = activeFlip.fromIndex;
        staticRightIdx = activeFlip.toIndex;
      } else {
        staticLeftIdx = activeFlip.toIndex;
        staticRightIdx = activeFlip.fromIndex;
      }
    } else {
      // Mobile single-column: forward reveals destination underneath; backward shows origin underneath
      const underIdx =
        activeFlip.dir === "next" ? activeFlip.toIndex : activeFlip.fromIndex;
      staticLeftIdx = underIdx;
      staticRightIdx = underIdx;
    }
  }

  const staticLeftSpread = spreads[staticLeftIdx] ?? activeSpread;
  const staticRightSpread = spreads[staticRightIdx] ?? activeSpread;
  const staticLeftPageNum = String(staticLeftIdx * 2 + 1).padStart(2, "0");
  const staticRightPageNum = String(staticRightIdx * 2 + 2).padStart(2, "0");

  // Turning leaf content for desktop (two-sided) and mobile (single stacked sheet)
  const flipFromSpread = activeFlip
    ? (spreads[activeFlip.fromIndex] ?? activeSpread)
    : null;
  const flipToSpread = activeFlip
    ? (spreads[activeFlip.toIndex] ?? activeSpread)
    : null;

  const renderDesktopTurningLeaf = () => {
    if (!activeFlip || !activeFlip.isDesktop || !flipFromSpread || !flipToSpread) {
      return null;
    }

    const isNext = activeFlip.dir === "next";
    const stripCount = activeFlip.profile.stripCount;
    const pageW = Math.max(120, metrics.pageWidth);
    const pageH = Math.max(200, metrics.height);
    const stripW = pageW / stripCount;

    const frontPageNum = isNext
      ? String(activeFlip.fromIndex * 2 + 2).padStart(2, "0")
      : String(activeFlip.fromIndex * 2 + 1).padStart(2, "0");
    const backPageNum = isNext
      ? String(activeFlip.toIndex * 2 + 1).padStart(2, "0")
      : String(activeFlip.toIndex * 2 + 2).padStart(2, "0");

    const frontNode = (
      <LogbookPageContent
        content={isNext ? flipFromSpread.rightPage : flipFromSpread.leftPage}
        pageNumber={frontPageNum}
        side={isNext ? "right" : "left"}
      />
    );

    const backNode = (
      <LogbookPageContent
        content={isNext ? flipToSpread.leftPage : flipToSpread.rightPage}
        pageNumber={backPageNum}
        side={isNext ? "left" : "right"}
      />
    );

    const renderStrip = (i: number): ReactNode => {
      const isFirst = i === 0;
      const isLast = i === stripCount - 1;

      const frontSliceIdx = isNext ? i : stripCount - 1 - i;
      const backSliceIdx = isNext ? stripCount - 1 - i : i;

      // Tiny subpixel overlap (0.65px) on interior seams eliminates hairline gaps in 3D
      const fBleedL = frontSliceIdx > 0 ? 0.65 : 0;
      const fBleedR = frontSliceIdx < stripCount - 1 ? 0.65 : 0;
      const bBleedL = backSliceIdx > 0 ? 0.65 : 0;
      const bBleedR = backSliceIdx < stripCount - 1 ? 0.65 : 0;

      return (
        <div
          key={i}
          ref={(el) => {
            stripNodeRefs.current[i] = el;
          }}
          className="op-paper-strip-joint"
          style={{
            position: "absolute",
            top: 0,
            height: "100%",
            width: isFirst ? `${stripW}px` : "100%",
            left: isNext ? (isFirst ? 0 : "100%") : undefined,
            right: !isNext ? (isFirst ? 0 : "100%") : undefined,
            transformOrigin: isNext ? "left center" : "right center",
            transformStyle: "preserve-3d",
            willChange: "transform",
          }}
        >
          {/* FRONT PRINTED FACE (0deg -> 90deg) */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "translateZ(0.3px)",
            }}
          >
            <div
              className={
                isLast
                  ? isNext
                    ? "op-paper-outer-edge-right"
                    : "op-paper-outer-edge-left"
                  : undefined
              }
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `-${fBleedL}px`,
                right: `-${fBleedR}px`,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: `${-frontSliceIdx * stripW + fBleedL}px`,
                  width: `${pageW}px`,
                  height: `${pageH}px`,
                }}
              >
                {frontNode}
              </div>
            </div>
            {/* Lighting overlays use a single-sided 0.45px interior bleed to seal 3D AA seams cleanly */}
            <div
              ref={(el) => {
                frontShadeRefs.current[i] = el;
              }}
              className="op-paper-strip-shade pointer-events-none absolute top-0 bottom-0"
              style={{
                left: 0,
                right: i < stripCount - 1 ? "-0.45px" : 0,
                opacity: 0,
              }}
            />
            {!activeFlip.skipSheen ? (
              <div
                ref={(el) => {
                  frontSheenRefs.current[i] = el;
                }}
                className="op-paper-strip-sheen pointer-events-none absolute top-0 bottom-0"
                style={{
                  left: 0,
                  right: i < stripCount - 1 ? "-0.45px" : 0,
                  opacity: 0,
                }}
              />
            ) : null}
          </div>

          {/* BACK PRINTED FACE (90deg -> 180deg) */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(180deg) translateZ(0.3px)",
            }}
          >
            <div
              className={
                isLast
                  ? isNext
                    ? "op-paper-outer-edge-left"
                    : "op-paper-outer-edge-right"
                  : undefined
              }
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `-${bBleedL}px`,
                right: `-${bBleedR}px`,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: `${-backSliceIdx * stripW + bBleedL}px`,
                  width: `${pageW}px`,
                  height: `${pageH}px`,
                }}
              >
                {backNode}
              </div>
            </div>
            <div
              ref={(el) => {
                backShadeRefs.current[i] = el;
              }}
              className="op-paper-strip-shade pointer-events-none absolute top-0 bottom-0"
              style={{
                left: i < stripCount - 1 ? "-0.45px" : 0,
                right: 0,
                opacity: 0,
              }}
            />
            {!activeFlip.skipSheen ? (
              <div
                ref={(el) => {
                  backSheenRefs.current[i] = el;
                }}
                className="op-paper-strip-sheen pointer-events-none absolute top-0 bottom-0"
                style={{
                  left: i < stripCount - 1 ? "-0.45px" : 0,
                  right: 0,
                  opacity: 0,
                }}
              />
            ) : null}
          </div>

          {i + 1 < stripCount ? renderStrip(i + 1) : null}
        </div>
      );
    };

    // 4-strip companion parchment sheet (draft-lifted under-sheet OR leading flipbook vellum)
    const compMode = activeFlip.profile.companionMode;
    const compStripW = pageW / COMPANION_STRIP_COUNT;

    const renderCompanionStrip = (i: number): ReactNode => {
      const isFirst = i === 0;
      const isLast = i === COMPANION_STRIP_COUNT - 1;
      const sliceIdx = isNext ? i : COMPANION_STRIP_COUNT - 1 - i;
      const cBleedL = sliceIdx > 0 ? 0.5 : 0;
      const cBleedR = sliceIdx < COMPANION_STRIP_COUNT - 1 ? 0.5 : 0;

      return (
        <div
          key={`comp-${i}`}
          ref={(el) => {
            companionStripRefs.current[i] = el;
          }}
          style={{
            position: "absolute",
            top: 0,
            height: "100%",
            width: isFirst ? `${compStripW}px` : "100%",
            left: isNext ? (isFirst ? 0 : "100%") : undefined,
            right: !isNext ? (isFirst ? 0 : "100%") : undefined,
            transformOrigin: isNext ? "left center" : "right center",
            transformStyle: "preserve-3d",
            willChange: "transform",
          }}
        >
          {/* Full-width sliced gradient surface so there are ZERO repeating vertical bands */}
          <div
            className={
              isLast
                ? isNext
                  ? "op-paper-outer-edge-right"
                  : "op-paper-outer-edge-left"
                : undefined
            }
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: `-${cBleedL}px`,
              right: `-${cBleedR}px`,
              overflow: "hidden",
            }}
          >
            <div
              className={
                compMode === "lead-vellum"
                  ? "op-companion-vellum"
                  : isNext
                    ? "op-companion-draft-right"
                    : "op-companion-draft-left"
              }
              style={{
                position: "absolute",
                top: 0,
                left: `${-sliceIdx * compStripW + cBleedL}px`,
                width: `${pageW}px`,
                height: `${pageH}px`,
              }}
            />
          </div>
          <div
            ref={(el) => {
              companionShadeRefs.current[i] = el;
            }}
            className="op-paper-strip-shade pointer-events-none absolute top-0 bottom-0"
            style={{
              left: 0,
              right: i < COMPANION_STRIP_COUNT - 1 ? "-0.45px" : 0,
              opacity: 0,
            }}
          />
          <div
            ref={(el) => {
              companionSheenRefs.current[i] = el;
            }}
            className="op-paper-strip-sheen pointer-events-none absolute top-0 bottom-0"
            style={{
              left: 0,
              right: i < COMPANION_STRIP_COUNT - 1 ? "-0.45px" : 0,
              opacity: 0,
            }}
          />
          {i + 1 < COMPANION_STRIP_COUNT ? renderCompanionStrip(i + 1) : null}
        </div>
      );
    };

    return (
      <>
        {/* Companion Draft-Lift Under-Sheet OR Leading Flipbook Vellum Flyleaf */}
        {compMode !== "none" ? (
          <div
            ref={companionRootRef}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 select-none ${
              compMode === "lead-vellum" ? "z-[35]" : "z-[22]"
            }`}
            style={{
              left: isNext ? "50%" : "0%",
              width: "50%",
              transformStyle: "preserve-3d",
              opacity: 0,
            }}
          >
            {renderCompanionStrip(0)}
          </div>
        ) : null}

        {/* Primary 10-Strip Articulated Double-Sided Turning Paper Leaf */}
        <div
          ref={leafRootRef}
          aria-hidden="true"
          data-flip-personality={activeFlip.profile.id}
          className="pointer-events-none absolute inset-y-0 z-30 select-none"
          style={{
            left: isNext ? "50%" : "0%",
            width: "50%",
            transformOrigin: isNext ? "left center" : "right center",
            transformStyle: "preserve-3d",
            willChange: "transform",
          }}
        >
          {renderStrip(0)}
        </div>
      </>
    );
  };

  const renderMobileTurningLeaf = () => {
    if (!activeFlip || activeFlip.isDesktop || !flipFromSpread || !flipToSpread) {
      return null;
    }

    const isNext = activeFlip.dir === "next";
    const sheetSpread = isNext ? flipFromSpread : flipToSpread;
    const sheetSpreadIdx = isNext ? activeFlip.fromIndex : activeFlip.toIndex;
    const sheetLeftNum = String(sheetSpreadIdx * 2 + 1).padStart(2, "0");
    const sheetRightNum = String(sheetSpreadIdx * 2 + 2).padStart(2, "0");

    const stripCount = activeFlip.mobileStripCount;
    const fullW = Math.max(240, metrics.fullWidth);
    const fullH = Math.max(300, metrics.height);
    const stripW = fullW / stripCount;

    const fullSheetNode =
      sheetSpread.rightPage == null ? (
        <div className="flex h-full w-full flex-col">
          <LogbookPageContent
            content={sheetSpread.leftPage}
            pageNumber={String(sheetSpreadIdx + 1).padStart(2, "0")}
            side="left"
            pocket
          />
        </div>
      ) : (
        <div className="flex h-full w-full flex-col">
          <div className="flex flex-auto flex-col">
            <LogbookPageContent
              content={sheetSpread.leftPage}
              pageNumber={sheetLeftNum}
              side="left"
            />
          </div>
          <div className="flex flex-auto flex-col border-t-[3px] border-border-ink/40">
            <LogbookPageContent
              content={sheetSpread.rightPage}
              pageNumber={sheetRightNum}
              side="right"
            />
          </div>
        </div>
      );

    const renderStrip = (i: number): ReactNode => {
      const isFirst = i === 0;
      const isLast = i === stripCount - 1;
      const bleedL = i > 0 ? 0.65 : 0;
      const bleedR = i < stripCount - 1 ? 0.65 : 0;

      return (
        <div
          key={`mob-${i}`}
          ref={(el) => {
            stripNodeRefs.current[i] = el;
          }}
          style={{
            position: "absolute",
            top: 0,
            height: "100%",
            width: isFirst ? `${stripW}px` : "100%",
            left: isFirst ? 0 : "100%",
            transformOrigin: "left center",
            transformStyle: "preserve-3d",
            willChange: "transform",
          }}
        >
          {/* MOBILE FRONT FACE */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "translateZ(0.3px)",
            }}
          >
            <div
              className={isLast ? "op-paper-outer-edge-right" : undefined}
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `-${bleedL}px`,
                right: `-${bleedR}px`,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: `${-i * stripW + bleedL}px`,
                  width: `${fullW}px`,
                  height: `${fullH}px`,
                }}
              >
                {fullSheetNode}
              </div>
            </div>
            <div
              ref={(el) => {
                frontShadeRefs.current[i] = el;
              }}
              className="op-paper-strip-shade pointer-events-none absolute top-0 bottom-0"
              style={{
                left: 0,
                right: i < stripCount - 1 ? "-0.45px" : 0,
                opacity: 0,
              }}
            />
            {!activeFlip.skipSheen ? (
              <div
                ref={(el) => {
                  frontSheenRefs.current[i] = el;
                }}
                className="op-paper-strip-sheen pointer-events-none absolute top-0 bottom-0"
                style={{
                  left: 0,
                  right: i < stripCount - 1 ? "-0.45px" : 0,
                  opacity: 0,
                }}
              />
            ) : null}
          </div>

          {/* MOBILE BACK PAPER UNDERSIDE (prevents strips disappearing past 90deg!) */}
          <div
            className="op-logbook-page"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: `-${bleedL}px`,
              right: `-${bleedR}px`,
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(180deg) translateZ(0.3px)",
            }}
          >
            <div
              className="op-paper-strip-shade pointer-events-none absolute inset-0"
              style={{ opacity: 0.2 }}
            />
          </div>
          {i + 1 < stripCount ? renderStrip(i + 1) : null}
        </div>
      );
    };

    return (
      <div
        ref={leafRootRef}
        aria-hidden="true"
        data-flip-personality={activeFlip.profile.id}
        className="pointer-events-none absolute inset-0 z-30 select-none"
        style={{
          transformOrigin: "left center",
          transformStyle: "preserve-3d",
          willChange: "transform, opacity",
        }}
      >
        {renderStrip(0)}
      </div>
    );
  };

  // Visual thickness cues on left/right stacked paper margins shift subtly with spread index
  const leftStackDepth = 5 + displayIndex * 2;
  const rightStackDepth = 5 + Math.max(0, spreads.length - 1 - displayIndex) * 2;

  return (
    <div
      data-dominion=""
      data-flipping={activeFlip ? "true" : undefined}
      className={`op-logbook-cover gear-reactive-frame relative flex flex-1 flex-col rounded-2xl p-1.5 sm:p-3 lg:block lg:p-4 ${
        armamentOn
          ? "haki-armament-surface"
          : observationOn
            ? "haki-observation-surface"
            : ""
      }`}
    >
      <ArmamentShineOverlay active={armamentOn} variant="hero" />
      <ObservationFutureSightOverlay
        active={observationOn && !armamentOn}
        burstKey={obsBurstKey}
      />

      {/* Top Spread Bookmark Tabs & Controls */}
      <div
        className={`relative z-10 flex items-center justify-between gap-2 ${
          isPocket ? "mb-1.5 px-0.5" : "mb-3 flex-wrap px-1"
        }`}
      >
        <div
          role="tablist"
          aria-label={isPocket ? "Logbook pages" : "Logbook spreads"}
          className={
            isPocket
              ? "flex w-full flex-nowrap items-stretch gap-1"
              : "flex flex-wrap items-center gap-2"
          }
        >
          {spreads.map((sp, idx) => {
            const active = idx === displayIndex;
            return (
              <button
                key={sp.id}
                ref={(el) => {
                  tabButtonRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onKeyDown={(e) => handleTabKeyDown(idx, e)}
                onClick={() => goToSpread(idx, "tab")}
                className={`rubber-pill cursor-pointer rounded-t-lg border-2 font-mono text-xs font-extrabold transition-[background-color,color,border-color,transform] duration-150 ${
                  isPocket
                    ? "flex min-h-11 flex-auto items-center justify-center whitespace-nowrap px-1.5"
                    : "px-3 py-1.5"
                } ${
                  active
                    ? armamentOn
                      ? "border-[#F59E0B] bg-[#F59E0B] text-[#08050E]"
                      : "border-[#1B1136] bg-[#FCF9F0] text-[#1B1136]"
                    : armamentOn
                      ? "border-[#A855F7]/50 bg-black/60 text-[#E9DFFC] hover:border-[#FBBF24]"
                      : "border-[#3B1F0E] bg-[#7C4D2B] text-[#FFF8E7] hover:bg-[#935D36]"
                }`}
              >
                {sp.tabLabel}
              </button>
            );
          })}
        </div>

        {!isPocket ? (
          <div className="hidden items-center gap-2 lg:flex">
            <span
              aria-live="polite"
              className={`tabular-nums font-mono text-xs font-bold ${
                armamentOn
                  ? "text-[#FDE047]"
                  : "text-[#FFF8E7]/85"
              }`}
            >
              Pages {displayLeftNum}–{displayRightNum} /{" "}
              {String(totalPages).padStart(2, "0")}
            </span>
            <button
              type="button"
              disabled={displayIndex === 0}
              onClick={() => goToSpread(displayIndex - 1, "button")}
              aria-label="Previous logbook spread"
              className={`rubber-pill inline-flex cursor-pointer items-center gap-1 rounded-lg border-2 px-2.5 py-1 font-mono text-xs font-extrabold transition-[background-color,border-color,opacity,transform] duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
                armamentOn
                  ? "border-[#FBBF24]/60 bg-black/70 text-[#FDE047]"
                  : "border-[#1B1136] bg-[#FCF9F0] text-[#1B1136] hover:bg-white"
              }`}
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={displayIndex >= spreads.length - 1}
              onClick={() => goToSpread(displayIndex + 1, "button")}
              aria-label="Next logbook spread"
              className={`rubber-pill inline-flex cursor-pointer items-center gap-1 rounded-lg border-2 px-2.5 py-1 font-mono text-xs font-extrabold transition-[filter,opacity,transform] duration-150 hover:brightness-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
                armamentOn
                  ? "border-[#1E1007] bg-[#F59E0B] text-[#1A0E06]"
                  : "border-[#1B1136] bg-[#FACC15] text-[#1B1136]"
              }`}
            >
              Flip <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
      </div>

      {/* Sewn Spine Cloth Ribbon Bookmark with Notched Tail (desktop center spine only so it never covers pocket tabs) */}
      <div
        aria-hidden="true"
        style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)" }}
        className="pointer-events-none absolute -top-2 left-1/2 z-10 hidden h-12 w-5 -translate-x-1/2 border-x-2 border-t-0 border-[#1B1136] bg-[#D91B7A] shadow-md lg:block"
      />

      {/* 3D Perspective Book Stage (z-20 so curving paper arches cleanly above cover & ribbon!) */}
      <div
        ref={perspectiveStageRef}
        className="op-logbook-perspective-stage relative z-20 flex flex-1 flex-col lg:block"
        style={{
          perspective: "1900px",
          perspectiveOrigin: "50% 52%",
        }}
      >
        {/* Layered Paper Stack Edge Striations (Desktop Left & Right Margins) */}
        <span
          aria-hidden="true"
          style={{ width: `${leftStackDepth}px` }}
          className="op-paper-stack-edge op-paper-stack-edge-left pointer-events-none absolute inset-y-1.5 -left-1.5 z-0 hidden rounded-l-sm lg:block"
        />
        <span
          aria-hidden="true"
          style={{ width: `${rightStackDepth}px` }}
          className="op-paper-stack-edge op-paper-stack-edge-right pointer-events-none absolute inset-y-1.5 -right-1.5 z-0 hidden rounded-r-sm lg:block"
        />

        {/* Open Spread Stack — CSS Grid sizers keep outer height locked to the tallest spread */}
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={finishCornerDrag}
          onPointerCancel={finishCornerDrag}
          className={`op-logbook-spread-stack relative grid flex-1 grid-cols-1 grid-rows-[1fr] touch-pan-y rounded-md border-2 border-border-ink/60 lg:flex-none lg:grid-rows-none lg:touch-auto`}
        >
          {/* Hidden intrinsic-height sizers for every spread: zero first-paint flash,
              automatic recomputation on width change, font load, and Gear Third type growth */}
          {spreads.map((sp, idx) => (
            <div
              key={`sizer-${sp.id}`}
              aria-hidden="true"
              inert
              data-gear5-letter-wrap="true"
              className={`pointer-events-none invisible col-start-1 row-start-1 flex flex-col self-start select-none ${
                sp.rightPage != null ? "lg:grid lg:grid-cols-2" : ""
              }`}
            >
              <div
                className={`relative flex flex-col ${
                  sp.rightPage != null ? "lg:border-r-[3px] lg:border-transparent" : ""
                }`}
              >
                <LogbookPageContent
                  content={sp.leftPage}
                  pageNumber={String(isPocket ? idx + 1 : idx * 2 + 1).padStart(2, "0")}
                  side="left"
                  sizerOnly
                  pocket={sp.rightPage == null}
                />
              </div>
              {sp.rightPage != null ? (
                <div className="relative flex flex-col border-t-[3px] border-transparent lg:border-t-0">
                  <LogbookPageContent
                    content={sp.rightPage}
                    pageNumber={String(idx * 2 + 2).padStart(2, "0")}
                    side="right"
                    sizerOnly
                  />
                </div>
              ) : null}
            </div>
          ))}

          {/* Active Visible Spread occupying the same grid cell, stretched to the full max height */}
          <div
            key={reducedFadeTick > 0 ? `reduced-${reducedFadeTick}` : "logbook-visible"}
            className={`relative z-10 col-start-1 row-start-1 flex h-full flex-col ${
              !isPocket ? "lg:grid lg:grid-cols-2" : ""
            } ${reducedFadeTick > 0 ? "op-logbook-reduced-fade" : ""}`}
          >
            {/* Left / Single Pocket Page Slot */}
            <div
              className={`relative flex flex-auto flex-col overflow-hidden ${
                isPocket
                  ? "rounded-md"
                  : "rounded-t-md lg:rounded-l-md lg:rounded-tr-none lg:border-r-[3px] lg:border-border-ink/40"
              }`}
            >
              <LogbookPageContent
                content={staticLeftSpread.leftPage}
                pageNumber={
                  isPocket
                    ? String(staticLeftIdx + 1).padStart(2, "0")
                    : staticLeftPageNum
                }
                side="left"
                pocket={isPocket}
                cornerAction={
                  !isPocket && displayIndex > 0 && !activeFlip ? (
                    <>
                      {/* Subtle outer left edge grab zone for drag-to-peel on desktop */}
                      <div
                        aria-hidden="true"
                        onPointerDown={(e) => beginCornerDrag("prev", e)}
                        className="absolute inset-y-0 left-0 z-20 hidden w-7 cursor-grab active:cursor-grabbing lg:block"
                      />
                      <button
                        type="button"
                        onPointerDown={(e) => beginCornerDrag("prev", e)}
                        onClick={() =>
                          handleCornerClick(displayIndex - 1, "corner-bottom")
                        }
                        aria-label="Turn page back"
                        className="op-corner-trigger group absolute bottom-0 left-0 z-20 flex h-14 w-40 cursor-pointer items-end justify-start pl-3 pb-2.5"
                      >
                        <span
                          aria-hidden="true"
                          className="op-page-curl-left absolute bottom-0 left-0 h-9 w-9"
                        />
                        <span
                          className={`relative z-10 inline-flex items-center gap-1 pl-6 font-mono text-xs font-extrabold group-hover:underline ${
                            "text-accent"
                          }`}
                        >
                          <ChevronLeft className="h-3.5 w-3.5" /> Turn Back
                        </span>
                      </button>
                    </>
                  ) : null
                }
              />

              {/* Dynamic Cast Shadow on Left Page (either arriving shadow on next, or departing shadow on prev) */}
              {activeFlip && activeFlip.isDesktop ? (
                <div
                  ref={activeFlip.dir === "next" ? arriveShadowRef : departShadowRef}
                  aria-hidden="true"
                  className="op-cast-shadow-left pointer-events-none absolute inset-0 z-[15]"
                  style={{
                    transformOrigin: "right center",
                    transform: "scaleX(0.001)",
                    opacity: 0,
                    willChange: "transform, opacity",
                  }}
                />
              ) : null}
            </div>

            {/* Right Page Slot (desktop two-page spreads only) */}
            {!isPocket && staticRightSpread.rightPage != null ? (
              <div
                className={`relative flex flex-auto flex-col overflow-hidden rounded-b-md border-t-[3px] lg:rounded-r-md lg:rounded-bl-none lg:border-t-0 ${
                  "border-border-ink/40"
                }`}
              >
                <LogbookPageContent
                  content={staticRightSpread.rightPage}
                  pageNumber={staticRightPageNum}
                  side="right"
                  cornerAction={
                    displayIndex < spreads.length - 1 && !activeFlip ? (
                      <>
                        {/* Subtle outer right edge grab zone for drag-to-peel on desktop */}
                        <div
                          aria-hidden="true"
                          onPointerDown={(e) => beginCornerDrag("next", e)}
                          className="absolute inset-y-0 right-0 z-20 hidden w-7 cursor-grab active:cursor-grabbing lg:block"
                        />
                        <button
                          type="button"
                          onPointerDown={(e) => beginCornerDrag("next", e)}
                          onClick={() =>
                            handleCornerClick(displayIndex + 1, "corner-bottom")
                          }
                          aria-label="Turn to next page"
                          className="op-corner-trigger group absolute right-0 bottom-0 z-20 flex h-14 w-40 cursor-pointer items-end justify-end pr-9 pb-2.5"
                        >
                          <span
                            aria-hidden="true"
                            className="op-page-curl-right absolute right-0 bottom-0 h-9 w-9"
                          />
                          <span
                            className={`relative z-10 inline-flex items-center gap-1 font-mono text-xs font-extrabold group-hover:underline ${
                              "text-accent"
                            }`}
                          >
                            Turn Page <ChevronRight className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      </>
                    ) : null
                  }
                />

                {/* Dynamic Cast Shadow on Right Page (departing shadow on next, arriving shadow on prev) */}
                {activeFlip && activeFlip.isDesktop ? (
                  <div
                    ref={activeFlip.dir === "next" ? departShadowRef : arriveShadowRef}
                    aria-hidden="true"
                    className="op-cast-shadow-right pointer-events-none absolute inset-0 z-[15]"
                    style={{
                      transformOrigin: "left center",
                      transform: "scaleX(0.001)",
                      opacity: 0,
                      willChange: "transform, opacity",
                    }}
                  />
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Mobile Underlying Cast Shadow */}
          {activeFlip && !activeFlip.isDesktop ? (
            <div
              ref={mobileShadowRef}
              aria-hidden="true"
              className="op-cast-shadow-right pointer-events-none absolute inset-0 z-15"
              style={{
                transformOrigin: "left center",
                transform: "scaleX(0.001)",
                opacity: 0,
                willChange: "transform, opacity",
              }}
            />
          ) : null}

          {/* Recessed Center Spine Crease & Dynamic Arch Gutter Shadow on Desktop */}
          {!isPocket ? (
            <>
              <div
                aria-hidden="true"
                className="op-logbook-spine-gutter pointer-events-none absolute inset-y-0 left-1/2 z-20 hidden w-10 -translate-x-1/2 lg:block"
              />
              {activeFlip && activeFlip.isDesktop ? (
                <div
                  ref={gutterShadowRef}
                  aria-hidden="true"
                  className="op-logbook-spine-dynamic pointer-events-none absolute inset-y-0 left-1/2 z-[21] hidden w-14 -translate-x-1/2 lg:block"
                  style={{ opacity: 0, willChange: "opacity" }}
                />
              ) : null}

              {/* Subtle Center Spine Seam Valley on the bound book bed (underneath the arching 3D leaf) */}
              <div
                aria-hidden="true"
                className="op-logbook-spine-seam pointer-events-none absolute inset-y-0 left-1/2 z-[21] hidden w-2.5 -translate-x-1/2 lg:block"
              />
            </>
          ) : null}

          {/* 3D Curved Turning Paper Leaf + Companion Draft/Riffle Sheet */}
          {renderDesktopTurningLeaf()}
          {renderMobileTurningLeaf()}
        </div>
      </div>

      {/* Pocket Book Bottom Navigation (always mounted with lg:hidden so PowersDock observes data-clear-corner on initial mount) */}
      <div
        data-clear-corner=""
        className="relative z-10 mt-1.5 flex items-center justify-between gap-2 px-0.5 lg:hidden"
      >
        <span
          aria-hidden="true"
          data-clear-corner=""
          className="pointer-events-none absolute inset-x-0 -top-12 bottom-0"
        />
        <button
          type="button"
          disabled={displayIndex === 0}
          onClick={() => goToSpread(displayIndex - 1, "button")}
          aria-label="Previous page"
          className={`rubber-pill relative z-10 inline-flex min-h-11 min-w-[84px] cursor-pointer items-center justify-center gap-1 rounded-lg border-2 px-3 font-mono text-xs font-extrabold transition-[background-color,border-color,opacity,transform] duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
            armamentOn
              ? "border-[#FBBF24]/60 bg-black/70 text-[#FDE047]"
              : "border-[#1B1136] bg-[#FCF9F0] text-[#1B1136] hover:bg-white"
          }`}
        >
          <ChevronLeft className="h-4 w-4" /> Prev
        </button>

        <span
          aria-live="polite"
          className={`relative z-10 tabular-nums font-mono text-xs font-extrabold ${
            armamentOn ? "text-[#FDE047]" : "text-[#FFF8E7]"
          }`}
        >
          {displayIndex + 1} of {spreads.length}
        </span>

        <button
          type="button"
          disabled={displayIndex >= spreads.length - 1}
          onClick={() => goToSpread(displayIndex + 1, "button")}
          aria-label="Next page"
          className={`rubber-pill relative z-10 inline-flex min-h-11 min-w-[84px] cursor-pointer items-center justify-center gap-1 rounded-lg border-2 px-3 font-mono text-xs font-extrabold transition-[filter,opacity,transform] duration-150 hover:brightness-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
            armamentOn
              ? "border-[#1E1007] bg-[#F59E0B] text-[#1A0E06]"
              : "border-[#1B1136] bg-[#FACC15] text-[#1B1136]"
          }`}
        >
          Next <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
});
