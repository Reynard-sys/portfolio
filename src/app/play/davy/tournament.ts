import { randomStream, sample } from "../voyage";
import type { Edge } from "./core/bout";
import type { Temper } from "./core/mind";
import { roster, trialKeys, type Stat, type Trial } from "./bouts/roster";

export type { Stat, Trial };

/** Name, trade, Power, Reflex, Wits. */
export const pirates = [
  ["Luffy", "Captain", 5, 4, 2],
  ["Zoro", "Swordsman", 4, 5, 2],
  ["Nami", "Navigator", 2, 4, 5],
  ["Sanji", "Cook", 4, 5, 2],
  ["Robin", "Archaeologist", 2, 3, 5],
  ["Jinbe", "Helmsman", 5, 2, 4],
  ["Usopp", "Sniper", 2, 5, 4],
  ["Chopper", "Doctor", 1, 4, 5],
  ["Franky", "Shipwright", 5, 3, 2],
  ["Brook", "Musician", 2, 5, 3],
  ["Makino", "Bartender", 2, 3, 5],
  ["Zeff", "Head cook", 5, 2, 3],
  ["Crocus", "Keeper", 3, 2, 5],
  ["Iceburg", "Mayor", 2, 3, 5],
  ["Rayleigh", "Dark King", 3, 4, 4],
  ["Morgan", "Axe-Hand", 5, 3, 1],
  ["Lucci", "CP9 agent", 4, 5, 1],
  ["Akainu", "Admiral", 5, 2, 3],
  ["Reynard", "Grandmaster", 5, 5, 5],
] as const;
export const CHAMPION = pirates.length - 1;

/** How each fighter plays, and a hint about their habits. */
export const manner: readonly (Temper & { says: string })[] = [
  { bold: 1, patient: 0.15, sly: 0.05, says: "Winner gets the meat! I’m going first!" },
  { bold: 0.85, patient: 0.4, sly: 0.35, says: "One opening. That’s all I need." },
  { bold: 0.4, patient: 0.75, sly: 0.6, says: "I had you charted before you stood up." },
  { bold: 0.8, patient: 0.4, sly: 0.3, says: "Mind the kick. The second one’s faster." },
  { bold: 0.25, patient: 0.65, sly: 0.95, says: "How interesting. You always look before you move." },
  { bold: 0.35, patient: 0.95, sly: 0.2, says: "Even a great wave must break. I can wait." },
  { bold: 0.2, patient: 0.85, sly: 0.5, says: "I’m only dangerous when I’m scared. I’m scared." },
  { bold: 0.35, patient: 0.8, sly: 0.55, says: "You’re breathing too fast. I’ll wait." },
  { bold: 0.95, patient: 0.1, sly: 0.2, says: "Full power from the first bell. SUUUPER!" },
  { bold: 0.5, patient: 0.4, sly: 0.8, says: "Listen for the rest. That’s where I strike!" },
  { bold: 0.3, patient: 0.55, sly: 1, says: "Another round? I’ve learned your tells." },
  { bold: 0.6, patient: 0.6, sly: 0.2, says: "A good cook knows when to turn up the heat." },
  { bold: 0.3, patient: 0.95, sly: 0.1, says: "You go ahead. I’m reading." },
  { bold: 0.65, patient: 0.35, sly: 0.75, says: "One loose bolt and your whole plan sinks." },
  { bold: 0.55, patient: 0.8, sly: 0.65, says: "Show me your best move. Just once will do." },
  { bold: 1, patient: 0.15, sly: 0.05, says: "I swing first. You fall." },
  { bold: 0.8, patient: 0.55, sly: 0.45, says: "You blink too often." },
  { bold: 0.9, patient: 0.3, sly: 0.4, says: "Justice never retreats." },
  { bold: 0.7, patient: 0.7, sly: 0.7, says: "You’ve come for my crown. Let’s see your nerve." },
];

