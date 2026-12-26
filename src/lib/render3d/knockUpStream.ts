import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import { getWaterTexture } from "./noiseTextures";
import type { RenderTracker } from "./tracker";

/* ============================================================================
   KNOCK-UP STREAM
   The sea thrown skyward: a wide skirt where it tears loose, a narrow waist
   and a crown that opens into the clouds. Spray is animated on the GPU, so it
   costs one draw call however much of it there is.
   ============================================================================ */

const FOOT = -1.8;
const CROWN = 16;

/** Radius at height t (0 foot, 1 crown). Mirrored by `streamRadius` in GLSL below. */
const radiusAt = (t: number) =>
  1.78 + 3 * Math.pow(Math.max(0, 1 - t * 4.2), 2.2) + 3.4 * Math.pow(t, 2.4);

const RADIUS_GLSL = /* glsl */ `
  float streamRadius(float t) {
    return 1.78 + 3.0 * pow(max(0.0, 1.0 - t * 4.2), 2.2) + 3.4 * pow(max(t, 0.0), 2.4);
  }
`;

const COLUMN_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSurge;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec3 p = position;
    float ang = uv.x * 6.2831853;
    float wave = sin(uv.y * 26.0 - uTime * 5.2 + ang * 3.0) * 0.07
      + cos(uv.y * 15.0 - uTime * 3.6 - ang * 2.0) * 0.06;
    // A surge travels up the column as a bulge
    float bulge = uSurge * exp(-pow((uv.y - (1.0 - uSurge) * 0.9) * 7.0, 2.0)) * 0.9;
    p.xz *= 1.0 + (wave + bulge) / max(length(p.xz), 0.4);
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const COLUMN_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uDark;
  uniform float uSurge;
  uniform float uInner;
  uniform sampler2D uWaterTex;
  uniform vec3 uSky;
  uniform vec3 uSunDir;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  void main() {
    float climb = vUv.y * 2.1;
    float twist = vUv.y * 1.2 * mix(1.0, -0.6, uInner);
    float rush = uTime * (1.0 + uInner * 0.5);
    vec4 wa = texture2D(uWaterTex, vec2(vUv.x * 5.0 + twist, climb * 0.62 - rush * 0.3));
    vec4 wb = texture2D(uWaterTex, vec2(vUv.x * 9.0 + twist * 2.0, climb * 0.95 - rush * 0.52));
    vec4 wc = texture2D(uWaterTex, vec2(vUv.x * 3.0 - twist, climb * 0.3 - rush * 0.18));

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vNormalW);
    N *= sign(dot(N, V) + 1e-4);
    float edge = 1.0 - max(dot(N, V), 0.0);
    vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N) + 1e-4);
    vec2 slope = (wa.rg - 0.5) * 1.5 + (wb.rg - 0.5) * 1.1;
    vec3 M = normalize(N + T * slope.x + vec3(0.0, 1.0, 0.0) * slope.y);

    vec3 deep = mix(vec3(0.0, 0.2, 0.4), vec3(0.03, 0.05, 0.25), uDark);
    vec3 lit = mix(vec3(0.06, 0.52, 0.7), vec3(0.16, 0.26, 0.82), uDark);
    vec3 white = mix(vec3(0.8, 0.93, 0.97), vec3(0.42, 0.48, 0.95), uDark);

    float foot = smoothstep(0.24, 0.06, vUv.y);
    float crown = smoothstep(0.45, 0.95, vUv.y);
    float ribbons = smoothstep(0.54, 0.84, wa.b * 0.45 + wb.b * 0.35 + wc.b * 0.2);
    float foam = clamp(
      ribbons * (0.62 + foot * 0.5 + crown * 0.5 + uSurge * 0.4)
      + (foot * 0.75 + crown * 0.55) * smoothstep(0.36, 0.62, wb.a * 0.6 + wa.a * 0.4),
      0.0, 1.0);

    float glint = pow(max(dot(M, normalize(uSunDir + V)), 0.0), 60.0);
    vec3 col = mix(deep, lit, clamp(wa.b * 0.9 + edge * 0.35, 0.0, 1.0));
    col = mix(col, uSky, pow(edge, 3.0) * 0.55);
    col = mix(col, white, foam);
    col += uSky * glint * 0.7;
    // Light from inside the column at night, so it still reads against the dark
    col += vec3(0.1, 0.16, 0.55) * uDark * (1.0 - edge) * 0.5;

    float body = mix(0.52, 0.8, uInner);
    float alpha = clamp(body + edge * 0.3 + foam * 0.5, 0.0, 0.97);
    alpha *= smoothstep(1.0, 0.62, vUv.y) * smoothstep(-0.35, 1.0, vWorldPos.y);
    // Torn silhouette instead of a clean glass edge
    alpha *= 1.0 - smoothstep(0.78, 1.0, edge + (wb.a - 0.5) * 0.35) * 0.9;
    gl_FragColor = vec4(min(col, vec3(1.0)), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const SPRAY_VERT = /* glsl */ `
  attribute vec4 aSeed; // angle, phase, spread, kind (0 climbing, 1 splash, 2 mist)
  uniform float uTime;
  uniform float uSurge;
  uniform float uPixels;
  varying float vAlpha;
  varying float vSoft;
  ${RADIUS_GLSL}
  void main() {
    float speed = mix(0.16, 0.3, aSeed.z);
    float life = fract(aSeed.y + uTime * speed);
    float ang = aSeed.x;
    vec3 p;
    float size;
    if (aSeed.w < 0.5) {
      float t = 0.08 + life * 0.8;
      float r = streamRadius(t) + 0.1 + aSeed.z * 0.75;
      ang += uTime * 0.7 + life * 3.0;
      p = vec3(cos(ang) * r, mix(${FOOT.toFixed(1)}, ${CROWN.toFixed(1)}, t), sin(ang) * r);
      size = 0.025 + aSeed.z * aSeed.z * 0.05;
      vAlpha = 0.85 * smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.6, life);
      vSoft = 0.0;
    } else if (aSeed.w < 1.5) {
      float r = 2.6 + life * (1.6 + aSeed.z * 2.6);
      float h = (1.1 + aSeed.z * 2.1) * (1.0 + uSurge * 1.3);
      ang += life * 0.5;
      p = vec3(cos(ang) * r, h * 4.0 * life * (1.0 - life) - 0.1, sin(ang) * r);
      size = 0.022 + aSeed.z * aSeed.z * 0.05;
      vAlpha = 0.9 * smoothstep(1.0, 0.7, life);
      vSoft = 0.0;
    } else {
      float r = 2.5 + aSeed.z * 1.7 + life * 0.9;
      ang += uTime * 0.12;
      p = vec3(cos(ang) * r, 0.15 + life * 1.5, sin(ang) * r);
      size = 1.7 + life * 1.9;
      vAlpha = (0.3 + uSurge * 0.14) * smoothstep(0.0, 0.3, life) * smoothstep(1.0, 0.4, life);
      vSoft = 1.0;
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = min(size * uPixels / -mv.z, 512.0);
  }
`;

const SPRAY_FRAG = /* glsl */ `
  uniform float uDark;
  varying float vAlpha;
  varying float vSoft;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = mix(smoothstep(1.0, 0.35, d), pow(max(1.0 - d, 0.0), 1.6), vSoft) * vAlpha;
    gl_FragColor = vec4(mix(vec3(0.92, 0.98, 1.0), vec3(0.5, 0.56, 0.98), uDark), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface KnockUpStream {
  group: THREE.Group;
  /** Fits the stream to the screen without changing the sea around it. */
  setWidth: (scale: number) => void;
  /** `pixels` is the canvas height in device pixels over 2 tan(fov / 2). */
  setPixels: (pixels: number) => void;
  /** `surge` runs from 1 to 0 as a burst climbs the column. */
  update: (time: number, dark: number, surge: number, sky: THREE.Color, sun: THREE.Vector3) => void;
}

export function createKnockUpStream(tracker: RenderTracker): KnockUpStream {
  const group = new THREE.Group();
  const shared = {
    uTime: { value: 0 },
    uDark: { value: 0 },
    uSurge: { value: 0 },
    uSky: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 0.3, -1) },
    uWaterTex: { value: getWaterTexture(tracker) },
    uPixels: { value: 1000 },
  };

  const tier = getDetailTier();
  const rings = tier === "high" ? 48 : tier === "medium" ? 36 : 24;
  const radial = tier === "high" ? 64 : tier === "medium" ? 44 : 32;
  const profile = Array.from({ length: rings + 1 }, (_, i) => {
    // More rings near the foot, where the curve is tight
    const t = Math.pow(i / rings, 1.4);
    return new THREE.Vector2(radiusAt(t), THREE.MathUtils.lerp(FOOT, CROWN, t));
  });
  const geo = tracker.trackGeo(new THREE.LatheGeometry(profile, radial));
  // Lathe spaces v by point; the shader wants it by height
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setY(i, (pos.getY(i) - FOOT) / (CROWN - FOOT));

  [1, 0].forEach((inner) => {
    const mesh = new THREE.Mesh(
      geo,
      tracker.trackMat(
        new THREE.ShaderMaterial({
          vertexShader: COLUMN_VERT,
          fragmentShader: COLUMN_FRAG,
          uniforms: { ...shared, uInner: { value: inner } },
          transparent: true,
          depthWrite: false,
          side: inner ? THREE.BackSide : THREE.FrontSide,
        })
      )
    );
    mesh.renderOrder = inner ? 1 : 2;
    group.add(mesh);
  });

  const kinds =
    tier === "high"
      ? [420, 460, 46]
      : tier === "medium"
        ? [260, 280, 30]
        : [140, 160, 18];
  const total = kinds.reduce((a, b) => a + b, 0);
  const seeds = new Float32Array(total * 4);
  let i = 0;
  kinds.forEach((count, kind) => {
    for (let k = 0; k < count; k++, i++) {
      seeds.set([Math.random() * Math.PI * 2, Math.random(), Math.random(), kind], i * 4);
    }
  });
  const sprayGeo = tracker.trackGeo(new THREE.BufferGeometry());
  sprayGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(total * 3), 3));
  sprayGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
  const spray = new THREE.Points(
    sprayGeo,
    tracker.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SPRAY_VERT,
        fragmentShader: SPRAY_FRAG,
        uniforms: shared,
        transparent: true,
        depthWrite: false,
      })
    )
  );
  spray.frustumCulled = false;
  spray.renderOrder = 3;
  group.add(spray);

  return {
    group,
    setWidth: (scale) => group.scale.set(scale, 1, scale),
    setPixels: (pixels) => {
      shared.uPixels.value = pixels;
    },
    update: (time, dark, surge, sky, sun) => {
      shared.uTime.value = time;
      shared.uDark.value = dark;
      shared.uSurge.value = surge;
      shared.uSky.value.copy(sky);
      shared.uSunDir.value.copy(sun);
    },
  };
}
