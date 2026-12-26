import { Bout, BoutOptions, Side, clamp, mix, other, sat } from "../core/bout";
import { Mind } from "../core/mind";

/** All times in seconds. Six carved glyphs sit in a 3x2 stone grid (indices 0..5). */
export const rune = {
  goal: 2,
  glyphs: 6,
  cols: 3,
  rows: 2,
  startLen: 3,
  maxLen: 18,
  intro: 0.28,
  /** Seconds per glyph during the opening reveal (lit + brief dark gap). */
  showStep: 0.42,
  showLit: 0.31,
  /** Faster replay when a pirate spends their once-per-match B peek. */
  peekStep: 0.34,
  peekLit: 0.25,
  /** Beat showing the newly added glyph before the turn passes. */
  passWait: 0.44,
  /** Blunder window where the watcher can slam B to catch a wrong press. */
  flawFirst: 0.95,
  flawSecond: 0.72,
  resolveWait: 1.35,
  /** Stick hold-repeat cadence for stepping across the 3x2 grid. */
  stepRepeat: 0.16,
  /** Base press time at length 3, shrinking each added glyph down to `minPress`. */
  basePress: 2.55,
  shrink: 0.17,
  minPress: 0.95,
  /** Extra seconds per press on the next slab after calling out a rival slip. */
  callBonus: 0.4,
  cracksMax: 2,
} as const;

export type Phase = "intro" | "show" | "repeat" | "add" | "peek" | "flaw" | "pass" | "resolve";
export type LitKind = "show" | "right" | "add" | "flaw";

/** Pairs of glyphs sharing kindred carved geometry: 0<->1 (arcs), 2<->3 (angles), 4<->5 (spokes). */
export const twin = (g: number) => g ^ 1;
export const colOf = (g: number) => g % rune.cols;
export const rowOf = (g: number) => Math.floor(g / rune.cols);
export const atGrid = (col: number, row: number) => row * rune.cols + col;

export class Glyphs extends Bout {
  phase: Phase = "intro";
  wait: number = rune.intro;
  slab = 0;
  turn = 0;
  /** Who starts the current slab; alternates each slab. */
  starter: Side;
  /** Whose hands are on the stone slab right now. */
  actor: Side;
  /** Currently highlighted glyph tile on the 3x2 grid (0..5). */
  cursor = 1;
  /** How many glyphs of the current row the actor has repeated so far. */
  progress = 0;
  /** Remaining seconds for the current press. */
  clock = 0;
  clockMax: number = rune.basePress;
  /** Once-per-match B peek, per side. */
  peekLeft: [boolean, boolean] = [true, true];
  /** Uncaught slips on the current slab (2 shatters the slab). */
  cracks: [number, number] = [0, 0];
  /** Sharp-eye time bonus active on this slab (earned by calling a rival blunder). */
  bonus: [number, number] = [0, 0];
  private nextBonus: [number, number] = [0, 0];
  /** Watcher locked out of calling B for the rest of this turn after a false call. */
  callLocked = false;
  /** Last glyph illuminated on the slab, for visual feedback. */
  litGlyph = -1;
  litFor = 0;
  litKind: LitKind = "show";
  /** Sequence index currently being shown during `show` or `peek`. */
  showIdx = 0;
  private showT = 0;
  /** Increments on each shown glyph so watchers can notice repeated glyphs in `show`/`peek`. */
  showEvent = 0;
  /** Publicly visible wrong glyph pressed during `flaw` (-1 otherwise). */
  flawGlyph = -1;
  flawId = 0;
  /** Publicly visible glyph just appended during `add`/`pass`. */
  lastAdded = -1;
  addId = 0;
  /** Monotonic press counter so watchers can observe every right press too. */
  pressId = 0;
  lastRight = -1;
  /** Last slab outcome for presentation. */
  slabWinner: Side = 0;
  slabReason = "";
  caught: [number, number] = [0, 0];

  /** The shared carved row. Kept private so rivals only learn it by watching, like a person. */
  private sequence: number[] = [];
  /** Stick repeat state for the active player. */
  private heldX = 0;
  private heldY = 0;
  private repX = 0;
  private repY = 0;
  private slipGrace = 0;

