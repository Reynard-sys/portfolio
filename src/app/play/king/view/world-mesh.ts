import * as THREE from "three";
import { INK, shared, toon, type ToonMaterial } from "./toon";
import { SWELL_GLSL } from "./water";

/** What a surface does besides taking light. Matches FX in scripts/bake-isles.mjs. */
export const FX = { none: 0, fall: 1, canal: 2, rock: 3, sand: 4, glass: 5, lamp: 6, eye: 7, fox: 8 } as const;
/** How far a corner may bend and still be shaded round: facets, soft edges, round. */
const CREASE = [0.95, 0.74, 0.27] as const;
type Crease = 0 | 1 | 2;

/** Triangles over shared positions, with paint per triangle. */
type Soup = {
  position: ArrayLike<number>;
  index: ArrayLike<number>;
  /** Linear RGB, three numbers per triangle. */
  color: ArrayLike<number>;
  fx: ArrayLike<number>;
  crease: ArrayLike<number>;
  /** The first so many triangles get an ink line. */
  inked: number;
};
export type Shaded = { body: THREE.BufferGeometry; ink: THREE.BufferGeometry };

/**
 * Works out normals from the shape itself. Files only carry positions and paint, which keeps
 * them small. Corners that end up equal are shared again.
 */
export function shade({ position, index, color, fx, crease, inked }: Soup): Shaded {
  const nv = position.length / 3;
  const nt = index.length / 3;
  const face = new Float32Array(nt * 3);
  const angle = new Float32Array(nt * 3);
  const first = new Int32Array(nv + 1);
  const e = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let t = 0; t < nt; t++) {
    for (let k = 0; k < 3; k++) {
      const a = index[t * 3 + k] * 3;
      const b = index[t * 3 + ((k + 1) % 3)] * 3;
      const x = position[b] - position[a];
      const y = position[b + 1] - position[a + 1];
      const z = position[b + 2] - position[a + 2];
      const l = Math.sqrt(x * x + y * y + z * z) || 1;
      e[k * 3] = x / l;
      e[k * 3 + 1] = y / l;
      e[k * 3 + 2] = z / l;
      first[index[t * 3 + k] + 1]++;
    }
    const x = e[1] * e[5] - e[2] * e[4];
    const y = e[2] * e[3] - e[0] * e[5];
    const z = e[0] * e[4] - e[1] * e[3];
    const l = Math.sqrt(x * x + y * y + z * z) || 1;
    face[t * 3] = x / l;
    face[t * 3 + 1] = y / l;
    face[t * 3 + 2] = z / l;
    for (let k = 0; k < 3; k++) {
      const p = ((k + 2) % 3) * 3;
      const d = -(e[k * 3] * e[p] + e[k * 3 + 1] * e[p + 1] + e[k * 3 + 2] * e[p + 2]);
      angle[t * 3 + k] = Math.acos(Math.min(1, Math.max(-1, d)));
    }
  }
  for (let i = 0; i < nv; i++) first[i + 1] += first[i];
  const around = new Int32Array(nt * 3);
  const fill = first.slice(0, nv);
  for (let i = 0; i < nt * 3; i++) around[fill[index[i]]++] = i;

  const out: number[] = [];
  const order = new Uint32Array(nt * 3);
  const made: number[] = [];
  for (let v = 0; v < nv; v++) {
    // One outward direction for the ink shell
    let sx = 0, sy = 0, sz = 0;
    for (let q = first[v]; q < first[v + 1]; q++) {
      const f = Math.floor(around[q] / 3) * 3;
      const w = angle[around[q]];
      sx += face[f] * w;
      sy += face[f + 1] * w;
      sz += face[f + 2] * w;
    }
    const sl = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1;
    made.length = 0;
    for (let q = first[v]; q < first[v + 1]; q++) {
      const t = Math.floor(around[q] / 3);
      const limit = CREASE[crease[t] as Crease];
      let x = 0, y = 0, z = 0;
      for (let p = first[v]; p < first[v + 1]; p++) {
        const f = Math.floor(around[p] / 3) * 3;
        if (face[f] * face[t * 3] + face[f + 1] * face[t * 3 + 1] + face[f + 2] * face[t * 3 + 2] < limit) continue;
        const w = angle[around[p]];
        x += face[f] * w;
        y += face[f + 1] * w;
        z += face[f + 2] * w;
      }
      const l = Math.sqrt(x * x + y * y + z * z) || 1;
      x /= l;
      y /= l;
      z /= l;
      let id = -1;
      for (const m of made) {
        const o = m * 13;
        if (out[o + 3] * x + out[o + 4] * y + out[o + 5] * z > 0.999 && out[o + 9] === color[t * 3] && out[o + 10] === color[t * 3 + 1] && out[o + 11] === color[t * 3 + 2] && out[o + 12] === fx[t]) id = m;
      }
      if (id < 0) {
        id = out.length / 13;
        out.push(position[v * 3], position[v * 3 + 1], position[v * 3 + 2], x, y, z, sx / sl, sy / sl, sz / sl, color[t * 3], color[t * 3 + 1], color[t * 3 + 2], fx[t]);
        made.push(id);
      }
      order[around[q]] = id;
    }
  }
  const n = out.length / 13;
  const pos = new Float32Array(n * 3);
  const nor = new Int8Array(n * 4);
  const smooth = new Int8Array(n * 4);
  const col = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) {
    const o = i * 13;
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = out[o + k];
      nor[i * 4 + k] = Math.round(out[o + 3 + k] * 127);
      smooth[i * 4 + k] = Math.round(out[o + 6 + k] * 127);
      col[i * 4 + k] = Math.round(Math.min(1, out[o + 9 + k]) * 65535);
    }
    col[i * 4 + 3] = out[o + 12];
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  body.setAttribute("normal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true));
  body.setAttribute("smoothNormal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(smooth, 4), 3, 0, true));
  const paint = new THREE.InterleavedBuffer(col, 4);
  body.setAttribute("color", new THREE.InterleavedBufferAttribute(paint, 3, 0, true));
  body.setAttribute("fx", new THREE.InterleavedBufferAttribute(paint, 1, 3, false));
  body.setIndex(new THREE.BufferAttribute(n > 65535 ? order : Uint16Array.from(order), 1));
  body.computeBoundingSphere();
  body.computeBoundingBox();
  // Same buffers, fewer triangles
  const ink = new THREE.BufferGeometry();
  ink.setAttribute("position", body.attributes.position);
  ink.setAttribute("smoothNormal", body.attributes.smoothNormal);
  ink.setIndex(body.index);
  ink.setDrawRange(0, inked * 3);
  ink.boundingSphere = body.boundingSphere;
  return { body, ink };
}

const seg = new THREE.Vector3();
/** Gathers painted pieces, then turns them into one mesh. */
export class Pile {
  private pos: number[] = [];
  private runs = { ink: { index: [] as number[], color: [] as number[], fx: [] as number[], crease: [] as number[] }, bare: { index: [] as number[], color: [] as number[], fx: [] as number[], crease: [] as number[] } };
  get empty() { return this.pos.length === 0; }
  /** `paint` gives a colour, or one per triangle from its centre and facing. */
  add(
    g: THREE.BufferGeometry,
    at: THREE.Matrix4 | null,
    paint: THREE.Color | ((x: number, y: number, z: number, up: number) => THREE.Color),
    { crease = 0, fx = 0, ink = true }: { crease?: Crease; fx?: number | ((up: number, y: number) => number); ink?: boolean } = {},
  ) {
    const p = g.attributes.position;
    const base = new Int32Array(p.count);
    const seen = new Map<string, number>();
    for (let i = 0; i < p.count; i++) {
      seg.fromBufferAttribute(p as THREE.BufferAttribute, i);
      if (at) seg.applyMatrix4(at);
      const k = `${Math.round(seg.x * 500)},${Math.round(seg.y * 500)},${Math.round(seg.z * 500)}`;
      let id = seen.get(k);
      if (id === undefined) {
        id = this.pos.length / 3;
        this.pos.push(seg.x, seg.y, seg.z);
        seen.set(k, id);
      }
      base[i] = id;
    }
    const run = ink ? this.runs.ink : this.runs.bare;
    const n = g.index ? g.index.count : p.count;
    for (let i = 0; i < n; i += 3) {
      const a = base[g.index ? g.index.getX(i) : i];
      const b = base[g.index ? g.index.getX(i + 1) : i + 1];
      const c = base[g.index ? g.index.getX(i + 2) : i + 2];
      if (a === b || b === c || a === c) continue;
      const P = this.pos;
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
      const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const up = ny / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      const y = (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3;
      const col = typeof paint === "function" ? paint((P[a * 3] + P[b * 3] + P[c * 3]) / 3, y, (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3, up) : paint;
      run.index.push(a, b, c);
      run.color.push(col.r, col.g, col.b);
      run.fx.push(typeof fx === "function" ? fx(up, y) : fx);
      run.crease.push(crease);
    }
    return this;
  }
  build(): Shaded {
    const { ink, bare } = this.runs;
    return shade({
      position: this.pos,
      index: ink.index.concat(bare.index),
      color: ink.color.concat(bare.color),
      fx: ink.fx.concat(bare.fx),
      crease: ink.crease.concat(bare.crease),
      inked: ink.fx.length,
    });
  }
}

/** Cheap value noise shared by the surfaces and the rock shapes. */
export const NOISE_GLSL = `
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }`;

type Shader = THREE.WebGLProgramParametersWithUniforms;
/** Flat facets that barely face the sun would flicker between light and shadow, so they count as turned away. */
const SHADOW_VERTEX = THREE.ShaderChunk.shadowmap_vertex.replaceAll("directionalLightShadows[ i ].shadowNormalBias", "( directionalLightShadows[ i ].shadowNormalBias + .14 )");
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(
  "getDirectionalLightInfo( directionalLight, directLight );",
  "getDirectionalLightInfo( directionalLight, directLight );\n\t\tif ( receiveShadow ) directLight.color *= step( .14, dot( geometryNormal, directLight.direction ) );",
);

/** Add code to a toon material without losing its tint. */
export function extend(m: ToonMaterial, key: string, edit: (s: Shader) => void) {
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    edit(s);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

/** Toon paint for islands, rocks and towers: strata, wet sand, running water and lit windows. */
export function worldPaint({ floats = false, vertex = "", key = "" } = {}): ToonMaterial {
  return extend(toon(), `king-world${floats}${key}`, (s) => {
    s.uniforms.uTime = shared.time;
    s.uniforms.uNight = shared.night;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime; attribute float fx; flat varying int vFx; varying vec3 vAt; varying float vAcross;")
      .replace("#include <shadowmap_vertex>", SHADOW_VERTEX)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${floats ? FLOAT_GLSL : ""}\n${vertex}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\nvFx = int(fx + .5); vAt = (modelMatrix * vec4(transformed, 1.)).xyz;
        { vec2 n = length(objectNormal.xz) > .01 ? normalize(objectNormal.xz) : vec2(0., 1.); vAcross = (dot(position.xz, vec2(-n.y, n.x)) + atan(n.y, n.x) * 1.6) * 2.4; }`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nflat varying int vFx; varying vec3 vAt; varying float vAcross; uniform float uTime, uNight;\n${NOISE_GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float glow = 0.; vec3 glowColor = vec3(1., .62, .2);
        if (vFx == ${FX.rock}) {
          // Layers of stone, each with its own thickness
          float y = vAt.y + (vnoise(vAt.xz * .16) - .5) * 3.2 + (vAt.x + vAt.z) * .05;
          float layer = floor(y / 2.7), at = fract(y / 2.7);
          float tone = hash21(vec2(layer, 7.));
          diffuseColor.rgb *= at < .16 + tone * .12 ? .74 : (tone > .55 ? .9 : 1.);
          if (vAt.y < .55 + .25 * vnoise(vAt.xz * .9)) diffuseColor.rgb *= vec3(.58, .62, .72);
        } else if (vFx == ${FX.sand}) {
          float wet = .62 + .22 * sin(uTime * .9 + (vAt.x + vAt.z) * .12) + .3 * vnoise(vAt.xz * .5);
          if (vAt.y < wet) diffuseColor.rgb *= vec3(.80, .76, .74);
        } else if (vFx == ${FX.fall}) {
          // Falling threads of white, each lane at its own pace
          float lane = floor(vAcross * 1.3), h = hash21(vec2(lane, 3.)), c = abs(fract(vAcross * 1.3) - .5);
          float run = fract(vAt.y * .11 + uTime * (.7 + .5 * h) + h * 7.);
          float thick = .46 * smoothstep(0., .25, run) * (1. - smoothstep(.35, .8, run));
          diffuseColor.rgb = c < thick ? vec3(.93, .99, 1.) : (h > .5 ? vec3(.50, .82, .95) : vec3(.38, .74, .92));
        } else if (vFx == ${FX.canal}) {
          float w = vnoise(vAt.xz * vec2(.9, .9) + vec2(uTime * .5, -uTime * .3));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .95, .98), step(.7, w));
        } else if (vFx == ${FX.glass}) {
          glow = uNight; glowColor = hash21(floor(vAt.xz * .7)) > .4 ? vec3(1., .66, .24) : vec3(1., .82, .42);
        } else if (vFx == ${FX.lamp}) { glow = max(uNight, .35); glowColor = vec3(1., .88, .5);
        } else if (vFx == ${FX.eye}) { glow = max(uNight, .5); glowColor = vec3(.62, 1., .28);
        } else if (vFx == ${FX.fox}) { glow = 1.; glowColor = diffuseColor.rgb; }`)
      .replace("#include <lights_fragment_begin>", LIGHTS)
      .replace("#include <opaque_fragment>", "outgoingLight = mix(outgoingLight, glowColor, glow);\n#include <opaque_fragment>");
  });
}

/** Moves whatever floats with the swell. Goes after `transformed` (local) is known. */
const FLOAT_GLSL = `{ vec2 p = (modelMatrix * vec4(transformed, 1.)).xz; float time = uTime; transformed.y += ${SWELL_GLSL}; }`;

/** Ink shell for world geometry. `floats` rides the swell. */
export function worldInk(pixels: number, { color = INK, floats = false, vertex = "" }: { color?: number; floats?: boolean; vertex?: string } = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { view: shared.view, ink: shared.ink, uTime: shared.time, px: { value: pixels }, color: { value: new THREE.Color(color) } },
    vertexShader: `
      attribute vec3 smoothNormal;
      uniform vec2 view; uniform float px, ink, uTime;
      void main() {
        vec3 transformed = position;
        ${floats ? FLOAT_GLSL : ""}
        ${vertex}
        vec4 at = vec4(transformed, 1.), n = vec4(smoothNormal, 0.);
        #ifdef USE_INSTANCING
          at = instanceMatrix * at; n = instanceMatrix * n;
        #endif
        vec4 c = projectionMatrix * modelViewMatrix * at;
        vec2 d = (projectionMatrix * modelViewMatrix * n).xy;
        d.x *= view.x / view.y;
        d = length(d) > 1e-5 ? normalize(d) : vec2(0.);
        c.xy += d * px * ink * 2. / view * c.w;
        gl_Position = c;
      }`,
    fragmentShader: `uniform vec3 color;
      void main() {
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  });
}
