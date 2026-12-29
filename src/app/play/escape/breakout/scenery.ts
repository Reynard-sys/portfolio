import { loaded, type Pen } from "../cel";
import { BIOME_THEME } from "./architecture";
import { bake, hasBake } from "./atmosphere";
import { roomBiome } from "./ink";
import { hash } from "./rock";
import { cel, paint, path, poly, stamp } from "./shotArt";
import type { Biome, Platform, Zone } from "./world";

// Shared by live platforms and the cached rock chunks. Keep the vector art
// available while the sheets are decoding or if they're missing offline.
type Sheet = "harbor" | "descent" | "abyss" | "ledges" | "shelves" | "supports" | "fixtures" | "hazards" | "gear" | "doors";
const sheets: Partial<Record<Sheet, HTMLImageElement>> = {};

const pendingDecode: HTMLImageElement[] = [];
let decodeScratch: HTMLCanvasElement | null = null;
let decodeScheduled = false;

function scheduleDecode() {
  if (decodeScheduled || !pendingDecode.length || typeof window === "undefined") return;
  decodeScheduled = true;
  const run = () => {
    decodeScheduled = false;
    const img = pendingDecode.shift();
    if (img && loaded(img)) {
      decodeScratch ??= document.createElement("canvas");
      decodeScratch.width = decodeScratch.height = 1;
      decodeScratch.getContext("2d")!.drawImage(img, 0, 0, 1, 1, 0, 0, 1, 1);
    }
    if (pendingDecode.length) scheduleDecode();
  };
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (ric) ric(run, { timeout: 40 });
  else window.setTimeout(run, 8);
}

function queueImage(src: string) {
  const image = new Image();
  image.decoding = "async";
  image.onload = () => {
    sceneGen++; // a held backdrop has to be painted again with this in it
    pendingDecode.push(image);
    scheduleDecode();
  };
  image.src = src;
  image.decode?.().catch(() => {});
  return image;
}

export function loadScenery() {
  const names: Sheet[] = ["harbor", "ledges", "descent", "abyss", "fixtures", "shelves", "supports", "hazards", "gear", "doors"];
  for (const name of names) {
    if (sheets[name]) continue;
    sheets[name] = queueImage("/arcade/escape/terrain/" + name + ".webp");
  }
  for (const name of stands) {
    if (mids[name]) continue;
    mids[name] = ["", "-b"].map((sheet) => queueImage("/arcade/escape/terrain/mid-" + name + sheet + ".webp"));
  }
}

// What stands between the painted room and the people: eight tall pieces to a floor, in its own colours.
const stands = ["beast", "starvation", "crimson", "blazing", "freezing", "newkama", "eternal", "alert"] as const;
type Stand = (typeof stands)[number];
const mids: Partial<Record<Stand, HTMLImageElement[]>> = {};
const standing = (b: Biome): Stand | undefined => (b === "mirror" ? "blazing" : (stands as readonly string[]).includes(b) ? (b as Stand) : undefined);
type CutoutEntry = { el: HTMLCanvasElement; used: number };
const cutouts = new Map<string, CutoutEntry>();
const MAX_CUTOUTS = 32;
const PW = 288, PH = 768;
let cutoutScratch: HTMLCanvasElement | null = null;
let variantScratch: HTMLCanvasElement | null = null;
let cutoutClock = 0;
let cutoutBakedThisFrame = 0;
let cutoutSpentMs = 0;
let sceneGen = 0;

export function sceneryGeneration() {
  return sceneGen;
}

function getScratch(kind: "cutout" | "variant", w: number, h: number) {
  let cv = kind === "cutout" ? cutoutScratch : variantScratch;
  if (!cv) {
    cv = document.createElement("canvas");
    if (kind === "cutout") cutoutScratch = cv;
    else variantScratch = cv;
  }
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  } else {
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
  }
  return cv;
}

/** One piece, softened and sunk into the colour of the air by how far back it is. Made once. */
function cutout(kind: Stand, piece: number, near: boolean, air: string, allowBake = true) {
  const key = kind + piece + near;
  const had = cutouts.get(key);
  if (had) {
    had.used = cutoutClock;
    cutouts.delete(key);
    cutouts.set(key, had);
    return had.el;
  }
  const image = mids[kind]?.[piece >> 2];
  if (!allowBake || !loaded(image)) return undefined;
  // Reuse one scratch canvas for the lens-blur downsample instead of allocating a pair per cutout
  const soft = near ? 1 : 0.78;
  const sw = Math.round(PW * soft), sh = Math.round(PH * soft);
  const small = getScratch("cutout", sw, sh);
  const el = document.createElement("canvas");
  el.width = PW;
  el.height = PH;
  const s = small.getContext("2d")!, g = el.getContext("2d")!, k = image.naturalWidth / 1152;
  s.imageSmoothingQuality = g.imageSmoothingQuality = "high";
  s.drawImage(image, ((piece % 4) * PW + 1) * k, 0, (PW - 2) * k, PH * k, 0, 0, sw, sh);
  g.drawImage(small, 0, 0, PW, PH);
  g.globalCompositeOperation = "source-atop";
  g.globalAlpha = near ? 0.24 : 0.54;
  g.fillStyle = air;
  g.fillRect(0, 0, PW, PH);
  // Two floors' worth at most: evict oldest unused entry without zeroing backing store
  if (cutouts.size >= MAX_CUTOUTS) {
    for (const [oldKey, old] of cutouts) {
      if (old.used < cutoutClock) {
        cutouts.delete(oldKey);
        break;
      }
    }
  }
  cutouts.set(key, { el, used: cutoutClock });
  sceneGen++;
  return el;
}

/** A row of them, passing at `depth` of the camera's speed. `v` is how far down its floor the camera is, so tops and feet stay out of the frame. */
export function standsRow(c: Pen, biome: Biome, near: boolean, air: string, camX: number, w: number, h: number, tall: number, v: number) {
  if (!near) {
    cutoutClock++;
    cutoutBakedThisFrame = 0;
    cutoutSpentMs = 0;
  }
  const kind = standing(biome);
  if (!kind || !loaded(mids[kind]?.[0])) return false;
  const depth = near ? 0.52 : 0.26, stride = near ? 640 : 350, salt = near ? 11 : 4;
  const ph = Math.min(h * (near ? 2.1 : 1.5), Math.max(h * (near ? 1.36 : 1.12), h + (tall - h) * depth)), pw = (ph * PW) / PH;
  const top = -(ph - h) * v;
  const dy = Math.max(0, top), dh = Math.min(h, top + ph) - dy;
  if (dh <= 0) return true;
  const sy = ((dy - top) / ph) * PH, sh = (dh / ph) * PH;
  const roll = (n: number) => Math.abs(Math.sin(n * 91.7 + salt * 13.3) * 4375.5) % 1;
  const baseAlpha = near ? 0.92 : 0.8;
  for (let i = Math.floor((camX * depth - pw) / stride) - 1; i * stride < camX * depth + w; i++) {
    // Gaps matter as much as the columns do
    if (roll(i + 0.5) < 0.2) continue;
    const x = i * stride + roll(i) * stride * 0.42 - camX * depth;
    if (x > w || x + pw < 0) continue;
    const piece = (((i * (near ? 3 : 5) + salt) % 8) + 8) % 8;
    const key = kind + piece + near;
    let el: HTMLCanvasElement | undefined;
    if (cutouts.has(key)) {
      el = cutout(kind, piece, near, air, false);
    } else if (cutoutBakedThisFrame < 2 && cutoutSpentMs < 2.5) {
      const t0 = performance.now();
      el = cutout(kind, piece, near, air, true);
      if (el) {
        cutoutBakedThisFrame++;
        cutoutSpentMs += performance.now() - t0;
      }
    }
    const flip = roll(i + 9) > 0.5;
    if (el) {
      c.globalAlpha = baseAlpha;
      if (flip) {
        c.save();
        c.translate(x + pw, dy);
        c.scale(-1, 1);
        c.drawImage(el, 0, sy, PW, sh, 0, 0, pw, dh);
        c.restore();
      } else {
        c.drawImage(el, 0, sy, PW, sh, x, dy, pw, dh);
      }
    } else {
      // Lightweight fallback while remaining cutouts finish baking over the next frame or idle slice
      const img = mids[kind]?.[piece >> 2];
      if (!loaded(img)) continue;
      const k = img.naturalWidth / 1152;
      c.globalAlpha = near ? 0.68 : 0.42;
      if (flip) {
        c.save();
        c.translate(x + pw, dy);
        c.scale(-1, 1);
        c.drawImage(img, ((piece % 4) * PW + 1) * k, sy * k, (PW - 2) * k, sh * k, 0, 0, pw, dh);
        c.restore();
      } else {
        c.drawImage(img, ((piece % 4) * PW + 1) * k, sy * k, (PW - 2) * k, sh * k, x, dy, pw, dh);
      }
    }
  }
  c.globalAlpha = 1;
  return true;
}

