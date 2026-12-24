import * as THREE from "three";
import {
  createAtmosphereState,
  createOcean,
  createSkyDome,
  sampleOceanWave,
} from "@/lib/render3d/atmosphere";
import { createCinematicPipeline } from "@/lib/render3d/pipeline";
import { createSunnyShip } from "@/lib/render3d/sunnyShip";
import { ResourceTracker, supportsWebGL } from "./nakama-mockups/goingMerry3DKit";

const SHIP_DISTANCE = 30;
const EYE_HEIGHT = 3.1;
const HEADING = -0.74;

/** Where the ship sits inside the hero, in CSS pixels per world unit. */
function frameFor(width: number, height: number) {
  if (width >= 1024) {
    return {
      ppu: Math.min(52, height / 16.4, width / 27),
      shipX: 0.35,
      waterline: 78,
    };
  }
  return { ppu: Math.min(30, width / 13), shipX: 0.47, waterline: 64 };
}

export function mountHeroSea(
  host: HTMLElement,
  opts: { isDark: () => boolean; onReady: () => void }
): { wake: () => void; dispose: () => void } | null {
  if (!supportsWebGL()) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { width: "100%", height: "100%", display: "block" });
  host.appendChild(canvas);

  const tracker = new ResourceTracker();
  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0xffffff, 0.006);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
  camera.position.set(0, EYE_HEIGHT, SHIP_DISTANCE);

  const atmosphere = createAtmosphereState(tracker);
  const sky = createSkyDome(tracker, atmosphere, 96);
  scene.add(sky.mesh);

  const ocean = createOcean(tracker, { y: 0, wakeRadius: 0, segments: 96 });
  ocean.uniforms.uDawn.value = 1;
  ocean.uniforms.uFogDensity.value = 0.009;
  scene.add(ocean.mesh);

  const ship = createSunnyShip(tracker);
  ship.group.rotation.y = HEADING;
  const float = new THREE.Group();
  float.add(ship.group);
  scene.add(float);
  ocean.uniforms.uShip.value.set(ship.halfLength, ship.halfBeam, HEADING, 1);

  const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x1d4a58, 0.7);
  const key = new THREE.DirectionalLight(0xfff0d2, 3.4);
  key.position.set(-7, 11, 13);
  const rim = new THREE.DirectionalLight(0xffd59a, 2.6);
  scene.add(hemi, key, rim);

  const pipeline = createCinematicPipeline({
    renderer,
    scene,
    camera,
    sky: sky.mesh,
    keyLight: key,
    shadowRadius: 8.5,
    bloom: 0.2,
    vignette: 0.16,
  });

  const keyDay = new THREE.Color(0xfff0d2);
  const keyNight = new THREE.Color(0xc9a2ff);
  const hemiDay = new THREE.Color(0xcfe4ff);
  const hemiNight = new THREE.Color(0x7a5cc0);

  let dark = opts.isDark() ? 1 : 0;
  let elapsed = 0;
  let last = performance.now();
  let raf = 0;
  let visible = true;
  let contextLost = false;
  let announced = false;
  let pointer = 0;
  let sway = 0;

  const layout = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    const { ppu, shipX, waterline } = frameFor(w, h);
    camera.aspect = w / h;
    camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(h / (2 * ppu) / SHIP_DISTANCE)
    );
    // Lens shift keeps masts upright while placing the ship off-centre
    const horizon = h - waterline - EYE_HEIGHT * ppu;
    camera.setViewOffset(w, h, (0.5 - shipX) * w, h / 2 - horizon, w, h);
    pipeline.setSize(w, h);
  };

  const draw = (dt: number) => {
    const target = opts.isDark() ? 1 : 0;
    dark = motion.matches
      ? target
      : dark + (target - dark) * (1 - Math.exp(-4 * dt));
    atmosphere.apply(1, dark);
    sky.uniforms.uTime.value = elapsed;
    ocean.uniforms.uTime.value = elapsed * 0.6;
    ocean.uniforms.uDark.value = dark;
    const amp = 0.4 + dark * 0.12;
    ocean.uniforms.uAmp.value = amp;
    fog.color.copy(atmosphere.haze);

    key.color.lerpColors(keyDay, keyNight, dark);
    key.intensity = THREE.MathUtils.lerp(3.4, 1.9, dark);
    hemi.color.lerpColors(hemiDay, hemiNight, dark);
    hemi.intensity = THREE.MathUtils.lerp(0.7, 0.5, dark);
    rim.color.copy(atmosphere.sunColor);
    rim.intensity = THREE.MathUtils.lerp(2.6, 4.2, dark);
    rim.position.copy(atmosphere.sunDir).multiplyScalar(30);
    pipeline.setMood(1, dark);

    const wave = sampleOceanWave(0, 0, elapsed * 0.6, amp);
    float.position.y = wave.y * 0.7 - 0.05;
    float.rotation.z = wave.roll * 0.55;
    float.rotation.x = wave.pitch * 0.55 + 0.02;
    ship.update(elapsed, dark);

    sway += (pointer - sway) * (1 - Math.exp(-2.5 * dt));
    camera.position.x = sway * 1.3;
    camera.position.y = EYE_HEIGHT;
    const drawn = pipeline.render(dt);
    if (drawn && !announced) {
      announced = true;
      opts.onReady();
    }
  };

  const tick = (now: number) => {
    raf = 0;
    if (!visible || document.hidden || contextLost) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    // Reduced motion shows a single composed frame per state change
    if (!motion.matches) {
      elapsed += dt;
      raf = requestAnimationFrame(tick);
    }
    draw(dt);
    // Keep polling until the one still frame has actually been drawn
    if (motion.matches && !announced) raf = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (raf || !visible || document.hidden || contextLost) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const resize = new ResizeObserver(() => {
    layout();
    wake();
  });
  resize.observe(host);
  const io = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    wake();
  });
  io.observe(host);
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && !motion.matches) {
      pointer = e.clientX / window.innerWidth - 0.5;
    }
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
  };
  const onRestored = () => {
    contextLost = false;
    wake();
  };
  window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", wake);
  motion.addEventListener("change", wake);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  elapsed = 4;
  layout();
  wake();

  return {
    wake,
    dispose: () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", wake);
      motion.removeEventListener("change", wake);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      pipeline.dispose();
      tracker.disposeAll();
      scene.clear();
      renderer.dispose();
      canvas.remove();
    },
  };
}
