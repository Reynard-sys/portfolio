"use client";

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
import { ChevronLeft, ChevronRight, Minimize2, Star } from "lucide-react";
import { isLowEndDevice } from "@/lib/perfProfile";
import { ProjectMark } from "./ProjectMark";
import {
  boardFilters,
  SmallPoster,
  type BoardFilter,
} from "./OnePieceContainers";
import {
  cameraAt,
  clampCamera,
  layoutWall,
  nearestCell,
  posterCamera,
  releaseTarget,
  stepPoster,
  type Camera,
  type WallLayout,
} from "./bountyWallCamera";
import type { PortfolioProject } from "./portfolioData";
import s from "./BountyWall.module.css";

export { boardFilters, SmallPoster, type BoardFilter };

const OPEN_MS = 820;
const CLOSE_MS = 640;
const ZOOM_EASE = "cubic-bezier(0.62, 0.02, 0.12, 1)";
const glide = (t: number) => 1 - Math.pow(1 - t, 4);

type Point = { x: number; y: number };

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Visible part of the board on the page, below the sticky header. */
function pageWindow(board: HTMLElement) {
  const r = board.getBoundingClientRect();
  const header = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
  const top = Math.min(innerHeight, Math.max(r.top, header, 0));
  return {
    top,
    right: Math.max(0, innerWidth - r.right),
    bottom: Math.max(0, Math.min(innerHeight - top, innerHeight - r.bottom)),
    left: Math.max(0, r.left),
    // Scale that carries the board's side rails to the edges of the screen
    zoom: innerWidth / Math.max(1, r.width),
    midX: r.left + r.width / 2,
  };
}

/**
 * Where each poster hangs on the page, and which face it shows there. Phones
 * hang the small big-print posters, larger screens the full ones; whichever set
 * is not in use has no size.
 */
function pageSlots(board: HTMLElement) {
  const slots = new Map<string, DOMRect>();
  let face: "near" | "wall" = "near";
  board.querySelectorAll<HTMLElement>("[data-poster-slot]").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    slots.set(el.dataset.posterSlot ?? "", r);
    if (el.dataset.slotFace === "wall") face = "wall";
  });
  return { slots, face };
}

/** The big print: picture, name and field. */
const FacePrint = memo(function FacePrint({
  project,
  hardened,
}: {
  project: PortfolioProject;
  hardened: boolean;
}) {
  return (
    <>
      <span className={s.portrait}>
        <ProjectMark project={project} isDark={hardened} className={s.icon} />
      </span>
      <span className={s.title}>{project.title}</span>
      <span className={s.kind}>
        {project.isEmperorTier ? <Star aria-hidden="true" className={s.star} /> : null}
        {project.category}
      </span>
    </>
  );
});

/** One memoized poster cell inside the full-screen wall so changing focus only re-renders the 2 changed cells. */
const BountyWallCell = memo(function BountyWallCell({
  project,
  index,
  at,
  spotX,
  spotY,
  hasSpot,
  isFocus,
  anyFocused,
  armamentOn,
  renderPoster,
  onPickCell,
}: {
  project: PortfolioProject;
  index: number;
  at: number;
  spotX: number;
  spotY: number;
  hasSpot: boolean;
  isFocus: boolean;
  anyFocused: boolean;
  armamentOn: boolean;
  renderPoster: (project: PortfolioProject, index: number) => ReactNode;
  onPickCell: (at: number) => void;
}) {
  return (
    <div
      data-wall-cell={project.id}
      data-focused={isFocus || undefined}
      data-off={at < 0 || undefined}
      inert={at < 0}
      tabIndex={-1}
      role="group"
      aria-label={project.title}
      className={s.cell}
      style={
        hasSpot
          ? { transform: `translate3d(${spotX}px, ${spotY}px, 0) scale(1)` }
          : undefined
      }
    >
      <div className={s.poster} inert={!isFocus}>
        {renderPoster(project, index)}
      </div>
      <button
        type="button"
        data-face=""
        aria-label={`Step closer to ${project.title}`}
        tabIndex={anyFocused ? -1 : 0}
        inert={isFocus}
        onClick={() => onPickCell(at)}
        className={s.face}
        style={{ "--lean": `${LEANS[index % LEANS.length]}deg` } as CSSProperties}
      >
        <FacePrint project={project} hardened={armamentOn} />
      </button>
    </div>
  );
});

/**
 * The bounty board, full screen. Opening zooms the page until the board's frame
 * meets the screen edges while its posters fly to their places among the rest.
 * Every poster fits at once; picking one walks the camera up to it. Nothing
 * scrolls: drag, swipe, pinch, wheel, arrow keys or the small map move around.
 */
