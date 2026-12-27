import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ABYSS_FLOOR, HALFWAY, chaseTrail, trailAt, trailOf } from "../src/app/play/escape/breakout/escapes";
import { Run, type Controls } from "../src/app/play/escape/breakout/run";
import { world } from "../src/app/play/escape/breakout/world";

// Each escape was played to its end, button by button, by a hand a few frames late. Played back
// they prove the way is still open. Move a trap or change a speed and the line may break: record it again.
type Take = { flags: string[]; from: [number, number]; box: number[]; kinds: Partial<Controls>[]; runs: number[] };
const takes = JSON.parse(readFileSync(new URL("./fixtures/escape-escapes.json", import.meta.url), "utf8")) as Record<string, Take>;

const still: Controls = { dir: 0, jump: false, hit: false, cast: false };

function replay(take: Take, watch?: (g: Run) => void) {
  const dice = Math.random;
  let roll = 777;
  Math.random = () => ((roll = (Math.imul(roll, 1664525) + 1013904223) >>> 0) / 4294967296);
  try {
    const g = new Run();
    g.mark(...take.flags);
    g.teleport(...take.from);
    g.hp = 6;
    g.invuln = 0;
    const [x0, y0, x1, y1] = take.box;
    const inside = (e: { x: number; y: number }) => e.x > x0 && e.x < x1 && e.y > y0 && e.y < y1;
    g.platforms = g.platforms.filter(inside);
    g.enemies = g.enemies.filter(inside);
    let ticks = 0;
    for (let i = 0; i < take.runs.length; i += 2)
      for (let n = 0; n < take.runs[i + 1]; n++) {
        g.step({ ...still, ...take.kinds[take.runs[i]] });
        ticks++;
        watch?.(g);
      }
    return { g, seconds: ticks / 60 };
  } finally {
    Math.random = dice;
  }
}

const ends: [string, string, number, number, (g: Run) => boolean][] = [
  // [take, name, least seconds, most seconds, got out]
  ["chase", "the Sphinx chase", 38, 60, (g) => g.y > 5900 && g.x < 1400],
  ["shaft", "the poison shaft", 45, 75, (g) => g.y < 9260],
  ["descent", "the drop into the Abyss", 8, 28, (g) => g.abyssActive],
  ["throat", "the Throat", 70, 105, (g) => g.y <= 2202],
  ["ascent", "the last ascent", 14, 30, (g) => g.has("escaped:abyss")],
];
for (const [id, name, least, most, out] of ends)
  test(`${name} can be won on six hearts, and takes its time`, () => {
    let chased = false;
    const { g, seconds } = replay(takes[id], (r) => (chased ||= r.sphinxActive || r.venomActive || r.abyssActive));
    assert.ok(out(g), `ended at ${Math.round(g.x)}, ${Math.round(g.y)}`);
    assert.ok(g.hp >= 1 && g.panel === "play");
    assert.ok(chased, "something was behind you");
    assert.ok(seconds >= least && seconds <= most, `${seconds.toFixed(1)} s`);
  });

test("from the pit to daylight takes at least a minute and a half", () => {
  const length = (id: string) => takes[id].runs.reduce((sum, n, i) => sum + (i % 2 ? n : 0), 0) / 60;
  assert.ok(length("throat") + length("ascent") >= 90);
});

test("the well under the Throat is climbed, not ridden: two jumps, wall kicks, bounces and the line", () => {
  assert.ok(!world.platforms.some((p) => p.id === "raft"));
  const used = { double: 0, kick: 0, pogo: 0, line: 0 };
  let was = { vy: 0, double: true, line: false, pogo: false, wall: 0 }, ticks = 0;
  replay(takes.throat, (g) => {
    if (g.y > HALFWAY) {
      ticks++;
      if (g.vy < was.vy - 300) {
        if (g.pogoed && !was.pogo) used.pogo++;
        else if (was.double && !g.double) used.double++;
        else if (!g.onGround && was.wall) used.kick++;
      }
      if (g.claw && !was.line) used.line++;
    }
    was = { vy: g.vy, double: g.double, line: !!g.claw, pogo: g.pogoed, wall: g.wallDir };
  });
  for (const [move, times] of Object.entries(used)) assert.ok(times >= 4, `${move} was only used ${times} times`);
  assert.ok(ticks / 60 > 26, `the well took ${(ticks / 60).toFixed(1)} s`);
});

