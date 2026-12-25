import assert from "node:assert/strict";
import { test } from "node:test";
import { Run } from "../src/app/play/escape/breakout/run";
import { flies, flipState, hazardPos, retractState, world, zoneAt } from "../src/app/play/escape/breakout/world";

// Every long run, played along its intended line by a hand that is never frame-perfect.
type Step = ["ring", number, number?] | ["pogo", number, number?] | ["land", number, number, number] | ["chimney", number, number, number] | ["rise", number, number] | ["thermal", number, number] | ["soar", number, number, number];
type Route = { name: string; from: [number, number]; flags: string[]; steps: Step[]; hurry?: boolean; least?: number; anytime?: boolean; foes?: boolean };

const L2 = ["Key", "Dash", "clear:alpha"];
const L4 = [...L2, "Climb", "Stretch", "Dive"];
const L6 = [...L4, "Double", "Burst"];

const L8 = [...L6, "Soar", "Flame"];
const RIOT = [...L8, "clear:riot"];

// `anytime` starts the attempt at a random point of the ferries, thorns and hinges.
const routes: Route[] = [
  { name: "Watch 1 · thorns, one orb", from: [2100, 1720], flags: ["Rubber"], anytime: true, steps: [["land", 2460, 2550, 1760], ["pogo", 2715], ["land", 2900, 3070, 1800]] },
  { name: "Watch 2 · ferry, two orbs", from: [2980, 1800], flags: ["Rubber"], anytime: true, steps: [["land", 3200, 3360, 1820], ["pogo", 3520], ["pogo", 3745], ["land", 3850, 3925, 1920]] },
  { name: "Watch 3 · the high shelf", from: [2980, 1800], flags: ["Rubber"], anytime: true, steps: [["land", 3200, 3360, 1820], ["pogo", 3520], ["pogo", 3745], ["land", 3910, 4050, 1690]] },
  { name: "Aviary 1 · two rising wings", from: [3700, 3760], flags: L2, anytime: true, steps: [["pogo", 3330], ["pogo", 3090], ["land", 2560, 2900, 3920]] },
  { name: "Aviary 2 · three wings home", from: [2960, 4260], flags: [...L2, "Climb"], anytime: true, steps: [["pogo", 3290], ["pogo", 3530], ["pogo", 3770], ["land", 3850, 4000, 4400]] },
  { name: "Aviary 3 · hidden meat", from: [2500, 3920], flags: [...L2, "Climb"], anytime: true, steps: [["pogo", 2300], ["land", 2040, 2235, 3665]] },
  { name: "Kennels: the first wing you need", from: [6340, 2920], flags: L2, steps: [["pogo", 5985], ["land", 5640, 5760, 2920]] },
  { name: "Bridge: two bounces", from: [3800, 5380], flags: [...L2, "Climb"], steps: [["pogo", 3480], ["pogo", 3240], ["land", 2760, 3050, 5380]] },
  { name: "Bridge: three bounces to the rail", from: [2900, 5380], flags: [...L2, "Climb"], steps: [["pogo", 2560], ["pogo", 2320], ["pogo", 2080], ["land", 1520, 1940, 5380]] },
  { name: "Foundry I", from: [3800, 9960], flags: L4, steps: [["ring", 4200], ["ring", 4620], ["land", 4760, 4960, 9960]] },
  { name: "Foundry II", from: [4860, 9960], flags: L4, steps: [["pogo", 5160], ["pogo", 5400], ["pogo", 5640], ["land", 5860, 6060, 9960]] },
  { name: "Foundry III", from: [5960, 9960], flags: L4, steps: [["ring", 6290], ["pogo", 6500], ["pogo", 6720], ["land", 6860, 7080, 9960]] },
  { name: "Searing 1 · out to the shelf", from: [2100, 9960], flags: L4, steps: [["pogo", 1800], ["ring", 1560, 9750], ["thermal", 1360, 9660], ["land", 1100, 1250, 9700]] },
  { name: "Searing 2 · home", from: [1180, 9700], flags: L4, steps: [["ring", 1560, 9750], ["pogo", 1800], ["land", 2010, 2200, 9960]] },
  { name: "Snow 1 · two beats down", from: [1860, 13080], flags: L4, anytime: true, steps: [["land", 1400, 1570, 13170], ["land", 1150, 1320, 13270], ["land", 860, 1040, 13560]] },
  { name: "Snow 2 · the crossing", from: [950, 13560], flags: L4, anytime: true, steps: [["ring", 1390, 13430], ["pogo", 1590], ["land", 1750, 1940, 13780]] },
  { name: "Snow 3 · three beats down", from: [1840, 13780], flags: L4, anytime: true, steps: [["land", 1490, 1660, 13850], ["land", 1230, 1400, 13900], ["land", 970, 1140, 13950]] },
  { name: "Riot 1 · over the edge and west", from: [8700, 4440], flags: RIOT, anytime: true, steps: [["soar", 8860, 3834, -1], ["land", 8170, 8630, 3880], ["pogo", 7990], ["ring", 7690, 3805], ["land", 7210, 7670, 3880]] },
  { name: "Riot 2 · up through the torn door", from: [7500, 3880], flags: RIOT, anytime: true, steps: [["soar", 7480, 3254, 1], ["land", 7730, 8200, 3320]] },
  { name: "Riot 3 · three hinges", from: [8700, 3320], flags: RIOT, anytime: true, steps: [["soar", 8860, 2714, -1], ["land", 8250, 8620, 2760], ["land", 8082, 8240, 2760], ["land", 7921, 8079, 2760], ["land", 7760, 7918, 2760], ["land", 7220, 7750, 2760]] },
  { name: "Riot 4 · out to the threshold", from: [7500, 2760], flags: RIOT, anytime: true, steps: [["soar", 7480, 2144, 1], ["land", 7680, 8100, 2180]] },
  { name: "Prism II", from: [6240, 10760], flags: L6, steps: [["ring", 5900], ["pogo", 5690], ["ring", 5330], ["land", 4980, 5160, 10760]] },
  { name: "Prism III", from: [5080, 10760], flags: L6, steps: [["pogo", 4780], ["pogo", 4540], ["ring", 4190], ["land", 3760, 4040, 10760]] },
  { name: "Deepest Cells", from: [3800, 17000], flags: L6, steps: [["ring", 4280], ["pogo", 4485], ["ring", 4840], ["land", 5020, 5268, 17000]] },
  { name: "Switchback 2 · wing ladder", from: [8460, 15240], flags: L8, steps: [["pogo", 8080, 15140], ["pogo", 7870, 15050], ["pogo", 8070, 14960], ["pogo", 7860, 14870], ["land", 7560, 7700, 14740], ["land", 7220, 7500, 14500]] },
  { name: "Switchback 3 · relay", from: [7580, 13880], flags: L8, steps: [["ring", 8010, 13780], ["land", 8110, 8430, 13660], ["pogo", 8070, 13540], ["pogo", 8270, 13440], ["land", 8440, 8760, 13260]] },
  { name: "Switchback 4 · past the laser", from: [8010, 12720], flags: L8, steps: [["pogo", 7760, 12620], ["pogo", 7630, 12530], ["land", 7400, 7500, 12360]] },
  { name: "Switchback 5 · rail and locks", from: [7480, 11840], flags: L8, steps: [["ring", 8090, 11700], ["pogo", 8280, 11690], ["pogo", 8080, 11600], ["ring", 8370, 11480], ["land", 8420, 8740, 11340]] },
  { name: "Switchback 6 · one breath", from: [8460, 10780], flags: L8, steps: [["ring", 8030, 10640], ["pogo", 7840, 10640], ["pogo", 8040, 10550], ["pogo", 7840, 10460], ["ring", 7560, 10340], ["land", 7220, 7520, 10240]] },
  { name: "Throat 1 · first rib", from: [10240, 4920], flags: L8, steps: [["ring", 9880, 4780], ["pogo", 9690, 4775], ["land", 9400, 9570, 4600]] },
  { name: "Throat 2 · ribs", from: [9480, 4600], flags: L8, steps: [["pogo", 9770, 4500], ["pogo", 9970, 4410], ["pogo", 9770, 4320], ["pogo", 9970, 4230], ["land", 10120, 10320, 4100]] },
  { name: "Throat 3 · teeth", from: [10230, 4100], flags: L8, steps: [["chimney", 10080, 10320, 3500], ["land", 9880, 10080, 3520]] },
  { name: "Throat 4 · the turn", from: [9990, 3520], flags: L8, steps: [["ring", 9640, 3390], ["pogo", 9480, 3400], ["pogo", 9670, 3310], ["land", 9400, 9560, 3080]] },
  { name: "Throat 5 · gullet", from: [9680, 2860], flags: L8, steps: [["ring", 9990, 2680], ["pogo", 10190, 2700], ["pogo", 10010, 2595], ["land", 9780, 9950, 2470]] },
  { name: "Throat 6 · out", from: [9870, 2470], flags: L8, steps: [["rise", 10050, 2190], ["land", 9800, 9960, 2200]] },
  { name: "Spire · out", from: [7700, 1185], flags: L8, steps: [["ring", 7890, 1060], ["pogo", 8090, 1090], ["pogo", 8320, 1070], ["pogo", 8540, 1070], ["land", 8740, 8940, 1140], ["land", 9040, 9210, 1040]] },
  { name: "Spire · home", from: [9120, 1040], flags: L8, steps: [["ring", 8780, 920], ["pogo", 8580, 930], ["pogo", 8350, 930], ["ring", 8050, 895], ["land", 7520, 7840, 960]] },
  { name: "Void lake", from: [9850, 1720], flags: [...L6, "Soar", "Flame"], hurry: true, steps: [["ring", 9430], ["pogo", 9230], ["pogo", 8985], ["ring", 8620], ["pogo", 8415], ["land", 8040, 8260, 1530]] },
];

