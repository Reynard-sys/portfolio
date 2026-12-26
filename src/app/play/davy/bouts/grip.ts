import { Bout, BoutOptions, Side, clamp, mix, other, sat, toward } from "../core/bout";
import { Mind } from "../core/mind";

export const arm = {
  pins: 2,
  /** Past this the crowd starts counting. Stay there and it is a pin even without touching down. */
  brink: 0.78,
  count: 2.4,
  surge: { wind: 0.44, drive: 0.24, rest: 0.26, cost: 25, push: 0.24 },
  roll: { wind: 0.35, live: 0.16, rest: 0.3, cost: 15, push: 0.05 },
  /** A lock is quick to set, quick to tire, and cannot be thrown up again at once. It stays shut for `least`, so a feint can draw it out. */
  lock: { set: 0.09, least: 0.42, most: 1.5, rest: 0.22, cost: 5, drain: 19 },
  /** Swapping out of a surge while it is still only a wind-up. */
  swap: { until: 0.34, cost: 6 },
  open: { held: 0.72, broken: 0.72, caught: 0.42 },
  regain: 21,
  breath: 100,
  /** Arms tire: every shove moves further as the round goes on, and then the bell calls it. */
  tireAt: 9,
  bell: 24,
} as const;

export type Act = "ready" | "surge" | "drive" | "roll" | "twist" | "lock" | "rest" | "open" | "won" | "lost";
export class Wrestler {
  act: Act = "ready";
  t = 0;
  id = 0;
  hold = 0;
  breath: number = arm.breath;
  /** Already decided what this surge or roll did. */
  spent = false;
  tired = false;
  constructor(readonly side: Side) {}
  get busy() {
    return this.act !== "ready";
  }
}

export class Grip extends Bout {
  men: [Wrestler, Wrestler] = [new Wrestler(0), new Wrestler(1)];
  phase: "ready" | "grip" | "over" = "ready";
  wait = 0.6;
  round = 1;
  t = 0;
  /** Hands, -1 is flat on side 0's pad and 1 is flat on side 1's. */
  x = 0;
  private goal = 0;
  /** Seconds left on the crowd's count, and who it is against. */
  count: number = arm.count;
  brink: Side | null = null;
  private centred = [true, true];
  constructor(options: BoutOptions) {
    super(options);
  }
  /** How far a shove goes now that arms are tiring. */
  get tire() {
    return 1 + sat((this.t - arm.tireAt) / 12) * 0.9;
  }
  private set(w: Wrestler, act: Act, hold = 0) {
    w.act = act;
    w.t = 0;
    w.id++;
    w.hold = hold;
    w.spent = false;
  }
  private pay(w: Wrestler, cost: number) {
    w.tired = w.breath < cost;
    w.breath = Math.max(0, w.breath - cost);
    if (w.tired) this.cue("winded", { side: w.side });
  }
  /** Move the hands toward `side`'s rival. The last inch gives way slowly. */
  private shove(side: Side, amount: number) {
    const way = side ? -1 : 1,
      w = this.men[side],
      against = this.x * way > arm.brink - 0.04 ? 0.55 : 1;
    const far = amount * this.tire * (w.tired ? 0.45 : 1) * (1 + 0.1 * this.edge[side]) * against;
    this.goal = clamp(this.goal + way * far, -1, 1);
    return far;
  }

  protected tick(dt: number) {
    for (const w of this.men) w.t += dt;
    if (!this.live || this.verdict) return;
    if (this.phase !== "grip") {
      if ((this.wait -= dt) > 0) return;
      if (this.phase === "over") {
        this.men = [new Wrestler(0), new Wrestler(1)];
        this.round++;
        this.t = this.x = this.goal = 0;
        this.brink = null;
        this.phase = "ready";
        this.wait = 0.6;
        this.cue("round");
      } else {
        this.phase = "grip";
        this.clearInput();
        this.cue("go");
      }
      return;
    }
    const before = this.t;
    this.t += dt;
    if (before < arm.tireAt && this.t >= arm.tireAt) this.cue("tiring");
    for (const w of this.men) this.hand(w, dt);
    this.meet();
    this.x = toward(this.x, this.goal, 1.7 * dt);
    this.edgeOf(dt);
  }

