import { test } from "node:test";
import { strict as assert } from "node:assert";
import { NeedleSearch } from "../src/components/portfolio/needleSearch";
import { buildPorts, locateDay } from "../src/components/portfolio/seaChartRoute";

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const run = (needle: NeedleSearch, seconds: number, each?: (pinged: boolean) => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    const pinged = needle.update(1 / 60);
    each?.(pinged);
  }
};
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test("left alone, the needle keeps hunting and listens along new headings", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const needle = new NeedleSearch(seeded(seed));
    let pings = 0;
    let [low, high] = [Infinity, -Infinity];
    run(needle, 20, (pinged) => {
      pings += Number(pinged);
      low = Math.min(low, needle.angle);
      high = Math.max(high, needle.angle);
    });
    assert.ok(pings >= 3, `seed ${seed} listened ${pings} times`);
    assert.ok(high - low > 1, `seed ${seed} only covered ${high - low}`);
  }
});

test("it snaps to whatever lands in the water, pings it once, then goes on searching", () => {
  for (const bearing of [-3, -1.2, 0, 0.7, 3.1]) {
    const needle = new NeedleSearch(seeded(5));
    needle.find(bearing);
    let pings = 0;
    run(needle, 0.9, (pinged) => (pings += Number(pinged)));
    assert.ok(apart(needle.angle, bearing) < 0.12, `missed ${bearing}`);
    assert.equal(pings, 1);
    run(needle, 3);
    assert.equal(needle.mode, "search");
  }
});

test("it follows the pointer the short way round, and loses interest once it stops", () => {
  const needle = new NeedleSearch(seeded(3), 3);
  needle.follow(-3);
  run(needle, 1.2);
  assert.ok(needle.angle > 3 && apart(needle.angle, -3) < 0.12);
  run(needle, 0.5);
  assert.equal(needle.mode, "search");
});

test("slow frames never throw the needle about", () => {
  const needle = new NeedleSearch(seeded(9));
  needle.spin();
  for (let i = 0; i < 200; i++) {
    needle.update(0.05);
    assert.ok(Math.abs(needle.speed) < 60);
  }
});

test("a voyage with no events has no ports and still places today", () => {
  assert.deepEqual(buildPorts([]), []);
  assert.deepEqual(locateDay(2, []), { leg: 0, sailed: 0, route: 0 });
});
