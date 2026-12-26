import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getDetailTier, type PerfTier } from "@/lib/perfProfile";
import { RIM, type ChestShape } from "./chestShape";
import { createSurface } from "./surfaces";
import type { RenderTracker } from "./tracker";

/* ============================================================================
   MARINE HQ TREASURE CHEST
   Oak planks, iron straps and a brass lock around a heap of Berry coins. The
   lid is its own group hinged at the back edge, lined with navy cloth.
   ============================================================================ */

const { PI, sin, cos, hypot, max, min } = Math;

interface ChestDetail {
  oakW: number;
  oakH: number;
  fruitW: number;
  fruitH: number;
  coinTex: number;
  anisotropy: number;
  boxSegs: number;
  rivetW: number;
  rivetH: number;
  ringRad: number;
  ringTub: number;
  plateSegs: number;
  holeSegs: number;
  bowSteps: number;
  pinSegs: number;
  bedSegX: number;
  bedSegZ: number;
  coinSegs: number;
  coinSimple: boolean;
  coinR: number;
  coinDensity: number;
  coinMax: number;
  coinCastShadow: boolean;
  gobletSegs: number;
  fruitSphereW: number;
  fruitSphereH: number;
  stemSegs: number;
  stemRad: number;
}

const DETAIL_BY_TIER: Record<PerfTier, ChestDetail> = {
  high: {
    oakW: 1024,
    oakH: 320,
    fruitW: 512,
    fruitH: 256,
    coinTex: 128,
    anisotropy: 8,
    boxSegs: 2,
    rivetW: 10,
    rivetH: 7,
    ringRad: 10,
    ringTub: 26,
    plateSegs: 28,
    holeSegs: 16,
    bowSteps: 30,
    pinSegs: 14,
    bedSegX: 40,
    bedSegZ: 28,
    coinSegs: 16,
    coinSimple: false,
    coinR: 0.135,
    coinDensity: 3.4,
    coinMax: 840,
    coinCastShadow: true,
    gobletSegs: 26,
    fruitSphereW: 26,
    fruitSphereH: 18,
    stemSegs: 16,
    stemRad: 7,
  },
  medium: {
    oakW: 768,
    oakH: 240,
    fruitW: 384,
    fruitH: 192,
    coinTex: 128,
    anisotropy: 4,
    boxSegs: 1,
    rivetW: 8,
    rivetH: 6,
    ringRad: 8,
    ringTub: 20,
    plateSegs: 20,
    holeSegs: 12,
    bowSteps: 22,
    pinSegs: 10,
    bedSegX: 30,
    bedSegZ: 22,
    coinSegs: 12,
    coinSimple: true,
    coinR: 0.145,
    coinDensity: 2.5,
    coinMax: 520,
    coinCastShadow: true,
    gobletSegs: 20,
    fruitSphereW: 20,
    fruitSphereH: 14,
    stemSegs: 12,
    stemRad: 6,
  },
  low: {
    oakW: 512,
    oakH: 160,
    fruitW: 256,
    fruitH: 128,
    coinTex: 96,
    anisotropy: 1,
    boxSegs: 1,
    rivetW: 6,
    rivetH: 5,
    ringRad: 6,
    ringTub: 14,
    plateSegs: 16,
    holeSegs: 10,
    bowSteps: 16,
    pinSegs: 8,
    bedSegX: 20,
    bedSegZ: 14,
    coinSegs: 10,
    coinSimple: true,
    coinR: 0.16,
    coinDensity: 1.75,
    coinMax: 320,
    coinCastShadow: false,
    gobletSegs: 14,
    fruitSphereW: 14,
    fruitSphereH: 10,
    stemSegs: 8,
    stemRad: 5,
  },
};

const JEWEL_COLORS = [0xd4163c, 0x12a066, 0x2a6cf0, 0xb03bea] as const;

/** Skip expensive CPU raycasting against hundreds of instanced coins/gems; the gold floor mound handles hits. */
const NOOP_RAYCAST = () => {};

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let oakCanvas: HTMLCanvasElement | null = null;
let oakCanvasKey = "";

