import assert from "node:assert/strict";
import test from "node:test";
import { bodies, moveOf, movesOf, setAct } from "../src/app/play/escape/breakout/foes";
import { Run } from "../src/app/play/escape/breakout/run";
import { flies, isKeeper, isTide, roster, world, type Kind } from "../src/app/play/escape/breakout/world";

const idle = { dir: 0, aim: 0, jump: false, hit: false, cast: false };
const tide = (Object.keys(roster) as Kind[]).filter(isTide);

function stage(kind: Kind, far = 150) {
  const g = new Run();
  g.mark("clear:alpha");
  g.teleport(5500, 1520);
  g.enemies = [];
  g.invuln = 0;
  const e = g.makeFoe("t", kind, 5500 + far, flies(kind) ? 1400 : 1520);
  Object.assign(e, { awake: true, face: -1, lo: 5260, hi: 6050 });
  g.enemies = [e];
  return { g, e };
}

test("every blow from the Undertow can be seen coming and leaves an opening", () => {
  assert.equal(tide.length, 5);
  for (const kind of tide)
    for (const [id, m] of Object.entries(movesOf(kind))) {
      assert.ok(m.wind >= 0.34, `${kind} ${id} winds up in ${m.wind}s`);
      assert.ok(m.rest >= 0.34, `${kind} ${id} rests ${m.rest}s`);
      if (!m.parry && m.boxes) assert.ok(m.wind >= 0.65 || kind === "tally", `${kind} ${id} cannot be parried, so it must be slow`);
    }
});

test("a haste-driven foe still gives 0.3 real seconds of warning", () => {
  const { g, e } = stage("wolf", 60);
  e.haste = 9;
  setAct(e, "bite", movesOf("wolf").bite.wind);
  let ticks = 0;
  while (e.beat === "wind" && ticks < 60) {
    g.invuln = 1;
    g.step(idle);
    ticks++;
  }
  assert.ok(ticks >= 17, `${ticks} ticks of warning`);
});

test("the Siltmaw stops under you before it comes up, so walking away beats it", () => {
  const { g, e } = stage("silt", 200);
  setAct(e, "erupt", movesOf("silt").erupt.wind);
  let at = 0;
  for (let i = 0; i < 90 && !(moveOf(e) && e.beat === "live"); i++) {
    g.step({ ...idle, dir: e.clock / e.span > 0.5 ? -1 : 0 });
    at = e.x;
  }
  const hp = g.hp;
  for (let i = 0; i < 20; i++) g.step({ ...idle, dir: -1 });
  assert.ok(Math.abs(g.x - at) > 60);
  assert.equal(g.hp, hp);
});

test("a ringing Tollback turns blades aside", () => {
  const { g, e } = stage("toll", 60);
  setAct(e, "peal", movesOf("toll").peal.wind);
  const hp = e.hp;
  g.face = 1;
  g.step({ ...idle, hit: true });
  for (let i = 0; i < 12; i++) g.step(idle);
  assert.equal(e.act, "peal");
  assert.equal(e.hp, hp, "the shell turns a blow from the front");
  // Spent, it is open again
  setAct(e, "peal", 0.9, "rest");
  for (let i = 0; i < 30; i++) g.step({ ...idle, hit: i === 20 });
  for (let i = 0; i < 12; i++) g.step(idle);
  assert.ok(e.hp < hp, "a blow while it recovers lands");
});

test("the Tallyman waits in the Forgotten Wing, changes once, and stays down", () => {
  const wing = world.arenaById.forgotten;
  assert.deepEqual(wing.waves.at(-1), ["tally"]);
  assert.ok(isKeeper("tally") && bodies.tally.poise > 0);
  const { g, e } = stage("tally", 300);
  e.hp = e.max * 0.5;
  for (let i = 0; i < 10; i++) g.step(idle);
  assert.equal(e.phase, 2);
  e.hp = 0;
  for (let i = 0; i < 400; i++) g.step(idle);
  assert.ok(!g.enemies.some((o) => o.kind === "tally" && o.hp > 0));
});
