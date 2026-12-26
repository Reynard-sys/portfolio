import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import { getCloudTexture, getWaterTexture } from "./noiseTextures";
import type { RenderTracker } from "./tracker";

/* ============================================================================
   GRAND LINE ATMOSPHERE
   One palette drives the sky dome, the water that reflects it, scene fog and
   the baked environment map, so the horizon and reflections always agree.
   Shaders output linear light and finish with three's tone mapping / colour
   space chunks, so they behave the same with or without post-processing.
   ============================================================================ */

interface SkyLook {
  zenith: number;
  mid: number;
  horizon: number;
  sun: number;
  glow: number;
  /** HDR brightness of the sun or moon disc. */
  disc: number;
  discSize: number;
  sunDir: [number, number, number];
  cloudLit: number;
  cloudShade: number;
  cover: number;
  deep: number;
  scatter: number;
  stars: number;
  moon: number;
  eclipse: number;
}

const STORM: SkyLook = {
  zenith: 0x18243f, mid: 0x33476b, horizon: 0x6d86a6, sun: 0xb9d2f0, glow: 0.45, disc: 0, discSize: 0.9995,
  sunDir: [0.25, 0.5, -0.85], cloudLit: 0x7d90ad, cloudShade: 0x1c273d, cover: 0.72,
  deep: 0x04121f, scatter: 0x1d5a68, stars: 0, moon: 0, eclipse: 0,
};
const STORM_DARK: SkyLook = {
  zenith: 0x0a0618, mid: 0x1d1138, horizon: 0x43296b, sun: 0xb79bff, glow: 0.5, disc: 0, discSize: 0.9995,
  sunDir: [0.25, 0.5, -0.85], cloudLit: 0x5a4486, cloudShade: 0x0c0719, cover: 0.68,
  deep: 0x05030f, scatter: 0x32206b, stars: 0.4, moon: 0, eclipse: 0,
};
const DAWN: SkyLook = {
  zenith: 0x2467b8, mid: 0x7fb4e0, horizon: 0xffd9a0, sun: 0xffdf9e, glow: 1, disc: 7, discSize: 0.9991,
  sunDir: [-0.46, 0.2, -1], cloudLit: 0xfff1dc, cloudShade: 0x8795b8, cover: 0.44,
  deep: 0x042a44, scatter: 0x1c93a0, stars: 0, moon: 0, eclipse: 0,
};
const DAWN_DARK: SkyLook = {
  zenith: 0x0c0622, mid: 0x3a1a68, horizon: 0xb0592c, sun: 0xffb347, glow: 1.1, disc: 5, discSize: 0.9962,
  sunDir: [-0.46, 0.26, -1], cloudLit: 0xe08a4a, cloudShade: 0x1d0f38, cover: 0.46,
  deep: 0x0a0620, scatter: 0x52268a, stars: 0.8, moon: 0, eclipse: 1,
};
const WANO_DAWN: SkyLook = {
  zenith: 0x4f8fd6, mid: 0xe9a9c0, horizon: 0xffd9b0, sun: 0xffd9a0, glow: 0.4, disc: 3, discSize: 0.9965,
  sunDir: [0.235, 0.165, -1], cloudLit: 0xfff4ee, cloudShade: 0xc48fb0, cover: 0.42,
  deep: 0x11506f, scatter: 0x3f9fae, stars: 0, moon: 0, eclipse: 0,
};
const WANO_NIGHT: SkyLook = {
  zenith: 0x060414, mid: 0x1d1040, horizon: 0x5a2350, sun: 0xf6e6c4, glow: 0.7, disc: 1.5, discSize: 0.9862,
  sunDir: [0.235, 0.165, -1], cloudLit: 0x7a4a80, cloudShade: 0x120a26, cover: 0.42,
  deep: 0x070514, scatter: 0x35204f, stars: 1, moon: 1, eclipse: 0,
};

