import type { Point } from "./levels";

export type FloorId = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type RelicId =
  | "soruStep"
  | "busoCleave"
  | "geppoMoon"
  | "rokuRiposte"
  | "sharpShade"
  | "haoshokuSurge"
  | "awakenedGear";

export type RelicStatus = "available" | "collected" | "missed";
export type RelicLedger = Record<FloorId, RelicStatus>;

export type RelicSpec = Readonly<Point & {
  floor: FloorId;
  id: RelicId;
  name: string;
  category: "movement" | "attack" | "hybrid";
  shortEffect: string;
  description: string;
  accent: string;
}>;

export type RelicBonuses = {
  upDash: boolean;              // soruStep: hold Up + Dash for diagonal upward flash-step
  dashCooldownDelta: number;    // soruStep: -0.08
  parryResetsDash: boolean;     // soruStep: Perfect Parry resets dashDelay = 0
  reachBonus: number;           // busoCleave: +12
  chargeSlash: boolean;         // busoCleave: hold attack >= 0.42s -> 1.5x reach, 2x dmg, +3 stagger, breaks shields/armor
  extraAirJumps: number;        // geppoMoon: +1 air jump (stacks with Pip)
  airJumpDeflect: boolean;      // geppoMoon: mid-air jump wave clears nearby light shots (r=68)
  parryWindowBonus: number;     // rokuRiposte: +0.035s (0.17 -> 0.205)
  parryShockwave: boolean;      // rokuRiposte: Perfect Parry emits r=125 shock-ring (2 dmg, +2 stagger)
  riposteDamageBonus: number;   // rokuRiposte: +1 (base +2 -> +3)
  shadeCooldownDelta: number;   // sharpShade: -0.55 (1.5 -> 0.95)
  shadeSliceDamage: number;     // sharpShade: 2 dmg + 1 stagger + 1 Haki on Shade Dash through enemy/boss
  maxGritBonus: number;         // haoshokuSurge: +3 (9 -> 12)
  bossLockGritBonus: number;    // haoshokuSurge: +2 Haki on boss arena lock
  tier2RadiusScale: number;     // haoshokuSurge: 1.30
  tier2StaggerBonus: number;    // haoshokuSurge: +2
  comboWave: boolean;           // awakenedGear: every 3rd connected basic slash fires a piercing Fruit wave (180px, 2 dmg)
  healDurationScale: number;    // awakenedGear: 0.706 (0.85s -> 0.60s)
};

export const RELIC_ORDER: readonly FloorId[] = [0, 1, 2, 3, 4, 5, 6];
export const RELICS: Readonly<Record<FloorId, RelicSpec>> = {
  0: {
    floor: 0,
    id: "soruStep",
    name: "Soru Flash-Step",
    category: "movement",
    shortEffect: "Up-Dash · Faster Dash · Parry Resets Dash",
    description: "Hold Up + Dash to surge skyward, recover dashes faster, and refresh dash on every Perfect Parry.",
    accent: "#60f6ff",
    x: 866,
    y: 265,
  },
  1: {
    floor: 1,
    id: "busoCleave",
    name: "Busoshoku Great Slash",
    category: "attack",
    shortEffect: "+Reach · Hold Attack to Charge Armor-Break",
    description: "Extends strike reach and lets you hold Attack (0.42s) for a Haki-coated Great Slash that shatters shields.",
    accent: "#9be8ff",
    x: 978,
    y: 174,
  },
  2: {
    floor: 2,
    id: "geppoMoon",
    name: "Geppo Moonwalk",
    category: "movement",
    shortEffect: "+1 Air Jump · Air Kick Clears Light Shots",
    description: "Grants an extra mid-air jump whose downward air-kick shockwave sweeps away nearby light projectiles.",
    accent: "#ff9b54",
    x: 208,
    y: 134,
  },
  3: {
    floor: 3,
    id: "rokuRiposte",
    name: "Rokuogan Riposte",
    category: "hybrid",
    shortEffect: "Wider Parry · Clash Shockwave · +Riposte Dmg",
    description: "Expands parry timing, blasts nearby foes on Perfect Parry, and empowers your Riposte counter.",
    accent: "#ffd166",
    x: 944,
    y: 320,
  },
  4: {
    floor: 4,
    id: "sharpShade",
    name: "Kenbunshoku Shade Edge",
    category: "hybrid",
    shortEffect: "Faster Shade Cloak · Dash-Through Cuts Foes",
    description: "Shortens Shade Cloak cooldown and slices enemies you phase through for 2 damage and +1 Haki.",
    accent: "#9bf060",
    x: 596,
    y: 170,
  },
  5: {
    floor: 5,
    id: "haoshokuSurge",
    name: "Haoshoku Breaker",
    category: "attack",
    shortEffect: "12 Max Haki · +2 on Boss Lock · Empowered Arts",
    description: "Raises Haki cap to 12, surges +2 Haki when boss gates lock, and widens Tier-2 Haki Arts with heavy stagger.",
    accent: "#ff5c7c",
    x: 855,
    y: 185,
  },
  6: {
    floor: 6,
    id: "awakenedGear",
    name: "Awakened Resonance",
    category: "hybrid",
    shortEffect: "3rd-Hit Fruit Wave · Faster Focus Heal",
    description: "Every 3rd connected slash unleashes a piercing elemental wave and accelerates Focus Heal by 30%.",
    accent: "#e09cff",
    x: 42,
    y: 268,
  },
};

