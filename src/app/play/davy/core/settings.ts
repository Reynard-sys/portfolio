/** Player options. Read live by the loop and the mixer, so a change is heard and felt at once. */
export type Settings = { music: number; effects: number; shake: boolean; speed: number; swap: boolean };
export const defaults: Settings = { music: 0.7, effects: 0.9, shake: true, speed: 1, swap: false };
export const speeds = [1, 0.85, 0.7] as const;
const key = "arcade:davy:settings";

export function readSettings(raw: string | null): Settings {
  const s = { ...defaults };
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<Settings> | null;
    if (!saved || typeof saved !== "object") return s;
    const level = (n: unknown, or: number) => (typeof n === "number" && n >= 0 && n <= 1 ? n : or);
    s.music = level(saved.music, s.music);
    s.effects = level(saved.effects, s.effects);
    s.shake = typeof saved.shake === "boolean" ? saved.shake : s.shake;
    s.swap = typeof saved.swap === "boolean" ? saved.swap : s.swap;
    s.speed = speeds.find((v) => v === saved.speed) ?? s.speed;
  } catch {}
  return s;
}
export const settings: Settings = { ...defaults };
export function loadSettings() {
  try {
    Object.assign(settings, readSettings(localStorage.getItem(key)));
  } catch {}
  return { ...settings };
}
export function saveSettings(change: Partial<Settings>) {
  Object.assign(settings, change);
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {}
  return { ...settings };
}
