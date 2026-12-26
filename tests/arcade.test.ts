// Run with: npx tsc tests/arcade.test.ts --outDir build/tests --target es2020 --module commonjs --skipLibCheck && node --test build/tests/tests/arcade.test.js
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { Battle, distance } from "../src/app/play/battle";
import { Voyage, Mode } from "../src/app/play/voyage";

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
