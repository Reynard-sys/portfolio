import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Escape, type Input } from "../src/app/play/escape/engine";
import { heroDrawing } from "../src/app/play/escape/gearFive";
import { heroCels } from "../src/app/play/escape/heroCels";

const dt = 1 / 60;
const input = { dir: 0, jump: false, hit: false, cast: false };

function start() {
  const g = Escape.expedition("Rubber", "animation");
  g.state = "play";
  return g;
}
function tick(g: Escape, action: Partial<Input> = {}) {
  g.step(dt, { ...input, ...action });
  const pose = heroDrawing(g);
  assert.ok(heroCels[pose.sheet][pose.index], JSON.stringify(pose));
  return pose;
}

test("running advances on travel, not on paint or hitstop", () => {
  const g = start();
  const seen = new Set<number>();
  for (let i = 0; i < 24; i++) {
    const pose = tick(g, { dir: 1 });
    assert.equal(pose.sheet, "run");
    seen.add(pose.index);
    assert.deepEqual(heroDrawing(g), pose);
  }
  assert.equal(seen.size, 12);
  const held = heroDrawing(g);
  g.freeze = .07;
  assert.deepEqual(tick(g, { dir: 1 }), held);
});

test("a running punch keeps striding, then cancels on a turn", () => {
  const g = start();
  const frames = new Set<number>();
  for (let i = 0; i < 12; i++) {
    const pose = tick(g, { dir: 1, hit: i === 0 });
    assert.equal(pose.sheet, "rush");
    assert.equal(pose.dir, g.strike);
    frames.add(pose.index);
  }
  assert.ok(frames.size >= 4);
  assert.equal(tick(g, { dir: -1 }).sheet, "run");
});

test("upward and downward attacks show the correct fist on the first active tick", () => {
  for (const aim of [-1, 1]) {
    const g = start();
    if (aim > 0) tick(g, { jump: true });
    const pose = tick(g, { aim, hit: true });
    assert.ok(g.cutting);
    assert.equal(pose.sheet, "vertical");
    assert.equal(pose.index >= 4, aim === 1);
    assert.equal(heroDrawing(g, true).sheet, "vertical");
  }
});

test("the air jump turns once, then returns to falling and landing drawings", () => {
  const g = start();
  assert.equal(tick(g, { jump: true, jumpHeld: true }).sheet, "jump");
  for (let i = 0; i < 12; i++) tick(g);
  const poses = Array.from({ length: 85 }, (_, i) => tick(g, { jump: i === 0 }));
  const turns = poses.filter(p => p.sheet === "power");
  assert.deepEqual(new Set(turns.map(p => p.index)), new Set([8, 9, 10, 11]));
  assert.ok(poses.some(p => p.sheet === "jump" && p.index === 8));
  assert.ok(poses.some(p => p.sheet === "jump" && p.index === 10));
  assert.equal(heroDrawing(g).sheet, "ready");
});

test("dash, guard and fruit dive have distinct anticipation and impact frames", () => {
  const dash = start();
  const burst = Array.from({ length: 10 }, (_, i) => tick(dash, { dash: !i }));
  assert.ok(burst.every(p => p.sheet === "dash"));
  assert.equal(new Set(burst.map(p => p.index)).size, 4);
  const guard = start();
  assert.equal(tick(guard, { parry: true }).sheet, "guard");
  const dive = start();
  dive.grit = 3;
  tick(dive, { jump: true });
  for (let i = 0; i < 15; i++) tick(dive);
  const strike = tick(dive, { aim: 1, cast: true });
  assert.equal(strike.sheet, "dash");
  assert.equal(strike.index, 8);
  assert.ok(Array.from({ length: 22 }, () => tick(dive)).some(p => p.sheet === "dash" && p.index === 11));
});

test("charge release uses the armored drawing, with a reset on restart", () => {
  const g = start();
  g.relicBonuses = { ...g.relicBonuses, chargeSlash: true };
  for (let i = 0; i < 30; i++) tick(g, { hit: true });
  assert.equal(heroDrawing(g).sheet, "power");
  const charged = tick(g);
  assert.equal(charged.sheet, "reach");
  assert.ok(charged.index >= 4);
  g.prepare();
  assert.equal(heroDrawing(g).sheet, "ready");
});

test("a running punch stays in stride across the quay steps", () => {
  const g = start();
  for (let i = 0; i < 41; i++) tick(g, { dir: -1 });
  const poses = Array.from({ length: 21 }, (_, i) => tick(g, { dir: -1, hit: !i }));
  assert.ok(poses.every(p => p.sheet === "rush" && p.dir === -1));
});
