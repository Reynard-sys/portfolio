/**
 * Unified, sample-accurate gapless Web Audio engine for the portfolio:
 *
 * 1. Whole-site ambient BGM ("The Peak Lofi" — enhanced dreamy reverb loop):
 *    - Tempo: 115.94 BPM (exact 1:1 BPM match to Drums of Liberation via -3.38% warm tape slow)
 *    - Starts at 0.000s (full original twinkling intro), then loops gaplessly between
 *      loopStart = 4.140062s and loopEnd = 99.361729s (0.0ms reverb-folded seam)
 *    - Prefers 852 KB Opus (.ogg) with 1.2 MB AAC (.m4a) fallback for Safari/iOS.
 *
 * 2. Gear 5 theme ("The Drums of Liberation"):
 *    - Tempo: 115.94 BPM, exact loopEnd = 83.8389s
 *    - Prefers 380 KB Opus (.ogg) with 591 KB AAC (.m4a) fallback.
 *    - Lazily prefetched after BGM loads so the very first Gear 5 activation
 *      crossfades with 0ms network delay.
 *
 * 3. Seamless transitions:
 *    - Both tracks share one AudioContext clock and pass through dedicated
 *      low-pass BiquadFilterNode + GainNode pairs.
 *    - Switching between BGM <-> Drums performs an audio-thread-scheduled
 *      equal-power crossfade with complementary filter sweeps (warm low-pass
 *      veil out / silky bloom in) and preserves the lofi playback offset so
 *      exiting Gear 5 resumes the calm music right where it floated away.
 */

import type { ThemeMode } from "@/lib/theme";
import type { GearLevel, HakiKind } from "@/components/portfolio/portfolioData";

export type AudioTrackMode = "lofi" | "drums";
export type AudioPlaybackState = "playing" | "waiting-gesture" | "muted";

interface TrackConfig {
  oggUrl: string;
  m4aUrl: string;
  exactLoopStartSec: number;
  exactLoopEndSec: number;
  targetGain: number;
  openFreqHz: number;
  veiledFreqHz: number;
}

const TRACKS: Record<AudioTrackMode, TrackConfig> = {
  lofi: {
    oggUrl: "/audio/grand-line-lofi.ogg",
    m4aUrl: "/audio/grand-line-lofi.m4a",
    exactLoopStartSec: 4.140062,
    exactLoopEndSec: 99.361729,
    targetGain: 0.54,
    openFreqHz: 19500,
    veiledFreqHz: 380,
  },
  drums: {
    oggUrl: "/audio/drums-of-liberation.ogg",
    m4aUrl: "/audio/drums-of-liberation.m4a",
    exactLoopStartSec: 0,
    exactLoopEndSec: 83.8389,
    targetGain: 0.48,
    openFreqHz: 20000,
    veiledFreqHz: 580,
  },
};

const SILENT_FLOOR = 0.0001;

interface ActiveTrackSlot {
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  startedAtCtxSec: number;
  startOffsetSec: number;
  loopStartSec: number;
  loopEndSec: number;
  stopTimer: number | null;
}

let audioCtx: AudioContext | null = null;
let musicBus: GainNode | null = null;
const decodedBuffers: Partial<Record<AudioTrackMode, AudioBuffer>> = {};
const loadingPromises: Partial<Record<AudioTrackMode, Promise<AudioBuffer | null>>> = {};
const activeSlots: Partial<Record<AudioTrackMode, ActiveTrackSlot>> = {};

// Preserved resume position for the calm lofi track so toggling Gear 5 on/off
// lets the background music pick up seamlessly instead of restarting at bar 1.
let lofiResumeOffsetSec = 0;
let drumsPrefetchScheduled = false;

let desiredMode: AudioTrackMode = "lofi";
let desiredEnabled = true;
let transitionSeq = 0;

let playbackState: AudioPlaybackState = "waiting-gesture";
const stateListeners = new Set<(state: AudioPlaybackState) => void>();
let unlockListenersInstalled = false;

function emitPlaybackState(next: AudioPlaybackState): void {
  if (playbackState === next) return;
  playbackState = next;
  for (const fn of stateListeners) {
    try {
      fn(next);
    } catch {
      // ignore subscriber errors
    }
  }
}

export function getAudioPlaybackState(): AudioPlaybackState {
  return playbackState;
}

