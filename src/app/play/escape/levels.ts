import type { BossId } from "./bosses";
import { getRelicForFloor, type RelicSpec } from "./relics";

export type Point = { x: number; y: number };

export type Ledge = Point & {
  w: number;
  h?: number;
  /** A masonry base extends the collision and artwork to the bottom of the floor. */
  foundation?: boolean;
  ice?: number;
  spikes?: boolean;
  crumble?: boolean;
  crumbleTimer?: number;
  respawnTimer?: number;
  broken?: boolean;
  moveAxis?: "x" | "y";
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
  baseX?: number;
  baseY?: number;
  prevX?: number;
  prevY?: number;
  upper?: boolean;
  /** Combat perch you can jump and slash upward through, solid on top. */
  oneWay?: boolean;
  /** A shaft mouth that allows sustained downward travel. */
  drain?: boolean;
};

export type SpikeZone = {
  y0: number;
  y1: number;
  side: "left" | "right" | "both";
};

export type Wall = Point & {
  w: number;
  h: number;
  spikeZones?: SpikeZone[];
};

export type Lantern = Point & { hit: number };
export type Totem = Point & { charges: number; hit: number };

export type Saw = Point & {
  r: number;
  axis?: "x" | "y" | "orbit";
  amp?: number;
  speed?: number;
  phase?: number;
  baseX?: number;
  baseY?: number;
  orbitR?: number;
};

export type RetractSpike = Point & {
  w: number;
  period: number;
  warnDur: number;
  activeDur: number;
  phase: number;
  dir?: "up" | "down";
};

export type DashCrystal = Point & { cooldown: number; timer: number };
export type Spring = Point & { dir: "up" | "left" | "right"; anim: number; speed?: number };
export type Updraft = Point & { w: number; h: number; strength: number };
export type Signpost = Point & { dir: "up" | "down" | "left" | "right"; label?: string };
export type Checkpoint = Point & { activated: boolean };

export type EnemyKind = "guard" | "shield" | "flyer" | "beast" | "boss";

export type EnemyPlacement = {
  kind: Exclude<EnemyKind, "boss">;
  x: number;
  y: number;
  patrolMinX: number;
  patrolMaxX: number;
  hp?: number;
  recovery?: number;
};

export type BossArenaSpec = {
  x: number;
  y: number;
  w: number;
  h: number;
  floorY: number;
  triggerX: number;
  triggerY: number;
  enterFrom: "left" | "right" | "bottom";
  shutters: Wall[];
  bossId: BossId;
  bossSpawn: Point;
};

export type RisingHazardSpec = {
  kind: "lava" | "venom";
  startY: number;
  minY: number;
  riseSpeed: number;
  triggerY: number;
  maxLagDist: number;
};

export type FloorBlueprint = {
  id: number;
  worldWidth: number;
  worldHeight: number;
  spawn: Point;
  checkpoints: Checkpoint[];
  gate: Point;
  relic: RelicSpec;
  captive?: Point;
  meat: Point[];
  ledges: Ledge[];
  walls: Wall[];
  lanterns: Lantern[];
  totems: Totem[];
  saws: Saw[];
  retractSpikes: RetractSpike[];
  crystals: DashCrystal[];
  springs: Spring[];
  updrafts: Updraft[];
  signposts: Signpost[];
  enemies: EnemyPlacement[];
  bossArena: BossArenaSpec;
  hazard?: RisingHazardSpec;
};

