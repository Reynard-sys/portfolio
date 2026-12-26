import type { Run } from "./run";

export const speakers = {
  luffy: { name: "Luffy", title: "Straw Hat captain" },
  buggy: { name: "Buggy", title: "The Clown" },
  three: { name: "Mr. 3", title: "Wax sculptor" },
  bon: { name: "Bon Clay", title: "Mr. 2" },
  inazuma: { name: "Inazuma", title: "Revolutionary Army" },
  iva: { name: "Ivankov", title: "Leader of Newkama Land" },
  jinbe: { name: "Jinbe", title: "Knight of the Sea" },
  magellan: { name: "Magellan", title: "Chief Warden" },
  hanny: { name: "Hannyabal", title: "Vice Warden" },
  teach: { name: "Blackbeard", title: "Marshall D. Teach" },
  guard: { name: "Prison Guard", title: "Den Den Mushi" },
};
export type Speaker = keyof typeof speakers;

export type Shot =
  | "prison" | "orders" | "card" | "descent"
  | "venom" | "ice" | "shelter"
  | "treatment" | "clock" | "recovery"
  | "cell" | "alarm" | "climbing" | "upward"
  | "shaft" | "wake" | "ledges"
  | "arrival" | "accusation" | "grasp" | "breakaway"
  | "boat" | "switch" | "gates";

export type Beat = {
  text: string;
  who?: Speaker;
  shot?: Shot;
  /** Seconds before a painted beat moves on by itself. */
  secs?: number;
  /** Play an impact on the cut. */
  toll?: boolean;
};
export type Scene = { kind: "paint" | "talk" | "mark"; title?: string; by?: string; beats: Beat[] };

const say = (who: Speaker, text: string): Beat => ({ who, text });
const talk = (...beats: Beat[]): Scene => ({ kind: "talk", beats });
const paint = (title: string, ...beats: Beat[]): Scene => ({ kind: "paint", title, beats });
const shot = (name: Shot, text: string, secs: number, toll = false): Beat => ({ shot: name, text, secs, toll });

// These are the same events on both routes. A personal rescue changes what the player witnesses.
const poison = (freed: boolean) => paint("Freezing Hell",
  shot("venom", "Luffy brought Magellan to one knee. The warden got up. Luffy couldn’t. Poison had soaked through his fists.", 6.8, true),
  shot("ice", freed
    ? "Bon Clay ran when he saw the venom. Now he’s come back through the wolves to carry Luffy out of Level 5."
    : "The other prisoners freed Bon Clay, an old friend of Luffy’s. He fought through a pack of wolves to reach him.", 7.3),
  shot("shelter", "The poison weakens every punch. Head west with Bon Clay. Somewhere under this ice lives a miracle worker.", 6.6));

const escape = (all: boolean) => paint(all ? "Six allies" : "The last order",
  shot("boat", all
    ? "Jinbe takes the helm of a stolen Navy ship. Buggy counts heads. Then he counts again. Where’s Bon Clay?"
    : "The escapees seize a Navy warship. At the Gates of Justice, the guns close in. Only the warden can let them through.", 7),
  shot("switch", "Inside Impel Down, Magellan orders the gates opened. The guards obey. Then the real Magellan walks in.", 6.3, true),
  shot("gates", "Bon Clay drops his disguise. He stayed behind to open the gates. A phone snail crackles. “Go get him, Straw Boy!”", 7.6),
  shot("card", all
    ? "241 prisoners have escaped. Luffy saves a place at the rail for Bon Clay. Ace’s card pulls toward Marineford."
    : "The gates close behind them. Ace’s card still tugs at Luffy’s hand. They turn toward Marineford.", 7.2));

