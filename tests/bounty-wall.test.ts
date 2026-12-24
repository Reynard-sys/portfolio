// Run with: npx tsc tests/bounty-wall.test.ts --outDir build/tests --target es2020 --module commonjs --skipLibCheck && node --test build/tests/tests/bounty-wall.test.js
import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  cameraAt,
  clampCamera,
  layoutWall,
  posterCamera,
  releaseTarget,
  stepPoster,
} from "../src/components/portfolio/bountyWallCamera";

const poster = { w: 327, h: 440 };
const phone = { w: 351, h: 660 };

test("every poster fits on one screen, for any count and any screen", () => {
  const views = [phone, { w: 780, h: 250 }, { w: 1380, h: 740 }, { w: 720, h: 860 }];
  for (const view of views) {
    for (let n = 1; n <= 24; n++) {
      const l = layoutWall(n, poster, view);
      assert.equal(l.cells.length, n);
      for (const c of l.cells) {
        const left = (c.x - l.wall.x) * l.wall.z;
        const top = (c.y - l.wall.y) * l.wall.z;
        assert.ok(left >= -view.w / 2 - 0.5 && left + poster.w * l.wall.z <= view.w / 2 + 0.5);
        assert.ok(top >= -view.h / 2 - 0.5 && top + poster.h * l.wall.z <= view.h / 2 + 0.5);
      }
      assert.ok(l.wall.z < l.nearZoom);
      assert.ok(poster.h * l.nearZoom <= view.h + 0.5);
    }
  }
});

const pull = (l: ReturnType<typeof layoutWall>, view: typeof phone, from: number, x: number, y: number) => {
  const c = posterCamera(l, poster, view, from);
  const at = clampCamera(l, poster, view, { ...c, x: c.x + x, y: c.y + y });
  return releaseTarget(l, poster, view, from, at, { x, y });
};

test("up close, the view never runs past the posters into bare cork", () => {
  for (const view of [phone, { w: 1352, h: 720 }, { w: 780, h: 290 }]) {
    for (let n = 1; n <= 20; n++) {
      const l = layoutWall(n, poster, view);
      const w = (l.cols - 1) * l.pitchX + poster.w;
      const h = (l.rows - 1) * l.pitchY + poster.h;
      l.cells.forEach((cell, i) => {
        const c = posterCamera(l, poster, view, i);
        const over = (at: number, size: number, seen: number) =>
          Math.max(seen / 2 - at * c.z, at * c.z + seen / 2 - size * c.z);
        if (w * c.z > view.w) assert.ok(over(c.x, w, view.w) <= 28.5);
        if (h * c.z > view.h) assert.ok(over(c.y, h, view.h) <= 18.5);
        // The poster itself is always fully in view.
        assert.ok(Math.abs(cell.x + poster.w / 2 - c.x) * c.z <= (view.w - poster.w * c.z) / 2 + 0.5);
        assert.ok(Math.abs(cell.y + poster.h / 2 - c.y) * c.z <= (view.h - poster.h * c.z) / 2 + 0.5);
      });
    }
  }
});

test("swiping sideways visits every poster without a dead end", () => {
  for (const view of [phone, { w: 1352, h: 720 }, { w: 2400, h: 1200 }]) {
    const wall = layoutWall(15, poster, view);
    let at = 0;
    const seen = new Set([at]);
    for (let i = 0; i < 14; i++) {
      at = pull(wall, view, at, wall.pitchX * 0.25, 4);
      seen.add(at);
    }
    assert.equal(seen.size, 15);
  }
  const l = layoutWall(15, poster, phone);
  assert.equal(stepPoster(l, 14, "right"), 14);
  assert.equal(stepPoster(l, 0, "up"), 0);
  assert.equal(stepPoster(l, 0, "down"), l.cols);
});

test("a short last row is still reachable from above", () => {
  const l = layoutWall(5, poster, { w: 1000, h: 900 });
  const above = l.cells.length - 1 - ((l.cells.length - 1) % l.cols) - 1;
  if (above >= 0) assert.ok(stepPoster(l, above, "down") > above);
});

test("a nudge springs back to the same poster", () => {
  const l = layoutWall(15, poster, phone);
  assert.equal(pull(l, phone, 4, l.pitchX * 0.08, 0), 4);
});

test("camera moves start and end exactly where asked and stay finite", () => {
  const a = { x: 500, y: 900, z: 0.3 };
  const b = { x: 160, y: 220, z: 1 };
  assert.deepEqual(cameraAt(a, b, 1), b);
  const start = cameraAt(a, b, 0);
  assert.ok(Math.abs(start.x - a.x) < 1e-9 && start.z === a.z);
  for (let t = 0; t <= 1; t += 0.05) {
    for (const c of [cameraAt(a, b, t), cameraAt(a, { ...b, z: a.z }, t, 0.2)]) {
      assert.ok(Number.isFinite(c.x + c.y + c.z) && c.z > 0);
    }
  }
});
