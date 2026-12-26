import assert from "node:assert/strict";
import test from "node:test";
import { Gulls, GullsMind, roost, type Bird } from "../../src/app/play/davy/bouts/gulls";
import { TICK, idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { fair } from "./fair";

fair({ Game: Gulls, Rival: GullsMind }, { more: { roam: (t) => ({ a: t % 0.4 < 0.05, x: Math.sin(t * 3), y: Math.cos(t * 2.3) }) } });

const still = idlePad();
const run = (bout: Gulls, seconds: number, left: Partial<Pad> = {}, right: Partial<Pad> = {}) => {
  for (let t = 0; t < seconds; t += TICK) bout.step([{ ...still, ...left }, { ...still, ...right }]);
};
const only = (at: number, bird: Bird) => {
  const bout = new Gulls({ seed: "rules" });
  bout.live = true;
  Object.assign(bout.perches[at], { bird, state: "up", id: 99, t: 0.3, stay: 3 });
  for (const m of bout.men) m.at = at;
  return bout;
};

test("a gull scores, gold scores more, a parrot costs and stuns", () => {
  for (const [bird, points] of [["gull", 1], ["gold", 3], ["parrot", 0]] as const) {
    const bout = only(4, bird);
    run(bout, 0.35, { a: true });
    assert.equal(bout.score[0], points);
    assert.equal(bout.men[0].act === "stun", bird === "parrot");
  }
});
test("the nearer hammer wins a shared barrel and the other bounces off", () => {
  const bout = only(3, "gull");
  run(bout, 0.32, { a: true }, { a: true });
  assert.deepEqual(bout.score, [1, 0]);
  assert.equal(bout.men[1].act, "stun");
});
test("shooing moves a gull toward the one who shouted", () => {
  const bout = only(4, "gull");
  run(bout, roost.shoo.wind + 0.05, {}, { b: true });
  assert.ok([2, 5, 8].some((i) => bout.perches[i].state === "fly"));
  assert.equal(bout.perches[4].state, "empty");
});
test("a Captain keeps up with the birds", () => {
  let points = 0;
  for (let i = 0; i < 10; i++) {
    const bout = new Gulls({ seed: "alone" + i }), mind = new GullsMind(bout, 1, 0.94, { bold: 0.5, patient: 0.5, sly: 0.5 }, "c" + i);
    bout.live = true;
    while (!bout.verdict) bout.step([still, mind.think()]);
    points += bout.score[1] / 10;
  }
  assert.ok(points > 45, `${points}`);
});
