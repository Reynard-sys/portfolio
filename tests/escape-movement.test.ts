import assert from "node:assert/strict";
import test from "node:test";
import { followCamera } from "../src/app/play/escape/breakout/draw";
import { Run, type Controls } from "../src/app/play/escape/breakout/run";
import { retractState, world } from "../src/app/play/escape/breakout/world";

function step(g: Run, input: Partial<Controls> = {}) {
  g.step({ dir: 0, jump: false, hit: false, cast: false, ...input });
}

test("braking, reversing and cancelling a dash give control back before the next ledge", () => {
  const g = new Run();
  g.mark("Dash", "Double");
  for (let i = 0; i < 8; i++) step(g, { dir: 1 });
  const start = g.x;
  for (let i = 0; i < 4; i++) step(g);
  assert.equal(g.vx, 0);
  assert.ok(g.x - start < 10);

  step(g, { dir: 1, dash: true, jump: true, jumpHeld: true });
  assert.ok(g.vy < -900 && g.vx > 500 && g.dash === 0);
  for (let i = 0; i < 6; i++) step(g, { dir: -1, jumpHeld: true });
  assert.ok(g.vx < 0 && g.dashCarry === 0);

  g.teleport(320, 560);
  step(g, { dir: 1, jump: true, jumpHeld: true });
  for (let i = 0; i < 8; i++) step(g, { dir: 1, jumpHeld: true });
  step(g, { dir: 1, dash: true });
  assert.ok(g.dash > 0);
  step(g, { dir: 1, jump: true, jumpHeld: true });
  assert.ok(g.dash === 0 && g.vy < -800 && !g.double);
});

test("only a directed landing mantles a near-miss ledge, from either side", () => {
  for (const dir of [-1, 1]) {
    for (const [depth, steer, catchable] of [[12, dir, true], [24, dir, true], [12, 0, false], [32, dir, false]] as const) {
      const g = new Run();
      g.teleport(dir === 1 ? 682 : 898, 440 + depth);
      g.onGround = false;
      g.vy = 120;
      g.vx = dir * 360;
      step(g, { dir: steer });
      assert.equal(g.onGround && g.y === 440, catchable, `side ${dir}, depth ${depth}, steer ${steer}`);
    }
  }
});

test("holding dash turns into a sprint that lasts through a jump and ends on release or reversal", () => {
  const leap = (hold: boolean) => {
    const g = new Run();
    g.mark("Dash");
    g.teleport(1680, 6160);
    step(g, { dir: 1, dash: true, dashHeld: hold });
    for (let i = 0; i < 24; i++) step(g, { dir: 1, dashHeld: hold });
    const speed = g.vx;
    const from = g.x;
    step(g, { dir: 1, jump: true, jumpHeld: true, dashHeld: hold });
    for (let i = 0; i < 60 && !g.onGround; i++) step(g, { dir: 1, jumpHeld: true });
    return { g, speed, distance: g.x - from };
  };
  const walk = leap(false);
  const run = leap(true);
  assert.equal(walk.speed, 360);
  assert.equal(run.speed, 500);
  assert.ok(run.distance > walk.distance * 1.3 && run.distance < walk.distance * 1.5);
  // Dash was released in the air: speed held to the landing, then settled
  for (let i = 0; i < 6; i++) step(run.g, { dir: 1 });
  assert.ok(!run.g.sprint && run.g.vx === 360);

  const g = leap(true).g;
  g.sprint = true;
  step(g, { dir: -1, dashHeld: true });
  assert.equal(g.sprint, false);
});

test("damage throws the player away from the blow and a pit retry fades in on safe ground", () => {
  for (const side of [-1, 1]) {
    const g = new Run();
    g.teleport(400, 560);
    g.invuln = 0;
    g.damage(1, false, false, 400 + side * 40);
    g.freeze = 0;
    for (let i = 0; i < 6; i++) step(g, { dir: side });
    assert.ok((g.x - 400) * side < -8, "held input must not cancel the knockback");
    assert.ok(g.invuln > 1);
  }
  const g = new Run();
  g.teleport(400, 560);
  g.damage(1, false, true);
  assert.deepEqual([g.x, g.y, g.vx, g.veil], [400, 560, 0, 1]);
  g.freeze = 0;
  for (let i = 0; i < 26; i++) step(g);
  assert.equal(g.veil, 0);
});

