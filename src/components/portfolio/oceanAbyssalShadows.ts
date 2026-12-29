/** Sparse sea beast patrols, drawn in the chart's refracted seabed pass. */
import { getPerfTier } from "@/lib/perfProfile";
import { Beast, type AbyssalShadowSpecies } from "./seaBeastMasks";
import type {
  OceanAbyssalShadow,
  OceanWaterEngine,
} from "./oceanWaterEngine";

interface AbyssalActor {
  species: AbyssalShadowSpecies;
  isSeaKing: boolean;
  /** World X (CSS px relative to worldContent left) */
  x: number;
  /** World Y in chart CSS pixels */
  y: number;
  /** Home anchor fraction of worldContentW (0..1) */
  homeXFrac: number;
  /** Home Y center along the 2400px voyage corridor */
  homeY: number;
  /** Patrol ellipse radii */
  patrolRx: number;
  patrolRy: number;
  patrolFreqX: number;
  patrolFreqY: number;
  patrolPhase: number;
  angle: number;
  speed: number;
  swimPhase: number;
  swimRate: number;
  scale: number;
  /** Base depth (0.20 = clearest shadow, 0.85 = faded into abyss) */
  baseDepth: number;
  /** Slow abyssal emergence/submersion cycle amplitude */
  depthAmp: number;
  depthFreq: number;
  depthPhase: number;
  depth: number;
  /** Extra temporary dive depth when splashed above */
  spookDepth: number;
  swellTimer: number;
}

const INITIAL_ACTORS: Omit<
  AbyssalActor,
  "x" | "y" | "depth" | "spookDepth" | "swellTimer"
>[] = [
  {
    species: Beast.whiskerDragon,
    isSeaKing: true,
    homeXFrac: 0.23,
    homeY: 475,
    patrolRx: 340,
    patrolRy: 210,
    patrolFreqX: 0.085,
    patrolFreqY: 0.062,
    patrolPhase: 0.35,
    angle: 0.16,
    speed: 20,
    swimPhase: 0.4,
    swimRate: 1.46,
    scale: 1.75,
    baseDepth: 0.3,
    depthAmp: 0.18,
    depthFreq: 0.14,
    depthPhase: 0.2,
  },
  {
    species: Beast.crownedBeak,
    isSeaKing: true,
    homeXFrac: 0.72,
    homeY: 960,
    patrolRx: 360,
    patrolRy: 240,
    patrolFreqX: 0.078,
    patrolFreqY: 0.056,
    patrolPhase: 2.1,
    angle: 2.92,
    speed: 23,
    swimPhase: 1.8,
    swimRate: 1.76,
    scale: 1.48,
    baseDepth: 0.34,
    depthAmp: 0.18,
    depthFreq: 0.12,
    depthPhase: 2.4,
  },
  {
    species: Beast.kraken,
    isSeaKing: true,
    homeXFrac: 0.27,
    homeY: 1910,
    patrolRx: 350,
    patrolRy: 220,
    patrolFreqX: 0.072,
    patrolFreqY: 0.054,
    patrolPhase: 4.0,
    angle: -0.25,
    speed: 19,
    swimPhase: 3.1,
    swimRate: 1.38,
    scale: 1.28,
    baseDepth: 0.34,
    depthAmp: 0.18,
    depthFreq: 0.13,
    depthPhase: 4.5,
  },
  {
    species: Beast.seaCow,
    isSeaKing: false,
    homeXFrac: 0.78,
    homeY: 447,
    patrolRx: 210,
    patrolRy: 160,
    patrolFreqX: 0.12,
    patrolFreqY: 0.09,
    patrolPhase: 2.9,
    angle: 2.98,
    speed: 26,
    swimPhase: 0.0,
    swimRate: 1.85,
    scale: 0.82,
    baseDepth: 0.3,
    depthAmp: 0.09,
    depthFreq: 0.18,
    depthPhase: 0.8,
  },
  {
    species: Beast.fightingFish,
    isSeaKing: false,
    homeXFrac: 0.22,
    homeY: 1060,
    patrolRx: 240,
    patrolRy: 180,
    patrolFreqX: 0.15,
    patrolFreqY: 0.11,
    patrolPhase: 3.4,
    angle: 0.48,
    speed: 38,
    swimPhase: 2.1,
    swimRate: 3.4,
    scale: 0.68,
    baseDepth: 0.3,
    depthAmp: 0.09,
    depthFreq: 0.20,
    depthPhase: 1.9,
  },
  {
    species: Beast.seaRabbit,
    isSeaKing: false,
    homeXFrac: 0.32,
    homeY: 1440,
    patrolRx: 175,
    patrolRy: 140,
    patrolFreqX: 0.10,
    patrolFreqY: 0.08,
    patrolPhase: 5.0,
    angle: -0.12,
    speed: 17,
    swimPhase: 0.9,
    swimRate: 2.25,
    scale: 0.49,
    baseDepth: 0.3,
    depthAmp: 0.08,
    depthFreq: 0.16,
    depthPhase: 3.3,
  },
  {
    species: Beast.reefSerpent,
    isSeaKing: false,
    homeXFrac: 0.77,
    homeY: 1960,
    patrolRx: 220,
    patrolRy: 165,
    patrolFreqX: 0.11,
    patrolFreqY: 0.085,
    patrolPhase: 2.6,
    angle: 2.7,
    speed: 25,
    swimPhase: 1.4,
    swimRate: 2.4,
    scale: 1.0,
    baseDepth: 0.32,
    depthAmp: 0.10,
    depthFreq: 0.17,
    depthPhase: 4.1,
  },
];

