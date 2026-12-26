import { Bout, BoutOptions, Side, clamp, mix, other } from "../core/bout";
import { Mind } from "../core/mind";
import { Nudge, Thumb } from "./nudge";

export const deck = {
  cols: 8,
  rows: 5,
  wins: 2,
  place: 8,
  /** A plank already proven, and one you have to feel out first. */
  hop: 0.2,
  fresh: 0.36,
  leap: 0.44,
  test: 0.7,
  stun: 1.5,
  /** Crossing time before the deck starts giving traps away, and the hard stop. */
  loose: 17,
  looseEvery: 2.5,
  close: 34,
  done: 2,
};
/** A decider uses one trap more. */
export const trapsIn = (round: number) => (round > 2 ? 6 : 5);
export type Walker = {
  cell: number; from: number; act: "free" | "hop" | "leap" | "test" | "blown" | "win"; t: number;
  face: number; dx: number; dy: number; leaps: number; id: number; aim: number;
  /** How long the hop under way takes. */
  pace: number;
};
export const at = (col: number, row: number) => row * deck.cols + col;
export const colOf = (cell: number) => cell % deck.cols;
export const rowOf = (cell: number) => Math.floor(cell / deck.cols);
export const around = (cell: number) => {
  const found: number[] = [];
  for (let r = rowOf(cell) - 1; r <= rowOf(cell) + 1; r++) for (let c = colOf(cell) - 1; c <= colOf(cell) + 1; c++)
    if (r >= 0 && c >= 0 && r < deck.rows && c < deck.cols && at(c, r) !== cell) found.push(at(c, r));
  return found;
};
/** The end planks are where people start, so nobody may trap them. */
export const trappable = (cell: number) => colOf(cell) > 0 && colOf(cell) < deck.cols - 1;

/**
 * Both hide traps on the same deck, then cross it from opposite ends. You know your own traps.
 * Every plank anyone steps on shows you how many of the other side's traps touch it, so their
 * steps tell you things too, and so does what they walk around.
 */
export class Traps extends Bout {
  /** `hidden[s]`: live traps set by side s. The other side may only learn of them by the public marks below. */
  hidden: [Set<number>, Set<number>] = [new Set(), new Set()];
  /** Planks somebody has stood on. */
  trod = new Set<number>();
  /** Planks tapped and found solid. */
  sound = new Set<number>();
  /** Traps that have gone off or been found out. */
  spent = new Map<number, { side: Side; how: "blown" | "found" | "loose" }>();
  men: [Walker, Walker] = [this.man(0), this.man(1)];
  cursor: [number, number] = [at(2, 2), at(5, 2)];
  phase: "place" | "cross" | "done" | "over" = "place";
  t = 0;
  round = 0;
  victor: Side | null = null;
  private loosed = 0;
  private nudge = [new Nudge(), new Nudge()];

  constructor(options: BoutOptions) {
    super(options);
    this.deal();
  }
  private man(side: Side): Walker {
    const cell = at(side ? deck.cols - 1 : 0, 2);
    return { cell, from: cell, act: "free", t: 0, face: side ? -1 : 1, dx: side ? -1 : 1, dy: 0, leaps: 1, id: 0, aim: cell, pace: 0 };
  }
  private deal() {
    this.round++;
    this.hidden = [new Set(), new Set()];
    this.trod.clear();
    this.sound.clear();
    this.spent.clear();
    this.men = [this.man(0), this.man(1)];
    this.cursor = [at(2, 2), at(5, 2)];
    this.phase = "place";
    this.t = 0;
    this.loosed = 0;
    this.victor = null;
    this.cue("place", { x: this.round });
  }
  /** How many of the other side's traps touch this plank, as `viewer` sees it. */
  reading(cell: number, viewer: Side) {
    let n = 0;
    for (const c of around(cell)) if (this.hidden[other(viewer)].has(c)) n++;
    return n;
  }
  goal(side: Side) {
    return side ? 0 : deck.cols - 1;
  }
  testTime(side: Side) {
    return deck.test * (1 - 0.12 * this.edge[side]);
  }

