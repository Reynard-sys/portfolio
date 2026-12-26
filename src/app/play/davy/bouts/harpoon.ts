import { Bout, BoutOptions, Side, clamp, mix, other } from "../core/bout";
import { Mind } from "../core/mind";

/** World units and seconds. The surface is y = 0, deeper is larger. */
export const sea = {
  wide: 720,
  deep: 410,
  clock: 42,
  rush: 13,
  /** How long a tie may run before the last landed catch settles it. */
  extra: 14,
  aim: { low: 0.16, high: 1.4, turn: 1.45 },
  hand: { x: 96, y: -66 },
  /** A tap flicks it short, a full hold sends it across the bay. */
  charge: 0.55,
  tired: 1.25,
  speed: [640, 980],
  range: [230, 760],
  back: 1050,
  yank: { cool: 2.2, for: 0.17, speed: 720 },
  ink: 1.7,
} as const;

export type Kind = "silver" | "big" | "gold" | "octopus";
export const catches: Record<Kind, { worth: number; size: number; swim: [number, number]; reel: number }> = {
  silver: { worth: 1, size: 21, swim: [70, 115], reel: 520 },
  big: { worth: 4, size: 40, swim: [36, 62], reel: 135 },
  gold: { worth: 5, size: 20, swim: [120, 165], reel: 300 },
  octopus: { worth: 0, size: 34, swim: [24, 44], reel: 0 },
};
export type Fish = {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  way: 1 | -1;
  pace: number;
  /** Middle of its bobbing, and where in the bob it is. */
  lane: number;
  sway: number;
  /** Seconds left of a gold fish's dart. */
  dart: number;
  wait: number;
  held: Side | null;
  fresh: number;
};
export type Task = "aim" | "charge" | "fly" | "reel" | "back" | "ink" | "win" | "lose";
export type Thrower = {
  side: Side;
  angle: number;
  act: Task;
  t: number;
  id: number;
  power: number;
  tip: { x: number; y: number };
  way: { x: number; y: number };
  speed: number;
  left: number;
  prey: Fish | null;
  cool: number;
  tug: number;
};
export const handOf = (side: Side) => ({ x: side ? sea.wide - sea.hand.x : sea.hand.x, y: sea.hand.y });

export class Harpoon extends Bout {
  men: [Thrower, Thrower];
  fish: Fish[] = [];
  clock: number = sea.clock;
  sudden = false;
  private count = 0;
  private next = 0;
  private lastCatch: Side = 0;

  constructor(options: BoutOptions) {
    super(options);
    this.men = [this.man(0), this.man(1)];
    this.lastCatch = this.random() < 0.5 ? 0 : 1;
    for (let i = 0; i < 6; i++) {
      this.spawn(i === 2 ? "big" : "silver");
      const f = this.fish[i];
      f.x = 130 + this.random() * (sea.wide - 260);
    }
  }
  private man(side: Side): Thrower {
    const at = handOf(side);
    return { side, angle: 0.7, act: "aim", t: 0, id: 0, power: 0, tip: { ...at }, way: { x: 0, y: 0 }, speed: 0, left: 0, prey: null, cool: 0, tug: 0 };
  }
  get rush() {
    return this.sudden || this.clock < sea.rush;
  }
  private set(m: Thrower, act: Task) {
    m.act = act;
    m.t = 0;
    m.id++;
  }
  private spawn(kind: Kind) {
    const way = this.random() < 0.5 ? 1 : -1,
      { swim } = catches[kind];
    const [top, low] = kind === "gold" ? [70, 330] : kind === "big" ? [170, sea.deep - 45] : kind === "octopus" ? [120, 340] : [55, 320];
    const lane = mix(top, low, this.random());
    this.fish.push({
      id: ++this.count, kind, x: way > 0 ? -70 : sea.wide + 70, y: lane, way, lane,
      pace: mix(swim[0], swim[1], this.random()) * (this.rush ? 1.2 : 1), sway: this.random() * 6, dart: 0,
      wait: 0.6 + this.random(), held: null, fresh: 0,
    });
  }

  protected tick(dt: number) {
    if (!this.live) return;
    if (this.verdict) {
      for (const m of this.men) m.t += dt;
      this.school(dt);
      return;
    }
    const was = this.clock;
    this.clock -= dt;
    if (!this.sudden && was >= sea.rush && this.clock < sea.rush) {
      this.cue("rush");
      this.next = 0;
    }
    if (this.clock <= 0) {
      if (this.score[0] !== this.score[1]) return this.finish(this.score[0] > this.score[1] ? 0 : 1, "The heavier catch");
      if (this.sudden) return this.finish(this.lastCatch, "Last to land a fish");
      this.sudden = true;
      this.clock = sea.extra;
      this.cue("sudden");
    }
    this.school(dt);
    for (const m of this.men) this.act(m, dt);
  }
  private finish(side: Side, why: string) {
    for (const m of this.men) {
      if (m.prey) m.prey.held = null;
      m.prey = null;
      this.set(m, m.side === side ? "win" : "lose");
    }
    this.end(side, why);
  }

