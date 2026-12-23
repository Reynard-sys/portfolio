import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  ANTI_POGO_MOVES,
  BOSS_CONFIGS,
  bossMovePose,
  isAntiPogoMove,
  isMoveParryable,
  type ActiveBossMove,
  type BossMove,
} from "../src/app/play/escape/bosses";
import { startAntiPogoMove } from "../src/app/play/escape/bossAI";
import { Escape, fruitStats, type Cue } from "../src/app/play/escape/engine";
import { createCamState, updateCamera } from "../src/app/play/escape/camera";
import {
  GAMEPAD_BUTTON,
  GamepadTracker,
  mergeInputs,
  type GamepadLike,
} from "../src/app/play/escape/gamepad";
import {
  RELICS,
  RELIC_ORDER,
  collectedRelicCount,
  computeRelicBonuses,
  missedRelicCount,
  type FloorId,
} from "../src/app/play/escape/relics";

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
  assert.equal(boss.y, 332, "Manticore should perch on the y:332 elevated platform while weaving");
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

// ============================================================================
// 1. 3-PHASE BOSS ARCHITECTURE (ALL 7 BOSSES)
// ============================================================================

test("all 7 bosses have 3 phases (65%/30%) with invulnerable contact-safe transitions, pulses, banners, and openers", () => {
  for (const cfg of BOSS_CONFIGS) {
    assert.equal(cfg.phases.length, 2, `${cfg.id} must define P2 and P3 HP thresholds`);
    assert.equal(cfg.phaseNames.length, 3, `${cfg.id} must define 3 phase names`);
    const [p2Hp, p3Hp] = cfg.phases;
    assert.ok(p2Hp > p3Hp && p3Hp > 0, `${cfg.id} thresholds must descend: ${p2Hp} > ${p3Hp} > 0`);
    const p2Pct = p2Hp / cfg.hp;
    const p3Pct = p3Hp / cfg.hp;
    assert.ok(p2Pct >= 0.62 && p2Pct <= 0.67, `${cfg.id} P2 threshold should be ~65% (got ${(p2Pct * 100).toFixed(1)}%)`);
    assert.ok(p3Pct >= 0.28 && p3Pct <= 0.33, `${cfg.id} P3 threshold should be ~30% (got ${(p3Pct * 100).toFixed(1)}%)`);
    assert.ok(cfg.movesByPhase[1]?.length >= 3 && cfg.movesByPhase[2]?.length >= 4 && cfg.movesByPhase[3]?.length >= 5);

    const g = encounter(cfg.floor);
    const cues: Array<{ cue: Cue; bossId?: string }> = [];
    g.cue = (cue, _fruit, bossId) => cues.push({ cue, bossId });
    const boss = g.chief!;

    // Trigger Phase 2 transition
    boss.hp = p2Hp;
    g.player.x = boss.x - 120;
    g.step(1 / 60, idle);
    assert.equal(g.bossLastPhase, 2, `${cfg.id} should enter Phase 2`);
    assert.equal(g.bossMove, "roar");
    assert.ok((boss.phaseInvuln ?? 0) > 0.8, `${cfg.id} P2 roar must set phaseInvuln`);
    assert.equal(g.phaseBanner?.phase, 2);
    assert.equal(g.phaseBanner?.title, cfg.phaseNames[1]);
    assert.ok(cues.some((c) => c.cue === "phase2" && c.bossId === cfg.id), `${cfg.id} must emit phase2 cue`);

    // Invulnerable to damage & contact-safe during roar!
    const hpBefore = boss.hp;
    assert.equal(g.wound(boss, 5), false, `${cfg.id} must ignore damage during phaseInvuln`);
    assert.equal(boss.hp, hpBefore);

    g.freeze = 0;
    g.invincible = 0;
    const playerHpBefore = g.hp;
    g.player.x = boss.x - 10;
    g.step(1 / 60, idle);
    assert.equal(g.hp, playerHpBefore, `${cfg.id} P2 roar must be contact-safe`);

    // Advance past 0.28s pulse beat -> radial repulsion pushback, ZERO damage!
    g.player.x = boss.x - 90;
    let pulsed = false;
    let openerSeen = false;
    for (let i = 0; i < 120; i++) {
      g.freeze = 0;
      g.step(1 / 60, idle);
      const curMove = g.bossMove as BossMove;
      if (curMove === "roar" && g.bossSubPhase === 1 && Math.abs(g.recoil) > 100) pulsed = true;
      if (curMove === cfg.phaseOpeners[2]) {
        openerSeen = true;
        break;
      }
    }
    assert.equal(pulsed, true, `${cfg.id} P2 roar should emit repulsion pulse`);
    assert.equal(g.hp, playerHpBefore, `${cfg.id} P2 repulsion pulse must deal zero damage`);
    assert.equal(openerSeen, true, `${cfg.id} should launch P2 opener ${cfg.phaseOpeners[2]}`);

    // Trigger Phase 3 transition
    g.bossMove = "idle";
    g.bossSubPhase = 0;
    g.bossTimer = 0.5;
    g.pillars = [];
    g.blasts = [];
    g.snareLines = [];
    g.traps = [];
    g.bolts = [];
    boss.hp = p3Hp;
    g.step(1 / 60, idle);
    assert.equal(g.bossLastPhase, 3, `${cfg.id} should enter Phase 3`);
    assert.equal(g.bossMove, "roar");
    assert.equal(g.phaseBanner?.phase, 3);
    assert.equal(g.phaseBanner?.title, cfg.phaseNames[2]);
    assert.ok(cues.some((c) => c.cue === "phase3" && c.bossId === cfg.id), `${cfg.id} must emit phase3 cue`);

    let twinWavesSeen = false;
    let p3OpenerSeen = false;
    for (let i = 0; i < 160; i++) {
      g.freeze = 0;
      g.hp = 9;
      g.step(1 / 60, idle);
      const waves = g.bolts.filter((b) => b.kind === "wave" && b.reflectable !== false && b.source === boss);
      if (waves.some((w) => w.dx < 0) && waves.some((w) => w.dx > 0)) twinWavesSeen = true;
      const curMove = g.bossMove as BossMove;
      if (curMove === cfg.phaseOpeners[3]) {
        p3OpenerSeen = true;
        break;
      }
    }
    assert.equal(twinWavesSeen, true, `${cfg.id} P3 roar must emit twin parryable shockwaves`);
    assert.equal(p3OpenerSeen, true, `${cfg.id} should launch P3 opener ${cfg.phaseOpeners[3]}`);
  }
});

