import { Bout, BoutOptions, Side, clamp, mix, other } from "../core/bout";
import { Mind } from "../core/mind";

export type Dish = "meat" | "fishplate" | "cake" | "pancakes" | "lobster" | "ham" | "goldmeat" | "chili" | "bombplate";
/** `value` is bites, `haul` is how long the hand is exposed while dragging it home. */
export const menu: Record<Dish, { value: number; haul: number }> = {
  cake: { value: 1, haul: 0.15 },
  fishplate: { value: 2, haul: 0.18 },
  meat: { value: 2, haul: 0.18 },
  pancakes: { value: 3, haul: 0.27 },
  lobster: { value: 3, haul: 0.3 },
  ham: { value: 4, haul: 0.44 },
  goldmeat: { value: 5, haul: 0.52 },
  chili: { value: 3, haul: 0.15 },
  bombplate: { value: 0, haul: 0.15 },
};
export const table = {
  goal: 20,
  clock: 50,
  /** Below this the kitchen sends second helpings: every bite counts twice. */
  rush: 14,
  /** With the shortest haul a hand is in the open for 410 ms, so every grab can be slapped on sight. */
  reach: 0.26,
  slap: { wind: 0.06, live: 0.12, whiff: 0.6, settle: 0.1 },
  stun: 0.85,
  bang: 0.55,
  /** Pulling an empty hand back. */
  back: 0.15,
  bite: 0.34,
  split: 0.05,
  burn: { chili: 1.75, bombplate: 1.35 },
  scorch: 3,
  flight: 0.62,
  /** However often it is batted, a bomb takes this long to arrive. */
  quickest: 0.42,
} as const;

export type Act = "ready" | "reach" | "haul" | "slap" | "whiff" | "clap" | "back" | "bang" | "stun" | "burn";
export class Eater {
  act: Act = "ready";
  t = 0;
  id = 0;
  hold = 0;
  belly = 0;
  /** What is in the mouth, how many bites are left, and the time to the next one. */
  mouth: Dish | null = null;
  bites = 0;
  chew = 0;
  plates: Dish[] = [];
  struck = false;
  constructor(readonly side: Side) {}
  get out() {
    return this.act === "reach" || this.act === "haul";
  }
  get free() {
    return this.act === "ready";
  }
}

export class Feast extends Bout {
  men: [Eater, Eater] = [new Eater(0), new Eater(1)];
  phase: "serve" | "lid" | "open" | "taken" | "fly" = "serve";
  t = 0;
  /** Counts servings, so a watcher can tell two dishes apart. */
  serving = 0;
  clock: number = table.clock;
  sudden = false;
  holder: Side | null = null;
  /** What anyone at the table can see right now. Null while the lid is down. */
  seen: Dish | null = null;
  /** 0 shut, 1 off. Partial while the cook teases. */
  lid = 0;
  peekId = 0;
  /** The batted bomb: who it is flying at and how far along it is. */
  flyTo: Side = 0;
  flight = 0;
  flyFor: number = table.flight;
  bats = 0;
  /** Hidden from both players until the lid moves. Minds must not read these. */
  private under: Dish = "meat";
  private liftAt = 1;
  private peeks: number[] = [];
  private stay = 2;
  private lastDish: Dish = "meat";
  private saved = false;
  private extra = 0;
  constructor(options: BoutOptions) {
    super(options);
    this.serve();
  }
  get rush() {
    return this.clock <= table.rush;
  }
  /** 0 at the start, 1 when second helpings begin. */
  get heat() {
    return clamp((table.clock - this.clock) / (table.clock - table.rush), 0, 1);
  }

