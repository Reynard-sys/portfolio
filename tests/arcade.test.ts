// Run with: npx tsc tests/arcade.test.ts --outDir build/tests --target es2020 --module commonjs --skipLibCheck && node --test build/tests/tests/arcade.test.js
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { Battle, distance } from "../src/app/play/battle";
import { Voyage, Mode } from "../src/app/play/voyage";
import { Sea, type Course, powers } from "../src/app/play/sea/world";

function simulate(mode: Mode, seed: string, sail = true) {
  const v = new Voyage(mode, seed, "2026-12-18", true);
  const b = new Battle(v, () => {});
  const log: string[] = [];
  let steps = 0;
  for (; steps < 60 * 150 && v.phase !== "result"; steps++) {
    if (v.phase !== "combat") {
      log.push(v.title, ...v.choices.map((c) => c.title));
      const choice =
        v.phase === "duel"
          ? (v.choices[2] ?? v.choices[v.foe <= v.hitPower + 6 ? 0 : 1])
          : v.choices[0];
      b.choose(choice);
      continue;
    }
    const a = v.seconds * 1.05;
    const target = b.enemies
      .filter((e) => e.kind === "fort" || e.kind === "boss")
      .sort((p, q) => distance(p, b.ship) - distance(q, b.ship))[0];
    const dest =
      mode === "king"
        ? { x: target.x + 125 * Math.sin(a), y: target.y + 125 * Math.cos(a) }
        : { x: 425 + 235 * Math.cos(a), y: 325 + 206 * Math.sin(a) };
    if (sail && b.enemies.some((e) => distance(e, b.ship) < 210)) b.activate();
    b.step(1 / 60, sail ? { x: dest.x - b.ship.x, y: dest.y - b.ship.y } : { x: 0, y: 0 });
    assert.ok(v.hull >= 0 && v.hull <= v.maxHull);
  }
  assert.equal(v.phase, "result");
  return {
    won: v.won,
    bounty: v.bounty,
    islands: v.islands,
    forts: v.forts,
    wave: v.wave,
    log,
    steps,
  };
}

for (const mode of ["odyssey", "ambition", "king", "buster"] as const) {
  test(mode + " repeats the same daily course for the same inputs", () => {
    const seed = mode + "-2026-12-18";
    assert.deepEqual(simulate(mode, seed), simulate(mode, seed));
  });
  test(mode + " can be completed", () => {
    const runs = Array.from({ length: 6 }, (_, i) => simulate(mode, "course" + i));
    const win = runs.find((r) => r.won);
    assert.ok(win);
    assert.ok(win.bounty >= 200);
    if (mode === "odyssey") assert.equal(win.islands, 7);
    if (mode === "ambition") assert.equal(win.islands, 3);
    if (mode === "king") assert.equal(win.forts, 3);
    if (mode === "buster") assert.equal(win.wave, 5);
  });
}
test("abandoning the helm can sink the ship", () => {
  assert.equal(simulate("buster", "no steering", false).won, false);
});

function ocean(course: Course) {
  const day = "2026-12-18";
  return new Sea(new Voyage("king", "sea-" + course + "-" + day, day, true), course, () => {});
}
const idle = { x: 0, y: 0 };
test("daily sea reproduces rivals, loot and islands after identical controls", () => {
  function sample() {
    const sea = ocean("world");
    for (let frame = 0; frame < 600; frame++)
      sea.step(1 / 60, { x: Math.cos(frame / 65), y: Math.sin(frame / 65) });
    return [sea.ranks, sea.ports, sea.drops, sea.ship, sea.v.hull];
  }
  assert.deepEqual(sample(), sample());
});
test("capturing three forts summons Captain Reynard and winning ends the run", () => {
  const sea = ocean("world");
  for (const fort of sea.boats.filter((b) => b.kind === "fort")) sea.damage(fort, fort.max);
  sea.step(1 / 60, idle);
  const boss = sea.boss;
  assert.ok(boss);
  assert.equal(boss.name, "Captain Reynard");
  assert.equal(sea.v.won, false);
  sea.damage(boss, boss.hp);
  sea.step(1 / 60, idle);
  assert.ok(sea.v.won);
});
test("republic needs both crew and claimed ports", () => {
  const sea = ocean("republic");
  const towns = sea.ports.filter((p) => p.kind === "town");
  assert.ok(sea.actions(towns[0])[0].disabled);
  sea.gold = 26;
  for (const port of towns.slice(0, 3)) sea.actions(port)[0].run();
  sea.step(1 / 60, idle);
  assert.equal(sea.flags, 3);
  assert.equal(sea.v.won, false);
  for (let i = 0; i < 2; i++)
    sea
      .actions(towns[0])
      .find((a) => a.title.startsWith("Recruit"))!
      .run();
  sea.step(1 / 60, idle);
  assert.equal(sea.gold, 0);
  assert.ok(sea.v.won);
});
test("bounty lead resets when a rival overtakes the player", () => {
  const sea = ocean("race");
  sea.v.bounty = 1000;
  sea.advance(14);
  sea.v.bounty = 0;
  sea.advance(1);
  assert.equal(sea.lead, 0);
  sea.v.bounty = 1000;
  sea.advance(15);
  assert.ok(sea.v.won);
});
test("all six fruits damage a nearby patrol and share a cooldown", () => {
  for (const fruit of powers) {
    const sea = ocean("fruit");
    sea.fruit = fruit;
    sea.boats = [];
    const foe = sea.spawn("hunter", { x: sea.ship.x + 100, y: sea.ship.y }, "Target");
    sea.activate();
    assert.ok(sea.cast > 0);
    sea.step(1 / 60, idle);
    assert.ok(foe.hp < foe.max, fruit);
    assert.equal(sea.mastery, 1);
  }
});
test("awakening brings the Warden to the fruit hunt", () => {
  const sea = ocean("fruit");
  for (let i = 0; i < 6; i++) sea.spawn("navy", sea.ship, "Guard");
  sea.activate();
  sea.step(1 / 60, idle);
  assert.ok(sea.awakened);
  assert.equal(sea.boss?.name, "Abyss Warden");
});
test("survival ends on the timer and sinking has priority", () => {
  for (const sunk of [true, false]) {
    const sea = ocean("survival");
    sea.v.seconds = 135;
    sea.step(1 / 60, idle);
    assert.ok(sea.boss);
    sea.v.seconds = 179.99;
    if (sunk) sea.v.hull = 0;
    sea.step(1 / 60, idle);
    assert.equal(sea.v.won, !sunk);
    assert.equal(sea.v.phase, "result");
  }
});
