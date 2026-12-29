import { fitting, gear, gearRun, shelf, spear, target, teeth } from "./scenery";
import { drawHangingChain, drawSwayChain, swayHang, swayRing } from "./sway";
import { heatHaze } from "./inkFlow";
import { flow } from "./liquid";
import { bake } from "./atmosphere";
import { dot, type Pen } from "../cel";
import { roomBiome } from "./ink";
import { hash } from "./rock";
import {
  ceilingPlateCel,
  drawBoltedChain,
  drawSawEndCaps,
  drawSawMount,
  findOverhead,
  ironPalette,
  ringChainPlans,
  sawMounts,
  spikeCollarsOn,
} from "./hang";
import { cel, lick, paint, path, poly, smooth, stamp, tone, type V } from "./shotArt";
import {
  COLS, CRUMBLE_SECONDS, REFORM_SECONDS, ROWS, TILE, flipState, flipWarningLeft, hazardPos, retractState, springs, world,
  type Biome, type Hazard, type Landmark, type Platform, type Solid, type Zone,
} from "./world";

export type BiomeTheme = {
  deep: string; // Deepest foreground solid silhouette (always darker than bg!)
  stone: string; // Sculpted stone bevel / relief tone
  mid: string; // Secondary stone / architectural highlight
  rim: string; // Crisp walkable edge & thin architectural catch-light
  bg: string; // Atmospheric fog backdrop
  haze: string; // Soft ambient depth mist
  glow: string; // Warm light source accent (lanterns, braziers, lava)
  cavern?: boolean;
  industrial?: boolean;
};

/**
 * Disciplined Hollow Knight / Silksong 4-band value palettes:
 * Solid foreground terrain is ALWAYS the richest dark silhouette, while
 * atmospheric midground arches recede quietly into the biome's mist.
 */
export const BIOME_THEME: Record<Biome, BiomeTheme> = {
  dock: {
    deep: "#0b111c",
    stone: "#182436",
    mid: "#2b3e57",
    rim: "#a8c7db",
    bg: "#12243d",
    haze: "#1b3659",
    glow: "#ffca72",
  },
  crimson: {
    deep: "#0c070e",
    stone: "#1e111b",
    mid: "#3b1e2c",
    rim: "#c97976",
    bg: "#1e0f1c",
    haze: "#361829",
    glow: "#ffae62",
    cavern: true,
  },
  beast: {
    deep: "#070e12",
    stone: "#112229",
    mid: "#224047",
    rim: "#74bfb5",
    bg: "#10242c",
    haze: "#1a3c45",
    glow: "#ffc972",
    cavern: true,
  },
  starvation: {
    deep: "#100b08",
    stone: "#261a11",
    mid: "#4a3320",
    rim: "#d9ae6c",
    bg: "#261910",
    haze: "#422b1a",
    glow: "#ffbc5e",
    industrial: true,
  },
  blazing: {
    deep: "#110706",
    stone: "#29120e",
    mid: "#4f2219",
    rim: "#e88b54",
    bg: "#2b120d",
    haze: "#521f14",
    glow: "#ff8038",
    industrial: true,
  },
  mirror: {
    deep: "#090b18",
    stone: "#181d38",
    mid: "#2d3763",
    rim: "#9beaff",
    bg: "#141a36",
    haze: "#232d5c",
    glow: "#ffe98c",
    industrial: true,
  },
  freezing: {
    deep: "#060e19",
    stone: "#10253b",
    mid: "#1f4466",
    rim: "#9ee8ff",
    bg: "#0e243d",
    haze: "#193f63",
    glow: "#a8f2ff",
    cavern: true,
  },
  newkama: {
    deep: "#100712",
    stone: "#261228",
    mid: "#4a224a",
    rim: "#f59ec8",
    bg: "#29122c",
    haze: "#471e4a",
    glow: "#ffd478",
    cavern: true,
  },
  eternal: {
    deep: "#080612",
    stone: "#17122b",
    mid: "#2d2352",
    rim: "#a890e0",
    bg: "#130e26",
    haze: "#241b45",
    glow: "#c7a3ff",
  },
  alert: {
    deep: "#0d060b",
    stone: "#22101a",
    mid: "#421b2b",
    rim: "#eb6f7a",
    bg: "#1f0c17",
    haze: "#3d1424",
    glow: "#ff5a68",
    industrial: true,
  },
  gates: {
    deep: "#0a1220",
    stone: "#192a42",
    mid: "#2d486b",
    rim: "#ffe088",
    bg: "#112642",
    haze: "#1d3d66",
    glow: "#ffe284",
  },
};

const INK = "#05040a";
const GOLD = "#ffdc87";

function box(c: Pen, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function line(c: Pen, x1: number, y1: number, x2: number, y2: number, color: string, w = 2) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}

const solidGrid = (c: number, r: number) => c < 0 || r < 0 || c >= COLS || r >= ROWS || world.grid.solid[r * COLS + c] === 1;

/** Scan downward into the grid for a solid floor, or upward for a ceiling. */
function scanSolidY(wx: number, startY: number, dir: -1 | 1, maxDist: number) {
  const col = Math.floor(wx / TILE);
  const r0 = Math.floor(startY / TILE);
  const steps = Math.ceil(maxDist / TILE);
  for (let i = 0; i <= steps; i++) {
    const r = r0 + i * dir;
    if (r < 0 || r >= ROWS) return null;
    if (solidGrid(col, r)) return dir > 0 ? r * TILE : (r + 1) * TILE;
  }
  return null;
}

/** Check if solid ceiling bedrock drops into the crown of a portal archway. */
function portalDropY(lm: Landmark) {
  const c0 = Math.floor((lm.x + 36) / TILE);
  const c1 = Math.floor((lm.x + lm.w - 36) / TILE);
  const r0 = Math.floor(lm.y / TILE);
  const r1 = Math.floor((lm.y + 130) / TILE);
  let lowest = lm.y;
  for (let r = r0; r <= r1; r++) {
    for (let col = c0; col <= c1; col++) {
      if (solidGrid(col, r)) lowest = Math.max(lowest, (r + 1) * TILE);
    }
  }
  return lowest > lm.y ? lowest : 0;
}

function portalArchCel(lm: Landmark, crownDrop = 0) {
  const th = BIOME_THEME[lm.biome];
  const { w } = lm;
  const h = crownDrop > 0 ? Math.max(140, lm.y + lm.h - crownDrop) : lm.h;
  const cx = w / 2;
  const innerW = w * 0.62;
  const archTop = crownDrop > 0 ? 28 : 38;
  const shoulderY = crownDrop > 0 ? Math.min(72, h * 0.36) : 110;
  const seed = Math.floor(lm.x * 0.11 + lm.y * 0.07);
  const ink = tone(th.deep, -0.35);
  const hi = tone(th.mid, 0.22);
  return cel(`portalArch-${lm.biome}-${lm.x}-${lm.y}-${w}-${h}-${crownDrop}`, [-14, -14, w + 14, h + 8], (g) => {
    const r = (i: number) => hash(seed + i * 23, lm.y + i * 13);
    const j = (i: number, a = 3) => (r(i) - 0.5) * a;

    // Hand-cut pointed Gothic stone archway silhouette with chipped outer piers and arched extrados.
    const outerPts: V[] = [
      [0 + j(1, 2), h],
      [-1.5 + j(2, 3), h * 0.72],
      [1.2 + j(3, 3), h * 0.48],
      [-1 + j(4, 2.5), shoulderY],
      [w * 0.02 + j(32, 2.5), shoulderY * 0.76],
      [w * 0.075 + j(5, 2.5), shoulderY * 0.52],
      [w * 0.165 + j(6, 2.5), shoulderY * 0.31],
      [w * 0.29 + j(7, 2.5), shoulderY * 0.14],
      [w * 0.41 + j(33, 2), shoulderY * 0.05],
      [cx + j(8, 1.8), -1 + j(9, 1.8)],
      [w * 0.59 + j(34, 2), shoulderY * 0.055],
      [w * 0.71 + j(10, 2.5), shoulderY * 0.15],
      [w * 0.835 + j(11, 2.5), shoulderY * 0.32],
      [w * 0.925 + j(12, 2.5), shoulderY * 0.54],
      [w * 0.98 + j(35, 2.5), shoulderY * 0.78],
      [w + 1 + j(13, 2.5), shoulderY + 2],
      [w - 1.5 + j(14, 3), h * 0.5],
      [w + 1 + j(15, 3), h * 0.74],
      [w + j(16, 2), h],
    ];
    const inL = cx - innerW / 2;
    const inR = cx + innerW / 2;
    const inShoulder = crownDrop > 0 ? Math.min(48, h * 0.26) : 86;
    const innerPts: V[] = [
      [inR + j(20, 2), h],
      [inR - 0.8 + j(21, 2), h * 0.65],
      [inR + j(22, 2), archTop + inShoulder],
      [cx + innerW * 0.44 + j(23, 2), archTop + inShoulder * 0.56],
      [cx + innerW * 0.28 + j(24, 2), archTop + inShoulder * 0.23],
      [cx + j(25, 1.5), archTop + j(26, 1.5)],
      [cx - innerW * 0.28 + j(27, 2), archTop + inShoulder * 0.24],
      [cx - innerW * 0.44 + j(28, 2), archTop + inShoulder * 0.57],
      [inL + j(29, 2), archTop + inShoulder + 1],
      [inL + 0.8 + j(30, 2), h * 0.66],
      [inL + j(31, 2), h],
    ];
    const arch = new Path2D();
    outerPts.forEach(([px, py], i) => (i ? arch.lineTo(px, py) : arch.moveTo(px, py)));
    innerPts.forEach(([px, py]) => arch.lineTo(px, py));
    arch.closePath();

    paint(g, arch, th.stone, 2.4, "", ink);
    g.save();
    g.clip(arch);
    // Upper-left lit stone faces: left outer pier bevel, left arch crown, and right inner intrados.
    g.fillStyle = th.mid;
    g.fill(path((p) => poly(p, [
      [-6, -4], [cx + 8, -4], [cx - 4, archTop + 4], [inL - 14, 114], [inL - 12, h + 2], [-6, h + 2],
    ])));
    g.fill(path((p) => poly(p, [
      [inR - 4, archTop + 14], [inR + 12, archTop + 34], [inR + 11, h + 2], [inR - 6, h + 2],
    ])));
    g.fillStyle = hi;
    g.fill(path((p) => poly(p, [
      [-4, 108], [w * 0.16, 30], [cx, -4], [cx - 3, 9], [w * 0.21, 39], [9, 108], [8, h], [-4, h],
    ])));
    // Lower-right hard shadow planes: right pier face and left inner overhang.
    g.fillStyle = th.deep;
    g.fill(path((p) => poly(p, [
      [w - 14, 56], [w + 6, 40], [w + 6, h + 2], [w - 16, h + 2],
    ])));
    g.fill(path((p) => poly(p, [
      [inL - 12, archTop + 44], [inL + 4, archTop + 36], [inL + 4, h + 2], [inL - 10, h + 2],
    ])));

    // Uneven ashlar stone courses on both piers and radial voussoir joints around the arch.
    g.strokeStyle = ink;
    g.lineWidth = 1.6;
    g.lineCap = "round";
    for (const [px0, px1, side] of [[0, inL, 0], [inR, w, 1]] as const) {
      let cy = 118 + r(40 + side) * 14;
      let idx = 0;
      while (cy < h - 32) {
        const step = idx % 3 === 0 ? 44 : idx % 3 === 1 ? 26 : 34;
        g.beginPath();
        g.moveTo(px0 - 2, cy);
        g.lineTo((px0 + px1) * 0.5, cy + j(50 + side * 15 + idx, 3));
        g.lineTo(px1 + 2, cy + j(60 + side * 15 + idx, 2));
        g.stroke();
        // Faint upper-left catch edge below the course seam.
        line(g, px0 + 3, cy + 2.2, px1 - 4, cy + 2.2, th.mid + "66", 1);
        cy += step;
        idx++;
      }
    }
    for (let i = 1; i < 9; i++) {
      if (i === 4 || i === 5) continue;
      const a = Math.PI + (i / 9) * Math.PI;
      const ox = cx + Math.cos(a) * (w * 0.52);
      const oy = 112 + Math.sin(a) * 114;
      const ix = cx + Math.cos(a) * (innerW * 0.48);
      const iy = 116 + Math.sin(a) * 82;
      line(g, ox, oy, ix, iy, ink, 1.5);
    }
    // Two short weathered chisel cracks.
    line(g, 14, 152, 23, 166, ink, 1.5);
    line(g, 23, 166, 18, 178, ink, 1.2);
    line(g, w - 16, 188, w - 27, 202, ink, 1.5);
    g.restore();

    g.strokeStyle = ink;
    g.lineWidth = 2.4;
    g.lineJoin = "round";
    g.stroke(arch);

    // Chipped stepped plinth blocks anchoring both piers to the floor.
    const footL = path((p) => poly(p, [
      [-7, h + 1], [-5, h - 22], [inL + 4, h - 24], [inL + 6, h + 1],
    ]));
    const footR = path((p) => poly(p, [
      [inR - 5, h + 1], [inR - 3, h - 23], [w + 5, h - 21], [w + 7, h + 1],
    ]));
    for (const [foot, fx0, fx1] of [[footL, -5, inL + 4], [footR, inR - 3, w + 5]] as const) {
      paint(g, foot, th.deep, 2.2, "", ink);
      g.fillStyle = th.stone;
      g.fill(path((p) => poly(p, [[fx0 + 1, h - 21], [fx1 - 1, h - 22], [fx1 - 3, h - 14], [fx0 + 2, h - 13]])));
      line(g, fx0 + 2, h - 21, fx1 - 3, h - 22, th.mid, 1.5);
    }

    // Sculpted weathered wedge keystone (or wide stone corbel entablature receiving a descending wall/column).
    const kw = crownDrop > 0 ? 66 : 13;
    const key = path((p) => poly(p, crownDrop > 0
      ? [[cx - kw, -16], [cx + kw, -16], [cx + kw - 4, 6], [cx + kw * 0.65, 16], [cx + 14, archTop + 4], [cx - 14, archTop + 4], [cx - kw * 0.65, 16], [cx - kw + 4, 6]]
      : [[cx - 13, 3], [cx + 12, 2], [cx + 8.5, 36], [cx - 0.5, 42], [cx - 9, 35]]));
    paint(g, key, th.mid, 2.2, "", ink);
    g.save();
    g.clip(key);
    g.fillStyle = hi;
    g.fill(path((p) => poly(p, [[cx - kw - 2, -18], [cx + 4, -18], [cx - 2, 42], [cx - kw - 2, 42]])));
    g.fillStyle = th.deep;
    g.fill(path((p) => poly(p, [[cx + 6, -18], [cx + kw + 2, -18], [cx + kw, 42], [cx + 2, 42]])));
    g.restore();
    g.strokeStyle = ink;
    g.lineWidth = 2.2;
    g.stroke(key);

    // Twin forged-iron wall sconces aligned with light.ts (x = 18 and w - 18, y = h - 126).
    for (const sx of [18, w - 18]) {
      const sy = Math.max(shoulderY + 18, h - 126);
      const bracket = path((p) => poly(p, [
        [sx - 4, sy - 11], [sx + 4.5, sy - 10], [sx + 3.5, sy + 13], [sx, sy + 18], [sx - 3.5, sy + 12],
      ]));
      paint(g, bracket, "#252030", 1.8, "", ink);
      const cup = path((p) => poly(p, [
        [sx - 7, sy + 1], [sx + 7, sy + 1], [sx + 4.5, sy + 8], [sx - 4.5, sy + 8],
      ]));
      paint(g, cup, "#383047", 1.8, "", ink);
      // Matte flat-cel flame tear.
      const flame = path((p) => poly(p, [
        [sx - 4, sy + 1], [sx - 4.5, sy - 4], [sx - 0.4, sy - 11], [sx + 4.2, sy - 4], [sx + 3.8, sy + 1],
      ]));
      paint(g, flame, th.glow, 1.5, "", ink);
      g.fillStyle = "#fff5cc";
      g.fill(path((p) => poly(p, [[sx - 2, sy], [sx - 0.2, sy - 7], [sx + 1.8, sy]])));
    }
  });
}

function ringTabsCel() {
  const ink = "#0d0812";
  return cel("claw-ring-tabs", [-30, -10, 30, 10], (g) => {
    for (const sgn of [-1, 1]) {
      const tab = path((p) => poly(p, [
        [sgn * 15, -5.2],
        [sgn * 25.5, -3.6],
        [sgn * 27, 0.2],
        [sgn * 25, 3.8],
        [sgn * 15, 5.1],
      ]));
      paint(g, tab, "#c78f3e", 2.2, "", ink);
      g.save();
      g.clip(tab);
      g.fillStyle = "#f5cf76";
      g.fill(path((p) => poly(p, [
        [sgn * 14, -6], [sgn * 28, -6], [sgn * 27, -0.4], [sgn * 14, -0.6],
      ])));
      g.fillStyle = "#6e471b";
      g.fill(path((p) => poly(p, [
        [sgn * 14, 1.6], [sgn * 28, 1.4], [sgn * 28, 6], [sgn * 14, 6],
      ])));
      g.restore();
      g.strokeStyle = ink;
      g.lineWidth = 2.2;
      g.lineJoin = "round";
      g.stroke(tab);
      dot(g, sgn * 21.5, 0, 1.8, ink);
      dot(g, sgn * 21.5, 0, 0.9, "#f0c975");
    }
  });
}

function ringBodyCel() {
  const ink = "#0d0812";
  return cel("claw-ring-body", [-26, -28, 26, 26], (g) => {
    // Forged iron yoke clasp joining chain to ring.
    const yoke = path((p) => poly(p, [[-6.5, -24.5], [6.2, -24], [5.4, -14], [-5.8, -14.2]]));
    paint(g, yoke, "#8c6634", 2.2, "", ink);
    g.fillStyle = "#e8bc68";
    g.fill(path((p) => poly(p, [[-5.2, -23.2], [4.4, -22.8], [3.6, -19.5], [-4.8, -19.5]])));

    // Slightly hand-cut forged brass hoop.
    const outer: V[] = [];
    const inner: V[] = [];
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const wO = 20.2 + (hash(i, 41) - 0.5) * 1.4;
      const wI = 12.6 + (hash(i, 73) - 0.5) * 1.1;
      outer.push([Math.cos(a) * wO, Math.sin(a) * wO]);
      inner.push([Math.cos(a) * wI, Math.sin(a) * wI]);
    }
    const hoop = new Path2D();
    outer.forEach(([px, py], i) => (i ? hoop.lineTo(px, py) : hoop.moveTo(px, py)));
    hoop.closePath();
    for (let i = n - 1; i >= 0; i--) {
      const [px, py] = inner[i];
      if (i === n - 1) hoop.moveTo(px, py);
      else hoop.lineTo(px, py);
    }
    hoop.closePath();

    paint(g, hoop, "#c78f3e", 2.4, "", ink);
    g.save();
    g.clip(hoop);
    g.fillStyle = "#f5cf76";
    g.fill(path((p) => poly(p, [[-24, -24], [18, -24], [-24, 18]])));
    g.fillStyle = "#6e471b";
    g.fill(path((p) => poly(p, [[24, 24], [-14, 24], [24, -14]])));
    g.restore();
    g.strokeStyle = ink;
    g.lineWidth = 2.4;
    g.lineJoin = "round";
    g.stroke(hoop);
  });
}

function drawPlainGlint(c: Pen, x: number, y: number, r: number) {
  if (r < 1.2) return;
  const k = r * 0.24;
  const star = path((p) => poly(p, [
    [x, y - r], [x + k, y - k],
    [x + r * 0.88, y], [x + k, y + k],
    [x, y + r * 0.92], [x - k, y + k],
    [x - r * 0.88, y], [x - k, y - k],
  ]));
  paint(c, star, "#fff6d6", 1.3, "", "#1a1118");
}

function drawCrackWarning(c: Pen, x: number, y: number, w: number, left: number, ft12: number, reduce: boolean) {
  const stress = 1 - Math.max(0, Math.min(1, left));
  const ink = "#0b0610";
  const edgeCol = left > 0.35 ? "#e89a3c" : "#d95f2b";
  const span = Math.max(8, (w - 14) * Math.max(0, Math.min(1, left)));
  const sx = x + (w - span) / 2;

  // Hand-cut fractured top edge that burns down from both ends (readable even under reduce motion).
  const trough = path((p) => poly(p, [
    [x + 4, y + 1], [x + w - 4, y + 1.5], [x + w - 5, y + 7.5],
    [x + w * 0.68, y + 8.6], [x + w * 0.31, y + 7.2], [x + 5, y + 8],
  ]));
  c.fillStyle = ink;
  c.fill(trough);
  const litBar = path((p) => poly(p, [
    [sx, y + 2], [sx + span, y + 2.2], [sx + span - 2, y + 6.4], [sx + 2, y + 6.2],
  ]));
  c.fillStyle = edgeCol;
  c.fill(litBar);
  c.fillStyle = "#ffe49e";
  c.fillRect(sx + 1, y + 2, Math.max(2, span - 2), 1.8);

  // Branching 2-px dark-inked ochre crack seams (#d97732) across the platform face.
  const count = Math.max(3, Math.min(6, Math.round(w / 34)));
  const seed = Math.floor(x * 0.13 + y * 0.07);
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  for (let i = 0; i < count; i++) {
    const r1 = hash(seed + i * 19, 3);
    const r2 = hash(seed + i * 31, 7);
    const r3 = hash(seed + i * 47, 11);
    const u = (i + 0.35 + r1 * 0.35) / count;
    const cx = x + 12 + u * (w - 24);
    const depth = (11 + r2 * 8) * (0.55 + stress * 0.65);
    const j1 = (r2 - 0.5) * 11;
    const j2 = (r3 - 0.5) * 14;
    const forkDir = i % 2 === 0 ? 1 : -1;
    const trace = () => {
      c.beginPath();
      c.moveTo(cx, y + 2);
      c.lineTo(cx + j1, y + 2 + depth * 0.5);
      c.lineTo(cx + j2, y + 2 + depth);
      if (stress > 0.25 || i % 2 === 0) {
        c.moveTo(cx + j1, y + 2 + depth * 0.5);
        c.lineTo(cx + j1 + forkDir * (6 + r3 * 6), y + 2 + depth * 0.85);
      }
    };
    trace();
    c.strokeStyle = ink;
    c.lineWidth = 4.4;
    c.stroke();
    trace();
    c.strokeStyle = "#d97732";
    c.lineWidth = 2;
    c.stroke();
    // Bright ochre mouth right on the cracked lip.
    line(c, cx, y + 2, cx + j1 * 0.55, y + 2 + depth * 0.28, "#f5b04c", 1.4);
  }
  c.restore();

  // 12 fps stepped falling stone chips and grit dropping from the trembling edge.
  const chips = Math.max(8, Math.min(13, Math.round(w / 16)));
  for (let i = 0; i < chips; i++) {
    const r1 = hash(seed + i * 29, 17);
    const r2 = hash(seed + i * 43, 23);
    const r3 = hash(seed + i * 59, 29);
    const u = reduce ? 0.18 + (i % 4) * 0.19 : (ft12 * (1.45 + r1 * 1.15) + r2) % 1;
    const cx = x + 10 + ((i + 0.18 + r2 * 0.64) / chips) * (w - 20) + (r3 - 0.5) * u * 10;
    const cy = y + 17 + u * u * (40 + r1 * 24);
    const sz = i % 4 === 0 ? 4.3 : i % 4 === 1 ? 2.9 : i % 4 === 2 ? 2.0 : 1.4;
    const ang = r3 * 6.28 + (reduce ? 0 : ft12 * (i % 2 ? 6 : -5));
    const fade = u > 0.78 ? (1 - u) / 0.22 : 1;
    c.save();
    c.globalAlpha *= fade;
    c.translate(cx, cy);
    c.rotate(ang);
    const shard = path((p) => poly(p, [
      [-sz, -sz * 0.4], [sz * 0.3, -sz * 0.85], [sz * 0.95, sz * 0.25], [-sz * 0.45, sz * 0.75],
    ]));
    paint(c, shard, i % 3 === 0 ? "#d97732" : i % 2 === 0 ? "#8a7562" : "#c7b090", sz > 2 ? 1.5 : 1.1, "", ink);
    c.restore();
  }
}

