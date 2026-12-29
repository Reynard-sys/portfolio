import { onDeck } from "./filmArt";
import type { Pen } from "../cel";
import { looped, reelOf, stamp, stepped } from "./frameArt";
import { roomBiome, roomOf } from "./ink";
import { clamp, type Run } from "./run";
import { crewGo, deckScale, FLIGHT, sceneTime, seat } from "./shipArt";
import { cloud, crescent, lick, paint, path, rnd, smooth, star, TAU, unit, type V } from "./shotArt";
import { world, type allies } from "./world";

/*
 * The prisoners worth rescuing. Each is drawn frame by frame: at ease, a signature gesture and
 * a cheer. They are drawn on a scale where a grown man is 100 tall and stands at the origin.
 * Which drawing is up hangs off one Mood, so the same figure breathes in a cage, cheers
 * when the bars open and leaps for the ship at the end.
 */
export type Ally = keyof typeof allies;
type Mood = {
  t: number;
  /** -1 to 1: in and out with the breath, and from one foot to the other. */
  breath: number;
  sway: number;
  /** Which way they face, -1 to 1. */
  look: number;
  tilt: number;
  /** Progress through the signature gesture, 0 when at rest. */
  act: number;
  joy: number;
  beat?: number;
  speech: number;
  /** Feet off the ground. */
  air: number;
  /** Reduced motion: nothing quick. */
  calm: boolean;
};
type Draw = (c: Pen, m: Mood) => void;

