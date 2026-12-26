import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { getAmbientFrameIntervalMs, getDetailTier } from "@/lib/perfProfile";
import {
  createAtmosphereState,
  createOcean,
  createSkyDome,
} from "@/lib/render3d/atmosphere";
import { createCinematicPipeline } from "@/lib/render3d/pipeline";
import { createCliffGeometry } from "@/lib/render3d/shapes";
import { createSurface } from "@/lib/render3d/surfaces";
import {
  createBlossomMaterial,
  createCherryTree,
  createFuji,
  createLanternPaper,
  createOnigashima,
  createPagoda,
  createPetals,
  createSkyLanterns,
  createStandingLanternRing,
  createTorii,
} from "@/lib/render3d/wano";
import {
  ResourceTracker,
  createScreentonePortalMaterial,
} from "./nakama-mockups/goingMerry3DKit";
import type { ArcadeGame } from "./arcadeGames";
import { POSTER_ASPECT, createWantedPoster } from "./wantedPoster";

/* Camera sits level with a lens shift, so posts and posters stay upright */
const EYE = 5.5;
const CAMERA_Z = 25;
const RING_X = 5.35;
const RING_Z = 4.9;
/** Distance to the locked poster; one unit there is `ppu` CSS pixels. */
const FRONT = CAMERA_Z - RING_Z;
const CARD_W = 3.9;
const CARD_H = CARD_W * POSTER_ASPECT;
const CARD_Y = 4.95;
const DOCK_R = 5.5;
const TURN = Math.PI * 2;

const mod = (n: number, m: number) => ((n % m) + m) % m;
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
/** Signed angle in (-PI, PI]. */
const wrap = (a: number) => mod(a + Math.PI, TURN) - Math.PI;

/** Posters at the sides keep facing the visitor, turning away only at the back. */
function facing(theta: number) {
  const a = Math.abs(theta) / Math.PI;
  return Math.sign(theta) * Math.PI * (0.13 * a + 0.87 * Math.pow(a, 7));
}

const stageCanvasCache = new Map<number, HTMLCanvasElement>();
let glowCanvasCache: HTMLCanvasElement | null = null;

