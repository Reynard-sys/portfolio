import type { Bout, Cue, Side } from "./bout";
import type { Cast } from "./cast";
import type { TimingBar } from "./timing";
import type { Sound } from "./sound";
import { Effects, Rect, Stage, gold, red } from "./stage";

export type Players = [number, number];
export type Meter = { label: string; value: number; tone?: string; hot?: boolean };
export type Hud = {
  /** Pips to win, or a plain number when there are too many for pips. */
  goal: number;
  meters: [Meter[], Meter[]];
  /** Middle of the bar: clock, lap, bid. */
  middle: string;
  hint?: string;
  timing?: TimingBar;
};

/** Everything you see and hear in one bout. Reads the simulation and never writes to it. */
export abstract class Scene<B extends Bout = Bout> {
  fx: Effects;
  /** Seconds of presentation time. Keeps running in hit-stop and slow motion. */
  now = 0;
  constructor(
    readonly bout: B,
    readonly stage: Stage,
    readonly cast: Cast,
    readonly sound: Sound,
    readonly players: Players,
  ) {
    this.fx = new Effects(stage.calm);
    this.setup();
  }
  protected setup() {}
  /** World area that must stay visible. */
  abstract focus(): Rect;
  abstract cue(c: Cue): void;
  abstract draw(): void;
  abstract hud(): Hud;
  step(dt: number) {
    this.now += dt;
    this.fx.step(dt);
  }
  /** Where the winner stands, for the closing push-in. */
  abstract spot(side: Side): { x: number; y: number };

  /** Impact bundle. One tier per event keeps the whole game in proportion. */
  protected impact(tier: "light" | "heavy" | "final", x: number, y: number) {
    const size = { light: 34, heavy: 62, final: 110 }[tier];
    this.fx.star(x, y, size, undefined, tier === "light" ? gold : red);
    if (tier !== "light") {
      this.fx.ring(x, y, size * 1.3);
      this.stage.kick(tier === "final" ? 0.1 : 0.03);
      this.sound.duck();
    }
    this.stage.shake({ light: 0.24, heavy: 0.5, final: 0.85 }[tier]);
  }
}
