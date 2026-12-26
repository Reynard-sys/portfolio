"use client";

import { sheetWindows } from "./acting";
import type { bounds } from "./celBounds";

export type LuffySheetId = keyof typeof bounds;
export const COMPACT_SCALE = 2 / 3;
const LOOKAHEAD_MS = 600;
const TIMEOUT_MS = 4500;

type Sheet = ImageBitmap | HTMLImageElement;
export interface LoadedLuffySheets {
  images: ReadonlyMap<LuffySheetId, Sheet>;
  scale: number;
  /** Playback is monotonic. Only commit a frame when its art is ready. */
  advance: (ms: number) => boolean;
}

// Probe one tiny transparent 4:4:4 AVIF locally before requesting any sheets.
// Only one format is fetched, including in browsers with no AVIF decoder.
async function supportsAvif() {
  const probe = new window.Image();
  probe.src = "data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAAXBtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAADRpbG9jAAAAAERAAAIAAQAAAAABlAABAAAAAAAAACUAAgAAAAABuQABAAAAAAAAABMAAAA4aWluZgAAAAAAAgAAABVpbmZlAgAAAAABAABhdjAxAAAAABVpbmZlAgAAAAACAABhdjAxAAAAAA5waXRtAAAAAAABAAAAr2lwcnAAAACKaXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAcAAAAAA5waXhpAAAAAAEIAAAAOGF1eEMAAAAAdXJuOm1wZWc6bXBlZ0I6Y2ljcDpzeXN0ZW1zOmF1eGlsaWFyeTphbHBoYQAAAAAdaXBtYQAAAAAAAAACAAEDgQIDAAIEhAIFhgAAABppcmVmAAAAAAAAAA5hdXhsAAIAAQABAAAAQG1kYXQSAAoHOAA2kBDQaTIYF4JjBMAAMoAAAABIVDZhrGS8xS4sgClAEgAKBBgANhUyCRZAAAEAAXVSIA==";
  try {
    await probe.decode();
    return probe.naturalWidth === 2;
  } catch {
    return false;
  }
}

function dispose(image: Sheet) {
  if ("close" in image) image.close();
  else image.removeAttribute("src");
}

/** Fetch every compressed sheet before the cut so playback never waits for the network.
 * Decode a rolling window, with a little over half a second of lead time. */
export function loadLuffySpriteSheets(onReady: (sheets: LoadedLuffySheets | null) => void) {
  const controller = new AbortController();
  const { signal } = controller;
  const images = new Map<LuffySheetId, Sheet>();
  const pending = new Map<LuffySheetId, Blob>();
  const release = () => controller.abort();
  const fail = () => {
    if (signal.aborted) return;
    release();
    onReady(null);
  };
  let timeout = window.setTimeout(fail, TIMEOUT_MS);
  signal.addEventListener("abort", () => {
    window.clearTimeout(timeout);
    pending.clear();
    images.forEach(dispose);
    images.clear();
  }, { once: true });

  const { connection } = window.navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
  const compact =
    Math.min(window.innerWidth, window.innerHeight) <= 500 ||
    !!connection?.saveData ||
    /2g|3g/.test(connection?.effectiveType ?? "");
  const root = `/images/intro-luffy/cels/${compact ? "compact/" : ""}`;

  let extension = ".webp";

  async function decode(key: LuffySheetId, data?: Blob) {
    let image: Sheet | undefined;
    if (data) {
      try {
        image = await window.createImageBitmap(data);
      } catch {
        // Some engines support ImageBitmap but cannot decode the selected format from a blob.
      }
    }
    if (!image) {
      if (signal.aborted) return;
      const img = new Image();
      const cancel = () => img.removeAttribute("src");
      signal.addEventListener("abort", cancel, { once: true });
      img.fetchPriority = "high";
      const url = data ? URL.createObjectURL(data) : root + key + extension;
      img.src = url;
      try {
        await img.decode();
        image = img;
      } finally {
        signal.removeEventListener("abort", cancel);
        if (data) URL.revokeObjectURL(url);
      }
    }
    if (signal.aborted) dispose(image);
    else images.set(key, image);
  }

  async function preload(key: LuffySheetId) {
    // On older browsers, let HTMLImageElement load and decode everything up front.
    if (typeof window.createImageBitmap !== "function") return decode(key);
    const res = await window.fetch(root + key + extension, { priority: "high", signal });
    if (!res.ok) throw new Error(`Intro sheet ${key}: ${res.status}`);
    const data = await res.blob();
    if (signal.aborted) return;
    if (sheetWindows.get(key)!.start <= LOOKAHEAD_MS) return decode(key, data);
    pending.set(key, data);
  }

  function advance(ms: number) {
    for (const [key, data] of pending) {
      if (sheetWindows.get(key)!.start > ms + LOOKAHEAD_MS) continue;
      pending.delete(key);
      void decode(key, data).catch(fail);
    }
    for (const [key, { start, end }] of sheetWindows) {
      if (ms >= start && ms < end && !images.has(key)) {
        if (!timeout) timeout = window.setTimeout(fail, TIMEOUT_MS);
        return false;
      }
    }
    if (timeout) {
      window.clearTimeout(timeout);
      timeout = 0;
    }
    for (const [key, image] of images) {
      if (ms < sheetWindows.get(key)!.end) continue;
      images.delete(key);
      dispose(image);
    }
    return true;
  }

  // Defer requests past React's Strict Mode setup/cleanup pass.
  queueMicrotask(async () => {
    if (signal.aborted) return;
    if (!compact && await supportsAvif()) extension = ".avif";
    if (signal.aborted) return;
    Promise.all(Array.from(sheetWindows.keys(), preload)).then(() => {
      if (signal.aborted) return;
      window.clearTimeout(timeout);
      timeout = 0;
      onReady({ images, scale: compact ? COMPACT_SCALE : 1, advance });
    }, fail);
  });
  return release;
}
