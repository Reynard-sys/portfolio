/** Turns a held stick into cursor steps: one at once, then a steady repeat. */
export class Nudge {
  private x = 0;
  private y = 0;
  private wait = 0;
  constructor(private repeat = 0.16, private first = 0.24) {}
  /** The step to take this tick, or null. One axis at a time: the one pushed harder. */
  read(px: number, py: number, dt: number): [number, number] | null {
    const flat = Math.abs(px) >= Math.abs(py),
      x = flat && Math.abs(px) > 0.45 ? Math.sign(px) : 0,
      y = !flat && Math.abs(py) > 0.45 ? Math.sign(py) : 0;
    const fresh = x !== this.x || y !== this.y;
    this.x = x;
    this.y = y;
    if (!x && !y) return null;
    if (fresh) this.wait = this.first;
    else if ((this.wait -= dt) > 0) return null;
    else this.wait = this.repeat;
    return [x, y];
  }
}

/** A rival's thumb on the stick: separate, countable flicks toward a cell. */
export class Thumb {
  private t = 0;
  private way: [number, number] = [0, 0];
  constructor(private pace: () => number) {}
  /** Stick position this tick, given how many steps are still wanted each way. */
  push(dx: number, dy: number, dt: number): [number, number] {
    this.t -= dt;
    if (this.t > 0) return this.t > this.rest ? this.way : [0, 0];
    if (!dx && !dy) return (this.way = [0, 0]);
    this.way = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
    this.rest = Math.max(0.03, this.pace() - 0.05);
    this.t = this.rest + 0.05;
    return this.way;
  }
  private rest = 0;
}
