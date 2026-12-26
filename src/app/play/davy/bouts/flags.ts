import { Bout, BoutOptions, Side, clamp, mix, other, sat } from "../core/bout";
import { Mind, Temper } from "../core/mind";
import { Nudge, Thumb } from "./nudge";

/** Seconds and sizes for Four Flags. */
export const rack = {
  cols: 7,
  rows: 5,
  goal: 2,
  /** Move clock: starts long, loses a slice every turn you take. */
  clock: 7,
  shrink: 0.5,
  least: 3,
  /** From here on three in a line scores. */
  sudden: 70,
  fall: 0.46,
  show: 0.8,
  settle: 0.4,
  knock: 0.5,
  charge: 4,
  slip: 0.7,
  /** Nobody wants to win: the leader takes it. */
  close: 150,
};

export type Flag = { id: number; side: Side };
export type Phase = "aim" | "fall" | "show" | "settle" | "knock" | "slip" | "over";
export type Spot = readonly [col: number, row: number];
export type Line = { side: Side; spots: Spot[] };

const ways = [[1, 0], [0, 1], [1, 1], [1, -1]] as const;

/** Every unbroken run of at least `need`, for both sides. */
export function findLines(at: (col: number, row: number) => number, need: number): Line[] {
  const found: Line[] = [];
  for (let c = 0; c < rack.cols; c++) for (let r = 0; r < rack.rows; r++) {
    const who = at(c, r);
    if (who < 0) continue;
    for (const [dc, dr] of ways) {
      if (at(c - dc, r - dr) === who) continue;
      let n = 1;
      while (at(c + dc * n, r + dr * n) === who) n++;
      if (n >= need) found.push({ side: who as Side, spots: Array.from({ length: n }, (_, i) => [c + dc * i, r + dr * i] as const) });
    }
  }
  return found;
}

/**
 * Connect four with teeth: a finished line scores and bursts out of the rack, so whatever
 * stood on it falls. That fall can finish another line, for either side.
 */
export class Flags extends Bout {
  /** Each column from the ground up. */
  columns: Flag[][] = Array.from({ length: rack.cols }, () => []);
  cursor: [number, number] = [3, 3];
  turn: Side;
  turns = 0;
  taken: [number, number] = [0, 0];
  phase: Phase = "aim";
  t = 0;
  left = rack.clock;
  /** Whoever drops first has to wait for their knock: that pays for the head start. */
  knocks: [number, number] = [1, 1];
  readonly opener: Side;
  lines: Line[] = [];
  chain = 0;
  landed: Spot | null = null;
  private ids = 0;
  /** Flags that dropped or fell since the last look for lines. */
  private moved = new Set<number>();
  private nudge = [new Nudge(), new Nudge()];

  constructor(options: BoutOptions) {
    super(options);
    this.turn = this.random() < 0.5 ? 0 : 1;
    this.opener = this.turn;
    this.knocks[this.turn] = 0;
  }
  at = (col: number, row: number) => this.columns[col]?.[row]?.side ?? -1;
  get need() {
    return this.time >= rack.sudden ? 3 : 4;
  }
  /** A cooler head gets a slightly longer clock. */
  limit(side: Side) {
    return Math.max(rack.least, rack.clock - rack.shrink * this.taken[side]) * (1 + 0.12 * this.edge[side]);
  }
  private go(phase: Phase) {
    this.phase = phase;
    this.t = 0;
  }

  protected tick(dt: number) {
    this.t += dt;
    if (!this.live || this.phase === "over") return;
    for (const s of [0, 1] as const) {
      const step = this.nudge[s].read(this.pads[s].x, 0, dt);
      const to = step ? clamp(this.cursor[s] + step[0], 0, rack.cols - 1) : this.cursor[s];
      if (to !== this.cursor[s]) {
        this.cursor[s] = to;
        if (this.turn === s) this.cue("tick", { side: s, x: to });
      }
    }
    if (this.phase === "aim") this.aim(dt);
    else if (this.phase === "fall" && this.t >= rack.fall) this.resolve();
    else if (this.phase === "knock" && this.t >= rack.knock) this.resolve();
    else if (this.phase === "slip" && this.t >= rack.slip) this.pass();
    else if (this.phase === "show" && this.t >= rack.show) this.burst();
    else if (this.phase === "settle" && this.t >= rack.settle) this.resolve();
  }