export function subscribeAudioPlaybackState(
  listener: (state: AudioPlaybackState) => void
): () => void {
  stateListeners.add(listener);
  listener(playbackState);
  return () => {
    stateListeners.delete(listener);
  };
}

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
      musicBus = audioCtx.createGain();
      musicBus.connect(audioCtx.destination);
      audioCtx.onstatechange = () => {
        if (
          audioCtx?.state === "running" &&
          desiredEnabled &&
          !activeSlots[desiredMode]
        ) {
          removeAutoplayUnlockListeners();
          void applyAudioTransition("unlock");
        }
      };
    } catch {
      return null;
    }
  }
  return audioCtx;
}

function getPreferredUrls(mode: AudioTrackMode): string[] {
  const cfg = TRACKS[mode];
  if (typeof document === "undefined") {
    return [cfg.oggUrl, cfg.m4aUrl];
  }
  try {
    const probe = document.createElement("audio");
    const canOpus = probe.canPlayType('audio/ogg; codecs="opus"') !== "";
    if (canOpus) {
      return [cfg.oggUrl, cfg.m4aUrl];
    }
  } catch {
    // ignore probe errors
  }
  return [cfg.m4aUrl, cfg.oggUrl];
}

async function loadTrackBuffer(
  ctx: AudioContext,
  mode: AudioTrackMode
): Promise<AudioBuffer | null> {
  const existing = decodedBuffers[mode];
  if (existing) return existing;
  const inflight = loadingPromises[mode];
  if (inflight) return inflight;

  const promise = (async () => {
    const urls = getPreferredUrls(mode);
    for (const url of urls) {
      try {
        const res = await fetch(url, { priority: "low" });
        if (!res.ok) continue;
        const arrayBuf = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        decodedBuffers[mode] = decoded;
        return decoded;
      } catch {
        // Fall through to secondary codec
      }
    }
    delete loadingPromises[mode];
    return null;
  })();

  loadingPromises[mode] = promise;
  return promise;
}

function scheduleDrumsPrefetch(): void {
  if (drumsPrefetchScheduled || decodedBuffers.drums || typeof window === "undefined") {
    return;
  }
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) {
    return;
  }
  drumsPrefetchScheduled = true;
  const run = () => {
    const ctx = getAudioContext();
    if (!ctx || decodedBuffers.drums) return;
    void loadTrackBuffer(ctx, "drums");
  };
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === "function") {
    win.requestIdleCallback(run, { timeout: 3000 });
  } else {
    window.setTimeout(run, 1800);
  }
}

/**
 * Safely freezes an AudioParam at `now` across Chrome, Firefox, and Safari
 * so re-triggering or reversing a crossfade mid-ramp never pops or throws.
 */
function holdParamAt(param: AudioParam, now: number, minValue?: number): number {
  const anyParam = param as AudioParam & {
    cancelAndHoldAtTime?: (cancelTime: number) => AudioParam;
  };
  const currentVal = minValue !== undefined ? Math.max(minValue, param.value) : param.value;
  try {
    if (typeof anyParam.cancelAndHoldAtTime === "function") {
      anyParam.cancelAndHoldAtTime(now);
      if (minValue !== undefined && param.value < minValue) {
        param.setValueAtTime(minValue, now);
      }
      return Math.max(minValue ?? -Infinity, param.value);
    }
  } catch {
    // Fall back to standard cancel + anchor
  }
  param.cancelScheduledValues(now);
  param.setValueAtTime(currentVal, now);
  return currentVal;
}

function computeSlotPlaybackOffset(slot: ActiveTrackSlot, now: number): number {
  const elapsed = Math.max(0, now - slot.startedAtCtxSec);
  const raw = slot.startOffsetSec + elapsed;
  if (slot.loopEndSec <= 0) return 0;
  if (raw < slot.loopEndSec) return raw;
  const loopSpan = slot.loopEndSec - slot.loopStartSec;
  if (loopSpan <= 0) return 0;
  return slot.loopStartSec + ((raw - slot.loopStartSec) % loopSpan);
}

function teardownSlot(mode: AudioTrackMode, expectedSlot: ActiveTrackSlot): void {
  if (expectedSlot.stopTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(expectedSlot.stopTimer);
    expectedSlot.stopTimer = null;
  }
  if (activeSlots[mode] === expectedSlot) {
    delete activeSlots[mode];
  }
  try {
    expectedSlot.source.stop();
  } catch {
    // already stopped
  }
  try {
    expectedSlot.source.disconnect();
    expectedSlot.filter.disconnect();
    expectedSlot.gain.disconnect();
  } catch {
    // already disconnected
  }
}

