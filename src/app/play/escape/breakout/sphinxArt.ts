import type { Pen } from "../cel";
import { pool } from "../prisonArt";
import { lit } from "./allyArt";
import { clamp, type Run } from "./run";
import { cloud, lick, paint, path, poly, puff, rnd, smooth, TAU, tone, unit, type V } from "./shotArt";

/*
 * The Sphinx of Level 2: a winged lion with a dark, almost human face and a scar over one eye,
 * who shouts the names of noodle dishes. Drawn as a jointed puppet, in world units, facing
 * right with its soles at y = 0. Each leg is solved from hip to paw, so the paws grip the
 * bridge while the back rolls above them.
 */
const FUR = "#c98f45", FUR_DARK = "#8f5a2a", BELLY = "#e6bd7c", MANE = "#4a2218", MANE_LIT = "#7a3b24";
const FACE = "#6b4234", FACE_LIT = "#8d5c46", FACE_DARK = "#44251f", ink = "#120a12";
const LINE = 2.45;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const soft = (k: number) => { const u = unit(k); return u * u * (3 - 2 * u); };
const live = (c: Pen, make: (p: Path2D) => void, fill: string, line = LINE, edge = ink) =>
  (line === LINE ? lit(c, path(make), fill, line, edge, 7) : paint(c, path(make), fill, line * 0.8, "", edge));

type Paw = { x: number; y: number };
type Pose = {
  /** Body: height of the back, forward pitch, stretch. */
  y: number; pitch: number; long: number;
  /** Hind pair then fore pair, the far one first in each. */
  paws: [Paw, Paw, Paw, Paw];
  /** Wing angle: -1 swept down, 1 straight up. `fold` 1 lies along the back. */
  flap: number; fold: number;
  headX: number; headY: number; nod: number;
  jaw: number;
  /** Eyelids: 1 shut. */
  lid: number;
  rage: number;
  tail: number;
  breath: number;
};

// ---------------------------------------------------------------- limbs
/** Two bones from hip to paw. `fold` picks which way the knee goes. */
function knee(a: V, b: V, l1: number, l2: number, fold: number): V {
  const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.5) || 1;
  const along = (l1 * l1 - l2 * l2 + far * far) / (2 * far), off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * fold;
  const ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1);
  return [a[0] + ux * along - uy * off, a[1] + uy * along + ux * off];
}
/** A tapered bone with round ends. */
function bone(p: Path2D, a: V, b: V, wa: number, wb: number) {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]), sx = -Math.sin(t), sy = Math.cos(t);
  puff(p, a[0], a[1], wa);
  puff(p, b[0], b[1], wb);
  poly(p, [[a[0] + sx * wa, a[1] + sy * wa], [b[0] + sx * wb, b[1] + sy * wb], [b[0] - sx * wb, b[1] - sy * wb], [a[0] - sx * wa, a[1] - sy * wa]]);
}
function leg(c: Pen, hip: V, paw: Paw, fore: boolean, far: boolean) {
  const fur = far ? FUR_DARK : FUR, heel: V = [paw.x - 4, paw.y - 13];
  const bent = knee(hip, heel, fore ? 40 : 44, fore ? 42 : 44, fore ? 1 : -1), mid: V = [bent[0], Math.min(bent[1], -14)];
  live(c, (p) => { bone(p, hip, mid, fore ? 21 : 27, 13); bone(p, mid, heel, 13, 10); }, fur);
  if (!far) live(c, (p) => lick(p, mid[0] - 6, mid[1] - 2, Math.atan2(heel[1] - mid[1], heel[0] - mid[0]), 40, 5), tone(FUR, -0.2), 0);
  // The paw lies flat on the floor and hangs in the air
  const hang = Math.min(1, Math.max(0, -paw.y) / 30);
  c.save();
  c.translate(paw.x, paw.y - 9);
  c.rotate(hang * 0.7);
  for (let k = 0; k < 3; k++) live(c, (p) => lick(p, 8 + k * 4, 1.5 + k * 1.6, 0.12 + hang * 0.5, 14, 3, 2, 0.2), "#f6ead0", 1.6);
  live(c, (p) => smooth(p, [[-16, 9], [-17, -5], [-4, -13], [12, -11], [21, 0], [19, 9]]), fur);
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  for (const x of [5, 12]) { c.moveTo(x, 8); c.lineTo(x - 1.5, 0); }
  c.stroke();
  c.restore();
}

