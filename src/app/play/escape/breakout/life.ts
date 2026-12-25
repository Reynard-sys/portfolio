import type { Pen } from "../cel";
import { pool } from "../prisonArt";
import { BIOME_THEME } from "./architecture";
import { hash, veiled } from "./rock";
import type { Run } from "./run";
import { BIOME_LIST, COLS, ROWS, TILE, world, type Biome } from "./world";

// Things that live here and do not care about you until you get close. None of it
// touches play: it reads the run, keeps its own springs, and never writes back.
const { solid, biome: tint } = world.grid;
const rock = (c: number, r: number) => c < 0 || r < 0 || c >= COLS || r >= ROWS || solid[r * COLS + c] === 1;

const wet = world.hazards.filter((h) => ["lava", "spikes", "ice-pit", "abyss", "retract"].includes(h.type));
const busy = (x: number, y: number, pad: number) =>
  wet.some((h) => x > h.x - pad && x < h.x + (h.w ?? 60) + pad && Math.abs(h.y - y) < 90);

type Tuft = { x: number; y: number; biome: Biome; k: number; bend: number; speed: number; cut: number };
type Bug = { x: number; y: number; home: number; biome: Biome; dir: number; gone: number; k: number };
type Drip = { x: number; y1: number; y2: number; biome: Biome; k: number };
type Cell = { x: number; y: number; biome: Biome; k: number; rattle: number };
type Lamp = { x: number; y: number; scare: number };

/** Everything is filed by the column block it stands in, so a frame only visits what it can see. */
const BLOCK = 480;
class Shelf<T extends { x: number }> {
  private rows = new Map<number, T[]>();
  constructor(private at: (item: T) => number) {}
  add(item: T) {
    const key = Math.floor(item.x / BLOCK) * 1000 + Math.floor(this.at(item) / BLOCK);
    (this.rows.get(key) ?? this.rows.set(key, []).get(key)!).push(item);
  }
  *near(x: number, y: number, w: number, h: number) {
    for (let cx = Math.floor(x / BLOCK); cx <= (x + w) / BLOCK; cx++)
      for (let cy = Math.floor(y / BLOCK); cy <= (y + h) / BLOCK; cy++) yield* this.rows.get(cx * 1000 + cy) ?? [];
  }
}

const tufts = new Shelf<Tuft>((t) => t.y);
const bugs = new Shelf<Bug>((b) => b.y);
const drips = new Shelf<Drip>((d) => d.y2);
const cells = new Shelf<Cell>((c) => c.y);
const lamps = new Shelf<Lamp>((l) => l.y);

const GRASSY = new Set<Biome>(["dock", "crimson", "beast", "starvation", "eternal", "newkama", "freezing", "gates"]);
const JAIL = new Set<Biome>(["crimson", "beast", "starvation", "freezing", "eternal"]);

for (let r = 3; r < ROWS; r++)
  for (let c = 2; c < COLS - 2; c++) {
    if (!rock(c, r) || rock(c, r - 1) || rock(c, r - 2)) continue;
    const x = c * TILE;
    const y = r * TILE;
    const biome = BIOME_LIST[tint[(r - 1) * COLS + c]];
    const k = hash(c, r + 31);
    if (busy(x + 20, y, 26)) continue;
    // Growth gathers in beds with bare stone between them
    const bed = Math.sin(c * 0.55 + r * 1.7) + Math.sin(c * 0.21 + r) * 0.8;
    if (GRASSY.has(biome) && bed > 0.15)
      for (let i = 0; i < 3; i++)
        tufts.add({ x: x + 6 + i * 13 + hash(c * 3 + i, r) * 7, y, biome, k: hash(c * 7 + i, r + 3), bend: 0, speed: 0, cut: 0 });
    if (k > 0.93 && !rock(c - 1, r - 1) && !rock(c + 1, r - 1))
      bugs.add({ x: x + 20, y, home: x + 20, biome, dir: k > 0.965 ? 1 : -1, gone: 0, k });
  }

