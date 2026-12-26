import assert from "node:assert/strict";
import test from "node:test";
import { Climb, ClimbMind, rig } from "../../src/app/play/davy/bouts/climb";
import { TICK, idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { fair } from "./fair";

fair({ Game: Climb, Rival: ClimbMind });

const still = idlePad();
const run = (bout: Climb, seconds: number, left: Partial<Pad> = {}, right: Partial<Pad> = {}) => {
  for (let t = 0; t < seconds; t += TICK) bout.step([{ ...still, ...left }, { ...still, ...right }]);
};
const fresh = () => {
  const bout = new Climb({ seed: "rules" });
  bout.live = true;
  return bout;
};

test("a hand that grabs too soon slips, one on the beat climbs", () => {
  const bout = fresh();
  run(bout, TICK, { a: true });
  run(bout, 0.1);
  run(bout, TICK, { a: true });
  assert.equal(bout.men[0].act, "slip");
  const good = fresh();
  run(good, TICK, { a: true });
  run(good, good.men[0].beat - TICK);
  run(good, 0.2, { a: true });
  assert.ok(good.men[0].h > rig.pull.good * 1.8);
});
test("a kick lands on the rope it was aimed at, and swinging away beats it", () => {
  for (const flee of [false, true]) {
    const bout = fresh(),
      [me, foe] = bout.men;
    me.rope = foe.rope = 1;
    me.h = 800;
    foe.h = 640;
    me.cool = 0;
    run(bout, 0.05, { b: true });
    run(bout, 0.12);
    run(bout, 0.5, {}, { x: flee ? 1 : 0 });
    assert.equal(foe.h < 560, !flee);
  }
});
test("a yard only lets you through where it is open", () => {
  const bout = fresh(),
    yard = bout.yards[0],
    me = bout.men[0];
  me.rope = yard.open.indexOf(false);
  bout.men[1].rope = yard.open.indexOf(true);
  me.h = yard.h - 60;
  run(bout, 0.3, { a: true });
  assert.ok(me.h < yard.h && me.stuck);
});