// ---------------------------------------------------------------- wings
const feather = (p: Path2D, [x, y]: V, a: number, long: number, w: number, bend: number) => {
  const dx = Math.cos(a), dy = Math.sin(a), at = (s: number, o: number): V => [x + dx * long * s - dy * (o + bend * s * s), y + dy * long * s + dx * (o + bend * s * s)];
  poly(p, [at(0, w * 0.4), at(0.4, w), at(0.8, w * 0.9), at(0.95, w * 0.5), at(1, 0), at(0.93, -w * 0.55), at(0.6, -w * 0.8), at(0, -w * 0.4)]);
};
/** Shoulder, wrist, then a fan of flight feathers that spreads on the way down. */
function wing(c: Pen, root: V, m: Pose, far: boolean, lag: number) {
  const f = clamp(m.flap - lag, -1, 1), open = 1 - m.fold;
  const arm = mix(-2.72, mix(-3.05, -1.75, (f + 1) / 2), open), long = mix(46, 74, open);
  const wrist: V = [root[0] + Math.cos(arm) * long, root[1] + Math.sin(arm) * long];
  const first = mix(2.98, mix(2.75, -1.72 + TAU, (f + 1) / 2) , open);
  const spread = mix(0.16, 1.15 + (1 - f) * 0.16, open), size = far ? 0.92 : 1;
  const [tip, mid, top] = far ? ["#8c7a72", "#a08a78", "#6d4a2c"] : ["#efe3cc", "#d9b98a", "#a8692f"];
  // Air bends the feathers back against the beat
  const drag = (f > 0 ? -1 : 1) * 9 * open;
  for (let k = 7; k >= 0; k--) {
    const s = k / 7, from: V = [mix(wrist[0], root[0] - 12, s * 0.75), mix(wrist[1], root[1] + 6, s * 0.75)];
    live(c, (p) => feather(p, from, first - spread * s, (mix(136, 74, s) - (k === 0 ? 14 : 0)) * size * mix(0.82, 1, open), 10, drag), k % 2 ? tip : tone(tip, -0.07), 2.2);
  }
  for (let k = 5; k >= 0; k--) {
    const s = k / 5, from: V = [mix(wrist[0], root[0] - 6, s * 0.8), mix(wrist[1], root[1] + 4, s * 0.8)];
    live(c, (p) => feather(p, from, first - spread * s * 0.9, mix(58, 40, s) * size, 9, drag * 0.5), mid, 2);
  }
  live(c, (p) => { bone(p, root, wrist, 14, 8.5); for (let k = 0; k < 4; k++) lick(p, mix(wrist[0], root[0], k / 4), mix(wrist[1], root[1], k / 4), first - spread * (k / 5), 24, 8, 0, 0.35); }, top, 2.4);
}

