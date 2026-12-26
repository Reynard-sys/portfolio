import { Bout, BoutOptions, Side, clamp, mix, other } from "../core/bout";
import { Mind } from "../core/mind";
import { Nudge, Thumb } from "./nudge";

export const deck = {
  cols: 8,
  rows: 5,
  wins: 2,
  place: 8,
  /** A plank already proven, and one you have to feel out first. */
  hop: 0.18,
  fresh: 0.26,
  test: 1.3,
  stun: 1.85,
  /** Crossing time before the deck starts giving traps away, and the hard stop. */
  loose: 17,
  looseEvery: 2.5,
  close: 34,
  done: 1.9,
};
/** A decider uses one trap more. */
export const trapsIn = (round: number) => (round > 2 ? 6 : 5);
export type SpentHow = "blown" | "found" | "loose";
export type Walker = {
  cell: number; from: number; act: "free" | "hop" | "test" | "blown" | "win"; t: number;
  face: number; dx: number; dy: number; id: number; aim: number;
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
 * Stepping onto a plank reveals how many of the rival's live traps touch it; B taps a plank
 * slowly to test or disarm it before stepping.
 */
export class Traps extends Bout {
  /** `hidden[s]`: live traps set by side s. The other side may only learn of them by the public marks below. */
  hidden: [Set<number>, Set<number>] = [new Set(), new Set()];
  /** `trod[s]`: planks side s has safely stood on (proven free of other(s)'s traps). */
  trod: [Set<number>, Set<number>] = [new Set(), new Set()];
  /** `sound[s]`: planks side s tapped and found free of other(s)'s traps. */
  sound: [Set<number>, Set<number>] = [new Set(), new Set()];
  /** `spent[owner]`: traps placed by `owner` that have gone off, been disarmed, or shaken loose. */
  spent: [Map<number, SpentHow>, Map<number, SpentHow>] = [new Map(), new Map()];
  men: [Walker, Walker] = [this.man(0), this.man(1)];
  cursor: [number, number] = [at(4, 2), at(3, 2)];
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
    return { cell, from: cell, act: "free", t: 0, face: side ? -1 : 1, dx: side ? -1 : 1, dy: 0, id: 0, aim: cell, pace: 0 };
  }
  private deal() {
    this.round++;
    this.hidden = [new Set(), new Set()];
    this.trod = [new Set(), new Set()];
    this.sound = [new Set(), new Set()];
    this.spent = [new Map(), new Map()];
    this.men = [this.man(0), this.man(1)];
    this.cursor = [at(4, 2), at(3, 2)];
    this.phase = "place";
    this.t = 0;
    this.loosed = 0;
    this.victor = null;
    this.cue("place", { x: this.round });
  }
  /** How many of the other side's live traps touch this plank, as `viewer` sees it. */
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
  /** True if `cell` could still hold a live trap belonging to `other(viewer)`. */
  unknown(cell: number, viewer: Side) {
    return trappable(cell) && !this.trod[viewer].has(cell) && !this.sound[viewer].has(cell) && !this.spent[other(viewer)].has(cell);
  }
  /** The adjacent plank `side` is currently aiming at, or null if out of bounds. */
  target(side: Side) {
    return this.next(this.men[side], 1);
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
      // Alternate who is served first so neither side owns ties.
      const first: Side = Math.round(this.time * 120) % 2 ? 0 : 1;
      for (const s of [first, other(first)] as const) if (this.phase === "cross") this.walk(s, dt);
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
    for (const s of [0, 1] as const) this.trod[s].add(this.men[s].cell);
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
  private spend(cell: number, owner: Side, how: SpentHow) {
    this.hidden[owner].delete(cell);
    this.spent[owner].set(cell, how);
    if (how !== "blown") this.cue(how, { side: owner, x: cell });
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
    if (m.act === "hop") {
      if (m.t >= m.pace) this.land(s);
      return;
    }
    if (m.act === "test") {
      if (m.t < this.testTime(s)) return;
      const foe = other(s);
      if (this.hidden[foe].has(m.aim)) this.spend(m.aim, foe, "found");
      else {
        this.sound[s].add(m.aim);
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
      const nc = colOf(m.cell) + dx,
        nr = rowOf(m.cell) + dy;
      if (nc >= 0 && nr >= 0 && nc < deck.cols && nr < deck.rows) {
        const changed = m.dx !== dx || m.dy !== dy;
        m.dx = dx;
        m.dy = dy;
        if (dx) m.face = dx;
        if (changed && !s) this.cue("aim", { side: s, x: at(nc, nr) });
      }
    }
    if (this.pressed(s, "b")) {
      const to = this.next(m, 1);
      if (to !== null && this.unknown(to, s)) {
        m.aim = to;
        this.act(m, "test");
        return this.cue("test", { side: s, x: to });
      }
      this.cue("no", { side: s });
      return;
    }
    if (this.pressed(s, "a")) {
      const to = this.next(m, 1),
        foe = this.men[other(s)];
      // The other pirate is solid: you have to go round.
      if (to !== null && to !== foe.cell) return this.off(s, to);
      this.cue("no", { side: s });
    }
  }
  private next(m: Walker, far: number) {
    const c = colOf(m.cell) + m.dx * far,
      r = rowOf(m.cell) + m.dy * far;
    return c < 0 || r < 0 || c >= deck.cols || r >= deck.rows ? null : at(c, r);
  }
  private off(s: Side, to: number) {
    const m = this.men[s];
    m.from = m.cell;
    m.cell = to;
    m.pace = this.unknown(to, s) ? deck.fresh : deck.hop;
    this.act(m, "hop");
    this.cue("hop", { side: s, x: to });
  }
  private land(s: Side) {
    const m = this.men[s],
      foe = other(s);
    if (this.hidden[foe].has(m.cell)) {
      const trap = m.cell;
      this.spend(trap, foe, "blown");
      this.cue("blast", { side: s, x: trap });
      m.from = trap;
      m.cell = at(this.goal(foe), 2);
      // Their start may be occupied by a rival about to win: stand beside it.
      if (m.cell === this.men[foe].cell) m.cell = at(this.goal(foe), 1);
      this.trod[s].add(m.cell);
      this.act(m, "blown");
      m.face = s ? -1 : 1;
      m.dx = m.face;
      m.dy = 0;
      return this.stop(0.07);
    }
    const fresh = !this.trod[s].has(m.cell);
    this.trod[s].add(m.cell);
    // Keep the aim pointing in-bounds after landing on an edge plank.
    if (this.next(m, 1) === null) {
      m.dx = s ? -1 : 1;
      m.dy = 0;
      m.face = m.dx;
    }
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
  private thumb = new Thumb(() => mix(0.18, 0.11, this.skill) * (0.85 + this.random() * 0.4));
  private spots: number[] = [];
  private round = 0;
  private wait = 0;
  private risk: number[] = [];
  private seenMarks = -1;
  /** How much of the last crossing the other pirate spent in each row. */
  private habit: number[] = [];
  private steps = -1;
  private lastActId = -1;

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
      this.lastActId = -1;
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
      if (r === 2) v += mix(1.4, 0.7, sly);
      // People walk where they walked before.
      v += (this.habit[r] ?? 0) * mix(0.2, 1.2, this.skill);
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
    const cur = bout.cursor[side],
      dx = colOf(next) - colOf(cur),
      dy = rowOf(next) - rowOf(cur);
    [this.pad.x, this.pad.y] = this.thumb.push(dx, dy, dt);
    if (!dx && !dy && !this.pad.a) {
      this.tap("a", 0.05);
      this.wait = 0.18 + this.random() * 0.24;
    }
  }

  private cross() {
    const { bout, side, me } = this;
    if (me.act !== "free" || this.pad.a || this.pad.b || this.busy) return;
    const foe = other(side),
      marks = bout.trod[side].size + bout.sound[side].size * 100 + bout.spent[foe].size * 10000;
    if (marks !== this.seenMarks) {
      this.seenMarks = marks;
      this.guess();
      // Reading a new clue takes human reaction time (longer when numbers leave doubt).
      const here = bout.reading(me.cell, side),
        hard = around(me.cell).some((c) => this.risk[c] > 0.08 && this.risk[c] < 0.95);
      if (here > 0 || hard) {
        this.wait = Math.max(this.wait, this.reaction() * (hard ? mix(1.5, 1.0, this.skill) : 1.0));
      } else {
        this.wait = Math.max(this.wait, mix(0.24, 0.06, this.skill));
      }
    } else if (me.id !== this.lastActId) {
      // Stepping along already-safe planks still takes a beat between taps.
      this.wait = Math.max(this.wait, mix(0.24, 0.05, this.skill));
    }
    this.lastActId = me.id;
    if (this.wait > 0) return;
    const step = this.route();
    if (step === null) return;
    const dx = Math.sign(colOf(step) - colOf(me.cell)),
      dy = Math.sign(rowOf(step) - rowOf(me.cell));
    // Turn visibly toward a new direction before committing to step or test.
    if (me.dx !== dx || me.dy !== dy) {
      this.pad.x = dx;
      this.pad.y = dy;
      this.wait = mix(0.14, 0.05, this.skill);
      return;
    }
    const p = this.risk[step],
      wantsTest = p > mix(0.45, 0.32, this.skill) && bout.unknown(step, side) && this.knows(0.28, 0.96);
    this.pad.x = dx;
    this.pad.y = dy;
    this.tap(wantsTest ? "b" : "a", 0.05);
  }
  /** Chance of one of their traps on each plank, from the numbers this side can see. */
  private guess() {
    const { bout, side } = this,
      foe = other(side),
      left = trapsIn(bout.round) - bout.spent[foe].size,
      open: number[] = [];
    for (let c = 0; c < deck.cols * deck.rows; c++) if (bout.unknown(c, side)) open.push(c);
    this.risk = new Array(deck.cols * deck.rows).fill(0);
    const base = open.length ? left / open.length : 0;
    for (const c of open) this.risk[c] = base;
    if (left <= 0 || !open.length) return;
    const openSet = new Set(open);
    // Some numbers are missed by a rookie; a rival reads most and a captain reads nearly all.
    const readRate = clamp(0.24 + 0.75 * Math.sqrt(this.skill), 0.24, 0.99);
    const clues = [...bout.trod[side]]
      .filter(() => this.chance(readRate))
      .map((c) => ({ near: around(c).filter((q) => openSet.has(q)), n: bout.reading(c, side) }))
      .filter((cl) => cl.near.length > 0);
    const odds = new Map(open.map((c) => [c, base]));
    // First lock in certain 0s and certain 1s (exact Minesweeper deductions) for skilled minds.
    const exact = this.knows(0.08, 0.98);
    if (exact) {
      const safe = new Set<number>(),
        mine = new Set<number>();
      for (let pass = 0; pass < 6; pass++) {
        let changed = false;
        for (const { near, n } of clues) {
          let mines = 0;
          const rest: number[] = [];
          for (const c of near) {
            if (mine.has(c)) mines++;
            else if (!safe.has(c)) rest.push(c);
          }
          if (!rest.length) continue;
          if (n <= mines) {
            for (const c of rest) { safe.add(c); odds.set(c, 0); changed = true; }
          } else if (n - mines >= rest.length) {
            for (const c of rest) { mine.add(c); odds.set(c, 1); changed = true; }
          }
        }
        if (!changed) break;
      }
      for (const c of safe) odds.set(c, 0);
      for (const c of mine) odds.set(c, 1);
    }
    // Share remaining clue counts among uncertain planks.
    for (let pass = 0; pass < 12; pass++) for (const { near, n } of clues) {
      if (n === 0) { for (const c of near) odds.set(c, 0); continue; }
      if (n >= near.length) { for (const c of near) odds.set(c, 1); continue; }
      let sum = 0;
      for (const c of near) sum += odds.get(c)!;
      if (sum <= 0) continue;
      for (const c of near) odds.set(c, clamp((odds.get(c)! * n) / sum, 0, 1));
    }
    for (const [c, p] of odds) this.risk[c] = p;
    for (const c of open) this.risk[c] = clamp(this.risk[c] + (this.random() - 0.5) * mix(0.38, 0.01, this.skill), 0, 1);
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
    const fear = mix(0.65, 1.05, this.skill) * mix(1.2, 0.8, this.temper.bold),
      fwd = side ? -1 : 1,
      dirs: readonly [number, number][] = [[fwd, 0], [0, 1], [0, -1], [-fwd, 0]],
      testCut = mix(0.45, 0.32, this.skill);
    while (open.size) {
      let cell = -1;
      for (const c of open) if (cell < 0 || cost[c] < cost[cell]) cell = c;
      open.delete(cell);
      if (colOf(cell) === bout.goal(side)) {
        while (prev[cell] !== me.cell && prev[cell] >= 0) cell = prev[cell];
        return cell;
      }
      for (const [dx, dy] of dirs) {
        const c = colOf(cell) + dx,
          r = rowOf(cell) + dy;
        if (c < 0 || r < 0 || c >= deck.cols || r >= deck.rows) continue;
        const to = at(c, r);
        if (to === foe) continue;
        const done = Math.abs(c - bout.goal(other(side))),
          p = this.risk[to],
          unknown = bout.unknown(to, side),
          // A risky plank costs either a slow tap-test + quick step, or the expected cost of a blast.
          stepPay = unknown ? deck.fresh + p * (deck.stun + done * deck.hop * 1.3 + 0.6) * fear : deck.hop,
          testPay = unknown && p > testCut ? bout.testTime(side) + deck.hop + 0.12 : Infinity,
          pay = cost[cell] + Math.min(stepPay, testPay);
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