/** Play one attempt. `slop` is the most a press can be late, in ticks, and an aim can be off, in tenths of a body. */
function play(route: Route, seed: number, slop: number, watch?: (g: Run) => void) {
  // Foes roll dice too: the same seed must always meet the same foes
  const dice = Math.random;
  let roll = seed;
  if (route.foes) Math.random = () => ((roll = (Math.imul(roll, 1664525) + 1013904223) >>> 0) / 4294967296);
  try {
    return attempt(route, seed, slop, watch);
  } finally {
    Math.random = dice;
  }
}

function attempt(route: Route, seed: number, slop: number, watch?: (g: Run) => void) {
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const seed0 = Math.round(seed);
  const g = new Run();
  g.mark(...route.flags);
  if (route.anytime) g.time = (seed % 331) / 16;
  g.teleport(...route.from);
  if (!route.foes) g.enemies = [];
  const hp = g.hp;
  let i = 0;
  let lag = random() * slop;
  let miss = (random() - 0.5) * slop * 5;
  let pressed = false;
  let struck = 0;
  let still = 0;
  const steps = route.steps.map((s) => [...s]) as Step[];
  for (let tick = 0; tick < 900 + steps.length * 60; tick++) {
    const step = steps[i];
    // A ferry is aimed at where it is, not where it was built
    const deck = step[0] === "land" ? g.platforms.find((p) => (p.motionX || p.kind === "flip") && Math.abs(p.y - step[3]) < 3 && p.x + p.w > step[1] && p.x < step[2]) : undefined;
    if (deck && step[0] === "land") ((step[1] = deck.x), (step[2] = deck.x + deck.w));
    const solids = [...g.platforms.map((p) => [p.x, p.x + p.w, p.y]), ...world.solids.map((s) => [s.x, s.x + s.w, s.y])];
    const goal = step[0] === "land" ? (step[1] + step[2]) / 2 : step[1];
    const way = Math.sign(goal - g.x);
    let dir = Math.abs(goal + miss - g.x) < 12 ? 0 : Math.sign(goal + miss - g.x);
    let jump = false, hit = false, claw = false;
    if (g.onGround) {
      struck = 0;
      still = Math.abs(g.vx) < 5 ? still + 1 : 0;
      if (step[0] === "land" && g.x > step[1] - 14 && g.x < step[2] + 14 && Math.abs(g.y - step[3]) < 3) {
        if (i === steps.length - 1) return g.hp === hp ? "clean" : "hurt";
        i++;
        continue;
      }
      dir = way;
      // Jump where the stone runs out, a little early or late
      const ahead = g.x + way * (30 + lag * 4);
      jump = !solids.some(([a, b, y]) => Math.abs(y - g.y) < 30 && ahead > a && ahead < b) || still > 8;
      // Wait for a ferry to come close, a hinge to settle and thorns to drop
      if (jump && deck) {
        const off = Math.max(deck.x - g.x, g.x - deck.x - deck.w);
        const shut = deck.kind === "flip" && (flipState(deck, g.time + 0.25) !== "solid" || flipState(deck, g.time + 0.95) === "gone");
        if (off > 235 || shut) ((jump = false), (dir = 0), (still = 0));
      }
      const thorn = world.hazards.find((h) => h.type === "retract" && Math.abs(h.y + 26 - g.y) < 8 && (way > 0 ? h.x > g.x && h.x - g.x < 60 : h.x + h.w! < g.x && g.x - h.x - h.w! < 60));
      if (thorn && [0, 0.15, 0.3, 0.45].some((d) => retractState(thorn, g.time + d) === "up")) ((jump = false), (dir = 0), (still = 0));
      // A ledge overhead is reached by jumping from beside it
      if (step[0] === "land" && step[3] < g.y - 60 && !jump) jump = Math.abs(goal - g.x) < (step[2] - step[1]) / 2 + 60;
    } else if (step[0] === "chimney") {
      // One wall all the way: wait for the blade to leave it, then kick past
      dir = 1;
      if (g.wallDir === 1 && g.vy > -260) {
        const near = (ahead: number) =>
          world.hazards.some((h) => h.type === "saw" && Math.abs(h.x - g.x) < 300 && h.y < g.y + 10 && h.y > g.y - 230 && hazardPos(h, g.time + ahead).x > 10165);
        if (!near(0.05) && !near(0.4) && lag-- <= 0) ((jump = true), (lag = random() * slop));
      }
      if (g.y < step[3]) i++;
    } else if (step[0] === "rise") {
      if (g.vy > -60 && g.double && lag-- <= 0) ((jump = true), (lag = random() * slop));
      if (g.y < step[2]) i++;
    } else if (step[0] === "thermal") {
      dir = Math.abs(step[1] - g.x) < 14 ? 0 : Math.sign(step[1] - g.x);
      if (g.y < step[2]) i++;
    } else if (step[0] === "soar") {
      dir = 0;
      if (g.y <= step[2] + 60 - lag * 4 && !g.claw && g.vy < -300) ((claw = true), (dir = step[3]));
      if (g.claw) pressed = true;
      else if (pressed) (i++, (struck = g.streak), (pressed = false));
    } else if (step[0] === "land") {
      // Rise beside the lip, spend the second jump at the peak, then lean over it
      const under = g.y > step[3] - 4 && g.x > step[1] - 22 && g.x < step[2] + 22;
      if (under && g.x > step[1] && g.x < step[2]) dir = g.x - step[1] < step[2] - g.x ? -1 : 1;
      if (g.vy > 0 && g.double && g.y > step[3] - 30 && lag-- <= 0) jump = true;
    } else if (step[0] === "ring") {
      const seen = g.clawTarget && Math.abs(g.clawTarget.x - goal) < 6 && (!step[2] || Math.abs(g.clawTarget.y - step[2]) < 60) && g.vy > -300;
      if (seen && !g.claw && lag-- <= 0) claw = true;
      if (g.claw) pressed = true;
      else if (pressed) (i++, (struck = g.streak), (pressed = false), (lag = random() * slop), (miss = (random() - 0.5) * slop * 5));
    } else if (step[0] === "pogo") {
      const h = world.hazards.find((z) => z.x <= goal + 75 && (!step[2] || Math.abs(z.y - step[2]) < 24) && (z.x2 ?? z.x) >= goal - 75 && Math.abs(z.y - g.y) < 260 && ["wingmould", "saw", "orb"].includes(z.type));
      if (!h) return `lost step ${i} at ${Math.round(g.x)}, ${Math.round(g.y)}`;
      const at = hazardPos(h, g.time);
      const off = at.x + miss - g.x;
      dir = Math.abs(off) < 12 ? 0 : Math.sign(off);
      if (g.vy > 0 && Math.abs(at.x - g.x) < 60 && at.y - g.y < 92 && lag-- <= 0) hit = true;
      if (g.streak > struck) (i++, (struck = g.streak), (lag = random() * slop), (miss = (random() - 0.5) * slop * 5));
    }
    let lift = false;
    if (step[0] === "soar" && !g.claw && !pressed) {
      if (g.onGround) {
        jump = false;
        dir = Math.abs(step[1] - g.x) < 14 ? 0 : Math.sign(step[1] - g.x);
        lift = !dir;
      } else lift = !claw;
    }
    const [wx, wy] = [Math.round(g.x), Math.round(g.y)];
    g.step({ dir, aim: lift ? -1 : hit ? 1 : 0, clawHeld: lift, jump, jumpHeld: true, hit, claw, cast: false, dash: false } as never);
    watch?.(g);
    if (process.env.TRACE && route.name.includes(process.env.TRACE) && seed0 === +(process.env.SEED ?? 3) && tick % 4 === 0) console.log(tick, i, Math.round(g.x), Math.round(g.y), Math.round(g.vy), hit, g.streak, g.on?.kind ?? "");
    if (g.hp < hp) return `hurt at step ${i} near ${wx}, ${wy}`;
  }
  return `stuck at step ${i} x ${Math.round(g.x)} y ${Math.round(g.y)}`;
}