  constructor(options: BoutOptions) {
    super(options);
    this.starter = this.random() < 0.5 ? 0 : 1;
    this.actor = this.starter;
  }

  get watcher(): Side {
    return other(this.actor);
  }
  get rowLen() {
    return this.sequence.length;
  }
  /** The glyph currently lit during `show` or `peek`, or -1 when dark. */
  get shownGlyph() {
    if (this.phase !== "show" && this.phase !== "peek") return -1;
    const lit = this.phase === "show" ? rune.showLit : rune.peekLit;
    return this.showT < lit && this.showIdx < this.sequence.length ? this.sequence[this.showIdx] : -1;
  }
  /** Glyphs already proven on this turn (or all of them once `add`/`pass`/`resolve` is reached). */
  get revealed(): readonly number[] {
    if (this.phase === "add" || this.phase === "pass" || this.phase === "resolve") return this.sequence;
    if (this.phase === "repeat" || this.phase === "flaw") return this.sequence.slice(0, this.progress);
    return [];
  }
  /** Seconds allowed for one press at the current row length. */
  pressLimit(side: Side, adding = false) {
    const len = this.sequence.length;
    const base =
      len <= 10
        ? Math.max(rune.minPress, rune.basePress - (len - rune.startLen) * rune.shrink)
        : Math.max(0.55, rune.minPress - (len - 10) * 0.08);
    const stat = 1 + 0.1 * this.edge[side];
    return (base + this.bonus[side]) * stat * (adding ? 1.1 : 1);
  }

  protected tick(dt: number) {
    if (!this.live || this.verdict) return;
    if (this.litFor > 0) this.litFor = Math.max(0, this.litFor - dt);
    if (this.slipGrace > 0) this.slipGrace = Math.max(0, this.slipGrace - dt);

    switch (this.phase) {
      case "intro":
        if ((this.wait -= dt) <= 0) this.beginSlab();
        break;
      case "show":
      case "peek":
        this.tickShow(dt);
        break;
      case "repeat":
        this.tickRepeat(dt);
        break;
      case "add":
        this.tickAdd(dt);
        break;
      case "flaw":
        this.tickFlaw(dt);
        break;
      case "pass":
        if ((this.wait -= dt) <= 0) this.nextTurn();
        break;
      case "resolve":
        if ((this.wait -= dt) <= 0) {
          this.starter = other(this.starter);
          this.phase = "intro";
          this.wait = rune.intro;
        }
        break;
    }
  }

  private beginSlab() {
    this.slab++;
    this.turn = 0;
    this.actor = this.starter;
    this.cracks = [0, 0];
    this.bonus = [this.nextBonus[0], this.nextBonus[1]];
    this.nextBonus = [0, 0];
    this.progress = 0;
    this.cursor = 1;
    this.callLocked = false;
    this.flawGlyph = -1;
    this.lastAdded = -1;
    this.lastRight = -1;
    this.resetStick();
    // Seed a 3-glyph opening row with at least two distinct shapes.
    this.sequence = [];
    for (let i = 0; i < rune.startLen; i++) {
      let g = Math.floor(this.random() * rune.glyphs);
      if (i === 2 && g === this.sequence[0] && g === this.sequence[1]) g = (g + 1 + Math.floor(this.random() * 5)) % rune.glyphs;
      this.sequence.push(g);
    }
    this.phase = "show";
    this.showIdx = 0;
    this.showT = 0;
    this.clearInput();
    this.cue("slab", { power: this.slab });
    this.lightShowGlyph();
  }

  private lightShowGlyph() {
    const g = this.sequence[this.showIdx];
    const lit = this.phase === "show" ? rune.showLit : rune.peekLit;
    this.litGlyph = g;
    this.litFor = lit;
    this.litKind = "show";
    this.showEvent++;
    this.cue("show_glyph", { x: g, y: this.showIdx, side: this.phase === "peek" ? this.actor : undefined });
  }

