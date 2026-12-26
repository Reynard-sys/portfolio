import { Bout, BoutOptions, Side, clamp, mix, other, sat } from "../core/bout";
import { Mind } from "../core/mind";

/** World units: centre is 400, deck floor is 430 in the scene. Heights are up from the planks. */
export const deck = {
  mid: 400,
  /** Fighters stand back to back, facing outward toward their incoming stream. */
  stance: [306, 494] as readonly [number, number],
  /** Off-screen entry X, wide enough that objects never pop in on landscape phones. */
  entry: [-130, 930] as readonly [number, number],
  /** Distance ahead of a fighter where objects enter normal view. */
  sight: 330,
  laneH: { high: 152, low: 56 } as const,
  hearts: 6,
  clock: 48,
  /** Quick cut reach and sweet spot (ahead of fighter). */
  reach: 126,
  heavyReach: 215,
  bodyHit: 12,
  /** Timing windows in seconds. Clean cuts recover quickly; whiffs and heavies leave an opening. */
  wind: { min: 0.025, hold: 0.11 },
  cut: { live: 0.085, restHit: 0.065, restMiss: 0.24 },
  heavy: { arm: 0.24, max: 0.82, live: 0.115, rest: 0.54 },
  hurt: { hit: 0.34, keg: 0.48 },
  /** Flight time for sliced halves arcing across the sky to the rival's entry edge. */
  volleyTime: 0.52,
} as const;

export type Lane = "high" | "low";
export type ObjKind = "ball" | "barrel" | "crate" | "fish" | "keg";
export type Act = "idle" | "wind" | "charge" | "cut" | "heavy" | "rest" | "hurt" | "down" | "win";

export type Flying = {
  id: number;
  side: Side;
  kind: ObjKind;
  lane: Lane;
  /** Fish visual variant (0 silver, 1 big blue, 2 gold). */
  variant: number;
  x: number;
  speed: number;
  /** True when sent across by the rival's perfect cut or heavy cleave. */
  sent: boolean;
  /** How many times this half has been countered back and forth. */
  bounces: number;
  /** True once a lit keg safely clears the fighter without being cut. */
  passed: boolean;
  alive: boolean;
};

/** Visual + simulation record of sliced halves arcing across the storm sky to the rival. */
export type Volley = {
  id: number;
  from: Side;
  to: Side;
  kind: ObjKind;
  variant: number;
  lane: Lane;
  bounces: number;
  t: number;
  duration: number;
  startX: number;
  startH: number;
};

export class Slicer {
  readonly x: number;
  /** Side 0 faces left (-1) toward incoming left stream; Side 1 faces right (+1). */
  readonly face: 1 | -1;
  act: Act = "idle";
  t = 0;
  id = 0;
  lane: Lane = "high";
  button: "a" | "b" = "a";
  hearts: number = deck.hearts;
  hold = 0;
  /** How many objects the current swing has cleaved. */
  cleaved = 0;
  /** Whether the current heavy swing already triggered its cleave volley. */
  cleaveSent = false;
  /** Whether the heavy charge has passed the arm threshold and glinted. */
  armed = false;
  perfects = 0;
  streak = 0;

  constructor(readonly side: Side) {
    this.x = deck.stance[side];
    this.face = side ? 1 : -1;
  }
  get free() {
    return this.act === "idle";
  }
}

type PendingWave = {
  delay: number;
  kind: ObjKind;
  lane: Lane;
  variant: number;
  speedMult: number;
};

const kindSpeed: Record<ObjKind, number> = {
  ball: 1.2,
  fish: 1.14,
  crate: 1.0,
  barrel: 0.92,
  keg: 0.96,
};

const cuttableKinds: ObjKind[] = ["ball", "barrel", "crate", "fish"];

export class Slice extends Bout {
  men: [Slicer, Slicer] = [new Slicer(0), new Slicer(1)];
  items: Flying[] = [];
  volleys: Volley[] = [];
  clock: number = deck.clock;
  sudden = false;
  /** 0 at start, rises to 1 by 38 s and beyond in sudden gale. */
  heat = 0;
  private nextId = 1;
  private waveIndex = 0;
  private nextWaveIn = 0.55;
  /** Private stream scheduler queue: never exposed to the Mind. */
  private pending: PendingWave[] = [];

  constructor(options: BoutOptions) {
    super(options);
  }

