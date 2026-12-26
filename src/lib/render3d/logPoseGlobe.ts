import * as THREE from "three";
import { getDetailTier } from "@/lib/perfProfile";
import type { ResourceTracker } from "@/components/portfolio/nakama-mockups/goingMerry3DKit";
import { createSurface } from "./surfaces";

/** One glass globe of a Log Pose: brass seat, printed card, floating needle. Radius 1, needle at the origin. */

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
  map.anisotropy = getDetailTier() === "low" ? 2 : 4;
  return map;
}

/** Materials every globe on one instrument shares. */
export function globeParts(tracker: ResourceTracker, brass: THREE.Material) {
  return {
    brass,
    card: tracker.trackMat(new THREE.MeshStandardMaterial({ map: paintDial(tracker), roughness: 0.8 })),
    red: new THREE.MeshStandardMaterial({ color: 0xd8262c, roughness: 0.32, metalness: 0.15, emissive: 0xff2a1f, emissiveIntensity: 0.1 }),
    tail: createSurface(tracker, "iron", { color: 0xeceae6, metalness: 0.4 }),
  };
}

export function createGlobe(tracker: ResourceTracker, { brass, card, red, tail }: ReturnType<typeof globeParts>) {
  const tier = getDetailTier();
  const pick = (high: number, medium: number, low: number) => (tier === "high" ? high : tier === "medium" ? medium : low);
  const discSegs = pick(48, 36, 28);
  const studSegs = pick(14, 10, 8);
  const globe = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = globe) => {
    const mesh = new THREE.Mesh(tracker.trackGeo(geo), mat);
    parent.add(mesh);
    return mesh;
  };
  add(new THREE.TorusGeometry(0.93, 0.13, pick(14, 12, 10), pick(56, 42, 32)).rotateX(Math.PI / 2), brass).position.y = -0.62;
  add(new THREE.CylinderGeometry(0.8, 0.86, 0.12, discSegs), brass).position.y = -0.7;
  add(new THREE.CircleGeometry(0.79, discSegs).rotateX(-Math.PI / 2), card).position.y = -0.63;
  add(new THREE.CylinderGeometry(0.025, 0.04, 0.6, tier === "low" ? 6 : 10), brass).position.y = -0.33;

  const needle = new THREE.Group();
  globe.add(needle);
  const tip = tracker.trackMat(red.clone());
  const cone = () => new THREE.ConeGeometry(0.17, 0.74, 4).scale(1, 1, 0.55).translate(0, 0.37, 0);
  add(cone().rotateX(-Math.PI / 2), tip, needle);
  add(cone().rotateX(Math.PI / 2), tail, needle);
  add(new THREE.SphereGeometry(0.095, studSegs, Math.max(6, studSegs - 2)), brass, needle);

  const uniforms = {
    uSky: { value: new THREE.Color() },
    uGlowColor: { value: new THREE.Color(0xffc24a) },
    uGlow: { value: 0 },
  };
  const glass = add(
    new THREE.SphereGeometry(1, pick(48, 32, 24), pick(32, 24, 18)),
    tracker.trackMat(
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader:
          "varying vec3 vN; varying vec3 vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }",
        fragmentShader: GLASS_FRAG,
        transparent: true,
        depthWrite: false,
      })
    )
  );
  glass.renderOrder = 5;
  return { globe, needle, tip, uniforms, glass };
}
