import type { Biome } from "./world";

// The score is written as it plays: a slow pad, sparse bells and one bed of
// room tone per hell. Danger adds a pulse on top and never cuts the tune short.
export type Mood = { biome: Biome; danger: 0 | 1 | 2; playing: boolean };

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
  master.connect(soft).connect(ctx.destination);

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
  }
  function thump(at: number, vol: number) {
    const voice = ctx.createOscillator();
    voice.frequency.setValueAtTime(92, at);
    voice.frequency.exponentialRampToValueAtTime(38, at + 0.13);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
    voice.connect(gain).connect(master);
    voice.start(at);
    voice.stop(at + 0.32);
  }
  function tick(at: number, vol: number) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const high = ctx.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = 3800;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    src.connect(high).connect(gain).connect(master);
    src.start(at, Math.random() * 3, 0.07);
  }

  // Step counter in eighth notes. It keeps running so moods change on the grid.
  let step = 0;
  let next = 0;
  let level = -1;
  let place: Biome | null = null;

  return ({ biome, danger, playing }: Mood) => {
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;
    const want = playing ? 0.62 : 0;
    if (want !== level) {
      level = want;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(want, now, playing ? 0.7 : 0.12);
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
    while (next < now + 0.28) {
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