  /** Distance in front of the fighter. Positive = approaching, <= 0 = past them. */
  ahead(f: Slicer, x: number) {
    return (x - f.x) * f.face;
  }
  /** Base stream speed in world units/sec, rising cleanly with storm heat. */
  get baseSpeed() {
    return mix(252, 465, sat(this.heat)) + (this.sudden ? 42 : 0);
  }
  /** Sweet-spot outer bound scales gently with speed so the timing window stays fair. */
  perfectSpan(side: Side, speed: number) {
    const edgeBonus = 1 + 0.09 * this.edge[side];
    return Math.max(48, speed * 0.125) * edgeBonus;
  }
  reachOf(side: Side, heavy: boolean) {
    const base = heavy ? deck.heavyReach : deck.reach;
    return base * (1 + 0.06 * this.edge[side]);
  }

  private set(f: Slicer, act: Act, hold = 0) {
    f.act = act;
    f.t = 0;
    f.id++;
    f.hold = hold;
    f.cleaved = 0;
    f.cleaveSent = false;
    f.armed = false;
  }

  protected tick(dt: number) {
    if (!this.live || this.verdict) return;

    this.heat = sat(this.time / 44);
    if (!this.sudden) {
      this.clock = Math.max(0, this.clock - dt);
      if (this.clock <= 0) {
        const [a, b] = this.men;
        if (a.hearts !== b.hearts) {
          const winner: Side = a.hearts > b.hearts ? 0 : 1;
          this.finish(winner, `${this.men[0].hearts}–${this.men[1].hearts} on time`, true);
          return;
        }
        this.sudden = true;
        a.hearts = b.hearts = 1;
        this.syncScore();
        this.cue("sudden", { x: deck.mid, y: 180 });
      }
    }

    this.scheduleWaves(dt);
    for (const f of this.men) this.stepFighter(f, dt);
    this.stepVolleys(dt);
    this.stepItems(dt);
    this.checkEnd();
  }

  private scheduleWaves(dt: number) {
    // Emit queued sub-items of the active pattern first.
    if (this.pending.length > 0) {
      this.pending[0].delay -= dt;
      while (this.pending.length > 0 && this.pending[0].delay <= 0) {
        const w = this.pending.shift()!;
        this.spawnMirrored(w.kind, w.lane, w.variant, w.speedMult);
      }
      return;
    }
    if ((this.nextWaveIn -= dt) > 0) return;
    this.queueNextWave();
  }

  private pickCuttable(): ObjKind {
    return cuttableKinds[Math.floor(this.random() * cuttableKinds.length)];
  }
  private pickLane(): Lane {
    return this.random() < 0.5 ? "high" : "low";
  }
  private flipLane(l: Lane): Lane {
    return l === "high" ? "low" : "high";
  }

