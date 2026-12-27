import { ABYSS_FLOOR } from "../src/app/play/escape/breakout/escapes";
import assert from "node:assert/strict";
import test from "node:test";
import { boonOf } from "../src/app/play/escape/breakout/boons";
import { Run, readSave, type Controls } from "../src/app/play/escape/breakout/run";
import { allies, SOAR_CHARGE, world, zoneAt, WORLD_W, WORLD_H, SEA_Y } from "../src/app/play/escape/breakout/world";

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

test("REAL physics traversal of Level 3 West & East Cogwork Galleries + Horizontal Clawline unlock & ring chain!", () => {
  // 1. West Cogwork Gallery
  const g = new Run();
  g.teleport(160, 6960);
  tick(g, 2);
  assert.equal(g.zone.id, "west");
  // Flip West Override on the upper sanctuary balcony (x:840, y:6160)
  g.teleport(840, 6160);
  tick(g, 1, { use: true });
  assert.ok(g.has("West"), "Player MUST be able to flip West Override lever!");

  // 2. East Cogwork Gauntlet: claim Horizontal Clawline (Stretch) on the eastern balcony (6280, 6160),
  // then chain Horizontal Clawline westward across rings (5860 -> 5580 -> Watch snail 5320) to East Override (5000, 6160)!
  g.teleport(6280, 6160);
  tick(g, 1, { use: true });
  assert.ok(g.hasClawline, "East Cogwork chest MUST unlock Horizontal Clawline!");

  g.teleport(6090, 6160);
  g.face = -1;
  g.step(ctrl({ claw: true, dir: -1 }));
  assert.ok(g.claw && g.claw.kind === "ring", `Expected westward Clawline lock onto ring at 5860, got ${g.claw?.kind}`);
  for (let i = 0; i < 30 && g.claw; i++) g.step(ctrl({ dir: -1 }));
  assert.ok(g.x < 5900 && g.vy < -400, `Expected westward Clawline arrival & vault pop, got x=${g.x}, vy=${g.vy}`);

  g.teleport(5000, 6160);
  tick(g, 1, { use: true });
  assert.ok(g.has("East"), "Player MUST be able to flip East Override lever!");

  // 3. Dustbowl Blast Door opens -> plunge into Minotaurus Pit -> Aerial Dive smashes floor into Level 4 Magma Hub!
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
  wc.teleport(120, 6960); // West Cogwork Gallery left bedrock wall sits at x = 80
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
    // Bon Clay's hatch opens once only the last wave is left
    const last = world.arenaById.lift.waves.length;
    for (let wave = 2; wave < last; wave++) {
      assert.equal(g.bypass, false);
      g.enemies = g.enemies.filter((e) => e.arenaId !== "lift");
      tick(g, 75);
      assert.equal(g.wave, wave);
    }
    g.enemies = g.enemies.filter((e) => e.arenaId !== "lift");
    g.x = m.bypassX - 80;
    tick(g, 1, { use: true });
    assert.equal(g.has("armBypass"), rescued);
    assert.equal(g.has("clear:lift"), rescued);
    if (rescued) {
      const hp = g.hp;
      // The car carries the player up the rest of the shaft and never drops them
      for (let i = 0; i < 260; i++) g.step(ctrl({ dir: 1, jump: i % 40 === 0 }));
      assert.equal(g.liftY, m.liftTopY);
      assert.ok(g.y <= m.liftTopY && g.hp === hp);
      tick(g, 60);
      tick(g, 240, { dir: -1 });
      assert.ok(g.x < 8040, "the overlook is open at the top");
    } else {
      for (const dir of [-1, 1]) {
        tick(g, 200, { dir });
        assert.ok(g.x > 8040 && g.x < 8880 && g.y <= g.liftY, "nobody steps off the moving lift");
      }
    }
  }

  // Cracked wall
  const cb = new Run();
  cb.teleport(3860, 560);
  cb.face = 1;
  tick(cb, 1, { hit: true });
  tick(cb, 40);
  assert.ok(!cb.has("wallmeat1") && cb.chips.get("wallmeat1") === 1, "the first blow only finds the flaw");
  tick(cb, 1, { hit: true });
  tick(cb, 4);
  assert.ok(cb.has("wallmeat1"));
});

test("Hollow Knight / Silksong architectural landmarks, platform variety & interconnected shortcut loops", () => {
  const styles = new Set(world.platforms.map((p) => p.style));
  for (const req of ["archBridge", "cantilever", "outcrop", "truss", "crystal", "crumble", "lift"]) {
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
  g2.teleport(1260, 10160); // beside the wind that leaks through the hatch
  tick(g2, 25);
  assert.equal(g2.y, 10160);
  g2.teleport(1360, 12600);
  g2.teleport(1500, 12600);
  tick(g2, 1, { use: true });
  assert.ok(g2.has("Short45"));
  g2.teleport(1260, 10160);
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
    assert.ok(g.pierGoes > 0 && !g.phase3);
    // He gets a death scene before the ending rolls
    boss.hp = 0;
    tick(g, 480);
    assert.equal(g.panel, "end");
    assert.equal(g.trueEnding, all);
  }
  assert.equal(readSave("{"), null);
  assert.equal(readSave(JSON.stringify({ version: 2 })), null);
  assert.equal(zoneAt(240, 560).id, "dock");
});

