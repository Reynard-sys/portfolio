import { Bout, Side, mix, other, sat } from "../core/bout";
import { Mind } from "../core/mind";

export const duel = {
  wins: 3,
  strikes: 2,
  /** Twitches each pirate has the nerve for in one round. */
  nerve: 2,
  stare: 0.75,
  /** The signal never comes sooner than this into a hush. */
  soonest: 1.25,
  longest: 3.7,
  /** A twitch ties the hand up for this long. Draw in the middle of it and you wait. */
  twitch: 0.27,
  /** Steel leaving the scabbard, once the hand has moved. */
  blade: 0.09,
  /** Closer than this and the blades meet. */
  tie: 0.017,
  asleep: 1.3,
  slash: 1.75,
  foul: 0.95,
  clash: 0.75,
} as const;

export type Decoy = "gull" | "parrot" | "pearl";
export type Act = "stand" | "twitch" | "draw" | "foul" | "win" | "cut";
export class Duelist {
  act: Act = "stand";
  t = 0;
  /** Rises on every twitch and draw. */
  id = 0;
  strikes = 0;
  nerve: number = duel.nerve;
  /** Seconds from the signal to steel, or null if the hand has not moved. */
  took: number | null = null;
  private pending = false;
  constructor(readonly side: Side) {}
  set(act: Act) {
    this.act = act;
    this.t = 0;
    this.id++;
  }
  want(on = true) {
    this.pending = on;
  }
  get wants() {
    return this.pending;
  }
}

export class Draw extends Bout {
  men: [Duelist, Duelist] = [new Duelist(0), new Duelist(1)];
  phase: "stare" | "hush" | "signal" | "slash" | "foul" | "clash" = "stare";
  /** Seconds in this phase. */
  t = 0;
  round = 1;
  /** Rises with every new hush. */
  hush = 0;
  /** The decoy on show right now, if any. */
  decoy: { kind: Decoy; at: number; id: number } | null = null;
  winner: Side = 0;
  /** Not for minds: nobody at the table knows when it comes. */
  private hiddenSignal = 0;
  private hiddenDecoys: { at: number; kind: Decoy }[] = [];
  private decoys = 0;
  private naps = 0;

  private go(phase: Draw["phase"]) {
    this.phase = phase;
    this.t = 0;
  }
  private quiet() {
    this.go("hush");
    this.hush++;
    this.decoy = null;
    for (const m of this.men) {
      m.set("stand");
      m.took = null;
      m.want(false);
    }
    this.clearInput();
    // Decoys arrive with the later rounds, and there is always room to tell one from the real thing.
    const n = this.round < 2 ? 0 : this.round < 4 ? (this.random() < 0.62 ? 1 : 0) : this.random() < 0.45 ? 2 : 1;
    this.hiddenSignal = mix(duel.soonest, duel.longest, this.random() ** 1.25) + n * 0.45;
    const kinds: Decoy[] = this.round < 3 ? ["gull"] : this.round < 4 ? ["gull", "parrot"] : ["gull", "parrot", "pearl"];
    this.hiddenDecoys = Array.from({ length: n }, (_, i) => ({
      at: mix(0.6, this.hiddenSignal - 0.62, (i + 0.15 + 0.7 * this.random()) / n),
      kind: kinds[Math.floor(this.random() * kinds.length)],
    }));
    this.cue("hush");
  }

