import { BOSS_CONFIGS } from "./bosses";
import { type BossArenaSpec, type FloorBlueprint, type Ledge, type Point, type Updraft } from "./levels";
import { RELICS, RELIC_ORDER, type FloorId } from "./relics";

export const dock = { x: 3300, y: 3960 };
export const worldSize = { worldWidth: 6600, worldHeight: 4200 };
export const inDock = (p: Point) => Math.abs(p.x - dock.x) < 530 && p.y >= 940;

// Each side has a different watershed. Cross from one tier to another
// through open air, without exchanging the simulation or moving the camera.
export function region(p: Point, afloat = true): FloorId {
  if (afloat && p.y < 940 && p.x > 2150 && p.x < 4500) return 6;
  if (p.x < dock.x) return p.y < 2190 ? 4 : p.y < 3120 ? 1 : 0;
  return p.y < 2190 ? 5 : p.y < 3120 ? 3 : 2;
}

function arena(id: FloorId, x: number, floorY: number, w: number, west = false): BossArenaSpec {
  return {
    x,
    y: floorY - 420,
    w,
    h: 440,
    floorY,
    triggerX: west ? x + w - 68 : x + 68,
    triggerY: floorY,
    enterFrom: west ? "right" : "left",
    shutters: [],
    bossId: BOSS_CONFIGS[id].id,
    bossSpawn: { x: west ? x + 220 : x + w - 220, y: floorY },
  };
}

export const arenas = [
  arena(0, 0, 3800, 920, true),
  arena(1, 0, 2740, 960, true),
  arena(2, 5600, 3630, 1000),
  arena(3, 5660, 2930, 940),
  arena(4, 0, 1810, 1080, true),
  arena(5, 5500, 1560, 1100),
  arena(6, 3000, 460, 1060),
];

export const approaches = arenas.map((a) => ({
  x: a.triggerX + (a.enterFrom === "right" ? 36 : -36),
  y: a.floorY,
}));

export const shrines = RELIC_ORDER.map((i) => {
  const [x, y] = [
    [1690, 3630],
    [2240, 2460],
    [4520, 3920],
    [4790, 2540],
    [1760, 1450],
    [4360, 1370],
    [2620, 420],
  ][i];
  return { ...RELICS[i], x, y };
});
export const cells = [
  { x: 2530, y: 3830 },
  { x: 2150, y: 2870 },
  { x: 4840, y: 3880 },
  { x: 4310, y: 2820 },
  { x: 2410, y: 1550 },
  { x: 4910, y: 1510 },
];

// Saved positions are indices into permanent, walkable stone, never
// transient player coordinates, ice, breakable grates or midair positions.
export const camps = [
  dock,
  { x: 3240, y: 2940 },
  { x: 3370, y: 1950 },
  { x: 1110, y: 3800 },
  { x: 1130, y: 2740 },
  { x: 5410, y: 3630 },
  { x: 5480, y: 2930 },
  { x: 1240, y: 1810 },
  { x: 5360, y: 1560 },
  { x: 2970, y: 460 },
];
export const rests = [...camps, ...approaches];

// The outer shafts loop back into the side galleries. The dock pump
// progressively shortens the return trip once the launch starts rising.
export const shafts = [1400, 3570, 5195];
// Indexed by height above the quay, then west to east.
export const landings = [
  [3800, 3960, 3630],
  [2740, 2940, 2930],
  [1810, 1950, 1560],
];
export function operating(vents: Updraft[], row: number, col: number) {
  return vents.some(
    (u) =>
      shafts[col] > u.x &&
      shafts[col] < u.x + u.w &&
      u.y < landings[row + 1][col] &&
      u.y + u.h >= landings[row][col],
  );
}
export function currents(freed: Set<number>): Updraft[] {
  const vents: Updraft[] = [];
  function stream(x: number, bottom: number, top: number, w = 154) {
    vents.push({ x: x - w / 2, y: top, w, h: bottom - top, strength: -510 });
  }
  if (freed.has(0)) stream(1400, 3810, 2650);
  if (freed.has(1)) stream(1400, 2750, 1720);
  if (freed.has(2)) stream(5195, 3650, 2820);
  if (freed.has(3)) stream(5195, 2950, 1460);
  if (freed.size > 0) stream(3570, 3970, freed.size >= 2 ? 2840 : 3380);
  if (freed.size >= 4) stream(3570, 2960, 1770);
  if (freed.size >= 6) stream(2800, 1970, 390, 160);
  return vents;
}

