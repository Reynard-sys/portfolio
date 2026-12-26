import { attackScript, foeRadius, moveFoe, type Mind } from "./foes";
import { landDistance, landNormal } from "./land";
import { ARENA, CURRENTS, GATES, isleById, ISLES, START, seaAt, WHIRLS, WORLD } from "./map";
import {
  along, angleTo, clamp, dist, keelDistance, lerp, random, segmentDistance, side, TAU, turnTo,
} from "./math";
import {
  BOSSES, CREW, ENCOUNTERS, FORT_BOSS, FORTS, FRUITS, GIFTS, LOOT, REFITS, RELICS, REYNARD_MARKS, ROAD, RUMOURS,
  type BossId, type CrewId, type Encounter, type RefitId, type RelicId,
} from "./story";
import { BUFFER, DASH, DIFFICULTY, FOES, GUARD, GUNS, HERO, TOKENS, TOUGHER, WILL, type Difficulty } from "./tuning";
import type {
  ShipId,
  Foe, FoeKind, FruitId, Gate, Hero, Isle, IsleModel, Pickup, Pool, SeaEvent, Shot, ShotKind, Telegraph,
  TelegraphShape, Trader, Vec,
} from "./types";

export const STEP = 1 / 60;
export type Controls = {
  x: number;
  y: number;
  /** Direction of the guns, or null to let them find the nearest threat. */
  aim: number | null;
  fire: boolean;
  /** These four are true only on the step they were pressed. */
  dash: boolean;
  guard: boolean;
  fruit: boolean;
  ration: boolean;
};
export const IDLE: Controls = {
  x: 0, y: 0, aim: null, fire: false, dash: false, guard: false, fruit: false, ration: false,
};
export type Phase = "sail" | "intro" | "relic" | "port" | "sunk" | "won";
export type Caption = { who: string; text: string; portrait: { sheet: "crew" | "bosses"; cell: number } | null; time: number };
/** A telegraph on the water and what happens when it lands. */
export type Hazard = {
  mark: Telegraph;
  damage: number;
  owner: Foe | null;
  land?: (hitHero: boolean) => void;
};
type LiveShot = Shot & { owner: Foe | null; damage: number; arc: number; age: number; grazed: boolean; crit: boolean; hits: Set<number> | null };
export type Actor = Foe & { mind: Mind; coins: number; bounty: number; radius: number; encounter: string | null; boss: BossId | null };
type Fight = { at: Encounter; wave: number; wait: number };
export type Save = {
  seed: string; difficulty: Difficulty; port: IsleModel; seconds: number; bounty: number; coins: number; deaths: number;
  sunk: number; captured: IsleModel[]; freed: IsleModel[]; cleared: string[]; visited: IsleModel[]; crew: CrewId[];
  fruits: FruitId[]; fruit: FruitId; relics: RelicId[]; refits: Partial<Record<RefitId, number>>;
  hits: number; parries: number; perfects: number;
  ship?: ShipId; mark?: number;
};

/** North-east of the last gate, in the walled water around the Crown. */
const atCrown = (p: Vec) => {
  const { a, b } = GATES[2];
  return p.x > a.x - 6 && p.y < 252 && (p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x) > 0;
};

export class Sea {
  readonly seed: string;
  readonly difficulty: Difficulty;
  readonly rules: (typeof DIFFICULTY)[Difficulty];
  readonly random: () => number;
  phase: Phase = "sail";
  seconds = 0;
  hero: Hero;
  foes: Actor[] = [];
  shots: LiveShot[] = [];
  hazards: Hazard[] = [];
  pools: (Pool & { tick: number; hostile: boolean })[] = [];
  pickups: Pickup[] = [];
  traders: (Trader & { route: number })[] = [];
  events: SeaEvent[] = [];
  captions: Caption[] = [];
  gates: [boolean, boolean, boolean] = [false, false, false];

  coins = 0;
  bounty = 0;
  deaths = 0;
  sunk = 0;
  hitsTaken = 0;
  parries = 0;
  perfects = 0;
  will = 0;
  rations = HERO.rations;
  fruit: FruitId = "rubber";
  fruits: FruitId[] = ["rubber"];
  crew: CrewId[] = [];
  relics: RelicId[] = [];
  refits: Partial<Record<RefitId, number>> = {};
  captured = new Set<IsleModel>();
  freed = new Set<IsleModel>();
  cleared = new Set<string>();
  visited = new Set<IsleModel>();
  /** Where a sunk crew washes up. */
  port: IsleModel = "dawn";

  /** Seconds of stillness left after an impact, and of slow motion after a perfect dodge. */
  stop = 0;
  slow = 0;
  /** Seconds left in which the next volley is critical. */
  edge = 0;
  dashWait = 0;
  dashes = 1;
  guardWait = 0;
  reload = 0;
  eating = 0;
  /** Seconds left of the current boss introduction. */
  introTime = 0;
  /** Share of Reynard's hull the next try starts from. */
  mark = 1;
  boss: Actor | null = null;
  relicChoices: RelicId[] = [];
  fight: Fight | null = null;
  /** The fortress under attack. */
  siege: IsleModel | null = null;
  tokens = { light: 0, heavy: 0 };

  private ids = 0;
  private heard = new Set<IsleModel>();
  private lost = 0;
  private held = { dash: 0, guard: 0, fire: 0, fruit: 0, ration: 0 };
  private volleys = 0;
  private swivel = 0;
  private perfectDash = false;
  private dashAngle = 0;
  private rammed = new Set<number>();
  private calm = 0;
  private bossWait = 0;
  private pendingRelic = 0;
  private winWait = 0;
  private storm = 0;

  constructor(seed: string, difficulty: Difficulty = "supernova", save?: Save | null, ship: ShipId = "merry") {
    this.seed = seed;
    this.difficulty = difficulty;
    this.rules = DIFFICULTY[difficulty];
    this.random = random(seed);
    this.hero = {
      x: START.x, y: START.y, px: START.x, py: START.y, a: START.a, pa: START.a, vx: 0, vy: 0, turn: 0,
      length: HERO.length, flash: 0, ship: save ? save.ship ?? "merry" : ship, tier: 0, hp: HERO.hp, maxHp: HERO.hp, dash: 0, safe: 0, guard: 0, aim: START.a,
    };
    if (save) this.restore(save);
    for (const [i, from] of ([["dawn", "baratie"], ["twincape", "water7"], ["sabaody", "sabaody"]] as const).entries()) {
      const p = isleById(from[0]);
      const at = { x: p.x + 34, y: p.y - 30 };
      this.traders.push({ id: ++this.ids, ...at, px: at.x, py: at.y, a: 0, pa: 0, vx: 0, vy: 0, turn: 0, length: 6, flash: 0, route: i });
    }
    for (const l of LOOT) if (!this.cleared.has(l.id)) this.pickups.push({ id: ++this.ids, kind: "chest", x: l.x, y: l.y, t: 1, value: l.value, loot: l.id } as Pickup);
    this.refresh();
    if (!save) {
      this.hero.hp = this.hero.maxHp;
      this.visited.add("dawn");
      this.say("Calla's letter", "“Three Navy strongholds. One crown. Meet me at sea, Captain.”");
    }
  }

