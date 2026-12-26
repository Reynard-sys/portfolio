import { Bout, BoutOptions, Side, clamp, mix, other, sat } from "../core/bout";
import { Mind } from "../core/mind";

/** Face 1 is a skull and counts as whatever was bid. Bids run from 2 to 6. */
export const dice = {
  each: 4,
  clock: 11,
  quick: 8,
  /** From this round on a lost round costs two dice. */
  double: 5,
  roll: 0.95,
  call: 0.75,
  lift: 0.5,
  count: 0.26,
  settle: 1.5,
  repeat: 0.17,
} as const;
export type Bid = { count: number; face: number };
export const tells = ["sweat", "glance", "grin", "tap"] as const;
export type Tell = (typeof tells)[number];
type Spoken = Bid & { side: Side; tell: Tell | null };
export const rank = (b: Bid) => b.count * 10 + b.face;
const matches = (hand: readonly number[], face: number) => hand.filter((d) => d === face || d === 1).length;

export class Bluff extends Bout {
  /** What is under each cup. Nobody may look at the other side's before the reveal. */
  private hidden: [number[], number[]] = [[], []];
  left: [number, number] = [dice.each, dice.each];
  round = 1;
  phase: "roll" | "bid" | "call" | "lift" | "count" | "settle" = "roll";
  wait: number = dice.roll;
  turn: Side = 0;
  /** Seconds left to speak. */
  clock: number = dice.clock;
  bid: Bid | null = null;
  bidder: Side = 0;
  /** What the player at the table is lining up. Private until spoken. */
  cursor: [Bid, Bid] = [{ count: 1, face: 2 }, { count: 1, face: 2 }];
  spoken: Spoken[] = [];
  caller: Side = 0;
  counted = 0;
  found = 0;
  loser: Side | null = null;
  exact = false;
  /** Rises with every bid or call, so a watcher can tell two apart. */
  id = 0;
  /** Lies and truths seen behind each of the rival's tells. Filled in only when cups lift. */
  notes: Record<Tell, { lies: number; truths: number }> = {
    sweat: { lies: 0, truths: 0 }, glance: { lies: 0, truths: 0 }, grin: { lies: 0, truths: 0 }, tap: { lies: 0, truths: 0 },
  };
  /** 0 to 1: how well each pirate hides a lie. */
  guile: [number, number] = [0.5, 0.5];
  private liesShow: Tell[];
  private held = [0, 0];

  constructor(options: BoutOptions) {
    super(options);
    const mixed = [...tells].sort(() => this.random() - 0.5);
    this.liesShow = mixed.slice(0, 2);
    this.turn = this.random() < 0.5 ? 0 : 1;
    this.deal();
  }
  get total() {
    return this.left[0] + this.left[1];
  }
  get stake() {
    return this.round >= dice.double ? 2 : 1;
  }
  get tell() {
    const last = this.spoken[this.spoken.length - 1];
    return last?.side === 1 ? last.tell : null;
  }
  /** Your own dice, or everybody's once the cups are up. */
  hand(side: Side, eyes: Side): readonly number[] | null {
    return side === eyes || this.phase === "lift" || this.phase === "count" || this.phase === "settle" ? this.hidden[side] : null;
  }
  private deal() {
    this.hidden = [0, 1].map((s) => Array.from({ length: this.left[s] }, () => 1 + Math.floor(this.random() * 6)).sort((a, b) => a - b)) as [number[], number[]];
    this.bid = null;
    this.spoken = [];
    this.loser = null;
    this.phase = "roll";
    this.wait = dice.roll;
    this.cue("roll");
  }
  /** Smallest bid that still beats the one on the table with this face, or null when none is left. */
  floor(face: number): Bid | null {
    const count = !this.bid ? 1 : face > this.bid.face ? this.bid.count : this.bid.count + 1;
    return count > this.total ? null : { count, face };
  }
  legal(b: Bid) {
    return b.face >= 2 && b.face <= 6 && b.count >= 1 && b.count <= this.total && (!this.bid || rank(b) > rank(this.bid));
  }
  private open(side: Side) {
    this.turn = side;
    this.clock = this.round >= 3 ? dice.quick : dice.clock;
    // Start the choice on your strongest face, already high enough to be legal.
    const mine = this.hidden[side];
    let best: Bid | null = null;
    for (let face = 2; face <= 6; face++) {
      const at = this.floor(face);
      if (at && (!best || at.count < best.count || (at.count === best.count && matches(mine, face) > matches(mine, best.face)))) best = at;
    }
    this.cursor[side] = best ?? { count: this.total, face: 6 };
    this.held[side] = 9;
    this.clearInput();
    this.cue("turn", { side });
  }

