import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { surface } from "../src/app/play/escape/breakout/footing";
import { setAct } from "../src/app/play/escape/breakout/foes";
import { Run, type Controls } from "../src/app/play/escape/breakout/run";
import { combatAudio, type Play, type Voice, type VoiceOpts } from "../src/app/play/escape/breakout/voices";
import type { Platform } from "../src/app/play/escape/breakout/world";

function tick(g: Run, a: Partial<Controls> = {}) {
  g.step({ dir: 0, jump: false, hit: false, cast: false, ...a });
}

function makeRecorder() {
  const played: Array<{ name: Voice; opts?: VoiceOpts }> = [];
  const stopped: Voice[] = [];
  const play: Play = ((name: Voice, opts?: VoiceOpts) => {
    played.push({ name, opts });
  }) as Play;
  play.stop = (name: Voice) => {
    stopped.push(name);
  };
  play.stopAllLoops = () => {
    stopped.push("heal:charge", "soar:charge", "strike:charge", "foley:wallSlide", "foley:updraft");
  };
  return { play, played, stopped };
}

test("footing surface distinguishes wood, stone, steel/iron, snow, ice, and moss accurately", () => {
  const arch: Platform = { x: 0, y: 0, w: 120, h: 24, kind: "ledge", style: "archBridge" };
  const crumble: Platform = { x: 0, y: 0, w: 120, h: 24, kind: "crumble" };
  const flip: Platform = { x: 0, y: 0, w: 120, h: 24, kind: "flip" };
  const truss: Platform = { x: 0, y: 0, w: 120, h: 24, kind: "ledge", style: "truss" };
  const crystal: Platform = { x: 0, y: 0, w: 120, h: 24, kind: "ledge", style: "crystal" };

  assert.equal(surface("dock"), "wood");
  assert.equal(surface("newkama"), "wood");
  assert.equal(surface("dock", arch), "stone");
  assert.equal(surface("alert", crumble), "stone");
  assert.equal(surface("freezing", flip), "iron");
  assert.equal(surface("dock", truss), "iron");
  assert.equal(surface("freezing"), "snow");
  assert.equal(surface("freezing", crystal), "ice");
  assert.equal(surface("beast"), "moss");
  assert.equal(surface("beast", arch), "stone");
});

test("combatAudio voices wind:rise, boss death silence/sim-clock die:boss, boss refuse, hero death, and cancellable charges", () => {
  const rec = makeRecorder();
  const ca = combatAudio(rec.play);
  const g = new Run();
  g.teleport(320, 560);
  g.enemies = [];

  // 1. Alert is synthesized (handled by combatAudio)
  assert.equal(ca.cue("alert", g), true);
  assert.equal(rec.played.at(-1)?.name, "alert");

  // 2. Crate smash (hit with no enemy hitAt===g.time) -> foley:crate
  assert.equal(ca.cue("hit", g), true);
  assert.equal(rec.played.at(-1)?.name, "foley:crate");

  // 3. Lever outside arena -> foley:lever; inside arena -> gate
  assert.equal(ca.cue("shutter", g), true);
  assert.equal(rec.played.at(-1)?.name, "foley:lever");
  g.activeArena = { id: "test", x: 0, y: 0, w: 400, h: 400, waves: [] } as unknown as Run["activeArena"];
  assert.equal(ca.cue("shutter", g), true);
  assert.equal(rec.played.at(-1)?.name, "gate");
  g.activeArena = undefined;

  // 4. Boss death: silence, postureBreak -> boss:break, hit crackles gated behind 0.48s, die:boss on sim clock >= 0.52s
  rec.played.length = 0;
  const boss = g.enter("bull", 420, 560, "pit");
  boss.rose = 1; // already used refuse
  setAct(boss, "dying", 2.1, "wind");
  ca.watch(g);
  assert.ok(rec.played.some((p) => p.name === "silence"), "boss dying must trigger silence");
  assert.equal(ca.cue("postureBreak", g), true);
  assert.ok(rec.played.some((p) => p.name === "boss:break"), "dying postureBreak must emit boss:break");

  // Sparkle hit at clock=0.20s must be swallowed (no soundBank fallthrough, no crack:boss yet)
  rec.played.length = 0;
  boss.clock = 0.2;
  assert.equal(ca.cue("hit", g), true);
  assert.equal(rec.played.length, 0, "no crackle during 480ms silence window");

  // Sparkle hit at clock=0.50s emits quiet crack:boss
  boss.clock = 0.5;
  assert.equal(ca.cue("hit", g), true);
  assert.equal(rec.played.at(-1)?.name, "crack:boss");

  // Simulation clock reaches 0.54s -> die:boss fires synchronously (no setTimeout)
  boss.clock = 0.54;
  ca.watch(g);
  assert.ok(rec.played.some((p) => p.name === "die:boss"), "die:boss must fire on sim clock >= 0.52s");

  // 5. Boss refuse: bull with rose===0 at 0 HP must NOT play impact:kill; entering down plays boss:refuse
  rec.played.length = 0;
  g.enemies = [];
  const bull = g.enter("bull", 420, 560, "pit");
  bull.rose = 0;
  bull.hp = 0;
  bull.hitAt = g.time;
  assert.equal(ca.cue("hit", g), true);
  assert.ok(!rec.played.some((p) => p.name === "impact:kill"), "must suppress fake impact:kill before refuse()");
  bull.rose = 1;
  setAct(bull, "down", 1.5, "wind");
  ca.watch(g);
  assert.ok(rec.played.some((p) => p.name === "boss:refuse"), "refuse down must play boss:refuse");
  setAct(bull, "rise", 0.9, "wind");
  ca.watch(g);
  assert.ok(rec.played.some((p) => p.name === "boss:rise"), "refuse rise must play boss:rise");

  // 6. Cancellable heal:charge & soar:charge
  rec.played.length = 0;
  rec.stopped.length = 0;
  g.enemies = [];
  g.focus = 0.2;
  ca.watch(g);
  assert.ok(rec.played.some((p) => p.name === "heal:charge"));
  g.focus = 0;
  ca.watch(g);
  assert.ok(rec.stopped.includes("heal:charge"), "cancelling heal must stop heal:charge");

  assert.equal(ca.cue("soarCharge", g), true);
  assert.ok(rec.played.some((p) => p.name === "soar:charge"));
  g.soarCharge = 0;
  g.soar = 0;
  ca.watch(g);
  assert.ok(rec.stopped.includes("soar:charge"), "cancelling soar must stop soar:charge");

  // 7. Hero death plays die:hero and stops on respawn
  rec.played.length = 0;
  rec.stopped.length = 0;
  g.hp = 0;
  g.dying = 0.95;
  assert.equal(ca.cue("hurt", g), true);
  assert.equal(rec.played.at(-1)?.name, "die:hero");
  g.dying = 0;
  ca.watch(g);
  assert.ok(rec.stopped.includes("die:hero"), "respawn must stop die:hero tail");
});

