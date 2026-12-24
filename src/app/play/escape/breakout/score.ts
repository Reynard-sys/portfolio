import type { Biome, Kind } from "./world";

// The score is written as it plays: a slow pad, sparse bells and one bed of
// room tone per hell. Danger adds a pulse on top and never cuts the tune short.
export type Mood = {
  biome: Biome;
  danger: 0 | 1 | 2;
  playing: boolean;
  /** The keeper being fought. With danger 2 it brings its theme in. */
  boss?: Kind;
  phase?: number;
  /** The keeper is down on a knee: the band thins out and goes dull. */
  stagger?: boolean;
  /** Near silence, for a keeper's death. */
  hush?: boolean;
  /** Last heart: everything sounds far away. */
  low?: boolean;
};

/**
 * One theme per family of keeper, on a sixteenth grid, two bars long.
 * `riff` and `motif` are [step, semitones over the root, length in steps].
 */
type Battle = {
  bpm: number;
  root: number;
  /** One chord per two bars. */
  chords: readonly (readonly number[])[];
  riff: readonly (readonly [number, number, number])[];
  motif: readonly (readonly [number, number, number])[];
  lead: OscillatorType;
  kick: readonly number[];
  snare: readonly number[];
};

const battles: Record<"beast" | "warden" | "venom" | "demon", Battle> = {
  // Heavy and lopsided: hooves, and a horn call that lands off the beat
  beast: {
    bpm: 126, root: 73.42, lead: "sawtooth",
    chords: [[0, 7, 12], [1, 8, 13], [0, 7, 15], [-2, 5, 10]],
    riff: [[0, 0, 2], [3, 0, 1], [6, 0, 2], [8, 1, 2], [11, 0, 1], [14, -2, 2], [16, 0, 2], [19, 0, 1], [22, 0, 2], [24, 3, 2], [27, 1, 1], [30, -2, 2]],
    motif: [[0, 12, 6], [6, 13, 2], [8, 19, 8], [16, 17, 3], [19, 13, 3], [22, 12, 10]],
    kick: [0, 6, 8, 16, 22, 24, 27], snare: [4, 12, 20, 28],
  },
  // A prison march with a proud, stepping tune
  warden: {
    bpm: 140, root: 82.41, lead: "square",
    chords: [[0, 7, 12], [-4, 3, 8], [-2, 5, 10], [-5, 2, 7]],
    riff: [[0, 0, 2], [2, 0, 2], [4, 7, 2], [6, 0, 2], [8, 10, 2], [10, 7, 2], [12, 5, 2], [14, 3, 2], [16, 0, 2], [18, 0, 2], [20, 7, 2], [22, 0, 2], [24, 12, 2], [26, 10, 2], [28, 7, 2], [30, 5, 2]],
    motif: [[0, 19, 3], [3, 19, 1], [4, 24, 4], [8, 22, 3], [11, 21, 1], [12, 19, 4], [16, 17, 3], [19, 19, 1], [20, 21, 4], [24, 19, 8]],
    kick: [0, 8, 16, 24], snare: [4, 7, 12, 14, 15, 20, 23, 28, 30, 31],
  },
  // Slow poison: semitones that keep sliding downward
  venom: {
    bpm: 108, root: 61.74, lead: "triangle",
    chords: [[0, 6, 12], [-1, 5, 11], [-2, 4, 10], [1, 7, 13]],
    riff: [[0, 0, 3], [3, 12, 1], [6, 6, 2], [10, 1, 2], [12, 0, 4], [16, -1, 3], [19, 11, 1], [22, 5, 2], [26, 1, 2], [28, -2, 4]],
    motif: [[0, 25, 4], [4, 24, 4], [8, 23, 2], [10, 18, 6], [18, 22, 4], [22, 21, 4], [26, 20, 2], [28, 19, 4]],
    kick: [0, 10, 16, 19, 26], snare: [8, 24],
  },
  // The same poison, awake: faster, harmonic minor, never resting
  demon: {
    bpm: 152, root: 65.41, lead: "sawtooth",
    chords: [[0, 7, 15], [-4, 8, 12], [1, 8, 13], [-1, 7, 11]],
    riff: [[0, 0, 2], [2, 12, 1], [3, 0, 1], [4, 1, 2], [6, 0, 2], [8, 0, 2], [10, 8, 2], [12, 7, 2], [14, 11, 2], [16, 0, 2], [18, 12, 1], [19, 0, 1], [20, 3, 2], [22, 0, 2], [24, 8, 2], [26, 7, 2], [28, 6, 2], [30, -1, 2]],
    motif: [[0, 24, 6], [6, 23, 2], [8, 27, 4], [12, 26, 4], [16, 24, 3], [19, 25, 3], [22, 23, 2], [24, 24, 4], [28, 31, 4]],
    kick: [0, 3, 8, 11, 16, 19, 24, 27, 30], snare: [4, 12, 20, 28],
  },
};