test("the camera rests on walls and floors instead of showing the rock behind them", () => {
  const g = new Run();
  g.teleport(160, 6960);
  followCamera(g, 960, 540, false, 0);
  assert.equal(g.camX, 16);
  assert.ok(g.camY + 540 - 6960 <= 150);
});

test("down-strike keeps its aim through both hit-stop and attack recovery", () => {
  const g = new Run();
  g.teleport(2580, 1630);
  g.onGround = false;
  g.vy = 200;
  g.freeze = 2;
  g.cool = 0.05;
  step(g, { aim: 1, hit: true });
  for (let i = 0; i < 7; i++) step(g);
  assert.ok(g.orbPulses.size > 0 && g.vy < -700);
  assert.equal(g.hp, 6);
});

test("springs win over a dash, respect Down and give a safe retry after a chained launch", () => {
  const g = new Run();
  g.mark("Dash");
  g.teleport(4054, 1920);
  step(g, { dir: 1, dash: true });
  assert.equal(g.dash, 0);
  assert.ok(g.vy < -1200);
  step(g, { dir: 1 });
  assert.ok(g.vy < -1100);
  g.teleport(4120, 1920);
  step(g, { aim: 1 });
  assert.ok(g.onGround);
  assert.equal(g.y, 1920);
  step(g);
  assert.ok(g.vy < -1200);

  g.teleport(7320, 12326);
  g.onGround = false;
  g.vy = 400;
  step(g);
  assert.ok(g.vy < -1600);
  assert.equal(g.ledge.y, 12360);
  g.recover();
  assert.ok(g.cameraCut && g.previousY === g.y && g.previousX === g.x);
  for (let i = 0; i < 60; i++) step(g);
  assert.ok(g.onGround);
  assert.equal(g.y, 12360);
});

test("an ordinary jump keeps the landing visible at 30, 60 and 144 Hz", () => {
  for (const hz of [30, 60, 144]) {
    const g = new Run();
    followCamera(g, 960, 540, false, 0);
    const origin = g.camY;
    let ticks = 0;
    for (let frame = 1; frame <= hz; frame++) {
      const t = frame * 60 / hz;
      while (ticks < Math.floor(t)) step(g, { jump: ticks++ === 0, jumpHeld: true });
      const feet = g.previousY + (g.y - g.previousY) * (t - ticks);
      followCamera(g, 960, 540, false, 1 / hz, g.x, feet);
      assert.ok(Math.abs(g.camY - origin) <= 40, `${hz} Hz, frame ${frame}`);
      assert.ok(feet - g.camY >= 160 && 560 - g.camY <= 400);
      assert.equal(g.trauma, 0);
    }
    assert.ok(g.onGround && Math.abs(g.camY - origin) < 5);
  }
});

test("the high dock route links both roofs and the rail to the first checkpoint", () => {
  const g = new Run();
  const takeoffs = [550, 820, 1180, 1960];
  const landings: number[] = [];
  for (let i = 0; i < 370 && g.cell === "dock"; i++) {
    const ground = g.onGround;
    const jump = ground && g.x >= takeoffs[0];
    if (jump) takeoffs.shift();
    step(g, { dir: 1, jump, jumpHeld: jump || !ground });
    if (g.onGround && !ground) landings.push(g.y);
  }
  assert.deepEqual(landings.slice(0, 3), [440, 400, 425]);
  assert.equal(g.cell, "cell1");
  assert.equal(g.hp, 6);
});