for (let r = 3; r < ROWS - 2; r++)
  for (let c = 2; c < COLS - 2; c++) {
    if (!rock(c, r) || rock(c, r + 1) || hash(c + 9, r) < 0.94) continue;
    let f = r + 1;
    while (f < r + 22 && !rock(c, f)) f++;
    if (f - r < 5 || !rock(c, f)) continue;
    const biome = BIOME_LIST[tint[(r + 1) * COLS + c]];
    if (biome !== "gates") drips.add({ x: c * TILE + 20, y1: (r + 1) * TILE, y2: f * TILE, biome, k: hash(c, r) });
  }

// Prisoners behind the back wall. A niche needs a clear stretch of floor to itself.
for (const z of world.zones) {
  if (!JAIL.has(z.biome) || z.h < 440 || ["abyss", "throat", "threshold"].includes(z.id)) continue;
  for (let c = Math.ceil(z.x / TILE) + 3; c < (z.x + z.w) / TILE - 4; c++) {
    for (let r = Math.floor(z.y / TILE) + 5; r <= (z.y + z.h) / TILE; r++) {
      const x = c * TILE;
      const y = r * TILE;
      let clear = true;
      for (let d = -2; d <= 3 && clear; d++) {
        clear = rock(c + d, r);
        for (let u = 1; u <= 5 && clear; u++) clear = !rock(c + d, r - u);
      }
      const crowded =
        !clear ||
        busy(x, y, 80) ||
        world.items.some((i) => Math.abs(i.x - x) < 130 && Math.abs(i.y - y) < 60) ||
        world.signs.some((s) => Math.abs(s.x - x) < 110 && Math.abs(s.y - y) < 120) ||
        world.landmarks.some((l) => l.kind !== "lightShaft" && l.kind !== "chainSpan" && l.x < x + 90 && l.x + l.w > x - 90 && l.y < y && l.y + l.h > y - 170) ||
        world.solids.some((s) => (s.openWhen || s.breakBy) && Math.abs(s.x + s.w / 2 - x) < 130 && s.y < y && s.y + s.h > y - 160) ||
        world.platforms.some((p) => p.x < x + 80 && p.x + p.w > x - 80 && p.y < y && p.y > y - 190);
      if (crowded || hash(c, r + 77) < 0.55) continue;
      let alone = true;
      for (const other of cells.near(x - 420, y - 200, 840, 400)) if (Math.abs(other.x - x) < 400) alone = false;
      if (alone) cells.add({ x, y, biome: z.biome, k: hash(c, r), rattle: 0 });
    }
  }
}

for (const l of world.landmarks)
  if (["hangingLantern", "brazier", "wallSconce", "harborLamp"].includes(l.kind))
    lamps.add({ x: l.x + l.w / 2, y: l.y + (l.kind === "brazier" ? -8 : l.h * 0.4), scare: 0 });

const leaf = (c: Pen, x: number, y: number, h: number, lean: number, w: number, color: string) => {
  c.beginPath();
  c.moveTo(x - w, y + 2);
  c.quadraticCurveTo(x - w * 0.4 + lean * 0.25, y - h * 0.6, x + lean, y - h * (1 - Math.abs(lean) / (h * 4 + 1)));
  c.quadraticCurveTo(x + w * 0.9 + lean * 0.3, y - h * 0.5, x + w, y + 2);
  c.fillStyle = color;
  c.fill();
};

const BLADE: Record<string, [string, string, number]> = {
  dock: ["#24405a", "#4d7f97", 20],
  gates: ["#2f5872", "#8cc3cf", 18],
  crimson: ["#4a1c2c", "#9a4250", 22],
  beast: ["#174644", "#3f9384", 30],
  starvation: ["#5a4225", "#b08a4c", 26],
  eternal: ["#2b2350", "#7667bd", 22],
  newkama: ["#5a2470", "#d071c4", 24],
  freezing: ["#4f86a4", "#d9f4ff", 15],
};

let clipped: { x: number; y: number; vx: number; vy: number; life: number; spin: number; color: string }[] = [];
let last = 0;

