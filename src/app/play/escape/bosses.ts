export type BossId =
  | "blugori"
  | "garmr"
  | "rhino"
  | "manticore"
  | "minotaurus"
  | "hannyabal"
  | "magellan";

export type BossMove =
  | "idle"
  | "sweep"
  | "lunge"
  | "leapSlam"
  | "wallDive"
  | "barrage"
  | "pillars"
  | "parry"
  | "special"
  | "stagger"
  | "roar";

export type BossMoveWeight = {
  move: Exclude<BossMove, "idle" | "stagger" | "roar">;
  w: number;
  rangeMin?: number;
  rangeMax?: number;
};

export type BossConfig = {
  id: BossId;
  floor: number;
  name: string;
  title: string;
  hp: number;
  /** HP thresholds where boss advances to Phase 2 (and Phase 3 if length 2). E.g. [9] means <=9 is P2; [29, 14] means <=29 is P2, <=14 is P3. */
  phases: number[];
  phaseNames: string[];
  staggerCombo: number;
  staggerTotal: number;
  staggerDur: number;
  /** Walk/hover speed by phase index (0-based: P1, P2, P3). */
  speed: number[];
  /** Base telegraph windup seconds (scales tighter in higher phases). */
  windup: number;
  /** Base post-attack recovery seconds (scales tighter in higher phases). */
  recovery: number;
  scale: number;
  primary: string;
  accent: string;
  flying?: boolean;
  /** Rolling charge bounces off walls & is pogo-safe on Minorhinoceros. */
  rollBounce?: boolean;
  /** Slams drop ceiling debris in P2+ (Minotaurus). */
  slamDebris?: boolean;
  /** Phase 2+ triggers rising Poison Tide & Phase 3 ceiling collapse (Magellan). */
  poisonTide?: boolean;
  /** Telegraphed slams/pillars/parry-counters deal 2 masks. */
  heavyDamage: boolean;
  movesByPhase: Record<number, BossMoveWeight[]>;
};

