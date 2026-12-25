"use client";

import { calm, stageMargin } from "@/lib/calm";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { getAmbientFrameIntervalMs } from "@/lib/perfProfile";
import {
  ABOVE,
  BELOW,
  REACH,
  facesReader,
  landingIndex,
  layoutHelix,
  noteTransform,
  pixelsPerNote,
  poseAt,
  resist,
  type HelixView,
} from "./commentHelix";
import type { PortfolioComment } from "./commentsData";
import type { CommentsSea, SeaPaper } from "./commentsSeaScene";
import s from "./Comments.module.css";

export interface CommentStreamHandle {
  step: (dir: 1 | -1) => void;
  goTo: (index: number) => void;
}

const LAUNCH_S = 1.15;
const SURGE_S = 1.5;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Notes climbing the Knock-Up Stream. Only the few that face the reader are page
 * elements; the scene draws the rest as plain paper, so thousands cost no more
 * than a dozen. Without WebGL the notes still move over the section's CSS sea.
 */
export const CommentStream = memo(function CommentStream({
  comments,
  index,
  onIndex,
  launchId,
  isDark,
  frameRef,
  handleRef,
  renderNote,
}: {
  comments: PortfolioComment[];
  /** Front note. The stream reports changes; use the handle to move it. */
  index: number;
  onIndex: (index: number) => void;
  /** A new comment to send up out of the water. */
  launchId: string | null;
  isDark: boolean;
  /** Empty layout element the front note is centred in. */
  frameRef: RefObject<HTMLElement | null>;
  handleRef: RefObject<CommentStreamHandle | null>;
  renderNote: (comment: PortfolioComment, front: boolean, size: { w: number; h: number }) => ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const notes = useRef(new Map<string, HTMLElement>());
  const [size, setSize] = useState({ w: 320, h: 360 });
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);

  const orderMap = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < comments.length; i++) map.set(comments[i].id, i);
    return map;
  }, [comments]);

  const live = useRef({ comments, orderMap, isDark, onIndex });
  live.current = { comments, orderMap, isDark, onIndex };
  const view = useRef<HelixView | null>(null);
  const sea = useRef<CommentsSea | null>(null);
  const papersBuf = useRef<SeaPaper[]>([]);
  const move = useRef({
    cursor: 0,
    velocity: 0,
    target: 0,
    mode: "rest" as "rest" | "drag" | "spring",
    shown: 0,
    time: 12,
    surge: 0,
    launch: null as { id: string; t: number } | null,
  });
  const loop = useRef({
    raf: 0,
    lastDraw: 0,
    visible: true,
    painted: false,
    announcedReady: false,
    wasMoving: false,
    lastDark: isDark,
  });
  const still = useRef<MediaQueryList | null>(null);

  const poseOf = useCallback((i: number) => {
    const m = move.current;
    const rel = i - m.cursor;
    let out = 1;
    let drop = 0;
    if (m.launch && live.current.comments[i]?.id === m.launch.id) {
      // Bursts out of the column toward the reader, then settles back
      const t = clamp((m.launch.t - 0.2) / (LAUNCH_S - 0.2), 0, 1) - 1;
      out = Math.max(0.05, 1 + 2.1 * t * t * t + 1.1 * t * t);
      drop = (1 - out) * 1.6;
    }
    const bob = Math.sin(m.time * 1.15 + i * 2.1) * 0.06;
    const pose = poseAt(rel, view.current!, bob, out);
    pose.y -= drop;
    return { pose, rel, out };
  }, []);

  const shadeEls = useRef(new Map<string, HTMLSpanElement>());
  const lastPaint = useRef(
    new Map<string, { vis: string; tr: string; z: string; op: string; sh: string }>()
  );

  /** Lays every note element where the helix puts it (cached writes, zero inherited CSS var churn). */
  const place = useCallback(() => {
    const v = view.current;
    if (!v) return;
    const order = live.current.orderMap;
    const cache = lastPaint.current;
    const shades = shadeEls.current;
    notes.current.forEach((el, id) => {
      const i = order.get(id);
      if (i === undefined) return;
      const { pose, rel, out } = poseOf(i);
      const seen = rel > -BELOW && facesReader(pose);
      let prev = cache.get(id);
      if (!prev) {
        prev = { vis: "", tr: "", z: "", op: "", sh: "" };
        cache.set(id, prev);
      }
      if (!seen) {
        if (prev.vis !== "hidden") {
          el.style.visibility = "hidden";
          prev.vis = "hidden";
        }
        return;
      }
      if (prev.vis !== "visible") {
        el.style.visibility = "visible";
        prev.vis = "visible";
      }
      const tr = noteTransform(pose, v);
      if (tr !== prev.tr) {
        el.style.transform = tr;
        prev.tr = tr;
      }
      const z = String(200 + Math.round(pose.z * 10));
      if (z !== prev.z) {
        el.style.zIndex = z;
        prev.z = z;
      }
      const op = out < 1 ? String(clamp((out - 0.36) / 0.2, 0, 1)) : "";
      if (op !== prev.op) {
        el.style.opacity = op;
        prev.op = op;
      }
      const sh = Math.min(0.3, Math.abs(pose.yaw) * 0.2).toFixed(2);
      if (sh !== prev.sh) {
        const shadeEl = shades.get(id);
        if (shadeEl) shadeEl.style.opacity = sh;
        prev.sh = sh;
      }
    });
  }, [poseOf]);

  const report = useCallback((to: number) => {
    const m = move.current;
    const next = clamp(to, 0, Math.max(0, live.current.comments.length - 1));
    if (next === m.shown) return;
    m.shown = next;
    live.current.onIndex(next);
  }, []);

  const tick = useCallback(
    (now: number) => {
      const l = loop.current;
      const m = move.current;
      l.raf = 0;
      if ((!l.visible && (l.painted || !sea.current)) || document.hidden || !view.current) return;

      const calm = Boolean(still.current?.matches);
      const moving = m.mode !== "rest" || Boolean(m.launch);
      if (moving !== l.wasMoving) {
        l.wasMoving = moving;
        rootRef.current?.toggleAttribute("data-moving", moving);
      }

      const interactive = moving || m.surge > 0.001 || !l.painted || l.lastDark !== live.current.isDark;
      const ambientInterval = interactive ? 0 : getAmbientFrameIntervalMs();
      if (ambientInterval > 0 && now - l.lastDraw < ambientInterval) {
        const flowing = sea.current && (!calm || !l.painted);
        if (flowing || moving) l.raf = requestAnimationFrame(tick);
        return;
      }

      const dt = clamp((now - l.lastDraw) / 1000, 0.001, ambientInterval > 0 ? 0.06 : 0.045);
      l.lastDraw = now;
      l.lastDark = live.current.isDark;
      if (!calm) m.time += dt;

      if (m.mode === "spring") {
        if (calm) {
          m.cursor = m.target;
          m.velocity = 0;
        }
        const steps = Math.ceil(dt / 0.004);
        const h = dt / steps;
        for (let i = 0; i < steps; i++) {
          m.velocity += (-120 * (m.cursor - m.target) - 21 * m.velocity) * h;
          m.cursor += m.velocity * h;
        }
        if (Math.abs(m.cursor - m.target) < 0.0015 && Math.abs(m.velocity) < 0.02) {
          m.cursor = m.target;
          m.velocity = 0;
          m.mode = "rest";
        }
        report(m.target);
      }
      if (m.launch && (m.launch.t += dt) > LAUNCH_S) m.launch = null;
      m.surge = Math.max(0, m.surge - dt / SURGE_S);

      place();
      if (sea.current) {
        const papers = papersBuf.current;
        const list = live.current.comments;
        const from = Math.max(0, Math.ceil(m.cursor - BELOW));
        const to = Math.min(list.length - 1, Math.floor(m.cursor + ABOVE));
        let count = 0;
        for (let i = from; i <= to; i++) {
          const pose = poseOf(i).pose;
          const accent = list[i].accentHex;
          if (count < papers.length) {
            papers[count].pose = pose;
            papers[count].accent = accent;
          } else {
            papers.push({ pose, accent });
          }
          count++;
        }
        papers.length = count;
        l.painted = sea.current.draw({
          dt,
          time: m.time,
          still: calm,
          dark: live.current.isDark,
          surge: m.surge,
          papers,
        });
        if (l.painted && !l.announcedReady) {
          l.announcedReady = true;
          setReady(true);
        }
      }
      // Water never rests, but a still scene draws only when something changes
      const flowing = sea.current && (!calm || !l.painted);
      if (flowing || m.mode !== "rest" || m.launch) l.raf = requestAnimationFrame(tick);
    },
    [place, poseOf, report]
  );

  const wake = useCallback(() => {
    const l = loop.current;
    if (l.raf || (!l.visible && (l.painted || !sea.current)) || document.hidden) return;
    l.lastDraw = performance.now();
    l.raf = requestAnimationFrame(tick);
  }, [tick]);

  const goTo = useCallback(
    (to: number) => {
      const m = move.current;
      m.target = clamp(to, 0, Math.max(0, live.current.comments.length - 1));
      // Long jumps skip the middle instead of whirling past hundreds of notes
      const far = m.target - m.cursor;
      if (Math.abs(far) > 9) m.cursor = m.target - Math.sign(far) * 6;
      m.mode = "spring";
      report(m.target);
      wake();
    },
    [report, wake]
  );

  useEffect(() => {
    handleRef.current = { goTo, step: (dir) => goTo(move.current.target + dir) };
    return () => {
      handleRef.current = null;
    };
  }, [goTo, handleRef]);

  /* ---- Size and visibility ---- */
  // Not a layout effect: `frame` comes later in the page, so its ref is not set yet
  useEffect(() => {
    const root = rootRef.current;
    const frame = frameRef.current;
    if (!root || !frame) return;
    const l = loop.current;
    still.current = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = still.current;
    const layout = () => {
      const a = root.getBoundingClientRect();
      const b = frame.getBoundingClientRect();
      if (!a.width || !a.height) return;
      const v = layoutHelix(a.width, a.height, {
        left: b.left - a.left,
        top: b.top - a.top,
        width: b.width,
        height: b.height,
      });
      view.current = v;
      setSize((was) => (was.w === v.noteW && was.h === v.noteH ? was : { w: v.noteW, h: v.noteH }));
      sea.current?.resize(v);
      l.painted = false;
      place();
      wake();
    };
    layout();
    const resize = new ResizeObserver(layout);
    resize.observe(root);
    resize.observe(frame);
    const seen = new IntersectionObserver((entries) => {
      const entry = entries.at(-1);
      l.visible = Boolean(entry?.isIntersecting);
      wake();
    });
    seen.observe(root);
    const approach = new IntersectionObserver((entries) => setNear(Boolean(entries.at(-1)?.isIntersecting)), {
      rootMargin: stageMargin(getAmbientFrameIntervalMs() > 0),
    });
    approach.observe(root);
    document.addEventListener("visibilitychange", wake);
    motion.addEventListener("change", wake);
    return () => {
      cancelAnimationFrame(l.raf);
      l.raf = 0;
      resize.disconnect();
      seen.disconnect();
      approach.disconnect();
      document.removeEventListener("visibilitychange", wake);
      motion.removeEventListener("change", wake);
    };
  }, [frameRef, place, wake]);

  /* ---- The sea: loaded when close, freed when far ---- */
  useEffect(() => {
    const host = hostRef.current;
    if (!near || !host) return;
    let cancelled = false;
    Promise.all([import("./commentsSeaScene"), calm()])
      .then(([{ mountCommentsSea }]) => {
        if (cancelled || !view.current) return;
        sea.current = mountCommentsSea(host, {
          dark: live.current.isDark,
          wide: view.current.width >= 1024,
          onLost: () => {
            loop.current.announcedReady = false;
            setReady(false);
          },
          onRestored: () => {
            loop.current.painted = false;
            loop.current.announcedReady = false;
            wake();
          },
        });
        sea.current?.resize(view.current);
        loop.current.painted = false;
        loop.current.announcedReady = false;
        wake();
      })
      .catch((error) => {
        console.error("Comments sea failed to start", error);
        sea.current = null;
        host.replaceChildren();
      });
    return () => {
      cancelled = true;
      sea.current?.dispose();
      sea.current = null;
      loop.current.announcedReady = false;
      setReady(false);
    };
  }, [near, wake]);

  useEffect(wake, [isDark, wake]);

  /* ---- Comments added, removed or loaded: stay on the note being read ---- */
  const reading = useRef<string | null>(null);
  const launched = useRef<string | null>(null);
  useLayoutEffect(() => {
    const m = move.current;
    const last = Math.max(0, comments.length - 1);
    const at = comments.findIndex((c) => c.id === reading.current);
    if (at >= 0 && at !== m.target) {
      m.cursor += at - m.target;
      m.target = at;
    }
    if (m.target > last) goTo(last);
    if (launchId && launchId !== launched.current) {
      const to = comments.findIndex((c) => c.id === launchId);
      if (to >= 0) {
        launched.current = launchId;
        if (!still.current?.matches) {
          m.launch = { id: launchId, t: 0 };
          m.surge = 1;
        }
        goTo(to);
      }
    }
    report(m.target);
    wake();
    // Only a change to the list itself should re-anchor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comments, launchId]);

  useLayoutEffect(() => {
    reading.current = comments[index]?.id ?? null;
    place();
  }, [comments, index, size, place]);

  /* ---- Pointer: sideways spins the stream, vertical scrolls the page ---- */
  const drag = useRef({ id: -1, x: 0, y: 0, from: 0, start: 0, moved: false, lastX: 0, lastT: 0, v: 0 });
  const onPointerDown = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    Object.assign(d, {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      start: move.current.target,
      moved: false,
      lastX: e.clientX,
      lastT: e.timeStamp,
      v: 0,
    });
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const m = move.current;
    if (e.pointerId !== d.id || !view.current) return;
    if (!d.moved) {
      const dx = Math.abs(e.clientX - d.x);
      const dy = Math.abs(e.clientY - d.y);
      if (Math.hypot(dx, dy) < 8) return;
      if (e.pointerType !== "mouse" && dy > dx) {
        d.id = -1;
        return;
      }
      d.moved = true;
      d.x = e.clientX;
      d.from = m.cursor;
      m.mode = "drag";
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.dataset.dragging = "";
    }
    const per = pixelsPerNote(view.current);
    const dt = Math.max(1, e.timeStamp - d.lastT) / 1000;
    d.v += (-(e.clientX - d.lastX) / per / dt - d.v) * 0.5;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    m.cursor = resist(d.from - (e.clientX - d.x) / per, comments.length);
    m.target = clamp(Math.round(m.cursor), 0, Math.max(0, comments.length - 1));
    report(m.target);
    wake();
  };
  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (e.pointerId !== d.id) return;
    d.id = -1;
    if (!d.moved) return;
    delete e.currentTarget.dataset.dragging;
    const m = move.current;
    const resting = e.type !== "pointerup" || e.timeStamp - d.lastT > 90;
    m.velocity = resting ? 0 : clamp(d.v, -14, 14);
    goTo(landingIndex(m.cursor, m.velocity, d.start, comments.length));
  };

  const wheel = useRef(0);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.3 || !view.current) return;
      e.preventDefault();
      const m = move.current;
      const count = live.current.comments.length;
      m.mode = "drag";
      m.velocity = 0;
      m.cursor = resist(m.cursor + clamp(e.deltaX / pixelsPerNote(view.current), -0.5, 0.5), count);
      m.target = clamp(Math.round(m.cursor), 0, Math.max(0, count - 1));
      report(m.target);
      wake();
      window.clearTimeout(wheel.current);
      wheel.current = window.setTimeout(() => goTo(m.target), 120);
    };
    root.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      root.removeEventListener("wheel", onWheel);
      window.clearTimeout(wheel.current);
    };
  }, [goTo, report, wake]);

  const first = Math.max(0, index - REACH);
  return (
    <div
      ref={rootRef}
      className={s.stream}
      style={{ "--note-w": `${size.w}px`, "--note-h": `${size.h}px` } as CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onClickCapture={(e) => {
        // Letting go of a drag over a button is not a click
        if (!drag.current.moved) return;
        drag.current.moved = false;
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <div ref={hostRef} aria-hidden="true" data-ready={ready || undefined} className={s.sea} />
      {comments.slice(first, index + REACH + 1).map((comment, k) => {
        const i = first + k;
        const front = i === index;
        return (
          <div
            key={comment.id}
            ref={(el) => {
              if (el) notes.current.set(comment.id, el);
              else {
                notes.current.delete(comment.id);
                lastPaint.current.delete(comment.id);
              }
            }}
            aria-hidden={!front}
            data-front={front || undefined}
            className={s.slot}
            onClick={front ? undefined : () => goTo(i)}
          >
            {renderNote(comment, front, size)}
            <span
              aria-hidden="true"
              className={s.shade}
              ref={(el) => {
                if (el) shadeEls.current.set(comment.id, el);
                else shadeEls.current.delete(comment.id);
              }}
            />
          </div>
        );
      })}
    </div>
  );
});
