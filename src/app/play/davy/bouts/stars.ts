import { Bout, BoutOptions, Side, clamp, mix, other, sat } from "../core/bout";
import { Mind, Temper } from "../core/mind";
import { Nudge, Thumb } from "./nudge";

/** Seconds and sizes for Star Chart. */
export const sky = {
  goal: 5,
  /** 5x5 star coordinates inside each chart. */
  span: 5,
  /** Brief reveal before calls count, so nobody scores blind on frame 1. */
  deal: 0.35,
  /** Pause to celebrate a found chart before dealing the next. */
  show: 0.85,
  /** Penalty for calling a wrong chart. */
  lockout: 1.5,
  /** How long B clouds the rival's charts. */
  cloud: 1.5,
  /** After this many seconds, the next match settles it if someone leads. */
  sudden: 75,
  /** Hard cap so a bout can never stall. */
  close: 115,
  /** If a single round drags on with no match, a wrong chart fades out every few seconds. */
  helpAt: 16,
  helpEvery: 3,
} as const;

export type Star = readonly [x: number, y: number];
export type Link = readonly [a: number, b: number];
export type Chart = {
  readonly stars: readonly Star[];
  readonly links: readonly Link[];
};
export type Phase = "deal" | "play" | "show" | "over";

/** Visual signature of a chart: North Star (index 0), star set, and undirected edges. */
export function chartKey(c: Chart): string {
  const north = `${c.stars[0][0]},${c.stars[0][1]}`;
  const pts = c.stars
    .map(([x, y]) => `${x},${y}`)
    .sort()
    .join(";");
  const segs = c.links
    .map(([a, b]) => {
      const pa = `${c.stars[a][0]},${c.stars[a][1]}`;
      const pb = `${c.stars[b][0]},${c.stars[b][1]}`;
      return pa < pb ? `${pa}-${pb}` : `${pb}-${pa}`;
    })
    .sort()
    .join(";");
  return `${north}|${pts}|${segs}`;
}

export function mirrorChart(c: Chart, axis: "x" | "y"): Chart {
  const max = sky.span - 1;
  return {
    stars: c.stars.map(([x, y]) => (axis === "x" ? [max - x, y] : [x, max - y]) as Star),
    links: c.links,
  };
}

function cross2(ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

/** Strict interior intersection or overlapping collinear segment between two edges. */
function segmentsClash(a: Star, b: Star, c: Star, d: Star): boolean {
  const [ax, ay] = a, [bx, by] = b, [cx, cy] = c, [dx, dy] = d;
  const shareA = (ax === cx && ay === cy) || (ax === dx && ay === dy);
  const shareB = (bx === cx && by === cy) || (bx === dx && by === dy);
  if (shareA && shareB) return true;
  if (shareA || shareB) {
    // Reject overlapping or razor-thin acute angles sharing a vertex.
    const o = shareA ? a : b;
    const p = shareA ? b : a;
    const q = (o[0] === cx && o[1] === cy) ? d : c;
    const ux = p[0] - o[0], uy = p[1] - o[1];
    const vx = q[0] - o[0], vy = q[1] - o[1];
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    return len === 0 || dot / len > 0.88;
  }
  const d1 = cross2(cx, cy, dx, dy, ax, ay);
  const d2 = cross2(cx, cy, dx, dy, bx, by);
  const d3 = cross2(ax, ay, bx, by, cx, cy);
  const d4 = cross2(ax, ay, bx, by, dx, dy);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  const on = (p: Star, q: Star, r: Star) =>
    cross2(p[0], p[1], q[0], q[1], r[0], r[1]) === 0 &&
    r[0] >= Math.min(p[0], q[0]) && r[0] <= Math.max(p[0], q[0]) &&
    r[1] >= Math.min(p[1], q[1]) && r[1] <= Math.max(p[1], q[1]);
  return on(c, d, a) || on(c, d, b) || on(a, b, c) || on(a, b, d);
}

/** True when a star lies strictly inside a segment it does not belong to. */
function pointOnSegment(p: Star, a: Star, b: Star): boolean {
  if ((p[0] === a[0] && p[1] === a[1]) || (p[0] === b[0] && p[1] === b[1])) return false;
  if (cross2(a[0], a[1], b[0], b[1], p[0], p[1]) !== 0) return false;
  return (
    p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]) &&
    p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1])
  );
}

