import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getDetailTier } from "@/lib/perfProfile";
import { createCliffGeometry } from "./shapes";
import { createSurface } from "./surfaces";
import type { RenderTracker } from "./tracker";

/* ============================================================================
   WANO SET PIECES
   Everything the arcade scene stands in: the great torii, pagodas, cherry
   trees, Mt. Fuji by day and Onigashima by night. Builders return groups with
   their base at y = 0 so a stage only has to place them.
   ============================================================================ */

const VERMILION = 0xc2321f;
const INK_WOOD = 0x241722;
const WHITE = new THREE.Color(0xffffff);

function perfScale(): number {
  const tier = getDetailTier();
  return tier === "low" ? 0.45 : tier === "medium" ? 0.7 : 1;
}

function scaleCount(base: number, min: number): number {
  return Math.max(min, Math.round(base * perfScale()));
}

/** Merges geometries safely regardless of indexing or optional UV attributes, disposing inputs. */
function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((raw) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    for (const key of Object.keys(g.attributes)) {
      if (key !== "position" && key !== "normal" && key !== "uv") {
        g.deleteAttribute(key);
      }
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    raw.dispose();
    return g;
  });
  const allHaveUv = normalized.every((g) => Boolean(g.attributes.uv));
  if (!allHaveUv) {
    for (const g of normalized) g.deleteAttribute("uv");
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) {
    throw new Error("Failed to merge Wano geometry parts");
  }
  return merged;
}

/** Repeatable scatter, so the trees look the same on every visit. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tube that narrows along its length: horns, trunks and branches. */
function taperedTube(
  points: THREE.Vector3[],
  r0: number,
  r1: number,
  segments = 20,
  sides = 10
) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, segments, 1, sides);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const centre = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, centre);
    const r = THREE.MathUtils.lerp(r0, r1, t);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      v.fromBufferAttribute(pos, k).sub(centre).multiplyScalar(r).add(centre);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/* ---------------------------------------------------------------------------
   TORII
   --------------------------------------------------------------------------- */

/** Beam whose ends sweep upward, like a shrine's top lintel. */
function sweptBeam(width: number, height: number, depth: number, lift: number, segs: number) {
  const box = new THREE.BoxGeometry(width, height, depth, segs, 2, 2);
  const pos = box.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = Math.abs(pos.getX(i)) / (width / 2);
    // Ends lean outward as they rise
    const flare = pos.getY(i) * 0.22 * Math.sign(pos.getX(i)) * u;
    pos.setX(i, pos.getX(i) + flare);
    pos.setY(i, pos.getY(i) + Math.pow(u, 2.6) * lift);
  }
  box.computeVertexNormals();
  return box;
}

export function createTorii(
  tracker: RenderTracker,
  { span = 18, height = 12 }: { span?: number; height?: number } = {}
) {
  const tier = getDetailTier();
  const cylSegs = tier === "low" ? 16 : tier === "medium" ? 24 : 36;
  const beamSegs = tier === "low" ? 20 : tier === "medium" ? 32 : 48;
  const boxSegs = tier === "low" ? 1 : tier === "medium" ? 2 : 3;

  const group = new THREE.Group();
  const lacquer = createSurface(tracker, "lacquer", { color: VERMILION });
  const dark = createSurface(tracker, "lacquer", { color: INK_WOOD });
  const gold = createSurface(tracker, "gold", { color: 0xe2a33c });

  const lacquerParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];

  const half = span / 2;
  for (const side of [-1, 1]) {
    const post = new THREE.CylinderGeometry(0.46, 0.62, height, cylSegs);
    post.rotateZ(side * 0.022);
    post.translate(side * half, height / 2, 0);
    lacquerParts.push(post);

    darkParts.push(
      new THREE.CylinderGeometry(0.74, 0.8, 1.5, cylSegs).translate(side * (half + 0.12), 0.75, 0)
    );
    goldParts.push(
      new THREE.CylinderGeometry(0.62, 0.62, 0.16, cylSegs).translate(side * (half + 0.1), 1.58, 0)
    );
  }

  lacquerParts.push(
    new RoundedBoxGeometry(span + 3, 0.66, 0.5, boxSegs, 0.06).translate(0, height - 2.35, 0),
    sweptBeam(span + 4.4, 0.62, 0.86, 0.62, beamSegs).translate(0, height - 0.05, 0)
  );
  darkParts.push(
    sweptBeam(span + 5.4, 0.34, 1.24, 0.8, beamSegs).translate(0, height + 0.42, 0),
    new RoundedBoxGeometry(1.05, 1.5, 0.42, boxSegs, 0.06).translate(0, height - 1.18, 0)
  );
  goldParts.push(
    new RoundedBoxGeometry(0.8, 1.24, 0.46, boxSegs, 0.05).translate(0, height - 1.18, 0)
  );

  // 3 merged draw calls instead of 11
  group.add(
    new THREE.Mesh(tracker.trackGeo(mergeParts(lacquerParts)), lacquer),
    new THREE.Mesh(tracker.trackGeo(mergeParts(darkParts)), dark),
    new THREE.Mesh(tracker.trackGeo(mergeParts(goldParts)), gold)
  );

  return group;
}

