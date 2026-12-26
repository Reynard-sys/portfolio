import * as THREE from "three";
import {
  getCanvasDpr,
  getDetailTier,
  stepDownPerfTier,
  subscribePerfTier,
  type PerfTier,
} from "@/lib/perfProfile";
import { LINING_W, OPEN_PITCH, shapeChest, type ChestShape } from "@/lib/render3d/chestShape";
import {
  createTreasureChest,
  SPRAY_COUNT,
  type TreasureChest,
} from "@/lib/render3d/treasureChest";
import { ResourceTracker } from "./nakama-mockups/goingMerry3DKit";
import { easeInOut, lidSwing, span01 } from "./treasureVaultLayout";

/* ============================================================================
   TREASURE CHEST SCENE
   Draws one frame on request and reports whether anything is still moving, so
   a chest at rest costs nothing. The canvas is transparent: the ship's deck
   shows behind it on the page, and the chest covers the screen when open.
   ============================================================================ */

/** Movement shared with the page. `lid` and `dive` run from 0 to 1. */
export interface VaultState {
  lid: number;
  dive: number;
  /** Turn given by the visitor's finger while the chest is shut, in radians. */
  yaw: number;
  /** 0 to 1 while the pointer rests on the shut chest. */
  peek: number;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ChestFrame {
  /** Canvas size. */
  w: number;
  h: number;
  /** Board of warrants inside the canvas. */
  board: Box;
  /** Where the feet should land, from the top of the canvas. */
  floorY: number;
  /** Area of the page the chest may use, inside the canvas. */
  stage: Box;
}

/** A camera described by what it looks at and where that lands on the canvas. */
interface Shot {
  target: THREE.Vector3;
  pitch: number;
  yaw: number;
  dist: number;
  ppu: number;
  cx: number;
  cy: number;
}

const { PI, exp, log, max, min, sin, cos } = Math;
const mix = THREE.MathUtils.lerp;
const LID_REST = PI / 2 + OPEN_PITCH;
const CLOSED = { yaw: -0.52, pitch: 0.3, dist: 15 };

const BUDGET_BY_TIER: Record<PerfTier, number> = {
  high: 2.6e6,
  medium: 1.45e6,
  low: 0.85e6,
};

const SHADOW_SIZE_BY_TIER: Record<PerfTier, number> = {
  high: 1024,
  medium: 512,
  low: 512,
};

export type ChestPart = "gold" | "chest";

export interface ChestScene {
  /** Moves the canvas to another host, or back. */
  attach: (host: HTMLElement) => void;
  /** Builds the shaders off to the side. Resolves when a first draw will not stall. */
  warm: () => Promise<void>;
  setFrame: (frame: ChestFrame) => void;
  /** Draws a frame. Returns true while coins or the frame are still settling. */
  draw: (state: VaultState, dt: number) => boolean;
  /** CSS matrix that lays the board on the lid, or null while it faces away. */
  boardMatrix: () => string | null;
  pick: (x: number, y: number) => ChestPart | null;
  setDark: (dark: boolean) => void;
  /** Throws a handful of coins out of the chest. */
  toss: (strength?: number) => void;
  /** The lid just hit the rim. */
  thud: () => void;
  dispose: () => void;
}

function emptyShot(): Shot {
  return { target: new THREE.Vector3(), pitch: 0, yaw: 0, dist: 10, ppu: 100, cx: 0, cy: 0 };
}

/** Soft boxes in a dim room: brass and gold need something to reflect. */
function reflectionRoom(dark: boolean) {
  const room = new THREE.Scene();
  const add = (color: number, power: number, w: number, h: number, at: [number, number, number]) => {
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    mat.color.set(color).multiplyScalar(power);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    panel.position.set(...at);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  };
  const wall = new THREE.Mesh(
    new THREE.SphereGeometry(20, 16, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uTop: { value: new THREE.Color(dark ? 0x4a3a72 : 0xfbeacb) },
        uMid: { value: new THREE.Color(dark ? 0x3a2430 : 0xf2cf96) },
        uLow: { value: new THREE.Color(dark ? 0x1c0e0c : 0x6e4322) },
      },
      vertexShader: "varying float vY; void main() { vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader:
        "uniform vec3 uTop, uMid, uLow; varying float vY; void main() { vec3 c = mix(uMid, uTop, smoothstep(0.0, 0.7, vY)); gl_FragColor = vec4(mix(c, uLow, smoothstep(0.05, -0.35, vY)), 1.0); }",
    })
  );
  room.add(wall);
  add(dark ? 0xc9b6ff : 0xfff6e2, dark ? 3.2 : 7, 9, 6, [-9, 11, 7]);
  add(dark ? 0xffa548 : 0xffffff, dark ? 5 : 4, 5, 9, [13, 4, 6]);
  add(dark ? 0x9a6bff : 0xffe2ad, dark ? 2.2 : 3, 12, 3, [0, 6, -13]);
  return {
    room,
    dispose: () =>
      room.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        (mesh.material as THREE.Material | undefined)?.dispose();
      }),
  };
}