test("Silksong platforming feel: half-step apex, tap-hop, buffered short-hop, coyote N/N+1, wall-coyote & corner correction", () => {
  // 1. Measure from the first airborne tick, including the apex assist.
  const g = new Run();
  g.teleport(320, 560);
  tick(g, 3);
  const startY = g.y;
  g.step(ctrl({ jump: true, jumpHeld: true }));
  let minFullY = g.y;
  let apexTick = 1;
  for (let i = 1; i <= 60; i++) {
    g.step(ctrl({ jumpHeld: true }));
    if (g.y < minFullY) {
      minFullY = g.y;
      apexTick = i + 1;
    }
    if (g.onGround) break;
  }
  const fullApex = startY - minFullY;
  assert.ok(Math.abs(fullApex - 180) <= 3, `Full jump rose ${fullApex.toFixed(1)} px`);
  assert.ok(Math.abs(apexTick - 24) <= 1, `Apex at tick ${apexTick}`);

  // 2. Tap hop (release after 1 tick) must be a crisp short hop (< 45% of full jump)
  g.teleport(320, 560);
  tick(g, 3);
  g.step(ctrl({ jump: true, jumpHeld: true }));
  let minTapY = g.y;
  for (let i = 0; i < 45; i++) {
    g.step(ctrl({ jumpHeld: false }));
    if (g.y < minTapY) minTapY = g.y;
    if (g.onGround) break;
  }
  const tapApex = startY - minTapY;
  assert.ok(tapApex > 30 && tapApex < fullApex * 0.45, `Tap hop ratio off: tap=${tapApex.toFixed(1)} vs full=${fullApex.toFixed(1)}`);

  // 3. Use a real descent so that a fresh teleport's coyote time cannot
  // masquerade as a buffered jump. Release before touching the ground.
  tick(g, 1, { jump: true, jumpHeld: true });
  for (let i = 0; i < 60 && !(g.vy > 0 && g.y > 510); i++) tick(g, 1, { jumpHeld: true });
  tick(g, 1, { jump: true, jumpHeld: true });
  assert.ok(g.vy > 0 && !g.onGround);
  for (let i = 0; i < 5 && !g.onGround; i++) tick(g);
  assert.equal(g.onGround, true);
  tick(g);
  assert.ok(g.vy < 0, "Landing should consume the buffered jump");
  let minBufY = g.y;
  for (let i = 0; i < 30 && !g.onGround; i++) {
    tick(g);
    minBufY = Math.min(minBufY, g.y);
  }
  const bufApex = startY - minBufY;
  assert.ok(bufApex > 30 && bufApex <= tapApex, `Buffered short hop rose ${bufApex.toFixed(1)} px`);

  // 4. Walk off the actual west edge of Anchorworks, then press on tick N.
  const runCoyote = (n: number) => {
    const c = new Run();
    c.teleport(2270, 720);
    for (let i = 0; i < 16 && c.onGround; i++) tick(c, 1, { dir: -1 });
    assert.equal(c.onGround, false);
    tick(c, n - 1, { dir: -1 });
    tick(c, 1, { dir: -1, jump: true, jumpHeld: true });
    return c.vy < -500;
  };
  assert.equal(runCoyote(7), true);
  assert.equal(runCoyote(8), false);

  // 5. Wall-coyote window: touch wall, release stick for 5 ticks, then press Jump -> wall-kick STILL fires!
  const wc = new Run();
  wc.mark("Climb");
  wc.teleport(120, 6960); // West Cogwork Gallery left bedrock wall sits at x = 80
  wc.step(ctrl({ jump: true, jumpHeld: true, dir: -1 }));
  for (let i = 0; i < 16; i++) wc.step(ctrl({ jumpHeld: true, dir: -1 }));
  assert.equal(wc.wallDir, -1);
  // Release direction completely for 5 ticks (simulates real human releasing stick before pressing Space!)
  for (let i = 0; i < 5; i++) wc.step(ctrl({ dir: 0 }));
  wc.step(ctrl({ jump: true, jumpHeld: true, dir: 0 }));
  assert.ok(wc.vy < -750 && wc.vx > 250, `Wall-coyote kick failed! vx=${wc.vx}, vy=${wc.vy}`);

  // 6. Ceiling corner correction: clip outer 8px of solid platform underside -> smoothly nudges past!
  const cc = new Run();
  // Dock solid archBridge is x:700..880, y:440..468; player HALF_W=16 -> standing at x=690 clips left edge by 6px!
  cc.teleport(690, 560);
  cc.step(ctrl({ jump: true, jumpHeld: true }));
  let highestY = cc.y;
  for (let i = 0; i < 28; i++) {
    cc.step(ctrl({ jumpHeld: true }));
    if (cc.y < highestY) highestY = cc.y;
  }
  assert.ok(highestY < 470, `Corner correction failed to nudge past 6px lip: highestY=${highestY}`);

  // 7. Game-feel juice invariants: overlapping hit-stops recover cleanly & squash/trauma return to rest
  const jf = new Run();
  jf.teleport(320, 560);
  jf.effect(jf, "#ffe39c", 80, 4);
  jf.squash(1.3, 0.72);
  tick(jf, 2);
  jf.effect(jf, "#ffe39c", 80, 4);
  tick(jf, 80);
  assert.equal(jf.freeze, 0);
  assert.equal(jf.trauma, 0);
  assert.ok(Math.abs(jf.scaleX - 1) < 0.02 && Math.abs(jf.scaleY - 1) < 0.02);
});

