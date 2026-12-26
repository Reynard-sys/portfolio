import { Bout, BoutOptions, Side, clamp, mix, other, toward } from "../core/bout";
import { Mind } from "../core/mind";

/** All times in seconds, distances in world units. A fighter stands about 200 tall. */
export const blade = {
  left: 70,
  right: 890,
  reach: 142,
  heavyReach: 160,
  walk: 235,
  back: 185,
  hp: 7,
  rounds: 2,
  clock: 40,
  cut: { wind: 0.15, live: 0.07, rest: 0.23 },
  /** Second cut of a chain: only reachable off a cut that touched something. */
  chain: { wind: 0.13, live: 0.07, rest: 0.3 },
  /** Hold A past `hold` and the cut becomes a heavy. It cannot come out before `wind`: 460 ms of raised blade, because there are three answers. */
  heavy: { hold: 0.14, wind: 0.6, full: 1.05, live: 0.09, rest: 0.42 },
  parry: 0.17,
  dash: { for: 0.19, far: 178, safe: 0.15, rest: 0.09 },
  poise: 100,
  /** Every swing costs breath. Swing with none left and the arm hangs: a free opening. */
  effort: { cut: 26, chain: 14, heavy: 32, regain: 34, winded: 0.32, slow: 0.16 },
  /** Being blocked costs the attacker this long. One cut fits inside it; a heavy does not. */
  recoil: 0.42,
} as const;

export type Act =
  | "idle" | "walk" | "cut" | "chain" | "charge" | "heavy" | "guard" | "dash" | "stagger" | "hurt" | "down" | "win";

export class Fighter {
  x: number;
  face: 1 | -1;
  act: Act = "idle";
  /** Seconds in the current act. */
  t = 0;
  /** Rises with every new act, so a watcher can tell two cuts apart. */
  id = 0;
  hp: number = blade.hp;
  poise: number = blade.poise;
  vx = 0;
  hold = 0;
  dir = 0;
  struck = false;
  touched = false;
  /** Parry window for this guard. Spamming guard makes it shorter. */
  window: number = blade.parry;
  lastGuard = -9;
  /** An exhausted swing takes longer to come out. */
  get lag() {
    return this.winded && (this.act === "cut" || this.act === "chain") ? blade.effort.slow : 0;
  }
  /** How charged the heavy was, 0 to 1. */
  force = 0;
  /** Swung with no breath left: the recovery is long enough to punish. */
  winded = false;
  constructor(readonly side: Side) {
    this.x = side ? 640 : 320;
    this.face = side ? -1 : 1;
  }
  get free() {
    return this.act === "idle" || this.act === "walk";
  }
  get safe() {
    return this.act === "dash" && this.t < blade.dash.safe;
  }
  get parrying() {
    return this.act === "guard" && this.t < this.window;
  }
}

export class Blades extends Bout {
  men: [Fighter, Fighter] = [new Fighter(0), new Fighter(1)];
  clock: number = blade.clock;
  phase: "ready" | "fight" | "fall" = "ready";
  wait = 0.9;
  sudden = false;
  round = 1;
  constructor(options: BoutOptions) {
    super(options);
  }

  /** Spend breath on a swing. Returns true when there was none left to spend. */
  private spend(f: Fighter, cost: number) {
    const tired = f.poise < cost;
    f.poise = Math.max(0, f.poise - cost);
    f.winded = tired;
    if (tired) this.cue("winded", { side: f.side, x: f.x });
  }
  private set(f: Fighter, act: Act, hold = 0) {
    f.act = act;
    f.t = 0;
    f.id++;
    f.hold = hold;
    f.struck = false;
  }
  private next() {
    this.men = [new Fighter(0), new Fighter(1)];
    this.clock = blade.clock;
    this.phase = "ready";
    this.wait = 0.85;
    this.sudden = false;
    this.round++;
    this.clearInput();
    this.cue("round", { power: this.round });
  }

  protected tick(dt: number) {
    if (!this.live) return;
    if (this.phase === "ready") {
      if ((this.wait -= dt) <= 0) {
        this.phase = "fight";
        this.cue("draw");
      }
      return;
    }
    const [a, b] = this.men;
    if (this.phase === "fall") {
      for (const f of this.men) this.slide(f, dt);
      if ((this.wait -= dt) <= 0 && !this.verdict) this.next();
      return;
    }
    if (!this.sudden && (this.clock -= dt) <= 0) {
      this.clock = 0;
      if (a.hp !== b.hp) return this.fell(a.hp < b.hp ? 0 : 1, true);
      this.sudden = true;
      a.hp = b.hp = 1;
      this.cue("sudden");
    }
    for (const f of this.men) this.act(f, this.men[other(f.side)], dt);
    this.meet();
    this.part();
  }

