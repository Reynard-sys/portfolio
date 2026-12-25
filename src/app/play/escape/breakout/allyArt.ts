import type { Pen } from "../cel";
import { pool } from "../prisonArt";
import { clamp, type Run } from "./run";
import { crewGo, FAR, FLIGHT, sceneTime, seat } from "./shipArt";
import { cloud, crescent, lick, paint, path, poly, puff, rnd, smooth, star, TAU, unit, type V } from "./shotArt";
import { world, type allies } from "./world";

/*
 * The prisoners worth rescuing, drawn as jointed figures on a scale where a grown man is 100
 * tall and stands at the origin. Everything hangs off one Mood, so the same figure breathes in
 * a cage, cheers when the bars open and leaps for the ship at the end.
 */
export type Ally = keyof typeof allies;
type Mood = {
  t: number;
  /** -1 to 1: in and out with the breath, and from one foot to the other. */
  breath: number;
  sway: number;
  /** Where the eyes and the turn of the head go, -1 to 1. */
  look: number;
  tilt: number;
  /** 1 is shut. */
  blink: number;
  /** Progress through the signature gesture, 0 when at rest. */
  act: number;
  joy: number;
  speech: number;
  /** Feet off the ground. */
  air: number;
  /** Reduced motion: nothing quick. */
  calm: boolean;
};
type Draw = (c: Pen, m: Mood) => void;

const ink = "#140b1c", LINE = 1.05;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const soft = (k: number) => { const u = unit(k); return u * u * (3 - 2 * u); };
/** Up, held, and down again over a gesture. */
const hold = (u: number, rise = 0.22, fall = 0.8) => soft(u / rise) * (1 - soft((u - fall) / (1 - fall)));
/** Position along keyed points, easing between each. */
function along(u: number, keys: V[]): V {
  const s = unit(u) * (keys.length - 1), i = Math.min(keys.length - 2, Math.floor(s)), k = soft(s - i);
  return [mix(keys[i][0], keys[i + 1][0], k), mix(keys[i][1], keys[i + 1][1], k)];
}

// ---------------------------------------------------------------- pieces
const outlines = new Map<string, Path2D>();
const d = (s: string) => {
  let p = outlines.get(s);
  if (!p) outlines.set(s, (p = new Path2D(s)));
  return p;
};
const tints = new Map<string, readonly [string, string]>();
/** The shadow and the lit edge that go with a colour. */
function tintsOf(fill: string) {
  let t = tints.get(fill);
  if (!t) {
    const n = parseInt(fill.slice(1, 7), 16), to = (r: number, g: number, b: number, k: number) => `rgb(${Math.round(mix(n >> 16, r, k))},${Math.round(mix((n >> 8) & 255, g, k))},${Math.round(mix(n & 255, b, k))})`;
    tints.set(fill, (t = [to(38, 16, 74, 0.32), to(255, 240, 208, 0.42)]));
  }
  return t;
}
/** A solid piece: flat colour, a shadow down the side away from the light, a thin lit edge on the other.
 * Filled three times rather than stroked, so overlapping parts of one piece leave no seams. */
export function lit(c: Pen, p: Path2D, fill: string, line: number, edge: string, deep: number) {
  if (fill.length !== 7) return paint(c, p, fill, line, "", edge);
  const [shade, glow] = tintsOf(fill), rim = deep * 0.3;
  paint(c, p, glow, line, "", edge);
  c.save();
  c.clip(p);
  c.translate(rim, rim * 0.9);
  c.clip(p);
  c.fillStyle = shade;
  c.fill(p);
  c.translate(-rim - deep, -rim - deep * 0.7);
  c.fillStyle = fill;
  c.fill(p);
  c.restore();
}
/** Pieces smaller than this read better flat. */
const shape = (c: Pen, s: string, fill: string, line = LINE) => (line === LINE ? lit(c, d(s), fill, line, ink, 3.4) : paint(c, d(s), fill, line * 0.7, "", ink));
const flat = (c: Pen, s: string, fill: string) => {
  c.fillStyle = fill;
  c.fill(d(s));
};
const live = (c: Pen, make: (p: Path2D) => void, fill: string, line = LINE, edge = ink) => (line === LINE ? lit(c, path(make), fill, line, edge, 2) : paint(c, path(make), fill, line * 0.7, "", edge));
/** A pen line, for lashes, scars and folds. */
function scratch(c: Pen, s: string, w = 1.2, color = ink) {
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke(d(s));
}
/** A limb through three joints. `bands` paints prison stripes round it. */
function tube(c: Pen, [a, b, e]: readonly [V, V, V], w: number, fill: string, bands = "", shade = "") {
  const p = new Path2D();
  p.moveTo(a[0], a[1]);
  p.quadraticCurveTo(b[0], b[1], e[0], e[1]);
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = ink;
  c.lineWidth = w + LINE * 2;
  c.stroke(p);
  c.strokeStyle = fill;
  c.lineWidth = w;
  c.stroke(p);
  const round = () => {
    c.save();
    c.lineCap = "butt";
    c.translate(w * 0.26, w * 0.12);
    c.strokeStyle = shade || "#1c0f4452";
    c.lineWidth = w * 0.46;
    c.stroke(p);
    c.translate(-w * 0.58, -w * 0.28);
    c.strokeStyle = "#fff4dc70";
    c.lineWidth = w * 0.14;
    c.stroke(p);
    c.restore();
  };
  if (!bands) return round();
  c.lineCap = "butt";
  c.setLineDash([3.4, 3.8]);
  c.strokeStyle = bands;
  c.lineWidth = w;
  c.stroke(p);
  c.setLineDash([]);
  round();
}
/** A body in prison stripes that swell with its breath. */
function striped(c: Pen, s: string, top: number, bottom: number, breath: number) {
  shape(c, s, "#f0ece2");
  c.save();
  c.clip(d(s));
  c.strokeStyle = "#2b2632";
  c.lineWidth = 3.5;
  c.lineCap = "butt";
  c.beginPath();
  for (let y = top; y < bottom; y += 7) {
    c.moveTo(-26, y);
    c.quadraticCurveTo(0, y + 5 + breath, 26, y);
  }
  c.stroke();
  flat(c, "M4,-66 C11,-50 9,-40 4,-28 L26,-28 L26,-66 Z", "#1c0f4458");
  flat(c, "M-26,-66 L26,-66 L26,-59 C8,-55 -8,-56 -26,-61 Z", "#1c0f4440");
  c.restore();
}
function finger(p: Path2D, x: number, y: number, a: number, long: number, r: number) {
  p.addPath(path((q) => q.roundRect(0, -r, long + r, r * 2, r)), new DOMMatrix([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), x, y]));
}
function hand(c: Pen, [x, y]: V, a: number, fill: string, open = 0, size = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(size, size);
  live(c, (p) => {
    puff(p, 0, 0, 4.4);
    if (open > 0.1) for (let k = 0; k < 4; k++) finger(p, 1.6, (k - 1.5) * 1.9, (k - 1.5) * 0.24 * open, 2 + (k === 0 || k === 3 ? 4.4 : 5.6) * open, 1.35);
    finger(p, 0, -2.4, -1.15, 4.4, 1.5);
  }, fill);
  if (open < 0.4) scratch(c, "M3,-2 L1,-1.6 M3.8,0.4 L1.6,0.6 M3,2.6 L1.2,2.6", 0.9);
  c.restore();
}
/** One eye. Pupils follow the look, lids fall with the blink. */
function eye(c: Pen, x: number, y: number, w: number, h: number, m: Mood, iris = "#1b1420", white = "#ffffff") {
  const lid = Math.max(m.blink, m.joy > 0.6 ? 1 : 0);
  if (lid > 0.72) return scratchAt(c, x, y, m.joy > 0.6 && m.blink < 0.7 ? `M${-w},${h * 0.35} Q0,${-h * 0.8} ${w},${h * 0.35}` : `M${-w},0 Q0,${h * 0.7} ${w},0`, 1.5);
  const p = path((q) => q.ellipse(x, y, w, h * (1 - lid * 0.8), 0, 0, TAU));
  paint(c, p, white, 0.8, "", ink);
  c.save();
  c.clip(p);
  c.fillStyle = iris;
  c.beginPath();
  c.arc(x + m.look * w * 0.42, y + h * 0.1, Math.min(w, h) * 0.5, 0, TAU);
  c.fill();
  c.restore();
}
function scratchAt(c: Pen, x: number, y: number, s: string, w: number, color = ink) {
  c.save();
  c.translate(x, y);
  scratch(c, s, w, color);
  c.restore();
}
/** Open to a laugh, or a plain line. */
function mouth(c: Pen, x: number, y: number, w: number, open: number, lips = "") {
  if (open < 0.12) return scratchAt(c, x, y, `M${-w},-1 Q0,${w * 0.45} ${w},-1.6`, lips ? 2.4 : 1.3, lips || ink);
  c.save();
  c.translate(x, y);
  const jaw = path((p) => { p.moveTo(-w, -1.5); p.quadraticCurveTo(0, 0.6, w, -1.5); p.quadraticCurveTo(w * 0.8, w * 1.5 * open, 0, w * 1.5 * open); p.quadraticCurveTo(-w * 0.8, w * 1.5 * open, -w, -1.5); p.closePath(); });
  paint(c, jaw, "#5c1424", lips ? 2 : LINE * 0.8, "", lips || ink);
  c.clip(jaw);
  c.fillStyle = "#ffffff";
  c.fillRect(-w, -2, w * 2, 3.4);
  c.fillStyle = "#e8707c";
  c.beginPath();
  c.arc(0, w * 1.5 * open + 1, w * 0.62, 0, TAU);
  c.fill();
  c.restore();
}
/** Hips ride the weight shift while the soles stay where they are. */
function legs(c: Pen, m: Mood, o: { hip: number; wide: number; w: number; fill: string; bands?: string; shade?: string; shoe: string; shoeFill: string }) {
  for (const s of [-1, 1]) {
    const lift = m.air * 13 + (m.joy > 0.3 ? Math.max(0, Math.sin(m.t * 13 + (s > 0 ? Math.PI : 0))) * 4 * m.joy : 0);
    const foot: V = [s * (o.wide + 2 + m.air * 4), -3 - lift];
    const slack = 2 + Math.max(0, m.sway * s) * 3 + lift * 0.6;
    tube(c, [[m.sway * 2 + s * o.wide * 0.55, -o.hip + 1], [s * (o.wide + slack), -o.hip * 0.5 - lift * 0.5], foot], o.w, o.fill, o.bands, o.shade);
    c.save();
    c.translate(foot[0], foot[1] + 3);
    c.scale(s, 1);
    c.rotate(m.air * 0.5);
    shape(c, o.shoe, o.shoeFill);
    c.restore();
  }
}
/** Everything above the hips. */
function trunk(c: Pen, m: Mood, draw: () => void) {
  c.save();
  c.translate(m.sway * 2, -m.breath * 0.7);
  c.scale(1 - m.breath * 0.006, 1);
  draw();
  c.restore();
}
function head(c: Pen, m: Mood, x: number, y: number, draw: () => void, size = 0.86) {
  c.save();
  c.translate(x + m.look * 1.4, y - m.breath * 0.5);
  c.translate(0, (1 - size) * 15);
  c.rotate(m.tilt * 0.12 + m.look * 0.035);
  c.scale(size, size);
  draw();
  c.restore();
}
const SHOE = "M-5,-5 C-1,-7 3,-6 7,-3 C10,-1 9,1 6,1 L-5,1 C-7,0 -7,-3 -5,-5 Z";