  private tickShow(dt: number) {
    const step = this.phase === "show" ? rune.showStep : rune.peekStep;
    this.showT += dt;
    if (this.showT < step) return;
    this.showT -= step;
    this.showIdx++;
    if (this.showIdx < this.sequence.length) {
      this.lightShowGlyph();
      return;
    }
    const wasPeek = this.phase === "peek";
    this.phase = "repeat";
    if (!wasPeek) {
      this.progress = 0;
      this.cursor = 1;
      this.callLocked = false;
    }
    this.clockMax = this.pressLimit(this.actor, false);
    this.clock = this.clockMax;
    this.resetStick();
    this.clearInput();
    this.cue(wasPeek ? "peek_done" : "turn", { side: this.actor });
  }

  private resetStick() {
    this.heldX = 0;
    this.heldY = 0;
    this.repX = 0;
    this.repY = 0;
  }

  private steer(side: Side, dt: number) {
    const pad = this.pads[side];
    const dx = pad.x < -0.4 ? -1 : pad.x > 0.4 ? 1 : 0;
    const dy = pad.y < -0.4 ? -1 : pad.y > 0.4 ? 1 : 0;
    let moved = false;
    let col = colOf(this.cursor),
      row = rowOf(this.cursor);

    if (dx === 0) {
      this.heldX = 0;
      this.repX = 0;
    } else if (dx !== this.heldX) {
      this.heldX = dx;
      this.repX = rune.stepRepeat;
      const nc = clamp(col + dx, 0, rune.cols - 1);
      if (nc !== col) {
        col = nc;
        moved = true;
      }
    } else if ((this.repX -= dt) <= 0) {
      this.repX += rune.stepRepeat;
      const nc = clamp(col + dx, 0, rune.cols - 1);
      if (nc !== col) {
        col = nc;
        moved = true;
      }
    }

    if (dy === 0) {
      this.heldY = 0;
      this.repY = 0;
    } else if (dy !== this.heldY) {
      this.heldY = dy;
      this.repY = rune.stepRepeat;
      const nr = clamp(row + dy, 0, rune.rows - 1);
      if (nr !== row) {
        row = nr;
        moved = true;
      }
    } else if ((this.repY -= dt) <= 0) {
      this.repY += rune.stepRepeat;
      const nr = clamp(row + dy, 0, rune.rows - 1);
      if (nr !== row) {
        row = nr;
        moved = true;
      }
    }

    if (moved) {
      this.cursor = atGrid(col, row);
      this.cue("cursor", { side, x: this.cursor });
    }
  }

  private checkFalseCall() {
    const w = this.watcher;
    if (this.callLocked || this.slipGrace > 0) return;
    if (this.pressed(w, "b", 0.04)) {
      this.callLocked = true;
      this.cue("false_call", { side: w });
    }
  }

  private tickClock(dt: number) {
    const before = Math.ceil(this.clock);
    this.clock -= dt;
    if (Math.ceil(this.clock) !== before && this.clock > 0 && this.clock < 1.15) this.cue("hurry", { side: this.actor });
    if (this.clock <= 0) {
      this.clock = 0;
      this.shatter(this.watcher, "timeout");
      return true;
    }
    return false;
  }

  private tickRepeat(dt: number) {
    const a = this.actor;
    this.steer(a, dt);
    this.checkFalseCall();
    if (this.tickClock(dt)) return;

    if (this.peekLeft[a] && this.pressed(a, "b", 0.06)) {
      this.peekLeft[a] = false;
      this.phase = "peek";
      this.showIdx = 0;
      this.showT = 0;
      this.clearInput();
      this.cue("peek", { side: a });
      this.lightShowGlyph();
      return;
    }

    if (!this.pressed(a, "a", 0.06)) return;
    const picked = this.cursor;
    const want = this.sequence[this.progress];
    if (picked === want) {
      this.litGlyph = picked;
      this.litFor = 0.28;
      this.litKind = "right";
      this.lastRight = picked;
      this.pressId++;
      this.progress++;
      this.cue("right", { side: a, x: picked, y: this.progress - 1, power: sat(this.progress / this.sequence.length) });
      if (this.progress >= this.sequence.length) {
        this.phase = "add";
        this.clockMax = this.pressLimit(a, true);
        this.clock = this.clockMax;
        this.cue("add_start", { side: a });
      } else {
        this.clockMax = this.pressLimit(a, false);
        this.clock = this.clockMax;
      }
      return;
    }
    // Wrong press: open the blunder window so an alert watcher can call it with B.
    this.flawGlyph = picked;
    this.flawId++;
    this.phase = "flaw";
    this.wait = this.cracks[a] === 0 ? rune.flawFirst : rune.flawSecond;
    this.litGlyph = picked;
    this.litFor = this.wait;
    this.litKind = "flaw";
    this.clearInput();
    this.cue("flaw", { side: a, x: picked, y: this.progress });
  }