  /* ------------------------------------------------------------- Small helpers */
  id() { return ++this.ids; }
  has(r: RelicId) { return this.relics.includes(r); }
  emit(e: SeaEvent) { this.events.push(e); }
  say(who: string, text: string, sheet?: "crew" | "bosses", cell = 0) {
    this.captions.push({ who, text, portrait: sheet ? { sheet, cell } : null, time: 2.4 + text.length * 0.045 });
  }
  get seaId() { return seaAt(this.hero.x); }
  get speed() { return HERO.speed * (1 + 0.06 * (this.refits.sails ?? 0)); }
  get reloadTime() { return GUNS.reload * 0.9 ** (this.refits.powder ?? 0); }
  get castCost() { return WILL.cast * (this.has("will") ? 0.8 : 1); }
  get maxRations() { return HERO.rations + (this.refits.rations ?? 0) + (this.crew.includes("doctor") ? 1 : 0); }
  get maxDashes() { return this.has("second") ? 2 : 1; }
  /** Haki needs a moment after a guard that met nothing. */
  get guardLocked() { return this.guardWait > 0; }
  /** Is an enemy close enough to matter? One left far behind does not lock ports or hide the way. */
  get pressed() { return this.foes.some((f) => !f.dead && f.mind.awake && dist(f, this.hero) < 50); }
  /** The nearest side isle the crew has heard about in this sea. */
  get rumour() {
    // In the order they were told, so the goal does not flip as the ship turns
    return RUMOURS.find((r) => isleById(r.at).sea === this.seaId && this.visited.has(r.from) && !this.freed.has(r.at) && this.goal.at !== isleById(r.at)) ?? null;
  }
  get inCombat() { return this.foes.some((f) => !f.dead && f.mind.awake); }
  gain(will: number) {
    this.will = Math.min(WILL.max, this.will + will * (this.crew.includes("musician") ? 1.4 : 1));
  }
  /** Whether a point is on the player's screen, give or take. */
  /** Set by the view: is this spot inside the picture the player really has? */
  sees: ((p: Vec) => boolean) | null = null;
  onScreen(p: Vec, w = 50, h = 28) {
    // Mortars and auto-aim reach a little past the frame
    if (this.sees && w <= 50) return this.sees(p);
    return Math.abs(p.x - this.hero.x) < w && Math.abs(p.y - this.hero.y) < h;
  }
  /** Recompute everything that depends on refits, crew and captured forts. */
  refresh() {
    const h = this.hero;
    h.tier = (this.captured.has("marineford") ? 3 : this.captured.has("enies") ? 2 : this.captured.has("shells") ? 1 : 0);
    const max = HERO.hp + (this.refits.hull ?? 0) + (this.crew.includes("shipwright") ? 2 : 0);
    h.hp = clamp(h.hp + Math.max(0, max - h.maxHp), 0, max);
    h.maxHp = max;
    this.gates = [this.captured.has("shells"), this.captured.has("enies"), this.captured.has("marineford")];
  }

  /* ------------------------------------------------------------------ Goals */
  get goal(): { text: string; at: Vec } {
    if (this.boss) return { text: "Defeat " + BOSSES[this.boss.boss!].name, at: this.boss };
    if (this.siege) {
      const left = this.foes.filter((f) => f.kind === "turret" && f.isle === this.siege && !f.dead);
      if (left.length) return { text: "Towers left: " + left.length, at: left.reduce((a, b) => (dist(a, this.hero) < dist(b, this.hero) ? a : b)) };
    }
    const step = ROAD.find((r) =>
      r.at === "arena" ? true : r.at === "syrup" ? !this.freed.has("syrup") && !this.captured.has("shells") : FORTS.includes(r.at as IsleModel) ? !this.captured.has(r.at as IsleModel)
      // A port sailed past is forgotten once the fortress of its sea has fallen
      : !this.visited.has(r.at as IsleModel) && !this.captured.has(FORTS[isleById(r.at as IsleModel).sea]),
    )!;
    const to = step.at === "arena" ? ARENA : isleById(step.at as IsleModel);
    // Point at the gate first when the goal lies in another sea.
    for (const g of GATES) {
      const wall = (g.a.x + g.b.x) / 2;
      const mid = { x: wall, y: (g.a.y + g.b.y) / 2 };
      if (g.id < 2 && this.hero.x < wall - 6 && to.x > wall + 6) return { text: step.goal, at: mid };
      if (g.id === 2 && step.at === "arena" && !atCrown(this.hero)) return { text: step.goal, at: mid };
    }
    return { text: (this.seaId === 0 ? null : step.near) ?? step.goal, at: to };
  }
  get nearPort(): Isle | null {
    if (this.pressed || this.boss || this.siege || this.phase !== "sail") return null;
    return ISLES.find((i) => (i.kind === "port" || this.captured.has(i.id)) && dist(i, this.hero) < i.scale * 9 + 19) ?? null;
  }