test("Silksong Horizontal-Only Clawline (replaces W+Space grapple) & Pogo-Everything (Orbs + Spikes)", () => {
  // 1. W + Space NEVER triggers old upward grapple anymore!
  const g = new Run();
  g.mark("Stretch", "Flame");
  g.teleport(5500, 17080); // Ace's Cell practice ledge next to horizontal ring at (5760, 17030)
  g.face = 1;
  g.step(ctrl({ aim: -1, jump: true, jumpHeld: true }));
  assert.equal(g.claw, undefined, "W + Space must NOT trigger Clawline or old grapple!");

  // 2. Horizontal Clawline (Q) zips STRICTLY horizontally to ring (5860, 16780), vaults & resets air options!
  const gc = new Run();
  gc.mark("Stretch", "Flame");
  gc.teleport(5620, 16820);
  gc.face = 1;
  gc.double = false;
  gc.airDash = false;
  gc.step(ctrl({ claw: true, dir: 1 }));
  assert.ok(gc.claw && gc.claw.kind === "ring", `Expected Clawline lock onto ring, got ${gc.claw?.kind}`);
  assert.equal(gc.claw!.tipY, gc.claw!.originY, "Clawline must fire STRICTLY horizontally (tipY === originY)");
  const launchY = gc.y;
  for (let i = 0; i < 30 && gc.claw; i++) {
    assert.equal(gc.y, launchY, "Horizontal Clawline pull must hold exact Y with zero vertical drop!");
    gc.step(ctrl({ dir: 1 }));
  }
  assert.equal(gc.claw, undefined, "Clawline should finish zipping to ring");
  assert.ok(gc.x > 5820 && gc.vy < -450, `Expected arrival near ring & Silksong vault pop, got x=${gc.x}, vy=${gc.vy}`);
  assert.equal(gc.airDash, true, "Clawline ring MUST refresh Air Dash");
  assert.equal(gc.double, true, "Clawline ring MUST refresh Double Jump");
  assert.equal(gc.airClaw, true, "Clawline ring MUST refresh Clawline");

  // 3. Strictly horizontal rejection: ring far ABOVE player is NOT targeted!
  gc.teleport(5860, 17200); // 420px below ring at (5860, 16780)
  gc.face = 1;
  assert.equal(gc.clawTarget, null, "Clawline must NOT target objects vertically above the player!");

  // 4. Horizontal Clawline onto an Enemy deals damage, refunds Haki & vaults!
  const ge = new Run();
  ge.mark("Stretch");
  ge.teleport(760, 560); // Infiltration Dock guard is at (980, 560)
  ge.haki = 2;
  ge.face = 1;
  const foe = ge.enemies.find((e) => Math.abs(e.x - 980) < 120)!;
  const startHp = foe.hp;
  ge.step(ctrl({ claw: true, dir: 1 }));
  assert.equal(ge.claw?.kind, "enemy");
  for (let i = 0; i < 40 && ge.claw; i++) ge.step(ctrl({ dir: 1 }));
  assert.ok(foe.hp < startHp, "Clawline must damage struck enemy");
  assert.ok(ge.haki > 2, `Clawline enemy hit must refund Haki (got ${ge.haki})`);
  assert.ok(ge.vy < -550, `Clawline enemy hit must vault upward (vy=${ge.vy})`);

  // 5. Silksong Down-Strike Pogo off Void Pogo Orb AND Spikes!
  const gp = new Run();
  // The first Crimson Watch orb is at (2715, 1740)
  gp.teleport(2715, 1700);
  gp.onGround = false;
  gp.vy = 200;
  gp.double = false;
  gp.airDash = false;
  gp.step(ctrl({ aim: 1, hit: true }));
  tick(gp, 2);
  assert.ok(gp.vy < -750, `Expected high pogo bounce off Void Orb, got vy=${gp.vy}`);
  assert.equal(gp.double, true, "Void Orb pogo must refresh Double Jump");
  assert.ok(gp.orbPulses.size > 0, "Void Orb pogo must emit resonance pulse");

  // Spike pogo in Crimson Watch (spikes at x:2240..3560, y:2116)
  gp.teleport(2400, 2068);
  gp.onGround = false;
  gp.vy = 180;
  gp.cool = 0;
  gp.swing = 0;
  gp.step(ctrl({ aim: 1, hit: true }));
  tick(gp, 2);
  assert.ok(gp.vy < -700, `Expected metallic pogo bounce off Spikes, got vy=${gp.vy}`);
});

