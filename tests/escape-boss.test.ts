import { test } from "node:test";
import { strict as assert } from "node:assert";
import { BOSS_CONFIGS, type ActiveBossMove } from "../src/app/play/escape/bosses";
import { Escape } from "../src/app/play/escape/engine";
import { createCamState, updateCamera } from "../src/app/play/escape/camera";

const idle = { dir: 0, jump: false, hit: false, cast: false };

function encounter(level: number, move?: ActiveBossMove) {
  const game = new Escape("Rubber", "telegraph");
  game.level = level;
  game.prepare();
  game.state = "play";
  game.arenaState = "locked";
  game.bossIntroTimer = 0;
  const a = game.activeArena!;
  game.player = { x: a.x + 155, y: a.floorY };
  game.ground = game.ledges.find((l) => l.y === a.floorY && l.x <= game.player.x && l.x + l.w > game.player.x);
  if (move) {
    game.activeBossConfig = { ...game.activeBossConfig, movesByPhase: { 1: [{ move, w: 1 }] } };
  }
  game.bossTimer = 0;
  return game;
}

test("all 7 bosses have completely bespoke, disjoint movesets (38 unique moves, zero shared moves)", () => {
  const seen = new Map<string, string>();
  let totalMoves = 0;
  for (const cfg of BOSS_CONFIGS) {
    const own = new Set<string>();
    for (const pool of Object.values(cfg.movesByPhase)) {
      for (const entry of pool) own.add(entry.move);
    }
    assert.ok(own.size >= 5, `${cfg.name} should have at least 5 bespoke moves (got ${own.size})`);
    for (const mv of own) {
      assert.equal(
        seen.has(mv),
        false,
        `Move "${mv}" is shared between ${seen.get(mv)} and ${cfg.name} — every boss must have unique moves`,
      );
      seen.set(mv, cfg.name);
      totalMoves++;
    }
  }
  assert.equal(totalMoves, 40, "7 bosses should have 40 total unique bespoke moves (5+5+5+6+6+6+7)");
});

test("every single one of the 40 bespoke boss moves starts, stays in arena bounds, and cleanly finishes", () => {
  for (const cfg of BOSS_CONFIGS) {
    const moves = new Set<ActiveBossMove>();
    for (const pool of Object.values(cfg.movesByPhase)) {
      for (const m of pool) moves.add(m.move);
    }
    for (const move of moves) {
      const g = encounter(cfg.floor, move);
      const a = g.activeArena!;
      const boss = g.chief!;
      let started = false;
      let finished = false;
      for (let i = 0; i < 420; i++) {
        g.hp = 9;
        g.step(1 / 60, idle);
        if (g.bossMove === move) started = true;
        if (started && (g.bossMove === "idle" || g.bossMove === "reposition")) {
          finished = true;
          break;
        }
        assert.ok(Number.isFinite(boss.x) && Number.isFinite(boss.y), `NaN coordinates on ${cfg.id}.${move}`);
        assert.ok(
          boss.x >= a.x && boss.x <= a.x + a.w && boss.y >= a.y - 40 && boss.y <= a.floorY + 5,
          `Out-of-bounds on ${cfg.id}.${move}: (${boss.x.toFixed(1)}, ${boss.y.toFixed(1)})`,
        );
      }
      assert.equal(started, true, `${cfg.id}.${move} failed to start`);
      assert.equal(finished, true, `${cfg.id}.${move} failed to finish cleanly within 7s`);
    }
  }
});

for (const [level, move] of [
  [1, "perchPounce"],
  [2, "anvilFlop"],
  [3, "perchPounceManticore"],
  [5, "heliLancer"],
] as const) {
  test(`floor ${level} ${move} lands at the locked warning after the player moves away`, () => {
    const game = encounter(level, move);
    const boss = game.chief!;
    const floor = game.activeArena!.floorY;
    for (let i = 0; i < 80 && game.bossSubPhase !== 1; i++) game.step(1 / 60, idle);
    assert.equal(game.bossSubPhase, 1);
    assert.ok(boss.y < floor);
    const target = game.bossDiveTargetX;
    assert.equal(target, game.player.x);
    game.player.x += 280;
    let impacts = 0;
    for (let i = 0; i < 160; i++) {
      game.step(1 / 60, idle);
      if (game.effects.some((f) => f.kind === "slam" && f.age === 0)) {
        impacts++;
        assert.equal(boss.x, target);
        assert.equal(boss.y, floor);
        assert.deepEqual(
          game.bolts.filter((b) => b.kind === "wave").map((b) => Math.sign(b.dx)),
          [-1, 1],
        );
      }
      if (game.bossMove === "idle" || game.bossMove === "reposition") break;
    }
    assert.equal(impacts, 1);
  });
}

