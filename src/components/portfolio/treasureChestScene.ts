import * as THREE from "three";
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

export type ChestPart = "gold" | "chest";

export interface ChestScene {
  /** Moves the canvas to another host, or back. */
  attach: (host: HTMLElement) => void;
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
    new THREE.SphereGeometry(20, 24, 16),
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

function radialTexture(tracker: ResourceTracker, stops: Array<[number, string]>) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([at, color]) => fill.addColorStop(at, color));
  g.fillStyle = fill;
  g.fillRect(0, 0, 128, 128);
  const tex = tracker.trackTex(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createChestScene(opts: { dark: boolean; onLost: () => void }): ChestScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { position: "absolute", inset: "0", display: "block" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  camera.rotation.order = "YXZ";

  const hemi = new THREE.HemisphereLight(0xdcecff, 0x6b4a2c, 0.9);
  const key = new THREE.DirectionalLight(0xfff0d4, 3.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 4;
  const rim = new THREE.DirectionalLight(0xffd9a0, 1.2);
  rim.position.set(6, 5, -7);
  const glow = new THREE.PointLight(0xffb545, 0, 9, 1.7);
  scene.add(hemi, key, key.target, rim, glow);

  const pmrem = new THREE.PMREMGenerator(renderer);
  let envTarget: THREE.WebGLRenderTarget | null = null;
  let dark = opts.dark;
  const applyMood = () => {
    const { room, dispose } = reflectionRoom(dark);
    const next = pmrem.fromScene(room, 0.03);
    dispose();
    envTarget?.dispose();
    envTarget = next;
    scene.environment = next.texture;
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
    root.traverse((o) => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).dispose());
    root.clear();
    tracker.disposeAll();
  };
  const build = (next: ChestShape) => {
    release();
    tracker = new ResourceTracker();
    shape = next;
    chest = createTreasureChest(tracker, next);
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
          map: radialTexture(tracker, [[0, "rgba(16,6,1,1)"], [0.6, "rgba(16,6,1,0.92)"], [0.76, "rgba(16,6,1,0.42)"], [1, "rgba(16,6,1,0)"]]),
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
          map: radialTexture(tracker, [[0, "rgba(255,206,104,0.9)"], [0.4, "rgba(255,180,64,0.32)"], [1, "rgba(255,170,50,0)"]]),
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
  };

  /* ---- Camera ---- */
  let frame: ChestFrame | null = null;
  let openShot!: Shot;
  let closedShot!: Shot;
  let diveShot!: Shot;

  const frameShots = () => {
    if (!frame || !shape) return;
    const { board, stage, w, h, floorY } = frame;
    const s = shape;
    // Straight on to the raised lining, so the warrants sit on it undistorted
    openShot = {
      target: new THREE.Vector3(
        0,
        s.h + cos(OPEN_PITCH) * (s.d / 2) + sin(OPEN_PITCH) * 0.035,
        -s.d / 2 - sin(OPEN_PITCH) * (s.d / 2) + cos(OPEN_PITCH) * 0.035
      ),
      pitch: OPEN_PITCH,
      yaw: 0,
      dist: s.dist,
      ppu: board.w / LINING_W,
      cx: board.x + board.w / 2,
      cy: board.y + board.h / 2,
    };
    const tall = s.h + s.arch + 0.15;
    const wide = s.w * cos(CLOSED.yaw) + s.d * Math.abs(sin(CLOSED.yaw));
    const high = tall * cos(CLOSED.pitch) + s.d * sin(CLOSED.pitch) * 1.35;
    const room = floorY - stage.y;
    const ppu = min((stage.w * 0.84) / wide, (room * 0.8) / high, 210);
    closedShot = {
      target: new THREE.Vector3(0, tall * 0.46, 0),
      pitch: CLOSED.pitch,
      yaw: CLOSED.yaw,
      dist: CLOSED.dist + s.d,
      ppu,
      cx: stage.x + stage.w / 2,
      cy: stage.y + room * 0.56,
    };
    // Looking straight down, close enough that the rim meets the screen edges
    diveShot = {
      target: new THREE.Vector3(0, s.h, 0),
      pitch: PI / 2,
      yaw: 0,
      dist: 9,
      ppu: max(w / s.w, h / s.d) * 1.03,
      cx: w / 2,
      cy: h / 2,
    };
  };

  const geometric = (a: number, b: number, t: number) => exp(mix(log(a), log(b), t));
  const blend = (a: Shot, b: Shot, t: number): Shot => ({
    target: a.target.clone().lerp(b.target, t),
    pitch: mix(a.pitch, b.pitch, t),
    yaw: mix(a.yaw, b.yaw, t),
    dist: geometric(a.dist, b.dist, t),
    ppu: geometric(a.ppu, b.ppu, t),
    cx: mix(a.cx, b.cx, t),
    cy: mix(a.cy, b.cy, t),
  });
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
  const dummy = new THREE.Object3D();
  const toss = (strength = 1) => {
    if (!shape || !chest) return;
    const { w, d, h } = shape;
    const n = Math.round(SPRAY_COUNT * min(1, strength));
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
    airborne = true;
    chest.spray.visible = true;
  };
  const fly = (dt: number) => {
    if (!airborne || !chest || !shape) return;
    airborne = false;
    flying.forEach((c, i) => {
      if (c.life > 0) {
        c.v.y -= 11.5 * dt;
        c.p.addScaledVector(c.v, dt);
        c.r.x += c.s.x * dt;
        c.r.y += c.s.y * dt;
        c.r.z += c.s.z * dt;
        // Back among the rest, or away past the deck
        const landed = c.v.y < 0 && c.p.y < shape!.h - 0.16;
        c.life = landed ? 0 : c.life;
        airborne ||= c.life > 0;
      }
      dummy.position.copy(c.p);
      dummy.rotation.copy(c.r);
      dummy.scale.setScalar(c.life > 0 ? 1 : 0);
      dummy.updateMatrix();
      chest!.spray.setMatrixAt(i, dummy.matrix);
    });
    chest.spray.instanceMatrix.needsUpdate = true;
    chest.spray.visible = airborne;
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

  /* ---- Sharpness: step down once if this device cannot keep up ---- */
  let budget = 3.4e6;
  let slow = 0;
  const applySize = () => {
    if (!frame) return;
    const dpr = min(window.devicePixelRatio || 1, 2, Math.sqrt(budget / (frame.w * frame.h)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(frame.w, frame.h, true);
  };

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

  return {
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

      const from = { ...closedShot, yaw: closedShot.yaw + state.yaw };
      const shot = blend(from, openShot, 1 - shut);
      aim(state.dive > 0 ? blend(shot, diveShot, deep) : shot);

      const light = min(1, swing * 1.4 + state.peek * 0.55);
      glow.intensity = light * (dark ? 11 : 6.5) * mix(1, 0.8, deep);
      // The burst of light fades once the lid is up
      const flash = sin(PI * span01(state.lid, 0.15, 0.95)) * 0.75;
      const hazeMat = haze!.material as THREE.SpriteMaterial;
      hazeMat.opacity = max(flash, state.peek * shut * 0.35, light * (dark ? 0.3 : 0.12)) * (1 - deep);
      haze!.visible = hazeMat.opacity > 0.01;

      settle(dt);
      fly(dt);
      const started = performance.now();
      renderer.render(scene, camera);
      // Long frames in a row while moving mean fewer pixels, not fewer frames
      slow = dt > 0.03 || performance.now() - started > 24 ? slow + 1 : max(0, slow - 1);
      if (slow > 14 && budget > 1.2e6) {
        budget *= 0.55;
        slow = 0;
        applySize();
        renderer.render(scene, camera);
      }
      return airborne || squash !== 0;
    },
    boardMatrix: () => {
      if (!frame || !chest || !shape) return null;
      chest.lid.updateWorldMatrix(true, false);
      const { board, w, h } = frame;
      const toCam = new THREE.Vector3(0, -1, 0).transformDirection(chest.lid.matrixWorld);
      const centre = new THREE.Vector3(0, chest.liningY, shape.d / 2).applyMatrix4(chest.lid.matrixWorld);
      if (toCam.dot(camera.position.clone().sub(centre)) <= 0) return null;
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
      const col = (i: number) => {
        const [x, y, q] = [e[i], e[i + 1], e[i + 3]];
        return [(x / 2 + q / 2) * w - board.x * q, (q / 2 - y / 2) * h - board.y * q, q];
      };
      const [a, b, c] = [col(0), col(4), col(12)];
      const n = (v: number) => (v / c[2]).toFixed(9);
      return `matrix3d(${n(a[0])},${n(a[1])},0,${n(a[2])},${n(b[0])},${n(b[1])},0,${n(b[2])},0,0,1,0,${n(c[0])},${n(c[1])},0,1)`;
    },
    pick: (x, y) => {
      if (!frame || !chest) return null;
      ray.setFromCamera(
        new THREE.Vector2((x / frame.w) * 2 - 1, 1 - (y / frame.h) * 2),
        camera
      );
      const hit = ray.intersectObject(chest.group, true)[0];
      if (!hit) return null;
      let node: THREE.Object3D | null = hit.object;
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
      canvas.removeEventListener("webglcontextlost", handleLost);
      release();
      envTarget?.dispose();
      pmrem.dispose();
      key.shadow.map?.dispose();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