// ---------------------------------------------------------------- head
/** Locks that flow back from the face, long at the nape and short at the brow. */
function mane(c: Pen, m: Pose, t: number, front: boolean) {
  if (front) {
    // A fringe breaks the hairline
    return live(c, (p) => { for (let i = 0; i < 8; i++) lick(p, -28 + i * 9, -44 - Math.sin((i / 7) * Math.PI) * 7, Math.PI / 2 + mix(0.75, -0.55, i / 7), 17 + rnd(i + 9) * 8, 6.4, Math.sin(t * 3 + i) * 2, 0.35); }, MANE, 2);
  }
  for (const [ring, n, reach, wide, fill, line] of [[50, 15, 40, 15, MANE, LINE], [43, 13, 31, 11, "#5f2c1c", 0], [37, 11, 22, 8, MANE_LIT, 0]] as const)
    live(c, (p) => {
      p.ellipse(-4, 0, ring, ring * 1.04, 0, 0, TAU);
      for (let i = 0; i < n; i++) {
        const a = mix(0.9, 5.2, (i + (line ? 0 : 0.4)) / (n - 1)), behind = 0.5 - Math.cos(a) * 0.5;
        const wave = Math.sin(t * 3.2 - i * 0.8 + ring) * (3 + m.rage * 5) + m.breath * 2;
        // Combed toward the shoulders, whatever side of the head it grows from
        const lean = Math.atan2(Math.sin(a) * 0.9 + 0.12, Math.cos(a) - 1.05);
        lick(p, -4 + Math.cos(a) * ring * 0.8, Math.sin(a) * ring * 0.84, lean, (reach + rnd(i + ring) * 13) * (0.6 + behind * 0.75) * (1 + m.rage * 0.12), wide, wave * (Math.sin(a) > 0 ? -1 : 1) + 5, 0.3);
      }
    }, fill, line);
}
function face(c: Pen, m: Pose, t: number) {
  const open = m.jaw, drop = open * 34, r = m.rage;
  // Beard and lower jaw swing together under the skull
  live(c, (p) => { for (let i = 0; i < 6; i++) lick(p, -8 + i * 9, 34 + drop, Math.PI / 2 + (2.5 - i) * 0.09, 19 + rnd(i + 3) * 8, 8, Math.sin(t * 3 + i) * 4, 0.3); }, MANE, 2.4);
  if (open > 0.05) {
    live(c, (p) => smooth(p, [[-16, 12], [40, 12], [41, 26 + drop], [14, 36 + drop], [-15, 26 + drop]]), "#4a0f1c", 2.4);
    c.save();
    c.clip(path((p) => smooth(p, [[-16, 12], [40, 12], [41, 26 + drop], [14, 36 + drop], [-15, 26 + drop]])));
    live(c, (p) => smooth(p, [[-6, 26 + drop], [10, 15 + drop * 0.8 + Math.sin(t * 26) * 2 * open], [30, 24 + drop], [14, 40 + drop]]), "#d9606a", 0);
    c.restore();
  }
  live(c, (p) => smooth(p, [[-21, 14 + drop * 0.5], [-14, 20 + drop], [12, 25 + drop], [38, 19 + drop], [44, 12 + drop * 0.5], [43, 33 + drop], [16, 46 + drop], [-15, 36 + drop]]), FACE_DARK, 2.6);
  live(c, (p) => smooth(p, [[-13, 20 + drop], [12, 26 + drop], [37, 19 + drop], [34, 27 + drop], [12, 33 + drop], [-9, 28 + drop]]), "#b0695c", 1.8);
  const bite = unit(open * 4);
  if (open > 0.05) live(c, (p) => { for (let i = 0; i < 5; i++) lick(p, -6 + i * 9.5, 23 + drop, -Math.PI / 2, (i === 0 || i === 4 ? 15 : 8) * bite, 4, 0, 0.1); }, "#fff6e2", 1.4);
  // Skull: broad, dark, a heavy brow and a flat human nose
  live(c, (p) => smooth(p, [[-27, -24], [-16, -45], [14, -50], [38, -38], [44, -12], [45, 10], [20, 17], [-10, 18], [-28, 6]]), FACE);
  live(c, (p) => smooth(p, [[-24, -18], [-12, -40], [4, -44], [-8, -20], [-6, 12], [-22, 6]]), FACE_DARK, 0);
  live(c, (p) => smooth(p, [[14, -45], [32, -36], [36, -26], [20, -31]]), FACE_LIT, 0);
  if (open > 0.05) live(c, (p) => { for (let i = 0; i < 6; i++) lick(p, -9 + i * 9.2, 13, Math.PI / 2, (i === 0 || i === 5 ? 17 : 9) * bite, 4.2, 0, 0.1); }, "#fff6e2", 1.4);
  live(c, (p) => smooth(p, [[-14, 11], [4, 5], [16, 8], [30, 4], [43, 9], [38, 17], [14, 18 - open * 2], [-10, 18]]), "#b0695c", 1.8);
  live(c, (p) => smooth(p, [[14, -20], [23, -21], [30, -4], [36, 1], [28, 6], [12, 6], [8, 0], [14, -6]]), FACE_LIT, 2);
  c.fillStyle = ink;
  c.fill(path((p) => { p.ellipse(16, 2.4, 3, 1.8, 0, 0, TAU); p.ellipse(28, 2.4, 3, 1.8, 0, 0, TAU); }));
  for (const [x, y, w] of [[3, -15, 9], [34, -16, 7.4]] as const) {
    const shut = clamp(m.lid, 0, 1), h = 7.4 * (1 - shut);
    if (shut > 0.85) {
      c.strokeStyle = ink;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x - w, y);
      c.quadraticCurveTo(x, y + 6, x + w, y);
      c.stroke();
    } else {
      live(c, (p) => p.ellipse(x, y, w, h, 0, 0, TAU), "#ffe9a0", 2);
      c.fillStyle = "#1a0c10";
      c.beginPath();
      c.ellipse(x + 2.6, y + 0.6, 2.7 - r * 0.7, Math.min(h, 4.6), 0, 0, TAU);
      c.fill();
    }
  }
  // Brows carry the mood: sorry at rest, a black V in a rage
  live(c, (p) => { lick(p, 14, -24 + r * 5, Math.PI + mix(-0.3, 0.42, r), 27, 5.4, -3, 0.25); lick(p, 23, -25 + r * 5, mix(0.32, -0.42, r), 23, 5, 3, 0.25); }, "#1c0d10", 1.2);
  // The scar runs from brow to cheek across one eye
  c.lineCap = "round";
  c.strokeStyle = "#e6a894";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-3, -37);
  c.quadraticCurveTo(4, -20, 8, 1);
  c.moveTo(-6, -28); c.lineTo(3, -31);
  c.moveTo(2, -5); c.lineTo(10, -8);
  c.stroke();
}

