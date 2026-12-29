import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { boonOf } from "../src/app/play/escape/breakout/boons";
import { Run, readSave, type Save } from "../src/app/play/escape/breakout/run";
import { makeBolt } from "../src/app/play/escape/breakout/shots";
import { catchUp, inkMarks, scenes } from "../src/app/play/escape/breakout/tale";
import { allies, crests, kit, world, WORLD_H, WORLD_W } from "../src/app/play/escape/breakout/world";
import type * as AtlasMod from "../src/app/play/escape/breakout/Atlas";
import type * as CampaignMod from "../src/app/play/escape/breakout/Campaign";
import type * as PrisonMapMod from "../src/app/play/escape/breakout/PrisonMap";

const req = createRequire(import.meta.url);
const cssProxy = new Proxy({}, { get: (_t, k) => String(k) });
(req.extensions as unknown as Record<string, (m: { exports: unknown }) => void>)[".css"] = (m) => {
  m.exports = cssProxy;
};
const {
  AdaptiveScale,
  RES_SESSION_KEY,
  RES_STEPS,
  TouchTracker,
  createHudTrack,
  hudSnapshotKey,
  isCombatOrChase,
  nextBestSeconds,
} = req("../src/app/play/escape/breakout/Campaign") as typeof CampaignMod;
const { miniMapKey } = req("../src/app/play/escape/breakout/PrisonMap") as typeof PrisonMapMod;
const { MAX_PINS, parsePins } = req("../src/app/play/escape/breakout/Atlas") as typeof AtlasMod;

const BREAKOUT_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../src/app/play/escape/breakout");
const FIXTURE_PATH = path.resolve(path.dirname(new URL(import.meta.url).pathname), "fixtures/escape-escapes.json");

function makeSave(overrides: Partial<Save> = {}): Save {
  return {
    version: 3,
    flags: ["Rubber"],
    seen: ["dock"],
    cell: "dock",
    crest: "Rubber",
    seconds: 120,
    deaths: 0,
    ...overrides,
  };
}

