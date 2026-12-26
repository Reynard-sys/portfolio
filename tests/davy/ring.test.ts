import assert from "node:assert/strict";
import test from "node:test";
import { Ring, RingMind, ring } from "../../src/app/play/davy/bouts/ring";
import { TICK, idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { fair } from "./fair";

fair({ Game: Ring, Rival: RingMind }, { more: {
  fullRams: (t) => ({ a: t % 0.75 < 0.6 }),
  chargeForward: (t) => ({ x: 1, a: t % 0.9 < 0.3 }),
} });

const run = (bout: Ring, seconds: number, left: Partial<Pad> = {}, right: Partial<Pad> = {}) => {
  const heard: string[] = [];
  for (let t = 0; t < seconds; t += TICK) {
    bout.step([{ ...idlePad(), ...left }, { ...idlePad(), ...right }]);
    heard.push(...bout.cues.map((c) => c.kind));
    bout.cues.length = 0;
  }
  return heard;
};
const fresh = (gap = 60) => {
  const bout = new Ring({ seed: "rules" });
  bout.live = true;
  bout.men[0].x = -gap;
  bout.men[1].x = gap;
  return bout;
};

test("a long charge hits harder than a jab", () => {
  const push = (hold: number) => {
    const bout = fresh();
    run(bout, hold, { a: true });
    run(bout, 0.9);
    return bout.men[1].x;
  };
  assert.ok(push(0.6) > push(0.1) + 60);
});
test("a tired pirate flies further", () => {
  const push = (tired: number) => {
    const bout = fresh(45);
    bout.men[1].tired = tired;
    run(bout, 0.2, { a: true });
    run(bout, 0.5);
    return bout.men[1].x;
  };
  assert.ok(push(50) > push(0) + 40);
});
test("a set shoulder throws the ram back", () => {
  const bout = fresh();
  run(bout, 0.3, { a: true });
  run(bout, 0.06);
  assert.ok(run(bout, 0.4, {}, { b: true }).includes("reflect"));
  assert.ok(bout.men[0].tired > 0 && bout.men[1].tired === 0);
});
test("a charge can be dropped into a brace", () => {
  const bout = fresh(150);
  run(bout, 0.3, { a: true });
  run(bout, 0.05, { a: true, b: true });
  assert.equal(bout.men[0].act, "brace");
});
test("the rim stops feet, and a teeter can be saved by pushing back in", () => {
  const bout = fresh();
  run(bout, 2, { x: -1 });
  assert.equal(bout.score[1], 0);
  bout.men[0].x = -ring.radius - 4;
  bout.men[0].y = 0;
  bout.men[0].kx = -200;
  run(bout, 0.05);
  assert.equal(bout.men[0].act, "teeter");
  assert.ok(run(bout, 0.4, { x: 1 }).includes("saved"));
});
test("slabs shake before they drop, and the ring only gets smaller", () => {
  const bout = new Ring({ seed: "crumble" });
  bout.live = true;
  const first = Math.min(...bout.slabs.map((s) => s.at));
  run(bout, first + 0.1);
  assert.ok(bout.slabs.some((s) => s.state === "shaking"));
  assert.ok(bout.slabs.every((s) => s.state !== "gone"));
  run(bout, ring.warn);
  assert.ok(bout.slabs.some((s) => s.state === "gone"));
});
test("the quickest jab still shows for a third of a second before it goes", () => {
  const bout = fresh();
  assert.ok(!run(bout, 0.02, { a: true }).includes("ram"));
  assert.ok(!run(bout, 0.32).includes("ram"));
  assert.ok(run(bout, 0.06).includes("ram"));
});
