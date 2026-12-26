import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { FruitId, Pickup } from "../sim/types";
import { INK, paint, shared, smoothNormals, toon } from "./toon";

export const FRUIT_PAINT: Record<FruitId, number> = { rubber: 0xf0468a, flame: 0xff7a1c, frost: 0x59d6ff, thunder: 0xffd62e, quake: 0xb58bff };
const { sin, cos, PI } = Math;
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, end = r, n = 8) => {
  const m = a.clone().lerp(b, 0.5);
  return new THREE.CylinderGeometry(end, r, a.distanceTo(b), n)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1), b.clone().sub(a).normalize())).translate(m.x, m.y, m.z);
};
const ball = (x: number, y: number, z: number, sx: number, sy = sx, sz = sx, n = 9) => new THREE.SphereGeometry(1, n, Math.max(6, n - 2)).scale(sx, sy, sz).translate(x, y, z);

/** `slot` picks which of the packed models an instance shows; `dye` lets the instance colour through. */
function pack(models: (() => [THREE.BufferGeometry, number, number?][])[]) {
  const all: THREE.BufferGeometry[] = [];
  models.forEach((model, slot) => {
    for (const [g, color, dye = 0] of model()) {
      paint(g, color);
      smoothNormals(g);
      g.deleteAttribute("uv");
      const n = g.attributes.position.count, which = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) which.set([slot, dye], i * 2);
      g.setAttribute("which", new THREE.BufferAttribute(which, 2));
      all.push(g.index ? g : g.setIndex([...Array(n).keys()]));
    }
  });
  const out = mergeGeometries(all);
  all.forEach((g) => g.dispose());
  return out;
}

const coin = (): [THREE.BufferGeometry, number][] => [
  [new THREE.CylinderGeometry(0.85, 0.85, 0.24, 14).rotateX(PI / 2), 0xf5a81a],
  [new THREE.CylinderGeometry(0.62, 0.62, 0.3, 14).rotateX(PI / 2), 0xffd84a],
  [new THREE.BoxGeometry(0.16, 0.72, 0.36), 0xc97a0e],
  [new THREE.BoxGeometry(0.5, 0.16, 0.36).translate(0, 0.12, 0), 0xc97a0e],
];
const ration = (): [THREE.BufferGeometry, number][] => [
  [rod(V(-1.15, 0), V(1.15, 0), 0.17), 0xfff6e0],
  ...[-1, 1].flatMap((s) => [-1, 1].map((k): [THREE.BufferGeometry, number] => [ball(s * 1.2, k * 0.17, 0, 0.25), 0xfff6e0])),
  [ball(0, 0, 0, 0.82, 0.72, 0.7, 10), 0xb5522a],
  [ball(-0.12, 0.2, 0.12, 0.62, 0.56, 0.6, 9), 0xdc7a3c],
];
const chest = (): [THREE.BufferGeometry, number][] => {
  const parts: [THREE.BufferGeometry, number][] = [
    [new THREE.BoxGeometry(1.9, 0.85, 1.25).translate(0, -0.2, 0), 0x9a4f26],
    [new THREE.CylinderGeometry(0.64, 0.64, 1.9, 10, 1, false, 0, PI).rotateZ(PI / 2).rotateX(-0.45).translate(0, 0.36, -0.18), 0xb8662f],
    [new THREE.BoxGeometry(1.7, 0.2, 1).translate(0, 0.28, 0.08), 0xffd84a],
    [new THREE.BoxGeometry(0.42, 0.46, 0.16).translate(0, 0.02, 0.68), 0xffd84a],
  ];
  for (const x of [-0.75, 0.75]) parts.push([new THREE.BoxGeometry(0.2, 0.92, 1.34).translate(x, -0.2, 0), 0xf5b32a]);
  return parts;
};
/** A power fruit of our own: a five-pointed star gourd with a crystal crown. */
const fruit = (): [THREE.BufferGeometry, number, number?][] => {
  const g = new THREE.SphereGeometry(1, 25, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), k = 0.92 + 0.17 * cos(a * 5);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * 1.02 + 0.05 * cos(a * 5) * (1 - Math.abs(p.getY(i))), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  const parts: [THREE.BufferGeometry, number, number?][] = [[g, 0xffffff, 1]];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    // A pale seam down every point
    parts.push([rod(V(cos(a) * 0.55, 0.9, sin(a) * 0.55), V(cos(a) * 1.05, 0.25, sin(a) * 1.05), 0.055, 0.075, 5), 0xfffbe6]);
    parts.push([new THREE.OctahedronGeometry(0.26).scale(0.7, 1.6, 0.7).rotateZ(-0.7).rotateY(-a - 0.6).translate(cos(a + 0.6) * 0.32, 1.12, sin(a + 0.6) * 0.32), 0x3ecf8e]);
  }
  parts.push([new THREE.OctahedronGeometry(0.24).scale(0.8, 1.9, 0.8).translate(0, 1.35, 0), 0x8ff5c4]);
  return parts;
};

