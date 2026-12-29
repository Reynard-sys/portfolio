import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { getDetailTier, getPerfTier, setSessionPerfTier } from "@/lib/perfProfile";
import { stagesBusy } from "@/lib/stages";

/* ============================================================================
   CINEMATIC PIPELINE
   Shadows, sky-baked reflections, bloom and a filmic grade behind one
   render(dt) call. Quality steps down by itself when frames run long, and the
   result is remembered so later stages start at a tier the device can hold.
   ============================================================================ */

export type RenderTier = "high" | "medium" | "low";

const TIERS: RenderTier[] = ["high", "medium", "low"];

interface TierSpec {
  dpr: number;
  maxDpr: number;
  shadow: number;
  shadowRadius: number;
  /** Redraw the shadow map every N frames. */
  shadowEvery: number;
  bloom: boolean;
  bloomScale: number;
  samples: number;
  /** When false, renders straight to the canvas with built-in NeutralToneMapping. */
  useComposer: boolean;
}

const TIER_SPEC: Record<RenderTier, TierSpec> = {
  high: {
    dpr: 1.5,
    maxDpr: 2,
    shadow: 2048,
    shadowRadius: 3,
    shadowEvery: 2,
    bloom: true,
    bloomScale: 0.5,
    samples: 2,
    useComposer: true,
  },
  medium: {
    dpr: 1.25,
    maxDpr: 1.5,
    shadow: 1024,
    shadowRadius: 2,
    shadowEvery: 4,
    bloom: true,
    bloomScale: 0.25,
    samples: 2,
    useComposer: true,
  },
  low: {
    dpr: 0.85,
    maxDpr: 1,
    shadow: 512,
    shadowRadius: 1,
    shadowEvery: 45,
    bloom: false,
    bloomScale: 0,
    samples: 0,
    useComposer: false,
  },
};

let sessionTier: RenderTier | null = null;
/** How often each tier proved too heavy; two strikes and it is not retried. */
const strikes: Record<RenderTier, number> = { high: 0, medium: 0, low: 0 };

