/**
 * Sail With My Nakama: where the crew's sails hang around the mast.
 * Run: npx tsc tests/nakama-ring.test.ts --outDir build/tests --target es2020 --module commonjs --skipLibCheck && node --test build/tests/tests/nakama-ring.test.js
 */
import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  crewIndex,
  layoutRing,
  placesFrom,
  ringPose,
  ringTransform,
  settle,
} from "../src/components/portfolio/nakamaRing";

const CREW = 9;
const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });

/** Section size, front sail, card and heading as measured in the browser. */
const VIEWS = {
  desktop: layoutRing(1440, 825, box(458, 560, 240, 160), box(440, 540, 560, 200), box(72, 34, 370, 130)),
  tablet: layoutRing(1024, 693, box(252, 430, 240, 160), box(232, 408, 560, 200), box(24, 26, 450, 100)),
  phone: layoutRing(390, 769, box(34, 420, 135, 101), box(16, 400, 358, 200), box(16, 22, 358, 88)),
  smallPhone: layoutRing(375, 592, box(34, 326, 128, 96), box(16, 306, 343, 200), box(16, 22, 343, 84)),
  landscape: layoutRing(844, 315, box(358, 106, 130, 87), box(343, 90, 358, 178), box(24, 10, 796, 50)),
};

test("the front sail docks exactly on its frame, untransformed", () => {
  for (const view of Object.values(VIEWS)) {
    const pose = ringPose(0, CREW, view);
    assert.equal(pose.x, view.slots[0].x);
    assert.equal(pose.y, view.slots[0].y);
    assert.equal(pose.opacity, 1);
    assert.match(ringTransform(pose, view), /^translate\(-?\d+px, -?\d+px\)$/);
  }
});

test("sails either side mirror each other about the mast", () => {
  for (const view of Object.values(VIEWS)) {
    for (let rel = 1; rel < view.slots.length; rel++) {
      const right = ringPose(rel, CREW, view);
      const left = ringPose(-rel, CREW, view);
      assert.ok(Math.abs(right.x - view.behind.x - (view.behind.x - left.x)) < 1e-6);
      assert.equal(right.y, left.y);
      assert.equal(right.yaw, -left.yaw);
    }
  }
});

test("desktop shows the whole crew, inside the section and apart from each other", () => {
  const view = VIEWS.desktop;
  const poses = Array.from({ length: CREW }, (_, i) => ringPose(placesFrom(i, 0, CREW), CREW, view));
  for (const pose of poses) {
    assert.equal(pose.opacity, 1);
    const half = (view.w * pose.scale) / 2;
    assert.ok(pose.x - half > 0 && pose.x + half < view.width);
  }
  poses.forEach((a, i) =>
    poses.slice(i + 1).forEach((b) => {
      const w = (view.w * (a.scale + b.scale)) / 2;
      const h = (view.h * (a.scale + b.scale)) / 2;
      assert.ok(Math.abs(a.x - b.x) >= w || Math.abs(a.y - b.y) >= h);
    })
  );
});

test("sails move without jumps all the way round, and swap sides unseen", () => {
  for (const view of Object.values(VIEWS)) {
    let last = ringPose(-CREW / 2, CREW, view);
    assert.ok(last.opacity < 0.01);
    for (let rel = -CREW / 2 + 0.01; rel <= CREW / 2; rel += 0.01) {
      const pose = ringPose(rel, CREW, view);
      if (pose.opacity > 0.01) assert.ok(Math.hypot(pose.x - last.x, pose.y - last.y) < view.width * 0.03);
      last = pose;
    }
    assert.ok(last.opacity < 0.01);
  }
});

test("the mainsail stays between the words and the card, with the masthead below the words", () => {
  for (const name of ["phone", "smallPhone", "landscape"] as const) {
    const { sail } = VIEWS[name];
    // Masthead stands 2.6 units over a yard that is 5.3 above the foot
    assert.ok(sail.top - ((sail.bottom - sail.top) * 2.6) / 5.3 >= sail.clear - 1, name);
    assert.ok(sail.bottom - sail.top > 80, name);
  }
  assert.ok(VIEWS.landscape.sail.x + VIEWS.landscape.sail.maxWidth / 2 < 343);
});

test("no sail or line rises into the heading, for a big crew or a small one", () => {
  for (const [w, h] of [[1280, 660], [1440, 720], [1440, 825], [1920, 960]] as const) {
    const cx = w / 2;
    const title = box(Math.max(32, cx - 648), 34, 370, 200);
    for (const count of [3, 9]) {
      const view = layoutRing(w, h, box(cx - 262, h - 260, 240, 160), box(cx - 280, h - 280, 560, 200), title, count);
      for (let i = 0; i < count; i++) {
        const pose = ringPose(placesFrom(i, 0, count), count, view);
        const half = (view.w * pose.scale) / 2;
        if (pose.opacity < 0.01 || pose.x - half > title.left + title.width) continue;
        assert.ok(pose.y - (view.h * pose.scale) / 2 >= title.top + title.height + 10, `${w}x${h}, crew of ${count}`);
      }
    }
  }
});

test("places are counted the short way round", () => {
  assert.equal(placesFrom(0, 0, CREW), 0);
  assert.equal(placesFrom(8, 0, CREW), -1);
  assert.equal(placesFrom(0, 8, CREW), 1);
  assert.equal(placesFrom(2, 9 * 5 + 1, CREW), 1);
});

test("letting go settles on a whole place", () => {
  assert.equal(settle(0.1, 0, 0), 0);
  assert.equal(settle(0.25, 0, 0), 1);
  assert.equal(settle(-0.25, 0, 0), -1);
  assert.equal(settle(0.4, 3, 0), 1);
  assert.equal(settle(0.4, 100, 0), 2);
  assert.equal(crewIndex(-1, CREW), 8);
  assert.equal(crewIndex(19, CREW), 1);
});