const choose = `attribute vec2 which; attribute float iSlot;`;
/** Pickups: one paint draw and one ink draw for every kind together. */
export class Things {
  readonly group = new THREE.Group();
  private geometry = pack([coin, ration, chest, fruit]);
  private body: THREE.InstancedMesh;
  private ink: THREE.InstancedMesh;
  private slot: THREE.InstancedBufferAttribute;
  private dye: THREE.InstancedBufferAttribute;
  private count = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = V(0, 0);
  private s = V(1, 1, 1);
  private c = new THREE.Color();

  constructor(private capacity: number, order: number) {
    const g = this.geometry;
    this.slot = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
    this.dye = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("iSlot", this.slot);
    g.setAttribute("iDye", this.dye);
    const material = toon();
    const base = material.onBeforeCompile;
    material.onBeforeCompile = (s, r) => {
      base.call(material, s, r);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", `#include <common>\n${choose} attribute vec3 iDye;`)
        .replace("#include <color_vertex>", "#include <color_vertex>\n vColor.rgb = mix(vColor.rgb, vColor.rgb * iDye, which.y);")
        .replace("#include <begin_vertex>", "vec3 transformed = abs(which.x - iSlot) < .5 ? position : vec3(0.);");
    };
    material.customProgramCacheKey = () => "king-things";
    this.body = new THREE.InstancedMesh(g, material, capacity);
    this.body.castShadow = false;
    const line = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { ...shared, color: { value: new THREE.Color(INK) } },
      vertexShader: `${choose} attribute vec3 smoothNormal; uniform vec2 view; uniform float ink;
        void main() {
          if (abs(which.x - iSlot) > .5) { gl_Position = vec4(2., 2., 2., 1.); return; }
          vec4 c = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
          vec2 d = (projectionMatrix * modelViewMatrix * vec4(mat3(instanceMatrix) * smoothNormal, 0.)).xy;
          d.x *= view.x / view.y; d = length(d) > 1e-5 ? normalize(d) : vec2(0.);
          c.xy += d * 1.8 * ink * 2. / view * c.w; gl_Position = c;
        }`,
      fragmentShader: `uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
        }`,
    });
    this.ink = new THREE.InstancedMesh(g, line, capacity);
    this.ink.instanceMatrix = this.body.instanceMatrix;
    this.body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.visible = false;
    for (const mesh of [this.body, this.ink]) {
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.group.add(mesh);
    }
  }
  begin() {
    this.count = 0;
  }
  put(k: Pickup, y: number, time: number) {
    if (this.count >= this.capacity) return;
    const i = this.count++, slot = k.kind === "coin" ? 0 : k.kind === "ration" ? 1 : k.kind === "chest" ? 2 : 3;
    const pop = Math.min(1, k.t * 4), swell = pop < 1 ? sin(pop * PI * 0.72) * 1.29 : 1;
    const size = [0.95, 1.0, 1.35, 1.35][slot] * swell;
    this.p.set(k.x, y + [1.2, 1.3, 1.1, 1.7][slot] + sin(time * 2.6 + k.id) * 0.22, k.y);
    // The camera looks down at 52 degrees: lean things back so they show their face.
    if (slot === 0) this.e.set(-0.5, time * 4.2 + k.id, 0);
    else if (slot === 1) this.e.set(-0.5, sin(time * 1.6 + k.id) * 0.5, 0.5);
    else if (slot === 2) this.e.set(0.12 * sin(time * 1.8 + k.id), sin(time * 0.9 + k.id) * 0.35, 0.1 * sin(time * 2.1));
    else this.e.set(0.28, time * 1.3, 0);
    this.m.compose(this.p, this.q.setFromEuler(this.e), this.s.setScalar(size));
    this.m.toArray(this.body.instanceMatrix.array, i * 16);
    this.slot.setX(i, slot);
    this.c.set(k.fruit ? FRUIT_PAINT[k.fruit] : 0xffffff).toArray(this.dye.array, i * 3);
  }
  end() {
    this.group.visible = this.count > 0;
    this.body.count = this.ink.count = this.count;
    this.body.instanceMatrix.needsUpdate = this.slot.needsUpdate = this.dye.needsUpdate = true;
  }
  /** An instance that matches none of the models, to compile and upload. */
  warm() {
    this.slot.setX(0, -1);
    this.count = 1;
    this.end();
  }
  dispose() {
    this.geometry.dispose();
    for (const mesh of [this.body, this.ink]) { (mesh.material as THREE.Material).dispose(); mesh.dispose(); }
    this.group.removeFromParent();
  }
}

