"use client";

import { memo, useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { calm } from "@/lib/calm";
import { getCanvasDpr } from "@/lib/perfProfile";
import { useStage } from "@/lib/stages";
import type { AdriftPose } from "./adriftPoseScene";
import { prepareCoupDeBurst } from "./CoupDeBurst";
import { NeedleSearch } from "./needleSearch";
import { AbyssalShadowsController } from "./oceanAbyssalShadows";
import { OceanWaterEngine } from "./oceanWaterEngine";
import { drawSurface, splashAt, trailTo, type WaterDroplet, type WaterRipple } from "./seaChartRipples";
import s from "./SeaChartAdrift.module.css";

/** Flattening of rings on the water; the sine of the camera's height in adriftPoseScene. */
const SQUASH = 0.8;
const PING_S = 1.5;
/** Waterline of the floating lid, as a share of its box. */
const LID_AT = 0.56;

interface Ping {
  heading: number;
  age: number;
  sure: boolean;
}

/**
 * The Voyage Sea Chart with nothing on it. A Log Pose floats on the same live
 * sea and hunts for an island: it watches whatever crosses the water, snaps to
 * anything that lands in it, then has second thoughts and goes on searching.
 */
export const SeaChartAdrift = memo(function SeaChartAdrift({
  sectionId, isDark, onFull,
}: { sectionId: string; isDark: boolean; onFull?: () => void }) {
  const stageRef = useRef<HTMLElement>(null);
  const seaRef = useRef<HTMLCanvasElement>(null);
  const foamRef = useRef<HTMLCanvasElement>(null);
  const poseRef = useRef<HTMLButtonElement>(null);
  const hostRef = useRef<HTMLSpanElement>(null);
  const { near, settled } = useStage(stageRef);
  const [ready, setReady] = useState(false);

  const dark = useRef(isDark);
  dark.current = isDark;
  const sea = useRef({
    engine: null as OceanWaterEngine | null,
    pose: null as AdriftPose | null,
    shadows: null as AbyssalShadowsController | null,
    needle: new NeedleSearch(),
    pointer: { x: 0, y: 0, px: 0, py: 0, active: false },
    ripples: [] as WaterRipple[],
    droplets: [] as WaterDroplet[],
    pings: [] as Ping[],
    w: 0,
    h: 0,
    lid: { x: 0, y: 0, r: 0 },
    /** How hard the lid is still rocking from the last splash, 0 to 1. */
    kick: 0,
    draw: null as (() => void) | null,
  });

  useEffect(() => {
    const stage = stageRef.current;
    const seaCanvas = seaRef.current;
    const foam = foamRef.current;
    if (!stage || !seaCanvas || !foam) return;
    const r = sea.current;
    r.shadows ??= new AbyssalShadowsController("adrift");
    const ctx = foam.getContext("2d");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let time = 0;
    let seen = false;
    let dirty = false;
    let bob = 0;
    let echo = 0;

    const boot = () => {
      r.engine = OceanWaterEngine.create(seaCanvas, dark.current);
      if (r.w) r.engine?.resize(r.w, r.h, window.devicePixelRatio || 1);
    };
    const measure = () => {
      const box = stage.getBoundingClientRect();
      r.w = stage.clientWidth;
      r.h = stage.clientHeight;
      const lid = poseRef.current?.getBoundingClientRect();
      if (lid) r.lid = { x: lid.left + lid.width / 2 - box.left, y: lid.top + lid.height * LID_AT - box.top, r: lid.width * 0.36 };
      dpr = getCanvasDpr(1.5);
      foam.width = Math.round(r.w * dpr);
      foam.height = Math.round(r.h * dpr);
      r.engine?.resize(r.w, r.h, window.devicePixelRatio || 1);
      r.pose?.resize();
    };

    const drawPings = (dt: number) => {
      if (!ctx) return;
      const reach = Math.max(130, Math.min(250, r.w * 0.2));
      for (let i = r.pings.length - 1; i >= 0; i--) {
        const ping = r.pings[i];
        ping.age += dt;
        const p = ping.age / PING_S;
        if (p >= 1) {
          r.pings.splice(i, 1);
          continue;
        }
        for (let ring = 0; ring < 3; ring++) {
          const q = p * 1.35 - ring * 0.15;
          if (q <= 0 || q >= 1) continue;
          const far = r.lid.r * 1.2 + reach * (1 - (1 - q) ** 1.8);
          const half = 0.4 - q * 0.1;
          const thick = (ping.sure ? 11 : 8) * (1 - q * 0.6);
          // A crescent of foam: full in the middle, thinning to nothing at both ends
          ctx.beginPath();
          for (let k = 0; k <= 40; k++) {
            const u = k <= 20 ? k / 10 - 1 : 3 - k / 10;
            const rim = far + (k <= 20 ? 1 : -1) * thick * 0.5 * (1 - u * u);
            const a = ping.heading + u * half;
            ctx.lineTo(r.lid.x + Math.sin(a) * rim, r.lid.y - Math.cos(a) * rim * SQUASH);
          }
          ctx.closePath();
          const a = Math.min(1, q * 8) * (1 - q) ** 1.2 * 0.95;
          ctx.fillStyle = ping.sure ? `rgba(255, 222, 120, ${a.toFixed(3)})` : `rgba(240, 253, 255, ${a.toFixed(3)})`;
          ctx.fill();
        }
      }
    };

    const frame = (dt: number, still: boolean) => {
      const { engine, needle, pointer, lid } = r;
      const night = dark.current;
      if (!still) {
        time += dt;
        r.kick = Math.max(0, r.kick - dt * 0.7);
        if (needle.update(dt)) {
          r.pings.push({ heading: needle.angle, age: 0, sure: needle.mode === "found" });
          echo = 0.001;
        }
        // The water feels the ping too: a bump running out along the heading
        if (echo > 0 && r.pings.length) {
          echo += dt;
          const { heading, age } = r.pings[r.pings.length - 1];
          const far = lid.r * 1.2 + age * 190;
          if (echo > 0.07 && age < 0.9) {
            echo = 0.001;
            engine?.addDrop(lid.x + Math.sin(heading) * far, lid.y - Math.cos(heading) * far * SQUASH, 13, 0.34);
          }
        }
        bob -= dt;
        if (bob <= 0) {
          bob = 0.78;
          const calmer = r.w < 900 ? 0.45 : 0.9;
          engine?.addDrop(lid.x, lid.y + lid.r * 0.3, 15, calmer);
        }
      } else {
        // No motion: the needle simply points at the last thing touched
        needle.rest();
        r.ripples.length = r.droplets.length = r.pings.length = 0;
      }
      engine?.render({
        dt,
        time,
        camY: 0,
        deltaCamY: 0,
        isDark: night,
        pointerX: pointer.x,
        pointerY: pointer.y,
        pointerActive: pointer.active,
        // No ship out here, so its lantern stays off the water
        shipX: -9999,
        shipY: -9999,
        shipSpeedNorm: 0,
        islands: [],
        shadows: r.shadows?.update({
          dt, time, camY: 0, stageW: r.w, stageH: r.h, worldOffsetLeft: 0, worldContentW: r.w,
          worldContentH: r.h, reducedMotion: still, engine,
        }),
        reducedMotion: still,
      });
      r.pose?.render({ dt, time, heading: needle.angle, sure: needle.mode === "found" ? 1 : 0, dark: night, still, kick: r.kick });

      const busy = r.ripples.length + r.droplets.length + r.pings.length > 0;
      if (ctx && (busy || dirty)) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, r.w, r.h);
        drawPings(dt);
        drawSurface(ctx, r.ripples, r.droplets, { dt, x: 0, y: 0, height: r.h, isDark: night });
        dirty = busy;
      }
    };

    const tick = (now: number) => {
      raf = 0;
      if (!seen || document.hidden) return;
      const dt = Math.max(0.004, Math.min(0.05, (now - last) / 1000));
      last = now;
      frame(dt, motion.matches);
      // With reduced motion the picture is redrawn only when something changes
      if (!motion.matches) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (raf || !seen || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    r.draw = wake;

    const lost = (e: Event) => {
      e.preventDefault();
      r.engine?.dispose();
      r.engine = null;
    };
    const restored = () => {
      boot();
      wake();
    };
    boot();
    measure();
    const resize = new ResizeObserver(() => {
      measure();
      wake();
    });
    resize.observe(stage);
    const io = new IntersectionObserver((entries) => {
      seen = Boolean(entries.at(-1)?.isIntersecting);
      wake();
    }, { rootMargin: "120px 0px" });
    io.observe(stage);
    seaCanvas.addEventListener("webglcontextlost", lost);
    seaCanvas.addEventListener("webglcontextrestored", restored);
    document.addEventListener("visibilitychange", wake);
    motion.addEventListener("change", wake);
    return () => {
      cancelAnimationFrame(raf);
      r.draw = null;
      resize.disconnect();
      io.disconnect();
      seaCanvas.removeEventListener("webglcontextlost", lost);
      seaCanvas.removeEventListener("webglcontextrestored", restored);
      document.removeEventListener("visibilitychange", wake);
      motion.removeEventListener("change", wake);
      r.engine?.dispose();
      r.engine = null;
    };
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!near || !host) return;
    const r = sea.current;
    let gone = false;
    Promise.all([import("./adriftPoseScene"), calm()])
      .then(([{ mountAdriftPose }]) => {
        if (gone) return;
        r.pose = mountAdriftPose(host, {
          onLost: () => setReady(false),
          onRestored: () => {
            setReady(true);
            r.draw?.();
          },
        });
        if (r.pose) {
          r.pose.render({ dt: 0.016, time: 0, heading: r.needle.angle, sure: 0, dark: dark.current, still: false, kick: 0 });
          setReady(true);
        }
        r.draw?.();
      })
      .catch((error) => console.error("Log Pose failed to start", error))
      .finally(settled);
    return () => {
      gone = true;
      r.pose?.dispose();
      r.pose = null;
      setReady(false);
    };
  }, [near, settled]);

  useEffect(() => sea.current.draw?.(), [isDark]);

  /** Heading from the Log Pose to a spot on the water. */
  const bearing = useCallback((x: number, y: number) => {
    const { lid } = sea.current;
    return Math.atan2(x - lid.x, -(y - lid.y) / SQUASH);
  }, []);

  const at = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const onMove = (e: PointerEvent<HTMLElement>) => {
    const r = sea.current;
    const { x, y } = at(e);
    trailTo(r.engine, r.pointer, x, y);
    if (Math.hypot(x - r.lid.x, (y - r.lid.y) / SQUASH) > r.lid.r * 1.05) r.needle.follow(bearing(x, y));
  };
  const onDown = (e: PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const r = sea.current;
    const { x, y } = at(e);
    r.engine?.addSplash(x, y, 0.95);
    r.shadows?.onSurfaceSplash(x, y);
    splashAt(r.ripples, r.droplets, x, y);
    r.needle.find(bearing(x, y));
    r.kick = Math.max(r.kick, 0.45);
    r.draw?.();
  };

  // Coming back from the full voyage: the splash of the landing throws up the Log Pose
  useEffect(() => {
    const pose = poseRef.current;
    if (!pose) return;
    const land = () => {
      const r = sea.current;
      r.kick = 1;
      r.engine?.addSplash(r.lid.x, r.lid.y, 1.85);
      r.draw?.();
    };
    pose.addEventListener("touchdown", land);
    return () => pose.removeEventListener("touchdown", land);
  }, []);

  const spin = () => {
    const r = sea.current;
    r.needle.spin();
    r.kick = 1;
    r.engine?.addSplash(r.lid.x, r.lid.y, 1.5);
    r.ripples.push({ x: r.lid.x, y: r.lid.y, age: 0, life: 1.7, maxR: r.lid.r * 1.9, alpha: 0.9, seed: Math.random() * 100, squash: SQUASH, rings: 2 });
    r.draw?.();
  };
  return (
    <section
      id={sectionId}
      ref={stageRef}
      aria-labelledby={`${sectionId}-title`}
      className={s.sea}
      onPointerMove={onMove}
      onPointerDown={onDown}
      onPointerLeave={() => (sea.current.pointer.active = false)}
    >
      <canvas ref={seaRef} aria-hidden="true" />
      <canvas ref={foamRef} aria-hidden="true" />
      <div className={s.layout}>
        <button ref={poseRef} type="button" onClick={spin} aria-label="Spin the Log Pose needle" data-ready={ready || undefined} data-landfall="" className={s.pose}>
          <span ref={hostRef} aria-hidden="true" />
        </button>
        <div className={s.words}>
          <h2 id={`${sectionId}-title`}>No upcoming events</h2>
          <p>The Log Pose is still searching for the next island.</p>
          {onFull && (
            <button type="button" data-voyage-switch="" className={s.full} onClick={onFull}
              onPointerEnter={prepareCoupDeBurst} onFocus={prepareCoupDeBurst}>
              Full voyage
            </button>
          )}
        </div>
      </div>
    </section>
  );
});