/**
 * Builds a smooth Float32Array curve for AudioParam.setValueCurveAtTime so
 * multi-second crossfades feel perceptually gradual (no "silent then sudden"
 * exponential jump) and seamlessly start from the exact live value.
 */
function buildFadeCurve(
  from: number,
  to: number,
  options: {
    steps?: number;
    holdFraction?: number;
    shape?: "fade-in" | "fade-out";
  } = {}
): Float32Array<ArrayBuffer> {
  const steps = options.steps ?? 64;
  const holdFraction = Math.max(0, Math.min(0.45, options.holdFraction ?? 0));
  const shape = options.shape ?? (to >= from ? "fade-in" : "fade-out");
  const curve = new Float32Array(new ArrayBuffer(steps * 4));

  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    if (t <= holdFraction) {
      // Gentle barely-noticeable soften during hold so the outgoing track
      // stays clearly present at first before gliding away
      const ht = holdFraction > 0 ? t / holdFraction : 0;
      const microDrop = shape === "fade-out" ? 0.05 * ht : 0;
      curve[i] = from + (to - from) * microDrop;
      continue;
    }

    const u = (t - holdFraction) / (1 - holdFraction);
    let eased: number;
    if (shape === "fade-in") {
      // True equal-power sine curve: audible right from the very first beat
      // (~20% at 13%, ~71% at 50%) so opening transients are clearly heard
      // while still feeling silky and never sudden
      eased = Math.sin(u * Math.PI * 0.5);
    } else {
      // Silky raised-cosine fade-out from the subtle hold level cleanly to 0
      const startFrac = holdFraction > 0 ? 0.05 : 0;
      const cosEase = 0.5 * (1 - Math.cos(u * Math.PI));
      eased = startFrac + (1 - startFrac) * cosEase;
    }
    curve[i] = from + (to - from) * eased;
  }

  curve[0] = from;
  curve[steps - 1] = to;
  return curve;
}

/**
 * Smoothly fades a track down with a warm low-pass veil, saving its exact
 * loop position (for lofi) and tearing down cleanly once silence is reached.
 * If the same track is re-activated before the fade completes, the timer is
 * cancelled and the live voice ramps back up seamlessly with zero clicks.
 */
function fadeOutTrack(
  mode: AudioTrackMode,
  options: { fadeSec: number; veilFilter: boolean; holdFraction?: number }
): void {
  const ctx = audioCtx;
  const slot = activeSlots[mode];
  if (!ctx || !slot) return;

  const cfg = TRACKS[mode];
  const now = ctx.currentTime;
  const fadeSec = Math.max(0.08, options.fadeSec);
  const holdFraction = options.holdFraction ?? 0;

  if (slot.stopTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(slot.stopTimer);
    slot.stopTimer = null;
  }

  // Remember exact lofi position at transition time
  if (mode === "lofi") {
    lofiResumeOffsetSec = computeSlotPlaybackOffset(slot, now);
  }

  try {
    const startGain = Math.max(0, holdParamAt(slot.gain.gain, now, 0));
    const gainCurve = buildFadeCurve(startGain, 0, {
      holdFraction,
      shape: "fade-out",
    });
    slot.gain.gain.setValueCurveAtTime(gainCurve, now, fadeSec);

    if (options.veilFilter) {
      const startFreq = Math.max(120, holdParamAt(slot.filter.frequency, now, 120));
      const holdSec = fadeSec * holdFraction;
      if (holdSec > 0.01) {
        slot.filter.frequency.setValueAtTime(startFreq, now + holdSec);
      }
      slot.filter.frequency.exponentialRampToValueAtTime(
        cfg.veiledFreqHz,
        now + fadeSec * 0.94
      );
    }
  } catch {
    teardownSlot(mode, slot);
    return;
  }

  const cleanupMs = Math.ceil((fadeSec + 0.12) * 1000);
  slot.stopTimer = window.setTimeout(() => {
    if (mode === "lofi") {
      lofiResumeOffsetSec = computeSlotPlaybackOffset(slot, ctx.currentTime);
    }
    teardownSlot(mode, slot);
  }, cleanupMs);
}

