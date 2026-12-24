import { strict as assert } from "node:assert";
import { test } from "node:test";
import { Run, readSave, type Controls } from "../src/app/play/escape/breakout/run";
import {
  rooms,
  origin,
  ground,
  cells,
  allies,
  kit,
  crests,
} from "../src/app/play/escape/breakout/prison";
const idle: Controls = { dir: 0, jump: false, cast: false, hit: false };
function tick(g: Run, n = 1, a: Partial<Controls> = {}) {
  for (let i = 0; i < n; i++) g.step({ ...idle, ...a });
}
test("Every crossing, collectible and checkpoint has solid footing on both sides", () => {
  const solid = (id: string, x: number, y: number) =>
    assert.ok(
      rooms[id].platforms.some((p) => p.y === y && x >= p.x && x <= p.x + p.w),
      [id, x, y].join(" "),
    );
  for (const r of Object.values(rooms)) {
    for (const l of r.links) {
      if (l.type === "trail") continue;
      if (l.type === "fall") {
        solid(r.id, l.x - l.width! / 2, l.y);
        solid(r.id, l.x + l.width! / 2, l.y);
      } else solid(r.id, l.x, l.y);
      solid(l.to, l.at, l.landing ?? ground);
    }
    for (const i of r.items) solid(r.id, i.x, i.y);
  }
  assert.equal(cells.length, 13);
});
test("Variable jump, release before landing, early buffer and six-tick grace", () => {
  function jump(held: boolean) {
    const g = new Run();
    let apex = ground;
    for (let t = 0; t < 60; t++) {
      tick(g, 1, { jump: !t, jumpHeld: held });
      apex = Math.min(g.y, apex);
    }
    return ground - apex;
  }
  assert.ok(Math.abs(jump(true) - 166) < 2);
  assert.ok(jump(false) < 55);
  for (const delay of [6, 7]) {
    const g = new Run();
    g.enter("gap", 382);
    tick(g, delay + 1, { dir: 1 });
    tick(g, 1, { jump: true, jumpHeld: true });
    assert.equal(g.vy < 0, delay === 6);
  }
  const g = new Run();
  g.on = undefined;
  g.grace = 0;
  g.y = ground - 3;
  g.vy = 260;
  tick(g, 1, { jump: true, jumpHeld: true });
  tick(g);
  assert.ok(g.vy < 0 && g.vy > -500);
});
test("Wide gap needs Dash, and a fall returns to the last breather for one HP", () => {
  for (const dash of [false, true]) {
    const g = new Run();
    g.enter("gap", 368);
    if (dash) g.mark("Dash");
    for (let i = 0; i < 62; i++) tick(g, 1, { jump: i === 0, jumpHeld: true, dir: 1, dash: i === 22 });
    assert.equal(g.x > 730, dash);
  }
  const g = new Run();
  g.enter("watch", 90);
  const shelf = g.platforms.filter((p) => p.kind === "rest")[2];
  g.x = shelf.x + 100;
  g.y = shelf.y - 1;
  g.vy = 230;
  tick(g);
  g.y = 610;
  tick(g);
  assert.equal(g.hp, 5);
  assert.equal(g.on, shelf);
});
test("Safe Cell swaps, allies, milestones and full refill survive reload and death", () => {
  const g = new Run();
  g.mark("Ice", "meat1", "haki1", "arm1", "Jinbe", "Dash");
  g.equip("Ice");
  assert.equal(g.crest, "Rubber");
  g.enter("hub", 340);
  g.hp = 1;
  g.haki = 0;
  tick(g, 1, { use: true });
  assert.equal(g.hp, 7);
  assert.equal(g.haki, 8);
  g.equip("Ice");
  assert.equal(g.crest, "Ice");
  const saved = readSave(JSON.stringify(g.save()));
  assert.ok(saved);
  const copy = new Run(saved);
  assert.equal(copy.crest, "Ice");
  assert.ok(copy.has("Jinbe"));
  assert.equal(copy.power, 2.55);
  copy.enter("watch", 95);
  copy.damage(99, false, true);
  copy.respawn();
  assert.equal(copy.room.id, "hub");
  assert.equal(copy.deaths, 1);
  assert.ok(copy.has("Dash"));
  assert.equal(readSave("{"), null);
  assert.equal(readSave(JSON.stringify({ ...saved, cell: "cell34" })), null);
});
test("Shield, parry, fire piercing, Ice footholds and Gear 5 reflection", () => {
  const g = new Run();
  g.enter("block", 315);
  const shield = g.enemies[0];
  tick(g, 1, { hit: true });
  assert.equal(shield.hp, shield.max);
  g.invuln = 0;
  shield.attack = 0.2;
  tick(g, 1, { parry: true });
  assert.ok(shield.stun > 0);
  g.crest = "Flame";
  g.cast(0);
  tick(g, 18);
  assert.ok(shield.hp <= 0);
  g.crest = "Ice";
  g.y -= 80;
  g.on = undefined;
  g.double = g.airDash = false;
  g.cast(0);
  tick(g);
  assert.equal(g.platforms.at(-1)?.kind, "ice");
  assert.ok(g.airDash && g.double);
  g.crest = "Gear 5";
  g.fire(g.x, g.y + 15, 0, 0, 15, "#ff4545", 2);
  g.strikeNow(1);
  g.attack();
  assert.ok(g.bolts.at(-1)?.friendly && g.vy < 0);
});
test("Bon Clay opens a real bypass after two lift waves, exclusively for rescued runs", () => {
  for (const rescued of [false, true]) {
    const g = new Run();
    if (rescued) g.mark("Bon Clay");
    g.enter("lift", 414);
    tick(g, 1, { use: true });
    assert.equal(g.wave, 1);
    g.enemies = [];
    tick(g, 75);
    assert.equal(g.wave, 2);
    g.enemies = [];
    g.x = 79;
    tick(g, 1, { use: true });
    assert.equal(g.has("armBypass"), rescued);
    assert.equal(g.ready, rescued);
    if (!rescued) {
      tick(g, 71);
      assert.equal(g.wave, 3);
    }
  }
});
// Exercise the actual link guards, pickups and scripted transitions. Room
// traversal is tested independently below, so place the hero at each crossing.
for (const all of [false, true])
  test("Two-act progression · " + (all ? "all six rescues" : "critical path only"), () => {
    const g = new Run();
    function goto(target: string) {
      const link = g.room.links.find((l) => l.to === target);
      assert.ok(link, g.room.id + " -> " + target);
      assert.equal(g.lock(link), "");
      if (link.type === "trail") g.enter(target, 80);
      else g.travel(link);
      tick(g, 25);
      assert.equal(g.room.id, target);
    }
    function get(key: string) {
      const i = g.room.items.find((i) => i.id === key);
      assert.ok(i);
      assert.ok(g.active(i));
      g.take(i);
      tick(g, 4);
    }
    function clear() {
      for (let i = 0; i < 450 && !g.ready && g.panel === "play"; i++) {
        for (const e of g.enemies) e.hp = 0;
        tick(g);
      }
    }
    goto("hub");
    if (all) {
      goto("block");
      get("Buggy");
      goto("hub");
    }
    assert.ok(g.lock(rooms.block.links.find((l) => l.to === "armory")!));
    goto("watch");
    goto("armory");
    goto("alpha");
    assert.equal(g.ready, false);
    clear();
    goto("gap");
    goto("kennels");
    goto("beast");
    if (all) {
      goto("pens");
      get("Mr. 3");
      goto("beast");
    }
    goto("aviary");
    get("Climb");
    goto("roost");
    goto("bridge");
    goto("dust");
    goto("baked");
    if (all) get("Bon Clay");
    goto("west");
    get("West");
    goto("dust");
    assert.ok(g.lock(g.room.links.find((l) => l.to === "pit")!));
    goto("lock");
    clear();
    if (all) get("Zoan");
    goto("east");
    get("East");
    goto("dust");
    goto("pit");
    clear();
    g.x = 490;
    tick(g, 1, { jump: true, jumpHeld: true });
    tick(g, 5, { jumpHeld: true });
    tick(g, 1, { cast: true, aim: 1 });
    tick(g, 40);
    assert.equal(g.room.id, "magma");
    if (all) {
      goto("sear");
      get("Inazuma");
      goto("magma");
    }
    goto("forge");
    get("Double");
    if (all) {
      goto("lab");
      get("Light");
      goto("magma");
    } else goto("magma");
    goto("cauldron");
    clear();
    tick(g, 110);
    assert.equal(g.room.id, "frozen");
    assert.ok(g.poisoned);
    g.enter("cauldron", 100);
    assert.equal(g.room.id, "frozen");
    goto("glacier");
    goto("snow");
    if (all) {
      goto("frost");
      get("Ice");
      goto("snow");
    }
    goto("sanctuary");
    get("Ivankov");
    assert.ok(!g.poisoned);
    goto("abyss");
    goto("eternal");
    if (all) {
      goto("forgotten");
      clear();
      get("Dark");
      goto("eternal");
    }
    goto("vault");
    if (all) get("Jinbe");
    get("Stretch");
    goto("ace");
    get("Flame");
    assert.ok(Object.keys(kit).every(g.has));
    assert.equal(Object.keys(crests).every(g.has), all);
    goto("shaft");
    goto("landing");
    goto("lift");
    get("Lift");
    clear();
    goto("overlook");
    goto("duo");
    g.enemies[0].hp = 15;
    tick(g);
    assert.ok(g.enemies.some((e) => e.kind === "rhino"));
    clear();
    goto("station");
    goto("riot");
    goto("bulkhead");
    goto("last");
    goto("gates");
    const boss = g.enemies[0];
    boss.hp = boss.max * 0.55;
    tick(g);
    assert.equal(boss.phase, 2);
    boss.hp = 19;
    tick(g, 6);
    assert.ok(g.phase3);
    clear();
    assert.equal(g.panel, "end");
    assert.equal(g.trueEnding, all);
    assert.equal(g.crew.length, all ? Object.keys(allies).length : 1);
  });
