import type { Cue, Fruit } from "./engine";

// Procedural Web Audio sound bank routed through a shared compressor so dense combat never clips.
export const soundBank = (ctx: AudioContext) => {
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -14;
  master.ratio.value = 6;
  master.attack.value = 0.004;
  master.release.value = 0.12;
  master.connect(ctx.destination);

  const noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.6), ctx.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  return (cue: Cue, fruit?: Fruit) => {
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;

    const env = (t: number, len: number, vol: number, attack = 0.004) => {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + Math.min(attack, len * 0.45));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
      gain.connect(master);
      return gain;
    };

    const tone = (
      type: OscillatorType,
      from: number,
      to: number,
      len: number,
      vol: number,
      wait = 0,
      attack = 0.004,
    ) => {
      const t = now + wait;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, from), t);
      if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
      osc.connect(env(t, len, vol, attack));
      osc.start(t);
      osc.stop(t + len + 0.01);
    };

    const noise = (
      filterType: BiquadFilterType,
      from: number,
      to: number,
      q: number,
      len: number,
      vol: number,
      wait = 0,
      attack = 0.004,
    ) => {
      const t = now + wait;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(q, t);
      filter.frequency.setValueAtTime(Math.max(20, from), t);
      if (to !== from) filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
      src.connect(filter);
      filter.connect(env(t, len, vol, attack));
      src.start(t);
      src.stop(t + len + 0.01);
    };

    const partials = (
      freqs: readonly number[],
      lens: readonly number[],
      vols: readonly number[],
      type: OscillatorType = "sine",
      drift = 0.985,
      wait = 0,
    ) => {
      for (let i = 0; i < freqs.length; i++) {
        tone(type, freqs[i], freqs[i] * drift, lens[i], vols[i], wait, 0.002);
      }
    };

    switch (cue) {
      case "slash": {
        const j = 0.94 + Math.random() * 0.12;
        noise("highpass", 4400 * j, 620 * j, 1.4, 0.12, 0.34);
        tone("triangle", 540 * j, 180 * j, 0.09, 0.12);
        break;
      }
      case "cut":
        tone("sine", 165, 42, 0.14, 0.42);
        tone("triangle", 320, 75, 0.07, 0.2);
        noise("bandpass", 1900, 520, 1.8, 0.11, 0.36);
        break;
      case "parry":
        noise("highpass", 5200, 2600, 1.2, 0.028, 0.32, 0, 0.001);
        partials([1860, 2790, 4180], [0.24, 0.19, 0.14], [0.16, 0.12, 0.08], "sine", 0.98);
        break;
      case "pogo":
        partials([1400, 2100, 3200], [0.16, 0.13, 0.1], [0.14, 0.1, 0.07], "sine", 0.99);
        tone("triangle", 320, 880, 0.12, 0.2, 0.01);
        tone("sine", 640, 1280, 0.11, 0.11, 0.02);
        break;
      case "clink":
        partials([920, 1480, 2350], [0.28, 0.22, 0.16], [0.18, 0.13, 0.09], "triangle", 0.97);
        noise("bandpass", 2800, 900, 2.2, 0.06, 0.28, 0, 0.002);
        tone("square", 240, 110, 0.06, 0.1);
        break;
      case "leap":
        noise("bandpass", 420, 1650, 1.6, 0.13, 0.16, 0, 0.012);
        tone("sine", 210, 460, 0.11, 0.075);
        break;
      case "dash":
        noise("bandpass", 2200, 240, 1.5, 0.22, 0.44);
        tone("sine", 145, 52, 0.09, 0.22);
        break;
      case "shadeDash":
        noise("bandpass", 1400, 120, 2.4, 0.28, 0.46);
        tone("sine", 110, 38, 0.26, 0.34);
        tone("triangle", 220, 74, 0.2, 0.15, 0.01);
        break;
      case "wallJump":
        tone("triangle", 135, 58, 0.09, 0.3);
        noise("bandpass", 2600, 780, 1.4, 0.075, 0.26);
        tone("sine", 340, 680, 0.085, 0.09, 0.015);
        break;
      case "hurt":
        tone("sawtooth", 210, 42, 0.26, 0.24);
        tone("sine", 130, 34, 0.28, 0.36);
        noise("bandpass", 920, 110, 1.1, 0.26, 0.52);
        break;
      case "heal":
        tone("sine", 660, 665, 0.26, 0.15, 0, 0.012);
        tone("triangle", 1320, 1325, 0.18, 0.04, 0, 0.012);
        tone("sine", 990, 996, 0.28, 0.15, 0.085, 0.012);
        tone("sine", 1320, 1328, 0.34, 0.16, 0.17, 0.012);
        tone("triangle", 2640, 2650, 0.24, 0.04, 0.17, 0.012);
        break;
      case "cast":
        switch (fruit) {
          case "Rubber":
            tone("triangle", 140, 680, 0.11, 0.24);
            tone("sine", 680, 210, 0.16, 0.22, 0.08);
            noise("highpass", 2800, 900, 1.6, 0.09, 0.26, 0.07);
            break;
          case "Flame":
            noise("lowpass", 320, 1850, 1.2, 0.14, 0.42, 0, 0.04);
            noise("lowpass", 1850, 240, 1.0, 0.28, 0.44, 0.1, 0.01);
            tone("sawtooth", 92, 54, 0.26, 0.16);
            break;
          case "Ice":
            tone("sine", 1760, 1780, 0.22, 0.12, 0, 0.006);
            tone("sine", 2349, 2370, 0.22, 0.11, 0.035, 0.006);
            tone("sine", 3136, 3160, 0.24, 0.1, 0.07, 0.006);
            tone("triangle", 4186, 4210, 0.26, 0.07, 0.105, 0.006);
            noise("highpass", 4200, 6800, 1.5, 0.24, 0.18);
            break;
          case "Lightning": {
            const carrier = ctx.createOscillator();
            const mod = ctx.createOscillator();
            const modGain = ctx.createGain();
            carrier.type = "sawtooth";
            carrier.frequency.setValueAtTime(740, now);
            carrier.frequency.exponentialRampToValueAtTime(190, now + 0.16);
            mod.type = "square";
            mod.frequency.setValueAtTime(185, now);
            modGain.gain.setValueAtTime(620, now);
            modGain.gain.exponentialRampToValueAtTime(40, now + 0.16);
            mod.connect(modGain);
            modGain.connect(carrier.frequency);
            carrier.connect(env(now, 0.16, 0.22, 0.002));
            carrier.start(now);
            mod.start(now);
            carrier.stop(now + 0.17);
            mod.stop(now + 0.17);
            noise("bandpass", 4600, 1100, 2.0, 0.14, 0.36, 0, 0.002);
            break;
          }
          default:
            tone("triangle", 110, 580, 0.22, 0.2);
            noise("bandpass", 920, 2800, 1.4, 0.2, 0.28);
            break;
        }
        break;
      case "break":
        tone("sine", 140, 36, 0.22, 0.38);
        noise("bandpass", 1400, 260, 1.2, 0.26, 0.46);
        tone("triangle", 2240, 1520, 0.09, 0.11, 0.01);
        tone("triangle", 3120, 1980, 0.08, 0.09, 0.035);
        break;
      case "telegraph":
        tone("sine", 1350, 3100, 0.19, 0.18, 0, 0.008);
        tone("triangle", 2700, 6200, 0.16, 0.09, 0.012, 0.008);
        noise("highpass", 4800, 7200, 1.8, 0.12, 0.12, 0.02);
        break;
      case "slam":
        tone("sine", 95, 26, 0.42, 0.55);
        noise("lowpass", 520, 85, 1.0, 0.44, 0.48);
        tone("triangle", 620, 410, 0.14, 0.1, 0.02);
        tone("triangle", 980, 710, 0.12, 0.08, 0.055);
        noise("bandpass", 2400, 1200, 3.0, 0.16, 0.18, 0.02);
        break;
      case "stagger":
        tone("sine", 110, 58, 0.14, 0.28);
        partials(
          [196, 304, 468, 692, 1024],
          [0.95, 0.78, 0.62, 0.46, 0.34],
          [0.24, 0.18, 0.13, 0.09, 0.06],
          "sine",
          0.992,
        );
        noise("bandpass", 1800, 640, 2.5, 0.09, 0.16, 0, 0.003);
        break;
      case "crystal":
        tone("sine", 1320, 1326, 0.18, 0.14, 0, 0.003);
        tone("sine", 1760, 1768, 0.2, 0.13, 0.045, 0.003);
        tone("sine", 2640, 2652, 0.26, 0.12, 0.09, 0.003);
        partials([3520, 5280], [0.22, 0.16], [0.06, 0.04], "sine", 0.996, 0.09);
        noise("highpass", 4800, 7400, 2.2, 0.14, 0.1, 0.02, 0.004);
        break;
      case "spring":
        tone("triangle", 180, 640, 0.18, 0.24, 0, 0.003);
        tone("sine", 270, 960, 0.14, 0.12, 0.015, 0.004);
        tone("sine", 130, 320, 0.11, 0.18, 0, 0.002);
        noise("bandpass", 720, 2600, 1.8, 0.12, 0.22, 0.01, 0.004);
        break;
      case "shutter":
        tone("sine", 82, 28, 0.36, 0.5, 0, 0.003);
        tone("triangle", 140, 48, 0.22, 0.24, 0, 0.003);
        partials([420, 680, 1120], [0.22, 0.18, 0.14], [0.16, 0.12, 0.09], "triangle", 0.96, 0.012);
        noise("bandpass", 1200, 220, 1.4, 0.32, 0.42, 0, 0.003);
        noise("highpass", 2400, 900, 1.8, 0.11, 0.18, 0.02, 0.002);
        break;
      case "checkpoint":
        tone("sine", 523.25, 524.5, 0.42, 0.14, 0, 0.01);
        tone("sine", 659.25, 661, 0.44, 0.13, 0.06, 0.01);
        tone("sine", 783.99, 786, 0.48, 0.13, 0.12, 0.01);
        tone("sine", 1046.5, 1049, 0.56, 0.14, 0.18, 0.01);
        tone("triangle", 1567.98, 1571, 0.38, 0.045, 0.18, 0.012);
        tone("triangle", 2093, 2098, 0.34, 0.035, 0.22, 0.012);
        break;
      case "roar": {
        const rumble = ctx.createOscillator();
        const sub = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        rumble.type = "sawtooth";
        rumble.frequency.setValueAtTime(90, now);
        rumble.frequency.exponentialRampToValueAtTime(48, now + 0.72);
        sub.type = "triangle";
        sub.frequency.setValueAtTime(90, now);
        sub.frequency.exponentialRampToValueAtTime(48, now + 0.72);
        lp.type = "lowpass";
        lp.Q.setValueAtTime(3.2, now);
        lp.frequency.setValueAtTime(520, now);
        lp.frequency.exponentialRampToValueAtTime(160, now + 0.72);
        const gain = env(now, 0.75, 0.38, 0.04);
        rumble.connect(lp);
        sub.connect(lp);
        lp.connect(gain);
        rumble.start(now);
        sub.start(now);
        rumble.stop(now + 0.76);
        sub.stop(now + 0.76);

        noise("bandpass", 280, 1400, 3.0, 0.58, 0.34, 0.02, 0.04);
        tone("sine", 320, 920, 0.52, 0.11, 0.05, 0.03);
        tone("triangle", 640, 1840, 0.46, 0.07, 0.08, 0.03);
        partials([1180, 1760, 2480], [0.5, 0.42, 0.34], [0.06, 0.045, 0.03], "sine", 1.03, 0.06);
        break;
      }
    }
  };
};