test("phase transitions defer during stagger and respect zero-overlap hazard law before launching openers", () => {
  const g = encounter(0);
  const boss = g.chief!;
  const a = g.activeArena!;

  // Simultaneous stagger + threshold crossing: stagger MUST NOT be overwritten
  boss.stagger = 0.25;
  g.bossMove = "stagger";
  boss.hp = g.activeBossConfig.phases[0];
  for (let i = 0; i < 6; i++) g.step(1 / 60, idle);
  assert.equal(g.bossMove, "stagger", "Phase transition must defer while boss is staggered");
  assert.equal(g.bossLastPhase, 1);

  // Once stagger expires, Phase 2 transition immediately engages
  for (let i = 0; i < 20 && g.bossLastPhase === 1; i++) g.step(1 / 60, idle);
  assert.equal(g.bossLastPhase, 2);
  assert.equal(g.bossMove, "roar");

  // Fast-forward roar to completion while an arena hazard is active
  g.freeze = 0;
  g.pillars.push({ x: a.x + 300, w: 50, warn: 0, active: 0.5, y: a.floorY });
  g.bossTimer = 0.01;
  g.bossSubPhase = 1;
  g.step(1 / 60, idle);
  assert.equal(g.bossMove, "idle", "Roar should transition to idle and wait for hazards before launching opener");
  assert.equal(g.bossQueuedOpener, g.activeBossConfig.phaseOpeners[2]);

  // Zero-overlap hazard law continues holding opener in idle while pillar is active!
  g.bossTimer = 0;
  for (let i = 0; i < 10; i++) g.step(1 / 60, idle);
  assert.equal(g.bossMove, "idle", "Queued phase opener must wait while arena hazards are active");

  // Clear hazard -> opener fires cleanly!
  g.pillars = [];
  g.bossTimer = 0;
  g.step(1 / 60, idle);
  assert.equal(g.bossMove, g.activeBossConfig.phaseOpeners[2]);
});

// ============================================================================
// 2. 7 BESPOKE ANTI-POGO COUNTER MOVES
// ============================================================================

test("all 7 anti-pogo counter moves are 100% disjoint from each other and the 40 pooled moves (47 unique moves)", () => {
  const pooled = new Set<BossMove>();
  for (const cfg of BOSS_CONFIGS) {
    for (const pool of Object.values(cfg.movesByPhase)) {
      for (const entry of pool) pooled.add(entry.move);
    }
  }
  assert.equal(pooled.size, 40);

  const antiPogoSet = new Set<BossMove>();
  for (const cfg of BOSS_CONFIGS) {
    const mv = cfg.antiPogoMove;
    assert.equal(mv, ANTI_POGO_MOVES[cfg.id]);
    assert.equal(isAntiPogoMove(mv), true, `${mv} must satisfy isAntiPogoMove`);
    assert.equal(isMoveParryable(mv), true, `${mv} must be parryable`);
    assert.notEqual(bossMovePose(mv), "idle", `${mv} must have a combat pose`);
    assert.equal(pooled.has(mv), false, `Anti-pogo move ${mv} must not overlap any pooled move`);
    assert.equal(antiPogoSet.has(mv), false, `Anti-pogo move ${mv} must be unique to ${cfg.id}`);
    antiPogoSet.add(mv);
  }
  for (const mv of pooled) {
    assert.equal(isAntiPogoMove(mv), false);
  }
  assert.equal(antiPogoSet.size, 7);
  assert.equal(pooled.size + antiPogoSet.size, 47);
});