// ---------------------------------------------------------------- Buggy
const RED = "#e23b36", BLUE = "#3f86dc", SKIN = "#f6cfa8", GLOVE = "#fdfaf2";
/** The Chop-Chop hand: off the wrist, out through the bars, a wave, and home. */
function buggyHand(m: Mood): { at: V; a: number; open: number } {
  if (!m.act) return { at: [21 + m.sway * 2, -36], a: 1.3, open: 0 };
  const wave = hold(m.act, 0.3, 0.7);
  return { at: along(m.act, [[21, -36], [35, -52], [38, -84], [6, -114], [-30, -92], [30, -66], [21, -36]]), a: mix(1.3, -1.5, wave) + Math.sin(m.t * (m.calm ? 2.6 : 15)) * (m.calm ? 0.2 : 0.45) * wave, open: wave };
}
const buggy: Draw = (c, m) => {
  const swing = Math.sin(m.t * 1.7) * 3 - m.look * 3, loose = m.act > 0;
  trunk(c, m, () => {
    for (const s of [-1, 1]) live(c, (p) => lick(p, s * 9, -84, Math.PI / 2 - s * 0.42, 44, 8, swing * 1.6 + s * 4, 0.45), BLUE);
    for (const s of [-1, 1]) live(c, (p) => lick(p, s * 11, -78, Math.PI / 2 - s * 0.3, 27, 4, swing, 0.4), "#6fb0f6", 0);
  });
  legs(c, m, { hip: 34, wide: 8, w: 9, fill: "#f0ece2", bands: "#2b2632", shoe: SHOE, shoeFill: "#e8a43a" });
  trunk(c, m, () => {
    const cheer = m.joy;
    tube(c, [[-12, -56], [-25, mix(-46, -62, cheer)], [mix(-15, -25, cheer), mix(-37, -82, cheer)]], 7.4, "#f0ece2", "#2b2632");
    hand(c, [mix(-14, -26, cheer), mix(-36, -86, cheer)], mix(0.4, -1.8, cheer), GLOVE, cheer);
    striped(c, "M-13,-60 C-17,-48 -14,-38 -11,-31 L11,-31 C14,-38 17,-48 13,-60 C6,-64 -6,-64 -13,-60 Z", -58, -30, m.breath);
    shape(c, "M-12,-34 L12,-34 L12,-29 L-12,-29 Z", "#7a4a2a", 1.2);
    tube(c, [[12, -56], [24, -48], [21, -39]], 7.4, "#f0ece2", "#2b2632");
    // The stump is clean: nothing in there but Buggy
    if (loose) live(c, (p) => p.ellipse(20.6, -37.4, 3.6, 2.2, 0.3, 0, TAU), "#d8574f", 1.1);
    shape(c, "M-9,-63 C-4,-57 4,-57 9,-63 L7,-66 L-7,-66 Z", RED, 1.2);
    head(c, m, 0, -79, () => {
      const L = m.look * 4;
      shape(c, "M-15,-4 C-17,-20 -8,-26 0,-25 C9,-26 17,-19 15,-3 C13,-8 -13,-8 -15,-4 Z", BLUE);
      shape(c, "M-13,-6 C-14,6 -8,15 0,16 C8,15 14,6 13,-6 C9,-15 -9,-15 -13,-6 Z", SKIN);
      flat(c, "M4,-12 C12,-10 13,-4 12,1 C10,9 6,14 0,16 C7,8 9,-2 4,-12 Z", "#e0a27a88");
      shape(c, "M-15,-7 C-12,-18 -3,-18 1,-15 C7,-19 14,-14 15,-7 C8,-13 2,-12 -1,-11 C-7,-13 -11,-11 -15,-7 Z", BLUE, 1.1);
      c.save();
      c.translate(L, 0);
      // War paint: a stripe through each eye and crossbones on the brow
      flat(c, "M-8,-9 L-5,-9 L-4.4,7 L-6,9 L-7.6,7 Z M5,-9 L8,-9 L7.6,7 L6,9 L4.4,7 Z", "#4b93e0");
      scratch(c, "M-4,-13 L4,-8 M4,-13 L-4,-8", 2.6);
      scratch(c, "M-4,-13 L4,-8 M4,-13 L-4,-8", 1.4, "#ffffff");
      eye(c, -6, -2, 3.4, 3.8, m);
      eye(c, 6, -2, 3.4, 3.8, m);
      scratch(c, "M-10,-7 L-3,-5 M10,-7 L3,-5", 1.7, "#23508c");
      mouth(c, 0, 8, 7.4, Math.max(m.speech, m.joy, loose ? 0.62 : 0), "#c9303a");
      live(c, (p) => puff(p, 0, 2.6, 4.6), RED);
      c.fillStyle = "#ffb0a4";
      c.beginPath();
      c.ellipse(-1.5, 0.9, 1.5, 1, -0.5, 0, TAU);
      c.fill();
      c.restore();
    });
    if (!loose) hand(c, buggyHand(m).at, 1.3, GLOVE);
  });
};
const buggyFront: Draw = (c, m) => {
  if (!m.act) return;
  const { at, a, open } = buggyHand(m);
  hand(c, at, a, GLOVE, open, 1.12);
  c.save();
  c.translate(at[0], at[1]);
  c.rotate(a);
  live(c, (p) => p.ellipse(-4.4, 0.4, 1.9, 3.4, 0, 0, TAU), "#d8574f", 1);
  c.restore();
  if (m.act > 0.15 && m.act < 0.9) scratchAt(c, at[0], at[1], "M-12,-8 L-15,-11 M12,-8 L15,-11 M0,-14 L0,-18", 1.3, "#fff3c4");
};

