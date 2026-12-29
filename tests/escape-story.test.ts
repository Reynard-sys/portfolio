import assert from "node:assert/strict";
import { test } from "node:test";
import { charted, objectiveOf, route } from "../src/app/play/escape/breakout/atlasInk";
import { boonOf } from "../src/app/play/escape/breakout/boons";
import { conversation } from "../src/app/play/escape/breakout/conversation";
import { signAlpha } from "../src/app/play/escape/breakout/draw";
import { DYING, Run, type Controls } from "../src/app/play/escape/breakout/run";
import { allyResult, bossHints, inkMarks, scenes } from "../src/app/play/escape/breakout/tale";
import { COLS, SOAR_CHARGE, TILE, kit, world, zoneAt, type Kind } from "../src/app/play/escape/breakout/world";

const none: Controls = { dir: 0, jump: false, hit: false, cast: false };
const quiet = (g: Run) => ((g.cue = () => {}), (g.persist = () => {}), g);
const teller = () => {
  const g = quiet(new Run());
  g.tellStories();
  return g;
};
const told = (g: Run, ...ids: string[]) => ids.forEach((id) => g.flags.add("tale:" + id));
function hear(g: Run) {
  for (let i = 0; g.tale && i < 4000; i++) g.step({ ...none, jump: i % 4 === 0 });
  assert.equal(g.tale, undefined);
}

// 1. Bon Clay appears in the surface scene, ending, and results only if freed
test("Bon Clay is in the surface scene, ending, and results only when rescued", () => {
  for (const freed of [false, true]) {
    const g = teller();
    told(g, "open");
    g.mark("escaped:abyss");
    if (freed) g.mark("Bon Clay");

    g.teleport(7600, 560);
    assert.ok(g.tell("daylight"));
    const group = conversation(g, g.tale!);
    assert.equal(g.tale!.scene.beats.some((b) => b.who === "bon"), freed);
    assert.equal(group.actors.some((a) => a.ally === "Bon Clay"), freed);
    hear(g);

    assert.ok(g.tell("end:some"));
    const endingText = g.tale!.scene.beats.map((b) => b.text).join(" ");
    assert.equal(/Bon Clay|disguise/i.test(endingText), freed);
    assert.ok(g.tale!.scene.beats.length === 4);
    const secs = g.tale!.scene.beats.reduce((n, b) => n + (b.secs ?? 0), 0);
    assert.ok(secs >= 20 && secs <= 35);
    hear(g);

    assert.equal(allyResult(g, "Bon Clay", 3), freed ? "Stayed at the gate" : "Missed · Starvation Hell");
  }
});

// 2. Chart path never crosses closed doors, and objectiveOf names Great Riot & The Throat in turn
test("the chart path avoids closed doors and objectiveOf walks through Great Riot and The Throat", () => {
  const g = quiet(new Run());
  g.mark("Dash", "Climb");
  for (const z of world.zones) g.seen.add(z.id);

  // Dustbowl -> West Override before West is flipped must not cross the shut West Duct Gate (x=1000..1120, y=5840..6160)
  g.teleport(2560, 6960);
  const westPath = route(g, 840, 6160, charted(g));
  assert.ok(westPath.length > 0, "expected a route around the locked West Duct Gate");
  const ductGate = world.solids.find((s) => s.label === "West Duct Gate")!;
  assert.ok(
    westPath.every((p) => p.x < ductGate.x || p.x > ductGate.x + ductGate.w || p.y < ductGate.y || p.y > ductGate.y + ductGate.h),
    "route crossed the shut West Duct Gate",
  );

  // Dustbowl -> Minotaurus Pit before both levers are down cannot cross Middle Door
  const blockedPit = route(g, 2980, 8400, charted(g));
  assert.equal(blockedPit.length, 0);
  g.mark("West", "East");
  assert.ok(route(g, 2980, 8400, charted(g)).length > 0);

  // objectiveOf milestones in Act II: Hannyabal -> Great Riot -> The Throat -> Bulkhead -> Gates
  const o = quiet(new Run());
  o.mark("Dash", "Climb", "West", "clear:lock", "Stretch", "East", "Dive", "smash:pit", "Double", "clear:cauldron", "Burst", "Soar", "Flame", "clear:lift", "clear:duo");
  const riotObj = objectiveOf(o);
  assert.equal(riotObj.zoneId, "riot");
  assert.match(riotObj.label, /Great Riot/i);

  o.mark("clear:riot");
  const throatObj = objectiveOf(o);
  assert.equal(throatObj.zoneId, "threshold");
  assert.match(throatObj.label, /Throat/i);

  o.seen.add("throat");
  assert.equal(objectiveOf(o).zoneId, "bulkhead");

  o.mark("escaped:abyss");
  assert.equal(objectiveOf(o).zoneId, "gates");
});

