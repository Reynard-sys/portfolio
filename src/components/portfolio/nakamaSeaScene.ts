import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import { createAtmosphereState, createOcean, createSkyDome, sampleOceanWave } from "@/lib/render3d/atmosphere";
import { DECK_HALF, DECK_BEAM, deckEdge } from "@/lib/render3d/merryDeck";
import { createReynardDeck, createReynardMast } from "@/lib/render3d/reynardShip";
import { createCinematicPipeline } from "@/lib/render3d/pipeline";
import { ResourceTracker } from "./nakama-mockups/goingMerry3DKit";
import type { RingView } from "./nakamaRing";

const { lerp } = THREE.MathUtils;
const SEA = -2;
const EYE = 4.9;
const CAMERA_Z = 10;
const MAST_Z = -7;
/** How far the mast stands above the ship in the hero, so there is headroom under the sail. */
const RAISED = 0.5;
const YARD = 8.4 + RAISED;
const FOOT = 3.1 + RAISED;
const SAIL_W = 9.3;

export interface Point {
  x: number;
  y: number;
}

export interface NakamaSea {
  resize: (view: RingView) => void;
  /** Draws one frame. Returns false until the first one is on screen. */
  draw: (frame: { dt: number; time: number; still: boolean; dark: boolean; lean: number; look: number }) => boolean;
  /** Ends of the Merry's yard on the page, left then right, where the crew's lines are made fast. */
  yardarms: () => [Point, Point];
  dispose: () => void;
}

