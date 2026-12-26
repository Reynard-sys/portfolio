import { Bout, BoutOptions, Side, mix, other, sat } from "../core/bout";
import { Mind, Temper } from "../core/mind";
import { Late } from "./late";

export const planks = {
  rounds: 3,
  cols: 7,
  rows: 6,
  /** Seconds to cross one plank, and the pause before a held stick takes the next. */
  step: 0.15,
  /** Seconds a plank carries someone standing still: at the start of a round, and late in it. */
  bear: { fresh: 1.5, late: 0.75, over: 18 },
  /** From lifting a foot off a plank to it dropping. */
  drop: 0.34,
  /** The last instant to jump clear once a plank has gone. */
  grace: 0.13,
  shove: { wind: 0.36, reach: 3, recover: 0.3, cooldown: 0.6, push: 2, stun: 0.34 },
  leap: { air: 0.32, cooldown: 2.6 },
  wave: { first: 6.5, every: 3.1, warn: 1.25, count: 3 },
} as const;

export type Plank = {
  /** Steps it can still take. Iron-bound ones take two. */
  life: number;
  iron: boolean;
  /** Seconds of standing it has had. */
  wear: number;
  /** Counts down once it is doomed. */
  doom: number;
  /** A wave is about to take it. */
  wave: number;
  gone: boolean;
  goneAt: number;
};
export type Act = "stand" | "step" | "wind" | "shove" | "leap" | "pushed" | "slip" | "fall" | "win";
export type Hopper = {
  x: number; y: number;
  fromX: number; fromY: number;
  act: Act;
  t: number;
  id: number;
  /** Way they face. */
  fx: number; fy: number;
  cool: number;
  spring: number;
  stun: number;
};
const hopper = (side: Side): Hopper => {
  const x = side ? planks.cols - 2 : 1, y = side ? 3 : 2;
  return { x, y, fromX: x, fromY: y, act: "stand", t: 0, id: 0, fx: side ? -1 : 1, fy: 0, cool: 0, spring: 0, stun: 0 };
};
export const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export class Planks extends Bout {
  men: [Hopper, Hopper] = [hopper(0), hopper(1)];
  deck: Plank[] = [];
  phase: "fight" | "over" = "fight";
  round = 1;
  since = 0;
  private nextWave: number = planks.wave.first;
  private held: [number, number][] = [[0, 0], [0, 0]];
  private loser: Side = 0;

  constructor(options: BoutOptions) {
    super(options);
    this.lay();
  }
  at(x: number, y: number): Plank | undefined {
    return x < 0 || y < 0 || x >= planks.cols || y >= planks.rows ? undefined : this.deck[y * planks.cols + x];
  }
  floor(x: number, y: number) {
    const p = this.at(x, y);
    return !!p && !p.gone;
  }
  /** How long one plank holds a standing pirate right now. */
  bear(side: Side) {
    const { fresh, late, over } = planks.bear;
    return mix(fresh, late, sat(this.since / over)) * (1 + 0.1 * this.edge[side]);
  }
  private lay() {
    this.deck = Array.from({ length: planks.cols * planks.rows }, () => ({ life: 1, iron: false, wear: 0, doom: 0, wave: 0, gone: false, goneAt: 0 }));
    // Four iron-bound planks, mirrored through the middle so neither end is richer.
    for (let made = 0; made < 2;) {
      const x = Math.floor(this.random() * 3), y = Math.floor(this.random() * planks.rows), a = this.at(x, y)!, b = this.at(planks.cols - 1 - x, planks.rows - 1 - y)!;
      if (a.iron || (x === 1 && y === 2)) continue;
      for (const p of [a, b]) { p.iron = true; p.life = 2; }
      made++;
    }
  }
  private set(m: Hopper, act: Act) {
    m.act = act;
    m.t = 0;
    m.id++;
  }

  protected tick(dt: number) {
    if (!this.live) return;
    this.since += dt;
    for (const p of this.deck) if (!p.gone && p.doom > 0 && (p.doom -= dt) <= 0) this.sink(p);
    if (this.phase === "over") {
      for (const m of this.men) m.t += dt;
      if (this.since > 1.05 && !this.verdict) this.restart();
      return;
    }
    this.sea(dt);
    // Alternate who is served first, so neither side owns the ties.
    const first: Side = Math.round(this.time * 120) % 2 ? 0 : 1;
    this.act(first, dt);
    if (this.phase === "fight") this.act(other(first), dt);
  }
  private sink(p: Plank) {
    p.gone = true;
    p.goneAt = this.time;
    const i = this.deck.indexOf(p);
    this.cue("sink", { x: i % planks.cols, y: Math.floor(i / planks.cols) });
  }
  private sea(dt: number) {
    for (const p of this.deck) if (p.wave > 0 && (p.wave -= dt) <= 0 && !p.gone) this.sink(p);
    this.nextWave -= dt;
    if (this.nextWave > 0) return;
    const late = sat((this.since - 8) / 14);
    this.nextWave = planks.wave.every * mix(1, 0.5, late);
    // Only planks with water on some side can be torn off, from the outside in.
    const loose = this.deck.map((p, i) => ({ p, x: i % planks.cols, y: Math.floor(i / planks.cols) }))
      .filter(({ p, x, y }) => !p.gone && !p.wave && !p.doom && ways.some(([dx, dy]) => !this.at(x + dx, y + dy)));
    if (!loose.length) return;
    const from = loose[Math.floor(this.random() * loose.length)];
    loose.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
    const taken = loose.slice(0, planks.wave.count);
    for (const { p } of taken) p.wave = planks.wave.warn;
    this.cue("wave", { x: from.x, y: from.y });
  }

  private act(side: Side, dt: number) {
    const m = this.men[side], foe = this.men[other(side)], pad = this.pads[side], here = this.at(m.x, m.y);
    m.t += dt;
    m.cool = Math.max(0, m.cool - dt);
    m.spring = Math.max(0, m.spring - dt);
    m.stun = Math.max(0, m.stun - dt);
    const wide = Math.abs(pad.x) >= Math.abs(pad.y), way: [number, number] = wide ? [Math.abs(pad.x) > 0.45 ? Math.sign(pad.x) : 0, 0] : [0, Math.abs(pad.y) > 0.45 ? Math.sign(pad.y) : 0];
    const fresh = way[0] !== this.held[side][0] || way[1] !== this.held[side][1];
    this.held[side] = way;
    const grounded = m.act === "stand" || m.act === "wind" || m.act === "shove" || m.act === "slip";
    if (grounded && here && !here.gone) {
      here.wear += dt / here.life;
      if (here.wear >= this.bear(side)) { here.wear = 0; this.sink(here); }
    }
    if (grounded && m.act !== "slip" && (!here || here.gone)) {
      this.set(m, "slip");
      this.cue("slip", { side, x: m.x, y: m.y });
    }
    switch (m.act) {
      case "slip":
      case "stand": {
        if (m.stun) { if (m.act === "slip" && m.t > planks.grace) this.fall(side); return; }
        if (way[0] || way[1]) { m.fx = way[0]; m.fy = way[1]; }
        if (!m.spring && this.pressed(side, "b", 0.16)) return this.go(side, m.x + m.fx * 2, m.y + m.fy * 2, "leap");
        if (m.act === "stand" && !m.cool && this.pressed(side, "a", 0.16)) {
          this.set(m, "wind");
          this.cue("wind", { side, x: m.x, y: m.y });
          return;
        }
        if ((way[0] || way[1]) && (fresh || m.t > 0.03)) {
          const x = m.x + way[0], y = m.y + way[1];
          if (this.floor(x, y) && !(foe.x === x && foe.y === y)) return this.go(side, x, y, "step");
        }
        if (m.act === "slip" && m.t > planks.grace) this.fall(side);
        break;
      }
      case "step":
      case "pushed":
        if (m.t >= planks.step * (m.act === "pushed" ? 1.5 : 1)) this.settle(side, m.act === "pushed" ? planks.shove.stun : 0);
        break;
      case "leap":
        if (m.t >= planks.leap.air) this.settle(side, 0.06);
        break;
      case "wind":
        // The line can still be changed while the arms go back. After that it is a promise.
        if (m.t < planks.shove.wind * 0.5 && (way[0] || way[1])) { m.fx = way[0]; m.fy = way[1]; }
        if (m.t >= planks.shove.wind) this.shove(side);
        break;
      case "shove":
        if (m.t >= planks.shove.recover) this.set(m, "stand");
        break;
    }
  }
  private go(side: Side, x: number, y: number, act: "step" | "leap" | "pushed") {
    const m = this.men[side], from = this.at(m.x, m.y);
    if (from && !from.gone) {
      from.life--;
      from.wear *= 0.5;
      if (from.life <= 0) from.doom = planks.drop;
    }
    m.fromX = m.x; m.fromY = m.y;
    m.x = x; m.y = y;
    this.set(m, act);
    if (act === "leap") m.spring = planks.leap.cooldown;
    this.cue(act === "pushed" ? "flung" : act, { side, x: m.fromX, y: m.fromY });
  }
  private settle(side: Side, stun: number) {
    const m = this.men[side], foe = this.men[other(side)], leapt = m.act === "leap";
    this.set(m, "stand");
    m.stun = stun;
    if (!this.floor(m.x, m.y)) return this.fall(side);
    // Landing on someone sends them on ahead.
    if (foe.x === m.x && foe.y === m.y && foe.act !== "fall") this.fling(other(side), Math.sign(m.x - m.fromX), Math.sign(m.y - m.fromY), 1);
    // Coming down hard cracks the plank further: a flung pirate has less time than a careful one.
    this.at(m.x, m.y)!.wear += leapt ? 0.18 : stun ? 0.4 : 0;
    this.cue("land", { side, x: m.x, y: m.y, power: leapt ? 0.6 : 0.2 });
  }
  /** How far along this line a shove meets them, or 0. It needs floor to run on. */
  reach(m: Hopper, foe: Hopper) {
    for (let n = 1; n <= planks.shove.reach; n++) {
      if (m.x + m.fx * n === foe.x && m.y + m.fy * n === foe.y) return n;
      if (!this.floor(m.x + m.fx * n, m.y + m.fy * n)) return 0;
    }
    return 0;
  }
  /** Where a push sends them. The lip of the deck catches a long slide, so it is gaps that kill, and standing on the last plank. */
  slide(x: number, y: number, dx: number, dy: number, far: number = planks.shove.push) {
    const n = far > 1 && !this.at(x + dx * far, y + dy * far) && this.floor(x + dx, y + dy) ? 1 : far;
    return { x: x + dx * n, y: y + dy * n };
  }
  private shove(side: Side) {
    const m = this.men[side], foe = this.men[other(side)], n = foe.act === "leap" || foe.act === "fall" ? 0 : this.reach(m, foe);
    m.cool = planks.shove.recover + planks.shove.cooldown;
    if (!n) {
      this.set(m, "shove");
      this.cue("miss", { side, x: m.x, y: m.y });
      return;
    }
    if (n > 1) this.go(side, m.x + m.fx * (n - 1), m.y + m.fy * (n - 1), "step");
    this.set(m, "shove");
    if (foe.act === "wind" && foe.fx === -m.fx && foe.fy === -m.fy) {
      // Shoulder to shoulder: nobody moves, both are rattled, and the wood pays for it.
      this.stop(0.07);
      this.cue("clash", { x: (m.x + foe.x) / 2, y: (m.y + foe.y) / 2 });
      foe.cool = m.cool;
      for (const [who, one] of [[side, m], [other(side), foe]] as const) {
        if (who !== side) this.set(one, "stand");
        one.stun = planks.shove.stun;
        const under = this.at(one.x, one.y);
        if (under) under.wear += 0.3;
      }
      return;
    }
    this.stop(0.07);
    this.cue("hit", { side: other(side), x: foe.x, y: foe.y });
    this.fling(other(side), m.fx, m.fy, planks.shove.push);
  }
  private fling(side: Side, dx: number, dy: number, far: number) {
    const m = this.men[side];
    if (!dx && !dy) dx = side ? 1 : -1;
    m.stun = 0;
    const to = this.slide(m.x, m.y, dx, dy, far);
    this.go(side, to.x, to.y, "pushed");
    m.fx = -dx; m.fy = -dy;
  }
  private fall(side: Side) {
    if (this.phase !== "fight") return;
    const m = this.men[side], foe = this.men[other(side)];
    this.set(m, "fall");
    if (foe.act !== "leap" && foe.act !== "step") this.set(foe, "win");
    this.loser = side;
    this.phase = "over";
    this.since = 0;
    this.score[other(side)]++;
    const last = this.score[other(side)] >= planks.rounds;
    this.stop(last ? 0.14 : 0.08);
    this.cue("fall", { side, x: m.x, y: m.y, power: last ? 1 : 0.5 });
    if (last) this.end(other(side), "The deck gave way under them");
  }
  private restart() {
    this.round++;
    this.phase = "fight";
    this.since = 0;
    this.nextWave = planks.wave.first;
    this.lay();
    this.men = [hopper(0), hopper(1)];
    this.men.forEach((m, i) => { m.id = this.round * 1000 + i; m.stun = 0.35; });
    this.clearInput();
    this.cue("round", { side: this.loser });
  }
}

