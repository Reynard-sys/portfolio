import { course, pier, skinReady } from "./scenery";
import type { Pen } from "../cel";
import { BIOME_THEME } from "./architecture";
import {
  bracketMetas,
  chainPlans,
  drawBoltedChain,
  drawFloorStanchion,
  drawRecessedBracket,
  drawRingPost,
  drawWallArm,
  ironPalette,
  pillarMetas,
} from "./hang";
import { roomOf } from "./ink";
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

const inkCache: Partial<Record<Biome, string>> = {};
function inkOf(biome: Biome) {
  let s = inkCache[biome];
  if (!s) {
    const [r, g, b] = roomOf(biome).ink;
    s = inkCache[biome] = `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
  }
  return s;
}

const capCache: Partial<Record<Biome, string>> = {};
function capLight(biome: Biome) {
  let s = capCache[biome];
  if (!s) {
    const hex = MATERIAL[biome] === "quay" ? "#e8c084" : BIOME_THEME[biome].rim;
    const n = parseInt(hex.slice(1, 7), 16);
    const mix = (v: number) => Math.min(255, Math.round(v + (255 - v) * 0.24));
    s = capCache[biome] = `rgb(${mix(n >> 16)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
  }
  return s;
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
    // 80 px riveted plates with worn bevels, recessed broken grates, scorch scuffs & hull stencils.
    const pid = Math.floor(col / 2);
    const px = pid * 80;
    const inset = 1.5;
    const v = hash(pid, r);
    c.fillStyle = rgba(v > 0.5 ? th.stone : th.bg, fade * 0.78);
    c.fillRect(x + (col % 2 ? 0 : inset), y + inset, TILE - inset, TILE - inset * 2);
    c.fillStyle = rgba(th.mid, fade * 0.56);
    c.fillRect(x + (col % 2 ? 0 : inset), y + inset, TILE - inset, 1.8);
    if (!(col % 2)) {
      for (const ry of [8, 31]) {
        c.beginPath();
        c.arc(px + 9, y + ry, 2.0, 0, 7);
        c.fillStyle = rgba(th.mid, fade);
        c.fill();
      }
      // Sparse recessed grating slits, soot scuffs, or stencilled hull ticks on near-surface plates.
      if (d <= 2 && v > 0.84) {
        c.fillStyle = rgba(inkOf(biome), fade * 0.85);
        c.fillRect(x + 12, y + 9, 22, 22);
        c.fillStyle = rgba(th.mid, fade * 0.55);
        for (const gy of [13, 19, 25]) c.fillRect(x + 14, y + gy, gy === 19 && v > 0.91 ? 11 : 18, 2);
      } else if (d <= 2 && v < 0.14) {
        // Flat-cel soot scorch streak along the steel plate.
        c.fillStyle = rgba(inkOf(biome), fade * 0.65);
        c.beginPath();
        c.moveTo(x + 6, y + 36);
        c.lineTo(x + 16, y + 8);
        c.lineTo(x + 28, y + 14);
        c.lineTo(x + 22, y + 36);
        c.closePath();
        c.fill();
      } else if (d === 1 && v > 0.44 && v < 0.52) {
        // Diagonal warning/sector stencil hash marks on exposed bulkhead plates.
        c.fillStyle = rgba(th.mid, fade * 0.45);
        for (let i = 0; i < 3; i++) {
          c.beginPath();
          c.moveTo(x + 14 + i * 7, y + 28);
          c.lineTo(x + 19 + i * 7, y + 12);
          c.lineTo(x + 23 + i * 7, y + 12);
          c.lineTo(x + 18 + i * 7, y + 28);
          c.closePath();
          c.fill();
        }
      }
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

/** How far the wall is worn back at height y. Zero at corners keeps footing honest. */
function wear(x: number, y: number, kind: Material) {
  if (kind === "iron") return 0;
  if (kind === "masonry" || kind === "quay") return hash(x, Math.floor(y / 20)) > 0.55 ? 2.6 : 0;
  return wave(y / 17, x) * 5 + wave(y / 6, x + 9) * 2;
}

/** Ceilings that carry thorns or sit directly above a doorway archway stay tight so stalactites never bisect arches. */
const armed = new Set<string>();
const spikedTop = new Set<string>();
for (const h of world.hazards) {
  if (h.type === "spikes" && h.dir === "down")
    for (let x = h.x; x < h.x + (h.w ?? 0); x += 10) armed.add(Math.floor(x / TILE) + ":" + Math.round(h.y / TILE));
  if ((h.type === "spikes" && !h.dir) || h.type === "ice-pit" || h.type === "retract") {
    const row = Math.round((h.y + h.h) / TILE);
    for (let x = h.x; x < h.x + (h.w ?? 0); x += 10) spikedTop.add(Math.floor(x / TILE) + ":" + row);
  }
}
for (const lm of world.landmarks) {
  if (lm.kind === "portalArch") {
    for (let x = lm.x + 16; x < lm.x + lm.w - 16; x += 20)
      for (let y = lm.y - 40; y <= lm.y + 140; y += TILE) armed.add(Math.floor(x / TILE) + ":" + Math.floor(y / TILE));
  }
}

type Chamfer = {
  openT: boolean; openB: boolean; openL: boolean; openR: boolean;
  tlx: number; tly: number;
  trx: number; try_: number;
  blx: number; bly: number;
  brx: number; bry: number;
};

function cornerCut(col: number, r: number, salt: number, min: number, span: number) {
  return min + hash(col * 3 + salt, r * 5 + salt * 2) * span;
}

function tileChamfers(col: number, r: number, kind: Material): Chamfer {
  const openT = !at(col, r - 1);
  const openB = !at(col, r + 1);
  const openL = !at(col - 1, r);
  const openR = !at(col + 1, r);
  const spiked = openT && spikedTop.has(col + ":" + r);
  const iron = kind === "iron";
  const txMin = spiked ? 1.5 : iron ? 5.5 : 6;
  const txSpan = spiked ? 1 : iron ? 2.5 : 3;
  const botMin = iron ? 6 : 6.5;
  const botSpan = 2.5;
  return {
    openT, openB, openL, openR,
    tlx: openT && openL ? cornerCut(col, r, 1, txMin, txSpan) : 0,
    tly: openT && openL ? cornerCut(col, r, 2, 6, 3) : 0,
    trx: openT && openR ? cornerCut(col, r, 3, txMin, txSpan) : 0,
    try_: openT && openR ? cornerCut(col, r, 4, 6, 3) : 0,
    blx: openB && openL ? cornerCut(col, r, 5, botMin, botSpan) : 0,
    bly: openB && openL ? cornerCut(col, r, 6, botMin, botSpan) : 0,
    brx: openB && openR ? cornerCut(col, r, 7, botMin, botSpan) : 0,
    bry: openB && openR ? cornerCut(col, r, 8, botMin, botSpan) : 0,
  };
}

function wallWear(col: number, r: number, dir: -1 | 1, d: number, kind: Material, topCut: number, botCut: number) {
  if (kind === "iron") return 0;
  let w = wear(col * 2 + dir, r * TILE + d, kind);
  const innerT = at(col, r - 1) && at(col + dir, r - 1);
  const innerB = at(col, r + 1) && at(col + dir, r + 1);
  if (topCut > 0) w *= Math.min(1, Math.max(0, d - topCut) / 10);
  else if (innerT) w *= Math.min(1, Math.max(0, d) / 10);
  if (botCut > 0) w *= Math.min(1, Math.max(0, TILE - botCut - d) / 10);
  else if (innerB) w *= Math.min(1, Math.max(0, TILE - d) / 10);
  return w;
}

function sidePoints(col: number, r: number, dir: -1 | 1, kind: Material, topCut: number, botCut: number) {
  const x = (dir < 0 ? col : col + 1) * TILE;
  const y = r * TILE;
  const d0 = topCut;
  const d1 = TILE - botCut;
  const pts: [number, number][] = [];
  if (kind === "iron") {
    pts.push([x, y + d0], [x, y + d1]);
    return pts;
  }
  pts.push([x - dir * wallWear(col, r, dir, d0, kind, topCut, botCut), y + d0]);
  for (let d = Math.ceil((d0 + 0.01) / 4) * 4; d < d1 - 0.5; d += 4) {
    pts.push([x - dir * wallWear(col, r, dir, d, kind, topCut, botCut), y + d]);
  }
  pts.push([x - dir * wallWear(col, r, dir, d1, kind, topCut, botCut), y + d1]);
  return pts;
}

function chamferMid(cx: number, cy: number, dx: number, dy: number, top: boolean): [number, number] {
  // Hand-chiseled 6–9 px shoulder: slightly steeper on top corners so footing stays solid right up to the bevel.
  return [cx + dx * (top ? 0.44 : 0.48), cy + dy * (top ? 0.36 : 0.46)];
}

/** Clockwise polygon for one solid tile, padded on interior seams and chamfered on exposed outer corners. */
function traceTile(c: Pen, col: number, r: number, ch: Chamfer, kind: Material) {
  const x0 = col * TILE, x1 = x0 + TILE, y0 = r * TILE, y1 = y0 + TILE;
  const pad = 0.35;
  const iron = kind === "iron";
  const rPts = ch.openR ? sidePoints(col, r, 1, kind, ch.try_, ch.bry) : null;
  const lPts = ch.openL ? sidePoints(col, r, -1, kind, ch.tly, ch.bly) : null;

  // Start at top-left
  if (ch.openT && ch.openL) c.moveTo(x0 + ch.tlx, y0);
  else if (ch.openT) c.moveTo(x0 - pad, y0);
  else if (lPts) c.moveTo(lPts[0][0], y0 - pad);
  else c.moveTo(x0 - pad, y0 - pad);

  // Top edge and TR chamfer
  if (ch.openT && ch.openR) {
    c.lineTo(x1 - ch.trx, y0);
    if (!iron) c.lineTo(...chamferMid(x1, y0, -ch.trx, ch.try_, true));
    c.lineTo(x1, y0 + ch.try_);
  } else if (ch.openT) {
    c.lineTo(x1 + pad, y0);
  } else if (rPts) {
    c.lineTo(rPts[0][0], y0 - pad);
  } else {
    c.lineTo(x1 + pad, y0 - pad);
  }

  // Right edge and BR chamfer
  if (rPts) {
    for (let i = 0; i < rPts.length; i++) c.lineTo(rPts[i][0], rPts[i][1]);
    if (ch.openB) {
      if (!iron) c.lineTo(...chamferMid(x1, y1, -ch.brx, -ch.bry, false));
      c.lineTo(x1 - ch.brx, y1);
    } else {
      c.lineTo(rPts[rPts.length - 1][0], y1 + pad);
    }
  } else {
    c.lineTo(x1 + pad, ch.openB ? y1 : y1 + pad);
  }

  // Bottom edge and BL chamfer
  if (ch.openB && ch.openL) {
    c.lineTo(x0 + ch.blx, y1);
    if (!iron) c.lineTo(...chamferMid(x0, y1, ch.blx, -ch.bly, false));
    c.lineTo(x0, y1 - ch.bly);
  } else if (ch.openB) {
    c.lineTo(x0 - pad, y1);
  } else if (lPts) {
    c.lineTo(lPts[lPts.length - 1][0], y1 + pad);
  } else {
    c.lineTo(x0 - pad, y1 + pad);
  }

  // Left edge and TL chamfer
  if (lPts) {
    for (let i = lPts.length - 1; i >= 0; i--) c.lineTo(lPts[i][0], lPts[i][1]);
    if (ch.openT) {
      if (!iron) c.lineTo(...chamferMid(x0, y0, ch.tlx, ch.tly, true));
      c.lineTo(x0 + ch.tlx, y0);
    } else {
      c.lineTo(lPts[0][0], y0 - pad);
    }
  }
  c.closePath();
}

/** Flat cel inner bevel along exposed vertical walls (drawn inside the tile clip). */
function sideBevel(c: Pen, col: number, r: number, dir: -1 | 1, biome: Biome, ch: Chamfer) {
  const th = BIOME_THEME[biome];
  const kind = MATERIAL[biome];
  const topCut = dir < 0 ? ch.tly : ch.try_;
  const botCut = dir < 0 ? ch.bly : ch.bry;
  const pts = sidePoints(col, r, dir, kind, topCut, botCut);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.strokeStyle = rgba(th.stone, 0.72);
  c.lineWidth = 22;
  c.stroke();
  // Light falls from the upper left, so left-facing walls catch a sharper cel rim inside the ink line.
  c.strokeStyle = rgba(th.mid, dir < 0 ? 0.72 : 0.28);
  c.lineWidth = dir < 0 ? 8 : 5;
  c.stroke();
}

function ceiling(c: Pen, col: number, r: number, biome: Biome, ch: Chamfer) {
  const th = BIOME_THEME[biome];
  const x = col * TILE;
  const y = (r + 1) * TILE;
  const kind = MATERIAL[biome];
  const ink = inkOf(biome);
  const lx = x + ch.blx;
  const rx = x + TILE - ch.brx;
  const bare = armed.has(col + ":" + (r + 1));
  if (bare && kind !== "rock") return false;
  if (kind === "rock") {
    const hem = (px: number) =>
      bare
        ? 1.5 + wave(px / 13, 5) * 1.8
        : 3 + wave(px / 13, 5) * 7 + Math.max(0, wave(px / 150, 8) - 0.5) * (18 + 72 * hash(Math.floor(px / 17), 3)) * Math.abs(Math.sin((px / 17) * Math.PI));
    const endL = ch.openL || at(col - 1, r + 1);
    const endR = ch.openR || at(col + 1, r + 1);
    const end = (px: number) => {
      const fL = endL && px - lx < 10 ? Math.max(0, (px - lx) / 10) : 1;
      const fR = endR && rx - px < 10 ? Math.max(0, (rx - px) / 10) : 1;
      return Math.min(fL, fR);
    };
    const pts: [number, number][] = [];
    for (let px = lx; px < rx - 0.5; px += 2.5) pts.push([px, y + hem(px) * end(px)]);
    pts.push([rx, y + hem(rx) * end(rx)]);
    c.beginPath();
    c.moveTo(lx, y - 2);
    for (const p of pts) c.lineTo(p[0], p[1]);
    c.lineTo(rx, y - 2);
    c.closePath();
    c.fillStyle = biome === "freezing" ? "#1c4868" : th.stone;
    c.fill();
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1] - 1.4) : c.moveTo(p[0], p[1] - 1.4)));
    c.strokeStyle = biome === "freezing" ? "rgba(178,240,255,.55)" : rgba(th.mid, 0.72);
    c.lineWidth = 1.4;
    c.stroke();
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
    return true;
  }
  if (kind === "iron") {
    const pl = lx + (ch.openL ? 3 : 0);
    const pr = rx - (ch.openR ? 3 : 0);
    const w = pr - pl;
    if (w < 6) return false;
    c.fillStyle = ink;
    c.fillRect(pl, y - 0.5, w, 9.5);
    c.fillStyle = th.stone;
    c.fillRect(pl + (ch.openL ? 1.5 : 0), y + 1, w - (ch.openL ? 1.5 : 0) - (ch.openR ? 1.5 : 0), 6);
    c.fillStyle = rgba(th.mid, 0.85);
    c.fillRect(pl + (ch.openL ? 1.5 : 0), y + 2, w - (ch.openL ? 1.5 : 0) - (ch.openR ? 1.5 : 0), 1.5);
    if (col % 4 === 0 && !ch.openL && !ch.openR) {
      c.fillStyle = ink;
      c.fillRect(x + 12.5, y - 3, 12, 15);
      c.fillStyle = th.mid;
      c.fillRect(x + 14.5, y - 2, 8, 11);
    }
    return false;
  }
  // Narrow hanging masonry pier: carved iron-strapped corbel pendant instead of a blunt flat bottom.
  if ((ch.openL || ch.openR) && at(col, r - 1)) {
    c.beginPath();
    c.moveTo(lx, y - 1);
    c.lineTo(lx + 4, y + 7);
    c.lineTo((lx + rx) * 0.5, y + 10);
    c.lineTo(rx - 4, y + 7);
    c.lineTo(rx, y - 1);
    c.closePath();
    c.fillStyle = th.stone;
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.lineJoin = "round";
    c.stroke();
    return true;
  }
  // Masonry and quay ceiling: cornice sits flush at y inside the tile so bottom chamfers join without a step.
  if (col % 2 === 0 && !ch.openL && !ch.openR && hash(col, 44) > 0.25) {
    c.beginPath();
    c.moveTo(lx, y);
    c.lineTo(x + 9, y);
    c.lineTo(x + 13, y + 10);
    c.quadraticCurveTo(x + 20, y + 14, x + 27, y + 10);
    c.lineTo(x + 31, y);
    c.lineTo(rx, y);
    c.lineTo(rx, y - 2);
    c.lineTo(lx, y - 2);
    c.closePath();
    c.fillStyle = th.stone;
    c.fill();
    c.beginPath();
    c.moveTo(lx, y);
    c.lineTo(x + 9, y);
    c.lineTo(x + 13, y + 10);
    c.quadraticCurveTo(x + 20, y + 14, x + 27, y + 10);
    c.lineTo(x + 31, y);
    c.lineTo(rx, y);
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
    return true;
  }
  return false;
}