/**
 * Smoothly starts (or revives mid-fade) a track with an optional warm filter
 * bloom and delay offset so crossfades feel musical and seamless.
 */
async function fadeInTrack(
  mode: AudioTrackMode,
  mySeq: number,
  options: {
    fadeSec: number;
    delaySec?: number;
    startFilterHz?: number;
    filterOpenSec?: number;
    gradualCurve?: boolean;
  }
): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return;

  const cfg = TRACKS[mode];
  const fadeSec = Math.max(0.06, options.fadeSec);
  const delaySec = Math.max(0, options.delaySec ?? 0);
  const filterOpenSec = Math.max(0.08, options.filterOpenSec ?? fadeSec * 0.9);

  // If this track already has a live slot (either playing or still fading out),
  // seamlessly bend its gain & filter right back up — zero overlap, zero glitch!
  const existing = activeSlots[mode];
  if (existing) {
    if (existing.stopTimer !== null && typeof window !== "undefined") {
      window.clearTimeout(existing.stopTimer);
      existing.stopTimer = null;
    }
    const now = ctx.currentTime;
    const t0 = now + delaySec;
    const currentGain = Math.max(0, holdParamAt(existing.gain.gain, now, 0));
    if (delaySec > 0) {
      existing.gain.gain.setValueAtTime(currentGain, t0);
    }
    const inCurve = buildFadeCurve(currentGain, cfg.targetGain, {
      shape: "fade-in",
    });
    existing.gain.gain.setValueCurveAtTime(inCurve, t0, fadeSec);

    const currentFreq = Math.max(120, holdParamAt(existing.filter.frequency, now, 120));
    if (delaySec > 0) {
      existing.filter.frequency.setValueAtTime(currentFreq, t0);
    }
    existing.filter.frequency.exponentialRampToValueAtTime(
      cfg.openFreqHz,
      t0 + filterOpenSec
    );
    emitPlaybackState("playing");
    return;
  }

  const buffer = await loadTrackBuffer(ctx, mode);
  if (!buffer || mySeq !== transitionSeq || !desiredEnabled || desiredMode !== mode) {
    return;
  }

  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      // Waiting on browser user-gesture unlock
    }
  }
  if (mySeq !== transitionSeq || !desiredEnabled || desiredMode !== mode) {
    return;
  }
  if (ctx.state !== "running") {
    installAutoplayUnlockListeners();
    emitPlaybackState("waiting-gesture");
    return;
  }

  // Re-check in case a concurrent call already created the slot while decoding
  if (activeSlots[mode]) {
    await fadeInTrack(mode, mySeq, options);
    return;
  }

  const loopEnd = Math.min(buffer.duration, cfg.exactLoopEndSec);
  const loopStart = Math.min(cfg.exactLoopStartSec, Math.max(0, loopEnd - 1));
  const startOffset =
    mode === "lofi" && loopEnd > 0
      ? lofiResumeOffsetSec < loopEnd
        ? lofiResumeOffsetSec
        : loopStart + ((lofiResumeOffsetSec - loopStart) % Math.max(0.1, loopEnd - loopStart))
      : 0;

  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  source.buffer = buffer;
  source.loop = true;
  source.loopStart = loopStart;
  source.loopEnd = loopEnd;

  filter.type = "lowpass";
  filter.Q.value = 0.65;

  const now = ctx.currentTime;
  const t0 = now + delaySec;
  const initFreq = options.startFilterHz ?? cfg.openFreqHz;

  filter.frequency.setValueAtTime(initFreq, now);
  if (initFreq < cfg.openFreqHz) {
    filter.frequency.setValueAtTime(initFreq, t0);
    filter.frequency.exponentialRampToValueAtTime(cfg.openFreqHz, t0 + filterOpenSec);
  }

  if (options.gradualCurve) {
    gain.gain.setValueAtTime(0, now);
    const inCurve = buildFadeCurve(0, cfg.targetGain, { shape: "fade-in" });
    gain.gain.setValueCurveAtTime(inCurve, t0, fadeSec);
  } else {
    gain.gain.setValueAtTime(SILENT_FLOOR, now);
    gain.gain.setValueAtTime(SILENT_FLOOR, t0);
    gain.gain.exponentialRampToValueAtTime(cfg.targetGain, t0 + fadeSec);
  }

  source.connect(filter);
  filter.connect(gain);
  gain.connect(musicBus ?? ctx.destination);
  source.start(t0, startOffset);

  activeSlots[mode] = {
    source,
    filter,
    gain,
    startedAtCtxSec: t0,
    startOffsetSec: startOffset,
    loopStartSec: loopStart,
    loopEndSec: loopEnd,
    stopTimer: null,
  };

  removeAutoplayUnlockListeners();
  emitPlaybackState("playing");

  // Once the calm BGM is loaded and running, quietly prefetch Drums of Liberation
  // in idle time so the very first Gear 5 activation crossfades with 0ms latency!
  if (mode === "lofi") {
    scheduleDrumsPrefetch();
  }
}