test("no lasers or fire jets are left anywhere in the prison", () => {
  assert.deepEqual(world.hazards.filter((h) => ["laser", "vent"].includes(h.type as string)), []);
});

test("a checkpoint beside thorns gives a safe moment once he moves, and only that", () => {
  const thorn = world.hazards.find((h) => h.type === "spikes" && h.dir === "left" && h.x === 10294 && h.y === 13180)!;
  const g = new Run();
  g.mark("Dash", "Climb", "Double", "Stretch", "Soar", "Flame");
  g.teleport(10260, 13640);
  g.enemies = [];
  g.hp = 6;
  const into = () => Object.assign(g, { x: thorn.x, y: thorn.y + 200, vx: 0, vy: 0 });
  g.recover();
  // Waiting does not use it up
  for (let i = 0; i < 180; i++) (g.abyssY = 14400), g.step(still);
  assert.equal(g.hp, 6);
  for (let i = 0; i < 40; i++) into(), (g.abyssY = 14400), g.step(still);
  assert.equal(g.hp, 6, "thorns bit him straight out of the checkpoint");
  for (let i = 0; i < 20 && g.hp === 6; i++) into(), (g.abyssY = 14400), g.step(still);
  assert.equal(g.hp, 5, "the safe moment has to end");
});

test("halfway up the Throat gives two hearts back, once", () => {
  const g = new Run();
  g.mark("Dash", "Climb", "Double", "Stretch", "Soar", "Flame");
  g.teleport(9950, ABYSS_FLOOR);
  for (let i = 0; i < 5; i++) g.step(still);
  assert.ok(g.abyssActive);
  const ledge = world.platforms.find((p) => p.y === HALFWAY && p.x === 9880)!;
  assert.ok(ledge, "there is a ledge to get your breath on");
  g.hp = 2;
  for (const hearts of [4, 4]) {
    Object.assign(g, { x: 9950, y: HALFWAY, vx: 0, vy: 0, abyssY: HALFWAY + 400 });
    for (let i = 0; i < 5; i++) (g.invuln = 1), g.step(still);
    assert.equal(g.hp, hearts);
  }
});

test("no sanctuary is left, and every escape has hidden checkpoints with room to stand", () => {
  assert.ok(!world.platforms.some((p) => (p.kind as string) === "rest" || (p.style as string) === "shrine"));
  for (const id of ["bridge", "shaft", "throat"]) {
    const zones = world.zones.filter((z) => z.id === id);
    const inside = world.checks.filter((c) => zones.some((z) => c.x >= z.x && c.x < z.x + z.w && c.y >= z.y && c.y <= z.y + z.h));
    assert.ok(inside.length >= 8, `${id} has ${inside.length}`);
  }
  const bites = world.hazards.filter((h) => h.type === "spikes");
  for (const c of world.checks) {
    const x = c.x + c.w / 2;
    const stone = [...world.solids.filter((s) => !s.breakBy), ...world.platforms].some((s) => Math.abs(s.y - c.y) < 3 && x >= s.x && x <= s.x + s.w);
    assert.ok(stone, `the checkpoint at ${c.x}, ${c.y} stands on nothing`);
    assert.ok(!bites.some((h) => x > h.x && x < h.x + (h.w ?? 0) && c.y > h.y - 20 && c.y - 40 < h.y), `the checkpoint at ${c.x}, ${c.y} is in thorns`);
  }
});

