import { COLS, ROWS, TILE, world, type Biome, type Solid, type Zone } from "./world";
import type { Run } from "./run";

/*
 * The prison chart. Rooms are traced off the carved rock itself, eased into hand-drawn lines and
 * kept as paths, so the pen never shakes twice in the same place.
 */

const { solid } = world.grid;
const CELLS = COLS * ROWS;
const NONE = 65535;

/** One thing the chart can ink in: a room, or a hidden pocket behind a cracked wall. */
export type Region = {
  i: number;
  zone: Zone;
  /** The wall that hides it, if it is a secret. */
  plug?: Solid;
  biome: Biome;
  box: { x1: number; y1: number; x2: number; y2: number };
  /** Every outline, with what lies across each step of it. */
  loops: Loop[];
};
type Loop = { x: Float32Array; y: Float32Array; nx: Float32Array; ny: Float32Array; across: Int32Array };
const ROCK = -1, SKY = -2;

export type Ink = { fill: Path2D; line: Path2D; hair: Path2D; hatch: Path2D; tide: Path2D; tide2: Path2D };

// ---------------------------------------------------------------- noise
const hash = (x: number, y: number) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// ---------------------------------------------------------------- whose air is it
const owner = new Uint16Array(CELLS).fill(NONE);
export const regions: Region[] = [];

function claim() {
  const secrets = world.solids.filter((s) => s.hides);
  const add = (zone: Zone, plug?: Solid) => {
    const i = regions.length;
    regions.push({ i, zone, plug, biome: zone.biome, box: { x1: 1e9, y1: 1e9, x2: -1e9, y2: -1e9 }, loops: [] });
    return i;
  };
  const paint = (i: number, x: number, y: number, w: number, h: number) => {
    for (let r = Math.max(0, Math.floor(y / TILE)); r < Math.min(ROWS, Math.ceil((y + h) / TILE)); r++)
      for (let c = Math.max(0, Math.floor(x / TILE)); c < Math.min(COLS, Math.ceil((x + w) / TILE)); c++) {
        const k = r * COLS + c;
        if (!solid[k] && owner[k] === NONE) owner[k] = i;
      }
  };
  const inside = (z: Zone, x: number, y: number) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
  const hidden = secrets.map((s) => {
    const h = s.hides!;
    const cx = h.x + h.w / 2, cy = h.y + h.h / 2;
    const near = (z: Zone) => Math.hypot(z.x + z.w / 2 - cx, z.y + z.h / 2 - cy);
    const zone = world.zones.find((z) => inside(z, cx, cy)) ?? [...world.zones].sort((a, b) => near(a) - near(b))[0];
    return { zone, s, h };
  });
  for (const z of world.zones) add(z);
  for (const { zone, s, h } of hidden) paint(add(zone, s), h.x, h.y, h.w, h.h);
  world.zones.forEach((z, i) => paint(i, z.x, z.y, z.w, z.h));
  world.zones.forEach((z, i) => z.annexes?.forEach((a) => paint(i, a.x, a.y, a.w, a.h)));
  // Tunnels between rooms go to whoever reaches them first
  let edge: number[] = [];
  for (let k = 0; k < CELLS; k++) if (owner[k] !== NONE && !regions[owner[k]].plug) edge.push(k);
  while (edge.length) {
    const next: number[] = [];
    for (const k of edge)
      for (const n of around(k)) if (!solid[n] && owner[n] === NONE) {
        owner[n] = owner[k];
        next.push(n);
      }
    edge = next;
  }
}
function around(k: number) {
  const c = k % COLS;
  const out: number[] = [];
  if (c > 0) out.push(k - 1);
  if (c < COLS - 1) out.push(k + 1);
  if (k >= COLS) out.push(k - COLS);
  if (k < CELLS - COLS) out.push(k + COLS);
  return out;
}

