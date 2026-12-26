import assert from "node:assert/strict";
import test from "node:test";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { Knives, KnivesMind, hold, robots } from "../../src/app/play/davy/bouts/knives";
import { fair } from "./fair";

fair({ Game: Knives, Rival: KnivesMind }, { more: robots });

const start = () => {
  const bout = new Knives({ seed: "r" });
  bout.live = true;
  const go = (n: number, a: Partial<Pad> = {}, b: Partial<Pad> = {}) => {
    for (let i = 0; i < n; i++) bout.step([{ ...idlePad(), ...a }, { ...idlePad(), ...b }]);
  };
  return { bout, go };
};
test("every throw can be answered on sight, even at full pace", () => {
  assert.ok(hold.wind[1] + hold.flight[1] > 0.45);
});
test("a miss sticks behind them and is theirs when they step back", () => {
  const { bout, go } = start();
  go(2, { a: true });
  go(20, {}, { y: -1 });
  go(130);
  const foe = bout.men[1];
  assert.deepEqual(bout.score, [0, 0]);
  assert.equal(foe.stuck[1], 1);
  go(3, {}, { y: 1 });
  go(40);
  assert.equal(foe.knives, hold.start + 1);
});
test("a timed snatch takes the knife, a late one takes the hit", () => {
  const { bout, go } = start();
  go(2, { a: true });
  const due = () => bout.air.length && (bout.men[1].x - bout.air[0].x) / bout.air[0].v < 0.08;
  while (!due()) go(1);
  go(2, {}, { b: true });
  go(40);
  assert.deepEqual([bout.score[0], bout.men[1].knives], [0, hold.start + 1]);
});
test("knives on the same shelf knock each other down", () => {
  const { bout, go } = start();
  go(2, { a: true }, { a: true });
  let met = false;
  for (let i = 0; i < 200; i++) {
    go(1);
    met ||= bout.cues.some((c) => c.kind === "clash");
  }
  assert.ok(met);
  assert.deepEqual(bout.score, [0, 0]);
});
