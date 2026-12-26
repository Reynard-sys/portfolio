import { Bout, BoutOptions, Side, clamp, mix, other, sat } from "../core/bout";
import { Mind } from "../core/mind";

export const cups = {
  goal: 3,
  show: 1.05,
  /** Shuffling time and the unhurried swap, by round. */
  budget: [4.4, 4.8, 5.2, 5.4, 5.6],
  swap: [0.58, 0.54, 0.5, 0.46, 0.43],
  /** Each chained swap runs at this share of the one before, down to `floor`. */
  chain: 0.84,
  floor: 0.3,
  /** Press within this long of a landing, either side, and the chain runs on. */
  beat: 0.13,
  fake: 0.85,
  fumble: 0.5,
  guess: 4,
  reveal: 1.55,
  between: 0.45,
} as const;
export type Pair = 0 | 1 | 2;
/** Slots each pair trades: left two, right two, outer two. */
export const pairs = [[0, 1], [1, 2], [0, 2]] as const;
export type Move = { id: number; pair: Pair; fake: boolean; t: number; for: number; chain: number };

export class Shells extends Bout {
  phase: "show" | "shuffle" | "guess" | "reveal" | "between" = "between";
  wait = 0.2;
  round = 0;
  shuffler: Side;
  /** Which drawn cup stands in each slot. */
  order = [0, 1, 2];
  /** The slot with the pearl. Read it through `where`, which knows who is asking. */
  private pearl = 1;
  move: Move | null = null;
  chain = 0;
  best = 0;
  /** Seconds left to shuffle, then to guess. */
  clock = 0;
  since = 9;
  /** Pearl cup tipped up by a fumble: everyone sees it. */
  tipped = 0;
  cursor = 1;
  picked: number | null = null;
  right = false;
  stops: [boolean, boolean] = [true, true];
  /** Fumbles so far, so a watcher can tell two apart. */
  fumbles = 0;
  private faked = false;
  private queued: { fake: boolean; pair: Pair } | null = null;
  private ids = 0;

  constructor(options: BoutOptions) {
    super(options);
    this.shuffler = this.random() < 0.5 ? 0 : 1;
  }
  get guesser() {
    return other(this.shuffler);
  }
  /** Where the pearl is, if these eyes could know. Null when they could not. */
  where(eyes: Side) {
    const open = this.phase === "show" || this.phase === "reveal" || this.tipped > 0;
    return open || eyes === this.shuffler ? this.pearl : null;
  }
  pair(side: Side): Pair {
    const { x } = this.pads[side];
    return x < -0.4 ? 0 : x > 0.4 ? 1 : 2;
  }

  protected tick(dt: number) {
    if (!this.live || this.verdict) return;
    this.wait -= dt;
    if (this.phase === "between") {
      if (this.wait <= 0) this.begin();
    } else if (this.phase === "show") {
      if (this.wait <= 0) {
        this.phase = "shuffle";
        this.clock = cups.budget[Math.min(this.round, 5) - 1];
        this.since = 9;
        this.clearInput();
        this.cue("shuffle", { side: this.shuffler });
      }
    } else if (this.phase === "shuffle") this.hands(dt);
    else if (this.phase === "guess") this.choose(dt);
    else if (this.wait <= 0) {
      this.phase = "between";
      this.wait = cups.between;
      this.shuffler = other(this.shuffler);
      this.cue("switch", { side: this.shuffler });
    }
  }
  private begin() {
    this.round++;
    this.order = [0, 1, 2];
    this.pearl = Math.floor(this.random() * 3);
    this.move = null;
    this.queued = null;
    this.chain = this.best = 0;
    this.picked = null;
    this.tipped = 0;
    this.cursor = 1;
    this.phase = "show";
    this.wait = cups.show;
    this.cue("show", { power: this.pearl });
  }