// Open water under the Knock-Up Stream: clear trade-wind noon, or a full eclipse
const STREAM_DAY: SkyLook = {
  zenith: 0x1259b8, mid: 0x4a9fe2, horizon: 0xa6d6ea, sun: 0xfff0cc, glow: 0.4, disc: 5, discSize: 0.9992,
  sunDir: [0.27, 0.16, -1], cloudLit: 0xffffff, cloudShade: 0x86aedb, cover: 0.36,
  deep: 0x034a72, scatter: 0x18a3b4, stars: 0, moon: 0, eclipse: 0,
};
const STREAM_NIGHT: SkyLook = {
  zenith: 0x08061c, mid: 0x231450, horizon: 0x6b3f86, sun: 0xffb866, glow: 0.7, disc: 5, discSize: 0.9958,
  sunDir: [0.27, 0.16, -1], cloudLit: 0x8a62b8, cloudShade: 0x140a2c, cover: 0.42,
  deep: 0x060a26, scatter: 0x2a3f9a, stars: 1, moon: 0, eclipse: 1,
};

export type SkySet = "voyage" | "wano" | "stream";

const SETS: Record<SkySet, [SkyLook, SkyLook, SkyLook, SkyLook]> = {
  voyage: [STORM, STORM_DARK, DAWN, DAWN_DARK],
  wano: [WANO_DAWN, WANO_NIGHT, WANO_DAWN, WANO_NIGHT],
  stream: [STREAM_DAY, STREAM_NIGHT, STREAM_DAY, STREAM_NIGHT],
};

type ColorKey = "zenith" | "mid" | "horizon" | "sun" | "cloudLit" | "cloudShade" | "deep" | "scatter";
type ScalarKey = "glow" | "disc" | "discSize" | "cover" | "stars" | "moon" | "eclipse";
const COLOR_KEYS: ColorKey[] = ["zenith", "mid", "horizon", "sun", "cloudLit", "cloudShade", "deep", "scatter"];
const SCALAR_KEYS: ScalarKey[] = ["glow", "disc", "discSize", "cover", "stars", "moon", "eclipse"];

export interface AtmosphereState {
  uniforms: Record<string, THREE.IUniform>;
  sunDir: THREE.Vector3;
  /** Linear haze colour for scene.fog. */
  haze: THREE.Color;
  sunColor: THREE.Color;
  skyColor: THREE.Color;
  apply: (dawn: number, dark: number) => void;
}

export function createAtmosphereState(
  tracker: RenderTracker,
  set: SkySet = "voyage",
  /** Moves the sun, for framings the palette's own direction does not suit. */
  sun?: [number, number, number]
): AtmosphereState {
  const looks = SETS[set].map((look) => ({
    colors: COLOR_KEYS.map((k) => new THREE.Color(look[k])),
    scalars: SCALAR_KEYS.map((k) => look[k]),
    dir: new THREE.Vector3(...(sun ?? look.sunDir)).normalize(),
  }));
  const uniforms: Record<string, THREE.IUniform> = {
    uSunDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
    uCloudTex: { value: getCloudTexture(tracker) },
  };
  COLOR_KEYS.forEach((k) => (uniforms[`s_${k}`] = { value: new THREE.Color() }));
  SCALAR_KEYS.forEach((k) => (uniforms[`s_${k}`] = { value: 0 }));

  const a = new THREE.Color();
  const b = new THREE.Color();
  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const lerp = THREE.MathUtils.lerp;
  const state: AtmosphereState = {
    uniforms,
    sunDir: uniforms.uSunDir.value,
    haze: new THREE.Color(),
    sunColor: uniforms.s_sun.value,
    skyColor: uniforms.s_mid.value,
    apply: (dawn, dark) => {
      const [s, sd, d, dd] = looks;
      for (let i = 0; i < COLOR_KEYS.length; i++) {
        const k = COLOR_KEYS[i];
        a.lerpColors(s.colors[i], sd.colors[i], dark);
        b.lerpColors(d.colors[i], dd.colors[i], dark);
        (uniforms[`s_${k}`].value as THREE.Color).lerpColors(a, b, dawn);
      }
      for (let i = 0; i < SCALAR_KEYS.length; i++) {
        const k = SCALAR_KEYS[i];
        uniforms[`s_${k}`].value = lerp(
          lerp(s.scalars[i], sd.scalars[i], dark),
          lerp(d.scalars[i], dd.scalars[i], dark),
          dawn
        );
      }
      va.lerpVectors(s.dir, sd.dir, dark);
      vb.lerpVectors(d.dir, dd.dir, dark);
      state.sunDir.lerpVectors(va, vb, dawn).normalize();
      state.haze
        .copy(uniforms.s_horizon.value as THREE.Color)
        .lerp(uniforms.s_mid.value as THREE.Color, 0.35);
    },
  };
  state.apply(0, 0);
  return state;
}