/** Growth that belongs to a floor. It stays dark and low, never like a spike. */
const flooded = new Set<string>();
const submerged = new Set<string>();
for (const h of world.hazards) {
  if (h.type === "lava" || h.type === "abyss" || h.type === "spikes" || h.type === "ice-pit")
    for (let x = h.x; x < h.x + (h.w ?? 0); x += TILE)
      for (let y = h.y; y <= h.y + h.h + TILE; y += TILE) flooded.add(Math.floor(x / TILE) + ":" + Math.floor(y / TILE));
  if (h.type === "lava" || h.type === "abyss")
    for (let x = h.x; x < h.x + (h.w ?? 0); x += TILE)
      for (let y = h.y; y <= h.y + h.h + TILE; y += TILE) submerged.add(Math.floor(x / TILE) + ":" + Math.floor(y / TILE));
}

function growth(c: Pen, col: number, y: number, biome: Biome, ch: Chamfer) {
  if (flooded.has(col + ":" + y / TILE)) return;
  const th = BIOME_THEME[biome];
  const x = col * TILE;
  const lo = x + (ch.openL ? ch.tlx + 2 : 0);
  const hi = x + TILE - (ch.openR ? ch.trx + 2 : 0);
  if (hi - lo < 10) return;
  const k = hash(col, y);
  if (wave(col / 5, y) < 0.42) return;
  c.lineCap = "round";
  if (biome === "freezing") {
    const ml = ch.openL ? lo : x - 4;
    const mr = ch.openR ? hi : x + 44;
    c.beginPath();
    c.moveTo(ml, y + 1);
    c.quadraticCurveTo((ml + mr) * 0.5, y - 7 - k * 7, mr, y + 1);
    c.fillStyle = "#cdeffb";
    c.fill();
    return;
  }
  if (biome === "starvation" || biome === "blazing") {
    const ml = ch.openL ? lo : x - 6;
    const mr = ch.openR ? hi : x + 46;
    c.beginPath();
    c.moveTo(ml, y + 1);
    c.quadraticCurveTo(ml + (mr - ml) * 0.38, y - 3 - k * 8, mr, y + 1);
    c.fillStyle = biome === "blazing" ? "#3b1a14" : "#6d4c2b";
    c.fill();
    return;
  }
  if (biome === "alert" || biome === "mirror" || biome === "eternal") {
    for (let i = 0; i < 3; i++) {
      const s = 3 + hash(col, i + 7) * 7;
      const px = lo + hash(col * 3 + i, 2) * Math.max(2, hi - lo - s * 1.7);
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
    const px = lo + hash(col * 5 + i, 1) * (hi - lo);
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

/** Under-floor paving, dock planks, or deck plating (drawn inside the chamfered clip). */
function floorBody(c: Pen, col: number, r: number, biome: Biome) {
  const th = BIOME_THEME[biome];
  const x = col * TILE;
  const y = r * TILE;
  if (submerged.has(col + ":" + r)) {
    c.fillStyle = th.deep;
    c.fillRect(x - 0.4, y, TILE + 0.8, TILE);
    c.fillStyle = rgba(th.stone, 0.45);
    c.fillRect(x - 0.4, y, TILE + 0.8, 10);
    return;
  }
  const kind = MATERIAL[biome];
  const deep = at(col, r + 1);
  c.fillStyle = rgba(th.stone, 0.72);
  c.fillRect(x - 0.4, y, TILE + 0.8, deep ? 46 : TILE);
  c.fillStyle = rgba(th.mid, 0.55);
  c.fillRect(x - 0.4, y, TILE + 0.8, 16);
  if (kind === "quay") {
    c.fillStyle = "#291a1c";
    c.fillRect(x - 0.4, y, TILE + 0.8, 36);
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
    c.fillRect(x - 0.4, y + 3, TILE + 0.8, 15);
    c.strokeStyle = rgba(th.mid, 1);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + 4, y + 16);
    c.lineTo(x + 14, y + 6);
    c.moveTo(x + 24, y + 16);
    c.lineTo(x + 34, y + 6);
    c.stroke();
    c.fillStyle = inkOf(biome);
    c.fillRect(x - 0.4, y + 18, TILE + 0.8, 2);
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
}

const SLAB_STRIDE = 29;
const slabJoint = (k: number, r: number) => k * SLAB_STRIDE + (hash(k, r * 7 + 13) - 0.5) * 7;
const slabNotch = (k: number, r: number) => 2 + hash(k, r * 11 + 3) * 2;
const slabThick = (px: number, r: number) =>
  2.2 + (wave(px / 23, r * 13 + 7) * 0.7 + wave(px / 7, r * 5 + 19) * 0.3) * 2.0;

/** World-space segmented chipped slab bevels (18–34 px runs, 2–4 px dark notches, 2.2–4.2 px wave thickness). */
function floorEdge(c: Pen, col: number, r: number, biome: Biome, ch: Chamfer) {
  const th = BIOME_THEME[biome];
  const x = col * TILE;
  const y = r * TILE;
  const kind = MATERIAL[biome];
  const ink = inkOf(biome);
  const rimCol = kind === "quay" ? "#e8c084" : th.rim;
  const hiCol = capLight(biome);
  const tileL = ch.openL ? x + ch.tlx : x;
  const tileR = ch.openR ? x + TILE - ch.trx : x + TILE;
  const prevFloor = at(col - 1, r) && !at(col - 1, r - 1);
  const nextFloor = at(col + 1, r) && !at(col + 1, r - 1);
  const nextTrx = nextFloor && !at(col + 2, r) ? tileChamfers(col + 1, r, MATERIAL[biomeAt(col + 1, r)]).trx : 0;

  const k0 = Math.floor((x - SLAB_STRIDE) / SLAB_STRIDE);
  const k1 = Math.floor((x + TILE + 12) / SLAB_STRIDE);
  for (let k = k0; k <= k1; k++) {
    const j0 = slabJoint(k, r);
    const n0 = slabNotch(k, r);
    const j1 = slabJoint(k + 1, r);
    const n1 = slabNotch(k + 1, r);

    // Dark mortar / crack notch between neighboring slabs, owned strictly by the tile containing j0.
    if (Math.floor(j0 / TILE) === col && j0 >= tileL + (ch.openL ? 1 : 0) && j0 <= tileR - (ch.openR ? 1 : 0)) {
      const depth = 3.8 + hash(k, r * 19 + 5) * 2.2;
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(j0 - n0 * 0.35, y);
      c.lineTo(j0 + n0 * 0.35, y);
      c.lineTo(j0 + n0 * 0.52, y + depth * 0.72);
      c.lineTo(j0 + (hash(k, r + 31) - 0.5) * 1.4, y + depth);
      c.lineTo(j0 - n0 * 0.52, y + depth * 0.72);
      c.closePath();
      c.fill();
    }

    const a = j0 + n0 * 0.5;
    const b = j1 - n1 * 0.5;
    const owned = Math.floor(a / TILE) === col || (!prevFloor && a < x && b > tileL);
    if (!owned) continue;

    const l = Math.max(a, tileL);
    const maxR = nextFloor ? x + TILE * 2 - nextTrx : tileR;
    const rEnd = Math.min(b, maxR);
    if (rEnd - l < 2.5) continue;

    // Chipped slab polygon: flat along y so feet rest dead-on it, wavy 2.2–4.2 px underside.
    const steps = Math.max(2, Math.round((rEnd - l) / 5));
    const bot: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const px = l + (rEnd - l) * u;
      let t = slabThick(px, r);
      if (i === 0 || i === steps) t = Math.max(1.8, t - 0.65);
      bot.push([px, y + t]);
    }
    const chipL = Math.min(1.4, (rEnd - l) * 0.12);
    const chipR = Math.min(1.4, (rEnd - l) * 0.12);
    c.beginPath();
    c.moveTo(l + chipL * 0.35, y);
    c.lineTo(rEnd - chipR * 0.35, y);
    c.lineTo(rEnd, y + 0.9);
    for (let i = bot.length - 1; i >= 0; i--) c.lineTo(bot[i][0], bot[i][1]);
    c.lineTo(l, y + 0.9);
    c.closePath();
    c.fillStyle = rimCol;
    c.fill();

    // Upper-left cel facet per slab (stops before the right end and mortar notches).
    const hiEnd = l + (rEnd - l) * (0.55 + hash(k, r * 3 + 17) * 0.2);
    if (hiEnd - l > 3) {
      c.fillStyle = hiCol;
      c.fillRect(l + chipL * 0.4, y, hiEnd - l - chipL * 0.4, 1.05);
    }

    // 1.5 px dark ink underside edge tracing the chipped bottom profile.
    c.beginPath();
    bot.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.strokeStyle = ink;
    c.lineWidth = 1.5;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
  }

  // Carry the lit bevel slightly onto top outer chamfer shoulders so ledge ends read as solid coping stone.
  const iron = kind === "iron";
  if (ch.openL && ch.tlx > 2) {
    const [mx, my] = iron ? [x + ch.tlx * 0.5, y + ch.tly * 0.5] : chamferMid(x, y, ch.tlx, ch.tly, true);
    const t = slabThick(tileL, r);
    c.beginPath();
    c.moveTo(tileL, y);
    c.lineTo(mx, my);
    c.lineTo(mx + 1.5, my + 2.2);
    c.lineTo(tileL, y + t);
    c.closePath();
    c.fillStyle = rimCol;
    c.fill();
  }
  if (ch.openR && ch.trx > 2) {
    const [mx, my] = iron ? [x + TILE - ch.trx * 0.5, y + ch.try_ * 0.5] : chamferMid(x + TILE, y, -ch.trx, ch.try_, true);
    const t = slabThick(tileR, r);
    c.beginPath();
    c.moveTo(tileR, y);
    c.lineTo(mx, my);
    c.lineTo(mx - 1.5, my + 2.2);
    c.lineTo(tileR, y + t);
    c.closePath();
    c.fillStyle = rimCol;
    c.fill();
  }
}

/** 2 px biome dark ink outline on every air-facing rock contour (top, chamfers, walls, bare ceilings). */
function outlineTile(c: Pen, col: number, r: number, biome: Biome, ch: Chamfer, ceilingDrawn: boolean, phase: "top" | "rest") {
  const x0 = col * TILE, x1 = x0 + TILE, y0 = r * TILE, y1 = y0 + TILE;
  const kind = MATERIAL[biome];
  const iron = kind === "iron";
  c.strokeStyle = inkOf(biome);
  c.lineWidth = 2;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  if (phase === "top") {
    if (!ch.openT) return;
    // Kiss just above y0 on walkable floors so the full 2.2–4.2 px slab shows cleanly below a crisp dark edge.
    const ty = spikedTop.has(col + ":" + r) ? y0 + 0.5 : y0 - 0.35;
    c.moveTo(x0 + ch.tlx, ty);
    c.lineTo(x1 - ch.trx, ty);
    c.stroke();
    return;
  }
  if (ch.openT && ch.openL) {
    c.moveTo(x0 + ch.tlx, y0);
    if (!iron) c.lineTo(...chamferMid(x0, y0, ch.tlx, ch.tly, true));
    c.lineTo(x0, y0 + ch.tly);
  }
  if (ch.openT && ch.openR) {
    c.moveTo(x1 - ch.trx, y0);
    if (!iron) c.lineTo(...chamferMid(x1, y0, -ch.trx, ch.try_, true));
    c.lineTo(x1, y0 + ch.try_);
  }
  if (ch.openL) {
    const pts = sidePoints(col, r, -1, kind, ch.tly, ch.bly);
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  }
  if (ch.openR) {
    const pts = sidePoints(col, r, 1, kind, ch.try_, ch.bry);
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  }
  if (ch.openB && ch.openL) {
    c.moveTo(x0, y1 - ch.bly);
    if (!iron) c.lineTo(...chamferMid(x0, y1, ch.blx, -ch.bly, false));
    c.lineTo(x0 + ch.blx, y1);
  }
  if (ch.openB && ch.openR) {
    c.moveTo(x1, y1 - ch.bry);
    if (!iron) c.lineTo(...chamferMid(x1, y1, -ch.brx, -ch.bry, false));
    c.lineTo(x1 - ch.brx, y1);
  }
  if (ch.openB && !ceilingDrawn) {
    c.moveTo(x0 + ch.blx, y1);
    c.lineTo(x1 - ch.brx, y1);
  }
  c.stroke();
}

/** Hide ruler-straight joins where two materials or biomes meet with riveted frames, quoins, or broken rock. */
function seamJoin(c: Pen, col: number, r: number, b: Biome, b2: Biome, vertical: boolean) {
  const k1 = MATERIAL[b], k2 = MATERIAL[b2];
  const x = vertical ? (col + 1) * TILE : col * TILE;
  const y = vertical ? r * TILE : (r + 1) * TILE;
  const ironSide = k1 === "iron" ? b : k2 === "iron" ? b2 : null;
  if (ironSide) {
    const th = BIOME_THEME[ironSide];
    const other = ironSide === b ? b2 : b;
    const oth = BIOME_THEME[other];
    const ink = inkOf(ironSide);
    const seed = col * 19 + r * 31;
    // Heavy riveted iron bulkhead collar straddling the rock-to-steel seam.
    if (vertical) {
      const w = 13 + (hash(col, r * 3) > 0.5 ? 2 : 0);
      c.fillStyle = ink;
      c.fillRect(x - w - 2, y - 1, w * 2 + 4, TILE + 2);
      c.fillStyle = th.stone;
      c.fillRect(x - w, y, w * 2, TILE);
      c.fillStyle = th.mid;
      c.fillRect(x - w, y, 4.5, TILE);
      c.fillStyle = th.deep;
      c.fillRect(x + w - 5, y, 5, TILE);
      // Plate joint seam & bolts.
      c.fillStyle = ink;
      c.fillRect(x - w, y + TILE - 2, w * 2, 2);
      for (const ry of [10, 30]) {
        c.fillStyle = ink;
        c.beginPath();
        c.arc(x, y + ry, 3.2, 0, 7);
        c.fill();
        c.fillStyle = th.mid;
        c.beginPath();
        c.arc(x - 0.6, y + ry - 0.6, 1.8, 0, 7);
        c.fill();
      }
      // Broken rock/masonry wedges lapping onto the non-iron edge of the collar.
      const dir = ironSide === b ? 1 : -1;
      for (let i = 0; i < 2; i++) {
        const wy = y + 6 + i * 20 + (hash(seed, i) - 0.5) * 6;
        const reach = 9 + hash(seed + 5, i) * 10;
        const ex = x + dir * (w - 3);
        c.beginPath();
        c.moveTo(ex + dir * 12, wy - 7);
        c.lineTo(ex - dir * reach * 0.45, wy - 4);
        c.lineTo(ex - dir * reach * 0.65, wy + 3);
        c.lineTo(ex + dir * 12, wy + 8);
        c.closePath();
        c.fillStyle = i % 2 ? oth.stone : oth.deep;
        c.fill();
        c.strokeStyle = inkOf(other);
        c.lineWidth = 1.6;
        c.stroke();
      }
    } else {
      const h = 11;
      c.fillStyle = ink;
      c.fillRect(x - 1, y - h - 2, TILE + 2, h * 2 + 4);
      c.fillStyle = th.stone;
      c.fillRect(x, y - h, TILE, h * 2);
      c.fillStyle = th.mid;
      c.fillRect(x, y - h, TILE, 4);
      c.fillStyle = th.deep;
      c.fillRect(x, y + h - 4, TILE, 4);
      if (col % 2 === 0) {
        c.fillStyle = ink;
        c.fillRect(x + 18, y - h, 2, h * 2);
        c.beginPath();
        c.arc(x + 9, y, 2.8, 0, 7);
        c.fill();
        c.fillStyle = th.mid;
        c.beginPath();
        c.arc(x + 8.4, y - 0.5, 1.5, 0, 7);
        c.fill();
      }
    }
    return;
  }

  // Organic rock-vs-masonry, rock-vs-quay, or biome-vs-biome rock: interlocking quoins & broken boulders.
  const th1 = BIOME_THEME[b], th2 = BIOME_THEME[b2];
  const ink = inkOf(b);
  const seed = col * 37 + r * 53;
  if (vertical) {
    for (let i = 0; i < 2; i++) {
      const leftWins = ((r * 3 + i + col) & 1) === 0;
      const th = leftWins ? th1 : th2;
      const kind = leftWins ? k1 : k2;
      const reach = 13 + hash(seed + i * 7, 3) * 16;
      const sy = y + i * 20;
      const bx0 = leftWins ? x - 11 : x - reach;
      const bx1 = leftWins ? x + reach : x + 11;
      c.beginPath();
      if (kind === "rock") {
        c.moveTo(bx0, sy + 0.5);
        c.lineTo(bx1 - (leftWins ? 4 : 0), sy + 2 + hash(seed, i + 1) * 4);
        c.lineTo(bx1 + (leftWins ? 3 : -3), sy + 10);
        c.lineTo(bx1 - (leftWins ? 5 : 0), sy + 19.5);
        c.lineTo(bx0, sy + 19.5);
      } else {
        c.moveTo(bx0, sy + 1);
        c.lineTo(bx1 - 2, sy + 1.5);
        c.lineTo(bx1, sy + 10.5);
        c.lineTo(bx1 - 1.5, sy + 18.5);
        c.lineTo(bx0, sy + 19);
      }
      c.closePath();
      c.fillStyle = hash(seed + i, 11) > 0.45 ? th.stone : th.deep;
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 1.8;
      c.stroke();
      c.fillStyle = rgba(th.mid, 0.58);
      c.fillRect(bx0 + 2, sy + 2.5, Math.max(2, bx1 - bx0 - 5), 2.2);
      // Drape a small matte snow/frost wedge where glacier rock meets brick masonry.
      if ((b === "freezing" || b2 === "freezing") && i === 0 && hash(seed, 29) > 0.42) {
        c.fillStyle = "#5b9ab8";
        c.beginPath();
        c.moveTo(x - 10, sy + 2);
        c.lineTo(x + 10, sy + 1);
        c.lineTo(x + 6, sy + 7);
        c.lineTo(x - 6, sy + 6);
        c.closePath();
        c.fill();
      }
    }
  } else {
    for (let i = 0; i < 2; i++) {
      const topWins = ((col * 2 + i + r) & 1) === 0;
      const th = topWins ? th1 : th2;
      const reach = 10 + hash(seed + i * 11, 9) * 12;
      const sx = x + i * 20;
      const by0 = topWins ? y - 8 : y - reach;
      const by1 = topWins ? y + reach : y + 8;
      c.beginPath();
      c.moveTo(sx + 1, by0);
      c.lineTo(sx + 19, by0 + 1);
      c.lineTo(sx + 18, by1);
      c.lineTo(sx + 10, by1 + (topWins ? 2 : -2));
      c.lineTo(sx + 1, by1 - 1);
      c.closePath();
      c.fillStyle = hash(seed + i, 17) > 0.45 ? th.stone : th.deep;
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 1.6;
      c.stroke();
    }
  }
}

/** Crenellated fortress ramparts & watchtower battlements capping outdoor walls at y = 0. */
function parapetCap(c: Pen, col: number, biome: Biome) {
  const th = BIOME_THEME[biome];
  const ink = inkOf(biome);
  const kind = MATERIAL[biome];
  const x = col * TILE;
  const openL = !at(col - 1, 0);
  const openR = !at(col + 1, 0);
  if (kind === "rock") {
    const hL = openL ? 4 : 20 + hash(col, 91) * 14;
    const hM = 28 + hash(col, 92) * 18;
    const hR = openR ? 4 : 20 + hash(col + 1, 91) * 14;
    c.beginPath();
    c.moveTo(x - 1, 4);
    c.lineTo(x + (openL ? 3 : -1), -hL);
    c.lineTo(x + 18, -hM);
    c.lineTo(x + TILE - (openR ? 3 : -1), -hR);
    c.lineTo(x + TILE + 1, 4);
    c.closePath();
    c.fillStyle = th.stone;
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 2.2;
    c.lineJoin = "round";
    c.stroke();
    return;
  }
  // Tall stepped watchtower parapet on outer world perimeter walls (dock left & gates right),
  // varied battlements on horizontal roof slabs (never evenly spaced flat rectangles).
  const outerWall = col <= 4 || col >= 240;
  const merlon = openL || openR || (col + Math.floor(hash(col, 71) * 2)) % 2 === 0;
  const topY = outerWall
    ? (openL || openR ? -46 : -74 - (col % 2) * 16)
    : (merlon ? -26 - Math.round(hash(col, 81) * 12) : -10 - Math.round(hash(col, 82) * 5));
  const xl = x + (openL ? -3 : -0.5);
  const xr = x + TILE + (openR ? 3 : 0.5);
  c.beginPath();
  c.moveTo(xl, 3);
  c.lineTo(xl + (openL ? 1 : 0), topY + 4);
  c.lineTo(xl + 5, topY);
  c.lineTo(xr - 5, topY + (hash(col, 83) - 0.5) * 2.2);
  c.lineTo(xr, topY + 4);
  c.lineTo(xr, 3);
  c.closePath();
  c.fillStyle = th.stone;
  c.fill();
  c.save();
  c.clip();
  // Ashlar stone courses inside tall perimeter parapets.
  if (outerWall) {
    c.fillStyle = th.deep;
    for (let cy = -20; cy > topY + 12; cy -= 20) c.fillRect(xl, cy, xr - xl, 2);
    // Narrow recessed arrow slit on tall tower merlons.
    if (topY < -65 && col % 2 === 1) {
      c.fillStyle = ink;
      c.fillRect((xl + xr) * 0.5 - 3, topY + 18, 6, 26);
    }
  }
  // Sloped coping stone top bevel & right shadow plane.
  c.fillStyle = th.mid;
  c.fillRect(xl, topY, xr - xl, 7.5);
  c.fillStyle = capLight(biome);
  c.fillRect(xl + 3, topY, (xr - xl) * 0.62, 2.4);
  c.fillStyle = th.deep;
  c.fillRect(xr - 7, topY + 5, 8, Math.abs(topY) + 12);
  c.fillStyle = ink;
  c.fillRect(xl, topY + 7.5, xr - xl, 2);
  c.restore();
  c.strokeStyle = ink;
  c.lineWidth = 2.3;
  c.lineJoin = "round";
  c.stroke();
  // Forged iron parapet finial pike on outer wall corner merlons.
  if (outerWall && (openL || openR)) {
    const fx = openR ? xr - 14 : xl + 14;
    c.beginPath();
    c.moveTo(fx - 3.5, topY + 1);
    c.lineTo(fx, topY - 18);
    c.lineTo(fx + 3.5, topY + 1);
    c.closePath();
    c.fillStyle = "#2b394f";
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.stroke();
  }
}

function paintChunk(c: Pen, cx: number, cy: number) {
  const c1 = Math.floor((cx * CHUNK) / TILE) - 2;
  const r1 = Math.floor((cy * CHUNK) / TILE) - 2;
  const n = CHUNK / TILE + 4;
  const cells: [number, number, Biome, Chamfer][] = [];
  for (let r = r1; r < r1 + n; r++)
    for (let col = c1; col < c1 + n; col++)
      if (col >= 0 && r >= 0 && col < COLS && r < ROWS && at(col, r)) {
        const b = biomeAt(col, r);
        cells.push([col, r, b, tileChamfers(col, r, MATERIAL[b])]);
      }
  if (!cells.length) return false;

  // Cap outdoor walls that terminate at the top of the world (y = 0).
  if (cy <= 0) {
    for (const [col, r, b] of cells) if (r === 0) parapetCap(c, col, b);
  }

  c.save();
  c.beginPath();
  for (const [col, r, b, ch] of cells) traceTile(c, col, r, ch, MATERIAL[b]);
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
      c.fillRect(col * TILE - 0.35, r * TILE - 0.35, TILE + 0.7, TILE + 0.7);
    }
  }
  for (const [col, r, b] of cells) stones(c, col, r, blend(col, r, b));
  for (const [col, r, b, ch] of cells) {
    if (ch.openB) {
      // A 1-tile ceiling between two biomes belongs to the room below on its underside (e.g. bulkhead steel below gates wood).
      const cb = r + 1 < ROWS && !at(col, r + 1) ? BIOME_LIST[world.grid.biome[(r + 1) * COLS + col]] : b;
      const th = BIOME_THEME[cb];
      const y1 = (r + 1) * TILE;
      c.fillStyle = rgba(th.stone, 0.84);
      c.fillRect(col * TILE - 0.4, y1 - 22, TILE + 0.8, 22);
      if (MATERIAL[cb] === "masonry" || MATERIAL[cb] === "quay") {
        c.fillStyle = rgba(th.mid, 0.55);
        c.fillRect(col * TILE - 0.4, y1 - 5.5, TILE + 0.8, 1.6);
      }
    }
    if (ch.openL) sideBevel(c, col, r, -1, b, ch);
    if (ch.openR) sideBevel(c, col, r, 1, b, ch);
    if (ch.openT) floorBody(c, col, r, b);
  }
  for (const [col, r, b] of cells) {
    if (dist[r * COLS + col] > DEPTH) continue;
    if (col + 1 < COLS && at(col + 1, r)) {
      const bR = biomeAt(col + 1, r);
      if (b !== bR) seamJoin(c, col, r, b, bR, true);
    }
    if (r + 1 < ROWS && at(col, r + 1)) {
      const bD = biomeAt(col, r + 1);
      if (b !== bD) seamJoin(c, col, r, b, bD, false);
    }
  }
  c.restore();

  const ceilingHit = new Set<number>();
  for (let i = 0; i < cells.length; i++) {
    const [col, r, b, ch] = cells[i];
    if (!ch.openB) continue;
    const cb = r + 1 < ROWS && !at(col, r + 1) ? BIOME_LIST[world.grid.biome[(r + 1) * COLS + col]] : b;
    if (ceiling(c, col, r, cb, ch)) ceilingHit.add(i);
  }
  const skinned = new Set<number>();
  for (let i = 0; i < cells.length; i++) {
    const [col, r, b, ch] = cells[i];
    if (!ch.openT || submerged.has(col + ":" + r)) continue;
    if (course(c, col * TILE, r * TILE, TILE, b, ch.openB)) skinned.add(i);
    else {
      growth(c, col, r * TILE, b, ch);
      outlineTile(c, col, r, b, ch, false, "top");
    }
  }
  // Re-stamp iron ceiling girder cleanly over 1-tile wood/stone deck undersides facing into steel rooms below.
  for (let i = 0; i < cells.length; i++) {
    const [col, r, b, ch] = cells[i];
    if (!ch.openB || !ch.openT) continue;
    const cb = r + 1 < ROWS && !at(col, r + 1) ? BIOME_LIST[world.grid.biome[(r + 1) * COLS + col]] : b;
    if (cb !== b && MATERIAL[cb] === "iron") ceiling(c, col, r, cb, ch);
  }
  // Hide horizontal floor-cap joins where two walkable biome courses meet.
  for (const [col, r, b, ch] of cells) {
    if (!ch.openT || submerged.has(col + ":" + r)) continue;
    if (col + 1 < COLS && at(col + 1, r) && !at(col + 1, r - 1) && !submerged.has(col + 1 + ":" + r)) {
      const bR = biomeAt(col + 1, r);
      if (b !== bR) {
        const sx = (col + 1) * TILE, sy = r * TILE;
        const th = BIOME_THEME[MATERIAL[b] === "iron" ? b : bR];
        const ink = inkOf(b);
        c.beginPath();
        c.moveTo(sx - 16, sy - 1);
        c.lineTo(sx + 16, sy - 1);
        c.lineTo(sx + 14, sy + 20);
        c.lineTo(sx, sy + 23);
        c.lineTo(sx - 14, sy + 20);
        c.closePath();
        c.fillStyle = th.stone;
        c.fill();
        c.fillStyle = th.mid;
        c.fillRect(sx - 14, sy, 28, 5);
        c.fillStyle = capLight(b);
        c.fillRect(sx - 13, sy, 16, 2);
        c.strokeStyle = ink;
        c.lineWidth = 2.2;
        c.lineJoin = "round";
        c.stroke();
      }
    }
  }
  for (let i = 0; i < cells.length; i++) {
    const [col, r, b, ch] = cells[i];
    if (ch.openT && !skinned.has(i) && !submerged.has(col + ":" + r)) floorEdge(c, col, r, b, ch);
  }
  for (let i = 0; i < cells.length; i++) {
    const [col, r, b, ch] = cells[i];
    if (ch.openL || ch.openR || ch.openB) outlineTile(c, col, r, b, ch, ceilingHit.has(i), "rest");
  }
  return true;
}

