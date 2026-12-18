import type { BossId } from "./bosses";

export type Point = { x: number; y: number };

export type Ledge = Point & {
  w: number;
  h?: number;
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
export type Spring = Point & { dir: "up" | "left" | "right"; anim: number };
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

/**
 * Floor 0 — Eternal Hell (2400 x 980)
 * Test-safe intro slab (x: 0..300, y: 800) -> open pogo-lantern chasm ->
 * Guard & Riot Shielder hall + Checkpoint -> wide 220px wall-jump chimney (800 -> 380) ->
 * upper parapet, secret left captive balcony & crumbling bridge ->
 * clean 820px Blugori Alpha Lock-In Boss Arena (0 platforms, 0 lanterns, 0 spikes).
 */
function buildFloor0(): FloorBlueprint {
  return {
    id: 0,
    worldWidth: 2400,
    worldHeight: 980,
    spawn: { x: 75, y: 800 },
    checkpoints: [{ x: 980, y: 800, activated: false }],
    gate: { x: 2305, y: 460 },
    captive: { x: 925, y: 261 },
    meat: [{ x: 1310, y: 346 }],
    ledges: [
      // Intro hall (MUST be ledges[0] = { x: 0, y: 800, w: 300, h: 36 }, zero walls before x = 300!)
      { x: 0, y: 800, w: 300, h: 36 },
      // Guard & Riot Shielder hall + solid chimney base floor (x: 620..1270)
      { x: 620, y: 800, w: 650, h: 36 },
      // Secret Captive balcony left of chimney top (x: 850..1010, 479px above hall floor!)
      { x: 850, y: 295, w: 160, h: 26, upper: true },
      // Upper parapet solid exit from chimney (x: 1250..1375, flush with chimney right wall)
      { x: 1250, y: 380, w: 125, h: 36 },
      // Crumbling bridge stepping down to boss arena threshold (x: 1395..1525, zero ceiling overlap)
      { x: 1395, y: 460, w: 130, h: 26, crumble: true },
      // Blugori Alpha Boss Arena clean flat floor (x: 1555..2375, w: 820, floorY: 460)
      { x: 1555, y: 460, w: 820, h: 36 },
    ],
    walls: [
      // Vertical Chimney Left Wall (160px tall entry archway y: 640..800; meets captive balcony at y = 295)
      { x: 1010, y: 295, w: 20, h: 345 },
      // Vertical Chimney Right Wall (air gap 1250 - 1030 = 220px; compact 70px spike band, 165px/185px safe grip)
      {
        x: 1250,
        y: 380,
        w: 20,
        h: 420,
        spikeZones: [{ y0: 545, y1: 615, side: "left" }],
      },
      // Boss Arena left upper lintel (200px doorway y: 260..460)
      { x: 1555, y: 40, w: 20, h: 220 },
      // Boss Arena tall solid climbable right wall (h: 420)
      { x: 2355, y: 40, w: 20, h: 420 },
    ],
    lanterns: [
      // Open pogo-lantern chasm (x: 300..620)
      { x: 405, y: 735, hit: 0 },
      { x: 525, y: 725, hit: 0 },
    ],
    totems: [{ x: 940, y: 800, charges: 3, hit: 0 }],
    saws: [],
    retractSpikes: [],
    crystals: [],
    springs: [],
    updrafts: [],
    signposts: [
      { x: 272, y: 800, dir: "right", label: "POGO" },
      { x: 1010, y: 800, dir: "up", label: "WALL JUMP" },
      { x: 1140, y: 800, dir: "up" },
      { x: 1280, y: 380, dir: "right", label: "PARAPET" },
    ],
    enemies: [
      // Tutorial guard (exact test placement!)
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

/**
 * Floor 1 — Frozen Hell (2260 x 1380) — Wide Zigzag Frozen Switchback Tower
 * Tier 1 (Right, y=1220, 404px headroom) -> 220px East Chimney (1220 -> 780) + Sniper Flyer ->
 * Tier 2 (Left, y=780, Checkpoint, crumbling grates, 2 spacious linear buzzsaws, Meat) ->
 * 225px West Chimney (780 -> 400, Dash Crystal & alternating compact spikes) ->
 * Summit Right -> Clean 860px Garmr Boss Arena (0 platforms, 0 lanterns, 0 spikes).
 */
function buildFloor1(): FloorBlueprint {
  return {
    id: 1,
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
      // Tier 1 (Right, y = 1220)
      { x: 0, y: 1220, w: 480, h: 36 },
      { x: 605, y: 1200, w: 215, h: 26 },
      // Moving cargo lift (oscillates x: 895..1145, right edge 1035..1285)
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
      { x: 1360, y: 1220, w: 715, h: 36 },

      // Tier 2 (Left, y = 780; 404px clear vertical headroom above Tier 1!)
      { x: 1595, y: 780, w: 240, h: 36 },
      { x: 1370, y: 780, w: 140, h: 26, crumble: true },
      { x: 1015, y: 780, w: 260, h: 36 },
      { x: 785, y: 780, w: 140, h: 26, crumble: true },
      // Tier 2 West approach + West Chimney base floor
      { x: 90, y: 780, w: 600, h: 36 },

      // Tier 3 Summit Right (y = 400 -> 460; 344px headroom above Tier 2!)
      { x: 335, y: 400, w: 285, h: 36 },
      // Step-down frost grate toward Boss Arena
      { x: 705, y: 460, w: 140, h: 26, crumble: true },
      // Horizontally offset Captive mate perch (zero vertical overlap with neighbors, 389px above Tier 2!)
      { x: 910, y: 365, w: 135, h: 26, upper: true },
      // Pre-Boss Checkpoint Terrace (flush with Boss Arena floorY: 460)
      { x: 1105, y: 460, w: 255, h: 36 },

      // Garmr Boss Arena clean flat floor (x: 1360..2220, w: 860, floorY: 460)
      { x: 1360, y: 460, w: 860, h: 36 },
    ],
    walls: [
      // East Chimney (x: 1815..2075, air gap 2055 - 1835 = 220px; 155px entry archway y: 1065..1220)
      {
        x: 1815,
        y: 780,
        w: 20,
        h: 285,
        spikeZones: [{ y0: 845, y1: 905, side: "right" }],
      },
      {
        x: 2055,
        y: 496,
        w: 20,
        h: 724,
        spikeZones: [{ y0: 1015, y1: 1075, side: "left" }],
      },
      // West Chimney (x: 90..355, air gap 335 - 110 = 225px; 145px entry archway y: 635..780)
      {
        x: 90,
        y: 40,
        w: 20,
        h: 740,
        spikeZones: [{ y0: 575, y1: 635, side: "right" }],
      },
      {
        x: 335,
        y: 400,
        w: 20,
        h: 235,
        spikeZones: [{ y0: 430, y1: 490, side: "left" }],
      },
      // Boss Arena left upper lintel (200px doorway y: 260..460)
      { x: 1360, y: 40, w: 20, h: 220 },
      // Boss Arena tall solid climbable right wall (h: 420)
      { x: 2200, y: 40, w: 20, h: 420 },
    ],
    lanterns: [
      // Tier 1 gap lantern
      { x: 542, y: 1140, hit: 0 },
      // Tier 2 gap lanterns
      { x: 1552, y: 695, hit: 0 },
      { x: 970, y: 695, hit: 0 },
      // Tier 3 step-down lantern
      { x: 662, y: 385, hit: 0 },
    ],
    totems: [{ x: 575, y: 400, charges: 3, hit: 0 }],
    saws: [
      // Tier 2 spacious linear buzzsaws (>= 152px ceiling clearance, >= 288px wall clearance)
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
      // Mid-shaft West Chimney dash crystal (centered cleanly between alternating spikes)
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
    ],
    enemies: [
      // Riot Shielder #1 on clean slab with 404px unobstructed headroom (test-safe!)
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

/**
 * Floor 2 — Blazing Hell (1380 x 1780) — Pure Vertical Blazing Tower Ascent
 * Rubber-banded rising lava (startY: 1730, minY: 510, stops cleanly below summit floorY: 460).
 * Spring -> crumbling grates -> Thermal Updraft (w: 116) + Crossing Buzzsaw ->
 * 225px Spiked Chimney -> Mid-Climb Checkpoint (y = 980) -> West Open Sky Ascent
 * (Springs, Updraft w: 116, Crossing Saw, Dash Crystals, Flyers) ->
 * Clean 900px Minorhinoceros Boss Arena (0 platforms, 0 lanterns, 0 spikes).
 */
function buildFloor2(): FloorBlueprint {
  return {
    id: 2,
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
      { x: 50, y: 1620, w: 340, h: 36 },
      { x: 430, y: 1475, w: 140, h: 26, crumble: true },
      { x: 635, y: 1395, w: 140, h: 26, crumble: true },
      // Updraft top landing + East Chimney base floor (x: 1060..1345)
      { x: 1060, y: 1280, w: 285, h: 36 },

      // Stage 2/3 (y = 980): Chimney top exit & mid-climb checkpoint terrace (484px below Arena!)
      { x: 850, y: 980, w: 250, h: 36 },
      { x: 475, y: 980, w: 280, h: 36 },

      // Stage 4 (980 -> 460): Wide West Open Sky Ascent (staggered solid pads, >= 180px headroom!)
      { x: 240, y: 875, w: 165, h: 26 },
      { x: 20, y: 775, w: 130, h: 26 },
      // Summit Entry Terrace (flush with Boss Arena floorY: 460)
      { x: 240, y: 460, w: 200, h: 36 },
      // Captive mate summit perch (184px headroom above Summit Entry Terrace!)
      { x: 185, y: 250, w: 140, h: 26, upper: true },

      // Minorhinoceros Boss Arena clean flat floor (x: 440..1340, w: 900, floorY: 460)
      { x: 440, y: 460, w: 900, h: 36 },
    ],
    walls: [
      // Stage 2 East Spiked Wall-Jump Chimney (x: 1080..1345, air gap 1325 - 1100 = 225px; 155px archway y: 1125..1280)
      { x: 1080, y: 980, w: 20, h: 145 },
      {
        x: 1325,
        y: 496,
        w: 20,
        h: 784,
        spikeZones: [{ y0: 1080, y1: 1140, side: "left" }],
      },
      // Boss Arena left upper lintel (200px doorway y: 260..460)
      { x: 440, y: 40, w: 20, h: 220 },
      // Boss Arena tall solid climbable right wall (h: 420)
      { x: 1320, y: 40, w: 20, h: 420 },
    ],
    lanterns: [],
    totems: [{ x: 540, y: 980, charges: 3, hit: 0 }],
    saws: [
      // Spacious Crossing Buzzsaw #1 over Thermal Updraft #1 (>= 118px clearance from all solid blocks!)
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
      // Spacious Crossing Buzzsaw #2 in West Open Sky Ascent (>= 132px ceiling clearance!)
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
      { x: 85, y: 775, dir: "up", anim: 0 },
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

/**
 * Floor 3 — Starvation Hell (2560 x 1280) — Drop-Into-The-Pit & Climb-Out Gauntlet
 * High West Start (y=400) -> 340px wide Zigzag Drop Shaft (180px passing gaps, zero traps) ->
 * Bottom Meat Feast & Checkpoint (y=1040) -> Spacious Buzzsaw & Retracting-Spike Bridge ->
 * Two 220px East Wall-Jump Chimneys (1040 -> 750 -> 460) ->
 * Flying Manticore Matriarch Arena (940px wide, 2 clean solid elevated stone perches, 0 lanterns, 0 spikes).
 */
function buildFloor3(): FloorBlueprint {
  const arenaX = 1580;
  return {
    id: 3,
    worldWidth: 2560,
    worldHeight: 1280,
    spawn: { x: 80, y: 400 },
    checkpoints: [
      { x: 835, y: 1040, activated: false },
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
      // Upper West Walk (y = 400)
      { x: 0, y: 400, w: 480, h: 36 },

      // Wide 340px Zigzag Drop Shaft staggered brake ledges (180px horizontal passing gaps, >= 194px headroom!)
      { x: 660, y: 610, w: 160, h: 26 },
      { x: 480, y: 820, w: 160, h: 26 },

      // Bottom Pit Meat Feast & Checkpoint Floor (y = 1040)
      { x: 460, y: 1040, w: 460, h: 36 },

      // Spacious Buzzsaw & Retracting-Spike Bridge (y = 1040; >= 124px safe pads around every spike plate!)
      { x: 1040, y: 1040, w: 320, h: 36 },
      { x: 1490, y: 1040, w: 650, h: 36 },

      // Mid-Return Vault (y = 750; 254px above bottom bridge & 254px below Boss Arena floor!)
      { x: 1580, y: 750, w: 320, h: 36 },
      { x: 1140, y: 750, w: 350, h: 36 },

      // Captive mate alcove cleanly left of Upper Chimney (664px above bottom floor!)
      { x: 920, y: 350, w: 220, h: 26, upper: true },
      // Upper Summit Pre-Boss Checkpoint Terrace (flush with Boss Arena floorY: 460)
      { x: 1380, y: 460, w: 200, h: 36 },

      // Manticore Matriarch Boss Arena (x: 1580..2520, w: 940, floorY: 460 — FLYING BOSS!)
      { x: arenaX, y: 460, w: 940, h: 36 },
      // 2 Clean Solid Elevated Stone Perches (145px headroom below, 190px+ above!)
      { x: arenaX + 150, y: 315, w: 145, h: 24, upper: true },
      { x: arenaX + 645, y: 315, w: 145, h: 24, upper: true },
    ],
    walls: [
      // Drop Shaft guiding walls (340px inner shaft x: 480..820; 160px bottom exit archway y: 880..1040)
      { x: 460, y: 400, w: 20, h: 640 },
      { x: 820, y: 40, w: 20, h: 840 },

      // East Lower Chimney (x: 1880..2140, air gap 2120 - 1900 = 220px; 155px entry archway y: 885..1040)
      { x: 1880, y: 750, w: 20, h: 135 },
      {
        x: 2120,
        y: 496,
        w: 20,
        h: 544,
        spikeZones: [{ y0: 840, y1: 900, side: "left" }],
      },

      // Upper Boss Chimney (x: 1140..1400, air gap 1380 - 1160 = 220px; 155px entry archway y: 595..750)
      {
        x: 1140,
        y: 350,
        w: 20,
        h: 400,
        spikeZones: [{ y0: 550, y1: 610, side: "right" }],
      },
      { x: 1380, y: 460, w: 20, h: 135 },

      // Boss Arena left upper lintel (200px doorway y: 260..460)
      { x: arenaX, y: 40, w: 20, h: 220 },
      // Boss Arena tall solid climbable right wall (h: 420)
      { x: arenaX + 920, y: 40, w: 20, h: 420 },
    ],
    lanterns: [
      // Bridge pogo lanterns (ZERO lanterns inside Boss Arena!)
      { x: 980, y: 895, hit: 0 },
      { x: 1425, y: 900, hit: 0 },
    ],
    totems: [{ x: 405, y: 400, charges: 3, hit: 0 }],
    saws: [
      // Spacious Bridge buzzsaws (>= 118px wall clearance, >= 182px ceiling clearance!)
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
      // Staggered Retracting Spike plates with >= 124px safe pads on both sides
      { x: 1164, y: 1040, w: 72, period: 3.2, warnDur: 0.55, activeDur: 1.0, phase: 0, dir: "up" },
      { x: 1620, y: 1040, w: 72, period: 3.2, warnDur: 0.55, activeDur: 1.0, phase: 1.6, dir: "up" },
    ],
    crystals: [
      { x: 2010, y: 810, cooldown: 2.4, timer: 0 },
    ],
    springs: [
      { x: 1995, y: 1040, dir: "up", anim: 0 },
      { x: 1270, y: 750, dir: "up", anim: 0 },
    ],
    updrafts: [],
    signposts: [
      { x: 450, y: 400, dir: "down", label: "DROP PIT" },
      { x: 890, y: 1040, dir: "right", label: "GAUNTLET" },
      { x: 1840, y: 1040, dir: "up", label: "CLIMB" },
      { x: 1845, y: 750, dir: "left", label: "UPPER SHAFT" },
      { x: 1430, y: 750, dir: "up", label: "SUMMIT" },
      { x: 1545, y: 460, dir: "right", label: "MANTICORE" },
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

/**
 * Floor 4 — Beast Hell (2240 x 1580) — Aerial Sky-Shaft Switchback
 * Lower Beast Pen (Right, y=1420) -> 460px-wide East Aerial Sky-Shaft
 * (Springs, Dash Crystals, spacious Orbiting Saw >= 142px clear, Flyer) ->
 * Mid Catwalk (Left, y=940, Checkpoint, Shielder + Beast, staggered Retracting Spikes) ->
 * 225px West Spiked Chimney + Updraft (940 -> 460) ->
 * Clean 980px Minotaurus Boss Arena (0 platforms, 0 lanterns, 0 spikes).
 */
function buildFloor4(): FloorBlueprint {
  return {
    id: 4,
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
      // Lower Beast Pen (Right, y = 1420)
      { x: 0, y: 1420, w: 620, h: 36 },
      // Moving lift across open lower chasm (x: 680..930, right edge 820..1070 — zero solid underside pinch!)
      {
        x: 805,
        y: 1410,
        w: 140,
        h: 26,
        moveAxis: "x",
        moveAmp: 125,
        moveSpeed: 1.4,
        movePhase: 0,
        baseX: 805,
        baseY: 1410,
      },
      // East Pen Landing (extends safely beneath East Aerial Shaft so missed jumps are recoverable!)
      { x: 1120, y: 1420, w: 1080, h: 36 },

      // East Aerial Shaft stepping perch (184px headroom above East Pen floor!)
      { x: 1995, y: 1210, w: 185, h: 26 },

      // Mid Catwalk (Left, y = 940; 444px headroom above Lower Pen & 444px below Summit!)
      { x: 1475, y: 940, w: 245, h: 36 },
      { x: 715, y: 940, w: 670, h: 36 },
      { x: 90, y: 940, w: 540, h: 36 },

      // Summit Approach (Right, y = 460)
      { x: 335, y: 460, w: 300, h: 36 },
      // Horizontally offset Captive mate perch (zero vertical overlap with neighbors, 549px above Mid Catwalk!)
      { x: 690, y: 365, w: 145, h: 26, upper: true },
      // Pre-Boss Checkpoint Terrace (flush with Boss Arena floorY: 460)
      { x: 890, y: 460, w: 330, h: 36 },

      // Minotaurus Boss Arena clean flat floor (x: 1220..2200, w: 980, floorY: 460)
      { x: 1220, y: 460, w: 980, h: 36 },
    ],
    walls: [
      // East Aerial Shaft climbable outer east boundary (leaves 460px open shaft x: 1720..2180!)
      { x: 2180, y: 496, w: 20, h: 924 },

      // West Spiked Mantis Claw Chimney (x: 90..355, air gap 335 - 110 = 225px; 155px entry archway y: 785..940)
      {
        x: 90,
        y: 40,
        w: 20,
        h: 900,
        spikeZones: [
          { y0: 725, y1: 785, side: "right" },
          { y0: 495, y1: 555, side: "right" },
        ],
      },
      {
        x: 335,
        y: 460,
        w: 20,
        h: 325,
        spikeZones: [{ y0: 615, y1: 675, side: "left" }],
      },

      // Boss Arena left upper lintel (200px doorway y: 260..460)
      { x: 1220, y: 40, w: 20, h: 220 },
      // Boss Arena tall solid climbable right wall (h: 420)
      { x: 2180, y: 40, w: 20, h: 420 },
    ],
    lanterns: [
      { x: 870, y: 1325, hit: 0 },
      { x: 1430, y: 855, hit: 0 },
      { x: 862, y: 385, hit: 0 },
    ],
    totems: [{ x: 395, y: 940, charges: 3, hit: 0 }],
    saws: [
      // Spacious Orbiting Buzzsaw in 460px-wide East Aerial Shaft (>= 142px clearance on ALL sides!)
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
      // Mid Catwalk staggered Retracting Spikes (>= 123px safe landing pads!)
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
      { x: 1835, y: 1420, dir: "up", anim: 0 },
      { x: 2090, y: 1210, dir: "up", anim: 0 },
    ],
    updrafts: [
      // West Chimney upper thermal updraft (w: 116, centered cleanly between both walls!)
      { x: 165, y: 390, w: 116, h: 255, strength: -370 },
    ],
    signposts: [
      { x: 1560, y: 1420, dir: "up", label: "SKY SHAFT" },
      { x: 1520, y: 940, dir: "left", label: "WEST CLIMB" },
      { x: 560, y: 940, dir: "left" },
      { x: 370, y: 940, dir: "up", label: "CHIMNEY" },
      { x: 390, y: 460, dir: "right", label: "MINOTAURUS" },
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

/**
 * Floor 5 — Crimson Hell (2520 x 1660) — White Palace Crimson Spire
 * Spacious Sawblade & Crumbling Gauntlet (Right, y=1500) -> Checkpoint (1265, 1500) ->
 * Wide 230–360px Crimson Spire Vertical Ascent (1500 -> 460: spiked chimneys, open orbiting saw,
 * springs, dash crystals, updraft w: 116, crossing saw, drone snipers) -> Crown Checkpoint ->
 * Clean 1000px Vice Warden Hannyabal Boss Arena (ZERO spikes, ZERO platforms, ZERO lanterns!).
 */
function buildFloor5(): FloorBlueprint {
  return {
    id: 5,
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
      // Spacious Sawblade & Crumbling Gauntlet (y = 1500)
      { x: 0, y: 1500, w: 200, h: 36 },
      { x: 315, y: 1500, w: 130, h: 26, crumble: true },
      { x: 545, y: 1500, w: 320, h: 36 },
      { x: 955, y: 1500, w: 130, h: 26, crumble: true },
      // Checkpoint #1 Terrace & Spire Base Floor
      { x: 1175, y: 1500, w: 485, h: 36 },

      // Crimson Spire Stage A Top / Stage B Launch Terrace (y = 1210; 254px headroom above Base!)
      { x: 1150, y: 1210, w: 260, h: 36 },
      // Crimson Spire Mid-Rest Terrace (y = 960; 214px headroom above Stage A Top!)
      { x: 1300, y: 960, w: 360, h: 36 },
      // Crimson Spire Stage C Top / Stage D Base (y = 710; 214px headroom above Mid-Rest!)
      { x: 1015, y: 710, w: 365, h: 36 },

      // Captive Mate Spire Crown Perch (cleanly left of Stage D left wall, 1134px above gauntlet!)
      { x: 830, y: 340, w: 165, h: 26, upper: true },
      // Spire Crown Pre-Boss Checkpoint Terrace (y = 460; 214px headroom above Stage C Top!)
      { x: 1245, y: 460, w: 235, h: 36 },

      // Vice Warden Hannyabal Boss Arena clean flat floor (x: 1480..2480, w: 1000, floorY: 460)
      // ZERO spikes, ZERO platforms, ZERO lanterns!
      { x: 1480, y: 460, w: 1000, h: 36 },
    ],
    walls: [
      // Spire Stage A Spiked Chimney (x: 1390..1660, air gap 1640 - 1410 = 230px; 155px entry archway y: 1345..1500)
      { x: 1390, y: 1210, w: 20, h: 135 },
      {
        x: 1640,
        y: 960,
        w: 20,
        h: 540,
        spikeZones: [{ y0: 1295, y1: 1355, side: "left" }],
      },
      // Spire Stage D Final Spiked Chimney (x: 995..1265, air gap 1245 - 1015 = 230px; 155px entry archway y: 555..710)
      {
        x: 995,
        y: 340,
        w: 20,
        h: 370,
        spikeZones: [{ y0: 505, y1: 565, side: "right" }],
      },
      { x: 1245, y: 460, w: 20, h: 95 },
      // Boss Arena left upper lintel (200px doorway y: 260..460)
      { x: 1480, y: 40, w: 20, h: 220 },
      // Boss Arena tall solid climbable crimson right wall (h: 420)
      { x: 2460, y: 40, w: 20, h: 420 },
    ],
    lanterns: [
      // Gauntlet pogo lantern (ZERO lanterns inside Boss Arena!)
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
      // Crimson Spire Stage B wide-open orbiting buzzsaw (>= 159px clearance on ALL sides!)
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
      // Crimson Spire Stage C updraft crossing buzzsaw (>= 121px clearance from ALL solid blocks!)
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
      // Generous >= 122px safe landing/approach pads around every retracting spike plate!
      { x: 670, y: 1500, w: 72, period: 3.0, warnDur: 0.5, activeDur: 1.0, phase: 0, dir: "up" },
      { x: 1422, y: 960, w: 72, period: 3.0, warnDur: 0.5, activeDur: 1.0, phase: 1.4, dir: "up" },
      { x: 1140, y: 710, w: 72, period: 3.0, warnDur: 0.5, activeDur: 1.0, phase: 0.5, dir: "up" },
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
      { x: 1205, y: 1210, dir: "up", anim: 0 },
      // Spire Stage D spring
      { x: 1090, y: 710, dir: "up", anim: 0 },
    ],
    updrafts: [
      // Spire Stage C wide thermal updraft (w: 116)
      { x: 1525, y: 610, w: 116, h: 340, strength: -380 },
    ],
    signposts: [
      { x: 155, y: 1500, dir: "right", label: "GAUNTLET" },
      { x: 1365, y: 1500, dir: "up", label: "CRIMSON SPIRE" },
      { x: 1560, y: 960, dir: "up", label: "UPDRAFT" },
      { x: 1445, y: 460, dir: "right", label: "HANNYABAL" },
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

/**
 * Floor 6 — Gates of Justice (1320 x 640) — Chief Warden Magellan Grand Finale
 * Entry vestibule (x: 0..220, Soul Totem + directional torches) ->
 * Clean 1060px Chief Warden Magellan Sovereign Arena (floorY: 490, tall solid Gates of Justice
 * side walls, ZERO platforms, ZERO lanterns, ZERO spikes, NO floor hazard metadata!).
 */
function buildFloor6(): FloorBlueprint {
  return {
    id: 6,
    worldWidth: 1320,
    worldHeight: 640,
    spawn: { x: 75, y: 490 },
    checkpoints: [],
    gate: { x: 1210, y: 490 },
    meat: [],
    ledges: [
      // Entry Vestibule (x: 0..220, floorY: 490)
      { x: 0, y: 490, w: 220, h: 36 },
      // Chief Warden Magellan Sovereign Boss Arena clean flat floor (x: 220..1280, w: 1060, floorY: 490)
      { x: 220, y: 490, w: 1060, h: 36 },
    ],
    walls: [
      // Gates of Justice left upper lintel (200px doorway y: 290..490; clears triggerX: 280 cleanly!)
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
      { x: 105, y: 490, dir: "right", label: "GATES OF JUSTICE" },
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

export function buildFloorBlueprint(level: number): FloorBlueprint {
  const clamped = Math.max(0, Math.min(6, Math.floor(level)));
  switch (clamped) {
    case 0:
      return buildFloor0();
    case 1:
      return buildFloor1();
    case 2:
      return buildFloor2();
    case 3:
      return buildFloor3();
    case 4:
      return buildFloor4();
    case 5:
      return buildFloor5();
    case 6:
    default:
      return buildFloor6();
  }
}