test("every flag the game can ever add survives readSave and every recorded fixture keeps identical flags", () => {
  const expected = new Set<string>([
    ...Object.keys(crests),
    ...Object.keys(allies),
    ...Object.keys(kit),
    "Key",
    "Clawline",
    "armBypass",
    "story:impel-down",
    "note:5",
    "note:10",
    "escaped:abyss",
    "gate:armory",
    "Short12",
    "Short45",
  ]);
  for (const it of world.items) {
    expected.add(it.id);
    for (const f of it.need) expected.add(f);
  }
  for (const sl of world.solids) {
    if (sl.id) expected.add(sl.id);
    if (sl.openWhen) for (const f of sl.openWhen) expected.add(f);
    if (sl.closedWhen) for (const f of sl.closedWhen) expected.add(f);
  }
  for (const p of world.platforms) if (p.unlock) expected.add(p.unlock);
  // Blackbeard's beaten packs are remembered between tries
  for (const a of world.arenas) if (a.id === "clash") a.waves.forEach((_, i) => expected.add("clash:" + (i + 1)));
  for (const h of world.hazards) if (h.need) expected.add(h.need);
  for (const a of world.arenas) {
    expected.add("clear:" + a.id);
    if (a.needSwitch) expected.add(a.needSwitch);
  }
  for (const id of Object.keys(scenes)) expected.add(id.startsWith("ink:") ? id : "tale:" + id);
  for (const m of inkMarks) expected.add("ink:" + m.id);
  for (const id of [...Object.keys(crests), ...Object.keys(kit), "Ivankov"]) {
    if (boonOf(id)) expected.add("new:" + id);
  }

  // Static audit: every standalone literal string added via flags.add, .mark, openWhen, closedWhen, unlock, or needSwitch in breakout/
  const literalPatterns = [
    /\.flags\.add\(\s*"([^"]+)"\s*\)/g,
    /(?<!footfalls)\.mark\(\s*((?:"[^"]+"\s*(?:,\s*"[^"]+"\s*)*))\)/g,
    /openWhen:\s*\[([^\]]+)\]/g,
    /closedWhen:\s*\[([^\]]+)\]/g,
    /unlock:\s*"([^"]+)"/g,
    /needSwitch:\s*"([^"]+)"/g,
  ];
  for (const file of fs.readdirSync(BREAKOUT_DIR)) {
    if (!file.endsWith(".ts") && !file.endsWith(".tsx")) continue;
    const src = fs.readFileSync(path.join(BREAKOUT_DIR, file), "utf8");
    for (const re of literalPatterns) {
      let m: RegExpExecArray | null;
      while ((m = re.exec(src))) {
        const body = m[1];
        if (m[0].includes("[") || m[0].includes(".mark(")) {
          for (const lit of body.matchAll(/"([^"]+)"/g)) expected.add(lit[1]);
        } else {
          expected.add(body);
        }
      }
    }
  }

  // Every single flag must survive readSave individually AND all together in a 100%-complete save
  for (const flag of expected) {
    const loaded = readSave(JSON.stringify(makeSave({ flags: ["Rubber", flag] })));
    assert.ok(loaded, `readSave rejected valid flag ${flag}`);
    assert.ok(loaded.flags.includes(flag), `readSave dropped valid game flag: ${flag}`);
  }
  const full = readSave(JSON.stringify(makeSave({ flags: [...expected] })));
  assert.ok(full, "100% completion save should load");
  for (const flag of expected) {
    assert.ok(full.flags.includes(flag), `100% completion save truncated flag: ${flag}`);
  }

  // Simulate real gameplay flag writes: take() every item, closeBoon(), catchUp(), and verify save round-trip
  const g = new Run();
  g.tales = true;
  catchUp(g);
  for (const it of world.items) {
    if (it.type === "cell") continue;
    g.take(it);
    if (g.claiming) g.closeBoon();
  }
  const roundTripped = readSave(JSON.stringify(g.save()));
  assert.ok(roundTripped);
  assert.deepEqual([...new Set(roundTripped.flags)].sort(), [...g.flags].sort());

  // Every recorded run fixture's flag list survives readSave intact
  const fixtures = JSON.parse(fs.readFileSync(FIXTURE_PATH, "utf8")) as Record<string, { flags?: string[] }>;
  const names = Object.keys(fixtures);
  assert.ok(names.length >= 2, "expected recorded escape fixtures");
  for (const name of names) {
    const f = fixtures[name].flags ?? [];
    const loaded = readSave(JSON.stringify(makeSave({ flags: ["Rubber", ...f] })));
    assert.ok(loaded, `fixture ${name} failed readSave`);
    for (const flag of f) {
      assert.ok(loaded.flags.includes(flag), `fixture ${name} lost flag ${flag}`);
    }
  }

  // Honest legacy Zoan save migrates to Leopard while preserving all honest flags and dropping removed rooms
  const legacy = readSave(
    JSON.stringify({
      version: 3,
      flags: ["Rubber", "Zoan", "Dash", "story:impel-down", "tale:open", "clear:alpha"],
      seen: ["dock", "cut_old_room"],
      cell: "dock",
      crest: "Zoan",
      seconds: 420.5,
      deaths: 3,
    }),
  );
  assert.ok(legacy);
  assert.equal(legacy.crest, "Leopard");
  assert.ok(legacy.flags.includes("Leopard"));
  assert.ok(legacy.flags.includes("story:impel-down"));
  assert.ok(legacy.flags.includes("tale:open"));
  assert.deepEqual(legacy.seen, ["dock"]);
});