  protected tick(dt: number) {
    this.t += dt;
    if (!this.live || this.phase === "over") return;
    if (this.phase === "place") {
      const most = trapsIn(this.round);
      for (const s of [0, 1] as const) this.setting(s, dt, most);
      const ready = this.hidden[0].size === most && this.hidden[1].size === most;
      if (this.t >= deck.place || (ready && this.t > 1.5)) this.begin(most);
    } else if (this.phase === "cross") {
      for (const s of [0, 1] as const) if (this.phase === "cross") this.walk(s, dt);
      if (this.phase === "cross") this.weather();
    } else if (this.t >= deck.done) {
      if (this.verdict) this.phase = "over";
      else this.deal();
    }
  }
  private setting(s: Side, dt: number, most: number) {
    const step = this.nudge[s].read(this.pads[s].x, this.pads[s].y, dt);
    if (step) {
      const c = clamp(colOf(this.cursor[s]) + step[0], 1, deck.cols - 2),
        r = clamp(rowOf(this.cursor[s]) + step[1], 0, deck.rows - 1);
      if (at(c, r) !== this.cursor[s]) {
        this.cursor[s] = at(c, r);
        if (!s) this.cue("tick", { side: s });
      }
    }
    if (!this.pressed(s, "a")) return;
    const mine = this.hidden[s],
      cell = this.cursor[s];
    if (mine.has(cell)) mine.delete(cell);
    else if (mine.size < most) mine.add(cell);
    else return;
    this.cue(mine.has(cell) ? "set" : "lift", { side: s, x: cell });
  }
  private begin(most: number) {
    // Anything still in the hand is tossed down blind.
    for (const s of [0, 1] as const) while (this.hidden[s].size < most) {
      const cell = Math.floor(this.random() * deck.cols * deck.rows);
      if (trappable(cell)) this.hidden[s].add(cell);
    }
    this.phase = "cross";
    this.t = 0;
    this.clearInput();
    for (const m of this.men) this.trod.add(m.cell);
    this.cue("cross");
  }
  /** After a while the ship's roll shakes traps loose, so nobody can wait forever. */
  private weather() {
    if (this.t > deck.loose + this.loosed * deck.looseEvery) {
      this.loosed++;
      for (const s of [0, 1] as const) {
        const left = [...this.hidden[s]];
        if (left.length) this.spend(left[Math.floor(this.random() * left.length)], s, "loose");
      }
    }
    if (this.t < deck.close) return;
    const far = (s: Side) => Math.abs(colOf(this.men[s].cell) - this.goal(other(s)));
    this.finish(far(0) === far(1) ? (this.random() < 0.5 ? 0 : 1) : far(0) > far(1) ? 0 : 1);
  }
  private spend(cell: number, side: Side, how: "blown" | "found" | "loose") {
    this.hidden[side].delete(cell);
    this.spent.set(cell, { side, how });
    if (how !== "blown") this.cue(how, { side, x: cell });
  }
  private act(m: Walker, act: Walker["act"]) {
    m.act = act;
    m.t = 0;
    m.id++;
  }
  private walk(s: Side, dt: number) {
    const m = this.men[s],
      pad = this.pads[s];
    m.t += dt;
    if (m.act === "hop" || m.act === "leap") {
      if (m.t >= m.pace) this.land(s);
      return;
    }
    if (m.act === "test") {
      if (m.t < this.testTime(s)) return;
      const foe = other(s);
      if (this.hidden[foe].has(m.aim)) this.spend(m.aim, foe, "found");
      else {
        this.sound.add(m.aim);
        this.cue("solid", { side: s, x: m.aim });
      }
      return this.act(m, "free");
    }
    if (m.act === "blown") {
      if (m.t >= deck.stun) this.act(m, "free");
      return;
    }
    if (m.act !== "free") return;
    const flat = Math.abs(pad.x) >= Math.abs(pad.y),
      dx = flat && Math.abs(pad.x) > 0.45 ? Math.sign(pad.x) : 0,
      dy = !flat && Math.abs(pad.y) > 0.45 ? Math.sign(pad.y) : 0;
    if (dx || dy) {
      m.dx = dx;
      m.dy = dy;
      if (dx) m.face = dx;
    }
    if (this.pressed(s, "b")) {
      const to = this.next(m, 1);
      if (to !== null && this.unknown(to)) {
        m.aim = to;
        this.act(m, "test");
        return this.cue("test", { side: s, x: to });
      }
    }
    if (this.pressed(s, "a")) {
      const to = this.next(m, 2);
      if (m.leaps && to !== null && to !== this.men[other(s)].cell) {
        m.leaps--;
        return this.off(s, to, "leap");
      }
      this.cue("no", { side: s });
    }
    if (!dx && !dy) return;
    const to = this.next(m, 1),
      foe = this.men[other(s)];
    // The other pirate is solid: you have to go round.
    if (to !== null && to !== foe.cell) this.off(s, to, "hop");
  }
  unknown(cell: number) {
    return !this.trod.has(cell) && !this.sound.has(cell) && !this.spent.has(cell);
  }
  private next(m: Walker, far: number) {
    const c = colOf(m.cell) + m.dx * far,
      r = rowOf(m.cell) + m.dy * far;
    return c < 0 || r < 0 || c >= deck.cols || r >= deck.rows ? null : at(c, r);
  }
  private off(s: Side, to: number, how: "hop" | "leap") {
    const m = this.men[s];
    m.from = m.cell;
    m.cell = to;
    m.pace = how === "leap" ? deck.leap : this.unknown(to) ? deck.fresh : deck.hop;
    this.act(m, how);
    this.cue(how, { side: s, x: to });
  }
  private land(s: Side) {
    const m = this.men[s],
      foe = other(s);
    if (this.hidden[foe].has(m.cell)) {
      this.spend(m.cell, foe, "blown");
      this.cue("blast", { side: s, x: m.cell });
      m.from = m.cell;
      m.cell = at(this.goal(foe), 2);
      // Their start may be occupied by a rival about to win: stand beside it.
      if (m.cell === this.men[foe].cell) m.cell = at(this.goal(foe), 1);
      this.trod.add(m.cell);
      this.act(m, "blown");
      m.face = s ? -1 : 1;
      m.dx = m.face;
      m.dy = 0;
      return this.stop(0.07);
    }
    const fresh = !this.trod.has(m.cell);
    this.trod.add(m.cell);
    this.cue("land", { side: s, x: m.cell, power: fresh ? 1 : 0 });
    this.act(m, "free");
    if (colOf(m.cell) === this.goal(s)) this.finish(s);
  }
  private finish(s: Side) {
    this.score[s]++;
    this.victor = s;
    this.act(this.men[s], "win");
    this.phase = "done";
    this.t = 0;
    this.cue("across", { side: s });
    if (this.score[s] >= deck.wins) this.end(s, s ? "They crossed your traps twice." : "Across the deck twice.");
  }
}

