import * as THREE from "three";
import type { RenderTracker } from "./tracker";

/* ============================================================================
   PROCEDURAL TILEABLE SURFACE DATA
   Pixel data is generated once per page and shared by every WebGL stage, so
   mounting a second stage never pays the generation cost again.
   ============================================================================ */

export type DetailKind =
  | "wood"
  | "metal"
  | "cloth"
  | "rope"
  | "stone"
  | "soft";

const SIZE = 256;
const cache = new Map<string, Uint8Array<ArrayBuffer>>();

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tileable value-noise fBm in 0..1 with independent X/Y lattice frequency. */
function tileFbm(fx: number, fy: number, octaves: number, seed: number) {
  const out = new Float32Array(SIZE * SIZE);
  let amp = 0.5;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const cx = fx << o;
    const cy = fy << o;
    const rnd = mulberry(seed + o * 101);
    const lattice = new Float32Array(cx * cy);
    for (let i = 0; i < lattice.length; i++) lattice[i] = rnd();
    for (let y = 0; y < SIZE; y++) {
      const gy = (y / SIZE) * cy;
      const y0 = Math.floor(gy);
      const ty = gy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const r0 = (y0 % cy) * cx;
      const r1 = ((y0 + 1) % cy) * cx;
      for (let x = 0; x < SIZE; x++) {
        const gx = (x / SIZE) * cx;
        const x0 = Math.floor(gx);
        const tx = gx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const c0 = x0 % cx;
        const c1 = (x0 + 1) % cx;
        const a = lattice[r0 + c0] * (1 - sx) + lattice[r0 + c1] * sx;
        const b = lattice[r1 + c0] * (1 - sx) + lattice[r1 + c1] * sx;
        out[y * SIZE + x] += (a * (1 - sy) + b * sy) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

const to8 = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));

/** R = height, G = albedo variation, B = roughness variation. */
function buildDetail(kind: DetailKind): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(new ArrayBuffer(SIZE * SIZE * 4));
  const coarse = tileFbm(4, 4, 4, 11);
  const fine = tileFbm(32, 32, 3, 23);
  const grain = kind === "wood" ? tileFbm(24, 2, 4, 37) : coarse;
  const pores = kind === "wood" ? tileFbm(64, 6, 2, 53) : fine;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const u = x / SIZE;
      const v = y / SIZE;
      let h = 0.5;
      let tint = 0.5;
      let rough = 0.5;

      if (kind === "wood") {
        const rings =
          0.5 + 0.5 * Math.sin((u * 10 + grain[i] * 3.2) * Math.PI * 2);
        const pore = Math.max(0, pores[i] - 0.58) * 2.4;
        h = 0.62 + (rings - 0.5) * 0.24 + (grain[i] - 0.5) * 0.5 - pore;
        tint = 0.5 + (rings - 0.5) * 0.34 + (grain[i] - 0.5) * 0.8 - pore * 0.6;
        rough = 0.5 + pore * 0.5 - (rings - 0.5) * 0.2;
      } else if (kind === "metal") {
        h = coarse[i] * 0.7 + fine[i] * 0.3;
        tint = 0.5 + (coarse[i] - 0.5) * 0.5;
        rough = 0.5 + (coarse[i] - 0.5) * 1.5 + (fine[i] - 0.5) * 0.5;
      } else if (kind === "cloth") {
        const warp = Math.sin(u * Math.PI * 2 * 48);
        const weft = Math.sin(v * Math.PI * 2 * 48);
        h = 0.5 + warp * weft * 0.2 + (coarse[i] - 0.5) * 0.7;
        tint = 0.5 + (coarse[i] - 0.5) * 0.55;
        rough = 0.6;
      } else if (kind === "rope") {
        const strand = Math.abs(Math.sin((u * 8 + v * 8) * Math.PI));
        h = strand;
        tint = 0.32 + strand * 0.3 + (fine[i] - 0.5) * 0.3;
        rough = 0.65;
      } else if (kind === "stone") {
        const crack = Math.pow(1 - Math.abs(coarse[i] * 2 - 1), 9);
        h = coarse[i] * 0.55 + fine[i] * 0.45 - crack * 0.4;
        tint = 0.5 + (coarse[i] - 0.5) * 0.9 - crack * 0.3;
        rough = 0.55 + (fine[i] - 0.5) * 0.3;
      } else {
        h = coarse[i] * 0.75 + fine[i] * 0.25;
        tint = 0.5 + (coarse[i] - 0.5) * 0.3;
        rough = 0.5 + (fine[i] - 0.5) * 0.3;
      }

      data[i * 4] = to8(h);
      data[i * 4 + 1] = to8(tint);
      data[i * 4 + 2] = to8(rough);
      data[i * 4 + 3] = 255;
    }
  }
  return data;
}