const views: Record<Biome, number> = {
  crimson: 0, beast: 1, starvation: 2, blazing: 3, mirror: 3,
  freezing: 4, newkama: 5, eternal: 6, alert: 7, gates: -1, dock: -1,
};

function vistaPlate(biome: Biome, id: number, image: HTMLImageElement) {
  const open = id < 0;
  // Bake at ~58% of the logical draw size so the far vista is always softer than the mid-layers
  const bw = open ? 636 : 624, bh = open ? 318 : 524;
  const key = "vista:" + biome;
  const existed = hasBake(key);
  const plate = bake(key, bw, bh, (g) => {
    const th = BIOME_THEME[biome];
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    if (open) {
      g.drawImage(image, 0, 0, bw, bh);
    } else {
      const cell = image.naturalWidth / 2;
      g.drawImage(image, (id % 2) * cell + 4, ((id >> 1) % 2) * cell + 4, cell - 8, cell - 8, 0, 0, bw, bh);
    }
    if (biome === "freezing") {
      // Keep the snow castle darker than the playable ice ledges without washing it flat
      g.globalCompositeOperation = "multiply";
      g.fillStyle = "#c9dbe8";
      g.fillRect(0, 0, bw, bh);
    }
    // Fold backdrop 0.79 opacity over th.bg directly into the plate so vista draws opaque without fillRect(bg)
    g.globalCompositeOperation = "source-atop";
    g.globalAlpha = open ? 0.1 : 0.3364;
    g.fillStyle = th.bg;
    g.fillRect(0, 0, bw, bh);
    g.globalAlpha = 1;
  });
  if (!existed) sceneGen++;
  return plate;
}

const skyShades = new Map<number, HTMLCanvasElement>();
function skyShadeStrip(h: number) {
  const ih = Math.max(1, Math.round(h));
  let el = skyShades.get(ih);
  if (el) {
    skyShades.delete(ih);
    skyShades.set(ih, el);
    return el;
  }
  el = document.createElement("canvas");
  el.width = 1;
  el.height = ih;
  const g = el.getContext("2d")!;
  const shade = g.createLinearGradient(0, 0, 0, ih);
  shade.addColorStop(0, "#0b0e23a0");
  shade.addColorStop(0.4, "#291b3424");
  shade.addColorStop(0.68, "#28234454");
  shade.addColorStop(1, "#101022c0");
  g.fillStyle = shade;
  g.fillRect(0, 0, 1, ih);
  if (skyShades.size >= 6) skyShades.delete(skyShades.keys().next().value!);
  skyShades.set(ih, el);
  return el;
}

/** Pre-bake vista plates and stand cutouts for the current biome and nearest neighbors within a frame/idle budget. */
export function warmScenery(biome: Biome, neighbors: readonly Biome[], budgetMs: number) {
  const t0 = performance.now();
  const list: Biome[] = [biome];
  for (const n of neighbors) if (!list.includes(n)) list.push(n);
  let more = false;
  for (const b of list) {
    const id = views[b];
    const vImg = id < 0 ? sheets.harbor : id < 4 ? sheets.descent : sheets.abyss;
    if (!hasBake("vista:" + b) && loaded(vImg)) {
      if (performance.now() - t0 >= budgetMs) return true;
      vistaPlate(b, id, vImg);
    }
    const kind = standing(b);
    if (!kind || !loaded(mids[kind]?.[0])) continue;
    const th = BIOME_THEME[b];
    // Only pre-warm up to two biomes' worth of cutouts so we never evict the current room's stands
    if (b !== biome && list.indexOf(b) > 1) continue;
    for (const near of [false, true]) {
      const air = near ? th.deep : th.haze;
      for (let piece = 0; piece < 8; piece++) {
        if (cutouts.has(kind + piece + near)) continue;
        if (!loaded(mids[kind]?.[piece >> 2])) continue;
        if (performance.now() - t0 >= budgetMs) return true;
        cutout(kind, piece, near, air, true);
      }
    }
  }
  return more;
}

export function vista(c: Pen, z: Zone, x: number, y: number, w: number, h: number, u: number, v: number) {
  const id = views[z.biome];
  const image = id < 0 ? sheets.harbor : id < 4 ? sheets.descent : sheets.abyss;
  if (!loaded(image)) return false;
  const plate = vistaPlate(z.biome, id, image);
  c.imageSmoothingEnabled = true;
  if (id < 0) {
    const pw = Math.max(w * 1.14, h * 2);
    const pan = Math.max(0, Math.min(1, (x - z.x + 120) / Math.max(520, z.w - w)));
    const offset = (pw - w) * (w < h ? 0.28 + 0.53 * pan : 0.04 + 0.87 * pan);
    // Keep the prison skyline in view on ultrawide displays.
    const py = Math.max(h - pw / 2, Math.min(0, (h - pw / 2) * 0.38 - (y - 165) * 0.08));
    c.drawImage(plate, -offset, py, pw, pw / 2);
    c.drawImage(skyShadeStrip(h), 0, 0, w, h);
    return true;
  }
  // Vertical shafts can travel the entire painting, with a smaller horizontal drift independent of pillars and cages.
  const pw = Math.max(w * 1.14, h * 1.36);
  const ph = Math.max(h * 1.19, pw * 0.84);
  c.drawImage(plate, -(pw - w) * u, -(ph - h) * (0.08 + v * 0.84), pw, ph);
  return true;
}

// Source coordinates include loose ropes and leaves. The third coordinate
// is the offset to the load-bearing lip, not the top of the image.
const strips = {
  ice: [14, 103, 13, 1224, 210],
  rubble: [12, 382, 14, 1230, 184],
  moss: [12, 650, 10, 1230, 202],
  carved: [12, 928, 14, 1230, 282],
  wood: [32, 91, 18, 1192, 211],
  stone: [32, 356, 15, 1192, 284],
  steel: [28, 655, 19, 1198, 231],
  thorn: [37, 906, 50, 1185, 300],
} as const;

