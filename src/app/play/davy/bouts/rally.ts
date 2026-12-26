import { Bout, Pad, Side, clamp, mix, other, sat } from "../core/bout";
import { Mind } from "../core/mind";

/** Distances in world units, heights measured up from the planks. A pirate stands 172 tall. */
export const court = {
  wide: 780,
  /** Top and bottom of the keg's travel, at its centre. */
  low: 30,
  high: 300,
  /** A swing reaches this far ahead and this high. */
  reach: 104,
  zone: 196,
  near: 45,
  /** Nobody may crowd the middle: from here the next keg still takes `least` seconds to arrive. */
  far: 280,
  least: 0.38,
  run: 420,
  goal: 5,
  serve: 1.7,
  /** Seconds of fuse in a rally. Holding the keg burns it this many times faster. */
  fuse: 13,
  burn: 4.5,
  speed: { first: 440, gain: 1.11, top: 1250, max: 1450, perfect: 1.35 },
  swing: { live: 0.13, stance: 0.55, rest: 0.24 },
  throwing: 0.1,
  fake: 0.3,
  /** Where each aimed shot forces the other pirate to stand, measured from their own wall. */
  deep: 148,
  short: 250,
} as const;

export type Act = "ready" | "swing" | "stance" | "rest" | "hold" | "throw" | "fake" | "hurt" | "win";
export type Shot = "up" | "straight" | "down" | "lobDeep" | "lobShort";

export class Batter {
  x: number;
  readonly face: 1 | -1;
  act: Act = "ready";
  t = 0;
  moving = 0;
  button: "a" | "b" = "a";
  /** Rises with every new act. */
  id = 0;
  held = 0;
  constructor(readonly side: Side) {
    this.x = side ? court.wide - 190 : 190;
    this.face = side ? -1 : 1;
  }
  /** Distance from the wall this pirate defends. */
  get depth() {
    return this.side ? court.wide - this.x : this.x;
  }
}
export type Keg = {
  x: number;
  h: number;
  vx: number;
  vh: number;
  /** Set while it is a lob: gravity, and where it will land. */
  pull: number;
  land: number;
  /** Who it is flying at, or who is holding it. */
  to: Side;
  held: boolean;
  live: boolean;
};

/** Bounce one step. Shared by the bout and by anyone reading the path ahead. */
export function drift(k: { x: number; h: number; vx: number; vh: number; pull: number }, dt: number) {
  k.x += k.vx * dt;
  k.h += k.vh * dt;
  k.vh -= k.pull * dt;
  if (k.pull) return 0;
  if (k.h < court.low) {
    k.h = 2 * court.low - k.h;
    k.vh = Math.abs(k.vh);
    return -1;
  }
  if (k.h > court.high) {
    k.h = 2 * court.high - k.h;
    k.vh = -Math.abs(k.vh);
    return 1;
  }
  return 0;
}

export class Rally extends Bout {
  men: [Batter, Batter] = [new Batter(0), new Batter(1)];
  keg!: Keg;
  phase: "serve" | "play" | "point" = "serve";
  wait = 0;
  server: Side;
  /** Speed the rally has built up to, before the quality of one hit. */
  pace: number = court.speed.first;
  returns = 0;
  fuse: number = court.fuse;
  /** Rises on every hit, so a watcher can tell two shots apart. */
  shot = 0;
  points = 0;

