import { test } from "node:test";
import { strict as assert } from "node:assert";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { Tug, TugMind, rope } from "../../src/app/play/davy/bouts/tug";
import { fair } from "./fair";

fair({ Game: Tug, Rival: TugMind }, { shortest: 25, longest: 95, more: { mashFast: (t) => ({ a: t % 0.09 < 0.045 }) } });

type Plan = (g: Tug) => [Partial<Pad>, Partial<Pad>];
function beats(n: number, plan: Plan) {
  const g = new Tug({ seed: "drum" });
  g.live = true;
  while (g.beat < n || g.gap - g.next < rope.good + 0.05) {
    const [a, b] = g.phase === "pull" ? plan(g) : [{}, {}];
    g.step([{ ...idlePad(), ...a }, { ...idlePad(), ...b }]);
  }
  return g;
}
const onBeat = (g: Tug) => ({ a: g.next < 0.02 || g.gap - g.next < 0.04 });
test("a heave on the beat drags the anchor", () => {
  assert.ok(beats(2, (g) => [onBeat(g), {}]).x < -10);
});
test("digging in stops a heave and staggers the heaver", () => {
  const g = beats(1, (g) => [onBeat(g), { b: g.next < 0.4 || g.gap - g.next < 0.12 }]);
  assert.equal(g.men[0].act, "stumble");
  assert.ok(g.x > 0);
});
test("digging against nobody loses ground", () => {
  assert.ok(beats(2, () => [{ b: true }, {}]).x > 0);
});
test("a hold from the opening call charges the first real beat", () => {
  const g = beats(1, (g) => [{ a: g.beat === 0 && g.next > 0.02 }, {}]);
  assert.equal(g.men[0].quality, "big");
  assert.ok(g.x < -rope.pull);
});
