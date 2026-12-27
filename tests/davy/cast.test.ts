import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { anchors, builds, project, shoulder, type Point } from "../../src/app/play/davy/core/anatomy";
import { drawArm } from "../../src/app/play/davy/core/limbArt";
import { castNames, looks } from "../../src/app/play/davy/core/costumes";
import { Motion, target, stepDistance } from "../../src/app/play/davy/core/motion";
import type { Pen } from "../../src/app/play/davy/core/stage";
import { CHAMPION, pirates, pool } from "../../src/app/play/davy/tournament";

test("the draft, champion, portrait cells and costumes use one roster order", async () => {
  assert.deepEqual(
    pirates.map(([name]) => name.toLowerCase()),
    castNames,
  );
  assert.equal(castNames[CHAMPION], "reynard");
  assert.deepEqual(
    pool,
    Array.from({ length: 18 }, (_, i) => i),
  );
  const size = async (name: string) => {
    const m = await sharp("public/arcade/davy/" + name + ".webp").metadata();
    return [m.width, m.height];
  };
  assert.deepEqual(await size("portraits"), [880, 704]);
  for (const id of castNames) {
    assert.deepEqual(await size("cast/" + id), [1536, id === "zeff" ? 464 : 384]);
    assert.notEqual(looks[id].skin, looks[id].dark);
    assert.ok(builds[id].every((n) => n > 0));
  }
});

test("fractional strides loop with a foot on the ground", () => {
  for (const id of castNames) {
    let last = target(id, "run", 1, 0);
    for (let i = 1; i <= 128; i++) {
      const pose = target(id, "run", 1, i / 16);
      assert.equal(Math.min(pose.liftFront, pose.liftBack), 0);
      assert.ok(Math.abs(last.front - pose.front) < 3);
      assert.ok(Object.values(pose).every(Number.isFinite));
      last = pose;
    }
    assert.ok(Math.abs(last.front - target(id, "run", 1, 0).front) < 1e-6);
  }
});

test("interrupting a windup carries the current pose into guard, independent of refresh rate", () => {
  for (const hz of [60, 120]) {
    const m = new Motion();
    m.sample("luffy", "idle", 0, 0, 0);
    for (let i = 1; i < hz / 10; i++) m.sample("luffy", "coil", i / hz, 0, 0);
    const midway = m.sample("luffy", "coil", 0.1, 0, 0);
    assert.deepEqual(m.sample("luffy", "guard", 0.1, 0, 0), midway);
    for (let i = 1; i <= hz / 5; i++) m.sample("luffy", "guard", 0.1 + i / hz, 0, 0);
    assert.deepEqual(m.sample("luffy", "guard", 0.31, 0, 0), target("luffy", "guard", 0.31, 0));
  }
});

test("the contact arms follow the shoulder through a mirrored turn and nonuniform scaling", () => {
  for (const id of castNames) {
    const j = target(id, "strike", 0.6, 0);
    const [hip] = builds[id],
      out = anchors();
    project(out, id, j, 540, 200, -2, 3, Math.PI / 2);
    for (const side of ["near", "far"] as const) {
      const [x, y] = shoulder(id, side === "near", j.twist);
      const dx = j.shift + x * Math.cos(j.pitch) - y * Math.sin(j.pitch);
      const dy = x * Math.sin(j.pitch) + y * Math.cos(j.pitch) - hip + j.drop;
      const [u, v] = out[side];
      assert.ok(Math.abs(u - (540 - 3 * dy * (id === "chopper" ? 0.82 : 1))) < 1e-6);
      assert.ok(Math.abs(v - (200 - 2 * dx * (id === "chopper" ? 0.84 : 1))) < 1e-6);
    }
  }
});

