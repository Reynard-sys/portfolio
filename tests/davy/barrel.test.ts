import assert from "node:assert/strict";
import test from "node:test";
import { Barrel, BarrelMind, barrel } from "../../src/app/play/davy/bouts/barrel";
import { TICK, idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { fair } from "./fair";

fair({ Game: Barrel, Rival: BarrelMind }, { more: {
  pulseGrip: (t) => ({ b: t % 1.2 < 0.3 }),
  kickThenGrip: (t) => ({ a: t % 2 < 0.05, b: t % 2 > 0.7 && t % 2 < 1.1 }),
  wiggle: (t) => ({ x: t % 0.5 < 0.25 ? 1 : -1 }),
} });

const run = (bout: Barrel, seconds: number, left: Partial<Pad> = {}, right: Partial<Pad> = {}) => {
  const heard: string[] = [];
  for (let t = 0; t < seconds; t += TICK) {
    bout.step([{ ...idlePad(), ...left }, { ...idlePad(), ...right }]);
    heard.push(...bout.cues.map((c) => c.kind));
    bout.cues.length = 0;
  }
  return heard;
};
const fresh = (spin = 0) => {
  const bout = new Barrel({ seed: "rules" });
  bout.live = true;
  bout.swell.at = 99;
  bout.spin = spin;
  for (const m of bout.men) m.r = -spin;
  return bout;
};

test("running turns the barrel the other way", () => {
  const bout = fresh();
  run(bout, 0.35, { x: -1 });
  assert.ok(bout.spin > 40);
});
test("a kick turns the spin round after a clear wind-up", () => {
  const bout = fresh(200);
  run(bout, 0.1, { a: true });
  assert.equal(bout.men[0].act, "wind");
  assert.ok(bout.spin > 0);
  assert.ok(run(bout, 0.45).includes("kick"));
  assert.ok(bout.spin < -150);
});
test("a kick throws a runner and spares a grip", () => {
  const slide = (b: boolean) => {
    const bout = fresh(260);
    run(bout, 0.05, { a: true });
    for (let i = 0; i < 0.36 / TICK; i++) run(bout, TICK, {}, { x: -0.75 });
    run(bout, 0.3, {}, { b, x: b ? 0 : -0.75 });
    return bout.score[0] ? 999 : Math.abs(bout.men[1].s);
  };
  assert.ok(slide(false) > slide(true) + 40, `${slide(false)} against ${slide(true)}`);
});
test("a grip runs out and leaves them winded", () => {
  const bout = fresh();
  assert.ok(run(bout, 1 / barrel.grip.drain + 0.2, { b: true }).includes("winded"));
});
test("a wind-up can be dropped into a grip", () => {
  const bout = fresh(120);
  run(bout, 0.2, { a: true });
  assert.ok(run(bout, 0.05, { b: true }).includes("feint"));
  assert.ok(bout.spin > 0);
});
test("grabbing on costs breath at once, so gripping at every raised foot runs dry", () => {
  const bout = fresh();
  run(bout, 0.03, { b: true });
  assert.ok(bout.men[0].breath < 1 - barrel.grip.enter + 0.01);
});