test("Escape the Abyss climax: eruption trigger, Thermal Updraft, Stage 4 Silk Soar & 0m Bulkhead Seal", () => {
  const g = new Run();
  g.mark("Dash", "Climb", "Dive", "Double", "Burst", "Stretch", "Flame");

  // 1. Resting at Safe Cell #8B in Abyssal Threshold does not erupt until crossing trigger seal
  g.teleport(9180, 2200);
  tick(g, 5);
  assert.equal(g.zone.id, "threshold");
  assert.equal(g.abyssActive, false);

  // The drop is long and quiet. The Abyss wakes at the bottom.
  tick(g, 80, { dir: 1 });
  const lane = (x: number) => (g.x < x - 10 ? 1 : g.x > x + 10 ? -1 : 0);
  const steer = () => (g.y < 2300 ? (g.x < 9640 ? 1 : 0) : g.y < 7750 ? lane(9240) : g.y < 9100 ? lane(9020) : g.y < 9241 ? lane(9740) : g.y < ABYSS_FLOOR ? lane(9740) : 1);
  for (let i = 0; i < 1500 && !g.abyssActive; i++) g.step(ctrl({ dir: steer() }));
  assert.equal(g.zone.id, "throat");
  assert.equal(g.abyssActive, true, "Walking into the pit MUST erupt rising Void-Magma!");
  assert.ok(g.y > ABYSS_FLOOR - 260, `it woke at ${Math.round(g.y)}, while the hero was still in the shaft`);
  assert.equal(g.hp, 6, "nothing hurts you on the way down");
  const startAbyssY = g.abyssY;
  tick(g, 40);
  assert.ok(g.abyssY < startAbyssY, "Abyss Void-Magma must continuously rise!");

  // The last bench is quiet until you leave the floor
  const rest = new Run();
  rest.teleport(9870, 2200);
  tick(rest, 60);
  assert.equal(rest.abyssActive, false);

  // 2. Stage 2 -> Stage 3 Thermal Updraft lifts player smoothly upward!
  g.teleport(7390, 1460);
  g.onGround = false;
  g.vy = 0;
  tick(g, 45, { jumpHeld: true });
  assert.ok(g.y < 1260, `Thermal Updraft failed to lift player to Stage 3: y=${g.y}`);

  // 3. Stage 4 Golden Silk-Soar Beacon rockets straight through 0m Aperture & SLAMS Bulkhead shut!
  g.teleport(7680, 960);
  tick(g, 3);
  assert.equal(g.onSoarBeacon, true);
  assert.equal(g.has("escaped:abyss"), false);
  // Press Up + Space to trigger Silk Soar!
  g.step(ctrl({ aim: -1, jump: true, jumpHeld: true }));
  assert.ok(g.soar === 0 && g.soarCharge > 0, "A beacon is wound up like any other soar");
  for (let i = 0; i <= SOAR_CHARGE * 60; i++) g.step(ctrl({ aim: -1, jumpHeld: true }));
  assert.ok(g.soar > 0, "Up + Space on Golden Silk-Soar Beacon must launch Silk Soar!");
  for (let i = 0; i < 45; i++) {
    g.step(ctrl({ aim: -1, jumpHeld: true }));
    if (g.has("escaped:abyss")) break;
  }
  assert.equal(g.has("escaped:abyss"), true, "Silk Soar must breach 0m Surface Doors and mark escaped:abyss!");
  assert.equal(g.abyssActive, false, "Breaching 0m Surface must stop the Abyss chase!");

  // Let player land back down on the newly slammed-shut solid Abyssal Bulkhead at y = 560!
  tick(g, 60);
  assert.equal(g.zone.id, "last");
  assert.equal(g.y, 560, `Slammed-shut Abyssal Bulkhead must catch player solidly at y=560, got y=${g.y}`);
});

