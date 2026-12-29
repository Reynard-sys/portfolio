import type { Pen } from "../cel";

/**
 * Lava and venom, drawn like everything else in the prison: three flat colours, one uneven ink line and
 * a loop of eight drawings held for a tenth of a second each. Lava breaks into hooked licks and carries
 * plates of cold crust. Venom is heavy: it heaves up in domes, and they swell and burst.
 */
export type Inked = "fire" | "venom";
const FRAMES = 8, TAU = Math.PI * 2, WIDE = 720, TALL = 300, SURF = 96;

type Tone = { ink: string; lit: string; mid: string; deep: string; crust: string };
const tones: Record<Inked, readonly [far: Tone, main: Tone, near: Tone]> = {
  fire: [
    { ink: "#2b0a12", lit: "#c5481c", mid: "#8e2517", deep: "#6d1a15", crust: "#3b0f14" },
    { ink: "#2b0a12", lit: "#ffc44d", mid: "#ee6a1f", deep: "#c23c19", crust: "#4a1518" },
    { ink: "#2b0a12", lit: "#f58a2b", mid: "#c23c19", deep: "#8e2517", crust: "#3b0f14" },
  ],
  venom: [
    { ink: "#190823", lit: "#6f3390", mid: "#4c2168", deep: "#3a184f", crust: "#2b1040" },
    { ink: "#190823", lit: "#cf8be6", mid: "#9444b3", deep: "#6b2d8a", crust: "#4c2168" },
    { ink: "#190823", lit: "#a95ac6", mid: "#6b2d8a", deep: "#4c2168", crust: "#3a184f" },
  ],
};

const rnd = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

type Point = [number, number];
/** The crests of a row in one drawing. Each has its own beat, so they never all rise together. */
function surface(kind: Inked, row: number, f: number): Point[] {
  const n = kind === "fire" ? 5 : 4, out: Point[] = [];
  for (let i = 0; i < n; i++) {
    const seed = i * 7 + row * 31 + (kind === "fire" ? 0 : 101);
    const x0 = (i / n) * WIDE + (rnd(seed) - 0.5) * 34, x1 = ((i + 1) / n) * WIDE + (rnd(((i + 1) % n) * 7 + row * 31 + (kind === "fire" ? 0 : 101)) - 0.5) * 34;
    const w = x1 - x0, beat = Math.sin((f / FRAMES + rnd(seed + 3)) * TAU);
    const tall = (kind === "fire" ? 14 + 50 * rnd(seed + 1) : 20 + 24 * rnd(seed + 1)) * (1 + 0.24 * beat);
    if (kind === "fire") {
      // A long back, a hooked tip that leans over, and a short hollow front
      const tip = x0 + w * (0.62 + 0.03 * beat), y = SURF - tall;
      out.push([x0, SURF + 9], [x0 + w * 0.2, SURF + 3], [x0 + w * 0.42, SURF - tall * 0.46], [tip - 6, y + 3], [tip + 19, y - 5 - 3 * beat], [tip + 9, y + 11], [tip + 7, y + tall * 0.5], [x0 + w * 0.8, SURF + 3]);
    } else {
// Thick and slow: a lopsided heave with a soft trough, and from every other one a finger that reaches up and curls
      const y = SURF - tall * 0.62;
      out.push([x0, SURF + 12], [x0 + w * 0.2, SURF + 9], [x0 + w * 0.26, y + 8]);
      if ((i + row) % 2) out.push([x0 + w * 0.5, y], [x0 + w * 0.68, y + 5]);
      else {
        const up = 34 + 24 * rnd(seed + 5) + 9 * beat, x = x0 + w * 0.5, curl = 5 * beat;
        out.push([x - 17, y - 4], [x - 9, y - up * 0.62], [x + 6 + curl, y - up - 7], [x + 31 + curl, y - up - 3], [x + 37 + curl, y - up + 17], [x + 23 + curl, y - up + 15], [x + 14, y - up * 0.5], [x + 19, y - 2], [x + 38, y + 4]);
      }
      out.push([x0 + w * 0.84, SURF + 6]);
    }
  }
  return out;
}

