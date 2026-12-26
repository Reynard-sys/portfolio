import assert from "node:assert/strict";
import test from "node:test";
import { lessons } from "../../src/app/play/davy/bouts/lessons";
import { entry, trialKeys } from "../../src/app/play/davy/bouts/roster";
import { TICK } from "../../src/app/play/davy/core/bout";
import { steady } from "../../src/app/play/davy/core/runner";

test("every duel has a lesson that names the buttons it uses", () => {
  for (const key of trialKeys) {
    const text = lessons[key].join(" "), info = entry(key);
    assert.ok(text.includes("{A}") && text.includes("{B}"), key);
    assert.equal(text.includes("{M}"), info.move !== "none", `${key} and moving`);
    for (const step of lessons[key]) assert.ok(step.length <= 125, `${key}: ${step.length}`);
  }
});
test("a 60 Hz screen with a wobbly clock always moves two steps a frame", () => {
  for (const wobble of [-0.00006, 0, 0.00006]) assert.equal(steady(1 / 60 + wobble), 2 * TICK);
  assert.equal(steady(0.021), 0.021);
});
