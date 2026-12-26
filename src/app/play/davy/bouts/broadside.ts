import { Bout, BoutOptions, Side, clamp, mix, other, sat, toward } from "../core/bout";
import { Mind } from "../core/mind";

/** Distances in world units, times in seconds, angles in degrees above the horizon. */
export const guns = {
  water: 400,
  home: [160, 770] as const,
  band: 130,
  sail: 160,
  /** The current carries both ships about, so one memorised shot never keeps landing. */
  current: 62,
  hull: 9,
  /** Half length of the hull, and deck height above the water. */
  half: 78,
  deck: 62,
  gravity: 620,
  slow: 320,
  fast: 900,
  charge: 0.78,
  low: 14,
  high: 70,
  turn: 46,
  reload: 1.25,
  clock: 60,
  /** After this the sea is up: guns load faster and the swell doubles. */
  storm: 38,
  wind: { first: 7, every: 8, warn: 1.1, force: 185 },
  grape: { cool: 5, for: 0.22, reach: 116, load: 0.55 },
  /** A ball falling at least this steeply goes through the deck. */
  plunge: 52,
  crate: { first: 9, every: 13, fall: 62, size: 36 },
  torn: 6,
} as const;

export type Ball = { id: number; side: Side; x: number; y: number; vx: number; vy: number; chain: boolean; trail: [number, number][]; age: number };
export type Crate = { x: number; y: number; gift: "chain" | "repair"; id: number };
export class Ship {
  x: number;
  vx = 0;
  hull: number = guns.hull;
  angle = 38;
  /** Seconds A has been held. -1 when not charging. */
  hold = -1;
  load = 0;
  loadFor: number = guns.reload;
  grape = 0;
  burst = 0;
  torn = 0;
  stun = 0;
  chain = false;
  /** Path of the last ball fired: the thing to correct from. */
  last: [number, number][] = [];
  holes: number[] = [];
  shots = 0;
  sunk = 0;
  /** Phase and pace of the current under this ship. */
  tide = [0, 1];
  constructor(readonly side: Side) {
    this.x = guns.home[side];
  }
  get face() {
    return this.side ? -1 : 1;
  }
}
/** Power swings up and back down while A is held, so the release is the shot. */
export const powerAt = (hold: number) => {
  const k = (hold / guns.charge) % 2;
  return k < 1 ? k : 2 - k;
};
export const speedAt = (power: number) => mix(guns.slow, guns.fast, sat(power));

export class Broadside extends Bout {
  ships: [Ship, Ship] = [new Ship(0), new Ship(1)];
  balls: Ball[] = [];
  crate: Crate | null = null;
  wind = 0;
  /** The wind that is about to blow, shown by the flag for a second before it does. */
  nextWind: number | null = null;
  private windAt: number = guns.wind.first;
  private crateAt: number = guns.crate.first;
  clock: number = guns.clock;
  sudden = false;
  stormy = false;
  private ids = 0;

  constructor(options: BoutOptions) {
    super(options);
    this.wind = (this.random() < 0.5 ? -1 : 1) * mix(0.15, 0.45, this.random());
    for (const s of this.ships) {
      s.tide = [this.random() * 6.3, mix(0.5, 0.85, this.random())];
      s.angle = mix(24, 56, this.random());
      s.x += (this.random() * 2 - 1) * guns.band * 0.9;
    }
  }
  swell(x: number, t = this.time) {
    const size = this.stormy ? 15 : 8;
    return Math.sin(t * 1.25 + x * 0.006) * size;
  }
  muzzle(s: Ship) {
    const a = (s.angle * Math.PI) / 180;
    return { x: s.x + s.face * (52 + Math.cos(a) * 46), y: guns.water + this.swell(s.x) - guns.deck - 20 - Math.sin(a) * 46 };
  }
  private fire(s: Ship) {
    const power = powerAt(s.hold),
      v = speedAt(power),
      a = (s.angle * Math.PI) / 180,
      at = this.muzzle(s);
    s.hold = -1;
    s.loadFor = guns.reload * (this.stormy ? 0.72 : 1) * (1 - 0.1 * this.edge[s.side]);
    s.load = s.loadFor;
    s.shots++;
    const trail: [number, number][] = [[at.x, at.y]];
    s.last = trail;
    this.balls.push({ id: ++this.ids, side: s.side, ...at, vx: Math.cos(a) * v * s.face, vy: -Math.sin(a) * v, chain: s.chain, trail, age: 0 });
    s.chain = false;
    s.vx -= s.face * 46 * power;
    this.cue("fire", { side: s.side, x: at.x, y: at.y, power });
  }