function handleGlobalUserGesture(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    void ctx
      .resume()
      .then(() => {
        if (ctx.state === "running") {
          removeAutoplayUnlockListeners();
          if (desiredEnabled) {
            void applyAudioTransition("unlock");
          }
        }
      })
      .catch(() => {});
  } else if (ctx.state === "running") {
    removeAutoplayUnlockListeners();
    if (desiredEnabled && !activeSlots[desiredMode]) {
      void applyAudioTransition("unlock");
    }
  }
}

/**
 * Attempts `ctx.resume()` without hanging indefinitely when the browser's
 * autoplay policy holds the promise pending until a user gesture.
 */
async function tryResumeNow(ctx: AudioContext, timeoutMs = 120): Promise<boolean> {
  if (ctx.state === "running") return true;
  try {
    await Promise.race([
      ctx.resume(),
      new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    // Blocked by autoplay policy until first user gesture
  }
  return (ctx.state as AudioContextState) === "running";
}

function installAutoplayUnlockListeners(): void {
  if (unlockListenersInstalled || typeof window === "undefined") return;
  unlockListenersInstalled = true;
  const opts: AddEventListenerOptions = { capture: true, passive: true };
  window.addEventListener("pointerdown", handleGlobalUserGesture, opts);
  window.addEventListener("pointerup", handleGlobalUserGesture, opts);
  window.addEventListener("mousedown", handleGlobalUserGesture, opts);
  window.addEventListener("click", handleGlobalUserGesture, opts);
  window.addEventListener("keydown", handleGlobalUserGesture, opts);
  window.addEventListener("touchstart", handleGlobalUserGesture, opts);
  window.addEventListener("touchend", handleGlobalUserGesture, opts);
}

function removeAutoplayUnlockListeners(): void {
  if (!unlockListenersInstalled || typeof window === "undefined") return;
  unlockListenersInstalled = false;
  const opts: AddEventListenerOptions = { capture: true };
  window.removeEventListener("pointerdown", handleGlobalUserGesture, opts);
  window.removeEventListener("pointerup", handleGlobalUserGesture, opts);
  window.removeEventListener("mousedown", handleGlobalUserGesture, opts);
  window.removeEventListener("click", handleGlobalUserGesture, opts);
  window.removeEventListener("keydown", handleGlobalUserGesture, opts);
  window.removeEventListener("touchstart", handleGlobalUserGesture, opts);
  window.removeEventListener("touchend", handleGlobalUserGesture, opts);
}

// Numeric Gear 5 uses the drums alone. The light theme switch has its own cartoon cue.
type CueKind = HakiKind | Exclude<GearLevel, 0 | 5> | ThemeMode;
export type SiteCue = { play: () => void; cancel: () => void };

// Release the music dip after the main accent, in seconds from cue start.
const SITE_CUES: Record<CueKind, { file: string; release: number; duck?: number }> = {
  armament: { file: "haki-armament", release: 0.46 },
  observation: { file: "haki-observation", release: 0.78, duck: 0.5 },
  conqueror: { file: "haki-conqueror", release: 1.06 },
  2: { file: "gear2", release: 0.87 },
  3: { file: "gear3", release: 0.7 },
  4: { file: "gear4", release: 1.32 },
  gear5: { file: "theme-toon", release: 1.65, duck: 0.58 },
  blackbeard: { file: "theme-black-hole", release: 1.26, duck: 0.53 },
};
const cueBuffers = new Map<string, Promise<AudioBuffer | null>>();
let cueSequence = 0;
let activeCue: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

function loadSiteCue(ctx: AudioContext, file: string) {
  const cached = cueBuffers.get(file);
  if (cached) return cached;
  const loading = fetch(`/audio/${file}.mp3`, { priority: "low" })
    .then(async (response) => {
      if (!response.ok) throw new Error("Sound effect unavailable");
      return ctx.decodeAudioData(await response.arrayBuffer());
    })
    .catch(() => {
      cueBuffers.delete(file);
      return null;
    });
  cueBuffers.set(file, loading);
  return loading;
}

export function preloadSiteCues(): void {
  const ctx = getAudioContext();
  if (!ctx || !desiredEnabled) return;
  for (const { file } of Object.values(SITE_CUES)) void loadSiteCue(ctx, file);
}

function stopSiteCue(): void {
  cueSequence++;
  if (!activeCue || !audioCtx) return;
  const now = audioCtx.currentTime;
  const { source, gain } = activeCue;
  activeCue = null;
  gain.gain.setTargetAtTime(0, now, 0.005);
  source.stop(now + 0.03);
  if (musicBus) {
    holdParamAt(musicBus.gain, now);
    musicBus.gain.setTargetAtTime(1, now, 0.06);
  }
}

// Prepare during the gesture so mobile audio can unlock. The caller starts
// the cue once, either immediately or on the transformation's first frame.
export function prepareSiteCue(kind: CueKind | 0 | 5 | null): SiteCue | undefined {
  stopSiteCue();
  if (!kind || kind === 5 || !desiredEnabled) return;
  const ctx = getAudioContext();
  if (!ctx || !musicBus) return;
  const music = musicBus.gain;
  const sequence = cueSequence;
  const { file, release, duck = 0.64 } = SITE_CUES[kind];
  const ready = Promise.all([loadSiteCue(ctx, file), tryResumeNow(ctx)]);
  let started = false;

  const play = async () => {
    if (started || sequence !== cueSequence) return;
    started = true;
    const start = ctx.currentTime;
    const [buffer, running] = await ready;
    if (!running || !buffer || sequence !== cueSequence) return;
    // A cold decode can finish mid-animation. Join at the current frame
    // instead of replaying a late wind-up, and skip a stale cue entirely.
    const delay = ctx.currentTime - start;
    if (delay > 0.4) return;
    const offset = delay > 0.035 ? delay : 0;

    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    const now = ctx.currentTime;
    gain.gain.value = 0.58;
    if (offset > 0) {
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.58, now + 0.005);
    }
    source.connect(gain).connect(ctx.destination);
    activeCue = { source, gain };
    source.onended = () => {
      if (activeCue?.source === source) activeCue = null;
      source.disconnect();
      gain.disconnect();
    };

    // Dip both tracks together without disturbing any in-flight Gear 5 crossfade.
    holdParamAt(music, now);
    music.setTargetAtTime(duck, now, 0.016);
    music.setTargetAtTime(1, now + release - offset, 0.14);
    source.start(now, offset);
  };
  return {
    play,
    cancel: () => {
      if (sequence === cueSequence) stopSiteCue();
    },
  };
}

type TransitionReason = "sync" | "unlock";

async function applyAudioTransition(reason: TransitionReason): Promise<void> {
  const mySeq = ++transitionSeq;
  const ctx = getAudioContext();
  if (!ctx) return;

  if (!desiredEnabled) {
    removeAutoplayUnlockListeners();
    fadeOutTrack("lofi", { fadeSec: 0.58, veilFilter: true });
    fadeOutTrack("drums", { fadeSec: 0.62, veilFilter: true });
    emitPlaybackState("muted");
    return;
  }

  // Start fetching & decoding immediately in parallel with trying to resume
  // AudioContext (never block download on a suspended AudioContext!).
  const bufferPromise = loadTrackBuffer(ctx, desiredMode);

  if (ctx.state === "suspended") {
    installAutoplayUnlockListeners();
    const resumed = await tryResumeNow(ctx, 120);
    if (mySeq !== transitionSeq || !desiredEnabled) return;
    if (!resumed) {
      emitPlaybackState("waiting-gesture");
      // Keep buffer loading in the background so the first tap plays with 0ms lag
      void bufferPromise;
      return;
    }
  }

  // Ensure target track buffer is decoded BEFORE dipping the outgoing track so
  // even on slow networks there is NEVER a silent gap during a crossfade!
  const targetBuffer = await bufferPromise;
  if (!targetBuffer || mySeq !== transitionSeq || !desiredEnabled) return;

  if (ctx.state !== "running") {
    const resumed = await tryResumeNow(ctx, 80);
    if (mySeq !== transitionSeq || !desiredEnabled) return;
    if (!resumed) {
      installAutoplayUnlockListeners();
      emitPlaybackState("waiting-gesture");
      return;
    }
  }

  const enteringDrums = desiredMode === "drums";
  const otherMode: AudioTrackMode = enteringDrums ? "lofi" : "drums";
  const otherWasActive = Boolean(activeSlots[otherMode]);

  if (enteringDrums) {
    // SMOOTH EQUAL-POWER CROSSFADE: Calm Lofi -> Drums of Liberation
    // Lofi stays present briefly (~0.22s) then smoothly fades out over 1.55s
    // while Drums of Liberation enters clearly on the opening beats over 1.15s.
    if (otherWasActive) {
      fadeOutTrack("lofi", {
        fadeSec: 1.55,
        veilFilter: true,
        holdFraction: 0.14, // ~0.22s overlap with the opening drum hits
      });
    }
    await fadeInTrack("drums", mySeq, {
      fadeSec: otherWasActive ? 1.15 : 0.45,
      delaySec: 0,
      startFilterHz: otherWasActive ? 2800 : 6000,
      filterOpenSec: otherWasActive ? 0.55 : 0.3,
      gradualCurve: true,
    });
  } else {
    // SMOOTH EQUAL-POWER CROSSFADE: Drums of Liberation -> Calm Lofi BGM
    // Drums fades out smoothly over 1.15s while Lofi rises cleanly back in over 1.35s.
    // On fresh initial start (offset 0), let the song's own natural opening intro
    // play completely unobstructed with a clean 80ms de-click ramp.
    if (otherWasActive) {
      fadeOutTrack("drums", {
        fadeSec: 1.15,
        veilFilter: true,
        holdFraction: 0.08,
      });
    }
    const isFreshIntroStart = !otherWasActive && lofiResumeOffsetSec < 0.05;
    await fadeInTrack("lofi", mySeq, {
      fadeSec: otherWasActive
        ? 1.35
        : isFreshIntroStart
        ? 0.08
        : reason === "unlock"
        ? 0.45
        : 0.55,
      delaySec: otherWasActive ? 0.12 : 0,
      startFilterHz: otherWasActive
        ? 900
        : isFreshIntroStart
        ? TRACKS.lofi.openFreqHz
        : 3200,
      filterOpenSec: otherWasActive ? 1.0 : 0.45,
      gradualCurve: otherWasActive,
    });
  }
}

/**
 * Eagerly begins fetching & decoding the site background music so playback can
 * start immediately as soon as the site/intro opens.
 */
export function preloadSiteLofi(): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return Promise.resolve();
  return loadTrackBuffer(ctx, "lofi").then(() => undefined);
}

