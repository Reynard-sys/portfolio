import { Bout, BoutOptions, Side, clamp, mix, other, sat } from "../core/bout";
import { Mind } from "../core/mind";

/** One bar is eight steps, two to a beat. All windows are measured in bout time. */
export const war = {
  steps: 8,
  tempo: [94, 152],
  /** Beats to settle in before a lead: two whole bars to find the pulse at first, a bar while it is new, then half. */
  breath: 2,
  early: 4,
  opening: 8,
  /** Beats between the end of a lead and the first beat of the answer. */
  handover: 2,
  good: 0.09,
  clean: 0.045,
  breaks: 3,
  /** Most notes a lead may hold, by round. */
  notes: [3, 5, 6, 7],
  fewest: 2,
  /** After this many turns one slip is enough. */
  sudden: 6,
  most: 12,
} as const;

/** 1 is don, 2 is ka, 0 is a rest. */
export type Beat = 0 | 1 | 2;
export type Mark = "wait" | "clean" | "good" | "wrong" | "miss";
export type Step = { want: Beat; got: Beat; mark: Mark };

export class Drums extends Bout {
  phase: "breath" | "lead" | "echo" = "breath";
  /** Seconds into the phase. */
  t = 0;
  turn = 0;
  leader: Side;
  phrase: Beat[] = Array(war.steps).fill(0);
  echo: Step[] = [];
  slips = 0;
  used = 0;
  broken = false;
  /** Slips each side has ever made, for a tie that will not break. */
  total: [number, number] = [0, 0];
  /** A flawless echo buys one more note for your next lead. */
  bonus: [number, number] = [0, 0];
  /** Last hit per side, for the drawing. */
  hit: [{ at: number; beat: Beat }, { at: number; beat: Beat }] = [{ at: -9, beat: 1 }, { at: -9, beat: 1 }];
  private lastBeat = -1;
  private early: Beat = 0;

  constructor(options: BoutOptions) {
    super(options);
    this.leader = this.random() < 0.5 ? 0 : 1;
  }
  get follower() {
    return other(this.leader);
  }
  get bpm() {
    return mix(war.tempo[0], war.tempo[1], clamp(this.turn / 11, 0, 1));
  }
  get beat() {
    return 60 / this.bpm;
  }
  /** Beats before this lead. */
  get rest() {
    return this.turn ? (this.turn < 4 ? war.early : war.breath) : war.opening;
  }
  get step1() {
    return this.beat / 2;
  }
  get bar() {
    return this.beat * 4;
  }
  get budget() {
    return Math.min(war.steps, war.notes[Math.min(war.notes.length - 1, Math.floor(this.turn / 2))] + this.bonus[this.leader]);
  }
  get sudden() {
    return this.turn >= war.sudden;
  }
  /** Slips that break an echo right now. */
  get limit() {
    return this.sudden ? 1 : 2;
  }

  protected tick(dt: number) {
    if (!this.live || this.verdict) return;
    this.t += dt;
    const length = this.phase === "breath" ? this.beat * this.rest : this.bar;
    const beat = Math.floor(this.t / this.beat);
    if (beat !== this.lastBeat && this.t < length) {
      this.lastBeat = beat;
      this.cue("beat", { x: beat < 0 ? beat + war.handover : beat, power: this.phase === "breath" || beat < 0 ? 0 : 1 });
    }
    for (const s of [0, 1] as const) {
      if (this.pressed(s, "a", 0.01)) this.strike(s, 1);
      if (this.pressed(s, "b", 0.01)) this.strike(s, 2);
    }
    if (this.verdict) return;
    if (this.phase === "echo") this.echo.forEach((e, i) => {
      if (e.want && e.mark === "wait" && this.t > i * this.step1 + war.good) this.slip(i, "miss");
    });
    if (this.verdict || this.t < length) return;
    this.t -= length;
    this.lastBeat = -1;
    if (this.phase === "breath") {
      this.phase = "lead";
      this.phrase = Array(war.steps).fill(0);
      this.used = 0;
      this.cue("lead", { side: this.leader });
      if (this.early) this.note(0, this.early);
      this.early = 0;
    } else if (this.phase === "lead") this.pass();
    else this.close();
  }
  /** The lead is over: hand the phrase across. */
  private pass() {
    const { leader } = this;
    const count = this.phrase.filter(Boolean).length;
    if (count < war.fewest) {
      // Nothing worth answering: the turn is simply lost.
      this.cue("weak", { side: leader });
      this.total[leader]++;
      return this.next();
    }
    this.phase = "echo";
    this.slips = 0;
    this.broken = false;
    this.echo = this.phrase.map((want) => ({ want, got: 0, mark: "wait" }));
    this.bonus[leader] = 0;
    this.cue("echo", { side: this.follower });
    // A breath to hold the phrase in the head. The pulse carries on through it.
    this.t -= war.handover * this.beat;
    this.lastBeat = -9;
    this.early = 0;
  }
  private close() {
    const s = this.follower;
    if (!this.broken) {
      const flawless = this.slips === 0 && this.echo.every((e) => !e.want || e.mark === "clean");
      if (flawless) this.bonus[s] = 1;
      this.cue(flawless ? "flawless" : this.slips ? "shaky" : "held", { side: s });
    }
    this.next();
  }
  private next() {
    const s = this.follower;
    this.turn++;
    this.early = 0;
    if (this.turn >= war.most) {
      const [a, b] = this.score[0] !== this.score[1] ? this.score : [this.total[1], this.total[0]];
      return this.end(a > b ? 0 : a < b ? 1 : s, "Steadier hands");
    }
    if (this.turn === war.sudden) this.cue("sudden");
    this.leader = s;
    this.phase = "breath";
    this.cue("swap", { side: s });
  }

