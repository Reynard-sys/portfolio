import * as THREE from "three";
import { TAIL_AT } from "./foxFigure";
import { PAINT, detail, sides } from "./foxLines";
import { Fittings, V } from "./goingMerry";
import { createCloudPuffGeometry } from "./shapes";
import type { RenderTracker } from "./tracker";

/* ============================================================================
   COUP DE TOOT
   The fox ship has no cannon at her stern. She has the back end of a fox.
   ============================================================================ */

const { sin, cos } = Math;
const { clamp, smoothstep } = THREE.MathUtils;

/** Where the wind breaks, in ship coordinates (bow +X). */
export const VENT = V(TAIL_AT.x - 0.95, 1.42);

/** Two round haunches under the tails, with a tuft of cream fluff below. The origin is the point they swell from. */
export function createHaunches(tracker: RenderTracker, paint: THREE.Material) {
  const f = new Fittings();
  for (const s of sides) {
    f.ball(V(0, 0, s * 0.56), PAINT.fur, 0.92, 0.98, 0.86, detail(44, 20));
  }
  for (const [y, z, r] of [[-0.86, 0, 0.42], [-0.78, 0.4, 0.33], [-0.78, -0.4, 0.33]])
    f.ball(V(-0.3, y, z), PAINT.cream, r, r * 0.8, r, detail(28, 12));
  const mesh = new THREE.Mesh(tracker.trackGeo(f.bake()), paint);
  mesh.name = "Haunches";
  mesh.position.set(TAIL_AT.x + 0.08, 1.5, 0);
  return mesh;
}

export interface Toot {
  /** When it starts and how long it lasts, in seconds on the caller's clock. */
  at: number;
  lasts: number;
  puffs: number;
  size: number;
  speed: number;
  /** How wide the cone opens, 0 to 1. */
  spread: number;
  /** Seconds before a puff has thinned away. */
  life: number;
}

/** Position and direction of the vent at a moment in the past. */
export type VentAt = (time: number, at: THREE.Vector3, out: THREE.Vector3) => void;

const noise = (n: number) => {
  const v = sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Rolling puffs of gas. Each one's flight follows from its birth, so any moment can be
 * drawn on its own and nothing has to be simulated.
 */
export function createGas(tracker: RenderTracker, toots: Toot[]) {
  const all = toots.flatMap((toot, k) =>
    Array.from({ length: toot.puffs }, (_, i) => {
      const n = i + k * 97;
      return {
        toot,
        born: toot.at + (toot.lasts * i) / toot.puffs,
        turn: i * 2.39996,
        cone: Math.sqrt((i * 0.618) % 1) * toot.spread,
        pace: toot.speed * (0.55 + 0.6 * noise(n + 3)),
        size: toot.size * (0.6 + 0.75 * noise(n + 11)),
        spin: noise(n + 23) * 6,
        tint: noise(n + 31),
      };
    })
  );
  const material = tracker.trackMat(new THREE.MeshLambertMaterial({ emissive: 0xffffff }));
  const mesh = new THREE.InstancedMesh(tracker.trackGeo(createCloudPuffGeometry(3, detail(8, 4))), material, all.length);
  mesh.frustumCulled = false;
  mesh.setColorAt(0, new THREE.Color());

  const at = V(0, 0), out = V(0, 0), side = V(0, 0), up = V(0, 1), way = V(0, 0);
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), scale = V(0, 0);
  const fresh = new THREE.Color(), stale = new THREE.Color(), tint = new THREE.Color();

  return {
    mesh,
    /** `drift` is how far the air has slid aft since a given moment. */
    update(time: number, night: number, vent: VentAt, drift: (since: number) => number) {
      let shown = 0;
      fresh.setHex(night > 0.5 ? 0xcdf25a : 0xeef07a);
      stale.setHex(night > 0.5 ? 0x2f8a62 : 0x9cc84c);
      material.emissive.setHex(night > 0.5 ? 0x16402c : 0x3c5212);
      for (const p of all) {
        const age = time - p.born;
        if (age <= 0 || age >= p.toot.life) continue;
        vent(p.born, at, out);
        side.set(1, 0, 0);
        way.copy(out)
          .addScaledVector(side, cos(p.turn) * p.cone)
          .addScaledVector(up, sin(p.turn) * p.cone * 0.7)
          .normalize();
        // Bursts out, then the air stops it and it rolls upward
        const run = (p.pace * (1 - Math.exp(-age * 4.2))) / 4.2;
        at.addScaledVector(way, run);
        at.y += 0.5 * age * age;
        at.z += drift(p.born);
        const old = age / p.toot.life;
        const size = p.size * (1 - Math.exp(-age * 9)) * (1 + 0.8 * old) * (1 - smoothstep(old, 0.55, 1));
        scale.set(size * 1.08, size, size);
        turn.setFromEuler(euler.set(p.spin + age * 0.7, p.spin * 2 + age, p.turn));
        mesh.setMatrixAt(shown, matrix.compose(at, turn, scale));
        mesh.setColorAt(shown, tint.copy(fresh).lerp(stale, clamp(old * 1.25 + p.tint * 0.22 - 0.05, 0, 1)));
        shown++;
      }
      mesh.count = shown;
      mesh.visible = shown > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    },
    dispose: () => mesh.dispose(),
  };
}