function monolithCel(lm: Landmark) {
  const th = BIOME_THEME[lm.biome];
  const { w, h } = lm;
  const hw = w / 2;
  const seed = Math.floor(lm.x * 0.13 + lm.y * 0.07);
  const ink = tone(th.deep, -0.35);
  const topHi = tone(th.mid, 0.22);
  const key = `monolith-${lm.biome}-${lm.x}-${lm.y}-${w}-${h}`;
  return cel(key, [-hw * 1.25 - 6, -10, hw * 1.25 + 6, h + 6], (g) => {
    const r = (i: number) => hash(seed + i * 19, lm.y + i * 7);
    const lean = (r(1) - 0.5) * 6;
    const crownL = 6 + r(2) * 14;
    const crownR = 16 + r(3) * 18;
    const topW = hw * (0.46 + r(4) * 0.12);
    const botW = hw * (0.82 + r(5) * 0.08);
    const bodyBot = h - 18;

    // Tapered weathered standing stone silhouette with chipped notches and a blunt broken top.
    const leftPts: V[] = [[lean - topW, crownL]];
    const rightPts: V[] = [];
    const steps = 7;
    for (let i = 1; i < steps; i++) {
      const u = i / steps;
      const y = crownL + u * (bodyBot - crownL);
      const half = topW + (botW - topW) * Math.pow(u, 0.85);
      const notchL = i === 2 || i === 5 ? (r(10 + i) > 0.45 ? 4.5 + r(20 + i) * 4 : 0) : 0;
      const notchR = i === 3 || i === 5 ? (r(30 + i) > 0.4 ? 4 + r(40 + i) * 4.5 : 0) : 0;
      leftPts.push([lean * (1 - u) - half + (r(50 + i) - 0.5) * 4 + notchL, y]);
      rightPts.push([lean * (1 - u) + half + (r(60 + i) - 0.5) * 4 - notchR, y]);
    }
    const crownMidX = lean + (r(6) - 0.5) * topW * 0.5;
    const crownMidY = Math.min(crownL, crownR) - 4 - r(7) * 5;
    const stonePts: V[] = [
      ...leftPts,
      [-botW, bodyBot],
      [botW, bodyBot],
      ...rightPts.reverse(),
      [lean + topW, crownR],
      [crownMidX, crownMidY],
    ];
    const stone = path((p) => poly(p, stonePts));

    // Uneven footing blocks wedged at the base.
    const footL = path((p) => poly(p, [
      [-hw * 1.14, h], [-hw * 1.06, h - 22], [-hw * 0.12, h - 25], [hw * 0.08, h - 18], [hw * 0.06, h],
    ]));
    const footR = path((p) => poly(p, [
      [-hw * 0.1, h], [-hw * 0.05, h - 19], [hw * 0.96, h - 24], [hw * 1.16, h - 11], [hw * 1.12, h],
    ]));

    paint(g, stone, th.stone, 2.2, "", ink);
    g.save();
    g.clip(stone);
    // Upper-left lit chisel plane and right-side shadow face.
    g.fillStyle = th.mid;
    g.fill(path((p) => poly(p, [
      [-hw * 1.2, 0], [crownMidX, crownMidY], [lean - topW * 0.15, h * 0.24],
      [-botW * 0.34, h * 0.62], [-botW * 0.52, bodyBot], [-hw * 1.2, bodyBot],
    ])));
    g.fillStyle = topHi;
    g.fill(path((p) => poly(p, [
      [lean - topW - 2, crownL + 10], [lean - topW, crownL], [crownMidX, crownMidY],
      [crownMidX - 4, crownMidY + 12], [lean - topW + 8, crownL + 16],
    ])));
    g.fillStyle = th.deep;
    g.fill(path((p) => poly(p, [
      [lean + topW * 0.22, crownR - 6], [hw * 1.2, 0], [hw * 1.2, bodyBot],
      [botW * 0.18, bodyBot], [botW * 0.26, h * 0.55], [lean + topW * 0.36, h * 0.26],
    ])));
    // Recessed stone spalls and branching fractures.
    for (let i = 0; i < 3; i++) {
      const cy = h * (0.22 + i * 0.23 + r(70 + i) * 0.08);
      const fromLeft = i % 2 === 0;
      const sx = fromLeft ? -hw * 0.72 : hw * 0.68;
      const dir = fromLeft ? 1 : -1;
      const mx = sx + dir * (hw * (0.38 + r(80 + i) * 0.28));
      const my = cy + 12 + r(90 + i) * 18;
      const ex = mx + dir * (hw * (0.28 + r(100 + i) * 0.24));
      const ey = my + (r(110 + i) - 0.25) * 26;
      const bx = mx + dir * hw * 0.14;
      const by = my + 16 + r(120 + i) * 18;
      // Subtle upper-left catch edge on the lower lip of the main crack.
      g.strokeStyle = th.mid;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(sx, cy + 2);
      g.lineTo(mx, my + 2);
      g.lineTo(ex, ey + 2);
      g.stroke();
      g.strokeStyle = ink;
      g.lineWidth = i === 0 ? 2.4 : 1.7;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      g.moveTo(sx, cy);
      g.lineTo(mx, my);
      g.lineTo(ex, ey);
      g.moveTo(mx, my);
      g.lineTo(bx, by);
      g.stroke();
    }
    g.restore();

    // Re-ink outer contour cleanly over internal facets.
    g.strokeStyle = ink;
    g.lineWidth = 2.4;
    g.lineJoin = "round";
    g.stroke(stone);

    paint(g, footR, th.deep, 2, "", ink);
    paint(g, footL, th.stone, 2, "", ink);
    g.fillStyle = th.mid;
    g.fill(path((p) => poly(p, [
      [-hw * 1.04, h - 21], [-hw * 0.12, h - 24], [-hw * 0.16, h - 18], [-hw * 1.0, h - 15],
    ])));
    g.fillStyle = th.stone;
    g.fill(path((p) => poly(p, [
      [-hw * 0.03, h - 18], [hw * 0.94, h - 23], [hw * 0.88, h - 16], [0, h - 13],
    ])));
  });
}

function bulkheadCel(s: Solid) {
  const { w, h } = s;
  const ink = "#101522";
  const deep = "#192130";
  const plateA = "#2a3548";
  const plateB = "#222c3d";
  const lit = "#465873";
  const rim = "#8da5bf";
  const boltMid = "#50627d";
  const boltLit = "#a7bdd4";
  const seed = Math.floor(s.x * 0.17 + s.y * 0.09);
  return cel(`bulkhead-${s.x}-${s.y}-${w}-${h}`, [-6, -5, w + 6, h + 7], (g) => {
    const r = (i: number) => hash(seed + i * 23, s.y + i * 11);

    // Heavy recessed iron girder flange backing the plates.
    paint(g, path((p) => poly(p, [
      [-2, 3], [w + 2, 3], [w + 1, h + 1], [w * 0.62, h + 2], [w * 0.34, h], [-1, h + 2],
    ])), deep, 2.2, "", ink);

    // Uneven overlapping forged plates in large / small / medium / small rhythm.
    const cuts = [0, w * (0.34 + (r(1) - 0.5) * 0.05), w * (0.53 + (r(2) - 0.5) * 0.04), w * (0.81 + (r(3) - 0.5) * 0.04), w];
    for (let i = 0; i < cuts.length - 1; i++) {
      const x0 = cuts[i] + (i ? 1 : 0);
      const x1 = cuts[i + 1] - (i < cuts.length - 2 ? 1 : 0);
      const dropL = h - 4 + (r(10 + i) - 0.5) * 4;
      const dropR = h - 4 + (r(20 + i) - 0.5) * 4;
      const topJ = (i % 2 === 0 ? 0 : 1);
      const plate = path((p) => poly(p, [
        [x0, topJ], [x1, topJ + (r(30 + i) > 0.5 ? 1 : 0)],
        [x1 - (i % 2 ? 1 : 0), dropR], [(x0 + x1) * 0.5, Math.max(dropL, dropR) + 0.8], [x0 + 1, dropL],
      ]));
      paint(g, plate, i % 2 === 0 ? plateA : plateB, 2, "", ink);
      g.save();
      g.clip(plate);
      // Upper-left lit bevel and lower-right hard shadow wedge.
      g.fillStyle = lit;
      g.fill(path((p) => poly(p, [[x0, 0], [x1, 0], [x1 - 5, 8], [x0 + 7, 8], [x0 + 5, dropL], [x0, dropL]])));
      g.fillStyle = deep;
      g.fill(path((p) => poly(p, [[x0, dropL - 7], [x1 - 6, dropR - 7], [x1 - 5, 6], [x1, 4], [x1, h + 4], [x0, h + 4]])));
      // Occasional cold chisel scar on larger plates.
      if (x1 - x0 > 54) {
        const sx = x0 + (x1 - x0) * (0.42 + r(40 + i) * 0.24);
        line(g, sx, 11, sx + 10, 17, ink, 1.4);
      }
      g.restore();
      g.strokeStyle = ink;
      g.lineWidth = 2;
      g.lineJoin = "round";
      g.stroke(plate);
    }

    // One heavy bolted splice strap clamped across the main center seam.
    const mid = cuts[2];
    const strap = path((p) => poly(p, [
      [mid - 15, 2], [mid + 17, 1], [mid + 16, h - 2], [mid - 14, h - 1],
    ]));
    paint(g, strap, "#324057", 2, "", ink);
    g.fillStyle = lit;
    g.fill(path((p) => poly(p, [[mid - 14, 3], [mid + 15, 2], [mid + 12, 8], [mid - 10, 9], [mid - 11, h - 3], [mid - 13, h - 2]])));

    // Worn steel walkable top lip, broken slightly at plate joints.
    for (let i = 0; i < cuts.length - 1; i++) {
      const x0 = cuts[i] + (i ? 2 : 0);
      const x1 = cuts[i + 1] - (i < cuts.length - 2 ? 2 : 0);
      g.fillStyle = rim;
      g.fillRect(x0, 0, x1 - x0, 3.2);
    }

    // A few large asymmetrical forged hex bolts (not evenly spaced rows).
    const bolts: [number, number, number][] = [
      [cuts[0] + 16, 13, 4.6],
      [cuts[1] - 14, h - 13, 5.1],
      [mid - 5, 14, 4.8],
      [mid + 6, h - 13, 4.4],
      [cuts[3] - 18, 12, 5.2],
      [cuts[3] + 18, h - 14, 4.7],
    ];
    for (const [bx, by, br] of bolts) {
      if (bx < 8 || bx > w - 8) continue;
      const pts: V[] = [];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.25;
        pts.push([bx + Math.cos(a) * br, by + Math.sin(a) * br]);
      }
      paint(g, path((p) => poly(p, pts)), boltMid, 1.7, "", ink);
      g.fillStyle = boltLit;
      g.fill(path((p) => poly(p, [pts[3], pts[4], pts[5], [bx, by]])));
      g.fillStyle = deep;
      g.fill(path((p) => poly(p, [pts[0], pts[1], pts[2], [bx, by]])));
    }
  });
}

function soarBaseCel(hw: number, seed: number) {
  const half = Math.max(48, hw * 0.48);
  const ink = "#11131e";
  const deep = "#1b1f2e";
  const stone = "#353c52";
  const lit = "#626e8c";
  const iron = "#252d3d";
  const ironLit = "#4c5973";
  return cel(`soar-base-${Math.round(hw)}-${seed % 11}`, [-half - 10, -30, half + 10, 8], (g) => {
    const r = (i: number) => hash(seed + i * 17, 91 + i * 13);

    // Recessed iron vent throat clamped between weathered stone shoulders.
    const collar = path((p) => poly(p, [
      [-half * 0.72, 2], [-half * 0.66, -15], [half * 0.66, -16], [half * 0.72, 2],
    ]));
    paint(g, collar, iron, 2.2, "", ink);
    g.fillStyle = ironLit;
    g.fill(path((p) => poly(p, [
      [-half * 0.64, -14], [half * 0.64, -15], [half * 0.56, -10], [-half * 0.58, -9],
    ])));
    // Dark slatted blast throat with uneven forged louvers.
    const throatW = half * 0.96;
    g.fillStyle = ink;
    g.fillRect(-throatW / 2, -11, throatW, 9);
    const slats = 5;
    for (let i = 0; i < slats; i++) {
      const sx = -throatW * 0.42 + (i / (slats - 1)) * throatW * 0.84 + (r(i) - 0.5) * 4;
      line(g, sx - 2, -10, sx + 2, -3, "#49566e", 2.2);
    }

    // Left and right worn chipped stone shoulder blocks.
    const leftBlock = path((p) => poly(p, [
      [-half - 4, 3], [-half, -12], [-half * 0.84, -22 - r(10) * 4],
      [-half * 0.42, -20], [-half * 0.36, -8], [-half * 0.32, 3],
    ]));
    const rightBlock = path((p) => poly(p, [
      [half * 0.32, 3], [half * 0.38, -10], [half * 0.46, -21 - r(11) * 4],
      [half * 0.86, -19], [half + 3, -9], [half + 5, 3],
    ]));
    for (const [blk, isLeft] of [[leftBlock, true], [rightBlock, false]] as const) {
      paint(g, blk, stone, 2.2, "", ink);
      g.save();
      g.clip(blk);
      g.fillStyle = lit;
      g.fill(path((p) => poly(p, isLeft
        ? [[-half - 4, -26], [-half * 0.42, -26], [-half * 0.46, -13], [-half + 8, -10], [-half - 4, 4]]
        : [[half * 0.32, -26], [half * 0.86, -26], [half * 0.78, -14], [half * 0.48, -12], [half * 0.32, 4]])));
      g.fillStyle = deep;
      g.fill(path((p) => poly(p, isLeft
        ? [[-half * 0.56, -22], [-half * 0.25, -22], [-half * 0.25, 4], [-half * 0.62, 4]]
        : [[half * 0.72, -22], [half + 8, -22], [half + 8, 4], [half * 0.66, 4]])));
      // Small hand-cut stone crack.
      const cx = isLeft ? -half * 0.68 : half * 0.64;
      line(g, cx, -19, cx + (isLeft ? 5 : -4), -11, ink, 1.5);
      line(g, cx + (isLeft ? 5 : -4), -11, cx + (isLeft ? 2 : -7), -5, ink, 1.2);
      g.restore();
      g.strokeStyle = ink;
      g.lineWidth = 2.2;
      g.lineJoin = "round";
      g.stroke(blk);
    }

    // Three heavy iron clamp bolts across the rim (no gold).
    for (const bx of [-half * 0.34, 0, half * 0.35]) {
      dot(g, bx, -12, 3.8, ink);
      dot(g, bx, -12, 2.5, "#5c6a85");
      dot(g, bx - 0.8, -12.8, 1.1, "#a7b9d1");
    }
  });
}

function drawWindRibbon(
  c: Pen,
  pts: V[],
  widths: number[],
  fill: string,
  hiFill: string,
  inkCol: string,
  alpha: number,
  inkW: number,
  drawHi: boolean,
) {
  const n = pts.length;
  if (n < 3 || alpha <= 0.04) return;
  const left: V[] = [];
  const right: V[] = [];
  const hiL: V[] = [];
  const hiR: V[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i];
    const [px, py] = pts[Math.max(0, i - 1)];
    const [nx, ny] = pts[Math.min(n - 1, i + 1)];
    let tx = nx - px;
    let ty = ny - py;
    const d = Math.hypot(tx, ty) || 1;
    tx /= d;
    ty /= d;
    const nxv = -ty;
    const nyv = tx;
    const w = widths[i];
    left.push([x + nxv * w, y + nyv * w]);
    right.push([x - nxv * w, y - nyv * w]);
    if (drawHi) {
      hiL.push([x + nxv * (w * 0.7), y + nyv * (w * 0.7)]);
      hiR.push([x + nxv * (w * 0.05), y + nyv * (w * 0.05)]);
    }
  }
  c.save();
  c.globalAlpha *= alpha;
  c.beginPath();
  for (let i = 0; i < n; i++) i ? c.lineTo(left[i][0], left[i][1]) : c.moveTo(left[i][0], left[i][1]);
  for (let i = n - 1; i >= 0; i--) c.lineTo(right[i][0], right[i][1]);
  c.closePath();
  if (inkW > 0.3) {
    c.strokeStyle = inkCol;
    c.lineWidth = inkW;
    c.lineJoin = "round";
    c.stroke();
  }
  c.fillStyle = fill;
  c.fill();
  if (drawHi) {
    c.beginPath();
    for (let i = 1; i < n - 1; i++) i === 1 ? c.moveTo(hiL[i][0], hiL[i][1]) : c.lineTo(hiL[i][0], hiL[i][1]);
    for (let i = n - 2; i >= 1; i--) c.lineTo(hiR[i][0], hiR[i][1]);
    c.closePath();
    c.fillStyle = hiFill;
    c.fill();
  }
  c.restore();
}

function drawLeafFleck(c: Pen, x: number, y: number, len: number, wid: number, ang: number, fill: string, inkCol: string, alpha: number) {
  if (alpha <= 0.05) return;
  c.save();
  c.globalAlpha *= alpha;
  c.translate(x, y);
  c.rotate(ang);
  c.beginPath();
  c.moveTo(-len, 0);
  c.quadraticCurveTo(-len * 0.15, -wid, len, 0);
  c.quadraticCurveTo(len * 0.15, wid * 0.85, -len, 0);
  c.closePath();
  c.strokeStyle = inkCol;
  c.lineWidth = 1.6;
  c.lineJoin = "round";
  c.stroke();
  c.fillStyle = fill;
  c.fill();
  if (len >= 4.5) line(c, -len * 0.65, 0, len * 0.55, -wid * 0.08, inkCol, 0.85);
  c.restore();
}

