import assert from "node:assert/strict";
import test from "node:test";
import { beatBar, sweep, type TimingBar } from "../../src/app/play/davy/core/timing";
import { Hands } from "../../src/app/play/davy/core/input";
import { race } from "../../src/app/play/davy/bouts/race";
import { rope } from "../../src/app/play/davy/bouts/tug";
import { lance } from "../../src/app/play/davy/bouts/joust";
import { rig } from "../../src/app/play/davy/bouts/climb";

function check(bar: TimingBar, off: number, good: number, perfect: number) {
  assert.ok(bar.target > bar.good && bar.target + bar.good < 1);
  assert.ok(bar.marker >= 0 && bar.marker <= 1);
  const distance = Math.abs(bar.marker - bar.target);
  assert.equal(distance <= bar.good, Math.abs(off) <= good);
  assert.equal(distance <= bar.perfect, Math.abs(off) <= perfect);
}

test("row and heave targets stay aligned through early and late hits as tempo changes", () => {
  for (const [rules, tail, slow, fast] of [
    [race, 0.15, race.beat.slow, race.beat.fast],
    [rope, 0.25, rope.slow, rope.quick],
  ] as const) {
    for (const period of [slow, fast]) for (const beat of [1, 2, 15]) {
      for (const off of [-0.1, -0.08, -0.04, 0, 0.04, 0.08, 0.1]) {
        const bar = beatBar(beat + off / period, period, beat - 1, tail, rules);
        assert.equal(bar.prompt, undefined);
        check(bar, off, rules.good, rules.perfect);
      }
      assert.equal(beatBar(beat, period, beat, tail, rules).prompt, "Hit");
    }
    assert.ok(beatBar(2, fast, 1, tail, rules).target < beatBar(2, slow, 1, tail, rules).target);
  }
});

test("the joust and climb markers cross the diamond at the ideal input time", () => {
  for (const off of [-0.1, -0.07, -0.03, 0, 0.03, 0.07, 0.1]) {
    check(sweep(off, lance.driveWindow - lance.lead, lance.lead, lance), off, lance.good, lance.perfect);
    for (const beat of rig.beat) {
      check(sweep(off, beat, 0.16, { good: rig.good, perfect: rig.clean }), off, rig.good, rig.clean);
    }
  }
});

test("a quick click counts once, held clicks survive other fingers and clear on pause", () => {
  const hands = new Hands(new EventTarget() as Window);
  hands.clickDown(1);
  hands.clickUp(1);
  assert.equal(hands.read().a, true);
  assert.equal(hands.read().a, false);
  hands.clickDown(2);
  hands.clickUp(3);
  assert.equal(hands.read().a, true);
  assert.equal(hands.read().a, true);
  hands.clear();
  assert.equal(hands.read().a, false);
  hands.dispose();
});
