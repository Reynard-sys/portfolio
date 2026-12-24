/**
 * Restrained Abyssal Shadow Patrol Controller for the Voyage Sea Chart.
 *
 * Orchestrates sparse, eerie underwater silhouettes rendered exclusively inside
 * the WebGL2 underwater pass (physically refracted by ripples & dappled with
 * live caustics — zero 2D surface clutter):
 *   - 3 distinct One Piece Sea King archetypes spread sparsely across the 2400px ocean
 *   - 4 subtle real-world ocean animals (manta rays, reef shark, sea turtle) for eerie scale
 */

import { getPerfTier } from "@/lib/perfProfile";
import type {
  AbyssalShadowSpecies,
  OceanAbyssalShadow,
  OceanWaterEngine,
} from "./oceanWaterEngine";

interface AbyssalActor {
  species: AbyssalShadowSpecies;
  isSeaKing: boolean;
  /** World X (CSS px relative to worldContent left) */
  x: number;
  /** World Y (0..2400) */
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
  // --- 3 ICONIC ONE PIECE SEA KINGS (Spaced far apart vertically so only ~1 is in view!) ---
  {
    // Upper-mid corridor: Noah Horned Leviathan Sea King (swept twin bull horns + barbels)
    species: 1,
    isSeaKing: true,
    homeXFrac: 0.72,
    homeY: 640,
    patrolRx: 340,
    patrolRy: 210,
    patrolFreqX: 0.085,
    patrolFreqY: 0.062,
    patrolPhase: 0.35,
    angle: 2.45,
    speed: 20,
    swimPhase: 0.4,
    swimRate: 1.55,
    scale: 1.08,
    baseDepth: 0.35,
    depthAmp: 0.18,
    depthFreq: 0.14,
    depthPhase: 0.2,
  },
  {
    // Mid-lower corridor: Lord of the Coast / Calm Belt Horned Sea Serpent
    species: 0,
    isSeaKing: true,
    homeXFrac: 0.28,
    homeY: 1340,
    patrolRx: 360,
    patrolRy: 240,
    patrolFreqX: 0.078,
    patrolFreqY: 0.056,
    patrolPhase: 2.1,
    angle: -0.35,
    speed: 23,
    swimPhase: 1.8,
    swimRate: 2.05,
    scale: 1.12,
    baseDepth: 0.34,
    depthAmp: 0.18,
    depthFreq: 0.12,
    depthPhase: 2.4,
  },
  {
    // Southern deep corridor: Calm Belt Multi-Finned Crested Titan
    species: 2,
    isSeaKing: true,
    homeXFrac: 0.68,
    homeY: 1980,
    patrolRx: 350,
    patrolRy: 220,
    patrolFreqX: 0.072,
    patrolFreqY: 0.054,
    patrolPhase: 4.0,
    angle: 2.9,
    speed: 19,
    swimPhase: 3.1,
    swimRate: 1.65,
    scale: 1.06,
    baseDepth: 0.36,
    depthAmp: 0.18,
    depthFreq: 0.13,
    depthPhase: 4.5,
  },

  // --- 4 NORMAL OCEAN ANIMAL SHADOWS (Restrained, realistic scale contrast!) ---
  {
    // Pelagic Manta Ray gliding slowly in upper open sea
    species: 3,
    isSeaKing: false,
    homeXFrac: 0.20,
    homeY: 790,
    patrolRx: 210,
    patrolRy: 160,
    patrolFreqX: 0.12,
    patrolFreqY: 0.09,
    patrolPhase: 1.1,
    angle: 0.55,
    speed: 26,
    swimPhase: 0.0,
    swimRate: 2.2,
    scale: 0.90,
    baseDepth: 0.28,
    depthAmp: 0.09,
    depthFreq: 0.18,
    depthPhase: 0.8,
  },
  {
    // Open-Ocean Reef Shark patrolling quietly between mid islands
    species: 4,
    isSeaKing: false,
    homeXFrac: 0.78,
    homeY: 1120,
    patrolRx: 240,
    patrolRy: 180,
    patrolFreqX: 0.15,
    patrolFreqY: 0.11,
    patrolPhase: 3.4,
    angle: -2.2,
    speed: 38,
    swimPhase: 2.1,
    swimRate: 3.6,
    scale: 0.88,
    baseDepth: 0.30,
    depthAmp: 0.09,
    depthFreq: 0.20,
    depthPhase: 1.9,
  },
  {
    // Peaceful Sea Turtle cruising near mid-lower reefs
    species: 5,
    isSeaKing: false,
    homeXFrac: 0.24,
    homeY: 1680,
    patrolRx: 175,
    patrolRy: 140,
    patrolFreqX: 0.10,
    patrolFreqY: 0.08,
    patrolPhase: 5.0,
    angle: 0.4,
    speed: 17,
    swimPhase: 0.9,
    swimRate: 2.1,
    scale: 0.85,
    baseDepth: 0.30,
    depthAmp: 0.08,
    depthFreq: 0.16,
    depthPhase: 3.3,
  },
  {
    // Second Pelagic Manta Ray in deep southern waters
    species: 3,
    isSeaKing: false,
    homeXFrac: 0.74,
    homeY: 2150,
    patrolRx: 220,
    patrolRy: 165,
    patrolFreqX: 0.11,
    patrolFreqY: 0.085,
    patrolPhase: 2.6,
    angle: -2.6,
    speed: 25,
    swimPhase: 1.4,
    swimRate: 2.1,
    scale: 0.82,
    baseDepth: 0.36,
    depthAmp: 0.10,
    depthFreq: 0.17,
    depthPhase: 4.1,
  },
];

export class AbyssalShadowsController {
  private actors: AbyssalActor[];
  private outBuffer: OceanAbyssalShadow[] = [];
  // Pre-allocated shadow slots to eliminate per-frame object allocations
  private shadowPool: OceanAbyssalShadow[] = Array.from({ length: 6 }, () => ({
    x: 0,
    y: 0,
    angle: 0,
    phase: 0,
    species: 0 as AbyssalShadowSpecies,
    scale: 1,
    depth: 0.35,
  }));
  private initializedWorld = false;

  constructor() {
    this.actors = INITIAL_ACTORS.map((cfg) => ({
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
      const radius = a.isSeaKing ? 150 : 95;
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

    const stretch = worldContentH / 2400;
    if (!this.initializedWorld && worldContentW > 0) {
      this.initializedWorld = true;
      for (const a of this.actors) {
        a.x = a.homeXFrac * worldContentW;
        a.y = a.homeY * stretch;
      }
    }

    const mobileScale = stageW < 640 ? 0.72 : 1.0;
    const maxVisible = getPerfTier() === "low" ? 4 : 6;
    this.outBuffer.length = 0;

    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];

      if (!reducedMotion) {
        const homeX = a.homeXFrac * worldContentW;
        const rx = Math.min(a.patrolRx, worldContentW * 0.34);
        const targetX = homeX + Math.cos(time * a.patrolFreqX + a.patrolPhase) * rx;
        const targetY = a.homeY * stretch + Math.sin(time * a.patrolFreqY + a.patrolPhase) * a.patrolRy;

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
      const cullMargin = a.isSeaKing ? 340 : 180;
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
        slot.scale = a.scale * mobileScale;
        slot.depth = a.depth;
        this.outBuffer.push(slot);
      }
    }

    return this.outBuffer;
  }
}
