import { randomStream } from "../voyage";
import { puzzle, Trial } from "./tournament";

export type Finish = (win: boolean, why: string) => void;
export const chests = ["A", "B", "C", "D"];
export const drawTime = 1.52;
export const flight = 0.57;
export function arc(power: number, wind: number, t: number) {
  // Normalized flight time, constant gravity and a lateral gust.
  return {
    x: 56 + (100 + 385 * power) * t + wind * t * t,
    y: 110 - 4 * (27 + 54 * power) * t * (1 - t),
  };
}
export function shotScore(error: number) {
  return Math.max(0, 10 - Math.floor(Math.abs(error) / 6));
}

export class Duel {
  random: () => number;
  time = -1.5;
  points = [0, 0];
  result?: [boolean, string];
  finishAt = 0;
  nextBot = 0;
  drawAt: number;
  runes: number[];
  treasure: ReturnType<typeof puzzle>;
  sequence: number[];
  guesses: number[];
  ruledOut: number[] = [];
  goal: number;
  round = 1;
  start = 0;
  wind = 0;
  target = 0;
  botAim = 0;
  botStart = 0;
  holdAt: number | null = null;
  shots: ({ at: number; power: number; score: number; landed: boolean } | null)[] = [null, null];
  constructor(
    readonly trial: Exclude<Trial, "ring">,
    readonly difficulty: number,
    seed: number,
  ) {
    const roll = (this.random = randomStream(String(seed)));
    this.drawAt = 1.55 + roll() * 2.1;
    this.runes = Array.from({ length: 4 + Math.floor(difficulty * 2.5) }, () =>
      Math.floor(roll() * 5),
    );
    this.treasure = puzzle(roll);
    this.guesses = [0, 1, 2, 3].filter((i) => i !== this.treasure.answer);
    if (difficulty < 0.35) this.ruledOut.push(this.guesses.splice(Math.floor(roll() * 3), 1)[0]);
    this.sequence = Array.from({ length: 10 }, () => Number(roll() > 0.5));
    this.goal =
      trial === "sprint"
        ? 25
        : trial === "feast"
          ? 10
          : trial === "runes"
            ? this.runes.length
            : trial === "bluff"
              ? 4
              : 1;
    if (trial === "runes") this.nextBot = this.study + 0.6;
    if (trial === "bluff") this.nextBot = 4.7 - 2.3 * difficulty;
    if (trial === "duel") this.nextBot = this.drawAt + 0.62 - 0.34 * difficulty + roll() * 0.08;
    if (this.range) this.reload();
  }
  get study() {
    return 3.9 - this.difficulty;
  }
  get range() {
    return this.trial === "archery" || this.trial === "cannon";
  }
  get age() {
    return this.time - this.start;
  }
  get limit() {
    return this.trial === "archery" ? 5 : 4;
  }
  get canShoot() {
    return this.age >= 0 && this.age < this.limit && !this.shots[0] && !this.result;
  }
  // Archers draw in parallel. Both play the same gust and target.
  private reload() {
    this.holdAt = null;
    this.wind = Math.round(this.random() * 76 - 38);
    this.target = Math.round(287 + this.random() * 155);
    this.shots = [null, null];
    this.botStart = 0.25 + this.random() * 0.9;
    const spread = 54 - 39 * this.difficulty;
    const miss = (2 * this.random() - 1) * spread;
    if (this.trial === "archery") {
      this.botAim = Math.min(0.99, Math.max(0.06, (this.target - 156 - this.wind + miss) / 385));
      this.nextBot = this.start + this.botStart + drawTime * this.botAim;
    } else {
      // Invert the moving sight so the bot also has to wait for a pass.
      const crossing = Math.acos((290 - this.target - miss * 1.6) / 240);
      this.nextBot = this.start + (this.random() < 0.5 ? crossing : 2 * Math.PI - crossing) / 3;
    }
  }
  power(side: number) {
    if (this.shots[side]) return this.shots[side]!.power;
    if (this.trial === "cannon") return 290 - 240 * Math.cos(this.age * 3);
    const held = side ? this.start + this.botStart : this.holdAt;
    if (held === null) return 0;
    return 1 - Math.abs(1 - (Math.max(0, (this.time - held) / drawTime) % 2));
  }
  private shoot(side: number, timeout = false) {
    const power = side
      ? this.trial === "archery"
        ? this.botAim
        : 290 - 240 * Math.cos((this.nextBot - this.start) * 3)
      : this.power(0);
    const x = this.trial === "archery" ? arc(power, this.wind, 1).x : power;
    this.shots[side] = {
      power,
      at: this.time,
      score: timeout ? 0 : shotScore(x - this.target),
      landed: false,
    };
    if (!side) this.holdAt = null;
  }
  private finish(won: boolean, detail: string) {
    this.result = [won, detail];
    this.finishAt = this.time + 0.55;
  }
  press(index = 0) {
    if (this.time < 0 || this.result) return;
    if (this.range) {
      if (!this.canShoot) return;
      if (this.trial === "archery") this.holdAt ??= this.time;
      else this.shoot(0);
      return;
    }
    const p = this.points[0];
    switch (this.trial) {
      case "duel": {
        const ms = Math.round((this.time - this.drawAt) * 1000);
        this.finish(
          ms >= 0,
          ms < 0
            ? "Too early! Wait for DRAW."
            : `You drew in ${ms} ms. The bot needed ${Math.round((this.nextBot - this.drawAt) * 1000)} ms.`,
        );
        return;
      }
      case "bluff": {
        if (this.ruledOut.includes(index)) return;
        this.finish(
          index === this.treasure.answer,
          "The gold was in chest " + chests[this.treasure.answer] + ".",
        );
        return;
      }
      case "runes":
        if (this.time < this.study) return;
        this.points[0] = index === this.runes[p] ? p + 1 : 0;
        break;
      case "feast":
        this.points[0] = Math.max(0, p + (index === this.sequence[p] ? 1 : -1));
        break;
      case "sprint":
        this.points[0]++;
    }
    if (this.points[0] === this.goal) this.finishRace(true);
  }
  release() {
    if (this.trial === "archery" && this.canShoot && this.holdAt !== null) this.shoot(0);
  }
  private finishRace(win: boolean) {
    this.finish(win, `You ${this.points[0]} – ${this.points[1]} Bot · ${this.time.toFixed(2)} s`);
  }
  private advanceShots() {
    if (!this.shots[1] && this.time >= this.nextBot) this.shoot(1);
    if (!this.shots[0] && this.age >= this.limit) this.shoot(0, true);
    this.shots.forEach((s, i) => {
      if (s && !s.landed && this.time >= s.at + flight) {
        s.landed = true;
        this.points[i] += s.score;
      }
    });
    if (!this.shots.every((s) => s?.landed && this.time > s.at + flight + 0.68)) return;
    const [a, b] = this.points;
    if (this.round >= 3 && a !== b) {
      this.finish(
        a > b,
        `You ${a} – ${b} Bot · ${this.round > 3 ? "Sudden death" : "Three shots"}`,
      );
    } else {
      this.round++;
      this.start = this.time;
      this.reload();
    }
  }
  step(dt: number) {
    this.time += dt;
    if (this.result || this.time < 0) return;
    if (this.range) {
      this.advanceShots();
      return;
    }
    if (this.time < this.nextBot) return;
    const d = this.difficulty,
      jitter = this.random();
    switch (this.trial) {
      case "duel":
        this.finish(
          false,
          `The bot drew in ${Math.round((this.nextBot - this.drawAt) * 1000)} ms.`,
        );
        return;
      case "bluff":
        if (!this.guesses.length) {
          this.finish(
            false,
            "The bot found the gold in chest " + chests[this.treasure.answer] + ".",
          );
          return;
        }
        this.ruledOut.push(this.guesses.splice(Math.floor(jitter * this.guesses.length), 1)[0]);
        this.nextBot += 5 - 2.2 * d;
        return;
      case "runes":
        this.nextBot += 1.35 - 0.86 * d + jitter * 0.25;
        break;
      case "sprint":
        this.nextBot += (0.86 + jitter * 0.28) / (2.7 + 3.9 * d);
        break;
      case "feast":
        this.nextBot += 0.78 - 0.49 * d + jitter * 0.18;
        break;
    }
    this.points[1]++;
    if (this.points[1] === this.goal) this.finishRace(false);
  }
}