// The lower stone step gives first-time players a landing beneath the lantern shortcut.
function buildFloor0(): FloorBlueprint {
  return {
    id: 0,
    relic: getRelicForFloor(0),
    worldWidth: 2400,
    worldHeight: 980,
    spawn: { x: 75, y: 800 },
    checkpoints: [{ x: 997, y: 800, activated: false }],
    gate: { x: 2305, y: 460 },
    captive: { x: 925, y: 261 },
    meat: [{ x: 1310, y: 346 }],
    ledges: [
      { x: 0, y: 800, w: 300, h: 36, foundation: true },
      { x: 382, y: 840, w: 186, h: 32, upper: true },
      { x: 620, y: 800, w: 650, h: 36, foundation: true },
      { x: 850, y: 295, w: 160, h: 26, upper: true },
      { x: 1210, y: 380, w: 160, h: 36 },
      { x: 1425, y: 416, w: 90, h: 26, crumble: true },
      { x: 1555, y: 460, w: 820, h: 36, foundation: true },
    ],
    walls: [
      { x: 1010, y: 295, w: 56, h: 355 },
      { x: 1210, y: 380, w: 60, h: 420 },
      { x: 1555, y: 40, w: 20, h: 220 },
      // Boss Arena tall solid climbable right wall (h: 420)
      { x: 2355, y: 40, w: 20, h: 420 },
    ],
    lanterns: [
      { x: 385, y: 705, hit: 0 },
      { x: 540, y: 685, hit: 0 },
    ],
    totems: [{ x: 888, y: 800, charges: 3, hit: 0 }],
    saws: [],
    retractSpikes: [],
    crystals: [],
    springs: [],
    updrafts: [],
    signposts: [
      { x: 263, y: 800, dir: "right", label: "JUMP" },
      { x: 1120, y: 800, dir: "up", label: "WALL JUMP" },
      { x: 1000, y: 295, dir: "left", label: "RELIC" },
      { x: 1238, y: 380, dir: "right" },
    ],
    enemies: [
      { kind: "guard", x: 174, y: 800, patrolMinX: 24, patrolMaxX: 276, hp: 4, recovery: 1.6 },
      // Hall Guard & Riot Shielder
      { kind: "guard", x: 700, y: 800, patrolMinX: 640, patrolMaxX: 760, hp: 3 },
      { kind: "shield", x: 845, y: 800, patrolMinX: 785, patrolMaxX: 905, hp: 4 },
    ],
    bossArena: {
      x: 1555,
      y: 40,
      w: 820,
      h: 450,
      floorY: 460,
      triggerX: 1620,
      triggerY: 460,
      enterFrom: "left",
      shutters: [{ x: 1555, y: 260, w: 20, h: 200 }],
      bossId: "blugori",
      bossSpawn: { x: 2130, y: 460 },
    },
  };
}

// Two opposing climbs with an ice crossing and a high grate between the saws.
function buildFloor1(): FloorBlueprint {
  return {
    id: 1,
    relic: getRelicForFloor(1),
    worldWidth: 2260,
    worldHeight: 1380,
    spawn: { x: 80, y: 1220 },
    checkpoints: [
      { x: 1715, y: 780, activated: false },
      { x: 1250, y: 460, activated: false },
    ],
    gate: { x: 2150, y: 460 },
    captive: { x: 978, y: 331 },
    meat: [
      { x: 1235, y: 746 },
      { x: 1165, y: 426 },
    ],
    ledges: [
      { x: 0, y: 1220, w: 480, h: 36, foundation: true },
      { x: 605, y: 1148, w: 210, h: 26 },
      {
        x: 1020,
        y: 1195,
        w: 140,
        h: 26,
        moveAxis: "x",
        moveAmp: 125,
        moveSpeed: 1.3,
        movePhase: 0,
        baseX: 1020,
        baseY: 1195,
      },
      // Tier 1 East Shielder hall + East Chimney base floor
      { x: 1360, y: 1220, w: 715, h: 36, foundation: true },

      { x: 1595, y: 780, w: 240, h: 36 },
      { x: 1360, y: 824, w: 155, h: 26, crumble: true },
      { x: 1015, y: 780, w: 260, h: 36 },
      { x: 803, y: 714, w: 122, h: 26, crumble: true },
      // Tier 2 West approach + West Chimney base floor
      { x: 90, y: 780, w: 600, h: 36 },

      { x: 302, y: 400, w: 318, h: 36 },
      // Step-down frost grate toward Boss Arena
      { x: 705, y: 460, w: 140, h: 26, crumble: true },
      { x: 910, y: 365, w: 135, h: 26, upper: true },
      // Pre-Boss Checkpoint Terrace (flush with Boss Arena floorY: 460)
      { x: 1105, y: 460, w: 255, h: 36 },

      { x: 1360, y: 460, w: 860, h: 36 },
    ],
    walls: [
      { x: 1815, y: 780, w: 54, h: 285 },
      { x: 2021, y: 496, w: 54, h: 724, spikeZones: [{ y0: 999, y1: 1041, side: "left" }] },
      { x: 90, y: 40, w: 56, h: 740, spikeZones: [{ y0: 553, y1: 595, side: "right" }] },
      { x: 302, y: 400, w: 53, h: 231 },
      { x: 1360, y: 40, w: 20, h: 220 },
      // Boss Arena tall solid climbable right wall (h: 420)
      { x: 2200, y: 40, w: 20, h: 420 },
    ],
    lanterns: [
      // Tier 1 gap lantern
      { x: 534, y: 1070, hit: 0 },
      // Tier 2 gap lanterns
      { x: 1552, y: 695, hit: 0 },
      { x: 970, y: 629, hit: 0 },
      // Tier 3 step-down lantern
      { x: 662, y: 385, hit: 0 },
    ],
    totems: [{ x: 575, y: 400, charges: 3, hit: 0 }],
    saws: [
      {
        x: 1440,
        y: 735,
        r: 22,
        axis: "x",
        amp: 65,
        speed: 2.0,
        phase: 0,
        baseX: 1440,
        baseY: 735,
      },
      {
        x: 738,
        y: 720,
        r: 22,
        axis: "y",
        amp: 50,
        speed: 2.1,
        phase: 1.4,
        baseX: 738,
        baseY: 720,
      },
    ],
    retractSpikes: [],
    crystals: [
      // Mid-shaft West Chimney dash crystal (above the first kick)
      { x: 222, y: 535, cooldown: 2.4, timer: 0 },
    ],
    springs: [],
    updrafts: [],
    signposts: [
      { x: 1790, y: 1220, dir: "up", label: "EAST SHAFT" },
      { x: 1640, y: 780, dir: "left", label: "WEST SHAFT" },
      { x: 1045, y: 780, dir: "left" },
      { x: 390, y: 780, dir: "up", label: "SUMMIT" },
      { x: 380, y: 400, dir: "right", label: "GARMR" },
      { x: 925, y: 365, dir: "up", label: "RELIC" },
    ],
    enemies: [
      { kind: "shield", x: 320, y: 1220, patrolMinX: 200, patrolMaxX: 440, hp: 4 },
      // Riot Shielder #2 before East Chimney
      { kind: "shield", x: 1560, y: 1220, patrolMinX: 1410, patrolMaxX: 1710, hp: 4 },
      // Hovering Drone Sniper flanking East Chimney top exit
      { kind: "flyer", x: 1935, y: 650, patrolMinX: 1850, patrolMaxX: 2015, hp: 3 },
      // Riot Shielder guarding Tier 2 Mid Terrace
      { kind: "shield", x: 1125, y: 780, patrolMinX: 1045, patrolMaxX: 1215, hp: 4 },
      // Tier 2 West guard
      { kind: "guard", x: 520, y: 780, patrolMinX: 400, patrolMaxX: 650, hp: 3 },
    ],
    bossArena: {
      x: 1360,
      y: 40,
      w: 860,
      h: 450,
      floorY: 460,
      triggerX: 1425,
      triggerY: 460,
      enterFrom: "left",
      shutters: [{ x: 1360, y: 260, w: 20, h: 200 }],
      bossId: "garmr",
      bossSpawn: { x: 1990, y: 460 },
    },
  };
}

