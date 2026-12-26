import { Bout, BoutOptions, Side, clamp, mix, other, sat, toward } from "../core/bout";
import { Mind, Temper } from "../core/mind";
import { Late } from "./late";

/** World units, seconds. The ring is a true circle here; the scene squashes it. */
export const ring = {
  falls: 3,
  radius: 290,
  body: 38,
  walk: 255,
  accel: 1500,
  /** Even a tapped charge winds up this long, so the quickest jab still shows for 370 ms with the coil. */
  charge: { full: 0.6, limit: 1.35, slow: 0.42, least: 0.24 },
  /** `coil` is the beat between letting go and moving: from far away it can be walked out of. */
  ram: { coil: 0.13, speed: 500, full: 1180, live: 0.15, slide: 0.085, recover: 0.24, cooldown: 0.5 },
  brace: { live: 0.24, recover: 0.24, cooldown: 0.35 },
  knock: { base: 350, tired: 6.6, tau: 0.28 },
  stagger: 0.5,
  tire: 13,
  /** Leaving the ring faster than this is a clean fall. Slower, and there is a chance to save it. */
  fall: { knocked: 470, own: 640 },
  teeter: { save: 0.2, more: 0.07, last: 0.75 },
  sectors: 12,
  /** Bands of floor that crumble from the outside in: outer edge, inner edge, first warning, gap between pairs. */
  bands: [
    { out: 290, in: 238, from: 14, every: 1.9 },
    { out: 238, in: 188, from: 29, every: 1.7 },
    { out: 188, in: 140, from: 48, every: 1.1 },
  ],
  warn: 1.3,
  bell: 72,
  moat: 388,
  /** Seconds from the lip to the water. */
  drop: 0.42,
} as const;

export type Act = "free" | "charge" | "coil" | "ram" | "recover" | "brace" | "hurt" | "stagger" | "teeter" | "fall" | "back" | "win";
export type Wrestler = {
  x: number; y: number;
  vx: number; vy: number;
  /** Speed from being hit, on top of their own steps. */
  kx: number; ky: number;
  act: Act;
  t: number;
  /** Counts actions, so anyone watching can tell a new one from the last. */
  id: number;
  /** Direction faced, and the line a ram will follow. */
  ax: number; ay: number;
  power: number;
  /** 0 fresh, 100 dead on their feet. Only matters when they are hit. */
  tired: number;
  cool: number;
  guard: number;
  /** Teeter: how far the save has got, and how many saves they have used. */
  save: number;
  saves: number;
  fromX: number; fromY: number;
};
/** One slab of floor. `left` counts down once it starts to go. */
export type Slab = { band: number; sector: number; at: number; state: "firm" | "shaking" | "gone"; goneAt: number };

const fighter = (side: Side): Wrestler => ({
  x: side ? 125 : -125, y: 0, vx: 0, vy: 0, kx: 0, ky: 0, act: "free", t: 0, id: 0, ax: side ? -1 : 1, ay: 0, power: 0,
  tired: 0, cool: 0, guard: 0, save: 0, saves: 0, fromX: 0, fromY: 0,
});
const turn = Math.PI * 2;

export class Ring extends Bout {
  men: [Wrestler, Wrestler] = [fighter(0), fighter(1)];
  slabs: Slab[] = [];
  phase: "fight" | "fallen" | "back" = "fight";
  since = 0;
  private loser: Side = 0;

  constructor(options: BoutOptions) {
    super(options);
    ring.bands.forEach((band, b) => {
      // Opposite slabs go together, so the ring stays fair wherever each of them stands.
      const pairs = Array.from({ length: ring.sectors / 2 }, (_, i) => i);
      for (let i = pairs.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
      }
      pairs.forEach((p, n) => {
        for (const sector of [p, p + ring.sectors / 2])
          this.slabs.push({ band: b, sector, at: band.from + n * band.every, state: "firm", goneAt: 0 });
      });
    });
  }
  /** How far out the floor reaches in this direction. */
  rim(x: number, y: number) {
    const sector = Math.floor((((Math.atan2(y, x) % turn) + turn) % turn) / (turn / ring.sectors)) % ring.sectors;
    let out: number = ring.radius;
    for (const s of this.slabs) if (s.sector === sector && s.state === "gone") out = Math.min(out, ring.bands[s.band].in);
    return out;
  }
  static speed(k: number) {
    return mix(ring.ram.speed, ring.ram.full, k);
  }
  /** How far a ram carries before it slows, for the floor arrow. */
  static reach(k: number) {
    return Ring.speed(k) * (ring.ram.live + ring.ram.slide * 0.8);
  }

