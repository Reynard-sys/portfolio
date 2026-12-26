import { strict as assert } from "node:assert";
import { test } from "node:test";
import { paintCel } from "../src/app/play/escape/gearFive";
import { expression, flank } from "../src/app/play/escape/breakout/filmArt";
import { drawVivre, restPose } from "../src/app/play/escape/breakout/storyProps";

test("the vertical arm always leaves space between body and knuckles, even on recoil", () => {
  for (let index = 0; index < 8; index++) {
    for (const reach of [0, 43, 50, 57, 73, 180]) {
      const calls: number[][] = [];
      const c = {
        drawImage: (_: unknown, ...args: number[]) => calls.push(args),
      } as unknown as CanvasRenderingContext2D;
      paintCel(
        c,
        {} as HTMLImageElement,
        1,
        {
          sheet: "vertical",
          index,
          height: 74,
          shift: 0,
          lift: 0,
          angle: 0,
          dir: 1,
        },
        reach,
      );
      const [upper, arm, lower] = calls;
      assert.ok(arm[7] > 0);
      assert.ok(upper[5] + upper[7] < lower[5]);
      assert.ok(arm[5] < upper[5] + upper[7] && arm[5] + arm[7] > lower[5]);
      if (reach === 180) assert.equal(index < 4 ? upper[5] : lower[5] + lower[7], index < 4 ? -208 : 152);
    }
  }
});

test("speech pauses at punctuation and after reveal, while listeners still blink", () => {
  const line = "Straw Boy! Oh, look at me!";
  assert.equal(expression(0, line, 2, 1), 3);
  assert.equal(expression(0, line, 12, 1), 0);
  assert.equal(expression(0, line, line.length, 1), 0);
  assert.equal(expression(0, line, Infinity, 1), 0);
  assert.equal(expression(0, line, 0, 0.02), 1);
});

test("a resting snail wakes as the player approaches, then remembers the saved stop", () => {
  assert.deepEqual(
    [190, 132, 115, 86].map((d) => restPose(0, d, false, false)),
    [0, 2, 3, 4],
  );
  assert.equal(restPose(0, 65, true, false), 5);
  assert.equal(restPose(0, 190, true, false), 4);
  for (const t of [0, 1.7, 3.6, 6]) {
    assert.equal(restPose(t, 190, false, true), 0);
    assert.equal(restPose(t, 65, true, true), 5);
  }
});

test("the Vivre Card uses all eight cels and keeps the same paper anchor across the loop", () => {
  const image = { naturalWidth: 1024, naturalHeight: 512 } as HTMLImageElement;
  const calls: number[][] = [];
  const c = {
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    drawImage: (src: unknown, ...args: number[]) => {
      if (src === image) calls.push(args);
    },
  } as unknown as CanvasRenderingContext2D;
  for (let i = 0; i <= 8; i++) drawVivre(c, image, i / 12, 0, 0, 40, 0);
  assert.equal(calls.length, 9);
  calls.forEach(([x, y, w, h, ...dest], i) => {
    assert.deepEqual([x, y, w, h], [(i % 4) * 256, i % 8 < 4 ? 0 : 256, 256, 256]);
    assert.deepEqual(dest, calls[0].slice(4));
  });
});

test("a close-up never shows where its drawing stops, from a phone to an ultrawide", () => {
  for (const w of [250, 320, 720, 960, 1290, 1920]) {
    for (const size of [380, 445, 536, 618]) {
      for (let x = -w; x <= w * 2; x += 40) {
        assert.ok(flank(x, size, 1, w) - size / 2 <= -14);
        assert.ok(flank(x, size, -1, w) + size / 2 >= w + 14);
      }
      // Anyone already close enough to the side is left alone.
      assert.equal(flank(-20, size, 1, w), -20);
    }
  }
});
