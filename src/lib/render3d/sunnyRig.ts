import * as THREE from "three";
import { Fittings, V, facing, oak, patch, pine, rope, white } from "./goingMerry";
import { merryCanvas } from "./merryCanvas";
import { createSurface } from "./surfaces";
import type { RenderTracker } from "./tracker";
import { dark, detail, gold, lawn, line, red, sides } from "./sunnyHull";

const { cos, sin, PI } = Math;
export const fore = 0.83,
  aft = -3.34;

export function sunnyMasts(f: Fittings) {
  for (const [x, foot, top, r] of [
    [fore, lawn, 9.41, 0.245],
    [aft, 3.92, 11.27, 0.214],
  ]) {
    const p = (y: number) => V(x, y);
    f.rod(p(foot), p(top), pine, r, 0.114, 22);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      f.rod(p(foot).add(V(r * cos(a), 0, r * sin(a))), p(top).add(V(0.114 * cos(a), 0, 0.114 * sin(a))), oak, 0.007);
    }
    for (const y of [foot + 0.16, foot + 0.37, top - 0.71, top - 0.36, top - 0.23]) {
      const radius = y > top - 1 ? 0.152 : r + 0.03;
      f.rod(p(y), p(y + 0.063), rope, radius, radius, 18);
    }
    const tip = x === fore ? 10.98 : 12.91;
    f.rod(p(top), p(tip), oak, 0.047, 0.038, 12);
    f.ball(p(tip), gold, 0.078);
    for (const y of [tip - 0.103, tip - 0.807]) f.rod(p(y), p(y + 0.055), dark, 0.071);
  }
  for (const [y, r, c] of [
    [5.36, 0.586, oak],
    [8.35, 0.529, oak],
    [11.28, 0.446, white],
  ]) {
    f.rod(V(aft, y - 0.341), V(aft, y), c, 0.186, r, 26);
    f.rod(V(aft, y), V(aft, y + 0.096), c, r, r, 26);
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5;
      f.rod(V(aft, y - 0.33), V(aft + r * cos(a), y, r * sin(a)), c === white ? 0xd6cdbf : rope, 0.038);
    }
  }
  // Ratlines fan out to the chainplates above the Soldier Dock.
  for (const s of sides) {
    const base = (u: number) => V(-0.326 + 0.804 * u, 1.992, 2.325 * s);
    const top = (u: number) => V(fore - 0.191 + u * 0.219, 8.712, 0.143 * s);
    for (let i = 0; i <= 4; i++) {
      f.rod(base(i / 4), top(i / 4), rope, 0.019);
      f.ball(base(i / 4), dark, 0.063);
    }
    for (let i = 1; i <= 28; i++) f.rod(base(0).lerp(top(0), i / 30), base(1).lerp(top(1), i / 30), rope, 0.012);
    f.rod(V(fore, 8.77, s * 0.114), V(aft, 11.18, s * 0.12), rope, 0.014);
  }
}

export function buildSunnyRig(tracker: RenderTracker, group: THREE.Group, f: Fittings) {
  sunnyMasts(f);
  const cloth = (map: THREE.Texture | null = null, vertexColors = false) =>
    createSurface(tracker, "cloth", {
      map,
      vertexColors,
      side: THREE.DoubleSide,
      matte: true,
      emissive: map ? 0xffffff : 0x000000,
      emissiveMap: map,
      emissiveIntensity: 0.13,
      detailBump: 0.004,
      detailScale: 0.4,
    });
  function add(name: string, geo: THREE.BufferGeometry, material: THREE.MeshStandardMaterial) {
    const mesh = new THREE.Mesh(tracker.trackGeo(geo), material);
    mesh.name = name;
    group.add(mesh);
    return mesh;
  }
  const banner = cloth(merryCanvas(tracker, "flag"));
  for (const [x, y, w] of [
    [fore, 10.91, 1.43],
    [aft, 12.84, 1.43],
  ]) {
    add(
      "Pirate flag",
      patch(detail(32), detail(12), (u, v) =>
        V(
          x - w * u * (1 - 0.12 * u ** 4 * sin(v * PI)),
          y - w * (0.518 * v + 0.046 * sin(u * 6.7)),
          w * (0.065 * sin(u * PI * 2.2) + 0.35 * u),
        ),
      ),
      banner,
    );
  }

  const plain = cloth(null, true);
  const panels = new Fittings();
  const { main: canvas, top, stripes } = sunnySails(f);
  const main = add("Straw Hat mainsail", canvas, cloth(merryCanvas(tracker, "main")));
  panels.add(top, 0xfff7e2);
  stripes.forEach((g, i) => panels.add(g, i % 2 ? 0x432331 : red));
  add("Topsail and spanker", panels.bake(), plain);
  return main;
}

