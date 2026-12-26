import { Bout, BoutOptions, Side, clamp, mix, other, sat } from "../core/bout";
import { Mind } from "../core/mind";

/** Nine barrels, three across and three deep. Times in seconds. */
export const roost = {
  clock: 40,
  frenzy: 11,
  extra: 9,
  rise: 0.3,
  /** Far enough out of the barrel to be hit. */
  bare: 0.16,
  duck: 0.18,
  stay: [1.35, 0.8],
  gap: [0.86, 0.46],
  /** Leaping to the near column, and what each column further adds. */
  leap: 0.15,
  column: 0.055,
  smash: 0.13,
  home: 0.17,
  whiff: 0.42,
  stun: 0.52,
  /** Bounced off by the hammer that got there first. Short, or one lost race would lose the next as well. */
  beaten: 0.34,
  late: 0.3,
  shoo: { wind: 0.12, rest: 0.16, cool: 2.4, fly: 0.4 },
  repeat: 0.12,
} as const;

export type Bird = "gull" | "gold" | "parrot";
export const worth: Record<Bird, number> = { gull: 1, gold: 3, parrot: -2 };
export type Perch = {
  id: number;
  bird: Bird | null;
  /** up covers rising and sitting; down is ducking back in; hit is flat; fly is arriving from another barrel. */
  state: "empty" | "up" | "down" | "hit" | "fly";
  t: number;
  stay: number;
  from: number;
  /** When it was last struck, so a second hammer knows it came too late. */
  struck: number;
  by: Side;
};
export type Move = "ready" | "leap" | "smash" | "home" | "stun" | "shoo" | "win" | "lose";
export type Whacker = {
  side: Side;
  at: number;
  act: Move;
  t: number;
  id: number;
  goal: number;
  long: number;
  cool: number;
  /** Clean hits in a row. Every fourth is worth one more. */
  run: number;
};
export const columnOf = (at: number) => at % 3;
export const rowOf = (at: number) => Math.floor(at / 3);

export class Gulls extends Bout {
  men: [Whacker, Whacker] = [this.man(0), this.man(1)];
  perches: Perch[] = Array.from({ length: 9 }, () => ({ id: 0, bird: null, state: "empty", t: 0, stay: 0, from: 0, struck: -9, by: 0 }));
  clock: number = roost.clock;
  sudden = false;
  private count = 0;
  private next = 0.4;
  private sinceGold = 0;
  private sincePlain = 0;
  private held = [0, 0];

  constructor(options: BoutOptions) {
    super(options);
  }
  private man(side: Side): Whacker {
    return { side, at: side ? 5 : 3, act: "ready", t: 0, id: 0, goal: 4, long: 0, cool: 0, run: 0 };
  }
  get frenzy() {
    return this.sudden || this.clock < roost.frenzy;
  }
  private get heat() {
    return this.sudden ? 1 : clamp(1 - this.clock / roost.clock, 0, 1);
  }
  /** Seconds in the air from this side's boards to that barrel. */
  reach(side: Side, at: number) {
    const far = side ? 2 - columnOf(at) : columnOf(at);
    return (roost.leap + roost.column * far) * (1 - 0.08 * this.edge[side]);
  }
  /** Can this barrel be scored on right now? */
  bare(p: Perch) {
    return p.state === "up" && p.t >= roost.bare;
  }
  private set(m: Whacker, act: Move, long = 0) {
    m.act = act;
    m.t = 0;
    m.long = long;
    m.id++;
  }

  protected tick(dt: number) {
    if (!this.live) return;
    if (this.verdict) {
      for (const m of this.men) m.t += dt;
      return;
    }
    const before = this.clock;
    this.clock = Math.max(0, this.clock - dt);
    if (!this.sudden && before >= roost.frenzy && this.clock < roost.frenzy) this.cue("frenzy");
    if (this.clock <= 0) {
      const [a, b] = this.score;
      if (a !== b) return this.finish(a > b ? 0 : 1, "The most gulls");
      this.sudden = true;
      this.clock = roost.extra;
      this.cue("sudden");
    }
    this.flock(dt);
    // Whoever is nearer to landing is served first, so a photo finish never favours a side.
    const order = this.men[1].long - this.men[1].t < this.men[0].long - this.men[0].t ? [this.men[1], this.men[0]] : this.men;
    for (const m of order) this.act(m, dt);
  }
  private finish(side: Side, why: string) {
    for (const m of this.men) this.set(m, m.side === side ? "win" : "lose");
    this.end(side, why);
  }

