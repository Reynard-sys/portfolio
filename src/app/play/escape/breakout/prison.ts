export const crests = {
  Rubber: {
    color: "#c7a0ff",
    reach: 118,
    delay: 0.36,
    bounce: 780,
    art: "Gear Shift",
    hint: "Hold Strike and release a giant fist. Cast for a rapid flurry.",
  },
  Zoan: {
    color: "#ffb163",
    reach: 87,
    delay: 0.24,
    bounce: 750,
    art: "Feral Instinct",
    hint: "Chain claw strikes to build Fury. Cast to pounce.",
  },
  Light: {
    color: "#ffe888",
    reach: 110,
    delay: 0.25,
    bounce: 830,
    art: "Mirror Blink",
    hint: "Dash through shields, shots and lasers. Cast for a light blade.",
  },
  Ice: {
    color: "#83e6ff",
    reach: 112,
    delay: 0.34,
    bounce: 800,
    art: "Ice Platform",
    hint: "Strikes slow targets. Cast in midair for a fresh foothold.",
  },
  "Gear 5": {
    color: "#fff4de",
    reach: 146,
    delay: 0.38,
    bounce: 980,
    art: "Toon Force",
    hint: "Pogo to reflect shots. Slam to launch foes. Cast a giant fist.",
  },
  Flame: {
    color: "#ff7d52",
    reach: 133,
    delay: 0.39,
    bounce: 875,
    art: "Fire Fist",
    hint: "Strikes ignite. Cast a piercing blast with aerial recoil.",
  },
  Dark: {
    color: "#cf89ff",
    reach: 154,
    delay: 0.49,
    bounce: 790,
    art: "Black Vortex",
    hint: "Pull attacks inward and cast to explode. Take 25% more damage.",
  },
} as const;
export type Crest = keyof typeof crests;
export const allies = {
  Buggy: "Reveals cracked walls and hidden treasure",
  "Mr. 3": "Halves fire and poison damage",
  "Bon Clay": "Unlocks the cargo lift bypass",
  Inazuma: "Gain 20% more Haki per hit",
  Ivankov: "Heal 40% faster",
  Jinbe: "Dash recovers faster",
};
export const kit = {
  Dash: "Dash across gaps",
  Climb: "Hold into a wall, then jump to kick off",
  Dive: "Down + Cast in the air to smash stone",
  Double: "Jump again in midair",
  Burst: "Cast with Up to stun nearby enemies",
  Stretch: "Jump near a gold anchor while holding Up",
};
export const floors = [
  "Surface",
  "Crimson Hell",
  "Wild Beast Hell",
  "Starvation Hell",
  "Blazing Hell",
  "Freezing Hell",
  "Newkama Land",
  "Eternal Hell",
  "Poison Chase",
  "The Warden’s Stand",
  "The Great Riot",
  "Gates of Justice",
];
export const floorNumber = ["0", "1", "2", "3", "4", "5", "5.5", "6", "6 → 4", "4 → 3", "2 → 1", "0"];
export const roster = {
  guard: [9, 3, 67, "Halberd Guard"],
  shield: [10, 5, 75, "Shield Guard"],
  bat: [12, 2, 57, "Surveillance Bat"],
  wolf: [11, 3, 69, "Wolf"],
  white: [1, 4, 74, "White Wolf"],
  axe: [0, 8, 87, "Blugori"],
  alpha: [0, 67, 128, "Blugori Alpha"],
  bull: [4, 92, 143, "Minotaurus"],
  venom: [6, 83, 144, "Magellan"],
  hanny: [5, 125, 130, "Hannyabal"],
  rhino: [2, 93, 128, "Minorhinoceros"],
  demon: [6, 193, 156, "Magellan"],
} as const;
export type Kind = keyof typeof roster;
export type Point = { x: number; y: number };
export type Platform = Point & {
  w: number;
  kind: "ground" | "ledge" | "rest" | "crumble" | "ice" | "edge" | "lift" | "rail";
  timer?: number;
  motion?: { base: number; range: number; period: number };
  unlock?: string;
};
export type Link = Point & {
  to: string;
  at: number;
  need: string[];
  type: "walk" | "trail" | "fall" | "gate" | "drop" | "smash" | "rise";
  landing?: number;
  width?: number;
};
export type Item = Point & {
  id: string;
  label: string;
  type: "ally" | "stat" | "chest" | "switch" | "wall" | "crate" | "story" | "barrier" | "cell";
  need: string[];
};
export type Hazard = Point & { type: "vent" | "laser" | "icicle" | "anchor" | "wall"; h: number };
export type Room = {
  id: string;
  name: string;
  floor: number;
  scene: number;
  w: number;
  top: number;
  map: Point;
  platforms: Platform[];
  links: Link[];
  items: Item[];
  hazards: Hazard[];
  signs: (Point & { text: string; optional: boolean })[];
  enemies: (Point & { kind: Kind })[];
  waves: Kind[][];
  goal: string;
  pit: "thorns" | "fire" | "ice" | "abyss";
};
export const rooms: Record<string, Room> = {};
export const ground = 410;
function room(
  id: string,
  name: string,
  floor: number,
  x: number,
  y: number,
  goal: string,
  w = 1100,
  flat = true,
) {
  const scene = [0, 1, 2, 3, 4, 5, 6, 7, 7, 4, 1, 0][floor];
  const r: Room = {
    id,
    name,
    floor,
    scene,
    w,
    top: 0,
    map: { x, y },
    platforms: [],
    links: [],
    items: [],
    hazards: [],
    signs: [],
    enemies: [],
    waves: [],
    goal,
    pit: floor === 4 || floor === 3 ? "fire" : floor === 5 ? "ice" : floor === 7 ? "abyss" : "thorns",
  };
  rooms[id] = r;
  if (flat) platform(r, 0, w, ground, "ground");
  return r;
}
function platform(r: Room, x: number, w: number, y = ground, kind: Platform["kind"] = "ledge") {
  r.platforms.push({ x, w, y, kind });
  r.top = Math.min(r.top, y - 325);
}
function enemy(r: Room, kind: Kind, x: number, y = ground) {
  r.enemies.push({ kind, x, y });
}
function item(
  r: Room,
  type: Item["type"],
  id: string,
  x: number,
  label = id,
  y = ground,
  need: string[] = [],
) {
  r.items.push({ type, id, label, x, y, need });
}
function cell(r: Room, n: number | string, x: number, y = ground) {
  item(r, "cell", "cell" + n, x, "Den Den Mushi", y);
}
function secret(r: Room, id: string, x: number, label: string) {
  item(r, "wall", "wall" + id, x, "Cracked wall");
  item(r, "stat", id, x, label, ground, ["wall" + id]);
}
function high(r: Room, id: string, x: number, label = "Hidden Meat", y = 182) {
  platform(r, x - 73, 146, y);
  item(r, "stat", id, x, label, y);
}
function link(
  r: Room,
  x: number,
  to: string,
  at: number,
  type: Link["type"] = "walk",
  need: string[] = [],
  y = ground,
  landing?: number,
) {
  r.links.push({ x, y, to, at, type, need, landing });
}
function path(a: Room, b: Room, need: string[] = []) {
  link(a, a.w, b.id, 68, "walk", need);
  link(b, 0, a.id, a.w - 68);
}
function sign(r: Room, x: number, y: number, text: string, optional = false) {
  r.signs.push({ x, y, text, optional });
}
// Side passages have distinct approaches in world space. Return at the
// elevation the player left, clear of the edge trigger.
function fork(r: Room, destination: Room, left: boolean, y: number) {
  const x = left ? 0 : r.w;
  platform(r, left ? 0 : x - 225, 225, y);
  platform(r, left ? 280 : x - 452, 172, (y + ground) / 2);
  link(r, x, destination.id, left ? destination.w - 80 : 80, "walk", [], y);
  link(destination, left ? destination.w : 0, r.id, left ? 88 : r.w - 88, "walk", [], ground, y);
  sign(
    r,
    left ? 120 : x - 120,
    y - 75,
    (left ? "↖  " : "") + destination.name + (left ? "" : "  ↗"),
    true,
  );
}
function chute(r: Room, x: number, dest: Room, need: string[]) {
  const width = 166;
  r.platforms = [];
  platform(r, 0, x - width / 2, ground, "ground");
  platform(r, x + width / 2, r.w - x - width / 2, ground, "ground");
  // The upper span stays usable after the lock releases.
  platform(r, x - 106, 212, ground - 123);
  link(r, x, dest.id, 112, "fall", need);
  r.links.at(-1)!.width = width;
}
function hoist(r: Room, x: number, w: number, y: number, range: number, period: number) {
  platform(r, x, w, y);
  r.platforms.at(-1)!.motion = { base: y, range, period };
}
function hazard(r: Room, type: Hazard["type"], x: number, y: number, h = 125) {
  r.hazards.push({ type, x, y, h });
}

