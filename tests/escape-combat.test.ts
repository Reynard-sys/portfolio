import assert from "node:assert/strict";
import { test } from "node:test";
import { bodies, makeFoe, moveOf, movesOf, stagger, steady } from "../src/app/play/escape/breakout/foes";
import { keeperMoves, useMove } from "../src/app/play/escape/breakout/keepers";
import { reels } from "../src/app/play/escape/breakout/frames";
import { HEAL_COST, Run } from "../src/app/play/escape/breakout/run";
import { crests, roster, world, type Crest, type Kind } from "../src/app/play/escape/breakout/world";

type Input = Partial<Parameters<Run["step"]>[0]>;
const step = (g: Run, a: Input = {}, n = 1) => {
  for (let i = 0; i < n; i++) g.step({ dir: 0, aim: 0, jump: false, jumpHeld: false, hit: false, cast: false, ...a } as never);
};
const keepers = Object.keys(keeperMoves) as Kind[];
const mobs = (Object.keys(roster) as Kind[]).filter((k) => !keepers.includes(k) && k !== "sphinx");
const homes: Partial<Record<Kind, string>> = { alpha: "alpha", bull: "pit", hanny: "duo", rhino: "duo", teach: "clash", venom: "cauldron", demon: "gates" };

/** Face one foe on open ground in its own room, with nobody else about. */
function duel(kind: Kind, flags: string[] = [], gap = 120) {
  const g = new Run();
  g.mark(...flags);
  const a = world.arenaById[homes[kind] ?? "alpha"];
  g.teleport(a.x + a.w / 2 - gap / 2, a.y + a.h);
  g.startArena(a);
  g.enemies = [];
  const e = makeFoe("test", kind, g.x + gap, g.y, a.id);
  e.awake = true;
  g.enemies = [e];
  g.invuln = 0;
  return { g, e };
}

test("every attack is announced for at least a fifth of a second and leaves an opening after it", () => {
  for (const kind of [...keepers, ...mobs])
    for (const [id, m] of Object.entries(movesOf(kind))) {
      assert.ok(m.wind >= 0.2, `${kind} ${id} winds up in ${m.wind}s`);
      assert.ok(m.rest >= 0.1 || m.then, `${kind} ${id} has no recovery`);
      if (!m.then && !["roar", "howl"].includes(m.clip)) assert.ok(m.rest >= 0.3, `${kind} ${id} recovers in ${m.rest}s`);
    }
});

test("a keeper keeps attacking while it is struck, and loses its footing only when earned", () => {
  const { g, e } = duel("alpha", [], 90);
  let moves = 0;
  let last = "";
  for (let i = 0; i < 60 * 12 && !e.broken; i++) {
    // Struck, he would steady it again. This is the same pressure from someone who is not
    g.hp = g.maxHP;
    g.invuln = 1;
    step(g, { hit: i % 6 < 2, dir: Math.abs(e.x - g.x) > 100 ? Math.sign(e.x - g.x) : 0 });
    if (moveOf(e) && e.act !== last) moves++;
    last = moveOf(e) ? e.act : "";
  }
  assert.ok(moves >= 2, "it must swing back while being mashed");
  assert.equal(e.broken, 1);
  assert.ok(steady(e) > bodies.alpha.poise, "the next stagger must cost more");
  const careless = duel("alpha", [], 90);
  careless.e.poise = 10;
  careless.g.damage();
  assert.equal(careless.e.poise, 5, "a blow landed steadies it");
});

test("standing and mashing loses to every keeper", () => {
  const kit = ["Dash", "Climb", "Stretch", "Dive", "Double", "arm1"];
  for (const kind of ["alpha", "bull", "venom", "demon"] as Kind[]) {
    const { g, e } = duel(kind, kind === "alpha" ? [] : kit);
    for (let i = 0; i < 60 * 60 && g.panel === "play" && e.hp > 0; i++)
      step(g, { hit: i % 6 < 2, dir: Math.abs(e.x - g.x) > 100 ? Math.sign(e.x - g.x) : 0 });
    assert.equal(g.panel, "dead", `${kind} was mashed to death`);
  }
});