function material(b: Biome, style?: Platform["style"], y?: number): keyof typeof strips {
  if (style === "crumble") return "rubble";
  if (style === "crystal" || b === "freezing") return "ice";
  if (style === "truss" || b === "alert" || b === "mirror") return "steel";
  if (b === "gates" && y !== undefined && y > 620) return "steel";
  if (b === "dock" || b === "gates") return "wood";
  if (b === "crimson") return "thorn";
  if (b === "newkama" || b === "eternal") return "carved";
  if (b === "beast" && style !== "archBridge") return "moss";
  return "stone";
}

/** Matte flat-cel biome floor-cap strips baked once: warm brass-sandstone for clockwork, slate-maroon for crimson, volcanic basalt for blazing. */
function customStrip(biome: Biome, kind: keyof typeof strips): readonly [HTMLCanvasElement, number] | null {
  const mode =
    biome === "crimson" && (kind === "thorn" || kind === "stone") ? "crimson"
    : biome === "starvation" && kind === "stone" ? "starvation"
    : biome === "blazing" && kind === "stone" ? "blazing"
    : null;
  if (!mode) return null;
  const W = 720, H = 132, RIM = 14;
  const img = bake(`bstrip:${mode}`, W, H, (g) => {
    const pal =
      mode === "crimson"
        ? { ink: "#0c060e", skirt: "#190d16", skirtMid: "#291522", body: "#3c2330", shade: "#271520", lip: "#8d626a", hi: "#a87b83", fleck: "#633d48" }
        : mode === "starvation"
          ? { ink: "#120a06", skirt: "#24160d", skirtMid: "#3c2616", body: "#69482a", shade: "#47301b", lip: "#c69c5d", hi: "#deb87c", fleck: "#d9b06a" }
          : { ink: "#120706", skirt: "#180a08", skirtMid: "#2c1410", body: "#4b2820", shade: "#301712", lip: "#b67754", hi: "#cf926e", fleck: "#d47c44" };
    // Rough-cut chiseled underside rock skirt (tileable across W).
    const pts: [number, number][] = [];
    const segs = 24;
    for (let i = 0; i <= segs; i++) {
      const k = i % segs;
      const x = (i / segs) * W;
      const drop = 44 + (k % 3 === 0 ? 18 : k % 2 === 0 ? 8 : 26) + hash(k * 7, mode.length) * 18;
      pts.push([x, RIM + drop]);
    }
    const drawSkirt = (ox: number) => {
      g.beginPath();
      g.moveTo(ox, RIM + 10);
      for (const [px, py] of pts) g.lineTo(ox + px, py);
      g.lineTo(ox + W, RIM + 10);
      g.closePath();
      g.fillStyle = pal.skirt;
      g.fill();
      g.strokeStyle = pal.ink;
      g.lineWidth = 4;
      g.lineJoin = "round";
      g.stroke();
      // Upper-left chiseled bevel wedges along the skirt.
      g.fillStyle = pal.skirtMid;
      for (let i = 0; i < segs; i += 2) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
        g.beginPath();
        g.moveTo(ox + x0, RIM + 26);
        g.lineTo(ox + x1, RIM + 26);
        g.lineTo(ox + x1 - 4, Math.min(y1, RIM + 52));
        g.lineTo(ox + x0 + 3, Math.min(y0, RIM + 48));
        g.closePath();
        g.fill();
      }
    };
    drawSkirt(0);
    // Uneven large/medium/small flagstones along the walkable top course (no uniform spacing).
    const cuts = [0, 74, 128, 214, 276, 368, 434, 512, 594, 650, W];
    for (let i = 0; i < cuts.length - 1; i++) {
      const x0 = cuts[i], x1 = cuts[i + 1], sw = x1 - x0;
      const h = 28 + Math.round(hash(i * 11, mode.length * 3) * 12);
      const chipL = 2 + hash(i, 5) * 2.5, chipR = 2 + hash(i, 9) * 2.5;
      g.beginPath();
      g.moveTo(x0 + chipL, RIM);
      g.lineTo(x1 - chipR, RIM);
      g.lineTo(x1 - 1, RIM + 5);
      g.lineTo(x1 - 1.5, RIM + h - 3);
      g.lineTo((x0 + x1) * 0.5, RIM + h + (i % 2 ? 2 : -1));
      g.lineTo(x0 + 1.5, RIM + h - 2);
      g.lineTo(x0 + 1, RIM + 5);
      g.closePath();
      g.fillStyle = i % 3 === 1 ? pal.shade : pal.body;
      g.fill();
      // Flat lower-right shadow band inside each flagstone.
      g.save();
      g.clip();
      g.fillStyle = pal.shade;
      g.fillRect(x0, RIM + h - 10, sw, 14);
      g.fillRect(x1 - 8, RIM + 6, 10, h);
      // Crisp matte walkable top coping lip + upper-left highlight plane.
      g.fillStyle = pal.lip;
      g.fillRect(x0, RIM, sw, 8.5);
      g.fillStyle = pal.hi;
      g.fillRect(x0 + chipL, RIM, sw * 0.64, 3.6);
      // Occasional chisel crack.
      if (i % 2 === 0 && sw > 58) {
        const cx = x0 + sw * (0.4 + hash(i, 19) * 0.25);
        g.strokeStyle = pal.ink;
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(cx, RIM + 7);
        g.lineTo(cx + 5, RIM + 18);
        g.lineTo(cx + 2, RIM + h - 6);
        g.stroke();
      }
      g.restore();
      g.strokeStyle = pal.ink;
      g.lineWidth = 3.2;
      g.lineJoin = "round";
      g.stroke();
    }
    // Warm brass dust / soot grit / slate pebbles along the cap edge (no drips!).
    if (mode === "starvation" || mode === "blazing") {
      for (let i = 0; i < 28; i++) {
        const gx = 10 + hash(i * 13, 41) * (W - 20);
        const gy = RIM + 5 + hash(i * 17, 53) * 20;
        const r = 1.6 + hash(i * 23, 61) * 2.8;
        g.fillStyle = i % 3 === 0 ? pal.ink : i % 2 === 0 ? pal.fleck : pal.hi;
        g.fillRect(gx, gy, r * 1.4, r * 0.9);
      }
    }
  });
  return [img, RIM] as const;
}

function texture(kind: keyof typeof strips) {
  return kind === "ice" || kind === "rubble" || kind === "moss" || kind === "carved" ? sheets.shelves : sheets.ledges;
}

export function skinReady() {
  return Number(loaded(sheets.ledges)) + 2 * Number(loaded(sheets.shelves));
}

const shelfEdge = [[-2.6, 0], [2.6, 0], [-2, -1], [2, -1], [-2, 1], [2, 1]] as const;