/** Lays traps with a plan, then works out yours from the same numbers you would use. */
export class TrapsMind extends Mind<Traps> {
  private thumb = new Thumb(() => mix(0.17, 0.11, this.skill) * (0.85 + this.random() * 0.4));
  private spots: number[] = [];
  private round = 0;
  private wait = 0;
  private risk: number[] = [];
  private seenMarks = -1;
  /** How much of the last crossing the other pirate spent in each row. */
  private habit: number[] = [];
  private steps = -1;

  private get me() {
    return this.bout.men[this.side];
  }
  protected plan(dt: number) {
    const { bout } = this;
    if (bout.round !== this.round) {
      this.round = bout.round;
      this.scheme();
      this.habit = [];
      this.wait = 0.4 + this.random() * 0.4;
      this.seenMarks = -1;
    }
    this.wait -= dt;
    this.pad.x = this.pad.y = 0;
    if (bout.phase === "place") return this.lay(dt);
    if (bout.phase !== "cross") return;
    const them = bout.men[other(this.side)];
    if (them.id !== this.steps) {
      this.steps = them.id;
      if (them.act === "hop" && trappable(them.cell)) this.habit[rowOf(them.cell)] = Math.min(2, (this.habit[rowOf(them.cell)] ?? 0) + 0.34);
    }
    this.cross();
  }
  private scheme() {
    const { bold, patient, sly } = this.temper,
      n = trapsIn(this.bout.round),
      lane = Math.floor(this.random() * deck.rows),
      nearFoe = this.side ? 1 : deck.cols - 2;
    const spots = new Map<number, number>();
    for (let c = 1; c < deck.cols - 1; c++) for (let r = 0; r < deck.rows; r++) {
      const step = Math.abs(c - nearFoe);
      // The bold trap the first planks, the patient trap the last ones where a blast costs most,
      // and the sly stay off the middle row everyone expects.
      let v = this.random() * 1.6 + (step < 2 ? bold : 0) + (step > 3 ? patient * mix(0.4, 1.3, this.skill) : 0);
      if (r === 2) v += mix(1.3, 0.5, sly);
      // People walk where they walked before.
      v += (this.habit[r] ?? 0) * mix(0.2, 1.1, this.skill);
      if (r === lane && r !== 2) v -= mix(0.3, 1.4, this.skill);
      spots.set(at(c, r), v);
    }
    this.spots = [];
    while (this.spots.length < n) {
      const [best] = [...spots].sort((a, b) => b[1] - a[1])[0];
      spots.delete(best);
      this.spots.push(best);
      // Spread them: clumps are easy to walk around.
      for (const c of around(best)) if (spots.has(c)) spots.set(c, spots.get(c)! - mix(0.1, 0.45, this.skill));
    }
  }
  private lay(dt: number) {
    const { bout, side } = this,
      next = this.spots.find((c) => !bout.hidden[side].has(c));
    if (next === undefined || this.wait > 0) return;
    const at = bout.cursor[side],
      dx = colOf(next) - colOf(at),
      dy = rowOf(next) - rowOf(at);
    [this.pad.x, this.pad.y] = this.thumb.push(dx, dy, dt);
    if (!dx && !dy && !this.pad.a) {
      this.tap("a", 0.05);
      this.wait = 0.2 + this.random() * 0.25;
    }
  }