const LINE = 1.05;
const roomInk = () => {
  const b = roomBiome();
  if (!b) return "#140b1c";
  const t = roomOf(b).ink;
  return `rgb(${Math.round(t[0] * 255)},${Math.round(t[1] * 255)},${Math.round(t[2] * 255)})`;
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const soft = (k: number) => { const u = unit(k); return u * u * (3 - 2 * u); };
/** Up, held, and down again over a gesture. */
const hold = (u: number, rise = 0.22, fall = 0.8) => soft(u / rise) * (1 - soft((u - fall) / (1 - fall)));
// ---------------------------------------------------------------- pieces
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
const live = (c: Pen, make: (p: Path2D) => void, fill: string, line = LINE, edge = roomInk()) => (line === LINE ? lit(c, path(make), fill, line, edge, 2) : paint(c, path(make), fill, line * 0.7, "", edge));

// ---------------------------------------------------------------- effects
/** A pink trail follows the pirouette. */
const bonFront: Draw = (c, m) => {
  const up = hold(m.act, 0.2, 0.8), spin = Math.floor(spinOf(m) * 4) / 4;
  if (up < 0.3 || m.calm) return;
  c.save();
  c.globalAlpha *= 0.72 * up;
  c.translate(0, -44);
  paint(c, path((p) => { crescent(p, 38, 8, 0.4 + spin, 2.6 + spin, 3.6, 1.6); crescent(p, 31, 6, 3.4 + spin, 5.4 + spin, 2.8, 1.6); }), "#f7bfd9", 1.1, "", roomInk());
  c.restore();
};
/** The toast peaks on drawings 17 and 18, before the glass returns to chest height. */
const inazumaFront: Draw = (c, m) => {
  const frame = ((m.act - ON) / (OFF - ON)) * reelOf("inazuma")!.clips.act!.f!.length;
  const u = (frame - 5) / 2;
  if (u <= 0 || u >= 1) return;
  const su = Math.floor(u * 4) / 4, r = 11 * Math.sin(Math.min(0.95, su + 0.12) * Math.PI);
  c.save();
  c.translate(frame < 6 ? 32 : 33, -107);
  c.rotate(su * 0.8);
  paint(c, path((p) => star(p, r, r, 4, 0.2, 3)), "#fff5de", 1.2, "", roomInk());
  c.restore();
};
/** Water drawn out of the air round his palm. */
const jinbeFront: Draw = (c, m) => {
  const u = (m.act - ON) / (OFF - ON), st = Math.floor(m.t * 15) / 15, a = st * (m.calm ? 0.8 : 3.4), out = unit(Math.min(u, 1 - u) / 0.42), up = 0.62 * soft(out / 0.5);
  if (u <= 0 || u >= 1 || up < 0.05) return;
  const ink = roomInk();
  c.save();
  // It rides on the palm as the arm goes out and comes back
  c.translate(27 + 32 * out, -66 - 14 * out);
  c.scale(up, up);
  paint(c, path((p) => { for (let k = 0; k < 3; k++) crescent(p, 32 - k * 3, 25 - k * 2, a + k * 2.1, a + k * 2.1 + 1.7, 6, 1.7); }), "#7fd4f6", 1.4, "", ink);
  paint(c, path((p) => { for (let k = 0; k < 3; k++) crescent(p, 31 - k * 3, 24 - k * 2, a + 0.5 + k * 2.1, a + k * 2.1 + 1.6, 2.4, 1.7); for (let k = 0; k < 5; k++) { const ang = a * 1.3 + k * 1.3; lick(p, Math.cos(ang) * 35, Math.sin(ang) * 27, ang + 1.5, 5 + rnd(k) * 3, 1.7 + rnd(k) * 0.8, 0, 0.25); } }), "#e6f8ff", 0.7, "", ink);
  c.restore();
};

// ---------------------------------------------------------------- the cast
type Look = {
  /** Their sheet, how broad they are, and what the gesture throws off. */
  art: string; scale: number; front?: Draw;
  /** Stand back a little to keep the face in the gap between the middle bars. */
  inset?: number;
  /** The hand of the signature pose, from the soles. It reaches out past the bars. */
  reach: readonly [x: number, y: number, w: number, h: number];
};
const cast: Record<Ally, Look> = {
  Buggy: { art: "buggy", scale: 0.255, inset: 6, reach: [30, -96, 32, 34] },
  "Mr. 3": { art: "three", scale: 0.262, inset: 4, reach: [22, -96, 40, 40] },
  "Bon Clay": { art: "bon", scale: 0.258, front: bonFront, reach: [0, 0, 0, 0] },
  Inazuma: { art: "inazuma", scale: 0.255, front: inazumaFront, reach: [15, -115, 25, 44] },
  Ivankov: { art: "iva", scale: 0.318, reach: [42, -94, 28, 34] },
  Jinbe: { art: "jinbe", scale: 0.31, inset: 9, front: jinbeFront, reach: [42, -106, 34, 44] },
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
  /** Where he is in the drawn jump, 0 to 1. Left out, the jump repeats on its own. */
  beat?: number;
  speech?: number;
  air?: number;
  /** Forces the gesture to this point. */
  act?: number;
  still?: boolean;
};
function moodOf(who: Ally, t: number, s: Scene): Mood {
  const seed = crew.indexOf(who) * 1.37, now = t + seed * 1.9, k = s.still ? 0.6 : 1;
  const since = now % PERIOD, wander = Math.sin(now * 0.43) * Math.sin(now * 0.19 + 2);
  return {
    t: now,
    breath: Math.sin(now * 2.1) * k,
    sway: Math.sin(now * 0.72 + seed) * k,
    look: mix(wander, s.look, s.near),
    tilt: Math.sin(now * 0.9 + seed) * 0.6 * k,
    act: s.act ?? (s.joy ? 0 : s.still ? HINT[who] * Math.sin(unit((now % (SLOW + REST)) / SLOW) * Math.PI) ** 2 : since < GESTURE ? Math.max(0.001, since / GESTURE) : 0),
    calm: !!s.still,
    speech: s.speech ?? 0,
    joy: s.joy ?? 0,
    beat: s.beat,
    air: s.air ?? 0,
  };
}

const ON = 0.16, OFF = 0.84;
/** Two and a half turns, slowing as his arms come down. */
const spinOf = (m: Mood) => (m.act && !m.calm ? soft((m.act - 0.14) / 0.66) * TAU * 3 : 0);
// The cheer is one drawn jump: crouch, spring, hang, land, fist up. The drawings leave the ground themselves.
const JUMP = 0.65;
const jumping = (t: number) => (((t / JUMP) % 1) + 1) % 1;
/** Crossing to somewhere: only the drawings in the air. */
const flying = (u: number) => (3.5 + u * 4.4) / 12;
/** One illustrated pose. The soles stay put while the weight shifts and the breath lifts the chest. */
function pose(c: Pen, who: Ally, m: Mood, reachOnly: boolean) {
  const { art, reach } = cast[who], acting = m.act > ON && m.act < OFF;
  const cheer = m.joy > 0.5 || m.air > 0.5, k = cheer ? 2 : acting ? 1 : 0;
  if (reachOnly && (k !== 1 || !reach[2])) return;
  const reel = reelOf(art);
  if (!reel) return;
  const { idle, act, cheer: hooray } = reel.clips;
  const cel = cheer ? (m.beat !== undefined ? stepped(hooray!.f!, m.beat) : looped(hooray!.f!, (m.t * hooray!.f!.length) / JUMP))
    : acting ? stepped(act!.f!, (m.act - ON) / (OFF - ON)) : looped(idle!.f!, m.t * (m.calm ? 3 : 9 * (idle!.f!.length / 12)));
  c.save();
  if (reachOnly) {
    c.beginPath();
    c.rect(...reach);
    c.clip();
  }
  stamp(c, art, cel, 1);
  c.restore();
}

/** One figure, feet at (x, y). `front` draws only what reaches out past the bars. */
export function drawAlly(c: Pen, who: Ally, x: number, y: number, height: number, t: number, s: Scene, layer: "body" | "front" | "both" = "both") {
  const { front, inset = 0 } = cast[who], m = moodOf(who, t, s), k = height / 100, wide = cast[who].scale / 0.255;
  c.save();
  c.translate(x, y);
  if (layer !== "front" && m.air < 0.98) {
    const rx = height * 0.28 * wide * (1 - m.air * 0.4), ry = 4.5 * Math.min(1.15, height / 76);
    const b = roomBiome(), ti = b ? roomOf(b).ink : [0.04, 0.03, 0.07];
    c.save();
    c.fillStyle = `rgb(${Math.round(Math.min(18, ti[0] * 140 + 4))},${Math.round(Math.min(14, ti[1] * 120 + 2))},${Math.round(Math.min(26, ti[2] * 165 + 8))})`;
    c.globalAlpha = 0.62 * (1 - m.air * 0.5);
    c.beginPath();
    c.ellipse(0, -1, rx, ry, 0, 0, TAU);
    c.fill();
    c.restore();
  }
  // They are painted facing right, and turn to whoever they are looking at
  c.scale(m.look < 0 ? -k : k, k);
  if (layer !== "both") c.translate(-inset, 0);
  if (layer !== "front") pose(c, who, m, false);
  else pose(c, who, m, true);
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
    const beat = leap > 0.02 ? flying(leap) : reduce ? 0.9 : jumping(Math.max(0, age - 0.2));
    c.save();
    c.globalAlpha *= 1 - unit((age - GONE + 0.18) / 0.18);
    figure(c, f.who, f.x + dir * leap * 190, f.y - Math.sin(leap * 1.9) * 210, 76, g, age, leap, beat);
    c.restore();
  }
}
/** Crouch, spring, and stretch along the leap. */
function figure(c: Pen, who: Ally, x: number, y: number, height: number, g: Run, age: number, leap: number, beat: number) {
  const dip = age < 0.2 ? Math.sin((age / 0.2) * Math.PI) : age > CHEER - 0.16 && leap < 0.02 ? 1 : 0;
  c.save();
  c.translate(x, y);
  c.scale(1 + dip * 0.12, 1 - dip * 0.16 + Math.sin(leap * Math.PI) * 0.12);
  drawAlly(c, who, 0, 0, height, g.time, { ...toward(g, x, y), joy: soft((age - 0.12) / 0.2), air: leap > 0.02 ? 1 : 0, beat });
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
  const w = 1 - unit(Math.floor(age * 15) / 15 / 0.3);
  if (w > 0) {
    c.save();
    c.translate(f.x, f.y - 4);
    cloud(c, [-2, -1, 1, 2].map((k) => [k * 20 * (1.4 - w * 0.6), -2, (9 - Math.abs(k) * 2) * w] as const), 1.4);
    c.translate(0, -60);
    paint(c, path((p) => { for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + 0.2; lick(p, Math.cos(a) * 62 * (1.3 - w * 0.5), Math.sin(a) * 66 * (1.3 - w * 0.5), a, 30 * w, 3 * w, 0, 0.3); } }), "#fff3c4", 1.1, "", roomInk());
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
export const camps: readonly (readonly [string, Ally, number])[] = [
  ["cell2B", "Buggy", -112], ["cell3", "Mr. 3", -150], ["cell4", "Bon Clay", -150], ["cell5", "Inazuma", 150],
  ["cell6B", "Jinbe", -160], ["cell7", "Bon Clay", -110], ["cell8", "Buggy", 150], ["cell8B", "Mr. 3", -150], ["cell9", "Jinbe", -150],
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
    const [dx, dy] = seat(g, i), k = mix(1, deckScale(g), leap);
    const dip = t > go - 0.12 && !leap ? 1 : 0;
    c.save();
    c.translate(mix(x, dx, leap), mix(y, dy, leap) - Math.sin(leap * Math.PI) * (118 + (i % 3) * 16));
    c.scale(k * (1 + dip * 0.12), k * (1 - dip * 0.16 + Math.sin(leap * Math.PI) * 0.08));
    onDeck(c, crew[i], 0, 0, BIG, reduce ? 1 : t + i * 0.17, leap > 0);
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
    const [x, y] = seat(g, i), squash = Math.exp(-age * 14) * Math.cos(age * 30) * 0.2;
    c.save();
    c.translate(x, y);
    const k = deckScale(g);
    c.scale(k * (1 + squash), k * (1 - squash));
    onDeck(c, crew[i], 0, 0, BIG, reduce ? 1 : age + i * 0.23);
    c.restore();
  }
}
