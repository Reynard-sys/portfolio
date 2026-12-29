"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { BookOpen, Crosshair, Flag, Flame, Heart, Maximize2, Minus, Pin, Plus, Skull, Star } from "lucide-react";
import { allies, depthAtY, kit, SEA_Y, world, WORLD_H, WORLD_W, type Item, type Zone } from "./world";
import { onTurn, upright } from "../../turn/turn";
import type { Run } from "./run";
import { charted, inkRegion, noise, objectiveOf, regionAt, regions, route, rumours, vellum, type Ink } from "./atlasInk";
export { objectiveOf };
import { BIOME_COLOR, BOSS_NAMES, itemColor } from "./PrisonMap";
import s from "./Atlas.module.css";

/*
 * The chart on M: one sheet of sea-stained vellum, inked by the prisoner who walked it first.
 * Everything on it is drawn on one canvas, so panning only ever moves the camera.
 */

type Cam = { x: number; y: number; k: number };
type PinIcon = "star" | "skull" | "heart" | "flag";
type CustomPin = { id: string; x: number; y: number; icon: PinIcon };
type Layer = "rest" | "keeper" | "ally" | "gear" | "lock" | "way" | "path";

const PINS_KEY = "arcade:escape:pins:3";
export const MAX_PINS = 100;
const IDLE_PULSE_MS = 67; // 15 Hz idle ember pulse when camera & intro have settled
const PINS: { id: PinIcon; label: string; color: string; Icon: typeof Star }[] = [
  { id: "star", label: "Star", color: "#ffd66b", Icon: Star },
  { id: "skull", label: "Danger", color: "#ff7676", Icon: Skull },
  { id: "heart", label: "Shelter", color: "#ff8fb1", Icon: Heart },
  { id: "flag", label: "Marker", color: "#76f7d6", Icon: Flag },
];
const KEYS: { id: Layer; label: string; glyph: Glyph; color: string }[] = [
  { id: "rest", label: "Rest points", glyph: "rest", color: "#7ef0cd" },
  { id: "keeper", label: "Keepers", glyph: "keeper", color: "#ff8d78" },
  { id: "ally", label: "Prisoners", glyph: "ally", color: "#ffd27a" },
  { id: "gear", label: "Gear and finds", glyph: "gear", color: "#9fe2f5" },
  { id: "lock", label: "Locked ways", glyph: "lock", color: "#ffae6b" },
  { id: "way", label: "Shortcuts and footholds", glyph: "way", color: "#d9cfae" },
  { id: "path", label: "Your steps and the ember’s trail", glyph: "ember", color: "#ffb04d" },
];
const SHORTCUTS = [
  { x1: 3720, y1: 2120, x2: 3720, y2: 2420, flag: "Short12" },
  { x1: 1360, y1: 10160, x2: 1360, y2: 12080, flag: "Short45" },
  { x1: 4240, y1: 360, x2: 4560, y2: 1520, flag: "gate:armory" },
] as const;

const DISTRICTS: { name: string; depth: string; accent: string; has: (z: Zone) => boolean }[] = [
  { name: "Crimson Hell", depth: "Level 1", accent: "#ff9a90", has: (z) => z.floor === 1 },
  { name: "Wild Beast Hell", depth: "Level 2", accent: "#86e0d0", has: (z) => z.floor === 2 },
  { name: "Starvation Hell", depth: "Level 3", accent: "#f7cf7d", has: (z) => z.floor === 3 },
  { name: "Blazing Hell", depth: "Level 4", accent: "#ffa56c", has: (z) => z.floor === 4 },
  { name: "Freezing Hell", depth: "Level 5", accent: "#95ddfb", has: (z) => z.floor === 5 },
  { name: "Newkama Land", depth: "Level 5.5", accent: "#ffafd6", has: (z) => z.floor === 6 },
  { name: "Eternal Hell", depth: "Level 6", accent: "#cfb0ff", has: (z) => z.floor === 7 },
  { name: "Poison Chase", depth: "6 to 4", accent: "#ff86a0", has: (z) => z.floor === 8 },
  { name: "Warden’s Stand", depth: "4 to 3", accent: "#ff9f80", has: (z) => z.floor === 9 },
  { name: "The Great Riot", depth: "2 to 1", accent: "#ffbc7a", has: (z) => z.id === "station" || z.id === "riot" },
  { name: "Abyssal Ascent", depth: "The way out", accent: "#ff8a68", has: (z) => ["threshold", "throat", "bulkhead"].includes(z.id) },
  { name: "Gates of Justice", depth: "Sea level", accent: "#ffe59a", has: (z) => z.floor === 11 },
];

const HAND = `"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif`;
const BONE = "#eee3c6";
const SHEET = "#0d1519";
const MAX_K = 0.62;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (u: number) => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); };

