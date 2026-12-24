import assert from "node:assert/strict";
import test from "node:test";
import { Run, readSave, type Controls } from "../src/app/play/escape/breakout/run";
import { allies, world, zoneAt, WORLD_W, WORLD_H, SEA_Y } from "../src/app/play/escape/breakout/world";

function ctrl(a: Partial<Controls> = {}): Controls {
  return { dir: 0, jump: false, hit: false, cast: false, ...a };
}

function tick(g: Run, n = 1, a: Partial<Controls> = {}) {
  const input = ctrl(a);
  for (let i = 0; i < n; i++) g.step(input);
}

/** Real-controller helper: run toward targetX while on ground, jump with hold, arc toward landX! */
function jumpToLedge(g: Run, takeoffX: number, targetX: number, targetY: number) {
  for (let i = 0; i < 120; i++) {
    if (Math.abs(g.x - takeoffX) <= 10 && g.onGround) break;
    g.step(ctrl({ dir: g.x < takeoffX ? 1 : -1 }));
  }
  const dir = targetX >= g.x ? 1 : -1;
  g.step(ctrl({ dir, jump: true, jumpHeld: true }));
  for (let i = 0; i < 75; i++) {
    const steer = Math.abs(g.x - targetX) <= 10 ? 0 : g.x < targetX ? 1 : -1;
    g.step(ctrl({ dir: steer, jumpHeld: g.vy < 0 }));
    if (g.onGround && Math.abs(g.y - targetY) <= 4) return true;
  }
  return g.onGround && Math.abs(g.y - targetY) <= 4;
}

test("Cathedral-scale carved world strictly descends Act I (0m → -950m) & ascends Act II (-950m → 0m) with zero cramped rooms", () => {
  assert.ok(world.zones.length >= 40);
  // Every single playable zone must have generous Hollow Knight cathedral vertical height (>= 520px)!
  for (const z of world.zones) {
    assert.ok(z.h >= 520, `Zone ${z.id} (${z.name}) is cramped: h=${z.h} < 520`);
  }

  const maxAct1Y = Math.max(...world.zones.filter((z) => z.floor <= 7).map((z) => z.y + z.h));
  assert.ok(maxAct1Y > 17000, `Expected deep vertical descent, got ${maxAct1Y}`);
  assert.ok(world.zoneById.kennels.y > world.zoneById.hub.y + 1500);
  assert.ok(world.zoneById.dust.y > world.zoneById.kennels.y + 3000);
  assert.ok(world.zoneById.magma.y > world.zoneById.dust.y + 2200);
  assert.ok(world.zoneById.frozen.y > world.zoneById.magma.y + 2500);
  assert.ok(world.zoneById.abyss.y > world.zoneById.frozen.y + 3000);
  assert.ok(world.zoneById.ace.y + world.zoneById.ace.h >= 17000);

  // Act II strictly ascends back to 0m
  assert.ok(world.zoneById.landing.y < world.zoneById.ace.y - 6000);
  assert.ok(world.zoneById.overlook.y < world.zoneById.landing.y - 2500);
  assert.ok(world.zoneById.station.y < world.zoneById.overlook.y - 800);
  assert.equal(world.zoneById.last.y, 0);
  assert.equal(world.zoneById.gates.y, 0);

  // Outer perimeter below Sea Level is 100% sealed in bedrock
  const leftWall = world.solids.filter((s) => s.bedrock && s.x === 0 && s.y + s.h > SEA_Y);
  const rightWall = world.solids.filter((s) => s.bedrock && s.x + s.w === WORLD_W && s.y + s.h > SEA_Y);
  const bottomFloor = world.solids.filter((s) => s.bedrock && s.y + s.h === WORLD_H);
  assert.ok(leftWall.length > 0 && rightWall.length > 0 && bottomFloor.length > 0);
});

