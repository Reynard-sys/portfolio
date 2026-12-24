import { makeOffscreenCanvas, sprite, pool, ramp, type PrisonArt } from "./prisonArt";
import type { Ledge, Wall } from "./levels";

type Pen = CanvasRenderingContext2D;
type Tone = { stoneA: string; stoneB: string; trim: string; accent: string; mote: string };
const ink = "#050716";
const brass = "#e3b674";

// Each quarter of the atlas is one continuous material. Tile in world space,
// never from the screen edge, so joints don't crawl when the camera moves.
const coping = 0,
  blocks = 2,
  iron = 3;
function band(
  c: Pen,
  art: HTMLImageElement | undefined,
  row: number,
  width: number,
  height: number,
  size: number,
  left = 0,
  right = width,
) {
  if (!art?.naturalWidth) return;
  const count = Math.max(1, Math.round(width / size));
  const stride = width / count;
  const sh = art.naturalHeight / 4;
  for (let i = Math.max(0, Math.floor(left / stride)); i < count && i * stride < right; i++) {
    const x = Math.round(i * stride);
    // Crop short stair risers instead of squeezing a whole wall into 24px.
    const sw = Math.round(art.naturalWidth * Math.min(1, stride / size));
    c.drawImage(art, 0, sh * row + 2, sw, sh - 4, x, 0, Math.round((i + 1) * stride) - x, height);
  }
}

function trim(c: Pen, w: number, h: number, color: string) {
  c.fillStyle = ink;
  c.fillRect(-2, -1, w + 4, h + 2);
  c.fillStyle = color;
  c.fillRect(-1, 0, w + 2, 2);
  c.fillStyle = "#414a60";
  c.fillRect(0, 2, w, h - 3);
  c.fillStyle = "#141b2c";
  c.fillRect(0, h - 3, w, 2);
  c.fillStyle = brass;
  for (const x of [4, w - 6]) c.fillRect(x, 3, 2, 2);
}

const footStops = [
  [0, "#01071300"],
  [1, "#010713da"],
] as const;

