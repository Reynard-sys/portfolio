/**
 * Everything the game says about its story, in one place. Change the words here and nothing else has to move.
 *
 * Old Marrow is a bell hung under the prison. Every locked cell is a weight on its chain, and full cells keep it still.
 * When it rings, the sea under the prison rises: the Undertow. Orsa Vell drew the maps of the place, was locked up for
 * what she left off them, and guides the player with marks in ink. The Tallyman counts the drowned.
 */
import type { Run } from "./run";

export type Speaker = "orsa" | "tally";
export const speakers: Record<Speaker, { name: string; title: string }> = {
  orsa: { name: "Orsa Vell", title: "Cartographer" },
  tally: { name: "The Tallyman", title: "Keeper of the count" },
};

export type Shot =
  | "prison" | "bell" | "weights" | "undertow" | "desk"
  | "alarm" | "toll" | "climbing" | "upward"
  | "shaft" | "drowned" | "wake" | "ledges"
  | "fall" | "mud" | "open" | "boat"
  | "gates" | "still" | "ebb" | "cell";

/** One picture or one spoken line. */
export type Beat = {
  text: string;
  who?: Speaker;
  shot?: Shot;
  /** Seconds before a painted beat moves on by itself. */
  secs?: number;
  /** The bell is heard as this beat begins. */
  toll?: boolean;
};
export type Scene = { kind: "paint" | "talk" | "mark"; title?: string; by?: string; beats: Beat[] };

const orsa = (text: string): Beat => ({ who: "orsa", text });
const tally = (text: string): Beat => ({ who: "tally", text });
const talk = (...beats: Beat[]): Scene => ({ kind: "talk", beats });
const paint = (title: string, ...beats: Beat[]): Scene => ({ kind: "paint", title, beats });
const shot = (name: Shot, text: string, secs = 6.4, toll = false): Beat => ({ shot: name, text, secs, toll });