test("a parry turns a blow aside, costs no health and opens the attacker up", () => {
  const { g, e } = duel("guard", [], 90);
  e.act = "thrust";
  e.beat = "wind";
  e.clock = 0;
  e.span = movesOf("guard").thrust.wind;
  while (e.beat === "wind") {
    const parry = (e.span - e.clock) * 60 <= 2;
    step(g, { parry });
  }
  step(g, {}, 14);
  assert.equal(g.hp, g.maxHP);
  assert.equal(e.act, "stun");
  assert.ok(g.haki > 0);
});

test("only the first part of a dash slips through a blow, except as light", () => {
  for (const crest of ["Rubber", "Light"] as Crest[]) {
    const g = new Run();
    g.mark("Dash", "Light");
    g.teleport(400, 560);
    g.enemies = [];
    g.crest = crest;
    step(g, { dir: 1, dash: true });
    const safe: boolean[] = [];
    while (g.dash) {
      safe.push(g.untouchable);
      step(g, { dir: 1 });
    }
    assert.ok(safe[0]);
    assert.equal(safe.at(-1), crest === "Light");
  }
});

test("a blow out of a dash carries its speed", () => {
  const g = new Run();
  g.mark("Dash");
  g.teleport(400, 560);
  g.enemies = [];
  step(g, { dir: 1, dash: true });
  step(g, { dir: 1 }, 4);
  step(g, { dir: 1, hit: true });
  assert.ok(g.lunge && g.vx > 500);
});

test("the fruit dive is a stomp from a hop and a landing from height, and never spammable", () => {
  const drop = (height: number) => {
    const { g, e } = duel("alpha", ["Dive"], 40);
    e.act = "idle";
    e.wait = 9;
    g.y -= height;
    g.onGround = false;
    g.invuln = 9;
    step(g, { cast: true, aim: 1 });
    step(g, {}, 40);
    return { g, hurt: e.max - e.hp };
  };
  const hop = drop(80);
  const fall = drop(320);
  assert.ok(hop.hurt > 0 && fall.hurt > hop.hurt * 2);
  const g = hop.g;
  g.teleport(g.x, g.y - 90);
  g.onGround = false;
  (g as unknown as { divedAt: number }).divedAt = g.time;
  step(g, { cast: true, aim: 1 });
  assert.ok(!g.dive);
});

test("a heal costs five Haki, gives two hearts, works in the air and breaks when struck", () => {
  const g = new Run();
  g.teleport(400, 560);
  g.enemies = [];
  g.hp = 2;
  g.haki = HEAL_COST;
  step(g, { heal: true }, Math.ceil(g.healTime * 60) + 2);
  assert.equal(g.hp, 4);
  assert.equal(g.haki, 0);
  g.haki = HEAL_COST;
  g.y -= 200;
  g.onGround = false;
  g.vy = 0;
  const from = g.y;
  step(g, { heal: true }, 20);
  // Everything stops: no fall and no drift, whatever he was doing
  assert.ok(g.focus > 0 && !g.onGround);
  assert.ok(Math.abs(g.y - from) < 1, `moved ${g.y - from}`);
  g.invuln = 0;
  g.damage(1);
  assert.equal(g.focus, 0);
  assert.equal(g.haki, HEAL_COST);
});

test("a heal in the air stops him dead, and letting go of it cannot be used to hover", () => {
  const g = new Run();
  g.teleport(400, 560);
  g.enemies = [];
  g.hp = 2;
  g.haki = HEAL_COST;
  Object.assign(g, { y: g.y - 200, onGround: false, vx: 500, vy: 700 });
  step(g, { heal: true, dir: 1 }, 2);
  const at = [g.x, g.y];
  step(g, { heal: true, dir: 1 }, 24);
  assert.deepEqual([g.x, g.y], at);
  // Let go before it is done, then try to hang there again for nothing
  step(g);
  let ticks = 0;
  for (; !g.onGround && ticks < 60; ticks++) step(g, { heal: ticks % 8 < 6 });
  assert.ok(ticks < 40, `hung about for ${ticks} ticks`);
});

