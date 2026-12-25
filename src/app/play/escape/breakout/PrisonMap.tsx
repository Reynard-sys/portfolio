"use client";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import {
  Check,
  Compass,
  Crosshair,
  Flag,
  Flame,
  Heart,
  KeyRound,
  Map as MapIcon,
  Maximize2,
  Minus,
  Navigation,
  Pin,
  Plus,
  Radio,
  Skull,
  Sparkles,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import {
  allies,
  crests,
  depthAtY,
  floorNumber,
  hazardPos,
  kit,
  SEA_Y,
  world,
  WORLD_H,
  WORLD_W,
  type Biome,
  type Crest,
  type Item,
  type Zone,
  zoneAt,
} from "./world";
import type { Run } from "./run";
import s from "./campaign.module.css";

type Camera = { cx: number; cy: number; zoom: number };
type Rect = { x: number; y: number; w: number; h: number };
type PinIcon = "star" | "skull" | "heart" | "flag";
type CustomPin = { id: string; x: number; y: number; icon: PinIcon };
type LayerKey = "allies" | "bosses" | "snails" | "gear" | "shortcuts" | "trail" | "traversal";

const PINS_KEY = "arcade:escape:pins:3";
const MIN_ZOOM = 0.88;
const MAX_ZOOM = 8.0;

export const BOSS_NAMES: Record<string, string> = {
  alpha: "Blugori Alpha",
  bull: "Minotaurus",
  rhino: "Minorhinoceros",
  sphinx: "Sphinx",
  hanny: "Hannyabal",
  venom: "Magellan",
  demon: "Venom Demon Magellan",
};

const MAIN_BOSS_ARENAS = ["alpha", "pit", "cauldron", "duo", "gates"] as const;

const LAYER_LABELS: { key: LayerKey; label: string; color: string }[] = [
  { key: "allies", label: "Allies", color: "#ffcf68" },
  { key: "bosses", label: "Bosses", color: "#ff6b6b" },
  { key: "snails", label: "Snails", color: "#67fad0" },
  { key: "gear", label: "Gear/Secrets", color: "#8ce8ff" },
  { key: "shortcuts", label: "Shortcuts", color: "#ffa866" },
  { key: "trail", label: "Trail", color: "#ffcf53" },
  { key: "traversal", label: "Clawline/Orbs", color: "#d19cff" },
];

const PIN_CHOICES: { id: PinIcon; label: string; color: string; Icon: typeof Star }[] = [
  { id: "star", label: "Star", color: "#ffe07d", Icon: Star },
  { id: "skull", label: "Danger", color: "#ff7272", Icon: Skull },
  { id: "heart", label: "Shelter", color: "#ff8fb1", Icon: Heart },
  { id: "flag", label: "Marker", color: "#76f7d6", Icon: Flag },
];

const PIN_COLOR: Record<PinIcon, string> = {
  star: "#ffe07d",
  skull: "#ff7272",
  heart: "#ff8fb1",
  flag: "#76f7d6",
};

const SHORTCUTS = [
  { x1: 3720, y1: 2120, x2: 3720, y2: 2420, flag: "Short12", label: "L1↔L2 Hatch" },
  { x1: 1360, y1: 10160, x2: 1360, y2: 12080, flag: "Short45", label: "L4↔L5 Thermal" },
  { x1: 4240, y1: 360, x2: 4560, y2: 1520, flag: "gate:armory", label: "Express Rail" },
] as const;

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function readPins(): CustomPin[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(PINS_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (p): p is CustomPin =>
        p &&
        typeof p.id === "string" &&
        Number.isFinite(p.x) &&
        Number.isFinite(p.y) &&
        (p.icon === "star" || p.icon === "skull" || p.icon === "heart" || p.icon === "flag"),
    );
  } catch {
    return [];
  }
}

function writePins(pins: CustomPin[]) {
  try {
    localStorage.setItem(PINS_KEY, JSON.stringify(pins));
  } catch {}
}

type FloorMeta = {
  key: string;
  id: number;
  act: 1 | 2;
  code: string;
  name: string;
  depth: string;
  accent: string;
  tint: string;
  zoneIds?: string[];
  badge?: string;
};

const FLOOR_LIST: FloorMeta[] = [
  { key: "l1", id: 1, act: 1, code: "L1", name: "Crimson Hell", depth: "−120m", accent: "#ff7e74", tint: "#3b1720" },
  { key: "l2", id: 2, act: 1, code: "L2", name: "Wild Beast Hell", depth: "−260m", accent: "#72d8c7", tint: "#133235" },
  { key: "l3", id: 3, act: 1, code: "L3", name: "Starvation Hell", depth: "−400m", accent: "#f7c966", tint: "#352815" },
  { key: "l4", id: 4, act: 1, code: "L4", name: "Blazing Hell", depth: "−550m", accent: "#ff914d", tint: "#3a1e14" },
  { key: "l5", id: 5, act: 1, code: "L5", name: "Freezing Hell", depth: "−720m / 5.5", accent: "#7cd7ff", tint: "#122b3d" },
  { key: "l6", id: 7, act: 1, code: "L6", name: "Eternal Hell", depth: "−950m", accent: "#c59bff", tint: "#24193d" },
  { key: "a1", id: 8, act: 2, code: "6→4", name: "Poison Chase", depth: "Ascent I", accent: "#ff6b8b", tint: "#351428" },
  { key: "a2", id: 9, act: 2, code: "4→3", name: "Warden’s Stand", depth: "Ascent II", accent: "#ff8c66", tint: "#381c1a" },
  {
    key: "a3",
    id: 10,
    act: 2,
    code: "2→1",
    name: "The Great Riot",
    depth: "Ascent III",
    accent: "#ffad5c",
    tint: "#382214",
    zoneIds: ["station", "riot"],
  },
  {
    key: "abyss",
    id: 12,
    act: 2,
    code: "⚡",
    name: "Abyssal Ascent",
    depth: "Threshold→0m",
    accent: "#ff724c",
    tint: "#3c1324",
    zoneIds: ["threshold", "throat", "bulkhead"],
    badge: "Escape",
  },
  { key: "gates", id: 11, act: 2, code: "00", name: "Gates of Justice", depth: "0m Surface", accent: "#ffe07d", tint: "#193046" },
];

const BIOME_COLOR: Record<Biome, { fill: string; stroke: string; contour: string }> = {
  dock: { fill: "#173147", stroke: "#88bdd9", contour: "#2b5678" },
  crimson: { fill: "#3e1927", stroke: "#ff8378", contour: "#6e2c40" },
  beast: { fill: "#13353a", stroke: "#74dbca", contour: "#245d63" },
  starvation: { fill: "#3a2915", stroke: "#f7c966", contour: "#6e4e27" },
  blazing: { fill: "#3d1d13", stroke: "#ff914d", contour: "#753721" },
  mirror: { fill: "#1f244c", stroke: "#9beeff", contour: "#3d4a8a" },
  freezing: { fill: "#122f45", stroke: "#7cd7ff", contour: "#25577a" },
  newkama: { fill: "#40183a", stroke: "#ff9ccc", contour: "#732d67" },
  eternal: { fill: "#23173d", stroke: "#c59bff", contour: "#472f75" },
  alert: { fill: "#3a1322", stroke: "#ff727d", contour: "#6e263f" },
  gates: { fill: "#1b3650", stroke: "#ffe07d", contour: "#3e698a" },
};

function floorKeyForZone(z: Zone): string {
  if (z.id === "threshold" || z.id === "throat" || z.id === "bulkhead") return "abyss";
  if (z.id === "station" || z.id === "riot") return "a3";
  if (z.floor === 5 || z.floor === 6) return "l5";
  if (z.floor === 7) return "l6";
  if (z.floor === 8) return "a1";
  if (z.floor === 9) return "a2";
  if (z.floor === 11) return "gates";
  return `l${z.floor}`;
}

function floorMetaForZone(z: Zone): FloorMeta {
  const key = floorKeyForZone(z);
  return FLOOR_LIST.find((m) => m.key === key) ?? FLOOR_LIST[0];
}

