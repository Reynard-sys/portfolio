import assert from "node:assert/strict";
import test from "node:test";
import { Race, RaceMind, race } from "../../src/app/play/davy/bouts/race";
import { TICK, idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { fair } from "./fair";

fair({ Game: Race, Rival: RaceMind }, { more: { steady: (t) => ({ a: t % 0.5 < 0.05 }), slow: (t) => ({ a: t % 1.08 < 0.05 }) } });

const step = (bout: Race, seconds: number, left: (b: Race) => Partial<Pad> = () => ({}), right: (b: Race) => Partial<Pad> = () => ({})) => {
  const heard: string[] = [];
  for (let t = 0; t < seconds; t += TICK) {
    bout.step([{ ...idlePad(), ...left(bout) }, { ...idlePad(), ...right(bout) }]);
    heard.push(...bout.cues.map((c) => c.kind));
    bout.cues.length = 0;
  }
  return heard;
};
const fresh = (clear = true) => {
  const bout = new Race({ seed: "rules" });
  bout.live = true;
  if (clear) bout.hazards = [];
  return bout;
};
const onBeat = (side: 0 | 1) => (b: Race) => {
  const f = b.boats[side].phase % 1;
  return { a: f < 0.06 || f > 0.97 };
};

test("rowing on the beat beats mashing and quickens the beat", () => {
  const bout = fresh();
  let n = 0;
  step(bout, 10, onBeat(0), () => ({ a: n++ % 14 < 6 }));
  const [me, foe] = bout.boats;
  assert.ok(me.x > foe.x * 1.8, `${me.x} against ${foe.x}`);
  assert.ok(me.period < race.beat.fast + 0.03);
});
test("a beat can be rowed only once", () => {
  const bout = fresh();
  step(bout, 0.352);
  assert.ok(step(bout, 0.02, () => ({ a: true })).includes("stroke"));
  step(bout, 0.02);
  assert.ok(step(bout, 0.03, () => ({ a: true })).includes("crab"));
});
test("sitting in the wake fills the surge, clear water does not", () => {
  const wake = (lane: number) => {
    const bout = fresh();
    Object.assign(bout.boats[0], { x: 0, v: 300, lane, y: lane });
    Object.assign(bout.boats[1], { x: 300, v: 300, lane: 1, y: 1 });
    step(bout, 1);
    return bout.boats[0].surge;
  };
  assert.ok(wake(1) > wake(2) + 0.2);
});
test("the leader blocks a boat behind, but not one that is surging", () => {
  const bout = fresh();
  Object.assign(bout.boats[0], { x: 0, v: 420, lane: 1, y: 1, surge: 1 });
  Object.assign(bout.boats[1], { x: 200, v: 200, lane: 1, y: 1 });
  assert.ok(step(bout, 0.5).includes("blocked"));
  assert.ok(step(bout, 0.5, () => ({ b: true })).includes("ram"));
  assert.notEqual(bout.boats[1].lane, 1);
});
test("steering into a rival alongside shoves them over a lane", () => {
  const bout = fresh();
  Object.assign(bout.boats[0], { x: 100, lane: 0, y: 0 });
  Object.assign(bout.boats[1], { x: 100, lane: 1, y: 1 });
  step(bout, 0.1, () => ({ y: 1 }));
  assert.deepEqual(bout.boats.map((b) => b.lane), [1, 2]);
});
test("there is always a lane without a rock", () => {
  for (let i = 0; i < 60; i++) {
    const rocks = new Race({ seed: "lanes" + i }).hazards.filter((h) => h.kind === "rock");
    for (const r of rocks) assert.ok(new Set(rocks.filter((h) => Math.abs(h.x - r.x) < 330).map((h) => h.lane)).size < 3, `seed ${i} at ${r.x}`);
  }
});
