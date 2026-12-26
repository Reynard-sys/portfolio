import { Bout, Side, clamp, mix, other, sat, toward } from "../core/bout";
import { Mind } from "../core/mind";
import { Late } from "./late";

export const deck = {
  wide: 760,
  edge: 48,
  run: 345,
  /** The bomb is heavy: whoever carries it can be caught. */
  carry: 262,
  wind: 0.14,
  blasts: 3,
  purse: 120,
  /** Gold a second while holding: cool, in the red, and while it swells. */
  pay: [7, 14, 24],
  swat: { from: 0.09, live: 0.16, rest: 0.27, reach: 112 },
  arm: { live: 0.24, rest: 0.26 },
  stolen: 0.42,
  stagger: 0.75,
  touch: 44,
  blast: 138,
  /** It always swells this long before it goes. The moment before that is anyone's guess. */
  swell: 0.75,
  clock: 75,
} as const;

export type Act = "free" | "swat" | "arm" | "wind" | "rest" | "stagger" | "blown" | "win";
export class Sailor {
  x: number;
  face: 1 | -1;
  act: Act = "free";
  t = 0;
  id = 0;
  hold = 0;
  vx = 0;
  way = 0;
  gold = 0;
  done = false;
  constructor(readonly side: Side) {
    this.x = side ? deck.wide - 190 : 190;
    this.face = side ? -1 : 1;
  }
  set(act: Act, hold = 0) {
    this.act = act;
    this.t = 0;
    this.id++;
    this.hold = hold;
    this.done = false;
  }
}
export type Bomb = {
  state: "drop" | "fly" | "lie" | "held";
  x: number;
  h: number;
  /** Flight: from, to, and how long. */
  a: number;
  b: number;
  t: number;
  time: number;
  peak: number;
  from: number;
  owner: Side | null;
  /** Who threw or swatted it last. */
  by: Side | null;
  /** Seconds the fuse has burned, the part everyone knows is safe, and the longest it can last. */
  age: number;
  safe: number;
  most: number;
  swell: number;
  moves: number;
};

export class HotBomb extends Bout {
  men: [Sailor, Sailor] = [new Sailor(0), new Sailor(1)];
  bomb: Bomb | null = null;
  count = 0;
  wait = 0.35;
  clock: number = deck.clock;
  /** Not for minds: when this one goes off. */
  private hiddenEnd = 0;

  get heat(): 0 | 1 | 2 {
    const b = this.bomb;
    return !b ? 0 : b.swell > 0 ? 2 : b.age > b.safe ? 1 : 0;
  }
  protected tick(dt: number) {
    if (!this.live || this.verdict) {
      for (const m of this.men) m.t += dt;
      return;
    }
    this.clock = Math.max(0, this.clock - dt);
    for (const m of this.men) this.act(m, this.men[other(m.side)], dt);
    if (!this.bomb) {
      if ((this.wait -= dt) <= 0) this.light();
      return;
    }
    this.burn(this.bomb, dt);
  }

  private light() {
    // It rolls a little toward whoever is behind.
    const lead = (this.score[0] - this.score[1]) * 34 + (this.men[0].gold - this.men[1].gold) * 0.9,
      x = clamp(deck.wide / 2 + clamp(lead, -80, 80) + (this.random() - 0.5) * 90, 200, deck.wide - 200),
      k = sat(this.count / 5),
      safe = mix(4.2, 2.2, k) + this.random() * 0.5,
      most = safe + mix(2.4, 1.5, k);
    this.count++;
    this.hiddenEnd = mix(safe + 0.15, most, this.random()) + deck.swell;
    this.bomb = { state: "drop", x, h: 420, a: x, b: x, t: 0, time: 0.75, peak: 0, from: 420, owner: null, by: null, age: 0, safe, most, swell: 0, moves: 0 };
    this.cue("light", { x });
  }