// The spring launches onto two breakable steps before the first hot air current.
function buildFloor2(): FloorBlueprint {
  return {
    id: 2,
    relic: getRelicForFloor(2),
    worldWidth: 1380,
    worldHeight: 1780,
    spawn: { x: 150, y: 1620 },
    checkpoints: [
      { x: 600, y: 980, activated: false },
      { x: 330, y: 460, activated: false },
    ],
    gate: { x: 1270, y: 460 },
    captive: { x: 255, y: 216 },
    meat: [{ x: 680, y: 946 }],
    ledges: [
      // Stage 1 (1620 -> 1280): Bottom magma cauldron
      { x: 50, y: 1620, w: 340, h: 36, foundation: true },
      { x: 460, y: 1475, w: 130, h: 26, crumble: true },
      { x: 660, y: 1395, w: 135, h: 26, crumble: true },
      { x: 1060, y: 1280, w: 285, h: 36, foundation: true },

      { x: 850, y: 980, w: 250, h: 36 },
      { x: 475, y: 980, w: 280, h: 36 },

      { x: 235, y: 893, w: 165, h: 26 },
      { x: 20, y: 797, w: 130, h: 26 },
      // Summit Entry Terrace (flush with Boss Arena floorY: 460)
      { x: 240, y: 460, w: 200, h: 36 },
      { x: 185, y: 250, w: 140, h: 26, upper: true },

      { x: 440, y: 460, w: 900, h: 36 },
    ],
    walls: [
      { x: 1080, y: 980, w: 53, h: 150 },
      { x: 1292, y: 496, w: 53, h: 784, spikeZones: [{ y0: 1050, y1: 1092, side: "left" }] },
      { x: 440, y: 40, w: 20, h: 220 },
      // Boss Arena tall solid climbable right wall (h: 420)
      { x: 1320, y: 40, w: 20, h: 420 },
    ],
    lanterns: [],
    totems: [{ x: 540, y: 980, charges: 3, hit: 0 }],
    saws: [
      {
        x: 868,
        y: 1315,
        r: 22,
        axis: "x",
        amp: 52,
        speed: 1.9,
        phase: 0,
        baseX: 868,
        baseY: 1315,
      },
      {
        x: 265,
        y: 650,
        r: 22,
        axis: "x",
        amp: 55,
        speed: 1.95,
        phase: 1.1,
        baseX: 265,
        baseY: 650,
      },
    ],
    retractSpikes: [],
    crystals: [
      // Mid-air boost from Updraft #1 onto East Chimney base
      { x: 990, y: 1200, cooldown: 2.4, timer: 0 },
      // West Open Sky Ascent Dash Refill Crystals
      { x: 195, y: 545, cooldown: 2.4, timer: 0 },
    ],
    springs: [
      // Stage 1 cauldron launch spring
      { x: 345, y: 1620, dir: "up", anim: 0 },
      // Stage 4 sky-shaft launch spring (launches directly into Updraft #2!)
      { x: 85, y: 797, dir: "up", anim: 0 },
    ],
    updrafts: [
      // Stage 1 wide Thermal Updraft (w: 116)
      { x: 810, y: 1150, w: 116, h: 310, strength: -380 },
      // Stage 4 wide High Summit Updraft (w: 116, completely clear of Summit & Captive ledges!)
      { x: 24, y: 230, w: 116, h: 480, strength: -380 },
    ],
    signposts: [
      { x: 255, y: 1620, dir: "up", label: "CLIMB!" },
      { x: 1085, y: 1280, dir: "up", label: "SHAFT" },
      { x: 500, y: 980, dir: "left", label: "ASCEND" },
      { x: 260, y: 460, dir: "up", label: "RELIC" },
      { x: 395, y: 460, dir: "right", label: "RHINO" },
    ],
    enemies: [
      // Mid-climb bridge guard
      { kind: "guard", x: 965, y: 980, patrolMinX: 880, patrolMaxX: 1055, hp: 3 },
      // West Open Sky Ascent Hovering Drone Flyers (pogo stepping stones!)
      { kind: "flyer", x: 315, y: 760, patrolMinX: 230, patrolMaxX: 395, hp: 3 },
      { kind: "flyer", x: 290, y: 560, patrolMinX: 205, patrolMaxX: 380, hp: 3 },
    ],
    bossArena: {
      x: 440,
      y: 40,
      w: 900,
      h: 450,
      floorY: 460,
      triggerX: 505,
      triggerY: 460,
      enterFrom: "left",
      shutters: [{ x: 440, y: 260, w: 20, h: 200 }],
      bossId: "rhino",
      bossSpawn: { x: 1100, y: 460 },
    },
    hazard: {
      kind: "lava",
      startY: 1730,
      minY: 510,
      riseSpeed: 40,
      triggerY: 1520,
      maxLagDist: 440,
    },
  };
}

