import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { getCanvasDpr, getDetailTier } from "@/lib/perfProfile";
import { createGlobe, globeParts } from "@/lib/render3d/logPoseGlobe";
import { createSurface } from "@/lib/render3d/surfaces";
import { ResourceTracker, supportsWebGL } from "./nakama-mockups/goingMerry3DKit";

const { damp, lerp, clamp } = THREE.MathUtils;

/** How far above the water the reader's eye is. Rings on the sea are squashed by the same angle. */
const RAISE = 0.92;
export const SEA_SQUASH = Math.sin(RAISE);
const LID = 2.25;

export interface AdriftPose {
  /** `heading` is in radians clockwise from "away from you"; `sure` is 0 to 1, how certain the needle is. */
  render: (frame: { dt: number; time: number; heading: number; sure: number; dark: boolean; still: boolean; kick: number }) => void;
  resize: () => void;
  dispose: () => void;
}

/** A plank cut to the round of a barrel lid. */
function plank(x0: number, x1: number, r: number, depth: number) {
  const shape = new THREE.Shape();
  const edge = (x: number) => Math.sqrt(Math.max(0, r * r - x * x));
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const x = lerp(x0, x1, i / steps);
    if (i) shape.lineTo(x, edge(x));
    else shape.moveTo(x, edge(x));
  }
  for (let i = steps; i >= 0; i--) {
    const x = lerp(x0, x1, i / steps);
    shape.lineTo(x, -edge(x));
  }
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 2 }).rotateX(-Math.PI / 2);
}

/** Three strands twisted round the rim. */
function twistedRope(radius: number, thick: number) {
  const geo = new THREE.TorusGeometry(radius, thick, 14, 300);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const round = Math.atan2(y, x);
    const out = Math.hypot(x, y) - radius;
    const lay = Math.atan2(z, out) * 3 + round * 66;
    const swell = 0.84 + 0.2 * Math.abs(Math.sin(lay / 2));
    p.setXYZ(i, Math.cos(round) * (radius + out * swell), Math.sin(round) * (radius + out * swell), z * swell);
  }
  geo.computeVertexNormals();
  return geo.rotateX(Math.PI / 2);
}