export const stats: Record<Stat, string> = { 2: "Power", 3: "Reflex", 4: "Wits" };
export const colors: Record<Stat, string> = { 2: "#fa6a42", 3: "#00bfd3", 4: "#bc81ff" };
export const crews = ["Red Reef", "Citrus Gang", "Black Fin", "Iron Choir", "Moon Vipers", "Storm Kings", "Salt Widows", "Drowned Bells"];
export const pool = pirates.slice(0, -1).map((_, i) => i);
/** Two pirates who are better together, and the stat they raise by one for the whole crew. */
export const pairs = [
  [0, 3, "Giant appetite", 2],
  [6, 2, "Perfect aim", 3],
  [9, 7, "Second life", 4],
  [1, 14, "Twin blades", 3],
  [5, 8, "Shipshape", 2],
  [2, 10, "East Blue", 4],
  [4, 13, "Ancient plans", 4],
  [11, 3, "Red legs", 2],
  [7, 12, "House call", 4],
  [15, 17, "Marine might", 2],
  [16, 8, "Galley-La", 3],
] as const;
export const levels = [
  { name: "Rookie", skill: 0.05 },
  { name: "Rival", skill: 0.5 },
  { name: "Captain", skill: 0.94 },
] as const;

export type Ship = {
  name: string;
  crew: number[];
  bouts: Trial[];
  /** A feared crew fights harder, and you take two of them if you win. */
  feared: boolean;
};
export type Screen = "draft" | "chart" | "stake" | "pick" | "play" | "round" | "prize" | "paid" | "won" | "lost";

/** Reynard waits after this many matches. */
export const LEGS = 4;
const pace = [0.1, 0.3, 0.47, 0.62, 0.78];

/** One tournament run. Every roll comes from the seed, so a run can be replayed or shared. */
export class Cup {
  screen: Screen = "draft";
  offers: number[];
  crew: number[] = [];
  /** Pirates Reynard has collected from you. They fight for him in the final until you beat them. */
  lost: number[] = [];
  leg = 0;
  ships: Ship[] = [];
  ship: Ship | null = null;
  /** Named before the match. They fight one point better, and leave if you lose. */
  stake = -1;
  score = 0;
  enemyScore = 0;
  player = -1;
  opponent = -1;
  rested = -1;
  won = false;
  summary = "";
  /** Bouts won this run. */
  wins = 0;
  /** Pirates still to be claimed on the prize screen. */
  claims = 0;
  seed = "";
  private seen = new Set<Trial>();
  private random: () => number;

  constructor(readonly runSeed: string) {
    this.random = randomStream(runSeed);
    this.offers = sample(pool, 5, this.random);
  }
  get final() {
    return this.leg >= LEGS;
  }
  get target() {
    return this.final ? 3 : 2;
  }
  get turn() {
    return this.score + this.enemyScore;
  }
  get finished() {
    return this.score >= this.target || this.enemyScore >= this.target;
  }
  /** The bout on the table: the one just played while its result is showing. */
  get trial(): Trial {
    const list = this.ship?.bouts ?? ["blades"];
    const at = this.screen === "round" ? this.turn - 1 : this.turn;
    return list[Math.max(0, Math.min(list.length - 1, at))];
  }
  get attr(): Stat {
    return roster[this.trial].stat as Stat;
  }
  get synergy() {
    return pairs.find(([a, b, , stat]) => stat === this.attr && this.crew.includes(a) && this.crew.includes(b));
  }
  /** A pirate's score in this bout, stake and partnership included. */
  power(id: number) {
    return pirates[id][this.attr] + (this.synergy ? 1 : 0) + (id === this.stake ? 1 : 0);
  }
  get gap() {
    return this.power(this.player) - pirates[this.opponent][this.attr];
  }
  /** Better stats meet a slightly slower rival, and carry a small edge into the bout itself. */
  get skill() {
    const base = pace[Math.min(this.leg, LEGS)] + (this.ship?.feared ? 0.13 : 0);
    return Math.max(0.02, Math.min(1, base - this.gap * 0.035 + (this.final && this.opponent === CHAMPION ? 0.1 : 0)));
  }
  get edge(): [Edge, Edge] {
    const e = Math.max(-1, Math.min(1, this.gap / 5));
    return [Math.max(0, e), Math.max(0, -e)];
  }

