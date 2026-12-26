import assert from "node:assert/strict";
import test from "node:test";
import { movesOf, setAct } from "../src/app/play/escape/breakout/foes";
import { reels } from "../src/app/play/escape/breakout/frames";
import { Run } from "../src/app/play/escape/breakout/run";
import { roster, world } from "../src/app/play/escape/breakout/world";

const idle = { dir: 0, aim: 0, jump: false, hit: false, cast: false };
/** Everyone here is from Impel Down in One Piece: its guards, its Blugori, its wolves, its Jailer Beasts and its wardens. */
const canon = ["guard", "shield", "wolf", "white", "axe", "alpha", "bull", "rhino", "sphinx", "hanny", "teach", "venom", "demon"];

test("only One Piece characters live in the prison", () => {
  assert.deepEqual(Object.keys(roster).sort(), [...canon].sort());
  for (const e of new Run().enemies) assert.ok(canon.includes(e.kind), `${e.id}: ${e.kind}`);
  for (const a of world.arenas) for (const kind of a.waves.flat()) assert.ok(canon.includes(kind), `${a.id}: ${kind}`);
  for (const name of ["bat", "wick", "toll", "silt", "veil", "tally"]) assert.ok(!reels[name], `${name} still has drawings`);
});

test("a haste-driven foe still gives 0.3 real seconds of warning", () => {
  const g = new Run();
  g.mark("clear:alpha");
  g.teleport(5500, 1520);
  g.invuln = 0;
  const e = g.makeFoe("t", "wolf", 5560, 1520);
  Object.assign(e, { awake: true, face: -1, lo: 5260, hi: 6050 });
  g.enemies = [e];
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

test("no foe walks into a cracked wall or a closed door, and a broken wall lets them through", () => {
  const upright = world.solids.filter((s) => (s.breakBy || s.openWhen || s.closedWhen) && s.h > s.w);
  const near = world.enemies.flatMap((e) => upright.filter((s) => s.y < e.y && s.y + s.h > e.y - 40 && e.x > s.x - 620 && e.x < s.x + s.w + 620).map((s) => ({ e, s })));
  assert.ok(near.length >= 6, `${near.length} posts beside a wall`);
  let through = 0;
  for (const { e, s } of near) {
    // How deep into the wall it gets, chasing somebody on the far side of it
    const deepest = (broken: boolean) => {
      const g = new Run();
      g.mark("Key", "Dash", "Climb");
      if (broken) g.mark(s.id ?? "", ...(s.openWhen ?? []));
      const foe = g.enemies.find((f) => f.id === e.id)!;
      g.enemies = [foe];
      let deep = -Infinity;
      const west = foe.x > s.x;
      for (let i = 0; i < 420; i++) {
        g.x = west ? s.x + s.w / 2 - 60 : s.x + s.w / 2 + 60;
        g.y = foe.base.y;
        g.vx = g.vy = 0;
        g.invuln = 1;
        g.step(idle);
        g.bolts = [];
        if (foe.hp > 0) deep = Math.max(deep, west ? s.x + s.w - foe.x : foe.x - s.x);
      }
      return deep;
    };
    assert.ok(deepest(false) <= -30, `${e.kind} at ${e.x}, ${e.y} is ${Math.round(deepest(false))} into ${s.id ?? "the door"} at ${s.x}`);
    if (s.breakBy && deepest(true) > 0) through++;
  }
  assert.ok(through > 0, "a broken wall is a way through");
});

test("Blackbeard has 112 base cels, three additional 12-cel darkness sequences and a drawing for every beat of each move", () => {
  const { clips, cels } = reels.teach!;
  assert.equal(cels.length, 112 + 3 * 12);
  assert.equal(new Set(cels.map(c => c.slice(0, 2).join(","))).size, cels.length);
  for (const name of ["idle", "run", "hurt", "dazed", "getup", "fall"])
    assert.equal(clips[name]?.f?.length, reels.venom!.clips[name]?.f?.length);
  for (const [act, move] of Object.entries(movesOf("teach"))) {
    const strip = clips[act] ?? clips[move.clip];
    for (const beat of ["wind", "live", "rest"] as const) assert.ok(strip?.[beat]?.length, act + " " + beat);
  }
  const used = Object.values(clips).flatMap(strip => [strip?.f, strip?.wind, strip?.live, strip?.rest].flatMap(f => f ?? []));
  assert.deepEqual(new Set(used), new Set(cels.keys()));
});