// Route driver uses normal jumps, combat, healing and dash inputs. No
// invulnerability overrides or position resets during traversal.
for (const id of ["watch", "bridge", "snow", "lab", "west", "east", "shaft"])
  test("Traverse " + id + " with live hazards", () => {
    const g = new Run();
    const reverse = id === "bridge" || id === "snow";
    const tower = ["west", "east", "shaft"].includes(id);
    if (id !== "watch") g.mark("Dash", "Climb");
    if (["snow", "lab", "shaft"].includes(id)) g.mark("Double", "Dive");
    g.enter(id, tower ? 330 : reverse ? rooms[id].w - 90 : 95);

    const start = origin(g.room).x;
    const steps = g.platforms.filter((p) => {
      if (id === "watch") return !p.unlock && p.x >= start && p.x < start + g.room.w && p.y >= 260;
      if (tower) return p.w > 110;
      if (id === "snow" && p.x < 480 && p.y < ground) return false;
      return !g.room.items.some((i) => i.type === "stat" && i.y === p.y && i.x === p.x + 73);
    });
    let i = 0,
      ticks = 0,
      last = 0;
    if (id !== "watch") g.mark("meat1");
    if (tower || id === "lab" || id === "snow") g.mark("meat2", "Mr. 3");
    if (["lab", "snow", "shaft"].includes(id)) g.mark("meat3", "meat4", "haki1", "haki2", "haki4");
    if (id === "shaft") g.mark("meat5");
    if (id === "shaft") g.mark("Ivankov", "Stretch");
    g.hp = g.maxHP;
    g.haki = g.maxHaki;

    for (; ticks < 30000 && i < steps.length - 1; ticks++) {
      let a = steps[i],
        b = steps[i + 1];
      if (g.on === b || (g.on && g.on.y === b.y - 205)) {
        last = ticks;
        i++;
        continue;
      }
      assert.ok(ticks - last < 900 && g.room.id === id, "stuck at ledge " + i);
      const sign = reverse ? -1 : 1;
      const end = reverse ? a.x : a.x + a.w;
      const target = b.x + b.w / 2;
      const gap = reverse ? a.x - b.x - b.w : b.x - a.x - a.w;
      const grapple = tower && a.y - b.y > 300;
      const dir = tower || !g.on ? (Math.abs(target - g.x) > 4 ? Math.sign(target - g.x) : 0) : sign;
      const jump = !!g.on && (tower || sign * (end - g.x) < 13);

      assert.equal(g.panel, "play", "lost at ledge " + i);
      if (
        g.on &&
        g.hp <= g.maxHP - 2 &&
        g.haki >= 3 &&
        id !== "bridge" &&
        id !== "shaft" &&
        a.kind !== "crumble" &&
        !g.room.hazards.some((h) => Math.abs(h.x - g.x) < 50 && Math.abs(h.y - g.y) < 45)
      ) {
        g.step({ jump: false, heal: true, dir: 0, hit: false, cast: false });
        continue;
      }
      g.step({
        jump: jump || (!tower && !g.on && g.has("Double") && g.double && g.vy > 0 && a.y - b.y > 94),
        jumpHeld: true,
        dir,
        parry: g.enemies.some((e) => e.wind > 0 && e.wind < 0.12 && Math.abs(e.x - g.x) < 160),
        hit: g.enemies.some((e) => Math.abs(g.x - e.x) < 125) && ticks % 24 === 0,
        aim: grapple ? -1 : 0,
        cast: false,
        dash: !tower && gap >= 175 && !!g.airDash && !g.on && g.vy >= -30,
      });
      assert.ok(g.hp > 0, id + " lost at ledge " + i);
    }
    const times: Record<string, [number, number]> = {
      watch: [13, 20],
      bridge: [35, 54],
      snow: [24, 48],
      lab: [17, 33],
      west: [9, 17],
      east: [12, 22],
      shaft: [37, 56],
    };
    const [min, max] = times[id];
    assert.equal(i, steps.length - 1);
    assert.ok(g.seconds >= min && g.seconds < max, "route time " + g.seconds);
  });