  protected tick(dt: number) {
    if (!this.live || this.verdict) return;
    if (this.phase === "bid") return this.speak(dt);
    if ((this.wait -= dt) > 0) return;
    if (this.phase === "roll") {
      this.phase = "bid";
      this.open(this.turn);
    } else if (this.phase === "call") {
      this.phase = "lift";
      this.wait = dice.lift;
      this.counted = this.found = 0;
      this.cue("lift");
    } else if (this.phase === "lift" || this.phase === "count") {
      this.phase = "count";
      const all = [...this.hidden[0], ...this.hidden[1]];
      // Skip straight to the next die that matters, so the count keeps its rhythm.
      while (this.counted < all.length) {
        const d = all[this.counted++];
        if (d !== 1 && d !== this.bid!.face) continue;
        this.found++;
        this.wait = dice.count + (this.found === this.bid!.count ? 0.24 : 0);
        this.cue("match", { side: this.counted <= this.left[0] ? 0 : 1, power: this.found / this.bid!.count });
        return;
      }
      this.judge();
    } else this.next();
  }
  private speak(dt: number) {
    const side = this.turn,
      pad = this.pads[side],
      at = this.cursor[side];
    const was = this.clock;
    this.clock -= dt;
    if (this.clock < 3 && Math.ceil(was) !== Math.ceil(this.clock)) this.cue("hurry", { side });
    const x = Math.abs(pad.x) > 0.5 && Math.abs(pad.x) >= Math.abs(pad.y) ? Math.sign(pad.x) : 0,
      y = !x && Math.abs(pad.y) > 0.5 ? Math.sign(pad.y) : 0;
    if (!x && !y) this.held[side] = 0;
    else if (this.held[side] <= 0) {
      this.held[side] = this.held[side] === 0 ? 0.26 : dice.repeat;
      this.shift(side, x, y);
    } else {
      this.held[side] -= dt;
      if (this.held[side] <= 0) this.held[side] = -1;
    }
    if (this.pressed(side, "b") && this.bid) return this.challenge(side);
    if (this.pressed(side, "a") && this.legal(at)) return this.say(side, at);
    if (this.clock <= 0) {
      // Silence costs you the choice: the table hears the smallest bid there is.
      const least = [2, 3, 4, 5, 6].map((f) => this.floor(f)).filter((b): b is Bid => !!b).sort((a, b) => rank(a) - rank(b))[0];
      if (least) this.say(side, least);
      else this.challenge(side);
    }
  }
  private shift(side: Side, x: number, y: number) {
    const at = this.cursor[side];
    let next: Bid = { count: at.count - y, face: at.face };
    if (x) {
      const face = 2 + ((at.face - 2 + x + 5) % 5),
        low = this.floor(face);
      if (!low) return void this.cue("stuck", { side });
      next = { face, count: Math.max(low.count, Math.min(at.count, this.total)) };
      // Coming off a face that had been pushed up, settle back to the lowest legal count.
      const here = this.floor(at.face);
      if (here && at.count === here.count) next.count = low.count;
    }
    if (!this.legal(next)) return void this.cue("stuck", { side });
    this.cursor[side] = next;
    this.cue("shift", { side, power: next.count / this.total });
  }
  private say(side: Side, bid: Bid) {
    this.bid = { ...bid };
    this.bidder = side;
    this.id++;
    // The body leaks what the mouth will not: a bid the hand cannot back tends to show.
    const reach = bid.count - matches(this.hidden[side], bid.face) - this.left[other(side)] / 3;
    const lying = reach > 0.35,
      honest = mix(0.9, 0.62, this.guile[side]);
    const group = this.random() < honest === lying ? this.liesShow : tells.filter((t) => !this.liesShow.includes(t));
    this.spoken.push({ ...bid, side, tell: side ? group[Math.floor(this.random() * 2)] : null });
    this.cue("bid", { side, power: bid.count / this.total });
    this.open(other(side));
  }
  private challenge(side: Side) {
    this.caller = side;
    this.id++;
    this.phase = "call";
    this.wait = dice.call;
    this.cue("call", { side });
  }
  private judge() {
    const { bid, bidder } = this;
    const good = this.found >= bid!.count;
    this.exact = this.found === bid!.count;
    this.loser = good ? this.caller : bidder;
    for (const b of this.spoken) if (b.side && b.tell) {
      const own = matches(this.hidden[1], b.face);
      this.notes[b.tell][b.count - own - this.left[0] / 3 > 0.35 ? "lies" : "truths"]++;
    }
    const lost = Math.min(this.left[this.loser], this.stake);
    this.left[this.loser] -= lost;
    // Calling a bid that was dead right hands its owner a die back: nerve is the way home.
    if (good && this.exact && this.left[bidder] < dice.each) this.left[bidder]++;
    else this.exact = false;
    this.score = [dice.each - this.left[1], dice.each - this.left[0]];
    this.phase = "settle";
    this.wait = dice.settle;
    this.stop(0.1);
    this.cue("judge", { side: this.loser, power: lost / 2, text: this.exact ? "exact" : good ? "truth" : "lie" });
    if (this.left[this.loser] <= 0) this.end(other(this.loser), "Took every die");
  }
  private next() {
    this.round++;
    if (this.round === dice.double) this.cue("double");
    this.turn = this.loser!;
    this.deal();
  }
}

