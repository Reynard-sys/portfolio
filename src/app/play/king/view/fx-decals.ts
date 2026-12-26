import * as THREE from "three";
import type { Pool, Telegraph } from "../sim/types";
import { INK, shared } from "./toon";

/** Warnings and lasting patches: flat marks in world units, one instanced draw. */
const STRIDE = 15;
const KIND = { circle: 0, lane: 1, fan: 2, ring: 3, line: 4, fire: 5, frost: 6, magma: 7, light: 8 } as const;
const RED = new THREE.Color(0xff2440), GOLD = new THREE.Color(0xffc414);
const PAINT = { fire: new THREE.Color(0xff7a1c), frost: new THREE.Color(0xbdf3ff), magma: new THREE.Color(0xff4a12) };

const vertex = `
attribute vec4 d0, d1, d2; attribute vec3 tone;
varying vec2 vP; varying vec4 vD1, vD2; varying vec3 vTone;
void main() {
  vec2 p = position.xy * d1.xy + vec2(d2.w, 0.);
  vP = p; vD1 = d1; vD2 = d2; vTone = tone;
  float c = cos(d0.w), s = sin(d0.w);
  vec4 eye = viewMatrix * vec4(d0.x + c * p.x - s * p.y, d0.y, d0.z + s * p.x + c * p.y, 1.);
  gl_Position = projectionMatrix * eye;
  // Lies on the sea but is judged three units nearer, so swell never bites holes in a warning.
  vec4 near = projectionMatrix * vec4(eye.xyz - normalize(eye.xyz) * 3., 1.);
  gl_Position.z = near.z / near.w * gl_Position.w;
}`;
const fragment = `
uniform float time; uniform vec3 line;
varying vec2 vP; varying vec4 vD1, vD2; varying vec3 vTone;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
/** Distance to the nearest cell wall, for ice and crust. */
float walls(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 8., b = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = g + vec2(h2(i + g), h2(i + g + 37.)) - f; float d = dot(o, o);
    if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return sqrt(b) - sqrt(a); }
void main() {
  vec2 p = vP; int kind = int(vD1.z + .5); float k = vD1.w, r = length(p), d, grown;
  if (kind == 0) { d = r - vD2.x; grown = r - vD2.x * k; }
  else if (kind == 1) { vec2 b = abs(p - vec2(vD2.x * .5, 0.)) - vec2(vD2.x, vD2.y) * .5; d = max(b.x, b.y); grown = p.x - vD2.x * k; }
  else if (kind == 2) { float a = abs(atan(p.y, p.x)); d = max(r - vD2.x, (a - vD2.y) * r); d = max(d, -r + .4); grown = r - vD2.x * k; }
  else if (kind == 3) { d = max(r - vD2.x, vD2.y - r); grown = r - mix(vD2.y, vD2.x, k); }
  else if (kind == 4) { // aiming line: marching dashes that close up as the shot nears
    float w = .10 + .16 * k; d = max(abs(p.y) - w, p.x - vD2.x);
    float dash = fract((p.x - time * 9.) / 2.2); if (dash > .45 + .55 * k) discard;
    if (d > .12) discard; gl_FragColor = vec4(d > 0. ? line : (k > .82 ? vec3(1.) : vTone), 1.);
    #include <colorspace_fragment>
    return; }
  else if (kind == 8) { // soft hint under a pickup, two flat steps
    if (r > vD2.x) discard; float ring = step(abs(r - vD2.x * (.72 + .12 * sin(time * 3.5 + vD2.z))), .10);
    gl_FragColor = vec4(vTone, max(.24, ring * .9));
    #include <colorspace_fragment>
    return; }
  else {
    float a = atan(p.y, p.x), open = min(1., k * 9.) * (1. - smoothstep(.86, 1., k));
    float edge = vD2.x * open * (.90 + .10 * sin(a * 7. + vD2.z) * sin(a * 3. - vD2.z * 2.)); d = r - edge; if (d > 0.) discard;
    vec3 c; float alpha = 1.;
    if (kind == 5) { float n = vn(p * .9 + vec2(time * .7, -time * 1.6)); c = n > .60 ? vec3(1., .72, .12) : n > .34 ? vec3(.95, .25, .04) : vec3(.42, .05, .06); if (d > -.34) c = vTone; }
    else if (kind == 6) { float w = walls(p * .42 + vD2.z); c = w < .055 ? vec3(.93, 1., 1.) : (h2(floor(p * .42 + vD2.z)) > .5 ? vec3(.40, .80, .93) : vec3(.52, .87, .96)); if (d > -.4) c = vec3(.95, 1., 1.); alpha = .88; }
    else { float w = walls(p * .55 + vD2.z); c = w < .16 + .05 * sin(time * 5. + r) ? vec3(1., .66, .10) : w < .26 ? vec3(.95, .22, .03) : vec3(.10, .025, .05); if (d > -.38) c = vTone; }
    gl_FragColor = vec4(c, alpha);
    #include <colorspace_fragment>
    return;
  }
  float aa = max(fwidth(d), .001);
  if (d > .20) discard;
  // Dark line, bright band, dark line: legible on pale foam and on night water alike.
  bool flash = k > .84 && fract(k * 22.) < .5;
  vec3 c = vTone; float alpha = 1.;
  if (d > -.04) c = line;
  else if (d > -.42) c = flash ? mix(vTone, vec3(1.), .5) : vTone;
  else if (d > -.54) c = line;
  else {
    float hatch = step(.5, fract((p.x + p.y) * .42 - time * .8));
    bool in1 = grown < 0.;
    float front = 1. - step(.30, abs(grown));
    alpha = in1 ? .80 : mix(.24, .40, hatch);
    if (front > .5 && k < .97) { c = vec3(1., .96, .86); alpha = 1.; }
    // The last blink stays red or gold: that is when the colour has to be read
    if (flash) { c = mix(vTone, vec3(1.), .28); alpha = .9; }
  }
  // Where shots will fly, not where it hurts: faint, so a mark on top keeps its own colour
  if (kind == 2 && vD2.z > .5 && d < -.54) alpha *= .4;
  gl_FragColor = vec4(c, alpha);
  #include <colorspace_fragment>
}`;

