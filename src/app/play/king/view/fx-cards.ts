import * as THREE from "three";
import { INK, shared } from "./toon";

/**
 * Drawn effects. Every card is one flat shape cut out of a quad with a hard edge: nothing blends and
 * nothing is sorted, so smoke, fire and water can overlap freely and still look inked.
 *
 * A card is written once when it is born and the vertex shader plays it from then on.
 */
export const SHAPE = {
  puff: 0, star: 1, ring: 2, plank: 3, column: 4, streak: 5, slash: 6, bolt: 7, flame: 8, spike: 9,
  coin: 10, crack: 11, glint: 12, rays: 13, ball: 14, rimBall: 15, cross: 16, foam: 17, vee: 18, disc: 19, drop: 20,
} as const;
/** How the quad stands: facing the camera, on the water, along an axis, along its flight, upright on its foot. */
export const MODE = { face: 0, flat: 1, axis: 2, flight: 3, stand: 4 } as const;

const STRIDE = 26;
const vertex = `
attribute vec4 a0, a1, a2, a3, a4; attribute vec3 c0, c1;
uniform float time, lift, ink; uniform vec2 view;
varying vec2 vQ; varying float vK, vShape, vSeed, vInk, vT; varying vec3 vA, vB; void main() {
  float held = step(a1.w, 0.), t = held > .5 ? 0. : time - a0.w, k = held > .5 ? -a1.w : t / a1.w;
  gl_Position = vec4(2., 2., 2., 1.);
  if (t < 0. || k >= 1.) return;
  vec2 q = position.xy;
  vK = k; vShape = a3.x; vSeed = a3.z; vInk = a4.z; vA = c0; vB = c1; vT = time;
  float mode = a3.y, pop = held > .5 ? 1. : mix(.45, 1., 1. - pow(1. - min(1., k * 5.), 3.));
  vec2 size = a2.xy * mix(1., a2.z, 1. - (1. - k) * (1. - k)) * pop;
  vec3 v = a1.xyz, p = a0.xyz, now = v;
  if (mode != 2. && held < .5) {
    float d = max(a4.y, .001), e = exp(-d * t);
    p += v * (1. - e) / d; p.y -= a4.x * t * t * .5;
    now = v * e; now.y -= a4.x * t;
  }
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 toward = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  float r = a2.w + a3.w * t;
  // Room for the ink line outside the shape, a constant width in pixels whatever the card's proportions.
  float pad = (a4.z + 1.) * ink * 2. * length(cameraPosition - p) / (projectionMatrix[1][1] * view.y);
  q *= 1. + pad / max(vec2(mode == 2. ? length(v) * .5 : size.x, size.y), .02);
  vQ = q;
  vec3 at;
  if (mode == 1.) { float c = cos(r), s = sin(r); vec2 m = q * size; at = p + vec3(c * m.x - s * m.y, 0., s * m.x + c * m.y); }
  else if (mode == 2. || mode == 3.) {
    vec3 axis = mode == 2. ? v : now;
    vec3 along = length(axis) > .001 ? normalize(axis) : right, side = normalize(cross(toward, along) + 1e-5);
    // Seen end-on a quad vanishes, so flight keeps to the picture plane.
    if (mode == 3.) { along = normalize(along - toward * dot(along, toward) + 1e-5); side = cross(toward, along);
      float c = cos(r), s = sin(r); vec3 l = along; along = c * l + s * side; side = c * side - s * l; }
    at = mode == 2. ? p + v * (q.x * .5 + .5) + side * q.y * size.y : p + along * q.x * size.x + side * q.y * size.y;
  }
  else if (mode == 4.) { float c = cos(r), s = sin(r); vec2 m = vec2(q.x, q.y + 1.) * size; m = vec2(c * m.x - s * m.y, s * m.x + c * m.y);
    at = p + right * m.x + normalize(vec3(0., 1., 0.) + up * .35) * m.y; }
  else { float c = cos(r), s = sin(r); vec2 m = q * size; at = p + right * (c * m.x - s * m.y) + up * (s * m.x + c * m.y); }
  vec4 eye = viewMatrix * vec4(at, 1.);
  gl_Position = projectionMatrix * eye;
  // Judge depth as if the card stood nearer the camera, so waves and decks do not slice it.
  vec4 near = projectionMatrix * vec4(eye.xyz - normalize(eye.xyz) * (lift + (mode == 1. ? 0. : mode == 2. ? min(.3, min(size.x, size.y)) : min(size.x, size.y))), 1.);
  gl_Position.z = near.z / near.w * gl_Position.w;
}`;
const fragment = `
uniform vec3 line; uniform float ink;
varying vec2 vQ; varying float vK, vShape, vSeed, vInk, vT; varying vec3 vA, vB;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
/** Distance to a jagged line along x, tapered at both ends. */
float zig(vec2 q, float seed, float steps, float amp, float w) {
  float x = (q.x * .5 + .5) * steps, i = floor(x), f = x - i;
  float a = (h1(i + seed) - .5) * step(.5, i), b = (h1(i + 1. + seed) - .5) * step(i + 1.5, steps);
  return abs(q.y - mix(a, b, f) * amp) - w;
}
void main() {
  vec2 q = vQ; float k = vK, d = 1., r = length(q), a = atan(q.y, q.x), s = vSeed;
  vec3 c = vA; float inked = vInk;
  int shape = int(vShape + .5); bool foot = shape == 4 || shape == 8 || shape == 9;
  if (shape == 0) { // smoke: a lobed ball, then holes open in it until nothing is left
    float bump = abs(sin(a * 3.5 + s * 9.)), lobes = .70 + .20 * sqrt(bump) + .07 * abs(sin(a * 1.5 + s * 5.));
    d = r - lobes;
    float eat = smoothstep(.34, 1., k);
    float bite = vn(q * 2.3 + s * 9.) * .75 + vn(q * 5. - s * 5.) * .25;
    d = max(d, (eat * 1.12 - bite) * .55 - step(eat, .001));
    float lit = length(q - vec2(-.22, .30)) - .52 - .16 * sqrt(bump);
    if (lit > 0.) c = vB;
  } else if (shape == 1) { // impact star with uneven spikes and a white heart
    float n = 7. + floor(s * 4.), t = a / 6.2832 * n + s, f = abs(fract(t) - .5) * 2.;
    float tip = mix(.62, 1., h1(floor(t) + s * 31.)) * mix(1., .72, k);
    float edge = mix(.36 * (1. - k * .7), tip, pow(f, 2.3));
    d = r - edge; c = r < edge * .66 ? vB : vA;
  } else if (shape == 2) { // shock ring: thins out and breaks up
    float w = .085 * pow(1. - k, 1.2) + .006;
    d = abs(r - (1. - w - .02)) - w * (.86 + .14 * sin(a * 5. + s * 20.));
    d = max(d, (smoothstep(.45, 1., k) - vn(vec2(a * 3.5 + s * 9., s * 7.))) * .3);
    c = r > .98 - w ? vA : vB;
  } else if (shape == 3) { // plank
    vec2 b = abs(q + vec2(0., .12 * sin(q.x * 6. + s * 9.))) - vec2(.92, .62);
    d = max(b.x + .22 * abs(fract(q.y * 1.6 + s) - .5), b.y) + k * k * .5; c = q.y > .08 ? vA : vB;
  } else if (shape == 4) { // water column: wide foot, round head, drops back into itself
    float y = q.y * .5 + .5, tall = sin(min(1., k * 1.15) * 3.1416);
    float w = .36 + .44 * pow(1. - y, 2.) + .07 * sin(y * 15. + s * 20. - k * 9.);
    w *= 1. - .55 * k; d = max(abs(q.x + .12 * sin(y * 5. + s * 12.)) - w * sqrt(max(0., 1. - pow(y / max(tall, .02), 3.))), (y - tall) * 3.);
    c = q.x > w * .12 ? vB : vA;
  } else if (shape == 5) { // speed streak
    float w = .85 * (1. - k) * (1. - pow(abs(q.x), 1.6)); d = abs(q.y) - w; c = abs(q.y) < w * .45 ? vB : vA;
  } else if (shape == 6) { // crescent of water or steel
    float o = length(q - vec2(-.25, 0.)) - .95, i = length(q - vec2(-.25 - .38 * (1. - k) - .02, 0.)) - .93;
    d = max(o, -i); d = max(d, (k * 1.5 - .5 - vn(q * 4. + s * 8.)) * .4); c = o > -.10 * (1. - k) ? vB : vA;
  } else if (shape == 7) { // lightning, redrawn on twos
    float f = floor(vT * 14.), w = (1. - k * k) * .20 * (1. - pow(abs(q.x), 6.));
    d = zig(q, s * 50. + f, 9., 1.25, w); d = min(d, zig(q * vec2(1., 1.) + vec2(.0, .1), s * 80. + f, 7., 1.75, w * .38));
    c = d < -w * .45 ? vB : vA;
  } else if (shape == 8) { // lick of flame with three flat tones
    float y = q.y * .5 + .5, sway = .30 * sin(y * 5. - vT * 13. + s * 20.) * y;
    float w = .80 * sqrt(max(0., 1. - pow(abs(y - .24) / .76, 1.5))) * (y < .24 ? sqrt(max(0., 1. - pow((.24 - y) / .24, 2.)) ) : 1.);
    w *= 1. - k * k; d = max(abs(q.x + sway) - w * (.89 + .11 * sin(y * 16. - vT * 18. + s * 9.)), (y - .97) * 3.);
    float in1 = abs(q.x + sway) - w * .60 * (1. - y * .55), in2 = abs(q.x + sway) - w * .33 * (1. - y * 1.15);
    c = vA; if (in1 < 0. && y < .74) c = vB; if (in2 < 0. && y < .52) c = vec3(1., .93, .55);
  } else if (shape == 9) { // ice shard: two facets, sinks back at the end
    float y = q.y * .5 + .5, tall = min(1., k * 9.) * (1. - smoothstep(.78, 1., k));
    float w = .62 * (1. - y / max(.02, tall)); d = max(abs(q.x + .1 * y * (s - .5)) - w * .9, (y - tall) * 3.);
    c = q.x > .06 - .12 * y ? vB : vA; if (abs(q.x + .28 - .2 * y) < .045 && y < tall * .6) c = vec3(1.);
  } else if (shape == 10) { // tumbling coin
    float w = abs(cos(vT * 11. + s * 30.)) * .86 + .1; d = length(q / vec2(w, 1.)) - .92; d *= w;
    c = length(q / vec2(w, 1.)) < .56 ? vB : vA; d += max(0., k - .8) * 4.;
  } else if (shape == 11) { // crack: jagged arms racing out from one point, thin at the tips
    float n = 6., t = (a + s * 6.) / 6.2832 * n, i = floor(t), f = (fract(t) - .5) / n * 6.2832;
    vec2 p = vec2(r * cos(f), r * sin(f)); float reach = min(1., k * 6.) * (.55 + .45 * h1(i + s * 3.));
    float u = p.x * 5., j = floor(u), y0 = (h1(j + i * 7. + s) - .5) * step(.5, j), y1 = (h1(j + 1. + i * 7. + s) - .5);
    float w = .085 * (1. - k * k) * max(0., 1. - p.x / reach);
    d = max(abs(p.y - mix(y0, y1, u - j) * .26) - w, p.x - reach); d = min(d, r - .13 * (1. - k)); c = d < -w * .45 ? vB : vA;
  } else if (shape == 12) { // glint
    vec2 p = abs(q); float open = sin(k * 3.1416); d = pow(p.x + .0001, .5) + pow(p.y + .0001, .5) - .98 * open; d *= .6; c = r < .28 * open ? vB : vA;
  } else if (shape == 13) { // manga focus lines around a clear middle
    float n = 30., t = a / 6.2832 * n, i = floor(t), f = abs(fract(t) - .5) / n * 6.2832 * r;
    float from = .40 + .30 * h1(i + s * 9.) + k * .45, u = clamp((r - from) / (1. - from), 0., 1.);
    d = max(f - .034 * sin(u * 3.1416) * step(.3, h1(i * 5. + s)) * (1. - k), from - r); d = max(d, r - 1.) + .0005; c = h1(i * 3. + s) > .5 ? vA : vB;
  } else if (shape == 14) { // cannonball
    d = r - .84; float core = length(q - vec2(-.16, .2)) - .5; c = core < 0. ? vA : vB; if (length(q - vec2(-.3, .36)) < .17) c = mix(vA, vec3(1.), .8);
  } else if (shape == 15) { // the parry ball: dark line, white rim, molten fill
    d = r - .92; c = r > .64 ? vec3(1.) : (length(q - vec2(-.12, .14)) < .34 ? vB : vA);
  } else if (shape == 16) { // healing cross
    vec2 p = abs(q); d = min(max(p.x - .30, p.y - .86), max(p.x - .86, p.y - .30)) + k * k * .5; c = q.y - q.x > .1 ? vA : vB;
  } else if (shape == 17) { // broken foam ring
    float w = .16 * (1. - k) + .02; d = abs(r - .80) - w * (.4 + .9 * vn(vec2(a * 2.6 + s * 20., 1. + s)));
    d = max(d, (k * 1.15 - vn(vec2(a * 4. + s * 30., r * 3.))) * .3); c = r > .82 ? vA : vB;
  } else if (shape == 18) { // bow wave: two feathered arms swept back
    vec2 p = vec2(1. - q.x, abs(q.y)); float arm = .56 * pow(max(0., p.x * .5), .6);
    float w = (.12 - .10 * p.x * .5) * smoothstep(-.04, .42, p.x) * (.72 + .28 * sin(p.x * 17. - vT * 15.));
    d = max(abs(p.y - arm) - w, p.x - 1.9 + .3 * vn(q * 5. + floor(vT * 10.))); d = max(d, .02 - p.x); c = p.y > arm ? vA : vB;
  } else if (shape == 19) { d = r - .95; }
  else { // drop, blunt end first
    float x = q.x * .5 + .5; d = abs(q.y) - .8 * sqrt(max(0., x)) * (1. - x * x) * 1.5 * (1. - k * .8); c = q.y > 0. ? vA : vB;
  }
  // True screen distance, so the line keeps its width around spikes as well as curves.
  float px = length(vec2(dFdx(d), dFdy(d))), most = 2.6 * max(length(vec2(dFdx(q.x), dFdy(q.x))), length(vec2(dFdx(q.y), dFdy(q.y))));
  // The line thins away with its shape, or it would be left standing around nothing.
  float edgeAt = clamp(px, 1e-4, most) * inked * ink * (1. - smoothstep(.62, .96, k));
  if (d > edgeAt || (foot && vQ.y < -1.)) discard;
  if (d > 0.) c = line;
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;

const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};

/** The card being written. Reused, so filling it in allocates nothing. */
const card = {
  x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0.5, delay: 0,
  w: 1, h: 1, grow: 1, turn: 0, spin: 0, shape: 0, mode: 0, seed: 0,
  gravity: 0, drag: 0, ink: 1.6, a: 0xffffff, b: 0xffffff,
};
const blank = { ...card };
export type Card = Partial<typeof card>;

const palette = new Map<number, THREE.Color>();
const paintOf = (hex: number) => {
  let c = palette.get(hex);
  if (!c) palette.set(hex, (c = new THREE.Color(hex)));
  return c;
};

export class Cards {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private data: Float32Array;
  private buffer: THREE.InstancedInterleavedBuffer;
  private next = 0;
  private used = 0;
  private ends = 0;

  constructor(readonly capacity: number, order: number, lift: number) {
    this.data = new Float32Array(capacity * STRIDE);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE).setUsage(THREE.DynamicDrawUsage);
    const g = quad();
    ["a0", "a1", "a2", "a3", "a4"].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    g.setAttribute("c0", new THREE.InterleavedBufferAttribute(this.buffer, 3, 20));
    g.setAttribute("c1", new THREE.InterleavedBufferAttribute(this.buffer, 3, 23));
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      side: THREE.DoubleSide,
      uniforms: { time: shared.time, view: shared.view, ink: shared.ink, line: { value: new THREE.Color(INK) }, lift: { value: lift } },
      // Cards on the water leave no depth, so hulls and later cards simply paint over them.
      depthWrite: order > 2,
    });
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
    g.instanceCount = 0;
  }
  private write(i: number, birth: number, life: number) {
    const d = this.data, o = i * STRIDE, c = card;
    d[o] = c.x; d[o + 1] = c.y; d[o + 2] = c.z; d[o + 3] = birth;
    d[o + 4] = c.vx; d[o + 5] = c.vy; d[o + 6] = c.vz; d[o + 7] = life;
    d[o + 8] = c.w; d[o + 9] = c.h; d[o + 10] = c.grow; d[o + 11] = c.turn;
    d[o + 12] = c.shape; d[o + 13] = c.mode; d[o + 14] = c.seed; d[o + 15] = c.spin;
    d[o + 16] = c.gravity; d[o + 17] = c.drag; d[o + 18] = c.ink; d[o + 19] = 0;
    paintOf(c.a).toArray(d, o + 20);
    paintOf(c.b).toArray(d, o + 23);
  }
  /** Fire and forget: the oldest card makes room. */
  add(time: number, options: Card) {
    Object.assign(card, blank, options);
    if (options.seed === undefined) card.seed = Math.random();
    const i = this.next;
    this.next = (i + 1) % this.capacity;
    this.used = Math.max(this.used, i + 1);
    this.write(i, time + card.delay, card.life);
    this.ends = Math.max(this.ends, time + card.delay + card.life);
    this.buffer.addUpdateRange(i * STRIDE, STRIDE);
    this.buffer.needsUpdate = true;
    this.mesh.geometry.instanceCount = this.used;
  }
  /** Redrawn every frame at a fixed moment `k` of its life. Fill in `card` first. */
  begin() {
    this.used = 0;
  }
  put(k: number) {
    if (this.used >= this.capacity) return;
    this.write(this.used++, 0, -Math.min(0.999, Math.max(0.0001, k)));
  }
  end() {
    this.mesh.visible = this.used > 0;
    this.mesh.geometry.instanceCount = this.used;
    if (!this.used) return;
    this.buffer.addUpdateRange(0, this.used * STRIDE);
    this.buffer.needsUpdate = true;
  }
  /** For layers filled with `add`: skip the draw once everything has played out. */
  settle(time: number) {
    this.mesh.visible = time < this.ends;
    if (!this.mesh.visible) this.next = this.used = 0;
  }
  /** One card that is already over: enough to compile and upload, nothing to see. */
  warm() {
    this.write(0, -9, 0.001);
    this.used = 1;
    this.end();
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
export const resetCard = (options: Card) => Object.assign(card, blank, options);
