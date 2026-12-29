import { isKeeper, roster, world, TILE, COLS, type Kind, type Point } from "./world";
import type { Bolt, Run } from "./run";
import { keeperMoves, keeperRules } from "./keepers";

/**
 * How everything in the prison fights.
 *
 * A move has three beats: a wind-up you can read, a live beat that can hurt you, and a rest
 * that belongs to you. Nothing hurts outside its live beat except walking into a body.
 */

export type Beat = "wind" | "live" | "rest";
/** Left, top, right, bottom. Measured from the feet, facing right. Up is negative. */
export type Box = readonly [number, number, number, number];
/** What the body does. The animator owns how each one looks. */
export type Clip =
  | "overhead" | "thrust" | "sweep" | "charge" | "leap" | "plunge" | "spin" | "roar" | "cast"
  | "exhale" | "swell" | "slide" | "shoot" | "swoop" | "pounce" | "bite" | "howl" | "bash" | "drum" | "command" | "rise";

export type Move = {
  clip: Clip;
  wind: number;
  live: number;
  rest: number;
  /** Distances this move is chosen from. */
  near?: readonly [number, number];
  weight?: number | ((e: Foe, g: Run) => number);
  /** First phase that may use it. */
  from?: number;
  /** What it says. Bosses call their techniques, as they do in the story. */
  call?: string;
  damage?: number;
  /** A parry turns this blow aside. Venom and stampedes cannot be parried. */
  parry?: boolean;
  parryShot?: boolean;
  element?: boolean;
  /** Where it hurts while live. `u` runs 0..1. */
  boxes?: (e: Foe, u: number) => Box[];
  /** Keeps facing the player until this share of the wind-up. */
  track?: number;
  onWind?: (e: Foe, g: Run) => void;
  onLive?: (e: Foe, g: Run) => void;
  during?: (e: Foe, g: Run, u: number, t: number) => void;
  onRest?: (e: Foe, g: Run) => void;
  /** Return a move to run straight on, or false to end the live beat early. */
  then?: (e: Foe, g: Run) => string | undefined;
  /** Shrugs off strikes from the front. */
  guard?: boolean;
};

export type Foe = Point & {
  id: string;
  kind: Kind;
  hp: number;
  max: number;
  base: Point;
  face: number;
  boss: boolean;
  phase: number;
  /** "idle", "walk", "notice", "turn", "intro", "stun", "stagger", "rise", "down", "dying" or a move. */
  act: string;
  beat: Beat;
  /** Seconds into this beat, and how long it lasts. */
  clock: number;
  span: number;
  vx: number;
  vy: number;
  /** Until it may choose again. */
  wait: number;
  awake: boolean;
  /** Blows taken since it last lost its footing. */
  poise: number;
  recent: string[];
  /** The last technique that struck it, when, and how used to them it has become. */
  artNo: number;
  artAt: number;
  worn: number;
  slow: number;
  burn: number;
  haste: number;
  /** Ice builds, then holds. Fire builds, then bursts. */
  chill: number;
  frozen: number;
  embers: number;
  flash: number;
  /** When and from which side it was last struck, for the recoil. */
  hitAt: number;
  hitDir: number;
  launch: number;
  /** How far this foe may walk before it runs out of floor. */
  lo: number;
  hi: number;
  arenaId?: string;
  pack?: number;
  /** Scratch space for a move: a landing spot, a count, a lane. */
  mark: number;
  count: number;
  /** Times it has refused to stay down. */
  rose: number;
  /** Times its footing has gone. Each one makes the next harder to earn. */
  broken: number;
  /** Blows taken at arm's length lately. Magellan only puts up with so many. */
  crowded: number;
  /** Magellan's three necks. */
  heads: Head[];
  /** Distance walked, so feet match the floor. */
  stride: number;
  seed: number;
  struckHero: boolean;
  /** Seconds of the giant venom demon behind Magellan. */
  giant: number;
  /** A move it has settled on and is walking into range for, and how long it will keep trying. */
  plan?: { id: string; left: number };
};

export type Head = {
  /** Which neck, and the lane it strikes down. */
  i: number;
  lane: "high" | "mid" | "low";
  age: number;
  rear: number;
  lunge: number;
  hold: number;
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  bitten: boolean;
  red: boolean;
};

const dt = 1 / 60;
export const GRAVITY = 2700;

