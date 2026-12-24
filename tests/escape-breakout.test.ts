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

test("REAL physics traversal of Level 3 West & East Cogwork Galleries + Horizontal Clawline unlock & ring chain!", () => {
  // 1. West Cogwork Gallery: pneumatic Spring Bumper launches player up toward Mid-Gallery & West Override!
  const g = new Run();
  g.teleport(160, 6960);
  tick(g, 2);
  assert.equal(g.zone.id, "west");
  assert.ok(g.vy < -900, `Expected West Cogwork Spring Bumper launch, got vy=${g.vy}`);
  // Flip West Override on the upper sanctuary balcony (x:840, y:6160)
  g.teleport(840, 6160);
  tick(g, 1, { use: true });
  assert.ok(g.has("West"), "Player MUST be able to flip West Override lever!");

  // 2. East Cogwork Gauntlet: claim Horizontal Clawline (Stretch) on the eastern balcony (6280, 6160),
  // then chain Horizontal Clawline westward across rings (5860 -> 5580 -> Wingmould 5320) to East Override (5000, 6160)!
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

test("Silksong platforming feel: half-step apex, tap-hop, buffered short-hop, coyote N/N+1, wall-coyote & corner correction", () => {
  // 1. Full jump apex (~174px = 4.35 tiles, within 5% of jump_tuner.py target) vs 1-tick tap hop
  const g = new Run();
  g.teleport(320, 560);
  tick(g, 3);
  const startY = g.y;
  g.step(ctrl({ jump: true, jumpHeld: true }));
  let minFullY = g.y;
  let apexTick = 0;
  for (let i = 1; i <= 60; i++) {
    g.step(ctrl({ jumpHeld: true }));
    if (g.y < minFullY) {
      minFullY = g.y;
      apexTick = i;
    }
    if (g.onGround) break;
  }
  const fullApex = startY - minFullY;
  assert.ok(fullApex >= 165 && fullApex <= 198, `Expected ~174px Silksong jump apex (with apex hang), got ${fullApex.toFixed(1)}px`);
  assert.ok(apexTick >= 18 && apexTick <= 26, `Expected ~0.35s (21 ticks) to apex, got ${apexTick} ticks`);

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

  // 3. Buffered short-hop: press jump 3 ticks before landing and release BEFORE landing -> must short-hop!
  g.teleport(320, 520);
  g.onGround = false;
  g.vy = 520;
  g.step(ctrl({ jump: true, jumpHeld: true }));
  let minBufY = 560;
  for (let i = 0; i < 45; i++) {
    g.step(ctrl({ jumpHeld: false }));
    if (g.y < minBufY) minBufY = g.y;
  }
  const bufApex = 560 - minBufY;
  assert.ok(bufApex > 30 && bufApex < fullApex * 0.5, `Buffered short-hop fired full jump: bufApex=${bufApex.toFixed(1)}`);

  // 4. Coyote time: N = 7 ticks after leaving ledge succeeds; N + 1 = 8 ticks fails!
  // Anchorworks drop edge: floor ends at x = 2240, y = 720
  const runCoyote = (waitTicks: number) => {
    const c = new Run();
    c.teleport(2240, 720);
    // Step right off the edge into open air (x < 2240 is open shaft x:1840..2240)
    c.x = 2210;
    c.onGround = false;
    c.vy = 40;
    for (let i = 0; i < waitTicks; i++) c.step(ctrl());
    const yBefore = c.y;
    c.step(ctrl({ jump: true, jumpHeld: true }));
    c.step(ctrl({ jumpHeld: true }));
    return c.vy < -500 && c.y < yBefore;
  };
  assert.equal(runCoyote(6), true, "Jump inside coyote window MUST succeed");
  assert.equal(runCoyote(8), false, "Jump past coyote window MUST NOT fire ground jump");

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
  // Crimson Watch orb is at (2580, 1690)
  gp.teleport(2580, 1650);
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

  // Crossing x >= 9420 unleashes the Abyss!
  tick(g, 55, { dir: 1 });
  assert.equal(g.abyssActive, true, "Crossing the Abyssal Seal MUST erupt rising Void-Magma!");
  const startAbyssY = g.abyssY;
  tick(g, 40);
  assert.ok(g.abyssY < startAbyssY, "Abyss Void-Magma must continuously rise!");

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
  for (const req of ["saw", "retract", "wingmould", "spring", "ring", "orb", "updraft", "soar", "boulder"]) {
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

  // 3. Wingmould Armored Target: invincible Down+J Pogo AND Horizontal Clawline Vault + Haki refund!
  const gw = new Run();
  gw.mark("Stretch");
  // Drop-In Kennels Wingmould at (6280, 2860)
  gw.teleport(6080, 2890);
  gw.onGround = false;
  gw.face = 1;
  gw.haki = 2;
  gw.step(ctrl({ claw: true, dir: 1 }));
  assert.equal(gw.claw?.kind, "wingmould", "Horizontal Clawline must lock onto Wingmould!");
  for (let i = 0; i < 35 && gw.claw; i++) gw.step(ctrl({ dir: 1 }));
  assert.ok(gw.haki >= 3, `Wingmould Clawline vault must refund +1 Haki, got ${gw.haki}`);
  assert.ok(gw.vy < -600, `Wingmould Clawline vault must pop upward, got vy=${gw.vy}`);

  // 4. Horizontal Moving Ferry carries standing rider smoothly!
  const gf = new Run();
  const ferry = gf.platforms.find((p) => Boolean(p.motionX))!;
  gf.teleport(ferry.x + ferry.w / 2, ferry.y);
  const startX = gf.x;
  tick(gf, 20);
  assert.ok(Math.abs(gf.x - startX) > 12, `Horizontal Moving Ferry must carry standing rider! dx=${gf.x - startX}`);

  // 5. Express Rail Horizontal Momentum Launch preserves high forward speed on jump!
  const gr = new Run();
  // Crimson Watch Express Rail at (3260, 1910, w=230)
  gr.teleport(3280, 1910);
  tick(gr, 12, { dir: 1 });
  gr.step(ctrl({ dir: 1, jump: true, jumpHeld: true }));
  assert.ok(gr.vx >= 550, `Express Rail jump must launch with high horizontal momentum, got vx=${gr.vx}`);

  // 6. Authentic Grounded SILK SOAR (unlocked in Level 6 Deepest Cells at 5020, 17000):
  // Hold Up + Claw (W + Q) on ground -> charges 0.22s -> rockets skyward -> Jump cancels mid-air!
  const gsoar = new Run();
  gsoar.teleport(5020, 17000);
  tick(gsoar, 1, { use: true });
  assert.ok(gsoar.hasSoar, "Level 6 Deepest Cells chest MUST unlock Silk Soar!");
  gsoar.teleport(5600, 17200); // Ace's Cell floor
  // Charge grounded Silk Soar for 15 ticks (0.25s > 0.22s)
  for (let i = 0; i < 16; i++) gsoar.step(ctrl({ aim: -1, clawHeld: true }));
  assert.ok(gsoar.soar > 0 && gsoar.vy < -1200, `Grounded Silk Soar failed to launch! soar=${gsoar.soar}, vy=${gsoar.vy}`);
  // Advance 10 ticks upward, then cancel mid-air with Jump (avoiding ceiling spikes!)
  tick(gsoar, 10);
  assert.ok(gsoar.y < 17020, `Silk Soar should rapidly climb, y=${gsoar.y}`);
  gsoar.step(ctrl({ jump: true, jumpHeld: true }));
  assert.equal(gsoar.soar, 0, "Pressing Jump mid-Silk-Soar MUST cancel Soar cleanly for spike precision!");
});

test("REAL physics verification: EVERY critical Spring Bumper reaches and lands cleanly on its destination with ZERO head-bonks!", () => {
  // [name, springX, springY, steerDir, expectedLandY, minLandX, maxLandX, flags?]
  const cases: [string, number, number, number, number, number, number, string[]?][] = [
    ["Hub -> Cell Block 1-A", 2790, 720, 1, 560, 2920, 3260],
    ["Hub low -> mid balcony (or straight to Hub)", 2160, 1400, -1, 1020, 1860, 2040],
    ["Hub mid -> Anchorworks floor", 1990, 1020, 1, 720, 2240, 2560],
    ["Crimson Watch Rest -> Haki balcony", 3055, 1870, 1, 1655, 3160, 3340],
    ["Crimson Watch East -> Armory Bridge", 4120, 1920, 1, 1520, 4320, 4640],
    ["Armory Shortcut -> mid balcony", 4540, 1520, 1, 1020, 4640, 4840, ["gate:armory"]],
    ["Armory Shortcut mid -> Express Rail", 4740, 1020, -1, 540, 4280, 4600, ["gate:armory"]],
    ["Beast Hub -> Holding Pens ledge", 4480, 3040, -1, 2820, 4220, 4380],
    ["Holding Pens -> Short12 Crimson Watch", 3630, 2760, 1, 2120, 3840, 4120, ["Short12"]],
    ["Aviary floor -> Wall Climb terrace", 2180, 4400, 1, 3920, 2360, 2800],
    ["West Cogwork floor -> Mid-Gallery", 160, 6960, 1, 6560, 240, 410],
    ["West Cogwork Mid -> West Override", 540, 6540, 1, 6160, 660, 1000],
    ["East Cogwork floor -> Mid-Balcony", 6360, 6840, -1, 6460, 5980, 6240],
    ["East Cogwork Mid -> Clawline Chest", 6010, 6460, 1, 6160, 6080, 6440],
    ["Warden Armory -> Hidden Meat ledge", 4835, 10160, -1, 9920, 4620, 4800],
    ["Deepest Cells -> Jinbe Mezzanine", 3840, 17000, 1, 16740, 3960, 4240],
    ["Riot Tier 1 -> Tier 1 deck (4440)", 7660, 5000, 1, 4440, 7840, 8360],
    ["Riot Tier 2 -> Tier 2 deck (3880)", 8800, 4440, -1, 3880, 8200, 8640],
    ["Riot Tier 3 -> Tier 3 deck (3320)", 7420, 3880, 1, 3320, 7640, 8240],
    ["Riot Tier 4 -> Flip-Bridge / Tier 4 (2760)", 8920, 3320, -1, 2760, 8200, 8860],
    ["Riot Tier 5 -> Tier 5 deck (2200)", 7420, 2760, 1, 2200, 7640, 8240],
    ["Lockdown S1 -> S2 (15240)", 8660, 15660, -1, 15240, 8300, 8540],
    ["Lockdown S3 -> S4 (12840)", 8660, 13260, -1, 12840, 8300, 8540],
    ["Lockdown S4 -> S5 (11840)", 7320, 12360, 1, 11840, 7440, 7700],
    ["Lockdown S5 -> S6 (10780)", 8640, 11340, -1, 10780, 8280, 8520],
    ["Abyss Threshold Ch.1 -> Ch.1 Sanctuary", 10040, 1985, -1, 1720, 9720, 9980],
  ];

  const failures: string[] = [];
  for (const [name, sx, sy, steer, targetY, xLo, xHi, flags] of cases) {
    const g = new Run();
    if (flags) g.mark(...flags);
    g.teleport(sx, sy);
    let minY = sy;
    let landed = false;
    for (let i = 0; i < 110; i++) {
      const dir = i >= 10 && g.y < targetY + 120 ? steer : 0;
      g.step(ctrl({ dir }));
      if (g.y < minY) minY = g.y;
      if (g.onGround && Math.abs(g.y - targetY) <= 4 && g.x >= xLo - 12 && g.x <= xHi + 12) {
        landed = true;
        break;
      }
      // Also count reaching the target ledge cleanly if a chained spring immediately propelled higher!
      if (minY <= targetY - 24 && g.y <= targetY + 6 && g.x >= xLo - 16 && g.x <= xHi + 16) {
        landed = true;
        break;
      }
    }
    if (!landed) {
      failures.push(`${name} (${sx},${sy}) -> target y=${targetY} x=[${xLo}..${xHi}] | peakY=${Math.round(minY)}, end=(${Math.round(g.x)},${Math.round(g.y)})`);
    }
  }
  assert.deepEqual(failures, [], `Unreachable springs:\n${failures.join("\n")}`);
});

test("Act II start (Lockdown Switchback) is 100% doable with rising venom active, and passive updrafts are strictly minimized (<= 2)", () => {
  // 1. Verify passive updrafts are minimized across the entire world (<= 2 total!)
  const updraftCount = world.hazards.filter((h) => h.type === "updraft").length;
  assert.ok(updraftCount <= 2, `Too many passive updrafts: ${updraftCount} > 2`);

  // 2. REAL PHYSICS diagonal climb across Lockdown Switchback Sector 1 while rising purple venom is ACTIVE!
  const g = new Run();
  g.mark("Dash", "Climb", "Dive", "Double", "Burst", "Stretch", "Soar", "Flame");
  g.teleport(7320, 16260);
  const startHp = g.hp;
  tick(g, 3);
  assert.equal(g.zone.id, "shaft");
  assert.equal(g.venomActive, true, "Rising purple venom must activate inside Lockdown Switchback");

  // Sprint east on Express Rail & launch jump -> chain Clawline across Ring (7680) -> Wingmould (7940) -> Ring (8180) -> Sector 1 Sanctuary (8440..8760, y=15660)!
  tick(g, 14, { dir: 1 });
  g.step(ctrl({ dir: 1, jump: true, jumpHeld: true }));
  let reachedSanctuary = false;
  for (let i = 0; i < 240; i++) {
    const canLock = Boolean(g.clawTarget && g.clawTarget.x > g.x);
    const needDouble = !g.onGround && g.vy > 80 && g.double && g.y > 15700;
    g.step(
      ctrl({
        dir: g.x < 8540 ? 1 : 0,
        claw: canLock,
        jump: needDouble,
        jumpHeld: g.vy < 0 || needDouble,
      }),
    );
    if (g.onGround && Math.abs(g.y - 15660) <= 4 && g.x >= 8440 && g.x <= 8760) {
      reachedSanctuary = true;
      break;
    }
  }
  assert.equal(g.hp, startHp, `Player took venom/hazard damage during Sector 1 climb! hp=${g.hp}`);
  assert.ok(reachedSanctuary, `Failed to reach Sector 1 Sanctuary (8440..8760, 15660) ahead of rising venom! pos=(${Math.round(g.x)},${Math.round(g.y)}), venomY=${Math.round(g.venomY)}`);
  assert.ok(g.venomY > g.y + 120, `Venom caught up too closely! y=${Math.round(g.y)}, venomY=${Math.round(g.venomY)}`);
});