/** The stretchy punch: a ribbed arm that reaches out of the ship and snaps back. One at a time. */
export class Punch {
  readonly group = new THREE.Group();
  private start = -9;
  private reach = { value: 0 };
  private squash = { value: 0 };
  private geometry: THREE.BufferGeometry;
  private length = 30;

  constructor(order: number) {
    // Vertices with which.y = 1 ride on the fist; the rest are the arm, spread over 0..1 along x.
    const parts: [THREE.BufferGeometry, number, number?][] = [];
    const arm = new THREE.CylinderGeometry(1, 1, 1, 10, 36).rotateZ(-PI / 2).translate(0.5, 0, 0);
    const a = arm.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const rib = 0.62 + 0.2 * (Math.round(a.getX(i) * 36) % 2);
      a.setXYZ(i, a.getX(i), a.getY(i) * rib, a.getZ(i) * rib);
    }
    arm.computeVertexNormals();
    parts.push([arm, 0xf0468a]);
    parts.push([rod(V(-0.5, 0), V(0.3, 0), 1.35, 1.5, 12), 0xffc93c, 1]);
    parts.push([ball(1.75, 0, 0, 1.75, 1.6, 1.9, 12), 0xff5f9e, 1]);
    for (let i = 0; i < 4; i++) parts.push([ball(2.9, 0.62 - Math.abs(i - 1.5) * 0.12, (i - 1.5) * 0.95, 0.85, 0.95, 0.55, 8), 0xff8ab8, 1]);
    parts.push([ball(2.1, -0.35, 1.75, 1.0, 0.6, 0.62, 8), 0xff8ab8, 1]);
    this.geometry = pack([() => parts]);
    const bend = `uniform float reach, squash; attribute vec2 which;
      vec3 stretch(vec3 p) {
        if (which.y > .5) return vec3(p.x * (1. - squash * .35) + reach, p.yz * (1. + squash * .3)) ;
        float thin = 1.05 - .35 * smoothstep(8., 34., reach);
        return vec3(p.x * reach, p.y * thin + sin(p.x * 3.14159) * squash * 1.6, p.z * thin);
      }`;
    const material = toon();
    const base = material.onBeforeCompile;
    material.onBeforeCompile = (s, r) => {
      base.call(material, s, r);
      s.uniforms.reach = this.reach;
      s.uniforms.squash = this.squash;
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${bend}`).replace("#include <begin_vertex>", "vec3 transformed = stretch(position);");
    };
    material.customProgramCacheKey = () => "king-punch";
    const line = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { ...shared, reach: this.reach, squash: this.squash, color: { value: new THREE.Color(INK) } },
      vertexShader: `${bend} attribute vec3 smoothNormal; uniform vec2 view; uniform float ink;
        void main() { vec4 c = projectionMatrix * modelViewMatrix * vec4(stretch(position), 1.);
          vec2 d = (projectionMatrix * modelViewMatrix * vec4(smoothNormal, 0.)).xy; d.x *= view.x / view.y; d = length(d) > 1e-5 ? normalize(d) : vec2(0.);
          c.xy += d * 2.4 * ink * 2. / view * c.w; gl_Position = c; }`,
      fragmentShader: `uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
        }`,
    });
    for (const m of [material, line]) {
      const mesh = new THREE.Mesh(this.geometry, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.group.add(mesh);
    }
    this.group.visible = false;
  }
  throw(x: number, z: number, a: number, r: number, time: number) {
    this.start = time;
    this.length = r / 1.05 - 3;
    this.group.position.set(x, 2.1, z);
    this.group.rotation.y = -a;
  }
  /** Shown for a frame at no size, to compile and upload. */
  warm() {
    this.reach.value = 0;
    this.group.scale.setScalar(0);
    this.group.visible = true;
  }
  sync(time: number) {
    this.group.scale.setScalar(1.05);
    const t = time - this.start;
    // Out in a tenth of a second, a beat at full stretch with the fist flattened, then back like a spring.
    this.group.visible = t >= 0 && t < 0.46;
    if (!this.group.visible) return;
    const out = 1 - (1 - Math.min(1, t / 0.11)) ** 3, back = Math.max(0, (t - 0.22) / 0.24) ** 2.2;
    this.reach.value = Math.max(0.01, this.length * out * (1 - back) * (1 + 0.05 * sin(t * 60) * (t > 0.11 ? Math.max(0, 1 - (t - 0.11) * 8) : 0)));
    this.squash.value = t > 0.09 && t < 0.22 ? sin(((t - 0.09) / 0.13) * PI) : 0;
  }
  dispose() {
    this.geometry.dispose();
    this.group.children.forEach((m) => ((m as THREE.Mesh).material as THREE.Material).dispose());
    this.group.removeFromParent();
  }
}

/** The quake's white shock dome. */
export class Dome {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private start = -9;
  private size = 20;
  constructor(order: number) {
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 16, 0, PI * 2, 0, PI / 2), new THREE.ShaderMaterial({
      uniforms: { k: { value: 0 }, line: { value: new THREE.Color(INK) } },
      depthWrite: false,
      vertexShader: `varying vec3 vN, vP; varying float vF; void main() { vP = position; vec4 e = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * position); vF = dot(vN, normalize(-e.xyz)); gl_Position = projectionMatrix * e; }`,
      fragmentShader: `uniform float k; uniform vec3 line; varying vec3 vP; varying float vF;
        float h(float n) { return fract(sin(n * 91.345) * 47453.5453); }
        void main() {
          // Only the rim is drawn, so the fight inside stays visible.
          float rim = mix(.62, .10, k), a = atan(vP.z, vP.x);
          rim *= .86 + .14 * step(.5, h(floor(a * 7.) + floor(k * 8.)));
          if (vF > rim) discard;
          gl_FragColor = vec4(vF > rim * .88 ? line : vF > rim * .42 ? vec3(1.) : vec3(.80, .72, 1.), 1.);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  burst(x: number, z: number, r: number, time: number) {
    this.start = time;
    this.size = r;
    this.mesh.position.set(x, 0, z);
  }
  warm() {
    this.mesh.scale.setScalar(0);
    this.mesh.visible = true;
  }
  sync(time: number) {
    const k = (time - this.start) / 0.42;
    this.mesh.visible = k >= 0 && k < 1;
    if (!this.mesh.visible) return;
    this.mesh.material.uniforms.k.value = k;
    const s = this.size * (0.25 + 0.75 * (1 - (1 - k) ** 3));
    this.mesh.scale.set(s, s * 0.62, s);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
