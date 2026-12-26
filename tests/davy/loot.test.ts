import { test } from "node:test";
import { strict as assert } from "node:assert";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { Loot, LootMind, banks, hold } from "../../src/app/play/davy/bouts/loot";
import { fair } from "./fair";

fair({ Game: Loot, Rival: LootMind }, { games: 30, shortest: 40, longest: 65, more: { circles: (t) => ({ x: Math.cos(t * 2), y: Math.sin(t * 2), a: t % 0.6 < 0.05 }) } });

const run = (g: Loot, seconds: number, a: (t: number) => Partial<Pad>) => {
  for (let t = 0; t < seconds; t += 1 / 120) g.step([{ ...idlePad(), ...a(t) }, idlePad()]);
};
function room() {
  const g = new Loot({ seed: "hold" });
  g.live = true;
  g.items = [];
  return g;
}
test("a tackle empties the sack, a miss leaves you on the floor", () => {
  const g = room();
  Object.assign(g.men[0], { x: 430, y: 380 });
  Object.assign(g.men[1], { x: 520, y: 380, sack: ["ruby", "crown"] });
  run(g, 0.33, (t) => ({ x: 1, a: t < 0.05 }));
  // The crouch is there to be seen: nothing lands inside a third of a second.
  assert.equal(g.men[1].act, "run");
  run(g, 0.24, () => ({ x: 1 }));
  assert.equal(g.men[1].act, "stun");
  assert.equal(g.men[1].load, 0);
  assert.ok(g.items.length >= 2);
  const miss = room();
  Object.assign(miss.men[0], { x: 330, y: 480 });
  run(miss, 0.72, (t) => ({ x: 1, a: t < 0.05 }));
  assert.equal(miss.men[0].act, "prone");
});
test("loot slows you, banks at your own chest, and pays double in the rush", () => {
  const g = room();
  const light = g.pace(g.men[0]);
  g.men[0].sack = ["crown", "ruby"];
  assert.ok(g.pace(g.men[0]) < light * 0.7);
  Object.assign(g.men[0], banks[0]);
  run(g, 0.7, () => ({}));
  assert.equal(g.score[0], 5);
  g.clock = hold.rush - 1;
  g.men[0].sack = ["ruby"];
  run(g, 0.4, () => ({}));
  assert.equal(g.score[0], 9);
});