// ---------------------------------------------------------------- outlines
function trace() {
  const V = COLS + 1;
  type Step = { to: number; across: number };
  const steps = regions.map(() => new Map<number, Step[]>());
  for (let k = 0; k < CELLS; k++) {
    const o = owner[k];
    if (o === NONE) continue;
    const c = k % COLS, r = (k - c) / COLS;
    const b = regions[o].box;
    b.x1 = Math.min(b.x1, c * TILE); b.y1 = Math.min(b.y1, r * TILE);
    b.x2 = Math.max(b.x2, (c + 1) * TILE); b.y2 = Math.max(b.y2, (r + 1) * TILE);
    const side = (off: boolean, n: number, from: number, to: number) => {
      const across = off ? SKY : solid[n] ? ROCK : owner[n];
      if (across === o) return;
      const list = steps[o].get(from);
      if (list) list.push({ to, across });
      else steps[o].set(from, [{ to, across }]);
    };
    const tl = r * V + c;
    side(r === 0, k - COLS, tl, tl + 1);
    side(c === COLS - 1, k + 1, tl + 1, tl + 1 + V);
    side(r === ROWS - 1, k + COLS, tl + 1 + V, tl + V);
    side(c === 0, k - 1, tl + V, tl);
  }
  regions.forEach((reg, i) => {
    const map = steps[i];
    for (const start of map.keys()) {
      while (map.get(start)?.length) {
        const at: number[] = [], across: number[] = [];
        let v = start;
        do {
          const s = map.get(v)?.pop();
          if (!s) break;
          at.push(v);
          across.push(s.across);
          v = s.to;
        } while (v !== start);
        if (at.length >= 4) reg.loops.push(ease(at, across));
      }
    }
  });

  /** Grid corners rounded off, then shaken by a hand that shakes the same way every time. */
  function ease(at: number[], across: number[]): Loop {
    const n = at.length;
    let x = Float32Array.from(at, (v) => (v % V) * TILE), y = Float32Array.from(at, (v) => Math.floor(v / V) * TILE);
    // Rooms meet at their openings, so those corners stay where both of them can find them
    const shared = across.map((a, i) => a !== across[(i + n - 1) % n]);
    for (let pass = 0; pass < 4; pass++) {
      const px = new Float32Array(n), py = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        if (shared[i]) { px[i] = x[i]; py[i] = y[i]; continue; }
        const a = (i + n - 1) % n, b = (i + 1) % n;
        px[i] = (x[a] + 2 * x[i] + x[b]) / 4;
        py[i] = (y[a] + 2 * y[i] + y[b]) / 4;
      }
      x = px; y = py;
    }
    for (let i = 0; i < n; i++) {
      const gx = x[i], gy = y[i];
      x[i] += (noise(gx / 118, gy / 118) - 0.5) * 34 + (noise(gx / 47 + 90, gy / 47) - 0.5) * 19;
      y[i] += (noise(gx / 118 + 40, gy / 118 + 70) - 0.5) * 34 + (noise(gx / 47, gy / 47 + 90) - 0.5) * 19;
    }
    const nx = new Float32Array(n), ny = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = (i + n - 1) % n, b = (i + 1) % n;
      const dx = x[b] - x[a], dy = y[b] - y[a], l = Math.hypot(dx, dy) || 1;
      nx[i] = dy / l;
      ny[i] = -dx / l;
    }
    return { x, y, nx, ny, across: Int32Array.from(across) };
  }
}
claim();
trace();

const stone = (x: number, y: number) => {
  const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
  return c < 0 || r < 0 || c >= COLS || r >= ROWS || solid[r * COLS + c] === 1;
};

export function regionAt(x: number, y: number): Region | undefined {
  const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return undefined;
  // Things stand on floors, so look a little above as well
  for (const k of [r * COLS + c, (r - 1) * COLS + c, (r + 1) * COLS + c]) if (k >= 0 && k < CELLS && owner[k] !== NONE) return regions[owner[k]];
  return undefined;
}

/** Seen rooms are charted. A secret stays rock until its wall gives way or somebody tells you. */
export function charted(g: Run) {
  return new Set(regions.filter((r) => g.seen.has(r.zone.id) && (!r.plug || g.has("Buggy") || !g.solidActive(r.plug))).map((r) => r.i));
}
export const isSecret = (i: number) => Boolean(regions[i]?.plug);

/** Stretches of a loop where `keep` holds, as index runs that may pass the end. */
function runs(l: Loop, keep: (across: number) => boolean) {
  const n = l.x.length;
  const out: [number, number][] = [];
  let from = 0;
  while (from < n && keep(l.across[from])) from++;
  if (from === n) return { whole: true, out: [[0, n]] as [number, number][] };
  for (let i = from; i < from + n; ) {
    if (!keep(l.across[i % n])) { i++; continue; }
    const a = i;
    while (i < from + n && keep(l.across[i % n])) i++;
    out.push([a, i]);
  }
  return { whole: false, out };
}