  protected tick(dt: number) {
    if (this.verdict) {
      for (const s of this.ships) if (s.hull <= 0) s.sunk += dt;
      this.fly(dt);
      return;
    }
    if (!this.live) return;
    this.weather(dt);
    if (!this.sudden && (this.clock -= dt) <= 0) {
      this.clock = 0;
      const [a, b] = this.ships;
      if (a.hull !== b.hull) return this.end(a.hull > b.hull ? 0 : 1, "On hull left when the bell rang");
      this.sudden = true;
      this.cue("sudden");
    }
    for (const s of this.ships) this.crew(s, dt);
    this.fly(dt);
  }
  private weather(dt: number) {
    if (!this.stormy && this.time > guns.storm) {
      this.stormy = true;
      this.cue("storm");
    }
    if (this.nextWind === null && this.time > this.windAt - guns.wind.warn) {
      // Always a real change, or the warning teaches people to ignore it.
      let next = this.wind;
      while (Math.abs(next - this.wind) < 0.45) next = this.random() * 2 - 1;
      this.nextWind = next;
      this.cue("flag", { power: next });
    }
    if (this.nextWind !== null && this.time > this.windAt) {
      this.wind = this.nextWind;
      this.nextWind = null;
      this.windAt = this.time + guns.wind.every;
      this.cue("wind", { power: this.wind });
    }
    const c = this.crate;
    if (!c && this.time > this.crateAt) {
      this.crate = { x: 465 + (this.random() - 0.5) * 110, y: -110, gift: this.random() < 0.5 ? "chain" : "repair", id: ++this.ids };
      this.cue("crate");
    } else if (c) {
      c.y += guns.crate.fall * dt;
      c.x = clamp(c.x + this.wind * 26 * dt, 350, 580);
      if (c.y > guns.water) this.dropCrate("lost");
    }
  }
  private dropCrate(kind: string, side?: Side) {
    const c = this.crate!;
    this.cue(kind, { side, x: c.x, y: c.y, text: c.gift });
    this.crate = null;
    this.crateAt = this.time + guns.crate.every;
  }

  private crew(s: Ship, dt: number) {
    const pad = this.pads[s.side];
    s.grape = Math.max(0, s.grape - dt);
    s.burst = Math.max(0, s.burst - dt);
    s.torn = Math.max(0, s.torn - dt);
    s.stun = Math.max(0, s.stun - dt);
    const loading = s.load > 0;
    s.load = Math.max(0, s.load - dt * (s.stun > 0 ? 0.2 : 1));
    if (loading && !s.load) this.cue("loaded", { side: s.side, x: s.x });
    const drift = Math.cos(this.time * s.tide[1] + s.tide[0]) * guns.current * (this.stormy ? 1.35 : 1);
    const want = s.torn > 0 || Math.abs(pad.x) < 0.3 ? drift : Math.sign(pad.x) * guns.sail;
    s.vx = toward(s.vx, want, 420 * dt);
    s.x += s.vx * dt;
    const home = guns.home[s.side];
    if (Math.abs(s.x - home) > guns.band) {
      s.x = clamp(s.x, home - guns.band, home + guns.band);
      s.vx = 0;
    }
    if (s.stun > 0) {
      s.hold = -1;
      return;
    }
    if (Math.abs(pad.y) > 0.3) s.angle = clamp(s.angle - pad.y * guns.turn * dt, guns.low, guns.high);
    if (s.hold >= 0) {
      s.hold += dt;
      if (!pad.a) this.fire(s);
    } else if (!s.load && this.waiting(s.side, "a", 0.3) && pad.a) {
      this.pressed(s.side, "a", 0.3);
      s.hold = 0;
      this.cue("charge", { side: s.side });
    }
    if (this.waiting(s.side, "b", 0.1) && !s.grape) {
      this.pressed(s.side, "b", 0.1);
      s.grape = guns.grape.cool;
      s.burst = guns.grape.for;
      s.hold = -1;
      s.load = Math.max(s.load, guns.grape.load);
      s.loadFor = Math.max(s.load, guns.grape.load);
      this.cue("grape", { side: s.side, ...this.screen(s) });
    }
  }
  /** Centre of the grapeshot cloud. */
  screen(s: Ship) {
    return { x: s.x + s.face * 52, y: guns.water - guns.deck - 105 };
  }

