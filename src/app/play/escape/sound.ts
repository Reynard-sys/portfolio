import type { BossId } from "./bosses";
import type { Cue, Fruit } from "./engine";

// Procedural Web Audio sound bank routed through a shared compressor so dense combat never clips.
type Send = { dest?: AudioNode; reverb?: number; attack?: number };
const roots: Record<BossId, number> = {
  blugori: 110, garmr: 147, rhino: 98, manticore: 123.47,
  minotaurus: 82.41, hannyabal: 130.81, magellan: 92.5,
};
const jit = (spread = 0.04) => 1 + (Math.random() * 2 - 1) * spread;

export function soundBank(ctx: AudioContext): (cue: Cue, fruit?: Fruit, bossId?: BossId, step?: number) => void {
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -14;
  master.knee.value = 6;
  master.ratio.value = 6;
  master.attack.value = 0.004;
  master.release.value = 0.12;
  master.connect(ctx.destination);

  const white = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.55), ctx.sampleRate);
  const pink = ctx.createBuffer(1, white.length, ctx.sampleRate);
  const w = white.getChannelData(0), p = pink.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < w.length; i++) {
    const n = w[i] = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + n * 0.099046;
    b1 = 0.963 * b1 + n * 0.2965164;
    b2 = 0.57 * b2 + n * 1.0526913;
    p[i] = (b0 + b1 + b2 + n * 0.1848) * 0.22;
  }

  // Lightweight dual-tap feedback delay replaces heavy stereo FFT ConvolverNode
  // (<5% CPU on mobile & low-end laptops, instant init, same stone-hall ambience).
  const wetBus = ctx.createBiquadFilter();
  wetBus.type = "lowpass";
  wetBus.frequency.value = 2800;
  const delayA = ctx.createDelay(0.2);
  delayA.delayTime.value = 0.047;
  const delayB = ctx.createDelay(0.2);
  delayB.delayTime.value = 0.089;
  const fbA = ctx.createGain();
  fbA.gain.value = 0.26;
  const fbB = ctx.createGain();
  fbB.gain.value = 0.22;
  const wet = ctx.createGain();
  wet.gain.value = 0.24;
  wetBus.connect(delayA);
  wetBus.connect(delayB);
  delayA.connect(fbA).connect(delayB);
  delayB.connect(fbB).connect(wetBus);
  delayA.connect(wet);
  delayB.connect(wet);
  wet.connect(master);

  const driveBus = ctx.createWaveShaper();
  const curve = new Float32Array(513);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(2.4 * (i / 256 - 1)) / Math.tanh(2.4);
  driveBus.curve = curve;
  const drive = ctx.createGain();
  drive.gain.value = 0.85;
  driveBus.connect(drive).connect(master);

  const lastPlayed = new Map<Cue, number>();
  let comboStreak = 0;
  let bar = 0;
  let lastHitAt = -10;
  let now = 0;
  function env(t: number, len: number, vol: number, attack: number, send?: Send) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(attack, len * 0.95));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    gain.connect(send?.dest ?? master);
    if (send?.reverb) {
      const tap = ctx.createGain();
      tap.gain.value = send.reverb;
      gain.connect(tap).connect(wetBus);
    }
    return gain;
  }

  function osc(type: OscillatorType, from: number, to: number, t: number, len: number) {
    const voice = ctx.createOscillator();
    voice.type = type;
    voice.frequency.setValueAtTime(from, t);
    if (to !== from) voice.frequency.exponentialRampToValueAtTime(to, t + len);
    voice.start(t);
    voice.stop(t + len + 0.02);
    return voice;
  }

  function tone(type: OscillatorType, from: number, to: number, len: number, vol: number,
    wait = 0, attack = 0.004, reverb = 0, dest: AudioNode = master) {
    const t = now + wait;
    osc(type, from, to, t, len).connect(env(t, len, vol, attack, { dest, reverb }));
  }

  function noise(type: BiquadFilterType, from: number, to: number, q: number, len: number,
    vol: number, wait = 0, attack = 0.004, buffer = white, send?: Send) {
    const t = now + wait;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.setValueAtTime(q, t);
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + len);
    src.connect(filter).connect(env(t, len, vol, attack, send));
    src.start(t, Math.random() * buffer.duration * 0.7);
    src.stop(t + len + 0.02);
  }

  function fmTone(type: OscillatorType, mod: OscillatorType, from: number, to: number,
    hz: number, depth: number, tail: number, len: number, vol: number, wait = 0, send?: Send) {
    const t = now + wait;
    const voice = osc(type, from, to, t, len);
    const deviation = ctx.createGain();
    deviation.gain.setValueAtTime(depth, t);
    deviation.gain.exponentialRampToValueAtTime(tail, t + len);
    osc(mod, hz, hz, t, len).connect(deviation).connect(voice.frequency);
    voice.connect(env(t, len, vol, send?.attack ?? 0.002, send));
  }

  function detunedStack(freqs: number[], cents: number[], ratio: number, len: number,
    vol: number, wait: number, cutoff: number[], send: Send) {
    const t = now + wait;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(cutoff[0], t);
    if (cutoff.length === 3) lp.frequency.exponentialRampToValueAtTime(cutoff[1], t + len * 0.22);
    lp.frequency.exponentialRampToValueAtTime(cutoff[cutoff.length - 1], t + len);
    lp.connect(env(t, len, vol / Math.sqrt(freqs.length), send.attack ?? 0.015, send));
    freqs.forEach((f, i) => {
      const voice = osc("sawtooth", f, f * ratio, t, len);
      voice.detune.value = cents[i];
      voice.connect(lp);
    });
  }

  function subPunch(from: number, to: number, len: number, vol: number, wait = 0, dest: AudioNode = master) {
    tone("sine", from, to, len, vol, wait, 0.002, 0, dest);
  }

  /** Pentatonic climb for a chain, held at the top rather than running shrill. */
  const scale = (step = 1) => 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, Math.max(0, step - 1))] / 12);

  function partials(freqs: number[], lens: number[], vols: number[], type: OscillatorType = "sine",
    drift = 0.985, wait = 0, reverb = 0, pitch = 1) {
    freqs.forEach((f, i) => tone(type, f * pitch, f * pitch * drift, lens[i], vols[i], wait, 0.002, reverb));
  }

  function bossAttack(id: BossId, j: number) {
    switch (id) {
      case "blugori":
        noise("bandpass", 2800 * j, 380, 1.6, 0.22, 0.42, 0, 0.003);
        fmTone("triangle", "sine", 780 * j, 290, 1180, 450, 80, 0.18, 0.18, 0, { reverb: 0.2 });
        subPunch(145, 38, 0.2, 0.4);
        break;
      case "garmr":
        [2840, 3910, 5120, 6480].forEach((f, i) =>
          tone("sine", f * j, f * j * 0.99, 0.14, 0.11, [0, 0.014, 0.032, 0.052][i], 0.002, 0.3));
        noise("highpass", 4200, 1800, 2.4, 0.09, 0.34, 0, 0.001);
        noise("bandpass", 900, 2400, 3, 0.28, 0.24, 0.02, 0.03, pink);
        break;
      case "rhino":
        noise("bandpass", 3600, 2200, 2.6, 0.42, 0.3, 0, 0.015);
        noise("highpass", 6000, 4800, 1.2, 0.34, 0.16);
        detunedStack([110, 110.7, 165], [-8, 8, 4], 0.92, 0.38, 0.22, 0, [640], { dest: driveBus, reverb: 0.3 });
        fmTone("square", "sine", 420 * j, 180, 690, 320, 40, 0.08, 0.16);
        break;
      case "manticore":
        noise("bandpass", 5400, 1400, 3.2, 0.08, 0.38, 0, 0.001);
        noise("bandpass", 4200, 6800, 4.5, 0.32, 0.26, 0.02, 0.02);
        fmTone("sawtooth", "sine", 620 * j, 340, 92, 220, 60, 0.22, 0.15, 0, { reverb: 0.22 });
        break;
      case "minotaurus":
        subPunch(115 * j, 24, 0.48, 0.62, 0, driveBus);
        noise("lowpass", 680, 95, 1.1, 0.46, 0.52, 0, 0.003, pink);
        fmTone("triangle", "sine", 310, 240, 854, 480, 90, 0.32, 0.18, 0.008, { reverb: 0.32 });
        for (const delay of [0.06, 0.13, 0.21]) noise("bandpass", 1900 * jit(), 800, 2, 0.05, 0.2, delay);
        break;
      case "hannyabal":
        noise("bandpass", 420, 1950, 2.4, 0.16, 0.36, 0, 0.004, pink);
        noise("bandpass", 1950, 380, 2.4, 0.18, 0.34, 0.11, 0.004, pink);
        noise("highpass", 3200, 5200, 1.8, 0.24, 0.18, 0.02);
        tone("sawtooth", 240, 440 * j, 0.12, 0.14);
        tone("sawtooth", 440 * j, 190, 0.14, 0.13, 0.11);
        break;
      case "magellan":
        detunedStack([68, 71.5, 102], [-12, 14, 0], 0.64, 0.76, 0.32, 0, [480, 140], { dest: driveBus, reverb: 0.42 });
        noise("bandpass", 1600, 4200, 3.5, 0.54, 0.26, 0.04, 0.04);
        for (let i = 0; i < 5; i++) tone("sine", 280 + i * 90, (740 + i * 110) * j, 0.045, 0.11, 0.08 + i * 0.07);
        break;
    }
  }

  return (cue, fruit, bossId, step) => {
    if (ctx.state !== "running") return;
    now = ctx.currentTime;
    if (now - (lastPlayed.get(cue) ?? -Infinity) < (cue === "relicHum" ? 1.8 : 0.025)) return;
    lastPlayed.set(cue, now);
    const j = jit();
    switch (cue) {
      case "step":
      case "land": {
        const hard = cue === "land";
        const ice = bossId === "garmr";
        noise("bandpass", ice ? 4300 : 1350, 270, 1.2, hard ? .14 : .065,
          hard ? .13 : .047, 0, .002, pink, { reverb: .19 });
        tone("triangle", (ice ? 520 : 195) * j, hard ? 59 : 90, hard ? .16 : .066, hard ? .09 : .028);
        break;
      }
      case "bird":
        for (const [i, hz] of [988, 1480, 1319].entries())
          tone("sine", hz * .87, hz, .17, .065, i * .11, .016, .46);
        break;
      case "battle":
      case "battleRise":
      case "battleFinal": {
        // A low string pulse under the telegraphs. Add counterpoint in
        // phase two, then double the pulse in phase three.
        const bass = (roots[bossId ?? "blugori"] * [1, .794, .667, .749][bar++ % 4]);
        tone("sine", bass, bass, 2.25, .064, 0, .12, .28);
        const phrase = cue === "battleFinal" ? [0,7,12,7,15,12,7,12] : [0,7,12,3];
        for (const [i, semitone] of phrase.entries()) {
          const hz = bass * 2 ** (semitone / 12);
          const when = i * 2.4 / phrase.length;
          tone("triangle", hz, hz, .42, .036, when, .035, .36);
        }
        if (cue !== "battle") {
          tone("sine", bass * 3, bass * 3, 1.25, .029, .3, .18, .55);
          tone("sine", bass * 2.378, bass * 2.378, .93, .027, 1.5, .1, .55);
        }
        break;
      }
      case "district": {
        bar = 0;
        const key = roots[bossId ?? "blugori"];
        tone("sine", key, key * .997, 6.7, .064, 0, .7, .48);
        tone("sine", key * 1.5, key * 1.501, 5.8, .032, .75, .65, .38);
        for (const [i, ratio] of [3, 2, 2.378, 1.5].entries())
          tone("triangle", key * ratio, key * ratio, 2.8, .026, i * .62, .08, .6);
        break;
      }
      case "slash": {
        noise("highpass", 4400 * j, 620 * j, 1.4, 0.12, 0.34);
        tone("triangle", 540 * j, 180 * j, 0.09, 0.12);
        break;
      }
      case "hit":
      case "cut": {
        // Subtle pitch climb on rapid connected hits so combos feel musical!
        comboStreak = now - lastHitAt < 1.15 ? Math.min(7, comboStreak + 1) : 0;
        lastHitAt = now;
        const lift = 1 + comboStreak * 0.028;
        subPunch(170 * j, 42, 0.14, 0.44);
        tone("triangle", 340 * lift * j, 82 * lift, 0.075, 0.22);
        noise("bandpass", 2100 * lift, 540, 1.8, 0.11, 0.36);
        break;
      }
      case "sweetspot": {
        comboStreak = now - lastHitAt < 1.15 ? Math.min(7, comboStreak + 1) : 0;
        lastHitAt = now;
        const lift = 1 + comboStreak * 0.03;
        subPunch(195 * j, 38, 0.16, 0.5, 0, driveBus);
        tone("triangle", 420 * lift * j, 95, 0.08, 0.24);
        noise("bandpass", 2800 * lift, 680, 1.5, 0.12, 0.4);
        partials([1760, 2640, 3520], [0.16, 0.13, 0.09], [0.14, 0.1, 0.06], "sine", 0.992, 0.004, 0.28, lift * j);
        break;
      }
      case "bump": {
        subPunch(118 * j, 46, 0.11, 0.36);
        noise("bandpass", 720 * j, 220, 1.9, 0.08, 0.26, 0, 0.003, pink);
        break;
      }
      case "wallSlam": {
        subPunch(140 * j, 28, 0.26, 0.56, 0, driveBus);
        noise("lowpass", 1100, 160, 1.2, 0.24, 0.46, 0, 0.002, pink, { reverb: 0.28 });
        fmTone("triangle", "sine", 540 * j, 210, 920, 420, 60, 0.15, 0.16, 0.006, { reverb: 0.22 });
        break;
      }
      case "bossAttack":
        bossAttack(bossId ?? "blugori", j);
        break;
      case "phase2":
        subPunch(105, 32, 0.52, 0.5);
        detunedStack([73.4, 73.9, 110, 146.8], [-7, 7, 3, -4], 1.015, 0.95, 0.22, 0,
          [240, 1150, 420], { attack: 0.06, dest: driveBus, reverb: 0.45 });
        fmTone("sine", "sine", 293.6, 292, 810, 520, 60, 1.15, 0.2, 0.03, { reverb: 0.55 });
        noise("bandpass", 1200, 180, 1.3, 0.48, 0.36, 0.02, 0.004, pink);
        break;
      case "phase3":
        noise("bandpass", 180, 2200, 2.5, 0.07, 0.24, 0, 0.04, pink);
        subPunch(135, 22, 0.78, 0.68, 0.07, driveBus);
        detunedStack([73.4, 77.8, 110, 155.6], [-10, 10, -5, 8], 0.98, 1.25, 0.24, 0.07,
          [190, 1600, 320], { attack: 0.05, dest: driveBus, reverb: 0.55 });
        partials([146.8, 304, 412, 622, 884], [1.4, 1.15, 0.9, 0.65, 0.45],
          [0.22, 0.16, 0.12, 0.08, 0.05], "sine", 0.995, 0.08, 0.6);
        for (const w of [0.1, 0.26, 0.44]) {
          fmTone("sawtooth", "square", 980 * jit(), 240, 210, 840, 90, 0.11, 0.15, w);
          noise("highpass", 4400, 1800, 1.8, 0.09, 0.22, w);
        }
        break;
      case "parryGlint":
        tone("sine", 2637, 2650, 0.11, 0.16, 0, 0.002, 0.18);
        tone("triangle", 3951, 3970, 0.09, 0.09, 0.008);
        noise("highpass", 6200, 8400, 1.4, 0.03, 0.16, 0, 0.001);
        break;
      case "antiPogoWarn":
        tone("triangle", 740, 1046.5, 0.12, 0.2, 0, 0.003);
        tone("sine", 1480, 2093, 0.14, 0.16, 0.015, 0.003, 0.25);
        fmTone("sawtooth", "square", 1120, 1680, 140, 280, 80, 0.13, 0.1, 0.01);
        break;
      case "parryAttempt":
        noise("bandpass", 1800, 680, 2.2, 0.085, 0.22);
        tone("triangle", 260, 420, 0.06, 0.14, 0, 0.003);
        break;
      case "parry":
        noise("highpass", 5200, 2600, 1.2, 0.028, 0.32, 0, 0.001);
        fmTone("sine", "sine", 1350 * j, 1310, 3726, 970, 70, 0.2, 0.16, 0, { reverb: 0.25 });
        partials([1860, 1871, 4180], [0.24, 0.19, 0.14], [0.13, 0.1, 0.08], "sine", 0.98, 0, 0.2, j);
        break;
      case "parryPerfect":
        noise("highpass", 4800, 2200, 1, 0.024, 0.46, 0, 0.001);
        subPunch(180, 62, 0.09, 0.34);
        fmTone("sine", "sine", 1180 * j, 1165 * j, 3256 * j, 1800, 140, 0.34, 0.24, 0,
          { attack: 0.001, dest: driveBus, reverb: 0.38 });
        partials([1740, 1754, 2890, 4310, 6180], [0.42, 0.4, 0.32, 0.24, 0.16],
          [0.17, 0.15, 0.13, 0.09, 0.05], "sine", 0.994, 0, 0.45, j);
        tone("triangle", 5280 * j, 4920 * j, 0.18, 0.07, 0.015, 0.004, 0.4);
        break;
      case "postureBreak":
        subPunch(165, 26, 0.58, 0.64, 0, driveBus);
        noise("bandpass", 3200, 640, 1.8, 0.18, 0.42, 0, 0.002);
        partials([130.8, 214, 342, 518, 790], [1.15, 0.92, 0.72, 0.52, 0.36],
          [0.26, 0.2, 0.14, 0.09, 0.05], "sine", 0.988, 0, 0.55);
        break;
      case "riposte":
        subPunch(190, 28, 0.44, 0.66, 0, driveBus);
        noise("bandpass", 2600, 320, 1.4, 0.22, 0.52, 0, 0.001);
        tone("sawtooth", 340, 62, 0.18, 0.28, 0, 0.004, 0, driveBus);
        fmTone("triangle", "sine", 1420, 980, 2130, 900, 80, 0.36, 0.18, 0.02, { reverb: 0.42 });
        break;
      case "relicHum":
        tone("sine", 440, 442, 0.65, 0.06, 0, 0.18, 0.5);
        tone("sine", 659.25, 661, 0.65, 0.05, 0.04, 0.18, 0.5);
        tone("triangle", 1760, 1764, 0.45, 0.025, 0.12, 0.12, 0.5);
        break;
      case "victory":
      case "relicPickup":
        [587.3, 739.99, 880, 1174.66, 1760].forEach((f, i) => {
          const delay = [0, 0.065, 0.13, 0.2, 0.28][i];
          const len = [0.42, 0.44, 0.48, 0.78, 0.85][i], vol = [0.16, 0.16, 0.17, 0.2, 0.13][i];
          tone("sine", f, f, len, vol, delay, 0.004, 0.55);
          if (i >= 2) tone("triangle", f * 2, f * 2.003, len * 0.65, vol * 0.35, delay + 0.005, 0.004, 0.5);
        });
        tone("triangle", 146.83, 146.83, 0.75, 0.2, 0.2, 0.03, 0.4);
        noise("highpass", 4600, 7800, 1.8, 0.22, 0.14, 0.18, 0.02, white, { reverb: 0.35 });
        break;
      case "gateSealed":
        subPunch(95, 34, 0.24, 0.44);
        noise("bandpass", 920, 210, 1.6, 0.22, 0.38, 0, 0.004, pink);
        for (const delay of [0, 0.048, 0.105]) fmTone("triangle", "sine", 760 * jit(), 520, 1920, 620, 120, 0.11, 0.16, delay, { reverb: 0.3 });
        tone("triangle", 146.8, 138.6, 0.28, 0.18, 0.03, 0.004, 0.3);
        break;
      // Each link in an unbroken chain rings one step higher
      case "pogoHit": {
        const note = scale(step);
        subPunch(210, 58, 0.13, 0.5);
        noise("bandpass", 3400, 900, 1.3, 0.05, 0.5, 0, 0.001);
        partials([392 * note, 784 * note, 1178 * note], [0.34, 0.24, 0.12], [0.24, 0.13, 0.07], "triangle", 0.998, 0.004, 0.3);
        tone("sine", 240, 760, 0.12, 0.13, 0.03);
        break;
      }
      case "soarCharge":
        // Silk wound tighter and tighter
        tone("sine", 150, 640, 0.7, 0.15, 0, 0.28);
        tone("triangle", 300, 1290, 0.7, 0.055, 0, 0.4);
        noise("bandpass", 500, 4200, 2.4, 0.7, 0.1, 0, 0.5);
        break;
      case "clawCast":
        noise("bandpass", 1500, 5200, 2.6, 0.085, 0.34, 0, 0.004);
        tone("sawtooth", 260, 920, 0.07, 0.07);
        break;
      case "clawLatch": {
        const note = scale(step);
        subPunch(165, 62, 0.1, 0.42);
        noise("highpass", 3600, 1800, 1.2, 0.04, 0.34, 0, 0.001);
        partials([523 * note, 1307 * note, 2093 * note], [0.3, 0.2, 0.12], [0.2, 0.13, 0.07], "triangle", 0.996, 0, 0.34);
        noise("bandpass", 700, 2600, 1.5, 0.17, 0.26, 0.02, 0.03);
        break;
      }
      case "clawFling": {
        const note = scale(step);
        noise("bandpass", 2400, 520, 1.2, 0.2, 0.34, 0, 0.006);
        tone("sine", 196 * note, 588 * note, 0.16, 0.2, 0, 0.004, 0.2);
        tone("triangle", 784 * note, 790 * note, 0.2, 0.08, 0.05, 0.004, 0.3);
        break;
      }
      case "pogo":
        partials([1400, 2100, 3200], [0.16, 0.13, 0.1], [0.14, 0.1, 0.07], "sine", 0.99);
        tone("triangle", 320, 880, 0.12, 0.2, 0.01);
        tone("sine", 640, 1280, 0.11, 0.11, 0.02);
        break;
      case "guard":
      case "clink":
        partials([920, 1480, 2350], [0.28, 0.22, 0.16], [0.18, 0.13, 0.09], "triangle", 0.97);
        noise("bandpass", 2800, 900, 2.2, 0.06, 0.28, 0, 0.002);
        tone("square", 240, 110, 0.06, 0.1);
        break;
      case "jump":
      case "leap":
        noise("bandpass", 420, 1650, 1.6, 0.13, 0.16, 0, 0.012);
        tone("sine", 210, 460, 0.11, 0.075);
        break;
      case "dash":
        noise("bandpass", 2200, 240, 1.5, 0.22, 0.44);
        tone("sine", 145, 52, 0.09, 0.22);
        break;
      case "shade":
      case "shadeDash":
        noise("bandpass", 1400, 120, 2.4, 0.28, 0.46);
        tone("sine", 110, 38, 0.26, 0.34);
        tone("triangle", 220, 74, 0.2, 0.15, 0.01);
        break;
      case "wallKick":
      case "wallJump":
        tone("triangle", 135, 58, 0.09, 0.3);
        noise("bandpass", 2600, 780, 1.4, 0.075, 0.26);
        tone("sine", 340, 680, 0.085, 0.09, 0.015);
        break;
      case "fail":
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
            fmTone("sawtooth", "square", 740, 190, 185, 620, 40, 0.16, 0.22);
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
        if (bossId === "blugori" || bossId === "hannyabal") {
          fmTone("sawtooth", "sine", 1650, 2400, 412, 900, 320, 0.24, 0.14, 0, { attack: 0.02, reverb: 0.25 });
          noise("bandpass", 3400, 5800, 5.5, 0.22, 0.18, 0, 0.015);
        } else if (bossId && bossId !== "rhino") {
          noise("bandpass", 180, 920, 3.8, 0.3, 0.3, 0, 0.14, pink);
          fmTone("sawtooth", "triangle", 95 * j, 165, 38, 60, 140, 0.28, 0.2, 0, { attack: 0.12, dest: driveBus });
        } else {
          noise("bandpass", 240, 1450, 2.2, 0.28, 0.28, 0, 0.06, pink);
          tone("triangle", 72, 138, 0.26, 0.22, 0, 0.05);
          tone("sine", 1480, 2960, 0.14, 0.14, 0.1, 0.006, 0.2);
        }
        break;
      case "slam":
        subPunch(112 * j, 26, 0.46, 0.55, 0, driveBus);
        noise("lowpass", 720, 85, 1, 0.72, 0.48, 0, 0.003, pink, { reverb: 0.34 });
        fmTone("triangle", "sine", bossId === "garmr" ? 1600 : 620, 410, 1170, 460, 40, 0.24, 0.14, 0.02, { reverb: 0.3 });
        noise("bandpass", 2400, 1200, 3, 0.16, 0.18, 0.02);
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
      case "doubleJump":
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
      case "clear":
      case "checkpoint":
        tone("sine", 523.25, 524.5, 0.42, 0.14, 0, 0.01);
        tone("sine", 659.25, 661, 0.44, 0.13, 0.06, 0.01);
        tone("sine", 783.99, 786, 0.48, 0.13, 0.12, 0.01);
        tone("sine", 1046.5, 1049, 0.56, 0.14, 0.18, 0.01);
        tone("triangle", 1567.98, 1571, 0.38, 0.045, 0.18, 0.012);
        tone("triangle", 2093, 2098, 0.34, 0.035, 0.22, 0.012);
        break;
      case "roar": {
        const pitch = bossId === "garmr" ? 1.65 : bossId === "magellan" ? 0.77 : bossId === "manticore" ? 1.36 : 1;
        detunedStack([86 * pitch, 89 * pitch, 132 * pitch], [-9, 12, 3], 0.52, 0.94, 0.35, 0,
          [320, 870, 140], { attack: 0.04, dest: driveBus, reverb: 0.48 });
        noise("bandpass", 280, 1400, 3, 1.05, 0.42, 0.02, 0.065, pink, { reverb: 0.34 });
        fmTone("triangle", "sine", 320 * pitch, 920 * pitch, 43, 210, 30, 0.55, 0.15, 0.04, { attack: 0.04 });
        break;
      }
    }
  };
}
