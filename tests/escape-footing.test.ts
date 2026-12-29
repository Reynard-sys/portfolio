import assert from "node:assert/strict";
import test from "node:test";
import { PHYSICS, Run, type Controls } from "../src/app/play/escape/breakout/run";
import { leaning } from "../src/app/play/escape/breakout/steer";
import { crests, flipState, type Crest, type Platform } from "../src/app/play/escape/breakout/world";

function tick(g: Run, a: Partial<Controls> = {}) {
  g.step({ dir: 0, jump: false, hit: false, cast: false, ...a });
}

function room(x: number, y: number) {
  const g = new Run();
  g.teleport(x, y);
  g.enemies = [];
  return g;
}

test("each crest can take the same high strike on the first orb without an involuntary lunge", () => {
  for (const crest of Object.keys(crests) as Crest[]) {
    const g = room(2715, 1630);
    g.crest = crest;
    g.onGround = false;
    g.vy = 200;
    g.airClaw = g.double = g.airDash = false;
    tick(g, { aim: 1, hit: true });
    assert.equal(g.orbPulses.size, 1, crest);
    assert.equal(g.vy, -crests.Rubber.bounce * 1.12 * 1.06, crest);
    assert.ok(g.airClaw && g.double && g.airDash, crest);
    for (let i = 0; i < 30; i++) tick(g);
    assert.equal(g.x, 2715, crest);
    assert.equal(g.streak, 1, crest);
  }

  const leopard = room(2715, 1630);
  leopard.crest = "Leopard";
  leopard.bounce(1, "foe");
  assert.ok(leopard.kick > 0 && leopard.vx > 400, "a combat pounce still lunges");
});

test("the landing shadow follows a ferry and disappears over spikes and inactive flip plates", () => {
  const g = room(3280, 1760);
  g.onGround = false;
  tick(g);
  const ferry = g.platforms.find(p => p.motionX && p.y === 1820)!;
  assert.equal(g.shadow, ferry);
  const x = ferry.x;
  for (let i = 0; i < 30 && !g.onGround; i++) tick(g);
  assert.ok(g.on === ferry && ferry.x !== x);
  assert.equal(g.footfalls.marks.at(-1)?.deck, ferry);
  assert.equal(g.footfalls.material, "iron");

  const pit = room(2715, 2030);
  pit.onGround = false;
  tick(pit);
  assert.equal(pit.shadow, undefined);

  const snow = room(1480, 13100);
  const flip = snow.platforms.find(p => p.kind === "flip" && p.y === 13170)!;
  snow.onGround = false;
  tick(snow);
  assert.equal(snow.shadow, flip);
  snow.time = flip.flipPeriod! * 0.8;
  tick(snow);
  assert.equal(flipState(flip, snow.time), "gone");
  assert.equal(snow.shadow, undefined);
});

test("a coyote jump kicks dust off the actual lip, a wall kick off the wall", () => {
  const g = room(860, 440);
  for (let i = 0; i < 16 && g.onGround; i++) tick(g, { dir: 1 });
  assert.ok(!g.onGround && g.x > 880);
  tick(g, { dir: 1, jump: true, jumpHeld: true });
  const mark = g.footfalls.marks.at(-1)!;
  assert.equal(mark.x, 880);
  assert.equal(mark.y, 440);
  assert.ok(g.vy < -900);
  g.recover();
  assert.equal(g.footfalls.marks.length, 0);

  const wall = room(136, 300);
  wall.mark("Climb");
  wall.onGround = false;
  for (let i = 0; i <= PHYSICS.COYOTE_TICKS; i++) tick(wall, { dir: -1 });
  tick(wall, { jump: true, jumpHeld: true });
  assert.ok(wall.kick > 0 && wall.vx > 400);
  assert.equal(wall.footfalls.marks.at(-1)?.x, 120);
  assert.equal(wall.footfalls.marks.at(-1)?.wall, -1);
});

test("a hard landing gives one cue and the footfalls fade without accumulating at rest", () => {
  const g = room(320, 560);
  const hits: number[] = [];
  g.cue = (cue, strength) => { if (cue === "land") hits.push(strength!); };
  tick(g, { jump: true, jumpHeld: true });
  for (let i = 0; i < 60 && !g.onGround; i++) tick(g, { jumpHeld: true });
  assert.deepEqual(hits, [1]);
  assert.equal(g.footfalls.marks.length, 1);
  assert.equal(g.footfalls.material, "wood");
  assert.equal(g.trauma, 0);
  for (let i = 0; i < 25; i++) tick(g);
  assert.equal(g.footfalls.marks.length, 0);
  assert.equal(hits.length, 1);
});

test("a crumble reforms without damage, waiting until the player has cleared its underside", () => {
  const g = room(320, 560);
  const deck: Platform = { x: 240, y: 480, w: 160, h: 32, kind: "crumble", timer: 0.01 };
  g.platforms.push(deck);
  for (let i = 0; i < 180; i++) tick(g);
  assert.ok(deck.timer! < 0);
  assert.equal(g.hp, 6);
  for (let i = 0; i < 30; i++) tick(g, { dir: 1 });
  assert.ok(g.x > deck.x + deck.w + 16);
  assert.equal(deck.timer, undefined);
  assert.equal(g.hp, 6);
});

test("touch running tolerates a shallow diagonal without overriding the spring", () => {
  assert.deepEqual(leaning(0.8, 0.54), ["right"]);
  assert.deepEqual(leaning(-0.8, -0.54), ["left"]);
  assert.deepEqual(leaning(-0.8, 0.8), ["left", "down"]);
});