  constructor(...o: ConstructorParameters<typeof Bout>) {
    super(...o);
    this.server = this.random() < 0.5 ? 0 : 1;
    this.serve();
  }
  get speed() {
    return sat((Math.hypot(this.keg.vx, this.keg.vh) - court.speed.first) / (court.speed.top - court.speed.first));
  }
  private set(m: Batter, act: Act) {
    m.act = act;
    m.t = 0;
    m.id++;
    m.moving = 0;
  }
  private serve() {
    const m = this.men[this.server];
    this.phase = "serve";
    this.wait = court.serve;
    this.returns = 0;
    this.fuse = court.fuse;
    this.pace = court.speed.first * (1 + 0.035 * this.points);
    for (const p of this.men) this.set(p, "ready");
    this.set(m, "hold");
    m.held = 0;
    this.keg = { x: m.x, h: 120, vx: 0, vh: 0, pull: 0, land: 0, to: this.server, held: true, live: true };
    this.carry(m);
    this.cue("serve", { side: this.server });
  }
  private carry(m: Batter) {
    this.keg.x = m.x + m.face * 46;
    this.keg.h = 112;
  }

  protected tick(dt: number) {
    if (!this.live) return;
    if (this.phase === "point") {
      for (const m of this.men) m.t += dt;
      if ((this.wait -= dt) <= 0 && !this.verdict) this.serve();
      return;
    }
    for (const m of this.men) this.act(m, dt);
    if (!this.keg.live) return;
    if (this.phase === "serve") {
      if ((this.wait -= dt) <= 0 && this.men[this.server].act === "hold") this.set(this.men[this.server], "throw");
      return;
    }
    const keg = this.keg;
    this.fuse -= dt * (keg.held ? court.burn : 1);
    if (this.fuse <= 0) return this.blow(keg.held ? keg.to : keg.x < court.wide / 2 ? 0 : 1, keg.held ? "hands" : "fuse");
    if (keg.held) return;
    const wall = drift(keg, dt);
    if (wall) this.cue("bounce", { x: keg.x, y: wall > 0 ? 1 : 0, power: this.speed });
    this.meet(this.men[keg.to]);
    if (keg.held) return;
    if (keg.pull && keg.h <= court.low) return this.blow(keg.to, "floor");
    if (keg.x <= 0 || keg.x >= court.wide) this.blow(keg.to, "past");
  }

  private act(m: Batter, dt: number) {
    const pad = this.pads[m.side],
      { swing } = court;
    m.t += dt;
    if (m.act === "ready") {
      const b = this.waiting(m.side, "b", 0.07);
      if (b || this.waiting(m.side, "a", 0.07)) {
        m.button = b ? "b" : "a";
        this.pressed(m.side, m.button);
        this.set(m, "swing");
        this.cue("swing", { side: m.side });
        return;
      }
      m.moving = Math.abs(pad.x) > 0.3 ? Math.sign(pad.x) : 0;
      this.move(m, m.moving * court.run * dt);
    } else if (m.act === "swing") {
      if (m.t < swing.live) return;
      // Still holding A after the bat has passed: hands go out for the catch.
      this.set(m, m.button === "a" && pad.a ? "stance" : "rest");
    } else if (m.act === "stance") {
      if (!pad.a || m.t > swing.stance) this.set(m, "rest");
    } else if (m.act === "rest") {
      if (m.t > swing.rest) this.set(m, "ready");
    } else if (m.act === "hold") {
      this.carry(m);
      m.held += dt;
      const serving = this.phase === "serve";
      if (this.pressed(m.side, "b", 0.05)) {
        this.set(m, "fake");
        this.cue("fake", { side: m.side, x: m.x });
      } else if (serving ? this.pressed(m.side, "a", 0.1) : !pad.a && m.t > 0.08) this.set(m, "throw");
    } else if (m.act === "fake") {
      if (m.t > court.fake) this.set(m, "hold");
    } else if (m.act === "throw" && this.keg.held && m.t >= court.throwing) {
      const lost = this.phase === "serve" ? 0 : sat(m.held / 1.6) * 0.3;
      this.phase = "play";
      this.launch(m, this.aim(pad, "a"), (1 - lost) * this.pace);
      this.cue("throw", { side: m.side, x: this.keg.x, y: this.keg.h, power: this.speed });
      this.set(m, "rest");
    }
  }
  private move(m: Batter, by: number) {
    const low = m.side ? court.wide - court.far : court.near;
    m.x = clamp(m.x + by, low, low + court.far - court.near);
  }
  private aim(pad: Pad, button: "a" | "b"): (from: Side) => Shot {
    return (from) => {
      if (button === "b") return pad.x * (from ? -1 : 1) < -0.3 || pad.y > 0.4 ? "lobShort" : "lobDeep";
      return pad.y < -0.35 ? "up" : pad.y > 0.35 ? "down" : "straight";
    };
  }

