import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import { createReynardFoxShip } from "@/lib/render3d/reynardShip";
import { ResourceTracker, supportsWebGL } from "./nakama-mockups/goingMerry3DKit";

/** How the miniature is framed, in ship units. Coup de Burst lands on the same view. */
export const CHART_VIEW = { width: 13.2, height: 16, middle: 5.1, eye: 12.5, back: 33 } as const;

/** The chart already moves the ship and its wake. Only redraw the miniature
 * when the heading or light changes, never for a simple scroll translation. */
export function mountChartShip(host: HTMLElement) {
  if (!supportsWebGL()) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  } catch {
    return null;
  }
  const small = getDetailTier() === "low";
  renderer.setSize(small ? 264 : 396, small ? 320 : 480, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const canvas = renderer.domElement;
  const tracker = new ResourceTracker();
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(
    -CHART_VIEW.width / 2, CHART_VIEW.width / 2, CHART_VIEW.height / 2, -CHART_VIEW.height / 2, 0.1, 80
  );
  camera.position.set(0, CHART_VIEW.eye, CHART_VIEW.back);
  camera.lookAt(0, CHART_VIEW.middle, 0);
  const key = new THREE.DirectionalLight(0xffefdb, 2.6);
  const rim = new THREE.DirectionalLight(0xffdfad, 2.2);
  const sky = new THREE.HemisphereLight(0xf1f9ff, 0xc1d9ff, 1.9);
  key.position.set(-6, 11, 10);
  rim.position.set(7, 9, -5);
  let angle = -1, night: boolean | undefined;
  // The Jolly Roger arrives after the hull, so draw again once it is on the sail
  const ship = createReynardFoxShip(tracker, {
    onTextureReady: () => {
      if (night !== undefined && host.contains(canvas)) renderer.render(scene, camera);
    },
  });
  ship.update(0.6);
  scene.add(ship.group, key, rim, sky);

  const draw = (heading: number, dark: boolean) => {
    if (night === dark && Math.abs(heading - angle) < (small ? 0.055 : 0.024)) return;
    angle = heading;
    ship.group.rotation.y = -angle;
    host.dataset.heading = angle.toFixed(3);
    if (night !== dark) {
      night = dark;
      ship.setNight(dark ? 1 : 0);
      key.color.set(dark ? 0xb5bcff : 0xffefdb);
      rim.color.set(dark ? 0xffaa67 : 0xffdfad);
      sky.color.set(dark ? 0xb1c7ff : 0xf1f9ff);
      sky.intensity = dark ? 1.32 : 1.9;
    }
    renderer.render(scene, camera);
  };
  const lost = () => { delete host.dataset.ready; };
  const restored = () => {
    const heading = angle;
    angle = -1;
    draw(heading, !!night);
    host.dataset.ready = "";
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);
  host.appendChild(canvas);
  host.dataset.ready = "";
  return {
    draw,
    dispose() {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      canvas.remove();
      lost();
      tracker.disposeAll();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
