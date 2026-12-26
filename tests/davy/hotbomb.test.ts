import assert from "node:assert/strict";
import test from "node:test";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { HotBomb, HotBombMind, deck, robots, throwDist } from "../../src/app/play/davy/bouts/hotbomb";
import { fair } from "./fair";

fair({ Game: HotBomb, Rival: HotBombMind }, { longest: 85, more: robots });

const start = (seed = "hb") => {
  const bout = new HotBomb({ seed });
  bout.live = true;
  const go = (n: number, a: Partial<Pad> = {}, b: Partial<Pad> = {}) => {
    for (let i = 0; i < n; i++) bout.step([{ ...idlePad(), ...a }, { ...idlePad(), ...b }]);
  };
  return { bout, go };
};

/** Advance until side 0 picks up the first bomb on the deck. */
const grabFirst = (seed = "hb") => {
  const { bout, go } = start(seed);
  for (let i = 0; i < 360 && bout.bomb?.owner !== 0; i++) {
    const bx = bout.bomb?.x ?? deck.wide / 2;
    const x = Math.abs(bx - bout.men[0].x) > 8 ? Math.sign(bx - bout.men[0].x) : 0;
    go(1, { x }, { x: 1 });
  }
  assert.equal(bout.bomb?.owner, 0, "player should grab the first bomb");
  return { bout, go };
};

test("holding A longer throws farther along the deck", () => {
  const landFor = (holdTicks: number) => {
    const { bout, go } = grabFirst("throw");
    // Move to the left side so both short and long throws have room.
    for (let i = 0; i < 120 && bout.men[0].x > 130; i++) go(1, { x: -1 }, { x: 1 });
    const fromX = bout.men[0].x;
    go(holdTicks, { a: true });
    go(3);
    assert.equal(bout.bomb?.state, "fly");
    assert.ok(bout.bomb!.time >= 0.45, `flight too fast: ${bout.bomb!.time}`);
    return bout.bomb!.b - fromX;
  };
  const shortThrow = landFor(12);
  const longThrow = landFor(55);
  assert.ok(longThrow > shortThrow + 200, `long ${longThrow} should exceed short ${shortThrow}`);
  assert.ok(throwDist(deck.wind + deck.charge) > throwDist(deck.wind));
});

test("B swats an incoming bomb straight back", () => {
  const { bout, go } = grabFirst("swat");
  // Hold A long enough to land on side 1.
  const dist = Math.abs(bout.men[1].x - bout.men[0].x);
  const hold = deck.wind + Math.max(0, Math.min(1, (dist - deck.throwMin) / (deck.throwMax - deck.throwMin))) * deck.charge;
  go(Math.round(hold * 120) + 1, { a: true });
  go(2);
  assert.equal(bout.bomb?.state, "fly");
  const target = bout.bomb!;
  // Wait until the bomb is just about to reach side 1, then press B.
  while (target.state === "fly" && target.time - target.t > 0.14) go(1);
  go(2, {}, { b: true });
  go(18);
  assert.equal(target.by, 1, "side 1 should have swatted it back");
  assert.equal(target.moves, 1);
  assert.ok(target.time >= 0.45);
});

test("stiff-arm blocks a steal, while an unblocked swat steals the bomb", () => {
  const { bout: b1, go: go1 } = grabFirst("steal");
  while (Math.abs(b1.men[1].x - b1.men[0].x) > 85) go1(1, {}, { x: -1 });
  go1(2, {}, { b: true });
  go1(18);
  assert.equal(b1.bomb?.owner, 1, "unblocked B should steal");

  const { bout: b2, go: go2 } = grabFirst("steal");
  while (Math.abs(b2.men[1].x - b2.men[0].x) > 85) go2(1, {}, { x: -1 });
  go2(2, { b: true }, { b: true });
  go2(18);
  assert.equal(b2.bomb?.owner, 0, "stiff-arm should keep the bomb");
  assert.equal(b2.men[1].act, "stagger");
});

test("holding earns gold faster in the red, and an explosion costs a heart and spills gold", () => {
  const { bout, go } = grabFirst("fuse");
  const bomb = bout.bomb!;
  const startGold = bout.men[0].gold;
  go(60); // 0.5 s cool
  const coolGain = bout.men[0].gold - startGold;
  assert.ok(coolGain > 3 && coolGain < 4, `cool gain ${coolGain}`);
  // Wait until it enters the red band.
  while (bout.bomb === bomb && bout.heat === 0) go(1);
  assert.equal(bout.heat, 1);
  const redStart = bout.men[0].gold;
  go(24); // 0.2 s red
  const redGain = bout.men[0].gold - redStart;
  assert.ok(redGain / 0.2 > coolGain / 0.5 * 1.5, "red should pay faster than cool");
  // Keep holding until it blows up inside the visible band.
  let explodedAt = 0;
  const goldBeforeBlow = () => bout.men[0].gold;
  let peakGold = 0;
  while (bout.bomb === bomb) {
    explodedAt = bomb.age;
    peakGold = Math.max(peakGold, goldBeforeBlow());
    go(1);
  }
  assert.ok(explodedAt >= bomb.safe + deck.swell, `blew too early: ${explodedAt} < ${bomb.safe + deck.swell}`);
  assert.ok(explodedAt <= bomb.most + deck.swell + 0.05, `blew too late: ${explodedAt}`);
  assert.equal(bout.score[1], 1, "blast should cost side 0 a heart (score[1]++)");
  assert.ok(bout.men[0].gold < peakGold, "blast should spill gold");
});
