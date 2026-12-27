// Run with: npx tsx --test tests/king.test.ts
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { PLACES } from "../src/app/play/king/places";
import { landDistance } from "../src/app/play/king/sim/land";
import { ARENA, GATES, ISLES, ROCKS, START } from "../src/app/play/king/sim/map";
import { IDLE, Sea, STEP, type Controls } from "../src/app/play/king/sim/sea";
import { BOSSES, CREW, ENCOUNTERS, LOOT, REFITS, type RelicId } from "../src/app/play/king/sim/story";
import { DASH, GUARD } from "../src/app/play/king/sim/tuning";
import { loadVoyage } from "../src/app/play/king/store";
import { Bot, duel, route, SKILLS, voyage } from "./king-bot";

const run = (sea: Sea, seconds: number, c: Partial<Controls> = {}) => {
  for (let t = 0; t < seconds; t += STEP) sea.step({ ...IDLE, ...c });
};
/** Calm water, no fights, for testing one rule at a time. */
function calm() {
  const sea = new Sea("calm");
  for (const e of ENCOUNTERS) sea.cleared.add(e.id);
  return sea;
}
const shotAt = (sea: Sea, kind: "gold" | "red", gap: number) => {
  const foe = sea.spawn("brig", { x: sea.hero.x + 30, y: sea.hero.y });
  foe.mind.wait = 99;
  sea.shoot(foe, { x: sea.hero.x + gap, y: sea.hero.y }, Math.PI, kind, 20);
  return foe;
};

