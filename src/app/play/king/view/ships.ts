import * as THREE from "three";
import { SHIPS } from "../sim/story";
import type { Foe, Hero, Hull, SeaEvent, Trader } from "../sim/types";
import type { Quality } from "./toon";
import { createAtlas } from "./ship-atlas";
import { shipBody, shipDepth, shipGhost, shipInk, shipShell } from "./ship-material";
import { loadMerry } from "./ship-merry";
import { shipGeometry, type ShipKind } from "./ship-models";

export type { ShipKind } from "./ship-models";

/** Draw order: scenery 0, water 1, marks on the water 2, hidden-ship hatching 3, ships and effects 4. */
export const ORDER = { decals: 2, ghosts: 3, ships: 4 } as const;

const MODEL_LENGTH = 10;
const SINK_TIME = 1.4;
/** Ships further than this from the hero are off screen. */
const FAR = 95;
const CAPACITY: Record<ShipKind, number> = {
  merry: 1, sunny: 1, heron: 1, night: 1, trader: 8,
  cutter: 24, brig: 16, mortar: 16, rammer: 16, powder: 16, warship: 10, seaking: 8, turret: 24,
  axehand: 2, gatekeeper: 2, admiral: 2, reynard: 2,
};
const WHITE = new THREE.Color(0xffffff);
const FROST = new THREE.Color(0x8fe4ff);
const EMBER = new THREE.Color(0xff6a1c);
const HURT = new THREE.Color(0xffe2d6);

/** Geometry and paint shared by the fleet and the menu models, freed when the last user leaves. */
class Yard {
  private static current?: Yard;
  private users = 0;
  private geometries = new Map<ShipKind, THREE.BufferGeometry>();
  private merry = loadMerry();
  readonly map: THREE.Texture;
  readonly body: THREE.Material;
  readonly ink: THREE.Material;
  readonly depth: THREE.Material;
  readonly heroGhost = shipGhost(0xffd54b);
  readonly foeGhost = shipGhost(0xff4a4a);

  static open(quality: Quality) {
    const yard = (Yard.current ??= new Yard(quality));
    yard.users++;
    return yard;
  }
  private constructor(quality: Quality) {
    this.map = createAtlas(quality, this.merry.painted);
    this.body = shipBody(this.map);
    this.ink = shipInk(1.7);
    this.depth = shipDepth();
  }
  geometry(kind: ShipKind) {
    let g = this.geometries.get(kind);
    if (!g) {
      g = shipGeometry(kind, this.merry);
      this.geometries.set(kind, g);
    }
    return g;
  }
  close() {
    if (--this.users) return;
    Yard.current = undefined;
    this.geometries.forEach((g) => g.dispose());
    for (const p of [...this.merry.wood, ...this.merry.cloth]) p.geometry.dispose();
    for (const m of [this.map, this.body, this.ink, this.depth, this.heroGhost, this.foeGhost]) m.dispose();
  }
}

/** All ships of one kind: paint, ink and the hatching for hidden ones, over the same instances. */
class Squadron {
  readonly group = new THREE.Group();
  readonly geometry: THREE.BufferGeometry;
  readonly meshes: THREE.InstancedMesh[] = [];
  readonly matrix: THREE.InstancedBufferAttribute;
  readonly a: THREE.InstancedBufferAttribute;
  readonly b: THREE.InstancedBufferAttribute;
  readonly t: THREE.InstancedBufferAttribute;
  shell?: THREE.InstancedMesh;
  count = 0;

