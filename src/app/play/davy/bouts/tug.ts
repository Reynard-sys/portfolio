import { Bout, BoutOptions, Side, clamp, mix, other, sat } from "../core/bout";
import { Mind } from "../core/mind";

export const rope = {
  wins: 2,
  /** Distance from the middle to each flag, and how fast the tide drags the flags in. */
  line: 100,
  tideAt: 9,
  tideFor: 19,
  /** Seconds between drum beats at the start and at the end of a pull. */
  slow: 0.92,
  quick: 0.62,
  perfect: 0.045,
  good: 0.09,
  /** Held at least this long, a release on the beat is a big heave. */
  load: 0.3,
  pull: 15,
  big: 1.75,
  /** Digging in with nobody pulling only buries your feet. */
  sink: 7,
  breath: 100,
  cost: { perfect: 15, good: 22, big: 34, slip: 14, dig: 15 },
  regain: 7,
  rest: 27,
} as const;

export type Act = "ready" | "load" | "heave" | "dig" | "slip" | "stumble" | "fall" | "win";
export class Puller {
  act: Act = "ready";
  t = 0;
  id = 0;
  hold = 0;
  breath: number = rope.breath;
  /** What this pirate has put into the current beat. */
  strength = 0;
  quality: "perfect" | "good" | "big" | null = null;
  /** Only beats 1 and up are judged. A hold during the count-in must load the first heave. */
  used = 0;
  constructor(readonly side: Side) {}
  get free() {
    return this.act === "ready" || this.act === "load" || this.act === "dig";
  }
}

export class Tug extends Bout {
  men: [Puller, Puller] = [new Puller(0), new Puller(1)];
  phase: "ready" | "pull" | "over" = "ready";
  wait = 0.7;
  round = 1;
  /** Seconds into this pull. */
  t = 0;
  /** Anchor, negative toward side 0. */
  x = 0;
  line: number = rope.line;
  beat = 0;
  gap: number = rope.slow;
  /** Seconds until the next beat. */
  next: number = rope.slow;
  private judged = true;
  constructor(options: BoutOptions) {
    super(options);
  }
  private set(p: Puller, act: Act, hold = 0) {
    p.act = act;
    p.t = 0;
    p.id++;
    p.hold = hold;
  }
  private spend(p: Puller, cost: number) {
    p.breath = Math.max(0, p.breath - cost);
  }

