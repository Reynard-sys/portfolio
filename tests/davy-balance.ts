import type { Pad } from "../src/app/play/davy/core/bout";
import { randomStream } from "../src/app/play/voyage";
import { roster, trialKeys, type Trial } from "../src/app/play/davy/bouts/roster";
import { play, rate, type Player } from "./davy-lab";

const even = { bold: 0.5, patient: 0.5, sly: 0.5 };
/** Presses at random like someone who has not read the rules. */
function fool(seed: string, speed: number): Player {
  const random = randomStream(seed);
  let pad: Pad = { x: 0, y: 0, a: false, b: false }, left = 0;
  return {
    think() {
      if ((left -= 1 / 120) <= 0) {
        left = speed * (0.4 + random());
        pad = { x: Math.floor(random() * 3) - 1, y: Math.floor(random() * 3) - 1, a: random() < 0.5, b: random() < 0.25 };
      }
      return { ...pad };
    },
  };
}
const masher = (): Player => {
  let n = 0;
  return { think: () => ({ x: 0, y: 0, a: n++ % 18 < 8, b: false }) };
};

/** The same report for any bout, so all thirty are held to one standard. */
export async function report(key: Trial, games = 40) {
  const kit = (await roster[key].load()).default;
  const duel = (rival: number, who: number | ((i: number) => Player)) =>
    rate(games, (i) => {
      const seed = `${key}:${i}`,
        bout = kit.make({ seed });
      const me = typeof who === "number" ? kit.mind(bout, 0, who, even, seed + "a") : who(i);
      return play(bout, [me as Player, kit.mind(bout, 1, rival, even, seed + "b") as Player], 200);
    });
  const fair = duel(0.5, 0.5);
  return {
    key,
    fair: fair.wins,
    time: fair.time,
    low: duel(0.05, 0.05).wins,
    up: duel(0.05, 0.5).wins,
    top: duel(0.5, 0.95).wins,
    mash: duel(0.5, masher).wins,
    fool: Math.max(duel(0.5, (i) => fool("f" + i, 0.12)).wins, duel(0.5, (i) => fool("g" + i, 0.4)).wins),
    foolRookie: duel(0.05, (i) => fool("f" + i, 0.2)).wins,
    stuck: fair.stuck,
  };
}

if (process.argv[1]?.endsWith("davy-balance.ts")) {
  const keys = (process.argv[2]?.split(",") ?? trialKeys) as Trial[];
  void (async () => {
    for (const key of keys) {
      const r = await report(key, Number(process.argv[3]) || 40);
      const p = (n: number) => String(Math.round(n * 100)).padStart(4);
      console.log(`${key.padEnd(10)} fair${p(r.fair)} low${p(r.low)}  rival>rookie${p(r.up)} captain>rival${p(r.top)}  mash${p(r.mash)} random${p(r.fool)} random/rookie${p(r.foolRookie)}  ${r.time.toFixed(0)}s ${r.stuck ? "STUCK " + r.stuck : ""}`);
    }
  })();
}