  private set(e: Eater, act: Act, hold = 0) {
    e.act = act;
    e.t = 0;
    e.id++;
    e.hold = hold;
    e.struck = false;
  }
  private serve() {
    this.phase = "serve";
    this.t = 0;
    this.serving++;
    this.holder = null;
    this.seen = null;
    this.saved = false;
    this.lid = 0;
    const n = this.serving,
      heat = this.heat;
    const bag: [Dish, number][] = [
      ["cake", 1], ["meat", 1.6], ["fishplate", 1.3], ["pancakes", 1.5], ["lobster", 1.4],
      ["ham", 1.1 + heat], ["goldmeat", n < 4 ? 0 : 0.5 + heat], ["chili", n < 3 ? 0 : 0.9], ["bombplate", n < 3 ? 0 : 1.3 + heat],
    ];
    const pool = bag.filter(([d]) => d !== this.lastDish);
    let roll = this.random() * pool.reduce((sum, [, w]) => sum + w, 0);
    this.under = pool.find(([, w]) => (roll -= w) <= 0)?.[0] ?? "meat";
    this.lastDish = this.under;
    this.liftAt = mix(0.75, 0.45, heat) + this.random() * mix(1.3, 0.95, heat);
    this.peeks = [];
    if (n > 2 && this.random() < mix(0.4, 0.6, heat)) {
      this.peeks.push(0.35 + this.random() * 0.4);
      this.liftAt = this.peeks[0] + 0.75 + this.random() * 0.8;
    }
    this.stay = mix(2.4, 1.9, heat);
    this.cue("serve", { x: 0 });
  }

  protected tick(dt: number) {
    if (!this.live || this.verdict) {
      for (const e of this.men) e.t += dt;
      return;
    }
    this.t += dt;
    if (!this.sudden) {
      const before = this.rush;
      this.clock = Math.max(0, this.clock - dt);
      if (this.rush && !before) this.cue("rush");
      if (this.clock <= 0) this.bell();
      if (this.verdict) return;
    } else if ((this.extra += dt) > 14) return this.finish(this.random() < 0.5 ? 0 : 1, "on the cook's word");
    this.kitchen(dt);
    // Alternate who is resolved first so neither seat gets the tie.
    const first = (this.serving % 2) as Side;
    for (const side of [first, other(first)]) this.eater(this.men[side], dt);
    this.clash();
  }
  private bell() {
    const [a, b] = this.men;
    if (a.belly !== b.belly) return this.finish(a.belly > b.belly ? 0 : 1, "at the bell");
    this.sudden = true;
    this.cue("sudden");
  }

  private kitchen(dt: number) {
    if (this.phase === "serve") {
      if (this.t > 0.38) {
        this.phase = "lid";
        this.t = 0;
        this.cue("land");
      }
    } else if (this.phase === "lid") {
      const at = this.peeks.find((p) => this.t >= p && this.t < p + 0.42);
      const peeking = at !== undefined;
      if (peeking && this.seen === null) {
        this.seen = this.under;
        this.peekId++;
        this.cue("peek");
      }
      if (!peeking) this.seen = null;
      this.lid = peeking ? 0.42 : 0;
      if (this.t >= this.liftAt) {
        this.phase = "open";
        this.t = 0;
        this.lid = 1;
        this.seen = this.under;
        this.cue("open", { text: this.under });
      }
    } else if (this.phase === "open") {
      if (this.holder === null && this.t > this.stay) {
        this.phase = "taken";
        this.t = 0;
        this.cue(this.under === "bombplate" ? "fizzle" : "cold");
        this.seen = null;
      }
    } else if (this.phase === "taken") {
      if (this.t > mix(0.5, 0.3, this.heat)) this.serve();
    } else if (this.phase === "fly") {
      this.flight += dt / this.flyFor;
      if (this.flight >= 1) {
        const e = this.men[this.flyTo];
        if (e.act === "slap" && !e.struck && e.t >= table.slap.wind && this.bats < 7) {
          this.set(e, "back", 0.12);
          this.bat(other(this.flyTo));
        } else {
          this.blow(e);
          this.clear();
        }
      }
    }
  }
  private clear() {
    this.phase = "taken";
    this.t = 0;
    this.holder = null;
    this.seen = null;
  }
  private bat(to: Side) {
    this.phase = "fly";
    this.flyTo = to;
    this.flight = 0;
    this.flyFor = Math.max(table.quickest, table.flight * 0.84 ** this.bats);
    this.bats++;
    this.stop(0.04);
    this.cue("bat", { side: to, power: clamp(this.bats / 6, 0, 1) });
  }