// Descend through staggered shelves, cross the pit, then take two spring shafts back up.
function buildFloor3(): FloorBlueprint {
  const arenaX = 1580;
  return {
    id: 3,
    relic: getRelicForFloor(3),
    worldWidth: 2560,
    worldHeight: 1280,
    spawn: { x: 80, y: 400 },
    checkpoints: [
      { x: 789, y: 1040, activated: false },
      { x: 1495, y: 460, activated: false },
    ],
    gate: { x: 2450, y: 460 },
    captive: { x: 1020, y: 316 },
    meat: [
      { x: 630, y: 1006 },
      { x: 730, y: 1006 },
      { x: 1435, y: 426 },
    ],
    ledges: [
      { x: 0, y: 400, w: 480, h: 36, foundation: true },

      { x: 675, y: 584, w: 145, h: 26 },
      { x: 480, y: 782, w: 135, h: 26 },

      { x: 460, y: 1040, w: 460, h: 36, foundation: true },

      { x: 1040, y: 1040, w: 320, h: 36, foundation: true },
      { x: 1490, y: 1040, w: 650, h: 36, foundation: true },

      { x: 1580, y: 750, w: 320, h: 36 },
      { x: 1140, y: 750, w: 350, h: 36 },

      { x: 920, y: 350, w: 220, h: 26, upper: true },
      // Upper Summit Pre-Boss Checkpoint Terrace (flush with Boss Arena floorY: 460)
      { x: 1350, y: 460, w: 230, h: 36 },

      { x: arenaX, y: 460, w: 940, h: 36 },
    ],
    walls: [
      { x: 436, y: 400, w: 44, h: 640 },
      { x: 820, y: 40, w: 48, h: 828 },

      { x: 1880, y: 750, w: 48, h: 135 },
      { x: 2094, y: 496, w: 46, h: 544, spikeZones: [{ y0: 828, y1: 870, side: "left" }] },

      { x: 1140, y: 350, w: 47, h: 400, spikeZones: [{ y0: 515, y1: 557, side: "right" }] },
      { x: 1350, y: 460, w: 50, h: 135 },

      { x: arenaX, y: 40, w: 20, h: 220 },
      // Boss Arena tall solid climbable right wall (h: 420)
      { x: arenaX + 920, y: 40, w: 20, h: 420 },
    ],
    lanterns: [
      { x: 980, y: 895, hit: 0 },
      { x: 1425, y: 900, hit: 0 },
    ],
    totems: [{ x: 405, y: 400, charges: 3, hit: 0 }],
    saws: [
      {
        x: 980,
        y: 985,
        r: 22,
        axis: "y",
        amp: 44,
        speed: 2.1,
        phase: 0,
        baseX: 980,
        baseY: 985,
      },
      {
        x: 1425,
        y: 990,
        r: 22,
        axis: "x",
        amp: 44,
        speed: 2.2,
        phase: 1.1,
        baseX: 1425,
        baseY: 990,
      },
    ],
    retractSpikes: [
      { x: 1164, y: 1040, w: 72, period: 3.2, warnDur: 0.55, activeDur: 1.0, phase: 0, dir: "up" },
      { x: 1620, y: 1040, w: 72, period: 3.2, warnDur: 0.55, activeDur: 1.0, phase: 1.6, dir: "up" },
    ],
    crystals: [
      { x: 2010, y: 810, cooldown: 2.4, timer: 0 },
    ],
    springs: [
      { x: 2010, y: 1040, dir: "up", anim: 0 },
      { x: 1270, y: 750, dir: "up", anim: 0 },
    ],
    updrafts: [],
    signposts: [
      { x: 450, y: 400, dir: "down", label: "DROP PIT" },
      { x: 890, y: 1040, dir: "right", label: "GAUNTLET" },
      { x: 1840, y: 1040, dir: "up", label: "CLIMB" },
      { x: 1845, y: 750, dir: "left", label: "UPPER SHAFT" },
      { x: 1430, y: 750, dir: "up", label: "SUMMIT" },
      { x: 1110, y: 350, dir: "left", label: "RELIC" },
      { x: 1545, y: 460, dir: "right" },
    ],
    enemies: [
      // Upper West Walk guard
      { kind: "guard", x: 270, y: 400, patrolMinX: 160, patrolMaxX: 380, hp: 4 },
      // Drop shaft hovering flyer
      { kind: "flyer", x: 650, y: 695, patrolMinX: 540, patrolMaxX: 760, hp: 3 },
      // Mid-Return Vault Riot Shielder
      { kind: "shield", x: 1715, y: 750, patrolMinX: 1620, patrolMaxX: 1810, hp: 4 },
      // Sniper Flyer flanking Upper Chimney exit
      { kind: "flyer", x: 1435, y: 345, patrolMinX: 1350, patrolMaxX: 1530, hp: 3 },
    ],
    bossArena: {
      x: arenaX,
      y: 40,
      w: 940,
      h: 450,
      floorY: 460,
      triggerX: arenaX + 65,
      triggerY: 460,
      enterFrom: "left",
      shutters: [{ x: arenaX, y: 260, w: 20, h: 200 }],
      bossId: "manticore",
      bossSpawn: { x: arenaX + 660, y: 385 },
    },
  };
}