function shelfVariant(kind: keyof typeof strips, sheet: HTMLImageElement, bucket: number, biome?: Biome) {
  const custom = biome ? customStrip(biome, kind) : null;
  const [sx, sy, rim, sw, sh] = custom ? [0, 0, custom[1], custom[0].width, custom[0].height] : strips[kind];
  const src: HTMLImageElement | HTMLCanvasElement = custom ? custom[0] : sheet;
  const shift = custom ? (bucket * 42) % 160 : bucket * 45;
  const srcW = custom ? sw - 160 : sw - 180, pad = 4;
  const iw = Math.round(srcW * (custom ? 0.85 : 0.55)), ih = Math.round(sh * (custom ? 0.85 : 0.55)), bw = iw + pad * 2, bh = ih + pad * 2;
  const img = bake(`shelf:${custom ? biome + ":" : ""}${kind}:${bucket}`, bw, bh, (g) => {
    const tmp = getScratch("variant", bw, bh);
    const t = tmp.getContext("2d")!;
    t.globalCompositeOperation = "source-over";
    t.globalAlpha = 1;
    t.imageSmoothingQuality = "high";
    t.drawImage(src, sx + shift, sy, srcW, sh, pad, pad, iw, ih);
    if (kind !== "steel") {
      // Taper the lower corners of shifted slices so ends read as hand-cut stone or wood, never knife-cuts
      const lip = pad + Math.round(rim * (custom ? 0.85 : 0.55)) + 10;
      const bl = 18 + hash(bucket, 3) * 18, br = 18 + hash(bucket, 7) * 18;
      t.globalCompositeOperation = "destination-out";
      t.beginPath();
      t.moveTo(0, lip);
      t.lineTo(pad + bl * 0.45, lip + (bh - lip) * 0.45);
      t.lineTo(pad + bl, bh);
      t.lineTo(0, bh);
      t.closePath();
      t.fill();
      t.beginPath();
      t.moveTo(bw, lip);
      t.lineTo(bw - pad - br * 0.45, lip + (bh - lip) * 0.45);
      t.lineTo(bw - pad - br, bh);
      t.lineTo(bw, bh);
      t.closePath();
      t.fill();
    }
    for (const [ox, oy] of shelfEdge) g.drawImage(tmp, ox, oy);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#08060e";
    g.fillRect(0, 0, bw, bh);
    g.globalCompositeOperation = "source-over";
    g.drawImage(tmp, 0, 0);
  });
  return [img, pad, iw, ih] as const;
}

/** Matte flat-cel biome-specific crumbling slab strips (rusted grating in alert/mirror, timber planks on dock/gates, biome-matched fractured rock/ice elsewhere). */
function crumbleStrip(biome: Biome): readonly [HTMLCanvasElement, number] {
  const W = 440, H = 128, RIM = 14;
  const img = bake(`crumble:${biome}`, W, H, (g) => {
    const steel = biome === "alert" || biome === "mirror";
    const wood = biome === "dock" || biome === "gates";
    if (steel) {
      // Rusted corroded iron grating catwalk with snapped girder ribs, dark grate slots, and jagged rust seams.
      const ink = "#10060c", frame = "#45232e", shade = "#211018", rust = "#9c4328", rustHi = "#de7d45", lit = "#8a5764";
      // Jagged torn under-frame girder silhouette with snapped diagonal struts.
      const under = path((p) => poly(p, [
        [6, RIM + 10], [W - 6, RIM + 10], [W - 10, RIM + 52], [W * 0.82, RIM + 38],
        [W * 0.68, RIM + 68], [W * 0.52, RIM + 40], [W * 0.36, RIM + 72], [W * 0.18, RIM + 44], [12, RIM + 54],
      ]));
      paint(g, under, shade, 3.4, "", ink);
      // Exposed rusted lower I-beam flange & broken lattice strut highlights.
      g.strokeStyle = rust;
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(22, RIM + 34); g.lineTo(W * 0.34, RIM + 58);
      g.moveTo(W * 0.54, RIM + 34); g.lineTo(W * 0.68, RIM + 58);
      g.stroke();
      // Slotted riveted top steel grating deck broken into uneven rust-cracked sections.
      const cuts = [4, 118, 224, 342, W - 4];
      for (let i = 0; i < cuts.length - 1; i++) {
        const x0 = cuts[i], x1 = cuts[i + 1], sw = x1 - x0;
        const drop = 32 + (i % 2 ? 12 : 4);
        const seg = path((p) => poly(p, [
          [x0 + 2, RIM], [x1 - 2, RIM], [x1 - 1, RIM + drop - 4],
          [x0 + sw * 0.65, RIM + drop + 5], [x0 + sw * 0.32, RIM + drop - 2], [x0 + 1, RIM + drop - 3],
        ]));
        paint(g, seg, i % 2 ? frame : "#522a36", 3.2, "", ink);
        g.save();
        g.clip(seg);
        g.fillStyle = shade;
        g.fillRect(x0, RIM + drop - 10, sw, 20);
        // Rusted corrosion patches along the fracture joints.
        g.fillStyle = rust;
        g.fillRect(x0, RIM + 4, 16, drop);
        g.fillRect(x1 - 18, RIM + 4, 18, drop);
        g.fillStyle = lit;
        g.fillRect(x0 + 2, RIM, sw - 4, 7);
        g.fillStyle = rustHi;
        g.fillRect(x0 + 4, RIM, 22, 4);
        g.fillRect(x1 - 24, RIM, 16, 4);
        // Deep punched grating slots across the steel walkway.
        for (let sx = x0 + 12; sx < x1 - 16; sx += 20) {
          g.fillStyle = ink;
          g.fillRect(sx, RIM + 10, 12, 11);
          g.fillStyle = "#6e3f4d";
          g.fillRect(sx, RIM + 9, 12, 2);
        }
        g.restore();
        g.strokeStyle = ink;
        g.lineWidth = 3.2;
        g.lineJoin = "round";
        g.stroke(seg);
        for (const rx of [x0 + 8, x1 - 8]) {
          g.fillStyle = ink;
          g.beginPath(); g.arc(rx, RIM + 5, 3, 0, Math.PI * 2); g.fill();
          g.fillStyle = rustHi;
          g.beginPath(); g.arc(rx - 0.5, RIM + 4.5, 1.4, 0, Math.PI * 2); g.fill();
        }
      }
      return;
    }

    if (wood) {
      // Cracked, splintered dockside timber planks with bent iron nails and snapped underside joists.
      const ink = "#120a08", body = "#704a33", shade = "#452b1e", lit = "#b8875a", hi = "#dcb07e", rot = "#2c1a14";
      // Snapped cross-joist beam hanging underneath.
      const joist = path((p) => poly(p, [
        [20, RIM + 18], [W - 20, RIM + 18], [W - 28, RIM + 44], [W * 0.72, RIM + 34],
        [W * 0.48, RIM + 52], [W * 0.25, RIM + 36], [28, RIM + 46],
      ]));
      paint(g, joist, rot, 3, "", ink);
      const cuts = [4, 104, 198, 326, W - 4];
      for (let i = 0; i < cuts.length - 1; i++) {
        const x0 = cuts[i], x1 = cuts[i + 1], sw = x1 - x0;
        const h = 24 + (i % 2 ? 6 : 2);
        const tilt = i === 1 ? 2 : i === 2 ? -1.5 : 0;
        const plank = path((p) => poly(p, [
          [x0 + 2, RIM + tilt], [x1 - 2, RIM - tilt * 0.5],
          [x1, RIM + h - 4], [x0 + sw * 0.72, RIM + h + 5],
          [x0 + sw * 0.44, RIM + h - 3], [x0 + sw * 0.18, RIM + h + 4], [x0 + 1, RIM + h - 3],
        ]));
        paint(g, plank, i % 2 ? body : "#5e3d2a", 3, "", ink);
        g.save();
        g.clip(plank);
        g.fillStyle = shade;
        g.fillRect(x0, RIM + h - 9, sw, 18);
        g.fillStyle = lit;
        g.fillRect(x0, RIM - 2, sw, 8);
        g.fillStyle = hi;
        g.fillRect(x0 + 3, RIM - 1, sw * 0.58, 3.5);
        // Woodgrain split cracks.
        g.strokeStyle = ink;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x0 + sw * 0.24, RIM + 12);
        g.lineTo(x0 + sw * 0.78, RIM + 13.5);
        g.moveTo(x0 + sw * 0.52, RIM + 4);
        g.lineTo(x0 + sw * 0.56, RIM + h - 3);
        g.stroke();
        g.restore();
        g.strokeStyle = ink;
        g.lineWidth = 3;
        g.lineJoin = "round";
        g.stroke(plank);
        // Iron deck nail heads.
        for (const nx of [x0 + 10, x1 - 10]) {
          g.fillStyle = ink;
          g.beginPath(); g.arc(nx, RIM + 7, 2.5, 0, Math.PI * 2); g.fill();
          g.fillStyle = "#a89888";
          g.beginPath(); g.arc(nx - 0.5, RIM + 6.5, 1.1, 0, Math.PI * 2); g.fill();
        }
      }
      return;
    }

    // Biome-tuned fractured rock, shale, sandstone, basalt, or glacial ice slab.
    const pal =
      biome === "freezing"
        ? { ink: "#081829", body: "#3c7da6", shade: "#1b4466", skirt: "#102840", lip: "#a6e6fa", hi: "#e0fbff", crack: "#63b7db" }
        : biome === "beast"
          ? { ink: "#071216", body: "#2c5459", shade: "#183338", skirt: "#0e1f24", lip: "#73b2b0", hi: "#a8dbd4", crack: "#3e7068" }
          : biome === "crimson"
            ? { ink: "#0e060b", body: "#4d2734", shade: "#2c141d", skirt: "#190a11", lip: "#a86872", hi: "#cf9099", crack: "#d47656" }
            : biome === "starvation"
              ? { ink: "#140b06", body: "#7a5330", shade: "#4d321b", skirt: "#2b190d", lip: "#d4a664", hi: "#f0cc8b", crack: "#e8a84a" }
              : biome === "blazing"
                ? { ink: "#120706", body: "#4a251f", shade: "#2b1310", skirt: "#170907", lip: "#b56948", hi: "#db8d60", crack: "#e87838" }
                : biome === "newkama"
                  ? { ink: "#140814", body: "#61304f", shade: "#3b1b30", skirt: "#210e1c", lip: "#c47ca3", hi: "#e8a7c8", crack: "#e09c5a" }
                  : { ink: "#0a0714", body: "#3a3154", shade: "#211b36", skirt: "#120e21", lip: "#887ab0", hi: "#b5a8db", crack: "#786aa0" };
    // Jagged hanging fractured underside rock teeth.
    const skirt = path((p) => poly(p, [
      [10, RIM + 16], [W - 10, RIM + 16], [W - 18, RIM + 48], [W * 0.8, RIM + 36],
      [W * 0.64, RIM + 64], [W * 0.48, RIM + 40], [W * 0.3, RIM + 60], [W * 0.14, RIM + 38],
    ]));
    paint(g, skirt, pal.skirt, 3.2, "", pal.ink);
    // Split unstable rock chunks separated by deep dark fracture gaps.
    const cuts = [4, 126, 212, 330, W - 4];
    for (let i = 0; i < cuts.length - 1; i++) {
      const x0 = cuts[i] + (i > 0 ? 2.5 : 0), x1 = cuts[i + 1] - (i < cuts.length - 2 ? 2.5 : 0);
      const sw = x1 - x0;
      const h = 28 + (i % 2 ? 12 : 4);
      const chunk = path((p) => poly(p, [
        [x0 + 3, RIM], [x1 - 3, RIM], [x1, RIM + 6],
        [x1 - 2, RIM + h - 4], [x0 + sw * 0.62, RIM + h + 8],
        [x0 + sw * 0.3, RIM + h - 1], [x0 + 2, RIM + h - 5], [x0, RIM + 6],
      ]));
      paint(g, chunk, i % 2 ? pal.body : pal.shade, 3.2, "", pal.ink);
      g.save();
      g.clip(chunk);
      g.fillStyle = pal.shade;
      g.fillRect(x0, RIM + h - 11, sw, 24);
      g.fillRect(x1 - 12, RIM + 6, 14, h + 8);
      g.fillStyle = pal.lip;
      g.fillRect(x0, RIM, sw, 8.5);
      g.fillStyle = pal.hi;
      g.fillRect(x0 + 3, RIM, sw * 0.62, 3.6);
      // Diagonal fracture seam across each slab.
      g.strokeStyle = pal.ink;
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(x0 + sw * 0.45, RIM + 4);
      g.lineTo(x0 + sw * 0.56, RIM + h * 0.55);
      g.lineTo(x0 + sw * 0.42, RIM + h + 4);
      g.stroke();
      g.strokeStyle = pal.crack;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x0 + sw * 0.45 - 1.5, RIM + 5);
      g.lineTo(x0 + sw * 0.56 - 1.5, RIM + h * 0.55);
      g.stroke();
      g.restore();
      g.strokeStyle = pal.ink;
      g.lineWidth = 3.2;
      g.lineJoin = "round";
      g.stroke(chunk);
    }
  });
  return [img, RIM] as const;
}