function mixHex(a: string, b: string, k: number) {
  const na = parseInt(a.slice(1, 7), 16);
  const nb = parseInt(b.slice(1, 7), 16);
  return (
    "#" +
    [16, 8, 0]
      .map((s) => {
        const va = (na >> s) & 255;
        const vb = (nb >> s) & 255;
        return Math.round(va + (vb - va) * k)
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
  );
}

function drawAirStream(
  c: Pen,
  hz: Hazard,
  t: number,
  reduce: boolean,
  strong: boolean,
  bottomY: number,
  clipBottom: boolean,
  topClip?: number,
) {
  const hw = hz.w ?? 140;
  const rawTop = hz.y - hz.h;
  const topY = topClip !== undefined ? Math.max(rawTop, topClip + 4) : rawTop;
  const spanH = bottomY - topY;
  if (spanH < 36) return;
  // Step time at 12 or 18 fps for frame-by-frame cel motion.
  const fps = strong ? 18 : 12;
  const ft = reduce ? 0 : Math.floor(t * fps) / fps;

  // Cull offscreen vertical bands on very tall shafts (up to 2970px).
  let viewTop = topY - 120;
  let viewBot = bottomY + 120;
  if (c.getTransform && c.canvas) {
    const m = c.getTransform();
    if (m.d > 0.1) {
      viewTop = -m.f / m.d - 140;
      viewBot = (c.canvas.height - m.f) / m.d + 140;
    }
  }

  const th = BIOME_THEME[roomBiome() ?? "eternal"];
  const inkCol = tone(th.deep, -0.35);
  const wispCore = mixHex(th.rim, "#e4ddd8", strong ? 0.34 : 0.26);
  const wispAlt = mixHex(th.mid, th.rim, strong ? 0.68 : 0.58);
  const wispHi = mixHex(th.rim, "#ede7e0", strong ? 0.44 : 0.34);

  c.save();
  c.beginPath();
  c.rect(hz.x - hw * 0.85, topY + 2, hw * 1.7, (clipBottom ? bottomY : bottomY + 24) - (topY + 2));
  c.clip();

  const bandStep = strong ? 340 : 380;
  const bands = spanH > bandStep * 1.25 ? Math.ceil(spanH / bandStep) : 1;
  const bandH = spanH / bands;
  const ribbons = strong ? 7 : 5;
  const lanes = strong
    ? [-0.36, -0.24, -0.11, 0.01, 0.13, 0.25, 0.36]
    : [-0.34, -0.17, 0.01, 0.18, 0.34];
  const baseSeed = Math.floor(hz.x * 0.11 + hz.y * 0.07);

  for (let b = 0; b < bands; b++) {
    const bBot = bottomY - b * bandH;
    const bTop = bBot - bandH;
    if (bTop > viewBot || bBot < viewTop) continue;

    // Muted, room-tinted, inked rising wisps with gentle S-curves (never stark white hooks).
    for (let i = 0; i < ribbons; i++) {
      const s0 = baseSeed + b * 43 + i * 17;
      const r1 = hash(s0, 1);
      const r2 = hash(s0, 2);
      const r3 = hash(s0, 3);
      const speed = (strong ? 0.72 : 0.48) + r1 * (strong ? 0.22 : 0.14);
      const phase = ((i + 0.5) / ribbons + (r2 - 0.5) * 0.13 + 1) % 1;
      const u = reduce ? ((i + 0.5) / ribbons * 0.78 + 0.1) : (ft * speed + phase) % 1;

      const len = Math.min(spanH * 0.56, (strong ? 128 : 96) + r3 * (strong ? 64 : 46)) * (0.85 + 0.2 * Math.sin(u * Math.PI));
      const travel = bandH + len * 0.45;
      const tailY = bBot + len * 0.25 - u * travel;
      const approxHeadY = tailY - len * 0.92;
      if (tailY < topY + 6 || approxHeadY > bottomY + 12) continue;

      const core = Math.abs(lanes[i]) < 0.18;
      const maxW = (strong ? (core ? 6.8 : 5.0) : (core ? 5.8 : 4.3)) * (0.86 + r1 * 0.28);
      const topDist = Math.max(0, Math.min(1, (approxHeadY - topY) / Math.min(110, spanH * 0.35)));
      const botDist = Math.max(0, Math.min(1, (bottomY - approxHeadY) / Math.min(70, spanH * 0.25)));
      const lifeEnv = Math.sin(u * Math.PI) ** 0.5 * topDist * (0.4 + 0.6 * botDist);
      if (lifeEnv <= 0.06) continue;
      const wScale = maxW * Math.max(0.32, lifeEnv);
      const xStart = hz.x + lanes[i] * hw + (r2 - 0.5) * 8;
      const swayDir = (i % 2 === 0 ? 1 : -1) * (r3 > 0.25 ? 1 : -1);
      // Gentle upward S-curve with only a soft drift at the rising tip (never hooks back downward).
      const tipDrift = swayDir * (0.28 + r1 * 0.26);
      const swayFreq = 4.2 + r3 * 1.4;
      const swayAmp = (strong ? 0.22 : 0.18) + r2 * 0.08;

      const segs = 16;
      const ds = len / segs;
      const pts: V[] = [];
      const widths: number[] = [];
      let cx = xStart;
      let cy = tailY;
      for (let k = 0; k <= segs; k++) {
        const s = k / segs;
        pts.push([cx, cy]);
        // Full soft body through the middle, tapering cleanly to both tips.
        const profile = Math.sin(s * Math.PI) ** 0.72;
        widths.push(wScale * profile);
        const drift = s > 0.62 ? Math.pow((s - 0.62) / 0.38, 1.8) * tipDrift : 0;
        const q = -Math.PI / 2 + Math.sin(s * swayFreq + u * 4.8 + r2 * 6.28) * swayAmp + drift;
        cx += Math.cos(q) * ds;
        cy += Math.sin(q) * ds;
      }

      const alpha = Math.min(strong ? 0.74 : 0.62, (strong ? 0.72 : 0.6) * lifeEnv);
      const fill = core ? wispCore : wispAlt;
      const inkW = Math.min(2.2, 1.3 + wScale * 0.15);
      drawWindRibbon(c, pts, widths, fill, wispHi, inkCol, alpha, inkW, wScale >= 3.0);
    }

    // Quiet room-tinted rising ash flecks drifting inside the updraft.
    const flecks = strong ? 6 : 4;
    const leafColors = [wispCore, wispAlt, th.mid, th.rim];
    for (let i = 0; i < flecks; i++) {
      const s0 = baseSeed + b * 71 + i * 29;
      const r1 = hash(s0, 4);
      const r2 = hash(s0, 5);
      const r3 = hash(s0, 6);
      const speed = (strong ? 0.54 : 0.36) + r1 * (strong ? 0.22 : 0.16);
      const u = reduce ? ((i + 0.4) / flecks + r2 * 0.15) % 1 : (ft * speed + r2) % 1;
      const fy = bBot - 12 - u * bandH;
      if (fy < topY + 12 || fy > bottomY - 4) continue;
      const fx = hz.x + (r3 - 0.5) * hw * 0.76 + Math.sin(u * 7.5 + r1 * 6.28) * (strong ? 11 : 8);
      const ang = reduce ? r1 * 6.28 : ft * (2.6 + r3 * 2.8) * (i % 2 ? 1 : -1) + r1 * 6.28;
      const len = (strong ? 4.2 : 3.6) + (i % 2) * 1.1;
      const wid = len * 0.45;
      const topFade = Math.min(1, (fy - topY) / 70);
      const a = Math.min(0.62, Math.sin(u * Math.PI) ** 0.5 * 0.58 * topFade);
      drawLeafFleck(c, fx, fy, len, wid, ang, leafColors[i % leafColors.length], inkCol, a);
    }
  }

  // Soft muted root wisps emerging directly from the soar iron vent throat.
  if (strong && bottomY >= viewTop && bottomY - 120 <= viewBot && spanH > 64) {
    for (let j = 0; j < 3; j++) {
      const side = j === 1 ? 1 : -1;
      const u = reduce ? (0.25 + j * 0.28) : (ft * (0.85 + j * 0.14) + j * 0.37) % 1;
      const pts: V[] = [];
      const widths: number[] = [];
      let cx = hz.x + (j - 1) * hw * 0.2;
      let cy = bottomY - 4 - u * 36;
      const segs = 12;
      const step = Math.min(spanH * 0.4, 58 + (j % 2) * 20) / segs;
      for (let k = 0; k <= segs; k++) {
        const s = k / segs;
        pts.push([cx, cy]);
        widths.push((3.8 + (j === 1 ? 1.0 : 0)) * Math.sin(s * Math.PI) ** 0.72 * (1 - 0.35 * u));
        const drift = s > 0.6 ? Math.pow((s - 0.6) / 0.4, 1.8) * 0.35 * side : 0;
        const q = -Math.PI / 2 + Math.sin(s * 4.2 + j * 2.1 + u * 4.5) * 0.18 + drift;
        cx += Math.cos(q) * step;
        cy += Math.sin(q) * step;
      }
      drawWindRibbon(c, pts, widths, wispCore, wispHi, inkCol, 0.64 * Math.sin(u * Math.PI) ** 0.5, 1.6, true);
    }
  }
  c.restore();
}

function gibbetCageCel(w: number, h: number, seed: number) {
  const hw = w / 2;
  return cel(`gibbet-${Math.round(w)}-${Math.round(h)}-${seed % 5}`, [-hw - 8, -14, hw + 8, h + 10], (g) => {
    const inkCol = "#090710";
    const ironDeep = "#181d26";
    const ironMid = "#2b3542";
    const ironLit = "#4a5b6d";
    const domeH = Math.min(20, h * 0.26);
    const bodyTop = domeH;
    const bodyBot = h - 7;

    // Suspension eye ring at apex
    dot(g, 0, -3, 5.2, inkCol);
    dot(g, 0, -3, 2.4, "#2b3542");

    // Forged domed Gothic crown cap
    const dome = path((p) => poly(p, [
      [-hw - 1, bodyTop + 2], [-hw * 0.86, bodyTop - domeH * 0.48],
      [-hw * 0.42, bodyTop - domeH * 0.9], [0, -1],
      [hw * 0.44, bodyTop - domeH * 0.88], [hw * 0.88, bodyTop - domeH * 0.46],
      [hw + 1, bodyTop + 2],
    ]));
    paint(g, dome, ironMid, 2.6, "", inkCol);
    g.save();
    g.clip(dome);
    g.fillStyle = ironLit;
    g.fill(path((p) => poly(p, [[-hw - 2, -2], [2, -2], [-2, bodyTop + 4], [-hw - 2, bodyTop + 4]])));
    g.fillStyle = ironDeep;
    g.fill(path((p) => poly(p, [[hw * 0.2, -2], [hw + 4, -2], [hw + 4, bodyTop + 4], [hw * 0.1, bodyTop + 4]])));
    g.restore();
    g.strokeStyle = inkCol;
    g.lineWidth = 2.6;
    g.lineJoin = "round";
    g.stroke(dome);

    // Subtle dark interior cage depth shadow
    g.fillStyle = "rgba(8, 10, 16, 0.34)";
    g.fill(path((p) => poly(p, [[-hw + 2, bodyTop + 2], [hw - 2, bodyTop + 2], [hw - 1, bodyBot], [-hw + 1, bodyBot]])));

    // Vertical hand-forged iron bars with upper-left bevel
    const barCount = Math.max(4, Math.round(w / 13));
    for (let i = 0; i <= barCount; i++) {
      const u = i / barCount;
      const bx = -hw + u * w;
      const lean = i === 0 || i === barCount ? 0 : (hash(seed + i * 11, 3) - 0.5) * 2.2;
      const bw = i === 0 || i === barCount ? 4.4 : 3.2;
      line(g, bx, bodyTop + 1, bx + lean, bodyBot, inkCol, bw + 1.8);
      line(g, bx - 0.4, bodyTop + 2, bx + lean - 0.4, bodyBot - 1, u < 0.55 ? ironMid : ironDeep, bw * 0.55);
    }

    // Heavy horizontal riveted iron belly band & solid base pan
    const bandY = bodyTop + (bodyBot - bodyTop) * 0.52;
    const band = path((p) => poly(p, [[-hw - 2, bandY - 3], [hw + 2, bandY - 2.5], [hw + 2, bandY + 3.2], [-hw - 2, bandY + 3.5]]));
    paint(g, band, ironMid, 2.2, "", inkCol);
    line(g, -hw, bandY - 1.4, hw * 0.4, bandY - 1.2, ironLit, 1.3);

    const base = path((p) => poly(p, [
      [-hw - 2, bodyBot - 1], [hw + 2, bodyBot - 1], [hw - 2, h + 1], [-hw + 2, h + 1.5],
    ]));
    paint(g, base, ironDeep, 2.6, "", inkCol);
    line(g, -hw, bodyBot, hw * 0.3, bodyBot, ironMid, 1.5);
  });
}

function pogoOrbCel(hit: boolean) {
  return cel(`pogo-orb-${hit ? 1 : 0}`, [-30, -30, 30, 30], (g) => {
    const inkCol = "#12081c";
    // Horizontal riveted brass bumper lugs on left and right (reads as a spring-mounted gong/bumper).
    for (const side of [-1, 1] as const) {
      const lug = path((p) => poly(p, [
        [side * 15, -5.5], [side * 22.5, -4], [side * 23.2, 4.2], [side * 15, 5.5],
      ]));
      paint(g, lug, side < 0 ? "#cf9c46" : "#875c24", 2.2, "", inkCol);
      dot(g, side * 19.2, 0, 1.8, inkCol);
    }

    // Hand-cut slightly organic forged bumper orb body
    const body = path((p) => smooth(p, [
      [0, -19.5], [13.5, -14.5], [19.2, -1], [14.2, 13.8],
      [0, 18.8], [-14.2, 13.5], [-19.2, -1.2], [-13.8, -14.2],
    ]));
    paint(g, body, hit ? "#e05872" : "#b82d46", 2.8, "", inkCol);
    g.save();
    g.clip(body);
    // Dark plum-iron lower counterweight bowl (contrast makes the crimson upper strike-dome pop!)
    g.fillStyle = "#2b163b";
    g.fill(path((p) => poly(p, [[-22, 1], [22, 1], [22, 22], [-22, 22]])));
    g.fillStyle = "#160a22";
    g.fill(path((p) => poly(p, [[2, 2], [22, 2], [22, 22], [-14, 22], [-4, 12]])));
    // Deep shade on lower-right of crimson dome
    g.fillStyle = "#6e182a";
    g.fill(path((p) => poly(p, [[6, -18], [22, -18], [22, 3], [4, 3], [9, -6]])));
    // Matte upper-left chalk-rose strike highlight plane
    g.fillStyle = hit ? "#fff4f2" : "#ee9aa6";
    g.fill(path((p) => smooth(p, [[-14, -7], [-9, -15.5], [1, -16.5], [3, -10.5], [-6, -7]])));
    // Forged equatorial brass cinch band with rivets
    const band = path((p) => poly(p, [[-21, -2.5], [21, -2.2], [21, 4.2], [-21, 4.5]]));
    g.fillStyle = "#c99640";
    g.fill(band);
    g.fillStyle = "#f2d68a";
    g.fillRect(-20, -2.2, 22, 2.4);
    g.fillStyle = "#7a5220";
    g.fillRect(4, 1.5, 17, 3);
    g.strokeStyle = inkCol;
    g.lineWidth = 2.0;
    g.stroke(band);
    for (const rx of [-10, 0, 10]) {
      dot(g, rx, 1.1, 2.0, inkCol);
      dot(g, rx - 0.4, 0.7, 0.8, "#fff2c6");
    }
    g.restore();

    // Re-ink outer contour cleanly
    g.strokeStyle = inkCol;
    g.lineWidth = 2.8;
    g.lineJoin = "round";
    g.stroke(body);

    // Bold matte ivory-gold upward bounce chevron/crest on top face (unmistakable "bounce/pogo" read!)
    const crest = path((p) => poly(p, [
      [0, -14.2], [7.8, -6.2], [4.4, -4.6], [0, -9.2], [-4.4, -4.6], [-7.8, -6.2],
    ]));
    paint(g, crest, hit ? "#ffffff" : "#ffe8a6", 2.0, "", inkCol);
  });
}

function springCrestCel() {
  return cel("spring-crest", [-16, -16, 16, 6], (g) => {
    const inkCol = "#0c0712";
    const wedge = path((p) => poly(p, [
      [-11, 2], [-9.5, -2.5], [0, -11.5], [9.5, -2.5], [11, 2], [4.5, 2], [0, -3.5], [-4.5, 2],
    ]));
    paint(g, wedge, "#d49b46", 2.2, "", inkCol);
    g.save();
    g.clip(wedge);
    g.fillStyle = "#f5dc96";
    g.fill(path((p) => poly(p, [[-12, -12], [0, -12], [0, 3], [-12, 3]])));
    g.fillStyle = "#8a5a22";
    g.fill(path((p) => poly(p, [[3, -10], [12, -10], [12, 3], [2, 3]])));
    g.restore();
    g.strokeStyle = inkCol;
    g.lineWidth = 2.2;
    g.lineJoin = "round";
    g.stroke(wedge);
  });
}

export function drawIronChain(c: Pen, x: number, y: number, h: number, alpha = 0.9) {
  drawSwayChain(c, x, y, h, alpha);
}

/**
 * Draw atmospheric vaulted Gothic prison arches receding quietly behind enclosed chambers
 * (low contrast so playable silhouettes always dominate!).
 */
export function drawCathedralBackdropArchRow(
  c: Pen,
  x1: number,
  x2: number,
  floorY: number,
  roomH: number,
  theme: BiomeTheme,
) {
  const archW = 240;
  const archH = Math.min(roomH - 48, 340);
  const startX = Math.floor(x1 / archW) * archW;
  c.save();
  for (let ax = startX; ax < x2; ax += archW) {
    const cx = ax + archW / 2;
    const topY = floorY - archH;
    // Recessed pointed Gothic alcove shadow
    c.fillStyle = "rgba(4, 3, 10, 0.42)";
    c.beginPath();
    c.moveTo(ax + 26, floorY);
    c.lineTo(ax + 26, topY + 96);
    c.quadraticCurveTo(ax + 26, topY + 26, cx, topY);
    c.quadraticCurveTo(ax + archW - 26, topY + 26, ax + archW - 26, topY + 96);
    c.lineTo(ax + archW - 26, floorY);
    c.closePath();
    c.fill();

    // Soft stone voussoir arch outline (low-contrast architectural relief)
    c.strokeStyle = theme.mid + "44";
    c.lineWidth = 5;
    c.stroke();

    // Subtle vertical iron bars inside recessed cell arches
    c.fillStyle = "rgba(7, 6, 14, 0.52)";
    for (let bx = ax + 54; bx < ax + archW - 44; bx += 26) {
      c.fillRect(bx, topY + 46, 4, archH - 46);
    }
    // Thin horizontal prison transom bar
    c.fillRect(ax + 32, topY + archH * 0.44, archW - 64, 4);
    c.fillRect(ax + 32, topY + archH * 0.72, archW - 64, 4);

    // Subtle dividing stone buttress between arches
    box(c, ax - 10, floorY - roomH, 20, roomH, theme.deep + "66");
    line(c, ax - 8, floorY - roomH, ax - 8, floorY, theme.mid + "26", 1.5);
  }
  c.restore();
}

/**
 * Draw cohesive hand-inked Hollow Knight / Silksong landmarks anchored strictly to
 * real ceilings, floors, walls, and room portals.
 */
export function drawLandmark(c: Pen, lm: Landmark, t: number, reduce: boolean) {
  const th = BIOME_THEME[lm.biome];
  c.save();

  if (lm.kind === "lightShaft") {
    const g = c.createLinearGradient(lm.x, lm.y, lm.x + lm.w * 0.55, lm.y + lm.h);
    const col = lm.glow ?? th.glow;
    g.addColorStop(0, col + "00");
    g.addColorStop(0.2, col + "1e");
    g.addColorStop(0.62, col + "0d");
    g.addColorStop(1, col + "00");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(lm.x, lm.y);
    c.lineTo(lm.x + lm.w * 0.55, lm.y);
    c.lineTo(lm.x + lm.w * 1.12, lm.y + lm.h);
    c.lineTo(lm.x + lm.w * 0.35, lm.y + lm.h);
    c.closePath();
    c.fill();
    c.restore();
    return;
  }

  if (lm.kind === "clockworkWheel") {
    const cx = lm.x + lm.w / 2;
    const cy = lm.y + lm.h / 2;
    const r = lm.w * 0.46;
    c.translate(cx, cy);
    c.rotate(reduce ? 0.3 : t * 0.14);
    c.globalAlpha = 0.42;
    // Outer dark iron gear teeth
    c.fillStyle = th.deep;
    c.strokeStyle = th.mid;
    c.lineWidth = 3;
    const teeth = 16;
    c.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.32) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.82) / teeth) * Math.PI * 2;
      c.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
      c.lineTo(Math.cos(a1) * (r + 16), Math.sin(a1) * (r + 16));
      c.lineTo(Math.cos(a2) * (r + 16), Math.sin(a2) * (r + 16));
      c.lineTo(Math.cos(a3) * r, Math.sin(a3) * r);
    }
    c.closePath();
    c.fill();
    c.stroke();
    // Hollow inner spokes
    c.globalCompositeOperation = "source-over";
    c.strokeStyle = th.stone;
    c.lineWidth = 14;
    c.beginPath();
    c.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      line(c, 0, 0, Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, th.stone, 10);
    }
    dot(c, 0, 0, r * 0.2, th.mid);
    dot(c, 0, 0, r * 0.1, th.deep);
    c.restore();
    return;
  }

  if (lm.kind === "gothicPillar") {
    const { x, w } = lm;
    const ceilY = scanSolidY(x + w / 2, lm.y - 4, -1, 840);
    const floorY = scanSolidY(x + w / 2, lm.y + lm.h + 4, 1, 240);
    const y = ceilY !== null ? Math.min(lm.y, ceilY) - 10 : lm.y;
    const bot = floorY !== null ? Math.max(lm.y + lm.h, floorY) : lm.y + lm.h;
    const h = bot - y;
    const colInk = tone(th.deep, -0.35);
    c.globalAlpha = 0.72;
    // Hand-inked matte cel fluted column shaft.
    const sx = x + 12;
    const sw = w - 24;
    const shaftTop = ceilY !== null ? y : y + 22;
    const shaftBot = floorY !== null ? bot : bot - 18;
    const shaftH = Math.max(16, shaftBot - shaftTop);
    box(c, sx - 2, shaftTop, sw + 4, shaftH, colInk);
    box(c, sx, shaftTop, sw, shaftH, th.stone);
    box(c, sx, shaftTop, Math.max(5, sw * 0.24), shaftH, th.mid);
    box(c, sx + sw * 0.62, shaftTop, sw * 0.38, shaftH, th.deep);
    // Vertical fluting grooves and uneven drum seams.
    line(c, sx + sw * 0.36, shaftTop + 16, sx + sw * 0.36, shaftBot - 16, colInk, 1.8);
    line(c, sx + sw * 0.66, shaftTop + 16, sx + sw * 0.66, shaftBot - 16, colInk, 1.8);
    for (let dy = shaftTop + 48; dy < shaftBot - 36; dy += 54 + (Math.round(hash(dy, x) * 28))) {
      line(c, sx, dy, sx + sw, dy + (hash(x, dy) - 0.5) * 3, colInk, 1.6);
    }
    // Top: ceiling-anchored carved capital, or jagged broken ruin end if open air above.
    if (ceilY !== null) {
      const cap = path((p) =>
        poly(p, [
          [x - 4, y + 6], [x + w + 4, y + 6], [x + w + 2, y + 24],
          [x + w - 7, y + 34], [x + 7, y + 34], [x - 2, y + 24],
        ]),
      );
      paint(c, cap, th.stone, 2.2, "", colInk);
      box(c, x, y + 8, w * 0.58, 5, th.mid);
      box(c, x + w * 0.65, y + 8, w * 0.32, 24, th.deep);
      c.strokeStyle = colInk;
      c.lineWidth = 2;
      c.stroke(cap);
    } else {
      const broken = path((p) =>
        poly(p, [
          [sx - 1, shaftTop + 4], [sx + 1, shaftTop - 16], [sx + sw * 0.3, shaftTop - 22],
          [sx + sw * 0.55, shaftTop - 7], [sx + sw * 0.82, shaftTop - 13], [sx + sw + 1, shaftTop + 4],
        ]),
      );
      paint(c, broken, th.stone, 2.2, "", colInk);
      c.fillStyle = th.mid;
      c.fill(path((p) => poly(p, [[sx + 1, shaftTop - 14], [sx + sw * 0.3, shaftTop - 20], [sx + sw * 0.45, shaftTop + 2], [sx + 1, shaftTop + 2]])));
      c.strokeStyle = colInk;
      c.lineWidth = 2;
      c.stroke(broken);
    }
    // Bottom: stepped stone plinth on floor, or jagged broken end if floating.
    if (floorY !== null) {
      const base = path((p) =>
        poly(p, [
          [x + 6, bot - 30], [x + w - 6, bot - 30], [x + w + 2, bot - 18],
          [x + w + 6, bot + 2], [x - 6, bot + 2], [x - 2, bot - 18],
        ]),
      );
      paint(c, base, th.stone, 2.2, "", colInk);
      box(c, x - 2, bot - 28, w * 0.6, 5, th.mid);
      box(c, x + w * 0.64, bot - 28, w * 0.36, 28, th.deep);
      c.strokeStyle = colInk;
      c.lineWidth = 2;
      c.stroke(base);
    } else {
      const brokenB = path((p) =>
        poly(p, [
          [sx - 1, shaftBot - 4], [sx + sw + 1, shaftBot - 4],
          [sx + sw - 2, shaftBot + 14], [sx + sw * 0.62, shaftBot + 7],
          [sx + sw * 0.28, shaftBot + 18], [sx, shaftBot + 10],
        ]),
      );
      paint(c, brokenB, th.stone, 2.2, "", colInk);
    }
    c.restore();
    return;
  }

  if (lm.kind === "portalArch") {
    const drop = portalDropY(lm);
    c.globalAlpha *= 0.94;
    c.translate(lm.x, drop > 0 ? drop : lm.y);
    stamp(c, portalArchCel(lm, drop));
    c.restore();
    return;
  }

  if (lm.kind === "hangingLantern") {
    const anchorX = lm.x + lm.w / 2;
    const ov = findOverhead(anchorX, lm.y - 4, 700);
    const anchorY = ov ? ov.y : lm.y - Math.min(700, lm.chainH ?? 120);
    const ch = Math.min(700, Math.max(14, lm.y - (anchorY + 10)));
    const pal = ironPalette(th.deep, th.stone, th.mid);
    const pose = swayHang(c, anchorX, anchorY + 10, ch, t, reduce, 1);
    // Bolted ceiling iron plate seated strictly flush on the ceiling underside (never inside solid rock).
    drawHangingChain(c, anchorX, anchorY + 10, ch, pose, 0.85);
    c.save();
    c.translate(anchorX, anchorY + 2);
    stamp(c, ceilingPlateCel(pal));
    c.restore();
    c.translate(pose.endX, pose.endY);
    c.rotate(pose.bodyAngle);
    const ly = 0;
    const glow = lm.glow ?? th.glow;
    if (fitting(c, "lantern", 0, ly + 52, 57)) {
      c.restore();
      return;
    }
    // Hand-inked Gothic wrought-iron lantern cage
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(0, ly - 6);
    c.lineTo(13, ly + 6);
    c.lineTo(10, ly + 36);
    c.lineTo(0, ly + 44);
    c.lineTo(-10, ly + 36);
    c.lineTo(-13, ly + 6);
    c.closePath();
    c.fill();
    // Warm glowing glass core
    c.fillStyle = glow;
    c.beginPath();
    c.moveTo(-7, ly + 10);
    c.lineTo(7, ly + 10);
    c.lineTo(5, ly + 32);
    c.lineTo(-5, ly + 32);
    c.closePath();
    c.fill();
    dot(c, 0, ly + 21, 4.5, "#fff7d6");
    // Thin iron vertical cage mullions
    line(c, 0, ly + 6, 0, ly + 36, INK, 2);
    line(c, -12, ly + 6, 12, ly + 6, th.rim + "aa", 2);
    c.restore();
    return;
  }

  if (lm.kind === "gibbetCage") {
    const anchorX = lm.x + lm.w / 2;
    const ov = findOverhead(anchorX, lm.y - 4, 700);
    const anchorY = ov ? ov.y : lm.y - Math.min(700, lm.chainH ?? 160);
    const ch = Math.min(700, Math.max(12, lm.y - (anchorY + 10)));
    const pal = ironPalette(th.deep, th.stone, th.mid);
    const pose = swayHang(c, anchorX, anchorY + 10, ch, t, reduce, 1.55);
    c.globalAlpha = 0.55;
    drawHangingChain(c, anchorX, anchorY + 10, ch, pose, 0.75);
    c.save();
    c.translate(anchorX, anchorY + 2);
    stamp(c, ceilingPlateCel(pal));
    c.restore();
    c.translate(pose.endX, pose.endY);
    c.rotate(pose.bodyAngle);
    stamp(c, gibbetCageCel(lm.w, lm.h, Math.floor(lm.x * 0.13 + lm.y * 0.07)));
    c.restore();
    return;
  }

  if (lm.kind === "brazier") {
    const cx = lm.x + lm.w / 2;
    const baseY = lm.y + lm.h;
    const glow = lm.glow ?? th.glow;
    const ft = reduce ? 0 : Math.floor(t * 15) / 15;
    const flick = reduce ? 0 : Math.sin(ft * 7.5 + cx * 0.05) * 3;
    if (fitting(c, "fire", cx, baseY, 64)) {
      for (let i = 0; i < 5; i++) {
        const u = (ft * 0.62 + i * 0.2) % 1;
        c.globalAlpha = 1 - u;
        dot(c, cx + 14 * Math.sin(ft * 2 + i * 2.6), baseY - 53 - 41 * u, 1.4, "#ffca6e");
      }
      c.restore();
      return;
    }
    // Hand-forged wrought-iron tripod brazier with curved bowl & filigree rim
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(cx - 21, baseY - 32);
    c.quadraticCurveTo(cx - 18, baseY - 16, cx - 8, baseY - 14);
    c.lineTo(cx + 8, baseY - 14);
    c.quadraticCurveTo(cx + 18, baseY - 16, cx + 21, baseY - 32);
    c.closePath();
    c.fill();
    // Splayed iron tripod legs anchored to the flagstones
    line(c, cx - 8, baseY - 15, cx - 16, baseY, INK, 4.5);
    line(c, cx + 8, baseY - 15, cx + 16, baseY, INK, 4.5);
    line(c, cx, baseY - 15, cx, baseY, INK, 3.5);
    line(c, cx - 8, baseY - 15, cx - 15, baseY - 1, th.mid, 1.5);
    line(c, cx + 8, baseY - 15, cx + 15, baseY - 1, th.mid, 1.5);
    line(c, cx - 21, baseY - 32, cx + 21, baseY - 32, th.rim, 2.5);
    // Warm sculpted layered flame tongue
    c.fillStyle = glow;
    c.beginPath();
    c.moveTo(cx - 13, baseY - 33);
    c.quadraticCurveTo(cx - 8, baseY - 50 + flick, cx, baseY - 60 + flick);
    c.quadraticCurveTo(cx + 8, baseY - 50 - flick, cx + 13, baseY - 33);
    c.closePath();
    c.fill();
    c.fillStyle = "#fff5cc";
    c.beginPath();
    c.moveTo(cx - 6, baseY - 33);
    c.quadraticCurveTo(cx, baseY - 48 + flick * 0.6, cx + 6, baseY - 33);
    c.closePath();
    c.fill();
    c.restore();
    return;
  }

  if (lm.kind === "crystalSpire") {
    // Scenery stays dim. Bright ice is always a hazard.
    c.globalAlpha *= 0.32;
    const cx = lm.x + lm.w / 2;
    const baseY = lm.y + lm.h;
    const shards: [number, number, number, string][] = [
      [-14, lm.h * 0.62, 14, "#245c85"],
      [14, lm.h * 0.7, 15, "#2b6c99"],
      [0, lm.h, 20, "#5ec4eb"],
    ];
    for (const [dx, sh, sw, col] of shards) {
      c.fillStyle = col;
      c.strokeStyle = "#081c30";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx + dx - sw / 2, baseY);
      c.lineTo(cx + dx - sw * 0.25, baseY - sh * 0.72);
      c.lineTo(cx + dx, baseY - sh);
      c.lineTo(cx + dx + sw * 0.32, baseY - sh * 0.68);
      c.lineTo(cx + dx + sw / 2, baseY);
      c.closePath();
      c.fill();
      c.stroke();
      line(c, cx + dx - sw * 0.14, baseY - sh * 0.15, cx + dx, baseY - sh + 2, "#e0fbff", 1.8);
    }
    c.restore();
    return;
  }

  if (lm.kind === "harborLamp") {
    const cx = lm.x + lm.w / 2;
    const baseY = lm.y + lm.h;
    const glow = lm.glow ?? GOLD;
    if (fitting(c, "lamp", cx, baseY + 1, lm.h)) {
      c.restore();
      return;
    }
    box(c, cx - 10, baseY - 12, 20, 12, INK);
    box(c, cx - 4, lm.y + 34, 8, lm.h - 46, INK);
    line(c, cx - 1, lm.y + 36, cx - 1, baseY - 12, "#5d7491", 2);
    // Curved wrought-iron lantern top
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(cx, lm.y);
    c.lineTo(cx + 15, lm.y + 14);
    c.lineTo(cx + 11, lm.y + 38);
    c.lineTo(cx - 11, lm.y + 38);
    c.lineTo(cx - 15, lm.y + 14);
    c.closePath();
    c.fill();
    box(c, cx - 8, lm.y + 16, 16, 18, glow);
    dot(c, cx, lm.y + 25, 5, "#fff8dc");
    c.restore();
    return;
  }

  if (lm.kind === "abyssMonolith") {
    const floorY = scanSolidY(lm.x + lm.w / 2, lm.y + lm.h + 4, 1, 180);
    const bot = floorY !== null && floorY > lm.y + lm.h ? floorY : lm.y + lm.h;
    // Never poke out above a solid deck overhead.
    const ceilY = scanSolidY(lm.x + lm.w / 2, bot - 48, -1, bot - lm.y + 40);
    const top = ceilY !== null && ceilY > lm.y ? Math.max(lm.y, ceilY + 4) : lm.y;
    const seated = { ...lm, y: top, h: Math.max(120, bot - top) };
    c.globalAlpha *= 0.86;
    c.translate(seated.x + seated.w / 2, seated.y);
    stamp(c, monolithCel(seated));
    c.restore();
    return;
  }

  if (lm.kind === "voidTendril") {
    // Writhing black ink-and-violet Abyssal Void Tendrils curving organically upward
    const baseY = lm.y + lm.h;
    const count = Math.max(5, Math.min(8, Math.round(lm.w / 22)));
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0.5 : i / (count - 1);
      const rootX = lm.x + u * lm.w;
      const seed = rootX * 0.031 + i * 1.9;
      const reachH = lm.h * (0.58 + 0.44 * Math.sin(seed * 1.7) * 0.5 + 0.22);
      const sway1 = reduce ? Math.sin(seed) * 14 : Math.sin(t * (1.8 + (i % 3) * 0.45) + seed) * 24;
      const sway2 = reduce ? Math.cos(seed) * 18 : Math.sin(t * (2.4 + (i % 2) * 0.5) + seed + 1.4) * 34;
      const tipX = rootX + sway2 * 0.85;
      const tipY = baseY - reachH;
      const baseW = 7 + (i % 3) * 3;
      const cp1x = rootX + sway1 * 0.55;
      const cp1y = baseY - reachH * 0.36;
      const cp2x = rootX - sway1 * 0.4 + sway2 * 0.65;
      const cp2y = baseY - reachH * 0.74;

      // Tapered ink-outlined sinuous void tendril with internal matte cel highlight (no neon outer outline).
      c.beginPath();
      c.moveTo(rootX - baseW, baseY + 6);
      c.bezierCurveTo(cp1x - baseW * 0.68, cp1y, cp2x - baseW * 0.28, cp2y, tipX, tipY);
      c.bezierCurveTo(cp2x + baseW * 0.28, cp2y, cp1x + baseW * 0.68, cp1y, rootX + baseW, baseY + 6);
      c.closePath();
      c.strokeStyle = "#080410";
      c.lineWidth = 2.4;
      c.lineJoin = "round";
      c.stroke();
      c.fillStyle = "#170b28";
      c.fill();
      c.save();
      c.clip();
      c.strokeStyle = i % 3 === 0 ? "#4d1f3e" : "#3a1e5e";
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(rootX - baseW * 0.55, baseY + 2);
      c.bezierCurveTo(cp1x - baseW * 0.35, cp1y, cp2x - baseW * 0.12, cp2y, tipX, tipY);
      c.stroke();
      c.restore();

      // Drifting matte void ash fleck near curling tip.
      const speckY = tipY - 8 - (reduce ? 6 : ((t * 22 + i * 17) % 24));
      dot(c, tipX + Math.sin(seed + t * 2.2) * 5, speckY, 1.8, i % 2 === 0 ? "#7a5ca888" : "#9c4d6a88");
    }
    c.restore();
    return;
  }

  c.restore();
}

