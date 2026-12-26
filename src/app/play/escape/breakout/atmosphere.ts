import type { Pen } from "../cel";
import { pool } from "../prisonArt";
import { BIOME_THEME } from "./architecture";
import { hash } from "./rock";
import { world, type Biome, type Zone } from "./world";

// Depth comes from value, not detail. Each layer sits closer to the fog color
// the farther back it is, and only the front one is ever close to black.
const canvases = new Map<string, HTMLCanvasElement>();
export function bake(key: string, w: number, h: number, paint: (c: Pen) => void) {
  let image = canvases.get(key);
  if (!image) {
    image = document.createElement("canvas");
    image.width = w;
    image.height = h;
    paint(image.getContext("2d")!);
    canvases.set(key, image);
  }
  return image;
}

/** Every floor pans its own painting from edge to edge of that floor. */
const extents = new Map<number, { x1: number; y1: number; x2: number; y2: number }>();
for (const z of world.zones) {
  const e = extents.get(z.floor);
  if (!e) extents.set(z.floor, { x1: z.x, y1: z.y, x2: z.x + z.w, y2: z.y + z.h });
  else {
    e.x1 = Math.min(e.x1, z.x);
    e.y1 = Math.min(e.y1, z.y);
    e.x2 = Math.max(e.x2, z.x + z.w);
    e.y2 = Math.max(e.y2, z.y + z.h);
  }
}

const TW = 1500;
const TH = 1000;
/** Built at a third of the size: scaling it back up is the depth-of-field blur. */
function silhouettes(biome: Biome, near: boolean) {
  return bake(biome + near, TW / 3, TH / 3, (c) => {
    c.scale(1 / 3, 1 / 3);
    const th = BIOME_THEME[biome];
    c.fillStyle = c.strokeStyle = near ? th.deep : th.stone;
    const built = biome !== "crimson" && biome !== "beast" && biome !== "freezing" && biome !== "blazing";
    const count = near ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.25 + hash(i, near ? 3 : 8) * 0.4) * TW) / count;
      const half = (near ? 52 : 30) + hash(i, 5) * 22;
      if (built) {
        c.fillRect(x - half, 0, half * 2, TH);
        for (const y of [140, 640]) {
          c.fillRect(x - half - 16, y, half * 2 + 32, 26);
          c.fillRect(x - half - 8, y + 26, half * 2 + 16, 14);
        }
        // An arch springs from each pier. It wraps across the tile edge.
        for (const ox of [0, -TW]) {
          const span = TW / count;
          c.lineWidth = near ? 30 : 20;
          c.beginPath();
          c.moveTo(x + ox, 420);
          c.quadraticCurveTo(x + ox + span * 0.08, 200, x + ox + span / 2, 170);
          c.quadraticCurveTo(x + ox + span * 0.92, 200, x + ox + span, 420);
          c.stroke();
        }
      } else {
        // Eroded columns, pinched in the middle and flared at both ends
        c.beginPath();
        for (let side = 0; side < 2; side++)
          for (let s = 0; s <= 20; s++) {
            const y = (side ? 20 - s : s) * (TH / 20);
            const pinch = 0.62 + 0.5 * Math.cos((y / TH) * Math.PI * 2);
            const rough = hash(i * 40 + ((side ? 20 - s : s) % 20), 13 + side) * 26;
            const px = x + (side ? 1 : -1) * (half * (1 + pinch) + rough);
            s || side ? c.lineTo(px, y) : c.moveTo(px, y);
          }
        c.fill();
      }
    }
  });
}

let floor = -1;
let before: Zone | null = null;
let current: Zone | null = null;
let fade = 1;

// The painting holds about half a pixel per world unit, so the layers are mixed
// in a buffer no finer than that and stretched once. Six full-size fills become one.
const FINE = 0.6;
let mix: HTMLCanvasElement | null = null;