for (const id of ["alpha", "lock", "pit", "cauldron", "forgotten", "lift", "duo", "gates"])
  test("Beat " + id + " using movement, parries, strikes and casts", () => {
    const g = new Run();
    g.mark("meat1");
    if (id !== "alpha") g.mark("meat2", "haki1", "haki2", "Dash", "Climb", "Bon Clay", "Mr. 3", "arm1");
    if (!["alpha", "lock", "pit"].includes(id))
      g.mark("meat3", "meat4", "haki4", "Double", "Dive", "Inazuma");
    if (["lift", "duo", "gates", "forgotten"].includes(id))
      g.mark("meat5", "haki5", "Ivankov", "Burst", "Gear 5");
    if (["lift", "duo", "gates"].includes(id)) g.mark("Flame", "arm6", "Jinbe", "Stretch");
    if (g.has("Flame")) {
      g.enter("landing", 351);
      g.rest("cell7");
      g.equip("Flame");
    }
    g.hp = g.maxHP;
    g.haki = g.maxHaki;
    g.enter(id, 93);
    if (id === "lift") g.take(g.room.items[0]);

    let ticks = 0;
    for (; ticks < 8000 && !g.ready && g.panel === "play"; ticks++) {
      const target = [...g.enemies].sort((a, b) => Math.abs(g.x - a.x) - Math.abs(g.x - b.x))[0];
      const dx = target ? target.x - g.x : 0;
      const parry = g.enemies.some((e) => e.wind && e.wind < 0.1 && Math.abs(e.x - g.x) < 215);
      const near = Math.abs(dx) < 140;
      const dir = target && (Math.abs(dx) > 95 || g.face * dx < 0) ? Math.sign(dx) : 0;
      const cast = g.haki >= 3 && !!target && (near || g.crest === "Flame") && ticks % 31 === 0;
      g.step({
        dir,
        parry,
        cast,
        hit: near && ticks % 23 === 0,
        jump: false,
        aim: target && target.kind === "bat" ? -1 : 0,
      });
    }
    assert.ok(g.hp > 0);
    assert.ok(id === "gates" ? g.panel === "end" : g.ready);
  });