  draft(id: number) {
    if (this.screen !== "draft" || !this.offers.includes(id)) return;
    if (this.crew.includes(id)) this.crew = this.crew.filter((i) => i !== id);
    else if (this.crew.length < 3) this.crew.push(id);
  }
  /** Three different stats in a match, and nothing you have already played while there is a choice. */
  private program(count: number): Trial[] {
    const picked: Trial[] = [];
    const order = sample([2, 3, 4] as Stat[], 3, this.random);
    for (let i = 0; i < count; i++) {
      const stat = order[i % 3];
      const all = trialKeys.filter((k) => roster[k].stat === stat && !picked.includes(k));
      const fresh = all.filter((k) => !this.seen.has(k));
      picked.push(sample(fresh.length ? fresh : all, 1, this.random)[0]);
    }
    return picked;
  }
  sail() {
    if (this.screen === "draft" && this.crew.length !== 3) return;
    this.score = this.enemyScore = 0;
    this.rested = this.stake = -1;
    this.ship = null;
    if (this.final) {
      this.ships = [{ name: "Reynard", crew: [CHAMPION, ...this.lost], bouts: this.program(5), feared: false }];
      this.choose(0);
      return;
    }
    const free = sample(pool.filter((i) => !this.crew.includes(i) && !this.lost.includes(i)), 6, this.random);
    const names = sample(crews, 2, this.random);
    this.ships = [0, 1].map((i) => ({
      name: names[i],
      crew: free.slice(i * 3, i * 3 + 3),
      bouts: this.program(3),
      feared: i === 1,
    })).filter((ship) => ship.crew.length === 3);
    this.screen = "chart";
  }
  choose(at: number) {
    const ship = this.ships[at];
    if (!ship || (this.screen !== "chart" && !this.final)) return;
    this.ship = ship;
    this.screen = "stake";
  }
  wager(id: number) {
    if (this.screen !== "stake" || !this.crew.includes(id)) return;
    this.stake = id;
    this.pick();
  }
  private pick() {
    this.screen = "pick";
    this.player = -1;
    const crew = this.ship!.crew;
    // Reynard opens and closes the final himself; your lost pirates fill the middle.
    const others = crew.filter((i) => i !== CHAMPION);
    this.opponent = this.final
      ? this.turn % 2 === 0 || !others.length ? CHAMPION : others[((this.turn - 1) / 2) % others.length]
      : crew[this.turn % crew.length];
  }
  enter(id: number) {
    if (this.screen !== "pick" || !this.crew.includes(id) || id === this.rested) return;
    this.player = id;
    this.seed = `${this.runSeed}:${this.leg}:${this.turn}:${Math.floor(this.random() * 1e9)}`;
    this.seen.add(this.trial);
    this.screen = "play";
  }
  result(won: boolean, summary: string) {
    if (this.screen !== "play") return;
    this.won = won;
    this.summary = summary;
    if (won) {
      this.score++;
      this.wins++;
      // Beat a pirate you lost and they come home on the spot.
      if (this.final && this.lost.includes(this.opponent)) {
        this.lost = this.lost.filter((i) => i !== this.opponent);
        this.ship!.crew = this.ship!.crew.filter((i) => i !== this.opponent);
        this.crew.push(this.opponent);
      }
    } else this.enemyScore++;
    this.rested = this.crew.length > 1 ? this.player : -1;
    this.screen = "round";
  }
  next() {
    if (this.screen !== "round") return;
    if (!this.finished) return this.pick();
    if (this.final) {
      this.screen = this.won ? "won" : "lost";
      return;
    }
    if (this.won) {
      this.claims = this.ship!.feared ? 2 : 1;
      this.screen = "prize";
      return;
    }
    this.crew = this.crew.filter((i) => i !== this.stake);
    this.lost.push(this.stake);
    this.screen = "paid";
  }
  claim(id: number) {
    if (this.screen !== "prize" || !this.ship!.crew.includes(id) || this.crew.includes(id)) return;
    this.crew.push(id);
    if (--this.claims > 0) return;
    this.leg++;
    this.sail();
  }
  pay() {
    if (this.screen !== "paid") return;
    if (!this.crew.length) {
      this.screen = "lost";
      return;
    }
    this.leg++;
    this.sail();
  }
}

