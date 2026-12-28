import test from "node:test";
import assert from "node:assert/strict";
import { spotifySong } from "../src/lib/content/music";

test("links to the exact Spotify recording for current and recent plays", () => {
  const track = { song: "Night Drive, The Example Band", trackId: "0123456789abcdefghijAB" };
  const href = "https://open.spotify.com/track/0123456789abcdefghijAB";
  assert.deepEqual(spotifySong({ ...track, isPlaying: true }), { title: track.song, href, label: "Now Playing" });
  assert.deepEqual(spotifySong({ ...track, isPlaying: false }), { title: track.song, href, label: "Last Played" });
});

test("older responses search Spotify by title and artist until a track ID is available", () => {
  const song = "Here & Now / Live, A #1";
  assert.deepEqual(spotifySong({ song }), {
    title: song,
    label: "Listening To",
    href: "https://open.spotify.com/search/Here%20%26%20Now%20%2F%20Live%2C%20A%20%231",
  });
});

test("disconnected or empty playback leaves the song card out", () => {
  assert.equal(spotifySong(null), null);
  assert.equal(spotifySong({ song: " " }), null);
  assert.equal(spotifySong({ song: 42 }), null);
});