function zonesForMeta(meta: FloorMeta): Zone[] {
  if (meta.zoneIds) {
    return world.zones.filter((z) => meta.zoneIds!.includes(z.id));
  }
  return world.zones.filter((z) => floorKeyForZone(z) === meta.key);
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
    y: Math.max(-140, y1 - padY),
    w: Math.min(WORLD_W, x2 - x1 + padX * 2),
    h: Math.min(WORLD_H + 220, y2 - y1 + padY * 2),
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

function itemLayer(it: Item): LayerKey {
  if (it.type === "cell") return "snails";
  if (it.type === "ally" || it.id === "Ivankov") return "allies";
  return "gear";
}

/** Dynamic Vivre Card critical-path objective target derived directly from `g.flags`. */
function computeObjectiveTarget(g: Run): { zoneId: string; label: string; x: number; y: number } {
  const pick = (zoneId: string, label: string, x?: number, y?: number) => {
    const z = world.zoneById[zoneId] ?? world.zones[0];
    return {
      zoneId: z.id,
      label,
      x: x ?? z.x + z.w / 2,
      y: y ?? z.y + z.h / 2,
    };
  };
  if (!g.has("Dash")) return pick("alpha", "Blugori Alpha · Rubber Dash");
  if (!g.has("Climb")) return pick("aviary", "Shattered Aviary · Wall Climb", 2680, 3920);
  if (!g.has("West")) return pick("west", "West Cogwork Gallery · Override", 840, 6160);
  if (!g.has("clear:lock")) return pick("lock", "Lockdown Cell-Block · Clear Waves");
  if (!g.hasClawline) return pick("east", "East Cogwork Gauntlet · Clawline", 6280, 6160);
  if (!g.has("East")) return pick("east", "East Cogwork Gauntlet · Override", 5000, 6160);
  if (!g.has("Dive")) return pick("pit", "Minotaurus Pit · Aerial Dive");
  if (!g.has("smash:pit")) return pick("pit", "Minotaurus Pit · Dive Smash Floor", 2980, 8400);
  if (!g.has("Double")) return pick("forge", "Warden’s Armory · Double Jump", 7015, 9960);
  if (!g.has("clear:cauldron")) return pick("cauldron", "Boiling Cauldron · Magellan");
  if (!g.has("Burst")) return pick("sanctuary", "Newkama Land · Ivankov", 1360, 15160);
  if (!g.hasSoar) return pick("vault", "Deepest Cells · Silk Soar", 5140, 17000);
  if (!g.has("Flame")) return pick("ace", "Ace’s Cell · Vivre Card", 6120, 17200);
  if (!g.has("clear:lift")) {
    if (g.has("Lift") || g.zone.id === "landing" || g.zone.id === "lift") {
      return pick("lift", "Cargo Lift · Ascend to L3", 8440, Math.min(9180, Math.max(6160, g.liftY)));
    }
    return pick("landing", "Security Landing · Safe Cell #7", 7640, 9240);
  }
  if (!g.has("clear:duo")) return pick("duo", "Warden’s Stand · Hannyabal");
  if (!g.has("escaped:abyss")) {
    return pick(
      "bulkhead",
      "Abyssal Ascent · Silk Soar to 0m",
      world.metrics.abyssSoarX,
      world.metrics.abyssSoarY - 40,
    );
  }
  return pick("gates", "Gates of Justice · Final Stand");
}

function pinSvgPath(icon: PinIcon): string {
  if (icon === "star") return "M0,-44 L12,-14 L44,-14 L18,6 L28,38 L0,18 L-28,38 L-18,6 L-44,-14 L-12,-14 Z";
  if (icon === "heart") return "M0,36 C-42,10 -46,-30 -18,-36 C-6,-38 0,-26 0,-20 C0,-26 6,-38 18,-36 C46,-30 42,10 0,36 Z";
  if (icon === "flag") return "M-20,42 L-20,-42 L34,-20 L-20,2 Z";
  return "M-26,-8 C-26,-34 26,-34 26,-8 C26,6 16,14 14,28 L-14,28 C-16,14 -26,6 -26,-8 Z M-12,38 L12,38";
}

function CustomPinGlyph({
  pin,
  scale = 1,
  onClick,
  pinMode,
}: {
  pin: CustomPin;
  scale?: number;
  onClick?: (e: ReactPointerEvent<SVGGElement> | React.MouseEvent<SVGGElement>) => void;
  pinMode?: boolean;
}) {
  const color = PIN_COLOR[pin.icon];
  return (
    <g
      transform={`translate(${pin.x}, ${pin.y}) scale(${scale})`}
      className={pinMode ? s.pinRemovable : undefined}
      onClick={onClick}
      style={{ cursor: pinMode ? "pointer" : undefined }}
    >
      <circle r={60} fill="#091322e0" stroke={color} strokeWidth={12} />
      <path d={pinSvgPath(pin.icon)} fill={pin.icon === "skull" ? "none" : color} stroke={color} strokeWidth={pin.icon === "skull" ? 10 : 4} strokeLinejoin="round" />
      {pin.icon === "skull" && (
        <>
          <circle cx={-10} cy={-8} r={5} fill={color} />
          <circle cx={10} cy={-8} r={5} fill={color} />
        </>
      )}
    </g>
  );
}

/**
 * 1:1 Cutaway Preview of a Single Selected Zone with real geometry,
 * Clawline Rings, Void Pogo Orbs, Updrafts, Silk-Soar Beacon & active rising hazard!
 */
function ZoneCutaway({ g, zone, pins }: { g: Run; zone: Zone; pins: CustomPin[] }) {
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
        (sl) => (!sl.hides || g.has("Buggy")) && sl.x + sl.w >= vx && sl.x <= vx + vw && sl.y + sl.h >= vy && sl.y <= vy + vh,
      ),
    [g, vx, vy, vw, vh],
  );
  const localPlats = useMemo(
    () => g.platforms.filter((p) => p.x + p.w >= vx && p.x <= vx + vw && p.y >= vy && p.y <= vy + vh),
    [g.platforms, vx, vy, vw, vh],
  );
  const localItems = useMemo(
    () => world.items.filter((i) => i.x >= vx && i.x <= vx + vw && i.y >= vy && i.y <= vy + vh),
    [vx, vy, vw, vh],
  );
  const localHazards = useMemo(
    () =>
      world.hazards.filter((h) => {
        const minX = Math.min(h.x, h.x2 ?? h.x) - (h.w ?? h.r ?? 60);
        const maxX = Math.max(h.x, h.x2 ?? h.x) + (h.w ?? h.r ?? 60);
        const minY = Math.min(h.y, h.y2 ?? h.y) - h.h;
        const maxY = Math.max(h.y, h.y2 ?? h.y) + h.h;
        return maxX >= vx && minX <= vx + vw && maxY >= vy && minY <= vy + vh;
      }),
    [vx, vy, vw, vh],
  );
  const localPins = useMemo(
    () => pins.filter((p) => p.x >= vx && p.x <= vx + vw && p.y >= vy && p.y <= vy + vh),
    [pins, vx, vy, vw, vh],
  );

  const risingVenom = g.venomActive && zone.id === "shaft";
  const risingAbyss = g.abyssActive && (zone.id === "threshold" || zone.id === "throat" || zone.id === "bulkhead");
  const hazardLineY = risingAbyss ? g.abyssY : risingVenom ? g.venomY : null;

  return (
    <svg
      viewBox={`${vx} ${vy} ${vw} ${vh}`}
      className={s.miniBlueprint}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Live 1:1 cross-section of ${zone.name}`}
    >
      <defs>
        <pattern id={`cut-hatch-${zone.id}`} width="64" height="64" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="64" stroke="#39668622" strokeWidth="10" />
        </pattern>
        <linearGradient id={`cut-magma-${zone.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={risingAbyss ? "#ff8248" : "#d978ff"} stopOpacity="0.92" />
          <stop offset="30%" stopColor={risingAbyss ? "#9c1e38" : "#5e1c78"} stopOpacity="0.72" />
          <stop offset="100%" stopColor="#120416" stopOpacity="0.88" />
        </linearGradient>
      </defs>

      <rect x={vx} y={vy} width={vw} height={vh} fill="#06101e" />
      <rect x={vx} y={vy} width={vw} height={vh} fill={`url(#cut-hatch-${zone.id})`} />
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
            fillOpacity={0.82}
            stroke={BIOME_COLOR[cv.biome].stroke}
            strokeOpacity={0.28}
            strokeWidth={8}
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
      {localPlats.map((p, i) => {
        if (p.unlock && !g.has(p.unlock)) return null;
        if (p.kind === "flip") {
          return (
            <g key={i}>
              <line
                x1={p.x}
                y1={p.y + 10}
                x2={p.x + p.w}
                y2={p.y + 10}
                stroke="#6de5f5"
                strokeWidth={14}
                strokeOpacity={0.55}
              />
              <line
                x1={p.x}
                y1={p.y + 10}
                x2={p.x + p.w}
                y2={p.y + 10}
                stroke="#ffd86b"
                strokeWidth={14}
                strokeDasharray="34 24"
              />
            </g>
          );
        }
        return (
          <rect
            key={i}
            x={p.x}
            y={p.y}
            width={p.w}
            height={20}
            fill={
              p.kind === "rest"
                ? "#67fad0"
                : p.kind === "lift" || p.kind === "rail"
                  ? "#ffd26b"
                  : p.kind === "crumble"
                    ? "#e39f64"
                    : "#dce8f2"
            }
          />
        );
      })}

      {/* Traversal Markers: Clawline Rings, Void Pogo Orbs, Saws, Wingmoulds, Springs, Updrafts & Silk-Soar Beacon */}
      {localHazards.map((h, i) => {
        if (h.type === "ring") {
          return (
            <g key={"hz" + i} transform={`translate(${h.x}, ${h.y})`}>
              <circle r={34} fill="#ffcf5326" stroke="#ffda6b" strokeWidth={11} />
              <circle r={12} fill="#fff3c4" />
            </g>
          );
        }
        if (h.type === "orb") {
          return (
            <g key={"hz" + i} transform={`translate(${h.x}, ${h.y})`}>
              <circle r={30} fill="#9c59ff55" stroke="#dcaeff" strokeWidth={10} />
              <circle r={15} fill="#e8c8ff" />
            </g>
          );
        }
        if (h.type === "saw") {
          const pos = hazardPos(h, g.time);
          const sr = Math.max(24, h.r ?? 28);
          return (
            <g key={"hz" + i}>
              {(h.x2 !== undefined || h.y2 !== undefined) && (
                <line
                  x1={h.x}
                  y1={h.y}
                  x2={h.x2 ?? h.x}
                  y2={h.y2 ?? h.y}
                  stroke="#c85b6a"
                  strokeWidth={10}
                  strokeDasharray="20 16"
                  strokeLinecap="round"
                  opacity={0.85}
                />
              )}
              <g transform={`translate(${pos.x}, ${pos.y})`}>
                <circle r={sr} fill="#2f1722" stroke="#d95367" strokeWidth={9} />
                <circle r={sr * 0.62} fill="none" stroke="#c8d6e3" strokeWidth={7} strokeDasharray="11 9" />
                <circle r={sr * 0.25} fill="#ff8f99" />
              </g>
            </g>
          );
        }
        if (h.type === "wingmould") {
          const pos = hazardPos(h, g.time);
          return (
            <g key={"hz" + i}>
              {(h.x2 !== undefined || h.y2 !== undefined) && (
                <line
                  x1={h.x}
                  y1={h.y}
                  x2={h.x2 ?? h.x}
                  y2={h.y2 ?? h.y}
                  stroke="#f0dfb0"
                  strokeWidth={6}
                  strokeDasharray="16 14"
                  opacity={0.55}
                />
              )}
              <polygon
                points="0,-28 24,0 0,28 -24,0"
                transform={`translate(${pos.x}, ${pos.y})`}
                fill="#fff4d4"
                stroke="#d9ad4e"
                strokeWidth={9}
                strokeLinejoin="round"
              />
            </g>
          );
        }
        if (h.type === "spring") {
          return (
            <g key={"hz" + i} transform={`translate(${h.x}, ${h.y - 10})`}>
              <polyline
                points="-28,12 0,-18 28,12"
                fill="none"
                stroke="#ffdf6b"
                strokeWidth={12}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );
        }
        if (h.type === "updraft") {
          const uw = h.w ?? 140;
          return (
            <g key={"hz" + i}>
              <rect
                x={h.x - uw / 2}
                y={h.y - h.h}
                width={uw}
                height={h.h}
                fill="#7de8ff26"
                stroke="#8aefff88"
                strokeWidth={8}
                strokeDasharray="24 18"
              />
            </g>
          );
        }
        if (h.type === "soar") {
          const sw = h.w ?? 140;
          return (
            <g key={"hz" + i}>
              <rect
                x={h.x - sw / 2}
                y={h.y - h.h}
                width={sw}
                height={h.h}
                fill="#ffe68842"
                stroke="#ffea9c"
                strokeWidth={12}
                className={s.beaconPulse}
              />
            </g>
          );
        }
        if (h.type === "lava" || h.type === "abyss") {
          return (
            <rect
              key={"hz" + i}
              x={h.x}
              y={h.y}
              width={h.w ?? 120}
              height={Math.max(24, h.h)}
              fill={h.type === "lava" ? "#ff6838aa" : "#6c2c9ecc"}
            />
          );
        }
        return null;
      })}

      {/* Active Rising Venom or Void-Magma Abyss Wave */}
      {hazardLineY !== null && hazardLineY <= vy + vh && (
        <g>
          <rect
            x={vx}
            y={Math.max(vy, hazardLineY)}
            width={vw}
            height={Math.max(0, vy + vh - Math.max(vy, hazardLineY))}
            fill={`url(#cut-magma-${zone.id})`}
          />
          <line
            x1={vx}
            y1={Math.max(vy, hazardLineY)}
            x2={vx + vw}
            y2={Math.max(vy, hazardLineY)}
            stroke={risingAbyss ? "#ffcf68" : "#f0a6ff"}
            strokeWidth={16}
          />
        </g>
      )}

      {/* Sphinx Wall during Chase */}
      {g.sphinxActive && zone.id === "bridge" && (
        <line x1={g.sphinxX} y1={vy} x2={g.sphinxX} y2={vy + vh} stroke="#ff6b6b" strokeWidth={24} strokeDasharray="36 20" />
      )}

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
      {localPins.map((pin) => (
        <CustomPinGlyph key={pin.id} pin={pin} scale={0.68} />
      ))}
      {isHere && (
        <g transform={`translate(${g.x}, ${g.y - 30})`}>
          <circle r={66} fill="#ffcf5340" stroke="#ffcf53" strokeWidth={10} className={s.beaconPulse} />
          <circle r={30} fill="#ffe47a" stroke="#130b16" strokeWidth={10} />
        </g>
      )}
    </svg>
  );
}