// Scene IDs also identify notebook entries and saved progress. Keep legacy IDs for the two climbs.
export const scenes: Record<string, Scene> = {
  open: paint("Impel Down",
    shot("prison", "Beneath the Calm Belt lies Impel Down, the great underwater prison. Boa Hancock has smuggled you inside.", 7),
    shot("orders", "You’re Monkey D. Luffy. The Navy plans to execute your older brother, Portgas D. Ace, at Marineford.", 6, true),
    shot("card", "Ace gave you a piece of his Vivre Card. It pulls toward him. As his life slips away, the paper burns.", 6.3),
    shot("descent", "It’s pulling straight down. Fight through six levels of hell. Get to Ace before the Navy moves him.", 5.8)),
  "hell:5": poison(false),
  bell: paint("Too late",
    shot("cell", "The card points up. While Luffy fought the poison for twenty hours, the Navy took Ace away in the lift.", 6.2),
    shot("alarm", "His warship is already bound for Marineford. If Luffy wants to reach his brother alive, he’ll need a ship too.", 6.7, true),
    shot("climbing", "Luffy frees an old enemy, Crocodile, who blasts a way through the ceiling. Magellan’s venom rises below.", 6.4),
    shot("upward", "Launch up the chimney east of the cell. Keep climbing. The venom never stops, and it bites.", 6.2)),
  undertow: paint("The last climb",
    shot("shaft", "Above the furnace shaft, the Navy is pulling its ships away from the pier. The escapees need to catch just one.", 7),
    shot("wake", "The only way to the surface starts with a drop. Hit the bottom and lava will surge up the shaft after you.", 6.8, true),
    shot("ledges", "Don’t stand still on anything. Bounce off the snails and ride the hot air up to the golden beacon.", 6.6)),
  "end:all": escape(true),
  "end:some": escape(false),

  "hell:1": talk(
    say("guard", "Intruder in Crimson Hell! He’s heading down!"),
    say("luffy", "They heard me already?!")),
  "hell:2": talk(
    say("guard", "Let the wolves out. I want every cage in Wild Beast Hell shaking."),
    say("luffy", "Those little snails spring right back up when I hit ’em from above. I can bounce across!")),
  roost: talk(
    say("luffy", "Did somebody just yell “noodles”?"),
    say("guard", "The Sphinx is awake! Clear the bridge! Run, and don’t look back!")),
  "hell:3": talk(
    say("luffy", "They keep people here without food? How long?"),
    say("guard", "Starvation Hell gets all its heat from the floor below. Don’t let him open the way down."),
    say("guard", "Post men at both levers. One east, one west.")),
  "hell:4": talk(
    say("guard", "Warden, Fire Fist’s escort is on schedule. The intruder’s in Blazing Hell."),
    say("magellan", "Seal the eastern armory. If he gets through, I’ll be waiting at the bottom of the chute."),
    say("luffy", "East. Got it.")),
  "hell:6": talk(
    say("inazuma", "I found you two in the snow. Welcome to Level 5.5. The guards have no idea we’re living between floors."),
    say("bon", "Music! A stage! Straw Boy, we found it! This is Newkama Land!"),
    say("iva", "Bring that boy to the stage. My hormones can give him a fighting chance. It’ll cost him ten years of his life."),
    say("luffy", "Take ’em. Just get me back on my feet.")),
  cured: paint("Twenty hours",
    shot("treatment", "Ivankov gives Luffy a dose of healing hormones. Now his body has to fight the poison on its own.", 6.8),
    shot("clock", "For twenty hours, Bon Clay calls his friend’s name. One by one, the prisoners take up the chant.", 6.9),
    { ...shot("recovery", "You’re Dragon’s son?! I serve with him! We’re coming too, Straw Hat. East tunnel, Level 6!", 6.5), who: "iva" }),
  "hell:7": talk(
    say("iva", "Eternal Hell. The Government buries people here and strikes their names from history."),
    say("iva", "The Level 6 watch holds the wing below. Ace’s cell is east."),
    say("luffy", "ACE! Can you hear me?!")),
  empty: talk(
    say("luffy", "Ace? Hey… I came all this way. You can come out now."),
    say("iva", "Straw Hat. Your Vivre Card. You dropped it."),
    say("luffy", "It’s moving… Wait. Which way is it pointing?")),
  daylight: talk(
    say("guard", "They’ve taken a warship! Cut the lines before they get the rest of their men aboard!"),
    say("luffy", "Get everybody off the pier! I’ll keep Magellan busy."),
    say("bon", "I’ll just slip backstage for a costume change, Straw Boy.")),

  // The allies are optional and can be met out of order.
  "rescue:Buggy": talk(
    say("buggy", "You broke IN?! Straw Hat, I’ve spent every waking minute trying to get OUT!"),
    say("luffy", "I’m looking for Ace. Know a shortcut?"),
    say("buggy", "That armband of yours… Captain John’s treasure map! Hand it over and I’ll show you every cracked wall in here.")),
  "rescue:Mr. 3": talk(
    say("three", "You’ve finally come to appreciate my genius. What do you need? A key? A duplicate warden?"),
    say("luffy", "Can you make me a pair of gloves?"),
    say("three", "Gloves. My finest wax, reduced to gloves. Well, they’ll cut the burn from fire and poison in half.")),
  "rescue:Bon Clay": talk(
    say("bon", "Straw Boy! Oh, let me look at you with my own face for a moment!"),
    say("luffy", "Bon-chan! You got caught helping us get away from Alabasta!"),
    say("bon", "And I’d do it again! One touch and I can copy any face. Get me near the cargo lift and I’ll have that hatch open.")),
  "rescue:Inazuma": talk(
    say("inazuma", "Hold still. My scissors can cut a path through stone. They’ll go through a sandal even faster."),
    say("luffy", "You’re cutting up the floor?!"),
    say("inazuma", "Making a way back to Ivankov. You keep punching. I’ll help you build Haki faster.")),
  "rescue:Jinbe": talk(
    say("jinbe", "I know that hat. Ace talked about his little brother through these bars."),
    say("luffy", "You know Ace? Then come on!"),
    say("jinbe", "I owe Whitebeard the safety of Fish-Man Island. I refused to fight him. I’d give my life to save Ace."),
    say("jinbe", "Match your breathing to mine. You’ll be ready to dash again sooner.")),

  // A keeper gets one exchange per save. Retries go straight to the fight.
  "fight:alpha": talk(
    say("guard", "Blugori Alpha has the only key to Level 2. Get that ape away from the wall!"),
    say("luffy", "Why? Does he hit it when he charges?"),
    say("guard", "Who left this snail on?!"),
    say("luffy", "I’ll jump over him, then hit him while he’s seeing stars!")),
  "fight:lock": talk(
    say("guard", "Lock both doors! Send in the next squad when the first one falls."),
    say("luffy", "You’re already sure I’m gonna beat the first one?")),
  "fight:pit": talk(
    say("guard", "Minotaurus is an awakened Zoan. Knock him flat and he’ll get right back up."),
    say("luffy", "Then I’ll knock him flat twice!"),
    say("guard", "Stand clear when he stampedes! He’ll turn at the first two walls. The third one will stop him.")),
  "fight:cauldron": talk(
    say("magellan", "The Navy expects Whitebeard’s entire fleet to come for Ace. What do you think one pirate can do?"),
    say("luffy", "If I get him out today, there won’t be anybody to execute."),
    say("magellan", "And how will you hit me? Every drop on my skin is poison."),
    say("luffy", "Three heads… Jump the low ones, let the high ones pass. When he stops puffing up, I’ll get a punch in.")),
  "fight:forgotten": talk(
    say("guard", "Intruder on Level 6! This floor doesn’t exist, and neither does anybody who sees it!"),
    say("luffy", "I’m looking for Ace! Tell me which cell he’s in!"),
    say("guard", "Let the wolves out! All of them!"),
    say("luffy", "Fine. I’ll knock you all down and look for him myself!")),
  "fight:clash": talk(
    say("guard", "Blackbeard’s crew broke in! They’re heading for Level 6!"),
    say("luffy", "Blackbeard… He’s the one who handed Ace to the Navy!"),
    say("iva", "His men are buying him time! When he reaches for you, jump clear of the darkness!")),
  teach: paint("The man who caught Ace",
    { ...shot("arrival", "Zehahaha! All that racket upstairs… I should’ve known it was you, Straw Hat.", 5.7), who: "teach" },
    { ...shot("accusation", "You’re Blackbeard. You’re the one who turned Ace over to the Navy!", 4.7), who: "luffy" },
    { ...shot("grasp", "I was hunting you. Your brother got in my way. Now look what he brought me!", 5.5), who: "teach" },
    { ...shot("breakaway", "Ace is still alive! And you’re in my way!", 4.6), who: "luffy" }),
  "fight:lift": talk(
    say("guard", "Cargo lift moving! Every squad between here and Level 3, get on that platform!"),
    say("luffy", "Good. They’ll all be chasing us. Everybody else can use the stairs!")),
  "fight:duo": talk(
    say("hanny", "I’ve rehearsed my first day as warden a hundred times. Never pictured this many empty cells."),
    say("luffy", "Move! They’re gonna kill my brother!"),
    say("hanny", "And when those men reach the nearest town, whose family do you think they’ll come for?"),
    say("iva", "Watch his blades! When they catch fire, strike from above. And listen for the rhino."),
    say("hanny", "You can put me on the floor. You’ll still have to get past me when I get up.")),
  "fight:riot": talk(
    say("guard", "The keys are made of wax! Every time we take one away, another prisoner gets a copy!"),
    say("luffy", "Ha! Keep passing ’em back! We’ll clear the guards up here!")),
  "fight:gates": talk(
    say("magellan", "You came in alone for one man. Look how many are running behind you now."),
    say("luffy", "Yeah. I couldn’t have got here without them."),
    say("magellan", "Then you know what happens if my red venom reaches that ship."),
    say("iva", "Stay near the middle! When that ring stops following you, get out of it!")),
};

