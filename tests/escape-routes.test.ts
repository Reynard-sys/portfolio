import assert from "node:assert/strict";
import test from "node:test";
import { camps } from "../src/app/play/escape/breakout/allyArt";
import { Run } from "../src/app/play/escape/breakout/run";
import { crests, flipState, hazardPos, world, zoneAt, type Crest } from "../src/app/play/escape/breakout/world";

// The rooms outside the escapes: their high roads, first lessons and the way back from a miss.
type Stop = { land: [number, number, number] } | { pogo: [number, number] };
type Road = { name: string; from: [number, number]; flags?: string[]; stops: Stop[] };

const land = (a: number, b: number, y: number): Stop => ({ land: [a, b, y] });
const pogo = (x: number, y: number): Stop => ({ pogo: [x, y] });
const still = { dir: 0, jump: false, hit: false, cast: false };
const L2 = ["Key", "Dash", "clear:alpha"];
const L4 = [...L2, "Climb", "Stretch", "Dive"];
const L6 = [...L4, "Double", "Burst"];

const roads: Road[] = [
  { name: "Dock: a running jump clears the loading slip onto the roof", from: [1200, 560], stops: [land(1420, 1665, 425)] },
  { name: "Dock: out of the slip, east", from: [1400, 640], stops: [land(1520, 1680, 560)] },
  { name: "Dock: out of the slip, west", from: [1400, 640], stops: [land(1000, 1280, 560)] },
  { name: "Anchorworks: roof, counterweight, far bank", from: [1560, 425], stops: [pogo(1830, 485), land(2010, 2200, 370)] },
  { name: "Crimson Watch: the net under the first orb leads on", from: [2715, 1910], stops: [land(2900, 3070, 1800)] },
  { name: "Level 1: the intake gallery", from: [3040, 560], stops: [land(3090, 3250, 420), land(3370, 3520, 305), land(3680, 3920, 320)] },
  { name: "Kennels: from the apron up to the lintel", from: [5735, 2920], flags: L2, stops: [land(5580, 5710, 2785)] },
  { name: "Beastmaster: back up the stairs", from: [4900, 3040], flags: L2, stops: [land(5120, 5360, 2960), land(5480, 5640, 2920)] },
  { name: "Holding Pens: the crumbling bridge", from: [3600, 2760], flags: L2, stops: [land(3440, 3570, 2620), land(3230, 3340, 2520), land(2950, 3120, 2540)] },
  { name: "Sun-Baked: over the patrol by the cage", from: [2200, 6960], flags: L4, stops: [land(2010, 2150, 6820), land(1670, 1840, 6710), land(1360, 1520, 6680)] },
  { name: "Foundry: the ore walk home", from: [6400, 9360], flags: L6, stops: [land(5040, 5880, 9160), land(4280, 4680, 9040), land(4120, 4280, 9200), land(3840, 4120, 9400), land(3600, 3720, 9840)] },
  { name: "Foundry: out of the first trough", from: [6040, 9400], flags: L6, stops: [land(5040, 5880, 9160)] },
  { name: "Foundry: out of the second trough", from: [4860, 9400], flags: L6, stops: [land(4280, 4680, 9040)] },
  { name: "Frozen Cell-Block: the ice shelves", from: [3700, 12920], flags: L4, stops: [land(3480, 3650, 12780), land(3130, 3320, 12700)] },
  { name: "Glacier: the first turning plates", from: [2640, 12960], flags: L4, stops: [land(2410, 2590, 12820), land(2040, 2220, 12720)] },
];

