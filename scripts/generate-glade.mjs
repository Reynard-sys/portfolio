// Regenerates public/textures/glade*.webp: the sunlit jungle around the
// poneglyphs. Original painted artwork, built as SVG dabs and flattened by the
// `sharp` that ships with Next.js.
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/textures");
let seed = 77;
const r = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (a, b) => a + r() * (b - a);
const pick = (list) => list[Math.floor(r() * list.length)];
const f = (n) => n.toFixed(1);

/** One pointed leaf from its stem; `bend` curves it sideways. */
function leaf(x, y, len, wide, deg, bend, fill, opacity = 1) {
  const a = (deg * Math.PI) / 180;
  const at = (u, v) => `${f(x + Math.cos(a) * u - Math.sin(a) * v)} ${f(y + Math.sin(a) * u + Math.cos(a) * v)}`;
  return `<path d="M${at(0, 0)}C${at(len * 0.3, bend * 0.3 - wide)} ${at(len * 0.7, bend * 0.8 - wide * 0.8)} ${at(len, bend)}C${at(len * 0.7, bend * 0.8 + wide * 0.6)} ${at(len * 0.3, bend * 0.3 + wide)} ${at(0, 0)}Z" fill="${fill}" opacity="${opacity}"/>`;
}
const save = (name, w, h, body, quality) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`))
    .webp({ quality, alphaQuality: 80 })
    .toFile(path.join(out, `${name}.webp`));

function glade() {
  const W = 1920;
  const H = 1400;
  const sun = [960, 190];
  let s = `<defs>
    <radialGradient id="sky" gradientUnits="userSpaceOnUse" cx="${sun[0]}" cy="${sun[1]}" r="1150">
      <stop offset="0" stop-color="#fff3a6"/><stop offset=".25" stop-color="#f6d546"/><stop offset=".48" stop-color="#a9c53c"/>
      <stop offset=".72" stop-color="#4a8a45"/><stop offset="1" stop-color="#2e4a6e"/></radialGradient>
    <linearGradient id="bark"><stop offset="0" stop-color="#3c3f73"/><stop offset=".45" stop-color="#8b8a9c"/><stop offset="1" stop-color="#474a7c"/></linearGradient>
    <linearGradient id="ground" x2="0" y2="1"><stop offset="0" stop-color="#9ec23a"/><stop offset=".45" stop-color="#4f8a3a"/><stop offset="1" stop-color="#1f3f45"/></linearGradient>
    <radialGradient id="edge" cx=".5" cy=".35" r=".75"><stop offset=".45" stop-color="#272a66" stop-opacity="0"/><stop offset="1" stop-color="#232658" stop-opacity=".82"/></radialGradient>
    <radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="${sun[0]}" cy="${sun[1]}" r="620"><stop offset="0" stop-color="#fffbd0" stop-opacity=".85"/><stop offset="1" stop-color="#ffe66a" stop-opacity="0"/></radialGradient>
    <filter id="far"><feGaussianBlur stdDeviation="5"/></filter><filter id="mid"><feGaussianBlur stdDeviation="1.6"/></filter>
  </defs><rect width="${W}" height="${H}" fill="url(#sky)"/>`;

  // Canopy: bright and warm near the sun, cooler and darker away from it
  const canopy = (count, size, opacity) => {
    let c = "";
    for (let i = 0; i < count; i++) {
      const x = between(-40, W + 40);
      const y = between(-40, 1040);
      const d = Math.hypot(x - sun[0], (y - sun[1]) * 1.15) / 1000 + between(-0.12, 0.12);
      const tone = d < 0.26 ? ["#fff0a0", "#ffd84a", "#ffc02e", "#f59b2a"]
        : d < 0.46 ? ["#f7cf3c", "#cfd445", "#e99a2c", "#a5c63e"]
        : d < 0.7 ? ["#8fbb3f", "#5c9c40", "#3f8447", "#b9cc49"]
        : ["#3b7a4c", "#2c5f55", "#2f4f72", "#4a8a4a"];
      c += leaf(x, y, between(0.5, 1.2) * size, size * between(0.16, 0.3), between(0, 360), between(-8, 8), pick(tone), opacity);
    }
    return c;
  };
  s += `<g filter="url(#far)">${canopy(900, 110, 0.6)}</g>`;

  // Trunks and boughs framing the clearing
  const trunk = (x, w, lean) => {
    let t = `<path d="M${x - w / 2 + lean} -20C${x - w * 0.45} 420 ${x - w * 0.5} 760 ${x - w * 1.25} 1080L${x + w * 1.2} 1080C${x + w * 0.55} 780 ${x + w * 0.45} 420 ${x + w / 2 + lean} -20Z" fill="url(#bark)"/>`;
    for (let i = 0; i < 46; i++) {
      const y = between(0, 1040);
      t += leaf(x + between(-w * 0.4, w * 0.4) + lean * (1 - y / 1000), y, between(50, 160), between(3, 9), between(82, 98), between(-8, 8), pick(["#2f3266", "#a9a68f", "#6f8f4a", "#5b5d92", "#c9bf72"]), 0.5);
    }
    return t;
  };
  s += `<g filter="url(#mid)">${trunk(640, 62, 26)}${trunk(1330, 56, -34)}${trunk(120, 200, -40)}${trunk(400, 120, 50)}${trunk(1560, 130, -50)}${trunk(1810, 210, 40)}
    <path d="M420 300C560 230 640 250 800 150M1540 260C1400 190 1340 210 1180 110" stroke="#5d5f80" stroke-width="26" fill="none" stroke-linecap="round"/></g>`;
  s += canopy(1100, 64, 0.85);

  // Clearing floor and undergrowth
  s += `<path d="M0 1010C400 940 700 985 960 965S1600 950 ${W} 1015V${H}H0Z" fill="url(#ground)"/>`;
  for (let i = 0; i < 900; i++) {
    const x = between(0, W);
    const y = 985 + r() ** 1.3 * 415;
    const lit = 1 - Math.abs(x - 960) / 960 - (y - 985) / 700;
    s += leaf(x, y, between(24, 74), between(2, 6), between(-105, -75), between(-14, 14), lit > 0.45 ? pick(["#d6de57", "#a9ca42", "#f0e06a"]) : lit > 0.1 ? pick(["#7fb040", "#5a963e", "#a2c244"]) : pick(["#2f6a48", "#285464", "#3c7c45"]), 0.8);
  }
  for (const [cx, cy] of [[60, 960], [270, 1000], [1660, 1000], [1870, 960], [500, 990], [1430, 990]])
    for (let i = 0; i < 95; i++)
      s += leaf(cx + between(-70, 70), cy + between(-50, 60), between(60, 150), between(9, 20), between(-170, -10), between(-24, 24), pick(["#2c6b4b", "#3f8a45", "#234f62", "#6fae42", "#1f4358"]), 0.9);
  s += `<rect width="${W}" height="${H}" fill="url(#edge)"/><rect width="${W}" height="${H}" fill="url(#glow)"/>`;
  return save("glade", W, H, s, 58);
}

/** Out-of-focus leaves close to the viewer, growing from the bottom left. */
function fronds() {
  let s = `<defs><filter id="b"><feGaussianBlur stdDeviation="2.2"/></filter></defs><g filter="url(#b)">`;
  for (let i = 0; i < 46; i++) {
    const t = i / 45;
    s += leaf(between(-50, 210), between(520, 640), between(230, 480) * (1 - t * 0.25), between(13, 25), between(-98, -12), between(-20, 90), t < 0.6 ? pick(["#141c42", "#17294a", "#1b3a4c"]) : pick(["#1f5546", "#2f7a45", "#152448", "#69a83f"]));
  }
  return save("glade-fronds", 640, 560, s + "</g>", 60);
}

/** Tufts at the foot of a slab. Tiles sideways: edge blades are drawn twice. */
function grass() {
  const W = 960;
  const H = 96;
  let s = "";
  for (let layer = 0; layer < 3; layer++)
    for (let i = 0; i < 150; i++) {
      const x = between(0, W);
      const tuft = 0.55 + 0.45 * Math.sin((x / W) * Math.PI * 2 * 5 + layer * 2);
      const args = [H + 4, between(26, 48) + tuft * (44 - layer * 12), between(2.5, 5), between(-118, -62), between(-14, 14), pick([["#24594a", "#2b6a45", "#1f4a50"], ["#4c913f", "#3b7f42", "#6aa63f"], ["#93bf42", "#b9d04c", "#5f9f40"]][layer])];
      for (const dx of [-W, 0, W]) if (x + dx > -90 && x + dx < W + 90) s += leaf(x + dx, ...args);
    }
  return save("glade-grass", W, H, s, 70);
}

// Drawn in order, since they share one random sequence
const jobs = [glade(), fronds(), grass()];
await Promise.all(jobs);