/** Keep IDs and positions for notes already collected on older saves. */
export type InkMark = { id: string; x: number; y: number; title: string; by: string; text: string };
export const inkMarks: InkMark[] = [
  { id: "builder", x: 3180, y: 560, title: "Property receipt", by: "Intake desk",
    text: "Prisoner Buggy surrendered two boots, a coat and a pair of hands. The hands have since gone missing. Check the ceiling before opening his door." },
  { id: "forty", x: 1980, y: 1720, title: "Groundskeeper’s bill", by: "Crimson Hell",
    text: "Sharpened the grass. Replaced twelve broken blades on the trees. Requested a second pair of gloves. The first pair is still in the hedge." },
  { id: "nought", x: 3160, y: 2760, title: "A lump of wax", by: "Mr. 3",
    text: "Exhibit A. A key made from a single glance at the original. Exhibit B. The same key after a night in a wolf’s stomach. I shall be making a third." },
  { id: "sleeve", x: 1440, y: 6960, title: "A scrap of pink satin", by: "Mr. 2",
    text: "Once, off Alabasta, we dressed up as the Straw Hats and drew the Navy away. My crew still talks about how badly I tied that green bandanna." },
  { id: "demoted", x: 620, y: 6960, title: "Water ration appeal", by: "Cell 3-B",
    text: "We held our cups against the ceiling all night. A drop formed at dawn. Six men watched it dry before it fell." },
  { id: "symbol", x: 6220, y: 10760, title: "Contamination report", by: "Prison infirmary",
    text: "Three men touched a single drop of venom when they lifted the warden’s coat. We’ve run out of antidotes. Leave the coat." },
  { id: "brass", x: 1660, y: 12600, title: "Missing persons", by: "Freezing Hell patrol",
    text: "Two sets of tracks ended at a wall of solid ice. The men on watch swear they heard someone count to four and a trumpet come in." },
  { id: "smith", x: 700, y: 15160, title: "Tonight’s programme", by: "Newkama Land",
    text: "A dance for the ones who vanished from their cells. A feast for whoever just came in out of the snow. If a guard asks, we’re all still missing." },
  { id: "short", x: 3840, y: 17000, title: "A blacked-out register", by: "Level 6 watch",
    text: "One Warlord refused the call to arms. One commander of Whitebeard’s second division awaits transfer. Someone has scratched two names through the ink. Jinbe. Ace." },
  { id: "rusk", x: 7240, y: 5000, title: "Standing orders", by: "Gate control",
    text: "Only the warden may order the Gates of Justice opened. Check his face through the observation slit. Voice identification alone is insufficient." },
];
for (const m of inkMarks) scenes["ink:" + m.id] = { kind: "mark", title: m.title, by: m.by, beats: [{ text: m.text }] };

