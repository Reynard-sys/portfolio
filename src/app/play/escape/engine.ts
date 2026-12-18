import { randomStream, sample } from "../voyage";
import { BOSS_BY_ID, BOSS_CONFIGS, getBossPhase, type BossConfig, type BossId, type BossMove } from "./bosses";
import {
  buildFloorBlueprint,
  type BossArenaSpec,
  type Checkpoint,
  type DashCrystal,
  type EnemyKind,
  type FloorBlueprint,
  type Lantern,
  type Ledge,
  type Point,
  type RetractSpike,
  type RisingHazardSpec,
  type Saw,
  type Signpost,
  type SpikeZone,
  type Spring,
  type Totem,
  type Updraft,
  type Wall,
} from "./levels";

export {
  BOSS_BY_ID,
  BOSS_CONFIGS,
  getBossPhase,
  type BossConfig,
  type BossId,
  type BossMove,
  type BossArenaSpec,
  type Checkpoint,
  type DashCrystal,
  type EnemyKind,
  type FloorBlueprint,
  type Lantern,
  type Ledge,
  type Point,
  type RetractSpike,
  type RisingHazardSpec,
  type Saw,
  type Signpost,
  type SpikeZone,
  type Spring,
  type Totem,
  type Updraft,
  type Wall,
};

export const floors = [
  ["Eternal Hell", "Scale the spiked prison chimney and face Blugori Alpha."],
  ["Frozen Hell", "Ascend the zigzag ice tower and duel Garmr of the Wolf Unit."],
  ["Blazing Hell", "Outrun rising lava up the vertical spire to Minorhinoceros."],
  ["Starvation Hell", "Drop into the sawblade pit, climb out, and hunt the Manticore."],
  ["Beast Hell", "Chain Dash Crystals across the sky-shaft to Awakened Minotaurus."],
  ["Crimson Hell", "Conquer the White Palace spire and best Vice Warden Hannyabal."],
  ["Gates of Justice", "The grand finale: survive Chief Warden Magellan’s Hell’s Judgment."],
];

export const fruits = {
  Rubber: "Gomu-Gomu: Long reach, high pogo bounce, and Red Hawk Haki strikes.",
  Flame: "Mera-Mera: Wide scorching sweeps, upward rocket, and Hiken blasts.",
  Ice: "Hie-Hie: Chilling blade, conjured solid ice barriers, and freezing novas.",
  Lightning: "Goro-Goro: Rapid Static combos, blink-dashes, and El Thor sky-bolts.",
};
export type Fruit = keyof typeof fruits;

export type FruitCombatSpec = {
  name: string;
  cadence: number;
  contact: number;
  reach: number;
  sideH: number;
  sideV: number;
  dmg: number;
  push: number;
  pogo: number;
  color: string;
  accent: string;
};

export const fruitStats: Record<Fruit, FruitCombatSpec> = {
  Rubber: {
    name: "Gomu-Gomu",
    cadence: 0.34,
    contact: 0.115,
    reach: 102,
    sideH: 22,
    sideV: 27,
    dmg: 2,
    push: 1.2,
    pogo: 680,
    color: "#ff4b6e",
    accent: "#ffd5df",
  },
  Flame: {
    name: "Mera-Mera",
    cadence: 0.36,
    contact: 0.12,
    reach: 82,
    sideH: 37,
    sideV: 38,
    dmg: 2,
    push: 0.5,
    pogo: 640,
    color: "#ff7238",
    accent: "#ffe074",
  },
  Ice: {
    name: "Hie-Hie",
    cadence: 0.32,
    contact: 0.115,
    reach: 85,
    sideH: 29,
    sideV: 32,
    dmg: 2,
    push: 0.5,
    pogo: 605,
    color: "#79ebff",
    accent: "#e8ffff",
  },
  Lightning: {
    name: "Goro-Goro",
    cadence: 0.24,
    contact: 0.085,
    reach: 88,
    sideH: 22,
    sideV: 25,
    dmg: 1,
    push: 0.4,
    pogo: 635,
    color: "#fff752",
    accent: "#9bf8ff",
  },
};

export const mates = [
  ["Patch", "Restore three hearts."],
  ["Saber", "Busoshoku Haki: slashes hit harder."],
  ["Pip", "Monarch Step: gain a third jump."],
  ["Fuse", "Crack the floor boss’s armor (−4 HP)."],
  ["Bells", "Gain 25 extra seconds."],
  ["Ash", "Faster fruit recovery & Haki refund on multi-hits."],
];

export type Pillar = { x: number; w: number; warn: number; active: number; y: number; color?: string };

export type BossBlast = {
  x: number;
  y: number;
  r: number;
  warn: number;
  active: number;
  color: string;
  kind: "cyclone" | "focus" | "tendril";
  dir?: number;
  width?: number;
  height?: number;
  dmg: number;
};

export type Enemy = Point & {
  kind: EnemyKind;
  bossId?: BossId;
  hp: number;
  max: number;
  dir: number;
  patrolMinX: number;
  patrolMaxX: number;
  large: boolean;
  hit: number;
  frozen: number;
  chill: number;
  burn: number;
  burnTick: number;
  stun: number;
  charge: number;
  push: number;
  windup: number;
  lunge: number;
  recovery: number;
  baseY: number;
  vy: number;
  parryStance: number;
  stagger: number;
  rolling?: boolean;
  sweepActive?: number;
};

export type Bolt = Point & {
  dx: number;
  dy: number;
  life: number;
  heavy: boolean;
  color?: string;
  ay?: number;
  turnRate?: number;
  bounces?: number;
  floorY?: number;
  dmg?: number;
  kind?: "normal" | "yoyo" | "boomerang" | "spiral" | "needle";
  originX?: number;
  originY?: number;
  age?: number;
  returnAt?: number;
  returning?: boolean;
  ang?: number;
  angVel?: number;
  radialSpd?: number;
  delay?: number;
};

export type Input = {
  dir: number;
  jump: boolean;
  hit: boolean;
  cast: boolean;
  aim?: number;
  jumpHeld?: boolean;
  dash?: boolean;
  heal?: boolean;
};

export type Cue =
  | "slash"
  | "cut"
  | "parry"
  | "pogo"
  | "clink"
  | "leap"
  | "dash"
  | "shadeDash"
  | "wallJump"
  | "hurt"
  | "heal"
  | "cast"
  | "break"
  | "telegraph"
  | "slam"
  | "stagger"
  | "crystal"
  | "spring"
  | "shutter"
  | "checkpoint"
  | "roar";

export const cadence = 0.32;
export const contactWindow = 0.115;

export type Impact = Point & {
  age: number;
  angle: number;
  color: string;
  kind?: "slash" | "parry" | "pogo" | "clink" | "roar" | "crystal";
};

export type SpellEffect = Point & {
  age: number;
  duration: number;
  fruit: Fruit;
  aim: number;
  dir: number;
  tier: 1 | 2;
  range: number;
};

export type ArenaState = "idle" | "locked" | "cleared";
export type State = "intro" | "play" | "pause" | "clear" | "lost" | "won";
export const limit = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

type SolidRect = { x: number; y: number; w: number; h: number; wall?: Wall; ledge?: Ledge };

// Authentic Hollow Knight (HeroController) Movement Constants
const RUN_SPEED = 330;
const GRAVITY = 2100;
const MAX_FALL = 880;
const JUMP_SPEED = -495;
const JUMP_HOLD_MAX = 0.15;
const DOUBLE_JUMP_SPEED = -460;
const DOUBLE_JUMP_HOLD_MAX = 0.115;
const WALL_SLIDE_SPEED = 140;
const WALL_JUMP_VX = 350;
const WALL_JUMP_VY = -495;
const WALL_JUMP_HOLD_MAX = 0.13;
const WALL_LOCK_TIME = 0.085;
const DASH_SPEED = 840;
const DASH_DURATION = 0.185;
const DASH_COOLDOWN = 0.56;
const SHADE_COOLDOWN = 1.5;

export function retractSpikeState(
  s: RetractSpike,
  t: number,
): { phase: "dormant" | "warn" | "active" | "retract"; ratio: number } {
  const cyc = (((t + s.phase) % s.period) + s.period) % s.period;
  const retractDur = 0.14;
  const dormantDur = Math.max(0.2, s.period - s.warnDur - s.activeDur - retractDur);
  if (cyc < dormantDur) return { phase: "dormant", ratio: 0 };
  if (cyc < dormantDur + s.warnDur) {
    return { phase: "warn", ratio: (cyc - dormantDur) / Math.max(0.01, s.warnDur) };
  }
  if (cyc < dormantDur + s.warnDur + s.activeDur) {
    const into = cyc - dormantDur - s.warnDur;
    return { phase: "active", ratio: Math.min(1, into / 0.06) };
  }
  const into = cyc - dormantDur - s.warnDur - s.activeDur;
  return { phase: "retract", ratio: Math.max(0, 1 - into / retractDur) };
}

function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - rx, rx + rw - x1, y1 - ry, ry + rh - y1];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-6) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

export class Escape {
  random: () => number;
  state: State = "intro";
  fruit: Fruit;
  level = 0;
  remaining = 390;
  elapsed = 0;
  local = 0;
  hp = 9;
  maxHp = 9;
  saved: number[] = [];
  kills = 0;
  deaths = 0;
  retries = 2;
  checkpoint = { hp: 9, saved: [] as number[], kills: 0, grit: 0 };
  midCheckpoint?: { x: number; y: number; hp: number; grit: number; saved: number[] };
  checkpointBanner = 0;

  blueprint!: FloorBlueprint;
  layout: Ledge[] = [];
  upperLayout: Ledge[] = [];
  ledges: Ledge[] = [];
  walls: Wall[] = [];
  lanterns: Lantern[] = [];
  totems: Totem[] = [];
  saws: Saw[] = [];
  retractSpikes: RetractSpike[] = [];
  crystals: DashCrystal[] = [];
  springs: Spring[] = [];
  updrafts: Updraft[] = [];
  signposts: Signpost[] = [];
  checkpoints: Checkpoint[] = [];
  pillars: Pillar[] = [];
  blasts: BossBlast[] = [];
  enemies: Enemy[] = [];
  bolts: Bolt[] = [];
  sparks: (Point & { life: number; color: string; word: string })[] = [];
  spells: SpellEffect[] = [];

  player = { x: 75, y: 800 };
  safePos: Point = { x: 75, y: 800 };
  private safeTimer = 0;
  vx = 0;
  vy = 0;
  face = 1;
  ground?: Ledge;
  air = 0;
  grace = 0;
  buffer = 0;
  jumpHold = 0;
  jumpVel = JUMP_SPEED;
  invincible = 0;
  hazardGrace = 0;

  swing = 0;
  swingDuration = cadence;
  aim = 0;
  combo = 1;
  staticStep = 0;
  private gritIcd = 0;
  freeze = 0;
  recoil = 0;
  shake = 0;

  dash = 0;
  dashDelay = 0;
  airDash = true;
  dashDir = 1;
  shadeCooldown = 0;
  shadeActive = false;

  wallSlide: -1 | 0 | 1 = 0;
  wallCoyote = 0;
  lastWallDir: -1 | 0 | 1 = 0;
  wallLock = 0;
  updraftCrest = 0;

  diveActive = false;
  diveTier: 1 | 2 = 2;
  spellLock = 0;

  grit = 0;
  focus = 0;
  cutJump = false;
  effects: Impact[] = [];
  cue: (cue: Cue, fruit?: Fruit) => void = () => {};

  private struck = new Set<Enemy>();
  private struckLanterns = new Set<Lantern>();
  private struckTotems = new Set<Totem>();
  private struckSaws = new Set<Saw>();
  private struckCrystals = new Set<DashCrystal>();
  private bounced = false;
  private queuedHit = 0;
  private queuedDash = 0;
  private queuedCast = 0;
  private queuedAim = 0;
  private alerted = false;

  // Dedicated Boss Arena & Composable 7-Boss FSM state
  activeArena?: BossArenaSpec;
  arenaState: ArenaState = "idle";
  shutterProgress = 0;
  bossIntroTimer = 0;
  activeBossConfig!: BossConfig;

  bossMove: BossMove = "idle";
  bossTimer = 0.65;
  bossSubPhase = 0;
  bossLastMove: BossMove = "idle";
  bossRepeat = 0;
  bossHits = 0;
  bossCombo = 0;
  bossComboDecay = 0;
  bossLastPhase = 1;
  bossDiveTargetX = 500;
  bossRoar = 0;
  private bossRollBounces = 0;
  private bossSweepStep = 0;
  private bossFeinted = false;
  private bossBurstCount = 0;
  private bossChainStep = 0;

  // Dynamic hazards
  hazard?: RisingHazardSpec;
  lavaY = 9999;
  private lavaActive = false;

  cooldown = 0;
  glow = 0;
  strike = 0;
  hunger = 0;
  collapse = 0;
  impactX = 0;
  wave = 0;
  key = false;
  mate = 0;
  captive?: Point;
  meats: Point[] = [];
  meat?: Point;
  width = 0;
  worldHeight = 580;
  gatePos: Point = { x: 0, y: 0 };
  reason = "";

  constructor(fruit: Fruit, seed: string) {
    this.random = randomStream(seed);
    this.fruit = fruit;
    this.prepare();
  }

  get gate(): number {
    return this.gatePos.x;
  }

  get spec(): FruitCombatSpec {
    return fruitStats[this.fruit];
  }

  get boss() {
    return this.level === 6;
  }

  get chief() {
    return this.enemies.find((e) => e.kind === "boss" && e.hp > 0);
  }

  get phase() {
    if (!this.chief || !this.activeBossConfig) return 0;
    return getBossPhase(this.activeBossConfig, this.chief.hp);
  }

  get danger() {
    if (this.hazard?.kind === "lava") return this.lavaY;
    return this.worldHeight + 120;
  }

  get cooldownMax() {
    return this.saved.includes(5) ? 1.7 : 2.65;
  }

  get shadeReady() {
    return this.shadeCooldown <= 0;
  }

  get cutting() {
    return this.swing > this.swingDuration - this.spec.contact;
  }

  private cloneLedge(l: Ledge): Ledge {
    return {
      ...l,
      h: l.h ?? 26,
      baseX: l.baseX ?? l.x,
      baseY: l.baseY ?? l.y,
      prevX: l.x,
      prevY: l.y,
      crumbleTimer: 0,
      respawnTimer: 0,
      broken: false,
    };
  }

  /** Returns all currently solid map AABBs (walls, active shutters, unbroken platforms/floors). */
  private getSolidRects(): SolidRect[] {
    const rects: SolidRect[] = [];
    for (const w of this.walls) {
      rects.push({ x: w.x, y: w.y, w: w.w, h: w.h, wall: w });
    }
    if (this.activeArena && this.shutterProgress > 0.15) {
      for (const sh of this.activeArena.shutters) {
        rects.push({ x: sh.x, y: sh.y, w: sh.w, h: sh.h * this.shutterProgress, wall: sh });
      }
    }
    for (const l of this.ledges) {
      if (l.broken) continue;
      rects.push({ x: l.x, y: l.y, w: l.w, h: l.h ?? 26, ledge: l });
    }
    return rects;
  }

