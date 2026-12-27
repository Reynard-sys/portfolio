import { Bout, BoutOptions, Side, clamp, mix, other } from "../core/bout";
import { Mind } from "../core/mind";

/** Heights in world units, times in seconds. A climber is about 150 tall. */
export const rig = {
  ropes: 4,
  gap: 150,
  top: 4400,
  yards: [950, 1950, 2950, 3850],
  clock: 60,
  /** Time from one pull to the next. Clean pulls bring it down. */
  beat: [0.5, 0.37],
  good: 0.085,
  clean: 0.04,
  pull: { clean: 74, good: 62, late: 42, for: 0.15 },
  chain: 8,
  swing: 0.24,
  body: 128,
  slip: { drop: 26, for: 0.34 },
  boot: { wind: 0.36, live: 0.1, rest: 0.4, up: 200, down: 240, side: 96, cool: 3.2, drop: 165, stun: 0.42 },
  block: { warn: 0.8, speed: 640, drop: 120, stun: 0.42 },
  gust: { speed: 430, ride: 1.15, warn: 0.9 },
} as const;

export type Hold = "climb" | "swing" | "slip" | "boot" | "hurt" | "ride" | "win" | "beaten";
export type Aim = "up" | "down" | "left" | "right";

export class Climber {
  rope: number;
  from: number;
  h = 0;
  act: Hold = "climb";
  t = 0;
  id = 0;
  /** Seconds since the last pull. The opening grab is always available. */
  since = 9;
  chain = 0;
  /** Height still owed by the current pull. */
  owed = 0;
  /** Which hand is on top. */
  hand = 0;
  bounce = false;
  aim: Aim = "down";
  struck = false;
  cool = 1.5;
  safe = 0;
  fall = 0;
  stuck = false;
  constructor(readonly side: Side) {
    this.rope = this.from = side ? 2 : 1;
  }
  get beat() {
    return mix(rig.beat[0], rig.beat[1], this.chain / rig.chain);
  }
  /** Where the body is across the ropes, mid-swing included. */
  get lane() {
    if (this.act !== "swing") return this.rope;
    const k = clamp(this.t / rig.swing, 0, 1);
    if (this.bounce) return this.from + (this.rope - this.from) + Math.sin(k * Math.PI) * 0.34 * this.lean;
    return mix(this.from, this.rope, k * k * (3 - 2 * k));
  }
  lean = 0;
}
export type Block = { id: number; rope: number; h: number; wait: number; kind: "block" | "barrel" | "anchor"; hit: boolean };
export type Gust = { id: number; rope: number; h: number; wait: number };
export type Yard = { h: number; open: boolean[] };

export class Climb extends Bout {
  men: [Climber, Climber] = [new Climber(0), new Climber(1)];
  clock: number = rig.clock;
  blocks: Block[] = [];
  gusts: Gust[] = [];
  yards: Yard[];
  private count = 0;
  private nextBlock = 3;
  private nextGust = 6;
  private stick = [0, 0];

  constructor(options: BoutOptions) {
    super(options);
    // Two holes in each yard, never both beside each other, so the routes keep crossing.
    this.yards = rig.yards.map((h) => {
      const pairs = [[0, 2], [1, 3], [0, 3]][Math.floor(this.random() * 3)];
      return { h, open: [0, 1, 2, 3].map((r) => pairs.includes(r)) };
    });
  }
  /** The yard this climber has to get through next. */
  ahead(m: Climber) {
    return this.yards.find((y) => y.h > m.h + 20);
  }
  get leader(): Side {
    return this.men[1].h > this.men[0].h ? 1 : 0;
  }

  private set(m: Climber, act: Hold) {
    m.act = act;
    m.t = 0;
    m.id++;
    m.struck = false;
  }

