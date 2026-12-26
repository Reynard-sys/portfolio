import { Bout, Pad, Side, idlePad } from "../src/app/play/davy/core/bout";
import type { Mind } from "../src/app/play/davy/core/mind";

export type Player = { think(): Pad };
/** Plays one bout to the end with no drawing. Returns null if it never finished. */
export function play(bout: Bout, players: [Player, Player], limit = 240) {
  bout.live = true;
  while (!bout.verdict && bout.time < limit) {
    bout.step([players[0].think(), players[1].think()]);
    bout.cues.length = 0;
  }
  return bout.verdict ? { ...bout.verdict, time: bout.time } : null;
}
/** Repeats one pattern forever: the test for "can I win by not thinking?" */
export function robot(pattern: (t: number) => Partial<Pad>): Player {
  let n = 0;
  return { think: () => ({ ...idlePad(), ...pattern(n++ / 120) }) };
}
export function rate(games: number, run: (i: number) => ReturnType<typeof play>, side: Side = 0) {
  let wins = 0, time = 0, stuck = 0;
  for (let i = 0; i < games; i++) {
    const r = run(i);
    if (!r) { stuck++; continue; }
    if (r.winner === side) wins++;
    time += r.time;
  }
  return { wins: wins / games, time: time / Math.max(1, games - stuck), stuck };
}
export type AnyMind = Mind<Bout>;
