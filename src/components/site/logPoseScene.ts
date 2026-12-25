import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { getAmbientFrameIntervalMs, getPerfTier } from "@/lib/perfProfile";
import { createAtmosphereState, createOcean, createSkyDome } from "@/lib/render3d/atmosphere";
import { Fittings, V, white } from "@/lib/render3d/goingMerry";
import { createCinematicPipeline } from "@/lib/render3d/pipeline";
import { createSurface } from "@/lib/render3d/surfaces";
import { ResourceTracker, supportsWebGL } from "@/components/portfolio/nakama-mockups/goingMerry3DKit";

const { damp, lerp, clamp, radToDeg } = THREE.MathUtils;

const EYE = 4.6;
/** Every island stands on a circle around the reader, so turning brings the next one dead ahead. */
const RANGE = 28;
const STEP = 0.455;
const ISLE_W = 11.8;
const ISLE_H = (ISLE_W * 1040) / 1120;
/** Share of the picture above the waterline; matches AT_SEA in scripts/render-scenes/isle-kit.js. */
const RISE = 0.86;
/** Pictures hang nearer than they look, so their shore is never cut by a swell. */
const NEAR = 0.62;
/** Distance from the lens to the Log Pose. */
const REACH = 6;
const GAP = 2.5;
const LEAN = 0.92;
const DASH = 0.72;

export interface LogPoseHandle {
  wake: () => void;
  select: (index: number) => void;
  /** Turns the view with the reader's finger, as a share of one island's bearing. */
  drag: (turn: number) => void;
  /** Coup de Burst: throws the ship at an island. */
  launch: (index: number) => void;
  dispose: () => void;
}

