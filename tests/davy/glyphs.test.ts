import assert from "node:assert/strict";
import test from "node:test";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { Glyphs, GlyphsMind, colOf, rowOf, rune } from "../../src/app/play/davy/bouts/glyphs";
import { play, rate, robot } from "../davy-lab";

const even = { bold: 0.5, patient: 0.5, sly: 0.5 };
const mind = (g: Glyphs, side: 0 | 1, skill: number, i: number) => new GlyphsMind(g, side, skill, even, `g${side}${i}`);

function startAtLeft(seed: string) {
  let n = 0;
  let g = new Glyphs({ seed });
  while (g.starter !== 0) g = new Glyphs({ seed: seed + n++ });
  g.live = true;
  const shown: number[] = [];
  let lastEv = 0;
  const step = (pad0: Partial<Pad>, pad1: Partial<Pad>, seconds: number, until?: () => boolean) => {
    const kinds: string[] = [];
    for (let i = 0; i < seconds * 120 && !until?.(); i++) {
      g.step([{ ...idlePad(), ...pad0 }, { ...idlePad(), ...pad1 }]);
      if ((g.phase === "show" || g.phase === "peek") && g.shownGlyph >= 0 && g.showEvent !== lastEv) {
        lastEv = g.showEvent;
        shown[g.showIdx] = g.shownGlyph;
      }
      kinds.push(...g.cues.map((c) => c.kind));
      g.cues.length = 0;
    }
    return kinds;
  };
  step({}, {}, 4, () => g.phase === "repeat");
  return { g, shown, step };
}

function pressGlyph(g: Glyphs, step: ReturnType<typeof startAtLeft>["step"], side: 0 | 1, target: number) {
  for (let guard = 0; guard < 10 && g.cursor !== target; guard++) {
    const dx = Math.sign(colOf(target) - colOf(g.cursor));
    const dy = Math.sign(rowOf(target) - rowOf(g.cursor));
    if (side === 0) {
      step({ x: dx, y: dy }, {}, 0.04);
      step({}, {}, 0.04);
    } else {
      step({}, { x: dx, y: dy }, 0.04);
      step({}, {}, 0.04);
    }
  }
  assert.equal(g.cursor, target);
  if (side === 0) {
    step({ a: true }, {}, 0.04);
    step({}, {}, 0.04);
  } else {
    step({}, { a: true }, 0.04);
    step({}, {}, 0.04);
  }
}

test("first to two slabs, in time, never stuck", () => {
  const r = rate(30, (i) => {
    const g = new Glyphs({ seed: "len" + i });
    return play(g, [mind(g, 0, 0.5, i), mind(g, 1, 0.5, i)], 180);
  });
  assert.equal(r.stuck, 0);
  assert.ok(r.time > 30 && r.time < 80, `mean ${r.time}`);
});

test("row starts at 3, repeating and adding grows it and shrinks press time", () => {
  const { g, shown, step } = startAtLeft("grow");
  assert.equal(g.rowLen, rune.startLen);
  assert.equal(shown.length, rune.startLen);
  const firstLimit = g.pressLimit(0);
  for (const glyph of shown) pressGlyph(g, step, 0, glyph);
  assert.equal(g.phase, "add");
  pressGlyph(g, step, 0, (shown[2] + 1) % rune.glyphs);
  assert.equal(g.phase, "pass");
  assert.equal(g.rowLen, rune.startLen + 1);
  step({}, {}, 1, () => g.phase === "repeat");
  assert.equal(g.actor, 1);
  assert.ok(g.pressLimit(1) < firstLimit, "press time should shrink as row grows");
});

test("B shows the row again once per match", () => {
  const { g, step } = startAtLeft("peek");
  assert.equal(g.peekLeft[0], true);
  step({ b: true }, {}, 0.05);
  assert.equal(g.phase, "peek");
  assert.equal(g.peekLeft[0], false);
  step({}, {}, 3, () => g.phase === "repeat");
  // Pressing B a second time does not peek again.
  step({ b: true }, {}, 0.05);
  assert.equal(g.phase, "repeat");
});

test("watcher calls a wrong press with B for an instant slab win and next-slab bonus", () => {
  const { g, shown, step } = startAtLeft("call");
  const wrong = (shown[0] + 1) % rune.glyphs;
  pressGlyph(g, step, 0, wrong);
  assert.equal(g.phase, "flaw");
  // Rival (side 1, watcher) slams B to call the blunder.
  const cues = step({}, { b: true }, 0.2);
  assert.ok(cues.includes("caught"));
  assert.equal(g.score[1], 1);
  assert.equal(g.phase, "resolve");
  // Next slab grants the Sharp Eye time bonus to side 1.
  step({}, {}, 3, () => g.slab === 2 && g.phase === "repeat");
  assert.ok(g.bonus[1] > 0, "watcher should earn a next-slab time bonus");
});

test("false call locks out watcher for the turn", () => {
  const { g, shown, step } = startAtLeft("false");
  const cues = step({}, { b: true }, 0.06);
  assert.ok(cues.includes("false_call"));
  assert.equal(g.callLocked, true);
  // Now even if side 0 slips, locked watcher cannot call B.
  pressGlyph(g, step, 0, (shown[0] + 1) % rune.glyphs);
  assert.equal(g.phase, "flaw");
  const after = step({}, { b: true }, 0.2);
  assert.ok(!after.includes("caught"));
});

test("no blind robot beats a Rival or Captain", () => {
  const tap = (every: number, off = 0) => (t: number) => (t + off) % every < 0.05;
  const bots: Record<string, (t: number) => Partial<Pad>> = {
    mashA: (t) => ({ a: tap(0.18)(t) }),
    holdA: () => ({ a: true }),
    mashB: (t) => ({ b: tap(0.2)(t) }),
    alternate: (t) => ({ x: Math.sin(t * 7) > 0 ? 1 : -1, a: tap(0.35)(t), b: tap(0.35, 0.17)(t) }),
    still: () => ({}),
  };
  for (const [name, f] of Object.entries(bots)) {
    const rMid = rate(30, (i) => {
      const g = new Glyphs({ seed: name + "m" + i });
      return play(g, [robot(f), mind(g, 1, 0.5, i)], 160);
    });
    assert.equal(rMid.stuck, 0);
    assert.ok(rMid.wins < 0.35, `${name} vs 0.5 won ${rMid.wins}`);
    const rTop = rate(25, (i) => {
      const g = new Glyphs({ seed: name + "t" + i });
      return play(g, [robot(f), mind(g, 1, 1.0, i)], 160);
    });
    assert.equal(rTop.stuck, 0);
    assert.ok(rTop.wins < 0.15, `${name} vs 1.0 won ${rTop.wins}`);
  }
});
