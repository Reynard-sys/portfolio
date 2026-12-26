import type { Place } from "../core/backdrop";
import type { Bout, BoutOptions, Side } from "../core/bout";
import type { Mind, Temper } from "../core/mind";
import type { Scene } from "../core/scene";

export type Stat = 2 | 3 | 4;
/** What a bout file hands over. Loaded on demand, so the menu never pays for thirty games. */
export type Kit<B extends Bout = Bout> = {
  make: (options: BoutOptions) => B;
  mind: (bout: B, side: Side, skill: number, temper: Temper, seed: string) => Mind<B>;
  Scene: new (...args: ConstructorParameters<typeof Scene<B>>) => Scene<B>;
};
/** Erases the bout type at the registry, where every kit is used through the base classes. */
export const kit = <B extends Bout>(k: Kit<B>) => k as unknown as Kit;

export type Entry = {
  name: string;
  stat: Stat;
  place: Place;
  /** How to win, in one line. */
  goal: string;
  /** Which way the stick matters. "none" hides it on touch. */
  move: "x" | "y" | "xy" | "none";
  /** What moving does. */
  steer?: string;
  a: string;
  b?: string;
  /** The bout makes its own rhythm, so the house band stays silent. */
  quiet?: boolean;
  /** One line a good player would tell a friend. */
  tip: string;
  load: () => Promise<{ default: Kit }>;
};