test("hostile or corrupted saves, best-time values, and pins never break or bloat the game", () => {
  // Negative / astronomical timers clamp safely; negative or non-integer deaths are rejected
  const negTime = readSave(JSON.stringify(makeSave({ seconds: -3665 })));
  assert.ok(negTime);
  assert.equal(negTime.seconds, 0);

  const hugeTime = readSave(JSON.stringify(makeSave({ seconds: 1e300 })));
  assert.ok(hugeTime);
  assert.equal(hugeTime.seconds, 360_000);

  assert.equal(readSave(JSON.stringify(makeSave({ deaths: -9 }))), null);
  assert.equal(readSave(JSON.stringify(makeSave({ deaths: 1.5 }))), null);
  assert.equal(readSave(JSON.stringify(makeSave({ deaths: 1e9 }))), null);

  // Missing starter Rubber crest is automatically restored when another valid crest is equipped
  const noRubber = readSave(JSON.stringify(makeSave({ flags: ["Flame"], crest: "Flame" })));
  assert.ok(noRubber);
  assert.ok(noRubber.flags.includes("Rubber"));
  assert.ok(noRubber.flags.includes("Flame"));

  // 50,000 bogus flags before a real flag are stripped cleanly and fast, with extra properties dropped
  const bogusFlags = Array.from({ length: 50_000 }, (_, i) => `junk_${i}`);
  bogusFlags.push("Flame");
  const hostileRaw = JSON.stringify({
    ...makeSave({ flags: bogusFlags, crest: "Flame" }),
    evil: "payload",
    bossLosses: { alpha: 4, bogus: 99, pit: -2, __proto__: 7 },
  });
  const t0 = performance.now();
  const clean = readSave(hostileRaw);
  const ms = performance.now() - t0;
  assert.ok(clean);
  assert.ok(ms < 1000, `expected fast hostile-save sanitization, took ${ms.toFixed(1)} ms`);
  assert.deepEqual(clean.flags, ["Rubber", "Flame"]);
  assert.equal("evil" in (clean as Record<string, unknown>), false);
  assert.deepEqual(clean.bossLosses, { alpha: 4 });
  assert.ok(JSON.stringify(clean).length < 512);

  // Prototype-key crest/seen/cell are rejected or fall back safely
  assert.equal(readSave(JSON.stringify(makeSave({ crest: "__proto__" as Save["crest"] }))), null);
  const weirdRoom = readSave(JSON.stringify(makeSave({ seen: ["__proto__", "constructor"], cell: "__proto__" })));
  assert.ok(weirdRoom);
  assert.deepEqual(weirdRoom.seen, ["dock"]);
  assert.equal(weirdRoom.cell, "dock");

  // Corrupted negative or NaN campaign-best never poisons future best times
  assert.equal(nextBestSeconds("-100", 420), 420);
  assert.equal(nextBestSeconds("NaN", 420), 420);
  assert.equal(nextBestSeconds("0", 420), 420);
  assert.equal(nextBestSeconds("9999999", 420), 420);
  assert.equal(nextBestSeconds("300", 420), null);
  assert.equal(nextBestSeconds("500", 420), 420);

  // Atlas custom pins clamp world coordinates and cap at MAX_PINS
  const wildPins = Array.from({ length: 250 }, (_, i) => ({
    id: `p${i}`,
    x: i % 2 ? -99999 : WORLD_W + 99999,
    y: i % 2 ? -5000 : WORLD_H + 5000,
    icon: "star",
    extra: "ignored",
  }));
  const parsedPins = parsePins(JSON.stringify([{ id: "bad", x: NaN, y: 0, icon: "star" }, { id: "bad2", x: 0, y: 0, icon: "nuke" }, ...wildPins]));
  assert.equal(parsedPins.length, MAX_PINS);
  const many = Array.from({ length: MAX_PINS + 5 }, (_, i) => ({ id: "m" + i, x: i, y: 0, icon: "star" }));
  assert.equal(parsePins(JSON.stringify(many)).at(-1)?.id, "m" + (MAX_PINS + 4), "the newest pins are the ones kept");
  assert.equal(parsedPins[0].x, WORLD_W);
  assert.equal(parsedPins[0].y, WORLD_H);
  assert.equal(parsedPins[1].x, 0);
  assert.equal(parsedPins[1].y, 0);
  assert.equal("extra" in (parsedPins[0] as Record<string, unknown>), false);
});