export const scenes: Record<string, Scene> = {
  // ---- Painted scenes ----
  open: paint("Old Marrow",
    shot("prison", "This prison goes down 950 metres. People think it was built to hold criminals.", 5.2),
    shot("bell", "It was built to hold a bell. The bell is called Old Marrow, and it hangs under the lowest floor.", 5.8),
    shot("weights", "Every locked cell is a weight on its chain. Full cells keep it still.", 5),
    shot("undertow", "If it rings, the sea under the prison rises. We call that the Undertow.", 5.4),
    shot("desk", "I’m Orsa Vell. I drew the maps of this place, and then they locked me in it.", 5.2),
    shot("desk", "You came for somebody. That scrap of card burns toward him, and he’s on the bottom floor. The card knows where he is. My ink knows the way.", 8.2)),
  bell: paint("One stroke",
    shot("cell", "They moved him before you got here. Look at your card, though. It’s still warm, so he’s alive.", 7),
    shot("alarm", "That was the alarm. Every guard in the prison heard it.", 5),
    shot("toll", "So did Old Marrow. The alarm shook the lowest floor, and the bell swung.", 6.4, true),
    shot("climbing", "One stroke was enough. The water under us has started to climb.", 6),
    shot("upward", "You can’t follow him from a cell. Go up. I’ll mark the walls.", 6)),
  undertow: paint("The Undertow",
    shot("shaft", "The Undertow is under this shaft. It came up through the furnaces, so it glows.", 6.2),
    shot("drowned", "Everyone who drowned here is in it. It wants more.", 5.6),
    shot("wake", "The way out goes down first, then back up. It will wake when you reach the bottom.", 6.6),
    shot("ledges", "Don’t stop to look at it. The blue ledges hold it back for a few seconds.", 6.2)),
  "end:all": paint("Nothing on the chain",
    shot("fall", "Six cells empty. With no weight left on the chain, Old Marrow fell.", 6.4),
    shot("mud", "It landed mouth down and filled with mud. It can’t ring any more.", 6.4, true),
    shot("open", "The Undertow went looking for people to keep. Every door was open.", 6.2),
    shot("boat", "Your card is pointing out to sea now. So that’s where you’re going.", 6),
    shot("boat", "I walked out with everyone else. I’ve started a new map. There’s nothing on it yet.", 8)),
  "end:some": paint("Still ringing",
    shot("gates", "You’re out, and the gates have closed behind you. Your card is pointing out to sea. Follow it.", 7),
    shot("still", "The bell is hanging straight again. There are still people in the cells, so it has its weight.", 7),
    shot("ebb", "The Undertow went back down. It can wait.", 5.4),
    shot("cell", "I’m still in here. I’ve drawn every door you missed. Come back for them.", 7.4)),

  // ---- First steps into each hell ----
  "hell:1": talk(
    orsa("You found my first mark. This is only ink. The rest of me is in a cell a long way down."),
    orsa("A keeper runs each floor. Beat the keeper and the way down opens."),
    orsa("My map fills in as you walk. Look at it when you’re lost.")),
  "hell:2": talk(
    orsa("These are the kennels. The wolves will jump at you, even on a low ledge."),
    orsa("See the pale wings in the air? Strike down on them and they’ll throw you back up.")),
  "hell:3": talk(
    orsa("No food is ever sent to this floor. The guards call that saving money."),
    orsa("Two levers hold the middle door shut. One is far to the west, the other far to the east.")),
  "hell:4": talk(
    orsa("The furnaces are on this floor. If the ground glows, stay off it."),
    orsa("There’s an armory to the east. Get what’s inside it before you drop down to the warden.")),
  "hell:5": talk(
    orsa("That poison is still in you. You’ll hit softer until somebody treats it."),
    orsa("Go west through the snow. There are people under the ice who can help.")),
  "hell:6": talk(
    orsa("This floor isn’t on the prison’s plans. I found it, and I drew a blank wall here instead."),
    orsa("The wardens worked that out in the end. It’s why I’m in a cell."),
    orsa("I’d draw the wall again.")),
  "hell:7": talk(
    orsa("This is the bottom floor. Old Marrow is hanging right under your feet."),
    orsa("There’s an old wing below the hub. Something down there counts the dead. You don’t have to go and meet it."),
    orsa("Your friend’s cell is east.")),

  // ---- Before each keeper ----
  "fight:alpha": talk(
    orsa("There’s a beast in here with an axe. It has the key to the next floor."),
    orsa("When it lowers its head and charges, jump over it. If it hits the wall it’ll be stunned, and you can hit it freely.")),
  "fight:pit": talk(
    orsa("The bull is much faster than he looks."),
    orsa("Once he’s angry he’ll stampede. He turns around at the first two walls. The third one stuns him."),
    orsa("He gets up once after you beat him, so save some strength.")),
  "fight:cauldron": talk(
    orsa("That’s the warden. Keep off anything purple."),
    orsa("His dragon’s heads strike one after another. Jump the low ones. Stand still and the high one goes over you."),
    orsa("When he swells up, your blows will bounce off. Back away and wait.")),
  "fight:duo": talk(
    orsa("There are two of them. The beast comes at you while the other one waits for his chance."),
    orsa("The one with the blades won’t stay down. He’ll get up twice."),
    orsa("When his blades catch fire, nothing gets through from the front. Hit him from above.")),
  "fight:gates": talk(
    orsa("I can smell the sea from here. One more fight."),
    orsa("Near the end a ring will follow you along the pier. When it stops moving, get out of it."),
    orsa("The ends of the pier will break off. Stay near the middle.")),
  "fight:forgotten": talk(
    tally("Nine thousand, four hundred and two."),
    orsa("That’s the Tallyman. He writes down everyone who drowns here."),
    tally("One standing. Not written yet. Hold still."),
    orsa("His quill sweeps low and wide, so jump it. When he counts on his beads, they fall where you’re standing. Keep moving.")),

  // ---- Fights without a keeper ----
  "fight:lock": talk(
    orsa("They’ve locked both doors."),
    orsa("They come in groups. Finish one before the next arrives.")),
  "fight:clash": talk(
    orsa("The guards were sent to stop you. The tide got here first."),
    orsa("Neither of them will let you past.")),
  "fight:lift": talk(
    orsa("This lift is slow and very loud."),
    orsa("Everyone on four floors knows you’re on it. Stay on the platform.")),
  "fight:riot": talk(
    orsa("The prisoners up here broke out by themselves."),
    orsa("Climb while the guards are busy.")),

  // ---- Turning points ----
  cured: talk(
    orsa("The poison’s gone. You’ll hit as hard as you used to, and heal a little faster."),
    orsa("There’s a tunnel east of the stage. It goes to the floor that isn’t on the plans.")),
  empty: talk(
    orsa("This is the cell. The chains are broken and nobody’s in it."),
    orsa("Something’s still burning on the floor. Take it with you.")),
  daylight: talk(
    orsa("That’s daylight. The bulkhead will hold the tide for now."),
    orsa("One man is left between you and the gates. You’ve met him.")),

  // ---- After each rescue, by how many are out ----
  "rescue:1": talk(
    orsa("Did you feel the floor move? One cell is empty, so there’s less weight on the bell."),
    orsa("Keep opening doors anyway. People aren’t ballast.")),
  "rescue:2": talk(
    orsa("That’s two. The bell is swinging about a finger’s width."),
    orsa("It hasn’t rung. We still have time.")),
  "rescue:3": talk(
    orsa("Three. There’s dust coming down in my cell."),
    orsa("I measured that chain when I drew the low floors. Half of what held it was people.")),
  "rescue:4": talk(
    orsa("Four. I can hear the bell humming through the floor now."),
    orsa("The ones who built this place never thought anyone would open the doors.")),
  "rescue:5": talk(
    orsa("Five. One more and the chain goes slack."),
    orsa("I’ve thought about what happens then. Open the last door.")),
  "rescue:6": talk(
    orsa("Six. There’s nothing on the chain now."),
    orsa("If the Undertow comes, it’ll find empty rooms. Get everyone out.")),
};

