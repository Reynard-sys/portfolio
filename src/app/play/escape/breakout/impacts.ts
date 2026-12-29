import type { Pen } from "../cel";
import { bodies, type Foe } from "./foes";
import { hash } from "./rock";
import { clamp, SPARK, type Particle, type Run } from "./run";
import {
  cel,
  crescent,
  crystal,
  drawEndings,
  fire,
  fires,
  paint,
  path,
  poly,
  puff,
  rnd,
  smooth,
  stamp,
  TAU,
  tone,
  unit,
  type V,
} from "./shotArt";
import type { Surface } from "./footing";
import { crests } from "./world";

const WON = "#bffcff";
const HIT_FRAMES = 5;
const PART_FRAMES = 4;
const FOOT_FRAMES = 5;
const RING_FRAMES = 6;
const FOOT_LIFE = 0.32;
const DASH_LIFE = 0.26;
const NON_MOVE = new Set(["idle", "walk", "notice", "turn", "intro", "stun", "stagger", "rise", "down", "dying"]);

function parseHex(hex: string): [number, number, number] {
  const s = hex.startsWith("#") ? hex.slice(1) : hex;
  const full = s.length === 3 ? s[0] + s[0] + s[1] + s[1] + s[2] + s[2] : s.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [210, 198, 178];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex(r: number, g: number, b: number) {
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return "#" + ch(r) + ch(g) + ch(b);
}
/** Tinted dark ink derived from the effect colour, never pure black. */
function inkOf(hex: string) {
  const [r, g, b] = parseHex(hex);
  const ir = 22 + r * 0.14;
  const ig = 14 + g * 0.12;
  const ib = 34 + b * 0.14;
  return toHex(ir, ig, ib);
}
/** Ensures even very pale spark colours read cleanly on the shadow flank against white. */
function shadowTint(hex: string) {
  const [r, g, b] = parseHex(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (lum > 0.84) {
    if (b >= r && b > 220) return "#66cde8";
    return "#eab960";
  }
  return hex.length > 7 ? hex.slice(0, 7) : hex;
}

/** Tapered hand-cut sliver along +x from tail to tip, slightly bent in y. */
function sliverPath(p: Path2D, x: number, y: number, ang: number, len: number, halfW: number, bend = 0, belly = 0.28) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const pt = (along: number, side: number): V => [x + c * along - s * side, y + s * along + c * side];
  const tip = len * (1 - belly);
  const tail = -len * belly;
  const pts: V[] = [
    pt(tip, 0),
    pt(tip * 0.42, -halfW * 0.72 + bend * 0.3),
    pt(0, -halfW + bend * 0.15),
    pt(tail * 0.55, -halfW * 0.58 - bend * 0.25),
    pt(tail, -bend * 0.5),
    pt(tail * 0.55, halfW * 0.52 - bend * 0.2),
    pt(0, halfW * 0.92 + bend * 0.15),
    pt(tip * 0.42, halfW * 0.68 + bend * 0.3),
  ];
  poly(p, pts);
}
/** Paints a sliver with white lit top (-y), coloured shadow underside (+y), and one tinted ink line. */
function paintLitSliver(
  g: Pen, x: number, y: number, ang: number, len: number, halfW: number,
  shade: string, edge: string, line = 1.25, bend = 0, lit = "#fffdf7",
) {
  const full = path((p) => sliverPath(p, x, y, ang, len, halfW, bend));
  paint(g, full, lit, line, "", edge);
  g.save();
  g.clip(full);
  const c = Math.cos(ang), s = Math.sin(ang);
  const pt = (along: number, side: number): V => [x + c * along - s * side, y + s * along + c * side];
  const band = path((p) => poly(p, [
    pt(-len * 0.6, 0.05 * halfW),
    pt(len * 0.9, 0.15 * halfW),
    pt(len * 0.9, halfW * 2.4),
    pt(-len * 0.6, halfW * 2.4),
  ]));
  g.fillStyle = shade;
  g.fill(band);
  g.restore();
}

/** Asymmetric 3-lobe (or 2-lobe / crumb) lumpy puff in 2 flat values + tinted ink. */
function paintLumpyPuff(
  g: Pen, lobes: readonly (readonly [number, number, number])[],
  lit: string, shade: string, edge: string, line = 1.4,
) {
  const outer = path((p) => lobes.forEach(([lx, ly, lr]) => puff(p, lx, ly, lr)));
  paint(g, outer, lit, line, "", edge);
  g.save();
  g.clip(outer);
  g.fillStyle = shade;
  const shadow = path((p) => {
    for (const [lx, ly, lr] of lobes) {
      if (lr < 1.2) continue;
      // Hard-edged crescent on the lower-right side, matching upper-left light.
      puff(p, lx + lr * 0.42, ly + lr * 0.44, lr * 0.96);
    }
  });
  g.fill(shadow);
  // Carve upper-left lit core back over shadow seams so lobes merge as one matte volume.
  g.fillStyle = lit;
  g.fill(path((p) => {
    for (const [lx, ly, lr] of lobes) {
      if (lr < 1.4) continue;
      puff(p, lx - lr * 0.24, ly - lr * 0.28, lr * 0.78);
    }
  }));
  g.restore();
}

// ---------------------------------------------------------------- readability guard
const isWinding = (e: Foe) => e.hp > 0 && e.beat === "wind" && e.span > 0 && !NON_MOVE.has(e.act);

/** True if drawing at (px, py) in front of actors would obscure the hero or an enemy's wind-up. */
function blocksRead(g: Run, px: number, py: number, hx: number, hy: number, pad = 12) {
  if (Math.abs(px - hx) < 24 + pad && py > hy - 68 - pad && py < hy + 6 + pad) return true;
  for (const e of g.enemies) {
    if (!isWinding(e)) continue;
    const { w, h } = bodies[e.kind];
    if (Math.abs(px - e.x) < w * 0.62 + pad && py > e.y - h - pad && py < e.y + 8) return true;
  }
  return false;
}

// ---------------------------------------------------------------- (1) hit spark (g.sparks)
type SparkMark = { at: number; maxLife: number; art: boolean; v: number };
const sparkMarks = new WeakMap<object, SparkMark>();
let sparkSeq = 0;

function wedgePoints(v: number, scale = 1, ox = 0, oy = 0): V[] {
  const s = v ? -1 : 1;
  // Three unequal points along +x with a pinched crescent heel: large main spear, medium upper wing, small lower barb.
  const raw: V[] = [
    [-14, 1.5 * s],
    [-4, -4.5],
    [-8, -11.5 + v * 1.5],
    [6, -9.5],
    [29, -22 + v * 2.5],
    [15, -6.0],
    [54, -1.5 + v * 2.5],
    [17, 5.2],
    [22, 16.5 - v * 2.0],
    [4, 8.2],
    [-6, 9.5 - v * 1.2],
    [-3, 3.8],
  ];
  return raw.map(([rx, ry]) => [rx * scale + ox, ry * scale + oy] as const);
}

function hitCel(color: string, f: number, v: number) {
  return cel(`imp-hit-${color}-${v}-${f}`, [-26, -34, 82, 34], (g) => {
    const shade = shadowTint(color), edge = inkOf(color);
    const shadowCut = path((p) => poly(p, [
      [-20, 6],
      [6, 3.5],
      [26, 2],
      [58, 0.5],
      [60, 30],
      [-20, 30],
    ]));
    if (f === 0) {
      const outer = path((p) => poly(p, wedgePoints(v, 1)));
      paint(g, outer, "#fffdf7", 1.5, "", edge);
      g.save();
      g.clip(outer);
      g.fillStyle = shade;
      g.fill(shadowCut);
      g.restore();
    } else if (f === 1) {
      // Exact same wedge silhouette hollowed out.
      const outPts = wedgePoints(v, 1.08, 2, 0);
      const inPts = wedgePoints(v, 0.56, 5.5, -0.5);
      const shell = new Path2D();
      poly(shell, outPts);
      poly(shell, [...inPts].reverse());
      g.lineJoin = "round";
      g.strokeStyle = edge;
      g.lineWidth = 2.6;
      g.stroke(shell);
      g.fillStyle = "#fffdf7";
      g.fill(shell, "evenodd");
      g.save();
      g.clip(shell, "evenodd");
      g.fillStyle = shade;
      g.fill(shadowCut);
      g.restore();
    } else {
      // Frames 2-4: breaks into 3-4 tapering slivers flying along the blow angle.
      const step = f - 2; // 0, 1, 2
      const fly = [0, 11, 21][step];
      const sl = [1, 0.68, 0.4][step];
      const sw = [1, 0.66, 0.38][step];
      // Lead large sliver along the blow.
      paintLitSliver(g, 35 + fly, -1 + v * 1.5, -0.04 + v * 0.06, 22 * sl, 3.3 * sw, shade, edge, 1.25, -0.8);
      // Medium upper wing sliver.
      paintLitSliver(g, 24 + fly * 0.85, -13 - fly * 0.34, -0.38 - v * 0.05, 15 * sl, 2.4 * sw, shade, edge, 1.15, -1.1);
      // Small lower barb sliver.
      paintLitSliver(g, 19 + fly * 0.72, 11 + fly * 0.38, 0.48 + v * 0.05, 11.5 * sl, 2.0 * sw, shade, edge, 1.1, 0.9);
      // Fourth small trailing splinter on frames 2-3, gone on frame 4.
      if (step < 2) {
        paintLitSliver(g, 12 + fly * 0.55, 2.5 - v * 4, -0.14 + v * 0.25, 9 * sl, 1.5 * sw, shade, edge, 1.0);
      }
    }
  });
}

function paintHitSpark(c: Pen, g: Run, s: Run["sparks"][number], reduce: boolean) {
  const art = (g.strong && g.time - g.lastStrike < 0.6) || g.flurry > 0 || g.time - g.lastCast < 1.4;
  let mark = sparkMarks.get(s);
  if (!mark) {
    sparkMarks.set(s, (mark = { at: g.clock, maxLife: Math.max(SPARK, s.life), art: art && s.color !== WON, v: ++sparkSeq & 1 }));
  }
  const fClock = Math.floor((g.clock - mark.at) * (mark.art ? 32 : 24));
  const fLife = Math.floor((1 - s.life / mark.maxLife) * HIT_FRAMES);
  const f = Math.max(fClock, fLife, 0);
  if (f >= HIT_FRAMES) return;
  const color = mark.art ? tone(crests[g.crest].color, 0.35) : s.color;
  const scale = clamp(s.size, 0.7, 1.45) * (mark.art ? 0.54 : 0.92) * (reduce ? 0.72 : 1);
  c.save();
  c.translate(s.x, s.y);
  c.rotate(s.angle);
  // Keep upper-left light consistent by flipping Y on leftward blows.
  if (Math.cos(s.angle) < 0) c.scale(1, -1);
  c.scale(scale, scale);
  stamp(c, hitCel(color, f, mark.v));
  c.restore();
}

/** Frost and ember counters on foes, preserved from combat readability. */
function drawStatusMarks(c: Pen, g: Run) {
  for (const e of g.enemies) {
    if (e.hp <= 0 || (!e.chill && !e.embers) || Math.abs(e.x - g.x) > 1100) continue;
    const { w, h } = bodies[e.kind], i = Math.floor(g.time * 12) % 4;
    c.save();
    c.translate(e.x, e.y);
    for (let k = 0; k < Math.min(2, Math.max(e.chill, e.embers)); k++) {
      c.save();
      c.translate((k ? -1 : 1) * w * 0.6, k ? -h * 0.45 : -h * 0.78);
      if (e.chill) {
        stamp(c, cel(`frost-${k}`, [-20, -24, 20, 12], (p) => {
          for (const q of [-1, 0, 1]) crystal(p, q * 6, 4, -Math.PI / 2 + q * 0.6, 17 - Math.abs(q) * 5, 3.6, 1.3);
        }));
      } else {
        stamp(c, cel(`ember-${i}`, [-16, -34, 16, 8], (p) =>
          fire(p, [[0, 3, -Math.PI / 2, 27 + (i % 2) * 4, 7.5, (i - 1.5) * 4], [-5, 2, -Math.PI / 2 - 0.4, 14, 4, 3], [5, 2, -Math.PI / 2 + 0.4, 15, 4, -3]], fires.red, 1.3),
        ));
      }
      c.restore();
    }
    c.restore();
  }
}

// ---------------------------------------------------------------- (2) particles (g.particles)
const partSeeds = new WeakMap<Particle, number>();
let partSeq = 0;
function seedOf(pt: Particle) {
  let s = partSeeds.get(pt);
  if (s === undefined) partSeeds.set(pt, (s = ++partSeq));
  return s;
}

const DUST_SHAPES: readonly (readonly (readonly [number, number, number])[])[] = [
  [[-2.2, -1.8, 6.6], [4.4, 2.0, 4.9], [3.6, -4.2, 3.3]],
  [[-3.0, 0.8, 6.2], [3.5, -2.5, 5.1], [4.8, 3.4, 3.1]],
  [[0.4, -2.6, 6.4], [-4.4, 2.2, 4.6], [4.6, 1.8, 3.6]],
];

function dustCel(color: string, v: number, f: number) {
  return cel(`imp-dust-${color}-${v}-${f}`, [-15, -15, 15, 15], (g) => {
    const lit = tone(color, 0.18), shade = tone(color, -0.34), edge = inkOf(color);
    const base = DUST_SHAPES[v % 3];
    if (f === 0) {
      paintLumpyPuff(g, base, lit, shade, edge, 1.4);
    } else if (f === 1) {
      const k = 0.78;
      paintLumpyPuff(g, base.map(([x, y, r], i) => [x * k + (i === 1 ? 0.8 : -0.4), y * k - 0.4, r * k] as const), lit, shade, edge, 1.3);
    } else if (f === 2) {
      const k = 0.54;
      paintLumpyPuff(g, [
        [base[0][0] * k, base[0][1] * k, base[0][2] * k],
        [base[1][0] * k * 0.9, base[1][1] * k * 0.9, base[1][2] * k * 0.92],
      ], lit, shade, edge, 1.2);
    } else {
      const [x, y, r] = base[0];
      paintLumpyPuff(g, [[x * 0.25, y * 0.25, r * 0.36]], lit, shade, edge, 1.1);
    }
  });
}

function sparkPartCel(color: string, v: number, f: number) {
  return cel(`imp-pspark-${color}-${v}-${f}`, [-14, -8, 18, 8], (g) => {
    const scale = [1.08, 0.86, 1.0][v];
    const len = [18, 13, 8.5, 4.8][f] * scale;
    const hw = [2.8, 2.1, 1.4, 0.85][f] * (0.9 + (v % 2) * 0.16);
    const bend = (v - 1) * [1.7, 1.2, 0.65, 0.25][f];
    paintLitSliver(g, 0, 0, 0, len, hw, shadowTint(color), inkOf(color), 1.15, bend);
  });
}

function emberCel(color: string, v: number, f: number) {
  return cel(`imp-ember-${color}-${v}-${f}`, [-12, -10, 14, 10], (g) => {
    const [r, gr, b] = parseHex(color);
    const cool = b > r + 20;
    const hot = cool ? "#f6e6ff" : "#fff5cc";
    const edge = inkOf(color);
    const flip = v % 2 ? 1 : -1;
    if (f < 2) {
      const s = f === 0 ? 1 : 0.76;
      const sway = (f === 0 ? 1.4 : -1.2) * flip;
      const pts: V[] = [
        [8 * s, 0],
        [3 * s, -3.6 * s + sway * 0.3],
        [-2.5 * s, -2.6 * s + sway * 0.5],
        [-8.5 * s, sway],
        [-2 * s, 3.0 * s + sway * 0.3],
        [3.5 * s, 3.4 * s],
      ];
      const outer = path((p) => smooth(p, pts));
      paint(g, outer, color, 1.25, "", edge);
      g.fillStyle = hot;
      g.fill(path((p) => poly(p, [[5.5 * s, -0.4], [1.5 * s, -2.1 * s], [-1.5 * s, -0.3], [1.5 * s, 1.2 * s]])));
    } else {
      const s = f === 2 ? 0.62 : 0.38;
      paintLitSliver(g, 0, 0, flip * 0.2, 9 * s, 2.3 * s, color, edge, 1.05, 0, hot);
    }
  });
}

function silkCel(color: string, v: number, f: number) {
  return cel(`imp-silk-${color}-${v}-${f}`, [-24, -14, 16, 14], (g) => {
    const len = [27, 20, 13, 7][f];
    const w = [1.9, 1.45, 1.0, 0.62][f];
    const dir = v === 0 ? 1 : v === 1 ? -1 : 0.7;
    const arc = dir * [6.5, 5.2, 3.4, 1.6][f];
    const shade = shadowTint(color), edge = inkOf(color);
    const head = len * 0.26, tail = -len * 0.74;
    // Graceful curved silk thread tapering to razor tips.
    const pts: V[] = [
      [head, -arc * 0.18],
      [head * 0.1, -w - arc * 0.12],
      [tail * 0.42, -w * 0.72 + arc * 0.35],
      [tail, arc],
      [tail * 0.45, w * 0.52 + arc * 0.42],
      [head * 0.12, w * 0.82 - arc * 0.08],
    ];
    const body = path((p) => smooth(p, pts));
    paint(g, body, "#fffdf5", 1.05, "", edge);
    g.save();
    g.clip(body);
    g.fillStyle = shade;
    g.fill(path((p) => poly(p, [[tail - 2, arc * 0.4 + 0.3], [head + 2, 0.2], [head + 2, 16], [tail - 2, 16]])));
    g.restore();
  });
}

function ringPartCel(color: string, v: number, f: number) {
  return cel(`imp-pring-${color}-${v}-${f}`, [-26, -26, 26, 26], (g) => {
    const shade = shadowTint(color), edge = inkOf(color);
    const r = [9, 13, 17, 20][f];
    const thick = [3.6, 2.7, 1.8, 1.0][f];
    const rot = v * 0.9;
    const p = path((q) => {
      if (f === 0) {
        crescent(q, r, r * 0.92, rot, rot + 3.4, thick, 1.2);
        crescent(q, r * 0.95, r, rot + 3.55, rot + 6.1, thick * 0.78, 1.1);
      } else {
        const arcs = f === 1 ? [2.1, 1.5, 1.0] : f === 2 ? [1.3, 0.95, 0.65] : [0.65, 0.48, 0.34];
        const offsets = [0, 2.35, 4.55];
        for (let i = 0; i < 3; i++) {
          const a = rot + offsets[i];
          crescent(q, r * (0.94 + i * 0.05), r * (0.9 + (2 - i) * 0.04), a, a + arcs[i], thick * (1 - i * 0.15), 1.35);
        }
      }
    });
    paint(g, p, "#fffdf7", 1.15, "", edge);
    g.save();
    g.clip(p);
    g.fillStyle = shade;
    // Diagonal shadow side matching upper-left light.
    g.fill(path((q) => poly(q, [[-26, 26], [26, -26], [28, 28]])));
    g.restore();
  });
}

function paintParticle(c: Pen, pt: Particle) {
  const u = clamp(pt.life / pt.maxLife, 0, 1);
  const f = Math.min(PART_FRAMES - 1, Math.floor((1 - u) * PART_FRAMES));
  const kind = pt.kind ?? "dust";
  const v = seedOf(pt) % 3;
  c.save();
  c.translate(pt.x, pt.y);
  if (kind === "dust") {
    const s = clamp(pt.size / 4.2, 0.6, 1.65);
    c.scale(s, s);
    stamp(c, dustCel(pt.color, v, f));
  } else if (kind === "spark") {
    const ang = Math.atan2(pt.vy, pt.vx);
    const spd = Math.hypot(pt.vx, pt.vy);
    const s = clamp((pt.size / 3.5) * (0.8 + Math.min(0.45, spd / 650)), 0.55, 1.35);
    c.rotate(ang);
    if (pt.vx < 0) c.scale(1, -1);
    c.scale(s, s);
    stamp(c, sparkPartCel(pt.color, v, f));
  } else if (kind === "ember") {
    const ang = Math.atan2(pt.vy, pt.vx);
    const s = clamp(pt.size / 3.2, 0.65, 1.4);
    c.rotate(ang);
    c.scale(s, s);
    stamp(c, emberCel(pt.color, v, f));
  } else if (kind === "silk") {
    const ang = Math.atan2(pt.vy, pt.vx);
    const s = clamp(pt.size / 3.4, 0.65, 1.35);
    c.rotate(ang);
    if (pt.vx < 0) c.scale(1, -1);
    c.scale(s, s);
    stamp(c, silkCel(pt.color, v, f));
  } else {
    const s = clamp(pt.size / 14, 0.55, 2.2);
    c.scale(s, s);
    stamp(c, ringPartCel(pt.color, v, f));
  }
  c.restore();
}

// ---------------------------------------------------------------- (3) landing & dash dust
const SURFACE_PAL: Record<Surface, readonly [lit: string, shade: string, ink: string]> = {
  wood: ["#f2d7aa", "#a9764c", "#2d1b15"],
  stone: ["#e7d5be", "#9b8175", "#241b25"],
  ice: ["#e5f8ff", "#7dbad8", "#1a2a42"],
  snow: ["#f4fcff", "#a9cfe0", "#1e2e44"],
  moss: ["#c4dea4", "#668551", "#1d291a"],
  iron: ["#fff9dc", "#efa245", "#2d1b16"],
  steel: ["#fff9dc", "#efa245", "#2d1b16"],
};

/** Baked separately per side so left and right landing puffs stay asymmetric and keep upper-left light. */
function footCel(material: Surface, side: -1 | 1, f: number) {
  const s = side;
  const asym = s < 0 ? 0.9 : 1.06;
  const bx: readonly [number, number, number, number] = s > 0 ? [-6, -24, 52, 6] : [-52, -24, 6, 6];
  return cel(`imp-foot-${material}-${s > 0 ? "r" : "l"}-${f}`, bx, (g) => {
    const [lit, shade, edge] = SURFACE_PAL[material];
    const flipAng = (a: number) => (s > 0 ? a : Math.PI - a);
    if (material === "iron" || material === "steel") {
      // Bare metal kicks 3 unequal tapered spark slivers low along the deck.
      const out = ([4, 13, 22, 30, 36][f]) * asym;
      const sl = [1.0, 0.85, 0.62, 0.4, 0.22][f];
      paintLitSliver(g, s * (out + 6), -3 - f * 1.6, flipAng(-0.34 + f * 0.08), 14 * sl, 2.1 * sl, shade, edge, 1.15);
      paintLitSliver(g, s * (out * 0.72 + 4), -7 - f * 2.2, flipAng(-0.68 + f * 0.14), 10 * sl, 1.6 * sl, shade, edge, 1.05);
      if (f < 4) paintLitSliver(g, s * (out * 0.45 + 3), -1.5 - f * 0.6, flipAng(-0.14 + f * 0.04), 7.5 * sl, 1.25 * sl, shade, edge, 1.0);
      return;
    }
    const lift = s < 0 ? -0.9 : 0.4;
    // Lumpy 3-lobe puffs that roll outward along the floor and shrink to crumbs, never fading.
    if (f === 0) {
      paintLumpyPuff(g, [[s * 8 * asym, -4.5 + lift, 5.2 * asym], [s * 13.5 * asym, -2.5, 3.8], [s * 5.2, -7.8 + lift, 2.9]], lit, shade, edge, 1.35);
      paintLitSliver(g, s * 17 * asym, -6.5 + lift, flipAng(-0.45), 7, 1.2, shade, edge, 1.0, 0, lit);
    } else if (f === 1) {
      paintLumpyPuff(g, [[s * 16.5 * asym, -5.5 + lift, 5.6 * asym], [s * 22.5 * asym, -3.2, 4.0], [s * 13.5 * asym, -9.2 + lift, 3.1]], lit, shade, edge, 1.35);
      paintLumpyPuff(g, [[s * 7.2, -3.2, 3.4], [s * 10.6, -1.8, 2.3]], lit, shade, edge, 1.2);
      paintLitSliver(g, s * 26 * asym, -9.5 + lift, flipAng(-0.32), 6.5, 1.1, shade, edge, 1.0, 0, lit);
    } else if (f === 2) {
      paintLumpyPuff(g, [[s * 23 * asym, -6.2 + lift, 4.6 * asym], [s * 28.2 * asym, -4.2, 3.2], [s * 20.8 * asym, -9.2 + lift, 2.4]], lit, shade, edge, 1.3);
      paintLumpyPuff(g, [[s * 11 * asym, -3.8, 2.6], [s * 14 * asym, -2.6, 1.8]], lit, shade, edge, 1.15);
      paintLitSliver(g, s * 33 * asym, -10.5 + lift, flipAng(-0.1), 4.5, 0.85, shade, edge, 0.95, 0, lit);
    } else if (f === 3) {
      paintLumpyPuff(g, [[s * 29 * asym, -6.5 + lift, 3.3 * asym], [s * 33 * asym, -5.0, 2.2]], lit, shade, edge, 1.2);
      paintLumpyPuff(g, [[s * 15.5 * asym, -4.4, 1.9]], lit, shade, edge, 1.05);
    } else {
      paintLumpyPuff(g, [[s * 34.5 * asym, -6.8 + lift, 1.9]], lit, shade, edge, 1.05);
      paintLumpyPuff(g, [[s * 19 * asym, -4.8, 1.3]], lit, shade, edge, 1.0);
    }
  });
}

type DashWake = { x: number; y: number; dir: number; at: number; ground: boolean; material: Surface; color: string };
const dashWakes = new WeakMap<Run, { prevDash: number; wakes: DashWake[] }>();

function dashAirCel(color: string, f: number) {
  return cel(`imp-dashair-${color}-${f}`, [-44, -22, 10, 22], (g) => {
    const shade = shadowTint(color), edge = inkOf(color);
    const back = [4, 11, 18, 25][f];
    const sl = [1.0, 0.74, 0.48, 0.26][f];
    // Hollow backward air-kick slivers behind the hero.
    paintLitSliver(g, -back - 8, -8 - f * 1.4, Math.PI + 0.18, 17 * sl, 2.2 * sl, shade, edge, 1.15, -1.2);
    paintLitSliver(g, -back - 4, 7 + f * 1.4, Math.PI - 0.16, 13 * sl, 1.8 * sl, shade, edge, 1.1, 1.0);
    if (f < 3) {
      const arc = path((p) => crescent(p, 11 + f * 3, 14 + f * 2, Math.PI - 0.95, Math.PI + 0.95, 3.2 * sl, 1.2));
      paint(g, arc, "#fffdf7", 1.15, "", edge);
    }
  });
}

function updateDashWakes(g: Run, x: number, y: number, reduce: boolean) {
  let st = dashWakes.get(g);
  if (!st) dashWakes.set(g, (st = { prevDash: g.dash, wakes: [] }));
  if (!reduce && g.dash > st.prevDash) {
    const ground = g.onGround || (!!g.shadow && Math.abs(g.shadow.y - y) < 16);
    st.wakes.push({
      x: x - g.dashDir * (ground ? 8 : 14),
      y: ground ? (g.shadow && !g.onGround ? g.shadow.y : y) : y - 30,
      dir: g.dashDir,
      at: g.time,
      ground,
      material: g.footfalls.material,
      color: g.fruit.color,
    });
  }
  st.prevDash = g.dash;
  st.wakes = st.wakes.filter((w) => g.time >= w.at && g.time - w.at < DASH_LIFE);
  return st.wakes;
}

/** Airborne contact shadow + landing, push-off, wall-kick and dash dust, drawn behind the hero. */
export function drawFootingDust(c: Pen, g: Run, x: number, y: number, reduce: boolean) {
  const floor = g.shadow;
  if (floor && !g.onGround) {
    const near = 1 - Math.max(0, floor.y - y) / 210;
    const r = 12 + 16 * near;
    const l = Math.max(floor.x, x - r), right = Math.min(floor.x + floor.w, x + r);
    if (right > l && near > 0) {
      c.save();
      c.globalAlpha = 0.16 * near + 0.52 * near * near;
      c.fillStyle = "#110c1e";
      c.beginPath();
      c.ellipse((l + right) / 2, floor.y + 1, (right - l) / 2, 2.2 + 2 * near, 0, 0, TAU);
      c.fill();
      c.restore();
    }
  }
  if (reduce) return;

  for (const m of g.footfalls.marks) {
    const age = g.time - m.at;
    if (age < 0 || age >= FOOT_LIFE) continue;
    const f = Math.min(FOOT_FRAMES - 1, Math.floor((age / FOOT_LIFE) * FOOT_FRAMES));
    const scale = clamp(0.62 + m.power * 0.42, 0.65, 1.32);
    c.save();
    c.translate(m.x + (m.deck?.x ?? 0), m.y + (m.deck?.y ?? 0));
    if (m.wall) c.rotate((-m.wall * Math.PI) / 2);
    for (const side of [-1, 1] as const) {
      if (m.direction === side) continue;
      c.save();
      c.scale(scale, scale);
      stamp(c, footCel(m.material, side, f));
      c.restore();
    }
    c.restore();
  }

  for (const w of updateDashWakes(g, x, y, reduce)) {
    const age = g.time - w.at;
    c.save();
    c.translate(w.x, w.y);
    if (w.ground) {
      const f = Math.min(FOOT_FRAMES - 1, Math.floor((age / DASH_LIFE) * FOOT_FRAMES));
      c.scale(1.12, 1.05);
      stamp(c, footCel(w.material, w.dir > 0 ? -1 : 1, f));
    } else {
      const f = Math.min(PART_FRAMES - 1, Math.floor((age / (DASH_LIFE * 0.85)) * PART_FRAMES));
      if (f < PART_FRAMES) {
        c.scale(w.dir, 1);
        stamp(c, dashAirCel(w.color, f));
      }
    }
    c.restore();
  }
}

// ---------------------------------------------------------------- shock rings (g.fx) & hit rings
function shockRingCel(color: string, wide: boolean, f: number) {
  const key = `imp-ring-${color}-${wide ? "w" : "n"}-${f}`;
  return cel(key, [-70, -70, 70, 70], (g) => {
    const shade = shadowTint(color), edge = inkOf(color);
    const u = f / (RING_FRAMES - 1);
    const rad = 22 + 34 * (1 - (1 - u) ** 2);
    const thick = (wide ? 4.4 : 7.0) * (1 - u * 0.72);
    const arcs = path((p) => {
      if (f === 0) {
        crescent(p, rad, rad * 0.9, 0.2, 3.4, thick, 1.25);
        crescent(p, rad * 0.96, rad * 0.94, 3.6, 6.2, thick * 0.78, 1.15);
      } else {
        const spans = [1.55, 1.12, 0.78];
        const bases = [0.15, 2.35, 4.45];
        for (let i = 0; i < 3; i++) {
          const a = bases[i] + u * 0.25 + rnd(i + 7) * 0.2;
          const span = spans[i] * (1 - u * 0.58);
          const dr = rad * (0.94 + i * 0.06);
          crescent(p, dr, dr * 0.9, a, a + span, thick * (1 - i * 0.14), 1.45);
        }
      }
    });
    paint(g, arcs, "#fffdf7", 1.35, "", edge);
    g.save();
    g.clip(arcs);
    g.fillStyle = shade;
    g.fill(path((p) => poly(p, [[-72, 72], [72, -72], [74, 74]])));
    g.restore();
  });
}

function drawImpactRings(c: Pen, g: Run, reduce: boolean) {
  for (const f of g.fx) {
    const u = unit(1 - f.life / 0.34);
    const frame = Math.min(RING_FRAMES - 1, Math.floor(u * RING_FRAMES));
    const scale = clamp(f.radius / 52, 0.55, 3.2) * (reduce ? 0.75 : 1);
    c.save();
    c.translate(f.x, f.y);
    c.rotate(hash(Math.round(f.radius), 9) * TAU);
    c.scale(scale, scale);
    stamp(c, shockRingCel(f.color, f.radius > 130, frame));
    c.restore();
  }
}

/** Crisp 4-frame cel hit burst on struck rings, orbs, saws and watch snails (replaces glow halo). */
export function drawHazardHit(c: Pen, x: number, y: number, u: number, reduce: boolean) {
  if (reduce) return;
  // Play swiftly over the first half of the jolt so it punches cleanly and clears.
  const prog = (1 - u) * 2.1;
  if (prog >= 1) return;
  const f = Math.min(3, Math.floor(prog * 4));
  c.save();
  c.translate(x, y);
  stamp(c, cel(`imp-hzhit-${f}`, [-48, -48, 48, 48], (g) => {
    const rad = [20, 27, 33, 38][f];
    const thick = [4.4, 3.2, 2.0, 1.1][f];
    const spans = [1.5, 1.05, 0.7];
    const bases = [-0.5, 1.7, 3.9];
    const p = path((q) => {
      for (let i = 0; i < 3; i++) {
        const a = bases[i] + f * 0.14;
        crescent(q, rad * (0.95 + i * 0.05), rad * (0.92 + (2 - i) * 0.04), a, a + spans[i] * (1 - f * 0.18), thick * (1 - i * 0.16), 1.4);
      }
    });
    paint(g, p, "#fffdf7", 1.25, "", "#2e1e26");
    g.save();
    g.clip(p);
    g.fillStyle = "#efc164";
    g.fill(path((q) => poly(q, [[-50, 50], [50, -50], [52, 52]])));
    g.restore();
  }));
  c.restore();
}

/** Stepped tapered cel sparks trailing the active clawline harpoon tip. */
export function drawClawSparks(c: Pen, t: number, reduce: boolean) {
  if (reduce) return;
  const f = Math.floor(t * 24) % 4;
  stamp(c, cel(`imp-claw-${f}`, [-24, -18, 12, 18], (g) => {
    const d1 = 7 + f * 2.8, d2 = 5 + ((f + 2) % 4) * 2.6;
    const s1 = 1 - f * 0.2, s2 = 1 - ((f + 2) % 4) * 0.2;
    paintLitSliver(g, 2 - d1, -4.5 - f * 1.4, Math.PI + 0.36, 9 * s1, 1.6 * s1, "#f2a950", "#2c191d", 1.05);
    paintLitSliver(g, 2 - d2, 4.5 + ((f + 2) % 4) * 1.2, Math.PI - 0.42, 7.5 * s2, 1.35 * s2, "#e8644c", "#2c191d", 1.0);
  }));
}

/** Brief flanking air-refresh ticks clear of the hero's body (replaces soft halo). */
export function drawFreshTick(c: Pen, hx: number, hy: number, fresh: number, reduce: boolean) {
  if (reduce || fresh <= 0) return;
  const u = clamp(1 - fresh / 0.3, 0, 0.999);
  const f = Math.floor(u * 4);
  c.save();
  c.translate(hx, hy - 34);
  stamp(c, cel(`imp-fresh-${f}`, [-42, -24, 42, 24], (g) => {
    const out = [23, 27, 30, 33][f];
    const thick = [3.0, 2.2, 1.4, 0.8][f];
    const span = [0.85, 0.68, 0.48, 0.3][f];
    const p = path((q) => {
      crescent(q, out, out * 0.86, -span * 0.65, span * 0.45, thick, 1.3);
      crescent(q, out, out * 0.86, Math.PI - span * 0.45, Math.PI + span * 0.65, thick * 0.9, 1.3);
    });
    paint(g, p, "#fffdf5", 1.15, "", "#2a2034");
    g.save();
    g.clip(p);
    g.fillStyle = "#edd084";
    g.fill(path((q) => poly(q, [[-44, 2], [44, 2], [44, 26], [-44, 26]])));
    g.restore();
  }));
  c.restore();
}

// ---------------------------------------------------------------- layered entry points
/** Dust, embers, rings, and any spark overlapping the hero or an enemy's wind-up draw behind actors. */
export function drawImpactsBehind(c: Pen, g: Run, hx: number, hy: number, reduce: boolean) {
  drawImpactRings(c, g, reduce);
  for (const pt of g.particles) {
    const kind = pt.kind ?? "dust";
    if (kind === "dust" || kind === "ember" || kind === "ring" || blocksRead(g, pt.x, pt.y, hx, hy, 8)) {
      paintParticle(c, pt);
    }
  }
  for (const s of g.sparks) {
    if (blocksRead(g, s.x, s.y, hx, hy, 18)) paintHitSpark(c, g, s, reduce);
  }
}

/** Crisp combat sparks, silk streaks and bolt endings that are clear of the hero and enemy wind-ups. */
export function drawImpactsFront(c: Pen, g: Run, hx: number, hy: number, reduce: boolean) {
  drawEndings(c, g);
  drawStatusMarks(c, g);
  for (const pt of g.particles) {
    const kind = pt.kind ?? "dust";
    if ((kind === "spark" || kind === "silk") && !blocksRead(g, pt.x, pt.y, hx, hy, 8)) {
      paintParticle(c, pt);
    }
  }
  for (const s of g.sparks) {
    if (!blocksRead(g, s.x, s.y, hx, hy, 18)) paintHitSpark(c, g, s, reduce);
  }
}
