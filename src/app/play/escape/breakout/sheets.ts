/**
 * Brings a sheet of drawings into play without stopping the game. A boss's atlas is forty megabytes once
 * unpacked, and letting the browser do that on first use froze the picture for up to a seventh of a second.
 * Here it is unpacked off the main thread, scaled to display resolution, and cut into bands to hand over smoothly.
 */

/** `y` and `h` are in the sheet's own pixels; `dy` is the destination row in scaled pixels. */
export type Band = { y: number; h: number; dy: number; bits: ImageBitmap };
export type BandPack = { w: number; h: number; nw: number; nh: number; bands: Band[] };

/** Most canvas pixels one unit of the world can cover on this display, with the window as large as it goes. */
export const sharpest = () =>
  typeof window === "undefined" ? 1 : (Math.min(1.75, window.devicePixelRatio || 1) * (window.screen?.height || 540)) / 540;

/**
 * How much of a sheet's size to keep. Scales down to match real drawn pixels (including 2x Retina screens)
 * so high-ppw atlases never waste VRAM while staying visually identical.
 */
export const keep = (ppw?: number, drawScale = 1, density = 1) => {
  if (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches) return 0.5;
  if (!ppw) return 1;
  const target = Math.max(1.5, density, sharpest());
  return Math.min(1, Math.max(0.5, (target * drawScale) / ppw));
};

/** Closes every ImageBitmap in a band list so GPU memory is returned immediately. */
export function closeBands(bands?: readonly Band[]) {
  if (!bands) return;
  for (const b of bands) {
    try { b.bits.close(); } catch {}
  }
}

const able = () => typeof createImageBitmap === "function" && typeof fetch === "function";

type Cut = { y: number; h: number; dy: number; dh: number };
type Order = { id: number; url: string; cuts: readonly number[] | null; size: number; thin: number };
type Reply = { id: number; nw?: number; nh?: number; w?: number; h?: number; cuts?: Cut[]; bits?: ImageBitmap[] };

/** Where each band starts and how tall it is, in the sheet and on the texture. Also runs in the worker, so it leans on nothing outside. */
function slices(nh: number, s: number, thin: number, cuts?: readonly number[] | null): Cut[] {
  const edges = cuts ? [...cuts] : Array.from({ length: Math.ceil(nh / thin) }, (_, i) => i * thin);
  const destH = Math.max(1, Math.round(nh * s));
  return edges.map((y, i) => {
    const h = (edges[i + 1] ?? nh) - y, dy = Math.round(y * s);
    return { y, h, dy, dh: Math.max(1, Math.min(destH - dy, Math.round((y + h) * s) - dy)) };
  });
}

/** The whole job on another thread: fetch, unpack once, cut and scale. Written as text because it is its own small program. */
const program = (slicer: string) => `const slices = ${slicer};
onmessage = async (e) => {
  const { id, url, cuts, size, thin } = e.data;
  let whole; const bits = [];
  try {
    const reply = await fetch(url);
    if (!reply.ok) throw 0;
    whole = await createImageBitmap(await reply.blob(), { premultiplyAlpha: "premultiply" });
    const nw = whole.width, nh = whole.height, w = Math.max(1, Math.round(nw * size)), h = Math.max(1, Math.round(nh * size));
    const list = slices(nh, size, thin, cuts);
    for (const q of list) bits.push(await createImageBitmap(whole, 0, q.y, nw, q.h, size < 0.999 ? { premultiplyAlpha: "premultiply", resizeWidth: w, resizeHeight: q.dh, resizeQuality: "high" } : { premultiplyAlpha: "premultiply" }));
    whole.close();
    postMessage({ id, nw, nh, w, h, cuts: list, bits }, bits);
  } catch {
    if (whole) whole.close();
    for (const b of bits) b.close();
    postMessage({ id });
  }
};`;

let hand: Worker | null | undefined;
let orders = 0;
const waiting = new Map<number, (r?: Reply) => void>();
function helper() {
  if (hand !== undefined) return hand;
  hand = null;
  if (typeof Worker === "undefined" || typeof URL.createObjectURL !== "function") return hand;
  try {
    const url = URL.createObjectURL(new Blob([program(slices.toString())], { type: "text/javascript" }));
    const w = new Worker(url);
    w.onmessage = (e: MessageEvent<Reply>) => {
      const done = waiting.get(e.data.id);
      waiting.delete(e.data.id);
      done?.(e.data);
    };
    // Refused or broken: everyone waiting, and everyone after, is served on this thread
    w.onerror = () => {
      hand = null;
      w.terminate();
      const all = [...waiting.values()];
      waiting.clear();
      for (const done of all) done();
    };
    hand = w;
  } catch {}
  return hand;
}

async function elsewhere(url: string, cuts: readonly number[] | undefined, size: number): Promise<BandPack | undefined> {
  const w = helper();
  if (!w) return undefined;
  const r = await new Promise<Reply | undefined>((done) => {
    const order: Order = { id: ++orders, url: new URL(url, location.href).href, cuts: cuts ?? null, size, thin: THIN };
    waiting.set(order.id, done);
    w.postMessage(order);
  });
  if (!r?.bits) return undefined;
  return { w: r.w!, h: r.h!, nw: r.nw!, nh: r.nh!, bands: r.cuts!.map((q, i) => ({ y: q.y, h: q.h, dy: q.dy, bits: r.bits![i] })) };
}

/**
 * Slices a sheet into bands on another thread, from the file. Cutting an image element instead unpacks the whole
 * picture again for every band, on this thread: the shaft's first foes stopped the game for ten seconds.
 */
export async function bandsOf(
  source: string | HTMLImageElement,
  cuts?: readonly number[],
  size = 1,
): Promise<BandPack | undefined> {
  if (!able()) return undefined;
  const s = Math.min(1, Math.max(0.1, size));
  const file = typeof source === "string" ? source : source.src;
  if (file) {
    const pack = await elsewhere(file, cuts, s);
    if (pack) return pack;
  }
  let whole: ImageBitmap | undefined;
  const created: Band[] = [];
  try {
    let from: ImageBitmapSource;
    let nw: number;
    let nh: number;
    const reply = file ? await fetch(file).catch(() => undefined) : undefined;
    if (reply?.ok) {
      whole = await createImageBitmap(await reply.blob(), { premultiplyAlpha: "premultiply" });
      from = whole;
      nw = whole.width;
      nh = whole.height;
    } else if (typeof source !== "string" && source.complete && source.naturalWidth > 0) {
      from = source;
      nw = source.naturalWidth;
      nh = source.naturalHeight;
    } else return undefined;
    const destW = Math.max(1, Math.round(nw * s));
    const destH = Math.max(1, Math.round(nh * s));
    const bands = await Promise.all(slices(nh, s, THIN, cuts).map(async ({ y, h, dy, dh }) => {
      const less = s < 0.999 ? { resizeWidth: destW, resizeHeight: dh, resizeQuality: "high" as const } : {};
      const bits = await createImageBitmap(from, 0, y, nw, h, { premultiplyAlpha: "premultiply", ...less });
      const band: Band = { y, h, dy, bits };
      created.push(band);
      return band;
    }));
    whole?.close();
    return { w: destW, h: destH, nw, nh, bands };
  } catch {
    whole?.close();
    closeBands(created);
    return undefined;
  }
}
/** 128 px source strip (~0.5–1 MB scaled): uploads smoothly one strip per frame with sub-millisecond cost. */
const THIN = 128;