// ---------------------------------------------------------------- marks, on a 20 unit square
type Glyph = "rest" | "keeper" | "ally" | "gear" | "lock" | "way" | "ember" | PinIcon;
const MARK: Record<Glyph, string> = {
  // A hammock slung between two posts, under a lamp
  rest: "M-9,-6 V8 M9,-6 V8 M-9,-1 Q0,9 9,-1 M-6,2.2 Q0,7 6,2.2 M0,-9 V-6 M0,-6 L2.4,-3 L0,0 L-2.4,-3 Z",
  // A helm with a spiked crest
  keeper: "M-7,9 L-6,-2 Q-5,-6 0,-6 Q5,-6 6,-2 L7,9 L0,5.4 Z M0,-6 V-11 M-4.6,-4.8 L-8.6,-9 M4.6,-4.8 L8.6,-9 M-3.4,0 H3.4 M0,0 V3",
  // Two hands breaking a chain
  ally: "M-4,-7 a3.2,3.2 0 1 0 .1,0 M4.4,-4 a2.6,2.6 0 1 0 .1,0 M-9,8 Q-9,1 -4,1 Q0,1 1,5 M0.6,8 Q1,3 4.5,3 Q9,3 9,8",
  gear: "M0,-9 L6.6,-2.4 L0,9 L-6.6,-2.4 Z M-6.6,-2.4 H6.6 M0,-9 L-2,-2.4 L0,9",
  lock: "M-6,-1 H6 V8 H-6 Z M-3.6,-1 V-4 Q-3.6,-8.4 0,-8.4 Q3.6,-8.4 3.6,-4 V-1 M0,2.4 V5",
  way: "M-8,5 L-3,-1 L2,3 L8,-5 M8,-5 H3.6 M8,-5 V-0.6",
  ember: "M0,-10 Q7,-3 5.6,3 Q4.4,9 0,9 Q-5.4,9 -5.8,3 Q-6,-1 -2.6,-4 Q-2,0 0,0.4 Q2.4,-4 0,-10 Z",
  star: "M0,-9 L2.4,-2.8 L9,-2.6 L3.8,1.4 L5.6,8 L0,4 L-5.6,8 L-3.8,1.4 L-9,-2.6 L-2.4,-2.8 Z",
  skull: "M-7,-1 Q-7,-9 0,-9 Q7,-9 7,-1 Q7,3 4,4 V8 H-4 V4 Q-7,3 -7,-1 Z M-3,-1.4 V0 M3,-1.4 V0",
  heart: "M0,8 Q-9,1 -8,-4 Q-6.6,-8.6 -2.4,-7.4 Q-0.6,-6.8 0,-4.6 Q0.6,-6.8 2.4,-7.4 Q6.6,-8.6 8,-4 Q9,1 0,8 Z",
  flag: "M-5,9 V-9 Q0,-11 3,-8 Q6,-6 9,-7 V1 Q5,3 2,1 Q-2,-1 -5,1",
};
const marks = new Map<Glyph, Path2D>();
const mark = (g: Glyph) => {
  let p = marks.get(g);
  if (!p) marks.set(g, (p = new Path2D(MARK[g])));
  return p;
};
function Mark({ glyph, color }: { glyph: Glyph; color: string }) {
  return (
    <svg viewBox="-12 -12 24 24" aria-hidden="true" fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={MARK[glyph]} />
    </svg>
  );
}

export function parsePins(raw: string | null): CustomPin[] {
  try {
    const parsed = JSON.parse(raw ?? "[]");
    if (!Array.isArray(parsed)) return [];
    const out: CustomPin[] = [];
    for (const p of parsed) {
      if (!p || typeof p !== "object" || Array.isArray(p)) continue;
      if (typeof p.id !== "string" || !p.id.length || p.id.length > 48) continue;
      if (typeof p.x !== "number" || !Number.isFinite(p.x) || typeof p.y !== "number" || !Number.isFinite(p.y)) continue;
      if (!PINS.some((c) => c.id === p.icon)) continue;
      out.push({
        id: p.id,
        x: Math.round(clamp(p.x, 0, WORLD_W)),
        y: Math.round(clamp(p.y, 0, WORLD_H)),
        icon: p.icon as PinIcon,
      });
    }
    // The newest are last
    return out.slice(-MAX_PINS);
  } catch {
    return [];
  }
}

function readPins(): CustomPin[] {
  try {
    return parsePins(localStorage.getItem(PINS_KEY));
  } catch {
    return [];
  }
}

const hiddenItem = (g: Run, it: Item) =>
  it.type === "crate" || (it.type === "stat" && it.need.some((n) => n.startsWith("wall")) && !g.has("Buggy") && !it.need.every(g.has));
const beaten = (g: Run, id: string) => g.has("clear:" + id) || (id === "gates" && g.ending > 0);

/** The run is paused while the chart is open, so everything on it is worked out once. */
function survey(g: Run) {
  const seen = charted(g);
  const inks = new Map<number, Ink>();
  for (const i of seen) inks.set(i, inkRegion(regions[i], seen));
  const known = (x: number, y: number) => {
    const r = regionAt(x, y);
    return r !== undefined && seen.has(r.i);
  };
  const objective = objectiveOf(g);
  const items = world.items
    .filter((it) => !hiddenItem(g, it) && known(it.x, it.y - 20) && (it.type === "cell" || it.type === "ally" || it.id === "Ivankov" || !g.has(it.id)))
    .filter((it, i, all) => all.findIndex((o) => o.id === it.id && Math.abs(o.x - it.x) < 40) === i);
  const keepers = world.arenas
    .map((a) => ({ a, name: [...new Set(a.waves.flat().filter((k) => k in BOSS_NAMES && k !== "sphinx").map((k) => BOSS_NAMES[k]))].join(" & ") }))
    .filter(({ a, name }) => name && known(a.x + a.w / 2, a.y + a.h - 60))
    .map(({ a, name }) => ({ id: a.id, name, x: a.x + a.w / 2, y: a.y + a.h * 0.55, done: beaten(g, a.id) }));
  const locks = world.solids
    .filter((d) => !d.bedrock && d.openWhen && d.label && !d.hides && g.solidActive(d))
    .map((d) => ({ x: d.x, y: d.y, w: d.w, h: d.h, label: d.label! }))
    // A door is on the chart once you have stood on either side of it
    .filter((d) => [[-60, d.h / 2], [d.w + 60, d.h / 2], [d.w / 2, -60], [d.w / 2, d.h + 60]].some(([dx, dy]) => known(d.x + dx, d.y + dy)));
  const ledges = new Path2D(), ropes = new Path2D();
  for (const p of world.platforms) {
    if ((p.unlock && !g.has(p.unlock)) || !known(p.x + p.w / 2, p.y - 20)) continue;
    const path = ledges;
    path.moveTo(p.x, p.y + noise(p.x, p.y) * 8);
    path.quadraticCurveTo(p.x + p.w / 2, p.y + 6 - noise(p.y, p.x) * 12, p.x + p.w, p.y + noise(p.w, p.y) * 8);
    for (let x = p.x + 22; x < p.x + p.w - 8; x += 30) {
      path.moveTo(x, p.y + 10);
      path.lineTo(x - 9, p.y + 26);
    }
  }
  for (const h of world.hazards) {
    if (h.need && !g.has(h.need)) continue;
    if (!known(h.x, h.y - 20)) continue;
    if (h.type === "ring" || h.type === "orb" || h.type === "watchSnail") {
      const r = h.type === "ring" ? 26 : 17;
      ropes.moveTo(h.x + r, h.y);
      ropes.arc(h.x, h.y, r, 0, 6.29);
    } else if (h.type === "spikes" || h.type === "ice-pit" || h.type === "retract")
      for (let x = h.x + 10; x < h.x + (h.w ?? 80) - 10; x += 34) {
        ropes.moveTo(x, h.y + 4);
        ropes.lineTo(x + 11, h.y - 24);
        ropes.lineTo(x + 22, h.y + 4);
      }
    else if (h.type === "spring" || h.type === "soar") {
      ropes.moveTo(h.x - 26, h.y - 6);
      ropes.lineTo(h.x, h.y - 38);
      ropes.lineTo(h.x + 26, h.y - 6);
    }
  }
  const rooms = [...seen].filter((i) => !regions[i].plug).map((i) => regions[i]);
  const districts = DISTRICTS.map((d) => {
    const mine = rooms.filter((r) => d.has(r.zone));
    if (!mine.length) return undefined;
    let area = 0, x = 0, y = 0, x1 = 1e9, x2 = -1e9;
    for (const { zone: z } of mine) {
      const a = z.w * z.h;
      area += a;
      x += (z.x + z.w / 2) * a;
      y += (z.y + z.h / 2) * a;
      x1 = Math.min(x1, z.x);
      x2 = Math.max(x2, z.x + z.w);
    }
    return { ...d, x: x / area, y: y / area, w: x2 - x1 };
  }).filter((d) => d !== undefined);
  return { seen, inks, objective, items, keepers, locks, ledges, ropes, rooms, districts, rumour: rumours(seen), way: route(g, objective.x, objective.y, seen), knownTarget: known(objective.x, objective.y - 20) };
}
type Survey = ReturnType<typeof survey>;

