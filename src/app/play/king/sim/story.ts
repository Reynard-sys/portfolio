import type { FoeKind, FruitId, IsleModel, Vec, ShipId } from "./types";

export const FRUITS: Record<FruitId, { name: string; move: string; detail: string; color: string }> = {
  rubber: { name: "Gum-Gum", move: "Pistol", detail: "A giant fist. Heavy damage in a line and it knocks shots away.", color: "#ff5a6e" },
  flame: { name: "Flame", move: "Fire Fist", detail: "A rolling wall of fire that leaves the water burning.", color: "#ff8a1f" },
  frost: { name: "Chill", move: "Ice Age", detail: "Freezes every ship and shot around you.", color: "#8be9ff" },
  thunder: { name: "Rumble", move: "El Thor", detail: "Lightning leaps between up to six enemies.", color: "#ffe14a" },
  quake: { name: "Tremor", move: "Sea Quake", detail: "Cracks the air. Huge damage to big hulls and towers.", color: "#f4ecff" },
};
export type CrewId = "gunner" | "doctor" | "shipwright" | "musician";
export const CREW: Record<CrewId, { name: string; role: string; perk: string; portrait: string; line: string }> = {
  gunner: { name: "Usopp", role: "Gunner", perk: "A swivel gun fires at nearby ships by itself.", portrait: "usopp", line: "Eight thousand men were on their way! Well… you got here first. I’ll take the swivel gun." },
  doctor: { name: "Tony Tony Chopper", role: "Doctor", perk: "You carry 1 more ration.", portrait: "chopper", line: "I’m a doctor! Who’s hurt? And who put cotton candy in the medicine bag?" },
  shipwright: { name: "Franky", role: "Shipwright", perk: "Braced your ship. 2 more hull.", portrait: "franky", line: "Two new braces under the waterline. Now that’s a SUUUPER hull!" },
  musician: { name: "Brook", role: "Musician", perk: "Haki charges 40% faster.", portrait: "brook", line: "Yohohoho! A crew with a pulse! May I play you into battle?" },
};
export const OPENING_LETTER = CREW.gunner.name + "’s letter";

export type RelicId =
  | "both" | "chain" | "fire" | "nova" | "long" | "second" | "burst" | "meal" | "magnet" | "edge" | "ram" | "will";
export const RELICS: Record<RelicId, { name: string; detail: string; icon: number }> = {
  both: { name: "Twin decks", detail: "Broadsides fire from both sides at once.", icon: 5 },
  chain: { name: "Storm shot", detail: "Every third volley arcs lightning to two more ships.", icon: 3 },
  fire: { name: "Burning wake", detail: "Dashing leaves a trail of fire.", icon: 6 },
  nova: { name: "Haki burst", detail: "A parry sends out a shockwave for 10 damage.", icon: 8 },
  long: { name: "Iron nerve", detail: "The parry window is 50% longer.", icon: 10 },
  second: { name: "Second wind", detail: "Store two dashes.", icon: 13 },
  burst: { name: "Powder keg", detail: "Critical hits explode.", icon: 7 },
  meal: { name: "Pirate's feast", detail: "Every 8 ships sunk mends 1 hull.", icon: 11 },
  magnet: { name: "Golden compass", detail: "Double gold, pulled in from afar.", icon: 12 },
  edge: { name: "Keen eye", detail: "Critical shots deal double instead of 1.5 times.", icon: 9 },
  ram: { name: "Iron prow", detail: "Dashing through a ship deals 8 damage.", icon: 10 },
  will: { name: "Awakening", detail: "Your Devil Fruit costs 20% less and hits 25% harder.", icon: 4 },
};
export type RefitId = "hull" | "guns" | "powder" | "sails" | "rations";
export const REFITS: Record<RefitId, { name: string; detail: string; cost: number[]; icon: number }> = {
  hull: { name: "Iron plating", detail: "1 more hull.", cost: [20, 35, 50, 70], icon: 10 },
  guns: { name: "Heavier shot", detail: "20% more cannon damage.", cost: [25, 40, 60, 80], icon: 5 },
  powder: { name: "Fine powder", detail: "10% faster reload.", cost: [20, 35, 55], icon: 7 },
  sails: { name: "Better canvas", detail: "6% more speed.", cost: [15, 30, 45], icon: 13 },
  rations: { name: "Bigger pantry", detail: "Carry 1 more ration.", cost: [25, 50], icon: 11 },
};