test("nobody lives on a keeper's head: the third bounce is answered, and the answer can be left", () => {
  for (const kind of keepers)
    for (const leaves of [false, true]) {
      const { g, e } = duel(kind, ["Dash"], 1);
      Object.assign(g, { y: e.y - 260, onGround: false });
      let since = -1, struck = false, hops = 0;
      for (let i = 0; i < 60 * 12 && since < 62 && !struck; i++) {
        if (since < 0) {
          // Only the bouncing is on trial here
          Object.assign(g, { hp: 6, invuln: 0 });
          Object.assign(e, { hp: e.max, poise: 0, wait: 1 });
          if (moveOf(e) && e.act !== "swat") Object.assign(e, { act: "walk" });
        }
        const [hp, vy, off] = [g.hp, g.vy, e.x - g.x];
        const away = leaves && since > 15;
        step(g, away
          ? { dir: Math.sign(-off) || 1, dash: since === 16 || since === 45, jumpHeld: true }
          : { dir: Math.abs(off) > 10 ? Math.sign(off) : 0, aim: 1, jumpHeld: true, jump: g.onGround, hit: g.vy > 0 && i % 4 < 2 && g.y < e.y - 40 });
        if (since < 0 && vy > 0 && g.vy < -700) hops++;
        if (since >= 0 || e.act === "swat") since++;
        struck = since >= 0 && g.hp < hp;
      }
      assert.ok(since >= 0 && hops <= 3, `${kind} let him bounce ${hops} times`);
      assert.equal(struck, !leaves, `${kind}, ${leaves ? "leaving" : "staying"}`);
    }
});

test("a crowded keeper makes room, and stepping back in time costs nothing", () => {
  for (const [kind, answer] of [["alpha", "whirl"], ["hanny", "whirl"], ["venom", "shed"], ["demon", "shed"]] as [Kind, string][])
    for (const leaves of [false, true]) {
      // The dash is Blugori's to give, so his has to be left on foot
      const { g, e } = duel(kind, kind === "alpha" ? [] : ["Dash"], 90);
      let since = -1, struck = false, blows = 0;
      for (let i = 0; i < 60 * 12 && since < 80 && !struck; i++) {
        if (since < 0) {
          Object.assign(g, { hp: 6, invuln: 0 });
          Object.assign(e, { poise: 0, wait: 1 });
          if (moveOf(e) && e.act !== answer) Object.assign(e, { act: "walk" });
        }
        const [hp, foe, off] = [g.hp, e.hp, e.x - g.x];
        step(g, leaves && since > 15 ? { dir: Math.sign(-off), dash: since === 16 } : { hit: i % 6 < 2, dir: Math.abs(off) > 90 ? Math.sign(off) : 0 });
        if (since < 0 && e.hp < foe) blows++;
        if (since >= 0 || e.act === answer) since++;
        struck = since >= 0 && g.hp < hp;
      }
      assert.ok(since >= 0 && blows >= 4 && blows <= 9, `${kind} took ${blows} blows`);
      assert.equal(struck, !leaves, `${kind}, ${leaves ? "leaving" : "staying"}`);
    }
});

test("no ledge hangs in a keeper's room", () => {
  for (const id of new Set(Object.values(homes))) {
    const a = world.arenaById[id!];
    const up = world.platforms.filter((p) => p.x + p.w > a.x && p.x < a.x + a.w && p.y > a.y && p.y < a.y + a.h - 4);
    assert.equal(up.length, 0, `${id} has a ledge at ${up[0]?.x}, ${up[0]?.y}`);
  }
});