function detectTier(): RenderTier {
  if (sessionTier) return sessionTier;
  const detected = getPerfTier();
  // Do not auto-upgrade past the device's hardware-classified ceiling.
  if (detected === "low") {
    strikes.high = 2;
    strikes.medium = 2;
  } else if (detected === "medium") {
    strikes.high = 2;
  }
  return detected;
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

const FULLSCREEN = new THREE.PlaneGeometry(2, 2);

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
  /** How far around the middle shadows are cast. 0 leaves them out. */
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

  // Reading a shader log back makes the page wait for the driver, on every program
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Fixed for the life of the stage: switching it later would recompile every material
  renderer.shadowMap.enabled = shadowRadius > 0;
  renderer.shadowMap.autoUpdate = false;
  keyLight.castShadow = shadowRadius > 0;

  const cam = keyLight.shadow.camera;
  cam.left = cam.bottom = -shadowRadius;
  cam.right = cam.top = shadowRadius;
  cam.near = 0.5;
  cam.far = shadowRadius * 5;
  cam.updateProjectionMatrix();
  keyLight.shadow.bias = -0.0006;
  keyLight.shadow.normalBias = 0.035;
  keyLight.shadow.radius = 3;

const liteSkyEnvCache = new Map<string, HTMLCanvasElement>();

function getLiteSkyEnvTexture(dark: number): THREE.CanvasTexture {
  const key = dark > 0.5 ? "night" : "day";
  let c = liteSkyEnvCache.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = 128;
    c.height = 64;
    const g = c.getContext("2d")!;
    const bg = g.createLinearGradient(0, 0, 0, 64);
    if (key === "night") {
      bg.addColorStop(0, "#120c2e");
      bg.addColorStop(0.45, "#462872");
      bg.addColorStop(0.55, "#2b2559");
      bg.addColorStop(1, "#0b1330");
    } else {
      bg.addColorStop(0, "#3b88d6");
      bg.addColorStop(0.42, "#b5ddf4");
      bg.addColorStop(0.52, "#fce6be");
      bg.addColorStop(0.6, "#1f7c9e");
      bg.addColorStop(1, "#0b3d59");
    }
    g.fillStyle = bg;
    g.fillRect(0, 0, 128, 64);
    const sun = g.createRadialGradient(96, 26, 0, 96, 26, 22);
    sun.addColorStop(0, key === "night" ? "rgba(215,190,255,0.85)" : "rgba(255,244,210,0.95)");
    sun.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = sun;
    g.fillRect(74, 4, 44, 44);
    liteSkyEnvCache.set(key, c);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

  /* Reflections: bake the live sky dome into a prefiltered environment on high/medium;
     on low tier use a zero-compile cached equirectangular sky gradient. */
  let pmrem: THREE.PMREMGenerator | null = null;
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(sky.geometry, sky.material);
  envSky.frustumCulled = false;
  envScene.add(envSky);
  let envTarget: THREE.WebGLRenderTarget | null = null;
  let liteEnvTex: THREE.CanvasTexture | null = null;
  let bakedMood = Number.NaN;
  let lastBake = 0;
  const bake = (mood: number, darkVal = 0) => {
    if (tier === "low") {
      envTarget?.dispose();
      envTarget = null;
      liteEnvTex?.dispose();
      liteEnvTex = getLiteSkyEnvTexture(darkVal);
      scene.environment = liteEnvTex;
    } else {
      if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
      const next = pmrem.fromScene(envScene, 0, 0.1, 200);
      liteEnvTex?.dispose();
      liteEnvTex = null;
      scene.environment = next.texture;
      envTarget?.dispose();
      envTarget = next;
    }
    bakedMood = mood;
    lastBake = performance.now();
  };
  scene.environmentIntensity = environmentIntensity;

  /* Post chain. On "low" tier we bypass EffectComposer + HalfFloat FBO + Bloom
     + GradePass completely and render directly via renderer.render(scene, camera)
     using Three's built-in NeutralToneMapping + SRGBColorSpace. */
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let gradePass: ShaderPass | null = null;
  const buildPost = (spec: TierSpec) => {
    const old = [bloomPass, gradePass, composer];
    if (!spec.useComposer) {
      composer = null;
      bloomPass = null;
      gradePass = null;
      renderer.setRenderTarget(null);
      old.forEach((p) => p?.dispose());
      return;
    }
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
    const spec = TIER_SPEC[tier];
    const effectiveFloor =
      tier === "low" ? Math.min(pixelFloor, 360_000) : pixelFloor;
    const sharp =
      effectiveFloor > 0
        ? Math.sqrt(effectiveFloor / (width * height)) * spec.dpr
        : 0;
    const dpr = Math.min(
      window.devicePixelRatio || 1,
      spec.maxDpr,
      Math.max(spec.dpr, sharp)
    );
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    if (composer) {
      composer.setPixelRatio(dpr);
      composer.setSize(width, height);
      if (bloomPass && spec.bloomScale > 0) {
        bloomPass.setSize(
          Math.max(1, Math.floor(width * dpr * spec.bloomScale)),
          Math.max(1, Math.floor(height * dpr * spec.bloomScale))
        );
      }
    }
  };

  const applyTier = () => {
    const spec = TIER_SPEC[tier];
    renderer.domElement.dataset.renderTier = tier;
    keyLight.shadow.radius = spec.shadowRadius;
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
    // Another stage being built steals frames from this one, which is not the GPU's fault
    if (stagesBusy()) {
      samples.length = 0;
      return;
    }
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
    // One step down is a softer picture; two would look like a different, cheaper scene
    const floor = Math.min(TIERS.length - 1, TIERS.indexOf(getDetailTier()) + 1);
    if (slow >= 2 && index < floor) {
      // One bad reading may just be another app; two in a row is real.
      strikes[tier]++;
      tier = TIERS[index + 1];
    } else if (smooth >= 5 && above && strikes[above] < 2) {
      tier = above;
    } else {
      return;
    }
    slow = smooth = 0;
    sessionTier = tier;
    setSessionPerfTier(tier);
    applyTier();
    settleUntil = performance.now() + 1500;
  };

  /* First frame, in small steps across many frames: bake the sky, let the driver
     build every shader in parallel, then hand over textures a few at a time. Nothing
     is drawn until all of it is ready, so arriving at a stage never freezes the page. */
  let textures: THREE.Texture[] | null = null;
  const collectTextures = () => {
    const found = new Set<THREE.Texture>();
    const add = (v: unknown) => {
      const tex = v as THREE.Texture | null;
      if (tex?.isTexture && tex.image && !(tex as { isRenderTargetTexture?: boolean }).isRenderTargetTexture) found.add(tex);
    };
    scene.traverse((o) => {
      const own = (o as THREE.Mesh).material;
      if (!own) return;
      for (const mat of Array.isArray(own) ? own : [own]) {
        Object.values(mat).forEach(add);
        const uniforms = (mat as THREE.ShaderMaterial).uniforms;
        if (uniforms) Object.values(uniforms).forEach((u) => add(u?.value));
      }
    });
    return [...found];
  };
  const compilePost = () => {
    if (!composer || !gradePass) return;
    const quads = new THREE.Scene();
    const add = (mat?: THREE.Material | null) => mat && quads.add(new THREE.Mesh(FULLSCREEN, mat));
    if (bloomPass) {
      const p = bloomPass as unknown as {
        materialHighPassFilter: THREE.Material;
        separableBlurMaterials: THREE.Material[];
        compositeMaterial: THREE.Material;
        blendMaterial?: THREE.Material;
      };
      [p.materialHighPassFilter, ...p.separableBlurMaterials, p.compositeMaterial, p.blendMaterial].forEach(add);
      renderer.setRenderTarget(composer.readBuffer);
      renderer.compile(quads, camera);
      quads.clear();
    }
    renderer.setRenderTarget(null);
    add(gradePass.material);
    renderer.compile(quads, camera);
  };
  let primedAt = 0;
  let primed = false;
  const prime = () => {
    if (primed) return true;
    const now = performance.now();
    if (!primedAt) {
      primedAt = now;
      if (composer) {
        const previous = renderer.getRenderTarget();
        renderer.setRenderTarget(composer.readBuffer);
        renderer.compile(scene, camera);
        compilePost();
        renderer.setRenderTarget(previous);
      } else {
        renderer.compile(scene, camera);
      }
      return false;
    }
    const programs = (renderer.info.programs ?? []) as unknown as Array<{
      isReady?: () => boolean;
    }>;
    if (now - primedAt < 4000 && !programs.every((p) => p.isReady?.() ?? true)) return false;
    textures ??= collectTextures();
    while (textures.length) {
      renderer.initTexture(textures.pop()!);
      if (performance.now() - now > 3) return false;
    }
    primed = true;
    settleUntil = now + SETTLE_MS;
    return primed;
  };

  let frame = 0;
  let last = performance.now();
  let bakedDarkBucket = -1;
  let pendingMood: { mood: number; dark: number } | null = null;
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
      const now = performance.now();
      if (Number.isNaN(bakedMood)) {
        // Baked by the first render() call, on a frame of its own and before the scene's
        // shaders are built: lit materials compile differently once reflections exist.
        if (!primed && tier !== "low") {
          pendingMood = { mood, dark };
          return;
        }
        bakedDarkBucket = Math.round(dark);
        bake(mood, dark);
        return;
      }
      const drift = Math.abs(mood - bakedMood);
      if (tier === "low") {
        const bucket = Math.round(dark);
        if (bucket !== bakedDarkBucket) {
          bakedDarkBucket = bucket;
          bake(mood, dark);
        }
      } else if (tier === "medium") {
        if (drift > 0.08 && now - lastBake > 700) {
          bake(mood, dark);
        }
      } else if (drift > 0.02 && now - lastBake > 420) {
        bake(mood, dark);
      }
    },
    render: (dt) => {
      // Stages clamp dt for physics, so measure real frame time here.
      const now = performance.now();
      const real = (now - last) / 1000;
      last = now;
      if (pendingMood) {
        const { mood, dark } = pendingMood;
        pendingMood = null;
        bakedDarkBucket = Math.round(dark);
        bake(mood, dark);
        return false;
      }
      if (!prime()) return false;
      // A long gap means the stage was paused off-screen, not slow
      if (real > 0.5) {
        samples.length = 0;
        settleUntil = Math.max(settleUntil, now + 1000);
      } else {
        watchFrameTime(real);
      }

      frame++;
      if (shadowRadius && frame % TIER_SPEC[tier].shadowEvery === 0) {
        renderer.shadowMap.needsUpdate = true;
      }
      if (composer && gradePass) {
        gradePass.uniforms.uTime.value = (now / 1000) % 10;
        composer.render(dt);
      } else {
        renderer.render(scene, camera);
      }
      return true;
    },
    dispose: () => {
      bloomPass?.dispose();
      gradePass?.dispose();
      composer?.dispose();
      envTarget?.dispose();
      liteEnvTex?.dispose();
      pmrem?.dispose();
      keyLight.shadow.map?.dispose();
      scene.environment = null;
    },
  };
}