test("all 7 anti-pogo counters stay in arena bounds, finish cleanly, and can be air-parried", () => {
  for (const cfg of BOSS_CONFIGS) {
    // 1) Bounds & clean finish
    const g = encounter(cfg.floor);
    const a = g.activeArena!;
    const boss = g.chief!;
    const cues: Cue[] = [];
    g.cue = (cue) => cues.push(cue);

    startAntiPogoMove(g, boss, cfg, 2);
    assert.equal(g.bossMove, cfg.antiPogoMove);
    assert.ok(g.bossAntiPogoTell, `${cfg.id} anti-pogo must publish bossAntiPogoTell`);
    assert.ok(cues.includes("antiPogoWarn"), `${cfg.id} anti-pogo must play antiPogoWarn`);

    // Move player safely aside to observe full move lifecycle
    g.player.x = a.x + 60;
    let finished = false;
    for (let i = 0; i < 240; i++) {
      g.hp = 9;
      g.step(1 / 60, idle);
      assert.ok(Number.isFinite(boss.x) && Number.isFinite(boss.y), `NaN on ${cfg.id}.${cfg.antiPogoMove}`);
      assert.ok(
        boss.x >= a.x && boss.x <= a.x + a.w && boss.y >= a.y - 40 && boss.y <= a.floorY + 5,
        `Out of bounds on ${cfg.id}.${cfg.antiPogoMove}: (${boss.x.toFixed(1)}, ${boss.y.toFixed(1)})`,
      );
      const curMove = g.bossMove as BossMove;
      if (curMove === "idle" || curMove === "reposition" || g.bossExposed === "overheat") {
        finished = true;
        break;
      }
    }
    assert.equal(finished, true, `${cfg.id}.${cfg.antiPogoMove} failed to finish cleanly`);

    // 2) Air-parrying the anti-pogo counter works for every single boss!
    const gParry = encounter(cfg.floor);
    const pBoss = gParry.chief!;
    const pCues: Cue[] = [];
    gParry.cue = (cue) => pCues.push(cue);
    startAntiPogoMove(gParry, pBoss, cfg, 2);
    const tell = gParry.bossAntiPogoTell!;
    assert.ok(tell);

    // Advance until right before active frames, place player airborne inside overhead lane, press parry!
    while (gParry.bossSubPhase === 0 && gParry.bossTimer > 0.06) {
      gParry.step(1 / 60, idle);
    }
    gParry.player = { x: tell.x, y: tell.y - 36 };
    gParry.ground = undefined;
    gParry.air = 1;
    gParry.airDash = false;
    gParry.vy = 120;
    const gritBefore = gParry.grit;
    const hpBefore = gParry.hp;
    let parried = false;
    for (let i = 0; i < 30; i++) {
      gParry.freeze = 0;
      gParry.player.x = tell.x;
      if (gParry.bossMove === "frostFangSnap" || gParry.bossMove === "kessuiHeliParry") {
        gParry.player.y = Math.min(tell.y - 24, pBoss.y - 10);
      } else {
        gParry.player.y = tell.y - 36;
      }
      gParry.ground = undefined;
      gParry.step(1 / 60, i === 0 ? { ...idle, parry: true } : idle);
      if (pCues.includes("parryPerfect")) {
        parried = true;
        break;
      }
    }
    assert.equal(parried, true, `Air-parrying ${cfg.id}.${cfg.antiPogoMove} must succeed`);
    assert.equal(gParry.hp, hpBefore, `Air-parried ${cfg.id}.${cfg.antiPogoMove} must deal 0 damage`);
    assert.ok(gParry.vy <= -400, `Air-parrying ${cfg.id}.${cfg.antiPogoMove} must grant upward lift`);
    assert.equal(gParry.air, 0, "Air-parry must reset air jumps");
    assert.equal(gParry.airDash, true, "Air-parry must reset airDash");
    assert.equal(gParry.grit, gritBefore + 2, "Air-parrying boss strike must grant +2 Haki");
    assert.ok(gParry.bossHits >= 3 || pBoss.stagger > 0, "Air-parry must build +3 boss posture");
  }
});

test("repeated overhead boss pogo triggers anti-pogo counter, while pogoable moves never build anti-pogo pressure", () => {
  const g = encounter(0);
  const boss = g.chief!;
  const cfg = g.activeBossConfig;
  g.bossMove = "idle";
  g.bossTimer = 5;

  // 1) Pogoable boss state (e.g., rolling shell / keelPlow) MUST NOT increment bossPogoCount
  boss.pogoable = true;
  for (let hit = 0; hit < 3; hit++) {
    g.freeze = 0;
    g.swing = 0;
    g.player = { x: boss.x, y: boss.y - 84 };
    g.ground = undefined;
    g.vy = 100;
    g.step(1 / 60, { dir: 0, jump: false, hit: true, aim: 1, cast: false });
  }
  assert.equal(g.bossPogoCount, 0, "Pogoing an explicitly pogoable boss move must never build anti-pogo pressure");

  // 2) Non-pogoable repeated overhead pogo triggers the boss's anti-pogo counter!
  boss.pogoable = false;
  boss.hp = boss.max;
  g.bossHits = g.bossCombo = 0;
  for (let hit = 0; hit < 3; hit++) {
    g.freeze = 0;
    g.swing = 0;
    g.bossMove = "idle";
    g.bossTimer = 5;
    g.player = { x: boss.x, y: boss.y - 84 };
    g.ground = undefined;
    g.vy = 100;
    g.step(1 / 60, { dir: 0, jump: false, hit: true, aim: 1, cast: false });
  }
  // Next tick while hovering overhead in neutral dispatches anti-pogo counter
  g.freeze = 0;
  g.player = { x: boss.x, y: boss.y - 84 };
  g.ground = undefined;
  g.step(1 / 60, idle);
  assert.equal(g.bossMove, cfg.antiPogoMove, "Repeated overhead pogo pressure must trigger Blugori's anchorSkyHook");
});