// The finales again, end to end with the hazard live. No beat gets a fresh start.
const whole = (name: string, match: string, extra: Step[] = []): Route => {
  const parts = routes.filter((r) => r.name.startsWith(match));
  return { name, from: parts[0].from, flags: L8, steps: [...parts.flatMap((p) => p.steps), ...extra], least: 30 };
};
const throat = whole("The whole Throat, in one climb", "Throat");
throat.steps.splice(throat.steps.findIndex((s) => s[0] === "land" && s[3] === 3080) + 1, 0, ["land", 9640, 9760, 2860]);
routes.push(throat);

// The same lines with their wings awake. Harder, never a wall.
for (const name of ["Watch 2", "Foundry II", "Snow 2", "Prism III", "Deepest Cells"]) {
  const route = routes.find((r) => r.name.split(" ·")[0] === name)!;
  routes.push({ ...route, name: `${route.name}, with company`, foes: true, least: 30 });
}

for (const route of routes) {
  test(`${route.name} holds up to an imperfect hand`, () => {
    const results = Array.from({ length: 60 }, (_, n) => play(route, n * 7919 + 3, 5));
    const clean = results.filter((r) => r === "clean").length;
    const why = [...new Set(results.filter((r) => r !== "clean"))].slice(0, 4).join(" · ") + (process.env.ALL ? results.map((r, n) => (r === "clean" ? "" : `${n * 7919 + 3}: ${r}`)).filter(Boolean).join(" | ") : "");
    if (process.env.RUNS) console.log(`${route.name}: ${clean}/60 ${why}`);
    assert.ok(clean >= (route.least ?? 36), `${clean} of 60 clean. ${why}`);
  });
}

