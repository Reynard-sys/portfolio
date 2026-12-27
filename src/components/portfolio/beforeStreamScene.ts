import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getCanvasDpr, getDetailTier } from "@/lib/perfProfile";
import {
  createAtmosphereState,
  createOcean,
  createSkyDome,
} from "@/lib/render3d/atmosphere";
import { createKnockUpStream } from "@/lib/render3d/knockUpStream";
import { getWaterTexture } from "@/lib/render3d/noiseTextures";
import { createCinematicPipeline } from "@/lib/render3d/pipeline";
import { createSurface } from "@/lib/render3d/surfaces";
import {
  ResourceTracker,
  createCelBarrelLidTexture,
  createCelBarrelSideTexture,
  supportsWebGL,
} from "./nakama-mockups/goingMerry3DKit";
import {
  CAMERA_Z,
  EYE,
  FRONT,
  horizonY,
  layoutHelix,
  type HelixView,
} from "./commentHelix";

const { clamp, lerp } = THREE.MathUtils;

export const ERUPTION_DURATION_S = 1.8;

const NOTE_COUNT = 14;
const BUBBLE_COUNT = 28;
const INHALE_END = 0.25; // ~0.45s of 1.8s: whirlpool tightens & dips
const BURST_END = 0.78; // ~1.40s of 1.8s: pillar reaches full height

export interface BeforeStreamFrame {
  dt: number;
  time: number;
  still: boolean;
  dark: boolean;
  /** 0 = calm before stream, 0..1 = eruption timeline, 1 = full Knock-Up Stream. */
  erupt: number;
  erupting: boolean;
}

export interface BeforeStreamScene {
  resize: (width: number, height: number) => void;
  /** Draws one frame. Returns false while shaders are still compiling. */
  draw: (frame: BeforeStreamFrame) => boolean;
  dispose: () => void;
}

interface WaveOut {
  y: number;
  pitch: number;
  roll: number;
}

/** Zero-allocation CPU mirror of `sampleOceanWave` in atmosphere.ts. */
function sampleOceanWaveInto(x: number, z: number, t: number, amp: number, out: WaveOut) {
  const a1 = x * 0.19 + z * 0.08 + t * 1.65;
  const a2 = z * 0.22 - x * 0.09 - t * 1.32;
  const a3 = (x - z) * 0.27 + t * 2.15;
  out.y = (Math.sin(a1) * 0.58 + Math.cos(a2) * 0.46 + Math.sin(a3) * 0.24) * amp;
  const dydx =
    (Math.cos(a1) * 0.1102 + Math.sin(a2) * 0.0414 + Math.cos(a3) * 0.0648) * amp;
  const dydz =
    (Math.cos(a1) * 0.0464 - Math.sin(a2) * 0.1012 - Math.cos(a3) * 0.0648) * amp;
  out.pitch = clamp(dydz * 0.62, -0.14, 0.14);
  out.roll = clamp(-dydx * 0.68, -0.16, 0.16);
}

