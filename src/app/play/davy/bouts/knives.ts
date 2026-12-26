import { Bout, Side, mix, other, sat } from "../core/bout";
import { Mind } from "../core/mind";

/** Two racks of three shelves face each other across the hold. Lane 0 is the lowest shelf. */
export const hold = {
  wide: 610,
  stand: 104,
  wall: 34,
  wins: 5,
  start: 3,
  most: 6,
  clock: 55,
  hop: 0.14,
  /** Holding the stick keeps hopping at this pace. */
  repeat: 0.21,
  /** Wind-up plus flight never drops under half a second, so every knife can be answered on sight. */
  wind: [0.26, 0.2],
  flight: [0.6, 0.36],
  rest: 0.13,
  /** Keep holding A with three knives in hand and all three go at once, one per shelf. */
  fan: { cost: 3, wind: 0.42, rest: 0.4 },
  snatch: { live: 0.17, rest: 0.3 },
  hurt: 0.5,
  safe: 0.95,
  /** Empty hands find a spare in the boot after this long. */
  boot: 1.5,
} as const;

export type Lane = 0 | 1 | 2;
export type Act = "ready" | "hop" | "wind" | "fan" | "rest" | "snatch" | "open" | "caught" | "hurt" | "win";
export class Thrower {
  lane: Lane = 1;
  from: Lane = 1;
  act: Act = "ready";
  t = 0;
  id = 0;
  knives: number = hold.start;
  safe = 0;
  /** Knives stuck in the wall behind, by shelf. Stand there and they are yours. */
  stuck: [number, number, number] = [0, 0, 0];
  empty = 0;
  held = 0;
  constructor(readonly side: Side) {}
  set(act: Act) {
    this.act = act;
    this.t = 0;
    this.id++;
  }
  get x() {
    return this.side ? hold.wide - hold.stand : hold.stand;
  }
}
export type Knife = { id: number; from: Side; lane: Lane; x: number; v: number; fan: boolean; past: boolean };

export class Knives extends Bout {
  men: [Thrower, Thrower] = [new Thrower(0), new Thrower(1)];
  air: Knife[] = [];
  clock: number = hold.clock;
  sudden = false;
  private count = 0;
  /** Knives knocked out of the air, on their way back to whoever threw them. */
  private coming: { side: Side; at: number }[] = [];

  /** 0 to 1. Rises with time and with every hit. */
  get pace() {
    return sat(this.time / 48 + (this.score[0] + this.score[1]) / 14);
  }
  get flight() {
    return mix(hold.flight[0], hold.flight[1], this.pace);
  }
  get wind() {
    return mix(hold.wind[0], hold.wind[1], this.pace);
  }

  protected tick(dt: number) {
    if (!this.live || this.verdict) {
      for (const m of this.men) m.t += dt;
      return;
    }
    if (!this.sudden && (this.clock -= dt) <= 0) {
      this.clock = 0;
      if (this.score[0] !== this.score[1]) return this.finish(this.score[0] > this.score[1] ? 0 : 1);
      this.sudden = true;
      this.cue("sudden");
    }
    for (const m of this.men) this.act(m, dt);
    for (const c of this.coming.filter((c) => c.at <= this.time)) this.gain(this.men[c.side], 1);
    this.coming = this.coming.filter((c) => c.at > this.time);
    this.fly(dt);
  }
  private gain(m: Thrower, n: number) {
    m.knives = Math.min(hold.most, m.knives + n);
  }

