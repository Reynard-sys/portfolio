"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Anchor,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Info,
  Lightbulb,
  MapPin,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  SEA_CHART_DATED_EVENTS,
  SEA_CHART_DEFAULT_TODAY_DAY,
  type CalendarSource,
  type SeaChartDatedEvent,
} from "./portfolioData";
import { ArmamentShineOverlay } from "./HakiEffects";
import { fireArmamentClang, fireGear5Pop } from "./sakugaHelpers";

export type SeaChartVariant = "cartography" | "manga-spine" | "bridge-radar";

/* =========================================================
   FULL-BLEED VERTICAL OCEAN ROUTE & DATE INTERPOLATION
   ========================================================= */
const MAP_HEIGHT = 2400;
const TOP_PAD = 250;
const BOTTOM_PAD = 310;
const TRACK_SPAN = MAP_HEIGHT - TOP_PAD - BOTTOM_PAD;

type IslandArtKind = "water7" | "egghead" | "wano" | "zou" | "elbaf";

const ISLAND_ART_ORDER: IslandArtKind[] = [
  "water7",
  "egghead",
  "wano",
  "zou",
  "elbaf",
];

interface MappedIsland extends SeaChartDatedEvent {
  index: number;
  artKind: IslandArtKind;
  progress: number;
  y: number;
  xPct: number;
}

function buildMappedIslands(events: SeaChartDatedEvent[]): MappedIsland[] {
  const count = events.length;
  const weave = [28, 56, 28, 56, 34];
  return events.map((ev, idx) => {
    const progress = count <= 1 ? 0.5 : idx / (count - 1);
    return {
      ...ev,
      index: idx,
      artKind: ISLAND_ART_ORDER[idx % ISLAND_ART_ORDER.length],
      progress,
      y: TOP_PAD + progress * TRACK_SPAN,
      xPct: weave[idx % weave.length],
    };
  });
}

function dayToProgress(dayNumber: number, islands: MappedIsland[]): number {
  if (islands.length === 0) return 0;
  if (dayNumber <= islands[0].dayNumber) return 0;
  const last = islands[islands.length - 1];
  if (dayNumber >= last.dayNumber) return 1;

  for (let i = 0; i < islands.length - 1; i++) {
    const a = islands[i];
    const b = islands[i + 1];
    if (dayNumber >= a.dayNumber && dayNumber <= b.dayNumber) {
      const span = Math.max(1, b.dayNumber - a.dayNumber);
      const frac = (dayNumber - a.dayNumber) / span;
      return a.progress + frac * (b.progress - a.progress);
    }
  }
  return 0;
}

function sampleRouteAtProgress(progress: number, islands: MappedIsland[]) {
  const clamped = Math.max(0, Math.min(1, progress));
  if (islands.length === 0) {
    return {
      xPct: 50,
      y: TOP_PAD,
      dayFloat: 1,
      dockedIsland: null as MappedIsland | null,
      prevIsland: null as MappedIsland | null,
      nextIsland: null as MappedIsland | null,
      nearestIsland: null as MappedIsland | null,
    };
  }

  let segIdx = 0;
  for (let i = 0; i < islands.length - 1; i++) {
    if (clamped >= islands[i].progress && clamped <= islands[i + 1].progress) {
      segIdx = i;
      break;
    }
  }
  const a = islands[segIdx];
  const b = islands[Math.min(islands.length - 1, segIdx + 1)];
  const segSpan = Math.max(0.0001, b.progress - a.progress);
  const t = Math.max(0, Math.min(1, (clamped - a.progress) / segSpan));

  const smoothT = t * t * (3 - 2 * t);
  const xPct = a.xPct + (b.xPct - a.xPct) * smoothT;
  const y = a.y + (b.y - a.y) * t;
  const dayFloat = a.dayNumber + (b.dayNumber - a.dayNumber) * t;

  let nearest = islands[0];
  let bestDist = Infinity;
  for (const isl of islands) {
    const d = Math.abs(isl.progress - clamped);
    if (d < bestDist) {
      bestDist = d;
      nearest = isl;
    }
  }

  const dockedIsland = bestDist < 0.03 ? nearest : null;

  return {
    xPct,
    y,
    dayFloat,
    dockedIsland,
    prevIsland: a,
    nextIsland: b,
    nearestIsland: nearest,
  };
}

function buildSeaPathD(islands: MappedIsland[], viewWidth = 1000): string {
  if (islands.length === 0) return "";
  const pts = islands.map((isl) => ({
    x: (isl.xPct / 100) * viewWidth,
    y: isl.y,
  }));
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const midY = (p0.y + p1.y) / 2;
    d += ` C ${p0.x} ${midY}, ${p1.x} ${midY}, ${p1.x} ${p1.y}`;
  }
  return d;
}

/* =========================================================
   CALENDAR SOURCE BADGE
   ========================================================= */
function CalendarSourcePill({ source }: { source: CalendarSource }) {
  if (source === "luma") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#D91B7A]/60 bg-[#D91B7A]/14 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#D91B7A]">
        <Sparkles className="h-2.5 w-2.5" />
        LUMA
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#2563EB]/55 bg-[#2563EB]/14 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#2563EB] dark:text-[#60A5FA]">
      <Calendar className="h-2.5 w-2.5" />
      GOOGLE CAL
    </span>
  );
}

/* =========================================================
   5 HUGE, DISTINCT CEL-SHADED ONE PIECE ISLANDS
   React to Gears 2–5 via `.sea-island-gear`, NEVER affected by Armament Haki!
   ========================================================= */