// ---------------------------------------------------------------- Mr. 3
const WAX = "#fff6da";
const mr3: Draw = (c, m) => {
  const up = Math.max(hold(m.act, 0.18, 0.86), 0), palm: V = [mix(17, 24, up), mix(-39, -55, up)];
  legs(c, m, { hip: 36, wide: 6.5, w: 7, fill: "#f0ece2", bands: "#2b2632", shoe: SHOE, shoeFill: "#4a4456" });
  trunk(c, m, () => {
    tube(c, [[-10, -58], [-20, mix(-50, -66, m.joy)], [mix(-9, -21, m.joy), mix(-46, -86, m.joy)]], 6, "#f0ece2", "#2b2632");
    striped(c, "M-11,-62 C-13,-52 -11,-42 -9,-33 L9,-33 C11,-42 13,-52 11,-62 C5,-66 -5,-66 -11,-62 Z", -60, -32, m.breath);
    hand(c, [mix(-7, -21, m.joy), mix(-46, -89, m.joy)], mix(0, -1.6, m.joy), SKIN, m.joy, 0.86);
    tube(c, [[10, -58], [20, mix(-48, -46, up)], palm], 6, "#f0ece2", "#2b2632");
    hand(c, palm, mix(1, -0.5, up), SKIN, up, 0.86);
    head(c, m, 0, -78, () => {
      const L = m.look * 3.6, burn = Math.sin(m.t * 9) * 1.6;
      // His own hair is tied into the number, and it is lit
      c.save();
      c.translate(0, -15);
      c.rotate(Math.sin(m.t * 2.3) * 0.05 - m.look * 0.05);
      scratch(c, "M-6,-20 C0,-27 10,-23 7,-15 C6,-12 3,-11 0,-11 C5,-11 10,-8 8,-3 C6,3 -3,3 -6,-1", 9, ink);
      scratch(c, "M-6,-20 C0,-27 10,-23 7,-15 C6,-12 3,-11 0,-11 C5,-11 10,-8 8,-3 C6,3 -3,3 -6,-1", 6, "#4a3350");
      scratch(c, "M-5,-21 C0,-25 7,-22 6,-16 M4,-9 C8,-6 6,-2 3,-0.6", 1.6, "#8a6a94");
      live(c, (p) => lick(p, -7, -20, -Math.PI / 2 - 0.2, 14 + burn, 3.8, burn, 0.3), "#ff8a2c", 1.1);
      live(c, (p) => lick(p, -7, -20, -Math.PI / 2 - 0.2, 8 + burn * 0.5, 2.2, burn * 0.5, 0.3), "#ffe99a", 0);
      c.restore();
      shape(c, "M-11,-8 C-13,2 -9,12 0,18 C9,12 13,2 11,-8 C9,-17 -9,-17 -11,-8 Z", SKIN);
      flat(c, "M5,-13 C11,-9 11,2 8,8 C6,13 3,16 0,18 C6,8 8,-3 5,-13 Z", "#e0a27a88");
      shape(c, "M-12,-7 C-13,-18 13,-18 12,-7 C6,-13 -6,-13 -12,-7 Z", "#4a3350", 1.1);
      c.save();
      c.translate(L, 0);
      eye(c, -5, -1, 3.7, 3.2, m);
      eye(c, 5, -1, 3.7, 3.2, m);
      c.strokeStyle = ink;
      c.lineWidth = 1.5;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.arc(s * 5, -1, 4.6, 0, TAU);
        c.stroke();
      }
      // The light slides over the lenses as he turns
      scratchAt(c, m.look * 2, 0, "M-7.4,0.6 L-4.6,-3.4 M2.6,0.6 L5.4,-3.4", 1.3, "#ffffffd0");
      scratch(c, "M-10,-6.6 L-2,-5 M10,-7.6 L2,-6", 1.4);
      scratch(c, "M0,1 L1.6,5 L-0.6,5", 1.1);
      mouth(c, 0, 9, 4.6, Math.max(m.speech, m.joy, up * 0.3));
      live(c, (p) => lick(p, 0, 14, Math.PI / 2, 8, 2, 1, 0.3), "#4a3350", 1);
      c.restore();
    });
  });
};
/** Wax wells up from the palm, slumps, and sets into the key to his own cell. */
const mr3Front: Draw = (c, m) => {
  const u = m.act;
  if (!u || u > 0.93) return;
  const grow = soft((u - 0.12) / 0.26), set = soft((u - 0.38) / 0.14), melt = soft((u - 0.82) / 0.1);
  if (grow <= 0) return;
  c.save();
  c.translate(27 + m.sway * 2, -60 - 2 * grow);
  c.scale(1, 1 - melt * 0.8);
  if (set < 1) {
    c.save();
    c.scale(1 - set, 1);
    const wob = Math.sin(m.t * 12) * 1.4;
    live(c, (p) => { smooth(p, [[-7, 0], [-6 * grow - 1, -8 * grow], [wob - 3, -19 * grow], [wob + 3, -20 * grow], [6 * grow + 1, -9 * grow], [7, 0], [0, 3]]); lick(p, -5, 0, Math.PI / 2, 7 * grow, 1.8, 0, 0.6); lick(p, 4, 0, Math.PI / 2, 10 * grow, 1.6, 0, 0.7); }, WAX, 1.3, "#7a5c2c");
    c.restore();
  }
  if (set > 0) {
    c.scale(set * Math.cos(Math.max(0, u - 0.52) * 11), set);
    paint(c, d("M-1.8,2 L-1.8,-12 C-9,-14 -9,-25 0,-26 C9,-25 9,-14 1.8,-12 L1.8,-5 L7,-5 L7,-2 L4.6,-2 L4.6,0 L7,0 L7,3 L1.8,3 Z M0,-22 C-4.4,-21.6 -4.4,-16.4 0,-16 C4.4,-16.4 4.4,-21.6 0,-22 Z"), WAX, 1.3, "", "#7a5c2c");
    scratch(c, "M-5.4,-20 C-5,-23 -2,-24 0,-24", 1.3, "#ffffff");
  }
  if (u > 0.46 && u < 0.62) live(c, (p) => star(p, 13 * (1 - (u - 0.46) / 0.16), 13 * (1 - (u - 0.46) / 0.16), 4, 0.2, 3), "#ffffff", 0);
  c.restore();
};