  protected tick(dt: number) {
    if (!this.live) return;
    if (this.verdict) {
      for (const m of this.men) m.t += dt;
      return;
    }
    this.clock = Math.max(0, this.clock - dt);
    for (const m of this.men) this.act(m, dt);
    this.crowd();
    this.weather(dt);
    const [a, b] = this.men;
    this.score = [Math.round(a.h / 100), Math.round(b.h / 100)];
    const first: Side = b.h > a.h ? 1 : 0;
    if (this.men[first].h >= rig.top) this.finish(first, "First to the crow's nest");
    else if (this.clock <= 0) this.finish(first, "Higher when the bell rang");
  }
  private finish(side: Side, why: string) {
    this.set(this.men[side], "win");
    this.set(this.men[other(side)], "beaten");
    this.end(side, why);
  }

  private act(m: Climber, dt: number) {
    const s = m.side,
      pad = this.pads[s];
    m.t += dt;
    m.since += dt;
    m.cool = Math.max(0, m.cool - dt);
    m.safe = Math.max(0, m.safe - dt);
    const way = Math.abs(pad.x) > 0.4 ? Math.sign(pad.x) : 0,
      push = way && way !== this.stick[s] ? way : 0;
    this.stick[s] = way;

    if (m.owed > 0) {
      const step = Math.min(m.owed, (rig.pull.clean / rig.pull.for) * dt);
      m.owed -= step;
      this.rise(m, step);
    }
    if (m.act === "climb") {
      if (push) return this.swing(m, push);
      if (this.pressed(s, "b", 0.1)) {
        if (m.cool <= 0) return this.boot(m);
        this.cue("tired", { side: s });
      }
      if (this.pressed(s, "a", 0.02)) this.pull(m);
      // A hand left hanging too long loses the run.
      if (m.since > m.beat + 0.5) m.chain = 0;
    } else if (m.act === "swing") {
      if (m.t >= rig.swing) {
        this.set(m, "climb");
        m.since = m.beat * 0.45;
        this.cue("grab", { side: s });
      }
    } else if (m.act === "slip") {
      m.h = Math.max(0, m.h - (rig.slip.drop / rig.slip.for) * dt);
      if (m.t >= rig.slip.for) this.regrip(m);
    } else if (m.act === "hurt") {
      if (m.fall > 0) {
        const step = Math.min(m.fall, 620 * dt);
        m.fall -= step;
        m.h = Math.max(0, m.h - step);
      }
      if (m.fall <= 0 && m.t >= rig.boot.stun) this.regrip(m);
      if (m.h <= 0) m.fall = 0;
    } else if (m.act === "boot") {
      const { wind, live, rest } = rig.boot;
      // Swinging off during the wind-up is the feint.
      if (m.t < wind && push) {
        m.cool = rig.boot.cool * 0.45;
        this.cue("feint", { side: s });
        return this.swing(m, push);
      }
      if (m.t >= wind && m.t < wind + live && !m.struck) this.land(m);
      if (m.t >= wind + live + (m.struck ? 0.04 : rest)) {
        if (!m.struck) m.chain = 0;
        this.regrip(m);
      }
    } else if (m.act === "ride") {
      this.rise(m, rig.gust.speed * dt);
      const foe = this.men[other(s)];
      if (foe.rope === m.rope && foe.act !== "swing" && foe.h > m.h && foe.h - m.h < rig.body + 8) {
        this.knock(foe, 60, "ram");
        foe.h = m.h + rig.body + 8;
        if (!m.stuck) this.set(m, "climb");
      }
      if (push) return this.swing(m, push);
      if (m.t >= rig.gust.ride || m.stuck) this.regrip(m);
    }
  }
  private regrip(m: Climber) {
    this.set(m, "climb");
    m.since = m.beat * 0.35;
  }
  private pull(m: Climber) {
    const off = m.since - m.beat;
    if (off < -rig.good) {
      // Grabbing before the hand is there: that is what mashing is.
      m.chain = 0;
      m.owed = 0;
      this.set(m, "slip");
      this.cue("slip", { side: m.side });
      return;
    }
    const clean = Math.abs(off) <= rig.clean,
      late = off > rig.good;
    m.owed = (clean ? rig.pull.clean : late ? rig.pull.late : rig.pull.good) * (1 + 0.06 * this.edge[m.side]);
    m.chain = late ? Math.max(0, m.chain - 3) : Math.min(rig.chain, m.chain + (clean ? 2 : 1));
    m.since = 0;
    m.hand = 1 - m.hand;
    this.cue("pull", { side: m.side, power: clean ? 1 : late ? 0.2 : 0.6 });
  }
  /** Go up, unless a yard is in the way. */
  private rise(m: Climber, by: number) {
    const lid = this.yards.find((y) => !y.open[m.rope] && y.h - 40 >= m.h - 0.01);
    const cap = lid ? lid.h - 40 : 1e9,
      next = m.h + by;
    const was = m.stuck;
    m.stuck = next >= cap;
    if (m.stuck && !was) this.cue("bump", { side: m.side });
    m.h = Math.min(next, cap);
  }
  private swing(m: Climber, way: number) {
    const to = m.rope + way,
      foe = this.men[other(m.side)];
    m.from = m.rope;
    m.lean = way;
    m.stuck = false;
    const taken = foe.rope === to && foe.act !== "swing" && Math.abs(foe.h - m.h) < rig.body * 0.8;
    m.bounce = to < 0 || to >= rig.ropes || taken;
    if (!m.bounce) m.rope = to;
    this.set(m, "swing");
    this.cue("swing", { side: m.side, power: way });
  }
  private boot(m: Climber) {
    const foe = this.men[other(m.side)],
      up = foe.h - m.h;
    m.aim = foe.rope === m.rope ? (up > 0 ? "up" : "down") : Math.abs(up) < 150 ? (foe.rope > m.rope ? "right" : "left") : up > 0 ? "up" : "down";
    m.cool = rig.boot.cool;
    this.set(m, "boot");
    this.cue("wind", { side: m.side });
  }
  /** Could a kick aimed this way land on that body right now? */
  reaches(m: Climber, foe: Climber, aim: Aim) {
    if (foe.act === "swing" || foe.act === "ride") return false;
    const up = foe.h - m.h,
      over = foe.rope - m.rope;
    if (aim === "down") return !over && up < 0 && up > -rig.boot.down;
    if (aim === "up") return !over && up > 0 && up < rig.boot.up;
    return over === (aim === "right" ? 1 : -1) && Math.abs(up) < rig.boot.side;
  }
  private land(m: Climber) {
    const foe = this.men[other(m.side)];
    if (foe.safe > 0 || !this.reaches(m, foe, m.aim)) return;
    m.struck = true;
    this.stop(0.09);
    this.knock(foe, rig.boot.drop, "kick");
  }
  private knock(m: Climber, drop: number, why: string) {
    this.set(m, "hurt");
    m.fall = Math.min(drop, m.h);
    m.owed = 0;
    m.chain = 0;
    m.stuck = false;
    m.safe = 1.7;
    this.cue(why, { side: m.side, power: 0.7 });
  }
  /** Two on one rope cannot pass, and whoever falls takes the one below along. */
  private crowd() {
    const [a, b] = this.men;
    if (a.rope !== b.rope || a.act === "swing" || b.act === "swing") return;
    const [low, high] = a.h <= b.h ? [a, b] : [b, a];
    if (high.h - low.h >= rig.body) return;
    if (high.act === "hurt" || high.act === "slip") low.h = Math.max(0, high.h - rig.body);
    else low.h = Math.min(low.h, high.h - rig.body);
    if (low.h < 0 || (low.h === 0 && high.h < rig.body)) {
      low.h = 0;
      high.h = rig.body;
    }
    low.owed = 0;
  }

