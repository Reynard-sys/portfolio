import assert from "node:assert/strict";
import test from "node:test";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { Draw, DrawMind, duel } from "../../src/app/play/davy/bouts/draw";
import { fair } from "./fair";

fair({ Game: Draw, Rival: DrawMind }, { more: { twitchy: (t) => ({ b: t % 0.7 < 0.05, a: t % 2.9 > 2.8 }) } });

const start = (seed = "r") => {
  const bout = new Draw({ seed });
  bout.live = true;
  const go = (a: Partial<Pad> = {}, b: Partial<Pad> = {}, n = 1) => {
    for (let i = 0; i < n; i++) bout.step([{ ...idlePad(), ...a }, { ...idlePad(), ...b }]);
  };
  const until = (phase: Draw["phase"]) => {
    for (let i = 0; bout.phase !== phase; i++) {
      assert.ok(i < 4000, "never reached " + phase);
      go();
    }
  };
  return { bout, go, until };
};
test("one early draw is only a strike, the second loses the round", () => {
  const { bout, go, until } = start();
  until("hush");
  go({ a: true });
  assert.equal(bout.men[0].strikes, 1);
  assert.deepEqual(bout.score, [0, 0]);
  until("hush");
  go({ a: true });
  assert.deepEqual(bout.score, [0, 1]);
});
test("the faster hand takes the round and both times are kept", () => {
  const { bout, go, until } = start();
  until("signal");
  go({}, {}, 20);
  go({ a: true }, {}, 6);
  go({ a: true }, { a: true }, 60);
  assert.deepEqual(bout.score, [1, 0]);
  const [a, b] = bout.men.map((m) => m.took!);
  assert.ok(a < b && b - a < 0.1, `${a} ${b}`);
});
test("a twitch with the signal on top of it makes you late", () => {
  const time = (twitch: boolean) => {
    const { bout, go, until } = start();
    until("signal");
    if (twitch) go({ b: true }, {}, 4);
    else go({}, {}, 4);
    go({ a: true }, {}, 60);
    return bout.men[0].took ?? 0;
  };
  assert.ok(time(true) > time(false) + 0.15);
  assert.ok(duel.twitch < 0.35);
});
test("no rival ever draws faster than a person could", () => {
  let fastest = 9;
  for (let i = 0; i < 30; i++) {
    const bout = new Draw({ seed: "fast" + i }), even = { bold: 1, patient: 0, sly: 0 };
    const mind = new DrawMind(bout, 1, 1, even, "m" + i);
    bout.live = true;
    while (!bout.verdict && bout.time < 90) {
      bout.step([idlePad(), mind.think()]);
      if (bout.phase === "slash" && bout.men[1].took !== null && bout.men[1].act === "win") fastest = Math.min(fastest, bout.men[1].took - duel.blade);
    }
  }
  assert.ok(fastest > 0.19, String(fastest));
});
test("a Captain's hand stays human, and two twitches a round soon stop fooling it", () => {
  const mind = new DrawMind(new Draw({ seed: "hand" }), 1, 0.94, { bold: 0.5, patient: 0.5, sly: 0.5 }, "hand") as unknown as { hand(): number };
  const times = Array.from({ length: 801 }, () => mind.hand()).sort((a, b) => a - b);
  assert.ok(times[400] >= 0.26, `${times[400]}`);
  let wins = 0;
  for (let i = 0; i < 40; i++) {
    const bout = new Draw({ seed: "twitch" + i }), rival = new DrawMind(bout, 1, 0.94, { bold: 0.5, patient: 0.5, sly: 0.5 }, "t" + i);
    bout.live = true;
    while (!bout.verdict) {
      const on = (at: number) => bout.t >= at && bout.t < at + 0.05;
      bout.step([{ ...idlePad(), a: bout.phase === "signal" && on(0.275), b: bout.phase === "hush" && (on(1.25) || on(1.9)) }, rival.think()]);
    }
    if (bout.verdict.winner === 0) wins++;
  }
  assert.ok(wins < 24, `${wins} of 40`);
});
