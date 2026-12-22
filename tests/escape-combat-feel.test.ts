import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Escape, type ActiveBossMove, type Cue, type Enemy, type Input } from "../src/app/play/escape/engine";
import {
  aabbIntersectsAABB,
  capsuleIntersectsAABB,
  getEnemyContactHitbox,
  getEnemyHurtbox,
  getPlayerHurtbox,
  getPlayerMeleeHitbox,
  getPlayerPushbox,
  getShieldGuardbox,
  sweptCircleIntersectsAABB,
} from "../src/app/play/escape/hitboxes";

const idle: Input = { dir: 0, jump: false, hit: false, cast: false };

function arena(fruit: "Rubber" | "Flame" | "Ice" | "Lightning" = "Rubber") {
  const g = new Escape(fruit, "feel-test");
  g.state = "play";
  g.invincible = 0;
  g.player = { x: 260, y: 800 };
  g.ground = g.ledges.find((l) => l.y === 800 && g.player.x >= l.x && g.player.x <= l.x + l.w);
  g.enemies = [];
  return g;
}

function makeEnemy(kind: Enemy["kind"], x: number, y: number, dir = -1): Enemy {
  return {
    kind,
    x,
    y,
    baseY: y,
    vy: 0,
    dir,
    hp: 8,
    max: 8,
    patrolMinX: 40,
    patrolMaxX: 1600,
    large: false,
    hit: 0,
    frozen: 0,
    chill: 0,
    burn: 0,
    burnTick: 0,
    stun: 0,
    charge: 5,
    push: 0,
    windup: 0,
    lunge: 0,
    recovery: 0.5,
    parryStance: 0,
    stagger: 0,
  };
}

test("attacking an enemy applies crisp player knockback recoil even while holding forward", () => {
  const g = arena("Rubber");
  const guard = makeEnemy("guard", g.player.x + 70, g.player.y);
  g.enemies = [guard];
  g.face = 1;

  const startX = g.player.x;
  g.step(1 / 60, { ...idle, dir: 1, hit: true });
  assert.ok(g.recoil < -200, `expected strong leftward attack recoil (got ${g.recoil})`);
  assert.ok(g.recoilLock > 0.05, "expected brief recoilLock to prevent walking into enemy");
  assert.ok(guard.push > 200, "expected strong enemy knockback push");

  // Even while holding forward (dir: 1), recoil carries the player back cleanly after hitstop!
  for (let i = 0; i < 8; i++) {
    g.freeze = 0;
    g.step(1 / 60, { ...idle, dir: 1 });
  }
  assert.ok(g.player.x < startX, `player should recoil backward away from guard (${g.player.x} < ${startX})`);
});

test("airborne horizontal slash gives buoyant micro-pop and upward slash gives downward recoil", () => {
  const g = arena("Flame");
  g.ground = undefined;
  g.player.y = 700;
  g.vy = 220; // falling
  g.enemies = [makeEnemy("flyer", g.player.x + 56, 680)];
  g.face = 1;

  g.step(1 / 60, { ...idle, hit: true });
  assert.ok(g.vy <= -100, `mid-air slash should grant buoyant upward pop (got vy=${g.vy})`);
  assert.ok(g.recoil < -200, "mid-air horizontal slash should push player back");

  // Upward slash against overhead enemy imparts tactile downward kickback
  g.freeze = 0;
  g.swing = 0;
  g.vy = -160;
  g.enemies = [makeEnemy("flyer", g.player.x, g.player.y - 72)];
  g.step(1 / 60, { ...idle, hit: true, aim: -1 });
  assert.ok(g.vy >= 100, `airborne up-slash hit should impart downward resistance (got vy=${g.vy})`);
});

test("jump and dash cancel attack recoilLock immediately for snappy responsiveness", () => {
  const g = arena("Rubber");
  g.enemies = [makeEnemy("guard", g.player.x + 65, g.player.y)];
  g.face = 1;
  g.step(1 / 60, { ...idle, hit: true });
  assert.ok(g.recoilLock > 0);

  g.freeze = 0;
  g.step(1 / 60, { ...idle, jump: true, jumpHeld: true });
  assert.equal(g.recoilLock, 0, "jump must immediately cancel recoilLock");
  assert.ok(g.vy < -400);
});

