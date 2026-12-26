import type { Pen } from "../cel";
import { BIOME_THEME, drawIronChain } from "./architecture";
import { BIOME_LIST, COLS, ROWS, TILE, world, type Biome, type Solid, type Support } from "./world";

// The carved rock never moves, so it is painted once per chunk and blitted.
// Collision stays on the tile grid. Only the silhouette is worn and broken.
const CHUNK = 480;
const KEEP = 36;
const DEPTH = 4;

type Material = "rock" | "masonry" | "iron" | "quay";
const MATERIAL: Record<Biome, Material> = {
  dock: "quay",
  gates: "quay",
  crimson: "rock",
  beast: "rock",
  freezing: "rock",
  eternal: "masonry",
  starvation: "masonry",
  newkama: "masonry",
  blazing: "rock",
  mirror: "iron",
  alert: "iron",
};

// What the eye is told. Hidden rooms are painted as solid rock until their wall breaks.
const solid = world.grid.solid.slice();
const plugs = world.solids.filter((s) => s.breakBy);
const standing = new Map<Solid, boolean>(plugs.map((s) => [s, true]));
const stamp = (s: Solid, value: 0 | 1) => {
  for (const b of [s, s.hides])
    if (b)
      for (let r = Math.floor(b.y / TILE); r < (b.y + b.h) / TILE; r++)
        for (let c = Math.floor(b.x / TILE); c < (b.x + b.w) / TILE; c++) {
          const i = r * COLS + c;
          solid[i] = value || world.grid.solid[i];
        }
};
for (const s of plugs) stamp(s, 1);
const at = (c: number, r: number) => c < 0 || r < 0 || c >= COLS || r >= ROWS || solid[r * COLS + c] === 1;

/** Tiles from open air, and the biome of the air that lights each tile. */
const survey = () => {
  const dist = new Uint8Array(COLS * ROWS).fill(255);
  const skin = new Uint8Array(world.grid.biome);
  let edge: number[] = [];
  for (let i = 0; i < solid.length; i++)
    if (!solid[i]) {
      dist[i] = 0;
      edge.push(i);
    }
  for (let d = 1; d <= DEPTH; d++) {
    const next: number[] = [];
    // Air above owns a floor, so a deck keeps one color across a shaft mouth.
    for (const step of [COLS, 1, -1, -COLS])
      for (const i of edge) {
        const n = i + step;
        if (n < 0 || n >= dist.length || dist[n] !== 255 || (Math.abs(step) === 1 && Math.floor(n / COLS) !== Math.floor(i / COLS)))
          continue;
        dist[n] = d;
        skin[n] = skin[i];
        next.push(n);
      }
    edge = next;
  }
  return { dist, skin };
};
let { dist, skin } = survey();

const biomeAt = (c: number, r: number): Biome =>
  BIOME_LIST[skin[Math.max(0, Math.min(ROWS - 1, r)) * COLS + Math.max(0, Math.min(COLS - 1, c))]];

