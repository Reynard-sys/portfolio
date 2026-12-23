import { loadHero } from "./gearFive";
import type { Pen } from "./cel";
import { BOSS_CONFIGS } from "./bosses";

export function loadPrisonArt() {
  const load = (name: string) => {
    const image = new Image();
    image.src = `/arcade/escape/${name}.webp`;
    return image;
  };
  const sunny = new Image();
  sunny.src = "/images/thousand-sunny.png";
  return {
    sunny,
    hero: loadHero(),
    keepers: load("keepers"),
    dock: load("dock"),
    pumps: load("pumps"),
    crown: load("crown"),
    props: load("props"),
    hardware: load("hardware"),
    sailors: load("crew"),
    masonry: load("stone"),
    chambers: BOSS_CONFIGS.map(({ id }) => load(id)),
  };
}

export type PrisonArt = ReturnType<typeof loadPrisonArt>;

// Tight cells in native sheet pixels. Detail crops reuse the same ink as
// their parent object so the moving portions stay registered.
const frames = {
  bell: ["props", 53, 23, 223, 284],
  lantern: ["props", 386, 17, 174, 288],
  meat: ["props", 628, 107, 295, 146],
  weeds: ["props", 954, 55, 296, 234],
  pennant: ["props", 48, 335, 254, 299],
  crystal: ["props", 366, 326, 212, 289],
  compass: ["props", 665, 326, 246, 291],
  cage: ["props", 990, 326, 223, 295],
  plinth: ["props", 38, 666, 253, 215],
  gem: ["props", 378, 633, 188, 250],
  arrow: ["props", 638, 702, 293, 129],
  corbel: ["props", 962, 662, 267, 227],
  cap: ["props", 1180, 663, 48, 79],
  salt: ["props", 26, 907, 283, 314],
  cauldron: ["props", 361, 909, 223, 308],
  column: ["props", 690, 906, 170, 316],
  chain: ["props", 376, 910, 35, 95],
  spring: ["props", 949, 972, 282, 233],
  coil: ["props", 995, 1056, 198, 99],
  piston: ["props", 950, 973, 280, 84],
  sluice: ["hardware", 839, 972, 393, 149],
  grate: ["hardware", 839, 972, 393, 149],
} as const;

export function sprite(c: Pen, art: PrisonArt, name: keyof typeof frames, x: number, y: number, w: number, h: number) {
  const [sheet, sx, sy, sw, sh] = frames[name];
  const img = art[sheet];
  if (!img.naturalWidth) return false;
  c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  return true;
}

export function sailor(c: Pen, art: PrisonArt, i: number, x: number, y: number, height: number) {
  const image = art.sailors;
  if (!image.naturalWidth) return;
  const w = image.naturalWidth / 6,
    h = image.naturalHeight;
  c.drawImage(
    image,
    (i + 0.018) * w,
    h * 0.20,
    w * 0.96,
    h * 0.65,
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