/** Text and marks that must not sit on each other. First come, first drawn. */
class Room {
  private taken: number[][] = [];
  free(x: number, y: number, w: number, h: number) {
    return !this.taken.some(([a, b, c, d]) => x < a + c && a < x + w && y < b + d && b < y + h);
  }
  take(x: number, y: number, w: number, h: number) {
    if (!this.free(x, y, w, h)) return false;
    this.taken.push([x, y, w, h]);
    return true;
  }
  hold(x: number, y: number, w: number, h: number) {
    this.taken.push([x, y, w, h]);
  }
}

export function Atlas({ g, actions, reduce }: { g: Run; actions: ReactNode; reduce?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const chart = useMemo(() => survey(g), [g]);
  const [pins, setPins] = useState<CustomPin[]>(readPins);
  const [pinning, setPinning] = useState(false);
  const [pinIcon, setPinIcon] = useState<PinIcon>("star");
  const [legend, setLegend] = useState(false);
  const [off, setOff] = useState<ReadonlySet<Layer>>(new Set());
  const [picked, setPicked] = useState<string>("");
  const [grabbing, setGrabbing] = useState(false);
  const hands = useRef(new Map<number, { x: number; y: number }>());
  const cam = useRef<Cam>({ x: g.x, y: g.y, k: 0.2 });
  const goal = useRef<Cam>({ x: g.x, y: g.y, k: 0.2 });
  const size = useRef({ w: 0, h: 0 });
  const wake = useRef<() => void>(() => {});
  const reduceRef = useRef(reduce);
  reduceRef.current = reduce;
  const live = useRef({ pins, off, picked });
  live.current = { pins, off, picked };

  /** The whole chart, clear of the title above it and the tools below. */
  const lid = () => (size.current.w < 620 ? 168 : size.current.h < 460 ? 68 : 84);
  const minK = () => Math.max(0.01, Math.min((size.current.w - 40) / WORLD_W, (size.current.h - lid() - 82) / WORLD_H));
  const aim = useCallback((next: Partial<Cam>, now = false) => {
    const t = goal.current;
    Object.assign(t, next);
    t.k = clamp(t.k, minK(), MAX_K);
    t.x = clamp(t.x, -200, WORLD_W + 200);
    t.y = clamp(t.y, -500, WORLD_H + 400);
    if (now) cam.current = { ...t };
    wake.current();
  }, []);
  const frameOn = useCallback((x: number, y: number, w: number, h: number) => {
    aim({ x, y, k: Math.min(size.current.w / w, size.current.h / h, 0.32) });
  }, [aim]);
  const locate = useCallback(() => {
    setPicked(g.zone.id);
    frameOn(g.x, g.y - 40, 3300, 2100);
  }, [frameOn, g]);
  const toObjective = useCallback(() => {
    const { x, y, zoneId } = chart.objective;
    setPicked(zoneId);
    frameOn(x, y, 3300, 2100);
  }, [chart, frameOn]);
  /** Every room charted so far, and where the ember points. */
  const whole = useCallback(() => {
    const boxes = chart.rooms.map((r) => r.box);
    const { x, y } = chart.objective;
    const x1 = Math.min(x, ...boxes.map((b) => b.x1)) - 300, x2 = Math.max(x, ...boxes.map((b) => b.x2)) + 300;
    const y1 = Math.min(y, ...boxes.map((b) => b.y1)) - 160, y2 = Math.max(y, ...boxes.map((b) => b.y2)) + 160;
    const { w, h } = size.current;
    const k = clamp(Math.min((w - 40) / (x2 - x1), (h - lid() - 82) / (y2 - y1)), minK(), 0.2);
    aim({ x: (x1 + x2) / 2, y: (y1 + y2) / 2 - (lid() - 74) / 2 / k, k });
  }, [aim, chart]);
  const zoom = useCallback((by: number) => aim({ k: goal.current.k * by }), [aim]);

  // ---------------------------------------------------------------- the sheet
  useEffect(() => {
    const el = canvas.current!;
    const c = el.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const isCalm = () => reduceRef.current ?? still.matches;
    const skin = c.createPattern(vellum(), "repeat")!;
    let raf = 0, idleTimer = 0, last = 0, born = -1, ratio = 1;
    const stop = () => {
      if (raf) (cancelAnimationFrame(raf), (raf = 0));
      if (idleTimer) (clearTimeout(idleTimer), (idleTimer = 0));
    };
    const frame = (ms: number) => {
      raf = 0;
      if (document.hidden || upright()) return;
      if (born < 0) born = ms;
      const dt = last ? Math.min(0.05, (ms - last) / 1000) : 0.016;
      last = ms;
      const calm = isCalm();
      const now = cam.current, t = goal.current;
      const pull = calm ? 1 : 1 - Math.exp(-11 * dt);
      now.k *= (t.k / now.k) ** pull;
      now.x += (t.x - now.x) * pull;
      now.y += (t.y - now.y) * pull;
      const age = calm ? 9 : (ms - born) / 1000;
      const { w, h } = size.current;
      if (w) {
        c.setTransform(ratio, 0, 0, ratio, 0, 0);
        paintChart(c, g, chart, now, w, h, age, calm ? 0.7 : ms / 1000, skin, live.current);
      }
      // Once settled, throttle the ember pulse to 15 Hz so a paused chart stays quiet.
      const settled = Math.abs(t.x - now.x) + Math.abs(t.y - now.y) < 0.5 && Math.abs(t.k / now.k - 1) < 0.001;
      if (!calm || !settled) {
        if (settled && age >= 1.5) {
          if (!idleTimer) idleTimer = window.setTimeout(() => { idleTimer = 0; ask(); }, IDLE_PULSE_MS);
        } else {
          ask();
        }
      }
    };
    const ask = () => {
      if (document.hidden || upright()) return;
      if (idleTimer) (clearTimeout(idleTimer), (idleTimer = 0));
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const onVis = () => {
      if (document.hidden) {
        stop();
        last = 0;
      } else {
        last = 0;
        ask();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    wake.current = ask;
    let opened = false;
    const fit = () => {
      if (upright()) return;
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      ratio = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.round(w * ratio);
      el.height = Math.round(h * ratio);
      size.current = { w, h };
      if (!opened) {
        opened = true;
        const k = Math.min(w / 3300, h / 2100, 0.32);
        cam.current = { x: g.x, y: g.y - 40, k: isCalm() ? k : k * 0.8 };
        goal.current = { x: g.x, y: g.y - 40, k };
      }
      aim({});
    };
    const unlisten = onTurn((up) => {
      if (!up) return fit();
      stop();
      last = 0;
      // A cancelled drag must not become a flick or leave half a pinch behind.
      for (const id of hands.current.keys()) {
        if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
      }
      hands.current.clear();
      setGrabbing(false);
    });
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    fit();
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = el.getBoundingClientRect();
      const mx = e.clientX - box.left - box.width / 2, my = e.clientY - box.top - box.height / 2;
      const t = goal.current;
      const k = clamp(t.k * Math.exp(-clamp(e.deltaY, -120, 120) * 0.0022), minK(), MAX_K);
      aim({ k, x: t.x + mx / t.k - mx / k, y: t.y + my / t.k - my / k });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      unlisten();
      stop();
      document.removeEventListener("visibilitychange", onVis);
      watch.disconnect();
      el.removeEventListener("wheel", wheel);
    };
  }, [aim, chart, g]);
  useEffect(() => wake.current(), [pins, off, picked, reduce]);

  useEffect(() => {
    const does: Record<string, () => void> = {
      KeyW: () => aim({ y: goal.current.y - 90 / goal.current.k }),
      KeyS: () => aim({ y: goal.current.y + 90 / goal.current.k }),
      KeyA: () => aim({ x: goal.current.x - 90 / goal.current.k }),
      KeyD: () => aim({ x: goal.current.x + 90 / goal.current.k }),
      Equal: () => zoom(1.3), NumpadAdd: () => zoom(1.3),
      Minus: () => zoom(1 / 1.3), NumpadSubtract: () => zoom(1 / 1.3),
      KeyC: locate, KeyO: toObjective, KeyF: whole, Digit0: whole,
      KeyP: () => setPinning((v) => !v),
      KeyL: () => setLegend((v) => !v),
    };
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.altKey || e.ctrlKey || !does[e.code]) return;
      e.preventDefault();
      does[e.code]();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [aim, locate, toObjective, whole, zoom]);

  // ---------------------------------------------------------------- fingers and mouse
  const drag = useRef({ moved: false, dist: 0, at: 0, vx: 0, vy: 0 });
  const down = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    hands.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (hands.current.size === 1) drag.current = { moved: false, dist: 0, at: e.timeStamp, vx: 0, vy: 0 };
    else drag.current.moved = true;
    setGrabbing(true);
  };
  const move = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const was = hands.current.get(e.pointerId);
    if (!was) return;
    const box = e.currentTarget.getBoundingClientRect();
    const mid = () => {
      const p = [...hands.current.values()].slice(0, 2);
      const b = p[1] ?? p[0];
      return { x: (p[0].x + b.x) / 2, y: (p[0].y + b.y) / 2, d: Math.hypot(p[0].x - b.x, p[0].y - b.y) };
    };
    const a = mid();
    hands.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const b = mid();
    const d = drag.current, t = goal.current;
    d.dist += Math.hypot(e.clientX - was.x, e.clientY - was.y);
    if (d.dist > 5) d.moved = true;
    if (!d.moved) return;
    const k = a.d > 10 && b.d > 10 ? clamp((t.k * b.d) / a.d, minK(), MAX_K) : t.k;
    const ox = box.left + box.width / 2, oy = box.top + box.height / 2;
    // Whatever was under the fingers stays under the fingers
    aim({ k, x: t.x + (a.x - ox) / t.k - (b.x - ox) / k, y: t.y + (a.y - oy) / t.k - (b.y - oy) / k }, true);
    const dt = Math.max(8, e.timeStamp - d.at);
    d.at = e.timeStamp;
    d.vx = d.vx * 0.6 + ((a.x - b.x) / dt) * 0.4;
    d.vy = d.vy * 0.6 + ((a.y - b.y) / dt) * 0.4;
  };
  const up = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!hands.current.delete(e.pointerId) || hands.current.size) return;
    setGrabbing(false);
    if (e.type !== "pointerup" || upright()) return;
    const d = drag.current, t = goal.current;
    if (d.moved) {
      const calm = reduceRef.current ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (e.timeStamp - d.at < 60 && !calm) aim({ x: t.x + (d.vx * 130) / t.k, y: t.y + (d.vy * 130) / t.k });
      return;
    }
    const box = e.currentTarget.getBoundingClientRect(), { x, y, k } = cam.current;
    const wx = x + (e.clientX - box.left - box.width / 2) / k, wy = y + (e.clientY - box.top - box.height / 2) / k;
    if (pinning) {
      const hit = pins.find((p) => Math.hypot(p.x - wx, p.y - wy) * k < 20);
      const placed: CustomPin = {
        id: `p-${Date.now()}`,
        x: Math.round(clamp(wx, 0, WORLD_W)),
        y: Math.round(clamp(wy, 0, WORLD_H)),
        icon: pinIcon,
      };
      const next = hit ? pins.filter((p) => p !== hit) : [...pins.slice(-(MAX_PINS - 1)), placed];
      setPins(next);
      try { localStorage.setItem(PINS_KEY, JSON.stringify(next)); } catch {}
      return;
    }
    const r = regionAt(wx, wy);
    setPicked(r && chart.seen.has(r.i) ? r.zone.id : "");
  };

  const room = chart.rooms.find((r) => r.zone.id === picked)?.zone;
  const percent = Math.round((g.seen.size / world.zones.length) * 100);
  const toggle = (id: Layer) => setOff((was) => {
    const next = new Set(was);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  return (
    <div className={s.sheet}>
      <canvas
        ref={canvas}
        className={s.paper}
        data-pinning={pinning}
        data-grabbing={grabbing}
        role="img"
        aria-label={`Impel Down · Prison chart. You are in ${g.zone.name}. The ember points to ${chart.objective.label}.`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <header className={s.title}>
        <div>
          <small>Impel Down · Prison chart</small>
          <h2>{g.zone.name}</h2>
          <p>
            {percent}% charted<i />
            {g.crew.length} of 6 freed
          </p>
        </div>
        <nav aria-label="Pause menu">{actions}</nav>
      </header>

      {legend && (
        <aside className={s.legend} aria-label="Legend">
          <h3>Marks</h3>
          {KEYS.map((k) => (
            <button key={k.id} aria-pressed={!off.has(k.id)} onClick={() => toggle(k.id)}>
              <Mark glyph={k.glyph} color={k.color} />
              {k.label}
            </button>
          ))}
          <h3>Freed</h3>
          <p>{g.crew.length ? g.crew.map((n) => <span key={n} title={allies[n as keyof typeof allies]}>{n}</span>) : "Nobody yet"}</p>
          <h3>Learned</h3>
          <p>
            {Object.entries(kit).filter(([k]) => (k === "Stretch" ? g.hasClawline : k === "Soar" ? g.hasSoar : g.has(k)))
              .map(([k, hint]) => <span key={k} title={hint}>{({ Stretch: "Clawline", Double: "Double Jump", Soar: "Silk Soar" } as Record<string, string>)[k] ?? k}</span>)}
            <span>Heal</span>
            <span>Parry</span>
          </p>
        </aside>
      )}

      <div className={s.foot}>
        <div className={s.note} role="status">
          {pinning ? (
            <div className={s.pins} role="group" aria-label="Pin to place">
              {PINS.map(({ id, label, color, Icon }) => (
                <button key={id} aria-label={label} title={label} aria-pressed={pinIcon === id} onClick={() => setPinIcon(id)}>
                  <Icon size={17} color={color} />
                </button>
              ))}
              <span>Tap the chart to place it, or a pin to lift it</span>
            </div>
          ) : room && !legend ? (
            <p>
              <b>{room.name}</b> {depthAtY(room.y + room.h / 2)}m · {room.goal}
            </p>
          ) : null}
        </div>
        <div className={s.bar} role="toolbar" aria-label="Chart tools">
          <button onClick={toObjective} title="Objective (O)" aria-label={`Show objective: ${chart.objective.label}`}><Flame size={17} /><span>Objective</span></button>
          <button onClick={locate} title="Locate (C)" aria-label="Find me on the chart"><Crosshair size={17} /><span>Locate</span></button>
          <button onClick={whole} title="Whole chart (F)" aria-label="Show the whole chart"><Maximize2 size={17} /><span>Whole chart</span></button>
          <button onClick={() => setPinning((v) => !v)} aria-pressed={pinning} title="Pin (P)" aria-label="Place pins"><Pin size={17} /><span>Pin</span></button>
          <i />
          <button onClick={() => zoom(1 / 1.4)} title="Zoom out (−)" aria-label="Zoom out"><Minus size={17} /></button>
          <button onClick={() => zoom(1.4)} title="Zoom in (+)" aria-label="Zoom in"><Plus size={17} /></button>
          <i />
          <button onClick={() => setLegend((v) => !v)} aria-pressed={legend} title="Legend (L)" aria-label="Legend"><BookOpen size={17} /><span>Legend</span></button>
        </div>
      </div>

      <ul className={s.spoken} aria-label="Charted rooms">
        {chart.rooms.map((r) => (
          <li key={r.i}>
            {r.zone.name}, {depthAtY(r.zone.y + r.zone.h / 2)} metres
            {chart.items.filter((i) => regionAt(i.x, i.y - 20)?.zone === r.zone).map((i) => `, ${i.type === "cell" ? "rest point" : i.label}${g.has(i.id) ? " (freed)" : ""}`)}
            {chart.keepers.filter((b) => b.id === r.zone.arenaId).map((b) => `, ${b.name}${b.done ? " (beaten)" : ""}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- the drawing
function paintChart(
  c: CanvasRenderingContext2D, g: Run, m: Survey, cam: Cam, w: number, h: number, age: number, t: number, skin: CanvasPattern,
  ui: { pins: CustomPin[]; off: ReadonlySet<Layer>; picked: string },
) {
  const { x, y, k } = cam;
  const sx = (wx: number) => (wx - x) * k + w / 2, sy = (wy: number) => (wy - y) * k + h / 2;
  const on = (l: Layer) => !ui.off.has(l);
  const seaY = sy(SEA_Y);
  // Paper, darker the deeper it goes
  c.fillStyle = SHEET;
  c.fillRect(0, 0, w, h);
  const deep = c.createLinearGradient(0, sy(-400), 0, sy(WORLD_H));
  deep.addColorStop(0, "#2a434a");
  deep.addColorStop(0.06, "#1d3137");
  deep.addColorStop(0.5, "#131f24");
  deep.addColorStop(1, "#0b1014");
  c.fillStyle = deep;
  c.fillRect(0, 0, w, h);
  skin.setTransform(new DOMMatrix([2.3, 0, 0, 2.3, sx(0), sy(0)]));

  // The sea, in the engraver's manner
  if (seaY > -40 && seaY < h + 40) {
    c.lineWidth = 1;
    for (let row = 0; row < 4; row++) {
      c.strokeStyle = `rgba(158,199,198,${0.34 - row * 0.075})`;
      c.beginPath();
      for (let px = -20 + ((sx(0) % 26) + 26) % 26 - 26; px < w + 26; px += 26) {
        const yy = seaY + row * 6;
        c.moveTo(px + row * 5, yy);
        c.quadraticCurveTo(px + 6 + row * 5, yy - 5, px + 13 + row * 5, yy);
      }
      c.stroke();
    }
  }

  // ------------------------------------------------ rooms
  c.save();
  c.translate(w / 2 - x * k, h / 2 - y * k);
  c.scale(k, k);
  c.lineCap = c.lineJoin = "round";
  const px = 1 / k;
  const show = [...m.inks].map(([i, ink]) => {
    const r = regions[i], b = r.box;
    const far = Math.hypot(clamp(g.x, b.x1, b.x2) - g.x, clamp(g.y, b.y1, b.y2) - g.y);
    return { r, ink, a: smooth((age - 0.08 - Math.min(0.75, far / 5200)) / 0.42) };
  }).filter(({ r: { box: b }, a }) => a > 0 && sx(b.x2) > -60 && sx(b.x1) < w + 60 && sy(b.y2) > -60 && sy(b.y1) < h + 60);
  const hatched = k > 0.05;
  const fine = smooth((k - 0.075) / 0.05);
  if (hatched) {
    c.strokeStyle = "#c9c1a2";
    c.lineWidth = Math.max(3.4, 0.7 * px);
    for (const { ink, a } of show) {
      c.globalAlpha = a * 0.34 * smooth((k - 0.05) / 0.04);
      c.stroke(ink.hatch);
    }
  }
  for (const { r, ink, a } of show) {
    const tone = BIOME_COLOR[r.biome];
    c.globalAlpha = a;
    // The wash bleeds a little past the pen
    c.strokeStyle = tone.fill + "70";
    c.lineWidth = 26;
    c.stroke(ink.fill);
    c.fillStyle = tone.fill;
    c.fill(ink.fill);
    c.globalAlpha = a * 0.36;
    c.fillStyle = tone.contour;
    c.fill(ink.fill);
    if (ui.picked === r.zone.id) {
      c.globalAlpha = a * 0.16;
      c.fillStyle = tone.stroke;
      c.fill(ink.fill);
    }
  }
  if (fine > 0)
    for (const { r, ink, a } of show) {
      c.strokeStyle = BIOME_COLOR[r.biome].stroke;
      c.lineWidth = Math.max(3, 0.8 * px);
      c.globalAlpha = a * fine * 0.34;
      c.stroke(ink.tide);
      c.globalAlpha = a * fine * 0.16;
      c.stroke(ink.tide2);
    }
  // What lies past the last opening
  c.globalAlpha = smooth((age - 0.7) / 0.5);
  c.strokeStyle = "#b9b699";
  c.lineWidth = Math.max(5, 1.1 * px);
  c.globalAlpha *= 0.5;
  c.stroke(m.rumour.near);
  c.globalAlpha *= 0.5;
  c.stroke(m.rumour.far);
  for (const { ink, a } of show) {
    c.globalAlpha = a;
    c.fillStyle = BONE;
    c.fill(ink.line);
    c.strokeStyle = BONE;
    c.lineWidth = 1.05 * px;
    c.stroke(ink.hair);
  }
  const reveal = smooth((age - 0.5) / 0.5);
  if (on("way") && fine > 0) {
    c.globalAlpha = reveal * fine * 0.8;
    c.lineWidth = Math.max(5, 1.2 * px);
    c.strokeStyle = "#d9cfae";
    c.stroke(m.ledges);
    c.globalAlpha *= 0.55;
    c.lineWidth = Math.max(4, px);
    c.strokeStyle = "#e5c98d";
    c.stroke(m.ropes);
  }
  if (on("way"))
    for (const q of SHORTCUTS) {
      if (!g.has(q.flag)) continue;
      c.globalAlpha = reveal * 0.9;
      c.strokeStyle = "#ffbd82";
      c.lineWidth = Math.max(9, 1.6 * px);
      c.setLineDash([26, 26]);
      c.beginPath();
      c.moveTo(q.x1, q.y1);
      c.quadraticCurveTo((q.x1 + q.x2) / 2 + 60, (q.y1 + q.y2) / 2, q.x2, q.y2);
      c.stroke();
      c.setLineDash([]);
    }
  if (on("path")) {
    // Steps already taken, then the way the ember pulls
    if (g.trail.length > 1 && fine > 0) {
      c.globalAlpha = reveal * 0.4 * fine;
      c.strokeStyle = BONE;
      c.lineWidth = Math.max(5, px);
      c.setLineDash([2, Math.max(26, 5 * px)]);
      c.beginPath();
      g.trail.forEach((p, i) => (i ? c.lineTo(p.x, p.y - 26) : c.moveTo(p.x, p.y - 26)));
      c.stroke();
    }
    c.globalAlpha = reveal;
    c.strokeStyle = "#ffb04d";
    c.lineWidth = Math.max(8, 1.9 * px);
    const dash = Math.max(40, 7 * px);
    c.setLineDash([dash, dash]);
    c.lineDashOffset = -t * dash * 0.9;
    const cut = m.way.findIndex((p) => !p.known);
    const known = cut < 0 ? m.way : m.way.slice(0, cut);
    c.beginPath();
    known.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.stroke();
    if (cut >= 0 || !m.way.length) {
      const a = known.at(-1) ?? { x: g.x, y: g.y - 30 }, b = m.objective;
      c.globalAlpha = reveal * 0.42;
      c.setLineDash([2, dash * 0.8]);
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.quadraticCurveTo((a.x + b.x) / 2 + (b.y - a.y) * 0.12, (a.y + b.y) / 2 - (b.x - a.x) * 0.12, b.x, b.y);
      c.stroke();
    }
    c.setLineDash([]);
  }
  c.restore();
  c.globalAlpha = 1;
  // One skin over ink and paper alike
  c.fillStyle = skin;
  c.fillRect(0, 0, w, h);
  const edge = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.56);
  edge.addColorStop(0, "#05080a00");
  edge.addColorStop(1, "#05080a9c");
  c.fillStyle = edge;
  c.fillRect(0, 0, w, h);

  // Quiet paper behind the title and the tools
  for (const [from, to, dark] of [[0, w < 620 ? 196 : h < 460 ? 86 : 118, 0.92], [h, h - (h < 460 ? 78 : 104), 0.7]]) {
    const band = c.createLinearGradient(0, from, 0, to);
    band.addColorStop(0, `rgba(10,16,19,${dark})`);
    band.addColorStop(0.62, `rgba(10,16,19,${w < 620 ? dark * 0.8 : dark * 0.4})`);
    band.addColorStop(1, "rgba(10,16,19,0)");
    c.fillStyle = band;
    c.fillRect(0, Math.min(from, to), w, Math.abs(to - from));
  }
  soundings(c, w, h, sy, k);

  // ------------------------------------------------ marks and lettering, at one size on any zoom
  const room = new Room();
  const phone = w < 620;
  // The furniture owns its corners
  room.hold(0, 0, phone ? w : 380, phone ? 164 : h < 460 ? 76 : 104);
  room.hold(w - 470, 0, 470, 66);
  room.hold(0, h - (phone ? 104 : 72), w, 104);
  const R = clamp(6.5 + (k - 0.04) * 46, 7, 13);
  const stamp = (gl: Glyph, wx: number, wy: number, color: string, r = R, faint = 1, need = false) => {
    const X = sx(wx), Y = sy(wy);
    if (X < -20 || X > w + 20 || Y < -20 || Y > h + 20) return false;
    if (!need && !room.free(X - r * 0.8, Y - r * 0.8, r * 1.6, r * 1.6)) return false;
    room.hold(X - r, Y - r, r * 2, r * 2);
    c.save();
    c.globalAlpha = reveal * faint;
    c.translate(X, Y);
    c.fillStyle = "#0a1013e6";
    c.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * 6.2832, d = r * (1.36 + 0.2 * noise(wx + (i % 14) * 3.1, wy));
      if (i) c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
      else c.moveTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    c.fill();
    c.scale(r / 10, r / 10);
    c.strokeStyle = color;
    c.lineCap = c.lineJoin = "round";
    c.lineWidth = 1.8;
    c.stroke(mark(gl));
    c.restore();
    return true;
  };
  const words = (text: string, X: number, Y: number, px: number, color: string, opts: { track?: number; style?: string; alpha?: number; must?: boolean } = {}) => {
    c.font = `${opts.style ?? "italic 600"} ${px}px ${HAND}`;
    c.letterSpacing = `${opts.track ?? 0}px`;
    const wide = c.measureText(text).width;
    const X0 = opts.must ? clamp(X, wide / 2 + 10, w - wide / 2 - 10) : X;
    if (X0 + wide / 2 < 0 || X0 - wide / 2 > w || Y < -20 || Y > h + 20) return false;
    if (X0 - wide / 2 < 4 || X0 + wide / 2 > w - 4) return false;
    if (!room.take(X0 - wide / 2 - 5, Y - px * 0.72, wide + 10, px * 1.36)) return false;
    c.globalAlpha = reveal * (opts.alpha ?? 1);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.strokeStyle = "#0a1013d9";
    c.lineWidth = 4;
    const at = X0 + (opts.track ?? 0) / 2;
    c.strokeText(text, at, Y);
    c.fillStyle = color;
    c.fillText(text, at, Y);
    c.globalAlpha = 1;
    return true;
  };

  // You, then the ember, then everything else
  const X = sx(g.x), Y = sy(g.y - 34);
  room.hold(X - 15, Y - 15, 30, 30);
  const at = { x: m.objective.x, y: m.objective.y };
  // Standing on it: hang it just above you
  if (Math.hypot(sx(at.x) - X, sy(at.y) - Y) < 34) at.y = y + (Y - 36 - h / 2) / k;
  const target = on("path") && stamp("ember", at.x, at.y, "#ffb04d", R + 2 + Math.sin(t * 3) * 0.7, 1, true);
  const wide = clamp((k - 0.05) / 0.045, 0, 1);
  if (wide < 1)
    for (const d of m.districts) {
      const size = phone ? 13 : clamp(d.w * k * 0.075, 14, 25);
      for (const dy of [0, size * 1.9, -size * 1.9, size * 3.4]) {
        if (!words(d.name, sx(d.x), sy(d.y) + dy, size, d.accent, { track: phone ? 0.6 : size * 0.13, alpha: 1 - wide, style: "600", must: true })) continue;
        if (!phone) words(d.depth, sx(d.x), sy(d.y) + dy + size * 1.05, 12, "#cfc6a8", { alpha: (1 - wide) * 0.9, must: true });
        break;
      }
    }
  if (on("keeper")) for (const b of m.keepers) {
    if (!stamp("keeper", b.x, b.y, b.done ? "#a79d86" : "#ff8d78", R + 1.5, b.done ? 0.85 : 1)) continue;
    if (b.done) {
      c.globalAlpha = reveal;
      c.strokeStyle = "#ff8d78";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(sx(b.x) - R, sy(b.y) + R);
      c.quadraticCurveTo(sx(b.x), sy(b.y) - 2, sx(b.x) + R, sy(b.y) - R);
      c.stroke();
    }
    if (k > 0.13) words(b.name, sx(b.x), sy(b.y) + R + 13, 12.5, b.done ? "#b9af98" : "#ffb3a3");
  }
  for (const it of m.items) {
    const rest = it.type === "cell", ally = it.type === "ally" || it.id === "Ivankov";
    if (!on(rest ? "rest" : ally ? "ally" : "gear")) continue;
    if (!rest && !ally && k < 0.075) continue;
    const free = ally && g.has(it.id);
    if (!stamp(rest ? "rest" : ally ? "ally" : "gear", it.x, it.y - 34, itemColor(it), rest && g.cell === it.id ? R + 1.5 : R, free ? 0.55 : 1)) continue;
    if (rest && g.cell === it.id) {
      c.globalAlpha = reveal * (0.55 + 0.25 * Math.sin(t * 2.2));
      c.strokeStyle = "#7ef0cd";
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(sx(it.x), sy(it.y - 34), R * 1.85, 0, 6.29);
      c.stroke();
    }
    if (k > 0.13 && !rest) words(free ? `${it.label}, freed` : it.label, sx(it.x), sy(it.y - 34) + R + 12, 12, free ? "#c5ba9d" : itemColor(it));
  }
  if (on("lock") && k > 0.075) for (const d of m.locks) {
    c.globalAlpha = reveal;
    c.strokeStyle = "#ffae6b";
    c.lineWidth = Math.max(2.4, 24 * k);
    const tall = d.h > d.w;
    c.beginPath();
    c.moveTo(sx(tall ? d.x + d.w / 2 : d.x), sy(tall ? d.y : d.y + d.h / 2));
    c.lineTo(sx(tall ? d.x + d.w / 2 : d.x + d.w), sy(tall ? d.y + d.h : d.y + d.h / 2));
    c.stroke();
    if (stamp("lock", d.x + d.w / 2, d.y + d.h / 2, "#ffc48f", R - 1) && k > 0.13) words(d.label.replace(/\s*[↓↑←→]/g, ""), sx(d.x + d.w / 2), sy(d.y + d.h / 2) + R + 12, 12, "#ffc48f");
  }
  for (const p of ui.pins) stamp(p.icon, p.x, p.y, PINS.find((o) => o.id === p.icon)!.color, R + 1, 1, true);
  if (target && k > 0.06) words(m.objective.label, sx(at.x), sy(at.y) - R - 17, 13, "#ffcf87", { must: true });
  if (wide > 0)
    for (const { zone: z } of m.rooms) {
      const px = clamp(z.w * k * 0.062, 12.5, 18), here = z === g.zone;
      for (const u of [0.16, 0.34, 0.86, 0.6])
        if (words(z.name, sx(z.x + z.w / 2), sy(z.y + z.h * u), px, here ? "#ffe3a1" : BONE, { alpha: wide * (here ? 1 : 0.88) })) break;
    }

  // The player: a lantern on the paper
  c.globalAlpha = reveal;
  const glow = c.createRadialGradient(X, Y, 2, X, Y, 46);
  glow.addColorStop(0, "#ffe3a166");
  glow.addColorStop(1, "#ffe3a100");
  c.fillStyle = glow;
  c.fillRect(X - 46, Y - 46, 92, 92);
  c.save();
  c.translate(X, Y);
  c.scale(g.face >= 0 ? 1 : -1, 1);
  c.beginPath();
  c.moveTo(13, 0);
  c.quadraticCurveTo(1, -4, -8, -11);
  c.quadraticCurveTo(-3, 0, -8, 11);
  c.quadraticCurveTo(1, 4, 13, 0);
  c.fillStyle = "#ffe3a1";
  c.strokeStyle = "#0a1013";
  c.lineWidth = 3;
  c.stroke();
  c.fill();
  c.restore();
  c.globalAlpha = 1;
  if (!phone && h > 560 && wide < 1) {
    c.globalAlpha = 1 - wide;
    knot(c, 72, h - 156);
    c.globalAlpha = 1;
  }
}

/** Depth marks down the edge of the sheet, written like soundings off a lead line. */
function soundings(c: CanvasRenderingContext2D, w: number, h: number, sy: (y: number) => number, k: number) {
  c.font = `italic 500 12px ${HAND}`;
  c.letterSpacing = "0px";
  c.textAlign = "right";
  c.textBaseline = "middle";
  const step = k > 0.12 ? 50 : 100;
  let last = -1e9;
  for (let y = SEA_Y; y < WORLD_H; y += 40) {
    const a = -depthAtY(y), b = -depthAtY(y + 40);
    if (Math.floor(a / step) === Math.floor(b / step)) continue;
    const Y = sy(y);
    if (Y < 118 || Y > h - 110 || Y - last < 30) continue;
    last = Y;
    c.strokeStyle = "rgba(206,199,168,0.13)";
    c.lineWidth = 1;
    c.setLineDash([1, 9]);
    c.beginPath();
    c.moveTo(0, Y);
    c.lineTo(w - 52, Y);
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = "#0a1013b0";
    c.lineWidth = 3;
    c.strokeText(`${Math.floor(b / step) * step} m`, w - 12, Y);
    c.fillStyle = "rgba(222,214,184,0.72)";
    c.fillText(`${Math.floor(b / step) * step} m`, w - 12, Y);
  }
}

/** The chart's compass: a rope ring with a bell hung in it, always pointing up and out. */
function knot(c: CanvasRenderingContext2D, x: number, y: number) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = "rgba(222,212,180,0.62)";
  c.lineCap = "round";
  c.lineWidth = 1.2;
  c.beginPath();
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * 6.2832;
    c.moveTo(Math.cos(a) * 32, Math.sin(a) * 32);
    c.quadraticCurveTo(Math.cos(a + 0.12) * 37, Math.sin(a + 0.12) * 37, Math.cos(a + 0.2) * 37.5, Math.sin(a + 0.2) * 37.5);
  }
  c.stroke();
  c.beginPath();
  c.moveTo(0, -50);
  c.lineTo(5, -38);
  c.moveTo(0, -50);
  c.lineTo(-5, -38);
  c.moveTo(0, -30);
  c.lineTo(0, -19);
  c.moveTo(-15, 12);
  c.quadraticCurveTo(-9, 6, -9, -6);
  c.quadraticCurveTo(-8, -19, 0, -19);
  c.quadraticCurveTo(8, -19, 9, -6);
  c.quadraticCurveTo(9, 6, 15, 12);
  c.quadraticCurveTo(0, 17, -15, 12);
  c.moveTo(4, 17);
  c.arc(0, 17, 4, 0, Math.PI);
  c.stroke();
  c.restore();
}
