import { Bout, BoutOptions, Side, clamp, mix, other, sat } from "../core/bout";
import { Mind } from "../core/mind";
import { Late } from "./late";

export type Kind = "coins" | "goblet" | "map" | "ruby" | "crown" | "chest";
export const worth: Record<Kind, number> = { coins: 1, goblet: 1, map: 1, ruby: 2, crown: 3, chest: 5 };
export const hold = {
  left: 142,
  right: 818,
  top: 222,
  bottom: 520,
  bell: 45,
  /** In the last stretch everything you bank pays double. Hoarding for it is the gamble. */
  rush: 11,
  chestAt: 17,
  speed: 262,
  /** Each point of loot on your back costs this share of your speed. */
  drag: 0.072,
  slowest: 0.42,
  pick: 40,
  bank: { reach: 58, every: 0.2 },
  tackle: { wind: 0.35, go: 0.24, speed: 640, reach: 50, prone: 0.8, catch: 0.22 },
  stun: 0.85,
  safe: 1.1,
  drop: 0.5,
} as const;
export const banks = [{ x: 178, y: 366 }, { x: 782, y: 366 }] as const;
export const posts = [{ x: 392, y: 296, r: 34 }, { x: 568, y: 436, r: 34 }] as const;

export type Item = { id: number; kind: Kind; x: number; y: number; vx: number; vy: number; fall: number; keep: Side | null; keepFor: number };
export type Act = "run" | "wind" | "tackle" | "prone" | "stun" | "catch" | "win" | "lose";
export class Thief {
  x: number;
  y = 366;
  act: Act = "run";
  t = 0;
  id = 0;
  face: 1 | -1;
  dx = 0;
  dy = 0;
  moving = false;
  sack: Kind[] = [];
  safe = 0;
  banking = 0;
  dropping = 0;
  constructor(readonly side: Side) {
    this.x = side ? 700 : 260;
    this.face = side ? -1 : 1;
  }
  get load() {
    return this.sack.reduce((n, k) => n + worth[k], 0);
  }
}

export class Loot extends Bout {
  men: [Thief, Thief] = [new Thief(0), new Thief(1)];
  items: Item[] = [];
  clock: number = hold.bell;
  sudden = false;
  /** Seconds of warning left before the captain's chest lands. */
  chest: "waiting" | "coming" | "down" = "waiting";
  private spawn = 0.2;
  private count = 0;
  private extra = 0;
  constructor(options: BoutOptions) {
    super(options);
    for (let i = 0; i < 3; i++) this.place(i % 2 ? "coins" : "goblet", i - 1);
  }
  get rush() {
    return this.clock <= hold.rush;
  }
  pace(m: Thief) {
    return hold.speed * Math.max(hold.slowest, 1 - hold.drag * m.load) * (1 + 0.06 * this.edge[m.side]);
  }
  private set(m: Thief, act: Act) {
    m.act = act;
    m.t = 0;
    m.id++;
  }

  /** New loot lands near the middle line so neither chest is closer to it on average. */
  private place(kind: Kind, slot?: number) {
    let x = 480,
      y = 366;
    for (let i = 0; i < 12; i++) {
      if (slot !== undefined) y = 366 + slot * 105;
      else if (kind !== "chest") {
        const spread = kind === "crown" ? 60 : 205;
        x = 480 + (this.random() * 2 - 1) * spread;
        y = mix(hold.top + 22, hold.bottom - 16, this.random());
      }
      if (posts.every((p) => Math.hypot(p.x - x, p.y - y) > p.r + 28) && this.items.every((o) => Math.hypot(o.x - x, o.y - y) > 60)) break;
      if (slot !== undefined || kind === "chest") break;
    }
    const item: Item = { id: ++this.count, kind, x, y, vx: 0, vy: 0, fall: kind === "chest" ? 1.6 : 0.65, keep: null, keepFor: 0 };
    this.items.push(item);
    return item;
  }