/** Sawn oak: long fibres that bend around the odd knot. Drawn once per visit. */
function oakGrain(W: number, H: number) {
  const key = `${W}x${H}`;
  if (oakCanvas && oakCanvasKey === key) return oakCanvas;
  const rnd = seeded(91);
  const row = Array.from({ length: 512 }, rnd);
  const noise = (x: number) => {
    const i = Math.floor(x);
    const t = x - i;
    const k = t * t * (3 - 2 * t);
    return row[i & 511] * (1 - k) + row[(i + 1) & 511] * k;
  };
  const knots = Array.from({ length: 5 }, (_, i) => {
    const r = 0.05 + rnd() * 0.05;
    const invR2 = 1 / (r * r);
    return {
      x: (i + 0.2 + rnd() * 0.6) / 5,
      y: 0.12 + rnd() * 0.76,
      r,
      invR2,
      invHeartR2: invR2 / 0.09,
    };
  });
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const img = g.createImageData(W, H);
  const data = img.data;
  const invW = 1 / W;
  const invH = 1 / H;
  const scaleY = 320 / H;
  for (let py = 0; py < H; py++) {
    const y = py * invH;
    const pyScaled = py * scaleY * 7.3;
    for (let px = 0; px < W; px++) {
      const x = px * invW;
      let v = y + (noise(x * 5 + 40) - 0.5) * 0.07 + (noise(x * 13 + y * 2) - 0.5) * 0.02;
      let heart = 0;
      for (let ki = 0; ki < knots.length; ki++) {
        const k = knots[ki];
        const dx = (x - k.x) * 1.9;
        const dy = y - k.y;
        const d2 = dx * dx + dy * dy;
        const near = Math.exp(-d2 * k.invR2);
        v += Math.sign(dy) * near * k.r * 0.75;
        heart = max(heart, Math.exp(-(dx * dx * 3 + dy * dy) * k.invHeartR2));
      }
      const rings = noise(v * 26 + 7);
      const fibre = noise(v * 92 + 100 + noise(x * 9) * 0.8);
      const pore = max(0, noise(v * 210 + 300) * noise(x * 46 + pyScaled) - 0.5) * 1.5;
      const l = 0.76 + (rings - 0.5) * 0.25 + (fibre - 0.5) * 0.2 - pore * 0.3 - heart * 0.42;
      const i = (py * W + px) * 4;
      data[i] = min(255, 255 * l);
      data[i + 1] = min(255, 255 * l * (0.965 - heart * 0.1));
      data[i + 2] = min(255, 255 * l * (0.9 - heart * 0.14));
      data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  oakCanvas = c;
  oakCanvasKey = key;
  return c;
}

/** Collects small parts and bakes them into one mesh per material. */
class Parts {
  private list: THREE.BufferGeometry[] = [];
  private rnd = seeded(5);
  private mat = new THREE.Matrix4();
  private unitRivet: THREE.BufferGeometry | null = null;

  /** `grain` maps the oak texture along that axis, shifted for every plank. */
  constructor(
    private grain?: "x" | "z",
    private boxSegs = 2,
    private rivetW = 10,
    private rivetH = 7
  ) {}

  private plankUv(geo: THREE.BufferGeometry) {
    const { position: p, normal: n } = geo.attributes;
    const uv = new Float32Array(p.count * 2);
    const du = this.rnd() * 9;
    const dv = this.rnd() * 9;
    for (let i = 0; i < p.count; i++) {
      const along = this.grain === "x" ? p.getX(i) : p.getZ(i);
      const side = this.grain === "x" ? p.getZ(i) : p.getX(i);
      const flat = Math.abs(n.getY(i)) > 0.6;
      uv[i * 2] = along / 3.4 + du;
      uv[i * 2 + 1] = (flat ? side : p.getY(i)) / 1.1 + dv;
    }
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  }

  add(geo: THREE.BufferGeometry, matrix?: THREE.Matrix4, shade = 1) {
    const flat = geo.index ? geo.toNonIndexed() : geo;
    if (flat !== geo) geo.dispose();
    for (const name of Object.keys(flat.attributes)) {
      if (name !== "position" && name !== "normal") flat.deleteAttribute(name);
    }
    if (this.grain) this.plankUv(flat);
    if (matrix) flat.applyMatrix4(matrix);
    const tint = new Float32Array(flat.attributes.position.count * 3).fill(shade);
    flat.setAttribute("color", new THREE.BufferAttribute(tint, 3));
    this.list.push(flat);
    return this;
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, shade = 1, r = 0.02) {
    const geo = new RoundedBoxGeometry(w, h, d, this.boxSegs, min(r, w / 2.1, h / 2.1, d / 2.1));
    this.mat.makeTranslation(x, y, z);
    return this.add(geo, this.mat, shade);
  }

  /** Plain sharp box for interior shadow blockers where bevels are never seen. */
  plainBox(w: number, h: number, d: number, x: number, y: number, z: number, shade = 1) {
    const geo = new THREE.BoxGeometry(w, h, d);
    this.mat.makeTranslation(x, y, z);
    return this.add(geo, this.mat, shade);
  }

  rivet(x: number, y: number, z: number, r = 0.042) {
    if (!this.unitRivet) {
      const raw = new THREE.SphereGeometry(1, this.rivetW, this.rivetH);
      this.unitRivet = raw.toNonIndexed();
      raw.dispose();
      for (const name of Object.keys(this.unitRivet.attributes)) {
        if (name !== "position" && name !== "normal") this.unitRivet.deleteAttribute(name);
      }
    }
    const geo = this.unitRivet.clone();
    this.mat.makeScale(r, r, r).setPosition(x, y, z);
    return this.add(geo, this.mat);
  }

  bake(
    tracker: RenderTracker,
    mat: THREE.Material,
    parent: THREE.Object3D,
    warp?: (p: THREE.Vector3) => void
  ) {
    const geo = tracker.trackGeo(mergeGeometries(this.list));
    for (let i = 0; i < this.list.length; i++) this.list[i].dispose();
    this.list.length = 0;
    this.unitRivet?.dispose();
    this.unitRivet = null;
    if (warp) {
      const pos = geo.attributes.position;
      const p = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        warp(p.fromBufferAttribute(pos, i));
        pos.setXYZ(i, p.x, p.y, p.z);
      }
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
}

let coinFaceCanvas: HTMLCanvasElement | null = null;
let coinFaceSize = 0;

/** Struck face of a Berry coin, used for both relief and wear. */
function coinFace(tracker: RenderTracker, size: number, anisotropy: number) {
  if (!coinFaceCanvas || coinFaceSize !== size) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d")!;
    g.scale(size / 128, size / 128);
    g.fillStyle = "#d6d6d6";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = g.fillStyle = "#ffffff";
    g.lineWidth = 4;
    g.setLineDash([3, 5]);
    g.beginPath();
    g.arc(64, 64, 45, 0, PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(53, 36);
    g.lineTo(53, 92);
    g.moveTo(53, 40);
    g.bezierCurveTo(88, 36, 88, 64, 55, 64);
    g.bezierCurveTo(94, 64, 92, 92, 53, 89);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(61, 26);
    g.lineTo(61, 102);
    g.stroke();
    coinFaceCanvas = c;
    coinFaceSize = size;
  }
  const tex = tracker.trackTex(new THREE.CanvasTexture(coinFaceCanvas));
  tex.anisotropy = anisotropy;
  if (anisotropy <= 1) {
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
  }
  return tex;
}

function coinGeometry(tracker: RenderTracker, r: number, segs: number, simple: boolean) {
  const t = r * 0.11;
  const profile: Array<[number, number]> = simple
    ? [
        [0, -t],
        [r * 0.9, -t * 1.4],
        [r, -t * 0.8],
        [r, t * 0.8],
        [r * 0.9, t * 1.4],
        [0, t],
      ]
    : [
        [0, -t],
        [r * 0.82, -t],
        [r * 0.86, -t * 1.5],
        [r * 0.97, -t * 1.5],
        [r, -t],
        [r, t],
        [r * 0.97, t * 1.5],
        [r * 0.86, t * 1.5],
        [r * 0.82, t],
        [0, t],
      ];
  const geo = new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    segs
  );
  const { position, uv } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, 0.5 + position.getX(i) / r / 2, 0.5 - position.getZ(i) / r / 2);
  }
  return tracker.trackGeo(geo);
}