  /** Bat or catch whatever is in reach. */
  private meet(m: Batter) {
    const keg = this.keg,
      swinging = m.act === "swing",
      catching = m.act === "stance";
    if (!swinging && !catching) return;
    const ahead = (keg.x - m.x) * m.face,
      reach = court.reach * (1 + 0.1 * this.edge[m.side]);
    if (ahead < -16 || ahead > reach || keg.h > court.zone) return;
    if (catching) {
      keg.held = true;
      keg.vx = keg.vh = keg.pull = 0;
      this.set(m, "hold");
      m.held = 0;
      this.stop(0.04);
      this.cue("catch", { side: m.side, x: keg.x, y: keg.h, power: this.speed });
      return;
    }
    // Perfect is the last moment before it is past you, whatever the speed.
    const lob = keg.pull > 0,
      perfect = lob ? keg.h < 85 : ahead < Math.max(32, Math.abs(keg.vx) * 0.042);
    this.returns++;
    this.pace = Math.min(court.speed.top, this.pace * court.speed.gain);
    this.launch(m, this.aim(this.pads[m.side], m.button), this.pace * (perfect ? court.speed.perfect : 1));
    const speed = this.speed;
    // The freeze grows with speed: it is the thinking time a faster keg takes away.
    // Flat out, contact to arrival stays above about 350 ms.
    this.stop(0.03 + 0.07 * speed + (perfect ? 0.05 : 0));
    this.cue(keg.pull ? "lob" : perfect ? "perfect" : "bat", { side: m.side, x: keg.x, y: keg.h, power: speed });
    this.set(m, "rest");
    // Clean contact lets you move again at once; only a miss leaves you stuck.
    m.t = court.swing.rest * 0.55;
  }
  private launch(m: Batter, aim: (from: Side) => Shot, speed: number) {
    const keg = this.keg,
      foe = other(m.side),
      shot = aim(m.side),
      // From close in, the same swing goes slower, so there is always time to see it and answer.
      room = Math.abs(this.men[foe].x - keg.x) - 34,
      v = Math.min(court.speed.max, speed, Math.max(260, room / court.least));
    this.shot++;
    Object.assign(keg, flight(keg.x, keg.h, m.side, shot, v), { to: foe, held: false });
  }
  private blow(loser: Side, how: "past" | "hands" | "fuse" | "floor") {
    const winner = other(loser),
      keg = this.keg;
    keg.live = false;
    this.points++;
    this.score[winner]++;
    this.server = loser;
    this.phase = "point";
    const last = this.score[winner] >= court.goal;
    this.wait = last ? 9 : 0.85;
    this.set(this.men[loser], "hurt");
    this.set(this.men[winner], "win");
    this.stop(last ? 0.2 : 0.11);
    this.cue("blow", { side: loser, x: clamp(keg.x, 20, court.wide - 20), y: keg.h, power: last ? 1 : mix(0.5, 0.9, this.speed), text: how });
    if (last) this.end(winner, `${this.score[0]}–${this.score[1]} in points`);
  }
}