function HugeGrandLineIsland({
  kind,
  active,
  passed,
  dayNumber,
  altBeat,
}: {
  kind: IslandArtKind;
  active: boolean;
  passed: boolean;
  dayNumber: number;
  altBeat: boolean;
}) {
  const ink = "#0B192C";
  const foam = "rgba(186, 230, 253, 0.34)";
  const dimClass = passed && !active ? "opacity-88 saturate-80" : "opacity-100";

  return (
    <div
      className={`sea-island-gear ${
        altBeat ? "sea-island-gear-alt" : ""
      } relative flex flex-col items-center ${dimClass}`}
    >
      <svg
        viewBox="0 0 320 230"
        fill="none"
        className="h-[185px] w-[250px] sm:h-[225px] sm:w-[310px]"
        aria-hidden="true"
      >
        {/* Lightweight cel-shaded underwater depth shadow (replaces expensive per-frame CSS drop-shadow blur) */}
        <ellipse
          cx="160"
          cy="196"
          rx="132"
          ry="28"
          fill="rgba(3, 12, 26, 0.36)"
        />
        {/* Animated Shoreline Water Foam Ring */}
        <ellipse
          cx="160"
          cy="184"
          rx="144"
          ry="34"
          fill={active ? "rgba(250,204,21,0.28)" : foam}
          stroke={active ? "#FCD34D" : "#7DD3FC"}
          strokeWidth="3.5"
          strokeDasharray="14 9"
          className="island-shore-pulse"
        />
        <ellipse
          cx="160"
          cy="184"
          rx="124"
          ry="25"
          fill="rgba(224,242,254,0.28)"
        />

        {/* 1. WATER 7: Tiered Venetian Fountain City + Turquoise Canals + Wooden Pier */}
        {kind === "water7" && (
          <g>
            <path
              d="M36 178 C54 148, 266 148, 284 178 C252 200, 68 200, 36 178 Z"
              fill="#FDE68A"
              stroke={ink}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M58 168 L74 134 H246 L262 168 C222 182, 98 182, 58 168 Z"
              fill="#E0F2FE"
              stroke={ink}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M90 168 V149 C90 142 108 142 108 149 V168 M151 168 V147 C151 140 169 140 169 147 V168 M212 168 V149 C212 142 230 142 230 149 V168"
              fill="#0284C7"
              stroke={ink}
              strokeWidth="3"
            />
            <path
              d="M84 134 L98 96 H222 L236 134 Z"
              fill="#FFFFFF"
              stroke={ink}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <rect x="108" y="108" width="18" height="16" rx="4" fill="#38BDF8" stroke={ink} strokeWidth="2.6" />
            <rect x="194" y="108" width="18" height="16" rx="4" fill="#38BDF8" stroke={ink} strokeWidth="2.6" />
            <path
              d="M114 96 L126 62 H194 L206 96 Z"
              fill="#BAE6FD"
              stroke={ink}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M142 62 L152 34 H168 L178 62 Z"
              fill="#FFFFFF"
              stroke={ink}
              strokeWidth="3.5"
            />
            <path
              d="M160 34 C144 12, 118 22, 118 46 M160 34 C176 12, 202 22, 202 46"
              stroke="#38BDF8"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M148 96 V174 M172 96 V174"
              stroke="#38BDF8"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.85"
            />
            <path
              d="M238 176 L286 184 L280 194 L232 186 Z"
              fill="#B45309"
              stroke={ink}
              strokeWidth="3"
            />
          </g>
        )}

        {/* 2. EGGHEAD LAB: Giant Cracked Dome-Brain + Cloud Halo + Satellite Spires */}
        {kind === "egghead" && (
          <g>
            <path
              d="M42 180 C62 150, 258 150, 278 180 C244 202, 76 202, 42 180 Z"
              fill="#CBD5E1"
              stroke={ink}
              strokeWidth="4"
            />
            <rect
              x="76"
              y="132"
              width="168"
              height="44"
              rx="14"
              fill="#1E293B"
              stroke={ink}
              strokeWidth="4"
            />
            <rect x="92" y="146" width="34" height="12" rx="6" fill="#22D3EE" />
            <rect x="142" y="146" width="36" height="12" rx="6" fill="#A855F7" />
            <rect x="194" y="146" width="34" height="12" rx="6" fill="#22D3EE" />
            <path
              d="M88 136 C88 54, 120 20, 160 20 C200 20, 232 54, 232 136 Z"
              fill="#F8FAFC"
              stroke={ink}
              strokeWidth="4.5"
            />
            <path
              d="M94 94 L118 80 L138 96 L162 76 L186 96 L208 82 L226 96"
              stroke="#0284C7"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M54 114 C40 100, 62 84, 86 94 C104 82, 216 82, 234 94 C258 84, 280 100, 266 114 C272 126, 250 132, 232 124 H88 C70 132, 48 126, 54 114 Z"
              fill="#FFFFFF"
              fillOpacity="0.95"
              stroke={ink}
              strokeWidth="3.5"
            />
            <path d="M74 134 L54 88 M246 134 L266 88" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" />
            <circle cx="54" cy="85" r="7" fill="#EC4899" stroke={ink} strokeWidth="3" />
            <circle cx="266" cy="85" r="7" fill="#22D3EE" stroke={ink} strokeWidth="3" />
          </g>
        )}

        {/* 3. WANO FORGE: Mt. Fuji Peak + Crimson Samurai Pagoda + Torii Gate + Sakura */}
        {kind === "wano" && (
          <g>
            <path
              d="M34 180 C52 146, 268 146, 286 180 C252 204, 68 204, 34 180 Z"
              fill="#86EFAC"
              stroke={ink}
              strokeWidth="4"
            />
            <path
              d="M60 166 L128 52 L166 52 L242 166 Z"
              fill="#6366F1"
              stroke={ink}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <path
              d="M128 52 L166 52 L188 86 L168 78 L152 90 L136 78 L108 86 Z"
              fill="#FFFFFF"
              stroke={ink}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <rect x="192" y="138" width="52" height="32" fill="#FEF3C7" stroke={ink} strokeWidth="3.5" />
            <path d="M178 140 L218 118 L258 140 Z" fill="#DC2626" stroke={ink} strokeWidth="3.5" strokeLinejoin="round" />
            <rect x="200" y="108" width="36" height="22" fill="#FEF3C7" stroke={ink} strokeWidth="3.5" />
            <path d="M188 112 L218 90 L248 112 Z" fill="#DC2626" stroke={ink} strokeWidth="3.5" strokeLinejoin="round" />
            <path d="M218 90 V74" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
            <path d="M72 178 V142 M104 178 V142" stroke="#DC2626" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M62 142 Q88 134 114 142" stroke="#DC2626" strokeWidth="6" strokeLinecap="round" />
            <path d="M68 152 H108" stroke="#DC2626" strokeWidth="4" strokeLinecap="round" />
            <circle cx="96" cy="96" r="5" fill="#F472B6" />
            <circle cx="118" cy="112" r="4" fill="#F9A8D4" />
            <circle cx="256" cy="96" r="5" fill="#F472B6" />
            <circle cx="182" cy="68" r="4" fill="#F9A8D4" />
          </g>
        )}

        {/* 4. ZOU CANOPY: Lush Cliff Mesa + Colossal Ancient Whale-Tree + Twin Waterfalls */}
        {kind === "zou" && (
          <g>
            <path
              d="M44 182 L68 124 H252 L276 182 C238 202, 82 202, 44 182 Z"
              fill="#A8A29E"
              stroke={ink}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M96 126 C92 148, 86 164, 84 186 M224 126 C228 148, 234 164, 236 186"
              stroke="#38BDF8"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M96 126 C92 148, 86 164, 84 186 M224 126 C228 148, 234 164, 236 186"
              stroke="#E0F2FE"
              strokeWidth="4"
              strokeDasharray="8 8"
              strokeLinecap="round"
            />
            <path
              d="M64 126 C88 110, 232 110, 256 126 C230 138, 90 138, 64 126 Z"
              fill="#22C55E"
              stroke={ink}
              strokeWidth="4"
            />
            <path
              d="M138 124 C142 96, 142 82, 134 68 H186 C178 82, 178 96, 182 124 Z"
              fill="#92400E"
              stroke={ink}
              strokeWidth="4"
            />
            <path
              d="M78 72 C74 36, 114 16, 164 20 C216 24, 246 46, 238 74 C252 68, 266 56, 272 64 C264 82, 246 88, 224 84 C194 94, 114 94, 78 72 Z"
              fill="#15803D"
              stroke={ink}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <path
              d="M104 46 C126 30, 176 28, 206 42"
              stroke="#4ADE80"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M142 178 V148 C142 138 178 138 178 148 V178"
              fill="#FDE047"
              fillOpacity="0.45"
              stroke={ink}
              strokeWidth="3.5"
            />
          </g>
        )}

        {/* 5. ELBAF HARBOR: Jagged Viking Fjords + Colossal Yggdrasil World-Tree + Golden Port */}
        {kind === "elbaf" && (
          <g>
            <path
              d="M32 182 C54 148, 266 148, 288 182 C252 204, 68 204, 32 182 Z"
              fill="#FCD34D"
              stroke={ink}
              strokeWidth="4"
            />
            <path
              d="M52 172 L94 74 L132 172 Z"
              fill="#64748B"
              stroke={ink}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M188 172 L226 68 L268 172 Z"
              fill="#475569"
              stroke={ink}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M138 174 C144 128, 146 84, 140 46 H180 C174 84, 176 128, 182 174 Z"
              fill="#78350F"
              stroke={ink}
              strokeWidth="4.5"
            />
            <path
              d="M78 52 C78 24, 118 10, 160 12 C202 10, 242 24, 242 52 C242 74, 212 82, 160 80 C108 82, 78 74, 78 52 Z"
              fill="#16A34A"
              stroke={ink}
              strokeWidth="4.5"
            />
            <path
              d="M104 38 C134 22, 186 22, 216 38"
              stroke="#FDE047"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M122 176 L160 140 L198 176 Z"
              fill="#DC2626"
              stroke={ink}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <circle cx="160" cy="162" r="8" fill="#FDE047" stroke={ink} strokeWidth="2.8" />
          </g>
        )}
      </svg>

      {/* Crisp Floating Day Badge */}
      <span
        className={`-mt-4 rounded-full border-[2.5px] border-border-ink px-3.5 py-0.5 font-mono text-[10.5px] font-extrabold shadow-[3px_3px_0_#0B192C] ${
          active ? "bg-[#F59E0B] text-[#0B192C]" : "bg-surface text-ink"
        }`}
      >
        DAY {dayNumber}
      </span>
    </div>
  );
}