  private flock(dt: number) {
    for (const p of this.perches) {
      if (p.state === "empty") continue;
      p.t += dt;
      if (p.state === "up" && p.t >= p.stay) this.turn(p, "down");
      else if (p.state === "down" && p.t >= roost.duck) this.clear(p);
      else if (p.state === "hit" && p.t >= 0.34) this.clear(p);
      else if (p.state === "fly" && p.t >= roost.shoo.fly) {
        this.turn(p, "up");
        p.t = roost.bare;
        p.stay = roost.bare + 0.8;
      }
    }
    if ((this.next -= dt) > 0) return;
    this.next = mix(roost.gap[0], roost.gap[1], this.heat) * (0.75 + this.random() * 0.5);
    const free = this.perches.flatMap((p, i) => (p.state === "empty" ? [i] : []));
    if (free.length < 4) return;
    let bird: Bird = "gull";
    this.sinceGold++;
    this.sincePlain++;
    if (this.sinceGold > 5 && this.random() < 0.35) {
      bird = "gold";
      this.sinceGold = 0;
    } else if (this.sincePlain > 1 && this.random() < mix(0.3, 0.42, this.heat)) {
      bird = "parrot";
      this.sincePlain = 0;
    }
    // Birds worth fighting over come up between the two, the rest anywhere.
    const middle = free.filter((i) => columnOf(i) === 1);
    const from = bird === "gold" && middle.length ? middle : free;
    this.pop(from[Math.floor(this.random() * from.length)], bird);
    // Late on they come in pairs, one for each side.
    if (this.heat > 0.55 && this.random() < 0.4) {
      const rest = this.perches.flatMap((p, i) => (p.state === "empty" ? [i] : []));
      if (rest.length > 3) this.pop(rest[Math.floor(this.random() * rest.length)], "gull");
    }
  }
  private pop(at: number, bird: Bird) {
    const p = this.perches[at];
    p.bird = bird;
    p.id = ++this.count;
    p.stay = roost.rise + mix(roost.stay[0], roost.stay[1], this.heat) * (bird === "gold" ? 0.85 : 1);
    this.turn(p, "up");
    this.cue("pop", { x: at, text: bird });
  }
  private turn(p: Perch, state: Perch["state"]) {
    p.state = state;
    p.t = 0;
  }
  private clear(p: Perch) {
    p.state = "empty";
    p.bird = null;
    p.t = 0;
  }