/** The arcade and portfolio share the same cuts of cloth and spar positions. */
export function sunnySails(f: Fittings) {
  // A single sheet per square sail. The boltrope and loops use the
  // same coordinates as the canvas so its corners stay on the spars.
  function square(main: boolean) {
    const x = (main ? fore : aft) + 0.235,
      y = main ? 8.49 : 11.03;
    const width = main ? 4.085 : 2.93,
      drop = main ? 5.41 : 3.48;
    const yard = (z: number, h = 0) => V(x - z * (main ? 0.155 : 0.07), y - h, z);
    const count = main ? 14 : 10;
    const sail = (u: number, v: number) => {
      const w = 1 - 2 * u,
        belly = sin(PI * v);
      const p = yard(w * width * (1 + 0.094 * belly - (main ? 0.449 * v ** 5 : 0)));
      const fluting = 1 - cos(2 * PI * count * u);
      p.x += 0.026 + belly * (main ? 1.456 : 0.945) * (1 - 0.41 * w * w) + 0.022 * fluting;
      if (main) p.x += (0.48 - 2.54 * w ** 6) * v ** 4;
      p.y -= 0.136 + v * drop + 0.036 * fluting * (1 - v) ** 4;
      if (main) p.y += (1.05 - 0.34 * w * w - 0.72 * w ** 8) * v ** 4;
      return p;
    };
    for (const h of main ? [0] : [0, drop + 0.215]) {
      f.rod(yard(-width - 0.34, h), yard(width + 0.34, h), pine, 0.088, 0.088, 16);
      for (let i = 0; i <= count; i++) {
        const z = width * (1 - (2 * i) / count);
        f.rod(yard(z - 0.035, h), yard(z + 0.035, h), rope, 0.102, 0.102, 12);
        f.rod(yard(z, h), sail(i / count, h === 0 ? 0 : 1), rope, 0.024);
      }
    }
    for (const u of [0, 1]) {
      line(f, (t) => sail(u, t), 0xe0c496, 0.017, 36);
      if (main) f.rod(sail(u, 1), V(-1.436, 2.877, 2.332 * (1 - 2 * u)), rope, 0.028);
    }
    if (!main) {
      for (let i = 1; i < count; i++) line(f, (t) => sail(i / count, t), 0xe9d8ba, 0.008);
    }
    return facing(patch(count * detail(7), detail(36), sail), () => V(1, 0));
  }
  // Red and charcoal spanker on its own pair of booms.
  const boom = (u: number, v: number) =>
    V(aft - 2.545 * u, 8.311 + 0.77 * u - v * (2.77 + 0.777 * u), 0.158 + 2.358 * u);
  const spanker = (u: number, v: number) => {
    const p = boom(u, v);
    const wind = sin(PI * v) * (0.77 + 0.084 * cos(14 * PI * u));
    p.x += wind * 0.64;
    p.z += wind * 0.78;
    p.y += (v - 0.5) * (0.272 + 0.081 * (1 - cos(14 * PI * u)));
    return p;
  };
  for (const h of [0, 1]) {
    f.rod(boom(-0.036, h), boom(1.054, h), oak, 0.064, 0.05, 12);
    for (let i = 0; i <= 7; i++) {
      f.rod(boom(i / 7 - 0.009, h), boom(i / 7 + 0.009, h), dark, 0.081);
      f.rod(boom(i / 7, h), spanker(i / 7, h), rope, 0.024);
    }
  }
  const stripes = Array.from({ length: 7 }, (_, i) =>
    patch(detail(8), detail(24), (u, v) => spanker((i + u) / 7, v)),
  );
  return { main: square(true), top: square(false), stripes };
}