  private tickFlaw(dt: number) {
    const a = this.actor,
      w = this.watcher;
    if (!this.callLocked && this.pressed(w, "b", 0.08)) {
      this.nextBonus[w] = rune.callBonus;
      this.caught[w]++;
      this.cue("caught", { side: w, x: this.flawGlyph, y: this.progress });
      this.shatter(w, "caught");
      return;
    }
    this.wait -= dt;
    if (this.wait > 0) return;
    this.cracks[a]++;
    const bad = this.flawGlyph;
    this.flawGlyph = -1;
    if (this.cracks[a] >= rune.cracksMax) {
      this.shatter(w, "cracked");
      return;
    }
    // Survived a first slip uncaught: one crack on their side, retry the same step.
    this.phase = "repeat";
    this.clockMax = this.pressLimit(a, false) * 0.85;
    this.clock = this.clockMax;
    this.slipGrace = 0.16;
    this.resetStick();
    this.clearInput();
    this.cue("slip", { side: a, x: bad, y: this.progress });
  }

  private tickAdd(dt: number) {
    const a = this.actor;
    this.steer(a, dt);
    this.checkFalseCall();
    if (this.tickClock(dt)) return;
    if (!this.pressed(a, "a", 0.06)) return;
    const g = this.cursor;
    this.sequence.push(g);
    this.lastAdded = g;
    this.addId++;
    this.litGlyph = g;
    this.litFor = rune.passWait;
    this.litKind = "add";
    this.phase = "pass";
    this.wait = rune.passWait;
    this.clearInput();
    this.cue("added", { side: a, x: g, y: this.sequence.length - 1 });
  }

  private nextTurn() {
    this.actor = other(this.actor);
    this.turn++;
    this.progress = 0;
    this.cursor = 1;
    this.callLocked = false;
    this.phase = "repeat";
    this.clockMax = this.pressLimit(this.actor, false);
    this.clock = this.clockMax;
    this.resetStick();
    this.clearInput();
    this.cue("turn", { side: this.actor });
  }

  private shatter(winner: Side, reason: string) {
    this.score[winner]++;
    this.slabWinner = winner;
    this.slabReason = reason;
    this.phase = "resolve";
    this.wait = rune.resolveWait;
    this.flawGlyph = -1;
    this.stop(reason === "caught" ? 0.16 : 0.12);
    this.cue("shatter", { side: winner, text: reason, power: this.score[winner] >= rune.goal ? 1 : 0.7 });
    if (this.score[winner] >= rune.goal) this.end(winner, `${this.score[0]}–${this.score[1]} in carved slabs`);
  }
}

/**
 * Watches glyphs as they light up, holds them in human-like working memory (degrading by
 * length, repeats and twin shapes), navigates the 3x2 grid honestly, and calls rival slips.
 */
export class GlyphsMind extends Mind<Glyphs> {
  /** What this pirate remembers seeing so far on the current slab. */
  private memory: number[] = [];
  /** Planned presses for the current turn (may contain realistic memory errors). */
  private planRow: number[] = [];
  private planDoubt: number[] = [];
  private plannedTurn = -1;
  private plannedSlab = -1;
  /** Glyph the mind just tried and failed on, so a retry picks something else. */
  private ruledOut = new Set<number>();
  private ruledAt = -1;
  private chosenAdd = -1;
  private moveAt = 0;
  private pulseHold = 0;

