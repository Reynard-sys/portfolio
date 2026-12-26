import assert from "node:assert/strict";
import test from "node:test";
import { Cards, CardsMind, deck } from "../../src/app/play/davy/bouts/cards";
import type { Pad } from "../../src/app/play/davy/core/bout";
import { play, rate, robot, type Player } from "../davy-lab";

const even = { bold: 0.5, patient: 0.5, sly: 0.5 };
const mind = (g: Cards, side: 0 | 1, skill: number, i: number) => new CardsMind(g, side, skill, even, `m${side}${i}`);
const near = (hand: number[], want: number) => hand.reduce((b, c) => (Math.abs(c - want) < Math.abs(b - want) ? c : b), hand[0]);
/** Plays the left hand by one fixed rule. */
function ruled(g: Cards, rule: (hand: number[], prize: number) => number): Player {
  let n = 0;
  return {
    think() {
      const pad = { x: 0, y: 0, a: false, b: false };
      if (g.phase !== "choose" || g.ready[0] || n++ % 12 > 5) return pad;
      const hand = g.hands[0],
        to = hand.indexOf(rule(hand, g.prizes[g.trick])),
        at = g.cursor[0];
      if (to === at) pad.a = true;
      else pad.x = to > at ? 1 : -1;
      return pad;
    },
  };
}

test("a hoard is settled in seven tricks, never stuck", () => {
  const r = rate(30, (i) => {
    const g = new Cards({ seed: "t" + i });
    return play(g, [mind(g, 0, 0.5, i), mind(g, 1, 0.5, i)], 150);
  });
  assert.equal(r.stuck, 0);
  assert.ok(r.time > 18 && r.time < 60, `mean ${r.time}`);
});

test("cards are used once, gold adds up, and a chosen card stays hidden", () => {
  for (let i = 0; i < 20; i++) {
    const g = new Cards({ seed: "g" + i }),
      a = mind(g, 0, 0.5, i),
      b = mind(g, 1, 0.5, i);
    g.live = true;
    while (!g.verdict && g.time < 150) {
      g.step([a.think(), b.think()]);
      if (g.phase === "choose" || g.phase === "slam") assert.equal(g.shown(1, 0), null);
    }
    for (const s of [0, 1] as const) assert.equal(new Set(g.past.map((p) => p.cards[s])).size, g.past.length);
    const raised = deck.raise * (Number(!g.raises[0]) + Number(!g.raises[1])),
      seen = g.past.reduce((n, p) => n + p.prize, 0);
    assert.ok(g.score[0] + g.score[1] <= seen + raised);
  }
});

test("a tie carries the prize over, and a raise lets the other side think again", () => {
  const g = new Cards({ seed: "x" });
  g.live = true;
  const step = (pads: [Partial<Pad>, Partial<Pad>], seconds: number) => {
    for (let i = 0; i < seconds * 120; i++) g.step(pads.map((p) => ({ x: 0, y: 0, a: false, b: false, ...p })) as [Pad, Pad]);
  };
  while (g.phase !== "choose") step([{}, {}], 0.02);
  step([{}, { a: true }], 0.03);
  assert.equal(g.ready[1], true);
  step([{ b: true }, {}], 0.03);
  assert.equal(g.ready[1], false);
  step([{ a: true }, { a: true }], 0.03);
  while (g.trick === 0) step([{}, {}], 0.02);
  assert.equal(g.pot.length, 2);
  assert.equal(g.worth, g.prizes[0] + g.prizes[1] + deck.raise);
});

test("neither simple rules nor mashing beat a Rival", () => {
  const rules: Record<string, (g: Cards) => Player> = {
    match: (g) => ruled(g, near),
    oneMore: (g) => ruled(g, (h, p) => (p >= deck.size ? h[0] : near(h, p + 1))),
    high: (g) => ruled(g, (h) => h[h.length - 1]),
    mash: () => robot((t) => ({ a: t % 0.2 < 0.06 })),
    raise: () => robot((t) => ({ b: t % 0.2 < 0.06 })),
    still: () => robot(() => ({})),
  };
  for (const [name, make] of Object.entries(rules)) {
    const r = rate(60, (i) => {
      const g = new Cards({ seed: name + i });
      return play(g, [make(g), mind(g, 1, 0.5, i)], 150);
    });
    assert.ok(r.wins <= (name === "oneMore" ? 0.42 : 0.35), `${name} won ${r.wins}`);
  }
});