  /* -------------------------------------------------------------- Spawning */
  spawn(kind: FoeKind, at: Vec, extra: Partial<Actor> = {}): Actor {
    const s = FOES[kind];
    const hp = Math.round(s.hp * this.rules.hp * (extra.boss ? 1 : TOUGHER[seaAt(at.x)]));
    const a = angleTo(at, this.hero);
    const f: Actor = {
      id: ++this.ids, kind, x: at.x, y: at.y, px: at.x, py: at.y, a, pa: a, vx: 0, vy: 0, turn: 0,
      length: s.length, flash: 0, hp, maxHp: hp, windup: 0, stun: 0, frozen: 0, burning: 0,
      dive: kind === "seaking" ? 1 : 0, phase: 1, dead: false, coins: s.coins, bounty: s.bounty, radius: s.radius,
      encounter: null, boss: null,
      mind: { awake: true, mode: "orbit", range: 22, spin: this.random() < 0.5 ? -1 : 1, script: null, wait: 0.6 + this.random() * 1.1, pace: 1, tokens: [], charge: null, age: 0, armour: 1, struck: false, stuck: 0 },
      ...extra,
    };
    f.mind.script = attackScript(this, f);
    this.foes.push(f);
    return f;
  }
  /** Open water about `r` from a point, off the player's bow if possible. */
  openWater(from: Vec, r: number, clear = 6): Vec {
    let best: Vec | null = null;
    let score = -1e9;
    for (let i = 0; i < 24; i++) {
      const p = along(from, this.random() * TAU, r * (0.85 + this.random() * 0.4));
      const d = landDistance(p.x, p.y);
      if (d < clear) continue;
      // Ahead of the bow, so a fight is met and never outrun
      const ahead = Math.cos(turnTo(this.hero.a, angleTo(this.hero, p))) * 12;
      const value = Math.min(d, 14) + Math.min(24, dist(p, this.hero)) + ahead - (this.behindGate(p) ? 100 : 0);
      if (value > score) { score = value; best = p; }
    }
    return best ?? along(from, this.hero.a, r * 0.6);
  }
  private behindGate(p: Vec) {
    return seaAt(p.x) !== seaAt(this.hero.x) || atCrown(p) !== atCrown(this.hero);
  }
  private wave(fight: Fight) {
    const list = fight.at.waves[fight.wave];
    for (const [kind, n] of Object.entries(list) as [FoeKind, number][])
      for (let i = 0; i < n; i++) this.spawn(kind, this.openWater(this.hero, fight.at.id === "first" && !fight.wave ? 27 : 42), { encounter: fight.at.id });
  }
  /** Raise the towers of a fortress when the ship first comes near. */
  private raiseFort(isle: Isle) {
    this.siege = isle.id;
    const n = isle.id === "shells" ? 3 : isle.id === "enies" ? 4 : 5;
    const wide = isle.scale * 9;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (isle.id === "shells" ? 0.12 : 0) + (i / n) * TAU + 0.3;
      let p = along(isle, a, wide);
      // Stand on the shore itself, wherever the coast wobbles to.
      for (let k = 0; k < 40 && landDistance(p.x, p.y) < 0.5; k++) p = along(p, a, 0.6);
      for (let k = 0; k < 40 && landDistance(p.x, p.y) > 1.5; k++) p = along(p, a + Math.PI, 0.6);
      const f = this.spawn("turret", p, { isle: isle.id });
      f.mind.awake = false;
      f.mind.wait = 0.8 + i * 0.7;
    }
  }
  callBoss(id: BossId, at: Vec) {
    const f = this.spawn(id, at, { boss: id });
    f.mind.wait = 1;
    if (id === "reynard" && this.mark < 1) {
      f.hp = f.maxHp * this.mark;
      f.phase = this.mark > 0.68 ? 1 : this.mark > 0.34 ? 2 : 3;
    }
    this.boss = f;
    this.phase = "intro";
    this.introTime = 2.8;
    for (const k in this.held) this.held[k as keyof typeof this.held] = 0;
    this.shots = [];
    this.hazards = [];
    this.captions = [];
    this.emit({ type: "roar", foe: id, x: f.x, y: f.y });
  }

  /* --------------------------------------------------------------- Attacks */
  shoot(owner: Foe | null, from: Vec, a: number, kind: ShotKind, speed: number, options: { life?: number; r?: number; damage?: number; arc?: number; crit?: boolean } = {}) {
    const foe = owner !== null;
    const v = foe ? speed * this.rules.shot : speed;
    const life = options.life ?? (foe ? 3.2 : GUNS.life);
    this.shots.push({
      id: ++this.ids, x: from.x, y: from.y, px: from.x, py: from.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      z: 1.2, r: options.r ?? (foe ? 0.62 : 0.5), kind, life: foe ? life / this.rules.shot : life, owner, damage: options.damage ?? (foe && (owner as Actor).boss ? 2 : 1),
      arc: options.arc ?? 0, age: 0, grazed: false, crit: options.crit ?? false, hits: null,
    });
  }
  /** Paint a warning on the water. It lands after `life` seconds unless the owner sinks first. */
  warn(owner: Foe | null, at: Vec, shape: TelegraphShape, life: number, options: { tone?: "red" | "gold"; damage?: number; land?: Hazard["land"] } = {}) {
    const mark = { id: ++this.ids, x: at.x, y: at.y, ...shape, t: 0, life: life * this.rules.warn, tone: options.tone ?? "red", soft: shape.shape === "fan" && options.damage === 0 } as Telegraph;
    const h: Hazard = { mark, damage: options.damage ?? 2, owner, land: options.land };
    this.hazards.push(h);
    if (shape.shape !== "ring") this.emit({ type: "warn", tone: mark.tone, mine: this.inside(mark), x: at.x, y: at.y });
    return h;
  }
  /** Is the hero's hull inside a telegraph's shape? */
  inside(m: Telegraph) {
    const h = this.hero;
    if (m.shape === "circle") return keelDistance(h, m.x, m.y, HERO.hurtShare) < m.r;
    const d = dist(m, h);
    if (m.shape === "ring") return d < m.r + 1 && d > m.inner - 1;
    if (m.shape === "fan") return d < m.length && Math.abs(turnTo(m.a, angleTo(m, h))) < m.spread / 2;
    if (m.shape !== "lane") return false;
    const turn = turnTo(m.a, angleTo(m, h));
    const ahead = Math.cos(turn) * d;
    return ahead > -0.6 && ahead < m.length + 0.6 && Math.abs(Math.sin(turn) * d) < m.width / 2 + 0.6;
  }
  /** Something would strike the ship now. Returns what became of it. */
  strike(damage: number, from: Vec, gold: boolean, owner: Foe | null): "hit" | "dodged" | "parried" | "safe" {
    const h = this.hero;
    if (gold && h.guard > 0) {
      this.parried(1);
      return "parried";
    }
    if (h.dash > 0 || h.safe > 0) {
      if (h.dash > DASH.time - DASH.perfect && !this.perfectDash) this.perfect();
      if (h.safe > 0) return h.dash > 0 ? "dodged" : "safe";
    }
    this.hurt(damage, from);
    void owner;
    return "hit";
  }
  /** Would the ship have been struck a moment from now, had it not dashed? */
  private imminent() {
    const h = this.hero;
    for (const s of this.shots) {
      if (!s.owner || s.age < 0.12) continue;
      for (let t = 0; t <= DASH.perfect; t += DASH.perfect / 4)
        if (keelDistance(h, s.x + (s.vx - h.vx) * t, s.y + (s.vy - h.vy) * t, HERO.hurtShare) < s.r + HERO.hurtRadius) return true;
    }
    if (this.hazards.some((z) => z.damage > 0 && z.mark.life - z.mark.t < DASH.perfect && this.inside(z.mark))) return true;
    return this.foes.some((f) => {
      if (!f.mind.charge || f.dead) return false;
      const t = DASH.perfect;
      return keelDistance(h, f.x + f.vx * t, f.y + f.vy * t, HERO.hurtShare) < f.radius + 2.5 || keelDistance(h, f.x, f.y, HERO.hurtShare) < f.radius + 2;
    });
  }
  private perfect() {
    this.perfectDash = true;
    this.perfects++;
    this.slow = 0.36;
    this.edge = 2.6;
    this.gain(WILL.perfect);
    this.emit({ type: "perfect", x: this.hero.x, y: this.hero.y });
  }
  private parried(count: number) {
    const h = this.hero;
    this.parries += count;
    this.gain(WILL.parry);
    this.stop = Math.max(this.stop, 0.07);
    this.guardWait = GUARD.wait;
    h.safe = Math.max(h.safe, 0.22);
    this.emit({ type: "parry", count, x: h.x, y: h.y });
    if (this.has("nova")) for (const f of this.near(13)) this.damage(f, 10, angleTo(h, f));
  }
  hurt(damage: number, from: Vec) {
    const h = this.hero;
    if (h.safe > 0 || this.phase !== "sail") return;
    h.hp = Math.max(0, h.hp - damage);
    h.safe = HERO.mercy;
    h.flash = 0.16;
    this.hitsTaken++;
    this.eating = 0;
    this.stop = Math.max(this.stop, 0.09);
    const a = angleTo(from, h);
    h.vx += Math.cos(a) * 14;
    h.vy += Math.sin(a) * 14;
    this.emit({ type: "hurt", damage, x: h.x, y: h.y });
    if (h.hp > 0) return;
    this.phase = "sunk";
    this.deaths++;
    this.emit({ type: "sink", foe: "brig", size: 2, x: h.x, y: h.y });
  }
  near(r: number, from: Vec = this.hero) {
    return this.foes
      .filter((f) => !f.dead && f.dive < 0.5 && dist(f, from) < r + foeRadius(f))
      .sort((a, b) => dist(a, from) - dist(b, from));
  }
  damage(f: Actor, amount: number, a: number, options: { crit?: boolean; quiet?: boolean } = {}) {
    if (f.dead || f.dive > 0.5 || this.phase !== "sail") return;
    f.mind.awake = true;
    const open = f.stun > 0 || f.frozen > 0 ? 1.4 : 1;
    const dealt = amount * f.mind.armour * open;
    f.hp -= dealt;
    f.mind.struck = true;
    if (!options.quiet) {
      f.flash = 0.09;
      this.emit({ type: "hit", x: f.x, y: f.y, a, damage: dealt, critical: options.crit, heavy: f.mind.armour < 1 });
    }
    if (f.boss === "reynard") for (const m of REYNARD_MARKS) if (f.hp <= f.maxHp * m) this.mark = Math.min(this.mark, m);
    if (f.hp <= 0) this.sink(f);
  }
  stagger(f: Foe, time: number) {
    const m = (f as Actor).mind;
    // Nothing interrupts a captain changing phase, or the armour of that moment would stay on
    if (m.armour === 0) return;
    m.armour = 1;
    f.stun = Math.max(f.stun, time);
    f.windup = 0;
    m.charge = null;
    this.release(f as Actor);
    m.script = attackScript(this, f as Actor);
    m.wait = 0.4;
    this.hazards = this.hazards.filter((h) => h.owner !== f);
  }
  release(f: Actor) {
    for (const t of f.mind.tokens) this.tokens[t]--;
    f.mind.tokens = [];
  }
  private sink(f: Actor) {
    f.dead = true;
    f.hp = 0;
    this.release(f);
    this.hazards = this.hazards.filter((h) => h.owner !== f);
    this.sunk++;
    this.bounty += Math.round(f.bounty * (this.difficulty === "emperor" ? 1.5 : 1));
    this.stop = Math.max(this.stop, f.boss ? 0.16 : 0.05);
    const size = f.boss ? 4 : f.kind === "powder" ? 2 : f.length / 5;
    this.emit({ type: "sink", foe: f.kind, size, x: f.x, y: f.y });
    const coins = f.coins * (this.has("magnet") ? 2 : 1);
    const drops = Math.min(10, Math.ceil(coins / 2));
    for (let i = 0; i < drops; i++) this.drop("coin", along(f, (i / drops) * TAU + this.random(), 2 + this.random() * 4), Math.floor(coins / drops) + (i < coins % drops ? 1 : 0));
    if (this.has("meal") && this.sunk % 8 === 0) this.heal(1);
    if (f.kind === "powder") {
      for (const o of this.near(9, f)) if (o !== f) this.damage(o, 18, angleTo(f, o));
      // One that lit its own fuse has already struck through its warning
      if (f.coins && dist(f, this.hero) < 6) this.strike(1, f, false, f);
    }
    if (f.boss) this.bossDown(f);
  }
  private bossDown(f: Actor) {
    const id = f.boss!;
    this.boss = null;
    // Marked spent, not removed: this can run in the middle of moving the shots
    for (const s of this.shots) if (s.owner) s.life = 0;
    this.hero.safe = 6;
    this.hazards = [];
    for (const o of this.foes) if (!o.dead && o !== f) { o.coins = 0; this.sink(o); }
    this.slow = 1.1;
    this.say(BOSSES[id].name, BOSSES[id].fall, "bosses", BOSSES[id].portrait);
    if (id === "reynard") {
      this.emit({ type: "capture", isle: "wano", x: f.x, y: f.y });
      this.winWait = 4;
      return;
    }
    const isle = this.siege!;
    this.captured.add(isle);
    this.siege = null;
    this.emit({ type: "capture", isle, x: isleById(isle).x, y: isleById(isle).y });
    if (id === "gatekeeper" && !this.crew.includes("shipwright")) this.recruit("shipwright");
    this.refresh();
    this.hero.hp = this.hero.maxHp;
    this.rations = this.maxRations;
    this.port = isle;
    const gate = GATES[FORTS.indexOf(isle)];
    this.emit({ type: "gate", id: gate.id, x: (gate.a.x + gate.b.x) / 2, y: (gate.a.y + gate.b.y) / 2 });
    this.pendingRelic = 2.6;
  }
  private offerRelics() {
    const pool = (Object.keys(RELICS) as RelicId[]).filter((r) => !this.relics.includes(r));
    this.relicChoices = [];
    while (this.relicChoices.length < 3 && pool.length) this.relicChoices.push(pool.splice(Math.floor(this.random() * pool.length), 1)[0]);
    this.phase = "relic";
  }
  chooseRelic(r: RelicId) {
    if (this.phase !== "relic" || !this.relicChoices.includes(r)) return;
    this.relics.push(r);
    this.relicChoices = [];
    this.dashes = this.maxDashes;
    this.phase = "sail";
  }
  recruit(c: CrewId) {
    if (this.crew.includes(c)) return;
    this.crew.push(c);
    this.refresh();
    this.say(CREW[c].name, CREW[c].line, "crew", CREW[c].portrait);
  }

  /* ----------------------------------------------------------- Ports and saves */
  dock() {
    const p = this.nearPort;
    if (!p) return;
    this.phase = "port";
    this.port = p.id;
    this.hero.hp = this.hero.maxHp;
    this.rations = this.maxRations;
    this.emit({ type: "dock", isle: p.id, x: p.x, y: p.y });
  }
  leavePort() {
    if (this.phase !== "port") return;
    this.phase = "sail";
    for (const r of RUMOURS) if (r.from === this.port && !this.freed.has(r.at) && !this.heard.has(r.at)) { this.heard.add(r.at); this.say("Word at the dock", r.text); }
  }
  refitCost(r: RefitId): number | null {
    return REFITS[r].cost[this.refits[r] ?? 0] ?? null;
  }
  buy(r: RefitId) {
    const cost = this.refitCost(r);
    if (cost === null || cost > this.coins || (this.phase !== "port" && this.phase !== "sunk")) return false;
    this.coins -= cost;
    this.refits[r] = (this.refits[r] ?? 0) + 1;
    this.refresh();
    if (this.phase === "port") {
      this.hero.hp = this.hero.maxHp;
      this.rations = this.maxRations;
    }
    return true;
  }
  selectFruit(f: FruitId) {
    if (this.fruits.includes(f)) this.fruit = f;
  }
  nextFruit() {
    this.fruit = this.fruits[(this.fruits.indexOf(this.fruit) + 1) % this.fruits.length];
  }
  save(): Save {
    return {
      seed: this.seed, difficulty: this.difficulty, port: this.port, seconds: this.seconds, bounty: this.bounty,
      coins: this.coins, deaths: this.deaths, sunk: this.sunk, captured: [...this.captured], freed: [...this.freed],
      cleared: [...this.cleared], visited: [...this.visited], crew: [...this.crew], fruits: [...this.fruits],
      fruit: this.fruit, relics: [...this.relics], refits: { ...this.refits },
      hits: this.hitsTaken, parries: this.parries, perfects: this.perfects,
      ship: this.hero.ship, mark: this.mark,
    };
  }
  private restore(s: Save) {
    this.port = s.port;
    this.seconds = s.seconds;
    this.bounty = s.bounty;
    this.coins = s.coins;
    this.deaths = s.deaths;
    this.sunk = s.sunk;
    this.hitsTaken = s.hits ?? 0;
    this.parries = s.parries ?? 0;
    this.perfects = s.perfects ?? 0;
    this.mark = s.mark ?? 1;
    this.captured = new Set(s.captured);
    this.freed = new Set(s.freed);
    // Reynard has to be beaten in one sitting, so his arena always waits again.
    this.cleared = new Set(s.cleared.filter((c) => c !== "crown"));
    this.visited = new Set(s.visited);
    this.crew = [...s.crew];
    this.fruits = [...s.fruits];
    this.fruit = s.fruit;
    // A fruit won but not yet picked up when the game was closed
    for (const i of this.freed) { const f = GIFTS[i]?.fruit; if (f && !this.fruits.includes(f)) this.fruits.push(f); }
    this.relics = [...s.relics];
    // Closed between taking a fortress and choosing its relic
    if (this.captured.size > this.relics.length) this.pendingRelic = 0.6;
    this.refits = { ...s.refits };
    this.refresh();
    this.washAshore();
  }
  /** Back at the last port with a whole ship. */
  private washAshore() {
    const p = isleById(this.port);
    const h = this.hero;
    const out = p.scale * 9 + 9;
    let best = { x: p.x, y: p.y + out };
    let room = -1;
    for (let i = 0; i < 16; i++) {
      const q = along(p, (i / 16) * TAU, out);
      const d = landDistance(q.x, q.y);
      if (d > room + 0.5) { room = d; best = q; }
    }
    const a = angleTo(best, this.goal.at);
    Object.assign(h, { ...best, px: best.x, py: best.y, a, pa: a, vx: 0, vy: 0, hp: h.maxHp, dash: 0, safe: 1.5, guard: 0 });
    this.rations = this.maxRations;
    this.dashes = this.maxDashes;
  }
  retry() {
    if (this.phase !== "sunk") return;
    // Towers already broken stay broken when the fortress captain is out.
    const boss = this.boss?.boss ?? null;
    const siege = this.siege;
    this.coins = Math.floor(this.coins * 0.8);
    for (const f of this.foes) this.release(f);
    this.foes = [];
    this.shots = [];
    this.hazards = [];
    this.pools = [];
    this.pickups = this.pickups.filter((p) => (p as Pickup & { loot?: string }).loot || p.kind === "fruit");
    this.boss = null;
    this.fight = null;
    this.tokens = { light: 0, heavy: 0 };
    this.slow = this.stop = this.edge = this.eating = this.bossWait = 0;
    this.will = Math.max(this.will, 40);
    this.phase = "sail";
    if (boss === "reynard") {
      const from = { x: ARENA.x - 30, y: ARENA.y + 36 };
      Object.assign(this.hero, { ...from, px: from.x, py: from.y, vx: 0, vy: 0, hp: this.hero.maxHp, safe: 1.5, dash: 0, guard: 0 });
      this.rations = this.maxRations;
      this.dashes = this.maxDashes;
      this.callBoss("reynard", { x: ARENA.x + 14, y: ARENA.y - 20 });
      this.introTime = 0.95;
      this.captions = [];
    } else if (boss && siege) {
      const isle = isleById(siege);
      const p = this.openWater(isle, isle.scale * 9 + 22, 12);
      Object.assign(this.hero, { ...p, px: p.x, py: p.y, vx: 0, vy: 0, hp: this.hero.maxHp, safe: 1.5, dash: 0, guard: 0 });
      this.rations = this.maxRations;
      this.dashes = this.maxDashes;
      this.callBoss(boss, this.openWater(this.hero, 30, 10));
      this.introTime = 0.95;
      this.captions = [];
    } else {
      this.siege = null;
      this.washAshore();
    }
  }
  heal(n: number) {
    const h = this.hero;
    h.hp = Math.min(h.maxHp, h.hp + n);
    this.emit({ type: "heal", amount: n, x: h.x, y: h.y });
  }
  drop(kind: Pickup["kind"], at: Vec, value = 1, fruit?: FruitId) {
    const p = { ...at };
    for (let i = 0; i < 12 && landDistance(p.x, p.y) < 1.5; i++) {
      const n = { x: 0, y: 0 };
      landNormal(p.x, p.y, n);
      p.x += n.x * 1.5;
      p.y += n.y * 1.5;
    }
    this.pickups.push({ id: ++this.ids, kind, ...p, t: 0, fruit, value } as Pickup & { value: number });
  }

  /* ------------------------------------------------------------------- Step */
  /** One fixed step. `events` holds what happened since the caller last emptied it. */
  step(input: Controls) {
    if (this.captions.length && (this.captions[0].time -= STEP) <= 0) this.captions.shift();
    const held = this.held;
    if (input.dash) held.dash = BUFFER.dash;
    if (input.guard) held.guard = BUFFER.guard;
    if (input.fire) held.fire = BUFFER.fire;
    if (input.fruit) held.fruit = BUFFER.fruit;
    if (input.ration) held.ration = BUFFER.ration;
    if (this.phase === "intro") {
      this.keepPrevious();
      this.introTime -= STEP;
      this.seconds += STEP;
      if (this.introTime <= 0) {
        this.phase = "sail";
        // A key pressed during the entrance must not go off in the first moment of the fight
        for (const k in held) held[k as keyof typeof held] = 0;
      }
      return;
    }
    if (this.phase !== "sail") {
      this.keepPrevious();
      return;
    }
    if (this.stop > 0) {
      this.stop -= STEP;
      this.keepPrevious();
      return;
    }
    const dt = STEP * (this.slow > 0 ? 0.38 : 1);
    this.slow = Math.max(0, this.slow - STEP);
    this.keepPrevious();
    this.seconds += STEP;
    for (const k of ["dash", "guard", "fire", "fruit", "ration"] as const) held[k] = Math.max(0, held[k] - STEP);
    this.edge = Math.max(0, this.edge - dt);

    // A perfect dodge slows the world, not the ship.
    this.sail(input, this.slow > 0 ? STEP * 0.75 : STEP);
    this.fireGuns(input, dt);
    for (const f of this.foes) if (!f.dead) this.think(f, dt);
    this.foes = this.foes.filter((f) => !f.dead);
    this.fly(dt);
    this.landHazards(dt);
    this.burn(dt);
    this.collect(dt);
    this.sailTraders(dt);
    this.direct(dt);
  }
  private keepPrevious() {
    for (const o of [this.hero, ...this.foes, ...this.traders]) {
      o.px = o.x;
      o.py = o.y;
      o.pa = o.a;
    }
    for (const s of this.shots) {
      s.px = s.x;
      s.py = s.y;
    }
  }

  /* ------------------------------------------------------------ The player ship */
  private sail(input: Controls, dt: number) {
    const h = this.hero;
    const held = this.held;
    let mag = Math.hypot(input.x, input.y);
    const want = mag > 0.15 ? Math.atan2(input.y, input.x) : h.a;
    mag = mag > 0.15 ? Math.min(1, mag) : 0;
    h.safe = Math.max(0, h.safe - dt);
    h.flash = Math.max(0, h.flash - dt);
    const wasUp = h.guard > 0;
    h.guard = Math.max(0, h.guard - dt);
    if (wasUp && h.guard === 0 && this.guardWait <= 0) this.guardWait = GUARD.whiff;
    if (h.guard === 0) this.guardWait = Math.max(0, this.guardWait - dt);
    if (this.dashes < this.maxDashes && (this.dashWait -= dt) <= 0) {
      this.dashes++;
      this.dashWait = DASH.wait;
    }
    if (held.dash > 0 && this.dashes > 0 && h.dash <= 0) {
      held.dash = 0;
      if (this.dashes === this.maxDashes) this.dashWait = DASH.wait;
      this.dashes--;
      h.dash = DASH.time;
      h.safe = Math.max(h.safe, DASH.safe);
      this.dashAngle = want;
      this.perfectDash = false;
      this.eating = 0;
      this.rammed.clear();
      this.emit({ type: "dash", a: want, x: h.x, y: h.y });
      if (this.imminent()) this.perfect();
    }
    if (held.guard > 0 && this.guardWait <= 0 && h.guard <= 0) {
      held.guard = 0;
      h.guard = GUARD.window * (this.has("long") ? 1.5 : 1);
      this.emit({ type: "guard", x: h.x, y: h.y });
    }
    if (held.ration > 0 && this.eating <= 0 && this.rations > 0 && h.hp < h.maxHp) {
      held.ration = 0;
      this.eating = HERO.eat;
    }
    if (this.eating > 0 && (this.eating -= dt) <= 0) {
      this.rations--;
      this.heal(HERO.rationHeal);
    }

    if (h.dash > 0) {
      h.dash = Math.max(0, h.dash - dt);
      h.vx = Math.cos(this.dashAngle) * DASH.speed;
      h.vy = Math.sin(this.dashAngle) * DASH.speed;
      const d = turnTo(h.a, this.dashAngle);
      h.turn = d * 5;
      h.a += clamp(d, -14 * dt, 14 * dt);
      if (this.has("fire") && Math.floor(h.dash * 20) !== Math.floor((h.dash + dt) * 20)) this.pool("fire", h, 2.6, 2.4, false);
      if (this.has("ram")) for (const f of this.near(3)) if (!this.rammed.has(f.id)) { this.rammed.add(f.id); this.damage(f, 8, this.dashAngle); }
      if (h.dash === 0) {
        h.vx = Math.cos(this.dashAngle) * this.speed;
        h.vy = Math.sin(this.dashAngle) * this.speed;
      }
    } else {
      const d = turnTo(h.a, want);
      const rate = mag ? clamp(d * 9, -HERO.turn, HERO.turn) : 0;
      h.turn = lerp(h.turn, rate, 1 - Math.exp(-16 * dt));
      h.a += Math.abs(h.turn * dt) > Math.abs(d) && mag ? d : h.turn * dt;
      const pace = this.speed * mag * (this.eating > 0 ? 0.5 : 1);
      const tx = (Math.cos(h.a) * (1 - HERO.strafe) + Math.cos(want) * HERO.strafe) * pace;
      const ty = (Math.sin(h.a) * (1 - HERO.strafe) + Math.sin(want) * HERO.strafe) * pace;
      const k = 1 - Math.exp(-(mag ? HERO.grip : 1.9) * dt);
      h.vx += (tx - h.vx) * k;
      h.vy += (ty - h.vy) * k;
    }
    let { vx, vy } = h;
    for (const c of CURRENTS) {
      const d = segmentDistance(h, c.a, c.b);
      if (d > c.width / 2) continue;
      const a = angleTo(c.a, c.b);
      const s = c.speed * Math.min(1, (c.width / 2 - d) / 5);
      vx += Math.cos(a) * s;
      vy += Math.sin(a) * s;
    }
    for (const w of WHIRLS) {
      const d = dist(w, h);
      if (d > w.r || h.dash > 0) continue;
      const a = angleTo(w, h);
      const s = 12 * (1 - d / w.r) + 2;
      vx += Math.cos(a + 1.9) * s;
      vy += Math.sin(a + 1.9) * s;
      if (d < 4) this.strike(1, w, false, null);
    }
    h.x += vx * dt;
    h.y += vy * dt;
    for (const f of this.foes) {
      if (f.dead || f.dive > 0.4 || f.kind === "turret") continue;
      const d = keelDistance(f, h.x, h.y, 0.8);
      const gap = f.radius + 1.3;
      if (d < gap && h.dash <= 0) {
        const a = angleTo(f, h);
        h.x += Math.cos(a) * (gap - d);
        h.y += Math.sin(a) * (gap - d);
      }
    }
    // Last, so no enemy can shove the ship through a cliff or a gate
    this.collide(h, h.length * 0.24, h);
  }
  /** Push out of land and shut gates. */
  collide(o: Vec, r: number, hull?: Hero, bystander = false) {
    const n = { x: 0, y: 0 };
    for (let i = 0; i < 3; i++) {
      const d = landDistance(o.x, o.y);
      if (d >= r) break;
      landNormal(o.x, o.y, n);
      o.x += n.x * (r - d);
      o.y += n.y * (r - d);
      if (hull) this.scrape(hull, n);
    }
    for (const g of GATES) if (!this.gates[g.id]) this.boom(g, o, r + 1.6, hull);
    if (this.boss?.boss === "reynard" && !bystander) {
      const d = dist(o, ARENA);
      if (d > ARENA.r) {
        const a = angleTo(ARENA, o);
        o.x = ARENA.x + Math.cos(a) * ARENA.r;
        o.y = ARENA.y + Math.sin(a) * ARENA.r;
      }
    }
    o.x = clamp(o.x, 6, WORLD.width - 6);
    o.y = clamp(o.y, 6, WORLD.height - 6);
  }
  private boom(g: Gate, o: Vec, r: number, hull?: Hero) {
    const d = segmentDistance(o, g.a, g.b);
    if (d >= r) return;
    const a = angleTo(g.a, g.b) + Math.PI / 2;
    const front = (o.x - g.a.x) * Math.cos(a) + (o.y - g.a.y) * Math.sin(a) >= 0;
    // Others are pushed back to their own side. The player always goes back to the earlier sea
    const s = front || hull ? 1 : -1;
    const n = { x: Math.cos(a) * s, y: Math.sin(a) * s };
    const push = front || !hull ? r - d : r + d;
    o.x += n.x * push;
    o.y += n.y * push;
    if (hull) this.scrape(hull, n);
  }
  private scrape(h: Hero, n: Vec) {
    const into = -(h.vx * n.x + h.vy * n.y);
    if (into <= 0) return;
    if (into > 9) this.emit({ type: "bump", speed: into, x: h.x - n.x * 2, y: h.y - n.y * 2 });
    h.vx += n.x * into * 1.15;
    h.vy += n.y * into * 1.15;
  }

  /* ------------------------------------------------------------------ Guns */
  /** What the guns choose without a mouse: near, in front, and visible. */
  target(): Actor | null {
    let best: Actor | null = null;
    let score = 62;
    for (const f of this.foes) {
      if (f.dead || f.dive > 0.5 || !this.onScreen(f, 54, 32)) continue;
      const s = dist(f, this.hero) + Math.abs(turnTo(this.hero.aim, angleTo(this.hero, f))) * 4;
      if (s < score) { score = s; best = f; }
    }
    return best;
  }
  private fireGuns(input: Controls, dt: number) {
    const h = this.hero;
    if (input.aim !== null) h.aim = input.aim;
    else {
      const t = this.target();
      if (t) {
        const time = dist(t, h) / GUNS.speed;
        h.aim = angleTo(h, { x: t.x + t.vx * time, y: t.y + t.vy * time });
      } else h.aim = h.a;
    }
    this.reload = Math.max(0, this.reload - dt);
    if (this.held.fire > 0 && this.reload <= 0 && this.eating <= 0) {
      this.held.fire = 0;
      this.volley();
    }
    if (this.crew.includes("gunner") && (this.swivel -= dt) <= 0) {
      const t = this.near(26)[0];
      this.swivel = t ? 1.1 : 0.2;
      if (t) this.shoot(null, h, angleTo(h, t), "player", GUNS.speed, { damage: 1.5, r: 0.36 });
    }
    if (this.held.fruit > 0 && this.will >= this.castCost) {
      this.held.fruit = 0;
      this.will -= this.castCost;
      this.cast();
    }
  }
  private volley() {
    const h = this.hero;
    const rel = turnTo(h.a, h.aim);
    const crit = this.edge > 0;
    this.edge = 0;
    const damage = GUNS.damage * (1 + 0.2 * (this.refits.guns ?? 0)) * (crit ? (this.has("edge") ? 2 : 1.5) : 1);
    this.volleys++;
    if (Math.abs(Math.sin(rel)) > GUNS.abeam) {
      const n = GUNS.barrels[h.tier];
      const beam = Math.sign(rel);
      for (const s of this.has("both") ? [1, -1] : [1]) {
        const aim = s === 1 ? h.aim : h.a + turnTo(h.a, h.aim) + Math.PI;
        for (let i = 0; i < n; i++) {
          const k = n > 1 ? i / (n - 1) - 0.5 : 0;
          const from = side(h, h.a, k * h.length * 0.62, beam * s * 1.1);
          // The guns converge on a point ahead, so a full hit rewards keeping some distance.
          this.shoot(null, from, aim + k * -beam * s * 0.07, "player", GUNS.speed, { damage, crit });
          this.emit({ type: "muzzle", a: aim, shot: "player", big: crit, ...from });
        }
      }
      this.reload = this.reloadTime;
      h.vx -= Math.cos(h.aim) * 2.4;
      h.vy -= Math.sin(h.aim) * 2.4;
    } else {
      const bow = Math.cos(rel) > 0 ? 1 : -1;
      for (const s of [-1, 1]) {
        const from = side(h, h.a, bow * h.length * 0.42, s * 0.6);
        this.shoot(null, from, h.aim, "player", GUNS.speed, { damage: damage * 0.8, crit });
        this.emit({ type: "muzzle", a: h.aim, shot: "player", ...from });
      }
      this.reload = (GUNS.chaserReload * this.reloadTime) / GUNS.reload;
    }
  }
  private cast() {
    const h = this.hero;
    const power = this.has("will") ? 1.25 : 1;
    const a = h.aim;
    const r = { rubber: 34, flame: 40, frost: 24, thunder: 44, quake: 27 }[this.fruit];
    h.safe = Math.max(h.safe, 0.3);
    this.stop = Math.max(this.stop, 0.05);
    this.emit({ type: "fruit", fruit: this.fruit, a, r, x: h.x, y: h.y });
    const clear = (hit: (s: Shot) => boolean) => {
      this.shots = this.shots.filter((s) => !s.owner || !hit(s));
    };
    if (this.fruit === "rubber") {
      const end = along(h, a, r);
      clear((s) => segmentDistance(s, h, end) < 5);
      for (const f of this.near(r + 4)) {
        if (segmentDistance(f, h, end) > 4.5 + f.radius) continue;
        this.damage(f, 34 * power, a);
        this.shove(f, a, 20);
        if (!f.dead) this.stagger(f, f.boss ? 0.5 : 1.2);
      }
    } else if (this.fruit === "flame") {
      for (let d = 5; d <= r; d += 5) this.pool("fire", along(h, a, d), 4.2, 3.2, false);
      for (const f of this.near(r + 4)) {
        if (segmentDistance(f, h, along(h, a, r)) > 4.5 + f.radius) continue;
        this.damage(f, 16 * power, a);
        f.burning = 3.5;
      }
    } else if (this.fruit === "frost") {
      clear((s) => dist(s, h) < r);
      this.pool("frost", h, r * 0.8, 2.6, false);
      for (const f of this.near(r)) {
        this.damage(f, 10 * power, angleTo(h, f));
        if (f.dead) continue;
        // Whatever it was about to do is off, so nothing strikes unannounced when the ice breaks
        this.stagger(f, 0);
        f.frozen = f.boss ? 0.8 : 3;
      }
    } else if (this.fruit === "thunder") {
      let from: Vec = h;
      const hit = new Set<Actor>();
      for (let i = 0; i < 6; i++) {
        const t = this.near(i ? 24 : r, from).find((f) => !hit.has(f));
        if (!t) break;
        hit.add(t);
        this.emit({ type: "chain", to: { x: t.x, y: t.y }, x: from.x, y: from.y });
        this.damage(t, 24 * power, angleTo(from, t));
        if (!t.dead) this.stagger(t, t.boss ? 0.4 : 0.9);
        from = { x: t.x, y: t.y };
      }
    } else {
      clear((s) => dist(s, h) < r);
      for (const f of this.near(r)) {
        this.damage(f, (f.maxHp > 60 || f.kind === "turret" ? 40 : 24) * power, angleTo(h, f));
        this.shove(f, angleTo(h, f), 14);
      }
    }
  }
  shove(f: Actor, a: number, v: number) {
    if (f.kind === "turret" || f.kind === "seaking") return;
    const k = f.boss ? 0.3 : 1;
    f.vx += Math.cos(a) * v * k;
    f.vy += Math.sin(a) * v * k;
  }
  pool(kind: Pool["kind"], at: Vec, r: number, life: number, hostile: boolean) {
    this.pools.push({ id: ++this.ids, kind, x: at.x, y: at.y, r, t: 0, life, tick: 0, hostile });
  }

  /* ----------------------------------------------------------------- Enemies */
  private think(f: Actor, dt: number) {
    const m = f.mind;
    f.flash = Math.max(0, f.flash - dt);
    f.frozen = Math.max(0, f.frozen - dt);
    if (f.burning > 0) {
      const before = Math.floor(f.burning * 3);
      f.burning = Math.max(0, f.burning - dt);
      if (Math.floor(f.burning * 3) !== before) this.damage(f, 1.4, 0, { quiet: true });
      if (f.dead) return;
    }
    if (!m.awake) {
      if (this.onScreen(f, 46, 27)) m.awake = true;
      else return;
    }
    m.age += dt;
    if (f.stun > 0) f.stun = Math.max(0, f.stun - dt);
    const able = f.stun <= 0 && f.frozen <= 0;
    if (able && m.script) {
      m.wait -= dt;
      for (let i = 0; m.wait <= 0 && i < 8 && !f.dead; i++) {
        const next = m.script.next();
        if (next.done) {
          m.script = attackScript(this, f);
          m.wait += 0.2;
        } else m.wait += next.value;
      }
    }
    moveFoe(this, f, dt, able);
  }

  /* ------------------------------------------------------------------- Shots */
  private fly(dt: number) {
    const h = this.hero;
    this.shots = this.shots.filter((s) => {
      s.life -= dt;
      s.age += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z = 1.2 + s.arc * Math.sin(Math.min(1, s.age / (s.age + Math.max(0.001, s.life))) * Math.PI);
      if (s.life <= 0) {
        if (!s.owner) this.emit({ type: "splash", size: 0.7, x: s.x, y: s.y });
        return false;
      }
      if (landDistance(s.x, s.y) < -1.2) {
        const tower = !s.owner && this.foes.find((f) => f.kind === "turret" && !f.dead && dist(f, s) < f.radius + 1.4);
        if (tower) this.damage(tower, s.damage, Math.atan2(s.vy, s.vx), { crit: s.crit });
        this.emit({ type: "hit", x: s.x, y: s.y, a: Math.atan2(s.vy, s.vx), damage: 0 });
        return false;
      }
      if (!s.owner) return !this.struckFoe(s);
      if (this.phase !== "sail" || s.life <= 0) return true;
      const d = keelDistance(h, s.x, s.y, HERO.hurtShare);
      if (h.guard > 0 && s.kind === "gold" && d < GUARD.reach) {
        const back = s.owner.dead ? Math.atan2(-s.vy, -s.vx) : angleTo(s, s.owner);
        this.parried(1);
        Object.assign(s, {
          owner: null, kind: "reflected", vx: Math.cos(back) * 74, vy: Math.sin(back) * 74, life: 0.95, damage: 5, r: 0.8, age: 0,
        });
        return true;
      }
      if (d < s.r + HERO.hurtRadius) {
        const result = this.strike(s.damage, s, s.kind === "gold", s.owner);
        return result === "dodged" || result === "safe";
      }
      if (!s.grazed && d < 2.7 && h.safe <= 0) {
        s.grazed = true;
        this.gain(WILL.graze);
      }
      return true;
    });
  }
  private struckFoe(s: LiveShot) {
    for (const f of this.foes) {
      if (f.dead || f.dive > 0.5) continue;
      const d = f.kind === "turret" || f.kind === "seaking" ? dist(f, s) : keelDistance(f, s.x, s.y, 0.85);
      if (d > f.radius + s.r) continue;
      const a = Math.atan2(s.vy, s.vx);
      this.gain(WILL.hit);
      this.damage(f, s.damage, a, { crit: s.crit });
      if (s.crit) {
        this.stop = Math.max(this.stop, 0.035);
        if (this.has("burst")) {
          this.emit({ type: "blast", size: 0.8, x: s.x, y: s.y });
          for (const o of this.near(5, s)) if (o !== f) this.damage(o, 4, a);
        }
      }
      if (this.has("chain") && this.volleys % 3 === 0 && !f.dead)
        for (const o of this.near(18, f).filter((o) => o !== f).slice(0, 2)) {
          this.emit({ type: "chain", to: { x: o.x, y: o.y }, x: f.x, y: f.y });
          this.damage(o, 3, angleTo(f, o));
        }
      return true;
    }
    return false;
  }
  private landHazards(dt: number) {
    const landed: Hazard[] = [];
    this.hazards = this.hazards.filter((h) => {
      if ((h.mark.t += dt) < h.mark.life) return true;
      landed.push(h);
      return false;
    });
    for (const h of landed) {
      if (this.phase !== "sail") return;
      let hit = false;
      if (h.damage > 0 && this.inside(h.mark)) {
        const result = this.strike(h.damage, h.mark, h.mark.tone === "gold", h.owner);
        hit = result === "hit";
        if (result === "parried" && h.owner) this.stagger(h.owner, h.owner.maxHp > 100 ? 2 : 2.6);
      }
      h.land?.(hit);
    }
  }
  private burn(dt: number) {
    this.pools = this.pools.filter((p) => {
      p.t += dt;
      if ((p.tick -= dt) <= 0) {
        p.tick = 0.4;
        if (p.hostile) {
          // Only while and where it is seen to burn: a patch shrinks away at the end of its life
          if (keelDistance(this.hero, p.x, p.y, HERO.hurtShare) < p.r * 0.9 && this.hero.dash <= 0 && p.t > 0.3 && p.t < p.life * 0.86) this.strike(1, p, false, null);
        } else if (p.kind === "fire") {
          for (const f of this.near(p.r, p)) { f.burning = Math.max(f.burning, 1.2); this.damage(f, 1.6, 0, { quiet: true }); }
        }
      }
      return p.t < p.life;
    });
  }

  /* ------------------------------------------------------------------- World */
  private collect(dt: number) {
    const h = this.hero;
    const reach = this.has("magnet") ? 30 : 12;
    this.pickups = this.pickups.filter((p) => {
      p.t += dt;
      const d = dist(p, h);
      const won = (p as Pickup & { loot?: string }).loot?.startsWith("won-");
      if ((p.kind === "coin" || won) && p.t > (won ? 0.9 : 0.35) && d < (this.inCombat ? reach : reach * 2.4)) {
        const a = angleTo(p, h);
        const v = Math.min(d, (46 + p.t * 12) * dt);
        p.x += Math.cos(a) * v;
        p.y += Math.sin(a) * v;
      }
      if (d > (p.kind === "coin" ? 2.6 : 4.2)) return true;
      if (p.kind === "coin") {
        const value = (p as Pickup & { value: number }).value;
        this.coins += value;
        this.emit({ type: "coin", value, x: p.x, y: p.y });
      } else if (p.kind === "ration") {
        if (this.rations < this.maxRations) this.rations++;
        else if (h.hp < h.maxHp) {
          this.heal(1);
          return false;
        } else this.coins += 5;
        this.emit({ type: "heal", amount: 0, x: p.x, y: p.y });
      } else if (p.kind === "chest") {
        const loot = (p as Pickup & { loot?: string }).loot;
        if (loot) this.cleared.add(loot);
        const value = (p as Pickup & { value: number }).value;
        this.coins += value;
        this.emit({ type: "coin", value, x: p.x, y: p.y });
      } else if (p.fruit) {
        this.fruits.push(p.fruit);
        this.fruit = p.fruit;
        this.will = WILL.max;
        const f = FRUITS[p.fruit];
        this.say(f.name + " Fruit", f.move + ": " + f.detail);
        this.emit({ type: "heal", amount: 0, x: p.x, y: p.y });
      }
      return false;
    });
  }
  private sailTraders(dt: number) {
    for (const t of this.traders) {
      const loop = [
        [isleById("dawn"), isleById("baratie")], [isleById("twincape"), isleById("water7")], [isleById("sabaody"), isleById("sabaody")],
      ][t.route];
      // A lazy oval around the two ports of its sea.
      const mid = { x: (loop[0].x + loop[1].x) / 2, y: (loop[0].y + loop[1].y) / 2 };
      const goal = angleTo(mid, t) + 0.5;
      const reach = dist(loop[0], loop[1]) / 2 + 42;
      const to = along(mid, goal, reach);
      const n = { x: 0, y: 0 };
      let want = angleTo(t, to);
      if (landDistance(t.x, t.y) < 12) {
        landNormal(t.x, t.y, n);
        want = Math.atan2(n.y + Math.sin(want) * 0.5, n.x + Math.cos(want) * 0.5);
      }
      t.turn = clamp(turnTo(t.a, want) * 2, -0.7, 0.7);
      t.a += t.turn * dt;
      t.vx = Math.cos(t.a) * 5;
      t.vy = Math.sin(t.a) * 5;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      this.collide(t, 2.4, undefined, true);
    }
  }
  /** Runs fights, forts, gifts and the road from Dawn Island to the Crown. */
  private direct(dt: number) {
    const h = this.hero;
    if (this.pendingRelic > 0 && (this.pendingRelic -= dt) <= 0) this.offerRelics();
    if (this.winWait > 0 && (this.winWait -= dt) <= 0) this.phase = "won";
    for (const i of ISLES) {
      const d = dist(i, h);
      if (d < i.scale * 9 + 20 && !this.visited.has(i.id)) {
        this.visited.add(i.id);
        this.bounty += 5;
        if (i.kind === "port") this.port = i.id;
      }
      if (i.kind === "fort" && !this.captured.has(i.id) && !this.siege && d < i.scale * 9 + 42 && !this.fight) this.raiseFort(i);
    }
    if (this.siege && !this.boss) {
      const isle = isleById(this.siege);
      if (!this.foes.some((f) => f.isle === this.siege)) {
        if (this.bossWait <= 0) this.bossWait = 1.6;
        else if ((this.bossWait -= dt) <= 0) this.callBoss(FORT_BOSS[this.siege]!, this.openWater(h, 32, 10));
      } else if (dist(isle, h) > isle.scale * 9 + 78) {
        this.foes = this.foes.filter((f) => f.isle !== this.siege);
        this.siege = null;
      }
    }
    if (this.captured.has("marineford") && !this.boss && this.winWait <= 0 && this.sunk && dist(h, ARENA) < ARENA.r - 14 && !this.cleared.has("crown")) {
      this.cleared.add("crown");
      this.port = "marineford";
      this.callBoss("reynard", { x: ARENA.x + 14, y: ARENA.y - 20 });
    }
    this.runFights(dt);
    this.weather(dt);
  }
  private runFights(dt: number) {
    const h = this.hero;
    if (!this.fight) {
      if (this.siege || this.boss) return;
      const at = ENCOUNTERS.find((e) => !this.cleared.has(e.id) && dist(e, h) < e.r);
      if (at) {
        this.fight = { at, wave: 0, wait: 0 };
        this.lost = 0;
        this.calm = 0;
        this.wave(this.fight);
      }
      return;
    }
    const f = this.fight;
    const left = this.foes.filter((e) => e.encounter === f.at.id);
    if (left.length) {
      // Sail far enough away and they give up.
      this.calm = left.every((e) => dist(e, h) > 58) ? this.calm + dt : 0;
      // Wedged behind a reef where nobody can see them: bring them round
      this.lost = left.some((e) => this.onScreen(e)) ? 0 : this.lost + dt;
      if (this.lost > 8 && this.calm <= 0) {
        this.lost = 0;
        for (const e of left) {
          const q = this.openWater(h, 25, 8);
          Object.assign(e, { ...q, px: q.x, py: q.y });
          this.stagger(e, 0.6);
        }
      }
      if (this.calm > 2.5) {
        for (const e of left) this.release(e);
        this.foes = this.foes.filter((e) => e.encounter !== f.at.id);
        this.fight = null;
      }
      return;
    }
    if ((f.wait += dt) < 0.9) return;
    if (++f.wave < f.at.waves.length) {
      f.wait = 0;
      this.wave(f);
      return;
    }
    this.cleared.add(f.at.id);
    this.fight = null;
    this.bounty += 10;
    if (f.at.reward?.ration) this.drop("ration", along(h, h.a, 9));
    if (f.at.reward?.coins) this.dropChest(along(h, h.a + 0.5, 11), f.at.reward.coins, f.at.id);
    const isle = f.at.isle && isleById(f.at.isle);
    if (isle && !this.freed.has(isle.id)) this.free(isle);
  }
  /** A chest that was won drifts to the ship and survives a sinking. */
  private dropChest(at: Vec, value: number, from: string) {
    this.drop("chest", at, value);
    Object.assign(this.pickups[this.pickups.length - 1], { loot: "won-" + from });
  }
  private free(isle: Isle) {
    this.freed.add(isle.id);
    this.visited.add(isle.id);
    const gift = GIFTS[isle.id];
    if (!gift) return;
    if (gift.crew) this.recruit(gift.crew);
    if (gift.fruit && !this.fruits.includes(gift.fruit)) this.drop("fruit", along(this.hero, this.hero.a, 12), 1, gift.fruit);
    if (gift.coins) this.dropChest(along(this.hero, this.hero.a + 0.7, 12), gift.coins, isle.id);
    this.heal(2);
  }
  /** Lightning strikes the New World now and then, always with a warning. */
  private weather(dt: number) {
    if (this.seaId !== 2 || this.boss || this.captured.has("marineford")) return;
    if ((this.storm -= dt) > 0) return;
    this.storm = 6 + this.random() * 5;
    if (this.inCombat) return;
    const p = along(this.hero, this.random() * TAU, 5 + this.random() * 12);
    this.warn(null, p, { shape: "circle", r: 4.5 }, 1.2, { land: () => this.emit({ type: "bolt", x: p.x, y: p.y }) });
  }
  /** Take one of the attack tokens of this sea, so a crowd takes turns. */
  take(f: Actor, kind: "light" | "heavy") {
    if (f.boss) return true;
    if (this.tokens[kind] >= TOKENS[this.seaId][kind]) return false;
    this.tokens[kind]++;
    f.mind.tokens.push(kind);
    return true;
  }
}
