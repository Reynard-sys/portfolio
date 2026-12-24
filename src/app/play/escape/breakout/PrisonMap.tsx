"use client";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import {
  Check,
  Compass,
  Crosshair,
  KeyRound,
  Map as MapIcon,
  Maximize2,
  Minus,
  Navigation,
  Plus,
  Radio,
  Skull,
  Sparkles,
  Users,
} from "lucide-react";
import {
  allies,
  crests,
  depthAtY,
  floorNumber,
  kit,
  roster,
  SEA_Y,
  world,
  WORLD_H,
  WORLD_W,
  type Biome,
  type Crest,
  type Item,
  type Zone,
} from "./world";
import type { Run } from "./run";
import s from "./campaign.module.css";

type Camera = { cx: number; cy: number; zoom: number };
type Rect = { x: number; y: number; w: number; h: number };

const MIN_ZOOM = 0.92;
const MAX_ZOOM = 7.5;

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

type FloorMeta = {
  id: number;
  act: 1 | 2;
  code: string;
  name: string;
  depth: string;
  accent: string;
  tint: string;
};

const FLOOR_LIST: FloorMeta[] = [
  { id: 1, act: 1, code: "L1", name: "Crimson Hell", depth: "−120m", accent: "#ff7e74", tint: "#3b1720" },
  { id: 2, act: 1, code: "L2", name: "Wild Beast Hell", depth: "−260m", accent: "#72d8c7", tint: "#133235" },
  { id: 3, act: 1, code: "L3", name: "Starvation Hell", depth: "−400m", accent: "#f7c966", tint: "#352815" },
  { id: 4, act: 1, code: "L4", name: "Blazing Hell", depth: "−550m", accent: "#ff914d", tint: "#3a1e14" },
  { id: 5, act: 1, code: "L5", name: "Freezing Hell", depth: "−720m / 5.5", accent: "#7cd7ff", tint: "#122b3d" },
  { id: 7, act: 1, code: "L6", name: "Eternal Hell", depth: "−950m", accent: "#c59bff", tint: "#24193d" },
  { id: 8, act: 2, code: "6→4", name: "Poison Chase", depth: "Ascent I", accent: "#ff6b8b", tint: "#351428" },
  { id: 9, act: 2, code: "4→3", name: "Warden’s Stand", depth: "Ascent II", accent: "#ff8c66", tint: "#381c1a" },
  { id: 10, act: 2, code: "2→1", name: "The Great Riot", depth: "Ascent III", accent: "#ffad5c", tint: "#382214" },
  { id: 11, act: 2, code: "00", name: "Gates of Justice", depth: "0m Surface", accent: "#ffe07d", tint: "#193046" },
];

const BIOME_COLOR: Record<Biome, { fill: string; stroke: string }> = {
  dock: { fill: "#163047", stroke: "#88bdd9" },
  crimson: { fill: "#3d1826", stroke: "#ff8378" },
  beast: { fill: "#13353a", stroke: "#74dbca" },
  starvation: { fill: "#382814", stroke: "#f7c966" },
  blazing: { fill: "#3d1d13", stroke: "#ff914d" },
  mirror: { fill: "#1d2248", stroke: "#9beeff" },
  freezing: { fill: "#122f45", stroke: "#7cd7ff" },
  newkama: { fill: "#40183a", stroke: "#ff9ccc" },
  eternal: { fill: "#23173d", stroke: "#c59bff" },
  alert: { fill: "#3a1322", stroke: "#ff727d" },
  gates: { fill: "#19334d", stroke: "#ffe07d" },
};

function floorGroup(f: number): number {
  return f === 6 ? 5 : f;
}

function floorMeta(f: number): FloorMeta {
  return FLOOR_LIST.find((m) => m.id === floorGroup(f)) ?? FLOOR_LIST[0];
}

function zonesOnFloor(floorId: number): Zone[] {
  return world.zones.filter((z) => floorGroup(z.floor) === floorGroup(floorId));
}

function boundsForZones(zs: Zone[]): Rect {
  let x1 = Infinity,
    y1 = Infinity,
    x2 = -Infinity,
    y2 = -Infinity;
  for (const z of zs) {
    x1 = Math.min(x1, z.x);
    y1 = Math.min(y1, z.y);
    x2 = Math.max(x2, z.x + z.w);
    y2 = Math.max(y2, z.y + z.h);
  }
  const padX = 240;
  const padY = 220;
  return {
    x: Math.max(0, x1 - padX),
    y: Math.max(-120, y1 - padY),
    w: Math.min(WORLD_W, x2 - x1 + padX * 2),
    h: Math.min(WORLD_H + 200, y2 - y1 + padY * 2),
  };
}