// Each beat specifies a gap, landing width, height above the baseline,
// and (optionally) a hazard. No repeated obstacle generator.
type Beat = [
  number,
  number,
  number,
  ("bat" | "crumble" | "wolf" | "white" | "laser" | "vent" | "icicle" | "hoist" | "meat")?,
];
function crossing(r: Room, reverse: boolean, sections: Beat[][]) {
  r.w = sections.flat().reduce((sum, [gap, w]) => sum + gap + w, 0) + sections.length * 378 + 480;
  let distance = 0;
  function step([gap, w, rise, feature]: Beat) {
    distance += gap;
    const x = reverse ? r.w - distance - w : distance,
      y = ground - rise,
      mid = x + w / 2;
    distance += w;
    if (feature === "hoist") hoist(r, x, w, y, 39, 3.1);
    else platform(r, x, w, y, feature === "crumble" ? "crumble" : "ledge");
    if (feature === "bat") enemy(r, "bat", reverse ? x + w + gap / 2 : x - gap / 2, y - 48);
    if (feature === "wolf" || feature === "white") enemy(r, feature, mid, y);
    if (feature === "laser" || feature === "vent" || feature === "icicle")
      hazard(r, feature, mid, y, 178);
    if (feature === "meat") high(r, "meat5", mid, "Hidden Meat", y - 207);
  }
  for (const section of sections) {
    platform(r, reverse ? r.w - distance - 378 : distance, 378, ground, "rest");
    distance += 378;
    section.forEach(step);
  }
  platform(r, reverse ? 0 : distance, 480, ground, "rest");
}
const chaseBeats: Beat[][] = [
  [
    [92, 244, 32],
    [122, 157, 75, "crumble"],
    [85, 140, 112, "crumble"],
    [104, 303, 58],
    [198, 201, 15],
    [130, 134, 84, "crumble"],
    [67, 158, 129],
    [170, 226, 46],
  ],
  [
    [148, 231, 74],
    [215, 196, 92, "bat"],
    [136, 148, 27],
    [85, 138, 99],
    [144, 246, 63, "bat"],
    [260, 254, 18],
    [96, 138, 98, "crumble"],
    [115, 231, 64],
  ],
  [
    [103, 170, 101],
    [142, 127, 165],
    [207, 259, 131, "bat"],
    [135, 186, 50],
    [229, 256, 37, "crumble"],
    [96, 173, 125],
    [72, 160, 196],
    [226, 232, 86],
    [102, 136, 23],
  ],
  [
    [143, 226, 35, "crumble"],
    [80, 155, 86, "crumble"],
    [252, 242, 66],
    [110, 235, 128, "bat"],
    [88, 182, 36, "crumble"],
    [130, 135, 14, "crumble"],
    [76, 157, 71, "crumble"],
    [242, 266, 3, "crumble"],
  ],
];
const mirrorBeats: Beat[][] = [
  [
    [126, 258, 48, "laser"],
    [100, 136, 167],
    [156, 215, 188, "vent"],
    [232, 236, 65, "bat"],
    [110, 170, 16],
  ],
  [
    [157, 187, 95, "hoist"],
    [177, 240, 173, "laser"],
    [110, 137, 82, "crumble"],
    [259, 214, 87, "vent"],
    [140, 179, 18, "laser"],
  ],
  [
    [169, 190, 136],
    [183, 135, 197, "crumble"],
    [119, 175, 286, "laser"],
    [176, 130, 170, "bat"],
    [257, 240, 109, "vent"],
    [115, 200, 32, "laser"],
  ],
];
const blizzardBeats: Beat[][] = [
  [
    [105, 281, 47],
    [137, 189, 138, "icicle"],
    [196, 403, 85, "wolf"],
    [84, 155, 124],
    [220, 273, 18, "icicle"],
  ],
  [
    [157, 323, 41, "white"],
    [95, 225, 105, "meat"],
    [219, 203, 67, "crumble"],
    [148, 264, 16, "wolf"],
    [137, 120, 106],
    [92, 162, 50, "icicle"],
  ],
  [
    [192, 302, 35, "icicle"],
    [228, 184, 146],
    [116, 157, 72, "crumble"],
    [140, 133, 50, "crumble"],
    [210, 322, 88, "white"],
    [105, 165, 18],
  ],
  [
    [127, 197, 82, "icicle"],
    [115, 152, 192],
    [185, 214, 148, "icicle"],
    [240, 330, 28, "wolf"],
    [75, 177, 104, "crumble"],
    [170, 222, 29],
  ],
];
// Rest shelves separate changes of rhythm. In the lockdown shaft the
// opening pull, bat run, laser bank and final series of hooks are distinct.
function tower(r: Room, steps: number) {
  const chase = r.id === "shaft";
  let y = ground;
  for (let i = 1; i <= steps; i++) {
    const anchor =
      chase && (i <= 18 ? i % 4 === 1 : i <= 36 ? i % 9 === 0 : i <= 54 ? i % 6 === 2 : i % 3 === 0);
    const rest = i % 9 === 0 || i === steps;
    y -= anchor ? 390 : [116, 95, 128, 90, 115, 104][i % 6];
    const x = 330 + (i % 2 ? -1 : 1) * [87, 105, 78, 99][Math.floor(i / 4) % 4];
    const width = rest ? 444 : [163, 201, 135, 169][i % 4];
    const fragile = chase
      ? (i < 18 && i % 3 === 2) || (i > 54 && !anchor)
      : r.id === "east" && i % 5 === 0;
    platform(r, (rest ? 330 : x) - width / 2, width, y, rest ? "rest" : fragile ? "crumble" : "ledge");
    if (anchor) hazard(r, "anchor", x, y - 64);
    else if (!rest && (chase ? i > 36 && i <= 54 && i % 2 : i % 4 === 3))
      hazard(r, chase ? "laser" : "vent", x + (i % 8 === 3 ? -46 : 46), y, 104);
    if ((chase ? i > 18 && i <= 36 : r.id === "east") && i % 5 === 2) enemy(r, "bat", 330, y + 9);
    if (chase && i === 36) {
      platform(r, 0, 109, y);
      link(r, 0, "clash", 1000, "walk", [], y);
      sign(r, 136, y - 83, "← Forgotten vault", true);
    }
  }
  return y;
}
const dock = room("dock", "Infiltration Dock", 1, 55, 106, "Follow the Vivre Card east", 1450);
dock.scene = 0;
item(dock, "crate", "crate1", 392, "Strike");
item(dock, "crate", "crate2", 468, "Strike");
enemy(dock, "guard", 855);
platform(dock, 1020, 172, 294);
const hub = room("hub", "Anchorworks", 1, 250, 106, "Climb for the cells or continue east", 1010);
path(dock, hub);
cell(hub, 1, 340);
platform(hub, 480, 252, 288);
platform(hub, 654, 282, 169);
sign(hub, 546, 211, "Cell Block 1-A  ↗", true);
sign(hub, 820, 343, "Crimson Watch  →");
const block = room("block", "Cell Block 1-A", 1, 466, 40, "Rescue Buggy on the upper walk", 1060);
enemy(block, "shield", 395);
enemy(block, "bat", 665, 281);
item(block, "ally", "Buggy", 795);
secret(block, "meat1", 982, "Hidden Meat");
const watch = room(
  "watch",
  "The Crimson Watch",
  1,
  465,
  190,
  "Cross the thorns to Armory Bridge",
  4650,
  false,
);
// Short introduction, broken causeway, choice of high and low paths,
// then the moving winch and final stair. All jumps work before Dash.
platform(watch, 0, 348, 410, "rest");
platform(watch, 458, 228, 350);
platform(watch, 798, 228, 291);
platform(watch, 1093, 292, 375);
enemy(watch, "bat", 1041, 294);
platform(watch, 1495, 163, 318, "crumble");
platform(watch, 1754, 178, 363, "crumble");
platform(watch, 2056, 318, 410, "rest");
platform(watch, 2474, 194, 312);
platform(watch, 2772, 225, 386);
platform(watch, 3114, 226, 410);
platform(watch, 2665, 150, 192);
platform(watch, 2916, 206, 105);
item(watch, "stat", "haki1", 3030, "Haki Fragment", 105);
enemy(watch, "bat", 2985, 272);
hoist(watch, 3455, 216, 341, 48, 3.4);
platform(watch, 3784, 166, 267);
platform(watch, 4045, 178, 335);
platform(watch, 4324, 326, 410, "rest");
const armory = room(
  "armory",
  "Armory Bridge",
  1,
  689,
  106,
  "Rest beyond the guards before the Alpha",
  1820,
  false,
);
platform(armory, 0, 785, 410, "ground");
platform(armory, 872, 214, 287);
platform(armory, 1190, 218, 360);
platform(armory, 1510, 310, 410, "ground");
enemy(armory, "shield", 256);
enemy(armory, "bat", 460, 283);
cell(armory, "1B", 981, 287);
sign(armory, 1654, 289, "Blugori Alpha  →");
// These rooms share one camera, enemy list and collision space.
function trail(a: Room, b: Room, need: string[] = []) {
  link(a, a.w, b.id, 80, "trail", need);
  link(b, 0, a.id, a.w - 80, "trail", need);
}
trail(hub, block);
trail(hub, watch);
trail(watch, armory);
trail(block, armory, ["gate:armory"]);
const alpha = room("alpha", "Alpha Arena", 1, 912, 106, "Take the Warden Key", 980);
path(armory, alpha);
alpha.waves = [["alpha"]];
const gap = room("gap", "Warden’s Crossing", 1, 912, 185, "Jump and dash across the shaft", 1100, false);
platform(gap, 0, 382, ground, "ground");
platform(gap, 732, 368, ground, "ground");
path(alpha, gap, ["Key"]);
link(gap, gap.w, "kennels", 1140, "drop", ["Dash"]);