/** `rest` is where a deck that travels was built. Its drawing is chosen from there, or it would change with every step it climbs. */
export function shelf(c: Pen, p: Platform, biome: Biome, time: number, rest?: number) {
  if (p.kind === "edge" || p.kind === "lift") return false;
  if (p.style === "crumble" || p.kind === "crumble") {
    const [img, rim] = crumbleStrip(biome);
    const seedX = p.motionX ? p.motionX.base : p.x;
    const seedY = p.motion ? p.motion.base : p.y;
    const height = Math.min(68, Math.max(52, (p.w * img.height) / img.width));
    const jitter = p.timer ? Math.sin(time * 48) * 2.5 : 0;
    const flip = hash(seedX + 17, seedY) > 0.5;
    const y = p.y - (rim * height) / img.height;
    c.save();
    if (flip) {
      c.translate(p.x + p.w + jitter, y);
      c.scale(-1, 1);
      c.drawImage(img, 0, 0, img.width, img.height, 0, 0, p.w, height);
    } else {
      c.drawImage(img, 0, 0, img.width, img.height, p.x + jitter, y, p.w, height);
    }
    c.restore();
    return true;
  }
  const kind = material(biome, p.style, rest ?? p.y);
  const custom = customStrip(biome, kind);
  const sheet = texture(kind);
  if (!custom && !loaded(sheet)) return false;
  const [sx, sy, rim, sw, sh] = custom ? [0, 0, custom[1], custom[0].width, custom[0].height] : strips[kind];
  const seedX = p.motionX ? p.motionX.base : p.x;
  const seedY = rest ?? (p.motion ? p.motion.base : p.y);
  const hScale = 0.84 + hash(seedX + 13, seedY + 5) * 0.32;
  const height = Math.min(74, Math.max(44, (p.w * sh) / sw)) * hScale;
  const n = Math.ceil(p.w / 340);
  const width = p.w / n;
  const y = p.y - (rim * height) / sh;
  for (let i = 0; i < n; i++) {
    const flip = hash(seedX + i * 37, seedY) > 0.5;
    const bucket = Math.floor(hash(seedX + i * 19, seedY + 11) * 5);
    const dx = p.x + width * i;
    c.save();
    if (flip) {
      c.translate(dx + width, y);
      c.scale(-1, 1);
    } else {
      c.translate(dx, y);
    }
    if (bucket === 0 && !custom) {
      c.drawImage(sheet!, sx, sy, sw, sh, 0, 0, width, height);
    } else {
      const [img, pad, iw, ih] = shelfVariant(kind, sheet!, bucket, biome);
      const px = (pad * width) / iw, py = (pad * height) / ih;
      c.drawImage(img, -px, -py, width + px * 2, height + py * 2);
    }
    c.restore();
  }
  return true;
}

/** One segment of a continuous course. All chunks sample the same world
 * coordinates so that walking past a chunk boundary never restarts a pattern. */