  protected plan(dt: number) {
    const { bout, side } = this;
    if (!bout.live || bout.verdict) {
      this.pad = { x: 0, y: 0, a: false, b: false };
      return;
    }

    // Reset memory at each new slab.
    if (this.notice("slab", bout.slab)) {
      this.memory = [];
      this.planRow = [];
      this.planDoubt = [];
      this.plannedTurn = -1;
      this.plannedSlab = bout.slab;
      this.ruledOut.clear();
      this.chosenAdd = -1;
      this.forget();
      this.pad = { x: 0, y: 0, a: false, b: false };
    }

    // Observe glyphs as they are shown during `show` or `peek`.
    if ((bout.phase === "show" || bout.phase === "peek") && bout.shownGlyph >= 0 && this.notice("show", bout.showEvent)) {
      this.memory[bout.showIdx] = bout.shownGlyph;
    }

    // Observe the newly added glyph when either side finishes `add`.
    if (bout.phase === "pass" && bout.lastAdded >= 0 && this.notice("add", bout.addId)) {
      this.memory[bout.rowLen - 1] = bout.lastAdded;
    }

    // If we just peeked, rebuild our turn plan cleanly with lower doubt.
    if (bout.phase === "repeat" && bout.actor === side && this.notice("peeked", bout.peekLeft[side] ? 0 : 1) && !bout.peekLeft[side]) {
      this.buildPlan(true);
    }

    // Idle during non-interactive phases.
    if (bout.phase === "intro" || bout.phase === "show" || bout.phase === "peek" || bout.phase === "pass" || bout.phase === "resolve") {
      this.pad.x = 0;
      this.pad.y = 0;
      return;
    }

    // Watching the opponent's turn.
    if (bout.actor !== side) {
      this.pad.x = 0;
      this.pad.y = 0;
      this.watchOpponent();
      return;
    }

    // Our own turn: wait cleanly during `flaw` if we just made a wrong press.
    if (bout.phase === "flaw") {
      this.pad.x = 0;
      this.pad.y = 0;
      if (this.notice("myflaw", bout.flawId)) {
        if (this.ruledAt !== bout.progress) {
          this.ruledOut.clear();
          this.ruledAt = bout.progress;
        }
        this.ruledOut.add(bout.flawGlyph);
      }
      return;
    }

    // Prepare our recalled plan once at the start of our turn.
    const turnKey = bout.slab * 100 + bout.turn;
    if (this.plannedTurn !== turnKey) {
      this.plannedTurn = turnKey;
      this.chosenAdd = -1;
      this.ruledOut.clear();
      this.ruledAt = -1;
      this.buildPlan(false);
      // Decide whether to spend our once-per-match B peek before pressing.
      if (bout.peekLeft[side] && this.shouldPeek()) {
        this.after(this.reaction() * mix(1.35, 1.0, this.skill), () => {
          if (bout.phase === "repeat" && bout.actor === side && bout.peekLeft[side]) this.tap("b", 0.05);
        });
        this.moveAt = this.clock + 0.6;
        return;
      }
      this.moveAt = this.clock + this.reaction() * mix(1.35, 1.0, this.skill);
    }

    // If we survived an uncaught slip on this step, pick a revised candidate.
    if (bout.phase === "repeat" && this.ruledAt === bout.progress && this.ruledOut.has(this.planRow[bout.progress])) {
      this.planRow[bout.progress] = this.reviseGuess(bout.progress);
      this.moveAt = Math.max(this.moveAt, this.clock + this.reaction() * mix(1.25, 1.0, this.skill));
    }

    if (this.busy) return;
    this.driveCursor(dt);
  }

