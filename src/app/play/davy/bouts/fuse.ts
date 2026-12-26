import { Bout, BoutOptions, Side, clamp, mix, other } from "../core/bout";
import { Mind } from "../core/mind";

export const crate = {
  wins: 3,
  /** Cuts allowed in one turn. */
  cuts: 3,
  deal: 0.9,
  snip: 0.3,
  /** Seconds to decide whether to cut again. */
  again: 1.7,
  clock: [6, 5, 4.2, 3.6, 3],
  peek: 0.6,
  sees: 5,
  peeks: 1,
  /** A good player saves the look for about this many cords. */
  near: 8,
  /** Chance that any one cord is knotted. */
  knots: 0.17,
  /** The spark takes this long to reach the powder. */
  spark: 0.5,
  blast: 2.2,
};

export type Cord = { id: number; knot: boolean };
export type Phase = "deal" | "turn" | "snip" | "peek" | "blast" | "over";

/**
 * A row of cords runs into a crate of powder and the last one sets it off. Cut one, two or
 * three, then hand it over. Some cords are knotted under their wraps and drag the next one
 * down with them. Nobody is told how many, so counting in fours is not enough: you have to look.
 */
export class Fuse extends Bout {
  /** Left to right: the first is cut next and the last is the trigger. Which are knotted is hidden. */
  cords: Cord[] = [];
  /** Cords each side has looked under. The only knowledge of knots anyone is allowed to use. */
  seen: [Set<number>, Set<number>] = [new Set(), new Set()];
  size = 0;
  round = 0;
  turn: Side;
  turns = 0;
  cuts = 0;
  left = 6;
  peeks: [number, number] = [1, 1];
  phase: Phase = "deal";
  t = 0;
  /** The cord just cut was knotted: one more falls when this snip is over. */
  private drag = false;
  loser: Side | null = null;
  boomed = false;
  /** Restless hands, which anyone can see. */
  fidget: [boolean, boolean] = [false, false];
  private ids = 0;

  constructor(options: BoutOptions) {
    super(options);
    this.turn = this.random() < 0.5 ? 0 : 1;
    this.deal();
  }
  limit() {
    return crate.clock[Math.min(crate.clock.length - 1, this.round - 1)] * (1 + 0.12 * this.edge[this.turn]);
  }
  private go(phase: Phase) {
    this.phase = phase;
    this.t = 0;
  }
  private deal() {
    this.round++;
    const n = 9 + Math.floor(this.random() * 5);
    this.cords = Array.from({ length: n }, (_, i) => ({ id: ++this.ids, knot: i < n - 1 && this.random() < crate.knots }));
    this.size = n;
    this.seen = [new Set(), new Set()];
    // Two blasts behind buys a second look.
    this.peeks = [0, 1].map((s) => (this.score[1 - s] - this.score[s] >= 2 ? crate.peeks + 1 : crate.peeks)) as [number, number];
    this.cuts = 0;
    this.loser = null;
    this.cue("deal", { x: this.round });
    this.go("deal");
  }

