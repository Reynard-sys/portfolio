import { strict as assert } from "node:assert";
import { test } from "node:test";
import { Escape } from "../src/app/play/escape/engine";
import { deckLights } from "../src/app/play/escape/galleries";
import { exposedSide } from "../src/app/play/escape/terrain";
import { buildPrison, shrines, vessel } from "../src/app/play/escape/world";

test("quay stairs expose only the ten-unit riser and bury the opposite edge", () => {
  const { ledges } = buildPrison(new Set());
  const stairs = ledges.filter((l) => l.w === 24 && l.x >= 2720 && l.x < 2960);
  assert.equal(stairs.length, 10);
  for (const step of stairs) {
    assert.equal(exposedSide(step, ledges, false), 0);
    assert.equal(exposedSide(step, ledges, true), 10);
  }
});

test("continuous stone suppresses caps while temporary and pass-through platforms leave them visible", () => {
  const l = { x: 0, y: 100, w: 90, h: 120 };
  const neighbour = { ...l, x: 90 };
  assert.equal(exposedSide(l, [l, neighbour], true), 0);
  assert.equal(exposedSide(neighbour, [l, neighbour], false), 0);
  for (const other of [
    { ...neighbour, oneWay: true },
    { ...neighbour, moveAxis: "x" as const },
    { ...neighbour, crumble: true },
    { ...neighbour, ice: 3 },
    { ...neighbour, y: -20 },
    { ...neighbour, y: 220 },
  ]) {
    assert.equal(exposedSide(l, [l, other], true), l.h);
  }
});

test("lantern bounce follows each waterline and claimed relics stop emitting light", () => {
  const g = Escape.expedition("Rubber", "illumination");
  const { x, y, floor } = shrines[0];
  assert.ok(deckLights(g).some((lamp) => lamp.x === x && lamp.y === y));
  g.relicLedger[floor] = "collected";
  assert.ok(!deckLights(g).some((lamp) => lamp.x === x && lamp.y === y));
  for (let i = 0; i <= 6; i++) {
    const ship = vessel(i);
    const lights = deckLights(g).filter((lamp) => lamp.radius === 224);
    assert.equal(lights.length, 2);
    assert.ok(lights[0].x < ship.x && lights[1].x > ship.x);
    for (const light of lights) {
      assert.ok(light.y < ship.y && light.y + light.radius > ship.y);
    }
    if (i < 6) g.campaign!.cleared.add(i);
  }
});