/**
 * Call synchronously inside click/tap handlers so Safari & mobile browsers
 * unlock AudioContext on the exact user gesture before async decoding completes.
 */
export function unlockSiteAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx
      .resume()
      .then(() => {
        if (ctx.state === "running") {
          removeAutoplayUnlockListeners();
          if (desiredEnabled && !activeSlots[desiredMode]) {
            void applyAudioTransition("unlock");
          }
        }
      })
      .catch(() => {});
  }
}

/**
 * Declarative controller for whole-site audio:
 * - mode: "lofi" (normal browsing) or "drums" (Gear 5 active)
 * - enabled: master audio toggle (true = active, false = muted)
 */
export function syncSiteAudio(mode: AudioTrackMode, enabled: boolean): void {
  desiredMode = mode;
  desiredEnabled = enabled;
  if (!enabled) stopSiteCue();
  void applyAudioTransition("sync");
}

/**
 * Cleanly fades out and releases all audio (e.g. on root unmount).
 */
export function stopAllSiteAudio(fadeSec = 0.55): void {
  transitionSeq++;
  desiredEnabled = false;
  stopSiteCue();
  removeAutoplayUnlockListeners();
  fadeOutTrack("lofi", { fadeSec, veilFilter: true });
  fadeOutTrack("drums", { fadeSec, veilFilter: true });
  emitPlaybackState("muted");
}
