import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getDetailTier } from "@/lib/perfProfile";
import {
  createAtmosphereState,
  createOcean,
  createSkyDome,
  sampleOceanWave,
} from "@/lib/render3d/atmosphere";
import { createKnockUpStream } from "@/lib/render3d/knockUpStream";
import { createCinematicPipeline } from "@/lib/render3d/pipeline";
import { createSurface } from "@/lib/render3d/surfaces";
import {
  ResourceTracker,
  createCelBarrelLidTexture,
  createCelBarrelSideTexture,
} from "./nakama-mockups/goingMerry3DKit";
import {
  ABOVE,
  BELOW,
  CAMERA_Z,
  EYE,
  FRONT,
  NOTE_W,
  horizonY,
  type HelixView,
  type NotePose,
} from "./commentHelix";

const { lerp } = THREE.MathUtils;
const MAX_PAPERS = BELOW + ABOVE + 1;

export interface SeaPaper {
  pose: NotePose;
  accent: string;
}

export interface CommentsSea {
  resize: (view: HelixView) => void;
  /** Draws one frame. Returns false until the first one is on screen. */
  draw: (frame: { dt: number; time: number; still: boolean; dark: boolean; surge: number; papers: SeaPaper[] }) => boolean;
  dispose: () => void;
}

/** Rounded sheet with 0..1 texture coordinates. */
function sheetGeometry(curveSegments: number) {
  const w = NOTE_W / 2;
  const h = 0.5;
  const rx = 0.075;
  const ry = rx / (NOTE_W * 1.06);
  const s = new THREE.Shape();
  s.moveTo(-w + rx, -h);
  s.lineTo(w - rx, -h);
  s.quadraticCurveTo(w, -h, w, -h + ry);
  s.lineTo(w, h - ry);
  s.quadraticCurveTo(w, h, w - rx, h);
  s.lineTo(-w + rx, h);
  s.quadraticCurveTo(-w, h, -w, h - ry);
  s.lineTo(-w, -h + ry);
  s.quadraticCurveTo(-w, -h, -w + rx, -h);
  const geo = new THREE.ShapeGeometry(s, curveSegments);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / NOTE_W + 0.5, uv.getY(i) + 0.5);
  return geo;
}

/** Back of a note: a compass rose, tinted by each comment's own colour. */
function drawBack(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#d9d9d9";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.strokeRect(22, 22, w - 44, h - 44);
  ctx.translate(w / 2, h / 2);
  ctx.lineWidth = 4;
  [70, 104].forEach((r) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 8; i++) {
    const long = i % 2 === 0;
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(0, long ? -136 : -86);
    ctx.lineTo(long ? 19 : 12, long ? -19 : -28);
    ctx.lineTo(long ? -19 : -12, long ? -19 : -28);
    ctx.fill();
    ctx.restore();
  }
}

/** Written side as seen from far off, before a note comes round as real text. */
function drawFront(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#fdf6e6";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#5b4e7a";
  ctx.beginPath();
  ctx.arc(66, 70, 30, 0, Math.PI * 2);
  ctx.fill();
  const line = (x: number, y: number, len: number, t: number) => ctx.fillRect(x, y, len, t);
  line(112, 50, 170, 15);
  line(112, 78, 120, 10);
  ctx.fillStyle = "rgba(27,17,54,0.62)";
  [330, 300, 340, 310, 190].forEach((len, i) => line(36, 152 + i * 36, len, 12));
}

