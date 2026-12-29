import * as THREE from "three";
import { ResourceTracker, supportsWebGL } from "@/components/portfolio/nakama-mockups/goingMerry3DKit";
import { getDetailTier } from "@/lib/perfProfile";
import { createAtmosphereState, createOcean, createSkyDome, sampleOceanWave, sampleSwell } from "@/lib/render3d/atmosphere";
import { V } from "@/lib/render3d/goingMerry";
import { createReynardFoxShip } from "@/lib/render3d/reynardShip";
import { createCinematicPipeline } from "@/lib/render3d/pipeline";
import { CREST, WAVE } from "./waves";

const { lerp, clamp, damp, smoothstep, degToRad } = THREE.MathUtils;

/* ============================================================================
   THE VOYAGE
   First person on Reynard's foredeck: the back of the fox's head dead
   ahead and the next island growing over the bow. It opens on a long lens,
   carrying on the Log Pose's zoom, then pulls back as she climbs a big swell,
   tips over the crest and surges down the other side.
   ============================================================================ */

/** When the lens has finished pulling back. */
const REVEAL = 1.05;

/** Where the reader stands: on the foredeck, just ahead of the mainsail. */
const EYE = V(0, 5.2, -0.95);
/** Height of the rollers, and how closely they follow each other. */
const SWELL = 1.15;
const SWELL_K = 0.23;
/** Where the bow meets the water, for the spray. */
const BOW = V(1.7, 0, -9);
const ISLE_AT = 31;
const ISLE_W = 10.5;
const ISLE_H = (ISLE_W * 1040) / 1120;
/** Share of the picture above the waterline, as in logPoseScene. */
const RISE = 0.86;
const DROPS = 260;