test("The Anchorworks splits into two uninterrupted playable routes", () => {
  const upper = new Run();
  upper.enter("hub", 385);
  const original = upper.platforms;
  for (let i = 0; i < 120 && upper.room.id !== "block"; i++) {
    tick(upper, 1, { dir: 1, jump: !!upper.on, jumpHeld: true });
    assert.equal(upper.transitionTo, undefined);
    assert.equal(upper.platforms[0], original[0]);
  }
  assert.equal(upper.room.id, "block");
  for (let i = 0; i < 25 && !upper.on; i++) tick(upper, 1, { dir: 1 });
  assert.equal(upper.y, ground + origin(rooms.block).y);
  tick(upper, 1, { jump: true, aim: 1 });
  tick(upper, 25);
  assert.equal(upper.y, 169);
  tick(upper, 1, { jump: true, aim: 1 });
  tick(upper, 37);
  assert.equal(upper.y, ground);
  const lower = new Run();
  lower.enter("hub", 150);
  tick(lower, 200, { dir: 1 });
  assert.equal(lower.cell, "cell1");
  assert.equal(lower.room.id, "watch");
  assert.equal(lower.y, ground);
  assert.equal(lower.transitionTo, undefined);
  assert.equal(lower.has("gate:armory"), false);
  lower.enter("watch", rooms.watch.w - 60);
  tick(lower, 25, { dir: 1 });
  assert.equal(lower.room.id, "armory");
  assert.equal(lower.has("gate:armory"), true);
});