  private act(m: Sailor, foe: Sailor, dt: number) {
    const pad = this.pads[m.side],
      b = this.bomb,
      mine = b?.owner === m.side;
    m.t += dt;
    m.x = clamp(m.x + m.vx * dt, deck.edge, deck.wide - deck.edge);
    m.vx = toward(m.vx, 0, 1900 * dt);
    m.way = 0;
    const steer = Math.abs(pad.x) > 0.3 ? Math.sign(pad.x) : 0;
    const go = (speed: number) => {
      m.way = steer;
      m.x = clamp(m.x + steer * speed * (1 + 0.07 * this.edge[m.side]) * dt, deck.edge, deck.wide - deck.edge);
    };
    switch (m.act) {
      case "free":
        if (this.pressed(m.side, "b", 0.1)) {
          const at = mine || !b ? foe.x : b.x;
          m.face = at >= m.x ? 1 : -1;
          m.set(mine ? "arm" : "swat");
          this.cue(mine ? "arm" : "swat", { side: m.side });
          return;
        }
        if (mine && this.pressed(m.side, "a", 0.12)) {
          m.set("wind");
          this.cue("wind", { side: m.side });
          return;
        }
        go(mine ? deck.carry : deck.run);
        m.face = steer ? (steer as 1 | -1) : (b && !mine ? b.x : foe.x) >= m.x ? 1 : -1;
        return;
      case "wind":
        m.face = foe.x >= m.x ? 1 : -1;
        if (!mine) return m.set("free");
        // Holding the throw is a threat you can walk around with.
        if (m.t > deck.wind && pad.a) {
          go(deck.carry * 0.55);
          m.face = foe.x >= m.x ? 1 : -1;
        }
        if (m.t >= deck.wind && !pad.a) {
          this.send(m, foe.x + steer * 150, false);
          m.set("rest", 0.18);
        }
        return;
      case "swat": {
        const { from, live, rest } = deck.swat;
        if (!m.done && m.t >= from && m.t < from + live) this.reach(m, foe);
        if (m.act === "swat" && m.t >= from + live + rest) m.set("free");
        return;
      }
      case "arm":
        go(deck.carry * 0.4);
        if (m.t >= deck.arm.live + deck.arm.rest) m.set("free");
        return;
      case "rest":
      case "stagger":
      case "blown":
        if (m.t >= m.hold) m.set("free");
        return;
    }
  }
  /** The open hand is out: what does it find? */
  private reach(m: Sailor, foe: Sailor) {
    const b = this.bomb;
    if (!b) return;
    if (b.owner === foe.side) {
      const gap = (foe.x - m.x) * m.face;
      if (gap < -30 || gap > deck.swat.reach) return;
      m.done = true;
      if (foe.act === "arm" && foe.t < deck.arm.live) {
        m.set("stagger", deck.stagger);
        m.vx = -m.face * 560;
        foe.set("free");
        this.stop(0.1);
        this.cue("block", { side: foe.side, x: (m.x + foe.x) / 2 });
        return;
      }
      foe.set("stagger", deck.stolen);
      foe.vx = m.face * 430;
      this.take(m, "steal");
      m.set("free");
      this.stop(0.09);
      return;
    }
    if (b.owner !== null || b.state === "drop" || b.by === m.side && b.state === "fly") return;
    const gap = (b.x - m.x) * m.face;
    if (gap < -34 || gap > deck.swat.reach || b.h > 205) return;
    m.done = true;
    b.moves++;
    this.send(m, foe.x, true);
    this.stop(0.07);
  }
  private take(m: Sailor, kind: string) {
    const b = this.bomb!;
    b.state = "held";
    b.owner = m.side;
    b.by = m.side;
    this.cue(kind, { side: m.side, x: m.x, power: this.heat / 2 });
  }
  private send(m: Sailor, to: number, swat: boolean) {
    const b = this.bomb!,
      land = clamp(to, deck.edge, deck.wide - deck.edge),
      far = Math.abs(land - m.x);
    // Long enough to be answered at any range, and a little shorter with every swat.
    b.time = Math.max(0.46, (0.44 + far * 0.0006) * 0.94 ** b.moves);
    b.a = m.x + m.face * 30;
    b.from = 118;
    b.b = land;
    b.peak = 90 + far * 0.24;
    b.t = 0;
    b.state = "fly";
    b.owner = null;
    b.by = m.side;
    this.cue(swat ? "return" : "throw", { side: m.side, x: b.a, power: this.heat / 2 });
  }
  private burn(b: Bomb, dt: number) {
    if (b.state !== "drop") b.age += dt;
    if (b.age > b.safe && b.age - dt <= b.safe) this.cue("red");
    if (b.age >= this.hiddenEnd - deck.swell) {
      if (!b.swell) this.cue("swell", { x: b.x });
      b.swell += dt;
    }
    if (b.age >= this.hiddenEnd) return this.blow(b);
    if (b.state === "held") {
      const m = this.men[b.owner!];
      b.x = m.x + m.face * 26;
      b.h = 112;
      const before = Math.floor(m.gold / 10);
      m.gold += deck.pay[this.heat] * dt;
      if (Math.floor(m.gold / 10) > before) this.cue("coin", { side: m.side, x: m.x, power: this.heat / 2 });
      if (m.gold >= deck.purse) {
        m.gold = deck.purse;
        this.finish(m.side, "Filled the purse");
      }
      return;
    }
    if (b.state === "fly" || b.state === "drop") {
      b.t += dt;
      const k = Math.min(1, b.t / b.time);
      b.x = mix(b.a, b.b, k);
      b.h = b.state === "drop" ? mix(b.from, 24, k * k) : mix(b.from, 24, k) + b.peak * 4 * k * (1 - k);
      if (k < 1) return;
      if (b.state === "fly" && b.by !== null) {
        const foe = this.men[other(b.by)];
        if (Math.abs(foe.x - b.x) < deck.touch + 20 && foe.act !== "blown") return this.take(foe, "stuck");
      }
      b.state = "lie";
      b.t = 0;
      this.cue("land", { x: b.x });
      return;
    }
    // Lying on the planks: touch it and it is yours, wanted or not.
    b.t += dt;
    if (b.t < 0.05) return;
    const near = this.men.filter((m) => m.act === "free" && Math.abs(m.x - b.x) < deck.touch);
    if (!near.length) return;
    // A dead heat goes to neither side by habit.
    const lead = near.length === 2 ? Math.abs(near[1].x - b.x) - Math.abs(near[0].x - b.x) : 99;
    this.take(near[Math.abs(lead) < 4 ? (this.random() < 0.5 ? 0 : 1) : lead > 0 ? 0 : 1], "take");
  }
  private blow(b: Bomb) {
    const hurt = this.men.filter((m) => b.owner === m.side || Math.abs(m.x - b.x) < deck.blast);
    this.bomb = null;
    this.wait = 1.05;
    for (const m of hurt) {
      this.score[other(m.side)]++;
      const way = Math.sign(m.x - b.x) || -m.face;
      m.vx = way * 420;
      m.set("blown", 0.85);
      this.clearInput();
    }
    const [p, q] = this.score,
      over = p >= deck.blasts || q >= deck.blasts;
    this.stop(over ? 0.2 : 0.12);
    this.cue("blow", { x: b.x, y: b.h, power: over ? 1 : 0.7, side: hurt.length === 1 ? hurt[0].side : undefined, text: hurt.length === 2 ? "both" : hurt.length ? "one" : "none" });
    if (over) return this.finish(p === q ? (this.men[0].gold >= this.men[1].gold ? 0 : 1) : p > q ? 0 : 1, `${p}–${q} in blasts`);
    if (this.clock <= 0) this.finish(this.men[0].gold + 25 * p >= this.men[1].gold + 25 * q ? 0 : 1, "Richer at the bell");
  }
  private finish(winner: Side, reason: string) {
    this.men[winner].set("win");
    if (this.men[other(winner)].act !== "blown") this.men[other(winner)].set("stagger", 9);
    this.end(winner, reason);
  }
}