  private fly(dt: number) {
    for (const b of this.balls) {
      b.vx += this.wind * guns.wind.force * dt;
      b.vy += guns.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.age += dt;
      const end = b.trail[b.trail.length - 1];
      if (Math.hypot(b.x - end[0], b.y - end[1]) > 19) b.trail.push([b.x, b.y]);
    }
    const gone = new Set<Ball>();
    if (!this.verdict) {
      const [p, q] = [this.balls.filter((b) => !b.side), this.balls.filter((b) => b.side)];
      for (const a of p) for (const b of q) if (!gone.has(a) && !gone.has(b) && Math.hypot(a.x - b.x, a.y - b.y) < 20) {
        gone.add(a).add(b);
        this.stop(0.08);
        this.cue("collide", { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
    }
    for (const b of this.balls) if (!gone.has(b) && this.land(b)) gone.add(b);
    if (gone.size) this.balls = this.balls.filter((b) => !gone.has(b));
  }
  private land(b: Ball) {
    const foe = this.ships[other(b.side)];
    if (!this.verdict) {
      const c = this.crate;
      if (c && Math.hypot(b.x - c.x, b.y - c.y - 14) < guns.crate.size) {
        const s = this.ships[b.side];
        if (c.gift === "chain") s.chain = true;
        else s.hull = Math.min(guns.hull, s.hull + 2);
        this.dropCrate("gift", b.side);
        return true;
      }
      const g = this.screen(foe);
      if (foe.burst > 0 && Math.hypot(b.x - g.x, b.y - g.y) < guns.grape.reach) {
        this.stop(0.05);
        this.cue("shot-down", { side: foe.side, x: b.x, y: b.y });
        return true;
      }
      const top = guns.water + this.swell(foe.x) - guns.deck,
        off = b.x - foe.x;
      const hull = Math.abs(off) < guns.half && b.y > top,
        body = Math.abs(off + foe.face * 22) < 15 && b.y > top - 58,
        sail = b.chain && Math.abs(off) < 64 && b.y > top - 250;
      if (hull || body || sail) {
        const steep = (Math.atan2(b.vy, Math.abs(b.vx)) * 180) / Math.PI;
        const damage = !b.chain && steep > guns.plunge ? 2 : 1;
        foe.hull = Math.max(0, foe.hull - damage);
        foe.holes.push(clamp(off * foe.face, -70, 70));
        foe.vx += Math.sign(b.vx) * 40;
        if (body && !hull) foe.stun = 0.75;
        if (b.chain) foe.torn = guns.torn;
        const last = foe.hull <= 0 || this.sudden;
        if (last) foe.hull = 0;
        this.stop(last ? 0.22 : damage > 1 ? 0.12 : 0.08);
        this.cue("hit", { side: foe.side, x: b.x, y: Math.min(b.y, top + 24), power: last ? 1 : damage / 3, text: b.chain ? "chain" : damage > 1 ? "plunge" : body && !hull ? "crew" : "" });
        this.score[b.side] = guns.hull - foe.hull;
        if (last) this.end(b.side, foe.hull <= 0 && !this.sudden ? "Sent to the bottom" : "The last ball decided it");
        return true;
      }
    }
    if (b.y > guns.water + 6) {
      const past = (b.x - foe.x) * foe.face * -1;
      this.cue("splash", { side: b.side, x: b.x, y: guns.water, power: Math.abs(past), text: past > 0 ? "long" : "short" });
      return true;
    }
    return b.x < -900 || b.x > 1900;
  }
}

/** Where a ball comes down to height `y`, using only what anyone can see. */
export function landing(x: number, y: number, vx: number, vy: number, wind: number, down: number) {
  const g = guns.gravity,
    t = (-vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * (down - y)))) / g;
  return { t, x: x + vx * t + 0.5 * wind * guns.wind.force * t * t };
}

export class BroadsideMind extends Mind<Broadside> {
  /** How far off this gunner's feel for the range is, in world units. Shrinks with every splash they see. */
  private error = 0;
  private sensed = 0;
  private aim = 40;
  private release = -1;
  private stuck = 0;
  private wait = 0.4;
  private flee = 0;
  private fleeWay = 0;
  private restless = 4;
  /** Where in its band this ship means to sit. A good captain moves after being ranged. */
  private berth = 0;
  /** Where their last few shots came down: the water to stay out of. */
  private falls: number[] = [];
  private feltWind = 0;
  private range = 0;