  private hand(w: Wrestler, dt: number) {
    const pad = this.pads[w.side],
      flick = Math.abs(pad.x) > 0.5 && this.centred[w.side];
    if (Math.abs(pad.x) > 0.5) this.centred[w.side] = false;
    else if (Math.abs(pad.x) < 0.25) this.centred[w.side] = true;
    if (w.act === "ready") {
      w.breath = Math.min(arm.breath, w.breath + arm.regain * dt);
      if (this.pressed(w.side, "b", 0.12) || (pad.b && w.t > 0.25)) this.lock(w);
      else if (flick) this.roll(w);
      else if (this.pressed(w.side, "a", 0.12)) {
        this.set(w, "surge");
        this.cue("wind", { side: w.side });
      }
    } else if (w.act === "surge") {
      if (w.t < arm.swap.until && (flick || this.pressed(w.side, "b", 0.04))) {
        w.breath = Math.max(0, w.breath - arm.swap.cost);
        this.cue("swap", { side: w.side });
        if (flick) this.roll(w);
        else this.lock(w);
      } else if (w.t >= arm.surge.wind) {
        this.pay(w, arm.surge.cost);
        this.set(w, "drive");
        this.cue("surge", { side: w.side });
      }
    } else if (w.act === "drive") {
      if (w.t >= arm.surge.drive) this.set(w, "rest", arm.surge.rest);
    } else if (w.act === "roll") {
      if (w.t >= arm.roll.wind) {
        this.pay(w, arm.roll.cost);
        this.set(w, "twist");
        this.cue("twist", { side: w.side });
      }
    } else if (w.act === "twist") {
      if (w.t >= arm.roll.live) {
        if (!w.spent) this.shove(w.side, arm.roll.push);
        this.set(w, "rest", arm.roll.rest);
      }
    } else if (w.act === "lock") {
      w.breath = Math.max(0, w.breath - arm.lock.drain * dt);
      if ((!pad.b && w.t > arm.lock.least) || w.t > arm.lock.most || w.breath <= 0) this.set(w, "rest", arm.lock.rest);
    } else if (w.t >= w.hold) this.set(w, "ready");
  }
  private lock(w: Wrestler) {
    this.pay(w, arm.lock.cost);
    this.set(w, "lock");
    this.cue("lock", { side: w.side });
  }
  private roll(w: Wrestler) {
    this.set(w, "roll");
    this.cue("curl", { side: w.side });
  }

  private meet() {
    const [a, b] = this.men;
    if (a.act === "drive" && b.act === "drive" && !a.spent && !b.spent) {
      // Two surges cancel out. The one with more left in the lungs takes the inch.
      a.spent = b.spent = true;
      const gap = a.breath - b.breath;
      if (Math.abs(gap) > 4) this.shove(gap > 0 ? 0 : 1, 0.07);
      for (const w of this.men) this.set(w, "rest", 0.4);
      this.stop(0.09);
      this.cue("clash");
      return;
    }
    for (const w of this.t % 0.02 < 0.01 ? [a, b] : [b, a]) {
      const foe = this.men[other(w.side)];
      if (w.spent) continue;
      if (w.act === "drive") {
        const { push } = arm.surge;
        if (foe.act === "lock" && foe.t >= arm.lock.set) {
          w.spent = true;
          foe.breath = Math.min(arm.breath, foe.breath + 14);
          this.shove(foe.side, 0.08);
          this.set(w, "open", arm.open.held);
          this.stop(0.09);
          this.cue("held", { side: foe.side });
        } else if (foe.act === "surge" && foe.t > arm.surge.wind - 0.05) continue;
        else {
          w.spent = true;
          const rolling = foe.act === "roll" || foe.act === "twist" || (foe.act === "rest" && foe.hold === arm.roll.rest);
          const power = foe.act === "open" ? 1.45 : rolling ? 1.7 : 1;
          this.shove(w.side, push * power);
          if (rolling || foe.act === "surge") this.set(foe, "open", rolling ? arm.open.caught : 0.2);
          this.stop(power > 1 ? 0.1 : 0.06);
          this.cue("push", { side: w.side, power: power > 1 ? 1 : 0.5, text: rolling ? "caught" : "" });
        }
      } else if (w.act === "twist" && foe.act === "lock") {
        w.spent = true;
        this.shove(w.side, 0.1);
        this.set(foe, "open", arm.open.broken);
        this.set(w, "rest", 0.06);
        this.stop(0.09);
        this.cue("unlock", { side: w.side });
      }
    }
  }
  private edgeOf(dt: number) {
    const deep = Math.abs(this.x) >= arm.brink ? ((this.x > 0 ? 1 : 0) as Side) : null;
    if (deep !== this.brink) {
      this.brink = deep;
      this.count = arm.count;
      this.cue(deep === null ? "escape" : "brink", { side: deep ?? (this.x > 0 ? 1 : 0) });
    }
    if (deep !== null) {
      const was = Math.ceil(this.count / 0.8);
      this.count -= dt;
      if (Math.ceil(this.count / 0.8) !== was && this.count > 0) this.cue("count", { side: deep, power: Math.ceil(this.count / 0.8) });
    }
    if (Math.abs(this.x) >= 0.995 || (deep !== null && this.count <= 0)) return this.pin(this.x > 0 ? 0 : 1);
    if (this.t >= arm.bell) this.pin(Math.abs(this.x) < 0.005 ? (this.random() < 0.5 ? 0 : 1) : this.x > 0 ? 0 : 1, true);
  }
  private pin(winner: Side, bell = false) {
    this.score[winner]++;
    this.phase = "over";
    this.goal = this.x = winner ? -1 : 1;
    this.set(this.men[winner], "won");
    this.set(this.men[other(winner)], "lost");
    const last = this.score[winner] >= arm.pins;
    this.wait = last ? 9 : 1.6;
    this.stop(last ? 0.22 : 0.15);
    this.cue("pin", { side: winner, power: last ? 1 : 0.6, text: bell ? "TIME" : "" });
    if (last) this.end(winner, `${this.score[0]}–${this.score[1]} in pins`);
  }
}

