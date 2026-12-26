import { Bout, BoutOptions, Side, clamp, mix, other, sat } from "../core/bout";
import { Mind } from "../core/mind";

export const sand = {
  cols: 9,
  rows: 6,
  /** Size of one patch of sand on screen. Depth is squashed, so it is wider than tall. */
  cw: 74,
  ch: 50,
  wins: 3,
  speed: 285,
  dig: 0.75,
  haul: 1.05,
  /** B with the shovel in the sand: heels in for this long. A shove bounces off, but the work starts over. */
  brace: 0.42,
  /** The shoulder drops for `wind` seconds before it goes, and the line is fixed by then. */
  shove: { wind: 0.35, lunge: 0.16, reach: 74, push: 105, stun: 0.75, miss: 0.42, rest: 2.6 },
  /** A chest nobody finds gives itself away. */
  help: 13,
  helpEvery: 3,
  /** After this the next chest settles it if it breaks a tie. */
  bell: 75,
  tide: 1.5,
  prize: 1.2,
};
export const squash = sand.ch / sand.cw;
export type Heat = 0 | 1 | 2 | 3;
export type Act = "free" | "dig" | "haul" | "brace" | "shove" | "miss" | "stun" | "win";
export type Digger = { x: number; y: number; fx: number; fy: number; act: Act; t: number; cell: number; rest: number; hit: boolean; vx: number; vy: number; id: number; moving: boolean };

export const cellAt = (x: number, y: number) =>
  clamp(Math.floor(y / sand.ch), 0, sand.rows - 1) * sand.cols + clamp(Math.floor(x / sand.cw + sand.cols / 2), 0, sand.cols - 1);
export const middle = (cell: number) => ({ x: ((cell % sand.cols) - (sand.cols - 1) / 2) * sand.cw, y: (Math.floor(cell / sand.cols) + 0.5) * sand.ch });
const king = (a: number, b: number) =>
  Math.max(Math.abs((a % sand.cols) - (b % sand.cols)), Math.abs(Math.floor(a / sand.cols) - Math.floor(b / sand.cols)));
/** 3 is the chest, 2 is right beside it, 1 is two away, 0 is further. */
export const heatOf = (cell: number, chest: number): Heat => ([3, 2, 1][king(cell, chest)] ?? 0) as Heat;

/**
 * One chest, one beach, two shovels. Every hole tells both of you whether it is cold, warm
 * or hot, so digging is also talking. Finding the chest is not having it: it still has to be hauled out.
 */
export class Dig extends Bout {
  men: [Digger, Digger] = [this.man(0), this.man(1)];
  /** Hidden from everyone until it is found. */
  buried = 0;
  /** What both sides can see: cell to heat. */
  holes = new Map<number, Heat>();
  /** Set once somebody has opened the right patch. */
  chest: number | null = null;
  round = 0;
  phase: "tide" | "hunt" | "prize" | "over" = "tide";
  t = 0;
  taker: Side | null = null;
  private helped = 0;

  constructor(options: BoutOptions) {
    super(options);
    this.bury();
  }
  private man(side: Side): Digger {
    return { x: (side ? 1 : -1) * sand.cw * 3, y: sand.ch * 3, fx: side ? -1 : 1, fy: 0, act: "free", t: 0, cell: 0, rest: 0, hit: false, vx: 0, vy: 0, id: 0, moving: false };
  }
  private bury() {
    this.round++;
    this.holes.clear();
    this.chest = null;
    this.helped = 0;
    // Never closer to one of them than to the other by much: nobody should win it by standing still.
    const [a, b] = this.men;
    for (let i = 0; i < 40; i++) {
      this.buried = Math.floor(this.random() * sand.cols * sand.rows);
      const c = middle(this.buried);
      const da = Math.hypot(c.x - a.x, (c.y - a.y) / squash),
        db = Math.hypot(c.x - b.x, (c.y - b.y) / squash);
      if (Math.abs(da - db) < 190 && Math.min(da, db) > 90) break;
    }
    this.phase = "tide";
    this.t = 0;
    this.cue("tide");
  }
  digTime(side: Side) {
    return sand.dig * (1 - 0.12 * this.edge[side]);
  }
  private set(m: Digger, act: Act) {
    m.act = act;
    m.t = 0;
    m.id++;
    m.moving = false;
  }

