/**
 * Zero-dependency Web Audio procedural cartoon & anime Sakuga SFX synthesizer.
 * Respects mute toggle and lazily unlocks on first user gesture.
 */
export class Gear5SfxAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastPlinkTime = 0;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Classic Looney Tunes rubber BOING! spring wobble */
  playBoing(pitch = 1, volume = 0.16) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(145 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(420 * pitch, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(220 * pitch, now + 0.34);

    lfo.type = "sine";
    lfo.frequency.setValueAtTime(24, now);
    lfoGain.gain.setValueAtTime(55 * pitch, now);
    lfoGain.gain.exponentialRampToValueAtTime(4, now + 0.32);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.36);
    lfo.stop(now + 0.36);
  }

  /** Elastic rubber whip/snap for Cursor Clawline (E) */
  playClawline(phase: "grab" | "reel") {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";

    if (phase === "grab") {
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.08);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    } else {
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.16);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    }
  }

  /** White Star Gun (J): anime crunch + cartoon star chime! */
  playStarGun() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Sub punch thud
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    subG.gain.setValueAtTime(0.28, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    sub.connect(subG);
    subG.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.25);

    // 2. White noise crunch burst
    this.noiseBurst(ctx, now, 0.12, 1600, 0.18);

    // 3. Cartoon spinning star high chime
    [1046, 1318, 1568].forEach((freq, i) => {
      const bell = ctx.createOscillator();
      const bg = ctx.createGain();
      bell.type = "sine";
      bell.frequency.setValueAtTime(freq, now + 0.04 + i * 0.045);
      bg.gain.setValueAtTime(0.07, now + 0.04 + i * 0.045);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.28 + i * 0.045);
      bell.connect(bg);
      bg.connect(ctx.destination);
      bell.start(now + 0.04 + i * 0.045);
      bell.stop(now + 0.3 + i * 0.045);
    });
  }

  /** Dawn Cymbal (C): bright metallic crash + cartoon rubber squish! */
  playCymbal() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Metallic FM shimmer + filtered noise crash
    this.noiseBurst(ctx, now, 0.42, 4200, 0.2, "highpass");
    [520, 773, 1185, 1642].forEach((f) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "square";
      o.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.035, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.4);
    });
    // Follow-up rubber squish bounce
    window.setTimeout(() => this.playBoing(1.25, 0.13), 260);
  }

  /** Ground Peel (S): heavy rubber sheet flap + upward boing */
  playGroundPeel() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(85, now);
    o.frequency.exponentialRampToValueAtTime(290, now + 0.14);
    o.frequency.exponentialRampToValueAtTime(110, now + 0.32);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.36);
    this.noiseBurst(ctx, now, 0.16, 700, 0.12, "bandpass");
  }

  /** Full Conqueror's Haki Blast (B): vacuum inhale -> emperor sub-bass BWOOOM + crackle! */
  playConquerorBlast() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Anticipation reverse-whoosh (0..110ms)
    const rise = ctx.createOscillator();
    const rg = ctx.createGain();
    rise.type = "sine";
    rise.frequency.setValueAtTime(90, now);
    rise.frequency.exponentialRampToValueAtTime(480, now + 0.11);
    rg.gain.setValueAtTime(0.01, now);
    rg.gain.linearRampToValueAtTime(0.14, now + 0.1);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    rise.connect(rg);
    rg.connect(ctx.destination);
    rise.start(now);
    rise.stop(now + 0.13);

    // Detonation at +0.11s: massive sub-bass drop + electric lightning crackle
    const hit = now + 0.11;
    const boom = ctx.createOscillator();
    const bg = ctx.createGain();
    boom.type = "sine";
    boom.frequency.setValueAtTime(140, hit);
    boom.frequency.exponentialRampToValueAtTime(28, hit + 0.65);
    bg.gain.setValueAtTime(0.36, hit);
    bg.gain.exponentialRampToValueAtTime(0.001, hit + 0.72);
    boom.connect(bg);
    bg.connect(ctx.destination);
    boom.start(hit);
    boom.stop(hit + 0.74);

    // Sawtooth harmonic roar
    const roar = ctx.createOscillator();
    const roarFilter = ctx.createBiquadFilter();
    const roarG = ctx.createGain();
    roar.type = "sawtooth";
    roar.frequency.setValueAtTime(72, hit);
    roar.frequency.exponentialRampToValueAtTime(34, hit + 0.52);
    roarFilter.type = "lowpass";
    roarFilter.frequency.setValueAtTime(620, hit);
    roarFilter.frequency.exponentialRampToValueAtTime(120, hit + 0.52);
    roarG.gain.setValueAtTime(0.16, hit);
    roarG.gain.exponentialRampToValueAtTime(0.001, hit + 0.55);
    roar.connect(roarFilter);
    roarFilter.connect(roarG);
    roarG.connect(ctx.destination);
    roar.start(hit);
    roar.stop(hit + 0.56);

    // Jagged lightning crackle bursts
    this.noiseBurst(ctx, hit, 0.24, 2400, 0.2, "bandpass");
    this.noiseBurst(ctx, hit + 0.14, 0.16, 3600, 0.14, "highpass");
  }

  /** Hornet-inspired pitch-jittered bouncy plink when rubber letters/shards bounce! */
  playShardPlink(speed = 300) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastPlinkTime < 38) return;
    this.lastPlinkTime = nowMs;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const base = 360 + Math.random() * 440;
    osc.type = "triangle";
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.42, now + 0.055);
    const vol = Math.min(0.075, Math.max(0.02, speed / 9500));
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  private noiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    freq: number,
    volume: number,
    filterType: BiquadFilterType = "bandpass"
  ) {
    const samples = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, samples, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < samples; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / samples);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);

    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }
}