export type BossId = "axehand" | "gatekeeper" | "admiral" | "reynard";
export const BOSSES: Record<BossId, { name: string; title: string; portrait: string; line: string; fall: string }> = {
  axehand: { name: "Axe-Hand Morgan", title: "Captain of Shells Town", portrait: "morgan", line: "Rank is strength! Kneel, or I split your ship in two!", fall: "Impossible… beaten by one little ship…" },
  gatekeeper: { name: "Rob Lucci", title: "CP9 · Enies Lobby", portrait: "lucci", line: "You came all this way to open a gate. I only need one opening.", fall: "You broke through my Iron Body…?" },
  admiral: { name: "Admiral Akainu", title: "Sakazuki · Absolute Justice", portrait: "akainu", line: "Absolute justice burns away the weeds of this era.", fall: "So… the age does not end here." },
  reynard: { name: "Captain Reynard", title: "The Fox of the Crown", portrait: "reynard", line: "You came all this way for my seat? Then let us make it a story worth telling.", fall: "Ha… Take it. It suits you better, King." },
};
/** Looks only: every ship sails and fights the same. */
export const SHIPS: Record<ShipId, string> = { merry: "Going Merry", sunny: "Thousand Sunny" };
/** Shares of his hull at which Reynard stays after sinking the player. */
export const REYNARD_MARKS = [0.75, 0.5, 0.25];
export const FORT_BOSS: Partial<Record<IsleModel, BossId>> = {
  shells: "axehand", enies: "gatekeeper", marineford: "admiral",
};

export type Wave = Partial<Record<FoeKind, number>>;
export type Encounter = Vec & {
  id: string;
  /** Sails into view when the ship comes this close. */
  r: number;
  waves: Wave[];
  /** Isle this fight guards. */
  isle?: IsleModel;
  reward?: { coins?: number; ration?: boolean };
};
/** Authored so each sea teaches a threat alone, then pairs it with an old one. */
export const ENCOUNTERS: readonly Encounter[] = [
  // East Blue
  { id: "first", x: 192, y: 396, r: 34, waves: [{ cutter: 1 }, { cutter: 2 }], reward: { coins: 24 } },
  { id: "mortar", x: 268, y: 260, r: 26, waves: [{ mortar: 1 }, { mortar: 1, cutter: 2 }], reward: { ration: true } },
  { id: "syrup", x: 122, y: 222, r: 42, isle: "syrup", waves: [{ cutter: 3 }, { brig: 1, cutter: 3 }] },
  { id: "gaimon", x: 330, y: 494, r: 42, isle: "gaimon", waves: [{ brig: 1, cutter: 1 }, { brig: 2, mortar: 1, cutter: 1 }] },
  { id: "wall", x: 372, y: 244, r: 30, waves: [{ cutter: 3 }] },
  { id: "road", x: 298, y: 212, r: 28, waves: [{ brig: 1 }, { brig: 1, mortar: 1, cutter: 1 }] },
  { id: "patrol0", x: 210, y: 96, r: 40, waves: [{ mortar: 2, cutter: 3 }], reward: { coins: 14 } },
  { id: "gate0", x: 382, y: 312, r: 34, waves: [{ brig: 2, cutter: 2 }] },
  // Paradise
  { id: "cape", x: 454, y: 320, r: 26, waves: [{ cutter: 2, mortar: 1 }] },
  { id: "ram", x: 552, y: 294, r: 36, waves: [{ rammer: 1 }, { rammer: 2, cutter: 2 }] },
  { id: "drum", x: 540, y: 132, r: 44, isle: "drum", waves: [{ rammer: 1, mortar: 2 }, { brig: 2, rammer: 1, cutter: 2 }] },
  { id: "alabasta", x: 566, y: 488, r: 44, isle: "alabasta", waves: [{ powder: 4 }, { powder: 3, brig: 1, mortar: 1 }] },
  { id: "canal", x: 676, y: 204, r: 34, waves: [{ powder: 3 }, { powder: 3, rammer: 1, cutter: 1 }], reward: { ration: true } },
  { id: "icefield", x: 598, y: 208, r: 30, waves: [{ rammer: 1, brig: 1 }] },
  { id: "sandbar", x: 516, y: 392, r: 32, waves: [{ powder: 2 }, { powder: 2, cutter: 2 }], reward: { coins: 18 } },
  { id: "lockroad", x: 800, y: 292, r: 32, waves: [{ powder: 3 }, { rammer: 1, brig: 1 }] },
  { id: "south1", x: 724, y: 498, r: 40, waves: [{ brig: 2, mortar: 1 }, { rammer: 2, powder: 2 }], reward: { coins: 24 } },
  { id: "gate1", x: 800, y: 420, r: 34, waves: [{ warship: 1 }, { warship: 1, rammer: 1, cutter: 2 }] },
  // New World
  { id: "king", x: 882, y: 440, r: 36, waves: [{ seaking: 1 }, { seaking: 1, cutter: 2 }], reward: { ration: true } },
  { id: "thriller", x: 916, y: 168, r: 44, isle: "thriller", waves: [{ rammer: 2, mortar: 2 }, { seaking: 1, powder: 3, brig: 1 }] },
  { id: "south2", x: 1090, y: 520, r: 42, waves: [{ warship: 1, rammer: 2 }, { seaking: 1, brig: 2 }], reward: { coins: 40 } },
  { id: "ghosts", x: 910, y: 300, r: 36, waves: [{ brig: 2, mortar: 1 }] },
  { id: "reef2", x: 968, y: 240, r: 30, waves: [{ seaking: 1, mortar: 1 }] },
  { id: "strait", x: 978, y: 400, r: 32, waves: [{ brig: 2, mortar: 2 }, { warship: 1, powder: 3, rammer: 1 }] },
];