/** Ocean funnel elevation matching `OCEAN_VERT` in atmosphere.ts. */
function funnelY(r: number, vortex: number): number {
  const rim = (r - 5.2) * 0.22;
  return vortex * (-1.35 * Math.exp(-r * 0.24) + 0.55 * Math.exp(-rim * rim));
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Computes the exact HelixView that CommentsSection uses for a given stage box,
 * so the final erupted pillar matches CommentStream's position and scale.
 */
function expectedStreamView(width: number, height: number): HelixView {
  const desktop = width >= 1024;
  const landscapePhone = width >= 576 && width < 1024 && height <= 500;
  const maxContent = Math.min(width, 1360);
  const contentLeft = (width - maxContent) / 2;

  if (landscapePhone) {
    const padX = width >= 640 ? 24 : 16;
    const innerW = maxContent - padX * 2;
    const leftCol = innerW * 0.4 + 16;
    return layoutHelix(width, height, {
      left: contentLeft + padX + leftCol,
      top: 14,
      width: Math.max(200, innerW - leftCol),
      height: Math.max(210, height - 30),
    });
  }

  const padX = desktop ? 32 : width >= 640 ? 24 : 16;
  const topPad = desktop ? 34 : 24;
  const titleH = desktop ? 104 : width >= 640 ? 110 : 108;
  const bottomBlock = desktop ? 86 : 126;
  const frameTop = topPad + titleH + 18;
  const frameHeight = Math.max(210, height - frameTop - bottomBlock - 20);

  return layoutHelix(width, height, {
    left: contentLeft + padX,
    top: frameTop,
    width: Math.max(240, maxContent - padX * 2),
    height: frameHeight,
  });
}

/* ============================================================================
   SHADERS: DEEP GLOW, WHIRLPOOL SPIRAL FOAM, RISING BUBBLES
   ============================================================================ */

const GLOW_VERT = /* glsl */ `
  varying vec2 vLocal;
  void main() {
    vLocal = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GLOW_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uDark;
  uniform float uBoost;
  uniform float uTighten;
  varying vec2 vLocal;
  void main() {
    float r = length(vLocal) / mix(4.6, 2.3, uTighten);
    if (r > 1.0) discard;
    float ang = atan(vLocal.y, vLocal.x);
    float core = exp(-r * r * 5.2);
    float halo = exp(-r * r * 1.9) * 0.52;
    float rays = 0.8 + 0.2 * sin(ang * 4.0 + r * 5.2 - uTime * (1.1 + uTighten * 3.2));
    float pulse = 0.84 + 0.16 * sin(uTime * 1.45);

    vec3 dayCore = vec3(0.24, 0.88, 0.94);
    vec3 dayOuter = vec3(0.04, 0.42, 0.56);
    vec3 nightCore = vec3(0.42, 0.62, 1.0);
    vec3 nightOuter = vec3(0.26, 0.14, 0.64);

    vec3 cCore = mix(dayCore, nightCore, uDark);
    vec3 cOuter = mix(dayOuter, nightOuter, uDark);
    vec3 col = mix(cOuter, cCore, clamp(core * 1.35, 0.0, 1.0));
    col = mix(col, vec3(0.88, 0.97, 1.0), clamp((uBoost - 1.0) * 0.35, 0.0, 0.7));

    float baseStrength = mix(0.26, 0.42, uDark);
    float strength = (core + halo) * rays * pulse * baseStrength * uBoost;
    float edgeFade = smoothstep(1.0, 0.25, r);
    gl_FragColor = vec4(col * strength * edgeFade, strength * edgeFade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const SPIRAL_VERT = /* glsl */ `
  uniform float uVortex;
  uniform float uDip;
  varying vec2 vLocal;
  void main() {
    vec3 p = position;
    float r = length(p.xz);
    float rim = (r - 5.2) * 0.22;
    float funnel = uVortex * (-1.35 * exp(-r * 0.24) + 0.55 * exp(-rim * rim));
    p.y += funnel - uDip * exp(-r * 0.32) + 0.065;
    vLocal = p.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const SPIRAL_FRAG = /* glsl */ `
  uniform float uSpin;
  uniform float uDark;
  uniform float uTighten;
  uniform float uFade;
  uniform sampler2D uWaterTex;
  varying vec2 vLocal;
  void main() {
    float r = length(vLocal);
    float scaledR = r / mix(1.0, 0.62, uTighten);
    if (scaledR > 6.8 || uFade <= 0.001) discard;

    float ang = r > 0.001 ? atan(vLocal.y, vLocal.x) : 0.0;
    float twist = ang * 4.0 + log(scaledR + 0.55) * 6.4 - uSpin;
    float armA = sin(twist) * 0.5 + 0.5;
    float armB = sin(ang * 7.0 + scaledR * 1.45 - uSpin * 1.35) * 0.5 + 0.5;

    vec2 uv = vec2(ang * 0.48 - uSpin * 0.06, scaledR * 0.22 + uSpin * 0.045);
    vec4 n1 = texture2D(uWaterTex, uv);
    vec4 n2 = texture2D(uWaterTex, vLocal * 0.19 - vec2(uSpin * 0.04, -uSpin * 0.03));

    float band = smoothstep(0.62, 0.92, armA * 0.58 + armB * 0.22 + n1.b * 0.32);
    float wisps = smoothstep(0.48, 0.84, n2.a * 0.65 + n1.a * 0.35);
    float ringMask = smoothstep(0.55, 1.55, scaledR) * smoothstep(6.7, 2.2, scaledR);

    // Inner bright foam lip right around the whirlpool eye
    float eyeLip = exp(-pow((scaledR - 1.15) * 1.4, 2.0)) * smoothstep(0.32, 0.78, n2.b * 0.6 + armA * 0.5);

    float alpha = clamp((band * wisps * 0.72 + eyeLip * 0.42) * ringMask, 0.0, 0.85) * uFade;
    if (alpha < 0.01) discard;

    vec3 dayFoam = vec3(0.84, 0.96, 0.99);
    vec3 nightFoam = vec3(0.50, 0.58, 0.96);
    vec3 col = mix(dayFoam, nightFoam, uDark);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const BUBBLE_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BUBBLE_FRAG = /* glsl */ `
  uniform float uDark;
  uniform vec3 uSunDir;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vNormalW);
    float ndv = max(dot(N, V), 0.0);
    float rim = pow(1.0 - ndv, 2.1);
    vec3 H = normalize(uSunDir + V);
    float spec = pow(max(dot(N, H), 0.0), 42.0);

    vec3 base = mix(vec3(0.45, 0.90, 0.98), vec3(0.54, 0.68, 1.0), uDark);
    vec3 hi = mix(vec3(0.96, 0.99, 1.0), vec3(0.84, 0.88, 1.0), uDark);
    vec3 col = mix(base, hi, clamp(rim * 0.7 + spec, 0.0, 1.0));
    float alpha = clamp(0.18 + rim * 0.65 + spec * 0.8, 0.0, 0.92);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* ============================================================================
   PROCEDURAL TEXTURES & PROPS: OPEN BARREL, ROLLED NOTES, WOODEN SIGN
   ============================================================================ */

function createScrollTexture(tracker: ResourceTracker, low: boolean): THREE.CanvasTexture {
  const w = low ? 128 : 256;
  const h = low ? 128 : 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(w / 256, h / 256);

  // Warm blank parchment paper
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, "#efe4ca");
  grad.addColorStop(0.25, "#fcf6e8");
  grad.addColorStop(0.55, "#f7edd7");
  grad.addColorStop(0.85, "#fffaf0");
  grad.addColorStop(1, "#e7d8b9");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Paper overlap seam line
  ctx.fillStyle = "rgba(72, 46, 22, 0.24)";
  ctx.fillRect(118, 0, 5, 256);
  ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
  ctx.fillRect(123, 0, 3, 256);

  // Subtle top & bottom deckled parchment shade
  const topShade = ctx.createLinearGradient(0, 0, 0, 34);
  topShade.addColorStop(0, "rgba(86, 58, 28, 0.3)");
  topShade.addColorStop(1, "rgba(86, 58, 28, 0)");
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, 256, 34);

  const botShade = ctx.createLinearGradient(0, 222, 0, 256);
  botShade.addColorStop(0, "rgba(86, 58, 28, 0)");
  botShade.addColorStop(1, "rgba(86, 58, 28, 0.28)");
  ctx.fillStyle = botShade;
  ctx.fillRect(0, 222, 256, 34);

  // Hemp twine tie around the middle of each blank scroll
  ctx.fillStyle = "rgba(44, 24, 12, 0.26)";
  ctx.fillRect(0, 118, 256, 22);
  ctx.fillStyle = "#b87a42";
  ctx.fillRect(0, 121, 256, 14);
  ctx.fillStyle = "#d9a268";
  ctx.fillRect(0, 124, 256, 4);

  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = low ? 1 : 4;
  return tex;
}