// The lift leads to a spring transfer. A lower grate catches a missed jump.
function buildFloor4(): FloorBlueprint {
  return {
    id: 4,
    relic: getRelicForFloor(4),
    worldWidth: 2240,
    worldHeight: 1580,
    spawn: { x: 90, y: 1420 },
    checkpoints: [
      { x: 1620, y: 940, activated: false },
      { x: 1065, y: 460, activated: false },
    ],
    gate: { x: 2130, y: 460 },
    captive: { x: 762, y: 331 },
    meat: [
      { x: 565, y: 906 },
      { x: 965, y: 426 },
    ],
    ledges: [
      { x: 0, y: 1420, w: 620, h: 36, foundation: true },
      {
        x: 805,
        y: 1360,
        w: 140,
        h: 26,
        moveAxis: "x",
        moveAmp: 125,
        moveSpeed: 1.4,
        movePhase: 0,
        baseX: 805,
        baseY: 1360,
      },
      // East Pen Landing (extends safely beneath East Aerial Shaft so missed jumps are recoverable!)
      { x: 1120, y: 1420, w: 1080, h: 36, foundation: true },

      { x: 1995, y: 1210, w: 157, h: 30 },
      { x: 1698, y: 1096, w: 124, h: 26, crumble: true },

      { x: 1475, y: 940, w: 245, h: 36 },
      { x: 715, y: 940, w: 670, h: 36 },
      { x: 90, y: 940, w: 540, h: 36 },

      { x: 306, y: 460, w: 329, h: 36 },
      { x: 690, y: 365, w: 145, h: 26, upper: true },
      // Pre-Boss Checkpoint Terrace (flush with Boss Arena floorY: 460)
      { x: 890, y: 460, w: 330, h: 36 },

      { x: 1220, y: 460, w: 980, h: 36 },
    ],
    walls: [
      { x: 2152, y: 496, w: 48, h: 924 },

      { x: 90, y: 40, w: 52, h: 900, spikeZones: [{ y0: 724, y1: 766, side: "right" }, { y0: 493, y1: 535, side: "right" }] },
      { x: 306, y: 460, w: 49, h: 325, spikeZones: [{ y0: 697, y1: 742, side: "left" }] },

      { x: 1220, y: 40, w: 20, h: 220 },
      // Boss Arena tall solid climbable right wall (h: 420)
      { x: 2180, y: 40, w: 20, h: 420 },
    ],
    lanterns: [
      { x: 870, y: 1240, hit: 0 },
      { x: 1430, y: 855, hit: 0 },
      { x: 862, y: 385, hit: 0 },
    ],
    totems: [{ x: 395, y: 940, charges: 3, hit: 0 }],
    saws: [
      {
        x: 1930,
        y: 995,
        r: 22,
        axis: "orbit",
        orbitR: 46,
        speed: 1.9,
        phase: 0,
        baseX: 1930,
        baseY: 995,
      },
    ],
    retractSpikes: [
      { x: 1185, y: 940, w: 72, period: 3.2, warnDur: 0.55, activeDur: 1.0, phase: 0, dir: "up" },
      { x: 935, y: 940, w: 72, period: 3.2, warnDur: 0.55, activeDur: 1.0, phase: 1.6, dir: "up" },
      { x: 435, y: 940, w: 72, period: 3.2, warnDur: 0.55, activeDur: 1.0, phase: 0.8, dir: "up" },
    ],
    crystals: [
      // East Aerial Shaft crystals
      { x: 1915, y: 1255, cooldown: 2.4, timer: 0 },
      { x: 1930, y: 865, cooldown: 2.4, timer: 0 },
      // West Chimney exit crystal
      { x: 355, y: 405, cooldown: 2.4, timer: 0 },
    ],
    springs: [
      // East Aerial Shaft bounce spring chain
      { x: 1835, y: 1420, dir: "up", anim: 0, speed: 1040 },
      { x: 2090, y: 1210, dir: "up", anim: 0, speed: 1140 },
    ],
    updrafts: [
      // West Chimney upper thermal updraft (w: 116, centered cleanly between both walls!)
      { x: 164, y: 390, w: 118, h: 275, strength: -370 },
    ],
    signposts: [
      { x: 1560, y: 1420, dir: "up", label: "SKY SHAFT" },
      { x: 1520, y: 940, dir: "left", label: "WEST CLIMB" },
      { x: 560, y: 940, dir: "left" },
      { x: 232, y: 940, dir: "up" },
      { x: 390, y: 460, dir: "right", label: "MINOTAURUS" },
      { x: 596, y: 460, dir: "up", label: "RELIC" },
    ],
    enemies: [
      // Lower Beast Pen crossfire
      { kind: "beast", x: 390, y: 1420, patrolMinX: 190, patrolMaxX: 580, hp: 5 },
      { kind: "flyer", x: 520, y: 1290, patrolMinX: 390, patrolMaxX: 620, hp: 3 },
      { kind: "guard", x: 1300, y: 1420, patrolMinX: 1160, patrolMaxX: 1440, hp: 4 },
      // East Aerial Shaft flanking flyer
      { kind: "flyer", x: 1810, y: 1120, patrolMinX: 1700, patrolMaxX: 1890, hp: 3 },
      // Mid Catwalk Riot Shielder + Beast ambush (cleanly separated from retracting spikes)
      { kind: "shield", x: 1090, y: 940, patrolMinX: 1020, patrolMaxX: 1160, hp: 4 },
      { kind: "beast", x: 820, y: 940, patrolMinX: 740, patrolMaxX: 910, hp: 5 },
    ],
    bossArena: {
      x: 1220,
      y: 40,
      w: 980,
      h: 450,
      floorY: 460,
      triggerX: 1285,
      triggerY: 460,
      enterFrom: "left",
      shutters: [{ x: 1220, y: 260, w: 20, h: 200 }],
      bossId: "minotaurus",
      bossSpawn: { x: 1940, y: 460 },
    },
  };
}

