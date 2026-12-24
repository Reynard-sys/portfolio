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
  Dash: "Dash across gaps",
  Climb: "Hold into a wall, then jump to kick off",
  Dive: "Down + Cast in the air to smash stone",
  Double: "Jump again in midair",
  Burst: "Cast with Up to stun nearby enemies",
  Stretch: "Jump near a gold anchor while holding Up",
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
  "Red Alert · The Great Riot",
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
  breakBy?: "smash" | "wall" | "barrier";
  id?: string;
  label?: string;
};

/**
 * 8 cohesive Hollow Knight / Silksong architectural platform silhouettes.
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
  kind: "ledge" | "rest" | "crumble" | "ice" | "edge" | "lift" | "rail";
  style?: PlatformStyle;
  biome?: Biome;
  timer?: number;
  motion?: { base: number; range: number; period: number };
  unlock?: string;
  id?: string;
};

export type Hazard = {
  x: number;
  y: number;
  w?: number;
  h: number;
  type: "vent" | "laser" | "icicle" | "anchor" | "spikes" | "lava" | "ice-pit" | "abyss";
};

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

/**
 * Cohesive Hollow Knight / Silksong architectural & atmospheric landmarks anchored
 * strictly to real ceilings, floors, walls, and room thresholds.
 */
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
  | "rubbleMound";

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
  // 100% solid Impel Down underwater rock grid carved into cathedral-scale halls & shafts!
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

  /**
   * Wide, airy Hollow Knight-style staggered solid climb/descent ledges inside a vertical shaft.
   * Guarantees <= 96px horizontal gap (effortless 0.6x single-jump reach!) AND >= 160px open air
   * lane beside every ledge so you NEVER bonk your head or get blocked!
   */
  function staggeredShaft(
    shaftX: number,
    shaftW: number,
    topY: number,
    bottomY: number,
    stepY = 112,
    startLeft = true,
    biome?: Biome,
  ) {
    const ledgeW = Math.max(120, Math.min(180, Math.floor(shaftW * 0.36)));
    const gap = Math.min(92, Math.max(40, shaftW - ledgeW * 2));
    const leftX = shaftX + Math.floor((shaftW - (ledgeW * 2 + gap)) / 2);
    const rightX = leftX + ledgeW + gap;
    let left = startLeft;
    for (let y = bottomY - stepY; y >= topY + 96; y -= stepY) {
      const lx = left ? leftX : rightX;
      plat(lx, y, ledgeW, "ledge", biome ? { biome } : {});
      left = !left;
    }
  }

  function pit(x: number, y: number, w: number, type: "spikes" | "lava" | "ice-pit" | "abyss", h = 44) {
    hazards.push({ x, y, w, h, type });
  }
  function haz(x: number, y: number, type: "vent" | "laser" | "icicle" | "anchor", h = 135) {
    hazards.push({ x, y, h, type });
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
  fill(1160, 0, 360, 120, "crimson"); // overhanging stone fortress sea-gate!
  plat(700, 440, 180, "ledge", { style: "archBridge" });
  plat(1080, 440, 170, "ledge", { style: "cantilever" });
  item("crate", "crate1", 460, 560, "Strike");
  item("crate", "crate2", 550, 560, "Strike");
  foe("dock", "guard", 980, 560);
  sign(1360, 492, "Impel Down · Level 1 →");

  // 02. Anchorworks Hub (Grand 640px-tall vaulted crimson atrium!)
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
    goal: "Climb east to Cell Block 1-A or descend the open shaft to Crimson Watch",
    flow: "down",
  });
  // Wide stepped entrance from Infiltration Dock (560 → 640 → 720)
  fill(1520, 560, 160, 160, "crimson");
  fill(1680, 640, 120, 80, "crimson");
  cell(1, 2400, 720);
  // Wide 400px OPEN VERTICAL DROP SHAFT down into The Crimson Watch!
  carve(1840, 720, 400, 1000, "crimson");
  staggeredShaft(1840, 400, 720, 1720, 112, true, "crimson");
  sign(2040, 652, "↓ Drop Shaft · Crimson Watch");
  // Spacious stair climb UP-EAST to Cell Block 1-A (720 → 620 → 560, huge overhead clearance!)
  carve(2640, 80, 280, 480, "crimson");
  plat(2680, 620, 160, "ledge", { style: "cantilever" });
  sign(2760, 548, "Cell Block 1-A ↗", true);

  // 03. Cell Block 1-A (Vaulted 520px-tall upper prison gallery!)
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
  // Carved Express Rail upper shortcut tunnel → wide 400px descent shaft to Armory Bridge!
  carve(4240, 160, 520, 400, "crimson");
  carve(4360, 560, 400, 960, "crimson");
  gate(4228, 160, 52, 400, "crimson", { openWhen: ["gate:armory"], label: "Express Rail Gate" });
  plat(4280, 540, 320, "rail", { unlock: "gate:armory" });
  staggeredShaft(4360, 400, 560, 1520, 114, false, "crimson");

  // 04. The Crimson Watch (Monumental 920px-tall subterranean thorn gorge!)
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
    goal: "Cross the vaulted thorn gorge and ascend east to Armory Bridge",
    flow: "east",
  });
  fill(1520, 1720, 720, 440, "crimson"); // broad landing terrace below Anchorworks shaft
  pit(2240, 2116, 1320, "spikes");
  // Sculpted cavern rock terraces spanning the thorn abyss
  plat(2320, 1760, 210, "ledge", { style: "outcrop" });
  plat(2600, 1820, 190, "crumble");
  foe("watch", "bat", 2540, 1620);
  plat(2860, 1880, 280, "rest"); // serene Sanctuary Breather Altar!
  // Optional high Haki Fragment alcove (plenty of 340px+ cathedral headroom!)
  plat(2980, 1765, 145, "ledge", { style: "outcrop" });
  plat(3160, 1655, 170, "ledge", { style: "outcrop" });
  item("stat", "haki1", 3245, 1655, "Haki Fragment");
  plat(3240, 1930, 190, "crumble");
  foe("watch", "bat", 3420, 1720);
  plat(3500, 1920, 210, "ledge", {
    style: "cantilever",
    motion: { base: 1900, range: 56, period: 3.4 },
  });
  // HOLLOW KNIGHT INTERCONNECTED SHORTCUT: Crimson Watch ↔ Level 2 Holding Pens vertical hatch!
  fill(3560, 2120, 40, 40, "crimson");
  carve(3600, 2120, 240, 160, "crimson");
  gate(3600, 2120, 240, 48, "crimson", { openWhen: ["Short12"], label: "Shortcut Hatch (Level 2)" });
  // East terrace & wide 400px climb shaft up to Armory Bridge (1920 → 1520)
  fill(3840, 1920, 480, 240, "crimson");
  carve(3960, 920, 400, 1000, "crimson");
  staggeredShaft(3960, 400, 1520, 1920, 112, true, "crimson");

  // 05. Armory Bridge (Spacious 600px-tall fortified bridge!)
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

  // 06. Blugori Alpha Arena (600px-tall boss chamber)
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

  // 07. Warden's Crossing & MASSIVE 360px × 1,400px OPEN VERTICAL DROP SHAFT TO LEVEL 2!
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
  sign(6300, 1452, "Jump + Shift (Dash) →");
  sign(6720, 1452, "↓ PLUNGE · LEVEL 2");
  carve(6800, 1520, 360, 1400, "beast");

  // ============================================================================
  // ACT I · LEVEL 2: WILD BEAST HELL (y = 2,240 .. 5,720 · −150m → −270m)
  // ============================================================================
  // 08. Drop-In Kennels (680px-tall cavernous landing beneath the Level 1 plunge shaft!)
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
  fill(5640, 2920, 520, 200, "beast");
  foe("kennels", "wolf", 6620, 2920);
  sign(6520, 2852, "← Dash · Beastmaster Hub");

  // 09. Beastmaster Hub (600px-tall subterranean den!)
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
    goal: "Climb west for Holding Pens or drop down into Shattered Aviary",
    flow: "down",
  });
  cell(2, 4960, 3040);
  // Generous stair climb west up to Holding Pens (3040 → 2920 → 2800 → 2760)
  plat(4440, 2930, 160, "ledge", { style: "outcrop" });
  plat(4220, 2820, 160, "ledge", { style: "outcrop" });
  sign(4300, 2738, "↖ Holding Pens", true);
  sign(4220, 2972, "↓ Drop · Shattered Aviary");
  // Wide 400px open descent shaft straight down into Shattered Aviary!
  carve(4080, 3040, 400, 720, "beast");
  staggeredShaft(4080, 400, 3040, 3760, 112, false, "beast");

  // 10. Holding Pens (520px-tall upper beast vault with Level 1 Shortcut Lever!)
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
    goal: "Rescue Mr. 3 and unlock the vertical shortcut back to Level 1",
    flow: "west",
  });
  carve(3960, 2240, 200, 560, "beast"); // wide tall portal to Beastmaster Hub
  foe("pens", "shield", 3420, 2760);
  foe("pens", "wolf", 3200, 2760);
  item("ally", "Mr. 3", 3000, 2760);
  // Level 1 Shortcut Lever + spacious staggered climb ledges straight up through Short12!
  item("switch", "Short12", 3720, 2760, "Level 1 Shortcut Lever");
  plat(3600, 2645, 130, "ledge", { style: "outcrop" });
  plat(3740, 2530, 130, "ledge", { style: "outcrop" });
  plat(3600, 2415, 130, "ledge", { style: "outcrop" });
  plat(3740, 2300, 130, "ledge", { style: "outcrop" });
  gate(2840, 2620, 52, 140, "beast", { breakBy: "wall", id: "wallhaki2", label: "Cracked Wall" });
  item("stat", "haki2", 2715, 2760, "Haki Fragment", ["wallhaki2"]);

  // 11. Shattered Aviary (Monumental 1,080px-tall multi-tier cavern!)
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
    goal: "Claim Wall Climb, then descend west and push east to Sphinx Roost",
    flow: "down",
  });
  fill(3520, 3760, 960, 160, "beast");
  plat(3160, 3840, 210, "ledge", { style: "outcrop" });
  foe("aviary", "bat", 3120, 3660);
  fill(2360, 3920, 680, 160, "beast");
  item("chest", "Climb", 2680, 3920, "Wall Climb");
  // Optional Hidden Meat perched high on western cavern wall (plenty of 320px headroom!)
  plat(1920, 3780, 160, "ledge", { style: "outcrop" });
  plat(2120, 3665, 175, "ledge", { style: "outcrop" });
  item("stat", "meat2", 2205, 3665, "Hidden Meat");
  // Wide 520px open canyon drop on west side down to lower cavern floor (y: 4400)
  staggeredShaft(1840, 480, 3920, 4400, 112, true, "beast");
  gate(4040, 3920, 52, 480, "beast", { openWhen: ["Climb"], label: "Wall Climb Gate" });
  sign(3880, 4332, "East · Sphinx Roost →");

  // 12. Sphinx Roost (680px-tall cavernous roost!)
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
    goal: "Rest at Safe Cell #2B, then drop down the east chasm to outrun the Sphinx!",
    flow: "down",
  });
  carve(4360, 3960, 200, 440, "beast");
  fill(4480, 4400, 200, 240, "beast");
  fill(4680, 4520, 160, 120, "beast");
  cell("2B", 4980, 4640);
  sign(5280, 4572, "↓ Drop · Sphinx Chase");
  carve(5320, 4640, 360, 760, "beast");

  // 13. The Crumbling Bridge (800px-tall sweeping abyssal gorge + 1,560px plunge to Level 3!)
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
    goal: "Outrun the Sphinx west and plunge into Level 3!",
    flow: "west",
  });
  fill(5240, 5400, 440, 320, "beast");
  pit(1520, 5676, 3720, "spikes");
  plat(4900, 5360, 220, "crumble");
  plat(4580, 5300, 210, "crumble");
  plat(4240, 5360, 230, "ledge", { style: "archBridge" });
  plat(3840, 5380, 280, "rest");
  plat(3480, 5310, 220, "ledge", { style: "outcrop" });
  foe("bridge", "bat", 3420, 5140);
  plat(3140, 5260, 210, "crumble");
  foe("bridge", "bat", 3020, 5110);
  plat(2720, 5380, 280, "rest");
  plat(2360, 5310, 210, "crumble");
  plat(2020, 5360, 210, "crumble");
  plat(1680, 5380, 220, "ledge", { style: "outcrop" });
  fill(1360, 5400, 160, 320, "beast");
  sign(1440, 5332, "↓ PLUNGE · LEVEL 3");
  // MASSIVE 360px × 1,560px collapse plunge shaft straight into Level 3 Sun-Baked Cells!
  carve(1000, 5400, 360, 1560, "starvation");

  // ============================================================================
  // ACT I · LEVEL 3: STARVATION HELL (y = 5,840 .. 8,400 · −290m → −420m)
  // 100% OPEN, UNBLOCKABLE 640px-WIDE TWIN CHIMNEYS + ACCESSIBLE OVERRIDE BALCONIES!
  // ============================================================================
  // 15. Sun-Baked Cells (560px-tall sandstone cell hall!)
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
    goal: "Free Bon Clay and climb the West Heat Shaft for the West Override",
    flow: "west",
  });
  foe("baked", "guard", 1900, 6960);
  item("ally", "Bon Clay", 1600, 6960);
  carve(1160, 6560, 200, 400, "starvation");
  gate(1320, 6820, 52, 140, "starvation", { breakBy: "wall", id: "wallarm1", label: "Cracked Wall" });
  item("stat", "arm1", 1230, 6960, "Armament Infusion", ["wallarm1"]);

  // 16. West Heat Shaft (640px WIDE airy brick chimney — ZERO FULL-WIDTH BLOCKERS!)
  addZone({
    id: "west",
    name: "West Heat Shaft",
    floor: 3,
    scene: 3,
    biome: "starvation",
    x: 360,
    y: 5840,
    w: 640,
    h: 1120,
    goal: "Climb the West Heat Shaft and flip the West Override",
    flow: "up",
  });
  // Alternating 190px iron trusses with effortless 80px horizontal gaps climbing 6960 → 6160!
  // Left wall (x:360) stays open at the bottom for clean Wall-Climb kicks too!
  plat(670, 6848, 190, "ledge", { style: "truss" });
  plat(400, 6736, 190, "ledge", { style: "truss" });
  plat(670, 6624, 190, "ledge", { style: "truss" });
  haz(765, 6624, "vent", 115);
  plat(400, 6512, 190, "ledge", { style: "truss" });
  plat(670, 6400, 190, "ledge", { style: "truss" });
  plat(400, 6288, 190, "ledge", { style: "truss" });
  // Upper West Override Balcony (x: 660..1000, leaves 300px WIDE open jump lane on left & 320px headroom above!)
  plat(660, 6160, 340, "rest");
  item("switch", "West", 840, 6160, "West Override");
  // Tall 320px-high overhead return duct flowing straight back into Dustbowl Hub!
  carve(1000, 5840, 1760, 320, "starvation");
  carve(2440, 6160, 320, 240, "starvation");
  gate(1000, 5840, 52, 320, "starvation", { openWhen: ["West"], label: "West Duct Gate" });

  // 14. Dustbowl Hub (600px-tall vaulted central hub!)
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

  // 17. Lockdown Cell-Block (560px-tall arena)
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
    goal: "Clear three waves to claim Zoan and unlock the East Heat Shaft",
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
    clearMsg: "Lockdown cleared · East Heat Shaft open!",
  });

  // 18. East Heat Shaft (640px WIDE airy chimney — ZERO FULL-WIDTH BLOCKERS!)
  addZone({
    id: "east",
    name: "East Heat Shaft",
    floor: 3,
    scene: 3,
    biome: "starvation",
    x: 4840,
    y: 5840,
    w: 640,
    h: 1120,
    goal: "Climb the East Heat Shaft and flip the East Override",
    flow: "up",
  });
  // Alternating 190px iron trusses with effortless 80px horizontal gaps climbing 6960 → 6160!
  plat(4980, 6848, 190, "ledge", { style: "truss" });
  plat(5250, 6736, 190, "ledge", { style: "truss" });
  plat(4980, 6624, 190, "ledge", { style: "truss" });
  foe("east", "bat", 5160, 6500);
  plat(5250, 6512, 190, "ledge", { style: "truss" });
  haz(5345, 6512, "vent", 115);
  plat(4980, 6400, 190, "ledge", { style: "truss" });
  plat(5250, 6288, 190, "ledge", { style: "truss" });
  // Upper East Override Balcony (x: 4840..5180, leaves 300px WIDE open jump lane on right & 320px headroom!)
  plat(4840, 6160, 340, "rest");
  item("switch", "East", 5000, 6160, "East Override");
  plat(5240, 6060, 200, "ledge", { style: "cantilever" }); // 220px headroom above for Hidden Meat!
  item("stat", "meat3", 5340, 6060, "Hidden Meat");
  // Tall 320px-high overhead return duct straight back into Dustbowl Hub!
  carve(3200, 5840, 1640, 320, "starvation");
  carve(3200, 6160, 320, 240, "starvation");
  gate(4788, 5840, 52, 320, "starvation", { openWhen: ["East"], label: "East Duct Gate" });

  // 19. Minotaurus Pit (600px-tall gladiatorial arena beneath Dustbowl!)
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
  // ============================================================================
  // 20. Magma Hub (600px-tall molten foundry atrium!)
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
    goal: "Descend east to Warden’s Armory for Double Jump, then plunge into the Cauldron!",
    flow: "down",
  });
  cell(4, 2600, 9840);
  sign(2980, 9772, "↓ Boiling Cauldron · Magellan");
  carve(2800, 9840, 360, 1000, "blazing");
  gate(2800, 9840, 360, 64, "blazing", { openWhen: ["Double"], label: "Cauldron Chute (Double Jump)" });

  // 21. Searing Block (760px-tall terraced lava hall!)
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
    goal: "Descend the lava terraces to rescue Inazuma",
    flow: "west",
  });
  carve(2120, 9320, 240, 520, "blazing");
  fill(2080, 9920, 160, 360, "blazing");
  fill(1920, 10020, 160, 260, "blazing");
  fill(1760, 10120, 160, 160, "blazing");
  pit(1480, 10236, 280, "lava");
  plat(1520, 10110, 180, "ledge", { style: "truss" });
  fill(840, 10160, 400, 120, "blazing");
  // HOLLOW KNIGHT INTERCONNECTED SHORTCUT: Searing Block ↔ Level 5 Frostbyte Cavern thermal chimney!
  carve(1240, 10160, 240, 1880, "freezing");
  gate(1240, 10160, 240, 48, "blazing", { openWhen: ["Short45"], label: "Thermal Shortcut (Level 5)" });
  staggeredShaft(1240, 240, 10240, 12040, 114, true, "freezing");
  foe("sear", "guard", 1840, 10120);
  foe("sear", "shield", 1340, 10160);
  item("ally", "Inazuma", 1120, 10160);
  gate(1000, 10020, 52, 140, "blazing", { breakBy: "wall", id: "wallhaki4", label: "Cracked Wall" });
  item("stat", "haki4", 920, 10160, "Haki Fragment", ["wallhaki4"]);

  // 22. Warden's Armory (760px-tall foundry wing!)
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
    goal: "Claim Double Jump in the armory vaults",
    flow: "east",
  });
  carve(3600, 9320, 240, 520, "blazing");
  fill(3720, 9920, 160, 360, "blazing");
  fill(3880, 10020, 160, 260, "blazing");
  fill(4040, 10120, 160, 160, "blazing");
  fill(4200, 10160, 720, 120, "blazing");
  haz(4360, 10160, "vent", 125);
  item("chest", "Double", 4560, 10160, "Double Jump");
  plat(4620, 9970, 180, "ledge", { style: "truss" });
  item("stat", "meat4", 4710, 9970, "Hidden Meat");
  gate(4868, 9640, 52, 520, "mirror", { openWhen: ["Double"], label: "Double Jump Gate" });

  // 23. Light-Light Labyrinth (760px-tall prism hall!)
  addZone({
    id: "lab",
    name: "Light-Light Labyrinth",
    floor: 4,
    scene: 4,
    biome: "mirror",
    x: 4920,
    y: 9520,
    w: 1080,
    h: 760,
    goal: "Navigate the prism lasers for the Light-Light Crest",
    flow: "east",
  });
  fill(4920, 10160, 200, 120, "mirror");
  pit(5120, 10236, 560, "lava");
  plat(5180, 10090, 175, "ledge", { style: "cantilever" });
  haz(5268, 10090, "laser", 160);
  plat(5440, 9990, 175, "ledge", { style: "cantilever" });
  haz(5528, 9990, "laser", 160);
  fill(5680, 10160, 320, 120, "mirror");
  item("chest", "Light", 5840, 10160, "Light");

  // 24. The Boiling Cauldron (640px-tall boss chamber for Magellan Phase 1!)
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
  // ACT I · LEVEL 5: FREEZING HELL & 5.5 NEWKAMA LAND (y = 12,040 .. 15,160 · −600m → −760m)
  // ============================================================================
  // 25. Frozen Cell-Block (560px-tall glacial block!)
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

  // 26. Glacier Outpost (640px-tall 2-story watchtower!)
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
    goal: "Rest at Safe Cell #5 before descending Blizzard Pass",
    flow: "west",
  });
  plat(2140, 12720, 320, "ledge", { style: "archBridge" });
  cell(5, 2320, 12960);

  // 27. Blizzard Pass (Monumental 1,400px-tall sweeping ice cliffside!)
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
    goal: "Descend the freezing cliffs to the Hidden Trapdoor (or climb for Frostbyte Cavern)",
    flow: "down",
  });
  carve(1840, 12440, 240, 520, "freezing");
  pit(1000, 14036, 960, "ice-pit");
  plat(1640, 13080, 230, "rest");
  haz(1755, 13080, "icicle", 165);
  plat(1320, 13290, 220, "ledge", { style: "crystal" });
  foe("snow", "wolf", 1420, 13290);
  plat(1440, 13130, 165, "ledge", { style: "crystal" });
  item("stat", "meat5", 1522, 13130, "Hidden Meat");
  plat(1040, 13500, 230, "rest");
  haz(1155, 13500, "icicle", 165);
  plat(800, 13700, 195, "crumble");
  fill(560, 13880, 120, 200, "freezing");
  sign(660, 13812, "↓ Hidden Trapdoor · 5.5");
  // Wide 360px ice climb chimney UP to Frostbyte Cavern (with generous 220px+ headroom!)
  carve(1080, 12440, 360, 320, "freezing");
  plat(1080, 13380, 145, "ledge", { style: "crystal" });
  plat(1290, 13265, 145, "ledge", { style: "crystal" });
  plat(1080, 13150, 145, "ledge", { style: "crystal" });
  plat(1290, 13035, 145, "ledge", { style: "crystal" });
  plat(1080, 12920, 145, "ledge", { style: "crystal" });
  plat(1290, 12805, 145, "ledge", { style: "crystal" });
  plat(1080, 12695, 145, "ledge", { style: "crystal" });

  // 28. Frostbyte Cavern (560px-tall crystal dome + Level 4 Thermal Shortcut Lever!)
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
    goal: "Claim the Ice-Ice Crest and unlock the thermal shortcut to Level 4",
    flow: "west",
  });
  item("chest", "Ice", 880, 12600, "Ice");
  item("switch", "Short45", 1360, 12600, "Level 4 Shortcut Lever");
  plat(1240, 12485, 130, "ledge", { style: "crystal" });
  plat(1360, 12370, 130, "ledge", { style: "crystal" });
  plat(1240, 12255, 130, "ledge", { style: "crystal" });
  gate(720, 12460, 52, 140, "freezing", { breakBy: "wall", id: "wallhaki5", label: "Cracked Ice Wall" });
  item("stat", "haki5", 640, 12600, "Haki Fragment", ["wallhaki5"]);

  // OPEN 320px HIDDEN TRAPDOOR SHAFT straight down into Level 5.5 Newkama Land!
  carve(680, 13880, 320, 680, "newkama");

  // 29. Level 5.5 · Newkama Land (600px-tall warm sanctuary cavern!)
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
  // ============================================================================
  // 30. Abyssal Drop-In (760px-tall obsidian descent!)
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

  // 31. Eternal Hub (560px-tall obsidian crossroads!)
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
  staggeredShaft(3080, 360, 16880, 17920, 112, true, "eternal");

  // 32. Forgotten Wing (560px-tall subterranean arena below Eternal Hub!)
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

  // 33. The Deepest Cells (800px-tall double-deck obsidian cathedral!)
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
    goal: "Rescue Jinbe and claim Rubber Stretch before Ace’s Cell",
    flow: "east",
  });
  fill(3680, 17000, 600, 120, "eternal");
  pit(4280, 17076, 200, "abyss");
  fill(4480, 17000, 840, 120, "eternal");
  plat(3780, 16885, 160, "ledge", { style: "cantilever" });
  plat(3980, 16775, 280, "ledge", { style: "archBridge" });
  foe("vault", "axe", 4040, 17000);
  foe("vault", "shield", 4760, 17000);
  item("ally", "Jinbe", 4120, 16775);
  item("chest", "Stretch", 4960, 17000, "Rubber Stretch");
  gate(5268, 16320, 52, 680, "eternal", { openWhen: ["Stretch"], label: "Rubber Stretch Gate" });

  // 34. Ace's Empty Cell (760px-tall cathedral chamber at −950m!)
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
    goal: "Claim the smoldering Vivre Card — then rocket UP the Lockdown Shaft!",
    flow: "up",
  });
  item("story", "Flame", 6120, 17200, "Vivre Card");
  cell("6B", 6520, 17200);
  sign(7560, 17132, "↑ RED ALERT ASCENT");
  staggeredShaft(7200, 720, 16440, 17200, 114, true, "alert");
  gate(7200, 16400, 720, 64, "alert", { openWhen: ["Flame", "Stretch"], label: "Red Alert Chimney Seal" });

  // ============================================================================
  // ACT II · RED ALERT ASCENT WING (x = 7,200 .. 9,680, y = 16,440 ↑↑↑ 560)
  // ============================================================================
  // 35. Lockdown Shaft (Colossal 720px-WIDE vertical grapple & climb chimney!)
  addZone({
    id: "shaft",
    name: "Lockdown Shaft",
    floor: 8,
    scene: 7,
    biome: "alert",
    x: 7200,
    y: 9280,
    w: 720,
    h: 7160,
    goal: "Climb & grapple UP above the rising purple venom! (Up + Jump to grapple)",
    flow: "up",
  });
  let sy = 16360;
  let stepIdx = 0;
  while (sy > 9480) {
    stepIdx++;
    const isRest = stepIdx % 6 === 0;
    const useAnchor = !isRest && stepIdx % 3 === 1;
    sy -= useAnchor ? 270 : 114;
    if (sy < 9440) sy = 9440;
    const isLeft = stepIdx % 2 === 1;
    const w = isRest ? 280 : 210;
    const lx = isLeft ? 7220 : 7900 - w;
    const kind: Platform["kind"] = isRest ? "rest" : stepIdx % 5 === 0 ? "crumble" : "ledge";
    plat(lx, sy, w, kind, { style: isRest ? "shrine" : kind === "crumble" ? "crumble" : "truss" });
    if (useAnchor) {
      haz(7560, sy - 50, "anchor", 40);
    } else if (!isRest && stepIdx > 12 && stepIdx < 28 && stepIdx % 4 === 2) {
      haz(lx + w / 2, sy, "laser", 115);
    }
    if (stepIdx > 6 && stepIdx < 18 && stepIdx % 4 === 0) {
      foe("shaft", "bat", 7560, sy - 75);
    }
  }
  carve(7200, 8680, 280, 600, "alert");
  haz(7340, 9120, "anchor", 40);

  // 36. Blackbeard's Clash (560px-tall optional mid-shaft vault!)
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
  plat(7200, 13080, 220, "rest");
  sign(7310, 13012, "← Forgotten Vault", true);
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

  // 37. Security Landing & Physical Cargo Lift Shaft!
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

  // 38. Lift Overlook & Warden's Stand (600px-tall upper deck!)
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
  haz(7020, 5260, "anchor", 40);
  haz(7020, 4960, "anchor", 40);
  arenas.push({
    id: "duo",
    x: 6860,
    y: 5480,
    w: 840,
    h: 600,
    triggerX: 7500,
    waves: [["hanny"]],
    doors: [{ x: 7700, y: 5480, w: 32, h: 600 }],
    clearMsg: "The Wardens fall! Ascent shaft to The Great Riot is open!",
  });

  // 39. Riot Landing & The Great Riot (Airy 560px-tall ascending prison tiers!)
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
    goal: "Rest at Safe Cell #8 and charge UP into The Great Riot!",
    flow: "up",
  });
  cell(8, 7480, 5000);
  sign(7880, 4932, "↑ Climb · The Great Riot");

  addZone({
    id: "riot",
    name: "The Great Riot",
    floor: 10,
    scene: 1,
    biome: "alert",
    x: 7200,
    y: 1680,
    w: 2200,
    h: 3320,
    goal: "Climb the riot tiers & smash barricades with Dive or Fire Fist!",
    flow: "up",
  });
  // 5 spacious 560px-tall tiers (y: 4440, 3880, 3320, 2760, 2200) with wide 440px stairwells!
  fill(7840, 4440, 1560, 80, "alert");
  staggeredShaft(7440, 400, 4440, 5000, 112, false, "alert");
  foe("riot", "guard", 8560, 4440);
  gate(8400, 4280, 52, 160, "alert", { breakBy: "barrier", id: "b1", label: "Barricade · Dive/Fire" });

  fill(7200, 3880, 1760, 80, "alert");
  staggeredShaft(8960, 440, 3880, 4440, 112, true, "alert");
  foe("riot", "shield", 7960, 3880);
  foe("riot", "bat", 7680, 3720);

  fill(7640, 3320, 1760, 80, "alert");
  staggeredShaft(7200, 440, 3320, 3880, 112, false, "alert");
  foe("riot", "axe", 8440, 3320);
  gate(8280, 3160, 52, 160, "alert", { breakBy: "barrier", id: "b3", label: "Barricade · Dive/Fire" });

  fill(7200, 2760, 1760, 80, "alert");
  staggeredShaft(8960, 440, 2760, 3320, 112, true, "alert");
  foe("riot", "guard", 8040, 2760);

  fill(7640, 2200, 1760, 80, "alert");
  staggeredShaft(7200, 440, 2200, 2760, 112, false, "alert");
  gate(8360, 2040, 52, 160, "alert", { breakBy: "barrier", id: "b5", label: "Barricade · Dive/Fire" });

  // 40. Red Alert Bulkhead (Grand 480px-wide vertical grapple shaft bursting to 0m surface!)
  addZone({
    id: "bulkhead",
    name: "Red Alert Bulkhead",
    floor: 10,
    scene: 0,
    biome: "alert",
    x: 7280,
    y: 560,
    w: 480,
    h: 1640,
    goal: "Grapple straight UP through the sea bulkhead onto the Surface!",
    flow: "up",
  });
  staggeredShaft(7280, 480, 620, 2200, 114, true, "alert");
  haz(7520, 1720, "anchor", 40);
  haz(7520, 1320, "anchor", 40);
  haz(7520, 920, "anchor", 40);
  haz(7520, 640, "anchor", 40);
  sign(7520, 760, "↑ SURFACE · 0m!");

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
    goal: "Rest at Safe Cell #9 and push east to the Gates of Justice!",
    openSky: true,
    flow: "east",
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

  // 1. Stone Portal Archways — recessed into the atmospheric stone plane at real room doorways!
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

  // 2. Monumental Recessed Background Clockwork Gears (dark silhouetted cathedral gears — NEVER cartoon yellow!)
  landmark("clockworkWheel", 2140, 320, 320, 320, "crimson", { layer: "back" });
  landmark("clockworkWheel", 2980, 6500, 340, 340, "starvation", { layer: "back" });
  landmark("clockworkWheel", 8460, 8760, 380, 380, "alert", { layer: "back" });
  landmark("clockworkWheel", 8460, 6980, 340, 340, "alert", { layer: "back" });

  // 3. Diagonal Volumetric Light Shafts (classic Hollow Knight cathedral lightbeams!)
  for (const [lx, ly, lw, lh, b, glow] of [
    [1980, 80, 260, 640, "crimson", "#ffaa6b"],
    [2920, 1240, 320, 920, "crimson", "#ff8e6b"],
    [4840, 2440, 300, 600, "beast", "#9be2cc"],
    [2640, 3320, 340, 1080, "beast", "#9be2cc"],
    [2840, 6360, 320, 600, "starvation", "#ffc675"],
    [2840, 9240, 340, 600, "blazing", "#ff8844"],
    [2200, 12320, 280, 640, "freezing", "#aeefff"],
    [1220, 14560, 360, 600, "newkama", "#ffaad4"],
    [6000, 16440, 380, 760, "eternal", "#c2a2ff"],
    [7420, 560, 280, 1640, "alert", "#bceeff"],
  ] as const) {
    landmark("lightShaft", lx, ly, lw, lh, b, { glow, layer: "back" });
  }

  // 4. Hanging Wrought-Iron Lanterns (anchored cleanly to actual room ceilings, casting warm golden pools!)
  const lanterns: [number, number, number, Biome, string][] = [
    [1860, 80, 150, "crimson", "#ffbe6b"],
    [2400, 80, 165, "crimson", "#ffbe6b"],
    [2040, 720, 140, "crimson", "#ffaa5c"], // Drop shaft top beacon!
    [3540, 40, 145, "crimson", "#ffbe6b"],
    [2990, 1240, 210, "crimson", "#78f0d4"], // Crimson Watch sanctuary altar
    [4680, 920, 155, "crimson", "#ffbe6b"],
    [4960, 2440, 160, "beast", "#ffca78"],
    [3360, 2240, 140, "beast", "#ffca78"],
    [4980, 3960, 175, "beast", "#ffbe6b"],
    [2560, 6360, 160, "starvation", "#ffbe66"],
    [680, 5840, 110, "starvation", "#ffcf72"], // West Override lever beacon!
    [5160, 5840, 110, "starvation", "#ffcf72"], // East Override lever beacon!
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

  // 5. Recessed Vaulted Gothic Pillars (standing flush from floor to ceiling in major halls!)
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

  // 6. Hanging Iron Gibbet Cages, Tattered Prison Banners, Ice Crystal Spires, Braziers & Harbor Lamps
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
    [1120, 560, "dock"],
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
    shaftWidth: 720,
    duoRhino: { x: 7540, y: 6080 },
    gatesPierX1: 8360,
    gatesPierX2: 9560,
    gatesFloorY: 560,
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