  private weather(dt: number) {
    const lead = Math.max(this.men[0].h, this.men[1].h),
      tail = Math.min(this.men[0].h, this.men[1].h),
      late = clamp(lead / rig.top, 0, 1);
    if ((this.nextBlock -= dt) <= 0 && lead < rig.top - 260) {
      this.nextBlock = mix(2.3, 1.15, late) * (0.8 + this.random() * 0.4);
      const aimed = this.random() < 0.62;
      const rope = aimed ? this.men[this.random() < 0.5 ? 0 : 1].rope : Math.floor(this.random() * rig.ropes);
      if (!this.blocks.some((b) => b.rope === rope && b.wait > 0)) {
        const kind = (["block", "barrel", "anchor"] as const)[Math.floor(this.random() * 3)];
        this.blocks.push({ id: ++this.count, rope, h: 0, wait: rig.block.warn, kind, hit: false });
        this.cue("warn", { x: rope });
      }
    }
    for (const b of this.blocks) {
      if (b.wait > 0) {
        b.wait -= dt;
        b.h = lead + 520;
        continue;
      }
      b.h -= rig.block.speed * dt;
      if (b.hit) continue;
      // The higher body is met first, so a leader can shield the one below.
      for (const m of this.men[0].h > this.men[1].h ? this.men : [this.men[1], this.men[0]]) {
        if (b.hit || m.act === "swing" || m.act === "ride" || m.rope !== b.rope || m.safe > 0) continue;
        if (b.h < m.h + rig.body && b.h > m.h - 20) {
          b.hit = true;
          this.stop(0.07);
          this.knock(m, rig.block.drop, "bonk");
        }
      }
    }
    this.blocks = this.blocks.filter((b) => b.h > tail - 700);
    if ((this.nextGust -= dt) <= 0 && lead < rig.top - 500) {
      this.nextGust = 6.5 + this.random() * 2.5;
      // Wind comes up from the deck, so it always passes the one behind first.
      const rope = Math.floor(this.random() * rig.ropes);
      this.gusts.push({ id: ++this.count, rope, h: Math.max(0, tail - 380), wait: rig.gust.warn });
      this.cue("gust", { x: rope });
    }
    for (const g of this.gusts) {
      if (g.wait > 0) {
        g.wait -= dt;
        g.h = Math.max(g.h, tail - 380);
        continue;
      }
      g.h += rig.gust.speed * dt;
      for (const m of this.men) {
        if (m.rope !== g.rope || (m.act !== "climb" && m.act !== "slip") || Math.abs(g.h - m.h - 40) > 55) continue;
        g.h = 1e9;
        m.owed = 0;
        this.set(m, "ride");
        this.cue("ride", { side: m.side });
      }
    }
    this.gusts = this.gusts.filter((g) => g.h < lead + 600);
  }
}

