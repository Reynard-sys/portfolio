import { Bout, BoutOptions, Side, ease, mix, other, sat, toward } from "../core/bout";
import { Mind, Temper } from "../core/mind";

/** World units along the course, seconds. Lanes are 0 (far) to 2 (near). */
export const race = {
  length: 14600,
  lanes: 3,
  /** Rhythm: seconds per beat with no flow and with full flow. */
  beat: { slow: 0.54, fast: 0.36 },
  flow: 8,
  perfect: 0.045,
  good: 0.09,
  drag: 0.8,
  pull: { perfect: 132, good: 108 },
  /** What the sea gives you for doing nothing. */
  drift: 42,
  crab: 0.24,
  shift: 0.16,
  boat: 168,
  hit: { reach: 104, safe: 1 },
  current: { push: 150, long: 460 },
  surge: { push: 250, least: 0.34, burn: 0.72 },
  wake: { near: 120, far: 620, fill: 0.34, push: 48 },
  bump: 1.1,
  bell: 75,
} as const;

export type Hazard = { id: number; kind: "rock" | "barrel" | "current"; lane: number; x: number; gone: number };
export type Boat = {
  x: number;
  v: number;
  /** Extra speed from a current or a surge: gained and lost quickly. */
  extra: number;
  lane: number;
  /** Where the hull really is, between lanes while it changes. */
  y: number;
  /** Counts up by one each beat. Whole numbers are the moment to stroke. */
  phase: number;
  period: number;
  flow: number;
  /** The last beat that was used, so a beat cannot be rowed twice. */
  used: number;
  crab: number;
  surge: number;
  surging: boolean;
  drafting: boolean;
  current: boolean;
  safe: number;
  bumped: number;
  /** Seconds since the last crash, stroke. */
  hurt: number;
  stroke: number;
  strokes: number;
};
const boat = (side: Side): Boat => ({
  x: 0, v: 170, extra: 0, lane: side ? 0 : 2, y: side ? 0 : 2, phase: 0.35, period: race.beat.slow, flow: 0, used: 0, crab: 0,
  surge: 0.15, surging: false, drafting: false, current: false, safe: 0, bumped: 0, hurt: 9, stroke: 9, strokes: 0,
});

export class Race extends Bout {
  boats: [Boat, Boat] = [boat(0), boat(1)];
  hazards: Hazard[] = [];
  private held = [0, 0];
  private again = [0, 0];

  constructor(options: BoutOptions) {
    super(options);
    let id = 1, x = 1350, last = 1;
    const put = (kind: Hazard["kind"], lane: number, at: number) => this.hazards.push({ id: id++, kind, lane, x: at, gone: 0 });
    while (x < race.length - 1500) {
      const far = x / race.length, roll = this.random();
      let free = Math.floor(this.random() * 3);
      // A clear lane that never moves would be a race with nothing to steer round.
      if (free === last && this.random() < 0.7) free = (free + 1 + Math.floor(this.random() * 2)) % 3;
      last = free;
      const rest = [0, 1, 2].filter((l) => l !== free);
      if (this.random() < 0.5) rest.reverse();
      if (roll < 0.22) {
        put("rock", rest[0], x);
        if (far > 0.25) put("barrel", rest[1], x + 40);
      } else if (roll < 0.5) {
        put("rock", rest[0], x);
        put(far > 0.4 ? "rock" : "barrel", rest[1], x + 90);
      } else if (roll < 0.78) {
        // The fast water runs straight at a rock: ride it late, or leave it early.
        put("current", rest[0], x);
        put("rock", rest[0], x + race.current.long + 300);
        put("barrel", rest[1], x + 160);
        x += 640;
      } else {
        put("current", free, x);
        put("barrel", rest[0], x + 60);
        if (far > 0.5) put("rock", rest[1], x + 60);
      }
      x += mix(640, 500, far) + this.random() * 120;
    }
    // One fast lane to the line, and two boats that want it.
    put("current", 1, race.length - 820);
  }

