import assert from "node:assert/strict";
import { test } from "node:test";
import { Run } from "../src/app/play/escape/breakout/run";
import {
  buildKeyLookup,
  controlRows,
  countConflicts,
  DEFAULT_ASSIST,
  DEFAULT_KEYS,
  DEFAULT_PAD,
  defaultOptions,
  effectiveReduce,
  findKeyConflicts,
  findPadConflicts,
  formatBoonHow,
  isAssistActive,
  loadOptions,
  OPTIONS_KEY,
  OPTIONS_VERSION,
  readOptions,
  RemappedGamepad,
  saveOptions,
} from "../src/app/play/escape/breakout/options";
import type { GamepadLike } from "../src/app/play/escape/gamepad";

function makePad(pressed: number[] = [], axes: number[] = [0, 0]): GamepadLike {
  return {
    id: "Test Pad",
    index: 0,
    connected: true,
    mapping: "standard",
    axes,
    buttons: Array.from({ length: 16 }, (_, i) => ({
      pressed: pressed.includes(i),
      value: pressed.includes(i) ? 1 : 0,
    })),
  };
}

test("default options start with assist off, versioned schema, and zero conflicts", () => {
  const opts = defaultOptions();
  assert.equal(opts.version, OPTIONS_VERSION);
  assert.deepEqual(opts.assist, DEFAULT_ASSIST);
  assert.equal(isAssistActive(opts.assist), false);
  assert.equal(opts.reduceMotion, "system");
  assert.equal(opts.shake, 1);
  assert.equal(opts.flash, 1);
  assert.equal(opts.music, 1);
  assert.equal(opts.sfx, 1);
  assert.equal(opts.dangerCues, true);
  assert.deepEqual(countConflicts(opts), { keys: 0, pad: 0 });
});

test("options persist with version to storage and survive corrupt or tampered payloads", () => {
  const bag = new Map<string, string>();
  const storage = {
    getItem: (k: string) => bag.get(k) ?? null,
    setItem: (k: string, v: string) => {
      bag.set(k, v);
    },
  };

  const custom = defaultOptions();
  custom.keys.jump = "KeyW";
  custom.pad.jump = 3;
  custom.assist = { speed: 0.85, extraHearts: 2, graceScale: 1.5, chaseScale: 0.8 };
  custom.reduceMotion = "on";
  custom.shake = 0.5;
  custom.flash = 0.25;
  custom.music = 0.7;
  custom.sfx = 0.6;
  custom.dangerCues = false;

  assert.equal(saveOptions(custom, storage), true);
  const raw = bag.get(OPTIONS_KEY);
  assert.ok(raw && JSON.parse(raw).version === OPTIONS_VERSION);
  assert.deepEqual(loadOptions(storage), custom);

  // Completely corrupt payloads fall back cleanly to defaults
  for (const bad of [null, "", "{", "[]", "42", JSON.stringify({ version: 99, shake: 0 })]) {
    assert.deepEqual(readOptions(bad), defaultOptions());
  }

  // Partially corrupt / out-of-range payloads clamp and keep valid fields
  const sanitized = readOptions(
    JSON.stringify({
      version: 1,
      keys: { jump: "Escape", hit: "bad code!", parry: "KeyP", __proto__: { polluted: true } },
      pad: { jump: 99, hit: -1, parry: 3 },
      assist: { speed: 0.2, extraHearts: 12, graceScale: 9, chaseScale: 0.1 },
      reduceMotion: "bogus",
      shake: -5,
      flash: 4,
      music: Number.NaN,
      sfx: 0.4,
      dangerCues: "yes",
    }),
  );
  assert.equal(sanitized.keys.jump, DEFAULT_KEYS.jump, "Escape cannot be bound as an action");
  assert.equal(sanitized.keys.hit, DEFAULT_KEYS.hit, "invalid key codes fall back to default");
  assert.equal(sanitized.keys.parry, "KeyP", "valid remapped keys survive");
  assert.equal(sanitized.pad.jump, DEFAULT_PAD.jump);
  assert.equal(sanitized.pad.hit, DEFAULT_PAD.hit);
  assert.equal(sanitized.pad.parry, 3);
  assert.equal(sanitized.assist.speed, 0.7);
  assert.equal(sanitized.assist.extraHearts, 4);
  assert.equal(sanitized.assist.graceScale, 2);
  assert.equal(sanitized.assist.chaseScale, 0.65);
  assert.equal(sanitized.reduceMotion, "system");
  assert.equal(sanitized.shake, 0);
  assert.equal(sanitized.flash, 1);
  assert.equal(sanitized.music, 1);
  assert.equal(sanitized.sfx, 0.4);
  assert.equal(sanitized.dangerCues, true);

  // Storage throwing errors never crashes
  const broken = {
    getItem: () => {
      throw new Error("denied");
    },
    setItem: () => {
      throw new Error("quota");
    },
  };
  assert.deepEqual(loadOptions(broken), defaultOptions());
  assert.equal(saveOptions(custom, broken), false);
});