  private hands(dt: number) {
    const s = this.shuffler,
      g = this.guesser;
    this.clock -= dt;
    this.since += dt;
    this.tipped = Math.max(0, this.tipped - dt);
    if (this.stops[g] && this.pressed(g, "b", 0.05) && this.best > 0) {
      this.stops[g] = false;
      this.cue("stop", { side: g });
      this.clock = 0;
      this.queued = null;
    }
    const m = this.move;
    const act = this.pressed(s, "a", 0.02) ? "swap" : this.pressed(s, "b", 0.02) ? "fake" : null;
    if (m) {
      m.t += dt;
      const left = m.for - m.t;
      if (act && this.clock > 0) {
        if (left <= cups.beat) this.queued = { fake: act === "fake", pair: this.pair(s) };
        else {
          // Snatching at it early tips the cup.
          this.queued = null;
          this.chain = -1;
        }
      }
      if (left <= 0) this.landed(m);
    } else if (act && this.clock > 0 && !this.tipped) this.start(act === "fake", this.pair(s), this.since < cups.beat);
    if (this.clock <= 0 && !this.move) {
      this.phase = "guess";
      this.wait = cups.guess;
      this.tipped = 0;
      this.clearInput();
      this.cue("guess", { side: g });
    }
  }
  private start(fake: boolean, pair: Pair, chained: boolean) {
    // Fake after fake never gets faster: only a cup that really moves carries the rhythm on.
    this.chain = chained ? this.chain + (fake && this.faked ? 0 : 1) : 0;
    this.faked = fake;
    this.best = Math.max(this.best, this.chain, 1);
    const base = cups.swap[Math.min(this.round, 5) - 1] * (1 - 0.1 * this.edge[this.shuffler]);
    const time = Math.max(cups.floor, base * cups.chain ** this.chain) * (pair === 2 ? 1.12 : 1);
    this.move = { id: ++this.ids, pair, fake, t: 0, for: time * (fake ? cups.fake : 1), chain: this.chain };
    this.cue(fake ? "fake" : "swap", { side: this.shuffler, power: sat(this.chain / 6), x: pair });
  }
  private landed(m: Move) {
    if (!m.fake) {
      const [a, b] = pairs[m.pair];
      [this.order[a], this.order[b]] = [this.order[b], this.order[a]];
      if (this.pearl === a) this.pearl = b;
      else if (this.pearl === b) this.pearl = a;
    }
    this.move = null;
    this.since = 0;
    this.cue("land", { side: this.shuffler, power: sat(this.chain / 6), x: m.pair });
    if (this.chain < 0) {
      this.chain = 0;
      this.since = 9;
      this.tipped = cups.fumble;
      this.fumbles++;
      this.cue("fumble", { side: this.shuffler, x: this.pearl });
    } else if (this.queued) {
      const { fake, pair } = this.queued;
      this.queued = null;
      this.start(fake, pair, true);
    }
  }
  private choose(dt: number) {
    const g = this.guesser,
      { x } = this.pads[g];
    const at = x < -0.4 ? 0 : x > 0.4 ? 2 : 1;
    if (at !== this.cursor) {
      this.cursor = at;
      this.cue("point", { side: g });
    }
    if (Math.ceil(this.wait) !== Math.ceil(this.wait + dt) && this.wait < 2.1 && this.wait > 0) this.cue("hurry", { side: g });
    if (!this.pressed(g, "a", 0.02) && this.wait > 0) return;
    this.picked = this.cursor;
    this.right = this.picked === this.pearl;
    const winner = this.right ? g : this.shuffler;
    this.score[winner]++;
    this.phase = "reveal";
    this.wait = cups.reveal;
    this.stop(0.12);
    this.cue("pick", { side: g, x: this.picked, power: this.right ? 1 : 0, text: this.right ? "found" : "missed" });
    if (this.score[winner] >= cups.goal) this.end(winner, `${this.score[0]}–${this.score[1]} in pearls`);
  }
}

export class ShellsMind extends Mind<Shells> {
  /** The cup this pirate thinks it is following. It does not know when it is wrong. */
  private belief = 1;
  /** How sure they feel, which is not the same as being right. */
  private sure = 1;
  private lastPair = -1;
  private repeats = 0;
  private fakes = 0;
  /** Where this shuffler has left the pearl before. */
  private ends = [1, 1, 1];
  private aim: Pair = 2;

