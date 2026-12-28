import assert from "node:assert/strict";
import { test } from "node:test";
import { Run, readSave, type Controls } from "../src/app/play/escape/breakout/run";
import { conversation } from "../src/app/play/escape/breakout/conversation";
import { HOLD, inkMarks, scenes, speakers } from "../src/app/play/escape/breakout/tale";
import { COLS, TILE, world } from "../src/app/play/escape/breakout/world";

const none: Controls = { dir: 0, jump: false, hit: false, cast: false };
const quiet = (g: Run) => ((g.cue = () => {}), (g.persist = () => {}), g);
const arenaOf = (g: Run) => g.activeArena?.id;
const taleOf = (g: Run) => g.tale?.id;
const teller = () => { const g = quiet(new Run()); g.tellStories(); return g; };
const told = (g: Run, ...ids: string[]) => ids.forEach((id) => g.flags.add("tale:" + id));
/** Taps through whatever is being told. */
function hear(g: Run) {
  for (let i = 0; g.tale && i < 4000; i++) g.step({ ...none, jump: i % 4 === 0 });
  assert.equal(g.tale, undefined);
}

test("a bare simulation never stops to talk", () => {
  const g = quiet(new Run());
  for (let i = 0; i < 120; i++) g.step(none);
  assert.equal(g.tale, undefined);
  assert.ok(g.time > 1.9);
});

test("the opening plays once, freezes the run and is remembered in the save", () => {
  const g = teller();
  for (let i = 0; i < 30 && !g.tale; i++) g.step(none);
  assert.equal(g.tale?.id, "open");
  const before = [g.x, g.y, g.time, g.seconds];
  for (let i = 0; i < 60; i++) g.step({ ...none, dir: 1 });
  assert.deepEqual([g.x, g.y, g.time, g.seconds], before);
  hear(g);
  assert.ok(readSave(JSON.stringify(g.save()))?.flags.includes("tale:open"));
  for (let i = 0; i < 30; i++) g.step(none);
  assert.equal(g.tale, undefined);
});

test("holding leaves a scene, but not with a button that was already down", () => {
  const g = teller();
  for (let i = 0; i < 120; i++) g.step({ ...none, jumpHeld: true });
  assert.ok(g.tale);
  g.step(none);
  for (let i = 0; i < Math.ceil(HOLD * 60) + 2; i++) g.step({ ...none, jumpHeld: true });
  assert.equal(g.tale, undefined);
});

test("the press that closes a scene does not strike", () => {
  const g = teller();
  for (let i = 0; i < 30 && !g.tale; i++) g.step(none);
  g.endTale();
  for (let i = 0; i < 5; i++) g.step({ ...none, hit: true });
  assert.equal(g.swing, 0);
  g.step(none);
  g.step({ ...none, hit: true });
  assert.ok(g.swing > 0);
});

test("pictures wait for the reader when motion is reduced", () => {
  const g = teller();
  g.taleCalm = true;
  for (let i = 0; i < 1200; i++) g.step(none);
  assert.equal(g.tale?.beat, 0);
});

test("every keeper is introduced once, and a retry goes straight to the fight", () => {
  for (const id of ["alpha", "pit", "cauldron", "duo", "gates", "forgotten"]) {
    const g = teller();
    const a = world.arenaById[id];
    told(g, "open", "bell", "undertow", ...Array.from({ length: 11 }, (_, i) => "hell:" + (i + 1)));
    const enter = () => {
      g.teleport(a.triggerX, id === "gates" ? 560 : a.y + a.h);
      for (let i = 0; i < 90 && !g.tale && !g.activeArena; i++) g.step(none);
    };
    enter();
    assert.equal(taleOf(g), "fight:" + id);
    assert.equal(arenaOf(g), undefined);
    hear(g);
    for (let i = 0; i < 30 && !g.activeArena; i++) g.step(none);
    assert.equal(arenaOf(g), id);
    g.respawn();
    enter();
    assert.equal(taleOf(g), undefined);
    assert.equal(arenaOf(g), id);
  }
});

test("a rescue is spoken about after the cage has opened", () => {
  const g = teller();
  told(g, "open", "hell:1");
  const captive = world.items.find((i) => i.type === "ally")!;
  g.enemies = [];
  g.teleport(captive.x, captive.y);
  g.take(captive);
  for (let i = 0; i < 60; i++) g.step(none);
  assert.equal(taleOf(g), undefined);
  for (let i = 0; i < 180 && !g.tale; i++) g.step(none);
  assert.equal(taleOf(g), "rescue:Buggy");
});

