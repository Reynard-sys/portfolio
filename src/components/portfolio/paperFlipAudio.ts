/**
 * Procedural Web Audio real-paper rustle & page-turn foley synthesizer.
 * Zero external sound assets — sculpts realistic parchment friction, airy
 * sweep, and soft landing pat tailored to each flip personality & duration.
 *
 * Respects mute flag, unlocks safely on user gesture, and never throws.
 */

import type { PaperFlipProfile } from "./paperFlipPhysics";

let sharedCtx: AudioContext | null = null;
let sharedNoiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      sharedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === "suspended") {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

/**
 * Pre-generates a 1.2s pink-weighted parchment noise buffer once so every flip
 * allocates zero heavy JS loops on the main thread.
 */
function getPaperNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return sharedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 1.2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  // Voss-McCartney style lightweight pink-ish filter for natural fiber texture
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    // Mix crispy high paper grain with warm body
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.34) * 0.72));
  }
  sharedNoiseBuffer = buffer;
  return buffer;
}

/**
 * Plays a realistic multi-phase paper page turn synced to the flip profile.
 */
export function playPaperFlipSound(
  profile: PaperFlipProfile,
  options: { enabled: boolean; startProgress?: number }
): void {
  if (!options.enabled) return;
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== "running") return;

  try {
    const now = ctx.currentTime;
    const remainingFrac = Math.max(0.25, 1 - (options.startProgress ?? 0));
    const durSec = Math.max(0.22, (profile.durationMs / 1000) * remainingFrac);
    const noiseBuf = getPaperNoiseBuffer(ctx);
    const pitchJitter = 0.9 + profile.timbreSeed * 0.22;

    // Master gentle level — tactile and atmospheric, never overpowering BGM
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.16, now);
    master.connect(ctx.destination);

    const isHeavy = profile.id === "heavy-arc";
    const isCrisp = profile.id === "crisp-flick" || profile.id === "riffle-sweep";
    const isBreeze = profile.id === "breeze-flutter";

    // Phase 1: Crisp parchment lift / edge friction off the stack
    if ((options.startProgress ?? 0) < 0.35) {
      const liftSrc = ctx.createBufferSource();
      liftSrc.buffer = noiseBuf;
      const liftFilter = ctx.createBiquadFilter();
      liftFilter.type = "bandpass";
      liftFilter.Q.value = isCrisp ? 1.8 : 1.3;
      const liftStartHz = (isHeavy ? 1550 : 2100) * pitchJitter;
      const liftEndHz = (isCrisp ? 3800 : 2900) * pitchJitter;
      liftFilter.frequency.setValueAtTime(liftStartHz, now);
      liftFilter.frequency.exponentialRampToValueAtTime(
        liftEndHz,
        now + durSec * 0.28
      );

      const liftGain = ctx.createGain();
      const liftPeak = isCrisp ? 0.56 : 0.42;
      liftGain.gain.setValueAtTime(0.0001, now);
      liftGain.gain.linearRampToValueAtTime(liftPeak, now + 0.032);
      liftGain.gain.exponentialRampToValueAtTime(0.001, now + durSec * 0.36);

      liftSrc.connect(liftFilter);
      liftFilter.connect(liftGain);
      liftGain.connect(master);

      const offset = (profile.timbreSeed * 0.5) % 0.6;
      liftSrc.start(now, offset, durSec * 0.4);
    }

    // Phase 2: Airy body whoosh as the curved sheet cuts through the air
    const whooshSrc = ctx.createBufferSource();
    whooshSrc.buffer = noiseBuf;
    const whooshFilter = ctx.createBiquadFilter();
    whooshFilter.type = "bandpass";
    whooshFilter.Q.value = isBreeze ? 0.95 : 1.25;
    const whooshLowHz = (isHeavy ? 420 : 580) * pitchJitter;
    const whooshPeakHz = (isBreeze ? 1550 : 1220) * pitchJitter;
    whooshFilter.frequency.setValueAtTime(whooshLowHz, now + durSec * 0.08);
    whooshFilter.frequency.exponentialRampToValueAtTime(
      whooshPeakHz,
      now + durSec * 0.48
    );
    whooshFilter.frequency.exponentialRampToValueAtTime(
      whooshLowHz * 0.85,
      now + durSec * 0.86
    );

    const whooshGain = ctx.createGain();
    const whooshPeak = isBreeze ? 0.52 : 0.44;
    whooshGain.gain.setValueAtTime(0.0001, now);
    whooshGain.gain.linearRampToValueAtTime(whooshPeak, now + durSec * 0.42);
    whooshGain.gain.exponentialRampToValueAtTime(0.001, now + durSec * 0.92);

    whooshSrc.connect(whooshFilter);
    whooshFilter.connect(whooshGain);
    whooshGain.connect(master);
    whooshSrc.start(now, 0.15 + profile.timbreSeed * 0.35, durSec * 0.95);

    // Phase 3: Soft paper touchdown pat + crisp margin settle
    const landAt = now + durSec * 0.78;
    const patSrc = ctx.createBufferSource();
    patSrc.buffer = noiseBuf;
    const patFilter = ctx.createBiquadFilter();
    patFilter.type = "lowpass";
    patFilter.frequency.setValueAtTime((isHeavy ? 620 : 880) * pitchJitter, landAt);
    patFilter.frequency.exponentialRampToValueAtTime(240, landAt + 0.14);

    const patGain = ctx.createGain();
    patGain.gain.setValueAtTime(0.0001, landAt);
    patGain.gain.linearRampToValueAtTime(isHeavy ? 0.62 : 0.46, landAt + 0.018);
    patGain.gain.exponentialRampToValueAtTime(0.001, landAt + 0.16);

    patSrc.connect(patFilter);
    patFilter.connect(patGain);
    patGain.connect(master);
    patSrc.onended = () => {
      try {
        master.disconnect();
      } catch {
        // ignore
      }
    };
    patSrc.start(landAt, 0.35, 0.18);

    // Phase 4: Extra subtle secondary riffle whisper on multi-sheet variations
    if (profile.companionMode !== "none") {
      const riffleAt =
        profile.companionMode === "lead-vellum"
          ? now + 0.012
          : now + durSec * 0.24;
      const riffleSrc = ctx.createBufferSource();
      riffleSrc.buffer = noiseBuf;
      const riffleFilter = ctx.createBiquadFilter();
      riffleFilter.type = "highpass";
      riffleFilter.frequency.setValueAtTime(2600 * pitchJitter, riffleAt);

      const riffleGain = ctx.createGain();
      riffleGain.gain.setValueAtTime(0.0001, riffleAt);
      riffleGain.gain.linearRampToValueAtTime(0.24, riffleAt + 0.025);
      riffleGain.gain.exponentialRampToValueAtTime(0.001, riffleAt + 0.18);

      riffleSrc.connect(riffleFilter);
      riffleFilter.connect(riffleGain);
      riffleGain.connect(master);
      riffleSrc.start(riffleAt, 0.05, 0.2);
    }
  } catch {
    // Ignore audio errors cleanly
  }
}

/**
 * Tiny crisp paper corner-touch rustle when a user begins dragging a page corner
 * or lets a partially-peeled page fall back flat onto the stack.
 */
export function playPaperSoftRustle(
  kind: "peel" | "settle-back",
  enabled: boolean
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== "running") return;

  try {
    const now = ctx.currentTime;
    const noiseBuf = getPaperNoiseBuffer(ctx);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.4;
    if (kind === "peel") {
      filter.frequency.setValueAtTime(2400, now);
      filter.frequency.exponentialRampToValueAtTime(3400, now + 0.09);
    } else {
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.13);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(kind === "peel" ? 0.05 : 0.065, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (kind === "peel" ? 0.1 : 0.15));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.onended = () => {
      try {
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    src.start(now, Math.random() * 0.5, 0.16);
  } catch {
    // Ignore audio errors cleanly
  }
}