  private eater(e: Eater, dt: number) {
    const foe = this.men[other(e.side)];
    e.t += dt;
    if (e.mouth && e.act !== "stun" && e.act !== "burn") {
      e.chew -= dt;
      if (e.chew <= 0) {
        e.bites--;
        e.belly += this.rush || this.sudden ? 2 : 1;
        this.score[e.side] = Math.min(table.goal, e.belly);
        this.cue("bite", { side: e.side, power: e.belly / table.goal });
        if (e.belly >= table.goal || this.sudden) return this.finish(e.side, "full to the brim");
        if (e.bites <= 0) {
          e.plates.push(e.mouth);
          e.mouth = null;
          this.cue("gulp", { side: e.side, power: e.belly / table.goal });
        } else e.chew = this.pace(e);
      }
    }
    switch (e.act) {
      case "ready":
        if (this.pressed(e.side, "b", 0.1)) {
          this.set(e, "slap");
          this.cue("swat", { side: e.side });
        } else if (this.waiting(e.side, "a", 0.12)) {
          this.pressed(e.side, "a", 0.12);
          if (e.mouth) this.cue("mumble", { side: e.side });
          else {
            this.set(e, "reach");
            this.cue("reach", { side: e.side });
          }
        }
        break;
      case "reach":
        if (this.pressed(e.side, "b", 0.05)) {
          this.set(e, "back", table.back);
          this.cue("feint", { side: e.side });
        } else if (e.t >= table.reach) this.arrive(e, foe);
        break;
      case "haul":
        if (this.pressed(e.side, "b", 0.05)) {
          this.holder = null;
          this.set(e, "back", table.back);
          this.cue("feint", { side: e.side });
        } else if (e.t >= e.hold) {
          this.set(e, "ready");
          this.swallow(e, this.under, menu[this.under].value);
          this.clear();
        }
        break;
      case "slap": {
        const { wind, live, whiff } = table.slap;
        if (e.t < wind) break;
        if (!e.struck && foe.out && (foe.act === "haul" || foe.t > 0.05)) {
          e.struck = true;
          if (foe.act === "haul") {
            this.holder = null;
            // A knocked-loose dish stays long enough for the slapper to take it, but only once.
            if (!this.saved) this.t = Math.min(this.t, this.stay - 1.15);
            this.saved = true;
          }
          this.set(foe, "stun", table.stun);
          this.set(e, "back", table.slap.settle);
          this.stop(0.1);
          this.cue("slapped", { side: foe.side, power: this.seen ? menu[this.seen].value / 5 : 0.3 });
        } else if (!e.struck && this.phase === "open" && this.under === "bombplate" && this.holder === null) {
          e.struck = true;
          this.bats = 0;
          this.set(e, "back", 0.12);
          this.bat(foe.side);
        } else if (e.t > wind + live) {
          this.set(e, "whiff", whiff);
          this.cue("whiff", { side: e.side });
        }
        break;
      }
      default:
        if (e.t >= e.hold) this.set(e, "ready");
    }
  }
  private pace(e: Eater) {
    // A full pirate chews slower, which is the way back for the hungry one.
    return table.bite * mix(1, 1.3, clamp(e.belly / table.goal, 0, 1)) * (this.rush ? 0.85 : 1);
  }
  private arrive(e: Eater, foe: Eater) {
    if (this.phase !== "open") {
      const lid = this.phase === "lid" || this.phase === "serve";
      this.set(e, "bang", lid ? table.bang : 0.24);
      this.cue(lid ? "bang" : "miss", { side: e.side });
      return;
    }
    if (this.holder === null) {
      this.holder = e.side;
      this.set(e, "haul", menu[this.under].haul * (1 - 0.12 * this.edge[e.side]));
      this.cue("hold", { side: e.side });
      return;
    }
    if (foe.act === "haul" && foe.t < table.split) {
      const { value } = menu[this.under];
      this.stop(0.09);
      this.cue("split");
      this.set(e, "ready");
      this.set(foe, "ready");
      const dish = this.under;
      const each = dish === "chili" || dish === "bombplate" ? value : Math.max(1, Math.floor(value / 2));
      this.swallow(e, dish, each);
      this.swallow(foe, dish, each);
      this.clear();
      return;
    }
    this.set(e, "bang", 0.3);
    this.cue("late", { side: e.side });
  }
  private swallow(e: Eater, dish: Dish, bites: number) {
    if (dish === "bombplate") return this.blow(e);
    if (dish === "chili") {
      e.belly += bites;
      this.score[e.side] = Math.min(table.goal, e.belly);
      this.set(e, "burn", table.burn.chili);
      this.stop(0.06);
      this.cue("chili", { side: e.side });
      if (e.belly >= table.goal || this.sudden) this.finish(e.side, "with a mouthful of fire");
      return;
    }
    e.mouth = dish;
    e.bites = bites;
    e.chew = this.pace(e);
    this.cue("take", { side: e.side, power: bites / 5, text: dish });
  }
  private blow(e: Eater) {
    e.belly = Math.max(0, e.belly - table.scorch);
    this.score[e.side] = e.belly;
    e.mouth = null;
    e.bites = 0;
    this.set(e, "burn", table.burn.bombplate);
    this.stop(0.13);
    this.cue("blast", { side: e.side });
  }
  /** Two slaps at once meet in the middle. */
  private clash() {
    const [a, b] = this.men;
    const flat = (e: Eater) => (e.act === "slap" && e.t >= table.slap.wind) || (e.act === "whiff" && e.t < 0.05);
    if (!flat(a) || !flat(b) || this.phase === "fly") return;
    for (const e of this.men) this.set(e, "clap", 0.3);
    this.stop(0.05);
    this.cue("clap");
  }
  private finish(winner: Side, how: string) {
    this.cue("full", { side: winner });
    this.stop(0.14);
    this.end(winner, `${this.score[winner]} bites to ${this.score[other(winner)]}, ${how}`);
  }
}

