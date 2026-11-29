/**
 * Browser-optimized, sample-accurate gapless Web Audio player for Gear 5's
 * "The Drums of Liberation".
 *
 * - Lazily fetches on first Gear 5 activation (0 KB on initial page load).
 * - Prefers 380 KB Opus (.ogg) with 591 KB AAC (.m4a) fallback for Safari/iOS.
 * - Uses AudioBufferSourceNode (loop=true, exact loopEnd=83.8389s) so the
 *   tempo-locked, reverb-folded seam loops with 0.0ms gap and zero clicks.
 * - Audio-thread-scheduled smooth exponential fade-in (320ms) and fade-out
 *   (620ms) for both Muting AND exiting Gear 5 (unaffected by UI re-renders).
 */

const EXACT_LOOP_END_SEC = 83.8389;
const TARGET_VOLUME = 0.48;
const FADE_IN_SEC = 0.32;
const FADE_OUT_SEC = 0.62;
const SILENT_FLOOR = 0.0001;

let audioCtx: AudioContext | null = null;
let decodedBuffer: AudioBuffer | null = null;
let loadingPromise: Promise<AudioBuffer | null> | null = null;

let activeSource: AudioBufferSourceNode | null = null;
let activeGain: GainNode | null = null;
let playSession = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      audioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

function getPreferredAudioUrls(): string[] {
  if (typeof document === "undefined") {
    return ["/audio/drums-of-liberation.ogg", "/audio/drums-of-liberation.m4a"];
  }
  try {
    const probe = document.createElement("audio");
    const canOpus = probe.canPlayType('audio/ogg; codecs="opus"') !== "";
    if (canOpus) {
      return ["/audio/drums-of-liberation.ogg", "/audio/drums-of-liberation.m4a"];
    }
  } catch {
    // ignore probe errors
  }
  return ["/audio/drums-of-liberation.m4a", "/audio/drums-of-liberation.ogg"];
}

async function loadDrumsBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (decodedBuffer) return decodedBuffer;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const urls = getPreferredAudioUrls();
    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const arrayBuf = await res.arrayBuffer();
        const buf = await ctx.decodeAudioData(arrayBuf.slice(0));
        decodedBuffer = buf;
        return buf;
      } catch {
        // Try next codec fallback
      }
    }
    loadingPromise = null;
    return null;
  })();

  return loadingPromise;
}

/**
 * Call synchronously inside a click/tap handler so Safari & mobile browsers
 * unlock AudioContext on the exact user gesture before async decoding completes.
 */
export function unlockDrumsAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
}

export async function startDrumsOfLiberation(): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return;

  const mySession = ++playSession;

  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
  } catch {
    // Autoplay may require user gesture; safe to ignore
  }

  // If already playing smoothly, simply ramp gain back up smoothly
  if (activeSource && activeGain) {
    const now = ctx.currentTime;
    const current = Math.max(SILENT_FLOOR, activeGain.gain.value);
    activeGain.gain.cancelScheduledValues(now);
    activeGain.gain.setValueAtTime(current, now);
    activeGain.gain.exponentialRampToValueAtTime(TARGET_VOLUME, now + FADE_IN_SEC);
    return;
  }

  const buffer = await loadDrumsBuffer(ctx);
  if (!buffer || mySession !== playSession) return;

  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
  } catch {
    // ignore
  }
  if (mySession !== playSession) return;

  const source = ctx.createBufferSource();
  const gain = ctx.createGain();

  source.buffer = buffer;
  source.loop = true;
  source.loopStart = 0;
  source.loopEnd = Math.min(buffer.duration, EXACT_LOOP_END_SEC);

  const now = ctx.currentTime;
  gain.gain.setValueAtTime(SILENT_FLOOR, now);
  gain.gain.exponentialRampToValueAtTime(TARGET_VOLUME, now + FADE_IN_SEC);

  source.connect(gain);
  gain.connect(ctx.destination);
  source.start(now, 0);

  activeSource = source;
  activeGain = gain;
}

/**
 * Smoothly fades out the Drums of Liberation on the dedicated Web Audio thread
 * (perceptual exponential dB curve over 620ms) and stops/disconnects cleanly
 * via native audio-thread scheduling so UI re-renders never chop the tail.
 */
export function stopDrumsOfLiberation(fadeSec = FADE_OUT_SEC): void {
  playSession++;

  if (!audioCtx || !activeSource || !activeGain) return;

  const ctx = audioCtx;
  const srcToStop = activeSource;
  const gainToFade = activeGain;
  activeSource = null;
  activeGain = null;

  try {
    const now = ctx.currentTime;
    const current = Math.max(SILENT_FLOOR, gainToFade.gain.value);

    // Perceptually smooth exponential dB fade-out to silence
    gainToFade.gain.cancelScheduledValues(now);
    gainToFade.gain.setValueAtTime(current, now);
    gainToFade.gain.exponentialRampToValueAtTime(SILENT_FLOOR, now + fadeSec);
    // Final 25ms linear settle to exact 0.0 prevents any tiny stop-edge pop
    gainToFade.gain.linearRampToValueAtTime(0, now + fadeSec + 0.025);

    srcToStop.onended = () => {
      try {
        srcToStop.disconnect();
        gainToFade.disconnect();
      } catch {
        // already disconnected
      }
    };

    // Schedule stop natively on the audio clock right after fade hits 0.0
    srcToStop.stop(now + fadeSec + 0.04);
  } catch {
    try {
      srcToStop.stop();
      srcToStop.disconnect();
      gainToFade.disconnect();
    } catch {
      // ignore
    }
  }
}