  protected tick(dt: number) {
    this.t += dt;
    if (!this.live || this.phase === "over") return;
    this.fidget = [Math.abs(this.pads[0].x) > 0.4, Math.abs(this.pads[1].x) > 0.4];
    switch (this.phase) {
      case "deal":
        if (this.t >= crate.deal) this.start();
        break;
      case "peek":
        if (this.t >= crate.peek) this.go("turn");
        break;
      case "snip":
        if (this.t < crate.snip) break;
        if (this.drag) this.cut();
        else if (this.cuts >= crate.cuts) this.pass();
        else {
          this.left = Math.min(crate.again, Math.max(1, this.limit()));
          this.go("turn");
        }
        break;
      case "blast":
        if (!this.boomed && this.t >= crate.spark) {
          const w = other(this.loser!);
          this.boomed = true;
          this.score[w]++;
          this.cue("boom", { side: this.loser! });
          this.stop(0.11);
          if (this.score[w] >= crate.wins) this.end(w, w ? "You cut the last fuse." : "They cut the last fuse.");
        }
        if (this.t < crate.blast) break;
        if (this.verdict) this.go("over");
        else {
          // Whoever was blasted opens the next crate.
          this.turn = this.loser!;
          this.deal();
        }
        break;
      case "turn": this.act(dt);
    }
  }
  private start() {
    this.cuts = 0;
    this.turns++;
    this.left = this.limit();
    this.cue("turn", { side: this.turn });
    this.go("turn");
  }
  private act(dt: number) {
    const s = this.turn,
      before = Math.ceil(this.left);
    this.left -= dt;
    if (!this.cuts && this.left < 2 && this.left > 0 && Math.ceil(this.left) !== before) this.cue("hurry", { side: s });
    if (this.pressed(s, "a", 0.2)) {
      this.cuts++;
      return this.cut();
    }
    if (this.pressed(s, "b", 0.2)) {
      if (this.cuts) return this.pass();
      if (this.peeks[s]) {
        this.peeks[s]--;
        for (const c of this.cords.slice(0, crate.sees)) this.seen[s].add(c.id);
        this.cue("peek", { side: s });
        return this.go("peek");
      }
      this.cue("no", { side: s });
    }
    if (this.left > 0) return;
    if (this.cuts) return this.pass();
    // Frozen hands still have to cut one, and then lose the chance to choose.
    this.cue("late", { side: s });
    this.cuts = crate.cuts;
    this.cut();
  }
  private cut() {
    const s = this.turn,
      cord = this.cords.shift()!;
    this.drag = cord.knot && this.cords.length > 0;
    this.cue("cut", { side: s, x: cord.id, power: this.drag ? 1 : 0, y: this.cords.length });
    if (this.drag) this.stop(0.03);
    this.go("snip");
    if (this.cords.length) return;
    this.loser = s;
    this.boomed = false;
    this.cue("spark", { side: s });
    this.go("blast");
  }
  private pass() {
    this.turn = other(this.turn);
    this.start();
  }
}

/** Chance that whoever holds the knife survives, both playing well, when nobody has looked. */
const known = new Map<number, number>();
function odds(n: number, cuts: number): number {
  const key = n * 10 + cuts;
  let v = known.get(key);
  if (v === undefined) known.set(key, (v = Math.max(cuts ? 1 - odds(n, 0) : 0, cuts < crate.cuts ? drop(n, cuts, [], true, true) : 0)));
  return v;
}
/** One cord comes down. Returns my chance to win; `mine` says whose knife it is, `fresh` whether it was cut or dragged. */
function drop(n: number, cuts: number, ahead: boolean[], mine: boolean, fresh: boolean, p = crate.knots): number {
  if (n <= 1) return mine ? 0 : 1;
  const q = ahead.length ? Number(ahead[0]) : p,
    rest = ahead.slice(1),
    used = cuts + Number(fresh);
  return (q > 0 ? q * drop(n - 1, used, rest, mine, false, p) : 0) + (q < 1 ? (1 - q) * choose(n - 1, used, rest, mine) : 0);
}
/** My chance to win from here. The other side does not know what I have seen, and plays by the open count. */
function choose(n: number, cuts: number, ahead: boolean[], mine: boolean): number {
  if (!ahead.length) return mine ? odds(n, cuts) : 1 - odds(n, cuts);
  const cut = () => drop(n, cuts, ahead, mine, true),
    hold = () => choose(n, 0, ahead, !mine);
  if (!cuts) return cut();
  if (cuts >= crate.cuts) return hold();
  if (mine) return Math.max(cut(), hold());
  return drop(n, cuts, [], true, true) > 1 - odds(n, 0) ? cut() : hold();
}

/** Counts cords the way a gambler does. Knows about a knot only if it has looked, or watched one fall. */
export class FuseMind extends Mind<Fuse> {
  private step = 0;

