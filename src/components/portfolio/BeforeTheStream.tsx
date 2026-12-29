"use client";

import { LayoutGrid, PenLine } from "lucide-react";
import { memo, useCallback, useEffect, useId, useRef, useState } from "react";
import { calm } from "@/lib/calm";
import { getAmbientFrameIntervalMs } from "@/lib/perfProfile";
import { useStage } from "@/lib/stages";
import type { BeforeStreamFrame, BeforeStreamScene } from "./beforeStreamScene";
import s from "./BeforeTheStream.module.css";

const ERUPT_DURATION_S = 1.8;
const REDUCED_FADE_MS = 480;
const SAFETY_TIMEOUT_MS = 2600;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export type BeforeTheStreamVariant = "empty" | "waiting";

export interface BeforeTheStreamProps {
  isDark: boolean;
  variant?: BeforeTheStreamVariant;
  erupting?: boolean;
  /** Positioned inside CommentsSection behind its heading and action buttons. */
  embedded?: boolean;
  onAction: () => void;
  onErupted: () => void;
}

const COPY: Record<
  BeforeTheStreamVariant,
  { heading: string; line: string; button: string }
> = {
  empty: {
    heading: "The sea is holding its breath",
    line: "No messages yet. Leave the first one and set off the Knock-Up Stream.",
    button: "Write the first message",
  },
  waiting: {
    heading: "Notes are waiting below",
    line: "No message rides the stream right now. Every one is under See all.",
    button: "See all messages",
  },
};

/**
 * The calm Grand Line sea just before the Knock-Up Stream erupts. Shown when no
 * visitor comment rides the stream yet. Reuses the same sky, ocean, barrel and
 * Knock-Up Stream column as CommentStream so the eruption hands off seamlessly.
 */
