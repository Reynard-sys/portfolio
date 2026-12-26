import * as THREE from "three";
import { landDistance } from "../sim/land";
import { ISLES, ROCKS, seaAt, WHIRLS, WORLD } from "../sim/map";
import { random } from "../sim/math";
import type { IsleModel } from "../sim/types";
import type { Quality } from "./toon";
import { loadIsle } from "./world-isles";
import { addBuoy, addFlotsam, buoyPlaces, createClouds, createFlags, createGates, createGulls, createRing, createSmoke, createWeather } from "./world-life";
import { Pile, worldInk, worldPaint } from "./world-mesh";
import { addRock } from "./world-rocks";

export type WorldState = {
  time: number;
  dt: number;
  /** What the camera looks at, in simulation units. */
  x: number;
  y: number;
  /** True once a gate stands open. */
  gates: readonly [boolean, boolean, boolean];
  captured: ReadonlySet<IsleModel>;
  /** True while Reynard fights: his arena shows its edge. */
  duel: boolean;
};
export type World = {
  /** Resolves once every island has loaded, the first sea first. */
  ready: Promise<void>;
  update(state: WorldState): void;
  /**
   * Call once after `ready` and then render a frame: everything is drawn wherever it is, so islands
   * reach the GPU now and not when they first come into view. The next `update` puts culling back.
   */
  warm(): void;
  dispose(): void;
};

/** Side of the squares that rocks are merged into. Small enough to cull, big enough to batch. */
const CHUNK = 104;

export function createWorld(scene: THREE.Scene, quality: Quality, captured: ReadonlySet<IsleModel>): World {
  const root = new THREE.Group();
  scene.add(root);
  const stop = new AbortController();
  const paint = worldPaint();
  const line = worldInk(1.8);
  const floatPaint = worldPaint({ floats: true });
  const floatLine = worldInk(1.6, { floats: true });
  const trash: { dispose(): void }[] = [paint, line, floatPaint, floatLine];

  /** Two draws: painted body and ink shell. */
  const draw = (parts: { body: THREE.BufferGeometry; ink: THREE.BufferGeometry }, into: THREE.Object3D, floats = false) => {
    const body = new THREE.Mesh(parts.body, floats ? floatPaint : paint);
    body.castShadow = body.receiveShadow = true;
    into.add(body, new THREE.Mesh(parts.ink, floats ? floatLine : line));
    trash.push(parts.body, parts.ink);
  };

  /* Rocks, cliffs, buoys and flotsam, merged per square of sea */
  const still = new Map<string, Pile>();
  const adrift = new Map<string, Pile>();
  const at = (map: Map<string, Pile>, x: number, y: number) => {
    const key = `${Math.floor(x / CHUNK)}:${Math.floor(y / CHUNK)}`;
    let pile = map.get(key);
    if (!pile) map.set(key, (pile = new Pile()));
    return pile;
  };
  ROCKS.forEach((k, i) => {
    const next = ROCKS[i + 1];
    const joined = k.kind === "cliff" && next?.kind === "cliff" && Math.hypot(next.x - k.x, next.y - k.y) < k.r + next.r;
    addRock(at(still, k.x, k.y), k, joined ? next : undefined);
  });
  for (const b of buoyPlaces()) addBuoy(at(adrift, b.x, b.y), b.x, b.y, b.port);
  const r = random("adrift");
  for (let i = 0, tries = 0; i < 46 && tries < 600; tries++) {
    const [x, y] = [20 + r() * (WORLD.width - 40), 20 + r() * (WORLD.height - 40)];
    const d = landDistance(x, y);
    if (d < 6 || (d > 26 && seaAt(x) !== 2) || WHIRLS.some((w) => Math.hypot(w.x - x, w.y - y) < w.r + 4)) continue;
    addFlotsam(at(adrift, x, y), x, y, i++);
  }
  for (const pile of still.values()) draw(pile.build(), root);
  for (const pile of adrift.values()) draw(pile.build(), root, true);

  const gates = createGates(root);
  const ring = createRing(root);
  const flags = createFlags(root);
  const clouds = createClouds(root, quality);
  const weather = createWeather(root, quality);
  trash.push(gates, ring, flags, clouds, weather, createGulls(root, quality), createSmoke(root, quality));

  const load = async (isle: (typeof ISLES)[number]) => {
    const parts = await loadIsle(isle.id, stop.signal);
    if (stop.signal.aborted) {
      parts.body.dispose();
      parts.ink.dispose();
      return;
    }
    const group = new THREE.Group();
    group.position.set(isle.x, 0, isle.y);
    group.rotation.y = -isle.turn;
    group.scale.setScalar(isle.scale);
    root.add(group);
    draw(parts, group);
    flags.add(isle, parts.poles, captured.has(isle.id));
  };
  const ready = (async () => {
    // One sea at a time. An island that fails to load leaves its rocks and mask in place.
    for (const sea of [0, 1, 2]) {
      const results = await Promise.allSettled(ISLES.filter((i) => i.sea === sea).map(load));
      if (stop.signal.aborted) return;
      for (const q of results) if (q.status === "rejected") console.warn("Island missing:", q.reason);
    }
  })();

  const unculled: THREE.Object3D[] = [];
  return {
    ready,
    update(s) {
      while (unculled.length) unculled.pop()!.frustumCulled = true;
      captured = s.captured;
      gates.update(s.dt, s.gates);
      ring.update(s.dt, s.duel);
      flags.update(s.dt, s.captured);
      clouds.update(s.time, s.dt);
      weather.update(s.x, s.y);
    },
    warm() {
      root.traverse((o) => {
        if (!o.frustumCulled) return;
        o.frustumCulled = false;
        unculled.push(o);
      });
      ring.warm();
      weather.warm();
    },
    dispose() {
      stop.abort();
      scene.remove(root);
      for (const t of trash) t.dispose();
    },
  };
}