// Keep one encounter near each end even on the long Full voyage chart.
function patrolY(actor: AbyssalActor, height: number) {
  const y = actor.homeY * height / 2400;
  if (actor.species === Beast.seaCow) return Math.min(y, 560);
  if (actor.species === Beast.reefSerpent) return Math.max(y, height - 490);
  return y;
}

export class AbyssalShadowsController {
  private actors: AbyssalActor[];
  private outBuffer: OceanAbyssalShadow[] = [];
  // Pre-allocated shadow slots to eliminate per-frame object allocations
  private shadowPool: OceanAbyssalShadow[] = Array.from({ length: 6 }, () => ({
    x: 0,
    y: 0,
    angle: 0,
    phase: 0,
    species: Beast.whiskerDragon,
    scale: 1,
    depth: 0.35,
  }));
  private worldWidth = 0;
  private worldHeight = 0;
  private sizeFactor = 1;

  constructor(view: "chart" | "adrift" = "chart") {
    // The short, stationary sea has just two open lanes around the Log Pose.
    const patrols = view === "adrift"
      ? INITIAL_ACTORS.flatMap((cfg) => {
          switch (cfg.species) {
            case Beast.whiskerDragon:
              return [{ ...cfg, homeXFrac: 0.38, homeY: 412, angle: -0.08, patrolRy: 65, scale: 1.38 }];
            case Beast.seaCow:
              return [{ ...cfg, homeXFrac: 0.84, homeY: 1890, angle: 2.9, patrolRy: 84 }];
            default:
              return [];
          }
        })
      : INITIAL_ACTORS;
    this.actors = patrols.map((cfg) => ({
      ...cfg,
      x: cfg.homeXFrac * 1280,
      y: cfg.homeY,
      depth: cfg.baseDepth,
      spookDepth: 0,
      swellTimer: 1.2 + Math.random() * 1.8,
    }));
  }

  /**
   * Subtle natural reaction when the user clicks/splashes directly above a shadow:
   * creatures slowly sink deeper into the ocean gloom for a few seconds.
   */
  onSurfaceSplash(worldX: number, worldY: number) {
    for (const a of this.actors) {
      const radius = 124 * a.scale * this.sizeFactor;
      const dist = Math.hypot(worldX - a.x, worldY - a.y);
      if (dist < radius) {
        a.spookDepth = Math.min(0.42, a.spookDepth + (a.isSeaKing ? 0.28 : 0.36));
      }
    }
  }