  constructor(yard: Yard, readonly kind: ShipKind, readonly capacity: number, ghost: boolean) {
    // Same vertex buffers, own instance buffers.
    const g = (this.geometry = new THREE.BufferGeometry());
    const source = yard.geometry(kind);
    g.setIndex(source.index);
    for (const name in source.attributes) g.setAttribute(name, source.attributes[name]);
    const make = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(capacity * n), n).setUsage(THREE.DynamicDrawUsage);
    this.a = make(4); this.b = make(2); this.t = make(4);
    g.setAttribute("iA", this.a).setAttribute("iB", this.b).setAttribute("iT", this.t);
    this.matrix = make(16);
    const add = (material: THREE.Material, order: number) => {
      const m = new THREE.InstancedMesh(g, material, 0);
      m.instanceMatrix = this.matrix;
      m.frustumCulled = false;
      m.renderOrder = order;
      this.meshes.push(m);
      this.group.add(m);
      return m;
    };
    if (ghost && kind !== "turret") add(kind in SHIPS ? yard.heroGhost : yard.foeGhost, ORDER.ghosts);
    const body = add(yard.body, ORDER.ships);
    body.castShadow = body.receiveShadow = true;
    body.customDepthMaterial = yard.depth;
    add(yard.ink, ORDER.ships);
  }
  begin() {
    this.count = 0;
  }
  push(matrix: THREE.Matrix4, windup: number, wind: number, phase: number, snap: number, brace: number, aim: number, tint: THREE.Color, amount: number) {
    const i = this.count;
    if (i >= this.capacity) return;
    this.count++;
    matrix.toArray(this.matrix.array, i * 16);
    this.a.setXYZW(i, windup, wind, phase, snap);
    this.b.setXY(i, brace, aim);
    this.t.setXYZW(i, tint.r, tint.g, tint.b, amount);
  }
  end() {
    this.group.visible = this.count > 0;
    if (!this.count) return;
    for (const m of this.meshes) m.count = this.count;
    this.matrix.needsUpdate = this.a.needsUpdate = this.b.needsUpdate = this.t.needsUpdate = true;
  }
  dispose() {
    this.meshes.forEach((m) => m.dispose());
    this.shell?.dispose();
    this.group.removeFromParent();
    // The vertex buffers belong to the yard; only drop this geometry's own state.
    this.geometry.dispose();
  }
}

/** What the view remembers about one ship between frames. */
class Sailor {
  hull!: Hull;
  kind!: ShipKind;
  seen = 0;
  phase = 0;
  heel = 0;
  brace = 0;
  aim = 0;
  windup = 0;
  wind = 0;
  kick = 0;
  kickSpeed = 0;
  stretch = 0;
  dive = 0;
  sink = 0;
  sinkFor = SINK_TIME;
  x = 0;
  z = 0;
  a = 0;
  reset(hull: Hull, kind: ShipKind, phase: number) {
    this.hull = hull;
    this.kind = kind;
    this.phase = phase;
    this.heel = this.brace = this.aim = this.windup = this.wind = this.kick = this.kickSpeed = this.stretch = this.sink = 0;
    this.dive = (hull as Partial<Foe>).dive ?? 0;
  }
}

export type FleetFrame = { time: number; dt: number; alpha: number; height: (x: number, z: number) => number };

const angle = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