test("keyboard and gamepad remapping reports conflicts and overrides default alternates", () => {
  const keys = { ...DEFAULT_KEYS, jump: "KeyZ", cast: "KeyZ" };
  const kc = findKeyConflicts(keys);
  assert.deepEqual(kc.jump, ["cast"]);
  assert.deepEqual(kc.cast, ["jump"]);
  assert.deepEqual(kc.hit, []);

  // Rebinding jump to KeyZ (formerly an alternate for parry) removes KeyZ from parry
  const lookup = buildKeyLookup({ ...DEFAULT_KEYS, jump: "KeyZ" });
  assert.deepEqual(lookup.get("KeyZ"), ["jump"]);
  assert.deepEqual(lookup.get("KeyE"), ["parry"]);
  assert.deepEqual(lookup.get("ArrowLeft"), ["left"]);

  const pad = { ...DEFAULT_PAD, jump: 5, cast: 5 };
  const pc = findPadConflicts(pad);
  assert.deepEqual(pc.jump, ["cast"]);
  assert.deepEqual(pc.cast, ["jump"]);
  assert.equal(countConflicts({ keys, pad }).keys, 2);
  assert.equal(countConflicts({ keys, pad }).pad, 2);
});

test("RemappedGamepad honors custom button bindings and captures live button presses", () => {
  const tracker = new RemappedGamepad();
  const customPad = { ...DEFAULT_PAD, jump: 3, parry: 0 };

  // Connect idle pad first so initial sync emits no phantom taps
  const init = tracker.poll([makePad([])], customPad);
  assert.equal(init.connected, true);
  assert.equal(init.capturedButton, null);

  // Press button 3 (Y): fires remapped jump and reports capturedButton = 3
  const p1 = tracker.poll([makePad([3])], customPad);
  assert.equal(p1.capturedButton, 3);
  assert.equal(p1.justPressed.jump, true);
  const input1 = tracker.consumeGameplayInput();
  assert.equal(input1.jump, true);
  assert.equal(input1.jumpHeld, true);

  // Holding button 3 does not re-capture or re-tap
  const p2 = tracker.poll([makePad([3])], customPad);
  assert.equal(p2.capturedButton, null);
  assert.equal(p2.justPressed.jump, false);

  // Pressing button 0 (A) fires remapped parry in gameplay while keeping menuConfirm usable
  const p3 = tracker.poll([makePad([0])], customPad);
  assert.equal(p3.justPressed.parry, true);
  assert.equal(p3.menuConfirm, true);
  assert.equal(tracker.consumeGameplayInput().parry, true);
});