  /** Line-of-sight check: returns true if a solid wall or solid platform blocks the segment (zero allocations). */
  private segmentBlocked(x1: number, y1: number, x2: number, y2: number): boolean {
    for (let i = 0; i < this.walls.length; i++) {
      const w = this.walls[i];
      if (segmentIntersectsRect(x1, y1, x2, y2, w.x + 1.5, w.y + 2, Math.max(1, w.w - 3), Math.max(1, w.h - 4))) {
        return true;
      }
    }
    if (this.activeArena && this.shutterProgress > 0.15) {
      const shutters = this.activeArena.shutters;
      for (let i = 0; i < shutters.length; i++) {
        const sh = shutters[i];
        const shH = sh.h * this.shutterProgress;
        if (segmentIntersectsRect(x1, y1, x2, y2, sh.x + 1.5, sh.y + 2, Math.max(1, sh.w - 3), Math.max(1, shH - 4))) {
          return true;
        }
      }
    }
    for (let i = 0; i < this.ledges.length; i++) {
      const l = this.ledges[i];
      if (l.broken) continue;
      const lh = l.h ?? 26;
      if (segmentIntersectsRect(x1, y1, x2, y2, l.x + 1.5, l.y + 2, Math.max(1, l.w - 3), Math.max(1, lh - 4))) {
        return true;
      }
    }
    return false;
  }

  /** Point-inside-solid test for projectiles and blinks (zero allocations). */
  private pointInSolid(x: number, y: number, pad = 2): SolidRect | undefined {
    for (let i = 0; i < this.walls.length; i++) {
      const w = this.walls[i];
      if (x >= w.x - pad && x <= w.x + w.w + pad && y >= w.y - pad && y <= w.y + w.h + pad) {
        return { x: w.x, y: w.y, w: w.w, h: w.h, wall: w };
      }
    }
    if (this.activeArena && this.shutterProgress > 0.15) {
      const shutters = this.activeArena.shutters;
      for (let i = 0; i < shutters.length; i++) {
        const sh = shutters[i];
        const shH = sh.h * this.shutterProgress;
        if (x >= sh.x - pad && x <= sh.x + sh.w + pad && y >= sh.y - pad && y <= sh.y + shH + pad) {
          return { x: sh.x, y: sh.y, w: sh.w, h: shH, wall: sh };
        }
      }
    }
    for (let i = 0; i < this.ledges.length; i++) {
      const l = this.ledges[i];
      if (l.broken) continue;
      const lh = l.h ?? 26;
      if (x >= l.x - pad && x <= l.x + l.w + pad && y >= l.y - pad && y <= l.y + lh + pad) {
        return { x: l.x, y: l.y, w: l.w, h: lh, ledge: l };
      }
    }
    return undefined;
  }

  prepare() {
    this.checkpoint = {
      hp: this.hp,
      saved: [...this.saved],
      kills: this.kills,
      grit: Math.min(3, this.grit),
    };
    this.midCheckpoint = undefined;
    this.blueprint = buildFloorBlueprint(this.level);
    this.layout = this.blueprint.ledges.map((l) => ({ ...l }));
    this.upperLayout = this.layout.filter((l) => l.upper);
    this.width = this.blueprint.worldWidth;
    this.worldHeight = this.blueprint.worldHeight;
    this.gatePos = { ...this.blueprint.gate };
    this.activeArena = this.blueprint.bossArena;
    this.activeBossConfig = BOSS_BY_ID[this.blueprint.bossArena.bossId] ?? BOSS_CONFIGS[this.level] ?? BOSS_CONFIGS[0];
    this.hazard = this.blueprint.hazard ? { ...this.blueprint.hazard } : undefined;

    if (!this.boss) {
      const available = mates.map((_, i) => i).filter((i) => !this.saved.includes(i));
      this.mate = available.length ? sample(available, 1, this.random)[0] : 0;
    }
    this.reset(false);
  }

  reset(useMidCheckpoint = false) {
    this.alerted = false;
    this.combo = 1;
    this.staticStep = 0;
    this.gritIcd = 0;
    this.local = 0;
    this.hp = useMidCheckpoint && this.midCheckpoint ? Math.max(5, this.midCheckpoint.hp) : this.checkpoint.hp;
    this.saved = useMidCheckpoint && this.midCheckpoint ? [...this.midCheckpoint.saved] : [...this.checkpoint.saved];
    this.kills = this.checkpoint.kills;
    this.grit = useMidCheckpoint && this.midCheckpoint ? this.midCheckpoint.grit : this.checkpoint.grit;

    const bp = this.blueprint;
    this.ledges = bp.ledges.map((l) => this.cloneLedge(l));
    this.walls = bp.walls.map((w) => ({
      ...w,
      spikeZones: w.spikeZones ? w.spikeZones.map((z) => ({ ...z })) : undefined,
    }));
    this.lanterns = bp.lanterns.map((l) => ({ ...l, hit: 0 }));
    this.totems = bp.totems.map((t) => ({ ...t, charges: Math.min(2, t.charges), hit: 0 }));
    this.saws = bp.saws.map((s) => ({ ...s, baseX: s.baseX ?? s.x, baseY: s.baseY ?? s.y }));
    this.retractSpikes = bp.retractSpikes.map((r) => ({ ...r }));
    this.crystals = bp.crystals.map((c) => ({ ...c, timer: 0 }));
    this.springs = bp.springs.map((sp) => ({ ...sp, anim: 0 }));
    this.updrafts = bp.updrafts.map((u) => ({ ...u }));
    this.signposts = bp.signposts.map((sg) => ({ ...sg }));
    this.checkpoints = bp.checkpoints.map((cp) => ({
      ...cp,
      activated: Boolean(
        useMidCheckpoint && this.midCheckpoint && Math.hypot(cp.x - this.midCheckpoint.x, cp.y - this.midCheckpoint.y) < 30,
      ),
    }));

    const spawnPos =
      useMidCheckpoint && this.midCheckpoint ? { x: this.midCheckpoint.x, y: this.midCheckpoint.y } : { ...bp.spawn };
    this.player = { ...spawnPos };
    this.safePos = { ...spawnPos };
    this.safeTimer = 0;
    this.ground = this.ledges.find(
      (l) => !l.broken && spawnPos.x >= l.x - 10 && spawnPos.x <= l.x + l.w + 10 && Math.abs(spawnPos.y - l.y) <= 8,
    );
    this.face = 1;
    this.invincible = 1.1;
    this.hazardGrace = 0;
    this.air =
      this.vx =
      this.vy =
      this.swing =
      this.cooldown =
      this.glow =
      this.strike =
      this.grace =
      this.buffer =
      this.jumpHold =
        0;
    this.jumpVel = JUMP_SPEED;
    this.swingDuration = this.spec.cadence;
    this.dash =
      this.dashDelay =
      this.recoil =
      this.shake =
      this.freeze =
      this.focus =
      this.aim =
      this.shadeCooldown =
      this.wallLock =
      this.wallCoyote =
      this.updraftCrest =
      this.spellLock =
      this.checkpointBanner =
        0;
    this.wallSlide = 0;
    this.lastWallDir = 0;
    this.shadeActive = false;
    this.diveActive = false;
    this.queuedHit = this.queuedCast = this.queuedDash = 0;
    this.cutJump = false;
    this.airDash = true;
    this.effects = [];
    this.spells = [];
    this.pillars = [];
    this.blasts = [];
    this.struck.clear();
    this.struckLanterns.clear();
    this.struckTotems.clear();
    this.struckSaws.clear();
    this.struckCrystals.clear();
    this.bolts = [];
    this.sparks = [];
    this.enemies = [];
    this.key = false;
    this.hunger = 9;
    this.collapse = 1.65;
    this.impactX = spawnPos.x;
    this.wave = 3.0;

    if (this.hazard?.kind === "lava") {
      this.lavaY =
        useMidCheckpoint && this.midCheckpoint
          ? Math.min(this.hazard.startY, this.midCheckpoint.y + 240)
          : this.hazard.startY;
      this.lavaActive = false;
    } else {
      this.lavaY = this.worldHeight + 140;
      this.lavaActive = false;
    }

    // Reset Boss Arena & FSM
    this.arenaState = "idle";
    this.shutterProgress = 0;
    this.bossIntroTimer = 0;
    this.bossMove = "idle";
    this.bossTimer = 0.6;
    this.bossSubPhase = 0;
    this.bossLastMove = "idle";
    this.bossRepeat = 0;
    this.bossHits = 0;
    this.bossCombo = 0;
    this.bossComboDecay = 0;
    this.bossLastPhase = 1;
    this.bossDiveTargetX = bp.bossArena.bossSpawn.x;
    this.bossRoar = 0;
    this.bossRollBounces = 0;
    this.bossSweepStep = 0;
    this.bossFeinted = false;
    this.bossBurstCount = 0;
    this.bossChainStep = 0;

    // Spawn floor enemies
    for (const ep of bp.enemies) {
      const hp = ep.hp ?? (ep.kind === "shield" ? 4 : ep.kind === "flyer" ? 3 : ep.kind === "beast" ? 4 : this.level >= 3 ? 4 : 2);
      this.enemies.push({
        kind: ep.kind,
        x: ep.x,
        y: ep.y,
        baseY: ep.y,
        vy: 0,
        dir: -1,
        hp,
        max: hp,
        patrolMinX: ep.patrolMinX,
        patrolMaxX: ep.patrolMaxX,
        large: false,
        frozen: 0,
        chill: 0,
        burn: 0,
        burnTick: 0,
        stun: 0,
        hit: 0,
        charge: ep.kind === "flyer" ? 1.5 : 1.0,
        push: 0,
        windup: 0,
        lunge: 0,
        recovery: ep.recovery ?? 0.55,
        parryStance: 0,
        stagger: 0,
      });
    }

    // Spawn this floor's dedicated Boss inside its clean Boss Arena
    const cfg = this.activeBossConfig;
    const bossHp = Math.max(12, cfg.hp - (!this.boss && this.saved.includes(3) ? 4 : 0));
    const arena = bp.bossArena;
    this.enemies.push({
      kind: "boss",
      bossId: cfg.id,
      x: arena.bossSpawn.x,
      y: cfg.flying ? arena.floorY - 125 : arena.bossSpawn.y,
      baseY: cfg.flying ? arena.floorY - 135 : arena.floorY,
      vy: 0,
      dir: -1,
      hp: bossHp,
      max: bossHp,
      patrolMinX: arena.x + 56,
      patrolMaxX: arena.x + arena.w - 56,
      large: true,
      frozen: 0,
      chill: 0,
      burn: 0,
      burnTick: 0,
      stun: 0,
      hit: 0,
      charge: 1.0,
      push: 0,
      windup: 0,
      lunge: 0,
      recovery: 0.38,
      parryStance: 0,
      stagger: 0,
    });

    this.captive = bp.captive && !this.saved.includes(this.mate) ? { ...bp.captive } : undefined;
    this.meats = bp.meat.map((m) => ({ ...m }));
    this.meat = this.meats[0];
  }

  next() {
    if (this.state !== "clear") return;
    this.level++;
    this.hp = Math.min(this.maxHp, this.hp + 1);
    this.prepare();
    this.state = "play";
  }

  retry() {
    if (this.state !== "lost" || this.retries <= 0 || this.remaining <= 0) return;
    this.retries--;
    this.reset(Boolean(this.midCheckpoint));
    this.hp = Math.min(this.maxHp, Math.max(6, this.hp));
    this.state = "play";
  }

  pop(p: Point, word: string, color = "#ffe665") {
    this.sparks.push({ x: p.x, y: p.y - 60, word, color, life: 0.68 });
  }

  hurt(reason: string, fall = false, amount = 1) {
    if (this.invincible > 0 && !fall) return;
    if (
      !fall &&
      this.hazardGrace > 0 &&
      (reason === "Crimson spikes" || reason === "Retracting spikes" || reason === "Spiked wall" || reason === "Buzzsaw")
    ) {
      return;
    }
    const dmg = Math.max(1, amount);
    this.hp = Math.max(0, this.hp - dmg);
    this.dash = this.focus = this.jumpHold = 0;
    this.shadeActive = false;
    this.diveActive = false;
    this.wallSlide = 0;
    this.freeze = dmg >= 2 ? 0.105 : 0.078;
    this.shake = dmg >= 2 ? 0.28 : 0.21;
    this.cue("hurt");
    if (!fall) {
      this.recoil = -this.face * 220;
      this.vy = -210;
      this.ground = undefined;
      this.hazardGrace = 0.32;
    }

    this.invincible = 1.1;
    this.pop(this.player, `−${dmg}`, dmg >= 2 ? "#ff3b6b" : "#ff7563");
    if (this.hp <= 0) {
      this.deaths++;
      this.reason = reason;
      this.state = "lost";
      return;
    }
    if (fall) {
      this.player = { x: limit(this.safePos.x, 24, this.width - 24), y: this.safePos.y };
      this.ground = this.ledges.find(
        (l) => !l.broken && this.player.x >= l.x - 10 && this.player.x <= l.x + l.w + 10 && Math.abs(this.player.y - l.y) <= 10,
      );
      this.recoil = this.vx = this.vy = this.air = 0;
      this.airDash = true;
      if (this.hazard?.kind === "lava") {
        this.lavaY = Math.min(this.hazard.startY, Math.max(this.lavaY, this.player.y + 220));
      }
    }
  }

  private registerBossHit(e: Enemy, fromSpell = false) {
    if (e.kind !== "boss" || e.hp <= 0) return;
    const cfg = this.activeBossConfig;
    if (e.stagger > 0) {
      e.stagger = 0;
      this.bossMove = "idle";
      this.bossTimer = 0.35;
      this.bossSubPhase = 0;
      if (!cfg.flying) e.vy = -380;
      e.push = -Math.sign(this.player.x - e.x || 1) * 260;
      this.pop(e, "PUNISH!", "#ffd85a");
      return;
    }
    const weight = fromSpell ? 2 : 1;
    this.bossHits += weight;
    this.bossCombo += weight;
    this.bossComboDecay = 1.65;
    if (this.bossCombo >= cfg.staggerCombo || this.bossHits >= cfg.staggerTotal) {
      this.bossHits = 0;
      this.bossCombo = 0;
      this.bossComboDecay = 0;
      e.stagger = cfg.staggerDur;
      e.windup = e.lunge = e.parryStance = 0;
      e.rolling = false;
      e.sweepActive = 0;
      this.bossMove = "stagger";
      this.bossTimer = cfg.staggerDur;
      this.bossSubPhase = 0;
      this.pillars = [];
      this.blasts = [];
      this.freeze = Math.max(this.freeze, 0.085);
      this.shake = 0.24;
      this.cue("stagger");
      this.effects.push({ x: e.x, y: e.y - 54, age: 0, angle: 0, color: "#ffd85a", kind: "roar" });
      this.pop(e, "STAGGERED!", "#69ffe6");
    }
  }