/* ---------------------------------------------------------------------------
   PAGODA
   --------------------------------------------------------------------------- */

/** Four-sided roof with a hollow slope and lifted corners. */
function flaredRoof(width: number, height: number, lift: number) {
  const tier = getDetailTier();
  const sides = tier === "low" ? 16 : tier === "medium" ? 24 : 32;
  const rows = tier === "low" ? 4 : 6;
  const pos: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const rad = THREE.MathUtils.lerp(width * 0.16, width / 2, t);
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2 + Math.PI / 4;
      const c = Math.cos(a);
      const n = Math.sin(a);
      const edge = 1 / Math.max(Math.abs(c), Math.abs(n));
      const corner = Math.pow((edge - 1) / 0.4142, 2);
      pos.push(
        c * edge * rad,
        height * Math.pow(1 - t, 1.7) + corner * lift * Math.pow(t, 3),
        n * edge * rad
      );
      if (r < rows && s < sides) {
        const i = r * (sides + 1) + s;
        index.push(i, i + 1, i + sides + 1, i + 1, i + sides + 2, i + sides + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

export function createPagoda(
  tracker: RenderTracker,
  windows: THREE.Material,
  tiers = 5,
  shared?: { roofMat?: THREE.Material; bodyMat?: THREE.Material; goldMat?: THREE.Material }
) {
  const tier = getDetailTier();
  const group = new THREE.Group();
  const roofMat =
    shared?.roofMat ??
    createSurface(tracker, "lacquer", {
      color: 0x37465a,
      side: THREE.DoubleSide,
    });
  const bodyMat = shared?.bodyMat ?? createSurface(tracker, "lacquer", { color: VERMILION });
  const goldMat = shared?.goldMat ?? createSurface(tracker, "gold", { color: 0xe2a33c });
  const roofs: THREE.BufferGeometry[] = [];
  const bodies: THREE.BufferGeometry[] = [];
  const lights: THREE.BufferGeometry[] = [];
  let y = 0;
  for (let i = 0; i < tiers; i++) {
    const w = 3.5 - i * 0.42;
    const h = i === 0 ? 2.1 : 1.45;
    const at = (geo: THREE.BufferGeometry, gy: number) => geo.translate(0, gy, 0);
    lights.push(at(new THREE.BoxGeometry(w * 0.94, h * 0.62, w * 0.94), y + h * 0.5));
    // Posts and rails leave the lit paper walls showing between them
    bodies.push(at(new THREE.BoxGeometry(w * 1.06, h * 0.16, w * 1.06), y + h * 0.08));
    bodies.push(at(new THREE.BoxGeometry(w, h * 0.2, w), y + h * 0.9));
    for (let p = 0; p < 4; p++) {
      const px = (p / 3 - 0.5) * w;
      for (const s of [-1, 1]) {
        bodies.push(new THREE.BoxGeometry(0.16, h, 0.16).translate(px, y + h / 2, (s * w) / 2));
        bodies.push(new THREE.BoxGeometry(0.16, h, 0.16).translate((s * w) / 2, y + h / 2, px));
      }
    }
    y += h;
    roofs.push(at(flaredRoof(w * 1.95, 0.95, 0.42), y - 0.12));
    y += 0.42;
  }
  const spire = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.05, 0.12, 2.6, tier === "low" ? 8 : 12)),
    goldMat
  );
  spire.position.y = y + 1.2;
  const merged = (parts: THREE.BufferGeometry[], mat: THREE.Material) => {
    const geo = tracker.trackGeo(mergeParts(parts));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.noShadow = true;
    group.add(mesh);
  };
  merged(roofs, roofMat);
  merged(bodies, bodyMat);
  merged(lights, windows);
  group.add(spire);
  return group;
}

