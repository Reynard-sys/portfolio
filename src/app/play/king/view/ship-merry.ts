import * as THREE from "three";
import { createGoingMerry } from "@/lib/render3d/goingMerry";
import { CELL, type Cell } from "./ship-atlas";
import type { Kit } from "./ship-kit";

/**
 * Brings the site's own Going Merry into the fleet. That model is a 55k triangle close-up; here it
 * loses what the game camera cannot see and is welded to a coarse grid. Nothing is remodelled.
 */
type Painted = Partial<Record<Cell, CanvasImageSource>>;
export type MerryParts = {
  wood: { geometry: THREE.BufferGeometry; color: number; line: number; mast?: number }[];
  cloth: { geometry: THREE.BufferGeometry; cell: Cell; mast?: number }[];
  painted: Painted;
};

const MAST = 0.46;
const FRUIT = "ff9415";
/** Ropes, plank grooves and carved lines: all under a pixel wide in play. */
const DROP = new Set(["4b3228", "4a2718", "582f1e", "4c2c2a", "4d2e21", "866958"]);
/** The close-up's grained paint, a step cleaner for flat cel light. */
const REPAINT: Record<string, number> = {
  "46251c": 0x7a3c20, b87347: 0xc97a3c, c78555: 0xd68a45, bc7545: 0xc97a3c, d28e5d: 0xd68a45,
  d59553: 0xe8b368, "639932": 0x6fbf3a, "86b740": 0x8fd34c, "396d2e": 0x3f9440, "52872e": 0x57a83a,
};

/** Triangle lists of the separate pieces that were merged into one geometry. */
function pieces(g: THREE.BufferGeometry) {
  const index = g.index!;
  const parent = Int32Array.from({ length: g.attributes.position.count }, (_, i) => i);
  const find = (i: number) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let i = 0; i < index.count; i += 3) {
    const a = find(index.getX(i));
    parent[find(index.getX(i + 1))] = a;
    parent[find(index.getX(i + 2))] = a;
  }
  const out = new Map<number, number[]>();
  for (let i = 0; i < index.count; i += 3) {
    const root = find(index.getX(i));
    if (!out.has(root)) out.set(root, []);
    out.get(root)!.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
  }
  return out.values();
}

/** Snap one piece to a grid and drop the triangles that collapse. */
function weld(p: THREE.BufferAttribute, tris: number[], cell: number) {
  const ids = new Map<string, number>(), sums: number[] = [], index: number[] = [];
  const id = (i: number) => {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const key = `${Math.round(x / cell)},${Math.round(y / cell)},${Math.round(z / cell)}`;
    let v = ids.get(key);
    if (v === undefined) ids.set(key, (v = sums.push(0, 0, 0, 0) / 4 - 1));
    sums[v * 4] += x; sums[v * 4 + 1] += y; sums[v * 4 + 2] += z; sums[v * 4 + 3]++;
    return v;
  };
  const seen = new Set<string>();
  for (let i = 0; i < tris.length; i += 3) {
    const a = id(tris[i]), b = id(tris[i + 1]), c = id(tris[i + 2]);
    if (a === b || b === c || a === c) continue;
    const key = [a, b, c].sort((m, n) => m - n).join();
    if (seen.has(key)) continue;
    seen.add(key);
    index.push(a, b, c);
  }
  const at = new Float32Array((sums.length / 4) * 3);
  for (let i = 0; i < at.length / 3; i++) for (let k = 0; k < 3; k++) at[i * 3 + k] = sums[i * 4 + k] / sums[i * 4 + 3];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}

/** The same sheet of cloth with fewer rows and columns. */
function resample(source: THREE.BufferGeometry, cols: number, rows: number) {
  const { widthSegments: w, heightSegments: h } = (source as THREE.PlaneGeometry).parameters;
  const g = new THREE.PlaneGeometry(1, 1, cols, rows);
  const p = g.attributes.position, from = source.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const c = Math.round(((i % (cols + 1)) / cols) * w), r = Math.round((Math.floor(i / (cols + 1)) / rows) * h);
    const j = r * (w + 1) + c;
    p.setXYZ(i, from.getX(j), from.getY(j), from.getZ(j));
  }
  return g;
}

