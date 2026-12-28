"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { ChevronDown, ChevronUp, ChevronsUp, Compass, List, X } from "lucide-react";
import type { PortfolioEvent } from "./portfolioData";
import {
  between,
  descent,
  DOWN_S,
  faceLayout,
  faceOf,
  LANDING,
  layoutHall,
  rowOf,
  settle,
  span,
  UP_S,
  type HallLayout,
  type Rect,
} from "./poneglyphHallLayout";
import { createHallScene, stoneAt, type HallScene, type Rider } from "./poneglyphHallScene";
import { playEarth, playGrind, playRead, playThud } from "./poneglyphAudio";
import s from "./PoneglyphHall.module.css";

/** Height of the ground between page and hall, in screens. Matches `.earth`. */
const EARTH = 1.05;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Faces of the stones on the page, without the sides of their cubes. */
function pageFaces(section: HTMLElement) {
  return Array.from(section.querySelectorAll<HTMLElement>("[data-stone] .op-poneglyph-frame"), (el): Rect => {
    const r = el.getBoundingClientRect();
    const depth = parseFloat(getComputedStyle(el).getPropertyValue("--poneglyph-depth")) || 0;
    return {
      x: r.left + (el.dataset.side === "left" ? depth : 0),
      y: r.top + depth / 2,
      w: r.width - depth,
      h: r.height - depth / 2,
    };
  });
}

/** The lowest edge of the bars that stay at the top of the page. */
const headerEdge = () =>
  Math.max(0, ...Array.from(document.querySelectorAll("body header, [data-page-bar]"), (el) => {
    const r = el.getBoundingClientRect();
    return r.top < 120 ? r.bottom : 0;
  }));

/** What slides away when the ground goes by: the page and its header. */
const surface = () =>
  Array.from(document.querySelectorAll<HTMLElement>("#main-content, body header"));

/**
 * Every event, in the hall buried under the glade. The stones on the page sink into
 * the ground and take the visitor down with them, past roots and old bones, to the
 * foot of a stair. Walking up it, the stones already read sink away, and the last
 * one is still uncarved. Without WebGL the same events stand in a plain list.
 */