/** Notes left in the side rooms. Read in any order, they tell what happened to the clerk. */
export type InkMark = { id: string; x: number; y: number; title: string; by: string; text: string };
export const inkMarks: InkMark[] = [
  { id: "builder", x: 3180, y: 560, title: "Scratched beside a cell door", by: "A builder",
    text: "We hung the bell first and built the prison on top of it. I asked what the cells were for. The foreman said the bell needs weight, and prisoners are cheaper than stone." },
  { id: "forty", x: 1980, y: 1720, title: "A page from a day book", by: "Ebbe Rusk, clerk",
    text: "Forty people came down today, and I wrote forty names. The warden told me numbers would do. I’ve kept the names." },
  { id: "nought", x: 3160, y: 2760, title: "A page from a day book", by: "Ebbe Rusk, clerk",
    text: "The bell rang in the night and the lowest floor flooded. Nineteen people drowned. I’ve been told to write that nobody did." },
  { id: "sleeve", x: 1440, y: 6960, title: "Ink on a strip of linen", by: "Ebbe Rusk, clerk",
    text: "I write the real count on the inside of my sleeve. It’s 212 tonight. Somebody should have it right." },
  { id: "demoted", x: 620, y: 6960, title: "A page from a day book", by: "Ebbe Rusk, clerk",
    text: "They found the sleeve. I’m posted to the lowest floor now, where nobody checks the books. I can count properly there." },
  { id: "symbol", x: 6220, y: 10760, title: "A note on squared paper", by: "Orsa Vell",
    text: "I met the clerk while I was measuring the low floors. He asked me to put the drowned on my map. I said there was no symbol for that, and I’ve been sorry ever since." },
  { id: "brass", x: 1660, y: 12600, title: "A page from a day book", by: "Ebbe Rusk, clerk",
    text: "I hear the bell when it isn’t ringing. I’ve asked the smith for something to cover my ears. She has some brass left over from the bell." },
  { id: "smith", x: 700, y: 15160, title: "Chalked on an anvil", by: "Hanne Dole, smith",
    text: "I made the clerk a helmet out of the spare brass. That was a year ago and he hasn’t taken it off. I don’t think he can." },
  { id: "short", x: 3840, y: 17000, title: "A note on squared paper", by: "Orsa Vell",
    text: "I’ve checked his ledger against every cell on every floor. It’s one name short. He has counted everyone who drowned here except himself." },
  { id: "rusk", x: 7240, y: 5000, title: "A note on squared paper", by: "Orsa Vell",
    text: "Ebbe Rusk, clerk, drowned on the lowest floor. I’ve written it on my map, because he won’t. If you met him, that’s who he was." },
];
for (const m of inkMarks) scenes["ink:" + m.id] = { kind: "mark", title: m.title, by: m.by, beats: [{ text: m.text }] };