  private act(m: Whacker, dt: number) {
    const s = m.side,
      pad = this.pads[s];
    m.t += dt;
    m.cool = Math.max(0, m.cool - dt);
    // The mark moves even while the body is busy, so the next bird can be lined up.
    const dx = Math.abs(pad.x) > 0.4 ? Math.sign(pad.x) : 0,
      dy = Math.abs(pad.y) > 0.4 ? Math.sign(pad.y) : 0;
    this.held[s] = dx || dy ? this.held[s] - dt : 0;
    if ((dx || dy) && this.held[s] <= 0) {
      const to = clamp(columnOf(m.at) + dx, 0, 2) + 3 * clamp(rowOf(m.at) + dy, 0, 2);
      if (to !== m.at) {
        m.at = to;
        this.cue("mark", { side: s });
      }
      this.held[s] = roost.repeat;
    }
    if (m.act === "ready") {
      if (this.pressed(s, "a", 0.12)) {
        m.goal = m.at;
        this.set(m, "leap", this.reach(s, m.at));
        this.cue("leap", { side: s, x: m.goal });
      } else if (m.cool <= 0 && this.pressed(s, "b", 0.1)) {
        m.goal = m.at;
        m.cool = roost.shoo.cool;
        this.set(m, "shoo", roost.shoo.wind + roost.shoo.rest);
        this.cue("shout", { side: s, x: m.goal });
      }
    } else if (m.act === "leap") {
      if (m.t >= m.long) this.land(m);
    } else if (m.act === "smash") {
      if (m.t >= m.long) this.set(m, "home", roost.home);
    } else if (m.act === "shoo") {
      if (m.t >= roost.shoo.wind && m.t - dt < roost.shoo.wind) this.shoo(m);
      if (m.t >= m.long) this.set(m, "ready");
    } else if ((m.act === "home" || m.act === "stun") && m.t >= m.long) this.set(m, "ready");
  }
  private land(m: Whacker) {
    const p = this.perches[m.goal],
      s = m.side,
      x = m.goal;
    if (this.bare(p) && p.bird) {
      const bird = p.bird;
      if (bird === "parrot") {
        m.run = 0;
        this.score[s] = Math.max(0, this.score[s] + worth.parrot);
        this.turn(p, "hit");
        p.struck = this.time;
        p.by = s;
        this.set(m, "stun", roost.stun);
        this.cue("parrot", { side: s, x });
        this.stop(0.07);
        return;
      }
      m.run++;
      const bonus = m.run % 4 === 0 ? 1 : 0,
        points = worth[bird] + bonus;
      this.score[s] += points;
      this.turn(p, "hit");
      p.struck = this.time;
      p.by = s;
      this.set(m, "smash", roost.smash);
      this.stop(bird === "gold" ? 0.1 : 0.045);
      this.cue("whack", { side: s, x, power: bird === "gold" ? 1 : 0.4, text: bonus ? `+${points}` : bird === "gold" ? "+3" : "" });
      if (this.sudden) this.finish(s, "Next gull took it");
      return;
    }
    m.run = 0;
    // Beaten to it: the first hammer is still there, and it bounces you off.
    if (this.time - p.struck < roost.late && p.by !== s) {
      this.set(m, "stun", roost.beaten);
      this.cue("beaten", { side: s, x });
      this.stop(0.06);
      return;
    }
    this.set(m, "smash", roost.whiff);
    this.cue("whiff", { side: s, x });
  }
  /** Startles a gull into a barrel nearer the shouter. A parrot just leaves. */
  private shoo(m: Whacker) {
    const p = this.perches[m.goal],
      s = m.side;
    if (p.state !== "up" || !p.bird) return;
    if (p.bird === "parrot") {
      this.turn(p, "down");
      this.cue("shooed", { side: s, x: m.goal, text: "parrot" });
      return;
    }
    const near = (i: number) => (s ? 2 - columnOf(i) : columnOf(i)) * 10 + Math.abs(rowOf(i) - rowOf(m.goal));
    const to = this.perches.flatMap((q, i) => (q.state === "empty" && near(i) < near(m.goal) + 9 ? [i] : [])).sort((a, b) => near(a) - near(b))[0];
    this.cue("shooed", { side: s, x: m.goal, text: p.bird });
    if (to === undefined) return this.turn(p, "down");
    const q = this.perches[to];
    q.bird = p.bird;
    q.id = ++this.count;
    q.from = m.goal;
    this.turn(q, "fly");
    this.clear(p);
  }
}

/** Sees each bird a moment late, weighs the race for it, and sometimes takes a parrot for a gull. */
export class GullsMind extends Mind<Gulls> {
  /** Birds this pirate has taken in, and what it thinks they are. */
  private seen = new Map<number, Bird>();
  private step = 0;
  private want = -1;
  private wantId = -1;
  private hold = 0;
  private rate = 0;

  /** Hands and judgement. Forty birds add every small gap up, so a rookie starts well above nothing. */
  private get eye() {
    return mix(0.97, 1, sat(this.skill * 2));
  }
  /** What a Captain has over a Rival: steady choices and no wasted steps. */
  private get ace() {
    return sat(this.skill * 2 - 1);
  }
  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  private steps(from: number, to: number) {
    return Math.max(Math.abs(columnOf(from) - columnOf(to)), Math.abs(rowOf(from) - rowOf(to)));
  }
  /** How long until this hammer could be on that barrel. */
  private eta(at: number) {
    return this.steps(this.me.at, at) * mix(0.17, roost.repeat, this.eye) + this.bout.reach(this.side, at);
  }

