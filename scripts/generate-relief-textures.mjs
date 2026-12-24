// Regenerates public/textures/*.webp. Needs ffmpeg on PATH.
// Each tile is neutral grey relief lit from the top left, so CSS can tint it to
// any theme colour with `background-blend-mode: hard-light`.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const N = 512;
const out = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../public/textures"
);

const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

function fbm(fx, fy, octaves, seed) {
  const o = new Float32Array(N * N);
  let amp = 1;
  let sum = 0;
  for (let k = 0; k < octaves; k++, amp /= 2) {
    const w = fx << k;
    const h = fy << k;
    const r = rng(seed + k * 97);
    const g = Float32Array.from({ length: w * h }, r);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const u = (x / N) * w;
        const v = (y / N) * h;
        const x0 = Math.floor(u);
        const y0 = Math.floor(v);
        const a = (u - x0) ** 2 * (3 - 2 * (u - x0));
        const b = (v - y0) ** 2 * (3 - 2 * (v - y0));
        const at = (i, j) => g[(j % h) * w + (i % w)];
        o[y * N + x] +=
          amp *
          ((at(x0, y0) * (1 - a) + at(x0 + 1, y0) * a) * (1 - b) +
            (at(x0, y0 + 1) * (1 - a) + at(x0 + 1, y0 + 1) * a) * b);
      }
    sum += amp;
  }
  return o.map((v) => v / sum);
}

/** Tileable cellular distance (F1) for cork granules and chipped stone. */
function cells(count, seed) {
  const r = rng(seed);
  const pts = Array.from({ length: count * count }, (_, i) => [
    ((i % count) + r()) / count,
    (Math.floor(i / count) + r()) / count,
    r(),
  ]);
  const d = new Float32Array(N * N);
  const id = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const cx = Math.floor(u * count);
      const cy = Math.floor(v * count);
      let best = 9;
      let tag = 0;
      for (let j = -1; j < 2; j++)
        for (let i = -1; i < 2; i++) {
          const p =
            pts[((cy + j + count) % count) * count + ((cx + i + count) % count)];
          let dx = Math.abs(p[0] - u);
          let dy = Math.abs(p[1] - v);
          dx = Math.min(dx, 1 - dx);
          dy = Math.min(dy, 1 - dy);
          const q = Math.hypot(dx, dy) * count;
          if (q < best) [best, tag] = [q, p[2]];
        }
      d[y * N + x] = best;
      id[y * N + x] = tag;
    }
  return { d, id };
}

function write(name, height, albedo, relief) {
  const px = Buffer.alloc(N * N);
  const h = (x, y) => height[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const slope = h(x - 1, y) - h(x + 1, y) + (h(x, y - 1) - h(x, y + 1));
      const v = 0.5 - slope * relief + (albedo[y * N + x] - 0.5);
      px[y * N + x] = Math.max(24, Math.min(232, Math.round(v * 255)));
    }
  encode(name, px, N, N, "gray", 62);
}

function encode(name, px, w, h, format, quality) {
  const res = spawnSync(
    "ffmpeg",
    ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", format, "-s", `${w}x${h}`, "-i", "-",
      "-c:v", "libwebp", "-quality", String(quality), path.join(out, `${name}.webp`)],
    { input: px }
  );
  if (res.status !== 0) throw new Error(`${name}: ${res.stderr}`);
}

/** Free (non-tiling) fractal noise sampler, roughly 0..1. */
function field(seed, octaves) {
  const g = Float32Array.from({ length: 4096 }, rng(seed));
  const at = (i, j) => g[(j & 63) * 64 + (i & 63)];
  return (x, y) => {
    let v = 0;
    let sum = 0;
    for (let k = 0, amp = 1; k < octaves; k++, amp /= 2) {
      const u = x * 2 ** k + k * 11.3;
      const w = y * 2 ** k + k * 7.7;
      const i = Math.floor(u);
      const j = Math.floor(w);
      const a = (u - i) ** 2 * (3 - 2 * (u - i));
      const b = (w - j) ** 2 * (3 - 2 * (w - j));
      v += amp * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) +
        (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
      sum += amp;
    }
    return v / sum;
  };
}
const step = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const soft = fbm(4, 4, 5, 3);
const fine = fbm(64, 64, 2, 9);