/* ---------------------------------------------------------------------------
   CHERRY TREE
   --------------------------------------------------------------------------- */

/** A spray of five-petal blossoms, cut out by alpha. */
function createBlossomTexture(tracker: RenderTracker) {
  const tier = getDetailTier();
  const S = tier === "low" ? 128 : 256;
  const scale = S / 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  const rand = seeded(11);
  for (let i = 0; i < 46; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * 98;
    const r = 13 + rand() * 9;
    ctx.save();
    ctx.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
    ctx.rotate(rand() * Math.PI);
    ctx.scale(1, 0.72 + rand() * 0.28);
    const tone = 214 + Math.round(rand() * 41);
    for (let p = 0; p < 5; p++) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.fillStyle = `rgb(255 ${tone - 26} ${tone - 4})`;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.62, r * 0.42, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#d2567f";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = tier === "low" ? 1 : tier === "medium" ? 2 : 4;
  return tex;
}

export function createBlossomMaterial(tracker: RenderTracker) {
  return tracker.trackMat(
    new THREE.MeshStandardMaterial({
      map: createBlossomTexture(tracker),
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.95,
      envMapIntensity: 0.9,
    })
  );
}

export function createCherryTree(
  tracker: RenderTracker,
  blossom: THREE.Material,
  {
    seed = 1,
    sprays = 260,
    woodMat,
  }: { seed?: number; sprays?: number; woodMat?: THREE.Material } = {}
) {
  const tier = getDetailTier();
  const sprayCount = scaleCount(sprays, 90);
  const trunkSegs = tier === "low" ? 12 : tier === "medium" ? 18 : 24;
  const trunkSides = tier === "low" ? 8 : tier === "medium" ? 10 : 14;
  const limbSegs = tier === "low" ? 8 : tier === "medium" ? 12 : 18;
  const limbSides = tier === "low" ? 6 : 8;

  const rand = seeded(seed);
  const group = new THREE.Group();
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  const trunk = [v(0, -0.6, 0), v(0.35, 1.6, 0.1), v(-0.15, 3.3, 0), v(0.3, 4.9, -0.1)];
  const limbs: THREE.Vector3[][] = [
    [v(0.2, 2.6, 0), v(-1.3, 4.1, 0.4), v(-3, 5, 0.7), v(-4.5, 5, 0.6)],
    [v(0, 3.4, 0), v(1.4, 4.7, -0.3), v(2.8, 5.7, -0.4), v(4, 5.9, -0.2)],
    [v(0.2, 4.4, 0), v(-0.8, 5.9, -0.3), v(-1.9, 7, -0.4)],
    [v(0.3, 4.6, 0), v(1.1, 6, 0.5), v(1.7, 7.2, 0.5)],
  ];
  const woodParts = [
    taperedTube(trunk, 0.52, 0.27, trunkSegs, trunkSides),
    ...limbs.map((l) => taperedTube(l, 0.2, 0.05, limbSegs, limbSides)),
  ];
  const wood = mergeParts(woodParts);
  group.add(
    new THREE.Mesh(
      tracker.trackGeo(wood),
      woodMat ?? createSurface(tracker, "wood", { color: 0x4a3036, detailBump: 0.06 })
    )
  );

  // Blossom hangs in a few overlapping clouds around the limb ends
  const clouds: Array<[number, number, number, number]> = [
    [-3.9, 5.3, 0.5, 1.7],
    [-2.3, 6.1, 0.4, 1.8],
    [-1.1, 7.4, -0.2, 1.9],
    [0.8, 7.9, 0.2, 2],
    [2.3, 6.9, 0, 1.9],
    [3.7, 6.2, -0.2, 1.7],
    [0.1, 6.2, 0.7, 1.7],
  ];
  // Scale individual spray quads slightly up on low tier so the canopy stays equally full
  const quadSize = tier === "low" ? 1.85 : tier === "medium" ? 1.65 : 1.5;
  const mesh = new THREE.InstancedMesh(
    tracker.trackGeo(new THREE.PlaneGeometry(quadSize, quadSize)),
    blossom,
    sprayCount
  );
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < sprayCount; i++) {
    const [cx, cy, cz, r] = clouds[i % clouds.length];
    const a = rand() * Math.PI * 2;
    const u = rand() * 2 - 1;
    const d = r * Math.cbrt(0.25 + rand() * 0.75);
    const s = Math.sqrt(1 - u * u);
    dummy.position.set(
      cx + Math.cos(a) * s * d * 1.15,
      cy + u * d * 0.72,
      cz + Math.sin(a) * s * d
    );
    dummy.rotation.set((rand() - 0.5) * 1.1, (rand() - 0.5) * 1.3, rand() * Math.PI * 2);
    dummy.scale.setScalar(0.7 + rand() * 0.55);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    // Lit crowns, deeper pink underneath
    const lit = THREE.MathUtils.clamp(0.5 + u * 0.42 + (rand() - 0.5) * 0.25, 0, 1);
    mesh.setColorAt(i, color.setHex(0xe98aae).lerp(WHITE, lit));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.userData.noShadow = true;
  group.add(mesh);
  return { group, crown: mesh };
}

/* ---------------------------------------------------------------------------
   MT. FUJI AND ONIGASHIMA
   --------------------------------------------------------------------------- */

export function createFuji(tracker: RenderTracker, radius = 34, height = 18) {
  const tier = getDetailTier();
  const radialSegs = tier === "low" ? 64 : tier === "medium" ? 96 : 128;
  const heightSegs = tier === "low" ? 18 : tier === "medium" ? 28 : 40;
  const geo = new THREE.CylinderGeometry(0.075, 1, 1, radialSegs, heightSegs, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const tint = new Float32Array(pos.count * 3);
  const rock = new THREE.Color(0x5f78a3);
  const base = new THREE.Color(0x7d93b0);
  const snow = new THREE.Color(0xffffff);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    const h = pos.getY(i) + 0.5;
    const ridge =
      Math.abs(Math.sin(a * 9 + Math.sin(a * 4) * 0.9)) * 0.6 +
      Math.abs(Math.sin(a * 23 + h * 2)) * 0.4;
    // Concave flanks that steepen toward the crater
    const r = (0.075 + 0.925 * Math.pow(1 - h, 1.75)) * (1 + (ridge - 0.5) * 0.07);
    pos.setXYZ(
      i,
      Math.cos(a) * r * radius,
      h * height + (h > 0.98 ? (Math.sin(a * 5) * 0.5 - 0.2) * 0.5 : 0),
      Math.sin(a) * r * radius
    );
    const line = 0.6 + (ridge - 0.5) * 0.26;
    c.copy(base).lerp(rock, h).lerp(snow, THREE.MathUtils.smoothstep(h, line - 0.03, line + 0.05));
    const idx = i * 3;
    tint[idx] = c.r;
    tint[idx + 1] = c.g;
    tint[idx + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(tint, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(
    tracker.trackGeo(geo),
    tracker.trackMat(
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.6 })
    )
  );
  mesh.userData.noShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}

/** Kaido's island: a horned skull carved from the rock, embers in its eyes. */
export function createOnigashima(tracker: RenderTracker) {
  const tier = getDetailTier();
  const skullW = tier === "low" ? 32 : tier === "medium" ? 48 : 64;
  const skullH = tier === "low" ? 24 : tier === "medium" ? 36 : 48;
  const eyeW = tier === "low" ? 10 : 16;
  const eyeH = tier === "low" ? 8 : 12;
  const hornSegs = tier === "low" ? 16 : tier === "medium" ? 24 : 32;
  const hornSides = tier === "low" ? 8 : tier === "medium" ? 12 : 14;

  const group = new THREE.Group();
  const rock = createSurface(tracker, "rock", { color: 0x4a3f60, detailBump: 0.3 });
  const cliff = createSurface(tracker, "rock", { color: 0x3c3350, vertexColors: true });
  const bone = createSurface(tracker, "rock", { color: 0x7d7088, detailBump: 0.15 });
  const ember = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a0508,
      emissive: 0xff5a26,
      emissiveIntensity: 2.2,
      roughness: 1,
      fog: false,
    })
  );

  const dummy = new THREE.Object3D();

  // Instanced cliffs (1 draw call instead of 3)
  const cliffGeo = tracker.trackGeo(createCliffGeometry());
  const cliffPlacements: Array<[[number, number, number], [number, number, number]]> = [
    [[0, -9, -2], [13, 27, 10]],
    [[-9, -12, -1], [6, 24, 6]],
    [[10, -13, -2], [7, 24, 6]],
  ];
  const cliffInst = new THREE.InstancedMesh(cliffGeo, cliff, cliffPlacements.length);
  cliffPlacements.forEach(([pos, scl], i) => {
    dummy.position.set(...pos);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(...scl);
    dummy.updateMatrix();
    cliffInst.setMatrixAt(i, dummy.matrix);
  });
  cliffInst.instanceMatrix.needsUpdate = true;
  cliffInst.userData.noShadow = true;
  group.add(cliffInst);

  // Skull: brow, sockets and cheekbones pushed out of one sphere
  const skull = new THREE.SphereGeometry(1, skullW, skullH);
  const pos = skull.attributes.position as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const side = Math.abs(p.x);
    let k = 1 + Math.sin(p.x * 9) * Math.sin(p.y * 11 + 1) * 0.012;
    if (p.z > 0) {
      k -= Math.exp(-((side - 0.4) ** 2 + (p.y - 0.02) ** 2) / 0.035) * 0.34;
      k += Math.exp(-((p.y - 0.3) ** 2) / 0.012 - (side - 0.4) ** 2 / 0.12) * 0.09;
      k -= Math.exp(-(p.x ** 2 / 0.012 + (p.y + 0.3) ** 2 / 0.03)) * 0.2;
      k += Math.exp(-((side - 0.6) ** 2 + (p.y + 0.36) ** 2) / 0.05) * 0.06;
    }
    const jaw = p.y < -0.3 ? 1 - (-0.3 - p.y) * 0.42 : 1;
    pos.setXYZ(i, p.x * k * jaw, p.y * k, p.z * k);
  }
  skull.computeVertexNormals();
  const skullMesh = new THREE.Mesh(tracker.trackGeo(skull), rock);
  skullMesh.position.set(0, 9.4, 0);
  skullMesh.scale.set(7.4, 7, 6.6);
  skullMesh.userData.noShadow = true;
  group.add(skullMesh);

  // Instanced eyes (1 draw call instead of 2)
  const eyeInst = new THREE.InstancedMesh(
    tracker.trackGeo(new THREE.SphereGeometry(1, eyeW, eyeH)),
    ember,
    2
  );
  [-1, 1].forEach((s, i) => {
    dummy.position.set(s * 2.8, 9.5, 4.5);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1.2, 0.85, 0.7);
    dummy.updateMatrix();
    eyeInst.setMatrixAt(i, dummy.matrix);
  });
  eyeInst.instanceMatrix.needsUpdate = true;
  eyeInst.userData.noShadow = true;
  group.add(eyeInst);

  // Horns merged into 1 draw call
  const hornParts = [-1, 1].map((s) =>
    taperedTube(
      [
        new THREE.Vector3(s * 5.4, 12.6, 0),
        new THREE.Vector3(s * 10, 13.4, 0.4),
        new THREE.Vector3(s * 13.4, 16.6, 0.3),
        new THREE.Vector3(s * 13.2, 21, -0.4),
      ],
      1.75,
      0.08,
      hornSegs,
      hornSides
    )
  );
  const hornsMesh = new THREE.Mesh(tracker.trackGeo(mergeParts(hornParts)), bone);
  hornsMesh.userData.noShadow = true;
  group.add(hornsMesh);

  // Instanced teeth (1 draw call instead of 7)
  const toothGeo = new THREE.ConeGeometry(0.62, 1.9, tier === "low" ? 6 : 10);
  toothGeo.rotateX(Math.PI);
  const teethInst = new THREE.InstancedMesh(tracker.trackGeo(toothGeo), bone, 7);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 1.12;
    dummy.position.set(x, 4.9 + Math.abs(i - 3) * 0.1, 5.1 - Math.abs(i - 3) * 0.34);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    teethInst.setMatrixAt(i, dummy.matrix);
  }
  teethInst.instanceMatrix.needsUpdate = true;
  teethInst.userData.noShadow = true;
  group.add(teethInst);

  return { group, ember };
}

