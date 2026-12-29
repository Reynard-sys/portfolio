import {
  allies,
  COLS,
  CRUMBLE_SECONDS,
  REFORM_SECONDS,
  crests,
  depthAtY,
  flipState,
  floorNumber,
  floors,
  hazardPos,
  isKeeper,
  kit,
  retractState,
  springs,
  TILE,
  world,
  SOAR_CHARGE,
  zoneAt,
  WORLD_H,
  WORLD_W,
  type ArenaDef,
  type Crest,
  type Hazard,
  type Item,
  type Kind,
  type Platform,
  type Point,
  type Solid,
  type Zone,
} from "./world";
import { ABYSS_FLOOR, HALFWAY, CHASE_ENDS, CHASE_PACE, CHASE_WAKES, VENOM_PACE, chaseTrail, trailAt, trailOf } from "./escapes";
import type { Input, Cue } from "../engine";
import { bodies, clamp, helpless, makeFoe, moveOf, setAct, stagger, steady, stepFoe, type Foe } from "./foes";
import { begin, bossHints, catchUp, dueTale, inkMarks, scenes, stepTelling, type InkMark, type Shot as SceneShot, type Telling } from "./tale";
import { boonOf } from "./boons";
import { Footfalls, surface } from "./footing";
import { makeBolt, stepShots, strikeShots, type Bolt, type Shot } from "./shots";
import { castArt, dropArt, finishArt, stepFlurry, stepStrike, stepTouch, stepVortex, touch, strongArt } from "./crest";
import { DEFAULT_ASSIST, type Assist } from "./options";

export type Controls = Input & { use?: boolean; claw?: boolean; clawHeld?: boolean; dashHeld?: boolean };
export const SAVE = "arcade:escape:breakout:3";

export type Save = {
  version: 3;
  flags: string[];
  seen: string[];
  cell: string;
  crest: Crest;
  seconds: number;
  deaths: number;
  bossLosses?: Record<string, number>;
};

const MAX_SAVE_SECONDS = 360_000;
const MAX_SAVE_DEATHS = 1_000_000;
const KNOWN_FLAGS: ReadonlySet<string> = (() => {
  const ok = new Set<string>([
    ...Object.keys(crests),
    ...Object.keys(allies),
    ...Object.keys(kit),
    "Key",
    "Clawline",
    "armBypass",
    "story:impel-down",
    "note:5",
    "note:10",
    "escaped:abyss",
    "gate:armory",
    "Short12",
    "Short45",
  ]);
  for (const it of world.items) {
    ok.add(it.id);
    for (const f of it.need) ok.add(f);
  }
  for (const sl of world.solids) {
    if (sl.id) ok.add(sl.id);
    if (sl.openWhen) for (const f of sl.openWhen) ok.add(f);
    if (sl.closedWhen) for (const f of sl.closedWhen) ok.add(f);
  }
  for (const p of world.platforms) if (p.unlock) ok.add(p.unlock);
  for (const h of world.hazards) if (h.need) ok.add(h.need);
  for (const a of world.arenas) {
    ok.add("clear:" + a.id);
    // Packs beaten before a loss stay beaten
    if (a.id === "clash") for (let i = 1; i <= a.waves.length; i++) ok.add("clash:" + i);
    if (a.needSwitch) ok.add(a.needSwitch);
  }
  for (const id of Object.keys(scenes)) ok.add(id.startsWith("ink:") ? id : "tale:" + id);
  for (const m of inkMarks) ok.add("ink:" + m.id);
  for (const id of [...Object.keys(crests), ...Object.keys(kit), "Ivankov"]) ok.add("new:" + id);
  return ok;
})();
const MAX_SAVE_FLAGS = Math.max(256, KNOWN_FLAGS.size);

export function readSave(raw: string | null): Save | null {
  try {
    const s = JSON.parse(raw ?? "null");
    if (!s || typeof s !== "object" || Array.isArray(s) || s.version !== 3) return null;
    if (!Array.isArray(s.flags) || !s.flags.every((f: unknown) => typeof f === "string")) return null;
    if (!Array.isArray(s.seen)) return null;
    if (typeof s.seconds !== "number" || !Number.isFinite(s.seconds)) return null;
    if (typeof s.deaths !== "number" || !Number.isInteger(s.deaths) || s.deaths < 0 || s.deaths > MAX_SAVE_DEATHS) return null;
    // The original Leopard unlock used the fruit class as its save key.
    const crestRaw = s.crest === "Zoan" ? "Leopard" : s.crest;
    if (typeof crestRaw !== "string" || !Object.hasOwn(crests, crestRaw)) return null;
    const crest = crestRaw as Crest;
    const flagSet = new Set<string>();
    for (const rawKey of s.flags) {
      const key = rawKey === "Zoan" ? "Leopard" : rawKey;
      if (key.length > 48 || !KNOWN_FLAGS.has(key)) continue;
      flagSet.add(key);
      if (flagSet.size >= MAX_SAVE_FLAGS) break;
    }
    if (!flagSet.has(crest)) return null;
    const flags = flagSet.has("Rubber") ? [...flagSet] : ["Rubber", ...flagSet];
    // A room that was renamed or cut since must cost one room, never the whole campaign
    const seenSet = new Set<string>();
    for (const id of s.seen) if (typeof id === "string" && Object.hasOwn(world.zoneById, id)) seenSet.add(id);
    const seen = seenSet.size ? [...seenSet] : ["dock"];
    const cell = typeof s.cell === "string" && world.cells.some((c) => c.item.id === s.cell) ? s.cell : "dock";
    const seconds = clamp(s.seconds, 0, MAX_SAVE_SECONDS);
    let bossLosses: Record<string, number> | undefined;
    if (s.bossLosses && typeof s.bossLosses === "object" && !Array.isArray(s.bossLosses)) {
      const clean: Record<string, number> = {};
      for (const [k, v] of Object.entries(s.bossLosses)) {
        if (Object.hasOwn(world.arenaById, k) && typeof v === "number" && Number.isInteger(v) && v > 0)
          clean[k] = Math.min(9999, v);
      }
      if (Object.keys(clean).length) bossLosses = clean;
    }
    const out: Save = { version: 3, flags, seen, cell, crest, seconds, deaths: s.deaths };
    if (bossLosses) out.bossLosses = bossLosses;
    return out;
  } catch {}
  return null;
}

export type { Foe } from "./foes";
export type { Bolt } from "./shots";

/** What a fallen guard leaves for a moment: a body in the air. */
export type Corpse = { foe: Foe; x: number; y: number; vx: number; vy: number; spin: number; angle: number; life: number; floor: number };

export type Fx = Point & { color: string; life: number; radius: number };

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity?: number;
  kind?: "dust" | "spark" | "silk" | "ember" | "ring";
};


/**
 * Silksong-faithful Horizontal-Only Clawline harpoon state.
 * Fires strictly horizontally (dy === 0), pauses gravity during needle cast,
 * zips horizontally into rings / enemies / orbs / walls, and executes crisp vaults!
 */
export type ClawState = {
  phase: "cast" | "pull";
  dir: -1 | 1;
  originX: number;
  originY: number;
  tipX: number;
  tipY: number;
  targetX: number;
  targetY: number;
  /** Where the hand visibly takes hold. The pull itself stays level. */
  gripY: number;
  kind: "ring" | "enemy" | "orb" | "watchSnail" | "wall" | "air";
  enemy?: Foe;
  hazardKey?: string;
  timer: number;
  pluck: number;
};

export type ClawTarget = {
  x: number;
  y: number;
  kind: "ring" | "enemy" | "orb" | "watchSnail";
  enemy?: Foe;
  hazardKey?: string;
};

// ============================================================================
// At 60 Hz the held jump rises 180.5 px in 24 ticks, including the apex assist.
// ============================================================================
const dt = 1 / 60;
const HALF_W = 16;
const BODY_H = 64;
const pits = world.hazards.filter(h => !h.dir && (h.type === "spikes" || h.type === "ice-pit" || h.type === "lava" || h.type === "abyss"));
const NEVER = -1e9;
/** From the last blow to the dark. */
export const DYING = 0.95;

/** Seconds an upgrade is held up before its card opens. */
export const CLAIM = 0.95;
export const PHYSICS = {
  RUN_SPEED: 360,
  SPRINT_SPEED: 580,
  GROUND_ACCEL: 5000,
  GROUND_TURN: 8800,
  GROUND_DECEL: 6100,
  AIR_ACCEL: 3350,
  AIR_TURN: 6100,
  AIR_DRAG: 2280,
  JUMP_VY: -1000,
  DOUBLE_JUMP_VY: -945,
  WALL_KICK_VY: -915,
  WALL_KICK_VX: 435,
  WALL_STEER_LOCK: 0.12,
  WALL_SLIDE_MAX: 112,
  RISE_GRAV: 2840.8163,
  FALL_GRAV: 4687.3469,
  APEX_THRESHOLD: 210,
  APEX_GRAV_MULT: 0.6,
  APEX_AIR_BOOST: 1.1,
  MAX_FALL: 920,
  JUMP_CUT: 0.46,
  COYOTE_TICKS: 7,
  BUFFER_TICKS: 8,
  WALL_COYOTE_TICKS: 8,
  DASH_BUFFER_TICKS: 10,
  CLAW_BUFFER_TICKS: 6,
  STRIKE_BUFFER_TICKS: 5,
  CORNER_NUDGE: 16,
  LEDGE_STEP: 8,
  LEDGE_CATCH: 26,
  HEAD_DUCK: 12,
  CLAW_RANGE: 390,
  CLAW_BAND_Y: 72,
  CLAW_CAST_SPEED: 4200,
  CLAW_PULL_SPEED: 1860,
  CLAW_AIR_DIST: 225,
  SOAR_SPEED: 1420,
  SOAR_RISE: 1020,
  SOAR_TIME: 1.2,
  /** Upward speed left when the push ends: about 70px of glide. */
  SOAR_EXIT: 620,
  SOAR_CLEARANCE: 40,
} as const;

/** Haki for one bind, which gives back two hearts. */
export const HEAL_COST = 5;
/** Seconds after a blow before a heal can start. Shorter than this, being hit bought a free heal. */
export const WINDED = 1;
/** For this long after a blow, striking back at a keeper feeds him little: trading hits does not pay for a heal. */
const TRADED = 2.4;

export { clamp };
const near = (a: Point, b: Point, w = 72, h = 70) => Math.abs(a.x - b.x) < w && Math.abs(a.y - b.y) < h;

/** A head out of the venom, or a tendril out of the dark. */
export type Surge = { x: number; at: number; room: number };
export const SURGE = { warn: 0.72, up: 0.16, hold: 0.3, gone: 1.75, reach: 300 };
export function surgeHeight(q: Surge, time: number) {
  const u = time - q.at - SURGE.warn;
  if (u <= 0) return 0;
  if (u < SURGE.up) return q.room * Math.sin((u / SURGE.up) * Math.PI * 0.5);
  const back = (u - SURGE.up - SURGE.hold) / (SURGE.gone - SURGE.warn - SURGE.up - SURGE.hold);
  return q.room * (back <= 0 ? 1 : 1 - Math.min(1, back) ** 2);
}

/** A rising flood keeps up with a climb, then creeps. A crossing gains no height, so the lead is all the time there is. */
const flood = (lead: number, pace: number) => pace * (lead > 400 ? 2 : lead > 300 ? 1.2 : lead > 150 ? 0.75 : 0.42);

function approach(cur: number, target: number, maxDelta: number): number {
  if (cur < target) return Math.min(target, cur + maxDelta);
  if (cur > target) return Math.max(target, cur - maxDelta);
  return target;
}

/** Name and epithet for the card. */
export const keeperNames: Partial<Record<Kind, readonly [string, string]>> = {
  alpha: ["Blugori Alpha", "Axe of the Crimson Hell"],
  bull: ["Minotaurus", "Jailer Beast of the Starvation Hell"],
  rhino: ["Minorhinoceros", "Jailer Beast"],
  hanny: ["Hannyabal", "Vice Warden of Impel Down"],
  teach: ["Blackbeard", "Marshall D. Teach · Warlord of the Sea"],
  venom: ["Magellan", "Chief Warden of Impel Down"],
  demon: ["Magellan", "Hell’s Judgment"],
};

const shotCues: Partial<Record<SceneShot, [number, Cue][]>> = {
  orders: [[0.316, "cut"]],
  card: [[0.333, "relicHum"]],
  descent: [[0.14, "shade"]],
  venom: [[0.252, "shade"], [0.488, "hurt"]],
  shelter: [[0.515, "shutter"]],
  treatment: [[0.39, "crystal"]],
  recovery: [[0.23, "heal"]],
  cell: [[0.35, "clink"]],
  climbing: [[0.52, "break"]],
  wake: [[0.456, "slam"]],
  switch: [[0.365, "shutter"]],
  gates: [[0.06, "shutter"], [0.94, "gateSealed"]],
};

export const story: Record<string, string> = {
  block: "A red nose pokes through the bars. Someone’s trying to pick the lock.",
  watch: "The trees are blades. Even the grass cuts.",
  pens: "A wax key is melting between the bars.",
  sear: "Fresh scissor marks run straight through the stone.",
  snow: "The footprints turn west. Somewhere underfoot, a crowd is singing.",
  vault: "A voice above the cells is asking for news of Whitebeard.",
  landing: "Navy orders · Pull every ship away from the prison.",
  station: "The prisoners are passing wax keys from hand to hand.",
  kennels: "Strike down on the watch snails to bounce and refresh your dash.",
  bridge: "The Sphinx is awake. Run!",
  shaft: "Venom rising. Swing between the rings and kick off the outer walls.",
  threshold: "Rest here before the furnace shaft.",
  bulkhead: "Outrun the rising lava. Daylight is above.",
};

/** How long a struck thing rings, and how long the star on it lasts. */
export const JOLT = 0.42;
export const SPARK = 0.16;
/** Which thing each blow key belongs to. */
export const HIT_KEY: Partial<Record<string, string>> = {
  ring: "ring", orb: "orb", watchSnail: "wm", saw: "saw", retract: "ret", spikes: "spk", "ice-pit": "spk",
};
type Jolt = { dx: number; dy: number; life: number };
type Spark = { x: number; y: number; angle: number; color: string; life: number; size: number };

/** Seconds of safety after a return to safe ground, counted from his first move. */
export const GRACE = 0.8;

export class Run {
  zone: Zone = world.zoneById.dock;
  flags = new Set<string>(["Rubber"]);
  seen = new Set<string>(["dock"]);
  cell = "dock";
  crest: Crest = "Rubber";
  seconds = 0;
  deaths = 0;
  time = 0;
  tickCount = 0;

  x = 180;
  y = 440;
  vx = 0;
  vy = 0;
  face = 1;
  hp = 6;
  haki = 6;
  focus = 0;
  /** When he was last hurt. The breath after a blow is for getting away, not for eating. */
  struckAt = NEVER;
  /** Seconds left of his fall, between the last blow and the defeat. */
  dying = 0;
  /** The last blow came from the floor or the tide: there is nothing to fall onto. */
  drowned = false;
  /** Where moving things stood a tick ago, so a fast screen can draw them in between. */
  private stood = new WeakMap<Point, Point>();
  private stoodAngle = new WeakMap<Corpse, number>();
  private prevTime = 0;
  private prevAbyssY = world.metrics.abyssStartY;
  private prevVenomY = world.metrics.venomStartY;
  private prevSphinxX = chaseTrail[0].x;
  private prevSphinxY = chaseTrail[0].y;
  private prevSphinxS = 0;
  private prevLiftY = world.metrics.liftBottomY;
  private prevClaw?: ClawState;
  private prevClawTipX = 0;
  private prevClawTipY = 0;
  private interpObj: Point[] = [];
  private interpXY = new Float64Array(512);
  private interpCorpse: Corpse[] = [];
  private interpAng = new Float64Array(64);
  private interpSurge: Surge[] = [];
  private interpSurgeAt = new Float64Array(32);
  /** Times in this fight a keeper has caught him healing beside it. */
  caught = 0;

  platforms: Platform[] = [];
  onGround = true;
  on?: Platform;
  wallDir = 0;
  lastWallSide = 0;
  ledge: Point = { ...world.metrics.dockSpawn };

  // Whole-tick grace stamps (platformer skill Pattern 1 + §9)
  private lastGroundTick = NEVER;
  private lastJumpPressTick = NEVER;
  private lastWallTick = NEVER;
  private lastDashPressTick = NEVER;
  private lastClawPressTick = NEVER;
  private prevJumpHeld = false;
  private lastStrikePressTick = NEVER;
  private strikeAim = 0;
  private fallStartY = 0;
  stride = 0;
  landedAt = NEVER;
  lastStepAt = NEVER;
  footfalls = new Footfalls();
  /** Nearest active surface below the airborne player, shared by pose and shadow. */
  shadow?: Point & { w: number };

  enemies: Foe[] = [];
  bolts: Bolt[] = [];
  corpses: Corpse[] = [];
  /** A line somebody is shouting, held above their head. */
  shouts: { foe: Foe; text: string; life: number }[] = [];
  /** Title card for a keeper's entrance. */
  card?: { name: string; title: string; at: number; right: boolean };
  /** Seconds during which the world runs at half speed. */
  slowmo = 0;
  fx: Fx[] = [];
  particles: Particle[] = [];
  trail: Point[] = [];
  orbPulses = new Map<string, number>();
  springPulses = new Map<string, number>();
  snailPulses = new Map<string, number>();
  /** Things just struck: they flinch, flash and settle. */
  jolts = new Map<string, Jolt>();
  /** Where a blow landed, drawn as a star for a few frames. */
  sparks: Spark[] = [];
  /** Pogos and Clawline catches since last touching stone. */
  /** Blows taken by walls that have not given way yet. */
  chips = new Map<string, number>();
  private chipped = new Map<string, number>();
  streak = 0;
  /** Seconds of glow left after the air moves come back. */
  fresh = 0;
  /** The camera leans into a blow and springs back. */
  kickX = 0;
  kickY = 0;
  /** Runs through hit-stop, so the shake never freezes off-centre. */
  clock = 0;
  private platVx = 0;

  activeArena?: ArenaDef;
  wave = 0;
  waveDelay = 0;
  liftY = world.metrics.liftBottomY;
  /** When the current arena sealed. */
  arenaAt = 0;
  /** When the ends of the pier fall in the last fight. Zero until it is hurt enough. */
  pierGoes = 0;

  // Chases (Sphinx on bridge, Rising Venom in Lockdown Shaft, Escape the Abyss in Bulkhead!)
  sphinxActive = false;
  /** How far along its trail the beast has come, and where that puts it. */
  sphinxS = 0;
  sphinxX = chaseTrail[0].x;
  sphinxY = chaseTrail[0].y;
  venomActive = false;
  venomY = world.metrics.venomStartY;
  abyssActive = false;
  /** Whether this climb has already given its two hearts. */
  private winded = false;
  abyssY = world.metrics.abyssStartY;
  /** Heads and tendrils striking up out of whatever is rising. */
  surges: Surge[] = [];
  private surgeIn = 2;
  respite = 0;
  chaseProgress = 0;

  // Camera deadzone focus & Squared-Trauma Juice (0..1)
  previousX = this.x;
  previousY = this.y;
  cameraCut = true;
  camX = 0;
  camY = 40;
  /** When somebody last threw at him on a ledge, and how far the view has dipped to show it. */
  throwAt = NEVER;
  throwDip = 0;
  /** How far the camera has tipped up to fit the giant in. */
  giantLift = 0;
  duelWidth = 0;
  camFocusX = 240;
  camFocusY = 560;
  camFloorY = 560;
  /** Where the lift was when the camera last looked. */
  camLiftY = NaN;
  leadX = 0;
  leadY = 0;
  frameX = 0;
  frameY = 0;
  lookHold = 0;
  lookY = 0;
  trauma = 0;
  freeze = 0;
  private ramp = 0;
  hitStop(frames: number) {
    if (frames > this.freeze) this.ramp = this.freeze = frames;
  }