export function PoneglyphHall({
  sectionRef,
  events,
  isDark,
  armamentOn,
  soundOn,
  renderInscription,
  onAhead,
  onClosed,
}: {
  /** The section whose stones ride down and come back up. */
  sectionRef: RefObject<HTMLElement | null>;
  events: PortfolioEvent[];
  isDark: boolean;
  armamentOn: boolean;
  soundOn: boolean;
  renderInscription: (event: PortfolioEvent, index: number) => ReactNode;
  /** Leaves for the events still to come. */
  onAhead?: () => void;
  onClosed: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const earthRef = useRef<HTMLDivElement>(null);
  const platesRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<HallLayout | null>(null);
  const [row, setRow] = useState(0);
  const [phase, setPhase] = useState<"loading" | "way" | "open" | "flat">("loading");
  const [listOpen, setListOpen] = useState(false);

  const count = events.length;
  const props = useRef({ isDark, armamentOn, soundOn, onClosed, onAhead });
  props.current = { isDark, armamentOn, soundOn, onClosed, onAhead };

  // Everything the frame loop and the pointer touch lives outside React.
  const live = useRef({
    scene: null as HallScene | null,
    layout: null as HallLayout | null,
    f: 0,
    v: 0,
    to: 0,
    held: false,
    /** The way down, 0 to 1, and which way along it. */
    t: 0,
    dir: 1 as 1 | -1,
    travelling: false,
    leaving: false,
    landed: false,
    faces: [] as Rect[],
    /** Bottom edge of the header the page's stones scroll under. */
    header: 0,
    shake: 0,
    /** How much of the words on the current stones shows. */
    words: 0,
    hover: -1,
    raf: 0,
    last: 0,
    hush: (() => {}) as () => void,
  });

  const words = useMemo(
    () => events.map((e) => ({ title: e.title, note: [e.eventType, e.date].filter(Boolean).join(" · ") })),
    [events]
  );

  const measure = useCallback(() => {
    const L = live.current;
    const l = layoutHall({ w: innerWidth, h: innerHeight }, count);
    L.layout = l;
    L.to = Math.min(L.to, l.rows);
    if (!L.travelling) L.f = L.to;
    const css = getComputedStyle(dialogRef.current!);
    L.scene?.build(l, words, {
      display: css.getPropertyValue("--font-display") || css.fontFamily,
      mono: css.getPropertyValue("--font-mono") || "monospace",
    });
    setLayout(l);
    setRow(L.to);
  }, [count, words]);

  /** Lays the words on the stones the visitor stands at. */
  const paintPlates = useCallback(() => {
    const L = live.current;
    const l = L.layout;
    if (!l) return;
    platesRef.current?.querySelectorAll<HTMLElement>("[data-plate]").forEach((el) => {
      const i = Number(el.dataset.plate);
      const r = faceOf(l, i, L.f);
      const off = Math.abs((i >= l.count ? l.rows : Math.floor(i / l.per)) - L.f);
      const shown = r ? L.words * (1 - span(off, 0.03, 0.2)) : 0;
      el.style.opacity = String(shown);
      el.style.visibility = shown > 0.01 ? "visible" : "hidden";
      if (!r || !shown) return;
      const k = r.w / l.stone.w;
      const { plate } = faceLayout(l);
      el.style.transform = `translate3d(${(r.x + plate.x * r.w).toFixed(2)}px, ${(r.y + plate.y * r.w + (1 - shown) * 5).toFixed(2)}px, 0) scale(${k.toFixed(4)})`;
    });
  }, []);

  const finish = useCallback(() => {
    const L = live.current;
    const section = sectionRef.current;
    L.travelling = false;
    cancelAnimationFrame(L.raf);
    L.raf = 0;
    surface().forEach((el) => (el.style.transform = ""));
    delete section?.dataset.sunk;
    const host = hostRef.current;
    if (!host) return props.current.onClosed();
    host.animate({ opacity: [1, 0] }, { duration: 130, fill: "forwards" }).onfinish = () => props.current.onClosed();
  }, [sectionRef]);

  /** Script lights up on the stones of a row, and their words appear. */
  const readRow = useCallback((at: number) => {
    const L = live.current;
    if (!L.layout) return;
    const here = rowOf(L.layout, at);
    here.forEach((i) => L.scene?.read(i));
    if (here.length && props.current.soundOn) playRead();
  }, []);

  const frame = useCallback(
    (now: number) => {
      const L = live.current;
      const l = L.layout;
      L.raf = 0;
      if (!l || !L.scene) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - L.last) / 1000));
      L.last = now;
      let moving = false;

      // Walking: a spring toward the row, unless a finger has hold of it
      if (!L.held && (L.f !== L.to || L.v !== 0)) {
        const stiff = L.leaving ? 260 : 62;
        for (let n = 0; n < 4; n++) {
          const step = dt / 4;
          L.v += ((L.to - L.f) * stiff - L.v * 2 * Math.sqrt(stiff)) * step;
          L.f += L.v * step;
        }
        if (Math.abs(L.to - L.f) < 0.002 && Math.abs(L.v) < 0.02) {
          L.f = L.to;
          L.v = 0;
        }
        moving = true;
      }

      if (L.travelling && (L.dir > 0 || L.f < 0.02)) {
        L.t = Math.min(1, Math.max(0, L.t + (dt / (L.dir > 0 ? DOWN_S : UP_S)) * L.dir));
        if (L.dir > 0 && !L.landed && L.t >= LANDING) {
          L.landed = true;
          L.shake = 1;
          L.scene.land(rowOf(l, 0));
          if (props.current.soundOn) playThud();
        }
        moving = true;
      }
      L.shake = L.shake < 0.01 ? 0 : L.shake * Math.exp(-dt * 7);
      const wordsTo = L.leaving || (L.travelling && L.t < 0.97) ? 0 : 1;
      if (L.words !== wordsTo) {
        const pace = wordsTo ? dt / 0.4 : -dt / 0.16;
        L.words = Math.min(1, Math.max(0, L.words + pace));
        moving = true;
      }

      let way;
      if (L.travelling) {
        const { fall, wake } = descent(L.t);
        const depth = l.view.h * EARTH;
        const passed = fall * (l.view.h + depth);
        const tremble = wake * (1 - span(L.t, 0.13, 0.3)) * Math.sin(now / 17) * 2.4;
        surface().forEach((el) => (el.style.transform = `translate3d(${tremble.toFixed(1)}px, ${(-passed).toFixed(1)}px, 0)`));
        if (earthRef.current) earthRef.current.style.transform = `translate3d(0, ${(-passed).toFixed(1)}px, 0)`;
        // On the page the stones pass behind the header, until it has gone up with the rest
        if (hostRef.current) {
          const covered = L.header - passed;
          hostRef.current.style.clipPath = covered > 0 ? `inset(${covered.toFixed(1)}px 0 0 0)` : "";
        }
        const riders = L.faces.flatMap((page, i): Rider[] => {
          const home = faceOf(l, i, L.f);
          if (!home) return [];
          const { ride, hang } = descent(L.t, i);
          const at = between(page, home, ride);
          at.y -= hang * l.stone.h * 0.07;
          at.x += tremble;
          return [{ i, face: at, ride, turn: Math.sin(L.t * 9 + i * 2.1) * 0.022 * hang * (1 - ride * 0.6) }];
        });
        // Coming back up from further in, the page's stones wait in their row
        way = { ceiling: l.view.h + depth - passed, riders: L.f < 0.6 ? riders : [], wake };
      }
      const settling = L.scene.draw(
        { f: L.f, way, shake: L.shake * Math.sin(now / 21) * 9, hover: L.hover },
        dt
      );
      paintPlates();

      if (L.travelling && L.dir > 0 && L.t >= 1) {
        L.travelling = false;
        surface().forEach((el) => (el.style.transform = ""));
        setPhase("open");
        moving = true;
      } else if (L.travelling && L.dir < 0 && L.t <= 0) {
        return finish();
      }
      if (moving || settling || L.shake) L.raf = requestAnimationFrame(frame);
    },
    [finish, paintPlates]
  );

  const wake = useCallback(() => {
    const L = live.current;
    if (L.raf || !L.scene) return;
    L.last = performance.now();
    L.raf = requestAnimationFrame(frame);
  }, [frame]);

  const goTo = useCallback(
    (next: number, quiet = false) => {
      const L = live.current;
      const l = L.layout;
      if (!l || L.travelling || L.leaving) return;
      const at = Math.min(l.rows, Math.max(0, next));
      const moved = at !== L.to;
      L.to = at;
      setRow(at);
      if (reducedMotion()) {
        L.f = at;
        L.v = 0;
      } else if (moved && !quiet) {
        if (props.current.soundOn) playGrind();
        readRow(at);
      }
      wake();
    },
    [readRow, wake]
  );

  const close = useCallback(() => {
    const L = live.current;
    const section = sectionRef.current;
    if (L.leaving) return;
    setListOpen(false);
    if (!L.scene || !section || reducedMotion()) {
      L.leaving = true;
      const dialog = dialogRef.current;
      if (!dialog) return props.current.onClosed();
      dialog.animate({ opacity: [1, 0] }, { duration: 160, fill: "forwards" }).onfinish = () => props.current.onClosed();
      return;
    }
    L.leaving = true;
    L.held = false;
    L.hush();
    // A rotated phone can leave the page somewhere else entirely
    if (!L.travelling) {
      const stones = section.querySelector("[data-stone]")?.closest(".grid") ?? section;
      const r = stones.getBoundingClientRect();
      if (r.bottom < 200 || r.top > innerHeight - 160) stones.scrollIntoView({ block: "end", behavior: "instant" });
      L.faces = pageFaces(section);
      L.header = headerEdge();
      L.t = 1;
    }
    L.dir = -1;
    L.to = 0;
    L.travelling = true;
    setPhase("way");
    if (props.current.soundOn) L.hush = playEarth(UP_S);
    wake();
  }, [sectionRef, wake]);

  /* ---- Opening ---- */
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const section = sectionRef.current;
    if (!dialog || !section) return;
    const L = live.current;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    let gone = false;
    root.style.overflow = "hidden";
    section.dataset.calling = "";
    dialog.showModal();
    dialog.focus({ preventScroll: true });
    L.leaving = false;
    L.travelling = false;
    L.landed = false;
    L.dir = 1;

    const plain = () => {
      if (gone) return;
      cancelAnimationFrame(L.raf);
      L.raf = 0;
      L.scene?.dispose();
      L.scene = null;
      L.travelling = false;
      surface().forEach((el) => (el.style.transform = ""));
      delete section.dataset.sunk;
      delete section.dataset.calling;
      // Lost on the way out: nothing left to show, so just go back
      if (L.leaving) props.current.onClosed();
      else setPhase("flat");
    };

    createHallScene({ dark: props.current.isDark, armament: props.current.armamentOn, onLost: plain })
      .then(async (scene) => {
        if (gone) return scene?.dispose();
        if (!scene || !hostRef.current) return plain();
        L.scene = scene;
        scene.attach(hostRef.current);
        L.travelling = true;
        measure();
        await scene.warm();
        if (gone || L.scene !== scene) return;
        if (L.leaving) return;
        if (reducedMotion()) {
          L.travelling = false;
          L.words = 1;
          setPhase("open");
          hostRef.current.animate({ opacity: [0, 1] }, { duration: 200 });
          wake();
          return;
        }
        L.faces = pageFaces(section);
        L.header = headerEdge();
        L.t = 0;
        setPhase("way");
        L.last = performance.now();
        frame(L.last);
        // The 3D stones now stand exactly over these
        section.dataset.sunk = "";
        delete section.dataset.calling;
        if (props.current.soundOn) L.hush = playEarth(DOWN_S);
      })
      .catch((error) => {
        console.error("The buried hall failed to open", error);
        plain();
      });

    return () => {
      gone = true;
      cancelAnimationFrame(L.raf);
      L.raf = 0;
      L.hush();
      L.scene?.dispose();
      L.scene = null;
      surface().forEach((el) => (el.style.transform = ""));
      delete section.dataset.sunk;
      delete section.dataset.calling;
      root.style.overflow = overflow;
      dialog.close();
    };
    // The hall is opened once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase === "open") readRow(live.current.to);
  }, [phase, readRow]);

  useEffect(() => {
    live.current.scene?.setMood({ dark: isDark, armament: armamentOn });
    wake();
  }, [isDark, armamentOn, wake]);

  useEffect(() => {
    const onResize = () => {
      const L = live.current;
      if (!L.scene) return;
      // Turning the phone on the way skips the rest of it
      if (L.travelling && L.dir > 0) L.t = 1;
      const first = L.layout ? rowOf(L.layout, L.to)[0] ?? count : 0;
      const next = layoutHall({ w: innerWidth, h: innerHeight }, count);
      L.to = first >= count ? next.rows : Math.floor(first / next.per);
      L.v = 0;
      measure();
      if (L.travelling && L.dir < 0 && sectionRef.current) L.t = 0;
      wake();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [count, measure, sectionRef, wake]);

  useLayoutEffect(() => {
    // Whole lines only: a summary ends where its plate runs out of room
    platesRef.current?.querySelectorAll<HTMLElement>("[data-part=summary]").forEach((el) => {
      el.style.removeProperty("--lines");
      const line = parseFloat(getComputedStyle(el).lineHeight);
      const lines = Math.floor((el.clientHeight + 1) / (line || 24));
      el.style.setProperty("--lines", String(Math.max(1, lines)));
      el.style.visibility = lines ? "" : "hidden";
    });
    paintPlates();
  }, [layout, row, phase, paintPlates]);

  /* ---- Walking: wheel, drag, keys and taps ---- */
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || phase !== "open") return;
    const L = live.current;
    let press: { id: number; x: number; y: number; f: number; trail: { at: number; t: number }[] } | null = null;
    let swallow = false;
    let wheelAt = 0;
    let wheelFrom = 0;
    let wheelTimer = 0;
    let quietUntil = 0;
    const inList = (e: Event) => Boolean((e.target as Element).closest?.("[data-hall-list]"));

    const onDown = (e: PointerEvent) => {
      swallow = false;
      if (!e.isPrimary || (e.pointerType === "mouse" && e.button) || inList(e)) return;
      if ((e.target as Element).closest("[data-hall-control]")) return;
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, f: L.f, trail: [] };
    };
    const onMove = (e: PointerEvent) => {
      const l = L.layout!;
      if (press?.id === e.pointerId) {
        // Up or left goes further in, like turning to the next page
        const pull = press.y - e.clientY + (press.x - e.clientX);
        if (!L.held) {
          if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 9) return;
          L.held = true;
          swallow = true;
          L.v = 0;
          try {
            dialog.setPointerCapture(e.pointerId);
          } catch {
            // The finger already left; pointerup still arrives.
          }
        }
        const f = press.f + pull / (innerHeight * 0.5);
        const kept = Math.min(l.rows, Math.max(0, f));
        L.f = kept + Math.max(-0.12, Math.min(0.12, (f - kept) * 0.25));
        press.trail.push({ at: f, t: e.timeStamp });
        while (press.trail.length > 2 && e.timeStamp - press.trail[0].t > 90) press.trail.shift();
        wake();
        return;
      }
      if (e.pointerType !== "mouse") return;
      const bare = e.target === hostRef.current?.firstElementChild;
      const i = bare ? stoneAt(l, L.f, e.clientX, e.clientY) : -1;
      const over = i >= 0 && !rowOf(l, L.to).includes(i) && (i < l.count || L.to !== l.rows) ? i : -1;
      if (over === L.hover) return;
      L.hover = over;
      dialog.style.cursor = over >= 0 ? "pointer" : "";
      wake();
    };
    const onUp = (e: PointerEvent) => {
      if (press?.id !== e.pointerId) return;
      const { f, trail } = press;
      press = null;
      if (!L.held) return;
      L.held = false;
      const [a, b] = [trail[0], trail[trail.length - 1]];
      const still = !a || e.timeStamp - b.t > 80 || b.t === a.t;
      goTo(settle(L.layout!, Math.round(f), L.f, still ? 0 : ((b.at - a.at) / (b.t - a.t)) * 1000));
    };
    const onClick = (e: MouseEvent) => {
      if (swallow) {
        swallow = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (e.target !== hostRef.current?.firstElementChild) return;
      const l = L.layout!;
      const i = stoneAt(l, L.f, e.clientX, e.clientY);
      if (i >= 0) goTo(i >= l.count ? l.rows : Math.floor(i / l.per));
    };
    const onWheel = (e: WheelEvent) => {
      if (inList(e)) return;
      e.preventDefault();
      if (e.ctrlKey || L.held) return;
      const unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1;
      const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * unit;
      window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => (wheelAt = 0), 160);
      // A trackpad coasts on after the fingers leave; let one push be one row at first
      if (e.timeStamp < quietUntil && Math.abs(d) <= wheelFrom * 1.35) {
        wheelFrom = Math.abs(d);
        return;
      }
      wheelAt += d;
      if (Math.abs(wheelAt) < 46) return;
      const step = Math.sign(wheelAt);
      wheelAt = 0;
      wheelFrom = Math.abs(d);
      quietUntil = e.timeStamp + 420;
      goTo(L.to + step);
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointermove", onMove);
    dialog.addEventListener("pointerup", onUp);
    dialog.addEventListener("pointercancel", onUp);
    dialog.addEventListener("click", onClick, true);
    dialog.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.clearTimeout(wheelTimer);
      L.held = false;
      L.hover = -1;
      dialog.style.cursor = "";
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointermove", onMove);
      dialog.removeEventListener("pointerup", onUp);
      dialog.removeEventListener("pointercancel", onUp);
      dialog.removeEventListener("click", onClick, true);
      dialog.removeEventListener("wheel", onWheel);
    };
  }, [goTo, phase, wake]);

  const back = () => {
    if (listOpen) setListOpen(false);
    else close();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      return back();
    }
    if (phase !== "open" || listOpen || e.altKey || e.ctrlKey || e.metaKey || !layout) return;
    const to = {
      ArrowDown: row + 1, ArrowRight: row + 1, PageDown: row + 1,
      ArrowUp: row - 1, ArrowLeft: row - 1, PageUp: row - 1,
      Home: 0, End: layout.rows,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    goTo(to);
  };

  const here = layout ? rowOf(layout, row) : [];
  const where = !here.length
    ? "The uncarved stone"
    : `${here[0] + 1}${here.length > 1 ? `–${here[here.length - 1] + 1}` : ""} of ${count}`;
  const plate = layout ? faceLayout(layout).plate : null;
  const flat = phase === "flat";
  // Words stay up on the stones being left, so they can fade with them
  const near = layout && !flat
    ? [row - 1, row, row + 1].flatMap((r) => (r === layout.rows ? [count] : r >= 0 ? rowOf(layout, r) : []))
    : [];

  const uncarved = (
    <>
      <h3 className={s.blankTitle}>This stone is still uncarved</h3>
      <p>The next event goes here.</p>
      {onAhead ? (
        <button type="button" onClick={onAhead} className={s.ahead} data-hall-control="">
          <Compass aria-hidden="true" />
          See what’s coming up
        </button>
      ) : null}
    </>
  );

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      aria-label={`All ${count} events`}
      className={s.hall}
      data-phase={phase}
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        // Android's back gesture arrives here
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        back();
      }}
      onClose={(e) => {
        if (e.target === e.currentTarget && !e.currentTarget.open && !live.current.leaving) onClosed();
      }}
    >
      {flat ? (
        <ul className={s.flat}>
          {events.map((event, i) => (
            <li key={event.id}>{renderInscription(event, i)}</li>
          ))}
          <li className={s.blank}>{uncarved}</li>
        </ul>
      ) : (
        <>
          <div ref={earthRef} aria-hidden="true" className={s.earth} hidden={phase === "open" || phase === "loading"}>
            <div className={s.turf} />
            <div className={s.roof} />
          </div>
          <div ref={hostRef} aria-hidden="true" className={s.host} />
          <div ref={platesRef} className={s.plates} data-low={layout?.low || undefined} data-big={(layout && !layout.low && layout.stone.w >= 540) || undefined}>
            {layout && plate
              ? near.map((i) => (
                  <div
                    key={i < count ? events[i].id : "uncarved"}
                    data-plate={i}
                    inert={phase !== "open" || (i < count ? !here.includes(i) : row !== layout.rows)}
                    className={i < count ? s.plate : `${s.plate} ${s.blank}`}
                    data-armament={armamentOn || undefined}
                    style={{ width: plate.w * layout.stone.w, height: plate.h * layout.stone.w }}
                  >
                    {i < count ? renderInscription(events[i], i) : uncarved}
                  </div>
                ))
              : null}
          </div>
        </>
      )}

      <div className={s.rail} data-hall-control="">
        <button type="button" onClick={close} className={s.slab}>
          <ChevronsUp aria-hidden="true" />
          Back to page
        </button>
      </div>

      {flat ? null : (
        <div className={s.dock} data-hall-control="">
          <p className="sr-only" role="status">
            {phase === "open"
              ? here.length
                ? here.map((i) => `${events[i].title}, event ${i + 1} of ${count}`).join(". ")
                : "The uncarved stone, end of the hall"
              : ""}
          </p>
          <button type="button" aria-label="Earlier stones" disabled={row === 0} onClick={() => goTo(row - 1)} className={`${s.slab} ${s.step}`}>
            <ChevronDown aria-hidden="true" />
          </button>
          <button type="button" aria-expanded={listOpen} onClick={() => setListOpen((on) => !on)} className={`${s.slab} ${s.count}`}>
            <List aria-hidden="true" />
            {where}
          </button>
          <button type="button" aria-label="Further stones" disabled={!layout || row === layout.rows} onClick={() => goTo(row + 1)} className={`${s.slab} ${s.step}`}>
            <ChevronUp aria-hidden="true" />
          </button>
        </div>
      )}

      {listOpen && layout ? (
        <div data-hall-list="" data-hall-control="" role="group" aria-label="All events" className={s.list}>
          <div className={s.listHead}>
            <h3>All {count} events</h3>
            <button type="button" aria-label="Close the list" onClick={() => setListOpen(false)}>
              <X aria-hidden="true" />
            </button>
          </div>
          <ol>
            {events.map((event, i) => (
              <li key={event.id}>
                <button
                  type="button"
                  aria-current={here.includes(i) || undefined}
                  onClick={() => {
                    setListOpen(false);
                    goTo(Math.floor(i / layout.per));
                    dialogRef.current?.focus({ preventScroll: true });
                  }}
                >
                  <strong>{event.title}</strong>
                  <span>{[event.eventType, event.date].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </dialog>
  );
}