const familyOf = (kind: Kind) =>
  kind === "demon" ? "demon" : kind === "venom" ? "venom" : kind === "hanny" ? "warden" : "beast";

type Theme = {
  /** Root of the pad, in Hz. */
  root: number;
  /** Scale steps the bells may pick, in semitones. */
  scale: readonly number[];
  /** One chord per bar, as scale-free semitones over the root. */
  chords: readonly (readonly number[])[];
  /** Room tone: filter frequency, resonance and level of the noise bed. */
  air: readonly [number, number, number];
  bell: OscillatorType;
};

const minor = [0, 2, 3, 7, 8, 12, 15] as const;
const phrygian = [0, 1, 5, 7, 8, 12, 13] as const;
const dorian = [0, 2, 3, 7, 9, 12, 14] as const;
const major = [0, 2, 4, 7, 9, 12, 16] as const;
const slow = [[0, 7, 15], [-4, 8, 12], [-2, 5, 14], [-5, 7, 10]] as const;
const heavy = [[0, 7, 12], [1, 8, 13], [0, 7, 15], [-2, 5, 13]] as const;
const warm = [[0, 7, 16], [5, 9, 12], [-3, 7, 12], [7, 11, 14]] as const;

const themes: Record<Biome, Theme> = {
  dock: { root: 146.83, scale: major, chords: warm, air: [420, 0.4, 0.05], bell: "sine" },
  crimson: { root: 110, scale: minor, chords: slow, air: [190, 0.7, 0.05], bell: "triangle" },
  beast: { root: 123.47, scale: dorian, chords: slow, air: [560, 0.5, 0.03], bell: "sine" },
  starvation: { root: 98, scale: phrygian, chords: heavy, air: [780, 1.6, 0.028], bell: "triangle" },
  blazing: { root: 92.5, scale: phrygian, chords: heavy, air: [130, 0.8, 0.1], bell: "triangle" },
  mirror: { root: 116.54, scale: minor, chords: slow, air: [2400, 3, 0.008], bell: "sine" },
  freezing: { root: 130.81, scale: minor, chords: slow, air: [1150, 2.2, 0.032], bell: "sine" },
  newkama: { root: 155.56, scale: major, chords: warm, air: [500, 0.5, 0.018], bell: "sine" },
  eternal: { root: 82.41, scale: phrygian, chords: heavy, air: [150, 1.1, 0.075], bell: "sine" },
  alert: { root: 98, scale: minor, chords: heavy, air: [240, 0.9, 0.05], bell: "triangle" },
  gates: { root: 146.83, scale: minor, chords: slow, air: [900, 0.4, 0.05], bell: "triangle" },
};

const semi = (hz: number, steps: number) => hz * 2 ** (steps / 12);