  protected tick(dt: number) {
    if (!this.live) return;
    if (this.verdict) {
      for (const b of this.boats) {
        b.x += (b.v + b.extra) * dt;
        b.v = ease(b.v, 60, 1.2, dt);
        b.extra = ease(b.extra, 0, 3, dt);
        b.stroke += dt;
        b.hurt += dt;
      }
      return;
    }
    for (const s of [0, 1] as const) this.row(s, dt);
    for (const s of [0, 1] as const) this.steer(s, dt);
    this.travel(dt);
    for (const s of [0, 1] as const) this.meet(s);
    const [a, b] = this.boats;
    if (a.x >= race.length || b.x >= race.length || this.time > race.bell) {
      const winner: Side = a.x === b.x ? (a.v >= b.v ? 0 : 1) : a.x > b.x ? 0 : 1;
      this.score[winner] = 1;
      this.cue("finish", { side: winner, x: this.boats[winner].x });
      this.end(winner, Math.abs(a.x - b.x) < 90 ? "By the length of a nose" : "First across the line");
    }
  }

  private row(side: Side, dt: number) {
    const b = this.boats[side], before = Math.floor(b.phase);
    b.stroke += dt;
    b.hurt += dt;
    b.crab = Math.max(0, b.crab - dt);
    b.period = ease(b.period, mix(race.beat.slow, race.beat.fast, b.flow / race.flow), 5, dt);
    b.phase += dt / b.period;
    if (Math.floor(b.phase) > before) this.cue("beat", { side, power: b.flow / race.flow });
    // A beat let go by costs a little flow. A bad stroke costs a lot.
    const done = Math.floor(b.phase - race.good / b.period);
    if (done > b.used) {
      b.used = done;
      if (b.flow > 0) b.flow--;
    }
    b.v -= (b.v - race.drift) * race.drag * dt;
    if (b.crab || !this.pressed(side, "a", 0.02)) return;
    const near = Math.round(b.phase), off = (b.phase - near) * b.period;
    if (Math.abs(off) > race.good || b.used >= near) {
      b.crab = race.crab;
      b.v *= 0.86;
      b.flow = Math.max(0, b.flow - 3);
      b.used = Math.max(b.used, near);
      this.cue("crab", { side, x: b.x, power: off < 0 ? 0 : 1 });
      return;
    }
    b.used = near;
    b.stroke = 0;
    b.strokes++;
    const perfect = Math.abs(off) <= race.perfect;
    b.v += (perfect ? race.pull.perfect : race.pull.good) * (1 + 0.05 * this.edge[side]);
    if (perfect) {
      b.flow = Math.min(race.flow, b.flow + 1);
      b.surge = sat(b.surge + 0.012);
    }
    this.cue("stroke", { side, x: b.x, power: perfect ? 1 : 0.4 });
  }

  private steer(side: Side, dt: number) {
    const b = this.boats[side], y = this.pads[side].y, way = y > 0.5 ? 1 : y < -0.5 ? -1 : 0;
    b.bumped = Math.max(0, b.bumped - dt);
    this.again[side] -= dt;
    if (way && (way !== this.held[side] || this.again[side] <= 0)) {
      this.again[side] = 0.3;
      this.turn(side, way);
    }
    this.held[side] = way;
    b.y = toward(b.y, b.lane, dt / race.shift);
    if (b.surging) {
      b.surge -= race.surge.burn * dt;
      if (b.surge <= 0) { b.surge = 0; b.surging = false; }
    } else if (b.surge >= race.surge.least && this.pressed(side, "b")) {
      b.surging = true;
      this.cue("surge", { side, x: b.x });
    }
  }
  private turn(side: Side, way: number) {
    const b = this.boats[side], foe = this.boats[other(side)], lane = b.lane + way;
    if (lane < 0 || lane >= race.lanes) return;
    const beside = Math.abs(foe.x - b.x) < race.boat * 0.82;
    if (!beside || foe.lane !== lane) {
      b.lane = lane;
      this.cue("turn", { side, x: b.x });
      return;
    }
    const on = lane + way, at = { x: (b.x + foe.x) / 2, y: (b.lane + lane) / 2 };
    if (foe.surging || foe.bumped > 0 || on < 0 || on >= race.lanes) {
      // Nowhere for them to go: the shove comes back.
      b.v *= 0.94;
      b.y = mix(b.lane, lane, 0.4);
      foe.v *= 0.97;
      this.cue("knock", { side, ...at });
      return;
    }
    b.lane = lane;
    foe.lane = on;
    foe.bumped = race.bump;
    foe.v *= 0.88;
    foe.flow = Math.max(0, foe.flow - 2);
    this.stop(0.05);
    this.cue("bump", { side, ...at });
  }

