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
  const res = spawnSync(
    "ffmpeg",
    ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", `${N}x${N}`, "-i", "-",
      "-c:v", "libwebp", "-quality", "62", path.join(out, `${name}.webp`)],
    { input: px }
  );
  if (res.status !== 0) throw new Error(`${name}: ${res.stderr}`);
}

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
{
  const c = cells(9, 71);
  const rough = fbm(12, 12, 5, 83);
  write("basalt", rough.map((r, i) => r * 1.3 - Math.max(0, 0.14 - Math.abs(c.d[i] - 0.62)) * 0.9 + fine[i] * 0.2), rough.map((r) => 0.5 + (r - 0.5) * 0.3), 1.5);
}
