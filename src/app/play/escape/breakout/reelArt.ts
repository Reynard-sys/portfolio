import type { Pen } from "../cel";
import { watchRoom } from "./ink";

/**
 * Drawings made for the film: whole figures and hands acting over four frames, props that stand close to the lens,
 * and rooms with nobody in them. Everything is a flat drawing on its own layer, so the camera can travel between them.
 */
const sheets = {
  /** Four drawings each, two by two. */
  ace: 4, back: 4, fall: 4, warden: 4, palm: 4, run: 4, coat: 4, sand: 4, burnt: 4, crowd: 4, face: 4, king: 4, carry: 4, ivan: 4,
  /** Six props, three by two. */
  props: 6,
  /** One drawing. */
  bow: 1, tower: 1, up: 1, down: 1, vault: 1, hall: 1, gates: 1, bridge: 1,
} as const;
export type Drawn = keyof typeof sheets;

const store = new Map<Drawn, HTMLImageElement>();
export function drawing(name: Drawn) {
  let img = store.get(name);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.fetchPriority = "low";
    img.src = `/arcade/escape/film/${name}.webp`;
    store.set(name, img);
  }
  return img;
}
/** One at a time, behind the title and the fights. The prologue comes first. */
export function loadReel(after: () => void) {
  const names = ["tower", "ace", "palm", "back", "face", ...Object.keys(sheets)] as Drawn[];
  let left = 2;
  const next = () => {
    const name = names.shift();
    if (!name) return void (left-- === 1 && after());
    const img = drawing(name);
    // Unpacked here, behind the title, so that a cut to it does not have to wait.
    img.decode().then(next, next);
  };
  next();
  next();
}

export type Light = {
  /** The colour of the room lying over the figure, and how much of it. */
  tint?: string;
  share?: number;
  /** A hard edge of light, and the side it comes from. */
  rim?: string;
  from?: 1 | -1;
};
const lit = new Map<string, HTMLCanvasElement>();
const KEPT = 14;
let edgeScratch: HTMLCanvasElement | null = null;

// The drawings stay ready, so no scene opens on an empty stage. Only the lit copies go once play resumes.
watchRoom((biome) => {
  if (!biome) return;
  for (const cv of lit.values()) cv.width = cv.height = 0;
  lit.clear();
  if (edgeScratch) edgeScratch.width = edgeScratch.height = 0;
});

/** A figure takes the light of the room it stands in: one flat wash and one hard edge, both inside its own outline. */
function inLight(name: Drawn, i: number, sx: number, sy: number, sw: number, sh: number, { tint = "", share = 0.3, rim = "", from = -1 }: Light) {
  const key = `${name}|${i}|${tint}|${share}|${rim}|${from}`, ready = lit.get(key);
  if (ready) {
    lit.delete(key);
    lit.set(key, ready);
    return ready;
  }
  const at = document.createElement("canvas");
  at.width = Math.round(sw);
  at.height = Math.round(sh);
  const c = at.getContext("2d")!;
  c.drawImage(drawing(name), sx, sy, sw, sh, 0, 0, at.width, at.height);
  if (rim) {
    edgeScratch ??= document.createElement("canvas");
    if (edgeScratch.width !== at.width || edgeScratch.height !== at.height) {
      edgeScratch.width = at.width;
      edgeScratch.height = at.height;
    }
    const e = edgeScratch.getContext("2d")!, wide = Math.max(4, sw * 0.0075);
    e.globalCompositeOperation = "source-over";
    e.clearRect(0, 0, edgeScratch.width, edgeScratch.height);
    e.drawImage(at, 0, 0);
    e.globalCompositeOperation = "destination-out";
    e.drawImage(at, -from * wide, wide * 0.8);
    e.globalCompositeOperation = "source-in";
    e.fillStyle = rim;
    e.fillRect(0, 0, edgeScratch.width, edgeScratch.height);
    if (tint) wash();
    c.globalCompositeOperation = "source-atop";
    c.globalAlpha = 0.8;
    c.drawImage(edgeScratch, 0, 0);
  } else if (tint) wash();
  function wash() {
    c.save();
    c.globalCompositeOperation = "source-atop";
    c.globalAlpha = share;
    c.fillStyle = tint;
    c.fillRect(0, 0, at.width, at.height);
    c.restore();
  }
  lit.set(key, at);
  if (lit.size > KEPT) {
    const oldKey = lit.keys().next().value!;
    const old = lit.get(oldKey);
    lit.delete(oldKey);
    if (old) old.width = old.height = 0;
  }
  return at;
}

type Pose = Light & { dir?: 1 | -1; turn?: number };
/** Stand a drawing on x, y. The height is that of the whole cell. */
export function figure(c: Pen, name: Drawn, i: number, x: number, y: number, height: number, pose: Pose = {}) {
  const img = drawing(name), n = sheets[name];
  if (!img.naturalWidth) return false;
  const cols = n === 6 ? 3 : n === 4 ? 2 : 1, rows = n > 1 ? 2 : 1;
  const sw = img.naturalWidth / cols, sh = img.naturalHeight / rows, k = height / sh;
  const sx = (i % cols) * sw, sy = Math.floor(i / cols) * sh;
  c.save();
  c.translate(x, y);
  if (pose.turn) c.rotate(pose.turn);
  c.scale((pose.dir ?? 1) * k, k);
  if (pose.tint || pose.rim) {
    const art = inLight(name, i, sx, sy, sw, sh, pose);
    // The next drawing is lit between frames, so changing pose never costs one.
    if (n > 1) {
      const j = (i + 1) % n;
      setTimeout(() => inLight(name, j, (j % cols) * sw, Math.floor(j / cols) * sh, sw, sh, pose));
    }
    c.drawImage(art, -sw / 2, -sh, sw, sh);
  } else c.drawImage(img, sx, sy, sw, sh, -sw / 2, -sh, sw, sh);
  c.restore();
  return true;
}
