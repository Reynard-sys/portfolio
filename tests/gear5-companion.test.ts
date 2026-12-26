// Run with: npx tsx --test tests/gear5-companion.test.ts
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { ACTION_TIMING } from "../src/components/gear5-companion/actionTiming";
import {
  COMPANION_BOUNDS, drawLuffyActor, sampleCompanion,
  type LoadedCompanionAtlas,
} from "../src/components/gear5-companion/companionAtlas";
import { Gear5PhysicsActor, type ActiveAction } from "../src/components/gear5-companion/physics";
import { warpDuration, warpPoint } from "../src/components/gear5-companion/rubberWarp";
import type { DomPlatform } from "../src/components/gear5-companion/types";

const aim = { face: 1, elapsed: 0, tx: 540, ty: 84, platform: null } as const;
function card(width: number, center = 240): DomPlatform {
  return {
    id: 1, kind: "hero", el: {} as HTMLElement, width, height: 150,
    left: center - width / 2, right: center + width / 2, top: 140, bottom: 290,
    climbableLeft: true, climbableRight: true,
  };
}

const actions: ActiveAction[] = [
  { ...aim, kind: "starGun", armament: false },
  { ...aim, kind: "clawline" },
  { ...aim, kind: "cymbal", platform: card(450) },
  { ...aim, kind: "groundPeel" },
  { ...aim, kind: "conquerorBlast" },
];

test("each action uses a single full sprite per frame through windup, contact and recovery", () => {
  const actor = new Gear5PhysicsActor();
  const atlas = new Proxy({}, { get: (_, sheet) => sheet }) as LoadedCompanionAtlas;
  const draws: unknown[][] = [];
  const buffer = { canvas: {}, drawImage() {}, clearRect() {} };
  const ctx = {
    canvas: { ownerDocument: { createElement: () => ({ getContext: () => buffer }) } },
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
    drawImage(...args: unknown[]) { draws.push(args); },
  } as unknown as CanvasRenderingContext2D;
  const view = { x: 0, y: 0, isDark: false, armamentGlow: false, conquerorGlow: false };
  for (const action of actions) {
    const { duration, contact } = ACTION_TIMING[action.kind];
    const drawings = new Set<string>();
    for (let t = 0; t < duration; t += 1 / 60) {
      actor.action = { ...action, elapsed: t };
      draws.length = 0;
      drawLuffyActor(ctx, atlas, actor, view);
      assert.equal(draws.length, 1, action.kind);
      drawings.add(draws[0].slice(0, 5).join("/"));
    }
    assert.ok(drawings.size >= 7, action.kind);
    actor.action = { ...action, elapsed: contact };
    const hit = sampleCompanion(actor);
    actor.action.elapsed -= 1 / 120;
    const before = sampleCompanion(actor);
    assert.notDeepEqual([hit.sheet, hit.index], [before.sheet, before.index], action.kind);
  }
});

test("punch hits on either side with the whole normal or armament drawing", () => {
  const actor = new Gear5PhysicsActor();
  for (const face of [-1, 1] as const) {
    for (const armament of [false, true]) {
      actor.action = {
        ...aim, kind: "starGun", armament, face, tx: actor.x + face * 300,
        elapsed: ACTION_TIMING.starGun.contact,
      };
      const frame = sampleCompanion(actor);
      assert.equal(frame.face, face);
      assert.equal(frame.sheet, "reach");
      assert.equal(frame.index, armament ? 3 : 1);
      const [, , , h] = COMPANION_BOUNDS.reach[frame.index];
      const fistCenter = frame.advance + frame.x + (frame.sourceWidth / 2 - 58) * frame.height / h;
      assert.ok(Math.abs(fistCenter - 300) < 1);
    }
  }
});

test("a long grapple keeps its grip as the body reels in", () => {
  const actor = new Gear5PhysicsActor();
  actor.action = { ...aim, kind: "clawline", tx: actor.x + 650 };
  let previous = actor.x;
  for (let i = 0; i <= 25; i++) {
    actor.action.elapsed = i / 60;
    const frame = sampleCompanion(actor);
    const position = actor.x + frame.advance;
    if (actor.action.elapsed >= ACTION_TIMING.clawline.reel && actor.action.tx - actor.x > 120) {
      assert.equal(frame.index, 6);
      assert.equal(frame.mirror, false);
      assert.equal(frame.lift, 0);
      const palm = position + frame.x + frame.width / 2 - 38 * frame.height / 240;
      assert.ok(Math.abs(palm - actor.action.tx) < 1);
    }
    assert.ok(position >= previous);
    previous = position;
    if (actor.action.elapsed > ACTION_TIMING.clawline.reel) actor.x += 30;
  }
});