/** One attempt by a hand that is late by up to 5 ticks and off by up to 12px. It only presses what it has. */
function walk(road: Road, seed: number) {
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const g = new Run();
  g.mark(...(road.flags ?? []));
  g.time = random() * 20;
  g.teleport(...road.from);
  g.enemies = [];
  const hp = g.hp;
  let i = 0, late = 0, off = 0, bounced = false, left = false;
  const next = () => (i++, (late = Math.floor(random() * 6)), (off = (random() - 0.5) * 24));
  next();
  i = 0;
  for (let tick = 0; tick < 900; tick++) {
    const stop = road.stops[i];
    const [x, y] = "land" in stop ? [(stop.land[0] + stop.land[1]) / 2, stop.land[2]] : stop.pogo;
    const [a, b] = "land" in stop ? stop.land : [x, x];
    const way = Math.sign(x - g.x) || 1;
    // A plate that goes up and down or turns away is met where it is now
    const deck = "land" in stop ? g.platforms.find((p) => p.x === a && Math.abs(p.y - y) < 80) : undefined;
    const top = deck?.y ?? y;
    let dir = Math.abs(x + off - g.x) < 14 ? 0 : Math.sign(x + off - g.x);
    let jump = false, hit = false;
    if (g.onGround) {
      bounced = false;
      if ("land" in stop && g.x > a - 16 && g.x < b + 16 && Math.abs(g.y - top) < 4) {
        if (i === road.stops.length - 1) return g.hp === hp ? "clean" : "hurt";
        next();
        continue;
      }
      // Coming down anywhere else is a miss, even where he could climb back from it
      const last = i ? road.stops[i - 1] : undefined;
      const home = last ? "land" in last && g.x > last.land[0] - 16 && g.x < last.land[1] + 16 && Math.abs(g.y - last.land[2]) < 80 : !left || Math.abs(g.y - road.from[1]) < 4;
      if (!home) return `missed stop ${i}, down at ${Math.round(g.x)}, ${Math.round(g.y)}`;
      dir = way;
      const feet = [...g.platforms, ...world.solids].filter((s) => Math.abs(s.y - g.y) < 4);
      const lip = !feet.some((s) => g.x + way * 26 > s.x && g.x + way * 26 < s.x + s.w);
      const reach = Math.max(a - g.x, g.x - b);
      // Walk off a short step down. Jump at a lip, below a higher ledge, or against a wall
      jump = (lip && (reach > 60 || top < g.y)) || (top < g.y - 30 && reach < 90) || (g.wallDir === way && top < g.y);
      if (jump && late-- > 0 && lip) jump = g.x + way * 14 > Math.max(...feet.map((s) => s.x + s.w)) || false;
      const shut = deck?.kind === "flip" && [0.3, 0.6, 0.9].some((d) => flipState(deck, g.time + d) === "gone");
      if (jump && shut) ((jump = false), (dir = 0));
    } else if (((left = true), "pogo" in stop)) {
      const h = world.hazards.find((q) => ["orb", "watchSnail"].includes(q.type) && q.x === x && q.y === y)!;
      const at = hazardPos(h, g.time);
      dir = Math.abs(at.x + off - g.x) < 14 ? 0 : Math.sign(at.x + off - g.x);
      hit = g.vy > 0 && Math.abs(at.x - g.x) < 56 && at.y - g.y < 84 && late-- <= 0;
      if (g.pogoed) (next(), (bounced = true));
    } else if (g.has("Double") && g.double && g.vy > 0 && g.y > top - 60 && late-- <= 0) jump = true;
    else if (g.has("Climb") && g.wallDir === way && g.vy > 0 && g.y > top) jump = true;
    else if (g.y > top && g.x > a - 20 && g.x < b + 20 && !bounced) dir = g.x < x ? -1 : 1;
    g.step({ ...still, dir, jump, jumpHeld: true, hit, aim: hit ? 1 : 0 });
    if (g.hp < hp) return `hurt at stop ${i} near ${Math.round(g.x)}, ${Math.round(g.y)}`;
  }
  return `stuck at stop ${i} near ${Math.round(g.x)}, ${Math.round(g.y)}`;
}

for (const road of roads)
  test(road.name, () => {
    const results = Array.from({ length: 30 }, (_, n) => walk(road, n * 7919 + 3));
    const clean = results.filter((r) => r === "clean").length;
    if (process.env.RUNS) console.log(road.name, clean, [...new Set(results.filter((r) => r !== "clean"))].slice(0, 4).join(" · "));
    assert.ok(clean >= 24, `${clean} of 30 clean. ${[...new Set(results.filter((r) => r !== "clean"))].slice(0, 4).join(" · ")}`);
  });

const rock = (x: number, y: number) => world.grid.solid[Math.floor(y / 40) * 260 + Math.floor(x / 40)] === 1;

test("nothing hangs in the way of a spring", () => {
  for (const h of world.hazards.filter((q) => q.type === "spring")) {
    const g = new Run();
    g.mark(...L6, "Short12");
    g.teleport(h.x, h.y);
    g.enemies = [];
    let was = 0;
    let launched = false;
    for (let i = 0; i < 90; i++) {
      g.step(still);
      launched ||= g.vy < -1000;
      // Gravity takes well under 100 a tick. Losing more than that in one is a bumped head
      if (launched && was < -300) assert.ok(g.vy < was + 150, `the spring at ${h.x}, ${h.y} throws him into something at ${Math.round(g.y)}`);
      was = g.vy;
    }
    assert.ok(launched, `the spring at ${h.x}, ${h.y} never fires`);
  }
});