{
  const c = cells(34, 21);
  const h = soft.map((s, i) => s * 0.08 + (1 - c.d[i]) * 0.5 + fine[i] * 0.3);
  const a = soft.map((s, i) => 0.5 + (c.id[i] - 0.5) * 0.2 + (s - 0.5) * 0.08 - (c.id[i] > 0.93 ? 0.2 : 0));
  write("cork", h, a, 0.55);
}
{
  const grain = fbm(3, 40, 4, 31);
  const pore = fbm(12, 128, 2, 41);
  const PLANKS = 4;
  const h = new Float32Array(N * N);
  const a = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const row = Math.floor((y / N) * PLANKS);
      const f = (y / N) * PLANKS - row;
      const seam = Math.min(f, 1 - f) < 0.018 ? 1 : 0;
      const ring = Math.sin((f * 5 + grain[i] * 4 + row * 1.7) * 6.283);
      h[i] = grain[i] * 0.6 + pore[i] * 0.5 + ring * 0.05 - seam * 0.5;
      a[i] = 0.5 + ring * 0.05 + (grain[i] - 0.5) * 0.42 + ((row * 37) % 7) * 0.012 - 0.036 - seam * 0.3;
    }
  write("oak", h, a, 0.75);
}
{
  const fibre = fbm(24, 48, 3, 61);
  write("parchment", soft.map((s, i) => s * 0.5 + fibre[i] * 0.45 + fine[i] * 0.12), soft.map((s) => 0.5 + (s - 0.5) * 0.12), 0.2);
}
/* Poneglyph stone: nearly smooth, so it reads as one great cut block. */
{
  const wear = fbm(5, 5, 5, 83);
  const grit = fbm(64, 64, 3, 29);
  write("poneglyph", wear.map((v, i) => v * 0.5 + grit[i] * 0.2), wear.map((v) => 0.5 + (v - 0.5) * 0.34), 0.3);
}
/* Poneglyph script as an alpha mask, 16 x 16 square cells. An invented alphabet:
   an open frame wrapped around a smaller mark, mirrored at random. Coordinates
   are 0..1 inside the glyph; "o" is a ring and "d" a dot. */
{
  const S = 1024;
  const CELLS = 16;
  const FRAMES = [
    [[0, 0, 1, 0], [1, 0, 1, 1], [0, 0, 0, 0.6]],
    [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0.4, 1]],
    [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0.3], [0, 0, 0.4, 0]],
    [[0, 0, 1, 0], [0, 0.4, 0, 1], [0, 1, 1, 1], [1, 0, 1, 1]],
    [[0, 0, 0, 0.6], [0, 0, 1, 0], [1, 0, 1, 0.25], [1, 0.55, 1, 1], [0, 1, 1, 1]],
    [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0, 0.32, 0], [0.68, 1, 1, 1]],
    [[0, 0, 1, 0], [0, 0, 0, 0.3], [1, 0, 1, 1], [0, 0.65, 0, 1], [0, 1, 0.45, 1]],
    [[0, 0.3, 0, 1], [0, 1, 1, 1], [1, 0, 1, 0.7], [0.35, 0, 1, 0]],
  ];
  const MARKS = [
    [["o", 0.5, 0.5, 0.17]],
    [[0.3, 0.32, 0.7, 0.32], [0.7, 0.32, 0.7, 0.7], ["d", 0.36, 0.68]],
    [[0.34, 0.3, 0.34, 0.72], [0.66, 0.3, 0.66, 0.72]],
    [["o", 0.5, 0.66, 0.14], ["d", 0.5, 0.28]],
    [[0.28, 0.66, 0.72, 0.66], [0.5, 0.3, 0.5, 0.66]],
    [[0.3, 0.3, 0.3, 0.68], [0.3, 0.68, 0.72, 0.68], ["d", 0.66, 0.34]],
    [["o", 0.36, 0.38, 0.13], [0.7, 0.3, 0.7, 0.72]],
    [[0.28, 0.36, 0.72, 0.36], [0.28, 0.64, 0.72, 0.64]],
  ];
  const c = S / CELLS;
  const g = c * 0.7;
  const r = rng(1997);
  const px = Buffer.alloc(S * S * 4, 255);
  for (let row = 0; row < CELLS; row++)
    for (let col = 0; col < CELLS; col++) {
      const marks = [...FRAMES[Math.floor(r() * 8)], ...MARKS[Math.floor(r() * 8)]];
      const fx = r() < 0.5;
      const fy = r() < 0.5;
      const pad = (c - g) / 2;
      const ox = pad + (r() - 0.5) * 3;
      const oy = pad + (r() - 0.5) * 3;
      const width = 3 + r() * 0.6;
      for (let y = 0; y < c; y++)
        for (let x = 0; x < c; x++) {
          const u = fx ? g - (x - ox) : x - ox;
          const v = fy ? g - (y - oy) : y - oy;
          let d = 99;
          for (const m of marks) {
            if (typeof m[0] === "string") {
              const q = Math.hypot(u - m[1] * g, v - m[2] * g);
              d = Math.min(d, m[0] === "o" ? Math.abs(q - m[3] * g) : q - 1.6);
              continue;
            }
            // Strokes are axis-aligned, with square chisel ends
            const dx = Math.max(Math.min(m[0], m[2]) * g - u, u - Math.max(m[0], m[2]) * g, 0);
            const dy = Math.max(Math.min(m[1], m[3]) * g - v, v - Math.max(m[1], m[3]) * g, 0);
            d = Math.min(d, Math.max(dx, dy));
          }
          px[((row * c + y) * S + col * c + x) * 4 + 3] = Math.round((1 - step(width - 0.9, width + 0.9, d)) * 255);
        }
    }
  encode("poneglyph-glyphs", px, S, S, "rgba", 40);
}