  protected tick(dt: number) {
    this.t += dt;
    if (!this.live || this.phase === "over") return;
    for (const s of [0, 1] as const) this.move(s, dt);
    this.apart();
    if (this.phase === "tide" && this.t >= sand.tide * (this.round === 1 ? 0.2 : 1)) {
      this.phase = "hunt";
      this.t = 0;
      this.cue("hunt");
    }
    if (this.phase === "hunt") {
      // Too long without a find and a gull scratches up a clue.
      if (this.chest === null && this.t > sand.help + this.helped * sand.helpEvery) {
        this.helped++;
        const near = Array.from({ length: sand.cols * sand.rows }, (_, c) => c).filter((c) => !this.holes.has(c) && king(c, this.buried) === (this.helped > 1 ? 1 : 2));
        if (near.length) this.open(near[Math.floor(this.random() * near.length)], null);
      }
    }
    if (this.phase === "prize" && this.t >= sand.prize) {
      if (this.verdict) this.phase = "over";
      else {
        for (const m of this.men) if (m.act === "win") this.set(m, "free");
        this.bury();
      }
    }
  }

  private move(s: Side, dt: number) {
    const m = this.men[s],
      pad = this.pads[s];
    m.t += dt;
    m.rest = Math.max(0, m.rest - dt);
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    const drag = Math.exp(-9 * dt);
    m.vx *= drag;
    m.vy *= drag;
    switch (m.act) {
      case "free": {
        const n = Math.hypot(pad.x, pad.y);
        m.moving = n > 0.25;
        if (m.moving) {
          const k = Math.min(1, n) / n;
          m.x += pad.x * k * sand.speed * dt;
          m.y += pad.y * k * sand.speed * squash * dt;
          m.fx = pad.x / n;
          m.fy = pad.y / n;
        }
        if (this.phase !== "hunt") break;
        if (this.pressed(s, "b") && !m.rest) {
          this.set(m, "shove");
          m.rest = sand.shove.rest;
          m.hit = false;
          this.cue("shove", { side: s, x: m.x, y: m.y });
        } else if (this.waiting(s, "a", 0.15)) {
          const cell = cellAt(m.x, m.y),
            heat = this.holes.get(cell);
          if (heat === undefined || heat === 3) {
            this.pressed(s, "a", 0.15);
            m.cell = cell;
            this.set(m, heat === 3 ? "haul" : "dig");
            this.cue(heat === 3 ? "haul" : "dig", { side: s, x: m.x, y: m.y });
          } else if (this.pressed(s, "a", 0.03)) this.cue("no", { side: s });
        }
        break;
      }
      case "dig":
        // Somebody else opened this patch first: straighten up and use what they found.
        if (this.dugIn(s)) break;
        if (this.holes.has(m.cell)) this.set(m, "free");
        else if (m.t >= this.digTime(s)) {
          this.set(m, "free");
          this.open(m.cell, s);
          if (this.chest === m.cell) this.set(m, "haul");
        }
        break;
      case "haul":
        if (this.dugIn(s)) break;
        if (this.phase !== "hunt") this.set(m, "free");
        else if (m.t >= sand.haul) this.take(s);
        break;
      case "shove": {
        const going = m.t - sand.shove.wind;
        if (going < 0) break;
        const k = 400 * (1 - going / 0.3);
        m.x += m.fx * k * dt;
        m.y += m.fy * k * squash * dt;
        const o = this.men[other(s)],
          dx = o.x - m.x,
          dy = (o.y - m.y) / squash,
          far = Math.hypot(dx, dy);
        if (!m.hit && far < sand.shove.reach && dx * m.fx + dy * m.fy > far * 0.2 && o.act !== "stun") {
          m.hit = true;
          const n = far || 1;
          if (o.act === "brace") {
            this.set(m, "stun");
            m.vx = (-dx / n) * sand.shove.push * 6;
            m.vy = (-dy / n) * sand.shove.push * 6 * squash;
            this.set(o, "free");
            this.cue("bounce", { side: s, x: (m.x + o.x) / 2, y: (m.y + o.y) / 2 });
            this.stop(0.07);
            break;
          }
          const lost = o.act === "dig" || o.act === "haul";
          this.set(o, "stun");
          o.vx = (dx / n) * sand.shove.push * 9;
          o.vy = (dy / n) * sand.shove.push * 9 * squash;
          this.cue("hit", { side: other(s), x: (m.x + o.x) / 2, y: (m.y + o.y) / 2, power: lost ? 1 : 0.4 });
          this.stop(lost ? 0.08 : 0.05);
        }
        if (going >= sand.shove.lunge) this.set(m, m.hit ? "free" : "miss");
        break;
      }
      case "brace": if (m.t >= sand.brace) this.set(m, "free"); break;
      case "miss": if (m.t >= sand.shove.miss) this.set(m, "free"); break;
      case "stun": if (m.t >= sand.shove.stun) this.set(m, "free"); break;
    }
    m.x = clamp(m.x, -sand.cols * sand.cw * 0.5 + 12, sand.cols * sand.cw * 0.5 - 12);
    m.y = clamp(m.y, 10, sand.rows * sand.ch - 6);
  }
  private dugIn(s: Side) {
    if (!this.pressed(s, "b", 0.05)) return false;
    this.set(this.men[s], "brace");
    this.cue("brace", { side: s, x: this.men[s].x, y: this.men[s].y });
    return true;
  }
  private apart() {
    const [a, b] = this.men,
      dx = b.x - a.x || 0.1,
      dy = (b.y - a.y) / squash,
      far = Math.hypot(dx, dy);
    if (far >= 40) return;
    const push = (40 - far) / 2 / far;
    a.x -= dx * push;
    b.x += dx * push;
    a.y -= dy * push * squash;
    b.y += dy * push * squash;
  }
  private open(cell: number, by: Side | null) {
    const heat = heatOf(cell, this.buried);
    this.holes.set(cell, heat);
    const at = middle(cell);
    if (heat === 3) {
      this.chest = cell;
      this.cue("found", { side: by ?? undefined, x: at.x, y: at.y });
      this.stop(0.06);
    } else this.cue("hole", { side: by ?? undefined, x: at.x, y: at.y, power: heat / 2, text: by === null ? "gull" : undefined });
  }
  private take(s: Side) {
    this.score[s]++;
    this.taker = s;
    this.set(this.men[s], "win");
    this.phase = "prize";
    this.t = 0;
    const at = middle(this.chest!);
    this.cue("take", { side: s, x: at.x, y: at.y });
    this.stop(0.09);
    const late = this.time > sand.bell && this.score[s] > this.score[other(s)];
    if (this.score[s] >= sand.wins || late) this.end(s, late ? "Ahead when the tide came in." : "Three chests in the boat.");
  }
}