  protected tick(dt: number) {
    for (const p of this.men) p.t += dt;
    if (!this.live || this.verdict) return;
    if (this.phase !== "pull") {
      if ((this.wait -= dt) > 0) return;
      if (this.phase === "over") {
        this.men = [new Puller(0), new Puller(1)];
        this.round++;
        this.t = this.x = 0;
        this.line = rope.line;
        this.beat = 0;
        this.phase = "ready";
        this.wait = 0.6;
        this.clearInput();
        this.cue("round");
      } else {
        this.phase = "pull";
        this.gap = this.next = rope.slow;
        this.judged = true;
        this.cue("go");
      }
      return;
    }
    this.t += dt;
    const before = this.line;
    this.line = rope.line * (1 - 0.97 * sat((this.t - rope.tideAt) / rope.tideFor));
    if (before === rope.line && this.line < rope.line) this.cue("tide");
    this.drum(dt);
    for (const p of this.men) this.hands(p);
    if (!this.judged && this.gap - this.next > rope.good + 0.01) this.judge();
    if (this.phase === "pull" && (Math.abs(this.x) >= this.line || this.t > rope.tideAt + rope.tideFor + 2)) this.over();
  }
  private drum(dt: number) {
    this.next -= dt;
    if (this.next > 0) return;
    this.beat++;
    this.judged = false;
    this.gap = mix(rope.slow, rope.quick, sat(this.t / 22));
    this.next += this.gap;
    this.cue("beat", { power: sat(this.t / 22) });
  }
  /** Distance in seconds to the nearest beat, and which beat that is. */
  private timing() {
    const since = this.gap - this.next;
    return since < this.next ? { off: since, beat: this.beat } : { off: this.next, beat: this.beat + 1 };
  }
  private hands(p: Puller) {
    const pad = this.pads[p.side];
    if (p.act === "slip" || p.act === "stumble" || p.act === "heave") {
      if (p.t >= p.hold) this.set(p, "ready");
      return;
    }
    const { off, beat } = this.timing();
    if (p.act === "ready") {
      if (this.pressed(p.side, "b", 0.1) || (pad.b && !pad.a)) {
        this.set(p, "dig");
        this.cue("dig", { side: p.side });
      } else if (this.pressed(p.side, "a", 0.06)) {
        if (off <= rope.good && p.used < beat) this.heave(p, off <= rope.perfect ? "perfect" : "good", beat);
        else {
          this.set(p, "load");
          this.cue("load", { side: p.side });
        }
      } else if (pad.a) this.set(p, "load");
    } else if (p.act === "load") {
      if (this.pressed(p.side, "b", 0.05)) {
        // Letting go of a load to dig in: the honest way to bait a digger.
        this.set(p, "dig");
        this.cue("dig", { side: p.side });
      } else if (!pad.a) {
        if (off <= rope.good && p.used < beat && p.t >= rope.load) this.heave(p, "big", beat);
        else this.slip(p);
      } else if (p.t > 1.9) this.slip(p);
    } else if (p.act === "dig" && !pad.b && p.t > 0.12) this.set(p, "ready");
  }
  private slip(p: Puller) {
    this.spend(p, rope.cost.slip);
    this.set(p, "slip", 0.42);
    this.cue("slip", { side: p.side });
  }
  private heave(p: Puller, quality: "perfect" | "good" | "big", beat: number) {
    const tired = p.breath < rope.cost[quality];
    p.quality = quality;
    p.used = beat;
    p.strength = { perfect: 1, good: 0.72, big: rope.big }[quality] * (tired ? 0.35 : 1) * (1 + 0.1 * this.edge[p.side]);
    this.spend(p, rope.cost[quality]);
    this.set(p, "heave", 0.26);
    this.cue("heave", { side: p.side, power: quality === "big" ? 1 : quality === "perfect" ? 0.65 : 0.35, text: tired ? "tired" : quality });
  }
  /** Both hands are in: settle this beat. */
  private judge() {
    this.judged = true;
    const [a, b] = this.men;
    const pulls = this.men.map((p) => (p.used === this.beat ? p.strength : 0));
    // Heels have to be in before the drum. Digging on the beat itself is too late.
    const digs = this.men.map((p) => p.act === "dig" && p.t > rope.good + 0.02 && p.breath >= 6);
    const free = this.men.map((p) => (this.men[other(p.side)].act === "stumble" ? 1.35 : 1));
    let move = 0;
    for (const p of this.men) {
      const s = p.side,
        foe = this.men[other(s)],
        way = s ? 1 : -1;
      if (digs[s]) {
        this.spend(p, rope.cost.dig);
        if (pulls[foe.side]) {
          const hard = foe.quality === "big";
          this.set(foe, "stumble", this.gap * (hard ? 1.95 : 1.35));
          pulls[foe.side] = 0;
          move += way * (hard ? 12 : 5);
          this.stop(hard ? 0.12 : 0.07);
          this.cue("anchor", { side: s, power: hard ? 1 : 0.5 });
        } else if (foe.act !== "stumble" && !digs[foe.side]) {
          move -= way * rope.sink;
          this.cue("sink", { side: s });
        }
      } else if (!pulls[s] && p.act === "ready") p.breath = Math.min(rope.breath, p.breath + rope.rest);
      p.breath = Math.min(rope.breath, p.breath + rope.regain);
    }
    move += rope.pull * (pulls[1] * free[1] - pulls[0] * free[0]);
    if (pulls[0] && pulls[1] && Math.abs(pulls[0] - pulls[1]) < 0.1) this.cue("strain", { power: 0.5 });
    if (move) {
      this.x = clamp(this.x + move, -this.line - 4, this.line + 4);
      this.cue("shift", { side: move < 0 ? 0 : 1, power: sat(Math.abs(move) / 28) });
    }
    a.strength = b.strength = 0;
  }
  private over() {
    const winner: Side = this.x === 0 ? (this.random() < 0.5 ? 0 : 1) : this.x < 0 ? 0 : 1;
    this.score[winner]++;
    this.phase = "over";
    this.set(this.men[winner], "win");
    this.set(this.men[other(winner)], "fall");
    const last = this.score[winner] >= rope.wins;
    this.wait = last ? 9 : 1.7;
    this.stop(last ? 0.2 : 0.13);
    this.cue("haul", { side: winner, power: last ? 1 : 0.6 });
    if (last) this.end(winner, `${this.score[0]}–${this.score[1]} in hauls`);
  }
}