  /** Realistic memory failure probability for slot `i` given length, repeats and twin shapes. */
  private slotRisk(i: number, seq: readonly number[], refreshed: boolean) {
    const L = seq.length;
    const g = seq[i];
    // Primacy (slot 0) and recency (last slot) hold much better than the middle.
    const posFactor = i === 0 ? 0.35 : i === L - 1 ? 0.48 : i === 1 ? 0.72 : 1.18;
    // Cognitive load climbs sharply once the row exceeds 5 glyphs.
    const over = Math.max(0, L - 3);
    const load = (0.003 + over * 0.0095 + Math.max(0, L - 5) * 0.013) * posFactor;

    let mult = 1;
    // Immediate repeat ("was that two or three?")
    if (i > 0 && seq[i - 1] === g) mult *= 1.65;
    // Earlier repeat of this glyph in the row
    let priorCount = 0;
    let contextClash = false;
    for (let k = 0; k < i; k++) {
      if (seq[k] === g) priorCount++;
      // Same predecessor followed by a different glyph earlier in the sequence.
      if (i > 0 && k > 0 && seq[k - 1] === seq[i - 1] && seq[k] !== g) contextClash = true;
    }
    if (priorCount > 0) mult *= 1 + 0.35 * Math.min(2, priorCount);
    if (contextClash) mult *= 1.5;

    // Similar-shape interference (twin glyph adjacent or elsewhere in the row).
    const t = twin(g);
    const adjTwin = (i > 0 && seq[i - 1] === t) || (i + 1 < L && seq[i + 1] === t);
    const anyTwin = seq.some((v, idx) => idx !== i && v === t);
    if (adjTwin) mult *= 1.75;
    else if (anyTwin) mult *= 1.32;

    // Skill scales recall fidelity smoothly: big jump from Rookie to Rival, crisp edge to Captain.
    const s = sat(this.skill);
    const skillScale = mix(2.45, 0.48, 1 - (1 - s) ** 2.5);
    const peekScale = refreshed ? 0.3 : 1;
    return clamp(load * mult * skillScale * peekScale, 0.002, 0.72);
  }

  private buildPlan(refreshed: boolean) {
    const L = this.bout.rowLen;
    this.planRow = [];
    this.planDoubt = [];
    for (let i = 0; i < L; i++) {
      const truth = this.memory[i] ?? Math.floor(this.random() * rune.glyphs);
      const risk = this.slotRisk(i, this.memory, refreshed);
      this.planDoubt[i] = risk;
      if (this.chance(risk)) {
        this.planRow[i] = this.confuse(truth, i);
      } else {
        this.planRow[i] = truth;
      }
    }
  }

  /** Pick a plausible wrong glyph: usually its twin shape or a neighbour in the row. */
  private confuse(truth: number, i: number) {
    const roll = this.random();
    if (roll < 0.5) return twin(truth);
    if (roll < 0.82 && this.memory.length > 1) {
      const alt = this.memory[i + 1] ?? this.memory[i - 1];
      if (alt !== undefined && alt !== truth) return alt;
    }
    const offset = 1 + Math.floor(this.random() * (rune.glyphs - 1));
    return (truth + offset) % rune.glyphs;
  }

  /** After surviving a first slip uncaught, reconsider the slot excluding already-tried glyphs. */
  private reviseGuess(i: number) {
    const truth = this.memory[i];
    // Often realizes "oh! it was the other one!" — higher skill recovers more reliably.
    if (truth !== undefined && !this.ruledOut.has(truth) && this.knows(0.45, 0.9)) return truth;
    const candidates = [0, 1, 2, 3, 4, 5].filter((g) => !this.ruledOut.has(g));
    if (truth !== undefined && candidates.includes(twin(truth)) && this.chance(0.45)) return twin(truth);
    return candidates[Math.floor(this.random() * candidates.length)] ?? 0;
  }

  private shouldPeek() {
    const L = this.bout.rowLen;
    if (L < 5) return false;
    const maxDoubt = Math.max(0, ...this.planDoubt);
    const threshold = mix(0.32, 0.14, this.skill);
    // Higher skill uses peek smartly when the sequence gets genuinely risky or on crack 1.
    return (maxDoubt > threshold || (this.bout.cracks[this.side] > 0 && L >= 5)) && this.knows(0.25, 0.92);
  }

