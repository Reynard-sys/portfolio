/**
 * Unified, sample-accurate gapless Web Audio engine for the portfolio:
 *
 * 1. Whole-site ambient BGM ("The Peak Lofi" — enhanced dreamy reverb loop):
 *    - Tempo: 115.94 BPM (exact 1:1 BPM match to Drums of Liberation via -3.38% warm tape slow)
 *    - Sample-accurate reverb-folded loop (exact loopEnd = 91.081604s, 0.0ms seam)
 *    - Prefers 777 KB Opus (.ogg) with 1.1 MB AAC (.m4a) fallback for Safari/iOS.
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

export type AudioTrackMode = "lofi" | "drums";
export type AudioPlaybackState = "playing" | "waiting-gesture" | "muted";

interface TrackConfig {
  oggUrl: string;
  m4aUrl: string;
  exactLoopEndSec: number;
  targetGain: number;
  openFreqHz: number;
  veiledFreqHz: number;
}

const TRACKS: Record<AudioTrackMode, TrackConfig> = {
  lofi: {
    oggUrl: "/audio/grand-line-lofi.ogg",
    m4aUrl: "/audio/grand-line-lofi.m4a",
    exactLoopEndSec: 91.081604,
    targetGain: 0.54,
    openFreqHz: 19500,
    veiledFreqHz: 380,
  },
  drums: {
    oggUrl: "/audio/drums-of-liberation.ogg",
    m4aUrl: "/audio/drums-of-liberation.m4a",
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
  loopEndSec: number;
  stopTimer: number | null;
}

let audioCtx: AudioContext | null = null;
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
        const res = await fetch(url);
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
  return slot.loopEndSec > 0 ? raw % slot.loopEndSec : 0;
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
 * Smoothly fades a track down with a warm low-pass veil, saving its exact
 * loop position (for lofi) and tearing down cleanly once silence is reached.
 * If the same track is re-activated before the fade completes, the timer is
 * cancelled and the live voice ramps back up seamlessly with zero clicks.
 */
function fadeOutTrack(
  mode: AudioTrackMode,
  options: { fadeSec: number; veilFilter: boolean }
): void {
  const ctx = audioCtx;
  const slot = activeSlots[mode];
  if (!ctx || !slot) return;

  const cfg = TRACKS[mode];
  const now = ctx.currentTime;
  const fadeSec = Math.max(0.08, options.fadeSec);

  if (slot.stopTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(slot.stopTimer);
    slot.stopTimer = null;
  }

  // Remember exact lofi position at transition time
  if (mode === "lofi") {
    lofiResumeOffsetSec = computeSlotPlaybackOffset(slot, now);
  }

  try {
    holdParamAt(slot.gain.gain, now, SILENT_FLOOR);
    slot.gain.gain.exponentialRampToValueAtTime(SILENT_FLOOR, now + fadeSec);
    // Final 25ms linear settle to exact 0.0 eliminates any stop-edge micro-pop
    slot.gain.gain.linearRampToValueAtTime(0, now + fadeSec + 0.025);

    if (options.veilFilter) {
      holdParamAt(slot.filter.frequency, now, 120);
      slot.filter.frequency.exponentialRampToValueAtTime(
        cfg.veiledFreqHz,
        now + fadeSec * 0.88
      );
    }
  } catch {
    teardownSlot(mode, slot);
    return;
  }

  const cleanupMs = Math.ceil((fadeSec + 0.09) * 1000);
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
  }
): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return;

  const cfg = TRACKS[mode];
  const fadeSec = Math.max(0.1, options.fadeSec);
  const delaySec = Math.max(0, options.delaySec ?? 0);
  const filterOpenSec = Math.max(0.1, options.filterOpenSec ?? fadeSec * 0.92);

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
    holdParamAt(existing.gain.gain, now, SILENT_FLOOR);
    if (delaySec > 0) {
      existing.gain.gain.setValueAtTime(
        Math.max(SILENT_FLOOR, existing.gain.gain.value),
        t0
      );
    }
    existing.gain.gain.exponentialRampToValueAtTime(cfg.targetGain, t0 + fadeSec);

    holdParamAt(existing.filter.frequency, now, 120);
    if (delaySec > 0) {
      existing.filter.frequency.setValueAtTime(
        Math.max(120, existing.filter.frequency.value),
        t0
      );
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
  const startOffset =
    mode === "lofi" && loopEnd > 0 ? lofiResumeOffsetSec % loopEnd : 0;

  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  source.buffer = buffer;
  source.loop = true;
  source.loopStart = 0;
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

  gain.gain.setValueAtTime(SILENT_FLOOR, now);
  gain.gain.setValueAtTime(SILENT_FLOOR, t0);
  gain.gain.exponentialRampToValueAtTime(cfg.targetGain, t0 + fadeSec);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(t0, startOffset);

  activeSlots[mode] = {
    source,
    filter,
    gain,
    startedAtCtxSec: t0,
    startOffsetSec: startOffset,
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
    // SEAMLESS CROSSFADE: Calm Lofi -> Drums of Liberation
    // Lofi melts gracefully behind a warm low-pass veil over 0.82s while Drums
    // blooms organically out of that resonance over 0.44s!
    if (otherWasActive) {
      fadeOutTrack("lofi", { fadeSec: 0.82, veilFilter: true });
    }
    await fadeInTrack("drums", mySeq, {
      fadeSec: otherWasActive ? 0.44 : 0.34,
      delaySec: 0,
      startFilterHz: otherWasActive ? 950 : 4500,
      filterOpenSec: otherWasActive ? 0.42 : 0.25,
    });
  } else {
    // SEAMLESS CROSSFADE: Drums of Liberation -> Calm Lofi BGM
    // Drums dissolves warmly over 0.90s while Lofi rises softly from the mist
    // after a brief 0.12s breath, resuming right where it left off!
    if (otherWasActive) {
      fadeOutTrack("drums", { fadeSec: 0.9, veilFilter: true });
    }
    await fadeInTrack("lofi", mySeq, {
      fadeSec: otherWasActive ? 1.25 : reason === "unlock" ? 0.55 : 0.65,
      delaySec: otherWasActive ? 0.12 : 0,
      startFilterHz: otherWasActive ? 480 : 3200,
      filterOpenSec: otherWasActive ? 1.15 : 0.6,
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
  void applyAudioTransition("sync");
}

/**
 * Cleanly fades out and releases all audio (e.g. on root unmount).
 */
export function stopAllSiteAudio(fadeSec = 0.55): void {
  transitionSeq++;
  desiredEnabled = false;
  removeAutoplayUnlockListeners();
  fadeOutTrack("lofi", { fadeSec, veilFilter: true });
  fadeOutTrack("drums", { fadeSec, veilFilter: true });
  emitPlaybackState("muted");
}