// ============================================================================
// 3. ACTIVE PARRY SYSTEM & GAMEPAD PARRY WIRING
// ============================================================================

test("ground parry, 360° air parry, projectile reflection + boss kill cleanup, posture break, riposte, and Sekiro spam decay", () => {
  // A) Ground parry directional facing + 360° air parry
  const g = encounter(0);
  const boss = g.chief!;
  g.invincible = 0;
  g.bossMove = "idle";
  g.bossTimer = 5;
  boss.x = g.player.x + 90; // outside contact box during step, clearly to player's right
  boss.lunge = 0.2;
  g.face = -1; // Grounded facing AWAY from boss on the right -> cannot parry!
  g.step(1 / 60, { ...idle, parry: true });
  assert.ok(g.parryTimer > 0);
  const hpBeforeBackHit = g.hp;
  const backRes = g.resolveBossThreat(boss, 1, boss.x, boss.y - 24, "strike");
  assert.equal(backRes, "hurt", "Grounded parry facing away from strike behind player must not deflect");
  assert.equal(g.hp, hpBeforeBackHit - 1);

  // Grounded facing TOWARD boss on right -> ground parry succeeds!
  g.freeze = 0;
  g.invincible = 0;
  g.parryTimer = g.parryCooldown = g.parryRecovery = 0;
  g.parryAirUsed = false;
  g.player = { x: g.activeArena!.x + 155, y: g.activeArena!.floorY };
  g.ground = g.ledges.find((l) => l.y === g.activeArena!.floorY && l.x <= g.player.x && l.x + l.w > g.player.x);
  boss.x = g.player.x + 90;
  g.face = 1;
  g.grit = 0;
  g.step(1 / 60, { ...idle, parry: true });
  assert.ok(g.parryTimer > 0);
  const frontRes = g.resolveBossThreat(boss, 1, boss.x, boss.y - 24, "strike");
  assert.equal(frontRes, "parried", "Grounded parry facing toward incoming strike must succeed");
  assert.equal(g.grit, 2, "Grounded melee parry must grant +2 Haki");

  // Airborne facing AWAY -> 360° air parry succeeds!
  g.freeze = 0;
  g.invincible = 0;
  g.parryTimer = g.parryCooldown = g.parryRecovery = 0;
  g.parryAirUsed = false;
  g.ground = undefined;
  g.player.y = g.activeArena!.floorY - 60;
  g.face = -1; // still facing away from boss on right
  g.bossHits = g.bossCombo = 0;
  boss.stagger = 0;
  g.grit = 0;
  g.step(1 / 60, { ...idle, parry: true });
  assert.ok(g.parryTimer > 0);
  g.air = 1;
  g.airDash = false;
  const airRes = g.resolveBossThreat(boss, 1, boss.x, boss.y - 24, "strike");
  assert.equal(airRes, "parried", "Air parry must work 360° regardless of facing");
  assert.equal(g.vy, -420);
  assert.equal(g.air, 0);
  assert.equal(g.airDash, true);
  assert.equal(g.grit, 2);

  // B) Posture Break via consecutive melee parries (+3 posture each; Blugori staggerCombo = 6)
  const cues: Cue[] = [];
  g.cue = (c) => cues.push(c);
  g.freeze = 0;
  g.parryTimer = 0.15;
  const secondParry = g.resolveBossThreat(boss, 1, boss.x, boss.y - 24, "strike");
  assert.equal(secondParry, "parried");
  assert.ok(boss.stagger > 0, "Two melee parries (+6 posture) must Posture Break Blugori");
  assert.equal(g.bossMove, "stagger");
  assert.ok(cues.includes("postureBreak"));

  // C) Riposte bonus damage (+2 base vs +3 with rokuRiposte relic)
  const gRip = encounter(0);
  const rBoss = gRip.chief!;
  const ripCues: Cue[] = [];
  gRip.cue = (c) => ripCues.push(c);
  rBoss.x = gRip.player.x + 56;
  gRip.face = 1;
  gRip.riposteTimer = 0.65;
  gRip.riposteTarget = rBoss;
  const rHp0 = rBoss.hp;
  gRip.step(1 / 60, { dir: 1, jump: false, hit: true, cast: false });
  assert.equal(rBoss.hp, rHp0 - (fruitStats.Rubber.dmg + 2), "Base Riposte must deal baseDmg + 2");
  assert.equal(gRip.riposteTimer, 0, "Riposte consumes riposteTimer");
  assert.ok(ripCues.includes("riposte"));

  // With rokuRiposte relic -> +3 riposte bonus!
  gRip.relicLedger[3] = "collected";
  gRip.relicBonuses = computeRelicBonuses(gRip.relicLedger);
  gRip.freeze = 0;
  gRip.swing = 0;
  rBoss.stagger = 0;
  gRip.riposteTimer = 0.65;
  gRip.riposteTarget = rBoss;
  const rHp1 = rBoss.hp;
  gRip.step(1 / 60, { dir: 1, jump: false, hit: true, cast: false });
  assert.equal(rBoss.hp, rHp1 - (fruitStats.Rubber.dmg + 3), "Rokuogan Riposte relic must deal baseDmg + 3");

  // D) Projectile reflection + Boss kill cleanup bug fix!
  const gBolt = encounter(0);
  const bBoss = gBolt.chief!;
  bBoss.x = gBolt.player.x + 90;
  bBoss.hp = 1; // Reflected bolt will kill the boss!
  gBolt.bossLastPhase = 3;
  gBolt.bossMove = "idle";
  gBolt.bossTimer = 5;
  gBolt.face = 1;
  gBolt.grit = 0;
  // Spawn 1 bolt right at player (to reflect) + 2 extra hostile bolts in the same salvo
  gBolt.bolts = [
    { x: gBolt.player.x + 12, y: gBolt.player.y - 24, dx: -260, dy: 0, life: 2, heavy: false, source: bBoss, reflectable: true },
    { x: gBolt.player.x + 240, y: gBolt.player.y - 24, dx: -180, dy: 0, life: 2, heavy: false, source: bBoss, reflectable: true },
    { x: gBolt.player.x + 300, y: gBolt.player.y - 24, dx: -180, dy: 0, life: 2, heavy: false, source: bBoss, reflectable: true },
  ];
  gBolt.step(1 / 60, { ...idle, parry: true });
  assert.equal(gBolt.grit, 1, "Parrying a projectile must grant +1 Haki");
  const reflected = gBolt.bolts.find((b) => b.friendly);
  assert.ok(reflected, "Parried bolt must flip to friendly");
  for (let i = 0; i < 40 && gBolt.arenaState === "locked"; i++) {
    gBolt.freeze = 0;
    gBolt.step(1 / 60, idle);
  }
  assert.equal(gBolt.arenaState, "cleared", "Reflected bolt must kill 1 HP boss");
  assert.equal(gBolt.bolts.length, 0, "Killing boss via reflected bolt must leave zero surviving bolts in the salvo");

  // E) Sekiro spam decay on consecutive whiffs, reset on Perfect Parry
  const gSpam = encounter(0);
  const sBoss = gSpam.chief!;
  gSpam.bossMove = "idle";
  gSpam.bossTimer = 10;
  sBoss.x = gSpam.player.x + 400; // far away so parries whiff
  const windows: number[] = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    gSpam.bossTimer = 10;
    gSpam.step(1 / 60, { ...idle, parry: true });
    windows.push(Number(gSpam.parryDuration.toFixed(3)));
    // Wait out active + recovery + cooldown, staying inside spam decay window
    while (gSpam.parryTimer > 0 || gSpam.parryRecovery > 0 || gSpam.parryCooldown > 0) {
      gSpam.bossTimer = 10;
      gSpam.step(1 / 60, idle);
    }
  }
  assert.deepEqual(windows, [0.17, 0.11, 0.07], "Consecutive whiffed parries must tighten window 0.17 -> 0.11 -> 0.07");

  // Landing a Perfect Parry resets spam count back to 0!
  gSpam.bossTimer = 10;
  gSpam.step(1 / 60, { ...idle, parry: true });
  sBoss.x = gSpam.player.x + 80;
  sBoss.lunge = 0.2;
  gSpam.face = 1;
  assert.equal(gSpam.resolveBossThreat(sBoss, 1, sBoss.x, sBoss.y - 24, "strike"), "parried");
  assert.equal(gSpam.parrySpamCount, 0, "Perfect Parry must reset Sekiro spam penalty");
  gSpam.freeze = 0;
  gSpam.step(1 / 60, { ...idle, parry: true });
  assert.equal(Number(gSpam.parryDuration.toFixed(3)), 0.17, "Next parry after Perfect Parry must restore full 0.17s window");
});