/** Launch numbers for one aimed shot. Up and down both bounce once and force a place to stand. */
export function flight(x: number, h: number, from: Side, shot: Shot, v: number) {
  const face = from ? -1 : 1,
    spot = (depth: number) => (from ? depth : court.wide - depth);
  if (shot === "lobDeep" || shot === "lobShort") {
    const land = spot(shot === "lobDeep" ? 70 : 300),
      time = mix(1.06, 0.78, sat((v - court.speed.first) / 1000)),
      peak = court.high + 8;
    // Up to the peak and down to the planks under one pull, in exactly `time`.
    const up = Math.sqrt(Math.max(10, peak - h)),
      down = Math.sqrt(peak - court.low),
      pull = (2 * (up + down) ** 2) / time ** 2;
    return { x, h, vx: (land - x) / time, vh: Math.sqrt(2 * pull * Math.max(10, peak - h)), pull, land };
  }
  const run = Math.max(120, Math.abs(spot(shot === "up" ? court.deep : shot === "down" ? court.short : 175) - x));
  const rise =
    // Straight levels out at chest height, so a high contact never sails over an honest swing.
    shot === "straight" ? (105 - h) / run
    : shot === "up" ? (court.high - h + court.high - court.zone) / run
    : -(h - court.low + court.zone - court.low) / run;
  const vx = v / Math.sqrt(1 + 0.45 * rise * rise);
  return { x, h, vx: face * vx, vh: rise * vx, pull: 0, land: 0 };
}

const shots: Shot[] = ["up", "straight", "down", "lobDeep", "lobShort"];

/** Reads the keg after each hit, walks to where it can be met, and aims away from you. */
export class RallyMind extends Mind<Rally> {
  private goal: number | null = null;
  private seen: Record<Shot, number> = { up: 0, straight: 0, down: 0, lobDeep: 0, lobShort: 0 };
  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  /** Where could `m` stand to meet this path, how far is that, and when does it get there? */
  private meetAt(m: Batter, from: { x: number; h: number; vx: number; vh: number; pull: number }) {
    const k = { ...from };
    let best: { x: number; t: number; walk: number } | null = null;
    for (let t = 0; t < 2.2; t += 1 / 60) {
      drift(k, 1 / 60);
      if (k.x < 0 || k.x > court.wide || (k.pull && k.h < court.low)) break;
      if (k.h > court.zone - 12) continue;
      const x = k.x - m.face * 34,
        depth = m.side ? court.wide - x : x;
      if (depth < court.near - 20 || depth > court.far) continue;
      const walk = Math.abs(x - m.x);
      // Prefer the short walk, but not one that cannot be made in time.
      const cost = walk + (walk / court.run > t ? 400 : 0);
      if (!best || cost < best.walk) best = { x, t, walk: cost };
    }
    return best;
  }
  /** Pick the shot that asks the most of where they are standing now. */
  private choose(x: number, h: number): Shot {
    const free = this.chance(mix(0.66, 0.16, this.skill));
    if (free) return shots[Math.floor(this.random() * (this.skill < 0.3 ? 3 : 5))];
    let best: Shot = "straight",
      top = -1e9;
    for (const shot of shots) {
      const m = this.meetAt(this.foe, flight(x, h, this.side, shot, this.bout.pace));
      const spare = m ? m.t - m.walk / court.run : -0.5;
      const taste = shot.startsWith("lob") ? 0.12 * this.temper.sly - 0.1 : 0.1 * this.temper.bold;
      const score = -spare + taste + this.random() * 0.25;
      if (score > top) (top = score), (best = shot);
    }
    return best;
  }
  private point(shot: Shot) {
    this.pad.y = shot === "up" ? -1 : shot === "down" ? 1 : 0;
    if (shot === "lobShort") this.pad.y = 1;
  }