test("run drawings follow distance regardless of the pose timer", () => {
  const run = (stride: number, poseTimer: number) => sampleCompanion({
    pose: "run", stride, poseTimer, action: null, face: 1, x: 0, y: 0,
    squashX: 1, squashY: 1, grounded: true,
  });
  for (let i = 0; i < 8; i++) {
    const frame = run(i / 8, 0);
    assert.equal(frame.sheet, "stride");
    assert.equal(frame.index, i);
    assert.deepEqual(frame, run(i / 8, 4.5));
  }
});

test("a punch hits once, holds its contact drawing during hitstop and then returns to movement", () => {
  const actor = new Gear5PhysicsActor();
  actor.action = { ...aim, kind: "starGun", armament: false };
  const hits: number[] = [];
  const effects = new Proxy({}, {
    get: (_, method) => () => {
      if (method === "playStarGun") hits.push(actor.poseTimer);
    },
  }) as never;
  const step = () => actor.step(1 / 60, {
    left: true, right: false, up: false, down: false, jumpHeld: false, wheelRunHeld: false,
  }, [], 1400, 1200, effects, effects, effects, effects);

  for (let i = 0; i < 10; i++) step();
  assert.equal(hits.length, 1);
  assert.ok(Math.abs(hits[0] - ACTION_TIMING.starGun.contact) < 1 / 120);
  const contact = sampleCompanion(actor);
  assert.equal(contact.face, 1);
  assert.equal(contact.sheet, "reach");
  for (let i = 0; i < 3; i++) {
    step();
    assert.deepEqual(sampleCompanion(actor), contact);
  }
  for (let i = 0; i < 23; i++) step();
  assert.equal(hits.length, 1);
  assert.equal(actor.action, null);
  assert.equal(actor.pose, "fall");
  assert.equal(actor.face, -1);
});

test("reach is continuous across distances, including diagonals, with hips anchored", () => {
  const actor = new Gear5PhysicsActor();
  for (const kind of ["starGun", "clawline"] as const) {
    for (const face of [-1, 1] as const) {
      for (const distance of [110, 149, 159, 239, 241, 550, 1300]) {
        actor.action = {
          ...aim, kind, face, armament: false, elapsed: ACTION_TIMING[kind].contact,
          tx: actor.x + distance * 0.8 * face, ty: actor.y - 56 - distance * 0.6,
        };
        const frame = sampleCompanion(actor);
        assert.equal(frame.advance, 0);
        assert.equal(frame.rise, 0);
        const [, , w, h] = COMPANION_BOUNDS.reach[frame.index];
        const scale = frame.height / h;
        const center = kind === "starGun" ? 753 : 738;
        const reach = frame.x + frame.width / 2 - (w - center) * scale;
        assert.ok(Math.abs(reach * Math.cos(frame.angle) - distance * 0.8) < 1);
        assert.ok(Math.abs(reach * Math.sin(frame.angle) + distance * 0.6) < 1);
      }
    }
  }
});

test("Cymbal spans the hovered card, then closes to a larger clap for a larger card", () => {
  const actor = new Gear5PhysicsActor();
  actor.standPlatform = card(100);
  let previousWidth = 0;
  for (const width of [180, 350, 660, 1200]) {
    const target = card(width, 960);
    const unused = {} as never;
    actor.triggerAction("cymbal", [actor.standPlatform, target], unused, unused, unused, unused, null, { x: 960, y: 180 });
    assert.ok(actor.action?.kind === "cymbal");
    assert.equal(actor.action.platform, target);
    actor.action.elapsed = 0.15;
    const open = sampleCompanion(actor);
    assert.equal(open.sheet, "cymbal");
    assert.equal(open.bands.length, 2);
    assert.equal(open.bands[0].delta, open.bands[1].delta);
    assert.ok(open.width > width && open.width < width + 50);
    assert.equal(actor.x + open.advance * open.face, 960);
    actor.action.elapsed = ACTION_TIMING.cymbal.contact;
    const clap = sampleCompanion(actor);
    assert.equal(clap.index, 3);
    assert.ok(clap.width < open.width && clap.width > previousWidth);
    previousWidth = clap.width;
  }
});

test("a bent card never tears, and comes back to rest", () => {
  const sheet = { at: 120, dir: 1 as const, length: 400, depth: 300 };
  for (const kind of ["peel", "punch", "accordion"] as const) {
    const end = warpDuration(kind, sheet);
    assert.ok(end > 0.5 && end < 1.5, kind);
    for (let t = 0; t <= end; t += 1 / 24) {
      for (let p = 0; p < 400; p += 20) {
        const [a0] = warpPoint(kind, sheet, p, t);
        const [a1] = warpPoint(kind, sheet, p + 20, t);
        assert.ok(20 + a1 - a0 > 0, `${kind} folds over itself at ${t.toFixed(2)}s`);
      }
    }
    for (let p = 0; p <= 400; p += 20) {
      const [along, across] = warpPoint(kind, sheet, p, end);
      assert.ok(Math.hypot(along, across) < 4, `${kind} at ${p}`);
    }
  }
});