/** Keeps the rhythm like a person, reads what is above and who is beside them. */
export class ClimbMind extends Mind<Climb> {
  private slack = 0;
  private forPull = -1;
  private pulls = 0;
  private busyUntil = 0;
  private nextKick = 0;
  /** How often this rival's kicks have been dodged lately. */
  private dodged = 0;

  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  private noise(size: number) {
    return (this.random() + this.random() + this.random() - 1.5) * size;
  }
  private go(way: number) {
    if (!way || this.clock < this.busyUntil) return;
    this.pad.x = Math.sign(way);
    this.busyUntil = this.clock + 0.16;
    this.after(0.1, () => (this.pad.x = 0));
  }
  /** Is a block announced or falling on that rope? */
  private threat(rope: number) {
    const { me } = this;
    return this.bout.blocks.some((b) => b.rope === rope && !b.hit && (b.wait > 0 ? b.wait < 0.6 : b.h > me.h));
  }
  /** Which neighbour is the better place to be. */
  private refuge() {
    const { me, bout } = this,
      yard = bout.ahead(me);
    const worth = [-1, 1].map((way) => {
      const to = me.rope + way;
      if (to < 0 || to >= rig.ropes) return -9;
      let n = this.random() * 0.5;
      if (this.threat(to)) n -= 3;
      if (yard && yard.h - me.h < 700) n += yard.open[to] ? 1.2 : -0.6;
      if (this.foe.rope === to && Math.abs(this.foe.h - me.h) < 220) n -= 1.4;
      return n;
    });
    return worth[1] > worth[0] ? 1 : -1;
  }

