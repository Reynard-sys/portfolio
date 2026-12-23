// Run with: npx tsc tests/paper-flip-physics.test.ts --outDir build/tests --target es2020 --module commonjs --skipLibCheck && node --test build/tests/tests/paper-flip-physics.test.js
import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  ALL_PERSONALITY_IDS,
  COMPANION_STRIP_COUNT,
  FlipVariationDeck,
  createDragPreviewProfile,
  createSeededRng,
  evaluateDragHandoff,
  evaluateMobileLeafFrame,
  evaluatePaperLeafFrame,
  type FlipDirection,
} from "../src/components/portfolio/paperFlipPhysics";

test("FlipVariationDeck never repeats the same personality consecutively and cycles all personalities", () => {
  const deck = new FlipVariationDeck(createSeededRng(42));
  const seen = new Set<string>();
  let prevId: string | null = null;
  const durations = new Set<number>();

  for (let i = 0; i < 36; i++) {
    const trigger = i % 3 === 0 ? "corner-bottom" : i % 3 === 1 ? "tab" : "button";
    const profile = deck.next(trigger);
    assert.notEqual(
      profile.id,
      prevId,
      `Flip #${i} repeated personality ${profile.id}`
    );
    prevId = profile.id;
    seen.add(profile.id);
    durations.add(profile.durationMs);
  }

  for (const id of ALL_PERSONALITY_IDS) {
    assert.ok(seen.has(id), `Expected variation deck to include ${id}`);
  }
  assert.ok(
    durations.size >= 8,
    `Expected organic micro-jitter across flip durations, saw ${durations.size} unique values`
  );
});

test("evaluatePaperLeafFrame satisfies exact start/end boundaries with zero pop for all personalities", () => {
  const deck = new FlipVariationDeck(createSeededRng(7));
  const dirs: FlipDirection[] = ["next", "prev"];

  for (let pIdx = 0; pIdx < ALL_PERSONALITY_IDS.length; pIdx++) {
    const profile = deck.next("button");
    for (const dir of dirs) {
      const start = evaluatePaperLeafFrame(profile, 0, dir);
      const end = evaluatePaperLeafFrame(profile, 1, dir);

      // At p=0 every strip must sit flush at 0 deg with zero shading/sheen/shadows
      for (const s of start.strips) {
        assert.equal(s.worldAngleDeg, 0);
        assert.equal(s.deltaAngleDeg, 0);
        assert.equal(s.frontShadeOpacity, 0);
        assert.equal(s.frontSheenOpacity, 0);
        assert.equal(s.backShadeOpacity, 0);
        assert.equal(s.backSheenOpacity, 0);
      }
      assert.equal(start.shadows.departingOpacity, 0);
      assert.equal(start.shadows.arrivingOpacity, 0);
      assert.equal(start.rootAttitude.pitchXDeg, 0);
      assert.equal(start.rootAttitude.yawZDeg, 0);

      // At p=1 every strip must sit flush at 180 deg with zero shading/sheen/shadows
      const sign = dir === "next" ? -1 : 1;
      const sumDeltas = end.strips.reduce((acc, s) => acc + s.deltaAngleDeg, 0);
      assert.ok(
        Math.abs(sumDeltas - sign * 180) < 1e-6,
        `Sum of nested strip deltas must equal ${sign * 180}, got ${sumDeltas}`
      );
      for (const s of end.strips) {
        assert.equal(s.worldAngleDeg, 180);
        assert.equal(s.frontShadeOpacity, 0);
        assert.equal(s.frontSheenOpacity, 0);
        assert.equal(s.backShadeOpacity, 0);
        assert.equal(s.backSheenOpacity, 0);
      }
      assert.equal(end.shadows.departingOpacity, 0);
      assert.equal(end.shadows.arrivingOpacity, 0);
      assert.ok(Math.abs(end.rootAttitude.pitchXDeg) < 1e-6);
      assert.ok(Math.abs(end.rootAttitude.yawZDeg) < 1e-6);
    }
  }
});

