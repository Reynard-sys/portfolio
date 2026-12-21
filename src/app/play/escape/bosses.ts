export type BossId =
  | "blugori"
  | "garmr"
  | "rhino"
  | "manticore"
  | "minotaurus"
  | "hannyabal"
  | "magellan";

export type BossExposedKind =
  | "wedged"
  | "overheat"
  | "exhausted"
  | "recoil"
  | "dazed"
  | "perched";

export type BossPhase = 1 | 2 | 3;

export type AntiPogoMove =
  | "anchorSkyHook"
  | "frostFangSnap"
  | "steamVentEruption"
  | "scorpionTailVault"
  | "kanaboSkyPunt"
  | "kessuiHeliParry"
  | "hydraSkyFangs";

export const ANTI_POGO_MOVES: Readonly<Record<BossId, AntiPogoMove>> = {
  blugori: "anchorSkyHook",
  garmr: "frostFangSnap",
  rhino: "steamVentEruption",
  manticore: "scorpionTailVault",
  minotaurus: "kanaboSkyPunt",
  hannyabal: "kessuiHeliParry",
  magellan: "hydraSkyFangs",
};

export type BossMove =
  | AntiPogoMove
  | "idle"
  | "stagger"
  | "roar"
  | "reposition"
  // Floor 0 — Blugori Alpha (5 bespoke moves)
  | "keelPlow"
  | "harpoonReel"
  | "butcherWedge"
  | "anchorPendulum"
  | "prisonBellYank"
  // Floor 1 — Garmr (5 bespoke moves)
  | "fangFeint"
  | "perchPounce"
  | "glacialBreath"
  | "rimeCaltrops"
  | "phantomPack"
  // Floor 2 — Minorhinoceros (5 bespoke moves)
  | "hornPlow"
  | "boilerRicochet"
  | "gauntletGeysers"
  | "anvilFlop"
  | "volcanicUppercut"
  // Floor 3 — Manticore Matriarch (6 bespoke moves)
  | "scytheSkim"
  | "perchPounceManticore"
  | "venomSnare"
  | "mirageTwinDive"
  | "siroccoGale"
  | "mirageChorus"
  // Floor 4 — Minotaurus (6 bespoke moves)
  | "tempoSmash"
  | "ironBatting"
  | "seismicVault"
  | "kanaboCyclone"
  | "bullGore"
  | "awakenedFrenzy"
  // Floor 5 — Vice Warden Hannyabal (6 bespoke moves)
  | "kashaWheel"
  | "poleVaultCrescent"
  | "usurperRiposte"
  | "scissorWaltz"
  | "heliLancer"
  | "scorchingSpiral"
  // Floor 6 — Chief Warden Magellan (7 bespoke moves)
  | "hydraTriple"
  | "venomRoad"
  | "chloroMines"
  | "dokuFugu"
  | "kinjiteWall"
  | "demonClaws"
  | "verdictPillars";

export type ActiveBossMove = Exclude<BossMove, "idle" | "stagger" | "roar" | "reposition" | AntiPogoMove>;

const counters = new Set<BossMove>(Object.values(ANTI_POGO_MOVES));

export function isAntiPogoMove(move: BossMove): move is AntiPogoMove {
  return counters.has(move);
}

/** Only advertise a parry for a strike or projectile, never an arena hazard. */
export function isMoveParryable(move: BossMove): boolean {
  switch (move) {
    case "idle":
    case "stagger":
    case "roar":
    case "reposition":
    case "kinjiteWall":
    case "verdictPillars":
    case "chloroMines":
    case "venomSnare":
    case "glacialBreath":
    case "rimeCaltrops":
      return false;
    default:
      return true;
  }
}

export type BossMoveWeight = {
  move: ActiveBossMove;
  w: number;
  rangeMin?: number;
  rangeMax?: number;
  /** Per-move cooldown in seconds to prevent spamming signature moves. */
  cooldown?: number;
  /** Marks a 2-mask heavy commitment so two heavy moves never chain back-to-back. */
  heavy?: boolean;
  /** Marks close melee pressure so bosses interleave spacing/ranged variety. */
  melee?: boolean;
};

