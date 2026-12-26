import { Bout, BoutOptions, Side, clamp, mix, other, toward } from "../core/bout";
import { Mind } from "../core/mind";

/**
 * A round top with the mast through the middle. Fighters stand on the near rim, so a place
 * is an angle: PI is far left, PI / 2 is closest to us, 0 is far right.
 */
export const top = {
  radius: 255,
  low: 0.4,
  high: Math.PI - 0.4,
  body: 0.17,
  spar: 0.1,
  run: 1.55,
  hearts: 3,
  jump: { up: 900, fall: 3100, clear: 40 },
  land: 0.07,
  duck: 0.05,
  /** The longest a crouch lasts. It covers one pass of the high arm, not the whole bout. */
  squat: 0.6,
  dive: -1150,
  /** A shove needs a run-up of `lean` seconds the same way, so it can be seen coming. */
  shove: { lean: 0.35, cool: 2.2, speed: 3.4, stagger: 0.24, brace: 0.42, safe: 0.9 },
  hurt: { for: 0.5, safe: 1.5 },
  /** Spar speed in radians a second, from first turn to last. */
  speed: [2.1, 5.1],
  ramp: 48,
  second: 5,
  reverse: 11,
  swap: 20,
  tell: 0.7,
} as const;

export type Stance = "stand" | "run" | "air" | "land" | "duck" | "stagger" | "hurt" | "win" | "out";
export type Man = {
  side: Side;
  /** Angle on the rim. */
  at: number;
  slide: number;
  way: number;
  lift: number;
  rise: number;
  act: Stance;
  t: number;
  id: number;
  hearts: number;
  cool: number;
  safe: number;
  steady: number;
  hold: number;
  /** Knees gave out: down has to be pressed again. */
  stiff: boolean;
};
export type Spar = {
  kind: "low" | "high";
  a: number;
  way: 1 | -1;
  live: boolean;
};
/** What the boom does when it stops: turn back, or trade its high arm for its low one. */
export type Change = "reverse" | "swap";
const turn = Math.PI * 2;
export const wrap = (a: number) => {
  const n = ((a % turn) + turn) % turn;
  return n > Math.PI ? n - turn : n;
};

export class Dodge extends Bout {
  men: [Man, Man];
  spars: [Spar, Spar];
  /** Share of full speed right now. */
  drive = 0;
  /** Counts down while a change is being announced. */
  tell = 0;
  change: Change = "reverse";
  next: number = top.reverse;
  /** Seconds since the arms last traded heights. */
  swapped = 9;
  constructor(options: BoutOptions) {
    super(options);
    const man = (side: Side): Man => ({
      side, at: side ? 1.08 : Math.PI - 1.08, slide: 0, way: 0, lift: 0, rise: 0, act: "stand", t: 0, id: 0,
      hearts: top.hearts, cool: 0.6, safe: 0, steady: 0, hold: 0, stiff: false,
    });
    this.men = [man(0), man(1)];
    const way = this.random() < 0.5 ? 1 : -1;
    // One boom through the mast: a low arm on one side, a high arm on the other. The low
    // one starts at the back, so the first pass can be watched all the way round.
    this.spars = [
      { kind: "low", a: -Math.PI / 2, way, live: true },
      { kind: "high", a: Math.PI / 2, way, live: false },
    ];
  }
  /** Radians a second at full drive. */
  get pace() {
    return mix(top.speed[0], top.speed[1], clamp(this.time / top.ramp, 0, 1.25));
  }
  /** Seconds until this spar reaches that angle, if nothing changes. */
  due(s: Spar, at: number) {
    if (!s.live || this.tell > 0) return 9;
    const gap = ((((at - s.a) * s.way) % turn) + turn) % turn;
    return Math.max(0, gap - top.spar - top.body * 0.45) / Math.max(0.3, this.pace * Math.max(0.5, this.drive));
  }
  private set(m: Man, act: Stance, hold = 0) {
    m.act = act;
    m.t = 0;
    m.hold = hold;
    m.id++;
  }

  protected tick(dt: number) {
    if (!this.live) return;
    if (this.verdict) {
      for (const m of this.men) {
        m.t += dt;
        m.lift = Math.max(0, m.lift - 500 * dt);
      }
      return;
    }
    this.sweep(dt);
    for (const m of this.men) this.act(m, dt);
    this.meet();
    this.strikes();
  }

