import { sceneryGeneration, standsRow, vista, warmScenery } from "./scenery";
import type { Pen } from "../cel";
import { BIOME_THEME } from "./architecture";
import { warmLight } from "./light";
import { hash, warmRock } from "./rock";
import { world, type Biome, type Zone } from "./world";

// Depth comes from value, not detail. Each layer sits closer to the fog color
// the farther back it is, and only the front one is ever close to black.
type Baked = { el: HTMLCanvasElement; px: number; used: number };
const canvases = new Map<string, Baked>();
const MAX_CANVASES = 48;
const MAX_CANVAS_PX = 10e6;
let totalPx = 0;
let bakeClock = 0;

export function hasBake(key: string) {
  return canvases.has(key);
}

export function bake(key: string, w: number, h: number, paint: (c: Pen) => void) {
  const hit = canvases.get(key);
  if (hit) {
    hit.used = bakeClock;
    canvases.delete(key);
    canvases.set(key, hit);
    return hit.el;
  }
  const image = document.createElement("canvas");
  image.width = w;
  image.height = h;
  paint(image.getContext("2d")!);
  const px = w * h;
  // Evict least-recently-used entries from earlier frames without zeroing backing canvases
  if (canvases.size >= MAX_CANVASES || totalPx + px > MAX_CANVAS_PX) {
    for (const [oldKey, old] of canvases) {
      if (canvases.size < MAX_CANVASES && totalPx + px <= MAX_CANVAS_PX) break;
      if (old.used === bakeClock) continue;
      totalPx = Math.max(0, totalPx - old.px);
      canvases.delete(oldKey);
    }
  }
  totalPx += px;
  canvases.set(key, { el: image, px, used: bakeClock });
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

const fogStrips = new Map<string, HTMLCanvasElement>();
const MAX_FOG = 24;
function fogStrip(biome: Biome, near: boolean, h: number) {
  const ih = Math.max(1, Math.round(h));
  const key = `${biome}:${near ? 1 : 0}:${ih}`;
  let el = fogStrips.get(key);
  if (el) {
    fogStrips.delete(key);
    fogStrips.set(key, el);
    return el;
  }
  el = document.createElement("canvas");
  el.width = 1;
  el.height = ih;
  const g = el.getContext("2d")!;
  const th = BIOME_THEME[biome];
  const fog = g.createLinearGradient(0, 0, 0, ih);
  fog.addColorStop(0, "#05040a36");
  fog.addColorStop(0.45, th.haze + (near ? "04" : "12"));
  fog.addColorStop(1, th.haze + (near ? "38" : "40"));
  g.fillStyle = fog;
  g.fillRect(0, 0, 1, ih);
  if (fogStrips.size >= MAX_FOG) fogStrips.delete(fogStrips.keys().next().value!);
  fogStrips.set(key, el);
  return el;
}

// Only transitions need an offscreen surface. Compositing an entire room
// at once keeps the outgoing view visible through the incoming fog.
let mix: HTMLCanvasElement | null = null;
// Reuse one opaque surface while the camera rests so arenas and still frames blit in ~0.15 ms.
let backBuf: HTMLCanvasElement | null = null;
let backKey = "";
let backStill = 0;
let prevBuf: HTMLCanvasElement | null = null;
let prevKey = "";
let frameStart = 0;

export function drawBackdrop(
  screen: Pen, zone: Zone, painting: HTMLImageElement, camX: number, camY: number, w: number, h: number, elapsed: number, cut: boolean,
) {
  frameStart = typeof performance !== "undefined" ? performance.now() : 0;
  bakeClock++;
  if (zone.floor !== floor || !current || current.scene !== zone.scene) {
    before = cut ? null : current;
    fade = before ? 0 : 1;
    floor = zone.floor;
    prevKey = "";
  }
  current = zone;
  fade = Math.min(1, fade + elapsed * 1.6);

  const paint = (c: Pen, z: Zone) => {
    c.save();
    const th = BIOME_THEME[z.biome];
    c.globalAlpha = 1;
    const e = extents.get(z.floor)!;
    const u = Math.max(0, Math.min(1, (camX - e.x1 + 80) / Math.max(1, e.x2 - e.x1 - w + 160)));
    const v = Math.max(0, Math.min(1, (camY - e.y1 + 80) / Math.max(1, e.y2 - e.y1 - h + 160)));
    const drewVista = vista(c, z, camX, camY, w, h, u, v);
    if (!drewVista) {
      c.fillStyle = th.bg;
      c.fillRect(0, 0, w, h);
      if (painting.naturalWidth) {
        c.globalAlpha = z.openSky ? 1 : 0.79;
        const pw = Math.max(w * 1.42, h * 2.4);
        c.drawImage(painting, (z.scene % 2) * 627 + 3, Math.floor(z.scene / 2) * 313.5 + 3, 621, 307,
          -(pw - w) * u, -(pw / 2 - h) * v, pw, pw / 2);
      }
    }
    if (z.openSky) {
      c.globalAlpha = 0.22;
      c.drawImage(airPlateSmall(z.biome), -60, -60, w + 120, h + 120);
      c.restore();
      return;
    }
    for (const near of [false, true]) {
      if (!standsRow(c, z.biome, near, near ? th.deep : th.haze, camX, w, h, e.y2 - e.y1, v)) {
      const depth = near ? 0.55 : 0.3;
      const image = silhouettes(z.biome, near);
      const ox = -(((camX * depth) % TW) + TW) % TW;
      const oy = -(((camY * depth) % TH) + TH) % TH;
      c.globalAlpha = near ? 0.22 : 0.12;
      for (let x = ox; x < w; x += TW) for (let y = oy; y < h; y += TH) c.drawImage(image, x, y, TW, TH);
      }
      // Fog pools between the layers and lifts the lower half of the frame
      c.globalAlpha = 1;
      c.drawImage(fogStrip(z.biome, near, h), 0, 0, w, h);
    }
    c.restore();
  };
  // Held copies are as sharp as the screen, so nothing softens when the camera comes to rest
  const sharp = Math.max(1, Math.abs(screen.getTransform().a) || 1);
  const iw = Math.ceil(w * sharp), ih = Math.ceil(h * sharp);
  const into = (buf: HTMLCanvasElement, z: Zone) => {
    const pen = buf.getContext("2d", { alpha: false })!;
    pen.setTransform(iw / w, 0, 0, ih / h, 0, 0);
    paint(pen, z);
  };
  if (!before || fade >= 1) {
    const key = `${zone.id}:${Math.round(camX * 4)}:${Math.round(camY * 4)}:${iw}x${ih}:${sceneryGeneration()}:${painting.naturalWidth > 0 ? 1 : 0}`;
    if (key === backKey) {
      if (backStill === 0) {
        backBuf ??= document.createElement("canvas");
        if (backBuf.width !== iw || backBuf.height !== ih) {
          backBuf.width = iw;
          backBuf.height = ih;
        }
        into(backBuf, zone);
        backStill = 1;
      }
      screen.drawImage(backBuf!, 0, 0, w, h);
      return;
    }
    backKey = key;
    backStill = 0;
    return paint(screen, zone);
  }
  backKey = "";
  backStill = 0;
  // Cache outgoing backdrop during crossfade when camera is steady so transitions don't double-paint every frame
  const pk = `${before.id}:${Math.round(camX * 2)}:${Math.round(camY * 2)}:${iw}x${ih}:${sceneryGeneration()}`;
  if (pk !== prevKey) {
    prevBuf ??= document.createElement("canvas");
    if (prevBuf.width !== iw || prevBuf.height !== ih) {
      prevBuf.width = iw;
      prevBuf.height = ih;
    }
    into(prevBuf, before);
    prevKey = pk;
  }
  screen.drawImage(prevBuf!, 0, 0, w, h);
  mix ??= document.createElement("canvas");
  if (mix.width !== iw || mix.height !== ih) {
    mix.width = iw;
    mix.height = ih;
  }
  into(mix, zone);
  screen.save();
  screen.globalAlpha = fade;
  screen.drawImage(mix, 0, 0, w, h);
  screen.restore();
}

/**
 * The air between the scenery and the people. Behind a figure the room has to be lighter than his outline,
 * or the line that ties him to the floor vanishes and he looks pasted on.
 */
function airPlateSmall(biome: Biome) {
  return bake("air" + biome, 160, 90, (v) => {
    const { mid, haze } = BIOME_THEME[biome];
    v.scale(1, 90 / 160);
    const g = v.createRadialGradient(80, 92, 6, 80, 84, 96);
    g.addColorStop(0, mid + "9c");
    g.addColorStop(0.5, mid + "66");
    g.addColorStop(1, haze + "30");
    v.fillStyle = g;
    v.fillRect(0, 0, 160, 160);
  });
}

const airScreens = new Map<string, HTMLCanvasElement>();
const MAX_AIR_SCREENS = 4;
const AIR_PAD = 16;

function airScreen(biome: Biome, w: number, h: number) {
  const bw = Math.min(1280, Math.round(w) + AIR_PAD * 2);
  const bh = Math.min(760, Math.round(h) + AIR_PAD * 2);
  const key = `${biome}:${bw}x${bh}`;
  let el = airScreens.get(key);
  if (el) {
    airScreens.delete(key);
    airScreens.set(key, el);
    return el;
  }
  el = document.createElement("canvas");
  el.width = bw;
  el.height = bh;
  const v = el.getContext("2d")!;
  const sx = bw / (w + AIR_PAD * 2), sy = bh / (h + AIR_PAD * 2);
  v.globalAlpha = 0.52;
  v.drawImage(airPlateSmall(biome), (-60 + AIR_PAD) * sx, (-60 + AIR_PAD) * sy, (w + 120) * sx, (h + 120) * sy);
  if (airScreens.size >= MAX_AIR_SCREENS) airScreens.delete(airScreens.keys().next().value!);
  airScreens.set(key, el);
  return el;
}

export function warmAtmosphere(biome: Biome, openSky: boolean, w: number, h: number) {
  warmLight(biome, openSky, w, h);
  if (!openSky) {
    fogStrip(biome, false, h);
    fogStrip(biome, true, h);
    airScreen(biome, w, h);
  } else {
    airPlateSmall(biome);
  }
}

function nearestBiomes(zone: Zone, cx: number, cy: number): Biome[] {
  const scored: [Biome, number][] = [];
  for (const z of world.zones) {
    if (z.biome === zone.biome) continue;
    const dx = cx < z.x ? z.x - cx : cx > z.x + z.w ? cx - (z.x + z.w) : 0;
    const dy = cy < z.y ? z.y - cy : cy > z.y + z.h ? cy - (z.y + z.h) : 0;
    const d2 = dx * dx + dy * dy;
    const prev = scored.find((s) => s[0] === z.biome);
    if (!prev) scored.push([z.biome, d2]);
    else if (d2 < prev[1]) prev[1] = d2;
  }
  scored.sort((a, b) => a[1] - b[1]);
  return scored.slice(0, 2).map((s) => s[0]);
}

type WarmState = { zone: Zone; camX: number; camY: number; w: number; h: number; scale: number; hops: number };
let warmState: WarmState | null = null;
let idlePending = false;
let warmTick = 0;

function runWarm(st: WarmState, budgetMs: number, radius: number) {
  const t0 = performance.now();
  const neighbors = nearestBiomes(st.zone, st.camX + st.w * 0.5, st.camY + st.h * 0.5);
  let more = warmRock(st.camX, st.camY, st.w, st.h, st.scale, budgetMs, radius);
  const left1 = budgetMs - (performance.now() - t0);
  if (left1 > 0.4) {
    more = warmScenery(st.zone.biome, neighbors, left1) || more;
  }
  const left2 = budgetMs - (performance.now() - t0);
  if (left2 > 0.4) {
    warmAtmosphere(st.zone.biome, Boolean(st.zone.openSky), st.w, st.h);
    if (neighbors[0]) warmAtmosphere(neighbors[0], neighbors[0] === "dock" || neighbors[0] === "gates", st.w, st.h);
  }
  return more;
}

function scheduleIdleWarm() {
  if (idlePending || typeof window === "undefined" || !warmState || warmState.hops >= 24) return;
  idlePending = true;
  const run = (deadline?: { timeRemaining: () => number }) => {
    idlePending = false;
    const st = warmState;
    if (!st || st.hops >= 24) return;
    st.hops++;
    const avail = deadline ? Math.min(5, Math.max(0, deadline.timeRemaining() - 2)) : 4;
    if (avail < 1) {
      scheduleIdleWarm();
      return;
    }
    const more = runWarm(st, avail, 2);
    if (more && st.hops < 24) scheduleIdleWarm();
  };
  const ric = (window as unknown as { requestIdleCallback?: (cb: (d: { timeRemaining: () => number }) => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (ric) ric(run, { timeout: 60 });
  else window.setTimeout(() => run(), 16);
}

/** Bake nearest rock chunks, cutouts and overlays ahead of the camera — a little on cheap frames, more during veils, and while idle. */
export function warmAhead(zone: Zone, camX: number, camY: number, w: number, h: number, scale: number, veil: number) {
  if (typeof performance === "undefined") return;
  warmTick++;
  const moved =
    !warmState ||
    warmState.zone !== zone ||
    Math.abs(warmState.camX - camX) > 48 ||
    Math.abs(warmState.camY - camY) > 48 ||
    warmState.scale !== scale;
  warmState = { zone, camX, camY, w, h, scale, hops: moved ? 0 : warmState!.hops };
  const elapsed = frameStart ? performance.now() - frameStart : 0;
  let more = false;
  if (veil > 0.05) {
    // Hidden behind a room-transition veil: spend up to 8 ms pre-baking nearest chunks and scenery
    const budget = Math.max(2, Math.min(8, 10 - elapsed));
    more = runWarm(warmState, budget, 2);
  } else if (elapsed < 3 && warmTick % 6 === 0) {
    // Only bake 1 ahead-of-camera chunk periodically inside draw(); let idle slices handle the rest without taxing warm frames
    more = runWarm(warmState, 2, 1);
  } else {
    more = true;
  }
  if (more) scheduleIdleWarm();
}

export function drawAir(c: Pen, camX: number, camY: number, w: number, h: number, biome: Biome) {
  const plate = airScreen(biome, w, h);
  const dw = w + AIR_PAD * 2, dh = h + AIR_PAD * 2;
  const m = c.getTransform();
  // Align directly to screen pixels when unrotated so Skia hits the fast 1:1 blit path (~0.2 ms vs 1.5 ms)
  if (m.b === 0 && m.c === 0) {
    c.save();
    c.setTransform(m.a, 0, 0, m.d, 0, 0);
    if (plate.width === dw && plate.height === dh) c.drawImage(plate, -AIR_PAD, -AIR_PAD);
    else c.drawImage(plate, -AIR_PAD, -AIR_PAD, dw, dh);
    c.restore();
    return;
  }
  const x = camX - AIR_PAD, y = camY - AIR_PAD;
  if (plate.width === dw && plate.height === dh) c.drawImage(plate, x, y);
  else c.drawImage(plate, x, y, dw, dh);
}

export { drawLight } from "./light";

export function drawVignette(c: Pen, zone: Zone, w: number, h: number) {
  const shade = bake("vignette", 240, 136, (v) => {
    v.scale(1, 136 / 240);
    const g = v.createRadialGradient(120, 116, 58, 120, 120, 152);
    g.addColorStop(0, "rgba(3,2,8,0)");
    g.addColorStop(0.55, "rgba(3,2,8,.06)");
    g.addColorStop(1, "rgba(3,2,8,.36)");
    v.fillStyle = g;
    v.fillRect(0, 0, 240, 240);
  });
  c.save();
  c.globalAlpha = zone.openSky ? 0.28 : 1;
  c.drawImage(shade, 0, 0, w, h);
  c.restore();
}

/** A four-point glint: the one shape that always means “about to strike”. */
export function drawGlint(c: Pen, x: number, y: number, size: number, color: string) {
  c.save();
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 ? size * 0.34 : size * 1.25;
    i ? c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
  c.strokeStyle = "#0b0712";
  c.lineWidth = 2;
  c.lineJoin = "round";
  c.stroke();
  c.fillStyle = color;
  c.fill();
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 ? size * 0.2 : size * 0.85;
    i ? c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
  c.fillStyle = "#fff6df";
  c.fill();
  c.restore();
}