  // Visual-only Squash & Stretch spring (game-feel skill Pattern 3 — NEVER touches collision!)
  scaleX = 1;
  scaleY = 1;
  tilt = 0;
  /** Pixels the drawn body still trails below the feet after a mantle. */
  climb = 0;
  /** Blackout that covers the cut back to a safe ledge. 1 is opaque. */
  veil = 0;

  // UI Banners & State
  /** The story. Off unless the campaign asks for it, so a bare simulation never stops to talk. */
  tales = false;
  /** Reduced motion: text appears whole and pictures wait to be turned. */
  taleCalm = false;
  tale?: Telling;
  /** Seconds the world has spent waiting on the story. The scenery keeps moving through them. */
  taleTime = 0;
  /** Lets a rescue finish before anybody speaks about it. */
  taleHold = 0;
  /** A keeper whose scene waits for the player to land. */
  private taleArena?: ArenaDef;
  panel: "play" | "cell" | "chart" | "end" | "dead" | "boon" = "play";
  /** The upgrade in his hands: held up for a moment, then shown on its card. */
  claiming?: { id: string; left: number; chest?: Item };
  /** When a keeper last dropped one. */
  boonAt = NEVER;
  /** The upgrade he has yet to try. The HUD keeps its keys in view until he does. */
  get learning(): string | undefined {
    for (const f of [...this.flags].reverse()) if (f.startsWith("new:")) return f.slice(4);
  }
  /** A new crest only needs saying once: it is worn by choice, not learned. */
  crestTill = -1;
  message = "";
  notice = 0;
  floorBanner = "";
  floorBannerSub = "";
  floorBannerTimer = 0;
  lastFloor = 1;

  // Combat & Silksong Traversal State
  invuln = 0;
  /** Set by a return to safe ground. It waits for his first move, then nothing can hurt him until it runs out. */
  grace = 0;
  hurt = 0;
  parry = 0;
  parryCD = 0;
  dash = 0;
  dashCD = 0;
  dashDir = 1;
  dashCarry = 0;
  /** Hold Dash past the end of a dash to keep running fast, even through a jump. */
  sprint = false;
  private sprintArmed = false;
  /** Ticks without a direction during a sprint. Rolling between two keys must not end it. */
  private coasting = 0;
  /** A jump or dash asked for while the claw had hold of him. */
  private clawAsk: { jump?: boolean; dash?: boolean } = {};
  airDash = true;
  double = true;
  dive = false;
  claw?: ClawState;
  clawCD = 0;
  airClaw = true;
  clawVault = 0;
  springCD = 0;
  /** A spring steers an idle player along its arc until they land or steer. */
  arc = 0;
  soar = 0;
  /** Feet height where the current soar stops pushing. */
  soarTop = 0;
  private soarHeld = false;
  soarCharge = 0;
  /** Winding up on a golden beacon, which needs no silk of his own. */
  private beam = false;
  inUpdraft = false;
  cut = false;
  kick = 0;
  recoil = 0;
  swing = 0;
  cool = 0;
  aim = 0;
  charge = 0;
  held = false;
  strong = false;
  strike = 1;
  fury = 0;
  combo = 0;
  lastStrike = -1;
  skillFlash = 0;
  struck = new Set<Foe>();
  pogoStruck = new Set<string>();
  /** This swing has already thrown him back up: one blow, one bounce. */
  pogoed = false;
  /** Bounces off a keeper since he last stood on the floor for a moment. */
  hops = 0;
  private footing = 0;
  /** One hang in the air to eat for every time he has something under him. Letting go spends it. */
  private airMeal = true;
  pending: Partial<Controls> = {};
  ending = 0;
  private skip = false;
  /** Seconds left of a Gatling. */
  flurry = 0;
  lastCast = NEVER;
  /** When the last dash ended, so a blow thrown out of it carries its speed. */
  dashedAt = NEVER;
  /** This blow came out of a dash. */
  lunge = false;
  private divedAt = NEVER;
  private diveFrom = 0;
  burstAt = NEVER;
  /** The same moment on the clock that runs through hit-stop, so the lightning never hangs on its first drawing. */
  burstClock = NEVER;
  /** When a parry last met steel or a shot. */
  parriedAt = NEVER;
  /** Keepers already introduced this session, so a retry gets to the fight. */
  private met = new Set<Kind>();
  /** Defeats per keeper arena; tactical hints wait until the second loss. */
  bossLosses: Record<string, number> = {};
  private lastBossLost?: string;

  /** Assist multipliers (all off / 1 by default). */
  assist: Assist = { ...DEFAULT_ASSIST };

  setAssist(next: Partial<Assist>) {
    const prevExtra = this.assist.extraHearts;
    this.assist = {
      speed: clamp(next.speed ?? this.assist.speed, 0.7, 1),
      extraHearts: Math.max(0, Math.min(4, Math.round(next.extraHearts ?? this.assist.extraHearts))),
      graceScale: clamp(next.graceScale ?? this.assist.graceScale, 1, 2),
      chaseScale: clamp(next.chaseScale ?? this.assist.chaseScale, 0.65, 1),
    };
    const delta = this.assist.extraHearts - prevExtra;
    if (delta > 0) this.hp = Math.min(this.maxHP, this.hp + delta);
    else if (delta < 0) this.hp = Math.min(this.maxHP, this.hp);
  }

  cue: (cue: Cue | "alert", step?: number) => void = () => {};
  persist: (save: Save | null) => void = () => {};

  constructor(s?: Save | null) {
    if (s) {
      this.flags = new Set(s.flags);
      this.cell = s.cell;
      this.crest = s.crest;
      this.seconds = s.seconds;
      this.deaths = s.deaths;
      this.seen = new Set(s.seen);
      if (s.bossLosses) this.bossLosses = { ...s.bossLosses };
    }
    this.respawn();
  }

  /** Compatibility alias for HUD & components referencing `g.room`. */
  get room(): Zone {
    return this.zone;
  }

  /** True once Horizontal Clawline is unlocked (flag "Stretch" or alias "Clawline"). */
  get hasClawline(): boolean {
    return this.has("Stretch") || this.has("Clawline");
  }

  /** True once authentic Silksong grounded Silk Soar is unlocked (Level 6 Deepest Cells!). */
  get hasSoar(): boolean {
    return this.has("Soar");
  }

  get depthMeters(): number {
    return depthAtY(this.y);
  }

  get crew() {
    return Object.keys(allies).filter((n) => this.has(n));
  }
  get trueEnding() {
    return this.crew.length === 6;
  }
  get noteCount() {
    return inkMarks.filter((m) => this.has("ink:" + m.id)).length;
  }
  get maxHP() {
    return 6 + this.count("meat") + (this.noteCount >= 10 ? 1 : 0) + this.assist.extraHearts;
  }
  get maxHaki() {
    return 6 + this.count("haki") * 2 + (this.noteCount >= 5 ? 2 : 0);
  }
  get healTime() {
    return this.has("Ivankov") ? 0.44 : 0.52;
  }
  get power() {
    return (2 + this.count("arm") * 0.35) * (this.poisoned ? 0.55 : 1);
  }
  get poisoned() {
    return (this.has("clear:cauldron") || this.zone.floor === 5 || this.zone.floor === 6) && !this.has("Ivankov");
  }
  get fruit() {
    return crests[this.crest];
  }
  get ready() {
    return !this.activeArena;
  }
  get bypass() {
    return (
      this.activeArena?.id === "lift" &&
      this.has("Bon Clay") &&
      (this.wave >= this.activeArena.waves.length || (this.wave === this.activeArena.waves.length - 1 && !this.enemies.some((e) => e.arenaId === "lift")))
    );
  }
  get wind() {
    return this.zone.id === "snow" ? Math.sin(this.time * 1.62) * 58 : 0;
  }
  get lifting() {
    const cleared = this.has("clear:lift");
    return this.has("Lift") && this.liftY > world.metrics.liftTopY && (cleared || this.activeArena?.id === "lift");
  }
  /** Nobody steps off a moving lift, and open sky is not a way over the wall. */
  get bounds(): [number, number] {
    if (this.lifting && this.x > 8040 && this.y < world.metrics.liftBottomY + 40) return [8040 + HALF_W, 8880 - HALF_W];
    if (this.zone.id === "dock") return [120 + HALF_W, WORLD_W - HALF_W];
    if (this.zone.id === "last") return [7280 + HALF_W, WORLD_W - HALF_W];
    if (this.zone.id === "gates") return [HALF_W, 9680 - HALF_W];
    return [HALF_W, WORLD_W - HALF_W];
  }
  get phase3() {
    // The pier groans before it goes
    return this.pierGoes > 0 && this.time >= this.pierGoes;
  }

  get objective(): string {
    if (this.bypass) return "Bon Clay’s hatch is open at the left wall. It skips the last wave";
    if (this.activeArena) {
      if (this.activeArena.waves.length > 1)
        return `Lockdown · Wave ${Math.max(1, this.wave)} / ${this.activeArena.waves.length}`;
      return this.zone.goal;
    }
    if (this.zone.id === "clash" && this.has("clear:clash"))
      return this.has("Dark") ? "Return west to the chimney" : "Claim the Dark Fruit on the east side";
    if (this.abyssActive) {
      return this.y <= 1000 && Math.abs(this.x - world.metrics.abyssSoarX) < 220
        ? "Hold Up + Clawline at the golden beacon"
        : "Beat the rising lava to the golden chimney";
    }
    if (this.zone.id === "dust") {
      return this.has("West") && this.has("East")
        ? "Both levers are down. Drop through the middle door"
        : `Two levers hold the middle door · ${this.has("West") ? "✓ " : ""}West / ${this.has("East") ? "✓ " : ""}East`;
    }
    const prize = world.items.find((i) => i.type === "boon" && this.activeItem(i));
    if (prize && zoneAt(prize.x, prize.y - 20).id === this.zone.id) return `Claim the ${prize.label}`;
    if (this.zone.id === "alpha" && this.has("Key")) return "The key fits the door to the east";
    if (this.zone.id === "pit" && this.has("Dive") && !this.has("smash:pit"))
      return "Jump, then Down + Cast to break the cracked floor";
    if (this.zone.id === "magma" && this.has("Double"))
      return "The chute is open. Drop down to the warden";
    if (this.zone.id === "sanctuary" && this.has("Burst"))
      return "The tunnel east is open. It leads to the lowest floor";
    if (this.zone.id === "ace" && this.has("Flame"))
      return this.has("clear:clash") ? "Soar up the chimney" : "↑ Escape · Blackbeard (optional) →";
    return this.zone.goal;
  }

  /** Nearest valid horizontal Clawline target in facing direction (for HUD reticle glint). */
  get clawTarget(): ClawTarget | null {
    if (!this.hasClawline || this.claw) return null;
    return this.findHorizontalClawTarget(this.face);
  }

  /** The soar beam the player is standing in, if any. */
  get soarBeacon(): Hazard | undefined {
    return world.hazards.find(
      (h) =>
        h.type === "soar" &&
        (!h.need || this.has(h.need)) &&
        Math.abs(this.x - h.x) <= (h.w ?? 140) * 0.55 &&
        this.y <= h.y + 28 &&
        this.y >= h.y - 120,
    );
  }

  get onSoarBeacon(): boolean {
    return this.soarBeacon !== undefined;
  }

  /** A beam carries you to its ledge and no further. Anywhere else, hold to climb. */
  private launchSoar(held: boolean) {
    const beam = this.soarBeacon;
    this.soar = PHYSICS.SOAR_TIME;
    this.soarTop = beam?.top !== undefined ? beam.top - PHYSICS.SOAR_CLEARANCE : this.y - PHYSICS.SOAR_RISE;
    this.soarHeld = held && !beam;
  }