export const BeforeTheStream = memo(function BeforeTheStream({
  isDark,
  variant = "empty",
  erupting = false,
  embedded = false,
  onAction,
  onErupted,
}: BeforeTheStreamProps) {
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const { near, settled } = useStage(rootRef);
  const [ready, setReady] = useState(false);
  const [reducedFading, setReducedFading] = useState(false);

  const live = useRef({ isDark, erupting, onErupted });
  live.current = { isDark, erupting, onErupted };

  const sceneRef = useRef<BeforeStreamScene | null>(null);
  const stillRef = useRef<MediaQueryList | null>(null);
  const eruptedFiredRef = useRef(false);

  // Pre-allocated mutable state & draw frame payload (zero allocations per frame)
  const animRef = useRef({
    time: 8,
    erupt: 0,
    eruptStartMs: 0,
  });
  const framePayload = useRef<BeforeStreamFrame>({
    dt: 0.016,
    time: 8,
    still: false,
    dark: isDark,
    erupt: 0,
    erupting: false,
  });
  const loopRef = useRef({
    raf: 0,
    lastDraw: 0,
    visible: true,
    painted: false,
    announcedReady: false,
    lastDark: isDark,
    width: 0,
    height: 0,
  });

  const fireEruptedOnce = useCallback(() => {
    if (eruptedFiredRef.current) return;
    eruptedFiredRef.current = true;
    live.current.onErupted();
  }, []);

  const tick = useCallback(
    (now: number) => {
      const l = loopRef.current;
      const a = animRef.current;
      l.raf = 0;

      if (
        (!l.visible && (l.painted || !sceneRef.current)) ||
        document.hidden ||
        !sceneRef.current
      ) {
        return;
      }

      const reduced = Boolean(stillRef.current?.matches);
      const isErupting = live.current.erupting;
      const themeChanging = l.lastDark !== live.current.isDark;
      const interactive = isErupting || !l.painted || themeChanging;
      const ambientInterval = interactive ? 0 : getAmbientFrameIntervalMs();

      if (ambientInterval > 0 && now - l.lastDraw < ambientInterval) {
        if (!reduced || !l.painted) {
          l.raf = requestAnimationFrame(tick);
        }
        return;
      }

      const dt = clamp(
        (now - l.lastDraw) / 1000,
        0.001,
        ambientInterval > 0 ? 0.06 : 0.045
      );
      l.lastDraw = now;
      l.lastDark = live.current.isDark;

      if (!reduced) {
        a.time += dt;
        if (isErupting) {
          // Track elapsed wall time so the pillar always lands right at ~1.8s
          const elapsedS =
            a.eruptStartMs > 0
              ? (now - a.eruptStartMs) / 1000
              : a.erupt * ERUPT_DURATION_S + dt;
          a.erupt = clamp(elapsedS / ERUPT_DURATION_S, 0, 1);
          if (a.erupt >= 1) {
            fireEruptedOnce();
          }
        } else {
          a.erupt = 0;
        }
      }

      const payload = framePayload.current;
      payload.dt = dt;
      payload.time = a.time;
      payload.still = reduced;
      payload.dark = live.current.isDark;
      payload.erupt = a.erupt;
      payload.erupting = isErupting;

      l.painted = sceneRef.current.draw(payload);
      if (l.painted && !l.announcedReady) {
        l.announcedReady = true;
        setReady(true);
        settled();
      }

      // Under reduced motion we draw a single composed still frame and stop
      const shouldContinue = !reduced || !l.painted;
      if (shouldContinue) {
        l.raf = requestAnimationFrame(tick);
      }
    },
    [fireEruptedOnce, settled]
  );

  const wake = useCallback(() => {
    const l = loopRef.current;
    if (
      l.raf ||
      (!l.visible && (l.painted || !sceneRef.current)) ||
      document.hidden ||
      !sceneRef.current
    ) {
      return;
    }
    l.lastDraw = performance.now();
    l.raf = requestAnimationFrame(tick);
  }, [tick]);

  /* ---- Size, visibility and reduced-motion observers ---- */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const l = loopRef.current;
    stillRef.current = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = stillRef.current;

    const measure = () => {
      const rect = root.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      l.width = rect.width;
      l.height = rect.height;
      sceneRef.current?.resize(rect.width, rect.height);
      l.painted = false;
      wake();
    };
    measure();

    const resize = new ResizeObserver(measure);
    resize.observe(root);

    const io = new IntersectionObserver((entries) => {
      const entry = entries.at(-1);
      l.visible = Boolean(entry?.isIntersecting);
      wake();
    });
    io.observe(root);

    const onMotionChange = () => {
      l.painted = false;
      wake();
    };
    document.addEventListener("visibilitychange", wake);
    motion.addEventListener("change", onMotionChange);

    return () => {
      cancelAnimationFrame(l.raf);
      l.raf = 0;
      resize.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", wake);
      motion.removeEventListener("change", onMotionChange);
    };
  }, [wake]);

  /* ---- Dynamic Three.js scene lifecycle gated by useStage ---- */
  useEffect(() => {
    const host = hostRef.current;
    if (!near || !host) return;
    let cancelled = false;

    Promise.all([import("./beforeStreamScene"), calm()])
      .then(([{ mountBeforeStreamScene }]) => {
        if (cancelled) return;
        const rect = rootRef.current?.getBoundingClientRect();
        const w = rect?.width || loopRef.current.width || window.innerWidth || 1024;
        const h = rect?.height || loopRef.current.height || 640;

        const mounted = mountBeforeStreamScene(host, {
          dark: live.current.isDark,
          wide: w >= 1024,
          onLost: () => {
            loopRef.current.announcedReady = false;
            loopRef.current.painted = false;
            setReady(false);
          },
          onRestored: () => {
            loopRef.current.painted = false;
            loopRef.current.announcedReady = false;
            wake();
          },
        });
        sceneRef.current = mounted;
        if (!mounted) {
          settled();
          return;
        }
        mounted.resize(w, h);
        loopRef.current.painted = false;
        loopRef.current.announcedReady = false;
        wake();
      })
      .catch((error) => {
        console.error("Before-the-stream sea failed to start", error);
        sceneRef.current = null;
        host.replaceChildren();
        settled();
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(loopRef.current.raf);
      loopRef.current.raf = 0;
      sceneRef.current?.dispose();
      sceneRef.current = null;
      loopRef.current.announcedReady = false;
      loopRef.current.painted = false;
      setReady(false);
    };
  }, [near, settled, wake]);

  /* ---- Redraw when theme changes (including single still frame under reduced motion) ---- */
  useEffect(() => {
    loopRef.current.painted = false;
    wake();
  }, [isDark, wake]);

  /* ---- Eruption orchestration & guaranteed < 3 s onErupted contract ---- */
  useEffect(() => {
    const a = animRef.current;

    if (!erupting) {
      eruptedFiredRef.current = false;
      a.erupt = 0;
      a.eruptStartMs = 0;
      setReducedFading(false);
      loopRef.current.painted = false;
      wake();
      return;
    }

    eruptedFiredRef.current = false;
    a.eruptStartMs = performance.now();

    const reduced = Boolean(stillRef.current?.matches);
    // Hard ceiling guarantees onErupted fires within 3 s regardless of WebGL, visibility, or motion
    const safetyTimer = window.setTimeout(fireEruptedOnce, SAFETY_TIMEOUT_MS);
    let midTimer = 0;
    let doneTimer = 0;

    if (reduced) {
      // Cross-fade calmly behind the mist veil to the final Knock-Up Stream still frame
      setReducedFading(true);
      midTimer = window.setTimeout(() => {
        a.erupt = 1;
        loopRef.current.painted = false;
        wake();
      }, Math.round(REDUCED_FADE_MS * 0.45));
      doneTimer = window.setTimeout(() => {
        setReducedFading(false);
        fireEruptedOnce();
      }, REDUCED_FADE_MS);
    } else {
      a.erupt = 0;
      wake();
      // Ensures SVG fallback (or mid-eruption WebGL context loss) finishes right at 1.8 s
      doneTimer = window.setTimeout(() => {
        if (!sceneRef.current || !loopRef.current.announcedReady) {
          fireEruptedOnce();
        }
      }, Math.round(ERUPT_DURATION_S * 1000));
    }

    return () => {
      window.clearTimeout(safetyTimer);
      window.clearTimeout(midTimer);
      window.clearTimeout(doneTimer);
    };
  }, [erupting, fireEruptedOnce, wake]);

  const copy = COPY[variant];

  return (
    <div
      ref={rootRef}
      role={embedded ? undefined : "region"}
      aria-labelledby={embedded ? undefined : titleId}
      className={s.stage}
      data-dark={isDark || undefined}
      data-embedded={embedded || undefined}
      data-erupting={erupting || undefined}
      data-reduced-fade={reducedFading || undefined}
    >
      {/* Inline SVG + CSS painting of the same scene: always shown while loading,
          without WebGL, or after context loss — never a blank box. */}
      <div className={s.backdrop} aria-hidden="true">
        <FallbackSeaPainting isDark={isDark} erupting={erupting} />
      </div>

      {/* Live WebGL sea host */}
      <div
        ref={hostRef}
        aria-hidden="true"
        data-ready={ready || undefined}
        className={s.webglHost}
      />

      {/* Reduced-motion gentle cross-fade mist veil */}
      <div aria-hidden="true" className={s.fadeVeil} />

      {/* Wanted Poster / weathered parchment paper card over the open sky */}
      <div className={s.overlay}>
        <div className={`op-pinned-poster ${s.copy}`}>
          <div className={s.copyInner}>
            {embedded ? <h3 id={titleId}>{copy.heading}</h3> : <h2 id={titleId}>{copy.heading}</h2>}
            <p>{copy.line}</p>
            <button
              type="button"
              disabled={erupting}
              onClick={onAction}
              className={`rubber-pill ${s.action} ${variant === "waiting" ? s.actionWaiting : s.actionPrimary}`}
            >
              {variant === "waiting" ? (
                <LayoutGrid aria-hidden="true" />
              ) : (
                <PenLine aria-hidden="true" />
              )}
              {copy.button}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

/**
 * Hand-crafted inline SVG fallback of the exact same scene: sky dome & sun/eclipse,
 * open sea, slow spiralling whirlpool with deep glow, bobbing oak barrel of blank
 * rolled notes with a small wooden sign, rising bubbles, and erupting pillar.
 */
function FallbackSeaPainting({
  isDark,
  erupting,
}: {
  isDark: boolean;
  erupting: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg
      className={s.svgScene}
      viewBox="0 0 1200 720"
      preserveAspectRatio="xMidYMid slice"
      focusable="false"
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
          {isDark ? (
            <>
              <stop offset="0%" stopColor="#08061c" />
              <stop offset="56%" stopColor="#231450" />
              <stop offset="100%" stopColor="#6b3f86" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#1259b8" />
              <stop offset="58%" stopColor="#4a9fe2" />
              <stop offset="100%" stopColor="#a6d6ea" />
            </>
          )}
        </linearGradient>

        <linearGradient id={`${uid}-sea`} x1="0" y1="0" x2="0" y2="1">
          {isDark ? (
            <>
              <stop offset="0%" stopColor="#262c6e" />
              <stop offset="32%" stopColor="#141b4e" />
              <stop offset="100%" stopColor="#060a26" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#3ca6b8" />
              <stop offset="30%" stopColor="#117c98" />
              <stop offset="100%" stopColor="#034a72" />
            </>
          )}
        </linearGradient>

        <radialGradient id={`${uid}-sunGlow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={isDark ? "#ffb866" : "#fff4d2"} stopOpacity="0.85" />
          <stop offset="45%" stopColor={isDark ? "#9954c4" : "#ffe6a8"} stopOpacity="0.28" />
          <stop offset="100%" stopColor={isDark ? "#231450" : "#4a9fe2"} stopOpacity="0" />
        </radialGradient>

        <radialGradient id={`${uid}-deepGlow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={isDark ? "#7ea4ff" : "#4cf0fa"} stopOpacity="0.72" />
          <stop offset="42%" stopColor={isDark ? "#4a33b5" : "#159ec0"} stopOpacity="0.34" />
          <stop offset="100%" stopColor={isDark ? "#060a26" : "#034a72"} stopOpacity="0" />
        </radialGradient>

        <linearGradient id={`${uid}-pillar`} x1="0" y1="0" x2="1" y2="0">
          {isDark ? (
            <>
              <stop offset="0%" stopColor="#6a76eb" stopOpacity="0.82" />
              <stop offset="28%" stopColor="#293d9e" stopOpacity="0.94" />
              <stop offset="54%" stopColor="#687ef5" stopOpacity="0.92" />
              <stop offset="82%" stopColor="#1c2778" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#8292ff" stopOpacity="0.78" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#d4f4fb" stopOpacity="0.86" />
              <stop offset="26%" stopColor="#157ea0" stopOpacity="0.94" />
              <stop offset="52%" stopColor="#5cc5d8" stopOpacity="0.92" />
              <stop offset="78%" stopColor="#0b5d82" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#dcf7fd" stopOpacity="0.82" />
            </>
          )}
        </linearGradient>
      </defs>

      {/* Sky */}
      <rect width="1200" height="275" fill={`url(#${uid}-sky)`} />

      {/* Night stars */}
      {isDark && (
        <g fill="#dce6ff" opacity="0.75">
          <circle cx="148" cy="54" r="1.7" />
          <circle cx="290" cy="92" r="1.3" />
          <circle cx="430" cy="44" r="1.8" />
          <circle cx="775" cy="58" r="1.5" />
          <circle cx="912" cy="40" r="1.9" />
          <circle cx="1040" cy="86" r="1.4" />
          <circle cx="1118" cy="50" r="1.6" />
          <circle cx="215" cy="138" r="1.2" />
          <circle cx="980" cy="128" r="1.3" />
        </g>
      )}

      {/* Sun or eclipsed sun on the horizon-right matching atmosphere.ts */}
      <circle cx="885" cy="178" r="105" fill={`url(#${uid}-sunGlow)`} />
      {isDark ? (
        <g>
          <circle cx="885" cy="178" r="24" fill="#ffbf6e" opacity="0.92" />
          <circle cx="885" cy="178" r="20.5" fill="#090517" />
        </g>
      ) : (
        <circle cx="885" cy="178" r="21" fill="#fff7dd" opacity="0.95" />
      )}

      {/* Cumulus cloud banks along the horizon */}
      <g fill={isDark ? "#6c4b97" : "#f2faff"} opacity={isDark ? "0.42" : "0.78"}>
        <path d="M-20 272 Q70 218 165 242 Q235 202 325 236 Q395 224 445 272 Z" />
        <path d="M760 272 Q835 215 925 236 Q1010 194 1110 232 Q1170 218 1225 272 Z" />
      </g>

      {/* Open Sea */}
      <rect y="266" width="1200" height="454" fill={`url(#${uid}-sea)`} />
      {/* Horizon shimmer */}
      <rect
        y="264"
        width="1200"
        height="8"
        fill={isDark ? "#9e6bb5" : "#d9f3fa"}
        opacity="0.45"
      />
      {/* Gentle distant swells */}
      <g
        fill="none"
        stroke={isDark ? "#4e5da8" : "#7ad4e2"}
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.28"
      >
        <path d="M80 345 Q170 336 260 345" />
        <path d="M870 335 Q980 326 1090 336" />
        <path d="M160 415 Q260 404 355 416" />
        <path d="M865 445 Q960 434 1060 446" />
      </g>

      {/* Whirlpool + faint deep glow below it */}
      <g className={s.svgWhirlpool}>
        <ellipse
          cx="600"
          cy="522"
          rx="235"
          ry="82"
          fill={`url(#${uid}-deepGlow)`}
          className={s.svgDeepGlow}
        />
        <g
          fill="none"
          stroke={isDark ? "#8b98f2" : "#dbf7fc"}
          strokeLinecap="round"
          className={s.svgSpiralRings}
        >
          <path
            d="M368 518 C402 456, 770 448, 832 516 C862 566, 488 614, 412 548"
            strokeWidth="5"
            opacity="0.48"
          />
          <path
            d="M440 520 C468 474, 728 472, 760 520 C776 558, 520 584, 474 538"
            strokeWidth="4.2"
            opacity="0.62"
          />
          <path
            d="M502 522 C522 492, 680 492, 696 522 C704 546, 558 560, 530 532"
            strokeWidth="3.5"
            opacity="0.72"
          />
          <ellipse cx="600" cy="524" rx="44" ry="15" strokeWidth="2.5" opacity="0.55" />
        </g>
      </g>

      {/* Rising bubbles hinting at what is coming */}
      <g
        className={s.svgBubbles}
        fill={isDark ? "#9cb6ff" : "#dcfcff"}
        stroke={isDark ? "#d9e3ff" : "#ffffff"}
        strokeWidth="1.5"
      >
        <circle cx="556" cy="492" r="6" fillOpacity="0.28" className={s.svgBubble1} />
        <circle cx="628" cy="474" r="4.5" fillOpacity="0.32" className={s.svgBubble2} />
        <circle cx="585" cy="452" r="7.5" fillOpacity="0.24" className={s.svgBubble3} />
        <circle cx="648" cy="508" r="5" fillOpacity="0.3" className={s.svgBubble1} />
        <circle cx="534" cy="518" r="4" fillOpacity="0.28" className={s.svgBubble2} />
      </g>

      {/* Wooden barrel of blank rolled paper notes + small wooden sign */}
      <g className={s.svgBarrelGroup}>
        {/* Water ring around barrel */}
        <ellipse
          cx="738"
          cy="558"
          rx="52"
          ry="14"
          fill="none"
          stroke={isDark ? "#8796ec" : "#d8f6fc"}
          strokeWidth="2.5"
          opacity="0.6"
        />

        <g transform="translate(738 518) rotate(-8)">
          {/* Small wooden sign post & plank */}
          <rect x="20" y="-68" width="7" height="62" rx="3" fill="#8f5326" stroke="#261106" strokeWidth="2" />
          <g transform="translate(24 -64) rotate(6)">
            <rect
              x="-24"
              y="-14"
              width="52"
              height="26"
              rx="4"
              fill="#a86834"
              stroke="#2b1306"
              strokeWidth="2.4"
            />
            <rect x="-15" y="-6" width="16" height="12" rx="2" fill="#f9efd9" stroke="#2b1306" strokeWidth="1.4" />
            <path d="M8 6 Q12 -1 9 -6 M16 6 Q20 -1 17 -6" fill="none" stroke="#f9efd9" strokeWidth="2.2" strokeLinecap="round" />
          </g>

          {/* Blank rolled paper notes poking out of the open barrel */}
          <g stroke="#4a3118" strokeWidth="1.6">
            <rect x="-22" y="-44" width="11" height="32" rx="4" transform="rotate(-18 -16 -28)" fill="#fbf3df" />
            <rect x="-11" y="-49" width="11" height="35" rx="4" transform="rotate(-6 -5 -32)" fill="#fffaf0" />
            <rect x="0" y="-48" width="11" height="34" rx="4" transform="rotate(7 5 -31)" fill="#f5e9ce" />
            <rect x="10" y="-43" width="11" height="31" rx="4" transform="rotate(19 15 -27)" fill="#fcf6e8" />
          </g>

          {/* Oak barrel body */}
          <path
            d="M-30 -24 C-42 -4, -40 24, -28 40 L28 40 C40 24, 42 -4, 30 -24 Z"
            fill="#945628"
            stroke="#241006"
            strokeWidth="2.8"
          />
          {/* Stave lines */}
          <path
            d="M-14 -24 C-20 0, -18 24, -12 40 M0 -24 L0 40 M14 -24 C20 0, 18 24, 12 40"
            fill="none"
            stroke="#3a1b0a"
            strokeWidth="1.8"
            opacity="0.65"
          />
          {/* Open dark rim */}
          <ellipse cx="0" cy="-24" rx="30" ry="8" fill="#3a1f0f" stroke="#241006" strokeWidth="2.4" />
          {/* Iron hoops */}
          <path d="M-35 -6 Q0 3 35 -6" fill="none" stroke="#2b2a3e" strokeWidth="6.5" strokeLinecap="round" />
          <path d="M-35 20 Q0 29 35 20" fill="none" stroke="#2b2a3e" strokeWidth="6.5" strokeLinecap="round" />
        </g>
      </g>

      {/* Fallback Knock-Up Stream eruption pillar & scattered notes */}
      <g className={s.svgEruption} data-active={erupting || undefined}>
        <path
          d="M476 544 C518 446, 536 310, 536 168 C536 86, 512 28, 466 -12 L734 -12 C688 28, 664 86, 664 168 C664 310, 682 446, 724 544 Z"
          fill={`url(#${uid}-pillar)`}
        />
        {/* Rising foam ribbons along the pillar */}
        <g
          fill="none"
          stroke={isDark ? "#9faaf9" : "#e8fbff"}
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.72"
        >
          <path d="M556 520 Q595 380 568 230 Q548 110 584 8" />
          <path d="M640 520 Q602 360 632 210 Q652 100 618 14" />
        </g>
        {/* Base splash ring */}
        <ellipse
          cx="600"
          cy="534"
          rx="156"
          ry="34"
          fill="none"
          stroke={isDark ? "#9ba8ff" : "#e8fbff"}
          strokeWidth="8"
          opacity="0.75"
        />
        {/* Scattered blank rolled notes flying upward */}
        <g className={s.svgScatteredNotes} fill="#fcf5e4" stroke="#3c2614" strokeWidth="1.6">
          <rect x="492" y="290" width="12" height="34" rx="4" transform="rotate(-32 498 307)" />
          <rect x="698" y="250" width="12" height="34" rx="4" transform="rotate(28 704 267)" />
          <rect x="520" y="160" width="11" height="30" rx="4" transform="rotate(42 525 175)" />
          <rect x="668" y="128" width="11" height="30" rx="4" transform="rotate(-38 673 143)" />
          <rect x="590" y="72" width="10" height="28" rx="4" transform="rotate(18 595 86)" />
        </g>
      </g>
    </svg>
  );
}