test("ice holds a guard on the third touch, and the next heavy blow shatters it", () => {
  const { g, e } = duel("axe", ["Ice"], 70);
  g.crest = "Ice";
  for (let i = 0; i < 3; i++) g.hit(e, 0.5, true);
  assert.ok(e.frozen > 1);
  const before = e.hp;
  g.face = 1;
  g.strikeNow(0, true);
  step(g, {}, 4);
  assert.ok(e.frozen === 0 && before - e.hp > g.power * 3);
});

test("no crest is the only right answer", () => {
  const worth = (Object.keys(crests) as Crest[]).map((name) => {
    const { g, e } = duel("alpha", [name], 80);
    g.crest = name;
    e.hp = e.max = 1e6;
    for (let i = 0; i < 600; i++) {
      Object.assign(e, { act: "stagger", beat: "wind", clock: 0, span: 9, poise: 0, x: g.x + 80 });
      g.face = 1;
      step(g, { hit: i % 6 < 2 });
    }
    return [name, (1e6 - e.hp) / 10] as const;
  });
  const rates = worth.map(([, d]) => d);
  assert.ok(Math.max(...rates) < Math.min(...rates) * 1.7, worth.map(([n, d]) => `${n} ${d.toFixed(1)}`).join(", "));
});

test("keepers who refuse to fall do so a set number of times, then stay down", () => {
  for (const [kind, times] of [["bull", 1], ["hanny", 2]] as const) {
    const { g, e } = duel(kind);
    let rises = 0;
    for (let i = 0; i < 60 * 20 && e.hp > -1e5; i++) {
      g.hp = g.maxHP;
      g.invuln = 9;
      if (e.act !== "down" && e.act !== "rise" && e.act !== "dying" && e.hp > 0 && i % 20 === 0) e.hp = 0;
      const was = e.act;
      step(g);
      if (was !== "down" && e.act === "down") rises++;
    }
    assert.equal(rises, times, kind);
    assert.ok(!g.enemies.includes(e));
  }
});

test("poison never covers the floor", () => {
  const { g } = duel("venom");
  for (let i = 0; i < 20; i++)
    g.shoot({ kind: "pool", x: g.x + i * 60, y: g.y - 6, dx: 0, dy: 0, r: 50, color: "#a951e8", life: 3, parry: false, element: true });
  g.invuln = 99;
  step(g, {}, 40);
  assert.ok(g.bolts.filter((b) => b.kind === "pool").length <= 6);
});

test("a stagger ends whatever the keeper was doing, venom included", () => {
  const { g, e } = duel("venom", [], 300);
  e.act = "hydra";
  e.beat = "live";
  e.heads.push({} as never);
  stagger(e, g, 1);
  assert.equal(e.heads.length, 0);
  assert.equal(moveOf(e), undefined);
});

test("finding every upgrade helps against the last keeper but does not end the fight early", () => {
  const all = ["Dash", "Climb", "Stretch", "Dive", "Double", ...world.items.filter((i) => i.type === "stat").map((i) => i.id), "armBypass"];
  const wins = Array.from({ length: 6 }, () => {
    const g = new Run();
    g.mark(...all);
    const a = world.arenaById.gates;
    g.teleport(a.x + a.w / 2 - 60, a.y + a.h);
    g.startArena(a);
    g.enemies = [];
    const e = g.enter("demon", g.x + 120, g.y, a.id);
    g.hp = g.maxHP;
    g.invuln = 0;
    for (let i = 0; i < 60 * 60 && g.panel === "play" && e.hp > 0; i++)
      step(g, { hit: i % 6 < 2, dir: Math.abs(e.x - g.x) > 100 ? Math.sign(e.x - g.x) : 0 });
    return e.hp <= 0;
  }).filter(Boolean).length;
  assert.ok(wins <= 2, `mashing won ${wins} of 6`);
});