// ---------------------------------------------------------------- Bon Clay
const PINK = "#f49ac4";
const bonClay: Draw = (c, m) => {
  // Two and a half turns, slowing as his arms come down
  const u = m.act, spin = u ? soft((u - 0.14) / 0.66) * TAU * 3 : 0, up = Math.max(hold(u, 0.16, 0.84), m.joy), face = Math.cos(spin), back = face < 0;
  const thin = Math.sign(face || 1) * Math.max(0.24, Math.abs(face)), rise = up * 5;
  c.save();
  c.translate(0, -rise);
  c.scale(thin, 1);
  const swirl = Math.min(1, Math.abs(Math.sin(spin)) + up * 0.25);
  // One leg is planted on the point, the other drawn up to the knee
  tube(c, [[4, -36], [mix(8, 24, up), mix(-18, -33, up)], [mix(8, 4, up), mix(-4, -20, up)]], 6.4, "#f8f3f0", "", "#d9c8d8");
  shape(c, up > 0.4 ? "M1,-24 C5,-25 9,-22 8,-19 L-2,-13 C-4,-15 -2,-21 1,-24 Z" : "M4,-7 C9,-8 16,-3 17,0 C13,2 7,1 4,0 Z", PINK, 1.2);
  tube(c, [[-4, -36], [-7 - m.sway * 2 * (1 - up), -18], [mix(-8, -1, up), -4]], 6.4, "#f8f3f0", "", "#d9c8d8");
  shape(c, up > 0.4 ? "M-4,-7 L2,-7 L0.6,4.6 L-2.4,4.6 Z" : "M-4,-7 C-9,-8 -16,-3 -17,0 C-13,2 -7,1 -4,0 Z", PINK, 1.2);
  c.translate(m.sway * 2 * (1 - up), -m.breath * 0.7);
  const flare = 6 * swirl;
  live(c, (p) => smooth(p, [[-13, -62], [-17 - flare, -44], [-21 - flare * 2, -26], [-9, -23 + flare * 0.3], [0, -27], [9, -23 + flare * 0.3], [21 + flare * 2, -26], [17 + flare, -44], [13, -62], [0, -66]]), PINK);
  live(c, (p) => smooth(p, [[4, -60], [8, -44], [8, -27], [18 + flare * 1.6, -28], [15 + flare, -44], [12, -60]]), "#d9709f", 0);
  if (!back) {
    shape(c, "M-7,-62 L0,-40 L7,-62 Z", "#ffffff", 1.1);
    scratch(c, "M0,-40 L0,-28", 1.2, "#8f3f68");
  } else {
    // "Okama Way" on his back, as near as the size allows
    scratch(c, "M-6,-54 L6,-54 M0,-58 L0,-34 M-5,-46 L5,-46 M-6,-36 L6,-36 M-4,-42 L4,-42", 2, "#3b1230");
  }
  for (const s of [-1, 1]) {
    // A swan off each shoulder, bobbing a beat behind him
    const nod = Math.sin(m.t * 2.4 + s) * 2 + up * 5;
    const tip: V = [s * (25 + up * 5), -80 - nod];
    tube(c, [[s * 13, -60], [s * (31 + up * 3), -62], tip], 4.6, "#ffffff", "", "#c9d6ee");
    live(c, (p) => p.ellipse(tip[0], tip[1], 4.8, 3.8, 0, 0, TAU), "#ffffff", 1.2);
    live(c, (p) => poly(p, [[tip[0] + s * 3, tip[1] - 2], [tip[0] + s * 11, tip[1] + 1.4], [tip[0] + s * 3, tip[1] + 2.4]]), "#ffb52e", 1);
    c.fillStyle = ink;
    c.fillRect(tip[0] + s * 0.4 - 0.7, tip[1] - 1.8, 1.5, 1.8);
    const palm: V = [s * mix(17, 8, up), mix(-36, -112, up)];
    tube(c, [[s * 12, -58], [s * mix(23, 33, up), mix(-47, -88, up)], palm], 6.6, PINK, "", "#d9709f");
    hand(c, palm, s > 0 ? mix(1.4, -2.2, up) : mix(1.7, -0.9, up), SKIN, 0.5, 0.86);
  }
  live(c, (p) => { for (let k = -3; k <= 3; k++) puff(p, k * 3.6, -63 + Math.abs(k) * 0.9 + (k % 2), 3.8); }, "#ffffff", 1.2);
  head(c, m, 0, -78, () => {
    shape(c, "M-12,-6 C-14,6 -8,14 0,15 C8,14 14,6 12,-6 C9,-16 -9,-16 -12,-6 Z", SKIN);
    if (back) return shape(c, "M-13,3 C-17,-22 17,-22 13,3 C8,9 -8,9 -13,3 Z", "#221824");
    flat(c, "M5,-12 C12,-8 11,2 9,7 C7,12 3,15 0,15 C7,8 8,-3 5,-12 Z", "#e0a27a88");
    const L = m.look * 4;
    c.save();
    c.translate(L, 0);
    flat(c, "M-10,-6 C-6,-9 -2,-7 -1.6,-1 C-5,-3 -8,-3 -10,-1 Z M10,-6 C6,-9 2,-7 1.6,-1 C5,-3 8,-3 10,-1 Z", "#58a4e6");
    eye(c, -5.4, 0, 3.5, 3.6, m);
    eye(c, 5.4, 0, 3.5, 3.6, m);
    // Lashes at the outer corners
    scratch(c, "M-9,-2 L-12.4,-4.4 M-9.2,0 L-12.8,-0.6 M-8.6,2 L-11.6,3.4 M9,-2 L12.4,-4.4 M9.2,0 L12.8,-0.6 M8.6,2 L11.6,3.4", 1.2);
    scratch(c, "M-8,-9 Q-5,-11 -2,-8 M8,-9 Q5,-11 2,-8", 1.4);
    mouth(c, 0, 8, 6, Math.max(m.speech, m.joy, up * 0.7), "#d1305c");
    c.restore();
    shape(c, "M-13,-3 C-18,-20 -7,-24 0,-22 C8,-24 18,-20 13,-3 C12,-9 9,-13 4,-13 L0,-10 L-4,-13 C-9,-13 -12,-9 -13,-3 Z", "#221824");
    scratch(c, "M-9,-16 C-6,-20 -2,-19 0,-18", 1.4, "#6b5570");
  });
  c.restore();
  // The coat leaves its colour in the air
  if (up > 0.3 && swirl > 0.3) {
    c.save();
    c.globalAlpha *= 0.55 * up;
    c.translate(0, -34 - rise);
    live(c, (p) => { crescent(p, 36, 8, 0.4 + spin, 2.6 + spin, 3.4, 1.6); crescent(p, 29, 6, 3.4 + spin, 5.4 + spin, 2.6, 1.6); }, "#ffd3e8", 0);
    c.restore();
  }
};