/** Chance that at least `need` of `n` hidden dice match, given each matches with chance `p`. */
export function odds(n: number, need: number, p: number) {
  if (need <= 0) return 1;
  let sum = 0;
  for (let k = need; k <= n; k++) {
    let ways = 1;
    for (let i = 0; i < k; i++) ways = (ways * (n - i)) / (i + 1);
    sum += ways * p ** k * (1 - p) ** (n - k);
  }
  return sum;
}

export class BluffMind extends Mind<Bluff> {
  /** Learnt at each reveal: how often this player overbids, and how often they call. */
  private bluffs = 0.4;
  private calls = 0.4;
  private want: { call: boolean; bid: Bid } | null = null;
  private stepAt = 0;

  private get foe() {
    return other(this.side);
  }
  protected plan() {
    const { bout, side } = this;
    if (this.notice("guile", 1)) bout.guile[side] = this.temper.sly;
    if (bout.phase === "settle" && this.notice("learn", bout.round)) this.learn();
    if (bout.phase !== "bid" || bout.turn !== side) {
      this.want = null;
      this.pad.x = this.pad.y = 0;
      this.pad.a = this.pad.b = false;
      this.forget();
      return;
    }
    if (this.notice("turn", bout.id * 100 + bout.round)) {
      // Close decisions take longer, as they do for people.
      this.after(mix(0.85, 0.55, this.skill) + this.random() * 0.6, () => (this.want = this.decide()));
      return;
    }
    if (!this.want || this.busy) return;
    if (this.want.call) return this.tap("b");
    const at = bout.cursor[side],
      to = this.want.bid;
    if (this.clock < this.stepAt) return;
    if (at.face === to.face && at.count === to.count) return this.tap("a");
    this.stepAt = this.clock + 0.13;
    if (at.face !== to.face) {
      const way = (to.face - at.face + 5) % 5;
      this.pad.x = way <= 2 ? 1 : -1;
    } else this.pad.y = at.count < to.count ? -1 : 1;
    this.after(0.05, () => (this.pad.x = this.pad.y = 0));
  }
  private learn() {
    const { bout } = this,
      shown = bout.hand(this.foe, this.side)!;
    for (const b of bout.spoken) if (b.side === this.foe) {
      const lie = b.count - matches(shown, b.face) - bout.left[this.side] / 3 > 0.35;
      this.bluffs = mix(this.bluffs, lie ? 1 : 0, 0.22);
    }
    const heard = bout.spoken.filter((b) => b.side === this.side).length;
    if (heard) this.calls = mix(this.calls, bout.caller === this.foe ? 1 / heard : 0, 0.3);
  }
  /** Chance that a bid holds, from my dice, the count of theirs, and what their bids suggest. */
  private holds(b: Bid, blur: number) {
    const { bout } = this,
      mine = matches(bout.hand(this.side, this.side)!, b.face),
      theirs = bout.left[this.foe];
    let p = 1 / 3;
    const said = bout.spoken.filter((s) => s.side === this.foe);
    const backed = said.filter((s) => s.face === b.face).length;
    // A bid is evidence only as far as this player has proved honest.
    if (said.length) p += (backed ? 0.24 : -0.05) * (1 - this.bluffs) * mix(0.3, 1, this.skill);
    return sat(odds(theirs, b.count - mine, clamp(p, 0.15, 0.75)) + (this.random() - 0.5) * blur);
  }
  private decide(): { call: boolean; bid: Bid } {
    const { bout } = this,
      { bold, sly } = this.temper;
    const blur = mix(1.15, 0.03, Math.sqrt(this.skill)),
      mine = bout.hand(this.side, this.side)!;
    const call = bout.bid ? 1 - this.holds(bout.bid, blur) + (0.5 - bold) * 0.06 - mix(0.2, 0, Math.min(1, this.skill * 2)) : -1;
    let best: Bid | null = null,
      value = -9;
    for (let face = 2; face <= 6; face++) {
      const low = bout.floor(face);
      if (!low) continue;
      for (let count = low.count; count <= Math.min(low.count + 2, bout.total); count++) {
        const bid = { count, face },
          good = this.holds(bid, blur);
        // They call more as a bid looks taller from their side, and by habit.
        const looks = odds(bout.left[this.side], count - bout.left[this.foe] / 3, 1 / 3);
        const called = clamp(0.95 - looks + (this.calls - 0.4) * 0.8, 0.05, 0.97);
        // Not being called pushes the problem back to them, more so when the bid leaves little room.
        const room = mix(0.5, 0.66, clamp((count / bout.total - 0.25) * 2, 0, 1));
        // A rookie falls in love with a tall bid.
        const thrill = (count - low.count) * mix(0.24, 0, Math.min(1, this.skill * 1.6));
        let worth = thrill + called * good + (1 - called) * room;
        if (matches(mine, face) === 0) worth += (sly - 0.5) * 0.12;
        worth += (this.random() - 0.5) * mix(0.3, 0.05, this.skill);
        if (worth > value) {
          value = worth;
          best = bid;
        }
      }
    }
    if (!best || call > value) return { call: true, bid: bout.bid! };
    return { call: false, bid: best };
  }
}