const relicsById = Object.fromEntries(
  Object.values(RELICS).map((spec) => [spec.id, spec]),
) as Readonly<Record<RelicId, RelicSpec>>;

export function createRelicLedger(): RelicLedger {
  return {
    0: "available",
    1: "available",
    2: "available",
    3: "available",
    4: "available",
    5: "available",
    6: "available",
  };
}

export function getRelicForFloor(floor: number): RelicSpec {
  // Match buildFloorBlueprint's clamping and final-floor fallback.
  const index = Math.max(0, Math.min(6, Math.floor(floor)));
  return RELICS[RELIC_ORDER[index] ?? 6];
}

export function getRelicById(id: RelicId): RelicSpec {
  return relicsById[id];
}

export function isRelicCollected(ledger: RelicLedger, id: RelicId): boolean {
  return ledger[getRelicById(id).floor] === "collected";
}

export function computeRelicBonuses(ledger: RelicLedger): RelicBonuses {
  const soruStep = isRelicCollected(ledger, "soruStep");
  const busoCleave = isRelicCollected(ledger, "busoCleave");
  const geppoMoon = isRelicCollected(ledger, "geppoMoon");
  const rokuRiposte = isRelicCollected(ledger, "rokuRiposte");
  const sharpShade = isRelicCollected(ledger, "sharpShade");
  const haoshokuSurge = isRelicCollected(ledger, "haoshokuSurge");
  const awakenedGear = isRelicCollected(ledger, "awakenedGear");

  return {
    upDash: soruStep,
    dashCooldownDelta: soruStep ? -0.08 : 0,
    parryResetsDash: soruStep,
    reachBonus: busoCleave ? 12 : 0,
    chargeSlash: busoCleave,
    extraAirJumps: geppoMoon ? 1 : 0,
    airJumpDeflect: geppoMoon,
    parryWindowBonus: rokuRiposte ? 0.035 : 0,
    parryShockwave: rokuRiposte,
    riposteDamageBonus: rokuRiposte ? 1 : 0,
    shadeCooldownDelta: sharpShade ? -0.55 : 0,
    shadeSliceDamage: sharpShade ? 2 : 0,
    maxGritBonus: haoshokuSurge ? 3 : 0,
    bossLockGritBonus: haoshokuSurge ? 2 : 0,
    tier2RadiusScale: haoshokuSurge ? 1.3 : 1,
    tier2StaggerBonus: haoshokuSurge ? 2 : 0,
    comboWave: awakenedGear,
    healDurationScale: awakenedGear ? 0.706 : 1,
  };
}

export function collectedRelicCount(ledger: RelicLedger): number {
  return RELIC_ORDER.filter((floor) => ledger[floor] === "collected").length;
}

export function missedRelicCount(ledger: RelicLedger): number {
  return RELIC_ORDER.filter((floor) => ledger[floor] === "missed").length;
}
