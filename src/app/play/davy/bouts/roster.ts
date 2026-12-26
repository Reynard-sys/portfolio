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
  /** One line a good player would tell a friend. */
  tip: string;
  load: () => Promise<{ default: Kit }>;
};

export const roster = {
  // Power
  ring: { name: "Groggy Ring", stat: 2, place: "arena", goal: "Knock them out of the ring. Three falls wins.", move: "xy", steer: "Move", a: "Charge (hold)", b: "Brace", tip: "Step aside near the rim and let them slide out.", load: () => import("./ringScene") },
  race: { name: "Dinghy Dash", stat: 2, place: "sea", goal: "First across the line.", move: "y", steer: "Change lane", a: "Stroke on the beat", b: "Surge", tip: "Sit in their wake to fill your surge.", load: () => import("./raceScene") },
  barrel: { name: "Barrel Roll", stat: 2, place: "harbour", goal: "Stay up. Three dunkings wins.", move: "x", steer: "Run", a: "Kick the barrel", b: "Grip", tip: "Reverse the spin the moment they lean.", load: () => import("./barrelScene") },
  planks: { name: "Rotten Deck", stat: 2, place: "storm", goal: "Last one standing. Two rounds wins.", move: "xy", steer: "Move", a: "Shove", b: "Leap", tip: "Cut the deck in half and keep the bigger side.", load: () => import("./planksScene") },
  feast: { name: "Meat Marathon", stat: 2, place: "tavern", goal: "Fill your belly first.", move: "none", a: "Grab", b: "Slap", tip: "A greedy hand is slow. Slap it.", load: () => import("./feastScene") },
  tug: { name: "Anchor Tug", stat: 2, place: "beach", goal: "Drag the anchor to your side.", move: "none", a: "Heave on the beat", b: "Dig in", tip: "Dig in just as they heave and they lose their footing.", load: () => import("./tugScene") },
  grip: { name: "Iron Grip", stat: 2, place: "tavern", goal: "Pin their hand. Two pins wins.", move: "x", steer: "Roll the wrist", a: "Surge", b: "Lock", tip: "A lock drains whoever surges into it.", load: () => import("./gripScene") },
  joust: { name: "Skiff Joust", stat: 2, place: "sea", goal: "Unseat them. First to three.", move: "y", steer: "Aim high or low", a: "Drive the lance", b: "Shield", tip: "Change your aim late. Early aim gets read.", load: () => import("./joustScene") },
  loot: { name: "Loot the Hold", stat: 2, place: "hold", goal: "Bank the most gold before the bell.", move: "xy", steer: "Move", a: "Tackle", b: "Drop", tip: "Heavy pockets are slow. Bank before you are caught.", load: () => import("./lootScene") },
  dodge: { name: "Swinging Boom", stat: 2, place: "mast", goal: "Do not get swept. Three hits and you are out.", move: "x", steer: "Move", a: "Jump", b: "Duck", tip: "Bump them just before the spar arrives.", load: () => import("./dodgeScene") },
  // Reflex
  blades: { name: "Crossed Blades", stat: 3, place: "deck", goal: "Win two rounds.", move: "x", steer: "Move", a: "Cut (hold: heavy)", b: "Guard (moving: dash)", tip: "Guard at the last moment to parry, then cut.", load: () => import("./bladesScene") },
  rally: { name: "Powder Rally", stat: 3, place: "harbour", goal: "Get the keg past them. First to five.", move: "xy", steer: "Move and aim", a: "Bat it back (hold: catch)", b: "Lob", tip: "The last instant hits hardest.", load: () => import("./rallyScene") },
  draw: { name: "Quick Draw", stat: 3, place: "beach", goal: "Draw first on the signal. Three wins.", move: "none", a: "Draw", b: "Fake a twitch", tip: "Early is a foul. Make them flinch.", load: () => import("./drawScene") },
  knives: { name: "Knife Dance", stat: 3, place: "hold", goal: "Land five knives.", move: "y", steer: "Pick a height", a: "Throw", b: "Snatch", tip: "A snatched knife is yours to throw.", load: () => import("./knivesScene") },
  hotbomb: { name: "Hot Bomb", stat: 3, place: "deck", goal: "Do not be holding it. Three blasts and you are out.", move: "x", steer: "Move", a: "Throw", b: "Swat it back", tip: "Holding it scores. Holding it too long hurts.", load: () => import("./hotbombScene") },
  slice: { name: "Cannon Slice", stat: 3, place: "storm", goal: "Clean cuts hurt the rival. Empty their hearts.", move: "none", a: "Cut high", b: "Cut low", tip: "Let the powder kegs pass.", load: () => import("./sliceScene") },
  climb: { name: "Rigging Race", stat: 3, place: "mast", goal: "Reach the crow's nest first.", move: "x", steer: "Change rope", a: "Climb on the beat", b: "Kick down", tip: "The leader can kick. The chaser can swing wide.", load: () => import("./climbScene") },
  harpoon: { name: "Harpoon", stat: 3, place: "sea", goal: "Land the heavier catch.", move: "y", steer: "Aim", a: "Throw", b: "Yank theirs", tip: "Lead the fish. Gold ones are worth the miss.", load: () => import("./harpoonScene") },
  gulls: { name: "Gull Whack", stat: 3, place: "harbour", goal: "Whack the most gulls.", move: "xy", steer: "Pick a perch", a: "Whack", b: "Fake", tip: "Parrots cost you. So does losing a race to a perch.", load: () => import("./gullsScene") },
  drums: { name: "War Drums", stat: 3, place: "arena", goal: "Answer their beat. Break them three times.", move: "none", a: "Don", b: "Ka", tip: "Rests are harder to answer than speed.", load: () => import("./drumsScene") },
  // Wits
  broadside: { name: "Broadside", stat: 4, place: "sea", goal: "Sink their ship.", move: "xy", steer: "Sail and aim", a: "Fire (hold: power)", b: "Grapeshot", tip: "Your last shot leaves a trail. Correct from it.", load: () => import("./broadsideScene") },
  bluff: { name: "Treasure Bluff", stat: 4, place: "tavern", goal: "Take all their dice.", move: "xy", steer: "Change the bid", a: "Bid", b: "Call the lie", tip: "Watch their face when the bid climbs.", load: () => import("./bluffScene") },
  shells: { name: "Three Cups", stat: 4, place: "harbour", goal: "Follow the pearl. First to three.", move: "x", steer: "Pick a cup", a: "Choose or swap", b: "Fake a swap", tip: "Fakes cost time but break the eye.", load: () => import("./shellsScene") },
  cards: { name: "Captain's Cards", stat: 4, place: "tavern", goal: "Win the richer half of the hoard.", move: "x", steer: "Pick a card", a: "Play it", b: "Peek at the last trick", tip: "Lose small on small prizes.", load: () => import("./cardsScene") },
  glyphs: { name: "Lost Glyphs", stat: 4, place: "cave", goal: "Remember longer than they do.", move: "xy", steer: "Pick a glyph", a: "Press it", b: "Look again (once)", tip: "Repeat a glyph to trip them.", load: () => import("./glyphsScene") },
  traps: { name: "Booby Deck", stat: 4, place: "deck", goal: "Cross their trapped deck first.", move: "xy", steer: "Pick a plank", a: "Step or set a trap", b: "Tap to test (slow)", tip: "The number says how many traps touch that plank.", load: () => import("./trapsScene") },
  dig: { name: "Dig for Gold", stat: 4, place: "beach", goal: "Dig up two chests first.", move: "xy", steer: "Pick a spot", a: "Dig", b: "Mark", tip: "They can read your holes too.", load: () => import("./digScene") },
  fuse: { name: "Short Fuse", stat: 4, place: "hold", goal: "Leave them the last fuse. Three wins.", move: "x", steer: "How many", a: "Cut", b: "Peek (once)", tip: "Count backwards from the last one.", load: () => import("./fuseScene") },
  flags: { name: "Four Flags", stat: 4, place: "arena", goal: "Four of your flags in a line.", move: "x", steer: "Pick a column", a: "Drop", b: "Knock a flag out (once)", tip: "Build two threats at once.", load: () => import("./flagsScene") },
  stars: { name: "Star Chart", stat: 4, place: "mast", goal: "Match the chart. First to five.", move: "xy", steer: "Pick a chart", a: "Call it", b: "Cloud their view (once)", tip: "Find one odd star, not the whole shape.", load: () => import("./starsScene") },
} satisfies Record<string, Entry>;

export type Trial = keyof typeof roster;
export const trialKeys = Object.keys(roster) as Trial[];
export const entry = (key: Trial): Entry => roster[key];