/** Watches the lid and the other hand. Learns whether you snatch or slap. */
export class FeastMind extends Mind<Feast> {
  /** Recent shares of what the rival does first when a lid comes off. */
  private snatches = 0.5;
  private slaps = 0.35;
  private again = 0;
  private get sharp() {
    return this.skill ** 0.85;
  }
  private keen(rookie: number, captain: number) {
    return this.chance(mix(rookie, captain, this.sharp));
  }
  private get me() {
    return this.bout.men[this.side];
  }
  private get foe() {
    return this.bout.men[other(this.side)];
  }
  private lean(key: "snatches" | "slaps", hit: boolean) {
    this[key] += ((hit ? 1 : 0) - this[key]) * 0.22;
  }

  protected plan() {
    const { bout, me, foe } = this;
    if (!bout.live) return;
    if (this.notice("foe", foe.id)) {
      if (foe.act === "reach") {
        // Helping yourself while the other is stunned says nothing about what you do first.
        const down = me.act === "stun" || me.act === "whiff" || me.act === "burn" || me.act === "bang" || me.mouth;
        if (bout.phase === "open" && !down) this.lean("snatches", true), this.lean("slaps", false);
        this.after(this.reaction(), () => {
          if (this.foe.out && this.me.free && this.keen(0.3, 0.62)) this.tap("b");
        });
      } else if (foe.act === "slap") {
        this.lean("slaps", true);
        this.lean("snatches", false);
      } else if (foe.act === "whiff" || foe.act === "stun" || foe.act === "burn" || foe.act === "bang")
        this.after(this.reaction(), () => this.take());
    }
    // A peek under the lid shows what is coming. The greedy grab at it.
    if (this.notice("peek", bout.peekId)) {
      if (!this.keen(0.78, 0.96)) this.after(this.reaction(), () => this.me.free && !this.me.mouth && this.tap("a"));
    }
    if (bout.phase === "open" && this.notice("open", bout.serving)) this.after(this.reaction(bout.seen === "bombplate" ? 0.22 : 0.27), () => this.choose());
    if (bout.phase === "fly" && bout.flyTo === this.side && this.notice("fly", bout.serving * 10 + bout.bats)) {
      const wait = Math.max(this.reaction(), bout.flyFor - table.slap.wind - 0.06 + (this.random() - 0.5) * mix(0.28, 0.16, this.skill));
      if (this.keen(0.55, 0.9)) this.after(wait, () => this.tap("b"));
    }
    if (bout.phase === "open" && this.clock > this.again && !this.busy && me.free && !foe.out) this.choose();
  }
  /** The other hand is out of play: a free dish. */
  private take() {
    const { bout, me } = this;
    if (bout.phase !== "open" || !me.free || me.mouth || bout.holder !== null) return;
    if (bout.seen === "bombplate" && this.keen(0.6, 1)) return;
    this.tap("a");
  }
  private choose() {
    const { bout, me, foe } = this;
    this.again = this.clock + mix(0.62, 0.3, this.sharp) * (0.7 + this.random() * 0.7);
    if (bout.phase !== "open" || !me.free || !bout.seen) return;
    const dish = bout.seen,
      { value, haul } = menu[dish];
    if (dish === "bombplate") {
      if (this.keen(0.45, 0.95)) this.tap("b");
      else if (!this.keen(0.7, 1) && !me.mouth) this.tap("a");
      return;
    }
    if (me.mouth) {
      // Cannot eat, can still deny: guess when their hand comes.
      if (!foe.mouth && this.chance(mix(0.12, 0.5, this.sharp) * mix(0.4 + this.snatches, 1.6 * this.snatches, this.sharp))) this.after(this.random() * 0.12, () => this.me.free && this.tap("b"));
      return;
    }
    const blocked = foe.act === "stun" || foe.act === "burn" || foe.act === "whiff";
    if (dish === "chili") {
      const needs = table.goal - me.belly <= value,
        safe = blocked || foe.mouth !== null;
      if (needs || (safe ? this.keen(0.5, 0.75) : !this.keen(0.55, 0.9))) this.tap("a");
      return;
    }
    if (blocked) return this.tap("a");
    const { bold, patient, sly } = this.temper,
      wise = this.sharp;
    const grab = 1.5 + bold + (foe.mouth ? 0.8 : 0) - wise * (1.5 * this.slaps + 1.4 * Math.max(0, this.slaps - 0.5)) - haul * 1.2 * wise;
    // There is nothing to slap if they never go first.
    const greedy = mix(1, Math.min(1, this.snatches * 2.2), wise);
    const slap = foe.mouth ? 0 : greedy * (0.3 + 0.35 * patient + wise * (1.25 * Math.max(0, this.snatches - 0.35) + haul * 1.6));
    const feint = foe.mouth && !wise ? 0 : wise * sly * (0.3 + 3 * this.slaps);
    let roll = this.random() * (Math.max(0.15, grab) + Math.max(0, slap) + feint);
    if ((roll -= Math.max(0.15, grab)) <= 0) this.tap("a");
    else if ((roll -= feint) <= 0) {
      this.tap("a", 0.05);
      // Against someone who waits and slaps on sight, leave the hand out until they swing.
      const bait = this.chance(this.slaps * 1.4) ? 0.25 + this.random() * 0.06 : 0.08;
      this.after(bait, () => this.tap("b", 0.05));
      this.again = this.clock + bait + 0.22;
    } else this.tap("b");
  }
}
