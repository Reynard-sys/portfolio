import { test } from "node:test";
import { strict as assert } from "node:assert";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { Grip, GripMind, arm } from "../../src/app/play/davy/bouts/grip";
import { fair } from "./fair";

fair({ Game: Grip, Rival: GripMind }, { shortest: 25, longest: 80, more: { rolls: (t) => ({ x: t % 0.6 < 0.3 ? 1 : 0 }) } });

function run(seconds: number, pads: (t: number) => [Partial<Pad>, Partial<Pad>]) {
  const g = new Grip({ seed: "barrel" });
  g.live = true;
  while (g.phase !== "grip") g.step([idlePad(), idlePad()]);
  const kinds: string[] = [];
  g.cues.length = 0;
  while (g.t < seconds) {
    const [a, b] = pads(g.t);
    g.step([{ ...idlePad(), ...a }, { ...idlePad(), ...b }]);
    kinds.push(...g.cues.map((c) => c.kind));
    g.cues.length = 0;
  }
  return { g, kinds };
}
const at = (t: number, from: number, to = from + 0.05) => t > from && t < to;

test("surge, roll and lock each beat one another", () => {
  const surged = run(0.8, (t) => [{ a: at(t, 0.05) }, { x: at(t, 0.2, 0.3) ? 1 : 0 }]);
  assert.ok(surged.kinds.includes("push") && surged.g.x > 0.3, "surge beats roll");
  const locked = run(0.8, (t) => [{ a: at(t, 0.05) }, { b: at(t, 0.2, 0.7) }]);
  assert.ok(locked.kinds.includes("held") && locked.g.x < 0, "lock beats surge");
  const rolled = run(0.8, (t) => [{ x: at(t, 0.2, 0.3) ? 1 : 0 }, { b: at(t, 0.05, 0.7) }]);
  assert.ok(rolled.kinds.includes("unlock") && rolled.g.x > 0, "roll beats lock");
});
test("a surge can still turn into a roll", () => {
  const { kinds } = run(0.9, (t) => [{ a: at(t, 0.05), x: at(t, 0.27, 0.35) ? 1 : 0 }, { b: at(t, 0.2, 0.8) }]);
  assert.ok(kinds.includes("swap") && kinds.includes("unlock"));
});
test("a feint draws a lock out, and the lock stays shut long enough to be rolled", () => {
  assert.ok(arm.lock.least >= 0.4 && arm.roll.wind >= 0.35);
  const { g } = run(0.3, (t) => [{ b: t < 0.05 }, {}]);
  assert.equal(g.men[0].act, "lock");
});