/** Notebook order follows the route even when a crew member is rescued on a return visit. */
export const chapters: readonly (readonly [string, string])[] = [
  ["open", "Impel Down"], ["hell:1", "Crimson Hell"], ["rescue:Buggy", "Captain John’s treasure"],
  ["fight:alpha", "Blugori Alpha"], ["hell:2", "Wild Beast Hell"], ["rescue:Mr. 3", "A pair of gloves"],
  ["roost", "The Sphinx"], ["hell:3", "Starvation Hell"], ["rescue:Bon Clay", "An old friend"],
  ["fight:lock", "Lockdown"], ["fight:pit", "Minotaurus"], ["hell:4", "Blazing Hell"],
  ["rescue:Inazuma", "The revolutionary"], ["fight:cauldron", "Magellan"], ["hell:5", "Freezing Hell"],
  ["hell:6", "Newkama Land"], ["cured", "Twenty hours"], ["hell:7", "Eternal Hell"],
  ["fight:forgotten", "The Level 6 watch"], ["rescue:Jinbe", "Ace’s cellmate"], ["empty", "A loose scrap"],
  ["bell", "Too late"], ["fight:lift", "The cargo lift"], ["fight:clash", "Blackbeard’s Clash"],
  ["teach", "The man who caught Ace"],
  ["fight:duo", "Hannyabal’s stand"], ["fight:riot", "The riot"], ["undertow", "The last climb"],
  ["daylight", "The pier"], ["fight:gates", "Hell’s Judgment"],
];