// The saw run alternates between high and low grates before the final tower.
function buildFloor5(): FloorBlueprint {
  return {
    id: 5,
    relic: getRelicForFloor(5),
    worldWidth: 2520,
    worldHeight: 1660,
    spawn: { x: 80, y: 1500 },
    checkpoints: [
      { x: 1265, y: 1500, activated: false },
      { x: 1400, y: 460, activated: false },
    ],
    gate: { x: 2410, y: 460 },
    captive: { x: 910, y: 306 },
    meat: [{ x: 1345, y: 426 }],
    ledges: [
      { x: 0, y: 1500, w: 200, h: 36, foundation: true },
      { x: 323, y: 1434, w: 126, h: 26, crumble: true },
      { x: 545, y: 1500, w: 320, h: 36, foundation: true },
      { x: 973, y: 1544, w: 127, h: 26, crumble: true },
      // Checkpoint #1 Terrace & Spire Base Floor
      { x: 1175, y: 1500, w: 485, h: 36, foundation: true },

      { x: 1150, y: 1210, w: 260, h: 36 },
      { x: 1300, y: 960, w: 360, h: 36 },
      { x: 1015, y: 710, w: 365, h: 36 },

      { x: 830, y: 340, w: 165, h: 26, upper: true },
      { x: 1214, y: 460, w: 266, h: 36 },

      { x: 1480, y: 460, w: 1000, h: 36 },
    ],
    walls: [
      { x: 1390, y: 1210, w: 53, h: 135 },
      { x: 1610, y: 960, w: 50, h: 540, spikeZones: [{ y0: 1262, y1: 1304, side: "left" }] },
      { x: 995, y: 340, w: 49, h: 370, spikeZones: [{ y0: 488, y1: 530, side: "right" }] },
      { x: 1214, y: 460, w: 51, h: 95 },
      { x: 1480, y: 40, w: 20, h: 220 },
      // Boss Arena tall solid climbable crimson right wall (h: 420)
      { x: 2460, y: 40, w: 20, h: 420 },
    ],
    lanterns: [
      { x: 1130, y: 1415, hit: 0 },
    ],
    totems: [{ x: 1295, y: 460, charges: 3, hit: 0 }],
    saws: [
      // Spacious horizontal gauntlet buzzsaws (completely open sky above!)
      {
        x: 258,
        y: 1455,
        r: 22,
        axis: "y",
        amp: 44,
        speed: 2.2,
        phase: 0,
        baseX: 258,
        baseY: 1455,
      },
      {
        x: 910,
        y: 1455,
        r: 22,
        axis: "y",
        amp: 44,
        speed: 2.2,
        phase: 1.4,
        baseX: 910,
        baseY: 1455,
      },
      {
        x: 1075,
        y: 1015,
        r: 22,
        axis: "orbit",
        orbitR: 44,
        speed: 2.0,
        phase: 0,
        baseX: 1075,
        baseY: 1015,
      },
      {
        x: 1583,
        y: 815,
        r: 22,
        axis: "x",
        amp: 60,
        speed: 2.1,
        phase: 0.7,
        baseX: 1583,
        baseY: 815,
      },
    ],
    retractSpikes: [
      { x: 670, y: 1500, w: 72, period: 3.0, warnDur: 0.5, activeDur: 1.0, phase: 0, dir: "up" },
      { x: 1422, y: 960, w: 72, period: 3.0, warnDur: 0.5, activeDur: 1.0, phase: 1.4, dir: "up" },
      { x: 1192, y: 710, w: 72, period: 3.0, warnDur: 0.5, activeDur: 1.0, phase: 0.5, dir: "up" },
    ],
    crystals: [
      // Gauntlet dash crystal
      { x: 495, y: 1425, cooldown: 2.4, timer: 0 },
      // Spire ascent dash crystals
      { x: 1230, y: 1005, cooldown: 2.4, timer: 0 },
      { x: 1455, y: 650, cooldown: 2.4, timer: 0 },
      { x: 1130, y: 455, cooldown: 2.4, timer: 0 },
    ],
    springs: [
      // Spire Stage B spring
      { x: 1205, y: 1210, dir: "up", anim: 0, speed: 1130 },
      // Spire Stage D spring
      { x: 1110, y: 710, dir: "up", anim: 0, speed: 1120 },
    ],
    updrafts: [
      // Spire Stage C wide thermal updraft (w: 116)
      { x: 1525, y: 610, w: 116, h: 340, strength: -380 },
    ],
    signposts: [
      { x: 155, y: 1500, dir: "right", label: "GAUNTLET" },
      { x: 1365, y: 1500, dir: "up", label: "CRIMSON SPIRE" },
      { x: 1560, y: 960, dir: "up", label: "UPDRAFT" },
      { x: 985, y: 340, dir: "left", label: "RELIC" },
      { x: 1445, y: 460, dir: "right" },
    ],
    enemies: [
      // Gauntlet Shielder + Flyer crossfire
      { kind: "shield", x: 795, y: 1500, patrolMinX: 755, patrolMaxX: 845, hp: 4 },
      { kind: "flyer", x: 705, y: 1365, patrolMinX: 600, patrolMaxX: 810, hp: 3 },
      // Spire flanking Drone Snipers
      { kind: "flyer", x: 1295, y: 1075, patrolMinX: 1195, patrolMaxX: 1375, hp: 3 },
      { kind: "flyer", x: 1335, y: 335, patrolMinX: 1265, patrolMaxX: 1425, hp: 3 },
    ],
    bossArena: {
      x: 1480,
      y: 40,
      w: 1000,
      h: 450,
      floorY: 460,
      triggerX: 1545,
      triggerY: 460,
      enterFrom: "left",
      shutters: [{ x: 1480, y: 260, w: 20, h: 200 }],
      bossId: "hannyabal",
      bossSpawn: { x: 2220, y: 460 },
    },
  };
}