test("enemy damage knockback ALWAYS launches player away from attacker regardless of facing", () => {
  // Enemy strikes player from BEHIND (left side while player faces right) -> must knock player RIGHT!
  const g1 = arena("Rubber");
  g1.face = 1;
  g1.enemies = [makeEnemy("guard", g1.player.x - 12, g1.player.y, 1)];
  g1.step(1 / 60, idle);
  assert.equal(g1.hp, 8);
  assert.ok(g1.recoil > 250, `hit from left must knock player right (got recoil=${g1.recoil})`);
  assert.ok(g1.vy < -220, "damage knockback must launch player in a crisp arc");
  assert.ok(g1.hurtLock >= 0.14, "damage knockback must apply hurtLock");

  // Enemy strikes player from the RIGHT while player faces LEFT -> must knock player LEFT!
  const g2 = arena("Rubber");
  g2.face = -1;
  g2.enemies = [makeEnemy("guard", g2.player.x + 12, g2.player.y, -1)];
  g2.step(1 / 60, idle);
  assert.equal(g2.hp, 8);
  assert.ok(g2.recoil < -250, `hit from right must knock player left (got recoil=${g2.recoil})`);
});

test("bumping into enemies applies tactile bump knockback without extra damage, while Shade Dash phases cleanly", () => {
  const g = arena("Rubber");
  const cues: Cue[] = [];
  g.cue = (c) => cues.push(c);
  g.invincible = 0.8; // invincible so bump shouldn't deal damage, only physical bump knockback!
  const guard = makeEnemy("guard", g.player.x + 16, g.player.y);
  g.enemies = [guard];

  const hpBefore = g.hp;
  g.step(1 / 60, idle);
  assert.equal(g.hp, hpBefore, "bump during i-frames must deal zero damage");
  assert.ok(g.recoil < -150, `bumping guard on right must push player left (got recoil=${g.recoil})`);
  assert.ok(cues.includes("bump"), "bumping enemy must emit bump audio cue");

  // Shade Cloak dash must phase straight through with ZERO bump knockback!
  const gShade = arena("Rubber");
  const shadeCues: Cue[] = [];
  gShade.cue = (c) => shadeCues.push(c);
  gShade.enemies = [makeEnemy("guard", gShade.player.x + 20, gShade.player.y)];
  gShade.face = 1;
  gShade.shadeCooldown = 0;
  gShade.step(1 / 60, { ...idle, dir: 1, dash: true });
  assert.equal(gShade.shadeActive, true);
  assert.equal(shadeCues.includes("bump"), false, "Shade Dash must phase through enemies without bump knockback");
});

test("game-dev 3-layer boxes favor the player: shrunk state-aware hurtbox, tighter enemy contact box, zero grazing hits", () => {
  const push = getPlayerPushbox(200, 800);
  const standHurt = getPlayerHurtbox({
    x: 200, y: 800, dash: 0, diveActive: false, wallSlide: 0,
    ground: true, parryTimer: 0, shadeActive: false, invincible: 0, face: 1,
  });
  const dashHurt = getPlayerHurtbox({
    x: 200, y: 800, dash: 0.1, diveActive: false, wallSlide: 0,
    ground: false, parryTimer: 0, shadeActive: false, invincible: 0, face: 1,
  });

  // Hurtbox strictly inside pushbox; dash hurtbox vertically compressed
  assert.ok(standHurt.w < push.w && standHurt.h < push.h);
  assert.ok(dashHurt.h < standHurt.h);

  // Enemy hurtbox is strictly larger than enemy contact hitbox (generous offense, fair defense)
  for (const kind of ["guard", "shield", "beast", "flyer"] as const) {
    const e = makeEnemy(kind, 300, 800);
    const hurt = getEnemyHurtbox(e);
    const contact = getEnemyContactHitbox(e);
    assert.ok(hurt.w > contact.w && hurt.h > contact.h, `${kind} hurtbox must be larger than contact hitbox`);
  }

  // Grazing bolt skimming top of straw hat (y = player.y - 45) must NOT hurt the player!
  const g = arena("Rubber");
  g.bolts = [{ x: g.player.x, y: g.player.y - 47, dx: -100, dy: 0, life: 1, heavy: false }];
  g.step(1 / 60, idle);
  assert.equal(g.hp, 9, "grazing bolt above shrunk hurtbox must miss (zero frustration pixels)");

  // Continuous swept-circle catches a super-fast projectile that would tunnel through a 14px box in 1 frame
  const fastHit = sweptCircleIntersectsAABB(150, 775, 250, 775, 7, standHurt);
  assert.equal(fastHit, true, "swept projectile test must prevent tunneling across player hurtbox");
});