/** The Merry's deck, mast and mainsail under way on the open sea, seen by someone standing on board. */
export function mountNakamaSea(
  host: HTMLElement,
  opts: { dark: boolean; wide: boolean; onLost: () => void; onRestored: () => void }
): NakamaSea | null {
  if (typeof window === "undefined" || !window.WebGLRenderingContext) return null;
  const tier = getDetailTier();
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: tier !== "low",
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { width: "100%", height: "100%", display: "block" });
  host.appendChild(canvas);

  const tracker = new ResourceTracker();
  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0xffffff, 0.006);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.3, 200);

  // Low over the open water beside the sail, away from the heading
  const sun: [number, number, number] = opts.wide ? [0.44, 0.23, -1] : [0.2, 0.3, -1];
  const atmosphere = createAtmosphereState(tracker, "voyage", sun);
  const sky = createSkyDome(tracker, atmosphere, 96);
  scene.add(sky.mesh);
  const sea = createOcean(tracker, {
    y: SEA,
    wakeRadius: 0,
    segments: tier === "low" ? 56 : tier === "medium" ? 80 : 110,
    sun,
  });
  sea.uniforms.uDawn.value = 1;
  sea.uniforms.uFogDensity.value = 0.011;
  // Bow toward the reader, so the wake opens out to the horizon
  sea.uniforms.uShip.value.set(DECK_HALF, DECK_BEAM + 0.3, -Math.PI / 2, 1);
  scene.add(sea.mesh);

  const ship = new THREE.Group();
  const deck = createReynardDeck(tracker);
  const mast = createReynardMast(tracker, {
    foot: -RAISED,
    sheet: (s) => new THREE.Vector3(2.4, 0.9 - RAISED, s * deckEdge(MAST_Z + 2.4)),
    shroud: (i, s) => {
      const aft = -0.5 - i * 0.62;
      return new THREE.Vector3(aft, 0.95 - RAISED, s * (deckEdge(MAST_Z + aft) + 0.05));
    },
  });
  mast.group.position.set(0, RAISED, MAST_Z);
  mast.group.rotation.y = -Math.PI / 2 + 0.12;
  ship.add(deck.group, mast.group);
  scene.add(ship);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x1d4a58, 0.7);
  const key = new THREE.DirectionalLight(0xffffff, 3);
  key.position.set(-8, 15, 14);
  const rim = new THREE.DirectionalLight(0xffffff, 2);
  scene.add(hemi, key, rim);

  const pipeline = createCinematicPipeline({
    renderer,
    scene,
    camera,
    sky: sky.mesh,
    keyLight: key,
    shadowRadius: 13,
    bloom: 0.16,
    vignette: 0.1,
    pixelFloor: tier === "low" ? 320_000 : tier === "medium" ? 520_000 : 700_000,
  });

  const keyDay = new THREE.Color(0xfff0d2);
  const keyNight = new THREE.Color(0xc9a2ff);
  const hemiDay = new THREE.Color(0xd8e8ff);
  const hemiNight = new THREE.Color(0x7a5cc0);
  const aim = new THREE.Vector3();
  let dark = opts.dark ? 1 : 0;
  let heel = 0;
  let glance = 0;
  let shown = false;
  let size = { width: 1, height: 1 };
  const tips = [-1, 1].map((s) => ({
    local: new THREE.Vector3(0.24 + s * 0.96, 8.4, -s * 4.58),
    at: { x: 0, y: 0 },
    p: new THREE.Vector3(),
  }));
  let lost = false;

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
    resize: ({ width, height, sail }) => {
      // Fit the mainsail into the gap the page leaves for it
      const ppu = Math.min((sail.bottom - sail.top) / (YARD - FOOT), sail.maxWidth / SAIL_W);
      const top = Math.max(sail.top, sail.bottom - ppu * (YARD - FOOT));
      const horizon = top + (YARD - EYE) * ppu;
      mast.flag.visible = top - ppu * 2.6 > sail.clear;
      camera.aspect = width / height;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / (2 * ppu * (CAMERA_Z - MAST_Z))));
      // Lens shift keeps the mast upright wherever it stands
      camera.setViewOffset(width, height, width / 2 - sail.x, height / 2 - horizon, width, height);
      pipeline.setSize(width, height);
      size = { width, height };
    },
    draw: ({ dt, time, still, dark: wantDark, lean, look }) => {
      if (lost) return false;
      const ease = (rate: number) => (still ? 1 : 1 - Math.exp(-rate * dt));
      dark += ((wantDark ? 1 : 0) - dark) * ease(4);
      heel += (lean - heel) * ease(3);
      glance += (look - glance) * ease(2.5);

      atmosphere.apply(1, dark);
      sky.uniforms.uTime.value = time;
      const amp = 0.44 + dark * 0.1;
      sea.uniforms.uTime.value = time * 0.62;
      sea.uniforms.uDark.value = dark;
      sea.uniforms.uAmp.value = amp;
      fog.color.copy(atmosphere.haze);
      key.color.lerpColors(keyDay, keyNight, dark);
      key.intensity = lerp(3.1, 1.7, dark);
      hemi.color.lerpColors(hemiDay, hemiNight, dark);
      hemi.intensity = lerp(0.75, 0.55, dark);
      rim.color.copy(atmosphere.sunColor);
      rim.position.copy(atmosphere.sunDir).multiplyScalar(30);
      rim.intensity = lerp(2.4, 3.6, dark);
      pipeline.setMood(1, dark);

      const wave = sampleOceanWave(0, 0, time * 0.62, amp);
      ship.position.y = wave.y * 0.5;
      ship.rotation.z = wave.roll * 0.45 + heel * 0.05;
      ship.rotation.x = wave.pitch * 0.4;
      mast.update(time);
      mast.setNight(dark);
      deck.setNight(dark, 1 + 0.07 * Math.sin(time * 7.3) * Math.sin(time * 3.1));

      // On board, so the view rides most of the ship's motion and the horizon does the tilting
      camera.position.set(glance * 0.9, EYE + ship.position.y * 0.8, CAMERA_Z);
      aim.set(glance * 0.35, camera.position.y, MAST_Z);
      camera.up.set(-Math.sin(ship.rotation.z * 0.6), Math.cos(ship.rotation.z * 0.6), 0);
      camera.lookAt(aim);

      ship.updateMatrixWorld(true);
      camera.updateMatrixWorld();
      for (const tip of tips) {
        mast.group.localToWorld(tip.p.copy(tip.local)).project(camera);
        tip.at.x = ((tip.p.x + 1) / 2) * size.width;
        tip.at.y = ((1 - tip.p.y) / 2) * size.height;
      }

      if (pipeline.render(dt)) shown = true;
      return shown;
    },
    yardarms: () => (tips[0].at.x < tips[1].at.x ? [tips[0].at, tips[1].at] : [tips[1].at, tips[0].at]),
    dispose: () => {
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      scene.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) obj.dispose();
      });
      pipeline.dispose();
      tracker.disposeAll();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