export function hash(x: number, y = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth 1-D noise. Neighboring chunks sample the same curve. */
function wave(x: number, seed: number) {
  const i = Math.floor(x);
  const u = x - i;
  const s = u * u * (3 - 2 * u);
  return hash(i, seed) * (1 - s) + hash(i + 1, seed) * s;
}

function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

function stones(c: Pen, col: number, r: number, biome: Biome) {
  const d = dist[r * COLS + col];
  if (d > DEPTH) return;
  const th = BIOME_THEME[biome];
  const fade = [0, 0.95, 0.5, 0.22, 0.08][d];
  const x = col * TILE;
  const y = r * TILE;
  const kind = MATERIAL[biome];
  if (kind === "rock") {
    // Boulders of uneven size, packed rather than coursed
    for (let i = 0; i < 2; i++) {
      const k = hash(col * 2 + i, r);
      if (k < 0.22) continue;
      const cx = x + 8 + hash(col, r * 3 + i) * 26;
      const cy = y + 8 + hash(col * 5 + i, r) * 26;
      const size = 13 + k * 17;
      const sides = 6;
      const pts: [number, number][] = [];
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2 + k;
        const m = size * (0.72 + hash(col * 7 + s, r * 7 + i) * 0.42);
        pts.push([cx + Math.cos(a) * m * 1.25, cy + Math.sin(a) * m * 0.78]);
      }
      c.beginPath();
      pts.forEach(([px, py], s) => (s ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.closePath();
      c.fillStyle = rgba(k > 0.6 ? th.stone : th.bg, fade * 0.75);
      c.fill();
      // Light falls from the upper left, so only those faces catch it
      c.beginPath();
      for (let s = 3; s <= 5; s++) s === 3 ? c.moveTo(...pts[s]) : c.lineTo(...pts[s]);
      c.strokeStyle = rgba(th.mid, fade * 0.8);
      c.lineWidth = 1.6;
      c.stroke();
    }
    if (biome === "blazing" && d <= 2 && hash(col, r + 91) > 0.89) {
      // A seam of heat wanders wherever the stones happen to part
      let a = hash(col, r + 17) * 6.3;
      let px = x + 20;
      let py = y + 20;
      c.beginPath();
      c.moveTo(px, py);
      for (let i = 0; i < 5; i++) {
        a += (hash(col + i, r) - 0.5) * 2.1;
        px += Math.cos(a) * (6 + hash(col, r + i) * 9);
        py += Math.sin(a) * (5 + hash(col + 3, r + i) * 7);
        c.lineTo(px, py);
      }
      c.strokeStyle = rgba("#ff7a2c", 0.42 / d);
      c.lineWidth = 2.4;
      c.stroke();
      c.strokeStyle = rgba("#ffd27a", 0.5 / d);
      c.lineWidth = 0.9;
      c.stroke();
    }
  } else if (kind === "iron") {
    // 80 px plates: draw from the plate's own corner so seams align
    const px = Math.floor(col / 2) * 80;
    const inset = 1.5;
    c.fillStyle = rgba(hash(Math.floor(col / 2), r) > 0.5 ? th.stone : th.bg, fade * 0.72);
    c.fillRect(x + (col % 2 ? 0 : inset), y + inset, TILE - inset, TILE - inset * 2);
    c.fillStyle = rgba(th.mid, fade * 0.5);
    c.fillRect(x + (col % 2 ? 0 : inset), y + inset, TILE - inset, 1.4);
    if (!(col % 2)) for (const ry of [8, 31]) {
      c.beginPath();
      c.arc(px + 9, y + ry, 1.9, 0, 7);
      c.fillStyle = rgba(th.mid, fade);
      c.fill();
    }
  } else {
    // Coursed ashlar with worn corners. Two 20 px courses to a tile.
    for (let i = 0; i < 2; i++) {
      const row = r * 2 + i;
      const shift = row % 2 ? 26 : 0;
      const k0 = Math.floor((x - shift) / 52);
      for (let k = k0; k <= k0 + 1; k++) {
        const bx = Math.max(x, k * 52 + shift + 1.5);
        const bw = Math.min(x + TILE, k * 52 + shift + 50.5) - bx;
        const v = hash(k, row);
        if (bw < 2 || v < 0.16) continue;
        c.fillStyle = rgba(v > 0.62 ? th.stone : th.bg, fade * (0.5 + v * 0.4));
        c.fillRect(bx, y + i * 20 + 1.5, bw, 17);
        c.fillStyle = rgba(th.mid, fade * 0.42);
        c.fillRect(bx, y + i * 20 + 1.5, bw, 1.3);
      }
    }
  }
}

/** How far the wall is worn back at height y. Zero at a lip keeps footing honest. */
function wear(x: number, y: number, kind: Material) {
  if (kind === "iron") return 0;
  if (kind === "masonry" || kind === "quay") return hash(x, Math.floor(y / 20)) > 0.55 ? 2.6 : 0;
  return wave(y / 17, x) * 5 + wave(y / 6, x + 9) * 2;
}

function sideEdge(c: Pen, col: number, r: number, dir: -1 | 1, biome: Biome) {
  const th = BIOME_THEME[biome];
  const x = (dir < 0 ? col : col + 1) * TILE;
  const y = r * TILE;
  const kind = MATERIAL[biome];
  const lip = !at(col, r - 1);
  const foot = !at(col, r + 1);
  const shade = c.createLinearGradient(x, 0, x - dir * 34, 0);
  shade.addColorStop(0, rgba(th.mid, 0.6));
  shade.addColorStop(0.35, rgba(th.stone, 0.5));
  shade.addColorStop(1, rgba(th.stone, 0));
  c.fillStyle = shade;
  c.fillRect(dir < 0 ? x : x - 34, y, 34, TILE);
  const pts: [number, number][] = [];
  for (let d = 0; d <= TILE; d += 4) {
    let w = wear(col * 2 + dir, y + d, kind);
    if (lip) w *= Math.min(1, Math.max(0, d - 14) / 12);
    // The lower corner of a hanging block is knocked off
    if (foot && kind !== "iron") w += Math.max(0, d - 24) ** 2 / 20;
    pts.push([x - dir * w, y + d]);
  }
  c.globalCompositeOperation = "destination-out";
  c.beginPath();
  c.moveTo(x + dir, y);
  for (const p of pts) c.lineTo(...p);
  c.lineTo(x + dir, y + TILE);
  c.closePath();
  c.fillStyle = "#000";
  c.fill();
  c.globalCompositeOperation = "source-over";
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0] - dir, p[1]) : c.moveTo(p[0] - dir, p[1])));
  c.strokeStyle = rgba(th.rim, 0.5);
  c.lineWidth = 1.8;
  c.stroke();
}