  /** Builds varied, fair storm waves that teach every verb and escalate steadily. */
  private queueNextWave() {
    const h = this.heat,
      w = this.waveIndex++;
    const variant = () => Math.floor(this.random() * 3);

    // Opening 4 waves: teach high, low, lit keg, and quick switch cleanly.
    if (w === 0) {
      this.pending.push({ delay: 0, kind: "barrel", lane: "high", variant: 0, speedMult: 0.92 });
      this.nextWaveIn = 1.28;
      return;
    }
    if (w === 1) {
      this.pending.push({ delay: 0, kind: "crate", lane: "low", variant: 0, speedMult: 0.94 });
      this.nextWaveIn = 1.22;
      return;
    }
    if (w === 2) {
      this.pending.push({ delay: 0, kind: "keg", lane: this.pickLane(), variant: 0, speedMult: 0.95 });
      this.nextWaveIn = 1.18;
      return;
    }
    if (w === 3) {
      const l = this.pickLane();
      this.pending.push({ delay: 0, kind: "ball", lane: l, variant: 0, speedMult: 0.98 });
      this.nextWaveIn = 1.12;
      return;
    }

    const cadence = this.sudden ? 0.34 : mix(1.22, 0.42, h);
    const roll = this.random();
    const firstLane = this.pickLane();

    // Pattern weights shift with heat: calm singles early, intense clusters/doubles/traps late.
    const pKeg = mix(0.16, 0.10, h);
    const pKegBait = mix(0.08, 0.17, h);
    const pKegTrap = mix(0.04, 0.15, h);
    const pCluster = mix(0.06, 0.24, h);
    const pDouble = mix(0.10, 0.25, h);

    if (roll < pKeg) {
      this.pending.push({ delay: 0, kind: "keg", lane: firstLane, variant: 0, speedMult: 1 });
      this.nextWaveIn = cadence * 0.78;
    } else if (roll < pKeg + pKegBait) {
      // Lit keg followed shortly by a real target: punishes panic swings.
      const gap = mix(0.46, 0.34, h);
      this.pending.push(
        { delay: 0, kind: "keg", lane: firstLane, variant: 0, speedMult: 1 },
        { delay: gap, kind: this.pickCuttable(), lane: this.random() < 0.65 ? this.flipLane(firstLane) : firstLane, variant: variant(), speedMult: 1.02 },
      );
      this.nextWaveIn = cadence * 0.92;
    } else if (roll < pKeg + pKegBait + pKegTrap) {
      // Cuttable object with a lit keg trailing close behind: punishes blind heavy sweeps!
      const gap = mix(0.32, 0.24, h);
      this.pending.push(
        { delay: 0, kind: this.pickCuttable(), lane: firstLane, variant: variant(), speedMult: 1.04 },
        { delay: gap, kind: "keg", lane: this.flipLane(firstLane), variant: 0, speedMult: 0.96 },
      );
      this.nextWaveIn = cadence * 0.95;
    } else if (roll < pKeg + pKegBait + pKegTrap + pCluster) {
      // Tight cluster across heights, followed by a clean breather: rewards Held Heavy Cut!
      const count = h > 0.45 && this.random() < 0.45 ? 3 : 2;
      const tight = mix(0.13, 0.095, h);
      let lane = firstLane;
      for (let i = 0; i < count; i++) {
        this.pending.push({
          delay: i === 0 ? 0 : tight,
          kind: this.pickCuttable(),
          lane,
          variant: variant(),
          speedMult: 1,
        });
        lane = this.flipLane(lane);
      }
      // Breather after a cluster so a heavy cut's recovery gap is safe if timed well.
      this.nextWaveIn = Math.max(0.68, cadence * 1.15);
    } else if (roll < pKeg + pKegBait + pKegTrap + pCluster + pDouble) {
      // High-low or low-high rhythm pair.
      const gap = mix(0.35, 0.23, h);
      this.pending.push(
        { delay: 0, kind: this.pickCuttable(), lane: firstLane, variant: variant(), speedMult: 1 },
        { delay: gap, kind: this.pickCuttable(), lane: this.flipLane(firstLane), variant: variant(), speedMult: 1.02 },
      );
      this.nextWaveIn = cadence * 0.95;
    } else {
      // Clean single object.
      this.pending.push({ delay: 0, kind: this.pickCuttable(), lane: firstLane, variant: variant(), speedMult: 1 });
      this.nextWaveIn = cadence * (0.85 + this.random() * 0.25);
    }
  }

  private spawnMirrored(kind: ObjKind, lane: Lane, variant: number, speedMult: number) {
    const speed = this.baseSpeed * kindSpeed[kind] * speedMult;
    for (const side of [0, 1] as const) {
      this.items.push({
        id: this.nextId++,
        side,
        kind,
        lane,
        variant,
        x: deck.entry[side],
        speed,
        sent: false,
        bounces: 0,
        passed: false,
        alive: true,
      });
    }
    this.cue("launch", { y: deck.laneH[lane], text: kind });
  }