type Move = "surge" | "roll" | "lock";
/** Watches the shoulder and the wrist, counts your breath, and remembers what you reach for. */
export class GripMind extends Mind<Grip> {
  private seen: Record<Move, number> = { surge: 1, roll: 0.7, lock: 0.7 };
  private next = 0;
  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  private get wise() {
    return 0.22 + 0.78 * (1 - (1 - this.skill) ** 1.5);
  }
  private learn(move: Move) {
    for (const k of ["surge", "roll", "lock"] as const) this.seen[k] *= 0.86;
    this.seen[move] += 0.6;
  }
  private surge() {
    this.tap("a", 0.05);
  }
  private roll() {
    this.pad.x = this.side ? 1 : -1;
    this.after(0.09, () => (this.pad.x = 0));
  }
  private lock(seconds: number) {
    this.tap("b", seconds);
  }
  /** Show a surge, then change it once they have had time to believe it. */
  private fake(into: Move) {
    this.surge();
    this.after(mix(0.18, 0.32, this.random()), () => (into === "roll" ? this.roll() : this.lock(0.5)));
  }
  private answer(move: Move, id: number, floor: number, run: () => void, odds: [number, number]) {
    this.after(this.reaction(floor), () => {
      if (this.foe.id > id + 1 || this.bout.phase !== "grip" || !this.chance(mix(...odds, this.wise))) return;
      if (this.me.act === "ready") run();
      // Already leaning into a surge: a quick wrist can still change it.
      else if (this.me.act === "surge" && this.me.t < 0.3 && this.foe.act === move && this.chance(0.2 + 0.6 * this.wise)) run();
    });
  }
  protected plan() {
    const { bout, me, foe } = this;
    if (bout.phase !== "grip") {
      this.pad = { x: 0, y: 0, a: false, b: false };
      this.forget();
      this.next = this.clock + 0.25 + this.random() * 0.4;
      return;
    }
    if (this.notice("foe", foe.id)) {
      const id = foe.id;
      if (foe.act === "surge") {
        this.learn("surge");
        this.answer("surge", id, 0.2, () => {
          const wait = Math.max(0, arm.surge.wind - this.foe.t - 0.13);
          this.after(wait * 0.6, () => {
            // They may have changed their mind while the hand was closing.
            if (this.foe.act === "surge" || this.foe.act === "drive") this.lock(0.4);
          });
        }, [0.46, 0.84]);
      } else if (foe.act === "lock") {
        this.learn("lock");
        this.answer("lock", id, 0.2, () => this.roll(), [0.3, 0.85]);
      } else if (foe.act === "roll") {
        this.learn("roll");
        this.answer("roll", id, 0.16, () => this.surge(), [0.35, 0.8]);
      } else if (foe.act === "open") this.after(this.reaction(), () => this.me.act === "ready" && this.chance(mix(0.55, 0.97, this.wise)) && this.surge());
    }
    if (this.clock < this.next || this.busy || me.act !== "ready") return;
    this.next = this.clock + mix(0.62, 0.34, this.skill) * (0.6 + this.random() * 0.9) * mix(1.2, 0.85, this.temper.bold);
    this.choose();
  }
  private choose() {
    const { me, foe, bout, wise } = this,
      { bold, patient, sly } = this.temper,
      total = this.seen.surge + this.seen.roll + this.seen.lock,
      share = (m: Move) => mix(0.33, this.seen[m] / total, wise);
    if (me.breath < 22 && this.chance(0.3 + 0.6 * wise)) return;
    // How close to losing, 0 to 1. Panic makes people surge.
    const losing = sat(bout.x * (this.side ? 1 : -1) * 1.2),
      spent = foe.breath < 24 ? 0.7 : 0;
    this.pick([
      [0.6 + 0.9 * bold + 1.4 * share("roll") + spent - wise * 1.1 * share("lock") + losing * (1 - wise), () => this.surge()],
      [0.35 + 1.5 * share("lock") * (0.4 + wise) - 0.5 * wise * share("surge"), () => this.roll()],
      [wise * (0.35 + 1.1 * sly) * (0.5 + share("lock") + (this.seen.lock > 1 ? 0.5 : 0)) * (me.breath > 40 ? 1 : 0.2), () => this.fake("roll")],
      [wise * 0.5 * sly * (me.breath > 45 ? 1 : 0), () => this.fake("lock")],
      [foe.act === "ready" ? 0.25 + patient * share("surge") + 5 * Math.max(0, share("surge") - 0.42) : 0.1, () => this.lock(0.35 + this.random() * 0.3)],
      [0.7 + 0.9 * patient, () => {}],
    ]);
  }
  private pick(options: [number, () => void][]) {
    let roll = this.random() * options.reduce((n, [w]) => n + Math.max(0.03, w), 0);
    for (const [w, run] of options) if ((roll -= Math.max(0.03, w)) <= 0) return run();
  }
}
