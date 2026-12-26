import { strict as assert } from "node:assert";
import { test } from "node:test";
import { paintCel } from "../src/app/play/escape/gearFive";
import { expression } from "../src/app/play/escape/breakout/filmArt";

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