/** What the notebook calls each scene it can show again, in the order a run meets them. */
export const chapters: readonly (readonly [string, string])[] = [
  ["open", "Old Marrow"], ["hell:1", "The first mark"], ["hell:2", "The kennels"], ["hell:3", "The hungry floor"],
  ["hell:4", "The furnaces"], ["hell:5", "The cold"], ["cured", "The cure"], ["hell:7", "The bottom floor"],
  ["fight:forgotten", "The Tallyman"], ["empty", "The empty cell"], ["bell", "One stroke"], ["undertow", "The Undertow"], ["daylight", "Daylight"],
];

/** Letters a second. */
export const PACE = 58;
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
};

export const begin = (id: string): Telling => ({ id, scene: scenes[id], beat: 0, age: 0, total: 0, hold: 0, armed: false, down: true });
export const lettersShown = (t: Telling, calm: boolean) => (calm ? Infinity : Math.floor(t.age * PACE));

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
  if (fresh && t.total > GRACE && !full) t.age = beat.text.length / PACE;
  else if ((fresh && t.total > GRACE) || due) {
    t.beat++;
    t.age = 0;
    if (t.beat < t.scene.beats.length) return false;
    t.beat--;
    return true;
  }
  return false;
}

/** The scene that is due where the player stands, if there is one. Fights and the ending ask for theirs by name. */
export function dueTale(g: Run): string | undefined {
  const fresh = (id: string) => !g.has("tale:" + id);
  if (fresh("open")) return "open";
  const n = g.crew.length;
  if (n && fresh("rescue:" + n)) return "rescue:" + n;
  const { id, floor } = g.zone;
  if (g.has("Ivankov") && id === "sanctuary" && fresh("cured")) return "cured";
  if (id === "ace" && !g.has("Flame") && g.x > 5900 && fresh("empty")) return "empty";
  if (id === "last" && g.has("escaped:abyss") && fresh("daylight")) return "daylight";
  if (g.has("Flame") && (floor === 7 || floor === 8) && fresh("bell")) return "bell";
  if (id === "threshold" && fresh("undertow")) return "undertow";
  if (id !== "dock" && floor >= 1 && floor <= 7 && !g.has("Flame") && fresh("hell:" + floor)) return "hell:" + floor;
  return undefined;
}

/** A save from before there was a story should not be told all of it at once. */
export function catchUp(g: Run) {
  if (g.has("tale:open") || g.seen.size < 2) return;
  g.flags.add("tale:open");
  for (let i = 1; i <= g.crew.length; i++) g.flags.add("tale:rescue:" + i);
  if (g.zone.floor > 8) g.flags.add("tale:bell");
}
