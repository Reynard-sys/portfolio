"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { ChevronsDown, X } from "lucide-react";
import { filterGoals, goalFilters, type GoalFilter } from "@/lib/content/community";
import type { SiteGoal } from "@/lib/content/types";
import { GoalFilters } from "./GoalLantern";
import { HIDDEN, TOP, cloudFoot, cloudSea, loadClouds, type CloudSea, type Light } from "./cloudSea";
import { driftingLanterns, type Drift } from "./lanternDrift";
import { pageBars, reducedMotion } from "./pageSurface";
import { playRise, playSnap } from "./poneglyphAudio";
import s from "./GoalFestival.module.css";

const UP_S = 3.7;
const DOWN_S = 2.9;
/** The ropes let go before anything climbs. */
const SNAP_MS = 300;
/** How much lower the camera looks at the sky when it breaks out of the clouds, in screens. */
const SKY_RISE = 0.5;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const span = (x: number, a: number, b: number) => clamp((x - a) / (b - a));
const smooth = (x: number) => x * x * (3 - 2 * x);
const inOut = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isNight = () => document.documentElement.dataset.theme === "blackbeard";
/** Quick off the pier, slow to settle at the top. */
const climb = (t: number) => smooth(t ** 0.8) * TOP;

interface Spot {
  /** Centre of the lantern. */
  x: number;
  y: number;
  k: number;
}
interface Rider {
  el: HTMLElement;
  w: number;
  h: number;
  /** Its true height in the sky, which can be far off the screen. */
  home: number;
  /** Moored at the pier, flying in formation through the clouds, and home in the sky. */
  page: Spot;
  mid: Spot;
  sky: Spot;
  delay: number;
  /** The lowest leave the clouds first, to make room for the ones above to grow. */
  wait: number;
}

/** Fetches the clouds before they are needed. */
export const preloadSky = () => void (reducedMotion() || loadClouds(isNight()));

type Bars = ReturnType<typeof pageBars>;

/** Where a stopped or finished ride leaves the page. */
const restore = (bars?: Bars) => {
  bars?.leave(0);
  const main = document.getElementById("main-content");
  if (main) main.style.transform = "";
};

/**
 * Every goal, let go into the night. The page drops away, the lanterns on it climb
 * through the clouds, and settle in a sky where the biggest bounty flies highest.
 * Scrolling down comes back to the rooftops of the festival.
 */
