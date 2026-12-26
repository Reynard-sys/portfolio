import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Blades, BladesMind, blade } from "../../src/app/play/davy/bouts/blades";
import { idlePad } from "../../src/app/play/davy/core/bout";
import { play, rate, robot, type Player } from "../davy-lab";

const even = { bold: 0.5, patient: 0.5, sly: 0.5 };
const bot = (g: Blades, side: 0 | 1, skill: number, seed: string) => new BladesMind(g, side, skill, even, seed);
const versus = (skill: number, who: (g: Blades, i: number) => Player, games = 60) =>
  rate(games, (i) => {
    const g = new Blades({ seed: "s" + i });
    return play(g, [who(g, i), bot(g, 1, skill, "b" + i)]);
  });

test("skill decides Crossed Blades, and every duel ends", () => {
  const fair = versus(0.5, (g, i) => bot(g, 0, 0.5, "a" + i), 120);
  assert.ok(fair.wins > 0.3 && fair.wins < 0.7, `mirror ${fair.wins}`);
  assert.equal(fair.stuck, 0);
  assert.ok(fair.time > 14 && fair.time < 45, `length ${fair.time}`);
  assert.ok(versus(0.05, (g, i) => bot(g, 0, 0.5, "a" + i)).wins > 0.7);
  assert.ok(versus(0.5, (g, i) => bot(g, 0, 1, "a" + i)).wins > 0.65);
});

test("one repeated button does not beat a Rival", () => {
  const spam = {
    mash: robot((t) => ({ x: 1, a: t % 0.2 < 0.05 })),
    turtle: robot(() => ({ b: true })),
    parry: robot((t) => ({ b: t % 0.3 < 0.05 })),
  };
  for (const [name, r] of Object.entries(spam)) assert.ok(versus(0.5, () => r).wins < 0.35, name);
});
test("a heavy shows for 450 ms, and a cut that was only blocked is not a free double hit", () => {
  assert.ok(blade.heavy.wind - blade.heavy.hold >= 0.45);
  const g = new Blades({ seed: "block" });
  g.live = true;
  while (g.phase !== "fight") g.step([idlePad(), idlePad()]);
  g.men[0].x = 400;
  g.men[1].x = 520;
  Object.assign(g.men[0], { act: "stagger", hold: blade.recoil, t: 0 });
  for (let i = 0; i < 40; i++) g.step([idlePad(), { ...idlePad(), a: i < 4 }]);
  assert.equal(g.men[0].hp, blade.hp - 1);
});
