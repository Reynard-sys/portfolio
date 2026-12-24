export const crests = {
  Rubber: {
    color: "#c7a0ff",
    reach: 118,
    delay: 0.36,
    bounce: 780,
    art: "Gear Shift",
    hint: "Hold Strike and release a giant fist. Cast for a rapid flurry.",
  },
  Zoan: {
    color: "#ffb163",
    reach: 87,
    delay: 0.24,
    bounce: 750,
    art: "Feral Instinct",
    hint: "Chain claw strikes to build Fury. Cast to pounce.",
  },
  Light: {
    color: "#ffe888",
    reach: 110,
    delay: 0.25,
    bounce: 830,
    art: "Mirror Blink",
    hint: "Dash through shields, shots and lasers. Cast for a light blade.",
  },
  Ice: {
    color: "#83e6ff",
    reach: 112,
    delay: 0.34,
    bounce: 800,
    art: "Ice Platform",
    hint: "Strikes slow targets. Cast in midair for a fresh foothold.",
  },
  "Gear 5": {
    color: "#fff4de",
    reach: 146,
    delay: 0.38,
    bounce: 980,
    art: "Toon Force",
    hint: "Pogo to reflect shots. Slam to launch foes. Cast a giant fist.",
  },
  Flame: {
    color: "#ff7d52",
    reach: 133,
    delay: 0.39,
    bounce: 875,
    art: "Fire Fist",
    hint: "Strikes ignite. Cast a piercing blast with aerial recoil.",
  },
  Dark: {
    color: "#cf89ff",
    reach: 154,
    delay: 0.49,
    bounce: 790,
    art: "Black Vortex",
    hint: "Pull attacks inward and cast to explode. Take 25% more damage.",
  },
} as const;
export type Crest = keyof typeof crests;

export const allies = {
  Buggy: "Reveals cracked walls and hidden treasure",
  "Mr. 3": "Halves fire and poison damage",
  "Bon Clay": "Unlocks the cargo lift bypass",
  Inazuma: "Gain 20% more Haki per hit",
  Ivankov: "Heal 40% faster",
  Jinbe: "Dash recovers faster",
};

export const kit = {
  Dash: "Dash across gaps (Shift / RT)",
  Climb: "Hold into a wall, then jump to kick off",
  Stretch: "Clawline · Horizontal harpoon (Q / LT) to zip across rings, Wingmoulds & foes",
  Dive: "Down + Cast in the air to smash stone",
  Double: "Jump again in midair",
  Burst: "Cast with Up to stun nearby enemies",
  Soar: "Silk Soar · Hold Up + Claw (W + Q) on ground to rocket skyward (Jump/Dash cancels mid-air)",
};

export type Point = { x: number; y: number };

export const floors = [
  "Surface",
  "Crimson Hell",
  "Wild Beast Hell",
  "Starvation Hell",
  "Blazing Hell",
  "Freezing Hell",
  "Newkama Land",
  "Eternal Hell",
  "Red Alert · Poison Chase",
  "Red Alert · Warden’s Stand",
  "Red Alert · Escape the Abyss",
  "Gates of Justice",
] as const;

export const floorNumber = [
  "0",
  "1",
  "2",
  "3",
  "4",
  "5",
  "5.5",
  "6",
  "6→4",
  "4→3",
  "2→1",
  "0",
] as const;

/** Enemy roster: [spriteRow, maxHP, drawHeight, patrolSpeed] */
export const roster = {
  guard: [10, 3, 76, 86],
  shield: [9, 5, 86, 62],
  wolf: [11, 4, 72, 162],
  bat: [12, 2, 54, 134],
  white: [10, 4, 78, 92],
  axe: [9, 6, 92, 74],
  alpha: [0, 14, 136, 95],
  bull: [1, 18, 152, 108],
  rhino: [2, 16, 144, 102],
  sphinx: [3, 24, 198, 128],
  hanny: [4, 22, 132, 126],
  venom: [5, 22, 166, 96],
  demon: [6, 36, 192, 118],
} as const satisfies Record<string, readonly [number, number, number, number]>;
export type Kind = keyof typeof roster;

export type Biome =
  | "dock"
  | "crimson"
  | "beast"
  | "starvation"
  | "blazing"
  | "mirror"
  | "freezing"
  | "newkama"
  | "eternal"
  | "alert"
  | "gates";

/** Solid geometry block carved out of Impel Down's underwater rock or gated bulkheads. */
export type Solid = {
  x: number;
  y: number;
  w: number;
  h: number;
  biome: Biome;
  bedrock?: boolean;
  topAir?: boolean;
  botAir?: boolean;
  leftAir?: boolean;
  rightAir?: boolean;
  openWhen?: string[];
  closedWhen?: string[];
  breakBy?: "smash" | "wall" | "barrier";
  id?: string;
  label?: string;
};

/**
 * 9 cohesive Hollow Knight / Silksong architectural platform silhouettes.
 * Every platform has physical thickness `h` and collides solidly from ALL 4 sides.
 */
export type PlatformStyle =
  | "archBridge"
  | "cantilever"
  | "outcrop"
  | "truss"
  | "crystal"
  | "shrine"
  | "crumble"
  | "lift"
  | "rail";

export type Platform = {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "ledge" | "rest" | "crumble" | "ice" | "edge" | "lift" | "rail" | "flip";
  style?: PlatformStyle;
  biome?: Biome;
  timer?: number;
  motion?: { base: number; range: number; period: number; phase?: number };
  motionX?: { base: number; range: number; period: number; phase?: number };
  flipPeriod?: number;
  flipOffset?: number;
  unlock?: string;
  id?: string;
};

export type Hazard = {
  x: number;
  y: number;
  w?: number;
  h: number;
  type:
    | "vent"
    | "laser"
    | "icicle"
    | "ring"
    | "orb"
    | "updraft"
    | "soar"
    | "boulder"
    | "saw"
    | "retract"
    | "wingmould"
    | "spring"
    | "spikes"
    | "lava"
    | "ice-pit"
    | "abyss";
  x2?: number;
  y2?: number;
  period?: number;
  phaseOffset?: number;
  r?: number;
  vx?: number;
  vy?: number;
};

/** Smooth cosine-eased track position for patrolling Sawblades & Wingmoulds (White Palace / Cogwork Core). */
export function hazardPos(h: Hazard, time: number): Point {
  if (h.x2 === undefined && h.y2 === undefined) return { x: h.x, y: h.y };
  const period = h.period ?? 3.2;
  const phase = ((time / period + (h.phaseOffset ?? 0)) % 1 + 1) % 1;
  const u = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
  return {
    x: h.x + ((h.x2 ?? h.x) - h.x) * u,
    y: h.y + ((h.y2 ?? h.y) - h.y) * u,
  };
}

export const CRUMBLE_SECONDS = 0.72;

/** Fraction of the amber warning left. The rim and collider share this clock. */
export function flipWarningLeft(p: Platform, time: number) {
  const period = p.flipPeriod ?? 3.6;
  const u = (((time + (p.flipOffset ?? 0)) / period) % 1 + 1) % 1;
  return (0.68 - u) / (0.68 - 0.52);
}

export function flipState(p: Platform, time: number): "solid" | "warn" | "gone" {
  if (p.kind !== "flip") return "solid";
  const left = flipWarningLeft(p, time);
  return left > 1 ? "solid" : left > 0 ? "warn" : "gone";
}

/** Musical rhythm beat for White Palace Retracting Spike Floors. */
export function retractState(h: Hazard, time: number): "down" | "warn" | "up" {
  const period = h.period ?? 2.8;
  const u = (((time + (h.phaseOffset ?? 0)) / period) % 1 + 1) % 1;
  if (u < 0.45) return "down";
  if (u < 0.64) return "warn";
  return "up";
}

export type Item = {
  id: string;
  label: string;
  type: "ally" | "stat" | "chest" | "switch" | "crate" | "story" | "cell";
  x: number;
  y: number;
  need: string[];
};

export type Signpost = {
  x: number;
  y: number;
  text: string;
  optional?: boolean;
};

export type LandmarkKind =
  | "portalArch"
  | "hangingLantern"
  | "wallSconce"
  | "gothicPillar"
  | "chainSpan"
  | "gibbetCage"
  | "clockworkWheel"
  | "brazier"
  | "crystalSpire"
  | "moltenCauldron"
  | "lightShaft"
  | "tatteredBanner"
  | "harborLamp"
  | "rubbleMound"
  | "abyssMonolith"
  | "voidTendril";

export type Landmark = {
  kind: LandmarkKind;
  x: number;
  y: number;
  w: number;
  h: number;
  biome: Biome;
  chainH?: number;
  glow?: string;
  layer: "back" | "mid" | "accent";
};

export type EnemySpawn = {
  id: string;
  kind: Kind;
  x: number;
  y: number;
  zoneId: string;
};

export type ArenaDef = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  triggerX: number;
  waves: Kind[][];
  doors: { x: number; y: number; w: number; h: number }[];
  grants?: string[];
  clearMsg?: string;
  needSwitch?: string;
};

export type Zone = {
  id: string;
  name: string;
  floor: number;
  scene: number;
  biome: Biome;
  x: number;
  y: number;
  w: number;
  h: number;
  goal: string;
  openSky?: boolean;
  flow: "down" | "up" | "east" | "west" | "hub";
  arenaId?: string;
};

export type Cavity = {
  x: number;
  y: number;
  w: number;
  h: number;
  biome: Biome;
  openSky?: boolean;
};

export type WorldMetrics = {
  dockSpawn: Point;
  liftBottomY: number;
  liftTopY: number;
  liftExitX: number;
  bypassX: number;
  sphinxStartX: number;
  sphinxTriggerX: number;
  sphinxEndX: number;
  sphinxFloorY: number;
  roostSphinx: Point;
  venomStartY: number;
  venomTopY: number;
  shaftLeftX: number;
  shaftWidth: number;
  duoRhino: Point;
  gatesPierX1: number;
  gatesPierX2: number;
  gatesFloorY: number;
  abyssTriggerX: number;
  abyssStartY: number;
  abyssTopY: number;
  abyssLeftX: number;
  abyssRightX: number;
  abyssSoarX: number;
  abyssSoarY: number;
};

export const TILE = 40;
export const COLS = 260; // 10,400 px wide
export const ROWS = 460; // 18,400 px tall
export const WORLD_W = COLS * TILE;
export const WORLD_H = ROWS * TILE;
export const SEA_Y = 560;

export function depthAtY(y: number): number {
  if (y <= SEA_Y + 40) return 0;
  const t = Math.max(0, Math.min(1, (y - SEA_Y) / (17200 - SEA_Y)));
  return -Math.round(t * 950);
}

export type WorldData = {
  zones: Zone[];
  zoneById: Record<string, Zone>;
  cavities: Cavity[];
  solids: Solid[];
  platforms: Platform[];
  hazards: Hazard[];
  items: Item[];
  signs: Signpost[];
  landmarks: Landmark[];
  enemies: EnemySpawn[];
  arenas: ArenaDef[];
  arenaById: Record<string, ArenaDef>;
  cells: { zone: Zone; item: Item }[];
  metrics: WorldMetrics;
};

const BIOME_LIST: Biome[] = [
  "dock",
  "crimson",
  "beast",
  "starvation",
  "blazing",
  "mirror",
  "freezing",
  "newkama",
  "eternal",
  "alert",
  "gates",
];
const BIOME_IDX = new Map<Biome, number>(BIOME_LIST.map((b, i) => [b, i]));