export function BountyWall({
  boardRef,
  projects,
  startFilter = "All",
  isDark,
  armamentOn,
  renderPoster,
  onClosed,
}: {
  /** The board on the page, which this one grows out of and returns to */
  boardRef: RefObject<HTMLDivElement | null>;
  projects: PortfolioProject[];
  /** Filter already chosen on the page */
  startFilter?: BoardFilter;
  isDark: boolean;
  armamentOn: boolean;
  renderPoster: (project: PortfolioProject, index: number) => ReactNode;
  onClosed: () => void;
}) {
  const [filter, setFilter] = useState<BoardFilter>(startFilter);
  const [focusId, setFocusId] = useState<string | null>(null);
  const filters = useMemo(() => boardFilters(projects), [projects]);

  const shown = useMemo(
    () => (filter === "All" ? projects : projects.filter((p) => p.category === filter)),
    [filter, projects]
  );
  const focusIndex = shown.findIndex((p) => p.id === focusId);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<WallLayout | null>(null);

  // Everything the frame loop and pointer handlers touch lives outside React.
  const live = useRef({
    layout: null as WallLayout | null,
    poster: { w: 385, h: 435 },
    view: { w: 1, h: 1 },
    stageSize: { w: 0, h: 0 },
    center: { x: 0, y: 0 },
    cam: { x: 0, y: 0, z: 1 } as Camera,
    targetCam: null as Camera | null,
    raf: 0,
    rest: 0,
    moving: false,
    level: "wall" as "near" | "wall",
    phase: "opening" as "opening" | "open" | "closing",
    holdLevel: false,
    focus: -1,
    shown,
  });
  live.current.focus = focusIndex;
  live.current.shown = shown;

  const paint = useCallback(() => {
    const L = live.current;
    const world = worldRef.current;
    if (!world || !L.layout) return;
    const { x, y, z } = L.cam;
    // A layer while moving, plain page at rest, so text settles razor sharp.
    if (!L.moving) {
      L.moving = true;
      world.style.willChange = "transform";
    }
    if (L.rest) window.clearTimeout(L.rest);
    L.rest = window.setTimeout(() => {
      L.rest = 0;
      L.moving = false;
      if (worldRef.current) worldRef.current.style.willChange = "auto";
    }, 160);
    world.style.transform = `translate3d(${L.center.x - x * z}px, ${L.center.y - y * z}px, 0) scale(${z})`;
    if (!L.holdLevel) {
      const mid = Math.sqrt(L.layout.wall.z * L.layout.nearZoom);
      const nextLevel = z > mid ? "near" : "wall";
      if (L.level !== nextLevel) {
        L.level = nextLevel;
        world.dataset.level = nextLevel;
      }
    }
  }, []);

  const flyTo = useCallback(
    (to: Camera, ms: number) => {
      const L = live.current;
      cancelAnimationFrame(L.raf);
      L.raf = 0;
      L.targetCam = { ...to };
      const from = { ...L.cam };
      const hops = L.layout
        ? Math.hypot((to.x - from.x) / L.layout.pitchX, (to.y - from.y) / L.layout.pitchY)
        : 0;
      const lean = Math.min(0.3, Math.max(0, hops - 1.2) * 0.12);
      if (reducedMotion() || document.hidden || ms <= 0) {
        L.cam = { ...to };
        L.targetCam = null;
        paint();
        return;
      }
      const start = performance.now();
      const step = (now: number) => {
        if (document.hidden) {
          L.raf = 0;
          L.cam = { ...to };
          L.targetCam = null;
          paint();
          return;
        }
        const t = Math.min(1, Math.max(0, (now - start) / ms));
        L.cam = cameraAt(from, to, glide(t), lean);
        paint();
        if (t < 1) {
          L.raf = requestAnimationFrame(step);
        } else {
          L.raf = 0;
          L.targetCam = null;
        }
      };
      L.raf = requestAnimationFrame(step);
    },
    [paint]
  );

  const cameraFor = useCallback((index: number): Camera | null => {
    const { layout: l, poster, view } = live.current;
    if (!l) return null;
    return l.cells[index] ? posterCamera(l, poster, view, index) : l.wall;
  }, []);

  /** Walk to a poster, or back to the whole wall with -1. */
  const goTo = useCallback(
    (index: number, ms?: number) => {
      const L = live.current;
      const to = cameraFor(index);
      if (!to || L.phase === "closing") return;
      const project = L.shown[index];
      const leaving = L.shown[L.focus];
      setFocusId(project?.id ?? null);
      flyTo(to, ms ?? (Math.abs(Math.log(to.z / L.cam.z)) > 0.1 ? 720 : 460));
      // The poster (or its spot on the wall) keeps keyboard focus.
      requestAnimationFrame(() => {
        const cell = worldRef.current?.querySelector<HTMLElement>(
          `[data-wall-cell="${project?.id ?? leaving?.id}"]`
        );
        const el = project ? cell : cell?.querySelector<HTMLElement>("button[data-face]");
        el?.focus({ preventScroll: true });
      });
    },
    [cameraFor, flyTo]
  );

  /** Reads poster and screen sizes, then lays the wall out for them. */
  const measure = useCallback(() => {
    const L = live.current;
    const stage = stageRef.current;
    const world = worldRef.current;
    if (!stage || !world) return;
    const css = getComputedStyle(stage);
    const pad = {
      t: parseFloat(css.paddingTop),
      r: parseFloat(css.paddingRight),
      b: parseFloat(css.paddingBottom),
      l: parseFloat(css.paddingLeft),
    };
    const view = {
      w: stage.clientWidth - pad.l - pad.r,
      h: stage.clientHeight - pad.t - pad.b,
    };
    const w = Math.min(385, Math.max(250, view.w - 12));
    world.style.setProperty("--pw", `${w}px`);
    world.style.setProperty("--ph", "auto");
    const h = Math.max(
      ...Array.from(world.children, (cell) => (cell as HTMLElement).offsetHeight)
    );
    world.style.setProperty("--ph", `${h}px`);

    L.poster = { w, h };
    L.view = view;
    L.stageSize = { w: stage.clientWidth, h: stage.clientHeight };
    L.center = { x: pad.l + view.w / 2, y: pad.t + view.h / 2 };
    L.layout = layoutWall(L.shown.length, L.poster, view);
    // Titles on the wall keep a readable size on screen however small the sheet.
    world.style.setProperty(
      "--face-title",
      `${Math.min(w * 0.128, Math.max(30, 17 / L.layout.wall.z))}px`
    );
    setLayout(L.layout);
  }, []);

  /* ---- Opening: the page's board becomes the screen ---- */
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const clip = clipRef.current;
    const world = worldRef.current;
    const board = boardRef.current;
    if (!dialog || !clip || !world || !board) return;
    const L = live.current;
    const root = document.documentElement;

    const from = pageWindow(board);
    const { slots: sources, face } = pageSlots(board);

    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    dialog.showModal();
    dialog.focus({ preventScroll: true });
    measure();
    L.phase = "opening";
    L.cam = { ...cameraFor(L.focus)! };
    const running: Animation[] = [];
    let timer = 0;

    if (reducedMotion() || isLowEndDevice()) {
      paint();
      const openAnim = dialog.animate(
        {
          opacity: [0, 1],
          transform: reducedMotion() ? ["none", "none"] : ["scale(0.97)", "scale(1)"],
        },
        { duration: reducedMotion() ? 160 : 240, easing: "cubic-bezier(0.2, 0.9, 0.25, 1)" }
      );
      running.push(openAnim);
      L.phase = "open";
    } else {
      // Posters set off showing the same face they have on the page.
      L.holdLevel = true;
      L.level = face;
      world.dataset.level = face;
      paint();
      timer = window.setTimeout(() => {
        L.holdLevel = false;
        paint();
      }, OPEN_MS * 0.42);

      const timing = { duration: OPEN_MS, easing: ZOOM_EASE, fill: "backwards" } as const;
      const inset = `inset(${from.top}px ${from.right}px ${from.bottom}px ${from.left}px)`;
      const opened = clip.animate({ clipPath: [inset, "inset(0px 0px 0px 0px)"] }, timing);
      running.push(opened, clip.animate({ opacity: [0, 1] }, { duration: 110 }));
      frameShift(clip, from).forEach(([bar, shift]) =>
        running.push(bar.animate({ transform: [shift, "none"] }, timing))
      );
      running.push(...zoomPage(board, from, timing));

      const origin = {
        x: L.center.x - L.cam.x * L.cam.z,
        y: L.center.y - L.cam.y * L.cam.z,
      };
      Array.from(world.children).forEach((node, i) => {
        const cell = node as HTMLElement;
        const home = L.layout!.cells[L.shown.findIndex((p) => p.id === cell.dataset.wallCell)];
        if (!home) return;
        const at = `translate(${home.x}px, ${home.y}px)`;
        const src = sources.get(cell.dataset.wallCell ?? "");
        running.push(
          src
            ? cell.animate(
                {
                  transform: [
                    `translate(${(src.left - origin.x) / L.cam.z}px, ${(src.top - origin.y) / L.cam.z}px) scale(${src.width / L.poster.w / L.cam.z})`,
                    `${at} scale(1)`,
                  ],
                },
                timing
              )
            : cell.animate(
                [
                  { opacity: 0, transform: `${at} translate(0, -90px) scale(1.5)` },
                  { opacity: 1, transform: `${at} translate(0, 0) scale(0.97)`, offset: 0.7 },
                  { opacity: 1, transform: `${at} translate(0, 0) scale(1)` },
                ],
                {
                  duration: 340,
                  delay: OPEN_MS * 0.5 + Math.max(0, i - sources.size) * 38,
                  easing: "cubic-bezier(0.3, 0, 0.2, 1)",
                  fill: "backwards",
                }
              )
        );
      });
      dialog.querySelectorAll("[data-wall-control]").forEach((el) =>
        running.push(
          el.animate(
            { opacity: [0, 1] },
            { duration: 240, delay: OPEN_MS * 0.7, fill: "backwards" }
          )
        )
      );
      opened.onfinish = () => {
        if (L.phase === "opening") L.phase = "open";
      };
    }

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(L.rest);
      cancelAnimationFrame(L.raf);
      running.forEach((a) => a.cancel());
      root.style.overflow = overflow;
      dialog.close();
    };
    // The wall mounts once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---- Closing: everything flies back to the page ---- */
  const close = useCallback(() => {
    const L = live.current;
    const dialog = dialogRef.current;
    const clip = clipRef.current;
    const world = worldRef.current;
    const board = boardRef.current;
    if (L.phase === "closing") return;
    if (!dialog || !clip || !world || !board) return onClosed();
    L.phase = "closing";
    cancelAnimationFrame(L.raf);
    document.documentElement.style.overflow = "";

    // A rotated phone can leave the page somewhere else entirely.
    const r = board.getBoundingClientRect();
    if (r.bottom < 160 || r.top > innerHeight - 80) {
      board.scrollIntoView({ block: "end", behavior: "instant" });
    }

    if (reducedMotion() || isLowEndDevice()) {
      dialog.animate(
        {
          opacity: [1, 0],
          transform: reducedMotion() ? ["none", "none"] : ["scale(1)", "scale(0.97)"],
        },
        { duration: reducedMotion() ? 140 : 180, easing: "ease-out", fill: "forwards" }
      ).onfinish = onClosed;
      return;
    }

    const to = pageWindow(board);
    const { slots, face } = pageSlots(board);
    const timing = { duration: CLOSE_MS, easing: ZOOM_EASE, fill: "forwards" } as const;
    const inset = `inset(${to.top}px ${to.right}px ${to.bottom}px ${to.left}px)`;
    const origin = {
      x: L.center.x - L.cam.x * L.cam.z,
      y: L.center.y - L.cam.y * L.cam.z,
    };

    Array.from(world.children).forEach((node) => {
      const cell = node as HTMLElement;
      const now = getComputedStyle(cell);
      const start = { transform: now.transform, opacity: now.opacity };
      const slot = slots.get(cell.dataset.wallCell ?? "");
      cell.getAnimations().forEach((a) => a.cancel());
      if (slot) {
        cell.animate(
          [
            start,
            { opacity: 1, offset: 0.35 },
            {
              opacity: 1,
              transform: `translate(${(slot.left - origin.x) / L.cam.z}px, ${(slot.top - origin.y) / L.cam.z}px) scale(${slot.width / L.poster.w / L.cam.z})`,
            },
          ],
          timing
        );
      } else {
        cell.animate({ opacity: [start.opacity, "0"] }, { duration: 220, fill: "forwards" });
      }
    });

    dialog.querySelectorAll("[data-wall-control]").forEach((el) =>
      el.animate({ opacity: 0 }, { duration: 140, fill: "forwards" })
    );
    L.holdLevel = true;
    window.setTimeout(() => {
      world.dataset.level = face;
    }, CLOSE_MS * 0.3);

    frameShift(clip, to).forEach(([bar, shift]) =>
      bar.animate({ transform: shift }, timing)
    );
    zoomPage(board, to, timing, true);
    const startClip = getComputedStyle(clip).clipPath;
    clip.getAnimations().forEach((a) => a.cancel());
    const shut = clip.animate(
      { clipPath: [startClip === "none" ? "inset(0px 0px 0px 0px)" : startClip, inset] },
      timing
    );
    clip.animate(
      { opacity: [1, 0] },
      { duration: 130, delay: CLOSE_MS - 110, fill: "forwards" }
    );
    shut.finished.then(() => window.setTimeout(onClosed, 20), () => {});
  }, [boardRef, onClosed]);

  /* ---- New filter or new screen size: lay the wall out again ---- */
  const firstLayout = useRef(true);
  useLayoutEffect(() => {
    if (firstLayout.current) return;
    measure();
    flyTo(live.current.layout!.wall, 560);
  }, [filter, measure, flyTo]);

  useEffect(() => {
    firstLayout.current = false;
    const stage = stageRef.current;
    if (!stage) return;
    let resizeRaf = 0;

    const handleResize = () => {
      if (live.current.phase === "closing") return;
      if (
        stage.clientWidth === live.current.stageSize.w &&
        stage.clientHeight === live.current.stageSize.h
      ) {
        return;
      }
      measure();
      const to = cameraFor(live.current.focus);
      if (to) flyTo(to, 0);
    };

    const scheduleResize = () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        handleResize();
      });
    };

    const onVisibility = () => {
      const L = live.current;
      if (document.hidden && L.raf) {
        cancelAnimationFrame(L.raf);
        L.raf = 0;
        if (L.targetCam) {
          L.cam = { ...L.targetCam };
          L.targetCam = null;
          paint();
        }
      }
    };

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(scheduleResize)
        : null;
    ro?.observe(stage);
    window.addEventListener("resize", scheduleResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      firstLayout.current = true;
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      ro?.disconnect();
      window.removeEventListener("resize", scheduleResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [cameraFor, flyTo, measure, paint]);

  /* ---- Drag, swipe, pinch, wheel and keys ---- */
  useEffect(() => {
    const stage = stageRef.current;
    const dialog = dialogRef.current;
    if (!stage || !dialog) return;
    const L = live.current;

    const pointers = new Map<number, Point>();
    let mode: "idle" | "press" | "drag" | "pinch" | "spent" = "idle";
    let start = { x: 0, y: 0, cam: L.cam };
    let pinch = { dist: 1, z: 1, at: { x: 0, y: 0 } as Point, near: false };
    let trail: Array<Point & { t: number }> = [];
    let swallowClick = false;

    const toWall = (p: Point): Point => ({
      x: L.cam.x + (p.x - L.center.x) / L.cam.z,
      y: L.cam.y + (p.y - L.center.y) / L.cam.z,
    });
    const capture = (id: number) => {
      try {
        stage.setPointerCapture(id);
      } catch {
        // The finger already left; its pointerup still reaches us.
      }
    };
    const middle = (): Point & { dist: number } => {
      const [a, b] = [...pointers.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dist: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    const zoomAbout = (at: Point, screen: Point, z: number) => {
      const l = L.layout!;
      const next = Math.min(l.nearZoom * 1.12, Math.max(l.wall.z * 0.86, z));
      L.cam = clampCamera(l, L.poster, L.view, {
        z: next,
        x: at.x - (screen.x - L.center.x) / next,
        y: at.y - (screen.y - L.center.y) / next,
      });
      paint();
    };
    /** Follows a pull, giving only slightly once the posters run out. */
    const pan = (x: number, y: number, give: number) => {
      const edge = clampCamera(L.layout!, L.poster, L.view, { x, y, z: L.cam.z });
      L.cam = {
        z: L.cam.z,
        x: edge.x + resist((x - edge.x) * L.cam.z, give) / L.cam.z,
        y: edge.y + resist((y - edge.y) * L.cam.z, give) / L.cam.z,
      };
      paint();
    };
    /** After a pinch: up to the poster under it, or back to the whole wall. */
    const settleZoom = (wasNear: boolean, at: Point) => {
      const l = L.layout!;
      const near = wasNear ? L.cam.z > l.nearZoom * 0.86 : L.cam.z > l.wall.z * 1.18;
      goTo(!near ? -1 : wasNear ? L.focus : nearestCell(l, L.poster, at.x, at.y), 460);
    };
    const settleDrag = (travel: Point, vx: number, vy: number) => {
      const l = L.layout!;
      if (L.focus < 0) return goTo(-1, 380);
      const flick = (v: number, pitch: number) =>
        Math.max(-pitch * 0.45, Math.min(pitch * 0.45, (v * 170) / L.cam.z));
      const fx = flick(vx, l.pitchX);
      const fy = flick(vy, l.pitchY);
      goTo(
        releaseTarget(
          l,
          L.poster,
          L.view,
          L.focus,
          clampCamera(l, L.poster, L.view, { x: L.cam.x + fx, y: L.cam.y + fy, z: L.cam.z }),
          { x: travel.x + fx, y: travel.y + fy }
        ),
        440
      );
    };

    const onDown = (e: PointerEvent) => {
      if (L.phase !== "open" || (e.pointerType === "mouse" && e.button !== 0)) return;
      swallowClick = false;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        mode = "press";
        start = { x: e.clientX, y: e.clientY, cam: { ...L.cam } };
        trail = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
      } else if (pointers.size === 2) {
        cancelAnimationFrame(L.raf);
        for (const id of pointers.keys()) capture(id);
        mode = "pinch";
        swallowClick = true;
        const m = middle();
        pinch = { dist: Math.max(24, m.dist), z: L.cam.z, at: toWall(m), near: L.focus >= 0 };
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId) || L.phase !== "open") return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (mode === "pinch" && pointers.size >= 2) {
        const m = middle();
        zoomAbout(pinch.at, m, (pinch.z * m.dist) / pinch.dist);
        return;
      }
      if (mode === "press" && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 7) {
        cancelAnimationFrame(L.raf);
        mode = "drag";
        swallowClick = true;
        start = { x: e.clientX, y: e.clientY, cam: { ...L.cam } };
        capture(e.pointerId);
        stage.dataset.dragging = "";
      }
      if (mode === "drag") {
        trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
        while (trail.length > 2 && e.timeStamp - trail[0].t > 90) trail.shift();
        pan(
          start.cam.x - (e.clientX - start.x) / L.cam.z,
          start.cam.y - (e.clientY - start.y) / L.cam.z,
          EDGE_GIVE
        );
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return;
      if (mode === "pinch") {
        mode = "spent";
        settleZoom(pinch.near, pinch.at);
      } else if (mode === "drag") {
        mode = "spent";
        const a = trail[0];
        const b = trail[trail.length - 1];
        const dt = Math.max(1, b.t - a.t);
        const stale = e.timeStamp - b.t > 80;
        settleDrag(
          { x: (start.x - b.x) / L.cam.z, y: (start.y - b.y) / L.cam.z },
          stale ? 0 : (a.x - b.x) / dt,
          stale ? 0 : (a.y - b.y) / dt
        );
      }
      if (pointers.size === 0) {
        mode = "idle";
        delete stage.dataset.dragging;
        // Only the click this gesture causes is ignored, never a later one.
        window.setTimeout(() => {
          if (mode === "idle") swallowClick = false;
        }, 80);
      }
    };
    const onClickCapture = (e: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const onClick = (e: MouseEvent) => {
      const bare = !(e.target as Element).closest("[data-wall-cell]");
      if (bare && L.focus >= 0) goTo(-1);
    };

    let wheelTimer = 0;
    let wheelMuted = false;
    let wheelIn = 0;
    let wheelPull = { x: 0, y: 0 };
    let wheelFrom: "near" | "wall" | null = null;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (L.phase !== "open" || !L.layout || mode === "drag" || mode === "pinch") return;
      const unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1;
      const dx = (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * unit;
      const dy = (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * unit;
      window.clearTimeout(wheelTimer);
      if (wheelMuted) {
        wheelTimer = window.setTimeout(() => (wheelMuted = false), 150);
        return;
      }
      wheelFrom ??= L.focus >= 0 ? "near" : "wall";
      const p = { x: e.clientX, y: e.clientY };

      if (e.ctrlKey) {
        cancelAnimationFrame(L.raf);
        const at = toWall(p);
        zoomAbout(at, p, L.cam.z * Math.exp(-dy * 0.011));
        wheelTimer = window.setTimeout(() => {
          settleZoom(wheelFrom === "near", at);
          wheelFrom = null;
        }, 140);
      } else if (L.focus >= 0) {
        cancelAnimationFrame(L.raf);
        pan(L.cam.x + dx / L.cam.z, L.cam.y + dy / L.cam.z, 0);
        wheelPull = { x: wheelPull.x + dx / L.cam.z, y: wheelPull.y + dy / L.cam.z };
        wheelTimer = window.setTimeout(() => {
          settleDrag(wheelPull, 0, 0);
          wheelPull = { x: 0, y: 0 };
          wheelFrom = null;
        }, 130);
      } else {
        // Scrolling forward on the wall leans in to whatever is under the cursor.
        wheelIn = dy < 0 ? wheelIn - dy : 0;
        if (wheelIn > 70) {
          const at = toWall(p);
          wheelIn = 0;
          wheelMuted = true;
          goTo(nearestCell(L.layout, L.poster, at.x, at.y));
        }
        wheelTimer = window.setTimeout(() => {
          wheelIn = 0;
          wheelMuted = false;
          wheelFrom = null;
        }, 150);
      }
    };

    // Safari on Mac reports trackpad pinches as its own gesture events.
    let gestureNear = false;
    const onGesture = (e: Event) => {
      e.preventDefault();
      const scale = (e as Event & { scale?: number }).scale ?? 1;
      if (e.type === "gesturestart") gestureNear = L.focus >= 0;
      if (e.type !== "gestureend" || L.phase !== "open" || mode !== "idle") return;
      if (gestureNear && scale < 0.88) goTo(-1);
      if (!gestureNear && scale > 1.14) goTo(nearestCell(L.layout!, L.poster, L.cam.x, L.cam.y));
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (L.focus >= 0) goTo(-1);
        else close();
        return;
      }
      const dir = (
        { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const
      )[e.key as "ArrowLeft"];
      if (!dir || e.altKey || e.ctrlKey || e.metaKey || !L.layout) return;
      if ((e.target as Element).closest("select")) return;
      e.preventDefault();
      if (L.focus >= 0) {
        const next = stepPoster(L.layout, L.focus, dir);
        if (next !== L.focus) goTo(next);
        return;
      }
      const held = document.activeElement?.closest<HTMLElement>("[data-wall-cell]");
      const at = L.shown.findIndex((p) => p.id === held?.dataset.wallCell);
      const next = L.shown[at < 0 ? 0 : stepPoster(L.layout, at, dir)];
      worldRef.current
        ?.querySelector<HTMLElement>(`[data-wall-cell="${next.id}"] button[data-face]`)
        ?.focus({ preventScroll: true });
    };

    const still = (e: Event) => e.preventDefault();
    stage.addEventListener("pointerdown", onDown, { passive: true });
    stage.addEventListener("pointermove", onMove, { passive: true });
    stage.addEventListener("pointerup", onUp, { passive: true });
    stage.addEventListener("pointercancel", onUp, { passive: true });
    stage.addEventListener("click", onClickCapture, true);
    stage.addEventListener("click", onClick);
    stage.addEventListener("dragstart", still);
    dialog.addEventListener("wheel", onWheel, { passive: false });
    dialog.addEventListener("keydown", onKey);
    const gestures = ["gesturestart", "gesturechange", "gestureend"];
    gestures.forEach((g) => dialog.addEventListener(g, onGesture, { passive: false }));
    return () => {
      window.clearTimeout(wheelTimer);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointercancel", onUp);
      stage.removeEventListener("click", onClickCapture, true);
      stage.removeEventListener("click", onClick);
      stage.removeEventListener("dragstart", still);
      dialog.removeEventListener("wheel", onWheel);
      dialog.removeEventListener("keydown", onKey);
      gestures.forEach((g) => dialog.removeEventListener(g, onGesture));
    };
  }, [cameraFor, close, goTo, paint]);

  const pickFilter = (next: BoardFilter) => {
    if (live.current.phase === "closing") return;
    setFocusId(null);
    if (next === filter) goTo(-1);
    else setFilter(next);
  };
  const focused = focusIndex >= 0 ? shown[focusIndex] : null;
  const anyFocused = focused !== null;
  const shownIndexById = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < shown.length; i++) map.set(shown[i].id, i);
    return map;
  }, [shown]);

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      aria-label="Project Bounty Board, full screen"
      className={s.wall}
      data-armament={armamentOn || undefined}
      onCancel={(e) => {
        // Android's back gesture arrives here: poster, then wall, then page.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        if (live.current.focus >= 0) goTo(-1);
        else close();
      }}
      onClose={(e) => {
        if (e.target === e.currentTarget && live.current.phase === "open") onClosed();
      }}
    >
      <div ref={clipRef} className={s.clip}>
        <div className={s.cork} />
        <div ref={stageRef} className={s.stage}>
          <div ref={worldRef} className={s.world} data-level="wall">
            {projects.map((project, i) => {
              const at = shownIndexById.get(project.id) ?? -1;
              const spot = at >= 0 ? layout?.cells[at] : undefined;
              const isFocus = at >= 0 && at === focusIndex;
              return (
                <BountyWallCell
                  key={project.id}
                  project={project}
                  index={i}
                  at={at}
                  spotX={spot?.x ?? 0}
                  spotY={spot?.y ?? 0}
                  hasSpot={Boolean(spot)}
                  isFocus={isFocus}
                  anyFocused={anyFocused}
                  armamentOn={armamentOn}
                  renderPoster={renderPoster}
                  onPickCell={goTo}
                />
              );
            })}
          </div>
        </div>
        <div aria-hidden="true" className={s.frame}>
          <i data-bar="top" />
          <i data-bar="bottom" />
          <i data-bar="left" />
          <i data-bar="right" />
        </div>
      </div>

      <div className={s.rail} data-wall-control="">
        <button type="button" onClick={close} className={s.plank}>
          <Minimize2 aria-hidden="true" className="size-4" />
          Back to page
        </button>
        <div role="group" aria-label="Filter posters" className={s.filters}>
          {filters.map((opt) => (
            <button
              key={opt}
              type="button"
              aria-pressed={filter === opt}
              onClick={() => pickFilter(opt)}
              className={s.plank}
            >
              {opt}
            </button>
          ))}
        </div>
        <select
          aria-label="Filter posters"
          value={filter}
          onChange={(e) => pickFilter(e.target.value as BoardFilter)}
          className={`${s.plank} ${s.select}`}
        >
          {filters.map((opt) => (
            <option key={opt} value={opt}>
              {opt === "All" ? "All posters" : opt}
            </option>
          ))}
        </select>
      </div>

      <div className={s.dock} data-wall-control="">
        <p className="sr-only" role="status">
          {focused
            ? `${focused.title}, poster ${focusIndex + 1} of ${shown.length}`
            : `Whole board, ${shown.length} posters`}
        </p>
        {focused ? (
          <>
            <button
              type="button"
              aria-label="Previous poster"
              disabled={focusIndex === 0}
              onClick={() => goTo(focusIndex - 1)}
              className={`${s.plank} ${s.arrow}`}
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
            </button>
            <button type="button" onClick={() => goTo(-1)} className={`${s.plank} ${s.mapButton}`}>
              <WallMap layout={layout} at={focusIndex} />
              Whole board
            </button>
            <button
              type="button"
              aria-label="Next poster"
              disabled={focusIndex === shown.length - 1}
              onClick={() => goTo(focusIndex + 1)}
              className={`${s.plank} ${s.arrow}`}
            >
              <ChevronRight aria-hidden="true" className="size-5" />
            </button>
          </>
        ) : (
          <p className={s.hint}>Pick a poster to step closer</p>
        )}
      </div>
    </dialog>
  );
}