/** From the close-up's proportions to a chunky one that reads at 80 pixels: short wide rig, big ram's head. */
function fit(g: THREE.BufferGeometry, head: boolean) {
  const p = g.attributes.position, { lerp, smoothstep } = THREE.MathUtils;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (head) {
      x = 4.75 + (x - 4.75) * 1.5; y = 2.1 + (y - 2.1) * 1.4; z *= 1.55;
    } else {
      z *= lerp(1.16, 0.8, smoothstep(y, 3, 4.6));
      if (y > 3) y = 3 + (y - 3) * 0.72;
    }
    p.setXYZ(i, x, y - 0.1, z);
  }
  g.computeVertexNormals();
  return g;
}

export function loadMerry(): MerryParts {
  const owned: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (owned.push(x), x);
  const { group } = createGoingMerry({ trackGeo: keep, trackMat: keep, trackTex: keep });
  const parts: MerryParts = { wood: [], cloth: [], painted: {} };
  const color = new THREE.Color(), box = new THREE.Box3(), v = new THREE.Vector3(), size = new THREE.Vector3(), mid = new THREE.Vector3();
  // The file adds its cloth in this order: main sail, lateen, then the two flags.
  const sheets: [Cell, number, number, number?][] = [[CELL.main, 12, 7, MAST], [CELL.lateen, 8, 4], [CELL.pennant, 6, 2], [CELL.pennant, 6, 2]];
  for (const mesh of group.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material & { map?: THREE.Texture | null }>[]) {
    const g = mesh.geometry, p = g.attributes.position as THREE.BufferAttribute;
    if (g instanceof THREE.PlaneGeometry) {
      const [cell, cols, rows, mast] = sheets.shift()!;
      parts.painted[cell] = mesh.material.map!.image as CanvasImageSource;
      parts.cloth.push({ geometry: fit(resample(g, cols, rows), false), cell, mast });
      continue;
    }
    for (const tris of pieces(g)) {
      const hex = color.fromBufferAttribute(g.attributes.color as THREE.BufferAttribute, tris[0]).getHexString();
      if (DROP.has(hex)) continue;
      box.makeEmpty();
      for (const i of tris) box.expandByPoint(v.fromBufferAttribute(p, i));
      box.getSize(size);
      box.getCenter(mid);
      const [thin, middle, long] = [size.x, size.y, size.z].sort((a, b) => a - b);
      const head = mid.x > 4.6 && mid.y > 2.2, fruit = hex === FRUIT;
      if (!fruit && (middle < (head ? 0.16 : 0.14) && long < 2.4 || long < (head ? 0.18 : 0.34))) continue;
      const cell = fruit ? 0.08 : head ? Math.max(0.05, middle * 0.17) : Math.min(0.34, thin < 0.02 ? 0.22 : Math.max(0.1, middle * 0.34));
      const geometry = weld(p, tris, cell);
      if (!geometry.index!.count) { geometry.dispose(); continue; }
      if (fruit) geometry.translate(-mid.x, -mid.y, -mid.z).scale(2.1, 2.1, 2.1).translate(mid.x, mid.y, mid.z);
      // The yard has to swing with the sail that hangs from it.
      const spar = size.z > 6 && mid.y > 6;
      parts.wood.push({ geometry: fit(geometry, head), color: REPAINT[hex] ?? parseInt(hex, 16), line: fruit ? 0 : long > 1.2 || head ? 0.8 : 0.3, mast: spar ? MAST : undefined });
    }
  }
  owned.forEach((x) => x.dispose());
  return parts;
}

export function addMerry(kit: Kit, parts: MerryParts) {
  for (const { geometry, color, line, mast } of parts.wood) kit.add(geometry.clone(), color, { line, mast });
  for (const { geometry, cell, mast } of parts.cloth) kit.sheet(geometry, cell, mast);
}
