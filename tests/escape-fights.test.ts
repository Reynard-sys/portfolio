import assert from "node:assert/strict";
import test from "node:test";
import { styles } from "../src/app/play/escape/breakout/crest";
import { bodies, glintAt, movesOf, setAct, steady, stepFoe, useMove, windPace } from "../src/app/play/escape/breakout/foes";
import { keeperMoves, keeperRules } from "../src/app/play/escape/breakout/keepers";
import { Run } from "../src/app/play/escape/breakout/run";
import { stepShots } from "../src/app/play/escape/breakout/shots";
import { world, type Kind } from "../src/app/play/escape/breakout/world";

const idle = { dir: 0, jump: false, hit: false, cast: false };
function duel(kind: Kind, gap = 90) {
  const g = new Run();
  const a = world.arenas.find(a => a.waves.flat().includes(kind) && keeperMoves[kind]) ?? world.arenaById[kind === "rhino" ? "duo" : "alpha"];
  g.mark("Flame");
  g.teleport(a.x + (a.w - gap) / 2, a.y + a.h);
  g.activeArena = a;
  g.wave = a.waves.length;
  g.enemies = [];
  const e = g.enter(kind, g.x + gap, g.y, a.id);
  e.y = g.y;
  setAct(e, "idle");
  g.grace = g.invuln = 0;
  return { g, e };
}

test("every Hydra pattern leaves a full jump and a safe landing in every lane", () => {
  for (const kind of ["venom", "demon"] as const) for (const gap of [160, 260, 380]) for (const roll of [0, 0.4, 0.8]) {
    const { g, e } = duel(kind, gap);
    e.phase = kind === "venom" ? 2 : 3;
    setAct(e, "hydra", movesOf(kind).hydra.live, "live");
    const random = Math.random;
    try {
      Math.random = () => roll;
      movesOf(kind).hydra.onLive!(e, g);
    } finally { Math.random = random; }
    assert.equal(e.heads.length, e.phase + 1);
    for (let i = 0; i < 260 && e.heads.length; i++) {
      const jump = e.heads.some(h => h.lane !== "high" && Math.round((h.rear - h.age) * 60) === 10);
      if (jump) assert.ok(g.onGround);
      g.step({ ...idle, jump, jumpHeld: true });
      assert.ok(!g.bolts.some(b => b.kind === "pool"));
    }
    assert.ok(!e.heads.length && g.hp === g.maxHP, [kind, gap, roll].join(" "));
  }
});

test("both lower jaws reach a grounded target before recovery", () => {
  for (const lane of ["low", "mid"]) {
    const { e, g } = duel("demon", 260);
    e.phase = 3;
    setAct(e, "hydra", 1, "live");
    movesOf("demon").hydra.onLive!(e, g);
    e.heads = e.heads.filter(h => h.lane === lane);
    for (let i = 0; i < 220 && e.beat === "live"; i++) stepFoe(e, g);
    assert.ok(g.hp < g.maxHP && e.heads.every(h => h.bitten));
  }
});

test("even hasted counters give 23 ticks and a glint in the last quarter second", () => {
  for (const kind of Object.keys(keeperMoves) as Kind[]) for (const id of Object.keys(movesOf(kind))) {
    const { e, g } = duel(kind);
    e.phase = kind === "demon" ? 3 : 2;
    e.haste = 4;
    useMove(e, g, id);
    let ticks = 0, lit = 0;
    while (e.beat === "wind" && ticks < 100) {
      if (e.clock >= glintAt(e)) lit++;
      stepFoe(e, g);
      ticks++;
    }
    assert.ok(ticks >= 23 && ticks < 100, kind + "." + id);
    if (id === "judgment" || id === "hydra") assert.equal(lit, 0);
    else assert.ok(lit === 14 || lit === 15, kind + "." + id);
  }
  const { g, e } = duel("bull");
  setAct(e, "pound", 1, "rest");
  e.clock = g.focus = 0.2;
  e.haste = 2;
  stepFoe(e, g);
  assert.equal(e.beat, "wind");
  assert.ok((e.span - e.clock) / windPace(e) >= 0.38);
});