test("gamepad LB and Y trigger edge-latched parry and mergeInputs omits parry when inactive", () => {
  const makePad = (pressed: number[]): GamepadLike => ({
    id: "Xbox Wireless Controller",
    index: 0,
    connected: true,
    mapping: "standard",
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, (_, i) => ({
      pressed: pressed.includes(i),
      value: pressed.includes(i) ? 1 : 0,
    })),
  });

  const tracker = new GamepadTracker();
  tracker.poll([makePad([])]); // initial connect sync

  for (const btn of [GAMEPAD_BUTTON.LB, GAMEPAD_BUTTON.Y]) {
    const press = tracker.poll([makePad([btn])]);
    assert.equal(press.hasActivity, true);
    assert.equal(press.justPressed.parry, true);
    const consumed = tracker.consumeGameplayInput();
    assert.equal(consumed.parry, true);

    // Holding button on next frame must NOT emit another parry edge
    const held = tracker.poll([makePad([btn])]);
    assert.equal(held.justPressed.parry, false);
    assert.equal(tracker.consumeGameplayInput().parry, false);

    // Release
    tracker.poll([makePad([])]);
  }

  const kbIdle = { dir: 0, jump: false, hit: false, cast: false, parry: false };
  const padIdle = tracker.consumeGameplayInput();
  const mergedIdle = mergeInputs(kbIdle, padIdle);
  assert.equal("parry" in mergedIdle, false, "mergeInputs MUST omit parry key completely when inactive");
  assert.equal(mergeInputs({ ...kbIdle, parry: true }, padIdle).parry, true);
  assert.equal(mergeInputs(kbIdle, { ...padIdle, parry: true }).parry, true);
});