/* ---------------------------------------------------------------------------
   LANTERNS AND PETALS
   --------------------------------------------------------------------------- */

/** Paper that glows from inside; one material lights every lantern. */
export function createLanternPaper(tracker: RenderTracker) {
  return tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe9c4,
      emissive: 0xffa03c,
      emissiveIntensity: 1,
      roughness: 0.9,
    })
  );
}

function buildStandingLanternGeos(tracker: RenderTracker) {
  const w = 0.42;
  const wood = [
    new THREE.BoxGeometry(w + 0.12, 0.1, w + 0.12).translate(0, 0.05, 0),
    new THREE.BoxGeometry(w + 0.1, 0.07, w + 0.1).translate(0, 0.86, 0),
    ...[-1, 1].flatMap((x) =>
      [-1, 1].map((z) =>
        new THREE.BoxGeometry(0.06, 0.82, 0.06).translate((x * w) / 2, 0.45, (z * w) / 2)
      )
    ),
    new THREE.BoxGeometry(w + 0.03, 0.035, w + 0.03).translate(0, 0.46, 0),
    flaredRoof(0.92, 0.26, 0.09).translate(0, 0.86, 0),
  ];
  const frameGeo = tracker.trackGeo(mergeParts(wood));
  const paperGeo = tracker.trackGeo(
    new THREE.BoxGeometry(w - 0.02, 0.72, w - 0.02).translate(0, 0.46, 0)
  );
  return { frameGeo, paperGeo };
}

