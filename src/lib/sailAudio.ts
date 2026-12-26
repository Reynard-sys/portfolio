import { CREST, WAVE } from "@/components/site/waves";

let ctx: AudioContext | null = null;

/** The sea on a voyage: a low wash up each wave, then a rush of water down its back. Returns a fade-out. */
export function playWaves(): () => void {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const at = ctx.currentTime + 0.3;
    const out = ctx.createGain();
    out.gain.value = 0.2;
    out.connect(ctx.destination);

    const noise = ctx.createBufferSource();
    noise.buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 0.5;
    band.frequency.value = 340;
    const wash = ctx.createGain();
    wash.gain.value = 0.14;
    noise.connect(band).connect(wash).connect(out);
    noise.start();

    for (let i = 0; i < 5; i++) {
      const t = at + CREST + i * WAVE;
      wash.gain.setValueAtTime(0.14, t - 0.15);
      wash.gain.linearRampToValueAtTime(0.95, t + WAVE * 0.34);
      wash.gain.exponentialRampToValueAtTime(0.14, t + WAVE * 0.8);
      band.frequency.setValueAtTime(340, t - 0.15);
      band.frequency.linearRampToValueAtTime(1350, t + WAVE * 0.36);
      band.frequency.exponentialRampToValueAtTime(340, t + WAVE * 0.8);
    }
    const close = (seconds: number) => {
      const now = ctx!.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setTargetAtTime(0, now, seconds / 3);
      noise.stop(now + seconds + 0.2);
    };
    let closed = false;
    return () => {
      if (closed) return;
      closed = true;
      close(0.6);
    };
  } catch {
    // Sound is a bonus; sailing never waits for it.
    return () => undefined;
  }
}