/** A belt laid flat over the lid and down past both edges. */
function belt(width: number) {
  const geo = new THREE.BoxGeometry(6.2, 0.1, width, 48, 1, 1);
  const p = geo.attributes.position;
  const flat = LID - 0.12, bend = 0.3;
  for (let i = 0; i < p.count; i++) {
    const side = Math.sign(p.getX(i));
    const run = Math.abs(p.getX(i));
    const lift = p.getY(i);
    if (run <= flat) continue;
    const turn = Math.min(Math.PI / 2, (run - flat) / bend);
    const drop = Math.max(0, run - flat - (bend * Math.PI) / 2);
    p.setX(i, side * (flat + Math.sin(turn) * (bend + lift)));
    p.setY(i, Math.cos(turn) * (bend + lift) - bend - drop);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * A lone Log Pose, strapped to a barrel lid and left floating. Draws on a clear
 * canvas over the live sea, and leaves all timing to the section's own loop.
 */
export function mountAdriftPose(host: HTMLElement, opts: { onLost: () => void; onRestored: () => void }): AdriftPose | null {
  if (!supportsWebGL()) return null;
  const tier = getDetailTier();
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: tier === "high" ? "high-performance" : "default" });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  host.appendChild(canvas);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = tier !== "low";
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const tracker = new ResourceTracker();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 60);
  const far = 15.8;
  camera.position.set(0, Math.sin(RAISE) * far, Math.cos(RAISE) * far);
  camera.lookAt(0, 0.42, 0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = env.texture;

  const float = new THREE.Group();
  scene.add(float);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y = 0) => {
    const mesh = new THREE.Mesh(tracker.trackGeo(geo), mat);
    mesh.position.y = y;
    mesh.castShadow = mesh.receiveShadow = true;
    float.add(mesh);
    return mesh;
  };
  const brass = createSurface(tracker, "brass", { color: 0xe0a444, detailBump: 0.002 });
  const leather = createSurface(tracker, "leather", { color: 0x7a3f22, detailBump: 0.006 });
  const iron = createSurface(tracker, "iron", { color: 0x59565c });
  const rope = createSurface(tracker, "rope", { color: 0xa87c48 });
  const woods = [0xa4652f, 0x8f5326, 0xb0723a].map((color) => createSurface(tracker, "wood", { color, grain: "z" }));

  const planks = 7;
  for (let i = 0; i < planks; i++) {
    const w = (LID * 2) / planks;
    add(plank(-LID + i * w + 0.055, -LID + (i + 1) * w - 0.055, LID, 0.34), woods[(i * 2) % 3], -0.42);
  }
  add(new THREE.CylinderGeometry(LID - 0.05, LID - 0.05, 0.2, 48), createSurface(tracker, "wood", { color: 0x3a1f10 }), -0.36);
  add(new THREE.CylinderGeometry(LID + 0.07, LID + 0.07, 0.3, 64, 1, true), iron, -0.3);
  add(twistedRope(LID + 0.1, 0.17), rope, -0.02);
  add(belt(1.8), leather, 0.03);
  for (const x of [-1.98, 1.98]) for (const z of [-0.62, 0.62]) add(new THREE.SphereGeometry(0.085, 14, 10), brass, 0.07).position.set(x, 0.08, z);
  // A stepped brass seat, screwed down at four corners
  add(new THREE.CylinderGeometry(1.72, 1.8, 0.16, 56), brass, 0.14);
  add(new THREE.TorusGeometry(1.7, 0.09, 12, 64).rotateX(Math.PI / 2), brass, 0.22);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    add(new THREE.SphereGeometry(0.1, 14, 10).scale(1, 0.6, 1), iron).position.set(Math.cos(a) * 1.5, 0.23, Math.sin(a) * 1.5);
  }

  const { globe, needle, tip, uniforms, glass } = createGlobe(tracker, globeParts(tracker, brass));
  globe.position.y = 1.05;
  globe.traverse((o) => { o.castShadow = o.receiveShadow = o !== glass; });
  const pose = new THREE.Group();
  pose.add(globe);
  pose.scale.setScalar(1.56);
  pose.position.y = -0.3;
  float.add(pose);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x2b7f9a, 1);
  const key = new THREE.DirectionalLight(0xffffff, 3);
  key.position.set(-4, 9, 3.4);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(tier === "high" ? 1024 : 512);
  key.shadow.radius = 3;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 2, far: 18 });
  const lamp = new THREE.PointLight(0xffb648, 0, 0, 1.5);
  lamp.position.set(0, 1.9, 0.9);
  float.add(lamp);
  scene.add(hemi, key);
  const keyDay = new THREE.Color(0xfff2da), keyNight = new THREE.Color(0xb9a4ff);
  const hemiDay = new THREE.Color(0xe2f3ff), hemiNight = new THREE.Color(0x6d62c0);
  const skyDay = new THREE.Color(0xc9ecf7), skyNight = new THREE.Color(0x6f7fd0);

  let night = -1, sureNow = 0, lost = false, size = 0;
  const resize = () => {
    const next = host.clientWidth;
    if (!next || next === size) return;
    size = next;
    renderer.setPixelRatio(getCanvasDpr(tier === "low" ? 1.25 : 2));
    renderer.setSize(size, size, false);
  };
  resize();

  const handleLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    opts.onLost();
  };
  const handleRestored = () => {
    lost = false;
    opts.onRestored();
  };
  canvas.addEventListener("webglcontextlost", handleLost);
  canvas.addEventListener("webglcontextrestored", handleRestored);

  return {
    resize,
    render: ({ dt, time, heading, sure, dark, still, kick }) => {
      if (lost || !size) return;
      night = night < 0 || still ? Number(dark) : damp(night, Number(dark), 4, dt);
      sureNow = still ? sure : damp(sureNow, sure, 9, dt);
      key.color.lerpColors(keyDay, keyNight, night);
      key.intensity = lerp(3.1, 1.5, night);
      hemi.color.lerpColors(hemiDay, hemiNight, night);
      hemi.intensity = lerp(1, 0.75, night);
      scene.environmentIntensity = lerp(0.62, 0.3, night);
      uniforms.uSky.value.lerpColors(skyDay, skyNight, night);
      uniforms.uGlow.value = sureNow * 0.4 + night * 0.18;
      tip.emissiveIntensity = 0.1 + night * 0.25 + sureNow * 0.22;
      lamp.intensity = night * 5 + sureNow * lerp(1.5, 5, night);

      const sway = still ? 0 : 1 + clamp(kick, 0, 1) * 2.2;
      float.position.y = Math.sin(time * 1.3) * 0.055 * sway;
      float.rotation.set(Math.sin(time * 1.05 + 0.8) * 0.034 * sway, Math.sin(time * 0.23) * 0.1 * Math.min(1, sway), Math.sin(time * 0.9) * 0.04 * sway);
      // The needle holds its heading however the lid turns under it
      needle.rotation.y = -heading - float.rotation.y + (still ? 0 : Math.sin(time * 13) * (0.012 + sureNow * 0.03));
      needle.rotation.x = still ? 0 : Math.sin(time * 1.7) * 0.05;
      renderer.render(scene, camera);
    },
    dispose: () => {
      canvas.removeEventListener("webglcontextlost", handleLost);
      canvas.removeEventListener("webglcontextrestored", handleRestored);
      env.dispose();
      key.shadow.map?.dispose();
      tracker.disposeAll();
      scene.clear();
      renderer.dispose();
      if (!lost) renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