function cleanChart(stars: readonly Star[], links: readonly Link[]): boolean {
  const seen = new Set<number>();
  for (const [x, y] of stars) {
    if (x < 0 || y < 0 || x >= sky.span || y >= sky.span) return false;
    const code = y * sky.span + x;
    if (seen.has(code)) return false;
    seen.add(code);
  }
  for (let i = 0; i < links.length; i++) {
    const [a, b] = links[i];
    const pa = stars[a], pb = stars[b];
    const d2 = (pa[0] - pb[0]) ** 2 + (pa[1] - pb[1]) ** 2;
    if (d2 < 1 || d2 > 8) return false;
    for (let k = 0; k < stars.length; k++) {
      if (k !== a && k !== b && pointOnSegment(stars[k], pa, pb)) return false;
    }
    for (let j = i + 1; j < links.length; j++) {
      const [c, d] = links[j];
      if (segmentsClash(pa, pb, stars[c], stars[d])) return false;
    }
  }
  return true;
}

function boundingSpan(stars: readonly Star[]) {
  let minX = 9, maxX = -1, minY = 9, maxY = -1;
  for (const [x, y] of stars) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY };
}

function diffStarCount(a: Chart, b: Chart): number {
  const setA = new Set(a.stars.map(([x, y]) => y * sky.span + x));
  let diff = 0;
  for (const [x, y] of b.stars) if (!setA.has(y * sky.span + x)) diff++;
  if (a.stars[0][0] !== b.stars[0][0] || a.stars[0][1] !== b.stars[0][1]) diff = Math.max(diff, 1);
  return diff;
}

/** Public visual reading of how close a candidate chart looks to the target. */
export function compareCharts(target: Chart, candidate: Chart) {
  const tk = chartKey(target), ck = chartKey(candidate);
  if (tk === ck) return { match: true, mirror: false, diff: 0, near: true };
  const mx = chartKey(mirrorChart(target, "x")) === ck;
  const my = chartKey(mirrorChart(target, "y")) === ck;
  if (mx || my) return { match: false, mirror: true, diff: diffStarCount(target, candidate), near: true };
  const diff = diffStarCount(target, candidate);
  let shiftDist = 9;
  if (diff === 1 && target.stars.length === candidate.stars.length) {
    const tSet = new Set(target.stars.map(([x, y]) => y * sky.span + x));
    const cSet = new Set(candidate.stars.map(([x, y]) => y * sky.span + x));
    const missing = target.stars.find(([x, y]) => !cSet.has(y * sky.span + x));
    const extra = candidate.stars.find(([x, y]) => !tSet.has(y * sky.span + x));
    if (missing && extra) shiftDist = Math.hypot(missing[0] - extra[0], missing[1] - extra[1]);
  }
  return { match: false, mirror: false, diff, near: diff === 1 && shiftDist <= 1.5 };
}

/** Fallback constellations guaranteed to be clean and asymmetric. */
const fallbackTargets: Chart[] = [
  { stars: [[0, 1], [1, 0], [2, 1], [3, 2], [4, 1], [3, 4], [1, 3]], links: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [2, 6]] },
  { stars: [[1, 0], [0, 2], [2, 2], [3, 1], [4, 3], [2, 4], [0, 4]], links: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6]] },
];