  private school(dt: number) {
    for (const f of this.fish) {
      f.fresh = Math.max(0, f.fresh - dt);
      f.sway += dt * (f.kind === "gold" ? 3.2 : 1.7);
      if (f.held !== null) continue;
      let pace = f.pace;
      if (f.kind === "gold") {
        // Rests, then darts: the rest is the moment to throw.
        f.wait -= dt;
        if (f.wait <= 0) {
          f.dart = 0.42;
          f.wait = 1.15 + this.random() * 0.8;
        }
        f.dart = Math.max(0, f.dart - dt);
        pace *= f.dart > 0 ? 2.5 : 0.55;
      }
      f.x += f.way * pace * dt;
      f.y = f.lane + Math.sin(f.sway) * (f.kind === "octopus" ? 30 : f.kind === "big" ? 9 : 14);
    }
    this.fish = this.fish.filter((f) => f.held !== null || (f.x > -90 && f.x < sea.wide + 90));
    if ((this.next -= dt) > 0) return;
    this.next = this.rush ? 0.5 : 0.85;
    const n = (kind: Kind) => this.fish.filter((f) => f.kind === kind).length;
    if (this.rush && n("gold") < 3) this.spawn("gold");
    else if (n("big") < 2 && this.random() < 0.5) this.spawn("big");
    else if (n("octopus") < (this.clock < 30 ? 2 : 1) && this.random() < 0.35) this.spawn("octopus");
    else if (n("gold") < 1 && this.random() < 0.22) this.spawn("gold");
    else if (n("silver") < 5) this.spawn("silver");
  }

  private act(m: Thrower, dt: number) {
    const s = m.side,
      pad = this.pads[s],
      hand = handOf(s);
    m.t += dt;
    m.cool = Math.max(0, m.cool - dt);
    m.tug = Math.max(0, m.tug - dt);
    if (Math.abs(pad.y) > 0.25 && m.act !== "fly" && m.act !== "ink") {
      // A drawn arm turns slowly, so a lead is set before the pull and trimmed during it.
      const turn = sea.aim.turn * (m.act === "charge" ? 0.55 : 1);
      m.angle = clamp(m.angle + pad.y * turn * dt, sea.aim.low, sea.aim.high);
    }
    if (m.act === "aim") {
      if (this.pressed(s, "a", 0.14)) {
        this.set(m, "charge");
        this.cue("charge", { side: s });
      }
    } else if (m.act === "charge") {
      m.power = clamp(m.t / sea.charge, 0, 1);
      if (!pad.a || m.t > sea.tired) this.throwIt(m);
    } else if (m.act === "fly") {
      m.tip.x += m.way.x * m.speed * dt;
      m.tip.y += m.way.y * m.speed * dt;
      m.left -= m.speed * dt;
      this.strike(m);
      if (m.act === "fly" && (m.left <= 0 || m.tip.y > sea.deep || m.tip.x < -20 || m.tip.x > sea.wide + 20)) {
        this.cue("miss", { side: s, x: m.tip.x, y: m.tip.y });
        this.set(m, "back");
      }
    } else if (m.act === "back") {
      if (this.pull(m, sea.back * dt)) this.home(m);
    } else if (m.act === "reel" && m.prey) {
      if (m.cool <= 0 && this.pressed(s, "b", 0.1)) {
        m.cool = sea.yank.cool;
        m.tug = sea.yank.for;
        this.cue("yank", { side: s, x: m.tip.x, y: m.tip.y });
      }
      const f = m.prey,
        speed = m.tug > 0 ? sea.yank.speed : catches[f.kind].reel * (1 + 0.1 * this.edge[s]);
      const done = this.pull(m, speed * dt);
      f.x = m.tip.x;
      f.y = m.tip.y;
      if (done || f.y < -30) this.landed(m, f);
    } else if (m.act === "ink" && m.t >= sea.ink) this.home(m);
    if (m.act === "aim" || m.act === "charge" || m.act === "ink") m.tip = { ...hand };
  }
  private home(m: Thrower) {
    m.tip = { ...handOf(m.side) };
    m.prey = null;
    this.set(m, "aim");
  }
  /** Draw the line in. True when it is home. */
  private pull(m: Thrower, by: number) {
    const hand = handOf(m.side),
      dx = hand.x - m.tip.x,
      dy = hand.y - m.tip.y,
      far = Math.hypot(dx, dy);
    if (far <= by) return true;
    m.tip.x += (dx / far) * by;
    m.tip.y += (dy / far) * by;
    return false;
  }
  private throwIt(m: Thrower) {
    const flip = m.side ? -1 : 1;
    m.way = { x: Math.cos(m.angle) * flip, y: Math.sin(m.angle) };
    m.speed = mix(sea.speed[0], sea.speed[1], m.power);
    m.left = mix(sea.range[0], sea.range[1], m.power);
    m.tip = { ...handOf(m.side) };
    this.set(m, "fly");
    this.cue("throw", { side: m.side, power: m.power });
  }
  private strike(m: Thrower) {
    if (m.tip.y < 6) return;
    for (const f of this.fish) {
      if (f.held === m.side || f.fresh > 0) continue;
      const size = catches[f.kind].size + 5;
      // Fish are long, not round.
      if (Math.hypot((f.x - m.tip.x) * 0.72, f.y - m.tip.y) > size) continue;
      if (f.kind === "octopus") {
        this.set(m, "ink");
        this.cue("ink", { side: m.side, x: f.x, y: f.y });
        this.fish = this.fish.filter((o) => o !== f);
        this.stop(0.05);
        return;
      }
      const thief = f.held !== null;
      if (thief) {
        const foe = this.men[other(m.side)];
        foe.prey = null;
        foe.tug = 0;
        this.set(foe, "back");
        this.stop(0.11);
      } else this.stop(0.04);
      f.held = m.side;
      f.fresh = 0.35;
      m.prey = f;
      m.cool = Math.min(m.cool, 0.3);
      this.set(m, "reel");
      this.cue(thief ? "steal" : "hook", { side: m.side, x: f.x, y: f.y, power: catches[f.kind].worth / 5 });
      return;
    }
  }
  private landed(m: Thrower, f: Fish) {
    const { worth } = catches[f.kind];
    this.score[m.side] += worth;
    this.lastCatch = m.side;
    this.fish = this.fish.filter((o) => o !== f);
    this.cue("land", { side: m.side, power: worth / 5, text: f.kind });
    this.home(m);
    if (this.sudden) this.finish(m.side, "First to land one");
  }
}

