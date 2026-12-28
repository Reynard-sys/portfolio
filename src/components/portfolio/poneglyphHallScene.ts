import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { getCanvasDpr, getDetailTier } from "@/lib/perfProfile";
import { ResourceTracker } from "./nakama-mockups/goingMerry3DKit";
import {
  CELL,
  CELLS,
  DEEP,
  eye,
  faceLayout,
  faceOf,
  poseFor,
  seat,
  smooth,
  span,
  sunk,
  type HallLayout,
  type Rect,
} from "./poneglyphHallLayout";

/* ============================================================================
   THE BURIED HALL
   A sandstone temple under the glade: a stair with a pair of poneglyphs on each
   landing and an uncarved red one at the top. Draws one frame on request and
   reports whether anything is still moving, so a visitor standing still costs
   nothing. While stones ride down with the visitor the canvas is see-through
   around them, and the page and the earth show behind.
   ============================================================================ */

export interface StoneWords {
  title: string;
  note: string;
}

/** A stone on its way between the page and the hall. */
export interface Rider {
  i: number;
  face: Rect;
  /** 0 on the page, 1 in the hall. */
  ride: number;
  turn: number;
}

export interface HallView {
  f: number;
  /** Set while going down or up: where the hall's ceiling is on screen, and who rides. */
  way?: { ceiling: number; riders: Rider[]; wake: number };
  shake: number;
  hover: number;
}

export interface HallScene {
  attach: (host: HTMLElement) => void;
  warm: () => Promise<void>;
  build: (layout: HallLayout, words: StoneWords[], fonts: { display: string; mono: string }) => void;
  draw: (view: HallView, dt: number) => boolean;
  /** Runs a bar of light down a stone's script. */
  read: (i: number) => void;
  /** Dust from under stones that just landed. */
  land: (stones: number[]) => void;
  setMood: (mood: { dark: boolean; armament: boolean }) => void;
  dispose: () => void;
}

interface Stone {
  group: THREE.Group;
  row: number;
  glow: THREE.ShaderMaterial | null;
  sign: THREE.Mesh | null;
  lit: number;
  sweep: number;
}

const PIXELS = { high: 3.4e6, medium: 1.9e6, low: 1.1e6 } as const;
const AHEAD = 6;
const { min, max, abs, PI } = Math;

const picture = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });

let art: Promise<HTMLImageElement[]> | null = null;
/** Fetches the hall's pictures. Safe to call early, and again. */
export function loadHallArt() {
  art ??= Promise.all(
    ["poneglyph", "poneglyph-glyphs", "glade-grass", "glade-fronds", "glade"].map((n) => picture(`/textures/${n}.webp`))
  ).catch((error) => {
    art = null;
    throw error;
  });
  return art;
}

function sheet(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  return c;
}

/** The page's own stone: a plain colour with the relief tile laid over it. */
const stoneSheet = (relief: HTMLImageElement, colour: string) =>
  sheet(512, 512, (g) => {
    g.fillStyle = colour;
    g.fillRect(0, 0, 512, 512);
    g.globalCompositeOperation = "hard-light";
    g.drawImage(relief, 0, 0, 512, 512);
  });

/** Carved script: dark strokes with light caught on their lower edge. */
const scriptSheet = (glyphs: HTMLImageElement) =>
  sheet(1024, 1024, (g) => {
    const tint = (colour: string) =>
      sheet(1024, 1024, (t) => {
        t.drawImage(glyphs, 0, 0, 1024, 1024);
        t.globalCompositeOperation = "source-in";
        t.fillStyle = colour;
        t.fillRect(0, 0, 1024, 1024);
      });
    g.globalAlpha = 0.45;
    g.drawImage(tint("#c4d0fa"), 2.2, 3.4);
    g.globalAlpha = 1;
    g.drawImage(tint("#262f57"), 0, 0);
  });