// 3. Signposts point along the path and read from farther away, fading in
test("signposts point along the path and fade in past the old 95 px clamp", () => {
  const watchSign = world.signs.find((s) => s.x === 2080 && s.y === 1652)!;
  assert.ok(watchSign);
  assert.equal(watchSign.text.match(/[←→↑↓↗↖]/)?.[0], "→");

  // Default reach=230: invisible past 230 px, fading in at 200 px, fully readable at 150 px (farther than 95 px)
  assert.equal(signAlpha(2080 - 250, 1652 + 32, 2080, 1652, watchSign.reach), 0);
  const mid = signAlpha(2080 - 200, 1652 + 32, 2080, 1652, watchSign.reach);
  assert.ok(mid > 0 && mid < 1, `expected fade at 200 px, got ${mid}`);
  assert.equal(signAlpha(2080 - 150, 1652 + 32, 2080, 1652, watchSign.reach), 1);

  // Authored smaller reach=160 is respected
  assert.equal(signAlpha(1600 - 170, 355 + 32, 1600, 355, 160), 0);
  const smallMid = signAlpha(1600 - 130, 355 + 32, 1600, 355, 160);
  assert.ok(smallMid > 0 && smallMid < 1);
});

// 4. Optional Armament upgrades clearly shorten every boss fight
test("each Armament upgrade shortens every boss fight instead of being cancelled by boss scaling", () => {
  const arms = ["arm1", "arm3", "arm6", "armBypass", "arm7"];
  const bosses: [Kind, string][] = [
    ["alpha", "alpha"],
    ["bull", "pit"],
    ["venom", "cauldron"],
    ["hanny", "duo"],
    ["teach", "clash"],
    ["demon", "gates"],
  ];
  for (const [kind, arena] of bosses) {
    const hits: number[] = [];
    for (let n = 0; n <= arms.length; n++) {
      const g = quiet(new Run());
      g.mark(...arms.slice(0, n));
      const e = g.enter(kind, 500, 500, arena);
      hits.push(Math.ceil(e.max / g.power));
    }
    for (let n = 1; n < hits.length; n++) {
      assert.ok(hits[n] <= hits[n - 1] - 2, `${kind} arms ${n - 1}->${n}: ${hits[n - 1]} -> ${hits[n]} hits`);
    }
  }
});

// 5. cell8D reports its true place name (The Throat)
test("cell8D and every rest snail report their real zone name", () => {
  const cell8D = world.cells.find((c) => c.item.id === "cell8D")!;
  assert.ok(cell8D);
  assert.equal(cell8D.zone.id, "throat");
  assert.equal(cell8D.zone.name, "The Throat");
  for (const c of world.cells) {
    assert.equal(c.zone.id, zoneAt(c.item.x, c.item.y - 10).id, c.item.id);
  }
});

// 6. After dying, jump or confirm after 0.25 s skips straight to respawn
test("after dying, confirm or jump after 0.25 s skips straight to respawn", () => {
  for (const key of ["jump", "use"] as const) {
    const g = quiet(new Run());
    g.teleport(1680, 6160);
    g.invuln = 0;
    g.hp = 1;
    g.damage();
    assert.equal(g.panel, "play");

    // During freeze (16 ticks) and the first 14 ticks of DYING (< 0.25 s), pressing does not skip
    for (let i = 0; i < 30; i++) g.step({ ...none, [key]: i === 25 });
    assert.equal(g.panel, "play");

    // At 0.25 s of DYING (tick 31), confirm or jump cuts straight to dead -> respawn
    g.step({ ...none, [key]: true });
    assert.equal(g.panel, "dead", `${key} should skip after 0.25 s`);
    assert.ok(g.dying === 0 && DYING > 0.25);
  }
});