const kennels = room(
  "kennels",
  "Drop-In Kennels",
  2,
  912,
  44,
  "Dash west to the watchtower",
  1240,
  false,
);
platform(kennels, 0, 460, ground, "ground");
platform(kennels, 810, 430, ground, "ground");
const beast = room("beast", "Beastmaster Hub", 2, 518, 44, "West to the Aviary · Climb for the pens");
path(beast, kennels);
cell(beast, 2, 660);
const pens = room("pens", "Holding Pens", 2, 126, 44, "Find Mr. 3 behind the pack");
fork(beast, pens, true, 172);
secret(pens, "haki2", 70, "Haki Fragment");
item(pens, "ally", "Mr. 3", 253);
enemy(pens, "wolf", 500);
enemy(pens, "shield", 750);
const aviary = room(
  "aviary",
  "Shattered Aviary",
  2,
  200,
  124,
  "Take Wall Climb and head west",
  1700,
  false,
);
path(aviary, beast);
platform(aviary, 0, 440, ground, "ground");
platform(aviary, 570, 180, 314);
platform(aviary, 894, 210, 382);
platform(aviary, 1290, 410, ground, "ground");
enemy(aviary, "bat", 798, 285);
item(aviary, "chest", "Climb", 966, "Wall Climb", 382);
high(aviary, "meat2", 92, "Hidden Meat", 35);
platform(aviary, 0, 145, 159);