/** Keeps its own time, watches your shoulders and your breath, and learns how you spend it. */
export class TugMind extends Mind<Tug> {
  /** How often this rival heaves or digs, as shares of recent beats. */
  private heaves = 0.6;
  private digs = 0.15;
  private planned = -1;
  private want: "heave" | "big" | "dig" | "rest" | "fake" = "rest";
  private drift = 0;
  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  /** A hand on a drum: mostly right, sometimes dragged along by the last mistake. */
  private rough() {
    const wobble = (this.random() + this.random() + this.random() - 1.5) * mix(0.125, 0.075, this.skill);
    this.drift = this.drift * 0.4 + wobble * 0.7;
    return this.drift;
  }
  protected plan() {
    const { bout, foe, me } = this;
    if (bout.phase !== "pull") {
      if (this.pad.a || this.pad.b) this.pad = { x: 0, y: 0, a: false, b: false };
      this.forget();
      this.planned = -1;
      return;
    }
    // Once a beat has settled, remember what they spent it on. Doing nothing is a habit too.
    if (bout.beat && bout.gap - bout.next > 0.15 && this.notice("beat", bout.beat) && foe.act !== "stumble") {
      this.lean(foe.used === bout.beat, foe.act === "dig");
    }
    if (this.notice("foe", foe.id)) {
      // A loaded heave shows in the shoulders. Bracing against it is the reward for looking.
      if (foe.act === "load") {
        const id = foe.id;
        this.after(this.reaction() + 0.1, () => {
          if (this.foe.id !== id || !this.me.free || this.want === "dig") return;
          if (!this.chance(mix(0.25, 0.8, this.skill))) return;
          this.forget();
          this.want = "dig";
          const left = this.bout.next < 0.16 ? this.bout.next + this.bout.gap : this.bout.next;
          this.pad = { x: 0, y: 0, a: false, b: false };
          this.after(Math.max(0, left - 0.34 - this.random() * 0.08), () => (this.pad.b = true));
          this.after(left + 0.14, () => (this.pad.b = false));
        });
      }
      // Someone who sets their heels early has told you not to pull.
      if (foe.act === "dig" && (this.want === "heave" || this.want === "big")) {
        const id = foe.id;
        this.after(this.reaction(), () => {
          if (this.foe.id !== id || this.bout.next > 0.5) return;
          if (!this.chance(mix(0.2, 0.75, this.skill))) return;
          const loaded = this.me.act === "load";
          this.forget();
          this.pad.a = false;
          this.want = "rest";
          if (loaded) this.tap("b", 0.13);
        });
      }
    }
    if (bout.beat === this.planned || bout.gap - bout.next < 0.17 || this.busy || !me.free) return;
    this.planned = bout.beat;
    this.decide(bout.next);
  }
  private lean(heave: boolean, dig: boolean) {
    this.heaves += ((heave ? 1 : 0) - this.heaves) * 0.2;
    this.digs += ((dig ? 1 : 0) - this.digs) * 0.2;
  }
  private decide(left: number) {
    const { me, foe, bout } = this,
      { bold, patient, sly } = this.temper,
      wise = 0.3 + 0.7 * (1 - (1 - this.skill) ** 1.5);
    if (foe.act === "stumble" && foe.hold - foe.t > left + 0.05) return this.go("heave", left);
    const spent = foe.breath < 22,
      low = me.breath < 24;
    // What a person across the rope would guess they do next.
    const pull = clamp(mix(0.55, spent ? this.heaves * 0.4 : this.heaves + 0.05, wise), 0.05, 0.9),
      dug = clamp(mix(0.15, this.digs, wise), 0.03, 0.8),
      idle = Math.max(0.05, 1 - pull - dug);
    const edge = (bout.x * (this.side ? 1 : -1)) / bout.line;
    const value = {
      heave: (idle * 13 - dug * 19 + 3 + 4 * bold) * (low ? 0.4 : 1) - (low ? 9 * wise : 0),
      big: (idle * 21 + pull * 7 - dug * 30 - pull * 10 * wise + 3 * bold) * (low ? 0.2 : 1) - (low ? 9 * wise : 0),
      dig: pull * 19 - idle * 7 - 5 + 3 * patient + (edge < -0.6 ? 2 : 0),
      rest: dug * 6 - pull * 13 + (1 - me.breath / rope.breath) * 19,
      fake: me.breath > 50 ? pull * 9 - 4 + 4 * sly * wise : -20,
    };
    const heat = mix(6.5, 5, wise);
    const names = Object.keys(value) as (keyof typeof value)[];
    let roll = this.random() * names.reduce((n, k) => n + Math.exp(value[k] / heat), 0);
    for (const k of names) if ((roll -= Math.exp(value[k] / heat)) <= 0) return this.go(k, left);
  }
  private go(what: typeof this.want, left: number) {
    this.want = what;
    if (what === "heave") this.after(Math.max(0, left + this.rough()), () => this.tap("a", 0.05));
    else if (what === "dig") {
      const early = mix(0.42, 0.24, this.skill) + (this.random() - 0.3) * 0.12;
      this.after(Math.max(0, left - early), () => (this.pad.b = true));
      this.after(left + 0.14, () => (this.pad.b = false));
    } else if (what === "big") {
      const from = Math.max(0, left - 0.36 - this.random() * 0.14);
      this.after(from, () => (this.pad.a = true));
      this.after(Math.max(from + rope.load + 0.03, left + this.rough()), () => (this.pad.a = false));
    } else if (what === "fake") {
      // Show a load, then swap to a dig as they brace or pull.
      this.after(Math.max(0, left - 0.5), () => (this.pad.a = true));
      this.after(Math.max(0.05, left - 0.21), () => {
        this.pad.b = true;
        this.after(0.04, () => (this.pad.a = false));
      });
      this.after(left + 0.14, () => (this.pad.b = false));
    }
  }
}