test("an older save is not told everything at once", () => {
  const old = new Run();
  for (const i of world.items.filter((i) => i.type === "ally").slice(0, 2)) old.flags.add(i.id);
  old.seen.add("hub").add("watch");
  const g = quiet(new Run(readSave(JSON.stringify(old.save()))));
  g.tellStories();
  for (let i = 0; i < 30; i++) g.step(none);
  assert.equal(g.tale, undefined);
});

test("the ending shows its picture and then the results", () => {
  for (const all of [true, false]) {
    const g = teller();
    told(g, "open");
    if (all) for (const i of world.items.filter((i) => i.type === "ally" || i.id === "Ivankov")) g.flags.add(i.id);
    g.ending = 0.1;
    for (let i = 0; i < 20 && !g.tale; i++) g.step(none);
    assert.equal(g.tale?.id, all ? "end:all" : "end:some");
    hear(g);
    g.step(none);
    assert.equal(g.panel, "end");
  }
});

test("notes stand on solid floor, clear of other things to use, and can be read twice", () => {
  const solid = (x: number, y: number) => world.grid.solid[Math.floor(y / TILE) * COLS + Math.floor(x / TILE)] === 1;
  for (const m of inkMarks) {
    for (const d of [-20, 20]) assert.ok(solid(m.x + d, m.y + 4) && !solid(m.x + d, m.y - 60), m.id);
    assert.ok(world.items.every((i) => Math.abs(i.x - m.x) >= 140 || Math.abs(i.y - m.y) >= 97), m.id);
  }
  const g = teller();
  told(g, "open", "hell:1");
  g.enemies = [];
  g.teleport(inkMarks[0].x, inkMarks[0].y);
  for (let i = 0; i < 2; i++) {
    g.step(none);
    assert.equal(g.prompt, "Read the note");
    g.step({ ...none, use: true });
    assert.equal(g.tale?.id, "ink:" + inkMarks[0].id);
    hear(g);
  }
});

test("dialogue waits for input in the room, including on a fresh checkpoint load", () => {
  const g = teller();
  g.teleport(2400, 720);
  assert.ok(g.tell("rescue:Buggy"));
  const t = g.tale!;
  const group = conversation(g, t);
  assert.equal(group.actors[0].ally, "Buggy");
  assert.ok((group.actors[0].x - g.x) * group.facing > 60);
  const before = [g.x, g.y, g.time, g.seconds];
  for (let i = 0; i < 600; i++) g.step({ ...none, dir: 1 });
  assert.equal(g.veil, 0);
  assert.deepEqual([g.x, g.y, g.time, g.seconds], before);
  assert.equal(t.beat, 0);
  g.step({ ...none, jump: true });
  assert.equal(t.beat, 1);
  assert.equal(conversation(g, t), group);
  hear(g);
});

test("keepers appear before combat without spawning enemies or moving the player", () => {
  for (const [id, kind] of [
    ["alpha", "alpha"], ["pit", "bull"], ["cauldron", "venom"],
    ["duo", "hanny"], ["gates", "demon"], ["clash", "teach"],
  ]) {
    const g = teller();
    const arena = world.arenaById[id];
    g.teleport(arena.triggerX, arena.y + arena.h);
    g.mark("Mr. 3");
    const before = [g.x, g.y, g.enemies.length, g.wave];
    assert.ok(g.tell(id === "clash" ? "teach" : "fight:" + id));
    assert.equal(g.tale!.scene.kind, "talk");
    const group = conversation(g, g.tale!);
    assert.equal(group.actors[0].keeper, kind);
    if (id === "gates") assert.deepEqual(group.actors.slice(1).map(a => a.ally), ["Ivankov", "Mr. 3"]);
    const positions = [group.heroX, ...group.actors.map(a => a.x)].sort((a, b) => a - b);
    for (let i = 1; i < positions.length; i++) assert.ok(positions[i] - positions[i - 1] >= 75, id);
    assert.deepEqual([g.x, g.y, g.enemies.length, g.wave], before);
  }
});

test("scenes are short, and painted ones run 20 to 35 seconds", () => {
  for (const [id, s] of Object.entries(scenes)) {
    if (s.kind === "talk") assert.ok(s.beats.length >= 2 && s.beats.length <= 5, id);
    if (s.kind === "paint") {
      const secs = s.beats.reduce((n, b) => n + (b.secs ?? 0), 0);
      assert.ok(secs >= 20 && secs <= 35, `${id} ${secs}`);
    }
    for (const b of s.beats) {
      assert.ok(b.text.length <= (s.kind === "mark" ? 260 : 150), `${id}: ${b.text.length}`);
      // Time to read at an easy pace
      if (b.secs) assert.ok(b.secs >= b.text.length / 19, `${id}: ${b.text}`);
      if (b.who) assert.ok(speakers[b.who]);
    }
  }
});