const ISLE_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uHaze;
  uniform float uNear;
  uniform float uDark;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(uMap, vUv);
    if (c.a < 0.004) discard;
    vec3 col = c.rgb * mix(1.0, 1.35, uDark);
    gl_FragColor = vec4(mix(mix(col, uHaze, 0.26), col, uNear), c.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface VoyageHandle {
  /** Casts off for an island. */
  depart: (island: string) => void;
  /** Runs in to the shore as the next page takes over. */
  land: () => void;
  /** Stops drawing and waits for the next voyage. */
  rest: () => void;
  dispose: () => void;
}

function dropTexture(tracker: ResourceTracker) {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const glow = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.45, "rgba(255,255,255,.6)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, 32, 32);
  return tracker.trackTex(new THREE.CanvasTexture(c));
}

export function mountVoyage(host: HTMLElement, opts: { isDark: () => boolean; onReady: () => void; onLost: () => void }): VoyageHandle | null {
  if (!supportsWebGL()) return null;
  const tier = getDetailTier();
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: tier !== "low", powerPreference: "high-performance" });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { width: "100%", height: "100%", display: "block" });
  host.appendChild(canvas);

  const tracker = new ResourceTracker();
  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0xffffff, 0.004);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);

  // The Log Pose's own sky and sun, so one view runs into the other
  const sun: [number, number, number] = [-0.7, 0.5, -1];
  const atmosphere = createAtmosphereState(tracker, "stream", sun);
  const sky = createSkyDome(tracker, atmosphere, 96);
  scene.add(sky.mesh);
  const ocean = createOcean(tracker, { y: 0, wakeRadius: 0, segments: 120, set: "stream", sun });
  ocean.uniforms.uDawn.value = 1;
  ocean.uniforms.uFogDensity.value = 0.012;
  scene.add(ocean.mesh);

  const float = new THREE.Group();
  scene.add(float);
  const ship = createReynardFoxShip(tracker, { deckView: true });
  // Bow toward the horizon
  ship.group.rotation.y = Math.PI / 2;
  // It hangs right behind the reader, who would only ever stand in its shadow
  ship.main.visible = false;
  float.add(ship.group);
  ocean.uniforms.uShip.value.set(ship.halfLength, ship.halfBeam, Math.PI / 2, 1);

  /* ---- Spray thrown up by the bow ---- */
  const dropPos = new Float32Array(DROPS * 3).fill(-50);
  const dropVel = new Float32Array(DROPS * 3);
  const dropGeo = tracker.trackGeo(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dropPos, 3)));
  const dropMap = dropTexture(tracker);
  // The same drops drawn twice: fine beads, and the mist that hangs around them
  for (const [size, opacity] of [[0.075, 0.95], [0.95, 0.17]]) {
    const points = new THREE.Points(
      dropGeo,
      tracker.trackMat(new THREE.PointsMaterial({ map: dropMap, size, opacity, transparent: true, depthWrite: false }))
    );
    points.frustumCulled = false;
    scene.add(points);
  }
  const spray = new THREE.Vector3();
  let nextDrop = 0;
  /** Throws a sheet of water out to both sides. */
  const splash = (count: number, force: number, phase: number) => {
    for (let i = 0; i < count; i++) {
      const j = nextDrop * 3;
      nextDrop = (nextDrop + 1) % DROPS;
      const side = i % 2 ? 1 : -1;
      spray.set(BOW.x * side, BOW.y, BOW.z + Math.random() * 1.6).applyMatrix4(float.matrixWorld);
      dropPos[j] = spray.x + Math.random() * 0.4 * side;
      // On the face of the wave she is running into
      dropPos[j + 1] = sampleSwell(SWELL, SWELL_K, phase - spray.z * SWELL_K).y + 0.1;
      dropPos[j + 2] = spray.z;
      dropVel[j] = (0.4 + Math.random() * 3.4) * side * force;
      dropVel[j + 1] = (4 + Math.random() * 7) * force;
      dropVel[j + 2] = Math.random() * 1.4 * force;
    }
  };

  /* ---- The island ahead ---- */
  const loader = new THREE.TextureLoader();
  const blank = tracker.trackTex(new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1));
  blank.needsUpdate = true;
  const charts = new Map<string, Promise<THREE.Texture>>();
  const chart = (island: string, night: boolean) => {
    const url = `/textures/scene-sea-${island}${night ? "-night" : ""}.webp`;
    let map = charts.get(url);
    if (!map) {
      map = loader.loadAsync(url).then((t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        return tracker.trackTex(t);
      });
      map.catch(() => charts.delete(url));
      charts.set(url, map);
    }
    return map;
  };
  const isleUniforms = {
    uMap: { value: blank as THREE.Texture },
    uHaze: { value: atmosphere.haze },
    uNear: { value: 0 },
    uDark: { value: 0 },
  };
  const isle = new THREE.Mesh(
    tracker.trackGeo(new THREE.PlaneGeometry(ISLE_W, ISLE_H).translate(0, ISLE_H * (RISE - 0.5), 0)),
    tracker.trackMat(
      new THREE.ShaderMaterial({
        uniforms: isleUniforms,
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: ISLE_FRAG,
        transparent: true,
        depthWrite: false,
      })
    )
  );
  isle.renderOrder = 1;
  isle.position.set(0, 0.1, -ISLE_AT);
  scene.add(isle);

  /* ---- Light: over the reader's shoulder, so the back of the head is never a silhouette ---- */
  const hemi = new THREE.HemisphereLight(0xffffff, 0x2b6f86, 1);
  const key = new THREE.DirectionalLight(0xffffff, 3);
  key.position.set(-6, 11, 7);
  key.target.position.set(0, 2, -3);
  const rim = new THREE.DirectionalLight(0xffffff, 1.6);
  rim.position.set(-14, 10, -20);
  scene.add(hemi, key, key.target, rim);

  const pipeline = createCinematicPipeline({
    renderer, scene, camera, sky: sky.mesh, keyLight: key,
    shadowRadius: 0, bloom: 0.18, vignette: 0.14, pixelFloor: 700_000,
  });

  const keyDay = new THREE.Color(0xfff2da);
  const keyNight = new THREE.Color(0xc4a4ff);
  const hemiDay = new THREE.Color(0xd8ecff);
  const hemiNight = new THREE.Color(0x7a5cc0);

  let raf = 0, last = 0, time = 0, travel = 0, speed = 0, landing = -1;
  let sailing = false, ready = false, lost = false, gone = false;
  let wideFov = 60;
  let dug = false;

  const layout = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    camera.aspect = w / h;
    // Keep the head and both rails in view on a tall phone as well as a wide screen
    wideFov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(degToRad(39)) / camera.aspect)), 62, 82);
    pipeline.setSize(w, h);
  };

  const at = new THREE.Vector3();
  const draw = (dt: number) => {
    const dark = Number(opts.isDark());
    atmosphere.apply(1, dark);
    fog.color.copy(atmosphere.haze);
    sky.uniforms.uTime.value = time;
    ocean.uniforms.uTime.value = time * 0.62;
    ocean.uniforms.uDark.value = dark;
    const amp = 0.34 + dark * 0.08;
    ocean.uniforms.uAmp.value = amp;
    pipeline.setMood(1, dark);
    key.color.lerpColors(keyDay, keyNight, dark);
    key.intensity = lerp(2.7, 1.9, dark);
    hemi.color.lerpColors(hemiDay, hemiNight, dark);
    hemi.intensity = lerp(1.02, 0.95, dark);
    rim.color.copy(atmosphere.sunColor);
    ship.setNight(dark);
    ship.update(time * 2);

    // Slow up the face of each wave, then she runs down its back
    const phase = ((time - CREST) / WAVE) * Math.PI * 2;
    const swell = sampleSwell(SWELL, SWELL_K, phase);
    const down = Math.max(0, Math.sin(phase));
    speed = damp(speed, 4 + down * 12 + (landing >= 0 ? 6 : 0), 5, dt);
    travel += speed * dt;
    ocean.uniforms.uTravel.value = travel;
    ocean.uniforms.uSwell.value.set(SWELL, SWELL_K, phase);

    const wave = sampleOceanWave(0, -travel, time * 0.62, amp);
    float.position.y = swell.y + wave.y * 0.5 - 0.05;
    float.rotation.x = swell.pitch * 0.85 - wave.pitch * 0.4;
    float.rotation.z = wave.roll * 0.4 + Math.sin(phase * 0.5 + 0.6) * 0.045;
    float.updateMatrixWorld(true);

    // The bow digs in at the foot of the wave
    const digs = Math.sin(phase + 0.7) < 0 && Math.cos(phase + 0.7) < 0;
    if (digs && !dug && sailing && time > 0.2) splash(220, 1, phase);
    dug = digs;
    for (let i = 0; i < DROPS; i++) {
      const j = i * 3;
      if (dropPos[j + 1] < -40) continue;
      dropVel[j + 1] -= 7.5 * dt;
      dropPos[j] += dropVel[j] * dt;
      dropPos[j + 1] += dropVel[j + 1] * dt;
      dropPos[j + 2] += (dropVel[j + 2] + speed * 0.4) * dt;
      if (dropPos[j + 1] < -2) dropPos[j + 1] = -50;
    }
    dropGeo.attributes.position.needsUpdate = true;

    const run = landing < 0 ? 0 : clamp(landing / 0.75, 0, 1);
    const dash = run * run;
    const nearing = 1 - Math.exp(-time * 0.32);
    isle.position.z = -ISLE_AT + dash * 9;
    isle.scale.setScalar(lerp(0.92, 1.7, nearing) * (1 + dash * 0.5));
    isleUniforms.uNear.value = clamp(nearing * 1.3 + dash, 0, 1);
    isleUniforms.uDark.value = dark;

    // Long lens on the island, then back to the deck underfoot
    const back = smoothstep(time, 0.05, REVEAL);
    const settle = 1 + Math.sin(clamp((time - REVEAL * 0.7) / 0.7, 0, 1) * Math.PI) * 0.02;
    camera.fov = lerp(lerp(17, wideFov * settle, back * back * (3 - 2 * back)), 20, dash * run);
    camera.updateProjectionMatrix();
    // Pressed into the deck on the way up, light on your feet over the top
    at.copy(EYE);
    at.y += Math.cos(phase - 0.5) * 0.07;
    at.applyMatrix4(float.matrixWorld);
    camera.position.copy(at);
    // Over the fox's head while the lens is long, then down to the bow
    at.set(0, lerp(4.55, 1.35, back) + dash * 3, -14);
    camera.lookAt(at);
    // Eyes stay on the island while the deck tips under them
    camera.rotateX(float.rotation.x * 0.45 * back * (1 - dash));
    camera.rotateZ(float.rotation.z * 0.6 * back);
    camera.updateMatrixWorld(true);
    return pipeline.render(dt);
  };

  const tick = (now: number) => {
    raf = 0;
    if (gone || lost || (!sailing && ready)) return;
    raf = requestAnimationFrame(tick);
    if (document.hidden) return;
    const dt = clamp((now - last) / 1000, 0.001, 0.05);
    last = now;
    if (sailing && ready) {
      time += dt;
      if (landing >= 0) landing += dt;
    }
    if (draw(dt) && !ready) {
      ready = true;
      opts.onReady();
    }
  };
  const wake = () => {
    if (raf || gone || lost) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const resize = new ResizeObserver(() => {
    layout();
    wake();
  });
  resize.observe(host);
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    ready = false;
    opts.onLost();
  };
  const onRestored = () => {
    lost = false;
    wake();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  layout();
  wake();

  return {
    depart: (island) => {
      time = 0;
      travel = 0;
      speed = 4;
      landing = -1;
      dug = false;
      sailing = true;
      dropPos.fill(-50);
      isleUniforms.uMap.value = blank;
      chart(island, opts.isDark()).then((map) => sailing && (isleUniforms.uMap.value = map), () => undefined);
      wake();
    },
    land: () => {
      landing = 0;
    },
    rest: () => {
      sailing = false;
    },
    dispose: () => {
      gone = true;
      cancelAnimationFrame(raf);
      resize.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      pipeline.dispose();
      tracker.disposeAll();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
