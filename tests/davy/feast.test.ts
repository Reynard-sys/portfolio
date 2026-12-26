import { test } from "node:test";
import { strict as assert } from "node:assert";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { Feast, FeastMind, menu, table } from "../../src/app/play/davy/bouts/feast";
import { fair } from "./fair";

fair({ Game: Feast, Rival: FeastMind }, { shortest: 28, longest: 66 });

/** Runs an unattended table until the next lid comes off on something worth eating. */
function open() {
  const g = new Feast({ seed: "served" });
  g.live = true;
  while (g.phase !== "open") g.step([idlePad(), idlePad()]);
  return g;
}
const run = (g: Feast, seconds: number, pads: (t: number) => [Partial<Pad>, Partial<Pad>]) => {
  for (let t = 0; t < seconds; t += 1 / 120) {
    const [a, b] = pads(t);
    g.step([{ ...idlePad(), ...a }, { ...idlePad(), ...b }]);
  }
};

test("a slap stops a reaching hand and frees the dish", () => {
  const g = open();
  run(g, 0.25, (t) => [{ a: t < 0.05 }, { b: t > 0.06 && t < 0.1 }]);
  assert.equal(g.men[0].act, "stun");
  assert.equal(g.men[0].mouth, null);
  assert.equal(g.holder, null);
});
test("a feint makes the slap miss", () => {
  const g = open();
  run(g, 0.34, (t) => [{ a: t < 0.03, b: t > 0.05 && t < 0.1 }, { b: t > 0.09 && t < 0.12 }]);
  assert.equal(g.men[1].act, "whiff");
  assert.equal(g.men[0].act, "ready");
});
test("grabbing before the lid lifts hurts, and an uncontested grab feeds you", () => {
  const early = new Feast({ seed: "early" });
  early.live = true;
  run(early, 0.3, (t) => [{ a: t < 0.05 }, {}]);
  assert.equal(early.men[0].act, "bang");
  const g = open();
  run(g, 1, (t) => [{ a: t < 0.05 }, {}]);
  assert.ok(g.men[0].mouth || g.men[0].belly > 0);
  assert.ok(g.men[0].belly < table.goal);
});
test("every hand is out long enough to be slapped on sight", () => {
  assert.ok(table.reach + Math.min(...Object.values(menu).map((d) => d.haul)) - table.slap.wind >= 0.35);
});
test("slapping and waiting is no plan against a Captain: they leave a hand out as bait", () => {
  const g = open();
  run(g, 0.75, (t) => [{ a: t < 0.03, b: t > 0.24 && t < 0.29 }, { b: t > 0.26 && t < 0.3 }]);
  assert.equal(g.men[1].act, "whiff");
  assert.equal(g.men[0].act, "ready");
});
