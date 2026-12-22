import type { ActiveBossMove } from "./bosses";
import type { Fruit } from "./engine";
import { RELIC_ORDER, type FloorId } from "./relics";

import { camps, rests } from "./world";

export const firstStrike: readonly ActiveBossMove[] = [
  "keelPlow", "perchPounce", "hornPlow", "scytheSkim", "ironBatting", "kashaWheel", "venomRoad",
];

export const districts = [
  ["Anchorworks", "The keeper wound the launch’s chain around the anchor mill.", "Jump the charge. Close in when the anchor hits stone."],
  ["Salt Vault", "The ballast tanks froze solid. Saber knows which pipe will thaw them.", "Wait for the pounce to commit, then dash under it."],
  ["Furnace Hall", "Pip kept the boilers burning for the night the launch would need steam.", "Evade three attacks and punish the boiler vent."],
  ["Empty Mess", "The crew smuggled fresh water out in soup tins. Fuse hid the last ones beside the blade pit.", "Use the low perches. Strike up as the wings pass."],
  ["Bone Yard", "Bells stitched a sail from feed sacks while the beasts slept.", "Leave the landing spot. Attack from behind after the smash."],
  ["Red Watch", "Ash stole the watch book. The warden checks the sea wall at high tide.", "Hold your swing when the blades cross. Bait the counter."],
  ["Sea Wall", "The launch is afloat. Only the warden stands between the crew and open water.", "Save your dash for the poison wall. Move between the marked lanes."],
];

export const voices = [
  "Hull’s patched! Blugori guards the first chain. Keep going west.",
  "I can thaw the ballast pipes. Get me back to the launch.",
  "Steam’s up! Follow the vents to the mess.",
  "Fresh water for the whole crew. I’ll stow it aboard.",
  "A sail for the launch. Never mind the bite marks.",
  "I saw the warden on the sea wall. He knows we’re coming.",
];

export function objective(count: number) {
  if (count === 6) return "The launch is free. Ride the west current on Crown Walk to the Sea Wall.";
  if (count >= 4) return "The launch is near the surface. Find the last keepers along the remaining chains.";
  if (count >= 2) return "The launch is rising. Updrafts in the dry dock now carry you higher.";
  return "Break all six moorings by defeating the keepers. Follow the lamps west from the dock.";
}

export const bells = [
  { x: 1850, y: 3610, color: "#ffcb65", name: "Brass", action: "Charged slash", needs: 1, effect: "Perfect parries grant one extra Haki." },
  { x: 2010, y: 2440, color: "#8de9ff", name: "Glass", action: "Air jump nearby", needs: 2, effect: "Focus heals take 20% less time." },
  { x: 4960, y: 3690, color: "#ffa192", name: "Ember", action: "Dash diagonally up", needs: 0, effect: "Pogo strikes recharge phasing." },
] as const;

export const saveKey = "arcade:escape:expedition:1";
export type CampaignSave = {
  layout?: number;
  fruit: Fruit;
  level: FloorId;
  elapsed: number;
  kills: number;
  deaths: number;
  crew: number[];
  relics: FloorId[];
  cleared: number[];
  stops: number[]; // Keeps saves from the old floor campaign readable.
  rest?: number;
  visited?: number[];
  calls: number[];
  equipped: number;
  lost?: { floor: number; x: number; y: number; grit: number };
};

const index = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
function indices(a: number[], max: number) {
  return Array.isArray(a) && a.every(n => index(n, max)) && new Set(a).size === a.length;
}

export function readCampaign(raw: string | null): CampaignSave | null {
  if (!raw) return null;
  try {
    const s: CampaignSave = JSON.parse(raw);
    if (!["Rubber", "Flame", "Ice", "Lightning"].includes(s.fruit) ||
        !RELIC_ORDER.includes(s.level) || !Number.isFinite(s.elapsed) || s.elapsed < 0 ||
        !index(s.kills, Number.MAX_SAFE_INTEGER) || !index(s.deaths, Number.MAX_SAFE_INTEGER) ||
        !indices(s.crew, 5) || !indices(s.relics, 6) || !indices(s.cleared, 5) ||
        !indices(s.calls, 2) || (s.calls.length ? !s.calls.includes(s.equipped) : s.equipped !== -1) ||
        !Array.isArray(s.stops) || s.stops.length !== 7 || !s.stops.every(n => index(n, 3)) ||
        (s.rest !== undefined && !index(s.rest, rests.length - 1)) ||
        (s.visited !== undefined && !indices(s.visited, 6)) ||
        ((s.level === 6 || (s.rest !== undefined && rests[s.rest].y < 940)) && s.cleared.length !== 6)) return null;
    if (s.lost && (!index(s.lost.floor, 6) || !index(s.lost.grit, 12) ||
        !Number.isFinite(s.lost.x) || !Number.isFinite(s.lost.y))) return null;
    return s;
  } catch { return null; }
}

export class Campaign {
  cleared = new Set<number>();
  stops = Array<number>(7).fill(0);
  calls = new Set<number>();
  equipped = -1;
  lost?: CampaignSave["lost"];
  revision = 0;
  rest = 0;
  visited = new Set<number>();

  constructor(save?: CampaignSave) {
    if (!save) return;
    this.cleared = new Set(save.cleared);
    this.stops = [...save.stops];
    this.calls = new Set(save.calls);
    this.equipped = save.equipped;
    this.visited = new Set(save.visited ?? [...save.cleared, save.level]);
    // Old positions were relative to independent rooms. Move those saves
    // to the corresponding terrace and put any dropped Haki in reach.
    this.rest = save.rest ?? (save.stops[save.level] ? 3 + save.level : 0);
    this.lost = save.lost && save.layout !== 2 ?
      { ...save.lost, ...rests[this.rest], floor: save.level } : save.lost;
  }

  camp(at: number) {
    if (this.rest === at) return;
    this.rest = at;
    this.revision++;
  }

  challenge(level: number) {
    this.camp(camps.length + level);
    this.stops[level] = 3;
    this.revision++;
  }
}
