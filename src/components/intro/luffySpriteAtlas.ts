"use client";

import { bounds } from "./celBounds";

export type LuffySheetId = keyof typeof bounds;
export type LoadedLuffySheets = Record<LuffySheetId, ImageBitmap | HTMLImageElement>;
let loading: Promise<LoadedLuffySheets | null> | undefined;

// Bitmaps are unpacked off the main thread and stay unpacked. A plain image may be
// dropped and decoded again in the middle of the cut, which costs several frames.
async function decode(key: LuffySheetId) {
  const url = `/images/intro-luffy/cels/${key}.webp`;
  if (typeof createImageBitmap === "function") {
    try {
      const res = await fetch(url, { priority: "high" });
      if (res.ok) return [key, await createImageBitmap(await res.blob())] as const;
    } catch {
      // Older engines draw from the element instead
    }
  }
  const img = new Image();
  img.fetchPriority = "high";
  img.src = url;
  await img.decode();
  return [key, img] as const;
}

/** Gives the memory back once the cut is over. Seven sheets are about 44 MB. */
export function releaseLuffySpriteSheets() {
  const done = loading;
  loading = undefined;
  void done?.then((sheets) => {
    if (sheets) for (const sheet of Object.values(sheets)) if ("close" in sheet) sheet.close();
  });
}

// Share one decode across React mounts. On a stalled connection let the page
// open, and allow the next replay to retry.
export function loadLuffySpriteSheets() {
  if (loading) return loading;
  const keys = Object.keys(bounds) as LuffySheetId[];
  loading = new Promise<LoadedLuffySheets | null>((resolve) => {
    const timeout = window.setTimeout(() => resolve(null), 4500);
    Promise.all(keys.map(decode))
      .then((entries) => resolve(Object.fromEntries(entries) as LoadedLuffySheets))
      .catch(() => resolve(null))
      .finally(() => window.clearTimeout(timeout));
  });
  loading.then((sheets) => {
    if (!sheets) loading = undefined;
  });
  return loading;
}
