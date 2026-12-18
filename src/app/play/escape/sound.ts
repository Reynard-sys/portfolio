import type { Cue } from "./engine";

// Short envelopes keep repeated attacks distinct even during hit-stop.
export function soundBank(ctx: AudioContext) {
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.3), ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return (cue: Cue) => {
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;
    function sweep(
      from: number,
      to: number,
      length: number,
      volume: number,
      air = false,
      wait = 0,
    ) {
      const t = now + wait;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volume, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
      gain.connect(ctx.destination);
      const source = air ? ctx.createBufferSource() : ctx.createOscillator();
      const voice = air ? ctx.createBiquadFilter() : (source as OscillatorNode);
      if ("buffer" in source) {
        source.buffer = noise;
        voice.type = "bandpass";
        source.connect(voice);
      } else source.type = "triangle";
      voice.frequency.setValueAtTime(from, t);
      voice.frequency.exponentialRampToValueAtTime(to, t + length);
      voice.connect(gain);
      source.start(t);
      source.stop(t + length);
    }
    switch (cue) {
      case "slash":
        sweep(4300, 410, 0.14, 0.36, true);
        break;
      case "dash":
        sweep(1700, 150, 0.24, 0.45, true);
        break;
      case "leap":
        sweep(195, 426, 0.12, 0.065);
        break;
      case "heal":
        sweep(660, 750, 0.26, 0.1);
        sweep(990, 1040, 0.29, 0.1, false, 0.09);
        break;
      case "cast":
        sweep(96, 620, 0.28, 0.16);
        sweep(890, 3000, 0.22, 0.22, true);
        break;
      case "parry":
        sweep(2100, 1520, 0.26, 0.11);
        sweep(3310, 2990, 0.15, 0.06);
        break;
      case "hurt":
        sweep(230, 44, 0.29, 0.26);
        sweep(820, 100, 0.26, 0.55, true);
        break;
      case "break":
        sweep(890, 210, 0.26, 0.42, true);
        break;
      case "cut":
        sweep(205, 52, 0.16, 0.28);
        sweep(2410, 890, 0.09, 0.11);
        break;
    }
  };
}
