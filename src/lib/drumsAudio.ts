/**
 * Compatibility facade over the unified site audio engine (`src/lib/siteAudio.ts`).
 * Keeps existing Drums of Liberation helpers working while delegating all
 * playback & crossfading to the shared single-AudioContext mixer.
 */

import { syncSiteAudio, unlockSiteAudio } from "@/lib/siteAudio";

export function unlockDrumsAudio(): void {
  unlockSiteAudio();
}

export async function startDrumsOfLiberation(): Promise<void> {
  syncSiteAudio("drums", true);
}

export function stopDrumsOfLiberation(): void {
  syncSiteAudio("lofi", false);
}