function generateTarget(count: number, rand: () => number): Chart {
  for (let attempt = 0; attempt < 90; attempt++) {
    const start: Star = [Math.floor(rand() * sky.span), Math.floor(rand() * sky.span)];
    const stars: Star[] = [start];
    const links: Link[] = [];
    let ok = true;
    for (let step = 1; step < count; step++) {
      const options: { from: number; pt: Star }[] = [];
      // Prefer extending from the tail for sweeping dipper/arc silhouettes, with occasional forks.
      const order = Array.from({ length: stars.length }, (_, i) => stars.length - 1 - i);
      for (const u of order) {
        const [ux, uy] = stars[u];
        for (let nx = 0; nx < sky.span; nx++) {
          for (let ny = 0; ny < sky.span; ny++) {
            const d2 = (nx - ux) ** 2 + (ny - uy) ** 2;
            if (d2 < 1 || d2 > 5) continue;
            const nextStars = [...stars, [nx, ny] as Star];
            const nextLinks = [...links, [u, stars.length] as Link];
            if (cleanChart(nextStars, nextLinks)) options.push({ from: u, pt: [nx, ny] });
          }
        }
        if (options.length && rand() < 0.65) break;
      }
      if (!options.length) { ok = false; break; }
      const pick = options[Math.floor(rand() * options.length)];
      stars.push(pick.pt);
      links.push([pick.from, stars.length - 1]);
    }
    if (!ok) continue;
    const box = boundingSpan(stars);
    if (box.w < 3 || box.h < 3) continue;
    // Center nicely inside the 5x5 grid.
    const dx = Math.floor((sky.span - 1 - (box.minX + box.maxX)) / 2);
    const dy = Math.floor((sky.span - 1 - (box.minY + box.maxY)) / 2);
    const centered: Chart = { stars: stars.map(([x, y]) => [x + dx, y + dy] as Star), links };
    const k = chartKey(centered);
    const mx = mirrorChart(centered, "x"), my = mirrorChart(centered, "y");
    if (chartKey(mx) === k || chartKey(my) === k) continue;
    if (diffStarCount(centered, mx) < 2 || diffStarCount(centered, my) < 2) continue;
    return centered;
  }
  const fb = fallbackTargets[Math.floor(rand() * fallbackTargets.length)];
  return { stars: fb.stars.slice(0, count), links: fb.links.filter(([a, b]) => a < count && b < count) };
}

type DecoyKind = "mirrorX" | "mirrorY" | "shift2" | "shift1Far" | "shift1Near";

function makeDecoy(target: Chart, kind: DecoyKind, used: Set<string>, rand: () => number): Chart | null {
  if (kind === "mirrorX" || kind === "mirrorY") {
    const m = mirrorChart(target, kind === "mirrorX" ? "x" : "y");
    const k = chartKey(m);
    if (!used.has(k)) { used.add(k); return m; }
    return null;
  }
  const count = kind === "shift2" ? 2 : 1;
  const minD2 = kind === "shift1Far" ? 4 : 1;
  const maxD2 = kind === "shift1Near" ? 2 : 8;
  for (let tries = 0; tries < 60; tries++) {
    const stars = target.stars.map((p) => [...p] as [number, number]);
    const indices = Array.from({ length: stars.length }, (_, i) => i);
    // Shuffle indices; avoid moving North Star too often on 1-star-near so the player checks the whole shape.
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const chosen = indices.filter((i) => kind !== "shift1Near" || i !== 0 || rand() < 0.25).slice(0, count);
    let moved = 0;
    for (const idx of chosen) {
      const [ox, oy] = stars[idx];
      const candidates: Star[] = [];
      for (let nx = 0; nx < sky.span; nx++) {
        for (let ny = 0; ny < sky.span; ny++) {
          const d2 = (nx - ox) ** 2 + (ny - oy) ** 2;
          if (d2 < minD2 || d2 > maxD2) continue;
          const trial = stars.map((p, k) => (k === idx ? ([nx, ny] as Star) : p));
          if (cleanChart(trial, target.links)) candidates.push([nx, ny]);
        }
      }
      if (!candidates.length) break;
      const pick = candidates[Math.floor(rand() * candidates.length)];
      stars[idx] = [pick[0], pick[1]];
      moved++;
    }
    if (moved < count) continue;
    const candidate: Chart = { stars, links: target.links };
    const k = chartKey(candidate);
    if (used.has(k)) continue;
    const box = boundingSpan(stars);
    if (box.w < 2 || box.h < 2) continue;
    used.add(k);
    return candidate;
  }
  return null;
}