  private aim(dt: number) {
    const s = this.turn,
      col = this.cursor[s];
    const before = Math.ceil(this.left);
    this.left -= dt;
    if (this.left < 3 && Math.ceil(this.left) !== before && this.left > 0) this.cue("hurry", { side: s });
    if (this.pressed(s, "b", 0.2)) {
      if (this.knocks[s] && this.columns[col].length) return this.knock(s, col);
      this.cue("no", { side: s, x: col });
    }
    if (this.pressed(s, "a", 0.2)) {
      if (this.columns[col].length < rack.rows) return this.drop(s, col);
      this.cue("no", { side: s, x: col });
    }
    // Out of time: the flag slips and the turn is gone.
    if (this.left <= 0) {
      this.cue("late", { side: s, x: col });
      this.taken[s]++;
      this.landed = null;
      this.go("slip");
    }
  }
  private drop(s: Side, col: number) {
    const row = this.columns[col].length;
    this.columns[col].push({ id: ++this.ids, side: s });
    this.moved.add(this.ids);
    this.landed = [col, row];
    this.chain = 0;
    this.taken[s]++;
    this.cue("drop", { side: s, x: col, y: row, power: 1 - row / rack.rows });
    this.go("fall");
  }
  private knock(s: Side, col: number) {
    this.knocks[s]--;
    const [out] = this.columns[col].splice(0, 1);
    for (const f of this.columns[col]) this.moved.add(f.id);
    this.landed = null;
    this.chain = 0;
    this.taken[s]++;
    this.cue("knock", { side: s, x: col, power: out.side });
    this.stop(0.05);
    this.go("knock");
  }
  private resolve() {
    // Once three is enough, old threes do not count by surprise: only one through a flag that just moved.
    this.lines = findLines(this.at, this.need).filter((l) => l.spots.length >= 4 || l.spots.some(([c, r]) => this.moved.has(this.columns[c][r].id)));
    this.moved.clear();
    if (this.lines.length) {
      this.chain++;
      this.cue("line", { side: this.lines[0].side, power: sat(this.lines.length / 3 + this.chain / 4), x: this.lines.length });
      this.stop(0.08);
      return this.go("show");
    }
    // A packed rack loses its bottom row, and the pile comes down.
    if (this.columns.every((c) => c.length >= rack.rows)) {
      for (const c of this.columns) c.shift();
      this.cue("floor");
      return this.go("settle");
    }
    this.pass();
  }
  private burst() {
    const gone = new Set<Flag>();
    for (const l of this.lines) for (const [c, r] of l.spots) gone.add(this.columns[c][r]);
    this.columns = this.columns.map((c) => {
      const from = c.findIndex((f) => gone.has(f));
      if (from >= 0) for (const f of c.slice(from)) this.moved.add(f.id);
      return c.filter((f) => !gone.has(f));
    });
    // The one who moved is counted first, so a shared burst can never end level.
    for (const s of [this.turn, other(this.turn)]) {
      const won = this.lines.filter((l) => l.side === s).length;
      if (!won || this.verdict) continue;
      this.score[s] = Math.min(rack.goal, this.score[s] + won);
      // Falling behind hands you your knock back.
      if (!this.knocks[other(s)]) this.knocks[other(s)] = 1;
      this.cue("score", { side: s, x: this.lines.find((l) => l.side === s)!.spots[1][0], power: this.chain });
      if (this.score[s] >= rack.goal) this.end(s, won > 1 ? "Two lines in one drop." : this.chain > 1 ? "A falling flag finished it." : "Four in a line.");
    }
    this.lines = [];
    this.go(this.verdict ? "over" : "settle");
  }
  /** 0 to 1: how close this side's knock is to being ready. */
  ready(side: Side) {
    return this.knocks[side] || (side === this.opener ? Math.min(1, this.taken[side] / rack.charge) % 1 : 0);
  }
  private pass() {
    if (this.turn === this.opener && this.taken[this.turn] === rack.charge && !this.knocks[this.turn]) this.knocks[this.turn] = 1;
    if (this.time > rack.close) {
      const flags = [0, 1].map((s) => this.columns.flat().filter((f) => f.side === s).length),
        lead = this.score[0] - this.score[1] || flags[0] - flags[1] || (this.turn ? 1 : -1);
      this.end(lead > 0 ? 0 : 1, "Time called. The fuller rack takes it.");
      return this.go("over");
    }
    this.turn = other(this.turn);
    this.turns++;
    this.landed = null;
    this.left = this.limit(this.turn);
    this.cue("turn", { side: this.turn });
    this.go("aim");
  }
}

