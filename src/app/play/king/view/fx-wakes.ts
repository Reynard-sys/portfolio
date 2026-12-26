import * as THREE from "three";
import type { Hull } from "../sim/types";
import { shared } from "./toon";

const POINTS = 40, SHIPS = 36, LIFE = 2;
/** One wake: a ring of stern positions, newest last. */
class Trail {
  owner?: Hull;
  seen = 0;
  head = 0;
  count = 0;
  run = 0;
  readonly x = new Float32Array(POINTS);
  readonly z = new Float32Array(POINTS);
  readonly nx = new Float32Array(POINTS);
  readonly nz = new Float32Array(POINTS);
  readonly born = new Float32Array(POINTS);
  readonly along = new Float32Array(POINTS);
  readonly wide = new Float32Array(POINTS);
  readonly force = new Float32Array(POINTS);
}

/** Foam ribbons that stay where the ships have been, all in one buffer. */
export class Wakes {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private trails = Array.from({ length: SHIPS }, () => new Trail());
  private owners = new Map<Hull, Trail>();
  private position = new Float32Array(SHIPS * POINTS * 2 * 3);
  private info = new Float32Array(SHIPS * POINTS * 2 * 4);
  private index = new Uint16Array(SHIPS * (POINTS - 1) * 6);
  private frame = 0;

  constructor(order: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.position, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("info", new THREE.BufferAttribute(this.info, 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(this.index, 1).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, depthWrite: false,
      uniforms: { time: shared.time, night: shared.night },
      vertexShader: `
        attribute vec4 info; varying vec4 vI;
        void main() { vI = info; vec4 eye = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * eye;
          vec4 near = projectionMatrix * vec4(eye.xyz - normalize(eye.xyz) * 2.4, 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`,
      fragmentShader: `
        uniform float night; varying vec4 vI; // side, age 0..1, distance run, force
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
        void main() {
          float s = abs(vI.x), age = vI.y, n = vn(vec2(vI.x * 2.6, vI.z * .55)) * .65 + vn(vec2(vI.x * 6., vI.z * 1.35)) * .35;
          float room = vI.w * (1. - age);
          // Two rails that thin out, and churned foam between them that tears into islands.
          float bend = .80 + .13 * (vn(vec2(vI.z * .5, vI.x * 9.)) - .5);
          float rail = .24 * room * (.35 + 1.1 * n) - abs(s - bend) - max(0., age * 1.25 - n - .12) * .4;
          float churn = (1. - age * 1.55) * vI.w * .85 - n - s * .42 * (1. - age);
          if (rail < 0. && churn < 0.) discard;
          vec3 c = rail > 0. || churn > .14 ? vec3(.95, 1., 1.) : vec3(.66, .90, .95);
          gl_FragColor = vec4(mix(c, c * vec3(.62, .68, .95), night), 1.);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }
  sync(hulls: readonly Hull[], time: number, alpha: number, near: Hull | undefined) {
    this.frame++;
    for (const h of hulls) {
      if ((h as { dive?: number }).dive! > 0.4 || (h as { dead?: boolean }).dead) continue;
      if (near && (Math.abs(h.x - near.x) > 90 || Math.abs(h.y - near.y) > 90)) continue;
      const speed = Math.hypot(h.vx, h.vy);
      let t = this.owners.get(h);
      if (!t) {
        if (speed < 1.5) continue;
        t = this.trails.find((q) => !q.owner);
        if (!t) continue;
        t.owner = h; t.count = t.head = 0; t.run = 0;
        this.owners.set(h, t);
      }
      t.seen = this.frame;
      const a = h.pa + Math.atan2(Math.sin(h.a - h.pa), Math.cos(h.a - h.pa)) * alpha;
      const c = Math.cos(a), s = Math.sin(a);
      const x = h.px + (h.x - h.px) * alpha - c * h.length * 0.3, z = h.py + (h.y - h.py) * alpha - s * h.length * 0.3;
      let last = (t.head + POINTS - 1) % POINTS;
      const prev = (t.head + POINTS - 2) % POINTS;
      const gap = t.count > 1 ? Math.hypot(x - t.x[prev], z - t.z[prev]) : 9;
      if (gap > 30 && t.count > 1) { t.count = 0; t.head = 0; }
      if (gap > Math.max(1.1, h.length * 0.2)) {
        if (t.count > 1) t.run += gap;
        last = t.head;
        t.head = (t.head + 1) % POINTS;
        t.count = Math.min(POINTS, t.count + 1);
      }
      t.x[last] = x; t.z[last] = z; t.nx[last] = -s; t.nz[last] = c;
      t.born[last] = time; t.along[last] = t.run + (gap < 9 ? gap : 0);
      t.wide[last] = h.length * (0.13 + Math.min(1.6, speed / 17) * 0.05);
      // Foam builds over the first stretch: a wake that has gone nowhere is only a line across the stern.
      t.force[last] = Math.min(1.25, speed / 15) * Math.min(1, t.along[last] / (h.length * 0.5));
    }
    let v = 0, tri = 0;
    for (const t of this.trails) {
      if (!t.owner) continue;
      // Forget a wake once its last foam has gone.
      const newest = (t.head + POINTS - 1) % POINTS;
      if (t.seen !== this.frame && time - t.born[newest] > LIFE) { this.owners.delete(t.owner); t.owner = undefined; continue; }
      let drawn = 0;
      for (let i = 0; i < t.count; i++) {
        const j = (t.head - 1 - i + POINTS * 2) % POINTS, age = (time - t.born[j]) / LIFE;
        const w = t.wide[j] * (1 + age * 2.1);
        for (let side = -1; side <= 1; side += 2, v++) {
          this.position[v * 3] = t.x[j] + t.nx[j] * w * side;
          this.position[v * 3 + 1] = 0.1;
          this.position[v * 3 + 2] = t.z[j] + t.nz[j] * w * side;
          this.info[v * 4] = side; this.info[v * 4 + 1] = Math.min(1, age); this.info[v * 4 + 2] = t.along[j]; this.info[v * 4 + 3] = t.force[j];
        }
        if (drawn++) {
          const b = v - 4;
          this.index[tri++] = b; this.index[tri++] = b + 1; this.index[tri++] = b + 3;
          this.index[tri++] = b; this.index[tri++] = b + 3; this.index[tri++] = b + 2;
        }
        if (age > 1) break;
      }
    }
    const g = this.mesh.geometry;
    this.mesh.visible = tri > 0;
    g.setDrawRange(0, tri);
    if (!tri) return;
    const p = g.attributes.position as THREE.BufferAttribute, i = g.attributes.info as THREE.BufferAttribute;
    p.addUpdateRange(0, v * 3); i.addUpdateRange(0, v * 4); g.index!.addUpdateRange(0, tri);
    p.needsUpdate = i.needsUpdate = g.index!.needsUpdate = true;
  }
  /** One collapsed triangle, to compile and upload. */
  warm() {
    this.mesh.visible = true;
    this.mesh.geometry.setDrawRange(0, 3);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