  private act(m: Thrower, dt: number) {
    const pad = this.pads[m.side];
    m.t += dt;
    m.safe = Math.max(0, m.safe - dt);
    m.empty = m.knives ? 0 : m.empty + dt;
    if (m.empty > hold.boot) {
      m.empty = 0;
      this.gain(m, 1);
      this.cue("boot", { side: m.side });
    }
    const way = Math.abs(pad.y) > 0.45 ? -Math.sign(pad.y) : 0;
    m.held = way ? m.held + dt : 0;
    if (m.act === "hop" && m.t >= hold.hop) m.set("ready");
    if (m.act === "ready") {
      // Whatever is stuck behind you comes out the moment you settle.
      if (m.stuck[m.lane] && m.t > 0.07) {
        this.gain(m, m.stuck[m.lane]);
        this.cue("pull", { side: m.side, y: m.lane, power: m.stuck[m.lane] });
        m.stuck[m.lane] = 0;
      }
      if (this.pressed(m.side, "b", 0.09)) {
        m.set("snatch");
        this.cue("reach", { side: m.side });
        return;
      }
      if (this.pressed(m.side, "a", 0.14)) {
        if (m.knives) {
          m.set("wind");
          this.cue("wind", { side: m.side });
        } else this.cue("none", { side: m.side });
        return;
      }
      const to = m.lane + way;
      if (way && to >= 0 && to <= 2 && (m.held <= dt * 1.5 || m.t + hold.hop >= hold.repeat)) {
        m.from = m.lane;
        m.lane = to as Lane;
        m.set("hop");
        this.cue("hop", { side: m.side });
      }
    } else if (m.act === "wind") {
      if (this.pressed(m.side, "b", 0.04)) {
        // Pull the throw: the arm was only ever a question.
        m.set("rest");
        this.cue("feint", { side: m.side });
      } else if (m.t >= this.wind) {
        if (pad.a && m.knives >= hold.fan.cost) {
          m.set("fan");
          this.cue("fan", { side: m.side });
        } else this.loose(m, [m.lane]);
      }
    } else if (m.act === "fan") {
      if (this.pressed(m.side, "b", 0.04)) m.set("rest");
      else if (m.t >= hold.fan.wind) this.loose(m, [0, 1, 2]);
    } else if (m.act === "snatch") {
      if (m.t >= hold.snatch.live * (1 + 0.12 * this.edge[m.side])) m.set("open");
    } else if (m.act === "open") {
      if (m.t >= hold.snatch.rest) m.set("ready");
    } else if (m.act === "caught") {
      // A snatched knife is already turned round: throw it straight back.
      if (this.pressed(m.side, "a", 0.2)) {
        m.set("wind");
        m.t = this.wind * 0.45;
        this.cue("wind", { side: m.side });
      } else if (m.t >= 0.2) m.set("ready");
    } else if (m.act === "rest") {
      if (m.t >= hold.rest) m.set("ready");
    } else if (m.act === "hurt" && m.t >= hold.hurt) m.set("ready");
  }
  private loose(m: Thrower, lanes: Lane[]) {
    const face = m.side ? -1 : 1,
      far = hold.wide - 2 * hold.stand;
    for (const lane of lanes) this.air.push({ id: ++this.count, from: m.side, lane, x: m.x + face * 34, v: (face * (far - 34)) / this.flight, fan: lanes.length > 1, past: false });
    m.knives -= lanes.length;
    m.set("rest");
    if (lanes.length > 1) m.t = hold.rest - hold.fan.rest;
    this.cue("throw", { side: m.side, power: lanes.length > 1 ? 1 : 0.4, y: m.lane });
  }