  private sweep(dt: number) {
    const [low, high] = this.spars;
    this.swapped += dt;
    // The second arm swings out only while it points away from the fighters.
    if (!high.live && this.time > top.second && Math.sin(high.a) < -0.5) {
      high.live = true;
      this.cue("second");
    }
    if (this.tell > 0) {
      this.tell -= dt;
      this.drive = toward(this.drive, 0, 3.2 * dt);
      if (this.tell <= 0) {
        if (this.change === "reverse") for (const s of this.spars) s.way = s.way > 0 ? -1 : 1;
        else {
          [low.a, high.a] = [high.a, low.a];
          this.swapped = 0;
        }
        this.next = mix(6.5, 3.4, clamp(this.time / 55, 0, 1)) * (0.7 + this.random() * 0.6);
        this.cue("change", { text: this.change });
      }
    } else {
      this.drive = toward(this.drive, 1, 1.8 * dt);
      if ((this.next -= dt) <= 0) {
        this.tell = top.tell;
        this.change = high.live && this.time > top.swap && this.random() < 0.5 ? "swap" : "reverse";
        this.cue("tell", { text: this.change });
      }
    }
    for (const s of this.spars) {
      const before = wrap(s.a - Math.PI / 2);
      s.a = wrap(s.a + s.way * this.drive * this.pace * dt);
      const after = wrap(s.a - Math.PI / 2);
      if (s.live && Math.abs(before) < 0.6 && Math.sign(before) !== Math.sign(after))
        this.cue("whoosh", { x: s.kind === "low" ? 0 : 1, power: clamp(this.pace / 6, 0.3, 1) });
    }
  }

  private act(m: Man, dt: number) {
    const s = m.side,
      pad = this.pads[s];
    m.t += dt;
    m.cool = Math.max(0, m.cool - dt);
    m.safe = Math.max(0, m.safe - dt);
    m.steady = Math.max(0, m.steady - dt);
    if (!pad.b) m.stiff = false;
    // Right on the pad is a smaller angle.
    const push = Math.abs(pad.x) > 0.3 ? -Math.sign(pad.x) : 0;
    m.way = 0;
    const ground = m.act === "stand" || m.act === "run";
    if (ground) {
      if (this.pressed(s, "a", 0.13)) {
        this.set(m, "air");
        m.rise = top.jump.up * (1 + 0.05 * this.edge[s]);
        this.cue("jump", { side: s });
      } else if (pad.b && !m.stiff) {
        this.set(m, "duck");
        this.cue("duck", { side: s });
      } else {
        m.way = push;
        const act = push ? "run" : "stand";
        if (m.act !== act || (push && push !== m.hold)) this.set(m, act, push);
        m.at += push * top.run * dt;
      }
    } else if (m.act === "duck") {
      if (this.pressed(s, "a", 0.13)) {
        this.set(m, "air");
        m.rise = top.jump.up;
        this.cue("jump", { side: s });
      } else if (m.t > top.squat || (!pad.b && m.t > 0.12)) {
        m.stiff = pad.b;
        this.set(m, "stand");
      }
    } else if (m.act === "land") {
      if (m.t >= top.land) this.set(m, pad.b && !m.stiff ? "duck" : "stand");
    } else if (m.act === "stagger" || m.act === "hurt") {
      if (m.t >= m.hold && m.lift <= 0) this.set(m, "stand");
    }
    if (m.act === "air") {
      m.way = push;
      m.at += push * top.run * 0.8 * dt;
      // Down in the air is a drop: the way out of a jump that met the wrong spar.
      if (this.pressed(s, "b", 0.1)) {
        m.rise = Math.min(m.rise, top.dive);
        this.cue("dive", { side: s });
      }
    }
    if (m.lift > 0 || m.rise > 0) {
      m.rise -= top.jump.fall * dt;
      m.lift += m.rise * dt;
      if (m.lift <= 0) {
        m.lift = 0;
        m.rise = 0;
        if (m.act === "air") {
          this.set(m, "land");
          this.cue("land", { side: s });
        }
      }
    }
    m.at += m.slide * dt;
    m.slide = toward(m.slide, 0, 9 * dt);
    m.at = clamp(m.at, top.low, top.high);
  }