  protected tick(dt: number) {
    this.since += dt;
    this.crumble(dt);
    if (this.phase === "fallen") {
      for (const m of this.men) this.drift(m, dt);
      if (this.since > 0.72 && !this.verdict) this.recall();
      return;
    }
    if (this.phase === "back") {
      const k = sat(this.since / 0.38);
      this.men.forEach((m, i) => {
        m.t += dt;
        m.x = mix(m.fromX, i ? 105 : -105, k);
        m.y = mix(m.fromY, 0, k);
      });
      if (k >= 1) {
        for (const s of [0, 1] as const) Object.assign(this.men[s], { act: "free", t: 0, vx: 0, vy: 0, kx: 0, ky: 0, cool: 0.15, guard: 0 });
        this.phase = "fight";
        this.clearInput();
        this.cue("ready");
      }
      return;
    }
    for (const s of [0, 1] as const) this.act(s, dt);
    this.touch();
    for (const s of [0, 1] as const) this.edgeCheck(s, dt);
    if (this.phase === "fight" && this.time > ring.bell && this.live) this.bell();
  }

  private crumble(dt: number) {
    if (!this.live) return;
    for (const s of this.slabs) {
      if (s.state === "gone") continue;
      s.at -= dt;
      if (s.state === "firm" && s.at <= 0) {
        s.state = "shaking";
        if (s.sector < ring.sectors / 2) this.cue("warn", { power: s.band / 2 });
      }
      if (s.state === "shaking" && s.at <= -ring.warn) {
        s.state = "gone";
        s.goneAt = this.time;
        const a = ((s.sector + 0.5) / ring.sectors) * turn,
          r = (ring.bands[s.band].in + ring.bands[s.band].out) / 2;
        this.cue("crumble", { x: Math.cos(a) * r, y: Math.sin(a) * r });
      }
    }
  }
  private set(m: Wrestler, act: Act) {
    m.act = act;
    m.t = 0;
    m.id++;
  }
  private bell() {
    const [a, b] = this.men;
    const winner: Side = this.score[0] !== this.score[1] ? (this.score[0] > this.score[1] ? 0 : 1) : a.tired !== b.tired ? (a.tired < b.tired ? 0 : 1) : this.random() < 0.5 ? 0 : 1;
    this.set(this.men[winner], "win");
    this.end(winner, "Fresher at the bell");
  }