// ---------------------------------------------------------------- the beast
function beast(c: Pen, m: Pose, t: number) {
  const back: V = [-66, m.y + 6], chest: V = [38, m.y + 2];
  const turn = ([x, y]: V): V => { const a = m.pitch; return [x * Math.cos(a) - (y - m.y) * Math.sin(a), m.y + x * Math.sin(a) + (y - m.y) * Math.cos(a)]; };
  const hip = turn([back[0] * m.long, back[1] + 8]), arm = turn([chest[0] * m.long, chest[1] + 12]), root = turn([2, m.y - 32]);
  wing(c, [root[0] + 16, root[1] - 2], m, true, 0.12);
  leg(c, [hip[0] + 16, hip[1]], m.paws[0], false, true);
  leg(c, [arm[0] + 12, arm[1]], m.paws[2], true, true);
  // Tail with a whip in it and a tuft at the end
  const end = turn([-88 * m.long, m.y - 6]), pts: V[] = [];
  for (let i = 0; i <= 10; i++) { const s = i / 10; pts.push([end[0] - s * 74, end[1] - 6 + Math.sin(s * 3.4 + m.tail) * 26 * s - s * s * 30]); }
  for (const [w, color] of [[13, ink], [7.5, FUR]] as const) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
  const [tx, ty] = pts[10], ta = Math.atan2(ty - pts[8][1], tx - pts[8][0]);
  live(c, (p) => { for (const k of [-1, 0, 1]) lick(p, tx - Math.cos(ta) * 6, ty - Math.sin(ta) * 6, ta + k * 0.4, 34 - Math.abs(k) * 9, 9, k * 4, 0.35); }, MANE);

  c.save();
  c.translate(0, m.y);
  c.rotate(m.pitch);
  c.scale(m.long, 1 / Math.sqrt(m.long));
  const b = m.breath * 3;
  const trunk: V[] = [[-96, -16], [-78, -36], [-30, -30 - b * 0.5], [10, -42 - b], [52, -40], [68, -8], [58, 32 + b], [16, 38 + b], [-30, 24 + b * 0.5], [-74, 32], [-98, 14]];
  live(c, (p) => smooth(p, trunk), FUR);
  live(c, (p) => smooth(p, [[-70, 26], [-30, 16], [16, 28 + b], [56, 20], [54, 33 + b], [16, 37 + b], [-30, 23]]), BELLY, 0);
  live(c, (p) => { for (let k = 0; k < 3; k++) lick(p, -26 + k * 15, -10, Math.PI / 2 + 0.2, 26 + m.breath * 3, 2, -5, 0.4); lick(p, -88, -22, 0.1, 44, 4, 5); }, tone(FUR, -0.22), 0);
  c.restore();

  leg(c, hip, m.paws[1], false, false);
  leg(c, arm, m.paws[3], true, false);
  wing(c, root, m, false, 0);
  const neck = turn([84 * m.long, m.y - 40]);
  c.save();
  c.translate(neck[0] + m.headX, neck[1] + m.headY);
  c.rotate(m.nod);
  c.scale(1.2, 1.2);
  mane(c, m, t, false);
  face(c, m, t);
  mane(c, m, t, true);
  c.restore();
}