  protected plan(dt: number) {
    const { bout, me, foe, temper } = this;
    this.pad.x = this.pad.y = 0;
    if (!bout.live || bout.verdict) return;
    for (const [i, p] of bout.perches.entries()) {
      if (!p.bird || (p.state !== "up" && p.state !== "fly") || !this.notice("bird" + i, p.id)) continue;
      const { id, bird } = p;
      const read: Bird = bird === "parrot" && this.chance(mix(0.24, 0.02, this.eye)) ? "gull" : bird;
      // Green or white is a second question, and nobody watches nine barrels at once.
      const missed = this.chance(mix(0.62, 0.02, this.eye) * (1 - this.ace)) ? 0.3 + this.random() * 0.8 : 0;
      this.after(this.reaction(0.27) + mix(0.16, 0.01, this.eye) + missed, () => {
        this.seen.set(id, read);
        if (this.seen.size > 24) this.seen.delete(this.seen.keys().next().value!);
      });
    }
    this.step -= dt;
    this.hold -= dt;
    if (this.hold > 0) return;
    if ((this.rate -= dt) <= 0 || this.want < 0 || bout.perches[this.want].id !== this.wantId || bout.perches[this.want].state === "hit") {
      this.rate = mix(mix(0.22, 0.12, this.eye), 0.05, this.ace);
      this.want = -1;
      let top = 0;
      for (const [i, p] of bout.perches.entries()) {
        const bird = this.seen.get(p.id);
        if (!bird || bird === "parrot" || (p.state !== "up" && p.state !== "fly")) continue;
        const eta = this.eta(i),
          left = p.state === "fly" ? 1 : p.stay - p.t;
        // Experience is knowing which birds are already gone.
        if (left < eta * mix(0.4, 1, this.eye)) continue;
        const theirs = this.steps(foe.at, i) * 0.13 + bout.reach(foe.side, i) + (foe.act === "ready" || foe.act === "home" ? 0 : 0.15);
        const race = foe.act === "leap" && foe.goal === i ? 0.12 : theirs < eta ? mix(0.9, 0.3, this.eye) + 0.25 * temper.bold : 1;
        const score = (worth[bird] * race) / (eta + 0.3) * (1 + (this.random() - 0.5) * mix(0.4, 0.05, this.ace));
        if (score > top) {
          top = score;
          this.want = i;
          this.wantId = p.id;
        }
      }
    }
    if (this.want < 0) {
      // Nothing to hit: drift back to the middle, where everything is one step away.
      if (this.step <= 0 && me.at !== 4 && this.chance(0.6)) this.nudge(4);
      else if (this.step <= 0) this.step = 0.2;
      return;
    }
    if (me.at !== this.want) {
      if (this.step <= 0) this.nudge(this.want);
      return;
    }
    if (me.act !== "ready" || this.busy) return;
    const p = bout.perches[this.want],
      losing = foe.at === this.want && foe.act === "ready" && bout.reach(foe.side, this.want) <= bout.reach(this.side, this.want);
    // Too far to win the race: startle it over here instead.
    if (losing && me.cool <= 0 && p.state === "up" && this.notice("scare", p.id) && this.chance(mix(0.15, 0.6, this.eye) * (0.5 + temper.sly))) {
      this.hold = 0.3;
      return this.tap("b", 0.05);
    }
    const wait = p.state === "fly" ? Math.max(0, roost.shoo.fly - p.t - bout.reach(this.side, this.want) + 0.03) : 0;
    const aim = wait + mix(0.1, 0.025, this.eye) * mix(1, 0.4, this.ace) * (0.4 + this.random() * 1.2),
      { id } = p;
    this.hold = aim + mix(mix(0.24, 0.07, this.eye), 0.055, this.ace);
    this.after(aim, () => {
      this.tap("a", 0.05);
      // That one is dealt with: line up the next while the hammer is still in the air.
      this.seen.delete(id);
    });
  }
  private nudge(to: number) {
    const { me } = this;
    this.pad.x = Math.sign(columnOf(to) - columnOf(me.at));
    this.pad.y = Math.sign(rowOf(to) - rowOf(me.at));
    // A rushed thumb overshoots now and then.
    if (this.chance(mix(0.12, 0.03, this.eye) * (1 - this.ace))) this.pad.y = this.random() < 0.5 ? -1 : 1;
    this.step = mix(0.17, roost.repeat + 0.01, this.eye);
  }
}