function buildWorld(): WorldData {
  // 100% solid Impel Down underwater rock grid carved into handcrafted Hollow Knight / Silksong rooms!
  // ZERO staggeredShaft spam — every single room & shaft is uniquely authored for horizontal + vertical flow!
  const solidGrid = new Uint8Array(COLS * ROWS);
  solidGrid.fill(1);
  const biomeGrid = new Uint8Array(COLS * ROWS);

  for (let r = 0; r < ROWS; r++) {
    const y = r * TILE;
    for (let c = 0; c < COLS; c++) {
      const x = c * TILE;
      let b: Biome = "crimson";
      if (x >= 6800 && y < 16400) {
        b = y < 720 ? "gates" : "alert";
      } else if (y < 720 && x < 1400) {
        b = "dock";
      } else if (y < 2320) {
        b = "crimson";
      } else if (y < 5840) {
        b = "beast";
      } else if (y < 8800) {
        b = "starvation";
      } else if (y < 11800) {
        b = x >= 4880 ? "mirror" : "blazing";
      } else if (y < 14300) {
        b = "freezing";
      } else if (y < 15800 && x < 2600) {
        b = "newkama";
      } else {
        b = "eternal";
      }
      biomeGrid[r * COLS + c] = BIOME_IDX.get(b)!;
    }
  }

  const zones: Zone[] = [];
  const cavities: Cavity[] = [];
  const specialSolids: Solid[] = [];
  const platforms: Platform[] = [];
  const hazards: Hazard[] = [];
  const items: Item[] = [];
  const signs: Signpost[] = [];
  const landmarks: Landmark[] = [];
  const enemies: EnemySpawn[] = [];
  const arenas: ArenaDef[] = [];
  let enemySeq = 0;

  function carve(x: number, y: number, w: number, h: number, biome: Biome, openSky = false) {
    cavities.push({ x, y, w, h, biome, openSky });
    const c1 = Math.max(2, Math.floor(x / TILE));
    const c2 = Math.min(COLS - 2, Math.ceil((x + w) / TILE));
    const r1 = Math.max(openSky ? 0 : 2, Math.floor(y / TILE));
    const r2 = Math.min(ROWS - 3, Math.ceil((y + h) / TILE));
    const bi = BIOME_IDX.get(biome)!;
    for (let r = r1; r < r2; r++) {
      for (let c = c1; c < c2; c++) {
        solidGrid[r * COLS + c] = 0;
        biomeGrid[r * COLS + c] = bi;
      }
    }
    for (let r = Math.max(0, r1 - 2); r < Math.min(ROWS, r2 + 2); r++) {
      for (let c = Math.max(0, c1 - 2); c < Math.min(COLS, c2 + 2); c++) {
        if (solidGrid[r * COLS + c] === 1) biomeGrid[r * COLS + c] = bi;
      }
    }
  }

  function fill(x: number, y: number, w: number, h: number, biome: Biome) {
    const c1 = Math.max(0, Math.floor(x / TILE));
    const c2 = Math.min(COLS, Math.ceil((x + w) / TILE));
    const r1 = Math.max(0, Math.floor(y / TILE));
    const r2 = Math.min(ROWS, Math.ceil((y + h) / TILE));
    const bi = BIOME_IDX.get(biome)!;
    for (let r = r1; r < r2; r++) {
      for (let c = c1; c < c2; c++) {
        solidGrid[r * COLS + c] = 1;
        biomeGrid[r * COLS + c] = bi;
      }
    }
  }

  function addZone(z: Zone) {
    zones.push(z);
    carve(z.x, z.y, z.w, z.h, z.biome, z.openSky);
    return z;
  }

  function gate(x: number, y: number, w: number, h: number, biome: Biome, extra: Partial<Solid>) {
    specialSolids.push({ x, y, w, h, biome, ...extra });
  }

  function plat(
    x: number,
    y: number,
    w: number,
    kind: Platform["kind"] = "ledge",
    extra: Partial<Platform> = {},
  ) {
    platforms.push({
      x,
      y,
      w,
      h: kind === "lift" ? 36 : kind === "rail" ? 20 : 28,
      kind,
      ...extra,
    });
  }

  function pit(x: number, y: number, w: number, type: "spikes" | "lava" | "ice-pit" | "abyss", h = 44) {
    hazards.push({ x, y, w, h, type });
  }
  function haz(
    x: number,
    y: number,
    type:
      | "vent"
      | "laser"
      | "icicle"
      | "ring"
      | "orb"
      | "updraft"
      | "soar"
      | "boulder"
      | "saw"
      | "retract"
      | "wingmould"
      | "spring",
    h = 135,
    extra: number | Partial<Hazard> = {},
  ) {
    const opts: Partial<Hazard> = typeof extra === "number" ? { w: extra } : extra;
    hazards.push({ x, y, h, type, ...opts });
  }
  function saw(x: number, y: number, x2: number, y2: number, period = 3.2, r = 30, phaseOffset = 0) {
    hazards.push({ x, y, x2, y2, period, r, phaseOffset, h: r * 2, type: "saw" });
  }
  function retract(x: number, y: number, w: number, period = 2.8, phaseOffset = 0) {
    hazards.push({ x, y, w, h: 28, period, phaseOffset, type: "retract" });
  }
  function wingmould(x: number, y: number, x2?: number, y2?: number, period = 3.4, phaseOffset = 0) {
    hazards.push({
      x,
      y,
      h: 44,
      type: "wingmould",
      ...(x2 !== undefined ? { x2, y2: y2 ?? y, period, phaseOffset } : {}),
    });
  }
  function spring(x: number, y: number, vy = -1140, vx = 0) {
    hazards.push({ x, y, w: 68, h: 28, vy, vx, type: "spring" });
  }
  function item(type: Item["type"], id: string, x: number, y: number, label = id, need: string[] = []) {
    items.push({ type, id, label, x, y, need });
  }
  function cell(n: string | number, x: number, y: number) {
    item("cell", "cell" + n, x, y, "Den Den Mushi");
  }
  function sign(x: number, y: number, text: string, optional = false) {
    signs.push({ x, y, text, optional });
  }
  function foe(zoneId: string, kind: Kind, x: number, y: number) {
    enemies.push({ id: `e${++enemySeq}`, kind, x, y, zoneId });
  }
  function landmark(
    kind: LandmarkKind,
    x: number,
    y: number,
    w: number,
    h: number,
    biome: Biome,
    extra: Partial<Landmark> = {},
  ) {
    landmarks.push({
      kind,
      x,
      y,
      w,
      h,
      biome,
      layer: extra.layer ?? "mid",
      ...extra,
    });
  }

  // ============================================================================
  // ACT I · LEVEL 1: CRIMSON HELL (y = 0 .. 2,200 · 0m → −120m)
  // Signature Toys: Pneumatic Spring Bumpers, Retracting Thorn Floors, Horizontal
  // Stone Ferries & Express Rail Momentum Launches (Forgiving Exploration!)
  // ============================================================================
  // 01. Infiltration Dock (Grand Calm Belt stone harbor pier entering Impel Down sea-gate)
  addZone({
    id: "dock",
    name: "Infiltration Dock",
    floor: 1,
    scene: 0,
    biome: "dock",
    x: 120,
    y: 0,
    w: 1400,
    h: 560,
    goal: "Follow Ace’s Vivre Card east into Impel Down",
    openSky: true,
    flow: "east",
  });
  fill(1160, 0, 360, 120, "crimson");
  plat(700, 440, 180, "ledge", { style: "archBridge" });
  // The high line over the guard rehearses the gaps before the thorn gorge.
  plat(1040, 400, 210, "ledge", { style: "cantilever" });
  plat(1420, 425, 245, "rail", { biome: "dock" });
  item("crate", "crate1", 460, 560, "Strike");
  item("crate", "crate2", 550, 560, "Strike");
  foe("dock", "guard", 980, 560);
  sign(1360, 492, "Impel Down · Level 1 →");

  // 02. Anchorworks Hub (Grand vaulted atrium + Spring-Cushioned Foundry Descent!)
  addZone({
    id: "hub",
    name: "Anchorworks Hub",
    floor: 1,
    scene: 1,
    biome: "crimson",
    x: 1520,
    y: 80,
    w: 1400,
    h: 640,
    goal: "Climb east to Cell Block 1-A or drop into The Crimson Watch",
    flow: "down",
  });
  fill(1520, 560, 160, 160, "crimson");
  fill(1680, 640, 120, 80, "crimson");
  cell(1, 2400, 720);
  // Open drop lane on east side (2040..2240) + unobstructed return springs on west side!
  carve(1840, 720, 400, 1000, "crimson");
  plat(1860, 1020, 180, "ledge", { style: "cantilever", biome: "crimson" });
  spring(1990, 1020, -1640, 180); // Clear drop on east, launches cleanly up & lands on Anchorworks Hub (y=720)!
  // Once below the shaft a missed ferry should restart here, within sight
  // of the first thorns, without replaying the descent from Anchorworks.
  plat(2020, 1400, 200, "rest", { biome: "crimson" });
  spring(2160, 1400, -1620, -160); // Clear east of 2040 -> arcs cleanly onto mid-balcony (1020)!
  sign(2040, 652, "↓ Hold Down past springs");
  carve(2640, 80, 280, 480, "crimson");
  spring(2790, 720, -1240, 220); // Effortless spring vault straight up to Cell Block 1-A (y=560)!
  sign(2760, 548, "Cell Block 1-A ↗", true);

  // 03. Cell Block 1-A (Express Rail Momentum Launch Gallery!)
  addZone({
    id: "block",
    name: "Cell Block 1-A",
    floor: 1,
    scene: 1,
    biome: "crimson",
    x: 2920,
    y: 40,
    w: 1320,
    h: 520,
    goal: "Rescue Buggy and break the cracked eastern wall",
    flow: "east",
  });
  foe("block", "shield", 3260, 560);
  foe("block", "bat", 3520, 380);
  item("ally", "Buggy", 3680, 560);
  gate(3920, 420, 52, 140, "crimson", { breakBy: "wall", id: "wallmeat1", label: "Cracked Wall" });
  item("stat", "meat1", 4080, 560, "Hidden Meat", ["wallmeat1"]);
  // Sweeping Express Rail Launch Shortcut to Armory Bridge (unobstructed spring returns!)
  carve(4240, 160, 620, 400, "crimson");
  carve(4460, 560, 400, 960, "crimson");
  gate(4228, 160, 52, 400, "crimson", { openWhen: ["gate:armory"], label: "Express Rail Gate" });
  plat(4280, 540, 320, "rail", { unlock: "gate:armory" });
  spring(4540, 1520, -1820, 160); // Clear west of 4640 -> launches cleanly onto mid-balcony (1020)!
  plat(4640, 1020, 200, "ledge", { style: "cantilever", biome: "crimson" });
  spring(4740, 1020, -1780, -180); // Clear east of 4600 -> arcs cleanly onto Express Rail (540)!

  // 04. The Crimson Watch (2,800px Sweeping Horizontal Thorn Gorge — Springs, Retracting Thorns & Moving Ferry!)
  addZone({
    id: "watch",
    name: "The Crimson Watch",
    floor: 1,
    scene: 1,
    biome: "crimson",
    x: 1520,
    y: 1240,
    w: 2800,
    h: 920,
    goal: "Ride the ferry east or bounce off the violet orb",
    flow: "east",
  });
  fill(1520, 1720, 720, 440, "crimson");
  pit(2240, 2116, 1320, "spikes");
  // Beat 1: Retracting thorn runway + optional Void Orb high-pogo route!
  plat(2270, 1780, 300, "ledge", { style: "archBridge" });
  retract(2330, 1754, 80, 2.8, 0);
  sign(2080, 1652, "↓ + Strike · Bounce");
  haz(2580, 1690, "orb", 44);
  // Beat 2: Smooth Horizontal Moving Ferry gliding across the central chasm!
  plat(2670, 1840, 200, "ledge", {
    style: "truss",
    motionX: { base: 2670, range: 54, period: 3.6 },
  });
  // Beat 3: Serene Sanctuary Breather Altar + optional Spring Haki balcony!
  plat(2950, 1870, 165, "rest");
  spring(3055, 1870, -1340, 180); // Clear west of 3160 -> arcs cleanly onto Haki balcony (1655)!
  plat(3160, 1655, 180, "ledge", { style: "outcrop" });
  item("stat", "haki1", 3250, 1655, "Haki Fragment");
  // Beat 4: Express Rail Turbo-Launch over crumbling arch straight to East Terrace!
  plat(3260, 1910, 230, "rail");
  haz(3560, 1810, "orb", 44);
  plat(3540, 1920, 210, "crumble");
  // Level 1 ↔ Level 2 Shortcut Hatch (`Short12`)
  fill(3560, 2120, 40, 40, "crimson");
  carve(3600, 2120, 240, 160, "crimson");
  gate(3600, 2120, 240, 48, "crimson", { openWhen: ["Short12"], label: "Shortcut Hatch (Level 2)" });
  // East terrace & unobstructed Pneumatic Spring-Vault straight up onto Armory Bridge (y=1520)!
  fill(3840, 1920, 480, 240, "crimson");
  carve(3960, 920, 400, 1000, "crimson");
  spring(4120, 1920, -1660, 220); // Unobstructed shaft -> rockets cleanly onto Armory Bridge (1520)!

  // 05. Armory Bridge (Spacious 600px-tall fortified bridge)
  addZone({
    id: "armory",
    name: "Armory Bridge",
    floor: 1,
    scene: 1,
    biome: "crimson",
    x: 4320,
    y: 920,
    w: 880,
    h: 600,
    goal: "Rest at Safe Cell #1B before Blugori Alpha",
    flow: "east",
  });
  cell("1B", 4680, 1520);
  foe("armory", "shield", 4940, 1520);
  sign(5080, 1452, "Blugori Alpha →");

  // 06. Blugori Alpha Arena
  addZone({
    id: "alpha",
    name: "Blugori Alpha Arena",
    floor: 1,
    scene: 1,
    biome: "crimson",
    x: 5200,
    y: 920,
    w: 960,
    h: 600,
    goal: "Defeat Blugori Alpha for the Warden Key & Rubber Dash",
    flow: "east",
    arenaId: "alpha",
  });
  plat(5300, 1395, 170, "ledge", { style: "cantilever" });
  plat(5860, 1395, 170, "ledge", { style: "cantilever" });
  gate(6110, 920, 52, 600, "crimson", { openWhen: ["Key"], label: "Warden Key Door" });
  arenas.push({
    id: "alpha",
    x: 5220,
    y: 920,
    w: 880,
    h: 600,
    triggerX: 5420,
    waves: [["alpha"]],
    doors: [{ x: 5200, y: 920, w: 32, h: 600 }],
    grants: ["Key", "Dash"],
    clearMsg: "Warden Key & Rubber Dash unlocked!",
  });

  // 07. Warden's Crossing (Dash showcase chasm + 1,400px plunge to Level 2!)
  addZone({
    id: "gap",
    name: "Warden’s Crossing",
    floor: 1,
    scene: 1,
    biome: "crimson",
    x: 6160,
    y: 920,
    w: 1000,
    h: 800,
    goal: "Jump + Dash east across the chasm, then plunge straight down to Level 2!",
    flow: "down",
  });
  fill(6160, 1520, 240, 200, "crimson");
  pit(6400, 1676, 240, "spikes");
  fill(6640, 1520, 160, 200, "crimson");
  sign(6300, 1452, "Jump, then dash →");
  sign(6720, 1452, "↓ PLUNGE · LEVEL 2");
  carve(6800, 1520, 360, 1400, "beast");

  // ============================================================================
  // ACT I · LEVEL 2: WILD BEAST HELL (y = 2,240 .. 5,720 · −150m → −270m)
  // Signature Toys: Horizontal Moving Timber Ferries, Invincible Wingmoulds,
  // Low-Ceiling Dash Tunnels & HIGH-INTENSITY Sphinx Crumbling Bridge Chase!
  // ============================================================================
  // 08. Drop-In Kennels
  addZone({
    id: "kennels",
    name: "Drop-In Kennels",
    floor: 2,
    scene: 2,
    biome: "beast",
    x: 5640,
    y: 2440,
    w: 1520,
    h: 680,
    goal: "Dash west across the kennel pit to Beastmaster Hub",
    flow: "west",
  });
  fill(6400, 2920, 760, 200, "beast");
  pit(6160, 3076, 240, "spikes");
  wingmould(6280, 2860); // Optional mid-chasm Wingmould pogo introduction (safe!)
  fill(5640, 2920, 520, 200, "beast");
  foe("kennels", "wolf", 6620, 2920);
  sign(6520, 2852, "← Dash or ↓ + Strike");

  // 09. Beastmaster Hub
  addZone({
    id: "beast",
    name: "Beastmaster Hub",
    floor: 2,
    scene: 2,
    biome: "beast",
    x: 4080,
    y: 2440,
    w: 1560,
    h: 600,
    goal: "Vault west to Holding Pens or ride the timber gondola into Shattered Aviary",
    flow: "down",
  });
  cell(2, 4960, 3040);
  spring(4480, 3040, -1380, -200); // Launches cleanly onto Holding Pens ledge (2820) & into Holding Pens (2760)!
  plat(4220, 2820, 160, "ledge", { style: "outcrop" });
  sign(4300, 2738, "↖ Holding Pens", true);
  sign(4220, 2972, "↓ Drop · Shattered Aviary");
  // Clean open Beast-Well drop + Horizontal Timber Gondola & Spring Return (NO staggeredShaft!)
  carve(4080, 3040, 400, 720, "beast");
  plat(4120, 3440, 180, "ledge", {
    style: "archBridge",
    motion: { base: 3420, range: 170, period: 4.4 },
    biome: "beast",
  });

  // 10. Holding Pens (with Level 1 Shortcut Spring Lift!)
  addZone({
    id: "pens",
    name: "Holding Pens",
    floor: 2,
    scene: 2,
    biome: "beast",
    x: 2600,
    y: 2240,
    w: 1480,
    h: 520,
    goal: "Rescue Mr. 3 and unlock the spring-lift shortcut back to Level 1",
    flow: "west",
  });
  carve(3960, 2240, 200, 560, "beast");
  foe("pens", "shield", 3420, 2760);
  foe("pens", "wolf", 3200, 2760);
  item("ally", "Mr. 3", 3000, 2760);
  item("switch", "Short12", 3720, 2760, "Level 1 Shortcut Lever");
  // Pneumatic return spring placed slightly west of center drop (3720) so drops land safely & stepping onto 3630 launches UP through Short12!
  spring(3630, 2760, -2040, 80);
  gate(2840, 2620, 52, 140, "beast", { breakBy: "wall", id: "wallhaki2", label: "Cracked Wall" });
  item("stat", "haki2", 2715, 2760, "Haki Fragment", ["wallhaki2"]);

  // 11. Shattered Aviary (2,640px Horizontal Wingmould & Moving Ferry Cavern!)
  addZone({
    id: "aviary",
    name: "Shattered Aviary",
    floor: 2,
    scene: 2,
    biome: "beast",
    x: 1840,
    y: 3320,
    w: 2640,
    h: 1080,
    goal: "Cross the ferries & Wingmoulds for Wall Climb, then wall-kick down to Sphinx Roost",
    flow: "down",
  });
  fill(3520, 3760, 960, 160, "beast");
  // Wide horizontal chasm crossed by Moving Timber Ferry + Wingmould pogo shortcut!
  plat(3100, 3840, 175, "ledge", {
    style: "archBridge",
    motionX: { base: 3120, range: 140, period: 3.8 },
  });
  wingmould(3260, 3700, 3440, 3700, 3.2);
  foe("aviary", "bat", 3060, 3650);
  fill(2360, 3920, 680, 160, "beast");
  item("chest", "Climb", 2680, 3920, "Wall Climb");
  // Optional high Hidden Meat reached by Wingmould pogo-chain + Wall-Kick!
  wingmould(2360, 3760);
  plat(2040, 3665, 195, "ledge", { style: "outcrop" });
  item("stat", "meat2", 2135, 3665, "Hidden Meat");
  // Clean open west drop + full-power Spring return (4400 -> 3920 Wall Climb terrace!)
  spring(2180, 4400, -1860, 160);
  plat(2480, 4240, 220, "ledge", {
    style: "outcrop",
    motionX: { base: 2920, range: 260, period: 4.5 },
  });
  retract(3360, 4374, 180, 2.6, 0.4);
  gate(4040, 3920, 52, 480, "beast", { openWhen: ["Climb"], label: "Wall Climb Gate" });
  sign(3880, 4332, "East · Sphinx Roost →");

  // 12. Sphinx Roost
  addZone({
    id: "roost",
    name: "Sphinx Roost",
    floor: 2,
    scene: 2,
    biome: "beast",
    x: 4480,
    y: 3960,
    w: 1200,
    h: 680,
    goal: "Rest here, then drop east and run west",
    flow: "down",
  });
  carve(4360, 3960, 200, 440, "beast");
  fill(4480, 4400, 200, 240, "beast");
  fill(4680, 4520, 160, 120, "beast");
  cell("2B", 4980, 4640);
  sign(5280, 4572, "↓ Drop · Sphinx Chase");
  carve(5320, 4640, 360, 760, "beast");

  // 13. The Crumbling Bridge (HIGH-INTENSITY 4,680px HORIZONTAL CHASE — Path of Pain / Silksong Sprint!)
  addZone({
    id: "bridge",
    name: "The Crumbling Bridge",
    floor: 2,
    scene: 2,
    biome: "beast",
    x: 1000,
    y: 4920,
    w: 4680,
    h: 800,
    goal: "Run west · Dash under the arch, then bounce off the wings",
    flow: "west",
  });
  fill(5240, 5400, 440, 320, "beast");
  pit(1520, 5676, 3720, "spikes");
  // Beat 1: Crumbling viaduct + Low-Ceiling Horizontal Dash Tunnel!
  plat(4920, 5360, 220, "crumble");
  fill(4540, 4920, 300, 280, "beast"); // Low carved rock arch (y=5200 ceiling -> 160px tight horizontal dash tunnel!)
  plat(4480, 5360, 360, "ledge", { style: "archBridge" });
  retract(4610, 5334, 98, 2.2, 0);
  // Beat 2: Clear the saw, then pogo onto the first sanctuary.
  plat(4220, 5360, 200, "crumble");
  saw(4080, 5260, 4340, 5260, 2.4, 28);
  wingmould(3980, 5240);
  plat(3680, 5380, 240, "rest"); // Chase Breather #1!
  // Beat 3: Wingmould into a Void Orb.
  // A clean pogo chain skips the lower deck. It breaks after one landing.
  wingmould(3460, 5260);
  haz(3210, 5220, "orb", 44);
  plat(3280, 5440, 150, "crumble");
  plat(2760, 5380, 250, "rest"); // Chase Breather #2!
  // Beat 4: Spring Launch over Patrolling Saw -> Express Rail Turbo-Sprint straight into Level 3 Plunge!
  plat(2420, 5340, 200, "crumble");
  spring(2490, 5340, -1280, -440);
  saw(2200, 5220, 2200, 5440, 2.0, 28);
  plat(1620, 5380, 360, "rail"); // Turbo Express Rail straight off the edge into Level 3!
  fill(1360, 5400, 160, 320, "beast");
  sign(1440, 5332, "↓ PLUNGE · LEVEL 3");
  carve(1000, 5400, 360, 1560, "starvation");

  // ============================================================================
  // ACT I · LEVEL 3: STARVATION HELL (y = 5,840 .. 8,400 · −290m → −420m)
  // Signature Toys: WHITE PALACE / COGWORK CORE SAWBLADE TRACKS, MOVING FERRIES,
  // LOW-CEILING DASH TUNNELS & HORIZONTAL CLAWLINE UNLOCK (ZERO staggeredShaft!!)
  // ============================================================================
  // 15. Sun-Baked Cells
  addZone({
    id: "baked",
    name: "Sun-Baked Cells",
    floor: 3,
    scene: 3,
    biome: "starvation",
    x: 1000,
    y: 6400,
    w: 1240,
    h: 560,
    goal: "Free Bon Clay and enter the West Cogwork Gallery",
    flow: "west",
  });
  foe("baked", "guard", 1900, 6960);
  item("ally", "Bon Clay", 1600, 6960);
  carve(1160, 6560, 200, 400, "starvation");
  gate(1320, 6820, 52, 140, "starvation", { breakBy: "wall", id: "wallarm1", label: "Cracked Wall" });
  item("stat", "arm1", 1230, 6960, "Armament Infusion", ["wallarm1"]);

  // 16. West Cogwork Gallery (Wide 1,000px × 1,120px Horizontal Sawblade & Moving Ferry Switchback — NO zig-zag spam!)
  addZone({
    id: "west",
    name: "West Cogwork Gallery",
    floor: 3,
    scene: 3,
    biome: "starvation",
    x: 80,
    y: 5840,
    w: 920,
    h: 1120,
    goal: "Weave the Cogwork Sawblades & Moving Ferries to flip the West Override",
    flow: "up",
  });
  // Lower Horizontal Sawblade Runway (1000 → 160, floor at y=6960): jump/pogo patrolling saws & spring up!
  saw(780, 6920, 540, 6920, 2.8, 28);
  retract(360, 6934, 140, 2.6, 0.3);
  spring(160, 6960, -1660, 180); // Clear west of 240 -> launches cleanly onto Mid-Gallery (y=6560)!
  // Choose the ferry above the low saw or pogo it. Keep the deck clear of both spring balconies.
  plat(240, 6560, 170, "ledge", { style: "truss", biome: "starvation" });
  plat(616, 6800, 170, "ledge", {
    style: "truss",
    motionX: { base: 616, range: 108, period: 3.8 },
    biome: "starvation",
  });
  saw(682, 6400, 682, 6630, 2.6, 26);
  // Spring perched cleanly WEST of the Upper Override Balcony (x:660..1000) so there is ZERO head-bonk!
  plat(460, 6540, 160, "ledge", { style: "truss", biome: "starvation" });
  spring(540, 6540, -1620, 220); // Open sky at x=540 -> rockets straight onto West Override Sanctuary (660..1000, y=6160)!
  // Upper West Override Balcony (x: 660..1000, y=6160) + Express Rail Return Duct to Dustbowl!
  plat(660, 6160, 340, "rest");
  item("switch", "West", 840, 6160, "West Override");
  carve(1000, 5840, 1760, 320, "starvation");
  carve(2440, 6160, 320, 240, "starvation");
  gate(1000, 5840, 52, 320, "starvation", { openWhen: ["West"], label: "West Duct Gate" });
  plat(1120, 6140, 520, "rail"); // Turbo Express Rail straight back to Dustbowl Hub!

  // 14. Dustbowl Hub
  addZone({
    id: "dust",
    name: "Dustbowl Hub",
    floor: 3,
    scene: 3,
    biome: "starvation",
    x: 2240,
    y: 6360,
    w: 1480,
    h: 600,
    goal: "Flip both West & East Overrides to blast open the Center Pit!",
    flow: "down",
  });
  cell(3, 2560, 6960);
  sign(2980, 6892, "↓ Center Pit · Minotaurus");
  carve(2800, 6960, 360, 840, "starvation");
  gate(2800, 6960, 360, 64, "starvation", { openWhen: ["West", "East"], label: "Blast Door (West + East)" });

  // 17. Lockdown Cell-Block
  addZone({
    id: "lock",
    name: "Lockdown Cell-Block",
    floor: 3,
    scene: 3,
    biome: "starvation",
    x: 3720,
    y: 6400,
    w: 1120,
    h: 560,
    goal: "Clear three waves to claim Zoan and enter the East Cogwork Gauntlet",
    flow: "east",
    arenaId: "lock",
  });
  plat(3880, 6825, 180, "ledge", { style: "cantilever" });
  plat(4440, 6825, 180, "ledge", { style: "cantilever" });
  item("chest", "Zoan", 4560, 6960, "Zoan", ["clear:lock"]);
  gate(4788, 6400, 52, 560, "starvation", { openWhen: ["clear:lock"], label: "Lockdown Gate" });
  arenas.push({
    id: "lock",
    x: 3740,
    y: 6400,
    w: 1020,
    h: 560,
    triggerX: 3980,
    waves: [
      ["guard", "guard"],
      ["shield", "bat", "bat"],
      ["axe", "wolf", "white"],
    ],
    doors: [{ x: 3720, y: 6400, w: 32, h: 560 }],
    clearMsg: "Lockdown cleared · East Cogwork Gauntlet open!",
  });

  // 18. East Cogwork Gauntlet (WIDE 1,640px × 1,120px Sawblade + Wingmould + HORIZONTAL CLAWLINE UNLOCK!)
  addZone({
    id: "east",
    name: "East Cogwork Gauntlet",
    floor: 3,
    scene: 3,
    biome: "starvation",
    x: 4840,
    y: 5840,
    w: 1640,
    h: 1120,
    goal: "Find Clawline on the east terrace, then follow the rings west",
    flow: "up",
  });
  // Lower Horizontal Cogwork Run (4840 → 6400, y=6960): retracting spikes + sawblade pogo + moving ferry!
  pit(5160, 6916, 860, "spikes");
  plat(5180, 6840, 180, "ledge", { style: "truss" });
  retract(5210, 6814, 110, 2.6, 0);
  saw(5440, 6760, 5660, 6760, 2.5, 28); // Pogoable patrolling horizontal saw!
  wingmould(5550, 6670);
  plat(5720, 6820, 165, "ledge", {
    style: "truss",
    motionX: { base: 5790, range: 95, period: 3.4 },
  });
  fill(6020, 6840, 460, 120, "starvation");
  // Unobstructed Spring-launch up East Tower to the HORIZONTAL CLAWLINE CHEST!
  spring(6360, 6840, -1640, -200); // Open sky east of 6240 -> arcs cleanly onto Mid-Balcony (5980..6240, y=6460)!
  plat(5980, 6460, 260, "ledge", { style: "truss", biome: "starvation" });
  spring(6010, 6460, -1480, 200); // Open sky west of 6080 -> rockets cleanly onto Clawline Chest Sanctuary (6080..6440, y=6160)!
  plat(6080, 6160, 360, "rest", { biome: "starvation" });
  item("chest", "Stretch", 6280, 6160, "Clawline");
  sign(6050, 6048, "← Clawline again at each lock");
  // SAFE HORIZONTAL CLAWLINE TEACHING GALLERY (6060 → 4840, y=6100): 3 gleaming rings straight to East Override!
  haz(5860, 6110, "ring", 44);
  haz(5580, 6110, "ring", 44);
  wingmould(5320, 6110);
  plat(4840, 6160, 360, "rest");
  item("switch", "East", 5000, 6160, "East Override");
  // Optional high Hidden Meat reached by Wingmould pogo!
  plat(5480, 5990, 190, "ledge", { style: "cantilever" });
  item("stat", "meat3", 5575, 5990, "Hidden Meat");
  // Express Rail Overhead Return Duct straight back into Dustbowl Hub!
  carve(3200, 5840, 1640, 320, "starvation");
  carve(3200, 6160, 320, 240, "starvation");
  gate(4788, 5840, 52, 320, "starvation", { openWhen: ["East"], label: "East Duct Gate" });
  plat(4120, 6140, 520, "rail");

  // 19. Minotaurus Pit
  addZone({
    id: "pit",
    name: "Minotaurus Pit",
    floor: 3,
    scene: 3,
    biome: "starvation",
    x: 2360,
    y: 7800,
    w: 1240,
    h: 600,
    goal: "Defeat Minotaurus for Aerial Dive, then smash the cracked center floor!",
    flow: "down",
    arenaId: "pit",
  });
  plat(2460, 8260, 180, "ledge", { style: "cantilever" });
  plat(3320, 8260, 180, "ledge", { style: "cantilever" });
  carve(2800, 8400, 360, 840, "blazing");
  gate(2800, 8400, 360, 64, "starvation", {
    breakBy: "smash",
    id: "smash:pit",
    label: "Cracked Floor · Dive Smash ↓",
  });
  arenas.push({
    id: "pit",
    x: 2380,
    y: 7800,
    w: 1200,
    h: 600,
    triggerX: 2800,
    waves: [["bull"]],
    doors: [],
    grants: ["Dive"],
    clearMsg: "Aerial Dive unlocked! Jump & press Down + Cast on the cracked floor!",
  });

  // ============================================================================
  // ACT I · LEVEL 4: BLAZING HELL (y = 9,240 .. 11,480 · −440m → −580m)
  // Signature Toys: Deep Docks Lava Clawline Relays, Horizontal Lava Ferries &
  // Path-of-Pain Prism-Laser Low-Ceiling Dash Labyrinth!
  // ============================================================================
  // 20. Magma Hub
  addZone({
    id: "magma",
    name: "Magma Hub",
    floor: 4,
    scene: 4,
    biome: "blazing",
    x: 2240,
    y: 9240,
    w: 1480,
    h: 600,
    goal: "Explore east to Warden’s Armory for Double Jump, then plunge into the Cauldron!",
    flow: "down",
  });
  cell(4, 2600, 9840);
  sign(2980, 9772, "↓ Boiling Cauldron · Magellan");
  carve(2800, 9840, 360, 1000, "blazing");
  gate(2800, 9840, 360, 64, "blazing", { openWhen: ["Double"], label: "Cauldron Chute (Double Jump)" });

  // 21. Searing Block (Horizontal Lava Clawline + Moving Ferry + Thermal Chimney Shortcut `Short45`!)
  addZone({
    id: "sear",
    name: "Searing Block",
    floor: 4,
    scene: 4,
    biome: "blazing",
    x: 840,
    y: 9520,
    w: 1400,
    h: 760,
    goal: "Clawline & ride the lava ferry west to rescue Inazuma",
    flow: "west",
  });
  carve(2120, 9320, 240, 520, "blazing");
  fill(2000, 9960, 240, 320, "blazing");
  pit(1480, 10236, 520, "lava");
  // Sweeping horizontal lava crossing: Clawline Ring + Horizontal Moving Lava Ferry + Saw!
  haz(1840, 9910, "ring", 44);
  plat(1520, 10080, 175, "ledge", {
    style: "truss",
    motionX: { base: 1620, range: 110, period: 3.6 },
  });
  saw(1560, 9880, 1560, 10040, 2.4, 26);
  haz(1380, 9960, "ring", 44);
  fill(840, 10160, 400, 120, "blazing");
  // Level 4 ↔ Level 5 Thermal Updraft Shortcut (NO staggeredShaft!)
  carve(1240, 10160, 240, 1880, "freezing");
  gate(1240, 10160, 240, 48, "blazing", { openWhen: ["Short45"], label: "Thermal Shortcut (Level 5)" });
  haz(1360, 12020, "updraft", 1560, 160);
  foe("sear", "guard", 2060, 9960);
  foe("sear", "shield", 1160, 10160);
  item("ally", "Inazuma", 1090, 10160);
  gate(1000, 10020, 52, 140, "blazing", { breakBy: "wall", id: "wallhaki4", label: "Cracked Wall" });
  item("stat", "haki4", 920, 10160, "Haki Fragment", ["wallhaki4"]);

  // 22. Warden's Armory (Deep Docks Horizontal Clawline & Furnace Spring Foundry!)
  addZone({
    id: "forge",
    name: "Warden’s Armory",
    floor: 4,
    scene: 4,
    biome: "blazing",
    x: 3720,
    y: 9520,
    w: 1200,
    h: 760,
    goal: "Clawline across the foundry forge to claim Double Jump",
    flow: "east",
  });
  carve(3600, 9320, 240, 520, "blazing");
  fill(3720, 9960, 240, 320, "blazing");
  pit(3960, 10236, 360, "lava");
  haz(4090, 9910, "ring", 44);
  wingmould(4260, 9950);
  fill(4320, 10160, 600, 120, "blazing");
  retract(4380, 10134, 110, 2.5, 0.2);
  item("chest", "Double", 4580, 10160, "Double Jump");
  spring(4835, 10160, -1380, -170); // Clear east of 4800 -> arcs cleanly onto Hidden Meat ledge (4620..4800, y=9920)!
  plat(4620, 9920, 180, "ledge", { style: "truss" });
  item("stat", "meat4", 4710, 9920, "Hidden Meat");
  gate(4868, 9640, 52, 520, "mirror", { openWhen: ["Double"], label: "Double Jump Gate" });

  // 23. Light-Light Labyrinth (OPTIONAL PATH-OF-PAIN HORIZONTAL PRISM & CLAWLINE GAUNTLET!)
  addZone({
    id: "lab",
    name: "Light-Light Labyrinth",
    floor: 4,
    scene: 4,
    biome: "mirror",
    x: 4920,
    y: 9520,
    w: 1600,
    h: 760,
    goal: "Optional Gauntlet · Thread the Prism Lasers, Sawblades & Horizontal Clawline Relays for Light!",
    flow: "east",
  });
  fill(4920, 10160, 180, 120, "mirror");
  pit(5100, 10236, 1140, "lava");
  // Low-ceiling horizontal dash & laser corridor -> Clawline Ring -> Wingmould -> Sawblade Pogo -> Ring!
  fill(5160, 9520, 360, 360, "mirror"); // Low ceiling at y=9880 forcing tight horizontal dash!
  plat(5180, 10090, 180, "flip", { style: "cantilever", flipPeriod: 3.4, flipOffset: 0 });
  haz(5270, 10090, "laser", 190);
  haz(5480, 10000, "ring", 44);
  wingmould(5720, 9960);
  saw(5780, 10080, 6020, 10080, 2.3, 28);
  haz(6020, 9940, "ring", 44);
  fill(6240, 10160, 280, 120, "mirror");
  item("chest", "Light", 6380, 10160, "Light");

  // 24. The Boiling Cauldron (Magellan Phase 1 Boss Chamber)
  addZone({
    id: "cauldron",
    name: "The Boiling Cauldron",
    floor: 4,
    scene: 4,
    biome: "blazing",
    x: 2360,
    y: 10840,
    w: 1240,
    h: 640,
    goal: "Survive Magellan’s Venom Hydra",
    flow: "down",
    arenaId: "cauldron",
  });
  plat(2480, 11320, 180, "ledge", { style: "truss" });
  plat(3300, 11320, 180, "ledge", { style: "truss" });
  carve(2800, 11480, 360, 880, "freezing");
  gate(2800, 11480, 360, 64, "blazing", { openWhen: ["clear:cauldron"], label: "Cauldron Floor" });
  arenas.push({
    id: "cauldron",
    x: 2380,
    y: 10840,
    w: 1200,
    h: 640,
    triggerX: 2800,
    waves: [["venom"]],
    doors: [],
    clearMsg: "Venom overwhelms the chamber — the floor gives way into Level 5!",
  });

  // ============================================================================
  // ACT I · LEVEL 5: FREEZING HELL & 5.5 NEWKAMA LAND (y = 12,040 .. 15,160)
  // Signature Toys: MOUNT FAY Rhythmic Ice Flip-Platforms, Glacial Updrafts,
  // Horizontal Clawline Gale-Crossings & Icicle Sprints!
  // ============================================================================
  // 25. Frozen Cell-Block
  addZone({
    id: "frozen",
    name: "Frozen Cell-Block",
    floor: 5,
    scene: 5,
    biome: "freezing",
    x: 2680,
    y: 12360,
    w: 1240,
    h: 560,
    goal: "Poisoned! Push west through the frost to find shelter",
    flow: "west",
  });
  foe("frozen", "white", 3440, 12920);
  sign(2860, 12852, "← Glacier Outpost");

  // 26. Glacier Outpost
  addZone({
    id: "glacier",
    name: "Glacier Outpost",
    floor: 5,
    scene: 5,
    biome: "freezing",
    x: 1960,
    y: 12320,
    w: 720,
    h: 640,
    goal: "Rest at Safe Cell #5 before crossing Blizzard Pass",
    flow: "west",
  });
  plat(2140, 12720, 320, "ledge", { style: "archBridge" });
  cell(5, 2320, 12960);

  // 27. Blizzard Pass (Mount Fay Horizontal Flip-Platform Cascade + Glacial Updraft Climb — ZERO zig-zag spam!)
  addZone({
    id: "snow",
    name: "Blizzard Pass",
    floor: 5,
    scene: 5,
    biome: "freezing",
    x: 560,
    y: 12680,
    w: 1400,
    h: 1400,
    goal: "Drop west to the trapdoor or take the springs up to Frostbyte",
    flow: "down",
  });
  carve(1840, 12440, 240, 520, "freezing");
  pit(1000, 14036, 960, "ice-pit");
  // Rhythmic Mount Fay horizontal descent: Flip-Platform cascade + Clawline Rings + Wingmould!
  plat(1640, 13080, 230, "rest");
  haz(1595, 13185, "icicle", 165);
  plat(1360, 13240, 200, "flip", { style: "crystal", flipPeriod: 3.6, flipOffset: 0 });
  foe("snow", "wolf", 1450, 13240);
  haz(1160, 13200, "ring", 44);
  plat(1020, 13480, 230, "rest");
  haz(990, 13570, "icicle", 165);
  plat(760, 13680, 195, "flip", { style: "crystal", flipPeriod: 3.6, flipOffset: 1.2 });
  fill(560, 13880, 120, 200, "freezing");
  sign(660, 13812, "↓ Hidden Trapdoor · 5.5");
  // Mount Fay active climb UP to Frostbyte Cavern (Spring + Wingmould Pogo — ZERO passive wind tubes!)
  carve(1080, 12440, 360, 320, "freezing");
  spring(1220, 13480, -1720, 160);
  plat(1440, 13060, 175, "ledge", { style: "crystal" });
  item("stat", "meat5", 1525, 13060, "Hidden Meat");
  spring(1480, 13060, -1580, -140);
  wingmould(1260, 12780);

  // 28. Frostbyte Cavern (Horizontal Ice-Ferry + Thermal Shortcut Lever!)
  addZone({
    id: "frost",
    name: "Frostbyte Cavern",
    floor: 5,
    scene: 5,
    biome: "freezing",
    x: 560,
    y: 12040,
    w: 1160,
    h: 560,
    goal: "Claim the Ice-Ice Crest and open the thermal updraft shortcut to Level 4",
    flow: "west",
  });
  item("chest", "Ice", 880, 12600, "Ice");
  item("switch", "Short45", 1360, 12600, "Level 4 Shortcut Lever");
  gate(720, 12460, 52, 140, "freezing", { breakBy: "wall", id: "wallhaki5", label: "Cracked Ice Wall" });
  item("stat", "haki5", 640, 12600, "Haki Fragment", ["wallhaki5"]);

  // OPEN 320px HIDDEN TRAPDOOR SHAFT straight down into Level 5.5 Newkama Land!
  carve(680, 13880, 320, 680, "newkama");

  // 29. Level 5.5 · Newkama Land
  addZone({
    id: "sanctuary",
    name: "Newkama Land",
    floor: 6,
    scene: 6,
    biome: "newkama",
    x: 560,
    y: 14560,
    w: 1800,
    h: 600,
    goal: "Reach Ivankov’s stage to cure the poison and awaken Gear 5",
    flow: "east",
  });
  plat(1060, 15010, 190, "ledge", { style: "archBridge" });
  plat(1560, 15010, 210, "ledge", { style: "archBridge" });
  item("story", "Ivankov", 1360, 15160, "Ivankov");
  sign(2120, 15092, "↓ Secret Tunnel · Level 6");
  carve(1960, 15160, 320, 960, "eternal");
  gate(1960, 15160, 320, 64, "newkama", { openWhen: ["Burst"], label: "Secret Tunnel · Level 6 ↓" });

  // ============================================================================
  // ACT I · LEVEL 6: ETERNAL HELL (y = 16,120 .. 17,920 · −820m → −950m)
  // Signature Toys: Dark-Space Abyssal Wingmould & Clawline Relay Chains +
  // SILK SOAR UNLOCK (W + Q on ground — Authentic Silksong Act 3 Abyss Art!)
  // ============================================================================
  // 30. Abyssal Drop-In
  addZone({
    id: "abyss",
    name: "Abyssal Drop-In",
    floor: 7,
    scene: 7,
    biome: "eternal",
    x: 1720,
    y: 16120,
    w: 960,
    h: 760,
    goal: "Descend the obsidian terraces to Eternal Hub",
    flow: "down",
  });
  fill(1720, 16560, 600, 320, "eternal");
  fill(2320, 16680, 180, 200, "eternal");
  fill(2500, 16780, 180, 100, "eternal");

  // 31. Eternal Hub (Clean Spring + Updraft well to Forgotten Wing — NO staggeredShaft!)
  addZone({
    id: "eternal",
    name: "Eternal Hub",
    floor: 7,
    scene: 7,
    biome: "eternal",
    x: 2680,
    y: 16320,
    w: 1000,
    h: 560,
    goal: "Drop down for Forgotten Wing or push east into The Deepest Cells",
    flow: "east",
  });
  cell(6, 2880, 16880);
  sign(3260, 16812, "↓ Drop · Forgotten Wing", true);
  carve(3080, 16880, 360, 480, "eternal");
  // Active Wingmould + Spring climb back out of Forgotten Wing (NO passive wind!)
  spring(3260, 17920, -1860, 0);
  wingmould(3260, 17280);
  wingmould(3260, 17040);

  // 32. Forgotten Wing
  addZone({
    id: "forgotten",
    name: "Forgotten Wing",
    floor: 7,
    scene: 7,
    biome: "eternal",
    x: 2520,
    y: 17360,
    w: 1240,
    h: 560,
    goal: "Survive Blackbeard’s invasion for the Dark-Dark Crest",
    flow: "hub",
    arenaId: "forgotten",
  });
  item("chest", "Dark", 3520, 17920, "Dark", ["clear:forgotten"]);
  gate(2720, 17780, 52, 140, "eternal", { breakBy: "wall", id: "wallarm6", label: "Cracked Wall" });
  item("stat", "arm6", 2620, 17920, "Armament Infusion", ["wallarm6"]);
  arenas.push({
    id: "forgotten",
    x: 2560,
    y: 17360,
    w: 1160,
    h: 560,
    triggerX: 3140,
    waves: [
      ["axe", "shield"],
      ["bat", "axe", "white"],
    ],
    doors: [],
    clearMsg: "Blackbeard’s vanguard repelled · Dark-Dark Crest unlocked!",
  });

  // 33. The Deepest Cells (Dark-Space Horizontal Clawline/Wingmould Chasm + SILK SOAR UNLOCK!)
  addZone({
    id: "vault",
    name: "The Deepest Cells",
    floor: 7,
    scene: 7,
    biome: "eternal",
    x: 3680,
    y: 16320,
    w: 1640,
    h: 800,
    goal: "Spring up for Jinbe or chain the rings east for Silk Soar",
    flow: "east",
  });
  fill(3680, 17000, 400, 120, "eternal");
  pit(4080, 17076, 620, "abyss");
  // Sweeping horizontal dark-space relay: Clawline Ring -> Wingmould -> Sawblade Pogo -> Ring!
  haz(4220, 16920, "ring", 44);
  wingmould(4420, 16900);
  saw(4420, 16700, 4420, 16820, 2.4, 24);
  haz(4600, 16920, "ring", 44);
  fill(4700, 17000, 620, 120, "eternal");
  // High mezzanine where Jinbe awaits (unobstructed spring launch from west of 3960!)
  spring(3840, 17000, -1420, 220);
  plat(3960, 16740, 280, "ledge", { style: "archBridge" });
  // Leave a clean takeoff and landing before the guard at the reward.
  foe("vault", "shield", 5100, 17000);
  item("ally", "Jinbe", 4100, 16740);
  item("chest", "Soar", 5020, 17000, "Silk Soar");
  gate(5268, 16320, 52, 680, "eternal", { openWhen: ["Soar"], label: "Silk Soar Gate" });

  // 34. Ace's Empty Cell (Safe Silk-Soar Practice Spire + Vivre Card + Act II Chimney Breach!)
  addZone({
    id: "ace",
    name: "Ace’s Empty Cell",
    floor: 7,
    scene: 7,
    biome: "eternal",
    x: 5320,
    y: 16440,
    w: 2600,
    h: 760,
    goal: "Take Ace’s Vivre Card and use Silk Soar to escape",
    flow: "up",
  });
  // Safe horizontal Clawline + grounded Silk Soar practice balcony!
  plat(5480, 16820, 260, "ledge", { style: "archBridge" });
  haz(5860, 16780, "ring", 44);
  sign(5600, 17132, "Hold W + Q on floor → SILK SOAR ↑ (Jump cancels)");
  item("story", "Flame", 6120, 17200, "Vivre Card");
  cell("6B", 6520, 17200);
  sign(7560, 17132, "↑ RED ALERT · HOLD W + Q TO SOAR!");
  // Golden Silk-Soar Launch Beacon straight UP into Act II Lockdown Switchback (NO passive wind!)
  haz(7560, 17200, "soar", 820, 160);
  spring(7400, 17200, -1960, 80);
  gate(7200, 16400, 720, 64, "alert", { openWhen: ["Flame", "Soar"], label: "Red Alert Chimney Seal" });

  // ============================================================================
  // ACT II · HIGH-INTENSITY LOCKDOWN SWITCHBACK (x = 7,200 .. 8,800, y = 9,280 .. 16,440)
  // 1,600px-WIDE 6-SECTOR DIAGONAL ASCENDING CHASE! Every horizontal move climbs UPWARD
  // away from the rising purple venom (~220 px/s player climb vs 62–94 px/s venom — 100% doable!).
  // ZERO passive updrafts — pure Clawline, Wingmould, Saw-Pogo, Spring & Silk Soar flow!
  // ============================================================================
  addZone({
    id: "shaft",
    name: "Lockdown Switchback",
    floor: 8,
    scene: 7,
    biome: "alert",
    x: 7200,
    y: 9280,
    w: 1600,
    h: 7160,
    goal: "Stay above the venom · Chain vaults to the blue ledges",
    flow: "up",
  });
  // --- SECTOR 1 (y: 16260 → 15220 · EASTWARD Diagonal Express Rail + Clawline + Saw-Pogo + Spring!) ---
  plat(7240, 16260, 260, "rail", { biome: "alert" });
  haz(7680, 16120, "ring", 44);
  wingmould(7940, 15980);
  haz(8180, 15790, "ring", 44);
  saw(8060, 16040, 8340, 16040, 2.4, 24);
  plat(8440, 15660, 320, "rest", { biome: "alert" }); // Sector 1 Sanctuary!
  spring(8660, 15660, -1720, -180); // Launches cleanly up onto Sector 2 (15240)!

  // --- SECTOR 2 (y: 15240 → 13880 · WESTWARD Diagonal Saw-Track & Wingmould Ascent → Silk Soar!) ---
  plat(8300, 15240, 240, "ledge", { style: "truss", biome: "alert" });
  saw(8020, 15100, 8220, 15100, 2.4, 26);
  // Leave room after each horizontal vault to rise past the next solid lip.
  wingmould(8090, 14980);
  haz(7830, 14780, "ring", 44);
  plat(7520, 14740, 140, "crumble", { biome: "alert" });
  haz(7600, 14570, "orb", 44);
  plat(7220, 14500, 280, "rest", { biome: "alert" }); // Sector 2 Sanctuary!
  haz(7360, 14500, "soar", 680, 140); // Silk Soar straight up to Sector 3 (13880)!
  spring(7280, 14500, -1960, 160);
  sign(7360, 14430, "↑ SILK SOAR (W + Q)!");

  // --- SECTOR 3 (y: 13880 → 12840 · EASTWARD Diagonal Flip-Platforms & Moving Ferry!) ---
  plat(7460, 13880, 240, "ledge", { style: "truss", biome: "alert" });
  plat(7740, 13740, 185, "flip", { style: "truss", flipPeriod: 3.6, flipOffset: 0, biome: "alert" });
  haz(8020, 13600, "ring", 44);
  plat(8140, 13480, 170, "ledge", {
    style: "truss",
    motionX: { base: 8220, range: 90, period: 3.2 },
    biome: "alert",
  });
  foe("shaft", "bat", 8440, 13350);
  plat(8440, 13260, 320, "rest", { biome: "alert" }); // Sector 3 Sanctuary!
  spring(8660, 13260, -1720, -180); // Launches cleanly up onto Sector 4 (12840)!

  // --- SECTOR 4 (y: 12840 → 11840 · WESTWARD Diagonal Laser Dash & Blackbeard's Clash Fork!) ---
  plat(8300, 12840, 240, "ledge", { style: "truss", biome: "alert" });
  // A dash can clear the laser and still land on the far end of the shelf.
  plat(7860, 12720, 340, "ledge", { style: "truss", biome: "alert" });
  haz(8090, 12720, "laser", 160);
  haz(7880, 12460, "ring", 44);
  plat(7520, 12480, 210, "crumble", { biome: "alert" });
  haz(7625, 12480, "laser", 160);
  plat(7200, 13080, 260, "rest", { biome: "alert" }); // Optional detour shelf into Blackbeard's Clash!
  sign(7320, 13012, "← Blackbeard’s Clash (Dark Crest)", true);
  plat(7220, 12360, 280, "rest", { biome: "alert" }); // Sector 4 Sanctuary!
  spring(7320, 12360, -1860, 160); // Rockets cleanly up to Sector 5 (11840)!

  // --- SECTOR 5 (y: 11840 → 10780 · EASTWARD Diagonal Express Rail + Wingmould + Saw-Pogo!) ---
  plat(7440, 11840, 260, "rail", { biome: "alert" });
  wingmould(7840, 11640);
  saw(7980, 11540, 8180, 11540, 2.2, 26);
  // The first gold lock should pull over the blade, with a pogo line below.
  haz(8200, 11390, "ring", 44);
  plat(8420, 11340, 320, "rest", { biome: "alert" }); // Sector 5 Sanctuary!
  spring(8640, 11340, -1840, -180); // Rockets cleanly up to Sector 6 (10780)!

  // --- SECTOR 6 (y: 10780 → 9280 · WESTWARD Diagonal Clawline/Orb Sprint → Final Silk-Soar Breach!) ---
  plat(8280, 10780, 240, "ledge", { style: "truss", biome: "alert" });
  haz(8020, 10580, "ring", 44);
  haz(7780, 10400, "orb", 44);
  foe("shaft", "bat", 7600, 10360);
  plat(7220, 10240, 300, "rest", { biome: "alert" }); // Sector 6 Launch Altar!
  // Final Silk-Soar / Wingmould / Spring breach straight up into Security Landing (y: 9240)!
  carve(7200, 8680, 280, 600, "alert");
  haz(7360, 10240, "soar", 1040, 150);
  spring(7290, 10240, -1960, 40);
  wingmould(7360, 9620);
  wingmould(7360, 9380);

  // 36. Blackbeard's Clash (optional mid-switchback vault!)
  addZone({
    id: "clash",
    name: "Blackbeard’s Clash",
    floor: 8,
    scene: 7,
    biome: "eternal",
    x: 6160,
    y: 12520,
    w: 1040,
    h: 560,
    goal: "Survive the invasion for a second chance at the Dark-Dark Crest",
    flow: "west",
    arenaId: "clash",
  });
  item("chest", "Dark", 6440, 13080, "Dark", ["clear:clash"]);
  arenas.push({
    id: "clash",
    x: 6180,
    y: 12520,
    w: 960,
    h: 560,
    triggerX: 6760,
    waves: [
      ["axe", "shield"],
      ["bat", "axe", "white"],
    ],
    doors: [{ x: 7140, y: 12520, w: 40, h: 560 }],
    clearMsg: "Blackbeard’s crew pushed back!",
  });

  // 37. Security Landing & Physical Cargo Lift Shaft
  addZone({
    id: "landing",
    name: "Security Landing",
    floor: 9,
    scene: 4,
    biome: "alert",
    x: 7200,
    y: 8680,
    w: 840,
    h: 560,
    goal: "Rest at Safe Cell #7, then board the Cargo Lift east",
    flow: "east",
  });
  cell(7, 7640, 9240);
  sign(7880, 9172, "Cargo Lift →");

  addZone({
    id: "lift",
    name: "Cargo Lift Shaft",
    floor: 9,
    scene: 4,
    biome: "alert",
    x: 8040,
    y: 5480,
    w: 840,
    h: 3800,
    goal: "Flip the lift switch and defend the rising platform!",
    flow: "up",
    arenaId: "lift",
  });
  plat(8080, 9236, 760, "lift", { id: "cargo-lift" });
  item("switch", "Lift", 8440, 9236, "Lift Switch");
  arenas.push({
    id: "lift",
    x: 8060,
    y: 6080,
    w: 800,
    h: 3160,
    triggerX: 8260,
    needSwitch: "Lift",
    waves: [
      ["wolf", "white", "axe"],
      ["shield", "shield", "bat"],
      ["axe", "axe", "shield"],
    ],
    doors: [],
    clearMsg: "Cargo Lift reached Level 3 Overlook!",
  });

  // 38. Lift Overlook & Warden's Stand
  addZone({
    id: "overlook",
    name: "Lift Overlook",
    floor: 9,
    scene: 4,
    biome: "alert",
    x: 7720,
    y: 5480,
    w: 320,
    h: 600,
    goal: "Rest at Safe Cell #7B, then face the Wardens west!",
    flow: "west",
  });
  cell("7B", 7880, 6080);

  addZone({
    id: "duo",
    name: "Warden’s Stand",
    floor: 9,
    scene: 4,
    biome: "alert",
    x: 6840,
    y: 5480,
    w: 880,
    h: 600,
    goal: "Defeat Vice Warden Hannyabal & Minorhinoceros!",
    flow: "up",
    arenaId: "duo",
  });
  plat(6960, 5945, 160, "ledge", { style: "truss" });
  plat(7190, 5845, 200, "ledge", { style: "truss" });
  plat(7460, 5945, 160, "ledge", { style: "truss" });
  carve(6840, 4440, 360, 1040, "alert");
  gate(6840, 5440, 360, 64, "alert", { openWhen: ["clear:duo"], label: "Riot Ascent Hatch" });
  // Clean Silk-Soar + Spring breach up to Riot Landing (NO passive wind!)
  haz(7020, 5480, "soar", 540, 140);
  spring(7020, 5945, -1880, 0);
  wingmould(7020, 5260);
  arenas.push({
    id: "duo",
    x: 6860,
    y: 5480,
    w: 840,
    h: 600,
    triggerX: 7500,
    waves: [["hanny"]],
    doors: [{ x: 7700, y: 5480, w: 32, h: 600 }],
    clearMsg: "The Wardens fall! Soar straight up to The Great Riot!",
  });

  // 39. Riot Landing & The Great Riot (5 Distinct Horizontal Contraption Tiers — ZERO staggeredShaft!)
  addZone({
    id: "station",
    name: "Riot Landing",
    floor: 10,
    scene: 1,
    biome: "alert",
    x: 6840,
    y: 4440,
    w: 1320,
    h: 560,
    goal: "Rest at Safe Cell #8, then jump on the spring",
    flow: "up",
  });
  cell(8, 7480, 5000);
  sign(7880, 4932, "↑ Spring & Soar · The Great Riot");

  addZone({
    id: "riot",
    name: "The Great Riot",
    floor: 10,
    scene: 1,
    biome: "alert",
    x: 7200,
    y: 1760,
    w: 1880,
    h: 3240,
    goal: "Climb the tiers · Break barricades with Dive or Fire Fist",
    flow: "up",
  });
  // Tier 1 (y: 4440 · Spring Launch + Barricade b1!)
  fill(7840, 4440, 1240, 80, "alert");
  spring(7660, 5000, -1900, 220); // Rockets cleanly above 4440 & lands on Tier 1 deck!
  foe("riot", "guard", 8560, 4440);
  gate(8400, 4280, 52, 160, "alert", { breakBy: "barrier", id: "b1", label: "Barricade · Dive/Fire" });

  // Tier 2 (y: 3880 · Moving Riot Ferry + Wingmould Vault!)
  // Ride under the high blade or pogo it to skip the ferry.
  fill(7200, 3880, 480, 80, "alert");
  fill(8160, 3880, 480, 80, "alert");
  plat(7820, 3900, 200, "ledge", {
    style: "truss",
    motionX: { base: 7820, range: 110, period: 3.4 },
  });
  spring(8800, 4440, -1960, -140); // Rockets cleanly above 3880 & lands on Tier 2 deck (or Wingmould at 4040)!
  wingmould(8780, 4040);
  saw(7800, 3760, 8040, 3760, 2.8, 26);

  // Tier 3 (y: 3320 · Spring + Horizontal Clawline Ring Slingshot + Barricade b3!)
  fill(7640, 3320, 1440, 80, "alert");
  spring(7420, 3880, -1920, 200);
  haz(8040, 3250, "ring", 44);
  foe("riot", "axe", 8440, 3320);
  gate(8280, 3160, 52, 160, "alert", { breakBy: "barrier", id: "b3", label: "Barricade · Dive/Fire" });

  // Tier 4 (y: 2760 · Rhythmic Flip-Bridge + Spring Breach!)
  // A permanent landing gives the player a full cycle to watch the hinges.
  fill(7200, 2760, 400, 80, "alert");
  fill(8240, 2760, 400, 80, "alert");
  spring(8920, 3320, -1900, -240); // Rockets cleanly above 2760 onto Flip-Bridge / Tier 4 deck!
  plat(7990, 2760, 180, "flip", { style: "truss", flipPeriod: 3.4, flipOffset: 0.5 });
  plat(7690, 2760, 180, "flip", { style: "truss", flipPeriod: 3.4, flipOffset: 0 });
  wingmould(7920, 2640);

  // Tier 5 (y: 2200 · Express Rail Charge + Barricade b5 → Abyssal Threshold!)
  fill(7640, 2200, 1440, 80, "alert");
  haz(7420, 2760, "soar", 560, 140);
  spring(7420, 2760, -1920, 220);
  plat(7680, 2180, 420, "rail", { biome: "alert" });
  gate(8360, 2040, 52, 160, "alert", { breakBy: "barrier", id: "b5", label: "Barricade · Dive/Fire" });
  sign(8880, 2132, "Abyssal Threshold →");

  // ============================================================================
  // GRAND FINALE · ESCAPE THE ABYSS (Authentic Silksong Act 3 Rising-Lava Climax!)
  // 4 Sweeping Horizontal + Vertical Chapters with Chapter Sanctuary Breathers:
  //   Ch. 1 · Magma Foundry Sprint (threshold, Eastward + Lava Eruption!)
  //   Ch. 2 · The Void Lake Relay (bulkhead lower, 2,880px Westward Clawline/Wingmould/Saw Dash!)
  //   Ch. 3 · Cogwork & Skullwing Ascent (bulkhead upper, Flip-Platforms + Moving Ferry + Silk-Soar Cancel!)
  //   Ch. 4 · The Spiked Silk-Soar Chimney to 0m Daylight!
  // ============================================================================
  // 40A. Abyssal Threshold — Chapter 1: Magma Foundry Sprint
  addZone({
    id: "threshold",
    name: "Abyssal Threshold",
    floor: 10,
    scene: 7,
    biome: "eternal",
    x: 9080,
    y: 1680,
    w: 1080,
    h: 560,
    goal: "Rest at Safe Cell #8B · Cross the seal and the lava rises",
    flow: "up",
  });
  carve(9000, 1800, 160, 400, "eternal");
  fill(9080, 2200, 440, 40, "eternal");
  pit(9520, 2196, 640, "lava", 44);
  cell("8B", 9180, 2200);
  sign(9410, 2132, "⚡ ESCAPE THE ABYSS →");
  // Chapter 1 Kinetic Sentence: Crumble sprint -> Horizontal Sawblade Pogo -> Clawline Ring -> Spring Launch to Ch.1 Sanctuary!
  plat(9560, 2100, 170, "crumble", { biome: "eternal" });
  saw(9740, 2040, 9960, 2040, 2.2, 26); // Pogoable magma saw!
  haz(9860, 1940, "ring", 44);
  plat(9920, 1985, 190, "crumble", { biome: "eternal" });
  spring(10040, 1985, -1480, -200); // Rockets cleanly east of 9980 onto Ch.1 Sanctuary (9720..9980, y=1720)!
  haz(9650, 1680, "boulder", 400);
  wingmould(9560, 1800);
  plat(9720, 1720, 260, "rest", { biome: "eternal" }); // Chapter 1 Sanctuary Breather!

  // 40B. The Abyssal Ascent — Chapters 2, 3 & 4 (Monumental 2,880px × 1,000px Silksong Rising-Lava Climax!)
  addZone({
    id: "bulkhead",
    name: "The Abyssal Ascent",
    floor: 10,
    scene: 7,
    biome: "alert",
    x: 7280,
    y: 680,
    w: 2880,
    h: 1000,
    goal: "Vault from the wings and follow the updraft to the surface",
    flow: "up",
  });
  // Dramatic 240px Spiked Silk-Soar Daylight Chimney bursting straight out to Surface Doors (y=560)!
  carve(7560, 560, 240, 160, "gates");
  // Structural divider between Chapter 2 (Void Lake) & Chapter 3 (Cogwork Spire)
  fill(7840, 1280, 1880, 40, "alert");
  pit(7840, 1636, 1760, "lava", 44);

  // --- CHAPTER 2: THE VOID LAKE RELAY (East 9720 → West 7320 · Diagonally Ascending Horizontal Relay!) ---
  haz(9460, 1620, "ring", 44);
  wingmould(9200, 1590);
  saw(8900, 1550, 9100, 1550, 2.1, 26); // Pogoable saw over Void Lake!
  haz(8840, 1550, "ring", 44);
  plat(8540, 1580, 190, "crumble", { biome: "alert" });
  foe("bulkhead", "bat", 8340, 1485); // Skullwing flyer for Clawline Vault / Pogo!
  plat(8040, 1530, 220, "rest", { biome: "alert" }); // Chapter 2 Sanctuary Breather!
  haz(7960, 1320, "boulder", 360);
  // Horizontal Moving Lava Ferry + Wingmould + Clawline Ring into the Western Thermal Updraft!
  plat(7660, 1510, 155, "ledge", {
    style: "truss",
    motionX: { base: 7740, range: 95, period: 3.0 },
    biome: "alert",
  });
  haz(7540, 1440, "orb", 44);
  plat(7300, 1480, 200, "ledge", { style: "truss", biome: "alert" });
  // One dramatic roaring volcanic Thermal Updraft launching cleanly from Ch. 2 (1480) → Ch. 3 (1160)!
  haz(7410, 1480, "updraft", 400, 140);
  plat(7560, 1365, 150, "ledge", { style: "truss", biome: "alert" });

  // --- CHAPTER 3: COGWORK & SKULLWING ASCENT (West 7300 → East 9240 → Summit Altar 7680!) ---
  plat(7580, 1185, 185, "flip", { style: "truss", flipPeriod: 3.2, flipOffset: 0, biome: "alert" });
  haz(7880, 1110, "ring", 44);
  saw(8060, 1020, 8060, 1220, 2.2, 26); // Vertical patrolling cogwork saw!
  foe("bulkhead", "bat", 8260, 1090); // Skullwing #2!
  wingmould(8480, 1070);
  plat(8660, 1140, 240, "rest", { biome: "alert" }); // Chapter 3 Sanctuary Breather!
  // Eastward Spring + Spiked-Ceiling Silk-Soar / Clawline Return Sprint!
  plat(8980, 1080, 185, "crumble", { biome: "alert" });
  spring(9070, 1080, -1240, -260);
  haz(9040, 680, "boulder", 360);
  haz(8780, 935, "ring", 44);
  saw(8560, 910, 8720, 910, 2.0, 24);
  foe("bulkhead", "bat", 8440, 915); // Skullwing #3!
  wingmould(8200, 915);
  haz(7960, 915, "ring", 44);

  // --- CHAPTER 4: THE SPIKED SILK-SOAR CHIMNEY TO 0m DAYLIGHT (x: 7520..7840, y: 960 ↑↑↑ 560!) ---
  plat(7520, 960, 320, "rest", { biome: "gates" }); // Golden Summit Altar bathed in 0m surface light!
  haz(7680, 960, "soar", 420, 140); // Golden Silk-Soar Launch Beam!
  // Dramatic side thorns flanking the chimney lips (safe 180px center lane at x: 7590..7770!)
  pit(7470, 680, 90, "spikes", 28);
  pit(7800, 680, 90, "spikes", 28);
  // Fallback recovery ledge & Void Orb if player cancels Soar early (zero soft-lock!)
  plat(7300, 845, 150, "ledge", { style: "truss", biome: "alert" });
  haz(7520, 745, "orb", 44);
  sign(7680, 886, "↑ SILK SOAR · W + Q OR UP + SPACE TO DAYLIGHT!");

  // 41. Surface Doors & Gates of Justice (0m SEA LEVEL!)
  addZone({
    id: "last",
    name: "Surface Doors",
    floor: 11,
    scene: 0,
    biome: "gates",
    x: 7280,
    y: 0,
    w: 1000,
    h: 560,
    goal: "Rest at Safe Cell #9, then head east to the gates",
    openSky: true,
    flow: "east",
  });
  gate(7560, 560, 240, 40, "gates", {
    closedWhen: ["escaped:abyss"],
    label: "Abyssal Bulkhead",
  });
  cell(9, 7980, 560);
  sign(8140, 492, "Gates of Justice →");

  addZone({
    id: "gates",
    name: "Gates of Justice",
    floor: 11,
    scene: 0,
    biome: "gates",
    x: 8280,
    y: 0,
    w: 1400,
    h: 560,
    goal: "Defeat Venom Demon Magellan before the Gates of Justice close!",
    openSky: true,
    flow: "east",
    arenaId: "gates",
  });
  carve(8280, 560, 160, 120, "gates", true);
  carve(9520, 560, 160, 120, "gates", true);
  plat(8280, 560, 160, "edge", { style: "archBridge" });
  plat(9520, 560, 160, "edge", { style: "archBridge" });
  plat(8520, 435, 190, "ledge", { style: "cantilever" });
  plat(9240, 435, 190, "ledge", { style: "cantilever" });
  arenas.push({
    id: "gates",
    x: 8320,
    y: 40,
    w: 1320,
    h: 520,
    triggerX: 8560,
    waves: [["demon"]],
    doors: [{ x: 8280, y: 120, w: 32, h: 440 }],
    clearMsg: "Magellan falls! The Gates of Justice swing wide!",
  });

  // ============================================================================
  // COHESIVE HOLLOW KNIGHT / SILKSONG PLATFORM STYLING & ARCHITECTURAL LANDMARKS
  // ============================================================================
  for (const p of platforms) {
    const z =
      zones.find(
        (zn) =>
          p.x + p.w / 2 >= zn.x &&
          p.x + p.w / 2 <= zn.x + zn.w &&
          p.y >= zn.y - 40 &&
          p.y <= zn.y + zn.h + 40,
      ) ?? zones[0];
    p.biome = p.biome ?? z.biome;
    if (!p.style) {
      if (p.kind === "lift") p.style = "lift";
      else if (p.kind === "rail") p.style = "rail";
      else if (p.kind === "rest") p.style = "shrine";
      else if (p.kind === "crumble") p.style = "crumble";
      else if (p.kind === "ice" || p.biome === "freezing") p.style = "crystal";
      else if (p.biome === "alert" || p.biome === "starvation" || p.biome === "blazing")
        p.style = p.w >= 190 ? "truss" : "cantilever";
      else if (p.biome === "beast" || p.biome === "crimson" || p.biome === "newkama")
        p.style = p.w >= 210 ? "archBridge" : "outcrop";
      else p.style = p.w >= 200 ? "archBridge" : "cantilever";
    }
  }

  // 1. Stone Portal Archways
  const portals: [number, number, Biome][] = [
    [1520, 560, "crimson"],
    [2920, 560, "crimson"],
    [4320, 1520, "crimson"],
    [5200, 1520, "crimson"],
    [5640, 2920, "beast"],
    [4080, 2760, "beast"],
    [4480, 4400, "beast"],
    [2240, 6960, "starvation"],
    [3720, 6960, "starvation"],
    [2240, 9840, "blazing"],
    [3720, 9840, "blazing"],
    [2680, 12920, "freezing"],
    [2680, 16880, "eternal"],
    [3680, 16880, "eternal"],
    [5320, 17200, "eternal"],
    [8040, 9240, "alert"],
    [7720, 6080, "alert"],
    [8280, 560, "gates"],
  ];
  for (const [ax, ay, b] of portals) {
    landmark("portalArch", ax - 110, ay - 280, 220, 280, b, { layer: "mid" });
  }

  // 2. Monumental Recessed Background Clockwork Gears (Silksong Cogwork Core vibes!)
  landmark("clockworkWheel", 2140, 320, 320, 320, "crimson", { layer: "back" });
  landmark("clockworkWheel", 460, 6280, 360, 360, "starvation", { layer: "back" });
  landmark("clockworkWheel", 2980, 6500, 340, 340, "starvation", { layer: "back" });
  landmark("clockworkWheel", 5540, 6240, 380, 380, "starvation", { layer: "back" });
  landmark("clockworkWheel", 8460, 8760, 380, 380, "alert", { layer: "back" });
  landmark("clockworkWheel", 8460, 6980, 340, 340, "alert", { layer: "back" });
  landmark("clockworkWheel", 8340, 14460, 360, 360, "alert", { layer: "back" });
  landmark("clockworkWheel", 8340, 12220, 340, 340, "alert", { layer: "back" });

  // 3. Diagonal Volumetric Light Shafts
  for (const [lx, ly, lw, lh, b, glow] of [
    [1980, 80, 260, 640, "crimson", "#ffaa6b"],
    [2920, 1240, 320, 920, "crimson", "#ff8e6b"],
    [4840, 2440, 300, 600, "beast", "#9be2cc"],
    [2640, 3320, 340, 1080, "beast", "#9be2cc"],
    [2840, 6360, 320, 600, "starvation", "#ffc675"],
    [5760, 5840, 340, 1020, "starvation", "#ffcf72"],
    [2840, 9240, 340, 600, "blazing", "#ff8844"],
    [2200, 12320, 280, 640, "freezing", "#aeefff"],
    [1220, 14560, 360, 600, "newkama", "#ffaad4"],
    [6000, 16440, 380, 760, "eternal", "#c2a2ff"],
    [7540, 560, 300, 560, "gates", "#fff2bd"],
    [9400, 1680, 280, 560, "eternal", "#ff6842"],
    [8200, 680, 320, 720, "alert", "#ff745c"],
  ] as const) {
    landmark("lightShaft", lx, ly, lw, lh, b, { glow, layer: "back" });
  }

  // 3b. Silksong Abyssal Monoliths & Writhing Void Tendrils
  for (const [mx, my, mw, mh, b] of [
    [5560, 16840, 84, 360, "eternal"],
    [6680, 16840, 84, 360, "eternal"],
    [9340, 1860, 76, 340, "eternal"],
    [8060, 1320, 72, 360, "alert"],
    [9020, 1320, 72, 360, "alert"],
    [7920, 920, 68, 360, "alert"],
    [8860, 920, 68, 360, "alert"],
  ] as const) {
    landmark("abyssMonolith", mx, my, mw, mh, b, { layer: "back" });
  }
  for (const [tx, ty, tw, th, b] of [
    [9580, 2120, 110, 120, "eternal"],
    [9860, 2100, 120, 140, "eternal"],
    [8140, 1560, 140, 120, "alert"],
    [8680, 1540, 160, 140, "alert"],
    [9260, 1560, 150, 120, "alert"],
  ] as const) {
    landmark("voidTendril", tx, ty, tw, th, b, { layer: "mid" });
  }

  // 4. Hanging Wrought-Iron Lanterns
  const lanterns: [number, number, number, Biome, string][] = [
    [1860, 80, 150, "crimson", "#ffbe6b"],
    [2400, 80, 165, "crimson", "#ffbe6b"],
    [2040, 720, 140, "crimson", "#ffaa5c"],
    [3540, 40, 145, "crimson", "#ffbe6b"],
    [3050, 1240, 210, "crimson", "#78f0d4"],
    [4680, 920, 155, "crimson", "#ffbe6b"],
    [4960, 2440, 160, "beast", "#ffca78"],
    [3360, 2240, 140, "beast", "#ffca78"],
    [4980, 3960, 175, "beast", "#ffbe6b"],
    [2560, 6360, 160, "starvation", "#ffbe66"],
    [680, 5840, 110, "starvation", "#ffcf72"],
    [5040, 5840, 110, "starvation", "#ffcf72"],
    [6240, 5840, 110, "starvation", "#ffdf82"],
    [2600, 9240, 165, "blazing", "#ff8c44"],
    [2320, 12320, 160, "freezing", "#ffd480"],
    [1360, 14560, 155, "newkama", "#ffaad4"],
    [2880, 16320, 160, "eternal", "#c8a8ff"],
    [6120, 16440, 185, "eternal", "#ff9b66"],
    [7640, 8680, 150, "alert", "#ff727c"],
    [7480, 4440, 150, "alert", "#ff727c"],
  ];
  for (const [lx, ceilY, ch, b, glow] of lanterns) {
    landmark("hangingLantern", lx - 16, ceilY + ch, 32, 48, b, { chainH: ch, glow, layer: "accent" });
  }

  // 5. Recessed Vaulted Gothic Pillars
  for (const [px, topY, botY, b] of [
    [1740, 80, 640, "crimson"],
    [2620, 80, 720, "crimson"],
    [4500, 920, 1520, "crimson"],
    [5040, 920, 1520, "crimson"],
    [5460, 920, 1520, "crimson"],
    [5940, 920, 1520, "crimson"],
    [4620, 2440, 3040, "beast"],
    [5320, 2440, 3040, "beast"],
    [2420, 6360, 6960, "starvation"],
    [3480, 6360, 6960, "starvation"],
    [2480, 7800, 8400, "starvation"],
    [3460, 7800, 8400, "starvation"],
    [2420, 9240, 9840, "blazing"],
    [3480, 9240, 9840, "blazing"],
    [2820, 16320, 16880, "eternal"],
    [3540, 16320, 16880, "eternal"],
    [5720, 16440, 17200, "eternal"],
    [6840, 16440, 17200, "eternal"],
    [7420, 8680, 9240, "alert"],
    [7860, 8680, 9240, "alert"],
  ] as const) {
    landmark("gothicPillar", px - 36, topY, 72, botY - topY, b, { layer: "back" });
  }

  // 6. Gibbet Cages, Braziers, Ice Crystal Spires & Harbor Lamps
  for (const [gx, ceilY, ch, b] of [
    [1940, 1240, 210, "crimson"],
    [3440, 1240, 195, "crimson"],
    [6080, 2440, 180, "beast"],
    [2960, 3320, 215, "beast"],
    [4320, 16320, 200, "eternal"],
    [4920, 16320, 225, "eternal"],
  ] as const) {
    landmark("gibbetCage", gx - 28, ceilY + ch, 56, 78, b, { chainH: ch, layer: "back" });
  }
  for (const [bx, by, b] of [
    [2240, 720, "crimson"],
    [2560, 720, "crimson"],
    [4800, 3040, "beast"],
    [5120, 3040, "beast"],
    [2400, 6960, "starvation"],
    [2720, 6960, "starvation"],
    [2440, 9840, "blazing"],
    [2760, 9840, "blazing"],
    [2160, 12960, "freezing"],
    [2480, 12960, "freezing"],
  ] as const) {
    landmark("brazier", bx - 20, by - 54, 40, 54, b, { glow: "#ffaa52", layer: "accent" });
  }
  for (const [cx, floorY, w, h] of [
    [2820, 12920, 54, 72],
    [3640, 12920, 64, 86],
    [2040, 12960, 52, 68],
    [2580, 12960, 58, 78],
    [760, 12600, 64, 88],
    [1140, 12600, 56, 74],
    [600, 13880, 58, 82],
  ]) {
    landmark("crystalSpire", cx - w / 2, floorY - h, w, h, "freezing", { glow: "#92e8ff", layer: "accent" });
  }
  for (const [hx, floorY, b] of [
    [260, 560, "dock"],
    [955, 560, "dock"],
    [7440, 560, "gates"],
    [7820, 560, "gates"],
    [8440, 560, "gates"],
    [9400, 560, "gates"],
  ] as const) {
    landmark("harborLamp", hx - 20, floorY - 160, 40, 160, b, { glow: "#ffd278", layer: "accent" });
  }

  // ============================================================================
  // GREEDY RECTANGLE MESHING OF CARVED BEDROCK (100% SEALED, EXACT AIR EDGES!)
  // ============================================================================
  const maskGrid = new Uint8Array(COLS * ROWS);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c;
      if (!solidGrid[idx]) continue;
      let m = 0;
      if (r > 0 && !solidGrid[(r - 1) * COLS + c]) m |= 1;
      if (r + 1 < ROWS && !solidGrid[(r + 1) * COLS + c]) m |= 2;
      if (c > 0 && !solidGrid[r * COLS + (c - 1)]) m |= 4;
      if (c + 1 < COLS && !solidGrid[r * COLS + (c + 1)]) m |= 8;
      maskGrid[idx] = m;
    }
  }
  const keyAt = (idx: number) => (maskGrid[idx] === 0 ? 0 : (maskGrid[idx] << 5) | (biomeGrid[idx] + 1));

  const visited = new Uint8Array(COLS * ROWS);
  const solids: Solid[] = [];

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c;
      if (!solidGrid[idx] || visited[idx]) continue;
      const k = keyAt(idx);
      const m = maskGrid[idx];
      const bIdx = biomeGrid[idx];
      let w = 1;
      while (
        c + w < COLS &&
        solidGrid[r * COLS + c + w] === 1 &&
        !visited[r * COLS + c + w] &&
        keyAt(r * COLS + c + w) === k
      ) {
        w++;
      }
      let h = 1;
      outer: while (r + h < ROWS) {
        for (let cc = c; cc < c + w; cc++) {
          const i2 = (r + h) * COLS + cc;
          if (!solidGrid[i2] || visited[i2] || keyAt(i2) !== k) break outer;
        }
        h++;
      }
      for (let rr = r; rr < r + h; rr++) {
        for (let cc = c; cc < c + w; cc++) {
          visited[rr * COLS + cc] = 1;
        }
      }

      solids.push({
        x: c * TILE,
        y: r * TILE,
        w: w * TILE,
        h: h * TILE,
        biome: BIOME_LIST[bIdx],
        bedrock: true,
        topAir: Boolean(m & 1),
        botAir: Boolean(m & 2),
        leftAir: Boolean(m & 4),
        rightAir: Boolean(m & 8),
      });
    }
  }

  for (const s of specialSolids) solids.push(s);

  const zoneById: Record<string, Zone> = {};
  for (const z of zones) zoneById[z.id] = z;
  const arenaById: Record<string, ArenaDef> = {};
  for (const a of arenas) arenaById[a.id] = a;

  const cellEntries = items
    .filter((i) => i.type === "cell")
    .map((it) => {
      const z =
        zones.find(
          (zn) => it.x >= zn.x && it.x <= zn.x + zn.w && it.y >= zn.y && it.y <= zn.y + zn.h + 40,
        ) ?? zones[0];
      return { zone: z, item: it };
    });

  const metrics: WorldMetrics = {
    dockSpawn: { x: 240, y: 560 },
    liftBottomY: 9236,
    liftTopY: 6080,
    liftExitX: 8000,
    bypassX: 8220,
    sphinxStartX: 5560,
    sphinxTriggerX: 5200,
    sphinxEndX: 1360,
    sphinxFloorY: 5400,
    roostSphinx: { x: 5160, y: 4640 },
    venomStartY: 16960,
    venomTopY: 9240,
    shaftLeftX: 7200,
    shaftWidth: 1600,
    duoRhino: { x: 7540, y: 6080 },
    gatesPierX1: 8360,
    gatesPierX2: 9560,
    gatesFloorY: 560,
    abyssTriggerX: 9420,
    abyssStartY: 2380,
    abyssTopY: 560,
    abyssLeftX: 7280,
    abyssRightX: 10160,
    abyssSoarX: 7680,
    abyssSoarY: 960,
  };

  return {
    zones,
    zoneById,
    cavities,
    solids,
    platforms,
    hazards,
    items,
    signs,
    landmarks,
    enemies,
    arenas,
    arenaById,
    cells: cellEntries,
    metrics,
  };
}

export const world: WorldData = buildWorld();
export const springs = world.hazards.filter((h) => h.type === "spring");

export function zoneAt(x: number, y: number): Zone {
  for (const z of world.zones) {
    if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z;
  }
  let best = world.zones[0];
  let bestDist = Infinity;
  for (const z of world.zones) {
    const cx = z.x + z.w / 2;
    const cy = z.y + z.h / 2;
    const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
    if (d < bestDist) {
      bestDist = d;
      best = z;
    }
  }
  return best;
}