/** Behind the player: the condemned in their cells, and moths around every flame. */
export function drawLifeBehind(c: Pen, g: Run, w: number, h: number, t: number, elapsed: number, reduce: boolean) {
  const dt = Math.min(0.05, elapsed);
  for (const cell of cells.near(g.camX - 120, g.camY, w + 240, h + 200)) {
    const { x, y, k } = cell;
    const th = BIOME_THEME[cell.biome];
    const dx = g.x - x;
    const close = Math.max(0, 1 - Math.hypot(dx, g.y - y) / 260);
    cell.rattle += ((close > 0.25 ? 1 : 0) - cell.rattle) * Math.min(1, dt * 5);
    const arch = (pad: number) => {
      c.beginPath();
      c.moveTo(x - 46 - pad, y);
      c.lineTo(x - 46 - pad, y - 78);
      c.quadraticCurveTo(x - 44 - pad, y - 132 - pad, x, y - 134 - pad);
      c.quadraticCurveTo(x + 44 + pad, y - 132 - pad, x + 46 + pad, y - 78);
      c.lineTo(x + 46 + pad, y);
      c.closePath();
    };
    arch(9);
    c.fillStyle = th.stone;
    c.fill();
    arch(9);
    c.strokeStyle = th.mid;
    c.lineWidth = 1.6;
    c.stroke();
    arch(0);
    c.fillStyle = th.deep;
    c.fill();
    // A high slit window behind them throws a little light down the cell
    pool(c, x + 6, y - 66, 48, 76, th.glow + "5c");
    // One prisoner, breathing. They lift their head when you pass, and come to the bars.
    const up = cell.rattle;
    const breath = reduce ? 0 : Math.sin(t * 1.7 + k * 9) * 1.3;
    const px = x + (k - 0.5) * 26 + Math.max(-9, Math.min(9, dx * 0.05)) * up;
    const head = y - 44 - up * 26 + breath;
    c.fillStyle = "#0a0710";
    c.beginPath();
    c.moveTo(px - 19, y - 2);
    c.quadraticCurveTo(px - 20, head + 16, px - 7, head + 11);
    c.lineTo(px + 7, head + 11);
    c.quadraticCurveTo(px + 20, head + 16, px + 19, y - 2);
    c.closePath();
    c.fill();
    c.beginPath();
    c.ellipse(px, head, 10.5, 12, 0, 0, Math.PI * 2);
    c.fill();
    if (k > 0.5) {
      c.beginPath();
      c.moveTo(px - 11, head + 2);
      c.quadraticCurveTo(px, head + 26, px + 11, head + 2);
      c.fill();
    }
    const blink = (t * 0.5 + k * 7) % 3 < 0.08;
    if (!blink) {
      c.globalAlpha = 0.7 + up * 0.3;
      const look = Math.max(-2.4, Math.min(2.4, dx * 0.03));
      c.fillStyle = "#ffe3a6";
      c.fillRect(px - 5.4 + look, head - 2, 3.2, 2.6);
      c.fillRect(px + 2.2 + look, head - 2, 3.2, 2.6);
      c.globalAlpha = 1;
    }
    const shake = up > 0.6 && !reduce ? Math.sin(t * 34) * 0.9 * (Math.sin(t * 2.3 + k * 6) > 0.2 ? 1 : 0) : 0;
    c.save();
    arch(0);
    c.clip();
    for (let i = 0; i < 6; i++) {
      const bx = x - 40 + i * 16 + shake;
      c.fillStyle = "#0d0a12";
      c.fillRect(bx - 1, y - 136, 6, 136);
      c.fillStyle = "#6b6480";
      c.fillRect(bx, y - 136, 1.6, 136);
    }
    c.fillStyle = "#0d0a12";
    c.fillRect(x - 50, y - 84, 100, 7);
    c.fillStyle = "#6b6480";
    c.fillRect(x - 50, y - 84, 100, 1.6);
    if (up > 0.4)
      for (const i of [1, 4]) {
        c.fillStyle = "#2b2230";
        c.beginPath();
        c.ellipse(x - 38 + i * 16 + shake, head + 20, 5.5, 4, 0, 0, Math.PI * 2);
        c.fill();
      }
    c.restore();
  }

  for (const lamp of lamps.near(g.camX - 80, g.camY - 60, w + 160, h + 120)) {
    const near = Math.hypot(g.x - lamp.x, g.y - 34 - lamp.y);
    if (near < 120 && Math.abs(g.vx) + Math.abs(g.vy) > 300) lamp.scare = 1;
    lamp.scare = Math.max(0, lamp.scare - dt * 0.4);
    if (reduce) continue;
    for (let i = 0; i < 3; i++) {
      const s = t * (1.5 + i * 0.4) + i * 2.1 + lamp.x;
      const r = 20 + i * 8 + lamp.scare * 95;
      const mx = lamp.x + Math.cos(s) * r + Math.sin(s * 2.7) * 7;
      const my = lamp.y + Math.sin(s * 1.3) * r * 0.55 - lamp.scare * 42 + Math.cos(s * 3.1) * 4;
      const flap = 1.2 + Math.abs(Math.sin(t * 22 + i)) * 3.4;
      c.fillStyle = "#e9d3a4";
      c.globalAlpha = 0.72 - lamp.scare * 0.3;
      c.beginPath();
      c.moveTo(mx, my);
      c.lineTo(mx - flap, my - 2.8);
      c.lineTo(mx - flap * 0.6, my + 1.8);
      c.lineTo(mx, my);
      c.lineTo(mx + flap, my - 2.8);
      c.lineTo(mx + flap * 0.6, my + 1.8);
      c.closePath();
      c.fill();
      c.globalAlpha = 1;
    }
  }
}

