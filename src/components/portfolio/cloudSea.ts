import { getCanvasDpr } from "@/lib/perfProfile";

/**
 * The clouds between the festival and the open sky. Every cloud is whole and drawn at its own
 * depth, so there is no band with an edge: the camera climbs into them and out of the top.
 *
 * Heights are in screens. The camera starts at 0 and stops at TOP.
 */
const DECK_FROM = 0.95;
const DECK_TO = 2.75;
export const TOP = 3.75;
/** Here the clouds fill the whole screen, so what is behind them can change unseen. */
export const HIDDEN = (DECK_FROM + DECK_TO) / 2;

export interface Light {
  x: number;
  y: number;
  /** Reach of the glow. */
  r: number;
}

export interface CloudSea {
  /** Lights are the lanterns: they warm the clouds around them. */
  draw: (cam: number, lights: Light[]) => void;
  clear: () => void;
}

type Art = HTMLImageElement[];
const loaded = new Map<boolean, Promise<Art | null>>();

/** a and c are dense heaps, b a long bank, d a loose one, mist is out of focus. */
export function loadClouds(night: boolean) {
  let art = loaded.get(night);
  if (!art) {
    art = Promise.all(
      ["a", "c", "b", "d", "mist"].map(async (name) => {
        const img = new Image();
        img.src = `/textures/cloud-${name}${night ? "-night" : ""}.webp`;
        await img.decode();
        return img;
      })
    ).catch(() => {
      loaded.delete(night);
      return null;
    });
    loaded.set(night, art);
  }
  return art;
}

/** The lowest solid part of the clouds, in screens from the top. The page may not show above it. */
export const cloudFoot = (cam: number) => 0.5 + cam - DECK_FROM;

interface Puff {
  img: HTMLImageElement;
  /** Centre across the screen, 0 to 1. */
  x: number;
  alt: number;
  /** How fast it goes by: 1 is the deck, more is nearer. */
  near: number;
  /** Width in px. */
  w: number;
  flip: boolean;
}

function scatter(art: Art, w: number, h: number) {
  // The same sky every time, so the way down passes the clouds of the way up
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const [a, c, b, d, mist] = art;
  const size = Math.min(1180, Math.max(430, w * 0.56, h * 0.62));
  const deck: Puff[] = [];
  const step = (size * 0.36) / w;
  const rows = Math.max(7, Math.ceil(((DECK_TO - DECK_FROM) * h) / (size * 0.27)));
  // Highest first: each row's bright crowns stand in front of the shaded feet above it
  for (let row = 0; row <= rows; row++) {
    const rim = row === 0 || row === rows;
    for (let x = -0.1 - step * (row % 2 ? 0.5 : 0); x < 1.1 + step; x += step) {
      const tall = rnd() > 0.62;
      deck.push({
        img: tall ? c : a,
        x: x + (rnd() - 0.5) * step * 0.35,
        alt: DECK_TO - (row / rows) * (DECK_TO - DECK_FROM) + (rnd() - 0.5) * (rim ? 0.05 : 0.09),
        near: rim ? 1 : 0.96 + rnd() * 0.1,
        w: size * (tall ? 0.8 : 1) * (0.88 + rnd() * 0.24),
        flip: rnd() > 0.5,
      });
    }
  }
  const far: Puff[] = [
    { img: d, x: 0.2, alt: DECK_TO + 0.62, near: 0.8, w: size * 0.8, flip: false },
    { img: b, x: 0.86, alt: DECK_TO + 0.42, near: 0.86, w: size * 0.9, flip: true },
    { img: d, x: 0.78, alt: DECK_FROM - 0.42, near: 1.12, w: size * 0.8, flip: true },
    { img: b, x: 0.1, alt: DECK_FROM - 0.3, near: 1.1, w: size * 0.9, flip: false },
  ];
  // Mist close to the camera. It is soft and thin, so a lantern behind it stays whole.
  const front: Puff[] = [
    [0.86, 1.15, 1.5, 1.5],
    [0.12, 1.4, 1.6, 1.6],
    [0.6, 1.72, 1.45, 1.7],
    [0.2, 1.98, 1.55, 1.6],
    [0.92, 2.2, 1.6, 1.5],
    [0.36, 2.55, 1.7, 1.5],
  ].map(([x, alt, near, k], i) => ({ img: mist, x, alt, near, w: size * k, flip: i % 2 > 0 }));
  return { deck, far, front };
}