  protected tick(dt: number) {
    for (const m of this.men) m.t += dt;
    if (!this.live || this.verdict) return;
    if (!this.sudden) {
      const before = this.rush;
      this.clock = Math.max(0, this.clock - dt);
      if (this.rush && !before) this.cue("rush");
      if (this.clock <= 0) return this.bell();
    } else if ((this.extra += dt) > 16) return this.finish(this.random() < 0.5 ? 0 : 1, "on the cook's word");
    this.supply(dt);
    for (const m of this.men) this.move(m, dt);
    this.bodies();
    this.collide();
    for (const m of this.men) this.pockets(m, dt);
  }
  private bell() {
    const [p, q] = this.score;
    if (p !== q) return this.finish(p > q ? 0 : 1, "at the bell");
    this.sudden = true;
    this.place("crown");
    this.cue("sudden");
  }
  private finish(winner: Side, how: string) {
    this.set(this.men[winner], "win");
    this.set(this.men[other(winner)], "lose");
    this.stop(0.12);
    this.end(winner, `${this.score[0]}–${this.score[1]} in gold, ${how}`);
  }
  private supply(dt: number) {
    if (this.chest === "waiting" && hold.bell - this.clock > hold.chestAt) {
      this.chest = "coming";
      this.place("chest");
      this.cue("chest");
    }
    if ((this.spawn -= dt) <= 0) {
      const heat = sat((hold.bell - this.clock) / hold.bell);
      this.spawn = mix(1.75, 1.05, heat) * (0.75 + this.random() * 0.5);
      if (this.items.length < 7) {
        const roll = this.random();
        this.place(roll < 0.27 ? "coins" : roll < 0.46 ? "goblet" : roll < 0.6 ? "map" : roll < 0.87 - 0.1 * heat ? "ruby" : "crown");
      }
    }
    for (const i of this.items) {
      if (i.fall > 0) {
        i.fall -= dt;
        if (i.fall <= 0) {
          if (i.kind === "chest") this.chest = "down";
          this.cue("land", { x: i.x, y: i.y, text: i.kind });
        }
        continue;
      }
      i.keepFor -= dt;
      const slow = Math.exp(-5 * dt);
      i.x = clamp(i.x + i.vx * dt, hold.left, hold.right);
      i.y = clamp(i.y + i.vy * dt, hold.top, hold.bottom);
      i.vx *= slow;
      i.vy *= slow;
      for (const p of posts) this.push(i, p.x, p.y, p.r + 16);
    }
  }
  private push(o: { x: number; y: number }, x: number, y: number, r: number) {
    const d = Math.hypot(o.x - x, o.y - y);
    if (d >= r || !d) return false;
    o.x = x + ((o.x - x) / d) * r;
    o.y = y + ((o.y - y) / d) * r;
    return true;
  }