  private slide(f: Fighter, dt: number) {
    f.t += dt;
    f.x = clamp(f.x + f.vx * dt, blade.left, blade.right);
    f.vx = toward(f.vx, 0, 1500 * dt);
  }

  private act(f: Fighter, foe: Fighter, dt: number) {
    const pad = this.pads[f.side];
    f.t += dt;
    if (f.act !== "guard" && f.act !== "stagger") f.poise = Math.min(blade.poise, f.poise + blade.effort.regain * dt * (f.free ? 1.25 : f.act === "hurt" ? 1 : 0.12));
    if (f.free || f.act === "guard" || f.act === "charge") f.face = foe.x > f.x ? 1 : -1;

    if (f.free) {
      if (this.pressed(f.side, "b", 0.14)) this.defend(f, pad.x);
      else if (this.waiting(f.side, "a", 0.14)) {
        this.pressed(f.side, "a", 0.14);
        this.set(f, "cut");
        this.spend(f, blade.effort.cut);
        f.touched = false;
        this.cue("swing", { side: f.side });
      } else {
        const way = Math.abs(pad.x) > 0.3 ? Math.sign(pad.x) : 0;
        const act = way ? "walk" : "idle";
        if (f.act !== act) this.set(f, act);
        f.dir = way * f.face;
        f.x += way * (f.dir > 0 ? blade.walk : blade.back) * dt;
      }
    } else if (f.act === "cut" || f.act === "chain") {
      const move = blade[f.act];
      // Still holding A before the blade has left: this was meant as a heavy.
      if (f.act === "cut" && f.t >= blade.heavy.hold && f.t < move.wind && pad.a) {
        this.set(f, "charge");
        f.t = blade.heavy.hold;
        this.cue("charge", { side: f.side, x: f.x });
      } else {
        const wind = move.wind + f.lag;
        if (f.t < wind + move.live) f.x += f.face * 95 * dt;
        if (f.touched && f.act === "cut" && f.t > wind + move.live && this.pressed(f.side, "a", 0.2)) {
          this.set(f, "chain");
          this.spend(f, blade.effort.chain);
          this.cue("swing", { side: f.side });
        } else if (f.t >= wind + move.live + move.rest + (f.winded ? blade.effort.winded : 0)) this.set(f, "idle");
      }
    } else if (f.act === "charge") {
      f.x += Math.sign(pad.x) * (Math.abs(pad.x) > 0.3 ? 46 : 0) * dt;
      // B during the wind-up is the feint.
      if (this.pressed(f.side, "b", 0.05)) this.defend(f, pad.x);
      else if ((!pad.a && f.t >= blade.heavy.wind) || f.t >= blade.heavy.full + 0.5) {
        f.force = clamp((f.t - blade.heavy.wind) / (blade.heavy.full - blade.heavy.wind), 0, 1);
        this.set(f, "heavy");
        this.spend(f, blade.effort.heavy - blade.effort.cut);
        this.cue("heave", { side: f.side, x: f.x, power: f.force });
      }
    } else if (f.act === "heavy") {
      const { live, rest } = blade.heavy;
      if (f.t < live) f.x += f.face * mix(360, 950, f.force) * dt;
      if (f.t >= live + rest + (f.winded ? blade.effort.winded : 0)) this.set(f, "idle");
    } else if (f.act === "guard") {
      if (this.pressed(f.side, "a", 0.1) && f.t > 0.08) {
        this.set(f, "cut");
        this.spend(f, blade.effort.cut);
        f.touched = false;
        this.cue("swing", { side: f.side });
      } else if (!pad.b && f.t > 0.2) this.set(f, "idle");
      else if (pad.x && f.t > 0.25) f.x += Math.sign(pad.x) * 70 * dt;
    } else if (f.act === "dash") {
      const d = blade.dash;
      if (f.t < d.for) f.x += ((f.dir * d.far) / d.for) * dt;
      else if (f.t >= d.for + d.rest) this.set(f, "idle");
    } else if (f.act === "stagger" || f.act === "hurt") {
      if (f.t >= f.hold) {
        if (f.act === "stagger") f.poise = blade.poise;
        this.set(f, "idle");
      }
    }
    this.slideOnly(f, dt);
  }
  private slideOnly(f: Fighter, dt: number) {
    f.x = clamp(f.x + f.vx * dt, blade.left, blade.right);
    f.vx = toward(f.vx, 0, 1700 * dt);
  }
  private defend(f: Fighter, x: number) {
    if (Math.abs(x) > 0.3) {
      this.set(f, "dash");
      f.dir = Math.sign(x);
      this.cue("dash", { side: f.side, x: f.x, power: f.dir });
      return;
    }
    const since = this.time - f.lastGuard;
    f.window = since < 0.55 ? Math.max(0.05, f.window * 0.6) : blade.parry * (1 + 0.18 * this.edge[f.side]);
    f.lastGuard = this.time;
    this.set(f, "guard");
    this.cue("guard", { side: f.side });
  }

