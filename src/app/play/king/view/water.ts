import * as THREE from "three";
import { LAND, landDistance } from "../sim/land";
import { CURRENTS, ISLES, WHIRLS } from "../sim/map";
import { shared, type Quality } from "./toon";

/** Slow swell: direction x and z, speed, height, phase. The shader reads the same numbers. */
const SWELL = [
  [0.13, 0.07, 0.9, 0.11, 0],
  [-0.09, 0.17, 1.15, 0.08, 1.3],
  [0.21, -0.11, 1.6, 0.06, 4],
] as const;
const FUNNEL = 4.2;
const step = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Height of the sea at a point, the same one the shader draws. Calm at the shore, sunk in whirlpools. */
export function waveHeight(x: number, z: number, time: number): number {
  let h = 0;
  for (const [a, b, s, amp, p] of SWELL) h += amp * Math.sin(x * a + z * b + time * s + p);
  h *= step(0.5, 9, landDistance(x, z));
  for (const w of WHIRLS) {
    const r = Math.hypot(x - w.x, z - w.y) / w.r;
    if (r < 1) h -= FUNNEL * (1 - r) ** 2;
  }
  return h;
}

/** Tiling patterns: broad noise, fine noise, distance to a web of cells, and a second broad noise. */
function patterns(size: number) {
  const hash = (x: number, y: number, s: number) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  // Gradient noise: value noise shows its grid once it is cut into flat steps
  const grids = new Map<number, Float64Array>();
  const noise = (u: number, v: number, cells: number, s: number) => {
    // The seed alone names the grid: each one is used with a single cell count
    let grid = grids.get(s);
    if (!grid) {
      grids.set(s, (grid = new Float64Array(cells * cells * 2)));
      for (let q = 0; q < cells * cells; q++) {
        const w = hash(q % cells, Math.floor(q / cells), s) * 6.2832;
        grid[q * 2] = Math.cos(w);
        grid[q * 2 + 1] = Math.sin(w);
      }
    }
    const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
    const k = f * f * f * (f * (f * 6 - 15) + 10), l = g * g * g * (g * (g * 6 - 15) + 10);
    const i0 = i % cells, i1 = (i + 1) % cells, j0 = (j % cells) * cells, j1 = ((j + 1) % cells) * cells;
    const a = (j0 + i0) * 2, b = (j0 + i1) * 2, c = (j1 + i0) * 2, d = (j1 + i1) * 2;
    const top = (grid[a] * f + grid[a + 1] * g) * (1 - k) + (grid[b] * (f - 1) + grid[b + 1] * g) * k;
    const low = (grid[c] * f + grid[c + 1] * (g - 1)) * (1 - k) + (grid[d] * (f - 1) + grid[d + 1] * (g - 1)) * k;
    return Math.min(1, Math.max(0, 0.5 + (top * (1 - l) + low * l) * 0.85));
  };
  const N = 9;
  const dots = Array.from({ length: N * N }, (_, i) => [hash(i % N, Math.floor(i / N), 5) * 0.8 + 0.1, hash(i % N, Math.floor(i / N), 8) * 0.8 + 0.1]);
  const out = new Uint16Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const broad = noise(u, v, 4, 1) * 0.6 + noise(u, v, 9, 2) * 0.4;
      const fine = noise(u, v, 13, 3) * 0.78 + noise(u, v, 29, 4) * 0.22;
      const other = noise(u, v, 3, 6) * 0.65 + noise(u, v, 7, 7) * 0.35;
      // Bend the web so its lines look brushed, not ruled
      const wx = u * N + 1.1 * (noise(u, v, 8, 11) - 0.5) + 0.3 * (noise(u, v, 19, 12) - 0.5);
      const wy = v * N + 1.1 * (noise(u, v, 8, 13) - 0.5) + 0.3 * (noise(u, v, 19, 14) - 0.5);
      // How far one cell outweighs the others: its outlines are round where three cells meet
      let most = 0;
      let sum = 0;
      const cx = Math.floor(wx);
      const cy = Math.floor(wy);
      for (let j = cy - 1; j <= cy + 1; j++)
        for (let i = cx - 1; i <= cx + 1; i++) {
          const d = dots[((j + N) % N) * N + ((i + N) % N)];
          const dx = i + d[0] - wx;
          const dy = j + d[1] - wy;
          const l = Math.exp(-17 * Math.sqrt(dx * dx + dy * dy));
          sum += l;
          if (l > most) most = l;
        }
      const o = (y * size + x) * 4;
      out[o] = THREE.DataUtils.toHalfFloat(broad);
      out[o + 1] = THREE.DataUtils.toHalfFloat(fine);
      out[o + 2] = THREE.DataUtils.toHalfFloat(most / sum - 0.5);
      out[o + 3] = THREE.DataUtils.toHalfFloat(other);
    }
  const t = new THREE.DataTexture(out, size, size, THREE.RGBAFormat, THREE.HalfFloatType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
function landTexture() {
  const data = new Uint16Array(LAND.data.length);
  for (let i = 0; i < data.length; i++) data[i] = THREE.DataUtils.toHalfFloat(LAND.data[i]);
  const t = new THREE.DataTexture(data, LAND.width, LAND.height, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const f = (n: number) => (Number.isInteger(n) ? n + "." : String(n));
/** The swell as GLSL over `vec2 p` and `float time`. */
export const SWELL_GLSL = SWELL.map(([a, b, s, amp, p]) => `${f(amp)} * sin(p.x * ${f(a)} + p.y * ${f(b)} + time * ${f(s)} + ${f(p)})`).join(" + ");
const COMMON = `
  uniform float time;
  uniform sampler2D land;
  uniform vec3 whirl[${WHIRLS.length}];
  const vec2 GRID = vec2(${f(LAND.width)}, ${f(LAND.height)});
  vec2 toGrid(vec2 p) { return (p / ${f(LAND.cell)} + .5) / GRID; }`;

/** Sea colours as [deep, middle, shallow, shore] for each sea, then for the ice around Drum. */
const DAY = [
  ["#1f93ab", "#36adb9", "#6accc6", "#b9efdc"],
  ["#2c7cc8", "#3f94d8", "#6cbde9", "#b8eaf6"],
  ["#4b4f9f", "#5b60b3", "#878bd1", "#c6c1f0"],
  ["#4b93c6", "#6db2da", "#9dd6ec", "#e0f8fd"],
];
const NIGHT = [
  ["#12405c", "#1a5470", "#2c7688", "#5fa9ad"],
  ["#14305f", "#1c4277", "#326696", "#6a9dc0"],
  ["#241f55", "#302a68", "#4b4488", "#7d74b8"],
  ["#23476e", "#305d86", "#4d83a8", "#8db9d2"],
];

export type Water = {
  mesh: THREE.Mesh;
  /** Keep the plane under the camera's focus. */
  update(x: number, z: number): void;
  dispose(): void;
};

export function createWater(scene: THREE.Scene, quality: Quality): Water {
  const cell = quality === "low" ? 4 : 2.5;
  const [w, d] = [240, 190];
  const geometry = new THREE.PlaneGeometry(w, d, Math.round(w / cell), Math.round(d / cell)).rotateX(-Math.PI / 2);
  // The outermost ring reaches to the horizon
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getX(i)) > w / 2 - 0.1) p.setX(i, p.getX(i) * 7);
    if (Math.abs(p.getZ(i)) > d / 2 - 0.1) p.setZ(i, p.getZ(i) * 7);
  }
  const land = landTexture();
  const ink = patterns(quality === "low" ? 256 : 512);
  const colors = (list: string[][]) => list.flat().map((c) => new THREE.Color(c));
  const enies = ISLES.find((i) => i.id === "enies")!;
  const material = new THREE.ShaderMaterial({
    lights: true,
    defines: { [quality === "low" ? "LOW" : "FULL"]: 1 },
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      time: shared.time,
      night: shared.night,
      land: { value: land },
      ink: { value: ink },
      day: { value: colors(DAY) },
      dark: { value: colors(NIGHT) },
      whirl: { value: WHIRLS.map((v) => new THREE.Vector3(v.x, v.y, v.r)) },
      flowA: { value: CURRENTS.map((c) => new THREE.Vector4(c.a.x, c.a.y, c.b.x, c.b.y)) },
      flowB: { value: CURRENTS.map((c) => new THREE.Vector2(c.width, c.speed)) },
      // The sea falls into a ring around Enies Lobby
      hole: { value: new THREE.Vector3(enies.x, enies.y, 8.62 * enies.scale) },
    },
    vertexShader: `
      #include <common>
      #include <shadowmap_pars_vertex>
      ${COMMON}
      varying vec2 at;
      void main() {
        vec3 transformed = position;
        vec3 objectNormal = vec3(0., 1., 0.);
        vec3 transformedNormal = normalMatrix * objectNormal;
        vec4 worldPosition = modelMatrix * vec4(transformed, 1.);
        vec2 p = at = worldPosition.xz;
        float y = (${SWELL_GLSL}) * smoothstep(.5, 9., texture2D(land, toGrid(p)).r);
        for (int i = 0; i < ${WHIRLS.length}; i++) { float r = min(1., distance(p, whirl[i].xy) / whirl[i].z); y -= ${f(FUNNEL)} * (1. - r) * (1. - r); }
        worldPosition.y += y;
        #include <shadowmap_vertex>
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }`,
    fragmentShader: `
      #include <common>
      #include <packing>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      ${COMMON}
      uniform float night;
      uniform sampler2D ink;
      uniform vec3 day[16], dark[16], hole;
      uniform vec4 flowA[${CURRENTS.length}];
      uniform vec2 flowB[${CURRENTS.length}];
      varying vec2 at;
      float px;

      // B-spline over the grid: shorelines stay round however close the camera is
      float shore(vec2 p) {
        vec2 q = p / ${f(LAND.cell)}, i = floor(q), f = q - i;
        vec2 f2 = f * f, f3 = f2 * f;
        vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3;
        vec2 g0 = w0 + w1, g1 = w2 + w3;
        vec2 a = (i - .5 + w1 / g0) / GRID, b = (i + 1.5 + w3 / g1) / GRID;
        return mix(mix(texture2D(land, b).r, texture2D(land, vec2(a.x, b.y)).r, g0.x), mix(texture2D(land, vec2(b.x, a.y)).r, texture2D(land, a).r, g0.x), g0.y);
      }
      float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
      // Hard edge, one pixel soft
      float edge(float v) { return clamp(v / max(fwidth(v), 1e-4) + .5, 0., 1.); }
      // The same for shapes that jump from cell to cell, where fwidth would draw the seams
      float hard(float v) { return clamp(v / px + .5, 0., 1.); }
      vec3 tint(int i) {
        float a = smoothstep(388., 448., at.x), b = smoothstep(808., 868., at.x);
        float ice = a * (1. - smoothstep(170., 250., at.y)) * (1. - smoothstep(690., 740., at.x)) * .85;
        vec3 light = mix(mix(mix(day[i], day[i + 4], a), day[i + 12], ice), day[i + 8], b);
        vec3 deep = mix(mix(mix(dark[i], dark[i + 4], a), dark[i + 12], ice), dark[i + 8], b);
        return mix(light, deep, night);
      }
      void main() {
        if (distance(at, hole.xy) < hole.z) discard;
        vec2 p = at;
        px = max(length(vec2(dFdx(at.x), dFdy(at.x))), 1e-3);
        vec4 n1 = texture2D(ink, p / 96.);
        vec4 n2 = texture2D(ink, p / 41. + vec2(time * .006, -time * .004));
        float d = shore(p);
        float wob = (n2.g - .5) * 1.7 + (n1.g - .5) * 1.4;

        vec3 deep = tint(0), mid = tint(1), pale = tint(2), rim = tint(3);
        vec3 foam = mix(vec3(.97, 1., 1.), vec3(.55, .68, .85), night);

        // Broad swell in two tones
        float lift = 0.; { float t = time; lift = (${SWELL_GLSL.replaceAll("time", "t")}) * 4. + (n1.r - .5) * 1.5 + (n2.a - .5) * .6; }
        vec3 col = mix(deep, mid, .36 * edge(lift - .16));

        // Flat steps up to the beach
        float e = d + wob;
        col = mix(col, mid, edge(15. - e - 1.5 * n1.a));
        col = mix(col, pale, edge(7.2 - e));
        col = mix(col, rim, edge(3. - d - wob * .55));

        // Whirlpools and currents replace the pattern of the open sea
        float busy = smoothstep(9., 20., d);
        for (int i = 0; i < ${WHIRLS.length}; i++) {
          vec2 v = p - whirl[i].xy; float r = length(v) / whirl[i].z;
          if (r < 1.12) {
            float a = atan(v.y, v.x), turn = a * 3. / 6.28318 + 1.15 * log(r + .06) * 1.6 - time * .55;
            float ragged = r + (n2.g - .5) * .16;
            col = mix(col, mix(deep, vec3(.05, .05, .2), .30), edge(1. - ragged) * step(r, 1.09));
            col = mix(col, mix(deep, vec3(.03, .03, .16), .55), edge(.68 - ragged) * step(r, .8));
            col = mix(col, mix(deep, vec3(.02, .02, .12), .8), edge(.36 - ragged) * step(r, .5));
            float arm = abs(fract(turn) - .5) * 2.;
            float reach = (1. - smoothstep(.8, 1.02, r)) * smoothstep(.08, .2, r), on = step(.02, reach);
            col = mix(col, mix(mid, pale, .5), edge(arm - 1. + .52 * reach) * on);
            col = mix(col, foam, edge(arm - 1. + .2 * reach * (.5 + n2.g)) * on);
            float thin = abs(fract(turn * 2. + .27) - .5) * 2.;
            col = mix(col, pale, edge(thin - 1. + .10 * reach * (n2.g + .3)) * on);
            col = mix(col, foam, edge(.075 - r + .02 * n2.g) * step(r, .3));
            busy = 0.;
          }
        }
        for (int i = 0; i < ${CURRENTS.length}; i++) {
          vec2 a = flowA[i].xy, ab = flowA[i].zw - a; float len = length(ab); ab /= len;
          vec2 v = p - a; float s = dot(v, ab), q = dot(v, vec2(-ab.y, ab.x)) + 1.6 * sin(s * .055 + float(i)), wide = flowB[i].x * .5;
          float ends = smoothstep(-6., 26., s) * (1. - smoothstep(len - 26., len + 6., s));
          float in1 = (wide + 3.) * sqrt(ends) - 3. - abs(q) + (n2.g - .5) * 3.;
          if (s > -12. && s < len + 12. && in1 > -3.) {
            float body = edge(in1) * step(.01, ends);
            col = mix(col, mix(mid, pale, .45), body * edge(ends - .08));
            col = mix(col, mix(mid, pale, .85), edge(in1 - wide * .42) * edge(ends - .25));
            // Brush strokes racing downstream, thick at the head and thin at the tail
            float move = time * flowB[i].y * 1.25;
            for (int k = 0; k < 2; k++) {
              float gap = k == 0 ? 3.4 : 5.3, row = floor(q / gap), h = hash(row + float(k) * 31. + float(i) * 7.);
              float run = k == 0 ? 34. : 47., t = fract((s - move * (.8 + .5 * h)) / run + h);
              float mid2 = (row + .5 + (h - .5) * .4) * gap + .5 * sin(s * .12 + h * 6.);
              float body2 = (k == 0 ? .52 : .36) * smoothstep(0., .5, t) * (1. - smoothstep(.5, .56, t)) * smoothstep(.02, .3, ends);
              col = mix(col, foam, hard(body2 - abs(q - mid2)) * step(.02, body2) * step(abs(q), wide * .92));
            }
            busy = 0.;
          }
        }

        // Brushed white lines, only in loose patches
        float patchy = smoothstep(.55, .78, texture2D(ink, p / 210. + vec2(-time * .0012, time * .0009)).a) * busy;
        float web = texture2D(ink, p / 92. + vec2(time * .0035, time * .0022) + (n1.rg - .5) * .03).b;
        float line = (.03 + .17 * n1.g) * patchy;
        // Fading patches shrink to stars where the lines meet, then vanish. Nothing turns see-through
        line -= .24 * (1. - smoothstep(0., .075, line));
        vec3 chalk = mix(mid, foam, .52 - .16 * night);
        col = mix(col, chalk, edge(line - web));
        #ifdef FULL
          float web2 = texture2D(ink, p.yx / 67. - vec2(time * .003, time * .004)).b;
          float line2 = .17 * smoothstep(.55, .8, n1.a) * n2.r * busy;
          line2 -= .24 * (1. - smoothstep(0., .06, line2));
          col = mix(col, mix(col, mid, .75), edge(line2 - web2));
        #endif

        // Surf: a breathing line on the shore, then broken rings rolling in
        float breath = .75 + .4 * sin(time * 1.1 + n1.r * 9.) + (n2.g - .5) * .9;
        float surf = edge(breath - d) * edge(d + .9 - wob * .3);
        for (int k = 0; k < 2; k++) {
          float ph = fract(time * .085 + float(k) * .5 + n1.r * .35);
          float ring = mix(8.4, .9, ph), body = .34 * smoothstep(0., .3, ph) * (1. - smoothstep(.75, 1., ph));
          float torn = texture2D(ink, p / 58. + float(k) * .37).g;
          body *= smoothstep(.40, .56, torn);
          surf = max(surf, edge(body - abs(d + wob * .35 - ring)) * step(.02, body));
        }
        col = mix(col, foam, surf);

        // Sharp glints on the crests
        vec2 cellAt = p / vec2(11., 7.); vec2 id = floor(cellAt), c = fract(cellAt) - .5;
        float h = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
        float life = sin(time * (1. + h) + h * 40.);
        c = (c - (vec2(h, fract(h * 17.)) - .5) * .6) * vec2(11., 7.);
        float spark = step(.80, h) * busy * (1. - night * .6) * smoothstep(.75, 1., life);
        // Two short strokes, one under the other
        float star = max(1.3 * spark - abs(c.x) - abs(c.y) * 8., .75 * spark - abs(c.x - .9) - abs(c.y - .5) * 8.) * .12;
        col = mix(col, vec3(1., 1., .94), hard(star) * step(.01, spark));

        // Shadows of ships and islands, and of clouds passing over
        #ifdef FULL
          float cloud = texture2D(ink, p / 330. + vec2(time * .0031, time * .0012)).a + (n1.r - .5) * .12;
          col *= mix(vec3(1.), vec3(.80, .85, .93), .75 * edge(cloud - .66));
        #endif
        col *= mix(vec3(.60, .66, .80), vec3(1.), getShadowMask());
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  // Drawn after the islands, so hidden sea costs nothing
  mesh.renderOrder = 1;
  scene.add(mesh);
  return {
    mesh,
    update(x, z) {
      mesh.position.set(Math.round(x / cell) * cell, 0, Math.round((z - 14) / cell) * cell);
      mesh.updateMatrixWorld();
    },
    dispose() {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
      land.dispose();
      ink.dispose();
    },
  };
}