  private get me() {
    return this.bout.ships[this.side];
  }
  private get foe() {
    return this.bout.ships[other(this.side)];
  }
  private bell() {
    return (this.random() + this.random() + this.random() - 1.5) / 0.5;
  }
  /** Power needed at this angle to drop a ball on `x`. */
  private solve(angle: number, x: number) {
    const { me, bout } = this,
      a = (angle * Math.PI) / 180,
      at = bout.muzzle(me);
    let low = 0,
      high = 1;
    for (let i = 0; i < 12; i++) {
      const p = (low + high) / 2,
        v = speedAt(p);
      const far = landing(at.x, at.y, Math.cos(a) * v * me.face, -Math.sin(a) * v, bout.wind, guns.water - 45).x;
      if ((x - far) * me.face > 0) low = p;
      else high = p;
    }
    return (low + high) / 2;
  }
  /** Angle and power that pass through the crate as it falls. */
  private crateShot() {
    const { me, bout } = this,
      c = bout.crate!;
    let best = { miss: 1e9, angle: 40, power: 0.5 };
    const at = bout.muzzle(me);
    for (let angle = 26; angle <= 66; angle += 5) for (let p = 0.2; p <= 1; p += 0.05) {
      const a = (angle * Math.PI) / 180,
        v = speedAt(p),
        lag = Math.abs(angle - me.angle) / guns.turn + p * guns.charge + 0.1;
      for (let t = 0.15; t < 1.3; t += 0.08) {
        const x = at.x + Math.cos(a) * v * me.face * t + 0.5 * bout.wind * guns.wind.force * t * t,
          y = at.y - Math.sin(a) * v * t + 0.5 * guns.gravity * t * t;
        const miss = Math.hypot(x - c.x - bout.wind * 26 * (t + lag), y - c.y - 14 - guns.crate.fall * (t + lag));
        if (miss < best.miss) best = { miss, angle, power: p };
      }
    }
    return best;
  }

