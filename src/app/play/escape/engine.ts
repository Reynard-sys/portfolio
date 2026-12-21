import { randomStream, sample } from "../voyage";
import {
  BOSS_BY_ID, BOSS_CONFIGS, bossMovePose, getBossPhase, isMoveParryable,
  type ActiveBossMove, type BossConfig, type BossExposedKind, type BossId, type BossMove, type BossMovePose,
} from "./bosses";
import { bossIsAirborneScripted, stepBossAI } from "./bossAI";
import {
  computeRelicBonuses, createRelicLedger, getRelicForFloor,
  type RelicBonuses, type RelicLedger, type RelicSpec,
} from "./relics";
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
  bossMovePose,
  getBossPhase,
  type ActiveBossMove,
  type BossConfig,
  type BossExposedKind,
  type BossId,
  type BossMove,
  type BossMovePose,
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
  ["Eternal Hell", "Jump across the gap. Kick off alternating walls to reach Blugori Alpha."],
  ["Frozen Hell", "Ascend the zigzag ice tower and duel Garmr of the Wolf Unit."],
  ["Blazing Hell", "Outrun rising lava up the vertical spire to Minorhinoceros."],
  ["Starvation Hell", "Drop into the sawblade pit, climb out, and hunt the Manticore."],
  ["Beast Hell", "Chain Dash Crystals across the sky-shaft to Awakened Minotaurus."],
  ["Crimson Hell", "Climb the Crimson Spire and best Vice Warden Hannyabal."],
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
  kind: "cyclone" | "focus" | "tendril" | "breath" | "tidalWall" | "clap" | "mane";
  dir?: number;
  width?: number;
  height?: number;
  vx?: number;
  angle?: number;
  sweepTo?: number;
  spread?: number;
  dmg: number;
};

export type SnareLine = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  warn: number;
  active: number;
  color: string;
  dmg: number;
};

export type ArenaTrap = {
  kind: "caltrop" | "slag" | "chloroMine";
  x: number;
  y: number;
  r: number;
  warn: number;
  life: number;
  maxLife: number;
  color: string;
  hp?: number;
  blastR?: number;
  dmg: number;
};

export type BossMirage = {
  kind: "wolf" | "manticore";
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  life: number;
  maxLife: number;
  color: string;
  pogoable: boolean;
  warn?: number;
  targetX?: number;
  targetY?: number;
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
  pogoable?: boolean;
  armoredFront?: boolean;
  ripBackBlindspot?: boolean;
  phaseInvuln?: number;
  parryGlintFired?: boolean;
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
  kind?:
    | "pulse"
    | "spit"
    | "normal"
    | "wave"
    | "spear"
    | "yoyo"
    | "boomerang"
    | "spiral"
    | "needle"
    | "crescent"
    | "boulder"
    | "cinder"
    | "shackle"
    | "fang";
  originX?: number;
  originY?: number;
  age?: number;
  returnAt?: number;
  pauseDur?: number;
  returning?: boolean;
  ang?: number;
  angVel?: number;
  radialSpd?: number;
  delay?: number;
  deflectable?: boolean;
  friendly?: boolean;
  source?: Enemy;
  reflectable?: boolean;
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
  parry?: boolean;
};

export type Cue =
  | "jump" | "doubleJump" | "wallKick" | "shade" | "hit" | "guard"
  | "clear" | "fail" | "victory"
  | "phase2" | "phase3" | "bossAttack" | "parryGlint" | "antiPogoWarn"
  | "parryAttempt" | "parryPerfect" | "postureBreak" | "riposte"
  | "relicHum" | "relicPickup" | "gateSealed"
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
  kind?: "dust" | "slam" | "slash" | "parry" | "pogo" | "clink" | "roar" | "crystal"
    | "parryPerfect" | "postureBreak" | "relicPickup" | "antiPogoStrike" | "riposte" | "chargeSlash";
};

export type PhaseBanner = {
  phase: 2 | 3;
  title: string;
  bossName: string;
  timer: number;
  maxTimer: number;
};

export type RelicBanner = {
  relic: RelicSpec;
  kind: "collected" | "sealed";
  timer: number;
  maxTimer: number;
};

export type GroundCrack = Point & {
  radius: number;
  seed: number;
  color: string;
  age: number;
  maxAge: number;
};