/** On the floor: growth that bends and can be cut, beetles that bolt, water that falls. */
export function drawLife(c: Pen, g: Run, w: number, h: number, t: number, elapsed: number, reduce: boolean) {
  const dt = Math.min(0.05, elapsed);
  const slash = g.swing > 0;
  const reach = g.aim > 0 ? 34 : 92;
  if (g.time < last) clipped = [];
  last = g.time;

  for (const tuft of tufts.near(g.camX - 40, g.camY - 20, w + 80, h + 80)) {
    if (veiled(tuft.x, tuft.y)) continue;
    const [dark, lit, tall] = BLADE[tuft.biome] ?? BLADE.dock;
    const dx = tuft.x - g.x;
    const level = Math.abs(tuft.y - g.y) < 26;
    const wind = reduce ? 0 : Math.sin(t * 1.3 + tuft.x * 0.012) * 2.6 + Math.sin(t * 3.1 + tuft.x * 0.05) * 0.8;
    let push = 0;
    if (level && Math.abs(dx) < 38) push = Math.sign(dx || 1) * (38 - Math.abs(dx)) * 0.55 + g.vx * 0.022;
    if (g.dash > 0 && level && Math.abs(dx) < 90) push += Math.sign(g.vx) * 13;
    tuft.speed += ((wind + push - tuft.bend) * 150 - tuft.speed * 11) * dt;
    tuft.bend += tuft.speed * dt;
    tuft.cut = Math.max(0, tuft.cut - dt / 14);
    if (slash && !tuft.cut && Math.abs(tuft.y - g.y) < 40 && dx * g.strike > -20 && dx * g.strike < reach) {
      tuft.cut = 1;
      if (clipped.length < 90)
        for (let i = 0; i < 2; i++)
          clipped.push({ x: tuft.x, y: tuft.y - 10, vx: g.strike * (60 + tuft.k * 170), vy: -120 - hash(i, tuft.x) * 170, life: 0.9, spin: tuft.k * 6 + i, color: i ? lit : dark });
    }
    // Cut growth leaves a stub and comes back while you are away
    const grown = tuft.cut > 0.25 ? 0.28 : 1 - tuft.cut * 2.88;
    const size = tall * (0.55 + tuft.k * 0.75) * grown;
    const lean = tuft.bend * (0.6 + tuft.k * 0.5) * (size / tall);
    leaf(c, tuft.x + 3, tuft.y, size * 0.72, lean * 0.7 + 4, 2.3, dark);
    leaf(c, tuft.x, tuft.y, size, lean, 2, tuft.k > 0.55 ? lit : dark);
    if (grown < 1) continue;
    const tipX = tuft.x + lean;
    const tipY = tuft.y - size;
    if (tuft.biome === "eternal" && tuft.k > 0.86) {
      pool(c, tipX, tipY, 15, 15, "#b9a4ff66");
      c.fillStyle = "#e6dcff";
      c.fillRect(tipX - 1.8, tipY - 1.8, 3.6, 4.4);
    } else if (tuft.biome === "newkama" && tuft.k > 0.8) {
      c.fillStyle = tuft.k > 0.9 ? "#ffd884" : "#ff9ad8";
      for (let i = 0; i < 5; i++) c.fillRect(tipX - 1.4 + Math.cos(i * 1.26) * 3, tipY - 1.4 + Math.sin(i * 1.26) * 3, 2.8, 2.8);
    } else if (tuft.biome === "starvation" && tuft.k > 0.6) {
      for (let i = 0; i < 4; i++) {
        c.fillStyle = "#cfa862";
        c.fillRect(tipX - 1.4 - lean * i * 0.06, tipY + i * 2.7, 2.8, 2);
      }
    } else if (tuft.biome === "crimson" && tuft.k > 0.88) {
      c.fillStyle = "#ff7d68";
      c.beginPath();
      c.arc(tipX, tipY, 2.4, 0, 7);
      c.fill();
    }
  }

  clipped = clipped.filter((p) => (p.life -= dt) > 0);
  for (const p of clipped) {
    p.vy += 620 * dt;
    p.vx *= 1 - 2.4 * dt;
    p.x += p.vx * dt;
    p.y += Math.min(p.vy, 90) * dt;
    const a = p.spin + p.life * 7;
    c.globalAlpha = Math.min(1, p.life * 2);
    c.fillStyle = p.color;
    c.beginPath();
    c.moveTo(p.x + Math.cos(a) * 6, p.y + Math.sin(a) * 6);
    c.lineTo(p.x - Math.sin(a) * 1.8, p.y + Math.cos(a) * 1.8);
    c.lineTo(p.x - Math.cos(a) * 6, p.y - Math.sin(a) * 6);
    c.fill();
    c.globalAlpha = 1;
  }

  for (const bug of bugs.near(g.camX - 60, g.camY - 20, w + 120, h + 60)) {
    if (veiled(bug.x, bug.y)) continue;
    const dx = bug.x - g.x;
    const seen = Math.abs(dx) < 150 && Math.abs(bug.y - g.y) < 90;
    if (seen && !bug.gone) bug.dir = Math.sign(dx) || 1;
    const run = seen || bug.gone > 0;
    if (run) {
      const c1 = Math.floor((bug.x + bug.dir * 16) / TILE);
      const r1 = Math.round(bug.y / TILE);
      if (rock(c1, r1) && !rock(c1, r1 - 1)) bug.x += bug.dir * 210 * dt;
      bug.gone = seen ? Math.min(1, bug.gone + dt * 1.8) : Math.max(0, bug.gone - dt * 0.25);
    } else {
      bug.x += (bug.home - bug.x) * Math.min(1, dt * 0.8);
    }
    const show = 1 - Math.max(0, bug.gone - 0.6) / 0.4;
    if (show <= 0.02) continue;
    const th = BIOME_THEME[bug.biome];
    const y = bug.y - 1 + (1 - show) * 9;
    c.save();
    c.beginPath();
    c.rect(bug.x - 14, bug.y - 16, 28, 16);
    c.clip();
    for (let i = -1; i <= 1; i++) {
      const step = run && !reduce ? Math.sin(t * 46 + i * 2) * 2 : 0;
      c.fillStyle = "#050308";
      c.fillRect(bug.x + i * 4.6 + step, y - 3.4, 1.4, 4);
    }
    c.beginPath();
    c.ellipse(bug.x, y - 4.6, 8, 4.8, 0, Math.PI, 0);
    c.lineTo(bug.x + 8, y - 2.4);
    c.lineTo(bug.x - 8, y - 2.4);
    c.closePath();
    c.fillStyle = "#0b0810";
    c.fill();
    c.strokeStyle = th.rim + "aa";
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(bug.x, y - 4.6, 7, 4, 0, Math.PI * 1.1, Math.PI * 1.75);
    c.stroke();
    c.fillStyle = th.glow;
    c.fillRect(bug.x + bug.dir * 7 - 1, y - 4.6, 1.8, 1.8);
    c.restore();
  }

  if (!reduce)
    for (const d of drips.near(g.camX, g.camY - 40, w, h + 700)) {
      if (veiled(d.x, d.y2)) continue;
      const hot = d.biome === "blazing";
      const color = hot ? "#ff9a3c" : BIOME_THEME[d.biome].rim;
      const drop = d.y2 - d.y1;
      const fall = Math.sqrt((2 * drop) / 900);
      const cycle = 2.6 + d.k * 3.4;
      const u = (t + d.k * 60) % cycle;
      if (u < 1) {
        c.fillStyle = color + "aa";
        c.beginPath();
        c.ellipse(d.x, d.y1 + 2 + u * 2, 1.7, 2 + u * 3, 0, 0, 7);
        c.fill();
      } else if (u < 1 + fall) {
        c.fillStyle = color + "bb";
        c.fillRect(d.x - 0.9, d.y1 + 450 * (u - 1) ** 2, 1.8, 8);
      } else if (u < 1 + fall + 0.45) {
        const s = (u - 1 - fall) / 0.45;
        c.globalAlpha = 1 - s;
        c.strokeStyle = color;
        c.lineWidth = 1.4;
        c.beginPath();
        c.ellipse(d.x, d.y2 - 1, 3 + s * 15, 1 + s * 2, 0, Math.PI, 0);
        c.stroke();
        for (const dir of [-1, 1]) c.fillRect(d.x + dir * s * 13, d.y2 - 3 - Math.sin(s * Math.PI) * 9, 1.6, 1.6);
        c.globalAlpha = 1;
      }
    }
}

