import type { Surface } from "./footing";
import type { Biome, Kind } from "./world";

// The score is written as it plays: warm woody pads, sparse bells, calibrated room tone
// per hell, stereo hall depth, layered chase tension, and decoupled close footsteps.
export type EscapeKind = "sphinx" | "venom" | "abyss";

export type Mood = {
  biome: Biome;
  danger: 0 | 1 | 2;
  playing: boolean;
  /** The keeper being fought. With danger 2 it brings its theme in. */
  boss?: Kind;
  phase?: number;
  /** Active escape chase and continuous tension parameters (0..1). */
  escape?: EscapeKind;
  progress?: number;
  threatProx?: number;
  /** Brief second-wind dip/swell halfway up the Abyss. */
  respite?: boolean;
  /** The keeper is down on a knee: the band thins out and goes dull. */
  stagger?: boolean;
  /** Near silence, for a keeper's death. */
  hush?: boolean;
  /** Last heart: everything sounds far away. */
  low?: boolean;
  /** Dialogue active: gentle music ducking. */
  talk?: boolean;
  /** Brief hit/death slowmo: soft lowpass veil. */
  slowmo?: boolean;
  /** Audit helper: play room tone bed only without music notes. */
  roomOnly?: boolean;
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

const battles: Record<"beast" | "warden" | "venom" | "demon" | "teach", Battle> = {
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
    bpm: 140, root: 82.41, lead: "triangle",
    chords: [[0, 7, 12], [-4, 3, 8], [-2, 5, 10], [-5, 2, 7]],
    riff: [[0, 0, 2], [2, 0, 2], [4, 7, 2], [6, 0, 2], [8, 10, 2], [10, 7, 2], [12, 5, 2], [14, 3, 2], [16, 0, 2], [18, 0, 2], [20, 7, 2], [22, 0, 2], [24, 12, 2], [26, 10, 2], [28, 7, 2], [30, 5, 2]],
    motif: [[0, 19, 3], [3, 19, 1], [4, 24, 4], [8, 22, 3], [11, 21, 1], [12, 19, 4], [16, 17, 3], [19, 19, 1], [20, 21, 4], [24, 19, 8]],
    kick: [0, 8, 16, 24], snare: [4, 7, 12, 14, 15, 20, 23, 28, 30, 31],
  },
  // Blackbeard: C#2 Locrian/blues tritone swagger, heavy half-time weight
  teach: {
    bpm: 134, root: 69.3, lead: "sawtooth",
    chords: [[0, 6, 12], [-2, 5, 10], [1, 6, 13], [-1, 6, 11]],
    riff: [[0, 0, 3], [3, 6, 1], [4, 5, 2], [8, 0, 2], [10, 3, 2], [12, 6, 2], [14, 5, 2], [16, 0, 3], [19, 6, 1], [20, 7, 2], [24, 10, 2], [26, 6, 2], [28, 3, 2], [30, 1, 2]],
    motif: [[0, 12, 4], [4, 18, 4], [8, 17, 2], [10, 15, 6], [16, 12, 3], [19, 13, 3], [22, 18, 4], [26, 15, 6]],
    kick: [0, 3, 10, 16, 19, 26, 28], snare: [8, 24],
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

type EscapeTrack = {
  root: number;
  chords: readonly (readonly number[])[];
  ostinato: readonly number[];
  motif: readonly (readonly [number, number, number])[];
  kick: readonly number[];
  snare: readonly number[];
};

const escapes: Record<EscapeKind, EscapeTrack> = {
  // Sphinx bridge: D2 Dorian galloping chase
  sphinx: {
    root: 73.42,
    chords: [[0, 7, 12], [-2, 5, 10], [3, 10, 15], [2, 9, 14]],
    ostinato: [0, 7, 12, 7, 3, 7, 10, 7, 0, 7, 12, 14, 12, 10, 7, 5],
    motif: [[0, 19, 3], [3, 21, 1], [4, 24, 4], [8, 22, 2], [10, 19, 4], [16, 17, 3], [19, 19, 1], [20, 21, 4], [24, 24, 4], [28, 26, 4]],
    kick: [0, 6, 8, 14, 16, 22, 24, 28],
    snare: [4, 12, 20, 28],
  },
  // Venom shaft: E2 Phrygian urgent climbing ascent
  venom: {
    root: 82.41,
    chords: [[0, 7, 12], [1, 8, 13], [5, 12, 17], [3, 10, 15]],
    ostinato: [0, 1, 7, 12, 0, 5, 7, 13, 0, 7, 8, 12, 13, 12, 8, 7],
    motif: [[0, 12, 3], [3, 13, 1], [4, 19, 4], [8, 20, 3], [11, 19, 1], [12, 17, 4], [16, 19, 4], [20, 24, 4], [24, 25, 4], [28, 24, 4]],
    kick: [0, 4, 10, 16, 20, 26, 30],
    snare: [4, 12, 20, 28],
  },
  // Escape the Abyss: C#2 Harmonic Minor locked across throat -> bulkhead
  abyss: {
    root: 69.3,
    chords: [[0, 7, 15], [-4, 8, 12], [1, 8, 13], [-1, 7, 11]],
    ostinato: [0, 7, 12, 15, 0, 7, 12, 14, 0, 8, 12, 15, 19, 15, 12, 7],
    motif: [[0, 19, 4], [4, 20, 2], [6, 24, 4], [10, 23, 2], [12, 24, 4], [16, 27, 4], [20, 26, 2], [22, 24, 2], [24, 23, 4], [28, 24, 4]],
    kick: [0, 3, 8, 11, 16, 19, 24, 27, 30],
    snare: [4, 12, 20, 28],
  },
};

const familyOf = (kind: Kind): keyof typeof battles =>
  kind === "demon"
    ? "demon"
    : kind === "venom"
      ? "venom"
      : kind === "hanny"
        ? "warden"
        : kind === "teach"
          ? "teach"
          : "beast";

type Theme = {
  /** Root of the pad, in Hz. */
  root: number;
  /** Scale steps the bells may pick, in semitones. */
  scale: readonly number[];
  /** One chord per bar, as scale-free semitones over the root. */
  chords: readonly (readonly number[])[];
  /** Room tone: [freq, Q, calibrated gain, pink?]. Calibrated to -38..-35 dBFS RMS. */
  air: readonly [number, number, number, boolean];
  bell: OscillatorType;
  /** Open sky biomes skip hall slap on footsteps. */
  openSky?: boolean;
};

const minor = [0, 2, 3, 7, 8, 12, 15] as const;
const phrygian = [0, 1, 5, 7, 8, 12, 13] as const;
const dorian = [0, 2, 3, 7, 9, 12, 14] as const;
const major = [0, 2, 4, 7, 9, 12, 16] as const;
const slow = [[0, 7, 15], [-4, 8, 12], [-2, 5, 14], [-5, 7, 10]] as const;
const heavy = [[0, 7, 12], [1, 8, 13], [0, 7, 15], [-2, 5, 13]] as const;
const warm = [[0, 7, 16], [5, 9, 12], [-3, 7, 12], [7, 11, 14]] as const;

const themes: Record<Biome, Theme> = {
  dock: { root: 146.83, scale: major, chords: warm, air: [420, 0.7, 0.105, false], bell: "sine", openSky: true },
  crimson: { root: 110, scale: minor, chords: slow, air: [210, 0.8, 0.098, false], bell: "triangle" },
  beast: { root: 123.47, scale: dorian, chords: slow, air: [520, 0.8, 0.106, true], bell: "sine" },
  starvation: { root: 98, scale: phrygian, chords: heavy, air: [760, 1.3, 0.125, true], bell: "triangle" },
  blazing: { root: 92.5, scale: phrygian, chords: heavy, air: [145, 0.85, 0.1, false], bell: "triangle" },
  mirror: { root: 116.54, scale: minor, chords: slow, air: [1950, 1.6, 0.125, true], bell: "sine" },
  freezing: { root: 130.81, scale: minor, chords: slow, air: [1150, 1.5, 0.128, true], bell: "sine" },
  newkama: { root: 155.56, scale: major, chords: warm, air: [500, 0.8, 0.108, true], bell: "sine" },
  eternal: { root: 82.41, scale: phrygian, chords: heavy, air: [165, 1.0, 0.105, false], bell: "sine" },
  alert: { root: 98, scale: minor, chords: heavy, air: [250, 0.9, 0.102, false], bell: "triangle" },
  gates: { root: 146.83, scale: minor, chords: slow, air: [860, 0.85, 0.108, true], bell: "triangle", openSky: true },
};

const semi = (hz: number, steps: number) => hz * 2 ** (steps / 12);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function makeSoftCeiling(ctx: AudioContext, limit = 0.86) {
  const ws = ctx.createWaveShaper();
  const curve = new Float32Array(1025);
  const knee = 0.6;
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

export function ambience(ctx: AudioContext, musicOut: AudioNode = ctx.destination, sfxOut: AudioNode = musicOut) {
  // Music bus: master -> combat mid-dip EQ -> duck -> veil -> compressor -> soft ceiling -> musicOut
  const master = ctx.createGain();
  master.gain.value = 0;
  const combatEq = ctx.createBiquadFilter();
  combatEq.type = "peaking";
  combatEq.frequency.value = 900;
  combatEq.Q.value = 0.8;
  combatEq.gain.value = 0;
  const duckGain = ctx.createGain();
  duckGain.gain.value = 1;
  const veil = ctx.createBiquadFilter();
  veil.type = "lowpass";
  veil.frequency.value = 18000;
  const soft = ctx.createDynamicsCompressor();
  soft.threshold.value = -18;
  soft.knee.value = 8;
  soft.ratio.value = 3.5;
  soft.attack.value = 0.004;
  soft.release.value = 0.16;
  const ceiling = makeSoftCeiling(ctx, 0.86);
  master.connect(combatEq).connect(duckGain).connect(veil).connect(soft).connect(ceiling).connect(musicOut);

  // Dedicated Foley bus for footsteps/landings: bypasses music master, veil, hush & ducking!
  const foleyBus = ctx.createGain();
  foleyBus.gain.value = 0.92;
  const foleyCeiling = makeSoftCeiling(ctx, 0.86);
  foleyBus.connect(foleyCeiling).connect(sfxOut);

  // Short close early-reflection slap for footsteps (scaled per biome; 0 on openSky)
  const earlySend = ctx.createGain();
  earlySend.gain.value = 0.09;
  const earlyL = ctx.createDelay(0.15);
  earlyL.delayTime.value = 0.023;
  const earlyR = ctx.createDelay(0.15);
  earlyR.delayTime.value = 0.039;
  const earlyDamp = ctx.createBiquadFilter();
  earlyDamp.type = "lowpass";
  earlyDamp.frequency.value = 1950;
  const earlyMerge = ctx.createChannelMerger(2);
  const earlyLevel = ctx.createGain();
  earlyLevel.gain.value = 0.85;
  earlySend.connect(earlyDamp);
  earlyDamp.connect(earlyL);
  earlyDamp.connect(earlyR);
  earlyL.connect(earlyMerge, 0, 0);
  earlyR.connect(earlyMerge, 0, 1);
  earlyMerge.connect(earlyLevel).connect(foleyBus);

  // True stereo stone-hall reverb for score (left -> ch0, right -> ch1, with mono-safe cross-blend)
  const send = ctx.createGain();
  const hall = ctx.createGain();
  hall.gain.value = 0.44;
  const left = ctx.createDelay(1);
  const right = ctx.createDelay(1);
  left.delayTime.value = 0.29;
  right.delayTime.value = 0.43;
  const damp = ctx.createBiquadFilter();
  damp.type = "lowpass";
  damp.frequency.value = 1550;
  const back = ctx.createGain();
  back.gain.value = 0.42;
  send.connect(left).connect(right).connect(damp).connect(back).connect(left);
  const hallMerge = ctx.createChannelMerger(2);
  const crossL = ctx.createGain();
  const crossR = ctx.createGain();
  crossL.gain.value = 0.22;
  crossR.gain.value = 0.22;
  left.connect(hallMerge, 0, 0);
  damp.connect(hallMerge, 0, 1);
  left.connect(crossL).connect(hallMerge, 0, 1);
  damp.connect(crossR).connect(hallMerge, 0, 0);
  hallMerge.connect(hall).connect(master);

  // Seamless brown noise buffer (subterranean rumbles) and pink noise buffer (wind/ice/mirror/moss)
  const len4s = ctx.sampleRate * 4;
  const brownBuf = ctx.createBuffer(1, len4s, ctx.sampleRate);
  const pinkBuf = ctx.createBuffer(1, len4s, ctx.sampleRate);
  const bd = brownBuf.getChannelData(0);
  const pd = pinkBuf.getChannelData(0);
  let drift = 0;
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0;
  for (let i = 0; i < len4s; i++) {
    const w = Math.random() * 2 - 1;
    drift = 0.97 * drift + w * 0.12;
    bd[i] = drift;
    b0 = 0.99765 * b0 + w * 0.099046;
    b1 = 0.963 * b1 + w * 0.2965164;
    b2 = 0.57 * b2 + w * 1.0526913;
    b3 = 0.18 * b3 + w * 0.1848;
    pd[i] = (b0 + b1 + b2 + b3) * 0.22;
  }
  const seam = Math.floor(ctx.sampleRate / 4);
  for (let i = 0; i < seam; i++) {
    const u = i / seam;
    bd[len4s - seam + i] = bd[len4s - seam + i] * (1 - u) + bd[i] * u;
    pd[len4s - seam + i] = pd[len4s - seam + i] * (1 - u) + pd[i] * u;
  }

  // Dual room-tone sources cross-faded cleanly by biome noise colour, with gentle breathing LFO
  const brownBed = ctx.createBufferSource();
  brownBed.buffer = brownBuf;
  brownBed.loop = true;
  brownBed.loopStart = 0.25;
  const pinkBed = ctx.createBufferSource();
  pinkBed.buffer = pinkBuf;
  pinkBed.loop = true;
  pinkBed.loopStart = 0.25;
  const brownMix = ctx.createGain();
  brownMix.gain.value = 1;
  const pinkMix = ctx.createGain();
  pinkMix.gain.value = 0;
  const air = ctx.createBiquadFilter();
  air.type = "bandpass";
  air.frequency.value = 420;
  air.Q.value = 0.7;
  // Gentle 4.2 kHz LPF prevents high-end hiss on wind/mirror beds
  const airLp = ctx.createBiquadFilter();
  airLp.type = "lowpass";
  airLp.frequency.value = 4200;
  const wind = ctx.createGain();
  wind.gain.value = 0;
  // Subtle 0.11 Hz breathing LFO on air frequency
  const airLfo = ctx.createOscillator();
  airLfo.frequency.value = 0.11;
  const airLfoDepth = ctx.createGain();
  airLfoDepth.gain.value = 45;
  airLfo.connect(airLfoDepth).connect(air.frequency);
  brownBed.connect(brownMix).connect(air);
  pinkBed.connect(pinkMix).connect(air);
  air.connect(airLp).connect(wind).connect(master);
  brownBed.start();
  pinkBed.start();
  airLfo.start();

  // White noise buffer for snares, shakers, and crisp footstep transients
  const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const bright = hiss.getChannelData(0);
  for (let i = 0; i < bright.length; i++) bright[i] = Math.random() * 2 - 1;

  function note(
    type: OscillatorType,
    hz: number,
    at: number,
    len: number,
    vol: number,
    attack: number,
    cutoff: number,
    wet: number,
    detune = 0,
    pan = 0,
  ) {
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
    const made: AudioNode[] = [voice, filter, gain];
    let dryOut: AudioNode = gain;
    if (pan !== 0 && typeof ctx.createStereoPanner === "function") {
      const sp = ctx.createStereoPanner();
      sp.pan.value = clamp(pan, -0.8, 0.8);
      gain.connect(sp);
      dryOut = sp;
      made.push(sp);
    }
    dryOut.connect(master);
    if (wet > 0) {
      const tap = ctx.createGain();
      tap.gain.value = wet;
      gain.connect(tap).connect(send);
      made.push(tap);
    }
    voice.start(at);
    voice.stop(at + len + 0.6);
    voice.onended = () => {
      for (const n of made) n.disconnect();
    };
  }

  function thump(at: number, vol: number, from = 92) {
    const voice = ctx.createOscillator();
    voice.frequency.setValueAtTime(from, at);
    voice.frequency.exponentialRampToValueAtTime(from * 0.41, at + 0.13);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
    voice.connect(gain).connect(master);
    voice.start(at);
    voice.stop(at + 0.3);
    voice.onended = () => {
      voice.disconnect();
      gain.disconnect();
    };
  }

  function tick(at: number, vol: number, hz = 3800, len = 0.05) {
    const src = ctx.createBufferSource();
    src.buffer = pinkBuf;
    const high = ctx.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = hz;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
    src.connect(high).connect(gain).connect(master);
    src.start(at, Math.random() * 2, len + 0.02);
    src.onended = () => {
      src.disconnect();
      high.disconnect();
      gain.disconnect();
    };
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
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  /** One sixteenth of a keeper's theme. Each phase adds players and never swaps the tune. */
  function battle(b: Battle, at: number, n: number, sixteenth: number, phase: number, thin: boolean) {
    const s = n % 32;
    const chord = b.chords[Math.floor(n / 32) % b.chords.length];
    if (s === 0) {
      const len = sixteenth * 33;
      for (const [ci, c] of chord.entries()) {
        const p = ci === 0 ? -0.42 : ci === 1 ? 0.42 : 0;
        note("triangle", semi(b.root * 2, c), at, len, thin ? 0.03 : 0.022, 0.25, 920, 0.4, 7, p);
      }
      // Stereo choir: detuned saws panned +/-0.45 through a narrow warm mouth
      if (phase > 1 && !thin)
        for (const c of chord)
          for (const [di, d] of ([-11, 9] as const).entries()) {
            const p = di === 0 ? -0.46 : 0.46;
            note("sawtooth", semi(b.root * 4, c), at, len, 0.011, len * 0.35, 1100, 0.65, d, p);
            if (phase > 2) note("sawtooth", semi(b.root * 8, c), at, len, 0.0055, len * 0.45, 1950, 0.72, -d, -p);
          }
      note("sine", semi(b.root / 2, chord[0]), at, len, 0.068, 0.05, 240, 0, 0, 0);
    }
    if (thin) {
      if (s % 16 === 0) thump(at, 0.22);
      return;
    }
    for (const [step, pitch, len] of b.riff)
      if (step === s) {
        note("sawtooth", semi(b.root, pitch + chord[0]), at, sixteenth * len, 0.082, 0.006, 580 + phase * 150, 0.08, 0, 0);
        note("triangle", semi(b.root / 2, pitch + chord[0]), at, sixteenth * len, 0.042, 0.006, 290, 0, 0, 0);
      }
    // The tune states itself, then leaves two bars for the fight
    if (Math.floor(n / 32) % 2 === 0 || phase > 2)
      for (const [step, pitch, len] of b.motif)
        if (step === s) {
          note(b.lead, semi(b.root * 2, pitch - 12), at, sixteenth * len * 1.15, 0.046, 0.016, 2100, 0.42, -5, -0.28);
          note(b.lead, semi(b.root * 2, pitch - 12), at, sixteenth * len * 1.15, 0.032, 0.022, 1750, 0.42, 8, 0.28);
          if (phase > 1) note("triangle", semi(b.root * 4, pitch - 12), at, sixteenth * len, 0.026, 0.012, 3600, 0.52, 0, 0);
        }
    if (b.kick.includes(s)) thump(at, 0.32);
    if (b.snare.includes(s)) {
      snap(at, 0.1, 1750, 0.1);
      note("triangle", 185, at, 0.075, 0.055, 0.003, 760, 0, 0, 0);
    }
    if (s % 2 === 0 || phase > 2) snap(at, s % 4 === 2 ? 0.045 : 0.024, 7200, 0.032, "highpass");
    if (phase > 1 && [10, 11, 14, 26, 29, 30, 31].includes(s)) thump(at, 0.19, s > 28 ? 130 : 175);
  }

  /** One sixteenth of a layered escape chase track: tension scales smoothly with progress and threat proximity. */
  function chaseStep(
    tr: EscapeTrack,
    at: number,
    n: number,
    sixteenth: number,
    progress: number,
    prox: number,
    respite: boolean,
  ) {
    const s = n % 32;
    const chord = tr.chords[Math.floor(n / 32) % tr.chords.length];
    const lpBoost = prox * 850;
    const layer2 = progress > 0.32 || prox > 0.45;
    const layer3 = progress > 0.65 || prox > 0.72;

    // Sustained stereo string pad + sub anchor on bar downbeat
    if (s === 0) {
      const len = sixteenth * 33;
      const padVol = respite ? 0.036 : 0.024;
      for (const [ci, c] of chord.entries()) {
        const pan = ci === 0 ? -0.45 : ci === 1 ? 0.45 : 0;
        note("triangle", semi(tr.root * 2, c), at, len, padVol, 0.22, 950 + lpBoost * 0.35, 0.45, 6, pan);
      }
      note("sine", semi(tr.root / 2, chord[0]), at, len, 0.072, 0.05, 250, 0, 0, 0);
      // Halfway second-wind swell: warm open fifth bloom while percussion briefly breathes
      if (respite) {
        note("triangle", semi(tr.root * 4, 7), at, len * 0.85, 0.032, 0.25, 2400, 0.68, -5, -0.35);
        note("triangle", semi(tr.root * 4, 12), at, len * 0.85, 0.028, 0.3, 2400, 0.68, 7, 0.35);
      }
      // Layer 3: heroic stereo horn/choir fifths at high climb tension
      if (layer3 && !respite) {
        for (const [di, d] of ([-10, 10] as const).entries()) {
          const p = di === 0 ? -0.48 : 0.48;
          note("sawtooth", semi(tr.root * 4, chord[0]), at, len, 0.012, len * 0.32, 1250 + lpBoost * 0.3, 0.62, d, p);
          note("sawtooth", semi(tr.root * 4, chord[1]), at, len, 0.01, len * 0.38, 1200 + lpBoost * 0.3, 0.62, -d, -p);
        }
      }
    }

    if (respite) {
      if (s % 8 === 0) thump(at, 0.22, 88);
      return;
    }

    // Layer 1: driving bass ostinato every 8th (and 16th pickup at high prox)
    if (s % 2 === 0 || (prox > 0.65 && s % 4 === 3)) {
      const deg = tr.ostinato[s % tr.ostinato.length];
      note(
        "sawtooth",
        semi(tr.root, chord[0] + deg),
        at,
        sixteenth * 1.65,
        0.075 + prox * 0.018,
        0.006,
        560 + lpBoost,
        0.1,
        0,
        0,
      );
    }

    // Layer 2: upper-octave bowed string ostinato + double-time shakers
    if (layer2) {
      if (s % 2 === 1) {
        const deg = tr.ostinato[s % tr.ostinato.length];
        note("triangle", semi(tr.root * 2, chord[0] + deg), at, sixteenth * 1.4, 0.036, 0.008, 1850 + lpBoost * 0.5, 0.32, 5, s % 4 === 1 ? -0.32 : 0.32);
      }
      snap(at, s % 4 === 2 ? 0.05 : 0.026, 6800 + prox * 1200, 0.03, "highpass");
    } else if (s % 4 === 2) {
      snap(at, 0.03, 6200, 0.028, "highpass");
    }

    // Layer 3 (or alternating bars in Layer 2): heroic rising chase motif
    if (layer3 || (layer2 && Math.floor(n / 32) % 2 === 0)) {
      for (const [step, pitch, len] of tr.motif) {
        if (step === s) {
          note("triangle", semi(tr.root * 2, pitch), at, sixteenth * len * 1.12, 0.048, 0.014, 2200 + lpBoost * 0.4, 0.45, -5, -0.25);
          note("sawtooth", semi(tr.root * 2, pitch), at, sixteenth * len * 1.12, 0.024, 0.018, 1650 + lpBoost * 0.4, 0.45, 7, 0.25);
        }
      }
    }

    // Woody frame-drum percussion + snare drive
    if (tr.kick.includes(s)) thump(at, 0.3 + prox * 0.06, 98);
    if (tr.snare.includes(s)) {
      snap(at, 0.095 + prox * 0.02, 1850, 0.095);
      note("triangle", 195, at, 0.07, 0.05, 0.003, 740, 0, 0, 0);
    }
    if (layer2 && [14, 29, 31].includes(s)) thump(at, 0.19, 145);
  }

  /** Smooth blow-triggered music ducking (non-pumping hold + exponential release). */
  let duckUntil = 0;
  function duck(depth = 0.68, hold = 0.09, release = 0.22) {
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;
    const target = clamp(depth, 0.15, 1);
    duckGain.gain.cancelScheduledValues(now);
    duckGain.gain.setTargetAtTime(target, now, 0.01);
    const resumeAt = Math.max(duckUntil, now + hold);
    duckUntil = resumeAt;
    duckGain.gain.setTargetAtTime(1, resumeAt, Math.max(0.05, release / 3));
  }

  // Dedicated decoupled 3-layer Foley footsteps & landings:
  // wood, stone, steel/iron, snow/ice, moss — distinct step vs landing, close & woody.
  let heel = 1;
  let lastStepAt = -1;
  function footstep(surface: Surface, landing: boolean, force: number) {
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;
    if (!landing && now - lastStepAt < 0.09) return;
    lastStepAt = now;
    heel = -heel;

    // Per-take variation in pitch, level, and micro-timing
    const pitch = 1 + heel * 0.045 + (Math.random() - 0.5) * 0.06;
    const lv = 0.88 + Math.random() * 0.24;
    const lagJit = Math.random() * 0.005;
    const at = now + 0.002 + lagJit;
    const f = clamp(force, 0.18, 1.1);
    const weight = (landing ? 0.56 + f * 0.52 : 0.36 + f * 0.44) * lv;

    const grp = ctx.createGain();
    grp.gain.value = 1;
    const stepCleanup: AudioNode[] = [grp];
    let stepPending = 0;
    const onPartEnded = () => {
      if (--stepPending <= 0) {
        for (const n of stepCleanup) {
          try {
            n.disconnect();
          } catch {}
        }
      }
    };
    // Light running steps trim muddy sub-rumble; heavy landings keep full weight
    if (!landing) {
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 115;
      grp.connect(hp);
      hp.connect(foleyBus);
      hp.connect(earlySend);
      stepCleanup.push(hp);
    } else {
      grp.connect(foleyBus);
      grp.connect(earlySend);
    }

    const fNoise = (
      buf: AudioBuffer,
      type: BiquadFilterType,
      from: number,
      to: number,
      q: number,
      len: number,
      vol: number,
      wait = 0,
      attack = 0.002,
    ) => {
      const t = at + wait;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const flt = ctx.createBiquadFilter();
      flt.type = type;
      flt.Q.value = q;
      flt.frequency.setValueAtTime(Math.max(40, from * pitch), t);
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, to * pitch), t + len);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + Math.min(attack, len * 0.6));
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      src.connect(flt).connect(g).connect(grp);
      stepPending++;
      src.start(t, Math.random() * (buf.duration * 0.6));
      src.stop(t + len + 0.015);
      src.onended = () => {
        src.disconnect();
        flt.disconnect();
        g.disconnect();
        onPartEnded();
      };
    };

    const fTone = (
      type: OscillatorType,
      from: number,
      to: number,
      len: number,
      vol: number,
      wait = 0,
      attack = 0.002,
      lp = 2400,
    ) => {
      const t = at + wait;
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(30, from * pitch), t);
      if (to !== from) o.frequency.exponentialRampToValueAtTime(Math.max(30, to * pitch), t + len);
      const flt = ctx.createBiquadFilter();
      flt.type = "lowpass";
      flt.frequency.value = lp;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + Math.min(attack, len * 0.6));
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(flt).connect(g).connect(grp);
      stepPending++;
      o.start(t);
      o.stop(t + len + 0.015);
      o.onended = () => {
        o.disconnect();
        flt.disconnect();
        g.disconnect();
        onPartEnded();
      };
    };

    const landLag = 0.018 + Math.random() * 0.008;

    if (surface === "wood") {
      // 1. Contact: crisp boot-on-plank tap
      fNoise(hiss, "bandpass", 1500, 780, 2.2, 0.022, weight * 0.38, 0, 0.0015);
      // 2. Body: hollow woody plank resonance (second plank answers slightly lower)
      fTone("sine", landing ? 148 : 185, landing ? 62 : 92, landing ? 0.11 : 0.065, weight * (landing ? 0.42 : 0.24), 0, 0.002, 900);
      fTone("triangle", 295, 240, landing ? 0.09 : 0.06, weight * 0.22, 0.003, 0.002, 1100);
      fTone("sine", 205, 178, 0.085, weight * 0.16, 0.016 + lagJit, 0.003, 850);
      // 3. Tail: warm wooden board flex / grain scuff
      fNoise(pinkBuf, "bandpass", 660, 320, 1.4, landing ? 0.115 : 0.068, weight * 0.24, 0.008, 0.006);
      if (landing) fNoise(hiss, "bandpass", 1150, 520, 1.8, 0.036, weight * 0.22, landLag, 0.002);
    } else if (surface === "iron" || surface === "steel") {
      // 1. Contact: crisp metallic heel click
      fNoise(hiss, "highpass", 3200, 1900, 1.3, 0.018, weight * 0.36, 0, 0.001);
      // 2. Body: hollow iron grate partials (warmed through LP so never harsh)
      fTone("sine", landing ? 168 : 210, landing ? 76 : 112, landing ? 0.095 : 0.055, weight * (landing ? 0.36 : 0.18), 0, 0.002, 1200);
      fTone("triangle", 585, 565, landing ? 0.12 : 0.085, weight * 0.17, 0.002, 0.0015, 2600);
      fTone("sine", 1420, 1385, landing ? 0.13 : 0.09, weight * 0.09, 0.006 + lagJit, 0.002, 3200);
      // 3. Tail: short damped metallic plate shimmer
      fNoise(hiss, "bandpass", 2500, 1350, 2.8, landing ? 0.13 : 0.085, weight * 0.2, 0.007, 0.004);
      if (landing) fTone("sine", 890, 860, 0.11, weight * 0.11, landLag, 0.002, 2400);
    } else if (surface === "snow" || surface === "ice") {
      const icy = surface === "ice";
      // 1. Contact: powdery snow compression crunch (crisper & higher for slick ice)
      fNoise(icy ? hiss : pinkBuf, "bandpass", icy ? 3200 : 1250, icy ? 4600 : 2500, icy ? 2.2 : 1.5, 0.036, weight * (icy ? 0.34 : 0.42), 0, 0.004);
      // 2. Body: soft muffled snow pillow thump (or glassy ice ring)
      fTone("sine", landing ? 112 : 138, landing ? 46 : 64, landing ? 0.11 : 0.07, weight * (landing ? 0.38 : 0.2), 0, 0.007, 480);
      if (icy) fTone("sine", 1840, 1790, 0.09, weight * 0.11, 0.005, 0.002, 3600);
      else fNoise(pinkBuf, "bandpass", 820, 1950, 1.4, 0.055, weight * 0.34, 0.015 + lagJit, 0.008);
      // 3. Tail: cold crystalline settle/squeak
      fNoise(hiss, "bandpass", icy ? 4200 : 3000, icy ? 2800 : 1800, 2.8, landing ? 0.135 : 0.09, weight * 0.18, 0.022, 0.01);
      if (landing) fNoise(pinkBuf, "bandpass", 1500, 720, 1.3, 0.08, weight * 0.28, landLag, 0.006);
    } else if (surface === "moss") {
      // 1. Contact: soft velvety damp-moss brush
      fNoise(pinkBuf, "lowpass", 1050, 420, 0.9, 0.034, weight * 0.42, 0, 0.005);
      // 2. Body: rounded spongy earth thud (soft attack, woody low warmth)
      fTone("sine", landing ? 98 : 118, landing ? 42 : 58, landing ? 0.125 : 0.075, weight * (landing ? 0.44 : 0.25), 0, 0.008, 420);
      fNoise(brownBuf, "bandpass", 340, 180, 1.2, landing ? 0.095 : 0.06, weight * 0.36, 0.004, 0.006);
      // 3. Tail: muted damp foliage rustle
      fNoise(pinkBuf, "bandpass", 620, 290, 1.3, landing ? 0.12 : 0.078, weight * 0.24, 0.016 + lagJit, 0.009);
      if (landing) fNoise(pinkBuf, "lowpass", 780, 310, 0.8, 0.07, weight * 0.26, landLag, 0.006);
    } else {
      // stone:
      // 1. Contact: sharp grit/pebble click
      fNoise(hiss, "bandpass", 2250, 1080, 2.4, 0.02, weight * 0.38, 0, 0.0015);
      // 2. Body: dense slate impact thud + stone mid resonance
      fTone("sine", landing ? 158 : 196, landing ? 58 : 88, landing ? 0.11 : 0.062, weight * (landing ? 0.44 : 0.24), 0, 0.002, 760);
      fNoise(pinkBuf, "bandpass", 680, 310, 1.6, landing ? 0.07 : 0.042, weight * 0.34, 0.003, 0.002);
      // 3. Tail: dry mineral dust scatter
      fNoise(hiss, "bandpass", 1420, 560, 1.8, landing ? 0.115 : 0.072, weight * 0.22, 0.014 + lagJit, 0.005);
      if (landing) fNoise(hiss, "bandpass", 1850, 740, 1.9, 0.045, weight * 0.24, landLag, 0.002);
    }
  }

  // Step counter in eighth notes. It keeps running so moods change on the grid.
  let step = 0;
  let next = 0;
  let level = -1;
  let place: Biome | null = null;
  let anthem: keyof typeof battles | null = null;
  let activeEscape: EscapeKind | null = null;
  let escapeBpm = 132;
  let count = 0;
  let stage = 1;
  let shade = "";
  let eqCombat = false;

  const update = ({
    biome,
    danger,
    playing,
    boss,
    phase = 1,
    escape,
    progress = 0,
    threatProx = 0,
    respite = false,
    stagger = false,
    hush = false,
    low = false,
    talk = false,
    slowmo = false,
    roomOnly = false,
  }: Mood) => {
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;
    const baseLevel = talk ? 0.26 : 0.44;
    const want = !playing ? 0 : hush ? 0.015 : stagger ? baseLevel * 0.68 : low ? baseLevel * 0.78 : baseLevel;
    if (want !== level) {
      const fall = want < level;
      level = want;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(want, now, !playing ? 0.12 : fall ? 0.09 : 0.5);
    }

    // Gentle mid-band dip during active combat so wind-ups & strikes sit cleanly on top
    const inCombat = danger > 0 || Boolean(boss) || Boolean(escape);
    if (inCombat !== eqCombat) {
      eqCombat = inCombat;
      combatEq.gain.setTargetAtTime(inCombat ? -3.2 : 0, now, 0.18);
    }

    const tone = stagger ? "520" : low ? "950" : slowmo ? "1200" : "18000";
    if (tone !== shade) {
      shade = tone;
      veil.frequency.setTargetAtTime(Number(tone), now, stagger || slowmo ? 0.04 : 0.25);
    }

    if (!playing) {
      next = 0;
      return;
    }

    const theme = themes[biome];
    if (biome !== place) {
      place = biome;
      const [freq, q, lvl, isPink] = theme.air;
      air.frequency.setTargetAtTime(freq, now, 0.7);
      air.Q.setTargetAtTime(q, now, 0.7);
      airLfoDepth.gain.setTargetAtTime(freq * 0.11, now, 0.7);
      brownMix.gain.setTargetAtTime(isPink ? 0.0001 : 1, now, 0.7);
      pinkMix.gain.setTargetAtTime(isPink ? 1 : 0.0001, now, 0.7);
      wind.gain.setTargetAtTime(lvl, now, 0.7);
      earlySend.gain.setTargetAtTime(theme.openSky ? 0 : 0.09, now, 0.25);
    }

    if (roomOnly) return;

    // A stall must not dump a pile of late notes at once
    if (next < now) next = now + 0.06;
    const wantedBoss = boss && danger === 2 ? familyOf(boss) : null;
    const wantedEscape = !wantedBoss && escape ? escape : null;

    while (next < now + 0.28) {
      const grid = anthem || activeEscape ? count % 4 === 0 : step % 2 === 0;
      if (grid) {
        if (wantedBoss !== anthem || wantedEscape !== activeEscape) {
          anthem = wantedBoss;
          activeEscape = wantedEscape;
          count = 0;
          step = 0;
          stage = phase;
          if (wantedEscape) escapeBpm = 132 + clamp(progress, 0, 1) * 30;
          if (wantedBoss || wantedEscape) {
            thump(next, 0.38, 118);
            snap(next, 0.08, 4800, 0.55, "highpass");
          }
        } else if (anthem && phase !== stage) {
          stage = phase;
          count = 0;
          thump(next, 0.4, 118);
          snap(next, 0.1, 4200, 0.7, "highpass");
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

      if (activeEscape) {
        // Smooth tempo interpolation once per bar (max +-4 BPM per bar)
        if (count % 16 === 0) {
          const targetBpm = 132 + clamp(progress, 0, 1) * 30;
          escapeBpm += clamp(targetBpm - escapeBpm, -4, 4);
        }
        const sixteenth = 15 / escapeBpm;
        if (!hush) {
          chaseStep(
            escapes[activeEscape],
            next,
            count,
            sixteenth,
            clamp(progress, 0, 1),
            clamp(threatProx, 0, 1),
            respite,
          );
        }
        next += sixteenth;
        count++;
        continue;
      }

      const eighth = danger === 2 ? 0.2 : danger === 1 ? 0.25 : 0.42;
      const chord = theme.chords[Math.floor(step / 16) % theme.chords.length];
      if (step % 16 === 0) {
        const len = eighth * 17;
        for (const [i, s] of chord.entries()) {
          const p = i === 0 ? -0.4 : i === 1 ? 0.4 : 0;
          note("sawtooth", semi(theme.root, s), next + i * 0.05, len, 0.024, len * 0.3, danger ? 600 : 410, 0.48, -6, p);
          note("triangle", semi(theme.root, s), next + i * 0.05, len, 0.038, len * 0.34, 860, 0.48, 6, -p);
        }
        note("sine", semi(theme.root / 2, chord[0]), next, len, 0.085, 0.5, 290, 0, 0, 0);
      }
      // Bells: a falling answer near the end of the bar, a stray note before it
      const chance = [0.3, 0, 0.08, 0.12, 0, 0.14, 0.22, 0][step % 8] * (danger ? 0.5 : 1);
      if (Math.random() < chance) {
        const s = theme.scale[Math.floor(Math.random() * theme.scale.length)];
        const hz = semi(theme.root * 4, s);
        const bellPan = (Math.random() - 0.5) * 0.6;
        note(theme.bell, hz, next, 1.5, 0.03, 0.008, 3000, 0.82, 0, bellPan);
        note("sine", hz * 2.01, next, 0.65, 0.008, 0.005, 5200, 0.72, 0, bellPan);
      }
      if (danger) {
        if (step % 4 === 0) thump(next, 0.24);
        if (danger === 2 && step % 8 === 6) thump(next, 0.18);
        if (step % 2) tick(next, danger === 2 ? 0.26 : 0.18);
        const line = [0, 0, 12, 0, 7, 0, 3, 0];
        note("sawtooth", semi(theme.root / 2, chord[0] + line[step % 8]), next, eighth * 0.95, danger === 2 ? 0.065 : 0.048, 0.008, danger === 2 ? 720 : 460, 0.12, 0, 0);
      }
      next += eighth;
      step++;
    }
  };

  return Object.assign(update, { footstep, duck });
}