export function course(c: Pen, x: number, y: number, tile: number, b: Biome, shallow: boolean) {
  const kind = material(b, undefined, y);
  const custom = customStrip(b, kind);
  if (custom) {
    const [img, rim] = custom;
    const span = tile * 8;
    const height = shallow ? tile + 4 : 62;
    const from = (((x + y * 3) % span) + span) % span / span;
    const sx = from * img.width;
    const sw = (img.width * tile) / span;
    const drawY = y - (height * rim) / img.height;
    if (sx + sw <= img.width) {
      c.drawImage(img, sx, 0, sw + 0.5, img.height, x - 0.2, drawY, tile + 0.4, height);
    } else {
      const w1 = img.width - sx;
      const t1 = (w1 / sw) * tile;
      c.drawImage(img, sx, 0, w1, img.height, x - 0.2, drawY, t1 + 0.3, height);
      c.drawImage(img, 0, 0, sw - w1 + 0.5, img.height, x + t1 - 0.2, drawY, tile - t1 + 0.4, height);
    }
    return true;
  }
  const sheet = texture(kind);
  if (!loaded(sheet)) return false;
  const [sx, sy, rim, sw, sh] = strips[kind];
  const span = tile * (kind === "wood" ? 12 : 8);
  const height = shallow ? tile + 2 : kind === "wood" ? 74 : 66;
  const from = ((x + y * 3) % span) / span;
  const source = sw - 42;
  c.drawImage(sheet, sx + 21 + from * source, sy, source * tile / span + 1, sh,
    x - 0.2, y - height * rim / sh, tile + 0.4, height);
  return true;
}

const fittings = {
  lamp: [234, 0, 166, 624],
  lantern: [766, 0, 347, 624],
  fire: [90, 635, 434, 595],
  mooring: [704, 648, 491, 595],
} as const;

export function fitting(c: Pen, name: keyof typeof fittings, x: number, base: number, height: number) {
  const sheet = sheets.fixtures;
  if (!loaded(sheet)) return false;
  const [sx, sy, sw, sh] = fittings[name];
  const scale = sheet.naturalWidth / 1254;
  const width = height * sw / sh;
  c.drawImage(sheet, sx * scale, sy * scale, sw * scale, sh * scale, x - width / 2, base - height, width, height);
  return true;
}

// The thin line behind a pilot boat is the horizon. The ropes on the near
// quay pass faster than the camera and sit entirely below the walking plane.
export function harbor(c: Pen, x: number, y: number, w: number, h: number, t: number) {
  c.save();
  c.translate(-x * 0.42, -y * 0.28);
  const water = h * 0.66 + 55;
  for (const [mast, scale] of [[166, 0.5], [610, 0.46], [1190, 0.87]]) {
    const bob = Math.sin(t * 1.35 + mast) * 2;
    c.save();
    c.translate(mast, water + bob);
    c.scale(scale, scale);
    c.rotate(Math.sin(t * 0.9 + mast) * 0.013);
    c.fillStyle = c.strokeStyle = "#192039";
    c.globalAlpha = 0.86;
    c.beginPath();
    c.moveTo(-140, -42);
    c.quadraticCurveTo(-24, -16, 141, -38);
    c.lineTo(108, 0);
    c.lineTo(-105, 0);
    c.closePath();
    c.fill();
    c.fillRect(-81, -60, 53, 33);
    c.fillRect(-4, -226, 8, 202);
    c.fillRect(76, -157, 5, 128);
    for (const [mx, my, span] of [[0, -194, 96], [0, -132, 124], [78, -125, 62]]) {
      c.fillRect(mx - span / 2, my, span, 5);
      c.beginPath();
      c.moveTo(mx - span * 0.49, my);
      c.quadraticCurveTo(mx - 10, my + 17, mx + span * 0.47, my);
      c.quadraticCurveTo(mx, my + 39, mx - span * 0.49, my);
      c.fill();
    }
    c.lineWidth = 2.3;
    for (const dx of [-149, -100, -31, 28, 132]) {
      c.beginPath();
      c.moveTo(0, -218);
      c.quadraticCurveTo(dx * 0.38, -104, dx, -33);
      c.stroke();
    }
    c.fillStyle = "#ffb865";
    for (let i = 0; i < 4; i++) c.fillRect(-76 + 11 * i, -54, 6, 8);
    c.restore();
  }
  c.restore();
  c.save();
  c.strokeStyle = "#fff3d5b0";
  c.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 39 + 150 + t * 13 - x * 0.19 + w + 250) % (w + 250)) - 65;
    const by = h * 0.28 + i * 14 + Math.sin(t + i) * 8 - y * 0.06;
    const flap = Math.sin(3.6 * t + i * 1.7) * 4 - 1;
    c.beginPath();
    c.moveTo(bx - 8, by + flap);
    c.quadraticCurveTo(bx - 4, by - 3, bx, by + 1);
    c.quadraticCurveTo(bx + 4, by - 3, bx + 8, by + flap);
    c.stroke();
  }
  c.restore();
}

export function nearPier(c: Pen, x: number, y: number, w: number, h: number, t: number) {
  const base = Math.max(h - 12, 660 - y);
  const stride = 420;
  c.save();
  for (let i = Math.floor(x * 1.32 / stride) - 1; i * stride <= x * 1.32 + w; i++) {
    const px = i * stride - x * 1.32 + 48;
    const eye = base - 29;
    c.beginPath();
    c.moveTo(px, eye);
    c.quadraticCurveTo(px + 215, eye + 112 + Math.sin(t + i) * 4, px + stride, eye);
    c.lineWidth = 8;
    c.strokeStyle = "#100f1b";
    c.stroke();
    c.lineWidth = 1.5;
    c.strokeStyle = "#72503b";
    c.stroke();
    c.globalAlpha = 0.82;
    fitting(c, "mooring", px, base + 30, 93);
    c.globalAlpha = 1;
  }
  c.restore();
}

const pierRing = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);