// The vestibule leads directly into the final fight.
function buildFloor6(): FloorBlueprint {
  return {
    id: 6,
    relic: getRelicForFloor(6),
    worldWidth: 1320,
    worldHeight: 640,
    spawn: { x: 75, y: 490 },
    checkpoints: [],
    gate: { x: 1210, y: 490 },
    meat: [],
    ledges: [
      { x: 0, y: 490, w: 220, h: 36, foundation: true },
      { x: 220, y: 490, w: 1060, h: 36, foundation: true },
    ],
    walls: [
      { x: 220, y: 50, w: 20, h: 240 },
      // Gates of Justice tall solid climbable right wall (h: 440)
      { x: 1260, y: 50, w: 20, h: 440 },
    ],
    lanterns: [],
    totems: [{ x: 150, y: 490, charges: 3, hit: 0 }],
    saws: [],
    retractSpikes: [],
    crystals: [],
    springs: [],
    updrafts: [],
    signposts: [
      { x: 42, y: 490, dir: "up", label: "RELIC" },
      { x: 192, y: 490, dir: "right" },
    ],
    enemies: [],
    bossArena: {
      x: 220,
      y: 50,
      w: 1060,
      h: 470,
      floorY: 490,
      triggerX: 280,
      triggerY: 490,
      enterFrom: "left",
      shutters: [{ x: 220, y: 290, w: 20, h: 200 }],
      bossId: "magellan",
      bossSpawn: { x: 1000, y: 490 },
    },
  };
}

