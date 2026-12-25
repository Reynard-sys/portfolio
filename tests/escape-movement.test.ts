import assert from "node:assert/strict";
import test from "node:test";
import { followCamera } from "../src/app/play/escape/breakout/draw";
import { Run, type Controls } from "../src/app/play/escape/breakout/run";
import { flipState, retractState, world } from "../src/app/play/escape/breakout/world";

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

test("holding dash turns into a sprint that lasts through a jump, turns with you and ends on release", () => {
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
  assert.equal(run.speed, 580);
  assert.ok(run.distance > walk.distance * 1.3 && run.distance < walk.distance * 1.62);
  // Dash was released in the air: speed held to the landing, then settled
  for (let i = 0; i < 6; i++) step(run.g, { dir: 1 });
  assert.ok(!run.g.sprint && run.g.vx === 360);

  const g = new Run();
  g.mark("Dash");
  g.teleport(1680, 6160);
  step(g, { dir: 1, dash: true, dashHeld: true });
  for (let i = 0; i < 24; i++) step(g, { dir: 1, dashHeld: true });
  // On his heel, with Dash still down
  step(g, { dir: -1, dashHeld: true });
  for (let i = 0; i < 14; i++) step(g, { dir: -1, dashHeld: true });
  assert.ok(g.sprint && g.vx === -580, "a held sprint turns round");
  // Rolling from one key to the other leaves a gap of a tick or two
  for (let i = 0; i < 3; i++) step(g, { dashHeld: true });
  assert.ok(g.sprint);
  step(g, { dir: 1 });
  assert.equal(g.sprint, false);
});