test("All 5 handcrafted Hollow Knight / Silksong contraptions & Authentic Grounded Silk Soar (charge + mid-air cancel)", () => {
  // 1. Verify EVERY new contraption exists across the handcrafted prison!
  const hazTypes = new Set(world.hazards.map((h) => h.type));
  for (const req of ["saw", "retract", "watchSnail", "spring", "ring", "orb", "updraft", "soar", "boulder"]) {
    assert.ok(hazTypes.has(req as never), `Missing handcrafted contraption: ${req}`);
  }
  assert.ok(world.platforms.some((p) => p.kind === "flip"), "Missing rhythmic Flip-Platforms!");
  assert.ok(world.platforms.some((p) => Boolean(p.motionX)), "Missing Horizontal Moving Ferries!");

  // 2. Patrolling Sawblade Pogo (Down + J bounces cleanly off a sawblade with zero damage!)
  const gs = new Run();
  // West Cogwork lower saw at (780, 6920) -> (540, 6920); at t=0, pos is (780, 6920)
  gs.teleport(780, 6862);
  gs.onGround = false;
  gs.vy = 120;
  const hpBefore = gs.hp;
  gs.step(ctrl({ aim: 1, hit: true }));
  tick(gs, 2);
  assert.equal(gs.hp, hpBefore, "Sawblade pogo must NOT damage player!");
  assert.ok(gs.vy < -750, `Sawblade pogo must bounce high, got vy=${gs.vy}`);

  // 3. Watch snail Armored Target: invincible Down+J Pogo AND Horizontal Clawline Vault + Haki refund!
  const gw = new Run();
  gw.mark("Stretch");
  // Drop-In Kennels Watch snail at (6480, 2945)
  gw.teleport(6280, 2920);
  gw.onGround = false;
  gw.face = 1;
  gw.haki = 2;
  gw.step(ctrl({ claw: true, dir: 1 }));
  assert.equal(gw.claw?.kind, "watchSnail", "Horizontal Clawline must lock onto Watch snail!");
  for (let i = 0; i < 35 && gw.claw; i++) gw.step(ctrl({ dir: 1 }));
  assert.ok(gw.haki >= 3, `Watch snail Clawline vault must refund +1 Haki, got ${gw.haki}`);
  assert.ok(gw.vy < -600, `Watch snail Clawline vault must pop upward, got vy=${gw.vy}`);

  // 4. Horizontal Moving Ferry carries standing rider smoothly!
  const gf = new Run();
  const ferry = gf.platforms.find((p) => Boolean(p.motionX))!;
  gf.teleport(ferry.x + ferry.w / 2, ferry.y);
  const startX = gf.x;
  tick(gf, 20);
  assert.ok(Math.abs(gf.x - startX) > 12, `Horizontal Moving Ferry must carry standing rider! dx=${gf.x - startX}`);

  // 6. Authentic Grounded SILK SOAR (unlocked in Level 6 Deepest Cells at 5140, 17000):
  // Hold Up + Claw (W + Q) on ground -> winds up -> rockets skyward -> Jump cancels mid-air!
  const gsoar = new Run();
  gsoar.teleport(5140, 17000);
  tick(gsoar, 1, { use: true });
  assert.ok(gsoar.hasSoar, "Level 6 Deepest Cells chest MUST unlock Silk Soar!");
  gsoar.teleport(5600, 17200); // Ace's Cell floor
  const charge = Math.ceil(SOAR_CHARGE * 60);
  // Let go halfway and nothing happens
  for (let i = 0; i < charge / 2; i++) gsoar.step(ctrl({ aim: -1, clawHeld: true }));
  assert.ok(gsoar.soarCharge > 0.2 && gsoar.onGround && gsoar.soar === 0, "It has to be wound up first");
  tick(gsoar, 2);
  assert.ok(gsoar.soarCharge === 0 && gsoar.onGround, "Letting go early drops the silk");
  for (let i = 0; i <= charge; i++) gsoar.step(ctrl({ aim: -1, clawHeld: true }));
  assert.ok(gsoar.soar > 0 && gsoar.vy < -1200, `Grounded Silk Soar failed to launch! soar=${gsoar.soar}, vy=${gsoar.vy}`);
  // Advance 10 ticks upward, then cancel mid-air with Jump (avoiding ceiling spikes!)
  tick(gsoar, 10);
  assert.ok(gsoar.y < 17020, `Silk Soar should rapidly climb, y=${gsoar.y}`);
  gsoar.step(ctrl({ jump: true, jumpHeld: true }));
  assert.equal(gsoar.soar, 0, "Pressing Jump mid-Silk-Soar MUST cancel Soar cleanly for spike precision!");
});

test("the few springs left are the ones that teach, shortcut or launch a chase, and each lands", () => {
  // [name, springX, springY, steerDir, expectedLandY, minLandX, maxLandX, flags?]
  const cases: [string, number, number, number, number, number, number, string[]?][] = [
    ["Crimson Watch East -> Armory Bridge", 4120, 1920, 1, 1520, 4320, 4640],
    ["Holding Pens -> Short12 Crimson Watch", 3645, 2760, 1, 1920, 3700, 4120, ["Short12"]],
    ["Lockdown S6 -> S7", 7320, 12440, 1, 11720, 7600, 7900],
    ["Abyss Threshold -> Chapter 1 Sanctuary", 10040, 1985, -1, 1720, 9720, 9980],
  ];
  assert.ok(world.hazards.filter((h) => h.type === "spring").length <= 5);
  // Every cracked wall reaches its ceiling, so no secret can be hopped over
  for (const s of world.solids.filter((x) => x.breakBy === "wall")) {
    const { solid } = world.grid;
    for (let y = s.y - 20; y > s.y - 200; y -= 40)
      for (let x = s.x + 20; x < s.x + s.w; x += 40) assert.equal(solid[Math.floor(y / 40) * 260 + Math.floor(x / 40)], 1, s.id);
  }
  for (const id of ["pit", "cauldron"]) {
    // Whichever side of the drop you hug, the fight starts
    for (const x of [2820, 2980, 3140]) {
      const g = new Run();
      const a = world.arenas.find((z) => z.id === id)!;
      g.teleport(x, a.y + a.h);
      g.step(ctrl({}));
      assert.equal(g.activeArena?.id, id, `${id} from ${x}`);
    }
  }
  for (const [name, x, y, steer, target, lo, hi, flags = []] of cases) {
    const g = new Run();
    g.mark(...flags);
    g.teleport(x, y);
    let reached = false;
    for (let i = 0; i < 110 && !reached; i++) {
      g.step(ctrl({ dir: i >= 10 && g.y < target + 120 ? steer : 0 }));
      reached = g.y <= target + 6 && g.vy >= 0 && g.x >= lo - 16 && g.x <= hi + 16;
    }
    assert.ok(reached, name);
  }
});

