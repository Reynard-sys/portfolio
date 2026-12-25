export const crests = {
  Rubber: {
    color: "#c7a0ff",
    reach: 118,
    delay: 0.36,
    bounce: 780,
    art: "Gear Shift",
    hint: "Pistol, Pistol, Stamp. Hold for a Gigant Pistol. Cast: Gatling.",
  },
  Zoan: {
    color: "#ffb163",
    reach: 87,
    delay: 0.27,
    bounce: 750,
    art: "Feral Instinct",
    hint: "Fast claws build Fury, then Rankyaku flies. Hold for Rokuogan. Cast: Kamisori.",
  },
  Light: {
    color: "#ffe888",
    reach: 110,
    delay: 0.25,
    bounce: 830,
    art: "Mirror Blink",
    hint: "A sword of light. Hold for a light-speed kick. Cast: Yasakani no Magatama.",
  },
  Ice: {
    color: "#83e6ff",
    reach: 112,
    delay: 0.34,
    bounce: 800,
    art: "Ice Platform",
    hint: "Ice Saber slows. Hold for Partisans. Cast: Pheasant Beak, or a foothold in midair.",
  },
  "Gear 5": {
    color: "#fff4de",
    reach: 146,
    delay: 0.42,
    bounce: 980,
    art: "Toon Force",
    hint: "Down-strikes bat shots back. Hold for Dawn Whip. Cast: a giant fist.",
  },
  Flame: {
    color: "#ff7d52",
    reach: 133,
    delay: 0.39,
    bounce: 875,
    art: "Fire Fist",
    hint: "Strikes burn. Hold for Hibashira. Cast: Hiken, and ride its recoil.",
  },
  Dark: {
    color: "#cf89ff",
    reach: 154,
    delay: 0.49,
    bounce: 790,
    art: "Black Vortex",
    hint: "Slow, crushing blows. Hold for Kurouzu. Cast: Black Hole. Take 25% more damage.",
  },
} as const;
export type Crest = keyof typeof crests;

export const allies = {
  Buggy: "Reveals cracked walls and hidden treasure",
  "Mr. 3": "Halves fire and poison damage",
  "Bon Clay": "Unlocks the cargo lift bypass",
  Inazuma: "Gain 20% more Haki per hit",
  Ivankov: "Heal faster",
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
  guard: [9, 6, 76, 86],
  shield: [10, 9, 86, 62],
  wolf: [11, 6, 72, 162],
  bat: [12, 4, 54, 134],
  white: [1, 8, 78, 92],
  axe: [0, 13, 92, 74],
  alpha: [0, 108, 136, 95],
  bull: [4, 150, 152, 108],
  rhino: [2, 100, 144, 102],
  sphinx: [3, 24, 198, 128],
  hanny: [5, 138, 132, 126],
  venom: [6, 150, 166, 96],
  demon: [6, 175, 192, 118],
  // Drawn in code by tideArt.ts, so they have no row on the keeper sheet
  wick: [20, 8, 96, 70],
  toll: [21, 13, 78, 54],
  silt: [22, 8, 70, 96],
  veil: [23, 5, 60, 110],
  tally: [24, 200, 190, 84],
} as const satisfies Record<string, readonly [number, number, number, number]>;
export type Kind = keyof typeof roster;
const keepers = new Set<Kind>(["alpha", "bull", "rhino", "sphinx", "hanny", "venom", "demon", "tally"]);
export const isKeeper = (kind: Kind) => keepers.has(kind);
export const flies = (kind: Kind) => kind === "bat" || kind === "veil";
/** Built by the Undertow, and drawn joint by joint in code. */
export const isTide = (kind: Kind) => roster[kind][0] >= 20;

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
  /** How a barrier is built. Breakable plugs are cut from the wall itself. */
  look?: "door" | "portcullis" | "seal" | "hatch";
  /** The hidden room behind a plug. It reads as solid rock until you break in. */
  hides?: { x: number; y: number; w: number; h: number };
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
  breakBy?: "smash" | "wall";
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
  | "lift";