export function createStandingLantern(
  tracker: RenderTracker,
  paper: THREE.Material,
  frame: THREE.Material
) {
  const { frameGeo, paperGeo } = buildStandingLanternGeos(tracker);
  return () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(frameGeo, frame), new THREE.Mesh(paperGeo, paper));
    return g;
  };
}

/** Instanced standing lanterns + instanced glow halos: 3 draw calls total for the whole ring. */
export function createStandingLanternRing(
  tracker: RenderTracker,
  paper: THREE.Material,
  frame: THREE.Material,
  glowTexture: THREE.Texture,
  placements: ReadonlyArray<{ x: number; y: number; z: number; rotY: number }>,
  lookAtPoint: THREE.Vector3
) {
  const count = placements.length;
  const { frameGeo, paperGeo } = buildStandingLanternGeos(tracker);
  const frameInst = new THREE.InstancedMesh(frameGeo, frame, count);
  const paperInst = new THREE.InstancedMesh(paperGeo, paper, count);
  paperInst.userData.noShadow = true;

  const glowMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      map: glowTexture,
      color: 0xff9a3d,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  const haloInst = new THREE.InstancedMesh(
    tracker.trackGeo(new THREE.PlaneGeometry(2.1, 2.1)),
    glowMat,
    count
  );
  haloInst.userData.noShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    frameInst.setMatrixAt(i, dummy.matrix);
    paperInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, p.y + 0.5, p.z);
    dummy.lookAt(lookAtPoint);
    dummy.updateMatrix();
    haloInst.setMatrixAt(i, dummy.matrix);
  }
  frameInst.instanceMatrix.needsUpdate = true;
  paperInst.instanceMatrix.needsUpdate = true;
  haloInst.instanceMatrix.needsUpdate = true;

  const group = new THREE.Group();
  group.add(frameInst, paperInst, haloInst);
  return { group, glowMat, haloInst };
}

