import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Escape, type Input } from "../src/app/play/escape/engine";
import { firstStrike, readCampaign } from "../src/app/play/escape/campaign";
import { createCamState, updateCamera } from "../src/app/play/escape/camera";

import { guide } from "../src/app/play/escape/guidance";
import { arenas, camps, cells, dock, rests, shrines, vessel } from "../src/app/play/escape/world";

const dt = 1 / 60;
function tick(g: Escape, input: Partial<Input> = {}) {
  g.step(dt, { dir: 0, hit: false, jump: false, cast: false, ...input });
}
function start() {
  const g = Escape.expedition("Rubber", "expedition");
  g.state = "play";
  return g;
}
function restore(g: Escape) {
  const data = readCampaign(JSON.stringify(g.snapshot()));
  assert.ok(data);
  const loaded = Escape.expedition("Lightning", "resumed", data);
  loaded.state = "play";
  return loaded;
}

test("full ascent takes 24 ticks and early releases give a smooth range of heights", () => {
  let last = 0;
  for (let hold = 1; hold <= 25; hold++) {
    const g = start();
    const cam = createCamState();
    const initialY = updateCamera(g, cam, 960, 540, false, dt).camY;
    let peak = 0,
      apex = 0;
    for (let frame = 1; frame <= 55; frame++) {
      tick(g, { jump: frame === 1, jumpHeld: frame <= hold });
      const height = dock.y - g.player.y;
      if (height > peak) {
        peak = height;
        apex = frame;
      }
      assert.equal(updateCamera(g, cam, 960, 540, false, dt).camY, initialY);
    }
    if (hold <= 10) assert.ok(peak > last && (hold === 1 || peak - last < 17));
    if (hold >= 10) {
      assert.equal(peak, 162.25);
      assert.equal(apex, 24);
    }
    last = peak;
  }
});

test("air control reverses on the input tick, dash cancels lift, phasing has its own cooldown", () => {
  const g = start();
  tick(g, { dir: 1, jump: true, jumpHeld: true });
  tick(g, { dir: -1, jumpHeld: true });
  assert.equal(g.player.x, dock.x);
  for (let i = 0; i < 10; i++) {
    tick(g, { dir: 1, dash: i === 0 });
    assert.equal(g.vy, 0);
    assert.ok(g.shadeActive);
  }
  assert.equal(g.player.x, dock.x + 160);
  tick(g);
  assert.ok(!g.shadeActive && g.shadeCooldown > 1 && g.dashDelay > 0.42);
  assert.equal(g.vx, 0);
});

test("turn retracts the strike without skipping recovery, a held attack repeats on tick 25", () => {
  const g = start();
  g.enemies = [];
  tick(g, { dir: 1, hit: true });
  assert.ok(g.cutting);
  tick(g, { dir: -1, hit: true });
  assert.ok(!g.cutting);
  for (let i = 2; i < 25; i++) tick(g, { hit: true });
  assert.ok(!g.cutting);
  tick(g, { hit: true });
  assert.ok(g.cutting);
  assert.equal(g.strike, -1);
});

test("first heal has a commitment cost, holding continues faster, releasing restores startup", () => {
  const g = start();
  g.hp = 5;
  g.grit = 9;
  for (let i = 0; i < 68; i++) tick(g, { heal: true });
  assert.equal(g.hp, 5);
  tick(g, { heal: true });
  assert.equal(g.hp, 6);
  for (let i = 0; i < 54; i++) tick(g, { heal: true });
  assert.equal(g.hp, 7);
  assert.equal(g.grit, 3);
  tick(g);
  assert.equal(g.healDuration, 1.141);
});

test("the first objective is reachable on foot, then the compass points to the keeper", () => {
  const g = start();
  assert.equal(guide(g).arrow, "←");
  assert.equal(guide(g).target, "Rescue Patch");
  assert.equal(g.face, -1);
  assert.equal(g.updrafts.length, 0);
  for (let f = 0; f < 145; f++) tick(g, { dir: -1 });
  assert.deepEqual(g.saved, [0]);
  assert.equal(guide(g).target, "Defeat Blugori Alpha");
  assert.equal(g.hp, g.maxHp);
});