sign(beast, 210, 339, "←  Shattered Aviary");

const roost = room("roost", "Sphinx Roost", 2, 850, 124, "Keep moving west. The Sphinx is waking.");
link(aviary, 0, "roost", 1010, "walk", ["Climb"]);
cell(roost, "2B", 871);
sign(roost, 190, 274, "←  Sphinx chase");
const bridge = room(
  "bridge",
  "Crumbling Bridge",
  2,
  474,
  206,
  "Outrun the Sphinx to the west",
  0,
  false,
);
crossing(bridge, true, chaseBeats);
link(roost, 0, "bridge", bridge.w - 82);
link(bridge, 0, "dust", 556, "drop");
const dust = room("dust", "Dustbowl", 3, 500, 128, "Override both heat shafts");
cell(dust, 3, 245);
const baked = room("baked", "Sun-Baked Cells", 3, 134, 128, "Free Bon Clay and enter the west shaft");
path(baked, dust);
item(baked, "ally", "Bon Clay", 435);
secret(baked, "arm1", 108, "Armament Infusion");
enemy(baked, "guard", 648);
const lock = room("lock", "Lockdown Cell-Block", 3, 859, 128, "Clear three waves and climb east");
path(dust, lock);
lock.waves = [
  ["guard", "guard"],
  ["shield", "bat", "bat"],
  ["axe", "wolf", "white"],
];
item(lock, "chest", "Zoan", 796, "Zoan", ground, ["clear:lock"]);
for (const side of ["west", "east"]) {
  const west = side === "west",
    title = west ? "West" : "East";
  const shaft = room(
    side,
    title + " Heat Shaft",
    3,
    west ? 134 : 859,
    37,
    "Climb to the " + side + " override",
    660,
  );
  const top = tower(shaft, west ? 18 : 24);
  if (west) path(shaft, baked);
  else path(lock, shaft, ["clear:lock"]);
  item(shaft, "switch", title, 330, title + " override", top);
  if (!west) high(shaft, "meat3", 521, "Hidden Meat", top - 125);
  platform(shaft, west ? 551 : 0, 109, top);
  link(shaft, west ? shaft.w : 0, "dust", west ? 154 : 978, "gate", [title], top);
}
const pit = room("pit", "Minotaurus Pit", 3, 500, 215, "Break the floor with an aerial Dive", 980);
chute(dust, 759, pit, ["West", "East"]);
pit.waves = [["bull"]];
link(pit, 490, "magma", 486, "smash", ["Dive"]);
const magma = room("magma", "Magma Hub", 4, 468, 52, "Search the eastern armory", 1360);
cell(magma, 4, 534);
const sear = room("sear", "Searing Block", 4, 151, 136, "Rescue Inazuma above the magma", 1430, false);
platform(sear, 0, 412, ground, "ground");
platform(sear, 577, 216, 345);
platform(sear, 990, 440, ground, "ground");
path(sear, magma);
secret(sear, "haki4", 78, "Haki Fragment");
item(sear, "ally", "Inazuma", 276);
enemy(sear, "guard", 1060);
enemy(sear, "shield", 355);
const forge = room("forge", "Warden’s Armory", 4, 758, 136, "Find Double Jump", 1420, false);
platform(forge, 0, 465, ground, "ground");
platform(forge, 685, 170, 360);
platform(forge, 1010, 410, ground, "ground");
path(magma, forge);
item(forge, "chest", "Double", 1112, "Double Jump");
high(forge, "meat4", 1265);
hazard(forge, "vent", 740, 360);
const lab = room("lab", "Light-Light Labyrinth", 4, 922, 42, "Reach the mirror chest", 0, false);
crossing(lab, false, mirrorBeats);
path(forge, lab, ["Double"]);
item(lab, "chest", "Light", lab.w - 290);
link(lab, lab.w, "magma", 460, "gate");
const cauldron = room("cauldron", "Boiling Cauldron", 4, 468, 203, "Survive the Venom Hydra", 1020);
chute(magma, 1032, cauldron, ["Double"]);
cauldron.waves = [["venom"]];
const frozen = room("frozen", "Frozen Cell-Block", 5, 916, 62, "Poisoned · Find shelter to the west");
const glacier = room("glacier", "Glacier Outpost", 5, 709, 62, "Cross the tundra to the west");
cell(glacier, 5, 547);
path(glacier, frozen);
const snow = room("snow", "Blizzard Pass", 5, 405, 124, "Follow the lights under the snow", 0, false);
crossing(snow, true, blizzardBeats);
path(snow, glacier);
const frost = room("frost", "Frostbyte Cavern", 5, 238, 36, "Search the ice for a crest");
fork(snow, frost, true, 155);
secret(frost, "haki5", 95, "Haki Fragment");
platform(frost, 358, 172, 185);
item(frost, "chest", "Ice", 440, "Ice", 185);
const sanctuary = room("sanctuary", "Newkama Land", 6, 188, 201, "Reach Ivankov’s stage");
link(snow, 0, "sanctuary", 92, "drop");
sign(snow, 145, 351, "←  Newkama Land");
item(sanctuary, "story", "Ivankov", 537);
link(sanctuary, 1100, "abyss", 75, "drop", ["Burst"]);
const abyss = room("abyss", "Abyssal Drop-In", 7, 68, 104, "Search the deepest cells");
const eternal = room("eternal", "Eternal Hub", 7, 282, 104, "Follow Ace’s trail east");
path(abyss, eternal);
cell(eternal, 6, 388);
function invasion(r: Room) {
  r.waves = [
    ["axe", "shield"],
    ["bat", "axe", "white"],
  ];
  item(r, "chest", "Dark", 827, "Dark", ground, ["clear:" + r.id]);
}
const forgotten = room("forgotten", "Forgotten Wing", 7, 282, 201, "Survive Blackbeard’s invasion");
fork(eternal, forgotten, false, 154);
invasion(forgotten);
secret(forgotten, "arm6", 210, "Armament Infusion");
const vault = room("vault", "The Deepest Cells", 7, 570, 104, "Reach the grapple chest", 4000, false);
path(eternal, vault);
for (let i = 0; i < 4; i++) {
  const x = i * 960;
  platform(vault, x, 550, ground, "ground");
  platform(vault, x + 727, 208, 306);
  enemy(vault, i % 2 ? "axe" : "shield", x + 310);
}
platform(vault, 3870, 130, ground, "ground");
item(vault, "ally", "Jinbe", 1230);
item(vault, "chest", "Stretch", 2430, "Rubber Stretch");
const ace = room("ace", "Ace’s Empty Cell", 7, 870, 104, "Pick up the smoldering Vivre Card", 1440);
path(vault, ace, ["Stretch"]);
item(ace, "story", "Flame", 608, "Vivre Card");
platform(ace, 811, 629, 277);
cell(ace, "6B", 924, 277);
link(ace, ace.w, "shaft", 325, "rise", ["Flame", "Stretch"], 277);
const chase = room(
  "shaft",
  "Lockdown Shaft",
  8,
  113,
  194,
  "Climb above the poison · Up + Jump to grapple",
  660,
);
const apex = tower(chase, 72);
const clash = room("clash", "Blackbeard’s Clash", 8, 304, 194, "Survive the invasion and return east");
invasion(clash);
const detour = chase.links[0];
link(clash, clash.w, "shaft", 205, "walk", ["clear:clash"], ground, detour.y);
platform(chase, 551, 109, apex);
link(chase, chase.w, "landing", 94, "rise", [], apex);
const landing = room("landing", "Security Landing", 9, 90, 197, "Start the cargo lift");
cell(landing, 7, 351);
const lift = room("lift", "Cargo Lift", 9, 340, 197, "Defend the lift", 980);
path(landing, lift);
lift.platforms[0].kind = "lift";
item(lift, "switch", "Lift", 414, "Lift switch");
lift.waves = [
  ["wolf", "white", "axe"],
  ["shield", "shield", "bat"],
  ["axe", "axe", "shield"],
];
const overlook = room("overlook", "Lift Overlook", 9, 573, 106, "Rest before the wardens", 1360, false);
platform(overlook, 0, 506, ground, "ground");
platform(overlook, 617, 221, 319);
platform(overlook, 943, 417, ground, "ground");
cell(overlook, "7B", 301);
const duo = room("duo", "Warden’s Stand", 9, 828, 48, "Defeat both wardens", 1020);
link(lift, 980, "overlook", 89, "rise", ["clear:lift"]);
path(overlook, duo);
duo.waves = [["hanny"]];
const station = room("station", "Riot Landing", 10, 112, 198, "Break through the riot");
cell(station, 8, 366);
link(duo, 1020, "station", 76, "rise", ["clear:duo"]);
const riot = room(
  "riot",
  "The Great Riot",
  10,
  418,
  127,
  "Dive or Fire Fist through the barricades",
  6200,
  false,
);
path(station, riot);
for (let i = 0; i < 6; i++) {
  const x = i * 1000,
    y = ground - i * 95;
  platform(riot, x, i === 5 ? 1200 : 825, y, "ground");
  enemy(riot, i % 2 ? "guard" : "shield", x + 334, y);
  enemy(riot, i % 2 ? "bat" : "axe", x + 570, i % 2 ? y - 105 : y);
  if (i % 2) item(riot, "barrier", "b" + i, x + 688, "Barricade", y);
}
link(riot, riot.w, "bulkhead", 567, "rise", [], ground - 475);
const bulk = room("bulkhead", "Red Alert Bulkhead", 10, 813, 48, "Burst through the dock ceiling", 1450);
bulk.scene = 0;
platform(bulk, 798, 193, 285);
platform(bulk, 1109, 341, 173);
link(bulk, bulk.w, "last", 92, "rise", [], 173);
const last = room("last", "Surface Doors", 11, 265, 130, "Prepare for the Gates of Justice");
cell(last, 9, 289);
const gates = room(
  "gates",
  "Gates of Justice",
  11,
  715,
  130,
  "Defeat Magellan before the gates close",
  1100,
  false,
);
platform(gates, 0, 128, ground, "edge");
platform(gates, 128, 844, ground, "ground");
platform(gates, 972, 128, ground, "edge");
path(last, gates);
gates.waves = [["demon"]];

