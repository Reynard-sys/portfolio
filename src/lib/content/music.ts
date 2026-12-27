import { useEffect, useState } from "react";
import { CONTENT_URL } from "./config";

/** The song Rey is playing on Spotify, or the last one played. Empty until known. */
export function useLastSong(on: boolean): string {
  const [song, setSong] = useState("");
  useEffect(() => {
    if (!on) return setSong("");
    const stop = new AbortController();
    void fetch(`${CONTENT_URL}/functions/v1/studio?song=1`, { signal: stop.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((found) => { if (!stop.signal.aborted && typeof found?.song === "string") setSong(found.song); })
      .catch(() => {});
    return () => stop.abort();
  }, [on]);
  return song;
}