test("wall crashes leave earned poise and the next break intact, rebounds rearm and sound", () => {
  for (const kind of ["alpha", "bull"] as const) {
    const { g, e } = duel(kind);
    let calls = 0;
    g.cue = c => { if (c === "telegraph") calls++; };
    e.poise = 8;
    for (let i = 0; i < (kind === "bull" ? 3 : 1); i++) {
      setAct(e, "stampede", 1, "live");
      e.struckHero = true;
      keeperRules[kind]!.wall!(e, g);
      if (e.act === "stampede") {
        assert.ok(!e.struckHero && e.beat === "wind" && e.span >= 0.44);
        assert.equal(calls, i + 1);
      }
    }
    assert.equal(calls, kind === "bull" ? 2 : 0);
    assert.equal(e.act, "stagger");
    assert.equal(e.poise, 8);
    assert.equal(steady(e), bodies[kind].poise);
  }
});

test("venom on the floor or in the air never erases a stagger, a direct blow costs two", () => {
  const { e, g } = duel("venom");
  e.poise = 16;
  for (const kind of ["pool", "gas"] as const) {
    g.invuln = 0;
    g.shoot({ kind, x: g.x, y: g.y - 6, dx: 0, dy: 0, life: 2, age: 1, color: "", r: 50 });
    stepShots(g);
    assert.equal(e.poise, 16);
    g.bolts = [];
  }
  g.invuln = 0;
  setAct(e, "horns", 0.16, "live");
  stepFoe(e, g);
  assert.equal(g.hp, 3);
  assert.equal(e.poise, 14);
  setAct(e, "stab", 1, "rest");
  g.hit(e, g.power * 3, true);
  assert.equal(e.act, "stagger");
});

test("a phase change respects recovery and neither roars nor turns nor wind-ups burn a heart", () => {
  const { e, g } = duel("alpha", 0);
  assert.ok(e.max < 90);
  for (const act of ["turn", "notice", "intro", "chop"]) {
    setAct(e, act, 1);
    stepFoe(e, g);
    assert.equal(g.hp, 6);
  }
  assert.ok(g.vx);
  e.hp = e.max / 2;
  g.x -= 80;
  setAct(e, "chop", 1, "rest");
  e.clock = 0.61;
  stepFoe(e, g);
  assert.equal(e.act, "chop");
  e.clock = 0.65;
  g.x = e.x;
  stepFoe(e, g);
  assert.equal(e.act, "roar");
  assert.equal(g.hp, 6);
});

test("the wheel reaches the flame tips and both finishers survive", () => {
  const { e, g } = duel("hanny");
  e.phase = 2;
  const wheel = movesOf("hanny").wheel;
  assert.deepEqual(wheel.boxes!(e, 0), [[14, -82, 82, -6], [-82, -82, -14, -6]]);
  const start = e.x;
  setAct(e, "wheel", wheel.live, "live");
  for (let i = 0; i < 80 && e.beat === "live"; i++) stepFoe(e, g);
  assert.ok(start - e.x > 190 && start - e.x < 240);
  assert.equal(g.bolts.filter(b => b.kind === "wheel").length, 2);
});

test("Rhino prefers a clear line through Hannyabal and a ram costs him twelve", () => {
  const { g, e } = duel("hanny");
  e.hp = e.max / 2;
  stepFoe(e, g);
  const r = g.enemies.find(o => o.kind === "rhino")!;
  assert.equal(r.hp, 52);
  const weight = movesOf("rhino").horn.weight!;
  assert.ok(typeof weight === "function");
  r.x = e.x + 200;
  const baited = weight(r, g);
  r.x = g.x - 200;
  assert.ok(weight(r, g) < baited);
  r.x = e.x + 40;
  setAct(e, "walk");
  setAct(r, "horn", 1, "live");
  g.time = 8;
  stepFoe(r, g);
  assert.equal(e.hp, e.max / 2 - 12);
  assert.equal(e.act, "stagger");
  assert.equal(r.act, "stagger");
});