/** Picks a fish worth the time, leads it a little wrong, and watches for a hook on your line. */
export class HarpoonMind extends Mind<Harpoon> {
  private prey = -1;
  private lead = 1;
  private wobble = 0;
  private idle = 0.3;
  private began = 0;

  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  private bell() {
    return (this.random() + this.random() + this.random() - 1.5) / 1.5;
  }
  /** Where to point, and how hard, to meet this fish. Null when it is out of reach. */
  private solve(f: Fish) {
    const hand = handOf(this.side),
      flip = this.side ? -1 : 1;
    let x = f.x,
      y = f.y,
      far = 0;
    const vx = f.held !== null ? 0 : f.way * f.pace * (f.kind === "gold" ? 0.8 : 1);
    for (let i = 0; i < 3; i++) {
      far = Math.hypot(x - hand.x, y - hand.y);
      const power = clamp((far - sea.range[0] + 40) / (sea.range[1] - sea.range[0]), 0, 1);
      const t = far / mix(sea.speed[0], sea.speed[1], power);
      x = f.x + vx * t * this.lead;
      if (f.held !== null) {
        // It is being hauled toward the other boat: aim along the line.
        const to = handOf(f.held),
          d = Math.hypot(to.x - f.x, to.y - f.y) || 1,
          go = Math.min(d, catches[f.kind].reel * t * this.lead);
        x = f.x + ((to.x - f.x) / d) * go;
        y = f.y + ((to.y - f.y) / d) * go;
      }
    }
    const angle = Math.atan2(y - hand.y, (x - hand.x) * flip);
    const power = (far - sea.range[0] + 50) / (sea.range[1] - sea.range[0]);
    if (power > 1 || y < 12 || angle < sea.aim.low || angle > sea.aim.high || x < 10 || x > sea.wide - 10) return null;
    return { angle, power: clamp(power, 0.05, 1), far };
  }
  /** Would the throw hit an octopus on the way? */
  private fouled(angle: number, far: number) {
    const hand = handOf(this.side),
      flip = this.side ? -1 : 1;
    return this.bout.fish.some((f) => {
      if (f.kind !== "octopus") return false;
      const dx = (f.x - hand.x) * flip,
        dy = f.y - hand.y,
        along = dx * Math.cos(angle) + dy * Math.sin(angle);
      return along > 0 && along < far + 20 && Math.abs(-dx * Math.sin(angle) + dy * Math.cos(angle)) < 46;
    });
  }
  private choose() {
    const { bout, skill, temper, foe } = this;
    let best: Fish | null = null,
      top = 0;
    for (const f of bout.fish) {
      if (f.kind === "octopus" || f.held === this.side) continue;
      const shot = this.solve(f);
      if (!shot) continue;
      const { worth, reel, size } = catches[f.kind];
      const turn = Math.abs(shot.angle - this.me.angle) / sea.aim.turn;
      let value = f.held !== null ? worth * mix(1.2, 2.6, skill) * (0.5 + temper.sly) : worth;
      // Gone by the time the arm is ready.
      if (f.held !== null && Math.hypot(foe.tip.x - handOf(foe.side).x, foe.tip.y - handOf(foe.side).y) < reel * (turn + shot.power * sea.charge + 0.65)) value = 0;
      const cost = turn + 0.35 + shot.far / 800 + shot.far / reel / (f.kind === "big" ? mix(2, 1.1, temper.patient) : 1);
      const odds = clamp(size / 34, 0.3, 1) * (f.kind === "gold" ? mix(0.4, 0.8, skill) : 1);
      const score = ((value * odds) / cost) * (0.75 + this.random() * mix(0.9, 0.3, skill)) * (this.fouled(shot.angle, shot.far) ? mix(0.7, 0.05, skill) : 1);
      if (score > top) {
        top = score;
        best = f;
      }
    }
    this.prey = best?.id ?? -1;
    this.lead = 1 + this.bell() * mix(1.9, 0.45, skill) - mix(0.2, 0, skill);
    this.wobble = this.bell() * mix(0.24, 0.05, skill);
    this.began = this.clock;
  }

