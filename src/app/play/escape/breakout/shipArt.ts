import { loaded, type Pen } from "../cel";
import { makeOffscreenCanvas, pool } from "../prisonArt";
import { clamp, type Run } from "./run";
import { path, unit, type V } from "./shotArt";

/*
 * The seized Marine warship: at anchor behind the pier through the last fight, alongside once the gates are won,
 * and away with everybody on deck. The whole ending is timed from here, in seconds since it began,
 * so the leaps and the landings can never disagree about where the ship is.
 */
const SCENE = 3.8, SAIL = 2.6;
/** Seconds into the ending, or -1 before it. It holds its last moment behind the results. */
export const sceneTime = (g: Run) => (g.ending ? SCENE - Math.max(0, g.ending) : -1);
/** When each of them jumps, and how long they are in the air. The hero is always last. */
export const FLIGHT = 0.68, heroGo = 1.72;
export const crewGo = (i: number) => 0.6 + (5 - i) * 0.17;

type Berth = { x: number; y: number; tilt: number; pace: number; far: number; scale: number };
const berths = new WeakMap<Run, Berth>();
/** Apply the same perspective to a jumper and the deck they land on. */
export const deckScale = (g: Run) => 0.82 * (berths.get(g)?.scale ?? 1);
const soft = (k: number) => { const u = unit(k); return u * u * (3 - 2 * u); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Where the ship lies this frame, in world units. Call it before anyone asks for a seat. */
export function moor(g: Run, w: number, t: number): Berth {
  const s = sceneTime(g), beat = t + Math.max(0, s), away = Math.max(0, s - SAIL);
  // At anchor it drifts a little slower than the pier. Then it comes alongside.
  const anchor = 8158 + g.camX * 0.1 + Math.sin(t * 0.2) * 18;
  const scale = Math.min(1, w / 520);
  // Accelerate in world space. The camera follows at the bow when the screen is narrow.
  const side = clamp(g.x + 125 + away * away * 230, g.camX + 240 * scale, g.camX + w - 250 * scale);
  const b = {
    scale,
    x: mix(anchor, side, s < 0 ? 0 : soft(s / 0.8)),
    y: 542 + Math.sin(beat * 1.4) * 3,
    tilt: Math.sin(beat * 1.1) * 0.008 - soft(away / 0.6) * 0.035,
    far: s < 0 ? 1 : 1 - soft(s / 0.7),
    pace: s < 0 ? 0 : soft(away / 0.7),
  };
  berths.set(g, b);
  return b;
}
/** The swell it floats on, between the hull and the pier. */
export function swell(c: Pen, x: number, w: number, floor: number, t: number) {
  const crest = (p: Path2D, y: number, k: number) => {
    p.moveTo(x, floor);
    for (let i = 0; i <= w; i += 12) p.lineTo(x + i, y + Math.sin((x + i) * 0.03 * k + t * 1.6 * k) * 2.2 + Math.sin((x + i) * 0.011 - t) * 1.6);
    p.lineTo(x + w, floor);
    p.closePath();
  };
  c.fillStyle = "#3f86a6";
  c.fill(path((p) => crest(p, floor - 13, 1)));
  c.fillStyle = "#17425f";
  c.fill(path((p) => crest(p, floor - 10.5, 1)));
  c.fillStyle = "#0e2c45";
  c.fill(path((p) => crest(p, floor - 5, 1.3)));
}
// Coordinates on the 1150 × 720 ship drawing. The origin travels along the waterline.
const SCALE = 0.42, CENTER = 575, WATER = 626;
const stations = [273, 412, 478, 544, 702, 852];

/** Same landing marks for the cutscenes and the playable pier. The hero stands on the forecastle. */
export function deckSpot(i: number): V {
  const bow = i === stations.length;
  return [((bow ? 1060 : stations[i]) - CENTER) * SCALE, ((bow ? 395 : 518) - WATER) * SCALE];
}

export function seat(g: Run, i: number): V {
  const b = berths.get(g) ?? moor(g, 960, g.time), [x, y] = deckSpot(i);
  return [b.x + (x * Math.cos(b.tilt) - y * Math.sin(b.tilt)) * b.scale, b.y + (x * Math.sin(b.tilt) + y * Math.cos(b.tilt)) * b.scale];
}

export type ShipArt = { hull: HTMLImageElement; spray: HTMLImageElement };

export function loadShipArt(): ShipArt {
  function sheet(name: string) {
    const image = new Image();
    image.decoding = "async";
    image.src = `/arcade/escape/story/${name}.webp`;
    return image;
  }
  return { hull: sheet("warship"), spray: sheet("wake") };
}

// Only the distant ship wears the rain haze. Bake it once at the size needed behind the fight.
const mist = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
function inRain(img: HTMLImageElement) {
  const cached = mist.get(img);
  if (cached) return cached;
  const layer = makeOffscreenCanvas(920, 576), g = layer?.getContext("2d");
  if (!layer || !g) return img;
  g.drawImage(img, 0, 0, layer.width, layer.height);
  g.globalCompositeOperation = "source-atop";
  const veil = g.createLinearGradient(0, 0, 0, layer.height);
  veil.addColorStop(0, "#28255188");
  veil.addColorStop(1, "#164472aa");
  g.fillStyle = veil;
  g.fillRect(0, 0, layer.width, layer.height);
  mist.set(img, layer);
  return layer;
}

/** The signal streams aft. Its free end rises as the ship gathers speed. */
function pennant(c: Pen, t: number, pace: number, far: number) {
  const length = 94 + pace * 30, phase = Math.floor(t * 12) * 0.55;
  c.save();
  c.translate(608, 16);
  c.strokeStyle = "#301d27";
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, -47);
  c.stroke();
  c.fillStyle = "#e9a464";
  c.fillRect(-1, -47, 2, 47);
  const edge = (i: number) => (i / 12) * (14 - 20 * pace + Math.sin(phase - i * 0.51) * 14);
  c.beginPath();
  for (let i = 0; i <= 12; i++) c.lineTo(-length * i / 12, -43 + edge(i));
  c.lineTo(-length * 0.72, -29 + edge(9));
  for (let i = 12; i >= 0; i--) c.lineTo(-length * i / 12, -14 + edge(i));
  c.closePath();
  c.lineWidth = 2.2;
  c.lineJoin = "round";
  c.stroke();
  const silk = c.createLinearGradient(0, 0, -length, 0);
  for (let i = 0; i <= 12; i++) {
    const fold = Math.cos(phase - i * 0.51);
    silk.addColorStop(i / 12, `hsl(355 67% ${35 + fold * 11 - far * 10}%)`);
  }
  c.fillStyle = silk;
  c.fill();
  c.beginPath();
  for (let i = 0; i <= 12; i++) c.lineTo(-length * i / 12, -42 + edge(i));
  c.lineWidth = 1.8;
  c.strokeStyle = "#ffb37e9c";
  c.stroke();
  c.restore();
}