// ---------------------------------------------------------------- Inazuma
const FLAME = "#f28a2e", MILK = "#f7f2ea";
const inazuma: Draw = (c, m) => {
  const u = m.act, up = hold(u, 0.16, 0.86);
  for (const [s, fill] of [[-1, MILK], [1, FLAME]] as const) {
    const lift = m.air * 12;
    tube(c, [[s * 4 + m.sway * 2, -36], [s * (8 + Math.max(0, m.sway * s) * 3), -18 - lift * 0.5], [s * 8, -4 - lift]], 8, fill, "", "#2a14283a");
    c.save();
    c.translate(s * 8, -lift);
    c.scale(s, 1);
    shape(c, SHOE, s < 0 ? FLAME : MILK);
    c.restore();
  }
  trunk(c, m, () => {
    const hem = Math.sin(m.t * 1.6) * 2;
    // A coat of two halves, each the colour the other is not
    shape(c, "M0,-64 C-8,-65 -13,-62 -14,-58 L-20,-20 L0,-24 Z", FLAME);
    shape(c, "M0,-64 C8,-65 13,-62 14,-58 L20,-20 L0,-24 Z", MILK);
    live(c, (p) => poly(p, [[-20, -21], [-24 + hem, -9], [-7, -14], [0, -25]]), "#cf6a1c", 1.2);
    live(c, (p) => poly(p, [[20, -21], [24 + hem, -9], [7, -14], [0, -25]]), "#d3cbd0", 1.2);
    scratch(c, "M0,-60 L0,-26 M-6,-52 L-6,-49 M6,-52 L6,-49 M-6,-42 L-6,-39 M6,-42 L6,-39", 1.4);
    const cheer = m.joy;
    // Glass in the left hand, and not a drop spilled
    const glass: V = [-22 - up * 3, -50 - cheer * 34 - m.breath];
    tube(c, [[-13, -57], [-25, mix(-44, -62, cheer)], glass], 7, FLAME, "", "#cf6a1c");
    c.save();
    c.translate(glass[0], glass[1] - 3);
    c.rotate(-m.sway * 0.06);
    scratch(c, "M0,2 L0,-7", 1.5, "#dfeaf6");
    paint(c, d("M-5,-17 C-5.6,-9 -2,-7 0,-7 C2,-7 5.6,-9 5,-17 Z"), "#e8f4ff70", 0.9, "", "#dfeaf6");
    live(c, (p) => poly(p, [[-4.8, -13 + m.sway], [4.8, -13 - m.sway], [3, -8.6], [0, -7.4], [-3, -8.6]]), "#b3203c", 0);
    c.restore();
    hand(c, glass, -1.2, SKIN, 0, 0.86);
    const wrist: V = [mix(21, 27, up), mix(-38, -62, Math.max(up, cheer))];
    tube(c, [[13, -57], [26, mix(-48, -47, up)], wrist], 7, MILK, "", "#cfc6cc");
    if (up < 0.35) hand(c, wrist, 1.2, SKIN, cheer, 0.86);
    head(c, m, 0, -78, () => {
      shape(c, "M-15,4 C-20,-18 -10,-25 0,-24 L0,8 L-13,10 Z", FLAME);
      shape(c, "M15,4 C20,-18 10,-25 0,-24 L0,8 L13,10 Z", MILK);
      shape(c, "M-10,-6 C-12,5 -7,13 0,15 C7,13 12,5 10,-6 C8,-14 -8,-14 -10,-6 Z", SKIN);
      c.save();
      c.translate(m.look * 3.4, 0);
      // Dark glasses never blink, so the brows do the work
      shape(c, "M-10,-3 L-1,-2 C-1.6,4 -8.6,5 -10,-3 Z M10,-3 L1,-2 C1.6,4 8.6,5 10,-3 Z", "#2a2036", 1.1);
      scratchAt(c, m.look * 2, 0, "M-7.6,1 L-5.8,-1.8 M3,1.4 L5,-1.6", 1.2, "#c9d6ff");
      scratchAt(c, 0, -m.blink * 1.6 - up, "M-9,-6.4 L-2.4,-5.4 M9,-6.4 L2.4,-5.4", 1.4);
      mouth(c, 0, 8.4, 4, Math.max(m.speech, m.joy * 0.8));
      c.restore();
      shape(c, "M-15,-1 C-17,-20 -8,-25 0,-24 C-1,-17 -4,-12 -15,-1 Z", FLAME);
      shape(c, "M15,-1 C17,-20 8,-25 0,-24 C1,-17 4,-12 15,-1 Z", MILK);
      scratch(c, "M-10,-16 C-8,-20 -5,-21 -3,-21", 1.4, "#ffc88a");
    });
  });
};
/** Choki Choki: the hand opens into shears. Three snips, and the air stays cut. */
const inazumaFront: Draw = (c, m) => {
  const up = hold(m.act, 0.16, 0.86);
  if (up < 0.35) return;
  const u = m.act, snip = u > 0.24 && u < 0.78 ? (u - 0.24) / 0.18 : 0, gape = snip ? Math.abs(Math.cos((snip % 1) * Math.PI)) : 1;
  c.save();
  c.translate(27 + m.sway * 2, -62);
  c.rotate(-0.95);
  for (const s of [-1, 1]) {
    c.save();
    c.rotate(s * (0.06 + gape * 0.5));
    c.scale(up, s * up);
    shape(c, "M-3,1 C4,-4 24,-7 45,-1 C30,2 14,4 0,5 Z", "#dfe8f4");
    flat(c, "M6,1.4 C18,1 32,0.6 45,-1 C30,2 14,4 4,4.6 Z", "#8c9cba");
    scratch(c, "M6,-2 C16,-4.6 28,-4.4 36,-2.6", 1.2, "#ffffff");
    c.restore();
  }
  live(c, (p) => puff(p, 0, 0, 3.6), "#f2b63c", 1.2);
  if (snip && gape < 0.45) live(c, (p) => { lick(p, 44, 0, 0, 26, 1.8, 0, 0.3); lick(p, 40, -5, -0.4, 13, 1.3, 0, 0.3); lick(p, 40, 5, 0.4, 13, 1.3, 0, 0.3); }, "#ffffff", 0);
  c.restore();
};