type Chunk = { image: HTMLCanvasElement | null; used: number; d: number };
const chunks = new Map<string, Chunk>();
const fallbackChunks = new Map<string, Chunk>();
const spare: HTMLCanvasElement[] = [];
const MAX_SPARE = 12;
let density = 0;
let skinVersion = 0;
let clock = 0;

function recycleCanvas(image: HTMLCanvasElement | null) {
  if (image && spare.length < MAX_SPARE) spare.push(image);
}

function wantDensity(scale: number) {
  // Two crisp tiers: density 1 on 1x screens, full density 2 on high-density screens (no mid-resize thrash).
  return scale > 1.15 ? 2 : 1;
}

function keepLimit() {
  return density > 1.5 ? 24 : KEEP;
}

function ensureDensity(scale: number) {
  const want = wantDensity(scale);
  const version = skinReady();
  if (want === density && version === skinVersion) return;
  // Keep previous-density/skin chunks as scaled fallbacks so resizes and sheet loads never hitch or blank
  for (const [k, v] of chunks) {
    if (v.image) {
      const old = fallbackChunks.get(k);
      if (old) recycleCanvas(old.image);
      fallbackChunks.set(k, v);
    }
  }
  while (fallbackChunks.size > 24) {
    const oldKey = fallbackChunks.keys().next().value!;
    recycleCanvas(fallbackChunks.get(oldKey)!.image);
    fallbackChunks.delete(oldKey);
  }
  chunks.clear();
  skinVersion = version;
  density = want;
}