  private stepFighter(f: Slicer, dt: number) {
    const pad = this.pads[f.side];
    f.t += dt;

    if (f.act === "idle") {
      const wantA = this.waiting(f.side, "a", 0.09);
      const wantB = this.waiting(f.side, "b", 0.09);
      if (wantA || wantB) {
        const btn: "a" | "b" = wantA ? "a" : "b";
        this.pressed(f.side, btn, 0.09);
        f.button = btn;
        f.lane = btn === "a" ? "high" : "low";
        this.set(f, "wind");
        return;
      }
    } else if (f.act === "wind") {
      const held = pad[f.button];
      // Early release fires an immediate, snappy quick cut!
      if (!held && f.t >= deck.wind.min) {
        this.beginQuickCut(f);
        return;
      }
      // Still held past hold threshold: draw back into heavy charge without a hitbox yet.
      if (held && f.t >= deck.wind.hold) {
        this.set(f, "charge");
        f.t = deck.wind.hold;
        this.cue("charge", { side: f.side, x: f.x, y: deck.laneH[f.lane] });
        return;
      }
      // Safety: if somehow released before wind.min, fire right at wind.min.
      if (!held && f.t >= deck.wind.hold) {
        this.beginQuickCut(f);
      }
    } else if (f.act === "charge") {
      const held = pad[f.button];
      if (!f.armed && f.t >= deck.heavy.arm) {
        f.armed = true;
        this.cue("armed", { side: f.side, x: f.x, y: 120 });
      }
      if (!held) {
        if (f.t >= deck.heavy.arm) this.beginHeavyCut(f);
        else this.beginQuickCut(f);
        return;
      }
      if (f.t >= deck.heavy.max) {
        this.beginHeavyCut(f);
        return;
      }
    } else if (f.act === "cut") {
      this.sweep(f, false);
      if (f.t >= deck.cut.live) {
        this.set(f, "rest", f.cleaved > 0 ? deck.cut.restHit : deck.cut.restMiss);
      }
    } else if (f.act === "heavy") {
      this.sweep(f, true);
      if (f.t >= deck.heavy.live) {
        this.set(f, "rest", deck.heavy.rest);
      }
    } else if (f.act === "rest") {
      if (f.t >= f.hold) this.set(f, "idle");
    } else if (f.act === "hurt") {
      if (f.t >= f.hold) this.set(f, "idle");
    }
  }

  private beginQuickCut(f: Slicer) {
    this.set(f, "cut");
    this.cue("swing", { side: f.side, x: f.x, y: deck.laneH[f.lane], text: f.lane });
    this.sweep(f, false);
  }

  private beginHeavyCut(f: Slicer) {
    this.set(f, "heavy");
    this.cue("heave", { side: f.side, x: f.x, y: 104 });
    this.sweep(f, true);
  }

  /** Tests active blade against approaching objects on this fighter's side. */
  private sweep(f: Slicer, heavy: boolean) {
    const reach = this.reachOf(f.side, heavy);
    // Process closest object first so a front keg or sweet-spot hit resolves crisply.
    const near = this.items
      .filter((it) => it.alive && !it.passed && it.side === f.side)
      .sort((p, q) => this.ahead(f, p.x) - this.ahead(f, q.x));

    for (const it of near) {
      const d = this.ahead(f, it.x);
      if (d < 2 || d > reach) continue;
      if (!heavy && it.lane !== f.lane) continue;

      // Lit keg cut -> immediate explosion!
      if (it.kind === "keg") {
        it.alive = false;
        this.damage(f, "keg", it.x, deck.laneH[it.lane]);
        return;
      }

      // Clean slice!
      it.alive = false;
      f.cleaved++;
      const perf = !heavy && d <= this.perfectSpan(f.side, it.speed);
      const h = deck.laneH[it.lane];

      if (perf) {
        f.perfects++;
        f.streak++;
        this.stop(0.035);
        this.sendVolley(f, it);
        this.cue(it.sent ? "counter" : "perfect", {
          side: f.side,
          x: it.x,
          y: h,
          power: sat(0.45 + 0.15 * f.streak),
          text: `${it.kind}:${it.variant}`,
        });
      } else if (heavy) {
        f.streak++;
        if (f.cleaved >= 2 && !f.cleaveSent) {
          f.cleaveSent = true;
          f.perfects++;
          this.stop(0.055);
          this.sendVolley(f, it);
          this.cue("cleave", {
            side: f.side,
            x: it.x,
            y: h,
            power: 0.95,
            text: `${it.kind}:${it.variant}`,
          });
        } else {
          this.stop(0.025);
          this.cue("heavyCut", {
            side: f.side,
            x: it.x,
            y: h,
            power: 0.75,
            text: `${it.kind}:${it.variant}`,
          });
        }
      } else {
        this.stop(0.015);
        this.cue("cut", {
          side: f.side,
          x: it.x,
          y: h,
          power: 0.45,
          text: `${it.kind}:${it.variant}`,
        });
      }
    }
  }

  private sendVolley(from: Slicer, it: Flying) {
    this.volleys.push({
      id: this.nextId++,
      from: from.side,
      to: other(from.side),
      kind: it.kind,
      variant: it.variant,
      lane: it.lane,
      bounces: it.bounces + 1,
      t: 0,
      duration: deck.volleyTime,
      startX: it.x,
      startH: deck.laneH[it.lane],
    });
  }