test("Zero full-width solid platform blockers & generous ceiling headroom above every platform", () => {
  for (const p of world.platforms) {
    if (p.kind === "lift" || p.kind === "edge") continue;
    const leftBlocked = world.solids.some(
      (s) => s.bedrock && s.x + s.w >= p.x - 10 && s.x <= p.x + 8 && s.y <= p.y && s.y + s.h >= p.y + p.h,
    );
    const rightBlocked = world.solids.some(
      (s) => s.bedrock && s.x <= p.x + p.w + 10 && s.x + s.w >= p.x + p.w - 8 && s.y <= p.y && s.y + s.h >= p.y + p.h,
    );
    assert.ok(
      !(leftBlocked && rightBlocked),
      `SOFT-LOCK BLOCKER: plat(${p.x}, ${p.y}, w=${p.w}, kind=${p.kind}) seals BOTH walls!`,
    );

    if (p.kind === "rail") continue;
    // Check actual solid ceiling directly above the middle of the platform!
    const midX = p.x + p.w / 2;
    let lowestCeil = -Infinity;
    for (const s of world.solids) {
      if (!s.bedrock) continue;
      if (s.x < midX && s.x + s.w > midX && s.y + s.h <= p.y) {
        if (s.y + s.h > lowestCeil) lowestCeil = s.y + s.h;
      }
    }
    const headroom = p.y - lowestCeil;
    assert.ok(
      headroom >= 140,
      `Tight solid ceiling above plat(${p.x}, ${p.y}, w=${p.w}): headroom=${headroom}px < 140px`,
    );
  }
});

test("Strict solid-platform rule: no S+Space drop-through, no jumping up through ledges, zero jump shake", () => {
  const g = new Run();
  // Stand on Infiltration Dock's solid archBridge platform (x:700..880, y:440)
  g.teleport(790, 440);
  tick(g, 4);
  assert.equal(g.y, 440);
  assert.equal(g.onGround, true);

  // Pressing Down + Jump MUST NOT pass through the solid platform
  tick(g, 1, { aim: 1, jump: true, jumpHeld: true });
  tick(g, 12, { aim: 1 });
  assert.ok(g.y <= 440, `Player dropped through solid platform! y=${g.y}`);

  // Standing below the solid platform (y:560) and jumping UP MUST bonk its solid underside (y:468)
  g.teleport(790, 560);
  tick(g, 1, { jump: true, jumpHeld: true });
  let minY = g.y;
  for (let i = 0; i < 40; i++) {
    g.step(ctrl({ jumpHeld: true }));
    if (g.y < minY) minY = g.y;
  }
  assert.ok(minY >= 530, `Player passed UP through solid platform! minY=${minY}`);

  // Normal jump and landing produces ZERO camera trauma
  g.teleport(320, 560);
  g.trauma = 0;
  tick(g, 1, { jump: true, jumpHeld: true });
  tick(g, 60);
  assert.equal(g.trauma, 0);
});

test("Real walk-off Act I vertical plunges (NO S+Space): Anchorworks → Crimson Watch and Level 1 → Level 2", () => {
  const g = new Run();
  assert.equal(g.zone.id, "dock");
  assert.equal(g.depthMeters, 0);

  // Walk west off Anchorworks floor (y:720) into the 400px open shaft (x:1840..2240)
  g.teleport(2290, 720);
  tick(g, 45, { dir: -1 });
  tick(g, 70);
  assert.ok(g.y > 760, `Expected real walk-off plunge down shaft, stayed at y=${g.y}`);

  // Level 1 Warden's Crossing → Level 2 Drop-In Kennels 1,400px continuous plunge!
  g.teleport(6740, 1520);
  tick(g, 35, { dir: 1 });
  tick(g, 120);
  assert.equal(g.zone.id, "kennels");
  assert.equal(g.y, 2920);
  assert.ok(g.depthMeters < -100);
});