function chunk(cx: number, cy: number) {
  const key = cx + ":" + cy;
  let hit = chunks.get(key);
  if (!hit) {
    const image = spare.pop() ?? document.createElement("canvas");
    const dim = Math.ceil(CHUNK * density) + 2;
    if (image.width !== dim || image.height !== dim) {
      image.width = image.height = dim;
    } else {
      const ctx = image.getContext("2d")!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, dim, dim);
    }
    const c = image.getContext("2d")!;
    c.save();
    c.setTransform(density, 0, 0, density, -cx * CHUNK * density + 1, -cy * CHUNK * density + 1);
    const painted = paintChunk(c, cx, cy);
    c.restore();
    if (!painted) recycleCanvas(image);
    hit = { image: painted ? image : null, used: clock, d: density };
    chunks.set(key, hit);
    const fb = fallbackChunks.get(key);
    if (fb) {
      recycleCanvas(fb.image);
      fallbackChunks.delete(key);
    }
  }
  hit.used = clock;
  return hit.image;
}

/** Ultra-fast solid rock silhouette drawn only for 1-2 frames if a hard cold teleport exceeds frame budget. */
function paintQuickChunk(c: Pen, cx: number, cy: number) {
  const c1 = Math.max(0, Math.floor((cx * CHUNK) / TILE));
  const c2 = Math.min(COLS, Math.ceil(((cx + 1) * CHUNK) / TILE));
  const r1 = Math.max(0, Math.floor((cy * CHUNK) / TILE));
  const r2 = Math.min(ROWS, Math.ceil(((cy + 1) * CHUNK) / TILE));
  for (let r = r1; r < r2; r++) {
    for (let col = c1; col < c2; col++) {
      if (!at(col, r)) continue;
      const d = dist[r * COLS + col];
      c.fillStyle = d <= DEPTH ? BIOME_THEME[biomeAt(col, r)].deep : "#08060d";
      c.fillRect(col * TILE, r * TILE, TILE + 0.5, TILE + 0.5);
    }
  }
}

