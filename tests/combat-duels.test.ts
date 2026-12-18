import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Escape, type Input } from "../src/app/play/escape/engine";
import { Cup } from "../src/app/play/davy/tournament";
import { Duel, arc, drawTime, shotScore } from "../src/app/play/davy/duels";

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
test("quick duel results do not affect crew scores or change the selected event", () => {
  const c = new Cup("quick");
  c.practice("archery", 0.94);
  c.result(true, "won");
  assert.equal(c.trial, "archery");
  assert.equal(c.wins, 0);
  assert.equal(c.difficulty, 0.94);
  assert.equal(c.screen, "round");
});
test("countdown blocks early strokes, then either racer can win", () => {
  const g = new Duel("sprint", 0.46, 5);
  g.press();
  assert.equal(g.points[0], 0);
  g.step(1.51);
  for (let i = 0; i < 25; i++) g.press();
  assert.equal(g.result?.[0], true);
  for (const event of ["sprint", "archery", "cannon", "runes", "bluff", "feast", "duel"] as const) {
    const idle = new Duel(event, 0.46, 5);
    for (let i = 0; i < 3600 && !idle.result; i++) idle.step(1 / 60);
    assert.equal(idle.result?.[0], false, event);
  }
});
test("aim preview and scored landing agree across gusts, targets and sudden death", () => {
  for (let seed = 0; seed < 18; seed++) {
    const g = new Duel("archery", 0.46, seed);
    for (let i = 0; i < 4200 && !g.result; i++) {
      g.step(1 / 120);
      if (!g.canShoot) continue;
      g.press();
      if (arc(g.power(0), g.wind, 1).x >= g.target) {
        g.release();
        assert.equal(g.shots[0]?.score, 10);
      }
    }
    assert.equal(g.result?.[0], true);
    assert.ok(g.round >= 3);
  }
  assert.equal(shotScore(80), 0);
  assert.ok(drawTime > 1);
});
test("matching a bot's first three arrows forces a fourth", () => {
  const g = new Duel("archery", 0.4, 42);
  g.step(1.5);
  while (g.round < 4 && !g.result && g.time < 25) {
    if (g.canShoot) {
      g.press();
      g.step(g.botAim * drawTime);
      g.release();
    }
    g.step(0.05);
  }
  assert.equal(g.round, 4);
  assert.equal(g.points[0], g.points[1]);
});