test("Tale dialogue voice blips throttle cleanly and honour reduced motion (taleCalm)", () => {
  const rec = makeRecorder();
  const ca = combatAudio(rec.play);
  const g = new Run();
  g.tellStories();
  g.taleCalm = false;
  g.tell("hell:1");
  for (let i = 0; i < 45; i++) {
    tick(g);
    ca.watch(g);
  }
  const blips = rec.played.filter((p) => p.name === "ui:voice");
  assert.ok(blips.length >= 2 && blips.length <= 6, `expected throttled voice blips, got ${blips.length}`);

  // With reduced motion (taleCalm=true), zero voice blips fire
  const recCalm = makeRecorder();
  const caCalm = combatAudio(recCalm.play);
  const gCalm = new Run();
  gCalm.tellStories();
  gCalm.taleCalm = true;
  gCalm.tell("hell:1");
  for (let i = 0; i < 45; i++) {
    tick(gCalm);
    caCalm.watch(gCalm);
  }
  assert.equal(recCalm.played.filter((p) => p.name === "ui:voice").length, 0);
});

test("offline audio metrics meet clipping, variation, ducking, room-tone, and footstep bars", () => {
  const metricsPath = path.join(process.cwd(), "vis", "audio-metrics.json");
  if (!fs.existsSync(metricsPath)) return;
  const m = JSON.parse(fs.readFileSync(metricsPath, "utf8"));

  // 1. wind:rise is audible and completes before shortest 360 ms wind-up
  const rise = m.voiceResults["wind:rise"];
  assert.ok(rise && rise.peakDb > -24 && rise.lengthMs >= 140 && rise.lengthMs <= 360, `bad wind:rise: ${JSON.stringify(rise)}`);

  // 2. Zero bit-identical cues across voices and soundBank
  for (const [k, v] of Object.entries<any>(m.voiceResults)) {
    if (k.endsWith(":finisher")) continue;
    assert.equal(v.identical, false, `voice ${k} repeated identically`);
  }
  for (const [k, v] of Object.entries<any>(m.soundResults)) {
    assert.equal(v.identical, false, `soundBank ${k} repeated identically`);
  }

  // 3. Nothing clips even with 10 simultaneous cues (peak < -1.0 dBFS)
  assert.ok(m.checks?.tenCuesAtOnce?.trueStereoPeakDb < -1.0, `10-cue peak clipped: ${m.checks?.tenCuesAtOnce?.trueStereoPeakDb}`);

  // 4. Blows duck the music
  assert.ok(m.checks?.ducking?.duckDeltaDb <= -2.0, `insufficient blow ducking: ${m.checks?.ducking?.duckDeltaDb} dB`);

  // 5. All 5 required footstep surfaces exist, differ spectrally, decay cleanly (<300 ms), and survive hush
  const centroids = new Set<number>();
  for (const surf of ["wood", "stone", "steel", "snow", "moss"]) {
    const runM = m.footstepResults[`${surf}_step_run`];
    const landM = m.footstepResults[`${surf}_land_hard`];
    assert.ok(runM && runM.peakDb > -32 && runM.lengthMs < 300, `bad ${surf}_step_run: ${JSON.stringify(runM)}`);
    assert.ok(landM && landM.peakDb > runM.peakDb, `${surf} hard landing should be louder than run`);
    centroids.add(Math.round(runM.centroidHz / 50));
  }
  assert.ok(centroids.size >= 4, "footstep surfaces must differ spectrally");
  assert.ok(m.footstepResults.stone_land_hush.rmsDb > -32, `footsteps collapsed during hush: ${m.footstepResults.stone_land_hush.rmsDb}`);

  // 6. Room tones calibrated tightly (no 33 dB spread)
  const roomRms = Object.values<any>(m.roomToneResults).map((r) => r.rmsDb);
  const spread = Math.max(...roomRms) - Math.min(...roomRms);
  assert.ok(spread < 9, `room tone spread too wide: ${spread.toFixed(1)} dB`);
});