export function drawPier(
  c: Pen,
  wall: Wall,
  theme: Tone,
  art: HTMLImageElement | undefined,
  top: number,
  bottom: number,
) {
  const { x, y, w, h } = wall;
  const visTop = Math.max(0, top - y);
  const visBot = Math.min(h, bottom - y);
  if (visBot <= visTop) return;

  c.save();
  c.translate(x, y);
  c.fillStyle = ink;
  c.fillRect(-2, visTop, w + 4, visBot - visTop);
  c.fillStyle = theme.stoneB;
  c.fillRect(0, visTop, w, visBot - visTop);
  c.save();
  c.translate(w, 0);
  c.rotate(Math.PI / 2);
  band(c, art, w > 30 ? coping : iron, h, w, w > 30 ? 145 : 100, visTop, visBot);
  c.restore();

  const shadow = ramp("x", [
    [0, theme.accent + "47"],
    [0.16, theme.stoneA + "55"],
    [0.68, ink + "aa"],
    [1, theme.accent + "40"],
  ]);
  if (shadow) c.drawImage(shadow, 0, visTop, w, visBot - visTop);

  for (let i = 0; i < h - 9; i += 108) {
    if (y + i < top - 12 || y + i > bottom) continue;
    c.save();
    c.translate(0, i);
    trim(c, w, 8, i ? theme.trim : theme.mote);
    c.restore();
  }
  // On each safe face, wide paired chisel marks point up the shaft (batched!).
  for (const side of ["left", "right"] as const) {
    c.save();
    if (side === "right") {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    c.fillStyle = theme.accent + "85";
    const barTop = Math.max(6, visTop);
    const barBot = Math.min(h - 4, visBot);
    if (barBot > barTop) c.fillRect(0, barTop, 1.6, barBot - barTop);
    c.fillStyle = theme.mote;
    c.beginPath();
    for (let i = 24; i < h - 12; i += 36) {
      if (y + i < top || y + i > bottom) continue;
      if (
        wall.spikeZones?.some((z) => (z.side === side || z.side === "both") && y + i >= z.y0 - 8 && y + i <= z.y1 + 8)
      )
        continue;
      c.moveTo(0, i - 5);
      c.lineTo(6, i + 1);
      c.lineTo(6, i + 4);
      c.lineTo(0, i);
      c.closePath();
    }
    c.fill();
    c.restore();
  }
  if (visBot >= h - 60) {
    const foot = ramp("y", footStops);
    if (foot) c.drawImage(foot, 0, Math.max(0, h - 60), w, Math.min(60, h));
    c.translate(0, h - 8);
    trim(c, w, 8, theme.trim);
  }
  c.restore();
}

// The artwork follows the collision slices. Where two slices touch, bury
// the shared edge and expose only the height of the riser above the join.
export function exposedSide(l: Ledge, ledges: Ledge[], right: boolean) {
  let depth = l.h ?? 26;
  if (l.moveAxis || l.crumble) return depth;
  for (const n of ledges) {
    if (n.oneWay || n.moveAxis || n.crumble || n.ice !== undefined || n.broken) continue;
    if (right ? n.x !== l.x + l.w : n.x + n.w !== l.x) continue;
    if (n.y + (n.h ?? 26) <= l.y) continue;
    depth = Math.min(depth, Math.max(0, n.y - l.y));
  }
  return depth;
}

// Memoize static ledge seam geometry so drawDeck never re-scans all 150+ ledges 60x/s.
const exposedCache = new WeakMap<Ledge, [number, number]>();
function getExposedPair(l: Ledge, ledges: Ledge[]): [number, number] {
  if (l.moveAxis || l.crumble || l.ice !== undefined) {
    return [exposedSide(l, ledges, false), exposedSide(l, ledges, true)];
  }
  let cached = exposedCache.get(l);
  if (!cached) {
    cached = [exposedSide(l, ledges, false), exposedSide(l, ledges, true)];
    exposedCache.set(l, cached);
  }
  return cached;
}

function variation(x: number, y: number) {
  let hash = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return (hash ^ (hash >>> 16)) >>> 0;
}

// Full blocks, weathered nosings, iron straps and recessed drains.
const cuts = [
  [1, 2, 218, 241],
  [225, 2, 211, 238],
  [441, 2, 201, 242],
  [648, 2, 205, 233],
  [858, 2, 193, 241],
  [1, 314, 232, 250],
  [242, 314, 185, 250],
  [433, 314, 184, 250],
  [623, 314, 232, 250],
  [860, 314, 280, 250],
];

const deepFadeStops = [
  [0, "#12243910"],
  [0.24, "#08203338"],
  [1, "#061223e8"],
] as const;

const patinaStops = [
  [0, "#99dfff4a"],
  [0.23, "#142b3d00"],
  [1, "#04102099"],
] as const;

export type Bounce = { x: number; y: number; radius: number };

// Bake static stone ledges in bounded horizontal chunks (<=512px wide) so each
// frame executes plain drawImage blits with zero polygon c.clip() or per-block
// save/translate/scale/restore loops.
const CHUNK_W = 512;
const CHUNK_MAX_H = 440;
const DECK_CACHE_MAX = 48;
const deckChunkCache = new Map<string, HTMLCanvasElement>();
let deckCacheStoneRef: HTMLImageElement | null = null;
let deckCachePropsRef: HTMLImageElement | null = null;

function renderDeckRegion(
  c: Pen,
  l: Ledge,
  a: number,
  b: number,
  art: PrisonArt,
  left: number,
  right: number,
  top: number,
  bottom: number,
  strain: number,
) {
  const { w, h = 26 } = l;
  const stone = art.masonry;
  const deep = h >= 100;
  const bevel = Math.min(w / 5, deep ? 6 : 5);
  const face = Math.min(h, w < 40 ? 13 : 47);

  c.save();
  c.beginPath();
  c.moveTo(a ? bevel : -0.6, 0);
  c.lineTo(b ? w - bevel : w + 0.6, 0);
  c.lineTo(w + 0.6, b ? 5 : 0);
  c.lineTo(w + 0.6, h - (b === h ? 9 : 0));
  c.lineTo(w - (b === h ? 10 : 0), h);
  for (let x = w - 14; x > 10; x -= 13) c.lineTo(x, h - (variation(x, l.y) % 5));
  c.lineTo(a === h ? 9 : 0, h);
  c.lineTo(-0.6, h - (a === h ? 10 : 0));
  c.lineTo(-0.6, a ? 5 : 0);
  c.closePath();
  c.clip();
  c.fillStyle = stone.naturalWidth ? "#0d1823" : "#45586a";
  c.fillRect(-1, 0, w + 2, h);
  if (stone.naturalWidth && deep) {
    // Continuous staggered courses, even across the ten narrow dock steps.
    const tw = 498,
      th = 124;
    for (let y = Math.floor((l.y + Math.max(0, top)) / th) * th - l.y; y < Math.min(bottom, h); y += th) {
      for (let x = Math.floor((l.x + left) / tw) * tw - l.x; x < right; x += tw) {
        c.drawImage(stone, 1, 940, 1251, 312, x - 1, y, tw + 2, th + 1);
      }
    }
    if (w >= 180 && h > 120 && top < 245) {
      const count = Math.max(1, Math.round(w / 261));
      const height = Math.min(h - face, (w / count) * 0.63, 190);
      for (let i = 0; i < count; i++) {
        const x = (i * w) / count;
        if (x > right || x + w / count < left) continue;
        c.drawImage(stone, (i % 2) * 626 + 1, 571, 625, 365, x - 1, face - 4, w / count + 2, height);
      }
    }
    const fade = ramp("y", deepFadeStops);
    const falloff = Math.min(h, 335);
    if (fade) c.drawImage(fade, -1, 0, w + 2, falloff);
    if (h > falloff) {
      c.fillStyle = "#061223e8";
      c.fillRect(-1, falloff, w + 2, h - falloff);
    }
  }
  if (stone.naturalWidth && top < face + 40) {
    let last = -1;
    for (let x = 0; x < w; ) {
      const seed = variation(l.x + x, l.y);
      let width = 58 + (seed % 52);
      if (w - x < width + 39) width = w - x;
      let index = w < 40 ? seed % 3 : (seed >>> 8) % cuts.length;
      if (index === last || (index === 8 && width < 70)) index = (index + 3) % cuts.length;
      last = index;
      if (x + width >= left && x <= right) {
        const [sx, sy, sw, sh] = cuts[index];
        c.save();
        c.translate(x, 0);
        if (seed & 128) {
          c.translate(width, 0);
          c.scale(-1, 1);
        }
        c.drawImage(stone, sx, sy, sw, sh, -0.7, 0, width + 1.4, face);
        c.restore();
        if (deep && width > 40) pool(c, x + width * 0.63, face, width * 0.45, 34 + (seed % 63), "#09162080");
      }
      x += width;
    }
    const patina = ramp("y", patinaStops);
    if (patina) c.drawImage(patina, -1, 0, w + 2, face);
  }
  for (const side of [-1, 1]) {
    const depth = side === 1 ? b : a;
    const x = side === 1 ? w : 0;
    if (x < left - 60 || x > right + 60) continue;
    if (!depth) {
      pool(c, x, 0, Math.min(w * 0.4, 31), 54, "#050a14dc");
      continue;
    }
    if (depth > 24 && w > 42) {
      c.save();
      c.translate(x, 0);
      c.scale(side, 1);
      if (depth > 80) sprite(c, art, "column", -34, 8, 46, Math.min(196, depth - 8));
      sprite(c, art, "cap", -15, -1, 16, Math.min(29, depth));
      c.restore();
    }
    if (depth < h) pool(c, x, depth, Math.min(w * 0.4, 43), Math.min(depth, 44), "#06101bd9");
  }
  if (l.crumble) {
    for (let x = 20; x < w; x += 39) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x - 7, 10);
      c.lineTo(x + 1, 13);
      c.lineTo(x - 6, h);
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.stroke();
      c.strokeStyle = strain ? "#ff7548" : "#f4bb79";
      c.lineWidth = 1.3 + strain;
      c.stroke();
    }
  }
  if (l.moveAxis) sprite(c, art, "sluice", -1, 0, w + 2, h);
  c.restore();
}

