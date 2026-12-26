import type { Save, Sea } from "./sim/sea";
import { ISLES } from "./sim/map";
import { CREW, FRUITS, REFITS, RELICS, REYNARD_MARKS, SHIPS } from "./sim/story";
import { DIFFICULTY } from "./sim/tuning";
import type { Quality } from "./view/toon";

/** Everything this game keeps on the device. A blocked or full storage only costs the memory. */
function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") as T | null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
const SCORE = "grand-line:king-voyage";
export type Settings = { sound: number; music: number; shake: number; quality: Quality | "auto"; calm: boolean };
export const DEFAULTS: Settings = { sound: 0.8, music: 0.55, shake: 0.8, quality: "auto", calm: false };
export function loadSettings(): Settings {
  const s = read<Partial<Settings>>("king:settings");
  const level = (k: "sound" | "music" | "shake") => (Number.isFinite(s?.[k]) ? Math.min(1, Math.max(0, s![k]!)) : DEFAULTS[k]);
  return {
    sound: level("sound"), music: level("music"), shake: level("shake"), calm: s?.calm === true,
    quality: (["auto", "low", "medium", "high"] as const).find((q) => q === s?.quality) ?? "auto",
  };
}
export const saveSettings = (s: Settings) => write("king:settings", s);

const VERSION = 1;
const slot = (daily: string) => (daily ? "king:daily" : "king:voyage");
type StoredSave = Omit<Save, "ship"> & { ship?: Save["ship"] | "heron" | "night" };
type Slot = { version: number; daily: string; save: StoredSave };
/** A damaged save must not take the title screen down with it. */
function sound(v: StoredSave | undefined): v is Save {
  const isle = (id: unknown) => ISLES.some((i) => i.id === id);
  const all = (list: unknown, ok: (x: string) => boolean) => Array.isArray(list) && list.every((x) => typeof x === "string" && ok(x));
  return !!v && typeof v === "object" && typeof v.seed === "string" && v.difficulty in DIFFICULTY && isle(v.port)
    && [v.seconds, v.bounty, v.coins, v.deaths, v.sunk, v.hits ?? 0, v.parries ?? 0, v.perfects ?? 0].every((n) => Number.isFinite(n) && n >= 0)
    && all(v.captured, isle) && all(v.freed, isle) && all(v.visited, isle) && all(v.cleared, () => true)
    && all(v.crew, (c) => c in CREW) && all(v.fruits, (f) => f in FRUITS) && v.fruits.includes(v.fruit) && all(v.relics, (r) => r in RELICS)
    && (v.ship === undefined || Object.hasOwn(SHIPS, v.ship)) && (v.mark === undefined || v.mark === 1 || REYNARD_MARKS.includes(v.mark))
    && !!v.refits && Object.entries(v.refits).every(([k, n]) => k in REFITS && Number.isInteger(n) && n >= 0 && n <= REFITS[k as keyof typeof REFITS].cost.length);
}
export function loadVoyage(daily: string): Save | null {
  const s = read<Slot>(slot(daily));
  if (s?.version !== VERSION || s.daily !== daily) return null;
  // Retired ships differed only in appearance. Keep the voyage and use the default hull.
  if (s.save?.ship === "heron" || s.save?.ship === "night") s.save.ship = "merry";
  return sound(s.save) ? s.save : null;
}
export const saveVoyage = (sea: Sea, daily: string) => write(slot(daily), { version: VERSION, daily, save: sea.save() } satisfies Slot);
export function clearVoyage(daily: string) {
  try {
    localStorage.removeItem(slot(daily));
  } catch { /* nothing to clear */ }
}
export const best = (daily = "") => Number(read<number>(SCORE + daily)) || 0;
export function record(score: number, daily: string) {
  if (score <= best(daily)) return true;
  return write(SCORE + daily, score);
}
export const taught = (): string[] => {
  const t = read<string[]>("king:taught");
  return Array.isArray(t) ? t : [];
};
export const teach = (list: string[]) => write("king:taught", list);

/** Bounty in millions, with the bonuses that make a clean voyage worth sailing again. */
export function verdict(sea: Sea) {
  const minutes = sea.seconds / 60;
  const speed = Math.max(0, Math.round((26 - minutes) * 12));
  const clean = Math.max(0, 300 - sea.hitsTaken * 6 - sea.deaths * 45);
  const skill = Math.min(400, sea.perfects * 3 + sea.parries * 2);
  const total = sea.bounty + speed + clean + skill;
  const marks = [minutes < 20, minutes < 15, sea.deaths < 4, sea.deaths < 1, sea.hitsTaken < 45, sea.hitsTaken < 18, sea.crew.length === 4].filter(Boolean).length;
  const rank = marks >= 7 ? "S" : marks >= 5 ? "A" : marks >= 3 ? "B" : "C";
  const epithet =
    sea.hitsTaken === 0 ? "The Untouchable"
    : rank === "S" ? "King of the Seas"
    : sea.deaths > 9 ? "The Immortal"
    : sea.perfects > 60 ? "Wind Walker"
    : sea.parries > 60 ? "Iron Will"
    : sea.crew.length === 4 ? "The Beloved"
    : "Crown Thief";
  return { speed, clean, skill, total, rank, epithet };
}
