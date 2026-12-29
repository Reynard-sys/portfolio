import type { Pen } from "../cel";
import { BIOME_THEME } from "./architecture";
import type { Run } from "./run";
import type { Biome } from "./world";

const LW = 160;
const LH = 90;
const VW = 240;
const VH = 136;
const MIN_LUM = 0.84;
const MAX_AMBIENTS = 6;

const ambients = new Map<string, HTMLCanvasElement>();
let scratch: HTMLCanvasElement | null = null;

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  if (Number.isNaN(n)) return [255, 240, 220];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lum(c: readonly [number, number, number]) {
  return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
}

/** Bake one matte biome multiply plate (optionally folded with the corner vignette) at logical screen size for 1:1 blits. */
function ambientPlate(biome: Biome, openSky: boolean, w: number, h: number, withVignette: boolean): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const pw = Math.min(1280, Math.max(LW, Math.round(w)));
  const ph = Math.min(720, Math.max(LH, Math.round(h)));
  const key = `${biome}:${openSky ? 1 : 0}:${withVignette ? 1 : 0}:${pw}x${ph}`;
  let el = ambients.get(key);
  if (el) {
    ambients.delete(key);
    ambients.set(key, el);
    return el;
  }
  scratch ??= document.createElement("canvas");
  if (scratch.width !== VW || scratch.height !== VH) {
    scratch.width = VW;
    scratch.height = VH;
  }
  const sv = scratch.getContext("2d", { alpha: false });
  if (!sv) return null;
  const th = BIOME_THEME[biome];
  const hz = rgb(th.haze);
  const rm = rgb(th.rim);
  const peak = Math.max(1, hz[0], hz[1], hz[2]);
  const sat = openSky ? 0.16 : 0.28;
  const base: [number, number, number] = [0, 1, 2].map((i) => {
    const hue = (hz[i] / peak) * 255 * 0.65 + rm[i] * 0.35;
    return 255 * (1 - sat) + hue * sat;
  }) as [number, number, number];

  const liftTo = (target: number): [number, number, number] => {
    const k = Math.max(MIN_LUM, target) / Math.max(0.01, lum(base));
    const out: [number, number, number] = [
      Math.min(255, Math.round(base[0] * k)),
      Math.min(255, Math.round(base[1] * k)),
      Math.min(255, Math.round(base[2] * k)),
    ];
    const got = lum(out);
    if (got < target) {
      const f = (target - got) / Math.max(0.01, 1 - got);
      out[0] = Math.round(out[0] + (255 - out[0]) * f);
      out[1] = Math.round(out[1] + (255 - out[1]) * f);
      out[2] = Math.round(out[2] + (255 - out[2]) * f);
    }
    return out;
  };

  const hi = liftTo(openSky ? 0.99 : 0.97);
  const lo = liftTo(openSky ? 0.94 : 0.88);
  const grad = sv.createLinearGradient(0, 0, VW, VH);
  grad.addColorStop(0, `rgb(${hi[0]},${hi[1]},${hi[2]})`);
  grad.addColorStop(1, `rgb(${lo[0]},${lo[1]},${lo[2]})`);
  sv.globalAlpha = 1;
  sv.fillStyle = grad;
  sv.fillRect(0, 0, VW, VH);
  if (withVignette) {
    sv.save();
    sv.globalAlpha = openSky ? 0.28 : 1;
    sv.scale(1, VH / VW);
    const vg = sv.createRadialGradient(120, 116, 58, 120, 120, 152);
    vg.addColorStop(0, "rgba(3,2,8,0)");
    vg.addColorStop(0.55, "rgba(3,2,8,.06)");
    vg.addColorStop(1, "rgba(3,2,8,.36)");
    sv.fillStyle = vg;
    sv.fillRect(0, 0, VW, VW);
    sv.restore();
  }

  el = document.createElement("canvas");
  el.width = pw;
  el.height = ph;
  const v = el.getContext("2d", { alpha: false });
  if (!v) return null;
  v.drawImage(scratch, 0, 0, pw, ph);
  if (ambients.size >= MAX_AMBIENTS) {
    ambients.delete(ambients.keys().next().value!);
  }
  ambients.set(key, el);
  return el;
}

export function warmLight(biome: Biome, openSky: boolean, w: number, h: number) {
  ambientPlate(biome, openSky, w, h, true);
}

/**
 * Unify the finished world in matte cel style with a gentle biome multiply plate.
 * No pale discs, radial gradients, blur, or additive glow passes over lamps and ink.
 */
export function drawLight(
  c: Pen,
  g: Run,
  _heroX: number,
  _heroY: number,
  _viewX: number,
  _viewY: number,
  w: number,
  h: number,
  _t: number,
  _reduce: boolean,
  withVignette = false,
) {
  if (g.veil >= 0.99) return;
  const plate = ambientPlate(g.zone.biome, Boolean(g.zone.openSky), w, h, withVignette);
  if (!plate) return;
  c.save();
  c.globalCompositeOperation = "multiply";
  c.globalAlpha = 1;
  if (plate.width === w && plate.height === h) c.drawImage(plate, 0, 0);
  else c.drawImage(plate, 0, 0, w, h);
  c.restore();
}
