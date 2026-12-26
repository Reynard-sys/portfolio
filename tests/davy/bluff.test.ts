import assert from "node:assert/strict";
import test from "node:test";
import { Bluff, BluffMind, dice, odds, rank } from "../../src/app/play/davy/bouts/bluff";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { play, rate, robot } from "../davy-lab";

const even = { bold: 0.5, patient: 0.5, sly: 0.5 };
const mind = (g: Bluff, side: 0 | 1, skill: number, i: number) => new BluffMind(g, side, skill, even, `m${side}${i}`);

test("a game of dice ends, with nobody stuck", () => {
  const r = rate(30, (i) => {
    const g = new Bluff({ seed: "t" + i });
    return play(g, [mind(g, 0, 0.5, i), mind(g, 1, 0.5, i)], 200);
  });
  assert.equal(r.stuck, 0);
  assert.ok(r.time > 22 && r.time < 75, `mean ${r.time}`);
});

test("every spoken bid beats the one before, and dice stay hidden until the reveal", () => {
  for (let i = 0; i < 20; i++) {
    const g = new Bluff({ seed: "v" + i }),
      a = mind(g, 0, 0.5, i),
      b = mind(g, 1, 0.5, i);
    g.live = true;
    while (!g.verdict && g.time < 200) {
      g.step([a.think(), b.think()]);
      if (g.phase === "bid" || g.phase === "call" || g.phase === "roll") {
        assert.equal(g.hand(1, 0), null);
        assert.equal(g.hand(0, 1), null);
      }
      for (let k = 1; k < g.spoken.length; k++) assert.ok(rank(g.spoken[k]) > rank(g.spoken[k - 1]));
      assert.ok(!g.bid || g.bid.count <= dice.each * 2);
    }
  }
});

test("the stick can only ever land on a legal bid", () => {
  const g = new Bluff({ seed: "c" }),
    b = mind(g, 1, 0.5, 1),
    ways: Partial<Pad>[] = [{ x: 1 }, { y: -1 }, { x: -1 }, { y: 1 }];
  g.live = true;
  for (let i = 0; i < 120 * 40 && !g.verdict; i++) {
    g.step([{ ...idlePad(), ...(i % 30 < 8 ? ways[Math.floor(i / 30) % 4] : {}), a: i % 400 > 392 }, b.think()]);
    if (g.phase === "bid" && !g.turn && g.floor(6)) assert.ok(g.legal(g.cursor[0]));
  }
});

test("odds match a hand count", () => {
  assert.equal(odds(4, 0, 1 / 3), 1);
  assert.ok(Math.abs(odds(4, 1, 1 / 3) - (1 - (2 / 3) ** 4)) < 1e-9);
  assert.equal(odds(2, 3, 1 / 3), 0);
});

test("a rival's lying habits can be learnt from the notebook", () => {
  let right = 0, all = 0;
  for (let i = 0; i < 30; i++) {
    const g = new Bluff({ seed: "h" + i });
    play(g, [mind(g, 0, 0.5, i), mind(g, 1, 0.5, i)], 200);
    const shows = (g as unknown as { liesShow: string[] }).liesShow;
    for (const [t, n] of Object.entries(g.notes)) if (n.lies + n.truths > 1 && n.lies !== n.truths) {
      all++;
      if (n.lies > n.truths === shows.includes(t)) right++;
    }
  }
  assert.ok(right / all > 0.68, `${right}/${all}`);
});

test("no thoughtless pattern beats a Rival", () => {
  const tap = (every: number, off = 0) => (t: number) => (t + off) % every < 0.06;
  const bots: Record<string, (t: number) => Partial<Pad>> = {
    bid: (t) => ({ a: tap(0.2)(t) }),
    call: (t) => ({ b: tap(0.2)(t) }),
    both: (t) => ({ a: tap(0.6)(t), b: tap(0.6, 0.3)(t) }),
    still: () => ({}),
  };
  for (const [name, f] of Object.entries(bots)) {
    const r = rate(40, (i) => {
      const g = new Bluff({ seed: name + i });
      return play(g, [robot(f), mind(g, 1, 0.5, i)], 240);
    });
    assert.equal(r.stuck, 0);
    assert.ok(r.wins < 0.35, `${name} won ${r.wins}`);
  }
});
