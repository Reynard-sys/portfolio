"use client";

import { calm } from "@/lib/calm";
import { useStage } from "@/lib/stages";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { flushSync } from "react-dom";
import { LockKeyhole, LockKeyholeOpen, Maximize2, Minimize2 } from "lucide-react";
import { getAmbientFrameIntervalMs } from "@/lib/perfProfile";
import type { PortfolioCertificate } from "./portfolioData";
import type { ChestScene, VaultState } from "./treasureChestScene";
import {
  easeInOut,
  easeInOutInverse,
  layoutVault,
  span01,
  type Slot,
} from "./treasureVaultLayout";
import { Warrant } from "./Warrant";
import { WarrantReader } from "./WarrantReader";
import s from "./TreasureVault.module.css";

/** Warrants pinned inside the lid; the rest wait in the gold. */
const ON_LID = 4;
const LID_UP = 1.15;
const LID_DOWN = 0.78;
const DIVE_IN = 0.95;
const DIVE_OUT = 0.78;
const LEANS = [-0.7, 0.9, -0.5, 0.6, -0.9, 0.5, 0.8, -0.6, 0.7];

const approach = (from: number, to: number, step: number) =>
  from < to ? Math.min(to, from + step) : Math.max(to, from - step);

const DEEP_Z_FRONT: CSSProperties = { zIndex: 2 };
const DEEP_Z_BACK: CSSProperties = { zIndex: 1 };

interface WarrantTileProps {
  cert: PortfolioCertificate;
  index: number;
  onPage: boolean;
  armamentOn: boolean;
  observationOn: boolean;
  onTileHover: (cert: PortfolioCertificate, over: boolean) => void;
  onTilePick: (index: number, onPage: boolean, el: HTMLElement) => void;
}

const WarrantTile = memo(function WarrantTile({
  cert,
  index,
  onPage,
  armamentOn,
  observationOn,
  onTileHover,
  onTilePick,
}: WarrantTileProps) {
  const handleHover = useCallback(
    (over: boolean) => onTileHover(cert, over),
    [cert, onTileHover]
  );
  const handlePick = useCallback(
    (el: HTMLElement) => onTilePick(index, onPage, el),
    [index, onPage, onTilePick]
  );
  return (
    <li style={onPage ? undefined : index < ON_LID ? DEEP_Z_FRONT : DEEP_Z_BACK}>
      <Warrant
        cert={cert}
        armamentOn={armamentOn}
        observationOn={observationOn}
        onHover={handleHover}
        onPick={handlePick}
      />
    </li>
  );
});

/** Everything the frame loop touches. Lives outside React. */
interface Rig extends VaultState {
  scene: ChestScene | null;
  lidTo: 0 | 1;
  diveTo: 0 | 1;
  /** A finger is pulling the full-screen view closed. */
  held: boolean;
  turning: boolean;
  yawV: number;
  peekTo: 0 | 1;
  raf: number;
  last: number;
  lastDraw: number;
  slots: Slot[];
  sources: Slot[];
  /** Waiting to be seen before the first opening. */
  waiting: boolean;
  /** Asked for the full view before the lid was all the way up. */
  diveNext: boolean;
  /** Scene reported settling physics/coins on last frame. */
  settling: boolean;
}

/** Tries at bringing a lost 3D chest back before the still picture stays. */
const MAX_REBUILDS = 5;

/**
 * The certificates, kept in a 3D chest. Four hang inside the raised lid. The
 * lid shuts to hide them, or the camera dives in until the chest fills the
 * screen with every warrant laid on the gold.
 */