test("a fall costs one heart and returns you to the checkpoint. The last heart sends you to the snail", () => {
  const g = new Run();
  g.mark("Key", "Dash", "Climb", "clear:alpha");
  const check = world.checks.find((c) => c.y === 5000 && c.x > 1500 && c.x < 3600)!;
  g.teleport(check.x + check.w / 2, check.y);
  g.enemies = [];
  for (let i = 0; i < 4; i++) g.step(still);
  assert.equal(g.panel, "play", "no banner, no pause");
  const hp = g.hp;
  g.invuln = 0;
  g.damage(1, false, true);
  assert.equal(g.hp, hp - 1);
  assert.ok(Math.abs(g.x - (check.x + check.w / 2)) <= check.w / 2 && Math.abs(g.y - check.y) < 3, `back at ${Math.round(g.x)}, ${Math.round(g.y)}`);

  const snail = world.cells.find((c) => c.item.id !== "dock")!;
  g.cell = snail.item.id;
  g.hp = 1;
  g.invuln = 0;
  g.damage(1, false, true);
  for (let i = 0; i < 400 && (g.dying || g.hp < 1); i++) g.step(still);
  if (g.hp < 1) g.respawn();
  assert.ok(Math.hypot(snail.item.x - g.x, snail.item.y - g.y) < 90, `woke at ${Math.round(g.x)}, ${Math.round(g.y)}, not at the snail`);
  assert.ok(g.hp > 1);
});

test("the Sphinx keeps to the tunnels: every point of its trail is open air over rock", () => {
  const solid = (x: number, y: number) => world.grid.solid[Math.floor(y / 40) * 260 + Math.floor(x / 40)] === 1;
  assert.ok(chaseTrail.length > 6);
  const end = trailOf(1200, 5760);
  for (let s = 0; s < end; s += 60) {
    const at = trailAt(s);
    assert.ok(!solid(at.x, at.y - 60), `inside a wall at ${Math.round(at.x)}, ${Math.round(at.y)}`);
  }
});

// Flood the open air from one point, with some passages walled up, and say whether another is reached.
type Rect = [number, number, number, number];
function reaches(from: [number, number], to: [number, number], shut: Rect[] = [], open: Rect[] = []) {
  const T = 40, W = 260, H = world.grid.solid.length / W;
  const solid = Uint8Array.from(world.grid.solid);
  const paint = ([x, y, w, h]: Rect, v: number) => {
    for (let r = Math.floor(y / T); r < Math.ceil((y + h) / T); r++) for (let c = Math.floor(x / T); c < Math.ceil((x + w) / T); c++) solid[r * W + c] = v;
  };
  for (const s of world.solids) if (s.openWhen || s.breakBy) paint([s.x, s.y, s.w, s.h], 1);
  for (const r of open) paint(r, 0);
  for (const r of shut) paint(r, 1);
  const at = ([x, y]: [number, number]) => Math.floor(y / T) * W + Math.floor(x / T);
  const queue = [at(from)];
  assert.ok(!solid[queue[0]] && !solid[at(to)], "both ends stand in open air");
  solid[queue[0]] = 1;
  for (const i of queue) {
    if (i === at(to)) return true;
    for (const n of [i - W, i + W, i % W ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1])
      if (n >= 0 && n < W * H && !solid[n]) (solid[n] = 1), queue.push(n);
  }
  return false;
}

// [name, start, exit, every passage in order]. Leave one out of the walk and there must be no way through.
const winding: [string, [number, number], [number, number], Rect[]][] = [
  ["the Sphinx chase", [5500, 4980], [1180, 5900], [
    [3000, 4560, 40, 480], [600, 4280, 320, 40], [200, 4600, 320, 40], [3000, 5080, 40, 360], [5760, 4600, 280, 40], [6120, 5000, 320, 40], [3000, 5480, 40, 320],
  ]],
  ["the poison shaft", [7320, 16220], [7340, 9000], [
    [9200, 15560, 400, 40], [7200, 14920, 400, 40], [9240, 14200, 360, 40], [7200, 13400, 480, 40], [9320, 12680, 280, 40], [7200, 11920, 400, 40], [9160, 11040, 440, 40], [7200, 9600, 400, 40],
  ]],
  ["the Throat", [9900, 15780], [9870, 2180], [
    [9880, 15400, 120, 40], [10120, 14880, 200, 40], [9880, 14400, 240, 40], [9880, 13640, 320, 40], [10160, 13080, 160, 40], [9880, 12880, 240, 40], [10200, 12400, 120, 40], [9880, 12160, 160, 40], [9880, 11560, 120, 40], [10160, 11280, 160, 40], [10120, 9800, 200, 40], [9880, 9080, 440, 40], [9160, 8720, 320, 40], [10000, 8360, 320, 40], [9400, 7960, 200, 40],
    [10080, 7400, 240, 40], [9400, 6280, 320, 40], [10000, 5880, 320, 40], [9400, 5200, 280, 40], [9400, 4640, 340, 40], [10080, 3800, 240, 40], [9400, 3120, 320, 40], [9960, 2400, 360, 40],
  ]],
  ["the last ascent", [9850, 1700], [7680, 620], [[7280, 1320, 560, 40], [9720, 1000, 440, 40]]],
];
for (const [name, from, to, gates] of winding)
  test(`${name} has no shortcut: every passage must be taken`, () => {
    assert.ok(reaches(from, to), "the way is open");
    for (const gate of gates) assert.ok(!reaches(from, to, [gate]), `there is a way round ${gate[0]}, ${gate[1]}`);
  });