// 7. Boss intros carry character & stakes (2-3 short lines, no instructions); tactical hint waits for 2nd loss
test("boss intros have 2-3 short lines without instructions, and tactical hints appear only after a second loss", () => {
  const forbidden = /jump over|first two walls|low ones|puffing up|strike from above|listen for the rhino|stops following|bounce across|jump clear/i;
  for (const id of ["fight:alpha", "fight:pit", "fight:cauldron", "fight:clash", "teach", "fight:duo", "fight:gates", "hell:2"]) {
    const s = scenes[id];
    assert.ok(s.beats.length >= 2 && s.beats.length <= 3, `${id} has ${s.beats.length} beats`);
    for (const b of s.beats) {
      assert.ok(b.text.length <= 100, `${id}: "${b.text}" (${b.text.length})`);
      assert.ok(!forbidden.test(b.text), `${id} leaked instructions: "${b.text}"`);
    }
  }

  const g = quiet(new Run());
  const loseTo = (arenaId: string) => {
    const a = world.arenaById[arenaId];
    g.teleport(a.triggerX, arenaId === "gates" ? 560 : a.y + a.h);
    g.startArena(a);
    g.invuln = 0;
    g.hp = 1;
    g.damage();
    g.respawn();
  };

  // First loss to alpha: no tactical hint
  loseTo("alpha");
  assert.equal(g.bossLosses.alpha, 1);
  assert.equal(g.notice, 0);

  // Second loss to alpha: tactical hint appears
  loseTo("alpha");
  assert.equal(g.bossLosses.alpha, 2);
  assert.equal(g.message, bossHints.alpha);
  assert.ok(g.notice > 0);

  // First loss to a different boss (pit): independent counter, no hint yet
  loseTo("pit");
  assert.equal(g.bossLosses.pit, 1);
  assert.equal(g.notice, 0);

  // Second loss to pit: pit's tactical hint appears
  loseTo("pit");
  assert.equal(g.bossLosses.pit, 2);
  assert.equal(g.message, bossHints.pit);
});

// 8. Act II hidden finds + 3 Act II wall notes + rewards at 5 and 10 notes
test("Act II adds hidden finds and three wall notes, rewarding 5 and 10 notes", () => {
  const act2Finds = ["meat7", "haki7", "arm7"].map((id) => world.items.find((i) => i.id === id)!);
  for (const it of act2Finds) {
    assert.ok(it, "missing Act II find");
    const z = zoneAt(it.x, it.y - 10);
    assert.ok(z.floor >= 9 && !z.escape, `${it.id} should be in a non-escape Act II pocket, got ${z.id}`);
  }

  const act2Notes = inkMarks.filter((m) => zoneAt(m.x, m.y - 10).floor >= 9);
  assert.ok(act2Notes.length >= 4, `expected existing + 3 new Act II wall notes, got ${act2Notes.length}`);
  assert.equal(inkMarks.length, 13);

  const g = teller();
  told(g, "open");
  const baseHaki = g.maxHaki;
  const baseHP = g.maxHP;
  for (let i = 0; i < 4; i++) {
    assert.ok(g.tell("ink:" + inkMarks[i].id));
    hear(g);
  }
  assert.equal(g.noteCount, 4);
  assert.equal(g.maxHaki, baseHaki);
  assert.equal(g.maxHP, baseHP);

  assert.ok(g.tell("ink:" + inkMarks[4].id));
  hear(g);
  assert.equal(g.noteCount, 5);
  assert.equal(g.maxHaki, baseHaki + 2);
  assert.equal(g.maxHP, baseHP);

  for (let i = 5; i < 10; i++) {
    assert.ok(g.tell("ink:" + inkMarks[i].id));
    hear(g);
  }
  assert.equal(g.noteCount, 10);
  assert.equal(g.maxHaki, baseHaki + 2);
  assert.equal(g.maxHP, baseHP + 1);
});

