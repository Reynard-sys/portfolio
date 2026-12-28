import { asOne, EDGE } from "./ink";
import type { Clip, Foe } from "./foes";
import { reels } from "./frames";
import type { Cel, Puppet } from "./puppet";
import { bandsOf, keep, type Band } from "./sheets";
import { loaded, type Pen } from "../cel";
import { roster, type Kind } from "./world";

/**
 * Frame-by-frame animation. Every pose is its own drawing and nothing bends in between, which is how
 * Luffy has always moved. This file only decides which drawing is up; `puppet.ts` puts it on screen.
 */

/** Drawings by number. A plain loop has `f`; a move has one run of drawings for each of its beats. */
export type Strip = {
  f?: number[];
  wind?: number[];
  live?: number[];
  rest?: number[];
  /** Coming down again, for anything that leaves the ground. */
  fall?: number[];
  /** Drawings a second, when the live beat loops. */
  fps?: number;
  /** The smear, venom or fire of the blow is in the drawings, so none is painted over them. */
  drawn?: number;
};
export type Reel = {
  /** Atlas pixels to one world unit. */
  ppw: number;
  /** Ground covered by one full run cycle. */
  far: number;
  clips: Partial<Record<string, Strip>>;
  cels: number[][];
};

const sheets = new Map<string, HTMLImageElement>();
/** The atlas for a character, fetched the first time anyone asks. */
export function sheetOf(name: string) {
  let img = sheets.get(name);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.src = `/arcade/escape/frames/${name}.webp`;
    sheets.set(name, img);
  }
  return img;
}
/** Everyone's atlas, a few at a time behind the title, so nobody walks on before their drawings do. */
export function loadFrames() {
  const names = Object.keys(reels);
  const next = () => {
    const name = names.shift();
    if (!name) return;
    const img = sheetOf(name);
    if (img.complete && img.naturalWidth) next();
    else img.addEventListener("load", next, { once: true }), img.addEventListener("error", next, { once: true });
  };
  for (let i = 0; i < 4; i++) next();
  // The small ones who stand about are ready before the title is gone
  for (const name of ["snail", "buggy", "three", "bon", "jinbe", "fx-hydra", "fx-demon"]) keepSheet(name);
}
/** Every sheet a character will need before the fight is over. */
export const wardrobe = (kind: Kind) =>
  kind === "venom" ? ["venom", "hydra"] : kind === "demon" ? ["hydra", "demon"] : [reelName({ kind, phase: 1 })];

const kept = new Map<string, Band[] | undefined>();
/** The rows of a sheet as separate pictures, for anyone drawn straight onto the page. No drawing crosses a row. */
export function keepSheet(name: string) {
  if (typeof document === "undefined" || kept.has(name) || !reels[name]) return;
  kept.set(name, undefined);
  const rows = [...new Set(reels[name].cels.map((q) => q[1]))].sort((a, b) => a - b);
  rows[0] = 0;
  void bandsOf(sheetOf(name).src, rows, keep()).then((bands) => bands && kept.set(name, bands));
}

/** Magellan changes his venom, and with it his whole set of drawings, as the fight goes on. */
export function reelName(e: Pick<Foe, "kind" | "phase">): string {
  if (e.kind === "venom") return e.phase > 1 ? "hydra" : "venom";
  if (e.kind === "demon") return e.phase > 2 ? "demon" : "hydra";
  // The pack leader is one of the axe brutes, half as big again
  if (e.kind === "alpha") return "axe";
  return e.kind;
}
export const reelOf = (name: string) => reels[name];
/** Whether this blow already carries its own effect, drawn by hand on the body that makes it. */
export const selfDrawn = (e: Foe, clip?: Clip) => !!(clip && (reels[reelName(e)]?.clips[e.act] ?? reels[reelName(e)]?.clips[clip])?.drawn);
/** Drawn larger than their sheet's own size. */
const grown: Partial<Record<Kind, number>> = { demon: 1.16, alpha: 1.475 };
export const sizeOf = (kind: Kind) => grown[kind] ?? 1;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const at = (f: number[], u: number) => f[Math.max(0, Math.min(f.length - 1, Math.floor(u * f.length)))];
const loop = (f: number[], n: number) => f[((Math.floor(n) % f.length) + f.length) % f.length];
/** Moves in the air show one set of drawings going up and another coming down. */
const airborne = new Set<Clip>(["leap", "pounce", "plunge"]);
/** Luffy breathes at nine drawings a second. */
const IDLE = 9;