export function ambience(ctx: AudioContext) {
  const master = ctx.createGain();
  master.gain.value = 0;
  const soft = ctx.createDynamicsCompressor();
  soft.threshold.value = -20;
  soft.ratio.value = 3;
  // Everything passes one filter, so a stagger or a last heart can pull the band away
  const veil = ctx.createBiquadFilter();
  veil.type = "lowpass";
  veil.frequency.value = 18000;
  master.connect(veil).connect(soft).connect(ctx.destination);

  // Two crossed echoes stand in for a stone hall
  const send = ctx.createGain();
  const hall = ctx.createGain();
  hall.gain.value = 0.5;
  const left = ctx.createDelay(1);
  const right = ctx.createDelay(1);
  left.delayTime.value = 0.31;
  right.delayTime.value = 0.47;
  const damp = ctx.createBiquadFilter();
  damp.type = "lowpass";
  damp.frequency.value = 1500;
  const back = ctx.createGain();
  back.gain.value = 0.46;
  send.connect(left).connect(right).connect(damp).connect(back).connect(left);
  left.connect(hall);
  damp.connect(hall);
  hall.connect(master);

  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let drift = 0;
  for (let i = 0; i < data.length; i++) {
    drift = 0.97 * drift + (Math.random() * 2 - 1) * 0.12;
    data[i] = drift;
  }
  // Fold the end over the start so the loop has no seam
  const seam = ctx.sampleRate / 4;
  for (let i = 0; i < seam; i++) {
    const u = i / seam;
    data[data.length - seam + i] = data[data.length - seam + i] * (1 - u) + data[i] * u;
  }
  const bed = ctx.createBufferSource();
  bed.buffer = buffer;
  bed.loop = true;
  bed.loopStart = 0.25;
  const air = ctx.createBiquadFilter();
  air.type = "bandpass";
  const wind = ctx.createGain();
  wind.gain.value = 0;
  bed.connect(air).connect(wind).connect(master);
  bed.start();

  function note(type: OscillatorType, hz: number, at: number, len: number, vol: number, attack: number, cutoff: number, wet: number, detune = 0) {
    const voice = ctx.createOscillator();
    voice.type = type;
    voice.frequency.value = hz;
    voice.detune.value = detune;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(vol, at + attack);
    gain.gain.setTargetAtTime(0, at + attack, Math.max(0.05, (len - attack) / 3.4));
    voice.connect(filter).connect(gain);
    gain.connect(master);
    const tap = ctx.createGain();
    tap.gain.value = wet;
    gain.connect(tap).connect(send);
    voice.start(at);
    voice.stop(at + len + 0.6);
    voice.onended = () => {
      for (const n of [voice, filter, gain, tap]) n.disconnect();
    };
  }
  function thump(at: number, vol: number, from = 92) {
    const voice = ctx.createOscillator();
    voice.frequency.setValueAtTime(from, at);
    voice.frequency.exponentialRampToValueAtTime(from * 0.41, at + 0.13);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
    voice.connect(gain).connect(master);
    voice.start(at);
    voice.stop(at + 0.32);
  }
  // The room buffer is brown noise; snares and cymbals need white
  const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const bright = hiss.getChannelData(0);
  for (let i = 0; i < bright.length; i++) bright[i] = Math.random() * 2 - 1;

  function tick(at: number, vol: number, hz = 3800, len = 0.05) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const high = ctx.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = hz;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
    src.connect(high).connect(gain).connect(master);
    src.start(at, Math.random() * 2, len + 0.02);
  }
  function snap(at: number, vol: number, hz: number, len: number, type: BiquadFilterType = "bandpass") {
    const src = ctx.createBufferSource();
    src.buffer = hiss;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
    src.connect(filter).connect(gain).connect(master);
    src.start(at, Math.random() * 0.4, Math.min(0.6, len + 0.02));
  }

  /** One sixteenth of a keeper's theme. Each phase adds players and never swaps the tune. */
  function battle(b: Battle, at: number, n: number, sixteenth: number, phase: number, thin: boolean) {
    const s = n % 32;
    const chord = b.chords[Math.floor(n / 32) % b.chords.length];
    if (s === 0) {
      const len = sixteenth * 33;
      for (const c of chord) note("triangle", semi(b.root * 2, c), at, len, thin ? 0.03 : 0.022, 0.25, 900, 0.4, 7);
      // Choir: detuned saws through a narrow mouth, doubled an octave up at the last phase
      if (phase > 1 && !thin)
        for (const c of chord)
          for (const d of [-11, 9]) {
            note("sawtooth", semi(b.root * 4, c), at, len, 0.011, len * 0.35, 1150, 0.7, d);
            if (phase > 2) note("sawtooth", semi(b.root * 8, c), at, len, 0.006, len * 0.45, 2100, 0.8, -d);
          }
      note("sine", semi(b.root / 2, chord[0]), at, len, 0.07, 0.05, 250, 0);
    }
    if (thin) {
      if (s % 16 === 0) thump(at, 0.22);
      return;
    }
    for (const [step, pitch, len] of b.riff)
      if (step === s) {
        note("sawtooth", semi(b.root, pitch + chord[0]), at, sixteenth * len, 0.085, 0.006, 620 + phase * 160, 0.08);
        note("square", semi(b.root / 2, pitch + chord[0]), at, sixteenth * len, 0.035, 0.006, 300, 0);
      }
    // The tune states itself, then leaves two bars for the fight
    if (Math.floor(n / 32) % 2 === 0 || phase > 2)
      for (const [step, pitch, len] of b.motif)
        if (step === s) {
          note(b.lead, semi(b.root * 2, pitch - 12), at, sixteenth * len * 1.15, 0.05, 0.015, 2400, 0.45, -5);
          note(b.lead, semi(b.root * 2, pitch - 12), at, sixteenth * len * 1.15, 0.035, 0.02, 1900, 0.45, 8);
          if (phase > 1) note("triangle", semi(b.root * 4, pitch - 12), at, sixteenth * len, 0.03, 0.01, 4200, 0.6);
        }
    if (b.kick.includes(s)) thump(at, 0.34);
    if (b.snare.includes(s)) {
      snap(at, 0.11, 1900, 0.11);
      note("triangle", 190, at, 0.08, 0.06, 0.003, 800, 0);
    }
    if (s % 2 === 0 || phase > 2) snap(at, s % 4 === 2 ? 0.05 : 0.028, 8000, 0.035, "highpass");
    if (phase > 1 && [10, 11, 14, 26, 29, 30, 31].includes(s)) thump(at, 0.2, s > 28 ? 130 : 180);
  }

  // Step counter in eighth notes. It keeps running so moods change on the grid.
  let step = 0;
  let next = 0;
  let level = -1;
  let place: Biome | null = null;
  // The theme in the air, and how far into it we are. Changes wait for a beat.
  let anthem: keyof typeof battles | null = null;
  let count = 0;
  let stage = 1;
  let shade = "";

  return ({ biome, danger, playing, boss, phase = 1, stagger = false, hush = false, low = false }: Mood) => {
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;
    const want = !playing ? 0 : hush ? 0.015 : stagger ? 0.42 : low ? 0.48 : 0.62;
    if (want !== level) {
      // Falls fast and returns slowly, so the quiet is felt
      const fall = want < level;
      level = want;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(want, now, !playing ? 0.12 : fall ? 0.09 : 0.6);
    }
    const tone = stagger ? "520" : low ? "950" : "18000";
    if (tone !== shade) {
      shade = tone;
      veil.frequency.setTargetAtTime(Number(tone), now, stagger ? 0.04 : 0.25);
    }
    if (!playing) {
      next = 0;
      return;
    }
    const theme = themes[biome];
    if (biome !== place) {
      place = biome;
      air.frequency.setTargetAtTime(theme.air[0], now, 0.9);
      air.Q.setTargetAtTime(theme.air[1], now, 0.9);
      wind.gain.setTargetAtTime(theme.air[2] * 4, now, 0.9);
    }
    // A stall must not dump a pile of late notes at once
    if (next < now) next = now + 0.06;
    const wanted = boss && danger === 2 ? familyOf(boss) : null;
    while (next < now + 0.28) {
      if (anthem ? count % 4 === 0 : step % 2 === 0) {
        if (wanted !== anthem) {
          anthem = wanted;
          count = 0;
          step = 0;
          stage = phase;
          if (wanted) {
            thump(next, 0.45, 120);
            snap(next, 0.09, 5000, 0.7, "highpass");
          }
        } else if (anthem && phase !== stage) {
          // A new phase starts the tune over with a crash under it
          stage = phase;
          count = 0;
          thump(next, 0.45, 120);
          snap(next, 0.12, 4200, 0.9, "highpass");
        }
      }
      if (anthem) {
        const b = battles[anthem];
        const sixteenth = 15 / b.bpm;
        if (!hush) battle(b, next, count, sixteenth, stage, stagger);
        next += sixteenth;
        count++;
        continue;
      }
      const eighth = danger === 2 ? 0.2 : danger === 1 ? 0.25 : 0.42;
      const chord = theme.chords[Math.floor(step / 16) % theme.chords.length];
      if (step % 16 === 0) {
        const len = eighth * 17;
        for (const [i, s] of chord.entries()) {
          note("sawtooth", semi(theme.root, s), next + i * 0.05, len, 0.026, len * 0.3, danger ? 620 : 430, 0.5, -6);
          note("triangle", semi(theme.root, s), next + i * 0.05, len, 0.04, len * 0.34, 900, 0.5, 6);
        }
        note("sine", semi(theme.root / 2, chord[0]), next, len, 0.09, 0.5, 300, 0);
      }
      // Bells: a falling answer near the end of the bar, a stray note before it
      const chance = [0.3, 0, 0.08, 0.12, 0, 0.14, 0.22, 0][step % 8] * (danger ? 0.5 : 1);
      if (Math.random() < chance) {
        const s = theme.scale[Math.floor(Math.random() * theme.scale.length)];
        const hz = semi(theme.root * 4, s);
        note(theme.bell, hz, next, 1.6, 0.032, 0.006, 3200, 0.9);
        note("sine", hz * 2.01, next, 0.7, 0.009, 0.004, 6000, 0.8);
      }
      if (danger) {
        if (step % 4 === 0) thump(next, 0.26);
        if (danger === 2 && step % 8 === 6) thump(next, 0.19);
        if (step % 2) tick(next, danger === 2 ? 0.32 : 0.2);
        const line = [0, 0, 12, 0, 7, 0, 3, 0];
        note("sawtooth", semi(theme.root / 2, chord[0] + line[step % 8]), next, eighth * 0.95, danger === 2 ? 0.07 : 0.05, 0.008, danger === 2 ? 760 : 480, 0.12);
      }
      next += eighth;
      step++;
    }
  };
}