test("the pens spring carries a leaning rider up to the Watch", () => {
  for (const from of [3500, 3550, 3580]) for (const lean of [0, 12, 24, 40, 60]) {
    const g = new Run();
    g.mark(...L6, "Short12");
    g.teleport(from, 2760);
    g.enemies = [];
    // Run in from the west, let the spring go at `off`, and keep leaning for a while
    for (const off of [3605, 3645, 3675]) {
      g.teleport(from, 2760);
      let up = 0, top = 2760;
      for (let i = 0; i < 160; i++) {
        up += g.vy < -1000 || up ? 1 : 0;
        g.step({ ...still, dir: up > lean && g.y > 2100 ? 0 : 1, aim: g.x < off && !up ? 1 : 0 });
        top = Math.min(top, g.y);
      }
      assert.ok(top < 2000, `from ${from}, sprung near ${off}, leaning ${lean} ticks: only reached ${Math.round(top)}`);
    }
  }
});

test("the last spring lifts him past the deck from wherever he steps on", () => {
  for (const x of [10022, 10040, 10066, 10090, 10108]) {
    const g = new Run();
    g.mark(...L6);
    g.teleport(x, 1985);
    g.enemies = [];
    for (let i = 0; i < 110; i++) g.step(still);
    assert.ok(g.onGround && g.y === 1720, `from ${x} he ends at ${Math.round(g.x)}, ${Math.round(g.y)}`);
  }
});

test("a sprint off the high ledge clears the pens spring in one leap", () => {
  for (const edge of [3850, 3858, 3866]) {
    const g = new Run();
    g.mark(...L2);
    g.teleport(3985, 2630);
    g.enemies = [];
    let leapt = false;
    for (let i = 0; i < 120 && !(leapt && g.onGround); i++) {
      const jump: boolean = !leapt && g.x <= edge;
      g.step({ ...still, dir: leapt && g.x < 3500 ? 0 : -1, jump, jumpHeld: true, dash: i === 1, dashHeld: true });
      leapt ||= jump;
    }
    assert.ok(g.y === 2620 && g.x > 3430 && g.x < 3580, `leapt at ${edge}, down at ${Math.round(g.x)}, ${Math.round(g.y)}`);
  }
});

test("every crest can bounce off every orb and snail without meeting a barb overhead", () => {
  for (const h of world.hazards.filter((q) => q.type === "orb" || q.type === "watchSnail"))
    for (const crest of Object.keys(crests) as Crest[]) {
      // A blade may sweep through the arc, so there only has to be a safe beat for it
      const safe = [0, 0.5, 1, 1.5, 2].some((time) => {
        const g = new Run();
        g.mark(...L6);
        g.time = time;
        const at = hazardPos(h, time);
        // As high as a strike allows, but never from inside the stone above
        const box = (y: number) => [...g.platforms, ...world.solids].every((s) => at.x + 16 <= s.x || at.x - 16 >= s.x + s.w || y <= s.y || y - 64 >= s.y + s.h);
        const above = [56, 48, 40, 32, 24, 16, 8].find((d) => box(at.y - d));
        if (above === undefined) return false;
        g.teleport(at.x, at.y - above);
        g.enemies = [];
        g.crest = crest;
        g.onGround = false;
        g.vy = 80;
        g.invuln = g.grace = 0;
        const hp = g.hp;
        let bounced = false;
        for (let i = 0; i < 26 && g.hp === hp; i++) {
          g.step({ ...still, hit: i === 0, aim: 1 });
          bounced ||= h.type === "orb" ? g.orbPulses.has(`orb:${h.x}:${h.y}`) : g.snailPulses.has(`wm:${h.x}:${h.y}`);
        }
        return bounced && g.hp === hp;
      });
      assert.ok(safe, `${crest} off the ${h.type} at ${h.x}, ${h.y} (${zoneAt(h.x, h.y).id})`);
    }
});

test("a checkpoint has room to stand, clear of every blade, root and barb", () => {
  for (const c of world.checks) {
    const x = c.x + c.w / 2;
    assert.ok(c.w >= 110, `the checkpoint at ${c.x}, ${c.y} is ${c.w} wide`);
    for (const h of world.hazards) {
      const name = `the checkpoint at ${c.x}, ${c.y} crowds the ${h.type} at ${h.x}, ${h.y}`;
      const aside = (a: number, b: number) => Math.max(a - x, x - b, 0) - 16;
      if (h.type === "saw") {
        const [x2, y2] = [h.x2 ?? h.x, h.y2 ?? h.y];
        const dx = Math.max(aside(Math.min(h.x, x2), Math.max(h.x, x2)), 0);
        const dy = Math.max(Math.min(h.y, y2) - c.y, c.y - 64 - Math.max(h.y, y2), 0);
        assert.ok(Math.hypot(dx, dy) - (h.r ?? 28) >= 24, name);
      } else if (h.type === "retract" && Math.abs(h.y + 26 - c.y) < 10) assert.ok(aside(h.x, h.x + h.w!) >= 24, name);
      else if (h.type === "spikes" && h.y < c.y && h.y + h.h > c.y - 64) assert.ok(aside(h.x, h.x + h.w!) >= 16, name);
    }
  }
});

