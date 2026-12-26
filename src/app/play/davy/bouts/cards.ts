import { Bout, BoutOptions, Side, clamp, mix, other } from "../core/bout";
import { Mind } from "../core/mind";

export const deck = {
  size: 7,
  deal: 0.85,
  clock: 9,
  quick: 7,
  slam: 0.42,
  flip: 0.45,
  take: 1.35,
  raise: 3,
  repeat: 0.16,
  /** The rival always gets at least this long to think again after a raise. */
  rethink: 2.5,
} as const;
const whole = () => Array.from({ length: deck.size }, (_, i) => i + 1);

export class Cards extends Bout {
  prizes: number[];
  trick = -1;
  phase: "deal" | "choose" | "slam" | "flip" | "take" = "deal";
  wait = 0.2;
  clock: number = deck.clock;
  /** Cards still in each hand. Everyone can count these: every card played is seen. */
  hands: [number[], number[]] = [whole(), whole()];
  /** Prizes on the table now, ties included. */
  pot: number[] = [];
  raised = 0;
  raises: [boolean, boolean] = [true, true];
  cursor: [number, number] = [3, 3];
  /** Face down until the flip. Read through `shown`. */
  private played: [number | null, number | null] = [null, null];
  ready: [boolean, boolean] = [false, false];
  past: { prize: number; pot: number; cards: [number, number] }[] = [];
  winner: Side | null = null;
  private latest: Side = 0;
  private held = [0, 0];

  constructor(options: BoutOptions) {
    super(options);
    this.prizes = whole();
    for (let i = this.prizes.length - 1; i > 0; i--) {
      const k = Math.floor(this.random() * (i + 1));
      [this.prizes[i], this.prizes[k]] = [this.prizes[k], this.prizes[i]];
    }
  }
  get worth() {
    return this.pot.reduce((n, p) => n + p, 0) + this.raised;
  }
  /** Prizes nobody has seen turned over yet, in no particular order. */
  get coming() {
    const seen = new Set(this.prizes.slice(0, this.trick + 1));
    return whole().filter((p) => !seen.has(p));
  }
  shown(side: Side, eyes: Side) {
    return side === eyes || this.phase === "flip" || this.phase === "take" ? this.played[side] : null;
  }