const ISLE_FRAG = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform float uDark;
  uniform float uLit;
  uniform vec3 uHaze;
  varying vec2 vUv;
  void main() {
    vec4 a = texture2D(uDay, vUv);
    vec4 b = texture2D(uNight, vUv);
    vec4 c = mix(a, b, uDark);
    if (c.a < 0.004) discard;
    vec3 col = c.rgb * mix(1.0, 1.35, uDark);
    // Islands you are not steering for sit back in the sea air
    col = mix(mix(col, uHaze, 0.2), col * 1.04, uLit);
    gl_FragColor = vec4(col, c.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const GLASS_FRAG = /* glsl */ `
  uniform vec3 uSky;
  uniform vec3 uGlowColor;
  uniform float uGlow;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(vV);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.4);
    vec3 R = reflect(-V, N);
    // A soft window high on the left and its echo low on the right
    float window = smoothstep(0.945, 0.965, dot(R, normalize(vec3(-0.62, 0.72, 0.5))));
    float echo = smoothstep(0.93, 0.99, dot(R, normalize(vec3(0.7, -0.45, 0.35)))) * 0.35;
    vec3 col = mix(uSky, vec3(1.0), rim * 0.55) + uGlowColor * uGlow * rim * 1.5;
    float a = 0.07 + rim * 0.72 + uGlow * 0.06;
    float shine = max(window, echo);
    col = mix(col, vec3(0.98), shine);
    gl_FragColor = vec4(col, clamp(max(a, shine * 0.92), 0.0, 1.0));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

let dialCanvasCache: HTMLCanvasElement | null = null;

/** The printed card under each needle. */
function paintDial(tracker: ResourceTracker) {
  if (!dialCanvasCache) {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#f6e8c8";
    g.fillRect(0, 0, 256, 256);
    g.translate(128, 128);
    g.strokeStyle = g.fillStyle = "#4a2f1c";
    for (const [r, w] of [[116, 5], [84, 2]]) {
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.stroke();
    }
    for (let i = 0; i < 32; i++) {
      g.fillRect(-1.5, -112, i % 4 ? 2 : 4, i % 4 ? 12 : 24);
      g.rotate(Math.PI / 16);
    }
    dialCanvasCache = c;
  }
  const map = tracker.trackTex(new THREE.CanvasTexture(dialCanvasCache));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = getPerfTier() === "low" ? 2 : 4;
  return map;
}

/** A New World Log Pose: three globes on one strap, each needle drawn to its own island. */
function createLogPose(tracker: ResourceTracker) {
  const tier = getPerfTier();
  const boxSegs = tier === "high" ? 6 : tier === "medium" ? 4 : 3;
  const torusRad = tier === "high" ? 14 : tier === "medium" ? 12 : 10;
  const torusTub = tier === "high" ? 56 : tier === "medium" ? 42 : 32;
  const discSegs = tier === "high" ? 48 : tier === "medium" ? 36 : 28;
  const glassW = tier === "high" ? 48 : tier === "medium" ? 32 : 24;
  const glassH = tier === "high" ? 32 : tier === "medium" ? 24 : 18;
  const studSegs = tier === "high" ? 14 : tier === "medium" ? 10 : 8;

  const group = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(tracker.trackGeo(geo), mat);
    parent.add(mesh);
    return mesh;
  };
  const brass = createSurface(tracker, "brass", { color: 0xe0a444, detailBump: 0.002 });
  const leather = createSurface(tracker, "leather", { color: 0x7a3f22, detailBump: 0.006 });
  const card = tracker.trackMat(new THREE.MeshStandardMaterial({ map: paintDial(tracker), roughness: 0.8 }));

  add(new RoundedBoxGeometry(GAP * 2 + 2.9, 0.34, 2.36, boxSegs, 0.17), brass).position.y = -0.36;
  add(new RoundedBoxGeometry(GAP * 2 + 2.6, 0.2, 2.08, Math.max(2, boxSegs - 1), 0.1), leather).position.y = -0.2;
  // The strap runs off both ends and round the rail
  for (const s of [-1, 1]) {
    const strap = new THREE.CatmullRomCurve3([V(s * 3.4, -0.36), V(s * 4.5, -0.42), V(s * 5.5, -0.9), V(s * 6, -2)]);
    const beltSteps = tier === "low" ? 12 : 20;
    const geo = new THREE.TubeGeometry(strap, beltSteps, 1, 4);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * 0.85);
    // Flatten the tube into a belt
    const flat = strap.getSpacedPoints(beltSteps);
    for (let i = 0; i <= beltSteps; i++) {
      for (let j = 0; j <= 4; j++) {
        const k = i * 5 + j;
        const o = flat[i];
        p.setXYZ(k, o.x + (p.getX(k) - o.x) * 0.1, o.y + (p.getY(k) - o.y) * 0.1, p.getZ(k));
      }
    }
    geo.computeVertexNormals();
    add(geo, leather);
    for (const z of [-0.86, 0.86]) add(new THREE.SphereGeometry(0.1, studSegs, Math.max(6, studSegs - 2)), brass).position.set(s * 3.72, -0.2, z);
  }

  const red = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xd8262c, roughness: 0.32, metalness: 0.15, emissive: 0xff2a1f, emissiveIntensity: 0.1 }));
  const needleTailMat = createSurface(tracker, "iron", { color: 0xeceae6, metalness: 0.4 });
  const globes = [-1, 0, 1].map((side) => {
    const globe = new THREE.Group();
    globe.position.set(side * GAP, 0.72, 0);
    group.add(globe);
    add(new THREE.TorusGeometry(0.93, 0.13, torusRad, torusTub).rotateX(Math.PI / 2), brass, globe).position.y = -0.62;
    add(new THREE.CylinderGeometry(0.8, 0.86, 0.12, discSegs), brass, globe).position.y = -0.7;
    add(new THREE.CircleGeometry(0.79, discSegs).rotateX(-Math.PI / 2), card, globe).position.y = -0.63;
    add(new THREE.CylinderGeometry(0.025, 0.04, 0.6, tier === "low" ? 6 : 10), brass, globe).position.y = -0.33;

    const needle = new THREE.Group();
    globe.add(needle);
    const tip = red.clone();
    tracker.trackMat(tip);
    const cone = () => new THREE.ConeGeometry(0.17, 0.74, 4).scale(1, 1, 0.55).translate(0, 0.37, 0);
    add(cone().rotateX(-Math.PI / 2), tip, needle);
    add(cone().rotateX(Math.PI / 2), needleTailMat, needle);
    add(new THREE.SphereGeometry(0.095, studSegs, Math.max(6, studSegs - 2)), brass, needle);

    const uniforms = {
      uSky: { value: new THREE.Color() },
      uGlowColor: { value: new THREE.Color(0xffc24a) },
      uGlow: { value: 0 },
    };
    const glass = add(
      new THREE.SphereGeometry(1, glassW, glassH),
      tracker.trackMat(
        new THREE.ShaderMaterial({
          uniforms,
          vertexShader:
            "varying vec3 vN; varying vec3 vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }",
          fragmentShader: GLASS_FRAG,
          transparent: true,
          depthWrite: false,
        })
      ),
      globe
    );
    glass.renderOrder = 5;
    return {
      globe,
      needle,
      tip,
      uniforms,
      turn: side * -1.5,
      spin: 0,
      lit: 0,
      sx: 0,
      sy: 0,
      lastX: Number.NaN,
      lastY: Number.NaN,
    };
  });
  return { group, globes };
}

/** Moves an element with the 3D view without asking React to render. */
const place = (el: HTMLElement | null | undefined, x: number, y: number) => {
  if (el) el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
};

export function mountLogPose(
  host: HTMLElement,
  opts: {
    islands: string[];
    index: number;
    isDark: () => boolean;
    /** Links standing at each island's shore, and buttons over each globe. */
    ports: (i: number) => HTMLElement | null;
    dials: (i: number) => HTMLElement | null;
    onReady: () => void;
    onLost: () => void;
  }
): LogPoseHandle | null {
  if (!supportsWebGL()) return null;
  const tier = getPerfTier();
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: tier !== "low",
      powerPreference: tier === "high" ? "high-performance" : "default",
    });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { width: "100%", height: "100%", display: "block" });
  host.appendChild(canvas);

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tracker = new ResourceTracker();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 200);
  camera.rotation.order = "YXZ";
  scene.add(camera);

  const sun: [number, number, number] = [-0.7, 0.5, -1];
  const atmosphere = createAtmosphereState(tracker, "stream", sun);
  const sky = createSkyDome(tracker, atmosphere, 96);
  scene.add(sky.mesh);
  const ocean = createOcean(tracker, { y: 0, wakeRadius: 0, segments: 110, set: "stream", sun });
  ocean.uniforms.uDawn.value = 1;
  ocean.uniforms.uFogDensity.value = 0.012;
  scene.add(ocean.mesh);

  /* ---- Islands ---- */
  const loader = new THREE.TextureLoader();
  const blank = tracker.trackTex(new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1));
  blank.needsUpdate = true;
  let gone = false;
  const load = (url: string, tries = 3): Promise<THREE.Texture> =>
    new Promise<THREE.Texture>((done, fail) =>
      loader.load(url, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = tier === "low" ? 2 : 4;
        done(tracker.trackTex(t));
      }, undefined, fail)
    ).catch(async (error) => {
      // A dropped picture on a weak connection should not cost anyone the view
      if (tries < 2 || gone) throw error;
      await new Promise((r) => setTimeout(r, 600));
      return load(url, tries - 1);
    });
  const board = tracker.trackGeo(new THREE.PlaneGeometry(ISLE_W, ISLE_H).translate(0, ISLE_H * (RISE - 0.5), 0));
  const isles = opts.islands.map((name, i) => {
    const bearing = (i - (opts.islands.length - 1) / 2) * STEP;
    const uniforms = {
      uDay: { value: blank as THREE.Texture },
      uNight: { value: blank as THREE.Texture },
      uDark: { value: 0 },
      uLit: { value: 0 },
      uHaze: { value: atmosphere.haze },
    };
    const mesh = new THREE.Mesh(
      board,
      tracker.trackMat(
        new THREE.ShaderMaterial({
          uniforms,
          vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: ISLE_FRAG,
          transparent: true,
          depthWrite: false,
        })
      )
    );
    mesh.position.set(Math.sin(bearing) * RANGE * NEAR, EYE * (1 - NEAR), -Math.cos(bearing) * RANGE * NEAR);
    mesh.rotation.y = -bearing;
    mesh.scale.setScalar(NEAR);
    mesh.renderOrder = 1;
    scene.add(mesh);
    return { name, bearing, mesh, uniforms, lit: 0, sx: 0, sy: 0, lastX: Number.NaN, lastY: Number.NaN };
  });

  /* ---- The rail of the ship, with the Log Pose strapped to it ---- */
  const hand = new THREE.Group();
  camera.add(hand);
  const pose = createLogPose(tracker);
  pose.group.rotation.x = LEAN;
  hand.add(pose.group);
  const rail = new Fittings();
  rail.rod(V(-60, -1.55, -1), V(60, -1.55, -1), white, 0.62, 0.62, 24);
  rail.rod(V(-60, -3.1, -1), V(60, -3.1, -1), white, 0.22, 0.22, 12);
  for (let x = -57; x <= 57; x += 3.8) rail.rod(V(x, -6, -1), V(x, -1.6, -1), white, 0.26, 0.3, 14);
  hand.add(
    new THREE.Mesh(tracker.trackGeo(rail.bake()), createSurface(tracker, "paintedWood", { vertexColors: true, grain: "x", roughness: 0.55, detailBump: 0.004 }))
  );

  const hemi = new THREE.HemisphereLight(0xffffff, 0x2b6f86, 1);
  const key = new THREE.DirectionalLight(0xffffff, 3);
  key.position.set(-3.2, 7, 4.5);
  key.target.position.set(0, 0, 0);
  scene.add(hemi);
  hand.add(key, key.target);
  const lamp = new THREE.PointLight(0xffb648, 0, 0, 1.6);
  pose.group.add(lamp);
  lamp.position.set(0, 1.4, 0.8);

  const pipeline = createCinematicPipeline({
    renderer, scene, camera, sky: sky.mesh, keyLight: key,
    shadowRadius: 3, bloom: 0.2, vignette: 0.08, pixelFloor: 700_000,
  });

  const keyDay = new THREE.Color(0xfff2da);
  const keyNight = new THREE.Color(0xc4a4ff);
  const hemiDay = new THREE.Color(0xd8ecff);
  const hemiNight = new THREE.Color(0x7a5cc0);

  let w = 1, h = 1, ppu = 1, horizon = 0, shiftY = 0;
  let winW = window.innerWidth || 1;
  let lastLayoutW = 0, lastLayoutH = 0;
  let wide = true;
  let index = opts.index;
  let dark = opts.isDark() ? 1 : 0;
  let look = 0, pull = 0, glance = 0, glanceTo = 0;
  let elapsed = 3, last = 0, raf = 0;
  let burst = -1;
  let interactiveUntil = 0;
  let visible = true, lost = false, loaded = false, announced = false;

  const texture = async (night: boolean) => {
    const maps = await Promise.all(isles.map(({ name }) => load(`/textures/scene-sea-${name}${night ? "-night" : ""}.webp`)));
    if (gone) return maps.forEach((m) => m.dispose());
    maps.forEach((m, i) => (isles[i].uniforms[night ? "uNight" : "uDay"].value = m));
  };
  const has = { day: false, night: false };
  const ensure = async (night: boolean) => {
    const slot = night ? "night" : "day";
    if (has[slot]) return;
    has[slot] = true;
    await texture(night);
    wake();
  };
  ensure(opts.isDark()).then(
    () => { loaded = true; wake(); },
    () => { if (!gone) opts.onLost(); }
  );

  const layout = () => {
    winW = window.innerWidth || 1;
    const nw = Math.max(1, host.clientWidth);
    const nh = Math.max(1, host.clientHeight);
    if (nw === lastLayoutW && nh === lastLayoutH) return;
    lastLayoutW = nw;
    lastLayoutH = nh;
    w = nw;
    h = nh;
    // A phone on its side shows all three islands too, only smaller
    const short = h < 400;
    const squat = !short && h < 600;
    wide = w >= 960 || short;
    const across = short ? (w / h) * 21.5 : wide ? Math.max(w >= 1780 ? 45 : w >= 1280 ? 42.5 : 39.5, (w / h) * 18.5) : w >= 640 ? 25 : 13.9;
    ppu = w / across;
    // Leave the lower part of the view to the names, the globes and the rail
    horizon = h * (short ? 0.32 : squat ? 0.5 : wide ? Math.min(0.37, 0.315 + (h - 640) * 0.0003) : w >= 640 ? 0.46 : 0.5);
    shiftY = h / 2 - horizon;
    camera.aspect = w / h;
    camera.fov = radToDeg(2 * Math.atan(h / (2 * ppu) / RANGE));
    camera.setViewOffset(w, h, 0, shiftY, w, h);
    pipeline.setSize(w, h);
    const r = short ? 25 : squat ? 34 : clamp(w * 0.105, 40, wide ? 50 : 46);
    const unit = (ppu * RANGE) / REACH;
    hand.scale.setScalar(r / unit);
    hand.userData.y = -(h - r * (short ? 1.4 : wide ? 1.6 : 1.85) + shiftY - h / 2) / unit;
    hand.position.set(0, hand.userData.y, -REACH);
    for (let i = 0; i < isles.length; i++) {
      isles[i].lastX = Number.NaN;
      isles[i].lastY = Number.NaN;
    }
    for (let i = 0; i < pose.globes.length; i++) {
      pose.globes[i].lastX = Number.NaN;
      pose.globes[i].lastY = Number.NaN;
    }
  };

  const p = new THREE.Vector3();

  const draw = (dt: number) => {
    const still = motion.matches;
    const night = opts.isDark();
    const ready = night ? isles[0].uniforms.uNight.value !== blank : isles[0].uniforms.uDay.value !== blank;
    if (!ready) ensure(night).catch(() => undefined);
    const want = ready ? Number(night) : dark;
    if (Math.abs(dark - want) > 0.01) {
      interactiveUntil = performance.now() + 900;
    }
    dark = still ? want : damp(dark, want, 4, dt);
    atmosphere.apply(1, dark);
    sky.uniforms.uTime.value = elapsed;
    ocean.uniforms.uTime.value = elapsed * 0.62;
    ocean.uniforms.uDark.value = dark;
    ocean.uniforms.uAmp.value = 0.34 + dark * 0.08;
    pipeline.setMood(1, dark);
    key.color.lerpColors(keyDay, keyNight, dark);
    key.intensity = lerp(3, 1.7, dark);
    hemi.color.lerpColors(hemiDay, hemiNight, dark);
    hemi.intensity = lerp(0.9, 0.7, dark);

    const chosen = isles[index];
    const dash = burst < 0 ? 0 : clamp(burst / DASH, 0, 1);
    const rush = dash * dash * dash;
    const turn = wide && burst < 0 ? chosen.bearing * 0.05 : chosen.bearing;
    if (Math.abs(look - turn) > 0.002 || Math.abs(pull) > 0.001) {
      interactiveUntil = performance.now() + 900;
    }
    look = still ? turn : damp(look, turn, burst < 0 ? 5 : 9, dt);
    glance = damp(glance, glanceTo, 3, dt);
    camera.rotation.y = -(look + pull * STEP + (wide ? glance * 0.035 : 0));
    const sway = still ? 0 : 1;
    camera.rotation.z = Math.sin(elapsed * 0.7) * 0.006 * sway + (burst < 0 ? 0 : Math.sin(burst * 46) * 0.012 * dash);
    // Sinks back on its haunches, then goes
    const lunge = burst < 0 ? 0 : rush * 11.5 - Math.sin(Math.min(1, dash * 2.6) * Math.PI) * 0.9;
    camera.position.set(Math.sin(chosen.bearing) * lunge, EYE + Math.sin(elapsed * 0.9) * 0.07 * sway + rush * 1.2, -Math.cos(chosen.bearing) * lunge);
    hand.position.y = hand.userData.y - rush * 2.6 + Math.sin(elapsed * 0.9 + 1) * 0.012 * sway;
    hand.rotation.z = Math.sin(elapsed * 0.7 + 0.6) * 0.012 * sway;
    camera.updateMatrixWorld(true);

    for (let i = 0; i < isles.length; i++) {
      const isle = isles[i];
      isle.lit = still ? Number(i === index) : damp(isle.lit, Number(i === index), 7, dt);
      isle.uniforms.uLit.value = isle.lit;
      isle.uniforms.uDark.value = dark;
      isle.mesh.scale.setScalar(NEAR * (1 + isle.lit * 0.055));
      p.copy(isle.mesh.position).project(camera);
      isle.sx = (p.x * 0.5 + 0.5) * w;
      isle.sy = (-p.y * 0.5 + 0.5) * h;
    }

    for (let i = 0; i < pose.globes.length; i++) {
      const g = pose.globes[i];
      g.lit = still ? Number(i === index) : damp(g.lit, Number(i === index), 8, dt);
      g.uniforms.uGlow.value = g.lit * lerp(1, 0.6, dark) * (0.75 + Math.sin(elapsed * 3) * 0.12 * sway);
      (g.uniforms.uSky.value as THREE.Color).copy(atmosphere.skyColor).lerp(atmosphere.haze, 0.5);
      g.tip.emissiveIntensity = 0.12 + g.lit * lerp(0.55, 1, dark);
      g.globe.getWorldPosition(p).project(camera);
      g.sx = (p.x * 0.5 + 0.5) * w;
      g.sy = (-p.y * 0.5 + 0.5) * h;
      // Magnetism, not machinery: overshoot, tremble, settle
      const aim = -Math.atan2(isles[i].sx - g.sx, h * 0.42);
      if (still) g.turn = aim;
      else {
        g.spin += ((aim - g.turn) * 52 - g.spin * 4.6) * dt;
        g.turn += g.spin * dt;
      }
      g.needle.rotation.y = g.turn + Math.sin(elapsed * (11 + i * 3)) * 0.012 * (1 + g.lit * 2 + dash * 14) * sway;
      g.needle.rotation.x = Math.sin(elapsed * 1.7 + i * 2) * 0.035 * sway;
      g.needle.position.y = Math.sin(elapsed * 1.3 + i) * 0.015 * sway;
    }
    lamp.position.x = damp(lamp.position.x, (index - 1) * GAP, 8, dt);
    lamp.intensity = lerp(0.3, 1.1, dark);

    const drawn = pipeline.render(dt) && loaded;
    // The links belong to the painted sea until the live one is on screen
    if (drawn && burst < 0) {
      for (let i = 0; i < isles.length; i++) {
        const isle = isles[i];
        if (Math.abs(isle.sx - isle.lastX) >= 0.1 || Math.abs(isle.sy - isle.lastY) >= 0.1 || Number.isNaN(isle.lastX)) {
          isle.lastX = isle.sx;
          isle.lastY = isle.sy;
          place(opts.ports(i), isle.sx, isle.sy);
        }
      }
      for (let i = 0; i < pose.globes.length; i++) {
        const g = pose.globes[i];
        if (Math.abs(g.sx - g.lastX) >= 0.1 || Math.abs(g.sy - g.lastY) >= 0.1 || Number.isNaN(g.lastX)) {
          g.lastX = g.sx;
          g.lastY = g.sy;
          place(opts.dials(i), g.sx, g.sy);
        }
      }
    }
    if (drawn && !announced) {
      announced = true;
      opts.onReady();
    }
  };

  const tick = (now: number) => {
    raf = 0;
    if ((!visible && announced) || document.hidden || lost || gone) return;
    const frameInterval = getAmbientFrameIntervalMs();
    if (
      announced &&
      !motion.matches &&
      burst < 0 &&
      frameInterval > 0 &&
      now > interactiveUntil &&
      now - last < frameInterval
    ) {
      raf = requestAnimationFrame(tick);
      return;
    }
    const dt = clamp((now - last) / 1000, 0.001, 0.05);
    last = now;
    if (!motion.matches || !announced) raf = requestAnimationFrame(tick);
    if (!motion.matches) elapsed += dt * (burst < 0 ? 1 : 1 + burst * 5);
    if (burst >= 0) burst += dt;
    draw(dt);
  };
  function wake() {
    interactiveUntil = performance.now() + 900;
    if (raf || (!visible && announced) || document.hidden || lost || gone) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  const resize = new ResizeObserver(() => {
    layout();
    wake();
  });
  resize.observe(host);
  const io = new IntersectionObserver((entries) => {
    const entry = entries.at(-1);
    visible = Boolean(entry?.isIntersecting);
    wake();
  });
  io.observe(host);
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType === "mouse") {
      glanceTo = e.clientX / winW - 0.5;
      interactiveUntil = performance.now() + 900;
    }
  };
  const release = () =>
    isles.forEach((_, i) => {
      for (const el of [opts.ports(i), opts.dials(i)]) if (el) el.style.transform = "";
    });
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    announced = false;
    release();
    opts.onLost();
  };
  const onRestored = () => {
    lost = false;
    wake();
  };
  window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", wake);
  motion.addEventListener("change", wake);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  layout();
  look = wide ? 0 : isles[index].bearing;
  wake();

  return {
    wake,
    select: (next) => {
      // Hand a swipe over to the camera without a jump
      look += pull * STEP;
      pull = 0;
      if (next !== index) pose.globes[next].spin += 7;
      index = next;
      wake();
    },
    drag: (turn) => {
      pull = turn;
      wake();
    },
    launch: (next) => {
      index = next;
      pull = 0;
      burst = 0;
      wake();
    },
    dispose: () => {
      gone = true;
      release();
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