test("sweetspot tipper rewards outer-reach spacing and Riot Shielder guardbox blocks frontal hits only", () => {
  const g = arena("Rubber");
  const cues: Cue[] = [];
  g.cue = (c) => cues.push(c);
  // Place enemy cleanly inside the outer 35% tipper zone of Rubber (reach=102 -> center ~92px out)
  g.enemies = [makeEnemy("guard", g.player.x + 92, g.player.y)];
  g.face = 1;
  g.step(1 / 60, { ...idle, hit: true });
  assert.equal(g.lastHitSweetspot, true, "outer-reach strike must register as a sweetspot tipper");
  assert.ok(cues.includes("sweetspot"), "sweetspot hit must trigger sweetspot cue");

  // Riot Shielder has an explicit frontal Shield Guardbox when actively guarding
  const shielder = makeEnemy("shield", 400, 800, -1);
  shielder.recovery = 0;
  const sBox = getShieldGuardbox(shielder);
  assert.ok(sBox && sBox.x < shielder.x, "left-facing shielder guardbox sits on its left front");
  const frontalMelee = getPlayerMeleeHitbox(340, 800, 1, 0, "Rubber", g.spec, false);
  assert.equal(capsuleIntersectsAABB(frontalMelee.capsule, sBox!), true);
  assert.equal(aabbIntersectsAABB(sBox!, getEnemyHurtbox(shielder)), true);
});

test("knocking an enemy hard into a solid wall triggers Wall Slam stun", () => {
  const g = arena("Rubber");
  const cues: Cue[] = [];
  g.cue = (c) => cues.push(c);
  // Place a solid wall right behind the guard
  g.walls.push({ x: 350, y: 700, w: 40, h: 120 });
  const guard = makeEnemy("guard", 332, 800, -1);
  g.player = { x: 268, y: 800 };
  g.enemies = [guard];
  g.face = 1;

  g.step(1 / 60, { ...idle, hit: true });
  for (let i = 0; i < 6; i++) {
    g.freeze = 0;
    g.step(1 / 60, idle);
  }
  assert.ok(guard.stun >= 0.4, `wall-slammed enemy must be stunned (got stun=${guard.stun})`);
  assert.ok(cues.includes("wallSlam"), "wall slam must emit wallSlam audio cue");
});

test("parry cancels melee post-contact recovery frames immediately", () => {
  const g = arena("Rubber");
  g.step(1 / 60, { ...idle, hit: true });
  // Step past active contact window into recovery
  for (let i = 0; i < 8; i++) g.step(1 / 60, idle);
  assert.ok(g.swing > 0 && !g.cutting, "player should be in melee recovery frames");
  g.step(1 / 60, { ...idle, parry: true });
  assert.ok(g.parryTimer > 0, "parry must cancel melee recovery frames cleanly");
  assert.equal(g.swing, 0);
});

test("charging mobs (guard, shield, beast) ALWAYS deal damage when not dodged or parried", () => {
  for (const kind of ["guard", "shield", "beast"] as const) {
    const g = arena("Rubber");
    const mob = makeEnemy(kind, g.player.x + 115, g.player.y, -1);
    mob.recovery = 0;
    g.enemies = [mob];
    g.invincible = 0;
    const hpBefore = g.hp;
    for (let i = 0; i < 60 && g.hp === hpBefore; i++) {
      g.step(1 / 60, idle);
    }
    assert.ok(g.hp < hpBefore, `charging ${kind} must deal damage instead of bouncing harmlessly (hp=${g.hp})`);
    assert.ok(g.recoil < -200, `charging ${kind} hit must knock player away`);
  }
});