test("REAL physics climb up Level 3 West & East Heat Shafts to flip BOTH levers (zero teleports inside shafts!)", () => {
  // 1. Climb ALL THE WAY UP West Heat Shaft (y:6960 → 6160) using real single-jumps and flip West Override!
  const g = new Run();
  g.teleport(600, 6960);
  tick(g, 5);
  assert.equal(g.zone.id, "west");

  const westSteps: [number, number, number][] = [
    [620, 740, 6848],
    [690, 520, 6736],
    [570, 740, 6624],
    [690, 520, 6512],
    [570, 740, 6400],
    [690, 520, 6288],
    [570, 740, 6160],
  ];
  for (const [takeoff, landX, landY] of westSteps) {
    const ok = jumpToLedge(g, takeoff, landX, landY);
    assert.ok(ok, `Failed real climb step in West Heat Shaft to (${landX}, ${landY}), ended at (${Math.round(g.x)}, ${Math.round(g.y)})`);
  }
  // Walk to West Override lever (x:840, y:6160) and flip it!
  for (let i = 0; i < 60 && Math.abs(g.x - 840) > 12; i++) g.step(ctrl({ dir: g.x < 840 ? 1 : -1 }));
  tick(g, 1, { use: true });
  assert.ok(g.has("West"), "Player MUST be able to physically reach & flip West Override lever!");

  // 2. Climb ALL THE WAY UP East Heat Shaft (y:6960 → 6160) using real single-jumps and flip East Override!
  g.teleport(5220, 6960);
  tick(g, 5);
  assert.equal(g.zone.id, "east");

  const eastSteps: [number, number, number][] = [
    [5200, 5090, 6848],
    [5150, 5320, 6736],
    [5270, 5090, 6624],
    [5150, 5320, 6512],
    [5270, 5090, 6400],
    [5150, 5320, 6288],
    [5270, 5090, 6160],
  ];
  for (const [takeoff, landX, landY] of eastSteps) {
    const ok = jumpToLedge(g, takeoff, landX, landY);
    assert.ok(ok, `Failed real climb step in East Heat Shaft to (${landX}, ${landY}), ended at (${Math.round(g.x)}, ${Math.round(g.y)})`);
  }
  for (let i = 0; i < 60 && Math.abs(g.x - 5000) > 12; i++) g.step(ctrl({ dir: g.x < 5000 ? 1 : -1 }));
  tick(g, 1, { use: true });
  assert.ok(g.has("East"), "Player MUST be able to physically reach & flip East Override lever!");

  // 3. Dustbowl Blast Door now opens → plunge into Minotaurus Pit → Aerial Dive smashes floor into Level 4 Magma Hub!
  g.teleport(2980, 6960);
  tick(g, 130);
  assert.equal(g.zone.id, "pit");
  assert.equal(g.y, 8400);

  g.mark("Dive");
  g.teleport(2980, 8400);
  tick(g, 1, { jump: true, jumpHeld: true });
  tick(g, 14, { jumpHeld: true });
  tick(g, 1, { aim: 1, cast: true });
  tick(g, 110);
  assert.ok(g.has("smash:pit"));
  assert.equal(g.zone.id, "magma");
  assert.equal(g.y, 9840);
});

test("Level 5 Hidden Trapdoor → Newkama Land → Secret Tunnel plunge into Level 6 Eternal Hell", () => {
  const g = new Run();
  g.mark("clear:cauldron");
  g.teleport(640, 13880);
  assert.equal(g.poisoned, true);
  tick(g, 35, { dir: 1 });
  tick(g, 80);
  assert.equal(g.zone.id, "sanctuary");
  assert.equal(g.y, 15160);

  g.teleport(1360, 15160);
  tick(g, 1, { use: true });
  assert.ok(g.has("Ivankov") && g.has("Gear 5") && g.has("Burst"));
  assert.equal(g.poisoned, false);

  g.teleport(2120, 15160);
  tick(g, 110);
  assert.equal(g.zone.id, "abyss");
  assert.equal(g.y, 16560);
});