/** Reads the same holes you do, a beat later, and works out where the chest can still be. */
export class DigMind extends Mind<Dig> {
  /** Holes this pirate has taken in so far. */
  private read = new Map<number, Heat>();
  private queued = new Set<number>();
  private goal: number | null = null;
  private round = 0;
  private pause = 0;

  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  protected plan(dt: number) {
    const { bout, me, foe } = this;
    if (bout.round !== this.round) {
      this.round = bout.round;
      this.read.clear();
      this.queued.clear();
      this.goal = null;
      this.pause = 0.1 + this.random() * 0.4;
      this.forget();
      this.pad = { x: 0, y: 0, a: false, b: false };
    }
    if (bout.phase !== "hunt") {
      this.pad.x = this.pad.y = 0;
      return;
    }
    for (const [cell, heat] of bout.holes) if (!this.queued.has(cell)) {
      this.queued.add(cell);
      const round = this.round;
      // A hole you dug yourself is read at once; theirs has to be noticed.
      this.after(cell === me.cell ? 0.2 : this.reaction() + mix(0.4, 0.16, this.skill), () => {
        if (round !== this.round || (cell !== me.cell && heat < 3 && !this.knows(0.75, 1))) return;
        this.read.set(cell, heat);
        if (this.goal === null || !this.possible(this.goal) || heat === 3) this.goal = null;
      });
    }
    this.pause -= dt;
    // A shoulder drops beside a busy shovel: heels in.
    if (foe.act === "shove" && (me.act === "dig" || me.act === "haul") && this.notice("shove", foe.id) && Math.hypot(foe.x - me.x, (foe.y - me.y) / squash) < sand.shove.reach + 50 && this.knows(0.35, 0.85))
      this.after(this.reaction(), () => {
        if ((this.me.act === "dig" || this.me.act === "haul") && this.foe.act === "shove") this.tap("b", 0.06);
      });
    if (me.act !== "free") {
      this.pad.x = this.pad.y = 0;
      return;
    }
    this.fight();
    if (this.pause > 0) {
      this.pad.x = this.pad.y = 0;
      return;
    }
    const chest = [...this.read].find(([, h]) => h === 3)?.[0];
    if (chest !== undefined) this.goal = chest;
    if (this.goal === null || (this.read.has(this.goal) && this.goal !== chest)) {
      this.goal = this.choose();
      this.pause = mix(0.34, 0.14, this.skill) * (0.5 + this.random());
      return;
    }
    const to = middle(this.goal),
      dx = to.x - me.x,
      dy = (to.y - me.y) / squash,
      far = Math.hypot(dx, dy);
    if (far > 16 && !(cellAt(me.x, me.y) === this.goal && far < 26)) {
      this.pad.x = dx / far;
      this.pad.y = dy / far;
      return;
    }
    this.pad.x = this.pad.y = 0;
    if (chest !== undefined && foe.act === "haul") return;
    if (!this.pad.a) {
      this.tap("a", 0.05);
      this.pause = 0.1;
    }
  }
  private fight() {
    const { bout, me, foe } = this;
    if (me.rest || this.pad.b) return;
    const dx = foe.x - me.x,
      dy = (foe.y - me.y) / squash,
      far = Math.hypot(dx, dy);
    const reach = sand.shove.reach + 28;
    if (far > reach || (foe.act !== "dig" && foe.act !== "haul")) return;
    if (!this.notice("busy", foe.id * 1000 + bout.round)) return;
    const hauling = foe.act === "haul",
      id = foe.id;
    const wants = hauling ? this.knows(0.6, 0.97) : this.chance(mix(0.08, 0.3, this.skill) + 0.35 * this.temper.bold * this.skill) && this.possible(foe.cell);
    if (!wants) return;
    this.after(this.reaction(), () => {
      if (this.foe.id !== id || this.me.act !== "free") return;
      const n = Math.hypot(this.foe.x - this.me.x, (this.foe.y - this.me.y) / squash) || 1;
      this.pad.x = (this.foe.x - this.me.x) / n;
      this.pad.y = (this.foe.y - this.me.y) / squash / n;
      this.pause = 0.06;
      this.after(0.03, () => this.tap("b", 0.06));
    });
  }
  private possible(cell: number) {
    if (this.read.has(cell)) return this.read.get(cell) === 3;
    for (const [h, heat] of this.read) if (heatOf(h, cell) !== heat) return false;
    return true;
  }
  /** Where to dig next: likely spots, close by, that would also tell us something. */
  private choose() {
    const { me, foe, bout } = this,
      all = Array.from({ length: sand.cols * sand.rows }, (_, c) => c).filter((c) => !bout.holes.has(c));
    // A weaker player digs near the warmest hole and does not cross-check it with the others.
    const sharp = this.chance(mix(0.5, 0.82, this.skill));
    let maybe = all.filter((c) => this.possible(c));
    if (!sharp && this.read.size) {
      const hottest = [...this.read].sort((a, b) => b[1] - a[1])[0];
      maybe = all.filter((c) => heatOf(hottest[0], c) === hottest[1]);
    }
    if (!maybe.length) maybe = all;
    let best = maybe[0],
      top = -1e9;
    for (const c of maybe) {
      const at = middle(c),
        walk = Math.hypot(at.x - me.x, (at.y - me.y) / squash) / sand.speed,
        taken = Math.hypot(at.x - foe.x, (at.y - foe.y) / squash) < 40 && foe.act === "dig";
      let split = 0;
      if (sharp && this.skill > 0.3) {
        const n = [0, 0, 0, 0];
        for (const q of maybe) n[heatOf(c, q)]++;
        split = 1 - n.reduce((sum, v) => sum + (v / maybe.length) ** 2, 0);
      }
      const value = split * 2 * sat(this.skill * 1.8) - walk * 1.5 - (taken ? 2 : 0) + this.random() * mix(1, 0.65, this.skill);
      if (value > top) {
        top = value;
        best = c;
      }
    }
    return best;
  }
}