/** Festival lanterns drifting up over the water. */
export function createSkyLanterns(
  tracker: RenderTracker,
  paper: THREE.Material,
  count = 16
) {
  const tier = getDetailTier();
  const actualCount = scaleCount(count, 6);
  const latheSegs = tier === "low" ? 10 : tier === "medium" ? 14 : 20;
  const profile = [
    [0.16, -0.42], [0.3, -0.36], [0.4, -0.1], [0.42, 0.14], [0.32, 0.36], [0.12, 0.44],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const mesh = new THREE.InstancedMesh(
    tracker.trackGeo(new THREE.LatheGeometry(profile, latheSegs)),
    paper,
    actualCount
  );
  mesh.userData.noShadow = true;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const rand = seeded(5);
  const items = Array.from({ length: actualCount }, () => {
    const z = -10 - rand() * 26;
    // Spread by depth and kept right of the gate's left post, clear of the copy
    return { x: (rand() * 17 - 4.4) * (1.25 - z / 20), z };
  }).map((place) => ({
    ...place,
    y: rand() * 16,
    speed: 0.16 + rand() * 0.22,
    phase: rand() * 6.28,
    size: 0.6 + rand() * 0.6,
  }));
  const dummy = new THREE.Object3D();
  return {
    mesh,
    update: (t: number, amount: number) => {
      if (amount <= 0.002) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      for (let i = 0; i < items.length; i++) {
        const l = items[i];
        const y = (l.y + t * l.speed) % 16;
        dummy.position.set(l.x + Math.sin(t * 0.3 + l.phase) * 0.8, y - 0.5, l.z);
        dummy.rotation.set(0, 0, Math.sin(t * 0.7 + l.phase) * 0.1);
        // Shrink at both ends of the climb so none pop in or out
        const ends = Math.min(1, y / 1.5, (16 - y) / 2);
        dummy.scale.setScalar(Math.max(0.0001, l.size * ends * amount));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function createPetals(tracker: RenderTracker, count = 130) {
  const tier = getDetailTier();
  const actualCount = scaleCount(count, 54);
  const curveSegs = tier === "low" ? 2 : tier === "medium" ? 3 : 4;
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.1);
  shape.bezierCurveTo(0.09, -0.05, 0.08, 0.07, 0.025, 0.1);
  shape.lineTo(0, 0.075);
  shape.lineTo(-0.025, 0.1);
  shape.bezierCurveTo(-0.08, 0.07, -0.09, -0.05, 0, -0.1);
  const material = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffb3cc,
      emissive: 0xff8fb4,
      emissiveIntensity: 0.22,
      side: THREE.DoubleSide,
      roughness: 0.8,
    })
  );
  const mesh = new THREE.InstancedMesh(
    tracker.trackGeo(new THREE.ShapeGeometry(shape, curveSegs)),
    material,
    actualCount
  );
  mesh.userData.noShadow = true;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const rand = seeded(9);
  const items = Array.from({ length: actualCount }, () => ({
    x: (rand() - 0.5) * 34,
    y: rand() * 13,
    z: -9 + rand() * 18,
    fall: 0.35 + rand() * 0.4,
    drift: 0.3 + rand() * 0.4,
    spin: 0.8 + rand() * 1.8,
    phase: rand() * 6.28,
    size: 0.8 + rand() * 0.9,
  }));
  const dummy = new THREE.Object3D();
  let swirl = 0;
  return {
    mesh,
    /** `gust` whips the petals round the ring while it is spinning. */
    update: (t: number, dt: number, gust: number) => {
      swirl += gust * dt;
      const c = Math.cos(swirl);
      const s = Math.sin(swirl);
      for (let i = 0; i < items.length; i++) {
        const p = items[i];
        const y = 13 - ((p.y + t * p.fall) % 13) - 1;
        const x = ((((p.x - t * p.drift) % 34) + 51) % 34) - 17 + Math.sin(t + p.phase) * 0.5;
        dummy.position.set(x * c + p.z * s, y, p.z * c - x * s);
        dummy.rotation.set(t * p.spin + p.phase, t * p.spin * 0.7, p.phase);
        dummy.scale.setScalar(p.size);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