test("arm ink and fill meet at the elbow even when foreshortened or crossed", () => {
  const a: Point = [14, 25],
    d: Point = [-17, 11];
  for (const b of [
    [16, 26],
    [-55, -20],
    [25, 55],
  ] as Point[]) {
    const centers: Point[] = [];
    let tx = 0,
      ty = 0,
      angle = 0;
    const c = {
      save() {},
      restore() {},
      beginPath() {},
      clip() {},
      lineTo() {},
      bezierCurveTo() {},
      closePath() {},
      stroke() {},
      fill() {},
      moveTo() {},
      quadraticCurveTo() {},
      translate(x: number, y: number) {
        tx = x;
        ty = y;
      },
      rotate(r: number) {
        angle = r;
      },
      arc(x: number, y: number) {
        centers.push([tx + x * Math.cos(angle) - y * Math.sin(angle), ty + x * Math.sin(angle) + y * Math.cos(angle)]);
      },
    };
    drawArm(c as unknown as Pen, "morgan", false, a, b, d, 10, 1, true);
    const expected = [a, b, b, d];
    assert.equal(centers.length, expected.length);
    centers.forEach(([x, y], i) => {
      assert.ok(Math.hypot(x - expected[i][0], y - expected[i][1]) < 1e-6);
    });
  }
});

test("the loaded foot stays fixed in world space across forward and backward steps", () => {
  for (const id of castNames) {
    const height = 178,
      scale = (height / 200) * (id === "chopper" ? 0.84 : 1);
    for (let sign of [1, -1]) {
      const side = sign === 1 ? "front" : "back";
      const x0 = target(id, "run", 0, 0)[side] * scale;
      for (let i = 0; i <= 120; i++) {
        const s = (sign * i) / 120;
        const p = target(id, "run", i / 120, s * 4);
        const x = p[side] * scale + stepDistance(id, height) * s;
        assert.ok(Math.abs(x - x0) < 1e-6, id);
        assert.equal(p[side === "front" ? "liftFront" : "liftBack"], 0);
      }
    }
  }
});

test("all fighters transfer weight before contact, with a continuous first drawing", () => {
  for (const id of castNames)
    for (const hz of [60, 120, 144]) {
      const m = new Motion();
      const from = m.sample(id, "coil", 0, 0, 0);
      const start = m.sample(id, "strike", 1 / hz, 0, 0);
      assert.deepEqual(start, from);
      const end = target(id, "strike", 0.11, 0);
      for (let i = 1; i <= Math.ceil(hz * 0.1); i++) {
        const p = m.sample(id, "strike", (i + 1) / hz, 0, 0);
        if (i === 1) {
          const hip = (p.shift - from.shift) / (end.shift - from.shift);
          const hand = (p.nearX - from.nearX) / (end.nearX - from.nearX);
          assert.ok(hip > hand && hip < 0.2, id);
        }
        assert.ok(Object.values(p).every(Number.isFinite));
        if (i / hz > 0.095) assert.deepEqual(p, target(id, "strike", (i + 1) / hz, 0));
      }
    }
});

test("braking from either half of a stride keeps a support foot and settles into stance", () => {
  for (const id of castNames)
    for (const stride of [0, 1.8, 3.9, 4, 5.9, 7.8]) {
      const m = new Motion();
      const run = m.sample(id, "run", 0, stride, 0);
      assert.deepEqual(m.sample(id, "idle", 0.01, stride, 0), run);
      for (let i = 1; i <= 27; i++) {
        const t = 0.01 + i / 120;
        const p = m.sample(id, "idle", t, stride, 0);
        assert.equal(Math.min(p.liftFront, p.liftBack), 0, id);
        if (i === 27) assert.deepEqual(p, target(id, "idle", t, stride));
      }
    }
});

test("a knockdown turns gradually and a restarted clock cannot carry over the fall", () => {
  for (const id of castNames) {
    const m = new Motion();
    m.sample(id, "hurt", 0, 0, 0);
    assert.equal(m.sample(id, "down", 0.03, 0, 0).fall, 0);
    const halfway = m.sample(id, "down", 0.135, 0, 0);
    assert.ok(Math.abs(halfway.fall - 0.5) < 0.001);
    assert.equal(m.sample(id, "down", 0.26, 0, 0).fall, 1);
    assert.deepEqual(m.sample(id, "idle", 0, 0, 0), target(id, "idle", 0, 0));
    assert.equal(m.flutter, 0);
  }
});