// ============================================================================
// 4. INTENTIONAL MISSABLE PROGRESSION RELICS (ALL 7 FLOORS + ALL 7 EFFECTS)
// ============================================================================

test("all 7 floor relics are collectable, persist across retry, and permanently seal as missed when skipped", () => {
  // A) All 7 relics collect cleanly & persist across retry
  const g = new Escape("Rubber", "relic-collect");
  const cues: Cue[] = [];
  g.cue = (c) => cues.push(c);

  for (const floor of RELIC_ORDER) {
    g.level = floor;
    g.prepare();
    g.state = "play";
    const spec = g.blueprint.relic;
    assert.equal(spec.id, RELICS[floor].id);
    assert.ok(g.relicPickup, `Floor ${floor} must spawn its relic pickup`);
    assert.ok(spec.x >= 0 && spec.x <= g.width && spec.y >= 0 && spec.y <= g.worldHeight);
    assert.equal(
      g.walls.some((w) => spec.x > w.x && spec.x < w.x + w.w && spec.y > w.y && spec.y < w.y + w.h),
      false,
      `Floor ${floor} relic must not be embedded inside a solid wall`,
    );

    g.player = { x: spec.x, y: spec.y + 22 };
    g.step(1 / 60, idle);
    assert.equal(g.relicLedger[floor], "collected", `Floor ${floor} relic must collect on proximity`);
    assert.equal(g.relicPickup, null);
    assert.equal(g.relicBanner?.kind, "collected");
    assert.ok(cues.includes("relicPickup"));

    // Simulate death & same-floor retry -> collected relic persists and never respawns!
    g.state = "lost";
    g.retries = 3;
    g.retry();
    assert.equal(g.relicLedger[floor], "collected", `Floor ${floor} relic must persist across retry`);
    assert.equal(g.relicPickup, null, `Collected Floor ${floor} relic must not respawn on retry`);
  }
  assert.equal(collectedRelicCount(g.relicLedger), 7);
  assert.equal(missedRelicCount(g.relicLedger), 0);

  // B) Skipping Floor 0 relic and exiting gate permanently seals it as "missed"!
  const missRun = new Escape("Rubber", "relic-miss");
  const missCues: Cue[] = [];
  missRun.cue = (c) => missCues.push(c);
  missRun.state = "play";
  missRun.key = true;
  missRun.player = { x: missRun.gatePos.x, y: missRun.gatePos.y };
  assert.equal(missRun.relicWarning, true, "Approaching unlocked exit with unclaimed relic must show relicWarning");
  missRun.step(1 / 60, idle);
  assert.equal(missRun.state, "clear");
  assert.equal(missRun.relicLedger[0], "missed", "Leaving floor without collecting relic must permanently seal it");
  assert.equal(missRun.relicPickup, null);
  assert.ok(missCues.includes("gateSealed"));

  // Next floor keeps Floor 0 permanently sealed; even revisiting Floor 0 cannot respawn it!
  missRun.next();
  assert.equal(missRun.level, 1);
  assert.equal(missRun.relicLedger[0], "missed");
  assert.equal(missRun.sealFloorRelic(0), false, "Already-missed relic cannot be sealed twice");
  missRun.level = 0;
  missRun.prepare();
  assert.equal(missRun.relicPickup, null, "Permanently missed relic can never be obtained again in that run");

  // C) Defeating Magellan on Floor 6 without collecting Floor 6 relic permanently seals it on victory!
  const fin = encounter(6);
  assert.equal(fin.relicLedger[6], "available");
  fin.chief!.hp = 1;
  fin.wound(fin.chief!, 2);
  assert.equal(fin.state, "won");
  assert.equal(fin.relicLedger[6], "missed", "Winning Floor 6 without Floor 6 relic must permanently seal it");
});