function getBakedDeckChunk(
  l: Ledge,
  a: number,
  b: number,
  art: PrisonArt,
  chunkIdx: number,
  chunkX: number,
  chunkW: number,
  chunkH: number,
): HTMLCanvasElement | null {
  if (deckCacheStoneRef !== art.masonry || deckCachePropsRef !== art.props) {
    deckChunkCache.clear();
    deckCacheStoneRef = art.masonry;
    deckCachePropsRef = art.props;
  }
  const key = `${l.x}:${l.y}:${l.w}:${l.h ?? 26}:${a}:${b}:${chunkIdx}`;
  const hit = deckChunkCache.get(key);
  if (hit) {
    deckChunkCache.delete(key);
    deckChunkCache.set(key, hit);
    return hit;
  }
  const el = makeOffscreenCanvas(chunkW + 2, chunkH);
  const g = el?.getContext("2d");
  if (!el || !g) return null;
  g.translate(-chunkX + 1, 0);
  renderDeckRegion(g, l, a, b, art, chunkX - 8, chunkX + chunkW + 8, 0, chunkH, 0);
  if (deckChunkCache.size >= DECK_CACHE_MAX) {
    const oldest = deckChunkCache.keys().next().value;
    if (oldest !== undefined) deckChunkCache.delete(oldest);
  }
  deckChunkCache.set(key, el);
  return el;
}