function createSignTexture(tracker: ResourceTracker, low: boolean): THREE.CanvasTexture {
  const w = low ? 256 : 512;
  const h = low ? 128 : 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(w / 512, h / 256);

  // Weathered oak plank base
  const wood = ctx.createLinearGradient(0, 0, 0, 256);
  wood.addColorStop(0, "#b87a43");
  wood.addColorStop(0.45, "#a36532");
  wood.addColorStop(1, "#824c22");
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, 512, 256);

  // Horizontal grain streaks
  ctx.strokeStyle = "rgba(48, 22, 8, 0.24)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 11; i++) {
    const y = 18 + i * 22;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(150, y - 6, 340, y + 7, 512, y - 2);
    ctx.stroke();
  }

  // Carved border frame
  ctx.strokeStyle = "#3a1b0a";
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 476, 220);

  // Corner iron nail heads
  const nails: [number, number][] = [
    [40, 40],
    [472, 40],
    [40, 216],
    [472, 216],
  ];
  for (const [nx, ny] of nails) {
    ctx.fillStyle = "#241d2c";
    ctx.beginPath();
    ctx.arc(nx, ny, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7c809e";
    ctx.beginPath();
    ctx.arc(nx - 2, ny - 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Carved parchment scroll & wave icon (clean, language-agnostic)
  ctx.save();
  ctx.translate(256, 128);
  ctx.strokeStyle = "#2b1306";
  ctx.fillStyle = "#f7ecd4";
  ctx.lineWidth = 8;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Small scroll silhouette on the left
  ctx.beginPath();
  ctx.roundRect(-142, -46, 98, 72, 12);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-124, -22);
  ctx.lineTo(-64, -22);
  ctx.moveTo(-124, -2);
  ctx.lineTo(-76, -2);
  ctx.moveTo(-124, 16);
  ctx.lineTo(-92, 16);
  ctx.lineWidth = 6;
  ctx.stroke();

  // Rising stream wave lines on the right
  ctx.strokeStyle = "#f9edd4";
  ctx.lineWidth = 9;
  for (let k = 0; k < 3; k++) {
    const ox = 16 + k * 36;
    ctx.beginPath();
    ctx.moveTo(ox, 44);
    ctx.bezierCurveTo(ox - 16, 14, ox + 16, -16, ox, -46 + k * 6);
    ctx.stroke();
  }
  ctx.restore();

  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = low ? 1 : 4;
  return tex;
}

function createOpenBarrelWithSign(tracker: ResourceTracker, low: boolean): THREE.Group {
  const group = new THREE.Group();
  const H = 1.46;
  const segs = low ? 16 : 32;
  const radius = (t: number) => 0.52 + Math.sin(t * Math.PI) * 0.16;

  const side = createCelBarrelSideTexture(tracker);
  const lid = createCelBarrelLidTexture(tracker);
  const oak = createSurface(tracker, "wood", {
    map: side,
    bumpMap: side,
    bumpScale: 1.4,
    roughness: 0.52,
  });
  const oakInside = createSurface(tracker, "wood", {
    color: 0x3b2010,
    roughness: 0.85,
    side: THREE.BackSide,
  });
  const oakRim = createSurface(tracker, "wood", {
    color: 0x9b5c2d,
    roughness: 0.56,
  });
  const topWood = createSurface(tracker, "wood", {
    map: lid,
    bumpMap: lid,
    bumpScale: 1.2,
  });
  const iron = createSurface(tracker, "iron", { color: 0x2a2838 });
  const ropeMat = createSurface(tracker, "rope", { color: 0xb68b52 });

  // Outer staves
  const profileSteps = low ? 11 : 17;
  const profile = Array.from({ length: profileSteps }, (_, i) => {
    const t = i / (profileSteps - 1);
    return new THREE.Vector2(radius(t), (t - 0.5) * H);
  });
  group.add(new THREE.Mesh(tracker.trackGeo(new THREE.LatheGeometry(profile, segs)), oak));

  // Dark inner cavity wall + recessed interior floor so the barrel looks genuinely open
  const innerWall = tracker.trackGeo(new THREE.CylinderGeometry(0.49, 0.49, 0.65, segs, 1, true));
  const innerMesh = new THREE.Mesh(innerWall, oakInside);
  innerMesh.position.y = H / 2 - 0.34;
  group.add(innerMesh);

  // Top rim lip + recessed floor + bottom cap
  const rimTorus = tracker.trackGeo(new THREE.TorusGeometry(0.51, 0.042, low ? 6 : 8, segs));
  rimTorus.rotateX(Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimTorus, oakRim);
  rimMesh.position.y = H / 2 - 0.01;
  group.add(rimMesh);

  const capParts = [
    new THREE.CylinderGeometry(0.48, 0.48, 0.05, segs).translate(0, 0.14, 0),
    new THREE.CylinderGeometry(0.52, 0.52, 0.05, segs).translate(0, -(H / 2 - 0.04), 0),
  ];
  const mergedCaps = mergeGeometries(capParts);
  capParts.forEach((g) => g.dispose());
  if (mergedCaps) group.add(new THREE.Mesh(tracker.trackGeo(mergedCaps), topWood));

  // 4 forged iron hoops merged into 1 draw call
  const hoopParts = [0.14, 0.33, 0.67, 0.86].map((t) =>
    new THREE.TorusGeometry(radius(t) + 0.012, 0.03, low ? 6 : 8, low ? 20 : 36)
      .rotateX(Math.PI / 2)
      .translate(0, (t - 0.5) * H, 0)
  );
  const mergedHoops = mergeGeometries(hoopParts);
  hoopParts.forEach((g) => g.dispose());
  if (mergedHoops) group.add(new THREE.Mesh(tracker.trackGeo(mergedHoops), iron));

  // Small wooden sign lashed to the barrel rim
  const signGroup = new THREE.Group();
  signGroup.position.set(0.36, 0.52, 0.24);
  signGroup.rotation.set(0.06, 0.38, -0.09);

  const post = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.042, 0.052, 1.05, low ? 6 : 10)),
    oakRim
  );
  post.position.y = 0.26;
  signGroup.add(post);

  const lashing = new THREE.Mesh(
    tracker.trackGeo(new THREE.TorusGeometry(0.072, 0.022, 6, 12)),
    ropeMat
  );
  lashing.rotation.x = Math.PI / 2;
  lashing.position.y = 0.16;
  signGroup.add(lashing);

  const signTex = createSignTexture(tracker, low);
  const signFrontMat = createSurface(tracker, "wood", {
    map: signTex,
    roughness: 0.62,
    detailBump: 0.008,
  });
  const plankGeo = tracker.trackGeo(new THREE.BoxGeometry(0.96, 0.46, 0.068));
  const plankMats = [oakRim, oakRim, oakRim, oakRim, signFrontMat, signFrontMat];
  const plank = new THREE.Mesh(plankGeo, plankMats);
  plank.position.set(0.02, 0.64, 0.035);
  signGroup.add(plank);

  group.add(signGroup);
  return group;
}