/** A breath lasts as long however many drawings it has. */
const breathing = (f: number[]) => Math.min(IDLE, (IDLE * f.length) / 12);
const poseIdle = (r: Reel, e: Foe, t: number) => loop(r.clips.idle!.f!, t * breathing(r.clips.idle!.f!) * (e.awake ? 1 : 0.7) + e.seed * 7);
function poseRun(r: Reel, e: Foe) {
  const f = r.clips.run?.f;
  if (!f) return undefined;
  return loop(f, (e.stride / r.far) * f.length * (e.vx * e.face < 0 ? -1 : 1));
}

function poseMove(r: Reel, e: Foe, clip: Clip, u: number, t: number): number | undefined {
  const s = r.clips[e.act] ?? r.clips[clip];
  if (!s) return undefined;
  if (e.beat === "wind") {
    if (!s.wind) return undefined;
    // These drawings carry the attack from the arm to the release pose.
    if (e.kind === "teach" && (clip === "overhead" || clip === "cast")) return at(s.wind, u);
    // Quick into the coil, then held there: the still moment is the warning
    return at(s.wind, clamp01(u / 0.62) ** 0.85 * 0.999);
  }
  if (e.beat === "live") {
    if (!s.live) return clip === "charge" ? poseRun(r, e) : undefined;
    if (airborne.has(clip) && s.fall) return e.vy < 0 ? at(s.live, clamp01(1 + e.vy / 900)) : at(s.fall, clamp01(e.vy / 900));
    if (s.fps) return loop(s.live, e.clock * s.fps);
    return at(s.live, u);
  }
  if (!s.rest) return poseIdle(r, e, t);
  // Spent for a moment, then drawing itself up again
  return at(s.rest, u < 0.4 ? 0 : (u - 0.4) / 0.6);
}

/** Where a fall has got to: knees, back, floor. */
const falling = (r: Reel, u: number) => {
  const f = r.clips.fall?.f;
  return f ? at(f, clamp01(u / 0.5)) : undefined;
};

/** How long a flinch shows. A new blow starts it again, and a move of its own cuts it short. */
const FLINCH = 0.34;
/** A flinch ends back on its feet. These are only the drawings where the blow is still carrying it away. */
const thrown = (f?: number[]) => (f && f.length > 4 ? f.slice(0, 3) : f);

/** Whether a defeated body has a whole fall drawn for it. If not, one drawing of it is spun through the air. */
export const tumbles = (r?: Reel) => (r?.clips.fall?.f?.length ?? 0) > 6;

/**
 * The drawing for this instant. Undefined means this character has no sheet for it.
 * `struck` is how long ago a blow landed.
 */
export function celOf(r: Reel, e: Foe, clip: Clip | undefined, t: number, struck: number): number {
  const u = e.span ? clamp01(e.clock / e.span) : 0;
  const c = r.clips;
  const idle = () => poseIdle(r, e, t);
  if (clip) return poseMove(r, e, clip, u, t) ?? idle();
  switch (e.act) {
    case "corpse": return tumbles(r) ? at(c.fall!.f!.slice(1), u) : thrown(c.hurt?.f)?.at(-1) ?? c.fall?.f?.at(-1) ?? idle();
    case "notice": return c.notice?.f ? at(c.notice.f, u) : idle();
    case "stun": case "stagger":
      // Knocked back and folded over, then it hangs there reeling
      if (c.hurt?.f && u < 0.2) return at(e.kind === "teach" ? c.hurt.f : c.hurt.f.slice(0, 6), u / 0.2);
      return c.dazed?.f ? loop(c.dazed.f, t * (c.dazed.f.length > 4 ? 9 : 5)) : idle();
    case "down": return falling(r, u) ?? idle();
    case "rise": return c.getup?.f ? at(c.getup.f, u) : idle();
    case "dying":
      if (u < 0.26) return c.hurt?.f ? loop(thrown(c.hurt.f)!, t * 14) : idle();
      return (c.sink?.f ? at(c.sink.f, (u - 0.26) / 0.74) : falling(r, (u - 0.26) / 0.74)) ?? idle();
    case "intro":
      if (c.intro?.f) return at(c.intro.f, u);
      if (u < 0.36 && (e.kind === "bull" || e.kind === "rhino") && c.run?.f) return loop(c.run.f, u * 34);
      if (e.kind === "alpha" && c.leap?.fall && u < 0.5) return u < 0.24 ? at(c.leap.fall, u / 0.24) : at(c.leap.rest!, (u - 0.24) / 0.26);
      if (e.kind === "hanny" && u < 0.5) return at([...(c.overhead?.wind ?? []), ...(c.sweep?.wind ?? []), ...(c.spin?.wind ?? [])], u / 0.5);
      if (u >= 0.5 && u < 0.86 && c.roar) return at([...(c.roar.wind ?? []), ...(c.roar.live ?? [])], (u - 0.5) / 0.36);
      return idle();
  }
  if (struck < FLINCH && c.hurt?.f) return at(c.hurt.f, struck / FLINCH);
  return Math.abs(e.vx) < 14 ? idle() : (poseRun(r, e) ?? idle());
}