test("Manticore stagger drops her to floorY, perches are one-way up-slashable, and mirageChorus never self-blasts during EXHAUSTED", () => {
  const g = new Escape("Rubber", "manticore-feel");
  g.level = 3;
  g.prepare();
  g.state = "play";
  g.arenaState = "locked";
  g.bossIntroTimer = 0;
  const a = g.activeArena!;
  const boss = g.chief!;

  // 1. Both y:332 combat perches are one-way so player can jump & up-slash through them cleanly
  const perches = g.ledges.filter((l) => l.y === 332 && l.x >= a.x);
  assert.equal(perches.length, 2);
  assert.ok(perches.every((l) => l.oneWay === true), "Floor 3 boss arena perches must be oneWay");
  boss.x = perches[0].x + perches[0].w * 0.5;
  boss.y = 332;
  g.player = { x: boss.x, y: 392 };
  g.ground = undefined;
  const hp0 = boss.hp;
  g.step(1 / 60, { ...idle, hit: true, aim: -1 });
  assert.ok(boss.hp < hp0, "up-slash through one-way perch must hit perched Manticore");

  // 2. Posture-breaking Manticore mid-air drops her to arena floorY for melee punish!
  boss.y = 240;
  boss.stagger = 2.0;
  g.bossMove = "stagger";
  for (let i = 0; i < 45 && boss.y < a.floorY; i++) {
    g.freeze = 0;
    g.step(1 / 60, idle);
  }
  assert.equal(boss.y, a.floorY, "staggered Manticore must drop to arena floorY for melee punish");

  // 3. mirageChorus telegraphs mirage and never overlaps active mane blast with EXHAUSTED!
  const g2 = new Escape("Rubber", "manticore-chorus");
  g2.level = 3;
  g2.prepare();
  g2.state = "play";
  g2.arenaState = "locked";
  g2.bossIntroTimer = 0;
  g2.activeBossConfig = { ...g2.activeBossConfig, movesByPhase: { 1: [{ move: "mirageChorus", w: 1 }] } };
  g2.bossTimer = 0;
  g2.player = { x: g2.activeArena!.x + 150, y: g2.activeArena!.floorY };
  let sawWarnedMirage = false;
  let sawExhausted = false;
  for (let i = 0; i < 240; i++) {
    g2.hp = 9;
    g2.step(1 / 60, idle);
    if (g2.mirages.some((m) => (m.warn ?? 0) > 0)) sawWarnedMirage = true;
    if (g2.bossExposed === "exhausted") {
      sawExhausted = true;
      assert.equal(g2.blasts.length, 0, "EXHAUSTED punish window must have zero active mane blast on Manticore");
      break;
    }
  }
  assert.equal(sawWarnedMirage, true, "mirageChorus floor mirage must telegraph before moving");
  assert.equal(sawExhausted, true, "mirageChorus must enter clean EXHAUSTED punish window after blast clears");
});

