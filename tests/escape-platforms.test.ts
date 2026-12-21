import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Escape } from "../src/app/play/escape/engine";

const dt = 1 / 60;
const idle = { dir: 0, jump: false, hit: false, cast: false };

function traversal(level: number, x: number, y: number) {
  const g = new Escape("Rubber", "jump");
  g.level = level;
  g.prepare();
  g.enemies = [];
  g.invincible = 0;
  g.state = "play";
  g.player = { x, y };
  g.ground = g.ledges.find((l) => l.y === y && x >= l.x && x <= l.x + l.w);
  return g;
}

test("tap, partial hold and full jump give distinct, usable arcs", () => {
  const heights = [1, 4, 25].map((hold) => {
    const g = traversal(0, 75, 800);
    let peak = 800;
    for (let frame = 0; frame < 55; frame++) {
      g.step(dt, { ...idle, jump: frame === 0, jumpHeld: frame < hold });
      peak = Math.min(peak, g.player.y);
    }
    assert.ok(g.ground);
    return 800 - peak;
  });
  assert.ok(heights[0] > 24 && heights[0] < 40);
  assert.ok(heights[1] > 45 && heights[1] < 80);
  assert.ok(heights[2] > 130 && heights[2] < 145);
});

test("a jump pressed just before landing is saved for the ground", () => {
  const g = traversal(0, 75, 795);
  g.vy = 350;
  g.step(dt, { ...idle, jump: true, jumpHeld: true });
  assert.ok(g.ground);
  g.step(dt, { ...idle, jumpHeld: true });
  assert.ok(g.vy < 0 && !g.ground);
  assert.equal(g.air, 0);
});

test("jumping into a nearby wall kicks off it and preserves the air jump", () => {
  const g = traversal(0, 1191, 620);
  g.step(dt, { ...idle, dir: 1, jump: true, jumpHeld: true });
  assert.ok(g.vx < 0 && g.vy < 0);
  assert.equal(g.air, 0);
});

test("a spiked wall gives neither an early kick nor a grip", () => {
  const g = traversal(1, 2002, 1040);
  g.air = 1;
  g.invincible = 1;
  for (let i = 0; i < 4; i++) {
    g.step(dt, { ...idle, dir: 1, jump: i === 0, jumpHeld: true });
    assert.equal(g.wallSlide, 0);
    assert.ok(g.vy >= 0);
  }
});

test("a low lip lets the player step up but a deep foundation catches a fall", () => {
  const near = traversal(0, 606, 808);
  near.step(dt, { ...idle, dir: 1 });
  assert.equal(near.player.y, 800);
  assert.ok(near.ground?.foundation);
  const deep = traversal(0, 606, 885);
  deep.vy = 400;
  deep.step(dt, { ...idle, dir: 1 });
  assert.equal(deep.wallSlide, 1);
  assert.equal(deep.player.x, 609);
  assert.ok(deep.vy < 150);
});

test("the lift carries a standing player without drift through a reversal", () => {
  const g = traversal(1, 1090, 1195);
  const lift = g.ground!;
  assert.equal(lift.moveAxis, "x");
  for (let f = 0; f < 150; f++) {
    g.step(dt, idle);
    assert.equal(g.ground, lift);
    assert.ok(Math.abs(g.player.x - lift.x - 70) < 0.01);
  }
});

// Start on each shaft floor, hold toward the next wall, then kick four frames into the grip.
for (const [level, x, y, startDir, targetY] of [
  [0, 1150, 800, 1, 380],
  [1, 1975, 1220, 1, 780],
  [1, 200, 780, -1, 400],
  [2, 1240, 1280, 1, 980],
  [3, 2040, 1040, 1, 750],
  [3, 1235, 750, -1, 350],
  [4, 188, 940, -1, 460],
  [5, 1552, 1500, 1, 1210],
  [5, 1085, 710, -1, 460],
]) {
  test(`wall kicks reach the landing on map ${level} from ${x}, ${y}`, () => {
    const g = traversal(level, x, y);
    assert.ok(g.ground);
    let dir = startDir,
      latched = 0;
    for (let frame = 0; frame < 200; frame++) {
      const kick = !!g.wallSlide && ++latched >= 4;
      if (kick) {
        dir = -g.wallSlide;
        latched = 0;
      }
      g.step(dt, { ...idle, dir, jump: frame === 0 || kick, jumpHeld: true });
      assert.equal(g.hp, g.maxHp);
      if (g.ground) break;
    }
    assert.equal(g.ground?.y, targetY);
  });
}

