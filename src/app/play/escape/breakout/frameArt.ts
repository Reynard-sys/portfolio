import { asOne, EDGE, watchRoom } from "./ink";
import type { Clip, Foe } from "./foes";
import { reels } from "./frames";
import { evictSheet, hasSheetTexture, hintSheet, type Cel, type Puppet } from "./puppet";
import { bandsOf, closeBands, keep, type Band } from "./sheets";
import { loaded, type Pen } from "../cel";
import { roster, type Biome, type Kind } from "./world";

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

const urlOf = (name: string) => `/arcade/escape/frames/${name}.webp`;
const maxScaleOf = (name: string) => (name === "axe" ? 1.475 : name === "demon" ? 1.16 : 1);
const stampOnly = new Set(["snail", "buggy", "three", "bon", "jinbe", "iva", "inazuma", "sphinx", "fx-hydra", "fx-demon"]);

/** Reels present on each floor (derived from world spawns, arenas and allies). */
const FLOOR_REELS: Record<number, readonly string[]> = {
  1: ["guard", "shield", "axe", "snail", "buggy"],
  2: ["wolf", "guard", "shield", "sphinx", "snail", "three"],
  3: ["guard", "wolf", "shield", "axe", "bull", "snail", "bon"],
  4: ["shield", "guard", "venom", "hydra", "fx-hydra", "snail"],
  5: ["white", "shield", "wolf", "snail", "inazuma"],
  6: ["iva", "inazuma", "bon", "snail"],
  7: ["white", "guard", "wolf", "shield", "axe", "teach", "snail", "jinbe"],
  8: ["fx-hydra", "snail"],
  9: ["shield", "wolf", "guard", "white", "axe", "hanny", "snail"],
  10: ["guard", "shield", "wolf", "white", "axe", "snail"],
  11: ["hydra", "demon", "fx-hydra", "fx-demon", "snail", "buggy", "three", "bon", "inazuma", "iva", "jinbe"],
};
const BIOME_FLOORS: Record<Biome, readonly number[]> = {
  dock: [1], crimson: [1], beast: [2], starvation: [3], blazing: [4], mirror: [4],
  freezing: [5], newkama: [6], eternal: [7, 10], alert: [8, 9, 10], gates: [11],
};

const sheets = new Map<string, HTMLImageElement>();
const usedAt = new Map<string, number>();
const keptPending = new Set<string>();
const keepGen = new Map<string, number>();

type KeptEntry = { bands?: Band[]; nw: number };
const kept = new Map<string, KeptEntry>();
/** The Gates need nine at once: both of Magellan's venoms, the snail and the whole crew. */
const KEPT_MAX = 10;

function evictKept(name: string) {
  keepGen.set(name, (keepGen.get(name) ?? 0) + 1);
  keptPending.delete(name);
  const entry = kept.get(name);
  if (!entry) return;
  closeBands(entry.bands);
  kept.delete(name);
}

function releaseImg(name: string, img: HTMLImageElement) {
  if (sheets.get(name) !== img || keptPending.has(name)) return;
  if (img.getAttribute("src")) img.removeAttribute("src");
}

/** The atlas for a character, fetched and decoded ahead of first use. */
export function sheetOf(name: string) {
  let img = sheets.get(name);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    const r = reels[name];
    if (r) hintSheet(img, r.ppw, maxScaleOf(name), () => releaseImg(name, img!));
    img.src = urlOf(name);
    if (typeof img.decode === "function") img.decode().catch(() => {});
    sheets.set(name, img);
  } else if (!img.getAttribute("src") && !(stampOnly.has(name) ? kept.get(name)?.bands : hasSheetTexture(img))) {
    // Reload cleanly if the WebGL texture was evicted after the HTMLImageElement was released.
    img.src = urlOf(name);
    if (typeof img.decode === "function") img.decode().catch(() => {});
  }
  return img;
}

/** Preloads current floor + immediate neighbours and evicts sheets from distant floors. */
export function syncFloor(biome?: Biome) {
  if (typeof document === "undefined" || !biome) return;
  const current = BIOME_FLOORS[biome];
  const hot = new Set<string>();
  const active = new Set<string>();
  for (const f of current) {
    for (const n of FLOOR_REELS[f] ?? []) { hot.add(n); active.add(n); }
    for (const d of [-1, 1]) for (const n of FLOOR_REELS[f + d] ?? []) active.add(n);
  }
  // Evict distant sheets first so GPU/ImageBitmap memory stays bounded during rapid travel.
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  for (const name of [...kept.keys()]) {
    if (!active.has(name) && now - (usedAt.get(name) ?? 0) > 1000) evictKept(name);
  }
  for (const [name, img] of [...sheets]) {
    if (!active.has(name) && now - (usedAt.get(name) ?? 0) > 1000) {
      evictKept(name);
      evictSheet(img);
      if (img.getAttribute("src")) img.removeAttribute("src");
      sheets.delete(name);
    }
  }
  // Pre-fetch and decode current floor + neighbours off-thread; foeArt.bringFoes handles WebGL upload as you approach.
  for (const name of active) {
    if (!reels[name]) continue;
    if (stampOnly.has(name)) {
      if (hot.has(name)) keepSheet(name);
    } else {
      sheetOf(name);
    }
  }
}