test("every single one of the 7 relics applies its real movement or combat gameplay effect", () => {
  function withRelic(floor: FloorId, level = 0) {
    const g = new Escape("Rubber", `relic-fx-${floor}`);
    g.relicLedger[floor] = "collected";
    g.level = level;
    g.prepare();
    g.state = "play";
    return g;
  }

  // 1) soruStep (Floor 0): Up-Dash launches skyward, faster dash cooldown (-0.08s), Perfect Parry resets dashDelay!
  const base0 = new Escape("Rubber", "base-0");
  base0.state = "play";
  base0.step(1 / 60, { ...idle, aim: -1, dash: true });
  const baseDashDelay = base0.dashDelay;

  const soru = withRelic(0);
  soru.step(1 / 60, { ...idle, aim: -1, dash: true });
  assert.ok(soru.vy < -400, "soruStep Up+Dash must launch upward");
  assert.ok(soru.dashDelay < baseDashDelay - 0.05, "soruStep must shorten dash cooldown by 0.08s");
  // Perfect Parry resets dashDelay = 0
  soru.arenaState = "locked";
  soru.bossIntroTimer = 0;
  soru.dash = 0;
  soru.dashDelay = 0.4;
  soru.parryTimer = 0.15;
  soru.face = 1;
  const sBoss = soru.chief!;
  sBoss.x = soru.player.x + 40;
  sBoss.lunge = 0.2;
  assert.equal(soru.resolveBossThreat(sBoss, 1, sBoss.x, sBoss.y - 24, "strike"), "parried");
  assert.equal(soru.dashDelay, 0, "soruStep Perfect Parry must reset dashDelay to 0");

  // 2) busoCleave (Floor 1): +12 reach & hold-to-charge armor-breaking Great Slash (1.5x reach, 2x dmg, breaks shields)
  const buso = withRelic(1);
  assert.equal(buso.spec.reach, fruitStats.Rubber.reach + 12, "busoCleave must add +12 reach");
  // Charge for >= 0.42s (allowing for initial tap hitstop if a nearby prop was struck)
  for (let i = 0; i < 36 && !buso.chargeReady; i++) buso.step(1 / 60, { ...idle, hit: true });
  assert.equal(buso.chargeReady, true, "Holding attack >= 0.42s with busoCleave must ready Great Slash");
  // Place Riot Shielder facing player -> charged slash breaks frontal guard and deals 2x damage!
  const shielder = {
    x: buso.player.x + 120,
    y: buso.player.y,
    baseY: buso.player.y,
    vy: 0,
    dir: -1,
    kind: "shield" as const,
    large: false,
    hp: 6,
    max: 6,
    patrolMinX: 0,
    patrolMaxX: 2000,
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
    charge: 1,
  };
  buso.enemies = [shielder];
  buso.face = 1;
  buso.step(1 / 60, idle); // release hit -> triggers charged slash!
  assert.equal(shielder.hp, 6 - fruitStats.Rubber.dmg * 2, "busoCleave Great Slash must pierce shield for 2x damage");
  assert.ok(shielder.stun >= 0.85, "busoCleave Great Slash must guard-break & stun Riot Shielder");

  // 3) geppoMoon (Floor 2): +1 extra air jump & air kick clears nearby light bolts (r=68)
  const geppo = withRelic(2);
  geppo.ground = undefined;
  geppo.grace = 0;
  geppo.player.y -= 100;
  geppo.vy = 200;
  // First air jump
  geppo.step(1 / 60, { ...idle, jump: true, jumpHeld: true });
  assert.equal(geppo.air, 1);
  // Second air jump (enabled by geppoMoon without Pip!) + nearby light bolt cleared, heavy bolt kept
  geppo.vy = 200;
  geppo.bolts = [
    { x: geppo.player.x + 30, y: geppo.player.y - 22, dx: -100, dy: 0, life: 2, heavy: false },
    { x: geppo.player.x + 30, y: geppo.player.y - 22, dx: -100, dy: 0, life: 2, heavy: true },
  ];
  geppo.step(1 / 60, { ...idle, jump: true, jumpHeld: true });
  assert.equal(geppo.air, 2, "geppoMoon must grant an extra mid-air jump");
  assert.equal(geppo.bolts.length, 1, "geppoMoon air-kick must clear nearby light bolt");
  assert.equal(geppo.bolts[0].heavy, true, "geppoMoon air-kick must leave heavy bolts intact");

  // 4) rokuRiposte (Floor 3): wider parry window (+0.035s) & r=125 Perfect Parry clash shockwave (2 dmg)
  const roku = withRelic(3);
  roku.arenaState = "locked";
  roku.bossIntroTimer = 0;
  const rBoss = roku.chief!;
  roku.player = { x: roku.activeArena!.x + 220, y: roku.activeArena!.floorY };
  roku.ground = roku.ledges.find((l) => l.y === roku.activeArena!.floorY);
  rBoss.x = roku.player.x + 80;
  rBoss.lunge = 0.2;
  roku.face = 1;
  roku.step(1 / 60, { ...idle, parry: true });
  assert.equal(Number(roku.parryDuration.toFixed(3)), 0.205, "rokuRiposte must widen parry window to 0.205s");
  const rBossHpBefore = rBoss.hp;
  assert.equal(roku.resolveBossThreat(rBoss, 1, rBoss.x, rBoss.y - 24, "strike"), "parried");
  assert.equal(rBoss.hp, rBossHpBefore - 2, "rokuRiposte Perfect Parry shockwave must deal 2 damage to nearby boss");

  // 5) sharpShade (Floor 4): faster Shade Cloak cooldown (0.95s) & Shade Dash slices foes for 2 dmg + 1 Haki
  const shade = withRelic(4);
  assert.equal(Number(shade.shadeCooldownMax.toFixed(2)), 0.95, "sharpShade must reduce Shade Cloak cooldown to 0.95s");
  const guard = {
    x: shade.player.x + 32,
    y: shade.player.y,
    baseY: shade.player.y,
    vy: 0,
    dir: -1,
    kind: "guard" as const,
    large: false,
    hp: 5,
    max: 5,
    patrolMinX: 0,
    patrolMaxX: 2000,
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
    charge: 1,
  };
  shade.enemies = [guard];
  shade.face = 1;
  shade.grit = 0;
  shade.shadeCooldown = 0;
  for (let i = 0; i < 6; i++) {
    shade.freeze = 0;
    shade.step(1 / 60, i === 0 ? { ...idle, dir: 1, dash: true } : { ...idle, dir: 1 });
  }
  assert.equal(guard.hp, 3, "sharpShade dash-through must slice enemy for 2 damage");
  assert.equal(shade.grit, 1, "sharpShade dash-through must grant +1 Haki");

  // 6) haoshokuSurge (Floor 5): maxGrit = 12, +2 Haki on boss arena lock, +2 extra Tier-2 stagger
  const haoshoku = withRelic(5);
  assert.equal(haoshoku.maxGrit, 12, "haoshokuSurge must raise maxGrit to 12");
  const a5 = haoshoku.activeArena!;
  haoshoku.grit = 0;
  haoshoku.player = { x: a5.triggerX + 20, y: a5.floorY };
  haoshoku.step(1 / 60, idle);
  assert.equal(haoshoku.arenaState, "locked");
  assert.equal(haoshoku.grit, 2, "haoshokuSurge must grant +2 Haki when boss arena locks");
  haoshoku.grit = 6;
  haoshoku.bossIntroTimer = 0;
  haoshoku.bossMove = "idle";
  haoshoku.bossTimer = 5;
  haoshoku.bossHits = 0;
  const hBoss = haoshoku.chief!;
  hBoss.x = haoshoku.player.x + 160;
  haoshoku.face = 1;
  haoshoku.step(1 / 60, { ...idle, cast: true });
  assert.equal(haoshoku.bossHits, 4, "haoshokuSurge Tier-2 Haki Art must apply base 2 + 2 bonus stagger");

  // 7) awakenedGear (Floor 6): 3rd connected basic slash fires piercing Fruit wave (180px, 2 dmg) & 30% faster heal
  const awake = withRelic(6);
  assert.ok(awake.healDuration < 0.62, `awakenedGear must reduce healDuration to ~0.60s (got ${awake.healDuration.toFixed(3)})`);
  const nearDummy = {
    x: awake.player.x + 48,
    y: awake.player.y,
    baseY: awake.player.y,
    vy: 0,
    dir: -1,
    kind: "guard" as const,
    large: false,
    hp: 30,
    max: 30,
    patrolMinX: 0,
    patrolMaxX: 2000,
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
    charge: 1,
  };
  const farDummy = { ...nearDummy, x: awake.player.x + 155, hp: 10, max: 10 }; // beyond 102px melee reach, inside 180px wave!
  awake.enemies = [nearDummy, farDummy];
  awake.face = 1;
  for (let hit = 0; hit < 3; hit++) {
    awake.freeze = 0;
    awake.swing = 0;
    awake.player.x = nearDummy.x - 48;
    awake.step(1 / 60, { ...idle, hit: true });
  }
  assert.equal(farDummy.hp, 8, "awakenedGear 3rd connected slash must fire 180px piercing Fruit wave for 2 damage");
});