/**
 * Unobtrusive Silksong-style In-Game Corner Mini-Map Radar.
 * Renders a live zoomed window around `(g.x, g.y)` with carved walls, platforms,
 * Clawline rings, Void Orbs, active Den Den Mushi, rising Venom/Abyss, and facing chevron!
 */
export function MiniMap({ g, onOpenMap }: { g: Run; onOpenMap?: () => void }) {
  const winW = 1900;
  const winH = 1290;
  const vx = g.x - winW / 2;
  const vy = g.y - winH / 2;
  const bc = BIOME_COLOR[g.zone.biome];
  const risingAbyss = g.abyssActive && (g.zone.id === "threshold" || g.zone.id === "throat" || g.zone.id === "bulkhead");
  const risingVenom = g.venomActive && g.zone.id === "shaft";
  const hazardY = risingAbyss ? g.abyssY : risingVenom ? g.venomY : null;

  const cavities = world.cavities.filter(
    (cv) => cv.x + cv.w >= vx && cv.x <= vx + winW && cv.y + cv.h >= vy && cv.y <= vy + winH,
  );
  const plats = g.platforms.filter(
    (p) =>
      (!p.unlock || g.has(p.unlock)) &&
      p.x + p.w >= vx &&
      p.x <= vx + winW &&
      p.y >= vy - 40 &&
      p.y <= vy + winH + 40,
  );
  const gates = world.solids.filter(
    (sl) =>
      !sl.bedrock &&
      (!sl.hides || g.has("Buggy")) &&
      g.solidActive(sl) &&
      sl.x + sl.w >= vx &&
      sl.x <= vx + winW &&
      sl.y + sl.h >= vy &&
      sl.y <= vy + winH,
  );
  const hz = world.hazards.filter((h) => {
    if (
      h.type !== "ring" &&
      h.type !== "orb" &&
      h.type !== "soar" &&
      h.type !== "updraft" &&
      h.type !== "saw" &&
      h.type !== "wingmould" &&
      h.type !== "spring"
    ) {
      return false;
    }
    const minX = Math.min(h.x, h.x2 ?? h.x) - (h.w ?? h.r ?? 60);
    const maxX = Math.max(h.x, h.x2 ?? h.x) + (h.w ?? h.r ?? 60);
    const minY = Math.min(h.y, h.y2 ?? h.y) - h.h;
    const maxY = Math.max(h.y, h.y2 ?? h.y) + h.h;
    return maxX >= vx && minX <= vx + winW && maxY >= vy && minY <= vy + winH;
  });
  const nearbyItems = world.items.filter(
    (it) =>
      it.type !== "crate" &&
      (it.type === "cell" || g.activeItem(it)) &&
      it.x >= vx &&
      it.x <= vx + winW &&
      it.y >= vy &&
      it.y <= vy + winH,
  );

  return (
    <button
      type="button"
      className={s.miniMap}
      data-alert={risingAbyss || risingVenom || undefined}
      onClick={onOpenMap}
      aria-label={`Mini-map radar: ${g.zone.name}. Click or press M to open full chart, Tab to toggle.`}
      title="Open full chart (M) · Toggle radar (Tab)"
    >
      <svg viewBox={`${vx} ${vy} ${winW} ${winH}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect x={vx} y={vy} width={winW} height={winH} fill="#040b16" />
        {cavities.map((cv, i) => (
          <rect
            key={i}
            x={cv.x}
            y={cv.y}
            width={cv.w}
            height={cv.h}
            fill={BIOME_COLOR[cv.biome].fill}
            fillOpacity={0.9}
            stroke={BIOME_COLOR[cv.biome].stroke}
            strokeOpacity={0.45}
            strokeWidth={14}
          />
        ))}
        {gates.map((sl, i) => (
          <rect
            key={"g" + i}
            x={sl.x}
            y={sl.y}
            width={sl.w}
            height={sl.h}
            fill={sl.openWhen ? "#ff7c59" : "#ffd26b"}
          />
        ))}
        {plats.map((p, i) => {
          if (p.kind === "flip") {
            return (
              <g key={"p" + i} opacity={0.9}>
                <line
                  x1={p.x}
                  y1={p.y + 12}
                  x2={p.x + p.w}
                  y2={p.y + 12}
                  stroke="#6de5f5"
                  strokeWidth={22}
                  strokeOpacity={0.5}
                />
                <line
                  x1={p.x}
                  y1={p.y + 12}
                  x2={p.x + p.w}
                  y2={p.y + 12}
                  stroke="#ffd86b"
                  strokeWidth={22}
                  strokeDasharray="44 30"
                />
              </g>
            );
          }
          return (
            <rect
              key={"p" + i}
              x={p.x}
              y={p.y}
              width={p.w}
              height={28}
              fill={
                p.kind === "rest"
                  ? "#67fad0"
                  : p.kind === "lift" || p.kind === "rail"
                    ? "#ffd666"
                    : p.kind === "crumble"
                      ? "#e39f64"
                      : "#cfe0ed"
              }
              opacity={0.85}
            />
          );
        })}
        {hz.map((h, i) => {
          if (h.type === "ring") {
            return <circle key={"h" + i} cx={h.x} cy={h.y} r={34} fill="none" stroke="#ffda6b" strokeWidth={16} />;
          }
          if (h.type === "orb") {
            return <circle key={"h" + i} cx={h.x} cy={h.y} r={28} fill="#d79eff" />;
          }
          if (h.type === "saw") {
            const pos = hazardPos(h, g.time);
            const sr = Math.max(28, h.r ?? 28);
            return (
              <g key={"h" + i}>
                {(h.x2 !== undefined || h.y2 !== undefined) && (
                  <line
                    x1={h.x}
                    y1={h.y}
                    x2={h.x2 ?? h.x}
                    y2={h.y2 ?? h.y}
                    stroke="#c85b6a"
                    strokeWidth={14}
                    strokeDasharray="28 22"
                    strokeLinecap="round"
                  />
                )}
                <g transform={`translate(${pos.x}, ${pos.y})`}>
                  <circle r={sr} fill="#2d1520" stroke="#e0586d" strokeWidth={14} />
                  <circle r={sr * 0.56} fill="none" stroke="#cfdce8" strokeWidth={10} strokeDasharray="16 12" />
                </g>
              </g>
            );
          }
          if (h.type === "wingmould") {
            const pos = hazardPos(h, g.time);
            return (
              <polygon
                key={"h" + i}
                points="0,-36 30,0 0,36 -30,0"
                transform={`translate(${pos.x}, ${pos.y})`}
                fill="#fff4d4"
                stroke="#d9ad4e"
                strokeWidth={12}
                strokeLinejoin="round"
              />
            );
          }
          if (h.type === "spring") {
            return (
              <polyline
                key={"h" + i}
                points="-36,16 0,-22 36,16"
                transform={`translate(${h.x}, ${h.y - 12})`}
                fill="none"
                stroke="#ffdf6b"
                strokeWidth={18}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          }
          if (h.type === "updraft") {
            const uw = h.w ?? 140;
            return <rect key={"h" + i} x={h.x - uw / 2} y={h.y - h.h} width={uw} height={h.h} fill="#7ceaff38" />;
          }
          if (h.type === "soar") {
            const sw = h.w ?? 140;
            return <rect key={"h" + i} x={h.x - sw / 2} y={h.y - h.h} width={sw} height={h.h} fill="#ffe68866" />;
          }
          return null;
        })}
        {nearbyItems.map((it) => {
          const isSnail = it.type === "cell";
          const isActiveSnail = isSnail && g.cell === it.id;
          return (
            <circle
              key={it.id}
              cx={it.x}
              cy={it.y - 26}
              r={isActiveSnail ? 44 : 34}
              fill={itemColor(it)}
              stroke="#050d18"
              strokeWidth={12}
            />
          );
        })}
        {hazardY !== null && hazardY <= vy + winH && (
          <g>
            <rect
              x={vx}
              y={Math.max(vy, hazardY)}
              width={winW}
              height={Math.max(0, vy + winH - Math.max(vy, hazardY))}
              fill={risingAbyss ? "#b8293acc" : "#7e25a8cc"}
            />
            <line
              x1={vx}
              y1={Math.max(vy, hazardY)}
              x2={vx + winW}
              y2={Math.max(vy, hazardY)}
              stroke={risingAbyss ? "#ffcf68" : "#f0a6ff"}
              strokeWidth={24}
            />
          </g>
        )}
        {/* Live Player Facing Arrow */}
        <g transform={`translate(${g.x}, ${g.y - 30})`}>
          <circle r={76} fill="#ffcf532e" stroke={bc.stroke} strokeWidth={12} strokeOpacity={0.7} />
          <polygon
            points={g.face >= 0 ? "58,0 -34,-40 -14,0 -34,40" : "-58,0 34,-40 14,0 34,40"}
            fill="#ffe47a"
            stroke="#130b16"
            strokeWidth={12}
          />
        </g>
      </svg>
      <div className={s.miniMapBar}>
        <span>{g.zone.floor >= 8 ? "ALERT" : `L${floorNumber[g.zone.floor]}`}</span>
        <small>{g.depthMeters === 0 ? "0m" : `${g.depthMeters}m`} · TAB</small>
      </div>
    </button>
  );
}

export function PrisonMap({ g }: { g: Run }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [vp, setVp] = useState({ w: 860, h: 520 });
  const [selectedId, setSelectedId] = useState<string>(g.zone.id);
  const [activeFloorKey, setActiveFloorKey] = useState<string>(floorKeyForZone(g.zone));
  const [isDragging, setIsDragging] = useState(false);

  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({
    allies: true,
    bosses: true,
    snails: true,
    gear: true,
    shortcuts: true,
    trail: true,
    traversal: true,
  });

  const [pinMode, setPinMode] = useState(false);
  const [pinIcon, setPinIcon] = useState<PinIcon>("star");
  const [pins, setPins] = useState<CustomPin[]>(() => readPins());

  const savePins = useCallback((next: CustomPin[]) => {
    setPins(next);
    writePins(next);
  }, []);

  const toggleLayer = useCallback((key: LayerKey) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const objective = useMemo(() => computeObjectiveTarget(g), [g]);

  const initialCam = useMemo(
    () => cameraForRect(boundsForZones(zonesForMeta(floorMetaForZone(g.zone))), 860, 520, 1.08),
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
      setCam(cameraForRect(boundsForZones(zonesForMeta(floorMetaForZone(g.zone))), vp.w, vp.h, 1.08));
    }
  }, [vp.w, vp.h, g.zone]);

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
    setActiveFloorKey("all");
    setAnimateCam(true);
    setCam({ cx: WORLD_W / 2, cy: WORLD_H / 2 - 140, zoom: 0.9 });
  }, []);

  const focusFloorMeta = useCallback(
    (meta: FloorMeta) => {
      setActiveFloorKey(meta.key);
      setAnimateCam(true);
      setCam(cameraForRect(boundsForZones(zonesForMeta(meta)), vp.w, vp.h, 1.08));
    },
    [vp.w, vp.h],
  );

  const locatePlayer = useCallback(() => {
    setSelectedId(g.zone.id);
    setActiveFloorKey(floorKeyForZone(g.zone));
    setAnimateCam(true);
    setCam(
      cameraForRect(
        { x: g.x - 1100, y: g.y - 750, w: 2200, h: 1500 },
        vp.w,
        vp.h,
        1.05,
      ),
    );
  }, [g.x, g.y, g.zone, vp.w, vp.h]);

  const focusObjective = useCallback(() => {
    const z = world.zoneById[objective.zoneId];
    if (!z) return;
    setSelectedId(z.id);
    setActiveFloorKey(floorKeyForZone(z));
    setAnimateCam(true);
    setCam(cameraForRect(boundsForZones([z]), vp.w, vp.h, 1.15));
  }, [objective.zoneId, vp.w, vp.h]);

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
      } else if (ev.code === "KeyO") {
        focusObjective();
        ev.preventDefault();
      } else if (ev.code === "KeyP") {
        setPinMode((p) => !p);
        ev.preventDefault();
      } else if (ev.code === "KeyF" || ev.code === "Digit0") {
        focusFullPrison();
        ev.preventDefault();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cam.zoom, focusFullPrison, focusObjective, locatePlayer, stepZoom]);

  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragOrigin = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);

  const clientToWorld = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const wp = pt.matrixTransform(ctm.inverse());
    return { x: Math.round(wp.x), y: Math.round(wp.y) };
  }, []);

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
    const origin = dragOrigin.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
    if (pointers.current.size === 0) {
      setIsDragging(false);
      if (pinMode && origin && !origin.moved && !(e.target as HTMLElement).closest("button")) {
        const wp = clientToWorld(e.clientX, e.clientY);
        if (wp) {
          const hitRadius = Math.max(72, 22 / Math.max(0.01, renderScale));
          const existing = pins.find((p) => Math.hypot(p.x - wp.x, p.y - wp.y) < hitRadius);
          if (existing) {
            savePins(pins.filter((p) => p.id !== existing.id));
          } else {
            savePins([...pins, { id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, x: wp.x, y: wp.y, icon: pinIcon }]);
          }
        }
      }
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
  const selectedMeta = floorMetaForZone(selectedZone);

  const trailPath = useMemo(() => {
    if (g.trail.length < 2) return "";
    return g.trail.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x} ${pt.y - 24}`).join(" ");
  }, [g.trail]);

  // Curved golden Vivre Card route thread from player to next critical-path objective
  const routeThread = useMemo(() => {
    const sx = g.x;
    const sy = g.y - 36;
    const ex = objective.x;
    const ey = objective.y;
    const dx = ex - sx;
    const dy = ey - sy;
    const dist = Math.hypot(dx, dy);
    if (dist < 140) return "";
    const curve = Math.min(900, dist * 0.22);
    const nx = -dy / dist;
    const ny = dx / dist;
    const cx = (sx + ex) / 2 + nx * curve * 0.45;
    const cy = (sy + ey) / 2 + ny * curve * 0.45;
    return `M${sx} ${sy} Q${cx} ${cy} ${ex} ${ey}`;
  }, [g.x, g.y, objective.x, objective.y]);

  const chartedPct = Math.round((g.seen.size / world.zones.length) * 100);
  const bossesCleared = MAIN_BOSS_ARENAS.filter((id) => g.has("clear:" + id) || (id === "gates" && g.ending > 0)).length;
  const crestsFound = (Object.keys(crests) as Crest[]).filter((c) => g.has(c)).length;
  const totalCrests = Object.keys(crests).length;

  const selectedPOIs = useMemo(() => {
    const list: { key: string; kind: string; label: string; done: boolean; accent: string; note?: string }[] = [];
    if (selectedZone.arenaId) {
      const ar = world.arenaById[selectedZone.arenaId];
      const bosses = Array.from(
        new Set(
          ar.waves
            .flat()
            .filter((k) => k in BOSS_NAMES)
            .map((k) => BOSS_NAMES[k]),
        ),
      );
      list.push({
        key: "arena",
        kind: "boss",
        label: bosses.length ? `Boss · ${bosses.join(" & ")}` : `Lockdown (${ar.waves.length} waves)`,
        done: g.has("clear:" + ar.id) || (ar.id === "gates" && g.ending > 0),
        accent: "#ff7272",
      });
    }
    for (const it of world.items) {
      if (it.type === "crate") continue;
      // Some rooms reach a little past their own rectangle
      if (
        (it.x < selectedZone.x ||
          it.x > selectedZone.x + selectedZone.w ||
          it.y < selectedZone.y ||
          it.y > selectedZone.y + selectedZone.h + 40) &&
        zoneAt(it.x, it.y - 20).id !== selectedZone.id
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

  const showLabels = viewCam.zoom >= 1.7;
  const showFineTraversal = viewCam.zoom >= 1.35;

  return (
    <div className={s.mapShell}>
      {/* Left Depth & Floor Selector Rail */}
      <aside className={s.floorRail} aria-label="Prison levels">
        <button className={s.floorBtn} data-chosen={activeFloorKey === "all"} onClick={focusFullPrison}>
          <span className={s.floorCode}>
            <MapIcon size={14} />
          </span>
          <span className={s.floorMeta}>
            <b>Entire Prison</b>
            <small>
              {chartedPct}% · {g.seen.size}/{world.zones.length} zones
            </small>
          </span>
        </button>

        <div className={s.railDivider}>Act I · Vertical Descent</div>
        {FLOOR_LIST.filter((f) => f.act === 1).map((meta) => {
          const zs = zonesForMeta(meta);
          const seenCount = zs.filter((z) => g.seen.has(z.id)).length;
          const isHere = floorKeyForZone(g.zone) === meta.key;
          const isTarget = objective.zoneId && floorKeyForZone(world.zoneById[objective.zoneId]) === meta.key;
          return (
            <button
              key={meta.key}
              className={s.floorBtn}
              data-chosen={activeFloorKey === meta.key}
              data-here={isHere}
              style={{ "--layer": meta.accent } as CSSProperties}
              onClick={() => focusFloorMeta(meta)}
            >
              <span className={s.floorCode}>{meta.code}</span>
              <span className={s.floorMeta}>
                <b>{meta.name}</b>
                <small>
                  {meta.depth} · {seenCount}/{zs.length}
                </small>
              </span>
              <span className={s.floorBadges}>
                {isTarget && <Flame size={12} color="#ffbe5c" aria-label="Objective floor" />}
                {isHere && <span className={s.herePip} />}
              </span>
            </button>
          );
        })}

        <div className={s.railDivider}>Act II · Red Alert & Abyss</div>
        {FLOOR_LIST.filter((f) => f.act === 2).map((meta) => {
          const zs = zonesForMeta(meta);
          const seenCount = zs.filter((z) => g.seen.has(z.id)).length;
          const isHere = floorKeyForZone(g.zone) === meta.key;
          const isTarget = objective.zoneId && floorKeyForZone(world.zoneById[objective.zoneId]) === meta.key;
          return (
            <button
              key={meta.key}
              className={s.floorBtn}
              data-chosen={activeFloorKey === meta.key}
              data-here={isHere}
              data-abyss={meta.key === "abyss" || undefined}
              style={{ "--layer": meta.accent } as CSSProperties}
              onClick={() => focusFloorMeta(meta)}
            >
              <span className={s.floorCode}>{meta.key === "abyss" ? meta.code : `↑${meta.code}`}</span>
              <span className={s.floorMeta}>
                <b>{meta.name}</b>
                <small>
                  {meta.depth} · {seenCount}/{zs.length}
                </small>
              </span>
              <span className={s.floorBadges}>
                {meta.badge && <em className={s.abyssBadge}>{g.has("escaped:abyss") ? "✓" : meta.badge}</em>}
                {isTarget && <Flame size={12} color="#ffbe5c" aria-label="Objective floor" />}
                {isHere && <span className={s.herePip} />}
              </span>
            </button>
          );
        })}
      </aside>

      {/* Center 1:1 Cartographer's Parchment-Meets-Abyssal-Blueprint Map */}
      <div
        ref={viewportRef}
        className={s.mapViewport}
        data-dragging={isDragging}
        data-pinmode={pinMode}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        <svg
          ref={svgRef}
          className={s.worldSvg}
          viewBox={`${viewX} ${viewY} ${viewW} ${viewH}`}
          role="img"
          aria-label={`Impel Down Cartographer's Atlas. You are in ${g.zone.name} at ${g.depthMeters}m.`}
        >
          <defs>
            <linearGradient id="sea-world" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#12314f" />
              <stop offset="8%" stopColor="#0b2038" />
              <stop offset="52%" stopColor="#071323" />
              <stop offset="100%" stopColor="#040812" />
            </linearGradient>
            <linearGradient id="sky-parch" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#264059" />
              <stop offset="100%" stopColor="#152c44" />
            </linearGradient>
            <linearGradient id="abyss-wing" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3c1122" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#1a0b1d" stopOpacity="0.18" />
            </linearGradient>
            <pattern id="map-grid-1" width="320" height="320" patternUnits="userSpaceOnUse">
              <path d="M320 0H0V320" fill="none" stroke="#c8ab741c" strokeWidth="6" />
              <path d="M160 0V320M0 160H320" fill="none" stroke="#5393b511" strokeWidth="3" />
            </pattern>
            <pattern id="stone-hatch" width="120" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="120" stroke="#7ea2be12" strokeWidth="14" />
            </pattern>
          </defs>

          {/* Calm Belt sky + deep abyssal blueprint ground + parchment-brass graticule + stone-hatch texture */}
          <rect x={-1400} y={-1600} width={WORLD_W + 2800} height={SEA_Y + 1600} fill="url(#sky-parch)" />
          <rect x={-1400} y={SEA_Y} width={WORLD_W + 2800} height={WORLD_H + 2200} fill="url(#sea-world)" />
          <rect x={-1000} y={SEA_Y} width={WORLD_W + 2000} height={WORLD_H + 1600} fill="url(#stone-hatch)" />
          <rect x={0} y={0} width={WORLD_W} height={WORLD_H} fill="url(#map-grid-1)" />

          {/* Subtle Topographic Bathymetric Depth Contours */}
          {[1400, 2900, 4600, 6350, 8200, 10200, 12200, 14400, 16500].map((cy, idx) => (
            <path
              key={"topo" + idx}
              d={`M -600 ${cy} Q 1800 ${cy + (idx % 2 ? -180 : 180)}, 4200 ${cy} T 8800 ${cy} T 11400 ${cy + (idx % 2 ? 120 : -120)}`}
              fill="none"
              stroke={idx >= 7 ? "#a883f21a" : "#7ec4e617"}
              strokeWidth={14}
            />
          ))}

          {/* Wing Divider & Subtle Red Alert / Escape the Abyss Blueprint Wash */}
          <rect x={6840} y={560} width={3600} height={16900} fill="url(#abyss-wing)" pointerEvents="none" />
          <line x1={6840} y1={-400} x2={6840} y2={18200} stroke="#ff967252" strokeWidth={18} strokeDasharray="64 48" />

          {/* Sculpted Calm Belt Sea-Level Wave Crest (0m) */}
          <path
            d={`M -1000 ${SEA_Y} ${Array.from({ length: 26 }, (_, i) => `Q ${-750 + i * 500} ${SEA_Y + (i % 2 ? 42 : -42)}, ${-500 + i * 500} ${SEA_Y}`).join(" ")}`}
            fill="none"
            stroke="#82dcff"
            strokeWidth={34}
            opacity={0.78}
          />
          <line x1={-1000} y1={SEA_Y + 46} x2={WORLD_W + 1000} y2={SEA_Y + 46} stroke="#ffe3a150" strokeWidth={10} />

          {/* Act I Descent vs Act II Red Alert & Escape the Abyss Wing Banners */}
          <g transform="translate(3400, -340)" pointerEvents="none">
            <rect x={-2300} y={-145} width={4600} height={220} rx={26} fill="#0b1f34e0" stroke="#c8a468" strokeWidth={16} />
            <text y={-4} fill="#ffe4b5" fontSize={128} fontWeight={900} letterSpacing="10" textAnchor="middle">
              ACT I · VERTICAL DESCENT
            </text>
            <text y={60} fill="#8bd6f5" fontSize={62} fontWeight={800} letterSpacing="8" textAnchor="middle">
              0m SEA LEVEL  ▼  −950m ETERNAL HELL
            </text>
          </g>
          <g transform="translate(8680, -340)" pointerEvents="none">
            <rect x={-1720} y={-145} width={3440} height={220} rx={26} fill="#2a0f1ce8" stroke="#ff8268" strokeWidth={16} />
            <text y={-4} fill="#ffb899" fontSize={118} fontWeight={900} letterSpacing="8" textAnchor="middle">
              ACT II · RED ALERT
            </text>
            <text y={60} fill="#ffe07d" fontSize={58} fontWeight={800} letterSpacing="6" textAnchor="middle">
              ▲ ESCAPE THE ABYSS · GATES OF JUSTICE
            </text>
          </g>

          {/* Depth Fathom Sounding Rulers */}
          {[2100, 4400, 7000, 9800, 12900, 17000].map((dy) => (
            <g key={dy} opacity={0.48} pointerEvents="none">
              <line x1={0} y1={dy} x2={WORLD_W} y2={dy} stroke="#c8ab74" strokeWidth={10} strokeDasharray="48 52" />
              <text x={80} y={dy - 40} fill="#e8cfa0" fontSize={120} fontWeight={800}>
                {depthAtY(dy)}m
              </text>
            </g>
          ))}

          {/* 1. Carved Impel Down Tunnels, Shafts & Chambers (double-inked carved outlines!) */}
          {world.cavities.map((cv, i) => {
            const bc = BIOME_COLOR[cv.biome];
            return (
              <g key={"cav" + i}>
                <rect
                  x={cv.x - 16}
                  y={cv.y - 16}
                  width={cv.w + 32}
                  height={cv.h + 32}
                  rx={32}
                  fill="#02060e"
                  opacity={0.72}
                />
                <rect
                  x={cv.x}
                  y={cv.y}
                  width={cv.w}
                  height={cv.h}
                  rx={20}
                  fill={bc.fill}
                  fillOpacity={0.72}
                  stroke={bc.stroke}
                  strokeOpacity={0.5}
                  strokeWidth={14}
                />
              </g>
            );
          })}

          {/* 1b. Hollow Knight Cartographer Shortcut Conduits */}
          {layers.shortcuts &&
            SHORTCUTS.map((sc, i) => {
              const open = g.has(sc.flag);
              return (
                <g key={"sc" + i} pointerEvents="none">
                  <line
                    x1={sc.x1}
                    y1={sc.y1}
                    x2={sc.x2}
                    y2={sc.y2}
                    stroke="#040b14"
                    strokeWidth={46}
                    strokeLinecap="round"
                  />
                  <line
                    x1={sc.x1}
                    y1={sc.y1}
                    x2={sc.x2}
                    y2={sc.y2}
                    stroke={open ? "#67fad0" : "#ffad66"}
                    strokeWidth={open ? 28 : 22}
                    strokeOpacity={open ? 0.92 : 0.6}
                    strokeDasharray={open ? undefined : "42 28"}
                  />
                </g>
              );
            })}

          {/* Ornate Engraved Cartographer Compass Rose */}
          <g transform="translate(960, 16940)" opacity={0.38} pointerEvents="none">
            <circle r={310} fill="none" stroke="#d4b175" strokeWidth={12} />
            <circle r={235} fill="none" stroke="#8ad4f5" strokeWidth={7} strokeDasharray="24 18" />
            <circle r={120} fill="#081626aa" stroke="#d4b175" strokeWidth={8} />
            <polygon points="0,-370 50,-48 0,-18 -50,-48" fill="#ffcf53" />
            <polygon points="0,370 50,48 0,18 -50,48" fill="#8ad4f5" />
            <polygon points="370,0 48,50 18,0 48,-50" fill="#8ad4f5" />
            <polygon points="-370,0 -48,50 -18,0 -48,-50" fill="#8ad4f5" />
            <text y={-405} textAnchor="middle" fill="#ffcf53" fontSize={88} fontWeight={900}>
              0m
            </text>
            <text y={470} textAnchor="middle" fill="#8ad4f5" fontSize={88} fontWeight={900}>
              −950m
            </text>
          </g>

          {/* 2. Clickable Zone Overlays (explored vs uncharted + current & selected highlight) */}
          {world.zones.map((z) => {
            const bc = BIOME_COLOR[z.biome];
            const seen = g.seen.has(z.id);
            const isHere = g.zone.id === z.id;
            const isSel = selectedId === z.id;
            const isObj = objective.zoneId === z.id;
            return (
              <g
                key={z.id}
                className={s.roomNode}
                onClick={(e) => {
                  if (pinMode) return;
                  e.stopPropagation();
                  if (dragOrigin.current?.moved) return;
                  setSelectedId(z.id);
                  setActiveFloorKey(floorKeyForZone(z));
                }}
              >
                <rect
                  x={z.x}
                  y={z.y}
                  width={z.w}
                  height={z.h}
                  rx={16}
                  fill={seen ? bc.fill : "#081424"}
                  fillOpacity={seen ? 0.5 : 0.4}
                  stroke={isHere ? "#ffcf53" : isSel ? "#7ef7e6" : isObj ? "#ff9b4a" : seen ? bc.stroke : "#4a7394"}
                  strokeWidth={isHere ? 30 : isSel ? 24 : isObj ? 22 : seen ? 14 : 9}
                  strokeDasharray={seen ? undefined : "40 28"}
                />
              </g>
            );
          })}

          {/* 3. Special Gates, Blast Doors, & Cracked Walls */}
          {world.solids.map((sl, i) => {
            if (!g.solidActive(sl) || sl.bedrock || (sl.hides && !g.has("Buggy"))) return null;
            const isGate = Boolean(sl.openWhen || sl.closedWhen);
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

          {/* 3b. Real Platforms, Breather Ledges, Flip-Platforms, Express Rail & Moving Cargo Lift */}
          {g.platforms.map((p, i) => {
            if (p.unlock && !g.has(p.unlock)) return null;
            if (p.kind === "flip") {
              return (
                <g key={i} opacity={0.92} pointerEvents="none">
                  <line
                    x1={p.x}
                    y1={p.y + 11}
                    x2={p.x + p.w}
                    y2={p.y + 11}
                    stroke="#6de5f5"
                    strokeWidth={18}
                    strokeOpacity={0.55}
                  />
                  <line
                    x1={p.x}
                    y1={p.y + 11}
                    x2={p.x + p.w}
                    y2={p.y + 11}
                    stroke="#ffd86b"
                    strokeWidth={18}
                    strokeDasharray="42 28"
                  />
                </g>
              );
            }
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
                opacity={0.86}
              />
            );
          })}

          {/* 3c. Clawline Rings, Void Pogo Orbs, Saws, Wingmoulds, Springs, Updrafts & Silk-Soar Beacon */}
          {layers.traversal &&
            showFineTraversal &&
            world.hazards.map((h, i) => {
              if (h.type === "ring") {
                return (
                  <circle
                    key={"tr" + i}
                    cx={h.x}
                    cy={h.y}
                    r={32}
                    fill="#ffcf5322"
                    stroke="#ffdf75"
                    strokeWidth={12}
                    pointerEvents="none"
                  />
                );
              }
              if (h.type === "orb") {
                return (
                  <circle
                    key={"tr" + i}
                    cx={h.x}
                    cy={h.y}
                    r={28}
                    fill="#b87aff"
                    stroke="#1e0c2e"
                    strokeWidth={10}
                    pointerEvents="none"
                  />
                );
              }
              if (h.type === "saw") {
                const pos = hazardPos(h, g.time);
                const sr = Math.max(26, h.r ?? 28);
                return (
                  <g key={"tr" + i} pointerEvents="none">
                    {(h.x2 !== undefined || h.y2 !== undefined) && (
                      <line
                        x1={h.x}
                        y1={h.y}
                        x2={h.x2 ?? h.x}
                        y2={h.y2 ?? h.y}
                        stroke="#c85b6a"
                        strokeWidth={12}
                        strokeDasharray="24 18"
                        strokeLinecap="round"
                        opacity={0.88}
                      />
                    )}
                    <g transform={`translate(${pos.x}, ${pos.y})`}>
                      <circle r={sr} fill="#2e1520" stroke="#e0586d" strokeWidth={11} />
                      <circle r={sr * 0.58} fill="none" stroke="#cfdce8" strokeWidth={8} strokeDasharray="12 10" />
                      <circle r={sr * 0.24} fill="#ff8f99" />
                    </g>
                  </g>
                );
              }
              if (h.type === "wingmould") {
                const pos = hazardPos(h, g.time);
                return (
                  <g key={"tr" + i} pointerEvents="none">
                    {(h.x2 !== undefined || h.y2 !== undefined) && (
                      <line
                        x1={h.x}
                        y1={h.y}
                        x2={h.x2 ?? h.x}
                        y2={h.y2 ?? h.y}
                        stroke="#f0dfb0"
                        strokeWidth={8}
                        strokeDasharray="18 16"
                        opacity={0.5}
                      />
                    )}
                    <polygon
                      points="0,-32 27,0 0,32 -27,0"
                      transform={`translate(${pos.x}, ${pos.y})`}
                      fill="#fff4d4"
                      stroke="#d9ad4e"
                      strokeWidth={10}
                      strokeLinejoin="round"
                    />
                  </g>
                );
              }
              if (h.type === "spring") {
                return (
                  <polyline
                    key={"tr" + i}
                    points="-30,14 0,-20 30,14"
                    transform={`translate(${h.x}, ${h.y - 12})`}
                    fill="none"
                    stroke="#ffdf6b"
                    strokeWidth={14}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pointerEvents="none"
                  />
                );
              }
              if (h.type === "updraft") {
                const uw = h.w ?? 140;
                return (
                  <rect
                    key={"tr" + i}
                    x={h.x - uw / 2}
                    y={h.y - h.h}
                    width={uw}
                    height={h.h}
                    fill="#7ceaff24"
                    stroke="#7ceaff88"
                    strokeWidth={10}
                    strokeDasharray="30 22"
                    pointerEvents="none"
                  />
                );
              }
              if (h.type === "soar") {
                const sw = h.w ?? 140;
                return (
                  <rect
                    key={"tr" + i}
                    x={h.x - sw / 2}
                    y={h.y - h.h}
                    width={sw}
                    height={h.h}
                    fill="#ffe68848"
                    stroke="#fff0ad"
                    strokeWidth={14}
                    pointerEvents="none"
                  />
                );
              }
              return null;
            })}

          {/* 3d. Rising Venom / Abyss Wave Live Overlay */}
          {g.venomActive && (
            <rect
              x={world.metrics.shaftLeftX}
              y={g.venomY}
              width={world.metrics.shaftWidth}
              height={Math.max(0, 16440 - g.venomY)}
              fill="#a832d666"
              stroke="#ee9eff"
              strokeWidth={20}
              pointerEvents="none"
            />
          )}
          {g.abyssActive && (
            <rect
              x={world.metrics.abyssLeftX}
              y={g.abyssY}
              width={world.metrics.abyssRightX - world.metrics.abyssLeftX}
              height={Math.max(0, 5160 - g.abyssY)}
              fill="#e34a2f66"
              stroke="#ffcf68"
              strokeWidth={20}
              pointerEvents="none"
            />
          )}

          {/* 4. Breadcrumb Trail */}
          {layers.trail && trailPath && (
            <path
              d={trailPath}
              fill="none"
              stroke="#ffcf53"
              strokeWidth={22}
              strokeOpacity={0.55}
              strokeDasharray="36 24"
              strokeLinecap="round"
              pointerEvents="none"
            />
          )}

          {/* 4b. Animated Golden Vivre Card Route Thread */}
          {routeThread && (
            <path
              d={routeThread}
              fill="none"
              stroke="#ffd76a"
              strokeWidth={28}
              strokeOpacity={0.78}
              strokeDasharray="76 54"
              strokeLinecap="round"
              className={s.routeThread}
              pointerEvents="none"
            />
          )}

          {/* 5. Filtered Landmarks (Den Den Mushi, Allies, Gear/Secrets, Boss Arenas) */}
          {world.items.map((it) => {
            if (it.type === "crate") return null;
            if (!layers[itemLayer(it)]) return null;
            if (!g.activeItem(it) && it.type !== "cell") return null;
            const isActiveCell = it.type === "cell" && g.cell === it.id;
            return (
              <g key={it.id} transform={`translate(${it.x}, ${it.y - 40})`} pointerEvents="none">
                {isActiveCell && (
                  <circle r={100} fill="none" stroke="#67fad0" strokeWidth={18} className={s.beaconPulse} />
                )}
                <circle r={48} fill={itemColor(it)} stroke="#050d18" strokeWidth={14} />
              </g>
            );
          })}
          {layers.bosses &&
            world.arenas.map((ar) => {
              const cleared = g.has("clear:" + ar.id) || (ar.id === "gates" && g.ending > 0);
              return (
                <g
                  key={ar.id}
                  transform={`translate(${ar.x + ar.w / 2}, ${ar.y + 95})`}
                  opacity={cleared ? 0.36 : 0.96}
                  pointerEvents="none"
                >
                  <circle
                    r={68}
                    fill={cleared ? "#0c2b26" : "#3a0f1c"}
                    stroke={cleared ? "#67fad0" : "#ff6b6b"}
                    strokeWidth={16}
                  />
                  <text y={26} textAnchor="middle" fontSize={78} fontWeight={900} fill={cleared ? "#67fad0" : "#ff9b9b"}>
                    {cleared ? "✓" : "☠"}
                  </text>
                </g>
              );
            })}

          {/* 5b. Shakra / Cornifer Custom Map Pins */}
          {pins.map((pin) => (
            <CustomPinGlyph
              key={pin.id}
              pin={pin}
              scale={1}
              pinMode={pinMode}
              onClick={(e) => {
                if (!pinMode) return;
                e.stopPropagation();
                savePins(pins.filter((p) => p.id !== pin.id));
              }}
            />
          ))}

          {/* 6. Zone Name Captions */}
          {world.zones.map((z) => {
            const isHere = g.zone.id === z.id;
            const isSel = selectedId === z.id;
            const isObj = objective.zoneId === z.id;
            if (!showLabels && !isHere && !isSel && !isObj) return null;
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
                fill={isHere ? "#ffe184" : isObj ? "#ffbe6b" : g.seen.has(z.id) ? "#fff4dc" : "#9ec0d9"}
                stroke="#040b14"
                strokeWidth={Math.round(fitFs * 0.34)}
                paintOrder="stroke"
                pointerEvents="none"
              >
                {z.name}
              </text>
            );
          })}

          {/* 6b. Pulsing Vivre Card Objective Ember Beacon */}
          <g transform={`translate(${objective.x}, ${objective.y})`} pointerEvents="none">
            <circle r={175} fill="#ff8e3826" stroke="#ffbe5c" strokeWidth={20} className={s.vivrePulse} />
            <polygon points="0,-102 68,0 0,102 -68,0" fill="#fff4d2" stroke="#ff6c33" strokeWidth={20} />
            <circle r={26} fill="#ff6a2b" />
            {viewCam.zoom < 2.2 && (
              <g transform="translate(0, 178)">
                <rect x={-190} y={-56} width={380} height={110} rx={55} fill="#240f18ee" stroke="#ffbe5c" strokeWidth={14} />
                <text y={22} textAnchor="middle" fontSize={72} fontWeight={900} fill="#ffd98a" letterSpacing="5">
                  VIVRE
                </text>
              </g>
            )}
          </g>

          {/* 7. LIVE PLAYER BEACON ("YOU ARE HERE") */}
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

        {/* Top-Left Interactive Layer Filter Pills */}
        <div className={s.layerBar} role="group" aria-label="Map layer filters">
          {LAYER_LABELS.map((l) => (
            <button
              key={l.key}
              type="button"
              className={s.layerPill}
              data-on={layers[l.key]}
              aria-pressed={layers[l.key]}
              style={{ "--pill": l.color } as CSSProperties}
              onClick={() => toggleLayer(l.key)}
            >
              <i />
              {l.label}
            </button>
          ))}
        </div>

        {/* Floating Map Controls (Objective, Locate, Full, Pin Mode, Zoom) */}
        <div className={s.mapControls} role="toolbar" aria-label="Map controls">
          <button
            type="button"
            className={s.objectiveBtn}
            onClick={focusObjective}
            title={`Fly to Vivre Card objective: ${objective.label} (O)`}
            aria-label="Focus objective"
          >
            <Flame size={15} />
            <span>Objective</span>
          </button>
          <button type="button" onClick={locatePlayer} title="Center on your position (C)" aria-label="Locate me">
            <Crosshair size={15} />
            <span>Locate</span>
          </button>
          <button type="button" onClick={focusFullPrison} title="Show entire prison (F)" aria-label="Entire prison">
            <Maximize2 size={15} />
            <span>Full</span>
          </button>
          <button
            type="button"
            className={s.pinToggle}
            data-active={pinMode}
            aria-pressed={pinMode}
            onClick={() => setPinMode((v) => !v)}
            title="Place or remove custom map pins (P)"
            aria-label="Toggle pin mode"
          >
            <Pin size={15} />
            <span>Pin{pins.length > 0 ? ` (${pins.length})` : ""}</span>
          </button>
          {pinMode && (
            <div className={s.pinPalette} role="group" aria-label="Pin icon selector">
              {PIN_CHOICES.map(({ id, label, color, Icon }) => (
                <button
                  key={id}
                  type="button"
                  data-chosen={pinIcon === id}
                  style={{ "--pin": color } as CSSProperties}
                  onClick={() => setPinIcon(id)}
                  title={label}
                  aria-label={`${label} pin`}
                >
                  <Icon size={13} />
                </button>
              ))}
              {pins.length > 0 && (
                <button
                  type="button"
                  onClick={() => savePins([])}
                  title="Clear all custom pins"
                  aria-label="Clear all pins"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          )}
          <span className={s.controlSep} aria-hidden="true" />
          <button type="button" onClick={() => stepZoom(1.32)} title="Zoom in (+)" aria-label="Zoom in">
            <Plus size={15} />
          </button>
          <span className={s.zoomReadout}>{Math.round(viewCam.zoom * 100)}%</span>
          <button type="button" onClick={() => stepZoom(0.76)} title="Zoom out (−)" aria-label="Zoom out">
            <Minus size={15} />
          </button>
        </div>

        {/* Pin Mode Banner */}
        {pinMode && (
          <div className={s.pinBanner} role="status">
            <Pin size={13} /> Click map to place {pinIcon} pin · Click existing pin to remove
          </div>
        )}

        {/* Compact Legend */}
        <div className={s.mapLegend} aria-label="Map legend">
          <span><i className={s.legYou} /> You</span>
          <span><i className={s.legVivre} /> Vivre Card</span>
          <span><i className={s.legSnail} /> Snail</span>
          <span><i className={s.legAlly} /> Ally</span>
          <span><i className={s.legChest} /> Gear</span>
          <span><i className={s.legBoss} /> Boss</span>
          <span><i className={s.legRing} /> Ring/Orb</span>
          <span><i className={s.legLock} /> Gate</span>
        </div>
      </div>

      {/* Right: Campaign Telemetry + 1:1 Zone Cutaway Inspector */}
      <aside className={s.inspector} aria-label="Zone inspector">
        {/* Campaign Completion Telemetry Strip */}
        <div className={s.telemetryStrip} aria-label="Campaign progress">
          <div>
            <strong>{chartedPct}%</strong>
            <small>Charted</small>
          </div>
          <div>
            <strong>{g.crew.length}/6</strong>
            <small>Allies</small>
          </div>
          <div>
            <strong>{bossesCleared}/{MAIN_BOSS_ARENAS.length}</strong>
            <small>Bosses</small>
          </div>
          <div>
            <strong>{crestsFound}/{totalCrests}</strong>
            <small>Crests</small>
          </div>
        </div>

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
          {objective.zoneId !== selectedZone.id && (
            <button type="button" className={s.vivreChip} onClick={focusObjective}>
              <Flame size={12} /> Next: {objective.label}
            </button>
          )}
        </div>

        <div className={s.blueprintFrame}>
          <div className={s.blueprintBar}>
            <span><Compass size={13} /> 1:1 Cutaway</span>
            <small>{Math.round(selectedZone.w / 10)}m × {Math.round(selectedZone.h / 10)}m</small>
          </div>
          <ZoneCutaway g={g} zone={selectedZone} pins={pins} />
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
          <div className={s.kitBadges} aria-label="Ability kit">
            <span className={s.kitChip} data-on="true">
              <Navigation size={10} /> Heal
            </span>
            <span className={s.kitChip} data-on="true">
              Parry
            </span>
            {Object.keys(kit).map((k) => {
              const on = k === "Stretch" ? g.hasClawline : k === "Soar" ? g.hasSoar : g.has(k);
              const label =
                k === "Double"
                  ? "Double Jump"
                  : k === "Stretch"
                    ? "Clawline"
                    : k === "Soar"
                      ? "Silk Soar"
                      : k;
              return (
                <span key={k} className={s.kitChip} data-on={on} title={kit[k as keyof typeof kit]}>
                  {on ? "✓" : "·"} {label}
                </span>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
}