/**
 * Race to match the captain's star chart against 6 to 9 lookalikes at the masthead.
 * Wrong calls lock you out for 1.5 s; once per bout you can cloud the rival's view for 1.5 s.
 */
export class Stars extends Bout {
  round = 0;
  phase: Phase = "deal";
  t = 0;
  cols = 3;
  rows = 2;
  target: Chart = fallbackTargets[0];
  charts: Chart[] = [];
  /** Index of the matching chart. Hidden from Mind — never read by the rival. */
  private matchIndex = 0;
  /** Revealed only during the post-point show phase so the scene can highlight the winner. */
  revealed: number | null = null;
  scorer: Side | null = null;
  cursor: [number, number] = [0, 2];
  /** Seconds left in wrong-call lockout per side. */
  lock: [number, number] = [0, 0];
  /** Remaining cloud charges ("once" per bout). */
  clouds: [number, number] = [1, 1];
  /** Seconds left that this side's view of the charts is clouded. */
  cloud: [number, number] = [0, 0];
  /** Charts each side already called wrong this round. */
  tried: [Set<number>, Set<number>] = [new Set(), new Set()];
  /** Wrong charts removed if a single round stalls. */
  faded = new Set<number>();
  /** Total wrong calls this round per side. */
  misses: [number, number] = [0, 0];
  private helped = 0;
  private nudge = [new Nudge(0.16, 0.24), new Nudge(0.16, 0.24)];

  constructor(options: BoutOptions) {
    super(options);
    this.dealRound();
  }

  get totalCharts() {
    return this.cols * this.rows;
  }
  /** Sharper wits recover slightly faster from a misread (within the 12% stat edge cap). */
  lockTime(side: Side) {
    return sky.lockout * (1 - 0.12 * this.edge[side]);
  }
  /** Public chart view for a side: returns null while that side's charts are clouded or faded. */
  visibleChart(side: Side, index: number): Chart | null {
    if (this.phase === "deal" || this.cloud[side] > 0 || this.faded.has(index)) return null;
    return this.charts[index] ?? null;
  }

  private dealRound() {
    this.round++;
    const level = this.score[0] + this.score[1];
    this.cols = 3;
    this.rows = level >= 4 ? 3 : 2;
    const total = this.cols * this.rows;
    const starCount = level < 2 ? 5 : level < 5 ? 6 : 7;
    this.target = generateTarget(starCount, this.random);
    const used = new Set<string>([chartKey(this.target)]);

    // Escalate similarity as total points rise.
    const plan: DecoyKind[] =
      level < 2
        ? ["mirrorX", "shift2", "shift2", "shift2", "shift1Far"]
        : level < 4
          ? ["mirrorX", "mirrorY", "shift2", "shift1Far", "shift1Near"]
          : level < 6
            ? ["mirrorX", "mirrorY", "shift2", "shift2", "shift1Far", "shift1Far", "shift1Near", "shift1Near"]
            : ["mirrorX", "mirrorY", "shift1Near", "shift1Near", "shift1Near", "shift1Near", "shift1Far", "shift1Near"];

    const decoys: Chart[] = [];
    for (const kind of plan) {
      if (decoys.length >= total - 1) break;
      const made =
        makeDecoy(this.target, kind, used, this.random) ??
        makeDecoy(this.target, "shift1Far", used, this.random) ??
        makeDecoy(this.target, "shift2", used, this.random);
      if (made) decoys.push(made);
    }
    // Guarantee full grid even on rare tight seeds.
    while (decoys.length < total - 1) {
      const extra = makeDecoy(this.target, "shift2", used, this.random) ?? makeDecoy(this.target, "shift1Near", used, this.random);
      if (extra) decoys.push(extra);
      else break;
    }

    const answer = Math.floor(this.random() * total);
    this.matchIndex = answer;
    const all: Chart[] = [];
    let d = 0;
    for (let i = 0; i < total; i++) all.push(i === answer ? this.target : decoys[d++]);
    this.charts = all;

    // Symmetric starting cursors: mirror fairness on both 3x2 and 3x3.
    this.cursor = this.rows === 2 ? [0, 2] : [3, 5];
    this.lock = [0, 0];
    this.cloud = [0, 0];
    this.tried = [new Set(), new Set()];
    this.faded.clear();
    this.misses = [0, 0];
    this.helped = 0;
    this.revealed = null;
    this.scorer = null;
    this.phase = "deal";
    this.t = 0;
    this.clearInput();
    this.cue("deal", { x: total, power: sat(level / 7) });
  }