  private stepVolleys(dt: number) {
    if (!this.volleys.length) return;
    let dead = false;
    for (const v of this.volleys) {
      v.t += dt;
      if (v.t < v.duration) continue;
      this.spawnSentHalf(v);
      dead = true;
    }
    if (dead) this.volleys = this.volleys.filter((v) => v.t < v.duration);
  }

  /** Converts an arrived sky-arc into an extra incoming object for the rival, avoiding impossible keg overlaps. */
  private spawnSentHalf(v: Volley) {
    const foe = this.men[v.to];
    const speed = this.baseSpeed * Math.max(1.06, kindSpeed[v.kind]) * 1.13;
    const spawnDist = deck.sight - 8;
    const x = foe.x + foe.face * spawnDist;

    // Never drop a sent half directly on top of a lit keg in the same lane.
    let lane = v.lane;
    const hasKegNear = (checkLane: Lane) =>
      this.items.some(
        (it) => it.alive && !it.passed && it.side === v.to && it.kind === "keg" && it.lane === checkLane && Math.abs(this.ahead(foe, it.x) - spawnDist) < 115,
      );
    if (hasKegNear(lane)) lane = this.flipLane(lane);

    // Slight spacing nudge if another item is at the exact same spot & lane.
    let extraDist = 0;
    if (
      this.items.some(
        (it) => it.alive && !it.passed && it.side === v.to && it.lane === lane && Math.abs(this.ahead(foe, it.x) - spawnDist) < 42,
      )
    ) {
      extraDist = 52;
    }

    this.items.push({
      id: this.nextId++,
      side: v.to,
      kind: v.kind,
      lane,
      variant: v.variant,
      x: x + foe.face * extraDist,
      speed,
      sent: true,
      bounces: v.bounces,
      passed: false,
      alive: true,
    });
    this.cue("sentArrive", { side: v.to, x: x + foe.face * extraDist, y: deck.laneH[lane] });
  }

  private stepItems(dt: number) {
    let dead = false;
    for (const it of this.items) {
      if (!it.alive) {
        dead = true;
        continue;
      }
      const f = this.men[it.side];
      // Moves toward the fighter (-f.face).
      it.x -= f.face * it.speed * dt;
      const d = this.ahead(f, it.x);

      if (it.passed) {
        // Safely passed kegs disappear behind the fighter before reaching centre.
        if (d < -62) {
          it.alive = false;
          dead = true;
        }
        continue;
      }

      if (d <= deck.bodyHit) {
        if (it.kind === "keg") {
          it.passed = true;
          this.cue("pass", { side: f.side, x: f.x, y: deck.laneH[it.lane] });
        } else if (f.act === "hurt") {
          // Brief recovery grace prevents one mistake from cascading into two or three hearts at once.
          it.alive = false;
          dead = true;
          this.cue("deflect", { side: f.side, x: f.x + f.face * 18, y: deck.laneH[it.lane], text: `${it.kind}:${it.variant}` });
        } else {
          it.alive = false;
          dead = true;
          this.damage(f, "hit", f.x + f.face * 14, deck.laneH[it.lane]);
        }
      }
    }
    if (dead) this.items = this.items.filter((it) => it.alive);
  }

  private damage(f: Slicer, how: "hit" | "keg", x: number, h: number) {
    f.hearts = Math.max(0, f.hearts - 1);
    f.streak = 0;
    this.syncScore();
    const fatal = f.hearts <= 0;
    this.set(f, fatal ? "down" : "hurt", how === "keg" ? deck.hurt.keg : deck.hurt.hit);
    this.stop(fatal ? 0.18 : how === "keg" ? 0.11 : 0.075);
    this.cue(how === "keg" ? "boom" : "hurt", {
      side: f.side,
      x,
      y: h,
      power: fatal ? 1 : how === "keg" ? 0.85 : 0.55,
      text: how,
    });
  }

  private syncScore() {
    this.score = [deck.hearts - this.men[1].hearts, deck.hearts - this.men[0].hearts];
  }

  private checkEnd() {
    if (this.verdict) return;
    const [a, b] = this.men;
    if (a.hearts > 0 && b.hearts > 0) return;
    if (a.hearts <= 0 && b.hearts <= 0) {
      // Exact same-tick double KO: tie-break by perfect cuts, else fair coin flip.
      const winner: Side = a.perfects !== b.perfects ? (a.perfects > b.perfects ? 0 : 1) : this.random() < 0.5 ? 0 : 1;
      this.finish(winner, "photo finish");
      return;
    }
    const winner: Side = a.hearts > 0 ? 0 : 1;
    const left = this.men[winner].hearts;
    this.finish(winner, left === 1 ? "last heart standing" : `${left} hearts left`);
  }

