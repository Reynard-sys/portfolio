import assert from "node:assert/strict";
import test from "node:test";
import { PHYSICS, Run } from "../src/app/play/escape/breakout/run";
import { COLS, ROWS, TILE, hazardPos, world, type Hazard, type Platform } from "../src/app/play/escape/breakout/world";

type Box = { x: number; y: number; w: number; h: number };
const hits = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const at = (p: { x: number; y: number }) => [p.x, p.y].join(",");
const rock = world.solids.filter(s => s.bedrock);
const blades = world.hazards.filter(h => h.type === "saw");
const targets = world.hazards.filter(h => ["ring", "orb", "watchSnail", "spring"].includes(h.type));
const beds = world.hazards.filter(h => ["spikes", "lava", "ice-pit", "abyss", "retract"].includes(h.type))
  .map(h => ({ ...h, w: h.w ?? 80 }));
function track(h: Hazard, r: number) {
  const x = h.x2 ?? h.x, y = h.y2 ?? h.y;
  return { x: Math.min(x, h.x) - r, y: Math.min(y, h.y) - r, w: Math.abs(x - h.x) + 2 * r, h: Math.abs(y - h.y) + 2 * r };
}
const danger = [
  ...beds, ...blades.map(h => track(h, h.r!)),
  ...world.hazards.filter(h => h.type === "boulder").map(h => ({ x: h.x - 28, y: h.y, w: 56, h: h.h })),
  ...world.hazards.filter(h => h.type === "icicle").map(h => ({ x: h.x - 30, y: h.y - 320, w: 60, h: 364 })),
];

function travel(p: Platform): Box {
  if (p.kind === "lift") return { x: p.x, y: world.metrics.liftTopY, w: p.w, h: p.h + p.y - world.metrics.liftTopY };
  const x = p.motionX, y = p.motion;
  return {
    x: x ? x.base - x.range : p.x, y: y ? y.base - y.range : p.y,
    w: p.w + 2 * (x?.range ?? 0), h: p.h + 2 * (y?.range ?? 0)
  };
}

// Trace both sides of the apex at 60 Hz, back-integrating the rise. The launch
// (spring, kick, ordinary jump) can differ, the 32 × 64 body and gravity don't.
function arc(gravity: number) {
  const path = [0];
  for (let i = 0, v = 0; i < 10; i++) {
    const dv = gravity * (v < PHYSICS.APEX_THRESHOLD ? PHYSICS.APEX_GRAV_MULT : 1) / 60;
    path.push(path[i] + (v + dv / 2) / 60);
    v += dv;
  }
  return path;
}
const terrain = [...rock, ...world.platforms.map(travel)];
const fall = arc(PHYSICS.FALL_GRAV);
const jump = [...arc(PHYSICS.RISE_GRAV).reverse(), ...fall.slice(1)];
function approach(x: number, y: number, solids: Box[], hazards: Box[]) {
  return [-1, 1, -0.5, 0.5, -0.25, 0.25].some(dir => jump.every((dy, i) => {
    const cx = x + dir * (jump.length - 1 - i) * PHYSICS.RUN_SPEED / 60, feet = y + dy - fall.at(-1)!;
    const body = (pad: number) => ({ x: cx - 16 - pad, y: feet - 64 - pad, w: 32 + 2 * pad, h: 64 + 2 * pad });
    return !solids.some(s => hits(body(24), s)) && !hazards.some(s => hits(body(32), s));
  }));
}

test("each deck has 96 headroom, a continuous 72 to land on and a clear jump in", () => {
  const misses: string[] = [];
  for (const p of world.platforms) {
    const area = travel(p);
    const near = (s: Box) => hits({ x: area.x - 172, y: area.y - 200, w: area.w + 344, h: area.h + 240 }, s);
    // Stone directly inside a deck is its foundation.
    const solids = [...rock.filter(s => s.y < p.y || !hits(p, s)), ...world.platforms.filter(q => q !== p).map(travel)].filter(near);
    const hazards = danger.filter(near);
    const n = Math.ceil(Math.max(area.w - p.w, area.h - p.h) / 4);
    for (let i = 0; i <= n; i++) {
      const u = i / (n || 1), x = area.x + u * (area.w - p.w), y = area.y + u * (area.h - p.h);
      let best = 0, width = 0, clear = false;
      for (let dx = 0; dx < p.w && !clear; dx++) {
        const foot = { x: x + dx, y: y - 96, w: 1, h: 96 };
        width = solids.some(s => hits(foot, s)) || hazards.some(s => hits(foot, s)) ? 0 : width + 1;
        best = Math.max(width, best);
        if (width >= 72) clear = approach(x + dx + 1 - 36, y, solids, hazards);
      }
      if (!clear) {
        misses.push(`${at(p)}: ${best < 72 ? best + " wide" : "arc"}`);
        break;
      }
    }
  }
  assert.deepEqual(misses, []);
});