const radialCanvasCache = new Map<string, HTMLCanvasElement>();

function radialTexture(tracker: ResourceTracker, key: string, stops: Array<[number, string]>) {
  let c = radialCanvasCache.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i < stops.length; i++) fill.addColorStop(stops[i][0], stops[i][1]);
    g.fillStyle = fill;
    g.fillRect(0, 0, 128, 128);
    radialCanvasCache.set(key, c);
  }
  const tex = tracker.trackTex(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createChestScene(opts: { dark: boolean; onLost: () => void }): ChestScene | null {
  let tier: PerfTier = getDetailTier();
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: tier !== "low",
      alpha: true,
      powerPreference: tier === "low" ? "default" : "high-performance",
    });
  } catch {
    return null;
  }
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { position: "absolute", inset: "0", display: "block" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Demand-driven shadow updates: only redraw the shadow map when geometry moves.
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  camera.rotation.order = "YXZ";

  const hemi = new THREE.HemisphereLight(0xdcecff, 0x6b4a2c, 0.9);
  const key = new THREE.DirectionalLight(0xfff0d4, 3.1);
  key.castShadow = true;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.03;
  const rim = new THREE.DirectionalLight(0xffd9a0, 1.2);
  rim.position.set(6, 5, -7);
  const glow = new THREE.PointLight(0xffb545, 0, 9, 1.7);
  scene.add(hemi, key, key.target, rim, glow);

  let shadowDirty = true;
  let lastShadowLidX = NaN;
  let lastShadowHoardY = NaN;
  let lastShadowSquash = NaN;

  const applyShadowTier = (t: PerfTier) => {
    const size = SHADOW_SIZE_BY_TIER[t];
    if (key.shadow.mapSize.x !== size || key.shadow.mapSize.y !== size) {
      key.shadow.mapSize.set(size, size);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    }
    key.shadow.radius = t === "low" ? 2 : t === "medium" ? 3 : 3.5;
    shadowDirty = true;
  };
  applyShadowTier(tier);

const liteEnvCanvasCache = new Map<string, HTMLCanvasElement>();

/** Lightweight studio reflection gradient for low-tier GPUs (zero PMREM compile stall). */
function liteEnvTexture(dark: boolean): THREE.CanvasTexture {
  const key = dark ? "dark" : "light";
  let c = liteEnvCanvasCache.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = 128;
    c.height = 64;
    const g = c.getContext("2d")!;
    const bg = g.createLinearGradient(0, 0, 0, 64);
    if (dark) {
      bg.addColorStop(0, "#5c4a8c");
      bg.addColorStop(0.45, "#422a3a");
      bg.addColorStop(1, "#1c0e0c");
    } else {
      bg.addColorStop(0, "#fff2d6");
      bg.addColorStop(0.45, "#f5d39a");
      bg.addColorStop(1, "#6e4322");
    }
    g.fillStyle = bg;
    g.fillRect(0, 0, 128, 64);
    // Warm specular studio softboxes for brass & coin glints
    const box = (x: number, y: number, r: number, col: string) => {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, col);
      rg.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = rg;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    box(32, 16, 22, dark ? "rgba(205,184,255,0.85)" : "rgba(255,248,230,0.95)");
    box(96, 24, 18, dark ? "rgba(255,172,82,0.85)" : "rgba(255,255,255,0.9)");
    liteEnvCanvasCache.set(key, c);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

  let pmrem: THREE.PMREMGenerator | null = null;
  let envTarget: THREE.WebGLRenderTarget | null = null;
  let liteEnvTex: THREE.CanvasTexture | null = null;
  let dark = opts.dark;
  const applyMood = () => {
    if (tier === "low") {
      envTarget?.dispose();
      envTarget = null;
      liteEnvTex?.dispose();
      liteEnvTex = liteEnvTexture(dark);
      scene.environment = liteEnvTex;
    } else {
      if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
      const { room, dispose } = reflectionRoom(dark);
      const next = pmrem.fromScene(room, 0.03);
      dispose();
      liteEnvTex?.dispose();
      liteEnvTex = null;
      envTarget?.dispose();
      envTarget = next;
      scene.environment = next.texture;
    }
    scene.environmentIntensity = dark ? 0.62 : 0.78;
    hemi.color.set(dark ? 0x7a6bc0 : 0xdcecff);
    hemi.groundColor.set(dark ? 0x2a1610 : 0x6b4a2c);
    hemi.intensity = dark ? 0.5 : 0.9;
    key.color.set(dark ? 0xffd2a0 : 0xfff0d4);
    key.intensity = dark ? 1.9 : 3.1;
    rim.color.set(dark ? 0xa07bff : 0xffd9a0);
    rim.intensity = dark ? 2.4 : 1.2;
  };
  applyMood();

  /* Everything sized to the page is rebuilt together when proportions change. */
  let tracker = new ResourceTracker();
  let chest: TreasureChest | null = null;
  let shape: ChestShape | null = null;
  let contact: THREE.Mesh | null = null;
  let haze: THREE.Sprite | null = null;
  let signature = "";
  const root = new THREE.Group();
  scene.add(root);

  const release = () => {
    root.traverse((o) => {
      if ((o as THREE.InstancedMesh).isInstancedMesh) {
        (o as THREE.InstancedMesh).dispose();
      }
    });
    root.clear();
    tracker.disposeAll();
  };
  const build = (next: ChestShape) => {
    release();
    tracker = new ResourceTracker();
    shape = next;
    chest = createTreasureChest(tracker, next, tier);
    root.add(chest.group);

    const ground = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(40, 40)),
      tracker.trackMat(new THREE.ShadowMaterial({ opacity: 0.46, color: 0x1a0a02 }))
    );
    ground.rotation.x = -PI / 2;
    ground.position.y = -0.13;
    ground.receiveShadow = true;
    root.add(ground);

    contact = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(next.w * 1.5, next.d * 1.75)),
      tracker.trackMat(
        new THREE.MeshBasicMaterial({
          map: radialTexture(tracker, "vault-contact", [
            [0, "rgba(16,6,1,1)"],
            [0.6, "rgba(16,6,1,0.92)"],
            [0.76, "rgba(16,6,1,0.42)"],
            [1, "rgba(16,6,1,0)"],
          ]),
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        })
      )
    );
    contact.rotation.x = -PI / 2;
    contact.position.y = -0.125;
    root.add(contact);

    haze = new THREE.Sprite(
      tracker.trackMat(
        new THREE.SpriteMaterial({
          map: radialTexture(tracker, "vault-haze", [
            [0, "rgba(255,206,104,0.9)"],
            [0.4, "rgba(255,180,64,0.32)"],
            [1, "rgba(255,170,50,0)"],
          ]),
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        })
      )
    );
    haze.position.set(0, next.h + 0.1, 0);
    haze.scale.set(next.w * 1.25, next.d * 0.9 + 1, 1);
    root.add(haze);

    const reach = Math.hypot(next.w, next.d) * 0.5 + next.d * 0.6;
    const cam = key.shadow.camera;
    cam.left = cam.bottom = -reach;
    cam.right = cam.top = reach;
    cam.near = 1;
    cam.far = reach * 4 + 10;
    cam.updateProjectionMatrix();
    key.target.position.set(0, next.h * 0.6, 0);
    key.position.set(-5.5, 9, 4.6).normalize().multiplyScalar(reach * 2 + 4).add(key.target.position);
    glow.position.set(0, next.h + 0.35, next.d * 0.12);
    glow.distance = next.d * 1.3 + 4;
    shadowDirty = true;
  };

  /* ---- Camera (all scratch objects pre-allocated for zero GC per frame) ---- */
  let frame: ChestFrame | null = null;
  const openShot = emptyShot();
  const closedShot = emptyShot();
  const diveShot = emptyShot();
  const fromShot = emptyShot();
  const shotA = emptyShot();
  const shotB = emptyShot();

  const frameShots = () => {
    if (!frame || !shape) return;
    const { board, stage, w, h, floorY } = frame;
    const s = shape;
    // Straight on to the raised lining, so the warrants sit on it undistorted
    openShot.target.set(
      0,
      s.h + cos(OPEN_PITCH) * (s.d / 2) + sin(OPEN_PITCH) * 0.035,
      -s.d / 2 - sin(OPEN_PITCH) * (s.d / 2) + cos(OPEN_PITCH) * 0.035
    );
    openShot.pitch = OPEN_PITCH;
    openShot.yaw = 0;
    openShot.dist = s.dist;
    openShot.ppu = board.w / LINING_W;
    openShot.cx = board.x + board.w / 2;
    openShot.cy = board.y + board.h / 2;

    const tall = s.h + s.arch + 0.15;
    const wide = s.w * cos(CLOSED.yaw) + s.d * Math.abs(sin(CLOSED.yaw));
    const high = tall * cos(CLOSED.pitch) + s.d * sin(CLOSED.pitch) * 1.35;
    const room = floorY - stage.y;
    closedShot.target.set(0, tall * 0.46, 0);
    closedShot.pitch = CLOSED.pitch;
    closedShot.yaw = CLOSED.yaw;
    closedShot.dist = CLOSED.dist + s.d;
    closedShot.ppu = min((stage.w * 0.84) / wide, (room * 0.8) / high, 210);
    closedShot.cx = stage.x + stage.w / 2;
    closedShot.cy = stage.y + room * 0.56;

    // Looking straight down, close enough that the rim meets the screen edges
    diveShot.target.set(0, s.h, 0);
    diveShot.pitch = PI / 2;
    diveShot.yaw = 0;
    diveShot.dist = 9;
    diveShot.ppu = max(w / s.w, h / s.d) * 1.03;
    diveShot.cx = w / 2;
    diveShot.cy = h / 2;
  };

  const geometric = (a: number, b: number, t: number) => exp(mix(log(a), log(b), t));
  const blendInto = (out: Shot, a: Shot, b: Shot, t: number): Shot => {
    out.target.lerpVectors(a.target, b.target, t);
    out.pitch = mix(a.pitch, b.pitch, t);
    out.yaw = mix(a.yaw, b.yaw, t);
    out.dist = geometric(a.dist, b.dist, t);
    out.ppu = geometric(a.ppu, b.ppu, t);
    out.cx = mix(a.cx, b.cx, t);
    out.cy = mix(a.cy, b.cy, t);
    return out;
  };
  const aim = (shot: Shot) => {
    const { w, h } = frame!;
    camera.rotation.set(-shot.pitch, shot.yaw, 0);
    camera.position
      .set(0, 0, shot.dist)
      .applyEuler(camera.rotation)
      .add(shot.target);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / (2 * shot.ppu * shot.dist)));
    camera.aspect = w / h;
    camera.near = max(0.2, shot.dist - 9);
    camera.far = shot.dist + 26;
    camera.setViewOffset(w, h, w / 2 - shot.cx, h / 2 - shot.cy, w, h);
    camera.updateMatrixWorld();
  };

  /* ---- Coins in the air ---- */
  const flying = Array.from({ length: SPRAY_COUNT }, () => ({
    life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), s: new THREE.Vector3(),
  }));
  let airborne = false;
  let activeSpray = 0;
  const dummy = new THREE.Object3D();
  const toss = (strength = 1) => {
    if (!shape || !chest) return;
    const { w, d, h } = shape;
    const scale = tier === "low" ? 0.65 : 1;
    const n = Math.round(SPRAY_COUNT * min(1, strength) * scale);
    activeSpray = max(activeSpray, n);
    for (let i = 0; i < n; i++) {
      const c = flying[i];
      const x = (Math.random() * 2 - 1) * w * 0.34;
      const z = (Math.random() * 2 - 1) * d * 0.28;
      c.life = 1;
      c.p.set(x, h - 0.05, z);
      c.v.set(x * 0.7 + (Math.random() - 0.5), 3.1 + Math.random() * 2.7, z * 0.4 + 0.5 + Math.random() * 0.6);
      c.v.multiplyScalar(0.75 + 0.25 * strength);
      c.r.set(Math.random() * 6, Math.random() * 6, 0);
      c.s.set(Math.random() * 16 - 8, Math.random() * 10 - 5, Math.random() * 16 - 8);
    }
    airborne = n > 0;
    chest.spray.visible = airborne;
  };
  const fly = (dt: number) => {
    if (!airborne || !chest || !shape) return;
    airborne = false;
    const floorY = shape.h - 0.16;
    for (let i = 0; i < activeSpray; i++) {
      const c = flying[i];
      if (c.life > 0) {
        c.v.y -= 11.5 * dt;
        c.p.addScaledVector(c.v, dt);
        c.r.x += c.s.x * dt;
        c.r.y += c.s.y * dt;
        c.r.z += c.s.z * dt;
        // Back among the rest, or away past the deck
        const landed = c.v.y < 0 && c.p.y < floorY;
        c.life = landed ? 0 : c.life;
        if (c.life > 0) airborne = true;
      }
      dummy.position.copy(c.p);
      dummy.rotation.copy(c.r);
      dummy.scale.setScalar(c.life > 0 ? 1 : 0);
      dummy.updateMatrix();
      chest.spray.setMatrixAt(i, dummy.matrix);
    }
    chest.spray.instanceMatrix.needsUpdate = true;
    chest.spray.visible = airborne;
    if (!airborne) activeSpray = 0;
  };

  /* A slammed lid makes the whole box give and recover. */
  let squash = 0;
  let squashV = 0;
  const settle = (dt: number) => {
    if (!squash && !squashV) return;
    squashV += (-320 * squash - 19 * squashV) * dt;
    squash += squashV * dt;
    if (Math.abs(squash) < 0.0006 && Math.abs(squashV) < 0.01) squash = squashV = 0;
    chest?.group.scale.set(1 + squash * 0.45, 1 - squash, 1 + squash * 0.45);
  };

  /* ---- Sharpness: tiered DPR cap + adaptive pixel budget ---- */
  let budget = BUDGET_BY_TIER[tier];
  let slow = 0;
  const applySize = () => {
    if (!frame) return;
    const tierDpr = getCanvasDpr(1.75);
    const budgetDpr = Math.sqrt(budget / max(1, frame.w * frame.h));
    const dpr = min(tierDpr, budgetDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(frame.w, frame.h, true);
  };

  const unsubTier = subscribePerfTier((nextTier) => {
    tier = nextTier;
    budget = min(budget, BUDGET_BY_TIER[nextTier]);
    applyShadowTier(nextTier);
    applySize();
  });

  let lost = false;
  const handleLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    opts.onLost();
  };
  canvas.addEventListener("webglcontextlost", handleLost);

  const lift = new THREE.Matrix4();
  const flat = new THREE.Matrix4();
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const toCam = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const diff = new THREE.Vector3();
  const hits: THREE.Intersection[] = [];

  return {
    warm: () =>
      Promise.race([
        renderer.compileAsync(scene, camera).then(() => undefined, () => undefined),
        new Promise<void>((resolve) => window.setTimeout(resolve, 2500)),
      ]),
    attach: (host) => {
      host.appendChild(canvas);
    },
    setFrame: (next) => {
      const resized = !frame || frame.w !== next.w || frame.h !== next.h;
      frame = next;
      const fit = shapeChest({
        boardW: next.board.w,
        boardH: next.board.h,
        maxFront: min(next.stage.w - 12, next.board.w * 1.24),
        bodyPx: next.floorY - next.board.y - next.board.h,
      });
      const key2 = [fit.d, fit.h, fit.arch].map((v) => v.toFixed(2)).join();
      if (key2 !== signature) {
        signature = key2;
        build(fit);
      }
      shape = fit;
      if (resized) applySize();
      frameShots();
    },
    draw: (state, dt) => {
      if (!frame || !chest || !shape || lost) return false;
      const swing = lidSwing(state.lid);
      const deep = easeInOut(state.dive);
      const shut = 1 - easeInOut(state.lid);
      const ajar = state.peek * 0.085 * shut;
      // The lid falls all the way back as the camera dives in
      chest.lid.rotation.x = -(swing * LID_REST + ajar + deep * 0.3);
      chest.hoard.position.y = -0.2 * shut;

      fromShot.target.copy(closedShot.target);
      fromShot.pitch = closedShot.pitch;
      fromShot.yaw = closedShot.yaw + state.yaw;
      fromShot.dist = closedShot.dist;
      fromShot.ppu = closedShot.ppu;
      fromShot.cx = closedShot.cx;
      fromShot.cy = closedShot.cy;

      const shot = blendInto(shotA, fromShot, openShot, 1 - shut);
      aim(state.dive > 0 ? blendInto(shotB, shot, diveShot, deep) : shot);

      const light = min(1, swing * 1.4 + state.peek * 0.55);
      glow.intensity = light * (dark ? 11 : 6.5) * mix(1, 0.8, deep);
      // The burst of light fades once the lid is up
      const flash = sin(PI * span01(state.lid, 0.15, 0.95)) * 0.75;
      const hazeMat = haze!.material as THREE.SpriteMaterial;
      hazeMat.opacity = max(flash, state.peek * shut * 0.35, light * (dark ? 0.3 : 0.12)) * (1 - deep);
      haze!.visible = hazeMat.opacity > 0.01;

      settle(dt);
      fly(dt);

      // Demand-driven shadow update: skip full shadow pass when chest geometry didn't move
      const lidEps = tier === "low" ? 0.012 : 0.0005;
      if (
        shadowDirty ||
        Math.abs(chest.lid.rotation.x - lastShadowLidX) > lidEps ||
        Math.abs(chest.hoard.position.y - lastShadowHoardY) > 0.001 ||
        Math.abs(squash - lastShadowSquash) > 0.001
      ) {
        renderer.shadowMap.needsUpdate = true;
        lastShadowLidX = chest.lid.rotation.x;
        lastShadowHoardY = chest.hoard.position.y;
        lastShadowSquash = squash;
        shadowDirty = false;
      }

      const started = performance.now();
      renderer.render(scene, camera);
      // Long frames in a row while moving mean fewer pixels, not fewer frames
      slow = dt > 0.032 || performance.now() - started > 24 ? slow + 1 : max(0, slow - 1);
      if (slow > 12) {
        slow = 0;
        if (tier !== "low") {
          stepDownPerfTier();
        } else if (budget > 0.55e6) {
          budget = max(0.55e6, budget * 0.6);
          applySize();
        }
        renderer.render(scene, camera);
      }
      return airborne || squash !== 0;
    },
    boardMatrix: () => {
      if (!frame || !chest || !shape) return null;
      chest.lid.updateWorldMatrix(true, false);
      const { board, w, h } = frame;
      toCam.set(0, -1, 0).transformDirection(chest.lid.matrixWorld);
      centre.set(0, chest.liningY, shape.d / 2).applyMatrix4(chest.lid.matrixWorld);
      diff.subVectors(camera.position, centre);
      if (toCam.dot(diff) <= 0) return null;
      // Board pixels to the cloth: the top edge is the front of the shut lid
      const sx = LINING_W / board.w;
      const sz = shape.liningD / board.h;
      flat.set(
        sx, 0, 0, -LINING_W / 2,
        0, 0, 0, chest.liningY,
        0, -sz, 0, shape.d / 2 + shape.liningD / 2,
        0, 0, 0, 1
      );
      lift
        .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        .multiply(chest.lid.matrixWorld)
        .multiply(flat);
      const e = lift.elements;
      const cq = e[15];
      const invCq = 1 / cq;
      const aq = e[3];
      const a0 = ((e[0] * 0.5 + aq * 0.5) * w - board.x * aq) * invCq;
      const a1 = ((aq * 0.5 - e[1] * 0.5) * h - board.y * aq) * invCq;
      const a2 = aq * invCq;
      const bq = e[7];
      const b0 = ((e[4] * 0.5 + bq * 0.5) * w - board.x * bq) * invCq;
      const b1 = ((bq * 0.5 - e[5] * 0.5) * h - board.y * bq) * invCq;
      const b2 = bq * invCq;
      const c0 = ((e[12] * 0.5 + cq * 0.5) * w - board.x * cq) * invCq;
      const c1 = ((cq * 0.5 - e[13] * 0.5) * h - board.y * cq) * invCq;
      return `matrix3d(${a0.toFixed(9)},${a1.toFixed(9)},0,${a2.toFixed(9)},${b0.toFixed(9)},${b1.toFixed(9)},0,${b2.toFixed(9)},0,0,1,0,${c0.toFixed(9)},${c1.toFixed(9)},0,1)`;
    },
    pick: (x, y) => {
      if (!frame || !chest) return null;
      ndc.set((x / frame.w) * 2 - 1, 1 - (y / frame.h) * 2);
      ray.setFromCamera(ndc, camera);
      hits.length = 0;
      ray.intersectObject(chest.group, true, hits);
      if (hits.length === 0) return null;
      let node: THREE.Object3D | null = hits[0].object;
      while (node && node !== chest.hoard) node = node.parent;
      return node ? "gold" : "chest";
    },
    setDark: (next) => {
      if (next === dark) return;
      dark = next;
      applyMood();
    },
    toss,
    thud: () => {
      squashV = 2.1;
      squash = 0.001;
    },
    dispose: () => {
      unsubTier();
      canvas.removeEventListener("webglcontextlost", handleLost);
      release();
      envTarget?.dispose();
      liteEnvTex?.dispose();
      pmrem?.dispose();
      key.shadow.map?.dispose();
      scene.clear();
      renderer.dispose();
      if (!lost) renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