  protected plan(dt: number) {
    const { me, foe, bout, skill } = this;
    this.pad.y = 0;
    if (!bout.live || bout.verdict) return;
    if (me.act === "reel" && me.prey) {
      this.pad.a = false;
      const far = Math.hypot(me.tip.x - handOf(this.side).x, me.tip.y - handOf(this.side).y);
      // A harpoon coming for the line: jerk the catch out from under it.
      if (foe.act === "fly" && this.notice("raid", foe.id)) {
        const dx = me.tip.x - foe.tip.x,
          dy = me.tip.y - foe.tip.y;
        const aimed = Math.abs(dx * foe.way.y - dy * foe.way.x) < 75;
        if (aimed && this.knows(0.3, 0.85)) this.after(this.reaction(), () => this.me.act === "reel" && this.tap("b"));
      }
      // Otherwise the yank is only spent when nobody is lining up a theft.
      const watched = foe.act === "charge" || foe.act === "aim";
      if (me.cool <= 0 && !this.busy && this.notice("haul", Math.floor(this.clock * 4)) && (far < 130 || this.chance(watched ? mix(0.4, 0.08, skill) : 0.5))) this.tap("b");
      this.idle = mix(0.35, 0.12, skill) * (0.6 + this.random());
      this.prey = -1;
      return;
    }
    if (me.act !== "aim" && me.act !== "charge") {
      this.pad.a = false;
      this.prey = -1;
      this.idle = mix(0.6, 0.14, skill) * (0.6 + this.random());
      return;
    }
    if ((this.idle -= dt) > 0) return;
    let f = bout.fish.find((o) => o.id === this.prey);
    if (!f || (me.act === "aim" && this.clock - this.began > 1.6)) {
      this.choose();
      f = bout.fish.find((o) => o.id === this.prey);
      this.idle = me.act === "charge" ? 0 : mix(0.2, 0.07, skill);
      if (!f) return;
    }
    const shot = this.solve(f);
    if (!shot) {
      this.prey = -1;
      return;
    }
    const off = shot.angle + this.wobble - me.angle;
    if (Math.abs(off) > 0.02) this.pad.y = Math.sign(off);
    if (me.act === "aim") {
      if (Math.abs(off) < 0.2 + shot.power * 0.25) this.pad.a = true;
    } else {
      const ripe = me.power >= shot.power * mix(0.9, 1, skill) || me.t > 1;
      if (ripe && Math.abs(off) < 0.05 && (!this.fouled(me.angle, shot.far) || !this.knows(0.4, 0.97) || me.t > 1.05)) {
        this.pad.a = false;
        this.prey = -1;
      }
    }
  }
}