test("a common foe with one trick in range never forgets how to use it", () => {
  for (const kind of ["guard", "wolf", "white", "axe"] as Kind[]) {
    const { g, e } = duel(kind, [], 60);
    let blows = 0;
    let was = "";
    for (let i = 0; i < 60 * 14; i++) {
      g.hp = g.maxHP;
      step(g);
      const now = moveOf(e) ? `${e.act}${e.beat}` : "";
      if (now.endsWith("live") && now !== was) blows++;
      was = now;
    }
    assert.ok(blows >= 5, `${kind} struck ${blows} times in 14 s`);
  }
});

test("a keeper braces against techniques", () => {
  const { g, e } = duel("bull");
  e.act = "walk";
  g.hit(e, 10, true);
  const blow = e.max - e.hp;
  const shaken = e.poise;
  g.hit(e, 10, false, 1, true);
  assert.ok(e.max - e.hp - blow < blow * 0.85);
  assert.ok(e.poise - shaken < shaken * 0.5);
});

test("the lift carries everybody up with it, so a slow fight can always be finished", () => {
  const g = new Run();
  g.mark("Key", "Dash", "Lift");
  g.teleport(8450, 9236);
  g.startArena(world.arenaById.lift);
  const wave = g.wave;
  for (let i = 0; i < 60 * 60; i++) {
    g.hp = g.maxHP;
    step(g);
    for (const e of g.enemies) if (e.arenaId) assert.ok(Math.abs(e.y - g.liftY) < 420, `a ${e.kind} is ${Math.round(e.y - g.liftY)} px from the deck`);
  }
  assert.equal(g.wave, wave);
  for (const e of g.enemies) if (e.arenaId) g.hit(e, 999);
  step(g, {}, 60 * 4);
  assert.equal(g.wave, wave + 1);
});

test("a wolf can reach a hero hiding on a ledge", () => {
  const { g, e } = duel("wolf", [], 160);
  const perch = g.y - 135;
  g.platforms.push({ x: g.x - 60, y: perch, w: 120, h: 20, kind: "ledge" } as never);
  g.y = perch;
  let top = e.y;
  for (let i = 0; i < 60 * 8; i++) {
    g.hp = g.maxHP;
    step(g);
    top = Math.min(top, e.y);
  }
  assert.ok(top < perch + 40, `it only rose to ${Math.round(perch - top)} px of the ledge`);
});

test("hiding on a ledge draws a thrown weapon, and staying put gets you hit", () => {
  for (const kind of ["guard", "shield", "axe"] as Kind[]) {
    const { g, e } = duel(kind, [], 160);
    const perch = g.y - 135;
    g.platforms.push({ x: g.x - 60, y: perch, w: 120, h: 20, kind: "ledge" } as never);
    g.y = perch;
    let thrown = 0;
    let was = "";
    const hp = g.hp;
    for (let i = 0; i < 60 * 12 && g.hp === hp; i++) {
      step(g);
      if (e.act === "hurl" && was !== "hurl") thrown++;
      was = e.act;
    }
    assert.ok(thrown > 0 && g.hp < hp, `${kind} threw ${thrown} times, hp ${g.hp}`);
  }
});

test("the ending waits for a hero who wins in mid-air", () => {
  const g = new Run();
  g.mark("Key", "Dash", "Soar");
  const a = world.arenaById.gates;
  g.teleport(8500, a.y + a.h);
  if (!g.activeArena) g.startArena(a);
  for (const e of g.enemies) if (e.arenaId === "gates") e.hp = e.max = 0;
  g.enemies = g.enemies.filter((e) => e.arenaId !== "gates");
  step(g, { jump: true, jumpHeld: true });
  step(g, { jumpHeld: true }, 6);
  assert.ok(!g.onGround && !g.ending);
  for (let i = 0; i < 120 && !g.ending; i++) step(g);
  assert.ok(g.ending > 0 && g.onGround);
});

