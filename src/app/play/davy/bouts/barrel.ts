import { Bout, BoutOptions, Side, clamp, ease, mix, other, sat, toward } from "../core/bout";
import { Mind, Temper } from "../core/mind";
import { Late } from "./late";

/**
 * Two pirates on one floating barrel, seen from its end. Both feel the same spin.
 * Running with the spin feeds it, so it always winds up until somebody turns it round.
 */
export const barrel = {
  rounds: 3,
  /** Distance from the top, along the curve, where feet leave the wood. */
  edge: 132,
  run: { top: 345, accel: 1500, idle: 0.84 },
  spin: { feed: 0.9, drag: 1.14, most: 330 },
  /** Pull down the slope, at the start of a round and once it has gone on too long. */
  slope: { calm: 0.6, wild: 3.5, from: 4, to: 14 },
  kick: { wind: 0.42, air: 0.24, cost: 0.38, least: 230, gain: 1.15, cooldown: 0.7 },
  grip: { least: 0.12, drain: 0.7, enter: 0.15, brake: 1.5, stiff: 0.16 },
  breath: { back: 0.17, winded: 0.9 },
  swell: { every: 4.6, warn: 0.95, push: 135 },
  bell: 78,
} as const;

export type Act = "run" | "wind" | "air" | "grip" | "winded" | "fall" | "win" | "back";
export type Roller = {
  /** Offset from the top of the barrel. */
  s: number;
  /** Foot speed over the wood. */
  r: number;
  /** How fast they are really moving: this is what the eye reads. */
  drift: number;
  act: Act;
  t: number;
  id: number;
  breath: number;
  cool: number;
  /** Which side they went over. */
  way: number;
};
const roller = (): Roller => ({ s: 0, r: 0, drift: 0, act: "run", t: 0, id: 0, breath: 1, cool: 0, way: 1 });

export class Barrel extends Bout {
  men: [Roller, Roller] = [roller(), roller()];
  /** Speed of the wood under their feet. Right is positive. */
  spin = 0;
  /** Total turn, for drawing. */
  angle = 0;
  phase: "fight" | "splash" | "back" = "fight";
  since = 0;
  /** The next wave: which way it will push and how long until it lands. */
  swell = { at: 3.4, way: 1 };
  private loser: Side = 0;

  constructor(options: BoutOptions) {
    super(options);
    this.swell.way = this.random() < 0.5 ? -1 : 1;
    this.spin = this.swell.way * 60;
  }
  /** How soaked the wood is, 0 to 1. The wetter it gets, the harder it pulls you off. */
  get wet() {
    return sat((this.since - barrel.slope.from) / (barrel.slope.to - barrel.slope.from));
  }
  get slope() {
    return mix(barrel.slope.calm, barrel.slope.wild, this.wet);
  }
  private set(m: Roller, act: Act) {
    m.act = act;
    m.t = 0;
    m.id++;
  }

  protected tick(dt: number) {
    if (!this.live) return;
    this.since += dt;
    this.angle += this.spin * dt;
    if (this.phase === "splash") {
      this.spin = ease(this.spin, 0, 1.6, dt);
      for (const m of this.men) this.after(m, dt);
      if (this.since > 0.85 && !this.verdict) {
        this.phase = "back";
        this.since = 0;
        for (const m of this.men) this.set(m, "back");
        this.cue("back", { side: this.loser });
      }
      return;
    }
    if (this.phase === "back") {
      this.spin = ease(this.spin, 0, 6, dt);
      for (const m of this.men) { m.t += dt; m.s = ease(m.s, 0, 9, dt); }
      if (this.since > 0.42) {
        for (const m of this.men) { Object.assign(m, { s: 0, r: 0, drift: 0, cool: 0.2, breath: Math.max(m.breath, 0.7) }); this.set(m, "run"); }
        this.phase = "fight";
        this.since = 0;
        this.swell = { at: 3 + this.random(), way: this.random() < 0.5 ? -1 : 1 };
        this.spin = -this.swell.way * 70;
        this.clearInput();
        this.cue("ready");
      }
      return;
    }
    const before = this.swell.at;
    this.swell.at -= dt;
    if (before > barrel.swell.warn && this.swell.at <= barrel.swell.warn) this.cue("swell", { power: this.swell.way });
    if (this.swell.at <= 0) {
      this.spin += this.swell.way * barrel.swell.push;
      this.cue("wave", { power: this.swell.way });
      this.swell = { at: barrel.swell.every * mix(1, 0.6, sat(this.since / 20)) * (0.8 + 0.4 * this.random()), way: this.random() < 0.5 ? -1 : 1 };
    }
    let feed = 0, brake: number = barrel.spin.drag;
    for (const m of this.men) {
      if (m.act === "run" || m.act === "winded") feed += m.r;
      if (m.act === "grip") brake += barrel.grip.brake;
    }
    this.spin = clamp(this.spin + (-barrel.spin.feed * feed - brake * this.spin) * dt, -barrel.spin.most, barrel.spin.most);
    for (const s of [0, 1] as const) this.act(s, dt);
    const out = this.men.map((m) => Math.abs(m.s) > barrel.edge && m.act !== "air");
    // Both over on the same tick: the one further gone loses, so a fall always has an owner.
    if (out[0] || out[1]) this.dunk(out[0] && out[1] ? (Math.abs(this.men[0].s) >= Math.abs(this.men[1].s) ? 0 : 1) : out[0] ? 0 : 1);
    else if (this.time > barrel.bell) this.bell();
  }
  private bell() {
    const [a, b] = this.men, [p, q] = this.score;
    const winner: Side = p !== q ? (p > q ? 0 : 1) : a.breath !== b.breath ? (a.breath > b.breath ? 0 : 1) : 0;
    this.set(this.men[winner], "win");
    this.end(winner, "Steadier at the bell");
  }