/** A smooth line through the crests, repeated past both ends so the drawing tiles. */
function trace(c: Pen, pts: Point[], dy: (x: number) => number) {
  const all = [-WIDE, 0, WIDE].flatMap((o) => pts.map(([x, y]): Point => [x + o, y + dy(((x % WIDE) + WIDE) % WIDE)]));
  c.moveTo((all[0][0] + all[1][0]) / 2, (all[0][1] + all[1][1]) / 2);
  for (let i = 1; i < all.length - 1; i++) c.quadraticCurveTo(all[i][0], all[i][1], (all[i][0] + all[i + 1][0]) / 2, (all[i][1] + all[i + 1][1]) / 2);
}
function sheet(c: Pen, pts: Point[], dy: (x: number) => number, color: string) {
  c.beginPath();
  trace(c, pts, dy);
  c.lineTo(WIDE * 2, TALL);
  c.lineTo(-WIDE, TALL);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

/** A shape and its copies over the seam. */
function round(x: number, draw: (x: number) => void) {
  for (const o of [-WIDE, 0, WIDE]) if (x + o > -90 && x + o < WIDE + 90) draw(x + o);
}

function plate(c: Pen, x: number, y: number, w: number, tone: Tone, seed: number) {
  const h = w * 0.27, path = (dx: number, dy: number) => {
    c.beginPath();
    c.moveTo(x - w * 0.5 + dx, y + h * 0.1 + dy);
    c.lineTo(x - w * (0.28 + 0.1 * rnd(seed)) + dx, y - h * 0.42 + dy);
    c.lineTo(x + w * (0.12 + 0.14 * rnd(seed + 1)) + dx, y - h * 0.5 + dy);
    c.lineTo(x + w * 0.5 + dx, y - h * 0.02 + dy);
    c.lineTo(x + w * (0.2 + 0.1 * rnd(seed + 2)) + dx, y + h * 0.44 + dy);
    c.lineTo(x - w * 0.26 + dx, y + h * 0.5 + dy);
    c.closePath();
  };
  path(1, 5);
  c.fillStyle = tone.lit;
  c.fill();
  path(0, 0);
  c.fillStyle = tone.crust;
  c.fill();
}

/** Swells, stands, bursts and is gone. */
function bubble(c: Pen, x: number, y: number, r: number, f: number, tone: Tone) {
  const grow = [0, 0.4, 0.68, 0.88, 1, 1.05, 0, 0][f];
  c.lineWidth = 3.4;
  c.strokeStyle = tone.ink;
  if (!grow) {
    if (f === 6) for (const [dx, dy, s] of [[-0.95, -0.7, 4.6], [0.1, -1.35, 5.6], [1, -0.8, 3.8]] as const) {
      c.beginPath();
      c.ellipse(x + dx * r, y + dy * r, s, s * 1.25, dx * 0.5, 0, TAU);
      c.fillStyle = tone.mid;
      c.stroke();
      c.fill();
    }
    return;
  }
  const q = r * grow;
  c.beginPath();
  c.moveTo(x - q * 1.12, y + 4);
  c.bezierCurveTo(x - q * 1.1, y - q * 1.25, x + q * 1.02, y - q * 1.34, x + q * 1.1, y + 4);
  c.fillStyle = tone.mid;
  c.fill();
  c.stroke();
  // One hard-edged glint on the side the light comes from
  c.beginPath();
  c.moveTo(x - q * 0.74, y - q * 0.2);
  c.quadraticCurveTo(x - q * 0.6, y - q * 0.82, x - q * 0.04, y - q * 0.84);
  c.quadraticCurveTo(x - q * 0.42, y - q * 0.58, x - q * 0.74, y - q * 0.2);
  c.fillStyle = tone.lit;
  c.fill();
}

type BakedCel = { el: HTMLCanvasElement; d: number; surfPx: number; stamp: number };
const baked = new Map<string, BakedCel>();
const MAX_BAKED = 24;
let flowStamp = 0;

function cel(kind: Inked, row: number, f: number, size: number) {
  // Quantize to 0.25 steps at >= 2x size so 2x Retina screens keep full crispness while pits share cels.
  const d = Math.max(1, Math.min(2.6, Math.ceil(size * 2 * 4) / 4));
  const key = `${kind}${row}${f}:${d}`;
  let entry = baked.get(key);
  if (entry) {
    entry.stamp = flowStamp;
    baked.delete(key);
    baked.set(key, entry);
    return entry;
  }
  const art = document.createElement("canvas");
  const seedling = row * 17 + (kind === "fire" ? 0 : 50), tone = tones[kind][row];
  art.width = Math.round(WIDE * d);
  art.height = Math.round(TALL * d);
  const c = art.getContext("2d")!;
  c.scale(art.width / WIDE, d);
  c.lineJoin = "round";
  const pts = surface(kind, row, f), waver = (k: number, p: number) => (x: number) => Math.sin((x / WIDE) * TAU * k + p);
  const a = waver(3, 1 + row), b = waver(5, 2.2);
  const bubbles = Array.from({ length: kind === "venom" ? 4 : 2 }, (_, i) => ({ x: ((i + 0.35 + 0.3 * rnd(seedling + i)) / (kind === "venom" ? 4 : 2)) * WIDE, r: (kind === "venom" ? 24 : 13) + 12 * rnd(seedling + i + 9), f: (f + Math.floor(rnd(seedling + i + 4) * 8)) % FRAMES }));
  // Bubbles shoulder up out of the surface wherever it happens to be
  const near = (x: number) => pts.reduce((m, q) => (Math.abs(q[0] - x) < Math.abs(m[0] - x) ? q : m))[1];
  for (const q of bubbles) round(q.x, (x) => bubble(c, x, Math.max(SURF - 14, near(q.x) + 6), q.r, q.f, tone));
  // The line is a shape of its own, so it runs thick and thin
  sheet(c, pts, (x) => -3.6 - 1.7 * a(x), tone.ink);
  sheet(c, pts, () => 0, tone.lit);
  sheet(c, pts, (x) => (kind === "fire" ? 9 : 6) + 4 * a(x) + 2 * b(x), tone.mid);
  const low = surface(kind, row, (f + 3) % FRAMES).map(([x, y]): Point => [(x + 97) % WIDE, SURF + (y - SURF) * 0.42]).sort((m, n) => m[0] - n[0]);
  sheet(c, low, (x) => 50 + 7 * b(x), tone.deep);
  if (kind === "fire") for (let i = 0; i < 6; i++) {
    const x = ((i + 0.2 + 0.6 * rnd(seedling + i * 3)) / 6) * WIDE, y = SURF + 34 + 62 * rnd(seedling + i * 3 + 1) + 2.5 * Math.sin((f / FRAMES + rnd(i + 40)) * TAU);
    round(x, (at) => plate(c, at, y, 38 + 46 * rnd(seedling + i * 3 + 2), tone, seedling + i));
  }
  else for (let i = 0; i < 5; i++) {
    // Slow folds in the thick of it
    const x = ((i + 0.6 * rnd(seedling + i * 5)) / 5) * WIDE, y = SURF + 26 + 70 * rnd(seedling + i * 5 + 1), w = 34 + 40 * rnd(seedling + i * 5 + 2), sag = 11 + 2.5 * Math.sin((f / FRAMES + rnd(i)) * TAU);
    round(x, (at) => {
      c.beginPath();
      c.moveTo(at - w, y);
      c.quadraticCurveTo(at, y + sag * 2, at + w, y - 3);
      c.quadraticCurveTo(at, y + sag * 0.7, at - w, y);
      c.fillStyle = y < SURF + 52 ? tone.deep : tone.crust;
      c.fill();
    });
  }
  if (baked.size >= MAX_BAKED) {
    for (const [oldKey, old] of baked) {
      if (old.stamp !== flowStamp) {
        baked.delete(oldKey);
        break;
      }
    }
  }
  entry = { el: art, d, surfPx: Math.round(SURF * d), stamp: flowStamp };
  baked.set(key, entry);
  return entry;
}

type Span = { left: number; right: number; y: number; bottom: number; t: number; scale: number; shallow: boolean };

/** A dark row behind, the main swell, and a near one where there is room for it. */
export function inkFlow(c: Pen, kind: Inked, { left, right, y, bottom, t, scale, shallow }: Span) {
  if (right <= left) return;
  flowStamp++;
  // Everything, the drift included, moves on the beat of the drawings
  const beat = Math.floor(t * 10), slow = kind === "venom" ? 0.62 : 1;
  c.save();
  c.beginPath();
  c.rect(left, y - 200 * scale, right - left, bottom - y + 200 * scale);
  c.clip();
  const rows = [[y - 17 * scale, 0.8, 15], [y + 6 * scale, 1, 34], [y + 96 * scale, 1.3, 58]] as const;
  rows.forEach(([level, grow, speed], row) => {
    if (row === 2 && shallow) return;
    const size = scale * grow, tile = WIDE * size, { el: art, surfPx } = cel(kind, row, (beat + row * 3) % FRAMES, size);
    const roll = (((beat / 10) * speed * slow * scale + row * 211) % tile + tile) % tile;
    const top = level - SURF * size, under = top + TALL * size - 1;
    if (bottom > under) {
      c.fillStyle = tones[kind][row].deep;
      c.fillRect(left, under, right - left, bottom - under);
    }
    const k = art.width / tile, bank = Math.min(84 * scale + 24, (right - left) / 3);
    const bodyH = (TALL - SURF) * size, bodySrcH = art.height - surfPx;
    const xStart = Math.floor((left - roll) / tile) * tile + roll;
    // Lower body below SURF is flat across the whole span including banks, so blit it in one tiled pass
    for (let x = xStart; x < right; x += tile) {
      const midFrom = Math.max(x, left + bank), midTo = Math.min(x + tile + 0.5, right - bank);
      if (midTo > midFrom) c.drawImage(art, (midFrom - x) * k, 0, (midTo - midFrom) * k, art.height, midFrom, top, midTo - midFrom, TALL * size);
      // Bank lower-body strips (untapered)
      const lFrom = Math.max(x, left), lTo = Math.min(x + tile + 0.5, left + bank);
      if (lTo > lFrom) c.drawImage(art, (lFrom - x) * k, surfPx, (lTo - lFrom) * k, bodySrcH, lFrom, level - 0.5, lTo - lFrom, bodyH);
      const rFrom = Math.max(x, right - bank), rTo = Math.min(x + tile + 0.5, right);
      if (rTo > rFrom) c.drawImage(art, (rFrom - x) * k, surfPx, (rTo - rFrom) * k, bodySrcH, rFrom, level - 0.5, rTo - rFrom, bodyH);
    }
    // The swell dies down against the banks, so no crest is ever sliced off by a wall (upper SURF strip only)
    const step = 6;
    for (let s = 0; s < bank; s += step) {
      const sw = Math.min(step, bank - s);
      const u = s / bank, low = 0.1 + 0.9 * u * u * (3 - 2 * u);
      const dh = SURF * size * low, dy = level - dh;
      for (const at of [left + s, right - s - sw]) {
        const sx = ((((at - roll) % tile) + tile) % tile) * k;
        const need = (sw + 0.5) * k;
        const w1 = Math.min(need, art.width - sx);
        c.drawImage(art, sx, 0, w1, surfPx, at, dy, w1 / k, dh);
        if (w1 < need - 0.5) c.drawImage(art, 0, 0, need - w1, surfPx, at + w1 / k, dy, (need - w1) / k, dh);
      }
    }
  });
  c.restore();
}

/** Hot air over the lava: two flat tongued bands, so a ledge above it still warns before the jump. */
export function heatHaze(c: Pen, x: number, y: number, w: number, t: number) {
  const beat = Math.floor(t * 8);
  c.save();
  c.fillStyle = "#ff6a22";
  for (const [tall, alpha, k] of [[92, 0.09, 0], [50, 0.12, 1]] as const) {
    const n = Math.max(3, Math.round(w / (92 - k * 22))), step = w / n;
    c.globalAlpha = alpha;
    c.beginPath();
    c.moveTo(x, y + 30);
    c.lineTo(x, y - 6);
    for (let i = 0; i < n; i++) {
      const u = i / Math.max(1, n - 1), edge = Math.min(1, Math.min(u, 1 - u) * 3 + 0.3);
      const h = tall * edge * (0.62 + 0.38 * Math.sin(i * 2.3 + k + beat * 0.45)), lean = 9 * Math.sin(i + beat * 0.6);
      const x0 = x + i * step;
      c.bezierCurveTo(x0 + step * 0.26, y - 8, x0 + step * 0.2 + lean, y - h, x0 + step * 0.5 + lean, y - h);
      c.bezierCurveTo(x0 + step * 0.8 + lean, y - h, x0 + step * 0.74, y - 10, x0 + step, y - 6 - 8 * edge);
    }
    c.lineTo(x + w, y + 30);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/** Molten rock coming down from a breach: an inked rope of it, framed by a broken foundry spout above and splash lip below. */
export function lavaFall(c: Pen, x: number, w: number, top: number, bottom: number, t: number) {
  const beat = Math.floor(t * 10), tone = tones.fire[0], bright = tones.fire[1];
  const edge = (y: number, s: number, inset: number) => x + s * (w / 2 - inset + 5 * Math.sin(y * 0.021 + s * 1.4 - beat * 0.5) + 3 * Math.sin(y * 0.053 - beat * 0.9 + s));
  const rope = (inset: number, color: string) => {
    c.beginPath();
    for (let y = top; y <= bottom; y += 20) c.lineTo(edge(y, -1, inset), y);
    for (let y = bottom; y >= top; y -= 20) c.lineTo(edge(y, 1, inset), y);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  };
  rope(-3.5, tone.ink);
  rope(0, tone.deep);
  rope(w * 0.13, tone.mid);
  c.save();
  c.beginPath();
  c.rect(x - w, top, w * 2, bottom - top);
  c.clip();
  c.fillStyle = tone.lit;
  const span = bottom - top + 200;
  for (let i = 0; i < 7; i++) {
    const long = 70 + 80 * rnd(i), y = top - 160 + ((beat * 26 + i * 131) % span), at = x + (rnd(i + 5) - 0.5) * w * 0.5, half = w * (0.04 + 0.05 * rnd(i + 8));
    c.beginPath();
    c.moveTo(at, y);
    c.quadraticCurveTo(at + half * 1.6, y + long * 0.7, at, y + long);
    c.quadraticCurveTo(at - half * 1.2, y + long * 0.7, at, y);
    c.fill();
  }
  c.restore();

  // Broken iron-and-basalt foundry sluice spout housing the upper breach mouth.
  const hw = w * 0.84;
  c.save();
  c.beginPath();
  c.moveTo(x - hw - 18, top - 30);
  c.lineTo(x + hw + 18, top - 30);
  c.lineTo(x + hw + 14, top + 8);
  c.lineTo(x + hw * 0.72, top + 20);
  c.lineTo(x + hw * 0.56, top + 6);
  c.lineTo(x - hw * 0.56, top + 8);
  c.lineTo(x - hw * 0.74, top + 22);
  c.lineTo(x - hw - 14, top + 10);
  c.closePath();
  c.fillStyle = "#261312";
  c.fill();
  c.strokeStyle = "#110706";
  c.lineWidth = 3;
  c.lineJoin = "round";
  c.stroke();
  c.fillStyle = "#4a241b";
  c.fillRect(x - hw - 12, top - 24, (hw + 12) * 1.4, 8);
  // Overflowing molten lip tucked inside the spout mouth.
  c.beginPath();
  c.moveTo(x - w * 0.58, top + 4);
  c.quadraticCurveTo(x, top - 8, x + w * 0.58, top + 4);
  c.lineTo(x + w * 0.46, top + 14);
  c.quadraticCurveTo(x, top + 9, x - w * 0.46, top + 14);
  c.closePath();
  c.fillStyle = bright.mid;
  c.fill();
  c.strokeStyle = tone.ink;
  c.lineWidth = 2.2;
  c.stroke();

  // Molten splash collar and stepped droplets where the column hits the lower grate/chasm lip.
  const sw = w * 0.96;
  c.beginPath();
  c.moveTo(x - sw, bottom + 2);
  for (let i = 0; i <= 6; i++) {
    const u = i / 6;
    const px = x - sw + u * sw * 2;
    const wave = Math.sin(u * Math.PI) * (16 + 7 * Math.sin(beat * 0.9 + i * 1.7));
    c.lineTo(px, bottom - wave);
  }
  c.lineTo(x + sw, bottom + 2);
  c.closePath();
  c.fillStyle = bright.mid;
  c.fill();
  c.strokeStyle = tone.ink;
  c.lineWidth = 2.6;
  c.stroke();
  c.beginPath();
  c.moveTo(x - sw * 0.58, bottom + 1);
  c.quadraticCurveTo(x, bottom - 13 - 3 * Math.sin(beat), x + sw * 0.58, bottom + 1);
  c.closePath();
  c.fillStyle = bright.lit;
  c.fill();
  for (let i = 0; i < 4; i++) {
    const phase = ((beat * 0.14 + i * 0.27) % 1);
    const side = i % 2 ? 1 : -1;
    const dx = x + side * (w * 0.35 + phase * 34);
    const dy = bottom - 10 - Math.sin(phase * Math.PI) * (24 + i * 5);
    const r = (1 - phase * 0.55) * 4.2;
    c.beginPath();
    c.arc(dx, dy, r, 0, TAU);
    c.fillStyle = i % 2 ? bright.lit : bright.mid;
    c.fill();
    c.strokeStyle = tone.ink;
    c.lineWidth = 1.6;
    c.stroke();
  }
  c.restore();
}

/** Poisoned: venom creeps in from the edges of the view and runs down it. */
export function venomEdge(c: Pen, w: number, h: number, t: number) {
  const beat = Math.floor(t * 6), tone = tones.venom[0];
  const creep = (grow: number, color: string) => {
    c.fillStyle = color;
    for (const s of [0, 1]) {
      c.save();
      if (s) { c.translate(w, 0); c.scale(-1, 1); }
      c.beginPath();
      c.moveTo(-10, -10);
      c.lineTo(w * 0.2, -10);
      const n = 5;
      for (let i = 0; i < n; i++) {
        const x0 = w * 0.2 * (1 - i / n), x1 = w * 0.2 * (1 - (i + 1) / n), near = (i + 1) / n;
        const run = (3 + 34 * near * near * rnd(i + s * 9) + 12 * near) * (1 + 0.1 * Math.sin(beat * 0.7 + i * 1.9 + s)) + grow;
        c.bezierCurveTo(x0 - 3, run * 0.4, x0 - 4 + grow * 0.5, run, (x0 + x1) / 2, run);
        c.bezierCurveTo(x1 + 5 - grow * 0.5, run, x1 + 4, run * 0.45, x1, 2 + 9 * near + grow);
      }
      for (let i = 0; i < 5; i++) {
        const y0 = 22 + (h * 0.42 * i) / 5, y1 = 22 + (h * 0.42 * (i + 1)) / 5, out = (17 - i * 3.4) * (0.5 + 0.5 * rnd(i + 20 + s * 7)) * (1 + 0.1 * Math.sin(beat * 0.6 + i * 2.2)) + grow;
        c.bezierCurveTo(out, y0 + 8, out, y1 - 12, 4 - i + grow, y1);
      }
      c.lineTo(-10, h * 0.46);
      c.closePath();
      c.fill();
      c.restore();
    }
  };
  c.save();
  c.globalAlpha = 0.9;
  creep(3, tone.ink);
  creep(0, tone.mid);
  c.restore();
}