/** The crew is painted between the rigging and the near gunwale. All callbacks use world coordinates. */
export function drawShip(c: Pen, art: ShipArt, b: Berth, t: number, aboard: () => void, atBow: () => void) {
  const { hull } = art;
  if (!loaded(hull)) return;
  const place = () => {
    c.save();
    c.translate(b.x, b.y);
    c.rotate(b.tilt);
    c.scale(SCALE * b.scale, SCALE * b.scale);
    c.translate(-CENTER, -WATER);
    c.imageSmoothingQuality = "high";
  };
  place();
  pennant(c, t, b.pace, b.far);
  if (b.far < 1) c.drawImage(hull, 0, 0, 1150, 720);
  if (b.far > 0) {
    const alpha = c.globalAlpha;
    c.globalAlpha *= b.far;
    c.drawImage(inRain(hull), 0, 0, 1150, 720);
    c.globalAlpha = alpha;
  }
  for (const x of [58, 168]) {
    const radius = 31 + 3 * Math.sin(t * 4 + x);
    pool(c, x, 358, radius, radius, "#ffac4466");
  }
  c.restore();
  aboard();
  place();
  if (!b.far) {
    // Cover the soles without repainting the shrouds behind the crew.
    c.save();
    c.beginPath();
    c.rect(240, 514, 680, 42);
    c.clip();
    c.drawImage(hull, 0, 0, 1150, 720);
    c.restore();
  }
  // Twelve drawings, with the stern trailing the bow by half a cycle.
  if (art.spray.naturalWidth && b.pace > 0) {
    c.globalAlpha *= b.pace;
    const frame = Math.floor(t * 15) % 12;
    const foam = (i: number, x: number, width: number) => {
      c.drawImage(art.spray, (i % 3) * 256, Math.floor(i / 3) * 102, 256, 102, x, WATER - width * 0.35, width, width * 0.4);
    };
    foam(frame, 825, 300);
    foam((frame + 6) % 12, -148, 250);
  }
  c.restore();
  atBow();
}