for (const [level, x, y, dir, delay, targetY] of [
  [4, 1835, 1420, 1, 8, 1210],
  [4, 2090, 1210, -1, 8, 1096],
  [5, 1205, 1210, 1, 16, 960],
  [5, 1110, 710, 1, 16, 460],
]) {
  test(`spring at ${x}, ${y} reaches the next deck without a second jump`, () => {
    const g = traversal(level, x, y);
    for (let frame = 0; frame < 90; frame++) {
      g.step(dt, { ...idle, dir: frame > delay ? dir : 0 });
      if (g.ground) break;
    }
    assert.equal(g.ground?.y, targetY);
    assert.equal(g.hp, g.maxHp);
  });
}

test("the opening route reaches the boss from spawn with guards enabled", () => {
  const g = new Escape("Rubber", "run");
  g.state = "play";
  const takeoffs = [248, 468, 1144, 1310];
  let dir = 1,
    latched = 0;
  for (let frame = 0; frame < 600 && g.arenaState !== "locked"; frame++) {
    const p = g.player;
    let jump = !!g.wallSlide && ++latched >= 4;
    if (jump) {
      dir = -g.wallSlide;
      latched = 0;
    }
    if (g.ground) {
      if (dir < 0 && p.y === 800) dir = 1;
      if (p.x >= takeoffs[0]) {
        takeoffs.shift();
        jump = true;
      }
    }
    g.step(dt, { dir, jump, jumpHeld: true, hit: p.x < 860, cast: false });
  }
  assert.equal(takeoffs.length, 0);
  assert.equal(g.arenaState, "locked");
  assert.equal(g.state, "play");
});

test("standing idle on safe ground takes zero phantom damage across all 7 floors", () => {
  for (let level = 0; level <= 6; level++) {
    const g = new Escape("Rubber", `idle-${level}`);
    g.level = level;
    g.prepare();
    g.state = "play";
    g.enemies = [];
    for (let frame = 0; frame < 1500; frame++) {
      g.step(dt, idle);
    }
    assert.equal(g.hp, g.maxHp, `Floor ${level} dealt phantom damage while standing idle (${g.reason})`);
  }
});

for (const [level, startX, startY, moveDir] of [
  [0, 930, 295, -1],
  [1, 978, 365, 0],
  [2, 208, 250, 0],
  [3, 1000, 350, -1],
  [4, 706, 365, -1],
  [5, 855, 340, 0],
  [6, 42, 490, 0],
] as const) {
  test(`floor ${level} relic is physically reachable from its staging ledge without locking the boss arena`, () => {
    const g = traversal(level, startX, startY);
    assert.ok(g.ground, `Staging ledge for floor ${level} relic must be solid`);
    assert.ok(g.relicPickup, `Floor ${level} must spawn an unclaimed relic`);

    let usedDouble = false;
    for (let frame = 0; frame < 90 && g.relicPickup; frame++) {
      const wantJump = frame === 0 || (!usedDouble && !g.ground && g.vy >= -40);
      if (wantJump && frame > 0) usedDouble = true;
      const dir = Math.abs(g.player.x - g.blueprint.relic.x) > 10 ? moveDir : 0;
      g.step(dt, { ...idle, dir, jump: wantJump, jumpHeld: true });
    }
    assert.equal(g.relicLedger[level], "collected", `Floor ${level} relic must be physically collectable`);
    assert.equal(g.arenaState, "idle", `Collecting floor ${level} relic must not lock the boss arena`);
    assert.equal(g.hp, g.maxHp, `Collecting floor ${level} relic must take zero hazard damage`);
  });
}