  private move(m: Thief, dt: number) {
    const pad = this.pads[m.side],
      size = Math.hypot(pad.x, pad.y),
      on = size > 0.3;
    m.safe = Math.max(0, m.safe - dt);
    m.moving = false;
    const { tackle } = hold;
    if (m.act === "run") {
      if (on) {
        m.dx = pad.x / size;
        m.dy = pad.y / size;
        if (Math.abs(m.dx) > 0.2) m.face = m.dx > 0 ? 1 : -1;
        const v = this.pace(m) * Math.min(1, size);
        m.x += m.dx * v * dt;
        m.y += m.dy * v * dt;
        m.moving = true;
      }
      if (this.pressed(m.side, "a", 0.1)) {
        if (!m.dx && !m.dy) m.dx = m.face;
        this.set(m, "wind");
        this.cue("wind", { side: m.side });
      } else if (this.pressed(m.side, "b", 0.1) && m.sack.length) this.toss(m);
    } else if (m.act === "wind") {
      if (m.t >= tackle.wind) {
        this.set(m, "tackle");
        this.cue("lunge", { side: m.side, x: m.x, y: m.y });
      }
    } else if (m.act === "tackle") {
      const v = tackle.speed * mix(1, 0.62, sat(m.load / 8));
      m.x += m.dx * v * dt;
      m.y += m.dy * v * dt;
      if (m.t >= tackle.go) {
        this.set(m, "prone");
        this.cue("whiff", { side: m.side, x: m.x, y: m.y });
      }
    } else {
      const wait = m.act === "prone" ? tackle.prone : m.act === "catch" ? tackle.catch : hold.stun;
      if (m.t >= wait) {
        if (m.act === "stun") m.safe = hold.safe;
        this.set(m, "run");
      }
    }
    for (const p of posts) {
      if (this.push(m, p.x, p.y, p.r + 18) && m.act === "tackle") {
        this.set(m, "prone");
        this.cue("crash", { side: m.side, x: m.x, y: m.y });
      }
    }
    m.x = clamp(m.x, hold.left, hold.right);
    m.y = clamp(m.y, hold.top, hold.bottom);
  }
  /** Drop the top piece behind you: lighter at once, and it lands in a chaser's path. */
  private toss(m: Thief) {
    const kind = m.sack.pop()!;
    const item = this.place(kind);
    Object.assign(item, { x: m.x - m.dx * 26, y: m.y - m.dy * 26, vx: -m.dx * 170, vy: -m.dy * 170, fall: 0, keep: m.side, keepFor: 0.9 });
    this.cue("drop", { side: m.side, x: m.x, y: m.y });
  }
  private bodies() {
    const [a, b] = this.men;
    if (a.act !== "run" || b.act !== "run") return;
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    if (d >= 38) return;
    const k = (38 - d) / 2 / d;
    a.x -= (b.x - a.x) * k;
    a.y -= (b.y - a.y) * k;
    b.x += (b.x - a.x) * k;
    b.y += (b.y - a.y) * k;
  }
  private collide() {
    const [a, b] = this.men;
    const close = Math.hypot((b.x - a.x) * 1, (b.y - a.y) * 1.15) < hold.tackle.reach;
    if (!close) return;
    if (a.act === "tackle" && b.act === "tackle") {
      for (const m of this.men) {
        this.spill(m, 1);
        this.set(m, "stun");
      }
      this.stop(0.1);
      this.cue("clash", { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      return;
    }
    for (const m of this.men) {
      const foe = this.men[other(m.side)];
      if (m.act !== "tackle" || foe.safe > 0 || foe.act === "stun") continue;
      const lost = foe.load;
      this.spill(foe, 99, m);
      this.set(foe, "stun");
      this.set(m, "catch");
      this.stop(lost >= 4 ? 0.14 : 0.09);
      this.cue("tackled", { side: foe.side, x: foe.x, y: foe.y, power: sat(0.35 + lost / 9) });
    }
  }
  private spill(m: Thief, most: number, by?: Thief) {
    const gone = m.sack.splice(-most);
    gone.forEach((kind, i) => {
      const item = this.place(kind),
        a = (by ? Math.atan2(366 - m.y, 480 - m.x) : this.random() * 6.3) + ((i + 0.5) / gone.length - 0.5) * 2.4;
      Object.assign(item, { x: m.x, y: m.y, vx: Math.cos(a) * 430, vy: Math.sin(a) * 330, fall: 0, keep: m.side, keepFor: 0.95 });
    });
  }
  private pockets(m: Thief, dt: number) {
    const bank = banks[m.side];
    if (m.act !== "run") {
      m.banking = 0;
      return;
    }
    if (Math.hypot(bank.x - m.x, bank.y - m.y) < hold.bank.reach) {
      if (m.sack.length) {
        if ((m.banking += dt) >= hold.bank.every) {
          m.banking = 0;
          const kind = m.sack.pop()!,
            pay = worth[kind] * (this.rush || this.sudden ? 2 : 1);
          this.score[m.side] += pay;
          this.cue("bank", { side: m.side, power: sat(pay / 6), text: "+" + pay });
          if (this.sudden) return this.finish(m.side, "with the last crown");
        }
        return;
      }
      m.banking = 0;
    } else {
      m.banking = 0;
    }
    for (const i of this.items) {
      if (i.fall > 0 || (i.keepFor > 0 && i.keep === m.side) || m.sack.length >= 9) continue;
      if (Math.hypot(i.x - m.x, (i.y - m.y) * 1.1) > hold.pick) continue;
      m.sack.push(i.kind);
      this.items.splice(this.items.indexOf(i), 1);
      this.cue("pick", { side: m.side, x: i.x, y: i.y, power: worth[i.kind] / 5, text: i.kind });
      break;
    }
  }
}

type Seen = { x: number; y: number; load: number; vx: number; vy: number };
type Plan = { x: number; y: number; foe?: boolean; bank?: boolean };
/** Shops like a person: nearest good thing first, home before it gets greedy, and an eye on your pockets. */
export class LootMind extends Mind<Loot> {
  private late = new Late<Seen>(90);
  private last = { x: 0, y: 0 };
  private lag = 0.3;
  private next = 0;
  private plan_: Plan = { x: 480, y: 366 };
  private swing = 0;
  private dodge: { x: number; y: number; until: number } | null = null;
  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  private get wise() {
    return 0.04 + 0.96 * (1 - (1 - this.skill) ** 1.1);
  }
  protected plan(dt: number) {
    const { bout, me, foe } = this;
    this.late.push({ x: foe.x, y: foe.y, load: foe.load, vx: (foe.x - this.last.x) / dt, vy: (foe.y - this.last.y) / dt });
    this.last = { x: foe.x, y: foe.y };
    if (this.notice("foe", foe.id) && foe.act === "wind") {
      // A crouching rival is about to dive along a line. Step off it.
      this.after(this.reaction(), () => {
        const seen = this.late.see(this.lag),
          gap = Math.hypot(seen.x - me.x, seen.y - me.y);
        if (gap > 210 || !this.chance(mix(0.15, 0.9, this.wise))) return;
        const way = this.chance(0.5) ? 1 : -1;
        this.dodge = { x: (-(seen.y - me.y) / (gap || 1)) * way, y: ((seen.x - me.x) / (gap || 1)) * way, until: this.clock + 0.24 };
      });
    }
    if (this.clock >= this.next) {
      this.next = this.clock + mix(0.95, 0.2, Math.sqrt(this.skill)) * (0.7 + this.random() * 0.6);
      this.lag = Math.min(0.7, this.reaction());
      this.decide();
    }
    this.steer();
    this.pounce();
    if (bout.verdict) this.pad = { x: 0, y: 0, a: false, b: false };
  }
  private far(x: number, y: number) {
    return Math.hypot(x - this.me.x, y - this.me.y);
  }
  private decide() {
    const { bout, me, wise } = this,
      { bold, patient } = this.temper,
      seen = this.late.see(this.lag),
      home = banks[this.side],
      speed = bout.pace(me),
      toHome = this.far(home.x, home.y) / speed,
      gap = this.far(seen.x, seen.y);
    const load = me.load;
    // Anyone can see the clock. Not everyone leaves in time.
    const due = bout.clock - toHome - me.sack.length * hold.bank.every;
    if (load && !bout.sudden && due < mix(0.2, 1.1, wise) + this.random() * 0.8) return this.go({ ...home, bank: true });
    const options: [number, Plan][] = [];
    const threat = sat((260 - gap) / 200) * sat(load / 5);
    // With the rush close, a wise pirate holds on for double pay unless somebody is near.
    const soon = bout.clock - hold.rush,
      wait = soon > 0 && soon < 5 ? wise * 0.9 * (1 - threat) : 0;
    if (load) options.push([((load / 3.4) * mix(1.25, 0.8, bold) + threat * 1.1 + (bout.rush ? 0.5 : 0)) * (1 - wait) + (toHome < 0.35 ? 0.7 : 0), { ...home, bank: true }]);
    for (const i of bout.items) {
      if (i.fall > 0.5 && i.kind !== "chest") continue;
      const mine = Math.max(this.far(i.x, i.y) / speed, Math.max(0, i.fall)),
        theirs = Math.hypot(i.x - seen.x, i.y - seen.y) / (hold.speed * Math.max(hold.slowest, 1 - hold.drag * seen.load)),
        beaten = theirs < mine - 0.1 ? mix(0.85, 0.35, wise) : 1;
      if (bout.clock < mine + this.dist(i, home) / (speed * 0.85) + 0.4 && !bout.sudden) continue;
      options.push([((0.55 + worth[i.kind] * 0.52) / (0.42 + mine)) * beaten * (load > 6 ? 0.6 : 1), { x: i.x, y: i.y }]);
    }
    const loot = seen.load;
    if (loot && this.foe.safe <= 0 && this.foe.act !== "stun")
      options.push([(loot * 0.62 * mix(0.6, 1.35, bold)) / (0.55 + gap / 330) * mix(0.55, 1, wise) * (load > 4 ? 0.45 : 1), { x: seen.x, y: seen.y, foe: true }]);
    if (!options.length) return this.go({ x: 480 + (this.side ? 60 : -60) * patient, y: 366 });
    const heat = mix(1.6, 0.12, this.skill);
    options.forEach((o) => (o[0] += (this.random() - 0.5) * heat));
    this.go(options.sort((p, q) => q[0] - p[0])[0][1]);
    // Being run down with full pockets: let one go so they trip over it or slow down.
    if (load >= 3 && gap < 135 && !this.plan_.foe && toHome > 0.45 && this.foe.act === "run" && this.chance(wise * (0.01 + 0.06 * this.temper.sly))) this.tap("b");
  }
  private dist(i: { x: number; y: number }, j: { x: number; y: number }) {
    return Math.hypot(i.x - j.x, i.y - j.y);
  }
  private go(plan: Plan) {
    this.plan_ = plan;
  }
  private steer() {
    const { me, plan_ } = this;
    if (this.dodge && this.clock < this.dodge.until) {
      this.pad.x = this.dodge.x;
      this.pad.y = this.dodge.y;
      return;
    }
    let { x, y } = plan_;
    if (plan_.foe) {
      const seen = this.late.see(this.lag),
        lead = mix(0.05, 0.3, this.wise);
      x = seen.x + clamp(seen.vx, -300, 300) * (this.lag + lead);
      y = seen.y + clamp(seen.vy, -300, 300) * (this.lag + lead);
    }
    let dx = x - me.x,
      dy = y - me.y;
    const d = Math.hypot(dx, dy);
    if (d < (plan_.bank ? 26 : 8)) {
      this.pad.x = this.pad.y = 0;
      return;
    }
    dx /= d;
    dy /= d;
    // Round the barrels instead of grinding along them.
    for (const p of posts) {
      const ox = p.x - me.x,
        oy = p.y - me.y,
        ahead = ox * dx + oy * dy,
        off = ox * dy - oy * dx;
      if (ahead > 0 && ahead < Math.min(d, 130) && Math.abs(off) < p.r + 26) {
        // Pass on whichever side the straight line already leans toward.
        const way = off >= 0 ? 1 : -1,
          sx = -dy * way,
          sy = dx * way;
        dx += sx * 0.9;
        dy += sy * 0.9;
      }
    }
    this.swing += (this.random() - 0.5) * 0.02;
    this.swing *= 0.98;
    const n = Math.hypot(dx, dy) || 1;
    this.pad.x = dx / n - (dy / n) * this.swing;
    this.pad.y = dy / n + (dx / n) * this.swing;
  }
  private pounce() {
    const { me, foe, wise } = this;
    if (me.act !== "run" || this.pad.a || foe.safe > 0 || foe.act === "stun" || !this.live) return;
    const seen = this.late.see(this.lag),
      gap = this.far(seen.x, seen.y),
      reach = mix(205, 118, wise);
    const wants = this.plan_.foe || (seen.load >= 2 && gap < 120);
    if (!wants || gap > reach || (!seen.load && !this.chance(0.002))) return;
    if (this.clock < this.ready) return;
    this.ready = this.clock + mix(0.6, 0.35, this.skill) + this.random() * 0.4;
    // Dive at where they will be, not where they are.
    const lead = this.lag + hold.tackle.wind + (gap / hold.tackle.speed) * mix(0.4, 1, wise),
      x = seen.x + clamp(seen.vx, -300, 300) * lead * mix(0.4, 1, wise) - me.x,
      y = seen.y + clamp(seen.vy, -300, 300) * lead * mix(0.4, 1, wise) - me.y,
      d = Math.hypot(x, y) || 1;
    if (d > hold.tackle.speed * hold.tackle.go + hold.tackle.reach - 4 && this.chance(wise)) return;
    const wrong = (this.random() - 0.5) * mix(0.7, 0.25, wise);
    this.dodge = { x: x / d - (y / d) * wrong, y: y / d + (x / d) * wrong, until: this.clock + 0.09 };
    this.pad.x = this.dodge.x;
    this.pad.y = this.dodge.y;
    this.after(0.02, () => this.tap("a", 0.06));
  }
  private ready = 0;
  private get live() {
    return this.bout.live && !this.bout.verdict;
  }
}