  private travel(dt: number) {
    const was = this.boats.map((b) => b.x);
    for (const s of [0, 1] as const) {
      const b = this.boats[s], foe = this.boats[other(s)], gap = foe.x - b.x;
      b.safe = Math.max(0, b.safe - dt);
      const lane = Math.round(b.y);
      const inside = this.hazards.some((h) => h.kind === "current" && h.lane === lane && b.x + 60 > h.x && b.x < h.x + race.current.long);
      if (inside && !b.current) this.cue("current", { side: s, x: b.x });
      b.current = inside;
      const inWake = Math.abs(foe.y - b.y) < 0.4 && gap > race.wake.near && gap < race.wake.far;
      if (inWake && !b.drafting) this.cue("wake", { side: s });
      b.drafting = inWake;
      if (inWake && !b.surging) {
        const before = b.surge;
        b.surge = sat(b.surge + race.wake.fill * dt);
        if (before < 1 && b.surge >= 1) this.cue("full", { side: s, x: b.x });
      }
      b.extra = ease(b.extra, (b.surging ? race.surge.push : 0) + (inside ? race.current.push : 0) + (inWake ? race.wake.push : 0), b.surging || inside ? 9 : 3.2, dt);
      b.x += (b.v + b.extra) * dt;
    }
    const front: Side = was[0] >= was[1] ? 0 : 1, a = this.boats[front], b = this.boats[other(front)];
    if (a.lane !== b.lane || Math.abs(a.y - b.y) >= 0.5 || a.x - b.x >= race.boat || a.x - b.x <= race.boat * 0.4) return;
    if (b.surging && !a.bumped) {
      // A surge into the stern spins them out of the lane.
      a.lane = a.lane !== 1 ? 1 : this.random() < 0.5 ? 0 : 2;
      a.bumped = race.bump;
      a.v *= 0.72;
      a.flow = Math.max(0, a.flow - 3);
      a.hurt = 0;
      this.stop(0.07);
      this.cue("ram", { side: front, x: a.x, y: a.y });
      return;
    }
    b.x = a.x - race.boat;
    if (b.v + b.extra <= a.v + a.extra) return;
    b.v = Math.min(b.v, Math.max(120, a.v * 0.97));
    if (!b.bumped) {
      b.bumped = 0.6;
      this.cue("blocked", { side: other(front), x: b.x + 80, y: b.y });
    }
  }
  private meet(side: Side) {
    const b = this.boats[side];
    for (const h of this.hazards) {
      if (h.gone || h.kind === "current" || Math.abs(h.x - b.x) > race.hit.reach || Math.abs(h.lane - b.y) > 0.46) continue;
      if (h.kind === "barrel") {
        if (b.safe && !b.surging) continue;
        h.gone = this.time;
        this.cue("smash", { side, x: h.x, y: h.lane, power: b.surging ? 0.3 : 0.6 });
        if (b.surging) continue;
        b.v *= 0.66;
        b.flow = Math.max(0, b.flow - 3);
        b.safe = 0.4;
        b.hurt = 0.25;
      } else if (!b.safe) {
        b.v = Math.min(b.v * 0.36, 130);
        b.extra = 0;
        b.flow = 0;
        b.surging = false;
        b.safe = race.hit.safe;
        b.hurt = 0;
        this.stop(0.08);
        this.cue("crash", { side, x: b.x + 80, y: h.lane });
      }
    }
  }
}

export class RaceMind extends Mind<Race> {
  /** The last beat already decided. */
  private beat = 0;
  private spotted = new Map<number, boolean>();
  private look = 0;
  private turning = false;
  /** Good days and bad days. Steady hands have fewer of either. */
  private form = 1;