// ---------------------------------------------------------------- moods
const stand = (t: number): Pose => ({
  y: -92, pitch: 0, long: 1,
  paws: [{ x: -52, y: 0 }, { x: -80, y: 0 }, { x: 66, y: 0 }, { x: 34, y: 0 }],
  flap: 0, fold: 1, headX: 0, headY: 0, nod: 0, jaw: 0.04, lid: 0.25, rage: 0, tail: t * 1.6, breath: Math.sin(t * 1.7),
});
/** Down on its elbows, chin on its paws, snoring. */
function asleep(t: number): Pose {
  const m = stand(t), b = Math.sin(t * 1.3);
  return { ...m, y: -46 - b * 1.6, pitch: 0.05, paws: [{ x: -34, y: 0 }, { x: -58, y: 0 }, { x: 118, y: 0 }, { x: 100, y: 0 }], headY: -8 - b * 1.4, headX: 14, nod: 0.12, jaw: 0.08 + Math.max(0, b) * 0.2, lid: 1, breath: b * 1.7, tail: t * 0.7 };
}
/** Head up, ears back, wings half open: it has seen you. */
function noticed(t: number, k: number): Pose {
  const m = stand(t), jolt = Math.sin(unit(k) * Math.PI);
  return { ...m, y: -92 - jolt * 12, pitch: -0.05 - jolt * 0.08, headY: -8 - jolt * 12, nod: -0.06, fold: 1 - soft(k) * 0.55, flap: 0.5 + Math.sin(t * 2) * 0.1, lid: 0, rage: soft(k), jaw: 0.1 + jolt * 0.3, tail: t * 3 };
}
/** A bounding gallop: hind pair drives, forepaws reach, and the wings beat once a stride. */
function bound(t: number, stride: number, power: number): Pose {
  const p = (stride / 235) * TAU, far = mix(46, 74, power), lift = mix(20, 34, power);
  const paw = (x: number, at: number): Paw => {
    // On the ground the paw goes back with the floor. In the air it swings through.
    const a = p + at, down = Math.sin(a) < 0;
    return { x: x + Math.cos(a) * far, y: down ? 0 : -Math.sin(a) * lift };
  };
  const air = Math.max(0, Math.sin(p + 0.5)) * mix(12, 30, power), stretch = Math.cos(p + 0.6);
  const paws: Pose["paws"] = [paw(-54, 0.5), paw(-70, 0), paw(62, 3.0), paw(46, 2.5)];
  for (const q of paws) q.y -= air * 0.7;
  return {
    y: -88 - air, pitch: Math.sin(p + 0.9) * mix(0.08, 0.15, power), long: 1 + stretch * mix(0.05, 0.1, power), paws,
    flap: Math.cos(p - 0.3), fold: mix(0.25, 0, power), headX: stretch * 7 + 4, headY: -Math.sin(p) * 6, nod: -Math.sin(p + 0.9) * 0.1, jaw: 0.35 + Math.sin(p) * 0.12, lid: 0.05, rage: 1, tail: p + 1, breath: Math.sin(t * 9),
  };
}
/** Forepaw up, the shadow of it, and down. `u` runs through one stomp. */
function stomp(t: number, u: number): Pose {
  const m = noticed(t, 1), up = soft(u / 0.42) * (1 - soft((u - 0.55) / 0.07)), hit = u > 0.6 ? Math.exp(-(u - 0.6) * 11) : 0;
  return {
    ...m, y: -92 - up * 16 + hit * 11, pitch: -up * 0.2 + hit * 0.08, fold: 0.5 - up * 0.5, flap: mix(0.2, 0.95, up) - hit * 0.6, headY: -up * 12 + hit * 9, nod: -up * 0.12 + hit * 0.14,
    paws: [m.paws[0], m.paws[1], m.paws[2], { x: 34 + up * 46 + hit * 24, y: -up * 74 }], jaw: up * 0.25 + hit * 0.7, tail: t * 4 + up * 2,
  };
}