type Move = { col: number; knock: boolean };

/** Plays the board as a person does: a few likely columns, a few moves deep, and the odd diagonal missed. */
export class FlagsMind extends Mind<Flags> {
  private target = 3;
  private thumb = new Thumb(() => mix(0.17, 0.12, this.skill) * (0.85 + this.random() * 0.4));
  private blind: boolean[] = [];

  constructor(bout: Flags, side: Side, skill: number, temper: Temper, seed: string) {
    super(bout, side, skill, temper, seed);
  }

  protected plan(dt: number) {
    const { bout } = this;
    if (bout.phase !== "aim" || bout.turn !== this.side) {
      this.pad.x = 0;
      if (bout.phase === "aim" && this.notice("idle", bout.turns)) this.target = clamp(Math.round(3 + (this.random() - 0.5) * 3), 0, 6);
      if (bout.turn !== this.side && bout.phase === "aim") this.pad.x = this.thumb.push(this.target - bout.cursor[this.side], 0, dt)[0] * (this.chance(0.5) ? 1 : 0);
      return;
    }
    if (this.notice("turn", bout.turns)) this.decide();
    this.pad.x = this.thumb.push(this.target - bout.cursor[this.side], 0, dt)[0];
  }
  private decide() {
    const ranked = this.rank(),
      best = ranked[0],
      rest = ranked.find((m) => m.col !== best.col);
    // Close calls take longer, and the hand drifts over the other idea first.
    const close = rest ? sat(1 - (best.value - rest.value) / 14) : 0,
      think = 0.45 + 0.35 * close + this.random() * 0.35;
    if (rest && this.chance(0.25 + 0.55 * close)) {
      this.target = rest.col;
      this.after(think * 0.6, () => (this.target = best.col));
    } else this.after(0.18, () => (this.target = best.col));
    const act = () => {
      if (this.bout.phase !== "aim" || this.bout.turn !== this.side) return;
      if (this.bout.cursor[this.side] !== best.col) return this.after(0.05, act);
      this.after(0.07, () => {
        if (this.bout.phase === "aim" && this.bout.turn === this.side) this.tap(best.knock ? "b" : "a");
      });
    };
    this.after(think, act);
  }
  private rank() {
    const { bout, side, skill } = this,
      foe = other(side),
      board = new Board(bout.columns.map((c) => c.map((f) => f.side)));
    // Sight climbs sharply from Rookie to Rival, then sharpens into Captain.
    const sharp = 1 - (1 - sat(skill)) ** 1.15;
    // One glance per turn: a column overlooked now stays overlooked until the next look.
    this.blind = Array.from({ length: rack.cols }, () => !this.chance(mix(0.24, 0.99, sharp)));
    const moves: Move[] = [];
    for (let col = 0; col < rack.cols; col++) {
      if (board.tall[col] < rack.rows) moves.push({ col, knock: false });
      if (bout.knocks[side] && board.tall[col] > 1 && this.chance(mix(0.2, 1, sharp))) moves.push({ col, knock: true });
    }
    const depth = skill < 0.3 ? 1 : skill < 0.75 ? 2 : 3,
      noise = mix(17, 1.0, sharp);
    return moves
      .map((m) => {
        const next = board.copy(),
          points = next.play(m, side, bout.need);
        // A rookie sometimes does not see their own line waiting either.
        const seen = points[side] && !this.chance(mix(0.52, 1, sharp)) ? 0 : 1;
        let value = (points[side] * seen - points[foe]) * 120;
        if (seen && bout.score[side] + points[side] >= rack.goal) value += 5000;
        else value -= later * this.reply(next, foe, depth, -1e9, 1e9, true);
        return { ...m, value: value + (this.random() - 0.5) * 2 * noise - (m.knock ? 16 : 0) };
      })
      .sort((a, b) => b.value - a.value);
  }
  /** Best the mover can get from here, in the mover's eyes. */
  private reply(board: Board, who: Side, depth: number, low: number, high: number, first = false): number {
    if (!depth) return this.weigh(board, who);
    const { need, score } = this.bout;
    let best = -1e9;
    for (const col of order) {
      if (board.tall[col] >= rack.rows) continue;
      board.push(col, who);
      let value: number;
      if (board.made(col, need)) {
        board.pop(col);
        if (first && this.blind[col]) continue;
        const next = board.copy(),
          points = next.play({ col, knock: false }, who, need),
          got = (points[who] - points[other(who)]) * 120;
        value = got + (score[who] + points[who] >= rack.goal ? 3000 : -later * this.reply(next, other(who), depth - 1, (got - high) / later, (got - low) / later));
      } else {
        value = -later * this.reply(board, other(who), depth - 1, -high / later, -low / later);
        board.pop(col);
      }
      if (value > best) best = value;
      if (best > low) low = best;
      if (low >= high) break;
    }
    return best < -1e8 ? this.weigh(board, who) : best;
  }
  private weigh({ at }: Board, who: Side) {
    let mine = 0,
      theirs = 0;
    for (let w = 0; w < windows.length; w += 4) {
      const a = tally[at[windows[w]] + 1] + tally[at[windows[w + 1]] + 1] + tally[at[windows[w + 2]] + 1] + tally[at[windows[w + 3]] + 1];
      // `a` packs both counts: ones for side 0, tens for side 1.
      if (!a) continue;
      const left = a % 10,
        right = (a - left) / 10;
      if (left && right) continue;
      if ((who ? right : left) > 0) mine += worth[left + right];
      else theirs += worth[left + right];
    }
    const press = 0.85 + 0.3 * this.temper.bold,
      care = 0.85 + 0.3 * this.temper.patient;
    return who === this.side ? mine * press - theirs * care : mine * care - theirs * press;
  }
}
/** A line now is worth more than a line promised: people take what is in front of them. */
const later = 0.8;
const order = [3, 2, 4, 1, 5, 0, 6];
const worth = [0, 0.6, 3, 9, 20];
const tally = [0, 1, 10];
/** Every four-in-a-line on the rack, as flat cell indices, four at a time. */
const windows: number[] = [];
for (let c = 0; c < rack.cols; c++) for (let r = 0; r < rack.rows; r++) for (const [dc, dr] of ways) {
  const w = [0, 1, 2, 3].map((i) => [c + dc * i, r + dr * i]);
  if (w.every(([x, y]) => x < rack.cols && y >= 0 && y < rack.rows)) windows.push(...w.map(([x, y]) => x * rack.rows + y));
}