/** Ceilings that carry thorns stay bare, so nothing covers the points. */
const armed = new Set<string>();
for (const h of world.hazards)
  if (h.type === "spikes" && h.dir === "down")
    for (let x = h.x; x < h.x + (h.w ?? 0); x += 10) armed.add(Math.floor(x / TILE) + ":" + Math.round(h.y / TILE));

function ceiling(c: Pen, col: number, r: number, biome: Biome) {
  const th = BIOME_THEME[biome];
  const x = col * TILE;
  const y = (r + 1) * TILE;
  const kind = MATERIAL[biome];
  const shade = c.createLinearGradient(0, y, 0, y - 26);
  shade.addColorStop(0, rgba(th.stone, 0.85));
  shade.addColorStop(1, rgba(th.stone, 0));
  c.fillStyle = shade;
  c.fillRect(x, y - 26, TILE, 26);
  const bare = armed.has(col + ":" + (r + 1));
  if (bare && kind !== "rock") return;
  if (kind === "rock") {
    // A ragged hem that swells into clusters of hanging stone
    const hem = (px: number) => bare ? 2 + wave(px / 13, 5) * 2 : 3 + wave(px / 13, 5) * 7 + Math.max(0, wave(px / 150, 8) - 0.5) * (18 + 72 * hash(Math.floor(px / 17), 3)) * Math.abs(Math.sin((px / 17) * Math.PI));
    const end = (px: number) => {
      const left = !at(col - 1, r) || !at(col - 1, r + 1) ? 1 : 0;
      return left && px - x < 10 ? (px - x) / 10 : !at(col + 1, r) && x + TILE - px < 10 ? (x + TILE - px) / 10 : 1;
    };
    c.beginPath();
    c.moveTo(x, y - 2);
    for (let d = 0; d <= TILE; d += 2.5) c.lineTo(x + d, y + hem(x + d) * end(x + d));
    c.lineTo(x + TILE, y - 2);
    c.closePath();
    c.fillStyle = biome === "freezing" ? "#1c4868" : th.stone;
    c.fill();
    c.beginPath();
    for (let d = 0; d <= TILE; d += 2.5) {
      const py = y + hem(x + d) * end(x + d) - 1;
      d ? c.lineTo(x + d, py) : c.moveTo(x, py);
    }
    c.strokeStyle = biome === "freezing" ? "rgba(178,240,255,.6)" : rgba(th.mid, 0.95);
    c.lineWidth = 1.6;
    c.stroke();
  } else if (kind === "iron") {
    // Pipe run clamped under the plating
    c.fillStyle = "#05040a";
    c.fillRect(x, y, TILE, 10);
    c.fillStyle = th.stone;
    c.fillRect(x, y + 1.5, TILE, 6.5);
    c.fillStyle = rgba(th.mid, 0.9);
    c.fillRect(x, y + 2.5, TILE, 1.6);
    if (col % 4 === 0) {
      c.fillStyle = th.mid;
      c.fillRect(x + 14, y - 3, 9, 15);
      c.fillStyle = "#05040a";
      c.fillRect(x + 14, y + 11, 9, 1.5);
    }
  } else {
    c.fillStyle = th.stone;
    c.fillRect(x, y, TILE, 6);
    c.fillStyle = rgba(th.mid, 0.8);
    c.fillRect(x, y + 5, TILE, 1.4);
    if (col % 2 === 0) {
      // Corbels, some of them long gone
      if (hash(col, 44) > 0.25) {
        c.beginPath();
        c.moveTo(x + 9, y + 6);
        c.lineTo(x + 31, y + 6);
        c.lineTo(x + 27, y + 15);
        c.quadraticCurveTo(x + 20, y + 19, x + 13, y + 15);
        c.closePath();
        c.fillStyle = th.stone;
        c.fill();
        c.strokeStyle = rgba(th.mid, 0.8);
        c.lineWidth = 1.3;
        c.stroke();
      }
    }
  }
}

