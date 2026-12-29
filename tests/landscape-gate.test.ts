import { strict as assert } from "node:assert";
import { test } from "node:test";
import { afterLandscapeTime, onTurn, UPRIGHT, upright } from "../src/app/play/turn/turn";

test("turns are delivered once across resize, media changes and page restoration", (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "matchMedia");
  const browser = Object.getOwnPropertyDescriptor(globalThis, "window");
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "matchMedia", original);
    else Reflect.deleteProperty(globalThis, "matchMedia");
    if (browser) Object.defineProperty(globalThis, "window", browser);
    else Reflect.deleteProperty(globalThis, "window");
  });
  Reflect.deleteProperty(globalThis, "matchMedia");
  assert.equal(upright(), false);
  onTurn(() => assert.fail("no media query"))();

  const media = Object.assign(new EventTarget(), { matches: true });
  const view = new EventTarget();
  Object.defineProperty(globalThis, "window", { configurable: true, value: view });
  globalThis.matchMedia = (query) => {
    assert.equal(query, UPRIGHT);
    return media as MediaQueryList;
  };
  assert.equal(upright(), true);
  const turns: boolean[] = [];
  onTurn(() => assert.fail("cleaned up listener"))();
  const stop = onTurn((up) => turns.push(up));
  media.matches = false;
  view.dispatchEvent(new Event("resize"));
  assert.deepEqual(turns, [false]);
  media.dispatchEvent(new Event("change"));
  assert.equal(upright(), false);
  media.matches = true;
  media.dispatchEvent(new Event("change"));
  view.dispatchEvent(new Event("resize"));
  media.matches = false;
  view.dispatchEvent(new Event("pageshow"));
  media.dispatchEvent(new Event("change"));
  assert.deepEqual(turns, [false, true, false]);
  stop();
  media.matches = true;
  view.dispatchEvent(new Event("pageshow"));
  media.dispatchEvent(new Event("change"));
  assert.deepEqual(turns, [false, true, false]);

  // A card mounted upright only counts the two stretches of landscape time.
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  t.mock.method(performance, "now", () => Date.now());
  Object.assign(view, { setTimeout });
  let fired = 0;
  afterLandscapeTime(650, () => fired++);
  const turn = () => {
    media.matches = !media.matches;
    media.dispatchEvent(new Event("change"));
  };
  t.mock.timers.tick(1000);
  turn();
  t.mock.timers.tick(400);
  turn();
  t.mock.timers.tick(1000);
  turn();
  t.mock.timers.tick(249);
  assert.equal(fired, 0);
  t.mock.timers.tick(1);
  assert.equal(fired, 1);
  turn();
  turn();
  t.mock.timers.tick(1000);
  assert.equal(fired, 1);
});