export const cells = Object.values(rooms).flatMap((room) =>
  room.items.filter((i) => i.type === "cell").map((item) => ({ room, item })),
);

// The upper cells and the lower ravine occupy the same physical hall.
// Room-local positions stay stable in the atlas and checkpoint saves.
const spans = [
  { room: hub, x: 0, y: 0 },
  { room: block, x: 835, y: -354 },
  { room: watch, x: hub.w, y: 0 },
  { room: armory, x: hub.w + watch.w, y: 0 },
];
export const origin = (r: Room) => spans.find((s) => s.room === r) ?? { room: r, x: 0, y: 0 };
const hall: Room = {
  ...hub,
  w: hub.w + watch.w + armory.w,
  top: -395,
  platforms: [],
  links: [],
  items: [],
  enemies: [],
  signs: [],
  hazards: [],
};
for (const span of spans) {
  const shift = <P extends Point>(p: P): P => ({ ...p, x: p.x + span.x, y: p.y + span.y });
  hall.platforms.push(
    ...span.room.platforms.map((p) => shift(span.room === block ? { ...p, kind: "ledge" as const } : p)),
  );
  hall.links.push(...span.room.links.filter((l) => l.type !== "trail").map(shift));
  hall.items.push(...span.room.items.map(shift));
  hall.hazards.push(...span.room.hazards.map(shift));
  hall.enemies.push(...span.room.enemies.map(shift));
  hall.signs.push(...span.room.signs.map(shift));
}
const far = origin(armory).x;
for (const [x, y, w] of [
  [1850, -53, far - 1800],
  [far + 127, 66, 169],
  [far + 321, 178, 145],
  [far + 469, 294, 154],
]) {
  hall.platforms.push({ x, y, w, kind: y < 0 ? "rail" : "ledge", unlock: "gate:armory" });
}
export const terrain = (r: Room) => (spans.some((s) => r === s.room) ? hall : r);
export function areaAt(x: number, y: number) {
  if (x >= far) return armory;
  if (x >= origin(block).x - 10 && x <= origin(block).x + block.w && y < ground + origin(block).y + 24)
    return block;
  return x >= hub.w ? watch : hub;
}
