// Regenerates public/textures/strata.webp: the earth between the poneglyph glade
// and the hall buried under it. Original painted artwork, built as SVG and
// flattened by the `sharp` that ships with Next.js. Pass a folder to write elsewhere.
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";

const out = process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/textures");
let seed = 41;
const r = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (a, b) => a + r() * (b - a);
const pick = (list) => list[Math.floor(r() * list.length)];
const f = (n) => n.toFixed(1);

const W = 1920;
const H = 1200;

/** A brush dab lying along the layer it belongs to. */
function dab(x, y, len, wide, deg, fill, opacity) {
  return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(len)}" ry="${f(wide)}" fill="${fill}" opacity="${opacity}" transform="rotate(${f(deg)} ${f(x)} ${f(y)})"/>`;
}

/** Height of a layer's top edge at `x`. */
const edge = (y, phase, swell) => (x) =>
  y + Math.sin(x / 260 + phase) * swell + Math.sin(x / 97 + phase * 2.3) * swell * 0.35;

function band(top, colours, thickness) {
  let d = `M0 ${f(top(0))}`;
  for (let x = 40; x <= W; x += 40) d += `L${x} ${f(top(x))}`;
  let s = `<path d="${d}V${H}H0Z" fill="${colours[0]}"/>`;
  s += `<path d="${d}" fill="none" stroke="${colours[3]}" stroke-width="7" opacity=".55"/>`;
  for (let i = 0; i < 420; i++) {
    const x = between(-20, W + 20);
    const down = r() ** 1.2 * thickness;
    const slope = (Math.atan2(top(x + 20) - top(x - 20), 40) * 180) / Math.PI;
    s += dab(x, top(x) + 12 + down, between(16, 74), between(2, 8), slope + between(-5, 5), pick(colours.slice(1)), between(0.25, 0.6).toFixed(2));
  }
  return s;
}

/**
 * A root that thins as it wanders down, with smaller ones leaving it. Returns its
 * outline, body and lit side apart, so joints never show an outline across them.
 */
function root(x, y, len, wide, deg, tone, depth = 0) {
  const s = ["", "", ""];
  let a = deg;
  const steps = Math.max(5, Math.round(len / 34));
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    a += between(-17, 17) + (90 - a) * 0.08;
    const step = len / steps;
    const nx = x + Math.cos((a * Math.PI) / 180) * step;
    const ny = y + Math.sin((a * Math.PI) / 180) * step;
    const w = wide * (1 - t) + 1.4;
    const line = (dx, colour, width) => `<path d="M${f(x + dx)} ${f(y)}L${f(nx + dx)} ${f(ny)}" stroke="${colour}" stroke-width="${f(width)}"/>`;
    s[0] += line(0, "#23130d", w + 6);
    s[1] += line(0, tone, w);
    s[2] += line(-w * 0.2, "#b98a55", w * 0.22);
    if (depth < 2 && i > 0 && r() < 0.42)
      root(nx, ny, len * (1 - t) * between(0.35, 0.6), w * 0.55, a + pick([-1, 1]) * between(28, 62), tone, depth + 1).forEach((part, k) => (s[k] += part));
    x = nx;
    y = ny;
  }
  return s;
}

function boulder(x, y, size, tones) {
  const n = 9;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const d = size * between(0.8, 1.12);
    return [x + Math.cos(a) * d * 1.25, y + Math.sin(a) * d * 0.8];
  });
  const shape = (k, dx, dy) => pts.map(([px, py], i) => `${i ? "L" : "M"}${f(x + (px - x) * k + dx)} ${f(y + (py - y) * k + dy)}`).join("") + "Z";
  return `<path d="${shape(1.07, 0, size * 0.06)}" fill="#1c1220" opacity=".7"/><path d="${shape(1, 0, 0)}" fill="${tones[0]}"/><path d="${shape(0.72, -size * 0.14, -size * 0.13)}" fill="${tones[1]}"/><path d="${shape(0.36, -size * 0.3, -size * 0.24)}" fill="${tones[2]}" opacity=".8"/>`;
}

/** Ribs and spine of a Sea King nobody dug up. */
function seaKing(x, y, k) {
  const bone = "#eadfbd";
  let s = `<g transform="translate(${x} ${y}) scale(${k}) rotate(-7)" stroke-linecap="round" fill="none">`;
  const spine = (t) => [t * 620, Math.sin(t * 5.2) * 52];
  let bones = "";
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const [sx, sy] = spine(t);
    bones += `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(13 - t * 8)}" fill="${bone}"/>`;
    if (i > 2 && i < 20) {
      const l = Math.sin((t - 0.05) * 3.6) * 104;
      bones += `<path d="M${f(sx)} ${f(sy)}q${f(l * 0.34)} ${f(l * 0.5)} ${f(-l * 0.1)} ${f(l)}" stroke="${bone}" stroke-width="${f(9 - t * 5)}"/>`;
    }
  }
  bones += `<path d="M8 0C-30 -62 -128 -58 -190 -6C-150 4 -120 14 -96 16C-128 24 -150 34 -160 48C-104 62 -20 52 8 0Z" fill="${bone}"/>`;
  s += `<g transform="translate(5 8)" opacity=".55" style="filter:brightness(0)">${bones}</g>${bones}<circle cx="-62" cy="-14" r="15" fill="#2a1a22"/><path d="M-176 -2l14 12l12 -10l13 12l12 -10l13 12" stroke="#2a1a22" stroke-width="4"/></g>`;
  return s;
}

function strata() {
  let s = `<rect width="${W}" height="${H}" fill="#2a1a16"/>`;
  s += band(edge(-60, 0.4, 12), ["#4a2e1e", "#5d3b25", "#3a2218", "#6f4a2d"], 300);
  s += band(edge(250, 1.9, 30), ["#8a5230", "#a0643a", "#743f26", "#bd8049"], 300);
  s += band(edge(520, 3.1, 36), ["#5f4350", "#74525c", "#4c3444", "#8f6c70"], 300);
  s += band(edge(790, 0.9, 30), ["#3b4470", "#4b5687", "#2f365c", "#6b78ab"], 420);
  for (let i = 0; i < 26; i++) {
    const y = between(190, 1140);
    const tones = y > 760 ? ["#4d598c", "#6574a8", "#9aa8d8"] : y > 500 ? ["#6e5560", "#8b707a", "#b59a9c"] : ["#7d5b42", "#9d7a59", "#c7a57c"];
    s += boulder(between(0, W), y, between(16, 62), tones);
  }
  s += seaKing(850, 640, 0.86);
  for (const [x, len, wide] of [[70, 560, 40], [330, 380, 26], [610, 300, 20], [800, 460, 30], [1130, 330, 22], [1330, 520, 38], [1620, 340, 24], [1850, 600, 42]])
    s += `<g stroke-linecap="round" fill="none">${root(x, -20, len, wide, between(66, 114), pick(["#7a4d2c", "#6a4128", "#875a35"])).join("")}</g>`;
  s += `<defs><linearGradient id="d" x2="0" y2="1"><stop offset="0" stop-color="#140a10" stop-opacity=".1"/><stop offset="1" stop-color="#120c22" stop-opacity=".5"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#d)"/>`;
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${s}</svg>`))
    .webp({ quality: 62 })
    .toFile(path.join(out, "strata.webp"));
}

console.log(await strata());