  private act(side: Side, dt: number) {
    const m = this.men[side], pad = this.pads[side], { run, kick, grip } = barrel;
    m.t += dt;
    m.cool = Math.max(0, m.cool - dt);
    const x = clamp(pad.x, -1, 1), tired = m.act === "winded" ? 0.8 : 1;
    // With the stick at rest the feet still half keep up, so standing still is slow trouble and not a sudden fall.
    const want = Math.abs(x) > 0.15 ? x * run.top * tired : -this.spin * run.idle;
    if (m.act !== "grip") m.breath = Math.min(1, m.breath + barrel.breath.back * (1 + 0.1 * this.edge[side]) * dt * (m.act === "run" ? 1 : 0.4));
    switch (m.act) {
      case "run":
      case "winded":
        m.r = toward(m.r, want, run.accel * dt);
        if (m.act === "winded") { if (m.t > barrel.breath.winded) this.set(m, "run"); break; }
        if (pad.b && m.breath > grip.least && m.cool < 0.45) this.hold(side);
        else if (!m.cool && m.breath >= kick.cost && this.pressed(side, "a")) {
          this.set(m, "wind");
          this.cue("wind", { side });
        } else if (!m.cool && m.breath < kick.cost && this.pressed(side, "a")) {
          // Swinging a tired leg is worse than keeping it down.
          this.set(m, "winded");
          this.cue("winded", { side });
        }
        break;
      case "wind":
        m.r = toward(m.r, -this.spin * run.idle, run.accel * 0.6 * dt);
        // Drop the kick into a grip: they brace for a turn that never comes.
        if (this.pressed(side, "b")) { this.hold(side); this.cue("feint", { side }); }
        else if (m.t >= kick.wind) {
          const way = -Math.sign(this.spin || 1), power = Math.max(kick.least, Math.abs(this.spin) * kick.gain);
          this.cue("kick", { side, power: sat(Math.abs(this.spin) / barrel.spin.most) });
          this.spin = way * power;
          m.breath -= kick.cost;
          m.cool = kick.cooldown;
          this.set(m, "air");
          this.stop(0.05);
        }
        break;
      case "air":
        // In the air the wood cannot carry them, and they land already running the new way.
        m.r = -this.spin;
        m.drift = -m.s * 2.2;
        m.s += m.drift * dt;
        if (m.t >= kick.air) { this.set(m, "run"); this.cue("land", { side }); }
        return;
      case "grip":
        m.breath -= grip.drain * dt;
        m.r = -this.spin;
        m.drift = ease(m.drift, 0, 22, dt);
        m.s += m.drift * dt;
        if (m.breath <= 0) {
          m.breath = 0;
          this.set(m, "winded");
          this.cue("winded", { side });
        } else if (!pad.b && m.t > grip.stiff) this.set(m, "run");
        return;
    }
    m.drift = this.spin + m.r + this.slope * m.s;
    m.s += m.drift * dt;
  }
  private hold(side: Side) {
    // Grabbing on costs breath at once, so holding at every raised foot runs dry.
    this.men[side].breath = Math.max(0, this.men[side].breath - barrel.grip.enter);
    this.set(this.men[side], "grip");
    this.cue("grip", { side });
  }
  private dunk(side: Side) {
    const m = this.men[side], foe = this.men[other(side)];
    m.way = Math.sign(m.s) || 1;
    m.drift = m.way * clamp(Math.abs(m.drift), 150, 420);
    this.set(m, "fall");
    this.set(foe, "win");
    this.loser = side;
    this.phase = "splash";
    this.since = 0;
    this.score[other(side)]++;
    const last = this.score[other(side)] >= barrel.rounds;
    this.stop(last ? 0.14 : 0.08);
    this.cue("dunk", { side, power: last ? 1 : 0.5 });
    if (last) this.end(other(side), "Dunked them three times");
  }
  private after(m: Roller, dt: number) {
    m.t += dt;
    if (m.act === "fall") m.s += m.drift * dt * (m.t < 0.6 ? 1 : 0);
    else m.s = ease(m.s, 0, 4, dt);
  }
}

type Sight = { me: Roller; foe: Roller; spin: number; swell: number };

