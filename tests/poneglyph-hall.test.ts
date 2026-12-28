// Run with: npx tsc tests/poneglyph-hall.test.ts --outDir build/tests --target es2020 --module commonjs --skipLibCheck && node --test build/tests/tests/poneglyph-hall.test.js
import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  between,
  descent,
  eye,
  faceLayout,
  faceOf,
  layoutHall,
  poseFor,
  REACH,
  rowOf,
  settle,
  sunk,
} from "../src/components/portfolio/poneglyphHallLayout";

const screens = [
  { w: 390, h: 844 }, { w: 320, h: 568 }, { w: 844, h: 390 }, { w: 768, h: 1024 },
  { w: 1024, h: 768 }, { w: 1440, h: 900 }, { w: 2560, h: 1300 },
];
const near = (a: number, b: number, by = 0.01) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test("the stones you stand at are whole and on screen, for any count and any screen", () => {
  for (const view of screens)
    for (const n of [1, 2, 3, 4, 5, 14, 41]) {
      const l = layoutHall(view, n);
      for (let row = 0; row <= l.rows; row++)
        for (const i of row === l.rows ? [n] : rowOf(l, row)) {
          const r = faceOf(l, i, row)!;
          near(r.w, l.stone.w);
          assert.ok(r.x >= 0 && r.x + r.w <= view.w && r.y >= 0 && r.y + r.h <= view.h, `${view.w}x${view.h} #${i}`);
        }
    }
});

test("every event stands in exactly one row", () => {
  for (const view of screens)
    for (let n = 1; n < 20; n++) {
      const l = layoutHall(view, n);
      const all = Array.from({ length: l.rows }, (_, r) => rowOf(l, r)).flat();
      assert.deepEqual(all, Array.from({ length: n }, (_, i) => i));
      assert.deepEqual(rowOf(l, l.rows), []);
    }
});

test("the next row shows its titles over the one in front", () => {
  for (const view of screens) {
    const l = layoutHall(view, 14);
    const front = faceOf(l, 0, 0)!;
    const next = faceOf(l, l.per, 0)!;
    assert.ok(front.y - next.y > next.h * 0.12);
  }
});

test("a pose put back on screen gives the rectangle it was made from", () => {
  const l = layoutHall({ w: 1440, h: 900 }, 8);
  const page = { x: 74, y: 310, w: 602, h: 488 };
  const p = poseFor(l, page, 0);
  const from = eye(l, 0);
  const k = l.focal / (from.z - p.z);
  near(k, page.w);
  near(l.view.w / 2 + (p.x - from.x) * k - k / 2, page.x);
  near(l.midY - (p.y - from.y) * k - (l.H * p.stretch * k) / 2, page.y);
  near(l.H * p.stretch * k, page.h);
  // A stone already in its place keeps it
  const home = poseFor(l, faceOf(l, 0, 0)!, 0);
  near(home.stretch, 1);
  near(home.z, REACH - REACH);
});

test("the way down starts on the page and ends in the hall", () => {
  const a = { x: 10, y: 20, w: 300, h: 200 };
  const b = { x: 400, y: 90, w: 150, h: 170 };
  for (const [t, want] of [[0, a], [1, b]] as const) {
    const r = between(a, b, t);
    near(r.x, want.x);
    near(r.y, want.y);
    near(r.h, want.h);
  }
  for (let i = 0; i < 8; i++) {
    assert.deepEqual({ ...descent(0, i) }, { wake: 0, fall: 0, ride: 0, hang: 0 });
    assert.deepEqual({ ...descent(1, i) }, { wake: 1, fall: 1, ride: 1, hang: 0 });
  }
});

test("stones sink once passed, never before", () => {
  assert.equal(sunk(3, 2), 0);
  assert.equal(sunk(3, 3), 0);
  assert.equal(sunk(3, 4), 1);
});

test("a pull goes one row, a nudge goes nowhere, and the ends hold", () => {
  const l = layoutHall({ w: 390, h: 844 }, 10);
  assert.equal(settle(l, 3, 3.05, 0), 3);
  assert.equal(settle(l, 3, 3.25, 0), 4);
  assert.equal(settle(l, 3, 2.9, -2), 2);
  assert.equal(settle(l, 0, -0.1, -3), 0);
  assert.equal(settle(l, l.rows, l.rows + 0.1, 3), l.rows);
});

test("words always fit between the script", () => {
  for (const view of screens) {
    const l = layoutHall(view, 6);
    const { plate, rows } = faceLayout(l);
    assert.ok(rows >= 3 && plate.h > 0.3 && plate.y + plate.h < l.H && plate.x + plate.w < 1);
  }
});