  private fly(dt: number) {
    for (const k of this.air) k.x += k.v * dt;
    // Two knives on one shelf meet in the middle and drop.
    for (const a of this.air) for (const b of this.air) {
      if (a.from || !b.from || a.lane !== b.lane || a.past || b.past || a.x < b.x) continue;
      a.past = b.past = true;
      a.v = b.v = 0;
      this.coming.push({ side: 0, at: this.time + 0.7 }, { side: 1, at: this.time + 0.7 });
      this.stop(0.03);
      this.cue("clash", { x: (a.x + b.x) / 2, y: a.lane });
    }
    this.air = this.air.filter((k) => k.v);
    for (const k of [...this.air]) {
      const m = this.men[other(k.from)],
        gone = (k.x - m.x) * Math.sign(k.v);
      if (!k.past && gone >= -14) {
        k.past = true;
        // On the way out of a shelf you are still on it until the hop is half done.
        const here = m.act === "hop" && m.t < hold.hop * 0.4 ? m.from : m.lane;
        if (here === k.lane && this.strike(m, k)) continue;
      }
      if (gone >= hold.stand - hold.wall) {
        this.drop(k);
        m.stuck[k.lane]++;
        this.cue("stick", { side: m.side, y: k.lane });
      }
    }
  }
  private drop(k: Knife) {
    this.air = this.air.filter((o) => o !== k);
  }
  private strike(m: Thrower, k: Knife) {
    if (m.act === "snatch") {
      this.drop(k);
      this.gain(m, 1);
      m.set("caught");
      this.stop(0.09);
      this.cue("snatch", { side: m.side, y: k.lane, power: k.fan ? 1 : 0.5 });
      return true;
    }
    if (m.safe > 0) return false;
    this.drop(k);
    this.gain(m, 1);
    m.safe = hold.safe;
    m.set("hurt");
    const w = other(m.side);
    this.score[w]++;
    const last = this.score[w] >= hold.wins || this.sudden;
    this.stop(last ? 0.2 : 0.1);
    this.cue("hit", { side: m.side, y: k.lane, power: last ? 1 : 0.6 });
    if (last) this.finish(w);
    return true;
  }
  private finish(winner: Side) {
    this.men[winner].set("win");
    this.men[other(winner)].set("hurt");
    this.end(winner, `${this.score[0]}–${this.score[1]} in hits`);
  }
}

/** Dodges on sight, snatches when brave, and throws where you are about to be. */
export class KnivesMind extends Mind<Knives> {
  /** Nobody throws while the opening call is still on screen. */
  private next = 0.7 + this.random() * 0.4;
  private known = new Set<number>();
  /** How often you leave a shelf upward, and how often you go back for a stuck knife. */
  private up = 0.5;
  private goal: Lane | null = null;
  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  private arrives(k: Knife) {
    return Math.max(0, ((this.me.x - k.x) * Math.sign(k.v) - 14) / Math.abs(k.v));
  }
  private grab(inside: number) {
    // Aim for the middle of the window; a rookie's hand wanders right out of it.
    const slip = (this.random() + this.random() - 1) * mix(0.17, 0.085, this.skill);
    this.after(Math.max(0, inside - hold.snatch.live * 0.5 + slip), () => {
      this.pad.y = 0;
      this.tap("b");
    });
  }
  /** Shelves that nothing known is flying at. */
  private clear() {
    const { me } = this;
    return ([0, 1, 2] as Lane[]).filter((l) => !this.bout.air.some((k) => k.from !== this.side && !k.past && this.known.has(k.id) && k.lane === l) && Math.abs(l - me.lane) < 2);
  }
  private threat(lane: Lane, due: () => number, fan: boolean) {
    const { me } = this;
    if (me.lane !== lane && !fan) return;
    if (fan) {
      if (this.knows(0.55, 0.95)) this.grab(due());
      return;
    }
    const brave = 0.1 + 0.35 * this.temper.bold * (0.4 + 0.6 * this.skill) + (me.knives ? 0 : 0.2);
    if (this.chance(brave)) return this.grab(due());
    if (!this.knows(0.8, 0.97)) return;
    const out = this.clear().filter((l) => l !== me.lane);
    if (!out.length) return this.grab(due());
    this.goal = out.sort((a, b) => me.stuck[b] - me.stuck[a] || this.random() - 0.5)[0];
  }