function evictChunks() {
  const limit = keepLimit();
  if (chunks.size <= limit) return;
  const old = [...chunks].filter(([, v]) => v.used < clock).sort((a, b) => a[1].used - b[1].used);
  const drop = Math.min(old.length, chunks.size - limit);
  for (let i = 0; i < drop; i++) {
    const [key, { image }] = old[i];
    recycleCanvas(image);
    chunks.delete(key);
  }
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
          for (let cx = Math.floor((b.x - 200) / CHUNK); cx <= (b.x + b.w + 200) / CHUNK; cx++) {
            const key = cx + ":" + cy;
            const prev = chunks.get(key);
            if (prev) recycleCanvas(prev.image);
            chunks.delete(key);
            const fb = fallbackChunks.get(key);
            if (fb) recycleCanvas(fb.image);
            fallbackChunks.delete(key);
          }
}

/** Blit visible rock within a tight frame budget so cold rooms and resizes never hitch above 20 ms. */
export function drawRock(c: Pen, x: number, y: number, w: number, h: number, scale: number, budgetMs = 4) {
  ensureDensity(scale);
  clock++;
  const x1 = Math.floor(x / CHUNK);
  const x2 = Math.floor((x + w) / CHUNK);
  const y1 = Math.floor(y / CHUNK);
  const y2 = Math.floor((y + h) / CHUNK);
  const midX = x + w * 0.5, midY = y + h * 0.5;
  const size = CHUNK + 2 / density;

  // Bake missing visible chunks nearest to camera center first within the frame budget
  const missing: [number, number, number][] = [];
  for (let cy = y1; cy <= y2; cy++)
    for (let cx = x1; cx <= x2; cx++) {
      const key = cx + ":" + cy;
      const hit = chunks.get(key);
      if (hit) {
        hit.used = clock;
      } else {
        const dx = (cx + 0.5) * CHUNK - midX, dy = (cy + 0.5) * CHUNK - midY;
        missing.push([cx, cy, dx * dx + dy * dy]);
      }
    }
  if (missing.length) {
    missing.sort((a, b) => a[2] - b[2]);
    const t0 = performance.now();
    // On a density-2 resize where scaled fallbacks already cover the view, replace at most 1 chunk per frame
    const hasFallback = density > 1.5 && missing.every(([cx, cy]) => fallbackChunks.has(cx + ":" + cy));
    const maxPerFrame = hasFallback ? 1 : 2;
    for (let i = 0; i < missing.length && i < maxPerFrame; i++) {
      if (i > 0 && performance.now() - t0 >= budgetMs) break;
      chunk(missing[i][0], missing[i][1]);
    }
  }

  for (let cy = y1; cy <= y2; cy++)
    for (let cx = x1; cx <= x2; cx++) {
      const key = cx + ":" + cy;
      const hit = chunks.get(key);
      if (hit) {
        if (hit.image) c.drawImage(hit.image, cx * CHUNK - 1 / density, cy * CHUNK - 1 / density, size, size);
      } else {
        const fb = fallbackChunks.get(key);
        if (fb?.image) {
          const fbSize = CHUNK + 2 / fb.d;
          c.drawImage(fb.image, cx * CHUNK - 1 / fb.d, cy * CHUNK - 1 / fb.d, fbSize, fbSize);
        } else {
          paintQuickChunk(c, cx, cy);
        }
      }
    }
  evictChunks();
}