test("duel framing fits both walls and contact stays inside each keeper's hurtbox", () => {
  const heights: number[] = [];
  const zooms: number[] = [];
  const layouts = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const game = encounter(i);
    const boss = game.chief!;
    const hurt = game.getEnemyHurtbox(boss);
    const contact = game.getEnemyContactHitbox(boss);
    const push = game.getEnemyPushbox(boss);
    heights.push(hurt.h);
    assert.ok(contact.w < hurt.w && contact.h < hurt.h && push.w <= contact.w);
    assert.equal(hurt.y + hurt.h, contact.y + contact.h);
    const arena = game.activeArena!;
    layouts.add(JSON.stringify(game.ledges.filter(l => l.oneWay && l.x >= arena.x)
      .map(l => [l.x - arena.x, arena.floorY - l.y, l.w])));
    for (const [w,h] of [[390,844], [844,390], [1280,720], [1920,810]]) {
      const view = updateCamera(game, createCamState(), w,h,false,1/60);
      assert.ok(view.camX <= arena.x && view.camX + view.viewW >= arena.x + arena.w);
      assert.ok((arena.floorY-view.camY)*view.zoom <= h-60);
      if (w === 1920) zooms.push(view.zoom);
    }
  }
  assert.equal(layouts.size,7);
  assert.ok(heights[6] > 3 * heights[1]);
  assert.ok(zooms[6] < zooms[1]);
});