test("AdaptiveScale steps down after 2s over 12ms median, floors at 1, recovers only after long calm outside fights/chases, and persists in session", () => {
  const store = new Map<string, string>();
  const bag = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  };

  const sc = new AdaptiveScale(bag);
  assert.deepEqual([...RES_STEPS], [1.75, 1.5, 1.25, 1]);
  assert.equal(sc.cap, 1.75);
  assert.equal(sc.ratio(2), 1.75);

  // 1.5s of >12ms frames is not enough yet
  for (let i = 0; i < 90; i++) sc.record(15, 1 / 60, 2, false);
  assert.equal(sc.cap, 1.75);

  // Crossing 2s drops one step: 1.75 -> 1.5
  let dropped = false;
  for (let i = 0; i < 45; i++) if (sc.record(15, 1 / 60, 2, false)) dropped = true;
  assert.equal(dropped, true);
  assert.equal(sc.cap, 1.5);
  assert.equal(store.get(RES_SESSION_KEY), "1.5");

  // Sustained slow frames walk down 1.5 -> 1.25 -> 1 and never go below 1
  for (let step = 0; step < 3; step++) {
    for (let i = 0; i < 150; i++) sc.record(24, 1 / 60, 2, false);
  }
  assert.equal(sc.cap, 1);
  assert.equal(sc.ratio(2), 1);

  // During a fight or chase (busy = true), even 30s of 3ms frames never steps up
  for (let i = 0; i < 1800; i++) sc.record(3, 1 / 60, 2, true);
  assert.equal(sc.cap, 1);

  // After a long calm outside fights/chases, steps back up one step (1 -> 1.25)
  let rose = false;
  for (let i = 0; i < 1000; i++) {
    if (sc.record(4, 1 / 60, 2, false)) {
      rose = true;
      break;
    }
  }
  assert.equal(rose, true);
  assert.equal(sc.cap, 1.25);

  // New AdaptiveScale in the same session remembers the step
  const resumed = new AdaptiveScale(bag);
  assert.equal(resumed.cap, 1.25);

  // On DPR 1.5, dropping from 1.75 skips the no-op 1.5 and lands on 1.25
  const midDpr = new AdaptiveScale(null);
  assert.equal(midDpr.ratio(1.5), 1.5);
  for (let i = 0; i < 140; i++) midDpr.record(18, 1 / 60, 1.5, false);
  assert.equal(midDpr.cap, 1.25);
  assert.equal(midDpr.ratio(1.5), 1.25);

  // isCombatOrChase flags arenas, chases, and calm exploration accurately
  const g = new Run();
  g.lastStrike = -99;
  g.enemies = [];
  assert.equal(isCombatOrChase(g), false);
  g.abyssActive = true;
  assert.equal(isCombatOrChase(g), true);
  g.abyssActive = false;
  g.activeArena = world.arenas[0];
  assert.equal(isCombatOrChase(g), true);
});

test("TouchTracker isolates steering & buttons by pointerId, ignores grazing fingers, and clears cleanly on menu transitions", () => {
  const t = new TouchTracker();

  // Finger 1 steers right
  assert.deepEqual(t.steerDown(1, 0.9, 0), ["right"]);
  assert.equal(t.has("right"), true);

  // Grazing finger 2 touches and lifts off the D-pad: must NOT hijack or cancel finger 1!
  assert.deepEqual(t.steerDown(2, -0.9, 0), []);
  assert.deepEqual(t.steerMove(2, -0.9, 0), []);
  assert.equal(t.steerUp(2), false);
  assert.equal(t.has("right"), true);
  assert.equal(t.has("left"), false);

  // Finger 2 presses jump while finger 3 presses hit; lifting finger 3 keeps jump held
  assert.equal(t.buttonDown(2, "jump"), true);
  assert.equal(t.buttonDown(3, "hit"), true);
  assert.equal(t.has("jump"), true);
  assert.equal(t.has("hit"), true);
  assert.equal(t.buttonUp(3), true);
  assert.equal(t.has("hit"), false);
  assert.equal(t.has("jump"), true);
  assert.equal(t.has("right"), true);

  // Menu/boon/cell/tale open clears all touch inputs so nothing ever gets stuck
  t.clear();
  assert.equal(t.steerId, null);
  assert.equal(t.has("right"), false);
  assert.equal(t.has("jump"), false);

  // CSS rules cover iOS callouts, landscape safe-area-inset-right/bottom, and scoped game canvas
  const css = fs.readFileSync(path.join(BREAKOUT_DIR, "campaign.module.css"), "utf8");
  assert.ok(css.includes("-webkit-touch-callout: none"), "missing -webkit-touch-callout: none");
  assert.ok(css.includes("--right-inset: max(3vw, env(safe-area-inset-right))"), "missing landscape right safe area");
  assert.ok(css.includes("--bottom-inset: max(16px, env(safe-area-inset-bottom))"), "missing landscape bottom safe area");
  assert.ok(css.includes(".root > canvas"), "game canvas rule should be scoped with direct child combinator");
  assert.ok(css.includes(".miniMap canvas"), "missing .miniMap canvas styling");
});