/** Half width and height of the body, how it takes a blow, and how far it sees. */
export const bodies: Record<Kind, { w: number; h: number; heft: number; sees: number; walk: number; poise: number }> = {
  guard: { w: 18, h: 66, heft: 1, sees: 430, walk: 62, poise: 0 },
  shield: { w: 24, h: 74, heft: 0.45, sees: 400, walk: 54, poise: 0 },
  wolf: { w: 30, h: 44, heft: 1.1, sees: 520, walk: 120, poise: 0 },
  white: { w: 32, h: 48, heft: 0.9, sees: 560, walk: 130, poise: 0 },
  axe: { w: 28, h: 72, heft: 0.35, sees: 440, walk: 58, poise: 0 },
  alpha: { w: 40, h: 104, heft: 0, sees: 2000, walk: 96, poise: 20 },
  bull: { w: 42, h: 120, heft: 0, sees: 2000, walk: 120, poise: 26 },
  rhino: { w: 44, h: 112, heft: 0, sees: 2000, walk: 90, poise: 24 },
  sphinx: { w: 70, h: 150, heft: 0, sees: 2000, walk: 100, poise: 40 },
  hanny: { w: 26, h: 104, heft: 0, sees: 2000, walk: 140, poise: 22 },
  teach: { w: 48, h: 141, heft: 0, sees: 2000, walk: 116, poise: 27 },
  venom: { w: 36, h: 136, heft: 0, sees: 2000, walk: 62, poise: 18 },
  demon: { w: 40, h: 150, heft: 0, sees: 2000, walk: 74, poise: 22 },
};

/** The stretch of solid floor around a spawn, so no guard ever walks on air. */
function patrol(x: number, y: number) {
  const { solid } = world.grid;
  const footing = (px: number) => {
    const c = Math.floor(px / TILE);
    const r = Math.floor(y / TILE);
    return solid[r * COLS + c] === 1 && solid[(r - 1) * COLS + c] === 0;
  };
  let lo = x;
  let hi = x;
  while (lo > x - 260 && footing(lo - 34)) lo -= 10;
  while (hi < x + 260 && footing(hi + 34)) hi += 10;
  return { lo, hi };
}

/** Cracked walls and doors are not in the rock grid. While one stands, it stops a foe as rock would. */
const barriers = world.solids.filter((s) => s.breakBy || s.openWhen || s.closedWhen);
function penned(e: Foe, g: Run, lo: number, hi: number): [number, number] {
  const room = Math.max(34, bodies[e.kind].w + 8);
  for (const s of barriers) {
    if (s.y >= e.base.y || s.y + s.h <= e.base.y - bodies[e.kind].h || s.x > hi + room || s.x + s.w < lo - room || !g.solidActive(s)) continue;
    if (e.base.x < s.x + s.w / 2) hi = Math.min(hi, s.x - room);
    else lo = Math.max(lo, s.x + s.w + room);
  }
  return [lo, Math.max(lo, hi)];
}