  /** Shoulders. A run into someone standing or in the air shoves them; into someone braced, it bounces. */
  private meet() {
    const [a, b] = this.men,
      gap = b.at - a.at,
      near = top.body * 2;
    if (Math.abs(gap) >= near || Math.abs(a.lift - b.lift) > 84) return;
    const toB = Math.sign(gap) || 1;
    const runs = (m: Man, way: number) => m.act === "run" && m.way === way && m.t >= top.shove.lean && m.cool <= 0;
    const ia = runs(a, toB),
      ib = runs(b, -toB);
    if (ia && ib) {
      for (const [m, way] of [[a, -toB], [b, toB]] as const) {
        m.slide = way * top.shove.speed * 0.7;
        m.cool = top.shove.cool * 0.7;
        this.set(m, "stagger", 0.16);
      }
      this.stop(0.05);
      this.cue("clash", { power: 0.5 });
    } else if (ia) this.shove(a, b, toB);
    else if (ib) this.shove(b, a, -toB);
    // Nobody walks through anybody.
    const push = (near - Math.abs(b.at - a.at)) / 2;
    if (push > 0) {
      a.at = clamp(a.at - toB * push, top.low, top.high);
      b.at = clamp(b.at + toB * push, top.low, top.high);
    }
  }
  private shove(m: Man, foe: Man, way: number) {
    if (foe.steady > 0 || foe.act === "hurt") return;
    m.cool = top.shove.cool;
    if (foe.act === "duck") {
      m.slide = -way * top.shove.speed * 0.8;
      this.set(m, "stagger", top.shove.brace);
      this.stop(0.06);
      this.cue("braced", { side: foe.side });
      return;
    }
    const air = foe.lift > 0;
    foe.slide = way * top.shove.speed * (air ? 1.35 : 1);
    if (air) foe.rise = Math.min(foe.rise, top.dive);
    foe.steady = top.shove.safe + top.shove.stagger;
    this.set(foe, "stagger", top.shove.stagger);
    m.slide = -way * 0.9;
    this.stop(0.06);
    this.cue("shove", { side: foe.side, power: air ? 1 : 0.6 });
  }

  private strikes() {
    const struck: Man[] = [];
    for (const s of this.spars) {
      if (!s.live || this.drive < 0.12) continue;
      for (const m of this.men) {
        if (m.safe > 0 || struck.includes(m) || Math.abs(wrap(s.a - m.at)) > top.spar + top.body * 0.45) continue;
        if (s.kind === "low" ? m.lift > top.jump.clear : m.act === "duck" && m.t >= top.duck) continue;
        struck.push(m);
        this.set(m, "hurt", top.hurt.for);
        m.safe = top.hurt.safe;
        m.slide = s.way * 2.6;
        m.rise = 420;
        m.lift = Math.max(m.lift, 1);
        m.hearts--;
        this.score[other(m.side)]++;
        this.cue("hit", { side: m.side, x: s.kind === "low" ? 0 : 1, power: m.hearts <= 0 ? 1 : 0.6 });
      }
    }
    if (!struck.length) return;
    this.stop(0.1);
    if (this.men.every((m) => m.hearts <= 0)) {
      // Both swept by one spar settles nothing.
      for (const m of this.men) {
        m.hearts = 1;
        this.score[other(m.side)]--;
      }
      this.cue("both");
      return;
    }
    const out = this.men.find((m) => m.hearts <= 0);
    if (!out) return;
    this.set(out, "out");
    this.set(this.men[other(out.side)], "win");
    this.end(other(out.side), "Swept off the top");
  }
}

/** Counts the spars in, a little off, and looks for the moment to lean on you. */
export class DodgeMind extends Mind<Dodge> {
  private slip = [0, 0];
  private sleepy = [false, false];
  private planned = [-1, -1];
  private passes = [0, 0];
  private jumped = -1;
  private duckTill = 0;
  private mood = 0;
  private hunting = false;

  private walk = 0;
  /** How often this rival braces when leaned on. */
  private braces = 0;

  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  private bell() {
    return (this.random() + this.random() + this.random() - 1.5) / 0.5;
  }

