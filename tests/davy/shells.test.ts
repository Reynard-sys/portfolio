import assert from "node:assert/strict";
import test from "node:test";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { Shells, ShellsMind, cups } from "../../src/app/play/davy/bouts/shells";
import { play, rate, robot } from "../davy-lab";

const even = { bold: 0.5, patient: 0.5, sly: 0.5 };
const mind = (g: Shells, side: 0 | 1, skill: number, i: number) => new ShellsMind(g, side, skill, even, `m${side}${i}`);

test("first to three, in time, never stuck", () => {
  const r = rate(30, (i) => {
    const g = new Shells({ seed: "t" + i });
    return play(g, [mind(g, 0, 0.5, i), mind(g, 1, 0.5, i)], 150);
  });
  assert.equal(r.stuck, 0);
  assert.ok(r.time > 22 && r.time < 65, `mean ${r.time}`);
});

test("only the shuffler knows where the pearl is once the cups move", () => {
  for (let i = 0; i < 12; i++) {
    const g = new Shells({ seed: "h" + i }),
      a = mind(g, 0, 0.5, i),
      b = mind(g, 1, 0.5, i);
    g.live = true;
    while (!g.verdict && g.time < 150) {
      g.step([a.think(), b.think()]);
      if ((g.phase === "shuffle" || g.phase === "guess") && !g.tipped) assert.equal(g.where(g.guesser), null);
    }
  }
});

/** Runs a round with the left side shuffling and a still rival. */
function table(seed: string) {
  let n = 0;
  let g = new Shells({ seed });
  while (g.shuffler) g = new Shells({ seed: seed + n++ });
  g.live = true;
  const step = (pad: Partial<Pad>, seconds: number, until?: () => boolean) => {
    const kinds: string[] = [];
    for (let i = 0; i < seconds * 120 && !until?.(); i++) {
      g.step([{ ...idlePad(), ...pad }, idlePad()]);
      kinds.push(...g.cues.map((c) => c.kind));
      g.cues.length = 0;
    }
    return kinds;
  };
  step({}, 4, () => g.phase === "shuffle");
  return { g, step };
}
test("a press on the landing chains faster, an early one slips", () => {
  const { g, step } = table("c");
  step({ a: true }, 0.03);
  const slow = g.move!.for;
  step({}, 2, () => !!g.move && g.move.for - g.move.t < cups.beat * 0.5);
  step({ a: true }, 0.03);
  step({}, 1, () => g.move!.id === 2);
  assert.equal(g.move!.chain, 1);
  assert.ok(g.move!.for < slow);
  step({ a: true }, 0.03);
  assert.ok(step({}, 1).includes("fumble"));
});

test("a fake moves nothing", () => {
  const { g, step } = table("f"),
    before = g.where(0);
  step({ b: true }, 0.03);
  step({}, 1);
  assert.equal(g.where(0), before);
  assert.deepEqual(g.order, [0, 1, 2]);
});

test("no thoughtless pattern beats a Rival", () => {
  const tap = (every: number, off = 0) => (t: number) => (t + off) % every < 0.06;
  const bots: Record<string, (t: number) => Partial<Pad>> = {
    swap: (t) => ({ a: tap(0.2)(t) }),
    hold: () => ({ a: true }),
    fake: (t) => ({ b: tap(0.2)(t) }),
    both: (t) => ({ a: tap(0.6)(t), b: tap(0.6, 0.3)(t) }),
    still: () => ({}),
  };
  for (const [name, f] of Object.entries(bots)) {
    const r = rate(30, (i) => {
      const g = new Shells({ seed: name + i });
      return play(g, [robot(f), mind(g, 1, 0.5, i)], 150);
    });
    assert.equal(r.stuck, 0);
    assert.ok(r.wins < 0.35, `${name} won ${r.wins}`);
  }
});
test("a string of fakes never gets faster", () => {
  const { g, step } = table("f");
  step({ b: true }, 0.03);
  const first = g.move!.for;
  step({}, 2, () => !!g.move && g.move.for - g.move.t < cups.beat * 0.5);
  step({ b: true }, 0.03);
  step({}, 1, () => g.move!.id === 2);
  assert.ok(g.move!.fake && g.move!.for >= first && first > 0.35);
});