/** Closer than the player: dark shapes along the very bottom of the frame, sliding faster than the room. */
export function drawForeground(c: Pen, g: Run, w: number, h: number, t: number, reduce: boolean) {
  const biome = g.zone.biome;
  if (g.zone.openSky || biome === "gates") return;
  const speed = 1.42;
  const gap = 520;
  const offset = g.camX * speed;
  const jail = biome === "alert" || biome === "mirror";
  c.fillStyle = "#030206";
  for (let i = Math.floor(offset / gap) - 1; i <= (offset + w) / gap + 1; i++) {
    const k = hash(i, g.zone.floor + 3);
    if (k < 0.34) continue;
    const x = i * gap - offset + k * 210;
    // Rise and fall with the camera a little, but never climb into the play space
    const y = h + 14 + Math.sin(g.camY * 0.004 + i) * 9;
    const sway = reduce ? 0 : Math.sin(t * 0.8 + i) * 5;
    c.globalAlpha = 0.82;
    if (jail) {
      // Snapped railings and slack cable
      for (let b = 0; b < 4; b++) c.fillRect(x + b * 34, y - 40 - hash(i, b) * 26, 8, 90);
      c.fillRect(x - 14, y - 34, 142, 9);
    } else {
      for (let b = 0; b < 7; b++) {
        const lean = (b - 3) * 15 + sway;
        leaf(c, x + b * 14, y + 10, 46 + hash(i, b) * 34 - Math.abs(b - 3) * 6, lean, 7, "#030206");
      }
      c.beginPath();
      c.ellipse(x + 44, y + 12, 96, 26, 0, 0, 7);
      c.fill();
    }
  }
  c.globalAlpha = 1;
}
