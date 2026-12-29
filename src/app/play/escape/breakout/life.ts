import type { Pen } from "../cel";
import { BIOME_THEME } from "./architecture";
import { hash, veiled } from "./rock";
import type { Run } from "./run";
import { heroJustLanded, stepSway, swayEpoch } from "./sway";
import { BIOME_LIST, COLS, ROWS, TILE, world, type Biome } from "./world";

// Things that live here and do not care about you until you get close. None of it
// touches play: it reads the run, keeps its own springs, and never writes back.
const { solid, biome: tint } = world.grid;
const rock = (c: number, r: number) => c < 0 || r < 0 || c >= COLS || r >= ROWS || solid[r * COLS + c] === 1;

const wet = world.hazards.filter((h) => ["lava", "spikes", "ice-pit", "abyss", "retract"].includes(h.type));
const busy = (x: number, y: number, pad: number) =>
  wet.some((h) => x > h.x - pad && x < h.x + (h.w ?? 60) + pad && y >= h.y - 60 && y <= h.y + h.h + 60);

type Tuft = { x: number; y: number; biome: Biome; k: number; bend: number; speed: number; cut: number; epoch: number };
type Bug = { x: number; y: number; home: number; biome: Biome; dir: number; gone: number; k: number; epoch: number };
type Drip = { x: number; y1: number; y2: number; biome: Biome; k: number };
type Cell = { x: number; y: number; biome: Biome; k: number; rattle: number; epoch: number };
type Lamp = { x: number; y: number; scare: number; epoch: number };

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
        tufts.add({ x: x + 6 + i * 13 + hash(c * 3 + i, r) * 7, y, biome, k: hash(c * 7 + i, r + 3), bend: 0, speed: 0, cut: 0, epoch: -1 });
    if (k > 0.93 && !rock(c - 1, r - 1) && !rock(c + 1, r - 1))
      bugs.add({ x: x + 20, y, home: x + 20, biome, dir: k > 0.965 ? 1 : -1, gone: 0, k, epoch: -1 });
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
      if (alone) cells.add({ x, y, biome: z.biome, k: hash(c, r), rattle: 0, epoch: -1 });
    }
  }
}

for (const l of world.landmarks)
  if (["hangingLantern", "brazier", "wallSconce", "harborLamp"].includes(l.kind))
    lamps.add({ x: l.x + l.w / 2, y: l.y + (l.kind === "brazier" ? -8 : l.h * 0.4), scare: 0, epoch: -1 });

const tipOf = (x: number, y: number, h: number, lean: number) => {
  const ang = Math.max(-1.18, Math.min(1.18, lean / Math.max(8, h)));
  return [x + Math.sin(ang) * h, y - Math.cos(ang) * h] as const;
};

const leaf = (c: Pen, x: number, y: number, h: number, lean: number, w: number, color: string, ink: string) => {
  const [tx, ty] = tipOf(x, y, h, lean);
  const mx = (x + tx) * 0.5 - (tx - x) * 0.14;
  const my = y - (y - ty) * 0.58;
  c.beginPath();
  c.moveTo(x - w, y + 2);
  c.quadraticCurveTo(mx - w * 0.45, my, tx, ty);
  c.quadraticCurveTo(mx + w * 0.85, my + 1.5, x + w, y + 2);
  c.closePath();
  c.strokeStyle = ink;
  c.lineWidth = 1.6;
  c.lineJoin = "round";
  c.stroke();
  c.fillStyle = color;
  c.fill();
};

const BLADE: Record<string, [string, string, string, number]> = {
  dock: ["#24405a", "#4d7f97", "#0d1624", 20],
  gates: ["#2f5872", "#8cc3cf", "#0e1928", 18],
  crimson: ["#361622", "#5e2938", "#1a0812", 20],
  beast: ["#174644", "#3f9384", "#09181c", 30],
  starvation: ["#5a4225", "#b08a4c", "#1b1109", 26],
  eternal: ["#2b2350", "#7667bd", "#120c24", 22],
  newkama: ["#5a2470", "#d071c4", "#210a28", 24],
  freezing: ["#4f86a4", "#d9f4ff", "#0c1b2c", 16],
};