export function TreasureVault({
  certs,
  isDark,
  armamentOn,
  observationOn,
  onHoverReadout,
  onPicked,
}: {
  certs: PortfolioCertificate[];
  isDark: boolean;
  armamentOn: boolean;
  observationOn: boolean;
  onHoverReadout?: (text: string) => void;
  onPicked?: (el: HTMLElement) => void;
}) {
  const [open, setOpen] = useState(true);
  const [deep, setDeep] = useState(false);
  const [ready, setReady] = useState(false);
  const [reading, setReading] = useState<number | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const { near, settled } = useStage(stageRef);
  const hostRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const deepRef = useRef<HTMLDialogElement>(null);
  const deepHostRef = useRef<HTMLDivElement>(null);
  const bedRef = useRef<HTMLUListElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const allRef = useRef<HTMLButtonElement>(null);

  const rig = useRef<Rig>({
    scene: null, lid: 1, lidTo: 1, dive: 0, diveTo: 0, held: false,
    yaw: 0, yawV: 0, turning: false, peek: 0, peekTo: 0, raf: 0, last: 0, lastDraw: 0,
    slots: [], sources: [], waiting: false, diveNext: false, settling: false,
  });
  const live = useRef({ isDark, deep, inView: true, hidden: false });
  live.current.isDark = isDark;

  // Cache prefers-reduced-motion outside rAF so we never query matchMedia per frame
  const reducedRef = useRef(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedRef.current = e.matches;
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  /* ---- Reading the page ---- */

  /** Hands the scene the places it has to line up with. */
  const measure = useCallback(() => {
    const { scene } = rig.current;
    const stage = stageRef.current;
    const slot = slotRef.current;
    const body = bodyRef.current;
    const host = live.current.deep ? deepHostRef.current : hostRef.current;
    if (!stage || !slot || !body || !host) return;
    const o = host.getBoundingClientRect();
    const rel = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
    };
    if (!o.width || !o.height) return;
    scene?.setFrame({
      w: Math.round(o.width),
      h: Math.round(o.height),
      board: rel(slot),
      stage: rel(stage),
      floorY: body.getBoundingClientRect().bottom - o.top,
    });
  }, []);

  /** Finds a resting place for every warrant, and where each one sets off. */
  const layDeep = useCallback(() => {
    const r = rig.current;
    const bed = bedRef.current;
    const slot = slotRef.current;
    if (!bed || !slot) return;
    const css = getComputedStyle(bed);
    const [t, right, b, l] = [css.paddingTop, css.paddingRight, css.paddingBottom, css.paddingLeft].map(parseFloat);
    const view = { w: bed.clientWidth - l - right, h: bed.clientHeight - t - b };
    r.slots = layoutVault(certs.length, view, parseFloat(css.columnGap) || 12).map((c) => ({
      ...c,
      x: c.x + l,
      y: c.y + t,
    }));
    const pinned = Array.from(
      boardRef.current?.querySelectorAll<HTMLElement>("[data-warrant]") ?? [],
      (el) => el.getBoundingClientRect()
    );
    const mouth = slot.getBoundingClientRect();
    r.sources = r.slots.map((to, i) => {
      const from = pinned[i];
      if (from) return { x: from.left, y: from.top, w: from.width, h: from.height };
      const w = to.w * 0.4;
      const h = to.h * 0.4;
      const along = (i - ON_LID + 0.5) / Math.max(1, r.slots.length - ON_LID);
      return {
        x: mouth.left + mouth.width * (0.12 + along * 0.76) - w / 2,
        y: mouth.bottom + 24,
        w,
        h,
      };
    });
    // Set final width/height once so dive animation uses pure GPU-composited FLIP transforms (zero reflow)
    const children = bed.children;
    for (let i = 0; i < children.length; i++) {
      const el = children[i] as HTMLElement;
      const to = r.slots[i];
      if (!to) continue;
      el.style.width = `${to.w}px`;
      el.style.height = `${to.h}px`;
    }
  }, [certs.length]);

  /* ---- Drawing ---- */

  const paintBoard = useCallback(() => {
    const r = rig.current;
    const board = boardRef.current;
    if (!board) return;
    const resting = r.lid === 1;
    // Flat on the page at rest, so its text is as crisp as any other
    const matrix = resting ? "none" : r.scene ? r.scene.boardMatrix() : "none";
    board.style.transform = matrix ?? "none";
    board.style.visibility = live.current.deep || r.lid === 0 || !matrix ? "hidden" : "";
    board.style.opacity = r.scene || resting ? "" : String(r.lid);
    board.style.pointerEvents = resting ? "" : "none";
    if (!resting && r.lid > 0) board.dataset.animating = "";
    else delete board.dataset.animating;
  }, []);

  const paintDeep = useCallback(() => {
    const r = rig.current;
    const dialog = deepRef.current;
    const bed = bedRef.current;
    if (!dialog || !bed) return;
    dialog.style.setProperty("--dive", r.dive.toFixed(4));
    const animating = r.dive > 0 && r.dive < 1;
    if (animating) dialog.dataset.animating = "";
    else delete dialog.dataset.animating;
    const n = r.slots.length;
    const children = bed.children;
    for (let i = 0; i < children.length; i++) {
      const el = children[i] as HTMLElement;
      const to = r.slots[i];
      const from = r.sources[i];
      if (!to || !from) continue;
      const e = easeInOut(span01(r.dive, i * 0.02, 1 - (n - 1 - i) * 0.016));
      const settled = e === 1;
      const lean = LEANS[i % LEANS.length] * e + (settled ? 0 : Math.sin(Math.PI * e) * (i % 2 ? 3.4 : -3.4));
      if (settled) {
        el.style.transform = `translate3d(${Math.round(to.x)}px, ${Math.round(to.y)}px, 0) rotate(${lean}deg)`;
      } else {
        const air = Math.sin(Math.PI * e);
        const x = from.x + (to.x - from.x) * e;
        const y = from.y + (to.y - from.y) * e - air * (26 + (i % 3) * 14);
        const sx = (from.w + (to.w - from.w) * e) / Math.max(1, to.w);
        const sy = (from.h + (to.h - from.h) * e) / Math.max(1, to.h);
        el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${lean}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      }
      el.style.opacity = i < ON_LID ? "" : String(span01(e, 0.04, 0.24));
    }
  }, []);

  /** The dive is over: hand the chest back to the page in the same frame. */
  const surface = useCallback(() => {
    live.current.deep = false;
    if (hostRef.current) rig.current.scene?.attach(hostRef.current);
    measure();
    flushSync(() => setDeep(false));
    allRef.current?.focus({ preventScroll: true });
  }, [measure]);

  const frame = useCallback(
    (now: number) => {
      const r = rig.current;
      r.raf = 0;
      // Pause completely when tab is hidden or stage is scrolled off-screen
      if (live.current.hidden || (!live.current.inView && !live.current.deep)) return;

      const interactive =
        r.turning || r.held || r.lid !== r.lidTo || r.dive !== r.diveTo;
      if (!interactive) {
        const minInterval = getAmbientFrameIntervalMs();
        if (minInterval > 0 && now - r.lastDraw < minInterval) {
          r.raf = requestAnimationFrame(frame);
          return;
        }
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - r.last) / 1000));
      r.last = now;
      r.lastDraw = now;
      const quick = reducedRef.current;

      const lidWas = r.lid;
      r.lid = quick ? r.lidTo : approach(r.lid, r.lidTo, dt / (r.lidTo ? LID_UP : LID_DOWN));
      if (!r.held) {
        r.dive = quick ? r.diveTo : approach(r.dive, r.diveTo, dt / (r.diveTo ? DIVE_IN : DIVE_OUT));
      }
      r.peek += (r.peekTo - r.peek) * (quick ? 1 : 1 - Math.exp(-11 * dt));
      if (Math.abs(r.peekTo - r.peek) < 0.004) r.peek = r.peekTo;

      if (!r.turning) {
        r.yaw += r.yawV * dt;
        r.yawV *= Math.exp(-3.2 * dt);
        if (Math.abs(r.yawV) < 0.02 || quick) r.yawV = 0;
        if (r.lid === 1) r.yaw = 0;
      }

      if (!quick && r.lidTo && lidWas < 0.34 && r.lid >= 0.34) r.scene?.toss();
      if (!quick && !r.lidTo && lidWas > 0 && r.lid === 0) r.scene?.thud();

      if (r.diveNext && r.lid === 1) {
        r.diveNext = false;
        setDeep(true);
      }

      const surfaced = live.current.deep && r.dive === 0 && r.diveTo === 0 && !r.held;
      if (surfaced) surface();
      r.settling = r.scene?.draw(r, quick ? 1 : dt) ?? false;
      paintBoard();
      if (live.current.deep) paintDeep();

      const moving =
        r.lid !== r.lidTo || r.peek !== r.peekTo || r.yawV !== 0 || (!r.held && r.dive !== r.diveTo);
      if ((moving || r.settling) && !r.raf) r.raf = requestAnimationFrame(frame);
    },
    [paintBoard, paintDeep, surface]
  );

  const wake = useCallback(() => {
    const r = rig.current;
    if (r.raf || live.current.hidden || (!live.current.inView && !live.current.deep)) return;
    r.last = performance.now() - 8;
    r.raf = requestAnimationFrame(frame);
  }, [frame]);

  // Pause rAF when tab becomes hidden; resume cleanly when visible again
  useEffect(() => {
    const onVisibility = () => {
      live.current.hidden = document.hidden;
      const r = rig.current;
      if (document.hidden) {
        if (r.raf) {
          cancelAnimationFrame(r.raf);
          r.raf = 0;
        }
      } else {
        const moving =
          r.lid !== r.lidTo || r.peek !== r.peekTo || r.yawV !== 0 || (!r.held && r.dive !== r.diveTo);
        if (moving || r.settling) wake();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [wake]);

  /* ---- What the visitor can do ---- */

  const swing = useCallback(
    (up: boolean) => {
      const r = rig.current;
      r.waiting = false;
      r.diveNext = false;
      r.lidTo = up ? 1 : 0;
      r.peekTo = 0;
      r.yawV = 0;
      // Turn back the short way, however often it was spun
      r.yaw = Math.atan2(Math.sin(r.yaw), Math.cos(r.yaw));
      if (!up) onHoverReadout?.("CHEST SEALED");
      setOpen(up);
      wake();
    },
    [onHoverReadout, wake]
  );

  const plunge = useCallback(() => {
    const r = rig.current;
    if (live.current.deep || !r.lidTo) return;
    if (r.lid < 1) r.diveNext = true;
    else setDeep(true);
  }, []);

  const rise = useCallback(() => {
    const slot = slotRef.current;
    if (!slot) return;
    // A rotated phone can leave the page somewhere else entirely
    const r = slot.getBoundingClientRect();
    if (r.bottom < 120 || r.top > innerHeight - 120) {
      slot.scrollIntoView({ block: "center", behavior: "instant" });
      measure();
      layDeep();
    }
    rig.current.diveTo = 0;
    wake();
  }, [layDeep, measure, wake]);

  /* ---- Full screen: same canvas, moved to the top layer ---- */
  useLayoutEffect(() => {
    const dialog = deepRef.current;
    const host = deepHostRef.current;
    if (!deep || !dialog || !host) return;
    const r = rig.current;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    dialog.showModal();
    dialog.focus({ preventScroll: true });
    live.current.deep = true;
    r.scene?.attach(host);
    r.dive = 0;
    r.diveTo = 1;
    measure();
    layDeep();
    r.scene?.draw(r, 0.001);
    paintDeep();
    paintBoard();
    wake();
    return () => {
      root.style.overflow = overflow;
      live.current.deep = false;
      dialog.close();
    };
  }, [deep, layDeep, measure, paintBoard, paintDeep, wake]);

  /* ---- The 3D scene, built ahead of the reader; pause rAF when off-screen ---- */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const viewIo = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries.at(-1)?.isIntersecting);
        live.current.inView = visible;
        const r = rig.current;
        if (!visible && !live.current.deep) {
          if (r.raf) {
            cancelAnimationFrame(r.raf);
            r.raf = 0;
          }
        } else if (visible) {
          const moving =
            r.lid !== r.lidTo || r.peek !== r.peekTo || r.yawV !== 0 || (!r.held && r.dive !== r.diveTo);
          if (moving || r.settling) wake();
        }
      },
      { rootMargin: "40px 0px" }
    );
    viewIo.observe(stage);
    return () => {
      viewIo.disconnect();
    };
  }, [wake]);

  const opened = useRef(false);
  const staged = near || deep;
  // Browsers take the 3D away when a phone sleeps or too many pages use it, so it is built again
  const [build, setBuild] = useState(0);
  const losses = useRef(0);
  useEffect(() => {
    const host = hostRef.current;
    const stage = stageRef.current;
    if (!staged || !host || !stage) return;
    const r = rig.current;
    let cancelled = false;
    let watch: IntersectionObserver | undefined;
    const drop = () => {
      r.scene?.dispose();
      r.scene = null;
      setReady(false);
      // Without 3D the page keeps its flat chest, in the same state
      r.lid = r.lidTo;
      paintBoard();
    };
    let retry = 0;
    const again = () => {
      if (document.hidden) document.addEventListener("visibilitychange", again, { once: true });
      else setBuild((n) => n + 1);
    };
    const lost = () => {
      watch?.disconnect();
      if (r.waiting) {
        r.waiting = false;
        r.lidTo = 1;
      }
      drop();
      settled();
      if (cancelled || losses.current >= MAX_REBUILDS) return;
      retry = window.setTimeout(again, 500 * 2 ** losses.current++);
    };
    Promise.all([import("./treasureChestScene"), calm()])
      .then(async ([{ createChestScene }]) => {
        if (cancelled) return;
        const scene = createChestScene({ dark: live.current.isDark, onLost: lost });
        if (!scene) return lost();
        r.scene = scene;
        scene.attach((live.current.deep && deepHostRef.current) || host);
        measure();
        // The flat chest stays up until the shaders are built
        await scene.warm();
        if (cancelled || r.scene !== scene) return;
        // The first arrival finds the chest shut, and sees it open
        const unseen = stage.getBoundingClientRect().top > innerHeight * 0.7;
        if (!opened.current && unseen && r.lidTo && !reducedRef.current) {
          r.waiting = true;
          r.lid = 0;
          r.lidTo = 0;
          watch = new IntersectionObserver(
            (entries) => {
              const entry = entries.at(-1);
              if (!entry?.isIntersecting) return;
              watch?.disconnect();
              if (r.waiting) swing(true);
            },
            { rootMargin: "-32% 0px -32% 0px" }
          );
          watch.observe(stage);
        }
        opened.current = true;
        setReady(true);
        settled();
        wake();
      })
      .catch((error) => {
        console.error("Treasure chest failed to start", error);
        settled();
      });
    const resize = new ResizeObserver(() => {
      measure();
      if (live.current.deep) layDeep();
      wake();
    });
    resize.observe(stage);
    return () => {
      cancelled = true;
      window.clearTimeout(retry);
      document.removeEventListener("visibilitychange", again);
      watch?.disconnect();
      resize.disconnect();
      cancelAnimationFrame(r.raf);
      r.raf = 0;
      if (r.waiting) {
        r.waiting = false;
        r.lidTo = 1;
      }
      drop();
    };
  }, [build, layDeep, measure, paintBoard, settled, staged, swing, wake]);

  useEffect(() => {
    if (!deep) return;
    const onResize = () => {
      measure();
      layDeep();
      wake();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [deep, layDeep, measure, wake]);

  useEffect(() => {
    rig.current.scene?.setDark(isDark);
    wake();
  }, [isDark, wake]);

  /* ---- Touching the chest itself (cached host rect avoids per-move DOM reads) ---- */
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !ready) return;
    const r = rig.current;
    let press: { id: number; x: number; y: number; yaw: number; moved: boolean; t: number } | null = null;
    let lastX = 0;
    let hover = 0;
    let hostRect: DOMRect | null = null;
    const invalidateRect = () => {
      hostRect = null;
    };
    const part = (e: PointerEvent) => {
      if (!hostRect) hostRect = host.getBoundingClientRect();
      return r.scene?.pick(e.clientX - hostRect.left, e.clientY - hostRect.top) ?? null;
    };
    const shut = () => r.lid === 0 && r.lidTo === 0;
    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary || (e.pointerType === "mouse" && e.button) || !part(e)) return;
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: r.yaw, moved: false, t: e.timeStamp };
      lastX = e.clientX;
      if (shut()) {
        r.peekTo = 1;
        r.yawV = 0;
        wake();
      }
    };
    const onMove = (e: PointerEvent) => {
      if (press?.id === e.pointerId) {
        const dx = e.clientX - press.x;
        if (!press.moved && Math.hypot(dx, e.clientY - press.y) > 8) {
          press.moved = true;
          if (shut()) {
            r.turning = true;
            host.setPointerCapture(e.pointerId);
            host.style.cursor = "grabbing";
          }
        }
        if (r.turning) {
          const dt = Math.max(1, e.timeStamp - press.t) / 1000;
          r.yaw = press.yaw + dx * 0.0085;
          r.yawV = Math.max(-9, Math.min(9, ((e.clientX - lastX) * 0.0085) / dt));
          lastX = e.clientX;
          press.t = e.timeStamp;
          wake();
        }
        return;
      }
      if (e.pointerType !== "mouse" || hover) return;
      hover = requestAnimationFrame(() => {
        hover = 0;
        const over = part(e);
        host.style.cursor = over ? "pointer" : "";
        const peek = over && shut() ? 1 : 0;
        if (peek !== r.peekTo) {
          r.peekTo = peek;
          wake();
        }
      });
    };
    const onUp = (e: PointerEvent) => {
      if (press?.id !== e.pointerId) return;
      const { moved } = press;
      const stale = e.timeStamp - press.t > 70;
      press = null;
      host.style.cursor = "";
      if (r.turning) {
        r.turning = false;
        if (stale) r.yawV = 0;
      }
      if (e.pointerType !== "mouse") r.peekTo = 0;
      wake();
      if (moved || e.type === "pointercancel") return;
      if (!r.lidTo) swing(true);
      else if (part(e) === "gold") plunge();
      else swing(false);
    };
    const onLeave = () => {
      if (press) return;
      r.peekTo = 0;
      wake();
    };
    const ro = new ResizeObserver(invalidateRect);
    ro.observe(host);
    window.addEventListener("scroll", invalidateRect, { passive: true });
    host.addEventListener("pointerdown", onDown);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerup", onUp);
    host.addEventListener("pointercancel", onUp);
    host.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(hover);
      ro.disconnect();
      window.removeEventListener("scroll", invalidateRect);
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onUp);
      host.removeEventListener("pointerleave", onLeave);
    };
  }, [plunge, ready, swing, wake]);

  /* ---- Pull the full-screen view down to leave it ---- */
  useEffect(() => {
    const dialog = deepRef.current;
    if (!deep || !dialog) return;
    const r = rig.current;
    let press: { id: number; x: number; y: number; t: number; last: number; v: number } | null = null;
    let swallow = false;
    const onDown = (e: PointerEvent) => {
      swallow = false;
      if (!e.isPrimary || r.dive < 1 || (e.pointerType === "mouse" && e.button)) return;
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, last: e.clientY, v: 0 };
    };
    const onMove = (e: PointerEvent) => {
      if (press?.id !== e.pointerId) return;
      const dy = e.clientY - press.y;
      if (!r.held) {
        if (dy < 10 || Math.abs(e.clientX - press.x) > dy) return;
        r.held = true;
        swallow = true;
        press.y = e.clientY;
        try {
          dialog.setPointerCapture(e.pointerId);
        } catch {
          // The finger already left; pointerup still arrives.
        }
        return;
      }
      press.v = (e.clientY - press.last) / Math.max(1, e.timeStamp - press.t);
      press.last = e.clientY;
      press.t = e.timeStamp;
      const pulled = Math.min(0.94, Math.max(0, dy) / (innerHeight * 0.95));
      r.dive = easeInOutInverse(1 - pulled);
      wake();
    };
    const onUp = (e: PointerEvent) => {
      if (press?.id !== e.pointerId) return;
      const { v, y } = press;
      press = null;
      if (!r.held) return;
      r.held = false;
      const far = e.clientY - y > innerHeight * 0.17;
      if (e.type === "pointerup" && (far || v > 0.55) && v > -0.2) rise();
      else wake();
    };
    const onClick = (e: MouseEvent) => {
      if (!swallow) return;
      swallow = false;
      e.preventDefault();
      e.stopPropagation();
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointermove", onMove);
    dialog.addEventListener("pointerup", onUp);
    dialog.addEventListener("pointercancel", onUp);
    dialog.addEventListener("click", onClick, true);
    return () => {
      r.held = false;
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointermove", onMove);
      dialog.removeEventListener("pointerup", onUp);
      dialog.removeEventListener("pointercancel", onUp);
      dialog.removeEventListener("click", onClick, true);
    };
  }, [deep, rise, wake]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      return rise();
    }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const cells = Array.from(bedRef.current?.querySelectorAll<HTMLElement>("[data-warrant]") ?? []);
    if (!dir || !cells.length) return;
    e.preventDefault();
    const { slots } = rig.current;
    const at = cells.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return cells[0].focus();
    const mid = (c: Slot) => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 });
    const from = mid(slots[at]);
    let best = -1;
    let score = Infinity;
    slots.forEach((c, i) => {
      const to = mid(c);
      const ahead = (to.x - from.x) * dir[0] + (to.y - from.y) * dir[1];
      const aside = Math.abs((to.x - from.x) * dir[1]) + Math.abs((to.y - from.y) * dir[0]);
      if (ahead > 4 && ahead + aside * 2.5 < score) {
        score = ahead + aside * 2.5;
        best = i;
      }
    });
    cells[best]?.focus();
  };

  /* ---- Reading one warrant ---- */
  const sheetAt = useCallback((id: string) => {
    const within = live.current.deep ? bedRef.current : boardRef.current;
    return within?.querySelector(`[data-warrant="${id}"]`)?.getBoundingClientRect() ?? null;
  }, []);
  const putBack = useCallback(() => setReading(null), []);

  const handleTileHover = useCallback(
    (cert: PortfolioCertificate, over: boolean) => {
      onHoverReadout?.(over ? `${cert.title} · ${cert.issuer}` : "OBSERVATION · X-RAY INVERT");
    },
    [onHoverReadout]
  );

  const handleTilePick = useCallback(
    (index: number, onPage: boolean, el: HTMLElement) => {
      if (onPage) onPicked?.(el);
      setReading(index);
    },
    [onPicked]
  );

  const pinnedCerts = useMemo(() => certs.slice(0, ON_LID), [certs]);

  return (
    <>
      <div
        ref={stageRef}
        className={s.stage}
        data-ready={ready || undefined}
        data-open={open || undefined}
      >
        <div ref={hostRef} aria-hidden="true" className={s.host} />
        <div ref={slotRef} className={s.slot}>
          <div ref={boardRef} id="warrant-board" className={s.board}>
            <ul className={s.pinned} aria-label="Warrants inside the lid">
              {pinnedCerts.map((cert, i) => (
                <WarrantTile
                  key={cert.id}
                  cert={cert}
                  index={i}
                  onPage
                  armamentOn={armamentOn}
                  observationOn={observationOn}
                  onTileHover={handleTileHover}
                  onTilePick={handleTilePick}
                />
              ))}
            </ul>
          </div>
        </div>
        <div ref={bodyRef} aria-hidden="true" className={s.body} />
        <div className={s.controls}>
          <button
            ref={toggleRef}
            type="button"
            aria-expanded={open}
            aria-controls="warrant-board"
            onClick={() => swing(!open)}
            className={s.plank}
          >
            {open ? <LockKeyhole aria-hidden="true" /> : <LockKeyholeOpen aria-hidden="true" />}
            {open ? "Close chest" : "Open the chest"}
          </button>
          {open ? (
            <button
              ref={allRef}
              type="button"
              aria-haspopup="dialog"
              onClick={plunge}
              className={`${s.plank} ${s.main}`}
            >
              See all {certs.length} warrants
              <Maximize2 aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {deep ? (
        <dialog
          ref={deepRef}
          tabIndex={-1}
          aria-label={`Treasure chest, all ${certs.length} warrants`}
          className={s.deep}
          data-ready={ready || undefined}
          onCancel={(e) => {
            e.preventDefault();
            rise();
          }}
          onClose={(e) => {
            // Some browsers close it whatever onCancel says, e.g. on Android back
            if (e.currentTarget.open || !live.current.deep) return;
            rise();
            rig.current.dive = 0;
            surface();
          }}
          onKeyDown={onKey}
        >
          <div ref={deepHostRef} aria-hidden="true" className={s.deepHost} />
          <div aria-hidden="true" className={s.shade} />
          <ul ref={bedRef} className={s.bed}>
            {certs.map((cert, i) => (
              <WarrantTile
                key={cert.id}
                cert={cert}
                index={i}
                onPage={false}
                armamentOn={armamentOn}
                observationOn={observationOn}
                onTileHover={handleTileHover}
                onTilePick={handleTilePick}
              />
            ))}
          </ul>
          <div className={s.rail}>
            <button type="button" onClick={rise} className={s.plank}>
              <Minimize2 aria-hidden="true" />
              Back to page
            </button>
          </div>
          <p className={s.hint}>Pick a warrant to read it</p>
        </dialog>
      ) : null}

      {reading !== null ? (
        <WarrantReader
          certs={certs}
          index={reading}
          sheetAt={sheetAt}
          onIndex={setReading}
          onClosed={putBack}
        />
      ) : null}
    </>
  );
}