const MAX_CX = Math.ceil((COLS * TILE) / CHUNK);
const MAX_CY = Math.ceil((ROWS * TILE) / CHUNK);

/** Bake nearest unbaked visible and adjacent rock chunks within budgetMs (during cheap frames, veils, and idle). */
export function warmRock(x: number, y: number, w: number, h: number, scale: number, budgetMs: number, radius = 1) {
  ensureDensity(scale);
  const x1 = Math.max(0, Math.floor(x / CHUNK) - radius);
  const x2 = Math.min(MAX_CX, Math.floor((x + w) / CHUNK) + radius);
  const y1 = Math.max(0, Math.floor(y / CHUNK) - radius);
  const y2 = Math.min(MAX_CY, Math.floor((y + h) / CHUNK) + radius);
  const midX = x + w * 0.5, midY = y + h * 0.5;
  const todo: [number, number, number][] = [];
  for (let cy = y1; cy <= y2; cy++)
    for (let cx = x1; cx <= x2; cx++) {
      if (chunks.has(cx + ":" + cy)) continue;
      const dx = (cx + 0.5) * CHUNK - midX, dy = (cy + 0.5) * CHUNK - midY;
      todo.push([cx, cy, dx * dx + dy * dy]);
    }
  if (!todo.length) return false;
  todo.sort((a, b) => a[2] - b[2]);
  const cap = keepLimit() - 2;
  const t0 = performance.now();
  let baked = 0;
  for (const [cx, cy] of todo) {
    if (chunks.size >= cap) {
      evictChunks();
      if (chunks.size >= cap) return false;
    }
    if (baked > 0 && performance.now() - t0 >= budgetMs) return true;
    chunk(cx, cy);
    baked++;
    if (performance.now() - t0 >= budgetMs) return baked < todo.length;
  }
  return false;
}