  protected plan() {
    const { bout, me, foe } = this,
      keg = bout.keg;
    if (bout.phase === "point") {
      this.forget();
      this.pad = { x: 0, y: 0, a: false, b: false };
      this.goal = null;
      return;
    }
    const home = this.side ? court.wide - this.home() : this.home();
    // --- Holding it: serve, or a catch.
    if (me.act === "hold" && this.notice("hold", bout.points * 1000 + bout.shot)) {
      this.forget();
      this.pad.x = 0;
      const serving = bout.phase === "serve";
      if (serving) this.pad.a = false;
      let think = 0.25 + this.random() * 0.5;
      if (!serving) think = Math.min(think, Math.max(0.1, bout.fuse / court.burn - 0.35));
      if (this.chance(0.55 * this.temper.sly) && bout.fuse > 5) {
        this.after(think * 0.7, () => this.tap("b"));
        think += 0.34;
      }
      this.after(think, () => {
        let shot = this.choose(keg.x, keg.h);
        if (shot === "lobDeep") shot = "up";
        if (shot === "lobShort") shot = "down";
        this.point(shot);
        if (serving) this.tap("a");
        else this.pad.a = false;
        this.after(0.16, () => (this.pad.y = 0));
      });
      return;
    }
    // --- They pump-faked: a jumpy pirate flinches into a swing.
    if (foe.act === "fake" && this.notice("fake", foe.id) && !this.knows(0.35, 0.86))
      this.after(this.reaction(), () => (this.chance(0.5) ? this.tap("a") : (this.goal = home + (this.chance(0.5) ? 120 : -120))));

    // --- A new shot is on its way here.
    if (!keg.held && keg.live && keg.to === this.side && this.notice("shot", bout.shot)) {
      this.forget();
      this.pad = { x: this.pad.x, y: 0, a: false, b: false };
      const shot = bout.shot,
        kind: Shot = keg.pull ? "lobDeep" : keg.vh > 1 ? "up" : keg.vh < -1 ? "down" : "straight";
      for (const k of shots) this.seen[k] *= 0.88;
      this.seen[kind]++;
      const wait = this.reaction();
      this.after(wait, () => {
        if (bout.shot !== shot || keg.held) return;
        this.read(shot);
      });
    } else if (keg.to !== this.side && !keg.held) this.goal = home;

    // --- Feet.
    if (me.act !== "ready") {
      this.pad.x = 0;
      return;
    }
    const to = this.goal ?? home,
      gap = to - me.x;
    this.pad.x = Math.abs(gap) > 9 ? Math.sign(gap) : 0;
  }
  /** Stand between their favourite shots. */
  private home() {
    const { up, down, lobDeep, lobShort, straight } = this.seen,
      total = up + down + lobDeep + lobShort + straight + 2;
    const lean = ((down + lobShort - up - lobDeep) / total) * mix(0, 80, this.skill);
    return clamp(202 + lean + 30 * (this.temper.bold - 0.5), court.near, court.far);
  }
  private read(shot: number) {
    const { bout, me } = this,
      keg = bout.keg,
      at = this.meetAt(me, keg);
    if (!at) return;
    this.goal = at.x + (this.random() - 0.5) * mix(46, 12, this.skill);
    const speed = bout.speed,
      late = at.t + (this.random() + this.random() - 1) * mix(0.116, 0.072, this.skill) * (1 + 0.35 * speed);
    const greedy = this.chance(0.2 + 0.5 * this.temper.bold * (0.4 + this.skill));
    const still = () => bout.shot === shot && !keg.held && keg.live;
    // A fast keg is worth catching if there is fuse left: it takes the sting out.
    const grab = bout.fuse > 5 && !keg.pull && this.chance((0.1 + 0.32 * speed) * (0.35 + this.temper.patient) * (0.35 + 0.65 * this.skill));
    if (grab) {
      this.after(Math.max(0, late - 0.27), () => {
        if (still()) this.pad.a = true;
        this.after(0.75, () => me.act !== "hold" && (this.pad.a = false));
      });
      return;
    }
    this.after(Math.max(0, late - (greedy ? 0.012 : 0.062)), () => {
      if (!still()) return;
      const pick = this.choose(keg.x, keg.h);
      this.pad.x = 0;
      this.point(pick);
      this.tap(pick.startsWith("lob") ? "b" : "a", 0.05);
      this.after(0.2, () => (this.pad.y = 0));
    });
  }
}
