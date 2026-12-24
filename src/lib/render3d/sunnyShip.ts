import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createJollyRogerSailTexture } from "./sailTexture";
import { createSurface } from "./surfaces";
import type { RenderTracker } from "./tracker";

/* ============================================================================
   THOUSAND SUNNY
   Lofted hull, planked topsides, lion figurehead, two square-rigged masts and
   standing rigging. Bow points along +X, waterline at y = 0.
   ============================================================================ */

const LENGTH = 9.4;
const HALF = LENGTH / 2;
const BEAM = 1.62;

const smooth = THREE.MathUtils.smoothstep;

/** Half-breadth of the deck at station s (0 stern .. 1 bow). */
function halfBeam(s: number) {
  const stern = 0.7 + 0.3 * smooth(s, 0, 0.32);
  const bow = 1 - Math.pow(Math.max(0, (s - 0.52) / 0.48), 2.3);
  return BEAM * stern * Math.max(0.05, bow);
}
/** Rail height: sweeps up at both ends. */
function sheer(s: number) {
  const k = s - 0.44;
  return 1.34 + k * k * (k < 0 ? 4.6 : 3.4);
}
const keel = (s: number) => -1.0 + Math.pow(Math.max(0, (s - 0.76) / 0.24), 2) * 1.35;

function hullPoint(s: number, t: number, side: number, out: THREE.Vector3) {
  const top = sheer(s);
  const bottom = keel(s);
  // Slight tumblehome above the waterline, full bilge below it
  const profile =
    Math.pow(Math.max(0, 1 - Math.pow(t, 3.2)), 0.55) *
    (1 + Math.sin(Math.min(1, t * 1.7) * Math.PI) * 0.07);
  const rake = Math.pow(Math.max(0, (s - 0.7) / 0.3), 2) * (1 - t) * 0.75;
  return out.set(
    -HALF + s * LENGTH * 0.93 + rake,
    THREE.MathUtils.lerp(top, bottom, t),
    halfBeam(s) * profile * side
  );
}