// 9. Two early secrets requiring later moves, reachable by physics simulation, each with a visible hint
test("two early secrets require later moves, show visible hints, and are reachable by simulation", () => {
  // Secret 1: Armory Bridge (Level 1) cracked floor -> Dive Smash (Level 3) -> haki1b
  const smash = world.solids.find((s) => s.id === "smash:armory")!;
  const haki1b = world.items.find((i) => i.id === "haki1b")!;
  assert.ok(smash && smash.breakBy === "smash" && smash.label, "Armory cracked floor hint missing");
  assert.ok(haki1b);

  // Unreachable with Level 1-2 kit
  const early1 = quiet(new Run());
  early1.mark("Dash", "Climb");
  early1.enemies = [];
  early1.teleport(4520, 1520);
  early1.step({ ...none, jump: true, jumpHeld: true });
  for (let i = 0; i < 15; i++) early1.step({ ...none, jumpHeld: true });
  early1.step({ ...none, aim: 1, cast: true });
  for (let i = 0; i < 40; i++) early1.step(none);
  assert.ok(!early1.has("smash:armory") && early1.y <= 1520, "should not break without Dive");

  // Reachable with Dive + Climb, and able to climb back out onto Armory Bridge
  const late1 = quiet(new Run());
  late1.mark("Dash", "Climb", "Dive");
  late1.enemies = [];
  late1.teleport(4520, 1520);
  late1.step({ ...none, jump: true, jumpHeld: true });
  for (let i = 0; i < 14; i++) late1.step({ ...none, jumpHeld: true });
  late1.step({ ...none, aim: 1, cast: true });
  for (let i = 0; i < 90 && !late1.onGround; i++) late1.step(none);
  assert.ok(late1.has("smash:armory"), "Dive should smash Armory cracked floor");
  assert.ok(late1.y >= 1875, `expected pocket floor y=1880, got ${late1.y}`);
  for (let i = 0; i < 120 && Math.abs(late1.x - haki1b.x) > 20; i++) late1.step({ ...none, dir: 1 });
  late1.step({ ...none, use: true });
  assert.ok(late1.has("haki1b"), "player should collect haki1b");
  // Walk back under shaft and wall-kick back out to Armory Bridge (y=1520)
  for (let i = 0; i < 120 && late1.x > 4500; i++) late1.step({ ...none, dir: -1 });
  let exited = false;
  for (let i = 0; i < 360 && !exited; i++) {
    const kick = late1.wallDir === -1 && late1.vy > -260 && late1.y > 1514;
    const over = late1.y < 1512;
    late1.step({ ...none, dir: over ? 1 : -1, jump: (late1.onGround && i > 2) || kick, jumpHeld: true });
    exited = late1.onGround && Math.abs(late1.y - 1520) < 3 && late1.x >= 4600;
  }
  assert.ok(exited, `failed to climb back out of Armory vault: ${Math.round(late1.x)}, ${Math.round(late1.y)}`);

  // Secret 2: Beastmaster Hub (Level 2) high vault -> Silk Soar (Level 6) -> meat2b
  const meat2b = world.items.find((i) => i.id === "meat2b")!;
  assert.ok(meat2b);
  assert.ok(world.signs.some((s) => s.x === 4760 && s.y === 2972), "visible waymarker hint missing in Beastmaster Hub");
  assert.ok(world.landmarks.some((l) => l.kind === "lightShaft" && l.x === 4680 && l.y === 1960), "light shaft hint missing");

  // Unreachable without Silk Soar (even with Dash, Climb, Double Jump)
  const early2 = quiet(new Run());
  early2.mark("Dash", "Climb", "Double");
  early2.enemies = [];
  early2.teleport(4760, 3040);
  let bestY = early2.y;
  early2.step({ ...none, jump: true, jumpHeld: true });
  for (let i = 0; i < 24; i++) {
    early2.step({ ...none, jumpHeld: true });
    bestY = Math.min(bestY, early2.y);
  }
  early2.step({ ...none, jump: true, jumpHeld: true });
  for (let i = 0; i < 30; i++) {
    early2.step({ ...none, jumpHeld: true });
    bestY = Math.min(bestY, early2.y);
  }
  assert.ok(bestY > 2440, `Double Jump alone should not reach ceiling opening (y=2440), got ${bestY}`);

  // Reachable with Silk Soar by simulation, and drops cleanly back out
  const late2 = quiet(new Run());
  late2.mark("Dash", "Climb", "Stretch", "Soar");
  late2.enemies = [];
  late2.teleport(4760, 3040);
  const chargeTicks = Math.ceil(SOAR_CHARGE * 60) + 4;
  for (let i = 0; i < chargeTicks && late2.soar <= 0; i++) {
    late2.step({ ...none, aim: -1, claw: i === 0, clawHeld: true });
  }
  assert.ok(late2.soar > 0, "Silk Soar should launch from Beastmaster Hub floor");
  for (let i = 0; i < 120 && !(late2.onGround && Math.abs(late2.y - 2160) < 4); i++) {
    const dir = late2.y < 2160 ? 1 : 0;
    late2.step({ ...none, dir, aim: late2.y > 2080 ? -1 : 0, clawHeld: late2.y > 2080 });
  }
  assert.ok(late2.onGround && Math.abs(late2.y - 2160) < 4, `expected vault floor y=2160, got ${late2.x}, ${late2.y}`);
  for (let i = 0; i < 120 && Math.abs(late2.x - meat2b.x) > 20; i++) late2.step({ ...none, dir: 1 });
  late2.step({ ...none, use: true });
  assert.ok(late2.has("meat2b"), "player should collect meat2b");
});

