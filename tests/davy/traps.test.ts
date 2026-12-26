import assert from "node:assert/strict";
import { test } from "node:test";
import { Traps, TrapsMind, at, colOf, deck, trapsIn } from "../../src/app/play/davy/bouts/traps";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { play, rate, robot } from "../davy-lab";

const even = { bold: 0.5, patient: 0.5, sly: 0.5 };
const duel = (i: number, a: number, b: number) => {
  const g = new Traps({ seed: "t" + i });
  return play(g, [new TrapsMind(g, 0, a, even, "a" + i), new TrapsMind(g, 1, b, even, "b" + i)]);
};
const run = (g: Traps, seconds: number, left: Partial<Pad> = {}, right: Partial<Pad> = {}) => {
  for (let i = 0; i < Math.round(seconds * 120); i++) {
    g.step([{ ...idlePad(), ...left }, { ...idlePad(), ...right }]);
  }
};
const crossing = (traps0: number[], traps1: number[]) => {
  const g = new Traps({ seed: "c" });
  g.live = true;
  g.hidden[0] = new Set(traps0);
  g.hidden[1] = new Set(traps1);
  // Advance past placement once both have full traps (or timer expires).
  run(g, deck.place + 0.05);
  assert.equal(g.phase, "cross");
  // Restore exact test trap layout in case fewer than trapsIn(1) were passed.
  g.hidden[0] = new Set(traps0);
  g.hidden[1] = new Set(traps1);
  return g;
};

test("seeded games repeat and finish within length target", () => {
  assert.deepEqual(duel(1, 0.5, 0.5), duel(1, 0.5, 0.5));
  const r = rate(16, (i) => duel(i, 0.5, 0.5));
  assert.equal(r.stuck, 0);
  assert.ok(r.time >= 25 && r.time <= 75, `expected 25-75s, got ${r.time}`);
});

test("placement clamps to inner planks, toggles traps, and escalates in round 3", () => {
  const g = new Traps({ seed: "p" });
  g.live = true;
  assert.ok(trapsIn(3) > trapsIn(1));
  // Push left hard; cursor must stay inside column 1..cols-2.
  run(g, 1.0, { x: -1 });
  assert.equal(colOf(g.cursor[0]), 1);
  // Press A to set a trap, release, press A again to lift it.
  run(g, 0.02, { a: true });
  assert.equal(g.hidden[0].size, 1);
  run(g, 0.02);
  run(g, 0.02, { a: true });
  assert.equal(g.hidden[0].size, 0);
  // Letting the placement timer run out fills all traps and enters cross phase.
  run(g, deck.place);
  assert.equal(g.phase, "cross");
  assert.equal(g.hidden[0].size, trapsIn(1));
  assert.equal(g.hidden[1].size, trapsIn(1));
});

test("aiming alone never steps; A steps, B tests slowly, and traps blow you back", () => {
  const g = crossing([], [at(1, 2), at(2, 1)]);
  // Start plank (0,2) sees 1 adjacent rival trap at (1,2).
  assert.equal(g.reading(at(0, 2), 0), 1);
  // Pushing up only aims at (0,1); it must not step onto it until A is pressed.
  run(g, 0.3, { y: -1 });
  assert.equal(g.men[0].cell, at(0, 2));
  assert.equal(g.target(0), at(0, 1));
  // Aim right at (1,2) and tap B to test & disarm the trap there.
  run(g, 0.02, { x: 1, b: true });
  assert.equal(g.men[0].act, "test");
  run(g, deck.test + 0.05);
  assert.equal(g.men[0].act, "free");
  assert.equal(g.spent[1].get(at(1, 2)), "found");
  assert.equal(g.reading(at(0, 2), 0), 0);
  // Step right onto (1,2), then up onto (1,1), then right onto (2,1) where a live trap sits.
  run(g, 0.02, { x: 1, a: true });
  run(g, deck.hop + 0.05);
  assert.equal(g.men[0].cell, at(1, 2));
  run(g, 0.02, { y: -1, a: true });
  run(g, deck.fresh + 0.05);
  assert.equal(g.men[0].cell, at(1, 1));
  run(g, 0.02, { x: 1, a: true });
  run(g, deck.fresh + 0.15);
  // Blown back to start column and stunned, trap revealed as blown.
  assert.equal(g.men[0].act, "blown");
  assert.equal(colOf(g.men[0].cell), 0);
  assert.equal(g.spent[1].get(at(2, 1)), "blown");
});