test("all permanent rests and rescues stand on physical ground", () => {
  const g = start();
  for (const p of rests) {
    assert.ok(
      g.ledges.some((l) => !l.oneWay && l.x <= p.x && l.x + l.w >= p.x && l.y === p.y),
      JSON.stringify(p),
    );
  }
  for (const p of [...cells, ...shrines]) {
    assert.ok(
      g.ledges.some((l) => !l.oneWay && l.x <= p.x && l.x + l.w >= p.x && l.y - p.y >= 20 && l.y - p.y <= 44),
      JSON.stringify(p),
    );
  }
  // Only the seven shaft mouths allow continuous descent. Combat
  // balconies can be dropped through individually without leaving the room.
  const grates = g.ledges.filter(l => l.oneWay);
  assert.equal(grates.filter(l => l.drain).length, 7);
  const balconies = grates.filter(l => !l.drain);
  const counts = arenas.map(a => balconies.filter(l =>
    l.x > a.x && l.x+l.w < a.x+a.w && l.y > a.y && l.y < a.floorY
  ).length);
  assert.deepEqual(counts, [0,1,2,2,2,3,3]);
  assert.equal(balconies.length, counts.reduce((a,b) => a+b,0));
  assert.ok(g.ledges.filter((l) => !l.oneWay).every((l) => (l.h ?? 0) >= 100));
});

function put(g: Escape, x: number, y: number) {
  g.player = { x, y };
  g.vx = g.vy = 0;
  g.ground = g.ledges.find((l) => l.x <= x && x <= l.x + l.w && y === l.y);
}

test("each return current has a clear path through its shaft", () => {
  const g = start();
  g.campaign!.cleared = new Set([0, 1, 2, 3, 4, 5]);
  g.prepare();
  assert.equal(g.updrafts.length, 7);
  for (const u of g.updrafts) {
    put(g, u.x + u.w / 2, u.y + u.h - 20);
    for (let f = 0; f < 240 && g.player.y > u.y; f++) tick(g);
    assert.ok(g.player.y <= u.y, `current at ${u.x} blocked at ${g.player.y}`);
  }
});

test("the pump reaches the furnace bank after the first release, then lifts to the mess", () => {
  for (const count of [1, 2, 4]) {
    const g = start();
    g.campaign!.cleared = new Set([0, 1, 4, 5].slice(0, count));
    g.prepare();
    for (let f = 0; f < 340; f++) tick(g, { dir: g.player.x < 3570 ? 1 : 0 });
    const landing = [0, 3480, 2940, 0, 1950][count];
    assert.ok(g.player.y < landing);
    if (count === 1) assert.ok(g.player.y > 3000);
    for (let f = 0; f < 82; f++) tick(g, { dir: g.player.x < 3780 ? 1 : 0 });
    assert.equal(g.player.y, count === 4 ? 1880 : landing);
  }
});

test("the chart routes around unopened shafts and uses shortcuts on return", () => {
  const g = start();
  g.campaign!.cleared.add(0);
  g.prepare();
  assert.equal(guide(g).path[0].x, 1400);
  put(g, 1400, 3800);
  assert.equal(guide(g).arrow, "↑");
  put(g, 1400, 2740);
  assert.equal(guide(g).arrow, "←");
  put(g, 4120, 3660);
  assert.equal(guide(g).id, 2);
  g.campaign!.cleared = new Set([0, 1, 4, 5]);
  g.prepare();
  put(g, 5195, 1560);
  assert.equal(guide(g).arrow, "↓");
  assert.equal(guide(g).id, 3);
});

test("distant crests cannot unlock the warden or invalidate a save", () => {
  const g = start();
  put(g, 2750, 875);
  tick(g);
  assert.notEqual(g.level, 6);
  put(g, camps[9].x, camps[9].y);
  tick(g);
  assert.equal(g.campaign!.rest, 0);
  assert.ok(readCampaign(JSON.stringify(g.snapshot())));
});

