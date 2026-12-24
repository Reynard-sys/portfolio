"use client";

import { memo, useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { getCanvasDpr, subscribePerfTier } from "@/lib/perfProfile";
import { SEA_CHART_DATED_EVENTS, SEA_CHART_DEFAULT_TODAY_DAY } from "./portfolioData";
import { fireArmamentClang, fireGear5Pop } from "./sakugaHelpers";
import { OceanWaterEngine, type OceanIslandAnchor } from "./oceanWaterEngine";
import { AbyssalShadowsController } from "./oceanAbyssalShadows";
import { drawOrganicSurfaceRipple, type WaterDroplet, type WaterRipple } from "./seaChartRipples";
import {
  buildLane,
  buildPorts,
  isPast,
  locate,
  locateDay,
  pointOnLeg,
  type Dock,
  type Lane,
  type Port,
} from "./seaChartRoute";
import { SeaChartDialog } from "./SeaChartDialog";
import { SeaChartPort } from "./SeaChartPort";
import { SeaChartRouteBar } from "./SeaChartRouteBar";
import styles from "./SeaChart.module.css";

const PORTS = buildPorts(SEA_CHART_DATED_EVENTS);
const TODAY = SEA_CHART_DEFAULT_TODAY_DAY;
const TODAY_AT = locateDay(TODAY, PORTS);
/** Share of an island picture above its waterline. Set by RISE in scripts/render-scenes/islands.js. */
const WATERLINE = 0.69;
const NO_LANE: Lane = { d: "", legs: [], docks: [] };

interface Reef {
  x: number;
  y: number;
  radius: number;
}
interface Chart {
  lane: Lane;
  reefs: Reef[];
  width: number;
  height: number;
  today: { x: number; y: number };
}
const EMPTY: Chart = { lane: NO_LANE, reefs: [], width: 1, height: 1, today: { x: 0, y: 0 } };

/** Position of an element inside the world, before any transform on it. */
function offsetIn(el: HTMLElement, world: HTMLElement) {
  let [x, y] = [0, 0];
  for (let node: HTMLElement | null = el; node && node !== world; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y };
}

/**
 * Voyage Sea Chart. CSS lays out the ports, this measures them, plots the
 * ship's lane between them, and sails it as the page scrolls. Scrolling never
 * re-renders React: the loop writes transforms and one custom property.
 */
export const V6SeaChartSection = memo(function V6SeaChartSection({
  sectionId,
  isDark,
  armamentOn = false,
  observationOn = false,
  onHoverReadout,
}: {
  sectionId: string;
  isDark: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  onHoverReadout?: (text: string) => void;
}) {
  const [chart, setChart] = useState<Chart>(EMPTY);
  const chartRef = useRef<Chart>(EMPTY);
  const [open, setOpen] = useState<Port | null>(null);
  const [burstTick, setBurstTick] = useState(0);
  // Changes only when the ship docks, leaves, or a new day begins
  const [hud, setHud] = useState({ docked: 0, next: 1, day: PORTS[0].dayNumber });
  const hudRef = useRef(hud);

  const runwayRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const shipPosRef = useRef<HTMLDivElement | null>(null);
  const shipRockRef = useRef<HTMLDivElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const waterCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const oceanEngineRef = useRef<OceanWaterEngine | null>(null);
  const abyssalShadowsRef = useRef<AbyssalShadowsController | null>(null);
  const isDarkRef = useRef<boolean>(isDark);
  isDarkRef.current = isDark;

  // Pointer over the water
  const pointerRef = useRef({
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    active: false,
  });

  /** Places the world and the ship for the current progress. */
  const drawRef = useRef<(() => void) | null>(null);

  // Layout is read on resize/enter and cached, never inside the frame or scroll loop
  const layoutRef = useRef({
    stageW: 1280,
    stageH: 760,
    /** Screen line that a port is centred on */
    centre: 400,
    worldOffsetLeft: 0,
    dpr: 1,
    rawDpr: 1,
    stageTop: 76,
    travel: 1,
    runwayDocTop: 0,
  });

  // Lazily-refreshed stage viewport rect so 120Hz pointermove never forces layout reads
  const stageRectRef = useRef({ left: 0, top: 0, dirty: true });

  const refreshRunwayBounds = useCallback(() => {
    const [runway, stage] = [runwayRef.current, stageRef.current];
    if (!runway || !stage) return;
    const stageTop = parseFloat(getComputedStyle(stage).top) || 0;
    const travel = Math.max(1, runway.clientHeight - stage.offsetHeight);
    const runwayDocTop = runway.getBoundingClientRect().top + window.scrollY + runway.clientTop;
    layoutRef.current.stageTop = stageTop;
    layoutRef.current.travel = travel;
    layoutRef.current.runwayDocTop = runwayDocTop;
    stageRectRef.current.dirty = true;
  }, []);

  const targetProgRef = useRef(0);
  const currentProgRef = useRef(0);
  const speedRef = useRef(0);
  const rockPhaseRef = useRef(0);
  const prevCamYRef = useRef<number | null>(null);
  const ripplesRef = useRef<WaterRipple[]>([]);
  const dropletsRef = useRef<WaterDroplet[]>([]);
  const lastEmitRef = useRef({ glWake: 0, glBob: 0 });
  const splashBurstQueueRef = useRef<number>(0);
  const isInViewportRef = useRef<boolean>(false);

  useEffect(() => {
    const measure = () => {
      const [stage, frame, bar, world] = [stageRef.current, frameRef.current, barRef.current, worldRef.current];
      if (!stage || !frame || !bar || !world) return;
      const stageW = stage.clientWidth;
      const stageH = stage.clientHeight;
      const compact = getComputedStyle(world.querySelector("li")!).display !== "grid";
      const coarse = window.matchMedia("(pointer: coarse)").matches || stageW < 768;
      const rawDpr = window.devicePixelRatio || 1;
      const dpr = coarse ? Math.min(1, getCanvasDpr(1)) : getCanvasDpr(1.5);
      // Room between the route bar and, on phones, the floating Voyage button
      const top = bar.offsetTop + bar.offsetHeight;
      const room = frame.clientHeight - top - (stageW >= 1280 ? 0 : compact ? 62 : stageH < 500 ? 46 : 0);

      const resized =
        layoutRef.current.stageW !== stageW ||
        layoutRef.current.stageH !== stageH ||
        layoutRef.current.dpr !== dpr ||
        layoutRef.current.rawDpr !== rawDpr;
      layoutRef.current.stageW = stageW;
      layoutRef.current.stageH = stageH;
      layoutRef.current.centre = top + room / 2;
      layoutRef.current.worldOffsetLeft = world.offsetLeft;
      layoutRef.current.dpr = dpr;
      layoutRef.current.rawDpr = rawDpr;
      refreshRunwayBounds();

      const canvas = waterCanvasRef.current;
      if (canvas && (resized || canvas.width <= 300)) {
        canvas.width = Math.max(1, Math.round(stageW * dpr));
        canvas.height = Math.max(1, Math.round(stageH * dpr));
        oceanEngineRef.current?.resize(stageW, stageH, rawDpr);
      }

      const width = world.clientWidth;
      const items = [...world.querySelectorAll<HTMLElement>("li")].map((li) => {
        const [island, dock, card] = [...li.children] as HTMLElement[];
        const box = (el: HTMLElement) => ({ ...offsetIn(el, world), w: el.offsetWidth, h: el.offsetHeight });
        return { island: box(island), dock: box(dock), card: box(card) };
      });
      const docks: Dock[] = items.map(({ island, dock, card }, i) => {
        const from = Math.min(island.y + island.h * 0.08, card.y);
        const to = Math.max(island.y + island.h, card.y + card.h);
        // A port taller than the screen keeps its card in view
        const focusY = to - from > room ? to + 10 - room / 2 : (from + to) / 2;
        const after = items[i + 1];
        const bend = !after
          ? { x: dock.x, y: dock.y }
          : compact
            ? { x: width / 2, y: (to + after.island.y) / 2 + 26 }
            : { x: width * (i % 2 ? 0.4 : 0.6), y: (dock.y + after.dock.y) / 2 };
        return { x: dock.x, y: dock.y, focusY, bend };
      });
      const lane = buildLane(docks);
      const leg = lane.legs[TODAY_AT.leg];
      const next: Chart = {
        lane,
        reefs: items.map(({ island }) => ({
          x: island.x + island.w / 2,
          y: island.y + island.h * WATERLINE,
          radius: island.w * 0.52,
        })),
        width,
        height: world.offsetHeight,
        today: compact || !leg ? docks[TODAY_AT.leg].bend : pointOnLeg(leg, TODAY_AT.sailed),
      };
      const last = chartRef.current;
      chartRef.current = next;
      if (last.lane.d !== lane.d || last.height !== next.height || last.width !== width) setChart(next);
      drawRef.current?.();
    };

    measure();
    const ro = new ResizeObserver(measure);
    for (const el of [stageRef.current, frameRef.current, barRef.current, worldRef.current]) if (el) ro.observe(el);
    const unsubTier = subscribePerfTier(measure);
    return () => {
      ro.disconnect();
      unsubTier();
    };
  }, [refreshRunwayBounds]);

  const readScroll = useCallback(() => {
    const { stageTop, travel, runwayDocTop } = layoutRef.current;
    const sailed = stageTop + window.scrollY - runwayDocTop;
    targetProgRef.current = Math.max(0, Math.min(1, sailed / travel));
  }, []);

  useEffect(() => {
    const onScroll = () => {
      stageRectRef.current.dirty = true;
      if (isInViewportRef.current) readScroll();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [readScroll]);

  const sailTo = useCallback((port: Port) => {
    const [runway, stage] = [runwayRef.current, stageRef.current];
    if (!runway || !stage) return;
    const top = parseFloat(getComputedStyle(stage).top) || 0;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top:
        runway.getBoundingClientRect().top +
        runway.clientTop +
        window.scrollY -
        top +
        port.progress * (runway.clientHeight - stage.offsetHeight),
      behavior: reduced ? "instant" : "smooth",
    });
  }, []);

  // Frame loop: the sea, the ship and the ripples. Stops when off-screen or hidden.
  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isCoarse =
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches;

    // Boot WebGL2 Ocean Water Engine & Restrained Underwater Abyssal Shadows
    if (!abyssalShadowsRef.current) {
      abyssalShadowsRef.current = new AbyssalShadowsController();
    }
    const glCanvas = glCanvasRef.current;
    let engine: OceanWaterEngine | null = null;
    if (glCanvas) {
      engine = OceanWaterEngine.create(glCanvas, isDarkRef.current);
      if (engine) {
        oceanEngineRef.current = engine;
        const { stageW, stageH, rawDpr } = layoutRef.current;
        engine.resize(stageW, stageH, rawDpr);
      }
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      if (oceanEngineRef.current) {
        oceanEngineRef.current.dispose();
        oceanEngineRef.current = null;
      }
    };
    const handleContextRestored = () => {
      if (!glCanvas) return;
      const restored = OceanWaterEngine.create(glCanvas, isDarkRef.current);
      if (restored) {
        oceanEngineRef.current = restored;
        const { stageW, stageH, rawDpr } = layoutRef.current;
        restored.resize(stageW, stageH, rawDpr);
      }
    };
    glCanvas?.addEventListener("webglcontextlost", handleContextLost);
    glCanvas?.addEventListener("webglcontextrestored", handleContextRestored);

    let rafId = 0;
    let running = false;
    let lastTime = performance.now();
    // Pre-allocated island anchor slots — zero per-frame object allocations
    const islandAnchorPool: OceanIslandAnchor[] = Array.from({ length: 6 }, () => ({
      x: 0,
      y: 0,
      radius: 0,
      emphasis: 0,
    }));
    const visibleIslandAnchors: OceanIslandAnchor[] = [];
    const lastShip = { x: 0, y: 0 };
    const ctx2d = waterCanvasRef.current?.getContext("2d") ?? null;
    let overlayDirty = false;

    const place = () => {
      const { lane } = chartRef.current;
      const at = locate(currentProgRef.current, PORTS);
      const leg = lane.legs[at.leg];
      if (!leg) return { x: 0, y: 0, camY: 0 };
      const { x, y } = pointOnLeg(leg, at.sailed);
      const [from, to] = [lane.docks[at.leg].focusY, lane.docks[at.leg + 1].focusY];
      const camY = from + (to - from) * at.sailed - layoutRef.current.centre;
      if (worldRef.current) worldRef.current.style.transform = `translate3d(0, ${(-camY).toFixed(2)}px, 0)`;
      if (shipPosRef.current) {
        shipPosRef.current.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%)`;
      }
      barRef.current?.style.setProperty("--route", at.route.toFixed(4));
      const next = Math.min(at.leg + 1, PORTS.length - 1);
      const last = hudRef.current;
      if (at.docked !== last.docked || at.day !== last.day || next !== last.next) {
        hudRef.current = { docked: at.docked, next, day: at.day };
        setHud(hudRef.current);
      }
      return { x, y, camY };
    };
    drawRef.current = place;

    const loop = (now: number) => {
      if (!running) return;
      const dt = Math.max(0.004, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;
      const tSec = now * 0.001;
      const darkNow = isDarkRef.current;

      // Ease toward the scroll position
      const prevProg = currentProgRef.current;
      const diff = targetProgRef.current - prevProg;
      currentProgRef.current =
        reduced || Math.abs(diff) < 0.00005 ? targetProgRef.current : prevProg + diff * (1 - Math.exp(-9.5 * dt));

      const { x: shipWorldX, y: shipWorldY, camY } = place();
      const { reefs, width: worldContentW, height: worldContentH } = chartRef.current;
      const { stageW, stageH, worldOffsetLeft, dpr } = layoutRef.current;
      const deltaCamY = prevCamYRef.current === null ? 0 : camY - prevCamYRef.current;
      prevCamYRef.current = camY;

      const moved = Math.hypot(shipWorldX - lastShip.x, shipWorldY - lastShip.y) / dt;
      lastShip.x = shipWorldX;
      lastShip.y = shipWorldY;
      speedRef.current += (moved - speedRef.current) * (1 - Math.exp(-12 * dt));
      const speedNorm = Math.min(1, speedRef.current / 900);

      // Waterline of the hull on the canvas
      const hull = stageW < 900 ? 28 : 46;
      const shipCanvasX = worldOffsetLeft + shipWorldX;
      const shipCanvasY = shipWorldY - camY + hull;

      if (shipRockRef.current && !reduced) {
        rockPhaseRef.current += dt * 1.9;
        const rock = Math.sin(rockPhaseRef.current) * 2.4;
        const bob = Math.cos(rockPhaseRef.current * 1.6) * 2.6;
        shipRockRef.current.style.transform = `translate3d(0, ${bob.toFixed(2)}px, 0) rotate(${rock.toFixed(2)}deg)`;
      }

      // 3. Real-Time WebGL2 Ocean Water Simulation + Refracted Abyssal Sea King & Marine Shadows!
      const glEngine = oceanEngineRef.current;
      const shadows = abyssalShadowsRef.current?.update({
        dt,
        time: tSec,
        camY,
        stageW,
        stageH,
        worldOffsetLeft,
        worldContentW,
        worldContentH,
        reducedMotion: reduced,
        engine: glEngine,
      });

      if (glEngine && stageW > 0 && stageH > 0) {
        if (!reduced) {
          // Physical Kelvin wake & bow-cut impulses injected by Thousand Sunny into WebGL2 wave solver
          if (speedNorm > 0.04 && now - lastEmitRef.current.glWake > 48) {
            lastEmitRef.current.glWake = now;
            const bowStrength = 0.52 + speedNorm * 0.68;
            glEngine.addDrop(shipCanvasX - 24, shipCanvasY - 4, 10.5, bowStrength);
            glEngine.addDrop(shipCanvasX + 24, shipCanvasY - 4, 10.5, bowStrength);
            glEngine.addDrop(shipCanvasX, shipCanvasY + 12, 12.5, -bowStrength * 0.52);
          }

          // Rhythmic hull-bobbing concentric wave rings around Sunny (like Catherine's floating ducks!)
          if (now - lastEmitRef.current.glBob > (speedNorm > 0.08 ? 380 : 720)) {
            lastEmitRef.current.glBob = now;
            // The same swell fills far more of a phone's screen, so it is gentler there
            const bobStrength = (stageW < 900 ? 0.4 : 1) * (0.68 + speedNorm * 0.34);
            glEngine.addDrop(shipCanvasX, shipCanvasY + 4, 12.0, bobStrength);
            glEngine.addDrop(shipCanvasX - 18, shipCanvasY + 2, 9.0, bobStrength * 0.48);
            glEngine.addDrop(shipCanvasX + 18, shipCanvasY + 2, 9.0, bobStrength * 0.48);
          }
        }

        visibleIslandAnchors.length = 0;
        for (let i = 0; i < reefs.length; i++) {
          if (visibleIslandAnchors.length >= 6) break;
          const reef = reefs[i];
          const y = reef.y - camY;
          if (y < -260 || y > stageH + 260) continue;
          const slot = islandAnchorPool[visibleIslandAnchors.length];
          slot.x = worldOffsetLeft + reef.x;
          slot.y = y;
          slot.radius = reef.radius;
          slot.emphasis = i === hudRef.current.docked ? 1 : 0;
          visibleIslandAnchors.push(slot);
        }

        // Process Coup de Burst shockwaves into WebGL2 immediately
        if (splashBurstQueueRef.current > 0) {
          glEngine.addSplash(shipCanvasX, shipCanvasY, 1.85);
        }

        glEngine.render({
          dt,
          time: tSec,
          camY,
          deltaCamY,
          isDark: darkNow,
          pointerX: pointerRef.current.x,
          pointerY: pointerRef.current.y,
          pointerActive: pointerRef.current.active,
          shipX: shipCanvasX,
          shipY: shipCanvasY,
          shipSpeedNorm: speedNorm,
          islands: visibleIslandAnchors,
          shadows,
          reducedMotion: reduced,
        });
      }

      // 4. Lightweight 2D Surface Overlay:
      // Skip clearRect & compositing completely when no surface ripples/droplets are active!
      const hasOverlayWork =
        ripplesRef.current.length > 0 ||
        dropletsRef.current.length > 0 ||
        splashBurstQueueRef.current > 0;

      if (ctx2d && stageW > 0 && stageH > 0 && (hasOverlayWork || overlayDirty)) {
        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx2d.clearRect(0, 0, stageW, stageH);

        // (A) Coup de Burst tap burst
        if (!reduced) {
          // Coup de Burst radial splash explosion on tap!
          while (splashBurstQueueRef.current > 0) {
            splashBurstQueueRef.current -= 1;
            ripplesRef.current.push({
              x: shipWorldX,
              y: shipWorldY + hull,
              age: 0,
              life: 1.85,
              maxR: 158,
              alpha: 0.95,
              seed: Math.random() * 100,
              squash: 0.38,
              rings: 2,
            });
            const dropCount = isCoarse ? 12 : 18;
            for (let i = 0; i < dropCount; i++) {
              const ang = (Math.PI * 2 * i) / dropCount + Math.random() * 0.25;
              const spd = 65 + Math.random() * 115;
              dropletsRef.current.push({
                x: shipWorldX + Math.cos(ang) * 20,
                y: shipWorldY + hull + Math.sin(ang) * 10,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd * 0.65 - 28,
                size: 3.4 + Math.random() * 3.8,
                age: 0,
                life: 0.65 + Math.random() * 0.35,
              });
            }
          }
        } else {
          splashBurstQueueRef.current = 0;
        }

        // (B) Render Crisp Broken Concentric Surface Ripple Rings (Catherine pixelfx feel!)
        for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
          const rp = ripplesRef.current[i];
          rp.age += dt;
          if (rp.age >= rp.life) {
            ripplesRef.current.splice(i, 1);
            continue;
          }
          const rx = worldOffsetLeft + rp.x;
          const ry = rp.y - camY;
          if (ry < -180 || ry > stageH + 180) continue;
          drawOrganicSurfaceRipple(ctx2d, rx, ry, rp, darkNow);
        }

        // (C) Render Click & Coup de Burst Water Droplets
        for (let i = dropletsRef.current.length - 1; i >= 0; i--) {
          const d = dropletsRef.current[i];
          d.age += dt;
          if (d.age >= d.life) {
            dropletsRef.current.splice(i, 1);
            continue;
          }
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.vy += 140 * dt;
          const frac = 1 - d.age / d.life;
          const dx = worldOffsetLeft + d.x;
          const dy = d.y - camY;

          ctx2d.beginPath();
          ctx2d.arc(dx, dy, d.size * (0.45 + frac * 0.65), 0, Math.PI * 2);
          ctx2d.fillStyle = `rgba(255, 255, 255, ${(frac * 0.92).toFixed(2)})`;
          ctx2d.fill();
          ctx2d.strokeStyle = `rgba(125, 211, 252, ${(frac * 0.72).toFixed(2)})`;
          ctx2d.lineWidth = 1.1;
          ctx2d.stroke();
        }

        overlayDirty = ripplesRef.current.length > 0 || dropletsRef.current.length > 0;
      }

      rafId = requestAnimationFrame(loop);
    };

    const syncRunningState = () => {
      const shouldRun = isInViewportRef.current && !document.hidden;
      if (stageRef.current) {
        stageRef.current.dataset.seaActive = shouldRun ? "on" : "off";
      }
      if (shouldRun && !running) {
        running = true;
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      } else if (!shouldRun && running) {
        running = false;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      }
    };

    place();

    const runway = runwayRef.current;
    const io =
      runway && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries.at(-1);
              if (!entry) return;
              isInViewportRef.current = entry.isIntersecting;
              if (entry.isIntersecting) {
                // Refresh cached runway bounds in case content above changed height
                refreshRunwayBounds();
                // Arriving by link or jump: start from here, not from the last visit
                readScroll();
                if (!running) currentProgRef.current = targetProgRef.current;
              }
              syncRunningState();
            },
            { rootMargin: "220px 0px" }
          )
        : null;

    if (io && runway) {
      io.observe(runway);
    } else {
      isInViewportRef.current = true;
      syncRunningState();
    }

    document.addEventListener("visibilitychange", syncRunningState);

    return () => {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      io?.disconnect();
      document.removeEventListener("visibilitychange", syncRunningState);
      glCanvas?.removeEventListener("webglcontextlost", handleContextLost);
      glCanvas?.removeEventListener("webglcontextrestored", handleContextRestored);
      if (oceanEngineRef.current) {
        oceanEngineRef.current.dispose();
        oceanEngineRef.current = null;
      }
    };
  }, [readScroll, refreshRunwayBounds]);

  // Interactive pointer ripples & click splashes on the living WebGL2 ocean!
  const handleOceanPointerMove = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage) return;
    if (stageRectRef.current.dirty) {
      const rect = stage.getBoundingClientRect();
      stageRectRef.current.left = rect.left;
      stageRectRef.current.top = rect.top;
      stageRectRef.current.dirty = false;
    }
    const x = e.clientX - stageRectRef.current.left;
    const y = e.clientY - stageRectRef.current.top;
    const ptr = pointerRef.current;
    if (!ptr.active) {
      ptr.px = x;
      ptr.py = y;
    }

    const dist = Math.hypot(x - ptr.px, y - ptr.py);
    const steps = Math.min(14, Math.floor(dist / 8));
    const engine = oceanEngineRef.current;
    if (engine && steps > 0) {
      const speed = Math.min(1, dist / 55);
      const strength = (0.14 + 0.28 * speed) / Math.max(1, steps * 0.34);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const sx = ptr.px + (x - ptr.px) * t;
        const sy = ptr.py + (y - ptr.py) * t;
        engine.addDrop(sx, sy, 10.5, strength);
      }
      ptr.px = x;
      ptr.py = y;
    }

    ptr.x = x;
    ptr.y = y;
    ptr.active = true;
  }, []);

  const handleOceanPointerDown = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    // Let clicks on cards, islands, ship, and HUD buttons pass cleanly without duplicate splash clutter
    if (target?.closest("button, a, [role='button']")) return;

    const stage = stageRef.current;
    if (!stage) return;
    if (stageRectRef.current.dirty) {
      const rect = stage.getBoundingClientRect();
      stageRectRef.current.left = rect.left;
      stageRectRef.current.top = rect.top;
      stageRectRef.current.dirty = false;
    }
    const x = e.clientX - stageRectRef.current.left;
    const y = e.clientY - stageRectRef.current.top;

    const { worldOffsetLeft } = layoutRef.current;
    const camY = prevCamYRef.current ?? 0;

    oceanEngineRef.current?.addSplash(x, y, 0.95);

    // Spawn a crisp concentric broken surface ripple ring + tiny water droplets at click spot!
    const wx = x - worldOffsetLeft;
    const wy = y + camY;
    abyssalShadowsRef.current?.onSurfaceSplash(wx, wy);

    if (ripplesRef.current.length < 28) {
      ripplesRef.current.push({
        x: wx,
        y: wy,
        age: 0,
        life: 1.55,
        maxR: 68,
        alpha: 0.85,
        seed: Math.random() * 100,
        squash: 0.44,
        rings: 2,
      });
    }
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
      const spd = 28 + Math.random() * 44;
      dropletsRef.current.push({
        x: wx,
        y: wy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.5 - 38,
        size: 1.8 + Math.random() * 2.0,
        age: 0,
        life: 0.42 + Math.random() * 0.2,
      });
    }
  }, []);

  const handleOceanPointerLeave = useCallback(() => {
    pointerRef.current.active = false;
  }, []);

  const handleSail = useCallback(
    (port: Port, el: Element) => {
      setOpen(null);
      sailTo(port);
      fireGear5Pop(el, { sfxText: "LAND HO!!", withDonut: true });
    },
    [sailTo]
  );

  const handleOpen = useCallback(
    (port: Port, card: Element) => {
      const past = isPast(port, TODAY);
      if (armamentOn) fireArmamentClang(card, past ? "INSIGHTS · KOKA!" : "EVENT BRIEF · KOKA!");
      else fireGear5Pop(card, { sfxText: past ? "LOGBOOK!!" : "NEXT PORT!!", withBurst: true });
      setOpen(port);
    },
    [armamentOn]
  );

  const handleBurst = useCallback((el: Element) => {
    setBurstTick((t) => t + 1);
    splashBurstQueueRef.current += 1;
    fireGear5Pop(el, { sfxText: "COUP DE BURST!", withBurst: true, withDonut: true });
  }, []);

  const handleCloseDialog = useCallback(() => setOpen(null), []);

  const headingId = `${sectionId}-title`;
  const readout =
    hud.docked >= 0
      ? `DOCKED · ${PORTS[hud.docked].islandName}`
      : `OPEN SEA · DAY ${hud.day} · Bound for ${PORTS[hud.next].islandName}`;

  return (
    <section
      id={sectionId}
      ref={runwayRef}
      aria-labelledby={headingId}
      className={styles.section}
      style={{ "--legs": PORTS.length - 1 } as CSSProperties}
    >
      <div
        ref={stageRef}
        data-sea-active="off"
        onPointerMove={handleOceanPointerMove}
        onPointerDown={handleOceanPointerDown}
        onPointerLeave={handleOceanPointerLeave}
        onMouseEnter={() => onHoverReadout?.(readout)}
        onMouseLeave={() => onHoverReadout?.("OBSERVATION · X-RAY INVERT")}
        className={styles.stage}
      >
        <canvas ref={glCanvasRef} aria-hidden="true" />
        <canvas ref={waterCanvasRef} aria-hidden="true" />

        <div ref={frameRef} className={styles.frame}>
          <SeaChartRouteBar
            ref={barRef}
            ports={PORTS}
            docked={hud.docked}
            next={hud.next}
            day={hud.day}
            today={TODAY}
            todayRoute={TODAY_AT.route}
            headingId={headingId}
            onSail={handleSail}
          />
        </div>

        <div ref={worldRef} className={styles.world}>
          <svg
            viewBox={`0 0 ${chart.width} ${chart.height}`}
            preserveAspectRatio="none"
            className={styles.lane}
            aria-hidden="true"
          >
            <clipPath id={`${sectionId}-sailed`}>
              <rect x={-40} y={-40} width={chart.width + 80} height={chart.today.y + 40} />
            </clipPath>
            <clipPath id={`${sectionId}-ahead`}>
              <rect x={-40} y={chart.today.y} width={chart.width + 80} height={chart.height} />
            </clipPath>
            <path d={chart.lane.d} className={styles.bed} />
            <path d={chart.lane.d} className={styles.sailed} clipPath={`url(#${sectionId}-sailed)`} />
            <path d={chart.lane.d} className={styles.ahead} clipPath={`url(#${sectionId}-ahead)`} />
          </svg>

          <div
            className={styles.buoy}
            style={{ transform: `translate(${chart.today.x}px, ${chart.today.y}px)` }}
          >
            <svg viewBox="0 0 34 46" fill="none" aria-hidden="true">
              <ellipse cx="15" cy="38" rx="14" ry="6" fill="#ffffff" opacity="0.5" />
              <path d="M15 30V4" stroke="#0b2a45" strokeWidth="3" strokeLinecap="round" />
              <path d="M15 4h16l-5 6 5 6H15Z" fill="#fbbf24" stroke="#0b2a45" strokeWidth="2.5" strokeLinejoin="round" />
              <path d="M6 37c0-6 4-10 9-10s9 4 9 10c-3 3-15 3-18 0Z" fill="#d9372b" stroke="#0b2a45" strokeWidth="2.5" />
              <path d="M7 34c4 2 12 2 16 0" stroke="#ffffff" strokeWidth="3" />
            </svg>
            <span className={styles.name}>Today</span>
          </div>

          <ol>
            {PORTS.map((port) => (
              <SeaChartPort
                key={port.id}
                port={port}
                past={isPast(port, TODAY)}
                today={TODAY}
                isDark={isDark}
                armamentOn={armamentOn}
                observationOn={observationOn}
                onSail={handleSail}
                onOpen={handleOpen}
              />
            ))}
          </ol>

          <div ref={shipPosRef} className={styles.ship}>
            <sakuga-tooltip wrap="true" placement="top" text="Coup de Burst!" className="inline-flex">
              <button type="button" onClick={(e) => handleBurst(e.currentTarget)} aria-label="Fire the Thousand Sunny's Coup de Burst">
                <span ref={shipRockRef} className="block will-change-transform" style={{ transformOrigin: "50% 82%" }}>
                  <span key={burstTick} className={`block ${burstTick > 0 ? "animate-g5-boing" : ""}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/images/thousand-sunny.webp" alt="" width={132} height={160} decoding="async" draggable={false} />
                  </span>
                </span>
              </button>
            </sakuga-tooltip>
          </div>
        </div>
      </div>

      <SeaChartDialog
        port={open}
        today={TODAY}
        isDark={isDark}
        onClose={handleCloseDialog}
        docked={open !== null && open.index === hud.docked}
        onSail={handleSail}
      />
    </section>
  );
});
