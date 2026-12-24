"use client";

/**
 * Pure Web Audio API procedural foley for the Going Merry Barrel Oath.
 * Zero external audio files — synthesizes:
 * - Hollow oak barrel boot-stomp THUD + wet splash fizz
 * - Distant Reverse Mountain thunderclap on the Grand Line finale
 * - Optional gentle rain-on-wood deck ambience loop
 */
class BarrelOathAudioEngine {
  private ctx: AudioContext | null = null;
  private rainNode: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Pink-ish warm noise for natural oak & rain texture
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  /**
   * Deep resonant oak barrel stomp: sub-bass thump + hollow wooden cavity knock + water splash!
   */
  public playBarrelStomp(pitchMultiplier = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Hollow oak barrel cavity thump (fast pitch-drop sine)
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(148 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(48 * pitchMultiplier, now + 0.16);
    oscGain.gain.setValueAtTime(0.42, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(oscGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);

    // 2. Crisp wooden stave slap (bandpass noise transient)
    const slap = ctx.createBufferSource();
    slap.buffer = this.getNoiseBuffer(ctx);
    const slapFilter = ctx.createBiquadFilter();
    slapFilter.type = "bandpass";
    slapFilter.frequency.setValueAtTime(420 * pitchMultiplier, now);
    slapFilter.Q.setValueAtTime(2.6, now);
    const slapGain = ctx.createGain();
    slapGain.gain.setValueAtTime(0.32, now);
    slapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    slap.connect(slapFilter).connect(slapGain).connect(ctx.destination);
    slap.start(now, Math.random() * 1.2, 0.14);

    // 3. Rainwater splash off wet barrel lid (highpass fizz)
    const splash = ctx.createBufferSource();
    splash.buffer = this.getNoiseBuffer(ctx);
    const splashFilter = ctx.createBiquadFilter();
    splashFilter.type = "highpass";
    splashFilter.frequency.setValueAtTime(2100, now);
    const splashGain = ctx.createGain();
    splashGain.gain.setValueAtTime(0.09, now);
    splashGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    splash.connect(splashFilter).connect(splashGain).connect(ctx.destination);
    splash.start(now, Math.random() * 1.1, 0.21);
  }

  /**
   * Dramatic Grand Line Climax: heavy all-hands unison stomp + rolling storm thunder + bright dawn chime!
   */
  public playGrandLineClimax() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Massive synchronized barrel slam
    this.playBarrelStomp(0.84);

    // Rolling storm thunder rumble
    const thunder = ctx.createBufferSource();
    thunder.buffer = this.getNoiseBuffer(ctx);
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(340, now);
    lowpass.frequency.exponentialRampToValueAtTime(85, now + 1.2);
    const thunderGain = ctx.createGain();
    thunderGain.gain.setValueAtTime(0.01, now);
    thunderGain.gain.linearRampToValueAtTime(0.38, now + 0.06);
    thunderGain.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
    thunder.connect(lowpass).connect(thunderGain).connect(ctx.destination);
    thunder.start(now, 0, 1.4);

    // Bright heroic fifth chime as storm clouds break into Dawn
    const notes = [392.0, 587.33, 783.99]; // G4, D5, G5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + 0.08 + idx * 0.045);
      gain.gain.setValueAtTime(0.001, now + 0.08 + idx * 0.045);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.13 + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + 0.08 + idx * 0.045);
      osc.stop(now + 1.0);
    });
  }

  /**
   * Gentle continuous rain-on-deck ambience when visitor enables Storm Audio.
   */
  public setRainAmbience(active: boolean) {
    if (!active) {
      if (this.rainGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.rainGain.gain.cancelScheduledValues(now);
        this.rainGain.gain.setTargetAtTime(0.0001, now, 0.12);
      }
      const node = this.rainNode;
      this.rainNode = null;
      this.rainGain = null;
      if (node) {
        window.setTimeout(() => {
          try {
            node.stop();
            node.disconnect();
          } catch {
            // already stopped
          }
        }, 320);
      }
      return;
    }

    if (this.rainNode) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1150, ctx.currentTime);
    filter.Q.setValueAtTime(0.55, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 0.45);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    this.rainNode = src;
    this.rainGain = gain;
  }
}

export const barrelOathAudio = new BarrelOathAudioEngine();