const ATMOSPHERE_GLSL = /* glsl */ `
  uniform vec3 uSunDir;
  uniform sampler2D uCloudTex;
  uniform vec3 s_zenith;
  uniform vec3 s_mid;
  uniform vec3 s_horizon;
  uniform vec3 s_sun;
  uniform vec3 s_cloudLit;
  uniform vec3 s_cloudShade;
  uniform vec3 s_deep;
  uniform vec3 s_scatter;
  uniform float s_glow;
  uniform float s_disc;
  uniform float s_discSize;
  uniform float s_cover;
  uniform float s_stars;
  uniform float s_moon;
  uniform float s_eclipse;

  // Clear-sky gradient plus forward scattering around the sun.
  vec3 skyBase(vec3 d) {
    float up = max(d.y, 0.0);
    vec3 c = mix(s_horizon, s_mid, 1.0 - exp(-up * 6.5));
    c = mix(c, s_zenith, smoothstep(0.08, 0.85, up));
    float s = max(dot(d, uSunDir), 0.0);
    c += s_sun * s_glow * (pow(s, 5.0) * 0.14 + pow(s, 32.0) * 0.32);
    return c;
  }
`;

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFlash;
  uniform float uHeat;
  varying vec3 vDir;
  ${ATMOSPHERE_GLSL}

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float highCloud(vec2 uv) {
    vec4 a = texture2D(uCloudTex, uv);
    vec4 b = texture2D(uCloudTex, uv * 3.1 + 0.37);
    return a.r * 0.58 + a.g * 0.26 + b.b * 0.16;
  }
  float bankCloud(vec2 uv) {
    vec4 a = texture2D(uCloudTex, uv);
    vec4 b = texture2D(uCloudTex, uv * vec2(3.0, 2.0) + 0.61);
    return a.r * 0.5 + a.a * 0.3 + b.g * 0.2;
  }

  void main() {
    vec3 d = normalize(vDir);
    float up = d.y;
    vec3 col = skyBase(d);
    float s = max(dot(d, uSunDir), 0.0);

    // Stars
    if (s_stars > 0.01 && up > 0.05) {
      vec2 g = d.xz / (up + 0.35) * 46.0;
      vec2 id = floor(g);
      float r = hash21(id);
      vec2 off = fract(g) - 0.5 - (vec2(hash21(id + 7.1), hash21(id + 3.7)) - 0.5) * 0.6;
      float star = step(0.965, r) * smoothstep(0.11, 0.0, length(off));
      col += vec3(0.85, 0.9, 1.0) * star * s_stars * smoothstep(0.05, 0.4, up)
        * (0.7 + 0.3 * sin(uTime * 2.0 + r * 90.0)) * 1.6;
    }

    // Sun, eclipse or full moon
    float edge = (1.0 - s_discSize) * 0.06 + 0.00006;
    float disc = smoothstep(s_discSize - edge, s_discSize + edge, s);
    if (disc > 0.0 && s_disc > 0.01) {
      vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), uSunDir));
      vec3 top = cross(uSunDir, right);
      vec2 q = vec2(dot(d, right), dot(d, top)) / sqrt(max(1.0 - s_discSize * s_discSize, 1e-5));
      vec4 m = texture2D(uCloudTex, q * 0.22 + 0.3);
      float limb = sqrt(max(1.0 - dot(q, q), 0.0));
      float maria = smoothstep(0.46, 0.62, m.r) * 0.42 + (m.b - 0.5) * 0.3;
      vec3 moonCol = s_sun * (1.0 - maria) * (0.55 + 0.45 * limb);
      vec3 body = mix(s_sun, moonCol, s_moon) * s_disc;
      float core = smoothstep(0.94, 0.86, length(q)) * s_eclipse;
      body = mix(body, vec3(0.004, 0.002, 0.012), core);
      col = mix(col, body, disc);
    }

    // High drifting cloud, lit from the sun side
    float t = uTime * 0.0035;
    if (up > 0.01) {
      vec2 uv = d.xz / (up + 0.16) * 0.115 + vec2(t, t * 0.4);
      vec2 toSun = normalize(uSunDir.xz + 1e-4) * 0.022;
      float n = highCloud(uv);
      float lit = clamp(0.5 + (n - highCloud(uv + toSun)) * 5.0, 0.0, 1.0);
      float th = 0.74 - s_cover * 0.42;
      float dens = smoothstep(th, th + 0.2, n);
      vec3 cc = mix(s_cloudShade, s_cloudLit, lit * (1.0 - dens * 0.35));
      cc += s_sun * s_glow * pow(s, 10.0) * (1.0 - dens) * 0.9;
      cc += vec3(0.7, 0.82, 1.0) * uFlash * dens * 1.6;
      col = mix(col, cc, dens * smoothstep(0.03, 0.24, up) * 0.92);
    }

    // Towering cumulus bank along the horizon
    float ang = atan(d.x, -d.z) / 6.2831853;
    vec2 bv = vec2(ang * 3.0 + t * 0.6, up * 1.15 + 0.13);
    float bn = bankCloud(bv);
    float top2 = 0.10 + texture2D(uCloudTex, vec2(ang * 4.0 + 0.2, 0.42)).r * 0.34 * (0.5 + s_cover);
    float shape = bn + (top2 - up) * 2.3 - 0.5;
    float bd = smoothstep(0.0, 0.1, shape) * smoothstep(-0.02, 0.03, up);
    if (bd > 0.0) {
      // Eased across the sun's own bearing, or the bank splits in two there
      float side = clamp((uSunDir.x * d.z - uSunDir.z * d.x) * 6.0, -1.0, 1.0);
      float bl = clamp(0.45 + (bn - bankCloud(bv + vec2(0.012 * side, 0.03))) * 4.5 + up * 0.7, 0.0, 1.0);
      vec3 bc = mix(s_cloudShade, s_cloudLit, bl);
      bc += s_sun * s_glow * pow(s, 8.0) * smoothstep(0.3, 0.0, shape) * 1.1;
      bc += vec3(0.7, 0.82, 1.0) * uFlash * 0.9;
      bc = mix(bc, s_horizon, exp(-max(up, 0.0) * 13.0) * 0.8);
      col = mix(col, bc, bd * 0.94);
    }

    // Below the waterline: only seen by the environment bake
    col = mix(col, s_deep * 1.6 + s_scatter * 0.12, smoothstep(-0.015, -0.2, up));

    col = mix(col, col * vec3(1.3, 0.5, 0.55) + vec3(0.12, 0.004, 0.012), uHeat * 0.6);
    col += mix(vec3(0.5, 0.65, 0.9), s_sun, 0.3) * uFlash * 0.12;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface SkyDome {
  mesh: THREE.Mesh;
  state: AtmosphereState;
  uniforms: {
    uTime: { value: number };
    uFlash: { value: number };
    uHeat: { value: number };
  };
}

