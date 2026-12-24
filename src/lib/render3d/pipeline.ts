import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

/* ============================================================================
   CINEMATIC PIPELINE
   Shadows, sky-baked reflections, bloom and a filmic grade behind one
   render(dt) call. Quality steps down by itself when frames run long, and the
   result is remembered so later stages start at a tier the device can hold.
   ============================================================================ */

export type RenderTier = "high" | "medium" | "low";

const TIERS: RenderTier[] = ["high", "medium", "low"];
/* Every tier uses the same compiled materials. Turning shadows or the post chain
   off outright would recompile the whole scene and freeze the page at the exact
   moment it is already struggling, so tiers only change how much work is done. */
const TIER_SPEC: Record<
  RenderTier,
  {
    dpr: number;
    shadow: number;
    /** Redraw the shadow map every N frames. */
    shadowEvery: number;
    bloom: boolean;
    samples: number;
  }
> = {
  high: { dpr: 1.5, shadow: 2048, shadowEvery: 1, bloom: true, samples: 4 },
  medium: { dpr: 1, shadow: 1024, shadowEvery: 2, bloom: true, samples: 2 },
  low: { dpr: 0.85, shadow: 1024, shadowEvery: 30, bloom: false, samples: 0 },
};

let sessionTier: RenderTier | null = null;
/** How often each tier proved too heavy; two strikes and it is not retried. */
const strikes: Record<RenderTier, number> = { high: 0, medium: 0, low: 0 };

function detectTier(): RenderTier {
  if (sessionTier) return sessionTier;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  if (nav.connection?.saveData) return "low";
  const touch = window.matchMedia("(pointer: coarse)").matches;
  if (touch || (nav.deviceMemory ?? 8) <= 4 || nav.hardwareConcurrency <= 4) {
    return "medium";
  }
  return "high";
}

const GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uExposure: { value: 1 },
    uVignette: { value: 0.3 },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    uniform float uVignette;
    uniform float uTime;
    varying vec2 vUv;

    // Khronos PBR Neutral: rolls off highlights but keeps printed colours true
    vec3 neutral(vec3 c) {
      float x = min(c.r, min(c.g, c.b));
      float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
      c -= offset;
      float peak = max(c.r, max(c.g, c.b));
      if (peak < 0.76) return c;
      float d = 0.24;
      float np = 1.0 - d * d / (peak + d - 0.76);
      c *= np / peak;
      float g = 1.0 - 1.0 / (0.15 * (peak - np) + 1.0);
      return mix(c, vec3(np), g);
    }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb * uExposure;
      vec2 q = vUv - 0.5;
      c *= 1.0 - uVignette * smoothstep(0.18, 0.72, dot(q, q) * 1.6);
      c = clamp(neutral(max(c, 0.0)), 0.0, 1.0);
      c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      // Dither hides banding across the sky gradient
      float n = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
      gl_FragColor = vec4(c + (n - 0.5) / 160.0, 1.0);
    }
  `,
};

export interface CinematicPipeline {
  readonly tier: RenderTier;
  /** Draws a frame. Returns false while shaders are still compiling. */
  render: (dt: number) => boolean;
  setSize: (width: number, height: number) => void;
  /** Re-bakes sky reflections when the mood has shifted enough to notice. */
  setMood: (dawn: number, dark: number) => void;
  /** Call after adding lit meshes to the scene. */
  refreshShadows: (root?: THREE.Object3D) => void;
  dispose: () => void;
}

export function createCinematicPipeline({
  renderer,
  scene,
  camera,
  sky,
  keyLight,
  shadowRadius = 9,
  bloom = 0.32,
  exposure = 1,
  vignette = 0.3,
  environmentIntensity = 0.55,
  pixelFloor = 0,
}: {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sky: THREE.Mesh;
  keyLight: THREE.DirectionalLight;
  shadowRadius?: number;
  bloom?: number;
  exposure?: number;
  vignette?: number;
  environmentIntensity?: number;
  /**
   * Pixels a small canvas may always spend. Phones would otherwise draw text at
   * one device pixel per CSS pixel, though they have far fewer pixels to fill.
   */
  pixelFloor?: number;
}): CinematicPipeline {
  let tier = detectTier();
  let width = 1;
  let height = 1;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  keyLight.castShadow = true;

  const cam = keyLight.shadow.camera;
  cam.left = cam.bottom = -shadowRadius;
  cam.right = cam.top = shadowRadius;
  cam.near = 0.5;
  cam.far = shadowRadius * 5;
  cam.updateProjectionMatrix();
  keyLight.shadow.bias = -0.0006;
  keyLight.shadow.normalBias = 0.035;
  keyLight.shadow.radius = 3;

  /* Reflections: bake the live sky dome into a prefiltered environment. */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(sky.geometry, sky.material);
  envSky.frustumCulled = false;
  envScene.add(envSky);
  let envTarget: THREE.WebGLRenderTarget | null = null;
  let bakedMood = Number.NaN;
  let lastBake = 0;
  const bake = (mood: number) => {
    const next = pmrem.fromScene(envScene, 0, 0.1, 200);
    scene.environment = next.texture;
    envTarget?.dispose();
    envTarget = next;
    bakedMood = mood;
    lastBake = performance.now();
  };
  scene.environmentIntensity = environmentIntensity;

  /* Post chain. The replacement is built before the old one is released so the
     renderer can reuse its cached programs. */
  let composer!: EffectComposer;
  let bloomPass: UnrealBloomPass | null = null;
  let gradePass!: ShaderPass;
  const buildPost = (spec: (typeof TIER_SPEC)[RenderTier]) => {
    const old = [bloomPass, gradePass, composer];
    composer = new EffectComposer(
      renderer,
      new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        samples: spec.samples,
      })
    );
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = null;
    if (spec.bloom) {
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(256, 256),
        bloom,
        0.6,
        1.05
      );
      // three.js clamps bloom input only to the half-float limit, so one stray
      // overbright pixel can white out the whole frame once blurred. Nothing in
      // our scenes is meant to be brighter than about 10.
      const bright = bloomPass.materialHighPassFilter;
      bright.fragmentShader = bright.fragmentShader.replace("65504.0", "12.0");
      composer.addPass(bloomPass);
    }
    gradePass = new ShaderPass(GRADE_SHADER);
    gradePass.uniforms.uExposure.value = exposure;
    gradePass.uniforms.uVignette.value = vignette;
    composer.addPass(gradePass);
    old.forEach((p) => p?.dispose());
  };

  const applySize = () => {
    const spec = TIER_SPEC[tier].dpr;
    const sharp = Math.sqrt(pixelFloor / (width * height)) * spec;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(spec, sharp));
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);
    // Glow is soft by nature; half resolution is indistinguishable
    bloomPass?.setSize(width * dpr * 0.5, height * dpr * 0.5);
  };

  const applyTier = () => {
    const spec = TIER_SPEC[tier];
    renderer.domElement.dataset.renderTier = tier;
    if (keyLight.shadow.mapSize.x !== spec.shadow) {
      keyLight.shadow.mapSize.set(spec.shadow, spec.shadow);
      keyLight.shadow.map?.dispose();
      keyLight.shadow.map = null;
    }
    renderer.shadowMap.needsUpdate = true;
    buildPost(spec);
    applySize();
  };

  const refreshShadows = (root: THREE.Object3D = scene) => {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
      if (!mesh.isMesh || !mat || Array.isArray(mat)) return;
      if (!mat.isMeshStandardMaterial) return;
      mesh.receiveShadow = true;
      mesh.castShadow = !mat.transparent && !mesh.userData.noShadow;
    });
  };

  /* Adaptive quality: median of recent frames. Texture uploads and shader
     compilation make the first seconds slow on any machine, so skip those. */
  const SETTLE_MS = 1500;
  const samples: number[] = [];
  let slow = 0;
  let smooth = 0;
  let settleUntil = performance.now() + SETTLE_MS;
  const watchFrameTime = (dt: number) => {
    if (performance.now() < settleUntil) return;
    samples.push(dt);
    // Decide after 40 frames, or about a second when frames are very long
    const span = samples.reduce((sum, s) => sum + s, 0);
    if (samples.length < 40 && (span < 1 || samples.length < 8)) return;
    const median = [...samples].sort((a, b) => a - b)[samples.length >> 1];
    samples.length = 0;
    const index = TIERS.indexOf(tier);
    const above = TIERS[index - 1];
    slow = median > 0.021 ? slow + 1 : 0;
    smooth = median < 0.0178 ? smooth + 1 : 0;
    if (slow >= 2 && tier !== "low") {
      // One bad reading may just be another app; two in a row is real.
      strikes[tier]++;
      // Far off target: skip straight to the cheapest tier
      tier = median > 0.045 ? "low" : TIERS[index + 1];
    } else if (smooth >= 5 && above && strikes[above] < 2) {
      tier = above;
    } else {
      return;
    }
    slow = smooth = 0;
    sessionTier = tier;
    applyTier();
    settleUntil = performance.now() + 1500;
  };

  /* First frame: let the driver build every shader in parallel and hold drawing
     until they are ready, so scrolling toward a stage does not freeze the page. */
  let primedAt = 0;
  let primed = false;
  const prime = () => {
    if (primed) return true;
    const now = performance.now();
    if (!primedAt) {
      primedAt = now;
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(composer.readBuffer);
      renderer.compile(scene, camera);
      renderer.setRenderTarget(previous);
      return false;
    }
    const programs = (renderer.info.programs ?? []) as unknown as Array<{
      isReady?: () => boolean;
    }>;
    primed =
      now - primedAt > 4000 || programs.every((p) => p.isReady?.() ?? true);
    if (primed) settleUntil = now + SETTLE_MS;
    return primed;
  };

  let frame = 0;
  let last = performance.now();
  refreshShadows();
  applyTier();

  return {
    get tier() {
      return tier;
    },
    refreshShadows,
    setSize: (w, h) => {
      width = Math.max(1, Math.floor(w));
      height = Math.max(1, Math.floor(h));
      applySize();
    },
    setMood: (dawn, dark) => {
      const mood = dawn + dark * 2;
      const drift = Math.abs(mood - bakedMood);
      if (
        Number.isNaN(bakedMood) ||
        (drift > 0.02 && performance.now() - lastBake > 420)
      ) {
        bake(mood);
      }
    },
    render: (dt) => {
      // Stages clamp dt for physics, so measure real frame time here.
      const now = performance.now();
      const real = (now - last) / 1000;
      last = now;
      if (!prime()) return false;
      // A long gap means the stage was paused off-screen, not slow
      if (real > 0.5) {
        samples.length = 0;
        settleUntil = Math.max(settleUntil, now + 1000);
      } else {
        watchFrameTime(real);
      }

      frame++;
      if (frame % TIER_SPEC[tier].shadowEvery === 0) {
        renderer.shadowMap.needsUpdate = true;
      }
      gradePass.uniforms.uTime.value = (now / 1000) % 10;
      composer.render(dt);
      return true;
    },
    dispose: () => {
      bloomPass?.dispose();
      gradePass.dispose();
      composer.dispose();
      envTarget?.dispose();
      pmrem.dispose();
      keyLight.shadow.map?.dispose();
      scene.environment = null;
    },
  };
}
