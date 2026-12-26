import assert from "node:assert/strict";
import test from "node:test";
import { Drums, DrumsMind, war, type Beat } from "../../src/app/play/davy/bouts/drums";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { fair } from "./fair";

// Slow to start on purpose: nobody should have to catch the first beat cold.
fair({ Game: Drums, Rival: DrumsMind }, { longest: 90 });

/** Left leads `phrase`, then right answers with `reply`, every stroke `late` seconds off the beat. */
function exchange(phrase: Beat[], reply: Beat[], late = 0) {
  const bout = new Drums({ seed: "rules" });
  bout.live = true;
  bout.leader = 0;
  const cues: string[] = [];
  const tick = (left: Partial<Pad> = {}, right: Partial<Pad> = {}) => {
    bout.step([{ ...idlePad(), ...left }, { ...idlePad(), ...right }]);
    cues.push(...bout.cues.map((c) => c.kind));
    bout.cues.length = 0;
  };
  while (bout.phase === "breath") tick();
  const play = (beats: Beat[], side: 0 | 1, off: number) => {
    const phase = bout.phase;
    while (bout.phase === phase && bout.turn === 0) {
      const at = bout.t - off,
        i = Math.round(at / bout.step1);
      const on = i >= 0 && i < war.steps && at >= i * bout.step1 && at < i * bout.step1 + 0.04;
      const pad = on && beats[i] ? (beats[i] === 1 ? { a: true } : { b: true }) : {};
      if (side) tick({}, pad);
      else tick(pad);
    }
  };
  play(phrase, 0, 0);
  play(reply, 1, late);
  return { bout, cues };
}
const riff: Beat[] = [1, 0, 0, 2, 0, 0, 1, 0];

test("an exact echo is flawless, and buys a note", () => {
  const { bout, cues } = exchange(riff, riff, 0.01);
  assert.ok(cues.includes("flawless"));
  assert.equal(bout.bonus[1], 1);
});
test("75 ms late still counts, 130 ms does not", () => {
  assert.equal(exchange(riff, riff, 0.075).bout.score[0], 0);
  assert.equal(exchange(riff, riff, 0.13).bout.score[0], 1);
});
test("two slips break an echo and one does not", () => {
  assert.equal(exchange(riff, [1, 0, 0, 1, 0, 0, 1, 0]).bout.score[0], 0);
  assert.equal(exchange(riff, [2, 0, 0, 1, 0, 0, 1, 0]).bout.score[0], 1);
});
test("a lead cannot hold more notes than its budget", () => {
  const { cues } = exchange([1, 1, 1, 1, 1, 1, 1, 1], []);
  assert.equal(cues.filter((k) => k === "note").length, war.notes[0]);
});
test("off-beat tricks wear off when they are all you play", () => {
  const mind = new DrumsMind(new Drums({ seed: "ear" }), 1, 0.94, { bold: 0.5, patient: 0.5, sly: 0.5 }, "ear") as unknown as { weight(p: Beat[]): number; recall(p: Beat[]): Beat[] };
  const trick: Beat[] = [0, 1, 0, 2, 0, 1, 0, 2], first = mind.weight(trick);
  mind.recall([0, 2, 0, 1, 0, 2, 0, 0]);
  mind.recall([0, 1, 0, 1, 0, 2, 0, 1]);
  assert.ok(mind.weight(trick) < first * 0.85);
});
test("there is time to find the pulse, and to breathe before an answer", () => {
  const bout = new Drums({ seed: "slow" });
  bout.live = true;
  while (bout.phase === "breath") bout.step([idlePad(), idlePad()]);
  assert.ok(bout.time > 5, `first lead after ${bout.time}`);
  const { bout: played } = exchange([1, 0, 0, 0, 1, 0, 0, 0], []);
  assert.ok(played.time > 5 + war.handover * played.beat);
});