const climbs: [string, number, number, -1 | 1, number, number, number, string[]?][] = [
  // [name, startX, startY, wall side, landing y, landing x range, extra flags]
  ["gorge -> hub", 2090, 1720, -1, 720, 1700, 2000],
  ["armory -> rail gallery", 4760, 1520, 1, 540, 4280, 4600, ["gate:armory"]],
  ["gallery -> West Override", 540, 6540, 1, 6160, 640, 1000],
  ["Forgotten Wing -> Eternal Hub", 3380, 17920, 1, 16880, 3440, 3680],
  ["riot landing -> tier 1", 7760, 5000, 1, 4440, 7840, 8300],
  ["riot tier 1 -> 2", 8700, 4440, -1, 3880, 8160, 8640],
  ["riot tier 2 -> 3", 7560, 3880, 1, 3320, 7640, 8200],
  ["riot tier 3 -> 4", 8700, 3320, -1, 2760, 8240, 8640],
];
for (const [name, x, y, side, target, lo, hi, flags = []] of climbs) {
  test(`wall kicks alone carry the climb: ${name}`, () => {
    const g = new Run();
    g.mark("Dash", "Climb", ...flags);
    g.teleport(x, y);
    g.enemies = [];
    // Leave over the wall, or back across to a deck on the open side
    const mid = (lo + hi) / 2;
    let done = false;
    for (let i = 0; i < 700 && !done; i++) {
      const kick = g.wallDir === side && g.vy > -260 && g.y > target - 6;
      const jump = (g.onGround && i > 2) || kick;
      const over = g.y < target - 8;
      const dir = over ? Math.sign(mid - g.x) : side;
      g.step(ctrl({ dir, jump, jumpHeld: true }));
      done = g.onGround && Math.abs(g.y - target) < 3 && g.x > lo - 14 && g.x < hi + 14;
    }
    assert.ok(done, `${name}: stopped at ${Math.round(g.x)}, ${Math.round(g.y)}`);
    assert.equal(g.hp, 6);
  });
}

test("passive updrafts stay rare (<= 2)", () => {
  // The climb itself is played to its end in escape-escapes.test.ts
  const drafts = world.hazards.filter((h) => h.type === "updraft");
  // A lift does the climbing for you. The two gusts in the Sphinx chase are lower than that, and crossed at a run
  assert.ok(drafts.filter((h) => h.h > 240).length <= 2);
  assert.ok(drafts.length <= 4);
});

test("a spike pit never becomes the place you recover to", () => {
  const g = new Run();
  g.mark("Dash", "Climb", "clear:lock");
  g.teleport(5040, 6960);
  for (let i = 0; i < 60; i++) g.step(ctrl({ dir: 1 }));
  for (let i = 0; i < 180; i++) g.step(ctrl({}));
  assert.ok(g.hp >= 3 && g.x < 5160 && g.panel === "play", `hp ${g.hp} at ${g.x}`);
});

test("the venom follows your last footing, not the top of your leap", () => {
  const g = new Run();
  g.mark("Dash", "Climb", "Double", "Stretch", "Soar", "Flame");
  g.teleport(7720, 11720);
  g.enemies = [];
  g.step(ctrl({}));
  let peak = g.y;
  let venom = g.venomY;
  for (let i = 0; i < 60; i++) {
    g.step(ctrl({ jump: i === 1 || i === 24, jumpHeld: true }));
    peak = Math.min(peak, g.y);
    venom = Math.min(venom, g.venomY);
  }
  assert.ok(peak < 11480, `only ${peak}`);
  assert.ok(venom > 11780, `venom at ${venom}`);
});

test("the last fight warns before the pier falls and keeps you inside the arena", () => {
  const g = new Run();
  g.mark("Dash", "Climb", "Double", "Soar", "escaped:abyss");
  g.teleport(8560, 560);
  g.step(ctrl({}));
  const boss = g.enemies.find((e) => e.kind === "demon")!;
  g.teleport(8400, 560);
  g.startArena(world.arenas.find((a) => a.id === "gates")!);
  const foe = g.enemies.filter((e) => e.kind === "demon").at(-1) ?? boss;
  foe.phase = 2;
  foe.hp = foe.max * 0.2;
  g.invuln = 99;
  g.step(ctrl({}));
  assert.ok(g.pierGoes > g.time + 1 && !g.phase3);
  for (let i = 0; i < 150; i++) g.step(ctrl({}));
  assert.ok(g.phase3);
  assert.ok(g.ledge.x > 8480);

  // Open sky is no way over the wall
  const out = new Run();
  out.mark("Climb", "Double", "clear:gates", "escaped:abyss");
  out.teleport(9660, 560);
  for (let i = 0; i < 600; i++) out.step(ctrl({ dir: 1, jump: i % 14 === 0, jumpHeld: true }));
  assert.ok(out.x <= 9664);
});