// ---------------------------------------------------------------- Ivankov
const PLUM = "#6d3bb0";
const ivankov: Draw = (c, m) => {
  const u = m.act, wind = soft(u / 0.3) * (1 - soft((u - 0.3) / 0.05)), blow = u > 0.33 ? Math.exp(-(u - 0.33) * 12) : 0;
  const swing = Math.sin(m.t * 1.5) * 3;
  live(c, (p) => smooth(p, [[-15, -48], [-27, -28], [-31 + swing, -4], [-14, -1], [0, -6], [14, -1], [31 + swing, -4], [27, -28], [15, -48]]), "#8c1f3f");
  live(c, (p) => smooth(p, [[-8, -40], [-12, -10], [0, -8], [12, -10], [8, -40]]), "#4c0f28", 0);
  legs(c, m, { hip: 27, wide: 9, w: 7, fill: "#f0b98e", shoe: "M-4,-9 C0,-10 3,-8 5,-4 C10,-2 11,1 8,1 L2,1 L1,-1 L-2,1 L-5,1 Z", shoeFill: "#c2264c" });
  for (const s of [-1, 1]) scratchAt(c, s * 9 + m.sway, -16, "M-4,-7 L4,1 M4,-7 L-4,1 M-4,-1 L4,7 M4,-1 L-4,7", 0.8, "#5a1a30");
  trunk(c, m, () => {
    shape(c, "M-6,-61 H6 L8,-48 H-8Z", "#db986d");
    shape(c, "M-13,-50 C-10,-40 -13,-33 -12,-26 L0,-20 L12,-26 C13,-33 10,-40 13,-50 Z", "#c2264c");
    scratch(c, "M-4,-46 L4,-40 M4,-46 L-4,-40 M-4,-38 L4,-32 M4,-38 L-4,-32", 1.2, "#ffd35a");
    const cheer = Math.max(m.joy, blow * 0.6);
    tube(c, [[-14, -48], [-28, mix(-40, -52, cheer)], [mix(-17, -34, cheer), mix(-30, -66, cheer)]], 7, "#f0b98e", "", "#d99564");
    hand(c, [mix(-16, -35, cheer), mix(-29, -69, cheer)], mix(0.6, -1.9, cheer), "#c2264c", cheer);
    // The other hand frames the eye that is about to go off
    const near = Math.max(wind, blow, m.joy);
    tube(c, [[14, -48], [30, mix(-38, -46, near)], [mix(17, 31, near), mix(-30, -64, near)]], 7, "#f0b98e", "", "#d99564");
    hand(c, [mix(16, 32, near), mix(-29, -67, near)], mix(2.4, -1.2, near), "#c2264c", near);
    c.save();
    c.translate(-blow * 5, 0);
    c.scale(1 + wind * 0.07 - blow * 0.05, 1 + wind * 0.05);
    head(c, m, 0, -79, () => {
      const L = m.look * 4;
      // More hair than prisoner
      live(c, (p) => { for (let k = 0; k < 13; k++) { const a = Math.PI * (0.84 + (k / 12) * 1.32), w = Math.sin(m.t * 1.9 + k) * 0.9; puff(p, Math.cos(a) * (27 + w), Math.sin(a) * (24 + w) - 6, 10.5 + rnd(k) * 3); } puff(p, 0, -10, 24); }, PLUM);
      c.fillStyle = "#9a68dc";
      c.fill(path((p) => { for (let k = 1; k < 12; k += 2) { const a = Math.PI * (0.84 + (k / 12) * 1.32); crescent2(p, Math.cos(a) * 28, Math.sin(a) * 25 - 8, 7); } }));
      shape(c, "M-20,-10 C-22,8 -15,21 -7,25 C-3,28 3,28 7,25 C15,21 22,8 20,-10 C15,-25 -15,-25 -20,-10 Z", "#f6cfa8");
      flat(c, "M9,-20 C20,-12 19,6 14,16 C10,23 5,27 0,27 C11,16 14,-4 9,-20 Z", "#e0a27a88");
      shape(c, "M-15,-19 L-13,-30 L-7,-23 L0,-34 L7,-23 L13,-30 L15,-19 C8,-22 -8,-22 -15,-19 Z", "#ffcf4a", 1.2);
      live(c, (p) => puff(p, 0, -25, 2.4), "#e0324e", 0.9);
      c.save();
      c.translate(L, 0);
      flat(c, "M-18,-9 C-14,-17 -5,-15 -2,-6 C-7,-9 -13,-9 -17,-3 Z M18,-9 C14,-17 5,-15 2,-6 C7,-9 13,-9 17,-3 Z", "#58b4d8");
      eye(c, -9, -3, 6, 5.4, m, "#3a1c5c");
      lashes(c, -9, -3, -1, 0);
      winker(c, m, wind, blow);
      scratch(c, "M-1,3 C-3,7 -2,8.4 0,8.4 C2,8.4 3,7 1,3", 1.3);
      mouth(c, 0, 14, 10, Math.max(m.speech, m.joy, wind * 0.25, blow * 0.9), "#d4274f");
      if (Math.max(m.speech, m.joy, wind, blow) < 0.12) shape(c, "M-10,13 C-6,8 -2,10 0,11 C2,10 6,8 10,13 C6,20 -6,20 -10,13 Z", "#d4274f", 1);
      c.restore();
    }, 1);
    c.restore();
  });
};
const crescent2 = (p: Path2D, x: number, y: number, r: number) => p.addPath(path((q) => crescent(q, r, r, -2.7, -0.7, r * 0.3)), new DOMMatrix([1, 0, 0, 1, x, y]));
function lashes(c: Pen, x: number, y: number, s: number, shut: number) {
  live(c, (p) => { for (let k = 0; k < 4; k++) lick(p, x + s * (6 - k * 2.2), y + mix(-3 - k * 1.1, 2 + k * 0.7, shut), mix(-0.5 - k * 0.32, 0.4 + k * 0.3, shut) * 1 + (s < 0 ? Math.PI - 2 * mix(-0.5 - k * 0.32, 0.4 + k * 0.3, shut) : 0), 8 - k, 1.4, 0, 0.3); }, ink, 0);
}
/** The Death Wink: a lid that swells until it is most of the face, and then comes down. */
function winker(c: Pen, m: Mood, wind: number, blow: number) {
  const k = 1 + wind * 0.75 + blow * 0.45;
  c.save();
  c.translate(9, -3);
  c.scale(k, k);
  if (blow > 0.12) {
    live(c, (p) => p.ellipse(0, 0, 6, 4.6, 0, 0, TAU), "#58b4d8", 1);
    scratch(c, "M-6,1.4 Q0,5.4 6,1.4", 1.6);
    lashes(c, 0, 0, 1, 1);
  } else {
    eye(c, 0, 0, 6, 5.4, m, "#3a1c5c");
    lashes(c, 0, 0, 1, 0);
  }
  c.restore();
}
/** The blast off the eyelid. */
const ivankovFront: Draw = (c, m) => {
  const v = (m.act - 0.33) / 0.24;
  if (m.act < 0.33 || v > 1) return;
  const w = 1 - v, out = 1 - (1 - v) ** 3;
  c.save();
  c.translate(16, -84);
  live(c, (p) => {
    for (const [r, k] of [[46, 1], [30, 0.6]] as const) p.addPath(path((q) => crescent(q, 8 + r * out, 12 + r * 0.9 * out, -0.85, 0.85, 8 * w * k, 1)), new DOMMatrix([1, 0, 0, 1, 26 * out, 0]));
    for (let k = -2; k <= 2; k++) lick(p, 14 + 34 * out, k * 9 * (0.6 + out), k * 0.22, 30 * w, 2.4 * w, 0, 0.3);
  }, "#ffe1f0", 1.3 * w + 0.2, "#c22a78");
  c.restore();
};