  private strike(s: Side, beat: Beat) {
    this.hit[s] = { at: this.time, beat };
    this.cue(beat === 1 ? "don" : "ka", { side: s });
    const { phase, t } = this;
    // The first note of a bar may be a touch early.
    if (phase === "breath") {
      if (s === this.leader && this.beat * this.rest - t < war.good) this.early = beat;
      return;
    }
    if (phase === "lead") {
      if (s === this.leader) {
        const i = Math.round(t / this.step1);
        if (i < war.steps) this.note(i, beat, t - i * this.step1);
      }
      return;
    }
    if (s === this.follower && t > -war.good) {
      const i = Math.round(t / this.step1);
      if (i < war.steps) this.answer(i, beat, t - i * this.step1);
    }
    // The next leader may already be leaning on the downbeat, which is just showing off.
  }
  private note(i: number, beat: Beat, off = 0) {
    if (this.phrase[i]) return;
    if (this.used >= this.budget) return this.cue("full", { side: this.leader });
    this.used++;
    if (Math.abs(off) > war.good + 0.015) return this.cue("fumble", { side: this.leader, x: i });
    this.phrase[i] = beat;
    this.cue("note", { side: this.leader, x: i, power: Math.abs(off) <= war.clean ? 1 : 0.5 });
  }
  private answer(i: number, beat: Beat, off: number) {
    if (this.broken) return;
    const e = this.echo[i],
      window = war.good * (1 + 0.1 * this.edge[this.follower]);
    if (e.want && e.mark === "wait" && Math.abs(off) <= window) {
      e.got = beat;
      if (e.want !== beat) return this.slip(i, "wrong");
      e.mark = Math.abs(off) <= war.clean ? "clean" : "good";
      this.cue("match", { side: this.follower, x: i, power: e.mark === "clean" ? 1 : 0.5 });
      return;
    }
    // A stroke where there should be a rest.
    e.got = beat;
    if (e.mark === "wait") return this.slip(i, "wrong");
    this.slip(i, e.mark);
  }
  private slip(i: number, mark: Mark) {
    const s = this.follower;
    this.echo[i].mark = mark;
    if (this.broken) return;
    this.slips++;
    this.total[s]++;
    this.cue("slip", { side: s, x: i, power: this.slips / this.limit });
    if (this.slips < this.limit) return;
    this.broken = true;
    this.score[this.leader]++;
    this.stop(0.12);
    this.cue("break", { side: s, x: i });
    if (this.score[this.leader] >= war.breaks) this.end(this.leader, `${this.score[0]} to ${this.score[1]} in broken beats`);
  }
}

/** Every phrase scores for how hard it is to hold in the head: length, off-beats and changes of hand. */
export function load(phrase: readonly Beat[]) {
  let n = 0,
    last: Beat = 0;
  phrase.forEach((b, i) => {
    if (!b) return;
    n += 1 + (i % 2 ? 0.7 : 0) + (last && last !== b ? 0.55 : 0);
    // A stroke that starts out of a rest has nothing to lean on.
    if (i % 2 && !phrase[i - 1]) n += 0.5;
    last = b;
  });
  return n;
}