export const roster = {
  // Power
  ring: { name: "Groggy Ring", stat: 2, place: "arena", goal: "Knock them out of the ring. Three falls wins.", move: "xy", steer: "Move", a: "Charge (hold)", b: "Brace", tip: "Step aside near the rim and let them slide out.", load: () => import("./ringScene") },
  race: { name: "Dinghy Dash", stat: 2, place: "sea", goal: "First across the line.", move: "y", steer: "Change lane", a: "Stroke (on beat)", b: "Surge", tip: "Sit in their wake to fill your surge.", load: () => import("./raceScene") },
  barrel: { name: "Barrel Roll", stat: 2, place: "harbour", goal: "Stay on top. Dunk them three times.", move: "x", steer: "Run against the spin", a: "Kick (reverse)", b: "Grip", tip: "Kick when they lean, and grip when they lift a foot.", load: () => import("./barrelScene") },
  planks: { name: "Rotten Deck", stat: 2, place: "storm", goal: "Every plank breaks under you. Three falls wins.", move: "xy", steer: "Step", a: "Shove", b: "Leap (over gap)", tip: "Cut off their floor, then shove them into the gap.", load: () => import("./planksScene") },
  feast: { name: "Meat Marathon", stat: 2, place: "tavern", goal: "Fill your belly first.", move: "none", a: "Grab", b: "Slap", tip: "A greedy hand is slow. Slap it.", load: () => import("./feastScene") },
  tug: { name: "Anchor Tug", stat: 2, place: "beach", goal: "Drag the anchor to your side. Two hauls wins.", move: "none", a: "Heave (on beat)", b: "Dig in", tip: "Dig in just as they heave and they lose their footing.", load: () => import("./tugScene") },
  grip: { name: "Iron Grip", stat: 2, place: "tavern", goal: "Pin their hand. Two pins wins.", move: "x", steer: "Roll the wrist", a: "Surge", b: "Lock", tip: "A lock drains whoever surges into it.", load: () => import("./gripScene") },
  joust: { name: "Skiff Joust", stat: 2, place: "sea", goal: "Unseat them for two, graze for one. First to six.", move: "y", steer: "Aim high or low", a: "Drive (lance)", b: "Shield", tip: "Show one height, then switch before the last half second.", load: () => import("./joustScene") },
  loot: { name: "Loot the Hold", stat: 2, place: "hold", goal: "Bank the most gold before the bell.", move: "xy", steer: "Move", a: "Tackle", b: "Drop", tip: "Heavy pockets are slow. Bank before you are caught.", load: () => import("./lootScene") },
  dodge: { name: "Swinging Boom", stat: 2, place: "mast", goal: "Do not get swept. Three hits and you are out.", move: "x", steer: "Run (into them: shove)", a: "Jump", b: "Duck", tip: "Shove them just before the arm arrives. Ducking stops a shove.", load: () => import("./dodgeScene") },
  // Reflex
  blades: { name: "Crossed Blades", stat: 3, place: "deck", goal: "Win two rounds.", move: "x", steer: "Move", a: "Cut (hold: heavy)", b: "Guard (moving: dash)", tip: "Guard at the last moment to parry, then cut.", load: () => import("./bladesScene") },
  rally: { name: "Powder Rally", stat: 3, place: "harbour", goal: "Get the keg past them. First to five.", move: "xy", steer: "Move and aim", a: "Bat it back (hold: catch)", b: "Lob", tip: "The last instant hits hardest.", load: () => import("./rallyScene") },
  draw: { name: "Quick Draw", stat: 3, place: "beach", goal: "Draw first on the gold burst. Three wins.", move: "none", a: "Draw", b: "Fake a twitch", tip: "Two early draws lose the round. Fake late, when they expect the signal.", load: () => import("./drawScene") },
  knives: { name: "Knife Dance", stat: 3, place: "hold", goal: "Land five knives first.", move: "y", steer: "Change shelf", a: "Throw (hold: all three)", b: "Snatch", tip: "A miss sticks in their wall and arms them. Make it count.", load: () => import("./knivesScene") },
  hotbomb: { name: "Hot Bomb", stat: 3, place: "deck", goal: "Fill your gold purse holding the bomb, or blast them three times.", move: "x", steer: "Move", a: "Throw (hold: farther)", b: "Swat / Steal", tip: "Holding it scores faster in the red. Swat to knock it back or fend off a steal.", load: () => import("./hotbombScene") },
  slice: { name: "Cannon Slice", stat: 3, place: "storm", goal: "Cut high or low. Perfect cuts strike back. Empty their hearts.", move: "none", a: "Cut high (hold: heavy)", b: "Cut low (hold: heavy)", tip: "Let lit kegs pass. A perfect cut sends halves at the rival.", load: () => import("./sliceScene") },
  climb: { name: "Rigging Race", stat: 3, place: "mast", goal: "Reach the crow's nest first.", move: "x", steer: "Change rope", a: "Climb on the beat", b: "Kick", tip: "Swing onto an updraft and it carries you past them.", load: () => import("./climbScene") },
  harpoon: { name: "Harpoon", stat: 3, place: "sea", goal: "Land the heavier catch.", move: "y", steer: "Aim", a: "Throw (hold: farther)", b: "Yank your line", tip: "Hit the fish they are reeling in and it is yours.", load: () => import("./harpoonScene") },
  gulls: { name: "Gull Whack", stat: 3, place: "harbour", goal: "Whack the most gulls.", move: "xy", steer: "Pick a barrel", a: "Whack", b: "Shoo", tip: "Too far to win the race? Shoo the gull to your side.", load: () => import("./gullsScene") },
  drums: { name: "War Drums", quiet: true, stat: 3, place: "arena", goal: "Answer their beat. Break them three times.", move: "none", a: "Drum skin", b: "Drum rim", tip: "Rests are harder to answer than speed.", load: () => import("./drumsScene") },
  // Wits
  broadside: { name: "Broadside", stat: 4, place: "sea", goal: "Sink their ship.", move: "xy", steer: "Sail, and aim the gun", a: "Fire (hold: power)", b: "Shoot it down", tip: "Your last shot leaves a trail. Correct from it, then sail before they correct from theirs.", load: () => import("./broadsideScene") },
  bluff: { name: "Treasure Bluff", stat: 4, place: "tavern", goal: "Take all their dice. Bid what is under both cups.", move: "xy", steer: "Change the bid", a: "Bid", b: "Call the lie", tip: "Every rival has two habits that mean a lie. Find them in the first rounds.", load: () => import("./bluffScene") },
  shells: { name: "Three Cups", stat: 4, place: "harbour", goal: "Follow the pearl, then hide it from them. First to three.", move: "x", steer: "Pick the cups", a: "Swap or choose", b: "Fake, or call stop (once)", tip: "Swap again just as the cups land and they fly.", load: () => import("./shellsScene") },
  cards: { name: "Captain's Cards", stat: 4, place: "tavern", goal: "Win the most gold. The higher card takes the prize.", move: "x", steer: "Pick a card", a: "Play it", b: "Raise (once)", tip: "Raise a prize you do not want, and watch them waste a seven on it.", load: () => import("./cardsScene") },
  glyphs: { name: "Lost Glyphs", stat: 4, place: "cave", goal: "Repeat the row, then add one. First to two slabs.", move: "xy", steer: "Pick a glyph", a: "Press it", b: "Peek / Call (peek once)", tip: "Repeats and twin shapes trip them. Call their slip when they miss.", load: () => import("./glyphsScene") },
  traps: { name: "Booby Deck", stat: 4, place: "deck", goal: "Cross their trapped deck twice.", move: "xy", steer: "Pick a plank", a: "Step or set a trap", b: "Tap to test (slow)", tip: "The number says how many traps touch that plank.", load: () => import("./trapsScene") },
  dig: { name: "Dig for Gold", stat: 4, place: "beach", goal: "Haul up three chests first.", move: "xy", steer: "Run", a: "Dig", b: "Shove, or dig your heels in", tip: "Shove them off the chest. Digging when they come? Heels in.", load: () => import("./digScene") },
  fuse: { name: "Short Fuse", stat: 4, place: "hold", goal: "Cut one to three. Avoid red. First to three.", move: "none", a: "Cut", b: "Peek, or stop", tip: "A knot drags the next fuse down too. Save your peek for the end.", load: () => import("./fuseScene") },
  flags: { name: "Four Flags", stat: 4, place: "arena", goal: "Four in a line scores. Two lines wins.", move: "x", steer: "Pick a column", a: "Drop", b: "Kick out the lowest", tip: "A line bursts and the flags above it fall. Build so the fall scores too.", load: () => import("./flagsScene") },
  stars: { name: "Star Chart", stat: 4, place: "mast", goal: "Match the chart. First to five.", move: "xy", steer: "Pick a chart", a: "Call it", b: "Cloud their view (once)", tip: "Find one odd star, not the whole shape.", load: () => import("./starsScene") },
} satisfies Record<string, Entry>;

export type Trial = keyof typeof roster;
export const trialKeys = Object.keys(roster) as Trial[];
export const entry = (key: Trial): Entry => roster[key];