test("a keeper gets used to the same technique, and forgets again after a rest", () => {
  const { g, e } = duel("alpha", [], 90);
  e.hp = e.max = 1e6;
  e.act = "walk";
  const blow = () => {
    g.castNo++;
    const before = e.hp;
    g.hit(e, 10, false, 1, true);
    return before - e.hp;
  };
  const fresh = blow(), second = blow(), third = blow();
  assert.ok(second < fresh && third < second, `${fresh} ${second} ${third}`);
  g.time += 6;
  assert.equal(blow(), fresh);
});

test("healing in a keeper's face draws a blow you can see coming, and standing off does not", () => {
  for (const kind of ["alpha", "bull", "hanny", "venom", "demon"] as Kind[])
    for (const [gap, answered] of [[100, true], [300, false]] as const) {
      const { g, e } = duel(kind, [], gap);
      e.act = kind === "alpha" ? "chop" : kind === "bull" ? "homer" : kind === "hanny" ? "cleave" : "stab";
      e.beat = "rest";
      e.clock = 0;
      e.span = 2;
      g.hp = 2;
      g.haki = g.maxHaki;
      const was = e.act;
      let notice = 0, hurt = false;
      for (let i = 0; i < 45 && !hurt; i++) {
        const hp = g.hp;
        step(g, { heal: true });
        if ((e.beat as string) === "wind") notice++;
        hurt = g.hp < hp;
      }
      assert.equal(e.beat !== "rest" || e.act !== was || hurt, answered, `${kind} at ${gap}`);
      if (answered) assert.ok(notice >= 18, `${kind} gave ${notice} ticks`);
    }
});

test("a blow cannot be healed through: the breath after it is too short to eat in", () => {
  const { g } = duel("alpha", ["Ivankov"]);
  g.enemies = [];
  g.haki = g.maxHaki;
  g.damage();
  const hp = g.hp;
  while (g.invuln > 0) step(g, { heal: true });
  assert.equal(g.hp, hp, "healed inside the grace of the blow");
  step(g, { heal: true }, 40);
  assert.equal(g.hp, Math.min(g.maxHP, hp + 2));
});

// Measured over 240 fights each: the bull falls to this about one time in four, the others almost never.
// Every fight has its own fixed dice, so the count only moves when the fight does.
test("mashing and healing by turns does not carry a fight", () => {
  const kit = ["Dash", "Climb", "Stretch", "Dive", "Double", "arm1"];
  const dice = Math.random;
  let roll = 0;
  Math.random = () => ((roll = (Math.imul(roll, 1664525) + 1013904223) >>> 0) / 4294967296);
  try {
    for (const [kind, most, fights] of [["alpha", 2, 20], ["bull", 13, 40], ["hanny", 2, 20], ["venom", 2, 20], ["demon", 2, 20]] as [Kind, number, number][]) {
      let won = 0;
      for (let n = 0; n < fights; n++) {
        roll = n * 7919 + 3;
        const { g, e } = duel(kind, kind === "alpha" ? [] : kit);
        for (let i = 0; i < 60 * 90 && g.panel === "play" && e.hp > 0; i++) {
          const heal = g.hp < g.maxHP - 1.5 && g.haki >= HEAL_COST;
          step(g, heal ? { heal } : { hit: i % 6 < 2, dir: Math.abs(e.x - g.x) > 100 ? Math.sign(e.x - g.x) : 0 });
        }
        if (e.hp <= 0) won++;
      }
      if (process.env.RUNS) console.log(kind, won, "of", fights);
      assert.ok(won <= most, `${kind} fell to it ${won} times in ${fights}`);
    }
  } finally {
    Math.random = dice;
  }
});

test("no keeper is ever out of ideas, above it or beside it, near or far", () => {
  for (const kind of keepers)
    for (const phase of [1, 2])
      for (const up of [0, 130])
        for (let gap = 0; gap <= 600; gap += 40) {
          const { g, e } = duel(kind, [], Math.max(1, gap));
          e.phase = phase;
          g.y = e.y - up;
          const open = Object.values(movesOf(kind)).filter((m) => {
            const [a, b] = m.near ?? [0, 9999];
            return (m.from ?? 1) <= phase && gap >= a && gap <= b && (typeof m.weight === "function" ? m.weight(e, g) : (m.weight ?? 1)) > 0;
          });
          assert.ok(open.length >= 1, `${kind} phase ${phase} has nothing at ${gap}px, ${up}px up`);
        }
});