test("a caption can be revealed without jumping the action or its sound cues", () => {
  const g = teller();
  const sounds: string[] = [];
  g.cue = (cue) => sounds.push(cue);
  g.tell("open");
  for (let i = 0; i < 22; i++) g.step(none);
  g.step({ ...none, jump: true });
  assert.ok(g.tale?.revealed);
  assert.ok(g.tale.age < 0.4);
  g.step(none);
  g.step({ ...none, jump: true });
  assert.equal(g.tale.scene.beats[g.tale.beat].shot, "orders");
  assert.equal(g.tale.revealed, false);
  for (let i = 0; i < 180; i++) g.step(none);
  assert.equal(sounds.filter(c => c === "cut").length, 1);
  g.endTale();
  for (let i = 0; i < 20; i++) g.step(none);
  assert.equal(sounds.filter(c => c === "cut").length, 1);
});

test("rescuing allies out of order remembers the right speaker through a save", () => {
  const g = teller();
  told(g, "open");
  for (const [id, who] of [["Jinbe", "jinbe"], ["Mr. 3", "three"], ["Bon Clay", "bon"]]) {
    const item = world.items.find(i => i.id === id)!;
    g.take(item);
    const reloaded = quiet(new Run(readSave(JSON.stringify(g.save()))));
    reloaded.tellStories();
    reloaded.step(none);
    assert.equal(reloaded.tale?.id, "rescue:" + id);
    assert.equal(reloaded.tale?.scene.beats[0].who, who);
    told(g, "rescue:" + id);
  }
});

test("the lift switch holds the car for the conversation and launches exactly one wave", () => {
  for (const bon of [true, false]) {
    const g = teller();
    told(g,"open","bell","rescue:Bon Clay");
    g.flags.add("Flame");
    if (bon) g.flags.add("Bon Clay");
    const lift = world.items.find(i => i.id === "Lift")!;
    g.teleport(lift.x, lift.y);
    g.step({ ...none, use:true });
    assert.equal(taleOf(g), "fight:lift");
    assert.equal(g.tale?.scene.beats.some(b => b.who === "bon"), bon);
    assert.equal(g.lifting, false);
    assert.equal(arenaOf(g), undefined);
    hear(g);
    for (let i=0; i<10; i++) g.step(none);
    assert.equal(arenaOf(g), "lift");
    assert.ok(g.lifting);
    assert.equal(g.wave, 1);
    assert.equal(g.enemies.filter(e => e.arenaId === "lift").length, world.arenaById.lift.waves[0].length);
  }
});

test("Ivankov and the Vivre Card show the turning point before handing over the new power", () => {
  for (const [itemId, sceneId] of [["Ivankov","cured"],["Flame","bell"]]) {
    const g = teller();
    told(g,"open","hell:6","hell:7","empty");
    const item = world.items.find(i => i.id === itemId)!;
    g.teleport(item.x,item.y);
    g.step({ ...none, use:true });
    assert.equal(taleOf(g), sceneId);
    assert.equal(g.claiming?.id, itemId);
    hear(g);
    for (let i=0; i<100 && g.panel === "play"; i++) g.step(none);
    assert.equal(g.panel, "boon");
    assert.ok(g.has("tale:" + sceneId));
  }
});

test("Blackbeard walks in after his crew falls, once, and a retry goes straight to him", () => {
  const g = teller();
  const a = world.arenaById.clash;
  told(g, "open", "bell");
  g.mark("Flame", "Soar");
  g.cell = "cell6B";
  const boss = () => g.enemies.filter((e) => e.kind === "teach" && e.arenaId === "clash");
  /** Fells each wave until the story or the captain interrupts. */
  const fight = () => {
    g.respawn();
    g.enemies = [];
    for (let i = 0; i < 360 && !g.tale && !g.activeArena; i++) g.step({ ...none, dir: 1 });
    if (!g.has("tale:fight:clash")) {
      assert.equal(taleOf(g), "fight:clash");
      hear(g);
      g.step(none);
    }
    assert.equal(arenaOf(g), "clash");
    for (let i = 0; i < 3000 && !g.tale && !boss().length; i++) {
      g.hp = g.maxHP;
      if (i % 40 === 0) g.enemies = g.enemies.filter((e) => e.arenaId !== "clash");
      g.step(none);
    }
  };
  fight();
  assert.equal(taleOf(g), "teach");
  assert.equal(g.wave, a.waves.length - 1);
  assert.equal(boss().length, 0);
  hear(g);
  for (let i = 0; i < 10; i++) g.step(none);
  assert.equal(boss().length, 1);
  assert.equal(g.wave, a.waves.length);
  assert.ok(readSave(JSON.stringify(g.save()))?.flags.includes("tale:teach"));
  fight();
  assert.equal(taleOf(g), undefined);
  assert.equal(boss().length, 1);
});
