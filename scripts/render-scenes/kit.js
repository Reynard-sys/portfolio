// Building blocks shared by every scene: surfaces, instanced parts, plants, sky.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const NOISE = `
  float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * vn(p); p = p * 2.03 + 7.1; a *= .5; } return v / .97; }`;

/* Each recipe sets `ht` (relief in metres), `tone` (albedo factor) and may
   shift roughness. `p` is in metres; `sd` differs per instance. */
const RECIPES = {
  plain: "",
  plaster: "float n1 = fbm(wp * .9), n2 = fbm(wp * 9.); tone = mix(.74, 1.1, n1) * mix(.94, 1.05, n2); ht = n2 * .012 + vn(wp * 60.) * .0015; float streak = fbm(vec3(wp.xz * 3., wp.y * .25)); tone *= mix(1., .84, smoothstep(.52, .8, streak)); tone *= mix(.72, 1., smoothstep(0., 1.4, wp.y));",
  stone: "vec3 q = p + sd * 37.; float n1 = fbm(q * 5.), n2 = fbm(q * 28.); tone = mix(.62, 1.22, n1) * mix(.86, 1.1, n2); ht = n1 * .02 + n2 * .008; rg += (n2 - .5) * .3;",
  wood: "vec3 q = vec3(p.xy, p.z) + sd * 23.; float warp = fbm(vec3(q.xy * 3., q.z * .5)); float ring = fbm(vec3(q.xy * 24. + warp * 5., q.z * .9)); float fine = vn(vec3(q.xy * 260., q.z * 5.)); float knot = smoothstep(.9, .95, vn(vec3(q.xy * 17., q.z * 5.))); tone = mix(.52, 1.28, ring) * mix(.85, 1.1, fine) * mix(1., .5, knot); ht = ring * .005 + fine * .0014; rg += (ring - .5) * .25;",
  bark: "vec3 q = p + sd * 9.; float rid = abs(vn(vec3(q.x * 9., q.y * 1.3, q.z * 9.) + fbm(q * 2.) * 2.) - .5) * 2.; float n = fbm(q * 14.); ht = rid * .05 + n * .02; tone = mix(.4, 1.25, rid) * mix(.8, 1.15, n); float ms = smoothstep(.5, .72, fbm(q * 1.4) + .1 * vN.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .17, .025), ms * .8); ht += ms * n * .03;",
  metal: "float n1 = fbm(p * 14. + sd * 9.); tone = mix(.75, 1.12, n1); rg += (n1 - .5) * .35; ht = vn(p * 50.) * .0006;",
  leaf: "tone = mix(.75, 1.25, fract(sd * 7.3)) * mix(.9, 1.1, vn(p * 60.));",
  soil: "float n1 = fbm(wp * 1.7), n2 = fbm(wp * 16.); tone = mix(.45, 1.3, n1) * mix(.6, 1.3, n2); ht = n2 * .05;",
  cloth: "float w = sin(p.x * 520.) * sin(p.y * 520.); tone = mix(.82, 1.1, fbm(p * 7. + sd)); ht = w * .0009 + fbm(p * 5. + sd) * .05;",
  rope: "float tw = sin((p.y * 1. + uvR.x * 1.) * 1. ); tone = mix(.55, 1.15, .5 + .5 * sin(uvR.x * 6.283 * 1. + uvR.y * 6.283 * 2.)); ht = (.5 + .5 * sin(uvR.x * 6.283 + uvR.y * 12.566)) * .02;",
};

/** Adds a scene's own recipe. It may also write `diffuseColor`, alpha included. */
export const recipe = (name, glsl) => { RECIPES[name] = glsl; return name; };

export function surface(color, recipe = "plain", { rough = 0.8, metal = 0, axis = "z", thin = 0, ...rest } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...rest });
  const sw = { x: "yzx", y: "xzy", z: "xyz" }[axis];
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vP, vW, vN; varying float vSd; varying vec2 vUvR;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        mat4 kitM = modelMatrix;
        #ifdef USE_INSTANCING
          kitM = modelMatrix * instanceMatrix;
        #endif
        vec3 sc = vec3(length(kitM[0].xyz), length(kitM[1].xyz), length(kitM[2].xyz));
        vP = (position * sc).${sw}; vW = (kitM * vec4(position, 1.)).xyz; vN = normalize(mat3(kitM) * normal); vUvR = uv;
        vSd = fract(sin(dot(kitM[3].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453);`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vP, vW, vN; varying float vSd; varying vec2 vUvR; float ht, tone, rgD;\n${NOISE}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        { vec3 p = vP, wp = vW; float sd = vSd, rg = 0.; vec2 uvR = vUvR; ht = 0.; tone = 1.; ${RECIPES[recipe]} rgD = rg; diffuseColor.rgb *= tone; }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + rgD, .05, 1.);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          vec3 g = sign(det) * (dFdx(ht) * r1 + dFdy(ht) * r2); normal = normalize(abs(det) * normal - g * .9); }`);
    // Light shining through leaves, using each light's shadowed colour
    if (thin)
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <lights_fragment_begin>",
        THREE.ShaderChunk.lights_fragment_begin.replaceAll(
          "RE_Direct( directLight,",
          `reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.05, 1.1, .5) * directLight.color * max(dot(-normal, directLight.direction), 0.) * ${(thin * 0.32).toFixed(3)}; RE_Direct( directLight,`
        )
      );
  };
  m.customProgramCacheKey = () => `${recipe}${axis}${thin}`;
  return m;
}

/** Collects thousands of transformed copies, then emits one InstancedMesh per part. */
export class Kit {
  constructor(scene, seed) {
    this.scene = scene;
    this.r = rng(seed);
    this.parts = {};
    this.lists = {};
    this.M = new THREE.Matrix4();
    this.o = new THREE.Object3D();
    this.o.rotation.order = "YXZ";
  }
  between(a, b) { return a + this.r() * (b - a); }
  pick(list) { return list[Math.floor(this.r() * list.length)]; }
  part(name, geometry, material, shadow = true) { this.parts[name] = { geometry, material, shadow }; this.lists[name] = []; return this; }
  /** Place in the current local frame `M`. */
  put(name, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, color = 0xffffff) {
    this.o.position.set(x, y, z);
    this.o.rotation.set(rx, ry, rz);
    this.o.scale.set(sx, sy, sz);
    this.o.updateMatrix();
    this.lists[name].push([this.M.clone().multiply(this.o.matrix), color]);
  }
  /** Place a leaf by its length direction and the way its face points. */
  aim(name, at, dir, up, sx, sy, sz, color) {
    const x = new THREE.Vector3().crossVectors(dir, up).normalize();
    const n = new THREE.Vector3().crossVectors(x, dir);
    const m = new THREE.Matrix4().makeBasis(x, dir, n).scale(new THREE.Vector3(sx, sy, sz)).setPosition(at);
    this.lists[name].push([this.M.clone().multiply(m), color]);
  }
  frame(x, y, z, ry = 0) { this.M.makeRotationY(ry).setPosition(x, y, z); }
  mesh(geometry, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = m.receiveShadow = true;
    m.position.set(x, y, z);
    this.scene.add(m);
    return m;
  }
  finish() {
    const c = new THREE.Color();
    let tris = 0;
    for (const [name, list] of Object.entries(this.lists)) {
      if (!list.length) continue;
      const { geometry, material, shadow } = this.parts[name];
      const m = new THREE.InstancedMesh(geometry, material, list.length);
      list.forEach(([mat, col], i) => { m.setMatrixAt(i, mat); m.setColorAt(i, c.set(col)); });
      m.castShadow = shadow;
      m.receiveShadow = true;
      m.frustumCulled = false;
      this.scene.add(m);
      tris += ((geometry.index?.count ?? geometry.attributes.position.count) / 3) * list.length;
    }
    console.log(`${Math.round(tris / 1000)}k triangles`);
  }
}

export const box = (r = 0.06, seg = 2) => new RoundedBoxGeometry(1, 1, 1, seg, r);

/** Folded leaf, 1 unit long up +Y, about 0.4 wide. */
export function leafGeometry(width = 0.4, droop = 0.25, seg = 4) {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const w = (Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)) ** 0.8 * width) / 2;
    const z = -droop * t * t;
    pos.push(-w, t, z + w * 0.35, 0, t, z, w, t, z + w * 0.35);
    if (i < seg) { const a = i * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Leafy ball: leaves face outward, darker inside. */
export function foliage(kit, name, x, y, z, rx, ry, rz, count, size, colors) {
  for (let i = 0; i < count; i++) {
    const a = kit.r() * 6.283;
    const u = kit.r() * 2 - 1;
    const q = 0.55 + 0.45 * Math.sqrt(kit.r());
    const s = Math.sqrt(1 - u * u);
    kit.put(name, x + Math.cos(a) * s * q * rx, y + u * q * ry, z + Math.sin(a) * s * q * rz, size * kit.between(0.6, 1.25), undefined, undefined, kit.between(0.2, 2.2), -a + Math.PI / 2 + kit.between(-0.9, 0.9), kit.between(-0.6, 0.6), kit.pick(colors));
  }
}

/** Sky dome with sunlit clouds. Also lights the reflections. */
export function skyDome({ top, horizon, cloud = "#ffffff", shade = "#9fb4cc", cover = 0.5, sun = [0, 1, 0], sunColor = "#fff2cc", sunGlow = 1, gain = 1, stars = 0, scale = 1 }) {
  const c = (v) => ({ value: new THREE.Color(v) });
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: c(top), hor: c(horizon), cl: c(cloud), sh: c(shade), sc: c(sunColor), cover: { value: cover }, sun: { value: new THREE.Vector3(...sun).normalize() }, sg: { value: sunGlow }, gain: { value: gain }, stars: { value: stars }, k: { value: scale } },
      vertexShader: "varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `uniform vec3 top, hor, cl, sh, sc, sun; uniform float cover, sg, gain, stars, k; varying vec3 vD; ${NOISE}
        float dens(vec3 q){ return smoothstep(1. - cover, 1. - cover + .22, fbm(q) * .8 + fbm(q * 3.1) * .28); }
        void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.); vec3 col = mix(hor, top, pow(y, .5));
          float s = max(dot(d, sun), 0.); col += sc * (pow(s, 900.) * 14. + pow(s, 24.) * .35 + pow(s, 5.) * .12) * sg;
          if (stars > 0.) { float st = h31(floor(d * 420.)); col += step(.9985, st) * stars; }
          vec3 q = vec3(d.xz / (y + .16) * 1.25, 3.) * k; float a = dens(q) * smoothstep(.0, .1, d.y);
          float lit = clamp(.62 + (dens(q) - dens(q + vec3(sun.xz * .28, .1))) * .9, 0., 1.);
          col = mix(col, mix(sh, cl, lit) + sc * pow(s, 8.) * .3 * sg, a * .94);
          gl_FragColor = vec4(col * gain, 1.); }`,
    })
  );
  m.frustumCulled = false;
  return m;
}

/** Level camera with a shifted lens: uprights stay upright however far down the
    frame reaches. `horizon` and `focal` are in output pixels. */
export function shiftCamera(width, height, horizon, focal, y, z) {
  const n = 0.05;
  const cam = new THREE.PerspectiveCamera();
  cam.projectionMatrix.makePerspective((-width / 2 / focal) * n, (width / 2 / focal) * n, (horizon / focal) * n, (-(height - horizon) / focal) * n, n, 2000);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.position.set(0, y, z);
  return cam;
}