  private finish(winner: Side, reason: string, byTime = false) {
    const loser = other(winner);
    this.set(this.men[winner], "win");
    if (!byTime) this.set(this.men[loser], "down");
    else this.set(this.men[loser], "hurt", 2);
    this.cue("finish", { side: winner, x: this.men[winner].x, y: 120, power: 1, text: byTime ? "TIME" : "" });
    this.end(winner, reason);
  }
}

type Plan = {
  id: number;
  kind: "cut" | "heavy" | "ignore";
  btn: "a" | "b";
  /** Distance ahead of fighter when the hand begins acting (or releases heavy). */
  at: number;
  /** For heavy cuts, distance ahead when charging begins. */
  chargeAt: number;
  charging: boolean;
  done: boolean;
};

/**
 * Honest rival for Cannon Slice.
 * Only notices objects once they enter visible range (ahead <= deck.sight),
 * waits at least a full human reaction() before forming a plan, never reads hidden state,
 * and triggers off live visible distance so hit-stop never skews timing.
 */
export class SliceMind extends Mind<Slice> {
  private seen = new Set<number>();
  private plans = new Map<number, Plan>();
  private heavyLockId = 0;

  private get me() {
    return this.bout.men[this.side];
  }

  protected plan() {
    const { bout, me } = this;
    if (!bout.live || bout.verdict) {
      this.forget();
      this.plans.clear();
      this.pad = { x: 0, y: 0, a: false, b: false };
      return;
    }

    // 1. Notice newly visible objects on our side and react after a full human reaction().
    const visible = bout.items
      .filter((it) => it.alive && !it.passed && it.side === this.side)
      .map((it) => ({ it, d: bout.ahead(me, it.x) }))
      .filter(({ d }) => d > deck.bodyHit && d <= deck.sight)
      .sort((p, q) => p.d - q.d);

    for (const { it } of visible) {
      if (this.seen.has(it.id)) continue;
      this.seen.add(it.id);
      const id = it.id;
      const wait = this.reaction();
      this.after(wait, () => {
        if (bout.verdict) return;
        const live = bout.items.find((o) => o.id === id && o.alive && !o.passed);
        if (!live) return;
        this.decide(live);
      });
    }

    // 2. Act on formed plans by watching live visible distance (immune to hit-stop).
    let activeHeavy: Plan | null = null;
    for (const p of this.plans.values()) {
      if (p.kind === "heavy" && !p.done && p.charging) activeHeavy = p;
    }

    for (const { it, d } of visible) {
      const p = this.plans.get(it.id);
      if (!p || p.done || p.kind === "ignore") continue;

      if (p.kind === "heavy") {
        if (!p.charging && d <= p.chargeAt && me.free) {
          p.charging = true;
          this.heavyLockId = p.id;
          this.pad[p.btn] = true;
        } else if (p.charging && (d <= p.at || (me.act === "charge" && me.armed && d <= deck.heavyReach - 18 && d <= p.at + 18))) {
          p.done = true;
          this.pad[p.btn] = false;
          this.heavyLockId = 0;
        }
        break;
      }

      // Do not interrupt an active heavy charge with a quick tap.
      if (activeHeavy) continue;

      if (d <= p.at) {
        if (me.free) {
          p.done = true;
          this.tap(p.btn, 0.04);
          break;
        }
        // If still recovering when the object is almost on top of us, buffer the press late.
        if (me.act === "rest" && me.t > me.hold - 0.08) {
          p.done = true;
          this.tap(p.btn, 0.04);
          break;
        }
      }
    }

    // Safety release if the heavy target disappeared while charging.
    if (this.heavyLockId) {
      const stillThere = bout.items.some((o) => o.id === this.heavyLockId && o.alive && !o.passed);
      if (!stillThere) {
        this.pad.a = false;
        this.pad.b = false;
        this.heavyLockId = 0;
      }
    }

    // Prune dead items.
    if (this.seen.size > 48) {
      const liveIds = new Set(bout.items.map((o) => o.id));
      for (const id of this.seen) if (!liveIds.has(id)) this.seen.delete(id);
      for (const id of this.plans.keys()) if (!liveIds.has(id)) this.plans.delete(id);
    }
  }