test("all ten projectile tells match their shots without granting a melee parry", () => {
  for (const kind of ["guard", "shield", "axe", "alpha", "teach", "venom", "demon"] as const) {
    const moves = kind === "teach" ? ["darkShot", "liberation"] : ["venom", "demon"].includes(kind) ? ["chloro", "fugu"] : ["hurl"];
    for (const id of moves) {
      const { e, g } = duel(kind, 260);
      const m = movesOf(kind)[id];
      useMove(e, g, id);
      for (let i = 0; i < 65 && !g.bolts.length; i++) stepFoe(e, g);
      assert.ok(m.parryShot && !m.parry && g.bolts[0]?.parry, kind + "." + id);
    }
  }
});

test("Cauldron opens with lanes, Gates opens with fog and ends on solid ground", () => {
  for (const kind of ["venom", "demon"] as const) {
    const { e, g } = duel(kind, 330);
    setAct(e, "intro", 1.9);
    for (let i = 0; i < 200 && !e.recent.length; i++) g.step(idle);
    assert.equal(e.recent[0], kind === "venom" ? "hydra" : "gumo");
    if (kind === "venom") continue;
    for (let i = 0; i < 70; i++) stepFoe(e, g);
    assert.equal(g.bolts.length, 3);
    assert.ok(g.bolts.every(b => b.kind === "gas" && b.life <= 1.6));
    e.hp = e.max * 0.79;
    stepFoe(e, g);
    assert.equal(e.phase, 2);
    e.hp = e.max * 0.44;
    stepFoe(e, g);
    assert.equal(e.phase, 3);
    g.time = g.pierGoes + 1;
    for (const x of [8410, 9510]) {
      e.x = x;
      stepFoe(e, g);
      assert.ok(e.x >= 8480 && e.x <= 9480);
    }
    for (let i = 0; i < 2; i++) movesOf(kind).judgment.onLive!(e, g);
    stepShots(g);
    assert.equal(g.bolts.filter(b => b.kind === "pool" && b.life > 0.3).length, 3);
  }
});

test("Clash remembers individual clears, including a later pack beaten first, and saves the captain", () => {
  const a = world.arenaById.clash;
  let g = new Run();
  const retry = () => {
    g = new Run(g.save());
    g.teleport(a.triggerX, a.y + a.h);
    g.enemies = [];
    g.startArena(a);
  };
  retry();
  g.nextWave();
  for (const e of g.enemies) if (e.pack === 2) e.hp = 0;
  g.step(idle);
  retry();
  assert.equal(g.wave, 1);
  for (const e of g.enemies) e.hp = 0;
  g.step(idle);
  retry();
  assert.equal(g.wave, 3);
  g.mark("clash:4");
  g.enemies.length = 1;
  g.invuln = 3;
  for (let i = 0; i < 70; i++) g.step(idle);
  assert.equal(g.wave, 3, "never overlap the captain with an earlier survivor");
  g.mark("tale:teach");
  retry();
  assert.deepEqual(g.enemies.map(e => e.kind), ["teach"]);
  const e = g.enemies[0];
  e.phase = 2;
  movesOf("teach").smash.onLive!(e, g);
  assert.equal(g.bolts[0].kind, "wave");
  assert.equal(Math.abs(g.bolts[0].dx) * g.bolts[0].life, 260);
});

test("only crimson blades defeat a parry", () => {
  for (const kind of ["venom", "demon"] as const) for (const id of ["horns", "stab"]) for (const phase of [1, 2, 3]) {
    if (kind === "venom" && phase === 3) continue;
    const { g, e } = duel(kind);
    g.parry = 0.2;
    e.phase = phase;
    setAct(e, id, 0.15, "live");
    stepFoe(e, g);
    assert.equal(g.hp, phase === 3 ? 5 : 6);
    assert.equal(e.beat, phase === 3 ? "live" : "rest");
  }
});

