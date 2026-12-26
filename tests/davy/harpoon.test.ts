import assert from "node:assert/strict";
import test from "node:test";
import { Harpoon, HarpoonMind, catches, handOf, type Fish } from "../../src/app/play/davy/bouts/harpoon";
import { TICK, idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { fair } from "./fair";

fair({ Game: Harpoon, Rival: HarpoonMind }, { more: { fullThrows: (t) => ({ a: t % 1 < 0.6 }), sweep: (t) => ({ a: t % 0.7 < 0.35, y: Math.sin(t * 2) }) } });

const still = idlePad();
const run = (bout: Harpoon, seconds: number, left: Partial<Pad> = {}, right: Partial<Pad> = {}) => {
  for (let t = 0; t < seconds; t += TICK) bout.step([{ ...still, ...left }, { ...still, ...right }]);
};
const alone = (kind: Fish["kind"]) => {
  const bout = new Harpoon({ seed: "rules" });
  bout.live = true;
  const f = bout.fish[0];
  bout.fish.length = 1;
  Object.assign(f, { kind, x: 300, y: 140, lane: 140, pace: 0, sway: 0 });
  const hand = handOf(0);
  bout.men[0].angle = Math.atan2(140 - hand.y, 300 - hand.x);
  return { bout, f };
};

test("a throw hooks a fish and reeling it in scores its worth", () => {
  const { bout, f } = alone("big");
  run(bout, 0.3, { a: true });
  run(bout, 0.8);
  assert.equal(f.held, 0);
  run(bout, 3);
  assert.ok(bout.score[0] >= catches.big.worth);
});
test("a harpoon through a rival's catch steals it", () => {
  const { bout, f } = alone("big");
  const foe = bout.men[1];
  foe.act = "reel";
  foe.prey = f;
  foe.tip = { x: 300, y: 140 };
  f.held = 1;
  // Aim where it is being hauled to, not where it is.
  const hand = handOf(0);
  bout.men[0].angle = Math.atan2(108 - hand.y, 352 - hand.x);
  run(bout, 0.25, { a: true });
  run(bout, 0.5);
  assert.equal(f.held, 0);
  assert.equal(foe.prey, null);
});
test("an octopus costs time and scores nothing", () => {
  const { bout } = alone("octopus");
  run(bout, 0.3, { a: true });
  run(bout, 0.6);
  assert.equal(bout.men[0].act, "ink");
  assert.equal(bout.score[0], 0);
});