  private act(side: Side, dt: number) {
    const m = this.men[side],
      foe = this.men[other(side)],
      pad = this.pads[side];
    m.t += dt;
    m.cool = Math.max(0, m.cool - dt);
    m.guard = Math.max(0, m.guard - dt);
    let sx = this.live ? pad.x : 0,
      sy = this.live ? pad.y : 0;
    const push = Math.hypot(sx, sy);
    if (push > 1) { sx /= push; sy /= push; }
    const gx = foe.x - m.x, gy = foe.y - m.y, gap = Math.hypot(gx, gy) || 1;
    const steer = (speed: number) => {
      m.vx = toward(m.vx, sx * speed, ring.accel * dt * Math.max(0.4, Math.abs(sx)));
      m.vy = toward(m.vy, sy * speed, ring.accel * dt * Math.max(0.4, Math.abs(sy)));
    };
    /** Aim where the stick points, pulled toward the rival when that is clearly what was meant. */
    const aim = () => {
      if (push < 0.3) { m.ax = gx / gap; m.ay = gy / gap; return; }
      const x = sx / Math.hypot(sx, sy), y = sy / Math.hypot(sx, sy);
      const near = (x * gx + y * gy) / gap;
      if (near > 0.8) { m.ax = gx / gap; m.ay = gy / gap; } else { m.ax = x; m.ay = y; }
    };
    switch (m.act) {
      case "free":
        steer(ring.walk);
        m.ax = gx / gap;
        m.ay = gy / gap;
        if (this.live && !m.guard && this.pressed(side, "b")) this.brace(side);
        else if (this.live && !m.cool && this.waiting(side, "a")) {
          this.pressed(side, "a");
          this.set(m, "charge");
          this.cue("charge", { side, x: m.x, y: m.y });
        }
        break;
      case "charge":
        steer(ring.walk * ring.charge.slow);
        aim();
        // A charge can be dropped into a brace. That is the bluff.
        if (!m.guard && this.pressed(side, "b")) this.brace(side);
        else if (m.t > ring.charge.limit) {
          this.set(m, "stagger");
          m.cool = ring.ram.cooldown;
          this.cue("fumble", { side, x: m.x, y: m.y });
        } else if (!pad.a && m.t >= ring.charge.least) {
          m.power = sat(m.t / ring.charge.full);
          this.set(m, "coil");
        }
        break;
      case "coil":
        m.vx *= Math.exp(-14 * dt);
        m.vy *= Math.exp(-14 * dt);
        if (m.t >= ring.ram.coil) {
          this.set(m, "ram");
          this.cue("ram", { side, x: m.x, y: m.y, power: m.power });
        }
        break;
      case "ram": {
        const v = Ring.speed(m.power);
        m.vx = m.ax * v;
        m.vy = m.ay * v;
        if (m.t >= ring.ram.live) {
          this.set(m, "recover");
          m.cool = ring.ram.recover + ring.ram.cooldown;
        }
        break;
      }
      case "recover":
        m.vx *= Math.exp(-dt / ring.ram.slide);
        m.vy *= Math.exp(-dt / ring.ram.slide);
        if (m.t >= ring.ram.recover) this.set(m, "free");
        break;
      case "brace":
        m.vx *= Math.exp(-18 * dt);
        m.vy *= Math.exp(-18 * dt);
        if (m.t >= ring.brace.live + ring.brace.recover) {
          this.set(m, "free");
          m.guard = ring.brace.cooldown;
        }
        break;
      case "hurt":
      case "stagger":
        m.vx *= Math.exp(-10 * dt);
        m.vy *= Math.exp(-10 * dt);
        if (m.act === "stagger" ? m.t > ring.stagger : m.t > 0.16 && Math.hypot(m.kx, m.ky) < 210) this.set(m, "free");
        break;
    }
    // Leaning against the push shortens the slide.
    const k = Math.hypot(m.kx, m.ky),
      lean = k > 1 ? clamp(-(m.kx * sx + m.ky * sy) / k, -1, 1) : 0;
    const keep = Math.exp(-dt / (ring.knock.tau * (1 - 0.14 * lean)));
    m.kx *= keep;
    m.ky *= keep;
    if (m.act === "teeter") return;
    const x = m.x + (m.vx + m.kx) * dt,
      y = m.y + (m.vy + m.ky) * dt;
    if (m.act === "free" || m.act === "charge" || m.act === "coil" || m.act === "brace") {
      // Nobody walks off the ring by accident: the rim stops feet, not falls.
      const r = Math.hypot(x, y), rim = this.rim(x, y) - 6;
      if (r > rim && m.kx * x + m.ky * y < 60 * r) {
        if (Math.hypot(m.x, m.y) - rim < 14) { m.x = (x / r) * rim; m.y = (y / r) * rim; }
        return;
      }
    }
    m.x = x;
    m.y = y;
  }
  private brace(side: Side) {
    const m = this.men[side];
    this.set(m, "brace");
    this.cue("brace", { side, x: m.x, y: m.y });
  }

