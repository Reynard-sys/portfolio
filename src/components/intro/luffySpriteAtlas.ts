"use client";

import { bounds } from "./celBounds";

export type LuffySheetId = keyof typeof bounds;
export type LoadedLuffySheets = Record<LuffySheetId, HTMLImageElement>;
let loading: Promise<LoadedLuffySheets | null> | undefined;

async function decode(key: LuffySheetId) {
  const img = new Image();
  img.fetchPriority = "high";
  img.src = `/images/intro-luffy/cels/${key}.webp`;
  await img.decode();
  return [key, img] as const;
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
