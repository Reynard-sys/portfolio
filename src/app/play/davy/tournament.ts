import { randomStream, sample } from "../voyage";

export const pirates = [
  ["Ruby", "Duelist", 4, 5, 2],
  ["Miso", "Chef", 5, 2, 3],
  ["Flick", "Sniper", 2, 5, 4],
  ["Tali", "Navigator", 2, 4, 5],
  ["Chomp", "Fish-man", 5, 3, 2],
  ["Encore", "Musician", 2, 4, 4],
  ["Boulder", "Giant", 5, 1, 3],
  ["Pepper", "Doctor", 1, 4, 5],
  ["Rivet", "Brawler", 5, 3, 1],
  ["Hex", "Oracle", 1, 3, 5],
  ["Claw", "Hunter", 4, 5, 1],
  ["Fuse", "Gunner", 3, 5, 3],
  ["Polly", "Trader", 2, 2, 5],
  ["Diva", "Fencer", 3, 4, 4],
  ["Volt", "Inventor", 2, 3, 5],
  ["Goldjaw", "Grandmaster", 5, 5, 5],
] as const;
export const trials = {
  sprint: {
    name: "Dinghy Dash",
    stat: 2,
    rule: "Tap Row or press Space as fast as you can. First to 25 strokes wins!",
  },
  archery: {
    name: "Gale Archery",
    stat: 3,
    rule: "Hold Draw or Space. Release when the dotted arc hits gold. Three arrows each, highest score wins.",
  },
  ring: {
    name: "Groggy Ring",
    stat: 2,
    rule: "Pull back and release, or aim and launch. Take turns with the bot. Knock the red puck out first.",
  },
  feast: {
    name: "Meat Marathon",
    stat: 2,
    rule: "Race to 10 bites. Tap the green plate or press A or D. A wrong bite costs one point.",
  },
  duel: {
    name: "Sword Duel",
    stat: 3,
    rule: "Wait for DRAW! Then strike before your opponent. Ignore the feints.",
  },
  cannon: {
    name: "Cannon Roulette",
    stat: 3,
    rule: "Fire when the moving sight crosses the gold band. Three shots each. Closest wins points.",
  },
  runes: {
    name: "Poneglyph Puzzle",
    stat: 4,
    rule: "Memorize the sequence, then repeat it before the bot. A mistake resets your row.",
  },
  bluff: {
    name: "Treasure Bluff",
    stat: 4,
    rule: "Exactly one pirate tells the truth. Choose the right chest before the bot solves it.",
  },
} as const;
export type Trial = keyof typeof trials;
export const stats = { 2: "Power", 3: "Reflex", 4: "Wits" };
export const colors = { 2: "#fa6a42", 3: "#00bfd3", 4: "#bc81ff" };
export const crews = [
  "Red Reef",
  "Citrus Gang",
  "Black Fin",
  "Iron Choir",
  "Moon Vipers",
  "Storm Kings",
  "Goldjaw",
];
export const pool = pirates.slice(0, -1).map((_, i) => i);
export type Screen = "draft" | "pick" | "play" | "round" | "recruit" | "forfeit" | "won" | "lost";
export const pairs = [
  [1, 6, "Giant appetite", 2],
  [2, 11, "Sharpshooters", 3],
  [5, 7, "Second life", 4],
  [0, 13, "Twin blades", 3],
  [4, 8, "Iron jaws", 2],
  [3, 12, "Treasure map", 4],
  [9, 14, "Mad science", 4],
] as const;
export class Cup {
  quick = false;
  pace = 0.45;
  practice(trial: Trial, pace: number) {
    this.quick = true;
    this.pace = pace;
    this.schedule = [trial];
    this.crew = [0];
    this.player = 0;
    if (this.opponent < 0) this.opponent = 1 + Math.floor(this.random() * 15);
    this.eventSeed = Math.floor(this.random() * 1e9);
    this.screen = "play";
  }
  random: () => number;
  screen: Screen = "draft";
  offers: number[];
  crew: number[] = [];
  rivals: number[] = [];
  lost: number[] = [];
  round = 0;
  score = 0;
  enemyScore = 0;
  schedule: Trial[] = [];
  player = -1;
  opponent = -1;
  rested = -1;
  won = false;
  summary = "";
  wins = 0;
  eventSeed = 0;
  constructor(seed: string) {
    this.random = randomStream(seed);
    this.offers = sample(pool, 5, this.random);
  }
  get final() {
    return this.round === 6;
  }
  get target() {
    return this.final ? 3 : 2;
  }
  get finished() {
    return this.score === this.target || this.enemyScore === this.target;
  }
  get trial(): Trial {
    const idx =
      this.screen === "round" && !this.quick
        ? this.score + this.enemyScore - 1
        : this.score + this.enemyScore;
    return this.schedule[Math.max(0, Math.min(this.schedule.length - 1, idx))] ?? "sprint";
  }
  get attr() {
    return trials[this.trial].stat;
  }
  get synergy() {
    return pairs.find(
      ([a, b, , stat]) => stat === this.attr && this.crew.includes(a) && this.crew.includes(b),
    );
  }
  get bonus() {
    return this.synergy ? 1 : 0;
  }
  get difficulty() {
    if (this.quick) return this.pace;
    const my = pirates[this.player][this.attr] + this.bonus,
      enemy = pirates[this.opponent][this.attr];
    return Math.max(0, Math.min(1, 0.33 + this.round * 0.058 + (enemy - my) * 0.105));
  }
  draft(id: number) {
    if (this.screen !== "draft" || !this.offers.includes(id)) return;
    if (this.crew.includes(id)) this.crew = this.crew.filter((i) => i !== id);
    else if (this.crew.length < 3) this.crew.push(id);
  }
  begin() {
    if (this.screen === "draft" && this.crew.length !== 3) return;
    this.score = this.enemyScore = 0;
    this.rested = -1;
    this.rivals = this.final
      ? [15, ...this.lost]
      : sample(
          pool.filter((i) => !this.crew.includes(i) && !this.lost.includes(i)),
          3,
          this.random,
        );
    this.schedule = sample(Object.keys(trials) as Trial[], 2 * this.target - 1, this.random);
    this.pick();
  }
  pick() {
    this.screen = "pick";
    this.player = -1;
    const turn = this.score + this.enemyScore;
    this.opponent = this.final ? this.rivals[turn % this.rivals.length] : this.rivals[turn];
  }
  enter(id: number) {
    if (this.screen !== "pick" || !this.crew.includes(id) || id === this.rested) return;
    this.eventSeed = Math.floor(this.random() * 1e9);
    this.player = id;
    this.screen = "play";
  }
  result(won: boolean, detail: string) {
    if (this.screen !== "play") return;
    this.won = won;
    this.summary = detail;
    if (this.quick) {
      this.screen = "round";
      return;
    }
    if (won) {
      this.score++;
      this.wins++;
    } else this.enemyScore++;
    this.rested = this.crew.length > 1 ? this.player : -1;
    this.screen = "round";
  }
  advance() {
    if (this.screen !== "round") return;
    if (!this.finished) this.pick();
    else if (this.final) this.screen = this.won ? "won" : "lost";
    else this.screen = this.won ? "recruit" : "forfeit";
  }
  wager(id: number) {
    if (this.screen === "recruit" && this.rivals.includes(id)) this.crew.push(id);
    else if (this.screen === "forfeit" && this.crew.includes(id)) {
      this.crew = this.crew.filter((i) => i !== id);
      this.lost.push(id);
    } else return;
    if (!this.crew.length) {
      this.screen = "lost";
      return;
    }
    this.round++;
    this.begin();
  }
}

export type Clue = { chests: number[]; positive: boolean };
export function trueCount(clues: Clue[], answer: number) {
  return clues.filter((c) => c.chests.includes(answer) === c.positive).length;
}
export function puzzle(random: () => number) {
  const choices = [0, 1, 2, 3];
  for (let attempt = 0; attempt < 80; attempt++) {
    const clues = Array.from({ length: 3 }, () => ({
      chests: sample(choices, random() < 0.55 ? 1 : 2, random),
      positive: random() < 0.5,
    }));
    const claims = clues.map((c) =>
      choices.filter((i) => c.chests.includes(i) === c.positive).join(),
    );
    if (new Set(claims).size < 3) continue;
    const solutions = choices.filter((i) => trueCount(clues, i) === 1);
    if (solutions.length === 1) return { clues, answer: solutions[0] };
  }
  return {
    clues: [
      { chests: [0], positive: true },
      { chests: [0, 1], positive: true },
      { chests: [0, 1, 2], positive: true },
    ],
    answer: 2,
  };
}