function pierVariant(biome: Biome, sheet: HTMLImageElement) {
  const [sx, sw] = biome === "dock" || biome === "gates" ? [43, 351]
    : biome === "crimson" ? [424, 335]
    : biome === "alert" || biome === "starvation" || biome === "mirror" ? [1153, 345] : [789, 332];
  const scale = sheet.naturalWidth / 1536;
  const pad = 4, cw = 160, ch = 450, iw = cw - pad * 2, ih = ch - pad * 2;
  const th = BIOME_THEME[biome], wood = biome === "dock" || biome === "gates";
  const col = bake("pier:" + biome, cw, ch, (g) => {
    const tmp = getScratch("variant", cw, ch);
    const t = tmp.getContext("2d")!;
    t.globalCompositeOperation = "source-over";
    t.globalAlpha = 1;
    t.imageSmoothingQuality = "high";
    t.drawImage(sheet, sx * scale, 30 * scale, sw * scale, 966 * scale, pad, pad, iw, ih);
    if (!wood) {
      // Recolor olive/beige stone columns into the room's own stone hue while keeping their fluting
      t.globalCompositeOperation = "color";
      t.fillStyle = th.mid;
      t.fillRect(0, 0, cw, ch);
      t.globalCompositeOperation = "destination-in";
      t.drawImage(sheet, sx * scale, 30 * scale, sw * scale, 966 * scale, pad, pad, iw, ih);
    }
    t.globalCompositeOperation = "source-atop";
    t.globalAlpha = wood ? 0.24 : 0.55;
    t.fillStyle = th.stone;
    t.fillRect(0, 0, cw, ch);
    // Crisp 2 px dark ink outline around the column silhouette
    for (const [ox, oy] of pierRing) g.drawImage(tmp, ox * 2.6, oy * 2.6);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#08060e";
    g.fillRect(0, 0, cw, ch);
    g.globalCompositeOperation = "source-over";
    g.drawImage(tmp, 0, 0);
  });
  const mask = bake("pierShadow:" + biome, cw, ch, (g) => {
    g.drawImage(col, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = th.deep;
    g.fillRect(0, 0, cw, ch);
  });
  return [col, mask] as const;
}

/** The support is behind the hero. The flared capital tucks under the
 * lip of the deck, with the foot always seated on the actual floor. */
export function pier(c: Pen, biome: Biome, x: number, top: number, bottom: number, maxW?: number) {
  const sheet = sheets.supports;
  if (!loaded(sheet)) return false;
  const [col, mask] = pierVariant(biome, sheet);
  const height = bottom - top + 14;
  const cap = maxW ?? 76;
  const width = Math.min(cap, Math.max(38, Math.min(76, height * 0.34)));
  const left = x - width / 2, y = top - 14;
  c.save();
  c.globalAlpha = 0.92;
  c.drawImage(col, left, y, width, height);
  // Cast deck shadow right under the platform underside, clipped to the column silhouette
  const shH = Math.min(height, 38);
  if (shH > 4) {
    c.beginPath();
    c.moveTo(left, y);
    c.lineTo(left + width, y);
    c.lineTo(left + width, y + shH - 2);
    c.quadraticCurveTo(x, y + shH + 2, left, y + shH - 1);
    c.closePath();
    c.clip();
    c.globalAlpha = 0.72;
    c.drawImage(mask, left, y, width, height);
  }
  c.restore();
  return true;
}

/** Hammered into the front face of a recovery point. Only the one the
 * simulation will actually return you to carries a lit enamel anchor. */
export function anchor(c: Pen, x: number, y: number, active: boolean, _t: number) {
  c.save();
  c.translate(x, y + 11);
  if (active) {
    // Hard-edged brass outer collar and four small diamond pips instead of a radial glow.
    c.fillStyle = "#0b0710";
    c.beginPath();
    c.arc(0, 0, 12.2, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#f2cf78";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, 10.6, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "#fff4cc";
    for (const [dx, dy] of [[0, -14.5], [14.5, 0], [0, 14.5], [-14.5, 0]]) {
      c.beginPath();
      c.moveTo(dx, dy - 2.4);
      c.lineTo(dx + 2.4, dy);
      c.lineTo(dx, dy + 2.4);
      c.lineTo(dx - 2.4, dy);
      c.closePath();
      c.fill();
    }
  }
  c.strokeStyle = active ? "#fff2c2" : "#ab885e";
  c.fillStyle = active ? "#2a1f33" : "#18101b";
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(0, 0, 8.8, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(0, -4, 1.6, 0, Math.PI * 2);
  c.moveTo(0, -2);
  c.lineTo(0, 5);
  c.moveTo(-3, -1);
  c.lineTo(3, -1);
  c.moveTo(-5, 1);
  c.quadraticCurveTo(0, 10, 5, 1);
  c.stroke();
  c.restore();
}

const targets = {
  orb: [96, 638, 393, 370],
  ring: [582, 639, 369, 362],
  saw: [1045, 641, 383, 363],
} as const;

// The caller has already positioned the local origin at the target's center.
export function target(c: Pen, name: keyof typeof targets, diameter: number) {
  const sheet = sheets.hazards;
  if (!loaded(sheet)) return false;
  const [x, y, w, h] = targets[name];
  const scale = sheet.naturalWidth / 1536;
  c.drawImage(sheet, x * scale, y * scale, w * scale, h * scale,
    -diameter / 2, -diameter / 2, diameter, diameter);
  return true;
}

function teethStrip(sheet: HTMLImageElement, sy: number, sh: number) {
  const scale = sheet.naturalWidth / 1536;
  const sw = Math.round(1524 * scale), ch = Math.round(sh * scale);
  return bake(`teeth:${sy}`, sw, ch, (g) => {
    g.drawImage(sheet, 6 * scale, sy * scale, sw, ch, 0, 0, sw, ch);
    // Retint neon-pink/glossy-red thorns into the reserved warm danger sector (-25% saturation)
    g.globalCompositeOperation = "color";
    g.fillStyle = "#d94b54";
    g.fillRect(0, 0, sw, ch);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(sheet, 6 * scale, sy * scale, sw, ch, 0, 0, sw, ch);
    g.globalCompositeOperation = "source-atop";
    const root = g.createLinearGradient(0, 0, 0, ch);
    root.addColorStop(0, "rgba(217,75,84,0.12)");
    root.addColorStop(0.5, "rgba(74,18,31,0.18)");
    root.addColorStop(1, "rgba(74,18,31,0.72)");
    g.fillStyle = root;
    g.fillRect(0, 0, sw, ch);
  });
}

function ironTeethStrip(h: number) {
  const th = Math.max(24, Math.round(h));
  const span = 240;
  return bake(`iron-teeth-crimson-${th}`, span * 2, (th + 6) * 2, (g) => {
    g.scale(2, 2);
    g.translate(0, 4);
    const inkCol = "#0d060f";
    // Hand-forged triangular blades in large / medium / small rhythm.
    const blades: [number, number, number, number][] = [
      [11, 15, 0.98, -1.2], [25, 13, 0.78, 1.1], [41, 17, 1.0, 0.4], [56, 13, 0.72, -1.4],
      [71, 16, 0.94, 0.9], [86, 14, 0.82, -0.8], [102, 17, 1.0, -0.4], [117, 12, 0.7, 1.3],
      [132, 16, 0.96, 0.7], [148, 15, 0.86, -1.1], [163, 13, 0.74, 0.9], [179, 17, 1.0, -0.5],
      [194, 14, 0.84, 1.2], [209, 15, 0.92, -0.9], [225, 16, 0.97, 0.5],
    ];
    // Back secondary blades in deep blood-crimson so the whole cluster reads as red hazard.
    for (let i = 0; i < blades.length; i++) {
      const [cx, bw, frac, lean] = blades[i];
      const bx = (cx + 8) % span;
      const tipY = th * (1 - frac * 0.72);
      const back = path((p) => poly(p, [
        [bx - bw * 0.48, th + 2], [bx - lean * 0.8, tipY], [bx + bw * 0.48, th + 2],
      ]));
      paint(g, back, "#541322", 2.2, "", inkCol);
    }
    // Primary blades: rich dark crimson body, narrow wine-shadow right facet, crisp chalk upper-left edge.
    for (const [cx, bw, frac, lean] of blades) {
      const half = bw * 0.52;
      const tipX = cx + lean;
      const tipY = th * (1 - frac);
      const blade = path((p) => poly(p, [
        [cx - half, th + 2], [cx - half * 0.55 + lean * 0.35, (th + tipY) * 0.52],
        [tipX, tipY], [cx + half * 0.52 + lean * 0.3, (th + tipY) * 0.54], [cx + half, th + 2],
      ]));
      paint(g, blade, "#961e30", 2.4, "", inkCol);
      g.save();
      g.clip(blade);
      // Narrow deep wine-crimson right shadow facet (~28% of blade width so crimson body dominates).
      g.fillStyle = "#450d1a";
      g.fill(path((p) => poly(p, [[tipX, tipY - 1], [cx + half + 2, th + 3], [cx + half * 0.36, th + 3]])));
      // Crisp narrow chalk upper-left catch-edge (~20% of blade width).
      g.fillStyle = "#eedbe0";
      g.fill(path((p) => poly(p, [[cx - half - 1, th + 2], [tipX, tipY], [cx - half * 0.56 + lean * 0.25, th + 2]])));
      g.restore();
      g.strokeStyle = inkCol;
      g.lineWidth = 2.3;
      g.lineJoin = "round";
      g.stroke(blade);
    }
  });
}

// Clip the final repeat so short teeth and the long beds share a pitch.
// The source tips and bases coincide with the damage rectangle, even when rotated.
export function teeth(c: Pen, ice: boolean, x: number, y: number, w: number, h: number) {
  const sheet = sheets.hazards;
  if (h <= 0) return false;
  if (!ice && h <= 32) {
    const strip = ironTeethStrip(h);
    const span = 240;
    const drawH = Math.max(24, h);
    const drawY = y + h - drawH;
    for (let offset = 0; offset < w; offset += span) {
      const width = Math.min(span, w - offset);
      c.drawImage(strip, 0, 0, width * 2, strip.height, x + offset, drawY - 4, width, drawH + 6);
    }
  } else {
    if (!loaded(sheet)) return false;
    const [sy, sh] = ice ? [217, 180] : [11, 180];
    const scale = sheet.naturalWidth / 1536;
    const span = (h * 1524) / sh;
    const strip = ice ? null : teethStrip(sheet, sy, sh);
    for (let offset = 0; offset < w; offset += span) {
      const width = Math.min(span, w - offset);
      if (strip) {
        c.drawImage(strip, 0, 0, (strip.width * width) / span, strip.height, x + offset, y, width, h);
      } else {
        c.drawImage(sheet, 6 * scale, sy * scale, (1524 * scale * width) / span, sh * scale, x + offset, y, width, h);
      }
    }
  }
  // Ground the spike bed with an irregular 8-12 px hand-cut rock/briar skirt
  const th = BIOME_THEME[roomBiome() ?? (ice ? "freezing" : "beast")];
  const base = y + h + 2;
  const pts: [number, number][] = [[x - 2, base]];
  let cx = x, idx = 0;
  while (cx < x + w) {
    const step = 12 + hash(Math.round(x) + idx * 17, Math.round(y)) * 14;
    const nx = Math.min(x + w + 2, cx + step);
    const mid = (cx + nx) * 0.5;
    const peak = 8 + hash(Math.round(x) + idx * 31, Math.round(y) + 7) * 4;
    const dip = 4.5 + hash(Math.round(x) + idx * 13, Math.round(y) + 19) * 3.5;
    pts.push([mid, base - peak], [nx, base - (nx >= x + w ? 3 : dip)]);
    cx = nx;
    idx++;
  }
  pts.push([x + w + 2, base]);
  const trace = (dy = 0) => {
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(px, py + dy) : c.moveTo(px, py + dy)));
    c.closePath();
  };
  c.save();
  trace(0);
  c.lineWidth = 3;
  c.lineJoin = "round";
  c.strokeStyle = "#08060e";
  c.stroke();
  c.fillStyle = ice ? "#163552" : th.stone;
  c.fill();
  c.clip();
  trace(4);
  c.fillStyle = th.deep;
  c.fill();
  c.strokeStyle = ice ? th.rim : th.mid;
  c.lineWidth = 1.4;
  c.beginPath();
  for (let i = 1; i < pts.length - 2; i += 2) {
    const [px, py] = pts[i], [lx, ly] = pts[i - 1];
    c.moveTo(lx + 1, ly + 0.5);
    c.lineTo(px, py + 1);
  }
  c.stroke();
  c.restore();
  return true;
}

/** One hand-inked forged iron spearhead per retracting trap slot. */
export function spear(c: Pen, x: number, base: number, height: number, warn: boolean) {
  const h = warn ? Math.max(15, Math.round(height * 0.56)) : Math.max(26, Math.round(height + 2));
  const hw = warn ? 6.5 : 8.2;
  const k = cel(`iron-spear-crimson-${h}-${warn ? 1 : 0}`, [-12, -h - 6, 12, 4], (g) => {
    const inkCol = "#0d060f";
    const blade = path((p) => poly(p, [
      [-hw, 1], [-hw * 0.62, -h * 0.45], [0, -h], [hw * 0.58, -h * 0.48], [hw, 1],
    ]));
    paint(g, blade, warn ? "#b33f36" : "#991f32", 2.4, "", inkCol);
    g.save();
    g.clip(blade);
    g.fillStyle = warn ? "#521c18" : "#450d1a";
    g.fill(path((p) => poly(p, [[0, -h - 1], [hw + 2, 2], [hw * 0.34, 2]])));
    g.fillStyle = warn ? "#f2d6a0" : "#eedbe0";
    g.fill(path((p) => poly(p, [[-hw - 1, 1], [0, -h], [-hw * 0.52, 1]])));
    g.restore();
    g.strokeStyle = inkCol;
    g.lineWidth = 2.4;
    g.lineJoin = "round";
    g.stroke(blade);
  });
  if (!k) return false;
  c.save();
  c.translate(x, base);
  stamp(c, k);
  c.restore();
  return true;
}

// Cut positions in the two prop sheets: x, y, width, height.
const gears = {
  pad: ["gear", 23, 62, 294, 59],
  plinth: ["gear", 365, 62, 294, 59],
  vent: ["gear", 704, 72, 298, 38],
  coil: ["gear", 30, 208, 152, 146],
  housing: ["gear", 225, 220, 217, 123],
  handle: ["gear", 484, 184, 56, 194],
  board: ["gear", 580, 220, 260, 122],
  post: ["gear", 908, 176, 62, 209],
  chest0: ["gear", 40, 474, 261, 178],
  chest1: ["gear", 380, 469, 263, 183],
  chest2: ["gear", 722, 418, 263, 234],
  portcullis: ["doors", 91, 17, 166, 374],
  door: ["doors", 328, 17, 144, 371],
  vault: ["doors", 548, 16, 149, 372],
  boulder: ["doors", 766, 23, 186, 185],
  hub: ["doors", 782, 233, 148, 149],
  leaf: ["doors", 31, 420, 284, 72],
  sealLeaf: ["doors", 347, 422, 279, 69],
  lintel: ["doors", 654, 410, 338, 81],
  lampRed: ["doors", 47, 513, 93, 154],
  lampTeal: ["doors", 191, 513, 93, 154],
  rail: ["doors", 323, 573, 507, 44],
  stop: ["doors", 863, 521, 111, 139],
} as const satisfies Record<string, readonly [Sheet, number, number, number, number]>;
export type Gear = keyof typeof gears;

/** A prop standing on `base`, centred on `x`. Without a height it keeps its drawn proportions. */
export function gear(c: Pen, name: Gear, x: number, base: number, width: number, height?: number) {
  const [from, sx, sy, sw, sh] = gears[name];
  const sheet = sheets[from];
  if (!loaded(sheet)) return false;
  const tall = height ?? (width * sh) / sw;
  c.drawImage(sheet, sx, sy, sw, sh, x - width / 2, base - tall, width, tall);
  return true;
}

/** Fill a length with a prop at its own proportions. The last run is cut from the start of the drawing. */
export function gearRun(c: Pen, name: Gear, x: number, y: number, width: number, height: number) {
  const [from, sx, sy, sw, sh] = gears[name];
  const sheet = sheets[from];
  if (!loaded(sheet)) return false;
  const span = (height * sw) / sh;
  // Measured from the far end, so the drawing's right-hand edge always survives the cut
  for (let end = width; end > 0.5; end -= span) {
    const run = Math.min(span, end);
    const cut = (sw * run) / span;
    c.drawImage(sheet, sx + sw - cut, sy, cut, sh, x + end - run, y, run + 0.4, height);
  }
  return true;
}