test("no thorn is buried in rock", () => {
  for (const h of world.hazards.filter((q) => q.type === "spikes")) {
    let open = false;
    for (let x = h.x + 4; x < h.x + h.w!; x += 8) for (let y = h.y + 3; y < h.y + h.h; y += 8) open ||= !rock(x, y);
    assert.ok(open, `the thorns at ${h.x}, ${h.y} (${zoneAt(h.x, h.y).id})`);
  }
});

test("a tap clears the roots under each low arch of the shaft", () => {
  const arches = world.hazards.filter((h) => h.type === "retract" && zoneAt(h.x, h.y).id === "shaft" && rock(h.x + 20, h.y - 150));
  assert.ok(arches.length >= 3);
  for (const h of arches)
    for (const dir of [-1, 1]) {
      let clears = 0;
      for (let gap = 20; gap <= 60; gap += 5) {
        const g = new Run();
        g.mark(...L6, "Soar", "Flame", "clear:riot");
        g.teleport(dir > 0 ? h.x - gap : h.x + h.w! + gap, h.y + 26);
        g.enemies = [];
        g.invuln = g.grace = 0;
        g.vx = dir * 360;
        // The roots are up for the whole hop
        g.time = h.period! * 1.66 - (h.phaseOffset ?? 0);
        const hp = g.hp;
        for (let i = 0; i < 50 && g.hp === hp && (i < 3 || !g.onGround); i++) g.step({ ...still, dir, jump: i === 0, jumpHeld: i < 4 });
        if (g.hp === hp && dir * (g.x - h.x - (dir > 0 ? h.w! : 0)) > 0) clears++;
      }
      assert.ok(clears >= 4, `${clears} of 9 takeoffs clear the roots at ${h.x}, going ${dir > 0 ? "east" : "west"}`);
    }
});

test("Flame keeps its long reach on the shaft's thorns", () => {
  const g = new Run();
  g.mark(...L6, "Soar", "Flame", "clear:riot");
  g.crest = "Flame";
  g.time = 0.5;
  g.teleport(7880, 11720);
  g.enemies = [];
  g.invuln = g.grace = 0;
  const hp = g.hp;
  let bounced = false;
  for (let i = 0; i < 45; i++) {
    g.step({ ...still, dir: 1, jump: i === 0, jumpHeld: true, hit: i === 30, aim: i === 30 ? 1 : 0 });
    bounced ||= g.pogoed;
  }
  assert.ok(bounced && g.hp === hp, `at ${Math.round(g.x)}, ${Math.round(g.y)} with ${g.hp} hearts`);
});

test("every pool of lava has a floor under it and a wall at each end", () => {
  for (const h of world.hazards.filter((q) => q.type === "lava")) {
    const name = `the lava at ${h.x}, ${h.y} (${zoneAt(h.x + 50, h.y).id})`;
    const deep = h.y + h.h / 2;
    assert.ok(rock(h.x - 8, deep), `${name} is open to the west`);
    assert.ok(rock(h.x + h.w! + 8, deep), `${name} is open to the east`);
    for (let x = h.x + 10; x < h.x + h.w!; x += 20) assert.ok(rock(x, h.y + h.h + 10), `${name} has no floor at ${x}`);
  }
});

test("friends stand on a floor, and no friend, find or signpost is inside the rock", () => {
  const deck = (x: number, y: number) => world.platforms.some((p) => x >= p.x && x <= p.x + p.w && Math.abs(p.y - y) < 4);
  for (const [cell, who, dx] of camps) {
    const snail = world.cells.map((k) => k.item).find((i) => i.id === cell)!;
    for (const side of [-26, 0, 26]) {
      const x = snail.x + dx + side;
      assert.ok(rock(x, snail.y + 3) || deck(x, snail.y), `${who} at ${cell} has no floor`);
      for (let up = 6; up < 80; up += 8) assert.ok(!rock(x, snail.y - up), `${who} at ${cell} is inside the wall`);
    }
  }
  for (const i of world.items) for (let up = 6; up < 40; up += 8) assert.ok(!rock(i.x, i.y - up), `${i.id} is inside the rock`);
  for (const s of world.signs) {
    const standing = rock(s.x, s.y + 72);
    if (standing) for (const side of [-8, 8]) for (let down = 6; down < 62; down += 6) assert.ok(!rock(s.x + side, s.y + down), `the post of "${s.text}" is inside the rock`);
  }
});