/* Moss creeping out of a bottom-left corner; CSS flips it for the others. */
{
  const W = 720;
  const H = 480;
  const edge = field(5, 5);
  const c = cells(46, 311);
  const clump = field(8, 3);
  const leaf = (x, y) => {
    const X = ((x % N) + N) % N;
    const Y = ((y % N) + N) % N;
    return 1 - c.d[Y * N + X] + clump(x / 34, y / 34) * 1.5;
  };
  const px = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = 1 - y / H;
      const reach = Math.min(1.3 * u ** 0.8 + 0.12 * v, 9) + 1.15 * v;
      const inside =
        0.98 - reach + (edge(x / 70, y / 70) - 0.5) * 0.85 + (leaf(x, y) - 1.4) * 0.07;
      const lit = leaf(x + 2, y + 2) - leaf(x - 2, y - 2);
      const tone = Math.max(0, Math.min(1, 0.46 - lit * 0.55 + (clump(x / 60, y / 60) - 0.5) * 0.7));
      const rgb = mix(mix([44, 62, 20], [122, 148, 50], tone), [186, 206, 96], step(0.66, 1, tone) * 0.7);
      const rim = step(0, 0.09, inside);
      px.set([...rgb.map((q) => Math.round(q * (0.5 + rim * 0.5))), Math.round(step(0, 0.018, inside) * 255)], (y * W + x) * 4);
    }
  encode("moss", px, W, H, "rgba", 58);
}

/* Navigation charts: contoured islands on a gridded sea. */
[
  { name: "chart-a", seed: 12, scale: 2.5, level: 0.52, route: 0.1 },
  { name: "chart-b", seed: 47, scale: 2.1, level: 0.5, route: 0.5 },
  { name: "chart-c", seed: 90, scale: 3, level: 0.54, route: 0.8 },
].forEach(({ name, seed, scale, level, route }) => {
  const W = 960;
  const H = 660;
  const M = 30;
  const land = field(seed, 5);
  const fibre = field(seed + 1, 4);
  const e = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) e[y * W + x] = land((x / H) * scale + 3, (y / H) * scale + 3);
  const px = Buffer.alloc(W * H * 3);
  const ink = [58, 66, 52];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const inner = x >= M && y >= M && x < W - M && y < H - M;
      let rgb = [241, 236, 212];
      if (inner) {
        const gx = (e[i + 1] - e[i - 1]) / 2;
        const gy = (e[i + W] - e[i - W]) / 2;
        const g = Math.hypot(gx, gy) + 1e-4;
        const h = e[i] - level;
        const coast = Math.abs(h) / g;
        if (h < 0) {
          rgb = mix([139, 200, 186], [176, 220, 204], step(26, 0, coast));
          const line = Math.min((x - M) % 45, (y - M) % 45);
          if (line < 1.5) rgb = mix(rgb, [54, 112, 104], 0.62);
        } else {
          rgb = mix(rgb, [228, 205, 150], Math.min(1, h * 3.2));
          const k = h / 0.034;
          const near = (Math.abs(k - Math.round(k)) * 0.034) / g;
          const index = Math.round(k) % 4 === 0;
          if (Math.round(k) > 0) rgb = mix(rgb, ink, (1 - step(0.5, index ? 1.7 : 1.1, near)) * (index ? 0.75 : 0.45));
        }
        rgb = mix(rgb, ink, (1 - step(1, 2.4, coast)) * 0.95);
        // Dashed course line
        const cy = H * (0.3 + route * 0.4) + Math.sin(x / 130 + route * 9) * 82;
        const slope = Math.cos(x / 130 + route * 9) * (82 / 130);
        const off = Math.abs(y - cy) / Math.hypot(1, slope);
        if (x > 110 && x < W - 150 && x % 26 < 15) rgb = mix(rgb, [186, 44, 36], (1 - step(1.4, 2.8, off)) * 0.9);
      }
      const frame = Math.min(Math.abs(x - M), Math.abs(y - M), Math.abs(x - (W - M)), Math.abs(y - (H - M)));
      if (x >= M - 2 && y >= M - 2 && x <= W - M + 2 && y <= H - M + 2 && frame < 1.6) rgb = mix(rgb, ink, 0.85);
      // Fold creases, fibre and handled edges
      const fold = [W / 3, (W * 2) / 3].map((q) => x - q).concat(y - H / 2);
      let light = 0.94 + (fibre(x / 90, y / 90) - 0.5) * 0.16 + (fibre(x / 3, y / 5) - 0.5) * 0.05;
      fold.forEach((q) => { light += (q > 0 ? 0.07 : -0.09) * Math.exp(-Math.abs(q) / 5); });
      const border = Math.min(x, y, W - x, H - y);
      light -= 0.13 * Math.exp(-border / 16);
      px.set(rgb.map((q) => Math.max(0, Math.min(255, Math.round(q * light)))), i * 3);
    }
  encode(name, px, W, H, "rgb24", 64);
});