/** Furthest the wall gives past its last posters, in pixels. */
const EDGE_GIVE = 36;
const resist = (px: number, limit: number) =>
  limit ? Math.sign(px) * limit * (1 - Math.exp(-Math.abs(px) / (limit * 4))) : 0;

const LEANS = [-1.1, 0.8, -0.6, 1.0, -0.8, 0.7];

/** The wall in miniature, with the poster you are standing at filled in. */
const WallMap = memo(function WallMap({ layout, at }: { layout: WallLayout | null; at: number }) {
  if (!layout) return null;
  const w = 5;
  const h = 6;
  return (
    <svg
      aria-hidden="true"
      className={s.map}
      viewBox={`-1 -1 ${layout.cols * 8} ${layout.rows * 9}`}
      style={{ aspectRatio: `${layout.cols * 8} / ${layout.rows * 9}` }}
    >
      {layout.cells.map((c, i) => (
        <rect
          key={i}
          x={(c.x / layout.pitchX) * 8}
          y={(c.y / layout.pitchY) * 9}
          width={w}
          height={h}
          rx={0.8}
          data-here={i === at || undefined}
        />
      ))}
    </svg>
  );
});

/** Offsets that put the full-screen frame on top of the page board's own frame. */
function frameShift(
  clip: HTMLElement,
  at: { top: number; right: number; bottom: number; left: number }
): Array<[HTMLElement, string]> {
  const shift: Record<string, string> = {
    top: `translate(0, ${at.top}px)`,
    bottom: `translate(0, ${-at.bottom}px)`,
    left: `translate(${at.left}px, 0)`,
    right: `translate(${-at.right}px, 0)`,
  };
  return Array.from(clip.querySelectorAll<HTMLElement>("[data-bar]"), (bar) => [
    bar,
    shift[bar.dataset.bar ?? "top"],
  ]);
}

/** Zooms the section around the board so the street rushes out past the edges. */
function zoomPage(
  board: HTMLElement,
  at: { zoom: number; midX: number },
  timing: KeyframeAnimationOptions,
  back = false
): Animation[] {
  const section = board.closest("section");
  if (!section) return [];
  const r = section.getBoundingClientRect();
  const transformOrigin = `${at.midX - r.left}px ${innerHeight / 2 - r.top}px`;
  const frames = [
    { transformOrigin, transform: "scale(1)" },
    { transformOrigin, transform: `scale(${at.zoom})` },
  ];
  return [
    section.animate(back ? frames.reverse() : frames, { ...timing, fill: "none" }),
  ];
}