test("both Cogwork towers climb by plain jumps, with no ability needed", () => {
  // Floor of the east gallery, then each ledge up to the chest
  const hops = [
    // West tower: from the first step, wall deck, and across to the pier
    { from: [330, 450, 6690], to: [80, 270, 6560] },
    { from: [80, 270, 6560], to: [460, 620, 6540] },
    // East tower
    { from: [6040, 6464, 6840], to: [6300, 6480, 6710] },
    { from: [6300, 6464, 6710], to: [6040, 6220, 6580] },
    { from: [6040, 6220, 6580], to: [6230, 6420, 6450] },
    { from: [6230, 6420, 6450], to: [5930, 6100, 6310] },
    { from: [5930, 6100, 6310], to: [6170, 6480, 6160] },
  ];
  for (const { from, to } of hops) {
    let tries = 0;
    let made = 0;
    for (let x = from[0] + 16; x <= from[1] - 16; x += 8) {
      for (const wait of [0, 4, 8]) {
        const g = new Run();
        g.teleport(x, from[2]);
        g.enemies = [];
        tries++;
        for (let i = 0; i < 110; i++) {
          g.step(ctrl({ dir: i < wait ? 0 : g.x > to[0] + 40 && g.x < to[1] - 40 ? 0 : g.x < to[0] + 40 ? 1 : -1, jump: i === wait + 6, jumpHeld: i >= wait + 6 && i < wait + 40 }));
          if (i > wait + 8 && g.onGround) break;
        }
        if (Math.abs(g.y - to[2]) < 2) made++;
      }
    }
    assert.ok(made / tries > 0.2, `${from} to ${to}: only ${made} of ${tries} takeoffs land`);
  }

  // The West ferry moves, so aim at it from the floor and off it at the step, all round its cycle
  let on = 0;
  let off = 0;
  for (let phase = 0; phase < 228; phase += 12) {
    const g = new Run();
    g.teleport(440, 6960);
    g.enemies = [];
    tick(g, phase);
    const ferry = g.platforms.find((p) => p.y === 6825 && p.motionX)!;
    let boarded = false;
    for (const lead of [0, 40, 80, 120]) {
      if (boarded) break;
      g.teleport(ferry.x - 60 - lead / 4, 6960);
      g.invuln = 9;
      for (let i = 0; i < 70 && !boarded; i++) {
        g.step(ctrl({ dir: g.y < 6825 || i > 24 ? Math.sign(ferry.x + 85 - g.x) : 0, jump: i === 2, jumpHeld: true }));
        boarded = i > 8 && g.onGround && g.y < 6830;
      }
    }
    if (!boarded) continue;
    on++;
    let up = false;
    for (let i = 0; i < 400 && !up; i++) {
      const near = ferry.x < 540;
      g.step(ctrl({ dir: g.onGround ? (near ? -1 : Math.sign(ferry.x + 40 - g.x)) : -1, jump: near && g.onGround && g.x < ferry.x + 30, jumpHeld: true }));
      up = g.onGround && g.y === 6690;
      if (g.y > 6900) break;
    }
    if (up) off++;
  }
  assert.ok(on >= 12, `boarded the ferry ${on} of 19`);
  assert.ok(off >= on / 2, `reached the step ${off} of ${on}`);
});

test("whoever steps off the last bench reaches the pit alive", () => {
  for (let k = 0; k < 14; k++) {
    const g = new Run();
    g.mark("Key", "Dash", "Climb", "Dive", "Double", "Burst", "Stretch", "Flame", "Soar", "clear:riot");
    g.teleport(9180 + k * 20, 2200);
    let landed = false;
    for (let i = 0; i < 60 * 20 && !landed && g.panel === "play"; i++) {
      const below = g.y > 2250;
      g.step(ctrl({ dir: below ? (Math.abs(g.x - 9240) < 10 ? 0 : Math.sign(9240 - g.x)) : 1, dash: k % 2 === 1 && i % 50 === 5, dashHeld: k % 2 === 1 } as never));
      landed = g.y > 4900 && g.onGround;
    }
    assert.ok(landed && g.hp === g.maxHP, `start ${k}: ${Math.round(g.x)}, ${Math.round(g.y)}, hp ${g.hp}`);
  }
});

test("Leopard opens from the original chest and stays equipped in older Zoan saves", () => {
  const g = new Run();
  g.tales = true;
  g.mark("clear:lock");
  const chest = world.items.find(it => it.id === "Leopard" && it.type === "chest")!;
  assert.ok(g.activeItem(chest));
  g.take(chest);
  assert.equal(g.claiming?.chest, chest);
  assert.equal(g.activeItem(chest), false);
  const old = { ...g.save(), flags: ["Rubber", "clear:lock", "Zoan"], crest: "Zoan" };
  const back = new Run(readSave(JSON.stringify(old)));
  assert.equal(back.crest, "Leopard");
  assert.ok(back.has("Leopard") && !back.has("Zoan"));
  assert.equal(back.activeItem(chest), false);
  assert.equal(back.save().crest, "Leopard");
});

test("a save from an older map loses the rooms that are gone and nothing else", () => {
  const g = new Run();
  g.mark("Dash", "Buggy");
  const old = { ...g.save(), seen: ["dock", "hub", "a-room-since-removed"], cell: "a-snail-since-removed", deaths: 4 };
  const back = readSave(JSON.stringify(old));
  assert.deepEqual(back?.seen, ["dock", "hub"]);
  assert.equal(back?.cell, "dock");
  assert.ok(back?.flags.includes("Buggy") && back.deaths === 4);
  assert.equal(readSave(JSON.stringify({ ...old, flags: [1] })), null);
});

test("a defeat has a moment: the fall is seen, nothing more can happen in it, then the panel", () => {
  const g = new Run();
  g.teleport(1680, 6160);
  g.invuln = 0;
  g.hp = 1;
  g.damage();
  assert.equal(g.panel, "play");
  assert.equal(g.deaths, 1);
  tick(g, 30, { dir: 1, jump: true, hit: true });
  g.damage();
  assert.equal(g.deaths, 1);
  assert.equal(g.panel, "play");
  let wait = 30;
  for (; g.panel === "play" && wait < 200; wait++) tick(g);
  assert.ok(String(g.panel) === "dead" && wait < 90, `took ${wait} ticks`);
  g.respawn();
  assert.ok(g.hp === g.maxHP && !g.dying);
});