for (const [cell, target, keys] of [
  ["cell1B", "alpha", []],
  ["cell2B", "bridge", ["Climb"]],
  ["cell3", "pit", ["West", "East"]],
  ["cell4", "cauldron", ["Double"]],
  ["cell6B", "shaft", ["Flame", "Stretch"]],
  ["cell7B", "duo", ["clear:lift"]],
  ["cell9", "gates", []],
] as const)
  test(cell + " saves a short, safe retry to " + target, () => {
    const start = cells.find((c) => c.item.id === cell)!;
    const g = new Run();
    g.mark(...keys);
    g.enter(start.room.id, start.item.x, start.item.y);
    g.hp = 3;
    tick(g);
    assert.equal(g.hp, 3);
    assert.equal(g.cell, cell);
    const retry = new Run(readSave(JSON.stringify(g.save())));
    assert.ok(retry.on);
    assert.equal(retry.y, start.item.y + origin(start.room).y);
    let t = 0;
    const dir = target === "bridge" ? -1 : 1;
    while (t < 360 && retry.room.id !== target) {
      const jump =
        !!retry.on &&
        (target === "alpha" || target === "duo") &&
        retry.on.x + retry.on.w - retry.x < 22 &&
        retry.on.x + retry.on.w < retry.space.w;
      tick(retry, 1, { dir, jump, jumpHeld: true });
      t++;
    }
    assert.equal(retry.room.id, target);
    assert.ok(t > 90 && t < 360, "approach in frames " + t);
    assert.equal(retry.hp, retry.maxHP);
    retry.damage(99, false, true);
    retry.respawn();
    assert.equal(retry.room, start.room);
    assert.ok(retry.on);
  });
test("Waiting on the bridge or at the base of the shaft lets the chase catch up", () => {
  for (const id of ["bridge", "shaft"]) {
    const g = new Run();
    g.enter(id, id === "shaft" ? 330 : rooms.bridge.w - 82);
    tick(g, 65);
    assert.equal(g.hp, g.maxHP);
    tick(g, 184);
    assert.equal(g.hp, g.maxHP - 1);
    assert.ok(g.on);
  }
});

test("The upper rail is usable in both directions after reaching the armory", () => {
  const g = new Run();
  g.mark("gate:armory");
  g.enter("block", 934);
  tick(g, 1, { jump: true, jumpHeld: true, dir: 1 });
  tick(g, 49, { jumpHeld: true, dir: 1 });
  assert.equal(g.on?.kind, "rail");
  tick(g, 290, { dir: 1 });
  const x = g.x;
  assert.ok(x > 5000);
  tick(g, 290, { dir: -1 });
  assert.ok(g.x < 2100);
  assert.equal(g.hp, g.maxHP);
});

test("Closed pits support the player until the matching overrides are collected", () => {
  for (const room of [rooms.dust, rooms.magma]) {
    const pit = room.links.find((l) => l.type === "fall")!;
    const g = new Run();
    g.enter(room.id, pit.x - 200);
    tick(g, 78, { dir: 1 });
    assert.ok(g.on && g.x > pit.x + pit.width! / 2);
    assert.equal(g.room, room);
  }
});

for (const [source, branch, dir] of [
  ["beast", "pens", -1],
  ["snow", "frost", -1],
  ["eternal", "forgotten", 1],
] as const) {
  test(source + " offers a separate upper route to " + branch, () => {
    const g = new Run();
    const room = rooms[source];
    g.enter(source, dir < 0 ? (source === "snow" ? 460 : 534) : room.w - 534);
    for (let i = 0; i < 160 && g.room.id !== branch; i++) {
      tick(g, 1, { dir, jump: !!g.on && g.y > 200, jumpHeld: true });
    }
    assert.equal(g.room.id, branch);
    assert.ok(g.on);
  });
}
