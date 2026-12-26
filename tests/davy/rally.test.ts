import assert from "node:assert/strict";
import test from "node:test";
import { Rally, RallyMind, court, drift, flight } from "../../src/app/play/davy/bouts/rally";
import { idlePad, type Pad } from "../../src/app/play/davy/core/bout";
import { fair } from "./fair";

fair({ Game: Rally, Rival: RallyMind }, { longest: 100, more: {
  catchAll: (t) => ({ a: t % 0.9 < 0.6 }), up: (t) => ({ y: -1, a: t % 0.2 < 0.06 }), rush: (t) => ({ x: 1, a: t % 0.3 < 0.06 }),
} });

const served = () => {
  const bout = new Rally({ seed: "rules" });
  bout.live = true;
  const go = (n: number, pads: [Partial<Pad>, Partial<Pad>] = [{}, {}]) => {
    for (let i = 0; i < n; i++) bout.step([{ ...idlePad(), ...pads[0] }, { ...idlePad(), ...pads[1] }]);
  };
  go(Math.ceil((court.serve + 0.15) * 120));
  return { bout, go, to: bout.keg.to };
};
test("a serve nobody answers is a point for the server, who then stops serving", () => {
  const { bout, go, to } = served();
  go(260);
  assert.equal(bout.score[to ? 0 : 1], 1);
  assert.equal(bout.server, to);
});
test("a late swing hits harder than an early one", () => {
  const speed = (ahead: number) => {
    const { bout, go, to } = served();
    const m = bout.men[to];
    while ((bout.keg.x - m.x) * m.face > ahead) go(1);
    go(1, to ? [{}, { a: true }] : [{ a: true }, {}]);
    go(2);
    assert.notEqual(bout.keg.to, to, "swing missed");
    return Math.abs(bout.keg.vx);
  };
  assert.ok(speed(20) > speed(95) * 1.2);
});
test("holding the keg too long blows up in your hands", () => {
  const { bout, go, to } = served();
  const m = bout.men[to];
  while ((bout.keg.x - m.x) * m.face > court.reach + 75) go(1);
  const hold: [Partial<Pad>, Partial<Pad>] = to ? [{}, { a: true }] : [{ a: true }, {}];
  go(60, hold);
  assert.ok(bout.keg.held, "not caught");
  go(420, hold);
  assert.equal(bout.score[to ? 0 : 1], 1);
});
test("even flat out, contact to arrival leaves time to react", () => {
  const home = 190, gap = court.wide - 2 * home - 80;
  assert.ok(gap / court.speed.max + 0.15 > 0.33);
});
test("every aimed shot can be met somewhere on the court", () => {
  for (const x of [60, 200, 340]) for (const h of [40, 110, 190]) for (const shot of ["up", "straight", "down", "lobDeep", "lobShort"] as const) {
    const k = flight(x, h, 0, shot, 900);
    let ok = false;
    for (let i = 0; i < 600 && k.x < court.wide; i++) {
      drift(k, 1 / 120);
      const depth = court.wide - k.x;
      if (k.h < court.zone && depth > court.near && depth < court.far) ok = true;
    }
    assert.ok(ok, `${shot} from ${x},${h}`);
  }
});
test("crowding the middle does not take away the time to answer", () => {
  const { bout } = served();
  for (const m of bout.men) m.x = m.side ? court.wide - court.far : court.far;
  const me = bout.men[0], foe = bout.men[1];
  Object.assign(bout.keg, { x: me.x + 60, h: 110 });
  (bout as unknown as { launch(m: typeof me, aim: () => string, v: number): void }).launch(me, () => "straight", court.speed.max);
  assert.ok((foe.x - bout.keg.x - 34) / bout.keg.vx >= 0.35);
});