  wound(e: Enemy, n: number, fromSpell = false) {
    if (e.hp <= 0) return;
    const bonus = e.kind === "boss" && e.stagger > 0 ? 1 : 0;
    const total = n + bonus;
    e.hit = 0.13;
    this.effects.push({
      x: e.x,
      y: e.y - (e.large ? 48 : 26),
      angle: (this.aim * Math.PI) / 2 + (this.aim ? 0 : this.combo * 0.4),
      age: 0,
      color: e.hp <= total ? "#ffcb47" : this.spec.color,
      kind: "slash",
    });

    e.hp -= total;
    this.pop(e, "−" + total, bonus ? "#ffd85a" : "#ffe665");
    if (e.hp > 0) {
      this.registerBossHit(e, fromSpell);
      return;
    }
    this.kills++;
    this.cue("break");
    if (e.kind !== "boss") return;

    this.arenaState = "cleared";
    this.pillars = [];
    this.blasts = [];
    this.bolts = [];
    this.shake = 0.32;
    this.freeze = 0.1;
    if (this.boss) {
      this.state = "won";
      return;
    }
    this.key = true;
    this.pop(this.player, `${this.activeBossConfig.name} defeated!`, "#76ffdb");
  }

  private applyFruitStatus(e: Enemy, tier: 0 | 1 | 2) {
    if (e.hp <= 0) return;
    if (this.fruit === "Flame" || (this.fruit === "Rubber" && tier === 2)) {
      e.burn = Math.max(e.burn, tier === 2 ? 1.2 : 1.0);
      if (e.burnTick <= 0) e.burnTick = 0.85;
    }
    if (this.fruit === "Ice") {
      if (tier === 2) e.frozen = Math.max(e.frozen, e.kind === "boss" ? 0.85 : 2.0);
      else e.chill = Math.max(e.chill, 1.2);
    }
    if (this.fruit === "Lightning" && tier >= 2 && e.kind !== "boss") {
      e.stun = Math.max(e.stun, 0.35);
    }
  }

  /** Stepwise solid-safe blink so Lightning cannot clip through walls or solid blocks! */
  private safeBlinkX(dist: number) {
    const p = this.player;
    const step = 10 * Math.sign(dist);
    const steps = Math.floor(Math.abs(dist) / 10);
    for (let i = 0; i < steps; i++) {
      const cand = limit(p.x + step, 22, this.width - 22);
      if (this.pointInSolid(cand + Math.sign(dist) * 11, p.y - 22, 0)) break;
      p.x = cand;
    }
  }

  cast(aimOverride?: number) {
    const useAim = aimOverride ?? this.queuedAim;
    const p = this.player;
    const oldX = p.x;
    const oldY = p.y - 26;
    const maxIceY = this.worldHeight - 75;

    // Tier 2: Haki-Infused Directional Spell (costs 3 grit, respects solid walls/platforms!)
    if (this.grit >= 3 && this.spellLock <= 0) {
      this.grit -= 3;
      this.spellLock = 0.45;
      this.cooldown = Math.max(this.cooldown, 0.55);
      this.cue("cast", this.fruit);
      this.cutJump = false;
      this.jumpHold = 0;
      this.glow = 0.36;
      this.wallSlide = 0;

      const spellAim = useAim > 0 && this.ground ? 0 : useAim;
      this.invincible = Math.max(this.invincible, spellAim === 1 ? 0.48 : 0.3);
      this.ground = undefined;

      if (spellAim === 1) {
        this.diveActive = true;
        this.diveTier = 2;
        this.vy = this.fruit === "Lightning" ? 860 : this.fruit === "Ice" ? 760 : 800;
        this.vx = 0;
        this.spells.push({
          x: p.x,
          y: p.y - 24,
          age: 0,
          duration: 0.35,
          fruit: this.fruit,
          aim: 1,
          dir: this.face,
          tier: 2,
          range: 165,
        });
        return;
      }

      let hits = 0;
      let hitBoss = false;
      const range = this.fruit === "Rubber" ? 310 : this.fruit === "Flame" ? 260 : this.fruit === "Ice" ? 230 : 215;

      if (spellAim === -1) {
        if (this.fruit === "Flame") this.vy = -800;
        if (this.fruit === "Rubber") this.vy = -560;
        if (this.fruit === "Ice") {
          const shelf = this.cloneLedge({ x: p.x - 85, y: Math.min(p.y, maxIceY), w: 170, h: 22, ice: 2.4 });
          this.ledges.push(shelf);
          p.y = shelf.y;
          this.vy = 0;
          this.air = 0;
          this.ground = shelf;
        }
        if (this.fruit === "Lightning") this.vy = -260;
      } else {
        if (this.fruit === "Lightning") {
          this.safeBlinkX(this.face * 210);
          this.vy = -170;
        } else if (this.fruit === "Rubber") {
          this.vy = -310;
        } else if (this.fruit === "Ice") {
          const shelf = this.cloneLedge({
            x: limit(p.x + this.face * 95 - 85, 10, this.width - 180),
            y: Math.min(p.y, maxIceY),
            w: 170,
            h: 22,
            ice: 2.4,
          });
          this.ledges.push(shelf);
        } else if (this.fruit === "Flame") {
          this.vy = -260;
        }
      }

      this.spells.push({
        x: oldX,
        y: p.y - 28,
        age: 0,
        duration: 0.34,
        fruit: this.fruit,
        aim: spellAim,
        dir: this.face,
        tier: 2,
        range,
      });

      const dmg = this.fruit === "Ice" ? 4 : this.fruit === "Flame" ? 5 : 6;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (e.kind === "boss" && this.arenaState === "idle") continue;
        const dx = (e.x - oldX) * this.face;
        const dy = e.y - p.y;
        const inHit =
          spellAim === -1
            ? Math.abs(e.x - oldX) < (this.fruit === "Lightning" ? 105 : 175) && dy <= 55 && dy >= -260
            : Math.abs(dy) <= 145 && dx >= -65 && dx <= range;
        if (!inHit) continue;
        if (this.segmentBlocked(oldX, oldY, e.x, e.y - 28)) continue;
        hits++;
        if (e.kind === "boss") hitBoss = true;
        if (e.parryStance > 0) {
          e.parryStance = 0;
          this.pop(e, "GUARD BREAK!", "#69ffe6");
          this.wound(e, dmg + 2, true);
        } else {
          this.wound(e, dmg, true);
        }
        this.applyFruitStatus(e, 2);
      }

      if (this.saved.includes(5) && (hits >= 2 || hitBoss)) {
        this.grit = Math.min(9, this.grit + 1);
      }
      this.shake = Math.max(this.shake, 0.14);
      return;
    }

    // Tier 1: Traversal Fruit Cast (0 grit, NO free combat i-frames, blocked by solid geometry!)
    if (this.cooldown > 0) return;
    this.cue("cast", this.fruit);
    this.cutJump = false;
    this.jumpHold = 0;
    this.cooldown = this.cooldownMax;
    this.glow = 0.28;
    this.wallSlide = 0;
    this.ground = undefined;

    if (this.fruit === "Lightning") {
      this.safeBlinkX(this.face * 198);
      this.vy = -185;
    }
    if (this.fruit === "Flame") this.vy = -790;
    if (this.fruit === "Rubber") this.vy = -560;
    if (this.fruit === "Ice") {
      const shelf = this.cloneLedge({ x: p.x - 85, y: Math.min(p.y, maxIceY), w: 170, h: 22, ice: 2.2 });
      this.ledges.push(shelf);
      p.y = shelf.y;
      this.vy = 0;
      this.air = 0;
      this.ground = shelf;
    }

    this.spells.push({
      x: oldX,
      y: p.y - 28,
      age: 0,
      duration: 0.26,
      fruit: this.fruit,
      aim: 0,
      dir: this.face,
      tier: 1,
      range: this.fruit === "Rubber" ? 260 : 185,
    });