  protected tick(dt: number) {
    this.t += dt;
    if (!this.live || this.phase === "over") return;

    if (this.phase === "deal") {
      if (this.t >= sky.deal) {
        this.phase = "play";
        this.t = 0;
        this.cue("open");
      }
      return;
    }
    if (this.phase === "show") {
      if (this.t >= sky.show) {
        if (this.verdict) this.phase = "over";
        else this.dealRound();
      }
      return;
    }

    // Play phase: update timers, cursors, B cloud, and A call.
    for (const s of [0, 1] as const) {
      this.lock[s] = Math.max(0, this.lock[s] - dt);
      this.cloud[s] = Math.max(0, this.cloud[s] - dt);
      const step = this.nudge[s].read(this.pads[s].x, this.pads[s].y, dt);
      if (step) {
        const col = clamp((this.cursor[s] % this.cols) + step[0], 0, this.cols - 1);
        const row = clamp(Math.floor(this.cursor[s] / this.cols) + step[1], 0, this.rows - 1);
        const next = row * this.cols + col;
        if (next !== this.cursor[s]) {
          this.cursor[s] = next;
          this.cue("move", { side: s, x: next });
        }
      }
    }

    // Cloud action (B): allowed even while locked out, to buy recovery time.
    for (const s of [0, 1] as const) {
      if (!this.pressed(s, "b", 0.16)) continue;
      const foe = other(s);
      if (this.clouds[s] > 0 && this.cloud[foe] <= 0) {
        this.clouds[s]--;
        this.cloud[foe] = sky.cloud;
        this.cue("cloud", { side: s });
      } else {
        this.cue("no", { side: s });
      }
    }

    // Alternate which side resolves A first each tick so simultaneous frames stay fair.
    const order: readonly [Side, Side] = Math.floor(this.time * 120) % 2 === 0 ? [0, 1] : [1, 0];
    for (const s of order) {
      if (this.phase !== "play") break;
      if (!this.pressed(s, "a", 0.14)) continue;
      const idx = this.cursor[s];
      if (this.lock[s] > 0 || this.faded.has(idx)) {
        this.cue("no", { side: s, x: idx });
        continue;
      }
      if (idx === this.matchIndex) {
        this.scoreMatch(s);
        return;
      }
      this.lock[s] = this.lockTime(s);
      this.tried[s].add(idx);
      this.misses[s]++;
      this.cue("wrong", { side: s, x: idx });
    }

    // Anti-stall: fade one decoy every few seconds if nobody solves a round.
    if (this.t > sky.helpAt + this.helped * sky.helpEvery) {
      this.helped++;
      const wrong = Array.from({ length: this.totalCharts }, (_, i) => i).filter((i) => i !== this.matchIndex && !this.faded.has(i));
      if (wrong.length) {
        const drop = wrong[Math.floor(this.random() * wrong.length)];
        this.faded.add(drop);
        this.cue("fade", { x: drop });
      }
    }
    if (this.time >= sky.close) {
      const lead = this.score[0] - this.score[1] || (this.misses[1] - this.misses[0]) || (this.random() < 0.5 ? 1 : -1);
      this.end(lead > 0 ? 0 : 1, "Dawn broke. The sharper navigator takes it.");
      this.phase = "over";
    }
  }

