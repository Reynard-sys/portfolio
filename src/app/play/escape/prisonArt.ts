import type { Pen } from "./cel";
import { BOSS_CONFIGS } from "./bosses";

export function loadPrisonArt() {
  const load = (name: string) => {
    const image = new Image();
    image.src = `/arcade/${name}.webp`;
    return image;
  };
  return {
    art: load("prison"),
    flagstone: load("flagstone"),
    provisions: load("provisions"),
    fittings: load("dock-fittings"),
    machinery: load("prison-machinery"),
    sailors: load("sailors"),
    masonry: load("masonry"),
    rigging: load("rigging"),
    ironwork: load("ironwork"),
    chambers: BOSS_CONFIGS.map((_, i) => load(i === 6 ? "tribunal" : `arena-${i}`)),
  };
}

export type PrisonArt = ReturnType<typeof loadPrisonArt>;

// Source rectangles in the original 1536 x 1024 atlases. Expressing them
// independently of export resolution keeps adjacent sprites out of the crop.
const frames = {
  bell: ["provisions", 60, 10, 406, 495],
  lantern: ["provisions", 625, 3, 278, 502],
  meat: ["provisions", 1020, 143, 501, 273],
  weeds: ["provisions", 6, 601, 506, 391],
  pennant: ["provisions", 543, 506, 451, 517],
  crystal: ["provisions", 1087, 506, 369, 511],
  compass: ["fittings", 54, 6, 412, 515],
  cage: ["fittings", 570, 1, 399, 531],
  plinth: ["fittings", 1042, 126, 473, 386],
  gem: ["fittings", 108, 541, 305, 462],
  arrow: ["fittings", 512, 657, 511, 232],
  corbel: ["fittings", 1026, 590, 506, 403],
  cap: ["fittings", 1455, 597, 68, 109],
  salt: ["machinery", 5, 14, 497, 529],
  cauldron: ["machinery", 562, 4, 418, 550],
  column: ["machinery", 1161, 5, 291, 546],
  sluice: ["machinery", 13, 678, 479, 254],
  grate: ["machinery", 516, 716, 508, 168],
  spring: ["machinery", 1040, 660, 494, 289],
  coil: ["machinery", 1072, 787, 434, 98],
  piston: ["machinery", 1054, 660, 472, 129],
  chain: ["machinery", 579, 19, 52, 146],
} as const;

export function sprite(c: Pen, art: PrisonArt, name: keyof typeof frames, x: number, y: number, w: number, h: number) {
  const [sheet, sx, sy, sw, sh] = frames[name];
  const img = art[sheet];
  if (!img.naturalWidth) return false;
  const dx = img.naturalWidth / 1536,
    dy = img.naturalHeight / 1024;
  c.drawImage(img, sx * dx, sy * dy, sw * dx, sh * dy, x, y, w, h);
  return true;
}

export function sailor(c: Pen, art: PrisonArt, i: number, x: number, y: number, height: number) {
  const image = art.sailors;
  if (!image.naturalWidth) return;
  const w = image.naturalWidth / 6,
    h = image.naturalHeight;
  c.drawImage(
    image,
    (i + 0.035) * w,
    h * 0.19,
    w * 0.93,
    h * 0.68,
    x - height * 0.38,
    y - height,
    height * 0.76,
    height,
  );
}

export function makeOffscreenCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const el = document.createElement("canvas");
  el.width = Math.max(1, Math.round(w));
  el.height = Math.max(1, Math.round(h));
  return el;
}

// Bake only palette and shape. Position, extent and animated intensity never enter the cache.
export type Stops = readonly (readonly [number, string])[];
const ramps = new Map<string, HTMLCanvasElement>();
export function ramp(kind: "x" | "y" | "radial", stops: Stops) {
  const key = kind + stops.join("|");
  const cached = ramps.get(key);
  if (cached) return cached;
  const el = makeOffscreenCanvas(kind === "y" ? 1 : 192, kind === "x" ? 1 : 192);
  const g = el?.getContext("2d");
  if (!g || !el) return;
  const gradient =
    kind === "radial"
      ? g.createRadialGradient(96, 96, 0, 96, 96, 96)
      : g.createLinearGradient(0, 0, kind === "x" ? 192 : 0, kind === "y" ? 192 : 0);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  if (kind === "radial") {
    g.beginPath();
    g.arc(96, 96, 96, 0, Math.PI * 2);
    g.clip();
  }
  g.fillStyle = gradient;
  g.fillRect(0, 0, el.width, el.height);
  ramps.set(key, el);
  return el;
}

// Fixed palette, cached at a single resolution. Even dense spray only
// issues a scaled blit per particle. The caller controls opacity and blend.
const halos = new Map<string, HTMLCanvasElement>();
export function pool(c: Pen, x: number, y: number, width: number, height: number, color: string) {
  let image = halos.get(color);
  if (!image) {
    image = ramp("radial", [
      [0, color],
      [1, color.slice(0, 7) + "00"],
    ]);
    if (!image) return;
    halos.set(color, image);
  }
  c.drawImage(image, x - width, y - height, width * 2, height * 2);
}

export function arrow(c: Pen, art: PrisonArt, direction: number) {
  c.save();
  c.scale(direction, 1);
  c.shadowColor = "#060b16df";
  c.shadowOffsetY = 3;
  c.shadowBlur = 5;
  if (!sprite(c, art, "arrow", -38, -16, 76, 32)) {
    c.fillStyle = "#ffda74";
    c.font = "bold 26px sans-serif";
    c.fillText("➜", -11, 8);
  }
  c.restore();
}