  constructor(bout: Race, side: Side, skill: number, temper: Temper, seed: string) {
    super(bout, side, skill, temper, seed);
    this.form = 0.72 + 0.56 * this.random();
  }
  protected plan(dt: number) {
    const { bout, side, skill } = this, me = bout.boats[side];
    if (!bout.live) return;
    // Rowing: aim for the next beat and miss it the way a hand does.
    const next = Math.floor(me.phase + 0.55);
    if (next > this.beat) {
      this.beat = next;
      const fast = me.flow / race.flow, flustered = me.hurt < 0.5 || me.bumped > 0.5;
      const spread = mix(0.042, 0.03, skill) * this.form * (1 + 0.25 * fast) * (flustered ? 1.5 : 1);
      const wobble = (this.random() + this.random() + this.random() - 1.5) * 2 * spread;
      if (!this.chance(mix(0.055, 0.02, skill) * this.form + (flustered ? 0.12 : 0)))
        this.after(Math.max(0.01, (next - me.phase) * me.period + wobble), () => this.tap("a", 0.05));
    }
    this.look -= dt;
    if (this.look > 0) return;
    this.look = mix(0.2, 0.1, skill);
    this.steer();
    this.spend();
  }
  private steer() {
    const { bout, side, skill, temper } = this, me = bout.boats[side], foe = bout.boats[other(side)];
    if (this.turning) return;
    const speed = me.v + me.extra, view = Math.max(440, speed * mix(1.15, 1.7, skill));
    const lead = me.x - foe.x, beside = Math.abs(lead) < race.boat * 0.82;
    const cost = [0, 0, 0];
    for (const h of bout.hazards) {
      const away = h.x - me.x;
      if (h.gone || away > view || away < (h.kind === "current" ? -race.current.long * 0.6 : -race.hit.reach)) continue;
      // Each one is noticed or overlooked once, the way an eye slides past a rock.
      if (!this.spotted.has(h.id)) this.spotted.set(h.id, this.knows(0.84, 0.97));
      if (h.kind === "current") cost[h.lane] -= mix(0.3, 1, skill) * (away < 260 ? 1 : 0.5);
      else if (this.spotted.get(h.id)) cost[h.lane] += (h.kind === "rock" ? 6 : me.surging ? 0 : 3) * (1.35 - away / view / 1.2);
    }
    for (let l = 0; l < 3; l++) {
      cost[l] += Math.abs(l - me.lane) * 0.32;
      // Tuck in while the surge fills, then get out from behind them.
      if (lead < -race.boat && lead > -race.wake.far * 1.15 && foe.lane === l)
        cost[l] += me.surge < 0.98 && lead < -race.boat * 1.15 ? -mix(0.25, 1.1, skill) : 0.7;
      if (beside && foe.lane === l && l !== me.lane) {
        const on = l + (l - me.lane), rock = bout.hazards.some((h) => h.kind === "rock" && h.lane === on && h.x - foe.x > 60 && h.x - foe.x < speed * 0.9);
        cost[l] += on < 0 || on > 2 || foe.bumped ? 2.2 : rock ? -2.4 * skill * (0.5 + temper.sly) : 0.5 - 0.7 * temper.bold;
      }
      // In front with someone filling up behind: slip out of their reach before they come through.
      if (lead > race.boat && lead < 420 && foe.surge > 0.6 && foe.lane === l) cost[l] += mix(0, 0.6, skill);
      cost[l] += this.random() * mix(0.7, 0.12, skill);
    }
    const best = cost.indexOf(Math.min(...cost));
    if (best === me.lane || cost[me.lane] - cost[best] < 0.35) return;
    const way = Math.sign(best - me.lane);
    // Never swing through a rock to get to clear water.
    if (cost[me.lane + way] > 4 && cost[me.lane] < 4.5) return;
    this.turning = true;
    this.after(this.reaction(), () => {
      this.pad.y = way;
      this.after(0.07, () => {
        this.pad.y = 0;
        this.turning = false;
      });
    });
  }
  private spend() {
    const { bout, side, skill } = this, me = bout.boats[side], foe = bout.boats[other(side)], lead = me.x - foe.x;
    if (me.surge < race.surge.least || me.surging || me.hurt < 0.8) return;
    const speed = me.v + me.extra;
    const clear = !bout.hazards.some((h) => h.kind === "rock" && h.lane === me.lane && h.x > me.x && h.x < me.x + 420 + speed * 0.4);
    const behind = lead < 0 && lead > -race.wake.far;
    const want = me.surge > 0.96 || race.length - me.x < 1500 || (behind && me.surge > 0.7) || this.chance(mix(0.05, 0, skill));
    if (want && (clear || !this.knows(0.4, 1)) && this.notice("spend", Math.floor(this.clock / 0.6))) this.after(this.reaction(), () => this.tap("b"));
  }
}