/**
 * Draw 100% cohesive Hollow Knight / Silksong carved bedrock walls, floors, ceilings & breakables.
 * Solid ground is ALWAYS a deep rich silhouette with hand-carved relief, organic rock strata
 * in caverns, riveted Gothic pilasters in built wings, and crisp walkable rim-lights!
 */
export function drawBedrockSolid(
  c: Pen,
  s: Solid,
  camX: number,
  camY: number,
) {
  const th = BIOME_THEME[s.biome];

  if (s.closedWhen) {
    c.save();
    c.translate(s.x, s.y);
    stamp(c, bulkheadCel(s));
    c.restore();
    return;
  }

  // --- 2. Solid Carved Bedrock Mass (Unified Deep Obsidian Stone + Quiet Hand-Cut Relief) ---
  const isDockPier = (s.biome === "dock" || s.biome === "gates") && s.y === 560 && s.w >= 160;
  box(c, s.x, s.y, s.w, s.h, s.bedrock ? "#09060e" : th.deep);

  if (s.bedrock && !isDockPier) {
    // Subtle hand-chiseled ashlar stone texture carved softly inside the dark rock silhouette
    const vx1 = Math.max(s.x, Math.floor((camX - 100) / 96) * 96);
    const vx2 = Math.min(s.x + s.w, camX + 1680);
    const vy1 = Math.max(s.y, Math.floor((camY - 60) / 48) * 48);
    const vy2 = Math.min(s.y + s.h, camY + 1040);
    for (let by = vy1; by < vy2; by += 48) {
      const row = Math.floor(by / 48);
      const shift = (row % 2) * 48;
      for (let bx = vx1 - shift; bx < vx2; bx += 96) {
        const h = (row * 11 + Math.floor(bx / 96) * 17) & 7;
        if (h === 0 || h === 4) continue;
        const rx = Math.max(s.x, bx + 2);
        const rw = Math.min(s.x + s.w, bx + 94) - rx;
        const ry = Math.max(s.y, by + 2);
        const rh = Math.min(s.y + s.h, by + 46) - ry;
        if (rw > 6 && rh > 6) {
          c.fillStyle = h & 1 ? "#0f0b17" : "#130e1c";
          c.fillRect(rx, ry, rw, rh);
          if (h === 3 && rh > 12) {
            c.fillStyle = "#1c1529";
            c.fillRect(rx + 2, ry + 1, rw - 4, 2);
          }
        }
      }
    }
  }

  // Harbor stone-and-timber quay for Surface Dock & Gates of Justice!
  if (isDockPier) {
    box(c, s.x, s.y, s.w, 38, "#291a1c");
    for (let ox = 0; ox < s.w; ox += 72) {
      const pw = Math.min(68, s.w - ox);
      box(c, s.x + ox, s.y + 4, pw, 14, "#6e4a38");
      box(c, s.x + ox, s.y + 4, pw, 3, "#c49468");
      box(c, s.x + ox + 4, s.y + 20, pw - 8, 12, "#1c151c");
    }
    box(c, s.x, s.y, s.w, 3, "#ffdca0");
    return;
  }

  const drawTop = s.bedrock ? Boolean(s.topAir) : true;
  const drawBot = s.bedrock ? Boolean(s.botAir) : true;
  const drawLeft = s.bedrock ? Boolean(s.leftAir) : true;
  const drawRight = s.bedrock ? Boolean(s.rightAir) : true;

  // --- 3. Sculpted Walkable Floor Flagstones (`topAir`) ---
  if (drawTop && s.w >= 40) {
    const capH = Math.min(s.h, 36);
    box(c, s.x, s.y, s.w, capH, th.stone);
    // Hand-carved uneven beveled flagstones across the walkable top!
    let ox = 0;
    let idx = Math.floor(s.x / 40);
    while (ox < s.w) {
      const bw = Math.min(s.w - ox, 52 + ((idx * 29) % 36));
      const bh = Math.min(capH - 4, 18 + ((idx * 13) % 10));
      // Stone bevel face
      box(c, s.x + ox + 1.5, s.y + 3, bw - 3, bh, th.mid);
      // Darker bottom bevel shadow on each flagstone
      box(c, s.x + ox + 1.5, s.y + 3 + bh - 4, bw - 3, 4, th.deep);
      // Crisp top chisel catch-light
      box(c, s.x + ox + 3, s.y + 3, bw - 6, 2, th.rim + "99");
      // Occasional hand-inked crack line on a stone
      if ((idx & 3) === 1 && bw > 40) {
        line(c, s.x + ox + bw * 0.45, s.y + 3, s.x + ox + bw * 0.56, s.y + bh, INK, 1.5);
      }
      ox += bw;
      idx++;
    }
    // Crisp continuous walkable rim highlight so player ground plane is 100% unmistakable!
    box(c, s.x, s.y, s.w, 3, th.rim);

    // Organic cavern overhanging lip / subtle rock skirt (biome-tinted — NEVER out-of-place green!)
    if (th.cavern && s.w >= 80) {
      c.fillStyle = th.deep;
      c.beginPath();
      c.moveTo(s.x, s.y + capH);
      for (let rx = 0; rx <= s.w; rx += 26) {
        const dip = 4 + Math.abs(Math.sin((s.x + rx) * 0.043)) * 10;
        c.lineTo(s.x + rx, s.y + capH + dip);
      }
      c.lineTo(s.x + s.w, s.y + capH);
      c.closePath();
      c.fill();
    } else if (th.industrial) {
      for (let rx = 24; rx < s.w - 16; rx += 56) {
        dot(c, s.x + rx, s.y + 10, 2, "#d8a864");
      }
    }
  }

  // --- 4. Sculpted Vertical Walls (`leftAir` / `rightAir`) ---
  const drawWall = (isLeft: boolean) => {
    const edgeX = isLeft ? s.x : s.x + s.w;
    const dir = isLeft ? 1 : -1;
    const wy1 = Math.max(s.y, Math.floor((camY - 80) / 40) * 40);
    const wy2 = Math.min(s.y + s.h, camY + 1040);
    if (th.cavern) {
      // Sculpted organic Hollow Knight rock strata cliff edge!
      c.fillStyle = th.stone;
      c.beginPath();
      c.moveTo(edgeX, wy1);
      for (let wy = wy1; wy <= wy2; wy += 32) {
        const jut = 14 + Math.abs(Math.sin(wy * 0.027 + edgeX * 0.013)) * 14;
        c.lineTo(edgeX + dir * jut, wy);
      }
      c.lineTo(edgeX, wy2);
      c.closePath();
      c.fill();
      // Outer organic bevel lip with hand-inked rock outline
      c.fillStyle = th.mid;
      c.beginPath();
      c.moveTo(edgeX, wy1);
      for (let wy = wy1; wy <= wy2; wy += 28) {
        const out = 5 + Math.abs(Math.cos(wy * 0.041 + edgeX * 0.02)) * 6;
        c.lineTo(edgeX + dir * out, wy);
      }
      c.lineTo(edgeX, wy2);
      c.closePath();
      c.fill();
      line(c, edgeX, wy1, edgeX, wy2, th.rim + "88", 2.4);
    } else {
      // Built Gothic stone pilaster with hand-cut horizontal ashlar blocks & iron rivets!
      box(c, isLeft ? edgeX : edgeX - 18, wy1, 18, wy2 - wy1, th.stone);
      box(c, isLeft ? edgeX : edgeX - 8, wy1, 8, wy2 - wy1, th.mid);
      box(c, isLeft ? edgeX : edgeX - 2.5, wy1, 2.5, wy2 - wy1, th.rim + "99");
      for (let wy = Math.ceil(wy1 / 48) * 48; wy < wy2; wy += 48) {
        box(c, isLeft ? edgeX : edgeX - 18, wy, 18, 2.5, INK);
        if (th.industrial) {
          dot(c, edgeX + dir * 9, wy + 24, 2.1, "#cfa05e");
        }
      }
    }
  };
  if (drawLeft) drawWall(true);
  if (drawRight) drawWall(false);

  // --- 5. Chamfered Cliff & Shaft-Rim Corner Capstones ---
  if (drawTop && drawLeft) {
    box(c, s.x - 2, s.y - 1, 24, 18, th.mid);
    box(c, s.x - 2, s.y - 1, 24, 3.5, th.rim);
    line(c, s.x - 2, s.y + 17, s.x + 22, s.y + 17, INK, 2);
  }
  if (drawTop && drawRight) {
    box(c, s.x + s.w - 22, s.y - 1, 24, 18, th.mid);
    box(c, s.x + s.w - 22, s.y - 1, 24, 3.5, th.rim);
    line(c, s.x + s.w - 22, s.y + 17, s.x + s.w + 2, s.y + 17, INK, 2);
  }

  // --- 6. Sculpted Vaulted Ceilings & Organic Stalactite Canopies (`botAir`) ---
  if (drawBot) {
    box(c, s.x, s.y + s.h - 14, s.w, 14, th.stone);
    box(c, s.x, s.y + s.h - 3, s.w, 3, th.rim + "77");
    if (th.cavern && s.w >= 80) {
      const step = 52;
      for (let sx = s.x + 6; sx < s.x + s.w - 24; sx += step) {
        const h1 = 12 + Math.abs(Math.sin(sx * 0.033)) * 26;
        const h2 = 7 + Math.abs(Math.cos(sx * 0.067)) * 16;
        // Back deep silhouette crag
        c.fillStyle = INK;
        c.beginPath();
        c.moveTo(sx + 6, s.y + s.h - 1);
        c.lineTo(sx + step * 0.58, s.y + s.h + h1 + 6);
        c.lineTo(sx + step * 0.94, s.y + s.h - 1);
        c.closePath();
        c.fill();
        // Mid-tone carved rock / glacial stalactite
        c.fillStyle = s.biome === "freezing" ? "#4e9fc4" : th.stone;
        c.beginPath();
        c.moveTo(sx, s.y + s.h - 1);
        c.lineTo(sx + step * 0.42, s.y + s.h + h1);
        c.lineTo(sx + step * 0.78, s.y + s.h - 1);
        c.closePath();
        c.fill();
        // Subtle rim catch-light edge
        c.fillStyle = s.biome === "freezing" ? "#b4f2ff" : th.mid;
        c.beginPath();
        c.moveTo(sx + step * 0.14, s.y + s.h - 1);
        c.lineTo(sx + step * 0.42, s.y + s.h + h2);
        c.lineTo(sx + step * 0.48, s.y + s.h - 1);
        c.closePath();
        c.fill();
      }
    } else if (s.w >= 140) {
      // Built prison ceiling: Gothic vaulted stone ribs every 180px!
      for (let bx = s.x + 90; bx < s.x + s.w - 70; bx += 180) {
        c.fillStyle = th.stone;
        c.beginPath();
        c.moveTo(bx - 20, s.y + s.h - 2);
        c.lineTo(bx + 20, s.y + s.h - 2);
        c.lineTo(bx + 10, s.y + s.h + 16);
        c.lineTo(bx - 10, s.y + s.h + 16);
        c.closePath();
        c.fill();
        line(c, bx - 10, s.y + s.h + 16, bx + 10, s.y + s.h + 16, th.rim + "66", 2);
      }
    }
  }
}

