import * as THREE from "three";
import { Fittings, merryPaints, white } from "./goingMerry";
import { buildSunnyHull, beam, gold, length } from "./sunnyHull";
import { buildLion } from "./sunnyLion";
import { buildSunnyRig } from "./sunnyRig";
import { buildSunnyDeck } from "./sunnyDeck";
import { createSurface } from "./surfaces";
import type { RenderTracker } from "./tracker";

/** Thousand Sunny. As on the Merry, +X is forward and y=0 is the waterline. */
export function createThousandSunny(tracker: RenderTracker) {
  const group = new THREE.Group();
  group.name = "Thousand Sunny";
  const fittings = new Fittings(),
    windows = new Fittings();
  buildSunnyHull(fittings);
  buildSunnyDeck(fittings, windows);
  const main = buildSunnyRig(tracker, group, fittings);
  const lion = new Fittings();
  buildLion(lion);

  const { wood, paint } = merryPaints(tracker);
  const brass = createSurface(tracker, "brass", { vertexColors: true, metalness: 0.32, roughness: 0.38 });
  const glass = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x40bedb,
      emissive: 0xff9826,
      roughness: 0.22,
      emissiveIntensity: 0.06,
    }),
  );
  function add(name: string, geometry: THREE.BufferGeometry, mat: THREE.Material) {
    const mesh = new THREE.Mesh(tracker.trackGeo(geometry), mat);
    mesh.name = name;
    group.add(mesh);
  }
  add("Lion and crossbones", lion.bake(), paint);
  add(
    "Gilt fittings",
    fittings.bake((t) => t === gold),
    brass,
  );
  add(
    "Painted trim",
    fittings.bake((t) => t === white || t === 0xffcb17),
    paint,
  );
  add("Hull, deck and rigging", fittings.bake(), wood);
  add("Windows and lanterns", windows.bake(), glass);

  return {
    group,
    main,
    halfLength: length,
    halfBeam: beam,
    setNight(night: number) {
      glass.emissiveIntensity = THREE.MathUtils.lerp(0.06, 4.5, night);
      main.material.emissiveIntensity = THREE.MathUtils.lerp(0.13, 0.08, night);
    },
  };
}