export function createSkyDome(
  tracker: RenderTracker,
  state: AtmosphereState,
  radius = 72
): SkyDome {
  const uniforms = {
    uTime: { value: 0 },
    uFlash: { value: 0 },
    uHeat: { value: 0 },
  };
  const tier = getDetailTier();
  const widthSegs = tier === "high" ? 40 : tier === "medium" ? 32 : 24;
  const heightSegs = tier === "high" ? 24 : tier === "medium" ? 18 : 14;
  const mesh = new THREE.Mesh(
    tracker.trackGeo(new THREE.SphereGeometry(radius, widthSegs, heightSegs)),
    tracker.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        uniforms: { ...state.uniforms, ...uniforms },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    )
  );
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, state, uniforms };
}

/* ============================================================================
   OCEAN
   ============================================================================ */

export interface OceanSample {
  y: number;
  /** Rotation around X. */
  pitch: number;
  /** Rotation around Z. */
  roll: number;
  /** Rhythmic fore/aft wave push. */
  surgeZ: number;
}

/** CPU mirror of uSwell in OCEAN_VERT, right under the ship. */
export function sampleSwell(height: number, k: number, phase: number) {
  return {
    y: height * (Math.cos(phase) + 0.2 * Math.cos(2 * phase)),
    /** Rotation around X that lays her along the wave, bow up on the climb. */
    pitch: -Math.atan(height * k * (Math.sin(phase) + 0.4 * Math.sin(2 * phase))),
  };
}