/** The finished drawing of one room. `open` says which neighbours are known to be air. */
export function inkRegion(reg: Region, open: Set<number>): Ink {
  const ink: Ink = { fill: new Path2D(), line: new Path2D(), hair: new Path2D(), hatch: new Path2D(), tide: new Path2D(), tide2: new Path2D() };
  const wall = (a: number) => a === ROCK || (a >= 0 && isSecret(a) && !open.has(a));
  for (const l of reg.loops) {
    const n = l.x.length;
    for (let i = 0; i <= n; i++) {
      const a = i % n, b = (i + 1) % n;
      const mx = (l.x[a] + l.x[b]) / 2, my = (l.y[a] + l.y[b]) / 2;
      if (i === 0) ink.fill.moveTo(mx, my);
      else ink.fill.quadraticCurveTo(l.x[a], l.y[a], mx, my);
    }
    ink.fill.closePath();
    const { whole, out } = runs(l, wall);
    for (const [from, to] of out) {
      const len = to - from;
      // A pen that presses and lifts: a filled ribbon rather than a stroke
      const press = (k: number) => {
        const i = k % n;
        const taper = whole ? 1 : Math.min(1, (Math.min(k - from, to - k) + 0.4) / 3);
        return (4 + 15 * noise(l.x[i] / 210, l.y[i] / 210 + 31) ** 1.6) * taper;
      };
      for (const [side, step] of [[1, 1], [-0.45, -1]] as const) {
        for (let q = 0; q <= len; q++) {
          const k = step > 0 ? from + q : to - q, i = k % n, w = press(k) * side;
          const x = l.x[i] + l.nx[i] * w, y = l.y[i] + l.ny[i] * w;
          if (side === 1 && q === 0) ink.line.moveTo(x, y);
          else ink.line.lineTo(x, y);
        }
      }
      ink.line.closePath();
      for (let q = 0; q <= len; q++) {
        const i = (from + q) % n;
        if (q) ink.hair.lineTo(l.x[i], l.y[i]);
        else ink.hair.moveTo(l.x[i], l.y[i]);
      }
      // Rock is hatched away from the room, in patches
      for (let q = 1; q < len; q++) {
        const i = (from + q) % n, j = (from + q + 1) % n;
        for (const u of [0, 0.5]) {
          const x = l.x[i] + (l.x[j] - l.x[i]) * u, y = l.y[i] + (l.y[j] - l.y[i]) * u;
          const patch = noise(x / 260 + 7, y / 260);
          if (patch < 0.3) continue;
          const long = (22 + 96 * (patch - 0.3) * (0.5 + hash(Math.round(x), Math.round(y)))) * 1.15;
          const dx = l.nx[i] * 0.86 + 0.5, dy = l.ny[i] * 0.86 - 0.5, d = Math.hypot(dx, dy) || 1;
          if (d < 0.35) continue;
          const ex = x + (dx / d) * long, ey = y + (dy / d) * long;
          if (!stone(ex, ey) || !stone(x + (dx / d) * long * 0.55, y + (dy / d) * long * 0.55)) continue;
          ink.hatch.moveTo(x + (dx / d) * 9, y + (dy / d) * 9);
          ink.hatch.lineTo(ex, ey);
        }
      }
      // Tide lines follow the walls inwards, the way a sea chart rings an island
      for (const [path, inset] of [[ink.tide, 34], [ink.tide2, 74]] as const) {
        let down = false;
        for (let q = 0; q <= len; q++) {
          const i = (from + q) % n;
          const x = l.x[i] - l.nx[i] * inset, y = l.y[i] - l.ny[i] * inset;
          if (stone(x - l.nx[i] * inset * 0.8, y - l.ny[i] * inset * 0.8) || noise(x / 90, y / 90 + inset) < 0.3) { down = false; continue; }
          if (down) path.lineTo(x, y);
          else path.moveTo(x, y);
          down = true;
        }
      }
    }
  }
  return ink;
}

/** The first strokes of a room nobody has walked yet, next to the way into it. */
export function rumours(seen: Set<number>) {
  const near = new Path2D(), far = new Path2D();
  const doors = new Map<number, number[]>();
  for (const i of seen)
    for (const l of regions[i].loops)
      for (let k = 0; k < l.x.length; k++) {
        const a = l.across[k];
        if (a < 0 || seen.has(a) || isSecret(a)) continue;
        const list = doors.get(a) ?? [];
        list.push(l.x[k], l.y[k]);
        doors.set(a, list);
      }
  for (const [i, ways] of doors)
    for (const l of regions[i].loops) {
      const n = l.x.length;
      for (let k = 0; k < n; k++) {
        if (l.across[k] !== ROCK && !isSecret(l.across[k])) continue;
        let d = 1e9;
        for (let w = 0; w < ways.length; w += 2) d = Math.min(d, Math.hypot(ways[w] - l.x[k], ways[w + 1] - l.y[k]));
        if (d > 430 || hash(k, i) < 0.18 + d / 900) continue;
        const j = (k + 1) % n, p = d < 200 ? near : far;
        p.moveTo(l.x[k], l.y[k]);
        p.lineTo(l.x[j], l.y[j]);
      }
    }
  return { near, far, doors };
}

