import { test } from "node:test";
import { strict as assert } from "node:assert";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { Joust, JoustMind, lance } from "../../src/app/play/davy/bouts/joust";
import { fair } from "./fair";
import { play } from "../davy-lab";

fair({ Game: Joust, Rival: JoustMind }, { shortest: 22, longest: 75 });

function pass(plan: (g: Joust) => [Partial<Pad>, Partial<Pad>]) {
  const g = new Joust({ seed: "lists" });
  g.live = true;
  while (g.phase !== "after") {
    const [a, b] = plan(g);
    g.step([{ ...idlePad(), ...a }, { ...idlePad(), ...b }]);
  }
  return g;
}
const drive = (g: Joust) => ({ a: g.phase === "charge" && g.left < lance.lead + 0.005 });

test("a steady lance unseats, a shield at its height stops it", () => {
  assert.equal(pass((g) => [{ y: -1, ...drive(g) }, {}]).score[0], 2);
  const g = pass((g) => [{ y: -1, ...drive(g) }, { y: g.t < 2 ? -1 : 1, b: g.t > 1 && g.t < 1.1 }]);
  assert.equal(g.score[0], 0);
  assert.ok(g.men[0].nextSplit);
});
test("a late switch hides the aim but cannot unseat", () => {
  assert.equal(pass((g) => [{ y: g.left < 0.7 ? 1 : -1, ...drive(g) }, {}]).score[0], 1);
});
test("a lance moved in the last half second glances off, so waiting for their shield pays nothing", () => {
  assert.equal(pass((g) => [{ y: g.left < 0.44 ? 1 : -1, ...drive(g) }, {}]).score[0], 0);
});
test("always aiming at the middle with perfect timing still loses to a Rival", () => {
  let wins = 0;
  for (let i = 0; i < 40; i++) {
    const g = new Joust({ seed: "middle" + i });
    const end = play(g, [{ think: () => ({ ...idlePad(), ...drive(g) }) }, new JoustMind(g, 1, 0.5, { bold: 0.5, patient: 0.5, sly: 0.5 }, "m" + i)]);
    if (end?.winner === 0) wins++;
  }
  assert.ok(wins / 40 < 0.35, `middle won ${wins}`);
});