  private look() {
    const { bout, side, skill } = this,
      n = bout.cords.length;
    if (n <= 1) return { cut: 0, hold: 1, n };
    // The better the player, the deeper they read the knots they uncovered.
    const ahead: boolean[] = [];
    const depth = skill < 0.75 ? 1 : crate.sees;
    for (const c of bout.cords.slice(0, Math.min(n - 1, depth))) {
      if (!bout.seen[side].has(c.id)) break;
      ahead.push(c.knot);
    }
    const blur = mix(0.22, 0.006, skill);
    const off = () => (this.random() - 0.5) * 2 * blur;
    // Captain: full exact tree from the start of the crate down to the trigger.
    if (skill >= 0.75) {
      return { cut: drop(n, bout.cuts, ahead, true, true) + off(), hold: choose(n, 0, ahead, false) + off(), n };
    }
    // Rookie: avoids the red cord and usually cuts at n=2, but gets nervous at 3-4 and plays by feel above 4.
    if (skill < 0.3) {
      if (ahead.length && ahead[0] && this.chance(0.45)) {
        // Sees a knot right under the blade: a rookie knows cutting at n=2 would drag the trigger.
        if (n === 2) return { cut: 0, hold: 1, n };
      }
      if (n === 2) return { cut: this.chance(0.84) ? 1 : 0, hold: 0.5, n };
      if (n <= 4) return { cut: this.chance(0.55) ? 1 : 0, hold: 0.5, n };
      return { cut: 0.5 + (this.random() - 0.5) * 0.6, hold: 0.5, n };
    }
    // Rival: finishes n<=4 cleanly, respects an immediate seen knot, stops at n=5 most of the time, plays feel above 5.
    if (ahead.length) {
      // Immediate knot read (1 cord deep): handles n<=4 traps accurately, misses deeper knot chains.
      if (n <= 5) return { cut: drop(n, bout.cuts, ahead, true, true) + off(), hold: choose(n, 0, ahead, false) + off(), n };
    }
    if (n <= 4) return { cut: 1, hold: 0, n };
    if (n === 5) return { cut: this.chance(0.42) ? 1 : 0, hold: 0.5, n };
    if (n <= 7) return { cut: this.chance(0.62) ? 1 : 0, hold: 0.5, n };
    return { cut: 0.52 + (this.random() - 0.5) * 0.5, hold: 0.5, n };
  }

  protected plan() {
    const { bout, side } = this;
    if (bout.phase !== "turn" || bout.turn !== side) {
      if (bout.phase !== "peek") this.pad.x = 0;
      this.step = 0;
      return;
    }
    if (this.step) return;
    this.step = 1;
    const { n } = this.look();
    if (!bout.cuts) {
      // Captains save the peek for the endgame strike zone (n <= 7); rookies peek too early or forget.
      const peekAt = this.skill < 0.3 ? 11 : this.skill < 0.75 ? 9 : 7;
      const near = n <= peekAt && n > 2 && !bout.seen[side].has(bout.cords[Math.min(n - 2, crate.sees - 2)].id),
        early = this.skill < 0.65 && this.chance(0.12 * this.temper.sly * (1 - this.skill));
      if (bout.peeks[side] && ((near && this.knows(0.3, 0.98)) || early)) {
        this.after(0.4 + this.random() * 0.45, () => {
          if (this.bout.phase !== "turn" || this.bout.turn !== this.side) return;
          this.tap("b");
          this.after(0.3, () => this.fret());
        });
        return;
      }
      return this.after(0.5 + this.random() * (n < 7 ? 0.8 : 0.4), () => {
        if (this.bout.phase === "turn" && this.bout.turn === this.side) this.tap("a");
      });
    }
    const { cut, hold } = this.look();
    // Ties and guesses lean on temper: the bold keep cutting.
    const more = cut + (this.temper.bold - this.temper.patient) * mix(0.08, 0.015, this.skill) > hold;
    this.after(this.reaction() + this.random() * mix(0.5, 0.3, this.skill), () => {
      if (this.bout.phase === "turn" && this.bout.turn === this.side) this.tap(more ? "a" : "b");
    });
  }
  /** What they saw shows in the hands, unless this pirate is a good liar. */
  private fret() {
    const { cut } = this.look();
    const bad = cut < 0.45,
      lie = this.chance(0.45 * this.temper.sly);
    if (bad === lie) return;
    this.pad.x = 1;
    this.after(0.9, () => (this.pad.x = 0));
  }
}