function cameraForRect(rect: Rect, vpW: number, vpH: number, pad = 1.08): Camera {
  const safeW = Math.max(240, vpW);
  const safeH = Math.max(200, vpH);
  const baseScale = Math.min(safeW / WORLD_W, safeH / WORLD_H);
  const desiredScale = Math.min(safeW / (rect.w * pad), safeH / (rect.h * pad));
  const zoom = clamp(desiredScale / Math.max(0.00001, baseScale), MIN_ZOOM, MAX_ZOOM);
  return {
    cx: clamp(rect.x + rect.w / 2, 0, WORLD_W),
    cy: clamp(rect.y + rect.h / 2, 0, WORLD_H),
    zoom,
  };
}

function itemColor(it: Item): string {
  if (it.type === "cell") return "#67fad0";
  if (it.type === "ally" || it.id === "Ivankov") return "#ffcf68";
  if (it.type === "story") return "#ff8252";
  if (it.type === "switch") return "#ffd166";
  if (it.id in crests) return crests[it.id as Crest].color;
  return "#8ce8ff";
}

/**
 * 1:1 Cutaway Preview of a Single Selected Zone directly from real world geometry!
 */
function ZoneCutaway({ g, zone }: { g: Run; zone: Zone }) {
  const pad = 90;
  const vx = zone.x - pad;
  const vy = zone.y - pad;
  const vw = zone.w + pad * 2;
  const vh = zone.h + pad * 2;
  const bc = BIOME_COLOR[zone.biome];
  const isHere = g.zone.id === zone.id;

  const localSolids = useMemo(
    () =>
      world.solids.filter(
        (sl) => sl.x + sl.w >= vx && sl.x <= vx + vw && sl.y + sl.h >= vy && sl.y <= vy + vh,
      ),
    [vx, vy, vw, vh],
  );
  const localPlats = useMemo(
    () => g.platforms.filter((p) => p.x + p.w >= vx && p.x <= vx + vw && p.y >= vy && p.y <= vy + vh),
    [g.platforms, vx, vy, vw, vh],
  );
  const localItems = useMemo(
    () => world.items.filter((i) => i.x >= vx && i.x <= vx + vw && i.y >= vy && i.y <= vy + vh),
    [vx, vy, vw, vh],
  );

  return (
    <svg
      viewBox={`${vx} ${vy} ${vw} ${vh}`}
      className={s.miniBlueprint}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Live 1:1 cross-section of ${zone.name}`}
    >
      {/* 1. Solid Bedrock Silhouette & Carved Impel Down Cavities (exact 1:1 tunnels & shafts!) */}
      <rect x={vx} y={vy} width={vw} height={vh} fill="#06101e" />
      {world.cavities
        .filter((cv) => cv.x + cv.w >= vx && cv.x <= vx + vw && cv.y + cv.h >= vy && cv.y <= vy + vh)
        .map((cv, i) => (
          <rect
            key={"cv" + i}
            x={cv.x}
            y={cv.y}
            width={cv.w}
            height={cv.h}
            fill={BIOME_COLOR[cv.biome].fill}
            fillOpacity={0.78}
          />
        ))}
      {localSolids.map((sl, i) => {
        if (!g.solidActive(sl)) return null;
        return (
          <rect
            key={i}
            x={sl.x}
            y={sl.y}
            width={sl.w}
            height={sl.h}
            fill={sl.openWhen ? "#ff825e" : sl.breakBy ? "#ffd26b" : "#071322"}
            stroke={sl.openWhen ? "#ffd0b8" : sl.breakBy ? "#fff0b3" : bc.stroke + "55"}
            strokeWidth={sl.openWhen || sl.breakBy ? 10 : 4}
          />
        );
      })}
      {localPlats.map((p, i) => (
        <rect
          key={i}
          x={p.x}
          y={p.y}
          width={p.w}
          height={18}
          fill={p.kind === "rest" ? "#67fad0" : p.kind === "lift" ? "#ffd26b" : "#dce8f2"}
        />
      ))}
      {localItems.map((it) => {
        if (it.type === "crate") return null;
        const active = g.activeItem(it);
        if (!active && it.type !== "cell") return null;
        return (
          <circle
            key={it.id}
            cx={it.x}
            cy={it.y - 26}
            r={34}
            fill={itemColor(it)}
            stroke="#06101d"
            strokeWidth={10}
          />
        );
      })}
      {isHere && (
        <g transform={`translate(${g.x}, ${g.y - 30})`}>
          <circle r={66} fill="#ffcf5340" stroke="#ffcf53" strokeWidth={10} className={s.beaconPulse} />
          <circle r={30} fill="#ffe47a" stroke="#130b16" strokeWidth={10} />
        </g>
      )}
    </svg>
  );
}

export function PrisonMap({ g }: { g: Run }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [vp, setVp] = useState({ w: 860, h: 520 });
  const [selectedId, setSelectedId] = useState<string>(g.zone.id);
  const [activeFloor, setActiveFloor] = useState<number>(floorGroup(g.zone.floor));
  const [isDragging, setIsDragging] = useState(false);

  const initialCam = useMemo(
    () => cameraForRect(boundsForZones(zonesOnFloor(g.zone.floor)), 860, 520, 1.08),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [cam, setCam] = useState<Camera>(initialCam);
  const [viewCam, setViewCam] = useState<Camera>(initialCam);
  const [animateCam, setAnimateCam] = useState(false);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) setVp({ w: r.width, h: r.height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const didInit = useRef(false);
  useEffect(() => {
    if (!didInit.current && vp.w > 100 && vp.h > 100) {
      didInit.current = true;
      setAnimateCam(false);
      setCam(cameraForRect(boundsForZones(zonesOnFloor(g.zone.floor)), vp.w, vp.h, 1.08));
    }
  }, [vp.w, vp.h, g.zone.floor]);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!animateCam || reduced) {
      setViewCam(cam);
      return;
    }
    let raf = 0;
    const tickCam = () => {
      let done = false;
      setViewCam((cur) => {
        const dx = cam.cx - cur.cx;
        const dy = cam.cy - cur.cy;
        const dz = cam.zoom - cur.zoom;
        if (Math.abs(dx) < 3 && Math.abs(dy) < 3 && Math.abs(dz) < 0.005) {
          done = true;
          return cam;
        }
        return {
          cx: cur.cx + dx * 0.24,
          cy: cur.cy + dy * 0.24,
          zoom: cur.zoom + dz * 0.24,
        };
      });
      if (!done) raf = requestAnimationFrame(tickCam);
    };
    raf = requestAnimationFrame(tickCam);
    return () => cancelAnimationFrame(raf);
  }, [cam, animateCam]);

  const baseScale = Math.min(vp.w / WORLD_W, vp.h / WORLD_H);
  const dragScale = baseScale * cam.zoom;
  const renderScale = baseScale * viewCam.zoom;

  const focusFullPrison = useCallback(() => {
    setActiveFloor(0);
    setAnimateCam(true);
    setCam({ cx: WORLD_W / 2, cy: WORLD_H / 2 - 140, zoom: 0.9 });
  }, []);

  const focusFloor = useCallback(
    (floorId: number) => {
      if (floorId === 0) {
        focusFullPrison();
        return;
      }
      setActiveFloor(floorId);
      setAnimateCam(true);
      setCam(cameraForRect(boundsForZones(zonesOnFloor(floorId)), vp.w, vp.h, 1.08));
    },
    [focusFullPrison, vp.w, vp.h],
  );

  const locatePlayer = useCallback(() => {
    setSelectedId(g.zone.id);
    setActiveFloor(floorGroup(g.zone.floor));
    setAnimateCam(true);
    setCam(
      cameraForRect(
        { x: g.x - 1100, y: g.y - 750, w: 2200, h: 1500 },
        vp.w,
        vp.h,
        1.05,
      ),
    );
  }, [g.x, g.y, g.zone.floor, g.zone.id, vp.w, vp.h]);

  const stepZoom = useCallback((factor: number) => {
    setAnimateCam(true);
    setCam((c) => ({ ...c, zoom: clamp(c.zoom * factor, MIN_ZOOM, MAX_ZOOM) }));
  }, []);

  useEffect(() => {
    function onKey(ev: KeyboardEvent) {
      if (ev.metaKey || ev.altKey || ev.ctrlKey) return;
      const step = 620 / Math.max(1, cam.zoom);
      if (ev.code === "KeyW") {
        setAnimateCam(false);
        setCam((c) => ({ ...c, cy: clamp(c.cy - step, 0, WORLD_H) }));
        ev.preventDefault();
      } else if (ev.code === "KeyS") {
        setAnimateCam(false);
        setCam((c) => ({ ...c, cy: clamp(c.cy + step, 0, WORLD_H) }));
        ev.preventDefault();
      } else if (ev.code === "KeyA") {
        setAnimateCam(false);
        setCam((c) => ({ ...c, cx: clamp(c.cx - step, 0, WORLD_W) }));
        ev.preventDefault();
      } else if (ev.code === "KeyD") {
        setAnimateCam(false);
        setCam((c) => ({ ...c, cx: clamp(c.cx + step, 0, WORLD_W) }));
        ev.preventDefault();
      } else if (ev.code === "Equal" || ev.code === "NumpadAdd") {
        stepZoom(1.3);
        ev.preventDefault();
      } else if (ev.code === "Minus" || ev.code === "NumpadSubtract") {
        stepZoom(0.76);
        ev.preventDefault();
      } else if (ev.code === "KeyC") {
        locatePlayer();
        ev.preventDefault();
      } else if (ev.code === "KeyF" || ev.code === "Digit0") {
        focusFullPrison();
        ev.preventDefault();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cam.zoom, focusFullPrison, locatePlayer, stepZoom]);

  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragOrigin = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setAnimateCam(false);
    if (pointers.current.size === 1) {
      dragOrigin.current = { x: e.clientX, y: e.clientY, cx: cam.cx, cy: cam.cy, moved: false };
      setIsDragging(true);
    } else if (pointers.current.size === 2) {
      const [a, b] = Array.from(pointers.current.values());
      pinchStart.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: cam.zoom };
      dragOrigin.current = null;
    }
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinchStart.current) {
      const [a, b] = Array.from(pointers.current.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      setCam((c) => ({ ...c, zoom: clamp(pinchStart.current!.zoom * (dist / pinchStart.current!.dist), MIN_ZOOM, MAX_ZOOM) }));
      return;
    }
    if (dragOrigin.current && pointers.current.size === 1) {
      const dx = e.clientX - dragOrigin.current.x;
      const dy = e.clientY - dragOrigin.current.y;
      if (Math.hypot(dx, dy) > 4) dragOrigin.current.moved = true;
      setCam((c) => ({
        ...c,
        cx: clamp(dragOrigin.current!.cx - dx / Math.max(0.01, dragScale), 0, WORLD_W),
        cy: clamp(dragOrigin.current!.cy - dy / Math.max(0.01, dragScale), 0, WORLD_H),
      }));
    }
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
    if (pointers.current.size === 0) {
      setIsDragging(false);
      setTimeout(() => {
        dragOrigin.current = null;
      }, 0);
    }
  };
  const onWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;
    const factor = e.deltaY < 0 ? 1.18 : 0.85;
    const mx = e.clientX - rect.left - vp.w / 2;
    const my = e.clientY - rect.top - vp.h / 2;
    setAnimateCam(false);
    setCam((prev) => {
      const oldS = baseScale * prev.zoom;
      const nextZoom = clamp(prev.zoom * factor, MIN_ZOOM, MAX_ZOOM);
      const newS = baseScale * nextZoom;
      return {
        cx: clamp(prev.cx + mx / oldS - mx / newS, 0, WORLD_W),
        cy: clamp(prev.cy + my / oldS - my / newS, 0, WORLD_H),
        zoom: nextZoom,
      };
    });
  };

  const viewW = vp.w / Math.max(0.0001, renderScale);
  const viewH = vp.h / Math.max(0.0001, renderScale);
  const viewX = viewCam.cx - viewW / 2;
  const viewY = viewCam.cy - viewH / 2;

  const selectedZone = world.zoneById[selectedId] ?? g.zone;
  const selectedMeta = floorMeta(selectedZone.floor);
  const trailPath = useMemo(() => {
    if (g.trail.length < 2) return "";
    return g.trail.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x} ${pt.y - 24}`).join(" ");
  }, [g.trail]);

  const selectedPOIs = useMemo(() => {
    const list: { key: string; kind: string; label: string; done: boolean; accent: string; note?: string }[] = [];
    if (selectedZone.arenaId) {
      const ar = world.arenaById[selectedZone.arenaId];
      const bosses = Array.from(
        new Set(
          ar.waves
            .flat()
            .filter((k) => ["alpha", "bull", "venom", "hanny", "rhino", "demon"].includes(k))
            .map((k) => roster[k][3]),
        ),
      );
      list.push({
        key: "arena",
        kind: "boss",
        label: bosses.length ? `Boss · ${bosses.join(" & ")}` : `Lockdown (${ar.waves.length} waves)`,
        done: g.has("clear:" + ar.id),
        accent: "#ff7272",
      });
    }
    for (const it of world.items) {
      if (it.type === "crate") continue;
      if (
        it.x < selectedZone.x ||
        it.x > selectedZone.x + selectedZone.w ||
        it.y < selectedZone.y ||
        it.y > selectedZone.y + selectedZone.h + 40
      )
        continue;
      const hiddenSecret =
        it.type === "stat" &&
        it.need.some((n) => n.startsWith("wall")) &&
        !g.has("Buggy") &&
        !g.has(it.id) &&
        !it.need.every(g.has);
      if (hiddenSecret) continue;
      const done = it.type === "cell" ? g.cell === it.id : g.has(it.id);
      list.push({
        key: it.id,
        kind:
          it.type === "cell"
            ? g.cell === it.id
              ? "Active Retry Snail"
              : "Den Den Mushi"
            : it.type === "ally" || it.id === "Ivankov"
              ? "Ally"
              : it.type === "switch"
                ? "Switch"
                : "Reward",
        label: it.type === "cell" ? (g.cell === it.id ? "Active Retry Snail" : "Den Den Mushi") : it.label,
        done,
        accent: itemColor(it),
        note: it.id in allies ? allies[it.id as keyof typeof allies] : undefined,
      });
    }
    return list;
  }, [g, selectedZone]);

  const showLabels = viewCam.zoom >= 1.75;

  return (
    <div className={s.mapShell}>
      {/* Left Depth & Floor Selector Rail */}
      <aside className={s.floorRail} aria-label="Prison levels">
        <button className={s.floorBtn} data-chosen={activeFloor === 0} onClick={focusFullPrison}>
          <span className={s.floorCode}>
            <MapIcon size={14} />
          </span>
          <span className={s.floorMeta}>
            <b>Entire Prison</b>
            <small>
              {g.seen.size}/{world.zones.length} zones
            </small>
          </span>
        </button>

        <div className={s.railDivider}>Act I · Vertical Descent</div>
        {FLOOR_LIST.filter((f) => f.act === 1).map((meta) => {
          const zs = zonesOnFloor(meta.id);
          const seenCount = zs.filter((z) => g.seen.has(z.id)).length;
          const isHere = floorGroup(g.zone.floor) === meta.id;
          return (
            <button
              key={meta.id}
              className={s.floorBtn}
              data-chosen={activeFloor === meta.id}
              data-here={isHere}
              style={{ "--layer": meta.accent } as React.CSSProperties}
              onClick={() => focusFloor(meta.id)}
            >
              <span className={s.floorCode}>{meta.code}</span>
              <span className={s.floorMeta}>
                <b>{meta.name}</b>
                <small>
                  {meta.depth} · {seenCount}/{zs.length}
                </small>
              </span>
              <span className={s.floorBadges}>{isHere && <span className={s.herePip} />}</span>
            </button>
          );
        })}

        <div className={s.railDivider}>Act II · Vertical Ascent</div>
        {FLOOR_LIST.filter((f) => f.act === 2).map((meta) => {
          const zs = zonesOnFloor(meta.id);
          const seenCount = zs.filter((z) => g.seen.has(z.id)).length;
          const isHere = floorGroup(g.zone.floor) === meta.id;
          return (
            <button
              key={meta.id}
              className={s.floorBtn}
              data-chosen={activeFloor === meta.id}
              data-here={isHere}
              style={{ "--layer": meta.accent } as React.CSSProperties}
              onClick={() => focusFloor(meta.id)}
            >
              <span className={s.floorCode}>↑{meta.code}</span>
              <span className={s.floorMeta}>
                <b>{meta.name}</b>
                <small>
                  {meta.depth} · {seenCount}/{zs.length}
                </small>
              </span>
              <span className={s.floorBadges}>{isHere && <span className={s.herePip} />}</span>
            </button>
          );
        })}
      </aside>

      {/* Center 1:1 Continuous Impel Down World Map */}
      <div
        ref={viewportRef}
        className={s.mapViewport}
        data-dragging={isDragging}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        <svg
          className={s.worldSvg}
          viewBox={`${viewX} ${viewY} ${viewW} ${viewH}`}
          role="img"
          aria-label={`Impel Down 1:1 world map. You are in ${g.zone.name} at ${g.depthMeters}m.`}
        >
          <defs>
            <linearGradient id="sea-world" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f2d4a" />
              <stop offset="8%" stopColor="#0a1f36" />
              <stop offset="55%" stopColor="#061224" />
              <stop offset="100%" stopColor="#030712" />
            </linearGradient>
            <pattern id="map-grid-1" width="320" height="320" patternUnits="userSpaceOnUse">
              <path d="M320 0H0V320" fill="none" stroke="#5393b518" strokeWidth="6" />
            </pattern>
          </defs>

          {/* Calm Belt sky above sea level (y < 440) and deep ocean below */}
          <rect x={-1000} y={-1200} width={WORLD_W + 2000} height={SEA_Y + 1200} fill="#122b47" />
          <rect x={-1000} y={SEA_Y} width={WORLD_W + 2000} height={WORLD_H + 1600} fill="url(#sea-world)" />
          <rect x={0} y={0} width={WORLD_W} height={WORLD_H} fill="url(#map-grid-1)" />

          {/* Calm Belt Sea Surface Line (0m) */}
          <line x1={-600} y1={SEA_Y} x2={WORLD_W + 600} y2={SEA_Y} stroke="#7bd5f5" strokeWidth={28} opacity={0.75} />
          <text x={3600} y={-280} fill="#9ee5ff" fontSize={145} fontWeight={900} letterSpacing="12" textAnchor="middle">
            IMPEL DOWN · ACT I VERTICAL DESCENT (0m → −950m ↓)
          </text>
          <text x={8500} y={-280} fill="#ff9d96" fontSize={145} fontWeight={900} letterSpacing="10" textAnchor="middle">
            ACT II RED ALERT ASCENT ↑
          </text>

          {/* Depth Fathom Sounding Rulers */}
          {[2100, 4400, 7000, 9800, 12900, 17000].map((dy) => (
            <g key={dy} opacity={0.42}>
              <line x1={0} y1={dy} x2={WORLD_W} y2={dy} stroke="#6eb4d6" strokeWidth={12} strokeDasharray="48 48" />
              <text x={80} y={dy - 42} fill="#9ed8f2" fontSize={125} fontWeight={800}>
                {depthAtY(dy)}m
              </text>
            </g>
          ))}

          {/* 1. Carved Impel Down Tunnels, Shafts & Chambers (1:1 exact carved geometry!) */}
          {world.cavities.map((cv, i) => {
            const bc = BIOME_COLOR[cv.biome];
            return (
              <rect
                key={"cav" + i}
                x={cv.x}
                y={cv.y}
                width={cv.w}
                height={cv.h}
                rx={24}
                fill={bc.fill}
                fillOpacity={0.62}
                stroke={bc.stroke}
                strokeOpacity={0.42}
                strokeWidth={12}
              />
            );
          })}

          {/* 1b. Hollow Knight Cartographer Shortcut Conduits (shows vertical loops across levels!) */}
          {[
            { x1: 3720, y1: 2120, x2: 3720, y2: 2420, flag: "Short12" },
            { x1: 1360, y1: 10160, x2: 1360, y2: 12080, flag: "Short45" },
            { x1: 4240, y1: 360, x2: 4560, y2: 1520, flag: "gate:armory" },
          ].map((sc, i) => {
            const open = g.has(sc.flag);
            return (
              <line
                key={"sc" + i}
                x1={sc.x1}
                y1={sc.y1}
                x2={sc.x2}
                y2={sc.y2}
                stroke={open ? "#67fad0" : "#ffad66"}
                strokeWidth={open ? 26 : 20}
                strokeOpacity={open ? 0.85 : 0.48}
                strokeDasharray={open ? undefined : "40 30"}
              />
            );
          })}

          {/* Subtle Engraved Cartographer Compass Rose */}
          <g transform="translate(880, 16960)" opacity={0.28} pointerEvents="none">
            <circle r={240} fill="none" stroke="#8ad4f5" strokeWidth={10} />
            <circle r={175} fill="none" stroke="#8ad4f5" strokeWidth={6} strokeDasharray="20 18" />
            <polygon points="0,-290 42,-42 0,-18 -42,-42" fill="#ffcf53" />
            <polygon points="0,290 42,42 0,18 -42,42" fill="#8ad4f5" />
            <polygon points="290,0 42,42 18,0 42,-42" fill="#8ad4f5" />
            <polygon points="-290,0 -42,42 -18,0 -42,-42" fill="#8ad4f5" />
            <text y={-320} textAnchor="middle" fill="#ffcf53" fontSize={84} fontWeight={900}>
              0m
            </text>
            <text y={385} textAnchor="middle" fill="#8ad4f5" fontSize={84} fontWeight={900}>
              −950m
            </text>
          </g>

          {/* 2. Clickable Zone Overlays (highlights explored vs uncharted + current & selected zone!) */}
          {world.zones.map((z) => {
            const bc = BIOME_COLOR[z.biome];
            const seen = g.seen.has(z.id);
            const isHere = g.zone.id === z.id;
            const isSel = selectedId === z.id;
            return (
              <g
                key={z.id}
                className={s.roomNode}
                onClick={(e) => {
                  e.stopPropagation();
                  if (dragOrigin.current?.moved) return;
                  setSelectedId(z.id);
                  setActiveFloor(floorGroup(z.floor));
                }}
              >
                <rect
                  x={z.x}
                  y={z.y}
                  width={z.w}
                  height={z.h}
                  rx={16}
                  fill={seen ? bc.fill : "#091728"}
                  fillOpacity={seen ? 0.55 : 0.35}
                  stroke={isHere ? "#ffcf53" : isSel ? "#7ef7e6" : seen ? bc.stroke : "#4a7394"}
                  strokeWidth={isHere ? 28 : isSel ? 22 : seen ? 14 : 8}
                  strokeDasharray={seen ? undefined : "36 24"}
                />
              </g>
            );
          })}

          {/* 3. Special Gates, Blast Doors, Cracked Floors/Walls & Barricades (skip raw bedrock rectangles for ultra-clean blueprint!) */}
          {world.solids.map((sl, i) => {
            if (!g.solidActive(sl) || sl.bedrock) return null;
            const isGate = Boolean(sl.openWhen);
            return (
              <rect
                key={i}
                x={sl.x}
                y={sl.y}
                width={sl.w}
                height={sl.h}
                fill={isGate ? "#ff7c59" : "#ffd26b"}
                stroke={isGate ? "#ffd2b8" : "#fff0b3"}
                strokeWidth={16}
              />
            );
          })}

          {/* 3. Real Platforms, Stairs, Breather Ledges, Express Rail & Moving Cargo Lift */}
          {g.platforms.map((p, i) => {
            if (p.unlock && !g.has(p.unlock)) return null;
            return (
              <rect
                key={i}
                x={p.x}
                y={p.y}
                width={p.w}
                height={22}
                fill={
                  p.kind === "rest"
                    ? "#67fad0"
                    : p.kind === "rail" || p.kind === "lift"
                      ? "#ffd666"
                      : p.kind === "crumble"
                        ? "#e39f64"
                        : "#cbdce8"
                }
                opacity={0.85}
              />
            );
          })}

          {/* 4. Your Live Breadcrumb Descent/Ascent Trail */}
          {trailPath && (
            <path
              d={trailPath}
              fill="none"
              stroke="#ffcf53"
              strokeWidth={22}
              strokeOpacity={0.55}
              strokeDasharray="36 24"
              strokeLinecap="round"
            />
          )}

          {/* 5. Landmarks (Den Den Mushi, Allies, Chests, Switches, Boss Arenas) */}
          {world.items.map((it) => {
            if (it.type === "crate") return null;
            if (!g.activeItem(it) && it.type !== "cell") return null;
            const isActiveCell = it.type === "cell" && g.cell === it.id;
            return (
              <g key={it.id} transform={`translate(${it.x}, ${it.y - 40})`}>
                {isActiveCell && (
                  <circle r={95} fill="none" stroke="#67fad0" strokeWidth={18} className={s.beaconPulse} />
                )}
                <circle r={48} fill={itemColor(it)} stroke="#050d18" strokeWidth={14} />
              </g>
            );
          })}
          {world.arenas.map((ar) => {
            const cleared = g.has("clear:" + ar.id);
            return (
              <g key={ar.id} transform={`translate(${ar.x + ar.w / 2}, ${ar.y + 95})`} opacity={cleared ? 0.35 : 0.95}>
                <circle r={68} fill={cleared ? "#0c2b26" : "#3a0f1c"} stroke={cleared ? "#67fad0" : "#ff6b6b"} strokeWidth={16} />
                <text y={26} textAnchor="middle" fontSize={78} fontWeight={900} fill={cleared ? "#67fad0" : "#ff9b9b"}>
                  {cleared ? "✓" : "☠"}
                </text>
              </g>
            );
          })}

          {/* 6. Zone Name Captions (dynamically sized to fit inside each chamber with zero overlap!) */}
          {world.zones.map((z) => {
            const isHere = g.zone.id === z.id;
            const isSel = selectedId === z.id;
            if (!showLabels && !isHere && !isSel) return null;
            const maxFs = showLabels ? 76 : 104;
            const fitFs = Math.max(38, Math.min(maxFs, ((z.w - 72) / Math.max(7, z.name.length)) * 1.52));
            return (
              <text
                key={z.id}
                x={z.x + z.w / 2}
                y={z.y + Math.max(58, fitFs * 0.95)}
                textAnchor="middle"
                fontSize={fitFs}
                fontWeight={900}
                fill={isHere ? "#ffe184" : g.seen.has(z.id) ? "#fff4dc" : "#9ec0d9"}
                stroke="#040b14"
                strokeWidth={Math.round(fitFs * 0.34)}
                paintOrder="stroke"
                pointerEvents="none"
              >
                {z.name}
              </text>
            );
          })}

          {/* 7. LIVE PLAYER BEACON ("YOU ARE HERE") at exact real-world (g.x, g.y) */}
          <g transform={`translate(${g.x}, ${g.y - 36})`} pointerEvents="none">
            <circle r={150} fill="#ffcf5338" stroke="#ffda6b" strokeWidth={22} className={s.beaconPulse} />
            <polygon
              points={g.face >= 0 ? "95,0 -55,-64 -25,0 -55,64" : "-95,0 55,-64 25,0 55,64"}
              fill="#ffe47a"
              stroke="#190e1c"
              strokeWidth={18}
            />
            {viewCam.zoom < 2.2 && (
              <g transform="translate(0, -175)">
                <rect x={-165} y={-72} width={330} height={128} rx={64} fill="#ffcf53" stroke="#130b16" strokeWidth={16} />
                <text y={22} textAnchor="middle" fontSize={84} fontWeight={900} fill="#170d1b" letterSpacing="6">
                  YOU
                </text>
              </g>
            )}
          </g>
        </svg>

        {/* Floating Map Controls */}
        <div className={s.mapControls} role="toolbar" aria-label="Map controls">
          <button onClick={locatePlayer} title="Center on your position (C)" aria-label="Locate me">
            <Crosshair size={16} />
            <span>Locate</span>
          </button>
          <button onClick={focusFullPrison} title="Show entire prison (F)" aria-label="Entire prison">
            <Maximize2 size={16} />
            <span>Full</span>
          </button>
          <button onClick={() => stepZoom(1.32)} title="Zoom in (+)" aria-label="Zoom in">
            <Plus size={16} />
          </button>
          <span className={s.zoomReadout}>{Math.round(viewCam.zoom * 100)}%</span>
          <button onClick={() => stepZoom(0.76)} title="Zoom out (−)" aria-label="Zoom out">
            <Minus size={16} />
          </button>
        </div>

        {/* Compact Legend */}
        <div className={s.mapLegend} aria-label="Map legend">
          <span><i className={s.legYou} /> You</span>
          <span><i className={s.legSnail} /> Den Den Mushi</span>
          <span><i className={s.legAlly} /> Ally</span>
          <span><i className={s.legChest} /> Crest / Gear</span>
          <span><i className={s.legBoss} /> Boss</span>
          <span><i className={s.legLock} /> Sealed Gate</span>
        </div>
      </div>

      {/* Right: 1:1 Zone Cutaway Inspector */}
      <aside className={s.inspector} aria-label="Zone inspector">
        <div className={s.inspectorHead}>
          <div className={s.inspectorTags}>
            <span className={s.floorTag} style={{ borderColor: selectedMeta.accent, color: selectedMeta.accent }}>
              {selectedZone.floor >= 8 ? "Red Alert" : `Level ${floorNumber[selectedZone.floor]}`} ·{" "}
              {depthAtY(selectedZone.y + selectedZone.h * 0.7)}m
            </span>
            <span className={s.statusTag} data-here={selectedZone.id === g.zone.id} data-seen={g.seen.has(selectedZone.id)}>
              {selectedZone.id === g.zone.id ? "Current Zone" : g.seen.has(selectedZone.id) ? "Charted" : "Uncharted"}
            </span>
          </div>
          <h3>{selectedZone.name}</h3>
          <p className={s.inspectorGoal}>
            {selectedZone.id === g.zone.id ? g.objective : selectedZone.goal}
          </p>
        </div>

        <div className={s.blueprintFrame}>
          <div className={s.blueprintBar}>
            <span><Compass size={13} /> 1:1 Geometry</span>
            <small>{Math.round(selectedZone.w / 10)}m × {Math.round(selectedZone.h / 10)}m</small>
          </div>
          <ZoneCutaway g={g} zone={selectedZone} />
        </div>

        {selectedPOIs.length > 0 && (
          <div className={s.inspectorBlock}>
            <h4>Landmarks</h4>
            <ul className={s.poiList}>
              {selectedPOIs.map((poi) => (
                <li key={poi.key} data-done={poi.done}>
                  <span className={s.poiDot} style={{ background: poi.accent }}>
                    {poi.done ? (
                      <Check size={10} />
                    ) : poi.kind === "boss" ? (
                      <Skull size={10} />
                    ) : poi.kind.includes("Snail") || poi.kind.includes("Mushi") ? (
                      <Radio size={10} />
                    ) : poi.kind === "Ally" ? (
                      <Users size={10} />
                    ) : poi.kind === "Switch" ? (
                      <KeyRound size={10} />
                    ) : (
                      <Sparkles size={10} />
                    )}
                  </span>
                  <span className={s.poiText}>
                    <strong>{poi.label}</strong>
                    {poi.note && <small>{poi.note}</small>}
                  </span>
                  <em>{poi.done ? "Done" : poi.kind}</em>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className={s.inspectorFooter}>
          <div className={s.crewRow} aria-label="Breakout squad">
            {Object.entries(allies).map(([name, perk]) => {
              const found = g.has(name);
              return (
                <span key={name} className={s.crewChip} data-found={found} title={perk}>
                  {found ? "✓" : "◇"} {name}
                </span>
              );
            })}
          </div>
          <div className={s.kitRow}>
            <span>
              <Navigation size={11} />{" "}
              {[
                "Heal",
                "Parry",
                ...Object.keys(kit)
                  .filter(g.has)
                  .map((k) => (k === "Double" ? "Double Jump" : k)),
              ].join(" · ")}
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}
