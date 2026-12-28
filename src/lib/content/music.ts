import { useSyncExternalStore } from "react";
import { CONTENT_URL } from "./config";

export function spotifySong(data: { song?: unknown; trackId?: unknown; isPlaying?: unknown } | null) {
  const title = typeof data?.song === "string" ? data.song.trim() : "";
  if (!title) return null;
  const id = data?.trackId;
  return {
    title,
    label: data?.isPlaying === true ? "Now Playing" : data?.isPlaying === false ? "Last Played" : "Listening To",
    // Older studio responses only include the song and artist.
    href: typeof id === "string" && /^[a-zA-Z0-9]+$/.test(id)
      ? `https://open.spotify.com/track/${id}`
      : `https://open.spotify.com/search/${encodeURIComponent(title)}`,
  };
}

// The hidden sizing page mounts first. Share its request and snapshot with
// every sheet drawn during a flip and the visible page that replaces them.
let song: ReturnType<typeof spotifySong> | undefined;
let refreshAt = 0;
const listeners = new Set<() => void>();

async function refresh() {
  refreshAt = Infinity;
  try {
    const response = await fetch(`${CONTENT_URL}/functions/v1/studio?song=1`, { signal: AbortSignal.timeout(15000) });
    if (response.ok) song = spotifySong(await response.json());
  } catch {
    // Keep the previous song on a transient network error.
  } finally {
    song ??= null;
    refreshAt = Date.now() + 60_000;
    listeners.forEach((notify) => notify());
  }
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  if (Date.now() >= refreshAt) void refresh();
  return () => { listeners.delete(notify); };
}

const snapshot = () => song;
const loading = () => undefined;

/** Undefined while loading, null when no song is available. */
export function useLastSong() {
  return useSyncExternalStore(subscribe, snapshot, loading);
}