  private touch() {
    const [a, b] = this.men;
    const dx = b.x - a.x, dy = b.y - a.y, gap = Math.hypot(dx, dy) || 1, near = ring.body * 2;
    if (gap > near + 6) return;
    const nx = dx / gap, ny = dy / gap;
    const going = (m: Wrestler, x: number, y: number) => m.act === "ram" && m.ax * x + m.ay * y > 0.25;
    const at = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const first = going(a, nx, ny), second = going(b, -nx, -ny);
    if (first && second) {
      const lead = (0.7 + a.power) / (1.4 + a.power + b.power);
      this.knock(0, -nx, -ny, 0.5 + 1.1 * (1 - lead));
      this.knock(1, nx, ny, 0.5 + 1.1 * lead);
      this.stop(0.08);
      this.cue("clash", at);
    } else if (first || second) this.land(first ? 0 : 1, first ? nx : -nx, first ? ny : -ny, at);
    else if (gap < near && a.act !== "teeter" && b.act !== "teeter") {
      const each = (near - gap) / 2,
        // A braced body does not give ground.
        share = a.act === "brace" ? 0 : b.act === "brace" ? 2 : 1;
      a.x -= nx * each * share; a.y -= ny * each * share;
      b.x += nx * each * (2 - share); b.y += ny * each * (2 - share);
    }
  }
  private land(side: Side, nx: number, ny: number, at: { x: number; y: number }) {
    const m = this.men[side], foe = this.men[other(side)];
    const power = 0.5 + 1.1 * m.power;
    m.vx *= 0.1;
    m.vy *= 0.1;
    // The rim is behind them, so a hit goes where the ram was going.
    const dx = nx * 0.55 + m.ax * 0.45, dy = ny * 0.55 + m.ay * 0.45, d = Math.hypot(dx, dy) || 1;
    if (foe.act === "brace" && foe.t <= ring.brace.live) {
      this.knock(side, -dx / d, -dy / d, 0.7 * power + 0.15);
      this.set(m, "stagger");
      m.cool = 0.25;
      foe.guard = 0;
      this.set(foe, "free");
      foe.cool = 0;
      this.stop(0.1);
      this.cue("reflect", { side: other(side), ...at, power: sat(power / 1.6) });
      return;
    }
    if (foe.act === "teeter") {
      foe.kx = (dx / d) * 700;
      foe.ky = (dy / d) * 700;
      this.stop(0.08);
      this.cue("hit", { side: other(side), ...at, power: 1 });
      this.set(m, "recover");
      this.drop(other(side), "Pushed off the edge");
      return;
    }
    this.knock(other(side), dx / d, dy / d, power * (1 + 0.1 * this.edge[side]));
    this.set(m, "recover");
    m.cool = ring.ram.recover + 0.2;
    this.stop(0.045 + 0.05 * m.power);
    this.cue("hit", { side: other(side), ...at, power: sat(0.25 + 0.5 * m.power + foe.tired / 160) });
  }
  private knock(side: Side, x: number, y: number, power: number) {
    const m = this.men[side],
      v = (ring.knock.base + ring.knock.tired * m.tired) * power;
    m.kx = x * v;
    m.ky = y * v;
    m.vx = m.vy = 0;
    m.tired = Math.min(100, m.tired + ring.tire * power);
    m.cool = Math.max(m.cool, 0.1);
    this.set(m, "hurt");
  }