function sceneFor(id: string, g: Run): Scene {
  if (id === "hell:5" && g.has("Bon Clay")) return poison(true);
  if (id === "fight:lift" && g.has("Bon Clay"))
    return talk(...scenes[id].beats, say("bon", "Leave the last squad to me. Look for the hatch on the left when I get it open!"));
  if (id === "fight:gates" && g.has("Mr. 3"))
    return talk(...scenes[id].beats, say("three", "My wax held off the purple stuff. That red venom eats right through it!"));
  return scenes[id];
}

/** Letters a second. */
export const PACE = 38;
/** Hold for this long to leave a scene. */
export const HOLD = 0.85;
/** A blow or jump already on its way must not turn the first page. */
const GRACE = 0.3;

export type Telling = {
  id: string;
  scene: Scene;
  beat: number;
  /** Seconds into this beat, and into the scene. */
  age: number;
  total: number;
  hold: number;
  armed: boolean;
  down: boolean;
  revealed: boolean;
};

export const begin = (id: string, g?: Run): Telling => ({
  id, scene: g ? sceneFor(id, g) : scenes[id], beat: 0, age: 0, total: 0, hold: 0,
  armed: false, down: true, revealed: false,
});
export const lettersShown = (t: Telling, calm: boolean) => (calm || t.revealed ? Infinity : Math.floor(t.age * PACE));

/** One tick of a scene. Returns true when it is over. */
export function stepTelling(t: Telling, dt: number, pressed: boolean, held: boolean, calm: boolean) {
  t.age += dt;
  t.total += dt;
  const fresh = pressed && !t.down;
  t.down = pressed;
  if (!held) t.armed = true;
  t.hold = held && t.armed ? t.hold + dt : 0;
  if (t.hold >= HOLD) return true;
  const beat = t.scene.beats[t.beat];
  const full = lettersShown(t, calm) >= beat.text.length;
  // Pictures move on by themselves, unless motion is reduced. Then the reader sets the pace.
  const due = !calm && beat.secs !== undefined && t.age >= beat.secs;
  // Revealing the caption must not jump the animation or shorten the shot.
  if (fresh && t.total > GRACE && !full) t.revealed = true;
  else if ((fresh && t.total > GRACE) || due) {
    t.beat++;
    t.age = 0;
    t.revealed = false;
    if (t.beat < t.scene.beats.length) return false;
    t.beat--;
    return true;
  }
  return false;
}

const rescueId = (name: string) => name === "Ivankov" ? "cured" : "rescue:" + name;

/** Called only on safe ground. Keep a turning point pending if the player has already left the room. */
export function dueTale(g: Run): string | undefined {
  const fresh = (id: string) => !g.has("tale:" + id);
  if (fresh("open")) return "open";
  for (const name of g.crew) {
    const rescue = rescueId(name);
    if (fresh(rescue)) return rescue;
  }
  const { id, floor } = g.zone;
  if (g.has("Flame") && fresh("bell")) return "bell";
  if (id === "ace" && !g.has("Flame") && g.x > 5900 && fresh("empty")) return "empty";
  if (id === "last" && g.has("escaped:abyss") && fresh("daylight")) return "daylight";
  if (id === "threshold" && fresh("undertow")) return "undertow";
  if (id !== "dock" && floor >= 1 && floor <= 7 && !g.has("Flame") && fresh("hell:" + floor)) return "hell:" + floor;
  if (id === "roost" && !g.has("Flame") && fresh("roost")) return "roost";
  return undefined;
}

/** Translate count-based rescues once. New saves can still have a pending conversation after a reload. */
export function catchUp(g: Run) {
  if (g.has("story:impel-down")) return;
  g.flags.add("story:impel-down");
  if (!g.has("tale:open") && g.seen.size < 2) return;
  g.flags.add("tale:open");
  for (const name of g.crew) g.flags.add("tale:" + rescueId(name));
  if (g.seen.has("roost")) g.flags.add("tale:roost");
  if (g.zone.floor > 8) g.flags.add("tale:bell");
}

/** A returning player can get the stakes back without replaying the introduction. */
export function recap(g: Run) {
  if (g.has("escaped:abyss")) return "The prisoners have a Navy ship. Hold Magellan off long enough for everyone to board.";
  if (g.has("Flame")) return "Ace has sailed for Marineford. Fight back to the surface and find a ship to follow him.";
  if (g.has("Ivankov")) return "The treatment cost twenty hours. Get to Ace’s cell in Eternal Hell before the escort leaves.";
  if (g.poisoned) return "Magellan poisoned you. Find Ivankov under the ice before you go any deeper.";
  return "The Navy plans to execute your brother Ace at Marineford. Follow his Vivre Card down to Level 6.";
}