export const BOSS_CONFIGS: BossConfig[] = [
  {
    id: "blugori",
    floor: 0,
    name: "Blugori Alpha",
    title: "Horned Butcher",
    hp: 42,
    phases: [21],
    phaseNames: ["Cellblock Butcher", "Blood Frenzy"],
    staggerCombo: 6,
    staggerTotal: 12,
    staggerDur: 2.8,
    speed: [74, 96],
    windup: 0.44,
    recovery: 0.50,
    scale: 1.65,
    primary: "#386890",
    accent: "#60f6ff",
    heavyDamage: true,
    movesByPhase: {
      1: [
        { move: "sweep", w: 3.0, rangeMax: 250 },
        { move: "leapSlam", w: 2.5 },
        { move: "lunge", w: 2.2 },
      ],
      2: [
        { move: "sweep", w: 2.8, rangeMax: 250 },
        { move: "leapSlam", w: 2.6 },
        { move: "lunge", w: 2.6 },
        { move: "special", w: 2.8 },
      ],
    },
  },
  {
    id: "garmr",
    floor: 1,
    name: "Garmr",
    title: "Subzero Pack Commander",
    hp: 52,
    phases: [26],
    phaseNames: ["Frost Fang", "Blizzard Hunt"],
    staggerCombo: 7,
    staggerTotal: 13,
    staggerDur: 2.7,
    speed: [96, 122],
    windup: 0.38,
    recovery: 0.44,
    scale: 1.55,
    primary: "#2a5580",
    accent: "#9be8ff",
    heavyDamage: true,
    movesByPhase: {
      1: [
        { move: "lunge", w: 3.0 },
        { move: "wallDive", w: 2.8 },
        { move: "barrage", w: 2.8 },
      ],
      2: [
        { move: "lunge", w: 2.8 },
        { move: "wallDive", w: 3.0 },
        { move: "barrage", w: 2.8 },
        { move: "special", w: 2.8 },
      ],
    },
  },
  {
    id: "rhino",
    floor: 2,
    name: "Minorhinoceros",
    title: "Armored Boiling Juggernaut",
    hp: 62,
    phases: [31],
    phaseNames: ["Iron Hide", "Molten Stampede"],
    staggerCombo: 7,
    staggerTotal: 14,
    staggerDur: 2.6,
    speed: [86, 112],
    windup: 0.36,
    recovery: 0.42,
    scale: 1.75,
    primary: "#7a3022",
    accent: "#ff8c4e",
    rollBounce: true,
    heavyDamage: true,
    movesByPhase: {
      1: [
        { move: "lunge", w: 3.2 },
        { move: "barrage", w: 2.6 },
        { move: "leapSlam", w: 2.6 },
        { move: "sweep", w: 2.4, rangeMax: 230 },
      ],
      2: [
        { move: "lunge", w: 3.6 },
        { move: "barrage", w: 2.6 },
        { move: "leapSlam", w: 2.8 },
        { move: "special", w: 2.8 },
        { move: "sweep", w: 2.2, rangeMax: 230 },
      ],
    },
  },
  {
    id: "manticore",
    floor: 3,
    name: "Manticore Matriarch",
    title: "Phantom of the Scorched Dunes",
    hp: 70,
    phases: [46, 23],
    phaseNames: ["Dune Stalker", "Mirage Hunt", "Sirocco Wrath"],
    staggerCombo: 7,
    staggerTotal: 14,
    staggerDur: 2.6,
    speed: [108, 130, 152],
    windup: 0.35,
    recovery: 0.38,
    scale: 1.72,
    primary: "#8a5a26",
    accent: "#ffd166",
    flying: true,
    heavyDamage: true,
    movesByPhase: {
      1: [
        { move: "barrage", w: 2.8 },
        { move: "leapSlam", w: 2.6 },
        { move: "lunge", w: 2.8 },
        { move: "special", w: 2.4 },
      ],
      2: [
        { move: "barrage", w: 2.4 },
        { move: "leapSlam", w: 2.8 },
        { move: "lunge", w: 2.8 },
        { move: "pillars", w: 2.6 },
        { move: "special", w: 2.6 },
      ],
      3: [
        { move: "barrage", w: 2.4 },
        { move: "leapSlam", w: 2.8 },
        { move: "lunge", w: 2.8 },
        { move: "pillars", w: 2.6 },
        { move: "special", w: 2.8 },
        { move: "parry", w: 2.0, rangeMax: 220 },
      ],
    },
  },
  {
    id: "minotaurus",
    floor: 4,
    name: "Minotaurus",
    title: "Awakened Jailer Beast",
    hp: 80,
    phases: [54, 27],
    phaseNames: ["Jailer Beast", "Iron Rampage", "Awakened Fury"],
    staggerCombo: 8,
    staggerTotal: 15,
    staggerDur: 2.5,
    speed: [114, 138, 162],
    windup: 0.32,
    recovery: 0.34,
    scale: 1.92,
    primary: "#3f5a30",
    accent: "#9bf060",
    slamDebris: true,
    heavyDamage: true,
    movesByPhase: {
      1: [
        { move: "sweep", w: 3.2, rangeMax: 260 },
        { move: "leapSlam", w: 2.8 },
        { move: "lunge", w: 2.8 },
      ],
      2: [
        { move: "sweep", w: 3.0, rangeMax: 260 },
        { move: "leapSlam", w: 3.0 },
        { move: "lunge", w: 2.8 },
        { move: "barrage", w: 2.6 },
        { move: "special", w: 2.5 },
      ],
      3: [
        { move: "sweep", w: 2.8, rangeMax: 260 },
        { move: "leapSlam", w: 3.0 },
        { move: "lunge", w: 3.0 },
        { move: "barrage", w: 2.6 },
        { move: "special", w: 3.0 },
      ],
    },
  },
  {
    id: "hannyabal",
    floor: 5,
    name: "Vice Warden Hannyabal",
    title: "Blood-Flame Usurper",
    hp: 90,
    phases: [60, 30],
    phaseNames: ["Kessui Duelist", "Crimson Ambition", "Blazing Usurper"],
    staggerCombo: 8,
    staggerTotal: 16,
    staggerDur: 2.4,
    speed: [118, 144, 168],
    windup: 0.28,
    recovery: 0.30,
    scale: 1.80,
    primary: "#8c1d3d",
    accent: "#ff4e72",
    heavyDamage: true,
    movesByPhase: {
      1: [
        { move: "lunge", w: 3.0 },
        { move: "wallDive", w: 2.8 },
        { move: "sweep", w: 2.8 },
      ],
      2: [
        { move: "lunge", w: 2.8 },
        { move: "wallDive", w: 2.8 },
        { move: "sweep", w: 2.8 },
        { move: "pillars", w: 2.8 },
        { move: "parry", w: 2.2, rangeMax: 220 },
      ],
      3: [
        { move: "lunge", w: 2.8 },
        { move: "wallDive", w: 2.6 },
        { move: "sweep", w: 2.6 },
        { move: "pillars", w: 2.8 },
        { move: "parry", w: 2.0, rangeMax: 220 },
        { move: "special", w: 3.2 },
      ],
    },
  },
  {
    id: "magellan",
    floor: 6,
    name: "Chief Warden Magellan",
    title: "Venom Demon of Absolute Justice",
    hp: 110,
    phases: [74, 37],
    phaseNames: ["Executioner", "Venom Demon", "Hell's Judgment"],
    staggerCombo: 9,
    staggerTotal: 17,
    staggerDur: 2.5,
    speed: [108, 136, 164],
    windup: 0.26,
    recovery: 0.28,
    scale: 2.15,
    primary: "#5b1c8a",
    accent: "#d580ff",
    poisonTide: false,
    heavyDamage: true,
    movesByPhase: {
      1: [
        { move: "lunge", w: 3.0 },
        { move: "leapSlam", w: 2.8 },
        { move: "barrage", w: 2.8 },
      ],
      2: [
        { move: "lunge", w: 2.8 },
        { move: "leapSlam", w: 2.8 },
        { move: "barrage", w: 2.6 },
        { move: "special", w: 3.0 },
        { move: "parry", w: 2.2, rangeMax: 230 },
      ],
      3: [
        { move: "lunge", w: 2.8 },
        { move: "leapSlam", w: 2.6 },
        { move: "barrage", w: 2.6 },
        { move: "special", w: 2.8 },
        { move: "sweep", w: 3.2 },
        { move: "parry", w: 2.0, rangeMax: 230 },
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
export function getBossPhase(cfg: BossConfig, hp: number): number {
  if (cfg.phases.length >= 2 && hp <= cfg.phases[1]) return 3;
  if (cfg.phases.length >= 1 && hp <= cfg.phases[0]) return 2;
  return 1;
}