test("parrying boss dives and lunges (perchPounceManticore & keelPlow) aborts the attack into recoil with zero follow-up contact damage for 45 frames", () => {
  // 1. Blugori Alpha keelPlow lunge parry
  const gBlu = new Escape("Rubber", "parry-keelplow");
  gBlu.level = 0;
  gBlu.prepare();
  gBlu.state = "play";
  gBlu.arenaState = "locked";
  gBlu.bossIntroTimer = 0;
  gBlu.invincible = 0;
  const a0 = gBlu.activeArena!;
  const blu = gBlu.chief!;
  gBlu.activeBossConfig = { ...gBlu.activeBossConfig, movesByPhase: { 1: [{ move: "keelPlow", w: 1 }] } };
  gBlu.player = { x: a0.x + 240, y: a0.floorY };
  gBlu.ground = gBlu.ledges.find((l) => l.y === a0.floorY && l.x <= gBlu.player.x && l.x + l.w > gBlu.player.x);
  gBlu.face = 1;
  blu.x = a0.x + 480;
  gBlu.bossTimer = 0;

  let parriedBlu = false;
  for (let i = 0; i < 120; i++) {
    const triggerParry = gBlu.bossMove === "keelPlow" && gBlu.bossSubPhase === 1 && blu.x - gBlu.player.x < 95 && !parriedBlu;
    gBlu.step(1 / 60, triggerParry ? { ...idle, parry: true } : idle);
    if (gBlu.parryFlashTimer > 0) {
      parriedBlu = true;
      break;
    }
  }
  assert.equal(parriedBlu, true, "must cleanly parry Blugori keelPlow lunge");
  assert.equal(blu.lunge, 0, "parried keelPlow must abort lunge immediately");
  assert.equal(gBlu.bossExposed, "recoil", "parried non-staggered boss must enter contact-safe recoil");
  const hpAfterBluParry = gBlu.hp;
  for (let f = 0; f < 45; f++) {
    gBlu.step(1 / 60, idle);
  }
  assert.equal(gBlu.hp, hpAfterBluParry, "must take zero follow-up contact damage for 45 frames after parrying keelPlow");

  // 2. Manticore perchPounceManticore dive parry
  const gMan = new Escape("Rubber", "parry-manticore");
  gMan.level = 3;
  gMan.prepare();
  gMan.state = "play";
  gMan.arenaState = "locked";
  gMan.bossIntroTimer = 0;
  gMan.invincible = 0;
  const a3 = gMan.activeArena!;
  const man = gMan.chief!;
  gMan.activeBossConfig = { ...gMan.activeBossConfig, movesByPhase: { 1: [{ move: "perchPounceManticore", w: 1 }] } };
  gMan.player = { x: a3.x + 260, y: a3.floorY };
  gMan.ground = gMan.ledges.find((l) => l.y === a3.floorY && l.x <= gMan.player.x && l.x + l.w > gMan.player.x);
  gMan.face = 1;
  gMan.bossTimer = 0;

  let parriedMan = false;
  for (let i = 0; i < 160; i++) {
    const dist = Math.hypot(man.x - gMan.player.x, man.y - gMan.player.y);
    const triggerParry = gMan.bossMove === "perchPounceManticore" && gMan.bossSubPhase === 2 && dist < 115 && !parriedMan;
    gMan.step(1 / 60, triggerParry ? { ...idle, parry: true } : idle);
    if (gMan.parryFlashTimer > 0) {
      parriedMan = true;
      break;
    }
  }
  assert.equal(parriedMan, true, "must cleanly parry Manticore perchPounceManticore dive");
  assert.equal(gMan.bossExposed, "recoil", "parried Manticore dive must enter recoil and abort landing waves");
  assert.equal(gMan.bolts.length, 0, "parried Manticore dive must not spawn landing shockwaves");
  const hpAfterManParry = gMan.hp;
  for (let f = 0; f < 45; f++) {
    gMan.step(1 / 60, idle);
  }
  assert.equal(gMan.hp, hpAfterManParry, "must take zero follow-up contact damage for 45 frames after parrying Manticore dive");
});

test("buffered Turn+Attack and Turn+Dash during hitstop execute cleanly in the newly pressed direction", () => {
  // 1. Buffered Turn+Attack during hitstop
  const g1 = arena("Rubber");
  g1.face = 1;
  g1.freeze = 0.04;
  g1.swing = 0;
  // Tap left + hit during hitstop, then release to neutral on subsequent frames
  g1.step(1 / 60, { ...idle, dir: -1, hit: true });
  for (let i = 0; i < 6 && g1.swing <= 0; i++) {
    g1.step(1 / 60, idle);
  }
  assert.ok(g1.swing > 0, "buffered attack during hitstop must execute once freeze ends");
  assert.equal(g1.face, -1, "buffered Turn+Attack must flip player facing to -1");
  assert.equal(g1.strike, -1, "buffered Turn+Attack must strike in newly buffered direction -1");

  // 2. Buffered Turn+Dash during hitstop
  const g2 = arena("Rubber");
  g2.face = 1;
  g2.freeze = 0.04;
  g2.dashDelay = 0;
  g2.step(1 / 60, { ...idle, dir: -1, dash: true });
  for (let i = 0; i < 6 && g2.dash <= 0; i++) {
    g2.step(1 / 60, idle);
  }
  assert.ok(g2.dash > 0, "buffered dash during hitstop must execute once freeze ends");
  assert.equal(g2.face, -1, "buffered Turn+Dash must flip player facing to -1");
  assert.equal(g2.dashDir, -1, "buffered Turn+Dash must dash in newly buffered direction -1");

  // 3. Buffered Turn+Attack during the tail end of a dash
  const g3 = arena("Rubber");
  g3.face = 1;
  g3.dash = 0.03;
  g3.dashDir = 1;
  g3.swing = 0;
  g3.step(1 / 60, { ...idle, dir: -1, hit: true });
  for (let i = 0; i < 6 && g3.swing <= 0; i++) {
    g3.step(1 / 60, idle);
  }
  assert.ok(g3.swing > 0, "buffered attack during end of dash must execute as dash ends");
  assert.equal(g3.face, -1, "buffered Turn+Attack during dash must flip facing to -1");
  assert.equal(g3.strike, -1, "buffered Turn+Attack during dash must strike in direction -1");
});