  protected plan(dt: number) {
    const { bout, me, foe } = this;
    if (!this.range) {
      this.range = 1;
      this.error = this.bell() * mix(280, 120, this.skill);
      this.sensed = foe.x;
      this.feltWind = bout.wind;
    }
    if (bout.verdict) return;
    // --- Incoming: read the arc late, then slip it, shoot it, or trust the hull.
    for (const b of bout.balls) {
      if (b.side === this.side || b.vy < -160 || !this.notice("ball" + b.id, b.id)) continue;
      this.after(this.reaction(), () => {
        if (!bout.balls.includes(b)) return;
        const fall = landing(b.x, b.y, b.vx, b.vy, bout.wind, guns.water - 50),
          x = fall.x + this.bell() * mix(46, 14, this.skill),
          off = x - me.x;
        if (Math.abs(off) > guns.half + 20 || !this.knows(0.25, 0.95)) return;
        const way = off > 0 ? -1 : 1,
          room = guns.band - way * (me.x - guns.home[this.side]),
          need = guns.half + 14 - Math.abs(off);
        const canSlip = !me.torn && room > need && fall.t * guns.sail * 0.75 > need;
        if (!me.grape && (!canSlip || this.chance(0.35))) {
          const screen = bout.screen(me);
          // Time until it enters the cloud, judged by eye.
          const due = Math.max(0, landing(b.x, b.y, b.vx, b.vy, bout.wind, screen.y - 40).t - 0.05);
          this.after(due + this.bell() * mix(0.16, 0.05, this.skill), () => this.tap("b"));
        } else if (canSlip) {
          this.fleeWay = way;
          this.flee = Math.min(fall.t + 0.05, need / guns.sail + 0.35);
        }
      });
    }
    // --- Where are they ranging? Sit somewhere else. The player can do exactly the same.
    for (const b of bout.balls) if (b.side !== this.side && b.vy > 0 && this.notice("fall" + b.id, b.id)) {
      const fall = landing(b.x, b.y, b.vx, b.vy, bout.wind, guns.water - 50);
      this.after(fall.t + this.reaction(), () => {
        this.falls = [...this.falls, fall.x - guns.home[this.side]].slice(-3);
        if (!this.knows(0.12, 0.95)) return;
        const mean = this.falls.reduce((n, x) => n + x, 0) / this.falls.length;
        if (Math.abs(mean - this.berth) > 100) return;
        // Leave by the near side unless that runs out of water.
        const edge = guns.band * 0.95,
          near = this.berth > mean ? 1 : -1,
          way = near * mean + 100 > edge ? -near : near;
        this.berth = clamp(mean + way * mix(105, 160, this.random()), -edge, edge);
      });
    }
    // --- Spotting the fall of shot: each splash halves the error or better.
    for (const c of bout.balls) if (c.side === this.side && c.vy > 0 && this.notice("mine" + c.id, c.id)) {
      const left = landing(c.x, c.y, c.vx, c.vy, bout.wind, guns.water).t;
      this.after(left + 0.15, () => (this.error = this.error * mix(0.85, 0.3, this.skill) + this.bell() * mix(150, 42, Math.sqrt(this.skill))));
    }
    if (Math.abs(bout.wind - this.feltWind) > 0.05) {
      const shift = (bout.wind - this.feltWind) * guns.wind.force * 0.9;
      this.feltWind = bout.wind;
      this.error += shift * mix(0.95, 0.3, this.skill) + this.bell() * mix(80, 25, this.skill);
    }
    // --- Sailing.
    if (this.flee > 0) {
      this.flee -= dt;
      this.pad.x = this.fleeWay;
    } else {
      const was = this.pad.x;
      this.pad.x = 0;
      if ((this.restless -= dt) < 0) {
        this.restless = mix(8, 4.5, this.skill) * (0.7 + this.random() * 0.6);
        if (this.chance(0.3 + 0.5 * this.temper.sly)) this.berth = (this.random() * 2 - 1) * guns.band * 0.8;
      }
      const gap = guns.home[this.side] + this.berth - me.x;
      if (Math.abs(gap) > (was ? 8 : 26) && this.release < 0) this.pad.x = Math.sign(gap);
    }
    // --- Gunnery.
    if (this.release >= 0) {
      this.pad.y = 0;
      // The rival judges the needle with a human hand, not a stopwatch.
      this.stuck = me.hold < 0 ? this.stuck + dt : 0;
      if (this.stuck > 0.3) {
        // Knocked off the gun mid-charge: let go and start again.
        this.pad.a = false;
        this.release = -1;
        this.stuck = 0;
        this.wait = 0.1;
      }
      else if (me.hold >= this.release) {
        this.pad.a = false;
        this.release = -1;
        this.wait = mix(0.7, 0.08, Math.sqrt(this.skill)) * (0.6 + this.random() * 0.9);
      }
      return;
    }
    if (me.load > 0.25 || me.stun > 0) {
      this.pad.y = 0;
      return;
    }
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) {
        const { bold, patient } = this.temper;
        const lob = this.chance(0.18 + 0.4 * patient * this.skill + (foe.torn > 0 ? 0.35 : 0));
        this.aim = lob ? mix(60, 67, this.random()) : mix(48, 27, bold) + (this.random() - 0.5) * 12;
        this.sensed = foe.x + foe.vx * mix(0, 1.4, this.skill * this.random());
      }
      return;
    }
    const wantCrate = !!bout.crate && bout.crate.y > 0 && bout.crate.y < 250 && this.notice("crate", bout.crate.id) && this.knows(0.25, 0.7);
    if (wantCrate) {
      const shot = this.crateShot();
      if (shot.miss < 24) {
        this.aim = shot.angle + this.bell() * mix(3, 1, this.skill);
        this.crateAim = shot.power + this.bell() * mix(0.05, 0.02, this.skill);
      }
    }
    if (Math.abs(me.angle - this.aim) > 1.2) {
      this.pad.y = me.angle < this.aim ? -1 : 1;
      return;
    }
    this.pad.y = 0;
    const power = this.crateAim ?? this.solve(this.aim, this.sensed + this.error * me.face);
    this.crateAim = null;
    this.release = clamp(power * guns.charge + this.bell() * mix(0.045, 0.02, this.skill), 0.04, guns.charge * 0.99);
    this.pad.a = true;
  }
  private crateAim: number | null = null;
}