// [fraction across the chamber, rise from the deck, span]. Keep the
// ground lane clear for charges and allow a downward escape from every shelf.
const balconies: Record<BossId, number[][]> = {
  blugori: [], // Uninterrupted runway for the opening keel plow.
  garmr: [[0.5, 104, 116]], // A single pivot for crossing under a pounce.
  rhino: [
    [0.13, 112, 122],
    [0.87, 148, 100],
  ], // Uneven boiler flanks.
  manticore: [
    [222.5 / 940, 128, 145],
    [717.5 / 940, 128, 145],
  ],
  minotaurus: [
    [0.32, 134, 104],
    [0.68, 134, 104],
  ], // Wide batting lane.
  hannyabal: [
    [0.21, 96, 96],
    [0.5, 188, 124],
    [0.79, 96, 96],
  ], // Vault over the wheel.
  magellan: [
    [0.19, 146, 148],
    [0.51, 98, 92],
    [0.81, 146, 148],
  ], // Cross the poison road.
};

export function arenaBalconies(a: BossArenaSpec): Ledge[] {
  return balconies[a.bossId].map(([fraction, rise, w]) => ({
    x: Math.round(a.x + fraction * a.w - w / 2),
    y: a.floorY - rise,
    w,
    h: 20,
    upper: true,
    oneWay: true,
    drain: false,
  }));
}

export function buildFloorBlueprint(level: number): FloorBlueprint {
  const floors = [buildFloor0, buildFloor1, buildFloor2, buildFloor3, buildFloor4, buildFloor5, buildFloor6];
  const bp = floors[Math.max(0, Math.min(6, Math.floor(level)))]();
  bp.ledges.push(...arenaBalconies(bp.bossArena));
  return bp;
}