test("paper exhibits real flexible bend: early outer peel, mid-flight aerodynamic drag, and spine-first landing", () => {
  const deck = new FlipVariationDeck(createSeededRng(101));
  const profile = deck.next("corner-bottom");

  // 1. Early turn (p=0.14): outer tip lifts higher than spine (real corner peel)
  const early = evaluatePaperLeafFrame(profile, 0.14, "next");
  const earlySpine = early.strips[0].worldAngleDeg;
  const earlyTip = early.strips[early.strips.length - 1].worldAngleDeg;
  assert.ok(
    earlyTip > earlySpine + 6,
    `Expected outer tip (${earlyTip.toFixed(1)}) to lift ahead of spine (${earlySpine.toFixed(1)}) on peel`
  );

  // 2. Mid-flight (p=0.52): spine leads while outer tip trails under air resistance
  const mid = evaluatePaperLeafFrame(profile, 0.52, "next");
  const midSpine = mid.strips[0].worldAngleDeg;
  const midTip = mid.strips[mid.strips.length - 1].worldAngleDeg;
  assert.ok(
    midSpine > midTip + 18,
    `Expected spine (${midSpine.toFixed(1)}) to lead trailing tip (${midTip.toFixed(1)}) mid-arc`
  );
  assert.ok(
    mid.shadows.departingOpacity > 0.05 || mid.shadows.arrivingOpacity > 0.05,
    "Expected visible cast shadow onto underlying pages mid-flight"
  );

  // 3. Approaching touchdown (p=0.82): spine already landed near 180 while outer edge rolls flat
  const landing = evaluatePaperLeafFrame(profile, 0.82, "next");
  const landSpine = landing.strips[0].worldAngleDeg;
  const landTip = landing.strips[landing.strips.length - 1].worldAngleDeg;
  assert.ok(
    landSpine >= 175 && landTip < landSpine - 6,
    `Expected spine (${landSpine.toFixed(1)}) to roll flat before outer edge (${landTip.toFixed(1)})`
  );

  // 4. All angles stay inside [0, 180] and inner spine remains 100% locked across 50 sampled frames
  for (let step = 0; step <= 50; step++) {
    const frame = evaluatePaperLeafFrame(profile, step / 50, "next");
    assert.equal(frame.rootAttitude.pitchXDeg, 0, "Spine must not pitch out of binding");
    assert.equal(frame.rootAttitude.yawZDeg, 0, "Spine must not yaw away from center seam");
    assert.ok(frame.rootAttitude.liftZPx <= 1, "Spine must stay seated inside gutter");
    assert.equal(frame.strips[0].skewYDeg, 0, "Spine strip 0 must remain strictly vertical");
    assert.equal(frame.strips[1].skewYDeg, 0, "Spine strip 1 must remain strictly vertical");
    assert.equal(frame.strips[2].skewYDeg, 0, "Spine strip 2 must remain strictly vertical");
    for (const s of frame.strips) {
      assert.ok(
        s.worldAngleDeg >= 0 && s.worldAngleDeg <= 180,
        `Strip angle ${s.worldAngleDeg} out of physical [0, 180] bounds`
      );
    }
  }
});

test("companion draft-lift and lead-vellum sheets activate mid-flip and vanish cleanly at boundaries", () => {
  const deck = new FlipVariationDeck(createSeededRng(12));
  let sawDraft = false;
  let sawVellum = false;

  for (let i = 0; i < 12; i++) {
    const profile = deck.next("button");
    if (profile.companionMode === "draft-lift") {
      sawDraft = true;
      const mid = evaluatePaperLeafFrame(profile, 0.34, "next");
      assert.equal(mid.companion.visible, true);
      assert.equal(mid.companion.deltaAnglesDeg.length, COMPANION_STRIP_COUNT);
      assert.ok(mid.companion.opacity > 0.2);
      const end = evaluatePaperLeafFrame(profile, 1, "next");
      assert.equal(end.companion.visible, false);
    } else if (profile.companionMode === "lead-vellum") {
      sawVellum = true;
      const early = evaluatePaperLeafFrame(profile, 0.3, "next");
      assert.equal(early.companion.visible, true);
      assert.ok(early.companion.opacity > 0.2);
      const end = evaluatePaperLeafFrame(profile, 1, "next");
      assert.equal(end.companion.visible, false);
    }
  }

  assert.ok(sawDraft, "Expected at least one draft-lift personality in deck");
  assert.ok(sawVellum, "Expected at least one lead-vellum personality in deck");
});

test("mobile single-column leaf flip smoothly peels forward and lays down backward", () => {
  const profile = createDragPreviewProfile(0.65);

  const nextStart = evaluateMobileLeafFrame(profile, 0, "next");
  const nextMid = evaluateMobileLeafFrame(profile, 0.45, "next");
  const nextEnd = evaluateMobileLeafFrame(profile, 1, "next");
  assert.equal(nextStart.rootOpacity, 1);
  assert.equal(nextStart.strips[0].worldAngleDeg, 0);
  assert.ok(nextMid.strips[0].worldAngleDeg > 25);
  assert.equal(nextEnd.rootOpacity, 0);

  const prevStart = evaluateMobileLeafFrame(profile, 0, "prev");
  const prevEnd = evaluateMobileLeafFrame(profile, 1, "prev");
  assert.equal(prevStart.rootOpacity, 0);
  assert.equal(prevEnd.rootOpacity, 1);
  assert.equal(prevEnd.strips[0].worldAngleDeg, 0);
});

test("evaluateDragHandoff commits on sufficient progress or forward flick velocity, cancels otherwise", () => {
  assert.equal(evaluateDragHandoff(0.42, 0).commit, true);
  assert.equal(evaluateDragHandoff(0.18, 0.9).commit, true);
  assert.equal(evaluateDragHandoff(0.18, 0.05).commit, false);
  assert.equal(evaluateDragHandoff(0.45, -0.8).commit, false);

  const plan = evaluateDragHandoff(0.5, 1.2, 640);
  assert.equal(plan.toProgress, 1);
  assert.ok(plan.durationMs >= 150 && plan.durationMs <= 520);
});