/**
 * Draw 9 cohesive, hand-sculpted Hollow Knight / Silksong solid platform forms.
 * Every platform shares the biome's dark silhouette + crisp walkable top lip,
 * with distinct architectural geometry underneath — NEVER plain rectangular slabs!
 */
export function drawSculptedPlatform(c: Pen, p: Platform, fallbackBiome: Biome, time: number, phase3: boolean, reduce = false) {
  const t = reduce ? 0 : time;
  if (phase3 && p.kind === "edge") return;
  const { x, w, y } = p;
  if (p.kind === "crumble" && p.timer !== undefined && p.timer <= 0) {
    // Flecks gather below the missing lip. Only a solid floor gets a continuous edge.
    const left = Math.max(0, REFORM_SECONDS + p.timer);
    if (left < 0.55) {
      c.save();
      c.globalAlpha = 0.85 * (1 - left / 0.55);
      for (let i = 8; i < w; i += 13) {
        const lift = reduce ? 0 : left * (32 + i % 29);
        const py = y + 6 + i % 7 + lift;
        box(c, x + i - 3, py, 6, 4, INK);
        box(c, x + i - 2, py, 4, 2, "#ffca74");
      }
      c.restore();
    }
    return;
  }
  const th = BIOME_THEME[p.biome ?? fallbackBiome];
  const style = p.style ?? "archBridge";
  const flip = flipState(p, time);

  // Rhythmic Flip-Platform ("gone"): chunky hand-inked edge-on iron girder rotated between bolted hinge collars (no corner ticks).
  if (p.kind === "flip" && flip === "gone") {
    c.save();
    const cy = y + 12;
    const beam = path((pt) => poly(pt, [
      [x + 6, cy - 5.2], [x + w * 0.48, cy - 5.6], [x + w - 6, cy - 4.9],
      [x + w - 5, cy + 4.8], [x + w * 0.52, cy + 5.4], [x + 5, cy + 4.7],
    ]));
    paint(c, beam, th.stone, 2.4, "", INK);
    gClipBeam: {
      c.save();
      c.clip(beam);
      c.fillStyle = th.mid;
      c.fillRect(x + 4, cy - 6, w - 8, 4.2);
      c.fillStyle = th.deep;
      c.fillRect(x + 4, cy + 1.4, w - 8, 5);
      c.restore();
      break gClipBeam;
    }
    c.strokeStyle = INK;
    c.lineWidth = 2.4;
    c.lineJoin = "round";
    c.stroke(beam);
    // Bolted forged iron hinge collars at both ends.
    for (const px of [x + 9, x + w - 9]) {
      const collar = path((pt) => poly(pt, [
        [px - 6.5, cy - 7.5], [px + 6.5, cy - 7.2], [px + 7, cy + 7.2], [px - 6.8, cy + 7.5],
      ]));
      paint(c, collar, "#3b344a", 2.2, "", INK);
      dot(c, px, cy, 3.6, "#8c6d3f");
      dot(c, px - 0.8, cy - 0.8, 1.3, "#e8ca82");
    }
    c.restore();
    return;
  }

  // Horizontal Moving Ferry guide rail track drawn behind the ferry deck
  if (p.motionX) {
    const railL = p.motionX.base - p.motionX.range;
    const railR = p.motionX.base + p.motionX.range + w;
    const railY = y + 30;
    c.save();
    if (!gearRun(c, "rail", railL - 22, railY - 5, railR - railL + 44, 13)) box(c, railL - 10, railY - 4, railR - railL + 20, 8, INK);
    gear(c, "stop", railL - 12, railY - 3, 21);
    c.translate(railR + 12, 0);
    c.scale(-1, 1);
    gear(c, "stop", 0, railY - 3, 21);
    c.restore();
  }

  const ft12 = reduce ? 0 : Math.floor(t * 12) / 12;
  const warn = p.kind === "flip" && flip === "warn";
  const rattle = warn && !reduce ? Math.sin(ft12 * 38 + x * 0.17) * 0.05 : 0;
  const warnJitterX = warn && !reduce ? Math.sin(ft12 * 53 + x * 0.11) * 1.8 : 0;
  const warnJitterY = warn && !reduce ? Math.cos(ft12 * 47 + y * 0.13) * 0.9 : 0;

  // Helper: draw the hand-beveled stone top deck common to stone-capped platforms
  const drawFlagstoneCap = (capH = 24, rimCol = th.rim) => {
    box(c, x, y, w, capH, INK);
    box(c, x + 2, y + 2, w - 4, capH - 4, th.stone);
    let ox = 2;
    let idx = Math.floor(x / 32);
    while (ox < w - 2) {
      const bw = Math.min(w - 2 - ox, 38 + ((idx * 19) % 24));
      box(c, x + ox + 1, y + 3, bw - 2, capH - 9, th.mid);
      box(c, x + ox + 2, y + 3, bw - 4, 2, rimCol + "99");
      ox += bw;
      idx++;
    }
    box(c, x, y, w, 3.5, rimCol);
  };

  c.save();
  if (warn) {
    c.translate(x + w / 2 + warnJitterX, y + 12 + warnJitterY);
    c.rotate(rattle);
    c.translate(-(x + w / 2), -(y + 12));
  }

  // Moving hoist chains anchored into real overhead rock/decks (strictly <= 700 px).
  const pal = ironPalette(th.deep, th.stone, th.mid);
  if (p.motion) {
    for (const side of [x + 20, x + w - 20]) {
      const ov = findOverhead(side, p.motion.base - p.motion.range, 700, p);
      const topY = ov ? ov.y : Math.max(y - 680, p.motion.base - 240);
      drawBoltedChain(c, side, topY, y + 2, { pal, winch: Boolean(ov), plate: Boolean(ov), shackle: true, alpha: 0.85 });
    }
  }

  const drawPlatformBody = () => {
    if (shelf(c, p, p.biome ?? fallbackBiome, t)) return;
    // 2. Heavy Chain-Hoisted Cargo Lift (Silksong Deep Docks forge elevator!)
    if (style === "lift") {
      for (const dx of [44, w - 44]) {
        const ov = findOverhead(x + dx, y, 680, p);
        const topY = ov ? ov.y : y - 660;
        drawBoltedChain(c, x + dx, topY, y - 6, { pal, winch: Boolean(ov), plate: Boolean(ov), shackle: false, alpha: 0.88 });
        box(c, x + dx - 16, y - 12, 32, 14, INK);
        box(c, x + dx - 12, y - 9, 24, 8, "#7d5432");
        dot(c, x + dx, y - 5, 3, GOLD);
      }
      if (shelf(c, { ...p, kind: "ledge", style: "truss" }, p.biome ?? fallbackBiome, t, world.metrics.liftBottomY)) return;
      box(c, x, y, w, 36, INK);
      box(c, x, y, w, 5, "#ffcf68");
      return;
    }

    // 3. Suspended Industrial Forged-Iron Truss Catwalk (Silksong Deep Docks / Citadel!)
    if (style === "truss") {
      // Forged triangular corner gussets underneath
      c.fillStyle = INK;
      c.beginPath();
      c.moveTo(x, y + 26);
      c.lineTo(x + 28, y + 26);
      c.lineTo(x, y + 48);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(x + w, y + 26);
      c.lineTo(x + w - 28, y + 26);
      c.lineTo(x + w, y + 48);
      c.closePath();
      c.fill();
      // Openwork riveted iron lattice deck
      box(c, x, y, w, 28, INK);
      box(c, x + 3, y + 4, w - 6, 20, th.deep);
      const bays = Math.max(2, Math.floor(w / 44));
      const bw = (w - 8) / bays;
      for (let i = 0; i < bays; i++) {
        const bx = x + 4 + i * bw;
        line(c, bx, y + 5, bx + bw, y + 23, th.mid, 2.5);
        line(c, bx + bw, y + 5, bx, y + 23, th.mid, 2.5);
        line(c, bx, y + 4, bx, y + 24, th.stone, 2.5);
      }
      box(c, x, y, w, 4, p.kind === "edge" ? "#ff7a6b" : th.rim);
      box(c, x, y + 23, w, 4, th.stone);
      return;
    }

    // 4. Faceted Glacial Crystal Shelf (Hollow Knight Crystal Peak!)
    if (style === "crystal") {
      const teeth = Math.max(4, Math.floor(w / 28));
      c.fillStyle = "#081c30";
      c.beginPath();
      c.moveTo(x + 2, y + 22);
      for (let i = 0; i < teeth; i++) {
        const tx1 = x + 4 + (i * (w - 8)) / teeth;
        const tx2 = x + 4 + ((i + 1) * (w - 8)) / teeth;
        const depth = 14 + Math.sin(((i + 0.5) / teeth) * Math.PI) * 26 + ((i * 7) % 8);
        c.lineTo((tx1 + tx2) / 2, y + 22 + depth);
        c.lineTo(tx2, y + 22);
      }
      c.closePath();
      c.fill();
      // Translucent cyan crystal refraction facets
      c.fillStyle = "#3d96bd88";
      c.beginPath();
      c.moveTo(x + 10, y + 22);
      c.lineTo(x + w * 0.34, y + 44);
      c.lineTo(x + w * 0.68, y + 38);
      c.lineTo(x + w - 10, y + 22);
      c.closePath();
      c.fill();
      drawFlagstoneCap(24, "#bef8ff");
      return;
    }

    // 5. Layered Organic Cavern Rock Outcrop (Hollow Knight Greenpath / Crossroads boulder shelf!)
    if (style === "outcrop") {
      const midY = y + 22;
      const segs = Math.max(6, Math.floor(w / 22));
      c.fillStyle = INK;
      c.beginPath();
      c.moveTo(x, midY);
      for (let i = 1; i < segs; i++) {
        const u = i / segs;
        const curve = Math.sin(u * Math.PI);
        const step = 12 + curve * 28 + Math.sin(x * 0.09 + i * 2.1) * 7;
        c.lineTo(x + u * w, midY + step);
      }
      c.lineTo(x + w, midY);
      c.closePath();
      c.fill();

      c.fillStyle = th.stone;
      c.beginPath();
      c.moveTo(x + 6, midY);
      for (let i = 1; i < segs; i++) {
        const u = i / segs;
        const curve = Math.sin(u * Math.PI);
        const step = 6 + curve * 18 + Math.cos(x * 0.07 + i * 1.9) * 4;
        c.lineTo(x + u * w, midY + step);
      }
      c.lineTo(x + w - 6, midY);
      c.closePath();
      c.fill();

      line(c, x + w * 0.32, midY + 2, x + w * 0.42, midY + 24, INK, 2);
      line(c, x + w * 0.68, midY + 2, x + w * 0.58, midY + 22, INK, 2);
      if (w >= 150) {
        c.strokeStyle = th.mid + "99";
        c.lineWidth = 1.6;
        for (const tx of [x + 22, x + w - 26]) {
          c.beginPath();
          c.moveTo(tx, midY + 12);
          c.quadraticCurveTo(tx + 5, midY + 28, tx - 2, midY + 40);
          c.stroke();
        }
      }
      drawFlagstoneCap(24, th.rim);
      return;
    }

    // 6. Fractured Crumbling Rubble Ledge
    if (style === "crumble") {
      const jitter = p.timer && p.timer > 0 ? Math.sin(t * 48) * 2.5 : 0;
      c.save();
      c.translate(jitter, 0);
      c.fillStyle = INK;
      c.beginPath();
      c.moveTo(x + 6, y + 22);
      c.lineTo(x + w * 0.24, y + 38);
      c.lineTo(x + w * 0.48, y + 28);
      c.lineTo(x + w * 0.74, y + 42);
      c.lineTo(x + w - 6, y + 22);
      c.closePath();
      c.fill();
      drawFlagstoneCap(25, "#ff8b60");
      for (let i = 22; i < w - 18; i += 44) {
        line(c, x + i, y + 2, x + i + 10, y + 18, INK, 3.5);
        line(c, x + i + 10, y + 18, x + i + 2, y + 26, p.timer ? "#ffb85c" : "#ff6f47", 2.2);
      }
      c.restore();
      return;
    }

    // 8. Cantilevered Iron-Braced Stone Balcony (`cantilever`)
    if (style === "cantilever") {
      for (const side of [-1, 1]) {
        const ex = side < 0 ? x + 10 : x + w - 10;
        const ix = side < 0 ? x + Math.min(46, w * 0.32) : x + w - Math.min(46, w * 0.32);
        line(c, ex, y + 24, ex, y + 52, INK, 7);
        line(c, ex, y + 24, ex, y + 52, th.mid, 3);
        line(c, ex, y + 46, ix, y + 24, INK, 6);
        line(c, ex, y + 46, ix, y + 24, th.mid, 2.5);
      }
      drawFlagstoneCap(24, p.kind === "edge" ? "#ff7a6b" : th.rim);
      return;
    }

    // 9. Vaulted Gothic Stone Arch Bridge (`archBridge` — default monumental stone bridge!)
    const cx = x + w / 2;
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(x + 2, y + 22);
    c.lineTo(x + 18, y + 50);
    c.quadraticCurveTo(cx, y + 28, x + w - 18, y + 50);
    c.lineTo(x + w - 2, y + 22);
    c.closePath();
    c.fill();
    c.fillStyle = th.stone;
    c.beginPath();
    c.moveTo(x + 8, y + 22);
    c.lineTo(x + 22, y + 43);
    c.quadraticCurveTo(cx, y + 25, x + w - 22, y + 43);
    c.lineTo(x + w - 8, y + 22);
    c.closePath();
    c.fill();
    box(c, cx - 8, y + 22, 16, 15, th.mid);
    drawFlagstoneCap(25, p.kind === "edge" ? "#ff7a6b" : th.rim);
  };

  drawPlatformBody();

  // Cracked, trembling edge + ochre fracture seams + 12 fps falling stone chips.
  if (warn || (p.kind === "crumble" && p.timer !== undefined)) {
    const left = warn ? flipWarningLeft(p, time) : (p.timer ?? 0) / CRUMBLE_SECONDS;
    drawCrackWarning(c, x, y, w, left, ft12, reduce);
  }

  // Horizontal Moving Ferry: gleaming brass roller bogies riding the guide rail underneath the deck!
  if (p.motionX) {
    const spin = (p.x - p.motionX.base) * 0.09;
    const rollerY = y + 30;
    for (const rx of [x + 24, x + w - 24]) {
      // Forged iron yoke hanging down from ferry deck
      box(c, rx - 10, y + 20, 20, 10, INK);
      box(c, rx - 7, y + 22, 14, 6, "#5e5066");
      c.save();
      c.translate(rx, rollerY);
      c.rotate(spin);
      if (!gear(c, "hub", 0, 10, 20)) dot(c, 0, 0, 8.5, INK);
      c.restore();
    }
    // Crisp top brass guide-strip accent on ferry deck
    box(c, x + 6, y, w - 12, 2.5, "#ffe49e");
  }

  // Rhythmic Flip-Platform overlays ("solid" & "warn")
  if (p.kind === "flip") {
    // Twin brass pivot pins bolted at left/right ends
    for (const px of [x + 9, x + w - 9]) {
      const py = y + 12;
      if (!gear(c, "hub", px, py + 9.5, 19)) {
        dot(c, px, py, 7.2, INK);
        dot(c, px, py, 4.8, "#9c743d");
        dot(c, px - 1.2, py - 1.2, 1.8, "#f2ce7c");
      }
      // 12 fps stepped ochre grit flakes popping off the rattling hinges during "warn".
      if (warn) {
        for (let i = 0; i < 3; i++) {
          const u = reduce ? 0.35 + i * 0.2 : (ft12 * (2.4 + i * 0.5) + i * 0.31 + px * 0.01) % 1;
          const ang = (i - 1) * 0.7 + (px < x + w / 2 ? Math.PI : 0) + (reduce ? 0 : Math.sin(ft12 * 13 + i) * 0.3);
          const dist = 7 + u * 11;
          const gx = px + Math.cos(ang) * dist;
          const gy = py + Math.sin(ang) * dist + u * u * 9;
          dot(c, gx, gy, 2.4, INK);
          dot(c, gx, gy, 1.4, i === 0 ? "#f2b050" : "#d97732");
        }
      }
    }
  }

  c.restore();
}

/** Draw hand-inked creative world hazards (thorny brambles, molten magma, glacial spears, Clawline rings, Void Pogo orbs, updrafts, Silk-Soar beacon, falling boulders, patrolling sawblades, retracting floor spikes & pneumatic spring bumpers). */
/** A shaft of light with no hard sides: thin slices, brightest in the middle. */
export function column(c: Pen, x: number, w: number, top: number, bottom: number, colors: readonly string[], strength = 1) {
  // Bell-shaped across and faded at the head, so a beam never shows an edge
  const image = bake("beam" + colors.join(), 48, 96, (b) => {
    const tall = b.createLinearGradient(0, 96, 0, 0);
    colors.forEach((color, i) => tall.addColorStop(i / Math.max(1, colors.length - 1), color));
    b.fillStyle = tall;
    b.fillRect(0, 0, 48, 96);
    b.globalCompositeOperation = "destination-in";
    const wide = b.createLinearGradient(0, 0, 48, 0);
    for (let i = 0; i <= 12; i++) wide.addColorStop(i / 12, `rgba(0,0,0,${(Math.sin((i / 12) * Math.PI) ** 1.7).toFixed(3)})`);
    b.fillStyle = wide;
    b.fillRect(0, 0, 48, 96);
    const head = b.createLinearGradient(0, 0, 0, 34);
    head.addColorStop(0, "rgba(0,0,0,0)");
    head.addColorStop(1, "#000");
    b.fillStyle = head;
    b.fillRect(0, 0, 48, 96);
  });
  const base = c.globalAlpha;
  c.globalAlpha = base * strength;
  c.drawImage(image, x - w / 2, top, w, bottom - top);
  c.globalAlpha = base;
}

/** What a wind vent is set into: the rock or deck just below it, or nothing over an open shaft. */
const seats = new WeakMap<Hazard, number | null>();
function ventSeat(hz: Hazard) {
  let seat = seats.get(hz);
  if (seat === undefined) {
    const under = [...world.solids, ...world.platforms].filter(
      (s) => s.x <= hz.x - 40 && s.x + s.w >= hz.x + 40 && s.y >= hz.y - 4 && s.y <= hz.y + 60,
    );
    seat = under.length ? Math.min(...under.map((s) => s.y)) : null;
    seats.set(hz, seat);
  }
  return seat;
}