  protected tick(dt: number) {
    if (!this.live) return;
    this.t += dt;
    for (const m of this.men) m.t += dt;
    switch (this.phase) {
      case "stare":
        // Hands that jump before the hush are ignored, not punished.
        this.clearInput();
        if (this.t >= duel.stare) this.quiet();
        return;
      case "hush": {
        const next = this.hiddenDecoys[0];
        if (next && this.t >= next.at) {
          this.hiddenDecoys.shift();
          this.decoy = { kind: next.kind, at: this.time, id: ++this.decoys };
          this.cue("decoy", { text: next.kind });
        }
        // Both hands are read before either is judged, so a shared mistake is shared.
        const early = this.men.filter((m) => this.pressed(m.side, "a", 0.02));
        for (const m of this.men) this.nudge(m);
        if (early.length) return this.jumped(early);
        if (this.t >= this.hiddenSignal) {
          this.go("signal");
          this.decoy = null;
          this.cue("signal");
        }
        return;
      }
      case "signal": {
        for (const m of this.men) {
          this.nudge(m);
          this.reach(m);
        }
        const [a, b] = this.men,
          first = Math.min(a.took ?? 9, b.took ?? 9);
        if (first < 9 && this.t >= first + duel.tie) this.settle();
        else if (this.t > duel.asleep) {
          // Nobody moved. Twice in a row and the bout goes to whoever leads.
          this.cue("asleep");
          if (++this.naps >= 5) return this.end(this.score[0] === this.score[1] ? (this.random() < 0.5 ? 0 : 1) : this.score[0] > this.score[1] ? 0 : 1, "Nobody else would draw");
          this.go("stare");
        }
        return;
      }
      case "slash":
        // The beaten hand still finishes its draw, so both times can be shown.
        for (const m of this.men) if (this.t < 0.6) this.reach(m, true);
        if (this.t >= duel.slash && !this.verdict) this.fresh();
        return;
      case "foul":
        if (this.t >= duel.foul) this.quiet();
        return;
      case "clash":
        if (this.t >= duel.clash) this.quiet();
        return;
    }
  }
  /** Fake a draw. Free if nothing happens, costly if the signal lands on top of it. */
  private nudge(m: Duelist) {
    if (m.act === "twitch" && m.t >= duel.twitch) m.act = "stand";
    if (m.act !== "stand" || !this.pressed(m.side, "b", 0.05) || m.nerve <= 0) return;
    m.nerve--;
    m.set("twitch");
    this.cue("twitch", { side: m.side });
  }
  private since = 0;
  private reach(m: Duelist, late = false) {
    if (m.took !== null) return;
    if (this.pressed(m.side, "a", 0.03)) m.want();
    if (!m.wants || m.act === "twitch") return;
    m.took = (late ? this.since : 0) + this.t + duel.blade * (1 - 0.12 * this.edge[m.side]);
    if (!late) {
      m.set("draw");
      this.cue("draw", { side: m.side });
    } else this.cue("late", { side: m.side });
  }
  private settle() {
    const [a, b] = this.men;
    if (a.took !== null && b.took !== null && Math.abs(a.took - b.took) < duel.tie) {
      this.go("clash");
      this.stop(0.16);
      this.cue("clash");
      return;
    }
    this.cut((a.took ?? 9) < (b.took ?? 9) ? 0 : 1);
  }
  private jumped(early: Duelist[]) {
    for (const m of early) {
      m.strikes++;
      m.set("foul");
      this.cue("foul", { side: m.side, power: m.strikes });
    }
    const out = early.filter((m) => m.strikes >= duel.strikes);
    if (out.length === 1) return this.cut(other(out[0].side), true);
    // Both out at once cancels: they shake it off and start the round clean.
    if (out.length === 2) for (const m of this.men) m.strikes = 1;
    this.decoy = null;
    this.stop(0.08);
    this.go("foul");
  }
  private cut(winner: Side, forfeit = false) {
    this.since = this.t;
    this.winner = winner;
    this.score[winner]++;
    this.go("slash");
    this.men[winner].set("win");
    this.men[other(winner)].set("cut");
    const last = this.score[winner] >= duel.wins;
    this.stop(last ? 0.42 : 0.3);
    this.cue("cut", { side: winner, power: last ? 1 : 0.6, text: forfeit ? "forfeit" : "" });
    if (last) this.end(winner, `${this.score[0]}–${this.score[1]} in draws`);
  }
  private fresh() {
    this.round++;
    this.naps = 0;
    this.men = [new Duelist(0), new Duelist(1)];
    this.go("stare");
    this.cue("round", { power: this.round });
  }
}

/** Waits like a person: sometimes fooled, slower when wary, and never faster than a real hand. */
export class DrawMind extends Mind<Draw> {
  /** How much this pirate has learned to ignore your twitches. */
  private wary = 0;
  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  /**
   * Going for a single signal while ready to hold back. Slower than the shared reaction on purpose:
   * people average about 265 ms and lose another 40 to a screen and a keyboard.
   */
  private hand() {
    const u = Math.max(1e-4, this.random()),
      bell = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * this.random());
    const median = this.skill < 0.5 ? mix(0.35, 0.283, this.skill * 2) : mix(0.283, 0.262, this.skill * 2 - 1);
    return Math.max(0.205, median * (1.02 - 0.04 * this.temper.bold) * Math.exp(bell * mix(0.27, 0.15, this.skill)));
  }
  private grab() {
    this.forget();
    this.pad.b = false;
    this.tap("a");
  }

  protected plan() {
    const { bout, me, foe } = this;
    if (bout.phase === "signal" && this.notice("signal", bout.hush)) {
      this.forget();
      this.pad = { x: 0, y: 0, a: false, b: false };
      // Having just talked yourself out of a flinch, you are slow to go.
      const braced = foe.act === "twitch" || (foe.nerve < duel.nerve && foe.t < 0.45) ? 0.045 * (1 - this.wary) : 0;
      this.after(this.hand() + braced + 0.02 * me.strikes, () => this.tap("a"));
      return;
    }
    if (bout.phase !== "hush") return;
    if (this.notice("hush", bout.hush)) {
      this.forget();
      this.pad = { x: 0, y: 0, a: false, b: false };
      if (bout.hush % 3 === 0) this.wary *= 0.8;
      const { sly } = this.temper;
      if (me.nerve && this.chance(0.25 + 0.65 * sly)) this.after(mix(0.4, 2.3, this.random()), () => bout.phase === "hush" && this.tap("b"));
      if (me.nerve > 1 && this.chance(0.4 * sly * this.skill)) this.after(mix(1.6, 2.8, this.random()), () => bout.phase === "hush" && this.tap("b"));
    }
    // Later in the hush, the signal is due: that is when a pirate is easiest to fool.
    const due = 0.35 + 0.65 * sat(bout.t / 1.7),
      nerve = 1 - 0.45 * me.strikes;
    if (foe.act === "twitch" && this.notice("twitch", foe.id * 100 + bout.hush)) {
      const p = mix(0.52, 0.15, this.skill) * due * nerve * (1 - this.wary) * (0.8 + 0.4 * this.temper.bold);
      this.wary = Math.min(0.9, this.wary + mix(0.08, 0.36, this.skill));
      if (this.chance(p)) this.after(this.hand(), () => bout.phase === "hush" && this.grab());
    }
    if (bout.decoy && this.notice("decoy", bout.decoy.id)) {
      const close = { gull: 0.7, parrot: 0.9, pearl: 1.25 }[bout.decoy.kind];
      if (this.chance(mix(0.34, 0.15, this.skill) * close * nerve)) this.after(this.hand(), () => bout.phase === "hush" && this.grab());
    }
  }
}