  /** Is this fighter's blade out right now, and can it still land? */
  private cutting(f: Fighter) {
    if (f.struck) return false;
    if (f.act === "heavy") return f.t < blade.heavy.live + 0.03;
    if (f.act !== "cut" && f.act !== "chain") return false;
    const m = blade[f.act],
      wind = m.wind + f.lag;
    return f.t >= wind && f.t < wind + m.live;
  }
  private inReach(f: Fighter, foe: Fighter) {
    const gap = (foe.x - f.x) * f.face;
    return gap > -26 && gap < (f.act === "heavy" ? blade.heavyReach : blade.reach);
  }
  private meet() {
    const [a, b] = this.men;
    const hits = this.men.map((f) => this.cutting(f) && this.inReach(f, this.men[other(f.side)]));
    const middle = (a.x + b.x) / 2;
    if (hits[0] && hits[1] && (a.act === "heavy") === (b.act === "heavy")) {
      a.struck = b.struck = true;
      a.vx = -a.face * 430;
      b.vx = -b.face * 430;
      for (const f of this.men) {
        this.set(f, "hurt", 0.2);
      }
      this.stop(0.09);
      this.cue("clash", { x: middle, y: 300, power: 1 });
      return;
    }
    // A heavy beats a cut that lands on the same tick.
    const order = b.act === "heavy" ? [b, a] : [a, b];
    for (const f of order) if (hits[f.side] && this.cutting(f)) this.land(f, this.men[other(f.side)]);
  }
  private land(f: Fighter, foe: Fighter) {
    if (foe.safe) return;
    f.struck = true;
    const heavy = f.act === "heavy";
    const x = foe.x - f.face * 26;
    const facing = (f.x - foe.x) * foe.face >= -20;
    if (foe.act === "guard" && facing) {
      if (foe.parrying) {
        this.set(f, "stagger", heavy ? 0.85 : 0.62);
        f.vx = -f.face * 300;
        foe.lastGuard = -9;
        foe.poise = blade.poise;
        this.stop(0.14);
        this.cue("parry", { side: foe.side, x, y: 290, power: heavy ? 1 : 0.6 });
        // The parry frees the hand at once: the answer is the reward.
        this.set(foe, "idle");
        return;
      }
      f.touched = true;
      if (!heavy) {
        foe.poise -= 30;
        foe.vx = f.face * 260;
        this.stop(0.05);
        if (foe.poise > 0) {
          // Steel on steel throws the cutter off: the defender gets to answer first.
          this.set(f, "stagger", blade.recoil);
          f.vx = -f.face * 120;
          this.cue("block", { side: foe.side, x, y: 290 });
          return;
        }
      }
      foe.poise = 0;
      this.set(foe, "stagger", 0.75);
      foe.vx = f.face * 420;
      if (heavy) foe.hp -= 1;
      this.stop(0.12);
      this.cue("break", { side: foe.side, x, y: 290 });
      if (foe.hp <= 0) this.fell(foe.side);
      return;
    }
    // A parry or a broken guard leaves them wide open. A cut that was only blocked does not.
    const open = foe.act === "stagger" && foe.hold > blade.recoil;
    const damage = heavy ? (f.force > 0.85 ? 3 : 2) : open && f.act === "cut" ? 2 : 1;
    f.touched = true;
    foe.hp = Math.max(0, foe.hp - damage);
    this.set(foe, "hurt", heavy ? 0.42 : 0.27);
    foe.vx = f.face * (heavy ? 760 : f.act === "chain" ? 480 : 250);
    this.stop(heavy ? 0.13 : 0.07);
    this.cue("hit", { side: foe.side, x, y: heavy ? 300 : 280, power: damage / 3 });
    if (foe.hp <= 0) this.fell(foe.side);
  }
  private fell(side: Side, time = false) {
    const winner = other(side),
      f = this.men[side];
    this.score[winner]++;
    this.phase = "fall";
    const last = this.score[winner] >= blade.rounds;
    this.wait = last ? 9 : 1.35;
    if (!time) this.stop(last ? 0.24 : 0.17);
    this.set(f, "down");
    if (!time) f.vx = this.men[winner].face * 560;
    const w = this.men[winner];
    this.set(w, "win");
    w.vx = 0;
    this.cue("fall", { side, x: f.x, y: 290, power: last ? 1 : 0.7, text: time ? "TIME" : "" });
    if (last) this.end(winner, `${this.score[0]}–${this.score[1]} in rounds`);
  }
  /** Bodies push apart, but a dash passes through. */
  private part() {
    const [a, b] = this.men;
    if (a.act === "dash" || b.act === "dash") return;
    const gap = b.x - a.x,
      need = 88;
    if (Math.abs(gap) >= need) return;
    const way = gap >= 0 ? 1 : -1,
      push = (need - Math.abs(gap)) / 2;
    a.x = clamp(a.x - way * push, blade.left, blade.right);
    b.x = clamp(b.x + way * push, blade.left, blade.right);
  }
}

