import type { Run } from "./run";
import { crests, type Crest } from "./world";

/** Everything that changes what he can do. Each is claimed by hand, and each is shown on a card. */
export type Boon = {
  name: string;
  line: string;
  /** Keyboard, then gamepad, then touch. */
  how: readonly [string, string, string];
  /** True once he has used it, which puts the reminder away. */
  used: (g: Run) => boolean;
};
const boons: Record<string, Boon> = {
  Dash: { name: "Rubber Dash", line: "Shoot forward on the ground or in the air. Keep holding to sprint.", how: ["Shift", "RT", "Dash button"], used: (g) => g.dash > 0 },
  Dive: { name: "Aerial Dive", line: "Crash straight down. Hard enough to break a cracked floor.", how: ["In the air: S + K", "In the air: ↓ + RB", "In the air: ↓ + Cast"], used: (g) => g.dive },
  Climb: { name: "Wall Climb", line: "Slide down walls and kick off them, as high as they go.", how: ["Jump, hold toward a wall, then Space again", "Jump, hold toward a wall, then A again", "Jump, hold toward a wall, then Jump again"], used: (g) => g.kick > 0 },
  Stretch: { name: "Clawline", line: "Throw an arm at a gold ring and be pulled to it.", how: ["Q", "LT", "Claw button"], used: (g) => Boolean(g.claw) },
  Double: { name: "Double Jump", line: "Jump once more in the air. Landing or bouncing brings it back.", how: ["In the air: Space", "In the air: A", "In the air: Jump"], used: (g) => !g.onGround && !g.double },
  Soar: { name: "Silk Soar", line: "Stand still and wind up. Keep holding until it launches you.", how: ["Hold Up + Clawline (W + Q)", "Hold ↑ + LT", "Hold ↑ + Claw"], used: (g) => g.soar > 0 },
  Ivankov: { name: "Haki Burst", line: "Throw back everything around you. The Gear 5 crest is yours too: equip it at any Den Den Mushi.", how: ["W + K", "↑ + RB", "↑ + Cast"], used: (g) => g.time - g.burstAt < 0.2 },
};
export function boonOf(id: string): Boon | undefined {
  if (boons[id]) return boons[id];
  const crest = crests[id as Crest];
  return crest && { name: `${id} Crest`, line: id === "Flame" ? `Ace’s ember still burns in the card. ${crest.hint}` : crest.hint, how: ["Equip it at any Den Den Mushi", "Equip it at any Den Den Mushi", "Equip it at any Den Den Mushi"], used: (g) => g.crest === id };
}