/** Lacquered stage floor: gold wave scales around a cherry-blossom crest. */
function createStageTexture(tracker: ResourceTracker, anisotropy: number, size: number) {
  let canvas = stageCanvasCache.get(size);
  if (!canvas) {
    const S = size;
    const c = 512;
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = S;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(S / 1024, S / 1024);
    const disc = (r: number, fill: string) => {
      ctx.beginPath();
      ctx.arc(c, c, r, 0, TURN);
      ctx.fillStyle = fill;
      ctx.fill();
    };
    const ring = (r: number, width: number, color: string) => {
      ctx.beginPath();
      ctx.arc(c, c, r, 0, TURN);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    disc(c, "#8f1d16");
    disc(470, "#1d1120");
    // Seigaiha: overlapping rows of concentric arcs, outermost row first
    const rows = 4;
    for (let row = 0; row < rows; row++) {
      const r = 448 - row * 44;
      const count = 36;
      for (let i = 0; i < count; i++) {
        const a = ((i + (row % 2) / 2) / count) * TURN;
        const x = c + Math.cos(a) * r;
        const y = c + Math.sin(a) * r;
        const arcSize = (Math.PI * r) / count + 5;
        ctx.beginPath();
        ctx.arc(x, y, arcSize, 0, TURN);
        ctx.fillStyle = "#1d1120";
        ctx.fill();
        ctx.strokeStyle = "#c98f35";
        ctx.lineWidth = 3;
        [1, 0.66, 0.34].forEach((k) => {
          ctx.beginPath();
          ctx.arc(x, y, arcSize * k, 0, TURN);
          ctx.stroke();
        });
      }
    }
    disc(282, "#a5281b");
    ring(282, 10, "#d9a441");
    ring(470, 10, "#d9a441");
    ring(262, 3, "#d9a441");
    ctx.fillStyle = "#e3b456";
    for (let p = 0; p < 5; p++) {
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate((p / 5) * TURN);
      ctx.beginPath();
      ctx.moveTo(0, -46);
      ctx.bezierCurveTo(-104, -96, -84, -204, -26, -226);
      ctx.lineTo(0, -196);
      ctx.lineTo(26, -226);
      ctx.bezierCurveTo(84, -204, 104, -96, 0, -46);
      ctx.fill();
      ctx.restore();
    }
    stageCanvasCache.set(size, canvas);
  }
  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (size <= 512) {
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
  }
  return tex;
}

function createGlowTexture(tracker: ResourceTracker) {
  if (!glowCanvasCache) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.45, "rgba(255,255,255,0.42)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    glowCanvasCache = canvas;
  }
  const tex = tracker.trackTex(new THREE.CanvasTexture(glowCanvasCache));
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

export interface WanoArcadeHandle {
  step: (dir: 1 | -1) => void;
  /** Spins the ring and stops on a game other than the current one. */
  shuffle: () => void;
  setScores: (scores: readonly number[]) => void;
  /** Redraws after an outside change, such as the site theme. */
  wake: () => void;
  dispose: () => void;
}

/**
 * The arcade's backdrop: a ring of wanted posters under a great torii.
 * `frame` is an empty element in the page layout; the camera places the locked
 * poster inside it, so the scene follows the text at every screen size.
 */
export function mountWanoArcade(
  host: HTMLElement,
  frame: HTMLElement,
  opts: {
    games: readonly ArcadeGame[];
    scores: readonly number[];
    initialIndex: number;
    isDark: () => boolean;
    onIndex: (index: number) => void;
    onLaunch: (game: ArcadeGame) => void;
    onReady: () => void;
    onLost: () => void;
  }
): WanoArcadeHandle | null {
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
  const { games } = opts;
  const n = games.length;
  const stepRad = TURN / n;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = renderer.domElement;
  Object.assign(canvas.style, {
    width: "100%",
    height: "100%",
    display: "block",
    // Sideways drags spin the ring; vertical ones still scroll the page
    touchAction: "pan-y",
    cursor: "grab",
  });
  host.appendChild(canvas);

  const tracker = new ResourceTracker();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const anisotropy = tier === "low" ? 1 : tier === "medium" ? Math.min(2, maxAniso) : Math.min(8, maxAniso);
  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0xffffff, 0.0072);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 200);
  camera.position.set(0, EYE, CAMERA_Z);

  /* ---- Sky, sea and light ---- */
  const atmosphere = createAtmosphereState(tracker, "wano");
  const sky = createSkyDome(tracker, atmosphere, 96);
  scene.add(sky.mesh);
  const sea = createOcean(tracker, {
    set: "wano",
    y: -1.7,
    wakeRadius: 7.6,
    segments: tier === "low" ? 48 : tier === "medium" ? 72 : 96,
  });
  sea.uniforms.uAmp.value = 0.2;
  sea.uniforms.uDawn.value = 1;
  sea.uniforms.uFogDensity.value = 0.011;
  scene.add(sea.mesh);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x6b4a5c, 0.9);
  const key = new THREE.DirectionalLight(0xffffff, 3);
  key.position.set(-7, 13, 13);
  const rim = new THREE.DirectionalLight(0xffffff, 3);
  const lampLight = new THREE.PointLight(0xffa24a, 0, 22, 1.4);
  lampLight.position.set(0, 2.4, 1.5);
  scene.add(hemi, key, rim, lampLight);

  /* ---- Scenery ---- */
  const torii = createTorii(tracker, { span: 17.6, height: 12.1 });
  torii.position.set(0, -1.9, -5.4);
  scene.add(torii);

  const fuji = createFuji(tracker);
  const oni = createOnigashima(tracker);
  oni.group.scale.setScalar(0.56);
  scene.add(fuji, oni.group);

  const paper = createLanternPaper(tracker);
  const windows = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf3e4cc,
      emissive: 0xff9a3d,
      emissiveIntensity: 0,
      roughness: 0.9,
    })
  );
  const islet = tracker.trackGeo(createCliffGeometry());
  const isletMat = createSurface(tracker, "rock", {
    color: 0x6f6a70,
    vertexColors: true,
  });
  const mossMat = createSurface(tracker, "turf", { color: 0x6c8f4a });
  const mossGeo = tracker.trackGeo(
    new THREE.SphereGeometry(1, tier === "low" ? 16 : 28, tier === "low" ? 8 : 12, 0, TURN, 0, Math.PI / 2)
  );
  const land = (parent: THREE.Object3D, r: number, h: number) => {
    const rock = new THREE.Mesh(islet, isletMat);
    rock.scale.set(r, h, r);
    rock.position.y = h / 2;
    const moss = new THREE.Mesh(mossGeo, mossMat);
    moss.scale.set(r * 0.66, h * 0.2, r * 0.66);
    moss.position.y = h * 0.97;
    rock.userData.noShadow = moss.userData.noShadow = true;
    parent.add(rock, moss);
  };

  // Shared materials across pagodas and cherry trees to reduce shader & material duplication
  const pagodaShared = {
    roofMat: createSurface(tracker, "lacquer", { color: 0x37465a, side: THREE.DoubleSide }),
    bodyMat: createSurface(tracker, "lacquer", { color: 0xc2321f }),
    goldMat: createSurface(tracker, "gold", { color: 0xe2a33c }),
  };

  const pagodas = [
    { z: -34, scale: 1.05, tiers: 5 },
    { z: -40, scale: 1.2, tiers: 4 },
  ].map(({ z, scale, tiers }) => {
    const g = new THREE.Group();
    land(g, 5, 2.6);
    const tower = createPagoda(tracker, windows, tiers, pagodaShared);
    tower.position.y = 2.6;
    g.add(tower);
    g.scale.setScalar(scale);
    g.position.set(0, -2.2, z);
    scene.add(g);
    return g;
  });

  const blossom = createBlossomMaterial(tracker);
  const barkMat = createSurface(tracker, "wood", { color: 0x4a3036, detailBump: 0.06 });
  const trees = [
    { seed: 3, sprays: 300, scale: 1.05 },
    { seed: 8, sprays: 220, scale: 0.95 },
  ].map(({ seed, sprays, scale }) => {
    const g = new THREE.Group();
    land(g, 3, 2);
    const tree = createCherryTree(tracker, blossom, { seed, sprays, woodMat: barkMat });
    tree.group.position.y = 2;
    g.add(tree.group);
    g.scale.setScalar(scale);
    scene.add(g);
    return { group: g, crown: tree.crown };
  });
  trees[1].group.rotation.y = 2.6;

  /* ---- Stage ---- */
  const dock = new THREE.Group();
  scene.add(dock);
  const stageWood = createSurface(tracker, "wood", { color: 0x3a2028 });
  const stageRed = createSurface(tracker, "lacquer", {
    color: 0xb02a1c,
    roughness: 0.46,
    envMapIntensity: 0.7,
  });
  const stageDark = createSurface(tracker, "lacquer", { color: 0x241722 });
  const gold = createSurface(tracker, "gold", { color: 0xe0a53f });
  const solid = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    y: number,
    parent: THREE.Object3D = dock
  ) => {
    const mesh = new THREE.Mesh(tracker.trackGeo(geo), mat);
    mesh.position.y = y;
    parent.add(mesh);
    return mesh;
  };
  const dockSegs = tier === "low" ? 48 : tier === "medium" ? 64 : 96;
  const trimSegs = tier === "low" ? 64 : tier === "medium" ? 96 : 128;
  solid(new THREE.CylinderGeometry(DOCK_R + 1.2, DOCK_R + 1.5, 1.5, dockSegs), stageWood, -0.95);
  solid(new THREE.CylinderGeometry(DOCK_R + 1.36, DOCK_R + 1.3, 0.3, dockSegs), stageRed, -0.13);
  solid(
    new THREE.TorusGeometry(DOCK_R + 0.1, 0.07, tier === "low" ? 8 : 12, trimSegs).rotateX(Math.PI / 2),
    gold,
    0.03
  );

  const floor = new THREE.Group();
  dock.add(floor);
  solid(
    new THREE.CircleGeometry(DOCK_R, dockSegs).rotateX(-Math.PI / 2),
    createSurface(tracker, "lacquer", {
      map: createStageTexture(tracker, anisotropy, tier === "low" ? 512 : 1024),
      roughness: 0.46,
      envMapIntensity: 0.7,
      detailBump: 0.003,
    }),
    0.035,
    floor
  );

  // Instanced standing lantern ring + instanced glow halos (3 draw calls instead of 40)
  const lanternPlacements = Array.from({ length: 10 }, (_, i) => {
    // Leave the front open so no lantern crosses the locked poster
    const a = ((i + 0.5) / 10 - 0.5) * TURN * 0.8 + Math.PI;
    return {
      x: Math.sin(a) * (DOCK_R + 0.8),
      y: 0.02,
      z: Math.cos(a) * (DOCK_R + 0.8),
      rotY: a,
    };
  });
  const lanternRing = createStandingLanternRing(
    tracker,
    paper,
    stageDark,
    createGlowTexture(tracker),
    lanternPlacements,
    new THREE.Vector3(0, EYE, CAMERA_Z)
  );
  const glowMat = lanternRing.glowMat;
  dock.add(lanternRing.group);

  /* ---- Log pose at the hub: its needle always finds the chosen poster ---- */
  const logPose = new THREE.Group();
  dock.add(logPose);
  const poseSegs = tier === "low" ? 32 : 64;
  solid(new THREE.CylinderGeometry(1.05, 1.25, 0.34, poseSegs), stageDark, 0.2, logPose);
  solid(new THREE.CylinderGeometry(0.66, 0.92, 0.3, poseSegs), gold, 0.5, logPose);
  const globe = new THREE.Group();
  globe.position.y = 1.38;
  logPose.add(globe);
  const hoop = solid(
    new THREE.TorusGeometry(0.86, 0.045, tier === "low" ? 10 : 14, tier === "low" ? 48 : 80),
    gold,
    0,
    globe
  );
  hoop.rotation.x = 0.5;
  const glass = solid(
    new THREE.SphereGeometry(0.66, tier === "low" ? 24 : 48, tier === "low" ? 16 : 32),
    tracker.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xeaf6ff,
        transparent: true,
        opacity: 0.28,
        roughness: 0.03,
        clearcoat: 1,
        envMapIntensity: 2.2,
        depthWrite: false,
      })
    ),
    0,
    globe
  );
  glass.renderOrder = 2;
  const needle = new THREE.Group();
  globe.add(needle);
  const tip = new THREE.ConeGeometry(0.1, 0.52, 4).rotateX(Math.PI / 2);
  solid(tip, stageRed, 0, needle).position.z = 0.26;
  solid(tip.clone().rotateY(Math.PI), gold, 0, needle).position.z = -0.26;

  /* ---- Shock ring that ripples out when a poster locks in ---- */
  const pulseMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, depthWrite: false })
  );
  const pulse = solid(
    new THREE.TorusGeometry(1, 0.03, 6, tier === "low" ? 48 : 96).rotateX(Math.PI / 2),
    pulseMat,
    0.1
  );
  let pulseLife = 1;

  /* ---- Posters ---- */
  const ringGroup = new THREE.Group();
  ringGroup.position.y = CARD_Y;
  scene.add(ringGroup);
  const rodSegs = tier === "low" ? 12 : 20;
  const boardGeo = tracker.trackGeo(
    new RoundedBoxGeometry(CARD_W + 0.24, CARD_H + 0.24, 0.16, tier === "low" ? 2 : 4, 0.05)
  );
  const faceGeo = tracker.trackGeo(new THREE.PlaneGeometry(CARD_W, CARD_H));
  const rodGeo = tracker.trackGeo(
    new THREE.CylinderGeometry(0.11, 0.11, CARD_W + 0.8, rodSegs).rotateZ(Math.PI / 2)
  );
  const capGeo = tracker.trackGeo(
    new THREE.CylinderGeometry(0.16, 0.16, 0.16, rodSegs).rotateZ(Math.PI / 2)
  );
  const cards = games.map((game, i) => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(boardGeo, stageDark));
    for (const end of [1, -1]) {
      const rod = new THREE.Mesh(rodGeo, stageRed);
      rod.position.y = end * (CARD_H / 2 + 0.16);
      group.add(rod);
      for (const side of [-1, 1]) {
        const cap = new THREE.Mesh(capGeo, gold);
        cap.position.set(side * (CARD_W / 2 + 0.44), rod.position.y, 0);
        group.add(cap);
      }
    }
    let texture: THREE.CanvasTexture | null = null;
    const poster = createWantedPoster(game, opts.scores[i] ?? 0, () => {
      // The first draw runs before there is anything to refresh
      if (!texture) return;
      texture.needsUpdate = true;
      wake();
    });
    texture = tracker.trackTex(new THREE.CanvasTexture(poster.canvas));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    if (tier === "low") {
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
    }
    const face = createScreentonePortalMaterial(texture, game.accent, tracker);
    face.transparent = false;
    const mesh = new THREE.Mesh(faceGeo, face);
    mesh.position.z = 0.086;
    mesh.userData.index = i;
    group.add(mesh);
    ringGroup.add(group);
    return { group, face, mesh, poster, hover: 0 };
  });

  const petals = createPetals(tracker);
  const lanterns = createSkyLanterns(tracker, paper);
  scene.add(petals.mesh, lanterns.mesh);

  const pipeline = createCinematicPipeline({
    renderer,
    scene,
    camera,
    sky: sky.mesh,
    keyLight: key,
    shadowRadius: 9.5,
    bloom: 0.2,
    vignette: 0.12,
    pixelFloor: tier === "low" ? 360_000 : tier === "medium" ? 680_000 : 1_000_000,
  });

  /* ---- Layout ---- */
  // Same query as the `landscape-phone` variant in globals.css
  const sideways = window.matchMedia(
    "(min-width: 36rem) and (max-width: 63.99rem) and (max-height: 31.25rem)"
  );
  let ppu = 60;
  let winWidth = window.innerWidth || 1280;
  const layout = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    winWidth = window.innerWidth || w;
    const hostBox = host.getBoundingClientRect();
    const box = frame.getBoundingClientRect();
    const wide = w >= 1024 || sideways.matches;
    // Units the frame must show at the locked poster's distance
    ppu = Math.max(
      18,
      wide
        ? Math.min(box.height / (sideways.matches ? 7.6 : 9.4), box.width / (sideways.matches ? 7 : 11))
        : Math.min(box.height / 7.1, box.width / 5.7)
    );
    const middle = wide ? 4.35 : 4.75;
    const cx = box.left - hostBox.left + box.width / 2;
    const cy = box.top - hostBox.top + box.height / 2;
    camera.aspect = w / h;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / (2 * ppu) / FRONT));
    const horizon = cy - (EYE - middle) * ppu;
    camera.setViewOffset(w, h, w / 2 - cx, h / 2 - horizon, w, h);
    pipeline.setSize(w, h);

    // Put scenery where this screen can see it. `at` maps a CSS x to world x.
    const at = (px: number, z: number) =>
      ((px - cx) / ppu) * ((CAMERA_Z - z) / FRONT);
    const peakX = wide ? w * 0.17 : w * 0.12;
    fuji.position.x = at(peakX, -50);
    // Framed by the moon, in the gap above the right-hand poster
    oni.group.position.x = at(cx + (wide ? 3.95 : 3) * ppu, -60);
    trees[0].group.position.set(at(w * (wide ? 0.985 : 1.06), -7), -2.1, -7);
    trees[1].group.position.set(at(w * (wide ? -0.02 : -0.16), -9), -2.1, -9);
    pagodas[0].position.x = at(w * (wide ? 0.415 : 0.2), -34);
    pagodas[1].position.x = at(w * (wide ? 0.93 : 0.97), -40);
  };

  /* ---- Ring motion ---- */
  let slot = opts.initialIndex;
  let rad = -slot * stepRad;
  let vel = 0;
  let mode: "rest" | "drag" | "spring" | "shuffle" = "rest";
  let shown = opts.initialIndex;
  let spin = { from: 0, to: 0, start: 0 };
  const SHUFFLE_MS = 1900;

  const show = (s: number) => {
    const index = mod(s, n);
    if (index === shown) return;
    shown = index;
    opts.onIndex(index);
  };
  const settle = () => {
    rad = -slot * stepRad;
    vel = 0;
    mode = "rest";
    show(slot);
    if (!motion.matches) pulseLife = 0;
  };
  const goTo = (next: number) => {
    slot = next;
    show(slot);
    if (motion.matches) settle();
    else mode = "spring";
    wake();
  };
  const shuffle = () => {
    if (mode === "shuffle" || n < 2) return;
    const hop = 1 + Math.floor(Math.random() * (n - 1));
    if (motion.matches) {
      goTo(slot + hop);
      return;
    }
    slot += hop + n * 2;
    spin = { from: rad, to: -slot * stepRad, start: performance.now() };
    mode = "shuffle";
    wake();
  };

  /* ---- Pointer ---- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const faces = cards.map((c) => c.mesh);
  const pick = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    ndc.set(
      ((e.clientX - box.left) / box.width) * 2 - 1,
      1 - ((e.clientY - box.top) / box.height) * 2
    );
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(faces, false)[0];
    return hit ? (hit.object.userData.index as number) : -1;
  };
  let hovered = -1;
  let lastHover = 0;
  let pointerX = 0;
  const drag = { id: -1, x: 0, y: 0, rad: 0, slot: 0, moved: false, lastX: 0, lastT: 0, v: 0 };

  const onDown = (e: PointerEvent) => {
    if (drag.id !== -1 || (e.pointerType === "mouse" && e.button !== 0)) return;
    Object.assign(drag, {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      rad,
      moved: false,
      lastX: e.clientX,
      lastT: e.timeStamp,
      v: 0,
    });
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "mouse") pointerX = e.clientX / winWidth - 0.5;
    if (e.pointerId !== drag.id) {
      if (e.pointerType !== "mouse" || e.timeStamp - lastHover < 32) return;
      lastHover = e.timeStamp;
      hovered = pick(e);
      canvas.style.cursor = hovered >= 0 ? "pointer" : "grab";
      wake();
      return;
    }
    const dx = e.clientX - drag.x;
    if (!drag.moved) {
      if (Math.hypot(dx, e.clientY - drag.y) < 8) return;
      if (e.pointerType !== "mouse" && Math.abs(e.clientY - drag.y) > Math.abs(dx)) {
        // A vertical swipe belongs to the page
        drag.id = -1;
        return;
      }
      drag.moved = true;
      drag.rad = rad;
      drag.slot = Math.round(-rad / stepRad);
      drag.x = e.clientX;
      mode = "drag";
      hovered = -1;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "grabbing";
    }
    // Neighbouring posters sit about RING_X apart, so the ring tracks the finger
    const perPx = stepRad / (RING_X * 1.15 * ppu);
    const next = drag.rad + (e.clientX - drag.x) * perPx;
    const dt = Math.max(1, e.timeStamp - drag.lastT) / 1000;
    drag.v = lerp(drag.v, ((e.clientX - drag.lastX) * perPx) / dt, 0.5);
    drag.lastX = e.clientX;
    drag.lastT = e.timeStamp;
    rad = next;
    vel = drag.v;
    show(Math.round(-rad / stepRad));
    wake();
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== drag.id) return;
    drag.id = -1;
    canvas.style.cursor = "grab";
    if (drag.moved) {
      // One flick, one poster, however hard it is thrown
      const idle = e.timeStamp - drag.lastT > 90;
      const travelled = (drag.rad - rad) / stepRad;
      let to = Math.round(-rad / stepRad);
      if (to === drag.slot && !idle && Math.abs(drag.v) > 1.1) to += drag.v < 0 ? 1 : -1;
      if (to === drag.slot && Math.abs(travelled) > 0.28) to += Math.sign(travelled);
      vel = clamp(vel, -9, 9);
      goTo(to);
      return;
    }
    const hit = pick(e);
    if (hit < 0 || mode === "shuffle") return;
    if (hit === mod(slot, n) && Math.abs(rad + slot * stepRad) < 0.35) {
      opts.onLaunch(games[hit]);
    } else {
      goTo(slot + Math.round(wrap((hit - slot) * stepRad) / stepRad));
    }
  };
  const onCancel = (e: PointerEvent) => {
    if (e.pointerId !== drag.id) return;
    drag.id = -1;
    // The browser took over to scroll: settle, and never treat it as a tap
    if (drag.moved) goTo(Math.round(-rad / stepRad));
  };
  const onLeave = () => {
    hovered = -1;
    wake();
  };
  let wheelTimer = 0;
  const onWheel = (e: WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.3) return;
    e.preventDefault();
    if (mode === "shuffle") return;
    mode = "drag";
    rad -= clamp(e.deltaX * 0.004, -0.4, 0.4);
    show(Math.round(-rad / stepRad));
    wake();
    window.clearTimeout(wheelTimer);
    wheelTimer = window.setTimeout(() => goTo(Math.round(-rad / stepRad)), 110);
  };

  /* ---- Frame ---- */
  const keyDay = new THREE.Color(0xfff0dc);
  const keyNight = new THREE.Color(0xb9b4ff);
  const hemiDay = new THREE.Color(0xfff2f4);
  const hemiNight = new THREE.Color(0x6a58b8);
  const petalDay = new THREE.Color(0xffb3cc);
  const petalNight = new THREE.Color(0xffc2d8);
  const petalMat = petals.mesh.material as THREE.MeshStandardMaterial;
  let dark = opts.isDark() ? 1 : 0;
  let elapsed = 20;
  let lastDraw = performance.now();
  let raf = 0;
  let visible = true;
  let lost = false;
  let announced = false;
  let sway = 0;
  let entrance = motion.matches ? 1 : 0;

  const draw = (now: number, dt: number) => {
    const still = motion.matches;
    const ease = (rate: number) => (still ? 1 : 1 - Math.exp(-rate * dt));

    if (mode === "shuffle") {
      const t = clamp((now - spin.start) / SHUFFLE_MS, 0, 1);
      const before = rad;
      rad = lerp(spin.from, spin.to, 1 - Math.pow(1 - t, 4));
      vel = (rad - before) / dt;
      if (t >= 1) settle();
    } else if (mode === "spring") {
      const target = -slot * stepRad;
      const steps = Math.ceil(dt / 0.004);
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        vel += (-150 * (rad - target) - 21 * vel) * h;
        rad += vel * h;
      }
      if (Math.abs(rad - target) < 0.003 && Math.abs(vel) < 0.05) settle();
    }

    dark += ((opts.isDark() ? 1 : 0) - dark) * ease(3.6);
    atmosphere.apply(1, dark);
    sky.uniforms.uTime.value = elapsed;
    sea.uniforms.uTime.value = elapsed * 0.6;
    sea.uniforms.uDark.value = dark;
    fog.color.copy(atmosphere.haze);
    key.color.lerpColors(keyDay, keyNight, dark);
    key.intensity = lerp(2.5, 1.55, dark);
    hemi.color.lerpColors(hemiDay, hemiNight, dark);
    hemi.intensity = 0.7;
    rim.color.copy(atmosphere.sunColor);
    rim.position.copy(atmosphere.sunDir).multiplyScalar(30);
    rim.intensity = lerp(1.2, 0.3, dark);
    lampLight.intensity = lerp(0, 18, dark);
    paper.emissiveIntensity = lerp(0.3, 1.5, dark);
    windows.emissiveIntensity = lerp(0.04, 1.15, dark);
    const glowOpacity = dark * (0.42 + (still ? 0 : Math.sin(elapsed * 2.3) * 0.03));
    glowMat.opacity = glowOpacity;
    lanternRing.haloInst.visible = glowOpacity > 0.005;
    oni.ember.emissiveIntensity = 2.1 + (still ? 0 : Math.sin(elapsed * 1.7) * 0.5);
    pipeline.setMood(1, dark);

    // The mountain sinks as the island rises, and back again at dawn
    const swap = dark * dark * (3 - 2 * dark);
    fuji.position.set(fuji.position.x, -2.4 - swap * 22, -50);
    fuji.visible = swap < 0.98;
    oni.group.position.set(oni.group.position.x, 9 - (1 - swap) * 30, -60);
    oni.group.visible = swap > 0.02;

    floor.rotation.y = rad;
    const speed = clamp(Math.abs(vel) / 12, 0, 1);
    entrance += (1 - entrance) * ease(2.6);
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const theta = wrap(i * stepRad + rad);
      const depth = (Math.cos(theta) + 1) / 2;
      card.hover += ((hovered === i ? 1 : 0) - card.hover) * ease(12);
      card.group.position.set(
        Math.sin(theta) * RING_X,
        Math.pow(depth, 6) * 0.12 +
          card.hover * 0.14 +
          (still ? 0 : Math.sin(elapsed * 1.2 + i * 2.1) * 0.045) -
          (1 - entrance) * 2.4,
        Math.cos(theta) * RING_Z
      );
      card.group.rotation.set(
        0,
        facing(theta) + (still ? 0 : Math.sin(elapsed * 0.8 + i) * 0.012),
        clamp(-vel * 0.012, -0.07, 0.07)
      );
      card.group.scale.setScalar(0.92 + Math.pow(depth, 3) * 0.12 + card.hover * 0.03);
      const colour = clamp((depth - 0.55) / 0.35, 0, 1);
      card.face.uniforms.uMono.value = 1 - Math.max(colour, card.hover * 0.9);
    }

    globe.position.y = 1.38 + (still ? 0 : Math.sin(elapsed * 1.7) * 0.04);
    hoop.rotation.y = elapsed * 0.4 + rad;
    const lead = cards[mod(slot, n)].group.position;
    needle.rotation.y +=
      wrap(Math.atan2(lead.x, lead.z) - needle.rotation.y) * ease(9);

    pulseLife = Math.min(1, pulseLife + dt / 0.9);
    const spread = 1 - Math.pow(1 - pulseLife, 3);
    pulse.visible = pulseLife < 1;
    pulse.scale.set(1.2 + spread * 5.2, 1, 1.2 + spread * 5.2);
    pulseMat.opacity = (1 - pulseLife) * 0.8;

    petals.update(elapsed, dt, -Math.sign(vel) * speed * -2.4);
    lanterns.update(elapsed, lerp(0, 1, dark));
    for (let i = 0; i < trees.length; i++) {
      trees[i].crown.rotation.z = Math.sin(elapsed * 0.6 + i) * 0.008;
    }
    petalMat.color.lerpColors(petalDay, petalNight, dark);

    sway += (pointerX - sway) * ease(2.5);
    camera.position.x = still ? 0 : sway * 0.9;
    if (pipeline.render(dt) && !announced) {
      announced = true;
      // Play the entrance from the first visible frame
      entrance = still ? 1 : 0;
      opts.onReady();
    }
  };

  const tick = (now: number) => {
    raf = 0;
    if ((!visible && announced) || document.hidden || lost) return;

    const targetDark = opts.isDark() ? 1 : 0;
    const interactive =
      !announced ||
      mode !== "rest" ||
      hovered >= 0 ||
      pulseLife < 1 ||
      entrance < 0.995 ||
      Math.abs(targetDark - dark) > 0.01;
    const ambientInterval = interactive ? 0 : getAmbientFrameIntervalMs();
    if (ambientInterval > 0 && now - lastDraw < ambientInterval) {
      if (!motion.matches || !announced) raf = requestAnimationFrame(tick);
      return;
    }

    const dt = clamp((now - lastDraw) / 1000, 0.001, ambientInterval > 0 ? 0.06 : 0.045);
    lastDraw = now;
    if (!motion.matches) elapsed += dt;
    draw(now, dt);
    // Reduced motion draws one composed frame per change
    if (!motion.matches || !announced) raf = requestAnimationFrame(tick);
  };
  function wake() {
    if (raf || (!visible && announced) || document.hidden || lost) return;
    lastDraw = performance.now();
    raf = requestAnimationFrame(tick);
  }

  const resize = new ResizeObserver(() => {
    layout();
    wake();
  });
  resize.observe(host);
  resize.observe(frame);
  const io = new IntersectionObserver((entries) => {
    const entry = entries.at(-1);
    visible = Boolean(entry?.isIntersecting);
    wake();
  });
  io.observe(host);
  const onContextLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    opts.onLost();
  };
  const onContextRestored = () => {
    lost = false;
    announced = false;
    wake();
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  document.addEventListener("visibilitychange", wake);
  motion.addEventListener("change", wake);

  layout();
  wake();

  return {
    step: (dir) => {
      if (mode !== "shuffle") goTo(slot + dir);
    },
    shuffle,
    setScores: (scores) =>
      cards.forEach((c, i) => c.poster.setScore(scores[i] ?? 0)),
    wake,
    dispose: () => {
      visible = false;
      announced = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(wheelTimer);
      resize.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", wake);
      motion.removeEventListener("change", wake);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("wheel", onWheel);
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