const MENU = ["RAMEN!", "SOBA!", "UDON!", "TANMEN!", "SOMEN!", "CHAMPON!", "TSUKEMEN!"];
/** Lettering thrown out of the mouth: it bursts in, trembles, and tears off behind. */
function shout(c: Pen, word: string, x: number, y: number, side: number, u: number, still: boolean) {
  if (u <= 0 || u >= 1) return;
  const pop = u < 0.14 ? mix(0.3, 1.22, u / 0.14) : 1 + 0.22 * Math.exp(-(u - 0.14) * 22), shake = still ? 0 : (1 - u) * 1.8;
  c.save();
  c.globalAlpha *= 1 - unit((u - 0.8) / 0.2);
  // Over the mane, never over the hero, and always inside the picture
  const m = c.getTransform(), half = word.length * 11 + 22, left = -m.e / m.a, top = -m.f / m.d;
  const sx = clamp(x + side * u * 14, left + half, left + c.canvas.width / m.a - half), sy = Math.max(top + 112, y - u * 10);
  c.translate(sx + Math.sin(u * 190) * shake, sy);
  c.rotate(side * -0.07);
  c.scale(pop, pop);
  c.textAlign = "center";
  c.font = "italic 900 28px Archivo, 'Arial Black', sans-serif";
  c.lineJoin = "round";
  [...word].forEach((ch, i) => {
    const k = i - (word.length - 1) / 2, at = k * 21;
    c.save();
    c.translate(at, Math.abs(k) * -1.6 + (i % 2 ? 3 : -3));
    c.rotate(k * 0.035);
    c.strokeStyle = ink;
    c.lineWidth = 7;
    c.strokeText(ch, 0, 0);
    c.strokeStyle = "#d8352a";
    c.lineWidth = 2.8;
    c.strokeText(ch, 0, 0);
    c.fillStyle = "#fff3cf";
    c.fillText(ch, 0, 0);
    c.restore();
  });
  c.restore();
}