export function makeFoe(id: string, kind: Kind, x: number, y: number, arenaId?: string): Foe {
  const [, hp] = roster[kind];
  const boss = isKeeper(kind);
  let seed = 7;
  for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
  return {
    id, kind, hp, max: hp, x, y, base: { x, y }, face: -1, boss, phase: 1,
    act: "idle", beat: "wind", clock: (seed % 100) / 60, span: 0, vx: 0, vy: 0,
    wait: 0.3 + (seed % 7) * 0.05, awake: false, poise: 0, recent: [], artNo: 0, artAt: -9, worn: 0, slow: 0, burn: 0, haste: 0, flash: 0,
    hitAt: -9, hitDir: 1, launch: 0, chill: 0, frozen: 0, embers: 0, ...patrol(x, y), arenaId,
    mark: 0, count: 0, rose: 0, broken: 0, crowded: 0, heads: [], stride: seed % 80, seed, struckHero: false, giant: 0,
  };
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const roll = () => Math.random();

/** Moves the common prisoners' keepers know. */
const mobMoves: Partial<Record<Kind, Record<string, Move>>> = {
  guard: {
    // Someone hiding on a ledge gets something thrown at them
    hurl: {
      parryShot: true, clip: "overhead", wind: 0.62, live: 0.14, rest: 0.8, weight: 0, track: 0.5,
      onLive: (e, g) => hurl(e, g, "rock"),
    },
    thrust: {
      clip: "thrust", wind: 0.48, live: 0.15, rest: 0.55, near: [30, 178], weight: 3, parry: true, track: 0.7,
      boxes: () => [[14, -58, 122, -22]],
      onLive: (e) => void (e.vx = e.face * 420),
      during: (e) => void (e.vx *= 0.88),
    },
    chop: {
      clip: "overhead", wind: 0.56, live: 0.13, rest: 0.62, near: [0, 104], weight: 2, parry: true, track: 0.6,
      boxes: () => [[-8, -112, 92, 0]],
      onLive: (e, g) => g.thud(e.x + e.face * 78, e.base.y, 5),
    },
  },
  shield: {
    // Someone hiding on a ledge gets something thrown at them
    hurl: {
      parryShot: true, clip: "overhead", wind: 0.76, live: 0.14, rest: 0.64, weight: 0, track: 0.35, guard: true,
      onLive: (e, g) => hurl(e, g, "rock"),
    },
    bash: {
      clip: "bash", wind: 0.46, live: 0.26, rest: 0.85, near: [20, 190], weight: 3, parry: true, track: 0.75, guard: true,
      boxes: () => [[8, -72, 58, 0]],
      onLive: (e) => void (e.vx = e.face * 620),
      during: (e) => void (e.vx *= 0.93),
    },
    slam: {
      clip: "overhead", wind: 0.4, live: 0.12, rest: 0.6, near: [0, 80], weight: 1.4, parry: true, track: 0.6, guard: true,
      boxes: () => [[4, -92, 76, 0]],
    },
  },
  wolf: {
    feint: {
      clip: "bite", wind: 0.46, live: 0.19, rest: 0.56, near: [0, 135], weight: 1.3, parry: true, track: 0.42,
      during: (e) => { if (e.beat === "wind") e.vx = -e.face * 116; },
      onLive: (e) => void (e.vx = e.face * 610),
      onRest: (e) => void (e.vx = 0),
      boxes: () => [[2, -38, 64, -4]],
    },
    pounce: {
      clip: "pounce", wind: 0.4, live: 0.5, rest: 0.44, near: [90, 330], weight: 3, parry: true, track: 0.85,
      boxes: () => [[-16, -46, 48, -4]],
      onLive: (e, g) => spring(e, g, clamp(g.x - e.x + e.face * 40, -330, 330), 0.5),
      onRest: (e, g) => g.thud(e.x, e.base.y, 3),
    },
    bite: {
      clip: "bite", wind: 0.41, live: 0.12, rest: 0.4, near: [0, 96], weight: 2, parry: true, track: 0.5,
      boxes: () => [[6, -48, 70, -6]],
      onLive: (e) => void (e.vx = e.face * 330),
      during: (e) => void (e.vx *= 0.86),
    },
  },
  white: {
    pounce: {
      clip: "pounce", wind: 0.42, live: 0.46, rest: 0.45, near: [80, 360],
      // One in the air at a time: two crossing pounces leave nowhere to stand
      weight: (e, g) => (g.enemies.some((o) => o !== e && o.kind === "white" && o.act === "pounce" && o.beat !== "rest") ? 0 : 3),
      parry: true, track: 0.85,
      boxes: () => [[-16, -48, 50, -4]],
      onLive: (e, g) => spring(e, g, clamp(g.x - e.x + e.face * 60, -360, 360), 0.46),
      onRest: (e, g) => g.thud(e.x, e.base.y, 3),
      // The second pounce comes back the way the first one went
      then: (e) => (e.count++ % 2 === 0 ? "pounce" : undefined),
    },
    bite: {
      clip: "bite", wind: 0.41, live: 0.12, rest: 0.36, near: [0, 96], weight: 2, parry: true, track: 0.5,
      boxes: () => [[6, -50, 74, -6]],
      onLive: (e) => void (e.vx = e.face * 380),
      during: (e) => void (e.vx *= 0.86),
    },
    howl: {
      clip: "howl", wind: 0.36, live: 0.6, rest: 0.4, near: [150, 560], parry: false,
      weight: (e, g) => (g.enemies.some((o) => o !== e && Math.abs(o.x - e.x) < 620 && !o.boss && o.haste <= 0) ? 1.6 : 0),
      onLive: (e, g) => {
        for (const o of g.enemies)
          if (!o.boss && Math.abs(o.x - e.x) < 620 && Math.abs(o.y - e.y) < 200) {
            o.haste = 4;
            wake(o, g, true);
          }
        g.ring(e.x + e.face * 26, e.y - 52, "#dff1ff", 190);
        g.cue("roar");
      },
    },
  },

  axe: {
    // Someone hiding on a ledge gets something thrown at them
    hurl: {
      parryShot: true, clip: "overhead", wind: 0.62, live: 0.14, rest: 0.8, weight: 0, track: 0.5,
      onLive: (e, g) => hurl(e, g, "axe"),
    },
    chop: {
      clip: "overhead", wind: 0.62, live: 0.14, rest: 0.72, near: [0, 130], weight: 3, parry: true, track: 0.6,
      boxes: () => [[-6, -124, 104, 0]],
      onLive: (e, g) => {
        g.thud(e.x + e.face * 88, e.base.y, 12);
        wave(e, g, e.face, 300, 0.42, 30);
      },
    },
    spin: {
      clip: "spin", wind: 0.52, live: 0.55, rest: 0.75, near: [40, 210], weight: 2, parry: true, track: 0.9,
      boxes: () => [[-84, -58, 84, -20]],
      onLive: (e) => void (e.vx = e.face * 290),
      during: (e) => void (e.vx *= 0.985),
    },
    hop: {
      clip: "leap", wind: 0.46, live: 0.6, rest: 0.7, near: [170, 380], weight: 2, parry: true, track: 0.9,
      boxes: (_e, u) => (u > 0.45 ? [[-10, -96, 92, 0]] : []),
      onLive: (e, g) => leap(e, clamp(g.x - e.x - e.face * 50, -330, 330), 0.6),
      onRest: (e, g) => g.thud(e.x + e.face * 60, e.base.y, 12),
    },
  },
};

export const movesOf = (kind: Kind): Record<string, Move> => keeperMoves[kind] ?? mobMoves[kind] ?? {};
export const moveOf = (e: Foe): Move | undefined => movesOf(e.kind)[e.act];

/** Throws a body so that it lands `far` away after `time`. */
export function leap(e: Foe, far: number, time: number) {
  e.vx = far / time;
  e.vy = (-GRAVITY * time) / 2;
}
/** A lobbed axe or stone, on an arc that ends where the target stood. */
function hurl(e: Foe, g: Run, kind: "rock" | "axe") {
  const time = e.kind === "shield" ? 0.44 : 0.56;
  const axe = kind === "axe";
  const x = e.x + e.face * 26;
  const y = e.y - 66;
  // Stones already fall at their own rate, and an axe is always being called home (see stepShots)
  const fall = axe ? 900 : 2100;
  g.shoot({
    kind, x, y, grav: axe ? fall : 0, r: 17, color: axe ? "#e5e9f2" : "#b9a08c", life: 1.5, parry: true, owner: e, part: "hand", floor: e.base.y,
    dx: (g.x - x) / time + (axe ? e.face * 450 * time : 0), dy: (g.y - 30 - y) / time - (fall * time) / 2,
  });
}
/** A wolf's leap: flat at a target on the floor, tall at one perched on a ledge. */
function spring(e: Foe, g: Run, far: number, time: number) {
  const rise = e.y - g.y;
  if (rise < 70) return leap(e, far, time);
  // Reach the ledge at the top of the arc
  const up = Math.sqrt((2 * (Math.min(rise, 220) + 12)) / GRAVITY);
  leap(e, far * 2, up * 2);
}
/** A shock that runs along the floor. Jump it. */
export function wave(e: Foe, g: Run, dir: number, speed = 420, life = 1.2, h = 44, color = "#ffd08a") {
  g.shoot({ kind: "wave", x: e.x + dir * 40, y: e.base.y, dx: dir * speed, dy: 0, r: 20, h, color, life, parry: false });
}

export function setAct(e: Foe, act: string, span = 0, beat: Beat = "wind") {
  if (act !== "walk" && act !== "idle") e.plan = undefined;
  e.act = act;
  e.beat = beat;
  e.clock = 0;
  e.span = span;
}

/** Tempo rises with each phase and with a pack leader's howl. Frost drags it down. */
const pace = (e: Foe) => (1 + (e.phase - 1) * 0.1 + (e.haste > 0 ? 0.22 : 0)) * (e.slow > 0 ? (e.boss ? 0.82 : 0.66) : 1);

export function useMove(e: Foe, g: Run, id: string) {
  const m = movesOf(e.kind)[id];
  if (!m) return;
  setAct(e, id, m.wind);
  e.struckHero = false;
  e.recent = [...e.recent.slice(-3), id];
  if (!e.boss || (m.track ?? 1) > 0) e.face = Math.sign(g.x - e.x) || e.face;
  m.onWind?.(e, g);
  g.cue("telegraph");
  if (m.call) g.shout(e, m.call);
}

const QUICKEST = 0.38;
export const windPace = (e: Foe) => Math.min(pace(e), e.span / (e.boss ? QUICKEST : 0.33));
export const canParry = (e: Foe, m: Move) => !!m.parry && !(e.kind === "demon" && e.phase > 2);
/** The giant hand and the individual heads carry their own warnings. */
export const glintAt = (e: Foe) => e.act === "judgment" || e.act === "hydra" ? Infinity : e.span - 0.24 * windPace(e);

/** Heal in a keeper's face and it cuts its rest short. Its quickest close blow comes, wound up just long enough to see. */
function punish(e: Foe, g: Run) {
  const gap = Math.abs(g.x - e.x);
  if (!e.boss || g.focus < 0.1 || e.clock < 0.1 || gap > 210 || Math.abs(g.y - e.y) > 200) return false;
  if (g.enemies.some((o) => o !== e && o.boss && moveOf(o) && o.beat !== "rest")) return false;
  const moves = movesOf(e.kind);
  let best = "";
  for (const id in moves) {
    const m = moves[id];
    const [a, b] = m.near ?? [0, 9999];
    if ((m.from ?? 1) > e.phase || !m.boxes || gap < a || gap > b || b > 260 || m.wind < QUICKEST) continue;
    // An uppercut sails over somebody kneeling
    if (!m.boxes(e, 1).some((r) => r[3] > -40)) continue;
    if (!best || m.wind < moves[best].wind) best = id;
  }
  if (!best) return false;
  useMove(e, g, best);
  // In real seconds, however fast its phase has made it
  e.span = QUICKEST;
  if (!g.caught++) g.say("It saw you heal! Step back first.", 2.4);
  return true;
}

/** Bounces off a keeper's head before it looks up. Two are a good idea, a third is a habit. */
export const HOPS = 3;
/** Ride a keeper's head, or eat above it, and it strikes straight up. It will even cut its own rest short to do it. */
function swat(e: Foe, g: Run) {
  if (!e.boss || g.onGround || !movesOf(e.kind).swat || helpless(e) || e.act === "notice" || e.act === "swat" || e.y < e.base.y - 2) return false;
  const m = moveOf(e);
  if (m && (e.beat === "live" || m.clip === "roar")) return false;
  const above = e.y - bodies[e.kind].h * 0.5 - g.y;
  if (above < 0 || above > 290 || Math.abs(g.x - e.x) > 150) return false;
  if (g.hops < HOPS && g.focus < 0.1) return false;
  // One more bounce earns another
  g.hops = Math.min(g.hops, HOPS - 1);
  useMove(e, g, "swat");
  return true;
}

function choose(e: Foe, g: Run, anywhere = false) {
  const gap = Math.abs(g.x - e.x);
  const moves = movesOf(e.kind);
  const last = e.recent.at(-1);
  const twice = last !== undefined && e.recent.at(-2) === last;
  let total = 0;
  const pool: [string, number][] = [];
  for (const id in moves) {
    const m = moves[id];
    if ((m.from ?? 1) > e.phase) continue;
    const [a, b] = m.near ?? [0, 9999];
    if (!anywhere && (gap < a || gap > b)) continue;
    let w = typeof m.weight === "function" ? m.weight(e, g) : (m.weight ?? 1);
    // Keepers never three times running and seldom twice. A common foe may only know one trick.
    if (id === last) w *= e.boss ? (twice ? 0.02 : 0.18) : twice ? 0.35 : 0.6;
    else if (!e.recent.includes(id)) w *= 1.5;
    if (w <= 0) continue;
    total += w;
    pool.push([id, w]);
  }
  let pick = roll() * total;
  for (const [id, w] of pool) if ((pick -= w) <= 0) return id;
  return pool[0]?.[0];
}

export function wake(e: Foe, g: Run, quick = false) {
  if (e.awake) return;
  e.awake = true;
  if (e.act === "idle" || e.act === "walk") {
    setAct(e, "notice", quick ? 0.25 : 0.42);
    e.face = Math.sign(g.x - e.x) || e.face;
  }
}

/** Knocks a foe off its feet. The time that follows is the player's. */
export function stagger(e: Foe, g: Run, time: number, crash = false) {
  if (!crash) e.poise = 0;
  e.heads = [];
  e.giant = 0;
  e.vx = -e.face * (e.boss ? 150 : 90);
  setAct(e, e.boss ? "stagger" : "stun", time);
  if (e.boss) {
    if (!crash) e.broken++;
    g.cue("postureBreak");
    g.addTrauma(0.6);
    g.hitStop(9);
    g.ring(e.x, e.y - bodies[e.kind].h * 0.6, "#fff3cf", 230);
  }
}

/** How many blows it will take before it loses its footing. */
export const steady = (e: Foe) => bodies[e.kind].poise * (1 + 0.35 * e.broken);

export const helpless = (e: Foe) =>
  e.act === "stun" || e.act === "stagger" || e.act === "intro" || e.act === "dying" || e.act === "down" || e.act === "rise";

function overlaps(g: Run, x0: number, y0: number, x1: number, y1: number) {
  return g.x + 12 > x0 && g.x - 12 < x1 && g.y - 4 > y0 && g.y - 56 < y1;
}

/** Ends a boss fight the way a boss deserves: held breath, tremors, then silence. */
function die(e: Foe, g: Run) {
  e.heads = [];
  e.giant = 0;
  e.hp = 0;
  setAct(e, "dying", e.boss ? 1.4 : 0.001);
  if (!e.boss) {
    g.corpse(e);
    return;
  }
  for (const b of g.bolts) if (!b.friendly) b.life = Math.min(b.life, 0.2);
  g.freeze = Math.max(g.freeze, 10);
  g.slowmo = 0.42;
  g.addTrauma(1);
  g.cue("postureBreak");
  g.ring(e.x, e.y - 60, "#ffffff", 320);
}

export function stepFoe(e: Foe, g: Run) {
  const body = bodies[e.kind];
  if (!e.arenaId && Math.hypot(e.x - g.x, e.y - g.y) > 1050) return;
  e.flash = Math.max(0, e.flash - dt);
  e.haste = Math.max(0, e.haste - dt);
  if (e.burn > 0 && e.act !== "dying") {
    e.burn -= dt;
    // Keepers are too big to burn down while he only holds the button
    e.hp -= (e.boss ? 0.4 : 1.1) * dt;
    if (g.tickCount % 9 === 0)
      g.spawnBurst(e.x + (roll() - 0.5) * body.w * 1.6, e.y - roll() * body.h, 1, "#ff8a3c", { speed: 24, up: 90, size: 4, life: 0.4, kind: "ember", gravity: -60 });
  }
  if (e.slow > 0) e.slow -= dt;
  if (e.hp <= 0 && e.act !== "dying" && e.act !== "down" && e.act !== "rise") {
    // Some keepers get up again
    if (keeperRules[e.kind]?.refuse?.(e, g)) return;
    die(e, g);
    if (!e.boss) return;
  }

  const arena = e.arenaId ? world.arenaById[e.arenaId] : undefined;
  let lo = arena ? arena.x + body.w + 12 : e.lo;
  let hi = arena ? arena.x + arena.w - body.w - 12 : e.hi;
  if (arena?.id === "gates") {
    lo = g.phase3 ? 8440 + body.w : world.metrics.gatesPierX1 + 50;
    hi = g.phase3 ? 9520 - body.w : world.metrics.gatesPierX2 - 50;
  }
  [lo, hi] = penned(e, g, lo, hi);
  if (arena?.id === "lift") {
    if (e.y >= e.base.y - 0.5) e.y = g.liftY;
    e.base.y = g.liftY;
  }

  // However angry it gets, a wind-up is never shorter than a person can answer
  const winding = e.beat === "wind" && !!moveOf(e);
  const t = dt * (winding ? windPace(e) : e.act === "hydra" && e.beat === "live" ? 1 : pace(e));
  e.clock += t;
  const far = g.x - e.x;
  const gap = Math.abs(far);
  const level = Math.abs(g.y - e.y) < (e.boss ? 420 : arena && (e.kind === "wolf" || e.kind === "white") ? 220 : 130);
  keeperRules[e.kind]?.tick?.(e, g, t);
  const u = e.span ? Math.min(1, e.clock / e.span) : 0;

  if (e.act === "dying") {
    const venom = e.kind === "venom";
    // Light leaks out of the cracks, faster and faster, and then nothing
    if (g.tickCount % Math.max(3, Math.round(11 - u * 9)) === 0) {
      g.spawnBurst(
        e.x + (roll() - 0.5) * body.w * 1.7,
        e.y - body.h * (0.15 + roll() * 0.8),
        7,
        venom ? (roll() < 0.5 ? "#a951e8" : "#d896ff") : roll() < 0.5 ? "#fff4d6" : "#ffb869",
        { speed: 260, up: 30, kind: "spark", life: 0.4, gravity: 120 },
      );
      g.addTrauma(0.06);
      g.cue("hit");
    }
    if (e.boss && u >= 0.52 && u - t / e.span < 0.52) {
      g.thud(e.x, e.base.y, 26, 0.7);
      g.cue("slam");
    }
    if (u >= 1) {
      e.beat = "rest";
      e.hp = -1e6;
      g.slowmo = 0.2;
      g.freeze = 5;
      g.addTrauma(1);
      g.cue("slam");
      g.ring(e.x, e.y - body.h / 2, venom ? "#a951e8" : "#ffffff", 420);
      g.spawnBurst(e.x, e.y - body.h / 2, 40, venom ? "#c678ff" : "#ffe9bd", { speed: 520, up: 90, size: 5, life: 0.9, kind: "silk", gravity: 90 });
      g.felled(e);
    }
    settle(e, lo, hi, g);
    return;
  }
  // The floor feels a body arrive
  const lands = (at: number) => e.clock >= at && e.clock - t < at;
  if ((e.act === "intro" && e.kind === "alpha" && lands(e.span * 0.24)) || (e.act === "down" && lands(e.span * 0.36))) {
    g.thud(e.x, e.base.y, 22, 0.55);
    g.cue("slam");
  }
  if (e.act === "intro" || e.act === "down" || e.act === "rise" || e.act === "stun" || e.act === "stagger") {
    if (e.act === "stagger" || e.act === "stun" || e.act === "down") e.vx *= 0.86;
    if (e.clock >= e.span) {
      if (e.act === "down") setAct(e, "rise", 0.9);
      else {
        setAct(e, "idle");
        e.wait = e.boss ? 0.35 : 0.3;
      }
    }
    settle(e, lo, hi, g);
    return;
  }

  const m = moveOf(e);
  const coiling = m && e.beat === "wind" && m.clip !== "charge" && m.clip !== "slide";
  const girth = body.w * (coiling ? 0.48 : e.beat === "rest" ? 0.58 : 0.72);
  if (!(e.arenaId === "duo" && !m) && e.act !== "turn" && e.act !== "notice" && m?.clip !== "roar" && overlaps(g, e.x - girth, e.y - body.h * 0.86, e.x + girth, e.y - 4)) {
    if (coiling) {
      if (!g.dash && !g.claw && !g.soar && !g.recoil && Math.abs(g.vx) < 100) g.vx = (Math.sign(far) || e.face) * 100;
    } else g.damage(1, e.kind === "venom" || e.kind === "demon", false, e.x, "passive");
  }

  if (swat(e, g)) return settle(e, lo, hi, g);
  if (m) {
    if (e.beat === "wind") {
      if (u < (m.track ?? 0.6)) e.face = Math.sign(far) || e.face;
      e.vx *= 0.8;
      m.during?.(e, g, u, t);
      if (e.clock >= e.span) {
        e.beat = "live";
        e.clock = 0;
        e.span = m.live;
        g.cue(e.boss ? "bossAttack" : "slash");
        m.onLive?.(e, g);
      }
    } else if (e.beat === "live") {
      m.during?.(e, g, u, t);
      if (e.beat !== "live") return settle(e, lo, hi, g);
      for (const [x0, y0, x1, y1] of e.struckHero ? [] : (m.boxes?.(e, u) ?? [])) {
        const a = e.face > 0 ? e.x + x0 : e.x - x1;
        const b = e.face > 0 ? e.x + x1 : e.x - x0;
        if (!overlaps(g, a, e.y + y0, b, e.y + y1)) continue;
        if (g.parry > 0 && canParry(e, m)) {
          e.struckHero = true;
          g.clash(e);
          break;
        }
        const before = g.hp;
        g.damage(m.damage ?? 1, m.element, false, e.x, "strike");
        if (g.hp < before) e.struckHero = true;
        break;
      }
      const landed = e.vy >= 0 && e.y >= e.base.y - 0.5;
      const airborne = m.clip === "leap" || m.clip === "pounce" || m.clip === "plunge";
      if (e.act === "" || (e.clock >= e.span && (!airborne || landed)) || (airborne && landed && e.clock > 0.12)) {
        const next = m.then?.(e, g);
        m.onRest?.(e, g);
        if (e.act && moveOf(e) === m) {
          if (next) useMove(e, g, next);
          else {
            e.beat = "rest";
            e.clock = 0;
            e.span = m.rest;
          }
        }
      }
    } else {
      e.vx *= airborneClip(m) ? 0.8 : 0.84;
      m.during?.(e, g, u, t);
      if (punish(e, g)) return;
      if (e.clock >= e.span) {
        setAct(e, "idle");
        const rule = keeperRules[e.kind];
        e.wait = e.boss ? (rule?.pause?.(e) ?? 0.45) : arena ? 0.2 + roll() * 0.3 : 0.35 + roll() * 0.5;
      }
    }
  } else if (e.act === "notice") {
    e.vx *= 0.7;
    if (e.clock >= e.span) {
      setAct(e, "walk");
      e.wait = 0.1 + roll() * 0.25;
    }
  } else if (e.act === "turn") {
    e.vx *= 0.7;
    if (e.clock >= e.span) {
      e.face = -e.face;
      setAct(e, "walk");
    }
  } else roam(e, g, t, far, gap, level, lo, hi);

  settle(e, lo, hi, g);
}

const airborneClip = (m: Move) => m.clip === "leap" || m.clip === "pounce" || m.clip === "plunge";

/** Everything between attacks: pacing, noticing, closing in, circling, giving up. */
function roam(e: Foe, g: Run, t: number, far: number, gap: number, level: boolean, lo: number, hi: number) {
  const body = bodies[e.kind];
  if (!e.awake) {
    const facing = far * e.face > 0 || gap < 110;
    if (e.arenaId || (gap < body.sees && level && facing)) {
      wake(e, g);
      if (e.act === "notice") g.cue("telegraph");
      return;
    }
    // On its rounds
    if (e.act === "idle") {
      e.vx *= 0.8;
      if (e.clock > 1.1 + (e.seed % 5) * 0.3) setAct(e, "walk");
    } else {
      e.vx += (e.face * body.walk * 0.55 - e.vx) * 0.12;
      const edge = e.face > 0 ? e.x >= hi - 4 : e.x <= lo + 4;
      if (edge) {
        e.vx = 0;
        e.face = -e.face;
        setAct(e, "idle");
      } else if (e.clock > 3 + (e.seed % 4)) setAct(e, "idle");
    }
    return;
  }
  // Out of reach for a while: back to its post
  if (!e.arenaId && (gap > body.sees * 1.7 || !level)) {
    e.count = 0;
    e.mark += t;
    if (e.mark > 2.4) {
      e.awake = false;
      e.mark = 0;
      setAct(e, "idle");
      return;
    }
  } else e.mark = 0;

  e.wait -= t;
  const dir = Math.sign(far) || 1;
  if (dir !== e.face) {
    // A shield is slow to come round. That is how you beat it.
    if (e.kind === "shield" || e.kind === "axe") {
      setAct(e, "turn", e.kind === "shield" ? 0.34 : 0.22);
      return;
    }
    e.face = dir;
  }
  if (e.act === "idle") setAct(e, "walk");

  const rest = keeperRules[e.kind]?.keep?.(e) ?? (e.kind === "wolf" || e.kind === "white" ? 170 : e.kind === "shield" ? 70 : 88);
  let want = 0;
  if (e.plan) {
    // Decided already: it comes to you, or gives ground, until the blow fits
    const [a, b] = movesOf(e.kind)[e.plan.id]?.near ?? [0, 9999];
    want = gap > b - 12 ? dir * 1.5 : gap < a + 12 ? -dir * 1.3 : 0;
    e.plan.left -= t;
  } else if (gap > rest + 26) want = dir;
  else if (gap < rest - 40 && (e.boss || e.kind === "wolf" || e.kind === "white")) want = -dir * 0.7;
  else if (e.kind === "wolf" || e.kind === "white") want = Math.sin(g.time * 2.1 + e.seed) > 0 ? 0.55 : -0.55;
  const speed = body.walk * (e.phase > 1 ? 1.15 : 1) * (e.haste > 0 ? 1.4 : 1) * (e.slow > 0 ? 0.6 : 1);
  e.vx += (want * speed - e.vx) * 0.16;

  // Out of a blade's reach, but not out of a throw's
  const perched = !!e.arenaId && !level && g.onGround && g.y < e.y - 90 && e.y - g.y < 330 && gap < 520 && !!movesOf(e.kind).hurl;
  if (e.wait > 0 || (!level && !perched) || e.y < e.base.y - 1) return;
  // Two keepers share one turn, so you are never asked to dodge both at once
  if (e.boss && g.enemies.some((o) => o !== e && o.boss && moveOf(o) && o.beat !== "rest")) {
    e.wait = 0.16;
    return;
  }
  if (!e.boss) {
    // Two at a time, three in the last great brawls. The rest circle and wait for an opening.
    const crowd = g.enemies.filter((o) => o.arenaId && o.hp > 0).length;
    const turns = crowd > 3 && ["clash", "lift", "riot"].includes(e.arenaId ?? "") ? 3 : 2;
    let busy = 0;
    for (const o of g.enemies) if (o !== e && !o.boss && o.beat !== "rest" && moveOf(o)) busy++;
    if (busy >= turns) {
      e.wait = 0.2 + roll() * 0.3;
      return;
    }
  }
  if (e.boss && e.phase > 1 && !e.plan && roll() < 0.35) {
    const id = choose(e, g, true);
    if (id) e.plan = { id, left: 0.7 };
  }
  if (e.plan) {
    const { id, left } = e.plan;
    const [a, b] = movesOf(e.kind)[id]?.near ?? [0, 9999];
    if (gap >= a && gap <= b) {
      e.plan = undefined;
      useMove(e, g, id);
      return;
    }
    if (left > 0) return;
    e.plan = undefined;
  }
  const id = perched ? "hurl" : choose(e, g);
  if (id) useMove(e, g, id);
  else e.wait = 0.12;
}

/** Gravity, floors, walls, knockback and footsteps. */
function settle(e: Foe, lo: number, hi: number, g: Run) {
  if (e.launch) {
    e.x += e.launch * dt;
    e.launch = Math.abs(e.launch) < 24 ? 0 : e.launch * 0.82;
  }
  e.x += e.vx * dt;
  e.stride += Math.abs(e.vx) * dt;
  if (e.x < lo || e.x > hi) {
    e.x = clamp(e.x, lo, hi);
    keeperRules[e.kind]?.wall?.(e, g);
    if (Math.abs(e.vx) > 0) e.vx = 0;
  }
  if (e.y < e.base.y || e.vy < 0) {
    e.vy += GRAVITY * dt;
    e.y += e.vy * dt;
    if (e.y >= e.base.y) {
      e.y = e.base.y;
      e.vy = 0;
    }
  }
}

/** Three necks, each with its own lane and its own moment. */
export function stepHeads(e: Foe, g: Run) {
  for (const h of e.heads) {
    h.age += dt;
    const strike = h.age - h.rear;
    if (strike < 0) {
      // Coil back while the mouth opens. The lane is fixed by now.
      const u = Math.max(0, h.age / h.rear);
      const sway = Math.sin(h.age * 5 + h.i * 2) * 7;
      h.x = h.fromX - e.face * (24 + 30 * u * u) + sway;
      h.y = h.fromY - 26 * u + sway * 0.4;
    } else if (strike < h.lunge) {
      const u = strike / h.lunge;
      const k = 1 - (1 - u) ** 3;
      h.x = h.fromX - e.face * 54 + (h.toX - h.fromX + e.face * 54) * k;
      h.y = h.fromY - 26 + (h.toY - h.fromY + 26) * k;
    } else if (strike < h.lunge + h.hold) {
      if (!h.bitten) {
        h.bitten = true;
        g.addTrauma(0.3);
        g.cue("slam");
        if (h.lane === "low") g.thud(h.toX, e.base.y, 8);
      }
    } else {
      const u = Math.min(1, (strike - h.lunge - h.hold) / 0.34);
      h.x = h.toX + (h.fromX - h.toX) * u * u;
      h.y = h.toY + (h.fromY - h.toY) * u * u;
    }
    if (strike > 0 && strike < h.lunge + h.hold) {
      if (Math.abs(g.x - h.x) < 44 && Math.abs(g.y - 32 - h.y) < 34) g.damage(h.red ? 2 : 1, true, false, h.x - e.face * 30, "strike");
      else {
        // The neck behind the head burns too, though not where it leaves his back
        for (let k = 0.45; k < 1; k += 0.14) {
          const nx = h.fromX + (h.x - h.fromX) * k;
          const ny = h.fromY + (h.y - h.fromY) * k - Math.sin(k * Math.PI) * 22;
          if (Math.abs(g.x - nx) < 26 && Math.abs(g.y - 32 - ny) < 38) {
            g.damage(1, true, false, nx - e.face * 30, "strike");
            break;
          }
        }
      }
    }
  }
  e.heads = e.heads.filter((h) => h.age < h.rear + h.lunge + h.hold + 0.34);
}

export type Shot = Pick<Bolt, "kind" | "x" | "y" | "dx" | "dy" | "r" | "color" | "life"> & Partial<Bolt>;