/* =========================================================
   REAL-TIME CANVAS 2D WATER PARTICLE TYPES
   ========================================================= */
interface WakePoint {
  x: number;
  y: number;
  age: number;
  life: number;
  speed: number;
}

interface WaterRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

interface WaterDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
}

/* =========================================================
   MAIN FULL-PAGE STICKY SEA CHART (60/120FPS rAF + CANVAS WATER FX!)
   - Deep Mockup 3 ocean darkness across all mockups
   - Silky smooth rAF lerp writing ONLY GPU `translate3d` to refs (zero scroll re-renders!)
   - Subtle whole-section shaky wave swell + Canvas ocean caustics + Kelvin V-wake + splashes
   - No bottom Back/Today/Ahead/Drag controls
   - Huge Islands + Event Cards react to Gears 2–5
   - Sea & Islands completely immune to Armament Haki!
   ========================================================= */
export function V6SeaChartSection({
  sectionId,
  isDark,
  armamentOn = false,
  observationOn = false,
  onHoverReadout,
}: {
  sectionId: string;
  variant?: SeaChartVariant;
  isDark: boolean;
  armamentOn?: boolean;
  observationOn?: boolean;
  onHoverReadout?: (text: string) => void;
}) {
  const islands = useMemo(() => buildMappedIslands(SEA_CHART_DATED_EVENTS), []);
  const seaPathD = useMemo(() => buildSeaPathD(islands, 1000), [islands]);

  const [todayDay, setTodayDay] = useState<number>(SEA_CHART_DEFAULT_TODAY_DAY);
  const [sourceFilter, setSourceFilter] = useState<"all" | CalendarSource>("all");
  const [burstTick, setBurstTick] = useState(0);
  const [selectedModal, setSelectedModal] = useState<{
    island: MappedIsland;
    isPast: boolean;
  } | null>(null);

  useEffect(() => {
    if (!selectedModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedModal(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedModal]);

  const todayProgress = useMemo(() => dayToProgress(todayDay, islands), [todayDay, islands]);
  const todaySample = useMemo(
    () => sampleRouteAtProgress(todayProgress, islands),
    [todayProgress, islands]
  );

  // Discrete HUD state — ONLY updates when docked island or rounded 0.5 day changes!
  const [hud, setHud] = useState(() => {
    const s = sampleRouteAtProgress(dayToProgress(SEA_CHART_DEFAULT_TODAY_DAY, islands), islands);
    return {
      dockedId: s.dockedIsland?.id ?? null,
      dayRounded: Math.round(s.dayFloat * 2) / 2,
      prevName: s.prevIsland?.islandName ?? "",
      nextName: s.nextIsland?.islandName ?? "",
      dockedName: s.dockedIsland?.islandName ?? "",
    };
  });

  // Direct DOM refs for zero-React-render 60/120fps transforms & Canvas water FX
  const runwayRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const shipPosRef = useRef<HTMLDivElement | null>(null);
  const shipRockRef = useRef<HTMLDivElement | null>(null);
  const waterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Cached layout dimensions (updated ONLY on resize via ResizeObserver — zero reads in rAF!)
  const layoutRef = useRef({
    stageW: 1280,
    stageH: 760,
    worldOffsetLeft: 0,
    worldContentW: 1280,
    dpr: 1,
  });

  // Animation physics refs
  const initialProg = dayToProgress(SEA_CHART_DEFAULT_TODAY_DAY, islands);
  const targetProgRef = useRef<number>(initialProg);
  const currentProgRef = useRef<number>(initialProg);
  const velocityRef = useRef<number>(0);
  const rockPhaseRef = useRef<number>(0);
  const wakeTrailRef = useRef<WakePoint[]>([]);
  const ripplesRef = useRef<WaterRipple[]>([]);
  const dropletsRef = useRef<WaterDroplet[]>([]);
  const lastEmitRef = useRef<{ trail: number; ripple: number; droplet: number }>({
    trail: 0,
    ripple: 0,
    droplet: 0,
  });
  const lastHudRef = useRef({ dockedId: hud.dockedId, dayRounded: hud.dayRounded });
  const splashBurstQueueRef = useRef<number>(0);
  const isInViewportRef = useRef<boolean>(false);

  // Measure layout dimensions only on resize (keeps rAF completely free of layout reads!)
  useEffect(() => {
    const measure = () => {
      const stage = stageRef.current;
      const world = worldRef.current;
      const canvas = waterCanvasRef.current;
      if (!stage || !world) return;

      const stageRect = stage.getBoundingClientRect();
      const worldRect = world.getBoundingClientRect();
      const isMobileLike =
        window.matchMedia("(pointer: coarse)").matches || stageRect.width < 768;
      // Soft water waves & foam look crisp at 1x on phones and 1.5x on Retina laptops,
      // cutting GPU fill-rate by 2.25x–4x vs 2x DPR!
      const dpr = isMobileLike ? 1 : Math.min(1.5, window.devicePixelRatio || 1);

      layoutRef.current = {
        stageW: stageRect.width,
        stageH: stageRect.height,
        worldOffsetLeft: worldRect.left - stageRect.left,
        worldContentW: Math.max(300, worldRect.width),
        dpr,
      };

      if (canvas) {
        canvas.width = Math.max(1, Math.round(stageRect.width * dpr));
        canvas.height = Math.max(1, Math.round(stageRect.height * dpr));
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    if (stageRef.current) ro.observe(stageRef.current);
    if (worldRef.current) ro.observe(worldRef.current);
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // Scroll listener: ONLY sets targetProgRef.current while Sea Chart is near the viewport
  useEffect(() => {
    const onScroll = () => {
      if (!isInViewportRef.current) return;
      const runway = runwayRef.current;
      if (!runway) return;
      const rect = runway.getBoundingClientRect();
      const scrollable = Math.max(1, runway.offsetHeight - window.innerHeight);

      if (rect.top <= 120 && rect.bottom >= window.innerHeight - 80) {
        const raw = (-rect.top + 76) / scrollable;
        targetProgRef.current = Math.max(0, Math.min(1, raw));
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Smoothly scroll window to any progress on the runway (when clicking an Island or Date Pill!)
  const scrollToRunwayProgress = useCallback((targetProg: number) => {
    const clamped = Math.max(0, Math.min(1, targetProg));
    targetProgRef.current = clamped;
    const runway = runwayRef.current;
    if (!runway) return;
    const topAbs = runway.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(1, runway.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: topAbs - 76 + clamped * scrollable,
      behavior: "smooth",
    });
  }, []);

  // Viewport-Gated 60/120fps rAF Loop:
  // Completely paused (0 CPU/GPU cost!) when off-screen or tab is hidden!
  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isCoarse =
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches;

    let rafId = 0;
    let running = false;
    let lastTime = performance.now();
    let cachedCtx: CanvasRenderingContext2D | null = null;
    let cachedWaterGrad: CanvasGradient | null = null;

    const getWaterGrad = (ctx: CanvasRenderingContext2D) => {
      if (cachedCtx !== ctx || !cachedWaterGrad) {
        cachedCtx = ctx;
        const grad = ctx.createRadialGradient(0, 2, 6, 0, 2, 74);
        grad.addColorStop(0, "rgba(186, 230, 253, 0.52)");
        grad.addColorStop(0.55, "rgba(56, 189, 248, 0.22)");
        grad.addColorStop(1, "rgba(56, 189, 248, 0)");
        cachedWaterGrad = grad;
      }
      return cachedWaterGrad;
    };

    const loop = (now: number) => {
      if (!running) return;
      const dt = Math.max(0.004, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;
      const tSec = now * 0.001;

      // 1. Silky exponential smoothing toward scroll target
      const prevProg = currentProgRef.current;
      const diff = targetProgRef.current - prevProg;
      const lerpFactor = reduced ? 1 : 1 - Math.exp(-9.5 * dt);
      const nextProg = Math.abs(diff) < 0.00005 ? targetProgRef.current : prevProg + diff * lerpFactor;
      currentProgRef.current = nextProg;

      const rawVel = (nextProg - prevProg) / dt;
      velocityRef.current += (rawVel - velocityRef.current) * (1 - Math.exp(-12 * dt));
      const speed = Math.abs(velocityRef.current);
      const speedNorm = Math.min(1, speed * 4.5);

      const sample = sampleRouteAtProgress(nextProg, islands);
      const { stageW, stageH, worldOffsetLeft, worldContentW, dpr } = layoutRef.current;

      const maxCameraY = Math.max(0, MAP_HEIGHT - stageH);
      const camY = Math.max(0, Math.min(maxCameraY, sample.y - stageH * 0.48));

      // World-space coordinates for the Thousand Sunny (relative to worldRef)
      const shipWorldX = (sample.xPct / 100) * worldContentW;
      const shipWorldY = sample.y;

      // Stage-space (canvas) coordinates for the Thousand Sunny's waterline
      const shipCanvasX = worldOffsetLeft + shipWorldX;
      const shipCanvasY = shipWorldY - camY + 46;

      // 2. Direct GPU-only DOM transforms (NO React re-render!)
      if (worldRef.current) {
        worldRef.current.style.transform = `translate3d(0, ${-camY.toFixed(2)}px, 0)`;
      }
      if (shipPosRef.current) {
        shipPosRef.current.style.transform = `translate3d(${shipWorldX.toFixed(2)}px, ${shipWorldY.toFixed(2)}px, 0) translate(-50%, -50%)`;
      }
      if (shipRockRef.current && !reduced) {
        rockPhaseRef.current += dt * (2.3 + speedNorm * 7.4);
        const rockAngle = Math.sin(rockPhaseRef.current) * (3.2 + speedNorm * 7.5);
        const bobY = Math.cos(rockPhaseRef.current * 2) * (3.2 + speedNorm * 3.6);
        const leanX = Math.sin(rockPhaseRef.current) * (1.8 + speedNorm * 3.4);
        shipRockRef.current.style.transform = `translate3d(${leanX.toFixed(2)}px, ${bobY.toFixed(2)}px, 0) rotate(${rockAngle.toFixed(2)}deg)`;
      }

      // Discrete HUD update ONLY when day (0.5 step) or docked island changes
      const dayRounded = Math.round(sample.dayFloat * 2) / 2;
      const dockedId = sample.dockedIsland?.id ?? null;
      if (
        dockedId !== lastHudRef.current.dockedId ||
        dayRounded !== lastHudRef.current.dayRounded
      ) {
        lastHudRef.current = { dockedId, dayRounded };
        setHud({
          dockedId,
          dayRounded,
          prevName: sample.prevIsland?.islandName ?? "",
          nextName: sample.nextIsland?.islandName ?? "",
          dockedName: sample.dockedIsland?.islandName ?? "",
        });
      }

      // 3. Real-Time Canvas 2D Ocean & Under-Sunny Water Physics!
      const canvas = waterCanvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx && stageW > 0 && stageH > 0) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, stageW, stageH);

        // (A) Subtle Underwater Shimmering Caustic Ribbons (Scroll-synced with ocean!)
        ctx.lineCap = "round";
        const bandGap = isCoarse ? 120 : 94;
        const firstBand = Math.floor(camY / bandGap) - 1;
        const bandCount = Math.ceil(stageH / bandGap) + 3;
        const stepX = isCoarse ? 72 : 48;
        const crestCount = isCoarse ? 2 : 4;

        for (let b = 0; b < bandCount; b++) {
          const bandIdx = firstBand + b;
          const worldY = bandIdx * bandGap;
          const screenY = worldY - camY;
          const phase = tSec * 1.15 + bandIdx * 0.85;

          ctx.beginPath();
          for (let x = -40; x <= stageW + 60; x += stepX) {
            const waveY =
              screenY +
              Math.sin(x * 0.0085 + phase) * 8 +
              Math.cos(x * 0.017 - phase * 0.7) * 3.5;
            if (x === -40) ctx.moveTo(x, waveY);
            else ctx.lineTo(x, waveY);
          }
          ctx.strokeStyle =
            bandIdx % 2 === 0
              ? "rgba(125, 211, 252, 0.11)"
              : "rgba(56, 189, 248, 0.08)";
          ctx.lineWidth = bandIdx % 2 === 0 ? 3.5 : 2;
          ctx.stroke();

          // Scattered crisp cel-shaded ocean crest glints (~ ~)
          for (let k = 0; k < crestCount; k++) {
            const seed = Math.abs(Math.sin(bandIdx * 13.7 + k * 7.3));
            const cx =
              ((seed * stageW * 1.15 + Math.sin(tSec * 0.9 + k + bandIdx) * 16) %
                (stageW + 40)) -
              20;
            const cy = screenY + Math.sin(tSec * 1.6 + k * 2.1 + bandIdx) * 4 + 26;
            const w = 18 + (k % 2) * 10;

            ctx.beginPath();
            ctx.moveTo(cx - w, cy);
            ctx.quadraticCurveTo(cx - w * 0.5, cy - 5, cx, cy);
            ctx.quadraticCurveTo(cx + w * 0.5, cy + 4, cx + w, cy - 1);
            ctx.strokeStyle = "rgba(224, 242, 254, 0.24)";
            ctx.lineWidth = 2.2;
            ctx.stroke();
          }
        }

        // (B) Emit Under-Sunny Water Wake Trail, Ripple Rings & Splash Droplets
        if (!reduced) {
          // Trail ribbon points (world-space)
          if (now - lastEmitRef.current.trail > (speedNorm > 0.08 ? 26 : 110)) {
            lastEmitRef.current.trail = now;
            wakeTrailRef.current.push({
              x: shipWorldX,
              y: shipWorldY + 46,
              age: 0,
              life: speedNorm > 0.1 ? 1.05 : 0.75,
              speed: speedNorm,
            });
            const maxTrail = isCoarse ? 32 : 52;
            if (wakeTrailRef.current.length > maxTrail) wakeTrailRef.current.shift();
          }

          // Concentric hull ripples
          const rippleInterval = speedNorm > 0.12 ? 170 : 680;
          if (now - lastEmitRef.current.ripple > rippleInterval) {
            lastEmitRef.current.ripple = now;
            ripplesRef.current.push({
              x: shipWorldX,
              y: shipWorldY + 46,
              r: 28,
              maxR: 78 + speedNorm * 46,
              alpha: 0.62 + speedNorm * 0.28,
            });
          }

          // Bow spray droplets when moving!
          if (speedNorm > 0.08 && now - lastEmitRef.current.droplet > (isCoarse ? 64 : 42)) {
            lastEmitRef.current.droplet = now;
            const side = Math.random() > 0.5 ? 1 : -1;
            dropletsRef.current.push({
              x: shipWorldX + side * (22 + Math.random() * 14),
              y: shipWorldY + 42 + (Math.random() - 0.5) * 10,
              vx: side * (36 + Math.random() * 58) * (0.6 + speedNorm),
              vy: -(24 + Math.random() * 42) - velocityRef.current * 45,
              size: 2.5 + Math.random() * 3.8,
              age: 0,
              life: 0.55 + Math.random() * 0.3,
            });
          }

          // Coup de Burst radial splash explosion on tap!
          while (splashBurstQueueRef.current > 0) {
            splashBurstQueueRef.current -= 1;
            ripplesRef.current.push({
              x: shipWorldX,
              y: shipWorldY + 46,
              r: 30,
              maxR: 150,
              alpha: 0.95,
            });
            const dropCount = isCoarse ? 12 : 18;
            for (let i = 0; i < dropCount; i++) {
              const ang = (Math.PI * 2 * i) / dropCount + Math.random() * 0.25;
              const spd = 65 + Math.random() * 115;
              dropletsRef.current.push({
                x: shipWorldX + Math.cos(ang) * 20,
                y: shipWorldY + 46 + Math.sin(ang) * 10,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd * 0.65 - 28,
                size: 3.5 + Math.random() * 4,
                age: 0,
                life: 0.65 + Math.random() * 0.35,
              });
            }
          }
        }

        // (C) Render Expanding Concentric Water Ripples under Sunny
        for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
          const rp = ripplesRef.current[i];
          rp.r += dt * (44 + speedNorm * 34);
          const lifeFrac = 1 - (rp.r - 28) / Math.max(1, rp.maxR - 28);
          if (lifeFrac <= 0) {
            ripplesRef.current.splice(i, 1);
            continue;
          }
          const rx = worldOffsetLeft + rp.x;
          const ry = rp.y - camY;
          ctx.beginPath();
          ctx.ellipse(rx, ry, rp.r, rp.r * 0.36, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(186, 230, 253, ${(lifeFrac * rp.alpha * 0.72).toFixed(3)})`;
          ctx.lineWidth = 1.8 + lifeFrac * 2;
          ctx.stroke();
        }

        // (D) Render Painterly Cel-Shaded Kelvin V-Wake Fan behind Thousand Sunny!
        const trail = wakeTrailRef.current;
        for (let i = trail.length - 1; i >= 0; i--) {
          trail[i].age += dt;
          if (trail[i].age >= trail[i].life) {
            trail.splice(i, 1);
          }
        }

        if (trail.length > 2) {
          for (let i = 1; i < trail.length; i++) {
            const p0 = trail[i - 1];
            const p1 = trail[i];
            const frac = 1 - p1.age / p1.life;
            const spread = 14 + p1.age * (54 + p1.speed * 58);

            const dx = p1.x - p0.x;
            const dy = p1.y - p0.y;
            const len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len;
            const ny = dx / len;

            const s0x = worldOffsetLeft + p0.x;
            const s0y = p0.y - camY;
            const s1x = worldOffsetLeft + p1.x;
            const s1y = p1.y - camY;

            // Translucent turquoise wake wash
            ctx.beginPath();
            ctx.moveTo(s0x, s0y);
            ctx.lineTo(s1x, s1y);
            ctx.strokeStyle = `rgba(56, 189, 248, ${(frac * (0.28 + p1.speed * 0.35)).toFixed(3)})`;
            ctx.lineWidth = spread * 1.15;
            ctx.stroke();

            // Crisp twin white Kelvin foam crests on left & right edges of the wake!
            const prevSpread = 14 + p0.age * (54 + p0.speed * 58);
            ctx.beginPath();
            ctx.moveTo(s0x + nx * prevSpread * 0.52, s0y + ny * prevSpread * 0.52);
            ctx.lineTo(s1x + nx * spread * 0.52, s1y + ny * spread * 0.52);
            ctx.moveTo(s0x - nx * prevSpread * 0.52, s0y - ny * prevSpread * 0.52);
            ctx.lineTo(s1x - nx * spread * 0.52, s1y - ny * spread * 0.52);
            ctx.strokeStyle = `rgba(255, 255, 255, ${(frac * (0.42 + p1.speed * 0.48)).toFixed(3)})`;
            ctx.lineWidth = 2.6 + frac * 3;
            ctx.stroke();
          }
        }

        // (E) Animated Organic Waterline Foam Collar hugging bottom of Thousand Sunny's hull
        ctx.save();
        ctx.translate(shipCanvasX, shipCanvasY);
        const foamWobble = Math.sin(tSec * 5.2) * 3.5;

        // Soft glowing aqua reflection directly under keel (cached gradient)
        ctx.fillStyle = getWaterGrad(ctx);
        ctx.beginPath();
        ctx.ellipse(0, 2, 74 + speedNorm * 14, 28 + speedNorm * 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Organic frothy anime waterline waves hugging the ship
        ctx.beginPath();
        const lobes = 16;
        for (let i = 0; i <= lobes; i++) {
          const ang = (i / lobes) * Math.PI * 2;
          const rMod = 1 + Math.sin(ang * 5 + tSec * 6.5) * (0.06 + speedNorm * 0.05);
          const px = Math.cos(ang) * (46 + foamWobble * 0.5 + speedNorm * 8) * rMod;
          const py = Math.sin(ang) * (16 + speedNorm * 3) * rMod;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = "rgba(240, 249, 255, 0.78)";
        ctx.fill();
        ctx.strokeStyle = "rgba(125, 211, 252, 0.9)";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();

        // (F) Render Bow Water Splash Droplets
        for (let i = dropletsRef.current.length - 1; i >= 0; i--) {
          const d = dropletsRef.current[i];
          d.age += dt;
          if (d.age >= d.life) {
            dropletsRef.current.splice(i, 1);
            continue;
          }
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.vy += 140 * dt; // water splash gravity arc
          const frac = 1 - d.age / d.life;
          const dx = worldOffsetLeft + d.x;
          const dy = d.y - camY;

          ctx.beginPath();
          ctx.arc(dx, dy, d.size * (0.45 + frac * 0.65), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${(frac * 0.92).toFixed(3)})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(56, 189, 248, ${(frac * 0.7).toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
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

    // Position world & ship accurately once on mount even before entering viewport
    const initSample = sampleRouteAtProgress(currentProgRef.current, islands);
    const { stageH: initStageH, worldContentW: initWorldW } = layoutRef.current;
    const initCamY = Math.max(0, Math.min(Math.max(0, MAP_HEIGHT - initStageH), initSample.y - initStageH * 0.48));
    if (worldRef.current) {
      worldRef.current.style.transform = `translate3d(0, ${-initCamY.toFixed(2)}px, 0)`;
    }
    if (shipPosRef.current) {
      const sx = (initSample.xPct / 100) * initWorldW;
      shipPosRef.current.style.transform = `translate3d(${sx.toFixed(2)}px, ${initSample.y.toFixed(2)}px, 0) translate(-50%, -50%)`;
    }

    const runway = runwayRef.current;
    const io =
      runway && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isInViewportRef.current = entry.isIntersecting;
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
    };
  }, [islands]);

  const handleSelectTodayDay = (day: number, el: Element | null) => {
    setTodayDay(day);
    scrollToRunwayProgress(dayToProgress(day, islands));
    const isIslandDay = islands.some((isl) => isl.dayNumber === day);
    fireGear5Pop(el, {
      sfxText: isIslandDay ? "LAND HO!!" : "OPEN SEA!!",
      withBurst: true,
    });
  };

  const handlePokeSunny = (el: Element | null) => {
    setBurstTick((t) => t + 1);
    splashBurstQueueRef.current += 1;
    fireGear5Pop(el, {
      sfxText: "COUP DE BURST!",
      withBurst: true,
      withDonut: true,
    });
  };

  const visibleIslands =
    sourceFilter === "all"
      ? islands
      : islands.filter((i) => i.source === sourceFilter);

  const dayPresets = [
    { day: 1, label: "Day 1" },
    { day: 2, label: "Day 2 · At Sea" },
    { day: 3, label: "Day 3" },
    { day: 5, label: "Day 5 · At Sea" },
    { day: 6, label: "Day 6" },
  ];

  // Deep rich Mockup 3 ocean backdrop — completely immune to Armament Haki!
  const oceanBackdropClass = isDark
    ? "bg-gradient-to-b from-[#041426] via-[#07233E] to-[#05182D]"
    : "bg-gradient-to-b from-[#06243D] via-[#0A3A5E] to-[#072947]";

  const isAtSea = hud.dockedId === null;

  return (
    <section
      id={sectionId}
      ref={runwayRef}
      className="relative h-[340vh] w-full border-y-[3px] border-border-ink sm:h-[380vh]"
    >
      {/* FULL-PAGE EDGE-TO-EDGE STICKY DEEP OCEAN VIEWPORT */}
      <div
        ref={stageRef}
        data-sea-active="off"
        onMouseEnter={() =>
          onHoverReadout?.(
            isAtSea
              ? `OPEN SEA · DAY ${hud.dayRounded} · Sailing between ${hud.prevName} & ${hud.nextName}`
              : `DOCKED · ${hud.dockedName}`
          )
        }
        onMouseLeave={() => onHoverReadout?.("OBSERVATION · X-RAY INVERT")}
        className={`sticky top-[76px] z-20 h-[calc(100dvh-76px)] w-full overflow-hidden ${oceanBackdropClass}`}
      >
        {/* SUBTLE WHOLE-SECTION SHAKY/WAVE OCEAN SURFACE LAYER ("not too much") */}
        <div
          aria-hidden="true"
          className="sea-wave-stage pointer-events-none absolute -inset-4 z-0"
        >
          {/* Nautical Cartography Latitude/Longitude Grid */}
          <div
            className="absolute inset-0 opacity-[0.14]"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(125,211,252,0.55) 1px, transparent 1px), linear-gradient(to bottom, rgba(125,211,252,0.55) 1px, transparent 1px)",
              backgroundSize: "80px 80px",
            }}
          />

          {/* Soft Drifting Sunlit Ocean Caustics Glow */}
          <div
            className="sea-caustic-overlay absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(ellipse 42% 28% at 24% 30%, rgba(56,189,248,0.22), transparent 70%), radial-gradient(ellipse 38% 24% at 72% 68%, rgba(14,165,233,0.2), transparent 70%), radial-gradient(ellipse 34% 22% at 50% 50%, rgba(125,211,252,0.14), transparent 72%)",
            }}
          />

          {/* Faint Giant Nautical Compass Rose Watermark */}
          <svg
            viewBox="0 0 400 400"
            fill="none"
            className="absolute top-1/2 left-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 opacity-[0.07]"
          >
            <circle
              cx="200"
              cy="200"
              r="172"
              stroke="#7DD3FC"
              strokeWidth="3"
              strokeDasharray="10 10"
            />
            <circle cx="200" cy="200" r="122" stroke="#7DD3FC" strokeWidth="2" />
            <path
              d="M200 16 L220 180 L384 200 L220 220 L200 384 L180 220 L16 200 L180 180 Z"
              fill="#7DD3FC"
            />
          </svg>
        </div>

        {/* REAL-TIME 60/120FPS CANVAS 2D WATER LAYER:
            Ambient waves + Kelvin V-wake + Hull foam collar + Concentric ripples + Bow splashes */}
        <canvas
          ref={waterCanvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        />

        {/* FLOATING SIMPLE TOP BAR (Zero bottom controls, no backdrop-blur over live 60fps canvas!) */}
        <div className="pointer-events-none absolute top-4 right-4 left-4 z-40 flex flex-wrap items-center justify-between gap-2.5 xl:pr-[212px]">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#38BDF8]/55 bg-[#071A2E]/95 px-3.5 py-1.5 text-white shadow-[0_6px_18px_rgba(0,0,0,0.35)]">
              <Compass className="h-4 w-4 text-[#FCD34D]" />
              <span className="font-display text-xs font-extrabold sm:text-sm">
                Voyage Sea Chart
              </span>
              <span className="hidden h-3.5 w-[2px] bg-white/20 sm:inline-block" />
              <span className="font-mono text-[10.5px] font-extrabold text-[#7DD3FC]">
                {isAtSea
                  ? `AT SEA · DAY ${hud.dayRounded} (${hud.prevName} → ${hud.nextName})`
                  : `DOCKED · ${hud.dockedName.toUpperCase()}`}
              </span>
            </div>

            <div className="hidden items-center gap-1 rounded-full border-2 border-[#38BDF8]/40 bg-[#071A2E]/95 p-1 md:inline-flex">
              {(["all", "luma", "google"] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSourceFilter(src)}
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase transition-colors ${
                    sourceFilter === src
                      ? "bg-[#38BDF8] text-[#06182B]"
                      : "text-[#BAE6FD]/80 hover:text-white"
                  }`}
                >
                  {src === "all" ? "All" : src}
                </button>
              ))}
            </div>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-full border-2 border-[#38BDF8]/45 bg-[#071A2E]/95 px-2 py-1 shadow-[0_6px_18px_rgba(0,0,0,0.35)]">
            <span className="px-1.5 font-mono text-[9.5px] font-extrabold text-[#7DD3FC]">
              TODAY:
            </span>
            {dayPresets.map((preset) => {
              const active = todayDay === preset.day;
              return (
                <button
                  key={preset.day}
                  type="button"
                  onClick={(e) => handleSelectTodayDay(preset.day, e.currentTarget)}
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold transition-colors ${
                    active
                      ? "bg-[#F59E0B] text-[#06182B]"
                      : "text-white/85 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* =====================================================
            INNER GPU-TRANSLATED VERTICAL OCEAN WORLD (No CSS transition fighting rAF!)
            ===================================================== */}
        <div
          ref={worldRef}
          className="relative z-20 mx-auto w-full max-w-[1360px] will-change-transform"
          style={{ height: `${MAP_HEIGHT}px` }}
        >
          {/* Winding Dotted Nautical Sea Lane SVG */}
          <svg
            viewBox={`0 0 1000 ${MAP_HEIGHT}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <path
              d={seaPathD}
              fill="none"
              stroke="rgba(56,189,248,0.18)"
              strokeWidth="22"
              strokeLinecap="round"
            />
            <path
              d={seaPathD}
              fill="none"
              stroke="#7DD3FC"
              strokeWidth="4"
              strokeDasharray="16 14"
              strokeLinecap="round"
              opacity="0.72"
            />
          </svg>

          {/* TODAY Floating Open-Sea Buoy Marker */}
          <div
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${todaySample.xPct}%`,
              top: `${todaySample.y}px`,
            }}
          >
            <div className="flex items-center gap-2 rounded-full border-2 border-[#FCD34D] bg-[#071A2E]/92 px-3.5 py-1 font-mono text-[10.5px] font-extrabold text-[#FCD34D] shadow-[0_0_20px_rgba(252,211,77,0.38)]">
              <span className="h-2.5 w-2.5 animate-ping rounded-full bg-[#FCD34D]" />
              TODAY · DAY {todayDay}{" "}
              {todaySample.dockedIsland ? "· DOCKED" : "· SAILING OPEN SEA"}
            </div>
          </div>

          {/* HUGE DISTINCT ISLANDS + GEAR-REACTIVE EVENT CARDS (Immune to Armament Haki!) */}
          {visibleIslands.map((isl, idx) => {
            const isDockedHere = hud.dockedId === isl.id;
            const isPassed = isl.dayNumber < todayDay;
            const isPastEvent = isPassed || isl.rsvpStatus === "Attended";
            const displayStatus = isPastEvent ? "Attended" : isl.rsvpStatus;
            const cardOnRight = isl.xPct < 50;
            const drumDelay =
              idx % 3 === 1
                ? "drum-sync-delay-1"
                : idx % 3 === 2
                ? "drum-sync-delay-2"
                : "drum-sync";

            return (
              <div
                key={isl.id}
                className="g3-stack-item absolute z-20 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${isl.xPct}%`, top: `${isl.y}px` }}
              >
                <div className="g3-stack-item relative flex flex-col items-center">
                  {/* HUGE Bespoke Island centered dead-on the sea lane — reacts to Gears 2–5! */}
                  <button
                    type="button"
                    onClick={(e) => {
                      scrollToRunwayProgress(isl.progress);
                      fireGear5Pop(e.currentTarget, {
                        sfxText: "LAND HO!!",
                        withDonut: true,
                      });
                    }}
                    className="g3-stack-item group shrink-0 cursor-pointer focus:outline-none"
                    aria-label={`Sail to ${isl.islandName} — ${isl.title}`}
                  >
                    <HugeGrandLineIsland
                      kind={isl.artKind}
                      active={isDockedHere}
                      passed={isPassed}
                      dayNumber={isl.dayNumber}
                      altBeat={idx % 2 === 1}
                    />
                  </button>

                  {/* Clean Event Card beside Huge Island — Past cards open Insights & Key Takeaways; Future cards open full Event Info! */}
                  <div
                    className={`g3-stack-item mt-2 w-[268px] sm:w-[315px] md:absolute md:top-1/2 md:mt-0 md:-translate-y-1/2 ${
                      cardOnRight
                        ? "md:left-[calc(100%+18px)]"
                        : "md:right-[calc(100%+18px)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        if (armamentOn) {
                          fireArmamentClang(
                            e.currentTarget,
                            isPastEvent ? "INSIGHTS · KOKA!" : "EVENT BRIEF · KOKA!"
                          );
                        } else {
                          fireGear5Pop(e.currentTarget, {
                            sfxText: isPastEvent ? "LOGBOOK!!" : "NEXT PORT!!",
                            withBurst: true,
                          });
                        }
                        setSelectedModal({ island: isl, isPast: isPastEvent });
                      }}
                      className={`manga-panel rubber-card gear-reactive-frame ${drumDelay} group relative w-full cursor-pointer overflow-visible p-4 text-left ${
                        armamentOn ? "haki-armament-surface" : ""
                      } ${isDockedHere ? "ring-[3px] ring-[#F59E0B]" : ""}`}
                    >
                      <ArmamentShineOverlay active={armamentOn} />

                      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                        <CalendarSourcePill source={isl.source} />
                        <span
                          className={`font-mono text-[10px] font-extrabold ${
                            armamentOn ? "text-[#FCD34D]" : "text-punch"
                          }`}
                        >
                          {isl.dateLabel} · {isl.timeLabel}
                        </span>
                      </div>

                      <div
                        className={`relative z-10 mt-2 font-mono text-[10px] font-extrabold uppercase tracking-wider ${
                          armamentOn ? "text-[#C4B5FD]" : "text-accent"
                        }`}
                      >
                        {armamentOn ? `BUSOSHOKU · ${isl.islandName}` : isl.islandName}
                      </div>
                      <h3
                        className={`relative z-10 mt-0.5 font-display text-lg leading-snug font-extrabold ${
                          armamentOn ? "text-white" : "text-ink"
                        }`}
                      >
                        {isl.title}
                      </h3>
                      <p
                        className={`gear-scalable-copy relative z-10 mt-1.5 text-xs leading-relaxed ${
                          armamentOn ? "text-white/80" : "text-muted"
                        }`}
                      >
                        {isl.summary}
                      </p>

                      <div
                        className={`relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 font-mono text-[10px] font-bold ${
                          armamentOn ? "border-white/20" : "border-border-subtle"
                        }`}
                      >
                        <span
                          className={`inline-flex items-center gap-1 ${
                            armamentOn ? "text-[#C4B5FD]" : "text-muted"
                          }`}
                        >
                          <MapPin
                            className={`h-3 w-3 ${
                              armamentOn ? "text-[#FCD34D]" : "text-accent"
                            }`}
                          />
                          {isl.location}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[9.5px] font-extrabold ${
                            armamentOn
                              ? "border border-[#A855F7]/50 bg-black/55 text-[#FCD34D]"
                              : isPastEvent
                              ? "border border-[var(--color-feedback-succ)]/40 bg-[var(--color-feedback-succ)]/12 text-[var(--color-feedback-succ)]"
                              : "bg-surface-alt text-ink"
                          }`}
                        >
                          {isPastEvent && <CheckCircle2 className="h-3 w-3" />}
                          {displayStatus}
                        </span>
                      </div>

                      {/* Clear Click Action Strip: Past -> Insights & Takeaways | Future -> Event Details */}
                      <div
                        className={`relative z-10 mt-2.5 flex items-center justify-between rounded-xl border px-2.5 py-1.5 font-mono text-[10px] font-extrabold transition-colors ${
                          armamentOn
                            ? "border-[#F59E0B]/45 bg-black/55 text-[#FCD34D] group-hover:bg-[#F59E0B]/20"
                            : isPastEvent
                            ? "border-[var(--color-feedback-succ)]/35 bg-[var(--color-feedback-succ)]/10 text-[var(--color-feedback-succ)] group-hover:bg-[var(--color-feedback-succ)]/18"
                            : "border-border-subtle bg-surface-alt text-accent group-hover:border-border-ink group-hover:bg-accent group-hover:text-on-accent"
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {isPastEvent ? (
                            <>
                              <Lightbulb className="h-3.5 w-3.5" />
                              READ INSIGHTS &amp; TAKEAWAYS
                            </>
                          ) : (
                            <>
                              <Info className="h-3.5 w-3.5" />
                              VIEW EVENT DETAILS
                            </>
                          )}
                        </span>
                        <span aria-hidden="true">→</span>
                      </div>

                      {observationOn && (
                        <div className="relative z-10 mt-2 rounded-lg border border-dashed border-[#D91B7A] bg-surface-alt px-2 py-1 font-mono text-[9.5px] font-extrabold text-[#D91B7A]">
                          X-RAY · {isl.coords} · Synced from{" "}
                          {isl.source === "luma" ? "Luma API" : "Google Calendar"}
                        </div>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {/* THE THOUSAND SUNNY — Driven purely by GPU translate3d in rAF!
              Rocks smoothly left & right with zero paddles & live Canvas water wake underneath! */}
          <div
            ref={shipPosRef}
            className="absolute top-0 left-0 z-30 will-change-transform"
          >
            <sakuga-tooltip
              wrap="true"
              placement="top"
              text="Coup de Burst!"
              className="inline-flex"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePokeSunny(e.currentTarget);
                }}
                aria-label="Thousand Sunny sailing on sea chart — tap for Coup de Burst"
                className="group relative flex cursor-pointer flex-col items-center focus:outline-none"
              >
                <div
                  ref={shipRockRef}
                  style={{ transformOrigin: "50% 82%" }}
                  className="will-change-transform"
                >
                  <div
                    key={burstTick}
                    className={burstTick > 0 ? "animate-g5-boing" : ""}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/thousand-sunny.png"
                      alt="Thousand Sunny sailing smoothly on the ocean chart"
                      draggable={false}
                      className="h-[136px] w-[112px] select-none object-contain drop-shadow-[0_12px_14px_rgba(3,12,26,0.55)] transition-transform duration-200 group-hover:scale-105 sm:h-[160px] sm:w-[132px]"
                    />
                  </div>
                </div>
              </button>
            </sakuga-tooltip>
          </div>
        </div>
      </div>

      {/* PORTALED SEA CHART EVENT DETAIL MODAL:
          - Past (Attended): Captain's Insights & Key Takeaways
          - Future (Upcoming): Fuller Event Details, Organizer, Format & Agenda */}
      {selectedModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={
              selectedModal.isPast
                ? `${selectedModal.island.title} — Insights & Key Takeaways`
                : `${selectedModal.island.title} — Upcoming Event Details`
            }
          >
            <div
              className="fixed inset-0 bg-[var(--color-scrim)]"
              onClick={() => setSelectedModal(null)}
            />

            <div className="animate-g5-boing relative z-10 flex max-h-[88dvh] w-full max-w-[620px] flex-col overflow-hidden rounded-[26px] border-[3px] border-border-ink bg-surface shadow-[10px_11px_0_var(--color-shadow-cel)]">
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-4 border-b-[2.5px] border-border-ink bg-surface-alt px-6 py-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <CalendarSourcePill source={selectedModal.island.source} />
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase ${
                        selectedModal.isPast
                          ? "border-[var(--color-feedback-succ)]/50 bg-[var(--color-feedback-succ)]/12 text-[var(--color-feedback-succ)]"
                          : "border-accent/40 bg-accent/12 text-accent"
                      }`}
                    >
                      {selectedModal.isPast ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" />
                          ATTENDED · CAPTAIN&apos;S LOG
                        </>
                      ) : (
                        <>
                          <Compass className="h-3 w-3" />
                          UPCOMING · {selectedModal.island.rsvpStatus.toUpperCase()}
                        </>
                      )}
                    </span>
                  </div>

                  <div className="mt-2 font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-punch">
                    {selectedModal.island.islandName} · {selectedModal.island.coords}
                  </div>
                  <h3 className="mt-0.5 font-display text-2xl leading-tight font-extrabold text-ink sm:text-[26px]">
                    {selectedModal.island.title}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] font-bold text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-accent" />
                      {selectedModal.island.dateLabel} · {selectedModal.island.timeLabel}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-punch" />
                      {selectedModal.island.location}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedModal(null)}
                  aria-label="Close sea chart event modal"
                  className="rubber-pill grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-border-ink bg-surface text-ink hover:bg-accent hover:text-on-accent"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-5">
                {selectedModal.isPast ? (
                  <>
                    {/* PAST (ATTENDED) CONTENT: Personal Insight + Key Takeaways */}
                    <div className="rounded-2xl border-[2.5px] border-border-ink bg-surface-alt p-4 shadow-[4px_4px_0_var(--color-shadow-cel)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-extrabold uppercase tracking-wider text-accent">
                          <Lightbulb className="h-3.5 w-3.5 text-punch" />
                          CAPTAIN&apos;S INSIGHT
                        </span>
                        <span className="rounded-md border border-border-subtle bg-surface px-2 py-0.5 font-mono text-[10px] font-extrabold text-muted">
                          {selectedModal.island.highlightStat}
                        </span>
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed font-semibold text-ink">
                        &ldquo;{selectedModal.island.personalInsight}&rdquo;
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider text-ink">
                        <BookOpen className="h-4 w-4 text-accent" />
                        Key Takeaways
                      </div>
                      <ol className="mt-3 space-y-2.5">
                        {selectedModal.island.keyTakeaways.map((takeaway, i) => (
                          <li
                            key={takeaway}
                            className="flex items-start gap-3 rounded-xl border-2 border-border-subtle bg-surface-alt/65 p-3.5 text-sm leading-relaxed text-ink"
                          >
                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border-2 border-border-ink bg-accent font-mono text-[11px] font-extrabold text-on-accent">
                              0{i + 1}
                            </span>
                            <span>{takeaway}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </>
                ) : (
                  <>
                    {/* FUTURE (UPCOMING) CONTENT: Event Overview, Organizer/Format & Agenda */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded-xl border-2 border-border-subtle bg-surface-alt p-3">
                        <div className="inline-flex items-center gap-1 font-mono text-[9.5px] font-extrabold uppercase text-muted">
                          <Users className="h-3 w-3 text-accent" />
                          ORGANIZER
                        </div>
                        <div className="mt-1 font-display text-sm font-extrabold text-ink">
                          {selectedModal.island.organizer}
                        </div>
                      </div>
                      <div className="rounded-xl border-2 border-border-subtle bg-surface-alt p-3">
                        <div className="inline-flex items-center gap-1 font-mono text-[9.5px] font-extrabold uppercase text-muted">
                          <Calendar className="h-3 w-3 text-punch" />
                          FORMAT
                        </div>
                        <div className="mt-1 font-display text-sm font-extrabold text-ink">
                          {selectedModal.island.format}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider text-ink">
                        <Info className="h-4 w-4 text-accent" />
                        About This Event
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-muted">
                        {selectedModal.island.eventOverview}
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider text-ink">
                        <Clock className="h-4 w-4 text-punch" />
                        Event Agenda &amp; Highlights
                      </div>
                      <ul className="mt-2.5 space-y-2">
                        {selectedModal.island.agenda.map((item) => (
                          <li
                            key={item}
                            className="flex items-start gap-2.5 rounded-xl border-2 border-border-subtle bg-surface-alt/70 px-3.5 py-2.5 text-xs leading-relaxed font-semibold text-ink sm:text-sm"
                          >
                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}

                {/* Event Tags */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {selectedModal.island.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg border border-border-ink bg-surface-alt px-2.5 py-1 font-mono text-[10.5px] font-extrabold text-ink"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-border-subtle bg-surface-alt px-6 py-3.5">
                <button
                  type="button"
                  onClick={(e) => {
                    const targetProgress = selectedModal.island.progress;
                    fireGear5Pop(e.currentTarget, {
                      sfxText: "SET SAIL!!",
                      withDonut: true,
                    });
                    setSelectedModal(null);
                    scrollToRunwayProgress(targetProgress);
                  }}
                  className="rubber-pill inline-flex items-center gap-1.5 rounded-xl border-2 border-border-ink bg-accent px-4 py-2 font-mono text-xs font-extrabold text-on-accent shadow-[3px_3px_0_var(--color-stroke-ink)]"
                >
                  <Anchor className="h-3.5 w-3.5" />
                  Sail Sunny to {selectedModal.island.islandName}
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedModal(null)}
                  className="rubber-pill rounded-xl border-2 border-border-ink bg-surface px-4 py-2 font-mono text-xs font-extrabold text-ink hover:bg-surface-alt"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
