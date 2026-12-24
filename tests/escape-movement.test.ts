import assert from "node:assert/strict";
import test from "node:test";
import { followCamera } from "../src/app/play/escape/breakout/draw";
import { Run, type Controls } from "../src/app/play/escape/breakout/run";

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

test("only a directed landing catches a 12 px lip, from either side", () => {
  for (const dir of [-1, 1]) {
    for (const [depth, steer, catchable] of [[12, dir, true], [12, 0, false], [18, dir, false]] as const) {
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
  g.teleport(2724, 720);
  step(g, { dir: 1, dash: true });
  assert.equal(g.dash, 0);
  assert.ok(g.vy < -1200);
  step(g, { dir: 1 });
  assert.ok(g.vy < -1100);
  g.teleport(2790, 720);
  step(g, { aim: 1 });
  assert.ok(g.onGround);
  assert.equal(g.y, 720);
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
  const takeoffs = [550, 820, 1180];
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
    const takeoffs = [2200, 2520, 2690, 3420];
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

test("Switchback sector two has room to vault between the saw and the sanctuary", () => {
  for (const delay of [0, 4, 8, 12]) {
    const g = new Run();
    g.mark("Dash", "Climb", "Double", "Stretch", "Soar", "Flame");
    g.teleport(8398, 15240);
    for (let i = 0; i < 240 && !(g.onGround && g.y === 14500); i++) {
      const target = g.clawTarget;
      const claw = !!target && target.x < g.x && g.airClaw && !g.clawCD;
      const jump = i === delay || (!g.onGround && !g.claw && !claw && g.double && g.vy > 0)
        || (g.onGround && g.y === 14740 && g.x < 7610);
      step(g, { dir: g.x < 7420 ? 0 : -1, claw, jump, jumpHeld: jump || g.vy < 0 });
    }
    assert.ok(g.venomActive && g.on?.kind === "rest" && g.y === 14500 && g.hp === 6, `delay ${delay}`);
  }
});

test("the Sphinx chase is survivable through the lower crumbling ledge without taking a hit", () => {
  const g = new Run();
  g.mark("Dash", "Climb");
  g.teleport(5500, 5400);
  // Wait for the retracting spikes, then take the arch, both sanctuaries
  // and the spring. Release left briefly to land on the lower deck.
  let jumps = 0;
  let heldUntil = 0;
  let dashAt = -1;
  let chased = false;
  for (let t = 0; t < 750 && g.x > 1320; t++) {
    const dir = t < 30 || (jumps === 4 && g.x < 3325) ? 0 : -1;
    const jump = g.onGround && g.x < [5260, 4480, 4340, 3700, 3310, 2800][jumps];
    if (jump) {
      jumps++;
      heldUntil = t + 20;
      if (jumps === 3 || jumps === 5) dashAt = t + 10;
    }
    const dash = t === dashAt || (jumps === 1 && g.on?.kind === "crumble" && !g.dashCD)
      || (g.on?.kind === "rail" && g.x < 1700 && !g.dashCD);
    const hit = g.vy > 100 && ((g.x < 4060 && g.x > 3900) ||
      (g.x < 3500 && g.x > 3400) || (g.x < 2280 && g.x > 2120));
    step(g, { dir, jump, jumpHeld: t < heldUntil, hit, aim: hit ? 1 : 0, dash });
    chased ||= g.sphinxActive;
  }
  assert.ok(chased && !g.sphinxActive && g.x <= 1320 && g.hp === 6);
});

test("the last three Switchback climbs link forward locks to safe landings above the venom", () => {
  for (const [x, y, dir, targetY, brakeAt] of [
    [8398, 12840, -1, 12360, 7420],
    [7550, 11840, 1, 11340, 8560],
    [8398, 10780, -1, 10240, 7420],
  ]) {
    const g = new Run();
    g.mark("Dash", "Climb", "Double", "Stretch", "Soar", "Flame");
    g.teleport(x, y);
    for (let i = 0; i < 240 && !(g.onGround && g.y === targetY); i++) {
      const target = g.clawTarget;
      const claw = !!target && (target.x - g.x) * dir > 0 && g.airClaw && !g.clawCD;
      // Take a single jump onto the laser shelf. Vault past the blade,
      // then spend the refreshed double jump as each vault peaks.
      const firstHop = y === 12840 && g.x > 8200;
      const jump = g.onGround || (!firstHop && !g.claw && !claw && g.double && g.vy > 0);
      step(g, { dir: (brakeAt - g.x) * dir > 0 ? dir : 0, claw, jump, jumpHeld: jump || g.vy < 0 });
    }
    assert.ok(g.venomActive && g.on?.kind === "rest" && g.y === targetY && g.hp === 6, `climbing to ${targetY}`);
    if (targetY === 10240) {
      step(g, { aim: -1, jump: true, jumpHeld: true });
      for (let i = 0; i < 120 && g.cell !== "cell7"; i++) {
        step(g, { dir: g.y < 9240 && g.x < 7640 ? 1 : 0 });
      }
      assert.equal(g.cell, "cell7");
      assert.equal(g.hp, 6);
    }
  }
});