let fruitCanvas: HTMLCanvasElement | null = null;
let fruitCanvasKey = "";

function devilFruitCanvas(W: number, H: number) {
  const key = `${W}x${H}`;
  if (fruitCanvas && fruitCanvasKey === key) return fruitCanvas;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.scale(W / 512, H / 256);
  g.fillStyle = "#6a2a9c";
  g.fillRect(0, 0, 512, 256);
  g.lineCap = "round";
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      const x = col * 64 + (row % 2 ? 32 : 0) + 16;
      const y = row * 62 + 34;
      for (const [color, width] of [["#3c1363", 11], ["#a765d6", 5]] as const) {
        g.strokeStyle = color;
        g.lineWidth = width;
        for (const wrap of [0, -512]) {
          g.beginPath();
          for (let a = 0; a < PI * 3.6; a += 0.2) {
            g.lineTo(x + wrap + cos(a) * (3 + a * 2), y + sin(a) * (3 + a * 2));
          }
          g.stroke();
        }
      }
    }
  }
  fruitCanvas = c;
  fruitCanvasKey = key;
  return c;
}

/** Gomu Gomu no Mi: purple rind covered in curls. */
function devilFruit(tracker: RenderTracker, detail: ChestDetail) {
  const map = tracker.trackTex(new THREE.CanvasTexture(devilFruitCanvas(detail.fruitW, detail.fruitH)));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  if (detail.anisotropy <= 1) {
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
  }

  const group = new THREE.Group();
  const rind = new THREE.Mesh(
    tracker.trackGeo(new THREE.SphereGeometry(0.27, detail.fruitSphereW, detail.fruitSphereH)),
    tracker.trackMat(
      new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2, roughness: 0.38 })
    )
  );
  rind.scale.y = 0.92;
  const curl = new THREE.CatmullRomCurve3(
    [[0, 0.22, 0], [0.02, 0.36, 0], [0.12, 0.42, 0.02], [0.17, 0.35, 0.04], [0.11, 0.31, 0.04]].map(
      ([x, y, z]) => new THREE.Vector3(x, y, z)
    )
  );
  const stem = new THREE.Mesh(
    tracker.trackGeo(new THREE.TubeGeometry(curl, detail.stemSegs, 0.027, detail.stemRad)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x4f8f35, roughness: 0.6 }))
  );
  group.add(rind, stem);
  group.traverse((o) => (o.castShadow = o.receiveShadow = true));
  return group;
}