export function drawDeck(
  c: Pen,
  l: Ledge,
  ledges: Ledge[],
  art: PrisonArt,
  lights: Bounce[],
  left: number,
  right: number,
  top: number,
  bottom: number,
  strain: number,
) {
  const { w, h = 26 } = l;
  if (l.oneWay) {
    const count = Math.ceil(w / 166);
    for (let i = 0; i < count; i++) {
      const x = (w * i) / count;
      if (x > right || x + w / count < left) continue;
      if (!sprite(c, art, "grate", x - 2, -1, w / count + 4, Math.min(34, h + 8))) {
        c.fillStyle = "#8c938f";
        c.fillRect(x, 0, w / count, 8);
      }
    }
    return;
  }

  const [a, b] = getExposedPair(l, ledges);
  const canCache =
    !l.moveAxis &&
    !l.crumble &&
    l.ice === undefined &&
    !l.broken &&
    art.masonry.naturalWidth > 0 &&
    art.props.naturalWidth > 0;

  if (canCache) {
    const bakeH = Math.min(h, CHUNK_MAX_H);
    const startChunk = Math.max(0, Math.floor(left / CHUNK_W));
    const endChunk = Math.min(Math.ceil(w / CHUNK_W) - 1, Math.floor(right / CHUNK_W));
    if (top < bakeH) {
      for (let ci = startChunk; ci <= endChunk; ci++) {
        const cx = ci * CHUNK_W;
        const cw = Math.min(CHUNK_W, w - cx);
        const chunk = getBakedDeckChunk(l, a, b, art, ci, cx, cw, bakeH);
        if (chunk) {
          c.drawImage(chunk, cx - 1, 0, cw + 2, bakeH);
        }
      }
    }
    // Deep foundations below CHUNK_MAX_H are dark occluded masonry.
    if (h > bakeH && bottom > bakeH) {
      const visL = Math.max(0, Math.floor(left));
      const visR = Math.min(w, Math.ceil(right));
      const visT = Math.max(bakeH, Math.floor(top));
      const visB = Math.min(h, Math.ceil(bottom));
      if (visR > visL && visB > visT) {
        c.fillStyle = "#061223";
        c.fillRect(visL - 0.6, visT, visR - visL + 1.2, visB - visT);
      }
    }
  } else {
    renderDeckRegion(c, l, a, b, art, left, right, top, bottom, strain);
  }

  // Dynamic lamp bounce overlay (only clipped to simple AABB if a light actually hits!)
  if (lights.length) {
    let clipped = false;
    for (const lamp of lights) {
      const x = lamp.x - l.x,
        y = lamp.y - l.y,
        r = lamp.radius;
      if (x < -r || x > w + r || y < -r || y > h + r) continue;
      if (!clipped) {
        c.save();
        c.beginPath();
        c.rect(0, 0, w, h);
        c.clip();
        c.globalCompositeOperation = "lighter";
        clipped = true;
      }
      pool(c, x, y, r, r, "#ff9c424f");
    }
    if (clipped) c.restore();
  }

  const deep = h >= 100;
  if (w > 58 && !l.crumble && !l.moveAxis && bottom > h - 16) {
    const size = Math.min(w * 0.47, deep ? 72 : 43);
    for (const side of [-1, 1]) {
      if ((side === 1 ? b : a) !== h) continue;
      c.save();
      c.translate(side === 1 ? w : 0, h - size * 0.36);
      c.scale(side, 1);
      sprite(c, art, "corbel", -size, 0, size, size * 0.74);
      c.restore();
    }
  }
}