type Habit = "guard" | "cut" | "heavy" | "dash";

/** Reads the other blade late, plays the triangle, and remembers what you lean on. */
export class BladesMind extends Mind<Blades> {
  private think_at = 0;
  private habits: Record<Habit, number> = { guard: 0, cut: 0, heavy: 0, dash: 0 };
  private streak = 0;
  private hunt = 0;
  private want = 170;
  private weave = 0;

  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  private walk(way: number) {
    this.pad.x = way * this.me.face;
  }
  private cut() {
    this.tap("a", 0.05);
  }
  private heavy(extra = 0) {
    this.pad.a = true;
    this.after(blade.heavy.wind + 0.03 + extra, () => (this.pad.a = false));
  }
  private feint() {
    this.pad.a = true;
    this.after(0.3, () => {
      this.pad.a = false;
      this.pad.x = 0;
      this.tap("b", 0.25);
    });
  }
  private guard(seconds: number) {
    this.pad.x = 0;
    this.tap("b", seconds);
  }
  private dash(way: number) {
    this.pad.x = way * this.me.face;
    this.tap("b", 0.05);
    this.after(0.08, () => (this.pad.x = 0));
  }
  private learn(act: Habit) {
    for (const k in this.habits) this.habits[k as Habit] *= 0.86;
    this.habits[act]++;
  }
  /** Step in and cut, giving up if the opening closes first. */
  private chase(seconds: number) {
    this.hunt = this.clock + seconds;
  }
  private favourite(): Habit | null {
    const entries = Object.entries(this.habits) as [Habit, number][];
    const total = entries.reduce((n, [, v]) => n + v, 0);
    if (total < 1.8) return null;
    const [name, count] = entries.sort((p, q) => q[1] - p[1])[0];
    return count / total > 0.6 ? name : null;
  }
  /** True only when the other fighter is doing almost nothing but swinging cut after cut. */
  private spammingCut() {
    const total = this.habits.cut + this.habits.guard + this.habits.heavy + this.habits.dash;
    return this.habits.cut > 2.2 && total > 0 && this.habits.cut / total > 0.88;
  }

