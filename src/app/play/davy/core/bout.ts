import { randomStream } from "../../voyage";

/** Every bout runs at a fixed 120 Hz so the feel is identical on any display. */
export const TICK = 1 / 120;

export type Side = 0 | 1;

/**
 * The virtual pad. Keyboard, touch, gamepad and bots all speak this and nothing else,
 * so a rival can never do something the player could not.
 */
export type Pad = {
  x: number;
  y: number;
  a: boolean;
  b: boolean;
};
export const idlePad = (): Pad => ({ x: 0, y: 0, a: false, b: false });

/** Something the presentation layer should react to. Simulation code never draws or plays sound. */
export type Cue = {
  kind: string;
  side?: Side;
  x?: number;
  y?: number;
  /** 0 to 1: how hard it landed. */
  power?: number;
  text?: string;
};

export type Verdict = { winner: Side; reason: string };

/** Per-pirate stat edge. 0 is neutral, +-1 is the widest gap a tournament can produce. */
export type Edge = number;

export type BoutOptions = {
  seed: string;
  /** Stat edge for each side, already normalised to -1..1. */
  edge?: [Edge, Edge];
};

export abstract class Bout {
  time = 0;
  cues: Cue[] = [];
  verdict: Verdict | null = null;
  /** Points, rounds or falls: whatever the bout counts. */
  score: [number, number] = [0, 0];
  /** Input is ignored until the opening call is over. */
  live = false;
  /** Seconds of frozen simulation left. Presentation keeps running through it. */
  freeze = 0;
  protected random: () => number;
  private last: [Pad, Pad] = [idlePad(), idlePad()];
  private buffer = { a: [9, 9], b: [9, 9] };
  protected pads: [Pad, Pad] = [idlePad(), idlePad()];
  readonly edge: [Edge, Edge];

  constructor(options: BoutOptions) {
    this.random = randomStream(options.seed);
    this.edge = options.edge ?? [0, 0];
  }

  protected cue(kind: string, extra: Omit<Cue, "kind"> = {}) {
    this.cues.push({ kind, ...extra });
  }
  protected stop(seconds: number) {
    this.freeze = Math.max(this.freeze, seconds);
  }
  protected end(winner: Side, reason: string) {
    if (this.verdict) return;
    this.verdict = { winner, reason };
    this.cue("verdict", { side: winner });
  }
  /** True once per press. Presses made up to `window` seconds early still count. */
  protected pressed(side: Side, button: "a" | "b", window = 0.12) {
    if (this.buffer[button][side] > window) return false;
    this.buffer[button][side] = 9;
    return true;
  }
  /** Look at a buffered press without using it. */
  protected waiting(side: Side, button: "a" | "b", window = 0.12) {
    return this.buffer[button][side] <= window;
  }
  protected released(side: Side, button: "a" | "b") {
    return this.last[side][button] && !this.pads[side][button];
  }
  protected clearInput() {
    this.buffer = { a: [9, 9], b: [9, 9] };
  }

  step(pads: [Pad, Pad]) {
    for (const side of [0, 1] as const) {
      for (const button of ["a", "b"] as const) {
        const before = this.pads[side][button];
        if (pads[side][button] && !before) this.buffer[button][side] = 0;
        // A press made during hit-stop is kept: the buffer only ages while the bout runs.
        else if (this.freeze <= 0) this.buffer[button][side] += TICK;
      }
      // Edges survive a freeze, so a release during hit-stop is still seen on the next live tick.
      if (this.freeze <= 0) this.last[side] = this.pads[side];
      this.pads[side] = { ...pads[side] };
    }
    if (this.freeze > 0) {
      this.freeze -= TICK;
      return;
    }
    this.time += TICK;
    this.tick(TICK);
  }

  protected abstract tick(dt: number): void;
}

export const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
export const sat = (n: number) => clamp(n, 0, 1);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const other = (side: Side): Side => (side ? 0 : 1);
/** Move `from` toward `to` by at most `by`. */
export const toward = (from: number, to: number, by: number) =>
  Math.abs(to - from) <= by ? to : from + Math.sign(to - from) * by;
/** Frame-rate independent smoothing: `rate` is roughly how many times per second it settles. */
export const ease = (from: number, to: number, rate: number, dt: number) =>
  mix(from, to, 1 - Math.exp(-rate * dt));
