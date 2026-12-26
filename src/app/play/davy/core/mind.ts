import { randomStream } from "../../voyage";
import { Bout, Pad, Side, TICK, idlePad, mix, sat } from "./bout";

/** How a pirate likes to fight. Each is 0 to 1. */
export type Temper = {
  /** Goes first, presses an advantage. */
  bold: number;
  /** Waits for a mistake and punishes it. */
  patient: number;
  /** Feints, baits and bluffs. */
  sly: number;
};
export const evenTemper: Temper = { bold: 0.5, patient: 0.5, sly: 0.5 };

/**
 * A rival plays through the same pad as the player and sees the bout late.
 *
 * Skill changes how late, how often the right idea is missed, and how much of the
 * game it understands. It never changes speed, damage or luck.
 */
export abstract class Mind<B extends Bout> {
  protected random: () => number;
  protected pad: Pad = idlePad();
  private queue: { at: number; run: () => void }[] = [];
  private noticed = new Map<string, number>();
  protected clock = 0;

  constructor(
    protected bout: B,
    protected side: Side,
    readonly skill: number,
    readonly temper: Temper,
    seed: string,
  ) {
    this.random = randomStream(seed + ":mind" + side);
  }

  /** Human choice reaction: right-skewed, 330 ms for a rookie down to 205 ms at the very top. */
  protected reaction(floor = 0) {
    const u = Math.max(1e-4, this.random()),
      v = this.random();
    const bell = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    const median = mix(0.35, 0.205, this.skill);
    return Math.max(0.15, floor, median * Math.exp(bell * mix(0.24, 0.13, this.skill)));
  }
  protected chance(p: number) {
    return this.random() < p;
  }
  /** A roll that lands the better player's way as skill climbs. */
  protected knows(rookie: number, captain: number) {
    return this.random() < mix(rookie, captain, sat(this.skill));
  }
  /** Do something later, the way a hand follows a thought. */
  protected after(seconds: number, run: () => void) {
    this.queue.push({ at: this.clock + seconds, run });
  }
  protected forget() {
    this.queue = [];
  }
  protected get busy() {
    return this.queue.length > 0;
  }
  /** Fires once per distinct happening, however many ticks it stays visible. */
  protected notice(name: string, id: number) {
    if (this.noticed.get(name) === id) return false;
    this.noticed.set(name, id);
    return true;
  }
  protected tap(button: "a" | "b", hold = 0.06) {
    this.pad[button] = true;
    this.after(hold, () => (this.pad[button] = false));
  }

  think(): Pad {
    this.clock += TICK;
    const due = this.queue.filter((q) => q.at <= this.clock);
    if (due.length) {
      this.queue = this.queue.filter((q) => q.at > this.clock);
      for (const q of due) q.run();
    }
    this.plan(TICK);
    return { ...this.pad };
  }
  protected abstract plan(dt: number): void;
}