test("assist multipliers default to 1 and scale extra hearts, grace, and chases cleanly in Run", () => {
  const base = new Run();
  assert.deepEqual(base.assist, DEFAULT_ASSIST);
  assert.equal(base.maxHP, 6);
  assert.equal(base.hp, 6);

  // Extra hearts add and clamp cleanly
  base.setAssist({ extraHearts: 3 });
  assert.equal(base.maxHP, 9);
  assert.equal(base.hp, 9);
  base.setAssist({ extraHearts: 0 });
  assert.equal(base.maxHP, 6);
  assert.equal(base.hp, 6);

  // Post-hit invulnerability scales with graceScale (1 by default)
  const normal = new Run();
  normal.invuln = 0;
  normal.grace = 0;
  normal.damage(1);
  assert.equal(normal.invuln, 1.3);

  const assisted = new Run();
  assisted.setAssist({ graceScale: 2 });
  assisted.invuln = 0;
  assisted.grace = 0;
  assisted.damage(1);
  assert.equal(assisted.invuln, 2.6);

  // Slower chases scale rising Venom speed by chaseScale
  const fastRun = new Run();
  const calmRun = new Run();
  calmRun.setAssist({ chaseScale: 0.65 });
  for (const r of [fastRun, calmRun]) {
    r.mark("Flame");
    r.teleport(7600, 12800);
    r.respite = 0;
    r.invuln = 99;
    r.grace = 0;
    // Wake the shaft venom chase
    r.step({ dir: 0, jump: false, hit: false, cast: false, dash: false, heal: false });
    r.venomY = r.y + 220;
  }
  const startY = fastRun.venomY;
  // Single tick from identical gap scales by exact chaseScale (0.65)
  fastRun.step({ dir: 0, jump: false, hit: false, cast: false, dash: false, heal: false });
  calmRun.step({ dir: 0, jump: false, hit: false, cast: false, dash: false, heal: false });
  const tickFast = startY - fastRun.venomY;
  const tickCalm = startY - calmRun.venomY;
  assert.ok(tickFast > 0.5, `expected venom to rise on first tick, got ${tickFast}`);
  assert.ok(Math.abs(tickCalm / tickFast - 0.65) < 0.01, `expected exact 0.65x tick ratio, got ${tickCalm / tickFast}`);

  for (let i = 0; i < 59; i++) {
    fastRun.step({ dir: 0, jump: false, hit: false, cast: false, dash: false, heal: false });
    calmRun.step({ dir: 0, jump: false, hit: false, cast: false, dash: false, heal: false });
  }
  const fastRise = startY - fastRun.venomY;
  const calmRise = startY - calmRun.venomY;
  assert.ok(calmRise < fastRise * 0.85, `expected calm chase (${calmRise}) clearly slower than normal (${fastRise})`);
});

test("reduced motion override and dynamic controls page reflect the player's own keys", () => {
  assert.equal(effectiveReduce("system", true), true);
  assert.equal(effectiveReduce("system", false), false);
  assert.equal(effectiveReduce("on", false), true);
  assert.equal(effectiveReduce("off", true), false);

  const opts = defaultOptions();
  opts.keys.jump = "KeyZ";
  opts.keys.hit = "KeyX";
  opts.keys.claw = "KeyF";
  opts.keys.cast = "KeyV";
  opts.keys.down = "ArrowDown";
  opts.keys.up = "ArrowUp";
  opts.pad.jump = 2; // X
  opts.pad.claw = 4; // LB

  const rows = controlRows(opts);
  const byName = Object.fromEntries(rows.map((r) => [r.name, r]));
  assert.equal(byName["Jump · hold for height"].key, "Z");
  assert.equal(byName["Jump · hold for height"].pad, "X");
  assert.equal(byName["Pogo (Foes / Saws / Watch snails)"].key, "↓ + X");
  assert.equal(byName["Clawline (Horizontal)"].key, "F");
  assert.equal(byName["Clawline (Horizontal)"].pad, "LB");
  assert.equal(byName["Silk Soar · hold until it launches"].key, "Hold ↑ + F");
  assert.equal(byName["Dive in air"].key, "↓ + V");
  assert.equal(formatBoonHow("Stretch", 0, opts), "F");
  assert.equal(formatBoonHow("Stretch", 1, opts), "LB");
  assert.equal(formatBoonHow("Double", 0, opts), "In the air: Z");
});

test("options sanitization strips prototype keys and keeps every remapped action reachable", () => {
  const polluted = JSON.parse(
    '{"version":1,"keys":{"__proto__":{"polluted":true},"pause":"KeyP","minimap":"KeyN"},"pad":{"__proto__":{"polluted":true},"pause":8,"minimap":9}}',
  );
  const opts = readOptions(JSON.stringify(polluted));
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(opts.keys.pause, "KeyP");
  assert.equal(opts.keys.minimap, "KeyN");
  assert.equal(opts.pad.pause, 8);
  assert.equal(opts.pad.minimap, 9);

  // Every control row has non-empty key and pad display strings so keyboard & pad guides stay readable
  const rows = controlRows(opts);
  assert.ok(rows.length >= 10);
  for (const row of rows) {
    assert.ok(row.name.length > 0 && row.key.length > 0 && row.pad.length > 0, `empty control row: ${JSON.stringify(row)}`);
  }
});
