import { test } from "node:test";
import { strict as assert } from "node:assert";
import { roster, trialKeys } from "../src/app/play/davy/bouts/roster";
import { defaults, readSettings } from "../src/app/play/davy/core/settings";
import { Cup, CHAMPION, LEGS, Streak, blankLog, daily, manner, medalCount, pirates, readLog } from "../src/app/play/davy/tournament";

/** Plays a whole run. `win` decides each bout; `check` sees every screen on the way. */
function run(seed: string, win: (c: Cup, n: number) => boolean, ship = 0, check: (c: Cup) => void = () => {}) {
  const c = new Cup(seed);
  for (const id of c.offers.slice(0, 3)) c.draft(id);
  let n = 0;
  for (let guard = 0; guard < 400; guard++) {
    check(c);
    if (c.screen === "draft") c.sail();
    else if (c.screen === "chart") c.choose(Math.min(ship, c.ships.length - 1));
    else if (c.screen === "stake") c.wager(c.crew[0]);
    else if (c.screen === "pick") c.enter(c.crew.find((i) => i !== c.rested)!);
    else if (c.screen === "play") c.result(win(c, n++), "");
    else if (c.screen === "round") c.next();
    else if (c.screen === "prize") c.claim(c.ship!.crew.find((i) => !c.crew.includes(i))!);
    else if (c.screen === "paid") c.pay();
    else return c;
  }
  throw new Error(`stuck on ${c.screen}`);
}

test("there are thirty bouts, ten for each stat, and every one can load", async () => {
  assert.equal(trialKeys.length, 30);
  for (const stat of [2, 3, 4]) assert.equal(trialKeys.filter((k) => roster[k].stat === stat).length, 10);
  assert.equal(new Set(trialKeys.map((k) => roster[k].name)).size, 30);
  assert.equal(manner.length, pirates.length);
});

test("winning everything beats Reynard, and a feared ship pays two pirates", () => {
  for (let i = 0; i < 40; i++) {
    const safe = run("w" + i, () => true);
    assert.equal(safe.screen, "won");
    assert.equal(safe.crew.length, 3 + LEGS);
    assert.equal(safe.wins, LEGS * 2 + 3);
    const bold = run("w" + i, () => true, 1);
    assert.ok(bold.crew.length > safe.crew.length);
    assert.equal(new Set(bold.crew).size, bold.crew.length);
  }
});

test("losing every match costs the staked pirate each time and ends the run", () => {
  const c = run("doom", () => false);
  assert.equal(c.screen, "lost");
  assert.equal(c.crew.length, 0);
  assert.equal(c.lost.length, 3);
});

test("a lost pirate fights for Reynard and comes home when beaten", () => {
  let matchLost = false;
  let met = false;
  const c = run("home", (cup) => {
    if (cup.leg === 0) { matchLost = true; return false; }
    if (cup.final && cup.opponent !== CHAMPION) met = true;
    return true;
  });
  assert.ok(matchLost && met);
  assert.equal(c.screen, "won");
  assert.equal(c.lost.length, 0);
});

test("no run ever sticks, repeats a pirate, or asks for a resting or missing fighter", () => {
  for (let i = 0; i < 300; i++) {
    const c = run("r" + i, (_, n) => ((i * 7919 + n * 104729) % 97) / 97 < 0.55, i % 2, (cup) => {
      const all = [...cup.crew, ...cup.lost];
      assert.equal(new Set(all).size, all.length);
      if (cup.screen === "play") {
        assert.ok(cup.crew.includes(cup.player));
        assert.ok(!cup.crew.includes(cup.opponent));
        assert.ok(cup.skill >= 0.02 && cup.skill <= 1);
        assert.ok(Math.abs(cup.edge[0] - cup.edge[1]) <= 1);
      }
      if (cup.screen === "round") assert.equal(cup.trial, cup.ship!.bouts[cup.turn - 1]);
    });
    assert.ok(c.screen === "won" || c.screen === "lost");
  }
});

test("bouts do not repeat inside a run until most have been played", () => {
  for (let i = 0; i < 60; i++) {
    const seen: string[] = [];
    run("v" + i, (c) => { seen.push(c.trial); return true; });
    assert.equal(new Set(seen).size, seen.length);
  }
});

test("the same seed gives the same run", () => {
  const log = (seed: string) => { const out: unknown[] = []; run(seed, (c) => { out.push(c.trial, c.opponent, c.seed); return true; }); return out; };
  assert.deepEqual(log("same"), log("same"));
  assert.notDeepEqual(log("same"), log("other"));
});

test("a streak gets harder, never deals the same bout twice in twelve, and brings Reynard tenth", () => {
  const s = new Streak("s", 2);
  const dealt: string[] = [];
  let last = 0;
  for (let i = 0; i < 40; i++) {
    assert.ok(s.skill >= last);
    last = s.skill;
    assert.notEqual(s.rival, 2);
    assert.ok(!dealt.slice(-12).includes(s.trial));
    if (i % 10 === 9) assert.equal(s.rival, CHAMPION);
    dealt.push(s.trial);
    s.win();
  }
});

test("saved records survive damage and old formats", () => {
  for (const bad of [null, "", "null", "7", "[]", "{", '{"medals":4,"taught":"x"}', '{"streak":-4,"level":9,"pirate":2.5}'])
    assert.deepEqual(readLog(bad), blankLog());
  const log = readLog(JSON.stringify({ medals: { blades: 3, ring: 9, nope: 2 }, streak: 6, cups: 0, taught: ["blades", "zzz"], pirate: CHAMPION, level: 1 }));
  assert.deepEqual(log.medals, { blades: 3 });
  assert.equal(medalCount(log), 3);
  assert.deepEqual(log.taught, ["blades"]);
  assert.equal(log.pirate, 0, "Reynard is only playable after a cup");
});

test("today's three is one duel per stat, the same for everyone, and different tomorrow", () => {
  assert.deepEqual(daily("2027-01-01"), daily("2027-01-01"));
  assert.notDeepEqual(daily("2027-01-01"), daily("2027-01-02"));
  for (let d = 1; d < 29; d++) {
    const three = daily(`2027-02-${String(d).padStart(2, "0")}`);
    assert.deepEqual(three.map((t) => roster[t.trial].stat).sort(), [2, 3, 4]);
    assert.equal(new Set([three[0].player, ...three.map((t) => t.rival)]).size, 4);
  }
});

test("damaged options fall back to the defaults", () => {
  for (const bad of [null, "{", "3", '{"music":9,"speed":0.1,"shake":"no"}']) assert.deepEqual(readSettings(bad), defaults);
  assert.equal(readSettings('{"speed":0.7,"music":0}').speed, 0.7);
});