export interface TreasureChest {
  group: THREE.Group;
  /** Hinged at the back rim. rotation.x runs from 0 (shut) to about -PI/2 - tilt. */
  lid: THREE.Group;
  /** Sinks a little when the lid comes down. */
  hoard: THREE.Group;
  /** Coins that jump when the chest opens. */
  spray: THREE.InstancedMesh;
  /** Lid-local height of the cloth the warrants are pinned to. */
  liningY: number;
  /** Surface of the treasure at a point, in chest space. */
  heapAt: (x: number, z: number) => number;
}

export const SPRAY_COUNT = 46;

export function createTreasureChest(
  tracker: RenderTracker,
  shape: ChestShape,
  tier: PerfTier = getDetailTier()
): TreasureChest {
  const detail = DETAIL_BY_TIER[tier];
  const { w: W, d: D, h: H, arch: A } = shape;
  const group = new THREE.Group();
  const lid = new THREE.Group();
  const hoard = new THREE.Group();
  const rnd = seeded(27);
  const shade = () => 0.78 + rnd() * 0.3;

  const grain = tracker.trackTex(new THREE.CanvasTexture(oakGrain(detail.oakW, detail.oakH)));
  grain.colorSpace = THREE.SRGBColorSpace;
  grain.wrapS = grain.wrapT = THREE.MirroredRepeatWrapping;
  grain.anisotropy = detail.anisotropy;
  if (detail.anisotropy <= 1) {
    grain.generateMipmaps = false;
    grain.minFilter = THREE.LinearFilter;
  }
  const oak = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb4713f, map: grain, bumpMap: grain, bumpScale: 2.4, roughness: 0.62,
      envMapIntensity: 0.75, vertexColors: true,
    })
  );
  const iron = createSurface(tracker, "iron", { color: 0x4a4e5c, vertexColors: true, detailBump: 0.006 });
  const brass = createSurface(tracker, "brass", { color: 0xd8a13d, vertexColors: true });
  const dark = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x140b06, roughness: 1, vertexColors: true }));

  // A chest that narrows toward its feet has more character than a crate.
  const taper = (p: THREE.Vector3) => {
    const k = 0.925 + 0.075 * max(0, min(1, p.y / H));
    p.x *= k;
    p.z *= k;
  };

  /* ---- Body ---- */
  const long = new Parts("x", detail.boxSegs, detail.rivetW, detail.rivetH);
  const short = new Parts("z", detail.boxSegs, detail.rivetW, detail.rivetH);
  const straps = new Parts(undefined, detail.boxSegs, detail.rivetW, detail.rivetH);
  const fittings = new Parts(undefined, detail.boxSegs, detail.rivetW, detail.rivetH);
  const shadows = new Parts(undefined, 1, detail.rivetW, detail.rivetH);
  const rows = max(3, Math.round(H / 0.36));
  const plank = H / rows;
  for (let i = 0; i < rows; i++) {
    const y = plank * (i + 0.5);
    for (const s of [-1, 1]) {
      long.box(W, plank - 0.014, RIM, 0, y, s * (D / 2 - RIM / 2), shade(), 0.025);
      short.box(RIM, plank - 0.014, D - RIM * 2, s * (W / 2 - RIM / 2), y, 0, shade(), 0.025);
    }
  }
  // Fills the seams between planks with darkness instead of daylight
  for (const s of [-1, 1]) {
    shadows.plainBox(W - 0.06, H - 0.05, RIM * 0.55, 0, H / 2, s * (D / 2 - RIM / 2));
    shadows.plainBox(RIM * 0.55, H - 0.05, D - 0.06, s * (W / 2 - RIM / 2), H / 2, 0);
  }
  shadows.plainBox(W - 0.1, 0.1, D - 0.1, 0, 0.08, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      long.box(0.5, 0.16, 0.42, sx * (W / 2 - 0.3), -0.05, sz * (D / 2 - 0.24), 0.62, 0.04);
    }
  }

  const strapX = [-W * 0.29, W * 0.29];
  const front = D / 2;
  const tmpMat = new THREE.Matrix4();
  const rotY = new THREE.Matrix4().makeRotationY(PI / 2);
  const rotZ = new THREE.Matrix4().makeRotationZ(PI);
  for (const s of [-1, 1]) {
    for (const x of strapX) {
      straps.box(0.27, H, 0.05, x, H / 2, s * (front + 0.015));
      for (let y = 0.14; y < H - 0.24; y += 0.3) fittings.rivet(x, y, s * (front + 0.045));
    }
    // Skirt and rim bands
    straps.box(W + 0.08, 0.15, 0.06, 0, 0.075, s * (front + 0.015));
    straps.box(0.06, 0.15, D + 0.08, s * (W / 2 + 0.015), 0.075, 0);
    straps.box(W + 0.08, 0.13, 0.06, 0, H - 0.065, s * (front + 0.015));
    straps.box(0.06, 0.13, D + 0.08, s * (W / 2 + 0.015), H - 0.065, 0);
    // Corner irons
    for (const sz of [-1, 1]) {
      straps.box(0.32, H, 0.055, s * (W / 2 - 0.14), H / 2, sz * (front + 0.02));
      straps.box(0.055, H, 0.32, s * (W / 2 + 0.02), H / 2, sz * (front - 0.14));
      for (let y = 0.2; y < H - 0.12; y += (H - 0.4) / 2 - 0.001) {
        fittings.rivet(s * (W / 2 - 0.16), y, sz * (front + 0.05), 0.05);
        fittings.rivet(s * (W / 2 + 0.05), y, sz * (front - 0.16), 0.05);
      }
    }
    // Ring handles
    const ring = new THREE.TorusGeometry(0.25, 0.036, detail.ringRad, detail.ringTub, PI);
    tmpMat.makeTranslation(s * (W / 2 + 0.1), H * 0.6, 0).multiply(rotY).multiply(rotZ);
    fittings.add(ring, tmpMat);
    for (const sz of [-1, 1]) straps.box(0.12, 0.17, 0.13, s * (W / 2 + 0.06), H * 0.6, sz * 0.25);
  }
  // Brass lip around the mouth; from above it frames the treasure
  for (const s of [-1, 1]) {
    fittings.box(W - RIM, 0.045, 0.055, 0, H + 0.004, s * (D / 2 - RIM + 0.012), 1, 0.012);
    fittings.box(0.055, 0.045, D - RIM, s * (W / 2 - RIM + 0.012), H + 0.004, 0, 1, 0.012);
  }

  /* Lock */
  const lockH = min(0.62, H * 0.6);
  const lockY = H - lockH / 2 - 0.12;
  fittings.box(0.62, lockH, 0.09, 0, lockY, front + 0.05, 1, 0.035);
  const plate = new THREE.CylinderGeometry(lockH * 0.36, lockH * 0.36, 0.05, detail.plateSegs);
  plate.rotateX(PI / 2).translate(0, lockY - lockH * 0.08, front + 0.105);
  fittings.add(plate, undefined, 0.82);
  const hole = new THREE.CylinderGeometry(0.052, 0.052, 0.03, detail.holeSegs);
  hole.rotateX(PI / 2).translate(0, lockY - lockH * 0.03, front + 0.125);
  shadows.add(hole);
  shadows.plainBox(0.044, 0.16, 0.03, 0, lockY - lockH * 0.03 - 0.09, front + 0.125);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) fittings.rivet(sx * 0.255, lockY + sy * (lockH / 2 - 0.06), front + 0.095, 0.03);
  }

  long.bake(tracker, oak, group, taper);
  short.bake(tracker, oak, group, taper);
  straps.bake(tracker, iron, group, taper);
  fittings.bake(tracker, brass, group, taper);
  shadows.bake(tracker, dark, group, taper);

  /* ---- Lid. Local origin is the hinge, z runs to the front, y is up when shut ---- */
  const wall = 0.15;
  const lidLong = new Parts("x", detail.boxSegs, detail.rivetW, detail.rivetH);
  const lidShort = new Parts("z", detail.boxSegs, detail.rivetW, detail.rivetH);
  const lidStraps = new Parts(undefined, detail.boxSegs, detail.rivetW, detail.rivetH);
  const lidFittings = new Parts(undefined, detail.boxSegs, detail.rivetW, detail.rivetH);
  const arcAt = (a: number, grow: number) =>
    new THREE.Vector2(D / 2 - cos(a) * (D / 2 + grow), wall + sin(a) * (A + grow));

  lidLong.box(W, wall, RIM, 0, wall / 2, RIM / 2, shade());
  lidLong.box(W, wall, RIM, 0, wall / 2, D - RIM / 2, shade());
  for (const s of [-1, 1]) lidShort.box(RIM, wall, D - RIM * 2, s * (W / 2 - RIM / 2), wall / 2, D / 2, shade());

  const staves = 8;
  const rotX = new THREE.Matrix4();
  for (let i = 0; i < staves; i++) {
    const a = arcAt((i / staves) * PI, 0);
    const b = arcAt(((i + 1) / staves) * PI, 0);
    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5;
    tmpMat
      .makeTranslation(0, midY - 0.035, midX)
      .multiply(rotX.makeRotationX(-Math.atan2(b.y - a.y, b.x - a.x)));
    lidLong.add(
      new RoundedBoxGeometry(W - 0.03, 0.1, a.distanceTo(b) + 0.012, detail.boxSegs, 0.022),
      tmpMat,
      shade()
    );
  }

  /** A strip bent over the lid, `width` wide and `t` thick. */
  const bowBasis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(-1, 0, 0)
  );
  const bow = (x: number, width: number, inner: number, outer: number) => {
    const steps = detail.bowSteps;
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= steps; i++) pts.push(arcAt((i / steps) * PI, outer));
    for (let i = steps; i >= 0; i--) {
      pts.push(inner <= -A ? new THREE.Vector2(arcAt((i / steps) * PI, 0).x, wall - 0.01) : arcAt((i / steps) * PI, inner));
    }
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), {
      depth: width, bevelEnabled: false, curveSegments: 1,
    });
    const turn = tmpMat.copy(bowBasis);
    turn.setPosition(x + width / 2, 0, 0);
    return { geo, turn };
  };
  for (const s of [-1, 1]) {
    const cap = bow(s * (W / 2 - 0.09), 0.1, -99, -0.03);
    lidShort.add(cap.geo, cap.turn, 0.86);
    const edge = bow(s * (W / 2 - 0.07), 0.24, -0.09, 0.05);
    lidStraps.add(edge.geo, edge.turn);
    lidStraps.box(0.06, 0.13, D + 0.08, s * (W / 2 + 0.015), 0.075, D / 2);
  }
  for (const x of strapX) {
    const strap = bow(x, 0.27, -0.04, 0.05);
    lidStraps.add(strap.geo, strap.turn);
  }
  for (const x of [...strapX, -(W / 2 - 0.07), W / 2 - 0.07]) {
    for (let i = 1; i < 10; i++) {
      const p = arcAt((i / 10) * PI, 0.055);
      lidFittings.rivet(x, p.y, p.x);
    }
  }
  lidStraps.box(W + 0.08, 0.13, 0.06, 0, 0.075, D + 0.015);
  lidStraps.box(W + 0.08, 0.13, 0.06, 0, 0.075, -0.015);
  // Hasp folds over the lock plate
  lidFittings.box(0.34, 0.42, 0.055, 0, 0.0, D + 0.075, 1, 0.027);
  lidFittings.rivet(0, 0.1, D + 0.105, 0.045);
  for (const x of strapX) {
    const pin = new THREE.CylinderGeometry(0.062, 0.062, 0.42, detail.pinSegs);
    lidFittings.add(pin.rotateZ(PI / 2).translate(x, 0, -0.05));
  }

  // Navy cloth set back inside the frame, with a brass bead around it
  const liningY = 0.035;
  const cloth = new Parts(undefined, 1);
  cloth.plainBox(W - RIM * 2 + 0.02, 0.05, D - RIM * 2 + 0.02, 0, liningY + 0.025, D / 2, 1);
  for (const s of [-1, 1]) {
    lidFittings.box(W - RIM * 2 + 0.05, 0.05, 0.035, 0, 0.02, D / 2 + s * (D / 2 - RIM), 1, 0.012);
    lidFittings.box(0.035, 0.05, D - RIM * 2 + 0.05, s * (W / 2 - RIM), 0.02, D / 2, 1, 0.012);
  }

  lidLong.bake(tracker, oak, lid);
  lidShort.bake(tracker, oak, lid);
  lidStraps.bake(tracker, iron, lid);
  lidFittings.bake(tracker, brass, lid);
  cloth.bake(
    tracker,
    createSurface(tracker, "cloth", { color: 0x27457e, vertexColors: true, detailScale: 0.8 }),
    lid
  );
  lid.position.set(0, H, -D / 2);
  group.add(lid);

  /* ---- Hoard ---- */
  const inX = W / 2 - RIM;
  const inZ = D / 2 - RIM;
  const heapAt = (x: number, z: number) => {
    const fall = max(0, 1 - hypot(x / inX, z / inZ) ** 2);
    return H - 0.13 + fall * 0.3 + sin(x * 3.1 + 1) * cos(z * 2.7) * 0.05 * (0.4 + fall);
  };
  const bed = tracker.trackGeo(new THREE.PlaneGeometry(inX * 2, inZ * 2, detail.bedSegX, detail.bedSegZ));
  bed.rotateX(-PI / 2);
  for (let i = 0, p = bed.attributes.position; i < p.count; i++) {
    p.setY(i, heapAt(p.getX(i), p.getZ(i)) - 0.05);
  }
  bed.computeVertexNormals();
  const floor = new THREE.Mesh(
    bed,
    createSurface(tracker, "gold", { color: 0xd98a16, detailScale: 1.6, detailBump: 0.04, roughness: 0.42 })
  );
  floor.receiveShadow = true;
  hoard.add(floor);

  const coinR = detail.coinR;
  const face = coinFace(tracker, detail.coinTex, min(detail.anisotropy, 4));
  const coinMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      map: face, bumpMap: face, bumpScale: 1.6, metalness: 1, roughness: 0.27, envMapIntensity: 1.25,
    })
  );
  const coinGeo = coinGeometry(tracker, coinR, detail.coinSegs, detail.coinSimple);
  const count = Math.round(min(detail.coinMax, ((inX * inZ * 4) / (PI * coinR * coinR)) * detail.coinDensity));
  const coins = new THREE.InstancedMesh(coinGeo, coinMat, count);
  const spray = new THREE.InstancedMesh(coinGeo, coinMat, SPRAY_COUNT);
  const o = new THREE.Object3D();
  const metal = new THREE.Color();
  const mint = (mesh: THREE.InstancedMesh, i: number) => {
    const silver = rnd() < 0.05;
    metal.setHSL(silver ? 0.1 : 0.098 + rnd() * 0.022, silver ? 0.08 : 1, silver ? 0.78 : 0.53 + rnd() * 0.08);
    mesh.setColorAt(i, metal);
  };
  for (let i = 0; i < count; i++) {
    const x = (rnd() * 2 - 1) * (inX - coinR * 0.8);
    const z = (rnd() * 2 - 1) * (inZ - coinR * 0.8);
    const steep = rnd() < 0.14 ? 1.1 : 0.34;
    o.position.set(x, heapAt(x, z) - 0.035 + (i / count) * 0.075, z);
    o.rotation.set((rnd() - 0.5) * 2 * steep, rnd() * PI * 2, (rnd() - 0.5) * 2 * steep);
    o.updateMatrix();
    coins.setMatrixAt(i, o.matrix);
    mint(coins, i);
  }
  coins.castShadow = detail.coinCastShadow;
  coins.receiveShadow = true;
  coins.raycast = NOOP_RAYCAST;
  hoard.add(coins);
  o.scale.setScalar(0);
  o.updateMatrix();
  for (let i = 0; i < SPRAY_COUNT; i++) {
    spray.setMatrixAt(i, o.matrix);
    mint(spray, i);
  }
  spray.frustumCulled = false;
  spray.visible = false;
  spray.raycast = NOOP_RAYCAST;
  group.add(spray);

  /* Gems (single instanced draw call with per-instance colored emissive), goblet, and suspicious fruit */
  const cut = new THREE.CylinderGeometry(0.6, 1, 0.42, 8, 1).translate(0, 0.21, 0);
  const point = new THREE.CylinderGeometry(1, 0, 1.05, 8, 1).translate(0, -0.525, 0);
  const cutFlat = cut.toNonIndexed();
  const pointFlat = point.toNonIndexed();
  cut.dispose();
  point.dispose();
  const gemGeo = tracker.trackGeo(mergeGeometries([cutFlat, pointFlat]));
  cutFlat.dispose();
  pointFlat.dispose();
  gemGeo.computeVertexNormals();

  const gemMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.22,
      roughness: 0.06,
      metalness: 0.25,
      envMapIntensity: 1.9,
      flatShading: true,
    })
  );
  gemMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      totalEmissiveRadiance *= diffuseColor.rgb;`
    );
  };
  gemMat.customProgramCacheKey = () => "vault-gem-instanced-emissive";

  const gemCount = Math.round(7 + D * 1.6);
  const gemMesh = new THREE.InstancedMesh(gemGeo, gemMat, gemCount);
  for (let i = 0; i < gemCount; i++) {
    const x = (rnd() * 2 - 1) * (inX - 0.25);
    const z = (rnd() * 2 - 1) * (inZ - 0.2);
    o.position.set(x, heapAt(x, z) + 0.07, z);
    o.rotation.set((rnd() - 0.5) * 1.3, rnd() * 6, (rnd() - 0.5) * 1.3);
    o.scale.setScalar(0.085 + rnd() * 0.05);
    o.updateMatrix();
    gemMesh.setMatrixAt(i, o.matrix);
    gemMesh.setColorAt(i, metal.setHex(JEWEL_COLORS[i % JEWEL_COLORS.length]));
  }
  gemMesh.castShadow = detail.coinCastShadow;
  gemMesh.raycast = NOOP_RAYCAST;
  hoard.add(gemMesh);

  const goblet = new THREE.Mesh(
    tracker.trackGeo(
      new THREE.LatheGeometry(
        [[0, 0], [0.15, 0], [0.16, 0.02], [0.04, 0.06], [0.03, 0.2], [0.05, 0.23], [0.15, 0.3], [0.185, 0.42], [0.175, 0.52], [0.158, 0.52], [0.16, 0.42], [0.12, 0.32], [0, 0.27]].map(
          ([x, y]) => new THREE.Vector2(x, y)
        ),
        detail.gobletSegs
      )
    ),
    createSurface(tracker, "gold", { color: 0xf0b63a, side: THREE.DoubleSide })
  );
  goblet.position.set(-inX * 0.62, heapAt(-inX * 0.62, inZ * 0.2) + 0.03, inZ * 0.2);
  goblet.rotation.set(0.25, 0, 0.62);
  goblet.castShadow = goblet.receiveShadow = true;
  hoard.add(goblet);

  const fruit = devilFruit(tracker, detail);
  fruit.position.set(inX * 0.64, heapAt(inX * 0.64, inZ * 0.28) + 0.15, inZ * 0.28);
  fruit.rotation.set(0.2, 0.4, -0.28);
  fruit.scale.setScalar(0.82);
  hoard.add(fruit);
  group.add(hoard);

  return { group, lid, hoard, spray, liningY, heapAt };
}