test("a pull slam draws in a grounded target once, but can be jumped or dashed", () => {
  for (const response of ["wait", "jump", "dash", "far"] as const) {
    const { g, e } = duel("teach", ["Dash", "Flame"], response === "far" ? 470 : 330);
    const start = g.x;
    g.grace = 0;
    useMove(e, g, "pullSlam");
    step(g, {}, 16);
    assert.equal(g.x, start, "time to read the windup");
    step(g, {}, 30);
    assert.equal(g.hp, g.maxHP, "the pull itself is harmless");
    if (response === "far") assert.equal(g.x, start);
    else assert.ok(g.x > start + 130, "drawn toward the strike");
    if (response === "jump") step(g, { jump: true, jumpHeld: true });
    if (response === "dash") step(g, { dash: true, dir: -1 });
    step(g, { jumpHeld: response === "jump" }, 38);
    assert.equal(e.beat, "rest");
    assert.equal(g.hp, g.maxHP - (response === "wait" ? 1 : 0), response);
  }
});

test("Blackbeard locks the Black Hole warning to the floor and leaves room to escape", () => {
  const { g, e } = duel("teach", ["Flame", "Dash"], 300);
  g.grace = 0;
  e.hp = e.max / 2;
  step(g);
  assert.equal(e.phase, 2);
  assert.equal(e.act, "roar");
  useMove(e, g, "blackHole");
  const target = g.x;
  step(g, { dir: 1 }, 30);
  step(g, {}, 30);
  const hole = g.bolts.find(b => b.kind === "vortex");
  assert.ok(hole && !hole.friendly && !hole.parry);
  assert.equal(hole.x, target);
  assert.ok(Math.abs(g.x - target) > hole.r);
  assert.equal(g.hp, g.maxHP);
});

test("Blackbeard releases darkness and three pieces of wreckage from his palm on either side", () => {
  for (const face of [-1, 1]) for (const act of ["darkShot", "liberation"]) {
    const { g, e } = duel("teach", ["Flame"], 330);
    if (face > 0) [e.x, g.x] = [g.x, e.x];
    e.phase = 2;
    g.grace = 0;
    useMove(e, g, act);
    const reel = reels.teach!, clip = act === "darkShot" ? "cast" : "liberation";
    const frames = reel.clips[clip]!.live!;
    const seen = new Set();
    for (let i = 0; i < 95; i++) {
      step(g);
      for (const b of g.bolts) {
        if (b.owner !== e || seen.has(b)) continue;
        seen.add(b);
        assert.equal(e.beat, "live");
        assert.equal(b.part, "hand");
        assert.equal(b.kind, act === "darkShot" ? "shade" : "wreckage");
        assert.equal(Math.sign(b.dx), face);
        const [, , , , , , x, y] = reel.cels[frames[Math.floor(e.clock / e.span * frames.length)]];
        assert.ok(Math.abs(b.x - b.dx * b.age - (e.x + face * x)) < 0.01);
        assert.ok(Math.abs(b.y - b.dy * b.age - (e.y + y)) < 0.01);
      }
    }
    assert.equal(seen.size, act === "darkShot" ? 1 : 3);
    assert.equal(g.hp, g.maxHP - 1);
  }
});

test("missing a charge into the wall knocks Blackbeard down before he gets back up", () => {
  const { g, e } = duel("teach", ["Flame"], 280);
  g.invuln = 5;
  g.x = world.arenaById.clash.x + 40;
  e.x = g.x + 250;
  useMove(e, g, "rush");
  step(g, {}, 68);
  assert.equal(e.act, "down");
  step(g, {}, 63);
  assert.equal(e.act, "rise");
  step(g, {}, 54);
  assert.equal(e.act, "walk");
});
