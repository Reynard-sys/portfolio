import assert from "node:assert/strict";
import test from "node:test";
import { Run } from "../src/app/play/escape/breakout/run";
import { deckSpot, FLIGHT, heroGo, moor, seat } from "../src/app/play/escape/breakout/shipArt";

test("the boarding crew stays in frame through the final departure", () => {
  const g = new Run();
  g.teleport(8790, 560);
  for (const width of [270, 375, 520, 960, 1280]) {
    g.camX = g.x - width / 2;
    for (let t = heroGo + FLIGHT; t < 3.8; t += 1 / 60) {
      g.ending = 3.8 - t;
      const ship = moor(g, width, t);
      let previous = g.camX;
      for (let i = 0; i <= 6; i++) {
        const [x, y] = seat(g, i);
        assert.ok(x > previous && x < g.camX + width, `seat ${i} at ${width}px, ${t}s`);
        previous = x;
        const [dx, dy] = deckSpot(i);
        const distance = Math.hypot(x - ship.x, y - ship.y);
        assert.ok(Math.abs(distance - Math.hypot(dx, dy) * ship.scale) < 1e-8);
      }
      assert.ok(seat(g, 6)[1] < seat(g, 5)[1]);
    }
  }
});