function paint(
  tracker: ResourceTracker,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  low: boolean
) {
  const scale = low ? 0.65 : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(416 * scale);
  canvas.height = Math.round(440 * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  draw(ctx, 416, 440);
  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = low ? 1 : 4;
  return tex;
}

function createBarrel(tracker: ResourceTracker, low: boolean) {
  const group = new THREE.Group();
  const H = 1.5;
  const segs = low ? 16 : 32;
  const radius = (t: number) => 0.52 + Math.sin(t * Math.PI) * 0.16;
  const side = createCelBarrelSideTexture(tracker);
  const lid = createCelBarrelLidTexture(tracker);
  const oak = createSurface(tracker, "wood", { map: side, bumpMap: side, bumpScale: 1.4, roughness: 0.5 });
  const top = createSurface(tracker, "wood", { map: lid, bumpMap: lid, bumpScale: 1.2 });
  const iron = createSurface(tracker, "iron", { color: 0x2a2838 });
  const profileSteps = low ? 11 : 17;
  const profile = Array.from({ length: profileSteps }, (_, i) => {
    const t = i / (profileSteps - 1);
    return new THREE.Vector2(radius(t), (t - 0.5) * H);
  });
  group.add(new THREE.Mesh(tracker.trackGeo(new THREE.LatheGeometry(profile, segs)), oak));

  // Merge both lids into 1 draw call
  const capParts = [1, -1].map((end) =>
    new THREE.CylinderGeometry(0.52, 0.52, 0.05, segs).translate(0, end * (H / 2 - 0.04), 0)
  );
  const mergedCaps = mergeGeometries(capParts);
  capParts.forEach((g) => g.dispose());
  if (mergedCaps) group.add(new THREE.Mesh(tracker.trackGeo(mergedCaps), top));

  // Merge all 4 iron hoops into 1 draw call
  const hoopParts = [0.14, 0.33, 0.67, 0.86].map((t) =>
    new THREE.TorusGeometry(radius(t) + 0.012, 0.03, low ? 6 : 8, low ? 20 : 36)
      .rotateX(Math.PI / 2)
      .translate(0, (t - 0.5) * H, 0)
  );
  const mergedHoops = mergeGeometries(hoopParts);
  hoopParts.forEach((g) => g.dispose());
  if (mergedHoops) group.add(new THREE.Mesh(tracker.trackGeo(mergedHoops), iron));

  return group;
}

/**
 * Sky, sea and Knock-Up Stream behind the notes. It holds no state about the
 * comments: the page tells it where each sheet is on every frame.
 */
export function mountCommentsSea(
  host: HTMLElement,
  opts: { dark: boolean; wide: boolean; onLost: () => void; onRestored: () => void }
): CommentsSea | null {
  if (typeof window === "undefined" || !window.WebGLRenderingContext) return null;
  const tier = getDetailTier();
  const low = tier === "low";
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !low,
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
  const fog = new THREE.FogExp2(0xffffff, 0.011);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 200);
  camera.position.set(0, EYE, CAMERA_Z);

  // On phones the stream fills the middle, so the sun shines from behind it
  const sun: [number, number, number] = opts.wide ? [0.27, 0.16, -1] : [0.1, 0.2, -1];
  const atmosphere = createAtmosphereState(tracker, "stream", sun);
  const sky = createSkyDome(tracker, atmosphere, 96);
  scene.add(sky.mesh);
  const sea = createOcean(tracker, {
    set: "stream",
    sun,
    y: 0,
    wakeRadius: 4.4,
    vortex: 1,
    segments: low ? 56 : tier === "medium" ? 80 : 110,
  });
  sea.uniforms.uAmp.value = 0.34;
  sea.uniforms.uDawn.value = 1;
  sea.uniforms.uFogDensity.value = 0.012;
  scene.add(sea.mesh);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x2f7f95, 1);
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-6, 14, 14);
  const rim = new THREE.DirectionalLight(0xffffff, 1.6);
  scene.add(hemi, key, rim);

  const stream = createKnockUpStream(tracker);
  scene.add(stream.group);

  const barrel = createBarrel(tracker, low);
  barrel.scale.setScalar(0.66);
  scene.add(barrel);

  /* One draw call per side, however many comments there are. */
  const curveSegs = low ? 3 : 6;
  const sheet = tracker.trackGeo(sheetGeometry(curveSegs));
  const back = tracker.trackGeo(sheetGeometry(curveSegs).rotateY(Math.PI));
  const frontMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ map: paint(tracker, drawFront, low), roughness: 0.85 })
  );
  const backMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ map: paint(tracker, drawBack, low), roughness: 0.75 })
  );
  const fronts = new THREE.InstancedMesh(sheet, frontMat, MAX_PAPERS);
  const backs = new THREE.InstancedMesh(back, backMat, MAX_PAPERS);
  [fronts, backs].forEach((mesh) => {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    scene.add(mesh);
  });
  // Colours must exist before the first compile, or tinting is left out
  const tint = new THREE.Color();
  for (let i = 0; i < MAX_PAPERS; i++) backs.setColorAt(i, tint);

  const pipeline = createCinematicPipeline({
    renderer,
    scene,
    camera,
    sky: sky.mesh,
    keyLight: key,
    shadowRadius: 9,
    bloom: 0.16,
    vignette: 0.1,
    pixelFloor: low ? 320_000 : tier === "medium" ? 520_000 : 700_000,
  });

  const keyDay = new THREE.Color(0xfff4e0);
  const keyNight = new THREE.Color(0xb0aaff);
  const hemiDay = new THREE.Color(0xf0f8ff);
  const hemiNight = new THREE.Color(0x7a6ad0);
  const groundDay = new THREE.Color(0x3f93a6);
  const groundNight = new THREE.Color(0x1c1a4a);
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  let sheetH = 1;
  const up = new THREE.Vector3(0, 1, 0);
  let dark = opts.dark ? 1 : 0;
  let shown = false;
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
    resize: (view) => {
      const { width, height, ppu } = view;
      sheetH = view.noteH / ppu;
      camera.aspect = width / height;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / (2 * ppu * FRONT)));
      camera.setViewOffset(width, height, width / 2 - view.cx, height / 2 - horizonY(view), width, height);
      pipeline.setSize(width, height);
      stream.setPixels(ppu * FRONT * renderer.getPixelRatio());
      // Leave open sky on both sides of the column on narrow screens
      stream.setWidth(Math.min(1.18, Math.max(0.78, width / ppu / 5.2)));
    },
    draw: ({ dt, time, still, dark: wantDark, surge, papers }) => {
      if (lost) return false;
      dark += ((wantDark ? 1 : 0) - dark) * (still ? 1 : 1 - Math.exp(-3.6 * dt));
      atmosphere.apply(1, dark);
      sky.uniforms.uTime.value = time;
      sea.uniforms.uTime.value = time * 0.62;
      sea.uniforms.uDark.value = dark;
      fog.color.copy(atmosphere.haze);
      key.color.lerpColors(keyDay, keyNight, dark);
      key.intensity = lerp(2.3, 1.5, dark);
      hemi.color.lerpColors(hemiDay, hemiNight, dark);
      hemi.groundColor.lerpColors(groundDay, groundNight, dark);
      hemi.intensity = lerp(1.1, 0.95, dark);
      rim.color.copy(atmosphere.sunColor);
      rim.position.copy(atmosphere.sunDir).multiplyScalar(30);
      rim.intensity = lerp(1.4, 1.1, dark);
      pipeline.setMood(1, dark);
      stream.update(time, dark, surge, atmosphere.skyColor, atmosphere.sunDir);

      // Caught in the whirlpool, never quite pulled in
      const a = 0.9 + time * 0.07;
      const r = 6.6 + Math.sin(time * 0.31) * 0.4;
      const wave = sampleOceanWave(Math.cos(a) * r, Math.sin(a) * r, time * 0.62, 0.34);
      barrel.position.set(Math.cos(a) * r, wave.y + 0.16, Math.sin(a) * r);
      barrel.rotation.set(0.5 + wave.pitch, time * 0.2, 0.34 + wave.roll + Math.sin(time * 0.9) * 0.05);

      const count = Math.min(papers.length, MAX_PAPERS);
      for (let i = 0; i < count; i++) {
        const { pose, accent } = papers[i];
        scale.set(pose.scale, pose.scale * sheetH, pose.scale);
        matrix.compose(position.set(pose.x, pose.y, pose.z), turn.setFromAxisAngle(up, pose.yaw), scale);
        fronts.setMatrixAt(i, matrix);
        backs.setMatrixAt(i, matrix);
        backs.setColorAt(i, tint.set(accent));
      }
      fronts.count = backs.count = count;
      if (count > 0) {
        fronts.instanceMatrix.needsUpdate = backs.instanceMatrix.needsUpdate = true;
        backs.instanceColor!.needsUpdate = true;
      }

      if (pipeline.render(dt)) shown = true;
      return shown;
    },
    dispose: () => {
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      fronts.dispose();
      backs.dispose();
      pipeline.dispose();
      tracker.disposeAll();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
