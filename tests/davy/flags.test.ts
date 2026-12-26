import assert from "node:assert/strict";
import { test } from "node:test";
import { Flags, FlagsMind, findLines, rack } from "../../src/app/play/davy/bouts/flags";
import { idlePad } from "../../src/app/play/davy/core/bout";
import { play, rate, robot } from "../davy-lab";

const even = { bold: 0.5, patient: 0.5, sly: 0.5 };
const flags = (rows: number[][]) => rows.map((c, i) => c.map((side, j) => ({ id: 1000 + i * 10 + j, side: side as 0 | 1 })));

test("seeded games repeat and finish in good time", () => {
  const run = () => { const g = new Flags({ seed: "a" }); return play(g, [new FlagsMind(g, 0, 0.5, even, "a"), new FlagsMind(g, 1, 0.5, even, "b")]); };
  assert.deepEqual(run(), run());
  const r = rate(12, (i) => { const g = new Flags({ seed: "t" + i }); return play(g, [new FlagsMind(g, 0, 0.5, even, "a" + i), new FlagsMind(g, 1, 0.5, even, "b" + i)]); });
  assert.equal(r.stuck, 0);
  assert.ok(r.time > 25 && r.time < 75, `${r.time}`);
});
test("lines are found every way, and a fall can score for the other side", () => {
  const at = (c: number, r: number) => ([[0], [1, 0], [1, 1, 0], [1, 1, 1, 0]] as number[][])[c]?.[r] ?? -1;
  assert.deepEqual(findLines(at, 4).map((l) => l.side), [0]);
  const g = new Flags({ seed: "x" });
  g.live = true;
  g.turn = 0;
  g.columns = flags([[1], [1], [1], [0, 1], [], [], []]);
  g.knocks[0] = 1;
  for (let i = 0; i < 240 && !g.score[1]; i++) g.step([{ ...idlePad(), b: i === 1 }, idlePad()]);
  assert.deepEqual(g.score, [0, 1], "knocking your own flag out can hand them the line");
});
test("a slow hand loses the turn", () => {
  const g = new Flags({ seed: "x" });
  g.live = true;
  const first = g.turn;
  while (g.turn === first) g.step([idlePad(), idlePad()]);
  assert.ok(g.time > rack.clock && g.columns.every((c) => !c.length));
});
test("no blind habit beats a Rival", () => {
  const habits = [(t: number) => ({ a: t % 0.2 < 0.05 }), () => ({ a: true }), (t: number) => ({ b: t % 0.2 < 0.05 }), () => ({}), (t: number) => ({ a: t % 0.4 < 0.05, b: t % 0.4 > 0.2 })];
  for (const [n, h] of habits.entries()) {
    const r = rate(8, (i) => { const g = new Flags({ seed: "h" + i }); return play(g, [robot(h), new FlagsMind(g, 1, 0.5, even, "b" + i)]); });
    assert.ok(r.wins <= 0.25 && !r.stuck, `habit ${n}: ${r.wins}`);
  }
});