test("a bounce always has the air above it that it needs", () => {
  const g = new Run();
  g.mark(...L6, "Soar", "Flame");
  for (const h of world.hazards.filter((q) => ["orb", "watchSnail"].includes(q.type)))
    for (const off of [-15, 0, 15]) {
      g.teleport(h.x + off, h.y - 14);
      g.enemies = [];
      Object.assign(g, { vx: 0, vy: 100, onGround: false, sphinxActive: false, venomActive: false, abyssActive: false });
      g.bounce(1, "snail");
      const from = g.y;
      for (let i = 0; i < 40 && g.vy < 0; i++) {
        const was = g.vy;
        Object.assign(g, { hp: 9, invuln: 9 });
        g.step({ ...still, jumpHeld: true });
        // Losing most of the rise in one tick is a bumped head. Near the top of the arc it costs nothing
        if (was < -150 && g.vy > -10) assert.fail(`bouncing off the ${h.type} at ${h.x}, ${h.y} he hits something after ${Math.round(from - g.y)}px`);
      }
    }
});

test("a blade in a kicked chimney always leaves one wall free", () => {
  let chimneys = 0;
  for (const h of world.hazards.filter((q) => q.type === "saw")) {
    const r = h.r ?? 28, a = Math.min(h.x, h.x2 ?? h.x), b = Math.max(h.x, h.x2 ?? h.x), c = Math.min(h.y, h.y2 ?? h.y), d = Math.max(h.y, h.y2 ?? h.y);
    const spans = [c - 90, c, d, d + 90].map((y) => {
      let west = a, east = b;
      while (west > a - 360 && !rock(west, y)) west -= 4;
      while (east < b + 360 && !rock(east, y)) east += 4;
      return [west, east];
    });
    if (spans.some(([west, east]) => east - west > 340)) continue;
    chimneys++;
    const west = a - r - Math.max(...spans.map((s) => s[0])), east = Math.min(...spans.map((s) => s[1])) - b - r;
    assert.ok(Math.max(west, east) >= 90, `the blade at ${h.x}, ${h.y} leaves ${Math.round(west)}px and ${Math.round(east)}px beside it`);
  }
  assert.ok(chimneys >= 8);
});

test("nothing to bounce or swing on is squeezed: air above it, a gap below it, and no blade at its shoulder", () => {
  const deadly = world.hazards.filter((h) => ["saw", "spikes", "lava", "ice-pit", "abyss"].includes(h.type)).map((h) => {
    const r = h.type === "saw" ? (h.r ?? 28) : 0;
    const x = Math.min(h.x, h.x2 ?? h.x) - r, y = Math.min(h.y, h.y2 ?? h.y) - r;
    return { type: h.type, x, y, right: r ? Math.max(h.x, h.x2 ?? h.x) + r : x + (h.w ?? 60), foot: r ? Math.max(h.y, h.y2 ?? h.y) + r : y + (h.h ?? 0) };
  });
  const tight: string[] = [];
  for (const h of world.hazards.filter((q) => q.type === "watchSnail" || q.type === "orb")) {
    const top = Math.min(h.y, h.y2 ?? h.y), low = Math.max(h.y, h.y2 ?? h.y);
    const west = Math.min(h.x, h.x2 ?? h.x), east = Math.max(h.x, h.x2 ?? h.x);
    const name = `${h.type} ${h.x}, ${h.y} (${zoneAt(h.x, h.y - 10).id})`;
    for (let up = 12; up < 200; up += 4) if (rock(h.x - 14, top - up) || rock(h.x + 14, top - up)) { tight.push(`${name}: a roof ${up} px up`); break; }
    for (const d of deadly) {
      if (d.x < east + 16 && d.right > west - 16 && d.y >= low && d.y - low < 78) tight.push(`${name}: ${d.type} ${d.y - low} px under it`);
      if (d.type === "saw" && d.y < low + 20 && d.foot > top - 170) {
        const gap = d.x >= east ? d.x - east : d.right <= west ? west - d.right : 0;
        if (gap < 88) tight.push(`${name}: a blade ${gap} px beside it`);
      }
    }
  }
  assert.deepEqual(tight, []);
});