test("the Crimson Watch ferry, springs and rail link to the Armory across the ferry cycle", () => {
  for (const wait of [0, 36, 72, 108, 144, 180]) {
    const g = new Run();
    g.teleport(2100, 1720);
    for (let i = 0; i < wait; i++) step(g);
    const takeoffs = [2200, 2520, 2690, 3080, 3420];
    let rodeFerry = false;
    for (let i = 0; i < 420 && g.cell !== "cell1B"; i++) {
      if (g.on?.motionX) rodeFerry = true;
      const jump = g.onGround && g.x >= takeoffs[0];
      if (jump) takeoffs.shift();
      step(g, { dir: 1, jump, jumpHeld: jump || g.vy < 0, aim: g.x > 4400 ? 1 : 0 });
    }
    assert.ok(rodeFerry && g.cell === "cell1B" && g.hp === 6, `waited ${wait} ticks`);
  }
});

test("the first three Clawline locks lead to the East Override without a reset", () => {
  const g = new Run();
  g.teleport(6280, 6160);
  step(g, { use: true });
  const targets: string[] = [];
  for (let i = 0; i < 180 && g.x > 5010; i++) {
    const target = g.face < 0 && g.airClaw && !g.clawCD && g.clawTarget;
    if (target) targets.push(target.kind);
    step(g, { dir: -1, claw: !!target });
  }
  assert.deepEqual(targets, ["ring", "ring", "wingmould"]);
  step(g, { use: true });
  assert.ok(g.has("East") && g.hp === 6);
});

test("Riot's two timed platforms can be crossed in a single run", () => {
  const g = new Run();
  g.teleport(8450, 2760);
  const takeoffs = [8300, 8040, 7800];
  const flips = new Set<number>();
  for (let i = 0; i < 180 && !(g.x <= 7510 && g.onGround); i++) {
    if (g.on?.kind === "flip") flips.add(g.on.x);
    const jump = g.onGround && g.x < takeoffs[0];
    if (jump) takeoffs.shift();
    step(g, { dir: -1, jump, jumpHeld: jump || !g.onGround });
  }
  assert.equal(flips.size, 2);
  assert.ok(g.x <= 7510 && g.y === 2760 && g.onGround && g.hp === 6);
});

test("the Sphinx chase can be run end to end on one unbroken line of bounces", () => {
  const g = new Run();
  g.mark("Dash", "Climb");
  g.teleport(5500, 5400);
  const wings = [4060, 3480, 3240, 2560, 2320, 2080];
  let chased = false;
  let held = 0;
  let best = 0;
  for (let t = 0; t < 1100 && g.x > 1320; t++) {
    const wing = wings.find((x) => x < g.x + 30);
    const edge = !g.platforms.some((p) => Math.abs(p.y - g.y) < 40 && g.x - 34 > p.x && g.x - 34 < p.x + p.w)
      && !world.solids.some((s) => Math.abs(s.y - g.y) < 40 && g.x - 34 > s.x && g.x - 34 < s.x + s.w);
    const spikes = g.x > 4700 && g.x < 4810 && retractState(world.hazards.find((h) => h.type === "retract" && h.x === 4610)!, g.time) !== "down";
    const jump = g.onGround && edge && g.x < 5400;
    if (jump) held = g.x > 4850 ? 3 : 22; // hop under the arch, leap everywhere else
    const hit = !g.onGround && g.vy > 0 && wing !== undefined && Math.abs(wing - g.x) < 56 && 5400 - g.y < 50;
    step(g, { dir: g.onGround && spikes ? 0 : -1, jump, jumpHeld: held-- > 0, hit, aim: hit ? 1 : 0 });
    chased ||= g.sphinxActive;
    best = Math.max(best, g.streak);
  }
  assert.ok(chased, "the Sphinx wakes");
  assert.ok(g.x <= 1320 && g.hp === 6, `ended at ${Math.round(g.x)}, ${Math.round(g.y)} with ${g.hp}`);
  assert.equal(best, 3);
});

test("the last beam in the Switchback carries you to the landing and its bench", () => {
  const g = new Run();
  g.mark("Dash", "Climb", "Double", "Stretch", "Soar", "Flame");
  g.teleport(7410, 10240);
  step(g, { aim: -1, jump: true, jumpHeld: true });
  for (let i = 0; i < 160 && g.cell !== "cell7"; i++) step(g, { dir: g.y < 9240 && g.x < 7640 ? 1 : 0 });
  assert.equal(g.cell, "cell7");
  assert.equal(g.hp, 6);
});