test("every standing prop has rock under both feet, and every hanging one has a ceiling", () => {
  const rock = (x: number, y: number) => world.solids.some((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);
  const footed = ["portalArch", "gothicPillar", "brazier", "crystalSpire", "harborLamp"];
  const standing = world.landmarks.filter((l) => footed.includes(l.kind));
  assert.ok(standing.length > 20);
  for (const l of standing)
    for (const x of [l.x + 2, l.x + l.w / 2, l.x + l.w - 2]) {
      assert.ok(rock(x, l.y + l.h + 8), `${l.kind} at ${l.x}, ${l.y + l.h} hangs over a drop at ${x}`);
      assert.ok(!rock(x, l.y + l.h - 16), `${l.kind} at ${l.x}, ${l.y + l.h} is buried at ${x}`);
    }
  for (const l of world.landmarks.filter((l) => l.chainH))
    assert.ok(rock(l.x + l.w / 2, l.y - l.chainH! - 2), `${l.kind} at ${l.x}, ${l.y} hangs from nothing`);
});

test("the ore rail home from the foundry never claims to be a later level", () => {
  for (let x = 3740; x <= 7060; x += 40) {
    const zone = zoneAt(x, 9380).id;
    assert.ok(zone === "forge" || zone === "magma", `${x} reads as ${zone}`);
  }
});

test("every soar beam delivers you to its own ledge and never far past it", () => {
  const beams = world.hazards.filter((h) => h.type === "soar");
  assert.ok(beams.length >= 6);
  const reached = new Set();
  for (const beam of beams) {
    assert.ok(beam.top !== undefined, `the beam at ${beam.x}, ${beam.y} serves no ledge`);
    for (const lean of [-1, 1]) {
      const g = new Run();
      g.mark("Dash", "Climb", "Double", "Stretch", "Soar", "Flame", "clear:duo", "clear:lift", "clear:clash");
      g.teleport(beam.x, beam.y);
      let peak = beam.y;
      let landed = false;
      let gone = false;
      for (let t = 0; t < 200 && !landed; t++) {
        g.enemies = [];
        gone ||= g.soar > 0;
        g.step({ dir: g.soar || !gone ? 0 : lean, aim: gone ? 0 : -1, jump: t === 2, jumpHeld: true, hit: false, cast: false });
        peak = Math.min(peak, g.y);
        landed = t > 10 && g.onGround && Math.abs(g.y - beam.top!) < 30;
      }
      const over = beam.top! - peak;
      assert.ok(over > 60 && over < 150, `the beam at ${beam.x}, ${beam.y} peaks ${Math.round(over)}px over its ledge`);
      if (landed) reached.add(beam);
    }
    if (process.env.RUNS) console.log(beam.x, beam.y, "->", beam.top, reached.has(beam));
  }
  assert.deepEqual(beams.filter((b) => !reached.has(b)).map((b) => [b.x, b.y]), []);
});

const rockAt = (x: number, y: number) => world.grid.solid[Math.floor(y / 40) * 260 + Math.floor(x / 40)] === 1;

test("every prisoner's keeper stands on rock for its whole round, clear of benches and springs", () => {
  assert.ok(world.enemies.length >= 50);
  for (const e of new Run().enemies) {
    const name = `${e.kind} at ${e.x}, ${e.y}`;
    assert.ok(!rockAt(e.x, e.y - 30), `${name} stands in a wall`);
    if (!flies(e.kind)) for (let x = e.lo; x <= e.hi; x += 10) assert.ok(rockAt(x, e.y + 5) && !rockAt(x, e.y - 20), `${name} runs out of floor at ${x}`);
    for (const { item } of world.cells) assert.ok(Math.hypot(item.x - e.x, item.y - e.y) >= 200, `${name} crowds ${item.id}`);
    for (const h of world.hazards) if (h.type === "spring") assert.ok(Math.hypot(h.x - e.x, h.y - e.y) >= 200, `${name} crowds a spring`);
  }
});

test("the sealed fights cannot be walked, climbed, clawed or soared out of, and each opens when it is won", () => {
  for (const a of world.arenas.filter((a) => !["lift", "gates"].includes(a.id))) {
    for (let seed = 1; seed <= 6; seed++) {
      let r = seed * 7919;
      const roll = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      const g = new Run();
      g.mark("Dash", "Climb", "Double", "Stretch", "Burst", "Soar", "Flame");
      g.teleport(a.triggerX, a.y + a.h);
      g.step({ dir: 0, jump: false, hit: false, cast: false });
      assert.equal(g.activeArena?.id, a.id);
      let dir = 1;
      let up = 0;
      for (let i = 0; i < 900; i++) {
        g.hp = 6;
        g.invuln = 9;
        if (roll() < 0.02) dir = -dir;
        if (roll() < 0.01) up = 70;
        const soar = up-- > 0;
        g.step({ dir: soar && g.onGround ? 0 : dir, aim: soar ? -1 : 0, clawHeld: soar, claw: !soar && roll() < 0.03, jump: !soar && roll() < 0.12, jumpHeld: true, hit: false, cast: false, dash: roll() < 0.03 });
        assert.ok(g.x > a.x - 80 && g.x < a.x + a.w + 80 && g.y > a.y - 70 && g.y < a.y + a.h + 60, `${a.id} leaks at ${Math.round(g.x)}, ${Math.round(g.y)}`);
      }
      for (let i = 0; i < 4000 && g.activeArena; i++) {
        g.hp = 6;
        for (const e of g.enemies) if (e.arenaId) e.hp = 0;
        g.enemies = g.enemies.filter((e) => !e.arenaId);
        g.step({ dir: 0, jump: false, hit: false, cast: false });
      }
      assert.ok(g.has("clear:" + a.id) && !g.activeArena, `${a.id} never opens`);
    }
  }
});

test("the Crossing asks for the dash it just gave you, and forgives a late one", () => {
  for (const [dash, crosses] of [[-1, false], [4, true], [8, true], [12, true]] as const)
    for (let x = 6330; x <= 6410; x += 8) {
      const g = new Run();
      g.mark("Key", "Dash", "clear:alpha");
      g.enemies = [];
      g.teleport(6260, 1520);
      let leapt = -1;
      for (let i = 0; i < 140 && !(g.x > 6650 && g.onGround); i++) {
        const jump = leapt < 0 && g.x >= x;
        if (jump) leapt = i;
        g.step({ dir: 1, jump, jumpHeld: true, hit: false, cast: false, dash: leapt >= 0 && i === leapt + dash });
      }
      assert.equal(g.hp === 6 && g.x > 6640, crosses, `leap at ${x}, dash ${dash} ticks later`);
    }
});
