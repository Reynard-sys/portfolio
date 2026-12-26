/** The mind of a Log Pose needle with no island to lock on to. Bearings are radians clockwise from "away from you". */

const TAU = Math.PI * 2;
const SUBSTEP = 1 / 120;

type Mode = "search" | "follow" | "found" | "doubt";

/** [stiffness, damping]: a lazy hunt, an interested look, a snap to attention, an unsure shake. */
const SPRING: Record<Mode, [number, number]> = {
  search: [24, 5.2],
  follow: [46, 8],
  found: [120, 9],
  doubt: [90, 10],
};
const FOUND_S = 1.05;
const DOUBT_S = 1;
/** A pointer that stops moving stops being interesting. */
const BORED_S = 1.4;

export class NeedleSearch {
  angle: number;
  speed = 0;
  mode: Mode = "search";
  private target: number;
  private left = 0.5;
  private base = 0;
  private pinged = true;

  constructor(private random: () => number = Math.random, start = -0.6) {
    this.angle = this.target = start;
  }

  /** The turn that reaches `bearing` the short way round. */
  private nearest(bearing: number) {
    const d = (((bearing - this.angle) % TAU) + TAU * 1.5) % TAU - Math.PI;
    return this.angle + d;
  }

  /** Something passes over the water: watch it, unless busy with something better. */
  follow(bearing: number) {
    if (this.mode === "found") return;
    this.mode = "follow";
    this.target = this.nearest(bearing);
    this.left = BORED_S;
  }

  /** Something landed: snap to it, sure this is the one. */
  find(bearing: number) {
    this.mode = "found";
    this.target = this.nearest(bearing);
    this.left = FOUND_S;
    this.pinged = false;
  }

  /** Flicked by hand. */
  spin() {
    this.mode = "search";
    this.speed += (this.speed < 0 ? -1 : 1) * 26;
    this.target = this.angle + Math.sign(this.speed) * TAU * 1.5;
    this.left = 2.4;
    this.pinged = false;
  }

  /** Straight to the heading, with nothing in between. */
  rest() {
    this.angle = this.target;
    this.speed = 0;
  }

  private choose() {
    const side = this.random() < 0.5 ? -1 : 1;
    const roll = this.random();
    // A double-take, a long look elsewhere, or now and then the whole way round
    const turn = roll < 0.3 ? 0.22 + this.random() * 0.25 : roll < 0.86 ? 0.8 + this.random() * 1.5 : TAU * 0.9;
    this.target = this.angle + side * turn;
    this.left = roll < 0.3 ? 0.55 + this.random() * 0.4 : 1.5 + this.random() * 0.9;
    this.pinged = roll < 0.3;
  }

  /** Moves the needle on. True on the frame it settles on a heading and "listens" along it. */
  update(dt: number): boolean {
    this.left -= dt;
    if (this.left <= 0) {
      if (this.mode === "found") {
        this.mode = "doubt";
        this.base = this.target;
        this.left = DOUBT_S;
      } else {
        this.mode = "search";
        this.choose();
      }
    }
    if (this.mode === "doubt") {
      const t = 1 - this.left / DOUBT_S;
      this.target = this.base + Math.sin(t * TAU * 2) * 0.42 * (1 - t * 0.4);
    }
    const [k, c] = SPRING[this.mode];
    for (let rest = dt; rest > 1e-6; rest -= SUBSTEP) {
      const h = Math.min(SUBSTEP, rest);
      this.speed += ((this.target - this.angle) * k - this.speed * c) * h;
      this.angle += this.speed * h;
    }
    if (this.pinged || Math.abs(this.target - this.angle) > 0.12 || Math.abs(this.speed) > 0.7) return false;
    this.pinged = true;
    return true;
  }
}