test("keep the same world on backtracking, retry at each den and finish in a nonlinear order", () => {
  let g = start();
  for (const id of [5, 0, 3, 4, 2, 1, 6]) {
    const a = arenas[id];
    const dir = a.enterFrom === "right" ? -1 : 1;
    put(g, a.triggerX + dir, a.floorY);
    tick(g);
    assert.equal(g.arenaState, "locked");
    assert.equal(g.bossQueuedOpener, firstStrike[id]);
    g.invincible = 0;
    g.hurt("test", false, 10);
    g.retry();
    assert.ok(g.ground);
    assert.equal(g.arenaState, "idle");
    assert.deepEqual(g.player, rests[camps.length + id]);
    for (let frame = 0; frame < 72; frame++) tick(g, { dir: frame < 8 ? dir : 0 });
    assert.equal(g.bossMove, firstStrike[id]);
    g.wound(g.chief!, 999);
    if (id === 6) break;
    assert.equal(g.state, "play");
    assert.equal(g.key, false);
    g = restore(g);
    assert.equal(g.fruit, "Rubber");
    assert.equal(g.level, id);
    assert.ok(g.campaign!.visited.has(id));
    assert.equal(g.chief, undefined);
    assert.equal(g.relicLedger[g.blueprint.relic.floor], "available");
    const pos = g.player;
    put(g, id === 4 ? 4200 : 1650, 1810);
    tick(g);
    put(g, pos.x, pos.y);
    tick(g);
    assert.equal(g.arenaState, "cleared");
  }
  assert.equal(g.state, "won");
  assert.equal(g.deaths, 7);
  assert.equal(g.remaining, 390);
  assert.equal(vessel(6).y, arenas[6].floorY);
});

test("crew and relics survive capture, Haki can only be reclaimed once", () => {
  let g = start();
  put(g, cells[0].x, cells[0].y + 30);
  tick(g);
  put(g, shrines[0].x, shrines[0].y + 30);
  tick(g);
  g.grit = 5;
  g.invincible = 0;
  g.safePos = { ...g.player };
  g.hurt("test", false, 10);
  g = restore(g);
  assert.ok(g.relicBonuses.upDash);
  assert.deepEqual(g.saved, [0]);
  assert.equal(g.grit, 0);
  put(g, shrines[0].x, shrines[0].y + 30);
  tick(g);
  tick(g);
  assert.equal(g.captive, undefined);
  assert.equal(g.grit, 5);
  assert.equal(g.campaign?.lost, undefined);
  assert.equal(readCampaign("corrupt"), null);
  assert.equal(readCampaign(JSON.stringify({ ...g.snapshot(), level: 6 })), null);
});

test("a legacy save retains milestones and moves to walkable ground", () => {
  const data = readCampaign(
    JSON.stringify({
      ...start().snapshot(),
      rest: undefined,
      visited: undefined,
      level: 3,
      stops: [3, 0, 3, 2, 0, 0, 0],
      cleared: [0, 2],
      crew: [2],
      relics: [0],
    }),
  );
  assert.ok(data);
  const g = Escape.expedition("Rubber", "migrate", data);
  assert.deepEqual(g.player, camps[6]);
  assert.ok(g.ground && g.relicBonuses.upDash && g.campaign?.visited.has(3));
});

for (const id of [0, 1, 2]) {
  test(`bell ${id} responds to its ability and persists across reloads`, () => {
    const g = start();
    g.relicLedger[[1, 2, 0][id] as 0 | 1 | 2] = "collected";
    g.prepare();
    g.face = 1;
    put(g, [1795, 2010, 5045][id], [3670, 2500, 3770][id]);
    for (let frame = 0; frame < 60 && !g.campaign!.calls.has(id); frame++) {
      tick(g, {
        dir: id === 2 ? -1 : 0,
        jump: id === 1 && (frame === 0 || frame === 2),
        jumpHeld: true,
        dash: id === 2 && !frame,
        aim: id === 2 ? -1 : 0,
        hit: id === 0 && frame < 36,
      });
    }
    assert.equal(restore(g).campaign!.equipped, id);
  });
}