/* ============================================================================
   SCENE MOUNT
   ============================================================================ */

export function mountBeforeStreamScene(
  host: HTMLElement,
  opts: {
    dark: boolean;
    wide: boolean;
    onLost: () => void;
    onRestored: () => void;
  }
): BeforeStreamScene | null {
  if (!supportsWebGL()) return null;
  const tier = getDetailTier();
  const low = tier === "low";
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !low,
      powerPreference: tier === "high" ? "high-performance" : "default",
    });
  } catch {
    return null;
  }
  renderer.setPixelRatio(getCanvasDpr());

  const canvas = renderer.domElement;
  Object.assign(canvas.style, { width: "100%", height: "100%", display: "block" });
  host.appendChild(canvas);

  const tracker = new ResourceTracker();
  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0xffffff, 0.011);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 200);
  camera.position.set(0, EYE, CAMERA_Z);

  const sun: [number, number, number] = opts.wide ? [0.27, 0.16, -1] : [0.1, 0.2, -1];
  const atmosphere = createAtmosphereState(tracker, "stream", sun);
  const sky = createSkyDome(tracker, atmosphere, 96);
  scene.add(sky.mesh);

  const sea = createOcean(tracker, {
    set: "stream",
    sun,
    y: 0,
    wakeRadius: 0,
    vortex: 0.62,
    segments: low ? 56 : tier === "medium" ? 80 : 110,
  });
  sea.uniforms.uAmp.value = 0.22;
  sea.uniforms.uDawn.value = 1;
  sea.uniforms.uFogDensity.value = 0.012;
  scene.add(sea.mesh);

  // Same lights as commentsSeaScene.ts so day (gear5) & night (blackbeard) match as one place
  const hemi = new THREE.HemisphereLight(0xffffff, 0x2f7f95, 1);
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-6, 14, 14);
  const rim = new THREE.DirectionalLight(0xffffff, 1.6);
  scene.add(hemi, key, rim);

  // Faint glow deep below the whirlpool
  const glowUniforms = {
    uTime: { value: 0 },
    uDark: { value: opts.dark ? 1 : 0 },
    uBoost: { value: 1 },
    uTighten: { value: 0 },
  };
  const glowGeo = tracker.trackGeo(new THREE.CircleGeometry(5.6, low ? 28 : 44));
  glowGeo.rotateX(-Math.PI / 2);
  const glowMesh = new THREE.Mesh(
    glowGeo,
    tracker.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: GLOW_VERT,
        fragmentShader: GLOW_FRAG,
        uniforms: glowUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    )
  );
  glowMesh.position.y = -0.18;
  glowMesh.renderOrder = 1;
  glowMesh.frustumCulled = false;
  scene.add(glowMesh);

  // Spiralling foam ribbons riding the whirlpool funnel
  const spiralUniforms = {
    uSpin: { value: 0 },
    uDark: { value: opts.dark ? 1 : 0 },
    uVortex: { value: 0.62 },
    uTighten: { value: 0 },
    uDip: { value: 0 },
    uFade: { value: 1 },
    uWaterTex: { value: getWaterTexture(tracker) },
  };
  const spiralSegs = low ? 20 : 34;
  const spiralGeo = tracker.trackGeo(new THREE.PlaneGeometry(14.4, 14.4, spiralSegs, spiralSegs));
  spiralGeo.rotateX(-Math.PI / 2);
  const spiralMesh = new THREE.Mesh(
    spiralGeo,
    tracker.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SPIRAL_VERT,
        fragmentShader: SPIRAL_FRAG,
        uniforms: spiralUniforms,
        transparent: true,
        depthWrite: false,
      })
    )
  );
  spiralMesh.renderOrder = 2;
  spiralMesh.frustumCulled = false;
  scene.add(spiralMesh);

  // Knock-Up Stream pillar (hidden while calm; bursts up through the barrel on eruption)
  const stream = createKnockUpStream(tracker);
  stream.group.visible = false;
  scene.add(stream.group);

  // Open wooden barrel with small wooden sign
  const barrel = createOpenBarrelWithSign(tracker, low);
  barrel.scale.setScalar(0.76);
  scene.add(barrel);

  // Blank rolled paper notes inside the barrel (scatter upward when the stream bursts through)
  const scrollGeo = tracker.trackGeo(
    new THREE.CylinderGeometry(0.068, 0.072, 0.72, low ? 8 : 12)
  );
  const scrollMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      map: createScrollTexture(tracker, low),
      roughness: 0.82,
      metalness: 0,
      envMapIntensity: 0.45,
    })
  );
  const notesMesh = new THREE.InstancedMesh(scrollGeo, scrollMat, NOTE_COUNT);
  notesMesh.frustumCulled = false;
  notesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  notesMesh.castShadow = !low;
  notesMesh.receiveShadow = true;
  scene.add(notesMesh);

  // Pre-compute deterministic rest poses inside the open barrel + eruption scatter trajectories
  const noteRestLocal: THREE.Matrix4[] = [];
  const noteLaunch = new Float32Array(NOTE_COUNT * 6); // [delay, angle, radialSpeed, upSpeed, spinX, spinZ]
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler();
  const tmpScale = new THREE.Vector3(1, 1, 1);

  for (let i = 0; i < NOTE_COUNT; i++) {
    const ring = i < 4 ? 0 : 1;
    const idx = ring === 0 ? i : i - 4;
    const ringCount = ring === 0 ? 4 : NOTE_COUNT - 4;
    const ang = (idx / ringCount) * Math.PI * 2 + ring * 0.42;
    const rad = ring === 0 ? 0.13 : 0.30 + (i % 2) * 0.04;
    const tiltOut = ring === 0 ? 0.16 : 0.34 + (i % 3) * 0.07;
    const heightOff = 0.62 + (ring === 0 ? 0.11 : (i % 3) * 0.045);

    tmpPos.set(Math.cos(ang) * rad, heightOff, Math.sin(ang) * rad);
    // Lean outward radially around the barrel mouth
    tmpEuler.set(Math.sin(ang) * tiltOut, -ang, -Math.cos(ang) * tiltOut);
    tmpQuat.setFromEuler(tmpEuler);
    tmpScale.setScalar(0.92 + (i % 4) * 0.06);
    const mat = new THREE.Matrix4().compose(tmpPos, tmpQuat, tmpScale);
    noteRestLocal.push(mat);

    const base = i * 6;
    noteLaunch[base + 0] = (i % 5) * 0.025; // delay
    noteLaunch[base + 1] = ang + (i % 2 === 0 ? 0.4 : -0.3); // launch angle
    noteLaunch[base + 2] = 2.1 + (i % 4) * 0.65; // swirl radius
    noteLaunch[base + 3] = 8.5 + (i % 5) * 2.1; // upward speed
    noteLaunch[base + 4] = (i % 2 === 0 ? 1 : -1) * (4.2 + (i % 3) * 1.6); // spin X
    noteLaunch[base + 5] = (i % 3 === 0 ? -1 : 1) * (3.4 + (i % 4) * 1.4); // spin Z
  }

  // Rising bubbles hinting at what is coming (1 InstancedMesh draw call)
  const bubbleUniforms = {
    uDark: { value: opts.dark ? 1 : 0 },
    uSunDir: { value: new THREE.Vector3(0.2, 0.2, -1) },
  };
  const bubbleGeo = tracker.trackGeo(new THREE.SphereGeometry(1, low ? 7 : 10, low ? 5 : 8));
  const bubbleMat = tracker.trackMat(
    new THREE.ShaderMaterial({
      vertexShader: BUBBLE_VERT,
      fragmentShader: BUBBLE_FRAG,
      uniforms: bubbleUniforms,
      transparent: true,
      depthWrite: false,
    })
  );
  const bubblesMesh = new THREE.InstancedMesh(bubbleGeo, bubbleMat, BUBBLE_COUNT);
  bubblesMesh.frustumCulled = false;
  bubblesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bubblesMesh.renderOrder = 3;
  scene.add(bubblesMesh);

  // Deterministic bubble seeds: [angle, radius, phase, speed, size, activeInCalm]
  const bubbleSeeds = new Float32Array(BUBBLE_COUNT * 6);
  for (let i = 0; i < BUBBLE_COUNT; i++) {
    const base = i * 6;
    const h1 = ((i * 73 + 19) % 97) / 97;
    const h2 = ((i * 41 + 11) % 89) / 89;
    const h3 = ((i * 29 + 7) % 83) / 83;
    bubbleSeeds[base + 0] = h1 * Math.PI * 2;
    bubbleSeeds[base + 1] = 0.28 + h2 * 2.45;
    bubbleSeeds[base + 2] = h3;
    bubbleSeeds[base + 3] = 0.22 + (i % 5) * 0.045;
    bubbleSeeds[base + 4] = 0.055 + (i % 4) * 0.026;
    bubbleSeeds[base + 5] = i < 10 ? 1 : 0; // only a few intermittent bubbles during calm
  }

  const pipeline = createCinematicPipeline({
    renderer,
    scene,
    camera,
    sky: sky.mesh,
    keyLight: key,
    shadowRadius: 9,
    bloom: 0.16,
    vignette: 0.1,
    pixelFloor: low ? 320_000 : tier === "medium" ? 520_000 : 700_000,
  });

  // Pre-allocated scratch objects — zero allocations per frame
  const keyDay = new THREE.Color(0xfff4e0);
  const keyNight = new THREE.Color(0xb0aaff);
  const hemiDay = new THREE.Color(0xf0f8ff);
  const hemiNight = new THREE.Color(0x7a6ad0);
  const groundDay = new THREE.Color(0x3f93a6);
  const groundNight = new THREE.Color(0x1c1a4a);

  const wave: WaveOut = { y: 0, pitch: 0, roll: 0 };
  const noteMat = new THREE.Matrix4();
  const noteWorldPos = new THREE.Vector3();
  const noteBasePos = new THREE.Vector3();
  const noteWorldQuat = new THREE.Quaternion();
  const noteWorldScale = new THREE.Vector3();
  const burstCenter = new THREE.Vector3();
  const spinEuler = new THREE.Euler();
  const spinQuat = new THREE.Quaternion();
  const bubbleMat4 = new THREE.Matrix4();
  const bubblePos = new THREE.Vector3();
  const bubbleScale = new THREE.Vector3();
  const identityQuat = new THREE.Quaternion();

  let view: HelixView = expectedStreamView(1280, 720);
  let streamWidth = 1;
  let orbitRadius = 3.2;
  let calmLiftPx = 0;
  let lastOffsetY = Number.NaN;

  let dark = opts.dark ? 1 : 0;
  let seaClock = 4.2;
  let spiralSpin = 0;
  let orbitAngle = 0.52; // starts barrel cleanly on the front-right edge of the whirlpool
  let burstAngleSnapshot = 0.52;
  let burstCaptured = false;
  let shown = false;
  let lost = false;

  const updateCameraOffset = (liftPx: number) => {
    const offsetY = view.height / 2 - (horizonY(view) - liftPx);
    if (Math.abs(offsetY - lastOffsetY) < 0.15) return;
    lastOffsetY = offsetY;
    camera.setViewOffset(
      view.width,
      view.height,
      view.width / 2 - view.cx,
      offsetY,
      view.width,
      view.height
    );
  };

  const applyResize = (width: number, height: number) => {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    view = expectedStreamView(w, h);
    camera.aspect = w / h;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / (2 * view.ppu * FRONT)));
    camera.updateProjectionMatrix();

    // Keep the whirlpool centre and full barrel orbit comfortably inside the lower half
    // during calm, then pan smoothly to exact CommentStream framing during eruption.
    const f = view.ppu * FRONT;
    const baseHorizon = horizonY(view);
    const streamWhirlpoolY = baseHorizon + (EYE / CAMERA_Z) * f;
    const targetCalmWhirlpoolY = h * (w < 640 ? 0.72 : 0.71);
    calmLiftPx = clamp(streamWhirlpoolY - targetCalmWhirlpoolY, 0, Math.min(115, baseHorizon * 0.42));

    // Scale barrel orbit to stay inside the horizontal viewport even at 320px
    const halfVisibleX = (w * 0.5 * CAMERA_Z) / f;
    orbitRadius = clamp(halfVisibleX * 0.64, 1.95, 3.65);

    pipeline.setSize(w, h);
    const cappedDpr = Math.min(renderer.getPixelRatio(), getCanvasDpr(2));
    stream.setPixels(f * cappedDpr);
    streamWidth = Math.min(1.18, Math.max(0.78, w / view.ppu / 5.2));
    stream.setWidth(streamWidth);

    lastOffsetY = Number.NaN;
    updateCameraOffset(calmLiftPx);
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    shown = false;
    opts.onLost();
  };
  const onContextRestored = () => {
    lost = false;
    opts.onRestored();
  };
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  return {
    resize: applyResize,
    draw: ({ dt, time, still, dark: wantDark, erupt, erupting }) => {
      if (lost) return false;
      const e = clamp(erupt, 0, 1);

      // Theme transition matches commentsSeaScene.ts
      dark += ((wantDark ? 1 : 0) - dark) * (still ? 1 : 1 - Math.exp(-3.6 * dt));
      atmosphere.apply(1, dark);
      sky.uniforms.uTime.value = time;
      fog.color.copy(atmosphere.haze);

      key.color.lerpColors(keyDay, keyNight, dark);
      key.intensity = lerp(2.3, 1.5, dark);
      hemi.color.lerpColors(hemiDay, hemiNight, dark);
      hemi.groundColor.lerpColors(groundDay, groundNight, dark);
      hemi.intensity = lerp(1.1, 0.95, dark);
      rim.color.copy(atmosphere.sunColor);
      rim.position.copy(atmosphere.sunDir).multiplyScalar(30);
      rim.intensity = lerp(1.4, 1.1, dark);
      pipeline.setMood(1, dark);

      // Eruption phase curves (0..1 over 1.8s)
      // 1) Inhale (0 .. 0.25): whirlpool tightens, water & barrel dip
      const inhaleP = clamp(e / INHALE_END, 0, 1);
      const inhaleEase = easeInOutCubic(inhaleP);
      // 2) Burst (0.25 .. 0.78): pillar bursts up through the barrel & notes scatter
      const burstP = clamp((e - INHALE_END) / (BURST_END - INHALE_END), 0, 1);
      const burstEase = easeOutCubic(burstP);
      // 3) Settle (0.78 .. 1.0): settles into exact CommentStream steady state
      const settleP = clamp((e - BURST_END) / (1 - BURST_END), 0, 1);
      const settleEase = easeInOutCubic(settleP);

      // Reset captured angle when back in calm
      if (!erupting && e <= 0.001) {
        burstCaptured = false;
      }

      // Advance sea & whirlpool clocks
      if (!still) {
        const seaRate =
          e <= 0.001
            ? 0.34
            : e < INHALE_END
              ? lerp(0.34, 1.25, inhaleEase)
              : lerp(1.15, 0.62, burstEase);
        seaClock += dt * seaRate;

        const spinRate =
          e <= 0.001
            ? 0.62
            : e < INHALE_END
              ? lerp(0.62, 3.6, inhaleEase)
              : lerp(3.6, 1.5, burstEase);
        spiralSpin += dt * spinRate;

        if (e <= 0.001) {
          orbitAngle += dt * 0.14;
        } else if (e < INHALE_END) {
          orbitAngle += dt * lerp(0.14, 1.15, inhaleEase);
        }
      }

      // Capture exact barrel orbit angle at the moment the pillar punches through
      if (e >= INHALE_END && !burstCaptured) {
        burstCaptured = true;
        burstAngleSnapshot = orbitAngle;
      }

      // Camera smoothly glides from calm framing to exact CommentStream framing
      const camLift = e < INHALE_END ? calmLiftPx : calmLiftPx * (1 - easeInOutCubic(clamp((e - INHALE_END) / 0.58, 0, 1)));
      updateCameraOffset(camLift);

      // Ocean uniforms: calm sea -> tightening trough -> full Knock-Up Stream wake
      const vortexVal =
        e < INHALE_END
          ? lerp(0.62, 1.38, inhaleEase)
          : lerp(1.38, 1.0, burstEase);
      const waveAmp =
        e < INHALE_END
          ? lerp(0.22, 0.15, inhaleEase)
          : e < BURST_END
            ? lerp(0.15, 0.44, Math.sin(burstP * Math.PI * 0.72))
            : lerp(0.41, 0.34, settleEase);
      const wakeR = e < INHALE_END ? 0 : lerp(0.6, 4.4, easeOutCubic(clamp((e - INHALE_END) / 0.45, 0, 1)));

      sea.uniforms.uTime.value = seaClock;
      sea.uniforms.uDark.value = dark;
      sea.uniforms.uVortex.value = vortexVal;
      sea.uniforms.uAmp.value = waveAmp;
      sea.uniforms.uWakeRadius.value = wakeR;

      // Deep whirlpool glow
      const tighten = e < INHALE_END ? inhaleEase : Math.max(0, 1 - burstEase * 1.4);
      const dipDepth = e < INHALE_END ? inhaleEase * 0.48 : (1 - burstEase) * 0.48;
      const flash = e >= INHALE_END ? Math.exp(-Math.pow((e - 0.30) / 0.14, 2)) * 2.8 : 0;
      glowUniforms.uTime.value = time;
      glowUniforms.uDark.value = dark;
      glowUniforms.uTighten.value = tighten;
      glowUniforms.uBoost.value =
        e < INHALE_END
          ? lerp(1.0, 2.55, inhaleEase)
          : Math.max(0.22, lerp(2.55, 0.28, burstEase) + flash);

      // Whirlpool spiral foam
      spiralUniforms.uSpin.value = spiralSpin;
      spiralUniforms.uDark.value = dark;
      spiralUniforms.uVortex.value = vortexVal;
      spiralUniforms.uTighten.value = tighten;
      spiralUniforms.uDip.value = dipDepth;
      spiralUniforms.uFade.value =
        e < INHALE_END ? 1 : clamp(1 - burstP * 1.45, 0, 1);

      // Barrel position & rotation
      let bx = 0;
      let by = 0;
      let bz = 0;
      if (e < INHALE_END) {
        const curR = lerp(orbitRadius, 0.85, inhaleEase);
        bx = Math.cos(orbitAngle) * curR;
        bz = Math.sin(orbitAngle) * curR;
        sampleOceanWaveInto(bx, bz, seaClock, waveAmp, wave);
        const fY = funnelY(curR, vortexVal);
        by = wave.y + fY + 0.08 - inhaleEase * 0.56;
        barrel.scale.setScalar(lerp(0.76, 0.72, inhaleEase));
        barrel.position.set(bx, by, bz);
        // Bob naturally on the swirl; lean inward into the trough as it dips
        barrel.rotation.set(
          0.14 + wave.pitch + inhaleEase * 0.28,
          -orbitAngle + 1.15,
          0.08 + wave.roll + Math.sin(time * 1.15) * 0.06
        );
      } else {
        // Knocked upward & outward by the erupting pillar, landing in the outer orbit (r = 6.6)
        const kickP = clamp((e - INHALE_END) / 0.65, 0, 1);
        const kickOut = easeOutCubic(kickP);
        const targetR = 6.6 + Math.sin(time * 0.31) * 0.4;
        const curR = lerp(0.85, targetR, kickOut);
        const ang = burstAngleSnapshot + kickOut * 1.1 + (erupting ? Math.max(0, e - 0.9) * 0.25 : 0);
        bx = Math.cos(ang) * curR;
        bz = Math.sin(ang) * curR;
        sampleOceanWaveInto(bx, bz, seaClock, waveAmp, wave);
        const arc = Math.sin(kickP * Math.PI) * 2.15 * (1 - kickP * 0.3);
        const fY = funnelY(curR, vortexVal);
        by = wave.y + fY + 0.16 + arc;
        barrel.scale.setScalar(lerp(0.72, 0.66, kickOut));
        barrel.position.set(bx, by, bz);
        const tumble = Math.sin(kickP * Math.PI) * 1.2;
        barrel.rotation.set(
          0.5 + wave.pitch + tumble * 0.7,
          -ang + 1.15 + kickOut * 2.2,
          0.34 + wave.roll + tumble * 0.9
        );
      }
      barrel.updateMatrixWorld();

      // Rolled blank notes: nestled inside the barrel while calm, scattered skyward on burst
      if (e < INHALE_END) {
        for (let i = 0; i < NOTE_COUNT; i++) {
          noteMat.multiplyMatrices(barrel.matrixWorld, noteRestLocal[i]);
          notesMesh.setMatrixAt(i, noteMat);
        }
        notesMesh.count = NOTE_COUNT;
      } else {
        const flightTime = (e - INHALE_END) * ERUPTION_DURATION_S;
        // Origin right where the pillar punches through the barrel
        burstCenter.set(
          Math.cos(burstAngleSnapshot) * 0.85,
          -0.2,
          Math.sin(burstAngleSnapshot) * 0.85
        );
        let visibleNotes = 0;
        for (let i = 0; i < NOTE_COUNT; i++) {
          const base = i * 6;
          const delay = noteLaunch[base + 0];
          const ft = Math.max(0, flightTime - delay);
          if (ft <= 0) {
            noteMat.multiplyMatrices(barrel.matrixWorld, noteRestLocal[i]);
            notesMesh.setMatrixAt(visibleNotes++, noteMat);
            continue;
          }
          const launchAng = noteLaunch[base + 1];
          const swirlR = noteLaunch[base + 2];
          const upSpeed = noteLaunch[base + 3];
          const spinX = noteLaunch[base + 4];
          const spinZ = noteLaunch[base + 5];

          // Spiral upward around the rising Knock-Up Stream pillar
          const climb = Math.min(ft / 1.25, 1.35);
          const ang = launchAng + ft * 2.6;
          const r = lerp(0.55, swirlR + 1.2, easeOutCubic(Math.min(1, ft * 1.2)));
          noteBasePos.set(
            lerp(burstCenter.x, Math.cos(ang) * r, Math.min(1, ft * 2.4)),
            0.35 + upSpeed * ft * (1 - 0.14 * climb),
            lerp(burstCenter.z, Math.sin(ang) * r, Math.min(1, ft * 2.4))
          );

          // Fade out by shrinking smoothly once they soar past the top of the frame
          const shrink = noteBasePos.y > 13.5 ? clamp(1 - (noteBasePos.y - 13.5) / 4.5, 0, 1) : 1;
          if (shrink <= 0.01) continue;

          spinEuler.set(spinX * ft + i, ang + ft * 1.4, spinZ * ft);
          spinQuat.setFromEuler(spinEuler);
          noteWorldScale.setScalar(0.76 * (0.95 + (i % 3) * 0.08) * shrink);
          noteWorldPos.copy(noteBasePos);
          noteWorldQuat.copy(spinQuat);
          noteMat.compose(noteWorldPos, noteWorldQuat, noteWorldScale);
          notesMesh.setMatrixAt(visibleNotes++, noteMat);
        }
        notesMesh.count = visibleNotes;
      }
      notesMesh.instanceMatrix.needsUpdate = true;

      // Knock-Up Stream pillar: hidden during calm, bursts up from beneath the sea
      if (e >= INHALE_END - 0.02) {
        stream.group.visible = true;
        const riseP = clamp((e - INHALE_END) / (BURST_END - INHALE_END), 0, 1);
        const riseEase = easeOutCubic(riseP);
        // Translating from y = -15.5 to 0 makes the foaming crown erupt cleanly through y = 0
        stream.group.position.y = lerp(-15.5, 0, riseEase);
        const wScale = streamWidth * lerp(0.54, 1.0, riseEase);
        const yScale = lerp(0.45, 1.0, riseEase);
        stream.group.scale.set(wScale, yScale, wScale);
        const surge =
          e < BURST_END
            ? lerp(1.0, 0.32, riseEase)
            : lerp(0.32, 0.0, settleEase);
        stream.update(time, dark, surge, atmosphere.skyColor, atmosphere.sunDir);
      } else {
        stream.group.visible = false;
      }

      // Rising bubbles: sparse hints during calm, frothy boil right before burst
      bubbleUniforms.uDark.value = dark;
      bubbleUniforms.uSunDir.value.copy(atmosphere.sunDir);
      let visibleBubbles = 0;
      const boiling = e > 0.001 && e < 0.55;
      const bubbleFade = e < INHALE_END ? 1 : clamp(1 - (e - INHALE_END) / 0.35, 0, 1);

      if (bubbleFade > 0.01) {
        for (let i = 0; i < BUBBLE_COUNT; i++) {
          const base = i * 6;
          const calmActive = bubbleSeeds[base + 5] > 0.5;
          if (!boiling && !calmActive) continue;

          const speed = bubbleSeeds[base + 3] * (boiling ? 3.2 : 1.0);
          const rawCycle = (time * speed + bubbleSeeds[base + 2]) % 1;
          // In calm mode, bubbles only appear in intermittent pulses (quiet half the cycle)
          if (!boiling && rawCycle > 0.48) continue;
          const life = boiling ? rawCycle : rawCycle / 0.48;

          const ang = bubbleSeeds[base + 0] + time * (0.28 + tighten * 1.4) + life * 0.9;
          const rad = bubbleSeeds[base + 1] * lerp(1.0, 0.45, tighten);
          const bxB = Math.cos(ang) * rad + Math.sin(time * 2.5 + i) * 0.08;
          const bzB = Math.sin(ang) * rad + Math.cos(time * 2.2 + i) * 0.08;
          const surfaceY = funnelY(rad, vortexVal);
          const byB = surfaceY - 0.55 + life * (boiling ? 1.55 : 0.92);

          // Pop scale at birth and surface break
          const pop =
            Math.sin(Math.min(1, life * 4) * (Math.PI / 2)) *
            (life > 0.85 ? (1 - life) / 0.15 : 1);
          const size = bubbleSeeds[base + 4] * (boiling ? 1.25 : 1.0) * pop * bubbleFade;
          if (size <= 0.004) continue;

          bubblePos.set(bxB, byB, bzB);
          bubbleScale.setScalar(size);
          bubbleMat4.compose(bubblePos, identityQuat, bubbleScale);
          bubblesMesh.setMatrixAt(visibleBubbles++, bubbleMat4);
        }
      }
      bubblesMesh.count = visibleBubbles;
      bubblesMesh.instanceMatrix.needsUpdate = true;

      if (pipeline.render(dt)) shown = true;
      return shown;
    },
    dispose: () => {
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      notesMesh.dispose();
      bubblesMesh.dispose();
      pipeline.dispose();
      tracker.disposeAll();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