  protected plan() {
    const { bout, me, foe } = this;
    if (!bout.live || bout.verdict) return;
    if (me.act === "hurt" && this.notice("hurt", me.id)) {
      this.forget();
      this.pad = { x: 0, y: 0, a: false, b: false };
      this.goal = null;
      this.next = this.clock + hold.hurt + 0.1 + this.random() * 0.25;
    }
    // --- Watch the arm first, then the knife.
    if (foe.act === "wind" && this.notice("arm", foe.id)) {
      const id = foe.id,
        lane = foe.lane;
      this.after(this.reaction(), () => {
        if (foe.id !== id && !(foe.id === id + 1 && foe.act === "rest")) return;
        const k = bout.air.find((k) => k.from !== this.side && !k.past && k.lane === lane);
        if (k) this.known.add(k.id);
        const left = foe.id === id ? Math.max(0, bout.wind - foe.t) + bout.flight : k ? this.arrives(k) : 0.1;
        this.threat(lane, () => left, false);
      });
    }
    if (foe.act === "fan" && this.notice("fan", foe.id))
      this.after(this.reaction(), () => {
        const k = bout.air.find((k) => k.from !== this.side && !k.past && k.lane === me.lane);
        this.threat(me.lane, () => (k ? this.arrives(k) : hold.fan.wind - foe.t + bout.flight), true);
      });
    for (const k of bout.air) if (k.from !== this.side && !this.known.has(k.id) && this.notice("k" + k.id, 1)) this.after(this.reaction(), () => this.known.add(k.id));
    if (foe.act === "hop" && this.notice("hop", foe.id) && foe.from === 1) this.up = mix(this.up, foe.lane === 2 ? 1 : 0, 0.22);

    if (me.act !== "ready" && me.act !== "hop" && me.act !== "caught") {
      this.pad.y = 0;
      return;
    }
    // --- Move, one shelf per push of the stick.
    if (this.goal !== null) {
      if (this.goal === me.lane) {
        this.goal = null;
        this.pad.y = 0;
      } else this.pad.y = this.goal > me.lane ? -1 : 1;
      return;
    }
    if (me.act === "caught" && this.notice("caught", me.id) && this.knows(0.3, 0.9)) {
      this.after(0.08, () => this.tap("a"));
      return;
    }
    if (this.clock < this.next || this.busy) return;
    this.next = this.clock + mix(0.5, 0.24, this.skill) * mix(1.3, 0.75, this.temper.bold) * (0.6 + 0.9 * this.random());
    // --- Go and collect.
    const loot = this.clear().filter((l) => me.stuck[l] && l !== me.lane);
    if (loot.length && (me.knives < 3 || this.chance(0.3))) {
      this.goal = loot[0];
      return;
    }
    if (!me.knives) {
      if (this.chance(0.4)) this.goal = this.clear()[Math.floor(this.random() * this.clear().length)] ?? null;
      return;
    }
    const tied = foe.act === "open" || foe.act === "rest" || foe.act === "wind";
    if (me.knives >= 3 && bout.time > 6 && this.chance((0.1 + 0.3 * this.temper.bold) * (me.knives >= 5 ? 1.8 : 1)) && !tied) {
      this.pad.a = true;
      this.after(bout.wind + 0.12, () => (this.pad.a = false));
      return;
    }
    // --- Where will they be? Here, or the shelf they always run to, or the one with a knife in it.
    let aim: Lane = foe.lane;
    if (!tied && this.knows(0.2, 0.75)) {
      const bait = ([0, 1, 2] as Lane[]).find((l) => foe.stuck[l] && Math.abs(l - foe.lane) < 2);
      if (bait !== undefined && this.chance(0.6)) aim = bait;
      else if (foe.lane === 1 && this.chance(0.45)) aim = this.chance(this.up) ? 2 : 0;
      else if (foe.lane !== 1 && this.chance(0.4)) aim = 1;
    }
    if (Math.abs(aim - me.lane) > 1) aim = 1;
    if (aim !== me.lane) {
      if (!this.clear().includes(aim)) return;
      this.goal = aim;
      this.next = this.clock + 0.17;
      if (this.chance(0.75)) this.after(0.18, () => this.me.act === "ready" && this.throws());
      return;
    }
    this.throws();
  }
  private throws() {
    if (this.bout.verdict || !this.me.knives) return;
    this.pad.y = 0;
    this.tap("a");
    if (this.chance(0.22 * this.temper.sly * (0.4 + this.skill))) this.after(this.bout.wind * 0.6, () => this.tap("b", 0.04));
  }
}
export const robots = {
  fans: (t: number) => ({ a: t % 1.3 < 0.9 }),
  weave: (t: number) => ({ y: t % 0.8 < 0.4 ? 1 : -1, a: t % 0.3 < 0.05 }),
  weaveB: (t: number) => ({ y: t % 0.8 < 0.4 ? 1 : -1, b: t % 0.5 < 0.05, a: t % 1.3 < 0.05 }),
};