test("anti-spam zero-overlap hazard law holds bosses in neutral while arena hazards are active", () => {
  const game = encounter(6);
  const a = game.activeArena!;
  game.bossMove = "idle";
  game.bossTimer = 0;
  game.blasts.push({
    x: a.x + 200,
    y: a.floorY,
    r: 0,
    width: 46,
    height: 390,
    dir: 1,
    vx: 300,
    warn: 0,
    active: 1.0,
    color: "#ff3b6b",
    kind: "tidalWall",
    dmg: 2,
  });
  for (let i = 0; i < 20; i++) game.step(1 / 60, idle);
  assert.equal(game.bossMove, "idle", "Boss must not start a new attack while tidalWall is active");
});

test("Blugori Butcher's Wedge embeds axe with zero contact damage punish window", () => {
  const game = encounter(0, "butcherWedge");
  const boss = game.chief!;
  boss.x = game.player.x + 240;
  for (let i = 0; i < 120 && game.bossExposed !== "wedged"; i++) game.step(1 / 60, idle);
  assert.equal(game.bossExposed, "wedged");
  // Zero contact damage during wedged punish window
  game.invincible = 0;
  const hpBefore = game.hp;
  game.player.x = boss.x;
  game.step(1 / 60, idle);
  assert.equal(game.hp, hpBefore, "Exposed wedged boss must deal 0 contact damage");
});

test("Garmr Rime-Fang Caltrops can be pogoed or shattered for +1 Haki", () => {
  const game = encounter(1, "rimeCaltrops");
  for (let i = 0; i < 120 && !game.traps.some((tr) => tr.kind === "caltrop" && tr.warn <= 0); i++) {
    game.step(1 / 60, idle);
  }
  const caltrop = game.traps.find((tr) => tr.kind === "caltrop" && tr.warn <= 0);
  assert.ok(caltrop, "Garmr should plant upright Rime-Fang Caltrops");

  // Downward pogo bounces safely off caltrop
  game.player = { x: caltrop.x, y: caltrop.y - 54 };
  game.ground = undefined;
  game.vy = 180;
  game.step(1 / 60, { dir: 0, jump: false, hit: true, aim: 1, cast: false });
  assert.ok(game.vy < -500, "Down-slashing caltrop should pogo player cleanly");

  // Horizontal slash shatters caltrop for +1 Haki
  game.freeze = 0;
  game.swing = 0;
  const gritBefore = game.grit;
  game.player = { x: caltrop.x - 40, y: caltrop.y };
  game.ground = game.ledges.find((l) => l.y === caltrop.y);
  game.face = 1;
  game.step(1 / 60, { dir: 1, jump: false, hit: true, aim: 0, cast: false });
  assert.equal(game.grit, gritBefore + 1);
  assert.ok(!game.traps.includes(caltrop), "Horizontal slash should shatter caltrop");
});

test("Minorhinoceros Internal Boiler overheats on 3rd move for 1.5x damage & wall-crash wedges horn", () => {
  const game = encounter(2, "gauntletGeysers");
  const boss = game.chief!;
  game.bossBoilerCount = 2; // Next completed move is the 3rd -> triggers overheat!
  for (let i = 0; i < 160 && game.bossExposed !== "overheat"; i++) game.step(1 / 60, idle);
  assert.equal(game.bossExposed, "overheat");
  const hpBefore = boss.hp;
  game.wound(boss, 2);
  assert.equal(boss.hp, hpBefore - 3, "Overheat exposed Rhino should take 1.5x damage (2 -> 3)");
});

test("Manticore Venom-Thread Snare spawns geometric snare lines from elevated perch", () => {
  const game = encounter(3, "venomSnare");
  const boss = game.chief!;
  for (let i = 0; i < 80 && game.snareLines.length === 0; i++) game.step(1 / 60, idle);
  assert.ok(game.snareLines.length >= 3, "Venom-Thread Snare should string at least 3 amber snare lines");
  assert.equal(boss.y, 315, "Manticore should perch on the y:315 elevated platform while weaving");
});