export function drawBackdrop(
  screen: Pen, zone: Zone, painting: HTMLImageElement, camX: number, camY: number, w: number, h: number, elapsed: number, cut: boolean,
) {
  if (zone.floor !== floor || !current || current.scene !== zone.scene) {
    before = cut ? null : current;
    fade = before ? 0 : 1;
    floor = zone.floor;
  }
  current = zone;
  fade = Math.min(1, fade + elapsed * 1.6);

  mix ??= document.createElement("canvas");
  const mw = Math.ceil(w * FINE);
  const mh = Math.ceil(h * FINE);
  if (mix.width !== mw || mix.height !== mh) {
    mix.width = mw;
    mix.height = mh;
  }
  const c: Pen = mix.getContext("2d", { alpha: false })!;
  c.setTransform(FINE, 0, 0, FINE, 0, 0);

  const paint = (z: Zone, alpha: number) => {
    const th = BIOME_THEME[z.biome];
    c.globalAlpha = alpha;
    c.fillStyle = th.bg;
    c.fillRect(0, 0, w, h);
    if (painting.naturalWidth) {
      const e = extents.get(z.floor)!;
      const pw = Math.max(w * 1.42, h * 2.4);
      const ph = pw * 0.5;
      const u = Math.max(0, Math.min(1, (camX - e.x1 + 80) / Math.max(1, e.x2 - e.x1 - w + 160)));
      const v = Math.max(0, Math.min(1, (camY - e.y1 + 80) / Math.max(1, e.y2 - e.y1 - h + 160)));
      c.globalAlpha = alpha * (z.openSky ? 0.96 : 0.62);
      c.drawImage(painting, (z.scene % 2) * 627 + 3, Math.floor(z.scene / 2) * 313.5 + 3, 621, 307,
        -(pw - w) * u, -(ph - h) * v, pw, ph);
    }
    if (z.openSky) return;
    for (const near of [false, true]) {
      const depth = near ? 0.55 : 0.3;
      const image = silhouettes(z.biome, near);
      const ox = -(((camX * depth) % TW) + TW) % TW;
      const oy = -(((camY * depth) % TH) + TH) % TH;
      c.globalAlpha = alpha * (near ? 0.5 : 0.42);
      for (let x = ox; x < w; x += TW) for (let y = oy; y < h; y += TH) c.drawImage(image, x, y, TW, TH);
      // Fog pools between the layers and lifts the lower half of the frame
      c.globalAlpha = alpha;
      const fog = c.createLinearGradient(0, 0, 0, h);
      fog.addColorStop(0, "#05040a66");
      fog.addColorStop(0.45, th.haze + (near ? "10" : "38"));
      fog.addColorStop(1, th.haze + (near ? "52" : "60"));
      c.fillStyle = fog;
      c.fillRect(0, 0, w, h);
    }
  };
  if (before && fade < 1) paint(before, 1);
  paint(zone, before ? fade : 1);
  c.globalAlpha = 1;
  screen.drawImage(mix, 0, 0, w, h);
}

/** A soft pocket of light keeps the hero readable against any room. */
/**
 * The air between the scenery and the people. Behind a figure the room has to be lighter than his outline,
 * or the line that ties him to the floor vanishes and he looks pasted on.
 */
export function drawAir(c: Pen, camX: number, camY: number, w: number, h: number, biome: Biome) {
  const air = bake("air" + biome, 160, 90, (v) => {
    const { mid, haze } = BIOME_THEME[biome];
    v.scale(1, 90 / 160);
    const g = v.createRadialGradient(80, 92, 6, 80, 84, 96);
    g.addColorStop(0, mid + "9c");
    g.addColorStop(0.5, mid + "66");
    g.addColorStop(1, haze + "30");
    v.fillStyle = g;
    v.fillRect(0, 0, 160, 160);
  });
  c.drawImage(air, camX - 60, camY - 60, w + 120, h + 120);
}

export function drawHeroLight(c: Pen, x: number, y: number, biome: Biome) {
  c.save();
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = 0.5;
  pool(c, x, y - 34, 250, 210, BIOME_THEME[biome].haze + "a0");
  c.restore();
}

export function drawVignette(c: Pen, zone: Zone, w: number, h: number) {
  const shade = bake("vignette", 240, 136, (v) => {
    v.scale(1, 136 / 240);
    const g = v.createRadialGradient(120, 116, 58, 120, 120, 152);
    g.addColorStop(0, "rgba(3,2,8,0)");
    g.addColorStop(0.55, "rgba(3,2,8,.16)");
    g.addColorStop(1, "rgba(3,2,8,.72)");
    v.fillStyle = g;
    v.fillRect(0, 0, 240, 240);
  });
  c.save();
  c.globalAlpha = zone.openSky ? 0.45 : 1;
  c.drawImage(shade, 0, 0, w, h);
  c.restore();
}

/** A four-point glint: the one shape that always means “about to strike”. */
export function drawGlint(c: Pen, x: number, y: number, size: number, color: string) {
  pool(c, x, y, size * 2, size * 2, color + "88");
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 ? size * 0.2 : size;
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
  c.fillStyle = "#fff6df";
  c.fill();
}