test("between() smoothly interpolates liquids, chaser, fast bolts, particles, corpses, lift, clawline, and restores exact state", () => {
  const g = new Run();
  g.panel = "play";
  g.abyssActive = true;
  g.venomActive = true;
  g.sphinxActive = true;
  g.abyssY = 5000;
  g.venomY = 6000;
  g.liftY = 4000;
  g.sphinxX = 1200;
  g.sphinxY = 1400;
  g.sphinxS = 300;
  g.surges = [{ x: 1000, at: g.time - 0.1, room: 120 }];
  const bx = g.x + 10, by = g.y - 34;
  const bolt = makeBolt({ kind: "shot", x: bx, y: by, dx: 0, dy: 0, r: 8, color: "#fff", life: 2, friendly: true });
  const part = { x: bx, y: by, vx: 0, vy: 0, life: 1, maxLife: 1, size: 4, color: "#fff", gravity: 0 };
  const foe = g.makeFoe("t-foe", "guard", bx + 80, g.y);
  const corpse = { foe, x: bx + 40, y: by, vx: 0, vy: 0, spin: 0, angle: 0.4, life: 1, floor: g.y };
  const claw = {
    phase: "cast" as const,
    dir: 1 as const,
    originX: bx,
    originY: by,
    tipX: bx + 20,
    tipY: by,
    targetX: bx + 600,
    targetY: by,
    gripY: by,
    kind: "air" as const,
    timer: 0.5,
    pluck: 0,
  };
  g.bolts = [bolt];
  g.particles = [part];
  g.enemies = [foe];
  g.corpses = [corpse];
  g.claw = claw;

  // Step once so `stood` and `prev*` snapshot the exact starting positions
  g.step({ dir: 0, jump: false, hit: false, cast: false, dash: false, heal: false });
  // Ensure entities survived and snapshot exact recorded previous positions on next step
  const prevAbyss = g.abyssY;
  const prevVenom = g.venomY;
  const prevLift = g.liftY;
  const prevSphinxX = g.sphinxX;
  const prevBoltX = bolt.x;
  const prevPartX = part.x;
  const prevCorpseX = corpse.x;
  const prevCorpseAngle = corpse.angle;
  const prevClawX = claw.tipX;
  const prevTaleTime = g.taleTime;
  const prevSurgeAt = g.surges[0].at;

  g.step({ dir: 0, jump: false, hit: false, cast: false, dash: false, heal: false });
  g.sphinxActive = true;
  g.abyssY = prevAbyss - 20;
  g.venomY = prevVenom - 16;
  g.liftY = prevLift - 12;
  g.sphinxX = prevSphinxX + 18;
  g.sphinxY = 1400;
  // Fast bolt moving 90 px in one tick (> old 48 px clamp, <= 140 px clamp)
  bolt.x = prevBoltX + 90;
  part.x = prevPartX + 24;
  corpse.x = prevCorpseX + 20;
  corpse.angle = prevCorpseAngle + 0.6;
  claw.tipX = prevClawX + 70;
  // Re-attach in case step cleared claw/bolt when reaching target
  if (!g.bolts.includes(bolt)) g.bolts.push(bolt);
  if (!g.particles.includes(part)) g.particles.push(part);
  if (!g.corpses.includes(corpse)) g.corpses.push(corpse);
  g.claw = claw;

  const endAbyss = g.abyssY;
  const endVenom = g.venomY;
  const endLift = g.liftY;
  const endSphinxX = g.sphinxX;
  const endBoltX = bolt.x;
  const endPartX = part.x;
  const endCorpseX = corpse.x;
  const endCorpseAngle = corpse.angle;
  const endClawX = claw.tipX;
  const endSurgeAt = g.surges[0].at;
  const endTaleTime = g.taleTime;

  let midAbyss = 0,
    midVenom = 0,
    midLift = 0,
    midSphinxX = 0,
    midBoltX = 0,
    midPartX = 0,
    midCorpseX = 0,
    midCorpseAngle = 0,
    midClawX = 0,
    midSurgeAt = 0,
    midTaleTime = 0;

  g.between(0.5, () => {
    midAbyss = g.abyssY;
    midVenom = g.venomY;
    midLift = g.liftY;
    midSphinxX = g.sphinxX;
    midBoltX = bolt.x;
    midPartX = part.x;
    midCorpseX = corpse.x;
    midCorpseAngle = corpse.angle;
    midClawX = claw.tipX;
    midSurgeAt = g.surges[0].at;
    midTaleTime = g.taleTime;
  });

  // Midpoint interpolation checks
  assert.ok(midAbyss > endAbyss && midAbyss < prevAbyss, "abyssY should interpolate between ticks");
  assert.ok(midVenom > endVenom && midVenom < prevVenom, "venomY should interpolate between ticks");
  assert.ok(midLift > endLift && midLift < prevLift, "liftY should interpolate between ticks");
  assert.ok(midSphinxX > prevSphinxX && midSphinxX < endSphinxX, "sphinxX should interpolate between ticks");
  assert.ok(midBoltX > prevBoltX && midBoltX < endBoltX, `fast bolt (90px/tick) should interpolate, got ${midBoltX}`);
  assert.ok(midPartX > prevPartX && midPartX < endPartX, "particle should interpolate");
  assert.ok(midCorpseX > prevCorpseX && midCorpseX < endCorpseX, "corpse x should interpolate");
  assert.ok(midCorpseAngle > prevCorpseAngle && midCorpseAngle < endCorpseAngle, "corpse angle should interpolate");
  assert.ok(midClawX > prevClawX && midClawX < endClawX, "clawline tip should interpolate");
  assert.ok(midSurgeAt > endSurgeAt && prevSurgeAt <= endSurgeAt, "surge timing should interpolate");
  assert.ok(midTaleTime < endTaleTime && prevTaleTime <= endTaleTime, "liquid wave phase should interpolate");

  // Exact restoration after paint() returns
  assert.equal(g.abyssY, endAbyss);
  assert.equal(g.venomY, endVenom);
  assert.equal(g.liftY, endLift);
  assert.equal(g.sphinxX, endSphinxX);
  assert.equal(bolt.x, endBoltX);
  assert.equal(part.x, endPartX);
  assert.equal(corpse.x, endCorpseX);
  assert.equal(corpse.angle, endCorpseAngle);
  assert.equal(claw.tipX, endClawX);
  assert.equal(g.surges[0].at, endSurgeAt);
  assert.equal(g.taleTime, endTaleTime);

  // Restoration still happens if paint() throws
  assert.throws(() => {
    g.between(0.5, () => {
      throw new Error("boom");
    });
  }, /boom/);
  assert.equal(g.abyssY, endAbyss);
  assert.equal(g.taleTime, endTaleTime);
});