test("Act II physical Cargo Lift ascent, Bon Clay bypass, Wall-Climb kick & combat", () => {
  const wc = new Run();
  wc.mark("Climb");
  wc.teleport(400, 6960);
  tick(wc, 1, { jump: true, jumpHeld: true, dir: -1 });
  tick(wc, 18, { jumpHeld: true, dir: -1 });
  assert.equal(wc.wallDir, -1);
  tick(wc, 1, { jump: true, jumpHeld: true, dir: -1 });
  assert.ok(wc.vy < -700 && wc.vx > 200);

  const m = world.metrics;
  for (const rescued of [false, true]) {
    const g = new Run();
    if (rescued) g.mark("Bon Clay");
    g.teleport(8440, m.liftBottomY);
    tick(g, 1, { use: true });
    assert.equal(g.activeArena?.id, "lift");
    tick(g, 60);
    assert.ok(g.liftY < m.liftBottomY - 5);
    g.enemies = g.enemies.filter((e) => e.arenaId !== "lift");
    tick(g, 75);
    assert.equal(g.wave, 2);
    g.enemies = g.enemies.filter((e) => e.arenaId !== "lift");
    g.x = m.bypassX - 80;
    tick(g, 1, { use: true });
    assert.equal(g.has("armBypass"), rescued);
    assert.equal(g.has("clear:lift"), rescued);
    if (rescued) assert.equal(g.liftY, m.liftTopY);
  }

  // Cracked wall & Riot Barricade smashing
  const cb = new Run();
  cb.teleport(3860, 560);
  cb.face = 1;
  tick(cb, 1, { hit: true });
  tick(cb, 4);
  assert.ok(cb.has("wallmeat1"));

  cb.mark("Flame");
  cb.equip("Flame");
  cb.teleport(8260, 4440);
  cb.face = 1;
  tick(cb, 1, { cast: true });
  tick(cb, 20);
  assert.ok(cb.has("b1"));
});

test("Hollow Knight / Silksong architectural landmarks, platform variety & interconnected shortcut loops", () => {
  const styles = new Set(world.platforms.map((p) => p.style));
  for (const req of ["archBridge", "cantilever", "outcrop", "truss", "crystal", "shrine", "crumble", "lift", "rail"]) {
    assert.ok(styles.has(req as never), `Missing sculpted platform style: ${req}`);
  }
  assert.ok(world.landmarks.length >= 60);

  // Shortcut Loop 1: Level 1 Crimson Watch ↔ Level 2 Holding Pens
  const g = new Run();
  g.teleport(3720, 2120);
  tick(g, 25);
  assert.equal(g.y, 2120);
  g.teleport(3720, 2760);
  tick(g, 1, { use: true });
  assert.ok(g.has("Short12"));
  g.teleport(3720, 2120);
  tick(g, 70);
  assert.ok(g.y > 2400);

  // Shortcut Loop 2: Level 4 Searing Block ↔ Level 5 Frostbyte Cavern
  const g2 = new Run();
  g2.teleport(1360, 10160);
  tick(g2, 25);
  assert.equal(g2.y, 10160);
  g2.teleport(1360, 12600);
  tick(g2, 1, { use: true });
  assert.ok(g2.has("Short45"));
  g2.teleport(1360, 10160);
  tick(g2, 45);
  assert.ok(g2.y > 10240);
});

test("Safe Cell persistence, save/load v3, and Gates of Justice endings", () => {
  for (const all of [false, true]) {
    const g = new Run();
    if (all) g.mark(...Object.keys(allies));
    else g.mark("Ivankov");
    g.mark("Flame", "Stretch", "Dive", "Double", "Climb", "Dash", "Key", "Burst");

    const c9 = world.cells.find((c) => c.item.id === "cell9")!;
    g.teleport(c9.item.x, c9.item.y);
    tick(g, 1, { use: true });
    assert.equal(g.cell, "cell9");
    const saved = readSave(JSON.stringify(g.save()));
    assert.ok(saved && saved.version === 3 && saved.cell === "cell9");
    g.panel = "play";

    g.teleport(8560, 560);
    tick(g, 3);
    assert.equal(g.activeArena?.id, "gates");
    const boss = g.enemies.find((e) => e.kind === "demon")!;
    boss.hp = boss.max * 0.5;
    tick(g);
    assert.equal(boss.phase, 2);
    boss.hp = boss.max * 0.2;
    tick(g);
    assert.ok(g.phase3);
    boss.hp = 0;
    tick(g, 240);
    assert.equal(g.panel, "end");
    assert.equal(g.trueEnding, all);
  }
  assert.equal(readSave("{"), null);
  assert.equal(readSave(JSON.stringify({ version: 2 })), null);
  assert.equal(zoneAt(240, 560).id, "dock");
});