    for (const e of this.enemies) {
      if (e.hp <= 0 || Math.abs(e.y - p.y) > 145) continue;
      if (e.kind === "boss" && this.arenaState === "idle") continue;
      if (this.segmentBlocked(oldX, oldY, e.x, e.y - 28)) continue;
      const d = (e.x - oldX) * this.face;
      if (this.fruit === "Ice" && Math.abs(d) < 205) {
        e.chill = Math.max(e.chill, 1.5);
        e.frozen = Math.max(e.frozen, e.kind === "boss" ? 0.45 : 1.1);
        this.wound(e, 2, true);
      } else if (this.fruit === "Rubber" && d >= -65 && d < 285) this.wound(e, 3, true);
      else if (this.fruit === "Flame" && Math.abs(d) < 150) {
        this.wound(e, 3, true);
        this.applyFruitStatus(e, 1);
      } else if (this.fruit === "Lightning" && d >= -50 && d < 245) this.wound(e, 3, true);
    }
  }

  private resolveDiveSlam() {
    this.diveActive = false;
    const p = this.player;
    this.shake = 0.22;
    this.freeze = Math.max(this.freeze, 0.055);
    this.cue("slam");
    this.effects.push({ x: p.x, y: p.y - 12, age: 0, angle: 0, color: this.spec.color, kind: "roar" });

    if (this.fruit === "Ice") {
      const shelf = this.cloneLedge({ x: p.x - 90, y: Math.min(p.y, this.worldHeight - 60), w: 180, h: 22, ice: 2.5 });
      this.ledges.push(shelf);
    }

    const radius = this.fruit === "Ice" ? 210 : this.fruit === "Lightning" ? 175 : 155;
    const dmg = this.fruit === "Ice" ? 4 : this.fruit === "Flame" ? 5 : 6;
    let hits = 0;
    let hitBoss = false;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (e.kind === "boss" && this.arenaState === "idle") continue;
      if (Math.abs(e.x - p.x) <= radius && Math.abs(e.y - p.y) <= 105) {
        if (this.segmentBlocked(p.x, p.y - 24, e.x, e.y - 28)) continue;
        hits++;
        if (e.kind === "boss") hitBoss = true;
        if (e.parryStance > 0) {
          e.parryStance = 0;
          this.pop(e, "GUARD BREAK!", "#69ffe6");
        }
        this.wound(e, dmg, true);
        this.applyFruitStatus(e, 2);
      }
    }
    if (this.saved.includes(5) && (hits >= 2 || hitBoss)) {
      this.grit = Math.min(9, this.grit + 1);
    }
    if (this.fruit === "Rubber") {
      this.vy = -380;
      this.ground = undefined;
    }
  }

  private impact(p: Point, kind: "slash" | "parry" | "pogo" | "clink" | "crystal" = "slash") {
    this.freeze = Math.max(this.freeze, kind === "parry" ? 0.056 : kind === "pogo" || kind === "crystal" ? 0.034 : 0.04);
    if (kind === "parry" || kind === "clink") this.shake = Math.max(this.shake, 0.08);
    this.cue(kind === "slash" ? "cut" : kind);
    if (kind !== "slash") {
      this.effects.push({
        ...p,
        age: 0,
        angle: -0.6,
        color:
          kind === "clink"
            ? "#cbd7ff"
            : kind === "pogo"
              ? "#76ffdb"
              : kind === "crystal"
                ? "#7df9ff"
                : "#fff1a3",
        kind,
      });
    }
  }

  private bounce() {
    if (this.bounced) return;
    this.bounced = true;
    this.ground = undefined;
    this.wallSlide = 0;
    this.jumpHold = 0;
    this.air = 0;
    this.grace = 0;
    this.airDash = true;
    this.dashDelay = Math.min(this.dashDelay, 0.1);
    this.vy = -this.spec.pogo;
    this.cutJump = false;
    this.hazardGrace = Math.max(this.hazardGrace, 0.1);
  }

  private reaches(x: number, y: number, rx: number, ry: number) {
    const dx = x - this.player.x;
    const dy = y - (this.player.y - 28);
    const forward = this.aim ? dy * this.aim : dx * this.strike;
    const side = this.aim ? dx : dy;
    const half = this.aim ? ry : rx;
    const reach = this.spec.reach;
    const sidePad = this.aim ? this.spec.sideV : this.spec.sideH;
    return forward >= -half && forward <= reach + half && Math.abs(side) < sidePad + (this.aim ? rx : ry);
  }

  private activateCrystal(c: DashCrystal, fromDownSlash = false) {
    if (c.timer > 0) return;
    c.timer = c.cooldown;
    this.air = 0;
    this.airDash = true;
    this.dashDelay = 0;
    if (fromDownSlash) this.bounce();
    this.impact({ x: c.x, y: c.y }, "crystal");
    this.pop(c, "REFRESH", "#7df9ff");
  }

  private resolveBlade() {
    if (!this.cutting) return;
    const p = this.player;
    const px = p.x;
    const py = p.y - 26;
    const saber = this.saved.includes(1);
    let baseDmg = this.spec.dmg;
    let isStaticBurst = false;
    if (this.fruit === "Lightning") {
      isStaticBurst = this.staticStep % 2 === 0;
      baseDmg = isStaticBurst ? (saber ? 3 : 2) : saber ? 2 : 1;
    } else if (saber) {
      baseDmg += 1;
    }

    // Enemies & Bosses (strict solid line-of-sight check — NO hitting through walls/platforms!)
    for (const e of this.enemies) {
      if (e.hp <= 0 || this.struck.has(e)) continue;
      if (e.kind === "boss" && this.arenaState === "idle") continue;
      const height = e.kind === "boss" ? Math.round(58 * this.activeBossConfig.scale) : e.kind === "flyer" ? 40 : 50;
      const rx = e.kind === "boss" ? Math.round(18 * this.activeBossConfig.scale) : 17;
      const ty = e.y - height / 2;
      if (!this.reaches(e.x, ty, rx, height / 2)) continue;
      if (this.segmentBlocked(px, py, e.x, ty)) continue;
      this.struck.add(e);

      // Boss Parry Guard counter
      if (e.parryStance > 0) {
        e.parryStance = 0;
        this.impact({ x: e.x, y: e.y - 52 }, "clink");
        this.recoil = -this.strike * 240;
        this.pop(e, "COUNTER!", "#ff4b6e");
        const dir = Math.sign(p.x - e.x) || 1;
        e.dir = dir;
        if (e.bossId === "manticore") {
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3 + 0.25;
            this.bolts.push({
              x: e.x,
              y: e.y - 36,
              dx: Math.cos(a) * 250,
              dy: Math.sin(a) * 250,
              life: 2.2,
              heavy: false,
              color: "#ffd166",
            });
          }
        } else if (e.bossId === "magellan") {
          for (const side of [-1, 1]) {
            this.bolts.push({
              x: e.x,
              y: e.y - 22,
              dx: side * 380,
              dy: 0,
              life: 2.5,
              heavy: true,
              color: "#d580ff",
              dmg: 2,
            });
          }
        } else {
          e.lunge = 0.24;
          e.sweepActive = 0.24;
        }
        continue;
      }

      // Rolling Minorhinoceros deflects frontal slashes, downward pogo bounces safely & damages!
      if (e.rolling && this.aim !== 1) {
        this.impact({ x: e.x, y: e.y - 34 }, "clink");
        this.recoil = -this.strike * 230;
        this.pop(e, "POGO IT!", "#ff9d5c");
        continue;
      }

      // Riot Shielder frontal block
      const hittingFront = !this.aim && Math.sign(p.x - e.x) === e.dir;
      if (
        e.kind === "shield" &&
        hittingFront &&
        e.frozen <= 0 &&
        e.stun <= 0 &&
        e.lunge <= 0 &&
        e.recovery <= 0.45
      ) {
        this.impact({ x: e.x + e.dir * 16, y: e.y - 28 }, "clink");
        this.recoil = -this.strike * 220;
        e.push = this.strike * 70;
        this.pop(e, "BLOCKED", "#b4c9ff");
        continue;
      }

      this.wound(e, baseDmg);
      this.applyFruitStatus(e, 0);
      if (isStaticBurst && e.kind !== "boss") e.stun = Math.max(e.stun, 0.1);

      if (this.gritIcd <= 0) {
        this.grit = Math.min(9, this.grit + 1);
        this.gritIcd = 0.4;
      }

      if (this.aim === 1) {
        this.bounce();
        this.impact({ x: e.x, y: e.y - height * 0.6 }, "pogo");
      } else {
        this.impact(e, "slash");
      }

      if (!this.aim) {
        this.recoil = -this.strike * 110;
        const basePush = e.kind === "boss" ? 45 : 240;
        e.push = this.strike * basePush * this.spec.push;
      }
      if (!e.large) {
        e.windup = e.lunge = 0;
        e.recovery = 0.24;
      }
    }

    // Parry non-heavy bolts & pogo yo-yo/boomerang boss weapons!
    this.bolts = this.bolts.filter((b) => {
      if ((b.delay ?? 0) > 0) return true;
      const pogoableSpecial = (b.kind === "yoyo" || b.kind === "boomerang") && this.aim === 1;
      if (b.heavy && !pogoableSpecial) return true;
      if (!this.reaches(b.x, b.y, 11, 11)) return true;
      if (this.segmentBlocked(px, py, b.x, b.y)) return true;
      if (pogoableSpecial) {
        this.bounce();
        this.impact(b, "pogo");
        return true; // Pogo bounces off harpoon/boomerang without erasing it
      }
      this.impact(b, "parry");
      if (this.aim === 1) this.bounce();
      return false;
    });

    // Hit Haki/Soul Totems
    for (const t of this.totems) {
      if (t.charges <= 0 || this.struckTotems.has(t) || !this.reaches(t.x, t.y - 26, 20, 26)) continue;
      if (this.segmentBlocked(px, py, t.x, t.y - 26)) continue;
      this.struckTotems.add(t);
      t.charges--;
      t.hit = 0.2;
      this.grit = Math.min(9, this.grit + 1);
      this.impact({ x: t.x, y: t.y - 26 }, "parry");
      this.pop(t, "+1 Haki", "#69ffe6");
      if (this.aim === 1) this.bounce();
    }

    // Slash Dash Refill Crystals
    for (const c of this.crystals) {
      if (c.timer > 0 || this.struckCrystals.has(c) || !this.reaches(c.x, c.y, 22, 22)) continue;
      if (this.segmentBlocked(px, py, c.x, c.y)) continue;
      this.struckCrystals.add(c);
      this.activateCrystal(c, this.aim === 1);
    }

    // Down-slash Pogo on Buzzsaws, Hanging Lanterns, Active Retracting Spikes, Spiked Walls, Ledge Spikes
    if (this.aim === 1 && !this.bounced) {
      for (const s of this.saws) {
        if (this.struckSaws.has(s)) continue;
        const rp = (s.r + 8) * 0.85;
        if (!this.reaches(s.x, s.y, rp, rp)) continue;
        if (this.segmentBlocked(px, py, s.x, s.y)) continue;
        this.struckSaws.add(s);
        this.bounce();
        this.impact({ x: s.x, y: s.y }, "pogo");
        return;
      }
      for (const ln of this.lanterns) {
        if (this.struckLanterns.has(ln) || !this.reaches(ln.x, ln.y, 22, 22)) continue;
        if (this.segmentBlocked(px, py, ln.x, ln.y)) continue;
        this.struckLanterns.add(ln);
        ln.hit = 0.22;
        this.bounce();
        this.impact({ x: ln.x, y: ln.y }, "pogo");
        return;
      }
      for (const rs of this.retractSpikes) {
        if (rs.dir === "down") continue;
        const st = retractSpikeState(rs, this.local);
        if (st.phase !== "active") continue;
        if (!this.reaches(rs.x + rs.w / 2, rs.y - 12, rs.w / 2, 14)) continue;
        if (this.segmentBlocked(px, py, limit(px, rs.x + 6, rs.x + rs.w - 6), rs.y - 12)) continue;
        this.bounce();
        this.impact({ x: px, y: rs.y - 14 }, "pogo");
        return;
      }
      for (const l of this.ledges) {
        if (!l.spikes || l.broken || !this.reaches(l.x + l.w / 2, l.y - 20, 28, 12)) continue;
        if (this.segmentBlocked(px, py, l.x + l.w / 2, l.y - 16)) continue;
        this.bounce();
        this.impact({ x: l.x + l.w / 2, y: l.y - 24 }, "pogo");
        return;
      }
      for (const w of this.walls) {
        if (!w.spikeZones) continue;
        for (const z of w.spikeZones) {
          const midY = (z.y0 + z.y1) * 0.5;
          const halfH = (z.y1 - z.y0) * 0.5;
          const sx = z.side === "left" ? w.x - 8 : z.side === "right" ? w.x + w.w + 8 : w.x + w.w * 0.5;
          if (!this.reaches(sx, midY, 16, halfH)) continue;
          if (this.segmentBlocked(px, py, sx, limit(py + 30, z.y0, z.y1))) continue;
          this.bounce();
          this.impact({ x: sx, y: p.y + 16 }, "pogo");
          return;
        }
      }
    }
  }

  private updateBossFSM(e: Enemy, dt: number) {
    const cfg = this.activeBossConfig;
    const arena = this.activeArena!;
    const p = this.player;
    const dx = p.x - e.x;
    const absDx = Math.abs(dx);
    const phase = this.phase;
    const floorY = arena.floorY;
    const leftBound = arena.x + 56;
    const rightBound = arena.x + arena.w - 56;
    const phaseAccel = 1 - (phase - 1) * 0.1;
    const windupBase = Math.max(0.24, cfg.windup * phaseAccel);
    const recovBase = Math.max(0.26, cfg.recovery * phaseAccel);
    const heavyDmg = cfg.heavyDamage ? 2 : 1;

    // Dramatic phase transition roar
    if (phase > this.bossLastPhase) {
      this.bossLastPhase = phase;
      this.bossMove = "roar";
      this.bossTimer = 0.52;
      this.bossSubPhase = 0;
      e.windup = e.lunge = e.parryStance = 0;
      e.rolling = false;
      e.sweepActive = 0;
      this.bossRoar = 0.52;
      this.shake = 0.3;
      this.cue("roar");
      this.effects.push({ x: e.x, y: e.y - 60, age: 0, angle: 0, color: cfg.accent, kind: "roar" });
      const pName = cfg.phaseNames[phase - 1] ?? `PHASE ${phase}`;
      this.pop(e, pName.toUpperCase() + "!", cfg.accent);
    }

    if (this.bossRoar > 0) this.bossRoar = Math.max(0, this.bossRoar - dt);
    if (e.sweepActive && e.sweepActive > 0) e.sweepActive = Math.max(0, e.sweepActive - dt);
    if (this.bossComboDecay > 0) {
      this.bossComboDecay -= dt;
      if (this.bossComboDecay <= 0) this.bossCombo = 0;
    }

    if (this.bossIntroTimer > 0) {
      e.dir = Math.sign(dx) || -1;
      return;
    }

    // Kneeling Stagger (0 contact damage!)
    if (e.stagger > 0) {
      e.stagger -= dt;
      if (e.stagger <= 0) {
        this.bossMove = "idle";
        this.bossTimer = 0.32;
        if (!cfg.flying) e.vy = -380;
        e.push = -Math.sign(dx || 1) * 240;
      }
      return;
    }

    const chillScale = e.chill > 0 ? 0.65 : 1;
    const stepDt = dt * chillScale;
    this.bossTimer -= stepDt;

    if (this.bossMove === "roar") {
      if (this.bossTimer <= 0) {
        this.bossMove = "idle";
        this.bossTimer = 0.3;
      }
      return;
    }

    if (this.bossMove === "idle") {
      e.dir = Math.sign(dx) || 1;
      const moveSpd = (cfg.speed[Math.min(phase - 1, cfg.speed.length - 1)] ?? 96) * chillScale;
      e.x = limit(e.x + (e.dir * moveSpd + e.push) * dt, leftBound, rightBound);
      if (cfg.flying) {
        const hoverY = floorY - 140 + Math.sin(this.local * 2.6) * 26;
        e.y += (hoverY - e.y) * Math.min(1, dt * 4.5);
      }

      if (this.bossTimer <= 0) {
        const pool = cfg.movesByPhase[phase] ?? cfg.movesByPhase[1];
        const weighted = pool.map((m) => {
          let w = m.w;
          if (m.rangeMin && absDx < m.rangeMin) w *= 0.35;
          if (m.rangeMax && absDx > m.rangeMax) w *= 0.35;
          return { move: m.move, w };
        });
        const filtered = weighted.filter((item) => !(item.move === this.bossLastMove && this.bossRepeat >= 1));
        const activePool = filtered.length ? filtered : weighted;
        const totalW = activePool.reduce((s, a) => s + a.w, 0);
        let r = this.random() * totalW;
        let chosen: BossMove = activePool[0].move;
        for (const item of activePool) {
          r -= item.w;
          if (r <= 0) {
            chosen = item.move;
            break;
          }
        }
        this.bossRepeat = chosen === this.bossLastMove ? this.bossRepeat + 1 : 1;
        this.bossLastMove = chosen;
        this.bossMove = chosen;
        this.bossSubPhase = 0;
        this.bossRollBounces = 0;
        this.bossSweepStep = 0;
        this.bossFeinted = false;
        this.bossBurstCount = 0;
        this.bossChainStep = 0;
        e.dir = Math.sign(dx) || 1;

        if (chosen === "lunge" || chosen === "sweep" || chosen === "barrage") {
          e.windup = windupBase;
          this.bossTimer = e.windup;
          this.cue("telegraph");
        } else if (chosen === "leapSlam") {
          e.vy = cfg.flying ? -240 : -680;
          this.bossTimer = cfg.flying ? 0.25 : 0.34;
          this.cue("leap");
        } else if (chosen === "wallDive") {
          const goLeft = Math.abs(e.x - leftBound) < Math.abs(e.x - rightBound);
          this.bossDiveTargetX = goLeft ? leftBound + 12 : rightBound - 12;
          e.vy = -660;
          this.bossTimer = 0.32;
          this.cue("leap");
        } else if (chosen === "pillars") {
          // Sequentially tracked Grimm-style pillars (Manticore & Hannyabal)
          this.bossTimer = 0.12;
          this.bossBurstCount = 0;
          this.cue("telegraph");
        } else if (chosen === "parry") {
          e.parryStance = 0.54;
          this.bossTimer = 0.54;
          this.cue("telegraph");
        } else if (chosen === "special") {
          e.windup = windupBase * 1.1;
          this.bossTimer = e.windup;
          this.cue("telegraph");
          if (cfg.id === "hannyabal") {
            // Leap toward arena center for Pufferfish Ring!
            this.bossDiveTargetX = arena.x + arena.w * 0.5;
            e.vy = -560;
          }
        }
      }
      return;
    }

    // 1. CREATIVE SIGNATURE SPECIALS (Unique set-piece per boss!)
    if (this.bossMove === "special") {
      // Blugori Alpha: Hornet-style Yo-Yo Harpoon Chain (pogoable both ways!)
      if (cfg.id === "blugori") {
        if (this.bossSubPhase === 0) {
          e.windup = Math.max(0, this.bossTimer);
          if (this.bossTimer <= 0) {
            this.bossSubPhase = 1;
            this.bossTimer = 1.05;
            this.cue("dash");
            this.bolts.push({
              x: e.x + e.dir * 28,
              y: floorY - 34,
              dx: e.dir * 620,
              dy: 0,
              life: 1.4,
              heavy: true,
              color: "#60f6ff",
              dmg: 2,
              kind: "yoyo",
              originX: e.x,
              originY: floorY - 34,
              age: 0,
              returnAt: 0.48,
              returning: false,
            });
          }
        } else if (this.bossTimer <= 0) {
          this.bossMove = "idle";
          this.bossTimer = recovBase;
        }
        return;
      }

      // Garmr: Gossamer-Storm Subzero Frost Cyclone + twin ground waves
      if (cfg.id === "garmr") {
        if (this.bossSubPhase === 0) {
          e.windup = Math.max(0, this.bossTimer);
          if (this.bossTimer <= 0) {
            this.bossSubPhase = 1;
            this.bossTimer = 1.1;
            this.cue("roar");
            this.blasts.push({
              x: e.x,
              y: floorY - 46,
              r: 132,
              warn: 0.34,
              active: 0.78,
              color: "#9be8ff",
              kind: "cyclone",
              dmg: 2,
            });
            for (const side of [-1, 1]) {
              this.bolts.push({ x: e.x, y: floorY - 14, dx: side * 280, dy: 0, life: 2.4, heavy: false, color: "#9be8ff" });
            }
          }
        } else if (this.bossTimer <= 0) {
          this.bossMove = "idle";
          this.bossTimer = recovBase;
        }
        return;
      }

      // Minorhinoceros: Domino Caldera Fissures marching outward!
      if (cfg.id === "rhino") {
        if (this.bossSubPhase === 0) {
          e.windup = Math.max(0, this.bossTimer);
          if (this.bossTimer <= 0) {
            this.bossSubPhase = 1;
            this.bossTimer = 1.15;
            this.shake = 0.24;
            this.cue("slam");
            for (let i = 1; i <= 3; i++) {
              const delay = 0.34 + i * 0.2;
              for (const side of [-1, 1]) {
                const px = limit(e.x + side * i * 135, arena.x + 60, arena.x + arena.w - 60);
                this.pillars.push({ x: px, w: 52, warn: delay, active: 0.55, y: floorY, color: "#ff8c4e" });
              }
            }
          }
        } else if (this.bossTimer <= 0) {
          this.bossMove = "idle";
          this.bossTimer = recovBase;
        }
        return;
      }

      // Manticore Matriarch: Orbiting Spiral Dune Constellation!
      if (cfg.id === "manticore") {
        if (this.bossSubPhase === 0) {
          e.windup = Math.max(0, this.bossTimer);
          if (this.bossTimer <= 0) {
            this.bossSubPhase = 1;
            this.bossTimer = 0.85;
            this.cue("cast");
            const count = phase >= 2 ? 6 : 4;
            for (let i = 0; i < count; i++) {
              const a = (i * Math.PI * 2) / count;
              this.bolts.push({
                x: e.x + Math.cos(a) * 34,
                y: e.y - 34 + Math.sin(a) * 34,
                dx: Math.cos(a) * 160,
                dy: Math.sin(a) * 160,
                life: 3.0,
                heavy: false,
                color: "#ffd166",
                kind: "spiral",
                originX: e.x,
                originY: e.y - 34,
                ang: a,
                angVel: 2.35,
                radialSpd: 145,
                age: 0,
              });
            }
          }
        } else if (this.bossTimer <= 0) {
          this.bossMove = "idle";
          this.bossTimer = recovBase;
        }
        return;
      }

      // Minotaurus: Earthshaker Full-Floor Fissure Wave!
      if (cfg.id === "minotaurus") {
        if (this.bossSubPhase === 0) {
          e.windup = Math.max(0, this.bossTimer);
          if (this.bossTimer <= 0) {
            this.bossSubPhase = 1;
            this.bossTimer = 1.25;
            this.shake = 0.28;
            this.cue("slam");
            const dir = Math.sign(p.x - e.x) || 1;
            for (let i = 0; i < 5; i++) {
              const px = limit(e.x + dir * (110 + i * 155), arena.x + 64, arena.x + arena.w - 64);
              this.pillars.push({ x: px, w: 54, warn: 0.42 + i * 0.18, active: 0.55, y: floorY, color: "#9bf060" });
            }
          }
        } else if (this.bossTimer <= 0) {
          this.bossMove = "idle";
          this.bossTimer = recovBase;
        }
        return;
      }

      // Vice Warden Hannyabal: Grimm Pufferfish Center Fireball Ring!
      if (cfg.id === "hannyabal") {
        if (this.bossSubPhase === 0) {
          e.x += (this.bossDiveTargetX - e.x) * Math.min(1, dt * 8);
          e.y += (floorY - 128 - e.y) * Math.min(1, dt * 8);
          e.vy = 0;
          if (this.bossTimer <= 0) {
            this.bossSubPhase = 1;
            this.bossTimer = 0.05;
            this.bossBurstCount = 0;
            this.cue("roar");
          }
        } else if (this.bossSubPhase === 1) {
          e.vy = 0;
          e.y = floorY - 128;
          if (this.bossTimer <= 0) {
            this.bossBurstCount++;
            const highWave = this.bossBurstCount % 2 === 0;
            // Alternating high/low symmetrical streams (jumpable gaps!)
            for (const side of [-1, 1]) {
              const angles = highWave ? [-0.28, 0.05, 0.36] : [-0.14, 0.18, 0.44];
              for (const ang of angles) {
                this.bolts.push({
                  x: e.x + side * 24,
                  y: e.y - 24,
                  dx: side * Math.cos(ang) * 285,
                  dy: Math.sin(ang) * 285,
                  life: 2.6,
                  heavy: false,
                  color: "#ff4e72",
                });
              }
            }
            this.cue("cast");
            if (this.bossBurstCount >= 5) {
              this.bossSubPhase = 2;
              this.bossTimer = recovBase * 1.1;
            } else {
              this.bossTimer = 0.38;
            }
          }
        } else if (this.bossTimer <= 0) {
          this.bossMove = "idle";
          this.bossTimer = recovBase;
        }
        return;
      }

      // Chief Warden Magellan: Pure Vessel Expanding Focus Sphere + 4 Delayed Secondary Blasts!
      if (cfg.id === "magellan") {
        if (this.bossSubPhase === 0) {
          e.windup = Math.max(0, this.bossTimer);
          if (this.bossTimer <= 0) {
            this.bossSubPhase = 1;
            this.bossTimer = 1.45;
            this.cue("roar");
            const col = phase >= 3 ? "#ff3b6b" : "#d580ff";
            // Primary giant focus sphere centered on Magellan
            this.blasts.push({
              x: e.x,
              y: floorY - 56,
              r: 172,
              warn: 0.62,
              active: 0.45,
              color: col,
              kind: "focus",
              dmg: 2,
            });
            // 4 delayed secondary blasts scattered across arena
            for (let i = 0; i < 4; i++) {
              const bx = arena.x + 120 + ((arena.w - 240) * (i + 0.5)) / 4 + (this.random() * 60 - 30);
              const by = floorY - 55 - (i % 2) * 85;
              this.blasts.push({
                x: bx,
                y: by,
                r: 82,
                warn: 0.95 + i * 0.14,
                active: 0.36,
                color: col,
                kind: "focus",
                dmg: 2,
              });
            }
          }
        } else if (this.bossTimer <= 0) {
          this.bossMove = "idle";
          this.bossTimer = recovBase;
        }
        return;
      }
    }

    // 2. LUNGE (Creative per-boss charge moves!)
    if (this.bossMove === "lunge") {
      if (this.bossSubPhase === 0) {
        e.windup = Math.max(0, this.bossTimer);
        if (cfg.flying) e.y += (floorY - 38 - e.y) * Math.min(1, dt * 8);
        if (this.bossTimer <= 0) {
          this.bossSubPhase = 1;
          const dur = cfg.rollBounce ? 0.55 : cfg.id === "blugori" ? 0.38 : cfg.id === "hannyabal" ? 0.28 : 0.25;
          e.lunge = dur;
          e.rolling = Boolean(cfg.rollBounce);
          this.bossTimer = dur;
          this.cue("dash");
        }
      } else if (this.bossSubPhase === 1) {
        e.lunge = Math.max(0, this.bossTimer);
        const speed = cfg.id === "blugori" ? 600 : cfg.rollBounce ? 680 : 810 + phase * 42;
        const nextX = e.x + e.dir * speed * dt;
        const hitWall = nextX <= leftBound || nextX >= rightBound;
        e.x = limit(nextX, leftBound, rightBound);

        // Garmr: delayed erupting ice trail behind spear lunge!
        if (cfg.id === "garmr" && Math.floor(this.bossTimer * 12) !== Math.floor((this.bossTimer + stepDt) * 12)) {
          this.pillars.push({ x: e.x - e.dir * 26, w: 34, warn: 0.45, active: 0.42, y: floorY, color: "#9be8ff" });
        }
        // Manticore: low scorpion swoop drops vertical stinger needles behind!
        if (cfg.id === "manticore" && Math.floor(this.bossTimer * 10) !== Math.floor((this.bossTimer + stepDt) * 10)) {
          this.bolts.push({
            x: e.x - e.dir * 18,
            y: e.y - 36,
            dx: 0,
            dy: 320,
            delay: 0.35,
            life: 1.6,
            heavy: false,
            color: "#ffd166",
            kind: "needle",
          });
        }
        // Magellan: lingering corrosive venom trail
        if (cfg.id === "magellan" && Math.floor(this.bossTimer * 15) !== Math.floor((this.bossTimer + stepDt) * 15)) {
          this.bolts.push({
            x: e.x - e.dir * 20,
            y: floorY - 12,
            dx: 0,
            dy: 0,
            life: 0.85,
            heavy: false,
            color: phase >= 3 ? "#ff3b6b" : "#d580ff",
          });
        }

        if (hitWall && cfg.rollBounce && this.bossRollBounces < phase + 1) {
          this.bossRollBounces++;
          e.dir *= -1;
          this.bossTimer = 0.48;
          e.lunge = 0.48;
          if (this.bossRollBounces % 2 === 0) e.vy = -500;
          this.shake = 0.14;
          this.cue("slam");
        } else if (hitWall && cfg.id === "blugori") {
          // Wall-bonk drops 2 ceiling boulders!
          this.bossSubPhase = 2;
          e.lunge = 0;
          this.bossTimer = 0.72;
          this.shake = 0.2;
          this.cue("slam");
          for (const off of [-140, 140]) {
            this.bolts.push({
              x: limit(p.x + off, leftBound, rightBound),
              y: arena.y + 24,
              dx: 0,
              dy: 120,
              ay: 620,
              life: 1.8,
              heavy: true,
              color: "#60f6ff",
              dmg: 2,
            });
          }
          this.pop(e, "DAZED!", "#76ffdb");
        } else if (hitWall && cfg.id === "minotaurus" && phase >= 2 && this.bossChainStep === 0) {
          // Minotaurus rebounds off the wall into an aerial center dunk!
          this.bossChainStep = 1;
          this.bossMove = "leapSlam";
          this.bossSubPhase = 0;
          e.lunge = 0;
          e.vy = -680;
          this.bossTimer = 0.28;
          this.cue("leap");
          return;
        } else if (this.bossTimer <= 0) {
          e.rolling = false;
          e.lunge = 0;
          // Hannyabal Grimm Dash-Uppercut -> rises and explodes into 5 raining fireballs!
          if (cfg.id === "hannyabal") {
            this.bossSubPhase = 3;
            e.vy = -660;
            this.bossTimer = 0.3;
            e.sweepActive = 0.25;
            this.cue("slash");
            return;
          }
          // Magellan Phase 3: Double reverse Hydra lunge!
          if (cfg.id === "magellan" && phase >= 3 && this.bossChainStep === 0) {
            this.bossChainStep = 1;
            e.dir = Math.sign(p.x - e.x) || -e.dir;
            this.bossSubPhase = 0;
            e.windup = 0.22;
            this.bossTimer = 0.22;
            this.cue("telegraph");
            return;
          }
          this.bossSubPhase = 2;
          this.bossTimer = recovBase;
        }
      } else if (this.bossSubPhase === 3) {
        // Hannyabal Dash-Uppercut apex fireball burst!
        if (this.bossTimer <= 0) {
          this.bossSubPhase = 2;
          this.bossTimer = recovBase;
          this.cue("cast");
          for (let i = -2; i <= 2; i++) {
            this.bolts.push({
              x: e.x,
              y: e.y - 50,
              dx: i * 115,
              dy: -240 - Math.abs(i) * 35,
              ay: 740,
              life: 2.2,
              heavy: false,
              color: "#ff4e72",
            });
          }
        }
      } else if (this.bossTimer <= 0) {
        this.bossMove = "idle";
        this.bossTimer = recovBase * 0.85;
      }
      return;
    }

    // 3. SWEEP (Double Cleave / Minotaurus Fast-Fast-Delayed 3-Hit / Hannyabal Converging Boomerangs / Magellan Hell's Judgment Tendril Wave!)
    if (this.bossMove === "sweep") {
      if (this.bossSubPhase === 0) {
        e.windup = Math.max(0, this.bossTimer);
        if (this.bossTimer <= 0) {
          this.bossSubPhase = 1;
          this.bossTimer = 0.18;
          e.sweepActive = 0.18;
          this.cue("slash");

          if (cfg.id === "magellan") {
            // Hell's Judgment: Massive Pure Vessel Void-Tendril sweeping lower-arena wave!
            this.bossTimer = 0.95;
            this.shake = 0.26;
            this.cue("roar");
            this.blasts.push({
              x: e.x,
              y: floorY,
              r: 0,
              width: 680,
              height: 92,
              dir: e.dir,
              warn: 0.42,
              active: 0.72,
              color: "#ff3b6b",
              kind: "tendril",
              dmg: 2,
            });
            return;
          }

          const reach = cfg.id === "minotaurus" ? 175 : 152;
          e.x = limit(e.x + e.dir * 68, leftBound, rightBound);
          if (Math.sign(p.x - e.x || e.dir) === e.dir && Math.abs(p.x - e.x) < reach && Math.abs(p.y - e.y) < 92) {
            this.hurt(`${cfg.name} cleave`, false, heavyDmg);
          }

          if (cfg.id === "rhino") {
            // Molten horn flip sends rising crescent lava wave
            this.bolts.push({
              x: e.x + e.dir * 24,
              y: floorY - 24,
              dx: e.dir * 310,
              dy: -160,
              ay: 360,
              life: 2.0,
              heavy: true,
              color: "#ff8c4e",
              dmg: 2,
            });
          } else if (cfg.id === "hannyabal") {
            // Mantis-Lords style Twin Converging Boomerang Fire-Sickles!
            e.push = -e.dir * 320;
            for (const yOff of [26, 86]) {
              this.bolts.push({
                x: e.x + e.dir * 24,
                y: floorY - yOff,
                dx: e.dir * 420,
                dy: 0,
                life: 2.2,
                heavy: false,
                color: "#ff4e72",
                kind: "boomerang",
                originX: e.x,
                originY: floorY - yOff,
                age: 0,
                returnAt: 0.65,
                returning: false,
              });
            }
          } else if (cfg.id === "minotaurus" && this.bossSweepStep === 2) {
            // 3rd delayed finisher slam unleashes ground shockwaves!
            this.shake = 0.22;
            this.cue("slam");
            for (const side of [-1, 1]) {
              this.bolts.push({
                x: e.x,
                y: floorY - 14,
                dx: side * 340,
                dy: 0,
                life: 2.8,
                heavy: true,
                color: "#9bf060",
                dmg: 2,
              });
            }
          }
        }
      } else if (this.bossSubPhase === 1) {
        if (this.bossTimer <= 0) {
          const maxSteps = cfg.id === "minotaurus" ? 3 : cfg.id === "blugori" && phase >= 2 ? 2 : 1;
          this.bossSweepStep++;
          if (this.bossSweepStep < maxSteps) {
            e.dir = Math.sign(p.x - e.x) || e.dir;
            this.bossSubPhase = 0;
            // Fast-fast-DELAYED rhythm on Minotaurus 3rd hit!
            const nextWindup = cfg.id === "minotaurus" && this.bossSweepStep === 2 ? 0.36 : 0.2;
            e.windup = nextWindup;
            this.bossTimer = nextWindup;
            this.cue("telegraph");
          } else {
            this.bossSubPhase = 2;
            this.bossTimer = recovBase;
          }
        }
      } else if (this.bossTimer <= 0) {
        this.bossMove = "idle";
        this.bossTimer = recovBase * 0.85;
      }
      return;
    }

    // 4. LEAP SLAM (Twin Shockwaves / Manticore Mirage Fakeout / Minotaurus 6-Boulder Rain / Magellan Pure Vessel Soul Pillars!)
    if (this.bossMove === "leapSlam") {
      if (this.bossSubPhase === 0) {
        e.x = limit(e.x + Math.sign(p.x - e.x) * 230 * dt, leftBound, rightBound);
        if (this.bossTimer <= 0 || e.y <= floorY - 250) {
          this.bossSubPhase = 1;
          e.vy = 0;
          this.bossDiveTargetX = limit(p.x, leftBound + 20, rightBound - 20);
          this.bossTimer = windupBase * 0.92;
          this.cue("telegraph");
        }
      } else if (this.bossSubPhase === 1) {
        e.vy = 0;
        if (cfg.id === "manticore" && phase >= 2 && !this.bossFeinted && this.bossTimer <= windupBase * 0.45 && this.random() < 0.5) {
          this.bossFeinted = true;
          e.x = limit(p.x + (this.random() < 0.5 ? -145 : 145), leftBound + 20, rightBound - 20);
          this.bossDiveTargetX = limit(p.x, leftBound + 20, rightBound - 20);
          this.bossTimer = 0.26;
          this.effects.push({ x: e.x, y: e.y - 30, age: 0, angle: 0, color: cfg.accent, kind: "parry" });
        }
        if (this.bossTimer <= 0) {
          this.bossSubPhase = 2;
          e.vy = 840;
          this.bossTimer = 0.62;
        }
      } else if (this.bossSubPhase === 2) {
        e.x = limit(e.x + (this.bossDiveTargetX - e.x) * Math.min(1, dt * 8), leftBound, rightBound);
        if (e.y >= floorY) {
          e.y = floorY;
          e.vy = 0;
          this.bossSubPhase = 3;
          this.bossTimer = recovBase;
          this.shake = 0.24;
          this.cue("slam");

          if (cfg.id === "magellan") {
            // Pure Vessel Soul Pillars: evenly spaced arena-wide venom pillars with crisp safe gaps!
            const spacing = 168;
            const startOff = (e.x - arena.x) % spacing;
            for (let px = arena.x + 70 + (startOff % 84); px < arena.x + arena.w - 60; px += spacing) {
              this.pillars.push({
                x: px,
                w: 50,
                warn: 0.48,
                active: 0.65,
                y: floorY,
                color: phase >= 3 ? "#ff3b6b" : "#d580ff",
              });
            }
          } else {
            const waveSpeed = cfg.id === "blugori" ? 275 : 320 + phase * 18;
            for (const side of [-1, 1]) {
              this.bolts.push({
                x: e.x,
                y: floorY - 14,
                dx: side * waveSpeed,
                dy: 0,
                life: 3.2,
                heavy: true,
                color: cfg.accent,
                dmg: heavyDmg,
              });
            }
          }

          if (cfg.id === "rhino") {
            for (const off of [-115, 115]) {
              this.pillars.push({ x: limit(e.x + off, leftBound, rightBound), w: 50, warn: 0.52, active: 0.65, y: floorY, color: cfg.accent });
            }
          }
          if (cfg.slamDebris) {
            const count = phase >= 3 ? 6 : phase === 2 ? 5 : 3;
            for (let i = 0; i < count; i++) {
              const rx = arena.x + 90 + ((arena.w - 180) * (i + 0.5)) / count + (this.random() * 44 - 22);
              this.bolts.push({
                x: rx,
                y: arena.y + 20,
                dx: 0,
                dy: 140,
                ay: 560,
                delay: i * 0.08,
                life: 2.0,
                heavy: true,
                color: "#9bf060",
                dmg: 2,
              });
            }
          }
        }
      } else if (this.bossTimer <= 0) {
        this.bossMove = "idle";
        this.bossTimer = recovBase * 0.85;
      }
      return;
    }

    // 5. WALL DIVE (Garmr Double Ricochet Dive / Hannyabal Pinwheel Dive!)
    if (this.bossMove === "wallDive") {
      if (this.bossSubPhase === 0) {
        e.x += (this.bossDiveTargetX - e.x) * Math.min(1, dt * 10);
        if (this.bossTimer <= 0 || Math.abs(e.x - this.bossDiveTargetX) < 16) {
          this.bossSubPhase = 1;
          e.vy = 0;
          e.dir = e.x < arena.x + arena.w * 0.5 ? 1 : -1;
          this.bossDiveTargetX = limit(p.x, leftBound, rightBound);
          this.bossTimer = windupBase * 0.82;
          this.cue("telegraph");
        }
      } else if (this.bossSubPhase === 1) {
        e.vy = 0;
        if (this.bossTimer <= 0) {
          this.bossSubPhase = 2;
          this.bossTimer = 0.55;
          this.cue("dash");
        }
      } else if (this.bossSubPhase === 2) {
        const ang = Math.atan2(floorY - e.y, this.bossDiveTargetX - e.x);
        const spd = cfg.id === "hannyabal" ? 820 : 740;
        e.x = limit(e.x + Math.cos(ang) * spd * dt, leftBound, rightBound);
        e.y = Math.min(floorY, e.y + Math.max(300, Math.sin(ang) * spd) * dt);
        if (e.y >= floorY || this.bossTimer <= 0) {
          e.y = floorY;
          e.vy = 0;
          this.shake = 0.18;
          this.cue("slam");
          if (cfg.id === "hannyabal") {
            for (const side of [-1, 1]) {
              this.bolts.push({ x: e.x, y: floorY - 14, dx: side * 320, dy: 0, life: 2.6, heavy: true, color: cfg.accent, dmg: 2 });
            }
          }
          // Garmr Phase 2 chains a second opposite-wall ricochet dive!
          if (cfg.id === "garmr" && phase >= 2 && this.bossChainStep === 0) {
            this.bossChainStep = 1;
            const goLeft = e.x > arena.x + arena.w * 0.5;
            this.bossDiveTargetX = goLeft ? leftBound + 12 : rightBound - 12;
            this.bossSubPhase = 0;
            e.vy = -660;
            this.bossTimer = 0.3;
            this.cue("leap");
            return;
          }
          this.bossSubPhase = 3;
          this.bossTimer = recovBase;
        }
      } else if (this.bossTimer <= 0) {
        this.bossMove = "idle";
        this.bossTimer = recovBase * 0.85;
      }
      return;
    }

    // 6. BARRAGE (Garmr Grimm Alternating High-Low Spears / Rhino Mortar Rain / Manticore Homing / Minotaurus Bouncing Boulders / Magellan Pure Vessel 7-Dagger Fan!)
    if (this.bossMove === "barrage") {
      if (this.bossSubPhase === 0) {
        e.windup = Math.max(0, this.bossTimer);
        if (this.bossTimer <= 0) {
          this.bossSubPhase = 1;
          const a = Math.atan2(p.y - 26 - (e.y - 50), p.x - e.x);

          if (cfg.id === "garmr") {
            // Grimm Fire-Bats pattern: 4 staggered spears alternating LOW -> HIGH -> LOW -> HIGH!
            const count = phase >= 2 ? 4 : 3;
            for (let i = 0; i < count; i++) {
              const high = i % 2 === 1;
              this.bolts.push({
                x: e.x + e.dir * 20,
                y: floorY - (high ? 92 : 26),
                dx: e.dir * 330,
                dy: 0,
                delay: i * 0.2,
                life: 2.8,
                heavy: false,
                color: "#9be8ff",
              });
            }
          } else if (cfg.id === "rhino") {
            const count = phase >= 2 ? 7 : 5;
            for (let i = 0; i < count; i++) {
              const spd = 120 + i * 52;
              this.bolts.push({
                x: e.x,
                y: e.y - 54,
                dx: e.dir * spd,
                dy: -490 - (i % 3) * 45,
                ay: 840,
                delay: i * 0.06,
                life: 2.8,
                heavy: true,
                color: cfg.accent,
                dmg: 2,
              });
            }
          } else if (cfg.id === "manticore") {
            const count = 3 + phase;
            for (let i = 0; i < count; i++) {
              const offset = (i - (count - 1) / 2) * 0.3;
              this.bolts.push({
                x: e.x,
                y: e.y - 40,
                dx: Math.cos(a + offset) * 215,
                dy: Math.sin(a + offset) * 215,
                life: 3.0,
                heavy: false,
                color: cfg.accent,
                turnRate: 1.45,
              });
            }
          } else if (cfg.id === "minotaurus") {
            for (let i = 0; i < 5; i++) {
              this.bolts.push({
                x: e.x,
                y: floorY - 26,
                dx: e.dir * (175 + i * 56),
                dy: -380 - i * 28,
                ay: 820,
                bounces: 2,
                floorY,
                life: 3.0,
                heavy: false,
                color: cfg.accent,
              });
            }
          } else if (cfg.id === "magellan") {
            // Pure Vessel 7-Dagger Fan Arc (tuned for Shade Cloak dash-through!)
            const count = phase >= 2 ? 7 : 5;
            for (let i = 0; i < count; i++) {
              const frac = (i / (count - 1)) * 2 - 1;
              const ang = a + frac * 0.72;
              this.bolts.push({
                x: e.x,
                y: e.y - 54,
                dx: Math.cos(ang) * 320,
                dy: Math.sin(ang) * 320,
                delay: i * 0.04,
                life: 2.8,
                heavy: false,
                color: phase >= 3 ? "#ff3b6b" : "#d580ff",
              });
            }
          } else {
            for (let i = -2; i <= 2; i++) {
              this.bolts.push({
                x: e.x,
                y: e.y - 50,
                dx: Math.cos(a + i * 0.25) * 265,
                dy: Math.sin(a + i * 0.25) * 265,
                life: 2.8,
                heavy: false,
                color: cfg.accent,
              });
            }
          }
          this.bossTimer = recovBase;
        }
      } else if (this.bossTimer <= 0) {
        this.bossMove = "idle";
        this.bossTimer = recovBase * 0.85;
      }
      return;
    }

    // 7. SEQUENTIAL TRACKED PILLARS (Grimm Flame Pillars / Sirocco Sand Spires — rewards micro-walking & Focus heal!)
    if (this.bossMove === "pillars") {
      if (this.bossTimer <= 0) {
        this.bossBurstCount++;
        const px = limit(p.x, arena.x + 68, arena.x + arena.w - 68);
        this.pillars.push({ x: px, w: 54, warn: 0.56, active: 0.65, y: floorY, color: cfg.accent });
        this.cue("telegraph");
        if (this.bossBurstCount >= 4) {
          this.bossMove = "idle";
          this.bossTimer = 0.62;
        } else {
          this.bossTimer = 0.48;
        }
      }
      return;
    }

    // 8. PARRY STANCE
    if (this.bossMove === "parry") {
      e.parryStance = Math.max(0, this.bossTimer);
      if (this.bossTimer <= 0) {
        this.bossMove = "idle";
        this.bossTimer = recovBase * 0.85;
      }
    }
  }

  step(dt: number, input: Input) {
    if (this.state !== "play") return;

    // Input buffering stays active during hitstop freezes
    if (input.hit) {
      this.queuedHit = 0.11;
      this.queuedAim = input.aim ?? 0;
    }
    if (input.jump) this.buffer = 0.115;
    if (input.dash) this.queuedDash = 0.11;
    if (input.cast) {
      this.queuedCast = 0.105;
      this.queuedAim = input.aim ?? this.queuedAim;
    }

    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }

    this.effects = this.effects.filter((f) => (f.age += dt) < (f.kind === "roar" ? 0.44 : 0.22));
    this.spells = this.spells.filter((s) => (s.age += dt) < s.duration);
    this.shake = Math.max(0, this.shake - dt);
    this.dashDelay = Math.max(0, this.dashDelay - dt);
    this.shadeCooldown = Math.max(0, this.shadeCooldown - dt);
    this.dash = Math.max(0, this.dash - dt);
    if (this.dash <= 0) this.shadeActive = false;
    this.wallLock = Math.max(0, this.wallLock - dt);
    this.wallCoyote = Math.max(0, this.wallCoyote - dt);
    this.updraftCrest = Math.max(0, this.updraftCrest - dt);
    this.spellLock = Math.max(0, this.spellLock - dt);
    this.gritIcd = Math.max(0, this.gritIcd - dt);
    this.hazardGrace = Math.max(0, this.hazardGrace - dt);
    this.checkpointBanner = Math.max(0, this.checkpointBanner - dt);
    if (this.bossIntroTimer > 0) this.bossIntroTimer = Math.max(0, this.bossIntroTimer - dt);

    this.remaining -= dt;
    this.elapsed += dt;
    this.local += dt;
    if (this.remaining <= 0) {
      this.state = "lost";
      this.reason = "Execution bell";
      return;
    }

    this.invincible = Math.max(0, this.invincible - dt);
    this.swing = Math.max(0, this.swing - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.glow = Math.max(0, this.glow - dt);
    this.sparks = this.sparks.filter((f) => (f.life -= dt) > 0);
    for (const ln of this.lanterns) ln.hit = Math.max(0, ln.hit - dt);
    for (const t of this.totems) t.hit = Math.max(0, t.hit - dt);
    for (const c of this.crystals) c.timer = Math.max(0, c.timer - dt);
    for (const sp of this.springs) sp.anim = Math.max(0, sp.anim - dt);

    // Update Moving / Orbiting Buzzsaws
    for (const s of this.saws) {
      const bx = s.baseX ?? s.x;
      const by = s.baseY ?? s.y;
      const spd = s.speed ?? 1.8;
      const ph = s.phase ?? 0;
      if (s.axis === "x") s.x = bx + Math.sin(this.local * spd + ph) * (s.amp ?? 90);
      else if (s.axis === "y") s.y = by + Math.sin(this.local * spd + ph) * (s.amp ?? 80);
      else if (s.axis === "orbit") {
        const r = s.orbitR ?? s.amp ?? 85;
        s.x = bx + Math.cos(this.local * spd + ph) * r;
        s.y = by + Math.sin(this.local * spd + ph) * r;
      }
    }

    // Update dynamic ledges
    this.ledges = this.ledges.filter((l) => l.ice === undefined || (l.ice -= dt) > 0);
    for (const l of this.ledges) {
      l.prevX = l.x;
      l.prevY = l.y;
      if (l.moveAxis && l.baseX !== undefined && l.baseY !== undefined) {
        const offset = Math.sin(this.local * (l.moveSpeed ?? 1.5) + (l.movePhase ?? 0)) * (l.moveAmp ?? 40);
        if (l.moveAxis === "x") l.x = l.baseX + offset;
        else l.y = l.baseY + offset;
      }
      if (l.crumble) {
        if (l.broken) {
          l.respawnTimer = (l.respawnTimer ?? 0) - dt;
          if (l.respawnTimer <= 0) {
            l.broken = false;
            l.crumbleTimer = 0;
          }
        } else if ((l.crumbleTimer ?? 0) > 0) {
          l.crumbleTimer = (l.crumbleTimer ?? 0) - dt;
          if (l.crumbleTimer <= 0) {
            l.broken = true;
            l.respawnTimer = 2.4;
            if (this.ground === l) {
              this.ground = undefined;
              this.grace = Math.max(this.grace, 0.08);
            }
          }
        }
      }
    }
    if (this.ground && (!this.ledges.includes(this.ground) || this.ground.broken)) this.ground = undefined;

    const p = this.player;
    if (this.ground && this.ground.prevX !== undefined && this.ground.prevY !== undefined) {
      p.x += this.ground.x - this.ground.prevX;
      p.y += this.ground.y - this.ground.prevY;
    }

    // Boss Arena Lock-In Trigger & Shutter Animation
    if (this.activeArena) {
      const a = this.activeArena;
      if (this.arenaState === "idle") {
        const inY = p.y >= a.y - 20 && p.y <= a.y + a.h + 40;
        const crossed =
          a.enterFrom === "right"
            ? p.x <= a.triggerX && inY
            : a.enterFrom === "bottom"
              ? p.y <= a.triggerY && p.x >= a.x && p.x <= a.x + a.w
              : p.x >= a.triggerX && inY;
        if (crossed) {
          this.arenaState = "locked";
          this.bossIntroTimer = 1.0;
          this.bossMove = "roar";
          this.bossTimer = 0.85;
          this.cue("shutter");
          this.cue("roar");
          this.shake = 0.24;
          this.safePos = { x: limit(p.x + 28, a.x + 48, a.x + a.w - 48), y: a.floorY };
        }
      } else if (this.arenaState === "locked") {
        this.shutterProgress = Math.min(1, this.shutterProgress + dt / 0.16);
      } else if (this.arenaState === "cleared") {
        this.shutterProgress = Math.max(0, this.shutterProgress - dt / 0.24);
      }
    }

    if (input.dir && this.dash <= 0 && this.wallLock <= 0) this.face = input.dir;

    if (this.ground) {
      this.grace = 0.08;
      this.air = 0;
      this.airDash = true;
      this.wallSlide = 0;
      this.wallCoyote = 0;
      if (!this.ground.spikes && !this.ground.ice && !this.ground.crumble && !this.ground.moveAxis) {
        this.safeTimer += dt;
        if (this.safeTimer >= 0.12) {
          this.safePos = { x: limit(p.x, this.ground.x + 22, this.ground.x + this.ground.w - 22), y: this.ground.y };
        }
      }
    } else {
      this.grace -= dt;
      this.safeTimer = 0;
    }

    // Hollow Knight Dash-to-Jump Cancel (when grounded or wall-sliding!)
    if (this.dash > 0 && this.buffer > 0 && (this.ground || this.grace > 0 || this.wallSlide !== 0)) {
      this.dash = 0;
      this.shadeActive = false;
    }

    // Mothwing Cloak / Shade Cloak Dash
    if (this.queuedDash > 0 && this.dashDelay <= 0 && (this.ground || this.airDash || this.wallSlide !== 0)) {
      const fromWall = this.wallSlide;
      this.dash = DASH_DURATION;
      this.dashDelay = DASH_COOLDOWN;
      this.dashDir = fromWall !== 0 ? -fromWall : this.face;
      this.face = this.dashDir;
      if (!this.ground && fromWall === 0) this.airDash = false;
      this.ground = undefined;
      this.wallSlide = 0;
      this.wallCoyote = 0;
      this.jumpHold = 0;
      this.diveActive = false;
      this.swing = 0;
      this.recoil = 0;
      this.queuedDash = 0;
      this.vy = 0;
      if (this.shadeCooldown <= 0) {
        this.shadeCooldown = SHADE_COOLDOWN;
        this.shadeActive = true;
        this.invincible = Math.max(this.invincible, 0.22);
        this.cue("shadeDash");
      } else {
        this.shadeActive = false;
        this.cue("dash");
      }
    }

    let inUpdraft: Updraft | undefined;
    for (const u of this.updrafts) {
      if (p.x >= u.x && p.x <= u.x + u.w && p.y >= u.y && p.y - 36 <= u.y + u.h) {
        inUpdraft = u;
        break;
      }
    }

    if (this.dash <= 0) {
      // Authentic Hollow Knight: 100% instant horizontal snap (zero inertia!) on normal ground & air!
      if (this.wallLock <= 0 && !this.diveActive) {
        const targetVx = input.dir * RUN_SPEED * (inUpdraft ? 1.12 : 1);
        if (this.level === 1 && this.ground) {
          this.vx += (targetVx - this.vx) * Math.min(1, dt * 14);
        } else {
          this.vx = targetVx;
        }
      }

      // Authentic Hollow Knight Mantis Claw Wall-Jump (step-held variable height + crisp 0.085s lock!)
      const activeWall = this.wallSlide !== 0 ? this.wallSlide : this.wallCoyote > 0 ? this.lastWallDir : 0;
      if (this.buffer > 0 && activeWall !== 0 && !this.ground) {
        const kickDir = -activeWall;
        this.vx = kickDir * WALL_JUMP_VX;
        this.vy = WALL_JUMP_VY;
        this.jumpVel = WALL_JUMP_VY;
        this.jumpHold = input.jumpHeld === false ? 0 : WALL_JUMP_HOLD_MAX;
        this.face = kickDir;
        this.wallLock = WALL_LOCK_TIME;
        this.wallSlide = 0;
        this.wallCoyote = 0;
        this.buffer = 0;
        this.grace = 0;
        this.cutJump = true;
        this.air = 0;
        this.airDash = true;
        this.cue("wallJump");
      } else if (this.buffer > 0 && (this.grace > 0 || this.air < (this.saved.includes(2) ? 2 : 1))) {
        const isDouble = this.grace <= 0;
        if (isDouble) this.air++;
        this.buffer = this.grace = 0;
        this.jumpVel = isDouble ? DOUBLE_JUMP_SPEED : JUMP_SPEED;
        this.vy = this.jumpVel;
        this.jumpHold = input.jumpHeld === false ? 0 : isDouble ? DOUBLE_JUMP_HOLD_MAX : JUMP_HOLD_MAX;
        this.ground = undefined;
        this.diveActive = false;
        this.cutJump = true;
        this.cue("leap");
      } else if (this.cutJump && input.jumpHeld === false) {
        // Instant Hollow Knight early-release flat-top cancel!
        this.jumpHold = 0;
        this.vy = Math.max(-45, this.vy);
        this.cutJump = false;
      }

      // 4-Directional One Piece Basic Attack
      if (this.queuedHit > 0 && this.swing <= 0 && !this.diveActive) {
        this.queuedHit = 0;
        this.swingDuration = this.spec.cadence;
        this.swing = this.swingDuration;
        this.strike = this.face;
        this.aim = this.queuedAim > 0 && this.ground ? 0 : this.queuedAim;
        this.combo *= -1;
        this.staticStep++;
        this.bounced = false;
        this.struck.clear();
        this.struckLanterns.clear();
        this.struckTotems.clear();
        this.struckSaws.clear();
        this.struckCrystals.clear();
        this.cue("slash", this.fruit);
      }
      this.resolveBlade();

      // Dual-Tier Devil Fruit Cast
      if (this.queuedCast > 0 && (this.cooldown <= 0 || (this.grit >= 3 && this.spellLock <= 0))) {
        this.cast(this.queuedAim);
        this.queuedCast = 0;
      }

      // Willpower Focus Heal
      if (
        input.heal &&
        this.grit >= 3 &&
        this.hp < this.maxHp &&
        this.ground &&
        !input.dir &&
        this.swing <= 0 &&
        !this.diveActive
      ) {
        this.focus += dt;
        if (this.focus >= 0.85) {
          this.grit -= 3;
          this.hp++;
          if (this.level === 3) this.hunger = Math.min(14, this.hunger + 4);
          this.focus = 0;
          this.pop(p, "+1", "#60ffe7");
          this.cue("heal");
        }
      } else {
        this.focus = 0;
      }

      // Hollow Knight Step-Hold Gravity / Updraft / Wall-Slide
      if (inUpdraft && !this.diveActive) {
        this.jumpHold = 0;
        const damp = this.vy > 180 ? 10.5 : 6.5;
        this.vy += (inUpdraft.strength - this.vy) * (1 - Math.exp(-damp * dt));
        this.updraftCrest = 0.14;
      } else if (this.jumpHold > 0 && input.jumpHeld !== false && !this.diveActive) {
        this.jumpHold -= dt;
        this.vy = this.jumpVel;
      } else {
        this.jumpHold = 0;
        const crestScale = this.updraftCrest > 0 && this.vy < -140 ? 0.65 : 1;
        this.vy = Math.min(MAX_FALL, this.vy + GRAVITY * crestScale * dt);
      }
      if (this.wallSlide !== 0 && this.vy > WALL_SLIDE_SPEED) {
        this.vy = WALL_SLIDE_SPEED;
      }
    } else {
      this.focus = 0;
      this.jumpHold = 0;
      this.vy = 0;
      this.vx = this.dashDir * DASH_SPEED;
    }

    this.queuedHit = Math.max(0, this.queuedHit - dt);
    this.queuedCast = Math.max(0, this.queuedCast - dt);
    this.queuedDash = Math.max(0, this.queuedDash - dt);
    this.buffer = Math.max(0, this.buffer - dt);
    if (this.state !== "play") return;

    // ═══════════════════════════════════════════════════════════════
    // 100% SOLID 2-AXIS AABB RESOLUTION (Walls + Shutters + Solid Platforms!)
    // ═══════════════════════════════════════════════════════════════
    const solidRects = this.getSolidRects();
    const halfW = 11;
    const bodyTop = p.y - 44;
    const bodyBot = p.y - 3;
    const bodyMidY = p.y - 24;

    const isSpikedAt = (w: Wall | undefined, side: "left" | "right", yPos: number) => {
      if (!w?.spikeZones) return false;
      return w.spikeZones.some((z) => (z.side === side || z.side === "both") && yPos >= z.y0 - 4 && yPos <= z.y1 + 4);
    };

    // PASS 1: Horizontal X movement & solid side collision
    const prevX = p.x;
    let resolvedX = limit(prevX + (this.vx + this.recoil) * dt, 18, this.width - 18);
    let touchingWall: -1 | 0 | 1 = 0;

    for (const r of solidRects) {
      // Ignore floors whose top is at or below player's feet (walk across flush seams cleanly!)
      if (bodyBot <= r.y + 1 || bodyTop >= r.y + r.h - 1) continue;
      const climbable = Boolean(r.wall) || r.h >= 60;

      if (prevX + halfW <= r.x + 6 && resolvedX + halfW >= r.x) {
        resolvedX = r.x - halfW;
        this.vx = Math.min(0, this.vx);
        if (this.dash > 0 && this.dashDir > 0) {
          this.dash = 0;
          this.shadeActive = false;
        }
        if (!this.ground && climbable && !isSpikedAt(r.wall, "left", bodyMidY)) touchingWall = 1;
      } else if (prevX - halfW >= r.x + r.w - 6 && resolvedX - halfW <= r.x + r.w) {
        resolvedX = r.x + r.w + halfW;
        this.vx = Math.max(0, this.vx);
        if (this.dash > 0 && this.dashDir < 0) {
          this.dash = 0;
          this.shadeActive = false;
        }
        if (!this.ground && climbable && !isSpikedAt(r.wall, "right", bodyMidY)) touchingWall = -1;
      } else if (!this.ground && this.dash <= 0 && climbable) {
        if (Math.abs(resolvedX + halfW - r.x) <= 4 && input.dir >= 0 && !isSpikedAt(r.wall, "left", bodyMidY)) {
          touchingWall = 1;
        } else if (
          Math.abs(resolvedX - halfW - (r.x + r.w)) <= 4 &&
          input.dir <= 0 &&
          !isSpikedAt(r.wall, "right", bodyMidY)
        ) {
          touchingWall = -1;
        }
      }
    }

    p.x = resolvedX;
    this.recoil *= Math.exp(-dt * 12);

    // Silky Hollow Knight Mantis Claw Wall-Slide latch (even while slight upward momentum!)
    if (!this.ground && this.dash <= 0 && touchingWall !== 0 && this.vy > -120 && !this.diveActive && this.wallLock <= 0) {
      this.wallSlide = touchingWall;
      this.lastWallDir = touchingWall;
      this.wallCoyote = 0.09;
      if (this.vy > WALL_SLIDE_SPEED) this.vy = WALL_SLIDE_SPEED;
      this.air = 0;
      this.airDash = true;
    } else {
      this.wallSlide = 0;
    }

    // PASS 2: Vertical Y movement & solid top/bottom collision (ZERO jumping up through platforms!)
    const lastY = p.y;
    p.y += this.vy * dt;
    this.ground = undefined;

    if (this.vy < 0) {
      // Moving upward: solid ceiling bonk against ALL solid walls & platforms!
      for (const r of solidRects) {
        if (p.x + halfW <= r.x + 2 || p.x - halfW >= r.x + r.w - 2) continue;
        const rectBottom = r.y + r.h;
        if (lastY - 44 >= rectBottom - 6 && p.y - 44 < rectBottom) {
          // 7px edge corner-correction so jumping near a ledge corner feels silky!
          if (p.x + halfW - r.x <= 7) {
            p.x = r.x - halfW;
          } else if (r.x + r.w - (p.x - halfW) <= 7) {
            p.x = r.x + r.w + halfW;
          } else {
            p.y = rectBottom + 44;
            this.vy = 0;
            this.jumpHold = 0;
            this.cutJump = false;
          }
        }
      }
    } else if (this.dash <= 0) {
      // Moving downward: solid landing on ALL ledges AND wall tops!
      for (const r of solidRects) {
        if (p.x + halfW <= r.x + 1 || p.x - halfW >= r.x + r.w - 1) continue;
        if (lastY <= r.y + 8 && p.y >= r.y) {
          p.y = r.y;
          this.vy = 0;
          this.wallSlide = 0;
          if (r.ledge) {
            this.ground = r.ledge;
            if (r.ledge.crumble && (!r.ledge.crumbleTimer || r.ledge.crumbleTimer <= 0)) {
              r.ledge.crumbleTimer = 0.42;
            }
            if (r.ledge.spikes && Math.abs(p.x - r.ledge.x - r.ledge.w / 2) < 24) {
              this.hurt("Crimson spikes");
            }
          } else {
            // Standing on top of a solid stone wall counts as grounded!
            this.ground = { x: r.x, y: r.y, w: r.w, h: r.h };
          }
          if (this.diveActive) {
            this.resolveDiveSlam();
          }
          break;
        }
      }
    }
    p.y = Math.max(46, p.y);

    // Touch Dash Refill Crystals
    for (const c of this.crystals) {
      if (c.timer <= 0 && Math.hypot(p.x - c.x, p.y - 22 - c.y) <= 26) {
        this.activateCrystal(c, false);
      }
    }

    // Touch Bounce Springs
    for (const sp of this.springs) {
      if (sp.anim > 0.08) continue;
      if (Math.abs(p.x - sp.x) > 22 || Math.abs(p.y - 16 - sp.y) > 22) continue;
      if (sp.dir === "up" && this.vy >= -80) {
        this.vy = -920;
        this.jumpHold = 0;
        this.ground = undefined;
        this.wallSlide = 0;
        this.diveActive = false;
        this.cutJump = false;
        this.air = 0;
        this.airDash = true;
        this.dashDelay = 0;
        sp.anim = 0.22;
        this.freeze = Math.max(this.freeze, 0.026);
        this.cue("spring");
      } else if (sp.dir === "left" || sp.dir === "right") {
        const nd = sp.dir === "right" ? 1 : -1;
        this.vx = nd * 580;
        this.vy = -580;
        this.jumpHold = 0;
        this.face = nd;
        this.wallLock = 0.1;
        this.ground = undefined;
        this.wallSlide = 0;
        this.air = 0;
        this.airDash = true;
        this.dashDelay = 0;
        sp.anim = 0.22;
        this.cue("spring");
      }
    }

    // Touch Mid-Floor Safe Cell Checkpoints
    for (const cp of this.checkpoints) {
      if (!cp.activated && Math.abs(p.x - cp.x) < 38 && Math.abs(p.y - cp.y) < 52) {
        cp.activated = true;
        this.midCheckpoint = {
          x: cp.x,
          y: cp.y,
          hp: Math.min(this.maxHp, this.hp + 1),
          grit: this.grit,
          saved: [...this.saved],
        };
        if (this.hp < this.maxHp) this.hp++;
        this.checkpointBanner = 1.6;
        this.cue("checkpoint");
        this.pop(cp, "CHECKPOINT", "#69ffe6");
      }
    }

    // Forgiving Hazard Hurtbox (14x30 inset inside 22x44 solid collider)
    const hLeft = p.x - 7;
    const hRight = p.x + 7;
    const hTop = p.y - 39;
    const hBot = p.y - 9;

    for (const s of this.saws) {
      const rKill = s.r * 0.73;
      const cx = limit(s.x, hLeft, hRight);
      const cy = limit(s.y, hTop, hBot);
      if (Math.hypot(s.x - cx, s.y - cy) < rKill) {
        this.hurt("Buzzsaw", false, 2);
        break;
      }
    }

    for (const rs of this.retractSpikes) {
      const st = retractSpikeState(rs, this.local);
      if (st.phase !== "active") continue;
      const sx0 = rs.x + 4;
      const sx1 = rs.x + rs.w - 4;
      const sy0 = rs.dir === "down" ? rs.y : rs.y - 14;
      const sy1 = rs.dir === "down" ? rs.y + 14 : rs.y;
      if (hRight > sx0 && hLeft < sx1 && hBot > sy0 && hTop < sy1) {
        this.hurt("Retracting spikes", false, 1);
        break;
      }
    }

    for (const w of this.walls) {
      if (!w.spikeZones) continue;
      for (const z of w.spikeZones) {
        const zy0 = z.y0 + 6;
        const zy1 = z.y1 - 6;
        if (hBot <= zy0 || hTop >= zy1) continue;
        if ((z.side === "left" || z.side === "both") && hRight > w.x - 10 && hLeft < w.x + 2) {
          this.hurt("Spiked wall", false, 1);
          this.recoil = -240;
        } else if ((z.side === "right" || z.side === "both") && hLeft < w.x + w.w + 10 && hRight > w.x + w.w - 2) {
          this.hurt("Spiked wall", false, 1);
          this.recoil = 240;
        }
      }
    }

    // Rubber-banded Rising Lava (Floor 2 Blazing Hell)
    if (this.hazard?.kind === "lava") {
      if (p.y <= this.hazard.triggerY) this.lavaActive = true;
      if (this.lavaActive && this.arenaState === "idle") {
        const gap = this.lavaY - p.y;
        const speed = gap > 380 ? this.hazard.riseSpeed * 2.1 : gap < 130 ? this.hazard.riseSpeed * 0.55 : this.hazard.riseSpeed;
        this.lavaY = Math.max(this.hazard.minY, this.lavaY - speed * dt);
        if (this.lavaY - p.y > this.hazard.maxLagDist) {
          this.lavaY = Math.max(this.hazard.minY, p.y + this.hazard.maxLagDist);
        }
      }
    }

    if (p.y > this.worldHeight + 40) {
      this.hurt("Fell into the abyss", true, 1);
      return;
    }
    if (p.y > this.danger) {
      this.hurt("Molten lava", true, 1);
    }

    // Magellan Phase 3 periodic Ceiling Justice Beams (clean flat floor!)
    if (this.activeBossConfig?.id === "magellan" && this.phase === 3 && this.arenaState === "locked" && this.activeArena) {
      this.collapse -= dt;
      if (this.collapse <= 0) {
        this.collapse = 1.7;
        this.bolts.push({
          x: this.impactX,
          y: this.activeArena.y + 8,
          dx: 0,
          dy: 540,
          life: 1.4,
          heavy: true,
          color: "#ff4b6e",
          dmg: 2,
        });
      } else if (this.collapse > 0.85) {
        this.impactX = limit(p.x, this.activeArena.x + 56, this.activeArena.x + this.activeArena.w - 56);
      }
    }

    // Update Active Boss Pillars
    this.pillars = this.pillars.filter((pl) => {
      if (pl.warn > 0) {
        pl.warn -= dt;
        if (pl.warn <= 0) this.cue("slam");
        return true;
      }
      pl.active -= dt;
      if (Math.abs(p.x - pl.x) < pl.w * 0.44 && p.y > pl.y - 255 && p.y <= pl.y + 10) {
        this.hurt(`${this.activeBossConfig.name} pillar`, false, 2);
      }
      return pl.active > 0;
    });

    // Update Creative Boss Blasts (Frost Cyclone, Magellan Focus Spheres, Hell's Judgment Tendril Wave!)
    this.blasts = this.blasts.filter((bl) => {
      if (bl.warn > 0) {
        bl.warn -= dt;
        if (bl.warn <= 0) {
          this.cue("slam");
          this.shake = Math.max(this.shake, 0.2);
        }
        return true;
      }
      bl.active -= dt;
      if (bl.kind === "tendril") {
        const d = bl.dir ?? 1;
        const w = bl.width ?? 680;
        const h = bl.height ?? 92;
        const x0 = d > 0 ? bl.x : bl.x - w;
        const x1 = d > 0 ? bl.x + w : bl.x;
        if (hRight > x0 && hLeft < x1 && hBot > bl.y - h && hTop < bl.y) {
          this.hurt("Hell's Judgment", false, bl.dmg);
        }
      } else {
        const dist = Math.hypot(p.x - bl.x, p.y - 24 - bl.y);
        if (dist < bl.r - 10) {
          this.hurt(`${this.activeBossConfig.name} blast`, false, bl.dmg);
        }
      }
      return bl.active > 0;
    });

    if (this.level === 3 && (this.hunger -= dt) < 0) {
      this.hunger = 9;
      this.hurt("Starvation");
    }
    if (this.state !== "play") return;

    // Pickups (Captive Mate & Meats)
    const near = (q: Point) => Math.abs(q.x - p.x) < 44 && Math.abs(q.y - p.y + 22) < 55;
    if (this.captive && near(this.captive)) {
      this.saved.push(this.mate);
      this.captive = undefined;
      if (this.mate === 0) this.hp = Math.min(this.maxHp, this.hp + 3);
      if (this.mate === 4) this.remaining += 25;
      if (this.mate === 3 && this.chief) this.chief.hp = Math.max(1, this.chief.hp - 4);
      this.pop(p, mates[this.mate][0] + " joined!", "#69ffe6");
    }
    this.meats = this.meats.filter((m) => {
      if (!near(m)) return true;
      this.hp = Math.min(this.maxHp, this.hp + 1);
      this.hunger = 14;
      this.pop(p, "Feast! +1");
      return false;
    });
    this.meat = this.meats[0];

    if (p.x >= 98) this.alerted = true;

    // Update Enemies & Floor Boss (respecting solid walls/platforms!)
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.hit = Math.max(0, e.hit - dt);
      e.frozen = Math.max(0, e.frozen - dt);
      e.chill = Math.max(0, e.chill - dt);
      e.stun = Math.max(0, e.stun - dt);

      if (e.burn > 0) {
        e.burn -= dt;
        e.burnTick -= dt;
        if (e.burnTick <= 0) {
          e.burnTick = 0.85;
          this.wound(e, 1, true);
          if (e.hp <= 0) continue;
        }
      }

      if (e.frozen > 0 || e.stun > 0) continue;

      const dx = p.x - e.x;
      if (e.hp < e.max) this.alerted = true;
      if (!this.alerted && this.level === 0 && e === this.enemies[0]) continue;

      if (e.kind === "boss") {
        if (this.arenaState !== "locked") continue;
        const floorY = this.activeArena?.floorY ?? e.baseY;
        const cfg = this.activeBossConfig;
        if (!cfg.flying && (e.y < floorY || e.vy < 0)) {
          const hanging =
            ((this.bossMove === "leapSlam" || this.bossMove === "wallDive") && this.bossSubPhase === 1) ||
            (this.bossMove === "special" && cfg.id === "hannyabal" && this.bossSubPhase <= 1);
          if (!hanging) {
            e.vy += 1480 * dt;
            e.y = Math.min(floorY, e.y + e.vy * dt);
            if (e.y >= floorY) e.vy = 0;
          }
        }
        this.updateBossFSM(e, dt);
        e.push *= Math.exp(-dt * 10);
        if (e.stagger <= 0 && this.bossIntroTimer <= 0) {
          const contactW = Math.round(21 * cfg.scale);
          const contactH = Math.round(42 * cfg.scale);
          if (Math.abs(p.x - e.x) < contactW && Math.abs(e.y - p.y) < contactH) {
            const heavyContact = e.rolling || (e.lunge > 0 && cfg.heavyDamage);
            this.hurt(cfg.name, false, heavyContact ? 2 : 1);
          }
        }
        continue;
      }

      const chillScale = e.chill > 0 ? 0.65 : 1;

      if (e.kind === "flyer") {
        const targetY = limit(p.y - 95, e.baseY - 45, e.baseY + 45);
        const nextY = e.y + (targetY + Math.sin(this.local * 2.6 + e.x * 0.02) * 14 - e.y) * Math.min(1, dt * 3.2);
        if (!this.pointInSolid(e.x, nextY, 16)) e.y = nextY;
        e.dir = Math.sign(dx) || 1;
        if (Math.abs(dx) < 440 && Math.abs(p.y - e.y) < 320) {
          const candX = limit(e.x + (e.dir * 82 * chillScale + e.push) * dt, e.patrolMinX, e.patrolMaxX);
          if (!this.pointInSolid(candX, e.y, 16)) e.x = candX;
        }
        e.push *= Math.exp(-dt * 10);
        if (Math.abs(p.x - e.x) < 22 && Math.abs(e.y - (p.y - 24)) < 26) {
          this.hurt("Drone sentry");
        }
        if (
          Math.abs(dx) < 460 &&
          Math.abs(p.y - e.y) < 300 &&
          !this.segmentBlocked(e.x, e.y, p.x, p.y - 24) &&
          (e.charge -= dt * chillScale) <= 0
        ) {
          e.charge = this.level >= 4 ? 1.5 : 1.85;
          const a = Math.atan2(p.y - 24 - e.y, dx);
          this.bolts.push({
            x: e.x,
            y: e.y,
            dx: Math.cos(a) * 245,
            dy: Math.sin(a) * 245,
            life: 2.8,
            heavy: false,
          });
        }
        continue;
      }

      // Grounded Guard / Riot Shielder / Beast (blocked by solid walls!)
      const speed = (e.kind === "beast" ? 168 : e.kind === "shield" ? 50 : 62) * chillScale;
      e.recovery -= dt * chillScale;
      if (e.windup > 0) {
        e.windup -= dt * chillScale;
        if (e.windup <= 0) {
          e.lunge = 0.18;
          e.recovery = this.level >= 4 ? 0.62 : 0.78;
        }
      } else if (e.lunge > 0) {
        e.lunge -= dt;
      } else {
        if (Math.abs(dx) < 410 && Math.abs(p.y - e.y) < 160 && !this.segmentBlocked(e.x, e.y - 26, p.x, p.y - 26)) {
          e.dir = Math.sign(dx) || 1;
        }
        if (e.recovery <= 0 && Math.abs(dx) < 160 && Math.abs(p.y - e.y) < 76 && !this.segmentBlocked(e.x, e.y - 26, p.x, p.y - 26)) {
          e.windup = e.kind === "shield" ? 0.38 : 0.33;
        }
      }

      const advance = e.windup > 0 ? 0 : e.lunge > 0 ? (e.kind === "beast" ? 580 : 530) : speed;
      const candX = limit(e.x + (e.dir * advance + e.push) * dt, e.patrolMinX, e.patrolMaxX);
      if (!this.pointInSolid(candX + Math.sign(candX - e.x) * 14, e.y - 24, 0)) {
        e.x = candX;
      } else if (e.windup <= 0 && e.lunge <= 0) {
        e.dir *= -1;
      }
      e.push *= Math.exp(-dt * 12);
      if ((e.x === e.patrolMinX || e.x === e.patrolMaxX) && e.windup <= 0 && e.lunge <= 0) e.dir *= -1;

      if (Math.abs(p.x - e.x) < 24 && Math.abs(e.y - p.y) < 42) {
        const heavyBeast = e.kind === "beast" && e.lunge > 0 && this.level >= 4;
        this.hurt(e.kind === "shield" ? "Riot Shielder" : "Jailer attack", false, heavyBeast ? 2 : 1);
      }

      if (
        e.windup <= 0 &&
        e.lunge <= 0 &&
        e.kind === "beast" &&
        Math.abs(dx) < 480 &&
        Math.abs(p.y - e.y) < 180 &&
        !this.segmentBlocked(e.x, e.y - 44, p.x, p.y - 22) &&
        (e.charge -= dt * chillScale) <= 0
      ) {
        e.charge = 2.15;
        const a = Math.atan2(p.y - 22 - (e.y - 44), dx);
        this.bolts.push({
          x: e.x,
          y: e.y - 44,
          dx: Math.cos(a) * 235,
          dy: Math.sin(a) * 235,
          life: 2.8,
          heavy: false,
        });
      }
    }

    // Update Projectiles / Shockwaves (100% solid collision against walls & platforms!)
    this.bolts = this.bolts.filter((s) => {
      if ((s.delay ?? 0) > 0) {
        s.delay = (s.delay ?? 0) - dt;
        return true;
      }
      s.age = (s.age ?? 0) + dt;

      // Yo-Yo Harpoon & Converging Boomerang Sickles reverse cleanly!
      if ((s.kind === "yoyo" || s.kind === "boomerang") && !s.returning && s.age >= (s.returnAt ?? 0.5)) {
        s.returning = true;
        s.dx = -s.dx * 1.15;
      }
      // Orbiting Spiral Constellation (Manticore)
      if (s.kind === "spiral" && s.originX !== undefined && s.originY !== undefined) {
        s.ang = (s.ang ?? 0) + (s.angVel ?? 2.3) * dt;
        const rad = 34 + (s.age ?? 0) * (s.radialSpd ?? 140);
        s.x = s.originX + Math.cos(s.ang) * rad;
        s.y = s.originY + Math.sin(s.ang) * rad;
      } else {
        if (s.ay) s.dy += s.ay * dt;
        if (s.turnRate) {
          const desired = Math.atan2(p.y - 24 - s.y, p.x - s.x);
          const cur = Math.atan2(s.dy, s.dx);
          const spd = Math.hypot(s.dx, s.dy);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextA = cur + limit(diff, -s.turnRate * dt, s.turnRate * dt);
          s.dx = Math.cos(nextA) * spd;
          s.dy = Math.sin(nextA) * spd;
        }
        s.x += dt * s.dx;
        s.y += dt * s.dy;
      }

      // Check solid wall/platform hit!
      const hitSolid = this.pointInSolid(s.x, s.y, 1);
      if (hitSolid) {
        if (s.bounces && s.bounces > 0 && s.dy > 0 && hitSolid.ledge) {
          s.y = hitSolid.y - 6;
          s.dy = -Math.abs(s.dy) * 0.68;
          s.bounces--;
        } else if ((s.kind === "yoyo" || s.kind === "boomerang") && !s.returning) {
          s.returning = true;
          s.dx = -s.dx;
        } else {
          this.effects.push({ x: s.x, y: s.y, age: 0, angle: 0, color: s.color ?? "#ffd87a", kind: "clink" });
          return false;
        }
      }

      if (Math.abs(s.x - p.x) < 19 && s.y > p.y - 46 && s.y < p.y + 4) {
        this.hurt(s.heavy ? "Heavy attack" : "Boss projectile", false, s.dmg ?? 1);
        return s.kind === "yoyo" || s.kind === "boomerang";
      }
      return (s.life -= dt) > 0;
    });

    // 2D Exit Gate check
    if (this.state === "play" && this.key && Math.abs(p.x - this.gatePos.x) < 38 && Math.abs(p.y - this.gatePos.y) < 70) {
      this.state = "clear";
    }
  }
}
