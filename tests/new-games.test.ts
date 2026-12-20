import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Cup, puzzle, trueCount } from "../src/app/play/davy/tournament";
import { createCamState, updateCamera } from "../src/app/play/escape/camera";
import { Escape, fruits, type Fruit } from "../src/app/play/escape/engine";
import {
  formatGamepadLabel,
  GAMEPAD_BUTTON,
  GamepadTracker,
  mergeInputs,
  pickGamepad,
  type GamepadLike,
} from "../src/app/play/escape/gamepad";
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
test("davy back fight keeps trial and attr valid on the round summary screen after deciding game 3 and final game 5", () => {
  const c = draft();
  // Best-of-3 going to deciding Game 3 (win, lose, win -> 2-1, score + enemyScore === schedule.length === 3)
  const results = [true, false, true];
  for (const win of results) {
    const id = c.crew.find((n) => n !== c.rested)!;
    c.enter(id);
    const playedTrial = c.trial;
    const playedAttr = c.attr;
    c.result(win, "");
    assert.equal(c.screen, "round");
    assert.equal(c.trial, playedTrial, "Round summary must keep the just-played trial");
    assert.equal(c.attr, playedAttr, "Round summary must not crash or shift to next event's stat");
    c.advance();
  }
  assert.equal(String(c.screen), "recruit");

  // Advance to the Final (round 6, best-of-5) and play all 5 games (2-2 -> 3-2)
  c.wager(c.rivals[0]);
  for (let r = 1; r < 6; r++) {
    playEvent(c, true);
    playEvent(c, true);
    c.wager(c.rivals[0]);
  }
  assert.equal(c.final, true);
  for (const win of [true, false, true, false, true]) {
    const id = c.crew.find((n) => n !== c.rested)!;
    c.enter(id);
    const playedTrial = c.trial;
    const playedAttr = c.attr;
    c.result(win, "");
    assert.equal(c.screen, "round");
    assert.equal(c.trial, playedTrial);
    assert.equal(c.attr, playedAttr);
    c.advance();
  }
  assert.equal(String(c.screen), "won");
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
test("all 7 floor boss arenas lock in, escalate in difficulty, and defeat all three Warden phases", () => {
  const g = new Escape("Rubber", "check0");
  g.state = "play";
  const seenBosses: string[] = [];
  const bossHps: number[] = [];
  const wardenPhases = new Set<number>();

  for (let floor = 0; floor <= 6; floor++) {
    assert.equal(g.level, floor);
    assert.ok(g.activeArena && g.activeArena.w >= 780, `Floor ${floor} arena width >= 780`);
    seenBosses.push(g.activeBossConfig.id);
    bossHps.push(g.activeBossConfig.hp);

    // Step across the Boss Arena trigger to verify iron shutters & lock-in
    g.player = { x: g.activeArena.triggerX + 20, y: g.activeArena.floorY };
    g.ground = g.ledges.find((l) => l.y === g.activeArena!.floorY);
    g.step(1 / 60, { dir: 1, jump: false, hit: false, cast: false });
    assert.equal(g.arenaState, "locked", `Floor ${floor} boss arena should lock on entry`);
    assert.ok(g.bossIntroTimer > 0.5);

    // Fast-forward boss intro and fight the beefier floor boss (42..110 HP)
    for (let i = 0; i < 60 * 75 && g.state === "play" && !g.key; i++) {
      const chief = g.chief;
      if (!chief) break;
      if (floor === 6 && g.phase) wardenPhases.add(g.phase);
      // Keep player healthy in automated boss gauntlet smoke test
      if (g.hp <= 4) g.hp = 9;
      if (g.remaining < 120) g.remaining = 360;
      const dx = chief.x - g.player.x;
      const above = chief.y < g.player.y - 60;
      g.step(1 / 60, {
        dir: Math.abs(dx) < 58 ? 0 : Math.sign(dx),
        jump: above && !!g.ground,
        jumpHeld: above,
        aim: above ? -1 : 0,
        cast: Math.abs(dx) < 235 && g.grit >= 3,
        hit: Math.abs(dx) < 120,
      });
    }

    if (floor < 6) {
      assert.equal(g.key, true, `Defeating ${g.activeBossConfig.name} unlocks exit gate`);
      assert.equal(g.arenaState, "cleared");
      // Step past boss-kill hitstop and walk to 2D exit gate to clear floor
      g.player = { x: g.gatePos.x, y: g.gatePos.y };
      for (let k = 0; k < 10 && g.state === "play"; k++) {
        g.step(1 / 60, { dir: 0, jump: false, hit: false, cast: false });
      }
      assert.equal(g.state, "clear");
      g.next();
    }
  }

  assert.deepEqual(seenBosses, ["blugori", "garmr", "rhino", "manticore", "minotaurus", "hannyabal", "magellan"]);
  for (let i = 1; i < bossHps.length; i++) {
    assert.ok(bossHps[i] > bossHps[i - 1], `Boss HP escalates at floor ${i}`);
  }
  assert.deepEqual([...wardenPhases], [1, 2, 3]);
  assert.equal(g.level, 6);
  assert.equal(String(g.state), "won");
});

test("Mantis Claw wall-slide caps fall speed, resets air abilities, and wall-jumps away", () => {
  const g = new Escape("Rubber", "wall-test");
  g.state = "play";
  g.walls = [{ x: 200, y: 120, w: 22, h: 240 }];
  g.player = { x: 186, y: 240 };
  g.ground = undefined;
  g.air = 1;
  g.airDash = false;
  g.vy = 400;
  g.step(1 / 60, { dir: 1, jump: false, hit: false, cast: false });
  assert.equal(g.wallSlide, 1);
  assert.ok(g.vy <= 165);
  assert.equal(g.air, 0);
  assert.equal(g.airDash, true);
  g.step(1 / 60, { dir: 1, jump: true, jumpHeld: true, hit: false, cast: false });
  assert.equal(g.wallSlide, 0);
  assert.ok(g.vx < -300);
  assert.ok(g.vy < -450);
  assert.ok(g.wallLock > 0);
});

test("Shade Cloak grants i-frames on its 1.5s independent cooldown while Mothwing dash stays available", () => {
  const g = new Escape("Lightning", "shade-test");
  g.state = "play";
  g.enemies = [];
  g.invincible = 0;
  g.step(1 / 60, { dir: 1, jump: false, hit: false, cast: false, dash: true });
  assert.equal(g.shadeActive, true);
  assert.ok(g.invincible > 0);
  assert.ok(g.shadeCooldown > 1.2);
  // Advance 0.65s: normal dash ready, Shade Cloak still on cooldown
  for (let i = 0; i < 40; i++) g.step(1 / 60, { dir: 0, jump: false, hit: false, cast: false });
  assert.equal(g.invincible, 0);
  assert.ok(g.shadeCooldown > 0.5);
  g.step(1 / 60, { dir: 1, jump: false, hit: false, cast: false, dash: true });
  assert.equal(g.shadeActive, false);
  assert.equal(g.invincible, 0);
  assert.ok(g.dash > 0);
});

test("downward pogo on a hanging lantern bounces deterministically and resets air dash", () => {
  const g = new Escape("Rubber", "pogo-test");
  g.state = "play";
  g.lanterns = [{ x: 160, y: 310, hit: 0 }];
  g.player = { x: 160, y: 270 };
  g.ground = undefined;
  g.air = 1;
  g.airDash = false;
  g.vy = 220;
  g.step(1 / 60, { dir: 0, jump: false, hit: true, aim: 1, cast: false });
  assert.ok(g.vy < -500);
  assert.equal(g.air, 0);
  assert.equal(g.airDash, true);
  assert.ok(g.lanterns[0].hit > 0);
});

test("One Piece basic attacks apply balanced fruit effects and Dual-Tier cast spends 3 grit", () => {
  const flame = new Escape("Flame", "flame-test");
  flame.state = "play";
  const target = flame.enemies[0];
  flame.player = { x: target.x - 45, y: target.y };
  flame.face = 1;
  flame.step(1 / 60, { dir: 1, jump: false, hit: true, cast: false });
  assert.ok(target.burn > 0);

  const ice = new Escape("Ice", "ice-test");
  ice.state = "play";
  const iceTarget = ice.enemies[0];
  ice.player = { x: iceTarget.x - 45, y: iceTarget.y };
  ice.face = 1;
  ice.step(1 / 60, { dir: 1, jump: false, hit: true, cast: false });
  assert.ok(iceTarget.chill > 0);

  // Dual-Tier Haki Special at grit >= 3
  flame.grit = 3;
  flame.cooldown = 2.0; // Tier 2 bypasses Tier 1 traversal cooldown!
  flame.cast(0);
  assert.equal(flame.grit, 0);
  assert.ok(flame.spells.some((s) => s.tier === 2));
});

test("Riot Shielder blocks frontal strikes but takes damage from downward pogo", () => {
  const g = new Escape("Rubber", "shield-test");
  g.state = "play";
  g.level = 1;
  g.prepare();
  g.state = "play";
  const shielder = g.enemies.find((e) => e.kind === "shield");
  assert.ok(shielder);
  shielder.dir = -1;
  shielder.recovery = 0;
  const startHp = shielder.hp;
  g.player = { x: shielder.x - 48, y: shielder.y };
  g.face = 1;
  g.step(1 / 60, { dir: 1, jump: false, hit: true, cast: false });
  assert.equal(shielder.hp, startHp);
  assert.ok(g.recoil < 0);

  // Clear swing cooldown and pogo from above
  for (let i = 0; i < 25; i++) g.step(1 / 60, { dir: 0, jump: false, hit: false, cast: false });
  g.player = { x: shielder.x, y: shielder.y - 68 };
  g.ground = undefined;
  g.vy = 100;
  g.step(1 / 60, { dir: 0, jump: false, hit: true, aim: 1, cast: false });
  assert.ok(shielder.hp < startHp);
});

test("Warden dual-counter stagger disables contact damage and rewards early punish", () => {
  const g = new Escape("Rubber", "boss-stagger");
  g.level = 6;
  g.prepare();
  g.state = "play";
  const warden = g.chief;
  assert.ok(warden);
  // Land 9 rapid hits (Magellan's v3 staggerCombo threshold) to trigger combo stagger
  for (let i = 0; i < 9; i++) g.wound(warden, 1);
  assert.ok(warden.stagger > 2.0);
  assert.equal(g.bossMove, "stagger");

  // Standing on staggered Warden deals zero contact damage
  g.invincible = 0;
  const hpBefore = g.hp;
  g.player = { x: warden.x, y: warden.y };
  g.step(1 / 60, { dir: 0, jump: false, hit: false, cast: false });
  assert.equal(g.hp, hpBefore);

  // Hitting staggered Warden deals +1 bonus damage and wakes early
  const bossHpBefore = warden.hp;
  g.wound(warden, 2);
  assert.equal(warden.hp, bossHpBefore - 3);
  assert.equal(warden.stagger, 0);
});

test("Buzzsaw pogo resets air abilities safely while core contact deals 2-mask heavy damage", () => {
  const g = new Escape("Rubber", "saw-test");
  g.state = "play";
  g.enemies = [];
  g.saws = [{ x: 200, y: 740, r: 26 }];
  g.player = { x: 200, y: 690 };
  g.ground = undefined;
  g.air = 1;
  g.airDash = false;
  g.invincible = 0;
  g.vy = 180;
  // Downward pogo bounces cleanly with 0 damage
  g.step(1 / 60, { dir: 0, jump: false, hit: true, aim: 1, cast: false });
  assert.ok(g.vy < -500);
  assert.equal(g.air, 0);
  assert.equal(g.airDash, true);
  assert.equal(g.hp, 9);

  // Direct contact with saw core deals 2 masks
  g.freeze = 0;
  g.hazardGrace = 0;
  g.invincible = 0;
  g.player = { x: 200, y: 760 };
  g.step(1 / 60, { dir: 0, jump: false, hit: false, cast: false });
  assert.equal(g.hp, 7);
});

test("Dash Refill Crystals, Bounce Springs, and Thermal Updrafts drive vertical parkour", () => {
  const g = new Escape("Flame", "parkour-kit");
  g.state = "play";
  g.enemies = [];
  // 1. Dash Crystal refills air-dash & double-jump and enters cooldown
  g.crystals = [{ x: 180, y: 700, cooldown: 2.4, timer: 0 }];
  g.player = { x: 180, y: 720 };
  g.ground = undefined;
  g.air = 1;
  g.airDash = false;
  g.dashDelay = 0.5;
  g.step(1 / 60, { dir: 0, jump: false, hit: false, cast: false });
  assert.equal(g.air, 0);
  assert.equal(g.airDash, true);
  assert.equal(g.dashDelay, 0);
  assert.ok(g.crystals[0].timer > 2.0);

  // 2. Floor Spring launches player skyward
  g.freeze = 0;
  g.springs = [{ x: 300, y: 760, dir: "up", anim: 0 }];
  g.player = { x: 300, y: 770 };
  g.vy = 60;
  g.step(1 / 60, { dir: 0, jump: false, hit: false, cast: false });
  assert.ok(g.vy <= -750);

  // 3. Thermal Updraft lifts player smoothly upward against gravity
  g.freeze = 0;
  g.springs = [];
  g.updrafts = [{ x: 420, y: 400, w: 96, h: 320, strength: -370 }];
  g.player = { x: 468, y: 650 };
  g.vy = 100;
  for (let i = 0; i < 20; i++) g.step(1 / 60, { dir: 0, jump: false, hit: false, cast: false });
  assert.ok(g.vy < -200);
});

test("Mid-floor Safe Cell Checkpoint saves progress and restores respawn point on retry", () => {
  const g = new Escape("Ice", "cp-test");
  g.state = "play";
  const cp = g.checkpoints[0];
  assert.ok(cp);
  g.hp = 5;
  g.player = { x: cp.x, y: cp.y };
  g.step(1 / 60, { dir: 0, jump: false, hit: false, cast: false });
  assert.equal(cp.activated, true);
  assert.equal(g.hp, 6);
  assert.ok(g.checkpointBanner > 1.0);

  // Die and retry -> respawns at the mid-floor checkpoint!
  g.hp = 1;
  g.invincible = 0;
  g.hurt("Buzzsaw", false, 2);
  assert.equal(g.state, "lost");
  g.retry();
  assert.equal(g.state, "play");
  assert.equal(g.player.x, cp.x);
  assert.equal(g.player.y, cp.y);
});

test("Floors 0-5 feature tall non-linear vertical/switchback geometry and Blazing Tower rising lava", () => {
  for (let floor = 0; floor <= 5; floor++) {
    const g = new Escape("Rubber", `geo-${floor}`);
    g.level = floor;
    g.prepare();
    assert.ok(g.worldHeight >= 960, `Floor ${floor} must be tall vertical space (got ${g.worldHeight})`);
    assert.ok(g.walls.length >= 2, `Floor ${floor} must have climbable walls`);
    assert.ok(g.checkpoints.length >= 1, `Floor ${floor} must have at least 1 mid-floor checkpoint`);
    assert.ok(g.signposts.length >= 2, `Floor ${floor} must have directional signposts`);
    if (floor === 2) {
      assert.ok(g.worldHeight >= 1700, "Floor 2 Blazing Hell must be a tall vertical ascent tower");
      assert.equal(g.hazard?.kind, "lava");
    }
  }
});

test("solid walls and solid platforms block player jump-through, attacks, spells, and bolts", () => {
  const g = new Escape("Rubber", "solid-test");
  g.state = "play";
  g.enemies = [];
  // 1. Player cannot jump UP through a solid overhead platform
  g.ledges = [
    { x: 0, y: 800, w: 400, h: 36 },
    { x: 60, y: 710, w: 200, h: 26 },
  ];
  g.player = { x: 160, y: 800 };
  g.ground = g.ledges[0];
  for (let i = 0; i < 20; i++) {
    g.step(1 / 60, { dir: 0, jump: i === 0, jumpHeld: true, hit: false, cast: false });
    assert.ok(g.player.y - 44 >= 735, `Player head (${g.player.y - 44}) must not pass up through solid block bottom (736)`);
  }

  // 2. Solid wall blocks melee slashes AND Devil Fruit spells
  const g2 = new Escape("Flame", "los-test");
  g2.state = "play";
  const target = g2.enemies[0];
  const startHp = target.hp;
  g2.player = { x: 110, y: target.y };
  target.x = 185;
  g2.walls = [{ x: 145, y: target.y - 120, w: 20, h: 120 }];
  g2.face = 1;
  g2.grit = 3;
  g2.step(1 / 60, { dir: 0, jump: false, hit: true, cast: false });
  assert.equal(target.hp, startHp, "Melee slash must not pass through solid wall");
  g2.cast(0);
  assert.equal(target.hp, startHp, "Devil Fruit spell must not pass through solid wall");

  // 3. Bolts shatter upon hitting a solid wall
  g2.bolts = [{ x: 138, y: target.y - 30, dx: 400, dy: 0, life: 2, heavy: false }];
  for (let i = 0; i < 5; i++) g2.step(1 / 60, { dir: 0, jump: false, hit: false, cast: false });
  assert.equal(g2.bolts.length, 0, "Bolt must shatter on hitting solid wall");
});

test("Hollow Knight movement provides instant zero-inertia snap and crisp step-held variable jump", () => {
  const g = new Escape("Rubber", "hk-feel");
  g.state = "play";
  g.enemies = [];
  g.step(1 / 60, { dir: 1, jump: false, hit: false, cast: false });
  assert.equal(g.vx, 330, "Instant horizontal run speed snap");
  g.step(1 / 60, { dir: 0, jump: false, hit: false, cast: false });
  assert.equal(g.vx, 0, "Instant zero-inertia horizontal stop");

  // Compare short hop vs full held jump height
  const shortRun = new Escape("Rubber", "hk-short");
  shortRun.state = "play";
  shortRun.enemies = [];
  let shortMinY = shortRun.player.y;
  for (let i = 0; i < 30; i++) {
    shortRun.step(1 / 60, { dir: 0, jump: i === 0, jumpHeld: i < 2, hit: false, cast: false });
    shortMinY = Math.min(shortMinY, shortRun.player.y);
  }
  const fullRun = new Escape("Rubber", "hk-full");
  fullRun.state = "play";
  fullRun.enemies = [];
  let fullMinY = fullRun.player.y;
  for (let i = 0; i < 30; i++) {
    fullRun.step(1 / 60, { dir: 0, jump: i === 0, jumpHeld: true, hit: false, cast: false });
    fullMinY = Math.min(fullMinY, fullRun.player.y);
  }
  assert.ok(shortMinY - fullMinY >= 40, `Full hold jump (${800 - fullMinY}px) should be much higher than short tap (${800 - shortMinY}px)`);
});

test("all 7 Boss Arenas have zero lanterns, zero spikes, and platforms ONLY on the flying boss (Floor 3)", () => {
  for (let floor = 0; floor <= 6; floor++) {
    const g = new Escape("Rubber", `arena-clean-${floor}`);
    g.level = floor;
    g.prepare();
    const a = g.activeArena!;
    const arenaLanterns = g.lanterns.filter((l) => l.x >= a.x && l.x <= a.x + a.w && l.y >= a.y && l.y <= a.y + a.h);
    const arenaSpikes = g.ledges.filter((l) => l.spikes && l.x + l.w > a.x && l.x < a.x + a.w && l.y >= a.y && l.y <= a.y + a.h);
    const arenaPlatforms = g.ledges.filter(
      (l) => l.x + l.w > a.x + 10 && l.x < a.x + a.w - 10 && l.y >= a.y && l.y < a.floorY - 20,
    );
    assert.equal(arenaLanterns.length, 0, `Floor ${floor} boss arena must have 0 lanterns`);
    assert.equal(arenaSpikes.length, 0, `Floor ${floor} boss arena must have 0 floor spikes`);
    if (g.activeBossConfig.flying) {
      assert.ok(arenaPlatforms.length >= 1, `Flying boss on floor ${floor} should have clean elevated perches`);
    } else {
      assert.equal(arenaPlatforms.length, 0, `Grounded boss on floor ${floor} must have 0 arena platforms`);
    }
    assert.ok(g.activeBossConfig.hp >= 42, `Floor ${floor} boss HP (${g.activeBossConfig.hp}) must be substantial`);
  }
});

function mockPad(opts: {
  id?: string;
  index?: number;
  connected?: boolean;
  mapping?: string;
  ax?: number;
  ay?: number;
  pressed?: number[];
  values?: Record<number, number>;
} = {}): GamepadLike {
  const buttons = Array.from({ length: 16 }, (_, idx) => {
    const val = opts.values?.[idx];
    const isPressed = Boolean(opts.pressed?.includes(idx)) || (val !== undefined && val >= 0.5);
    return {
      pressed: isPressed,
      value: val !== undefined ? val : isPressed ? 1 : 0,
    };
  });
  return {
    id: opts.id ?? "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)",
    index: opts.index ?? 0,
    connected: opts.connected ?? true,
    mapping: opts.mapping ?? "standard",
    axes: [opts.ax ?? 0, opts.ay ?? 0, 0, 0],
    buttons,
  };
}

test("controller maps Left Stick move/aim, A jump, X attack, B heal, RT dash, RB skill, and Start pause", () => {
  const tracker = new GamepadTracker();
  // Initial discovery poll syncs state without phantom taps
  const init = tracker.poll([mockPad({ pressed: [GAMEPAD_BUTTON.A] })]);
  assert.equal(init.connected, true);
  assert.equal(init.justPressed.jump, false);

  // Neutral baseline
  tracker.poll([mockPad()]);

  // 1. Left Stick horizontal movement + deadzone + vertical aim separation
  const g = new Escape("Rubber", "pad-move");
  g.state = "play";
  g.enemies = [];
  // Drift inside deadzone stays stationary
  tracker.poll([mockPad({ ax: 0.18, ay: 0.3 })]);
  g.step(1 / 60, tracker.consumeGameplayInput());
  assert.equal(g.vx, 0, "Small stick drift inside deadzone must not move player");

  // Running right with slight downward thumb tilt (0.3) keeps aim neutral (0)
  tracker.poll([mockPad({ ax: 0.9, ay: 0.3, pressed: [GAMEPAD_BUTTON.X] })]);
  const runAttack = tracker.consumeGameplayInput();
  assert.equal(runAttack.dir, 1);
  assert.equal(runAttack.hit, true);
  assert.equal(runAttack.aim, 0, "Slight vertical tilt while running must not trigger down-slash");
  g.step(1 / 60, runAttack);
  assert.equal(g.vx, 330);
  assert.ok(g.swing > 0);
  assert.equal(g.aim, 0);

  // 2. A Jump (variable hold vs early release)
  const gJump = new Escape("Rubber", "pad-jump");
  gJump.state = "play";
  gJump.enemies = [];
  const jumpTracker = new GamepadTracker();
  jumpTracker.poll([mockPad()]);
  jumpTracker.poll([mockPad({ pressed: [GAMEPAD_BUTTON.A] })]);
  gJump.step(1 / 60, jumpTracker.consumeGameplayInput());
  assert.ok(gJump.vy < -450, "Pressing A must trigger jump");
  // Releasing A trims the ascent while preserving a useful short hop.
  jumpTracker.poll([mockPad()]);
  gJump.step(1 / 60, jumpTracker.consumeGameplayInput());
  assert.ok(gJump.vy > -340 && gJump.vy < -210, "Releasing A should give a short, curved ascent");

  // 3. X Attack with Left Stick Down -> Downward Pogo on lantern
  const gPogo = new Escape("Rubber", "pad-pogo");
  gPogo.state = "play";
  gPogo.enemies = [];
  gPogo.lanterns = [{ x: 160, y: 310, hit: 0 }];
  gPogo.player = { x: 160, y: 270 };
  gPogo.ground = undefined;
  gPogo.vy = 200;
  const pogoTracker = new GamepadTracker();
  pogoTracker.poll([mockPad()]);
  pogoTracker.poll([mockPad({ ax: 0.65, ay: 0.72, pressed: [GAMEPAD_BUTTON.X] })]);
  gPogo.step(1 / 60, pogoTracker.consumeGameplayInput());
  assert.ok(gPogo.vy < -500, "Stick Down + X must downward pogo");
  assert.ok(gPogo.lanterns[0].hit > 0);

  // 4. B Hold -> Focus Heal (even with mild stick drift inside deadzone)
  const gHeal = new Escape("Rubber", "pad-heal");
  gHeal.state = "play";
  gHeal.enemies = [];
  gHeal.hp = 6;
  gHeal.grit = 6;
  const healTracker = new GamepadTracker();
  healTracker.poll([mockPad()]);
  for (let i = 0; i < 60; i++) {
    healTracker.poll([mockPad({ ax: 0.12, pressed: [GAMEPAD_BUTTON.B] })]);
    gHeal.step(1 / 60, healTracker.consumeGameplayInput());
  }
  assert.equal(gHeal.hp, 7, "Holding B for 0.85s must Focus Heal +1 mask");
  assert.equal(gHeal.grit, 3, "Focus Heal must spend 3 Haki");

  // 5. RT Analog Trigger -> Shade Dash with hysteresis
  const gDash = new Escape("Lightning", "pad-dash");
  gDash.state = "play";
  gDash.enemies = [];
  gDash.invincible = 0;
  const dashTracker = new GamepadTracker();
  dashTracker.poll([mockPad()]);
  // Light touch below threshold (0.2) does NOT dash
  dashTracker.poll([mockPad({ values: { [GAMEPAD_BUTTON.RT]: 0.2 } })]);
  gDash.step(1 / 60, dashTracker.consumeGameplayInput());
  assert.equal(gDash.dash, 0);
  // Pull past threshold (0.35) triggers Shade Dash
  dashTracker.poll([mockPad({ values: { [GAMEPAD_BUTTON.RT]: 0.35 } })]);
  gDash.step(1 / 60, dashTracker.consumeGameplayInput());
  assert.equal(gDash.shadeActive, true);
  assert.ok(gDash.dash > 0);
  // Wobbling down to 0.22 stays held (hysteresis prevents accidental re-trigger)
  for (let i = 0; i < 40; i++) {
    dashTracker.poll([mockPad({ values: { [GAMEPAD_BUTTON.RT]: 0.22 } })]);
    gDash.step(1 / 60, dashTracker.consumeGameplayInput());
  }
  assert.equal(gDash.dash, 0, "Holding RT above release threshold must not auto-repeat dash");
  // Release below 0.15 then pull again -> dashes again
  dashTracker.poll([mockPad({ values: { [GAMEPAD_BUTTON.RT]: 0.05 } })]);
  dashTracker.consumeGameplayInput();
  dashTracker.poll([mockPad({ values: { [GAMEPAD_BUTTON.RT]: 0.4 } })]);
  gDash.step(1 / 60, dashTracker.consumeGameplayInput());
  assert.ok(gDash.dash > 0, "Pulling RT again after full release must dash");

  // 6. RB -> Skill (Devil Fruit / Haki Art) with directional aim
  const gSkill = new Escape("Flame", "pad-skill");
  gSkill.state = "play";
  gSkill.enemies = [];
  gSkill.grit = 3;
  const skillTracker = new GamepadTracker();
  skillTracker.poll([mockPad()]);
  skillTracker.poll([mockPad({ ay: -0.9, pressed: [GAMEPAD_BUTTON.RB] })]);
  gSkill.step(1 / 60, skillTracker.consumeGameplayInput());
  assert.equal(gSkill.grit, 0, "Pressing RB at 3 Haki must cast Haki Art");
  assert.ok(gSkill.vy <= -700, "Stick Up + RB with Flame must launch Flame Rocket upward");

  // 7. Start -> Pause rising-edge detection
  const pauseEvt = skillTracker.poll([mockPad({ pressed: [GAMEPAD_BUTTON.START] })]);
  assert.equal(pauseEvt.justPressed.pause, true);
  const pauseHeld = skillTracker.poll([mockPad({ pressed: [GAMEPAD_BUTTON.START] })]);
  assert.equal(pauseHeld.justPressed.pause, false);
});

test("controller tap latching preserves quick presses across 120Hz+ frames, merges with keyboard, and picks active pad", () => {
  const tracker = new GamepadTracker();
  tracker.poll([mockPad()]);

  // Simulate 120Hz monitor: button pressed on frame 1, released on frame 2, BEFORE 60Hz physics step consumes
  tracker.poll([
    mockPad({
      ay: 0.85,
      pressed: [GAMEPAD_BUTTON.A, GAMEPAD_BUTTON.X, GAMEPAD_BUTTON.RB],
      values: { [GAMEPAD_BUTTON.RT]: 0.8 },
    }),
  ]);
  tracker.poll([mockPad()]); // Released before consume!

  const step1 = tracker.consumeGameplayInput();
  assert.equal(step1.jump, true, "Latched A tap must not be dropped");
  assert.equal(step1.jumpHeld, false, "Released A gives crisp short hop");
  assert.equal(step1.hit, true, "Latched X tap must not be dropped");
  assert.equal(step1.aim, 1, "Latched aim direction on quick flick-tap must be preserved");
  assert.equal(step1.dash, true, "Latched RT tap must not be dropped");
  assert.equal(step1.cast, true, "Latched RB tap must not be dropped");

  // Subsequent step after consume must not double-fire
  const step2 = tracker.consumeGameplayInput();
  assert.equal(step2.jump, false);
  assert.equal(step2.hit, false);
  assert.equal(step2.dash, false);
  assert.equal(step2.cast, false);

  // Multi-pad selection switches from idle slot 0 to active slot 1
  const idleVirtual = mockPad({ index: 0, id: "Virtual HID", mapping: "" });
  const activeXbox = mockPad({ index: 1, id: "Xbox Controller", ax: 0.8 });
  const picked = pickGamepad([idleVirtual, activeXbox], 0);
  assert.equal(picked?.index, 1);

  // Label cleanup
  assert.equal(
    formatGamepadLabel("Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)"),
    "Xbox Wireless Controller",
  );
  assert.equal(formatGamepadLabel(""), "Controller");

  // Keyboard + Gamepad merging
  const merged = mergeInputs(
    { dir: 0, aim: 0, jump: false, jumpHeld: false, hit: false, heal: false, dash: false, cast: false },
    { dir: -1, aim: 1, jump: true, jumpHeld: true, hit: true, heal: true, dash: true, cast: true },
  );
  assert.deepEqual(merged, {
    dir: -1,
    aim: 1,
    jump: true,
    jumpHeld: true,
    hit: true,
    heal: true,
    dash: true,
    cast: true,
  });
});

test("camera stays vertically steady during normal jumps and pogo chains while smoothly tracking climbs and falls", () => {
  // 1. Full normal jump in mid-tower (unclamped camera Y!): camera Y must NOT whip up or down!
  const g = new Escape("Rubber", "cam-jump");
  g.level = 2; // Tall worldHeight >= 1700 so camY is completely unclamped
  g.prepare();
  g.state = "play";
  g.enemies = [];
  g.ledges = [{ x: 0, y: 1000, w: 800, h: 36 }];
  g.walls = [];
  g.player = { x: 400, y: 1000 };
  g.ground = g.ledges[0];
  const cam = createCamState();
  const baseView = updateCamera(g, cam, 1280, 720, false, 1 / 60);
  const startCamY = baseView.camY;
  assert.ok(startCamY > 100 && startCamY < g.worldHeight - baseView.viewH - 100, "Camera must start unclamped");
  let minCamY = startCamY;
  let maxCamY = startCamY;

  for (let i = 0; i < 65; i++) {
    g.step(1 / 60, { dir: 0, jump: i === 0, jumpHeld: i < 12, hit: false, cast: false });
    const v = updateCamera(g, cam, 1280, 720, false, 1 / 60);
    minCamY = Math.min(minCamY, v.camY);
    maxCamY = Math.max(maxCamY, v.camY);
  }
  assert.ok(
    maxCamY - minCamY < 1,
    `Normal jump must not bob camera vertically (delta=${(maxCamY - minCamY).toFixed(2)}px)`,
  );

  // 2. Repeated buzzsaw pogo chain in mid-tower (unclamped camera Y!): ZERO up/down seasickness!
  const gPogo = new Escape("Rubber", "cam-pogo");
  gPogo.level = 2;
  gPogo.prepare();
  gPogo.state = "play";
  gPogo.enemies = [];
  gPogo.ledges = [{ x: 0, y: 1300, w: 800, h: 36 }];
  gPogo.walls = [];
  gPogo.saws = [{ x: 400, y: 1050, r: 24 }];
  gPogo.player = { x: 400, y: 1000 };
  gPogo.ground = undefined;
  gPogo.vy = 180;
  const pogoCam = createCamState();
  const pogoStart = updateCamera(gPogo, pogoCam, 1280, 720, false, 1 / 60).camY;
  let pogoMinY = pogoStart;
  let pogoMaxY = pogoStart;
  let bounces = 0;

  for (let i = 0; i < 180; i++) {
    const nearSaw = gPogo.vy > 0 && gPogo.player.y >= 985 && gPogo.player.y <= 1025;
    const prevVy = gPogo.vy;
    gPogo.step(1 / 60, { dir: 0, jump: false, hit: nearSaw, aim: nearSaw ? 1 : 0, cast: false });
    if (prevVy > 0 && gPogo.vy < -400) bounces++;
    const v = updateCamera(gPogo, pogoCam, 1280, 720, false, 1 / 60);
    pogoMinY = Math.min(pogoMinY, v.camY);
    pogoMaxY = Math.max(pogoMaxY, v.camY);
  }
  assert.ok(bounces >= 2, `Should perform multiple pogo bounces (got ${bounces})`);
  assert.ok(
    pogoMaxY - pogoMinY < 2,
    `Pogo chain must stay rock-steady vertically (delta=${(pogoMaxY - pogoMinY).toFixed(2)}px)`,
  );

  // 3. High climb above deadzone smoothly follows player upward
  const gClimb = new Escape("Rubber", "cam-climb");
  gClimb.level = 2; // Tall vertical ascent tower (worldHeight >= 1700)
  gClimb.prepare();
  gClimb.state = "play";
  gClimb.enemies = [];
  gClimb.player = { x: 400, y: 1200 };
  const climbCam = createCamState();
  const climbStartY = updateCamera(gClimb, climbCam, 1280, 720, false, 1 / 60).camY;
  gClimb.ground = undefined;
  for (let i = 0; i < 40; i++) {
    gClimb.player.y -= 8; // climbing 320px up a chimney
    gClimb.vy = -480;
    updateCamera(gClimb, climbCam, 1280, 720, false, 1 / 60);
  }
  assert.ok(
    climbCam.y < climbStartY - 120,
    `Camera must follow upward climb past deadzone (${climbStartY.toFixed(1)} -> ${climbCam.y.toFixed(1)})`,
  );
});

test("Hannyabal drops the windup cue when the scorching spiral starts", () => {
  const g = new Escape("Rubber", "ring-telegraph");
  g.level = 5;
  g.prepare();
  const boss = g.chief!;
  g.state = "play";
  g.arenaState = "locked";
  g.bossIntroTimer = 0;
  g.bossMove = "scorchingSpiral";
  g.bossDiveTargetX = boss.x;
  g.bossTimer = boss.windup = 0.1;
  const idle = { dir: 0, jump: false, hit: false, cast: false };
  g.step(1 / 60, idle);
  assert.ok(boss.windup > 0 && boss.windup < 0.1);
  for (let i = 0; i < 8; i++) g.step(1 / 60, idle);
  assert.equal(g.bossSubPhase, 1);
  assert.equal(boss.windup, 0);
});