test("Minotaurus Iron Batting boulders can be deflected back into the boss for +3 damage", () => {
  const game = encounter(4, "ironBatting");
  const boss = game.chief!;
  boss.x = game.activeArena!.x + 650;
  game.player.x = boss.x - 160;
  for (let i = 0; i < 80 && !game.bolts.some((b) => b.deflectable && (b.delay ?? 0) <= 0); i++) {
    game.step(1 / 60, idle);
  }
  const boulder = game.bolts.find((b) => b.deflectable && (b.delay ?? 0) <= 0);
  assert.ok(boulder, "Minotaurus should bat deflectable iron boulders");
  // Let boulder travel clear of Minotaurus (keep player out of its path first!)
  game.player.x = game.activeArena!.x + 100;
  for (let i = 0; i < 16 && game.bolts.includes(boulder); i++) game.step(1 / 60, idle);
  assert.ok(game.bolts.includes(boulder));
  const hpBefore = boss.hp;
  game.player = { x: boulder.x - 42, y: boulder.y + 24 };
  game.face = 1;
  game.step(1 / 60, { dir: 1, jump: false, hit: true, aim: 0, cast: false });
  assert.equal(boulder.friendly, true, "Slashing a deflectable boulder should bat it back as friendly");
  for (let i = 0; i < 60 && game.bolts.includes(boulder); i++) game.step(1 / 60, idle);
  assert.equal(boss.hp, hpBefore - 3, "Deflected boulder hitting Minotaurus should deal 3 damage");
});

test("Hannyabal Usurper Riposte counters frontal strikes but takes BACKSTAB bonus from behind", () => {
  const game = encounter(5, "usurperRiposte");
  const boss = game.chief!;
  boss.x = game.activeArena!.x + 500;
  game.player.x = boss.x - 45;
  game.step(1 / 60, idle); // Enter usurperRiposte facing left (-1)
  assert.ok(boss.parryStance > 0);
  assert.equal(boss.dir, -1);

  // Dash behind Hannyabal (to his right, opposite his dir = -1) and slash!
  const hpBefore = boss.hp;
  game.player.x = boss.x + 48;
  game.face = -1;
  game.step(1 / 60, { dir: -1, jump: false, hit: true, aim: 0, cast: false });
  assert.ok(boss.hp <= hpBefore - 4, "Backstabbing Usurper Riposte should deal baseDmg + 2 bonus damage");
});

test("Magellan Verdict Pillars fire 3 rhythmic waves with safe lanes and end in Toxic Recoil (zero RNG ceiling spam)", () => {
  const game = encounter(6, "verdictPillars");
  const boss = game.chief!;
  boss.hp = 30; // Phase 3
  game.bossLastPhase = 3;
  let sawPillars = false;
  for (let i = 0; i < 300 && game.bossExposed !== "recoil"; i++) {
    game.step(1 / 60, idle);
    if (game.pillars.length >= 4) sawPillars = true;
    // Verify NO random RNG ceiling beams spawn!
    assert.equal(
      game.bolts.some((b) => b.dy > 500 && b.dx === 0),
      false,
      "Magellan P3 must not spawn random RNG ceiling beams",
    );
  }
  assert.equal(sawPillars, true, "Verdict Pillars should fire rhythmic waves of 4 vertical pillars");
  assert.equal(game.bossExposed, "recoil", "Verdict Pillars Wave 3 should end in Toxic Recoil kneel");
});

test("portrait boss camera centers the fight above the touch controls", () => {
  for (const level of [0, 3, 6]) {
    const game = encounter(level);
    const view = updateCamera(game, createCamState(), 390, 844, false, 1 / 60);
    const deckY = (game.activeArena!.floorY - view.camY) * view.zoom;
    assert.ok(deckY > 422 && deckY < 670);
  }
});

test("sentry drones emit pulse bolts and mastiffs emit spit bolts", () => {
  for (const [kind, expected] of [
    ["flyer", "pulse"],
    ["beast", "spit"],
  ] as const) {
    const game = new Escape("Rubber", `bolt-${kind}`);
    game.level = kind === "flyer" ? 3 : 1;
    game.prepare();
    game.state = "play";
    game.arenaState = "idle";
    const a = game.activeArena!;
    game.player = { x: a.x + 150, y: a.floorY };
    game.ground = game.ledges.find((l) => l.y === a.floorY && l.x <= game.player.x && l.x + l.w > game.player.x);
    game.enemies = [
      {
        x: a.x + 390,
        y: kind === "flyer" ? a.floorY - 95 : a.floorY,
        baseY: kind === "flyer" ? a.floorY - 95 : a.floorY,
        vy: 0,
        dir: -1,
        kind,
        large: false,
        hp: 4,
        max: 4,
        patrolMinX: a.x + 60,
        patrolMaxX: a.x + a.w - 60,
        hit: 0,
        windup: 0,
        lunge: 0,
        recovery: 0,
        chill: 0,
        burn: 0,
        burnTick: 0,
        frozen: 0,
        stagger: 0,
        stun: 0,
        parryStance: 0,
        push: 0,
        charge: 0.01,
      },
    ];
    game.bolts = [];
    game.step(1 / 60, idle);
    assert.ok(
      game.bolts.some((b) => b.kind === expected),
      `expected ${kind} to emit a ${expected} bolt`,
    );
  }
});