export function LanternSky({
  sectionRef,
  goals,
  bountyOf,
  soundOn,
  renderLantern,
  tipDialog,
  onClosed,
}: {
  /** The section whose lanterns climb and come back down. */
  sectionRef: RefObject<HTMLElement | null>;
  goals: SiteGoal[];
  bountyOf: (goal: SiteGoal) => number;
  soundOn: boolean;
  renderLantern: (goal: SiteGoal) => ReactNode;
  /** The tip form. It has to live in here to sit above the sky. */
  tipDialog: ReactNode;
  onClosed: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);
  const behindRef = useRef<HTMLCanvasElement>(null);
  const beforeRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"way" | "open">("way");
  const [filter, setFilter] = useState<GoalFilter>(() => (goals.some((g) => !g.claimed) ? "All" : "Claimed"));

  const props = useRef({ onClosed, soundOn });
  props.current = { onClosed, soundOn };
  const live = useRef({ raf: 0, t: 0, leaving: false, hush: () => {}, drift: null as Drift | null, clouds: null as CloudSea | null, bars: undefined as Bars | undefined, below: 0 });

  // Ranked once per visit, so a lantern does not jump away from under the visitor who raised it
  const [rank] = useState(() => new Map(goals.map((g) => [g.id, bountyOf(g)])));
  const flying = useMemo(
    () => filterGoals(goals, filter).sort((a, b) => (rank.get(b.id) ?? 0) - (rank.get(a.id) ?? 0)),
    [goals, filter, rank]
  );

  /** The painting is taller than the screen: the moon is at the top of the scroll, the town at the end. */
  const pan = useCallback(() => {
    const box = scrollRef.current;
    const view = viewRef.current;
    if (!box || !view) return;
    const far = box.scrollHeight - box.clientHeight;
    const at = far > 0 ? clamp(box.scrollTop / far) : 0;
    const room = view.offsetHeight - box.clientHeight;
    view.style.transform = `translate3d(0, ${-Math.min(room, at * room + live.current.below).toFixed(1)}px, 0)`;
    live.current.drift?.scrolled(box.scrollTop);
  }, []);

  /** Plans the flight of every lantern that can be seen from the pier or in the sky. */
  const board = useCallback((): Rider[] => {
    const section = sectionRef.current;
    const box = scrollRef.current;
    if (!section || !box) return [];
    // Turned back halfway, the page is still out of place
    const main = document.getElementById("main-content");
    if (main) main.style.transform = "";
    const vw = innerWidth;
    const vh = innerHeight;
    const spot = (r: DOMRect, k: number): Spot => ({ x: r.left + r.width / 2, y: r.top + r.height / 2, k });
    const riders: Rider[] = [];
    for (const el of box.querySelectorAll<HTMLElement>("[data-lantern]")) {
      el.style.transform = "";
      const r = el.getBoundingClientRect();
      const moored = section.querySelector<HTMLElement>(`[data-lantern="${CSS.escape(el.dataset.lantern!)}"]`)?.getBoundingClientRect();
      const seen = (at?: DOMRect) => Boolean(at?.width && at.bottom > 0 && at.top < vh);
      const onPage = seen(moored);
      // The rest wait out of sight until the ride is over
      el.style.visibility = onPage || seen(r) ? "" : "hidden";
      if (el.style.visibility) continue;
      const sky = spot(r, 1);
      const home = sky.y;
      sky.y = Math.min(vh * 1.7, Math.max(-vh * 0.7, sky.y));
      const page = onPage ? spot(moored!, moored!.width / r.width) : { x: sky.x, y: vh * 1.5, k: 0.5 };
      riders.push({ el, w: r.width, h: r.height, home, page, mid: { x: 0, y: 0, k: 0 }, sky, delay: 0, wait: 0 });
    }
    // In the clouds they already fly in the order they will hang in, so nothing crosses in the open
    const columns = new Map<number, Rider[]>();
    for (const rider of riders) {
      const at = Math.round(rider.sky.x / 40);
      columns.set(at, [...(columns.get(at) ?? []), rider]);
    }
    const rows = Math.max(1, ...Array.from(columns.values(), (c) => c.length));
    const tall = Math.max(1, ...riders.map((r) => r.h));
    const k = Math.min(0.66, (vh * 0.86) / (rows * tall));
    for (const column of columns.values()) {
      column
        .sort((a, b) => a.home - b.home)
        .forEach((rider, i) => {
          const one = columns.size === 1 ? (i % 2 ? 0.13 : -0.13) * vw * Math.min(1, rows - 1) : 0;
          const step = Math.sin(rider.sky.x * 0.013) * vh * 0.03;
          rider.mid = { x: vw / 2 + (rider.sky.x - vw / 2) * 0.86 + one, y: vh * 0.5 + (i - (column.length - 1) / 2) * tall * k * 1.06 + step, k };
          rider.delay = i * 0.02 + ((rider.sky.x * 0.0031) % 1) * 0.025;
          rider.wait = (rows - 1 - i) * 0.022 + ((rider.sky.x * 0.0047) % 1) * 0.02;
        });
    }
    return riders;
  }, [sectionRef]);

  const paint = useCallback(
    (t: number, riders: Rider[]) => {
      const L = live.current;
      const vh = innerHeight;
      const cam = climb(t);
      // The bars lift off the page and uncover the lanterns behind them as they go
      const gone = smooth(span(t, 0, 0.13));
      L.bars?.leave(gone);
      if (scrollRef.current && L.bars)
        scrollRef.current.style.clipPath =
          gone < 1 ? `inset(${(L.bars.head * (1 - gone)).toFixed(1)}px 0 ${(L.bars.tail * (1 - gone)).toFixed(1)}px)` : "";
      // The page only sinks as far as the clouds already cover it
      const main = document.getElementById("main-content");
      if (main) main.style.transform = cam > 0 ? `translate3d(0, ${(smooth(clamp(cloudFoot(cam))) * 0.6 * vh).toFixed(1)}px, 0)` : "";
      if (skyRef.current) skyRef.current.style.visibility = cam >= HIDDEN ? "visible" : "hidden";
      L.below = ((TOP - Math.max(HIDDEN, cam)) / (TOP - HIDDEN)) * SKY_RISE * vh;
      pan();
      L.drift?.rise(smooth(span(t, 0.04, 0.5)), cam * vh);

      const lights: Light[] = [];
      for (const { el, w, h, home, page, mid, sky, delay, wait: hold } of riders) {
        const up = inOut(span(t, 0.02 + delay, 0.5 + delay));
        const out = inOut(span(t, 0.44 + hold, 0.9 + hold));
        // Straight up at first: they only change places once they are in the clouds
        const over = inOut(span(t, 0.17 + delay, 0.52 + delay));
        const flying = up * (1 - out);
        const mix = (key: keyof Spot, on = up) => page[key] + (mid[key] - page[key]) * on + (sky[key] - mid[key]) * out;
        const k = mix("k");
        const x = mix("x", over) + Math.sin(t * 9 + delay * 90) * 16 * flying;
        // Free of the rope, a lantern dips before it climbs
        const dip = Math.sin(span(t, 0, 0.12 + delay) * Math.PI) * 12;
        const y = mix("y") + dip + Math.sin(t * 7 + delay * 70) * 12 * flying;
        const lean = Math.sin(t * 9 + delay * 90 + 1.1) * 4 * flying;
        el.style.transform = `translate3d(${(x - sky.x).toFixed(2)}px, ${(y - home).toFixed(2)}px, 0) rotate(${lean.toFixed(2)}deg) scale(${k.toFixed(4)})`;
        lights.push({ x, y: y + h * k * 0.02, r: w * k * 1.35 });
      }
      L.clouds?.draw(cam, lights);
    },
    [pan]
  );

  const settle = useCallback((riders: Rider[]) => {
    const L = live.current;
    restore(L.bars);
    riders.forEach(({ el }) => (el.style.transform = ""));
    scrollRef.current?.querySelectorAll<HTMLElement>("[data-lantern]").forEach((el) => (el.style.visibility = ""));
    if (scrollRef.current) scrollRef.current.style.clipPath = "";
    L.clouds?.clear();
  }, []);

  /** Runs the ride from where it is to `to`, then calls back. */
  const travel = useCallback(
    (to: 0 | 1, riders: Rider[], done: () => void) => {
      const L = live.current;
      cancelAnimationFrame(L.raf);
      let last = performance.now();
      const step = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        L.t = clamp(L.t + (to ? dt / UP_S : -dt / DOWN_S));
        paint(L.t, riders);
        if (L.t === to) return done();
        L.raf = requestAnimationFrame(step);
      };
      L.raf = requestAnimationFrame(step);
    },
    [paint]
  );

  const close = useCallback(() => {
    const L = live.current;
    const section = sectionRef.current;
    if (L.leaving) return;
    L.leaving = true;
    L.hush();
    if (!section || !L.clouds || reducedMotion()) {
      const fade = dialogRef.current?.animate({ opacity: [1, 0] }, { duration: 160, fill: "forwards" });
      if (fade) fade.onfinish = () => props.current.onClosed();
      else props.current.onClosed();
      return;
    }
    setPhase("way");
    if (props.current.soundOn) L.hush = playRise(DOWN_S);
    if (L.t === 1) {
      // A resized window can leave the page somewhere else entirely
      const moorings = section.querySelector("[data-lantern]")?.parentElement ?? section;
      const r = moorings.getBoundingClientRect();
      if (r.bottom < 200 || r.top > innerHeight - 160) moorings.scrollIntoView({ block: "center", behavior: "instant" });
    }
    const riders = board();
    if (L.t === 1 || !L.bars) L.bars = pageBars();
    travel(0, riders, () => {
      settle([]);
      delete section.dataset.released;
      props.current.onClosed();
    });
  }, [board, sectionRef, settle, travel]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const section = sectionRef.current;
    if (!dialog || !section) return;
    const L = live.current;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    let gone = false;
    L.leaving = false;
    L.t = 0;
    root.style.overflow = "hidden";
    dialog.showModal();
    dialog.focus({ preventScroll: true });
    pan();
    L.drift = canvasRef.current && driftingLanterns(canvasRef.current, reducedMotion());

    const arrive = () => {
      L.t = 1;
      delete section.dataset.released;
      setPhase("open");
      if (skyRef.current) skyRef.current.style.visibility = "visible";
      dialog.animate({ opacity: [0, 1] }, { duration: 200 });
    };
    if (reducedMotion()) {
      arrive();
    } else {
      const night = isNight();
      const riders = board();
      L.bars = pageBars();
      paint(0, riders);
      // The lanterns in here now stand exactly over the ones on the page
      section.dataset.released = "";
      if (props.current.soundOn) playSnap();
      const src = getComputedStyle(viewRef.current!).backgroundImage.match(/url\("(.+?)"\)/)?.[1];
      const painted = new Image();
      if (src) painted.src = src;
      const slow = wait(2500).then(() => null);
      void Promise.all([
        Promise.race([loadClouds(night), slow]),
        wait(SNAP_MS),
        src && Promise.race([painted.decode().catch(() => {}), slow]),
      ]).then(([art]) => {
        if (gone || L.leaving) return;
        // Without clouds there is nothing to climb through
        if (!art || !behindRef.current || !beforeRef.current) {
          settle(riders);
          return arrive();
        }
        L.clouds = cloudSea(behindRef.current, beforeRef.current, art, night);
        if (props.current.soundOn) L.hush = playRise(UP_S);
        travel(1, riders, () => {
          settle(riders);
          setPhase("open");
        });
      });
    }

    const onResize = () => pan();
    window.addEventListener("resize", onResize);
    return () => {
      gone = true;
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(L.raf);
      L.hush();
      L.drift?.stop();
      L.drift = null;
      restore(L.bars);
      delete section.dataset.released;
      root.style.overflow = overflow;
      dialog.close();
    };
    // The sky is opened once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
    pan();
  }, [filter, pan]);

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      aria-label="All goals"
      data-phase={phase}
      className={s.dialog}
      onCancel={(e) => {
        e.preventDefault();
        // Escape belongs to the tip form while it is open
        if (!tipDialog) close();
      }}
      onClose={(e) => {
        // Some browsers close it whatever onCancel says, e.g. on Android back
        if (!e.currentTarget.open && !live.current.leaving) props.current.onClosed();
      }}
    >
      <div ref={skyRef} aria-hidden="true" className={s.sky}>
        <div ref={viewRef} className={s.high} />
      </div>
      <canvas ref={behindRef} aria-hidden="true" className={s.clouds} />
      <canvas ref={canvasRef} aria-hidden="true" className={s.drift} />

      <div ref={scrollRef} className={s.scroll} onScroll={pan}>
        <header className={s.top}>
          <div>
            <h2>All goals</h2>
            <p>The bigger the bounty, the higher it flies.</p>
          </div>
          <GoalFilters filters={goalFilters(goals)} current={filter} onPick={setFilter} />
        </header>
        {flying.length ? (
          <ul className={s.flight}>
            {flying.map((goal) => (
              <li key={goal.id} data-lantern={goal.id}>
                {renderLantern(goal)}
              </li>
            ))}
          </ul>
        ) : (
          <p className={s.none}>No open goals in this category yet.</p>
        )}
        <div className={s.town}>
          <button type="button" onClick={close} className={`rubber-pill ${s.door}`}>
            Back to the festival
            <ChevronsDown aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
      </div>

      <canvas ref={beforeRef} aria-hidden="true" className={s.clouds} />

      <button type="button" onClick={close} aria-label="Close all goals" className={`rubber-pill ${s.close}`}>
        <X aria-hidden="true" className="h-5 w-5" />
      </button>
      {tipDialog}
    </dialog>
  );
}