export function drawHazard(c: Pen, hz: Hazard, time: number, reduce: boolean, phase: number, pulse = 0, topClip?: number) {
  // Reduced motion suppresses ornament, never moving hitboxes or warnings.
  const t = reduce ? 0 : time;
  if (hz.type === "saw") {
    // White Palace / Cogwork Core Patrolling Sawblade on recessed steel track
    const x2 = hz.x2 ?? hz.x;
    const y2 = hz.y2 ?? hz.y;
    const pos = hazardPos(hz, time);
    const r = hz.r ?? 28;
    const hasTrack = x2 !== hz.x || y2 !== hz.y;
    const m = sawMounts.get(hz);
    const th = BIOME_THEME[roomBiome() ?? "beast"];
    const pal = ironPalette(th.deep, th.stone, th.mid);

    c.save();
    drawSawMount(c, hz, pal);

    if (hasTrack) {
      let tx1 = hz.x, ty1 = hz.y, tx2 = x2, ty2 = y2;
      if (m && !m.horizontal && m.lavaStop) {
        tx1 = tx2 = m.x;
        ty1 = m.ty;
        ty2 = m.by;
      } else if (m && m.horizontal && m.mode === "floorSlot") {
        tx1 = m.lx;
        tx2 = m.rx;
        ty1 = ty2 = m.floorY - 4;
      }
      // Dark recessed forged-steel track rail between terminals.
      c.lineCap = "round";
      line(c, tx1, ty1, tx2, ty2, pal.ink, 16);
      line(c, tx1, ty1, tx2, ty2, pal.shade, 10);
      line(c, tx1, ty1, tx2, ty2, pal.lit, 3.2);
      const len = Math.hypot(tx2 - tx1, ty2 - ty1);
      if (len > 24) {
        c.strokeStyle = pal.ink;
        c.lineWidth = 2;
        c.setLineDash([8, 10]);
        c.beginPath();
        c.moveTo(tx1, ty1);
        c.lineTo(tx2, ty2);
        c.stroke();
        c.setLineDash([]);
      }
      drawSawEndCaps(c, hz, pal);
    }

    c.translate(pos.x, pos.y);
    c.save();
    c.rotate(reduce ? 0.2 : t * 9);

    if (target(c, "saw", 2 * r)) {
      c.restore();
      c.restore();
      return;
    }

    // 12-tooth forged steel buzzsaw silhouette in flat cel tones.
    const teeth = 12;
    const outerR = r;
    const rootR = r * 0.72;
    c.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const aTip = ((i + 0.14) / teeth) * Math.PI * 2;
      const aBack = ((i + 0.72) / teeth) * Math.PI * 2;
      const sx = Math.cos(a0) * rootR;
      const sy = Math.sin(a0) * rootR;
      if (i === 0) c.moveTo(sx, sy);
      else c.lineTo(sx, sy);
      c.lineTo(Math.cos(aTip) * outerR, Math.sin(aTip) * outerR);
      c.lineTo(Math.cos(aBack) * rootR, Math.sin(aBack) * rootR);
    }
    c.closePath();
    c.lineWidth = 4.2;
    c.strokeStyle = "#111420";
    c.lineJoin = "round";
    c.stroke();
    c.fillStyle = "#96a6bf";
    c.fill();
    c.save();
    c.clip();
    // Flat cel shadow half and pale catch-edge disc inside the teeth.
    c.fillStyle = "#55637a";
    c.beginPath();
    c.arc(r * 0.22, r * 0.22, r * 0.92, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#d9e5f5";
    c.beginPath();
    c.arc(-r * 0.24, -r * 0.24, r * 0.62, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Gleaming pale silver-white cutting bevels on each tooth edge
    c.strokeStyle = "#f7fbff";
    c.lineWidth = 1.6;
    for (let i = 0; i < teeth; i++) {
      const aTip = ((i + 0.14) / teeth) * Math.PI * 2;
      const aBack = ((i + 0.56) / teeth) * Math.PI * 2;
      c.beginPath();
      c.moveTo(Math.cos(aTip) * (outerR - 0.8), Math.sin(aTip) * (outerR - 0.8));
      c.lineTo(Math.cos(aBack) * (rootR + 1), Math.sin(aBack) * (rootR + 1));
      c.stroke();
    }

    // Dark obsidian inner gear ring with sculpted cutouts
    dot(c, 0, 0, r * 0.5, INK);
    c.strokeStyle = "#262b3b";
    c.lineWidth = Math.max(2.5, r * 0.1);
    c.beginPath();
    c.arc(0, 0, r * 0.4, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      dot(c, Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34, r * 0.08, "#05040a");
    }

    // Brass axle hub & bolt
    dot(c, 0, 0, r * 0.22, INK);
    dot(c, 0, 0, r * 0.17, "#d8a24a");
    dot(c, -r * 0.04, -r * 0.04, r * 0.07, "#fff2c2");
    c.restore();

    // Stationary top-left metallic catch-light arc so rotation reads grounded under overhead light
    c.strokeStyle = "#ffffffb8";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, r * 0.62, -2.55, -1.65);
    c.stroke();
    c.restore();
    return;
  }

  if (hz.type === "retract") {
    // White Palace Retracting Floor Spikes synchronized to `retractState(hz, time)`
    const hw = hz.w ?? 80;
    const baseY = hz.y + hz.h;
    const state = retractState(hz, time);
    const step = 16;
    const count = Math.max(2, Math.floor((hw - 4) / step));
    const span = count * step;
    const startX = hz.x + (hw - span) / 2;

    c.save();
    // Draw spikes behind the front lip of the slotted grate so they emerge physically from the floor!
    if (state === "down") {
      // Short dark-crimson spike tips peeking out of the slots so retracted traps read clearly at speed.
      for (let i = 0; i < count; i++) {
        const cx = startX + i * step + step / 2;
        const tip = path((p) => poly(p, [[cx - 4.8, baseY - 4], [cx, baseY - 10.5], [cx + 4.8, baseY - 4]]));
        paint(c, tip, "#8f1f31", 2, "", "#0d060f");
        line(c, cx - 3.2, baseY - 5, cx, baseY - 9.8, "#e8d2d8", 1.2);
      }
    } else if (state === "warn") {
      for (let i = 0; i < count; i++) {
        const cx = startX + i * step + step / 2;
        if (spear(c, cx, baseY - 4, hz.h - 4, true)) continue;
        c.fillStyle = INK;
        c.beginPath();
        c.moveTo(cx - 6, baseY - 4);
        c.lineTo(cx, baseY - 15);
        c.lineTo(cx + 6, baseY - 4);
        c.closePath();
        c.fill();
        c.fillStyle = "#c9d4e8";
        c.beginPath();
        c.moveTo(cx - 4, baseY - 5);
        c.lineTo(cx, baseY - 13);
        c.lineTo(cx + 4, baseY - 5);
        c.closePath();
        c.fill();
        line(c, cx - 2.5, baseY - 6, cx, baseY - 13, "#ffdf85", 1.4);
      }
    } else if (state === "up") {
      // Full 26px razor-sharp steel spears gleaming upward!
      for (let i = 0; i < count; i++) {
        const cx = startX + i * step + step / 2;
        if (spear(c, cx, baseY - 4, hz.h - 4, false)) continue;
        const tipY = hz.y + 2;
        c.fillStyle = INK;
        c.beginPath();
        c.moveTo(cx - 7.5, baseY - 4);
        c.lineTo(cx, tipY - 2);
        c.lineTo(cx + 7.5, baseY - 4);
        c.closePath();
        c.fill();
        // Shaded right facet + gleaming steel left facet
        c.fillStyle = "#5b677d";
        c.beginPath();
        c.moveTo(cx, baseY - 5);
        c.lineTo(cx, tipY);
        c.lineTo(cx + 5.5, baseY - 5);
        c.closePath();
        c.fill();
        c.fillStyle = "#d9e4f5";
        c.beginPath();
        c.moveTo(cx - 5.5, baseY - 5);
        c.lineTo(cx, tipY);
        c.lineTo(cx, baseY - 5);
        c.closePath();
        c.fill();
        line(c, cx - 4.5, baseY - 6, cx, tipY, "#ffffff", 1.5);
      }
    }

    // Recessed dark-iron slotted floor grate anchored flush at the base
    const plate = path((p) => poly(p, [
      [hz.x - 3, baseY - 6], [hz.x + hw + 3, baseY - 6], [hz.x + hw + 2, baseY + 5], [hz.x - 2, baseY + 5],
    ]));
    paint(c, plate, "#251f2e", 2.2, "", INK);
    box(c, hz.x, baseY - 5, hw, 2.2, state === "warn" ? "#e8a84a" : state === "up" ? "#d6b8c0" : "#5d556e");
    for (let i = 0; i < count; i++) {
      const cx = startX + i * step + step / 2;
      box(c, cx - 4.5, baseY - 4, 9, 5.5, "#07050c");
    }
    for (const rx of [hz.x + 5, hz.x + hw - 5]) {
      dot(c, rx, baseY, 2.2, state === "warn" ? "#ffbe55" : "#9c8558");
    }
    c.restore();
    return;
  }

  if (hz.type === "spring") {
    // Pneumatic Coil Spring Bumper anchored flush at (hz.x, hz.y)
    const hw = hz.w ?? 68;
    const p = Math.max(0, Math.min(1, pulse / 0.34));
    const u = 1 - p;
    // Dramatic squash-then-rebound coil extension driven by `g.springPulses`
    const ext = p > 0 ? Math.sin(u * Math.PI * 3.2 - 0.55) * 20 * Math.pow(p, 0.65) : 0;
    const coilH = Math.max(6, Math.min(44, 18 + ext));
    const baseTopY = hz.y - 12;
    const plateTopY = baseTopY - coilH - 11;

    c.save();
    // Crisp cel rebound ring when fired.
    if (p > 0) {
      c.save();
      c.globalAlpha = p * 0.85;
      c.strokeStyle = "#fff2bd";
      c.lineWidth = 2.6 * p + 1;
      c.beginPath();
      c.ellipse(hz.x, plateTopY - u * 18, hw * 0.42 + u * 26, 8 + u * 8, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // Three coils between a clawed plinth and a padded plate. Only the coils change length.
    for (const dx of [-0.29, 0, 0.29]) gear(c, "coil", hz.x + dx * hw, baseTopY + 3, 17, coilH + 6);
    gear(c, "plinth", hz.x, hz.y + 1, hw + 12, 14);
    if (!gear(c, "pad", hz.x, plateTopY + 13, hw + 8, 14)) {
      box(c, hz.x - hw / 2, baseTopY, hw, 12, INK);
      box(c, hz.x - hw / 2, plateTopY, hw, 11, "#c93048");
    }

    // Hand-inked brass directional crest mounted cleanly on the spring pad (no floating vector chevrons).
    const dirAngle = hz.vx && Math.abs(hz.vx) > 20 ? Math.sign(hz.vx) * 0.38 : 0;
    c.translate(hz.x, plateTopY + 3);
    c.rotate(dirAngle);
    stamp(c, springCrestCel());
    c.restore();
    return;
  }

  if (hz.type === "lava") {
    const hw = hz.w ?? 100;
    // Heat climbs well above the surface, so a ledge overhead warns before the jump
    heatHaze(c, hz.x, hz.y, hw, reduce ? 0 : t);
    for (let i = 0; i < hw / 46; i++) {
      const u = (t * 0.3 + i * 0.381) % 1;
      c.globalAlpha = Math.sin(u * Math.PI) * 0.9;
      dot(c, hz.x + ((i * 97) % hw), hz.y - u * 200, 1.6 + (i % 3) * 0.7, "#ffb95c");
    }
    c.globalAlpha = 1;
    c.save();
    c.beginPath();
    // Wave crests settle smoothly behind the raised end curbs, never sheared in mid-air.
    const calm = Math.min(82, hw * 0.28), base = hz.y + hz.h + 10;
    c.moveTo(hz.x - 4, base);
    c.lineTo(hz.x - 4, hz.y - 12);
    c.quadraticCurveTo(hz.x + calm * 0.5, hz.y - 22, hz.x + calm, hz.y - 84);
    c.lineTo(hz.x + hw - calm, hz.y - 84);
    c.quadraticCurveTo(hz.x + hw - calm * 0.5, hz.y - 22, hz.x + hw + 4, hz.y - 12);
    c.lineTo(hz.x + hw + 4, base);
    c.closePath();
    c.clip();
    flow(c, "fire", { left: hz.x - 6, right: hz.x + hw + 6, y: hz.y + 6, bottom: base, t: reduce ? 0 : t, scale: 0.5, shallow: hz.h < 60, strip: 12 });
    c.restore();
    return;
  }

  if (hz.dir) {
    // Turned to face down or sideways: the same thorns, hung from their own rock
    const w = hz.w ?? 60, down = hz.dir === "down";
    const collars = down ? spikeCollarsOn(hz) : [];
    c.save();
    if (collars.length > 0) {
      // Part ceiling spikes cleanly around bolted iron mounting plates so chains never pass through teeth.
      const sorted = [...collars].sort((a, b) => a - b);
      const pad = 17;
      c.beginPath();
      let cur = hz.x - 10;
      for (const cx of sorted) {
        if (cx - pad > cur) c.rect(cur, hz.y - 12, cx - pad - cur, hz.h + 24);
        cur = Math.max(cur, cx + pad);
      }
      if (hz.x + w + 10 > cur) c.rect(cur, hz.y - 12, hz.x + w + 10 - cur, hz.h + 24);
      c.clip();
    }
    c.translate(hz.x + w / 2, hz.y + hz.h / 2);
    c.rotate(down ? Math.PI : hz.dir === "right" ? Math.PI / 2 : -Math.PI / 2);
    const long = down ? w : hz.h, tall = down ? hz.h : w;
    drawHazard(c, { ...hz, dir: undefined, x: -long / 2, y: -tall / 2, w: long, h: tall }, time, reduce, phase, pulse);
    c.restore();
    if (collars.length > 0) {
      const th = BIOME_THEME[roomBiome() ?? "beast"];
      const pal = ironPalette(th.deep, th.stone, th.mid);
      for (const cx of collars) {
        c.save();
        c.translate(cx, hz.y + 2);
        stamp(c, ceilingPlateCel(pal));
        c.restore();
      }
    }
    return;
  }

  if (hz.type === "spikes" || hz.type === "ice-pit") {
    const hw = hz.w ?? 60;
    const isIce = hz.type === "ice-pit";
    if (teeth(c, isIce, hz.x, hz.y, hw, hz.h)) return;
    for (let sx = hz.x; sx < hz.x + hw - 6; sx += 18) {
      const hOff = 2 + Math.abs(Math.sin(sx * 0.19)) * 14;
      const lean = Math.sin(sx * 0.37) * 5;
      c.fillStyle = isIce ? "#215a80" : "#3a0d1c";
      c.beginPath();
      c.moveTo(sx - 2, hz.y + hz.h);
      c.lineTo(sx + 9 - lean, hz.y + hOff + 7);
      c.lineTo(sx + 20, hz.y + hz.h);
      c.closePath();
      c.fill();
      c.fillStyle = isIce ? "#94e8ff" : "#8f223d";
      c.beginPath();
      c.moveTo(sx, hz.y + hz.h);
      c.lineTo(sx + 9 + lean, hz.y + hOff);
      c.lineTo(sx + 18, hz.y + hz.h);
      c.closePath();
      c.fill();
      line(c, sx + 1, hz.y + hz.h, sx + 9 + lean, hz.y + hOff, isIce ? "#e8fdff" : "#f2bba0", 1.4);
    }
    return;
  }

  if (hz.type === "abyss") {
    // No surface at all: light dies on the way down and motes drift up out of it, clamped above any ceiling below.
    const w = hz.w ?? 100;
    const floorBelow = scanSolidY(hz.x + w / 2, hz.y + hz.h + 2, 1, 140);
    const bot = floorBelow !== null ? Math.min(hz.y + hz.h + 60, floorBelow + 4) : hz.y + hz.h + 60;
    const deep = c.createLinearGradient(0, hz.y - 70, 0, Math.max(hz.y, bot));
    deep.addColorStop(0, "#04020a00");
    deep.addColorStop(0.7, "#04020af0");
    deep.addColorStop(1, "#04020a");
    c.fillStyle = deep;
    c.fillRect(hz.x, hz.y - 70, w, Math.max(10, bot - (hz.y - 70)));
    for (let i = 0; i < w / 34; i++) {
      const u = (t * 0.16 + i * 0.37) % 1;
      c.globalAlpha = Math.sin(u * Math.PI) * 0.75;
      dot(c, hz.x + ((i * 61) % w), hz.y + 26 - u * 96, 1.4 + (i % 3) * 0.6, "#c59bff");
    }
    c.globalAlpha = 1;
    return;
  }

  if (hz.type === "ring") {
    // Forged brass Clawline Ring with baked horizontal side-tabs and a plain 12 fps glint.
    const rPlan = ringChainPlans.get(hz);
    const onPost = rPlan?.kind === "ringPost";
    const sw = onPost ? { dx: 0, dy: 0, bodyAngle: 0 } : swayRing(c, hz.x, hz.y, t, reduce);
    const ft12 = reduce ? 0 : Math.floor(t * 12) / 12;
    const gleam = reduce ? 0.65 : Math.pow(0.5 + 0.5 * Math.sin(ft12 * 3.8 + hz.x * 0.017), 3);
    c.save();
    // Pivot gently around the top yoke clasp so the ring never drifts off its bolted chain or floor standard.
    c.translate(hz.x, hz.y - 18);
    c.rotate(onPost ? 0 : sw.bodyAngle * 0.65);
    c.translate(0, 18);

    stamp(c, ringTabsCel());
    if (target(c, "ring", 44)) {
      if (!onPost) {
        // Forged iron yoke clasp joining chain to sprite ring.
        const yoke = path((p) => poly(p, [[-5.5, -24], [5.5, -23.5], [4.8, -15], [-5, -15.2]]));
        paint(c, yoke, "#b8843b", 2, "", INK);
      }
    } else {
      stamp(c, ringBodyCel());
    }

    // Plain 4-point brass glint on the upper-left rim (replaces floating < > chevrons).
    drawPlainGlint(c, -12.2, -12.2, 4.8 + gleam * 5.2);
    c.restore();
    return;
  }

  if (hz.type === "orb") {
    // Matte flat-cel strike-and-bounce pogo gong orb with crisp elastic squash-and-rebound on hit.
    const p = Math.max(0, Math.min(1, pulse / 0.45));
    const ft12 = reduce ? 0 : Math.floor(t * 12) / 12;
    const bob = reduce ? 0 : Math.sin(ft12 * 3.8 + hz.x * 0.025 + hz.y * 0.013) * 2.2;
    const sx = reduce ? 1 : 1 + p * 0.34 * Math.cos(p * Math.PI * 2.5);
    const sy = reduce ? 1 : 1 - p * 0.28 * Math.cos(p * Math.PI * 2.5);

    c.save();
    c.translate(hz.x, hz.y + bob);

    // Crisp cel shockwave ring when struck/pogo'd.
    if (p > 0) {
      const u = 1 - p;
      c.save();
      c.globalAlpha = p * 0.9;
      c.strokeStyle = "#12081c";
      c.lineWidth = 4.5 + p * 3;
      c.beginPath();
      c.arc(0, 0, 22 + u * 30, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = "#ffe8a6";
      c.lineWidth = 2 + p * 2.5;
      c.stroke();
      c.restore();
    }

    // Subtle 12 fps radial cel bounce sparks fanning out from the strike crown (no thin vector arcs).
    const lift = reduce ? 0 : ((ft12 * 2.2 + hz.x * 0.01) % 1) * 4;
    paint(c, path((pt) => {
      lick(pt, -15 - lift * 0.6, -15 - lift * 0.6, -Math.PI * 0.78, 7.5, 1.9, 0, 0.25);
      lick(pt, 0, -22 - lift, -Math.PI * 0.5, 6.5, 1.8, 0, 0.25);
      lick(pt, 15 + lift * 0.6, -15 - lift * 0.6, -Math.PI * 0.22, 7.5, 1.9, 0, 0.25);
    }), "#f2d68a", 1.7, "", "#12081c");

    c.scale(sx, sy);
    stamp(c, pogoOrbCel(p > 0.15));
    c.restore();
    return;
  }

  if (hz.type === "updraft") {
    const hw = hz.w ?? 140;
    const seat = ventSeat(hz);
    c.save();

    if (seat !== null) {
      if (!gear(c, "vent", hz.x, seat + 3, hw * 0.94, 17)) {
        const vw = hw * 0.9;
        const vx = hz.x - vw / 2;
        const ink = "#131724";
        paint(c, path((p) => poly(p, [
          [vx - 3, seat + 3], [vx, seat - 7], [vx + vw, seat - 8], [vx + vw + 3, seat + 3],
        ])), "#2b3345", 1.8, "", ink);
        box(c, vx + 3, seat - 6, vw - 6, 3, "#4c5a73");
        for (let sx = vx + 10; sx < vx + vw - 14; sx += 17) {
          box(c, sx, seat - 3, 9, 4, ink);
        }
      }
    }

    drawAirStream(c, hz, t, reduce, false, seat === null ? hz.y + 90 : seat - 4, seat !== null, topClip);
    c.restore();
    return;
  }

  if (hz.type === "soar") {
    const hw = hz.w ?? 140;
    const seed = Math.floor(hz.x * 0.13 + hz.y * 0.07);
    c.save();
    drawAirStream(c, hz, t, reduce, true, hz.y - 6, true, topClip);
    c.translate(hz.x, hz.y);
    stamp(c, soarBaseCel(hw, seed));
    c.restore();
    return;
  }

  if (hz.type === "boulder") {
    // Telegraphed Falling Abyssal Boulder (phase < 0.42: fractured crack + dust; >= 0.42: plunging boulder + cel tail).
    c.save();
    if (phase < 0.42) {
      const u = phase / 0.42;
      const ft = reduce ? 0 : Math.floor(t * 18) / 18;
      const shake = reduce ? 0 : Math.sin(ft * 62 + hz.x) * (1.5 + u * 3.5);

      // Subtle vertical drop-line warning.
      c.strokeStyle = `rgba(255, 118, 56, ${(0.1 + u * 0.18).toFixed(2)})`;
      c.setLineDash([8, 12]);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(hz.x, hz.y + 8);
      c.lineTo(hz.x, hz.y + hz.h);
      c.stroke();
      c.setLineDash([]);

      // Fractured molten crack across the ceiling rock.
      c.strokeStyle = "#1a0a12";
      c.lineWidth = 5 + u * 1.6;
      c.beginPath();
      c.moveTo(hz.x - 28, hz.y + 2);
      c.lineTo(hz.x - 12, hz.y + 12);
      c.lineTo(hz.x, hz.y + 4);
      c.lineTo(hz.x + 14, hz.y + 15);
      c.lineTo(hz.x + 30, hz.y + 3);
      c.stroke();
      c.strokeStyle = "#ffb858";
      c.lineWidth = 2.4 + u * 1.2;
      c.stroke();
      line(c, hz.x - 12, hz.y + 12, hz.x + 14, hz.y + 15, "#fff2bd", 1.5);

      // The boulder works loose from the ceiling.
      c.save();
      c.beginPath();
      c.rect(hz.x - 50, hz.y, 100, 80);
      c.clip();
      gear(c, "boulder", hz.x + shake, hz.y + 14 + u * 16, 54);
      c.restore();

      // Trembling warning dust & falling embers.
      for (let i = 0; i < 6; i++) {
        const df = reduce ? (i + 0.5) / 6 : ((ft * (2.6 + (i % 2) * 0.9) + i * 0.21) % 1);
        const dx = hz.x + Math.sin(i * 3.7 + hz.x * 0.02) * 24;
        const dy = hz.y + 16 + df * (48 + u * 110);
        dot(c, dx, dy, 1.8 + (i % 2), i % 3 === 0 ? "#ffcf76cc" : "#b89aa899");
      }
      c.restore();
      return;
    }

    // Active plunging volcanic boulder matching `run.ts` (`by = h.y + ((u - 0.42) / 0.58) * h.h`).
    const fallFrac = Math.min(1, (phase - 0.42) / 0.58);
    const by = hz.y + fallFrac * hz.h;
    const tailLen = Math.min(by - hz.y, 125);
    const ft = reduce ? 0 : Math.floor(t * 18) / 18;

    // Flat cel flame licks streaking upward behind the boulder.
    if (tailLen > 12) {
      const wag = Math.sin(ft * 22 + hz.x) * 8;
      paint(c, path((p) => {
        lick(p, hz.x, by - 4, -Math.PI / 2, tailLen, 20, wag, 0.22);
        lick(p, hz.x - 11, by - 8, -Math.PI / 2 - 0.14, tailLen * 0.62, 10, -wag * 0.5, 0.22);
        lick(p, hz.x + 11, by - 8, -Math.PI / 2 + 0.14, tailLen * 0.58, 10, wag * 0.5, 0.22);
      }), "#d94b22", 1.8, "", "#2b0d14");
      c.fillStyle = "#f59d38";
      c.fill(path((p) => lick(p, hz.x, by - 4, -Math.PI / 2, tailLen * 0.68, 12, wag * 0.5, 0.24)));
      c.fillStyle = "#fff0b3";
      c.fill(path((p) => lick(p, hz.x, by - 4, -Math.PI / 2, tailLen * 0.36, 6.5, 0, 0.26)));
      for (let i = 0; i < 5; i++) {
        const ef = (i + 0.5) / 5;
        dot(
          c,
          hz.x + Math.sin(i * 4.1 + ft * 18) * (16 * (1 - ef * 0.45)),
          by - ef * tailLen,
          2.2 + (i % 2) * 1.1,
          i % 2 === 0 ? "#ffe896" : "#e85d28",
        );
      }
    }

    // Jagged obsidian-and-magma boulder silhouette.
    c.translate(hz.x, by);
    if (!reduce) c.rotate(fallFrac * Math.PI * 1.6);
    if (!gear(c, "boulder", 0, 28, 56)) dot(c, 0, 0, 26, "#2b1218");
    c.restore();
    return;
  }

  if (hz.type === "icicle") {
    const shakeX = phase > 0.32 && phase < 0.48 && !reduce ? Math.sin(t * 58) * 3 : 0;
    const yy = hz.y - 340 + Math.max(0, phase - 0.48) * 720;
    c.fillStyle = "#8ae4ff";
    c.beginPath();
    c.moveTo(hz.x - 10 + shakeX, yy - 58);
    c.lineTo(hz.x + 10 + shakeX, yy - 58);
    c.lineTo(hz.x + shakeX, yy);
    c.closePath();
    c.fill();
    line(c, hz.x - 3 + shakeX, yy - 56, hz.x + shakeX, yy, "#f2feff", 2.2);
    return;
  }
}

// ============================================================================
// Alert Wing Interior Architecture (lift, riot, shaft, bulkhead, duo, station)
// Matte flat-cel, low-contrast recessed midground pieces baked once via cel().
// ============================================================================

const ALERT_INK = "#0c050d";

/** Wall-bolted caged iron alarm klaxon (side -1 bolts to left wall, +1 bolts to right wall). */
function wallKlaxonCel(side: -1 | 1, lit: boolean) {
  return cel(`klaxon-${side}-${lit ? 1 : 0}`, [-24, -18, 24, 18], (g) => {
    g.save();
    if (side === 1) g.scale(-1, 1);
    // Heavy bolted wall flange + angled gusset bracket anchored flush at x = 0.
    const flange = path((p) => poly(p, [
      [-2, -14], [5, -13], [5.5, 13.5], [-2, 14.5],
    ]));
    paint(g, flange, "#21101b", 2, "", ALERT_INK);
    const arm = path((p) => poly(p, [
      [3, -4], [13, -6.5], [13.5, 5.5], [3, 9.5],
    ]));
    paint(g, arm, "#190c15", 2, "", ALERT_INK);
    // Beveled iron lamp housing jutting off the bracket.
    const body = path((p) => poly(p, [
      [8, -10.5], [19.5, -8.5], [21.5, 0.5], [19.5, 9.5], [8, 10.5], [6.5, 0],
    ]));
    paint(g, body, "#2c1422", 2.2, "", ALERT_INK);
    g.fillStyle = "#451e30";
    g.fill(path((p) => poly(p, [[8, -9.5], [19, -7.8], [17, -4.5], [8, -4.5]])));
    // Recessed stepped cel crimson lens (no soft halo or neon cone).
    const lens = path((p) => poly(p, [
      [11, -5.5], [18, -4.5], [19, 0.5], [17.8, 5.2], [11, 5.6],
    ]));
    paint(g, lens, lit ? "#b82a3b" : "#4a1522", 1.6, "", ALERT_INK);
    if (lit) {
      g.fillStyle = "#ea5d66";
      g.fill(path((p) => poly(p, [[11.5, -4.8], [16.8, -4], [14.6, 0.4], [11.5, 0.2]])));
    }
    // Iron guard bars over the lens + flange rivets.
    line(g, 11.5, -5.8, 11.5, 5.8, ALERT_INK, 1.8);
    line(g, 15.6, -5.2, 15.6, 5.4, ALERT_INK, 1.6);
    dot(g, 1.6, -9.5, 1.7, "#592b3f");
    dot(g, 1.6, 9.5, 1.7, "#592b3f");
    g.restore();
  });
}

/** Recessed prison cell-block tiers & smashed cell doors (3 hand-cut variants, low contrast). */
function cellBlockBayCel(v: number) {
  return cel(`cell-bay-${v}`, [-130, -90, 130, 90], (g) => {
    const deep = "#11060f", wall = "#1c0b16", mid = "#2b1220", rim = "#401c2d", bar = "#0c050c";
    // Outer recessed concrete-and-iron bay frame.
    const frame = path((p) => poly(p, [
      [-118, -76], [-30, -78], [46, -75], [118, -77],
      [121, 78], [42, 76], [-48, 79], [-120, 77],
    ]));
    paint(g, frame, wall, 2.4, "", ALERT_INK);
    g.save();
    g.clip(frame);
    g.fillStyle = mid;
    g.fillRect(-122, -79, 244, 14);
    g.fillStyle = rim;
    g.fillRect(-118, -76, 170, 3);
    g.fillStyle = deep;
    g.fillRect(-122, 62, 244, 22);
    // Horizontal ashlar / plate joints.
    for (const py of [-48, -12, 26, 58]) line(g, -122, py, 122, py, ALERT_INK, 1.8);
    g.restore();
    g.strokeStyle = ALERT_INK;
    g.lineWidth = 2.4;
    g.stroke(frame);

    const drawCellOpening = (ox: number, oy: number, cw: number, ch: number, smashed: boolean, seed: number) => {
      const hole = path((p) => {
        p.moveTo(ox - cw / 2, oy + ch);
        p.lineTo(ox - cw / 2, oy + 22);
        p.quadraticCurveTo(ox - cw / 2, oy, ox, oy - 4);
        p.quadraticCurveTo(ox + cw / 2, oy, ox + cw / 2, oy + 22);
        p.lineTo(ox + cw / 2, oy + ch);
        p.closePath();
      });
      paint(g, hole, "#09030a", 2.2, "", ALERT_INK);
      // Recessed dim upper-left slit light inside cell.
      g.save();
      g.clip(hole);
      g.fillStyle = "#220d1a";
      g.fill(path((p) => poly(p, [
        [ox - cw * 0.24, oy + 6], [ox + cw * 0.14, oy + 8], [ox + cw * 0.34, oy + ch], [ox - cw * 0.18, oy + ch],
      ])));
      // Vertical bars (some snapped/bent outward if smashed).
      const bars = Math.max(3, Math.floor(cw / 16));
      for (let i = 1; i < bars; i++) {
        const bx = ox - cw / 2 + (i * cw) / bars;
        if (smashed && i === Math.floor(bars / 2)) {
          line(g, bx, oy - 2, bx - 7, oy + ch * 0.38, bar, 3.2);
          line(g, bx + 2, oy + ch, bx + 9, oy + ch * 0.64, bar, 3.2);
          continue;
        }
        const bend = smashed && i === Math.floor(bars / 2) + 1 ? 6 : (hash(seed, i) - 0.5) * 2;
        g.strokeStyle = bar;
        g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(bx, oy - 2);
        g.quadraticCurveTo(bx + bend, oy + ch * 0.5, bx, oy + ch);
        g.stroke();
        line(g, bx - 0.8, oy + 4, bx - 0.8 + bend * 0.4, oy + ch - 4, "#381828", 1);
      }
      // Crossbar transom.
      g.fillStyle = bar;
      g.fillRect(ox - cw / 2, oy + ch * 0.46, cw, 5);
      g.restore();
      g.strokeStyle = ALERT_INK;
      g.lineWidth = 2.2;
      g.stroke(hole);
      // Ajar crooked cell door leaf swung open on smashed doors.
      if (smashed) {
        const leaf = path((p) => poly(p, [
          [ox + cw / 2 - 2, oy + 14], [ox + cw / 2 + 24, oy + 8],
          [ox + cw / 2 + 28, oy + ch - 6], [ox + cw / 2 - 2, oy + ch],
        ]));
        paint(g, leaf, "#1d0c17", 2.2, "", ALERT_INK);
        line(g, ox + cw / 2 + 7, oy + 12, ox + cw / 2 + 10, oy + ch - 4, bar, 2.4);
        line(g, ox + cw / 2 + 17, oy + 10, ox + cw / 2 + 20, oy + ch - 5, bar, 2.4);
      }
    };

    if (v === 0) {
      drawCellOpening(-56, -48, 76, 114, false, 11);
      drawCellOpening(48, -48, 76, 114, true, 23);
    } else if (v === 1) {
      // Three-slit upper observation gallery + heavy bolted lower grate.
      for (const ox of [-72, 0, 72]) drawCellOpening(ox, -54, 48, 56, ox === 0, 31 + ox);
      const grate = path((p) => poly(p, [[-98, 16], [96, 14], [98, 62], [-96, 64]]));
      paint(g, grate, deep, 2.2, "", ALERT_INK);
      for (let gx = -84; gx <= 84; gx += 16) line(g, gx, 16, gx + (gx === 12 ? 7 : 0), 62, "#2e1422", 2.4);
    } else {
      // Large central smashed bulkhead cell gate with flanking slit windows.
      drawCellOpening(-84, -42, 34, 66, false, 41);
      drawCellOpening(84, -42, 34, 66, false, 43);
      drawCellOpening(0, -56, 98, 124, true, 47);
    }
    // Corner bolts.
    for (const [bx, by] of [[-110, -68], [110, -68], [-110, 68], [110, 68]]) dot(g, bx, by, 2.8, rim);
  });
}

/** Broken recessed industrial grate with bent slats and soot smear (2 variants). */
function brokenGrateCel(v: number) {
  return cel(`broken-grate-${v}`, [-76, -54, 76, 54], (g) => {
    const hole = path((p) => poly(p, [
      [-64, -36], [20, -38], [65, -34], [63, 35], [-18, 38], [-66, 34],
    ]));
    paint(g, hole, "#09030a", 2.4, "", ALERT_INK);
    // Flat cel soot smudge creeping up from the broken slats.
    g.fillStyle = "#12060e";
    g.fill(path((p) => poly(p, [[-44, -36], [-22, -52], [8, -46], [36, -50], [48, -35]])));
    // Slats (a couple snapped and bent inward/outward).
    const count = v === 0 ? 7 : 6;
    for (let i = 0; i < count; i++) {
      const sy = -28 + (i * 56) / (count - 1);
      if ((v === 0 && (i === 2 || i === 3)) || (v === 1 && i === 4)) {
        line(g, -62, sy, -14, sy + (i % 2 ? 7 : -6), "#2c1321", 3.6);
        line(g, 18, sy - 4, 62, sy + 2, "#2c1321", 3.6);
      } else {
        line(g, -62, sy, 62, sy + (hash(v, i) - 0.5) * 3, "#25101c", 3.4);
        line(g, -60, sy - 1.2, 58, sy - 1.2, "#3c1a2b", 1.1);
      }
    }
    // Riveted iron flange collar.
    g.strokeStyle = "#331626";
    g.lineWidth = 4.5;
    g.stroke(hole);
    g.strokeStyle = ALERT_INK;
    g.lineWidth = 2.4;
    g.stroke(hole);
  });
}

/** Flat-cel charcoal/soot scorch blast marks (3 variants, zero gradients). */
function scorchMarkCel(v: number) {
  return cel(`scorch-${v}`, [-96, -78, 96, 78], (g) => {
    const rays = v === 0 ? 9 : v === 1 ? 7 : 11;
    const outer: V[] = [];
    const inner: V[] = [];
    for (let i = 0; i < rays * 2; i++) {
      const a = (i / (rays * 2)) * Math.PI * 2 + v * 0.7;
      const tip = i % 2 === 0;
      const r = tip ? 52 + hash(v * 17 + i, 3) * 36 : 20 + hash(v * 13 + i, 7) * 14;
      const stretchY = Math.sin(a) < 0 ? 1.18 : 0.76; // Soot rises upward.
      outer.push([Math.cos(a) * r, Math.sin(a) * r * stretchY]);
      inner.push([Math.cos(a) * r * 0.54, Math.sin(a) * r * 0.54 * stretchY]);
    }
    g.fillStyle = "#140710";
    g.fill(path((p) => poly(p, outer)));
    g.fillStyle = "#0b040a";
    g.fill(path((p) => poly(p, inner)));
  });
}

/** Weathered low-contrast stencilled sector / floor-level plaque. */
function stencilPlateCel(code: string) {
  return cel(`stencil-${code}`, [-68, -28, 68, 28], (g) => {
    const plate = path((p) => poly(p, [
      [-58, -20], [12, -22], [59, -18], [57, 19], [-14, 21], [-59, 18],
    ]));
    paint(g, plate, "#1b0b15", 2.2, "", ALERT_INK);
    g.fillStyle = "#2b1221";
    g.fillRect(-55, -18, 110, 5);
    g.strokeStyle = "#3f1c2e";
    g.lineWidth = 1.4;
    g.stroke(path((p) => poly(p, [[-51, -13], [51, -12], [50, 13], [-52, 12]])));
    // Muted stencilled code (quiet, well lower in contrast than signs or platforms).
    g.font = "900 18px monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#6e3e4d";
    g.fillText(code, 0, 1);
    // Faint stencil cut lines through letters.
    g.fillStyle = "#1b0b15";
    g.fillRect(-46, -1, 92, 1.8);
    for (const [bx, by] of [[-52, -14], [52, -13], [-52, 13], [52, 13]]) dot(g, bx, by, 2.2, "#4a2233");
  });
}

/** Recessed heavy circular bulkhead blast hatch / winch drum for bulkhead & lift (2 variants). */
function blastHatchCel(v: number) {
  return cel(`blast-hatch-${v}`, [-94, -94, 94, 94], (g) => {
    const outer: V[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.14;
      const r = 74 + (hash(v * 11, i) - 0.5) * 4;
      outer.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    paint(g, path((p) => poly(p, outer)), "#190a14", 2.6, "", ALERT_INK);
    dot(g, 0, 0, 56, "#10060d");
    g.strokeStyle = "#2d1422";
    g.lineWidth = 6;
    g.beginPath();
    g.arc(0, 0, 58, 0, Math.PI * 2);
    g.stroke();
    // Locking wheel spokes or industrial cross-ribs.
    for (let i = 0; i < (v === 0 ? 5 : 4); i++) {
      const a = (i / (v === 0 ? 5 : 4)) * Math.PI * 2 + v * 0.4;
      line(g, 0, 0, Math.cos(a) * 46, Math.sin(a) * 46, "#2c1321", 6);
      line(g, 0, 0, Math.cos(a) * 44, Math.sin(a) * 44, "#401c2d", 2);
    }
    dot(g, 0, 0, 16, "#26101d");
    dot(g, 0, 0, 8, ALERT_INK);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      dot(g, Math.cos(a) * 66, Math.sin(a) * 66, 3, "#401c2d");
    }
  });
}

/** Far-off darkened riot barricade / smashed iron gate resting behind floors. */
function riotBarricadeCel(v: number) {
  return cel(`riot-barricade-${v}`, [-120, -108, 120, 12], (g) => {
    const ink = ALERT_INK;
    if (v === 0) {
      // Overturned iron prison shields & twisted bars jammed together.
      const shieldL = path((p) => poly(p, [[-98, 4], [-86, -66], [-24, -58], [-12, 4]]));
      const shieldR = path((p) => poly(p, [[14, 4], [28, -74], [94, -54], [86, 4]]));
      const beam = path((p) => poly(p, [[-110, -24], [108, -44], [110, -30], [-108, -10]]));
      paint(g, shieldL, "#1c0b16", 2.4, "", ink);
      paint(g, shieldR, "#220e1a", 2.4, "", ink);
      paint(g, beam, "#2a1220", 2.4, "", ink);
      line(g, -82, -62, -26, -54, "#3f1c2e", 2.2);
      line(g, 30, -70, 90, -52, "#3f1c2e", 2.2);
      // Bent spears / rebar poking out.
      for (const [x0, y0, x1, y1] of [[-54, -60, -68, -94], [-8, -32, 10, -88], [56, -58, 74, -92]]) {
        line(g, x0, y0, x1, y1, ink, 4.2);
        line(g, x0, y0, x1, y1, "#39192a", 1.8);
      }
    } else {
      // Smashed prison bulkhead gate torn off its hinges.
      const frameL = path((p) => poly(p, [[-102, 4], [-100, -96], [-72, -94], [-74, 4]]));
      const frameR = path((p) => poly(p, [[68, 4], [74, -92], [104, -96], [98, 4]]));
      const gate = path((p) => poly(p, [[-76, -12], [68, -68], [76, -24], [-68, 6]]));
      paint(g, frameL, "#1a0a14", 2.4, "", ink);
      paint(g, frameR, "#1a0a14", 2.4, "", ink);
      paint(g, gate, "#240f1c", 2.4, "", ink);
      for (let i = -3; i <= 3; i++) {
        const u = (i + 3.5) / 7;
        const bx = -64 + u * 126, by = -4 - u * 48;
        line(g, bx, by, bx + 6, by + 34, ink, 3.2);
      }
    }
  });
}

/** Clearly recessed, far-off industrial gantry with railings & truss underside (never looks walkable). */
function drawFarGantry(c: Pen, x1: number, x2: number, y: number, broken: boolean, seed: number) {
  const span = x2 - x1;
  if (span < 160) return;
  c.save();
  c.globalAlpha = 0.72;
  const drawSeg = (ax: number, bx: number, sagA: number, sagB: number) => {
    const w = bx - ax;
    if (w < 36) return;
    // Recessed safety railing posts & top/mid rails (makes it read immediately as a distant walkway).
    const postStep = 44;
    c.strokeStyle = "#2b1220";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(ax, y - 24 + sagA);
    c.lineTo(bx, y - 24 + sagB);
    c.moveTo(ax, y - 12 + sagA);
    c.lineTo(bx, y - 12 + sagB);
    for (let px = ax + 18; px < bx - 10; px += postStep) {
      const u = (px - ax) / w;
      const py = y + sagA + (sagB - sagA) * u;
      c.moveTo(px, py - 24);
      c.lineTo(px, py);
    }
    c.stroke();
    // Dark recessed truss girder body (no bright walkable lip!).
    c.beginPath();
    c.moveTo(ax, y + sagA);
    c.lineTo(bx, y + sagB);
    c.lineTo(bx, y + 18 + sagB);
    c.lineTo(ax, y + 18 + sagA);
    c.closePath();
    c.fillStyle = "#140710";
    c.fill();
    c.strokeStyle = ALERT_INK;
    c.lineWidth = 2;
    c.stroke();
    // Diagonal truss X-braces inside the girder web.
    c.strokeStyle = "#26101c";
    c.lineWidth = 1.8;
    c.beginPath();
    for (let tx = ax + 6; tx < bx - 22; tx += 34) {
      const u0 = (tx - ax) / w, u1 = Math.min(1, (tx + 34 - ax) / w);
      const y0 = y + sagA + (sagB - sagA) * u0;
      const y1 = y + sagA + (sagB - sagA) * u1;
      const nx = Math.min(bx - 4, tx + 34);
      c.moveTo(tx, y0 + 2);
      c.lineTo(nx, y1 + 16);
      c.moveTo(nx, y1 + 2);
      c.lineTo(tx, y0 + 16);
    }
    c.stroke();
    // Wall-mount diagonal gussets at anchored ends.
    if (sagA === 0) {
      c.fillStyle = "#12060e";
      c.beginPath();
      c.moveTo(ax, y + 18);
      c.lineTo(ax + 34, y + 18);
      c.lineTo(ax, y + 48);
      c.closePath();
      c.fill();
    }
    if (sagB === 0) {
      c.fillStyle = "#12060e";
      c.beginPath();
      c.moveTo(bx, y + 18);
      c.lineTo(bx - 34, y + 18);
      c.lineTo(bx, y + 48);
      c.closePath();
      c.fill();
    }
  };

  if (broken && span > 340) {
    const gap = 76 + hash(seed, 9) * 64;
    const mid = x1 + span * (0.4 + hash(seed, 3) * 0.2);
    drawSeg(x1, mid - gap * 0.5, 0, 14 + hash(seed, 4) * 16);
    drawSeg(mid + gap * 0.5, x2, 16 + hash(seed, 5) * 14, 0);
  } else {
    drawSeg(x1, x2, 0, 0);
  }
  c.restore();
}

/** Subtle catenary or snapped hanging cable anchored to real solid rock/steel. */
function drawWallCable(
  c: Pen, x1: number, y1: number, x2: number, y2: number, sag: number, t: number, reduce: boolean, seed: number,
) {
  const ft = reduce ? 0 : Math.floor(t * 12) / 12;
  const sway = reduce ? 0 : Math.sin(ft * 1.8 + seed) * 3.5;
  const mx = (x1 + x2) * 0.5 + sway;
  const my = (y1 + y2) * 0.5 + sag;
  c.save();
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x1, y1);
  c.quadraticCurveTo(mx, my, x2, y2);
  c.strokeStyle = ALERT_INK;
  c.lineWidth = 4.6;
  c.stroke();
  c.strokeStyle = "#311624";
  c.lineWidth = 1.8;
  c.stroke();
  c.restore();
}

function drawSnappedCable(c: Pen, x: number, y: number, len: number, t: number, reduce: boolean, seed: number) {
  const ft = reduce ? 0 : Math.floor(t * 12) / 12;
  const sway = reduce ? 0 : Math.sin(ft * 2.1 + seed) * 5;
  const curl = (hash(seed, 7) > 0.5 ? 1 : -1) * (10 + hash(seed, 8) * 14);
  c.save();
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + sway * 0.6, y + len * 0.58, x + curl + sway, y + len);
  c.strokeStyle = ALERT_INK;
  c.lineWidth = 4.4;
  c.stroke();
  c.strokeStyle = "#331726";
  c.lineWidth = 1.6;
  c.stroke();
  // Bolted anchor collar.
  dot(gOr(c), x, y + 2, 4, ALERT_INK);
  dot(gOr(c), x, y + 2, 2.2, "#472133");
  c.restore();
}
const gOr = (c: Pen) => c;

/** Scan horizontally from wx to find the nearest solid wall tile edge within maxDist. */
function scanSolidX(wx: number, wy: number, dir: -1 | 1, maxDist: number) {
  const row = Math.floor(wy / TILE);
  if (row < 0 || row >= ROWS) return null;
  const c0 = Math.floor(wx / TILE);
  const steps = Math.ceil(maxDist / TILE);
  for (let i = 0; i <= steps; i++) {
    const col = c0 + i * dir;
    if (col < 0 || col >= COLS) return null;
    if (solidGrid(col, row)) return dir > 0 ? col * TILE : (col + 1) * TILE;
  }
  return null;
}

/** True when a wall tile exists strictly beside an open air tile so a klaxon or rail truly bolts to it. */
function hasSolidWall(wx: number, wy: number, side: -1 | 1) {
  const row = Math.floor(wy / TILE);
  const airCol = Math.floor(wx / TILE);
  const wallCol = airCol + side;
  return !solidGrid(airCol, row) && solidGrid(wallCol, row) && solidGrid(wallCol, row - 1);
}

/**
 * Raised cel-inked iron/basalt containment curbs and bottom trough rim drawn AFTER drawRock
 * so solid flanking walls never overwrite them and no lava wave crest is vertically sheared.
 */
export function drawLavaCurbs(c: Pen, hz: Hazard) {
  const hw = hz.w ?? 100;
  const botY = hz.y + hz.h;
  const curbTop = hz.y - 38;
  const curbBot = botY + 14;
  c.save();
  // Uneven hand-cut dark basalt trough rim across the bottom of the lava pool.
  c.beginPath();
  c.moveTo(hz.x - 10, botY + 14);
  for (let px = hz.x - 10; px <= hz.x + hw + 10; px += 28) {
    const dip = (hash(Math.round(px), Math.round(botY)) - 0.5) * 4.5;
    c.lineTo(px, botY - 4 + dip);
  }
  c.lineTo(hz.x + hw + 10, botY + 14);
  c.closePath();
  c.fillStyle = "#18090c";
  c.fill();
  c.strokeStyle = "#090408";
  c.lineWidth = 2.4;
  c.lineJoin = "round";
  c.stroke();
  // Subtle warm molten catch-lip along the inside bottom edge.
  c.strokeStyle = "#6e291b";
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(hz.x + 4, botY - 3);
  c.lineTo(hz.x + hw - 4, botY - 3);
  c.stroke();

  // Heavy forged basalt-and-iron parapet curbs straddling both trough ends above the tallest wave crests.
  for (const side of [-1, 1] as const) {
    const ex = side < 0 ? hz.x : hz.x + hw;
    const pts: V[] = side < 0
      ? [[ex - 14, curbBot], [ex - 16, curbTop + 8], [ex - 10, curbTop], [ex + 6, curbTop + 2], [ex + 10, curbTop + 14], [ex + 8, curbBot]]
      : [[ex - 8, curbBot], [ex - 10, curbTop + 14], [ex - 6, curbTop + 2], [ex + 10, curbTop], [ex + 16, curbTop + 8], [ex + 14, curbBot]];
    const curb = path((p) => poly(p, pts));
    paint(c, curb, "#2c1921", 2.4, "", "#0b050c");
    c.save();
    c.clip(curb);
    c.fillStyle = "#52323d";
    c.fillRect(side < 0 ? ex - 16 : ex - 10, curbTop, 11, curbBot - curbTop);
    c.fillStyle = "#170c12";
    c.fillRect(side < 0 ? ex + 1 : ex + 5, curbTop + 4, 12, curbBot - curbTop);
    c.fillStyle = "#9e6254";
    c.fillRect(side < 0 ? ex - 11 : ex - 6, curbTop, 18, 3.6);
    c.fillStyle = "#eb7e3b";
    c.fillRect(side < 0 ? ex + 5.5 : ex - 8.5, curbTop + 14, 2.8, curbBot - curbTop - 18);
    c.restore();
    c.strokeStyle = "#0b050c";
    c.lineWidth = 2.4;
    c.lineJoin = "round";
    c.stroke(curb);
    const bx = ex + side * 4;
    dot(c, bx, curbTop + 13, 3, "#0b050c");
    dot(c, bx - 0.5, curbTop + 12.5, 1.5, "#9c816b");
    dot(c, bx, botY - 12, 2.8, "#0b050c");
    dot(c, bx - 0.5, botY - 12.5, 1.4, "#856a58");
  }
  c.restore();
}

/**
 * Monumental recessed cel-inked bulkhead dividing frames hiding vertical zone-transition seams
 * (riot/threshold at x = 9080, and shaft/ace hatch cheeks at x = 7200..7920, y = 16400).
 */
export function drawZoneSeamFrames(c: Pen, vx1: number, vx2: number, vy1: number, vy2: number) {
  // 1. Riot -> Abyssal Threshold dividing bulkhead pillar & overhead arch header at x = 9080, y = 1760..2200.
  if (9180 >= vx1 && 8980 <= vx2 && 2240 >= vy1 && 1720 <= vy2) {
    const sx = 9080, y0 = 1754, y1 = 2206;
    c.save();
    // Recessed dark archway jamb straddling the vertical lighting & backdrop seam.
    const pillar = path((p) => poly(p, [
      [sx - 44, y0], [sx + 46, y0], [sx + 48, y1], [sx - 46, y1],
    ]));
    paint(c, pillar, "#150a18", 2.4, "", "#08040b");
    // Left crimson-steel bolted bulkhead cheek (riot side).
    const steel = path((p) => poly(p, [
      [sx - 44, y0], [sx - 4, y0], [sx - 6, y1], [sx - 46, y1],
    ]));
    paint(c, steel, "#22101a", 2.2, "", "#09040c");
    box(c, sx - 42, y0, 7, y1 - y0, "#3b1b2b");
    for (let ry = y0 + 28; ry < y1 - 24; ry += 56) {
      line(c, sx - 44, ry, sx - 6, ry, "#0b050d", 2);
      dot(c, sx - 25, ry + 26, 3.2, "#0b050d");
      dot(c, sx - 25.6, ry + 25.4, 1.8, "#592b3f");
    }
    // Right chipped obsidian-violet quoins (threshold side) overlapping the steel join.
    for (let qy = y0 + 10, idx = 0; qy < y1 - 20; qy += 46, idx++) {
      const reach = idx % 2 === 0 ? 18 : 8;
      const quoin = path((p) => poly(p, [
        [sx - reach, qy], [sx + 44, qy + 2], [sx + 42, qy + 42], [sx - reach + 3, qy + 41],
      ]));
      paint(c, quoin, idx % 2 === 0 ? "#211638" : "#18102b", 2.1, "", "#080510");
      line(c, sx - reach + 3, qy + 3, sx + 38, qy + 4, "#3b2c63", 1.8);
    }
    // Heavy overhead arched lintel beam & floor threshold plinth.
    const lintel = path((p) => poly(p, [
      [sx - 82, y0], [sx + 84, y0], [sx + 68, y0 + 36], [sx - 66, y0 + 36],
    ]));
    paint(c, lintel, "#1e1226", 2.4, "", "#08040b");
    box(c, sx - 76, y0 + 4, 152, 6, "#382442");
    const plinth = path((p) => poly(p, [
      [sx - 58, y1], [sx - 52, y1 - 22], [sx + 54, y1 - 22], [sx + 60, y1],
    ]));
    paint(c, plinth, "#1c1124", 2.2, "", "#08040b");
    c.restore();
  }

  // 2. Shaft -> Ace Cell Chimney Seal hatch bulkhead cheek collars at x = 7200 and x = 7920, y = 16320..16520.
  if (7980 >= vx1 && 7120 <= vx2 && 16560 >= vy1 && 16280 <= vy2) {
    c.save();
    for (const [cx, dir] of [[7200, -1], [7920, 1]] as const) {
      const collar = path((p) => poly(p, [
        [cx - 26, 16336], [cx + 26, 16336], [cx + 28, 16510], [cx - 28, 16510],
      ]));
      paint(c, collar, "#1b1024", 2.4, "", "#080510");
      box(c, cx + (dir < 0 ? -24 : 16), 16338, 8, 168, "#331c36");
      for (let ry = 16364; ry < 16496; ry += 42) {
        line(c, cx - 25, ry, cx + 25, ry, "#080510", 2);
        dot(c, cx, ry + 20, 3, "#080510");
        dot(c, cx - 0.5, ry + 19.5, 1.6, "#5a3d66");
      }
    }
    c.restore();
  }
}

/**
 * Grounded full-height recessed prison bulkhead pier painted from topY to botY so wall details
 * (cell doors, broken grates, stencils, blast hatches, scorch marks) NEVER float in open air.
 */
function drawBulkheadPier(
  c: Pen, cx: number, topY: number, botY: number, pw: number, vx1: number, vx2: number, vy1: number, vy2: number,
) {
  const hw = pw / 2;
  if (cx + hw + 16 < vx1 || cx - hw - 16 > vx2) return;
  const y0 = Math.max(topY, vy1 - 40);
  const y1 = Math.min(botY, vy2 + 40);
  if (y1 <= y0) return;

  c.save();
  // Deep recessed pier silhouette (well darker & lower contrast than playable steel).
  box(c, cx - hw, y0, pw, y1 - y0, "#130710");
  // Subtle recessed inner bay face & flanking bolted vertical edge flanges.
  box(c, cx - hw + 14, y0, pw - 28, y1 - y0, "#180914");
  box(c, cx - hw, y0, 14, y1 - y0, "#1b0b16");
  box(c, cx - hw, y0, 4, y1 - y0, "#2f1524");
  box(c, cx + hw - 14, y0, 14, y1 - y0, "#10050d");
  line(c, cx - hw, y0, cx - hw, y1, ALERT_INK, 2.4);
  line(c, cx + hw, y0, cx + hw, y1, ALERT_INK, 2.4);
  line(c, cx - hw + 14, y0, cx - hw + 14, y1, ALERT_INK, 1.6);
  line(c, cx + hw - 14, y0, cx + hw - 14, y1, ALERT_INK, 1.6);

  // Horizontal riveted iron cross-straps every 180px along the pier.
  const sy0 = Math.max(topY + 40, Math.floor(y0 / 180) * 180);
  for (let sy = sy0; sy < y1; sy += 180) {
    box(c, cx - hw - 2, sy, pw + 4, 8, "#1e0c18");
    line(c, cx - hw - 2, sy, cx + hw + 2, sy, "#331726", 1.4);
    line(c, cx - hw - 2, sy + 8, cx + hw + 2, sy + 8, ALERT_INK, 1.8);
    dot(c, cx - hw + 7, sy + 4, 2, "#451e30");
    dot(c, cx + hw - 7, sy + 4, 2, "#451e30");
  }
  c.restore();
}

/**
 * Distinct, non-repeating recessed prison interior architecture for the Alert Wing rooms
 * (lift, riot, shaft, bulkhead, duo, station, overlook, landing).
 * Every wall detail sits inside a full-height grounded bulkhead pier or on a real solid wall/floor.
 */
export function drawAlertRoom(
  c: Pen, z: Zone, vx1: number, vx2: number, vy1: number, vy2: number, t: number, reduce: boolean,
) {
  const id = z.id;
  const ft12 = reduce ? 0 : Math.floor(t * 12) / 12;

  // Clip strictly to the zone's own volume (riot's left pier extends cleanly down into station's floor).
  c.save();
  c.beginPath();
  c.rect(z.x, z.y, z.w, z.h);
  c.clip();

  // 1. Lift vertical bolted elevator hoist guide tracks along BOTH real solid walls.
  if (id === "lift") {
    const y0 = Math.max(z.y, Math.floor(vy1 / TILE) * TILE);
    const y1 = Math.min(z.y + z.h, Math.ceil(vy2 / TILE) * TILE);
    for (const [edgeX, side] of [[z.x, -1], [z.x + z.w, 1]] as const) {
      if (edgeX + 40 < vx1 || edgeX - 40 > vx2) continue;
      for (let py = y0; py < y1; py += TILE) {
        const airX = edgeX - side * 12;
        if (!hasSolidWall(airX, py + 20, side)) continue;
        const rx = side < 0 ? edgeX : edgeX - 18;
        box(c, rx, py, 18, TILE, "#140710");
        box(c, side < 0 ? rx + 12 : rx + 2, py, 4, TILE, "#2d1422");
        for (let ty = py + 6; ty < py + TILE; ty += 16) {
          box(c, side < 0 ? rx + 16 : rx - 4, ty, 4, 8, "#240f1b");
        }
        if ((Math.floor(py / TILE) & 3) === 0) {
          box(c, rx - 1, py + 14, 20, 6, ALERT_INK);
          dot(c, rx + 9, py + 17, 2.2, "#4f2436");
        }
      }
    }
  }

  // 2. Full-height grounded recessed bulkhead piers (anchored top-to-bottom; 60%+ stays open crimson vista).
  const pierW = 248;
  const piers: { x: number; topY: number; botY: number }[] = [];
  if (id === "lift") {
    // One monumental central recessed shaft spine behind the elevator track.
    piers.push({ x: z.x + z.w * 0.5, topY: z.y, botY: z.y + z.h });
  } else if (id === "riot") {
    // Three spaced cell-block tower piers all anchored cleanly top-to-bottom (including down to station floor at 5000).
    piers.push(
      { x: 7580, topY: z.y, botY: z.y + z.h },
      { x: 8300, topY: z.y, botY: z.y + z.h },
      { x: 8860, topY: z.y, botY: z.y + z.h },
    );
  } else if (id === "shaft") {
    // Three spaced lockdown tower piers placed clear of the ace chimney hatch (7200..7920) so none end in mid-air.
    piers.push(
      { x: 8100, topY: z.y, botY: z.y + z.h },
      { x: 8760, topY: z.y, botY: z.y + z.h },
      { x: 9380, topY: z.y, botY: z.y + z.h },
    );
  } else if (id === "bulkhead") {
    // Four spaced blast-bulkhead piers spanning floor-to-ceiling behind the ascent gauntlet.
    for (const px of [7560, 8220, 8920, 9620]) piers.push({ x: px, topY: z.y, botY: z.y + z.h });
  } else if (id === "duo") {
    piers.push({ x: z.x + z.w * 0.28, topY: z.y, botY: z.y + z.h }, { x: z.x + z.w * 0.74, topY: z.y, botY: z.y + z.h });
  } else if (id === "station") {
    // Anchor strictly beneath the solid left ceiling of station (x < 7160); x >= 7200 is served by riot's full-height pier.
    piers.push({ x: 7020, topY: z.y, botY: z.y + z.h });
  } else if (id === "landing") {
    piers.push({ x: z.x + z.w * 0.5, topY: z.y, botY: z.y + z.h });
  }

  for (const p of piers) drawBulkheadPier(c, p.x, p.topY, p.botY, pierW, vx1, vx2, vy1, vy2);

  // 3. Far-off recessed railed gantries bridging ONLY between verified solid walls or neighboring piers!
  const tierH = id === "bulkhead" ? 360 : 420;
  const maxTierY = id === "shaft" ? Math.min(z.y + z.h - 140, 16180) : z.y + z.h - 80;
  const t0 = Math.max(0, Math.floor((vy1 - z.y) / tierH) - 1);
  const t1 = Math.ceil((Math.min(vy2, maxTierY) - z.y) / tierH) + 1;

  for (let tier = t0; tier <= t1; tier++) {
    const ty = z.y + 190 + tier * tierH;
    if (ty < z.y + 90 || ty > maxTierY) continue;

    // Far-off railed gantry spanning cleanly across lift walls or between two riot/shaft piers.
    if ((id === "lift" || id === "riot" || id === "shaft") && tier % 2 === 0) {
      const gy = ty + 84;
      if (!(id === "riot" && gy > 4360) && gy > z.y + 120 && gy < maxTierY - 60) {
        if (id === "lift") {
          const leftWall = scanSolidX(z.x + z.w * 0.5, gy, -1, z.w);
          const rightWall = scanSolidX(z.x + z.w * 0.5, gy, 1, z.w);
          if (leftWall !== null && rightWall !== null && leftWall >= z.x - 20 && rightWall <= z.x + z.w + 20) {
            drawFarGantry(c, leftWall, rightWall, gy, false, tier * 17 + z.x);
            if (hash(tier, 43) < 0.65) {
              drawWallCable(c, leftWall + 14, gy + 18, leftWall + 210, gy + 18, 42 + hash(tier, 44) * 24, t, reduce, tier);
            }
          }
        } else {
          // Bridge between two adjacent piers that both cover this height.
          for (let i = 0; i < piers.length - 1; i++) {
            const pA = piers[i], pB = piers[i + 1];
            if (gy > pA.botY - 60 || gy > pB.botY - 60) continue;
            if (hash(tier * 13 + i, z.x) > 0.62) continue;
            const gx1 = pA.x + pierW / 2 - 4;
            const gx2 = pB.x - pierW / 2 + 4;
            if (gx2 < vx1 || gx1 > vx2) continue;
            drawFarGantry(c, gx1, gx2, gy, id === "riot" && hash(tier + i, 41) < 0.72, tier * 19 + i);
            if (hash(tier + i, 47) < 0.55) {
              drawWallCable(c, gx1 + 12, gy + 18, gx1 + Math.min(220, (gx2 - gx1) * 0.45), gy + 18, 36 + hash(tier, 49) * 24, t, reduce, tier + i);
            }
          }
        }
      }
    }

    // 4. Wall details embedded STRICTLY inside each grounded bulkhead pier (zero floating panels!).
    for (let k = 0; k < piers.length; k++) {
      const p = piers[k];
      if (ty < p.topY + 95 || ty > p.botY - 95) continue;
      if (p.x + pierW < vx1 || p.x - pierW > vx2) continue;
      const seed = tier * 37 + k * 19 + z.x;
      const pick = (Math.floor(hash(seed, 5) * 6) + k * 2) % 6;

      // Flat-cel scorch smear baked onto the pier face.
      if (hash(seed, 11) < (id === "riot" || id === "bulkhead" ? 0.64 : 0.38)) {
        c.save();
        c.globalAlpha = 0.7;
        c.translate(p.x + (hash(seed, 12) - 0.5) * 70, ty + (hash(seed, 13) - 0.5) * 50);
        stamp(c, scorchMarkCel((tier + k) % 3));
        c.restore();
      }

      // Main recessed architectural bay fitted cleanly inside the 248px pier width.
      c.save();
      c.globalAlpha = 0.88;
      if (pick <= 2) {
        c.translate(p.x, ty + 14);
        c.scale(0.84, 0.84);
        stamp(c, cellBlockBayCel((tier + k + pick) % 3));
      } else if (pick === 3 || (id === "bulkhead" && (k + tier) % 2 === 0)) {
        c.translate(p.x, ty + 14);
        c.scale(0.92, 0.92);
        stamp(c, blastHatchCel((tier + k) % 2));
      } else {
        c.translate(p.x - 12, ty - 10);
        stamp(c, brokenGrateCel((tier + k) % 2));
        c.translate(22, 68);
        c.scale(0.82, 0.82);
        stamp(c, brokenGrateCel((tier + k + 1) % 2));
      }
      c.restore();

      // Unique low-contrast stencilled sector/floor number bolted cleanly above the bay INSIDE the pier!
      if (hash(seed, 17) < 0.78) {
        const colTag = "ABCD"[k % 4];
        const code =
          id === "lift" ? `L-${Math.max(1, 9 - tier)}`
          : id === "riot" ? `${tier % 2 === 0 ? "SEC" : "BLK"}-${(tier % 6) + 1}${colTag}`
          : id === "shaft" ? `S-${String(Math.max(1, 16 - tier)).padStart(2, "0")}${colTag}`
          : id === "bulkhead" ? `BH-${k + 1}${tier % 2 ? "B" : "A"}`
          : id === "duo" ? `DUO-${k + 1}`
          : `STA-${k + 1}`;
        c.save();
        c.globalAlpha = 0.86;
        c.translate(p.x, ty - 86);
        stamp(c, stencilPlateCel(code));
        c.restore();
      }

      // Overturned riot barricade / smashed gate seated cleanly on a real floor below.
      if ((id === "riot" || id === "duo" || id === "station") && hash(seed, 23) < 0.54) {
        const bx = p.x + (hash(seed, 24) - 0.5) * 180;
        const floorY = scanSolidY(bx, ty + 20, 1, 280);
        if (floorY !== null && floorY <= z.y + z.h + 4 && !solidGrid(Math.floor(bx / TILE), Math.floor((floorY - 24) / TILE))) {
          c.save();
          c.globalAlpha = 0.78;
          c.translate(bx, floorY);
          stamp(c, riotBarricadeCel((tier + k) % 2));
          c.restore();
        }
      }

      // Snapped dangling cable anchored ONLY to a verified solid ceiling above.
      if (hash(seed, 29) < 0.58) {
        const cabX = p.x + (hash(seed, 30) - 0.5) * 180;
        const ceilY = scanSolidY(cabX, ty - 40, -1, 280);
        if (ceilY !== null && ceilY >= z.y - 20 && ceilY < ty + 80) {
          drawSnappedCable(c, cabX, ceilY, 72 + hash(seed, 31) * 96, t, reduce, seed);
        }
      }
    }

    // 5. Wall-bolted caged klaxon beacons — strictly verified against solid walls (zero floating boxes!).
    const ky = ty - 34;
    if (ky > z.y + 80 && ky < maxTierY - 80 && tier % 2 === 0) {
      const lit = reduce ? true : Math.sin(ft12 * 4.2 + tier * 1.7) > 0.15;
      if (!(id === "riot" && ky > 4360) && z.x + 30 >= vx1 && z.x - 30 <= vx2 && hasSolidWall(z.x + 12, ky, -1)) {
        c.save();
        c.translate(z.x, ky);
        stamp(c, wallKlaxonCel(-1, lit));
        c.restore();
      }
      if (z.x + z.w + 30 >= vx1 && z.x + z.w - 30 <= vx2 && hasSolidWall(z.x + z.w - 12, ky, 1)) {
        c.save();
        c.translate(z.x + z.w, ky);
        stamp(c, wallKlaxonCel(1, !lit || reduce));
        c.restore();
      }
    }
  }

  c.restore();
}

const FG_ZONES = new Set(["alpha", "clash", "cauldron", "duo", "riot", "lift", "shaft", "pit", "lock"]);

function fgRibCel(kind: "iron" | "stone", inkCol: string) {
  return cel(`fg-rib-${kind}-${inkCol}`, [-84, -8, 84, 72], (g) => {
    const pts: V[] = kind === "iron"
      ? [[-76, -4], [76, -4], [62, 18], [32, 34], [18, 62], [-18, 62], [-34, 34], [-64, 18]]
      : [[-74, -4], [74, -4], [58, 22], [28, 42], [12, 64], [-14, 62], [-30, 40], [-60, 20]];
    g.fillStyle = inkCol;
    g.fill(path((p) => poly(p, pts)));
    if (kind === "iron") {
      // Subtle cutout truss holes in the dark foreground arch rib.
      g.globalCompositeOperation = "destination-out";
      for (const hx of [-28, 0, 28]) {
        g.beginPath();
        g.arc(hx, 16, 6.5, 0, Math.PI * 2);
        g.fill();
      }
      g.globalCompositeOperation = "source-over";
    }
  });
}

function fgSpurCel(inkCol: string) {
  return cel(`fg-spur-${inkCol}`, [-66, -46, 66, 8], (g) => {
    const pts: V[] = [[-60, 4], [-42, -20], [-14, -36], [12, -32], [38, -18], [58, 4]];
    g.fillStyle = inkCol;
    g.fill(path((p) => poly(p, pts)));
  });
}

/**
 * Subtle Hollow Knight / Silksong foreground edge-framing silhouettes (Z < 0, 1.16x parallax)
 * strictly hugging the top/bottom margins of wide chambers so depth reads immediately without blocking play.
 */
export function drawForegroundFrame(c: Pen, z: Zone, camX: number, camY: number, w: number, h: number) {
  if (z.openSky || !FG_ZONES.has(z.id)) return;
  const th = BIOME_THEME[z.biome];
  const iron = th.industrial || z.biome === "alert";
  const inkCol = tone(th.deep, -0.45);
  const stride = 760;
  const px = camX * 1.16;
  const i0 = Math.floor((px - 120) / stride);
  const i1 = Math.ceil((px + w + 120) / stride);
  const rib = fgRibCel(iron ? "iron" : "stone", inkCol);
  const spur = fgSpurCel(inkCol);

  c.save();
  c.globalAlpha = 0.88;
  for (let i = i0; i <= i1; i++) {
    const sx = i * stride - px + hash(i, 7) * 180;
    if (sx < -100 || sx > w + 100) continue;
    // Upper ceiling-margin foreground rib (top 54px only).
    c.save();
    c.translate(sx, -2 + ((camY * 0.08) % 6));
    stamp(c, rib);
    c.restore();
    // Alternating subtle lower-edge foreground girder/rock spur hugging bottom 34px.
    if (i % 2 === 0) {
      c.save();
      c.translate(sx + 290, h + 2);
      stamp(c, spur);
      c.restore();
    }
  }
  c.restore();
}
