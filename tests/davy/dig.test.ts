import assert from "node:assert/strict";
import { test } from "node:test";
import { Dig, DigMind, heatOf, middle, sand } from "../../src/app/play/davy/bouts/dig";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { play, rate, robot } from "../davy-lab";

const even = { bold: 0.5, patient: 0.5, sly: 0.5 };
const duel = (i: number, a: number, b: number) => { const g = new Dig({ seed: "d" + i }); return play(g, [new DigMind(g, 0, a, even, "a" + i), new DigMind(g, 1, b, even, "b" + i)]); };
const run = (g: Dig, seconds: number, left: Partial<Pad> = {}, right: Partial<Pad> = {}) => { for (let i = 0; i < seconds * 120; i++) g.step([{ ...idlePad(), ...left }, { ...idlePad(), ...right }]); };
const hunt = () => { const g = new Dig({ seed: "x" }); g.live = true; while (g.phase !== "hunt") run(g, 0.01); return g; };

test("seeded games repeat and finish in good time", () => {
  assert.deepEqual(duel(1, 0.5, 0.5), duel(1, 0.5, 0.5));
  const r = rate(16, (i) => duel(i, 0.5, 0.5));
  assert.equal(r.stuck, 0);
  assert.ok(r.time > 25 && r.time < 75, `${r.time}`);
});
test("readings are bands, not distances", () => {
  assert.deepEqual([0, 1, 2, 3, 6].map((c) => heatOf(c, 0)), [3, 2, 1, 0, 0]);
});
test("finding the chest is not having it: a shove takes the haul away", () => {
  const g = hunt();
  const at = middle(g.buried);
  Object.assign(g.men[0], { x: at.x, y: at.y });
  Object.assign(g.men[1], { x: at.x + 60, y: at.y, fx: -1, fy: 0 });
  run(g, 0.02, { a: true });
  while (g.men[0].act !== "haul") run(g, 0.01);
  run(g, 0.3);
  run(g, 0.02, {}, { b: true });
  run(g, 0.3);
  // The dropped shoulder is there to be seen before anything lands.
  assert.equal(g.men[0].act, "haul");
  run(g, 0.2);
  assert.equal(g.men[0].act, "stun");
  assert.deepEqual(g.score, [0, 0]);
  assert.equal(g.chest, g.buried);
});
test("heels in turn a shove away, so standing over a digger is no plan", () => {
  const g = hunt();
  Object.assign(g.men[0], { x: 0, y: 150 });
  Object.assign(g.men[1], { x: 60, y: 150, fx: -1, fy: 0 });
  g.buried = 53;
  run(g, 0.05, { a: true });
  run(g, 0.02, {}, { b: true });
  run(g, 0.25);
  run(g, 0.03, { b: true });
  run(g, 0.2);
  assert.equal(g.men[1].act, "stun");
  assert.notEqual(g.men[0].act, "stun");
});
test("a beach nobody can read gives clues by itself", () => {
  const g = hunt();
  run(g, sand.help + 1);
  assert.equal(g.holes.size, 1);
});
test("the rival never looks at the buried chest", () => {
  // Same seed, chest moved after the first plan: the first target must not change.
  const goal = (cell: number) => { const g = hunt(); g.buried = cell; const m = new DigMind(g, 1, 1, even, "m"); for (let i = 0; i < 90; i++) m.think(); return (m as unknown as { goal: number }).goal; };
  assert.equal(goal(3), goal(50));
});
test("no blind habit beats a Rival", () => {
  const habits = [(t: number) => ({ a: t % 0.2 < 0.05 }), () => ({}), (t: number) => ({ b: t % 0.2 < 0.05 }), (t: number) => ({ x: Math.sin(t * 2), y: Math.sin(t * 1.3), a: t % 0.6 < 0.1, b: t % 1.1 < 0.1 })];
  for (const [n, h] of habits.entries()) {
    const r = rate(8, (i) => { const g = new Dig({ seed: "h" + i }); return play(g, [robot(h), new DigMind(g, 1, 0.5, even, "b" + i)]); });
    assert.ok(r.wins <= 0.13 && !r.stuck, `habit ${n}: ${r.wins}`);
  }
});
