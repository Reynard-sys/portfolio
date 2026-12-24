// Run with: npx tsc tests/treasure-vault.test.ts --outDir build/tests --target es2020 --module commonjs --skipLibCheck && node --test build/tests/tests/treasure-vault.test.js
import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  easeInOut,
  easeInOutInverse,
  layoutVault,
  lidSwing,
} from "../src/components/portfolio/treasureVaultLayout";
import { LINING_W, OPEN_PITCH, RIM, shapeChest } from "../src/lib/render3d/chestShape";

const VIEWS = [
  { name: "small phone", w: 292, h: 430 },
  { name: "phone", w: 362, h: 704 },
  { name: "landscape phone", w: 790, h: 310 },
  { name: "tablet", w: 780, h: 1040 },
  { name: "desktop", w: 1380, h: 760 },
];

test("every warrant fits the screen without overlapping another", () => {
  for (const view of VIEWS) {
    for (let n = 1; n <= 16; n++) {
      const slots = layoutVault(n, view, 10);
      assert.equal(slots.length, n);
      slots.forEach((a, i) => {
        const at = `${view.name}, ${i + 1} of ${n}`;
        assert.ok(a.w > 0 && a.h > 0, at);
        assert.ok(a.x >= -0.01 && a.y >= -0.01, at);
        assert.ok(a.x + a.w <= view.w + 0.01 && a.y + a.h <= view.h + 0.01, at);
        for (const b of slots.slice(i + 1)) {
          const apart =
            a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 ||
            a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01;
          assert.ok(apart, `${at} overlaps`);
        }
      });
    }
  }
});

test("nine warrants keep a comfortable size on a phone", () => {
  for (const slot of layoutVault(9, { w: 362, h: 704 }, 10)) {
    assert.ok(slot.w >= 150 && slot.h >= 100);
  }
});

test("an empty chest or a screen with no room does not throw", () => {
  assert.deepEqual(layoutVault(0, { w: 400, h: 400 }, 10), []);
  layoutVault(9, { w: 0, h: 0 }, 10).forEach((s) => assert.ok(Number.isFinite(s.x + s.y)));
});

test("a finger can scrub the dive: the easing inverts exactly", () => {
  for (let t = 0; t <= 1.0001; t += 0.05) {
    assert.ok(Math.abs(easeInOutInverse(easeInOut(t)) - t) < 1e-6);
  }
});

test("the lid starts shut, swings a little past, and rests open", () => {
  assert.equal(lidSwing(0), 0);
  assert.equal(lidSwing(1), 1);
  let peak = 0;
  for (let t = 0; t <= 1; t += 0.01) {
    const swing = lidSwing(t);
    assert.ok(swing >= -1e-9);
    peak = Math.max(peak, swing);
  }
  assert.ok(peak > 1 && peak < 1.12);
});

test("the chest is built around the board and stands on the deck", () => {
  for (const [boardW, boardH, bodyPx] of [[330, 312, 232], [560, 350, 270], [930, 352, 330]]) {
    const maxFront = boardW * 1.24;
    const s = shapeChest({ boardW, boardH, maxFront, bodyPx });
    assert.ok(Math.abs(s.liningD * s.ppu - boardH) < 0.5);
    assert.equal(s.w, LINING_W + RIM * 2);
    const near = s.dist / (s.dist - s.d * Math.cos(OPEN_PITCH));
    assert.ok(s.w * s.ppu * near <= maxFront + 1);
    assert.ok(s.h >= 0.7 && s.h <= 2.6 && s.arch > 0);
  }
});