export function createFleet(scene: THREE.Object3D, quality: Quality) {
  const yard = Yard.open(quality);
  const root = new THREE.Group();
  root.name = "fleet";
  scene.add(root);
  const squadrons = new Map<ShipKind, Squadron>();
  const shellMaterial = shipShell();
  const foesById = new Map<number, Sailor>();
  const tradersById = new Map<number, Sailor>();
  const wrecks: Sailor[] = [];
  const spare: Sailor[] = [];
  const captain = new Sailor();
  let frameId = 0, heroShell = 0;
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, "YZX");
  const tint = new THREE.Color();

  const squadron = (kind: ShipKind) => {
    let sq = squadrons.get(kind);
    if (!sq) {
      sq = new Squadron(yard, kind, CAPACITY[kind], quality !== "low");
      squadrons.set(kind, sq);
      root.add(sq.group);
      if (kind in SHIPS) {
        const shell = new THREE.InstancedMesh(sq.geometry, shellMaterial, 1);
        shell.instanceMatrix = sq.matrix;
        shell.frustumCulled = false;
        shell.renderOrder = ORDER.ships;
        shell.visible = false;
        sq.shell = shell;
        sq.group.add(shell);
      }
    }
    return sq;
  };

  /** Follow the simulation and settle the secondary motion that it knows nothing about. */
  function steer(v: Sailor, h: Hull, f: FleetFrame, windup: number, dash: boolean) {
    v.x = h.px + (h.x - h.px) * f.alpha;
    v.z = h.py + (h.y - h.py) * f.alpha;
    v.a = h.pa + angle(h.pa, h.a) * f.alpha;
    const speed = Math.hypot(h.vx, h.vy);
    v.heel += (THREE.MathUtils.clamp(h.turn * 0.2 * Math.min(1, speed / 10), -0.32, 0.32) - v.heel) * ease(f.dt, 6);
    v.wind += (Math.min(1.2, speed / 17) - v.wind) * ease(f.dt, 3);
    // Yards swing so the painted side of the cloth turns towards the camera, which looks from the south.
    v.brace += (0.85 * Math.cos(v.a) - v.brace) * ease(f.dt, 3.5);
    // A wind-up let go kicks the hull back.
    if (v.windup > 0.75 && windup < 0.2) v.kickSpeed -= 7;
    v.windup = windup;
    // A 100 ms frame makes this spring gain energy and fling the rendered
    // ship away from its hitbox. Integrate recoil in bounded steps.
    const steps = Math.max(1, Math.ceil(f.dt * 60));
    const dt = f.dt / steps;
    for (let i = 0; i < steps; i++) {
      v.kickSpeed += (-v.kick * 190 - v.kickSpeed * 15) * dt;
      v.kick += v.kickSpeed * dt;
    }
    v.stretch += ((dash ? 1 : 0) - v.stretch) * ease(f.dt, dash ? 30 : 11);
  }

  function draw(v: Sailor, f: FleetFrame, dive: number, color: THREE.Color, amount: number) {
    const h = v.hull, size = h.length / MODEL_LENGTH, half = h.length * 0.38;
    const fixed = v.kind === "turret", beast = v.kind === "seaking";
    const c = Math.cos(v.a), n = Math.sin(v.a);
    let y = 0, pitch = 0, roll = 0;
    if (!fixed) {
      const bow = f.height(v.x + c * half, v.z + n * half), stern = f.height(v.x - c * half, v.z - n * half);
      const beam = half * 0.5;
      const right = f.height(v.x - n * beam, v.z + c * beam), left = f.height(v.x + n * beam, v.z - c * beam);
      y = (bow + stern + right + left) / 4 + Math.sin(f.time * 1.7 + v.phase) * 0.05 * h.length * 0.2;
      pitch = Math.atan2(bow - stern, half * 2) * 0.8 + Math.sin(f.time * 1.3 + v.phase) * 0.02 + v.wind * 0.03;
      roll = Math.atan2(left - right, beam * 2) * 0.6 + v.heel + Math.sin(f.time * 1.1 + v.phase * 2) * 0.025;
      if (beast) { pitch = 0; roll *= 0.3; }
    }
    let snap = 0;
    if (v.sink > 0 || v.sinkFor < SINK_TIME) {
      const k = v.sink;
      if (fixed) y -= k * k * size * 9;
      else if (beast) { y -= k * k * size * 9; roll += k * 1.1; }
      else {
        // Heave up from the blast, list, fold in the middle, then go down.
        y += Math.sin(Math.min(1, k * 4) * Math.PI) * size * 0.9 - Math.max(0, k - 0.4) ** 2 * size * 17;
        roll += Math.min(1, k * 1.8) * 0.55 * (v.phase % 2 > 1 ? 1 : -1);
        pitch += k * 0.18;
        snap = THREE.MathUtils.smoothstep(k, 0.16, 0.75);
      }
    }
    y -= dive * size * (beast ? 7.5 : 8);
    p.set(v.x + c * v.kick * size, y, v.z + n * v.kick * size);
    e.set(roll, -v.a, pitch - v.kick * 0.1);
    q.setFromEuler(e);
    const k = v.stretch;
    s.set(size * (1 + 0.26 * k), size * (1 - 0.1 * k), size * (1 - 0.16 * k));
    m.compose(p, q, s);
    squadron(v.kind).push(m, v.windup, v.wind, v.phase, snap, v.brace, v.aim, color, amount);
  }

  const sailor = (map: Map<number, Sailor>, id: number, h: Hull, kind: ShipKind) => {
    let v = map.get(id);
    if (!v || v.kind !== kind) {
      v = spare.pop() ?? new Sailor();
      v.reset(h, kind, (id * 2.399) % 6.283);
      v.brace = 0.85 * Math.cos(h.a);
      map.set(id, v);
    }
    v.hull = h;
    v.seen = frameId;
    return v;
  };
  const wreck = (v: Sailor) => {
    v.sink = 0.0001;
    v.windup = 0;
    v.sinkFor = v.kind === "axehand" || v.kind === "gatekeeper" || v.kind === "admiral" || v.kind === "reynard" ? SINK_TIME * 1.7 : SINK_TIME;
    wrecks.push(v);
  };
  const near = (h: Hull, hero: Hull) => Math.abs(h.x - hero.x) < FAR && Math.abs(h.y - hero.y) < FAR;

  return {
    group: root,
    sync(hero: Hero, foes: readonly Foe[], traders: readonly Trader[], frame: FleetFrame) {
      frameId++;
      squadrons.forEach((sq) => sq.begin());

      const kind = hero.ship;
      captain.hull = hero;
      captain.kind = kind;
      steer(captain, hero, frame, 0, hero.dash > 0);
      captain.aim = angle(captain.a, hero.aim);
      // White for a hit taken, never while a dash is keeping the ship safe.
      draw(captain, frame, 0, hero.flash > 0 ? HURT : WHITE, hero.flash > 0 ? 0.85 : 0);
      heroShell += ((hero.guard > 0 ? 1 : 0) - heroShell) * ease(frame.dt, hero.guard > 0 ? 40 : 16);
      const shell = squadron(kind).shell!;
      shell.visible = heroShell > 0.06;
      shellMaterial.uniforms.grow.value = heroShell;

      for (const f of foes) {
        if (f.dead) {
          const v = foesById.get(f.id);
          if (v) { foesById.delete(f.id); wreck(v); }
          continue;
        }
        if (!near(f, hero)) continue;
        const v = sailor(foesById, f.id, f, f.kind);
        steer(v, f, frame, f.windup, f.kind === "rammer" && Math.hypot(f.vx, f.vy) > 24);
        v.aim += angle(v.aim, angle(v.a, Math.atan2(captain.z - v.z, captain.x - v.x))) * ease(frame.dt, 5);
        let amount = 0;
        if (f.flash > 0) { tint.copy(HURT); amount = f.length > 12.5 ? 0.5 : 0.8; }
        else if (f.frozen > 0) { tint.copy(FROST); amount = 0.62; }
        else if (f.burning > 0) { tint.copy(EMBER); amount = Math.sin(frame.time * 22 + v.phase) > 0 ? 0.42 : 0.24; }
        v.dive += (f.dive - v.dive) * ease(frame.dt, 16);
        draw(v, frame, v.dive, tint, amount);
      }
      foesById.forEach((v, id) => {
        if (v.seen === frameId) return;
        foesById.delete(id);
        // Swept out of the list in the same step it died, or simply out of range.
        const foe = v.hull as Foe;
        if (foe.dead || foe.hp <= 0) wreck(v);
        else spare.push(v);
      });
      for (const t of traders) {
        if (!near(t, hero)) continue;
        const v = sailor(tradersById, t.id, t, "trader");
        steer(v, t, frame, 0, false);
        draw(v, frame, 0, WHITE, t.flash > 0 ? 0.9 : 0);
      }
      tradersById.forEach((v, id) => {
        if (v.seen === frameId) return;
        tradersById.delete(id);
        spare.push(v);
      });

      for (let i = wrecks.length - 1; i >= 0; i--) {
        const v = wrecks[i];
        v.sink += frame.dt / v.sinkFor;
        if (v.sink >= 1) {
          wrecks[i] = wrecks[wrecks.length - 1];
          wrecks.pop();
          v.sinkFor = SINK_TIME;
          spare.push(v);
          continue;
        }
        draw(v, frame, v.dive, v.sink < 0.07 ? WHITE : tint.set(0x2a1a2e), v.sink < 0.07 ? 1 : 0.3 * v.sink);
      }
      squadrons.forEach((sq) => sq.end());
    },
    /** Optional: shove a hull back when its own guns fire. Pass every event; others are ignored. */
    event(ev: SeaEvent) {
      if (ev.type !== "muzzle") return;
      const shove = (v: Sailor) => {
        if (Math.abs(v.x - ev.x) + Math.abs(v.z - ev.y) > v.hull.length * 0.9) return;
        v.kickSpeed -= Math.cos(ev.a - v.a) * 3.2;
        // A broadside rolls the ship away from its own smoke.
        v.heel -= Math.sin(ev.a - v.a) * 0.035;
      };
      shove(captain);
      foesById.forEach(shove);
    },
    /**
     * Call once after the first sync. Only the selected player ship and encounter models need drawing at zero
     * size, so all shaders compile before play. The next `sync` puts things back.
     */
    warm() {
      m.makeScale(0, 0, 0);
      for (const kind of Object.keys(CAPACITY) as ShipKind[]) {
        if (kind in SHIPS && kind !== captain.kind) continue;
        const sq = squadron(kind);
        sq.begin();
        sq.push(m, 0, 0, 0, 0, 0, 0, WHITE, 0);
        sq.end();
        if (sq.shell) sq.shell.visible = true;
      }
    },
    dispose() {
      squadrons.forEach((sq) => sq.dispose());
      squadrons.clear();
      shellMaterial.dispose();
      root.removeFromParent();
      yard.close();
    },
  };
}
export type Fleet = ReturnType<typeof createFleet>;