/** Hands a drawing to a puppet: where it sits in the atlas, and where its hands and mouth are. */
export function showCel(p: Puppet, name: string, r: Reel, index: number, size: number) {
  const [x, y, w, h, ax, ay, hx, hy, jx, jy, bx, by, cx, cy, tx, ty] = r.cels[index];
  const cel: Cel = (p.cel ??= { x: 0, y: 0, w: 0, h: 0, ax: 0, ay: 0, k: 1 });
  cel.x = x; cel.y = y; cel.w = w; cel.h = h; cel.ax = ax; cel.ay = ay; cel.k = size / r.ppw;
  p.sheet = sheetOf(name);
  p.tip = [hx * size, hy * size];
  p.at = {
    hand: p.tip, grip: [cx * size, cy * size], jaw: [jx * size, jy * size],
    back: [bx * size, by * size], chest: [cx * size, cy * size], crown: [tx * size, ty * size],
  };
}

/** One drawing with nothing behind it, feet at (0, 0), for the story scenes and anyone standing about. */
export function stamp(c: Pen, name: string, index: number, scale: number) {
  const r = reels[name], img = sheetOf(name);
  if (!r || !loaded(img)) return false;
  const [x, y, w, h, ax, ay] = r.cels[index], k = scale / r.ppw;
  const lip = EDGE + 1;
  keepSheet(name);
  const band = kept.get(name)?.find((b) => y >= b.y && y < b.y + b.h), from = band?.bits ?? img, sy = y - (band?.y ?? 0), s = band ? band.bits.width / img.naturalWidth || 1 : 1;
  asOne(c, [-ax * k - lip, -ay * k - lip, (w - ax) * k + lip, (h - ay) * k + lip], 1, (g) => g.drawImage(from, x * s, sy * s, w * s, h * s, -ax * k, -ay * k, w * k, h * k), EDGE, `${name}:${index}:${scale.toFixed(2)}`);
  return true;
}
export const looped = loop;
export const stepped = at;

/** Draw the same idle loop the encounter starts with, without creating a combatant. */
export function stampIdle(c: Pen, kind: Kind, t: number) {
  const name = reelName({ kind, phase: 1 });
  const frames = reels[name]?.clips.idle?.f;
  if (frames) stamp(c, name, loop(frames, t * breathing(frames)), sizeOf(kind));
}

/** Who stands on each row of the old keeper sheet, for the scenes that still ask by number. */
const rows = Object.entries(roster).reduce<Kind[]>((out, [kind, [row]]) => ((out[row] ??= kind as Kind), out), []);
/** The four poses a story scene can ask for. */
export type Stance = "stand" | "stride" | "raise" | "strike";
/** A jailer in a story scene. `height` is the frame the old sheet drew him in, so sizes carry over. */
export function stampJailer(c: Pen, row: number, stance: Stance, height: number, t: number) {
  const kind = rows[row];
  if (!kind) return false;
  const name = reelName({ kind, phase: kind === "demon" ? 3 : 1 }), r = reels[name];
  if (!r) return false;
  const move = r.clips.overhead ?? r.clips.bite;
  const f = stance === "stride" ? loop(r.clips.run?.f ?? r.clips.idle!.f!, t * 16)
    : stance === "raise" && move?.wind ? move.wind.at(-1)!
    : stance === "strike" && move?.live ? move.live.at(-1)!
    : loop(r.clips.idle!.f!, t * breathing(r.clips.idle!.f!));
  return stamp(c, name, f, (height / (roster[kind][2] * 1.12)) * sizeOf(kind));
}