const supportPierCache = new WeakMap<Ledge, Wall | null>();
const supportCeilCache = new WeakMap<Ledge, number>();

export function getSupportCeiling(l: Ledge, ledges: Ledge[]): number {
  let cached = supportCeilCache.get(l);
  if (cached !== undefined) return cached;
  let above = -10;
  for (const other of ledges) {
    const underside = other.y + (other.h ?? 26);
    if (other.moveAxis || other.crumble || other.ice !== undefined || underside >= l.y) continue;
    if (other.x < l.x + l.w && other.x + other.w > l.x && underside - 2 > above) {
      above = underside - 2;
    }
  }
  supportCeilCache.set(l, above);
  return above;
}

// Cantilever brackets carry shelves attached to a wall. Free platforms hang
// from the vault, with the supports behind the player and the solid rim.
export function drawSupports(c: Pen, ledge: Ledge, walls: Wall[], ceiling: number, assets: PrisonArt) {
  if (ledge.foundation || ledge.ice !== undefined || ledge.crumble || ledge.moveAxis) return;
  const { x, y, w, h = 26 } = ledge;
  let pier = supportPierCache.get(ledge);
  if (pier === undefined) {
    pier =
      walls.find(
        (a) => a.y <= y && a.y + a.h > y + h && (a.x + a.w === x || a.x === x + w || a.x === x || a.x + a.w === x + w),
      ) ?? null;
    supportPierCache.set(ledge, pier);
  }
  c.save();
  if (pier) {
    const left = pier.x <= x;
    c.translate(left ? pier.x + pier.w : pier.x, y + h);
    c.scale(left ? 1 : -1, 1);
    sprite(c, assets, "corbel", 0, -8, 73, 59);
  } else {
    const width = ledge.oneWay ? 7 : 10;
    c.globalAlpha = ledge.oneWay ? 0.52 : 0.75;
    for (const sx of [x + 13, x + w - 13]) {
      for (let sy = y; sy > ceiling; sy -= width * 3) {
        const length = Math.min(width * 3, sy - ceiling);
        sprite(c, assets, "chain", sx - width / 2, sy - length, width, length + 2);
      }
    }
  }
  c.restore();
}

export function drawRubble(c: Pen, l: Ledge, reduce: boolean, art?: HTMLImageElement) {
  const wait = l.respawnTimer ?? 0;
  const age = Math.max(0, 2.4 - wait);
  c.save();
  c.translate(l.x, l.y);
  c.fillStyle = "#ffcc88";
  c.globalAlpha = 0.25 + 0.65 * Math.max(0, 1 - wait / 0.45);
  for (let x = 0; x < l.w - 5; x += 12) c.fillRect(x, 0, 6, 2);
  if (!reduce && age < 0.48) {
    for (let i = 0; i < 6; i++) {
      const t = Math.max(0, age - (i % 3) * 0.025);
      c.save();
      c.globalAlpha = Math.max(0, 1 - t * 2.5);
      c.translate(((i + 0.5) * l.w) / 6 + (i - 2.5) * t * 21, 10 + t * t * 960 - (i % 3) * 45 * t);
      c.rotate((i % 2 ? -1 : 1) * t * (3 + i));
      c.translate(-l.w / 12, -9);
      c.fillStyle = "#32344b";
      c.fillRect(0, 0, l.w / 6 - 1, 19);
      band(c, art, blocks, l.w / 6 - 1, 19, 36);
      c.restore();
    }
  }
  c.restore();
}