/** A flat copy of the rack for thinking ahead: -1 empty, otherwise the side. */
export class Board {
  at = new Int8Array(rack.cols * rack.rows).fill(-1);
  tall = new Int8Array(rack.cols);
  constructor(columns: number[][] = []) {
    columns.forEach((c, i) => c.forEach((v) => this.push(i, v)));
  }
  copy() {
    const b = new Board();
    b.at.set(this.at);
    b.tall.set(this.tall);
    return b;
  }
  push(col: number, who: number) {
    this.at[col * rack.rows + this.tall[col]++] = who;
  }
  pop(col: number) {
    this.at[col * rack.rows + --this.tall[col]] = -1;
  }
  get = (c: number, r: number) => (c < 0 || r < 0 || c >= rack.cols || r >= rack.rows ? -1 : this.at[c * rack.rows + r]);
  /** Did the top flag of this column finish a line? */
  made(col: number, need: number) {
    const row = this.tall[col] - 1,
      who = this.get(col, row);
    for (const [dc, dr] of ways) {
      let n = 1;
      for (let i = 1; this.get(col + dc * i, row + dr * i) === who; i++) n++;
      for (let i = 1; this.get(col - dc * i, row - dr * i) === who; i++) n++;
      if (n >= need) return true;
    }
    return false;
  }
  /** Plays a move and every fall that follows from it. Returns the lines each side made. */
  play(move: Move, who: Side, need: number) {
    const points: [number, number] = [0, 0];
    if (move.knock) this.keep(move.col, (r) => r > 0);
    else {
      this.push(move.col, who);
      if (!this.made(move.col, need)) return points;
    }
    for (let guard = 0; guard < 8; guard++) {
      const lines = findLines(this.get, need);
      if (!lines.length) break;
      const gone = new Set<number>();
      for (const l of lines) {
        points[l.side]++;
        for (const [c, r] of l.spots) gone.add(c * rack.rows + r);
      }
      for (let c = 0; c < rack.cols; c++) this.keep(c, (r) => !gone.has(c * rack.rows + r));
    }
    return points;
  }
  private keep(col: number, stays: (row: number) => boolean) {
    const base = col * rack.rows;
    let to = 0;
    for (let r = 0; r < this.tall[col]; r++) if (stays(r)) this.at[base + to++] = this.at[base + r];
    for (let r = to; r < this.tall[col]; r++) this.at[base + r] = -1;
    this.tall[col] = to;
  }
}