  /** Watch the opponent's presses and call B when their glyph mismatches our own memory. */
  private watchOpponent() {
    const { bout, side } = this;
    if (bout.callLocked) return;
    if (bout.phase === "flaw" && this.notice("flaw", bout.flawId)) {
      const idx = bout.progress;
      const seen = bout.flawGlyph;
      const expected = this.memory[idx];
      // Can only catch the slip if we actually remember that slot ourselves!
      const slipForget = this.slotRisk(idx, this.memory, false) * 0.85;
      const remembers = expected !== undefined && expected !== seen && !this.chance(slipForget);
      if (remembers && this.knows(0.35, 0.94)) {
        const delay = this.reaction() * mix(1.9, 1.05, this.skill);
        this.after(delay, () => {
          if (bout.phase === "flaw" && bout.actor !== side && !bout.callLocked) this.tap("b", 0.05);
        });
      }
      return;
    }
    // Rare false call when an impatient/low-skill rival misremembers a clean press.
    if (bout.phase === "repeat" && bout.pressId > 0 && this.notice("opp_ok", bout.pressId)) {
      const idx = Math.max(0, bout.progress - 1);
      const bluffRisk = mix(0.055, 0.005, this.skill) * (0.7 + 0.6 * this.temper.bold) * (bout.rowLen >= 5 ? 1.4 : 0.5);
      if (idx > 0 && this.chance(bluffRisk)) {
        const delay = this.reaction() * mix(1.6, 1.1, this.skill);
        this.after(delay, () => {
          if (bout.phase === "repeat" && bout.actor !== side && !bout.callLocked) this.tap("b", 0.05);
        });
      }
    }
  }

  /** Pick a glyph to append: clever rivals plant twin shapes, repeats, and context traps. */
  private pickAdd() {
    const seq = this.memory;
    const last = seq[seq.length - 1] ?? 0;
    const { bold, sly, patient } = this.temper;
    let best = 0,
      bestScore = -999;
    for (let g = 0; g < rune.glyphs; g++) {
      let w = this.random() * mix(2.4, 0.45, this.skill);
      // Twin right next to its sibling trips visual memory.
      if (g === twin(last)) w += (0.8 + 0.9 * sly) * this.skill;
      // Immediate repeat trips count tracking.
      if (g === last) w += (0.55 + 0.8 * bold) * this.skill;
      // Repeating an earlier glyph (especially with a different neighbour) creates interference.
      if (seq.includes(g)) w += (0.45 + 0.5 * sly) * this.skill;
      // Farther from the center start tile costs cursor steps under a tight clock.
      const dist = Math.abs(colOf(g) - 1) + rowOf(g);
      w += dist * 0.12 * this.skill;
      // Patient pirates slightly favour glyphs not yet overused when the row is already huge.
      if (seq.length >= 7 && !seq.includes(g)) w += 0.35 * patient;
      if (w > bestScore) {
        bestScore = w;
        best = g;
      }
    }
    return best;
  }

  /** Step the 3x2 cursor cleanly through the pad, then tap A once lined up. */
  private driveCursor(dt: number) {
    const { bout } = this;
    const target =
      bout.phase === "add"
        ? this.chosenAdd >= 0
          ? this.chosenAdd
          : (this.chosenAdd = this.pickAdd())
        : (this.planRow[bout.progress] ?? 0);

    if (this.pulseHold > 0) {
      this.pulseHold -= dt;
      if (this.pulseHold <= 0) {
        this.pad.x = 0;
        this.pad.y = 0;
      }
      return;
    }

    if (this.clock < this.moveAt) return;

    const dx = colOf(target) - colOf(bout.cursor);
    const dy = rowOf(target) - rowOf(bout.cursor);
    const hurry = bout.clock < 0.75;

    if (dx !== 0 || dy !== 0) {
      this.pad.x = Math.sign(dx);
      this.pad.y = Math.sign(dy);
      this.pulseHold = 0.04;
      const stepPause = mix(0.25, 0.125, this.skill) * (hurry ? 0.72 : 1) + this.random() * mix(0.08, 0.03, this.skill);
      this.moveAt = this.clock + stepPause;
      return;
    }

    // Cursor is on the target glyph: press A!
    this.pad.x = 0;
    this.pad.y = 0;
    this.tap("a", 0.05);
    const nextPause =
      bout.phase === "add"
        ? 0.25
        : mix(0.36, 0.17, this.skill) * (hurry ? 0.7 : 1) + this.random() * mix(0.14, 0.045, this.skill);
    this.moveAt = this.clock + nextPause;
  }
}