/** Growth that belongs to a floor. It stays dark and low, never like a spike. */
const flooded = new Set<string>();
for (const h of world.hazards)
  if (h.type === "lava" || h.type === "abyss" || h.type === "spikes" || h.type === "ice-pit")
    for (let x = h.x; x < h.x + (h.w ?? 0); x += TILE)
      for (let y = h.y; y <= h.y + h.h + TILE; y += TILE) flooded.add(Math.floor(x / TILE) + ":" + Math.floor(y / TILE));

function growth(c: Pen, col: number, y: number, biome: Biome) {
  if (flooded.has(col + ":" + y / TILE)) return;
  const th = BIOME_THEME[biome];
  const x = col * TILE;
  const k = hash(col, y);
  if (wave(col / 5, y) < 0.42) return;
  c.lineCap = "round";
  if (biome === "freezing") {
    c.beginPath();
    c.moveTo(x - 4, y + 1);
    c.quadraticCurveTo(x + 20, y - 7 - k * 7, x + 44, y + 1);
    c.fillStyle = "#cdeffb";
    c.fill();
    return;
  }
  if (biome === "starvation" || biome === "blazing") {
    c.beginPath();
    c.moveTo(x - 6, y + 1);
    c.quadraticCurveTo(x + 14, y - 3 - k * 8, x + 46, y + 1);
    c.fillStyle = biome === "blazing" ? "#3b1a14" : "#6d4c2b";
    c.fill();
    return;
  }
  if (biome === "alert" || biome === "mirror" || biome === "eternal") {
    for (let i = 0; i < 3; i++) {
      const s = 3 + hash(col, i + 7) * 7;
      const px = x + hash(col * 3 + i, 2) * 34;
      c.beginPath();
      c.moveTo(px, y + 1);
      c.lineTo(px + s * 0.2, y - s);
      c.lineTo(px + s * 1.1, y - s * 0.7);
      c.lineTo(px + s * 1.7, y + 1);
      c.fillStyle = i % 2 ? th.stone : th.mid;
      c.fill();
    }
    return;
  }
  // Kelp in the flooded levels, moss and fern where the beasts live
  const blades = 3 + Math.floor(k * 4);
  for (let i = 0; i < blades; i++) {
    const px = x + hash(col * 5 + i, 1) * 40;
    const h = 6 + hash(col + i * 9, 4) * 12;
    const lean = (hash(col, i + 20) - 0.5) * 16;
    c.beginPath();
    c.moveTo(px, y + 1);
    c.quadraticCurveTo(px + lean * 0.2, y - h * 0.7, px + lean, y - h);
    c.strokeStyle = biome === "beast" ? (i % 2 ? "#356858" : "#234a44") : i % 2 ? th.mid : th.stone;
    c.lineWidth = 2.6;
    c.stroke();
  }
}

