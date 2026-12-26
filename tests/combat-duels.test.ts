import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Escape, type Input } from "../src/app/play/escape/engine";

function room() {
  const game = new Escape("Rubber", "cutlass");
  game.state = "play";
  game.invincible = 0;
  return game;
}
function step(g: Escape, input: Partial<Input> = {}, frames = 1) {
  for (let i = 0; i < frames; i++)
    g.step(1 / 60, { dir: 0, jump: false, hit: false, cast: false, ...input });
}
test("a blade hits a guard entering its active window once and pauses both fighters", () => {
  const g = room();
  const guard = g.enemies[0];
  guard.x = g.player.x + 123;
  step(g, { hit: true });
  assert.equal(g.grit, 0);
  guard.x = g.player.x + 75;
  step(g);
  const x = g.player.x;
  assert.ok(g.recoil < 0 && guard.push > 0 && g.freeze > 0);
  step(g);
  assert.equal(g.player.x, x);
  step(g, {}, 8);
  assert.equal(guard.hp, 2);
  assert.equal(g.grit, 1);
  assert.ok(g.player.x < x);
});
test("a downward hit bounces and replenishes the air jump and dash", () => {
  const g = room();
  g.ground = undefined;
  g.player.x = g.enemies[0].x;
  g.player.y -= 69;
  g.air = 1;
  g.airDash = false;
  step(g, { hit: true, aim: 1 });
  assert.equal(g.grit, 1);
  assert.ok(g.vy < 0 && g.airDash);
  assert.equal(g.air, 0);
});
test("upward cuts deflect light shots above the player but leave heavy ones", () => {
  const g = room();
  g.bolts = [true, false].map((heavy) => ({
    ...g.player,
    y: g.player.y - 90,
    dx: 0,
    dy: 0,
    life: 1,
    heavy,
  }));
  step(g, { aim: -1, hit: true });
  assert.deepEqual(
    g.bolts.map((s) => s.heavy),
    [true],
  );
  assert.equal(g.grit, 0);
});
test("a dash buffered during hit-stop cancels the slash and dodges contact", () => {
  const g = room();
  g.enemies[0].x = g.player.x + 50;
  step(g, { hit: true });
  step(g, { dash: true });
  step(g, {}, 10);
  assert.ok(g.player.x > 165 && g.swing <= 0 && g.dashDelay > 0);
  assert.equal(g.hp, 9);
});
test("healing needs an uninterrupted hold and spends three grit", () => {
  const g = room();
  g.hp = 7;
  g.grit = 4;
  step(g, { heal: true }, 40);
  step(g, { dir: -1, heal: true });
  assert.equal(g.focus, 0);
  step(g, { heal: true }, 60);
  assert.equal(g.hp, 8);
  assert.equal(g.grit, 1);
});
