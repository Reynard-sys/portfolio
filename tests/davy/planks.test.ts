import assert from "node:assert/strict";
import test from "node:test";
import { Planks, PlanksMind, planks, ways } from "../../src/app/play/davy/bouts/planks";
import { TICK, idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { play } from "../davy-lab";
import { even, fair } from "./fair";

fair({ Game: Planks, Rival: PlanksMind }, { more: { march: (t) => ({ x: t % 2 < 1 ? 1 : -1, a: t % 0.9 < 0.05 }) } });

const run = (bout: Planks, seconds: number, left: Partial<Pad> = {}, right: Partial<Pad> = {}) => {
  const heard: string[] = [];
  for (let t = 0; t < seconds; t += TICK) {
    bout.step([{ ...idlePad(), ...left }, { ...idlePad(), ...right }]);
    heard.push(...bout.cues.map((c) => c.kind));
    bout.cues.length = 0;
  }
  return heard;
};
const fresh = (a: [number, number] = [1, 2], b: [number, number] = [5, 3]) => {
  const bout = new Planks({ seed: "rules" });
  bout.live = true;
  for (const p of bout.deck) { p.iron = false; p.life = 1; }
  [a, b].forEach(([x, y], i) => Object.assign(bout.men[i], { x, y, fromX: x, fromY: y }));
  return bout;
};

test("a plank breaks after it is left, and under anyone who waits", () => {
  const bout = fresh();
  run(bout, 0.05, { x: 1 });
  run(bout, planks.step + planks.drop);
  assert.ok(bout.at(1, 2)!.gone);
  assert.ok(run(bout, planks.bear.fresh + 0.2).includes("slip"));
});
test("a shove down the line sends them two planks, or into the gap", () => {
  const safe = fresh([1, 2], [3, 2]);
  run(safe, 0.05, { a: true });
  assert.ok(run(safe, 0.8).includes("hit"));
  assert.equal(safe.men[1].x, 5);
  const gap = fresh([1, 2], [3, 2]);
  gap.at(5, 2)!.gone = true;
  run(gap, 0.05, { a: true });
  run(gap, 0.8);
  assert.equal(gap.score[0], 1);
});
test("the lip of the deck catches a long slide once", () => {
  const bout = fresh([3, 2], [5, 2]);
  run(bout, 0.05, { a: true });
  run(bout, 0.8);
  assert.deepEqual([bout.men[1].x, bout.score[0]], [6, 0]);
});
test("a shove can be stepped off, and leaves them on a tired plank", () => {
  const bout = fresh([1, 2], [3, 2]);
  run(bout, 0.2, { a: true });
  const heard = [...run(bout, 0.05, {}, { y: 1 }), ...run(bout, 0.3)];
  assert.ok(heard.includes("miss") && !heard.includes("hit"));
});
test("a leap clears one gap and then needs time", () => {
  const bout = fresh();
  bout.at(2, 2)!.gone = true;
  run(bout, 0.05, { x: 1, b: true });
  run(bout, planks.leap.air + 0.02);
  assert.equal(bout.men[0].x, 3);
  assert.equal(bout.score[1], 0);
  run(bout, 0.05, { x: 1, b: true });
  assert.notEqual(bout.men[0].act, "leap");
});
test("feet never walk into a gap", () => {
  const bout = fresh();
  bout.at(2, 2)!.gone = true;
  run(bout, 0.3, { x: 1 });
  assert.equal(bout.men[0].x, 1);
});
test("waiting out every plank is not a plan", () => {
  // Stands until the wood is about to go, then takes the step with most ways on. Never attacks.
  const slow = (g: Planks) => ({ think: () => {
    const m = g.men[0], here = g.at(m.x, m.y), pad = idlePad();
    if (m.act !== "stand" || !here || (here.wear < g.bear(0) * 0.8 && !(here.wave > 0 && here.wave < 0.7))) return pad;
    let best = -1;
    for (const [dx, dy] of ways) {
      if (!g.floor(m.x + dx, m.y + dy) || g.at(m.x + dx, m.y + dy)!.doom) continue;
      const on = ways.filter(([p, q]) => g.floor(m.x + dx + p, m.y + dy + q)).length;
      if (on > best) { best = on; pad.x = dx; pad.y = dy; }
    }
    if (best < 0) Object.assign(pad, { x: m.fx, y: m.fy, b: true });
    return pad;
  } });
  let wins = 0;
  for (let i = 0; i < 30; i++) {
    const g = new Planks({ seed: "wait" + i });
    if (play(g, [slow(g), new PlanksMind(g, 1, 0.5, even, "w" + i)])?.winner === 0) wins++;
  }
  assert.ok(wins < 10, `won ${wins} of 30`);
});