export type AntiPogoTell = Point & {
  radius: number;
  width: number;
  height: number;
  progress: number;
  active: boolean;
  color: string;
  accent: string;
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

// World units per second. A held wall kick spans the 144–170 unit shafts near its apex.
const RUN_SPEED = 330;
const GRAVITY = 2100;
const MAX_FALL = 880;
const JUMP_SPEED = -495;
const JUMP_HOLD_MAX = 0.15;
// Releasing jump leaves enough lift for a short arc instead of an abrupt stop.
const JUMP_CUT_SPEED = -315;
const DOUBLE_JUMP_SPEED = -460;
const DOUBLE_JUMP_HOLD_MAX = 0.115;
const WALL_SLIDE_SPEED = 105;
const WALL_JUMP_VX = 390;
const WALL_JUMP_VY = -540;
const WALL_JUMP_HOLD_MAX = 0.12;
const WALL_LOCK_TIME = 0.07;
const DASH_SPEED = 840;
const DASH_DURATION = 0.185;
const DASH_COOLDOWN = 0.56;
const SHADE_COOLDOWN = 1.5;
const PARRY_WINDOWS = [0.17, 0.11, 0.07] as const;
const CHARGE_DURATION = 0.42;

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
  snareLines: SnareLine[] = [];
  traps: ArenaTrap[] = [];
  mirages: BossMirage[] = [];
  windForce = 0;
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
  private dashUp = false;
  private queuedDashUp = false;
  private shadeStruck = new Set<Enemy>();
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
  cue: (cue: Cue, fruit?: Fruit, bossId?: BossId) => void = () => {};

  phaseBanner: PhaseBanner | null = null;
  relicBanner: RelicBanner | null = null;
  groundCracks: GroundCrack[] = [];
  parryFlashTimer = 0;
  gateSealRejectTimer = 0;

  bossPogoCount = 0;
  bossOverheadTime = 0;
  bossAntiPogoCd = 0;
  bossAntiPogoTell: AntiPogoTell | null = null;
  private timeGrounded = 0;

  parryTimer = 0;
  parryDuration: number = PARRY_WINDOWS[0];
  parryRecovery = 0;
  parryCooldown = 0;
  parrySpamCount = 0;
  parrySpamDecay = 0;
  queuedParry = 0;
  parryAirUsed = false;
  riposteTimer = 0;
  riposteTarget: Enemy | null = null;

  chargeTime = 0;
  chargeReady = false;
  private chargedSwing = false;
  private queuedCharge = false;
  private comboConnected = false;
  comboHitCounter = 0;
  relicLedger: RelicLedger = createRelicLedger();
  relicBonuses: RelicBonuses = computeRelicBonuses(this.relicLedger);
  relicPickup: (Point & { spec: RelicSpec }) | null = null;
  private relicInRange = false;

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
  bossTimer = 0.72;
  bossSubPhase = 0;
  bossLastMove: BossMove = "idle";
  bossRepeat = 0;
  bossHits = 0;
  bossCombo = 0;
  bossComboDecay = 0;
  bossLastPhase = 1;
  bossDiveTargetX = 500;
  bossDiveTargetY = 460;
  bossWindupDuration = 0.44;
  bossDiveDuration = 0.3;
  bossDiveAngle = 0;
  bossRoar = 0;
  bossExposed: BossExposedKind | null = null;
  bossBoilerCount = 0;
  bossCooldowns: Record<string, number> = {};
  bossMeleeStreak = 0;
  bossLastHeavy = false;
  bossHoverStreak = 0;
  bossAnchorX = 0;
  bossAnchorY = 0;
  bossPendulumAngle = 0;
  bossBreathAngle = 0;
  bossQueuedOpener: ActiveBossMove | null = null;
  bossRollBounces = 0;
  bossSweepStep = 0;
  get sweepStep() { return this.bossSweepStep; }
  bossFeinted = false;
  bossBurstCount = 0;
  bossChainStep = 0;

  // Dynamic hazards
  hazard?: RisingHazardSpec;
  lavaY = 9999;
  private lavaActive = false;

  cooldown = 0;
  glow = 0;
  strike = 0;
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
    const base = fruitStats[this.fruit];
    const bonus = this.relicBonuses.reachBonus;
    if (!bonus) return base;
    const reach = (base.reach + bonus) * (this.chargedSwing && this.swing > 0 ? 1.5 : 1);
    return { ...base, reach };
  }

  get maxGrit() {
    return 9 + this.relicBonuses.maxGritBonus;
  }

  get healDuration() {
    return 0.85 * this.relicBonuses.healDurationScale;
  }

  get shadeCooldownMax() {
    return SHADE_COOLDOWN + this.relicBonuses.shadeCooldownDelta;
  }

  get relicWarning() {
    if (!this.relicPickup || this.arenaState === "locked") return false;
    if (this.boss) return this.player.x > 160 && this.player.x < this.blueprint.bossArena.triggerX;
    return this.key && Math.abs(this.player.x - this.gatePos.x) < 240 &&
      Math.abs(this.player.y - this.gatePos.y) < 150;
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

  private kickDust(x: number, y: number, direction: number) {
    this.effects.push({ kind: "dust", x, y, angle: direction, age: 0, color: "#c2d8ef" });
  }

  private cloneLedge(l: Ledge): Ledge {
    return {
      ...l,
      h: l.foundation ? this.worldHeight + 80 - l.y : l.h ?? 26,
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
    // The ledger belongs to the run, never to a checkpoint or a life.
    const spec = this.blueprint.relic;
    this.relicPickup = this.relicLedger[spec.floor] === "available" ? { x: spec.x, y: spec.y, spec } : null;
    this.relicBonuses = computeRelicBonuses(this.relicLedger);
    this.relicInRange = false;
    this.phaseBanner = this.relicBanner = null;
    this.groundCracks = [];
    this.gateSealRejectTimer = this.parryFlashTimer = 0;
    this.bossPogoCount = this.bossOverheadTime = this.bossAntiPogoCd = this.timeGrounded = 0;
    this.bossAntiPogoTell = null;
    this.parryTimer = this.parryRecovery = this.parryCooldown = this.queuedParry = 0;
    this.parrySpamCount = this.parrySpamDecay = this.riposteTimer = 0;
    this.parryDuration = PARRY_WINDOWS[0] + this.relicBonuses.parryWindowBonus;
    this.parryAirUsed = this.queuedDashUp = this.dashUp = false;
    this.riposteTarget = null;
    this.shadeStruck.clear();
    this.cancelCharge();
    this.chargedSwing = this.comboConnected = false;
    this.comboHitCounter = 0;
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
    this.snareLines = [];
    this.traps = [];
    this.mirages = [];
    this.windForce = 0;
    this.struck.clear();
    this.struckLanterns.clear();
    this.struckTotems.clear();
    this.struckSaws.clear();
    this.struckCrystals.clear();
    this.bolts = [];
    this.sparks = [];
    this.enemies = [];
    this.key = false;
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
    this.bossTimer = 0.72;
    this.bossSubPhase = 0;
    this.bossLastMove = "idle";
    this.bossRepeat = 0;
    this.bossHits = 0;
    this.bossCombo = 0;
    this.bossComboDecay = 0;
    this.bossLastPhase = 1;
    this.bossDiveTargetX = bp.bossArena.bossSpawn.x;
    this.bossDiveTargetY = bp.bossArena.floorY;
    this.bossRoar = 0;
    this.bossExposed = null;
    this.bossBoilerCount = 0;
    this.bossCooldowns = {};
    this.bossMeleeStreak = 0;
    this.bossLastHeavy = false;
    this.bossHoverStreak = 0;
    this.bossAnchorX = 0;
    this.bossAnchorY = 0;
    this.bossPendulumAngle = 0;
    this.bossBreathAngle = 0;
    this.bossQueuedOpener = null;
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
    this.sealFloorRelic();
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

  addGroundCrack(x: number, y: number, radius: number, color: string) {
    if (this.groundCracks.length >= 6) this.groundCracks.shift();
    // Cosmetic variation must never advance the seeded combat stream.
    const seed = Math.floor(x * 17 + y * 31 + this.local * 1000);
    this.groundCracks.push({ x, y, radius, color, seed, age: 0, maxAge: 1.6 });
  }

  sealFloorRelic(floor = this.level): boolean {
    const relic = getRelicForFloor(floor);
    if (floor !== relic.floor || this.relicLedger[relic.floor] !== "available") return false;
    this.relicLedger[relic.floor] = "missed";
    if (this.relicPickup?.spec.floor === floor) this.relicPickup = null;
    this.relicBanner = { relic, kind: "sealed", timer: 2.2, maxTimer: 2.2 };
    this.gateSealRejectTimer = 0.6;
    this.cue("gateSealed");
    return true;
  }

  private checkRelic() {
    if (!this.relicPickup || this.arenaState === "locked") return;
    const { x, y, spec } = this.relicPickup;
    const dx = Math.abs(this.player.x - x);
    const dy = Math.abs(this.player.y - 22 - y);
    if (dx < 26 && dy < 32) {
      this.relicLedger[spec.floor] = "collected";
      this.relicBonuses = computeRelicBonuses(this.relicLedger);
      this.relicPickup = null;
      this.relicBanner = { relic: spec, kind: "collected", timer: 2.2, maxTimer: 2.2 };
      this.effects.push({ x, y, kind: "relicPickup", age: 0, angle: 0, color: spec.accent });
      this.cue("relicPickup");
    } else if (Math.hypot(dx, dy) < 145) {
      if (!this.relicInRange) this.cue("relicHum");
      this.relicInRange = true;
    } else if (Math.hypot(dx, dy) > 175) {
      this.relicInRange = false;
    }
  }

  private cancelCharge() {
    this.chargeReady = this.queuedCharge = false;
    this.chargeTime = 0;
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
    this.cancelCharge();
    this.parryTimer = this.queuedParry = this.riposteTimer = 0;
    this.riposteTarget = null;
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

  private tickParry(dt: number) {
    this.parryCooldown = Math.max(0, this.parryCooldown - dt);
    this.parryRecovery = Math.max(0, this.parryRecovery - dt);
    this.riposteTimer = Math.max(0, this.riposteTimer - dt);
    if (!this.riposteTimer) this.riposteTarget = null;
    if (this.ground || this.wallSlide) this.parryAirUsed = false;
    if (this.parryTimer <= 0) {
      this.parrySpamDecay = Math.max(0, this.parrySpamDecay - dt);
      if (!this.parrySpamDecay) this.parrySpamCount = 0;
      return;
    }
    this.parryTimer = Math.max(0, this.parryTimer - dt);
    if (!this.parryTimer) {
      this.parryRecovery = 0.24;
      this.parryCooldown = 0.42;
      this.parrySpamCount = Math.min(PARRY_WINDOWS.length - 1, this.parrySpamCount + 1);
      this.parrySpamDecay = 0.75;
    }
  }

  private beginParry() {
    if (!this.queuedParry || this.parryTimer || this.parryCooldown || this.parryRecovery ||
        this.diveActive || (!this.ground && this.parryAirUsed)) return;
    this.queuedParry = this.queuedHit = this.swing = this.focus = 0;
    this.cancelCharge();
    this.parryDuration = PARRY_WINDOWS[this.parrySpamCount] + this.relicBonuses.parryWindowBonus;
    this.parryTimer = this.parryDuration;
    this.parryAirUsed = !this.ground;
    this.cue("parryAttempt");
  }

  private canParry(x: number, y: number) {
    return this.parryTimer > 0 &&
      (!this.ground || (x - this.player.x) * this.face >= -10 || y < this.player.y - 44);
  }

  private perfectParry(source: Enemy | undefined, bolt: boolean, x: number, y: number) {
    this.parryTimer = this.parryRecovery = this.parryCooldown = 0;
    this.parrySpamCount = this.parrySpamDecay = 0;
    this.parryAirUsed = false;
    this.parryFlashTimer = 0.18;
    this.riposteTimer = 0.65;
    this.riposteTarget = source ?? null;
    this.invincible = Math.max(this.invincible, 0.26);
    this.freeze = Math.max(this.freeze, bolt ? 0.055 : 0.075);
    this.shake = Math.max(this.shake, 0.12);
    this.grit = Math.min(this.maxGrit, this.grit + (bolt ? 1 : 2));
    if (this.relicBonuses.parryResetsDash) this.dashDelay = 0;
    if (!this.ground) {
      this.vy = -420;
      this.jumpHold = this.air = this.wallSlide = 0;
      this.cutJump = false;
      this.airDash = true;
    }
    this.cue("parryPerfect", undefined, source?.bossId);
    this.effects.push({ x, y, age: 0, angle: 0, color: "#ffe48c", kind: "parryPerfect" });
    const p = this.player;
    let meleeBoss = !bolt && source?.kind === "boss" ? source : undefined;
    if (this.relicBonuses.parryShockwave) {
      this.effects.push({ x: p.x, y: p.y - 22, age: 0, angle: 0, color: "#ffd166", kind: "roar" });
      for (const e of this.enemies) {
        if (e.hp <= 0 || (e.kind === "boss" && this.arenaState !== "locked")) continue;
        const cy = e.y - (e.large ? 48 : 24);
        if (Math.hypot(e.x - p.x, cy - p.y + 22) > 125 || this.segmentBlocked(p.x, p.y - 22, e.x, cy)) continue;
        // Resolve both weights together so the shockwave can't wake a fresh stagger.
        this.wound(e, 2, false, e === meleeBoss ? 5 : 2);
        if (e === meleeBoss) meleeBoss = undefined;
      }
    }
    if (meleeBoss) this.addBossPosture(meleeBoss, 3);
  }

  resolveBossThreat(
    source: Enemy, damage: number, atX: number, atY: number, kind: "strike" | "contact",
  ): "hurt" | "ignored" | "parried" {
    if (source.hp <= 0 || this.state !== "play" || this.bossMove === "roar" ||
        source.stagger > 0 || (source.phaseInvuln ?? 0) > 0) return "ignored";
    const attacking = kind === "strike" || source.lunge > 0 || source.rolling || (source.sweepActive ?? 0) > 0 ||
      (isMoveParryable(this.bossMove) && source.windup <= 0 && this.bossSubPhase > 0);
    if (attacking && this.canParry(source.x, source.y - 24)) {
      this.perfectParry(source, false, atX, atY);
      return "parried";
    }
    if (this.invincible > 0) return "ignored";
    this.hurt(this.activeBossConfig.name, false, damage);
    return "hurt";
  }

  private reflectBolt(s: Bolt) {
    let target = s.source && s.source.hp > 0 ? s.source : undefined;
    if (!target) {
      let nearest = Infinity;
      for (const e of this.enemies) {
        if (e.hp <= 0 || (e.kind === "boss" && this.arenaState !== "locked")) continue;
        const distance = Math.hypot(e.x - s.x, e.y - 24 - s.y);
        if (distance < nearest) {
          target = e;
          nearest = distance;
        }
      }
    }
    const speed = (Math.hypot(s.dx, s.dy) || 300) * 1.4;
    const angle = target
      ? Math.atan2(target.y - (target.large ? 48 : 24) - s.y, target.x - s.x)
      : Math.atan2(-s.dy, -s.dx || this.face);
    s.dx = Math.cos(angle) * speed;
    s.dy = Math.sin(angle) * speed;
    s.ay = s.turnRate = s.bounces = 0;
    s.friendly = true;
    s.deflectable = false;
    s.color = "#69ffe6";
    s.life = Math.max(s.life, 1.6);
    this.perfectParry(target, true, s.x, s.y);
  }

  private registerBossHit(e: Enemy, fromSpell = false, staggerWeight?: number) {
    if (e.kind !== "boss" || e.hp <= 0) return;
    const cfg = this.activeBossConfig;
    if (e.stagger > 0) {
      e.stagger = 0;
      this.bossMove = "idle";
      this.bossTimer = 0.45;
      this.bossSubPhase = 0;
      this.bossExposed = null;
      if (!cfg.flying) e.vy = -380;
      e.push = -Math.sign(this.player.x - e.x || 1) * 260;
      this.pop(e, "PUNISH!", "#ffd85a");
      return;
    }
    this.addBossPosture(e, staggerWeight ?? (fromSpell ? 2 : 1));
  }

  addBossPosture(e: Enemy, weight: number): boolean {
    if (e.kind !== "boss" || e.hp <= 0 || e.stagger > 0 || (e.phaseInvuln ?? 0) > 0 || weight <= 0) return false;
    const cfg = this.activeBossConfig;
    this.bossHits += weight;
    this.bossCombo += weight;
    this.bossComboDecay = 1.85;
    if (this.bossCombo >= cfg.staggerCombo || this.bossHits >= cfg.staggerTotal) {
      this.bossHits = 0;
      this.bossCombo = 0;
      this.bossComboDecay = 0;
      e.stagger = cfg.staggerDur;
      e.windup = e.lunge = e.parryStance = 0;
      e.rolling = false;
      e.pogoable = false;
      e.armoredFront = false;
      e.ripBackBlindspot = false;
      e.sweepActive = 0;
      this.windForce = 0;
      this.bossExposed = null;
      this.bossMove = "stagger";
      this.bossTimer = cfg.staggerDur;
      this.bossSubPhase = 0;
      this.pillars = [];
      this.blasts = [];
      this.snareLines = [];
      this.mirages = [];
      this.freeze = Math.max(this.freeze, 0.085);
      this.shake = 0.24;
      this.bossPogoCount = this.bossOverheadTime = 0;
      this.bossAntiPogoTell = null;
      this.cue("postureBreak", undefined, e.bossId);
      this.effects.push({ x: e.x, y: e.y - 54, age: 0, angle: 0, color: "#ffd85a", kind: "postureBreak" });
      this.pop(e, "POSTURE BROKEN!", "#69ffe6");
      return true;
    }
    return false;
  }

  wound(e: Enemy, n: number, fromSpell = false, staggerWeight?: number): boolean {
    if (e.hp <= 0) return false;
    if ((e.phaseInvuln ?? 0) > 0) {
      this.impact({ x: e.x, y: e.y - 48 }, "clink");
      this.pop(e, "AWAKENING", "#ffe48c");
      return false;
    }
    const staggerBonus = e.kind === "boss" && e.stagger > 0 ? 1 : 0;
    const overheatMult = e.kind === "boss" && this.bossExposed === "overheat" ? 1.5 : 1;
    const total = Math.ceil((n + staggerBonus) * overheatMult);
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
    this.pop(
      e,
      "−" + total,
      staggerBonus || overheatMult > 1 ? "#ffd85a" : "#ffe665",
    );
    if (e.hp > 0) {
      this.registerBossHit(e, fromSpell, staggerWeight);
      return true;
    }
    this.kills++;
    this.cue("break");
    if (e.kind !== "boss") return true;

    this.arenaState = "cleared";
    this.bossPogoCount = this.bossOverheadTime = 0;
    this.bossAntiPogoTell = null;
    this.phaseBanner = null;
    this.pillars = [];
    this.blasts = [];
    this.bolts = [];
    this.snareLines = [];
    this.traps = [];
    this.mirages = [];
    this.windForce = 0;
    this.bossExposed = null;
    this.shake = 0.32;
    this.freeze = 0.1;
    if (this.boss) {
      this.sealFloorRelic();
      this.state = "won";
      return true;
    }
    this.key = true;
    this.pop(this.player, `${this.activeBossConfig.name} defeated!`, "#76ffdb");
    return true;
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
      const scale = this.relicBonuses.tier2RadiusScale;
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
          range: 165 * scale,
        });
        return;
      }

      let hits = 0;
      let hitBoss = false;
      const range = (this.fruit === "Rubber" ? 310 : this.fruit === "Flame" ? 260 : this.fruit === "Ice" ? 230 : 215) * scale;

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
            ? Math.abs(e.x - oldX) < (this.fruit === "Lightning" ? 105 : 175) * scale && dy <= 55 * scale && dy >= -260 * scale
            : Math.abs(dy) <= 145 * scale && dx >= -65 * scale && dx <= range;
        if (!inHit) continue;
        if (this.segmentBlocked(oldX, oldY, e.x, e.y - 28)) continue;
        const guard = e.parryStance > 0;
        if (!this.wound(e, dmg + (guard ? 2 : 0), true, 2 + this.relicBonuses.tier2StaggerBonus)) continue;
        if (guard) {
          e.parryStance = 0;
          this.pop(e, "GUARD BREAK!", "#69ffe6");
        }
        hits++;
        if (e.kind === "boss") hitBoss = true;
        this.applyFruitStatus(e, 2);
      }

      if (this.saved.includes(5) && (hits >= 2 || hitBoss)) {
        this.grit = Math.min(this.maxGrit, this.grit + 1);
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
        if (!this.wound(e, 2, true)) continue;
        e.chill = Math.max(e.chill, 1.5);
        e.frozen = Math.max(e.frozen, e.kind === "boss" ? 0.45 : 1.1);
      } else if (this.fruit === "Rubber" && d >= -65 && d < 285) this.wound(e, 3, true);
      else if (this.fruit === "Flame" && Math.abs(d) < 150) {
        if (this.wound(e, 3, true)) this.applyFruitStatus(e, 1);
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

    const scale = this.relicBonuses.tier2RadiusScale;
    const radius = (this.fruit === "Ice" ? 210 : this.fruit === "Lightning" ? 175 : 155) * scale;
    const dmg = this.fruit === "Ice" ? 4 : this.fruit === "Flame" ? 5 : 6;
    let hits = 0;
    let hitBoss = false;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (e.kind === "boss" && this.arenaState === "idle") continue;
      if (Math.abs(e.x - p.x) <= radius && Math.abs(e.y - p.y) <= 105 * scale) {
        if (this.segmentBlocked(p.x, p.y - 24, e.x, e.y - 28)) continue;
        const guard = e.parryStance > 0;
        if (!this.wound(e, dmg, true, 2 + this.relicBonuses.tier2StaggerBonus)) continue;
        hits++;
        if (e.kind === "boss") hitBoss = true;
        if (guard) {
          e.parryStance = 0;
          this.pop(e, "GUARD BREAK!", "#69ffe6");
        }
        this.applyFruitStatus(e, 2);
      }
    }
    if (this.saved.includes(5) && (hits >= 2 || hitBoss)) {
      this.grit = Math.min(this.maxGrit, this.grit + 1);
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

  private airKick() {
    const { x, y } = this.player;
    this.bolts = this.bolts.filter(b => b.friendly || b.heavy || (b.delay ?? 0) > 0 ||
      Math.hypot(b.x - x, b.y - y + 22) > 68 || this.segmentBlocked(x, y - 22, b.x, b.y));
    this.effects.push({ x, y: y - 12, angle: 0, age: 0, color: "#ff9b54", kind: "pogo" });
  }

  private shadeSlice() {
    const { x, y } = this.player;
    for (const e of this.enemies) {
      if (e.hp <= 0 || this.shadeStruck.has(e) || (e.kind === "boss" && this.arenaState !== "locked")) continue;
      const cy = e.y - (e.large ? 48 : 24);
      if (Math.abs(e.x - x) > (e.large ? 40 : 26) || Math.abs(cy - y + 22) > (e.large ? 60 : 38) ||
          this.segmentBlocked(x, y - 22, e.x, cy)) continue;
      this.shadeStruck.add(e);
      if (this.wound(e, this.relicBonuses.shadeSliceDamage, false, 1)) {
        this.grit = Math.min(this.maxGrit, this.grit + 1);
        this.impact(e, "slash");
      }
    }
  }

  private fruitWave() {
    const x = this.player.x;
    const y = this.player.y - 26;
    const range = 180;
    this.spells.push({ x, y, age: 0, duration: 0.26, fruit: this.fruit, aim: this.aim, dir: this.strike, tier: 1, range });
    this.cue("cast", this.fruit);
    for (const e of this.enemies) {
      if (e.hp <= 0 || (e.kind === "boss" && this.arenaState !== "locked")) continue;
      const cy = e.y - (e.large ? 48 : 24);
      const forward = this.aim ? (cy - y) * this.aim : (e.x - x) * this.strike;
      const side = this.aim ? e.x - x : cy - y;
      if (forward < -12 || forward > range || Math.abs(side) > 50 || this.segmentBlocked(x, y, e.x, cy)) continue;
      if (this.wound(e, 2, true)) this.applyFruitStatus(e, 1);
    }
  }

  private strikeEnemy(e: Enemy, base: number, backstab = false) {
    const riposte = this.riposteTimer > 0 && (!this.riposteTarget || this.riposteTarget === e);
    const damage = base * (this.chargedSwing ? 2 : 1) + (backstab ? 2 : 0) +
      (riposte ? 2 + this.relicBonuses.riposteDamageBonus : 0);
    const weight = (this.chargedSwing ? 3 : backstab ? 2 : 1) + (riposte ? 2 : 0);
    // Sample vulnerability before wound() can wake a kneeling boss or strip its flags.
    const lockedChief = e.kind === "boss" && this.arenaState === "locked" && e === this.chief;
    const pressure = lockedChief && this.aim === 1 && !this.ground && !e.pogoable &&
      e.stagger <= 0 && !this.bossExposed && this.bossMove !== "roar";
    if (!this.wound(e, damage, false, weight)) return false;
    if (pressure && e.stagger <= 0 && e.hp > 0) this.bossPogoCount++;
    if (lockedChief && this.ground) this.bossPogoCount = 0;
    if (riposte) {
      this.riposteTimer = 0;
      this.riposteTarget = null;
      this.pop(e, "RIPOSTE!", "#ffe48c");
      this.effects.push({ x: e.x, y: e.y - 34, age: 0, angle: this.strike, color: "#ffd166", kind: "riposte" });
      this.cue("riposte", this.fruit, e.bossId);
    }
    if (this.relicBonuses.comboWave && !this.chargedSwing && !this.comboConnected) {
      this.comboConnected = true;
      this.comboHitCounter = (this.comboHitCounter + 1) % 3;
      if (!this.comboHitCounter) this.fruitWave();
    }
    return true;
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
      if ((e.phaseInvuln ?? 0) > 0) {
        this.wound(e, baseDmg);
        continue;
      }

      // Boss Parry Guard counter (Hannyabal's Usurper Riposte has a backstab blind spot!)
      if (e.parryStance > 0) {
        const hitFromBehind = e.ripBackBlindspot && Math.sign(p.x - e.x) !== e.dir;
        if (hitFromBehind) {
          e.parryStance = 0;
          e.ripBackBlindspot = false;
          this.pop(e, "BACKSTAB!", "#69ffe6");
          this.strikeEnemy(e, baseDmg, true);
          this.impact(e, "parry");
          if (this.aim === 1) this.bounce();
          continue;
        }
        e.parryStance = 0;
        e.ripBackBlindspot = false;
        this.impact({ x: e.x, y: e.y - 52 }, "clink");
        this.recoil = -this.strike * 240;
        this.pop(e, "COUNTER!", "#ff4b6e");
        const dir = Math.sign(p.x - e.x) || 1;
        e.dir = dir;
        if (e.bossId === "magellan") {
          for (const side of [-1, 1]) {
            this.bolts.push({
              x: e.x,
              y: e.y - 22,
              kind: "wave",
              source: e,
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

      // Armored spin/roll deflects frontal slashes, while downward pogo bounces safely & damages!
      if (!this.chargedSwing && (e.rolling || e.armoredFront) && this.aim !== 1) {
        this.impact({ x: e.x, y: e.y - 34 }, "clink");
        this.recoil = -this.strike * 230;
        this.pop(e, "POGO IT!", "#ff9d5c");
        continue;
      }

      // Riot Shielder frontal block
      const hittingFront = !this.aim && Math.sign(p.x - e.x) === e.dir;
      if (
        e.kind === "shield" &&
        !this.chargedSwing &&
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

      if (!this.strikeEnemy(e, baseDmg)) continue;
      if (this.chargedSwing && (e.kind === "shield" || e.armoredFront || e.rolling)) {
        this.pop(e, "GUARD BREAK!", "#69ffe6");
        if (e.kind === "shield") e.stun = Math.max(e.stun, 0.9);
        e.armoredFront = false;
      }
      this.applyFruitStatus(e, 0);
      if (isStaticBurst && e.kind !== "boss") e.stun = Math.max(e.stun, 0.1);

      if (this.gritIcd <= 0) {
        this.grit = Math.min(this.maxGrit, this.grit + 1);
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

    // Parry non-heavy bolts, deflect boulders back into bosses, & pogo yo-yo/boomerang weapons!
    this.bolts = this.bolts.filter((b) => {
      if ((b.delay ?? 0) > 0 || b.friendly) return true;
      const pogoableSpecial = (b.kind === "yoyo" || b.kind === "boomerang") && this.aim === 1;
      if (b.heavy && !pogoableSpecial && !b.deflectable) return true;
      if (!this.reaches(b.x, b.y, b.deflectable ? 18 : 11, b.deflectable ? 18 : 11)) return true;
      if (this.segmentBlocked(px, py, b.x, b.y)) return true;
      if (b.deflectable) {
        // Failed Champion style: bat slag/boulder BACK into the boss for +3 dmg & bonus stagger!
        const boss = this.chief;
        if (boss) {
          const ang = Math.atan2(boss.y - 48 - b.y, boss.x - b.x);
          b.dx = Math.cos(ang) * 760;
          b.dy = Math.sin(ang) * 760;
        } else {
          b.dx = this.strike * 720;
          b.dy = -160;
        }
        b.ay = 0;
        b.friendly = true;
        b.deflectable = false;
        b.life = 1.6;
        b.color = "#69ffe6";
        this.impact(b, "parry");
        this.pop(b, "DEFLECT!", "#69ffe6");
        if (this.aim === 1) this.bounce();
        return true;
      }
      if (pogoableSpecial) {
        this.bounce();
        this.impact(b, "pogo");
        return true; // Pogo bounces off harpoon/boomerang without erasing it
      }
      this.impact(b, "parry");
      if (this.aim === 1) this.bounce();
      return false;
    });

    // Slash or Pogo Garmr's Rime-Fang Caltrops!
    this.traps = this.traps.filter((tr) => {
      if (tr.kind !== "caltrop" || tr.warn > 0) return true;
      if (!this.reaches(tr.x, tr.y - 18, 22, 22)) return true;
      if (this.segmentBlocked(px, py, tr.x, tr.y - 18)) return true;
      if (this.aim === 1) {
        // Downward pogo bounces cleanly off caltrop without destroying it (or shatters if double hit)
        this.bounce();
        this.impact({ x: tr.x, y: tr.y - 18 }, "pogo");
        return true;
      }
      this.grit = Math.min(this.maxGrit, this.grit + 1);
      this.impact({ x: tr.x, y: tr.y - 18 }, "crystal");
      this.pop(tr, "SHATTER!", "#9be8ff");
      return false;
    });

    // Down-slash Pogo on Phantom Pack spectral wolves & Manticore Mirages!
    if (this.aim === 1 && !this.bounced) {
      for (const mr of this.mirages) {
        if (!mr.pogoable || (mr.warn ?? 0) > 0) continue;
        if (!this.reaches(mr.x, mr.y - 24, 28, 28)) continue;
        this.bounce();
        this.impact({ x: mr.x, y: mr.y - 24 }, "pogo");
        break;
      }
    }

    // Hit Haki/Soul Totems
    for (const t of this.totems) {
      if (t.charges <= 0 || this.struckTotems.has(t) || !this.reaches(t.x, t.y - 26, 20, 26)) continue;
      if (this.segmentBlocked(px, py, t.x, t.y - 26)) continue;
      this.struckTotems.add(t);
      t.charges--;
      t.hit = 0.2;
      this.grit = Math.min(this.maxGrit, this.grit + 1);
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
    const previousPhase = this.bossLastPhase;
    stepBossAI(this, e, dt);
    if (this.bossLastPhase !== previousPhase) this.groundCracks = [];
  }

  clearBufferedActions() {
    this.queuedParry = this.queuedHit = this.queuedCast = this.queuedDash = this.buffer = 0;
    this.cancelCharge();
  }

  step(dt: number, input: Input) {
    if (this.state !== "play") return;

    // Input buffering stays active during hitstop freezes
    if (input.hit && !this.chargeTime && !this.queuedCharge) {
      this.queuedHit = 0.11;
      this.queuedAim = input.aim ?? 0;
    }
    if (input.parry) this.queuedParry = 0.10;
    if (!input.hit && this.chargeTime > 0) {
      this.queuedCharge = this.chargeReady;
      if (this.queuedCharge) this.queuedHit = 0.11;
      this.chargeReady = false;
      this.chargeTime = 0;
    }
    if (input.jump) this.buffer = 0.135;
    if (input.dash) {
      this.queuedDash = 0.11;
      this.queuedDashUp = input.aim === -1;
    }
    if (input.cast) {
      this.queuedCast = 0.105;
      this.queuedAim = input.aim ?? this.queuedAim;
    }

    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }

    this.tickParry(dt);
    this.parryFlashTimer = Math.max(0, this.parryFlashTimer - dt);
    this.gateSealRejectTimer = Math.max(0, this.gateSealRejectTimer - dt);
    if (this.phaseBanner && (this.phaseBanner.timer -= dt) <= 0) this.phaseBanner = null;
    if (this.relicBanner && (this.relicBanner.timer -= dt) <= 0) this.relicBanner = null;
    if (this.groundCracks.length) this.groundCracks = this.groundCracks.filter(c => (c.age += dt) < c.maxAge);
    this.effects = this.effects.filter((f) => (f.age += dt) < (f.kind === "roar" || f.kind === "slam" ? 0.44 : 0.22));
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
          // Wait for an unobstructed opening instead of spawning around the runner.
          const occupied = this.player.x + 11 > l.x && this.player.x - 11 < l.x + l.w &&
            this.player.y > l.y && this.player.y - 44 < l.y + (l.h ?? 26);
          if (l.respawnTimer <= 0 && !occupied) {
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
    if (this.ground?.broken || (this.ground?.ice !== undefined && this.ground.ice <= 0)) {
      this.ground = undefined;
    }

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
          this.grit = Math.min(this.maxGrit, this.grit + this.relicBonuses.bossLockGritBonus);
          this.bossIntroTimer = 1.0;
          this.bossMove = "roar";
          this.bossTimer = 0.85;
          this.cue("shutter");
          this.cue("roar", undefined, this.activeBossConfig.id);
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

    this.timeGrounded = this.ground ? this.timeGrounded + dt : 0;
    if (this.timeGrounded >= 0.7) this.bossPogoCount = 0;
    if (this.ground) {
      this.grace = 0.1;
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
    if (this.queuedDash > 0 && this.dashDelay <= 0 && !this.parryTimer && this.parryRecovery <= 0.12 &&
        (this.ground || this.airDash || this.wallSlide !== 0)) {
      const fromWall = this.wallSlide;
      this.parryRecovery = 0;
      this.cancelCharge();
      this.shadeStruck.clear();
      this.dashUp = this.relicBonuses.upDash && this.queuedDashUp;
      this.dash = DASH_DURATION;
      this.dashDelay = DASH_COOLDOWN + this.relicBonuses.dashCooldownDelta;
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
        this.shadeCooldown = this.shadeCooldownMax;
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

    const halfW = 11;
    const isSpikedAt = (w: Wall | undefined, side: "left" | "right") =>
      w?.spikeZones?.some(z => (z.side === side || z.side === "both") && p.y - 9 > z.y0 && p.y - 39 < z.y1);

    if (this.dash <= 0) {
      // Keep direction changes immediate, except on the frozen floor.
      if (this.wallLock <= 0 && !this.diveActive) {
        const targetVx = input.dir * RUN_SPEED * (inUpdraft ? 1.12 : 1);
        if (this.level === 1 && this.ground && !this.ground.moveAxis && !this.ground.crumble) {
          this.vx += (targetVx - this.vx) * Math.min(1, dt * 14);
        } else {
          this.vx = targetVx;
        }
      }

      // Look ahead one step so a jump pressed just before contact kicks
      // off the wall instead of consuming the player's remaining air jump.
      let activeWall = this.wallSlide || (this.wallCoyote > 0 ? this.lastWallDir : 0);
      if (this.buffer > 0 && !this.ground && !this.wallLock && !this.diveActive) {
        for (const r of this.getSolidRects()) {
          if (!r.wall && r.h < 60) continue;
          if (p.y < r.y + 10 || p.y - 38 >= r.y + r.h) continue;
          const side = p.x < r.x ? 1 : -1;
          const gap = side > 0 ? r.x - p.x - halfW : p.x - halfW - r.x - r.w;
          if (gap < 0 || gap > (input.dir === side ? 10 : 3)) continue;
          activeWall = isSpikedAt(r.wall, side > 0 ? "left" : "right") ? 0 : side;
          break;
        }
      }
      // Reserve a late press for landing, even if an air jump is available.
      // One frame of falling at terminal speed covers just under 15 units.
      const landingSoon = this.buffer > 0 && !this.ground && this.vy > 0 &&
        this.ledges.some(l => !l.broken && l.y >= p.y && l.y - p.y <= Math.min(16, this.vy * 0.065) &&
          p.x > l.x && p.x < l.x + l.w);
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
        this.kickDust(p.x + halfW * activeWall, p.y - 10, kickDir);
        this.cue("wallJump");
      } else if (this.buffer > 0 && !landingSoon &&
          (this.grace > 0 || this.air < (this.saved.includes(2) ? 2 : 1) + this.relicBonuses.extraAirJumps)) {
        const isDouble = this.grace <= 0;
        if (isDouble) {
          this.air++;
          if (this.relicBonuses.airJumpDeflect) this.airKick();
        }
        this.buffer = this.grace = 0;
        this.jumpVel = isDouble ? DOUBLE_JUMP_SPEED : JUMP_SPEED;
        this.vy = this.jumpVel;
        this.jumpHold = input.jumpHeld === false ? 0 : isDouble ? DOUBLE_JUMP_HOLD_MAX : JUMP_HOLD_MAX;
        this.ground = undefined;
        this.diveActive = false;
        this.cutJump = true;
        this.cue("leap");
      } else if (this.cutJump && input.jumpHeld === false) {
        this.jumpHold = 0;
        this.vy = Math.max(JUMP_CUT_SPEED, this.vy);
        this.cutJump = false;
      }

      this.beginParry();
      const canAttack = !this.parryTimer && !this.parryRecovery && !this.diveActive;
      // A tap still slashes immediately. With Busoshoku, holding charges the release.
      if (this.relicBonuses.chargeSlash && input.hit && canAttack && !this.queuedCharge) {
        this.chargeTime = Math.min(CHARGE_DURATION, this.chargeTime + dt);
        this.chargeReady = this.chargeTime >= CHARGE_DURATION;
        this.queuedAim = input.aim ?? 0;
      }
      if (this.queuedHit > 0 && this.swing <= 0 && canAttack) {
        this.queuedHit = 0;
        this.chargedSwing = this.queuedCharge;
        this.queuedCharge = this.comboConnected = false;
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
        if (this.chargedSwing) {
          this.effects.push({ x: p.x, y: p.y - 26, age: 0, angle: this.aim ? this.aim * Math.PI / 2 : this.strike < 0 ? Math.PI : 0,
            color: "#9be8ff", kind: "chargeSlash" });
        }
        this.cue("slash", this.fruit);
      }
      this.resolveBlade();
      if (this.state !== "play") return;

      // Dual-Tier Devil Fruit Cast
      if (!this.parryTimer && this.queuedCast > 0 && (this.cooldown <= 0 || (this.grit >= 3 && this.spellLock <= 0))) {
        this.cancelCharge();
        this.cast(this.queuedAim);
        this.queuedCast = 0;
      }

      // Willpower Focus Heal
      if (
        input.heal &&
        !this.parryTimer &&
        !this.chargeTime &&
        this.grit >= 3 &&
        this.hp < this.maxHp &&
        this.ground &&
        !input.dir &&
        this.swing <= 0 &&
        !this.diveActive
      ) {
        this.focus += dt;
        if (this.focus >= this.healDuration) {
          this.grit -= 3;
          this.hp++;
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
      if (this.parryTimer > 0 && !this.ground) this.vy = Math.min(60, this.vy);
    } else {
      this.focus = 0;
      this.jumpHold = 0;
      this.vy = this.dashUp ? -DASH_SPEED * Math.SQRT1_2 : 0;
      this.vx = this.dashDir * DASH_SPEED * (this.dashUp ? Math.SQRT1_2 : 1);
    }

    this.queuedParry = Math.max(0, this.queuedParry - dt);
    this.queuedHit = Math.max(0, this.queuedHit - dt);
    if (!this.queuedHit) this.queuedCharge = false;
    this.queuedCast = Math.max(0, this.queuedCast - dt);
    this.queuedDash = Math.max(0, this.queuedDash - dt);
    this.buffer = Math.max(0, this.buffer - dt);
    if (this.state !== "play") return;

    // ═══════════════════════════════════════════════════════════════
    // 100% SOLID 2-AXIS AABB RESOLUTION (Walls + Shutters + Solid Platforms!)
    // ═══════════════════════════════════════════════════════════════
    const solidRects = this.getSolidRects();
    // Step over a lip only when the full standing rectangle above it
    // is clear. This also handles a dash that would otherwise clip the edge.
    const prevX = p.x;
    const windVx = this.dash > 0 ? 0 : this.windForce;
    let resolvedX = limit(prevX + (this.vx + this.recoil + windVx) * dt, 18, this.width - 18);
    if (this.vy >= 0 && !this.diveActive && resolvedX !== prevX) {
      for (const r of solidRects) {
        const rise = p.y - r.y;
        if (rise <= 0 || rise > 10 || r.ledge?.spikes || r.wall?.spikeZones) continue;
        const crosses = (prevX + halfW <= r.x && resolvedX + halfW > r.x) ||
          (prevX - halfW >= r.x + r.w && resolvedX - halfW < r.x + r.w);
        if (!crosses) continue;
        const blocked = solidRects.some(o => o.y < r.y && o.y + o.h > r.y - 44 &&
          o.x < resolvedX + halfW && o.x + o.w > resolvedX - halfW);
        if (!blocked) p.y = r.y;
        break;
      }
    }
    const bodyTop = p.y - 44;
    const bodyBot = p.y - 3;

    // PASS 1: Horizontal movement and solid sides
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
        if (!this.ground && climbable && !isSpikedAt(r.wall, "left")) touchingWall = 1;
      } else if (prevX - halfW >= r.x + r.w - 6 && resolvedX - halfW <= r.x + r.w) {
        resolvedX = r.x + r.w + halfW;
        this.vx = Math.max(0, this.vx);
        if (this.dash > 0 && this.dashDir < 0) {
          this.dash = 0;
          this.shadeActive = false;
        }
        if (!this.ground && climbable && !isSpikedAt(r.wall, "right")) touchingWall = -1;
      } else if (!this.ground && this.dash <= 0 && climbable) {
        if (Math.abs(resolvedX + halfW - r.x) <= 4 && input.dir >= 0 && !isSpikedAt(r.wall, "left")) {
          touchingWall = 1;
        } else if (
          Math.abs(resolvedX - halfW - (r.x + r.w)) <= 4 &&
          input.dir <= 0 &&
          !isSpikedAt(r.wall, "right")
        ) {
          touchingWall = -1;
        }
      }
    }

    p.x = resolvedX;
    // The animated final shutter must also block a blink or dash on the lock frame.
    if (this.boss && this.arenaState === "locked" && this.activeArena) {
      const shutter = this.activeArena.shutters[0];
      const edge = shutter.x + shutter.w + halfW;
      if (p.x <= edge && input.dir < 0 && this.relicPickup) this.gateSealRejectTimer = 0.4;
      p.x = Math.max(edge, p.x);
    }
    this.recoil *= Math.exp(-dt * 12);

    // Restore air abilities on a safe grip, without interrupting the ascent.
    if (!this.ground && this.dash <= 0 && touchingWall !== 0 && this.vy > -120 && !this.diveActive && this.wallLock <= 0) {
      this.wallSlide = touchingWall;
      this.lastWallDir = touchingWall;
      this.wallCoyote = 0.11;
      if (this.vy > WALL_SLIDE_SPEED) this.vy = WALL_SLIDE_SPEED;
      this.air = 0;
      this.airDash = true;
    } else {
      this.wallSlide = 0;
    }

    // PASS 2: Vertical Y movement & solid top/bottom collision (ZERO jumping up through platforms!)
    const lastY = p.y;
    const wasGrounded = Boolean(this.ground);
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
            if (this.dash > 0 && this.dashUp) {
              this.dash = 0;
              this.shadeActive = false;
            }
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
          if (!wasGrounded && this.vy > 325) this.kickDust(p.x, p.y, 0);
          this.vy = 0;
          this.wallSlide = 0;
          this.wallCoyote = 0;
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
            this.ground = r.wall;
          }
          if (this.diveActive) {
            this.resolveDiveSlam();
          }
          break;
        }
      }
    }
    p.y = Math.max(46, p.y);
    if (this.shadeActive && this.relicBonuses.shadeSliceDamage) this.shadeSlice();
    if (this.state !== "play") return;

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
        this.vy = -(sp.speed ?? 920);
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

    // Update Active Boss Pillars
    this.pillars = this.pillars.filter((pl) => {
      if (pl.warn > 0) {
        pl.warn -= dt;
        if (pl.warn <= 0) this.cue("slam", undefined, this.activeBossConfig?.id);
        return true;
      }
      pl.active -= dt;
      if (Math.abs(p.x - pl.x) < pl.w * 0.44 && p.y > pl.y - 255 && p.y <= pl.y + 10) {
        this.hurt(`${this.activeBossConfig.name} pillar`, false, 2);
      }
      return pl.active > 0;
    });

    // Update Bespoke Boss Blasts (Breath Cone, Kinjite Tidal Wall, Demon Claws, Gauntlet Clap, Mane Burst!)
    this.blasts = this.blasts.filter((bl) => {
      if (bl.warn > 0) {
        bl.warn -= dt;
        if (bl.warn <= 0) {
          this.cue("slam", undefined, this.activeBossConfig?.id);
          this.shake = Math.max(this.shake, 0.18);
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
      } else if (bl.kind === "tidalWall") {
        const vx = bl.vx ?? (bl.dir ?? 1) * 400;
        bl.x += vx * dt;
        const hw = (bl.width ?? 46) * 0.5;
        const bh = bl.height ?? 390;
        if (hRight > bl.x - hw && hLeft < bl.x + hw && hBot > bl.y - bh && hTop < bl.y) {
          this.hurt("Kinjite Tidal Wall", false, bl.dmg);
        }
        if (this.activeArena && (bl.x < this.activeArena.x - 40 || bl.x > this.activeArena.x + this.activeArena.w + 40)) {
          return false;
        }
      } else if (bl.kind === "breath") {
        // Garmr sweeping glacial breath cone: sweeps smoothly from angle -> sweepTo over 1.0s
        const dir = bl.dir ?? 1;
        const curAng = bl.angle ?? 0;
        const targetAng = bl.sweepTo ?? -0.96;
        bl.angle = curAng + (targetAng - curAng) * Math.min(1, dt * 1.45);
        this.bossBreathAngle = bl.angle;
        const pxRel = (p.x - bl.x) * dir;
        const pyRel = p.y - 24 - bl.y;
        const dist = Math.hypot(pxRel, pyRel);
        if (pxRel > 12 && dist < bl.r) {
          const pAng = Math.atan2(pyRel, pxRel);
          if (Math.abs(pAng - bl.angle) < (bl.spread ?? 0.22)) {
            this.hurt("Garmr Glacial Breath", false, bl.dmg);
          }
        }
      } else {
        const dist = Math.hypot(p.x - bl.x, p.y - 24 - bl.y);
        if (dist < bl.r - 10) {
          this.hurt(`${this.activeBossConfig.name} blast`, false, bl.dmg);
        }
      }
      return bl.active > 0;
    });

    // Update Manticore Silksong-style Venom-Silk Snare Lines
    this.snareLines = this.snareLines.filter((sn) => {
      if (sn.warn > 0) {
        sn.warn -= dt;
        if (sn.warn <= 0) this.cue("slash");
        return true;
      }
      sn.active -= dt;
      if (segmentIntersectsRect(sn.x1, sn.y1, sn.x2, sn.y2, hLeft, hTop, hRight - hLeft, hBot - hTop)) {
        this.hurt("Venom-Thread Snare", false, sn.dmg);
      }
      return sn.active > 0;
    });

    // Update Arena Traps (Garmr Rime-Fang Caltrops, Rhino/Hannyabal Slag Patches, Magellan Chloro-Ball Mines)
    this.traps = this.traps.filter((tr) => {
      if (tr.warn > 0) {
        tr.warn -= dt;
        if (tr.warn <= 0) {
          if (tr.kind === "chloroMine") {
            // Sequential detonation into a clean circular gas dome!
            this.cue("slam", undefined, this.activeBossConfig?.id);
            this.shake = Math.max(this.shake, 0.14);
            this.blasts.push({
              x: tr.x,
              y: tr.y,
              r: tr.blastR ?? 88,
              warn: 0,
              active: tr.life,
              color: tr.color,
              kind: "focus",
              dmg: tr.dmg,
            });
            return false;
          }
          if (tr.kind === "caltrop") this.cue("slam", undefined, this.activeBossConfig?.id);
        }
        return true;
      }
      tr.life -= dt;
      if (tr.kind === "caltrop") {
        if (hRight > tr.x - 14 && hLeft < tr.x + 14 && hBot > tr.y - 26 && hTop < tr.y) {
          this.hurt("Rime-Fang Caltrop", false, tr.dmg);
        }
      } else if (tr.kind === "slag") {
        if (hRight > tr.x - tr.r && hLeft < tr.x + tr.r && hBot > tr.y - 14 && hTop < tr.y + 4) {
          this.hurt("Molten Slag", false, tr.dmg);
        }
      }
      return tr.life > 0;
    });

    // Update Boss Mirages (Garmr Phantom Pack wolves & Manticore Dune Mirages)
    this.mirages = this.mirages.filter((mr) => {
      if ((mr.warn ?? 0) > 0) {
        mr.warn = (mr.warn ?? 0) - dt;
        if ((mr.warn ?? 0) <= 0 && mr.targetX !== undefined && mr.targetY !== undefined) {
          const dxM = mr.targetX - mr.x;
          const dyM = mr.targetY - mr.y;
          const len = Math.hypot(dxM, dyM) || 1;
          mr.vx = (dxM / len) * 860;
          mr.vy = (dyM / len) * 860;
          this.cue("dash");
        }
        return true;
      }
      mr.life -= dt;
      if (mr.kind === "wolf") {
        const floorY = this.activeArena?.floorY ?? 460;
        mr.vy += 1280 * dt;
        mr.x += mr.vx * dt;
        mr.y += mr.vy * dt;
        if (mr.y >= floorY) {
          mr.y = floorY;
          mr.vy = -340;
        }
      } else {
        mr.x += mr.vx * dt;
        mr.y += mr.vy * dt;
        const floorY = this.activeArena?.floorY ?? 460;
        if (mr.y >= floorY && mr.vy > 0) return false;
      }
      if (Math.abs(p.x - mr.x) < 26 && Math.abs(p.y - 22 - (mr.y - 24)) < 28) {
        this.hurt(mr.kind === "wolf" ? "Phantom Pack" : "Mirage Dive", false, 1);
      }
      if (this.activeArena && (mr.x < this.activeArena.x - 160 || mr.x > this.activeArena.x + this.activeArena.w + 160)) {
        return false;
      }
      return mr.life > 0;
    });

    if (this.state !== "play") return;

    this.checkRelic();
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
      this.pop(p, "Feast! +1");
      return false;
    });
    this.meat = this.meats[0];

    if (p.x >= 98) this.alerted = true;

    // Update Enemies & Floor Boss (respecting solid walls/platforms!)
    for (const e of this.enemies) {
      if (this.state !== "play") return;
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
        if (!bossIsAirborneScripted(this, e) && (e.y < floorY || e.vy < 0)) {
          e.vy += 1480 * dt;
          e.y = Math.min(floorY, e.y + e.vy * dt);
          if (e.y >= floorY) e.vy = 0;
        }
        this.updateBossFSM(e, dt);
        e.push *= Math.exp(-dt * 10);
        // Zero contact damage during stagger, exposed vulnerability kneels, intro, or spacing reposition!
        const contactSafe =
          e.hp <= 0 ||
          this.bossMove === "roar" ||
          (e.phaseInvuln ?? 0) > 0 ||
          e.stagger > 0 ||
          this.bossIntroTimer > 0 ||
          this.bossExposed !== null ||
          this.bossMove === "reposition";
        if (!contactSafe) {
          const contactW = Math.round(21 * cfg.scale);
          const contactH = Math.round(42 * cfg.scale);
          if (Math.abs(p.x - e.x) < contactW && Math.abs(e.y - p.y) < contactH) {
            const heavyContact = e.rolling || (e.lunge > 0 && cfg.heavyDamage);
            this.resolveBossThreat(e, heavyContact ? 2 : 1, e.x, e.y - 32, "contact");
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
            kind: "pulse",
            source: e,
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
        if (e.lunge > 0 && this.canParry(e.x, e.y - 24)) {
          e.lunge = e.windup = 0;
          e.stun = 0.9;
          this.perfectParry(e, false, e.x, e.y - 24);
          continue;
        }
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
          kind: "spit",
          source: e,
          dx: Math.cos(a) * 235,
          dy: Math.sin(a) * 235,
          life: 2.8,
          heavy: false,
        });
      }
    }

    // A lethal reflection (including a parry shockwave) clears the whole salvo
    // in wound(). Never restore earlier survivors or step another hostile shot.
    const salvo = this.bolts;
    let kept = 0;
    for (const bolt of salvo) {
      if (this.state !== "play" || this.bolts !== salvo) break;
      if (this.stepBolt(bolt, dt)) salvo[kept++] = bolt;
    }
    salvo.length = kept;

    // 2D Exit Gate check
    if (this.state === "play" && this.key && Math.abs(p.x - this.gatePos.x) < 38 && Math.abs(p.y - this.gatePos.y) < 70) {
      this.sealFloorRelic();
      this.state = "clear";
    }
  }

  private stepBolt(s: Bolt, dt: number) {
    const p = this.player;
    if ((s.delay ?? 0) > 0) {
      s.delay = (s.delay ?? 0) - dt;
      return true;
    }
    s.age = (s.age ?? 0) + dt;

    // Yo-Yo Harpoon (with taut pause window!) & Converging Boomerang Sickles reverse cleanly!
    if (!s.friendly && (s.kind === "yoyo" || s.kind === "boomerang")) {
      const retAt = s.returnAt ?? 0.5;
      const pDur = s.pauseDur ?? 0;
      if (!s.returning && s.age >= retAt) {
        if (pDur > 0 && s.age < retAt + pDur) {
          // Taut pause mid-air — dash in to hit unarmed Blugori!
          return (s.life -= dt) > 0;
        }
        s.returning = true;
        s.dx = -s.dx * 1.15;
      }
    }
    // Orbiting Spiral Constellation
    if (!s.friendly && s.kind === "spiral" && s.originX !== undefined && s.originY !== undefined) {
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
      } else if ((s.kind === "yoyo" || s.kind === "boomerang") && !s.returning && !s.friendly) {
        s.returning = true;
        s.dx = -s.dx;
      } else {
        this.effects.push({ x: s.x, y: s.y, age: 0, angle: 0, color: s.color ?? "#ffd87a", kind: "clink" });
        return false;
      }
    }

    if (s.friendly) {
      for (const e of this.enemies) {
        if (e.hp <= 0 || (e.kind === "boss" && this.arenaState !== "locked")) continue;
        const cy = e.y - (e.large ? 48 : 24);
        if (Math.abs(s.x - e.x) >= (e.large ? 42 : 23) || Math.abs(s.y - cy) >= (e.large ? 58 : 30) ||
            this.segmentBlocked(s.x, s.y, e.x, cy)) continue;
        const boulder = s.kind === "boulder";
        if (this.wound(e, boulder || s.heavy ? 3 : 2, true, boulder ? 3 : 2)) {
          this.impact(s, "parry");
          this.shake = Math.max(this.shake, 0.16);
        }
        return false;
      }
    } else if (Math.abs(s.x - p.x) < 19 && s.y > p.y - 46 && s.y < p.y + 4) {
      if (s.reflectable !== false && this.canParry(s.x, s.y)) {
        this.reflectBolt(s);
        return true;
      }
      this.hurt(s.heavy ? "Heavy attack" : "Boss projectile", false, s.dmg ?? 1);
      return s.kind === "yoyo" || s.kind === "boomerang";
    }
    return (s.life -= dt) > 0;
  }
}
