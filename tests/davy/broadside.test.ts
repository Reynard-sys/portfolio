import assert from "node:assert/strict";
import test from "node:test";
import { Broadside, BroadsideMind, guns, powerAt } from "../../src/app/play/davy/bouts/broadside";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { play, rate, robot } from "../davy-lab";

const even = { bold: 0.5, patient: 0.5, sly: 0.5 };
const mind = (g: Broadside, side: 0 | 1, skill: number, i: number) => new BroadsideMind(g, side, skill, even, `m${side}${i}`);
const run = (g: Broadside, pad: Partial<Pad>, seconds: number) => {
  const cues: string[] = [];
  for (let i = 0; i < seconds * 120; i++) {
    g.step([{ ...idlePad(), ...pad }, idlePad()]);
    cues.push(...g.cues.map((c) => c.kind));
    g.cues.length = 0;
  }
  return cues;
};

test("a duel ends inside the clock plus a little sudden death", () => {
  const r = rate(24, (i) => {
    const g = new Broadside({ seed: "t" + i });
    return play(g, [mind(g, 0, 0.5, i), mind(g, 1, 0.5, i)], 100);
  });
  assert.equal(r.stuck, 0);
  assert.ok(r.time > 25 && r.time < 65, `mean ${r.time}`);
});

test("power swings up and back, and a shot costs a reload", () => {
  assert.equal(powerAt(0), 0);
  assert.ok(powerAt(guns.charge) > 0.99 && powerAt(guns.charge * 1.5) < 0.51);
  const g = new Broadside({ seed: "r" });
  g.live = true;
  assert.ok(run(g, { a: true }, 0.3).includes("charge"));
  assert.ok(run(g, {}, 0.05).includes("fire"));
  assert.ok(g.ships[0].load > 0);
  assert.ok(!run(g, { a: true }, 0.5).includes("charge"));
});

test("grapeshot takes a ball out of the air, then has to be readied again", () => {
  const g = new Broadside({ seed: "g" });
  g.live = true;
  const at = g.screen(g.ships[0]);
  g.balls.push({ id: 99, side: 1, x: at.x + 60, y: at.y - 40, vx: -200, vy: 100, chain: false, trail: [[at.x, at.y]], age: 0 });
  assert.ok(run(g, { b: true }, 0.1).includes("shot-down"));
  assert.equal(g.ships[0].hull, guns.hull);
  run(g, {}, 0.2);
  assert.ok(!run(g, { b: true }, 0.1).includes("grape"));
});

test("a steep ball goes through the deck for two", () => {
  const g = new Broadside({ seed: "p" });
  g.live = true;
  const s = g.ships[1];
  g.balls.push({ id: 98, side: 0, x: s.x + 40, y: 260, vx: 10, vy: 500, chain: false, trail: [[0, 0]], age: 0 });
  run(g, {}, 0.4);
  assert.equal(s.hull, guns.hull - 2);
});

test("no thoughtless pattern beats a Rival", () => {
  const bots: Record<string, (t: number) => Partial<Pad>> = {
    mash: (t) => ({ a: t % 0.2 < 0.1 }),
    hold: () => ({ a: true }),
    block: (t) => ({ b: t % 0.2 < 0.1 }),
    both: (t) => ({ a: t % 1 < 0.5, b: t % 1 > 0.5 }),
    still: () => ({}),
  };
  for (const [name, f] of Object.entries(bots)) {
    const r = rate(16, (i) => {
      const g = new Broadside({ seed: name + i });
      return play(g, [robot(f), mind(g, 1, 0.5, i)], 100);
    });
    assert.ok(r.wins < 0.35, `${name} won ${r.wins}`);
  }
});