export function drawSupport(c: Pen, s: Support) {
  const th = BIOME_THEME[s.biome];
  const pal = ironPalette(th.deep, th.stone, th.mid);
  if (s.kind === "chain") {
    const plan = chainPlans.get(s);
    if (!plan) return;
    if (plan.kind === "skip") return;
    if (plan.kind === "stanchion") {
      drawFloorStanchion(c, plan.x, plan.y1, plan.y2, pal, Boolean(plan.slender));
      return;
    }
    if (plan.kind === "ringPost") {
      drawRingPost(c, plan.x, plan.topY, plan.floorY, pal);
      return;
    }
    if (plan.kind === "wallArm") {
      drawWallArm(c, plan.wallX, plan.x, plan.armY, plan.dir, pal, false);
      if (plan.y2 > plan.armY + 6) {
        drawBoltedChain(c, plan.x, plan.armY + 4, plan.y2, { pal, plate: false, shackle: !plan.ring, alpha: 0.88 });
      }
      return;
    }
    drawBoltedChain(c, plan.x, plan.y1, plan.y2, { pal, plate: true, shackle: plan.shackle, alpha: 0.84 });
    return;
  }
  if (s.kind === "bracket") {
    const meta = bracketMetas.get(s);
    if (meta) {
      drawRecessedBracket(c, s.x, s.y1, meta, s.biome, pal);
      return;
    }
    return;
  }
  if (s.biome === "gates" && s.y1 > 620 && s.y2 - s.y1 < 28) return;
  const meta = pillarMetas.get(s);
  const botY = meta ? meta.botY : s.y2;
  if (meta?.shortOverSpikes) {
    // Crisp forged iron trestle stilts over spike beds instead of a squashed classical column.
    if (meta.plat && meta.plat.w >= 110) {
      const span = Math.min(34, meta.plat.w * 0.24);
      drawFloorStanchion(c, s.x - span, s.y1 - 4, botY, pal);
      drawFloorStanchion(c, s.x + span, s.y1 - 4, botY, pal);
    } else {
      drawFloorStanchion(c, s.x, s.y1 - 4, botY, pal);
    }
    return;
  }
  const slender = meta && meta.maxW < 42;
  if (!slender && pier(c, s.biome, s.x, s.y1, botY, meta?.maxW)) return;
  // Slender fluted masonry/iron pier when tight between neighboring ledges, or fallback before textures load.
  const h = botY - s.y1;
  const iron = MATERIAL[s.biome] === "iron";
  const w = slender ? Math.max(16, meta!.maxW) : iron ? 16 : 30;
  const ink = inkOf(s.biome);
  c.save();
  c.fillStyle = ink;
  c.fillRect(s.x - w / 2 - 2, s.y1, w + 4, h);
  c.fillStyle = th.stone;
  c.fillRect(s.x - w / 2, s.y1, w, h);
  c.fillStyle = th.mid;
  c.fillRect(s.x - w / 2, s.y1, Math.max(2.5, w * 0.2), h);
  c.fillStyle = th.deep;
  c.fillRect(s.x + w * 0.14, s.y1, w * 0.36, h);
  if (iron) {
    c.strokeStyle = th.mid;
    c.lineWidth = 1.8;
    c.beginPath();
    for (let d = 0; d < h - 24; d += 24) {
      c.moveTo(s.x - w / 2, s.y1 + d);
      c.lineTo(s.x + w / 2, s.y1 + d + 24);
    }
    c.stroke();
  } else {
    for (let d = 22; d < h - 12; d += 26 + hash(d, s.x) * 12) {
      c.fillStyle = ink;
      c.fillRect(s.x - w / 2, s.y1 + d, w, 1.8);
    }
  }
  // Carved top capital tucked under the deck lip.
  const cw = w + 14;
  c.fillStyle = ink;
  c.fillRect(s.x - cw / 2 - 2, s.y1 - 2, cw + 4, 13);
  c.fillStyle = th.stone;
  c.fillRect(s.x - cw / 2, s.y1, cw, 9);
  c.fillStyle = th.mid;
  c.fillRect(s.x - cw / 2, s.y1, cw * 0.65, 3);
  // Grounded stepped base plinth, or jagged broken end if ungrounded.
  if (!meta || meta.grounded) {
    const bw = w + 16;
    c.fillStyle = ink;
    c.fillRect(s.x - bw / 2 - 2, botY - 12, bw + 4, 14);
    c.fillStyle = th.stone;
    c.fillRect(s.x - bw / 2, botY - 10, bw, 10);
    c.fillStyle = th.mid;
    c.fillRect(s.x - bw / 2, botY - 10, bw * 0.65, 3);
  } else {
    c.fillStyle = th.stone;
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(s.x - w / 2, botY - 2);
    c.lineTo(s.x - w * 0.2, botY + 12);
    c.lineTo(s.x + w * 0.15, botY + 5);
    c.lineTo(s.x + w / 2, botY + 10);
    c.lineTo(s.x + w / 2, botY - 2);
    c.closePath();
    c.fill();
    c.stroke();
  }
  c.restore();
}

