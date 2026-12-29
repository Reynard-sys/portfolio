import type { BossId } from "./bosses";
import type { Cue, Fruit } from "./engine";

// Procedural Web Audio sound bank (100% synthesised, zero samples).
// Every cue layers contact + body + tail with per-take pitch, level, filter & timing variation,
// routed through a compressor + soft ceiling so 10 simultaneous cues stay below -1 dBFS.
type Send = { dest?: AudioNode; reverb?: number; attack?: number; lp?: number };
const roots: Record<BossId, number> = {
  blugori: 110, garmr: 147, rhino: 98, manticore: 123.47,
  minotaurus: 82.41, hannyabal: 130.81, magellan: 92.5,
};
const jit = (spread = 0.04) => 1 + (Math.random() * 2 - 1) * spread;

/** Musical/pentatonic cues keep gentle pitch jitter (<=+-1.4%) while still varying level/filter/timing. */
const MUSICAL_CUES = new Set<Cue>([
  "pogoHit", "clawLatch", "clawFling", "checkpoint", "clear",
  "victory", "relicPickup", "relicHum", "heal", "crystal",
  "district", "battle", "battleRise", "battleFinal", "bird",
]);

const HIGH_FREQ_RR = new Set<Cue>([
  "jump", "leap", "dash", "wallKick", "wallJump", "clink", "guard",
  "hit", "cut", "slash", "parryAttempt", "clawCast",
]);

function makeSoftCeiling(ctx: AudioContext, limit = 0.85) {
  const ws = ctx.createWaveShaper();
  const curve = new Float32Array(1025);
  const knee = 0.58;
  const span = limit - knee;
  for (let i = 0; i < curve.length; i++) {
    const x = i / 512 - 1;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < knee ? a : knee + span * Math.tanh((a - knee) / span));
  }
  ws.curve = curve;
  ws.oversample = "2x";
  return ws;
}

