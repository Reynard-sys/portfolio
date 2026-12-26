import assert from "node:assert/strict";
import test from "node:test";
import type { Bout, BoutOptions, Pad, Side } from "../../src/app/play/davy/core/bout";
import type { Mind, Temper } from "../../src/app/play/davy/core/mind";
import { play, robot } from "../davy-lab";

const even: Temper = { bold: 0.5, patient: 0.5, sly: 0.5 };
type Kit<B extends Bout> = {
  Game: new (o: BoutOptions) => B;
  Rival: new (bout: B, side: Side, skill: number, temper: Temper, seed: string) => Mind<B>;
};
const every = (gap: number, hold = 0.06) => (t: number) => t % gap < hold;

/** The checks every bout has to pass: it ends in time, neither side is favoured, skill tells, and no blind pattern beats a Rival. */
export function fair<B extends Bout>({ Game, Rival }: Kit<B>, { games = 40, shortest = 15, longest = 80, more = {} as Record<string, (t: number) => Partial<Pad>> } = {}) {
  const duel = (a: number, b: number, n: number, tag: string) => Array.from({ length: n }, (_, i) => {
    const bout = new Game({ seed: tag + i });
    const end = play(bout, [new Rival(bout, 0, a, even, tag + "a" + i), new Rival(bout, 1, b, even, tag + "b" + i)], 120);
    assert.ok(end, `seed ${tag + i} never finished`);
    return end;
  });
  test("equal rivals finish in time and neither side is favoured", () => {
    const ends = duel(0.5, 0.5, games * 2, "even");
    const times = ends.map((e) => e.time).sort((p, q) => p - q),
      median = times[games];
    assert.ok(times.at(-1)! <= longest, `slowest ${times.at(-1)}`);
    assert.ok(median >= shortest && median <= 75, `median ${median}`);
    const wins = ends.filter((e) => e.winner === 0).length / ends.length;
    assert.ok(wins > 0.33 && wins < 0.67, `left side won ${wins}`);
  });
  test("skill tells", () => {
    const wins = duel(1, 0, games, "gap").filter((e) => e.winner === 0).length / games;
    assert.ok(wins > 0.75, `captain beat rookie only ${wins}`);
  });
  test("no blind pattern beats a Rival", () => {
    const patterns: Record<string, (t: number) => Partial<Pad>> = {
      nothing: () => ({}),
      mashA: (t) => ({ a: every(0.13)(t) }),
      holdA: () => ({ a: true }),
      mashB: (t) => ({ b: every(0.2)(t) }),
      both: (t) => ({ a: every(0.4)(t), b: every(0.4)(t + 0.2) }),
      ...more,
    };
    for (const [name, pattern] of Object.entries(patterns)) {
      const n = Math.round(games * 0.6);
      let wins = 0;
      for (let i = 0; i < n; i++) {
        const bout = new Game({ seed: name + i });
        if (play(bout, [robot(pattern), new Rival(bout, 1, 0.5, even, name + i)], 120)?.winner === 0) wins++;
      }
      assert.ok(wins / n < 0.4, `${name} won ${wins} of ${n}`);
    }
  });
  test("the same seed plays out the same way", () => {
    assert.deepEqual(duel(0.5, 0.5, 3, "same"), duel(0.5, 0.5, 3, "same"));
  });
}
export { even };