// ---------------------------------------------------------------- Jinbe
const SEA = "#5f93c4", SEA_DARK = "#3f6b9e";
/** Even turns bow from the waist, odd ones settle into the stance that moves the water. */
const bowing = (m: Mood) => Math.floor(m.t / PERIOD) % 2 === 0;
const jinbe: Draw = (c, m) => {
  const up = hold(m.act, 0.2, 0.78), bow = m.act && bowing(m) ? up : 0, stance = m.act && !bowing(m) ? up : 0;
  const drop = stance * 5;
  for (const s of [-1, 1]) {
    const lift = m.air * 10;
    live(c, (p) => smooth(p, [[s * 2, -34 + drop], [s * (17 + stance * 7), -32 + drop], [s * (20 + stance * 10), -7 - lift], [s * (8 + stance * 8), -5 - lift], [s * 2, -20 + drop]]), "#2f2c4c");
    c.save();
    c.translate(s * (14 + stance * 8), -lift);
    c.scale(s, 1);
    shape(c, "M-8,-5 C-2,-8 6,-6 9,-2 L9,1 L-8,1 Z", SEA, 1.3);
    scratch(c, "M-7,-1 L0,-6 L6,-3", 1.4, "#e7d6a8");
    c.restore();
  }
  c.save();
  c.translate(m.sway * 2, -m.breath * 0.8 + drop + bow * 4);
  const arm = (s: number) => {
    const cheer = m.joy, push = stance * Math.sin(unit((m.act - 0.2) / 0.5) * Math.PI);
    const at: V = [s * (mix(mix(24, 17, bow), 30, cheer) + stance * 5 + push * 6), mix(mix(-34, -30, bow), -84, cheer) - stance * 20];
    tube(c, [[s * 21, -61 + bow * 8], [s * (34 + stance * 4), mix(-46, -60, cheer)], at], 10.5, SEA, "", SEA_DARK);
    live(c, (p) => smooth(p, [[s * 13, -69 + bow * 9], [s * 27, -65 + bow * 9], [s * 36, mix(-48, -64, cheer)], [s * 25, mix(-44, -50, cheer)], [s * 14, -52]]), "#a8322e");
    hand(c, at, stance ? (s > 0 ? -0.6 : Math.PI + 0.6) : cheer > 0.4 ? -Math.PI / 2 : Math.PI / 2, SEA, Math.max(stance, cheer * 0.2), 1.25);
  };
  arm(-1);
  shape(c, "M-22,-66 C-27,-50 -24,-36 -20,-28 L20,-28 C24,-36 27,-50 22,-66 C10,-73 -10,-73 -22,-66 Z", "#a8322e");
  flat(c, "M-10,-68 L1,-36 L12,-68 Z", SEA);
  // The sun over his heart
  c.save();
  c.translate(0.6, -56);
  live(c, (p) => star(p, 5.4, 5.4, 8, 0.6, 2), "#d9433a", 0);
  c.restore();
  flat(c, "M10,-68 C22,-64 25,-50 20,-28 L10,-28 C16,-42 16,-56 10,-68 Z", "#7a1e24");
  scratch(c, "M-10,-69 L1,-36 L12,-69", 3.4, ink);
  scratch(c, "M-10,-69 L1,-36 L12,-69", 1.8, "#f2e3c0");
  live(c, (p) => { p.roundRect(-23, -38, 46, 7.4, 3); }, "#f2e3c0", 1.3);
  scratch(c, "M-14,-37 L-10,-32 M-6,-37 L-2,-32 M3,-37 L7,-32 M12,-37 L16,-32", 1.2, "#b39a68");
  arm(1);
  c.translate(m.look * 1.4, -79 + bow * 17);
  c.rotate(m.look * 0.04 + m.tilt * 0.07);
  c.translate(0, 2.4);
  c.scale(0.88, 0.88 * (1 - bow * 0.18));
  const L = m.look * 3.4;
  live(c, (p) => smooth(p, [[-6, -17], [-9, -29], [-2, -34 + m.sway], [6, -31], [6, -17]]), "#1c1824");
  shape(c, "M-19,2 C-21,-20 21,-20 19,2 C23,14 17,24 9,21 L-9,21 C-17,24 -23,14 -19,2 Z", "#1c1824");
  shape(c, "M-15,-5 C-18,8 -13,18 0,19 C13,18 18,8 15,-5 C11,-16 -11,-16 -15,-5 Z", SEA);
  flat(c, "M6,-13 C15,-9 16,4 12,11 C9,16 5,19 0,19 C9,9 10,-3 6,-13 Z", "#3f6b9e90");
  c.save();
  c.translate(L, 0);
  if (bow > 0.5) scratch(c, "M-10,0 Q-6,2.4 -3,0 M10,0 Q6,2.4 3,0", 1.6);
  else {
    eye(c, -6.4, -1, 3.8, 3, m);
    eye(c, 6.4, -1, 3.8, 3, m);
  }
  live(c, (p) => { lick(p, -2, -5, Math.PI + 0.22, 11, 2.2, 0, 0.3); lick(p, 2, -5, -0.22, 11, 2.2, 0, 0.3); }, "#1c1824", 0);
  scratch(c, "M-2.4,4.6 C-1,6 1,6 2.4,4.6", 1.4);
  mouth(c, 0, 11, 8, Math.max(m.speech, m.joy, stance * 0.55));
  shape(c, "M-8,11 L-6,3.6 L-4,11 Z M8,11 L6,3.6 L4,11 Z", "#fffbe8", 1);
  c.restore();
  // One pale lock through the black
  shape(c, "M-3,-18 L4,-17 L0,-9 L5,-9 L-3,1 L-1,-6 L-6,-7 Z", "#ffd35a", 1);
  c.restore();
};
/** Water drawn out of the air between his palms. */
const jinbeFront: Draw = (c, m) => {
  if (!m.act || bowing(m)) return;
  const up = hold(m.act, 0.26, 0.8), a = m.t * 3.4;
  if (up < 0.05) return;
  c.save();
  c.translate(m.sway * 2, -52);
  c.scale(up, up);
  live(c, (p) => { for (let k = 0; k < 3; k++) crescent(p, 38 - k * 3, 13 - k * 2, a + k * 2.1, a + k * 2.1 + 1.7, 6, 1.7); }, "#7fd4f6", 1.2, "#154a80");
  live(c, (p) => { for (let k = 0; k < 3; k++) crescent(p, 37 - k * 3, 12.4 - k * 2, a + 0.5 + k * 2.1, a + k * 2.1 + 1.6, 2.4, 1.7); for (let k = 0; k < 5; k++) puff(p, Math.cos(a * 1.3 + k * 1.3) * 42, Math.sin(a * 1.3 + k * 1.3) * 18 - 6, 1.6 + rnd(k)); }, "#eafcff", 0);
  c.restore();
};

// ---------------------------------------------------------------- the cast
const cast: Record<Ally, { draw: Draw; front?: Draw; size: number }> = {
  Buggy: { draw: buggy, front: buggyFront, size: 0.98 },
  "Mr. 3": { draw: mr3, front: mr3Front, size: 0.92 },
  "Bon Clay": { draw: bonClay, size: 1 },
  Inazuma: { draw: inazuma, front: inazumaFront, size: 1.02 },
  Ivankov: { draw: ivankov, front: ivankovFront, size: 1.16 },
  Jinbe: { draw: jinbe, front: jinbeFront, size: 1.16 },
};
export const crew = Object.keys(cast) as Ally[];
const PERIOD = 5.4, GESTURE = 2.4;
/** With reduced motion each gesture only begins, slowly, and is taken back. Nothing spins or flashes before these points. */
const HINT: Record<Ally, number> = { Buggy: 0.36, "Mr. 3": 0.37, "Bon Clay": 0.13, Inazuma: 0.23, Ivankov: 0.27, Jinbe: 0.26 };
const SLOW = 5.2, REST = 3.6;

export type Scene = {
  /** Which way the hero is, -1 to 1, and how much that matters. */
  look: number;
  near: number;
  joy?: number;
  speech?: number;
  air?: number;
  /** Forces the gesture to this point. */
  act?: number;
  still?: boolean;
};
function moodOf(who: Ally, t: number, s: Scene): Mood {
  const seed = crew.indexOf(who) * 1.37, now = t + seed * 1.9, k = s.still ? 0.6 : 1;
  const since = now % PERIOD, wander = Math.sin(now * 0.43) * Math.sin(now * 0.19 + 2);
  // Two quick blinks now and then, never on a beat you can count
  const shut = (now + Math.sin(now * 0.3)) % 3.3, blink = shut < 0.15 || (shut > 0.24 && shut < 0.36 && Math.floor(now / 3.3) % 3 === 0) ? 1 : 0;
  return {
    t: now,
    breath: Math.sin(now * 2.1) * k,
    sway: Math.sin(now * 0.72 + seed) * k,
    look: mix(wander, s.look, s.near),
    tilt: Math.sin(now * 0.9 + seed) * 0.6 * k,
    blink,
    act: s.act ?? (s.joy ? 0 : s.still ? HINT[who] * Math.sin(unit((now % (SLOW + REST)) / SLOW) * Math.PI) ** 2 : since < GESTURE ? Math.max(0.001, since / GESTURE) : 0),
    calm: !!s.still,
    speech: s.speech ?? 0,
    joy: s.joy ?? 0,
    air: s.air ?? 0,
  };
}

/** One figure, feet at (x, y). `front` draws only what reaches out past the bars. */
export function drawAlly(c: Pen, who: Ally, x: number, y: number, height: number, t: number, s: Scene, layer: "body" | "front" | "both" = "both") {
  const { draw, front, size } = cast[who], m = moodOf(who, t, s), k = (height / 100) * size;
  c.save();
  c.translate(x, y);
  if (layer !== "front" && m.air < 0.98) pool(c, 0, 0, height * 0.36 * size * (1 - m.air * 0.4), height * 0.075, "#04020cd8");
  c.scale(k, k);
  if (layer !== "front") draw(c, m);
  if (layer !== "body") front?.(c, m);
  c.restore();
}

// ---------------------------------------------------------------- freedom
type Freed = { who: Ally; x: number; y: number; at: number };
type Watch = { seen: Map<Ally, { x: number; y: number; at: number }>; freed: Freed[] };
const watches = new WeakMap<Run, Watch>();
const watch = (g: Run) => {
  let w = watches.get(g);
  if (!w) watches.set(g, (w = { seen: new Map(), freed: [] }));
  return w;
};
const toward = (g: Run, x: number, y: number) => ({ look: clamp((g.x - x) / 110, -1, 1), near: soft((430 - Math.hypot(g.x - x, g.y - y)) / 200) });

