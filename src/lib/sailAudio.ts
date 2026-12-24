let ctx: AudioContext | null = null;

/** A cannon's thump, then the rush of a wave, timed to the leap between pages. */
export function playSetSail() {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const at = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.value = 0.16;
    out.connect(ctx.destination);

    const thump = ctx.createOscillator();
    const punch = ctx.createGain();
    thump.frequency.setValueAtTime(130, at);
    thump.frequency.exponentialRampToValueAtTime(38, at + 0.32);
    punch.gain.setValueAtTime(1.6, at);
    punch.gain.exponentialRampToValueAtTime(0.001, at + 0.42);
    thump.connect(punch).connect(out);
    thump.start(at);
    thump.stop(at + 0.45);

    const seconds = 2;
    const noise = ctx.createBufferSource();
    noise.buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = noise.buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 0.6;
    band.frequency.setValueAtTime(260, at);
    band.frequency.exponentialRampToValueAtTime(1900, at + 0.7);
    band.frequency.exponentialRampToValueAtTime(320, at + seconds);
    const swell = ctx.createGain();
    swell.gain.setValueAtTime(0.001, at);
    swell.gain.exponentialRampToValueAtTime(1, at + 0.65);
    swell.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    noise.connect(band).connect(swell).connect(out);
    noise.start(at);
  } catch {
    // Sound is a bonus; sailing never waits for it.
  }
}
