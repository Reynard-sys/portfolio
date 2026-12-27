import { Bout, BoutOptions, Side, clamp, mix, other, sat } from "../core/bout";
import { Mind } from "../core/mind";
import { Late } from "./late";

/** 0 high, 1 middle, 2 low. */
export type Height = 0 | 1 | 2;
export type Sea = "calm" | "choppy" | "wind";
export const lance = {
  goal: 6,
  passes: 9,
  /** Seconds from the starting call to contact: first pass, last pass. */
  slow: 4.6,
  quick: 3.1,
  /** Drive this long before contact. Under 200 ms, so a last switch is a guess and never an unfair reaction test. */
  lead: 0.15,
  driveWindow: 1.2,
  perfect: 0.045,
  good: 0.09,
  /** After this the lance and shield stay where they are. Early enough that a shield cannot wait for a lance's last move and still cover it. */
  set: 0.3,
  /** A lance that has just moved shakes. Seconds until it is dead steady. Moved in the last half second it glances off:
   * the rider across the water always gets that long to see where it points. */
  steady: 1.7,
  shaky: 0.18,
  unseat: 0.72,
  graze: 0.4,
} as const;

export type Blow = { height: Height; quality: number; points: number; blocked: boolean; timing: "perfect" | "good" | "early" | "none" };
export class Rider {
  aim: Height = 1;
  /** Seconds since the lance last moved. */
  still = 0;
  shield: Height | null = null;
  shieldAt = -9;
  /** Seconds before contact that the lance was driven, or null. */
  drove: number | null = null;
  /** A blocked lance splinters: it cannot unseat anyone on the next pass. */
  split = false;
  nextSplit = false;
  blow: Blow | null = null;
  moves = 0;
  constructor(readonly side: Side) {}
}

export class Joust extends Bout {
  men: [Rider, Rider] = [new Rider(0), new Rider(1)];
  phase: "ready" | "charge" | "after" = "ready";
  wait = 0.5;
  t = 0;
  pass = 1;
  /** Seconds this charge takes. */
  long: number = lance.slow;
  sea: Sea = "calm";
  constructor(options: BoutOptions) {
    super(options);
  }
  /** Seconds until the boats meet. */
  get left() {
    return this.long - this.t;
  }
  /** 0 to 1: how steady this lance is right now. */
  steady(r: Rider) {
    const slow = this.sea === "choppy" ? 1.4 : 1;
    return mix(lance.shaky, 1, sat((r.still * (1 + 0.1 * this.edge[r.side])) / (lance.steady * slow)));
  }

  protected tick(dt: number) {
    if (!this.live || this.verdict) {
      this.t += dt;
      return;
    }
    if (this.phase === "ready") {
      if ((this.wait -= dt) <= 0) {
        this.phase = "charge";
        this.t = 0;
        this.clearInput();
        this.cue("charge", { power: this.pass / lance.passes, text: this.sea });
      }
      return;
    }
    this.t += dt;
    if (this.phase === "after") {
      if ((this.wait -= dt) <= 0) this.again();
      return;
    }
    for (const r of this.men) this.ride(r, dt);
    if (this.left <= 0) this.meet();
  }
  private again() {
    this.pass++;
    this.phase = "ready";
    this.wait = 0.45;
    this.t = 0;
    const seas: Sea[] = ["calm", "choppy", "wind"];
    this.sea = this.pass === 2 ? "choppy" : this.pass === 3 ? "wind" : seas[Math.floor(this.random() * 3)];
    this.long = mix(lance.slow, lance.quick, sat((this.pass - 1) / 6)) * (this.sea === "wind" ? 0.82 : 1);
    for (const r of this.men) {
      r.split = r.nextSplit;
      r.nextSplit = false;
      r.shield = r.drove = r.blow = null;
      r.still = 0;
      r.aim = 1;
    }
    this.cue("pass", { power: this.pass, text: this.sea });
  }
  private ride(r: Rider, dt: number) {
    const pad = this.pads[r.side];
    r.still += dt;
    if (this.left > lance.set) {
      const want: Height = pad.y < -0.4 ? 0 : pad.y > 0.4 ? 2 : 1;
      if (want !== r.aim && r.drove === null) {
        r.aim = want;
        r.still = 0;
        r.moves++;
        this.cue("aim", { side: r.side, power: want / 2 });
      }
      if (this.pressed(r.side, "b", 0.1)) {
        r.shield = r.drove === null ? want : r.shield ?? want;
        r.shieldAt = this.t;
        this.cue("shield", { side: r.side, power: want / 2 });
      }
    }
    if (this.pressed(r.side, "a", 0.04) && r.drove === null && this.left < lance.driveWindow) {
      r.drove = this.left;
      this.cue("drive", { side: r.side, text: this.judge(r) });
    }
  }
  private judge(r: Rider): Blow["timing"] {
    if (r.drove === null) return "none";
    const off = Math.abs(r.drove - lance.lead);
    return off <= lance.perfect ? "perfect" : off <= lance.good ? "good" : "early";
  }
  private meet() {
    const [a, b] = this.men;
    for (const r of this.men) {
      const foe = this.men[other(r.side)],
        timing = this.judge(r),
        quality = this.steady(r) * { perfect: 1, good: 0.8, early: 0.45, none: 0.3 }[timing] * (r.split ? 0.68 : 1),
        blocked = foe.shield === r.aim,
        points = blocked || quality < lance.graze ? 0 : quality >= lance.unseat ? 2 : timing === "none" ? 0 : 1;
      r.blow = { height: r.aim, quality, points, blocked, timing };
      if (blocked && timing !== "none") r.nextSplit = true;
    }
    this.phase = "after";
    const best = Math.max(a.blow!.points, b.blow!.points);
    this.wait = best === 2 ? 1.75 : 1.3;
    this.stop(best === 2 ? 0.16 : 0.1);
    this.cue("contact", { power: best / 2 });
    for (const r of this.men) {
      this.score[r.side] += r.blow!.points;
      const hit = r.blow!;
      if (hit.points === 2) this.cue("unseat", { side: other(r.side), power: 1 });
      else if (hit.points === 1) this.cue("hit", { side: other(r.side), power: hit.quality });
      else if (hit.blocked && hit.timing !== "none") this.cue("block", { side: other(r.side), power: hit.quality });
      else this.cue("miss", { side: r.side });
    }
    const [p, q] = this.score;
    if (p !== q && (Math.max(p, q) >= lance.goal || this.pass >= lance.passes)) this.end(p > q ? 0 : 1, `${p}–${q} in points`);
    else if (this.pass >= lance.passes + 6) this.end(this.random() < 0.5 ? 0 : 1, "on the harbour master's word");
    if (this.verdict) this.wait = 9;
  }
}