/** RG = slope, B = height, A = break-up noise. Used for wave ripples. */
function buildWater(): Uint8Array<ArrayBuffer> {
  const height = new Float32Array(SIZE * SIZE);
  const rnd = mulberry(909);
  const waves = Array.from({ length: 26 }, () => {
    const k = 1 + Math.floor(rnd() * 11);
    const a = rnd() * Math.PI * 2;
    const kx = Math.round(Math.cos(a) * k);
    const ky = Math.round(Math.sin(a) * k);
    return { kx, ky, amp: 1 / (1 + Math.hypot(kx, ky)), ph: rnd() * 6.283 };
  });
  let peak = 0;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let h = 0;
      for (const w of waves) {
        const s = Math.sin(
          ((x * w.kx + y * w.ky) / SIZE) * Math.PI * 2 + w.ph
        );
        h += (1 - Math.abs(s)) * w.amp;
      }
      height[y * SIZE + x] = h;
      peak = Math.max(peak, h);
    }
  }
  const breakup = tileFbm(8, 8, 4, 77);
  const data = new Uint8Array(new ArrayBuffer(SIZE * SIZE * 4));
  const at = (x: number, y: number) =>
    height[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)] / peak;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      data[i] = to8(0.5 + (at(x + 1, y) - at(x - 1, y)) * 4);
      data[i + 1] = to8(0.5 + (at(x, y + 1) - at(x, y - 1)) * 4);
      data[i + 2] = to8(at(x, y));
      data[i + 3] = to8(breakup[y * SIZE + x]);
    }
  }
  return data;
}

/** R/G/B = fBm at rising frequency, A = billowy ridge noise. Used for clouds. */
function buildCloud(): Uint8Array<ArrayBuffer> {
  const a = tileFbm(3, 3, 6, 5);
  const b = tileFbm(7, 7, 5, 17);
  const c = tileFbm(16, 16, 4, 29);
  const data = new Uint8Array(new ArrayBuffer(SIZE * SIZE * 4));
  for (let i = 0; i < a.length; i++) {
    data[i * 4] = to8(a[i]);
    data[i * 4 + 1] = to8(b[i]);
    data[i * 4 + 2] = to8(c[i]);
    data[i * 4 + 3] = to8(1 - Math.abs(b[i] * 2 - 1));
  }
  return data;
}

function toTexture(
  key: string,
  build: () => Uint8Array<ArrayBuffer>,
  tracker: RenderTracker
) {
  let data = cache.get(key);
  if (!data) {
    data = build();
    cache.set(key, data);
  }
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tracker.trackTex(tex);
}

const perTracker = new WeakMap<object, Map<string, THREE.DataTexture>>();

function shared(
  key: string,
  build: () => Uint8Array<ArrayBuffer>,
  tracker: RenderTracker
) {
  let map = perTracker.get(tracker);
  if (!map) {
    map = new Map();
    perTracker.set(tracker, map);
  }
  let tex = map.get(key);
  if (!tex) {
    tex = toTexture(key, build, tracker);
    map.set(key, tex);
  }
  return tex;
}

export const getDetailTexture = (t: RenderTracker, kind: DetailKind) =>
  shared(`detail:${kind}`, () => buildDetail(kind), t);
export const getWaterTexture = (t: RenderTracker) =>
  shared("water", buildWater, t);
export const getCloudTexture = (t: RenderTracker) =>
  shared("cloud", buildCloud, t);