export type BossMovePose =
  | "idle"
  | "roar"
  | "stagger"
  | "reposition"
  | "dash"
  | "cleave"
  | "dive"
  | "channel"
  | "parry"
  | "spin";

export type BossConfig = {
  id: BossId;
  floor: number;
  name: string;
  title: string;
  hp: number;
  antiPogoMove: AntiPogoMove;
  phases: [phase2Hp: number, phase3Hp: number];
  phaseNames: [string, string, string];
  staggerCombo: number;
  staggerTotal: number;
  staggerDur: number;
  /** Stalk / hover speed by phase index (0-based: P1, P2, P3). */
  speed: [number, number, number];
  /** Neutral breathing window [min, max] seconds between moves by phase index. */
  neutralDur: [[number, number], [number, number], [number, number]];
  /** Preferred dueling distance during neutral footwork (prevents face-hugging spam). */
  preferredRange: number;
  /** Allows crisp non-damaging back-hop / flourish when crowded post-punish. */
  canReposition?: boolean;
  /** Base telegraph windup seconds (scales gently in higher phases). */
  windup: number;
  /** Base post-attack recovery seconds (scales gently in higher phases). */
  recovery: number;
  scale: number;
  primary: string;
  accent: string;
  flying?: boolean;
  /** Rolling shell deflects front slashes & rewards pogoing (Minorhinoceros). */
  rollBounce?: boolean;
  /** Minorhinoceros internal boiler overheats every N moves -> 1.35s 1.5x vuln kneel. */
  boilerLimit?: number;
  /** Slams drop ceiling debris (Minotaurus). */
  slamDebris?: boolean;
  /** Rising poison tide flag (disabled on clean flat arena). */
  poisonTide?: boolean;
  /** Telegraphed slams/cleaves/counters deal 2 masks. */
  heavyDamage: boolean;
  /** Signature opener triggered immediately after a phase transition roar. */
  phaseOpeners: Record<2 | 3, ActiveBossMove>;
  movesByPhase: Record<number, BossMoveWeight[]>;
};

