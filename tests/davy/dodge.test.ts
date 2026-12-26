import assert from "node:assert/strict";
import test from "node:test";
import { Dodge, DodgeMind, top } from "../../src/app/play/davy/bouts/dodge";
import { TICK, idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { play } from "../davy-lab";
import { even, fair } from "./fair";

fair({ Game: Dodge, Rival: DodgeMind }, { longest: 100 });

const still = idlePad();
const fresh = () => {
  const bout = new Dodge({ seed: "rules" });
  bout.live = true;
  bout.next = 99;
  return bout;
};
/** Bring one arm round to the left fighter with nothing else going on. */
const pass = (kind: 0 | 1, pad: (due: number) => Partial<Pad>) => {
  const bout = fresh(),
    me = bout.men[0];
  bout.drive = 1;
  bout.spars[0].live = kind === 0;
  bout.spars[1].live = kind === 1;
  bout.time = kind ? 6 : 0;
  const arm = bout.spars[kind];
  arm.way = 1;
  arm.a = me.at - 1.6;
  for (let t = 0; t < 1.3; t += TICK) bout.step([{ ...still, ...pad(bout.due(arm, me.at)) }, still]);
  return me.hearts;
};

test("jump the low arm, duck the high one, and nothing else works", () => {
  const jump = (due: number) => ({ a: due < 0.2 && due > 0.15 }),
    duck = (due: number) => ({ b: due < 0.3 || due > 1.5 });
  assert.equal(pass(0, jump), top.hearts);
  assert.equal(pass(1, duck), top.hearts);
  assert.equal(pass(0, duck), top.hearts - 1);
  assert.equal(pass(1, jump), top.hearts - 1);
});
test("holding down is not a place to live: the knees give out until it is pressed again", () => {
  assert.equal(pass(1, () => ({ b: true })), top.hearts - 1);
  const bout = fresh();
  bout.spars[0].live = false;
  for (let t = 0; t < 2; t += TICK) bout.step([{ ...still, b: true }, still]);
  assert.equal(bout.men[0].act, "stand");
});
test("a shove needs a run-up that can be seen", () => {
  const bout = fresh();
  bout.spars[0].live = false;
  bout.men[0].at = bout.men[1].at + top.body * 2;
  bout.men[0].cool = 0;
  for (let t = 0; t < 0.33; t += TICK) bout.step([{ ...still, x: 1 }, still]);
  assert.notEqual(bout.men[1].act, "stagger");
  for (let t = 0; t < 0.05; t += TICK) bout.step([{ ...still, x: 1 }, still]);
  assert.equal(bout.men[1].act, "stagger");
});
test("a shove moves a standing rival and bounces off a braced one", () => {
  for (const brace of [false, true]) {
    const bout = fresh();
    bout.spars[0].live = false;
    const [me, foe] = bout.men,
      from = foe.at;
    me.cool = 0;
    for (let t = 0; t < 1; t += TICK) bout.step([{ ...still, x: 1 }, { ...still, b: brace }]);
    assert.equal(Math.abs(foe.at - from) > 0.25, !brace);
  }
});
test("pushing pays: a pirate who shoves beats one who only dodges", () => {
  let wins = 0;
  for (let i = 0; i < 60; i++) {
    const bout = new Dodge({ seed: "bold" + i });
    if (play(bout, [new DodgeMind(bout, 0, 0.6, { ...even, bold: 1 }, "a" + i), new DodgeMind(bout, 1, 0.6, { ...even, bold: 0 }, "b" + i)])?.winner === 0) wins++;
  }
  assert.ok(wins > 30, `${wins} of 60`);
});