type View = { x: number; act: Act; owner: Side | null; heat: number; bx: number; state: string };
/** Wants the bomb while it is cool and wants you to have it when it is not. */
export class HotBombMind extends Mind<HotBomb> {
  private late = new Late<View>();
  private lag = 0.3;
  private nerve = 0;
  private next = 0;
  private want: number | null = null;
  private arms = 0;
  private get me() {
    return this.bout.men[this.side];
  }
  private walk(to: number, slack = 14) {
    const gap = to - this.me.x;
    this.pad.x = Math.abs(gap) > slack ? Math.sign(gap) : 0;
  }

  protected plan() {
    const { bout, me } = this,
      b = bout.bomb,
      foe = bout.men[other(this.side)];
    this.late.push({ x: foe.x, act: foe.act, owner: b?.owner ?? null, heat: bout.heat, bx: b?.x ?? deck.wide / 2, state: b?.state ?? "none" });
    if (!bout.live || bout.verdict) return;
    if (!b) {
      this.want = null;
      this.pad = { x: 0, y: 0, a: false, b: false };
      this.forget();
      this.walk(mix(deck.wide / 2, this.side ? 520 : 240, 0.55), 40);
      return;
    }
    if (this.notice("bomb", bout.count)) {
      // How deep into the red this pirate means to hold on.
      this.nerve = mix(0.15, 1.5, this.random() ** (1.35 - 0.7 * this.temper.bold)) * mix(1.15, 0.85, this.skill);
      this.lag = this.reaction();
    }
    const seen = this.late.see(this.lag),
      gap = seen.x - me.x,
      far = Math.abs(gap),
      mine = b.owner === this.side;
    if (foe.act === "arm" && this.notice("arm", foe.id)) this.arms = Math.min(1, this.arms + 0.3);

    if (mine) {
      const hot = b.age - b.safe;
      if (this.notice("got", foe.id * 1000 + bout.count * 10 + b.moves)) this.next = Math.max(this.next, this.clock + 0.08);
      if (me.act === "wind") return;
      const panic = seen.heat === 2 && seen.owner === this.side;
      if (panic && this.notice("panic", bout.count * 10 + b.moves) && this.knows(0.55, 0.97)) return this.hurl(0);
      if (hot > this.nerve && !this.busy && this.clock > this.next) {
        this.next = this.clock + 0.3;
        // Close is hard to dodge, but too close catches both of you.
        if (far > 330 && hot < this.nerve + 0.5) this.walk(seen.x);
        else {
          const lead = foe.way && this.knows(0.15, 0.7) ? foe.way : 0;
          return this.hurl(lead);
        }
      }
      // Cool: keep it away from them.
      if (hot < 0 && far < 175 && me.act === "free" && this.clock > this.next && !this.busy) {
        this.next = this.clock + mix(0.5, 0.26, this.skill) * (0.7 + 0.8 * this.random());
        if (far < 150 && this.chance(mix(0.25, 0.62, this.skill) * (0.6 + 0.8 * this.temper.patient))) return this.tap("b");
        if (this.chance(0.09 + 0.2 * this.temper.sly)) return this.hurl(gap > 0 ? -1 : 1);
      }
      if (hot < this.nerve) {
        const cornered = me.x < 130 || me.x > deck.wide - 130;
        if (cornered && far < 230 && this.want === null) this.want = me.x < deck.wide / 2 ? deck.wide - 170 : 170;
        if (this.want !== null) {
          this.walk(this.want);
          if (Math.abs(this.want - me.x) < 20 || far > 300) this.want = null;
        } else this.pad.x = far < 260 ? -Math.sign(gap || 1) : 0;
      }
      return;
    }
    this.want = null;
    // --- In the air, coming here.
    if (b.state === "fly" && b.by !== this.side) {
      if (this.notice("fly", bout.count * 100 + b.moves * 10 + (b.t < 0.1 ? 1 : 2) + Math.round(b.a)) && !this.busy) {
        const wait = this.reaction();
        const due = b.time - b.t,
          to = b.b,
          keep = bout.heat === 0 && this.knows(0.5, 0.96);
        this.after(Math.min(wait, due), () => {
          if (this.bout.bomb !== b || b.state !== "fly") return;
          if (keep) return void (this.next = this.clock);
          const left = b.time - b.t;
          if (this.chance(mix(0.3, 0.6, this.skill) * (0.7 + 0.6 * this.temper.bold))) {
            const slip = (this.random() + this.random() - 1) * mix(0.2, 0.09, this.skill);
            this.after(Math.max(0, left - 0.17 + slip), () => this.tap("b"));
            this.pad.x = 0;
          } else {
            // Step off the landing spot; dead centre, run for the open side.
            const off = me.x - to,
              open = me.x < deck.wide / 2 ? 1 : -1,
              way = Math.abs(off) < 22 ? open : Math.sign(off),
              room = way > 0 ? deck.wide - deck.edge - me.x : me.x - deck.edge;
            this.pad.x = room > 70 || !this.knows(0.4, 0.95) ? way : -way;
            this.after(left + 0.3, () => (this.pad.x = 0));
          }
        });
        if (keep) this.after(wait, () => this.walk(to));
      }
      return;
    }
    if (this.busy) return;
    // --- They have it.
    if (b.owner !== null) {
      if (seen.owner === null) return;
      if (seen.heat === 0 || (b.age - b.safe < 0.35 && this.temper.bold > 0.6)) {
        this.walk(seen.x, 60);
        if (far < deck.swat.reach + 14 && this.clock > this.next && me.act === "free") {
          this.next = this.clock + mix(0.62, 0.34, this.skill) * (0.6 + this.random());
          // Someone who always blocks can be waited out.
          if (seen.act === "arm" || (this.arms > 0.5 && this.knows(0.1, 0.7) && this.chance(0.5))) {
            this.arms *= 0.75;
            this.after(0.3, () => far < 160 && this.tap("b"));
          } else this.tap("b");
        }
      } else {
        // Get clear, but not into a corner where there is nowhere left to dodge.
        const away = -Math.sign(gap || 1),
          room = away > 0 ? deck.wide - me.x : me.x;
        this.pad.x = far < 340 && room > 120 ? away : far < 150 && this.knows(0.3, 0.9) ? -away : 0;
      }
      return;
    }
    // --- Loose on the deck.
    const hot = bout.heat;
    if (hot === 0 || (hot === 1 && b.age - b.safe < 0.3 && this.chance(0.5))) this.walk(b.state === "drop" ? b.b : seen.state === "none" ? me.x : b.x, 6);
    else {
      // A hot one on the planks belongs to whoever slaps it first. Step up, but never onto it.
      const off = b.x - me.x,
        near = Math.abs(off),
        dare = hot === 1 && b.age - b.safe < 0.5 + 1.1 * this.temper.bold;
      if (dare && b.state === "lie" && near < deck.swat.reach - 6 && this.clock > this.next) {
        this.next = this.clock + 0.6;
        this.pad.x = 0;
        this.after(mix(0.16, 0.05, this.skill), () => this.tap("b"));
      } else if (dare && b.state === "lie" && this.knows(0.35, 0.95)) this.pad.x = near > 96 ? Math.sign(off) : near < 66 ? -Math.sign(off) : 0;
      else this.pad.x = near < 210 ? (Math.abs(off) < 4 ? (me.x < deck.wide / 2 ? 1 : -1) : -Math.sign(off)) : 0;
    }
  }
  /** Wind up, sometimes hold the threat, then let go with a lead. */
  private hurl(lead: number) {
    this.pad.a = true;
    this.pad.x = 0;
    const bluff = lead && this.chance(0.3 * this.temper.sly) ? 0.25 : 0;
    this.after(deck.wind + 0.02 + bluff, () => {
      this.pad.x = lead;
      this.pad.a = false;
      this.after(0.05, () => (this.pad.x = 0));
    });
  }
}
export const robots = {
  chaseB: (t: number) => ({ x: 1, b: t % 0.6 < 0.05 }),
  pace: (t: number) => ({ x: t % 1.6 < 0.8 ? 1 : -1, b: t % 0.5 < 0.05 }),
  flee: () => ({ x: -1 }),
  throwAll: (t: number) => ({ x: t % 1.6 < 0.9 ? 1 : -1, a: t % 0.3 < 0.16 }),
};