watchRoom(syncFloor);

/** Loads only the starting floor and its neighbour behind the title, never every enemy in the prison. */
export function loadFrames() {
  syncFloor("dock");
}
/** Every sheet a character will need before the fight is over. */
export const wardrobe = (kind: Kind) =>
  kind === "venom" ? ["venom", "hydra"] : kind === "demon" ? ["hydra", "demon"] : [reelName({ kind, phase: 1 })];

/** The rows of a sheet as separate pictures, for anyone drawn straight onto the page. No drawing crosses a row. */
export function keepSheet(name: string) {
  if (typeof document === "undefined" || !reels[name]) return;
  const existing = kept.get(name);
  if (existing) {
    kept.delete(name);
    kept.set(name, existing);
    return;
  }
  while (kept.size >= KEPT_MAX) evictKept(kept.keys().next().value!);
  const gen = (keepGen.get(name) ?? 0) + 1;
  keepGen.set(name, gen);
  kept.set(name, { nw: 0 });
  keptPending.add(name);
  const r = reels[name]!;
  const rows = [...new Set(r.cels.map((q) => q[1]))].sort((a, b) => a - b);
  rows[0] = 0;
  const img = sheets.get(name);
  const src: string | HTMLImageElement = img && loaded(img) ? img : urlOf(name);
  const scale = keep(r.ppw, maxScaleOf(name));
  void bandsOf(src, rows, scale).then((pack) => {
    keptPending.delete(name);
    if (!pack || keepGen.get(name) !== gen) {
      closeBands(pack?.bands);
      if (keepGen.get(name) === gen) kept.delete(name);
      return;
    }
    kept.set(name, { bands: pack.bands, nw: pack.nw });
    const cur = sheets.get(name);
    if (cur && (stampOnly.has(name) || hasSheetTexture(cur))) releaseImg(name, cur);
  });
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
    // Multi-beat pulls and floor darkness keep their own staged sequence.
    if (e.kind === "teach" && (e.act === "pullSlam" || e.act === "blackHole")) return at(s.wind, e.act === "pullSlam" ? clamp01(u / 0.88) : u);
    // Teach's overhead and thrust end with a pre-release drop frame; hold the raised peak before it.
    if (e.kind === "teach" && (clip === "overhead" || clip === "thrust") && s.wind.length > 3) {
      if (u >= 0.88) return s.wind[s.wind.length - 1];
      return at(s.wind.slice(0, -1), clamp01(u / 0.26) ** 0.72 * 0.999);
    }
    // Snap into the extreme coil within the first ~6 frames and hold it as the warning.
    const snap = s.wind.length <= 3 ? 0.22 : 0.28;
    return at(s.wind, clamp01(u / snap) ** 0.72 * 0.999);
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
      if (u < 0.22) return c.hurt?.f ? at(thrown(c.hurt.f)!, u / 0.22) : idle();
      return (c.sink?.f ? at(c.sink.f, (u - 0.22) / 0.78) : falling(r, (u - 0.22) / 0.78)) ?? idle();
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
  if (typeof performance !== "undefined") usedAt.set(name, performance.now());
  p.sheet = sheetOf(name);
  p.tip = [hx * size, hy * size];
  p.at = {
    hand: p.tip, grip: [cx * size, cy * size], jaw: [jx * size, jy * size],
    back: [bx * size, by * size], chest: [cx * size, cy * size], crown: [tx * size, ty * size],
  };
}

/** One drawing with nothing behind it, feet at (0, 0), for the story scenes and anyone standing about. */
export function stamp(c: Pen, name: string, index: number, scale: number) {
  const r = reels[name];
  if (!r) return false;
  if (typeof performance !== "undefined") usedAt.set(name, performance.now());
  const [x, y, w, h, ax, ay] = r.cels[index], k = scale / r.ppw;
  const line = EDGE + 0.3, lip = line + 1;
  keepSheet(name);
  const entry = kept.get(name);
  const band = entry?.bands?.find((b) => y >= b.y && y < b.y + b.h);
  if (band && entry?.nw) {
    const s = band.bits.width / entry.nw;
    asOne(c, [-ax * k - lip, -ay * k - lip, (w - ax) * k + lip, (h - ay) * k + lip], 1, (g) => g.drawImage(band.bits, x * s, (y - band.y) * s, w * s, h * s, -ax * k, -ay * k, w * k, h * k), line, `${name}:${index}:${scale.toFixed(2)}`);
    return true;
  }
  const img = sheetOf(name);
  if (!img.complete || !img.naturalWidth) {
    if (!img.getAttribute("src")) {
      img.src = urlOf(name);
      if (typeof img.decode === "function") img.decode().catch(() => {});
    }
    return false;
  }
  asOne(c, [-ax * k - lip, -ay * k - lip, (w - ax) * k + lip, (h - ay) * k + lip], 1, (g) => g.drawImage(img, x, y, w, h, -ax * k, -ay * k, w * k, h * k), line, `${name}:${index}:${scale.toFixed(2)}`);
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