  protected plan(dt: number) {
    const { me, foe, bout, skill, temper } = this;
    if (!bout.live || bout.verdict) return;
    // --- The rhythm: a hand that lands a little off, less so with practice.
    if (this.forPull !== me.id * 1000 + this.pulls) {
      this.forPull = me.id * 1000 + this.pulls;
      this.slack = this.noise(mix(0.19, 0.137, skill)) + mix(0.024, 0.006, skill);
      if (this.chance(mix(0.06, 0.026, skill))) this.slack -= 0.1;
    }
    if (me.act === "climb" && !this.pad.a && !me.stuck && me.since >= me.beat + this.slack - 0.012) {
      this.tap("a", 0.05);
      this.pulls++;
    }
    // --- What is coming down.
    for (const b of bout.blocks) {
      if (b.wait <= 0 && b.h < me.h) continue;
      if (b.rope === me.rope && this.notice("block" + b.id, me.rope) && this.knows(0.78, 0.98))
        this.after(this.reaction() + (b.wait > 0 ? this.random() * 0.35 : 0), () => {
          if (this.me.rope === b.rope && !b.hit) this.go(this.refuge());
        });
    }
    // --- A boot being raised at me.
    if (foe.act === "boot" && this.notice("boot", foe.id)) {
      const id = foe.id;
      if (bout.reaches(foe, me, foe.aim) && this.knows(0.35, 0.86))
        this.after(this.reaction(0.17), () => {
          if (this.foe.id === id) this.go(foe.aim === "left" ? -1 : foe.aim === "right" ? 1 : this.refuge());
        });
    }
    if (me.act === "boot" && this.notice("result", me.id)) {
      const id = me.id;
      this.after(rig.boot.wind + rig.boot.live, () => {
        if (this.me.id === id) this.dodged = this.dodged * 0.6 + (this.me.struck ? 0 : 1);
      });
      // A rival who always jumps off gets shown the boot and nothing else.
      if (this.dodged > 0.9 && this.chance(temper.sly * skill)) this.after(0.2, () => this.go(this.refuge()));
    }
    if (this.clock < this.busyUntil || me.act !== "climb") return;

    // --- Route: wind first if it is close, then the hole in the next yard.
    const wind = bout.gusts.find((g) => g.h < me.h + 60);
    if (wind && Math.abs(wind.rope - me.rope) <= 2 && !this.threat(wind.rope)) {
      if (this.notice("wind", wind.id)) this.wantWind = this.knows(0.3, 0.92) ? wind.id : -1;
      if (this.wantWind === wind.id && this.clock > this.nextRoute) {
        if (wind.rope !== me.rope) this.go(wind.rope - me.rope);
        this.nextRoute = this.clock + this.reaction();
        return;
      }
      if (this.wantWind === wind.id) return;
    }
    const yard = bout.ahead(me);
    if (yard && !yard.open[me.rope] && yard.h - me.h < mix(170, 460, skill) && this.clock > this.nextRoute) {
      const holes = yard.open.flatMap((o, r) => (o ? [r] : []));
      const cost = (r: number) => Math.abs(r - me.rope) + (foe.rope === r && foe.h > me.h && foe.h - me.h < 420 ? 0.9 : 0);
      const to = holes.sort((p, q) => cost(p) - cost(q))[0];
      this.nextRoute = this.clock + this.reaction() + 0.05;
      if (!this.threat(me.rope + Math.sign(to - me.rope))) return this.go(to - me.rope);
    }
    // Stuck behind someone: go round.
    if (foe.rope === me.rope && foe.h > me.h && foe.h - me.h < rig.body + 30 && this.clock > this.nextRoute) {
      this.nextRoute = this.clock + 0.5;
      if (me.cool > 0 || this.chance(0.5)) return this.go(this.refuge());
    }
    // --- Violence.
    this.nextKick -= dt;
    if (me.cool <= 0 && this.nextKick <= 0 && foe.safe <= 0 && foe.act !== "swing" && !this.busy) {
      const can = (["down", "up", "left", "right"] as const).some((aim) => bout.reaches(me, foe, aim));
      if (can) {
        this.nextKick = mix(0.7, 0.35, skill);
        if (this.chance(mix(0.25, 0.75, temper.bold) * mix(0.6, 1, skill))) this.after(0.1 + this.random() * 0.2, () => this.tap("b"));
      }
    }
  }
  private wantWind = -1;
  private nextRoute = 0;
}