  private scoreMatch(s: Side) {
    this.score[s]++;
    this.scorer = s;
    this.revealed = this.matchIndex;
    this.cloud = [0, 0];
    this.phase = "show";
    this.t = 0;
    this.stop(0.06);
    const late = this.time >= sky.sudden && this.score[s] > this.score[other(s)];
    this.cue("match", { side: s, x: this.matchIndex, power: sat(this.score[s] / sky.goal) });
    if (this.score[s] >= sky.goal || late) {
      this.end(s, late ? "Sudden death chart." : "Five true star charts.");
    }
  }
}

/**
 * Scans charts one at a time with human fixation times and occasional misreads.
 * Reads only visible charts (never reads clouded charts or hidden matchIndex).
 */
export class StarsMind extends Mind<Stars> {
  private round = 0;
  private scanOrder: number[] = [];
  private scanPos = 0;
  private focusCell = 0;
  private mode: "study" | "move" | "fixate" | "call" | "waitCloud" = "study";
  private timer = 0;
  private knownWrong = new Set<number>();
  private sawMatch: number | null = null;
  private foeStill = 0;
  private foeLastCell = -1;
  private cloudQueued = false;
  private thumb = new Thumb(() => mix(0.21, 0.16, this.skill) * (0.85 + this.random() * 0.3));

  constructor(bout: Stars, side: Side, skill: number, temper: Temper, seed: string) {
    super(bout, side, skill, temper, seed);
  }