/** Endless mode: one loss ends it, and the rivals keep getting better. */
export class Streak {
  count = 0;
  trial: Trial = "blades";
  rival = 4;
  seed = "";
  private random: () => number;
  private recent: Trial[] = [];
  constructor(readonly runSeed: string, readonly player: number) {
    this.random = randomStream("streak:" + runSeed);
    this.deal();
  }
  get skill() {
    return Math.min(1, 0.08 + this.count * 0.065);
  }
  win() {
    this.count++;
    this.deal();
  }
  private deal() {
    this.trial = sample(trialKeys.filter((k) => !this.recent.includes(k)), 1, this.random)[0];
    this.recent = [...this.recent, this.trial].slice(-12);
    // Reynard drops in every tenth bout.
    this.rival = this.count % 10 === 9 && this.player !== CHAMPION
      ? CHAMPION
      : sample(pool.filter((i) => i !== this.player && i !== this.rival), 1, this.random)[0];
    this.seed = this.runSeed + ":" + this.count;
  }
}

/** Three duels, the same for everyone that day. The first try is the one that counts. */
export function daily(day: string) {
  const random = randomStream("daily:" + day);
  const player = sample(pool, 1, random)[0],
    rivals = sample(pool.filter((i) => i !== player), 3, random);
  const bouts = sample([2, 3, 4] as Stat[], 3, random).map((stat) => sample(trialKeys.filter((k) => roster[k].stat === stat), 1, random)[0]);
  return bouts.map((trial, i) => ({ trial, player, rival: rivals[i], skill: [0.25, 0.45, 0.65][i], seed: `${day}:${i}` }));
}
export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export type Log = {
  /** Today's three: one mark per duel fought, true for a win. */
  today: { day: string; marks: boolean[] };
  /** Best level beaten per bout: 0 none, 1 Rookie, 2 Rival, 3 Captain. */
  medals: Partial<Record<Trial, number>>;
  streak: number;
  cups: number;
  /** Bouts already explained once. */
  taught: Trial[];
  pirate: number;
  level: number;
};
export const blankLog = (): Log => ({ today: { day: "", marks: [] }, medals: {}, streak: 0, cups: 0, taught: [], pirate: 0, level: 0 });
/** Storage can hold anything: an older version, a hand edit, half a write. Keep only what makes sense. */
export function readLog(raw: string | null): Log {
  const log = blankLog();
  if (!raw) return log;
  try {
    const saved = JSON.parse(raw) as Partial<Log> | null;
    if (!saved || typeof saved !== "object") return log;
    const whole = (n: unknown, top: number) => (typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= top ? n : 0);
    for (const key of trialKeys) {
      const n = whole((saved.medals as Record<string, unknown> | undefined)?.[key], 3);
      if (n) log.medals[key] = n;
    }
    log.streak = whole(saved.streak, 1e6);
    log.cups = whole(saved.cups, 1e6);
    log.pirate = whole(saved.pirate, log.cups > 0 ? CHAMPION : CHAMPION - 1);
    log.level = whole(saved.level, 2);
    if (saved.today && typeof saved.today.day === "string" && Array.isArray(saved.today.marks))
      log.today = { day: saved.today.day.slice(0, 10), marks: saved.today.marks.slice(0, 3).map(Boolean) };
    if (Array.isArray(saved.taught)) log.taught = trialKeys.filter((k) => saved.taught!.includes(k));
  } catch {}
  return log;
}
export const medalCount = (log: Log) => Object.values(log.medals).reduce((n, m) => n + (m ?? 0), 0);