// ---------------------------------------------------------------- in the world
type Mind = { x: number; stride: number; seenAt: number; wasNear: boolean; heldAt: number; last: number; blend?: Pose };
const minds = new WeakMap<Run, Mind>();
const LOPE = 3.1;
/** Poses melt into each other so no beat of the chase pops. */
function toward(from: Pose | undefined, to: Pose, k: number): Pose {
  if (!from) return to;
  const out = { ...to };
  for (const key of ["y", "pitch", "long", "flap", "fold", "headX", "headY", "nod", "jaw", "lid", "rage"] as const) out[key] = mix(from[key], to[key], k);
  out.paws = to.paws.map((q, i) => ({ x: mix(from.paws[i].x, q.x, k), y: mix(from.paws[i].y, q.y, k) })) as Pose["paws"];
  return out;
}
/** Draws the Sphinx for this frame, asleep in its roost or hunting along the bridge. */
export function drawBeast(c: Pen, g: Run, x: number, y: number, reduce: boolean) {
  let m = minds.get(g);
  if (!m) minds.set(g, (m = { x, stride: 0, seenAt: -9, wasNear: false, heldAt: -9, last: g.time }));
  const t = g.time, dt = clamp(t - m.last, 0, 0.05), hunting = g.sphinxActive && Math.abs(x - g.sphinxX) < 1, side = hunting ? -1 : g.x > x ? 1 : -1;
  const step = Math.abs(x - m.x);
  m.x = x;
  m.last = t;
  if (step < 60) m.stride += step;
  let pose: Pose, word = 0, call = 0, dust = 0;
  if (hunting) {
    const beat = t % LOPE, moving = dt > 0 && step / dt > 40;
    if (moving) m.heldAt = t;
    const wait = t - m.heldAt;
    if (wait > 0.12) {
      // Held at the edge of a safe ledge, it pounds the stone instead
      const u = ((wait - 0.12) / 1.15) % 1;
      pose = stomp(t, u);
      word = Math.floor(wait / 1.15) + 2;
      call = (u - 0.58) / 0.42;
      dust = u > 0.6 ? (u - 0.6) / 0.22 : 0;
    } else {
      pose = bound(t, m.stride, beat > 0.45 && beat < 1.1 ? 1 : 0.35);
      const cry = beat < 0.6 ? Math.sin(unit(beat / 0.6) * Math.PI) : 0;
      pose.jaw = Math.max(pose.jaw, cry);
      pose.nod -= cry * 0.12;
      word = Math.floor(t / LOPE);
      call = beat / 1.15;
    }
  } else {
    const near = Math.abs(g.x - x) < 330 && Math.abs(g.y - y) < 260;
    if (near !== m.wasNear) {
      m.wasNear = near;
      m.seenAt = t;
    }
    const since = t - m.seenAt;
    pose = near ? noticed(t, since / 0.45) : asleep(t);
    if (near && since > 0.5) {
      const beat = (since - 0.5) % 3.4;
      word = Math.floor((since - 0.5) / 3.4);
      call = beat / 1.2;
      pose.jaw = Math.max(pose.jaw, Math.sin(unit(beat / 0.7) * Math.PI) * 0.95);
      pose.nod -= Math.sin(unit(beat / 0.7) * Math.PI) * 0.12;
    }
  }
  // The gallop is already continuous, so it only needs a light hand
  pose = m.blend = toward(m.blend, pose, dt ? 1 - Math.exp(-dt * (hunting ? 26 : 11)) : m.blend ? 0 : 1);
  if (reduce) pose = { ...pose, flap: pose.flap * 0.5, pitch: pose.pitch * 0.5 };

  c.save();
  // Its teeth, not its shoulders, are what catches him
  c.translate(hunting ? x + 40 : x, y);
  pool(c, 0, 0, 130, 13, "#000008cc");
  c.save();
  c.scale(side, 1);
  if (dust > 0 && dust < 1) {
    const w = 1 - dust;
    cloud(c, [-2, -1, 1, 2].map((k) => [84 + k * (16 + 30 * dust), -4 - (2 - Math.abs(k)) * 6 * dust, (13 - Math.abs(k) * 3) * w] as const), 2);
    live(c, (p) => { for (let k = 0; k < 6; k++) lick(p, 84 + (k - 2.5) * 20 * (0.5 + dust), -6, -Math.PI / 2 + (k - 2.5) * 0.3, 44 * w, 4 * w, 0, 0.3); }, "#f3e5d0", 1, "#6b5546");
  }
  beast(c, pose, t);
  c.restore();
  if (!hunting && pose.lid > 0.9) snore(c, side, t, reduce);
  shout(c, MENU[((word % MENU.length) + MENU.length) % MENU.length], side * 70, pose.y - 158, side, call, reduce);
  c.restore();
}
function snore(c: Pen, side: number, t: number, still: boolean) {
  for (let k = 0; k < 3; k++) {
    const u = still ? 0.3 + k * 0.25 : (t * 0.32 + k / 3) % 1, s = 6 + u * 10;
    c.save();
    c.globalAlpha *= Math.sin(u * Math.PI);
    c.translate(side * (152 + u * 30 + Math.sin(u * 7) * 6), -96 - u * 70);
    live(c, (p) => poly(p, [[-s, -s], [s, -s], [s, -s * 0.55], [-s * 0.3, s * 0.55], [s, s * 0.55], [s, s], [-s, s], [-s, s * 0.55], [s * 0.3, -s * 0.55], [-s, -s * 0.55]]), "#d9f2ff", 1.6);
    c.restore();
  }
}
/** For the art bench: any mood at any moment. */
export const sphinxPoses = { asleep, noticed, bound, stomp, beast };