  protected plan() {
    const { bout, side } = this;
    this.pad.b = this.pad.b && this.busy;
    if (bout.phase === "between" || bout.phase === "show") {
      this.pad = { x: 0, y: 0, a: false, b: false };
      this.forget();
      if (bout.phase === "show") {
        this.belief = bout.where(side)!;
        this.sure = 1;
        this.lastPair = -1;
      }
      return;
    }
    if (bout.phase === "reveal") {
      if (bout.guesser === side && this.notice("end", bout.round)) this.ends[bout.where(side)!] += 1;
      return;
    }
    if (bout.shuffler === side) {
      if (bout.phase === "shuffle") this.shuffle();
    } else if (bout.phase === "shuffle") this.follow();
    else if (this.notice("guess", bout.round)) this.guess();
  }
  /** Track by eye. Fast crossings, new pairs and fakes each risk following the wrong cup. */
  private follow() {
    const { bout } = this,
      m = bout.move;
    if (bout.tipped && this.notice("tip", bout.fumbles)) {
      const at = bout.where(this.side)!;
      this.after(this.reaction(), () => {
        this.belief = at;
        this.sure = 1;
      });
    }
    if (!m || m.t < m.for * 0.6 || !this.notice("move", m.id)) return;
    const [a, b] = pairs[m.pair];
    this.repeats = m.pair === this.lastPair ? this.repeats + 1 : 0;
    this.lastPair = m.pair;
    if (this.belief !== a && this.belief !== b) return;
    // Pace is what breaks the eye: twice the speed is nearly four times the trouble.
    const pace = (0.42 / m.for) ** 1.9 * (m.pair === 2 ? 1.25 : 1) * (this.repeats ? 0.45 : 1);
    // One fake is a trap. A string of them is a habit, and the eye stops falling for it.
    this.fakes = m.fake ? this.fakes + 1 : 0;
    const trap = m.fake ? 1.35 * mix(0.9, 0.45, this.skill) ** (this.fakes - 1) : 1;
    const slip = clamp(mix(0.21, 0.03, this.skill ** 0.7) * pace * trap, 0, 0.5);
    this.sure = Math.max(0, this.sure - slip * 0.9);
    const lost = this.chance(slip);
    // Losing it means following the other cup: believing a fake, or missing a real swap.
    if (m.fake === lost) this.belief = this.belief === a ? b : a;
    if (bout.stops[this.side] && m.chain >= 3 && this.sure > 0.35 && this.sure < 0.75 && this.knows(0.04, 0.3))
      this.after(this.reaction(), () => this.tap("b"));
  }
  private guess() {
    let at = this.belief;
    if (this.sure < 0.3 && this.knows(0, 0.5)) {
      // Lost for certain: lean on where they usually leave it.
      const most = Math.max(...this.ends);
      if (most >= 3) at = this.ends.indexOf(most);
    }
    const think = mix(0.9, 0.5, this.skill) + (1 - this.sure) * 0.7 + this.random() * 0.3;
    if (this.chance(0.3)) this.after(0.25, () => (this.pad.x = [-1, 0, 1][Math.floor(this.random() * 3)]));
    this.after(think, () => (this.pad.x = at - 1));
    this.after(think + 0.22, () => this.tap("a"));
  }
  private shuffle() {
    const { bout } = this,
      m = bout.move;
    if (!m) {
      if (!this.busy && !bout.tipped) this.after(0.05 + mix(0.12, 0.02, this.skill) * this.random(), () => this.play());
      return;
    }
    if (!this.notice("next", m.id)) return;
    // Feel for the landing. A tired hand drifts off the beat, more so as it speeds up.
    const wobble = (this.random() + this.random() + this.random() - 1.5) * mix(0.3, 0.1, this.skill) * (1 + m.chain * 0.05);
    this.after(Math.max(0.04, m.for - 0.03 + wobble), () => this.play());
  }
  private play() {
    const { bout } = this;
    const at = bout.where(this.side) ?? 1;
    // Mostly cross the pearl, sometimes leave it alone, seldom the same pair twice.
    const options: readonly Pair[] = [0, 1, 2];
    const weight = (p: Pair): number => (pairs[p][0] === at || pairs[p][1] === at ? 1 : 0.35) * (p === this.aim ? 0.3 : 1);
    let roll = this.random() * options.reduce((n: number, p) => n + weight(p), 0);
    this.aim = options.find((p) => (roll -= weight(p)) <= 0) ?? 2;
    this.pad.x = [-1, 1, 0][this.aim];
    this.tap(this.chance(0.08 + 0.3 * this.temper.sly) ? "b" : "a", 0.05);
  }
}