function floorEdge(c: Pen, col: number, r: number, biome: Biome) {
  const th = BIOME_THEME[biome];
  const x = col * TILE;
  const y = r * TILE;
  const kind = MATERIAL[biome];
  const shade = c.createLinearGradient(0, y, 0, y + 64);
  shade.addColorStop(0, rgba(th.mid, 0.95));
  shade.addColorStop(0.3, rgba(th.stone, 0.8));
  shade.addColorStop(1, rgba(th.stone, 0));
  c.fillStyle = shade;
  c.fillRect(x, y, TILE, Math.min(64, at(col, r + 1) ? 64 : TILE));
  if (kind === "quay") {
    c.fillStyle = "#291a1c";
    c.fillRect(x, y, TILE, 36);
    c.fillStyle = "#6e4a38";
    c.fillRect(x + (col % 2 ? 0 : 2), y + 3, TILE - 2, 14);
    c.fillStyle = "#4b3029";
    c.fillRect(x + (col % 2 ? 0 : 2), y + 12, TILE - 2, 5);
    if (col % 3 === 0) {
      c.fillStyle = "#1a1016";
      c.fillRect(x + 10, y + 17, 13, 24);
    }
  } else if (kind === "iron") {
    c.fillStyle = th.stone;
    c.fillRect(x, y + 3, TILE, 15);
    c.strokeStyle = rgba(th.mid, 1);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + 4, y + 16);
    c.lineTo(x + 14, y + 6);
    c.moveTo(x + 24, y + 16);
    c.lineTo(x + 34, y + 6);
    c.stroke();
    c.fillStyle = "#05040a";
    c.fillRect(x, y + 18, TILE, 2);
  } else {
    // Paving stones of uneven length, laid from a running course
    for (let k = Math.floor((x - 50) / 34); k * 34 < x + TILE; k++) {
      const a = k * 34 + hash(k, r) * 20;
      const b = (k + 1) * 34 + hash(k + 1, r) * 20;
      const l = Math.max(x, a + 1);
      const w = Math.min(x + TILE, b - 1) - l;
      if (w <= 0) continue;
      const h = 9 + hash(k, r + 5) * 11;
      c.fillStyle = hash(k, r + 1) > 0.5 ? th.mid : th.stone;
      c.fillRect(l, y + 2, w, h);
      c.fillStyle = "rgba(4,3,9,.5)";
      c.fillRect(l, y + h, w, 2.5);
      if (a > x) {
        c.fillStyle = "rgba(4,3,9,.65)";
        c.fillRect(a - 1, y + 3, 2, h);
      }
    }
  }
  growth(c, col, y, biome);
  // One clean lit line. Every place you can stand reads the same way.
  c.fillStyle = kind === "quay" ? "#ffdca0" : th.rim;
  c.fillRect(x, y, TILE, 2.8);
  c.fillStyle = "rgba(255,255,255,.28)";
  c.fillRect(x, y, TILE, 1);
}