  update(params: {
    dt: number;
    time: number;
    camY: number;
    stageW: number;
    stageH: number;
    worldOffsetLeft: number;
    worldContentW: number;
    /** Height of the chart. Patrols were laid out on a 2400px corridor. */
    worldContentH: number;
    reducedMotion: boolean;
    engine: OceanWaterEngine | null;
  }): OceanAbyssalShadow[] {
    const {
      dt,
      time,
      camY,
      stageW,
      stageH,
      worldOffsetLeft,
      worldContentW,
      worldContentH,
      reducedMotion,
      engine,
    } = params;

    // Scale continuously through phone and tablet widths. The longest
    // serpent spans about half a phone, leaving room for the ship.
    this.sizeFactor = Math.min(1, Math.max(0.48, stageW / 800));
    // A route switch or rotation can move a patrol by thousands of pixels.
    // Keep its relative position, even when reduced motion freezes swimming.
    if (worldContentW !== this.worldWidth || worldContentH !== this.worldHeight) {
      for (const a of this.actors) {
        a.x = this.worldWidth ? a.x * worldContentW / this.worldWidth : a.homeXFrac * worldContentW;
        const offsetY = this.worldHeight ? a.y - patrolY(a, this.worldHeight) : 0;
        a.y = patrolY(a, worldContentH) + offsetY;
      }
      this.worldWidth = worldContentW;
      this.worldHeight = worldContentH;
    }

    const maxVisible = getPerfTier() === "low" ? 4 : 6;
    this.outBuffer.length = 0;

    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];

      if (!reducedMotion) {
        const homeX = a.homeXFrac * worldContentW;
        const rx = Math.min(a.patrolRx, worldContentW * 0.34);
        const targetX = homeX + Math.cos(time * a.patrolFreqX + a.patrolPhase) * rx;
        const targetY = patrolY(a, worldContentH) + Math.sin(time * a.patrolFreqY + a.patrolPhase) * a.patrolRy;

        const desiredAngle = Math.atan2(targetY - a.y, targetX - a.x);
        let da = desiredAngle - a.angle;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        const maxTurn = a.isSeaKing ? 0.42 : 0.95;
        a.angle += Math.max(-maxTurn, Math.min(maxTurn, da * 1.1)) * dt;

        const boost = 1 + a.spookDepth * (a.isSeaKing ? 0.25 : 0.95);
        a.x += Math.cos(a.angle) * a.speed * boost * dt;
        a.y += Math.sin(a.angle) * a.speed * boost * dt;
        a.swimPhase += dt * a.swimRate * boost;

        // Smooth decay of temporary dive depth
        if (a.spookDepth > 0) {
          a.spookDepth = Math.max(0, a.spookDepth - dt * 0.085);
        }

        // Slow, eerie abyssal depth breathing (emerge slightly -> sink back into mystery)
        const breath = Math.sin(time * a.depthFreq + a.depthPhase) * a.depthAmp;
        a.depth = Math.max(0.22, Math.min(0.88, a.baseDepth + breath + a.spookDepth));

        // Colossal Sea Kings emit a very subtle, slow deep-water surface swell when shallower
        if (a.isSeaKing && a.depth < 0.44) {
          a.swellTimer -= dt;
          if (a.swellTimer <= 0) {
            a.swellTimer = 2.3 + Math.random() * 1.1;
            const sx = worldOffsetLeft + a.x;
            const sy = a.y - camY;
            if (sx > -60 && sx < stageW + 60 && sy > -60 && sy < stageH + 60) {
              engine?.addDrop(sx, sy, 21, 0.24);
            }
          }
        }
      }

      const sx = worldOffsetLeft + a.x;
      const sy = a.y - camY;
      // Enclose the rotated 124 x 96 half-extents, including the tail stroke.
      const cullMargin = 157 * a.scale * this.sizeFactor;
      if (sy < -cullMargin || sy > stageH + cullMargin) continue;
      if (sx < -cullMargin || sx > stageW + cullMargin) continue;

      const slotIdx = this.outBuffer.length;
      if (slotIdx < maxVisible) {
        const slot = this.shadowPool[slotIdx];
        slot.x = sx;
        slot.y = sy;
        slot.angle = a.angle;
        slot.phase = a.swimPhase;
        slot.species = a.species;
        slot.scale = a.scale * this.sizeFactor;
        slot.depth = a.depth;
        this.outBuffer.push(slot);
      }
    }

    return this.outBuffer;
  }
}