test("each character has a distinct portrait and a full character board", () => {
  const keepers = ISLES.flatMap(({ id }) => PLACES[id].keeper ?? []);
  const cast = [...Object.values(CREW), ...keepers, ...Object.values(BOSSES)];
  assert.equal(cast.length, 13);
  assert.equal(new Set(cast.map(({ portrait }) => portrait)).size, cast.length);
  for (const { portrait, name } of cast) {
    assert.ok(existsSync(`public/arcade/king/${portrait}.webp`), name + " portrait");
    assert.ok(existsSync(`public/arcade/king/boards/${portrait}.webp`), name + " board");
  }
  assert.ok(existsSync("public/arcade/king/reynard-duel.webp"));
});
test("recruit dialogue uses the right faces and voyages still save by role", () => {
  const sea = new Sea("crew");
  const roles = ["gunner", "doctor", "shipwright", "musician"] as const;
  for (const role of roles) sea.recruit(role);
  assert.deepEqual(sea.captions.map(({ who, portrait }) => [who, portrait]), [
    ["Usopp’s letter", "usopp"], ["Usopp", "usopp"], ["Tony Tony Chopper", "chopper"],
    ["Franky", "franky"], ["Brook", "brook"],
  ]);
  const restored = new Sea(sea.seed, sea.difficulty, sea.save());
  assert.deepEqual(restored.crew, roles);
  assert.equal(restored.captions.length, 0);
});
test("the same seed and inputs give the same voyage", () => {
  const play = () => {
    const sea = new Sea("twin");
    const bot = new Bot(SKILLS.regular, "twin");
    for (let i = 0; i < 60 * 60; i++) {
      sea.step(bot.controls(sea));
      sea.events.length = 0;
    }
    return [sea.hero, sea.foes.map((f) => [f.kind, f.x, f.y, f.hp]), sea.coins, sea.bounty, sea.hitsTaken];
  };
  assert.deepEqual(play(), play());
});
test("a shot hurts a ship that sits still, and only once", () => {
  const sea = calm();
  shotAt(sea, "red", 12);
  shotAt(sea, "red", 13);
  run(sea, 1);
  assert.equal(sea.hitsTaken, 1);
});
test("a dash through a shot is safe and a late one is perfect", () => {
  const sea = calm();
  shotAt(sea, "red", 9);
  run(sea, 0.2);
  sea.step({ ...IDLE, y: 1, dash: true });
  run(sea, DASH.time);
  assert.equal(sea.hitsTaken, 0);
  assert.equal(sea.perfects, 1);
});
test("Haki answers gold and never red", () => {
  for (const kind of ["gold", "red"] as const) {
    const sea = calm();
    shotAt(sea, kind, 6);
    for (let i = 0; i < 120 && !sea.shots.some((s) => s.x - sea.hero.x < 4.6); i++) sea.step(IDLE);
    sea.step({ ...IDLE, guard: true });
    run(sea, GUARD.window + 0.3);
    assert.equal(sea.parries > 0, kind === "gold");
    assert.equal(sea.hitsTaken, kind === "gold" ? 0 : 1);
  }
});
test("holding still in Haki cannot be spammed", () => {
  const sea = calm();
  let up = 0;
  for (let i = 0; i < 600; i++) {
    sea.step({ ...IDLE, guard: true });
    if (sea.hero.guard > 0) up++;
  }
  assert.ok(up / 600 < 0.35, `up ${up / 6}% of the time`);
});
test("a gate stays shut until its fortress falls", () => {
  const forts = ["shells", "enies"] as const;
  for (const i of [0, 1] as const) {
    const g = GATES[i];
    const sea = calm();
    for (const f of forts.slice(0, i)) sea.captured.add(f);
    sea.refresh();
    const x = g.a.x;
    const y = (g.a.y + g.b.y) / 2;
    const reset = () => Object.assign(sea.hero, { x: x - 20, y, px: x - 20, py: y, a: 0, vx: 0, vy: 0, hp: 6 });
    reset();
    for (let i = 0; i < 300; i++) sea.step({ ...IDLE, x: 1, dash: i % 70 === 0 });
    assert.ok(sea.hero.x < x, "slipped through gate " + g.id);
    sea.captured.add(forts[i]);
    sea.refresh();
    reset();
    run(sea, 4, { x: 1 });
    assert.ok(sea.hero.x > x, "blocked by open gate " + g.id);
  }
});
test("every isle and every fight can be reached by ship", () => {
  const sea = new Sea("map");
  sea.gates = [true, true, true];
  const places = [
    ...ISLES.filter((i) => i.kind !== "crown").map((i) => ({ id: i.id, x: i.x, y: i.y, near: i.scale * 9 + 14 })),
    ...ENCOUNTERS.map((e) => ({ id: e.id, x: e.x, y: e.y, near: e.r })),
    { id: "arena", x: ARENA.x, y: ARENA.y, near: 30 },
  ];
  for (const p of places) {
    let at = { x: START.x, y: START.y };
    // The route stops at the shore, so aim for open water next to the place.
    const goal = sea.openWater(p, Math.min(p.near, 30) * 0.9, 5);
    let steps = 0;
    while (Math.hypot(at.x - goal.x, at.y - goal.y) > 16 && steps++ < 260) at = route(sea, at, goal);
    assert.ok(steps < 260, "cannot sail to " + p.id);
  }
});
test("nothing but the crown lies under land", () => {
  for (const e of ENCOUNTERS) assert.ok(landDistance(e.x, e.y) > 0, e.id);
  assert.ok(landDistance(START.x, START.y) > 5);
});
test("a saved voyage continues with everything it had", () => {
  const sea = calm();
  sea.coins = 77;
  sea.captured.add("shells");
  sea.recruit("gunner");
  sea.fruits.push("flame");
  sea.relics.push("nova" as RelicId);
  sea.refits.guns = 2;
  const next = new Sea(sea.seed, sea.difficulty, JSON.parse(JSON.stringify(sea.save())));
  assert.deepEqual(next.save(), sea.save());
  assert.equal(next.gates[0], true);
  assert.equal(next.hero.hp, next.hero.maxHp);
});
test("Thousand Sunny stays selected after sinking and reloading, with the same handling as Merry", () => {
  const sunny = new Sea("ships", "supernova", null, "sunny");
  const merry = new Sea("ships");
  const bot = new Bot(SKILLS.regular, "ships");
  for (let i = 0; i < 180; i++) {
    const input = bot.controls(sunny);
    sunny.step(input);
    merry.step(input);
  }
  assert.deepEqual(sunny.hero, { ...merry.hero, ship: "sunny" });
  sunny.hurt(99, { x: 0, y: 0 });
  assert.equal(sunny.phase, "sunk");
  sunny.retry();
  const save = JSON.parse(JSON.stringify(sunny.save()));
  assert.equal(save.ship, "sunny");
  assert.equal(new Sea(save.seed, save.difficulty, save).hero.ship, "sunny");
  delete save.ship;
  assert.equal(new Sea(save.seed, save.difficulty, save).hero.ship, "merry");
});
test("retired ships keep all voyage progress on Going Merry in both save slots", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const save = { ...new Sea("old-voyage").save(), coins: 42, sunk: 8, ship: "merry" };
  const daily = "2026-12-27";
  const slots = new Map<string, string>();
  try {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (key: string) => slots.get(key) } });
    for (const ship of ["heron", "night", "sunny", "merry", "unknown"]) {
      for (const date of ["", daily]) {
        slots.set(date ? "king:daily" : "king:voyage", JSON.stringify({ version: 1, daily: date, save: { ...save, ship } }));
        const expected = ship === "sunny" ? { ...save, ship } : save;
        assert.deepEqual(loadVoyage(date), ship === "unknown" ? null : expected);
      }
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
test("losing costs gold but never progress", () => {
  const sea = calm();
  sea.coins = 100;
  sea.captured.add("shells");
  sea.hurt(99, { x: 0, y: 0 });
  assert.equal(sea.phase, "sunk");
  sea.retry();
  assert.equal(sea.phase, "sail");
  assert.equal(sea.coins, 80);
  assert.ok(sea.captured.has("shells"));
});
test("a whole voyage can be won without skipping a fortress", () => {
  const sea = new Sea("whole");
  const r = voyage(sea, new Bot(SKILLS.expert, "whole"), 60 * 40);
  assert.ok(r.won, r.stuck);
  assert.deepEqual([...sea.captured], ["shells", "enies", "marineford"]);
  assert.equal(sea.crew.length, 4);
});
test("skill decides boss fights", () => {
  const score = (skill: keyof typeof SKILLS) => {
    let hits = 0;
    let won = 0;
    for (const b of ["axehand", "gatekeeper", "admiral", "reynard"]) for (let i = 0; i < 2; i++) {
      const r = duel(b, SKILLS[skill], "t" + i);
      hits += r.hits;
      won += Number(r.won);
    }
    return { hits, won };
  };
  const careless = score("careless");
  const expert = score("expert");
  // Captains should beat even good players now and then, and those who never dodge nearly always
  assert.ok(expert.won >= 6, `expert won ${expert.won} of 8`);
  assert.ok(careless.won <= 2, `careless won ${careless.won} of 8`);
  assert.ok(careless.hits > expert.hits);
});

const later = (captured: string[], extra: object = {}) =>
  new Sea("later", "supernova", { ...new Sea("later").save(), captured, relics: ["nova", "edge", "second"].slice(0, captured.length), ...extra } as never);
test("a relic missed by closing the game is offered again", () => {
  const sea = later(["shells"], { relics: [] });
  for (let i = 0; i < 120 && sea.phase === "sail"; i++) sea.step(IDLE);
  assert.equal(sea.phase, "relic");
});
test("nothing pushes the ship through a shut gate", () => {
  const sea = new Sea("gate");
  // Already shoved past the middle of the chain
  Object.assign(sea.hero, { x: 419.5, y: 312, px: 419.5, py: 312 });
  sea.step(IDLE);
  assert.ok(sea.hero.x < 418, "back in East Blue, not in Paradise: " + sea.hero.x);
});
test("past the last gate the way leads to the arena, not back to the gate", () => {
  const sea = later(["shells", "enies", "marineford"], { visited: ISLES.map((i) => i.id) });
  Object.assign(sea.hero, { x: 1040, y: 250 });
  assert.deepEqual(sea.goal.at, { x: 1082, y: 221 });
  Object.assign(sea.hero, { x: 1088, y: 212 });
  assert.equal(sea.goal.at, ARENA);
});
test("shots in the air cannot hurt once the captain is beaten", () => {
  const sea = later(["shells", "enies", "marineford"]);
  sea.cleared.add("crown");
  sea.callBoss("reynard", { x: ARENA.x, y: ARENA.y });
  Object.assign(sea.hero, { x: ARENA.x - 20, y: ARENA.y });
  sea.phase = "sail";
  const boss = sea.boss!;
  for (let i = 0; i < 20; i++) sea.shoot(boss, sea.hero, 0, "red", 4);
  const hp = sea.hero.hp;
  sea.damage(boss as never, 1e6, 0);
  for (let i = 0; i < 300; i++) sea.step(IDLE);
  assert.equal(sea.hero.hp, hp);
  assert.equal(sea.phase, "won");
});
test("a rush hurts inside its painted lane and nowhere else", () => {
  const struck = (off: number) => {
    const sea = calm();
    const foe = sea.spawn("rammer", { x: sea.hero.x + 24, y: sea.hero.y + off });
    foe.mind.wait = 99;
    foe.mind.charge = { a: Math.PI, width: 5.4, speed: 60, time: 0.7, damage: 2, gold: false, done: () => {} };
    run(sea, 0.8);
    return sea.hitsTaken > 0;
  };
  assert.ok(struck(0) && struck(2.5) && struck(-2.5));
  assert.ok(!struck(4.5) && !struck(-4.5));
});
test("a port sailed past does not hold the goal for ever", () => {
  const sea = later(["shells"], { visited: ["dawn"] });
  assert.match(sea.goal.text, /Twin Cape/);
  assert.match(later(["shells", "enies"], { visited: ["dawn"] }).goal.text, /New World/);
});
test("a frozen rammer forgets its rush", () => {
  const sea = calm();
  const foe = sea.spawn("rammer", { x: sea.hero.x + 14, y: sea.hero.y });
  foe.mind.charge = { a: Math.PI, width: 5.4, speed: 60, time: 0.7, damage: 2, gold: false, done: () => {} };
  sea.fruits.push("frost");
  sea.fruit = "frost";
  sea.will = 100;
  sea.step({ ...IDLE, fruit: true });
  assert.ok(foe.frozen > 0);
  assert.equal(foe.mind.charge, null);
});
test("no captain can be left invincible by an interruption", () => {
  const sea = later(["shells", "enies"]);
  sea.callBoss("admiral", { x: 1000, y: 420 });
  sea.phase = "sail";
  const boss = sea.boss! as ReturnType<typeof sea.spawn>;
  Object.assign(sea.hero, { x: 975, y: 440 });
  boss.hp = boss.maxHp * 0.5;
  for (let t = 0; t < 12; t += STEP) {
    sea.hero.safe = 1;
    if (Math.floor(t * 5) !== Math.floor((t - STEP) * 5)) sea.stagger(boss, 0.1);
    sea.step(IDLE);
  }
  for (let t = 0; t < 8; t += STEP) { sea.hero.safe = 1; sea.step(IDLE); }
  assert.ok(boss.mind.armour > 0);
});
test("a rush hurts nobody beyond the end of its lane", () => {
  const sea = calm();
  const h = sea.hero;
  const foe = sea.spawn("rammer", { x: h.x - 20, y: h.y });
  let hit = false;
  type Lane = { x: number; y: number; a: number; length: number; width: number };
  let lane: Lane | null = null;
  for (let t = 0; t < 14; t += STEP) {
    const mark = sea.hazards.find((z) => z.owner === foe && z.mark.shape === "lane")?.mark as Lane | undefined;
    if (mark) lane = { ...mark };
    // Sit just past the end of the paint, dead ahead
    if (lane) {
      const d = lane.length + lane.width / 2 + 2.5;
      Object.assign(h, { x: lane.x + Math.cos(lane.a) * d, y: lane.y + Math.sin(lane.a) * d, vx: 0, vy: 0, hp: h.maxHp, safe: 0 });
    }
    const before = sea.hitsTaken;
    sea.step(IDLE);
    if (foe.mind.charge && sea.hitsTaken > before) hit = true;
  }
  assert.ok(lane, "the rammer rushed");
  assert.ok(!hit);
});
test("no reef has a gap that looks open but is not, and no chest lies on land", () => {
  const solid = ROCKS.filter((r) => r.kind !== "cliff");
  for (const [i, a] of solid.entries()) for (const b of solid.slice(i + 1)) {
    const gap = Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
    if (gap < 1.5 || gap > 5) continue;
    const mid = (a.r + gap / 2) / (gap + a.r + b.r);
    const x = a.x + (b.x - a.x) * mid;
    const y = a.y + (b.y - a.y) * mid;
    assert.ok(landDistance(x, y) < 0.5, `gap at ${Math.round(x)},${Math.round(y)}`);
  }
  for (const c of LOOT) assert.ok(landDistance(c.x, c.y) > 5, c.id);
});
test("the road goes by the gunner, until Shells Town falls without one", () => {
  assert.match(later([], { visited: ["dawn", "baratie"] }).goal.text, /gunner/);
  assert.match(later([], { visited: ["dawn", "baratie"], freed: ["syrup"] }).goal.text, /Shells/);
  assert.match(later(["shells"], { visited: ["dawn", "baratie"] }).goal.text, /Twin Cape/);
});
test("gold can be spent on the ship after sinking", () => {
  const sea = later(["shells"], { coins: 60 });
  sea.phase = "sunk";
  assert.ok(sea.buy("guns"));
  sea.retry();
  assert.equal(sea.refits.guns, 1);
  assert.equal(sea.coins, Math.floor((60 - REFITS.guns.cost[0]) * 0.8));
  assert.ok(!sea.buy("guns"), "not at sea");
});
test("Reynard stays at the last mark he was beaten to, and the ship never changes", () => {
  const sea = later(["shells", "enies", "marineford"], { ship: "sunny" });
  sea.callBoss("reynard", { x: ARENA.x, y: ARENA.y });
  sea.phase = "sail";
  const boss = sea.boss! as ReturnType<typeof sea.spawn>;
  sea.damage(boss, boss.maxHp * 0.55, 0);
  sea.phase = "sunk";
  sea.retry();
  assert.equal(sea.boss!.hp, sea.boss!.maxHp * 0.5);
  assert.equal(sea.boss!.phase, 2);
  const again = new Sea("x", "supernova", sea.save());
  assert.equal(again.mark, 0.5);
  assert.equal(again.hero.ship, "sunny");
});
