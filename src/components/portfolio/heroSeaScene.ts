import * as THREE from "three";
import { getAmbientFrameIntervalMs, getDetailTier } from "@/lib/perfProfile";
import {
  createAtmosphereState,
  createOcean,
  createSkyDome,
  sampleOceanWave,
} from "@/lib/render3d/atmosphere";
import { curtained } from "@/lib/stages";
import { createCinematicPipeline } from "@/lib/render3d/pipeline";
import { createReynardFoxShip } from "@/lib/render3d/reynardShip";
import { ResourceTracker, supportsWebGL } from "./nakama-mockups/goingMerry3DKit";

const SHIP_DISTANCE = 30;
const EYE_HEIGHT = 4.5;
const HEADING = -0.67;

export function mountHeroSea(
  host: HTMLElement,
  opts: { isDark: () => boolean; onReady: () => void; framing?: "hero" | "footer" }
): { wake: () => void; dispose: () => void } | null {
  if (!supportsWebGL()) return null;
  const tier = getDetailTier();
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: tier !== "low",
      powerPreference: tier === "high" ? "high-performance" : "default",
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

  const isFooter = opts.framing === "footer";
  let wakeRef: () => void = () => {};
  const ship = createReynardFoxShip(tracker, { onTextureReady: () => wakeRef() });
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
    // The ship rolls through her own shadow, which would come and go
    shadowRadius: 0,
    bloom: 0.16,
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
  let winW = window.innerWidth || 1;
  let lastW = 0;
  let lastH = 0;
  let lastClearance = -1;
  let interactiveUntil = 0;

  // Fit the ship to the space under the introduction, including when its text
  // reflows. In footer framing, fit the full masthead-to-waterline ship inside
  // the lower scenic stage beneath the top sky dissolve.
  const panel = isFooter
    ? null
    : host.parentElement?.querySelector<HTMLElement>(
        "[data-hero-intro-card], .manga-panel-skew"
      );
  // Where the card comes to rest: its entrance is a transform, which a client rect
  // would catch halfway and a ResizeObserver never reports
  const restingBottom = (el: HTMLElement) => {
    let y = el.offsetHeight;
    for (let at: HTMLElement | null = el; at; at = at.offsetParent as HTMLElement | null) y += at.offsetTop;
    return y;
  };
  const layout = () => {
    winW = window.innerWidth || 1;
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    const desktop = w >= 1024;
    const rawClearance = isFooter
      ? h * (desktop ? 0.88 : 0.92)
      : desktop && panel
        ? restingBottom(host) - restingBottom(panel)
        : 310;
    const clearance = Math.max(200, rawClearance);
    if (w === lastW && h === lastH && Math.abs(clearance - lastClearance) < 0.5) {
      return;
    }
    lastW = w;
    lastH = h;
    lastClearance = clearance;
    const waterline = isFooter
      ? Math.max(32, Math.min(72, Math.round(h * 0.14)))
      : desktop
        ? 64
        : 60;
    const ppu = Math.max(
      16,
      Math.min(isFooter ? 52 : 52, (clearance - waterline) / (isFooter ? 11.2 : 8), w / 13)
    );
    const shipX = isFooter
      ? w >= 1024
        ? 0.5 - (0.14 * Math.min(1080, w)) / w
        : 0.5
      : desktop
        ? 0.5 - (0.14 * Math.min(1080, w)) / w
        : 0.5;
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
    if (Math.abs(dark - target) > 0.01) {
      interactiveUntil = performance.now() + 800;
    }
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
    ship.setNight(dark);
    ship.update(elapsed);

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
    if ((announced && (!visible || curtained())) || document.hidden || contextLost) return;
    const frameInterval = getAmbientFrameIntervalMs();
    if (
      announced &&
      !motion.matches &&
      frameInterval > 0 &&
      now > interactiveUntil &&
      now - last < frameInterval
    ) {
      raf = requestAnimationFrame(tick);
      return;
    }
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
    interactiveUntil = performance.now() + 800;
    if (raf || (announced && (!visible || curtained())) || document.hidden || contextLost) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  wakeRef = wake;

  const resize = new ResizeObserver(() => {
    layout();
    wake();
  });
  resize.observe(host);
  if (panel) resize.observe(panel);
  const io = new IntersectionObserver((entries) => {
    const entry = entries.at(-1);
    visible = Boolean(entry?.isIntersecting);
    wake();
  });
  io.observe(host);
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && !motion.matches) {
      pointer = e.clientX / winW - 0.5;
      interactiveUntil = performance.now() + 800;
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