export class PlanksMind extends Mind<Planks> {
  private eyes = new Late<Hopper>();
  private lag: number;
  private ready = 0;
  private stay = 0.4;
  private flee = 0;
  /** How close to the crack they let it get. Now and then a rookie forgets to look down. */
  private margin = 0.3;

  constructor(bout: Planks, side: Side, skill: number, temper: Temper, seed: string) {
    super(bout, side, skill, temper, seed);
    this.lag = mix(0.32, 0.21, skill);
  }
  /** Steps to every plank from here, up to a depth. Doomed and wave-marked planks do not count. */
  private spread(x: number, y: number, deep: number) {
    const { bout } = this, seen = new Map<number, number>([[y * planks.cols + x, 0]]), line: [number, number, number][] = [[x, y, 0]];
    for (let i = 0; i < line.length; i++) {
      const [cx, cy, d] = line[i];
      if (d >= deep) continue;
      for (const [dx, dy] of ways) {
        const p = bout.at(cx + dx, cy + dy), key = (cy + dy) * planks.cols + cx + dx;
        if (!p || p.gone || p.doom > 0 || p.wave > 0 || seen.has(key)) continue;
        seen.set(key, d + 1);
        line.push([cx + dx, cy + dy, d + 1]);
      }
    }
    return seen;
  }
  /** A step is only as good as the one after it. Seeing that far is what separates a captain. */
  private ahead(x: number, y: number, foe: Hopper) {
    const { skill } = this, now = this.worth(x, y, foe), me = this.bout.men[this.side], from = this.bout.at(me.x, me.y)!;
    if (now < -10 || !this.chance(skill * skill)) return now;
    const was = from.doom;
    if (from.life <= 1) from.doom = 1;
    let next = -20;
    for (const [dx, dy] of ways) if (this.bout.floor(x + dx, y + dy) && !this.bout.at(x + dx, y + dy)!.doom) next = Math.max(next, this.worth(x + dx, y + dy, foe));
    from.doom = was;
    return now * 0.4 + next * 0.6;
  }
  private worth(x: number, y: number, foe: Hopper) {
    const { bout, skill } = this, p = bout.at(x, y);
    if (!p || p.gone) return -99;
    const mine = this.spread(x, y, Math.round(mix(2, 11, Math.sqrt(skill)))), theirs = this.spread(foe.x, foe.y, 11);
    let room = 0;
    // Floor I can reach first is mine. That is the whole game; a rookie only counts what is close.
    for (const [key, d] of mine) { const q = theirs.get(key); room += q === undefined || d < q ? 1 : d === q ? 0.5 : mix(0.8, 0.1, skill); }
    const exits = ways.filter(([dx, dy]) => { const n = bout.at(x + dx, y + dy); return n && !n.gone && !n.doom && !n.wave; }).length;
    let value = room + (exits === 0 ? -14 : exits === 1 ? -2 : 0) + (p.iron ? 1.2 : 0);
    if (p.doom > 0) value -= 30;
    if (p.wave > 0) value -= p.wave < 0.6 ? 26 : 9;
    // Standing in line with them and a gap behind is how you lose.
    const dx = x - foe.x, dy = y - foe.y;
    if ((!dx || !dy) && Math.abs(dx + dy) <= planks.shove.reach && !foe.cool) {
      const sx = Math.sign(dx), sy = Math.sign(dy);
      const to = bout.slide(x, y, sx, sy);
      if (!bout.floor(to.x, to.y)) value -= 7 * skill;
    }
    // On the line with my shoulder ready and a gap behind them is how you win.
    if ((!dx || !dy) && Math.abs(dx + dy) <= planks.shove.reach && this.bout.men[this.side].cool < 0.3) {
      const to = bout.slide(foe.x, foe.y, -Math.sign(dx), -Math.sign(dy));
      value += (bout.floor(to.x, to.y) ? 1 : 6) * mix(0.3, 1, skill) * (0.5 + this.temper.bold);
    }
    return value;
  }
  protected plan() {
    const { bout, side, skill, temper } = this, me = bout.men[side];
    this.eyes.push({ ...bout.men[other(side)] });
    if (bout.phase !== "fight" || !bout.live) {
      this.forget();
      this.pad = { x: 0, y: 0, a: false, b: false };
      this.ready = this.clock + 0.2;
      this.flee = 0;
      return;
    }
    const foe = this.eyes.see(this.lag);
    // Arms going back with me on the line: get off it.
    if (foe.act === "wind" && this.notice("wind", foe.id) && this.chance(mix(0.2, 0.97, Math.sqrt(skill)))) {
      const dx = me.x - foe.x, dy = me.y - foe.y;
      if ((!dx || !dy) && Math.abs(dx + dy) <= planks.shove.reach) { this.flee = this.clock + 0.35; this.ready = Math.min(this.ready, this.clock + mix(0.09, 0.0, skill)); }
    }
    if (me.act !== "stand" && me.act !== "slip") {
      if (me.act !== "wind") { this.pad.x = this.pad.y = 0; }
      this.ready = Math.max(this.ready, this.clock + 0.02);
      if (this.notice("landed", me.id)) this.margin = this.chance(0.24 * (1 - skill) ** 2) ? 0.02 : mix(0.44, 0.28, skill);
      this.stay = bout.bear(side) * mix(0.12, 0.68, Math.sqrt(skill) * 0.7 + temper.patient * 0.3) * (0.75 + this.random() * 0.5);
      return;
    }
    if (me.stun || this.clock < this.ready || this.busy) return;
    const here = bout.at(me.x, me.y)!, left = here.gone ? 0 : bout.bear(side) * 1 - here.wear, fleeing = this.clock < this.flee;
    const press = (dx: number, dy: number) => {
      this.pad.x = dx; this.pad.y = dy;
      this.after(0.06, () => { this.pad.x = this.pad.y = 0; });
      this.ready = this.clock + mix(0.17, 0.05, skill) * (0.7 + 0.6 * this.random());
    };
    // Shove when it drops them, or when they have dawdled.
    if (!fleeing && !me.cool && me.act === "stand" && left > mix(0.4, 0.88, Math.sqrt(skill)) && foe.act !== "leap") {
      const dx = foe.x - me.x, dy = foe.y - me.y, n = Math.abs(dx) + Math.abs(dy), sx = Math.sign(dx), sy = Math.sign(dy);
      if ((!dx || !dy) && n && bout.reach({ ...me, fx: sx, fy: sy }, foe) === n) {
        const to = bout.slide(foe.x, foe.y, sx, sy), drops = !bout.floor(to.x, to.y);
        if (this.notice("line", foe.id * 7 + me.id) && !(foe.act === "wind" && this.knows(0.3, 0.95)) && this.chance(drops ? mix(0.2, 0.95, Math.sqrt(skill)) : (0.25 + 0.6 * temper.bold) * mix(0.45, 1, Math.sqrt(skill)))) {
          this.pad.x = sx; this.pad.y = sy;
          this.after(0.02, () => this.tap("a"));
          this.after(0.12, () => { this.pad.x = this.pad.y = 0; });
          return;
        }
      }
    }
    const hurry = fleeing || here.wave > 0 || here.gone;
    // A careful pirate wrings each plank dry before moving on. A rookie fidgets.
    if (!hurry && here.wear < Math.min(this.stay, bout.bear(side) - this.margin) && left > this.margin) return;
    let best = -1e9, pick: [number, number, boolean] | null = null;
    for (const [dx, dy] of ways) {
      const x = me.x + dx, y = me.y + dy;
      if (bout.floor(x, y) && !(foe.x === x && foe.y === y)) {
        let v = this.ahead(x, y, foe) + this.random() * mix(14, 0.4, skill ** 0.65);
        if (fleeing && (x === foe.x || y === foe.y)) v -= 9;
        if (v > best) { best = v; pick = [dx, dy, false]; }
      }
      if (!me.spring && bout.floor(me.x + dx * 2, me.y + dy * 2) && !(foe.x === me.x + dx * 2 && foe.y === me.y + dy * 2)) {
        // The leap is a way out: only worth spending when it is clearly better.
        const v = this.ahead(me.x + dx * 2, me.y + dy * 2, foe) - mix(1, 5, skill) + this.random() * mix(14, 0.4, skill ** 0.65);
        if (v > best) { best = v; pick = [dx, dy, true]; }
      }
    }
    if (!pick) return;
    if (pick[2]) {
      const [dx, dy] = pick;
      this.pad.x = 0; this.pad.y = 0;
      // Face first by leaning on the stick the same instant as the jump.
      this.pad.x = dx; this.pad.y = dy;
      this.tap("b");
      this.after(0.07, () => { this.pad.x = this.pad.y = 0; });
      this.ready = this.clock + 0.2;
    } else press(pick[0], pick[1]);
  }
}
