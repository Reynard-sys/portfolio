import assert from "node:assert/strict";
import { test } from "node:test";
import { Fuse, FuseMind, crate } from "../../src/app/play/davy/bouts/fuse";
import { idlePad } from "../../src/app/play/davy/core/bout";
import { play, rate, robot } from "../davy-lab";

const even = { bold: 0.5, patient: 0.5, sly: 0.5 };
const duel = (i: number, a: number, b: number) => { const g = new Fuse({ seed: "f" + i }); return play(g, [new FuseMind(g, 0, a, even, "a" + i), new FuseMind(g, 1, b, even, "b" + i)]); };
const ready = (knots: boolean[]) => {
  const g = new Fuse({ seed: "x" });
  g.live = true;
  while (g.phase !== "turn") g.step([idlePad(), idlePad()]);
  g.turn = 0;
  g.cords = knots.map((knot, i) => ({ id: 500 + i, knot }));
  return g;
};
const tap = (g: Fuse, button: "a" | "b") => { g.step([{ ...idlePad(), [button]: true }, idlePad()]); g.step([idlePad(), idlePad()]); };
const wait = (g: Fuse, seconds: number) => { for (let i = 0; i < seconds * 120; i++) g.step([idlePad(), idlePad()]); };

test("seeded games repeat and finish in good time", () => {
  assert.deepEqual(duel(1, 0.5, 0.5), duel(1, 0.5, 0.5));
  const r = rate(60, (i) => duel(i, 0.5, 0.5));
  assert.equal(r.stuck, 0);
  assert.ok(r.time > 25 && r.time < 75, `${r.time}`);
});
test("a knot takes the next cord too, but costs one cut", () => {
  const g = ready([true, false, false, false, false]);
  tap(g, "a");
  wait(g, crate.snip * 2 + 0.05);
  assert.equal(g.cords.length, 3);
  assert.equal(g.cuts, 1);
  assert.equal(g.turn, 0);
  tap(g, "b");
  assert.equal(g.turn, 1, "stopping hands the knife over");
});
test("a knot next to the trigger is as bad as cutting the trigger", () => {
  const g = ready([true, false]);
  tap(g, "a");
  wait(g, 1.2);
  assert.deepEqual(g.score, [0, 1]);
});
test("a peek is private, once, and does not touch the cords", () => {
  const g = ready([false, true, false, false, false, false, false]);
  tap(g, "b");
  assert.equal(g.seen[0].size, crate.sees);
  assert.equal(g.seen[1].size, 0);
  assert.equal(g.peeks[0], 0);
  assert.equal(g.cords.length, 7);
});
test("no blind habit beats a Rival", () => {
  const habits = [(t: number) => ({ a: t % 0.2 < 0.05 }), () => ({}), (t: number) => ({ b: t % 0.3 < 0.1 }), (t: number) => ({ a: t % 0.6 < 0.1, b: t % 0.6 > 0.3 && t % 0.6 < 0.4 })];
  for (const [n, h] of habits.entries()) {
    const r = rate(50, (i) => { const g = new Fuse({ seed: "h" + i }); return play(g, [robot(h), new FuseMind(g, 1, 0.5, even, "b" + i)]); });
    assert.ok(r.wins < 0.4 && !r.stuck, `habit ${n}: ${r.wins}`);
  }
});