export function buildPrison(freed: Set<number>): FloorBlueprint {
  const ledges: Ledge[] = [];
  const bp: FloorBlueprint = {
    ...worldSize,
    id: 0,
    ledges,
    spawn: dock,
    gate: dock,
    bossArena: arenas[0],
    relic: shrines[0],
    walls: [],
    checkpoints: camps.map((p) => ({ ...p, activated: false })),
    lanterns: [],
    totems: [],
    saws: [],
    retractSpikes: [],
    crystals: [],
    springs: [],
    updrafts: currents(freed),
    signposts: [],
    enemies: [],
    meat: [],
  };

  // Each section is a solid slice of the prison. Its top is a walkable
  // surface and the underside forms the vault of the gallery below.
  function stone(left: number, right: number, top: number, bottom = 4300) {
    ledges.push({ x: left, y: top, w: right - left, h: bottom - top });
  }
  function grate(x: number, y: number, w: number, drain = true) {
    ledges.push({ x, y, w, h: 22, oneWay: true, upper: true, drain });
  }
  function guard(kind: "guard" | "beast" | "flyer" | "shield", x: number, y: number, range: number) {
    bp.enemies.push({ kind, x, y, patrolMinX: x - range, patrolMaxX: x + range, hp: kind === "guard" ? 3 : 4 });
  }
  function saw(x: number, y: number, axis: "x" | "y", amp: number) {
    bp.saws.push({ x, y, axis, amp, r: 23, speed: 1.85, phase: 0 });
  }
  for (const [i, a] of arenas.entries()) {
    const west = a.enterFrom === "right";
    bp.walls.push({ x: west ? a.x : a.x + a.w - 24, y: a.y, w: 24, h: 420 });
    bp.totems.push({ x: west ? a.x + a.w + 72 : a.x - 72, y: a.floorY, hit: 0, charges: 2 });
    if (i === 3) {
      grate(a.x + 150, a.floorY - 128, 145, false);
      grate(a.x + 645, a.floorY - 128, 145, false);
    }
  }

  // The old quay. A shallow stair takes the player straight to Patch.
  // The eastern breakwater is too tall until pressure returns to the dock.
  stone(0, 1510, 3800);
  stone(1510, 1910, 3670);
  stone(1910, 2080, 3760);
  stone(2080, 2720, 3860);
  for (let i = 0; i < 10; i++) stone(2720 + i * 24, 2744 + i * 24, 3860 + i * 10);
  stone(2960, 3740, 3960);
  stone(3740, 4010, 3480);
  stone(4010, 4220, 3660);
  stone(4220, 4420, 3820);
  stone(4420, 4660, 3960);
  stone(4660, 4980, 3910);
  stone(4980, 5080, 3770);
  stone(5080, 6600, 3630);
  guard("guard", 2240, 3860, 105);
  guard("shield", 4100, 3660, 70);
  guard("flyer", 4890, 3550, 140);
  saw(4690, 3840, "x", 104);
  bp.lanterns.push({ x: 2010, y: 3610, hit: 0 }, { x: 4350, y: 3640, hit: 0 });
  bp.springs.push({ x: 4930, y: 3910, dir: "up", speed: 910, anim: 0 });
  bp.meat.push({ x: 1190, y: 3765 }, { x: 5040, y: 3736 });

  // Salt Vault. Cross the aqueduct or duck under it into Saber's cistern.
  stone(0, 1290, 2740, 3380);
  grate(1290, 2740, 220);
  stone(1510, 1750, 2740, 3260);
  stone(1750, 1940, 2810, 3200);
  stone(1940, 2490, 2900, 3400);
  stone(2490, 2740, 2780, 3460);
  stone(2740, 3470, 2940, 3380);
  stone(1910, 2460, 2500, 2630);
  guard("shield", 2250, 2500, 153);
  bp.retractSpikes.push({ x: 2320, y: 2900, w: 67, period: 2.8, warnDur: 0.6, activeDur: 0.8, phase: 0.3 });

  // The mess. A broken service bridge over the kitchen blades.
  grate(3470, 2940, 270);
  stone(3740, 4010, 2940, 3130);
  stone(4010, 4210, 2830, 3260);
  stone(4210, 4420, 2850, 3350);
  stone(4420, 4650, 3050, 3470);
  stone(4650, 4860, 2940, 3360);
  stone(4860, 5080, 2800, 3230);
  stone(4540, 4850, 2580, 2690);
  grate(5080, 2930, 230);
  stone(5310, 6600, 2930, 3210);
  saw(4520, 2980, "x", 89);
  guard("beast", 3920, 2940, 72);
  guard("flyer", 4560, 2490, 110);
  bp.lanterns.push({ x: 4450, y: 2770, hit: 0 });

  // Bone Yard. A sunken ossuary and a high rib bridge with two caches.
  stone(0, 1290, 1810, 2320);
  grate(1290, 1810, 220);
  stone(1510, 1810, 1810, 2280);
  stone(1810, 2010, 1950, 2200);
  stone(2010, 2220, 2070, 2230);
  stone(2220, 2530, 1880, 2240);
  stone(2530, 3470, 1950, 2430);
  stone(1560, 1860, 1490, 1600);
  stone(2150, 2460, 1580, 1680);
  bp.springs.push({ x: 2025, y: 2070, dir: "up", anim: 0, speed: 1190 });
  guard("beast", 1950, 1950, 50);
  bp.crystals.push({ x: 1990, y: 1490, cooldown: 1.6, timer: 0 });

  // The watch battlements step up around the open signal fire.
  grate(3470, 1950, 270);
  stone(3740, 4070, 1880, 2470);
  stone(4070, 4450, 1730, 2330);
  stone(4450, 4650, 1870, 2220);
  stone(4650, 4860, 1670, 2250);
  stone(4860, 5080, 1540, 2310);
  grate(5080, 1560, 230);
  stone(5310, 6600, 1560, 2510);
  stone(4140, 4430, 1410, 1520);
  guard("shield", 3930, 1880, 96);
  bp.retractSpikes.push({ x: 4720, y: 1670, w: 74, period: 2.6, warnDur: 0.55, activeDur: 0.9, phase: 0 });
  saw(4540, 1770, "y", 66);
  bp.crystals.push({ x: 4550, y: 1450, cooldown: 1.6, timer: 0 });

  // A narrow sea chimney above the last pump. The open mouth faces
  // the launch. Drop back through it to finish a rescue before leaving.
  stone(0, 1280, 450, 1390);
  stone(1280, 2500, 460, 1030);
  stone(2500, 2690, 460, 1350);
  grate(2690, 460, 250);
  stone(2940, 4060, 460, 1410);
  stone(3000, 4060, -300, 40);
  stone(4060, 5310, 260, 950);
  stone(5310, 6600, 100, 1140);
  return bp;
}

export function vessel(count: number) {
  return count >= 6 ? { x: 2660, y: 460 } : { x: dock.x, y: count >= 4 ? 1950 : count >= 2 ? 2940 : dock.y };
}
