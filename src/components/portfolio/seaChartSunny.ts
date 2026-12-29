import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import { createReynardFoxShip } from "@/lib/render3d/reynardShip";
import { ResourceTracker, supportsWebGL } from "./nakama-mockups/goingMerry3DKit";

/** The chart already moves the ship and its wake. Only redraw the miniature
 * when the heading or light changes, never for a simple scroll translation. */
export function mountChartSunny(host: HTMLElement) {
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
  let angle = -1;
  let lastHeading = 2.24;
  let night: boolean | undefined;
  let drawFn: (heading: number, dark: boolean) => void = () => {};
  const ship = createReynardFoxShip(tracker, {
    onTextureReady: () => {
      angle = -1;
      drawFn(lastHeading, !!night);
    },
  });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-7.35, 7.35, 8.9, -8.9, 0.1, 80);
  camera.position.set(0, 12.5, 33);
  camera.lookAt(0, 4.35, 0);
  const key = new THREE.DirectionalLight(0xffefdb, 2.7);
  const rim = new THREE.DirectionalLight(0xffdfad, 2.2);
  const sky = new THREE.HemisphereLight(0xf1f9ff, 0xc1d9ff, 1.9);
  key.position.set(-6, 11, 10);
  rim.position.set(7, 9, -5);
  scene.add(ship.group, key, rim, sky);

  const draw = (heading: number, dark: boolean) => {
    lastHeading = heading;
    if (night === dark && Math.abs(heading - angle) < (small ? 0.055 : 0.024)) return;
    angle = heading;
    ship.group.rotation.y = -angle;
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
  drawFn = draw;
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