/** CPU mirror of the swell in OCEAN_VERT, used to float ships and props. */
export function sampleOceanWave(
  x: number,
  z: number,
  t: number,
  amp: number
): OceanSample {
  const a1 = x * 0.19 + z * 0.08 + t * 1.65;
  const a2 = z * 0.22 - x * 0.09 - t * 1.32;
  const a3 = (x - z) * 0.27 + t * 2.15;
  const y =
    (Math.sin(a1) * 0.58 + Math.cos(a2) * 0.46 + Math.sin(a3) * 0.24) * amp;
  const dydx =
    (Math.cos(a1) * 0.1102 + Math.sin(a2) * 0.0414 + Math.cos(a3) * 0.0648) *
    amp;
  const dydz =
    (Math.cos(a1) * 0.0464 - Math.sin(a2) * 0.1012 - Math.cos(a3) * 0.0648) *
    amp;
  return {
    y,
    pitch: THREE.MathUtils.clamp(dydz * 0.62, -0.14, 0.14),
    roll: THREE.MathUtils.clamp(-dydx * 0.68, -0.16, 0.16),
    surgeZ: Math.sin(t * 1.35) * 0.22 * amp,
  };
}

const OCEAN_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uAmp;
  uniform float uVortex;
  uniform float uTravel;
  uniform vec3 uSwell; // height, waves per unit, phase
  varying vec3 vWorldPos;
  varying float vWaveH;
  varying vec2 vSlope;
  varying float vRadial;
  varying float vCrest;

  void main() {
    vec3 p = position;
    float r = length(p.xz);
    vRadial = r;

    // Knock-Up Stream swirl; guard atan(0,0) on the centre vertex.
    float swirl = uVortex * exp(-r * 0.055) * 2.4;
    float ang = r > 0.001 ? (atan(p.z, p.x) + swirl - uTime * uVortex * 0.45) : 0.0;
    vec2 sp = mix(p.xz, vec2(cos(ang), sin(ang)) * r, uVortex * 0.42);
    sp.y -= uTravel;

    float a1 = sp.x * 0.19 + sp.y * 0.08 + uTime * 1.65;
    float a2 = sp.y * 0.22 - sp.x * 0.09 - uTime * 1.32;
    float a3 = (sp.x - sp.y) * 0.27 + uTime * 2.15;
    float h = (sin(a1) * 0.58 + cos(a2) * 0.46 + sin(a3) * 0.24) * uAmp;
    float funnel = uVortex * (-1.35 * exp(-r * 0.24) + 0.55 * exp(-pow((r - 5.2) * 0.22, 2.0)));
    p.y += h + funnel;

    vSlope = vec2(
      cos(a1) * 0.1102 + sin(a2) * 0.0414 + cos(a3) * 0.0648,
      cos(a1) * 0.0464 - sin(a2) * 0.1012 - cos(a3) * 0.0648
    ) * uAmp;
    vWaveH = h / max(0.25, uAmp);

    // Rollers coming at the bow, lying down before they reach the horizon
    float roll = uSwell.z - p.z * uSwell.y;
    float rise = uSwell.x * smoothstep(34.0, 12.0, -p.z);
    p.y += rise * (cos(roll) + 0.2 * cos(2.0 * roll));
    vSlope.y += rise * uSwell.y * (sin(roll) + 0.4 * sin(2.0 * roll));
    vCrest = uSwell.x > 0.0 ? smoothstep(0.55, 1.0, cos(roll)) * rise / uSwell.x : 0.0;

    vec4 wp = modelMatrix * vec4(p, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const OCEAN_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFlash;
  uniform float uWakeRadius;
  uniform float uVortex;
  uniform float uFogDensity;
  uniform float uTravel;
  uniform sampler2D uWaterTex;
  uniform vec4 uShip; // half length, half beam, heading, strength
  varying vec3 vWorldPos;
  varying float vWaveH;
  varying vec2 vSlope;
  varying float vRadial;
  varying float vCrest;
  ${ATMOSPHERE_GLSL}

  void main() {
    vec3 toCam = cameraPosition - vWorldPos;
    float dist = length(toCam);
    vec3 V = toCam / dist;
    vec2 p = vWorldPos.xz;

    // Ripples at three scales, faded with distance to avoid shimmer
    vec2 tp = p - vec2(0.0, uTravel);
    vec4 w1 = texture2D(uWaterTex, tp * 0.055 + vec2(uTime * 0.018, uTime * 0.011));
    vec4 w2 = texture2D(uWaterTex, tp.yx * 0.13 + vec2(-uTime * 0.026, uTime * 0.02));
    vec4 w3 = texture2D(uWaterTex, tp * 0.37 + vec2(uTime * 0.05, -uTime * 0.041));
    float near = 1.0 / (1.0 + dist * 0.05);
    vec2 slope = vSlope * 1.5
      + (w1.rg - 0.5) * 0.62 * (0.4 + near * 0.6)
      + (w2.gr - 0.5) * 0.46 * (0.35 + near * 0.65)
      + (w3.rg - 0.5) * 0.36 * near;
    vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));

    float nv = max(dot(N, V), 0.02);
    float fres = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
    vec3 R = reflect(-V, N);
    R.y = abs(R.y) + 0.02;
    R = normalize(R);
    vec3 refl = skyBase(R);

    // Sun glitter
    float rs = max(dot(R, uSunDir), 0.0);
    float glint = pow(rs, 420.0) * 9.0 + pow(rs, 70.0) * 0.55;
    vec3 sunSpec = s_sun * glint * s_glow * (0.35 + min(s_disc, 7.0) * 0.16);

    // Light bleeding through thin crests that face the sun
    float crest = clamp(vWaveH * 0.42 + 0.5, 0.0, 1.0);
    float back = pow(max(dot(-V, normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0), 2.0);
    float sss = smoothstep(0.3, 1.0, crest + (w1.b - 0.5) * 0.4) * (0.35 + back * 0.65);
    vec3 body = s_deep + s_scatter * (0.12 + sss * 0.62);
    vec3 col = mix(body, refl, fres) + sunSpec;

    // Foam: whitecaps, hull ring, ship wake, vortex spiral
    float grit = w2.a * 0.55 + w3.a * 0.45;
    float web = smoothstep(0.5, 0.86, w3.b * 0.55 + w2.b * 0.45);
    float caps = smoothstep(0.82, 1.04, crest + vCrest * 0.42 + (grit - 0.5) * 0.7);

    float ringWave = sin(vRadial * 2.6 - uTime * 4.4) * 0.5 + 0.5;
    float ring = uWakeRadius > 0.0
      ? smoothstep(1.9, 0.0, abs(vRadial - uWakeRadius)) * smoothstep(0.38, 0.8, ringWave * 0.45 + grit * 0.7)
      : 0.0;

    float wake = 0.0;
    if (uShip.w > 0.0) {
      float ca = cos(uShip.z);
      float sa = sin(uShip.z);
      vec2 q = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
      float hull = length(vec2(q.x / uShip.x, q.y / uShip.y));
      float skirt = smoothstep(1.34, 0.98, hull);
      float aft = max(-q.x - uShip.x * 0.55, 0.0);
      float arm = abs(abs(q.y) - (uShip.y * 0.8 + aft * 0.3));
      float vee = smoothstep(0.9 + aft * 0.05, 0.0, arm) * smoothstep(20.0, 2.0, aft) * step(0.001, aft);
      float churn = smoothstep(uShip.y * 1.0, 0.0, abs(q.y)) * smoothstep(15.0, 0.0, aft) * step(0.001, aft);
      wake = clamp(skirt * 1.1 + vee * 0.75 + churn * 0.85, 0.0, 1.2) * uShip.w * smoothstep(0.3, 0.68, grit);
    }

    float ang = vRadial > 0.001 ? atan(p.y, p.x) : 0.0;
    float spiral = sin(ang * 6.0 + vRadial * 1.15 - uTime * 3.8);
    float vortex = uVortex * smoothstep(15.0, 2.2, vRadial) * smoothstep(0.5, 0.95, spiral * 0.42 + grit * 0.85);

    float foam = clamp(caps * 0.75 + ring + wake + vortex * 0.85, 0.0, 1.0);
    foam *= mix(web, 1.0, foam * 0.75);
    vec3 foamLight = mix(s_mid, s_horizon, 0.5) * 0.62 + s_sun * 0.3 * min(s_glow, 1.0);
    col = mix(col, foamLight, foam * 0.9);

    col += vec3(0.6, 0.75, 1.0) * uFlash * (0.08 + fres * 0.6);

    // Dissolve into the exact sky colour at the horizon
    vec3 far = skyBase(normalize(vec3(-V.x, 0.012, -V.z)));
    float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
    fogF = max(fogF, smoothstep(34.0, 57.0, vRadial));
    col = mix(col, far, clamp(fogF, 0.0, 1.0));

    gl_FragColor = vec4(min(col, vec3(1.7)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface OceanUniforms {
  uTime: { value: number };
  uAmp: { value: number };
  uDawn: { value: number };
  uDark: { value: number };
  uFlash: { value: number };
  uWakeRadius: { value: number };
  uVortex: { value: number };
  uFogColor: { value: THREE.Color };
  uFogDensity: { value: number };
  uShip: { value: THREE.Vector4 };
  /** How far the ship has sailed toward -Z. The water slides past while the mesh stays put. */
  uTravel: { value: number };
  /** Big rollers running toward +Z: height, waves per unit (radians), phase. */
  uSwell: { value: THREE.Vector3 };
}

export interface OceanRig {
  mesh: THREE.Mesh;
  uniforms: OceanUniforms;
}

export function createOcean(
  tracker: RenderTracker,
  opts: {
    y?: number;
    wakeRadius?: number;
    vortex?: number;
    set?: SkySet;
    sun?: [number, number, number];
    segments?: number;
  } = {}
): OceanRig {
  const tier = getDetailTier();
  const requested = opts.segments ?? 80;
  const segments =
    tier === "high"
      ? requested
      : tier === "medium"
        ? Math.max(32, Math.round(requested * 0.67))
        : Math.max(28, Math.round(requested * 0.42));
  const geo = tracker.trackGeo(
    new THREE.PlaneGeometry(118, 118, segments, segments)
  );
  geo.rotateX(-Math.PI / 2);

  // Owns its palette, driven by uDawn/uDark, so stages only set those two.
  const state = createAtmosphereState(tracker, opts.set, opts.sun);
  const uniforms: OceanUniforms = {
    uTime: { value: 0 },
    uAmp: { value: 0.75 },
    uDawn: { value: 0 },
    uDark: { value: 0 },
    uFlash: { value: 0 },
    uWakeRadius: { value: opts.wakeRadius ?? 6.9 },
    uVortex: { value: opts.vortex ?? 0 },
    uFogColor: { value: new THREE.Color(0x162448) },
    uFogDensity: { value: 0.021 },
    uShip: { value: new THREE.Vector4(1, 1, 0, 0) },
    uTravel: { value: 0 },
    uSwell: { value: new THREE.Vector3() },
  };
  const mesh = new THREE.Mesh(
    geo,
    tracker.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: OCEAN_VERT,
        fragmentShader: OCEAN_FRAG,
        uniforms: {
          ...state.uniforms,
          ...uniforms,
          uWaterTex: { value: getWaterTexture(tracker) },
        },
      })
    )
  );
  mesh.position.y = opts.y ?? -1.55;
  mesh.frustumCulled = false;
  mesh.onBeforeRender = () =>
    state.apply(uniforms.uDawn.value, uniforms.uDark.value);
  return { mesh, uniforms };
}
