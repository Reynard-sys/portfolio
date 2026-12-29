import { strict as assert } from "node:assert";
import { test } from "node:test";
import { AbyssalShadowsController } from "../src/components/portfolio/oceanAbyssalShadows";
import { Beast } from "../src/components/portfolio/seaBeastMasks";
import { getPerfTier, setSessionPerfTier } from "../src/lib/perfProfile";

const chart = {
  dt: 1 / 60, time: 0, camY: 0, stageW: 1280, stageH: 724,
  worldOffsetLeft: 20, worldContentW: 1240, worldContentH: 2960,
  reducedMotion: true, engine: null,
};

test("each silhouette appears on the chart, within the original shadow budgets", t => {
  const previousTier = getPerfTier();
  t.after(() => setSessionPerfTier(previousTier));
  const patrol = new AbyssalShadowsController();
  for (const tier of ["high", "low"] as const) {
    setSessionPerfTier(tier);
    const seen = new Set<number>();
    const sizes = new Set<number>();
    for (let camY = 0; camY < chart.worldContentH; camY += 100) {
      for (const shadow of patrol.update({ ...chart, camY })) {
        seen.add(shadow.species);
        sizes.add(shadow.scale);
      }
    }
    assert.deepEqual(seen, new Set(Object.values(Beast)));
    assert.ok(sizes.size >= 3);
    const all = patrol.update({ ...chart, stageH: chart.worldContentH });
    assert.equal(all.length, tier === "low" ? 4 : 6);
    assert.equal(all[0], patrol.update(chart)[0], "reuse the pooled slots");
  }
});

test("the adrift pair stays still with reduced motion and fits a phone after rotation", () => {
  const patrol = new AbyssalShadowsController("adrift");
  const adrift = { ...chart, stageH: 480, worldContentH: 480, worldOffsetLeft: 0 };
  const initial = structuredClone(patrol.update(adrift));
  assert.deepEqual(initial.map(s => s.species), [Beast.whiskerDragon, Beast.seaCow]);
  assert.deepEqual(patrol.update({ ...adrift, time: 15 }), initial);
  const resized = patrol.update({ ...adrift, stageW: 390, worldContentW: 390 });
  for (const [index, shadow] of resized.entries()) {
    assert.ok(shadow.x > 0 && shadow.x < 390);
    assert.ok(shadow.scale < initial[index].scale);
  }
});

test("switching to a long route keeps both ends populated even with motion off", () => {
  const patrol = new AbyssalShadowsController();
  const full = { ...chart, worldContentH: 24000 };
  patrol.update(chart);
  assert.ok(patrol.update(full).length > 0);
  assert.ok(patrol.update({ ...full, camY: full.worldContentH - full.stageH }).length > 0);
});

test("only the splashed beast dives, then rejoins its normal depth cycle", () => {
  const patrol = new AbyssalShadowsController();
  const control = new AbyssalShadowsController();
  const [target] = patrol.update(chart);
  patrol.onSurfaceSplash(target.x - chart.worldOffsetLeft, target.y);
  const swim = { ...chart, reducedMotion: false };
  const after = patrol.update(swim);
  const baseline = control.update(swim);
  assert.ok(after[0].depth > baseline[0].depth);
  assert.equal(after[1].depth, baseline[1].depth);
  for (let i = 1; i <= 240; i++) {
    swim.time = i * swim.dt;
    patrol.update(swim);
    control.update(swim);
  }
  assert.equal(after[0].depth, baseline[0].depth);
});