export function cloudSea(behind: HTMLCanvasElement, before: HTMLCanvasElement, art: Art, night: boolean): CloudSea {
  const back = behind.getContext("2d");
  const fore = before.getContext("2d");
  let w = 0;
  let h = 0;
  let sky: ReturnType<typeof scatter> | null = null;

  const fit = () => {
    if (behind.clientWidth === w && behind.clientHeight === h && sky) return;
    w = behind.clientWidth;
    h = behind.clientHeight;
    const dpr = getCanvasDpr(1.5);
    for (const g of [back, fore]) {
      if (!g) continue;
      g.canvas.width = Math.round(w * dpr);
      g.canvas.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    sky = scatter(art, w, h);
  };

  const put = (g: CanvasRenderingContext2D, p: Puff, cam: number) => {
    const high = p.w * (p.img.naturalHeight / p.img.naturalWidth);
    const rel = (cam - p.alt) * p.near;
    const y = (0.5 + rel) * h;
    if (y + high / 2 < 0 || y - high / 2 > h) return;
    // Near clouds part around the camera as they go by
    const x = (p.x + (p.x - 0.5) * (rel + 0.5) * (p.near - 1) * 0.7) * w;
    if (x + p.w / 2 < 0 || x - p.w / 2 > w) return;
    if (!p.flip) return g.drawImage(p.img, x - p.w / 2, y - high / 2, p.w, high);
    g.save();
    g.translate(x, y);
    g.scale(-1, 1);
    g.drawImage(p.img, -p.w / 2, -high / 2, p.w, high);
    g.restore();
  };

  /** Warm light, only where there is cloud to catch it. */
  const shine = (g: CanvasRenderingContext2D, lights: Light[], strength: number) => {
    g.globalCompositeOperation = "source-atop";
    for (const { x, y, r } of lights) {
      const glow = g.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, `rgba(255, 226, 150, ${strength})`);
      // Rose, not orange, towards the edge: orange turns the blue night clouds grey
      glow.addColorStop(0.4, night ? `rgba(255, 136, 122, ${strength * 0.5})` : `rgba(255, 196, 128, ${strength * 0.5})`);
      glow.addColorStop(1, night ? "rgba(214, 90, 170, 0)" : "rgba(255, 170, 120, 0)");
      g.fillStyle = glow;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = "source-over";
  };

  return {
    draw(cam, lights) {
      if (!back || !fore) return;
      fit();
      back.clearRect(0, 0, w, h);
      fore.clearRect(0, 0, w, h);
      if (!sky || cam <= 0 || cam >= TOP) return;
      sky.far.slice(0, 2).forEach((p) => put(back, p, cam));
      // Solid behind the puffs. Both ends stay hidden inside the outermost rows.
      const top = Math.max(0, (0.5 + cam - DECK_TO) * h);
      const foot = Math.min(h, cloudFoot(cam) * h);
      if (foot > top) {
        back.fillStyle = night ? "#2b2f86" : "#f3a5bd";
        back.fillRect(0, top, w, foot - top);
      }
      sky.deck.forEach((p) => put(back, p, cam));
      sky.far.slice(2).forEach((p) => put(back, p, cam));
      sky.front.forEach((p) => put(fore, p, cam));
      // Many lanterns share the light, or the clouds would burn out
      const each = 1 / Math.sqrt(Math.max(1, lights.length / 2));
      shine(back, lights, (night ? 0.62 : 0.5) * each);
      shine(fore, lights, (night ? 0.7 : 0.55) * each);
    },
    clear() {
      back?.clearRect(0, 0, w, h);
      fore?.clearRect(0, 0, w, h);
    },
  };
}
