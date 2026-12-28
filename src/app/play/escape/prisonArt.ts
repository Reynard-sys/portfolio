import { loadHero } from "./gearFive";
import { loaded, type Pen } from "./cel";
import { BOSS_CONFIGS } from "./bosses";

function makeImage(src?: string) {
  const image = new Image();
  image.decoding = "async";
  if (src) {
    image.src = src;
    if (typeof image.decode === "function") {
      image.decode().catch(() => {});
    }
  }
  return image;
}

export function loadPrisonArt(campaign = false) {
  const load = (name: string) => makeImage(`/arcade/escape/${name}.webp`);
  // Boss chambers & upper galleries are loaded lazily on demand to avoid
  // decoding ~30 MB of unused RGBA backgrounds during initial startup.
  const chamberSrcs = BOSS_CONFIGS.map(({ id }) => `/arcade/escape/${id}.webp`);
  const chambers = BOSS_CONFIGS.map(() => makeImage());
  const pumps = makeImage();
  const crown = makeImage();
  const onLoadCallbacks = new Set<() => void>();

  const attachOnLoad = (img: HTMLImageElement) => {
    img.onload = () => {
      for (const cb of onLoadCallbacks) cb();
    };
  };

  const ensureSrc = (img: HTMLImageElement, src: string) => {
    if (img.dataset.requested) return;
    img.dataset.requested = "1";
    attachOnLoad(img);
    img.src = src;
    if (typeof img.decode === "function") {
      img.decode().catch(() => {});
    }
  };

  const art = {
    sunny: makeImage(campaign ? undefined : "/images/thousand-sunny.png"),
    hero: loadHero(campaign ? "straw-hat" : "gear-five"),
    keepers: load("keepers"),
    dock: campaign ? makeImage() : load("dock"),
    pumps,
    crown,
    props: load("props"),
    hardware: load("hardware"),
    // Only the retired game draws these, and it paints flat stone when they are blank.
    sailors: makeImage(),
    masonry: makeImage(),
    chambers,
    ensureChamber(index: number) {
      const clamped = Math.max(0, Math.min(chamberSrcs.length - 1, index));
      ensureSrc(chambers[clamped], chamberSrcs[clamped]);
      return chambers[clamped];
    },
    ensureScene(scene: "pumps" | "crown") {
      ensureSrc(scene === "pumps" ? pumps : crown, `/arcade/escape/${scene}.webp`);
      return scene === "pumps" ? pumps : crown;
    },
    onAssetLoad(cb: () => void) {
      onLoadCallbacks.add(cb);
      return () => {
        onLoadCallbacks.delete(cb);
      };
    },
  };

  // Wire onload notifications on eagerly loaded core sheets.
  for (const img of [art.sunny, ...art.hero, art.keepers, art.dock, art.props, art.hardware]) {
    attachOnLoad(img);
  }
  // Eagerly fetch chamber 0 (Anchorworks / Blugori) since it's the first arena.
  if (!campaign) art.ensureChamber(0);

  return art;
}

export type PrisonArt = ReturnType<typeof loadPrisonArt>;

// Tight cells in native sheet pixels. Detail crops reuse the same ink as
// their parent object so the moving portions stay registered.
const frames = {
  dockCrates: ["hardware", 449, 102, 370, 281],
  beacon: ["hardware", 970, 2, 145, 403],
  cog: ["hardware", 8, 451, 398, 350],
  arch: ["hardware", 441, 420, 382, 399],
  bars: ["hardware", 865, 421, 374, 394],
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
  saw: ["hardware", 24, 838, 360, 364],
  shrine: ["hardware", 458, 834, 344, 384],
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
  const size = kind === "radial" ? 128 : 128;
  const el = makeOffscreenCanvas(kind === "y" ? 1 : size, kind === "x" ? 1 : size);
  const g = el?.getContext("2d");
  if (!g || !el) return;
  const half = size * 0.5;
  const gradient =
    kind === "radial"
      ? g.createRadialGradient(half, half, 0, half, half, half)
      : g.createLinearGradient(0, 0, kind === "x" ? size : 0, kind === "y" ? size : 0);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  if (kind === "radial") {
    g.beginPath();
    g.arc(half, half, half, 0, Math.PI * 2);
    g.clip();
  }
  g.fillStyle = gradient;
  g.fillRect(0, 0, el.width, el.height);
  ramps.set(key, el);
  return el;
}

function transparentStop(color: string): string {
  if (color.startsWith("#")) return color.slice(0, 7) + "00";
  if (color.startsWith("rgba(")) return color.replace(/,\s*[^,)]+\)$/, ", 0)");
  if (color.startsWith("rgb(")) return color.replace(/^rgb\(/, "rgba(").replace(/\)$/, ", 0)");
  return "rgba(0,0,0,0)";
}

// Fixed palette, cached at a single resolution. Even dense spray only
// issues a scaled blit per particle. The caller controls opacity and blend.
const halos = new Map<string, HTMLCanvasElement>();
export function pool(c: Pen, x: number, y: number, width: number, height: number, color: string) {
  let image = halos.get(color);
  if (!image) {
    if (halos.size > 160) halos.clear();
    image = ramp("radial", [
      [0, color],
      [1, transparentStop(color)],
    ]);
    if (!image) return;
    halos.set(color, image);
  }
  c.drawImage(image, x - width, y - height, width * 2, height * 2);
}

// Bake the directional arrow + its soft drop-shadow ONCE so runtime rendering
// never invokes expensive Canvas2D shadowBlur on every lamp/signpost.
const arrowCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
function getBakedArrow(art: PrisonArt): HTMLCanvasElement | null {
  const img = art.props;
  if (!loaded(img)) return null;
  let cached = arrowCache.get(img);
  if (cached) return cached;
  const pad = 10;
  const w = 76, h = 32;
  const scale = 2;
  const el = makeOffscreenCanvas((w + pad * 2) * scale, (h + pad * 2) * scale);
  const g = el?.getContext("2d");
  if (!el || !g) return null;
  g.scale(scale, scale);
  g.shadowColor = "#060b16df";
  g.shadowOffsetY = 3;
  g.shadowBlur = 5;
  const [, sx, sy, sw, sh] = frames.arrow;
  g.drawImage(img, sx, sy, sw, sh, pad, pad, w, h);
  arrowCache.set(img, el);
  return el;
}

export function arrow(c: Pen, art: PrisonArt, direction: number) {
  c.save();
  c.scale(direction, 1);
  const baked = getBakedArrow(art);
  if (baked) {
    c.drawImage(baked, -48, -26, 96, 52);
  } else {
    c.fillStyle = "#ffda74";
    c.font = "bold 26px sans-serif";
    c.fillText("➜", -11, 8);
  }
  c.restore();
}