/** Where the ember points next, read off the milestones. */
export function objectiveOf(g: Run): { zoneId: string; label: string; x: number; y: number } {
  const pick = (zoneId: string, label: string, x?: number, y?: number) => {
    const z = world.zoneById[zoneId] ?? world.zones[0];
    return { zoneId: z.id, label, x: x ?? z.x + z.w / 2, y: y ?? z.y + z.h / 2 };
  };
  if (!g.has("Dash")) return pick("alpha", "Blugori Alpha · Rubber Dash");
  if (!g.has("Climb")) return pick("aviary", "Shattered Aviary · Wall Climb", 2680, 3920);
  if (!g.has("West")) return pick("west", "West Cogwork Gallery · Override", 840, 6160);
  if (!g.has("clear:lock")) return pick("lock", "Lockdown Cell-Block · Clear Waves");
  if (!g.hasClawline) return pick("east", "East Cogwork Gauntlet · Clawline", 6280, 6160);
  if (!g.has("East")) return pick("east", "East Cogwork Gauntlet · Override", 5000, 6160);
  if (!g.has("Dive")) return pick("pit", "Minotaurus Pit · Aerial Dive");
  if (!g.has("smash:pit")) return pick("pit", "Minotaurus Pit · Dive Smash Floor", 2980, 8400);
  if (!g.has("Double")) return pick("forge", "Warden’s Armory · Double Jump", 7015, 9960);
  if (!g.has("clear:cauldron")) return pick("cauldron", "Boiling Cauldron · Magellan");
  if (!g.has("Burst")) return pick("sanctuary", "Newkama Land · Ivankov", 1360, 15160);
  if (!g.hasSoar) return pick("vault", "Deepest Cells · Silk Soar", 5140, 17000);
  if (!g.has("Flame")) return pick("ace", "Ace’s Cell · Vivre Card", 6120, 17200);
  if (!g.has("clear:lift")) {
    if (g.has("Lift") || g.zone.id === "landing" || g.zone.id === "lift")
      return pick("lift", "Cargo Lift · Ascend to L3", 8440, Math.max(6160, Math.min(9180, g.liftY)));
    return pick("landing", "Security Landing · Safe Cell #7", 7640, 9240);
  }
  if (!g.has("clear:duo")) return pick("duo", "Warden’s Stand · Hannyabal");
  if (!g.has("clear:riot")) return pick("riot", "The Great Riot · Clear Lockdown", 7958, 3320);
  if (!g.seen.has("throat")) return pick("threshold", "Abyssal Threshold · Drop into The Throat", 9470, 2200);
  if (!g.has("escaped:abyss")) return pick("bulkhead", "Abyssal Ascent · Silk Soar to 0m", world.metrics.abyssSoarX, world.metrics.abyssSoarY - 40);
  return pick("gates", "Gates of Justice · Final Stand");
}

/** The way through open air from one point to another, eased into a pen line. */
export function route(g: Run, tx: number, ty: number, open: Set<number>) {
  // Active doors, seals, bulkheads and unsmashed floors stay impassable unless the target lies inside them.
  const blocked = new Uint8Array(CELLS);
  for (const s of world.solids) {
    if (s.bedrock || !g.solidActive(s) || (s.breakBy === "wall" && !s.hides)) continue;
    if (tx >= s.x && tx <= s.x + s.w && ty >= s.y && ty <= s.y + s.h) continue;
    for (let r = Math.max(0, Math.floor(s.y / TILE)); r < Math.min(ROWS, Math.ceil((s.y + s.h) / TILE)); r++)
      for (let c = Math.max(0, Math.floor(s.x / TILE)); c < Math.min(COLS, Math.ceil((s.x + s.w) / TILE)); c++)
        blocked[r * COLS + c] = 1;
  }
  const cellOf = (x: number, y: number) => {
    const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
    for (let d = 0; d < 8; d++)
      for (let dr = -d; dr <= d; dr++)
        for (let dc = -d; dc <= d; dc++) {
          const cc = c + dc, rr = r + dr, k = rr * COLS + cc;
          if (cc >= 0 && rr >= 0 && cc < COLS && rr < ROWS && owner[k] !== NONE && !blocked[k]) return k;
        }
    return -1;
  };
  const from = cellOf(g.x, g.y - 30), to = cellOf(tx, ty - 30);
  if (from < 0 || to < 0) return [];
  const back = new Int32Array(CELLS).fill(-1);
  back[to] = to;
  let edge = [to];
  while (edge.length && back[from] < 0) {
    const next: number[] = [];
    for (const k of edge)
      for (const n of around(k)) {
        if (back[n] >= 0 || blocked[n] || owner[n] === NONE || (isSecret(owner[n]) && !open.has(owner[n]))) continue;
        back[n] = k;
        next.push(n);
      }
    edge = next;
  }
  if (back[from] < 0) return [];
  let pts: { x: number; y: number; known: boolean }[] = [];
  for (let k = from; ; k = back[k]) {
    pts.push({ x: ((k % COLS) + 0.5) * TILE, y: (Math.floor(k / COLS) + 0.5) * TILE, known: open.has(owner[k]) });
    if (k === to) break;
  }
  for (let pass = 0; pass < 14; pass++)
    pts = pts.map((p, i) => (i && i < pts.length - 1 ? { x: (pts[i - 1].x + 2 * p.x + pts[i + 1].x) / 4, y: (pts[i - 1].y + 2 * p.y + pts[i + 1].y) / 4, known: p.known } : p));
  return pts;
}