function paintChunk(c: Pen, cx: number, cy: number) {
  const c1 = Math.floor((cx * CHUNK) / TILE) - 2;
  const r1 = Math.floor((cy * CHUNK) / TILE) - 2;
  const n = CHUNK / TILE + 4;
  const cells: [number, number, Biome][] = [];
  for (let r = r1; r < r1 + n; r++)
    for (let col = c1; col < c1 + n; col++)
      if (col >= 0 && r >= 0 && col < COLS && r < ROWS && at(col, r)) cells.push([col, r, biomeAt(col, r)]);
  if (!cells.length) return false;

  c.save();
  c.beginPath();
  // Overlap hides hairline seams when the view is scaled to a fraction
  for (const [col, r] of cells) c.rect(col * TILE - 0.3, r * TILE, TILE + 0.6, TILE + (at(col, r + 1) ? 0.4 : 0));
  c.clip();
  c.fillStyle = "#08060d";
  c.fillRect(cx * CHUNK - 90, cy * CHUNK - 90, CHUNK + 180, CHUNK + 180);
  // Where two hells meet, their stone mixes for a few courses
  const blend = (col: number, r: number, b: Biome) => {
    const near = biomeAt(col + Math.round((hash(col, r + 5) - 0.5) * 5), r + Math.round((hash(r, col + 5) - 0.5) * 7));
    const loose = (k: Material) => k === "rock" || k === "masonry";
    return dist[r * COLS + col] > 1 && loose(MATERIAL[b]) && loose(MATERIAL[near]) && b !== "blazing" && near !== "blazing" ? near : b;
  };
  for (const [col, r, own] of cells) {
    const d = dist[r * COLS + col];
    const b = blend(col, r, own);
    if (d <= DEPTH) {
      c.fillStyle = rgba(BIOME_THEME[b].deep, 1 - d * 0.18);
      c.fillRect(col * TILE - 0.3, r * TILE, TILE + 0.6, TILE + 0.4);
    }
  }
  for (const [col, r, b] of cells) stones(c, col, r, blend(col, r, b));
  c.restore();
  for (const [col, r, b] of cells) if (!at(col, r + 1)) ceiling(c, col, r, b);
  for (const [col, r, b] of cells) {
    if (!at(col - 1, r)) sideEdge(c, col, r, -1, b);
    if (!at(col + 1, r)) sideEdge(c, col, r, 1, b);
  }
  for (const [col, r, b] of cells) if (!at(col, r - 1)) floorEdge(c, col, r, b);
  return true;
}

type Chunk = { image: HTMLCanvasElement | null; used: number };
const chunks = new Map<string, Chunk>();
const spare: HTMLCanvasElement[] = [];
let density = 0;
let clock = 0;

function chunk(cx: number, cy: number) {
  const key = cx + ":" + cy;
  let hit = chunks.get(key);
  if (!hit) {
    const image = spare.pop() ?? document.createElement("canvas");
    image.width = image.height = Math.ceil(CHUNK * density) + 2;
    const c = image.getContext("2d")!;
    c.setTransform(density, 0, 0, density, -cx * CHUNK * density + 1, -cy * CHUNK * density + 1);
    const painted = paintChunk(c, cx, cy);
    if (!painted) spare.push(image);
    hit = { image: painted ? image : null, used: clock };
    chunks.set(key, hit);
  }
  hit.used = clock;
  return hit.image;
}

/** True while a spot is sealed away behind a wall nobody has broken. */
export const veiled = (x: number, y: number) =>
  plugs.some((s) => standing.get(s) && [s, s.hides].some((b) => b && x > b.x - 6 && x < b.x + b.w + 6 && y > b.y && y <= b.y + b.h));

/** Break or restore hidden walls, and repaint only the rock around them. */
export function syncWalls(shut: (s: Solid) => boolean) {
  const changed = plugs.filter((s) => standing.get(s) !== shut(s));
  if (!changed.length) return;
  for (const s of changed) {
    standing.set(s, !standing.get(s));
    stamp(s, standing.get(s) ? 1 : 0);
  }
  ({ dist, skin } = survey());
  for (const s of changed)
    for (const b of [s, s.hides])
      if (b)
        for (let cy = Math.floor((b.y - 200) / CHUNK); cy <= (b.y + b.h + 200) / CHUNK; cy++)
          for (let cx = Math.floor((b.x - 200) / CHUNK); cx <= (b.x + b.w + 200) / CHUNK; cx++) chunks.delete(cx + ":" + cy);
}

/** Blit the visible rock, and warm at most one chunk ahead of the camera. */
export function drawRock(c: Pen, x: number, y: number, w: number, h: number, scale: number) {
  const want = Math.min(2, Math.max(1, Math.ceil(scale * 4) / 4));
  if (want !== density) {
    density = want;
    chunks.clear();
  }
  clock++;
  const x1 = Math.floor(x / CHUNK);
  const x2 = Math.floor((x + w) / CHUNK);
  const y1 = Math.floor(y / CHUNK);
  const y2 = Math.floor((y + h) / CHUNK);
  const size = CHUNK + 2 / density;
  for (let cy = y1; cy <= y2; cy++)
    for (let cx = x1; cx <= x2; cx++) {
      const image = chunk(cx, cy);
      if (image) c.drawImage(image, cx * CHUNK - 1 / density, cy * CHUNK - 1 / density, size, size);
    }
  warm: for (let cy = y1 - 1; cy <= y2 + 1; cy++)
    for (let cx = x1 - 1; cx <= x2 + 1; cx++)
      if (!chunks.has(cx + ":" + cy)) {
        chunk(cx, cy);
        break warm;
      }
  if (chunks.size > KEEP) {
    const old = [...chunks].sort((a, b) => a[1].used - b[1].used);
    for (const [key, { image }] of old.slice(0, chunks.size - KEEP)) {
      if (image && spare.length < 4) spare.push(image);
      chunks.delete(key);
    }
  }
}