/** Courses of cut sandstone. Tiles both ways. */
const masonrySheet = (relief: HTMLImageElement) =>
  sheet(512, 512, (g) => {
    let seed = 9;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    g.fillStyle = "#94785c";
    g.fillRect(0, 0, 512, 512);
    const tones = ["#d8c09c", "#cfb48e", "#dfc9a6", "#cbae88", "#d5bb95"];
    for (let row = 0; row < 4; row++) {
      const shift = row % 2 ? 64 : 0;
      for (let col = 0; col < 4; col++) {
        const tone = tones[Math.floor(r() * tones.length)];
        for (const wrap of [0, -512]) {
          const x = col * 128 + shift + wrap + 3;
          const y = row * 128 + 3;
          g.fillStyle = tone;
          g.beginPath();
          g.roundRect(x, y, 122, 122, 7);
          g.fill();
          g.fillStyle = "rgba(255,236,196,.34)";
          g.fillRect(x + 6, y + 1, 110, 4);
          g.fillStyle = "rgba(92,62,44,.24)";
          g.fillRect(x + 5, y + 115, 112, 6);
        }
      }
    }
    g.globalCompositeOperation = "hard-light";
    g.globalAlpha = 0.8;
    g.drawImage(relief, 0, 0, 512, 512);
  });

const softDot = (inner: string, outer: string) =>
  sheet(128, 128, (g) => {
    const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fill.addColorStop(0, inner);
    fill.addColorStop(1, outer);
    g.fillStyle = fill;
    g.fillRect(0, 0, 128, 128);
  });

/** Title on a tablet ground smooth into the head of the stone, read from afar. */
function signSheet({ title, note }: StoneWords, fonts: { display: string; mono: string }) {
  return sheet(688, 208, (g) => {
    g.fillStyle = "#29325a";
    g.fillRect(0, 0, 688, 208);
    g.strokeStyle = "#0e1430";
    g.lineWidth = 5;
    g.strokeRect(2, 2, 684, 204);
    g.fillStyle = "#f59e0b";
    g.fillRect(24, 28, 8, 152);
    g.fillStyle = "#ffffff";
    g.textBaseline = "alphabetic";
    let size = 62;
    let lines: string[] = [];
    // Two lines at most, smaller until they fit
    for (; size >= 34; size -= 4) {
      g.font = `800 ${size}px ${fonts.display}`;
      lines = [""];
      for (const word of title.split(/\s+/)) {
        const next = `${lines[lines.length - 1]} ${word}`.trim();
        if (g.measureText(next).width <= 612 || !lines[lines.length - 1]) lines[lines.length - 1] = next;
        else lines.push(word);
      }
      if (lines.length <= (size > 50 ? 1 : 2)) break;
    }
    if (lines.length > 2) lines = [lines[0], `${lines[1]}…`];
    const top = lines.length === 1 ? 92 : 66;
    lines.forEach((line, i) => g.fillText(line, 52, top + i * size * 1.04, 612));
    g.fillStyle = "#fde047";
    g.font = `700 30px ${fonts.mono}`;
    g.fillText(note, 52, 174, 612);
  });
}