test("launches have room on both sides and overhead through their full travel", () => {
  const misses: string[] = [];
  for (const h of targets) {
    const span = track(h, 0), ring = h.type === "ring", spring = h.type === "spring";
    const room = { x: span.x - 48, y: span.y - 110, w: span.w + 96, h: span.h + (spring ? 110 : 132) };
    const block = [...terrain, ...danger].find(s => hits(room, s));
    const apron = (h.w ?? 68) / 2 + 32 + 32;
    // A full pad plus a body and a 32px margin on either approach.
    if (spring && danger.some(s => hits({ x: h.x - apron, y: h.y - 96, w: 2 * apron, h: 128 }, s)))
      misses.push(`spring apron ${at(h)}`);
    // The ray can lock 80 above the torso. Even the low catch needs space over lava.
    if (ring && beds.some(b => b.type === "lava" && hits({ x: h.x - 16, y: h.y, w: 32, h: PHYSICS.CLAW_BAND_Y + 8 + 34 + 32 }, b)))
      misses.push(`low ring ${at(h)}`);
    if (block) misses.push(`${h.type} ${at(h)} crowds ${at(block)}`);
    for (const other of targets) if (other !== h && hits(room, track(other, 22))) misses.push(`${at(h)} over ${at(other)}`);
    const near = (s: Box) => hits({ x: span.x - 172, y: span.y - 240, w: span.w + 344, h: span.h + 320 }, s);
    const solids = terrain.filter(s => near(s) && !(spring && s.y === h.y));
    const hazards = danger.filter(near);
    const n = Math.ceil(Math.max(span.w, span.h) / 4);
    for (let i = 0; i <= n; i++) {
      const u = i / (n || 1), x = h.x + ((h.x2 ?? h.x) - h.x) * u, y = h.y + ((h.y2 ?? h.y) - h.y) * u;
      if (approach(x, y + (ring ? 34 : spring ? 0 : -22), solids, hazards)) continue;
      misses.push(`${h.type} ${at(h)}: arc at ${x},${y}`);
      break;
    }
  }
  assert.deepEqual(misses, []);
});

test("the entire blade clears its housing, the floor and other traps", () => {
  const misses: string[] = [];
  for (const h of blades) {
    const s = [...terrain, ...beds].find(s => hits(track(h, h.r!), s));
    if (s) misses.push(`${at(h)} into ${at(s)}`);
  }
  assert.deepEqual(misses, []);
});

test("exposed climbs leave a 64px lane and 42 consecutive ticks to pass each blade", () => {
  const misses = new Set<string>();
  const grid = world.grid.solid;
  const fixed = [...terrain, ...beds];
  for (const side of [-1, 1]) for (let c = 1; c < COLS - 1; c++) {
    const x = (side > 0 ? c + 1 : c) * TILE;
    let start = 0;
    for (let row = 0; row < ROWS; row++) {
      const j = row * COLS + c;
      if (grid[j] && !grid[j + side]) continue;
      const end = row * TILE;
      if (end - start >= 64) {
        const face = { x: side > 0 ? x : x - 64, y: start, w: 64, h: end - start };
        // Flush ledges terminate a climb. Wall thorns mark a face with no grip.
        for (const s of fixed) {
          if (!hits(face, s)) continue;
          const gap = side > 0 ? s.x - x : x - s.x - s.w;
          if (gap > 0) misses.add(`wall ${x},${start}: ${gap} to ${at(s)}`);
        }
        for (const h of blades) {
          if (!hits(face, track(h, h.r!))) continue;
          const cycle = Math.round(h.period! * 60);
          for (let y = start; y + 64 <= end; y += 4) {
            const lane = { ...face, y, h: 64 };
            if (!hits(lane, track(h, h.r!))) continue;
            let free = 0;
            for (let f = 0; f < cycle + 42 && free < 42; f++) {
              const p = hazardPos(h, f / 60), r = h.r!;
              free = hits(lane, { x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 }) ? 0 : free + 1;
            }
            if (free < 42) misses.add(`wall ${x}: saw ${at(h)}`);
          }
        }
      }
      start = (row + 1) * TILE;
    }
  }
  assert.deepEqual([...misses], []);
});

for (const id of ["forgotten", "riot"]) test(`${id}: both perches are reachable from the arena floor`, () => {
  const a = world.arenaById[id], floor = a.y + a.h;
  const platforms = world.platforms.filter(p => p.x >= a.x && p.x + p.w <= a.x + a.w && p.y > a.y && p.y < floor);
  assert.equal(platforms.length, 2);
  if (id === "riot") {
    assert.equal(a.waves.flat().length, 16);
    // A survivor joins the next wave. Four on screen unlocks a third attack slot.
    assert.ok(a.waves.every(pack => pack.length <= 2));
  }
  for (const p of platforms) {
    const g = new Run();
    g.mark("Climb", "Dash", "Double");
    const dir = p.x < a.x + a.w / 2 ? -1 : 1;
    g.teleport(dir < 0 ? p.x + p.w + 64 : p.x - 64, floor);
    g.enemies = [];
    g.startArena(a);
    for (let i = 0; i < 90; i++) {
      const jump = i === 1 || (g.double && !g.onGround && g.vy > 0 && g.y > p.y - 16);
      const over = g.y < p.y && dir * (p.x + p.w / 2 - g.x) > 14;
      g.step({ dir: over ? dir : 0, jump, jumpHeld: true, hit: false, cast: false });
      if (i > 1 && g.onGround) break;
    }
    assert.equal(g.on?.x, p.x, `${at(p)}: landed at ${at(g)}`);
    assert.equal(g.activeArena?.id, id);
    assert.ok(world.supports.some(s => s.x >= p.x && s.x <= p.x + p.w && Math.abs((s.kind === "chain" ? s.y2 : s.y1) - p.y) <= p.h));
  }
});

test("the Watch and Ascent slabs have wall brackets and the loft joins the vault", () => {
  for (const [x, y] of [[2435, 1760], [10105, 1220]]) {
    const p = world.platforms.find(p => p.y === y && x > p.x && x < p.x + p.w)!;
    assert.ok(world.supports.some(s => s.kind === "bracket" && s.y1 === p.y && (s.x === p.x || s.x === p.x + p.w)));
  }
  for (let y = 6100; y <= 6340; y += TILE) assert.ok(rock.some(s => hits({ x: 3180, y, w: 1, h: 1 }, s)));
});