export function soundBank(
  ctx: AudioContext,
  out: AudioNode = ctx.destination,
  onDuck?: (depth: number, holdSec: number, releaseSec: number) => void,
): (cue: Cue, fruit?: Fruit, bossId?: BossId, step?: number) => void {
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -15;
  master.knee.value = 8;
  master.ratio.value = 6;
  master.attack.value = 0.002;
  master.release.value = 0.12;
  const ceiling = makeSoftCeiling(ctx, 0.85);
  const trimOut = ctx.createGain();
  trimOut.gain.value = 0.86;
  master.connect(ceiling).connect(trimOut).connect(out);

  const white = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.65), ctx.sampleRate);
  const pink = ctx.createBuffer(1, white.length, ctx.sampleRate);
  const w = white.getChannelData(0), p = pink.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < w.length; i++) {
    const n = (w[i] = Math.random() * 2 - 1);
    b0 = 0.99765 * b0 + n * 0.099046;
    b1 = 0.963 * b1 + n * 0.2965164;
    b2 = 0.57 * b2 + n * 1.0526913;
    p[i] = (b0 + b1 + b2 + n * 0.1848) * 0.22;
  }

  // Lightweight stereo dual-tap stone-hall ambience
  const wetBus = ctx.createBiquadFilter();
  wetBus.type = "lowpass";
  wetBus.frequency.value = 2500;
  const delayA = ctx.createDelay(0.2);
  delayA.delayTime.value = 0.043;
  const delayB = ctx.createDelay(0.2);
  delayB.delayTime.value = 0.079;
  const fbA = ctx.createGain();
  fbA.gain.value = 0.24;
  const fbB = ctx.createGain();
  fbB.gain.value = 0.2;
  const wet = ctx.createGain();
  wet.gain.value = 0.22;
  const wetMerge = ctx.createChannelMerger(2);
  wetBus.connect(delayA);
  wetBus.connect(delayB);
  delayA.connect(fbA).connect(delayB);
  delayB.connect(fbB).connect(wetBus);
  delayA.connect(wetMerge, 0, 0);
  delayB.connect(wetMerge, 0, 1);
  wetMerge.connect(wet).connect(master);

  const driveBus = ctx.createWaveShaper();
  const curve = new Float32Array(513);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(2.2 * (i / 256 - 1)) / Math.tanh(2.2);
  driveBus.curve = curve;
  const drive = ctx.createGain();
  drive.gain.value = 0.82;
  driveBus.connect(drive).connect(master);

  const lastPlayed = new Map<Cue, number>();
  const rrCount = new Map<Cue, number>();
  let comboStreak = 0;
  let bar = 0;
  let lastHitAt = -10;

  // Per-cue invocation variation state (automatically applied to every layer)
  let now = 0;
  let curPitch = 1;
  let curGain = 1;
  let curFlt = 1;

  function env(t: number, len: number, vol: number, attack: number, send?: Send) {
    const gain = ctx.createGain();
    const v = Math.max(0.0002, vol * curGain * (0.94 + Math.random() * 0.12));
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(v, t + Math.min(attack, len * 0.92));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    gain.connect(send?.dest ?? master);
    if (send?.reverb) {
      const tap = ctx.createGain();
      tap.gain.value = send.reverb;
      gain.connect(tap).connect(wetBus);
    }
    return gain;
  }

  function osc(type: OscillatorType, from: number, to: number, t: number, len: number, lpHz?: number) {
    const voice = ctx.createOscillator();
    voice.type = type;
    const f0 = Math.max(24, from * curPitch);
    const f1 = Math.max(24, to * curPitch);
    voice.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) voice.frequency.exponentialRampToValueAtTime(f1, t + len);
    // Warm woody lowpass on every oscillator so no harsh raw wave ever plays
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    const defaultLp = type === "sawtooth" || type === "square" ? 3000 : type === "triangle" ? 4600 : 6200;
    lp.frequency.value = Math.min(14000, (lpHz ?? defaultLp) * curFlt);
    voice.connect(lp);
    voice.start(t);
    voice.stop(t + len + 0.025);
    voice.onended = () => {
      voice.disconnect();
      lp.disconnect();
    };
    return { voice, out: lp };
  }

  function layerTime(wait: number) {
    const lag = wait > 0 ? wait + (Math.random() - 0.5) * 0.004 : 0;
    return Math.max(now, now + lag);
  }

  function tone(
    type: OscillatorType,
    from: number,
    to: number,
    len: number,
    vol: number,
    wait = 0,
    attack = 0.004,
    reverb = 0,
    dest: AudioNode = master,
    lpHz?: number,
  ) {
    const t = layerTime(wait);
    const { out: node } = osc(type, from, to, t, len, lpHz);
    node.connect(env(t, len, vol, attack, { dest, reverb }));
  }

  function noise(
    type: BiquadFilterType,
    from: number,
    to: number,
    q: number,
    len: number,
    vol: number,
    wait = 0,
    attack = 0.004,
    buffer = white,
    send?: Send,
  ) {
    const t = layerTime(wait);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.setValueAtTime(q, t);
    filter.frequency.setValueAtTime(Math.max(40, from * curPitch * curFlt), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to * curPitch * curFlt), t + len);
    src.connect(filter).connect(env(t, len, vol, attack, send));
    src.start(t, Math.random() * buffer.duration * 0.7);
    src.stop(t + len + 0.025);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
    };
  }

  function fmTone(
    type: OscillatorType,
    mod: OscillatorType,
    from: number,
    to: number,
    hz: number,
    depth: number,
    tail: number,
    len: number,
    vol: number,
    wait = 0,
    send?: Send,
  ) {
    const t = layerTime(wait);
    const { voice, out: node } = osc(type, from, to, t, len, send?.lp);
    const deviation = ctx.createGain();
    deviation.gain.setValueAtTime(depth, t);
    deviation.gain.exponentialRampToValueAtTime(Math.max(1, tail), t + len);
    const m = ctx.createOscillator();
    m.type = mod;
    m.frequency.setValueAtTime(Math.max(12, hz * curPitch), t);
    m.connect(deviation).connect(voice.frequency);
    m.start(t);
    m.stop(t + len + 0.025);
    m.onended = () => {
      m.disconnect();
      deviation.disconnect();
    };
    node.connect(env(t, len, vol, send?.attack ?? 0.002, send));
  }

  function detunedStack(
    freqs: number[],
    cents: number[],
    ratio: number,
    len: number,
    vol: number,
    wait: number,
    cutoff: number[],
    send: Send,
  ) {
    const t = layerTime(wait);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(cutoff[0] * curFlt, t);
    if (cutoff.length === 3) lp.frequency.exponentialRampToValueAtTime(cutoff[1] * curFlt, t + len * 0.22);
    lp.frequency.exponentialRampToValueAtTime(cutoff[cutoff.length - 1] * curFlt, t + len);
    lp.connect(env(t, len, vol / Math.sqrt(freqs.length), send.attack ?? 0.015, send));
    freqs.forEach((f, i) => {
      const voice = ctx.createOscillator();
      voice.type = "sawtooth";
      voice.frequency.setValueAtTime(Math.max(24, f * curPitch), t);
      voice.frequency.exponentialRampToValueAtTime(Math.max(24, f * ratio * curPitch), t + len);
      voice.detune.value = cents[i];
      voice.connect(lp);
      voice.start(t);
      voice.stop(t + len + 0.025);
      voice.onended = () => voice.disconnect();
    });
  }

  function subPunch(from: number, to: number, len: number, vol: number, wait = 0, dest: AudioNode = master) {
    tone("sine", from, to, len, vol, wait, 0.002, 0, dest, 760);
  }

  /** Soft woody/mallet tap contact for musical cues so they never sound like raw sines. */
  function mallet(hz: number, vol: number, wait = 0) {
    noise("bandpass", hz * 2.4, hz * 1.1, 2.6, 0.022, vol, wait, 0.0015, pink);
  }

  /** Pentatonic climb for a chain, held at the top rather than running shrill. */
  const scale = (step = 1) => 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, Math.max(0, step - 1))] / 12);

  function partials(
    freqs: number[],
    lens: number[],
    vols: number[],
    type: OscillatorType = "sine",
    drift = 0.985,
    wait = 0,
    reverb = 0,
    pitch = 1,
  ) {
    freqs.forEach((f, i) => tone(type, f * pitch, f * pitch * drift, lens[i], vols[i], wait, 0.002, reverb));
  }

  function bossAttack(id: BossId) {
    switch (id) {
      case "blugori":
        noise("bandpass", 2600, 380, 1.6, 0.22, 0.4, 0, 0.003, pink);
        fmTone("triangle", "sine", 780, 290, 1180, 440, 80, 0.18, 0.18, 0, { reverb: 0.2 });
        subPunch(145, 38, 0.2, 0.4);
        break;
      case "garmr":
        [2740, 3810, 4920, 6180].forEach((f, i) =>
          tone("sine", f, f * 0.99, 0.14, 0.11, [0, 0.014, 0.032, 0.052][i], 0.002, 0.28),
        );
        noise("highpass", 4000, 1800, 2.2, 0.09, 0.34, 0, 0.001);
        noise("bandpass", 900, 2300, 2.8, 0.28, 0.24, 0.02, 0.03, pink);
        break;
      case "rhino":
        noise("bandpass", 3400, 2100, 2.4, 0.4, 0.3, 0, 0.015, pink);
        noise("highpass", 5400, 4200, 1.2, 0.32, 0.16);
        detunedStack([110, 110.7, 165], [-8, 8, 4], 0.92, 0.38, 0.22, 0, [620], { dest: driveBus, reverb: 0.28 });
        fmTone("triangle", "sine", 420, 180, 690, 300, 40, 0.08, 0.16);
        break;
      case "manticore":
        noise("bandpass", 5000, 1400, 3.0, 0.08, 0.36, 0, 0.001);
        noise("bandpass", 3900, 6200, 4.0, 0.3, 0.24, 0.02, 0.02, pink);
        fmTone("sawtooth", "sine", 620, 340, 92, 210, 60, 0.22, 0.15, 0, { reverb: 0.22, lp: 2400 });
        break;
      case "minotaurus":
        subPunch(115, 24, 0.46, 0.58, 0, driveBus);
        noise("lowpass", 680, 95, 1.1, 0.44, 0.5, 0, 0.003, pink);
        fmTone("triangle", "sine", 310, 240, 854, 460, 90, 0.32, 0.18, 0.008, { reverb: 0.3 });
        for (const delay of [0.06, 0.13, 0.21]) noise("bandpass", 1900 * jit(), 800, 2, 0.05, 0.2, delay);
        break;
      case "hannyabal":
        noise("bandpass", 420, 1950, 2.4, 0.16, 0.36, 0, 0.004, pink);
        noise("bandpass", 1950, 380, 2.4, 0.18, 0.34, 0.11, 0.004, pink);
        noise("highpass", 3200, 4900, 1.8, 0.24, 0.18, 0.02);
        tone("sawtooth", 240, 440, 0.12, 0.14, 0, 0.004, 0, master, 1900);
        tone("sawtooth", 440, 190, 0.14, 0.13, 0.11, 0.004, 0, master, 1900);
        break;
      case "magellan":
        detunedStack([68, 71.5, 102], [-12, 14, 0], 0.64, 0.74, 0.32, 0, [480, 140], { dest: driveBus, reverb: 0.4 });
        noise("bandpass", 1600, 4000, 3.2, 0.52, 0.26, 0.04, 0.04, pink);
        for (let i = 0; i < 5; i++) tone("sine", 280 + i * 90, 740 + i * 110, 0.048, 0.11, 0.08 + i * 0.07);
        break;
    }
  }

  return (cue, fruit, bossId, step) => {
    if (ctx.state !== "running") return;
    const tNow = ctx.currentTime;
    if (tNow - (lastPlayed.get(cue) ?? -Infinity) < (cue === "relicHum" ? 1.8 : 0.025)) return;
    lastPlayed.set(cue, tNow);

    // Every cue varies in pitch, level, filter cutoff, and onset micro-timing
    const rrIdx = HIGH_FREQ_RR.has(cue) ? ((rrCount.get(cue) ?? 0) + 1) % 3 : 1;
    if (HIGH_FREQ_RR.has(cue)) rrCount.set(cue, rrIdx);
    const rrOff = (rrIdx - 1) * 0.018;
    curPitch = (MUSICAL_CUES.has(cue) ? jit(0.014) : jit(0.055)) * (1 + rrOff);
    curGain = 0.88 + Math.random() * 0.24;
    curFlt = 0.9 + Math.random() * 0.2;
    now = tNow + 0.002 + Math.random() * 0.005;

    // Blows duck the music a little
    if (onDuck) {
      if (cue === "parryPerfect" || cue === "postureBreak" || cue === "riposte" || cue === "hurt" || cue === "slam" || cue === "roar") {
        onDuck(0.48, 0.11, 0.24);
      } else if (cue === "hit" || cue === "cut" || cue === "sweetspot" || cue === "wallSlam" || cue === "pogoHit" || cue === "break" || cue === "guard") {
        onDuck(0.68, 0.09, 0.2);
      }
    }

    switch (cue) {
      case "step":
      case "land": {
        const hard = cue === "land";
        const ice = bossId === "garmr";
        noise("bandpass", ice ? 3800 : 1450, 320, 1.5, hard ? 0.04 : 0.022, hard ? 0.22 : 0.1, 0, 0.002, white);
        tone("triangle", ice ? 480 : 185, hard ? 58 : 88, hard ? 0.14 : 0.065, hard ? 0.16 : 0.06, 0, 0.002, 0, master, 1400);
        noise("bandpass", ice ? 2600 : 880, 260, 1.3, hard ? 0.13 : 0.07, hard ? 0.16 : 0.07, 0.01, 0.005, pink, { reverb: 0.12 });
        break;
      }
      case "bird":
        for (const [i, hz] of [988, 1480, 1319].entries()) {
          mallet(hz, 0.08, i * 0.11);
          tone("sine", hz * 0.87, hz, 0.17, 0.07, i * 0.11, 0.014, 0.42);
        }
        noise("bandpass", 1800, 900, 2.0, 0.28, 0.05, 0.04, 0.04, pink, { reverb: 0.35 });
        break;
      case "battle":
      case "battleRise":
      case "battleFinal": {
        const bass = roots[bossId ?? "blugori"] * [1, 0.794, 0.667, 0.749][bar++ % 4];
        noise("lowpass", 420, 180, 1.2, 0.3, 0.05, 0, 0.04, pink);
        tone("sine", bass, bass, 2.2, 0.064, 0, 0.12, 0.26);
        const phrase = cue === "battleFinal" ? [0, 7, 12, 7, 15, 12, 7, 12] : [0, 7, 12, 3];
        for (const [i, semitone] of phrase.entries()) {
          const hz = bass * 2 ** (semitone / 12);
          const when = (i * 2.4) / phrase.length;
          tone("triangle", hz, hz, 0.42, 0.036, when, 0.035, 0.34);
        }
        if (cue !== "battle") {
          tone("sine", bass * 3, bass * 3, 1.25, 0.029, 0.3, 0.18, 0.5);
          tone("sine", bass * 2.378, bass * 2.378, 0.93, 0.027, 1.5, 0.1, 0.5);
        }
        break;
      }
      case "district": {
        bar = 0;
        const key = roots[bossId ?? "blugori"];
        noise("bandpass", 900, 420, 1.8, 0.9, 0.05, 0, 0.2, pink, { reverb: 0.45 });
        tone("sine", key, key * 0.997, 6.2, 0.062, 0, 0.7, 0.44);
        tone("sine", key * 1.5, key * 1.501, 5.4, 0.032, 0.75, 0.65, 0.36);
        for (const [i, ratio] of [3, 2, 2.378, 1.5].entries()) {
          mallet(key * ratio, 0.04, i * 0.62);
          tone("triangle", key * ratio, key * ratio, 2.6, 0.026, i * 0.62, 0.08, 0.55);
        }
        break;
      }
      case "slash":
        // Contact air snap + woody mid swoosh + fading hiss tail
        noise("highpass", 4100, 1600, 1.3, 0.032, 0.34, 0, 0.002);
        tone("triangle", 520, 185, 0.085, 0.15, 0, 0.003, 0, master, 1800);
        noise("bandpass", 1800, 580, 1.5, 0.125, 0.28, 0.01, 0.008, pink);
        break;
      case "hit": {
        // Distinct heavy woody flesh punch (split from cut!)
        comboStreak = tNow - lastHitAt < 1.15 ? Math.min(7, comboStreak + 1) : 0;
        lastHitAt = tNow;
        const lift = 1 + comboStreak * 0.025;
        noise("bandpass", 2200 * lift, 720, 1.8, 0.035, 0.4, 0, 0.0015);
        subPunch(172, 42, 0.14, 0.44);
        tone("triangle", 320 * lift, 80 * lift, 0.075, 0.22, 0, 0.002, 0, master, 1500);
        noise("bandpass", 1400 * lift, 420, 1.6, 0.115, 0.32, 0.012, 0.004, pink);
        break;
      }
      case "cut": {
        // Distinct sharp blade slice (split from hit!)
        comboStreak = tNow - lastHitAt < 1.15 ? Math.min(7, comboStreak + 1) : 0;
        lastHitAt = tNow;
        const lift = 1 + comboStreak * 0.028;
        noise("highpass", 4200 * lift, 2200, 1.4, 0.038, 0.44, 0, 0.001);
        tone("triangle", 760 * lift, 240, 0.068, 0.2, 0, 0.002, 0.16, master, 3200);
        subPunch(190, 58, 0.095, 0.3);
        noise("bandpass", 2800 * lift, 960, 2.2, 0.12, 0.28, 0.012, 0.004, white, { reverb: 0.2 });
        break;
      }
      case "sweetspot": {
        comboStreak = tNow - lastHitAt < 1.15 ? Math.min(7, comboStreak + 1) : 0;
        lastHitAt = tNow;
        const lift = 1 + comboStreak * 0.028;
        subPunch(195, 38, 0.16, 0.48, 0, driveBus);
        tone("triangle", 420 * lift, 95, 0.08, 0.24);
        noise("bandpass", 2800 * lift, 680, 1.5, 0.12, 0.4);
        partials([1760, 2640, 3520], [0.16, 0.13, 0.09], [0.14, 0.1, 0.06], "sine", 0.992, 0.004, 0.26, lift);
        break;
      }
      case "bump":
        noise("bandpass", 1250, 480, 2.0, 0.028, 0.26, 0, 0.002, pink);
        subPunch(118, 46, 0.11, 0.36);
        noise("bandpass", 720, 220, 1.8, 0.095, 0.24, 0.01, 0.005, pink);
        break;
      case "wallSlam":
        subPunch(140, 28, 0.26, 0.54, 0, driveBus);
        noise("lowpass", 1100, 160, 1.2, 0.24, 0.46, 0, 0.002, pink, { reverb: 0.26 });
        fmTone("triangle", "sine", 540, 210, 920, 400, 60, 0.15, 0.16, 0.006, { reverb: 0.22 });
        break;
      case "bossAttack":
        bossAttack(bossId ?? "blugori");
        break;
      case "phase2":
        subPunch(105, 32, 0.5, 0.48);
        detunedStack([73.4, 73.9, 110, 146.8], [-7, 7, 3, -4], 1.015, 0.92, 0.22, 0, [240, 1150, 420], { attack: 0.06, dest: driveBus, reverb: 0.42 });
        fmTone("sine", "sine", 293.6, 292, 810, 500, 60, 1.1, 0.19, 0.03, { reverb: 0.5 });
        noise("bandpass", 1200, 180, 1.3, 0.46, 0.34, 0.02, 0.004, pink);
        break;
      case "phase3":
        noise("bandpass", 180, 2100, 2.4, 0.07, 0.24, 0, 0.04, pink);
        subPunch(135, 22, 0.74, 0.62, 0.07, driveBus);
        detunedStack([73.4, 77.8, 110, 155.6], [-10, 10, -5, 8], 0.98, 1.2, 0.22, 0.07, [190, 1550, 320], { attack: 0.05, dest: driveBus, reverb: 0.5 });
        partials([146.8, 304, 412, 622, 884], [1.3, 1.1, 0.85, 0.62, 0.42], [0.2, 0.15, 0.11, 0.075, 0.048], "sine", 0.995, 0.08, 0.55);
        for (const wait of [0.1, 0.26, 0.44]) {
          fmTone("sawtooth", "square", 980 * jit(), 240, 210, 780, 90, 0.11, 0.14, wait, { lp: 2600 });
          noise("highpass", 4200, 1800, 1.8, 0.09, 0.22, wait);
        }
        break;
      case "parryGlint":
        noise("highpass", 5600, 7800, 1.4, 0.03, 0.2, 0, 0.001);
        tone("sine", 2637, 2650, 0.11, 0.16, 0, 0.002, 0.18);
        tone("triangle", 3951, 3970, 0.09, 0.09, 0.008);
        break;
      case "antiPogoWarn":
        noise("highpass", 3400, 5200, 1.8, 0.03, 0.22, 0, 0.002);
        tone("triangle", 740, 1046.5, 0.12, 0.2, 0, 0.003);
        tone("sine", 1480, 2093, 0.14, 0.16, 0.015, 0.003, 0.24);
        fmTone("sawtooth", "square", 1120, 1680, 140, 260, 80, 0.13, 0.1, 0.01, { lp: 2800 });
        break;
      case "parryAttempt":
        // Boosted +4 dB with crisp contact click + hollow stance body + air tail
        noise("highpass", 3400, 1900, 1.6, 0.022, 0.34, 0, 0.0015);
        tone("triangle", 275, 440, 0.075, 0.22, 0, 0.003, 0.12, master, 1800);
        noise("bandpass", 1850, 680, 2.0, 0.105, 0.34, 0.008, 0.004, pink);
        break;
      case "parry":
        noise("highpass", 5000, 2500, 1.2, 0.028, 0.32, 0, 0.001);
        fmTone("sine", "sine", 1350, 1310, 3726, 940, 70, 0.2, 0.16, 0, { reverb: 0.24 });
        partials([1860, 1871, 4180], [0.24, 0.19, 0.14], [0.13, 0.1, 0.08], "sine", 0.98, 0, 0.2);
        break;
      case "parryPerfect":
        noise("highpass", 4600, 2100, 1, 0.024, 0.44, 0, 0.001);
        subPunch(180, 62, 0.09, 0.34);
        fmTone("sine", "sine", 1180, 1165, 3256, 1720, 140, 0.34, 0.23, 0, { attack: 0.001, dest: driveBus, reverb: 0.36 });
        partials([1740, 1754, 2890, 4310, 6180], [0.42, 0.4, 0.32, 0.24, 0.16], [0.16, 0.14, 0.12, 0.085, 0.05], "sine", 0.994, 0, 0.42);
        tone("triangle", 5200, 4880, 0.18, 0.07, 0.015, 0.004, 0.38);
        break;
      case "postureBreak":
        subPunch(165, 26, 0.56, 0.6, 0, driveBus);
        noise("bandpass", 3100, 640, 1.8, 0.18, 0.42, 0, 0.002);
        partials([130.8, 214, 342, 518, 790], [1.1, 0.88, 0.68, 0.5, 0.34], [0.24, 0.19, 0.13, 0.085, 0.05], "sine", 0.988, 0, 0.5);
        break;
      case "riposte":
        subPunch(190, 28, 0.42, 0.62, 0, driveBus);
        noise("bandpass", 2500, 320, 1.4, 0.22, 0.5, 0, 0.001);
        tone("sawtooth", 340, 62, 0.18, 0.26, 0, 0.004, 0, driveBus, 1400);
        fmTone("triangle", "sine", 1420, 980, 2130, 860, 80, 0.36, 0.18, 0.02, { reverb: 0.4 });
        break;
      case "relicHum":
        // Upgraded from raw sines: soft breath contact + warm woody bell resonance + airy shimmer tail
        mallet(440, 0.09, 0);
        noise("bandpass", 1400, 2400, 2.6, 0.55, 0.075, 0.02, 0.14, pink, { reverb: 0.45 });
        tone("sine", 440, 442, 0.65, 0.075, 0, 0.15, 0.48);
        tone("sine", 659.25, 661, 0.65, 0.06, 0.04, 0.16, 0.48);
        tone("triangle", 1760, 1764, 0.45, 0.03, 0.11, 0.12, 0.48);
        break;
      case "victory":
        // Distinct triumphant woody-harp/horn fanfare (split from relicPickup!)
        subPunch(146.83, 73.4, 0.45, 0.36, 0);
        [293.66, 369.99, 440, 587.33, 880].forEach((f, i) => {
          const delay = [0, 0.08, 0.16, 0.26, 0.36][i];
          const len = [0.46, 0.48, 0.52, 0.85, 0.92][i];
          const vol = [0.16, 0.16, 0.17, 0.2, 0.14][i];
          mallet(f, 0.12, delay);
          tone("triangle", f, f * 1.002, len, vol, delay, 0.008, 0.52, master, 2800);
          tone("sawtooth", f * 0.5, f * 0.5, len * 0.85, vol * 0.32, delay + 0.01, 0.03, 0.45, master, 1100);
        });
        noise("bandpass", 2200, 4600, 2.0, 0.36, 0.12, 0.22, 0.06, pink, { reverb: 0.42 });
        break;
      case "relicPickup":
        // Distinct intimate crystalline chime + wooden mallet strike + bright shimmer (split from victory!)
        [659.25, 880, 1174.66, 1760].forEach((f, i) => {
          const delay = [0, 0.055, 0.115, 0.18][i];
          const len = [0.36, 0.4, 0.58, 0.72][i];
          const vol = [0.15, 0.16, 0.18, 0.14][i];
          mallet(f, 0.14, delay);
          tone("sine", f, f * 1.003, len, vol, delay, 0.003, 0.52);
          tone("triangle", f * 2, f * 2.004, len * 0.55, vol * 0.3, delay + 0.005, 0.004, 0.48);
        });
        noise("highpass", 4200, 6800, 1.8, 0.24, 0.14, 0.14, 0.02, white, { reverb: 0.38 });
        break;
      case "gateSealed":
        subPunch(95, 34, 0.24, 0.44);
        noise("bandpass", 920, 210, 1.6, 0.22, 0.38, 0, 0.004, pink);
        for (const delay of [0, 0.048, 0.105]) fmTone("triangle", "sine", 760 * jit(), 520, 1920, 600, 120, 0.11, 0.16, delay, { reverb: 0.28 });
        tone("triangle", 146.8, 138.6, 0.28, 0.18, 0.03, 0.004, 0.28);
        break;
      case "pogoHit": {
        const note = scale(step);
        subPunch(210, 58, 0.13, 0.48);
        noise("bandpass", 3300, 900, 1.4, 0.05, 0.46, 0, 0.001);
        partials([392 * note, 784 * note, 1178 * note], [0.34, 0.24, 0.12], [0.22, 0.12, 0.065], "triangle", 0.998, 0.004, 0.28);
        tone("sine", 240, 740, 0.12, 0.13, 0.03);
        break;
      }
      case "soarCharge":
        // Silk wound tighter: cloth rub contact + rising woody tone + airy pull
        noise("bandpass", 950, 2200, 2.0, 0.06, 0.22, 0, 0.01, pink);
        tone("triangle", 155, 620, 0.68, 0.16, 0, 0.26, 0.18, master, 2200);
        tone("sine", 310, 1240, 0.68, 0.065, 0, 0.36, 0.25);
        noise("bandpass", 520, 3900, 2.3, 0.68, 0.16, 0, 0.42, pink);
        break;
      case "clawCast":
        // Boosted +5 dB: sharp iron latch click + zipping silk-cord body + bright tail
        noise("highpass", 3800, 2100, 1.5, 0.022, 0.38, 0, 0.001);
        tone("triangle", 280, 940, 0.075, 0.2, 0, 0.003, 0.14, master, 2400);
        noise("bandpass", 1550, 5100, 2.2, 0.105, 0.48, 0.005, 0.004, pink, { reverb: 0.18 });
        break;
      case "clawLatch": {
        const note = scale(step);
        subPunch(165, 62, 0.1, 0.42);
        noise("highpass", 3600, 1800, 1.2, 0.04, 0.34, 0, 0.001);
        partials([523 * note, 1307 * note, 2093 * note], [0.3, 0.2, 0.12], [0.2, 0.13, 0.07], "triangle", 0.996, 0, 0.32);
        noise("bandpass", 700, 2500, 1.5, 0.17, 0.26, 0.02, 0.03, pink);
        break;
      }
      case "clawFling": {
        const note = scale(step);
        noise("bandpass", 2300, 520, 1.3, 0.2, 0.34, 0, 0.006, pink);
        tone("sine", 196 * note, 588 * note, 0.16, 0.2, 0, 0.004, 0.2);
        tone("triangle", 784 * note, 790 * note, 0.2, 0.08, 0.05, 0.004, 0.28);
        break;
      }
      case "pogo":
        noise("bandpass", 2600, 1100, 2.0, 0.03, 0.28, 0, 0.002);
        partials([1400, 2100, 3200], [0.16, 0.13, 0.1], [0.14, 0.1, 0.07], "sine", 0.99);
        tone("triangle", 320, 860, 0.12, 0.2, 0.01);
        tone("sine", 640, 1240, 0.11, 0.11, 0.02);
        break;
      case "guard":
        // Distinct heavy iron-wood shield block (split from clink!)
        noise("bandpass", 1500, 480, 1.8, 0.045, 0.38, 0, 0.0015, pink);
        subPunch(165, 58, 0.12, 0.38);
        partials([360, 620, 1080], [0.22, 0.16, 0.11], [0.2, 0.14, 0.08], "triangle", 0.96, 0.004, 0.2);
        noise("lowpass", 1200, 320, 1.2, 0.13, 0.26, 0.01, 0.004, pink);
        break;
      case "clink":
        // Distinct crisp high steel-on-steel ping (split from guard!)
        noise("highpass", 4400, 2400, 1.6, 0.024, 0.34, 0, 0.001);
        partials([1380, 2240, 3480], [0.24, 0.18, 0.13], [0.16, 0.12, 0.08], "sine", 0.985, 0.002, 0.28);
        noise("bandpass", 3100, 1600, 2.8, 0.09, 0.18, 0.012, 0.004, white);
        break;
      case "jump":
        // Distinct boosted (+6 dB) woody boot push-off + soft body pop + air lift (split from leap!)
        noise("bandpass", 1150, 480, 1.8, 0.028, 0.36, 0, 0.002, pink);
        tone("triangle", 195, 420, 0.105, 0.22, 0, 0.004, 0.1, master, 1600);
        noise("bandpass", 480, 1850, 1.6, 0.135, 0.34, 0.008, 0.012, pink);
        break;
      case "leap":
        // Distinct broader cloth launch + deeper spring push + long wind tail (split from jump!)
        noise("bandpass", 780, 2100, 1.5, 0.055, 0.38, 0, 0.006, pink);
        subPunch(160, 74, 0.11, 0.34);
        tone("triangle", 230, 620, 0.16, 0.22, 0.01, 0.008, 0.2, master, 2000);
        noise("bandpass", 620, 2600, 1.8, 0.19, 0.32, 0.018, 0.018, pink, { reverb: 0.2 });
        break;
      case "dash":
        // 3 layers: sharp cloth snap + low punch body + sweeping wind tail
        noise("highpass", 2800, 1100, 1.4, 0.028, 0.32, 0, 0.0015);
        subPunch(150, 52, 0.095, 0.26);
        noise("bandpass", 2100, 260, 1.5, 0.21, 0.42, 0.006, 0.005, pink);
        break;
      case "shade":
      case "shadeDash":
        noise("bandpass", 1400, 130, 2.2, 0.27, 0.44, 0, 0.004, pink);
        tone("sine", 112, 38, 0.25, 0.34, 0, 0.004, 0.18, master, 650);
        tone("triangle", 220, 74, 0.2, 0.15, 0.01, 0.006, 0.22, master, 1100);
        break;
      case "wallKick":
      case "wallJump":
        // 3 layers: boot grit contact + woody kick thump + upward air scuff
        noise("bandpass", 2600, 820, 1.6, 0.032, 0.34, 0, 0.0015);
        tone("triangle", 140, 60, 0.09, 0.32, 0, 0.002, 0, master, 1100);
        tone("sine", 340, 660, 0.09, 0.12, 0.014, 0.004, 0.12);
        noise("bandpass", 1100, 2200, 1.8, 0.095, 0.22, 0.014, 0.006, pink);
        break;
      case "fail":
      case "hurt":
        tone("sawtooth", 205, 44, 0.25, 0.22, 0, 0.003, 0, master, 1300);
        subPunch(132, 34, 0.27, 0.36);
        noise("bandpass", 920, 120, 1.2, 0.25, 0.48, 0, 0.003, pink);
        break;
      case "heal":
        [660, 990, 1320].forEach((f, i) => {
          const wait = i * 0.085;
          mallet(f, 0.12, wait);
          tone("sine", f, f * 1.006, 0.28 + i * 0.03, 0.15, wait, 0.01, 0.35);
          if (i !== 1) tone("triangle", f * 2, f * 2.004, 0.2, 0.045, wait + 0.005, 0.01, 0.32);
        });
        noise("bandpass", 1600, 3200, 2.2, 0.26, 0.09, 0.12, 0.04, pink, { reverb: 0.35 });
        break;
      case "cast":
        switch (fruit) {
          case "Rubber":
            noise("bandpass", 1200, 2400, 1.8, 0.04, 0.28, 0, 0.004, pink);
            tone("triangle", 140, 660, 0.11, 0.24, 0, 0.004, 0, master, 1800);
            tone("sine", 660, 210, 0.16, 0.22, 0.08);
            noise("highpass", 2600, 900, 1.6, 0.1, 0.26, 0.07);
            break;
          case "Flame":
            noise("lowpass", 320, 1800, 1.2, 0.14, 0.4, 0, 0.04, pink);
            noise("lowpass", 1800, 240, 1.0, 0.28, 0.42, 0.1, 0.01, pink);
            tone("sawtooth", 92, 54, 0.26, 0.16, 0, 0.006, 0, master, 700);
            break;
          case "Ice":
            [1760, 2349, 3136].forEach((f, i) => {
              mallet(f, 0.1, i * 0.035);
              tone("sine", f, f * 1.008, 0.22, 0.12, i * 0.035, 0.005, 0.3);
            });
            tone("triangle", 4186, 4210, 0.25, 0.07, 0.105, 0.006, 0.32);
            noise("highpass", 4000, 6400, 1.5, 0.24, 0.18);
            break;
          case "Lightning":
            fmTone("sawtooth", "square", 740, 190, 185, 580, 40, 0.16, 0.22, 0, { lp: 2800 });
            noise("bandpass", 4200, 1100, 2.0, 0.14, 0.36, 0, 0.002);
            subPunch(165, 52, 0.12, 0.3);
            break;
          default:
            noise("bandpass", 920, 2600, 1.5, 0.2, 0.28, 0, 0.005, pink);
            tone("triangle", 112, 560, 0.22, 0.2, 0, 0.005, 0.18, master, 1900);
            subPunch(130, 48, 0.14, 0.24);
            break;
        }
        break;
      case "break":
        // Wooden splinter contact + hollow impact + tumbling shard tail
        noise("bandpass", 2200, 820, 1.8, 0.035, 0.42, 0, 0.0015);
        subPunch(142, 38, 0.2, 0.38);
        noise("bandpass", 1350, 260, 1.3, 0.24, 0.44, 0.008, 0.004, pink);
        tone("triangle", 2140, 1460, 0.09, 0.11, 0.01, 0.002, 0.15, master, 3200);
        tone("triangle", 2960, 1880, 0.08, 0.09, 0.035, 0.002, 0.15, master, 3600);
        break;
      case "telegraph":
        if (bossId === "blugori" || bossId === "hannyabal") {
          fmTone("sawtooth", "sine", 1600, 2350, 412, 840, 300, 0.24, 0.14, 0, { attack: 0.02, reverb: 0.25, lp: 3200 });
          noise("bandpass", 3200, 5400, 5.0, 0.22, 0.2, 0, 0.015, pink);
        } else if (bossId && bossId !== "rhino") {
          noise("bandpass", 180, 920, 3.4, 0.3, 0.3, 0, 0.12, pink);
          fmTone("sawtooth", "triangle", 95, 165, 38, 60, 140, 0.28, 0.2, 0, { attack: 0.1, dest: driveBus, lp: 1500 });
        } else {
          noise("bandpass", 240, 1450, 2.2, 0.28, 0.28, 0, 0.06, pink);
          tone("triangle", 72, 138, 0.26, 0.22, 0, 0.05, 0, master, 950);
          tone("sine", 1480, 2860, 0.14, 0.14, 0.1, 0.006, 0.2);
        }
        break;
      case "slam":
        subPunch(112, 26, 0.44, 0.52, 0, driveBus);
        noise("lowpass", 720, 88, 1, 0.68, 0.46, 0, 0.003, pink, { reverb: 0.32 });
        fmTone("triangle", "sine", bossId === "garmr" ? 1560 : 620, 410, 1170, 440, 40, 0.24, 0.14, 0.02, { reverb: 0.28 });
        noise("bandpass", 2300, 1150, 2.8, 0.16, 0.18, 0.02);
        break;
      case "stagger":
        subPunch(112, 56, 0.14, 0.28);
        partials([196, 304, 468, 692, 1024], [0.9, 0.74, 0.58, 0.44, 0.32], [0.22, 0.17, 0.12, 0.085, 0.055], "sine", 0.992, 0, 0.38);
        noise("bandpass", 1800, 640, 2.4, 0.1, 0.18, 0, 0.003, pink);
        break;
      case "crystal":
        [1320, 1760, 2640].forEach((f, i) => {
          mallet(f, 0.12, i * 0.045);
          tone("sine", f, f * 1.004, 0.18 + i * 0.04, 0.13, i * 0.045, 0.003, 0.28);
        });
        partials([3520, 5280], [0.22, 0.16], [0.06, 0.04], "sine", 0.996, 0.09, 0.28);
        noise("highpass", 4600, 7000, 2.0, 0.14, 0.12, 0.02, 0.004);
        break;
      case "doubleJump":
        // Distinct airy double cloth-whoosh + hollow mid-air lift + silk tail (split from spring!)
        noise("bandpass", 900, 2400, 1.8, 0.055, 0.34, 0, 0.004, pink);
        tone("triangle", 210, 480, 0.11, 0.2, 0, 0.006, 0.16, master, 1900);
        noise("bandpass", 1400, 3200, 1.8, 0.12, 0.3, 0.032, 0.006, pink, { reverb: 0.2 });
        tone("sine", 340, 720, 0.11, 0.13, 0.032, 0.006, 0.22);
        break;
      case "spring":
        // Distinct coiled metallic/woody twang + mechanical rebound rattle + resonant tail (split from doubleJump!)
        noise("highpass", 2800, 1200, 1.8, 0.025, 0.32, 0, 0.001);
        subPunch(140, 62, 0.1, 0.28);
        fmTone("triangle", "sine", 180, 540, 42, 165, 22, 0.24, 0.26, 0.004, { reverb: 0.22, lp: 2400 });
        noise("bandpass", 1100, 2600, 2.4, 0.14, 0.22, 0.015, 0.006, pink);
        break;
      case "shutter":
        subPunch(84, 28, 0.35, 0.48);
        tone("triangle", 142, 48, 0.22, 0.24, 0, 0.003, 0, master, 950);
        partials([420, 680, 1120], [0.22, 0.18, 0.14], [0.16, 0.12, 0.09], "triangle", 0.96, 0.012, 0.24);
        noise("bandpass", 1200, 220, 1.4, 0.32, 0.42, 0, 0.003, pink);
        noise("highpass", 2400, 900, 1.8, 0.11, 0.18, 0.02, 0.002);
        break;
      case "clear":
      case "checkpoint":
        // Upgraded from identical bare sines: soft mallet contacts + warm wooden bell tones + airy shimmer tail
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          const wait = i * 0.06;
          mallet(f, 0.13, wait);
          tone("sine", f, f * 1.003, 0.42 + i * 0.04, 0.14, wait, 0.008, 0.36);
        });
        tone("triangle", 1567.98, 1571, 0.38, 0.045, 0.18, 0.012, 0.4);
        tone("triangle", 2093, 2098, 0.34, 0.035, 0.22, 0.012, 0.4);
        noise("bandpass", 2400, 4200, 2.2, 0.32, 0.1, 0.14, 0.05, pink, { reverb: 0.4 });
        break;
      case "roar": {
        // Beast-throated Sphinx / boss roar with wide organic pitch & formant variation
        const basePitch =
          (bossId === "garmr" ? 1.65 : bossId === "magellan" ? 0.77 : bossId === "manticore" ? 1.36 : 1) * jit(0.06);
        noise("bandpass", 420 * basePitch, 1450 * basePitch, 2.8, 0.14, 0.34, 0, 0.02, pink);
        detunedStack(
          [86 * basePitch, 89 * basePitch, 132 * basePitch],
          [-9, 12, 3],
          0.52,
          0.92,
          0.34,
          0,
          [340, 920, 155],
          { attack: 0.04, dest: driveBus, reverb: 0.45 },
        );
        noise("bandpass", 280 * basePitch, 1380 * basePitch, 2.8, 1.0, 0.4, 0.02, 0.06, pink, { reverb: 0.32 });
        fmTone("triangle", "sine", 320 * basePitch, 880 * basePitch, 41 * jit(0.1), 200, 30, 0.54, 0.15, 0.04, { attack: 0.04, lp: 2200 });
        break;
      }
    }
  };
}