export class Decals {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private data: Float32Array;
  private buffer: THREE.InstancedInterleavedBuffer;
  private count = 0;

  constructor(private capacity: number, order: number) {
    this.data = new Float32Array(capacity * STRIDE);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE).setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    ["d0", "d1", "d2"].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    g.setAttribute("tone", new THREE.InterleavedBufferAttribute(this.buffer, 3, 12));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment, side: THREE.DoubleSide, depthWrite: false,
      uniforms: { time: shared.time, line: { value: new THREE.Color(INK) } },
      // Blended, yet kept in the opaque pass: these must land after the water and before the ships.
      transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      // Leave the canvas opaque, or the page behind it bleeds into every fill.
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }
  begin() {
    this.count = 0;
  }
  private put(x: number, y: number, z: number, turn: number, w: number, h: number, kind: number, k: number, a: number, b: number, seed: number, shift: number, tone: THREE.Color) {
    if (this.count >= this.capacity) return;
    const d = this.data, o = this.count++ * STRIDE;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = turn;
    d[o + 4] = w; d[o + 5] = h; d[o + 6] = kind; d[o + 7] = k;
    d[o + 8] = a; d[o + 9] = b; d[o + 10] = seed; d[o + 11] = shift;
    d[o + 12] = tone.r; d[o + 13] = tone.g; d[o + 14] = tone.b;
  }
  telegraph(t: Telegraph) {
    const k = Math.min(1, t.t / t.life), c = t.tone === "gold" ? GOLD : RED, y = 0.25, m = 0.3;
    if (t.shape === "circle") this.put(t.x, y, t.y, 0, t.r + m, t.r + m, KIND.circle, k, t.r, 0, 0, 0, c);
    else if (t.shape === "ring") this.put(t.x, y, t.y, 0, t.r + m, t.r + m, KIND.ring, k, t.r, t.inner, 0, 0, c);
    else if (t.shape === "fan") this.put(t.x, y, t.y, t.a, t.length + m, t.length + m, KIND.fan, k, t.length, t.spread / 2, t.soft ? 1 : 0, 0, c);
    else if (t.shape === "lane") this.put(t.x, y, t.y, t.a, t.length / 2 + m, t.width / 2 + m, KIND.lane, k, t.length, t.width, 0, t.length / 2, c);
    else this.put(t.x, y + 0.1, t.y, t.a, t.length / 2 + m, 0.6, KIND.line, k, t.length, 0, 0, t.length / 2, c);
  }
  pool(p: Pool) {
    this.put(p.x, 0.15, p.y, 0, p.r * 1.05, p.r * 1.05, KIND[p.kind], Math.min(1, p.t / p.life), p.r, 0, (p.id * 1.7) % 6.28, 0, PAINT[p.kind]);
  }
  light(x: number, z: number, r: number, seed: number, tone: THREE.Color) {
    this.put(x, 0.2, z, 0, r, r, KIND.light, 0, r, 0, seed, 0, tone);
  }
  /** One mark of no size, to compile and upload. */
  warm() {
    this.begin();
    this.put(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, RED);
    this.end();
  }
  end() {
    this.mesh.visible = this.count > 0;
    this.mesh.geometry.instanceCount = this.count;
    if (!this.count) return;
    this.buffer.addUpdateRange(0, this.count * STRIDE);
    this.buffer.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