  private edgeCheck(side: Side, dt: number) {
    const m = this.men[side];
    if (this.phase !== "fight" || m.act === "fall" || m.act === "win") return;
    const r = Math.hypot(m.x, m.y) || 1, rim = this.rim(m.x, m.y), nx = m.x / r, ny = m.y / r;
    if (m.act === "teeter") {
      const pad = this.pads[side], reach = Math.hypot(pad.x, pad.y);
      if (reach > 0.3 && -(pad.x * nx + pad.y * ny) / reach > 0.35) m.save += dt;
      const need = ring.teeter.save + ring.teeter.more * (m.saves - 1);
      if (m.save >= need) {
        const inside = Math.min(rim, r) - 34;
        m.x = nx * inside; m.y = ny * inside;
        m.vx = -nx * 190; m.vy = -ny * 190;
        this.set(m, "free");
        this.cue("saved", { side, x: m.x, y: m.y });
      } else if (m.t > ring.teeter.last) this.drop(side, "Lost their footing");
      return;
    }
    if (r <= rim) return;
    const out = (m.vx + m.kx) * nx + (m.vy + m.ky) * ny;
    const own = m.act === "ram" || m.act === "recover";
    if (out > (own ? ring.fall.own : ring.fall.knocked)) return this.drop(side, own ? "Charged clean off the edge" : "Knocked out of the ring");
    m.x = nx * (rim + 2); m.y = ny * (rim + 2);
    m.vx = m.vy = m.kx = m.ky = 0;
    m.save = 0;
    m.saves++;
    this.set(m, "teeter");
    this.cue("teeter", { side, x: m.x, y: m.y });
  }
  private drop(side: Side, reason: string) {
    if (this.phase !== "fight") return;
    const m = this.men[side], foe = this.men[other(side)], r = Math.hypot(m.x, m.y) || 1;
    // Always clear the lip, however softly they went over.
    const nx = m.x / r, ny = m.y / r, out = (m.vx + m.kx) * nx + (m.vy + m.ky) * ny;
    m.kx = (m.kx + m.vx) * 0.6 + nx * Math.max(90, 260 - out); m.ky = (m.ky + m.vy) * 0.6 + ny * Math.max(90, 260 - out);
    m.vx = m.vy = 0;
    this.set(m, "fall");
    foe.vx *= 0.2; foe.vy *= 0.2;
    if (foe.act === "teeter") { foe.x -= (foe.x / (Math.hypot(foe.x, foe.y) || 1)) * 30; foe.y -= (foe.y / (Math.hypot(foe.x, foe.y) || 1)) * 30; }
    this.set(foe, "win");
    this.loser = side;
    this.phase = "fallen";
    this.since = 0;
    this.score[other(side)]++;
    this.cue("fall", { side, x: m.x, y: m.y, power: this.score[other(side)] >= ring.falls ? 1 : 0.5 });
    if (this.score[other(side)] >= ring.falls) this.end(other(side), reason);
  }
  private drift(m: Wrestler, dt: number) {
    m.t += dt;
    m.vx *= Math.exp(-7 * dt);
    m.vy *= Math.exp(-7 * dt);
    const keep = Math.exp(-dt / (m.act === "fall" ? 0.5 : 0.1));
    m.kx *= keep;
    m.ky *= keep;
    if (m.act === "win") {
      const r = Math.hypot(m.x, m.y), rim = this.rim(m.x, m.y) - 8;
      if (r > rim) { m.x *= rim / r; m.y *= rim / r; m.vx = m.vy = m.kx = m.ky = 0; }
    }
    if (m.act === "fall" && m.t > ring.drop) return;
    m.x += (m.vx + m.kx) * dt;
    m.y += (m.vy + m.ky) * dt;
    if (m.act === "fall") {
      // Everyone lands in the moat: past the lip, short of the far bank.
      const r = Math.hypot(m.x, m.y) || 1, want = clamp(r, this.rim(m.x, m.y) + 48 * sat(m.t / ring.drop), ring.moat - 34);
      m.x *= want / r;
      m.y *= want / r;
      const before = m.t - dt;
      if (before < ring.drop && m.t >= ring.drop) this.cue("splash", { x: m.x, y: m.y });
    }
  }
  private recall() {
    this.phase = "back";
    this.since = 0;
    this.men.forEach((m, i) => {
      // The one who fell comes back fresh. The one who stayed up keeps most of the ache: that is the way back in.
      m.tired = i === this.loser ? 0 : m.tired * 0.75;
      m.fromX = m.x;
      m.fromY = m.y;
      m.saves = 0;
      m.ax = i ? -1 : 1;
      m.ay = 0;
      this.set(m, "back");
    });
    this.cue("back", { side: this.loser });
  }
}

type Sight = { me: Wrestler; foe: Wrestler };

export class RingMind extends Mind<Ring> {
  private eyes = new Late<Sight>();
  private lag: number;
  private spin = 1;
  private turnAt = 0;
  /** How long this rival usually holds a charge, learned by watching. */
  private habit = 0.42;
  private watched = 0;
  private sees = 0;
  private holdFor = 0.4;
  private bluff = false;
  /** How often they answer a charge with a set shoulder. */
  private shy = 0.25;
  /** The brace this rival has decided to run in behind. */
  private strike = -1;
  private dodge = 0;
  private dodgeFor = 0;
  private nextRam = 0.6;