test("single jump reaches Manticore y:332 oneWay perch and S+Space drops cleanly through it", () => {
  const g = new Escape("Rubber", "perch-jump-drop");
  g.level = 3;
  g.prepare();
  g.state = "play";
  g.arenaState = "locked";
  g.bossIntroTimer = 0;
  g.enemies = [];
  const a = g.activeArena!;
  const perch = g.ledges.find((l) => l.y === 332 && l.x >= a.x && l.oneWay)!;
  assert.ok(perch, "Floor 3 arena must have a y:332 oneWay perch");

  // Single held jump from arena floorY:460 lands directly on the y:332 perch!
  g.player = { x: perch.x + perch.w * 0.5, y: a.floorY };
  g.ground = g.ledges.find((l) => l.y === a.floorY && l.x <= g.player.x && l.x + l.w > g.player.x);
  g.step(1 / 60, { ...idle, jump: true, jumpHeld: true });
  for (let i = 0; i < 45 && g.ground !== perch; i++) {
    g.step(1 / 60, { ...idle, jumpHeld: true });
  }
  assert.equal(g.ground, perch, `single jump must land on y:332 oneWay perch (ended at y=${g.player.y.toFixed(1)})`);
  assert.equal(g.air, 0, "must reach perch using ONLY a single jump (zero double-jump)");

  // Pressing S + Space (aim: 1, jump: true) drops cleanly through the oneWay perch to floorY!
  g.step(1 / 60, { ...idle, aim: 1, jump: true, jumpHeld: true });
  assert.equal(g.ground, undefined, "S+Space on oneWay perch must release ground immediately");
  assert.ok(g.player.y > perch.y, "S+Space must move player below perch top immediately");
  assert.ok(g.vy > 0, "S+Space must drop downward instead of jumping upward");

  for (let i = 0; i < 40 && g.player.y < a.floorY; i++) {
    g.step(1 / 60, idle);
  }
  assert.equal(g.player.y, a.floorY, "dropping through oneWay perch must land cleanly on arena floorY");
});

test("Manticore arc flights, Blugori anchorPendulum, Garmr phantomPack, Minotaurus tempoSmash, and Magellan hydraTriple have zero teleport snaps", () => {
  const cases: Array<[number, ActiveBossMove, number]> = [
    [3, "perchPounceManticore", 45],
    [3, "venomSnare", 45],
    [3, "siroccoGale", 45],
    [3, "scytheSkim", 45],
    [0, "anchorPendulum", 45],
    [1, "phantomPack", 45],
    [4, "tempoSmash", 45],
    [6, "hydraTriple", 45],
  ];

  for (const [level, move, maxAllowed] of cases) {
    const g = new Escape("Rubber", `smooth-${move}`);
    g.level = level;
    g.prepare();
    g.state = "play";
    g.arenaState = "locked";
    g.bossIntroTimer = 0;
    const a = g.activeArena!;
    const boss = g.chief!;
    g.activeBossConfig = { ...g.activeBossConfig, movesByPhase: { 1: [{ move, w: 1 }] } };
    // Place boss & player far apart to stress cross-arena transitions
    g.player = { x: a.x + 140, y: a.floorY };
    boss.x = a.x + a.w - 100;
    g.bossTimer = 0;

    let maxStep = 0;
    let prevX = boss.x;
    let prevY = boss.y;
    for (let i = 0; i < 240; i++) {
      g.hp = 9;
      g.step(1 / 60, idle);
      const stepDist = Math.hypot(boss.x - prevX, boss.y - prevY);
      if (stepDist > maxStep) maxStep = stepDist;
      prevX = boss.x;
      prevY = boss.y;
      if (i > 10 && (g.bossMove === "idle" || g.bossMove === "reposition")) break;
    }
    assert.ok(
      maxStep < maxAllowed,
      `${move} must stay smooth with zero teleport snaps (max frame delta ${maxStep.toFixed(1)}px >= ${maxAllowed}px)`,
    );
  }
});