  private resetRound() {
    const { bout } = this;
    this.round = bout.round;
    this.forget();
    this.pad = { x: 0, y: 0, a: false, b: false };
    this.knownWrong.clear();
    this.sawMatch = null;
    this.cloudQueued = false;
    this.foeStill = 0;
    this.foeLastCell = -1;

    // Build a natural spatial scan order starting near our cursor.
    const total = bout.totalCharts;
    const indices = Array.from({ length: total }, (_, i) => i);
    const start = bout.cursor[this.side];
    const sc = start % bout.cols, sr = Math.floor(start / bout.cols);
    // Natural snake/row scan, sometimes reversed or shuffled slightly by temper.
    const flipRows = this.chance(0.45);
    const flipCols = sc > 0;
    indices.sort((a, b) => {
      const ar = Math.floor(a / bout.cols), ac = a % bout.cols;
      const br = Math.floor(b / bout.cols), bc = b % bout.cols;
      const ra = flipRows ? bout.rows - 1 - ar : ar;
      const rb = flipRows ? bout.rows - 1 - br : br;
      if (ra !== rb) return ra - rb;
      const snake = ra % 2 === 1 ? !flipCols : flipCols;
      return snake ? bc - ac : ac - bc;
    });
    // Start at current cell if near the front, or swap 1-2 cells for organic variety.
    if (this.chance(0.5)) {
      const k = Math.floor(this.random() * total);
      [indices[0], indices[k]] = [indices[k], indices[0]];
    }
    if (this.chance(0.35 + 0.25 * this.temper.sly)) {
      for (let i = total - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
    }
    this.scanOrder = indices;
    this.scanPos = 0;
    this.focusCell = this.scanOrder[0] ?? sr * bout.cols + sc;
    this.mode = "study";
    // First look at the target constellation at the top before scanning below.
    this.timer = this.reaction() + mix(0.45, 0.16, this.skill) * (0.75 + this.random() * 0.5);
  }

  protected plan(dt: number) {
    const { bout, side } = this;
    const foe = other(side);
    if (bout.round !== this.round) this.resetRound();
    if (bout.phase !== "play") {
      this.pad.x = this.pad.y = 0;
      return;
    }

    // Track visible foe cues: wrong calls and hovering still on one chart.
    for (const idx of bout.tried[foe]) {
      if (!this.knownWrong.has(idx) && this.knows(0.25, 0.92)) {
        this.knownWrong.add(idx);
      }
    }
    for (const idx of bout.faded) this.knownWrong.add(idx);
    if (bout.cursor[foe] === this.foeLastCell && bout.lock[foe] <= 0 && bout.cloud[foe] <= 0) {
      this.foeStill += dt;
    } else {
      this.foeLastCell = bout.cursor[foe];
      this.foeStill = 0;
    }

    this.considerCloud();

    // If our view is clouded and we haven't already locked onto the match beforehand, pause scanning.
    if (bout.cloud[side] > 0 && this.sawMatch === null) {
      this.pad.x = this.pad.y = 0;
      if (this.mode !== "waitCloud") {
        this.mode = "waitCloud";
        this.timer = 0;
      }
      return;
    }
    if (this.mode === "waitCloud" && bout.cloud[side] <= 0) {
      this.mode = "move";
      this.timer = this.reaction();
    }

    // While locked out, drift toward next candidate but cannot call yet.
    if (bout.lock[side] > 0) {
      this.steerTo(this.focusCell, dt);
      return;
    }

    if (this.mode === "study") {
      this.pad.x = this.pad.y = 0;
      this.timer -= dt;
      if (this.timer <= 0) {
        this.pickNextCell();
        this.mode = "move";
      }
      return;
    }

    if (this.mode === "move") {
      if (this.timer > 0) {
        this.timer -= dt;
        this.pad.x = this.pad.y = 0;
        return;
      }
      if (this.knownWrong.has(this.focusCell) && this.sawMatch !== this.focusCell) {
        this.pickNextCell();
      }
      if (bout.cursor[side] !== this.focusCell) {
        this.steerTo(this.focusCell, dt);
        return;
      }
      this.pad.x = this.pad.y = 0;
      if (this.sawMatch === this.focusCell) {
        this.mode = "call";
        this.timer = this.reaction();
        return;
      }
      this.beginFixation(this.focusCell);
      return;
    }

    if (this.mode === "fixate") {
      this.pad.x = this.pad.y = 0;
      this.timer -= dt;
      if (this.timer <= 0) this.finishFixation(this.focusCell);
      return;
    }

    if (this.mode === "call") {
      if (bout.cursor[side] !== this.focusCell) {
        this.steerTo(this.focusCell, dt);
        return;
      }
      this.pad.x = this.pad.y = 0;
      this.timer -= dt;
      if (this.timer <= 0) {
        this.tap("a", 0.06);
        this.knownWrong.add(this.focusCell);
        if (this.sawMatch === this.focusCell) this.sawMatch = null;
        this.pickNextCell();
        this.mode = "move";
        this.timer = this.reaction();
      }
    }
  }

  private considerCloud() {
    const { bout, side, skill, temper } = this;
    const foe = other(side);
    if (bout.clouds[side] <= 0 || bout.cloud[foe] > 0 || this.cloudQueued || this.sawMatch !== null) return;
    if (bout.lock[foe] > 0.35) return;

    let trigger = false;
    // 1. Self-save: just got locked out, cloud the rival to erase the penalty!
    if (bout.lock[side] > 1.0 && this.knows(0.2, 0.92)) trigger = true;
    // 2. Read the rival pausing over a chart late in the bout or on match point.
    else if (this.foeStill > mix(1.0, 0.48, skill) && (bout.score[foe] >= 3 || bout.t > 2.6) && this.knows(0.18, 0.85)) trigger = true;
    // 3. Bold pressure on 9-chart high-stakes rounds.
    else if (bout.totalCharts >= 9 && bout.t > 1.5 && this.chance(0.004 * (0.4 + temper.bold) * skill)) trigger = true;
    // 4. Don't die holding an unused cloud when foe is on match point!
    else if (bout.score[foe] >= sky.goal - 1 && bout.t > 1.2 && this.knows(0.35, 0.95)) trigger = true;

    if (!trigger) return;
    this.cloudQueued = true;
    const round = this.round;
    this.after(this.reaction(), () => {
      this.cloudQueued = false;
      if (round !== this.round || this.bout.phase !== "play") return;
      if (this.bout.clouds[this.side] > 0 && this.bout.cloud[other(this.side)] <= 0 && this.sawMatch === null) {
        this.tap("b", 0.06);
      }
    });
  }

  private steerTo(cell: number, dt: number) {
    const { bout, side } = this;
    const cur = bout.cursor[side];
    const dx = (cell % bout.cols) - (cur % bout.cols);
    const dy = Math.floor(cell / bout.cols) - Math.floor(cur / bout.cols);
    const [px, py] = this.thumb.push(dx, dy, dt);
    this.pad.x = px;
    this.pad.y = py;
  }

  private pickNextCell() {
    const { bout } = this;
    const total = bout.totalCharts;
    for (let k = 0; k < total; k++) {
      const idx = this.scanOrder[(this.scanPos + k) % total];
      if (!this.knownWrong.has(idx) && !bout.tried[this.side].has(idx) && !bout.faded.has(idx)) {
        this.scanPos = (this.scanPos + k + 1) % total;
        this.focusCell = idx;
        return;
      }
    }
    // Completed a full pass (likely overlooked the match earlier): re-scan untried charts.
    this.knownWrong.clear();
    for (const idx of bout.tried[this.side]) this.knownWrong.add(idx);
    for (const idx of bout.faded) this.knownWrong.add(idx);
    for (let k = 0; k < total; k++) {
      const idx = this.scanOrder[k];
      if (!this.knownWrong.has(idx)) {
        this.scanPos = (k + 1) % total;
        this.focusCell = idx;
        return;
      }
    }
  }

  private beginFixation(cell: number) {
    const chart = this.bout.visibleChart(this.side, cell);
    if (!chart) {
      this.mode = "waitCloud";
      return;
    }
    const cmp = compareCharts(this.bout.target, chart);
    // Human fixation time depends on visual similarity and skill (rookie scans slower, captain crisper).
    const base = cmp.match
      ? mix(0.92, 0.54, this.skill)
      : cmp.near
        ? mix(1.00, 0.60, this.skill)
        : cmp.mirror
          ? mix(0.86, 0.50, this.skill)
          : mix(0.64, 0.38, this.skill);
    const haste = mix(1.08, 0.90, this.temper.bold);
    this.timer = base * haste * (0.78 + this.random() * 0.44);
    this.mode = "fixate";
  }

  private finishFixation(cell: number) {
    const chart = this.bout.visibleChart(this.side, cell);
    if (!chart) {
      this.mode = "waitCloud";
      return;
    }
    const cmp = compareCharts(this.bout.target, chart);
    if (cmp.match) {
      // Occasional human overlook: higher for rookies, rare for captains.
      const overlook = mix(0.22, 0.04, this.skill) * (this.bout.totalCharts >= 9 ? 1.12 : 0.92);
      if (this.chance(overlook)) {
        this.pickNextCell();
        this.mode = "move";
        return;
      }
      this.sawMatch = cell;
      this.mode = "call";
      this.timer = this.reaction();
      return;
    }
    // Occasional false-positive misread on close decoys or mirrors!
    const rash = 0.7 + 0.6 * this.temper.bold;
    const foolChance = cmp.near
      ? mix(0.18, 0.03, this.skill) * rash
      : cmp.mirror
        ? mix(0.14, 0.025, this.skill) * rash
        : mix(0.03, 0.0, this.skill) * rash;
    if (this.chance(foolChance)) {
      this.mode = "call";
      this.timer = this.reaction();
      return;
    }
    this.knownWrong.add(cell);
    this.pickNextCell();
    this.mode = "move";
  }
}