/** What each guarded isle gives once its defenders are gone. */
export const GIFTS: Partial<Record<IsleModel, { crew?: CrewId; fruit?: FruitId; coins?: number }>> = {
  syrup: { crew: "gunner" },
  gaimon: { fruit: "flame", coins: 20 },
  drum: { crew: "doctor", fruit: "frost" },
  alabasta: { fruit: "thunder", coins: 30 },
  thriller: { crew: "musician", fruit: "quake" },
};
/** Chests adrift off the main road, worth a detour. */
export const LOOT: readonly (Vec & { id: string; value: number })[] = [
  { id: "l1", x: 60, y: 120, value: 10 }, { id: "l2", x: 270, y: 40, value: 10 }, { id: "l3", x: 30, y: 560, value: 8 }, { id: "l4", x: 380, y: 470, value: 12 },
  { id: "l5", x: 460, y: 30, value: 16 }, { id: "l6", x: 700, y: 40, value: 16 }, { id: "l7", x: 520, y: 600, value: 16 }, { id: "l8", x: 790, y: 600, value: 18 }, { id: "l9", x: 700, y: 400, value: 14 },
  { id: "l10", x: 880, y: 50, value: 22 }, { id: "l11", x: 1010, y: 590, value: 24 }, { id: "l12", x: 1200, y: 580, value: 26 }, { id: "l13", x: 1200, y: 460, value: 24 }, { id: "l15", x: 392, y: 196, value: 10 }, { id: "l16", x: 134, y: 372, value: 8 }, { id: "l17", x: 626, y: 296, value: 14 }, { id: "l18", x: 862, y: 366, value: 16 }, { id: "l14", x: 784, y: 244, value: 16 },
];
/** Word of trouble on a side isle, heard at the port on the way. */
export const RUMOURS: readonly { from: IsleModel; at: IsleModel; text: string; short: string }[] = [
  { from: "baratie", at: "syrup", text: "Usopp says he’s got the cutters surrounded. He’s alone at Syrup Village, north-west of here.", short: "Free Usopp, the gunner at Syrup Village" },
  { from: "baratie", at: "gaimon", text: "Something is burning on Gaimon’s Isle. They say it is a Devil Fruit.", short: "Search Gaimon’s Isle" },
  { from: "twincape", at: "drum", text: "Chopper’s treating the wounded on Drum Island. Break the siege and he can sail with you.", short: "Free Chopper at Drum" },
  { from: "twincape", at: "alabasta", text: "Lightning strikes Alabasta every night, always the same rock. Go south and look.", short: "Follow the lightning to Alabasta" },
  { from: "sabaody", at: "thriller", text: "Ghost ships at Thriller Bark, up north. One of them plays the violin.", short: "Find Brook at Thriller Bark" },
];
export const FORTS: readonly IsleModel[] = ["shells", "enies", "marineford"];
/** Main road, one goal at a time. */
export const ROAD: readonly { id: string; goal: string; /** Once the gate is behind the ship. */ near?: string; at: IsleModel | "gate0" | "gate1" | "gate2" | "arena" }[] = [
  { id: "baratie", goal: "Sail to the Baratie", at: "baratie" },
  { id: "syrup", goal: "Free Usopp, the gunner at Syrup Village", at: "syrup" },
  { id: "shells", goal: "Break the guns of Shells Town", at: "shells" },
  { id: "twincape", goal: "Through the gate to Twin Cape", near: "Sail to Twin Cape", at: "twincape" },
  { id: "water7", goal: "Reach the shipwrights of Water 7", at: "water7" },
  { id: "enies", goal: "Bring down Enies Lobby", at: "enies" },
  { id: "sabaody", goal: "Cross into the New World", near: "Find Sabaody", at: "sabaody" },
  { id: "marineford", goal: "Storm Marineford", at: "marineford" },
  { id: "crown", goal: "Take the crown from Captain Reynard", at: "arena" },
];