  constructor(bout: Ring, side: Side, skill: number, temper: Temper, seed: string) {
    super(bout, side, skill, temper, seed);
    this.lag = mix(0.31, 0.21, skill);
  }
  private walk(x: number, y: number) {
    const d = Math.hypot(x, y) || 1;
    this.pad.x = x / d;
    this.pad.y = y / d;
  }
  protected plan() {
    const { bout, side, skill, temper } = this,
      me = bout.men[side];
    this.eyes.push({ me: { ...me }, foe: { ...bout.men[other(side)] } });
    const { foe } = this.eyes.see(this.lag);
    if (bout.phase !== "fight" || !bout.live) {
      this.pad.a = this.pad.b = false;
      this.pad.x = this.pad.y = 0;
      this.forget();
      this.nextRam = this.clock + 0.3 + this.random() * 0.5;
      return;
    }
    // Better players lead a moving target instead of chasing where it was.
    const lead = this.lag * mix(0.1, 0.95, skill);
    const fx = foe.x + (foe.vx + foe.kx * 0.7) * lead, fy = foe.y + (foe.vy + foe.ky * 0.7) * lead;
    const gx = fx - me.x, gy = fy - me.y, gap = Math.hypot(gx, gy) || 1;
    const mine = Math.hypot(me.x, me.y), theirs = Math.hypot(fx, fy);
    const danger = mine / bout.rim(me.x, me.y);

    if (me.act === "teeter") {
      if (this.notice("teeter", me.id)) {
        this.pad.x = this.pad.y = 0;
        this.after(this.reaction() * mix(1.25, 1, skill), () => this.walk(-me.x, -me.y));
      }
      return;
    }
    if (me.act === "hurt") {
      if (this.notice("hurt", me.id)) {
        this.pad.a = false;
        this.nextRam = this.clock + 0.3 + this.random() * mix(0.9, 0.35, skill);
      }
      return this.walk(-me.x + me.y * 0.2, -me.y);
    }

    // Learn how long they hold before letting go.
    if (foe.act === "charge") this.watched = foe.t;
    else if (foe.act === "coil" && this.notice("release", foe.id)) this.habit = mix(this.habit, this.watched, mix(0.25, 0.6, skill));

    if (foe.act === "charge" && this.notice("threat", foe.id) && me.act !== "ram" && me.act !== "coil") this.answer(foe, gap);
    // Slid past and off balance: the best moment there is.
    const open = foe.act === "recover" || foe.act === "stagger" || foe.act === "teeter" || (foe.act === "brace" && foe.t > ring.brace.live);
    if (open && this.notice("open", foe.id) && this.knows(0.35, 0.95) && gap < 240) {
      this.nextRam = 0;
      this.holdFor = foe.act === "stagger" ? 0.24 + 0.1 * this.random() : this.hold();
      this.bluff = false;
    } else if (me.act === "free" && !me.cool && this.clock > this.nextRam && gap < 250 && this.nextRam) {
      this.holdFor = this.hold();
      this.bluff = this.chance(0.08 + 0.3 * temper.sly * skill);
      this.nextRam = 0;
    }

    if (me.act === "charge") {
      const k = sat(me.t / ring.charge.full), far = Ring.reach(k) + ring.body;
      this.pad.a = true;
      this.walk(gx, gy);
      // Charging at someone whose back is to safety, with the rim behind them: only a careless pirate does that from far away.
      const past = Math.hypot(me.x + (gx / gap) * Ring.reach(k), me.y + (gy / gap) * Ring.reach(k)) > bout.rim(fx, fy);
      const sure = !past || gap < 125 + 40 * this.temper.bold || !(skill > 0.3);
      // They set their shoulder too soon: go now, and arrive just as it drops.
      if (foe.act === "brace" && !this.bluff && this.notice("early", foe.id) && this.knows(0.2, 0.9)) {
        const lands = foe.t + this.lag + ring.ram.coil + Math.max(0, gap - ring.body * 2) / Ring.speed(k);
        this.holdFor = me.t + Math.max(0, ring.brace.live + 0.03 - lands);
        this.strike = foe.id;
      }
      if (foe.act === "brace" && this.notice("shy", foe.id)) this.shy = mix(this.shy, 1, 0.4);
      if (me.t >= this.holdFor) {
        if (this.bluff && foe.act !== "brace") {
          this.pad.a = false;
          this.tap("b");
          this.bluff = false;
          this.rest();
          // Letting go and bracing on the same tick would launch the ram, so the button stays down a moment.
          this.pad.a = true;
          this.after(0.05, () => (this.pad.a = false));
        } else if ((gap < far && sure) || me.t > 0.95) {
          // Do not run onto a set shoulder.
          if (foe.act === "brace" && foe.t < 0.2 && this.strike !== foe.id && this.skill > 0.35 && me.t < 0.95) return;
          this.pad.a = false;
          this.rest();
        }
      }
      return;
    }
    if (this.dodge && this.clock < this.dodgeFor) {
      const s = this.dodge;
      this.walk((-gy / gap) * s - (me.x / 290) * 0.7, (gx / gap) * s - (me.y / 290) * 0.7);
      return;
    }
    this.dodge = 0;
    if (me.act === "free" && !this.nextRam && !me.cool) {
      // A fresh press each time: a button already down does nothing.
      this.pad.a = !this.pad.a;
      return;
    }
    if (!this.busy) this.pad.a = false;

    // Footwork: keep them between you and the rim, circling as you go.
    if (this.clock > this.turnAt) {
      this.turnAt = this.clock + 0.5 + this.random() * 1.1;
      if (this.chance(0.45)) this.spin *= -1;
    }
    // Someone who only jabs is dangerous close up and nowhere else.
    const stand = mix(178, 126, temper.bold) + (me.cool > 0.2 ? 50 : 0) + (this.habit < 0.2 ? 55 * skill : 0);
    const cx = theirs > 30 ? fx / theirs : -gx / gap, cy = theirs > 30 ? fy / theirs : -gy / gap;
    const inside = mix(0.15, 0.85, skill);
    let tx = mix(fx - (gx / gap) * stand, fx - cx * stand, inside) - me.x, ty = mix(fy - (gy / gap) * stand, fy - cy * stand, inside) - me.y;
    tx += (-gy / gap) * 60 * this.spin;
    ty += (gx / gap) * 60 * this.spin;
    if (danger > 0.62) {
      const pull = (danger - 0.62) * 900 * mix(0.35, 1, skill);
      tx -= (me.x / mine) * pull;
      ty -= (me.y / mine) * pull;
    }
    this.walk(tx, ty);
  }
  /** A short jab now, a long hold next. Against someone who always sets their shoulder, wait for it and run in behind. */
  private hold() {
    const { skill } = this;
    if (this.chance(this.shy * skill)) return 0.92;
    return mix(0.42 - 0.16 * skill, 0.66 + 0.24 * skill, this.random());
  }
  private rest() {
    this.shy *= 0.85;
    this.nextRam = this.clock + mix(1.5, 0.75, this.temper.bold) * (0.6 + this.random() * 0.8) * mix(1.2, 0.68, sat(this.skill * 1.6));
  }
  /** They have wound up. Step out, set the shoulder, or hit them first. */
  private answer(foe: Wrestler, gap: number) {
    const { skill, temper } = this;
    if (gap > 330) return;
    const me = this.bout.men[this.side];
    if (!this.knows(0.58, 0.96)) return;
    const quick = gap < 150 && !me.cool && me.act === "free" && this.chance((0.1 + 0.3 * temper.bold) * sat((this.habit - 0.25) / 0.2));
    if (quick) {
      this.nextRam = 0;
      this.holdFor = 0.1;
      this.bluff = false;
      return;
    }
    // The quicker they always let go, the surer the shoulder.
    if (this.chance(0.3 + 0.35 * temper.patient + 0.5 * skill * sat((0.5 - this.habit) / 0.2))) {
      // Set just before the usual moment of release. A changed rhythm beats this.
      const wobble = (this.random() + this.random() - 1) * mix(0.3, 0.1, skill);
      const late = this.habit - this.lag + ring.ram.coil - 0.08 + wobble;
      this.after(Math.max(0.02, late), () => {
        if (this.bout.men[this.side].act === "charge") this.pad.a = true;
        this.tap("b");
      });
      return;
    }
    this.after(Math.max(0, this.habit - this.lag - 0.12) * this.random(), () => {
      this.dodge = this.spin = this.chance(0.5) ? 1 : -1;
      this.dodgeFor = this.clock + 0.4 + 0.2 * this.random();
    });
  }
}