  protected tick(dt: number) {
    if (!this.live || this.verdict) return;
    if (this.phase === "choose") return this.choose(dt);
    if ((this.wait -= dt) > 0) return;
    if (this.phase === "deal") {
      if (this.trick < 0 || this.played[0] !== null) this.next();
      else this.open();
    } else if (this.phase === "slam") {
      this.phase = "flip";
      this.wait = deck.flip;
      this.cue("flip");
    } else if (this.phase === "flip") this.settle();
    else {
      this.phase = "deal";
      this.wait = 0.05;
    }
  }
  private next() {
    this.trick++;
    if (this.winner !== null) {
      this.pot = [];
      this.raised = 0;
    }
    this.winner = null;
    this.played = [null, null];
    this.ready = [false, false];
    this.pot.push(this.prizes[this.trick]);
    this.wait = deck.deal;
    this.cue("prize", { power: this.prizes[this.trick] / deck.size, x: this.trick });
  }
  private open() {
    this.phase = "choose";
    this.clock = this.trick > 2 ? deck.quick : deck.clock;
    for (const s of [0, 1] as const) this.cursor[s] = clamp(this.cursor[s], 0, this.hands[s].length - 1);
    this.clearInput();
    this.cue("choose");
  }
  private choose(dt: number) {
    const was = this.clock;
    this.clock -= dt;
    if (this.clock < 3 && this.clock > 0 && Math.ceil(was) !== Math.ceil(this.clock)) this.cue("hurry");
    // The last card plays itself.
    const forced = this.hands[0].length === 1 && this.clock < deck.quick - 0.7;
    for (const side of [0, 1] as const) {
      if (this.ready[side]) continue;
      const pad = this.pads[side],
        hand = this.hands[side],
        way = Math.abs(pad.x) > 0.5 ? Math.sign(pad.x) : 0;
      if (!way) this.held[side] = 0;
      else if (this.held[side] <= 0) {
        this.held[side] = this.held[side] === 0 ? 0.26 : deck.repeat;
        this.cursor[side] = (this.cursor[side] + way + hand.length) % hand.length;
        this.cue("shift", { side, power: hand[this.cursor[side]] / deck.size });
      } else if ((this.held[side] -= dt) <= 0) this.held[side] = -1;
      if (this.raises[side] && hand.length > 1 && this.pressed(side, "b")) {
        this.raises[side] = false;
        this.raised += deck.raise;
        // Raising in the open lets the other side think again, even if they had already chosen.
        const foe = other(side);
        this.ready[foe] = false;
        this.played[foe] = null;
        this.clock = Math.max(this.clock, deck.rethink);
        this.cue("raise", { side });
      }
      if (this.pressed(side, "a") || forced || this.clock <= 0) {
        this.played[side] = hand[this.cursor[side]];
        this.ready[side] = true;
        this.cue("lock", { side });
      }
    }
    if (this.ready[0] && this.ready[1]) {
      this.phase = "slam";
      this.wait = deck.slam;
      this.cue("slam");
    }
  }
  private settle() {
    const [a, b] = this.played as [number, number];
    this.past.push({ prize: this.prizes[this.trick], pot: this.worth, cards: [a, b] });
    for (const s of [0, 1] as const) this.hands[s] = this.hands[s].filter((c) => c !== this.played[s]);
    this.phase = "take";
    this.wait = deck.take;
    this.stop(0.09);
    if (a === b) {
      this.wait = deck.take * 0.8;
      this.cue("tie", { power: this.worth / 14 });
    } else {
      const w: Side = a > b ? 0 : 1;
      this.winner = this.latest = w;
      this.score[w] += this.worth;
      this.cue("take", { side: w, power: clamp(this.worth / 12, 0, 1), text: String(this.worth) });
    }
    const [p, q] = this.score,
      left = this.coming.reduce((n, c) => n + c, 0) + (this.winner === null ? this.worth : 0) + (this.hands[0].length > 1 ? deck.raise * (Number(this.raises[0]) + Number(this.raises[1])) : 0);
    if (Math.abs(p - q) > left) this.end(p > q ? 0 : 1, `${p}–${q} in gold`);
    else if (!this.hands[0].length) this.end(p === q ? this.latest : p > q ? 0 : 1, p === q ? "Level on gold, last trick wins" : `${p}–${q} in gold`);
  }
}

/** How a side tends to bid: how far above the prize, and how steadily. */
type Habit = { lean: number; spread: number };

export class CardsMind extends Mind<Cards> {
  private card: number | null = null;
  private stepAt = 0;

