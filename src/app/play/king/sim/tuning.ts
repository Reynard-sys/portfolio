import type { FoeKind } from "./types";

/** Every number that decides how the game feels, in one place. Units, seconds, hull points. */
export const HERO = {
  length: 6.2,
  speed: 17,
  /** Radians a second at full rudder. */
  turn: 4.4,
  /** How fast the hull picks up and loses way. */
  grip: 4.2,
  /** Share of the thrust that follows the stick instead of the bow, so a dodge answers at once. */
  strafe: 0.4,
  hp: 6,
  rations: 1,
  rationHeal: 2,
  eat: 0.7,
  hurtShare: 0.5,
  hurtRadius: 0.85,
  mercy: 0.9,
};
export const DASH = { time: 0.24, speed: 54, safe: 0.19, wait: 1, perfect: 0.17 };
export const GUARD = { window: 0.24, reach: 4.6, whiff: 0.75, wait: 0.12 };
export const GUNS = {
  damage: 2,
  speed: 66,
  life: 0.68,
  reload: 0.82,
  chaserReload: 0.5,
  /** |sin| of the angle between bow and target above which the whole side fires. */
  abeam: 0.62,
  barrels: [3, 3, 4, 5],
};
export const WILL = { max: 100, cast: 50, hit: 1.6, perfect: 18, parry: 12, graze: 3 };
export const BUFFER = { dash: 0.14, guard: 0.08, fire: 0.16, fruit: 0.14, ration: 0.2 };

export type FoeStats = {
  hp: number; length: number; speed: number; turn: number; radius: number; coins: number; bounty: number;
};
export const FOES: Record<FoeKind, FoeStats> = {
  cutter: { hp: 8, length: 4.8, speed: 13.5, turn: 2.6, radius: 1.3, coins: 2, bounty: 6 },
  brig: { hp: 22, length: 7.4, speed: 11, turn: 1.7, radius: 1.7, coins: 5, bounty: 15 },
  mortar: { hp: 14, length: 5.8, speed: 7, turn: 1.3, radius: 2, coins: 4, bounty: 12 },
  rammer: { hp: 20, length: 6.6, speed: 12, turn: 2.1, radius: 1.7, coins: 5, bounty: 15 },
  powder: { hp: 5, length: 4.4, speed: 16, turn: 2.4, radius: 1.5, coins: 2, bounty: 8 },
  warship: { hp: 74, length: 12, speed: 7, turn: 0.9, radius: 2.7, coins: 14, bounty: 45 },
  seaking: { hp: 64, length: 8, speed: 0, turn: 5, radius: 3.4, coins: 12, bounty: 50 },
  turret: { hp: 34, length: 5, speed: 0, turn: 1.8, radius: 2.6, coins: 5, bounty: 20 },
  axehand: { hp: 440, length: 14, speed: 11, turn: 1.5, radius: 3.2, coins: 26, bounty: 120 },
  gatekeeper: { hp: 880, length: 15, speed: 9, turn: 1.4, radius: 3.6, coins: 36, bounty: 200 },
  admiral: { hp: 2050, length: 16, speed: 9, turn: 1.3, radius: 3.7, coins: 48, bounty: 320 },
  reynard: { hp: 2900, length: 13, speed: 16, turn: 2.6, radius: 3, coins: 0, bounty: 1000 },
};
/** Hulls grow with the seas, as your guns do. Bosses are tuned on their own. */
export const TOUGHER = [1.4, 2.4, 3.4];
/** Attacks that may run at once in each sea. */
export const TOKENS = [
  { light: 3, heavy: 2 },
  { light: 4, heavy: 3 },
  { light: 4, heavy: 4 },
];
export type Difficulty = "supernova" | "emperor";
export const DIFFICULTY: Record<Difficulty, { name: string; detail: string; shot: number; warn: number; hp: number }> = {
  supernova: { name: "Supernova", detail: "The intended fight. Learn the patterns.", shot: 1.12, warn: 1, hp: 1 },
  emperor: { name: "Emperor", detail: "Faster shots, shorter warnings, tougher hulls.", shot: 1.28, warn: 0.86, hp: 1.3 },
};
