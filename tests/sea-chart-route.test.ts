import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readdirSync, statSync } from "node:fs";
import { SEA_CHART_DATED_EVENTS } from "../src/components/portfolio/portfolioData";
import { SEA_ISLANDS } from "../src/components/portfolio/seaChartIslands";
import {
  buildLane,
  buildPorts,
  locate,
  locateDay,
  pointOnLeg,
  statusLabel,
  type Dock,
} from "../src/components/portfolio/seaChartRoute";

const ports = buildPorts(SEA_CHART_DATED_EVENTS);
const docks: Dock[] = ports.map((_, i) => ({
  x: i % 2 ? 400 : 600,
  y: 300 + i * 640,
  focusY: 280 + i * 640,
  bend: { x: 500, y: 620 + i * 640 },
}));

test("ports carry a readable date and evenly spaced stops", () => {
  assert.deepEqual([ports[0].month, ports[0].day], ["Dec", "1"]);
  assert.deepEqual(ports.map((p) => p.progress), [0, 0.25, 0.5, 0.75, 1]);
});

test("every island an event can pick has a day, night and surf picture", () => {
  const dir = new URL("../public/textures/", import.meta.url);
  const keys = Object.keys(SEA_ISLANDS);
  for (const key of keys) {
    for (const kind of ["", "-night", "-surf"]) {
      const file = new URL(`scene-isle-${key}${kind}.webp`, dir);
      assert.ok(existsSync(file) && statSync(file).size > 1000, `missing scene-isle-${key}${kind}.webp`);
    }
  }
  const drawn = readdirSync(dir).filter((f) => /^scene-isle-[a-z0-9]+\.webp$/.test(f));
  assert.equal(drawn.length, keys.length, "a rendered island is missing from SEA_ISLANDS");
  assert.equal(new Set(Object.values(SEA_ISLANDS)).size, keys.length);
  for (const event of SEA_CHART_DATED_EVENTS) assert.ok(event.island in SEA_ISLANDS, event.id);
});

test("the ship is docked at every stop and at sea between them", () => {
  ports.forEach((port, i) => {
    const at = locate(port.progress, ports);
    assert.equal(at.docked, i);
    assert.equal(at.day, port.dayNumber);
  });
  assert.equal(locate(0.125, ports).docked, -1);
  assert.equal(locate(0.125, ports).day, 2);
  assert.equal(locate(-1, ports).docked, 0);
  assert.equal(locate(9, ports).docked, 4);
});

test("the voyage only ever moves forward", () => {
  let last = -1;
  for (let p = 0; p <= 1; p += 0.005) {
    const { route } = locate(p, ports);
    assert.ok(route >= last - 1e-9);
    last = route;
  }
});

test("each leg starts and ends at its docks and sails at an even speed", () => {
  const lane = buildLane(docks);
  assert.equal(lane.legs.length, 4);
  lane.legs.forEach((leg, i) => {
    assert.deepEqual(pointOnLeg(leg, 0), { x: docks[i].x, y: docks[i].y });
    const end = pointOnLeg(leg, 1);
    assert.ok(Math.hypot(end.x - docks[i + 1].x, end.y - docks[i + 1].y) < 1e-6);
    const total = leg.run[leg.run.length - 1];
    // Follow the curve itself: a straight line across a bend is shorter than the sail.
    const sailed = (from: number, to: number) => {
      let sum = 0;
      for (let k = 0; k < 200; k++) {
        const [a, b] = [k, k + 1].map((n) => pointOnLeg(leg, from + ((to - from) * n) / 200));
        sum += Math.hypot(b.x - a.x, b.y - a.y);
      }
      return sum / total;
    };
    for (let k = 0; k < 10; k++) assert.ok(Math.abs(sailed(k / 10, (k + 1) / 10) - 0.1) < 0.0005);
  });
});

test("today sits between the first two ports", () => {
  assert.deepEqual(locateDay(2, ports), { leg: 0, sailed: 0.5, route: 0.125 });
  assert.equal(locateDay(0, ports).route, 0);
  assert.equal(locateDay(99, ports).route, 1);
});

test("status follows the calendar", () => {
  assert.deepEqual(ports.map((p) => statusLabel(p, 2)), ["Attended", "Hosting", "Going", "Confirmed", "Going"]);
  assert.ok(ports.every((p) => statusLabel(p, 99) === "Attended"));
});