test("own traps never hide behind shared trod/sound/spent state", () => {
  // Both sides trap the exact same plank (1,2); side 0 steps safely over own trap at (1,2) once side 1's is disarmed.
  const cell = at(1, 2);
  const g = crossing([cell], [cell]);
  // Side 0 tests (1,2) -> disarms side 1's trap ONLY; side 0's trap remains live for side 1.
  run(g, 0.02, { x: 1, b: true });
  run(g, deck.test + 0.05);
  assert.equal(g.spent[1].get(cell), "found");
  assert.ok(g.hidden[0].has(cell));
  // Side 0 steps onto (1,2) safely.
  run(g, 0.02, { x: 1, a: true });
  run(g, deck.hop + 0.05);
  assert.equal(g.men[0].cell, cell);
  // For side 1, (1,2) must STILL be unknown (so side 1 can test it and still blows up if stepping on it).
  assert.equal(g.unknown(cell, 1), true);
  assert.equal(g.hidden[0].has(cell), true);
});

test("weather shakes traps loose and closes stalled rounds", () => {
  const g = crossing([at(2, 2), at(3, 2)], [at(4, 2), at(5, 2)]);
  run(g, deck.loose + 0.2);
  assert.ok(g.spent[0].size >= 1 && g.spent[1].size >= 1);
  run(g, deck.close - deck.loose + 0.2);
  assert.equal(g.phase, "done");
  assert.notEqual(g.victor, null);
});

test("the rival never reads hidden traps it cannot deduce from numbers", () => {
  // Two games with identical visible numbers at side 1's start (0 traps adjacent to col 7),
  // but side 0's hidden traps placed in completely different rows on the far side of the deck.
  const trace = (traps0: number[]) => {
    const g = crossing(traps0, [at(2, 0), at(3, 4), at(4, 1), at(5, 3), at(1, 2)]);
    const m = new TrapsMind(g, 1, 1, even, "honest");
    const out: Pad[] = [];
    for (let i = 0; i < 60; i++) out.push(m.think());
    return out;
  };
  const a = trace([at(1, 0), at(2, 0), at(3, 0), at(4, 0), at(5, 0)]);
  const b = trace([at(1, 4), at(2, 4), at(3, 4), at(4, 4), at(5, 4)]);
  assert.deepEqual(a, b);
});

test("no blind habit beats a Rival or Captain", () => {
  const habits: ((t: number) => Partial<Pad>)[] = [
    () => ({}),
    (t) => ({ a: t % 0.2 < 0.05 }),
    () => ({ a: true }),
    (t) => ({ b: t % 0.2 < 0.05 }),
    () => ({ x: 1 }),
    (t) => ({ x: 1, a: t % 0.25 < 0.05 }),
    (t) => ({ x: 1, a: t % 0.5 < 0.05, b: t % 0.5 > 0.25 && t % 0.5 < 0.3 }),
  ];
  for (const [n, h] of habits.entries()) {
    const r = rate(12, (i) => {
      const g = new Traps({ seed: "h" + i });
      return play(g, [robot(h), new TrapsMind(g, 1, 0.5, even, "b" + i)]);
    });
    assert.ok(r.wins <= 0.34 && !r.stuck, `habit ${n} vs Rival: win=${r.wins} stuck=${r.stuck}`);
  }
});
