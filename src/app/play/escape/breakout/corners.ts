import { loaded, type Pen } from "../cel";
import { BIOME_THEME } from "./architecture";
import { hash } from "./rock";
import { world, type Biome } from "./world";

// What the lens looks past: dark things growing out of the corners of a room, closer to us than he is.
// Only where nothing is ever played, so they never hide a blade, a ledge or a find.
const TILE = 40, COLS = 260, CW = 256, CH = 328;
/** Which drawing suits which floor: from the ceiling, then on the ground. */
const suits: Partial<Record<Biome, [number[], number[]]>> = {
  crimson: [[0], [1]], beast: [[2], [2]], freezing: [[3], [3]], blazing: [[4], [4]], mirror: [[4], [4]],
  newkama: [[5], [5]], starvation: [[7], [7]], eternal: [[1, 6], [1, 6]], alert: [[4, 6], [6]], gates: [[6, 1], [6]],
};
type Corner = { x: number; y: number; w: number; h: number; right: boolean; low: boolean; piece: number; biome: Biome };

let sheet: HTMLImageElement | undefined;
export function loadCorners() {
  if (sheet) return;
  sheet = new Image();
  sheet.decoding = "async";
  sheet.src = "/arcade/escape/terrain/corners.webp";
}

const rock = (c: number, r: number) => c < 0 || r < 0 || c >= COLS || world.grid.solid[r * COLS + c] !== 0;

export function findCorners() {
  const out: Corner[] = [];
  const busy = [
    ...world.platforms.map((p) => ({ x: p.x - (p.motionX?.range ?? 0), y: p.y, w: p.w + 2 * (p.motionX?.range ?? 0), h: 28 })),
    ...world.hazards.map((q) => {
      const x = Math.min(q.x, q.x2 ?? q.x), y = Math.min(q.y, q.y2 ?? q.y);
      return { x: x - 24, y: y - 24, w: Math.max(q.w ?? 0, Math.abs((q.x2 ?? q.x) - q.x)) + 48, h: Math.max(q.h ?? 0, Math.abs((q.y2 ?? q.y) - q.y)) + 48 };
    }),
    ...world.items.map((i) => ({ x: i.x - 70, y: i.y - 110, w: 140, h: 120 })),
    ...world.signs.map((s) => ({ x: s.x - 70, y: s.y - 60, w: 140, h: 140 })),
    ...world.checks.map((k) => ({ x: k.x, y: k.y - 90, w: k.w, h: 90 })),
    ...world.solids.filter((s) => !s.bedrock).map((s) => ({ x: s.x - 60, y: s.y - 40, w: s.w + 120, h: s.h + 80 })),
    ...world.arenas.flatMap((a) => a.doors.map((d) => ({ x: d.x - 60, y: d.y - 40, w: 160, h: d.h + 80 }))),
  ];
  for (const z of world.zones) {
    const suit = suits[z.biome];
    if (!suit || z.openSky) continue;
    for (let r = Math.floor(z.y / TILE); r < (z.y + z.h) / TILE; r++)
      for (let c = Math.floor(z.x / TILE); c < (z.x + z.w) / TILE; c++) {
        if (rock(c, r)) continue;
        for (const right of [false, true]) for (const low of [false, true]) {
          const dx = right ? -1 : 1, dy = low ? -1 : 1, long = 5, tall = low ? 3 : 5;
          if (!rock(c - dx, r) || !rock(c, r - dy)) continue;
          // A real corner: wall and ceiling both run on, and the room in front is open
          let ok = true;
          for (let k = 0; ok && k < long; k++) ok = rock(c + k * dx, r - dy) && !rock(c + k * dx, r + 3 * dy);
          for (let k = 0; ok && k < tall; k++) ok = rock(c - dx, r + k * dy) && !rock(c + 3 * dx, r + k * dy);
          if (!ok) continue;
          const size = (low ? 0.56 : 0.86) * (0.9 + hash(c, r) * 0.22), w = CW * size, h = CH * size;
          const x = (right ? c + 1 : c) * TILE, y = (low ? r + 1 : r) * TILE, x0 = right ? x - w : x, y0 = low ? y - h * 0.8 : y, hh = low ? h * 0.8 : h;
          if (busy.some((b) => b.x < x0 + w && b.x + b.w > x0 && b.y < y0 + hh && b.y + b.h > y0)) continue;
          const kinds = suit[low ? 1 : 0];
          out.push({ x, y, w, h, right, low, biome: z.biome, piece: kinds[Math.floor(hash(r, c) * kinds.length) % kinds.length] + (low ? 8 : 0) });
        }
      }
  }
  // Zones overlap at their edges
  return out.filter((a, i) => out.findIndex((b) => b.x === a.x && b.y === a.y && b.right === a.right && b.low === a.low) === i);
}

let corners: Corner[] | undefined;
const tinted = new Map<string, HTMLCanvasElement>();

function piece(k: Corner) {
  const key = k.biome + k.piece, had = tinted.get(key);
  if (had || !loaded(sheet)) return had;
  const el = document.createElement("canvas"), small = document.createElement("canvas");
  el.width = CW;
  el.height = CH;
  small.width = CW * 0.7;
  small.height = CH * 0.7;
  const g = el.getContext("2d")!;
  // Down and up again: a touch out of focus, being so near
  small.getContext("2d")!.drawImage(sheet!, (k.piece % 8) * CW, (k.piece >> 3) * CH, CW, CH, 0, 0, small.width, small.height);
  g.drawImage(small, 0, 0, CW, CH);
  g.globalCompositeOperation = "source-atop";
  g.globalAlpha = 0.5;
  g.fillStyle = BIOME_THEME[k.biome].deep;
  g.fillRect(0, 0, CW, CH);
  tinted.set(key, el);
  return el;
}

/** Drawn over everyone, in world space. (x, y) are his feet. */
export function drawCorners(c: Pen, camX: number, camY: number, w: number, h: number, x: number, y: number) {
  corners ??= findCorners();
  for (const k of corners) {
    const px = k.x - camX, py = k.y - camY;
    if (px < -k.w - 60 || px > w + k.w + 60 || py < -k.h - 60 || py > h + k.h + 60) continue;
    const el = piece(k);
    if (!el) continue;
    // Being nearer it slides a little faster, but only ever into its own rock, so no gap opens behind it
    const sx = (px - w / 2) * 0.09, sy = (py - h / 2) * 0.07;
    const ox = k.right ? Math.max(0, sx) : Math.min(0, sx), oy = k.low ? Math.max(0, sy) : Math.min(0, sy);
    const inX = k.right ? k.x - x : x - k.x, inY = k.low ? k.y - y + 32 : y - 32 - k.y;
    // He is never lost behind one
    const over = Math.max(inX / (k.w * 0.8), inY / (k.h * 0.8));
    c.save();
    c.globalAlpha = inX > -40 && inY > -40 ? Math.min(1, Math.max(0.3, (over - 0.75) * 3)) : 1;
    c.translate(k.x + ox, k.y + oy);
    if (k.right) c.scale(-1, 1);
    c.drawImage(el, 0, k.low ? -k.h : 0, k.w, k.h);
    c.restore();
  }
}