export const BOSS_CONFIGS: BossConfig[] = [
  {
    id: "blugori",
    antiPogoMove: ANTI_POGO_MOVES.blugori,
    floor: 0,
    name: "Blugori Alpha",
    title: "Horned Butcher",
    hp: 42,
    phases: [27, 13],
    phaseNames: ["Cellblock Butcher", "Iron Tides", "Blood Frenzy"],
    staggerCombo: 6,
    staggerTotal: 11,
    staggerDur: 2.8,
    speed: [76, 92, 108],
    neutralDur: [
      [0.76, 1.05],
      [0.58, 0.84],
      [0.46, 0.68],
    ],
    preferredRange: 250,
    canReposition: true,
    windup: 0.52,
    recovery: 0.62,
    scale: 1.65,
    primary: "#386890",
    accent: "#60f6ff",
    heavyDamage: true,
    phaseOpeners: { 2: "anchorPendulum", 3: "prisonBellYank" },
    movesByPhase: {
      1: [
        { move: "keelPlow", w: 3.0, rangeMin: 110, melee: true },
        { move: "harpoonReel", w: 2.8, rangeMin: 170, cooldown: 4.5 },
        { move: "butcherWedge", w: 2.8, rangeMax: 310, heavy: true, melee: true, cooldown: 3.5 },
      ],
      2: [
        { move: "keelPlow", w: 2.5, rangeMin: 110, melee: true },
        { move: "harpoonReel", w: 2.5, rangeMin: 160, cooldown: 4.5 },
        { move: "butcherWedge", w: 2.5, rangeMax: 310, heavy: true, melee: true, cooldown: 3.5 },
        { move: "anchorPendulum", w: 2.7, cooldown: 7.0, heavy: true },
      ],
      3: [
        { move: "keelPlow", w: 2.3, rangeMin: 110, melee: true },
        { move: "harpoonReel", w: 2.3, rangeMin: 160, cooldown: 4.5 },
        { move: "butcherWedge", w: 2.3, rangeMax: 310, heavy: true, melee: true, cooldown: 3.5 },
        { move: "anchorPendulum", w: 2.7, cooldown: 7.0, heavy: true },
        { move: "prisonBellYank", w: 2.6, cooldown: 8.0 },
      ],
    },
  },
  {
    id: "garmr",
    antiPogoMove: ANTI_POGO_MOVES.garmr,
    floor: 1,
    name: "Garmr",
    title: "Subzero Pack Commander",
    hp: 52,
    phases: [34, 16],
    phaseNames: ["Frost Fang", "Permafrost Hunt", "Blizzard Pack"],
    staggerCombo: 7,
    staggerTotal: 13,
    staggerDur: 2.7,
    speed: [104, 122, 140],
    neutralDur: [
      [0.66, 0.98],
      [0.50, 0.74],
      [0.40, 0.60],
    ],
    preferredRange: 270,
    canReposition: true,
    windup: 0.44,
    recovery: 0.56,
    scale: 1.55,
    primary: "#2a5580",
    accent: "#9be8ff",
    heavyDamage: true,
    phaseOpeners: { 2: "rimeCaltrops", 3: "phantomPack" },
    movesByPhase: {
      1: [
        { move: "fangFeint", w: 3.0, rangeMax: 330, melee: true },
        { move: "perchPounce", w: 2.9, heavy: true, cooldown: 3.2 },
        { move: "glacialBreath", w: 2.6, rangeMin: 140, cooldown: 5.0 },
      ],
      2: [
        { move: "fangFeint", w: 2.6, rangeMax: 330, melee: true },
        { move: "perchPounce", w: 2.7, heavy: true, cooldown: 3.0 },
        { move: "glacialBreath", w: 2.2, rangeMin: 140, cooldown: 5.0 },
        { move: "rimeCaltrops", w: 2.6, cooldown: 7.0 },
      ],
      3: [
        { move: "fangFeint", w: 2.4, rangeMax: 330, melee: true },
        { move: "perchPounce", w: 2.7, heavy: true, cooldown: 3.0 },
        { move: "glacialBreath", w: 2.2, rangeMin: 140, cooldown: 5.0 },
        { move: "rimeCaltrops", w: 2.4, cooldown: 7.0 },
        { move: "phantomPack", w: 2.7, cooldown: 8.5, heavy: true },
      ],
    },
  },
  {
    id: "rhino",
    antiPogoMove: ANTI_POGO_MOVES.rhino,
    floor: 2,
    name: "Minorhinoceros",
    title: "Armored Boiling Juggernaut",
    hp: 62,
    phases: [40, 19],
    phaseNames: ["Iron Hide", "Pressure Surge", "Molten Stampede"],
    staggerCombo: 7,
    staggerTotal: 14,
    staggerDur: 2.6,
    speed: [74, 90, 106],
    neutralDur: [
      [0.82, 1.06],
      [0.60, 0.78],
      [0.48, 0.66],
    ],
    preferredRange: 290,
    windup: 0.52,
    recovery: 0.64,
    scale: 1.75,
    primary: "#7a3022",
    accent: "#ff8c4e",
    rollBounce: true,
    boilerLimit: 3,
    heavyDamage: true,
    phaseOpeners: { 2: "anvilFlop", 3: "volcanicUppercut" },
    movesByPhase: {
      1: [
        { move: "hornPlow", w: 3.0, heavy: true, melee: true, cooldown: 3.0 },
        { move: "boilerRicochet", w: 3.0, cooldown: 4.0 },
        { move: "gauntletGeysers", w: 2.7, rangeMax: 360, cooldown: 4.5 },
      ],
      2: [
        { move: "hornPlow", w: 2.4, heavy: true, melee: true, cooldown: 3.0 },
        { move: "boilerRicochet", w: 2.6, cooldown: 4.0 },
        { move: "gauntletGeysers", w: 2.3, rangeMax: 360, cooldown: 4.5 },
        { move: "anvilFlop", w: 2.7, heavy: true, cooldown: 6.5 },
      ],
      3: [
        { move: "hornPlow", w: 2.2, heavy: true, melee: true, cooldown: 3.0 },
        { move: "boilerRicochet", w: 2.4, cooldown: 4.0 },
        { move: "gauntletGeysers", w: 2.3, rangeMax: 360, cooldown: 4.5 },
        { move: "anvilFlop", w: 2.7, heavy: true, cooldown: 6.5 },
        { move: "volcanicUppercut", w: 2.6, heavy: true, cooldown: 7.5 },
      ],
    },
  },
  {
    id: "manticore",
    antiPogoMove: ANTI_POGO_MOVES.manticore,
    floor: 3,
    name: "Manticore Matriarch",
    title: "Phantom of the Scorched Dunes",
    hp: 70,
    phases: [46, 21],
    phaseNames: ["Dune Stalker", "Mirage Hunt", "Sirocco Wrath"],
    staggerCombo: 7,
    staggerTotal: 14,
    staggerDur: 2.5,
    speed: [110, 128, 146],
    neutralDur: [
      [0.72, 0.96],
      [0.54, 0.74],
      [0.42, 0.60],
    ],
    preferredRange: 240,
    canReposition: true,
    windup: 0.44,
    recovery: 0.62,
    scale: 1.72,
    primary: "#8a5a26",
    accent: "#ffd166",
    flying: true,
    heavyDamage: true,
    phaseOpeners: { 2: "mirageTwinDive", 3: "mirageChorus" },
    movesByPhase: {
      1: [
        { move: "scytheSkim", w: 3.0, melee: true },
        { move: "perchPounceManticore", w: 3.0, heavy: true, cooldown: 3.0 },
        { move: "venomSnare", w: 2.7, cooldown: 6.5 },
      ],
      2: [
        { move: "scytheSkim", w: 2.5, melee: true },
        { move: "perchPounceManticore", w: 2.5, heavy: true, cooldown: 3.0 },
        { move: "venomSnare", w: 2.4, cooldown: 6.5 },
        { move: "mirageTwinDive", w: 2.8, heavy: true, cooldown: 7.5 },
        { move: "siroccoGale", w: 2.6, cooldown: 8.5 },
      ],
      3: [
        { move: "scytheSkim", w: 2.3, melee: true },
        { move: "perchPounceManticore", w: 2.2, heavy: true, cooldown: 3.0 },
        { move: "venomSnare", w: 2.2, cooldown: 6.5 },
        { move: "mirageTwinDive", w: 2.6, heavy: true, cooldown: 7.0 },
        { move: "siroccoGale", w: 2.3, cooldown: 8.5 },
        { move: "mirageChorus", w: 2.8, heavy: true, cooldown: 10.0 },
      ],
    },
  },
  {
    id: "minotaurus",
    antiPogoMove: ANTI_POGO_MOVES.minotaurus,
    floor: 4,
    name: "Minotaurus",
    title: "Awakened Jailer Beast",
    hp: 80,
    phases: [52, 24],
    phaseNames: ["Jailer Beast", "Iron Rampage", "Awakened Fury"],
    staggerCombo: 8,
    staggerTotal: 15,
    staggerDur: 2.5,
    speed: [92, 112, 128],
    neutralDur: [
      [0.64, 0.88],
      [0.52, 0.72],
      [0.44, 0.62],
    ],
    preferredRange: 255,
    windup: 0.44,
    recovery: 0.62,
    scale: 1.92,
    primary: "#3f5a30",
    accent: "#9bf060",
    slamDebris: true,
    heavyDamage: true,
    phaseOpeners: { 2: "kanaboCyclone", 3: "awakenedFrenzy" },
    movesByPhase: {
      1: [
        { move: "tempoSmash", w: 3.2, rangeMax: 290, heavy: true, melee: true },
        { move: "ironBatting", w: 2.8, rangeMin: 160, cooldown: 6.0 },
        { move: "seismicVault", w: 2.8, heavy: true, cooldown: 4.0 },
      ],
      2: [
        { move: "tempoSmash", w: 2.7, rangeMax: 290, heavy: true, melee: true },
        { move: "ironBatting", w: 2.6, rangeMin: 150, cooldown: 5.8 },
        { move: "seismicVault", w: 2.5, heavy: true, cooldown: 4.0 },
        { move: "kanaboCyclone", w: 2.8, cooldown: 7.5 },
        { move: "bullGore", w: 2.7, rangeMin: 140, melee: true, cooldown: 6.2 },
      ],
      3: [
        { move: "tempoSmash", w: 2.5, rangeMax: 290, heavy: true, melee: true },
        { move: "ironBatting", w: 2.4, rangeMin: 150, cooldown: 5.5 },
        { move: "seismicVault", w: 2.6, heavy: true, cooldown: 4.2 },
        { move: "kanaboCyclone", w: 2.5, cooldown: 7.2 },
        { move: "bullGore", w: 2.5, rangeMin: 140, melee: true, cooldown: 6.0 },
        { move: "awakenedFrenzy", w: 2.8, heavy: true, cooldown: 11.0 },
      ],
    },
  },
  {
    id: "hannyabal",
    antiPogoMove: ANTI_POGO_MOVES.hannyabal,
    floor: 5,
    name: "Vice Warden Hannyabal",
    title: "Blood-Flame Usurper",
    hp: 90,
    phases: [59, 27],
    phaseNames: ["Kessui Duelist", "Crimson Ambition", "Blazing Usurper"],
    staggerCombo: 8,
    staggerTotal: 16,
    staggerDur: 2.4,
    speed: [112, 132, 150],
    neutralDur: [
      [0.62, 0.80],
      [0.46, 0.62],
      [0.36, 0.50],
    ],
    preferredRange: 270,
    canReposition: true,
    windup: 0.42,
    recovery: 0.54,
    scale: 1.80,
    primary: "#8c1d3d",
    accent: "#ff4e72",
    heavyDamage: true,
    phaseOpeners: { 2: "scissorWaltz", 3: "scorchingSpiral" },
    movesByPhase: {
      1: [
        { move: "kashaWheel", w: 3.0, melee: true },
        { move: "poleVaultCrescent", w: 3.0, heavy: true, melee: true },
        { move: "usurperRiposte", w: 2.2, rangeMax: 260, cooldown: 6.5 },
      ],
      2: [
        { move: "kashaWheel", w: 2.6, melee: true },
        { move: "poleVaultCrescent", w: 2.6, heavy: true, melee: true },
        { move: "usurperRiposte", w: 2.0, rangeMax: 260, cooldown: 6.5 },
        { move: "scissorWaltz", w: 2.8, cooldown: 6.2 },
        { move: "heliLancer", w: 2.8, heavy: true, cooldown: 5.8 },
      ],
      3: [
        { move: "kashaWheel", w: 2.5, melee: true },
        { move: "poleVaultCrescent", w: 2.5, heavy: true, melee: true },
        { move: "usurperRiposte", w: 1.9, rangeMax: 260, cooldown: 6.5 },
        { move: "scissorWaltz", w: 2.6, cooldown: 6.0 },
        { move: "heliLancer", w: 2.6, heavy: true, cooldown: 5.5 },
        { move: "scorchingSpiral", w: 2.8, heavy: true, cooldown: 10.0 },
      ],
    },
  },
  {
    id: "magellan",
    antiPogoMove: ANTI_POGO_MOVES.magellan,
    floor: 6,
    name: "Chief Warden Magellan",
    title: "Venom Demon of Absolute Justice",
    hp: 110,
    phases: [72, 33],
    phaseNames: ["Executioner", "Venom Demon", "Hell's Judgment"],
    staggerCombo: 9,
    staggerTotal: 17,
    staggerDur: 2.4,
    speed: [88, 106, 124],
    neutralDur: [
      [0.80, 1.00],
      [0.60, 0.76],
      [0.46, 0.60],
    ],
    preferredRange: 300,
    windup: 0.44,
    recovery: 0.60,
    scale: 2.15,
    primary: "#5b1c8a",
    accent: "#d580ff",
    poisonTide: false,
    heavyDamage: true,
    phaseOpeners: { 2: "kinjiteWall", 3: "verdictPillars" },
    movesByPhase: {
      1: [
        { move: "hydraTriple", w: 3.1, rangeMax: 320, melee: true },
        { move: "venomRoad", w: 3.0, rangeMin: 150, heavy: true, cooldown: 4.5 },
        { move: "chloroMines", w: 2.8, cooldown: 7.0 },
        { move: "dokuFugu", w: 2.1, rangeMax: 260, cooldown: 7.0 },
      ],
      2: [
        { move: "hydraTriple", w: 2.6, rangeMax: 320, melee: true },
        { move: "venomRoad", w: 2.6, rangeMin: 150, heavy: true, cooldown: 4.5 },
        { move: "chloroMines", w: 2.4, cooldown: 7.0 },
        { move: "dokuFugu", w: 1.9, rangeMax: 260, cooldown: 7.0 },
        { move: "kinjiteWall", w: 2.9, heavy: true, cooldown: 9.0 },
        { move: "demonClaws", w: 2.8, heavy: true, cooldown: 7.5 },
      ],
      3: [
        { move: "hydraTriple", w: 2.5, rangeMax: 320, melee: true },
        { move: "venomRoad", w: 2.5, rangeMin: 150, heavy: true, cooldown: 4.5 },
        { move: "chloroMines", w: 2.2, cooldown: 7.0 },
        { move: "dokuFugu", w: 1.8, rangeMax: 260, cooldown: 7.5 },
        { move: "kinjiteWall", w: 2.6, heavy: true, cooldown: 9.0 },
        { move: "demonClaws", w: 2.6, heavy: true, cooldown: 7.5 },
        { move: "verdictPillars", w: 3.0, heavy: true, cooldown: 11.0 },
      ],
    },
  },
];