// 10. One wording for Silk Soar everywhere
test("Silk Soar uses one consistent wording everywhere", () => {
  const boon = boonOf("Soar")!;
  assert.match(boon.how[0], /Hold Up \+ Clawline/);
  assert.match(kit.Soar, /Hold Up \+ Clawline/);
  for (const sg of world.signs) {
    assert.ok(!/Up \+ Jump/i.test(sg.text), `sign still uses Up + Jump: "${sg.text}"`);
  }
  assert.match(world.signs.find((s) => s.x === 5600 && s.y === 17132)!.text, /Hold Up \+ Clawline/);
  assert.match(world.signs.find((s) => s.x === 7680 && s.y === 846)!.text, /Hold Up \+ Clawline/);

  const g = quiet(new Run());
  g.mark("Soar", "Flame");
  g.teleport(world.metrics.abyssSoarX, world.metrics.abyssSoarY);
  g.abyssActive = true;
  assert.match(g.prompt, /Hold Up \+ Clawline/);
  assert.match(g.objective, /Hold Up \+ Clawline/);
  assert.ok(!/Up \+ Jump/i.test(g.prompt));
  assert.ok(!/Up \+ Jump/i.test(g.objective));

  const g2 = quiet(new Run());
  const soarChest = world.items.find((i) => i.id === "Soar")!;
  g2.take(soarChest);
  assert.match(g2.message, /Hold Up \+ Clawline/);
});

// 11. Winning the first Magellan fight causes the poisoning and leads straight into the Level 5 scene
test("winning the first Magellan fight immediately poisons Luffy and leads into the Level 5 scene as a cause", () => {
  const g = teller();
  told(g, "open", "hell:1", "hell:2", "hell:3", "hell:4", "fight:cauldron");
  g.mark("Double");
  const a = world.arenaById.cauldron;
  g.teleport(a.triggerX, a.y + a.h);
  g.step(none);
  assert.equal(g.activeArena?.id, "cauldron");
  assert.equal(g.poisoned, false);
  const powerBefore = g.power;

  // Defeat Magellan cleanly
  g.enemies = g.enemies.filter((e) => e.arenaId !== "cauldron");
  g.step(none);
  assert.equal(g.tale?.id, "after:cauldron");
  assert.equal(conversation(g, g.tale!).actors[0].keeper, "venom");
  hear(g);

  // Next tick clears the cauldron, opens the floor, and immediately poisons Luffy right there
  g.step(none);
  assert.ok(g.has("clear:cauldron"));
  assert.equal(g.poisoned, true);
  assert.ok(g.power < powerBefore, "poison should weaken punches immediately after cauldron");
  const floorHatch = world.solids.find((s) => s.label === "Cauldron Floor")!;
  assert.equal(g.solidActive(floorHatch), false);

  // Falling through the open cauldron floor into Level 5 plays hell:5 continuing that exact beat
  for (let i = 0; i < 240 && !g.tale; i++) g.step(none);
  assert.equal(g.zone.id, "frozen");
  assert.equal(g.tale?.id, "hell:5");
  assert.match(g.tale!.scene.beats[0].text, /one knee.*venom coat|venom coat.*floor gave way/i);
  const solid = (x: number, y: number) => world.grid.solid[Math.floor(y / TILE) * COLS + Math.floor(x / TILE)] === 1;
  assert.ok(solid(g.x, g.y + 4));
});