test("an air dash keeps its sprint, and a dash from a wall leaves the wall", () => {
  const g = new Run();
  g.mark("Dash", "Climb");
  g.enemies = [];
  g.teleport(1680, 6160);
  step(g, { dir: 1, jump: true, jumpHeld: true });
  for (let i = 0; i < 8; i++) step(g, { dir: 1, jumpHeld: true });
  step(g, { dir: 1, dash: true, dashHeld: true, jumpHeld: true });
  for (let i = 0; i < 12; i++) step(g, { dir: 1, dashHeld: true, jumpHeld: true });
  assert.ok(!g.onGround && g.vx >= 580, `air speed ${g.vx}`);

  const w = new Run();
  w.mark("Dash", "Climb");
  w.enemies = [];
  w.teleport(1680, 6160);
  w.onGround = false;
  w.y -= 90;
  w.wallDir = w.face = 1;
  const from = w.x;
  step(w, { dir: 1, dash: true });
  for (let i = 0; i < 6; i++) step(w, {});
  assert.ok(w.x < from - 60, "dashed off the wall");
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
  g.teleport(2715, 1680);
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

test("the Crimson Watch thorns, ferry, orbs and spring link to the Armory across the ferry cycle", () => {
  for (const wait of [0, 36, 72, 108, 144, 180]) {
    const g = new Run();
    g.teleport(2100, 1720);
    // The stone alone. "Watch 2, with company" runs it with the wings awake.
    g.enemies = [];
    for (let i = 0; i < wait; i++) step(g);
    const orbs = [2715, 3520, 3745];
    const thorns = world.hazards.find((h) => h.type === "retract" && h.x === 2345)!;
    let rodeFerry = false;
    for (let i = 0; i < 900 && g.cell !== "cell1B"; i++) {
      const ferry = g.platforms.find((p) => p.motionX && p.y === 1820)!;
      if (g.on === ferry) rodeFerry = true;
      const orb = orbs.find((x) => x > g.x - 40);
      const footing = (x: number) => [...g.platforms, ...world.solids].some((s) => Math.abs(s.y - g.y) < 4 && x > s.x && x < s.x + s.w);
      const edge = g.onGround && !footing(g.x + 24);
      const spikes = g.x < 2345 && g.x > 2300 && [0, 0.2, 0.4, 0.6].some((d) => retractState(thorns, g.time + d) === "up");
      const far = g.x < 3070 && g.x > 2900 && ferry.x - g.x > 200;
      const jump = edge && !far && g.x < 3800;
      // Settle over the orb until the strike lands, then lean on
      const boarding = !g.onGround && g.y < 1820 && g.x > 3070 && g.x < 3400 && !rodeFerry;
      const off = boarding ? ferry.x + 80 - g.x : orb === undefined || g.onGround || orb - g.x > 240 ? 0 : orb - g.x;
      const hit = !!off && !boarding && Math.abs(off) < 56 && g.vy > 0 && g.y > (orb === 2715 ? 1740 : 1770) - 86;
      const settle = off && g.vy > 0 ? (Math.abs(off) < 12 ? 0 : Math.sign(off)) : 1;
      const dir = (g.onGround && (spikes || (edge && far))) ? 0 : g.y > 1560 && g.x > 4170 && g.vy >= 0 ? -1 : settle;
      step(g, { dir, jump, jumpHeld: true, hit, aim: hit || g.x > 4400 ? 1 : 0 });
    }
    assert.ok(rodeFerry && g.cell === "cell1B" && g.hp === 6, `waited ${wait} ticks: ${g.cell} at ${Math.round(g.x)}, ${Math.round(g.y)}, hp ${g.hp}`);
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

test("Riot's three hinges turn in a wave that carries one unbroken run", () => {
  const g = new Run();
  g.mark("clear:riot");
  g.teleport(8450, 2760);
  const near = g.platforms.find((p) => p.kind === "flip" && p.x === 8082)!;
  const flips = new Set<number>();
  for (let i = 0; i < 500 && !(g.x <= 7750 && g.onGround); i++) {
    if (g.on?.kind === "flip") flips.add(g.on.x);
    // Watch the near hinge come back up, then go
    const go = g.x < 8240 || (flipState(near, g.time) === "solid" && flipState(near, g.time - 0.2) === "gone") || g.vx < -100;
    step(g, { dir: go ? -1 : 0, jumpHeld: !g.onGround });
  }
  assert.equal(flips.size, 3);
  assert.ok(g.x <= 7750 && g.y === 2760 && g.onGround && g.hp === 6, `${g.x}, ${g.y}`);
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
  for (let i = 0; i < 60 && !g.soar; i++) step(g, { aim: -1 });
  for (let i = 0; i < 160 && g.cell !== "cell7"; i++) step(g, { dir: g.y < 9240 && g.x < 7640 ? 1 : 0 });
  assert.equal(g.cell, "cell7");
  assert.equal(g.hp, 6);
});

test("every keeper makes its entrance in frame, with the hero", () => {
  for (const [id, kind, flags] of [["alpha", "alpha", []], ["pit", "bull", []], ["cauldron", "venom", ["Double"]], ["duo", "hanny", ["Soar"]], ["gates", "demon", ["Soar"]]] as const)
    for (const [side, w, h] of [[0.2, 960, 540], [0.8, 960, 540], [0.2, 540, 540], [0.8, 540, 540]]) {
      const g = new Run();
      g.mark("Key", "Dash", ...flags);
      const a = world.arenaById[id];
      g.teleport(a.x + a.w * side, a.y + a.h);
      followCamera(g, w, h, false, 0);
      if (!g.activeArena) g.startArena(a);
      let seen = 0;
      let all = 0;
      for (let i = 0; i < 180; i++) {
        g.invuln = 9;
        step(g);
        followCamera(g, w, h, false, 1 / 60);
        const e = g.enemies.find((f) => f.kind === kind && f.act === "intro");
        assert.ok(g.x - g.camX > 20 && g.x - g.camX < w - 20, `${id}: the hero left the frame`);
        if (!e) continue;
        all++;
        if (e.x - g.camX > 20 && e.x - g.camX < w - 20) seen++;
      }
      assert.ok(all > 40 && seen / all > 0.7, `${id} from ${side}, ${w} wide: seen for ${seen} of ${all} ticks`);
    }
});

test("a stream of throws dips the camera once, not once per throw", () => {
  const g = new Run();
  g.teleport(300, 560);
  for (let i = 0; i < 30; i++) followCamera(g, 960, 540, false, 1 / 60);
  const foe = g.enemies[0];
  foe.x = g.x + 200;
  foe.hp = 5;
  let turns = 0, way = 0, last = g.camY;
  for (let i = 0; i < 600; i++) {
    g.time += 1 / 60;
    foe.act = i % 60 < 30 ? "hurl" : "walk";
    followCamera(g, 960, 540, false, 1 / 60);
    const go = Math.abs(g.camY - last) < 0.05 ? 0 : Math.sign(g.camY - last);
    if (go && way && go !== way) turns++;
    way = go || way;
    last = g.camY;
  }
  assert.ok(g.throwDip > 60, "the view never dipped");
  assert.equal(turns, 0);
});