test("Rubber keeps dash speed, distance and cooldown, with seven safe frames and a longer parry", () => {
  const { g } = duel("alpha");
  g.enemies = [];
  g.mark("Dash");
  const x = g.x, safe = [];
  for (let i = 0; i < 8; i++) {
    g.step({ ...idle, dir: 1, dash: !i });
    safe.push(g.untouchable);
    assert.equal(g.vx, 1300);
    if (!i) assert.equal(g.dashCD, 0.7);
  }
  assert.deepEqual(safe, [true, true, true, true, true, true, true, false]);
  assert.ok(Math.abs(g.x - x - 8 * 1300 / 60) < 0.01);
  g.step({ ...idle, parry: true });
  assert.equal(g.parry, 0.22);
  assert.equal(g.parryCD, 0.52);
});

test("frostbite breaks poise without freezing a keeper, Leopard keeps part of its fury", () => {
  const { g, e } = duel("bull");
  g.crest = "Ice";
  setAct(e, "pound", 1, "rest");
  for (let i = 0; i < 3; i++) g.hit(e, g.power, true);
  assert.equal(e.frozen, 0);
  assert.equal(e.chill, 0);
  assert.equal(e.poise, 5);
  assert.ok(e.hp < e.max - 3.4 * g.power);
  setAct(e, "pound", 1);
  assert.equal(windPace(e), 0.82);
  g.crest = "Leopard";
  assert.equal(g.reach, 104);
  assert.ok(styles.Leopard.string[0] > 0.7 && styles.Dark.string[0] < 1.4);
  g.fury = 5;
  g.damage();
  assert.equal(g.fury, 3);
});

test("light hits hold three frames, heavy hits ease in and out, boss death resolves in two seconds", () => {
  const { g, e } = duel("alpha");
  for (const frames of [3, 6, 9]) {
    g.strong = frames === 6;
    if (frames === 9) g.clash(e);
    else g.hit(e, 1);
    assert.equal(g.freeze, frames);
    for (let i = 0; i < frames; i++) {
      const tick = g.tickCount;
      g.step(idle);
      assert.equal(g.tickCount - tick, Number(frames > 3 && (i === 0 || i === frames - 1)));
    }
  }
  e.hp = 0;
  for (let i = 0; i < 120; i++) g.step(idle);
  assert.ok(!g.enemies.includes(e));
});

test("a howling pack still telegraphs, the feint backs out and the bull advances from the floor", () => {
  for (const kind of ["wolf", "white"] as const) {
    const { e, g } = duel(kind);
    e.haste = 4;
    useMove(e, g, "bite");
    assert.ok(e.span / windPace(e) >= 0.33);
    if (kind === "white") continue;
    useMove(e, g, "feint");
    stepFoe(e, g);
    assert.ok(e.vx * e.face < 0);
    for (let i = 0; i < 30; i++) stepFoe(e, g);
    assert.ok(e.vx * e.face > 0);
  }
  const { e, g } = duel("bull");
  setAct(e, "uppercut", 0.2, "live");
  movesOf("bull").uppercut.onLive!(e, g);
  stepFoe(e, g);
  assert.ok(e.vx < 0 && g.hp < 6);
});

test("the longer slip is for blows only: a blade in the map still catches the tail of a dash", () => {
  for (const [dash, source, hurt] of [[4, "hazard", 0], [3, "hazard", 1], [3, "strike", 0], [2, "passive", 0], [1, "strike", 1]] as const) {
    const { g } = duel("alpha");
    g.enemies = [];
    g.dash = dash;
    const before = g.hp;
    g.damage(1, false, false, g.x, source);
    assert.equal(before - g.hp, hurt, `${source} at ${dash}`);
  }
});