  has = (key: string) => this.flags.has(key);
  count(prefix: string) {
    return [...this.flags].filter((f) => f.startsWith(prefix)).length;
  }
  tellStories() {
    this.tales = true;
    catchUp(this);
  }
  /** Opens a scene, once. Notes in ink may be read again. */
  tell(id: string): boolean {
    if (!this.tales || !scenes[id] || (!id.startsWith("ink:") && this.has("tale:" + id))) return false;
    this.tale = begin(id, this);
    this.notice = 0;
    if (this.tale.scene.beats[0].toll) this.cue("slam");
    return true;
  }
  /** Presses that turn a page never reach the fight behind it. */
  private stepTale(a: Controls) {
    const t = this.tale!;
    const beat = t.beat;
    const { shot, secs } = t.scene.beats[beat];
    // Keep effects on the simulation clock. Skipping cannot leave a delayed impact behind.
    if (shot && secs && !this.taleCalm) {
      for (const [at, sound] of shotCues[shot] ?? []) {
        if (t.age < at * secs && t.age + dt >= at * secs) this.cue(sound);
      }
    }
    // Let the room finish fading in even when the first line starts on arrival.
    if (t.scene.kind === "talk") this.veil = Math.max(0, this.veil - 2.6 * dt);
    this.taleTime += dt;
    this.clock += dt;
    this.trauma = Math.max(0, this.trauma - 2.8 * dt);
    this.held = a.hit;
    this.charge = 0;
    this.pending = {};
    const pressed = Boolean(a.jump || a.hit || a.use || a.cast || a.dash || a.parry || a.claw);
    if (stepTelling(t, dt, pressed, Boolean(a.jumpHeld || a.hit), this.taleCalm)) this.endTale();
    else if (t.beat !== beat && t.scene.beats[t.beat].toll) this.cue("slam");
  }
  endTale() {
    const t = this.tale;
    if (!t) return;
    this.tale = undefined;
    this.held = true;
    this.invuln = Math.max(this.invuln, 0.3);
    if (t.scene.kind === "paint") this.veil = 1;
    this.mark(t.id.startsWith("ink:") ? t.id : "tale:" + t.id);
    if (t.id.startsWith("ink:")) {
      const notes = this.noteCount;
      if (notes >= 5 && !this.has("note:5")) {
        this.mark("note:5");
        this.haki = Math.min(this.maxHaki, this.haki + 2);
        this.cue("relicPickup");
        this.say("5 wall notes found · +2 Max Haki", 4.2);
      }
      if (notes >= 10 && !this.has("note:10")) {
        this.mark("note:10");
        this.hp = Math.min(this.maxHP, this.hp + 1);
        this.cue("relicPickup");
        this.say("10 wall notes found · +1 Max Heart", 4.2);
      }
    }
  }
  /** A note within reach. */
  get inkMark(): InkMark | undefined {
    return this.tales && !this.activeArena ? inkMarks.find((m) => near(m, this, 62, 40)) : undefined;
  }
  save(): Save {
    return {
      version: 3,
      cell: this.cell,
      flags: [...this.flags],
      seen: [...this.seen],
      crest: this.crest,
      seconds: this.seconds,
      deaths: this.deaths,
      bossLosses: Object.keys(this.bossLosses).length ? { ...this.bossLosses } : undefined,
    };
  }
  mark(...keys: string[]) {
    for (const key of keys) this.flags.add(key);
    this.persist(this.save());
  }
  say(text: string, t = 3.2) {
    this.message = text;
    this.notice = t;
  }
  addTrauma(amount: number) {
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }
  /**
   * One bundle for every solid contact in the air: a held frame, a lean of the camera,
   * a flash on the thing struck and a note one step above the last.
   */
  private impact(key: string, x: number, y: number, dx: number, dy: number, color: string, stop: number) {
    this.streak++;
    this.fresh = 0.3;
    this.jolts.set(key, { dx, dy, life: JOLT });
    this.sparks.push({ x, y, angle: Math.atan2(dy, dx), color, life: SPARK, size: 1 + Math.min(this.streak, 6) * 0.07 });
    this.freeze = Math.max(this.freeze, stop);
    this.addTrauma(0.36);
    this.kickX = dx * 11;
    this.kickY = dy * 9;
  }
  squash(sx: number, sy: number) {
    this.scaleX = sx;
    this.scaleY = sy;
  }
  spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    opts: { speed?: number; up?: number; size?: number; life?: number; gravity?: number; kind?: Particle["kind"]; spread?: number; angle?: number } = {},
  ) {
    const spd = opts.speed ?? 160;
    const up = opts.up ?? 60;
    const spread = opts.spread ?? Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const a = (opts.angle ?? 0) + (i / Math.max(1, count)) * spread + (Math.random() - 0.5) * 0.5;
      const mag = spd * (0.45 + Math.random() * 0.75);
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(a) * mag,
        vy: Math.sin(a) * mag - up,
        life: (opts.life ?? 0.34) * (0.7 + Math.random() * 0.5),
        maxLife: opts.life ?? 0.34,
        size: (opts.size ?? 3.5) * (0.7 + Math.random() * 0.6),
        color,
        gravity: opts.gravity ?? 420,
        kind: opts.kind ?? "dust",
      });
    }
    if (this.particles.length > 220) this.particles.splice(0, this.particles.length - 220);
  }
  effect(p: Point, color = "#ffe39c", radius = 55, stop = 0) {
    this.fx.push({ x: p.x, y: p.y - 30, color, radius, life: 0.34 });
    this.freeze = Math.max(stop, this.freeze);
    if (stop >= 4) this.addTrauma(0.32);
    else if (stop >= 2) this.addTrauma(0.16);
  }

  solidActive = (s: Solid): boolean => {
    if (s.closedWhen) return s.closedWhen.every(this.has);
    if (s.id && this.has(s.id)) return false;
    if (s.openWhen && s.openWhen.every(this.has)) return false;
    return true;
  };

  activeItem = (it: Item): boolean => {
    if (it.type === "cell") return true;
    if (this.has(it.id)) return false;
    return it.need.every(this.has);
  };

  resetWorldEntities() {
    this.platforms = world.platforms.map((p) => ({ ...p }));
    this.liftY = this.has("clear:lift") ? world.metrics.liftTopY : world.metrics.liftBottomY;
    const liftPlat = this.platforms.find((p) => p.id === "cargo-lift");
    if (liftPlat) liftPlat.y = this.liftY;

    this.enemies = world.enemies.map((sp) => this.makeFoe(sp.id, sp.kind, sp.x, sp.y));
    this.bolts = [];
    this.corpses = [];
    this.shouts = [];
    this.card = undefined;
    this.slowmo = 0;
    this.fx = [];
    this.particles = [];
    this.orbPulses.clear();
    this.springPulses.clear();
    this.snailPulses.clear();
    this.jolts.clear();
    this.sparks = [];
    this.streak = this.fresh = this.kickX = this.kickY = 0;
    this.activeArena = undefined;
    this.wave = 0;
    this.waveDelay = 0;
    this.sphinxActive = false;
    this.setSphinx(0);
    this.surges = [];
    this.surgeIn = 2;
    this.venomActive = false;
    this.venomY = world.metrics.venomStartY;
    this.abyssActive = false;
    this.abyssY = world.metrics.abyssStartY;
    this.chaseProgress = 0;
    this.prevTime = this.time;
    this.prevAbyssY = this.abyssY;
    this.prevVenomY = this.venomY;
    this.prevSphinxX = this.sphinxX;
    this.prevSphinxY = this.sphinxY;
    this.prevSphinxS = this.sphinxS;
    this.prevLiftY = this.liftY;
    this.prevClaw = undefined;
  }

  makeFoe(id: string, kind: Kind, x: number, y: number, arenaId?: string): Foe {
    return makeFoe(id, kind, x, y, arenaId);
  }

  /** Brings a foe into an arena the way it would arrive: a keeper with a roar, the rest with a drop. */
  enter(kind: Kind, x: number, y: number, arenaId: string, i = 0): Foe {
    const e = makeFoe(`arena:${arenaId}:${this.wave}:${kind}:${i}`, kind, x, y, arenaId);
    e.awake = true;
    e.face = Math.sign(this.x - x) || -1;
    if (e.boss) {
      // Mild scaling keeps late bosses sturdy without cancelling optional Armament upgrades.
      const extra = this.count("arm") - (kind === "alpha" ? 0 : 1);
      if (extra > 0) e.hp = e.max = Math.round(e.max * (1 + extra * 0.05));
      const known = this.met.has(kind);
      this.met.add(kind);
      setAct(e, "intro", known ? 0.9 : 1.9);
      if (!known) this.card = { name: keeperNames[kind]?.[0] ?? kind, title: keeperNames[kind]?.[1] ?? "", at: this.time, right: x < this.x };
    } else {
      // Late crews come knowing how strong you have grown
      const extra = ["lift", "riot"].includes(arenaId) ? this.count("arm") : 0;
      if (arenaId === "clash") {
        e.pack = this.wave;
        e.max = e.hp = Math.ceil(e.max * 0.75);
      }
      if (extra > 0) e.hp = e.max = Math.round(e.max * (1 + extra * 0.15) * 10) / 10;
    }
    if (!e.boss) {
      e.y -= 260 + i * 46;
      setAct(e, "notice", 0.62 + i * 0.12);
    }
    this.enemies.push(e);
    return e;
  }

  /** The same scene again, from the notebook. */
  retell(id: string) {
    if (scenes[id]) this.tale = begin(id, this);
  }
  /** Draws with everything that moves part of the way between two ticks. */
  between(alpha: number, paint: () => void) {
    const a = clamp(alpha, 0, 1);
    const active = a < 1 && this.panel === "play";
    let nObj = 0, nCorpse = 0, nSurge = 0;
    const oldAbyssY = this.abyssY, oldVenomY = this.venomY, oldLiftY = this.liftY;
    const oldSphinxX = this.sphinxX, oldSphinxY = this.sphinxY, oldSphinxS = this.sphinxS;
    const oldTaleTime = this.taleTime;
    const claw = this.claw;
    const oldClawX = claw ? claw.tipX : 0, oldClawY = claw ? claw.tipY : 0;
    let movedClaw = false;
    if (active) {
      const lerpList = (list: readonly Point[]) => {
        for (let i = 0; i < list.length; i++) {
          const o = list[i];
          const at = this.stood.get(o);
          if (!at || (at.x === o.x && at.y === o.y)) continue;
          const dx = o.x - at.x, dy = o.y - at.y;
          if (dx > 140 || dx < -140 || dy > 140 || dy < -140) continue;
          if (nObj * 2 + 2 > this.interpXY.length) {
            const grown = new Float64Array(this.interpXY.length * 2);
            grown.set(this.interpXY);
            this.interpXY = grown;
          }
          this.interpObj[nObj] = o;
          this.interpXY[nObj * 2] = o.x;
          this.interpXY[nObj * 2 + 1] = o.y;
          nObj++;
          o.x = at.x + dx * a;
          o.y = at.y + dy * a;
        }
      };
      lerpList(this.enemies);
      lerpList(this.bolts);
      lerpList(this.platforms);
      lerpList(this.particles);
      lerpList(this.corpses);
      for (let i = 0; i < this.corpses.length; i++) {
        const k = this.corpses[i];
        const prevA = this.stoodAngle.get(k);
        if (prevA === undefined || prevA === k.angle || Math.abs(k.angle - prevA) > 2) continue;
        if (nCorpse >= this.interpAng.length) {
          const grown = new Float64Array(this.interpAng.length * 2);
          grown.set(this.interpAng);
          this.interpAng = grown;
        }
        this.interpCorpse[nCorpse] = k;
        this.interpAng[nCorpse] = k.angle;
        nCorpse++;
        k.angle = prevA + (k.angle - prevA) * a;
      }
      if (Math.abs(oldAbyssY - this.prevAbyssY) <= 140) this.abyssY = this.prevAbyssY + (oldAbyssY - this.prevAbyssY) * a;
      if (Math.abs(oldVenomY - this.prevVenomY) <= 140) this.venomY = this.prevVenomY + (oldVenomY - this.prevVenomY) * a;
      if (Math.abs(oldLiftY - this.prevLiftY) <= 140) this.liftY = this.prevLiftY + (oldLiftY - this.prevLiftY) * a;
      if (this.sphinxActive && Math.abs(oldSphinxX - this.prevSphinxX) <= 140 && Math.abs(oldSphinxY - this.prevSphinxY) <= 140) {
        this.sphinxX = this.prevSphinxX + (oldSphinxX - this.prevSphinxX) * a;
        this.sphinxY = this.prevSphinxY + (oldSphinxY - this.prevSphinxY) * a;
        this.sphinxS = this.prevSphinxS + (oldSphinxS - this.prevSphinxS) * a;
      }
      if (claw && claw === this.prevClaw && Math.abs(oldClawX - this.prevClawTipX) <= 140 && Math.abs(oldClawY - this.prevClawTipY) <= 140) {
        claw.tipX = this.prevClawTipX + (oldClawX - this.prevClawTipX) * a;
        claw.tipY = this.prevClawTipY + (oldClawY - this.prevClawTipY) * a;
        movedClaw = true;
      }
      const timeDelta = this.time - this.prevTime;
      if (timeDelta > 0 && timeDelta <= 0.05) {
        const shift = (1 - a) * timeDelta;
        for (let i = 0; i < this.surges.length; i++) {
          const q = this.surges[i];
          if (nSurge >= this.interpSurgeAt.length) {
            const grown = new Float64Array(this.interpSurgeAt.length * 2);
            grown.set(this.interpSurgeAt);
            this.interpSurgeAt = grown;
          }
          this.interpSurge[nSurge] = q;
          this.interpSurgeAt[nSurge] = q.at;
          nSurge++;
          q.at += shift;
        }
        // Smooth wave/flow phase (g.time + g.taleTime) without rewinding g.time timestamps.
        if (!this.tale) this.taleTime = oldTaleTime - shift;
      }
    }
    try {
      paint();
    } finally {
      for (let i = 0; i < nObj; i++) {
        const o = this.interpObj[i];
        o.x = this.interpXY[i * 2];
        o.y = this.interpXY[i * 2 + 1];
      }
      for (let i = 0; i < nCorpse; i++) this.interpCorpse[i].angle = this.interpAng[i];
      for (let i = 0; i < nSurge; i++) this.interpSurge[i].at = this.interpSurgeAt[i];
      this.interpObj.length = 0;
      this.interpCorpse.length = 0;
      this.interpSurge.length = 0;
      this.abyssY = oldAbyssY;
      this.venomY = oldVenomY;
      this.liftY = oldLiftY;
      this.sphinxX = oldSphinxX;
      this.sphinxY = oldSphinxY;
      this.sphinxS = oldSphinxS;
      this.taleTime = oldTaleTime;
      if (movedClaw && claw) (claw.tipX = oldClawX), (claw.tipY = oldClawY);
    }
  }

  respawn() {
    this.dying = 0;
    this.drowned = false;
    const c = world.cells.find((entry) => entry.item.id === this.cell);
    this.panel = "play";
    this.hp = this.maxHP;
    this.haki = this.maxHaki;
    this.resetWorldEntities();
    this.teleport(
      c ? c.item.x : world.metrics.dockSpawn.x,
      c ? c.item.y : world.metrics.dockSpawn.y,
    );
    this.veil = 1;
    const lost = this.lastBossLost;
    this.lastBossLost = undefined;
    if (lost && (this.bossLosses[lost] ?? 0) >= 2 && bossHints[lost]) this.say(bossHints[lost]!, 5);
  }

  /** Instantly position player at exact continuous world coordinates (used on respawn & tests). */
  teleport(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.ledge = { x, y };
    this.onGround = true;
    this.on = this.platforms.find((p) => Math.abs(p.y - y) <= 2 && x >= p.x - 10 && x <= p.x + p.w + 10);
    this.wallDir = 0;
    this.lastWallSide = 0;
    this.lastGroundTick = this.tickCount;
    this.lastJumpPressTick = NEVER;
    this.lastWallTick = NEVER;
    this.lastDashPressTick = NEVER;
    this.lastClawPressTick = NEVER;
    this.lastStrikePressTick = NEVER;
    this.prevJumpHeld = false;
    this.fallStartY = y;
    this.stride = 0;
    this.landedAt = NEVER;
    this.lastStepAt = NEVER;
    this.arc = this.springCD = this.respite = this.trauma = this.lookHold = 0;
    this.floorBannerTimer = this.notice = 0;
    this.dash = this.dashCD = this.dashCarry = this.kick = this.recoil = this.swing = this.cool = 0;
    this.clawCD = this.clawVault = this.soar = this.soarCharge = this.ramp = this.freeze = 0;
    this.platVx = 0;
    this.focus = this.charge = this.parry = this.parryCD = this.hurt = this.fury = this.flurry = this.slowmo = 0;
    this.held = false;
    this.pending = {};
    this.dive = false;
    this.cut = false;
    this.claw = undefined;
    this.sprint = this.sprintArmed = false;
    this.clawAsk = {};
    this.climb = 0;
    this.airDash = this.double = this.airClaw = true;
    this.scaleX = 1;
    this.scaleY = 1;
    this.tilt = 0;
    this.invuln = 0.8 * this.assist.graceScale;
    this.grace = GRACE * this.assist.graceScale;
    this.zone = zoneAt(this.x, this.y);
    this.lastFloor = this.zone.floor;
    this.seen.add(this.zone.id);
    this.resetView();
    this.trail = [{ x, y }];
    if (story[this.zone.id] && this.seconds < 1) this.say(story[this.zone.id], 2.5);
  }

  private resetView() {
    this.shadow = undefined;
    this.footfalls = new Footfalls();
    this.footfalls.material = surface(this.zone.biome, this.on);
    this.previousX = this.camFocusX = this.x;
    this.previousY = this.camFocusY = this.camFloorY = this.y;
    this.prevTime = this.time;
    this.prevAbyssY = this.abyssY;
    this.prevVenomY = this.venomY;
    this.prevSphinxX = this.sphinxX;
    this.prevSphinxY = this.sphinxY;
    this.prevSphinxS = this.sphinxS;
    this.prevLiftY = this.liftY;
    this.prevClaw = undefined;
    this.camX = clamp(this.x - 480, 0, WORLD_W - 960);
    this.camY = clamp(this.y - 340, -140, WORLD_H - 540);
    this.leadX = 0;
    this.leadY = 0;
    this.lookHold = this.lookY = 0;
    this.cameraCut = true;
    this.lastStrike = NEVER;
    this.throwAt = NEVER;
    this.caught = 0;
  }

  /** The drop into the Abyss is so long that he falls faster than anywhere else. */
  private get maxFall() {
    const shaft = this.zone.id === "throat" && this.y > 2700 && this.x < (this.y > 9240 ? 9810 : 9330);
    return shaft && !this.abyssActive ? 1500 : PHYSICS.MAX_FALL;
  }

  /** Recover onto the last checkpoint or solid ledge after hitting spikes/lava/pit/rising hazard. */
  recover() {
    // Safe ground has to still be ground. Failing that, wake at the last snail.
    const { x: lx, y: ly } = this.ledge;
    let footing = false;
    for (let i = 0; i < this.platforms.length; i++) {
      const d = this.platforms[i];
      if (Math.abs(d.y - ly) < 6 && lx > d.x - HALF_W && lx < d.x + d.w + HALF_W) {
        footing = true;
        break;
      }
    }
    if (!footing) {
      const x0 = Math.floor((lx - HALF_W) / SOLID_BLOCK), x1 = Math.floor((lx + HALF_W) / SOLID_BLOCK);
      const y0 = Math.floor((ly - 6) / SOLID_BLOCK), y1 = Math.floor((ly + 6) / SOLID_BLOCK);
      if (++solidStamp === 0) { solidSeen.fill(0); solidStamp = 1; }
      outer: for (let cx = x0; cx <= x1; cx++) {
        for (let cy = y0; cy <= y1; cy++) {
          const b = solidBuckets.get(cx * 4096 + cy);
          if (!b) continue;
          for (let i = 0; i < b.length; i++) {
            const idx = b[i];
            if (solidSeen[idx] === solidStamp) continue;
            solidSeen[idx] = solidStamp;
            const d = world.solids[idx];
            if (Math.abs(d.y - ly) < 6 && lx > d.x - HALF_W && lx < d.x + d.w + HALF_W && this.solidActive(d)) {
              footing = true;
              break outer;
            }
          }
        }
      }
    }
    if (!footing) {
      const c = world.cells.find((entry) => entry.item.id === this.cell);
      this.ledge = c ? { x: c.item.x, y: c.item.y } : { ...world.metrics.dockSpawn };
    }
    this.x = this.ledge.x;
    this.y = this.ledge.y;
    this.on = this.platforms.find((p) => p.y === this.y && this.x >= p.x && this.x <= p.x + p.w);
    this.onGround = true;
    this.lastGroundTick = this.tickCount;
    this.fallStartY = this.y;
    this.zone = zoneAt(this.x, this.y);
    this.lastFloor = this.zone.floor;
    this.resetView();
    this.pending = {};
    this.held = this.prevJumpHeld = false;
    this.lastStrikePressTick = NEVER;
    this.dashCD = this.swing = this.cool = this.charge = this.tilt = 0;
    this.springCD = 0.18;
    this.vx = this.vy = this.dash = this.dashCarry = this.kick = this.recoil = 0;
    this.clawCD = this.clawVault = this.soar = this.soarCharge = 0;
    this.platVx = 0;
    this.lastJumpPressTick = this.lastDashPressTick = this.lastClawPressTick = this.lastWallTick = NEVER;
    this.wallDir = 0;
    this.dive = false;
    this.cut = false;
    this.claw = undefined;
    this.sprint = this.sprintArmed = false;
    this.climb = 0;
    this.airDash = this.double = this.airClaw = true;
    this.scaleX = 1;
    this.scaleY = 1;
    this.invuln = 1.05 * this.assist.graceScale;
    this.grace = GRACE * this.assist.graceScale;
    this.veil = 1;
    this.respite = 1.45;
    for (const p of this.platforms) if (p.kind === "crumble") p.timer = undefined;
    if (this.sphinxActive) this.setSphinx(Math.min(this.sphinxS, trailOf(this.x, this.y) - 430));
    this.surges = [];
    this.surgeIn = 2.4;
    if (this.venomActive) this.venomY = Math.max(this.venomY, this.y + 410);
    if (this.abyssActive) this.abyssY = Math.max(this.abyssY, this.y + 420);
  }

  equip(name: Crest) {
    if (!this.has(name)) return;
    this.crest = name;
    this.fury = 0;
    this.persist(this.save());
  }

  get interactable(): Item | undefined {
    return world.items.find((i) => this.activeItem(i) && i.type !== "crate" && near(i, this, 78, 56));
  }

  get prompt(): string {
    if (this.onSoarBeacon && !this.soar) return this.soarCharge > 0 ? "" : "Silk Soar · Hold Up + Clawline";
    if (this.bypass && this.x < world.metrics.bypassX) return "Bon Clay’s hatch · Skip the last wave";
    const it = this.interactable;
    if (it) {
      if (it.type === "cell") return "Rest · Den Den Mushi";
      if (it.type === "ally") return `Rescue ${it.label}`;
      if (it.type === "switch") return `Flip ${it.label}`;
      if (it.type === "boon") return `Claim ${it.label}`;
      if (it.type === "story") return it.id === "Ivankov" ? "Speak to Ivankov" : "Check Vivre Card";
      return `Take ${it.label}`;
    }
    if (this.inkMark) return "Read the note";
    const locked = world.solids.find(
      (s) =>
        s.openWhen &&
        this.solidActive(s) &&
        Math.abs(this.x - (s.x + s.w / 2)) < s.w / 2 + 64 &&
        Math.abs(this.y - (s.y + s.h / 2)) < s.h / 2 + 54,
    );
    if (locked?.label && !this.activeArena) return `Locked · ${locked.label}`;
    return "";
  }

  /** The card has been read. What it taught stays on the HUD until he has done it once. */
  closeBoon() {
    if (!this.claiming) return;
    const { id } = this.claiming;
    if (id in crests) this.crestTill = this.time + 6;
    else this.flags.add("new:" + id);
    this.claiming = undefined;
    this.persist(this.save());
  }

  /** Held up to the light first. The card waits until he has it. Only where there is a screen to show it on. */
  private claim(item: Item) {
    const { id } = item;
    if (!this.tales || !boonOf(id)) return;
    this.claiming = { id, left: CLAIM, chest: item.type === "chest" ? item : undefined };
    this.invuln = Math.max(this.invuln, CLAIM + 0.3);
    this.vx = 0;
    this.notice = 0;
  }

  take(it: Item) {
    const known = this.has(it.id);
    this.receive(it);
    if (it.type !== "cell" && !known) this.claim(it);
  }

  private receive(it: Item) {
    if (it.type === "cell") {
      this.cell = it.id;
      this.hp = this.maxHP;
      this.haki = this.maxHaki;
      this.panel = "cell";
      this.persist(this.save());
      this.cue("checkpoint");
      return;
    }
    if (it.id === "Ivankov") {
      this.mark("Ivankov", "Gear 5", "Burst");
      this.tell("cured");
      this.hp = this.maxHP;
      this.haki = this.maxHaki;
      this.effect(it, "#fff2c9", 125, 5);
      this.say("Poison cured · Gear 5 crest and Haki Burst are yours", 4.6);
      this.cue("relicPickup");
      return;
    }
    if (it.id === "Flame") {
      this.mark("Flame");
      this.tell("bell");
      this.effect(it, "#ff7d47", 125, 5);
      this.say("Flame Crest claimed · Red alert. The chimney above is open", 5.0);
      if (!this.tales) this.cue("alert");
      return;
    }
    this.mark(it.id);
    // The alpha wore the key to its own door
    if (it.id === "Dash") this.mark("Key");
    if (it.type === "ally") {
      this.taleHold = 2.6;
      if (this.tales) this.invuln = Math.max(this.invuln, this.taleHold + 0.5);
    }
    if (it.id.startsWith("meat")) this.hp = this.maxHP;
    if (it.id.startsWith("haki")) this.haki = this.maxHaki;
    if (!this.tales || it.type !== "chest") this.effect(it, "#ffe39c", 86, 3);
    if (it.id === "Stretch") {
      this.say("Clawline unlocked · Face west and fire again at each gold lock.", 4.8);
      this.cue("relicPickup");
    } else if (it.id === "Soar") {
      this.say("Silk Soar claimed · Hold Up + Clawline until it launches", 5.0);
      this.cue("relicPickup");
    } else if (it.id === "Lift") {
      this.say("Cargo Lift rising! Defend the deck!", 3.2);
      this.cue("shutter");
      const liftArena = world.arenaById.lift;
      if (liftArena && !this.has("clear:lift")) {
        // The lever starts this fight directly, outside the proximity triggers.
        if (this.tell("fight:lift")) this.taleArena = liftArena;
        else this.startArena(liftArena);
      }
    } else if (it.id === "West" || it.id === "East") {
      const both = this.has("West") && this.has("East");
      this.say(
        both
          ? "Both overrides flipped · The center blast door is open"
          : `${it.label} flipped · Take the overhead duct back to Dustbowl`,
        4.0,
      );
      this.cue("shutter");
    } else if (it.type === "ally") {
      this.say(`${it.label} rescued · ${allies[it.label as keyof typeof allies]}`, 4.0);
      this.cue("relicPickup");
    } else {
      this.say(`${it.label} acquired!`, 3.4);
      this.cue("relicPickup");
    }
  }

  startArena(arena: ArenaDef) {
    this.activeArena = arena;
    this.arenaAt = this.time;
    this.pierGoes = 0;
    if (arena.id === "gates") this.ledge = { x: 8620, y: 560 };
    this.wave = arena.id === "clash" && this.has("tale:teach") ? arena.waves.length - 1 : 0;
    this.waveDelay = 0;
    this.nextWave();
  }

  /** Out of the room by some other way: the fight is off, and starts over when you return. */
  private leaveArena() {
    const a = this.activeArena;
    if (!a || a.id === "lift" || (this.x > a.x - 260 && this.x < a.x + a.w + 260 && this.y > a.y - 420 && this.y < a.y + a.h + 260)) return;
    this.enemies = this.enemies.filter((e) => e.arenaId !== a.id);
    this.activeArena = undefined;
    this.bolts = [];
    this.pierGoes = 0;
  }

  // Packs overlap, so a later wave can fall before an earlier one.
  private nextPack(a: ArenaDef) {
    let i = this.wave;
    if (a.id === "clash") while (i < a.waves.length - 1 && this.has("clash:" + (i + 1))) i++;
    return i;
  }

  nextWave() {
    if (!this.activeArena) return;
    const a = this.activeArena;
    this.wave = this.nextPack(a);
    // Hold the last wave until the entrance finishes. The saved scene flag
    // lets the next tick spawn him and keeps retries free of the interruption.
    if (a.id === "clash" && a.waves[this.wave]?.includes("teach") && this.tell("teach")) {
      this.waveDelay = dt;
      return;
    }
    const pack = a.waves[this.wave++];
    const baseY = a.id === "lift" ? this.liftY : a.y + a.h;
    pack.forEach((k, i) => {
      // Keepers wait across the room, in plain sight
      const across = this.x < a.x + a.w / 2 ? 0.74 : 0.26;
      const sx = a.x + a.w * (isKeeper(k) ? (a.id === "gates" ? 0.5 : across) : [0.76, 0.26, 0.54, 0.88][i % 4]);
      // Nobody drops in on top of you
      const near = Math.abs(sx - this.x) < 170;
      const spot = near ? (this.x < a.x + a.w / 2 ? this.x + 190 + i * 24 : this.x - 190 - i * 24) : sx;
      // A keeper's entrance has to fit a phone held upright
      const at = isKeeper(k) ? clamp(spot, this.x - 360, this.x + 360) : spot;
      const sy = baseY;
      this.enter(k, at, sy, a.id, i);
    });
    this.waveDelay = 0;
    this.cue("shutter");
  }

  clearArenaWave() {
    const a = this.activeArena;
    if (!a) return;
    if (this.wave < a.waves.length) {
      if (!this.waveDelay) {
        this.waveDelay = this.has("Bon Clay") && a.id === "lift" && this.wave === a.waves.length - 1 ? 4.2 : 0.5;
        return;
      }
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) this.nextWave();
      return;
    }
    if (a.id === "gates") {
      this.bolts = [];
      // The last scene starts from the pier, so let him come down first
      if (!this.onGround) {
        this.invuln = Math.max(this.invuln, 0.2);
        return;
      }
      this.activeArena = undefined;
      this.ending = 3.8;
      this.cue("slam");
      this.say("Get aboard the Navy ship!", 3.8);
      return;
    }
    if (a.id === "cauldron" && this.tales && !this.has("tale:after:cauldron")) {
      if (!this.onGround) {
        this.invuln = Math.max(this.invuln, 0.2);
        return;
      }
      if (this.tell("after:cauldron")) return;
    }
    this.mark("clear:" + a.id);
    if (a.id === "cauldron") {
      // His venom coat bursts as he drops to one knee, poisoning Luffy and melting the floor.
      this.effect(this, "#a951e8", 150, 6);
      this.spawnBurst(this.x, this.y - 32, 26, "#a951e8", { speed: 280, up: 90, kind: "spark", life: 0.55 });
      this.addTrauma(0.75);
      this.cue("roar");
    }
    const prize = world.items.find((i) => i.type === "boon" && i.need.includes("clear:" + a.id));
    if (prize && !this.has(prize.id)) {
      this.boonAt = this.time;
      this.effect({ x: prize.x, y: prize.y - 40 }, "#ffe39c", 110, 4);
      this.cue("relicHum");
    }
    this.activeArena = undefined;
    this.bolts = [];
    this.cue("shutter");
    if (a.id === "lift") {
      // The brake is off: the car runs the rest of the shaft with you aboard
      this.arenaAt = this.time;
      this.addTrauma(0.5);
      this.cue("roar");
    }
    if (a.clearMsg) this.say(a.clearMsg, 4.4);
  }

  gain(n: number) {
    this.haki = Math.min(this.maxHaki, this.haki + n);
  }

  /** Only the front of a dash slips through a blow. Light is the exception: there is nothing there to hit. */
  get untouchable() {
    return this.dash > (this.crest === "Light" ? 0 : 1);
  }

  damage(n = 1, element = false, fall = false, from = this.x + this.face, source: "strike" | "passive" | "hazard" = "hazard") {
    // The map was cut to the old slip, so its blades still catch the tail of a dash
    const slips = this.untouchable && (source !== "hazard" || this.crest === "Light" || this.dash > 3);
    if ((!fall && (this.invuln > 0 || slips || this.soar > 0)) || this.panel !== "play" || this.dying) return;
    this.hp = Math.max(
      0,
      this.hp -
        n * (element && this.has("Mr. 3") ? 0.5 : 1) * (!fall && this.crest === "Dark" ? 1.25 : 1),
    );
    this.fury = Math.max(0, this.fury - 2);
    this.focus = this.charge = 0;
    this.invuln = 1.3 * this.assist.graceScale;
    this.struckAt = this.time;
    if (source !== "passive")
      for (const e of this.enemies) if (e.boss) e.poise = source === "strike" ? Math.max(0, e.poise - 2) : e.poise * 0.5;
    this.hurt = 0.22;
    this.claw = undefined;
    this.clawAsk = {};
    this.lastJumpPressTick = this.lastDashPressTick = NEVER;
    this.sprint = this.sprintArmed = false;
    this.dash = this.dashCarry = 0;
    // Always thrown away from the blow, but never far enough to miss a ledge
    this.vx = (this.x < from ? -1 : 1) * 300;
    this.vy = Math.min(this.vy, -240);
    this.cut = false;
    this.recoil = 0.13;
    this.squash(1.25, 0.78);
    this.spawnBurst(this.x, this.y - 32, 10, "#ff6b57", { speed: 220, up: 80, kind: "spark" });
    this.cue("hurt");
    this.kickX = (this.x < from ? -1 : 1) * 7;
    this.effect(this, "#ff654e", 62, 9);
    if (this.hp <= 0) {
      this.dying = DYING;
      this.drowned = fall;
      this.freeze = 16;
      this.focus = 0;
      this.vx *= 0.7;
      this.deaths++;
      const lostBoss =
        this.activeArena && this.enemies.some((e) => e.boss && e.arenaId === this.activeArena!.id)
          ? this.activeArena.id
          : undefined;
      if (lostBoss) {
        this.bossLosses[lostBoss] = (this.bossLosses[lostBoss] ?? 0) + 1;
        this.lastBossLost = lostBoss;
      } else this.lastBossLost = undefined;
      this.persist(this.save());
    } else if (fall) {
      this.recover();
    }
  }

  /** Lands a blow. `dir` is the way it was travelling. */
  /** `art` marks a technique. Keepers brace against those, so reading them still beats spending Haki on them. */
  hit(e: Foe, n: number, melee = false, dir = Math.sign(e.x - this.x) || this.face, art = false) {
    if (e.hp <= 0 || e.act === "dying" || (e.act === "intro" && e.boss)) return;
    const weight = art ? 0.35 : 1;
    if (e.boss && art) {
      // A keeper learns: the same trick again before it has settled does less and less
      if (e.artNo !== this.castNo) {
        e.worn = this.time - e.artAt < 5 ? Math.min(3, e.worn + 1) : 0;
        e.artNo = this.castNo;
        e.artAt = this.time;
      }
      n *= [0.6, 0.4, 0.28, 0.2][e.worn];
    } else if (art && e.arenaId) n *= 0.75;
    if (e.boss && moveOf(e)?.clip === "roar") n *= 0.3;
    // A keeper on its guard shrugs off part of a blow and gives him little to live on. Its recovery is the time to strike
    const braced = melee && e.boss && e.beat !== "rest" && e.act !== "stagger" && e.act !== "down";
    // The venom coat thins while he catches his breath.
    const coat = e.kind === "venom" || e.kind === "demon";
    if (braced) n *= coat ? 0.4 : 0.75;
    else if (melee && e.kind === "demon" && e.beat === "rest" && Math.abs(e.x - this.x) < 150) n *= this.time - this.struckAt < TRADED ? 1.2 : 1.4;
    // Riding its head is worth less every time
    const riding = melee && e.boss && this.aim > 0 && e.act !== "stagger" && e.act !== "down" && this.hops >= 2;
    if (riding) n *= 0.4;
    if (melee && e.boss && e.act !== "stagger" && Math.abs(e.x - this.x) < 175) e.crowded++;
    e.hp -= n;
    e.flash = 0.13;
    e.hitAt = this.time;
    e.hitDir = dir;
    e.awake = true;
    const { heft, h } = bodies[e.kind];
    if (melee) {
      // A crowd is easy to hit, so it feeds him less than a duel does
      this.gain((riding ? 0.2 : 1) * (this.has("Inazuma") ? 1.2 : 1) * (e.arenaId && !e.boss ? 0.7 : 1) * (braced ? 0.4 : 1) * (e.boss && this.time - this.struckAt < TRADED ? 0.35 : 1));
      if (this.crest === "Leopard") this.fury = Math.min(5, this.fury + 1);
      touch(this, e);
      if (this.crest === "Dark" && !e.boss) e.x += (this.x - e.x) * 0.24;
    }
    if (heft && !this.aim) e.launch = dir * heft * (this.strong ? 620 : 380);
    if (e.boss) {
      if (e.act !== "stagger" && e.act !== "down" && e.act !== "rise") {
        e.poise += (n / this.power) * weight * (coat && melee && !braced ? 1.5 : 1);
        // Stand there swinging and it stops waiting for you
        if (e.act === "idle" || e.act === "walk") e.wait = Math.min(e.wait, 0.08);
        if (e.hp > 0 && e.poise >= steady(e) && e.y >= e.base.y - 2) stagger(e, this, 2);
      }
    } else if (this.strong && e.hp > 0) stagger(e, this, 0.62);
    const fatal = e.hp <= 0;
    const at = { x: e.x - dir * bodies[e.kind].w * 0.4, y: Math.min(e.y - 12, Math.max(e.y - h * 0.9, this.aim ? e.y - h * 0.5 : this.y - 36)) };
    this.spawnBurst(at.x, at.y, fatal ? 16 : 8, this.fruit.color, { speed: fatal ? 340 : 230, up: 40, kind: "spark", spread: 1.6, angle: dir > 0 ? -0.8 : Math.PI - 0.8 });
    this.sparks.push({ x: at.x, y: at.y, angle: this.aim ? (this.aim * Math.PI) / 2 : dir > 0 ? 0 : Math.PI, color: "#fff6df", life: SPARK, size: this.strong || fatal ? 1.5 : 1 });
    if (fatal || (this.strong && !this.flurry)) this.hitStop(6);
    else this.freeze = Math.max(this.freeze, this.flurry > 0 ? 1 : 3);
    this.addTrauma(fatal ? 0.34 : this.strong ? 0.4 : 0.16);
    this.kickX = dir * (this.strong || fatal ? 6.5 : this.combo === 2 ? 5 : 3.2);
    this.kickY = this.aim * 3.5;
    this.cue("hit");
  }

  /** Rings, sparks and dust fade on their own, even once the fight is over. */
  private settleFx() {
    this.footfalls.settle(this.time);
    this.fx = this.fx.filter((f) => (f.life -= dt) > 0);
    this.sparks = this.sparks.filter((f) => (f.life -= dt) > 0);
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.gravity ?? 420) * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  /** Dust, a jolt and a low note where something heavy came down. */
  thud(x: number, y: number, dust: number, shake = 0.3) {
    const close = clamp(1.5 - Math.hypot(x - this.x, y - this.y) / 700, 0, 1);
    this.spawnBurst(x, y - 2, dust, "#d9c7ad", { speed: 120 + dust * 9, up: 70 + dust * 3, size: 4.4, life: 0.5, kind: "dust", gravity: 520 });
    this.addTrauma(shake * close * (dust > 10 ? 1.5 : 0.7));
    if (dust > 10 && close) this.cue("slam");
  }
  ring(x: number, y: number, color: string, radius: number) {
    this.fx.push({ x, y, color, radius, life: 0.34 });
  }
  shout(foe: Foe, text: string) {
    this.shouts = this.shouts.filter((l) => l.foe !== foe);
    this.shouts.push({ foe, text, life: 1.7 });
  }
  shoot(s: Shot) {
    if (this.bolts.length < 90) this.bolts.push(makeBolt(s));
  }

  /** A parry that meets steel: both sides ring, and only one is ready for it. */
  clash(e: Foe) {
    this.parriedAt = this.time;
    this.parry = 0;
    this.parryCD = this.cool = 0;
    this.invuln = Math.max(this.invuln, 0.42);
    this.gain(2);
    this.vx = -this.face * 220;
    this.recoil = 0.1;
    this.hitStop(9);
    this.addTrauma(0.5);
    this.kickX = -this.face * 6.5;
    e.flash = 0.13;
    e.hitAt = this.time;
    e.hitDir = Math.sign(e.x - this.x) || 1;
    // Struck out in front, where the steel met the arm, so his face stays readable
    this.sparks.push({ x: this.x + (Math.sign(e.x - this.x) || this.face) * 62, y: this.y - 40, angle: 0, color: "#bffcff", life: SPARK * 1.6, size: 1.25 });
    this.spawnBurst((this.x + e.x) / 2, this.y - 40, 18, "#c9fdff", { speed: 380, up: 60, kind: "spark" });
    this.cue("parryPerfect");
    if (e.boss) {
      e.poise += 3;
      if (e.poise >= steady(e) && e.y >= e.base.y - 2) stagger(e, this, 2);
      else {
        // The combo ends here
        e.beat = "rest";
        e.clock = 0;
        e.span = Math.max(moveOf(e)?.rest ?? 0.6, 0.75);
      }
    } else stagger(e, this, 1.15);
  }
  deflect(x: number, y: number) {
    this.parriedAt = this.time;
    this.cool = this.parryCD = 0;
    this.gain(1.5);
    this.hitStop(5);
    this.addTrauma(0.3);
    this.sparks.push({ x, y, angle: 0, color: "#bffcff", life: SPARK * 1.4, size: 1.5 });
    this.cue("parryPerfect");
  }

  corpse(e: Foe) {
    if (e.pack && !this.has("clash:" + e.pack) && !this.enemies.some((o) => o.pack === e.pack && o.hp > 0)) this.mark("clash:" + e.pack);
    const dir = this.time - e.hitAt < 0.3 ? e.hitDir : -e.face;
    this.corpses.push({ foe: { ...e, heads: [] }, x: e.x, y: e.y, vx: dir * (210 + Math.random() * 120), vy: -330, spin: dir * (5 + Math.random() * 4), angle: 0, life: 0.95, floor: e.base.y });
    this.spawnBurst(e.x, e.y - 34, 10, "#fff0cf", { speed: 220, up: 80, kind: "silk", gravity: 160, life: 0.5 });
  }
  /** The last breath of a keeper. */
  felled(e: Foe) {
    this.gain(this.maxHaki);
    this.corpses = [];
    void e;
  }
  private stepCorpses() {
    for (const k of this.corpses) {
      k.life -= dt;
      k.vy += 1700 * dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      k.angle += k.spin * dt;
      if (k.y >= k.floor) {
        k.y = k.floor;
        k.vy = k.vy > 200 ? -k.vy * 0.32 : 0;
        k.vx *= 0.6;
        k.spin *= 0.4;
      }
    }
    this.corpses = this.corpses.filter((k) => k.life > 0);
    this.shouts = this.shouts.filter((l) => (l.life -= dt) > 0 && l.foe.hp > -1e5);
    if (this.card && this.time - this.card.at > 3) this.card = undefined;
  }

  bounce(mult = 1, key = "foe", x = this.x, y = this.y + 14) {
    this.pogoed = true;
    this.dash = this.dashCarry = this.soar = 0;
    this.claw = undefined;
    this.dive = false;
    this.lastWallTick = NEVER;
    // A room's bounce chain has one rhythm. Keep the different heights and
    // Leopard's sideways pounce for combat, never throw the player off a snail.
    const combat = key === "foe";
    const fruit = combat ? this.fruit : crests.Rubber;
    this.vy = -Math.max(820, fruit.bounce * 1.12) * mult;
    this.dashedAt = NEVER;
    this.cut = false;
    this.onGround = false;
    this.on = undefined;
    this.lastGroundTick = NEVER;
    this.double = this.airDash = this.airClaw = true;
    this.dashCD = 0;
    this.clawCD = 0;
    this.squash(0.76, 1.28);
    this.spawnBurst(this.x, this.y, 9, this.fruit.color, { speed: 185, up: 30, kind: "silk", gravity: 180 });
    if (combat && this.crest === "Leopard") {
      this.kick = 0.12;
      this.vx = 410 * this.face;
    }
    this.impact(key, x, y, 0, 1, "#fff0b8", 4);
    this.cue("pogoHit", this.streak);
  }

  strikeNow(aim: number, strong = false) {
    this.swing = 0.18;
    this.cool = this.fruit.delay * (1 - this.fury * 0.04);
    this.aim = aim;
    this.strong = strong;
    this.strike = this.face;
    this.combo = this.time - this.lastStrike < this.fruit.delay + 0.32 ? (this.combo + 1) % 3 : 0;
    this.lastStrike = this.time;
    this.struck.clear();
    this.pogoStruck.clear();
    this.pogoed = false;
    this.cue("slash");
    this.lunge = !aim && !strong && (this.dash > 0 || this.sprint || this.tickCount - this.dashedAt < 11);
    if (this.lunge) {
      // Speed goes into the blow instead of being thrown away
      const light = this.crest === "Light";
      this.dash = 0;
      this.dashedAt = NEVER;
      this.vx = this.face * (light ? 1150 : 640);
      this.recoil = light ? 0.13 : 0.12;
      this.swing = 0.2;
      this.cool = Math.max(this.cool, 0.34);
      if (light) this.invuln = Math.max(this.invuln, 0.13);
      this.squash(1.28, 0.8);
    } else if (!aim && !strong && this.crest === "Leopard" && this.onGround && !this.enemies.some((e) => Math.abs(e.y - this.y) < 80 && (e.x - this.x) * this.face > -20 && (e.x - this.x) * this.face < bodies[e.kind].w + 58)) {
      // Each claw is a step
      this.vx = this.face * 460;
      this.recoil = 0.09;
    }
    if (strong) strongArt(this);
    else if (aim > 0) dropArt(this);
    else if (!aim && this.combo === 2) finishArt(this);
  }

  get reach() {
    return (this.crest === "Leopard" && !this.aim ? 104 : this.fruit.reach) * (this.strong ? 1.55 : this.lunge ? 1.15 : 1);
  }

  /** Which technique is landing, so a keeper can tell a new one from the rest of the last. */
  castNo = 0;
  cast(aim: number) {
    if (!this.onGround && aim > 0 && this.has("Dive")) {
      if (this.time - this.divedAt < 0.6 || this.dive) return;
      this.dive = true;
      this.diveFrom = this.y;
      this.dash = 0;
      this.claw = undefined;
      this.soar = 0;
      this.vy = 1120;
      this.vx = 0;
      this.squash(0.76, 1.32);
      this.cue("dash");
      return;
    }
    if (this.haki < 3 || this.time - this.lastCast < 0.55) return;
    this.castNo++;
    // A king's will is not something to lean on
    if (aim < 0 && this.has("Burst") && this.time - this.burstAt < 3) return;
    castArt(this, aim);
  }

  slam(hitSolid?: Solid) {
    this.dive = false;
    this.divedAt = this.time;
    // A drop from height is a landing. A hop is a stomp, and leaves him flat-footed.
    const deep = this.y - this.diveFrom > 240;
    this.vx = 0;
    this.recoil = Math.max(this.recoil, 0.26);
    this.cool = Math.max(this.cool, 0.26);
    this.addTrauma(0.58);
    this.squash(1.36, 0.68);
    this.spawnBurst(this.x, this.y, 18, "#ffd278", { speed: 290, up: 120, kind: "dust" });
    this.cue("slam");
    this.effect(this, "#ffd278", deep ? 170 : 96, 3);
    for (const e of this.enemies) {
      if (Math.abs(e.x - this.x) < (deep ? 175 : 78) + bodies[e.kind].w * 0.5 && Math.abs(e.y - this.y) < 95) {
        this.hit(e, this.power * (deep ? 1.9 : 0.8));
        if (this.crest === "Gear 5" && !e.boss && e.hp > 0) stagger(e, this, 0.9);
      }
    }
    if (hitSolid && hitSolid.breakBy === "smash" && hitSolid.id && !this.has(hitSolid.id)) {
      this.mark(hitSolid.id);
      this.onGround = false;
      this.vy = 260;
      this.addTrauma(0.75);
      this.say("The floor gives way into Blazing Hell", 4.2);
      this.cue("slam");
    }
    for (const s of world.solids) {
      if (
        s.breakBy === "wall" &&
        s.id &&
        this.solidActive(s) &&
        Math.abs(this.x - (s.x + s.w / 2)) < s.w / 2 + 125 &&
        Math.abs(this.y - (s.y + s.h)) < 110
      ) {
        this.breakWall(s);
      }
    }
  }

  /** The first blow finds the flaw and the wall answers. The second goes through. */
  private chipWall(s: Solid) {
    const id = s.id!;
    if (this.tickCount - (this.chipped.get(id) ?? NEVER) < 12) return;
    this.chipped.set(id, this.tickCount);
    const hits = (this.chips.get(id) ?? 0) + 1;
    if (hits >= 2) return this.breakWall(s);
    this.chips.set(id, hits);
    const face = this.x < s.x + s.w / 2 ? s.x : s.x + s.w;
    this.spawnBurst(face, this.y - 40, 14, "#b9a69a", { speed: 210, up: 60, kind: "dust", gravity: 620 });
    this.freeze = Math.max(this.freeze, 3);
    this.kickX = Math.sign(face - this.x) * 5;
    this.addTrauma(0.3);
    this.cue("clink");
  }

  private breakWall(s: Solid) {
    this.mark(s.id!);
    this.chips.delete(s.id!);
    for (let i = 0; i < 5; i++)
      this.spawnBurst(s.x + (s.w * (i + 0.5)) / 5, s.y + 30 + ((i * 53) % 110), 12, i % 2 ? "#cdb9a8" : "#7d6b70", {
        speed: 330, up: 130, size: 6, life: 0.7, kind: "dust", gravity: 760,
      });
    this.effect({ x: s.x + s.w / 2, y: s.y + s.h / 2 }, "#ffe2b0", 120, 5);
    this.addTrauma(0.6);
    this.say(s.hides ? "A hidden cell" : "The wall gives way", 2.2);
    this.cue("slam");
  }

  attack() {
    stepStrike(this);
    const down = this.aim > 0;

    // Never less than Rubber's, so a short crest keeps up. A longer one keeps its own.
    const terrainReach = Math.max(this.reach, crests.Rubber.reach * (this.strong ? 1.55 : 1));
    // What hangs over the thorns is met before the thorns, and only one of them answers.
    // The rest are still parried: they cannot bite during the same blow.
    for (const floor of [false, true]) {
      if (!down || this.onGround) break;
      for (const h of world.hazards) {
        if ((h.type === "retract" || h.type === "spikes" || h.type === "ice-pit") !== floor) continue;
        if (h.type === "orb") {
          const key = `orb:${h.x}:${h.y}`;
          if (this.pogoStruck.has(key)) continue;
          const dy = h.y - (this.y - 16);
          if (Math.abs(h.x - this.x) < 72 && dy > -34 && dy < terrainReach + 22) {
            this.pogoStruck.add(key);
            if (this.pogoed) continue;
            this.orbPulses.set(key, 0.42);
            this.bounce(1.06, key, h.x, h.y);
            this.gain(0.6);
            this.spawnBurst(h.x, h.y, 12, "#d88aff", { speed: 230, up: 60, kind: "silk", gravity: 100 });
            this.cue("crystal");
            break;
          }
        } else if (h.type === "watchSnail") {
          const key = `wm:${h.x}:${h.y}`;
          if (this.pogoStruck.has(key)) continue;
          const pos = hazardPos(h, this.time);
          const dy = pos.y - (this.y - 16);
          if (Math.abs(pos.x - this.x) < 76 && dy > -38 && dy < terrainReach + 24) {
            this.pogoStruck.add(key);
            if (this.pogoed) continue;
            this.snailPulses.set(key, 0.36);
            this.bounce(1.08, key, pos.x, pos.y - 10);
            this.gain(0.5);
            this.spawnBurst(pos.x, pos.y, 11, "#fff2c6", { speed: 220, up: 70, kind: "spark", gravity: 140 });
            this.cue("clink");
            break;
          }
        } else if (h.type === "saw") {
          const key = `saw:${h.x}:${h.y}`;
          if (this.pogoStruck.has(key)) continue;
          const pos = hazardPos(h, this.time);
          const rad = (h.r ?? 28) + 22;
          const dy = pos.y - (this.y - 14);
          if (Math.abs(pos.x - this.x) < rad + 26 && dy > -26 && dy < terrainReach + rad * 0.65) {
            this.pogoStruck.add(key);
            if (this.pogoed) continue;
            this.bounce(1.04, key, pos.x, pos.y - (h.r ?? 28));
            this.spawnBurst(pos.x, pos.y - (h.r ?? 28), 12, "#ffe69c", { speed: 250, up: 110, kind: "spark" });
            this.cue("clink");
            break;
          }
        } else if (h.type === "retract") {
          if (retractState(h, this.time) !== "up") continue;
          const key = `ret:${h.x}:${h.y}`;
          if (this.pogoStruck.has(key)) continue;
          const hw = h.w ?? 80;
          if (this.x + 30 > h.x && this.x - 30 < h.x + hw && h.y >= this.y - 18 && h.y - this.y < terrainReach + 8) {
            this.pogoStruck.add(key);
            if (this.pogoed) continue;
            this.bounce(0.98, key, this.x, h.y);
            this.spawnBurst(this.x, h.y, 9, "#ffe29c", { speed: 210, up: 90, kind: "spark" });
            this.cue("clink");
            break;
          }
        } else if ((h.type === "spikes" && !h.dir) || h.type === "ice-pit") {
          const key = `spk:${h.x}:${h.y}`;
          if (this.pogoStruck.has(key)) continue;
          const hw = h.w ?? 60;
          if (this.x + 30 > h.x && this.x - 30 < h.x + hw && h.y >= this.y - 18 && h.y - this.y < terrainReach + 6) {
            this.pogoStruck.add(key);
            if (this.pogoed) continue;
            this.bounce(0.96, key, this.x, h.y);
            this.spawnBurst(this.x, h.y, 8, "#ffe29c", { speed: 210, up: 90, kind: "spark" });
            this.cue("clink");
            break;
          }
        }
      }
    }

    // Gear 5 pogo reflection on enemy bolts
    if (this.crest === "Gear 5" && down && !this.onGround) {
      for (const b of this.bolts) {
        if (!b.friendly && !b.pool && near(this, b, 68, 78)) {
          b.friendly = true;
          b.hit.clear();
          b.dx = -b.dx * 1.4 || this.face * 480;
          b.dy = -Math.abs(b.dy) - 80;
          this.bounce();
        }
      }
    }

    // Smash crates & cracked walls with normal strike!
    for (const it of world.items) {
      if (it.type === "crate" && this.activeItem(it) && near(this, it, this.reach, 64)) {
        this.mark(it.id);
        this.effect(it, "#e6b87a", 58, 1);
        this.cue("hit");
      }
    }
    for (const s of world.solids) {
      if (
        s.breakBy === "wall" &&
        s.id &&
        this.solidActive(s) &&
        Math.abs(this.x - (s.x + s.w / 2)) < s.w / 2 + this.reach * 0.72 &&
        Math.abs(this.y - (s.y + s.h)) < 110
      ) {
        this.chipWall(s);
      }
    }
  }

  hazardPhase(h: Hazard) {
    return (this.time * 0.46 + Math.abs(h.x + h.y) * 0.0037) % 1;
  }

  private nearbySolids(padX = 200, padY = 260): Collider[] {
    const out = nearBuf;
    out.length = 0;
    const minX = this.x - padX, maxX = this.x + padX, minY = this.y - padY, maxY = this.y + padY;
    const x0 = Math.floor(minX / SOLID_BLOCK), x1 = Math.floor(maxX / SOLID_BLOCK);
    const y0 = Math.floor(minY / SOLID_BLOCK), y1 = Math.floor(maxY / SOLID_BLOCK);
    if (++solidStamp === 0) { solidSeen.fill(0); solidStamp = 1; }
    let solidCount = 0;
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const b = solidBuckets.get(cx * 4096 + cy);
        if (!b) continue;
        for (let i = 0; i < b.length; i++) {
          const idx = b[i];
          if (solidSeen[idx] === solidStamp) continue;
          solidSeen[idx] = solidStamp;
          const s = world.solids[idx];
          if (s.x + s.w >= minX && s.x <= maxX && s.y + s.h >= minY && s.y <= maxY && this.solidActive(s)) {
            nearIdx[solidCount++] = idx;
          }
        }
      }
    }
    // Preserve exact world.solids index order so overlapping walls resolve identically to the linear scan.
    for (let i = 1; i < solidCount; i++) {
      const k = nearIdx[i];
      let j = i - 1;
      while (j >= 0 && nearIdx[j] > k) { nearIdx[j + 1] = nearIdx[j]; j--; }
      nearIdx[j + 1] = k;
    }
    for (let i = 0; i < solidCount; i++) out.push(solidColliders[nearIdx[i]]);
    for (let i = 0; i < this.platforms.length; i++) {
      const p = this.platforms[i];
      if (
        p.x + p.w < minX || p.x > maxX || p.y + p.h < minY || p.y > maxY ||
        (p.unlock && !this.has(p.unlock)) ||
        (p.kind === "edge" && this.phase3) ||
        (p.kind === "crumble" && p.timer !== undefined && p.timer <= 0) ||
        (p.kind === "flip" && flipState(p, this.time) === "gone")
      ) continue;
      let w = platWraps.get(p);
      if (!w) platWraps.set(p, (w = { plat: p, x: p.x, y: p.y, w: p.w, h: p.h }));
      else { w.x = p.x; w.y = p.y; w.w = p.w; w.h = p.h; }
      out.push(w);
    }
    if (this.activeArena) {
      for (const d of this.activeArena.doors) out.push(d);
    }
    return out;
  }

  /** Horizontal ray distance to first solid wall along `dir` at torso height `rayY`. */
  private horizontalWallDist(dir: -1 | 1, rayY: number, maxDist: number): { dist: number; wallX: number } | null {
    const colliders = this.nearbySolids(maxDist + 60, 120);
    let bestDist = Infinity;
    let bestWallX = 0;
    for (const s of colliders) {
      if (rayY <= s.y + 4 || rayY >= s.y + s.h - 4) continue;
      if (dir > 0 && s.x >= this.x + HALF_W - 2) {
        const d = s.x - this.x;
        if (d <= maxDist && d < bestDist) {
          bestDist = d;
          bestWallX = s.x - HALF_W;
        }
      } else if (dir < 0 && s.x + s.w <= this.x - HALF_W + 2) {
        const d = this.x - (s.x + s.w);
        if (d <= maxDist && d < bestDist) {
          bestDist = d;
          bestWallX = s.x + s.w + HALF_W;
        }
      }
    }
    return bestDist < Infinity ? { dist: bestDist, wallX: bestWallX } : null;
  }

  /**
   * Scan strictly horizontally (within ±CLAW_BAND_Y of torso, ahead in `dir`)
   * for Silksong Clawline rings, floating/ground enemies, or Void Pogo Orbs.
   */
  private findHorizontalClawTarget(dir: number): ClawTarget | null {
    const d: -1 | 1 = dir < 0 ? -1 : 1;
    const rayY = this.y - 34;
    const wallHit = this.horizontalWallDist(d, rayY, PHYSICS.CLAW_RANGE);
    const maxReach = wallHit ? wallHit.dist + 18 : PHYSICS.CLAW_RANGE;

    let best: ClawTarget | null = null;
    let bestScore = Infinity;

    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const dx = (e.x - this.x) * d;
      const ey = e.y - 36;
      const dy = Math.abs(ey - rayY);
      if (dx >= 28 && dx <= maxReach && dy <= PHYSICS.CLAW_BAND_Y) {
        const score = dx + dy * 1.4;
        if (score < bestScore) {
          bestScore = score;
          best = { x: e.x, y: ey, kind: "enemy", enemy: e };
        }
      }
    }

    for (const h of world.hazards) {
      if (h.type !== "ring" && h.type !== "orb" && h.type !== "watchSnail") continue;
      const pos = h.type === "watchSnail" ? hazardPos(h, this.time) : h;
      const dx = (pos.x - this.x) * d;
      const dy = Math.abs(pos.y - rayY);
      if (dx >= 24 && dx <= maxReach && dy <= PHYSICS.CLAW_BAND_Y + 8) {
        const score = dx + dy * 1.3;
        if (score < bestScore) {
          bestScore = score;
          best = {
            x: pos.x,
            y: pos.y,
            kind: h.type,
            hazardKey: h.type === "watchSnail" ? `wm:${h.x}:${h.y}` : `${h.type}:${h.x}:${h.y}`,
          };
        }
      }
    }
    return best;
  }

  /** Launch Silksong's Horizontal-Only Clawline harpoon! */
  private launchClawline(dir: -1 | 1) {
    const originX = this.x;
    const originY = this.y - 34;
    const target = this.findHorizontalClawTarget(dir);
    const wallHit = this.horizontalWallDist(dir, originY, PHYSICS.CLAW_RANGE);

    let kind: ClawState["kind"] = "air";
    let targetX = clamp(this.x + dir * PHYSICS.CLAW_AIR_DIST, HALF_W, WORLD_W - HALF_W);
    const targetY = originY; // Strictly horizontal!
    let enemy: Foe | undefined;
    let hazardKey: string | undefined;

    if (target) {
      kind = target.kind;
      targetX = target.x;
      enemy = target.enemy;
      hazardKey = target.hazardKey;
    } else if (wallHit && wallHit.dist >= 28) {
      kind = "wall";
      targetX = wallHit.wallX;
    } else if (wallHit) {
      targetX = wallHit.wallX;
    }

    this.claw = {
      phase: "cast",
      dir,
      originX,
      originY,
      tipX: originX + dir * 24,
      tipY: originY,
      targetX,
      targetY,
      gripY: target ? (target.enemy ? targetY : target.y) : targetY,
      kind,
      enemy,
      hazardKey,
      timer: 0,
      pluck: 0,
    };
    this.face = dir;
    this.lastGroundTick = this.lastWallTick = NEVER;
    this.dashCarry = this.dash = 0;
    this.dive = false;
    this.soar = 0;
    this.cut = false;
    this.onGround = false;
    this.on = undefined;
    this.airClaw = false;
    this.clawCD = 0.24;
    this.vx = 0;
    this.vy = 0;
    this.squash(1.26, 0.8);
    this.spawnBurst(originX + dir * 18, originY, 6, "#ffe49e", {
      speed: 190,
      up: 20,
      kind: "silk",
      gravity: 40,
    });
    this.kickX = -dir * 3;
    this.cue("clawCast");
  }

  /** Advance active Horizontal-Only Clawline harpoon cast & zip pull. */
  private stepClawline(a: Controls): boolean {
    const cl = this.claw;
    if (!cl) return false;
    cl.timer += dt;
    cl.pluck = Math.max(0, cl.pluck - dt * 6);

    // Track moving enemy horizontally while staying strictly horizontal on player!
    if (cl.kind === "enemy" && cl.enemy && cl.enemy.hp > 0) {
      cl.targetX = cl.enemy.x;
    }

    if (cl.phase === "cast") {
      const step = PHYSICS.CLAW_CAST_SPEED * dt;
      cl.tipX = approach(cl.tipX, cl.targetX, step);
      cl.tipY = cl.originY; // Strictly horizontal needle flight!
      this.vx = 0;
      this.vy = 0; // Crisp Silksong midair suspension while harpoon flies!
      if (Math.abs(cl.tipX - cl.targetX) <= 8 || cl.timer > 0.1) {
        cl.tipX = cl.targetX;
        cl.phase = "pull";
        cl.pluck = 1;
        if (cl.kind === "ring" || cl.kind === "orb" || cl.kind === "watchSnail") {
          const col = cl.kind === "ring" ? "#ffdf78" : cl.kind === "watchSnail" ? "#fff2c6" : "#d88aff";
          this.impact(cl.hazardKey ?? "", cl.tipX, cl.gripY, cl.dir, 0, col, 4);
          this.cue("clawLatch", this.streak);
          this.spawnBurst(cl.tipX, cl.gripY, 10, col, {
            speed: 230,
            up: 40,
            kind: "spark",
            gravity: 160,
          });
          if (cl.kind === "orb" && cl.hazardKey) this.orbPulses.set(cl.hazardKey, 0.45);
          if (cl.kind === "watchSnail" && cl.hazardKey) this.snailPulses.set(cl.hazardKey, 0.42);
        } else if (cl.kind === "enemy" && cl.enemy && cl.enemy.hp > 0) {
          this.hit(cl.enemy, this.power * 0.65, false);
          this.impact("foe", cl.tipX, cl.tipY, cl.dir, 0, "#ffd0a0", 4);
          this.cue("clawLatch", this.streak);
        } else if (cl.kind === "wall") {
          this.cue("clink");
          this.kickX = cl.dir * 6;
          this.spawnBurst(cl.tipX, cl.tipY, 8, "#ffd488", { speed: 180, up: 40, kind: "spark" });
        } else {
          this.cue("dash");
        }
      }
      return true;
    }

    // Phase 2: High-velocity strictly HORIZONTAL pull along the taut Clawline thread!
    const pullSpeed = cl.kind === "air" ? 1620 : PHYSICS.CLAW_PULL_SPEED;
    const stopDist = cl.kind === "enemy" ? 28 : 8;
    const goalX = cl.targetX - cl.dir * (cl.kind === "enemy" ? 22 : 0);
    const nextX = approach(this.x, goalX, pullSpeed * dt);

    // Respect solid walls on horizontal pull so player never clips inside bedrock!
    const colliders = this.nearbySolids(120, 120);
    let blocked = false;
    let resolvedX = clamp(nextX, HALF_W, WORLD_W - HALF_W);
    for (const s of colliders) {
      if (this.y > s.y + 6 && this.y - BODY_H < s.y + s.h - 6) {
        if (cl.dir > 0 && this.x + HALF_W <= s.x + 10 && resolvedX + HALF_W > s.x) {
          resolvedX = s.x - HALF_W;
          blocked = true;
        } else if (cl.dir < 0 && this.x - HALF_W >= s.x + s.w - 10 && resolvedX - HALF_W < s.x + s.w) {
          resolvedX = s.x + s.w + HALF_W;
          blocked = true;
        }
      }
    }
    this.x = resolvedX;
    this.onGround = false;
    this.on = undefined;
    this.vy = 0; // Zero vertical drop during horizontal zip!
    this.squash(1.34, 0.74);

    const arrived = blocked || Math.abs(this.x - goalX) <= stopDist || cl.timer > 0.34;
    if (!arrived) return true;

    // Resolve crisp Silksong release vault / wall-latch / lunge exit!
    this.claw = undefined;
    if (cl.kind !== "wall" && cl.kind !== "air") {
      // Letting go: the thing that held you swings back as you are flung on
      if (cl.hazardKey) this.jolts.set(cl.hazardKey, { dx: -cl.dir, dy: 0.3, life: JOLT });
      this.kickX = cl.dir * 8;
      this.kickY = -7;
      this.fresh = 0.3;
      this.spawnBurst(this.x, this.y - 20, 8, "#fff3cf", { speed: 260, up: 90, kind: "silk", gravity: 90 });
      this.cue("clawFling", this.streak);
    }
    if (cl.kind === "ring") {
      this.vy = -660;
      this.vx = cl.dir * 340;
      this.cut = false;
      this.clawVault = 0.14;
      this.airDash = this.double = this.airClaw = true;
      this.dashCD = 0;
      this.clawCD = 0.1;
      this.squash(0.78, 1.26);
      this.spawnBurst(this.x, this.y - 24, 10, "#ffe494", { speed: 200, up: 60, kind: "silk", gravity: 120 });
    } else if (cl.kind === "orb" || cl.kind === "watchSnail") {
      this.vy = cl.kind === "watchSnail" ? -780 : -760;
      this.vx = cl.dir * 300;
      if (cl.kind === "watchSnail") this.gain(1.0);
      this.cut = false;
      this.clawVault = 0.14;
      this.airDash = this.double = this.airClaw = true;
      this.dashCD = 0;
      this.clawCD = 0.1;
      this.squash(0.76, 1.28);
    } else if (cl.kind === "enemy") {
      if (cl.enemy && cl.enemy.hp > 0) {
        this.hit(cl.enemy, this.power * 0.9, true);
        this.gain(1.5); // Silksong Silk-refund on enemy Clawline!
      }
      const holdForward = (a.dir ?? 0) === cl.dir;
      this.vy = -790;
      this.vx = holdForward ? cl.dir * 270 : -cl.dir * 165;
      this.cut = false;
      this.clawVault = 0.16;
      this.invuln = Math.max(this.invuln, 0.24);
      this.airDash = this.double = this.airClaw = true;
      this.dashCD = 0;
      this.clawCD = 0.1;
      this.squash(0.76, 1.3);
    } else if (cl.kind === "wall" || blocked) {
      this.vx = 0;
      this.vy = -120;
      if (this.has("Climb")) {
        this.wallDir = cl.dir;
        this.lastWallSide = cl.dir;
        this.lastWallTick = this.tickCount;
        this.airDash = true;
      }
      this.squash(0.86, 1.14);
    } else {
      // Open-air horizontal harpoon surge exit
      this.vx = cl.dir * 350;
      this.vy = -120;
      this.squash(1.06, 0.94);
    }
    return true;
  }

  /** Check whether a candidate bounding box at (cx, cy) overlaps any solid collider. */
  private isBoxFree(
    cx: number,
    cy: number,
    colliders: { x: number; y: number; w: number; h: number }[],
  ): boolean {
    for (const s of colliders) {
      if (
        cx + HALF_W > s.x + 0.5 &&
        cx - HALF_W < s.x + s.w - 0.5 &&
        cy > s.y + 0.5 &&
        cy - BODY_H < s.y + s.h - 0.5
      ) {
        return false;
      }
    }
    return true;
  }

  private setLedge(deck: { x: number; y: number; w: number }, preferredX: number) {
    // Give a recovering player somewhere to stand without auto-launching.
    let x = clamp(preferredX, deck.x + 36, deck.x + deck.w - 36);
    const spring = springs.find((h) => h.y === deck.y && Math.abs(h.x - x) < 72);
    if (spring) {
      const left = spring.x - 72;
      const right = spring.x + 72;
      const useRight = left < deck.x + HALF_W || (x > spring.x && right <= deck.x + deck.w - HALF_W);
      x = clamp(useRight ? right : left, deck.x + HALF_W, deck.x + deck.w - HALF_W);
    }
    // Never save a spot inside spikes or lava: each recovery would hurt again.
    const deadly = world.hazards.some((h) =>
      (h.type === "spikes" || h.type === "lava" || h.type === "ice-pit" || h.type === "abyss" || h.type === "retract")
      && x + 48 > h.x && x - 48 < h.x + (h.w ?? 0) && Math.abs(h.y + h.h - deck.y) < 60,
    );
    if (!deadly) this.ledge = { x, y: deck.y };
  }

  /** The hidden checkpoint under his feet, if there is one. */
  private get check() {
    return world.checks.find((k) => Math.abs(k.y - this.y) < 6 && this.x > k.x - HALF_W && this.x < k.x + k.w + HALF_W);
  }

  private setSphinx(s: number) {
    this.sphinxS = Math.max(0, s);
    const at = trailAt(this.sphinxS);
    this.sphinxX = at.x;
    this.sphinxY = at.y;
  }

  /** What is rising strikes at whoever stays near it. The surface boils first, exactly where the blow will land. */
  private stepSurges(surface: number) {
    this.surges = this.surges.filter((q) => this.time - q.at < SURGE.gone);
    this.surgeIn -= dt;
    if (this.surgeIn <= 0 && surface - this.y < 470) {
      this.surgeIn = 1.9 - this.chaseProgress * 0.6;
      const x = this.x + clamp(this.vx * 0.55, -190, 190);
      // It cannot pass through a floor
      let room: number = SURGE.reach;
      for (const s of world.solids)
        if (s.bedrock && x > s.x - 16 && x < s.x + s.w + 16 && s.y + s.h <= surface && s.y + s.h > surface - room) room = surface - s.y - s.h;
      if (room > 90 && !world.solids.some((s) => s.bedrock && x > s.x && x < s.x + s.w && surface - 10 > s.y && surface - 10 < s.y + s.h)) this.surges.push({ x, at: this.time, room });
    }
    for (const q of this.surges) {
      const tall = surgeHeight(q, this.time);
      if (tall > 40 && Math.abs(this.x - q.x) < 34 && this.y > surface - tall) this.damage(1, true, false, q.x);
    }
  }

  move(a: Controls) {
    this.shadow = undefined;
    // Hands full: only a dash gets him out of a meal in the air
    if (this.focus > 0 && !this.onGround) a = { ...a, dir: 0, jump: false };
    const dir = a.dir ?? 0;
    const aim = a.aim ?? 0;
    const jumpHeld = Boolean(a.jumpHeld);
    const jumpReleasedThisTick = this.prevJumpHeld && !jumpHeld;
    this.prevJumpHeld = jumpHeld;

    // 1. Latch whole-tick grace & buffer stamps (platformer skill Pattern 1)
    if (this.onGround && this.vy >= 0) {
      this.lastGroundTick = this.tickCount;
    }
    if (a.jump) this.lastJumpPressTick = this.tickCount;
    if (a.dash) this.lastDashPressTick = this.tickCount;
    if (a.claw) this.lastClawPressTick = this.tickCount;

    // 2. Active Horizontal-Only Clawline overrides normal physics while casting/pulling
    if (this.claw) {
      // The pull outlasts the ordinary buffers, so what was asked for during it is kept until it lets go
      this.clawAsk.jump ||= a.jump;
      this.clawAsk.dash ||= Boolean(a.dash);
      if (this.clawAsk.jump) this.lastJumpPressTick = this.tickCount;
      if (this.clawAsk.dash) this.lastDashPressTick = this.tickCount;
      this.stepClawline(a);
      return;
    }
    this.clawAsk = {};
    // Off a wall there is only one useful way to go
    const offWall = !this.onGround && this.wallDir !== 0 && this.has("Climb") && (!dir || Math.sign(dir) === this.wallDir) ? -this.wallDir : 0;

    // 3. Silk Soar. Up + Claw on solid ground, or Up + Jump on a golden beacon, held until it is wound tight
    if (this.onSoarBeacon && aim < 0 && this.soar <= 0 && (this.tickCount - this.lastJumpPressTick <= PHYSICS.BUFFER_TICKS || a.cast || a.claw)) this.beam = true;
    if (!this.onSoarBeacon || aim >= 0 || this.soar > 0) this.beam = false;
    const winding = this.soar <= 0 && !a.dash && !this.hurt && (this.beam || (this.onGround && this.hasSoar && !this.zone.escape && aim < 0 && Boolean(a.clawHeld || a.claw)));
    if (this.zone.escape && !this.beam && this.onGround && this.hasSoar && aim < 0 && a.claw && this.notice <= 0) this.say("The ground won’t hold here · Only the golden beams can launch you", 2.6);
    if (winding) {
      const before = this.soarCharge;
      this.soarCharge += dt;
      const u = Math.min(1, this.soarCharge / SOAR_CHARGE);
      if (!before) this.cue("soarCharge");
      this.vx = approach(this.vx, 0, 5200 * dt);
      if (!this.onGround) this.vy = 0;
      this.lastClawPressTick = this.lastJumpPressTick = NEVER;
      this.trauma = Math.max(this.trauma, u * u * 0.22);
      // Threads run in along the floor and up his legs, faster as it tightens
      if (this.tickCount % (u < 0.4 ? 5 : u < 0.75 ? 3 : 2) === 0) {
        const side = this.tickCount % 2 ? 1 : -1;
        this.spawnBurst(this.x + side * (96 - u * 40), this.y - 6, 1, "#ffe896", { speed: 260, up: 20, kind: "silk", gravity: -160, life: 0.32, angle: side > 0 ? Math.PI : 0, spread: 0.3 });
      }
      if (this.soarCharge >= SOAR_CHARGE) {
        this.soarCharge = 0;
        this.beam = false;
        this.launchSoar(true);
        this.lastClawPressTick = this.lastJumpPressTick = NEVER;
        this.onGround = false;
        this.on = undefined;
        this.airDash = this.double = this.airClaw = true;
        this.addTrauma(0.45);
        this.effect(this, "#ffe88c", 140, 2);
        this.spawnBurst(this.x, this.y, 22, "#ffe896", { speed: 320, up: 200, kind: "silk", gravity: 60 });
        this.cue("spring");
        this.cue("leap");
      }
    } else {
      // Let go early and the silk falls slack
      if (this.soarCharge > 0.12 && this.soar <= 0) this.spawnBurst(this.x, this.y - 20, 6, "#ffe896", { speed: 90, up: 30, kind: "silk", gravity: 300, life: 0.4 });
      this.soarCharge = 0;
    }

    if (this.soar > 0) {
      this.soar = Math.max(0, this.soar - dt);
      this.vy = -PHYSICS.SOAR_SPEED;
      const risen = PHYSICS.SOAR_TIME - this.soar;
      const letGo = this.soarHeld && risen > 0.2 && aim >= 0 && !a.clawHeld;
      if (this.y <= this.soarTop || letGo) {
        // Ease over the lip instead of sailing past it
        this.soar = 0;
        this.vy = -PHYSICS.SOAR_EXIT;
        this.cut = false;
      }
      this.vx = approach(this.vx, dir * 240, 2600 * dt);
      this.onGround = false;
      this.on = undefined;
      this.squash(0.74, 1.34);
      if (this.tickCount % 2 === 0) {
        this.spawnBurst(this.x, this.y, 3, "#ffdf78", { speed: 90, up: -180, kind: "silk", gravity: 40 });
      }
      // Silksong-faithful early mid-air cancel (Jump, Dash, Clawline, or Down) to avoid ceiling spikes!
      if ((a.jump && risen > 0.1) || a.dash || a.claw || aim > 0) {
        this.soar = 0;
        this.vy = -340;
        this.lastJumpPressTick = NEVER;
        this.squash(1.08, 0.92);
        if (a.claw && this.hasClawline && this.airClaw) {
          this.lastClawPressTick = NEVER;
          this.launchClawline(dir !== 0 ? (dir > 0 ? 1 : -1) : this.face >= 0 ? 1 : -1);
          return;
        }
      }
    }

    // 4. Buffered Horizontal-Only Clawline trigger (Q / LT — NEVER W + Space!)
    if (
      !this.soar &&
      this.hasClawline &&
      this.clawCD <= 0 &&
      this.airClaw &&
      this.tickCount - this.lastClawPressTick <= PHYSICS.CLAW_BUFFER_TICKS
    ) {
      this.lastClawPressTick = NEVER;
      const fireDir: -1 | 1 = offWall ? (offWall > 0 ? 1 : -1) : dir !== 0 ? (dir > 0 ? 1 : -1) : this.face >= 0 ? 1 : -1;
      this.launchClawline(fireDir);
      return;
    }

    // Resolve a dash before a jump so a jump can interrupt the dash on any
    // tick, including when both buttons arrive in the same simulation step.
    if (
      !this.soar &&
      this.has("Dash") &&
      this.dashCD <= 0 &&
      this.airDash &&
      this.tickCount - this.lastDashPressTick <= PHYSICS.DASH_BUFFER_TICKS
    ) {
      this.lastDashPressTick = NEVER;
      this.dash = 9;
      this.dashDir = offWall || (dir !== 0 ? Math.sign(dir) : this.face);
      this.sprintArmed = true;
      this.face = this.dashDir;
      this.dashCD = (this.has("Jinbe") ? 0.72 : 1) * (this.onGround ? (this.sprint ? 1.05 : 0.7) : 0.48);
      this.airDash = false;
      this.dive = false;
      this.cut = false;
      this.squash(1.32, 0.76);
      this.spawnBurst(this.x - this.dashDir * 12, this.y - 32, 8, this.fruit.color, {
        speed: 190,
        up: 10,
        kind: "silk",
        gravity: 60,
      });
      this.cue("dash");
    }

    // 6. Buffered Jump Resolver (strict priority: Ground/Coyote → Wall/Wall-Coyote → Double Jump)
    if (!this.soar && this.tickCount - this.lastJumpPressTick <= PHYSICS.BUFFER_TICKS) {
      const canGround = this.onGround || this.tickCount - this.lastGroundTick <= PHYSICS.COYOTE_TICKS;
      const canWall =
        !canGround &&
        this.has("Climb") &&
        this.kick <= 0 &&
        this.lastWallSide !== 0 &&
        this.tickCount - this.lastWallTick <= PHYSICS.WALL_COYOTE_TICKS;
      const canDouble = !canGround && !canWall && this.double && this.has("Double");

      if (canGround || canWall || canDouble) {
        if (this.dash && !canGround) {
          this.dash = 0;
          this.vx = this.dashDir * PHYSICS.RUN_SPEED;
        }
        // Cancel the vault only once the jump is accepted.
        if (this.clawVault > 0 && canDouble) {
          this.clawVault = 0;
        }
        if (canWall) {
          this.kick = PHYSICS.WALL_STEER_LOCK;
          this.vx = -this.lastWallSide * PHYSICS.WALL_KICK_VX;
          this.vy = PHYSICS.WALL_KICK_VY;
          this.face = -this.lastWallSide;
          this.airDash = true;
          this.airClaw = true;
          this.squash(0.89, 1.13);
          this.footfalls.mark(this, 0.8, 0, this.lastWallSide);
          this.cue("wallKick");
        } else if (canGround) {
          this.vy = PHYSICS.JUMP_VY;
          if (this.dash > 0) {
            // Silksong swift-step dash-jump momentum carry!
            this.dash = 0;
            this.dashCarry = 0.14;
            this.sprint = Boolean(a.dashHeld);
            this.vx = this.dashDir * 520;
          } else if (this.platVx !== 0) {
            // Moving Horizontal Ferry inherited jump momentum (capped so it feels physical, never flinging!)
            this.vx = clamp(this.vx + this.platVx * 0.75, -560, 560);
          }
          this.squash(0.91, 1.11);
          this.footfalls.mark(this, 0.66, Math.sign(this.vx));
          this.cue("jump");
        } else {
          this.double = false;
          this.vy = PHYSICS.DOUBLE_JUMP_VY;
          this.squash(0.76, 1.28);
          this.spawnBurst(this.x, this.y, 10, this.fruit.color, { speed: 180, up: 20, kind: "silk", gravity: 120 });
          this.cue("doubleJump");
        }

        // Consume ALL jump grace stamps atomically so one press never fires twice!
        this.lastJumpPressTick = NEVER;
        this.lastGroundTick = NEVER;
        this.lastWallTick = NEVER;
        this.onGround = false;
        this.on = undefined;
        this.dive = false;
        this.cut = true;

        // Buffered short-hop rule (platformer skill Pattern 1): if already released on jump tick, apply cut immediately!
        if (!jumpHeld) {
          this.vy *= PHYSICS.JUMP_CUT;
          this.cut = false;
        }
      }
    } else if (jumpReleasedThisTick && this.cut && this.vy < 0) {
      this.vy *= PHYSICS.JUMP_CUT;
      this.cut = false;
    }

    // Sprint: the dash runs on for as long as the button stays down. A jump
    // keeps the speed until landing, so a runway always buys a longer leap.
    if (!a.dashHeld) this.sprintArmed = false;
    if (!this.dash) {
      if (this.sprintArmed && dir === this.dashDir) this.sprint = true;
      this.coasting = dir ? 0 : this.coasting + 1;
      const reversed = dir === -this.dashDir;
      if (this.sprint && (this.coasting > 5 || reversed || (this.onGround && !a.dashHeld))) {
        if (this.onGround && reversed) {
          this.squash(1.16, 0.88);
          this.spawnBurst(this.x + this.dashDir * 14, this.y, 7, "#dfd4be", { speed: 150, up: 50, kind: "dust", gravity: 340 });
        }
        // Turn on your heel with Dash still down and the sprint turns with you
        if (this.onGround && reversed && a.dashHeld) this.dashDir = dir;
        else this.sprint = this.sprintArmed = false;
      }
    }

    // 7. Horizontal Velocity with Snappy Silksong Ground/Air Acceleration Curves
    if (this.dash > 0) {
      this.vx = (this.crest === "Light" ? 1850 : this.crest === "Rubber" ? 1300 : 1240) * this.dashDir;
      this.vy = 0;
      if (this.crest === "Light") this.invuln = Math.max(this.invuln, 0.22);
      if (this.dash === 1) {
        // Smooth Silksong dash exit momentum carry instead of jarring instant stop!
        this.vx = this.dashDir * (a.dashHeld ? PHYSICS.SPRINT_SPEED : 430);
      }
    } else if (!this.soar) {
      // Forward preserves launch speed. Braking or reversing takes effect immediately.
      if (dir !== Math.sign(this.vx)) this.dashCarry = 0;
      if (this.kick <= 0 && this.recoil <= 0 && this.dashCarry <= 0) {
        const atApex = !this.onGround && jumpHeld && Math.abs(this.vy) < PHYSICS.APEX_THRESHOLD;
        const baseMax = this.sprint ? PHYSICS.SPRINT_SPEED : PHYSICS.RUN_SPEED;
        const maxSpeed = atApex ? baseMax * PHYSICS.APEX_AIR_BOOST : baseMax;
        if (dir || this.onGround) this.arc = 0;
        const target = (this.arc || dir * maxSpeed) + (this.onGround ? 0 : this.wind);
        if (this.zone.id === "frost" && this.onGround) {
          this.vx = this.vx * 0.88 + target * 0.12;
        } else if (this.onGround) {
          const turning = dir !== 0 && this.vx !== 0 && Math.sign(dir) !== Math.sign(this.vx);
          const rate = dir === 0 ? PHYSICS.GROUND_DECEL : turning ? PHYSICS.GROUND_TURN : PHYSICS.GROUND_ACCEL;
          this.vx = approach(this.vx, target, rate * dt);
        } else {
          const turning = dir !== 0 && this.vx !== 0 && Math.sign(dir) !== Math.sign(this.vx);
          const rate = dir === 0 ? PHYSICS.AIR_DRAG : turning ? PHYSICS.AIR_TURN : PHYSICS.AIR_ACCEL;
          this.vx = approach(this.vx, target, rate * dt);
        }
      }
    }

    // 8. Thermal Updraft Detection + Half-Step Gravity Integrator (exact apex at 60Hz!)
    this.inUpdraft = false;
    if (!this.soar && this.dash <= 0 && !this.dive) {
      for (const h of world.hazards) {
        if (h.type === "updraft") {
          const hw = h.w ?? 140;
          if (Math.abs(this.x - h.x) <= hw * 0.52 && this.y <= h.y + 18 && this.y >= h.y - h.h) {
            this.inUpdraft = true;
            const targetVy = jumpHeld ? -590 : -440;
            this.vy = approach(this.vy, targetVy, 2600 * dt);
            this.airDash = this.double = this.airClaw = true;
            if (this.tickCount % 4 === 0) {
              this.spawnBurst(this.x + (Math.random() - 0.5) * 32, this.y, 1, "#ffdfa0", {
                speed: 40,
                up: 260,
                kind: "silk",
                gravity: -60,
                life: 0.4,
              });
            }
            break;
          }
        }
      }
    }

    let grav = 0;
    // Eating in the air: no drift, no fall
    const hung = this.focus > 0 && !this.onGround && this.dash <= 0;
    if (hung) this.vx = this.vy = 0;
    const wallSlide = this.wallDir !== 0 && this.has("Climb") && !this.onGround && this.vy > 0 && dir === this.wallDir;
    if (!this.soar && this.dash <= 0 && !this.inUpdraft && !hung) {
      if (this.dive) {
        this.vy = 1120;
      } else {
        grav = this.vy < 0 ? PHYSICS.RISE_GRAV : PHYSICS.FALL_GRAV;
        if (jumpHeld && !this.onGround && Math.abs(this.vy) < PHYSICS.APEX_THRESHOLD) {
          grav *= PHYSICS.APEX_GRAV_MULT;
        }
        // First half-step of velocity integration (platformer refs §1)
        this.vy = Math.min(wallSlide ? PHYSICS.WALL_SLIDE_MAX : this.maxFall, this.vy + 0.5 * grav * dt);
      }
    }

    const colliders = this.nearbySolids();

    // Sweep the whole body, including the side of a narrow platform.
    this.wallDir = 0;
    const [minX, maxX] = this.bounds;
    let nextX = clamp(this.x + this.vx * dt, minX, maxX);
    for (const s of colliders) {
      if (this.y > s.y + 2 && this.y - BODY_H < s.y + s.h - 2) {
        const hitRight = this.vx > 0 && this.x + HALF_W <= s.x + 10 && nextX + HALF_W > s.x;
        const hitLeft = this.vx < 0 && this.x - HALF_W >= s.x + s.w - 10 && nextX - HALF_W < s.x + s.w;
        if (hitRight || hitLeft) {
          // A directed near-miss can catch a lip by less than half a tile.
          // Never lift the player through a ceiling or interrupt a dive.
          const catchLip = !this.onGround && !this.dive && this.vy >= 0 && (this.dash > 0 || dir === Math.sign(this.vx));
          const lipDelta = this.y - s.y;
          if (lipDelta > 0 && lipDelta <= (catchLip ? PHYSICS.LEDGE_CATCH : PHYSICS.LEDGE_STEP) && this.vy >= -80 && this.isBoxFree(nextX, s.y, colliders)) {
            // Collision steps up at once. The drawn body climbs after it.
            if (catchLip) this.climb = lipDelta;
            this.y = s.y;
            continue;
          }
          // A dash that clips a low beam slides under it instead of stopping
          const head = s.y + s.h - (this.y - BODY_H);
          if (this.dash > 0 && !this.onGround && head > 0 && head <= PHYSICS.HEAD_DUCK && this.isBoxFree(nextX, this.y + head, colliders)) {
            this.y += head;
            continue;
          }
          this.dash = this.dashCarry = 0;
          if (hitRight) {
            nextX = s.x - HALF_W;
            this.vx = 0;
            if (!this.onGround) this.wallDir = 1;
          } else {
            nextX = s.x + s.w + HALF_W;
            this.vx = 0;
            if (!this.onGround) this.wallDir = -1;
          }
        }
      }
    }
    // Forgiving proximity probe so releasing the stick slightly before wall-jump still detects the wall!
    if (!this.onGround && !this.wallDir) {
      for (const s of colliders) {
        if (this.y > s.y + 8 && this.y - BODY_H < s.y + s.h - 8) {
          const rightDist = s.x - (nextX + HALF_W);
          const leftDist = nextX - HALF_W - (s.x + s.w);
          if (rightDist >= -1 && rightDist <= 3.5 && (dir >= 0 || this.lastWallSide === 1)) {
            this.wallDir = 1;
            break;
          }
          if (leftDist >= -1 && leftDist <= 3.5 && (dir <= 0 || this.lastWallSide === -1)) {
            this.wallDir = -1;
            break;
          }
        }
      }
    }
    this.x = nextX;

    // Refresh wall-coyote stamp whenever touching a wall outside steering lock!
    if (!this.onGround && this.wallDir !== 0 && this.kick <= 0) {
      this.lastWallSide = this.wallDir;
      this.lastWallTick = this.tickCount;
      this.footfalls.wall = { x: this.x + this.wallDir * HALF_W, y: this.y - 24 };
      if (this.has("Climb") && this.vy > 40 && dir === this.wallDir && this.tickCount % 5 === 0) {
        this.spawnBurst(this.x + this.wallDir * HALF_W, this.y - 24, 1, "#d9cfc0", {
          speed: 55,
          up: 20,
          size: 2.5,
          life: 0.25,
          kind: "dust",
        });
      }
    }

    // --- 10. Vertical Sweep against ALL Solid Ceilings, Floors & Solid Platforms ---
    const oldY = this.y;
    const prevVy = this.vy;
    let nextY = this.y + this.vy * dt;
    const wasOnGround = this.onGround;
    this.onGround = false;
    this.on = undefined;
    let landedSolid: Solid | undefined;

    if (this.vy < 0) {
      for (const s of colliders) {
        if (this.x + HALF_W > s.x + 1 && this.x - HALF_W < s.x + s.w - 1) {
          if (oldY - BODY_H >= s.y + s.h - 10 && nextY - BODY_H < s.y + s.h) {
            // Verified Ceiling Corner Correction (platformer refs §4): only nudge if destination is free!
            const leftOverlap = this.x + HALF_W - s.x;
            const rightOverlap = s.x + s.w - (this.x - HALF_W);
            if (leftOverlap > 0 && leftOverlap <= PHYSICS.CORNER_NUDGE && this.isBoxFree(this.x - leftOverlap - 1, nextY, colliders)) {
              this.x -= leftOverlap + 1;
            } else if (rightOverlap > 0 && rightOverlap <= PHYSICS.CORNER_NUDGE && this.isBoxFree(this.x + rightOverlap + 1, nextY, colliders)) {
              this.x += rightOverlap + 1;
            } else {
              nextY = s.y + s.h + BODY_H;
              this.vy = 0;
              this.cut = false;
              this.soar = 0;
            }
          }
        }
      }
    } else {
      let bestY = nextY;
      for (const s of colliders) {
        if (this.x + HALF_W > s.x + 1 && this.x - HALF_W < s.x + s.w - 1) {
          if (oldY <= s.y + 16 && nextY >= s.y && s.y <= bestY) {
            bestY = s.y;
            this.vy = 0;
            this.onGround = true;
            this.on = s.plat;
            landedSolid = s.solid;
            this.footfalls.floor = s.plat ?? s.solid ?? s;
          }
        }
      }
      nextY = bestY;
    }

    this.y = nextY;
    if (this.onGround) this.camFloorY = this.y;
    else {
      // Use the swept collision set, never a map tile behind a vanished bridge.
      for (const s of colliders) {
        if (s.y < nextY || s.y > nextY + 210 || this.x < s.x || this.x > s.x + s.w) continue;
        if (!this.shadow || s.y < this.shadow.y) this.shadow = s.plat ?? s.solid ?? s;
      }
      const deck = this.shadow;
      if (deck && pits.some(h => h.y < deck.y && h.y + h.h >= this.y && this.x >= h.x && this.x < h.x + (h.w ?? 80))) {
        this.shadow = undefined;
      }
    }
    if (wasOnGround || prevVy <= 0) this.fallStartY = oldY;

    // Second half-step of gravity integration while airborne
    if (!this.onGround && !this.soar && this.dash <= 0 && !this.inUpdraft && !this.dive && grav > 0) {
      const cap =
        this.wallDir !== 0 && this.has("Climb") && this.vy > 0 && dir === this.wallDir
          ? PHYSICS.WALL_SLIDE_MAX
          : this.maxFall;
      this.vy = Math.min(cap, this.vy + 0.5 * grav * dt);
    }

    if (this.zone.escape && !this.onGround) {
      // Going over a hidden checkpoint counts. Nobody stops to touch the ground in the middle of a chase
      const over = world.checks.find((k) => k.w <= 420 && this.y <= k.y && this.y > k.y - 170 && this.x > k.x && this.x < k.x + k.w);
      if (over) this.setLedge(over, over.x + over.w / 2);
    }

    if (this.onGround) {
      this.cut = false;
      this.double = this.airDash = this.airClaw = true;
      this.lastWallTick = NEVER;
      this.lastGroundTick = this.tickCount;
      this.footfalls.material = surface(this.on?.biome ?? this.zone.biome, this.on);
      if (this.on?.kind === "crumble" && this.on.timer === undefined) this.on.timer = CRUMBLE_SECONDS;
      const check = this.check;
      if (check) this.setLedge(check, check.w > 420 ? this.x : check.x + check.w / 2);
      else if (!this.zone.escape && landedSolid && landedSolid.w >= 120 && !landedSolid.openWhen && !landedSolid.breakBy) {
        this.setLedge(landedSolid, this.x);
      }

      if (this.dive) {
        this.slam(landedSolid);
      } else if (!wasOnGround) {
        this.landedAt = this.time;
        const impact = clamp(prevVy / PHYSICS.MAX_FALL, 0.25, 1);
        this.cue("land", impact);
        // A held jump also hits terminal velocity. Measure the drop itself.
        const deep = prevVy > 860 && this.y - this.fallStartY > 300;
        const squeeze = deep ? 0.21 : 0.12 * impact;
        this.squash(1 + squeeze, 1 - squeeze);
        this.footfalls.mark(this, deep ? 1.38 : 0.25 + 0.7 * impact);
        if (deep) this.addTrauma(0.24);
      } else if (Math.abs(this.vx) > 20 && !this.dash) {
        const oldStep = Math.floor(this.stride / 90);
        this.stride = (this.stride + Math.abs(this.vx) * dt) % 180;
        if (Math.floor(this.stride / 90) !== oldStep && Math.abs(this.vx) > 70 && this.time - this.lastStepAt >= 0.14) {
          this.lastStepAt = this.time;
          const pace = clamp(Math.abs(this.vx) / 680, 0.2, 0.55);
          this.cue("step", this.sprint ? 0.55 : pace);
          this.footfalls.mark(this, this.sprint ? 0.45 : Math.max(0.18, pace * 0.72), Math.sign(this.vx));
        }
      }
    }

    if (this.dash === 1) this.dashedAt = this.tickCount;
    this.dash = Math.max(0, this.dash - 1);
  }

  stepHazardsAndChases(holdDown = false) {
    this.respite = Math.max(0, this.respite - dt);

    for (const h of world.hazards) {
      if (h.type === "ring" || h.type === "orb" || h.type === "updraft" || h.type === "soar" || h.type === "watchSnail")
        continue;
      if (h.type === "spring") {
        if (holdDown || (h.need && !this.has(h.need))) continue;
        const hw = (h.w ?? 68) * 0.68;
        if (this.springCD <= 0 && Math.abs(this.x - h.x) <= hw && Math.abs(this.y - h.y) <= 32 && this.vy >= -140 && !this.soar) {
          // A spring can catch the feet just before the deck does. The
          // checkpoint counts even when the player chains the launch directly.
          const check = world.checks.find((k) => k.y === h.y && h.x >= k.x && h.x <= k.x + k.w);
          if (check) this.setLedge(check, check.x + check.w / 2);
          this.dash = this.dashCarry = this.clawVault = 0;
          this.claw = undefined;
          this.lastGroundTick = this.lastWallTick = NEVER;
          this.vy = h.vy ?? -1460;
          if (h.vx) {
            this.vx = this.arc = h.vx;
            this.kick = 0.09;
            this.face = Math.sign(h.vx) || this.face;
          }
          this.springCD = 0.14;
          this.onGround = false;
          this.on = undefined;
          this.cut = false;
          this.dive = false;
          this.airDash = this.double = this.airClaw = true;
          this.dashCD = 0;
          this.clawCD = 0;
          this.springPulses.set(`sp:${h.x}:${h.y}`, 0.34);
          this.squash(0.72, 1.34);
          this.spawnBurst(h.x, h.y - 8, 12, "#ffdf85", { speed: 220, up: 140, kind: "spark", gravity: 180 });
          this.cue("spring");
        }
        continue;
      }
      // Contact with the surface just parried cannot also deal damage.
      if (this.swing && this.vy < 0 && this.pogoStruck.size) {
        const prefix = h.type === "saw" ? "saw" : h.type === "retract" ? "ret"
          : h.type === "spikes" || h.type === "ice-pit" ? "spk" : null;
        if (prefix && this.pogoStruck.has(`${prefix}:${h.x}:${h.y}`)) continue;
      }
      if (h.type === "saw") {
        const pos = hazardPos(h, this.time);
        const rad = (h.r ?? 28) - 4;
        if (Math.hypot(this.x - pos.x, this.y - 32 - pos.y) < rad + 14) {
          this.damage(1, false, false, pos.x);
          return;
        }
        continue;
      }
      if (h.type === "retract") {
        if (retractState(h, this.time) !== "up") continue;
        const hw = h.w ?? 80;
        if (
          this.x + HALF_W > h.x + 2 &&
          this.x - HALF_W < h.x + hw - 2 &&
          this.y > h.y - 4 &&
          this.y - BODY_H < h.y + h.h
        ) {
          this.damage(1, false, false);
          return;
        }
        continue;
      }
      if (h.type === "spikes" || h.type === "lava" || h.type === "ice-pit" || h.type === "abyss") {
        if (
          this.x + HALF_W > h.x &&
          this.x - HALF_W < h.x + (h.w ?? 80) &&
          this.y > h.y + (h.dir ? 8 : 4) &&
          this.y - BODY_H < h.y + h.h - (h.dir === "down" ? 8 : 0)
        ) {
          // Fresh from a checkpoint, wall thorns do nothing and a pit only puts him back
          if (this.grace <= 0) this.damage(1, h.type === "lava", true);
          else if (h.dir) continue;
          else this.recover();
          return;
        }
        continue;
      }
      if (Math.abs(this.x - h.x) > 160 || Math.abs(this.y - h.y) > 560) continue;
      const u = this.hazardPhase(h);
      if (h.type === "icicle") {
        if (u > 0.48 && near(this, { x: h.x, y: h.y - 320 + (u - 0.48) * 700 }, 30, 56))
          this.damage();
      } else if (h.type === "boulder") {
        if (u > 0.42) {
          const by = h.y + ((u - 0.42) / 0.58) * h.h;
          if (near(this, { x: h.x, y: by }, 34, 42)) this.damage(1, true);
        }
      }
    }

    // 1. The Sphinx. It follows the tunnels, so every turn you take it takes behind you
    const m = world.metrics;
    const gone = trailOf(this.x, this.y);
    if (this.zone.id === "bridge" && gone > CHASE_WAKES && gone < CHASE_ENDS) {
      if (!this.sphinxActive) {
        this.sphinxActive = true;
        this.setSphinx(0);
        this.cue("roar");
        this.addTrauma(0.6);
        this.say(story.bridge, 3.6);
      }
      this.chaseProgress = clamp((gone - CHASE_WAKES) / (CHASE_ENDS - CHASE_WAKES), 0, 1);
      if (!this.respite) {
        // It lopes, gathers itself with a snarl, then bounds. Far behind, it stops playing with its food
        const beat = this.time % 3.1;
        if (beat < dt) this.cue("roar");
        const bound = beat > 0.45 && beat < 1.05 ? 235 : 0;
        const lead = gone - this.sphinxS;
        const pace = (CHASE_PACE + this.chaseProgress * 45 + bound) * (lead < 150 ? 0.76 : 1 + clamp((lead - 360) / 260, 0, 1)) * this.assist.chaseScale;
        const before = trailAt(this.sphinxS);
        const after = trailAt(this.sphinxS + pace * dt);
        // Down a shaft it simply lets go
        this.setSphinx(this.sphinxS + (after.falls ? Math.max(pace, 860) : after.leaps ? pace * 0.7 : pace) * dt);
        if (before.falls && !after.falls) {
          this.addTrauma(0.55);
          this.cue("slam");
          this.spawnBurst(this.sphinxX, this.sphinxY, 26, "#cbb79a", { speed: 330, up: 150, size: 5, life: 0.7, kind: "dust", gravity: 620 });
        }
      }
      if (gone - this.sphinxS < 52) {
        this.damage(1, false, true);
        return;
      }
    } else if (this.zone.floor !== 2 || gone >= CHASE_ENDS) {
      this.sphinxActive = false;
    }

    // 2. Rising Purple Venom Chase in Act II Lockdown Switchback (fair diagonal-climb pacing!)
    // Once the lift is won the venom has drained away, and the shaft can be walked again
    if (this.zone.id === "shaft" && this.has("Flame") && !this.has("clear:lift")) {
      if (!this.venomActive) {
        this.venomActive = true;
        this.venomY = Math.max(this.y + 420, m.venomStartY);
        this.cue("alert");
      }
      this.chaseProgress = clamp((m.venomStartY - this.y) / (m.venomStartY - m.venomTopY), 0, 1);
      if (!this.respite) {
        this.venomY = Math.min(this.venomY - flood(this.venomY - this.y, VENOM_PACE + this.chaseProgress * 10) * this.assist.chaseScale * dt, Math.max(this.camFloorY, this.y) + 500);
        this.stepSurges(this.venomY);
      }
      if (this.y > this.venomY) {
        this.damage(1, true, true);
        return;
      }
    } else this.venomActive = false;

    // 3. CLIMAX · SILKSONG "ESCAPE THE ABYSS" RISING VOID-MAGMA & TENDRIL ERUPTION!
    const inAbyssZones = this.zone.id === "threshold" || this.zone.id === "throat" || this.zone.id === "bulkhead";
    // It wakes under your feet at the bottom, or the moment you leave the last bench
    const wakes =
      this.zone.id === "bulkhead" ||
      (this.zone.id === "throat" && this.x >= m.abyssTriggerX && this.y > ABYSS_FLOOR - 260) ||
      (this.zone.id === "threshold" && this.x > 9780 && this.y < 2150);
    if (!this.has("escaped:abyss") && inAbyssZones && (this.abyssActive || wakes)) {
      if (!this.abyssActive) {
        this.abyssActive = true;
        this.winded = this.y < HALFWAY - 200;
        this.abyssY = this.y + 380;
        this.addTrauma(0.65);
        this.cue("roar");
        this.cue("alert");
        this.say("The Abyss erupts · Climb for daylight", 4.5);
      }
      this.chaseProgress = clamp((m.abyssStartY - this.y) / (m.abyssStartY - m.abyssTopY), 0, 1);
      if (!this.winded && this.onGround && this.zone.id === "throat" && this.y <= HALFWAY) {
        // Halfway up, and the only mercy there is
        this.winded = true;
        this.respite = 1.3;
        this.hp = Math.min(this.maxHP, this.hp + 2);
        this.say("Second wind · Two hearts back", 2.4);
        this.cue("heal");
        this.effect(this, "#77ffe7", 99);
      }
      if (!this.respite) {
        this.abyssY = Math.min(this.abyssY - flood(this.abyssY - this.y, this.zone.id === "bulkhead" ? 50 : 58 + this.chaseProgress * 10) * this.assist.chaseScale * dt, Math.max(this.camFloorY, this.y) + 420);
        this.stepSurges(this.abyssY);
      }
      // Ambient Abyssal embers rising from below!
      if (this.tickCount % 3 === 0) {
        this.particles.push({
          x: this.x + (Math.random() - 0.5) * 680,
          y: Math.min(this.abyssY, this.y + 220),
          vx: (Math.random() - 0.5) * 40,
          vy: -120 - Math.random() * 140,
          life: 0.9,
          maxLife: 0.9,
          size: 2.5 + Math.random() * 2.5,
          color: Math.random() < 0.55 ? "#ff6838" : "#c578ff",
          gravity: -20,
          kind: "ember",
        });
      }
      if (this.y > this.abyssY + 14) {
        this.damage(1, true, true);
        return;
      }
    } else if (!inAbyssZones) {
      if (this.zone.id === "last" && this.y <= 562 && !this.has("escaped:abyss")) {
        // BREACHED 0m SURFACE DAYLIGHT! SLAM THE ABYSSAL BULKHEAD SHUT BENEATH YOUR FEET!
        this.mark("escaped:abyss");
        this.abyssActive = false;
        this.soar = 0;
        this.vy = Math.max(this.vy, -620);
        this.addTrauma(0.75);
        this.effect({ x: 7680, y: 560 }, "#ffe88a", 220, 4);
        this.spawnBurst(7680, 560, 26, "#ffe488", { speed: 340, up: 180, kind: "silk", gravity: 220 });
        this.cue("slam");
        this.cue("victory");
        this.say("Bulkhead sealed · The Gates of Justice are ahead", 4.8);
      } else if (this.zone.id !== "last") {
        this.abyssActive = false;
      }
    }

    // 4. Real physical Cargo Lift ascent while fighting waves!
    if (this.pierGoes && this.time < this.pierGoes && this.tickCount % 4 === 0) {
      for (const p of this.platforms)
        if (p.kind === "edge")
          this.spawnBurst(p.x + Math.random() * p.w, p.y + 6, 3, "#e8c9a0", { speed: 130, up: 90, kind: "dust", gravity: 520 });
    }
    if (this.lifting) {
      const rush = this.has("clear:lift");
      const rise = (rush ? Math.min(1050, 200 + (this.time - this.arenaAt) * 700) : 62) * dt;
      const was = this.liftY;
      this.liftY = Math.max(m.liftTopY, this.liftY - rise);
      const climbed = this.liftY - was;
      if (!this.onGround) this.camFloorY += climbed;
      // Everyone aboard goes up with it, in the same tick
      for (const e of this.enemies)
        if (e.arenaId === "lift") {
          e.y += climbed;
          e.base.y += climbed;
        }
      const lp = this.platforms.find((p) => p.id === "cargo-lift");
      if (lp) {
        lp.y = this.liftY;
        if (this.on === lp || (rush && this.x > 8040 && this.y > this.liftY - 4)) {
          this.y = this.liftY;
          if (rush) {
            this.vy = 0;
            this.onGround = true;
            this.on = lp;
          }
        }
      }
    }
  }

  step(a: Controls) {
    if (this.panel !== "play") return;
    this.previousX = this.x;
    this.previousY = this.y;
    this.prevTime = this.time;
    this.prevAbyssY = this.abyssY;
    this.prevVenomY = this.venomY;
    this.prevSphinxX = this.sphinxX;
    this.prevSphinxY = this.sphinxY;
    this.prevSphinxS = this.sphinxS;
    this.prevLiftY = this.liftY;
    this.prevClaw = this.claw;
    if (this.claw) (this.prevClawTipX = this.claw.tipX), (this.prevClawTipY = this.claw.tipY);
    const snap = (list: readonly Point[]) => {
      for (let i = 0; i < list.length; i++) {
        const o = list[i];
        const at = this.stood.get(o);
        if (at) (at.x = o.x), (at.y = o.y);
        else this.stood.set(o, { x: o.x, y: o.y });
      }
    };
    snap(this.enemies);
    snap(this.bolts);
    snap(this.platforms);
    snap(this.particles);
    snap(this.corpses);
    for (const k of this.corpses) this.stoodAngle.set(k, k.angle);
    if (this.tale) {
      this.stepTale(a);
      return;
    }
    if (this.dying > 0) {
      const skip = Boolean(a.jump || a.use);
      a = { dir: 0, jump: false, hit: false, cast: false };
      this.pending = {};
      if (!this.freeze) {
        this.dying -= dt;
        if (this.dying <= 0 || (skip && DYING - this.dying >= 0.25 - 1e-6)) {
          this.dying = 0;
          this.panel = "dead";
          return;
        }
      }
      if (this.drowned) {
        this.time += dt;
        this.clock += dt;
        this.freeze = Math.max(0, this.freeze - 1);
        this.trauma = Math.max(0, this.trauma - 2.8 * dt);
        this.settleFx();
        return;
      }
    }
    if (this.claiming) {
      a = { dir: 0, jump: false, hit: false, cast: false };
      this.pending = {};
      this.held = true;
      if (this.tickCount % 3 === 0) {
        const q = Math.random() * Math.PI * 2;
        this.spawnBurst(this.x + Math.cos(q) * 62, this.y - 66 + Math.sin(q) * 46, 1, "#ffe39c", { speed: 20, up: 60, kind: "silk", gravity: -90, life: 0.5 });
      }
      if (this.onGround && (this.claiming.left -= dt) <= 0) {
        this.panel = "boon";
        return;
      }
    }
    if (this.learning)
      for (const f of [...this.flags])
        if (f.startsWith("new:") && (boonOf(f.slice(4))?.used(this) ?? true)) {
          this.flags.delete(f);
          this.persist(this.save());
        }
    if (this.ending > 0) {
      this.ending -= dt;
      this.time += dt;
      this.clock += dt;
      this.trauma = Math.max(0, this.trauma - 2.8 * dt);
      this.settleFx();
      if (this.ending <= 0) {
        // One last picture, then the tally of the run
        if (this.tell(this.trueEnding ? "end:all" : "end:some")) {
          this.ending = 1e-6;
          return;
        }
        this.panel = "end";
        this.persist(null);
      }
      return;
    }
    this.veil = Math.max(0, this.veil - 2.6 * dt);
    this.clock += dt;
    // Hit-stop: buffer all action presses cleanly through freeze frames (game-feel skill Gotchas!)
    // One simulation step in each two-frame shoulder, none through the hold.
    if (this.freeze > this.ramp || !this.freeze) this.ramp = 0;
    const shoulder = this.ramp && (this.freeze === this.ramp || this.freeze === 1);
    const stopping = this.freeze > 0;
    if (stopping) this.freeze--;
    if (stopping && !shoulder) {
      this.trauma = Math.max(0, this.trauma - 2.4 * dt);
      if ((a.hit && !this.held && !this.pending.hit) || a.cast) this.pending.aim = a.aim ?? 0;
      for (const key of ["jump", "cast", "parry", "dash", "use", "hit", "claw"] as const)
        if (a[key]) this.pending[key] = true;
      return;
    }
    if (this.slowmo > 0) {
      this.slowmo -= dt;
      this.skip = !this.skip;
      if (this.skip) {
        for (const key of ["jump", "cast", "parry", "dash", "use", "hit", "claw"] as const) if (a[key]) this.pending[key] = true;
        return;
      }
    }
    a = { ...a, ...this.pending };
    this.pending = {};
    this.tickCount++;
    this.time += dt;
    this.seconds += dt;

    for (const key of [
      "notice",
      "skillFlash",
      "hurt",
      "invuln",
      "cool",
      "swing",
      "dashCD",
      "dashCarry",
      "clawCD",
      "clawVault",
      "springCD",
      "parry",
      "parryCD",
      "kick",
      "recoil",
      "floorBannerTimer",
    ] as const)
      this[key] = Math.max(0, this[key] - dt);
    const graceMax = GRACE * this.assist.graceScale;
    if (this.grace > 0 && (this.grace < graceMax || !this.onGround || Math.abs(this.vx) > 1)) {
      this.grace = Math.max(0, this.grace - dt);
      this.invuln = Math.max(this.invuln, this.grace);
    }
    this.trauma = Math.max(0, this.trauma - 2.8 * dt);
    for (const [k, j] of this.jolts) if ((j.life -= dt) <= 0) this.jolts.delete(k);
    this.fresh = Math.max(0, this.fresh - dt);
    this.kickX = Math.abs(this.kickX) < 0.05 ? 0 : this.kickX * 0.8;
    this.kickY = Math.abs(this.kickY) < 0.05 ? 0 : this.kickY * 0.8;
    if (this.onGround || this.wallDir) this.streak = 0;

    // Smooth visual-only squash/stretch & sprint tilt return (game-feel skill Pattern 3!)
    const spring = 1 - Math.exp(-16 * dt);
    this.scaleX += (1 - this.scaleX) * spring;
    this.scaleY += (1 - this.scaleY) * spring;
    this.climb = this.climb < 0.5 ? 0 : this.climb * 0.72;
    const targetTilt = this.claw ? this.claw.dir * 0.18 : this.dash > 0 ? this.dashDir * 0.16 : clamp(this.vx / 2600, -0.1, 0.1) * (this.sprint ? 1.7 : 1);
    this.tilt += (targetTilt - this.tilt) * (1 - Math.exp(-14 * dt));

    // Update particles & orb resonance pulses
    this.settleFx();
    for (const [k, v] of this.orbPulses) {
      if (v - dt <= 0) this.orbPulses.delete(k);
      else this.orbPulses.set(k, v - dt);
    }
    for (const [k, v] of this.springPulses) {
      if (v - dt <= 0) this.springPulses.delete(k);
      else this.springPulses.set(k, v - dt);
    }
    for (const [k, v] of this.snailPulses) {
      if (v - dt <= 0) this.snailPulses.delete(k);
      else this.snailPulses.set(k, v - dt);
    }

    // Update moving (vertical + horizontal ferry!), crumbling & temporary ice platforms
    this.platVx = 0;
    for (const p of this.platforms) {
      if (p.timer !== undefined) {
        p.timer -= dt;
        // A miss onto a lower shelf must not cost a life to get the route back.
        // Wait for the body to clear before restoring all four solid faces.
        if (p.kind === "crumble" && p.timer <= -REFORM_SECONDS &&
            this.isBoxFree(this.x, this.y, [p])) p.timer = undefined;
      }
      if (p.motion) {
        const { base, range, period, phase } = p.motion;
        p.y = base + range * Math.sin(((this.time + (phase ?? 0)) * Math.PI * 2) / period);
        if (this.on === p) this.y = p.y;
      }
      if (p.motionX) {
        const { base, range, period, phase } = p.motionX;
        const nextPx = base + range * Math.sin(((this.time + (phase ?? 0)) * Math.PI * 2) / period);
        const dx = nextPx - p.x;
        p.x = nextPx;
        if (this.on === p) {
          this.x = clamp(this.x + dx, HALF_W, WORLD_W - HALF_W);
          this.platVx = dx / dt;
        }
      }
    }
    if (this.platforms.some((p) => p.kind === "ice" && p.timer! <= 0)) {
      this.platforms = this.platforms.filter((p) => p.kind !== "ice" || p.timer! > 0);
    }

    // Hold Up/Down while stationary to survey shafts & pits
    const aimLook = a.aim ?? 0;
    if (this.onGround && !a.dir && aimLook && !a.hit && !a.cast && !a.heal && !a.claw) {
      this.lookHold += dt;
      const targetLook = this.lookHold > 0.25 ? aimLook * 135 : 0;
      this.lookY += (targetLook - this.lookY) * 0.14;
    } else {
      this.lookHold = 0;
      this.lookY *= 0.84;
      if (Math.abs(this.lookY) < 0.5) this.lookY = 0;
    }

    if (a.dir && !this.claw && this.kick <= 0) this.face = Math.sign(a.dir);

    if (a.use && this.onGround) {
      if (this.bypass && this.x < world.metrics.bypassX) {
        this.enemies = this.enemies.filter((e) => e.arenaId !== "lift");
        this.wave = this.activeArena!.waves.length;
        this.clearArenaWave();
        this.mark("armBypass");
        this.say("Bon Clay’s lift bypass! + Attack · Cargo Lift rockets to Level 3!", 3.8);
        return;
      }
      if (this.interactable) {
        this.take(this.interactable);
        return;
      }
      const note = this.inkMark;
      if (note && this.tell("ink:" + note.id)) return;
    }

    if (a.parry && !this.parryCD) {
      this.parry = 0.22;
      this.parryCD = 0.52;
      // Guess wrong and the fist is late
      this.cool = Math.max(this.cool, 0.4);
      this.cue("parryAttempt");
    }
    if (a.cast) this.cast(a.aim ?? 0);
    // Keep the direction of a quick down-strike through the previous
    // attack's recovery. A held Rubber strike still charges exactly once.
    if (a.hit && !this.held) {
      this.lastStrikePressTick = this.tickCount;
      this.strikeAim = a.aim ?? 0;
    }
    if (this.held && !a.hit && this.charge >= 0.54) {
      this.strikeNow(a.aim ?? 0, true);
    } else if (!this.cool) {
      if (this.tickCount - this.lastStrikePressTick <= PHYSICS.STRIKE_BUFFER_TICKS) {
        this.strikeNow(this.strikeAim);
        this.lastStrikePressTick = NEVER;
      }
    }
    this.charge = a.hit ? this.charge + dt : 0;
    this.held = a.hit;

    this.footing = this.onGround ? this.footing + 1 : 0;
    if (this.footing > 14) this.hops = 0;
    if (this.onGround || this.wallDir || this.claw || this.pogoed) this.airMeal = true;
    const eating = this.focus > 0;
    if (a.heal && (this.onGround || eating || this.airMeal) && !a.hit && this.hp < this.maxHP && this.haki >= HEAL_COST && this.time - this.struckAt >= WINDED && !this.claw && !this.soar && !this.dash) {
      // A bind: brief, costly, and lost to any blow. In the air everything stops and he hangs there until it is done.
      this.focus += dt;
      this.vx = this.onGround ? this.vx * 0.72 : 0;
      if (!this.onGround) {
        this.vy = 0;
        this.airMeal = false;
      }
      if (this.tickCount % 3 === 0)
        this.spawnBurst(this.x, this.y - 32, 2, "#8dffe9", { speed: 150, up: 20, kind: "silk", gravity: -90, life: 0.32 });
      if (this.focus >= this.healTime) {
        this.haki -= HEAL_COST;
        this.hp = Math.min(this.maxHP, this.hp + 2);
        this.focus = 0;
        // Paid for, so another may follow it
        this.airMeal = true;
        this.cue("heal");
        this.effect(this, "#77ffe7", 99);
      }
    } else {
      this.focus = 0;
    }

    this.move(a);

    // Continuous Zone & Floor Transition Detection (ZERO cut-to-black!)
    const nextZone = zoneAt(this.x, this.y);
    if (nextZone !== this.zone) {
      const prevFloor = this.lastFloor;
      this.zone = nextZone;
      const firstVisit = !this.seen.has(nextZone.id);
      this.seen.add(nextZone.id);
      if (nextZone.id === "armory" && this.y <= 1540 && !this.has("gate:armory")) {
        this.mark("gate:armory");
        this.say("A way back opens above Crimson Watch", 3.5);
        this.cue("shutter");
      }
      if (nextZone.floor !== prevFloor) {
        this.lastFloor = nextZone.floor;
        const ascent = nextZone.floor >= 8;
        const d = depthAtY(this.y);
        this.floorBanner = ascent
          ? floors[nextZone.floor]
          : `LEVEL ${floorNumber[nextZone.floor]} · ${floors[nextZone.floor]}`;
        this.floorBannerSub = ascent
          ? `ACT II ASCENT · ${d === 0 ? "0m SURFACE" : d + "m"} ▲`
          : `ACT I DESCENT · ${d}m ▼`;
        this.floorBannerTimer = 3.2;
      }
      if (firstVisit && story[nextZone.id]) this.say(story[nextZone.id], 2.8);
    }

    // Record sparse breadcrumb trail for the 1:1 world map
    const lastPt = this.trail.at(-1);
    if (!lastPt || Math.hypot(this.x - lastPt.x, this.y - lastPt.y) > 95) {
      this.trail.push({ x: Math.round(this.x), y: Math.round(this.y) });
      if (this.trail.length > 500) this.trail.shift();
    }

    if (this.tales && !this.claiming) {
      this.taleHold = Math.max(0, this.taleHold - dt);
      const calm = this.onGround && !this.dying && !this.hurt && !this.taleHold && !this.activeArena && !this.sphinxActive && !this.venomActive && !this.abyssActive;
      const due = calm ? dueTale(this) : undefined;
      if (due && this.tell(due)) return;
    }

    // Trigger uncleared Boss / Lockdown Arenas when stepping inside
    if (!this.activeArena && !this.dying) {
      for (const ar of world.arenas) {
        if (this.has("clear:" + ar.id)) continue;
        if (ar.needSwitch && !this.has(ar.needSwitch)) continue;
        if (
          this.x >= ar.x &&
          this.x <= ar.x + ar.w &&
          this.y >= ar.y &&
          this.y <= ar.y + ar.h + 24 &&
          (Math.abs(this.x - ar.triggerX) < 200 || this.taleArena === ar)
        ) {
          // Words first, with both feet on the floor
          if (this.tales && !this.has("tale:fight:" + ar.id) && scenes["fight:" + ar.id]) {
            this.taleArena = ar;
            if (this.onGround && this.tell("fight:" + ar.id)) return;
            break;
          }
          this.taleArena = undefined;
          this.startArena(ar);
          break;
        }
      }
    }

    // Walking past a Den Den Mushi saves your return point without interrupting flow
    if (this.onGround && !this.dying) {
      const snail = world.items.find((i) => i.type === "cell" && near(this, i, 72, 24));
      if (snail && this.cell !== snail.id) {
        this.ledge = { x: snail.x, y: snail.y };
        this.cell = snail.id;
        this.persist(this.save());
        this.cue("checkpoint");
        this.say("Den Den Mushi · Return point saved", 1.7);
      }
    }

    if (this.swing) this.attack();
    stepFlurry(this);
    stepVortex(this);
    stepTouch(this);
    for (const e of [...this.enemies]) stepFoe(e, this);
    this.enemies = this.enemies.filter((e) => e.hp > 0 || (e.boss && e.hp > -1e5));
    stepShots(this);
    this.stepCorpses();
    this.stepHazardsAndChases((a.aim ?? 0) > 0);

    this.leaveArena();
    const arena = this.activeArena;
    if (arena) {
      const left = this.enemies.filter((e) => e.arenaId === arena.id);
      // Ordinary packs overlap. Keep the floor clear for a keeper's entrance
      // and give Bon Clay's hatch its full window before the last lift wave.
      const next = arena.waves[this.nextPack(arena)];
      if (
        left.length === 1 && !left[0].boss && next && !next.some(isKeeper) &&
        !(arena.id === "lift" && this.wave === arena.waves.length - 1) &&
        arena.waves[this.wave - 1].length > 1
      ) {
        this.waveDelay ||= 0.9;
        this.waveDelay -= dt;
        if (this.waveDelay <= 0) this.nextWave();
      } else if (!left.length) this.clearArenaWave();
    }
  }
}

type Collider = { solid?: Solid; plat?: Platform; x: number; y: number; w: number; h: number };
const SOLID_BLOCK = 480;
const solidColliders: Collider[] = world.solids.map((s) => ({ solid: s, x: s.x, y: s.y, w: s.w, h: s.h }));
const solidBuckets = new Map<number, number[]>();
for (let i = 0; i < world.solids.length; i++) {
  const s = world.solids[i];
  const x0 = Math.floor(s.x / SOLID_BLOCK), x1 = Math.floor((s.x + s.w) / SOLID_BLOCK);
  const y0 = Math.floor(s.y / SOLID_BLOCK), y1 = Math.floor((s.y + s.h) / SOLID_BLOCK);
  for (let cx = x0; cx <= x1; cx++)
    for (let cy = y0; cy <= y1; cy++) {
      const k = cx * 4096 + cy;
      let b = solidBuckets.get(k);
      if (!b) solidBuckets.set(k, (b = []));
      b.push(i);
    }
}
const solidSeen = new Uint32Array(world.solids.length);
let solidStamp = 0;
const nearBuf: Collider[] = [];
const nearIdx: number[] = [];
const platWraps = new WeakMap<Platform, Collider>();