function createHullGeometry() {
  const NS = 72;
  const NT = 30;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const v = new THREE.Vector3();
  [-1, 1].forEach((side) => {
    const base = pos.length / 3;
    for (let i = 0; i <= NS; i++) {
      for (let j = 0; j <= NT; j++) {
        hullPoint(i / NS, j / NT, side, v);
        pos.push(v.x, v.y, v.z);
        uv.push((i / NS) * 3, 1 - j / NT);
      }
    }
    for (let i = 0; i < NS; i++) {
      for (let j = 0; j < NT; j++) {
        const a = base + i * (NT + 1) + j;
        const b = a + NT + 1;
        if (side > 0) idx.push(a, a + 1, b, b, a + 1, b + 1);
        else idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  });
  // Transom
  const base = pos.length / 3;
  for (let j = 0; j <= NT; j++) {
    [-1, 1].forEach((side) => {
      hullPoint(0, j / NT, side, v);
      pos.push(v.x, v.y, v.z);
      uv.push(side * 0.3, 1 - j / NT);
    });
  }
  for (let j = 0; j < NT; j++) {
    const a = base + j * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function createDeckGeometry(drop: number) {
  const N = 48;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    const s = 0.015 + (i / N) * 0.95;
    hullPoint(s, 0.02, 1, v);
    const w = Math.max(0.02, v.z - 0.05);
    [-1, 1].forEach((side) => {
      pos.push(v.x, sheer(s) - drop, w * side);
      uv.push(s * 6, side * 0.5 + 0.5);
    });
    if (i < N) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Painted strakes: ivory rail band, gilt wale, oak planks, red antifouling. */
function createHullTexture(tracker: RenderTracker) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext("2d")!;
  const rows = 26;
  const h = 1024 / rows;
  const oak = ["#9c6233", "#8d5529", "#a86c3a", "#945b2e"];
  for (let r = 0; r < rows; r++) {
    const y = r * h;
    if (r < 3) g.fillStyle = r % 2 ? "#efe4cb" : "#f6ecd6";
    else if (r === 3) g.fillStyle = "#d8982b";
    else if (r === 9) g.fillStyle = "#b9352b";
    else if (r > 16) g.fillStyle = r % 2 ? "#8d2a24" : "#7d231f";
    else g.fillStyle = oak[(r * 7) % oak.length];
    g.fillRect(0, y, 1024, h);
    g.fillStyle = "rgba(24,10,4,0.72)";
    g.fillRect(0, y, 1024, 3);
    g.fillStyle = "rgba(255,240,210,0.16)";
    g.fillRect(0, y + 3, 1024, 2);
    for (let b = 0; b < 3; b++) {
      const x = ((r * 389 + b * 341) % 1024) | 0;
      g.fillStyle = "rgba(24,10,4,0.55)";
      g.fillRect(x, y, 3, h);
      g.fillStyle = "rgba(24,10,4,0.5)";
      [-9, 11].forEach((dx) => {
        g.beginPath();
        g.arc(x + dx, y + h * 0.5, 2, 0, 7);
        g.fill();
      });
    }
  }
  // Salt and weathering streaks below the scuppers
  for (let i = 0; i < 70; i++) {
    const x = (i * 149) % 1024;
    const y = 150 + ((i * 71) % 260);
    const l = 60 + ((i * 53) % 190);
    const s = g.createLinearGradient(0, y, 0, y + l);
    s.addColorStop(0, i % 3 ? "rgba(30,14,6,0.2)" : "rgba(235,230,215,0.16)");
    s.addColorStop(1, "rgba(30,14,6,0)");
    g.fillStyle = s;
    g.fillRect(x, y, 5 + (i % 5) * 3, l);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tracker.trackTex(tex);
}

export interface SunnyShipRig {
  group: THREE.Group;
  halfLength: number;
  halfBeam: number;
  update: (elapsed: number, night: number) => void;
}

export function createSunnyShip(tracker: RenderTracker): SunnyShipRig {
  const group = new THREE.Group();
  const T = tracker;
  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    parent: THREE.Object3D = group
  ) => {
    const m = new THREE.Mesh(T.trackGeo(geo), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  const hullTex = createHullTexture(T);
  const hullMat = createSurface(T, "wood", {
    map: hullTex,
    bumpMap: hullTex,
    bumpScale: 1.4,
    roughness: 0.52,
    side: THREE.DoubleSide,
    grain: "x",
    detailBump: 0.012,
    detailScale: 0.9,
  });
  const turf = createSurface(T, "turf", { color: 0x4f8a3a });
  const oak = createSurface(T, "wood", { color: 0x8a5429, grain: "x" });
  const mastWood = createSurface(T, "wood", { color: 0xa46b38 });
  const ivory = createSurface(T, "paintedWood", { color: 0xf3e8cf });
  const red = createSurface(T, "lacquer", { color: 0xb92f28 });
  const gold = createSurface(T, "gold", { color: 0xf0b03c });
  const mane = createSurface(T, "lacquer", { color: 0xe8912a, roughness: 0.38 });
  const face = createSurface(T, "lacquer", { color: 0xf7c64a, roughness: 0.34 });
  const iron = createSurface(T, "iron", { color: 0x2b2a33 });
  const rope = createSurface(T, "rope", { color: 0x6b5236 });
  const glass = T.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5a3a18,
      emissive: 0xffb44a,
      emissiveIntensity: 1.2,
      roughness: 0.25,
    })
  );

  add(createHullGeometry(), hullMat);
  add(createDeckGeometry(0.34), turf);

  // Rails follow the sheer on both sides
  const v = new THREE.Vector3();
  [-1, 1].forEach((side) => {
    const line = (t: number, lift: number) =>
      new THREE.CatmullRomCurve3(
        Array.from({ length: 34 }, (_, i) => {
          hullPoint((i / 33) * 0.985, t, side, v);
          return new THREE.Vector3(v.x, v.y + lift, v.z);
        })
      );
    add(new THREE.TubeGeometry(line(0, 0.02), 110, 0.062, 10), red);
    add(new THREE.TubeGeometry(line(0.135, 0), 110, 0.034, 8), gold);

    // Soldier Dock medallions
    [0.36, 0.54].forEach((s) => {
      hullPoint(s, 0.36, side, v);
      const m = new THREE.Group();
      m.position.set(v.x, v.y, v.z + 0.012 * side);
      m.rotation.y = side > 0 ? 0 : Math.PI;
      group.add(m);
      const disc = new THREE.CylinderGeometry(0.31, 0.31, 0.05, 48);
      disc.rotateX(Math.PI / 2);
      add(disc, ivory, 0, 0, 0, m);
      add(new THREE.TorusGeometry(0.32, 0.04, 14, 56), gold, 0, 0, 0.02, m);
      const pad = new THREE.TorusGeometry(0.13, 0.028, 10, 32);
      add(pad, red, 0, 0, 0.035, m);
    });
    // Stern gallery windows
    [0.055, 0.115, 0.175].forEach((s) => {
      hullPoint(s, 0.24, side, v);
      add(new RoundedBoxGeometry(0.3, 0.36, 0.06, 3, 0.025), gold, v.x, v.y, v.z);
      add(new RoundedBoxGeometry(0.22, 0.28, 0.08, 3, 0.02), glass, v.x, v.y, v.z);
    });
  });
  // Transom windows, visible in three-quarter views
  hullPoint(0, 0.3, 1, v);
  [-0.55, 0, 0.55].forEach((z) => {
    add(new RoundedBoxGeometry(0.06, 0.42, 0.34, 3, 0.025), gold, v.x - 0.01, v.y, z);
    add(new RoundedBoxGeometry(0.08, 0.33, 0.25, 3, 0.02), glass, v.x - 0.015, v.y, z);
  });

  // Quarterdeck cabin with a lit galley
  const cabin = new THREE.Group();
  cabin.position.set(-3.15, 1.9, 0);
  group.add(cabin);
  add(new RoundedBoxGeometry(1.7, 0.95, 1.7, 4, 0.06), ivory, 0, 0.32, 0, cabin);
  add(new RoundedBoxGeometry(1.95, 0.1, 1.95, 4, 0.04), red, 0, 0.84, 0, cabin);
  add(new RoundedBoxGeometry(1.76, 0.07, 1.76, 3, 0.03), gold, 0, 0.0, 0, cabin);
  [-0.45, 0.1, 0.62].forEach((x) =>
    [-1, 1].forEach((s) => {
      add(new RoundedBoxGeometry(0.3, 0.42, 0.05, 3, 0.02), oak, x, 0.4, s * 0.85, cabin);
      add(new RoundedBoxGeometry(0.21, 0.33, 0.07, 3, 0.02), glass, x, 0.4, s * 0.85, cabin);
    })
  );
  add(new RoundedBoxGeometry(0.05, 0.66, 0.4, 3, 0.02), oak, 0.86, 0.22, 0, cabin);

  // Lion figurehead
  const lion = new THREE.Group();
  lion.position.set(HALF * 0.86 + 0.86, 2.5, 0);
  lion.rotation.z = 0.1;
  group.add(lion);
  const neck = new THREE.CylinderGeometry(0.34, 0.5, 1.3, 32);
  neck.rotateZ(Math.PI / 2 - 0.42);
  add(neck, ivory, -0.62, -0.28, 0, lion);
  const petal = new THREE.SphereGeometry(0.2, 24, 16);
  petal.scale(0.55, 1.65, 0.8);
  T.trackGeo(petal);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const p = add(petal, mane, 0, Math.cos(a) * 0.62, Math.sin(a) * 0.62, lion);
    p.rotation.x = a;
  }
  const back = new THREE.SphereGeometry(0.56, 40, 28);
  back.scale(0.55, 1, 1);
  add(back, mane, -0.05, 0, 0, lion);
  const head = new THREE.SphereGeometry(0.47, 48, 32);
  head.scale(0.72, 1, 1);
  add(head, face, 0.16, 0, 0, lion);
  [-1, 1].forEach((s) => {
    add(new THREE.SphereGeometry(0.055, 20, 14), iron, 0.45, 0.13, s * 0.17, lion);
    const cheek = new THREE.SphereGeometry(0.13, 24, 18);
    add(cheek, ivory, 0.43, -0.12, s * 0.1, lion);
  });
  add(new THREE.SphereGeometry(0.065, 20, 14), iron, 0.55, -0.03, 0, lion);
  const smile = new THREE.TorusGeometry(0.2, 0.02, 8, 28, Math.PI * 0.8);
  smile.rotateZ(Math.PI + Math.PI * 0.1);
  smile.rotateY(Math.PI / 2);
  add(smile, iron, 0.44, -0.14, 0, lion);

  // Masts, sails and rigging
  const sailTex = createJollyRogerSailTexture(T);
  const plainSail = createSurface(T, "cloth", {
    color: 0xe9dfc6,
    side: THREE.DoubleSide,
    detailScale: 0.35,
  });
  const emblemSail = createSurface(T, "cloth", {
    map: sailTex,
    side: THREE.DoubleSide,
    detailScale: 0.35,
  });
  // Sunlight glowing through canvas
  [plainSail, emblemSail].forEach((m) => {
    m.emissive.set(0xffffff);
    m.emissiveIntensity = 0.1;
  });
  emblemSail.emissiveMap = sailTex;
  plainSail.emissive.set(0xe9dfc6);

  const sails: Array<{ mesh: THREE.Mesh; phase: number; depth: number }> = [];
  const addSail = (
    x: number,
    y: number,
    w: number,
    h: number,
    depth: number,
    mat: THREE.Material
  ) => {
    const geo = new THREE.PlaneGeometry(w, h, 26, 20);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const nx = p.getX(i) / (w / 2);
      const ny = p.getY(i) / (h / 2);
      const belly =
        Math.pow(Math.max(0, 1 - nx * nx), 0.6) *
        Math.pow(Math.max(0, 1 - Math.pow(ny * 0.92 + 0.08, 2)), 0.7);
      const fold = Math.sin(nx * 15 + ny * 2) * 0.018 * (1 - belly * 0.6);
      p.setXYZ(
        i,
        p.getX(i) * (1 - Math.max(0, ny) * 0.1),
        p.getY(i) + (ny < 0 ? (1 - nx * nx) * 0.16 * -ny : 0),
        belly * depth + fold
      );
    }
    geo.computeVertexNormals();
    geo.rotateY(Math.PI / 2);
    const m = add(geo, mat, x, y, 0);
    sails.push({ mesh: m, phase: x * 1.7, depth });
    const spar = (sy: number, sw: number) => {
      const s = new THREE.CylinderGeometry(0.05, 0.05, sw, 14);
      s.rotateX(Math.PI / 2);
      add(s, mastWood, x - 0.03, sy, 0);
    };
    spar(y + h / 2, w * 0.96);
    spar(y - h / 2, w * 1.06);
  };

  // Rigging is merged into one draw call
  const ropes: THREE.BufferGeometry[] = [];
  const ropeLine = (a: THREE.Vector3, b: THREE.Vector3, r = 0.014) => {
    ropes.push(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, r, 5));
  };

  const addMast = (x: number, height: number, s: number) => {
    const foot = sheer(s) - 0.4;
    const m = new THREE.CylinderGeometry(0.075, 0.155, height, 24);
    add(m, mastWood, x, foot + height / 2, 0);
    for (let i = 1; i < 5; i++) {
      add(
        new THREE.CylinderGeometry(0.165 - i * 0.014, 0.165 - i * 0.014, 0.07, 24),
        iron,
        x,
        foot + (height * i) / 6,
        0
      );
    }
    const head = foot + height * 0.9;
    // Shrouds with ratlines
    [-1, 1].forEach((side) => {
      const feet: THREE.Vector3[] = [];
      for (let k = 0; k < 4; k++) {
        hullPoint(s - 0.07 + k * 0.042, 0, side, v);
        feet.push(v.clone());
        ropeLine(v.clone(), new THREE.Vector3(x, head, 0.05 * side));
      }
      const mast = new THREE.Vector3(x, head, 0.05 * side);
      for (let r = 1; r < 12; r++) {
        const t = r / 14;
        ropeLine(
          feet[0].clone().lerp(mast, t),
          feet[3].clone().lerp(mast, t),
          0.008
        );
      }
    });
    return head;
  };

  const mainHead = addMast(0.55, 7.7, 0.55);
  const aftHead = addMast(-2.05, 6.3, 0.27);
  addSail(0.72, 4.35, 4.5, 3.3, 0.95, emblemSail);
  addSail(0.68, 6.95, 3.1, 1.35, 0.5, plainSail);
  addSail(-1.88, 4.6, 3.5, 2.5, 0.72, plainSail);

  // Crow's nest gym and mast finials
  const nest = new THREE.CylinderGeometry(0.44, 0.32, 0.5, 32);
  add(nest, ivory, 0.55, mainHead + 0.45, 0);
  const nestRim = new THREE.TorusGeometry(0.44, 0.045, 12, 48);
  nestRim.rotateX(Math.PI / 2);
  add(nestRim, red, 0.55, mainHead + 0.7, 0);
  add(new THREE.ConeGeometry(0.5, 0.36, 32), red, 0.55, mainHead + 1.12, 0);
  add(new THREE.SphereGeometry(0.075, 20, 14), gold, -2.05, aftHead + 0.72, 0);

  // Stays
  const bowTip = new THREE.Vector3(HALF * 0.86 + 0.3, 2.7, 0);
  ropeLine(new THREE.Vector3(0.55, mainHead, 0), bowTip, 0.017);
  ropeLine(new THREE.Vector3(0.55, mainHead, 0), new THREE.Vector3(-2.05, aftHead, 0), 0.015);
  ropeLine(new THREE.Vector3(-2.05, aftHead, 0), new THREE.Vector3(-HALF + 0.1, sheer(0), 0), 0.015);

  add(mergeGeometries(ropes), rope);
  ropes.forEach((g) => g.dispose());

  // Pennant
  const flagGeo = new THREE.PlaneGeometry(1.15, 0.62, 18, 6);
  flagGeo.translate(-0.575, 0, 0);
  const flagMat = createSurface(T, "cloth", { color: 0x17131d, side: THREE.DoubleSide });
  add(new THREE.CylinderGeometry(0.02, 0.025, 1, 10), mastWood, 0.55, mainHead + 1.75, 0);
  const flag = add(flagGeo, flagMat, 0.55, mainHead + 1.95, 0);
  const flagBase = Float32Array.from(flagGeo.attributes.position.array);

  // Stern lanterns
  [-0.75, 0.75].forEach((z) => {
    hullPoint(0, 0, 1, v);
    add(new THREE.CylinderGeometry(0.02, 0.026, 0.5, 10), iron, v.x, v.y + 0.25, z);
    add(new THREE.CylinderGeometry(0.11, 0.08, 0.24, 16), glass, v.x, v.y + 0.6, z);
    add(new THREE.ConeGeometry(0.14, 0.13, 16), gold, v.x, v.y + 0.78, z);
  });

  return {
    group,
    halfLength: HALF * 1.02,
    halfBeam: BEAM * 1.02,
    update: (elapsed, night) => {
      glass.emissiveIntensity =
        THREE.MathUtils.lerp(0.9, 5, night) * (1 + Math.sin(elapsed * 7) * 0.04);
      sails.forEach((s) => {
        s.mesh.scale.x = 1 + Math.sin(elapsed * 1.3 + s.phase) * 0.07;
      });
      const pos = flagGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = flagBase[i * 3];
        pos.setZ(i, Math.sin(x * 5.5 + elapsed * 6) * 0.13 * Math.min(1, -x * 1.6));
      }
      pos.needsUpdate = true;
      flagGeo.computeVertexNormals();
    },
  };
}