  /** Choose how to answer one visible object once reaction() has elapsed. */
  private decide(target: Flying) {
    const { bout, me } = this;
    const dNow = bout.ahead(me, target.x);
    if (dNow <= deck.bodyHit) return;

    // --- Lit keg: should be let pass; lower-skill pirates occasionally flinch and cut it!
    if (target.kind === "keg") {
      const panic = mix(0.18, 0.006, this.skill) * mix(0.8, 1.2, this.temper.bold) * (0.35 + 1.1 * bout.heat);
      if (this.chance(panic)) {
        this.plans.set(target.id, {
          id: target.id,
          kind: "cut",
          btn: target.lane === "high" ? "a" : "b",
          at: clamp(78 + (this.random() - 0.5) * 35, 34, 114),
          chargeAt: 0,
          charging: false,
          done: false,
        });
      } else {
        this.plans.set(target.id, { id: target.id, kind: "ignore", btn: "a", at: 0, chargeAt: 0, charging: false, done: true });
      }
      return;
    }

    // --- Check visible followers on our side for a Held Heavy Cut cluster opportunity.
    const followers = bout.items
      .filter((o) => o.alive && !o.passed && o.side === this.side && o.id !== target.id)
      .map((o) => ({ o, d: bout.ahead(me, o.x) }))
      .filter(({ d }) => d > dNow && d <= deck.sight + 20)
      .sort((p, q) => p.d - q.d);

    const next = followers[0];
    const gapToNext = next ? (next.d - dNow) / target.speed : 9;
    const kegInSweep = followers.some(({ o, d }) => o.kind === "keg" && d - dNow < deck.heavyReach - 15);
    const closeAfter = followers.some(({ o, d }) => o.kind !== "keg" && d - dNow > deck.heavyReach - 22 && (d - dNow) / o.speed < 0.62);
    const chargeNeedDist = target.speed * (deck.heavy.arm + 0.05);
    const canHeavy =
      next &&
      next.o.kind !== "keg" &&
      gapToNext < 0.22 &&
      dNow > 62 + chargeNeedDist &&
      !kegInSweep &&
      !closeAfter &&
      !this.heavyLockId;

    if (canHeavy && this.knows(0.12, 0.88)) {
      const releaseAt = clamp(58 + (this.random() - 0.5) * 18, 34, 84);
      this.plans.set(target.id, {
        id: target.id,
        kind: "heavy",
        btn: target.lane === "high" ? "a" : "b",
        at: releaseAt,
        chargeAt: releaseAt + chargeNeedDist,
        charging: false,
        done: false,
      });
      // Mark the clustered follower as covered by this heavy sweep.
      this.plans.set(next.o.id, { id: next.o.id, kind: "ignore", btn: "a", at: 0, chargeAt: 0, charging: false, done: true });
      return;
    }

    // --- Quick cut: lane read + timing accuracy (early/safe vs late/perfect + human scatter).
    const pressure = 0.25 + 1.35 * bout.heat + (target.sent ? 0.55 : 0);
    const slip = mix(0.095, 0.004, this.skill) * pressure;
    const lane = this.chance(slip) ? (target.lane === "high" ? "low" : "high") : target.lane;
    const btn: "a" | "b" = lane === "high" ? "a" : "b";

    // Skilled and bold pirates wait deeper to nail the Perfect sweet spot and send halves across.
    const wantPerfect = this.chance(mix(0.14, 0.84, this.skill) * mix(0.82, 1.18, this.temper.bold));
    const perfSpan = bout.perfectSpan(this.side, target.speed);
    // Quick cut fires on tap release (0.04s after press), so lead by 0.04 * speed.
    const lead = target.speed * 0.04;
    const ideal = wantPerfect ? Math.max(26, perfSpan * 0.65) : Math.min(104, perfSpan + 32);
    // Human timing jitter grows sharply with storm heat and rival-sent pressure.
    const spreadSec = mix(0.125, 0.03, this.skill) * (0.42 + 1.25 * bout.heat) * (target.sent ? 1.25 : 1);
    const jitter = (this.random() + this.random() - 1) * spreadSec * target.speed;
    // Note: if jitter pushes trigger distance too early (> reach + lead) or too late (< bodyHit), it honestly whiffs!
    const at = ideal + lead + jitter;

    this.plans.set(target.id, {
      id: target.id,
      kind: "cut",
      btn,
      at,
      chargeAt: 0,
      charging: false,
      done: false,
    });
  }
}