type View = { aim: Height; shield: Height | null; moves: number };
/** Reads your lance as it was a moment ago, remembers where you finish, and decides when to stop looking. */
export class JoustMind extends Mind<Joust> {
  private late = new Late<View>(120);
  private lag = 0.3;
  /** Where the rival's lance ended on earlier passes, and how often it moved at the last moment. */
  private ends = [1, 1, 1];
  private shifty = 0.35;
  private guards = [0.6, 0.8, 0.6];
  /** How often this rival's shield finds my lance. High means stop showing it. */
  private caught = 0.3;
  private plans = false;
  private hold: Height = 1;
  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  private get wise() {
    return 0.15 + 0.85 * (1 - (1 - this.skill) ** 1.5);
  }
  private point(h: Height) {
    this.hold = h;
    this.pad.y = h - 1;
  }
  private roll(weights: number[]): Height {
    let r = this.random() * weights.reduce((n, w) => n + Math.max(0.02, w), 0);
    for (const h of [0, 1, 2] as const) if ((r -= Math.max(0.02, weights[h])) <= 0) return h;
    return 1;
  }
  protected plan() {
    const { bout, foe } = this;
    this.late.push({ aim: foe.aim, shield: foe.shield, moves: foe.moves });
    if (bout.phase !== "charge") {
      if (bout.phase === "after" && this.notice("learn", bout.pass)) this.learn();
      this.pad = { x: 0, y: 0, a: false, b: false };
      this.forget();
      this.plans = false;
      return;
    }
    if (!this.plans) {
      this.plans = true;
      this.lag = this.reaction();
      this.script();
    }
  }
  private learn() {
    const { foe } = this;
    for (const h of [0, 1, 2]) {
      this.ends[h] *= 0.72;
      this.guards[h] *= 0.72;
    }
    this.ends[foe.aim] += 0.9;
    if (foe.shield !== null) this.guards[foe.shield] += 0.8;
    this.caught += ((this.me.blow?.blocked ? 1 : 0) - this.caught) * 0.4;
    this.shifty += ((foe.still < 0.5 ? 1 : 0) - this.shifty) * 0.35;
  }
  /** One pass, decided the way a rider would: settle, look, cover, then trust the arm. */
  private script() {
    const { bout, wise } = this,
      { bold, patient, sly } = this.temper,
      long = bout.long;
    // Start somewhere that is not a habit.
    this.after(0.15 + this.random() * 0.5, () => this.point(this.roll([1, 0.8, 1])));
    // An early shield is a statement: it tells them where not to aim.
    if (this.chance(0.25 + 0.3 * patient)) this.after(0.8 + this.random() * 0.8, () => this.tap("b"));
    const look = long - mix(1.2, 0.77, wise) + this.random() * 0.14 - 0.06 * bold;
    this.after(look, () => {
      if (!this.chance(mix(0.45, 0.98, wise))) return this.attack(0.05);
      const seen = this.late.see(this.lag),
        // Trust the lance if it has been still, or their habits if they always move it.
        trust = mix(0.4, 2.1 * (1 - this.shifty), wise);
      const total = this.ends[0] + this.ends[1] + this.ends[2];
      const cover = this.roll([0, 1, 2].map((h) => (this.ends[h] / total) * mix(0.8, 1.8, wise) + (h === seen.aim ? trust : 0)));
      const strike = this.hold;
      this.point(cover);
      this.after(0.07 + this.random() * 0.05, () => this.tap("b", 0.05));
      this.after(0.17, () => {
        // Keep the lance where the shield just went, or bring it back and lose some steadiness.
        this.attack(0.02, cover === strike ? strike : undefined);
      });
    });
    const noise = (this.random() + this.random() + this.random() - 1.5) * mix(0.23, 0.062, wise);
    this.after(long - lance.lead - 0.008 + noise, () => this.tap("a", 0.05));
    // The late switch: hides the aim, costs the steadiness.
    if (this.chance(wise * (0.1 + 0.35 * sly + 0.95 * this.caught))) this.after(long - 0.52 - this.random() * 0.1, () => {
      const guard = this.late.see(this.lag).shield ?? this.hold;
      this.point(this.roll([0, 1, 2].map((h) => (h === guard ? 0.05 : h === this.hold ? 0.25 : 1))));
    });
  }
  private attack(wait: number, already?: Height) {
    this.after(wait, () => {
      const seen = this.late.see(this.lag),
        total = this.guards[0] + this.guards[1] + this.guards[2],
        { wise } = this;
      const target = this.roll([0, 1, 2].map((h) =>
        clamp(1.15 - (this.guards[h] / total) * 1.6 * wise - (seen.shield === h ? mix(0.35, 1.1, wise) : 0) + (h === already ? 0.4 : 0), 0.02, 2)));
      this.point(target);
    });
  }
}
