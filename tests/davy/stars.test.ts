import assert from "node:assert/strict";
import { test } from "node:test";
import { Stars, StarsMind, chartKey, sky } from "../../src/app/play/davy/bouts/stars";
import { idlePad } from "../../src/app/play/davy/core/bout";
import { play, rate, robot } from "../davy-lab";

const even = { bold: 0.5, patient: 0.5, sly: 0.5 };

function stepFor(g: Stars, seconds: number, p0 = idlePad(), p1 = idlePad()) {
  const ticks = Math.round(seconds * 120);
  for (let i = 0; i < ticks; i++) g.step([p0, p1]);
}

test("seeded games repeat and finish in good time", () => {
  const run = () => {
    const g = new Stars({ seed: "stars-a" });
    return play(g, [new StarsMind(g, 0, 0.5, even, "a"), new StarsMind(g, 1, 0.5, even, "b")]);
  };
  assert.deepEqual(run(), run());
  const r = rate(12, (i) => {
    const g = new Stars({ seed: "st" + i });
    return play(g, [new StarsMind(g, 0, 0.5, even, "a" + i), new StarsMind(g, 1, 0.5, even, "b" + i)]);
  });
  assert.equal(r.stuck, 0);
  assert.ok(r.time > 25 && r.time < 75, `expected 25-75s, got ${r.time.toFixed(1)}s`);
});

test("every round has exactly one matching chart, unique decoys, and escalates to 9 charts", () => {
  const g = new Stars({ seed: "uniq" });
  g.live = true;
  const check = () => {
    const tk = chartKey(g.target);
    const keys = g.charts.map(chartKey);
    const matches = keys.filter((k) => k === tk);
    assert.equal(matches.length, 1, `round ${g.round} should have exactly 1 match`);
    assert.equal(new Set(keys).size, g.totalCharts, `round ${g.round} charts should all be distinct`);
  };
  assert.equal(g.totalCharts, 6);
  check();
  // Drive to 4 total points to verify 9-chart escalation.
  for (let pt = 0; pt < 4; pt++) {
    stepFor(g, sky.deal + 0.05);
    const match = g.charts.findIndex((c) => chartKey(c) === chartKey(g.target));
    g.cursor[0] = match;
    g.step([{ ...idlePad(), a: true }, idlePad()]);
    stepFor(g, sky.show + 0.12);
    check();
  }
  assert.equal(g.totalCharts, 9);
});

test("wrong call locks out for 1.5 s and right call scores a point", () => {
  const g = new Stars({ seed: "lock" });
  g.live = true;
  stepFor(g, sky.deal + 0.05);
  assert.equal(g.phase, "play");

  const tk = chartKey(g.target);
  const wrongIdx = g.charts.findIndex((c) => chartKey(c) !== tk);
  const rightIdx = g.charts.findIndex((c) => chartKey(c) === tk);

  g.cursor[0] = wrongIdx;
  g.step([{ ...idlePad(), a: true }, idlePad()]);
  assert.equal(g.score[0], 0);
  assert.ok(Math.abs(g.lock[0] - sky.lockout) < 0.05, `expected ~1.5s lock, got ${g.lock[0]}`);

  // Calling the right chart while locked out must not score.
  g.cursor[0] = rightIdx;
  stepFor(g, 0.2);
  g.step([{ ...idlePad(), a: true }, idlePad()]);
  assert.equal(g.score[0], 0);

  // After lockout clears, calling the right chart scores and starts the show beat.
  stepFor(g, sky.lockout);
  assert.equal(g.lock[0], 0);
  g.step([{ ...idlePad(), a: true }, idlePad()]);
  assert.equal(g.score[0], 1);
  assert.equal(g.phase, "show");
});

test("B clouds the rival once for 1.5 s and hides charts from visibleChart", () => {
  const g = new Stars({ seed: "cloud" });
  g.live = true;
  stepFor(g, sky.deal + 0.05);
  assert.equal(g.clouds[0], 1);
  assert.notEqual(g.visibleChart(1, 0), null);

  g.step([{ ...idlePad(), b: true }, idlePad()]);
  assert.equal(g.clouds[0], 0);
  assert.ok(Math.abs(g.cloud[1] - sky.cloud) < 0.05);
  assert.equal(g.visibleChart(1, 0), null, "rival cannot read clouded charts");
  assert.notEqual(g.visibleChart(0, 0), null, "caster still sees own charts");

  stepFor(g, sky.cloud + 0.1);
  assert.equal(g.cloud[1], 0);
  assert.notEqual(g.visibleChart(1, 0), null);

  // Second B press does nothing ("once").
  g.step([{ ...idlePad(), b: true }, idlePad()]);
  assert.equal(g.cloud[1], 0);
});

test("no blind habit beats a Rival", () => {
  const habits = [
    (t: number) => ({ a: t % 0.2 < 0.05 }),
    () => ({ a: true }),
    (t: number) => ({ b: t % 0.2 < 0.05 }),
    () => ({}),
    (t: number) => ({ a: t % 0.4 < 0.05, b: t % 0.4 > 0.2 }),
  ];
  for (const [n, h] of habits.entries()) {
    const r = rate(8, (i) => {
      const g = new Stars({ seed: "h" + i });
      return play(g, [robot(h), new StarsMind(g, 1, 0.5, even, "b" + i)]);
    });
    assert.ok(r.wins <= 0.25 && !r.stuck, `habit ${n}: wins=${r.wins} stuck=${r.stuck}`);
  }
});