/** Hears the phrase, forgets some of it, and plays what it remembers with human hands. */
export class DrumsMind extends Mind<Drums> {
  private heard: Beat[][] = [];
  private planned = -1;

  private bell() {
    return (this.random() + this.random() + this.random() - 1.5) / 0.5;
  }
  /** How hard this phrase is to hold for someone who has heard the earlier ones. */
  private weight(phrase: Beat[]) {
    const same = this.heard.filter((old) => old.every((b, i) => b === phrase[i])).length;
    // Playing between the beats surprises once or twice. After that the ear waits for it, and only the notes are left.
    const off = (p: Beat[]) => p.filter((b, i) => b && i % 2).length;
    const between = load(phrase) - load(phrase.map((b, i) => (i % 2 ? 0 : b)));
    const plain = off(phrase);
    let used = 0;
    for (const old of this.heard.slice(-4)) used += Math.min(1, off(old) / Math.max(1, off(phrase)));
    return (load(phrase) - Math.max(0, between - plain) * (1 - 0.25 ** (used * this.skill))) * 0.6 ** same;
  }
  /** What it thinks it heard. A familiar phrase is easier, so one favourite trick stops working. */
  private recall(phrase: Beat[]) {
    const weight = this.weight(phrase),
      doubt = clamp((weight - mix(1.4, 2.6, this.skill)) * mix(mix(0.036, 0.024, sat(this.skill * 1.5)), 0.016, sat(this.skill * 2 - 1)), 0.004, mix(0.3, 0.2, this.skill));
    this.heard.push([...phrase]);
    const out = [...phrase];
    phrase.forEach((b, i) => {
      if (!b || !this.chance(doubt)) return;
      const roll = this.random();
      if (roll < 0.45) out[i] = b === 1 ? 2 : 1;
      else if (roll < 0.7) out[i] = 0;
      else {
        const to = i + (this.random() < 0.5 ? -1 : 1);
        if (to >= 0 && to < war.steps && !out[to]) {
          out[to] = b;
          out[i] = 0;
        }
      }
    });
    return out;
  }
  private compose() {
    const { bout, skill, temper } = this,
      room = bout.budget;
    const size = clamp(room - (this.chance(mix(0.6, 0.2, skill) * (1.2 - temper.bold * 0.6)) ? 1 : 0), war.fewest, room);
    const out: Beat[] = Array(war.steps).fill(0);
    // Bold pirates stack the beat, sly ones hide between it.
    const spots = Array.from({ length: war.steps }, (_, i) => ({ i, w: this.random() + (i % 2 ? mix(-0.55, 0.12, skill) + 0.5 * (temper.sly - 0.5) : 0.1) })).sort((a, b) => b.w - a.w).slice(0, size);
    let hand: Beat = this.random() < 0.6 ? 1 : 2;
    for (const { i } of spots.sort((a, b) => a.i - b.i)) {
      out[i] = hand;
      if (this.chance(mix(0.3, 0.55, skill))) hand = hand === 1 ? 2 : 1;
    }
    return out;
  }

  protected plan() {
    const { bout, side, skill } = this;
    if (!bout.live || bout.verdict) return;
    const mine = bout.leader === side ? "breath" : "lead";
    const length = bout.phase === "breath" ? bout.beat * bout.rest : bout.bar;
    // Both parts are settled just before the bar they are played in.
    if (bout.phase === mine && length - bout.t < 0.13 && this.planned !== bout.turn) {
      this.planned = bout.turn;
      const leading = mine === "breath",
        phrase = leading ? this.compose() : this.recall(bout.phrase),
        start = length - bout.t + (leading ? 0 : war.handover * bout.beat);
      const spread = mix(0.046, 0.025, skill) * (leading ? 0.8 : 1);
      phrase.forEach((beat, i) => {
        if (!beat) return;
        const at = start + i * bout.step1 + this.bell() * spread;
        this.after(Math.max(0.01, at), () => {
          if (bout.phase === "echo" && bout.broken && !leading) return;
          this.tap(beat === 1 ? "a" : "b", 0.05);
        });
      });
    }
  }
}