export class BarrelMind extends Mind<Barrel> {
  private eyes = new Late<Sight>();
  private lag: number;
  private holdUntil = 0;
  private nextKick = 0;
  private bluff = false;
  private wander = 0;
  private wanderAt = 0;
  /** How often they grab on when this foot goes up, and when it last did. */
  private clings = 0;
  private raised = -9;
  /** How often their wind-ups turned out to be bluffs. */
  private doubt = 0;

  constructor(bout: Barrel, side: Side, skill: number, temper: Temper, seed: string) {
    super(bout, side, skill, temper, seed);
    this.lag = mix(0.29, 0.232, skill);
    this.nextKick = 1.5 + this.random();
  }
  protected plan() {
    const { bout, side, skill, temper } = this, me = bout.men[side];
    this.eyes.push({ me: { ...me }, foe: { ...bout.men[other(side)] }, spin: bout.spin, swell: bout.swell.at < barrel.swell.warn ? bout.swell.way : 0 });
    if (bout.phase !== "fight" || !bout.live) {
      this.forget();
      this.pad.a = this.pad.b = false;
      this.pad.x = 0;
      this.holdUntil = 0;
      this.nextKick = this.clock + 1.4 + this.random() * 1.6;
      return;
    }
    const { me: self, foe, spin, swell } = this.eyes.see(this.lag);

    // Feet: run against what was felt a moment ago, corrected toward the top.
    if (this.clock > this.wanderAt) {
      this.wanderAt = this.clock + 0.25 + this.random() * 0.5;
      this.wander = (this.random() + this.random() - 1) * mix(70, 20, sat(skill * 1.6));
    }
    const guess = self.s + self.drift * this.lag * mix(0.35, 0.9, skill);
    const want = -spin - (guess - this.wander + swell * 20 * skill) * mix(2.7, 3.7, skill);
    this.pad.x = clamp(want / barrel.run.top, -1, 1);
    if (Math.abs(this.pad.x) < 0.16) this.pad.x = 0.17 * (Math.sign(this.pad.x) || 1);

    // A foot goes up: hold on, unless they have cried wolf too often.
    if (foe.act === "wind" && this.notice("wind", foe.id)) {
      const danger = Math.abs(spin) > 90;
      if (danger && this.chance(mix(0.42, 0.9, sat(skill * 1.4))) && !this.chance(this.doubt * 0.5)) {
        const wait = Math.max(0.02, barrel.kick.wind - foe.t - this.lag - mix(0.02, 0.1, this.random()) + (this.random() - 0.5) * mix(0.24, 0.1, sat(skill * 1.4)));
        this.after(wait, () => (this.holdUntil = this.clock + mix(0.5, 0.36, skill) + this.random() * 0.14));
      }
    }
    if (foe.act === "grip" && this.notice("dropped", foe.id)) this.doubt = sat(this.doubt * 0.8 + 0.12);
    if (foe.act === "grip" && this.notice("cling", foe.id) && this.clock - this.raised < 0.8) this.clings = mix(this.clings, 1, 0.3);
    if (foe.act === "air" && this.notice("kicked", foe.id)) this.doubt *= 0.5;
    // Nearly gone: grab on.
    if (Math.abs(guess) > barrel.edge * mix(0.95, 0.74, skill) && Math.sign(self.drift) === Math.sign(self.s) && this.notice("slip", Math.floor(this.clock / 0.7)) && this.knows(0.45, 0.95))
      this.holdUntil = Math.max(this.holdUntil, this.clock + 0.2 + 0.12 * this.random());

    if (me.act === "wind" && this.bluff && me.t > 0.24) {
      this.bluff = false;
      this.holdUntil = this.clock + 0.17;
    }
    const kicking = me.act === "wind" && !this.bluff;
    this.pad.b = this.clock < this.holdUntil && !(kicking && me.t > 0.3) && me.breath > 0.02;

    if (this.clock > this.nextKick && me.act === "run" && !me.cool && !this.pad.b && me.breath > barrel.kick.cost + mix(0, 0.22, temper.patient)) {
      const fast = Math.abs(spin), steady = Math.abs(guess) < 62;
      // Best when they are running hard, leaning the way the turn will throw them, or out of breath to hold on with.
      const lean = -Math.sign(spin) * foe.s / barrel.edge, spent = foe.breath < 0.2 || foe.act === "winded";
      const worth = fast / 260 + lean * 0.9 * skill + (spent ? 0.45 * skill : 0) - (foe.act === "grip" ? 0.6 * skill : 0);
      if (steady && worth > mix(0.98, 0.62, temper.bold)) {
        // Someone who grabs on at every raised foot is spending breath: show them the foot until they have none, then kick.
        this.bluff = !spent && me.breath > 0.4 && me.breath > foe.breath - 0.15 && this.chance(0.06 + 0.3 * temper.sly * skill + 0.7 * skill * this.clings);
        this.tap("a");
        this.raised = this.clock;
        this.clings *= 0.9;
        this.nextKick = this.clock + mix(2.6, 1.5, temper.bold) * (0.6 + 0.8 * this.random()) * (this.bluff ? mix(1, 0.3, skill) : 1);
      } else this.nextKick = this.clock + mix(0.3, 0.08, skill);
    }
  }
}