test("things between two ticks are drawn between them and put back", () => {
  const g = new Run();
  tick(g, 2);
  const e = g.enemies[0];
  const x = e.x;
  e.x += 10;
  let seen = 0;
  g.between(0.5, () => { seen = e.x; });
  assert.equal(seen, x + 5);
  assert.equal(e.x, x + 10);
});

test("a keeper's gift is claimed by hand, shown on a card, and stays in view until it is used", () => {
  for (const [id, arena] of [["Dash", "alpha"], ["Dive", "pit"]]) {
    const gift = world.items.find((i) => i.id === id)!;
    const g = new Run();
    g.tellStories();
    g.mark("tale:open");
    g.teleport(gift.x, gift.y);
    tick(g, 2, { use: true });
    assert.ok(!g.has(id), `${id} is not there before the keeper falls`);
    g.mark("clear:" + arena);
    assert.equal(g.prompt, `Claim ${gift.label}`);
    assert.ok(!g.has(id), `beating ${arena} alone does not hand over ${id}`);
    g.tale = undefined;
    g.step(ctrl({ use: true }));
    assert.ok(g.has(id) && g.claiming, `${id} is held up first`);
    if (id === "Dash") assert.ok(g.has("Key"), "and the key with it");
    for (let i = 0; i < 90 && g.panel === "play"; i++) (g.tale = undefined), g.step(ctrl());
    assert.equal(g.panel, "boon");
    assert.ok(boonOf(id)!.how.every(Boolean));
    g.panel = "play";
    g.closeBoon();
    assert.equal(g.learning, id);
    assert.ok(new Run(g.save()).has(id), "and it is saved");
    if (id === "Dash") {
      for (let i = 0; i < 40 && g.learning; i++) (g.tale = undefined), g.step(ctrl({ dir: 1, dash: true }));
      assert.equal(g.learning, undefined);
    }
  }
});

test("every ability and crest in the prison has a card", () => {
  for (const it of world.items) if (it.type === "chest" || it.type === "boon" || it.type === "story") assert.ok(boonOf(it.id), `${it.id} has none`);
});

test("a shut West Duct Gate leaves no way down past Sun-Baked Cells", () => {
  const g = new Run();
  g.mark("Dash", "Climb", "Dive", "Double");
  g.teleport(1200, 6100);
  // Every way of leaning on it: walking at the gate, dropping through, diving, dashing
  for (let i = 0; i < 900; i++) {
    g.hp = 6;
    g.step(ctrl({ dir: i % 300 < 200 ? -1 : 1, aim: i % 40 < 20 ? 1 : 0, jump: i % 50 === 0, dash: i % 70 === 0, cast: i % 90 === 45 }));
    assert.ok(g.y <= 6161 || g.x > 2400, `he got under the duct at ${Math.round(g.x)},${Math.round(g.y)}`);
    assert.ok(g.x > 1080, `he got past the shut gate at ${Math.round(g.x)}`);
  }
});

test("a boss wave waits for the last guard and keeps the Dark chest locked through the defeat animation", () => {
  const room = world.arenaById.clash;
  const chest = world.items.find((item) => item.id === "Dark" && item.need.includes("clear:clash"))!;
  const g = new Run();
  g.mark("Flame");
  g.teleport(room.triggerX, room.y + room.h);
  g.invuln = 30;
  assert.equal(world.items.filter((item) => item.id === "Dark").length, 1);
  const packs = [["shield", "wolf"], ["axe", "shield"], ["guard", "guard", "white", "white"], ["axe", "shield", "wolf"]];
  g.startArena(room);
  const remaining = () => g.enemies.filter((e) => e.arenaId === room.id);
  for (let i = 0; i < packs.length; i++) {
    assert.deepEqual(remaining().map((e) => e.kind), packs[i]);
    assert.equal(g.activeItem(chest), false);
    for (const e of remaining().slice(1)) e.hp = 0;
    tick(g, 65);
    if (i < packs.length - 1) {
      assert.equal(g.wave, i + 2, "normal packs still overlap");
      remaining()[0].hp = 0;
      tick(g);
    } else {
      assert.equal(g.wave, packs.length, "the boss cannot overlap the last pack");
      remaining()[0].hp = 0;
      tick(g, 38);
    }
  }
  assert.equal(remaining().length, 1);
  const boss = remaining()[0];
  assert.equal(boss.kind, "teach");
  assert.ok(boss.boss && boss.act === "intro");
  assert.equal(g.activeItem(chest), false);
  tick(g, 120);
  boss.hp = 0;
  tick(g, 30);
  assert.equal(boss.act, "dying");
  assert.equal(g.activeItem(chest), false);
  tick(g, 180);
  assert.equal(g.activeArena, undefined);
  assert.equal(g.activeItem(chest), true);
  for (let i = 0; i < 180 && g.interactable !== chest; i++) tick(g, 1, { dir: 1 });
  tick(g, 1, { use: true });
  assert.ok(g.has("Dark"));
  for (let i = 0; i < 260 && !g.onSoarBeacon; i++) tick(g, 1, { dir: -1 });
  assert.ok(g.onSoarBeacon && g.zone.id === "ace" && !g.venomActive);
  assert.equal(g.activeItem(chest), false);
  const saved = readSave(JSON.stringify(g.save()));
  assert.ok(saved?.flags.includes("Dark") && saved.flags.includes("clear:clash"));
});
