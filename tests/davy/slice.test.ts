import assert from "node:assert/strict";
import test from "node:test";
import { Slice, SliceMind, deck } from "../../src/app/play/davy/bouts/slice";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { fair } from "./fair";

fair(
  { Game: Slice, Rival: SliceMind },
  {
    shortest: 18,
    longest: 62,
    more: {
      holdB: () => ({ b: true }),
      heavySpam: (t) => ({ a: t % 0.65 < 0.3 }),
      fastAlt: (t) => ({ a: t % 0.24 < 0.05, b: (t + 0.12) % 0.24 < 0.05 }),
    },
  },
);

const run = (bout: Slice, ticks: number, pads: [Partial<Pad>, Partial<Pad>] = [{}, {}]) => {
  for (let i = 0; i < ticks; i++) {
    bout.step([{ ...idlePad(), ...pads[0] }, { ...idlePad(), ...pads[1] }]);
  }
};

test("both sides receive the same mirrored stream", () => {
  const bout = new Slice({ seed: "mirror-stream" });
  bout.live = true;
  run(bout, 360);
  const left = bout.items.filter((it) => it.side === 0 && !it.sent);
  const right = bout.items.filter((it) => it.side === 1 && !it.sent);
  assert.ok(left.length > 0, "expected stream items");
  assert.equal(left.length, right.length);
  for (let i = 0; i < left.length; i++) {
    assert.equal(left[i].kind, right[i].kind);
    assert.equal(left[i].lane, right[i].lane);
    assert.ok(Math.abs(bout.ahead(bout.men[0], left[i].x) - bout.ahead(bout.men[1], right[i].x)) < 0.01);
  }
});

test("A cuts high, B cuts low, and wrong height whiffs", () => {
  const bout = new Slice({ seed: "heights" });
  bout.live = true;
  // Advance until the first high barrel is inside side 0's reach.
  while (!bout.items.some((it) => it.side === 0 && it.lane === "high" && bout.ahead(bout.men[0], it.x) < 105)) {
    run(bout, 1);
  }
  const firstId = bout.items.find((it) => it.side === 0 && it.lane === "high")!.id;
  // Wrong height (B = low) should not cut the high barrel.
  run(bout, 4, [{ b: true }, {}]);
  run(bout, 4);
  assert.ok(bout.items.some((it) => it.id === firstId && it.alive), "low cut should not hit high object");

  // Wait for recovery, then cut high (A) cleanly.
  const bout2 = new Slice({ seed: "heights" });
  bout2.live = true;
  while (!bout2.items.some((it) => it.side === 0 && it.lane === "high" && bout2.ahead(bout2.men[0], it.x) < 105)) {
    run(bout2, 1);
  }
  const targetId = bout2.items.find((it) => it.side === 0 && it.lane === "high")!.id;
  run(bout2, 4, [{ a: true }, {}]);
  run(bout2, 4);
  assert.ok(!bout2.items.some((it) => it.id === targetId), "high cut should slice high object");
});

test("lit keg is safe when left alone and costs a heart when cut", () => {
  const safe = new Slice({ seed: "keg-rule" });
  safe.live = true;
  // Wait for wave 2 lit keg to spawn.
  while (!safe.items.some((it) => it.side === 0 && it.kind === "keg")) run(safe, 1);
  // Keep side 0 hearts fixed at 5 before the keg arrives by replacing earlier non-kegs.
  for (const it of safe.items) if (it.side === 0 && it.kind !== "keg") it.alive = false;
  safe.men[0].hearts = deck.hearts;
  const keg = safe.items.find((it) => it.side === 0 && it.kind === "keg")!;
  while (keg.alive && !keg.passed) run(safe, 1);
  assert.equal(keg.passed, true, "uncut keg should pass safely");
  assert.equal(safe.men[0].hearts, deck.hearts, "passing keg must not cost a heart");

  // Now cut the same keg and confirm it explodes.
  const boom = new Slice({ seed: "keg-rule" });
  boom.live = true;
  while (!boom.items.some((it) => it.side === 0 && it.kind === "keg")) run(boom, 1);
  for (const it of boom.items) if (it.side === 0 && it.kind !== "keg") it.alive = false;
  boom.men[0].hearts = deck.hearts;
  const keg2 = boom.items.find((it) => it.side === 0 && it.kind === "keg")!;
  while (boom.ahead(boom.men[0], keg2.x) > 85) run(boom, 1);
  const press = keg2.lane === "high" ? { a: true } : { b: true };
  run(boom, 4, [press, {}]);
  run(boom, 6);
  assert.equal(boom.men[0].hearts, deck.hearts - 1, "cutting a lit keg must cost a heart");
});

test("a perfect cut sends sliced halves across as an extra object for the rival", () => {
  const bout = new Slice({ seed: "perfect-send" });
  bout.live = true;
  while (!bout.items.some((it) => it.side === 0 && it.lane === "high" && bout.ahead(bout.men[0], it.x) <= 48)) {
    run(bout, 1);
  }
  run(bout, 4, [{ a: true }, {}]);
  run(bout, 4);
  assert.equal(bout.men[0].perfects, 1, "expected a perfect cut");
  assert.equal(bout.volleys.length, 1, "expected a volley arcing toward rival");
  // Advance past volley flight duration so it lands as an extra incoming item on side 1.
  run(bout, Math.ceil((deck.volleyTime + 0.15) * 120));
  assert.ok(bout.items.some((it) => it.side === 1 && it.sent), "sent half should arrive on rival's side");
});

test("a held heavy cut clears multiple objects across both heights and leaves a recovery gap", () => {
  const bout = new Slice({ seed: "heavy-cleave" });
  bout.live = true;
  // Inject two tight objects at opposite heights on side 0.
  bout.items.push(
    { id: 901, side: 0, kind: "barrel", lane: "high", variant: 0, x: deck.stance[0] - 110, speed: 260, sent: false, bounces: 0, passed: false, alive: true },
    { id: 902, side: 0, kind: "crate", lane: "low", variant: 0, x: deck.stance[0] - 185, speed: 260, sent: false, bounces: 0, passed: false, alive: true },
  );
  // Hold A long enough to arm heavy (> 0.24 s), then release.
  run(bout, 32, [{ a: true }, {}]);
  assert.equal(bout.men[0].act, "charge");
  assert.equal(bout.men[0].armed, true);
  run(bout, 1, [{ a: false }, {}]);
  assert.equal(bout.men[0].act, "heavy");
  run(bout, 28);
  assert.ok(!bout.items.some((it) => it.id === 901 || it.id === 902), "heavy cut should clear both heights");
  assert.equal(bout.men[0].act, "rest");
  assert.ok(bout.men[0].hold >= 0.5, `expected long heavy recovery gap, got ${bout.men[0].hold}`);
});