/** An ally still waiting. `bars` draws the cage between the body and whatever slips through it. */
export function drawCaptive(c: Pen, g: Run, who: Ally, x: number, y: number, reduce: boolean, bars?: () => void) {
  watch(g).seen.set(who, { x, y, at: g.time });
  const s = { ...toward(g, x, y), still: reduce }, height = bars ? 76 : 92;
  drawAlly(c, who, x, y, height, g.time, s, bars ? "body" : "both");
  if (!bars) return;
  bars();
  drawAlly(c, who, x, y, height, g.time, s, "front");
}

const CHEER = 1.5, GONE = 2.3;
/** The moment after: the bars fly off, a cheer, and up and away. Ivankov keeps the stage. */
export function drawFreed(c: Pen, g: Run, reduce: boolean, cage: (x: number, y: number) => void) {
  const w = watch(g);
  drawHost(c, g, reduce);
  for (const [who, was] of w.seen) {
    if (!g.has(who) || g.time - was.at < 1e-6) continue;
    w.seen.delete(who);
    if (g.time - was.at < 0.25) w.freed.push({ who, x: was.x, y: was.y, at: g.time });
  }
  w.freed = w.freed.filter((f) => g.time - f.at < GONE && g.time >= f.at);
  for (const f of w.freed) {
    if (f.who === "Ivankov") continue;
    const age = g.time - f.at, leap = soft((age - CHEER) / (GONE - CHEER)), dir = f.x > g.x ? 1 : -1;
    openCage(c, f, age, reduce, cage);
    const hop = reduce ? 0 : Math.abs(Math.sin(Math.max(0, age - 0.2) * 7)) * 13 * (age < CHEER ? 1 : 0);
    c.save();
    c.globalAlpha *= 1 - unit((age - GONE + 0.18) / 0.18);
    figure(c, f.who, f.x + dir * leap * 190, f.y - hop - Math.sin(leap * 1.9) * 210, 76, g, age, leap, hop / 13);
    c.restore();
  }
}
/** Crouch, spring, and stretch along the leap. */
function figure(c: Pen, who: Ally, x: number, y: number, height: number, g: Run, age: number, leap: number, air: number) {
  const dip = age < 0.2 ? Math.sin((age / 0.2) * Math.PI) : age > CHEER - 0.16 && leap < 0.02 ? 1 : 0;
  c.save();
  c.translate(x, y);
  c.scale(1 + dip * 0.12, 1 - dip * 0.16 + Math.sin(leap * Math.PI) * 0.12);
  drawAlly(c, who, 0, 0, height, g.time, { ...toward(g, x, y), joy: soft((age - 0.12) / 0.2), air: Math.max(leap > 0.02 ? 1 : 0, air) });
  c.restore();
}
function openCage(c: Pen, f: Freed, age: number, reduce: boolean, cage: (x: number, y: number) => void) {
  const u = unit(age / 0.55);
  if (u >= 1) return;
  c.save();
  c.globalAlpha *= 1 - soft((u - 0.45) / 0.55);
  c.translate(f.x, f.y - (reduce ? 0 : 150 * (1 - (1 - u) ** 2)));
  if (!reduce) c.rotate(u * 0.5);
  cage(0, 0);
  c.restore();
  const w = 1 - unit(age / 0.3);
  if (w > 0) {
    c.save();
    c.translate(f.x, f.y - 4);
    cloud(c, [-2, -1, 1, 2].map((k) => [k * 20 * (1.4 - w * 0.6), -2, (9 - Math.abs(k) * 2) * w] as const), 1.4);
    c.translate(0, -60);
    live(c, (p) => { for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + 0.2; lick(p, Math.cos(a) * 62 * (1.3 - w * 0.5), Math.sin(a) * 66 * (1.3 - w * 0.5), a, 30 * w, 3 * w, 0, 0.3); } }, "#fff3c4", 0);
    c.restore();
  }
}
const stage = world.items.find((i) => i.id === "Ivankov");
/** Ivankov after the talk is done: the show goes on. */
function drawHost(c: Pen, g: Run, reduce: boolean) {
  if (!stage || !g.has("Ivankov") || Math.hypot(stage.x - g.x, stage.y - g.y) > 1500) return;
  const { x, y } = stage;
  const f = watch(g).freed.find((k) => k.who === "Ivankov"), age = f ? g.time - f.at : 9;
  drawAlly(c, "Ivankov", x, y, 92, g.time, { ...toward(g, x, y), still: reduce, joy: age < 1.6 ? hold(age / 1.6) : 0 });
}

/** Freed friends turn up again beside the snails further on, so a rescue is somebody you meet and not a tally. */
const camps: readonly (readonly [string, Ally, number])[] = [
  ["cell2B", "Buggy", -112], ["cell3", "Mr. 3", -150], ["cell4", "Bon Clay", -150], ["cell5", "Inazuma", 150],
  ["cell6B", "Jinbe", -160], ["cell7", "Bon Clay", 150], ["cell8", "Buggy", 150], ["cell8B", "Mr. 3", -150], ["cell9", "Jinbe", -150],
];
export function drawCamps(c: Pen, g: Run, snails: readonly { id: string; x: number; y: number }[], reduce: boolean) {
  for (const [cell, who, dx] of camps) {
    if (!g.has(who)) continue;
    const snail = snails.find((s) => s.id === cell);
    if (!snail || Math.hypot(snail.x - g.x, snail.y - g.y) > 1300) continue;
    const x = snail.x + dx, close = Math.abs(g.x - x) < 90 && Math.abs(g.y - snail.y) < 60;
    drawAlly(c, who, x, snail.y, 76, g.time, { ...toward(g, x, snail.y), still: reduce, joy: close ? 0.55 : 0 });
  }
}

const BIG = 74;
// Bon Clay has slipped away to the control room by the time the ship comes alongside.
export const boards = (g: Run, name: Ally) => name !== "Bon Clay" && g.has(name);
/** The pier at the end: everyone cheers, then one after another they jump for the ship. */
export function drawBoarding(c: Pen, g: Run, spots: V[], reduce: boolean) {
  const t = sceneTime(g);
  spots.forEach(([x, y], i) => {
    if (!boards(g, crew[i])) return;
    const go = crewGo(i), leap = unit((t - go) / FLIGHT);
    // From here on the ship carries them
    if (leap >= 1) return;
    const [dx, dy] = seat(g, i), k = mix(1, FAR, leap);
    const hop = reduce || leap ? 0 : Math.abs(Math.sin(t * 6.4 + i * 0.9)) * (i === 5 ? 6 : 12), dip = t > go - 0.12 && !leap ? 1 : 0;
    c.save();
    c.translate(mix(x, dx, leap), mix(y, dy, leap) - hop - Math.sin(leap * Math.PI) * (118 + (i % 3) * 16));
    c.scale(k * (1 + dip * 0.12), k * (1 - dip * 0.16 + Math.sin(leap * Math.PI) * 0.08));
    drawAlly(c, crew[i], 0, 0, BIG, 40 + t, { look: 0.9, near: 1, joy: soft((t - 0.1 * i) / 0.2), air: leap ? 1 : hop / 14, still: reduce });
    c.restore();
  });
}
/** Everyone who has landed, on deck behind the rail and cheering all the way out. */
export function drawCrewAboard(c: Pen, g: Run, reduce: boolean) {
  const t = sceneTime(g);
  for (let i = 0; i < 6; i++) {
    if (!boards(g, crew[i])) continue;
    const age = t - crewGo(i) - FLIGHT;
    if (age < 0) continue;
    const [x, y] = seat(g, i), squash = Math.exp(-age * 14) * Math.cos(age * 30) * 0.2, hop = reduce || age < 0.16 ? 0 : Math.abs(Math.sin(t * 6.4 + i * 1.3)) * (i === 5 ? 5 : 9);
    c.save();
    c.translate(x, y - hop);
    c.scale(FAR * (1 + squash), FAR * (1 - squash));
    drawAlly(c, crew[i], 0, 0, BIG, 40 + t, { look: i < 3 ? 0.9 : 0.5, near: 1, joy: 1, air: hop / 12, still: reduce });
    c.restore();
  }
}