  private cross() {
    const { bout, side, me } = this;
    if (me.act !== "free" || this.pad.a || this.pad.b || this.busy) return;
    const marks = bout.trod.size + bout.sound.size * 100 + bout.spent.size * 10000;
    if (marks !== this.seenMarks) {
      this.seenMarks = marks;
      this.guess();
      // A new number takes a moment to add up.
      const hard = around(me.cell).some((c) => this.risk[c] > 0.1 && this.risk[c] < 0.95);
      this.wait = Math.max(this.wait, hard ? mix(0.42, 0.13, this.skill) * (0.6 + this.random() * 0.8) : 0.02);
    }
    if (this.wait > 0) return;
    const step = this.route();
    if (step === null) return;
    const [dx, dy] = [Math.sign(colOf(step) - colOf(me.cell)), Math.sign(rowOf(step) - rowOf(me.cell))],
      p = this.risk[step],
      push = () => { this.pad.x = dx; this.pad.y = dy; };
    if (p > 0.28 && bout.unknown(step)) {
      // Too likely to blow: leap it if the landing looks good, otherwise spend the time to test it.
      const over = step + dx + dy * deck.cols,
        inside = colOf(step) + dx >= 0 && colOf(step) + dx < deck.cols && rowOf(step) + dy >= 0 && rowOf(step) + dy < deck.rows;
      const leap = me.leaps && inside && over !== bout.men[other(side)].cell && this.risk[over] < 0.12 && this.knows(0.3, 0.9);
      if (leap || this.knows(0.35, 0.96)) {
        // Stick and button go down together, so the pirate turns toward it instead of stepping.
        push();
        this.tap(leap ? "a" : "b", 0.05);
        return;
      }
    }
    push();
  }
  /** Chance of one of their traps on each plank, from the numbers in plain view. */
  private guess() {
    const { bout, side } = this,
      foe = other(side),
      gone = [...bout.spent.values()].filter((v) => v.side === foe).length,
      left = trapsIn(bout.round) - gone,
      open: number[] = [];
    for (let c = 0; c < deck.cols * deck.rows; c++) if (trappable(c) && bout.unknown(c)) open.push(c);
    this.risk = new Array(deck.cols * deck.rows).fill(0);
    const base = open.length ? left / open.length : 0;
    for (const c of open) this.risk[c] = base;
    if (left <= 0 || !open.length) return;
    // Some numbers are not read, or not believed.
    const clues = [...bout.trod].filter(() => this.knows(0.35, 0.98)).map((c) => ({ near: around(c).filter((q) => open.includes(q)), n: bout.reading(c, side) }));
    // Repeatedly share each number out among the planks it could mean.
    const odds = new Map(open.map((c) => [c, base]));
    for (let pass = 0; pass < 12; pass++) for (const { near, n } of clues) {
      if (!near.length) continue;
      let sum = 0;
      for (const c of near) sum += odds.get(c)!;
      if (n === 0) { for (const c of near) odds.set(c, 0); continue; }
      if (sum <= 0) continue;
      for (const c of near) odds.set(c, clamp((odds.get(c)! * n) / sum, 0, 1));
    }
    for (const [c, p] of odds) this.risk[c] = p;
    for (const c of open) this.risk[c] = clamp(this.risk[c] + (this.random() - 0.5) * mix(0.3, 0.03, this.skill), 0, 1);
  }
  /** Cheapest way across: time plus the expected cost of being blown back. */
  private route(): number | null {
    const { bout, side, me } = this,
      foe = bout.men[other(side)].cell,
      size = deck.cols * deck.rows,
      cost = new Array(size).fill(Infinity),
      prev = new Array(size).fill(-1),
      open = new Set<number>([me.cell]);
    cost[me.cell] = 0;
    const fear = mix(0.7, 1, this.skill) * mix(1.2, 0.8, this.temper.bold);
    while (open.size) {
      let cell = -1;
      for (const c of open) if (cell < 0 || cost[c] < cost[cell]) cell = c;
      open.delete(cell);
      if (colOf(cell) === bout.goal(side)) {
        while (prev[cell] !== me.cell && prev[cell] >= 0) cell = prev[cell];
        return cell;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = colOf(cell) + dx,
          r = rowOf(cell) + dy;
        if (c < 0 || r < 0 || c >= deck.cols || r >= deck.rows) continue;
        const to = at(c, r);
        if (to === foe) continue;
        const done = Math.abs(c - bout.goal(other(side))),
          p = this.risk[to],
          // A bad plank costs either a test or a walk back from the start.
          pay = cost[cell] + (bout.unknown(to) ? deck.fresh : deck.hop) + Math.min(p * (deck.stun + done * deck.hop * 1.3 + 0.6) * fear, p > 0.28 ? deck.test + 0.2 : Infinity);
        if (pay < cost[to] - 1e-9) {
          cost[to] = pay;
          prev[to] = cell;
          open.add(to);
        }
      }
    }
    return null;
  }
}