  protected plan(dt: number) {
    const { bout, me, foe, skill, temper } = this;
    this.pad.x = 0;
    if (!bout.live || bout.verdict) return;
    const [low, high] = bout.spars,
      toLow = bout.due(low, me.at),
      toHigh = bout.due(high, me.at);
    // --- Spars: one judgement per approach, never a perfect one.
    for (const [i, due] of [toLow, toHigh].entries()) {
      if (due > 0.75) {
        this.planned[i] = -1;
        continue;
      }
      if (this.planned[i] === 1) continue;
      this.planned[i] = 1;
      this.passes[i]++;
      // Faster spars are harder to time, for anyone.
      this.slip[i] = this.bell() * mix(0.064, 0.042, skill) * mix(0.8, 1.25, clamp(bout.time / 45, 0, 1));
      this.sleepy[i] = this.chance(mix(0.05, 0.02, skill));
    }
    const ground = me.act === "stand" || me.act === "run" || me.act === "duck";
    if (toLow < 0.2 + this.slip[0] && ground && !this.sleepy[0] && this.jumped !== this.passes[0]) {
      this.jumped = this.passes[0];
      this.duckTill = 0;
      this.pad.b = false;
      this.tap("a", 0.05);
      return;
    }
    if (toHigh < 0.17 + this.slip[1] && !this.sleepy[1]) {
      if (me.act !== "air") this.duckTill = Math.max(this.duckTill, this.clock + toHigh + 0.13);
      // Still in the air with the high arm coming: drop, if this pirate knows the trick.
      else if (this.notice("drop", me.id) && this.knows(0.45, 0.95)) this.tap("b", 0.04);
    }
    if (me.act === "air") return;
    // --- Someone is running at me.
    const gap = foe.at - me.at,
      room = Math.abs(gap) - top.body * 2;
    const charging = foe.act === "run" && Math.sign(foe.way) === -Math.sign(gap) && foe.cool <= 0;
    if (charging && room < 0.42 && this.notice("charge", foe.id) && this.knows(0.3, 0.72)) {
      this.after(this.reaction(), () => {
        if (this.foe.act !== "run" || this.me.act === "air") return;
        if (bout.due(low, this.me.at) > 0.5) this.duckTill = this.clock + 0.32;
        else this.walk = -Math.sign(gap) * 0.25;
      });
    }
    if (foe.act === "duck" && this.hunting && room < 0.3 && this.notice("braced", foe.id)) this.braces = Math.min(3, this.braces + 1);
    this.pad.b = this.clock < this.duckTill;
    if (this.pad.b || !(me.act === "stand" || me.act === "run")) return;

    // --- Footwork.
    if (Math.abs(this.walk) > dt) {
      this.pad.x = -Math.sign(this.walk);
      this.walk -= Math.sign(this.walk) * dt;
      return;
    }
    this.mood -= dt;
    if (this.mood <= 0) {
      this.mood = 0.45 + this.random() * 0.7;
      const danger = Math.min(toLow, toHigh);

      this.hunting = danger > 0.5 && this.chance(mix(0.1, 0.5, temper.bold) * mix(0.7, 1.1, skill));
      if (!this.hunting && this.chance(0.3)) this.walk = (Math.PI / 2 + (this.random() - 0.5) * 1.4 - me.at) * 0.5;
      // Someone who always braces gets leaned at and left alone.
      if (this.hunting && this.braces > 1 && this.chance(temper.sly)) {
        this.hunting = false;
        this.braces -= 1;
        this.walk = Math.sign(gap) * 0.14;
      }
    }
    if (!this.hunting || me.cool > 0 || foe.steady > 0) return;
    if (Math.min(toLow, toHigh) < 0.42) return;
    const travel = Math.max(Math.max(0, room) / top.run, top.shove.lean - (me.act === "run" ? me.t : 0)),
      theirs = Math.min(bout.due(low, foe.at), bout.due(high, foe.at));
    // Arrive just before the spar does. A beginner just runs.
    if (this.skill < 0.25 || travel > 0.35 || (theirs - travel > 0.02 && theirs - travel < mix(0.6, 0.4, skill))) this.pad.x = -Math.sign(gap);
  }
}