let clipped: { x: number; y: number; vx: number; vy: number; life: number; spin: number; color: string; ink: string }[] = [];
let lastEpoch = -1;

/** Behind the player: the condemned in their cells, and moths around every flame. */
export function drawLifeBehind(c: Pen, g: Run, w: number, h: number, t: number, elapsed: number, reduce: boolean) {
  const epoch = stepSway(g, t, elapsed, reduce);
  const dt = Math.min(0.05, elapsed);
  for (const cell of cells.near(g.camX - 120, g.camY, w + 240, h + 200)) {
    if (cell.epoch !== epoch) {
      cell.rattle = 0;
      cell.epoch = epoch;
    }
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
    // A faint angled slit-light band on the back wall of the cell (matte cel, no glow halo).
    c.save();
    arch(0);
    c.clip();
    c.globalAlpha = 0.22;
    c.fillStyle = th.mid;
    c.beginPath();
    c.moveTo(x - 14, y - 124);
    c.lineTo(x + 14, y - 120);
    c.lineTo(x + 30, y - 14);
    c.lineTo(x - 12, y - 10);
    c.closePath();
    c.fill();
    c.restore();

    // Hunched, hand-cut prisoner silhouette tucked into its shoulders behind the bars.
    const up = cell.rattle;
    const ft12 = reduce ? 0 : Math.floor(t * 12) / 12;
    const breath = reduce ? 0 : Math.sin(ft12 * 1.6 + k * 9) * 1.1;
    const dir = k > 0.5 ? 1 : -1;
    // Anchor resting face near one of the open bar gaps (-14, 2, or 18) so both eyes read cleanly.
    const gapX = k < 0.34 ? -14 : k < 0.67 ? 2 : 18;
    const px = x + gapX - dir * 2.2 + Math.max(-7, Math.min(7, dx * 0.04)) * up;
    const topY = y - 48 - up * 22 + breath;
    const humpY = topY + 2 - breath * 0.5;
    const sx = (ox: number) => px + dir * ox;

    c.save();
    arch(0);
    c.clip();
    c.beginPath();
    c.moveTo(sx(-21), y + 1);
    c.lineTo(sx(-22), y - 24);
    c.lineTo(sx(-19), humpY + 12);
    c.lineTo(sx(-12), humpY + 1);
    c.lineTo(sx(-3), topY - 1);
    c.lineTo(sx(6), topY + 2.5);
    c.lineTo(sx(11.5), topY + 9.5);
    c.lineTo(sx(9.5), topY + 17.5);
    c.lineTo(sx(14.5), topY + 22);
    c.lineTo(sx(18), y - 20);
    c.lineTo(sx(16), y + 1);
    c.closePath();
    c.fillStyle = "#08060e";
    c.fill();
    // Quiet upper-left cel catch-ridge so the hunched form separates from the dark cell wall.
    c.save();
    c.globalAlpha = 0.52;
    c.strokeStyle = th.mid;
    c.lineWidth = 1.6;
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(sx(-19), humpY + 12);
    c.lineTo(sx(-12), humpY + 1);
    c.lineTo(sx(-3), topY - 1);
    c.lineTo(sx(6), topY + 2.5);
    c.stroke();
    c.restore();

    // Two small uneven hand-cut eyes that blink rarely (every 7.5-12.7s).
    const blinkPeriod = 7.5 + k * 5.2;
    const blink = !reduce && ((t + k * 23) % blinkPeriod) < 0.14;
    if (!blink) {
      const look = Math.max(-1.8, Math.min(1.8, dx * 0.02));
      const ex = sx(2.2) + look;
      const ey = topY + 11.2;
      c.globalAlpha = 0.72 + up * 0.24;
      c.fillStyle = "#ecd8a6";
      // Left eye: slightly wider, subtly angled inward.
      c.beginPath();
      c.moveTo(ex - 4.4, ey - 0.6);
      c.lineTo(ex - 1.8, ey - 1.1);
      c.lineTo(ex - 2.0, ey + 0.7);
      c.lineTo(ex - 4.1, ey + 0.9);
      c.closePath();
      c.fill();
      // Right eye: slightly smaller and offset half a pixel lower.
      c.beginPath();
      c.moveTo(ex + 0.8, ey - 0.3);
      c.lineTo(ex + 2.9, ey - 0.5);
      c.lineTo(ex + 2.5, ey + 1.0);
      c.lineTo(ex + 1.0, ey + 0.8);
      c.closePath();
      c.fill();
      c.globalAlpha = 1;
    }

    const shake = up > 0.6 && !reduce ? Math.sin(ft12 * 30) * 0.9 * (Math.sin(t * 2.3 + k * 6) > 0.2 ? 1 : 0) : 0;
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
      for (const [idx, bar] of [[0, 1], [1, 4]] as const) {
        const hx = x - 38 + bar * 16 + shake;
        const hy = topY + 23 + idx * 3;
        c.fillStyle = "#09060f";
        c.beginPath();
        c.moveTo(hx - 5.2, hy - 2.4);
        c.lineTo(hx + 4.8, hy - 3.2);
        c.lineTo(hx + 5.4, hy + 2.6);
        c.lineTo(hx - 4.4, hy + 3.1);
        c.closePath();
        c.fill();
        c.fillStyle = "#2b2230";
        c.beginPath();
        c.moveTo(hx - 3.8, hy - 1.4);
        c.lineTo(hx + 3.4, hy - 2);
        c.lineTo(hx + 3.8, hy + 1.4);
        c.lineTo(hx - 3.2, hy + 1.8);
        c.closePath();
        c.fill();
      }
    c.restore();
  }

  for (const lamp of lamps.near(g.camX - 80, g.camY - 60, w + 160, h + 120)) {
    if (lamp.epoch !== epoch) {
      lamp.scare = 0;
      lamp.epoch = epoch;
    }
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
  const epoch = swayEpoch();
  const landed = heroJustLanded();
  if (epoch !== lastEpoch) {
    clipped = [];
    lastEpoch = epoch;
  }

  for (const tuft of tufts.near(g.camX - 40, g.camY - 20, w + 80, h + 80)) {
    if (tuft.biome === "dock" || tuft.biome === "gates" || veiled(tuft.x, tuft.y)) continue;
    if (tuft.epoch !== epoch) {
      tuft.bend = tuft.speed = tuft.cut = 0;
      tuft.epoch = epoch;
    }
    const [dark, lit, ink, tall] = BLADE[tuft.biome] ?? BLADE.dock;
    const dx = tuft.x - g.x;
    const level = Math.abs(tuft.y - g.y) < 34;
    if (reduce) {
      tuft.bend = tuft.speed = 0;
    } else {
      const wind = Math.sin(t * 1.2 + tuft.x * 0.013) * 1.9 + Math.sin(t * 2.8 + tuft.x * 0.047) * 0.6;
      let push = 0;
      if (level && Math.abs(dx) < 48) {
        const away = Math.sign(dx || (g.vx >= 0 ? 1 : -1));
        const prox = 1 - Math.abs(dx) / 48;
        push = away * prox * 20 + g.vx * 0.048 * prox;
        if (Math.abs(dx) < 18 && Math.abs(g.vx) > 40) push += Math.sign(g.vx) * 14;
      }
      if (g.dash > 0 && Math.abs(tuft.y - g.y) < 52 && Math.abs(dx) < 115) {
        push += Math.sign(g.vx || g.face || 1) * 26 * (1 - Math.abs(dx) / 115);
      }
      if (landed && Math.abs(tuft.y - g.y) < 30 && Math.abs(dx) < 95) {
        tuft.speed += Math.sign(dx || 1) * (1 - Math.abs(dx) / 95) * 260;
      }
      if (slash && Math.abs(tuft.y - g.y) < 44 && dx * g.strike >= reach && dx * g.strike < reach + 50) {
        tuft.speed += g.strike * 180 * dt * 60;
      }
      // Spring constants tuned so deflected blades spring back cleanly in 0.4 s.
      const steps = dt > 0.02 ? 2 : 1;
      const sdt = dt / steps;
      const target = wind + push;
      for (let i = 0; i < steps; i++) {
        tuft.speed += ((target - tuft.bend) * 225 - tuft.speed * 18) * sdt;
        tuft.bend += tuft.speed * sdt;
      }
      const maxBend = tall * 1.15;
      if (tuft.bend > maxBend) tuft.bend = maxBend;
      else if (tuft.bend < -maxBend) tuft.bend = -maxBend;
    }
    tuft.cut = Math.max(0, tuft.cut - dt / 14);
    if (slash && !tuft.cut && Math.abs(tuft.y - g.y) < 40 && dx * g.strike > -20 && dx * g.strike < reach) {
      tuft.cut = 1;
      if (clipped.length < 90)
        for (let i = 0; i < 2; i++)
          clipped.push({
            x: tuft.x,
            y: tuft.y - 10,
            vx: g.strike * (60 + tuft.k * 170),
            vy: -120 - hash(i, tuft.x) * 170,
            life: 0.9,
            spin: tuft.k * 6 + i,
            color: i ? lit : dark,
            ink,
          });
    }
    // Cut growth leaves a stub and comes back while you are away
    const grown = tuft.cut > 0.25 ? 0.28 : 1 - tuft.cut * 2.88;
    const size = tall * (0.55 + tuft.k * 0.75) * grown;
    const lean = tuft.bend * (0.7 + tuft.k * 0.4) * (size / tall);
    if (tuft.biome === "crimson") {
      // Keep the safe ground cover low and rounded beside the pointed briars.
      const r = size * 0.24;
      c.save();
      c.translate(tuft.x, tuft.y - 1);
      c.rotate(Math.max(-0.55, Math.min(0.55, lean * 0.032)));
      for (const side of [-1, 1]) {
        c.beginPath();
        c.ellipse(side * r, -r * 0.55, 1.4 * r, r * 0.58, -side * (0.4 + tuft.k * 0.2), 0, Math.PI * 2);
        c.fillStyle = side < 0 ? lit : dark;
        c.fill();
        c.strokeStyle = ink;
        c.lineWidth = 1.2;
        c.stroke();
      }
      c.restore();
      continue;
    }
    if (tuft.biome === "freezing") {
      // Soft rounded snowdrift puffs and low matte ice pebbles so sharp triangles mean hazards only.
      const r = 3.2 + tuft.k * 3.8;
      c.save();
      c.beginPath();
      c.arc(tuft.x, tuft.y + 1, r, Math.PI, 0);
      c.closePath();
      c.fillStyle = tuft.k > 0.5 ? "#9bd2e6" : "#6ca2be";
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 1.4;
      c.stroke();
      if (tuft.k > 0.35) {
        c.beginPath();
        c.arc(tuft.x - r * 0.35, tuft.y - r * 0.2, r * 0.42, Math.PI, 0);
        c.fillStyle = "#cdeeff";
        c.fill();
      }
      c.restore();
      continue;
    }
    leaf(c, tuft.x + 3.2, tuft.y, size * 0.68, lean * 0.78 + 3.5, 2.3, dark, ink);
    leaf(c, tuft.x, tuft.y, size, lean, 2.1, tuft.k > 0.45 ? lit : dark, ink);
    if (tuft.k > 0.62) leaf(c, tuft.x - 3.6, tuft.y, size * 0.46, lean * 0.62 - 2.6, 1.6, dark, ink);
    if (grown < 1) continue;
    const [tipX, tipY] = tipOf(tuft.x, tuft.y, size, lean);
    if (tuft.biome === "eternal" && tuft.k > 0.84) {
      c.beginPath();
      c.ellipse(tipX, tipY - 1, 2.6, 4.2, lean * 0.02, 0, Math.PI * 2);
      c.strokeStyle = ink;
      c.lineWidth = 1.4;
      c.stroke();
      c.fillStyle = "#cfc0ff";
      c.fill();
      c.fillStyle = "#f2ecff";
      c.beginPath();
      c.arc(tipX - 0.7, tipY - 2, 1.1, 0, Math.PI * 2);
      c.fill();
    } else if (tuft.biome === "newkama" && tuft.k > 0.8) {
      const petal = tuft.k > 0.9 ? "#ffd884" : "#ff9ad8";
      c.strokeStyle = ink;
      c.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + tuft.k;
        c.beginPath();
        c.arc(tipX + Math.cos(a) * 2.4, tipY + Math.sin(a) * 2.4, 2, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = petal;
        c.fill();
      }
      c.fillStyle = "#fff4d0";
      c.beginPath();
      c.arc(tipX, tipY, 1.4, 0, Math.PI * 2);
      c.fill();
    } else if (tuft.biome === "starvation" && tuft.k > 0.6) {
      const dxTip = (tipX - tuft.x) / Math.max(8, size);
      const dyTip = (tipY - tuft.y) / Math.max(8, size);
      for (let i = 0; i < 4; i++) {
        const gx = tipX - dxTip * i * 3.1;
        const gy = tipY - dyTip * i * 3.1;
        c.beginPath();
        c.ellipse(gx, gy, 2.2, 1.3, Math.atan2(dyTip, dxTip) + (i & 1 ? 0.5 : -0.5), 0, Math.PI * 2);
        c.strokeStyle = ink;
        c.lineWidth = 1;
        c.stroke();
        c.fillStyle = i < 2 ? "#e2be76" : "#b8904e";
        c.fill();
      }
    }
  }

  clipped = clipped.filter((p) => (p.life -= dt) > 0);
  for (const p of clipped) {
    p.vy += 620 * dt;
    p.vx *= 1 - 2.4 * dt;
    p.x += p.vx * dt;
    p.y += Math.min(p.vy, 90) * dt;
    const stepped = Math.floor(p.life * 24) / 24;
    const a = p.spin + stepped * 7;
    c.globalAlpha = Math.min(1, p.life * 2);
    c.beginPath();
    c.moveTo(p.x + Math.cos(a) * 6, p.y + Math.sin(a) * 6);
    c.lineTo(p.x - Math.sin(a) * 2, p.y + Math.cos(a) * 2);
    c.lineTo(p.x - Math.cos(a) * 6, p.y - Math.sin(a) * 6);
    c.closePath();
    c.strokeStyle = p.ink;
    c.lineWidth = 1.4;
    c.stroke();
    c.fillStyle = p.color;
    c.fill();
    c.globalAlpha = 1;
  }

  for (const bug of bugs.near(g.camX - 60, g.camY - 20, w + 120, h + 60)) {
    if (veiled(bug.x, bug.y)) continue;
    if (bug.epoch !== epoch) {
      bug.x = bug.home;
      bug.gone = 0;
      bug.epoch = epoch;
    }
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
    c.fillStyle = th.mid;
    c.fill();
    c.strokeStyle = "#0b0810";
    c.lineWidth = 1.6;
    c.stroke();
    // Wing cases, a head and two feelers, so it reads as a beetle and not a smudge
    c.beginPath();
    c.moveTo(bug.x - bug.dir, y - 9);
    c.lineTo(bug.x - bug.dir * 2, y - 2.6);
    c.moveTo(bug.x + bug.dir * 8, y - 5);
    c.quadraticCurveTo(bug.x + bug.dir * 11, y - 8, bug.x + bug.dir * 12.5, y - 7);
    c.stroke();
    c.fillStyle = "#0b0810";
    c.beginPath();
    c.arc(bug.x + bug.dir * 7.4, y - 3.8, 2.7, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = th.rim + "cc";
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