test("a single expedition can loop around both wings and reach the sea wall without relocating the player", () => {
  const g = start();
  const move = (x: number, action: "jump" | "walk" | "ride" | "drop" = "jump", y = 0) => {
    for (let f = 0; f < 460; f++) {
      const dx = x - g.player.x;
      tick(g, {
        dir: dx > 3 ? 1 : dx < -3 ? -1 : 0,
        jump: action === "drop" ? !!g.ground : action === "jump" && (f === 0 || f === 23),
        jumpHeld: true,
        aim: action === "drop" ? 1 : 0,
      });
      if (
        g.arenaState === "locked" ||
        (action === "ride" && g.player.y < y) ||
        (action === "drop" && g.player.y >= y) ||
        (action === "jump" && f > 5 && g.ground) ||
        (action === "walk" && Math.abs(dx) < 3)
      )
        return;
    }
    assert.fail(`Missed ${action} at ${x}, ${y} in ${g.place}`);
  };
  const defeat = (id: number) => {
    assert.equal(g.arenaState, "locked");
    assert.equal(g.level, id);
    g.wound(g.chief!, 999);
    for (let i = 0; i < 100; i++) tick(g);
  };

  move(2510, "walk");
  assert.deepEqual(g.saved, [0]);
  for (const x of [2240, 1960, 1650, 1350, 1060, 790]) move(x);
  defeat(0);
  move(1400, "ride", 2660);
  move(820, "walk");
  defeat(1);
  move(1400, "ride", 1730);
  move(940, "walk");
  defeat(4);
  move(1540, "walk");
  for (const x of [1790, 2050, 2310, 2570, 2890, 3150, 3410, 3670, 3920, 4130, 4460, 4770, 5020, 5330, 5610])
    move(x);
  defeat(5);
  move(5190, "walk");
  move(5190, "drop", 2930);
  move(5800, "walk");
  defeat(3);
  move(5190, "walk");
  move(5190, "drop", 3630);
  move(5750, "walk");
  defeat(2);
  move(5190, "ride", 1440);
  for (const x of [4950, 4650, 4400, 4100, 3790, 3420, 3200, 2990]) move(x);
  move(2800, "ride", 400);
  move(3200, "walk");
  defeat(6);
  assert.equal(g.state, "won");
  assert.equal(g.deaths, 0);
});

test("an older open-world save moves buried Haki to the current rest", () => {
  const data = readCampaign(
    JSON.stringify({
      ...start().snapshot(),
      layout: undefined,
      rest: 3,
      level: 0,
      cleared: [0],
      crew: [0],
      lost: { floor: 0, x: 1560, y: 3850, grit: 4 },
    }),
  );
  assert.ok(data);
  const g = Escape.expedition("Rubber", "old quay", data);
  assert.ok(g.ground);
  assert.deepEqual(g.saved, [0]);
  assert.equal(g.campaign!.lost?.x, camps[3].x);
  g.state = "play";
  tick(g);
  assert.equal(g.grit, 4);
  assert.equal(g.campaign!.lost, undefined);
});

test("the compass teaches the ledge jump and the descent on the return route", () => {
  const g = start();
  g.saved.push(0);
  put(g, 2091, 3860);
  assert.equal(guide(g).step, "Jump onto the ledge");
  g.campaign!.cleared = new Set([0, 1, 4, 5]);
  g.prepare();
  put(g, 5195, 1560);
  assert.equal(guide(g).arrow, "↓");
  for (let i = 0; i < 45; i++) tick(g, { jump: i === 0, jumpHeld: true, aim: 1 });
  assert.equal(guide(g).arrow, "↓");
});

test("the three dock landmarks match the galleries on the chart", () => {
  const g = start();
  for (const [i, name] of ["Dry Dock", "Pump House", "Crown Walk"].entries()) {
    put(g, camps[i].x, camps[i].y);
    tick(g);
    assert.equal(g.place, name);
  }
});