const GLOW_VERTEX = `varying vec2 vUv; varying float vY;
void main() { vUv = uv; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const GLOW_FRAGMENT = `uniform sampler2D uMask; uniform float uLit, uSweep, uTop; varying vec2 vUv; varying float vY;
void main() {
  float down = 0.5 - vY / uTop;
  float bar = smoothstep(0.24, 0.0, abs(down - uSweep * 1.5 + 0.25));
  float power = max(uLit, bar);
  vec3 c = mix(vec3(1.0, 0.56, 0.1), vec3(1.0, 0.76, 0.26), power);
  gl_FragColor = vec4(c, texture2D(uMask, vUv).a * power);
  #include <colorspace_fragment>
}`;

/** Lays a texture on a box at one scale on every side. */
function worldUv(geo: THREE.BufferGeometry, scale: number) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = abs(n.getX(i));
    const ny = abs(n.getY(i));
    if (nx > 0.6) uv.setXY(i, p.getZ(i) * scale, p.getY(i) * scale);
    else if (ny > 0.6) uv.setXY(i, p.getX(i) * scale, p.getZ(i) * scale);
    else uv.setXY(i, p.getX(i) * scale, p.getY(i) * scale);
  }
  return geo;
}

const MOODS = {
  dawn: {
    fog: 0xecd59c,
    top: "#fff0b4",
    mid: "#efd294",
    low: "#a98a66",
    hemi: [0xf6f0e4, 0x8a7a72, 2.0],
    key: [0xffedc4, 2.0],
    lamp: 0,
    wall: 0xffffff,
    shaft: 0.34,
    leaf: 0xffffff,
    outside: 0xffffff,
    stone: 0xffffff,
    red: 0xffffff,
  },
  dark: {
    fog: 0x1d1838,
    top: "#4a3b86",
    mid: "#251d47",
    low: "#0c0919",
    hemi: [0x8a9ae0, 0x232044, 1.35],
    key: [0xaebcff, 1.25],
    lamp: 3.2,
    wall: 0x8f92b8,
    shaft: 0.16,
    leaf: 0x5d7092,
    outside: 0x5a5aa8,
    stone: 0xc4bfae,
    red: 0xc0a0b0,
  },
} as const;

export async function createHallScene(opts: {
  dark: boolean;
  armament: boolean;
  onLost: () => void;
}): Promise<HallScene | null> {
  const [relief, glyphs, grassArt, frondArt, gladeArt] = await loadHallArt();
  const tier = getDetailTier();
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
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NoToneMapping;
  const shadows = tier !== "low";
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { position: "absolute", inset: "0", display: "block" });

  const scene = new THREE.Scene();
  const fog = new THREE.Fog(0, 4.2, 17);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.08, 60);

  const hemi = new THREE.HemisphereLight();
  const key = new THREE.DirectionalLight();
  key.castShadow = shadows;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  Object.assign(key.shadow.camera, { left: -4.5, right: 4.5, top: 5, bottom: -5, near: 0.5, far: 18 });
  const lamp = new THREE.PointLight(0xffc48a, 0, 9, 1.4);
  scene.add(hemi, key, key.target, lamp);
  // Stones riding down are drawn apart from the hall, under the same light
  for (const light of [hemi, key, lamp]) light.layers.enable(1);

  /* ---- Things that outlive a change of screen size ---- */
  const lasting = new ResourceTracker();
  const texture = (image: HTMLCanvasElement | HTMLImageElement, repeat = true) => {
    const t = lasting.trackTex(new THREE.Texture(image));
    t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = min(8, renderer.capabilities.getMaxAnisotropy());
    t.needsUpdate = true;
    return t;
  };
  const lambert = (o: THREE.MeshLambertMaterialParameters) =>
    lasting.trackMat(new THREE.MeshLambertMaterial(o));
  const glyphMask = texture(glyphs);
  const plainStone = texture(stoneSheet(relief, "#6a80cc"));
  const hardStone = texture(stoneSheet(relief, "#2a1e42"));
  const stoneMat = lambert({ map: plainStone });
  const redMat = lambert({ map: texture(stoneSheet(relief, "#b04a42")) });
  const scriptMat = lambert({ map: texture(scriptSheet(glyphs)), transparent: true, depthWrite: false });
  const wallMat = lambert({ map: texture(masonrySheet(relief)) });
  const friezeMat = lasting.trackMat(
    new THREE.MeshBasicMaterial({ map: glyphMask, color: 0x4a2f22, transparent: true, opacity: 0.42, depthWrite: false })
  );
  const grassMat = lambert({ map: texture(grassArt), transparent: true, depthWrite: false });
  const frondMat = lambert({ map: texture(frondArt, false), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const gladeMat = lasting.trackMat(new THREE.MeshBasicMaterial({ map: texture(gladeArt, false) }));
  const shaftMat = lasting.trackMat(
    new THREE.MeshBasicMaterial({
      map: texture(
        sheet(128, 256, (g) => {
          const across = g.createLinearGradient(0, 0, 128, 0);
          across.addColorStop(0, "rgba(255,255,255,0)");
          across.addColorStop(0.4, "rgba(255,255,255,.9)");
          across.addColorStop(0.65, "rgba(255,255,255,.6)");
          across.addColorStop(1, "rgba(255,255,255,0)");
          g.fillStyle = across;
          g.fillRect(0, 0, 128, 256);
          g.globalCompositeOperation = "destination-in";
          const down = g.createLinearGradient(0, 0, 0, 256);
          down.addColorStop(0, "#000");
          down.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = down;
          g.fillRect(0, 0, 128, 256);
        }),
        false
      ),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    })
  );
  const flameMat = lasting.trackMat(
    new THREE.SpriteMaterial({
      map: texture(softDot("rgba(255,214,130,1)", "rgba(255,110,20,0)"), false),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    })
  );
  const dustMap = texture(softDot("rgba(255,255,255,.75)", "rgba(255,255,255,0)"), false);
  const dust = Array.from({ length: 22 }, () => {
    const s = new THREE.Sprite(
      lasting.trackMat(new THREE.SpriteMaterial({ map: dustMap, transparent: true, depthWrite: false, opacity: 0, color: 0xe6cfa4 }))
    );
    s.visible = false;
    scene.add(s);
    return { s, life: 1, from: new THREE.Vector3(), push: new THREE.Vector3(), size: 0.3 };
  });

  /** The light at the far end, always filling the view. */
  const skyMat = lasting.trackMat(new THREE.MeshBasicMaterial({ fog: false, depthWrite: false }));
  const sky = new THREE.Mesh(lasting.trackGeo(new THREE.PlaneGeometry(1, 1)), skyMat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  let dark = opts.dark;
  let armament = opts.armament;
  let moodChanged = true;
  const applyMood = () => {
    const m = dark ? MOODS.dark : MOODS.dawn;
    fog.color.set(m.fog);
    hemi.color.set(m.hemi[0]);
    hemi.groundColor.set(m.hemi[1]);
    hemi.intensity = m.hemi[2];
    key.color.set(m.key[0]);
    key.intensity = m.key[1];
    lamp.intensity = m.lamp;
    wallMat.color.set(m.wall);
    stoneMat.color.set(m.stone);
    stoneMat.map = armament ? hardStone : plainStone;
    scriptMat.color.set(m.stone);
    redMat.color.set(m.red);
    grassMat.color.set(m.leaf);
    frondMat.color.set(m.leaf);
    gladeMat.color.set(m.outside);
    shaftMat.opacity = m.shaft;
    shaftMat.color.set(dark ? 0x9f8cff : 0xffe9a8);
    friezeMat.opacity = dark ? 0.6 : 0.42;
    flameMat.opacity = dark ? 0.95 : 0;
    skyMat.map?.dispose();
    skyMat.map = new THREE.CanvasTexture(
      sheet(4, 256, (g) => {
        const fill = g.createLinearGradient(0, 0, 0, 256);
        fill.addColorStop(0, m.top);
        fill.addColorStop(0.5, m.mid);
        fill.addColorStop(1, m.low);
        g.fillStyle = fill;
        g.fillRect(0, 0, 4, 256);
      })
    );
    skyMat.map.colorSpace = THREE.SRGBColorSpace;
    skyMat.needsUpdate = true;
    moodChanged = true;
  };
  applyMood();

  /* ---- Everything sized to the screen ---- */
  let l: HallLayout | null = null;
  let tracker = new ResourceTracker();
  let root = new THREE.Group();
  let stones: Stone[] = [];
  let words: StoneWords[] = [];
  let fonts = { display: "sans-serif", mono: "monospace" };
  let lost = false;

  const release = () => {
    root.traverse((o) => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).dispose());
    scene.remove(root);
    tracker.disposeAll();
    tracker = new ResourceTracker();
    root = new THREE.Group();
    stones = [];
  };

  const instances = (geo: THREE.BufferGeometry, mat: THREE.Material, at: [number, number, number, number?][]) => {
    const mesh = new THREE.InstancedMesh(tracker.trackGeo(geo), mat, at.length);
    const m = new THREE.Matrix4();
    at.forEach(([x, y, z, flip = 1], i) => {
      m.makeScale(flip, 1, 1).setPosition(x, y, z);
      mesh.setMatrixAt(i, m);
    });
    mesh.castShadow = mesh.receiveShadow = shadows;
    root.add(mesh);
    return mesh;
  };

  const buildHall = (h: HallLayout) => {
    const wallX = h.aside + 0.5 + 0.66;
    const wide = wallX * 2;
    const back = DEEP + 0.06;
    const rows = Array.from({ length: h.rows + 1 }, (_, i) => i);
    const end = -h.rows * h.run - 3.2;

    // Landings, and four steps up to each
    const deep = 0.75 + back;
    instances(
      worldUv(new THREE.BoxGeometry(wide, h.rise + 0.3, deep), 0.95),
      wallMat,
      rows.map((r) => [0, r * h.rise - (h.rise + 0.3) / 2, -r * h.run + 0.75 - deep / 2])
    );
    const tread = (h.run - deep) / 4;
    instances(
      worldUv(new THREE.BoxGeometry(wide, h.rise, tread + 0.01), 0.95),
      wallMat,
      rows.slice(0, -1).flatMap((r) =>
        [1, 2, 3, 4].map((j): [number, number, number] => [
          0,
          r * h.rise + (j * h.rise) / 5 - h.rise / 2,
          -r * h.run - back - (j - 0.5) * tread,
        ])
      )
    );
    instances(worldUv(new THREE.BoxGeometry(wide, 0.4, 5), 0.95), wallMat, [[0, -0.2, 3.2]]);
    instances(worldUv(new THREE.BoxGeometry(wide, 0.4, 3), 0.95), wallMat, [
      [0, h.rows * h.rise - 0.2, -h.rows * h.run - back - 1.4],
    ]);

    // Walls
    const long = 6 - end;
    const tall = h.rows * h.rise + 9;
    for (const side of [-1, 1]) {
      const geo = tracker.trackGeo(new THREE.PlaneGeometry(long, tall));
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * long * 0.66, uv.getY(i) * tall * 0.66);
      const wall = new THREE.Mesh(geo, wallMat);
      wall.rotation.y = (-side * PI) / 2;
      wall.position.set(side * wallX, tall / 2 - 1.5, (6 + end) / 2);
      wall.receiveShadow = shadows;
      root.add(wall);
    }

    // Columns between the rows, each with a tall panel of script beside it
    const columns = rows.flatMap((r) =>
      [-1, 1].map((side) => ({ side, x: side * (wallX - 0.2), y: r * h.rise, z: -r * h.run - back - 0.42 }))
    );
    const at = (dy: number, dz = 0) =>
      columns.map((c): [number, number, number, number] => [c.x, c.y + dy, c.z + dz, c.side]);
    instances(worldUv(new RoundedBoxGeometry(0.34, 4.4, 0.34, 2, 0.05), 0.8), wallMat, at(2.2));
    instances(worldUv(new RoundedBoxGeometry(0.5, 0.26, 0.5, 2, 0.04), 0.8), wallMat, at(0.13 + h.rise * 0.4));
    instances(worldUv(new RoundedBoxGeometry(0.5, 0.16, 0.5, 2, 0.04), 0.8), wallMat, at(2.5));
    const panel = tracker.trackGeo(new THREE.PlaneGeometry(1.2, 2.4));
    const uv = panel.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 6) / 16, (uv.getY(i) * 12) / 16);
    for (const c of columns) {
      const mesh = new THREE.Mesh(panel, friezeMat);
      mesh.rotation.y = (-c.side * PI) / 2;
      mesh.position.set(c.side * (wallX - 0.01), c.y + 1.75, c.z + h.run / 2);
      root.add(mesh);
      const flame = new THREE.Sprite(flameMat);
      flame.position.set(c.x - c.side * 0.2, c.y + 1.36, c.z + 0.22);
      flame.scale.set(0.34, 0.52, 1);
      root.add(flame);
    }
    instances(new THREE.CylinderGeometry(0.1, 0.05, 0.1, 12), wallMat, columns.map((c) => [c.x - c.side * 0.2, c.y + 1.19, c.z + 0.2]));

    // At the top the stair comes out into the glade again, through a gate
    const top = h.rows * h.rise;
    const gate = -h.rows * h.run - 2.1;
    const outside = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(8.2, 6)), gladeMat);
    outside.position.set(0, top + 2, gate - 1.6);
    root.add(outside);
    const post = max(0.3, wallX - 1.12);
    instances(worldUv(new THREE.BoxGeometry(post, 5, 0.5), 0.95), wallMat, [-1, 1].map((side) => [side * (wallX - post / 2), top + 2.5, gate]));
    instances(worldUv(new RoundedBoxGeometry(2.7, 0.42, 0.72, 2, 0.04), 0.95), wallMat, [[0, top + h.H + 1.05, gate + 0.04]]);
    instances(worldUv(new THREE.BoxGeometry(2.6, 3, 0.5), 0.95), wallMat, [[0, top + h.H + 2.7, gate]]);

    // Leaves that followed the light down, and grass at every stone's foot
    const leaf = tracker.trackGeo(new THREE.PlaneGeometry(0.95, 0.83));
    columns.forEach((c, i) => {
      if (i % 3 === 2) return;
      const mesh = new THREE.Mesh(leaf, frondMat);
      mesh.scale.x = -c.side;
      mesh.position.set(c.side * (wallX - 0.4), c.y + h.rise * 0.4 + 0.08, c.z + 0.34);
      root.add(mesh);
    });
    const tuft = tracker.trackGeo(new THREE.PlaneGeometry(1.24, 0.13));
    const tuv = tuft.attributes.uv;
    for (let i = 0; i < tuv.count; i++) tuv.setX(i, tuv.getX(i) * 0.95);
    for (let i = 0; i <= h.count; i++) {
      const s = seat(h, i);
      const mesh = new THREE.Mesh(tuft, grassMat);
      mesh.position.set(s.x, s.row * h.rise + 0.055, s.z + 0.05);
      root.add(mesh);
    }

    // Light falling through the broken roof, brightest on the uncarved stone
    const shaft = tracker.trackGeo(new THREE.PlaneGeometry(1.3, 5));
    rows.forEach((r) => {
      const mesh = new THREE.Mesh(shaft, shaftMat);
      const lastRow = r === h.rows;
      mesh.position.set(lastRow ? 0 : (r % 2 ? -1 : 1) * 0.5, r * h.rise + 2.4, -r * h.run - (lastRow ? 0.9 : 1.2));
      mesh.rotation.z = lastRow ? 0 : 0.34;
      mesh.scale.x = lastRow ? 1.7 : 1;
      root.add(mesh);
    });
  };

  const buildStones = (h: HallLayout) => {
    const block = tracker.trackGeo(new RoundedBoxGeometry(1, h.H, DEEP, 3, 0.018));
    worldUv(block, 0.9);
    const face = faceLayout(h);
    const script = new THREE.PlaneGeometry(CELLS * CELL, face.rows * CELL);
    tracker.trackGeo(script);
    const sign = tracker.trackGeo(new THREE.PlaneGeometry(0.86, 0.26));
    for (let i = 0; i <= h.count; i++) {
      const last = i === h.count;
      const group = new THREE.Group();
      const cube = new THREE.Mesh(block, last ? redMat : stoneMat);
      cube.position.z = -DEEP / 2;
      cube.castShadow = cube.receiveShadow = shadows;
      group.add(cube);
      let glow: THREE.ShaderMaterial | null = null;
      if (!last) {
        // Whole characters only, starting somewhere else on every stone
        const geo = tracker.trackGeo(script.clone());
        const uv = geo.attributes.uv;
        for (let k = 0; k < uv.count; k++)
          uv.setXY(k, (uv.getX(k) * CELLS + ((i * 3) % 16)) / 16, (uv.getY(k) * face.rows + ((i * 5) % 16)) / 16);
        const carved = new THREE.Mesh(geo, scriptMat);
        carved.position.z = 0.002;
        glow = tracker.trackMat(
          new THREE.ShaderMaterial({
            uniforms: { uMask: { value: glyphMask }, uLit: { value: 0 }, uSweep: { value: 0 }, uTop: { value: h.H } },
            vertexShader: GLOW_VERTEX,
            fragmentShader: GLOW_FRAGMENT,
            transparent: true,
            depthWrite: false,
          })
        );
        const shine = new THREE.Mesh(geo, glow);
        shine.position.z = 0.004;
        group.add(carved, shine);
      }
      group.userData.sign = sign;
      root.add(group);
      stones.push({ group, row: seat(h, i).row, glow, sign: null, lit: 0, sweep: 1 });
    }
  };

  /** Titles are painted the first time their stone comes into view. */
  const signFor = (stone: Stone, i: number) => {
    if (stone.sign || !words[i] || !l) return stone.sign;
    const map = tracker.trackTex(new THREE.CanvasTexture(signSheet(words[i], fonts)));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const mat = tracker.trackMat(new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0 }));
    stone.sign = new THREE.Mesh(stone.group.userData.sign, mat);
    stone.sign.position.set(0, l.H / 2 - 0.05 - 0.13, 0.007);
    stone.group.add(stone.sign);
    return stone.sign;
  };

  const handleLost = (e: Event) => {
    e.preventDefault();
    if (lost) return;
    lost = true;
    opts.onLost();
  };
  canvas.addEventListener("webglcontextlost", handleLost);

  const setLayer = (o: THREE.Object3D, layer: number) => {
    if (o.userData.layer === layer) return;
    o.traverse((c) => c.layers.set(layer));
    o.userData.layer = layer;
  };

  return {
    attach: (host) => host.appendChild(canvas),
    warm: () =>
      Promise.race([
        renderer.compileAsync(scene, camera).then(() => undefined, () => undefined),
        new Promise<void>((resolve) => window.setTimeout(resolve, 2500)),
      ]),
    build: (layout, nextWords, nextFonts) => {
      const lit = stones.map((s) => s.lit);
      release();
      l = layout;
      words = nextWords;
      fonts = nextFonts;
      const { w, h } = layout.view;
      // Titles are read from afar, so even modest phones get more than one dot per pixel
      const dpr = max(getCanvasDpr(), min(devicePixelRatio || 1, 1.5));
      renderer.setPixelRatio(min(dpr, Math.sqrt(PIXELS[tier] / (w * h))));
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = (Math.atan(h / 2 / layout.focal) * 360) / PI;
      camera.updateProjectionMatrix();
      buildHall(layout);
      buildStones(layout);
      stones.forEach((s, i) => (s.lit = lit[i] ?? 0));
      scene.add(root);
    },
    draw: (view, dt) => {
      if (lost || !l) return false;
      const h = l;
      const { w: vw, h: vh } = h.view;
      const { f, way } = view;
      const from = eye(h, f);
      let moving = moodChanged;
      moodChanged = false;

      camera.position.set(from.x, from.y, from.z);
      // Shifting the lens instead of tilting keeps every face square to the screen
      camera.setViewOffset(vw, vh, 0, vh / 2 - h.midY + view.shake, vw, vh);
      sky.position.set(from.x, from.y, from.z - 50);
      sky.scale.set((vw / h.focal) * 52, (vh / h.focal) * 104, 1);
      key.position.set(from.x - 3.4, from.y + 6.2, from.z + 2.4);
      key.target.position.set(from.x, from.y - 0.2, from.z - 4.2);
      lamp.position.set(from.x, from.y + 0.75, from.z - 1.7);

      const riders = new Map(way?.riders.map((r) => [r.i, r]));
      stones.forEach((stone, i) => {
        const { group, row, glow } = stone;
        const ahead = row - f;
        const rider = riders.get(i);
        group.visible = Boolean(rider) || (ahead > -0.66 && ahead < AHEAD);
        if (!group.visible) return;
        let signed = smooth(span(abs(ahead), 0.2, 0.55));
        let target: number;
        if (rider && way) {
          const pose = poseFor(h, rider.face, f);
          group.position.set(pose.x, pose.y, pose.z);
          group.scale.set(1, pose.stretch, 1);
          group.rotation.z = rider.turn;
          setLayer(group, 1);
          signed *= span(rider.ride, 0.8, 1);
          target = way.wake;
        } else {
          const s = seat(h, i);
          group.position.set(s.x, s.y - sunk(row, f) * (h.H + 0.1), s.z);
          group.scale.set(1, 1, 1);
          group.rotation.z = 0;
          setLayer(group, 0);
          target = view.hover === i ? 0.95 : dark || armament ? 0.42 : 0.1;
        }
        if (glow) {
          stone.lit += (target - stone.lit) * (1 - Math.exp(-dt * 9));
          if (abs(target - stone.lit) > 0.01) moving = true;
          else stone.lit = target;
          if (stone.sweep < 1) {
            stone.sweep = min(1, stone.sweep + dt / 0.75);
            moving = true;
          }
          glow.uniforms.uLit.value = stone.lit;
          glow.uniforms.uSweep.value = stone.sweep;
        }
        const sign = signFor(stone, i);
        if (sign) {
          (sign.material as THREE.MeshBasicMaterial).opacity = signed;
          sign.visible = signed > 0.01;
          sign.layers.set(rider ? 1 : 0);
        }
      });

      for (const d of dust) {
        if (d.life >= 1) continue;
        d.life = min(1, d.life + dt / 0.95);
        const out = 1 - (1 - d.life) ** 3;
        d.s.position.copy(d.from).addScaledVector(d.push, out);
        d.s.scale.setScalar(d.size * (0.4 + out * 1.2));
        d.s.material.opacity = (1 - d.life) * (dark ? 0.35 : 0.7);
        d.s.visible = d.life < 1;
        moving = true;
      }

      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, vw, vh);
      renderer.clear();
      if (way) {
        const ceiling = max(0, way.ceiling);
        if (ceiling < vh) {
          camera.layers.set(0);
          renderer.setScissorTest(true);
          renderer.setScissor(0, 0, vw, vh - ceiling);
          renderer.setViewport(0, -way.ceiling, vw, vh);
          renderer.render(scene, camera);
          renderer.setScissorTest(false);
          renderer.setViewport(0, 0, vw, vh);
        }
        renderer.clearDepth();
        camera.layers.set(1);
        renderer.render(scene, camera);
      } else {
        camera.layers.set(0);
        renderer.render(scene, camera);
      }
      return moving;
    },
    read: (i) => {
      if (stones[i]) stones[i].sweep = 0;
    },
    land: (landed) => {
      if (!l) return;
      const h = l;
      dust.forEach((d, k) => {
        const i = landed[k % landed.length];
        if (i === undefined) return;
        const s = seat(h, i);
        const side = Math.random() * 2 - 1;
        d.from.set(s.x + side * 0.5, s.row * h.rise + 0.06, s.z + 0.12);
        d.push.set(side * 0.55, 0.1 + Math.random() * 0.22, 0.1 + Math.random() * 0.25);
        d.size = 0.28 + Math.random() * 0.34;
        d.life = Math.random() * 0.12;
      });
    },
    setMood: (mood) => {
      dark = mood.dark;
      armament = mood.armament;
      applyMood();
    },
    dispose: () => {
      canvas.removeEventListener("webglcontextlost", handleLost);
      release();
      skyMat.map?.dispose();
      lasting.disposeAll();
      key.shadow.map?.dispose();
      renderer.dispose();
      if (!lost) renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

/** The stone under a point on screen, nearest first. */
export function stoneAt(l: HallLayout, f: number, x: number, y: number) {
  const from = max(0, Math.floor(f) * l.per);
  for (let i = from; i <= min(l.count, from + AHEAD * l.per); i++) {
    const r = faceOf(l, i, f);
    if (r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}
