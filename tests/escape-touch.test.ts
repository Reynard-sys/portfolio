import assert from "node:assert/strict";
import { test } from "node:test";
import { leaning } from "../src/app/play/escape/breakout/steer";

test("the pad reads a thumb by where it leans, and holds two ways on the corners", () => {
  assert.deepEqual(leaning(0.05, 0.1), []);
  assert.deepEqual(leaning(0.8, 0.1), ["right"]);
  assert.deepEqual(leaning(-0.8, -0.2), ["left"]);
  assert.deepEqual(leaning(0.05, 0.8), ["down"]);
  assert.deepEqual(leaning(-0.5, 0.5), ["left", "down"]);
  assert.deepEqual(leaning(0.5, -0.5), ["right", "up"]);
  assert.deepEqual(leaning(3, 0), ["right"], "sliding off the edge keeps running");
});