export type Platform = {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "ledge" | "rest" | "crumble" | "ice" | "edge" | "lift" | "flip";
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
  /** Soar beams: the deck this one serves. */
  top?: number;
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
  /** Milestone that arms it. */
  need?: string;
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

/** Seconds Silk Soar has to be held before it goes. */
export const SOAR_CHARGE = 0.7;

export type Item = {
  id: string;
  label: string;
  type: "ally" | "stat" | "chest" | "boon" | "switch" | "crate" | "story" | "cell";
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
  clearMsg?: string;
  needSwitch?: string;
};

export type Zone = {
  /** Passages outside the room that still belong to it. */
  annexes?: { x: number; y: number; w: number; h: number }[];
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
  /** One byte per TILE. `solid` is the carved rock, `biome` indexes BIOME_LIST. */
  grid: { solid: Uint8Array; biome: Uint8Array };
  supports: Support[];
};

/** What physically holds a deck or a contraption up. Drawn behind the action. */
export type Support = {
  kind: "chain" | "pillar" | "bracket";
  x: number;
  y1: number;
  y2: number;
  /** Bracket only: signed distance from the deck's end to the wall. */
  reach?: number;
  /** The anchor lies beyond sight, so the top fades out. */
  fade?: boolean;
  biome: Biome;
};

export const BIOME_LIST: Biome[] = [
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

  // Rooms are divided by rock, never by a slab. A doorway is a passage cut through a
  // thick wall, and the barrier only ever fills the passage. The wall is raised once
  // every room has been carved, so a later room cannot erase it.
  const walls: [number, number, number, number, Biome][] = [];
  const DOOR = 160;
  function doorway(x: number, top: number, floor: number, biome: Biome, extra: Partial<Solid>, thick = 120) {
    walls.push([x, top, thick, floor - DOOR - top, biome]);
    if (extra.breakBy) gate(x, floor - DOOR, thick, DOOR, biome, extra);
    else gate(x + thick / 2 - 26, floor - DOOR, 52, DOOR, biome, extra);
  }
  /** An open passage: the wall between two rooms, with nothing in the way. */
  function lintel(x: number, top: number, floor: number, biome: Biome, open = 280, thick = 120) {
    walls.push([x, top, thick, floor - open - top, biome]);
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
      h: kind === "lift" ? 36 : 28,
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
  function spring(x: number, y: number, vy = -1140, vx = 0, need?: string) {
    hazards.push({ x, y, w: 68, h: 28, vy, vx, need, type: "spring" });
  }
  /** A shaft mouth closed for a fight: portcullis leaves side by side, wall to wall. */
  function grille(x: number, y: number, w: number, h = 80) {
    const n = Math.ceil(w / 50);
    const step = (w - 52) / (n - 1);
    return Array.from({ length: n }, (_, i) => ({ x: x + 10 + i * step, y, w: 52, h }));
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
  // Stone Ferries (Forgiving Exploration!)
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
  plat(1420, 425, 245, "ledge", { biome: "dock" });
  item("crate", "crate1", 460, 560, "Strike");
  item("crate", "crate2", 550, 560, "Strike");
  foe("dock", "guard", 980, 560);
  sign(1290, 492, "Impel Down · Level 1 →");

  // 02. Anchorworks Hub (Grand vaulted atrium)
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
    goal: "Drop into the gorge. Someone is caged to the east (optional)",
    flow: "down",
  });
  fill(1520, 560, 160, 160, "crimson");
  fill(1680, 640, 120, 80, "crimson");
  cell(1, 2400, 720);
  // The well drops into the gorge. Coming back up is a reward for Wall Climb.
  carve(2000, 720, 240, 1000, "crimson");
  // Once below the shaft a missed ferry should restart here, within sight
  // of the first thorns, without replaying the descent from Anchorworks.
  plat(2100, 1400, 150, "rest", { biome: "crimson" });
  sign(2040, 652, "↓ The Crimson Watch");
  carve(2640, 80, 280, 480, "crimson");
  fill(2800, 640, 120, 80, "crimson");
  sign(2760, 548, "Cell Block 1-A ↗", true);

  // 03. Cell Block 1-A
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
    goal: "Free Buggy, then break the cracked wall to the east",
    flow: "east",
  });
  foe("block", "shield", 3260, 560);
  foe("block", "bat", 3520, 380);
  item("ally", "Buggy", 3680, 560);
  doorway(3920, 40, 560, "crimson", { breakBy: "wall", id: "wallmeat1", hides: { x: 4040, y: 40, w: 160, h: 520 } });
  item("stat", "meat1", 4120, 560, "Hidden Meat", ["wallmeat1"]);
  // Shortcut home from Armory Bridge: kick up the shaft, then walk the gallery
  carve(4240, 160, 620, 400, "crimson");
  carve(4460, 560, 400, 960, "crimson");
  doorway(4200, 40, 560, "crimson", { openWhen: ["gate:armory"], look: "portcullis", label: "Armory Gate" });
  plat(4320, 540, 360, "ledge", { unlock: "gate:armory" });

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
    goal: "Cross the thorns to the east, by ferry or off the violet orb",
    flow: "east",
  });
  fill(1520, 1720, 720, 440, "crimson");
  // Wall Climb turns the well into the way home.
  fill(1920, 1240, 80, 360, "crimson");
  pit(2240, 2116, 1320, "spikes");
  // One orb where the fall is short, then a ferry into two orbs in a row.
  plat(2300, 1760, 250, "ledge", { style: "archBridge" });
  retract(2345, 1734, 80, 2.8, 0); // a full leap clears it, a short one has to wait
  sign(2080, 1652, "↓ Strike down to bounce");
  // The gorge gate behind the landing: a sentry and the bat that wakes him
  foe("watch", "guard", 1720, 1720);
  foe("watch", "bat", 1790, 1650);
  // Wings beside the long lines: the crossing and the fight are one thing
  foe("forge", "bat", 5400, 9760);
  foe("lab", "bat", 4660, 10640);
  foe("vault", "bat", 4580, 16830);
  foe("snow", "bat", 1700, 13330);
  foe("watch", "bat", 3330, 1560);
  haz(2715, 1740, "orb", 44);
  plat(2900, 1800, 170, "rest");
  plat(3200, 1820, 160, "ledge", {
    style: "truss",
    motionX: { base: 3200, range: 60, period: 3.6 },
  });
  haz(3520, 1770, "orb", 44);
  haz(3745, 1780, "orb", 44);
  // A strong second bounce carries past the terrace to the high shelf
  plat(3910, 1690, 140, "ledge", { style: "outcrop" });
  item("stat", "haki1", 3980, 1690, "Haki Fragment");
  // Level 1 ↔ Level 2 Shortcut Hatch (`Short12`)
  fill(3560, 2120, 40, 40, "crimson");
  carve(3600, 2120, 240, 160, "crimson");
  gate(3600, 2120, 240, 48, "crimson", { openWhen: ["Short12"], look: "hatch", label: "Shortcut Hatch (Level 2)" });
  // East terrace. The first spring in the prison, alone in its own shaft.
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
    goal: "Rest here. The keeper of this floor is through the next door",
    flow: "east",
  });
  cell("1B", 4680, 1520);
  fill(4860, 920, 40, 480, "crimson");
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
    goal: "Beat Blugori Alpha and take the warden’s key",
    flow: "east",
    arenaId: "alpha",
  });
  plat(5300, 1395, 170, "ledge", { style: "cantilever" });
  plat(5860, 1395, 170, "ledge", { style: "cantilever" });
  doorway(6080, 920, 1520, "crimson", { openWhen: ["Key"], look: "door", label: "Warden Key Door" });
  arenas.push({
    id: "alpha",
    x: 5220,
    y: 920,
    w: 880,
    h: 600,
    triggerX: 5420,
    waves: [["alpha"]],
    doors: [{ x: 5184, y: 1320, w: 32, h: 200 }],
    clearMsg: "Something fell from the keeper. Pick it up",
  });
  item("boon", "Dash", 5660, 1520, "Rubber Dash", ["clear:alpha"]);

  walls.push([5160, 920, 80, 400, "crimson"]);
  lintel(2880, 80, 560, "crimson");
  lintel(4300, 920, 1520, "crimson", 320, 80);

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
    goal: "Jump and dash across the gap, then drop to Level 2",
    flow: "down",
  });
  fill(6160, 1520, 240, 200, "crimson");
  pit(6400, 1676, 240, "spikes");
  fill(6640, 1520, 160, 200, "crimson");
  // A leap alone dies against the arch. Dash under it.
  fill(6440, 920, 160, 400, "crimson");
  // Across the drop, a shelf for whoever trusts the new dash. A miss only lands you where you were going.
  plat(7020, 1400, 140, "ledge", { style: "outcrop", biome: "crimson" });
  item("stat", "haki3", 7095, 1400, "Haki Fragment");
  foe("gap", "bat", 7010, 1270);
  sign(6300, 1452, "Jump, then dash →");
  sign(6720, 1452, "↓ Level 2");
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
    goal: "Cross the kennels to the west",
    flow: "west",
  });
  // One wing over a gap you could jump anyway, then the same bounce where you need it
  fill(6600, 2920, 560, 200, "beast");
  pit(6360, 3076, 240, "spikes");
  wingmould(6480, 2945);
  fill(6200, 2920, 160, 200, "beast");
  pit(5760, 3076, 440, "spikes");
  wingmould(5985, 2945);
  fill(5640, 2920, 120, 200, "beast");
  foe("kennels", "wolf", 6700, 2920);
  sign(6640, 2852, "← Jump, then strike down on the wings");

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
    goal: "Ride the gondola down. Someone is caged to the west (optional)",
    flow: "down",
  });
  cell(2, 4960, 3040);
  plat(4400, 2930, 130, "ledge", { style: "outcrop" });
  plat(4220, 2820, 160, "ledge", { style: "outcrop" });
  sign(4300, 2738, "↖ Holding Pens", true);
  sign(4220, 2972, "↓ Shattered Aviary");
  // The beastmaster's block: he calls from the stone, the wolf runs beneath it
  fill(5120, 2960, 240, 80, "beast");
  foe("beast", "guard", 5240, 2960);
  foe("beast", "wolf", 5400, 3040);
  foe("beast", "bat", 5330, 2760);
  // The Beast-Well and its timber gondola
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
    goal: "Free Mr. 3, then open the shortcut back up",
    flow: "west",
  });
  carve(3960, 2240, 200, 560, "beast");
  foe("pens", "shield", 3420, 2760);
  foe("pens", "wolf", 3200, 2760);
  foe("pens", "bat", 3330, 2600);
  item("ally", "Mr. 3", 3000, 2760);
  item("switch", "Short12", 3720, 2760, "Level 1 Shortcut Lever");
  // The shortcut lift: a spring straight up through the Level 1 hatch
  spring(3645, 2760, -2300, 0, "Short12");
  doorway(2760, 2240, 2760, "beast", { breakBy: "wall", id: "wallhaki2", hides: { x: 2600, y: 2240, w: 160, h: 520 } });
  item("stat", "haki2", 2680, 2760, "Haki Fragment", ["wallhaki2"]);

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
    goal: "Bounce west along the wings to learn Wall Climb",
    flow: "down",
  });
  fill(3520, 3760, 960, 160, "beast");
  // Two wings that rise and fall in turn: leave when the near one climbs.
  wingmould(3330, 3660, 3330, 3740, 3.2, 0);
  wingmould(3090, 3700, 3090, 3780, 3.2, 0.5);
  foe("aviary", "guard", 3780, 3760);
  foe("aviary", "bat", 3700, 3600);
  fill(2360, 3920, 680, 160, "beast");
  item("chest", "Climb", 2680, 3920, "Wall Climb");
  // Optional high Hidden Meat reached by Wingmould pogo-chain + Wall-Kick!
  wingmould(2300, 3800);
  plat(2040, 3665, 195, "ledge", { style: "outcrop" });
  item("stat", "meat2", 2135, 3665, "Hidden Meat");
  // A missed wing can always climb back out: three rock shelves
  plat(2350, 4255, 140, "ledge", { style: "outcrop" });
  plat(2150, 4115, 160, "ledge", { style: "outcrop" });
  plat(1960, 3995, 160, "ledge", { style: "outcrop" });
  foe("aviary", "wolf", 2700, 4400);
  foe("aviary", "bat", 2560, 4240);
  // Home under the ridge: the same beat, three times over thorns
  plat(2900, 4260, 200, "rest");
  pit(3130, 4356, 680, "spikes");
  wingmould(3290, 4105, 3290, 4155, 3.2, 0);
  wingmould(3530, 4105, 3530, 4155, 3.2, 0.5);
  wingmould(3770, 4105, 3770, 4155, 3.2, 0);
  doorway(4000, 3920, 4400, "beast", { openWhen: ["Climb"], look: "seal", label: "Wall Climb" });
  lintel(5600, 2440, 2920, "beast", 280, 80);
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
  sign(5280, 4572, "↓ Sphinx Chase");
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
    goal: "Run west and don’t stop",
    flow: "west",
  });
  fill(5240, 5400, 440, 320, "beast");
  pit(1520, 5676, 3720, "spikes");
  // Beat 1: Crumbling viaduct + Low-Ceiling Horizontal Dash Tunnel!
  plat(4920, 5360, 220, "crumble");
  foe("bridge", "bat", 5000, 5190);
  fill(4540, 4920, 300, 280, "beast"); // Low carved rock arch (y=5200 ceiling -> 160px tight horizontal dash tunnel!)
  plat(4480, 5360, 360, "ledge", { style: "archBridge" });
  retract(4610, 5334, 98, 2.2, 0);
  // Beat 2: one wing between you and the first breather
  plat(4280, 5360, 200, "crumble");
  wingmould(4060, 5400);
  plat(3680, 5380, 240, "rest"); // Chase Breather #1!
  // Beat 3: two bounces
  wingmould(3480, 5405);
  haz(3240, 5400, "orb", 44);
  plat(2760, 5380, 290, "rest"); // Chase Breather #2!
  // Beat 4: three bounces, then the edge into Level 3
  wingmould(2560, 5405);
  wingmould(2320, 5405);
  wingmould(2080, 5405);
  plat(1520, 5380, 420, "ledge");
  fill(1360, 5400, 160, 320, "beast");
  sign(1440, 5332, "↓ Level 3");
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
    goal: "Free Bon Clay. The west lever is past the next door",
    flow: "west",
  });
  foe("baked", "guard", 1900, 6960);
  foe("baked", "bat", 1840, 6800);
  item("ally", "Bon Clay", 1600, 6960);
  carve(1160, 6560, 200, 400, "starvation");
  doorway(1240, 6400, 6960, "starvation", { breakBy: "wall", id: "wallarm1" });
  item("stat", "arm1", 1140, 6960, "Armament Infusion", ["wallarm1"]);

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
    goal: "Get past the saws and pull the west lever",
    flow: "up",
  });
  // Lower runway (1000 → 160, floor at y=6960): ride the ferry over the saw, then step up west and back east
  saw(780, 6920, 540, 6920, 2.8, 28);
  retract(360, 6934, 140, 2.6, 0.3);
  // Choose the ferry above the low saw or pogo it. Keep the deck clear of both balconies.
  plat(330, 6690, 120, "ledge", { style: "truss", biome: "starvation" });
  plat(80, 6560, 190, "ledge", { style: "cantilever", biome: "starvation" });
  plat(616, 6825, 170, "ledge", {
    style: "truss",
    motionX: { base: 616, range: 108, period: 3.8 },
    biome: "starvation",
  });
  saw(682, 6400, 682, 6630, 2.6, 26);
  // An iron-bound pier under the override balcony carries the second climb
  plat(460, 6540, 160, "ledge", { style: "truss", biome: "starvation" });
  fill(620, 6200, 40, 200, "starvation");
  // Upper West Override Balcony (x: 620..1000, y=6160) + Return Duct to Dustbowl!
  plat(620, 6160, 380, "rest");
  item("switch", "West", 840, 6160, "West Override");
  carve(1000, 5840, 1760, 320, "starvation");
  carve(2440, 6160, 320, 240, "starvation");
  doorway(1000, 5840, 6160, "starvation", { openWhen: ["West"], look: "portcullis", label: "West Duct Gate" });
  // Solid rock under the gate and the foot of the shaft. The only way west is through the cells below
  fill(1000, 6160, 360, 80, "starvation");
  fill(1240, 6240, 120, 160, "starvation");
  foe("dust", "shield", 2060, 6160);
  foe("dust", "bat", 1960, 6010);

  lintel(2200, 6360, 6960, "starvation", 320, 80);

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
    goal: "Two levers hold the middle door shut",
    flow: "down",
  });
  cell(3, 2560, 6960);
  sign(2980, 6892, "↓ Center Pit · Minotaurus");
  carve(2800, 6960, 360, 840, "starvation");
  gate(2800, 6960, 360, 64, "starvation", { openWhen: ["West", "East"], look: "hatch", label: "Middle Door · Two Levers" });
  // The loft over the blast door. One wing climbs to it: stay on its back all the way up.
  carve(2800, 6160, 400, 120, "starvation");
  carve(2900, 6280, 160, 80, "starvation");
  wingmould(2980, 6830, 2980, 6400, 6.4);
  item("stat", "arm3", 3140, 6280, "Armament Infusion");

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
    goal: "Beat the guards. The way to the east lever is behind them",
    flow: "east",
    arenaId: "lock",
  });
  plat(3880, 6825, 180, "ledge", { style: "cantilever" });
  plat(4440, 6825, 180, "ledge", { style: "cantilever" });
  item("chest", "Zoan", 4560, 6960, "Zoan", ["clear:lock"]);
  doorway(4760, 6400, 6960, "starvation", { openWhen: ["clear:lock"], look: "portcullis", label: "Lockdown Gate" });
  walls.push([3680, 6360, 80, 400, "starvation"]);
  arenas.push({
    id: "lock",
    x: 3740,
    y: 6400,
    w: 1020,
    h: 560,
    triggerX: 3980,
    waves: [
      ["guard", "guard"],
      ["wolf", "wolf"],
      ["shield", "bat"],
      ["axe", "shield", "bat"],
    ],
    doors: [{ x: 3704, y: 6760, w: 32, h: 200 }],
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
  saw(5440, 6850, 5660, 6850, 2.5, 28); // Pogoable patrolling horizontal saw!
  wingmould(5550, 6670);
  plat(5720, 6820, 165, "ledge", {
    style: "truss",
    motionX: { base: 5790, range: 95, period: 3.4 },
  });
  fill(6020, 6840, 460, 120, "starvation");
  // The climb to Clawline: a zigzag of plain jumps, each landing in sight of the next
  plat(6300, 6710, 180, "ledge", { style: "cantilever", biome: "starvation" });
  plat(6040, 6580, 180, "ledge", { style: "truss", biome: "starvation" });
  plat(6230, 6450, 190, "ledge", { style: "truss", biome: "starvation" });
  plat(5930, 6310, 170, "ledge", { style: "truss", biome: "starvation" });
  plat(6170, 6160, 310, "rest", { biome: "starvation" });
  item("chest", "Stretch", 6340, 6160, "Clawline");
  sign(6215, 6048, "← Clawline again at each lock");
  // SAFE HORIZONTAL CLAWLINE TEACHING GALLERY (6060 → 4840, y=6100): 3 gleaming rings straight to East Override!
  haz(5860, 6110, "ring", 44);
  haz(5580, 6110, "ring", 44);
  wingmould(5320, 6110);
  plat(4840, 6160, 360, "rest");
  item("switch", "East", 5000, 6160, "East Override");
  // Optional high Hidden Meat reached by Wingmould pogo!
  plat(5480, 5990, 190, "ledge", { style: "cantilever" });
  item("stat", "meat3", 5575, 5990, "Hidden Meat");
  // Overhead Return Duct straight back into Dustbowl Hub!
  carve(3200, 5840, 1640, 320, "starvation");
  carve(3200, 6160, 320, 240, "starvation");
  doorway(4720, 5840, 6160, "starvation", { openWhen: ["East"], look: "portcullis", label: "East Duct Gate" });
  plat(4120, 6140, 520, "ledge");
  foe("dust", "wick", 3820, 6160);
  foe("dust", "bat", 3900, 6010);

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
    goal: "Beat Minotaurus, then break the cracked floor",
    flow: "down",
    arenaId: "pit",
  });
  plat(2460, 8260, 180, "ledge", { style: "cantilever" });
  plat(3320, 8260, 180, "ledge", { style: "cantilever" });
  carve(2800, 8400, 360, 840, "blazing");
  gate(2800, 8400, 360, 80, "starvation", {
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
    triggerX: 2980,
    waves: [["bull"]],
    doors: grille(2800, 7636, 360),
    clearMsg: "Something fell from the keeper. Pick it up",
  });
  item("boon", "Dive", 2620, 8400, "Aerial Dive", ["clear:pit"]);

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
    goal: "Find Double Jump in the armory to the east, then drop to the warden",
    flow: "down",
  });
  cell(4, 2600, 9840);
  sign(2980, 9772, "↓ Boiling Cauldron · Magellan");
  // Three jets that fire in turn and march at you. Follow the last one out.
  for (const x of [3240, 3330, 3420]) haz(x, 9840, "vent", 135);
  foe("magma", "toll", 3570, 9840);
  foe("magma", "bat", 3530, 9680);
  carve(2800, 9840, 360, 1000, "blazing");
  gate(2800, 9840, 360, 64, "blazing", { openWhen: ["Double"], look: "seal", label: "Cauldron Chute (Double Jump)" });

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
    goal: "Cross the lava to the west. Inazuma is caged there (optional)",
    flow: "west",
  });
  carve(2120, 9320, 240, 520, "blazing");
  fill(2000, 9960, 240, 320, "blazing");
  pit(1480, 10180, 520, "lava", 100);
  // Up to the high shelf on the bounce, the lock and the wind; home the same way.
  wingmould(1800, 9870);
  haz(1560, 9750, "ring", 44);
  plat(1100, 9700, 150, "ledge", { style: "truss" });
  fill(840, 10160, 400, 120, "blazing");
  // Level 4 ↔ Level 5 Thermal Updraft Shortcut (NO staggeredShaft!)
  carve(1240, 10160, 240, 960, "blazing");
  carve(1240, 11120, 240, 920, "freezing");
  gate(1240, 10160, 240, 48, "blazing", { openWhen: ["Short45"], look: "hatch", label: "Thermal Shortcut (Level 5)" });
  haz(1360, 12600, "updraft", 2970, 160); // it leaks up through the hatch and lifts the block above
  foe("sear", "wick", 1200, 10160);
  foe("sear", "bat", 1290, 10010);
  item("ally", "Inazuma", 1150, 10160);
  doorway(960, 9520, 10160, "blazing", { breakBy: "wall", id: "wallhaki4", hides: { x: 840, y: 9520, w: 120, h: 640 } });
  item("stat", "haki4", 900, 10160, "Haki Fragment", ["wallhaki4"]);

  // 22. Warden's Armory: a foundry run in three movements over open lava.
  // Every bounce and fling covers about 240px, so the line keeps one beat throughout.
  addZone({
    id: "forge",
    name: "Warden’s Armory",
    floor: 4,
    scene: 4,
    biome: "blazing",
    x: 3720,
    y: 9520,
    w: 3360,
    h: 760,
    goal: "Cross the foundry to the chest",
    flow: "east",
    annexes: [{ x: 3720, y: 9240, w: 3360, h: 280 }], // the ore walk overhead
  });
  carve(3600, 9320, 240, 520, "blazing");
  fill(3720, 9960, 240, 320, "blazing");
  // First movement: Clawline, fling, Clawline
  pit(3960, 10180, 800, "lava", 100);
  haz(4200, 9850, "ring", 44);
  haz(4620, 9850, "ring", 44);
  fill(4760, 9960, 200, 320, "blazing");
  // Second: three wings
  pit(4960, 10180, 900, "lava", 100);
  wingmould(5160, 9985);
  wingmould(5400, 9985);
  wingmould(5640, 9985);
  fill(5860, 9960, 200, 320, "blazing");
  // Third: both together, with a blade for the last bounce
  pit(6060, 10180, 800, "lava", 100);
  haz(6290, 9850, "ring", 44);
  wingmould(6500, 9985);
  saw(6695, 10005, 6745, 10005, 2.4, 24);
  fill(6960, 9960, 120, 320, "blazing");
  item("chest", "Double", 7015, 9960, "Double Jump");
  carve(6860, 10280, 100, 80, "mirror");
  gate(6860, 9960, 100, 64, "mirror", { openWhen: ["Double"], look: "seal", label: "Prism Shaft" });
  // Kick up the end wall to the ore walk, which runs straight home to the hub
  carve(3720, 9240, 3360, 160, "blazing");
  carve(6940, 9400, 140, 120, "blazing");
  plat(3960, 9380, 2900, "ledge", { biome: "blazing" });
  gate(3860, 9240, 52, 160, "blazing", { openWhen: ["Double"], look: "seal", label: "Double Jump" });
  sign(6900, 9800, "↑ Way back to Magma Hub");
  item("stat", "meat4", 6780, 9380, "Hidden Meat");

  // 23. Light-Light Labyrinth: the optional gauntlet. It runs back west under the foundry
  // and lets out above the Cauldron, so finishing it is never a detour.
  addZone({
    id: "lab",
    name: "Light-Light Labyrinth",
    floor: 4,
    scene: 4,
    biome: "mirror",
    x: 3760,
    y: 10360,
    w: 3320,
    h: 640,
    goal: "Go west through the mirrors for the Light Crest (optional)",
    flow: "west",
    annexes: [{ x: 6860, y: 10280, w: 100, h: 80 }, { x: 3600, y: 10560, w: 160, h: 200 }],
  });
  fill(6780, 10760, 300, 240, "mirror");
  sign(6980, 10692, "← The long way home", true);
  // A low hall with one prism to read
  fill(6360, 10360, 360, 200, "mirror");
  pit(6340, 10920, 440, "lava", 80);
  plat(6430, 10760, 240, "ledge", { style: "truss", biome: "mirror" });
  haz(6550, 10760, "laser", 190);
  fill(6140, 10760, 200, 240, "mirror");
  // Ring, wing, ring
  pit(5160, 10920, 980, "lava", 80);
  haz(5900, 10650, "ring", 44);
  wingmould(5690, 10785);
  haz(5330, 10650, "ring", 44);
  fill(4980, 10760, 180, 240, "mirror");
  // Wing, orb, ring, home
  pit(4040, 10920, 940, "lava", 80);
  wingmould(4780, 10785);
  haz(4540, 10780, "orb", 44);
  haz(4190, 10650, "ring", 44);
  fill(3760, 10760, 280, 240, "mirror");
  item("chest", "Light", 3900, 10760, "Light");
  carve(3160, 10560, 600, 200, "mirror");
  sign(3560, 10692, "← Boiling Cauldron");
  foe("lab", "silt", 3440, 10760);
  foe("lab", "bat", 3500, 10620);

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
    goal: "Break through Magellan’s defense",
    flow: "down",
    arenaId: "cauldron",
  });
  plat(2480, 11320, 180, "ledge", { style: "truss" });
  plat(3300, 11320, 180, "ledge", { style: "truss" });
  carve(2800, 11960, 360, 400, "freezing");
  carve(2800, 11480, 360, 480, "blazing");
  gate(2800, 11480, 360, 64, "blazing", { openWhen: ["clear:cauldron"], look: "hatch", label: "Cauldron Floor" });
  arenas.push({
    id: "cauldron",
    x: 2380,
    y: 10840,
    w: 1200,
    h: 640,
    triggerX: 2980,
    waves: [["venom"]],
    doors: grille(2800, 10680, 360),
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
    goal: "You’re poisoned. Go west and find shelter",
    flow: "west",
  });
  foe("frozen", "white", 3440, 12920);
  foe("frozen", "toll", 3540, 12920);
  // They are guarding something: the far wall is only packed ice
  doorway(3760, 12360, 12920, "freezing", { breakBy: "wall", id: "wallhaki6", hides: { x: 3880, y: 12360, w: 160, h: 560 } });
  carve(3880, 12360, 160, 560, "freezing");
  item("stat", "haki6", 3912, 12920, "Haki Fragment", ["wallhaki6"]);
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
    goal: "Rest here, then keep going west",
    flow: "west",
  });
  plat(2140, 12720, 320, "ledge", { style: "archBridge" });
  cell(5, 2320, 12960);
  // The roost on the bridge never comes down to the bench
  foe("glacier", "bat", 2170, 12500);
  foe("glacier", "veil", 2480, 12500);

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
    goal: "Follow the hinges out and back down to the trapdoor",
    flow: "down",
  });
  carve(1840, 12440, 240, 520, "freezing");
  pit(1000, 14036, 960, "ice-pit");
  // Three falls of the same hinge: two beats, a crossing, three beats.
  plat(1700, 13080, 260, "rest");
  plat(1400, 13170, 170, "flip", { style: "crystal", flipPeriod: 3.6, flipOffset: 0 });
  plat(1150, 13270, 170, "flip", { style: "crystal", flipPeriod: 3.6, flipOffset: 1.8 });
  // A shelf of ice roofs the lower hall, so no missed hinge falls straight to the
  // trapdoor. The way down is out over the crossing and back underneath.
  fill(560, 13560, 480, 80, "freezing");
  fill(1040, 13600, 440, 40, "freezing");
  pit(1060, 13556, 400, "ice-pit");
  haz(1390, 13430, "ring", 44);
  wingmould(1590, 13550);
  plat(1750, 13780, 190, "rest");
  plat(1490, 13850, 170, "flip", { style: "crystal", flipPeriod: 3.6, flipOffset: 0 });
  plat(1230, 13900, 170, "flip", { style: "crystal", flipPeriod: 3.6, flipOffset: 2.4 });
  plat(970, 13950, 170, "flip", { style: "crystal", flipPeriod: 3.6, flipOffset: 1.5 });
  fill(560, 13880, 120, 200, "freezing");
  sign(660, 13812, "↓ Hidden Trapdoor · 5.5");
  // The climb to Frostbyte Cavern: crystal shelf, ring, then the chimney walls
  carve(1080, 12440, 360, 320, "freezing");
  plat(1440, 12860, 175, "ledge", { style: "crystal" });
  item("stat", "meat5", 1588, 12860, "Hidden Meat");
  haz(1260, 12930, "orb", 44);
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
    goal: "Take the Ice Crest and open the way back up (optional)",
    flow: "west",
  });
  item("chest", "Ice", 880, 12600, "Ice");
  foe("frost", "white", 900, 12600);
  foe("frost", "bat", 960, 12430);
  item("switch", "Short45", 1500, 12600, "Level 4 Shortcut Lever");
  doorway(680, 12040, 12600, "freezing", { breakBy: "wall", id: "wallhaki5", hides: { x: 560, y: 12040, w: 120, h: 560 } });
  item("stat", "haki5", 622, 12600, "Haki Fragment", ["wallhaki5"]);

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
    goal: "Reach the stage and ask Ivankov for a cure",
    flow: "east",
  });
  plat(1060, 15010, 190, "ledge", { style: "archBridge" });
  plat(1560, 15010, 210, "ledge", { style: "archBridge" });
  item("story", "Ivankov", 1360, 15160, "Ivankov");
  sign(2120, 15092, "↓ Secret Tunnel · Level 6");
  carve(1960, 15160, 320, 960, "eternal");
  gate(1960, 15160, 320, 64, "newkama", { openWhen: ["Burst"], look: "seal", label: "Secret Tunnel · Level 6 ↓" });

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
    goal: "Go down to the lowest floor",
    flow: "down",
  });
  fill(1720, 16560, 600, 320, "eternal");
  fill(2320, 16680, 180, 200, "eternal");
  fill(2500, 16780, 180, 100, "eternal");
  foe("abyss", "silt", 2600, 16760);
  foe("abyss", "bat", 2520, 16560);

  // 31. Eternal Hub (Clean Updraft well to Forgotten Wing — NO staggeredShaft!)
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
    goal: "Go east to the deepest cells. The old wing below is optional",
    flow: "east",
  });
  cell(6, 2880, 16880);
  sign(3260, 16812, "↓ Forgotten Wing", true);
  carve(3080, 16880, 360, 480, "eternal");
  wingmould(3260, 17280);
  wingmould(3260, 17040);
  foe("eternal", "bat", 3230, 16640);
  foe("eternal", "veil", 3400, 16700);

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
    goal: "Beat the Tallyman",
    flow: "hub",
    arenaId: "forgotten",
  });
  item("chest", "Dark", 3520, 17920, "Dark", ["clear:forgotten"]);
  // A torn wall hangs into the wing. Kick up its face and on through the well.
  fill(3440, 17360, 80, 440, "eternal");
  doorway(2680, 17360, 17920, "eternal", { breakBy: "wall", id: "wallarm6", hides: { x: 2520, y: 17360, w: 160, h: 560 } });
  item("stat", "arm6", 2600, 17920, "Armament Infusion", ["wallarm6"]);
  arenas.push({
    id: "forgotten",
    x: 2560,
    y: 17360,
    w: 1160,
    h: 560,
    triggerX: 3140,
    waves: [
      ["bat", "bat", "bat"],
      ["wick", "wick"],
      ["toll", "veil", "silt"],
      ["tally"],
    ],
    doors: grille(3080, 17160, 360),
    clearMsg: "The Tallyman’s count is broken · Dark-Dark Crest unlocked!",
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
    goal: "Swing east for Silk Soar. Jinbe is caged up high (optional)",
    flow: "east",
  });
  fill(3680, 17000, 260, 120, "eternal");
  carve(3940, 17120, 1080, 240, "eternal");
  pit(3940, 17120, 1080, "abyss", 240);
  // Ring, wing, ring across open dark
  haz(4280, 16890, "ring", 44);
  wingmould(4485, 17025);
  haz(4840, 16890, "ring", 44);
  fill(5020, 17000, 300, 120, "eternal");
  // High mezzanine where Jinbe waits, a double jump up
  plat(3960, 16710, 260, "ledge", { style: "archBridge" });
  item("ally", "Jinbe", 4090, 16710);
  item("chest", "Soar", 5140, 17000, "Silk Soar");
  doorway(5200, 16320, 17000, "eternal", { openWhen: ["Soar"], look: "seal", label: "Silk Soar" });
  lintel(3640, 16320, 16880, "eternal", 300, 80);

  // 34. Ace's Empty Cell (Safe Silk-Soar Practice Spire + Vivre Card + Act II Chimney Breach!)
  addZone({
    id: "ace",
    name: "Ace’s Cell",
    floor: 7,
    scene: 7,
    biome: "eternal",
    x: 5320,
    y: 16440,
    w: 2600,
    h: 760,
    goal: "Check the Vivre Card, then fly up the chimney",
    flow: "up",
  });
  // Safe horizontal Clawline + grounded Silk Soar practice balcony!
  plat(5480, 16820, 260, "ledge", { style: "archBridge" });
  haz(5860, 16780, "ring", 44);
  sign(5600, 17132, "↑ Hold Up + Clawline to soar");
  item("story", "Flame", 6120, 17200, "Vivre Card");
  cell("6B", 6520, 17200);
  sign(7560, 17132, "↑ Soar up the chimney");
  foe("ace", "wick", 6960, 17200);
  foe("ace", "white", 7120, 17200);
  foe("ace", "bat", 7060, 17030);
  // Golden Silk-Soar Launch Beacon straight UP into Act II Lockdown Switchback (NO passive wind!)
  haz(7560, 17200, "soar", 900, { w: 160, top: 16260 });
  gate(7200, 16400, 720, 64, "alert", { openWhen: ["Flame", "Soar"], look: "seal", label: "Red Alert Chimney Seal" });

  // ============================================================================
  // ACT II · HIGH-INTENSITY LOCKDOWN SWITCHBACK (x = 7,200 .. 8,800, y = 9,280 .. 16,440)
  // 1,600px-WIDE 6-SECTOR DIAGONAL ASCENDING CHASE! Every horizontal move climbs UPWARD
  // away from the rising purple venom (~220 px/s player climb vs 62–94 px/s venom — 100% doable!).
  // ZERO passive updrafts — pure Clawline, Wingmould, Saw-Pogo, Wall-Kick & Silk Soar flow!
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
    goal: "Climb. Blue ledges hold the venom back",
    flow: "up",
  });
  // --- SECTOR 1 (y: 16260 → 15220 · EASTWARD Clawline + Saw-Pogo!) ---
  plat(7240, 16260, 260, "ledge", { biome: "alert" });
  haz(7680, 16120, "ring", 44);
  wingmould(7940, 15980);
  haz(8180, 15790, "ring", 44);
  saw(8060, 16040, 8340, 16040, 2.4, 24);
  plat(8440, 15660, 320, "rest", { biome: "alert" }); // Sector 1 Sanctuary!
  // Kick up the outer wall to the next sector

  // --- SECTOR 2 · the wing ladder. Four bounces that double back on themselves ---
  plat(8300, 15240, 330, "ledge", { style: "truss", biome: "alert" });
  wingmould(8080, 15140);
  wingmould(7870, 15050);
  wingmould(8070, 14960);
  wingmould(7860, 14870);
  plat(7560, 14740, 140, "crumble", { biome: "alert" });
  plat(7220, 14500, 280, "rest", { biome: "alert" }); // Sector 2 Sanctuary!
  haz(7360, 14500, "soar", 620, { w: 140, top: 13880 });
  sign(7360, 14430, "↑ Soar from the ledge");

  // --- SECTOR 3 · the relay. A lock, a moving deck, then back over your own path ---
  plat(7460, 13880, 240, "ledge", { style: "truss", biome: "alert" });
  haz(8010, 13780, "ring", 44);
  plat(8170, 13660, 170, "ledge", {
    style: "truss",
    motionX: { base: 8200, range: 60, period: 3.2 },
    biome: "alert",
  });
  wingmould(8070, 13540);
  wingmould(8270, 13440);
  plat(8440, 13260, 320, "rest", { biome: "alert" }); // Sector 3 Sanctuary!

  // --- SECTOR 4 · the laser shelf, then a glide of wings down its far side ---
  plat(8300, 12840, 330, "ledge", { style: "truss", biome: "alert" });
  plat(7940, 12720, 260, "ledge", { style: "truss", biome: "alert" });
  haz(8070, 12720, "laser", 160);
  wingmould(7760, 12620);
  wingmould(7580, 12530, 7680, 12530, 3.2);
  plat(7200, 13080, 260, "rest", { biome: "alert" }); // Optional detour shelf into Blackbeard's Clash!
  sign(7320, 13012, "← Blackbeard’s Clash (Dark Crest)", true);
  plat(7220, 12360, 280, "rest", { biome: "alert" }); // Sector 4 Sanctuary!
  spring(7320, 12360, -1860, 160); // Rockets cleanly up to Sector 5 (11840)!

  // --- SECTOR 5 · a running jump in, and the last lock pulls you out ---
  plat(7440, 11840, 260, "ledge", { biome: "alert" });
  haz(8090, 11700, "ring", 44);
  wingmould(8280, 11690);
  wingmould(8080, 11600);
  haz(8370, 11480, "ring", 44);
  plat(8420, 11340, 320, "rest", { biome: "alert" }); // Sector 5 Sanctuary!

  // --- SECTOR 6 · everything the shaft has taught, in one breath ---
  plat(8280, 10780, 350, "ledge", { style: "truss", biome: "alert" });
  haz(8030, 10640, "ring", 44);
  wingmould(7840, 10640);
  wingmould(8040, 10550);
  wingmould(7840, 10460);
  haz(7560, 10340, "ring", 44);
  plat(7220, 10240, 300, "rest", { biome: "alert" }); // Sector 6 Launch Altar!
  // Final Silk-Soar / Wingmould breach straight up into Security Landing (y: 9240)!
  carve(7200, 8680, 280, 600, "alert");
  haz(7410, 10240, "soar", 1000, { w: 150, top: 9240 });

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
    goal: "Hold your ground (optional)",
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
      ["shield", "wolf"],
      ["axe", "toll"],
      ["bat", "veil", "white", "white"],
      ["axe", "shield", "wolf"],
    ],
    doors: [{ x: 7144, y: 12880, w: 32, h: 200 }],
    clearMsg: "Blackbeard’s crew pushed back!",
  });

  walls.push([7120, 12520, 80, 360, "eternal"]);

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
    goal: "Rest here, then take the cargo lift to the east",
    flow: "east",
  });
  cell(7, 7640, 9240);
  // The sentry box: he holds the block and will not step off it
  fill(7760, 9160, 240, 80, "alert");
  foe("landing", "shield", 7880, 9160);
  foe("landing", "bat", 7900, 8960);
  sign(7996, 9172, "Cargo Lift →");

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
    goal: "Start the lift and hold it until it reaches the top",
    flow: "up",
    arenaId: "lift",
  });
  plat(8040, 9236, 840, "lift", { id: "cargo-lift" });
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
      ["bat", "bat", "wolf"],
      ["shield", "white"],
      ["axe", "veil", "bat"],
      ["wolf", "wick", "wolf"],
      ["axe", "shield"],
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
    goal: "Rest here. The wardens are waiting to the west",
    flow: "west",
  });
  cell("7B", 7880, 6080);

  addZone({
    id: "duo",
    name: "Warden’s Stand",
    floor: 9,
    scene: 4,
    biome: "alert",
    x: 6560,
    y: 5480,
    w: 1160,
    h: 600,
    goal: "Beat Hannyabal and Minorhinoceros",
    flow: "up",
    arenaId: "duo",
  });
  plat(6960, 5945, 160, "ledge", { style: "truss" });
  plat(7190, 5845, 200, "ledge", { style: "truss" });
  plat(7460, 5945, 160, "ledge", { style: "truss" });
  carve(6840, 4440, 360, 1040, "alert");
  gate(6840, 5440, 360, 64, "alert", { openWhen: ["clear:duo"], look: "hatch", label: "Riot Ascent Hatch" });
  // Clean Silk-Soar breach up to Riot Landing (NO passive wind!)
  haz(7040, 5945, "soar", 945, { w: 140, top: 5000, need: "clear:duo" });
  wingmould(7020, 5260);
  arenas.push({
    id: "duo",
    x: 6580,
    y: 5480,
    w: 1120,
    h: 600,
    triggerX: 7500,
    waves: [["hanny"]],
    doors: [{ x: 7704, y: 5880, w: 32, h: 200 }],
    clearMsg: "The Wardens fall! Soar straight up to The Great Riot!",
  });

  walls.push([7680, 5480, 80, 400, "alert"]);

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
    goal: "Rest here, then climb into the riot",
    flow: "up",
  });
  cell(8, 7480, 5000);
  sign(7880, 4932, "↑ The Great Riot");
  // The riot spills down to the foot of the tiers
  foe("station", "guard", 8300, 5000);
  foe("station", "toll", 8470, 5000);
  foe("station", "wolf", 8780, 5000);
  foe("station", "bat", 8640, 4780);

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
    goal: "Climb up through the riot",
    flow: "up",
    arenaId: "riot",
  });
  // Tier 1 (y: 4440 · rampart climb)
  fill(7840, 4440, 1240, 80, "alert");
  // Torn ramparts hang under each deck. Kick up them, or soar.
  fill(7840, 4520, 160, 360, "alert");
  foe("riot", "guard", 8560, 4440);
  foe("riot", "shield", 8820, 4440);

  // Tier 2 (y: 3880): soar out over the edge and catch the lock, then swing west
  fill(7200, 3880, 480, 80, "alert");
  fill(8160, 3880, 480, 80, "alert");
  fill(8480, 3960, 160, 360, "alert");
  haz(8540, 3800, "ring", 44);
  wingmould(7990, 3830);
  haz(7690, 3805, "ring", 44);

  // Tier 3 (y: 3320 · Horizontal Clawline Ring Slingshot)
  fill(7640, 3320, 1440, 80, "alert");
  fill(7640, 3400, 160, 360, "alert");
  haz(7780, 3220, "ring", 44);
  // The riot makes its stand here. Torn walls frame a door at either end of the deck.
  fill(7640, 2840, 80, 280, "alert");
  arenas.push({
    id: "riot",
    x: 7760,
    y: 2920,
    w: 720,
    h: 400,
    triggerX: 7958,
    waves: [
      ["guard", "guard", "axe", "guard"],
      ["wolf", "white", "white", "bat"],
      ["toll", "axe", "veil", "bat"],
      ["axe", "white", "shield", "silt"],
    ],
    doors: [
      { x: 7664, y: 3120, w: 32, h: 200 },
      { x: 8490, y: 3200, w: 32, h: 120 },
      ...grille(7760, 2796, 480, 56),
    ],
    clearMsg: "The riot breaks! The way up is clear",
  });

  // Tier 4 (y: 2760 · one deck of three hinges, turning over in a wave)
  // A permanent landing gives the player a full cycle to watch them.
  fill(7200, 2760, 560, 80, "alert");
  fill(8240, 2760, 400, 80, "alert");
  fill(8480, 2840, 160, 360, "alert");
  haz(8520, 2680, "ring", 44);
  plat(8082, 2760, 158, "flip", { style: "truss", flipPeriod: 3.8, flipOffset: 1.27 });
  plat(7921, 2760, 158, "flip", { style: "truss", flipPeriod: 3.8, flipOffset: 0.64 });
  plat(7760, 2760, 158, "flip", { style: "truss", flipPeriod: 3.8, flipOffset: 0 });

  // Tier 5 (y: 2200 · Abyssal Threshold!)
  fill(7640, 2200, 1440, 80, "alert");
  haz(7780, 2110, "ring", 44);
  haz(7540, 2760, "soar", 580, { w: 140, top: 2180 });
  plat(7680, 2180, 420, "ledge", { biome: "alert" });
  foe("riot", "wolf", 8500, 2200);
  foe("riot", "white", 8680, 2200);
  foe("riot", "bat", 8600, 2040);
  sign(8880, 2132, "Abyssal Threshold →");

  // ============================================================================
  // GRAND FINALE · ESCAPE THE ABYSS (Authentic Silksong Act 3 Rising-Lava Climax!)
  // 4 Sweeping Horizontal + Vertical Chapters with Chapter Sanctuary Breathers:
  //   Ch. 1 · Magma Foundry Sprint (threshold, Eastward + Lava Eruption!)
  //   Ch. 2 · The Void Lake Relay (bulkhead lower, 2,880px Westward Clawline/Wingmould/Saw Dash!)
  //   Ch. 3 · Cogwork & Skullwing Ascent (bulkhead upper, Flip-Platforms + Moving Ferry + Silk-Soar Cancel!)
  //   Ch. 4 · The Spiked Silk-Soar Chimney to 0m Daylight!
  // ============================================================================
  // 40A. Abyssal Threshold — the last quiet room, and the mouth of the drop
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
    goal: "Rest here, then drop into the dark",
    flow: "down",
  });
  carve(9000, 1800, 160, 400, "eternal");
  // The basin of the void lake is this hall's ceiling
  fill(9080, 1680, 640, 40, "alert");
  fill(9680, 1720, 120, 520, "eternal");
  fill(9080, 2200, 480, 40, "eternal");
  fill(9800, 2200, 160, 40, "eternal");
  cell("8B", 9180, 2200);
  sign(9470, 2132, "↓ The Throat");

  // 40A-2. The Throat. You fall past nothing, land in the dark, and wake what lives there.
  // Three stages climb back out: ribs (wings), teeth (a kicked chimney), and the gullet.
  addZone({
    id: "throat",
    name: "The Throat",
    floor: 10,
    scene: 7,
    biome: "eternal",
    x: 9400,
    y: 2440,
    w: 920,
    h: 2720,
    goal: "Climb. Blue ledges hold the lava back for a breath",
    flow: "up",
    annexes: [{ x: 9160, y: 2280, w: 560, h: 200 }, { x: 9160, y: 2440, w: 200, h: 2720 }],
  });
  carve(9560, 2200, 120, 240, "eternal");
  carve(9160, 2280, 520, 160, "eternal");
  carve(9160, 2440, 160, 2720, "eternal");
  carve(9280, 4920, 160, 240, "eternal");
  fill(9320, 2440, 440, 80, "eternal"); // the mouth never opens onto the climb
  carve(9760, 2320, 560, 120, "eternal");
  carve(9760, 2280, 200, 40, "eternal");
  carve(9960, 2200, 200, 280, "eternal");
  sign(9330, 5092, "Up is the only way out →");

  // Stage 1 · Ribs
  plat(10120, 4920, 200, "ledge", { biome: "eternal" });
  haz(9880, 4780, "ring", 44);
  wingmould(9690, 4775);
  plat(9400, 4600, 170, "rest", { biome: "eternal" });
  wingmould(9770, 4500);
  wingmould(9970, 4410);
  wingmould(9770, 4320);
  wingmould(9970, 4230);
  plat(10120, 4100, 200, "rest", { biome: "eternal" });

  // Stage 2 · Teeth: kick up the chimney past two blades that never share a side
  fill(10000, 3520, 80, 440, "eternal");
  saw(10250, 3850, 10110, 3850, 3, 22);
  saw(10250, 3670, 10110, 3670, 3, 22, 0.9);
  plat(9880, 3520, 200, "rest", { biome: "eternal" });
  haz(9640, 3390, "ring", 44);
  wingmould(9480, 3400);
  wingmould(9670, 3310);
  plat(9400, 3080, 160, "rest", { biome: "eternal" });

  // Stage 3 · The gullet
  plat(9640, 2860, 120, "crumble", { biome: "eternal" });
  haz(9990, 2680, "ring", 44);
  wingmould(10190, 2700);
  wingmould(10010, 2595);
  plat(9780, 2470, 170, "rest", { biome: "eternal" });

  // Out through the hall floor, and one last quiet bench before the lake
  cell("8C", 9870, 2200);
  haz(9860, 1940, "ring", 44);
  plat(9920, 1985, 190, "crumble", { biome: "eternal" });
  spring(10040, 1985, -1480, -200);
  plat(9720, 1720, 260, "rest", { biome: "eternal" });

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
    goal: "Bounce off the wings and ride the hot air to the surface",
    flow: "up",
  });
  // Dramatic 240px Spiked Silk-Soar Daylight Chimney bursting straight out to Surface Doors (y=560)!
  carve(7560, 560, 240, 160, "gates");
  // Structural divider between Chapter 2 (Void Lake) & Chapter 3 (Cogwork Spire)
  fill(7840, 1240, 1880, 40, "alert");
  pit(7840, 1636, 1760, "lava", 44);

  // --- CHAPTER 2: THE VOID LAKE RELAY (East 9720 → West 7320 · Diagonally Ascending Horizontal Relay!) ---
  haz(9430, 1590, "ring", 44);
  wingmould(9230, 1595);
  wingmould(8985, 1590);
  haz(8620, 1510, "ring", 44);
  wingmould(8415, 1565);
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
  haz(7890, 1060, "ring", 44);
  wingmould(8090, 1090);
  wingmould(8320, 1090, 8320, 1050, 2.8);
  wingmould(8540, 1070);
  plat(8740, 1140, 200, "rest", { biome: "alert" }); // Chapter 3 Sanctuary Breather!
  // Then the same line home, higher and longer
  plat(9040, 1040, 170, "crumble", { biome: "alert" });
  haz(8780, 920, "ring", 44);
  wingmould(8580, 930);
  wingmould(8350, 930);
  haz(8050, 895, "ring", 44);

  // --- CHAPTER 4: THE SPIKED SILK-SOAR CHIMNEY TO 0m DAYLIGHT (x: 7520..7840, y: 960 ↑↑↑ 560!) ---
  plat(7520, 960, 320, "rest", { biome: "gates" }); // Golden Summit Altar bathed in 0m surface light!
  haz(7680, 960, "soar", 400, { w: 140, top: 560 });
  // Dramatic side thorns flanking the chimney lips (safe 180px center lane at x: 7590..7770!)
  pit(7470, 680, 90, "spikes", 28);
  pit(7800, 680, 90, "spikes", 28);
  // Fallback recovery ledge & Void Orb if player cancels Soar early (zero soft-lock!)
  plat(7300, 845, 150, "ledge", { style: "truss", biome: "alert" });
  haz(7520, 745, "orb", 44);
  sign(7680, 886, "↑ Up + Jump to daylight");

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
    goal: "Rest here. The gates are to the east",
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
    goal: "Hold Magellan off until the ship arrives",
    openSky: true,
    flow: "east",
    arenaId: "gates",
  });
  // The collapsed ends of the pier open on the sea, never on the vault below.
  carve(8280, 560, 160, 80, "gates", true);
  carve(9520, 560, 160, 80, "gates", true);
  pit(8280, 614, 160, "abyss", 26);
  pit(9520, 614, 160, "abyss", 26);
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
    clearMsg: "Magellan is down on one knee. Board the Navy ship!",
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
    [1800, 16240, 84, 320, "eternal"],
    [2380, 16340, 84, 340, "eternal"],
    [7920, 920, 68, 360, "alert"],
    [8860, 920, 68, 360, "alert"],
  ] as const) {
    landmark("abyssMonolith", mx, my, mw, mh, b, { layer: "back" });
  }
  for (const [tx, ty, tw, th, b] of [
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

  for (const wall of walls) fill(...wall);

  // Vault the flat ceilings. Rock hangs lower beside walls and lifts over every
  // launch, ring and high ledge, so no jump line is ever pinched.
  const noise = (n: number) => {
    const v = Math.sin(n * 127.1) * 43758.5453;
    return v - Math.floor(v);
  };
  const flat = new Set(["dock", "last", "gates", "shaft", "lift", "riot", "bulkhead", "threshold", "throat"]);
  zones.forEach((z, zi) => {
    if (flat.has(z.id) || z.h < 480) return;
    const r0 = Math.floor(z.y / TILE);
    const c1 = Math.floor(z.x / TILE);
    const c2 = Math.ceil((z.x + z.w) / TILE);
    const open = (c: number, r: number) => !solidGrid[r * COLS + c];
    const drops: number[] = [];
    for (let c = c1; c < c2; c++) {
      const x = (c + 0.5) * TILE;
      // An opening overhead, or a neighbor's lower ceiling, stays untouched.
      let shut = false;
      for (let d = -2; d <= 2; d++) if (open(c + d, r0 - 1)) shut = true;
      if (shut || !open(c, r0)) {
        drops.push(0);
        continue;
      }
      let floor = r0;
      while (floor < ROWS && open(c, floor)) floor++;
      let limit = floor * TILE - 340;
      for (const p of platforms) {
        const reach = p.motionX ? p.motionX.range : 0;
        if (x > p.x - reach - 90 && x < p.x + p.w + reach + 90 && p.y > z.y && p.y < z.y + z.h + 40)
          limit = Math.min(limit, p.y - 330);
      }
      for (const h of hazards) {
        const hx1 = Math.min(h.x, h.x2 ?? h.x);
        const hx2 = Math.max(h.x + (h.type === "retract" ? (h.w ?? 0) : 0), h.x2 ?? h.x);
        if (h.y < z.y || h.y > z.y + z.h + 40) continue;
        const launch = h.type === "spring" || h.type === "soar" || h.type === "updraft";
        const drift = launch ? Math.abs(h.vx ?? 0) * 0.9 : 0;
        const side = launch ? 130 : 110;
        if (x < hx1 - side - ((h.vx ?? 0) < 0 ? drift : 0) || x > hx2 + side + ((h.vx ?? 0) > 0 ? drift : 0)) continue;
        if (launch || h.type === "boulder" || h.type === "icicle" || h.type === "laser") limit = -1;
        else if (h.type === "ring" || h.type === "orb" || h.type === "wingmould" || h.type === "saw")
          limit = Math.min(limit, Math.min(h.y, h.y2 ?? h.y) - 230);
      }
      for (const lm of landmarks)
        if (lm.chainH && Math.abs(lm.x + lm.w / 2 - x) < 70) limit = -1;
      const wall = (dir: number) => {
        for (let d = 1; d <= 3; d++) if (!open(c + dir * d, r0 + 1)) return 4 - d;
        return 0;
      };
      const cell = (c + zi * 31) / 5;
      const u = cell - Math.floor(cell);
      const wave = noise(Math.floor(cell)) * (1 - u) + noise(Math.floor(cell) + 1) * u;
      const want = Math.max(Math.round(wave * 3.4 - 0.7), wall(-1), wall(1));
      drops.push(Math.max(0, Math.min(want, Math.floor((limit - z.y) / TILE))));
    }
    // One-tile teeth read as noise. Hold each step for at least two tiles.
    for (let i = 1; i < drops.length - 1; i++)
      if (drops[i] > drops[i - 1] && drops[i] > drops[i + 1]) drops[i] = Math.max(drops[i - 1], drops[i + 1]);
    drops.forEach((d, i) => {
      for (let r = r0; r < r0 + d; r++) solidGrid[r * COLS + c1 + i] = 1;
    });
  });

  // Nothing is dressed onto thin air. Each prop needs rock under its whole foot (or
  // over its chain). It slides to the nearest place that has it, or is left out.
  const stone = (x: number, y: number) => {
    const c = Math.floor(x / TILE);
    const r = Math.floor(y / TILE);
    return c < 0 || r < 0 || c >= COLS || r >= ROWS || solidGrid[r * COLS + c] === 1;
  };
  const FOOTED = new Set<LandmarkKind>(["portalArch", "gothicPillar", "brazier", "crystalSpire", "harborLamp"]);
  const seated = landmarks.filter((lm) => {
    if (lm.chainH) {
      const x = lm.x + lm.w / 2;
      for (let up = 0; up <= 620; up += 4)
        if (stone(x, lm.y - up)) {
          lm.chainH = up + 6;
          return true;
        }
      return false;
    }
    if (!FOOTED.has(lm.kind)) return true;
    const foot = lm.y + lm.h;
    const holds = (x: number) => {
      for (let u = -6; u <= lm.w + 6; u += 8) if (!stone(x + u, foot + 6) || stone(x + u, foot - 14)) return false;
      return !specialSolids.some((g) => g.x < x + lm.w + 6 && g.x + g.w > x - 6 && g.y < foot + 6 && g.y + g.h > foot - 40);
    };
    for (let d = 0; d <= 260; d += 10)
      for (const side of [1, -1])
        if (holds(lm.x + d * side)) {
          lm.x += d * side;
          return true;
        }
    return false;
  });
  landmarks.length = 0;
  landmarks.push(...seated);

  // Nothing hangs in empty air: find the nearest wall, ceiling or floor.
  const supports: Support[] = [];
  const rock = (x: number, y: number) => {
    const c = Math.floor(x / TILE);
    const r = Math.floor(y / TILE);
    return c < 0 || r < 0 || c >= COLS || r >= ROWS || solidGrid[r * COLS + c] === 1;
  };
  const cast = (x: number, y: number, dx: number, dy: number, max: number) => {
    for (let d = 0; d <= max; d += 4) if (rock(x + dx * d, y + dy * d)) return d;
    return Infinity;
  };
  const hang = (x: number, y: number, biome: Biome) => {
    const up = cast(x, y - 2, 0, -1, 1000);
    supports.push({ kind: "chain", x, y1: y - Math.min(up + 6, 520), y2: y, fade: up > 520, biome });
  };
  for (const p of platforms) {
    if (p.motion || p.motionX || p.kind === "lift" || p.kind === "edge") continue;
    const biome = p.biome ?? "crimson";
    const left = cast(p.x, p.y + 14, -1, 0, 150);
    const right = cast(p.x + p.w, p.y + 14, 1, 0, 150);
    if (left <= 150) supports.push({ kind: "bracket", x: p.x, y1: p.y, y2: p.y + 28, reach: -left, biome });
    if (right <= 150) supports.push({ kind: "bracket", x: p.x + p.w, y1: p.y, y2: p.y + 28, reach: right, biome });
    if (left <= 150 || right <= 150) continue;
    const iron = p.style === "truss" || p.kind === "flip" || biome === "alert";
    const down = cast(p.x + p.w / 2, p.y + 30, 0, 1, 720);
    if (down <= (iron ? 90 : 720)) {
      const legs = p.w >= 260 ? [0.22, 0.78] : [0.5];
      for (const u of legs) {
        const x = p.x + p.w * u;
        supports.push({ kind: "pillar", x, y1: p.y + 24, y2: p.y + 30 + Math.min(720, cast(x, p.y + 30, 0, 1, 720)), biome });
      }
    } else {
      hang(p.x + 18, p.y + 4, biome);
      hang(p.x + p.w - 18, p.y + 4, biome);
    }
  }
  for (const h of hazards) {
    const z = zones.find((zn) => h.x >= zn.x && h.x <= zn.x + zn.w && h.y >= zn.y && h.y <= zn.y + zn.h);
    const biome = z?.biome ?? "alert";
    if (h.type === "ring") hang(h.x, h.y - 18, biome);
    else if (h.type === "saw") {
      const sideways = Math.abs((h.x2 ?? h.x) - h.x) > Math.abs((h.y2 ?? h.y) - h.y);
      if (sideways) {
        hang(h.x, h.y, biome);
        hang(h.x2 ?? h.x, h.y2 ?? h.y, biome);
      } else hang(h.x, Math.min(h.y, h.y2 ?? h.y), biome);
    }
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
    abyssTriggerX: 9700,
    abyssStartY: 5540,
    abyssTopY: 560,
    abyssLeftX: 7280,
    abyssRightX: 10320,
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
    grid: { solid: solidGrid, biome: biomeGrid },
    supports,
  };
}

export const world: WorldData = buildWorld();
export const springs = world.hazards.filter((h) => h.type === "spring");

export function zoneAt(x: number, y: number): Zone {
  for (const z of world.zones) {
    if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z;
  }
  for (const z of world.zones)
    for (const a of z.annexes ?? [])
      if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) return z;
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

/** Who is locked up here and on which floor, from the top down. */
export const captives = world.items
  .filter((i) => Object.hasOwn(allies, i.id))
  .map((i) => [i.id, zoneAt(i.x, i.y).floor] as const)
  .sort((a, b) => a[1] - b[1]);