  private get foe() {
    return other(this.side);
  }
  protected plan() {
    const { bout, side } = this;
    if (bout.phase !== "choose") {
      this.pad = { x: 0, y: 0, a: false, b: false };
      this.card = null;
      this.forget();
      return;
    }
    if (bout.ready[side]) {
      this.card = null;
      return;
    }
    const hand = bout.hands[side];
    if (this.notice("think", bout.trick * 100 + bout.raised)) {
      this.forget();
      this.pad = { x: 0, y: 0, a: false, b: false };
      this.card = null;
      const pause = Math.max(this.reaction(0.25), mix(0.7, 0.45, this.skill) + this.random() * 1.1);
      this.after(Math.min(pause, Math.max(0.3, bout.clock - 1.2)), () => {
        this.card = this.decide();
        if (this.wantsRaise(this.card)) this.tap("b");
      });
      return;
    }
    if (this.card === null || this.busy || this.clock < this.stepAt) return;
    const at = bout.cursor[side],
      to = hand.indexOf(this.card);
    if (at === to) return this.tap("a");
    this.stepAt = this.clock + 0.13;
    this.pad.x = to > at ? 1 : -1;
    this.after(0.05, () => (this.pad.x = 0));
  }
  /** What their past bids say about the next one. Built only from cards that were turned face up. */
  private read(): Habit {
    const { past } = this.bout,
      grasp = Math.min(1, this.skill * 1.9);
    if (past.length < 2) return { lean: 0.4, spread: 1.7 };
    let sum = 0,
      weight = 0;
    past.forEach((p, i) => {
      const w = 0.8 ** (past.length - 1 - i);
      sum += (p.cards[this.foe] - p.prize) * w;
      weight += w;
    });
    const lean = sum / weight;
    const loose = Math.sqrt(past.reduce((n, p) => n + (p.cards[this.foe] - p.prize - lean) ** 2, 0) / past.length);
    return { lean: mix(0.4, lean, grasp), spread: mix(1.9, clamp(loose, 0.25, 3.2), grasp) };
  }
  private bell() {
    return (this.random() + this.random() + this.random() - 1.5) / 0.5;
  }
  /** The card in this hand nearest to a number, the way a bidder reaches for "about a five". */
  private near(hand: readonly number[], want: number) {
    let best = hand[0];
    for (const c of hand) if (Math.abs(c - want) < Math.abs(best - want)) best = c;
    return best;
  }
  private decide() {
    const { bout, side, foe } = this,
      hand = bout.hands[side],
      prize = bout.prizes[bout.trick],
      worth = bout.worth;
    if (hand.length === 1) return hand[0];
    // Rookies often just match the prize, or slam the biggest thing they have at the biggest thing they see.
    if (!this.chance(mix(0.12, 1, this.skill ** 0.35))) return this.near(hand, prize + (worth > 7 ? 1 : 0) + this.bell() * mix(1.8, 1, this.skill));
    const habit = this.read(),
      runs = Math.round(mix(20, 110, this.skill));
    const tally = hand.map(() => 0);
    for (let r = 0; r < runs; r++) {
      const theirs = this.near(bout.hands[foe], prize + (worth - prize) * 0.35 + habit.lean + this.bell() * habit.spread);
      // The same imagined future is used for every card, so only the card makes the difference.
      const future = [...bout.coming].sort(() => this.random() - 0.5),
        noise = future.map(() => [this.bell(), this.bell()]);
      hand.forEach((card, i) => {
        let mine = hand.filter((c) => c !== card),
          rest = bout.hands[foe].filter((c) => c !== theirs);
        let gold = card > theirs ? worth : card < theirs ? -worth : 0,
          carry = card === theirs ? worth : 0;
        future.forEach((p, k) => {
          const a = this.near(mine, p + 0.5 + noise[k][0] * 1.2),
            b = this.near(rest, p + habit.lean + noise[k][1] * habit.spread);
          const pot = p + carry;
          carry = a === b ? pot : 0;
          gold += a > b ? pot : a < b ? -pot : 0;
          mine = mine.filter((c) => c !== a);
          rest = rest.filter((c) => c !== b);
        });
        const final = bout.score[side] - bout.score[foe] + gold;
        tally[i] += Math.tanh(final / 5) + final * 0.01;
      });
    }
    // Close calls are mixed, so nobody can work this pirate out by its own rule.
    const best = Math.max(...tally) / runs,
      heat = mix(0.16, 0.035, this.skill);
    const weights = tally.map((t) => Math.exp((t / runs - best) / heat));
    let roll = this.random() * weights.reduce((n, w) => n + w, 0);
    return hand[Math.max(0, weights.findIndex((w) => (roll -= w) <= 0))];
  }
  private wantsRaise(card: number) {
    const { bout, side, foe, temper } = this;
    if (!bout.raises[side] || bout.hands[side].length < 2 || bout.trick < 1) return false;
    const top = Math.max(...bout.hands[foe]);
    if (card > top) return this.chance(0.75);
    // A bluff: fatten a pot I am giving up on, and hope they burn a big card for it.
    if (card === Math.min(...bout.hands[side]) && top >= 6) return this.chance(0.35 * temper.sly * this.skill);
    return card >= top - 1 && bout.worth > 7 && this.chance(0.2 + 0.2 * temper.bold);
  }
}