test("HUD and MiniMap keys stay constant while idle and update immediately on any visible change", () => {
  const g = new Run();
  const tr = createHudTrack();
  const idle = { dir: 0, jump: false, hit: false, cast: false, dash: false, heal: false };

  // Advance 5 seconds so initial zone/haki fade-out and spawn toast settle
  for (let i = 0; i < 300; i++) g.step(idle);

  const hudBase = hudSnapshotKey(g, tr, false);
  const mapBase = miniMapKey(g);
  let hudChanges = 0;
  let mapChanges = 0;
  for (let i = 0; i < 120; i++) {
    g.step(idle);
    if (hudSnapshotKey(g, tr, false) !== hudBase) hudChanges++;
    if (miniMapKey(g) !== mapBase) mapChanges++;
  }
  assert.equal(hudChanges, 0, "HUD key must stay constant during 2s of idle play");
  assert.equal(mapChanges, 0, "MiniMap key must stay constant during 2s of idle play");

  // Taking damage changes HUD key immediately
  g.invuln = 0;
  g.grace = 0;
  g.damage(1);
  assert.notEqual(hudSnapshotKey(g, tr, false), hudBase);

  // Moving or facing left changes MiniMap key immediately
  g.face = -1;
  assert.notEqual(miniMapKey(g), mapBase);
});

test("a second finger on Jump is a second press, and lifting one keeps it held", () => {
  const t = new TouchTracker();
  assert.equal(t.buttonDown(1, "jump"), true);
  assert.equal(t.buttonDown(2, "jump"), true);
  t.buttonUp(1);
  assert.equal(t.has("jump"), true);
  t.buttonUp(2);
  assert.equal(t.has("jump"), false);
});

test("the game starts when the browser blocks site storage", () => {
  const was = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, get() { throw new Error("SecurityError"); } });
  try {
    assert.equal(new AdaptiveScale().cap, 1.75);
  } finally {
    if (was) Object.defineProperty(globalThis, "sessionStorage", was);
    else delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
  }
});
