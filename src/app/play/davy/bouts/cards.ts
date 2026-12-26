import { Bout, BoutOptions, Side, clamp, mix, other, sat } from "../core/bout";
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

/** How a side tends to bid: how far above the prize, how steadily, and whether they dump or play top-down. */
type Habit = { lean: number; spread: number; dumpTop: number; loose: number; topDown: number };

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
      grasp = this.skill < 0.3 ? 0 : this.skill < 0.75 ? 0.85 : 1;
    if (!past.length || !grasp) return { lean: 0.35, spread: 1.5, dumpTop: 0.15, loose: 0.25, topDown: 0 };
    let sum = 0,
      weight = 0,
      dumps = 0,
      topSeen = 0,
      topHits = 0;
    past.forEach((p, i) => {
      const fc = p.cards[this.foe],
        d = fc - p.prize;
      if (fc === deck.size - i) topHits++;
      if (p.prize >= deck.size - 1) {
        topSeen++;
        if (fc <= 2) dumps++;
      }
      // Ignore extreme dumps when estimating normal overbid lean so one throwaway does not blind the read.
      if (d <= -3.5) return;
      const w = 0.85 ** (past.length - 1 - i);
      sum += d * w;
      weight += w;
    });
    const lean = weight > 0 ? sum / weight : 0;
    const diffs = past.map((p) => Math.abs(p.cards[this.foe] - p.prize - lean)).filter((d) => d < 3.5);
    const mae = diffs.length ? diffs.reduce((a, b) => a + b, 0) / diffs.length : 2.4;
    const dumpTop = topSeen ? dumps / topSeen : 0.15;
    const topDown = past.length >= 2 && topHits === past.length ? 1 : past.length >= 2 && topHits >= past.length - 1 ? 0.5 : 0;
    // High mean absolute error means they are bidding loosely or at random.
    const loose = clamp((mae - 0.85) / 1.35, 0.08, 0.92);
    return {
      lean: mix(0.35, clamp(lean, -2, 2.5), grasp),
      spread: mix(1.5, clamp(mae * 0.95, 0.35, 2.6), grasp),
      dumpTop: mix(0.15, dumpTop, grasp),
      loose: mix(0.25, loose, grasp),
      topDown: mix(0, topDown, grasp),
    };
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
  /** Estimated probability distribution over the opponent's remaining hand, from public info only. */
  private foeDist(foeHand: readonly number[], prize: number, worth: number, habit: Habit): number[] {
    const n = foeHand.length;
    if (n === 1) return [1];
    const want = prize + (worth - prize) * 0.25 + habit.lean;
    // Ignore trick-0 raises (no card advantage exists yet) and trust raises less from erratic bidders.
    const foeRaised = this.bout.trick >= 1 && this.bout.raised > 0 && !this.bout.raises[this.foe];
    const raiseTrust = foeRaised ? (1 - habit.loose) : 0;
    const weights = foeHand.map((c, idx) => {
      let w = Math.exp(-Math.abs(c - want) / Math.max(0.4, habit.spread));
      if (prize >= deck.size && idx === 0) w += habit.dumpTop * 1.6;
      if (habit.topDown > 0 && idx === n - 1) w += habit.topDown * 6;
      if (raiseTrust > 0.15) {
        if (idx === n - 1) w *= 1 + 0.7 * raiseTrust;
        else if (idx === n - 2) w *= 1 + 0.3 * raiseTrust;
      }
      return w;
    });
    const sum = weights.reduce((a, b) => a + b, 0) || 1;
    // Blend with uniform distribution when opponent appears erratic/random (unless clearly playing top-down).
    const u = habit.loose * (1 - habit.topDown * 0.85);
    return weights.map((w) => (1 - u) * (w / sum) + u / n);
  }
  /** Expected future gold swing of remaining hands from pairwise card dominance (no off-by-one cliff). */
  private futureGold(mine: readonly number[], theirs: readonly number[], coming: readonly number[], carry: number): number {
    const k = mine.length;
    if (!k) return 0;
    let edge = 0;
    for (const a of mine) for (const b of theirs) edge += a > b ? 1 : a < b ? -1 : 0;
    const total = coming.reduce((s, p) => s + p, 0) + carry;
    return (edge / (k * k)) * total * 1.25;
  }
  /** Exact short-endgame value for Captains (<= 3 remaining cards), averaging over prize orderings. */
  private exactEndgame(mine: readonly number[], theirs: readonly number[], coming: readonly number[], carry: number, lead: number): number {
    const k = mine.length;
    if (k === 0) return Math.tanh(lead / 3.5);
    if (k === 1) {
      const pot = coming[0] + carry;
      const g = mine[0] > theirs[0] ? pot : mine[0] < theirs[0] ? -pot : 0;
      return Math.tanh((lead + g) / 3.5);
    }
    // Average over each possible next prize from `coming`.
    let total = 0;
    for (let pi = 0; pi < k; pi++) {
      const p = coming[pi],
        restComing = coming.filter((_, j) => j !== pi),
        pot = p + carry;
      // Model opponent playing roughly rank-matched on the remaining prize.
      const foeWant = p + carry * 0.25;
      const foeWeights = theirs.map((c) => Math.exp(-Math.abs(c - foeWant) / 1.1));
      const fSum = foeWeights.reduce((a, b) => a + b, 0) || 1;
      let bestCard = -1e9;
      for (let mi = 0; mi < k; mi++) {
        const mc = mine[mi],
          restMine = mine.filter((_, j) => j !== mi);
        let ev = 0;
        for (let fi = 0; fi < k; fi++) {
          const fc = theirs[fi],
            restTheirs = theirs.filter((_, j) => j !== fi);
          const nextLead = lead + (mc > fc ? pot : mc < fc ? -pot : 0);
          const nextCarry = mc === fc ? pot : 0;
          ev += (foeWeights[fi] / fSum) * this.exactEndgame(restMine, restTheirs, restComing, nextCarry, nextLead);
        }
        if (ev > bestCard) bestCard = ev;
      }
      total += bestCard;
    }
    return total / k;
  }
  private decide() {
    const { bout, side, foe, skill } = this,
      hand = bout.hands[side],
      foeHand = bout.hands[foe],
      prize = bout.prizes[bout.trick],
      worth = bout.worth;
    if (hand.length === 1) return hand[0];
    // Rookies match the prize loosely by gut, occasionally chasing big pots with their highest card.
    if (skill < 0.3) {
      if (this.chance(0.5)) {
        return this.near(hand, prize + (worth > 7 ? 0.8 : 0) + this.bell() * 1.75);
      }
      return hand[Math.floor(this.random() * hand.length)];
    }
    // Nobody counts every card on every trick. Now and then the hand just matches the prize.
    if (hand.length > 2 && this.chance(mix(0.45, 0.1, sat((skill - 0.3) / 0.64)))) return this.near(hand, prize + this.bell() * 1.5);
    const habit = this.read(),
      probs = this.foeDist(foeHand, prize, worth, habit),
      coming = [...bout.coming].sort((a, b) => a - b),
      lead = bout.score[side] - bout.score[foe],
      captain = skill >= 0.75;

    const scores = hand.map((card) => {
      const restMine = hand.filter((c) => c !== card);
      let val = 0;
      for (let fi = 0; fi < foeHand.length; fi++) {
        const p = probs[fi];
        if (p < 1e-4) continue;
        const fc = foeHand[fi],
          restTheirs = foeHand.filter((c) => c !== fc),
          gain = card > fc ? worth : card < fc ? -worth : 0,
          carry = card === fc ? worth : 0;
        if (captain) {
          const nextLead = lead + gain;
          // Remaining gold available after this trick: clinching guarantees a win.
          const remGold = coming.reduce((a, b) => a + b, 0) + carry;
          if (Math.abs(nextLead) > remGold) {
            val += p * (nextLead > 0 ? 1.6 : -1.6);
          } else if (restMine.length <= 3) {
            val += p * this.exactEndgame(restMine, restTheirs, coming, carry, nextLead);
          } else {
            const fut = this.futureGold(restMine, restTheirs, coming, carry);
            // Extra bonus for preserving cards strictly higher than everything left in foe's hand.
            const foeTop = restTheirs[restTheirs.length - 1] ?? 0;
            const locks = restMine.filter((c) => c > foeTop).length;
            const total = nextLead + fut + locks * 1.1;
            val += p * (Math.tanh(total / 4.5) + total * 0.015);
          }
        } else {
          // Rival: weighs immediate pot against rough remaining-hand strength, ignoring scoreboard & exact endgames.
          const fut = this.futureGold(restMine, restTheirs, coming, 0);
          val += p * (gain + fut);
        }
      }
      return val;
    });

    const best = Math.max(...scores);
    const heat = captain ? 0.05 : 0.7;
    const weights = scores.map((s) => Math.exp((s - best) / heat));
    let roll = this.random() * weights.reduce((n, w) => n + w, 0);
    return hand[Math.max(0, weights.findIndex((w) => (roll -= w) <= 0))];
  }
  private wantsRaise(card: number) {
    const { bout, side, foe, temper, skill } = this;
    if (!bout.raises[side] || bout.hands[side].length < 2 || bout.trick < 1) return false;
    const foeHand = bout.hands[foe],
      top = Math.max(...foeHand),
      lead = bout.score[side] - bout.score[foe];
    // Rookie raises impulsively on any high card.
    if (skill < 0.3) return card >= 6 && this.chance(0.45);
    // Captain: raises with an unbeatable card when the extra +3 gold is pure profit (late, or low pot, or clinches).
    if (skill >= 0.75) {
      if (card > top) {
        const rem = bout.coming.reduce((a, b) => a + b, 0);
        if (bout.hands[side].length <= 3 || bout.worth <= 5 || lead + bout.worth + deck.raise > rem) return true;
        return this.chance(0.65);
      }
      // Behind on the last two tricks with equal top card: raise to fight for the swing.
      if (bout.hands[side].length === 2 && card === top && lead < 0 && lead + bout.worth + deck.raise >= 0) return true;
      return false;
    }
    // Rival: raises on unbeatable cards, and occasionally presses a top tie on a big pot.
    if (card > top) return this.chance(0.85);
    if (card === top && bout.worth >= 6) return this.chance(0.2 + 0.15 * temper.bold);
    return false;
  }
}