test("Silk Soar only launches from the golden beams during an escape", () => {
  for (const [x, y, soars] of [[7700, 11720, false], [9870, 7160, false], [7900, 1320, false], [5600, 17200, true]] as const) {
    const g = new Run();
    g.mark("Dash", "Climb", "Double", "Stretch", "Soar", "Flame");
    g.teleport(x, y);
    g.enemies = [];
    let flew = false;
    for (let i = 0; i < 90; i++) {
      g.step({ ...still, aim: -1, clawHeld: true });
      flew ||= g.soar > 0;
    }
    assert.equal(flew, soars, `at ${x}, ${y}`);
  }
});

test("the Vivre Card opens Blackbeard’s room and the chimney independently of the Cargo Lift", () => {
  const card = world.items.find((i) => i.id === "Flame")!;
  for (const route of ["locked", "skip", "fight"]) {
    const g = new Run();
    g.mark("Dash", "Climb", "Double", "Stretch", "Soar");
    g.teleport(card.x, card.y);
    g.enemies = [];
    if (route !== "locked") g.step({ ...still, use: true });

    for (let i = 0; i < 420 && !g.activeArena; i++) {
      g.step({ ...still, dir: 1 });
      assert.ok(g.onGround && !g.zone.escape && !g.venomActive);
      if (route === "skip" && g.onSoarBeacon) break;
    }
    assert.equal(g.cell, "cell6B");
    if (route === "locked") {
      assert.match(g.prompt, /Locked.*Vivre Card/);
      assert.ok(!g.activeArena);
    } else if (route === "skip") {
      for (let i = 0; i < 150 && !g.venomActive; i++)
        g.step({ ...still, aim: -1, jump: i === 0, jumpHeld: true });
      assert.ok(g.venomActive && !g.seen.has("clash"));
    } else {
      assert.equal(g.activeArena?.id, "clash");
      assert.equal(g.zone.floor, world.zoneById.ace.floor);
      assert.equal(g.wave, 1);
    }
  }
});

test("the Switchback is quiet once the lift is won", () => {
  const g = new Run();
  g.mark("Dash", "Climb", "Double", "Stretch", "Soar", "Flame", "clear:lift");
  g.teleport(7320, 11720 + 720);
  for (let i = 0; i < 10; i++) g.step(still);
  assert.equal(g.venomActive, false);
});

test("nobody meets the Sphinx without Wall Climb", () => {
  // Every other door and cracked wall in the prison stands open. The one that asks for Wall Climb does not
  const others = world.solids.filter((s) => (s.openWhen && !s.openWhen.includes("Climb")) || s.breakBy).map((s) => [s.x, s.y, s.w, s.h] as Rect);
  const hole: Rect = [1000, 5800, 360, 40]; // the way out of the chase, far below, is not a way in
  assert.ok(!reaches([240, 540], [5500, 4980], [hole], others));
  const door = world.solids.filter((s) => s.openWhen?.includes("Climb")).map((s) => [s.x, s.y, s.w, s.h] as Rect);
  assert.ok(reaches([240, 540], [5500, 4980], [hole], [...others, ...door]));
});

test("Wall Climb is learned in the roost, before anything gives chase", () => {
  for (const learned of [false, true]) {
    const g = new Run();
    g.mark("Key", "Dash", "clear:alpha", ...(learned ? ["Climb", "new:Climb"] : []));
    g.teleport(4980, 4640);
    g.enemies = [];
    let over = false;
    // Hold right and tap jump, as anybody would
    for (let i = 0; i < 900 && !over; i++) {
      g.step({ ...still, dir: 1, jump: i % 16 === 0, jumpHeld: i % 16 < 12 });
      over = g.x > 5440;
      assert.equal(g.sphinxActive, false);
    }
    assert.equal(over, learned);
    assert.equal(g.learning, undefined, "the reminder goes once he has kicked off a wall");
    assert.equal(g.hp, g.maxHP);
  }
});