export function drawSupport(c: Pen, s: Support) {
  const th = BIOME_THEME[s.biome];
  if (s.kind === "chain") {
    c.save();
    if (s.fade) {
      const span = s.y2 - s.y1;
      for (let i = 0; i < 4; i++) drawIronChain(c, s.x, s.y1 + (span * i) / 4, span / 4, 0.12 + i * 0.16);
    } else drawIronChain(c, s.x, s.y1, s.y2 - s.y1, 0.6);
    c.restore();
    return;
  }
  if (s.kind === "bracket") {
    const reach = s.reach ?? 0;
    const dir = Math.sign(reach);
    const wall = s.x + reach + dir * 5;
    if (Math.abs(reach) > 3) {
      // The masonry shelf the deck is built out from
      c.fillStyle = "#07050b";
      c.fillRect(Math.min(s.x, wall), s.y1 + 5, Math.abs(wall - s.x), 21);
      c.fillStyle = th.stone;
      c.fillRect(Math.min(s.x, wall), s.y1 + 8, Math.abs(wall - s.x), 13);
      c.fillStyle = rgba(th.mid, 0.9);
      c.fillRect(Math.min(s.x, wall), s.y1 + 8, Math.abs(wall - s.x), 1.6);
    }
    const drop = 46 + Math.min(36, Math.abs(reach) * 0.4);
    c.beginPath();
    c.moveTo(wall, s.y1 + 22);
    c.lineTo(wall, s.y1 + 26 + drop);
    c.quadraticCurveTo(wall - dir * 6, s.y1 + 34, s.x - dir * 34, s.y1 + 22);
    c.closePath();
    c.fillStyle = "#07050b";
    c.fill();
    c.strokeStyle = rgba(th.mid, 0.9);
    c.lineWidth = 2;
    c.stroke();
    return;
  }
  // Pillars recede: narrower and darker than anything the player can stand on
  const h = s.y2 - s.y1;
  const iron = MATERIAL[s.biome] === "iron";
  const w = iron ? 14 : 30;
  c.fillStyle = "#07050b";
  c.fillRect(s.x - w / 2 - 2, s.y1, w + 4, h);
  c.fillStyle = rgba(th.stone, 0.92);
  c.fillRect(s.x - w / 2, s.y1, w, h);
  c.fillStyle = rgba(th.mid, 0.55);
  c.fillRect(s.x - w / 2, s.y1, 2.5, h);
  c.fillStyle = "rgba(4,3,9,.5)";
  c.fillRect(s.x + w * 0.12, s.y1, w * 0.38, h);
  if (iron) {
    c.strokeStyle = rgba(th.mid, 0.6);
    c.lineWidth = 2;
    c.beginPath();
    for (let d = 0; d < h - 28; d += 28) {
      c.moveTo(s.x - w / 2, s.y1 + d);
      c.lineTo(s.x + w / 2, s.y1 + d + 28);
    }
    c.stroke();
  } else
    for (let d = 22; d < h; d += 26 + hash(d, s.x) * 12) {
      c.fillStyle = "rgba(4,3,9,.75)";
      c.fillRect(s.x - w / 2, s.y1 + d, w, 2);
    }
  c.fillStyle = "#07050b";
  c.fillRect(s.x - w / 2 - 9, s.y1, w + 18, 11);
  c.fillStyle = th.stone;
  c.fillRect(s.x - w / 2 - 7, s.y1 + 1, w + 14, 7);
}

