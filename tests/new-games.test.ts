import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Cup, puzzle, trueCount } from "../src/app/play/davy/tournament";
import { Escape, fruits, type Fruit } from "../src/app/play/escape/engine";
import { randomStream } from "../src/app/play/voyage";

function draft() {
  const c = new Cup("seven crews");
  for (const id of c.offers.slice(0, 3)) c.draft(id);
  c.begin();
  return c;
}
function playEvent(c: Cup, win: boolean) {
  const id = c.crew.find((n) => n !== c.rested)!;
  c.enter(id);
  assert.equal(c.screen, "play");
  assert.ok(c.difficulty >= 0 && c.difficulty <= 1);
  c.result(win, "");
  c.advance();
}
test("a lost crew member fights for Goldjaw and the final needs three wins", () => {
  const c = draft();
  playEvent(c, false);
  c.enter(c.rested);
  assert.equal(c.screen, "pick");
  playEvent(c, false);
  const lost = c.crew[0];
  c.wager(lost);
  for (let i = 1; i < 6; i++) {
    assert.ok(!c.rivals.includes(lost));
    playEvent(c, true);
    playEvent(c, true);
    assert.equal(String(c.screen), "recruit");
    c.wager(c.rivals[0]);
  }
  assert.equal(c.final, true);
  assert.equal(c.target, 3);
  playEvent(c, true);
  assert.equal(c.opponent, lost);
  playEvent(c, true);
  assert.equal(String(c.screen), "pick");
  playEvent(c, true);
  assert.equal(String(c.screen), "won");
});
test("a single remaining pirate can play consecutive events until the last wager", () => {
  const c = draft();
  for (let i = 0; i < 3; i++) {
    playEvent(c, false);
    playEvent(c, false);
    c.wager(c.crew[0]);
  }
  assert.equal(c.screen, "lost");
});
test("treasure clues always have one consistent answer", () => {
  const random = randomStream("treasure");
  for (let i = 0; i < 1000; i++) {
    const { clues, answer } = puzzle(random);
    assert.deepEqual(
      [0, 1, 2, 3].filter((n) => trueCount(clues, n) === 1),
      [answer],
    );
  }
});
test("each fruit changes movement or supplies a platform and enforces cooldown", () => {
  for (const fruit of Object.keys(fruits) as Fruit[]) {
    const g = new Escape(fruit, "fruit");
    g.cast();
    assert.ok(g.vy < 0 || g.ledges.some((l) => l.ice));
    const x = g.player.x,
      length = g.ledges.length;
    assert.ok(g.cooldown > 0);
    g.cast();
    assert.equal(g.player.x, x);
    assert.equal(g.ledges.length, length);
  }
});
test("a retry restores the same room without duplicating prisoner rewards", () => {
  const g = new Escape("Ice", "room");
  const room = JSON.stringify(g.layout);
  g.state = "play";
  g.hp = 1;
  g.saved.push(1);
  g.invincible = 0;
  g.hurt("Guard");
  assert.equal(String(g.state), "lost");
  g.retry();
  assert.equal(g.retries, 1);
  assert.equal(g.saved.length, 0);
  assert.equal(JSON.stringify(g.layout), room);
  assert.equal(g.state, "play");
});
test("a fixed run can clear every checkpoint and defeat all three Warden phases", () => {
  const g = new Escape("Rubber", "check0");
  g.state = "play";
  const phases = new Set<number>();
  for (let i = 0; i < 60 * 150 && g.state === "play"; i++) {
    const { player, chief, ground } = g;
    const dx = (chief?.x ?? g.gate) - player.x;
    const jump =
      !!ground &&
      ((!g.boss && ground.x + ground.w - player.x < 52) ||
        (!!ground.spikes && player.x < ground.x + ground.w * 0.5 - 27));
    if (g.phase) phases.add(g.phase);
    g.step(1 / 60, {
      dir: Math.abs(dx) < (g.key ? 5 : 65) ? 0 : Math.sign(dx),
      jump,
      cast: !!chief && Math.abs(dx) < 235,
      hit: true,
    });
    g.next();
  }
  assert.deepEqual([...phases], [1, 2, 3]);
  assert.equal(g.level, 6);
  assert.equal(String(g.state), "won");
});