const vellumCache = new Map<number, HTMLCanvasElement>();
const MAX_VELLUM = 4;

/** Vellum that has been wet: blooms, fibres and grit on a tile that repeats without a seam. */
export function vellum(size = 640) {
  const hit = vellumCache.get(size);
  if (hit) {
    vellumCache.delete(size);
    vellumCache.set(size, hit);
    return hit;
  }
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = size;
  const c = sheet.getContext("2d")!;
  const wrap = (x: number, y: number, reach: number, draw: () => void) => {
    for (const ox of [-size, 0, size])
      for (const oy of [-size, 0, size]) {
        if (x + ox + reach < 0 || x + ox - reach > size || y + oy + reach < 0 || y + oy - reach > size) continue;
        c.save();
        c.translate(x + ox, y + oy);
        draw();
        c.restore();
      }
  };
  // Stains are folded noise, sampled on a ring in both directions so the tile meets itself
  const px = c.createImageData(size, size);
  const data = px.data;
  const invSize = 1 / size;
  const wrapped = (x: number, y: number, n: number, seed: number) => {
    const u = x * invSize * n, v = y * invSize * n, a = Math.floor(u), b = Math.floor(v), fx = u - a, fy = v - b;
    const a0 = (a % n) + seed, a1 = ((a + 1) % n) + seed;
    const b0 = (b % n) + seed * 3, b1 = ((b + 1) % n) + seed * 3;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const h00 = hash(a0, b0), h10 = hash(a1, b0), h01 = hash(a0, b1), h11 = hash(a1, b1);
    const top = h00 + (h10 - h00) * sx, low = h01 + (h11 - h01) * sx;
    return top + (low - top) * sy;
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const bend = wrapped(x, y, 5, 11) * 90;
      const bx = (x + bend) % size, by = (y + bend * 0.6) % size;
      const wide = wrapped(bx, by, 4, 23) * 0.6 + wrapped(bx, y, 9, 37) * 0.28 + wrapped(x, y, 23, 51) * 0.12;
      // A dried tide edge wherever the stain crosses a level
      const rim = Math.max(0, 1 - Math.abs(((wide * 5) % 1) - 0.5) * 16) * 0.05;
      const grit = hash(x + 501, y) * 0.035;
      const k = (y * size + x) * 4, light = wide > 0.5;
      data[k] = light ? 150 : 2;
      data[k + 1] = light ? 168 : 6;
      data[k + 2] = light ? 156 : 9;
      data[k + 3] = 255 * (Math.abs(wide - 0.5) * (light ? 0.3 : 0.85) + rim + grit);
    }
  c.putImageData(px, 0, 0);
  c.lineWidth = 0.7;
  for (let i = 0; i < 420; i++) {
    const a = hash(i, 9) * 6.28, l = 5 + hash(i, 10) * 20;
    c.strokeStyle = hash(i, 11) > 0.45 ? "rgba(196,205,180,0.06)" : "rgba(0,0,0,0.2)";
    wrap(hash(i, 12) * size, hash(i, 13) * size, l, () => {
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(Math.cos(a) * l * 0.5 + 3, Math.sin(a) * l * 0.5 - 2, Math.cos(a) * l, Math.sin(a) * l);
      c.stroke();
    });
  }
  if (vellumCache.size >= MAX_VELLUM) {
    const oldKey = vellumCache.keys().next().value!;
    vellumCache.delete(oldKey);
  }
  vellumCache.set(size, sheet);
  return sheet;
}
