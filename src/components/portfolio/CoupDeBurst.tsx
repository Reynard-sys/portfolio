"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { calm } from "@/lib/calm";
import { getDetailTier } from "@/lib/perfProfile";
import { whenStagesReady } from "@/lib/stages";
import type { BurstScene } from "./coupDeBurstScene";
import s from "./CoupDeBurst.module.css";

const LIMIT = 7000;
const FADE = 160;
const QUICK = 100;
/** The painted launch: when its clouds fill the screen, and how long they take to clear. */
const PAINTED = { cover: 960, land: 520 };
const ROWS = Array.from({ length: 12 }, (_, i) => i);
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)");
const builders = new Set<() => void>();

/** Call as the voyage switch approaches the viewport, or on focus / hover. */
export function prepareCoupDeBurst() {
  builders.forEach((build) => build());
}

export interface BurstMetrics {
  total: number;
  covered: number;
  average: number;
  worst: number;
}

interface Props {
  trip: { direction: "out" | "back" } | null;
  isDark: boolean;
  onCovered: () => void | Promise<void>;
  onDone: () => void;
  forceSimple?: boolean;
  onMetrics?: (metrics: BurstMetrics) => void;
}

export function CoupDeBurst(props: Props) {
  const overlay = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<BurstScene | null>(null);
  const painting = useRef<HTMLDivElement>(null);
  const [wanted, setWanted] = useState(false);
  const current = useRef(props);
  const direction = props.trip?.direction;
  useLayoutEffect(() => { current.current = props; });

  useEffect(() => {
    let alive = true;
    let building = false;
    function discard() {
      scene.current?.dispose();
      scene.current = null;
    }
    const canBuild = () => alive && !current.current.forceSimple && !current.current.trip
      && !reduced().matches && getDetailTier() !== "low";
    async function build() {
      // The painted launch stands in wherever the scene cannot run
      setWanted(true);
      if (building || scene.current || !canBuild()) return;
      building = true;
      try {
        const { mountBurst } = await import("./coupDeBurstScene");
        await calm();
        if (canBuild() && host.current) {
          scene.current = mountBurst(host.current, () => current.current.isDark, discard);
        }
      } catch {
        discard();
      } finally {
        building = false;
      }
    }
    builders.add(build);
    return () => {
      alive = false;
      builders.delete(build);
      discard();
    };
  }, []);

  // A direction change retires all clocks and continuations of the old trip.
  // Re-rendering the same direction (including the chart swap) leaves it alone.
  useLayoutEffect(() => {
    if (!direction || !overlay.current) return;
    const root = overlay.current;
    const motion = reduced();
    const scale = direction === "out" ? 1 : .65;
    const start = performance.now();
    let live = !current.current.forceSimple && !motion.matches && getDetailTier() !== "low"
      && !!scene.current?.ready;
    const pictures = [...(painting.current?.querySelectorAll("img") ?? [])];
    let painted = !live && !motion.matches && pictures.length > 0
      && pictures.every((img) => img.complete && img.naturalWidth > 0);
    let coverAt = live ? 1220 * scale : painted ? PAINTED.cover * scale : FADE;
    let covered = -1, landing = -1, duration = 0;
    let stopped = false, hurried = false, ready = false;
    let frame = 0, last = start, frames = 0, worst = 0;
    let quickEnd = Infinity;
    const focus = document.activeElement;
    const html = document.documentElement.style, body = document.body.style;
    const htmlOverflow = html.overflow, bodyOverflow = body.overflow;
    html.overflow = body.overflow = "hidden";
    root.dataset.phase = "enter";
    root.toggleAttribute("data-live", live);
    root.toggleAttribute("data-painted", painted);

    function simple() {
      live = painted = false;
      root.removeAttribute("data-live");
      root.removeAttribute("data-painted");
      coverAt = Math.min(coverAt, performance.now() - start + QUICK);
    }
    function skip() {
      // Painted clouds are already clearing the new chart
      if (hurried || (painted && landing >= 0)) return;
      hurried = true;
      if (landing >= 0) {
        const elapsed = performance.now() - start;
        if (landing + duration - elapsed > QUICK) {
          root.dataset.phase = "quick";
          quickEnd = elapsed + QUICK;
        }
      } else if (covered < 0) {
        simple();
        root.dataset.phase = "skip";
      }
    }
    function key(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        skip();
      } else if (event.key === "Tab" || event.key === " " || event.key === "Enter") {
        event.preventDefault();
      }
    }
    root.addEventListener("click", skip);
    window.addEventListener("keydown", key, { capture: true });
    motion.addEventListener("change", simple);

    function stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame);
      clearTimeout(coverGuard);
      clearTimeout(deadline);
      root.removeEventListener("click", skip);
      window.removeEventListener("keydown", key, { capture: true });
      motion.removeEventListener("change", simple);
      root.removeAttribute("data-phase");
      root.removeAttribute("data-live");
      root.removeAttribute("data-painted");
      html.overflow = htmlOverflow;
      body.overflow = bodyOverflow;
      if (focus instanceof HTMLElement && focus.isConnected && document.activeElement === document.body) {
        focus.focus({ preventScroll: true });
      }
    }
    function finish() {
      if (stopped) return;
      const total = performance.now() - start;
      stop();
      current.current.onMetrics?.({
        total, covered: (landing < 0 ? total : landing) - covered,
        average: frames ? (last - start) / frames : 0, worst,
      });
      current.current.onDone();
    }
    async function swap() {
      try {
        await current.current.onCovered();
      } catch {
        // A failed destination must still release the curtain.
      }
      if (stopped) return;
      await whenStagesReady(Math.max(0, LIMIT - (performance.now() - start)));
      ready = true;
    }
    function cover(elapsed: number) {
      clearTimeout(coverGuard);
      root.dataset.phase = "covered";
      covered = elapsed;
      void swap();
    }
    // A suspended frame loop still gets an opaque CSS curtain before the swap.
    const coverGuard = window.setTimeout(() => {
      simple();
      cover(performance.now() - start);
    }, coverAt + 150);
    const deadline = window.setTimeout(finish, LIMIT);

    function tick() {
      const now = performance.now();
      const elapsed = now - start;
      const dt = now - last;
      worst = Math.max(worst, dt);
      frames++;
      last = now;
      if (live && !scene.current) simple();
      if (landing < 0 && covered >= 0) {
        const length = hurried ? QUICK : live ? 500 * scale : painted ? PAINTED.land * scale : FADE;
        if ((ready && (!live || hurried || elapsed >= 1500 * scale)) || elapsed >= LIMIT - length) {
          landing = elapsed;
          duration = length;
          root.dataset.phase = hurried ? "quick" : live || painted ? "land" : "fade";
        }
      }
      const land = landing < 0 ? 0 : Math.min(1, (elapsed - landing) / duration);
      if (live && scene.current) {
        try {
          // A skip from full cover fades out of the clouds. If the descent
          // already started, let it continue underneath the shorter fade.
          const descent = hurried && quickEnd === Infinity ? 0 : land;
          scene.current.draw(Math.min(elapsed / (1000 * scale), 1.22), elapsed / 1000,
            descent, current.current.isDark, Math.min(dt / 1000, .05));
        } catch {
          scene.current.dispose();
          scene.current = null;
          simple();
        }
      }
      if (covered < 0 && elapsed >= coverAt) cover(elapsed);
      if (stopped) return;
      if (land >= 1 || elapsed >= quickEnd) finish();
      else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return stop;
  }, [direction]);

  const night = props.isDark ? "-night" : "";
  const picture = (name: "ship" | "cloud", className: string, row?: number) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img key={row} className={className} style={row ? { top: `calc(var(--step) * ${row})` } : undefined} src={`/textures/burst-${name}${night}.webp`} alt="" decoding="async" />
  );

  return (
    <div ref={overlay} className={s.overlay} data-night={props.isDark || undefined}
      data-back={direction === "back" || undefined} onMouseDown={(e) => e.preventDefault()}>
      <div ref={host} className={s.view} aria-hidden="true" />
      {wanted && (
        <div ref={painting} className={s.painted} aria-hidden="true">
          <div className={s.launch}>
            {picture("cloud", s.far)}
            <i className={s.ring} />
            <div className={s.ship}>
              <i className={s.blast} />
              <i className={s.trail} />
              {picture("ship", s.hull)}
            </div>
            {picture("cloud", s.spray)}
          </div>
          <div className={s.sweep}>
            <div className={s.drift}>{ROWS.map((row) => picture("cloud", s.row, row))}</div>
          </div>
        </div>
      )}
      <p className={s.status} role="status">
        {direction && (direction === "out" ? "Setting course for the full voyage" : "Returning to the current voyage")}
      </p>
      <span className={s.skip} aria-hidden="true">Skip <kbd>Esc</kbd></span>
    </div>
  );
}
