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
import { OceanWaterEngine, type OceanIslandAnchor } from "./oceanWaterEngine";
import { AbyssalShadowsController } from "./oceanAbyssalShadows";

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
  isDark,
}: {
  kind: IslandArtKind;
  active: boolean;
  passed: boolean;
  dayNumber: number;
  altBeat: boolean;
  isDark: boolean;
}) {
  const ink = "#0B192C";
  const foam = isDark ? "rgba(186, 230, 253, 0.26)" : "rgba(240, 252, 255, 0.38)";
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
        {/* Soft underwater cliff shadow sitting over WebGL turquoise shoal */}
        <ellipse
          cx="160"
          cy="196"
          rx="132"
          ry="28"
          fill={isDark ? "rgba(3, 12, 26, 0.40)" : "rgba(11, 66, 98, 0.24)"}
        />
        {/* Animated Shoreline Water Foam Ring */}
        <ellipse
          cx="160"
          cy="184"
          rx="144"
          ry="34"
          fill={active ? "rgba(250,204,21,0.26)" : foam}
          stroke={active ? "#FCD34D" : isDark ? "#7DD3FC" : "#ECFEFF"}
          strokeWidth="3.2"
          strokeDasharray="14 9"
          className="island-shore-pulse"
        />
        <ellipse
          cx="160"
          cy="184"
          rx="124"
          ry="25"
          fill={isDark ? "rgba(186,230,253,0.20)" : "rgba(255,255,255,0.34)"}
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
   REAL-TIME SURFACE RIPPLE & SPLASH PARTICLE TYPES
   ========================================================= */
interface WaterRipple {
  x: number;
  y: number;
  age: number;
  life: number;
  maxR: number;
  alpha: number;
  seed: number;
  /** Aspect squash (0.38 = ship hull ellipse, 0.52 = open-sea perspective ring) */
  squash: number;
  /** Whether to draw dual concentric organic rings like Catherine's pixelfx ripples */
  rings: number;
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

/** Deterministic fast 1D value noise for organic broken ripple arcs (PFX.ripple feel) */
function rippleNoise(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const hash = (n: number) => {
    const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453123;
    return v - Math.floor(v);
  };
  return (hash(i) + (hash(i + 1) - hash(i)) * u) * 2 - 1;
}

/**
 * Draw crisp broken concentric water rings inspired by pixelfx's PFX.ripple
 * on https://catherineemd-pond.vercel.app/ — sunlit white front highlights,
 * soft aquamarine/cerulean segments, and tiny sparkle glint on the leading arc.
 */
function drawOrganicSurfaceRipple(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rp: WaterRipple,
  isDark: boolean
) {
  const p = rp.age / rp.life;
  if (p <= 0 || p >= 1) return;

  const ease = 1 - Math.pow(1 - p, 2.6);
  const rMain = 4 + (rp.maxR - 4) * ease;
  const fade = Math.pow(1 - p, 1.55) * Math.min(1, p / 0.08) * rp.alpha;
  if (fade <= 0.015) return;

  const sy = rp.squash;
  const ringGap = 5 + rp.age * 3.8;
  const hot = rp.age < 0.14;

  for (let ringIdx = 0; ringIdx < rp.rings; ringIdx++) {
    const r = rMain - ringIdx * ringGap;
    if (r < 3) break;

    const ringFade = fade * (1 - ringIdx * 0.42);
    const segments = Math.max(18, Math.min(54, Math.round(r * 0.95)));
    const thresh = 1.02 - 2.15 * Math.min(1, ringFade * 1.35);

    ctx.lineCap = "round";
    for (let s = 0; s < segments; s++) {
      const a0 = (s / segments) * Math.PI * 2;
      const a1 = ((s + 0.72) / segments) * Math.PI * 2;
      const aMid = (a0 + a1) * 0.5;
      const nVal =
        rippleNoise(aMid * 4.5 + rp.seed * 13.1 + ringIdx * 5.3, rp.seed) * 0.65 +
        rippleNoise(aMid * 10.8 + rp.seed * 7.7, rp.seed + 3) * 0.35;
      if (nVal < thresh) continue;

      const sinM = Math.sin(aMid);
      const isFront = sinM > 0;
      const lit = ringFade * (isFront ? 1.0 : 0.68) * (0.88 - 0.12 * Math.cos(aMid));
      const wob =
        (0.8 + rp.age * 1.4) *
        rippleNoise(aMid * 2.5 + rp.seed * 1.9 + ringIdx, rp.seed + 11);
      const rr = r + wob;

      ctx.beginPath();
      ctx.ellipse(cx, cy, rr, rr * sy, 0, a0, a1);
      if (hot && isFront && ringIdx === 0) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.95, lit * 1.25).toFixed(3)})`;
        ctx.lineWidth = 2.4;
      } else if (isDark) {
        ctx.strokeStyle =
          lit > 0.45
            ? `rgba(205, 241, 255, ${(lit * 0.78).toFixed(3)})`
            : `rgba(134, 211, 245, ${(lit * 0.62).toFixed(3)})`;
        ctx.lineWidth = ringIdx === 0 ? 1.9 : 1.35;
      } else {
        ctx.strokeStyle =
          lit > 0.45
            ? `rgba(248, 254, 255, ${(lit * 0.85).toFixed(3)})`
            : `rgba(186, 238, 248, ${(lit * 0.68).toFixed(3)})`;
        ctx.lineWidth = ringIdx === 0 ? 2.0 : 1.4;
      }
      ctx.stroke();
    }

    // Tiny sunlit glint dot on the leading ring crest
    if (ringIdx === 0 && rp.age > 0.08 && ringFade > 0.25) {
      const gx = cx + Math.cos(2.05) * r;
      const gy = cy + Math.sin(2.05) * r * sy;
      ctx.fillStyle = `rgba(255, 255, 255, ${(ringFade * 0.9).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(gx, gy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tiny vertical crown bead right after splash impact
  if (rp.age > 0.03 && rp.age < 0.28) {
    const x = rp.age - 0.03;
    const h = (82 * x - 330 * x * x) * Math.min(1.1, rp.maxR / 46);
    if (h > 1) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(Math.min(1, fade * 1.3) * 0.9).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy - h, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/* =========================================================
   MAIN FULL-PAGE STICKY SEA CHART (WEBGL2 REAL-TIME OCEAN + INTERACTIVE RIPPLES!)
   - Real-time WebGL2 2D wave-equation ripple solver, dual-layer refracted caustics,
     twinkling glints, daytime sunlit ocean & moonlit night ocean (Catherine pond-inspired)
   - Silky smooth rAF lerp writing ONLY GPU `translate3d` to refs (zero scroll re-renders!)
   - Interactive cursor water trails + click splashes + Thousand Sunny Kelvin wave wake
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

  // Direct DOM refs for zero-React-render 60/120fps transforms & WebGL2 + 2D Canvas ocean FX
  const runwayRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const shipPosRef = useRef<HTMLDivElement | null>(null);
  const shipRockRef = useRef<HTMLDivElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const waterCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const oceanEngineRef = useRef<OceanWaterEngine | null>(null);
  const abyssalShadowsRef = useRef<AbyssalShadowsController | null>(null);
  const isDarkRef = useRef<boolean>(isDark);
  isDarkRef.current = isDark;

  // Interactive pointer tracking over the ocean (zero React state updates!)
  const pointerRef = useRef({
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    active: false,
  });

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
  const prevCamYRef = useRef<number | null>(null);
  const ripplesRef = useRef<WaterRipple[]>([]);
  const dropletsRef = useRef<WaterDroplet[]>([]);
  const lastEmitRef = useRef<{
    glWake: number;
    glBob: number;
    ambientRing: number;
  }>({
    glWake: 0,
    glBob: 0,
    ambientRing: 0,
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
      oceanEngineRef.current?.resize(stageRect.width, stageRect.height, dpr);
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
  // Drives WebGL2 Ocean Engine + Lightweight 2D Surface Ripples/Wake Overlay!
  // Completely paused (0 CPU/GPU cost!) when off-screen or tab is hidden!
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
        const { stageW, stageH, dpr } = layoutRef.current;
        engine.resize(stageW, stageH, dpr);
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
        const { stageW, stageH, dpr } = layoutRef.current;
        restored.resize(stageW, stageH, dpr);
      }
    };
    glCanvas?.addEventListener("webglcontextlost", handleContextLost);
    glCanvas?.addEventListener("webglcontextrestored", handleContextRestored);

    let rafId = 0;
    let running = false;
    let lastTime = performance.now();
    const visibleIslandAnchors: OceanIslandAnchor[] = [];

    const loop = (now: number) => {
      if (!running) return;
      const dt = Math.max(0.004, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;
      const tSec = now * 0.001;
      const darkNow = isDarkRef.current;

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
      const deltaCamY = prevCamYRef.current === null ? 0 : camY - prevCamYRef.current;
      prevCamYRef.current = camY;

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
        // Gentle, natural sea-swell bobbing (no frantic old scroll-shake!)
        rockPhaseRef.current += dt * 1.9;
        const rockAngle = Math.sin(rockPhaseRef.current) * 2.4;
        const bobY = Math.cos(rockPhaseRef.current * 1.6) * 2.6;
        shipRockRef.current.style.transform = `translate3d(0, ${bobY.toFixed(2)}px, 0) rotate(${rockAngle.toFixed(2)}deg)`;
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
            const bobStrength = 0.68 + speedNorm * 0.34;
            glEngine.addDrop(shipCanvasX, shipCanvasY + 4, 12.0, bobStrength);
            glEngine.addDrop(shipCanvasX - 18, shipCanvasY + 2, 9.0, bobStrength * 0.48);
            glEngine.addDrop(shipCanvasX + 18, shipCanvasY + 2, 9.0, bobStrength * 0.48);
          }
        }

        // Gather visible island screen coordinates for shallow turquoise reef shoals
        visibleIslandAnchors.length = 0;
        for (let i = 0; i < islands.length; i++) {
          const isl = islands[i];
          const sy = isl.y - camY + 44;
          if (sy < -260 || sy > stageH + 260) continue;
          const sx = worldOffsetLeft + (isl.xPct / 100) * worldContentW;
          visibleIslandAnchors.push({
            x: sx,
            y: sy,
            radius: stageW < 640 ? 155 : 215,
            emphasis: isl.id === dockedId ? 1 : 0,
          });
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
      // Crisp broken concentric surface ripples (PFX.ripple feel) + click/Coup de Burst droplets only
      // (Old 2D cartoon wake ribbon, hull foam blob, and scroll droplets removed — WebGL2 handles all Sunny water wakes!)
      const canvas = waterCanvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx && stageW > 0 && stageH > 0) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, stageW, stageH);

        // (A) Ambient open-sea surface rings & Coup de Burst tap burst
        if (!reduced) {
          // Occasional subtle ambient surface ripple ring on open sea (Catherine rain/pixel-ripple feel)
          if (!darkNow && now - lastEmitRef.current.ambientRing > 1900) {
            lastEmitRef.current.ambientRing = now;
            if (ripplesRef.current.length < 22) {
              const rx = Math.random() * stageW - worldOffsetLeft;
              const ry = camY + Math.random() * stageH;
              ripplesRef.current.push({
                x: rx,
                y: ry,
                age: 0,
                life: 1.45,
                maxR: 32 + Math.random() * 24,
                alpha: 0.42,
                seed: Math.random() * 100,
                squash: 0.42,
                rings: 2,
              });
            }
          }

          // Coup de Burst radial splash explosion on tap!
          while (splashBurstQueueRef.current > 0) {
            splashBurstQueueRef.current -= 1;
            ripplesRef.current.push({
              x: shipWorldX,
              y: shipWorldY + 46,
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
                y: shipWorldY + 46 + Math.sin(ang) * 10,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd * 0.65 - 28,
                size: 3.4 + Math.random() * 3.8,
                age: 0,
                life: 0.65 + Math.random() * 0.35,
              });
            }
          }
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
          drawOrganicSurfaceRipple(ctx, rx, ry, rp, darkNow);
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

          ctx.beginPath();
          ctx.arc(dx, dy, d.size * (0.45 + frac * 0.65), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${(frac * 0.92).toFixed(3)})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(125, 211, 252, ${(frac * 0.72).toFixed(3)})`;
          ctx.lineWidth = 1.1;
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
    const {
      stageW: initStageW,
      stageH: initStageH,
      worldOffsetLeft: initWorldLeft,
      worldContentW: initWorldW,
    } = layoutRef.current;
    const initCamY = Math.max(
      0,
      Math.min(Math.max(0, MAP_HEIGHT - initStageH), initSample.y - initStageH * 0.48)
    );
    prevCamYRef.current = initCamY;
    const initShipWorldX = (initSample.xPct / 100) * initWorldW;
    if (worldRef.current) {
      worldRef.current.style.transform = `translate3d(0, ${-initCamY.toFixed(2)}px, 0)`;
    }
    if (shipPosRef.current) {
      shipPosRef.current.style.transform = `translate3d(${initShipWorldX.toFixed(2)}px, ${initSample.y.toFixed(2)}px, 0) translate(-50%, -50%)`;
    }
    if (oceanEngineRef.current && initStageW > 0 && initStageH > 0) {
      oceanEngineRef.current.render({
        dt: 0.016,
        time: performance.now() * 0.001,
        camY: initCamY,
        deltaCamY: 0,
        isDark: isDarkRef.current,
        pointerX: initStageW * 0.5,
        pointerY: initStageH * 0.5,
        pointerActive: false,
        shipX: initWorldLeft + initShipWorldX,
        shipY: initSample.y - initCamY + 46,
        shipSpeedNorm: 0,
        islands: islands
          .map((isl) => ({
            x: initWorldLeft + (isl.xPct / 100) * initWorldW,
            y: isl.y - initCamY + 44,
            radius: initStageW < 640 ? 155 : 215,
            emphasis: isl.id === initSample.dockedIsland?.id ? 1 : 0,
          }))
          .filter((a) => a.y >= -260 && a.y <= initStageH + 260),
        reducedMotion: reduced,
      });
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
      glCanvas?.removeEventListener("webglcontextlost", handleContextLost);
      glCanvas?.removeEventListener("webglcontextrestored", handleContextRestored);
      if (oceanEngineRef.current) {
        oceanEngineRef.current.dispose();
        oceanEngineRef.current = null;
      }
    };
  }, [islands]);

  // Interactive pointer ripples & click splashes on the living WebGL2 ocean!
  const handleOceanPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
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

  const handleOceanPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    // Let clicks on cards, islands, ship, and HUD buttons pass cleanly without duplicate splash clutter
    if (target?.closest("button, a, [role='button']")) return;

    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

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

  // Fallback ocean backdrop (visible only if WebGL2 is unavailable)
  const oceanBackdropClass = isDark
    ? "bg-gradient-to-b from-[#06162B] via-[#0B2947] to-[#081F36]"
    : "bg-gradient-to-b from-[#1A739C] via-[#2C93B8] to-[#1D7AA3]";

  const isAtSea = hud.dockedId === null;

  return (
    <section
      id={sectionId}
      ref={runwayRef}
      className="relative h-[340vh] w-full border-y-[3px] border-border-ink sm:h-[380vh]"
    >
      {/* FULL-PAGE EDGE-TO-EDGE STICKY LIVING OCEAN VIEWPORT */}
      <div
        ref={stageRef}
        data-sea-active="off"
        onPointerMove={handleOceanPointerMove}
        onPointerDown={handleOceanPointerDown}
        onPointerLeave={handleOceanPointerLeave}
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
        {/* REAL-TIME WEBGL2 LIVING OCEAN LAYER:
            2D wave-equation ripple solver + painterly seabed & island reefs +
            dual-layer refracted caustics + glints + sun shafts / moonlit night ocean */}
        <canvas
          ref={glCanvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 h-full w-full"
        />

        {/* LIGHTWEIGHT 2D SURFACE OVERLAY:
            Crisp organic broken ripple rings + Kelvin foam crests + Sunny hull collar + spray droplets */}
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
              stroke={isDark ? "rgba(56,189,248,0.18)" : "rgba(8,52,84,0.22)"}
              strokeWidth="20"
              strokeLinecap="round"
            />
            <path
              d={seaPathD}
              fill="none"
              stroke={isDark ? "#7DD3FC" : "#F0FDFF"}
              strokeWidth="4"
              strokeDasharray="16 14"
              strokeLinecap="round"
              opacity={isDark ? "0.72" : "0.86"}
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
                      isDark={isDark}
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