export const BOSS_BY_ID: Record<BossId, BossConfig> = BOSS_CONFIGS.reduce(
  (acc, cfg) => {
    acc[cfg.id] = cfg;
    return acc;
  },
  {} as Record<BossId, BossConfig>,
);

/** Returns the 1-based boss phase (1, 2, or 3) for the given remaining HP. */
export function getBossPhase(cfg: BossConfig, hp: number): BossPhase {
  if (hp <= cfg.phases[1]) return 3;
  if (hp <= cfg.phases[0]) return 2;
  return 1;
}

/** Semantic visual pose bucket for sprite rigs and telegraph renderers. */
export function bossMovePose(move: BossMove): BossMovePose {
  switch (move) {
    case "idle":
      return "idle";
    case "roar":
      return "roar";
    case "stagger":
      return "stagger";
    case "reposition":
      return "reposition";
    case "keelPlow":
    case "fangFeint":
    case "hornPlow":
    case "boilerRicochet":
    case "scytheSkim":
    case "bullGore":
    case "venomRoad":
      return "dash";
    case "anchorSkyHook":
    case "kanaboSkyPunt":
    case "hydraSkyFangs":
    case "butcherWedge":
    case "gauntletGeysers":
    case "volcanicUppercut":
    case "tempoSmash":
    case "ironBatting":
    case "awakenedFrenzy":
    case "hydraTriple":
    case "demonClaws":
      return "cleave";
    case "frostFangSnap":
    case "scorpionTailVault":
    case "anchorPendulum":
    case "perchPounce":
    case "anvilFlop":
    case "perchPounceManticore":
    case "mirageTwinDive":
    case "mirageChorus":
    case "seismicVault":
    case "poleVaultCrescent":
    case "heliLancer":
      return "dive";
    case "kessuiHeliParry":
    case "kanaboCyclone":
    case "kashaWheel":
      return "spin";
    case "usurperRiposte":
    case "dokuFugu":
      return "parry";
    case "steamVentEruption":
    default:
      return "channel";
  }
}

export const CLEAVE_STEP = 64;
export const cleaveReach = (id: BossId) =>
  id === "minotaurus" ? 180 : id === "magellan" ? 190 : id === "blugori" ? 160 : 152;
export const lungeTime = (cfg: BossConfig) =>
  cfg.rollBounce ? 0.56 : cfg.id === "blugori" ? 0.52 : cfg.id === "hannyabal" ? 0.48 : 0.42;
export const lungeSpeed = (cfg: BossConfig, phase: number) =>
  cfg.id === "blugori"
    ? 640
    : cfg.rollBounce
      ? 680
      : cfg.id === "magellan"
        ? 760 + phase * 30
        : 720 + phase * 36;
