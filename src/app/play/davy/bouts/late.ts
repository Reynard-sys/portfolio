import { TICK } from "../core/bout";

/**
 * What a rival sees: the bout as it was a moment ago.
 * Minds read this instead of the live state, so no plan can beat human reaction time.
 */
export class Late<T> {
  private past: T[] = [];
  private at = 0;
  constructor(private depth = 72) {}
  push(now: T) {
    this.past[this.at % this.depth] = now;
    this.at++;
  }
  /** The view from `seconds` ago, or the oldest one there is. */
  see(seconds: number): T {
    const back = Math.min(Math.round(seconds / TICK), this.depth - 1, this.at - 1);
    return this.past[(this.at - 1 - back) % this.depth];
  }
}