  protected plan(dt: number) {
    const { me, foe, bout } = this;
    if (bout.phase !== "fight") {
      this.pad = { x: 0, y: 0, a: false, b: false };
      this.forget();
      this.think_at = this.clock + mix(0.45, 0.12, this.skill);
      return;
    }
    const gap = Math.abs(foe.x - me.x);
    // --- What the other fighter just did, answered a human moment later.
    if (this.notice("foe", foe.id)) {
      const act = foe.act;
      if (act === "guard" || act === "dash") this.learn(act);
      if (act === "charge") this.learn("heavy");
      const id = foe.id;
      const seen = (run: () => void, floor = 0) =>
        this.after(this.reaction(floor), () => {
          if (this.foe.id === id && me.free) run();
        });
      if (act === "charge" && gap < 300) seen(() => this.answerCharge());
      else if (act === "stagger") seen(() => (foe.hold > 0.7 && gap < 190 && this.knows(0.15, 0.5) ? this.heavy() : this.knows(0.6, 0.85) && this.chase(0.4)));
      else if (act === "guard" && gap < 180) this.after(this.reaction() + 0.12, () => {
        if (this.foe.act === "guard" && me.free && this.knows(0.25, 0.75)) this.heavy();
      });
    }
    // Held past the first beat to spoil a parry: that is a blade in the air and an open body.
    if (foe.act === "charge" && foe.t > blade.heavy.wind + 0.06 && this.notice("held", foe.id) && this.knows(0.25, 1))
      this.after(this.reaction(), () => {
        if (!me.free || this.foe.act !== "charge") return;
        if (Math.abs(this.foe.x - me.x) < blade.reach + 10) this.cut();
        else if (this.favourite() === "heavy") this.chase(0.3);
        else this.walk(-1);
      });
    // Only a cut that actually comes out is a cut: until then it might become a heavy.
    if (foe.act === "cut" && foe.t > blade.cut.wind && this.notice("cut", foe.id)) this.learn("cut");
    if (me.act === "guard" && foe.act === "stagger" && this.notice("riposte", foe.id) && (this.spammingCut() ? this.knows(0.8, 1.2) : this.knows(0.35, 0.6)))
      // The parry was meant, so the answer is already in the arm: only the hand's own delay is left.
      this.after(mix(0.2, 0.09, this.skill), () => {
        this.pad.b = false;
        if (Math.abs(this.foe.x - this.me.x) < blade.reach - 4) this.cut();
        else this.chase(0.28);
      });
    // Coming out of a hit, a sensible fighter covers up first (or backdashes if guard would break).
    if (me.act === "hurt" && this.notice("cover", me.id) && gap < 260 && this.knows(0.25, 0.6)) {
      this.forget();
      this.pad = { x: 0, y: 0, a: false, b: false };
      this.after(Math.max(0, me.hold - 0.06), () => (this.me.poise <= 32 ? this.dash(-1) : this.guard(0.42)));
    }
    // An exhausted swing is an invitation.
    if (foe.winded && (foe.act === "cut" || foe.act === "chain" || foe.act === "heavy") && this.notice("winded", foe.id))
      this.after(this.reaction(), () => {
        const d = Math.abs(this.foe.x - this.me.x);
        const live = this.foe.act === "cut" && this.foe.t < blade.cut.wind + blade.effort.slow + blade.cut.live;
        if (!this.spammingCut() && !this.knows(0.35, 0.55)) return;
        if (me.free && live && d < blade.reach + 36) {
          if (this.me.poise > 32) {
            this.guard(0.22);
            this.after(0.24, () => this.chase(0.45));
          } else {
            this.dash(-1);
          }
        } else if (!live && d < blade.reach + 115) this.chase(0.45);
      });
    // Someone walking straight in can be met.
    if (foe.act === "walk" && foe.dir > 0 && gap < blade.reach + 70 && me.free && this.notice("walkin", foe.id) && this.knows(0.3, 0.45)) {
      this.after(this.reaction(), () => {
        if (!me.free) return;
        const read = this.favourite();
        if ((read === "cut" || (read !== "heavy" && this.chance(0.3 + 0.4 * this.temper.patient))) && me.poise > 32) this.guard(0.4);
        else if (Math.abs(this.foe.x - me.x) < blade.reach + 20) this.cut();
      });
    }
    // A cut that missed leaves them open: punish it if this pirate is the type.
    if ((foe.act === "cut" || foe.act === "heavy") && this.notice("whiff", foe.id)) {
      const id = foe.id;
      this.after(this.reaction(0.2), () => {
        const d = Math.abs(this.foe.x - this.me.x);
        const reach = this.foe.act === "heavy" || this.foe.winded ? blade.reach + 100 : blade.reach + 42;
        if (this.foe.id === id && !this.foe.struck && d < reach && this.knows(0.25, 0.35)) this.chase(0.3);
      });
    }
    if (me.touched && me.act === "cut" && this.notice("chain", me.id) && this.knows(0.3, 0.45))
      this.after(0.1, () => this.cut());

    if (this.clock < this.hunt && me.free) {
      // Do not walk face-first into a cut-spammer's next swing.
      if (foe.act === "cut" && !foe.struck && gap < blade.reach + 34 && this.spammingCut() && this.knows(0.45, 1.2)) {
        this.hunt = 0;
        if (me.poise > 32) this.guard(0.5);
        else this.dash(-1);
        return;
      }
      this.walk(1);
      if (gap < blade.reach + 4) {
        this.hunt = 0;
        this.cut();
      }
      return;
    }
    if (this.busy || !me.free) return;
    // Someone who only ever swings gets met by a raised blade (or a backdash if low on breath), and answered.
    const cutSpam = this.spammingCut();
    if (gap < blade.reach + 40 && this.habits.cut > 1.8 && this.favourite() === "cut" && foe.act !== "stagger" && foe.act !== "hurt" && (!cutSpam || foe.act === "cut" || gap < blade.reach + 22) && this.notice("mash", foe.id) && (cutSpam ? this.knows(0.65, 1.3) : this.knows(0.1, 0.6))) {
      this.after(this.reaction(), () => {
        if (!me.free) return;
        if (me.poise > 32) this.guard(0.55);
        else this.dash(-1);
      });
      return;
    }
    // --- Footwork.
    this.weave -= dt;
    if (this.weave <= 0) {
      this.weave = 0.25 + this.random() * 0.5;
      this.want = mix(215, 125, this.temper.bold) + (this.random() - 0.5) * 90;
    }
    if (me.poise < blade.effort.cut + 6 && this.skill > 0.3) this.want = 250;
    this.walk(gap > this.want + 18 ? 1 : gap < this.want - 28 ? -1 : 0);
    if (this.clock < this.think_at) return;
    // --- Choose.
    const pace = mix(0.76, 0.5, this.skill) * mix(1.25, 0.8, this.temper.bold);
    this.think_at = this.clock + pace * (0.6 + this.random() * 0.9);
    if (gap > 300) return;
    const read = this.favourite();
    if (read && gap < 210 && this.chance(mix(0.08, 0.4, this.skill))) {
      if (read === "guard") return this.heavy();
      if (read === "cut") return this.guard(0.45);
      if (read === "heavy") return this.cut();
      return this.after(0.12, () => this.cut());
    }
    const { bold, patient, sly } = this.temper;
    if (me.poise < blade.effort.cut && this.knows(0.2, 1)) return;
    const near = gap < blade.reach + 6;
    const cornered = me.x < blade.left + 60 || me.x > blade.right - 60;
    this.pick([
      [near ? 1 + 1.6 * bold : 0.1, () => this.cut()],
      [near ? 0.35 + 0.5 * bold : gap < 240 ? 0.5 + 0.7 * bold : 0, () => this.heavy(this.chance(0.3) ? 0.3 : 0)],
      [near ? 0.3 + 0.9 * patient : 0.25, () => this.guard(mix(0.5, 0.26, this.skill))],
      [gap < 250 ? 0.9 * sly * this.skill : 0, () => this.feint()],
      [cornered && near ? 1.4 : near ? 0.35 + 0.5 * sly : gap < 260 ? 0.3 * bold : 0, () => this.dash(cornered || this.chance(bold) ? 1 : -1)],
      [0.5 + patient, () => {}],
    ]);
  }
  private pick(options: [number, () => void][]) {
    let roll = this.random() * options.reduce((n, [w]) => n + w, 0);
    for (const [w, run] of options) if ((roll -= w) <= 0) return run();
  }
  /** Three honest answers to a heavy: beat it, turn it, or leave. */
  private answerCharge() {
    if (!this.knows(0.4, 1.2)) return;
    const { foe, me } = this,
      gap = Math.abs(foe.x - me.x),
      id = foe.id,
      due = Math.max(0, blade.heavy.wind - foe.t);
    const still = (run: () => void) => () => {
      if (this.foe.id <= id + 1 && me.free) run();
    };
    // Close enough to land first, with time to do it.
    if (gap < blade.reach + 22 && due > blade.cut.wind - 0.03 && this.chance(0.5 + 0.4 * this.temper.bold + (this.favourite() === "heavy" ? 0.3 : 0))) return this.cut();
    // Never more than two clean parries running, however good the pirate.
    if (this.streak < 2 && this.chance(0.15 + 0.5 * this.temper.patient * this.skill)) {
      this.streak++;
      return this.after(due + 0.02 + (this.random() - 0.4) * mix(0.26, 0.1, this.skill), still(() => this.guard(0.2)));
    }
    this.streak = 0;
    if (gap > 215) return this.walk(-1);
    const through = this.chance(0.5 * this.temper.sly);
    this.after(Math.max(0, due - 0.05 + (this.random() - 0.5) * mix(0.2, 0.06, this.skill)), still(() => {
      this.dash(through ? 1 : -1);
      this.after(0.3, () => this.knows(0.3, 0.9) && this.chase(0.3));
    }));
  }
}