test("the launch pad carries him over the thorns, running, sprinting or tapping jump", () => {
  for (const way of [() => ({}), (i: number) => ({ dash: i === 2, dashHeld: true }), (i: number) => ({ jumpHeld: true, jump: i === 60 })] as ((i: number) => Partial<Controls>)[]) {
    const g = new Run();
    g.mark("Key", "Dash", "Climb", "clear:alpha");
    g.teleport(3480, 5000);
    g.enemies = [];
    g.invuln = 0;
    const hp = g.hp;
    for (let i = 0; i < 120 && g.x > 2900; i++) g.step({ ...still, dir: -1, ...way(i) });
    assert.ok(g.x <= 2900 && g.hp === hp, `at ${Math.round(g.x)} with ${g.hp}`);
  }
});

test("two gusts carry him over the wide thorn bed, however he runs at them", () => {
  for (const way of [() => ({}), () => ({ jumpHeld: true }), (i: number) => ({ dash: i === 2, dashHeld: true }), (i: number) => ({ jump: i % 16 === 0, jumpHeld: i % 16 < 12 }), ...[4, 14, 20, 24, 27].map((at) => (i: number) => ({ jump: i === at, jumpHeld: i >= at && i < at + 12 }))] as ((i: number) => Partial<Controls>)[]) {
    const g = new Run();
    g.mark("Key", "Dash", "Climb", "clear:alpha");
    g.teleport(3140, 5400);
    g.enemies = [];
    g.invuln = 0;
    const hp = g.hp;
    for (let i = 0; i < 200 && !(g.x > 3715 && g.onGround); i++) g.step({ ...still, dir: 1, ...way(i) });
    assert.ok(g.x > 3715 && g.x < 4000 && g.hp === hp, `at ${Math.round(g.x)} with ${g.hp}`);
  }
});

test("the Abyss wakes at the bottom of the drop", () => {
  const g = new Run();
  g.mark("Soar", "Flame");
  g.teleport(9760, ABYSS_FLOOR);
  g.step(still);
  assert.equal(g.abyssActive, false);
  for (let i = 0; i < 120 && !g.abyssActive; i++) g.step({ ...still, dir: 1 });
  assert.equal(g.abyssActive, true);
});

test("the flood leaves time to cross every sideways stretch on a first try", () => {
  // [where it starts, how far across]. Standing still there, from an ordinary lead, how long until it arrives?
  const stretches: [number, number, number][] = [
    [8980, 15520, 1700], [7620, 14760, 1800], [9020, 14000, 1450], [7700, 13240, 1650], [9110, 12480, 1800], [7700, 11720, 1750], [8900, 10960, 1550],
    [9760, 9080, 560], [9550, 8720, 560], [9900, 8360, 560], [9850, 1660, 2400], [7900, 1320, 2150], [9630, 1000, 2050],
  ];
  for (const [x, y, across] of stretches) {
    const g = new Run();
    g.mark("Key", "Dash", "clear:alpha", "Climb", "Stretch", "Dive", "Double", "Burst", "Soar", "Flame", "clear:riot");
    g.teleport(x, y);
    g.enemies = [];
    for (let i = 0; i < 3; i++) (g.invuln = 1), g.step(still);
    const venom = g.zone.id === "shaft";
    if (venom) g.venomY = y + 400;
    else (g.abyssActive = true), (g.abyssY = y + 400);
    g.respite = 0;
    let ticks = 0;
    for (; ticks < 3000 && (venom ? g.venomY : g.abyssY) > y + 3; ticks++) {
      g.invuln = 1;
      Object.assign(g, { x, y, vx: 0, vy: 0 });
      g.step(still);
    }
    const pace = across / (ticks / 60);
    assert.ok(pace < 215, `${Math.round(pace)} px a second needed from ${x}, ${y}`);
    assert.ok(ticks / 60 < 20, "and it still comes");
  }
});
