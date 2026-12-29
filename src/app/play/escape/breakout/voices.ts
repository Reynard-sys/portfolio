import type { Cue } from "../engine";
import type { Clip, Foe } from "./foes";
import { moveOf } from "./foes";
import type { Run } from "./run";
import { lettersShown, type Speaker } from "./tale";
import { flipState, retractState, world, type Crest, type Kind } from "./world";

/**
 * The combat & foley voices, 100% synthesised (zero samples).
 * Aesthetic: soft, woody, close, never a raw oscillator. Every cue layers
 * contact + resonant body + airy tail and varies pitch, level, and micro-timing.
 */
export type WindVoice = `wind:${Exclude<Clip, "roar" | "swoop">}`;
export type Voice =
  | WindVoice
  | "live:heavy" | "live:light" | "live:charge" | "live:venom" | "live:fire" | "live:shot"
  | "roar:beast" | "roar:man" | "roar:devil"
  | "yelp:guard" | "yelp:wolf" | "yelp:beast" | "die:small" | "die:boss" | "die:hero"
  | "boss:break" | "crack:boss" | "boss:refuse" | "boss:rise"
  | `strike:${Crest}` | `strong:${Crest}` | `cast:${Crest}`
  | "impact:flesh" | "impact:steel" | "impact:kill" | "parry" | "stagger" | "haki"
  | "heal:charge" | "heal:done" | "soar:charge" | "soar:launch" | "strike:charge" | "strike:ready"
  | "hurt" | "lowhealth" | "alert"
  | "card" | "gate" | "silence" | "victory:boss"
  | "foley:wallSlide" | "foley:skid" | "foley:crumbleTick" | "foley:crumbleBreak"
  | "foley:flip" | "foley:updraft" | "foley:bossStep" | "foley:hazardCrack"
  | "foley:spikeSnap" | "foley:crate" | "foley:lever"
  | "ui:tick" | "ui:confirm" | "ui:equip" | "ui:page" | "ui:voice";

/** `near` is 0..1 (1 is beside you). `step` carries chain index, charge seconds, or pitch hint. */
export type VoiceOpts = { pan?: number; near?: number; step?: number; crest?: Crest };
export type Play = ((name: Voice, opts?: VoiceOpts) => void) & {
  stop?: (name: Voice, fadeSec?: number) => void;
  stopAllLoops?: () => void;
};
export type DuckFn = (depth: number, holdSec: number, releaseSec: number) => void;

const MAX_VOICES = 14;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

type Shape = {
  at?: number;
  attack?: number;
  /** Wobble of pitch (tone) in Hz: [rate, depth]. */
  vib?: readonly [number, number];
  /** Amplitude flutter rate in Hz. */
  flutter?: number;
  /** Lowpass over a tone. */
  lp?: number;
  drive?: boolean;
  wet?: number;
  /** Use warm pink noise instead of white noise. */
  pink?: boolean;
};

type Kit = {
  tone(type: OscillatorType, from: number, to: number, len: number, vol: number, o?: Shape): void;
  noise(type: BiquadFilterType, from: number, to: number, q: number, len: number, vol: number, o?: Shape): void;
};
type Recipe = (k: Kit, step: number, opts: VoiceOpts) => void;

/** Soft woody/cloth contact transient. */
const puff = (k: Kit, from: number, to: number, len: number, vol: number, at = 0, pink = true, q = 1.6) =>
  k.noise("bandpass", from, to, q, len, vol, { at, attack: Math.min(0.004, len * 0.25), pink });

/** Warm wooden knock / mallet tap. */
const woodTap = (k: Kit, hz: number, len: number, vol: number, at = 0) => {
  k.noise("bandpass", hz * 2.4, hz * 1.1, 2.5, Math.min(0.025, len), vol * 0.9, { at, attack: 0.0015, pink: true });
  k.tone("triangle", hz, hz * 0.78, len, vol, { at, attack: 0.002, lp: hz * 3.2 });
};

/** A vocal tract: warm buzz through dual/triple formants, with soft breath contact on top. */
function throat(k: Kit, from: number, to: number, len: number, formants: readonly number[], vol: number, at = 0) {
  puff(k, formants[0] * 1.6, formants[0] * 0.9, Math.min(0.045, len * 0.35), vol * 0.75, at, true, 2.2);
  formants.forEach((f, i) => {
    const v = vol / (1 + i * 0.72);
    k.tone("sawtooth", from, to, len, v * 1.35, { at, attack: len * 0.18, lp: f * 1.35, vib: [21, from * 0.08], drive: true, wet: 0.28 });
    k.noise("bandpass", f, f * (to / from), 3.8, len, v * 0.95, { at, attack: len * 0.22, pink: true });
  });
}

const metal = (k: Kit, hz: number, len: number, vol: number, at = 0, wet = 0.28) =>
  [1, 1.47, 2.09, 2.91].forEach((r, i) =>
    k.tone("sine", hz * r, hz * r * 0.994, len / (1 + i * 0.32), vol / (1 + i * 0.55), { at, attack: 0.002, lp: 5800, wet }),
  );
const sub = (k: Kit, from: number, len: number, vol: number, at = 0) =>
  k.tone("sine", from, from * 0.34, len, vol, { at, attack: 0.003, lp: 900 });
const whoosh = (k: Kit, from: number, to: number, len: number, vol: number, at = 0, q = 1.4, pink = true) =>
  k.noise("bandpass", from, to, q, len, vol, { at, attack: len * 0.32, pink });
const chord = (k: Kit, type: OscillatorType, hz: readonly number[], len: number, vol: number, o: Shape = {}) =>
  hz.forEach((f) => k.tone(type, f, f, len, vol, o));
const crackle = (k: Kit, n: number, span: number, hz: number, vol: number, at = 0) => {
  for (let i = 0; i < n; i++)
    k.noise("bandpass", hz * (0.65 + Math.random() * 0.8), hz * 0.9, 5.5, 0.024, vol * (0.55 + Math.random() * 0.45), {
      at: at + (i / n) * span,
    });
};
const bubbles = (k: Kit, n: number, span: number, base: number, vol: number, at = 0) => {
  for (let i = 0; i < n; i++) {
    const hz = base * (1 + (i / n) * 1.5 + Math.random() * 0.22);
    const t0 = at + (i / n) * span;
    k.tone("sine", hz, hz * 1.85, 0.068, vol, { at: t0, attack: 0.01, lp: 2600 });
    k.noise("bandpass", hz * 2.8, hz * 4.4, 3.2, 0.03, vol * 0.55, { at: t0, pink: true });
  }
};

/** What each crest sounds like: 3+ woody/tactile layers (contact, body, tail). */
const strikes: Record<Crest, (k: Kit, w: number) => void> = {
  Rubber: (k, w) => {
    puff(k, 1450, 620, 0.026, 0.36, 0, true, 1.8);
    k.tone("triangle", 195 / w, 410 / w, 0.095 * w, 0.24, { attack: 0.02, lp: 1600 });
    whoosh(k, 520, 2000 / w, 0.12 * w, 0.34, 0.008, 1.4, true);
  },
  Leopard: (k, w) => {
    for (const at of [0, 0.026, 0.052]) k.noise("highpass", 3100, 5600, 0.9, 0.04, 0.26, { at });
    k.tone("sawtooth", 135 / w, 78, 0.095 * w, 0.16, { lp: 650 });
    whoosh(k, 1200, 480, 0.11 * w, 0.22, 0.02, 1.6, true);
  },
  Light: (k, w) => {
    // Crisp high plasma crackle contact + warm resonant beam body + airy shimmer tail (no raw square!)
    k.noise("highpass", 4200, 7800, 1.1, 0.032, 0.36, { at: 0 });
    crackle(k, 3, 0.035, 5400, 0.2, 0.004);
    k.tone("triangle", 1950 / w, 680, 0.09 * w, 0.22, { lp: 3800, wet: 0.25, drive: true });
    k.tone("sine", 2900, 3800, 0.075, 0.12, { at: 0.015, lp: 4600, wet: 0.3 });
    whoosh(k, 2600, 950, 0.12 * w, 0.24, 0.02, 2.0, true);
  },
  Ice: (k, w) => {
    // Boosted frost slice: sharp crystalline snap + hollow woody chime body + cold breath tail
    k.noise("highpass", 3600, 5800, 1.4, 0.026, 0.34, { at: 0 });
    metal(k, 1780 / w, 0.15 * w, 0.13, 0.01, 0.32);
    whoosh(k, 3200, 1200, 0.13 * w, 0.32, 0.008, 1.8, true);
  },
  "Gear 5": (k, w) => {
    woodTap(k, 340, 0.055, 0.26, 0);
    k.tone("triangle", 210 / w, 590 / w, 0.13 * w, 0.26, { vib: [28, 42], lp: 2200 });
    whoosh(k, 680, 2300, 0.14 * w, 0.26, 0.012, 1.5, true);
  },
  Flame: (k, w) => {
    puff(k, 1600, 420, 0.03, 0.36, 0, false, 1.2);
    k.noise("lowpass", 2400, 460, 0.8, 0.17 * w, 0.38, { attack: 0.025, pink: true });
    crackle(k, 5, 0.12 * w, 2700, 0.22, 0.01);
  },
  Dark: (k, w) => {
    puff(k, 480, 160, 0.035, 0.38, 0, true, 1.6);
    k.tone("sine", 94 / w, 45, 0.2 * w, 0.36, { lp: 420 });
    k.noise("lowpass", 260, 1050, 2.2, 0.19 * w, 0.4, { attack: 0.1, pink: true });
  },
};

const strongs: Record<Crest, (k: Kit) => void> = {
  Rubber: (k) => {
    puff(k, 900, 2100, 0.08, 0.32, 0, true, 1.5);
    k.tone("triangle", 135, 490, 0.22, 0.22, { attack: 0.14, lp: 1500 });
    sub(k, 160, 0.34, 0.58, 0.18);
    k.noise("lowpass", 1700, 210, 1, 0.26, 0.44, { at: 0.18, pink: true });
  },
  Leopard: (k) => {
    for (const at of [0, 0.048]) k.noise("bandpass", 920, 410, 2.8, 0.055, 0.4, { at, pink: true });
    sub(k, 185, 0.4, 0.62, 0.1);
    k.tone("triangle", 64, 56, 0.38, 0.28, { at: 0.1, flutter: 28, lp: 480 });
    whoosh(k, 1400, 420, 0.22, 0.24, 0.12, 1.8, true);
  },
  Light: (k) => {
    k.noise("highpass", 4400, 7600, 1.2, 0.045, 0.32, { at: 0.14 });
    k.tone("triangle", 860, 4200, 0.16, 0.18, { attack: 0.1, lp: 4400 });
    metal(k, 2300, 0.38, 0.11, 0.15, 0.48);
    sub(k, 215, 0.22, 0.44, 0.15);
  },
  Ice: (k) => {
    for (let i = 0; i < 4; i++) metal(k, 1100 + i * 290, 0.22, 0.07, i * 0.045, 0.42);
    k.noise("highpass", 2400, 5600, 0.9, 0.3, 0.26);
    sub(k, 125, 0.3, 0.36, 0.16);
  },
  "Gear 5": (k) => {
    // Woody elastic wind-up + drum slap contact + resonant horn/body + hall tail
    whoosh(k, 420, 1800, 0.24, 0.28, 0, 1.8, true);
    k.tone("triangle", 140, 660, 0.28, 0.24, { vib: [18, 75], attack: 0.04, lp: 2100 });
    woodTap(k, 280, 0.09, 0.34, 0.25);
    metal(k, 210, 0.3, 0.12, 0.26, 0.42);
    sub(k, 150, 0.36, 0.52, 0.26);
  },
  Flame: (k) => {
    k.noise("lowpass", 320, 3000, 0.7, 0.52, 0.48, { attack: 0.16, pink: true });
    crackle(k, 12, 0.48, 2500, 0.22);
    sub(k, 112, 0.4, 0.44, 0.1);
  },
  Dark: (k) => {
    k.noise("bandpass", 2000, 95, 2.8, 0.44, 0.44, { attack: 0.26, pink: true });
    sub(k, 120, 0.54, 0.66, 0.32);
    k.tone("sawtooth", 50, 45, 0.52, 0.17, { lp: 360, attack: 0.18 });
  },
};

const casts: Record<Crest, (k: Kit) => void> = {
  Rubber: (k) => {
    for (let i = 0; i < 8; i++) {
      whoosh(k, 620 + i * 40, 1850, 0.06, 0.22, i * 0.062, 1.5, true);
      sub(k, 190, 0.07, 0.24, i * 0.062 + 0.032);
    }
  },
  Leopard: (k) => {
    for (const at of [0, 0.07, 0.14]) {
      puff(k, 2400, 4800, 0.035, 0.26, at, false, 1.4);
      k.tone("triangle", 520, 1950, 0.055, 0.19, { at, lp: 3400 });
    }
    whoosh(k, 800, 3900, 0.3, 0.3, 0.14, 1.6, true);
  },
  Light: (k) => {
    k.noise("highpass", 4600, 7800, 0.8, 0.3, 0.18);
    for (let i = 0; i < 9; i++) {
      k.tone("sine", 3000 - i * 85, 1450, 0.11, 0.12, { at: i * 0.028, lp: 4600, wet: 0.42 });
      if (i % 3 === 0) puff(k, 5200, 2800, 0.025, 0.18, i * 0.028, false, 2.0);
    }
  },
  Ice: (k) => {
    whoosh(k, 900, 2900, 0.48, 0.28, 0, 2.6, true);
    k.tone("sine", 1380, 2040, 0.48, 0.13, { vib: [9, 55], attack: 0.1, lp: 3600, wet: 0.5 });
    metal(k, 2500, 0.3, 0.06, 0.06, 0.5);
  },
  "Gear 5": (k) => {
    whoosh(k, 380, 1600, 0.28, 0.28, 0, 1.8, true);
    k.tone("triangle", 112, 430, 0.3, 0.25, { vib: [12, 38], attack: 0.18, lp: 1800 });
    woodTap(k, 310, 0.08, 0.32, 0.25);
    chord(k, "triangle", [392, 494, 587], 0.4, 0.09, { at: 0.26, lp: 2400, wet: 0.45 });
    sub(k, 140, 0.44, 0.62, 0.26);
  },
  Flame: (k) => {
    k.noise("lowpass", 500, 3900, 0.6, 0.58, 0.52, { attack: 0.06, pink: true });
    k.tone("sawtooth", 92, 55, 0.48, 0.2, { lp: 460, drive: true });
    crackle(k, 14, 0.52, 2900, 0.24);
  },
  Dark: (k) => {
    k.noise("lowpass", 1500, 75, 4.5, 0.72, 0.48, { attack: 0.32, pink: true });
    k.tone("sine", 178, 35, 0.72, 0.38, { attack: 0.18, flutter: 11, lp: 500 });
  },
};

/** Exhaustive wind-up recipes for every Clip except roar/swoop (enforced at compile time). */
const winds: Record<Exclude<Clip, "roar" | "swoop">, Recipe> = {
  // Blade drawn up: rising woody scrape ending on one close bright ring
  overhead: (k) => {
    puff(k, 1200, 2600, 0.04, 0.28, 0, true, 2.2);
    k.tone("sawtooth", 170, 540, 0.29, 0.17, { attack: 0.18, lp: 2100 });
    whoosh(k, 1500, 4000, 0.27, 0.2, 0, 4.5, true);
    k.tone("sine", 2320, 2290, 0.16, 0.21, { at: 0.23, lp: 4200, wet: 0.35 });
  },
  // Two tight clicks: the arm cocked back
  thrust: (k) => {
    for (const at of [0, 0.085]) {
      k.noise("highpass", 4600, 3600, 1.2, 0.038, 0.44, { at });
      k.tone("triangle", 1220, 880, 0.05, 0.22, { at, lp: 2800 });
    }
    k.tone("sine", 1880, 2440, 0.1, 0.13, { at: 0.1, lp: 3800, wet: 0.25 });
  },
  // Air pulled wide: up and back down + low woody pull body
  sweep: (k) => {
    puff(k, 900, 2200, 0.035, 0.36, 0, true, 2.0);
    whoosh(k, 340, 2300, 0.23, 0.48, 0, 2.6, true);
    k.tone("triangle", 160, 260, 0.22, 0.16, { at: 0.03, attack: 0.08, lp: 900 });
    whoosh(k, 2200, 450, 0.18, 0.36, 0.19, 2.8, true);
  },
  // Stamps that quicken
  charge: (k) => {
    for (const [i, at] of [0, 0.19, 0.32, 0.41].entries()) {
      sub(k, 108 + i * 12, 0.11, 0.5, at);
      k.noise("lowpass", 680, 170, 1.1, 0.08, 0.3, { at, pink: true });
      puff(k, 1600, 820, 0.024, 0.22, at, false, 2.4);
    }
  },
  // Upgraded wind:leap: cloth-air crouch burst + woody spring thump + upward air tail (no bare sine!)
  leap: (k) => {
    puff(k, 950, 2400, 0.038, 0.38, 0, true, 1.8);
    sub(k, 155, 0.09, 0.34, 0);
    k.tone("triangle", 205, 760, 0.2, 0.26, { attack: 0.025, lp: 2100 });
    whoosh(k, 580, 2200, 0.2, 0.32, 0.015, 2.0, true);
  },
  // Falling whistle + cloth wind shear
  plunge: (k) => {
    puff(k, 4200, 2400, 0.035, 0.28, 0, true, 2.4);
    k.tone("sine", 2650, 610, 0.34, 0.22, { attack: 0.07, vib: [15, 36], lp: 3800, wet: 0.28 });
    whoosh(k, 4800, 1300, 0.34, 0.22, 0, 4.5, true);
  },
  // Rotor (boosted to cut over boss score)
  spin: (k) => {
    puff(k, 1400, 2600, 0.03, 0.38, 0, true, 2.2);
    k.noise("bandpass", 640, 1550, 2.0, 0.44, 0.66, { attack: 0.14, flutter: 15, pink: true });
    k.tone("triangle", 160, 320, 0.44, 0.22, { attack: 0.16, flutter: 15, lp: 1200 });
  },
  // Glassy woody chord gathering (added mallet clicks & air shimmer — never raw sines!)
  cast: (k) => {
    whoosh(k, 900, 2600, 0.42, 0.2, 0, 2.4, true);
    [660, 988, 1318, 1760].forEach((hz, i) => {
      const at = i * 0.085;
      puff(k, hz * 2.2, hz * 1.4, 0.024, 0.18, at, false, 3.0);
      k.tone("sine", hz, hz, 0.25, 0.13, { at, attack: 0.014, vib: [8, 12], lp: 4200, wet: 0.5 });
    });
  },
  // A long breath drawn in
  exhale: (k) => {
    puff(k, 1100, 1900, 0.04, 0.22, 0, true, 1.8);
    k.noise("lowpass", 190, 1550, 1.3, 0.42, 0.56, { attack: 0.34, pink: true });
    k.tone("sine", 72, 132, 0.4, 0.18, { attack: 0.3, lp: 480 });
  },
  // Filling up: bubbly bandpass splash noise + rising liquid body + wet hiss tail
  swell: (k) => {
    k.noise("bandpass", 420, 1750, 2.2, 0.44, 0.38, { attack: 0.12, pink: true });
    bubbles(k, 8, 0.38, 155, 0.2, 0.01);
    k.tone("triangle", 78, 195, 0.46, 0.22, { attack: 0.32, lp: 720 });
  },
  // Grit, sinking
  slide: (k) => {
    puff(k, 2200, 900, 0.03, 0.32, 0, false, 2.0);
    k.tone("sawtooth", 330, 82, 0.36, 0.18, { attack: 0.03, lp: 1100, flutter: 32 });
    k.noise("bandpass", 1850, 380, 1.3, 0.36, 0.32, { attack: 0.08, flutter: 32, pink: true });
  },
  // Hammer cocked, then the sight's ping (boosted!)
  shoot: (k) => {
    for (const at of [0, 0.06]) {
      k.noise("bandpass", 2600, 2100, 7, 0.028, 0.72, { at });
      woodTap(k, 680, 0.035, 0.24, at);
    }
    k.tone("sine", 3200, 3170, 0.18, 0.2, { at: 0.11, lp: 4800, wet: 0.42 });
  },
  pounce: (k) => {
    puff(k, 900, 1800, 0.035, 0.3, 0, true, 1.8);
    k.tone("sawtooth", 86, 235, 0.24, 0.3, { attack: 0.14, lp: 860, flutter: 26, drive: true });
    k.noise("bandpass", 520, 1150, 2.6, 0.22, 0.26, { attack: 0.12, pink: true });
  },
  // Jaws
  bite: (k) => {
    for (const at of [0, 0.11]) {
      k.noise("bandpass", 1500, 680, 2.8, 0.035, 0.62, { at });
      k.tone("triangle", 260, 138, 0.045, 0.2, { at, lp: 1200, drive: true });
      puff(k, 3200, 1800, 0.02, 0.24, at, false, 2.2);
    }
  },
  // Upgraded wind:howl: breath intake + dual-formant wolf throat + eerie hall tail
  howl: (k) => {
    whoosh(k, 700, 1800, 0.14, 0.22, 0, 2.6, true);
    throat(k, 320, 620, 0.32, [760, 1520], 0.18, 0.02);
    throat(k, 620, 440, 0.28, [680, 1340], 0.16, 0.31);
    k.tone("triangle", 410, 740, 0.28, 0.14, { at: 0.03, attack: 0.12, vib: [6, 15], lp: 2100, wet: 0.45 });
  },
  // Two knocks on the shield (boosted!)
  bash: (k) => {
    for (const at of [0, 0.125]) {
      k.noise("highpass", 2800, 1600, 1.4, 0.022, 0.38, { at });
      metal(k, 320, 0.14, 0.24, at, 0.22);
      k.noise("lowpass", 920, 310, 1.1, 0.06, 0.3, { at, pink: true });
    }
  },
  drum: (k) => {
    for (const at of [0, 0.13, 0.22, 0.31]) {
      k.tone("sine", 190, 94, 0.12, 0.42, { at, lp: 800 });
      k.noise("bandpass", 440, 280, 2.0, 0.05, 0.32, { at, pink: true });
      puff(k, 1400, 760, 0.018, 0.2, at, false, 2.2);
    }
  },
  // A short, rising call to arms (boosted + horn breath contact!)
  command: (k) => {
    for (const [hz, at, len] of [[196, 0, 0.16], [294, 0.17, 0.32]] as const) {
      puff(k, hz * 3.2, hz * 4.8, 0.04, 0.32, at, true, 2.2);
      chord(k, "sawtooth", [hz, hz * 1.006, hz * 1.5], len, 0.115, { at, attack: 0.022, lp: 1650, drive: true, wet: 0.38 });
    }
  },
  // NEW: Fixes 6 silent boss moves (bull/rhino/hanny/teach swat, uppercut, jab), < 300 ms!
  rise: (k) => {
    // 1. Contact + air-rip: upward bandpass air/cloth brush (360 -> 2400 Hz, 220 ms)
    whoosh(k, 360, 2400, 0.22, 0.36, 0, 2.2, true);
    // 2. Body: warm rising woody/driven growl (142 -> 480 Hz, LP 1550 Hz, 210 ms)
    k.tone("sawtooth", 142, 480, 0.21, 0.17, { at: 0.01, attack: 0.045, lp: 1550, drive: true });
    sub(k, 128, 0.11, 0.24, 0);
    // 3. Tail: crisp dry metallic/bone glint at +145 ms (completes cleanly < 280 ms!)
    k.noise("highpass", 3400, 5200, 1.5, 0.028, 0.22, { at: 0.145 });
    k.tone("sine", 2640, 2580, 0.095, 0.16, { at: 0.148, attack: 0.004, lp: 4400 });
  },
};

const recipes: Record<Exclude<Voice, WindVoice | `strike:${Crest}` | `strong:${Crest}` | `cast:${Crest}` | "silence">, Recipe> = {
  "live:heavy": (k) => {
    sub(k, 152, 0.3, 0.58);
    k.noise("lowpass", 2200, 165, 1, 0.24, 0.48, { pink: true });
    whoosh(k, 1600, 300, 0.15, 0.28, 0.01, 1.6, true);
  },
  "live:light": (k) => {
    puff(k, 2800, 4800, 0.025, 0.3, 0, false, 1.6);
    k.tone("triangle", 340, 155, 0.075, 0.15, { lp: 1100 });
    whoosh(k, 1400, 4200, 0.12, 0.38, 0.006, 2.0, true);
  },
  "live:charge": (k) => {
    k.noise("lowpass", 200, 1150, 1.6, 0.52, 0.52, { attack: 0.07, flutter: 13, pink: true });
    for (const at of [0, 0.12, 0.24, 0.36]) {
      sub(k, 120, 0.1, 0.34, at);
      puff(k, 1400, 620, 0.025, 0.2, at, true, 2.0);
    }
  },
  "live:venom": (k) => {
    k.noise("bandpass", 1300, 290, 3.2, 0.3, 0.44, { flutter: 24, pink: true });
    bubbles(k, 5, 0.22, 230, 0.16, 0.04);
    sub(k, 112, 0.2, 0.3);
  },
  "live:fire": (k) => {
    puff(k, 1800, 640, 0.032, 0.32, 0, false, 1.4);
    k.noise("lowpass", 920, 2500, 0.7, 0.42, 0.48, { attack: 0.05, pink: true });
    crackle(k, 10, 0.38, 2800, 0.22);
  },
  "live:shot": (k) => {
    k.noise("highpass", 1800, 920, 0.8, 0.068, 0.62);
    sub(k, 255, 0.13, 0.44);
    whoosh(k, 3000, 900, 0.18, 0.16, 0.025, 1.8, true);
  },

  "roar:beast": (k) => {
    throat(k, 120, 70, 0.92, [380, 820, 1850], 0.22);
    sub(k, 82, 0.68, 0.3);
  },
  "roar:man": (k) => {
    throat(k, 190, 140, 0.34, [720, 1150, 2400], 0.2);
    throat(k, 230, 120, 0.46, [640, 1000], 0.18, 0.34);
  },
  "roar:devil": (k) => {
    throat(k, 74, 48, 1.25, [300, 700, 1450], 0.2);
    throat(k, 111, 67, 1.15, [520, 2100], 0.1, 0.05);
    k.tone("sine", 42, 33, 1.25, 0.34, { attack: 0.18, flutter: 7, lp: 260 });
  },

  "yelp:guard": (k) => {
    throat(k, 240, 175, 0.15, [700, 1200], 0.2);
    whoosh(k, 1100, 480, 0.11, 0.16, 0.02, 2.2, true);
  },
  // Upgraded yelp:wolf: breathy canine snarl + formant throat + airy fade (no bare triangles!)
  "yelp:wolf": (k) => {
    puff(k, 2200, 1100, 0.028, 0.34, 0, true, 2.2);
    throat(k, 420, 680, 0.09, [980, 2100], 0.22, 0);
    throat(k, 680, 340, 0.14, [820, 1720], 0.2, 0.075);
  },
  "yelp:beast": (k) => {
    throat(k, 150, 100, 0.2, [460, 950], 0.22);
    sub(k, 125, 0.14, 0.22, 0);
  },
  "die:small": (k) => {
    puff(k, 1800, 620, 0.03, 0.3, 0, true, 1.8);
    k.tone("triangle", 460, 72, 0.26, 0.22, { at: 0.015, lp: 1600 });
    k.noise("bandpass", 1350, 260, 1.1, 0.24, 0.32, { at: 0.02, pink: true });
  },
  // The long fall: a last cry, stone giving way, then the floor
  "die:boss": (k) => {
    throat(k, 150, 42, 1.65, [460, 980, 2000], 0.2);
    k.noise("lowpass", 1500, 62, 1, 2.0, 0.44, { attack: 0.45, flutter: 9, pink: true });
    for (let i = 0; i < 7; i++) metal(k, 1450 + i * 240, 0.28, 0.035, 0.2 + i * (0.21 - i * 0.012), 0.52);
    sub(k, 92, 1.05, 0.58, 1.25);
  },
  // Dedicated hero death cue (step > 0 means drowned/pit splash)
  "die:hero": (k, step) => {
    puff(k, 1600, 260, 0.06, 0.45, 0, true, 1.4);
    sub(k, 142, 0.72, 0.62, 0);
    k.noise("lowpass", 1350, 125, 1.1, 0.85, 0.44, { attack: 0.02, pink: true, wet: 0.35 });
    k.tone("triangle", 210, 52, 0.75, 0.2, { at: 0.04, lp: 850, wet: 0.32 });
    if (step > 0) {
      bubbles(k, 6, 0.42, 160, 0.16, 0.12);
    } else {
      sub(k, 96, 0.28, 0.44, 0.42);
      puff(k, 620, 180, 0.18, 0.3, 0.42, true, 1.2);
    }
  },
  // Boss death posture break (replaces swallowed postureBreak on dying)
  "boss:break": (k) => {
    k.noise("highpass", 2000, 600, 0.9, 0.11, 0.52);
    sub(k, 128, 0.58, 0.68);
    crackle(k, 6, 0.12, 2200, 0.26, 0.01);
    chord(k, "sine", [620, 660, 1320], 0.46, 0.05, { at: 0.02, lp: 3200, wet: 0.5 });
  },
  // Quiet luminous crackles after boss-death silence window
  "crack:boss": (k) => {
    k.noise("highpass", 3800, 6400, 1.6, 0.032, 0.18);
    k.tone("sine", 2400 + Math.random() * 800, 1700, 0.065, 0.075, { at: 0.005, lp: 4200, wet: 0.4 });
    puff(k, 2800, 1400, 0.055, 0.1, 0.012, true, 2.4);
  },
  // Minotaurus / Hannyabal refuse-to-die revive
  "boss:refuse": (k) => {
    puff(k, 1100, 260, 0.05, 0.42, 0, true, 1.6);
    sub(k, 118, 0.28, 0.58, 0);
    sub(k, 94, 0.36, 0.48, 0.21);
    throat(k, 115, 76, 0.56, [360, 820], 0.2, 0.06);
    k.noise("bandpass", 320, 1450, 2.0, 0.52, 0.32, { at: 0.12, attack: 0.25, pink: true });
  },
  "boss:rise": (k) => {
    k.noise("bandpass", 520, 1450, 1.8, 0.36, 0.32, { attack: 0.12, pink: true });
    throat(k, 88, 152, 0.46, [400, 940], 0.2, 0.03);
    sub(k, 108, 0.26, 0.38, 0.22);
  },

  "impact:flesh": (k) => {
    sub(k, 208, 0.13, 0.54);
    k.noise("lowpass", 1650, 270, 1, 0.095, 0.46, { pink: true });
    k.noise("highpass", 2400, 1600, 0.8, 0.026, 0.32);
  },
  "impact:steel": (k) => {
    k.noise("highpass", 3900, 2600, 0.9, 0.042, 0.44);
    metal(k, 1160, 0.22, 0.15, 0, 0.3);
    sub(k, 180, 0.09, 0.36);
  },
  "impact:kill": (k) => {
    sub(k, 178, 0.34, 0.66);
    k.noise("lowpass", 3000, 125, 1, 0.24, 0.52, { pink: true });
    crackle(k, 6, 0.09, 1950, 0.28);
    k.tone("sine", 1420, 380, 0.28, 0.09, { at: 0.04, lp: 2800, wet: 0.45 });
  },
  parry: (k) => {
    k.noise("highpass", 5400, 4200, 0.8, 0.028, 0.54);
    metal(k, 2060, 0.52, 0.2, 0, 0.52);
    k.tone("sine", 3090, 3075, 0.54, 0.1, { lp: 5200, wet: 0.45 });
    sub(k, 235, 0.1, 0.4);
  },
  stagger: (k) => {
    k.noise("highpass", 1650, 520, 0.8, 0.12, 0.56);
    sub(k, 130, 0.72, 0.7);
    crackle(k, 8, 0.14, 2150, 0.28);
    chord(k, "sine", [740, 784, 1568], 0.74, 0.052, { at: 0.03, lp: 3600, wet: 0.6 });
  },
  // The boom lands with the blow, and the air rushes out after it
  haki: (k) => {
    sub(k, 96, 0.96, 0.74, 0.02);
    k.noise("bandpass", 3600, 210, 2, 0.3, 0.32, { attack: 0.02, pink: true });
    k.tone("sawtooth", 56, 41, 0.86, 0.2, { at: 0.02, lp: 400, flutter: 19, drive: true });
    crackle(k, 14, 0.58, 3200, 0.22, 0.03);
  },
  "heal:charge": (k, step) => {
    const len = step > 0 ? step : 0.9;
    puff(k, 900, 1800, 0.05, 0.18, 0, true, 2.0);
    k.tone("sine", 220, 440, len, 0.14, { attack: len * 0.82, flutter: 8, lp: 1800 });
    k.tone("sine", 330, 660, len, 0.085, { attack: len * 0.82, lp: 2400, wet: 0.42 });
    k.noise("bandpass", 720, 2500, 4.2, len, 0.13, { attack: len * 0.78, pink: true });
  },
  // Upgraded heal:done: warm wooden chime/mallet taps + chord + soft shimmer tail
  "heal:done": (k) => {
    [659, 880, 1319].forEach((hz, i) => {
      const at = i * 0.045;
      puff(k, hz * 2.4, hz * 1.4, 0.022, 0.18, at, true, 2.6);
      k.tone("sine", hz, hz, 0.58, 0.14, { at, attack: 0.006, lp: 3800, wet: 0.58 });
    });
    sub(k, 132, 0.2, 0.28);
    whoosh(k, 2200, 4400, 0.36, 0.14, 0.06, 2.4, true);
  },
  // Cancellable Silk Soar charge (woody silk tension)
  "soar:charge": (k) => {
    puff(k, 800, 1900, 0.045, 0.22, 0, true, 2.0);
    k.tone("triangle", 155, 620, 0.72, 0.16, { attack: 0.26, lp: 1900 });
    k.tone("sine", 310, 1240, 0.72, 0.08, { attack: 0.36, lp: 2800, wet: 0.35 });
    k.noise("bandpass", 520, 3800, 2.4, 0.72, 0.18, { attack: 0.42, pink: true });
  },
  // Dedicated Silk Soar launch (replaces colliding spring + leap!)
  "soar:launch": (k) => {
    puff(k, 1200, 3800, 0.045, 0.44, 0, false, 1.8);
    sub(k, 185, 0.18, 0.48, 0);
    k.tone("triangle", 220, 880, 0.28, 0.24, { attack: 0.015, lp: 2600, wet: 0.3 });
    whoosh(k, 700, 4200, 0.38, 0.36, 0.01, 1.6, true);
    metal(k, 1180, 0.26, 0.08, 0.03, 0.45);
  },
  // Rubber charge-strike hold & ready chime
  "strike:charge": (k) => {
    puff(k, 600, 1300, 0.04, 0.18, 0, true, 2.0);
    k.tone("triangle", 145, 310, 0.65, 0.12, { attack: 0.22, lp: 1100, flutter: 11 });
    k.noise("bandpass", 420, 1600, 3.0, 0.65, 0.14, { attack: 0.28, pink: true });
  },
  "strike:ready": (k) => {
    woodTap(k, 780, 0.04, 0.22, 0);
    k.tone("sine", 1175, 1185, 0.24, 0.14, { at: 0.006, attack: 0.005, lp: 3800, wet: 0.42 });
    puff(k, 3200, 1900, 0.09, 0.14, 0.015, true, 2.6);
  },
  hurt: (k) => {
    sub(k, 168, 0.38, 0.66);
    k.noise("lowpass", 2400, 180, 1, 0.2, 0.54, { pink: true });
    chord(k, "triangle", [233, 247], 0.28, 0.11, { lp: 1200, drive: true });
  },
  // Upgraded lowhealth: warm blood-rush pink noise + double lub-dub heartbeat + low decay tail
  lowhealth: (k) => {
    k.noise("lowpass", 260, 95, 1.1, 0.34, 0.28, { attack: 0.03, pink: true });
    for (const [at, v] of [[0, 0.52], [0.17, 0.36]] as const) {
      k.tone("sine", 78, 42, 0.14, v, { at, attack: 0.012, lp: 320 });
      k.tone("triangle", 152, 82, 0.085, v * 0.26, { at, attack: 0.008, lp: 480 });
      puff(k, 340, 140, 0.055, v * 0.24, at, true, 1.4);
    }
  },
  // Synthesized Impel Down Red Alert prison bell/horn (replaces alert.mp3 sample!)
  alert: (k) => {
    for (const at of [0, 0.42]) {
      k.noise("highpass", 2400, 1200, 1.4, 0.035, 0.34, { at });
      metal(k, 440, 0.38, 0.14, at, 0.48);
      chord(k, "sawtooth", [220, 311.1, 440], 0.36, 0.08, { at, attack: 0.02, lp: 1250, drive: true, wet: 0.52 });
      k.noise("bandpass", 680, 380, 2.2, 0.32, 0.18, { at: at + 0.02, pink: true });
    }
  },
  card: (k) => {
    sub(k, 110, 0.88, 0.66);
    k.noise("lowpass", 2800, 95, 1, 0.48, 0.4, { pink: true });
    chord(k, "sawtooth", [73.4, 110, 146.8, 155.6], 1.6, 0.072, { attack: 0.06, lp: 1250, wet: 0.46 });
    k.noise("highpass", 4800, 6600, 0.8, 1.3, 0.09, { attack: 0.015 });
  },
  gate: (k) => {
    k.noise("bandpass", 480, 260, 3.8, 0.48, 0.44, { attack: 0.07, flutter: 26, pink: true });
    metal(k, 220, 0.48, 0.1, 0.05, 0.36);
    sub(k, 120, 0.48, 0.62, 0.44);
    k.noise("lowpass", 1900, 150, 1, 0.28, 0.44, { at: 0.44, pink: true });
  },
  "victory:boss": (k) => {
    [[294, 0], [370, 0.16], [440, 0.32], [587, 0.56]].forEach(([hz, at], i) => {
      puff(k, hz * 2.2, hz * 1.4, 0.026, 0.14, at, true, 2.4);
      chord(k, "triangle", [hz, hz * 1.004], i === 3 ? 1.4 : 0.34, 0.125, { at, attack: 0.018, lp: 2800, wet: 0.52 });
    });
    chord(k, "sawtooth", [147, 220], 1.4, 0.048, { at: 0.56, lp: 860, attack: 0.1 });
    sub(k, 100, 0.58, 0.38, 0.56);
  },

  // ---- Missing gameplay foley (rank 0, close & woody) ----
  "foley:wallSlide": (k) => {
    puff(k, 1400, 950, 0.04, 0.14, 0, true, 2.0);
    k.noise("bandpass", 1150, 920, 2.4, 1.2, 0.16, { attack: 0.05, pink: true });
    k.noise("lowpass", 420, 280, 1.2, 1.2, 0.12, { attack: 0.06, pink: true });
  },
  "foley:skid": (k) => {
    puff(k, 2100, 920, 0.032, 0.28, 0, false, 1.8);
    k.tone("triangle", 280, 140, 0.095, 0.14, { lp: 900 });
    k.noise("bandpass", 1350, 520, 2.0, 0.135, 0.26, { at: 0.012, pink: true });
  },
  "foley:crumbleTick": (k) => {
    woodTap(k, 420, 0.04, 0.22, 0);
    puff(k, 2200, 950, 0.045, 0.2, 0.008, true, 2.4);
    k.tone("sine", 145, 92, 0.055, 0.16, { at: 0.004, lp: 560 });
  },
  "foley:crumbleBreak": (k) => {
    puff(k, 1800, 420, 0.04, 0.38, 0, false, 1.5);
    sub(k, 138, 0.22, 0.44, 0);
    k.noise("bandpass", 1100, 260, 1.4, 0.24, 0.36, { at: 0.015, pink: true });
    woodTap(k, 360, 0.06, 0.2, 0.045);
  },
  "foley:flip": (k) => {
    k.noise("highpass", 2800, 1500, 1.6, 0.022, 0.24, { at: 0 });
    woodTap(k, 520, 0.055, 0.22, 0.008);
    k.noise("bandpass", 1450, 680, 2.6, 0.085, 0.16, { at: 0.02, pink: true });
  },
  "foley:updraft": (k) => {
    puff(k, 520, 1300, 0.08, 0.14, 0, true, 1.8);
    k.noise("bandpass", 620, 1450, 1.8, 1.1, 0.18, { attack: 0.1, pink: true });
    k.tone("sine", 180, 240, 1.1, 0.045, { attack: 0.15, lp: 650, vib: [4, 18] });
  },
  "foley:bossStep": (k) => {
    puff(k, 1400, 480, 0.03, 0.26, 0, true, 1.8);
    sub(k, 96, 0.16, 0.46, 0);
    k.noise("lowpass", 620, 190, 1.2, 0.14, 0.28, { at: 0.01, pink: true });
  },
  "foley:hazardCrack": (k) => {
    k.noise("highpass", 3100, 1400, 1.8, 0.028, 0.28, { at: 0 });
    sub(k, 142, 0.14, 0.32, 0.01);
    k.noise("bandpass", 1600, 480, 2.0, 0.13, 0.24, { at: 0.02, pink: true });
  },
  "foley:spikeSnap": (k) => {
    k.noise("highpass", 3600, 2100, 1.5, 0.024, 0.26, { at: 0 });
    metal(k, 940, 0.09, 0.12, 0.004, 0.18);
    puff(k, 1800, 720, 0.06, 0.14, 0.015, true, 2.2);
  },
  "foley:crate": (k) => {
    // Wooden crate smash (contact splinter + hollow wood pop + tumbling shard tail)
    k.noise("bandpass", 2400, 920, 1.8, 0.032, 0.46, { at: 0 });
    woodTap(k, 290, 0.09, 0.42, 0);
    sub(k, 148, 0.12, 0.34, 0.004);
    woodTap(k, 460, 0.065, 0.22, 0.035);
    k.noise("bandpass", 1300, 360, 1.5, 0.16, 0.32, { at: 0.018, pink: true });
  },
  "foley:lever": (k) => {
    // Crisp ~165 ms mechanical ratchet + iron latch clunk (replaces 861 ms portcullis on switches)
    k.noise("highpass", 3200, 1800, 1.8, 0.022, 0.28, { at: 0 });
    woodTap(k, 580, 0.045, 0.24, 0.008);
    metal(k, 740, 0.1, 0.11, 0.048, 0.06);
    sub(k, 145, 0.075, 0.24, 0.052);
  },

  // ---- Lightweight woody/parchment UI & dialogue cues ----
  "ui:tick": (k) => {
    puff(k, 2100, 1200, 0.016, 0.14, 0, true, 2.2);
    k.tone("triangle", 640, 480, 0.028, 0.11, { lp: 1800 });
    puff(k, 1100, 620, 0.032, 0.07, 0.01, true, 1.8);
  },
  "ui:confirm": (k) => {
    woodTap(k, 480, 0.05, 0.18, 0);
    k.tone("sine", 784, 790, 0.095, 0.12, { at: 0.018, lp: 2800, wet: 0.28 });
    puff(k, 1800, 900, 0.05, 0.09, 0.012, true, 2.0);
  },
  "ui:equip": (k, _step, opts) => {
    const base =
      opts.crest === "Ice" ? 660 : opts.crest === "Flame" ? 370 : opts.crest === "Light" ? 740 : opts.crest === "Dark" ? 247 : 440;
    woodTap(k, base * 0.9, 0.06, 0.2, 0);
    chord(k, "triangle", [base, base * 1.5, base * 2], 0.22, 0.08, { at: 0.015, attack: 0.01, lp: 2800, wet: 0.42 });
    whoosh(k, 1200, 2600, 0.16, 0.11, 0.02, 2.2, true);
  },
  "ui:page": (k) => {
    puff(k, 1600, 2800, 0.038, 0.13, 0, true, 1.6);
    k.noise("bandpass", 1100, 680, 1.5, 0.068, 0.11, { at: 0.012, pink: true });
    k.tone("sine", 340, 270, 0.04, 0.06, { at: 0.005, lp: 900 });
  },
  "ui:voice": (k, step) => {
    const hz = step > 60 ? step : 260;
    puff(k, hz * 3.8, hz * 2.2, 0.02, 0.11, 0, true, 2.4);
    k.tone("triangle", hz, hz * 1.07, 0.052, 0.11, { attack: 0.006, lp: hz * 3.4, wet: 0.16 });
    k.noise("bandpass", hz * 2.5, hz * 1.6, 3.0, 0.045, 0.06, { at: 0.01, pink: true });
  },
};

/** Level trims so wind-ups, strikes, and hits read cleanly over score. */
function trim(n: Voice) {
  if (n === "wind:sweep") return 2.3;
  if (n === "wind:spin") return 1.8;
  if (n === "wind:command" || n === "wind:bash" || n === "wind:shoot") return 1.38;
  if (n === "wind:slide") return 1.65;
  if (n === "wind:rise") return 1.18;
  if (n === "wind:overhead") return 1.4;
  if (n === "strike:Ice") return 1.65;
  if (n === "strike:Light") return 1.85;
  if (n.startsWith("strike:")) return n === "strike:Gear 5" ? 2.0 : 1.7;
  if (n.startsWith("impact:")) return 1.75;
  if (n.startsWith("ui:")) return 0.9;
  if (n.startsWith("foley:")) return 1.0;
  return n.startsWith("live:") ? 1.45 : 1;
}

/** Musical/chord voices keep subtle pitch jitter so harmony stays true while never repeating identically. */
const isTonal = (n: Voice) =>
  n === "heal:done" || n === "victory:boss" || n === "card" || n === "wind:cast" || n === "strike:ready" || n === "ui:equip" || n === "ui:voice";

/** Voices that can be stopped early (charges, continuous loops, hero death). */
const isCancellable = (n: Voice) =>
  n === "heal:charge" ||
  n === "soar:charge" ||
  n === "strike:charge" ||
  n === "foley:wallSlide" ||
  n === "foley:updraft" ||
  n === "die:hero";

/** Which voices outrank others when the room is full. */
const rank = (n: Voice) =>
  /^(card|die:boss|die:hero|boss:refuse|boss:break|victory|haki|parry|stagger|hurt|alert)/.test(n)
    ? 3
    : /^(wind|roar|lowhealth|soar:launch)/.test(n)
      ? 2
      : /^(yelp|strike|foley|crack)/.test(n)
        ? 0
        : 1;

export function voices(ctx: AudioContext, out: AudioNode = ctx.destination, onDuck?: DuckFn): Play {
  // duck -> compressor -> soft ceiling -> level -> out (guaranteed below -1 dBFS even with 10 cues at once)
  const duck = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 8;
  comp.ratio.value = 6;
  comp.attack.value = 0.002;
  comp.release.value = 0.13;
  const ceiling = ctx.createWaveShaper();
  const curve = new Float32Array(1025);
  const knee = 0.58;
  const maxOut = 0.85;
  const span = maxOut - knee;
  for (let i = 0; i < curve.length; i++) {
    const x = i / 512 - 1;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < knee ? a : knee + span * Math.tanh((a - knee) / span));
  }
  ceiling.curve = curve;
  ceiling.oversample = "2x";
  const level = ctx.createGain();
  level.gain.value = 0.82;
  duck.connect(comp).connect(ceiling).connect(level).connect(out);

  // Close woody stone-hall early tail
  const hall = ctx.createGain();
  const delay = ctx.createDelay(0.3);
  delay.delayTime.value = 0.074;
  const damp = ctx.createBiquadFilter();
  damp.type = "lowpass";
  damp.frequency.value = 2300;
  const back = ctx.createGain();
  back.gain.value = 0.3;
  hall.connect(delay).connect(damp).connect(back).connect(delay);
  damp.connect(duck);

  const bufLen = ctx.sampleRate * 2;
  const white = ctx.createBuffer(1, bufLen, ctx.sampleRate);
  const pink = ctx.createBuffer(1, bufLen, ctx.sampleRate);
  const wd = white.getChannelData(0);
  const pd = pink.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < bufLen; i++) {
    const n = (wd[i] = Math.random() * 2 - 1);
    b0 = 0.99765 * b0 + n * 0.099046;
    b1 = 0.963 * b1 + n * 0.2965164;
    b2 = 0.57 * b2 + n * 1.0526913;
    pd[i] = (b0 + b1 + b2 + n * 0.1848) * 0.22;
  }

  const drive = new Float32Array(257);
  for (let i = 0; i < drive.length; i++) drive[i] = Math.tanh(2.5 * (i / 128 - 1)) / Math.tanh(2.5);

  type LiveVoice = {
    name: Voice;
    rank: number;
    end: number;
    gain: GainNode;
    stop: (fadeSec?: number) => void;
  };
  const live: LiveVoice[] = [];
  const activeByName = new Map<Voice, LiveVoice>();
  const last = new Map<Voice, number>();
  const rr = new Map<string, number>();

  function triggerDuck(name: Voice) {
    if (!onDuck) return;
    if (name === "die:hero") onDuck(0.18, 0.35, 0.55);
    else if (
      name === "parry" ||
      name === "stagger" ||
      name === "boss:break" ||
      name === "boss:refuse" ||
      name === "hurt" ||
      name === "haki" ||
      name === "card" ||
      name.startsWith("roar:")
    ) {
      onDuck(0.46, 0.11, 0.25);
    } else if (name.startsWith("impact:") || name.startsWith("strong:") || name.startsWith("cast:") || name === "live:heavy") {
      onDuck(0.65, 0.09, 0.22);
    } else if (name.startsWith("strike:")) {
      onDuck(0.76, 0.08, 0.18);
    }
  }

  function build(name: Voice, opts: VoiceOpts): LiveVoice {
    // Micro-timing jitter (0..5 ms) + per-take level jitter (+-1.3 dB) + pitch & filter jitter
    const timingJit = Math.random() * 0.005;
    const t = ctx.currentTime + 0.003 + timingJit;
    const levelJit = 0.87 + Math.random() * 0.26;
    const rrKey = name.startsWith("strike:") ? "strike" : name.startsWith("impact:") ? "impact" : name;
    const rrIdx = ((rr.get(rrKey) ?? 0) + 1) % 3;
    rr.set(rrKey, rrIdx);
    const rrSemi = isTonal(name) ? 0 : (rrIdx - 1) * 0.22;
    const pitchSemi = (isTonal(name) ? (Math.random() - 0.5) * 0.28 : (Math.random() - 0.5) * 0.85) + rrSemi;
    const j = 2 ** (pitchSemi / 12);
    const fltJit = 0.91 + Math.random() * 0.18;

    const group = ctx.createGain();
    const near = clamp(opts.near ?? 1, 0, 1);
    group.gain.value = (0.3 + 0.7 * near) * trim(name) * levelJit;
    const pan = ctx.createStereoPanner();
    pan.pan.value = clamp(opts.pan ?? 0, -0.85, 0.85);
    const air = ctx.createBiquadFilter();
    air.type = "lowpass";
    air.frequency.value = 2200 + 13800 * near * near;
    group.connect(air).connect(pan).connect(duck);
    const made: AudioNode[] = [group, air, pan];
    const sources: AudioScheduledSourceNode[] = [];
    let pending = 0;
    let end = t;
    let cleaned = false;

    function cleanup() {
      if (cleaned) return;
      cleaned = true;
      for (const n of made) {
        try {
          n.disconnect();
        } catch {}
      }
      if (activeByName.get(name) === handle) activeByName.delete(name);
    }

    function run(src: AudioScheduledSourceNode, from: number, stopAt: number, offset?: number) {
      pending++;
      sources.push(src);
      end = Math.max(end, stopAt);
      src.onended = () => {
        if (--pending <= 0) cleanup();
      };
      if (offset === undefined) src.start(from);
      else (src as AudioBufferSourceNode).start(from, offset);
      src.stop(stopAt);
    }

    function shape(source: AudioNode, len: number, vol: number, o: Shape) {
      const layerLag = o.at ? o.at + (Math.random() - 0.5) * 0.004 : 0;
      const at = Math.max(t, t + layerLag);
      const gain = ctx.createGain();
      const attack = Math.min(o.attack ?? 0.004, len * 0.88);
      const v = vol * (0.94 + Math.random() * 0.12);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(v, at + attack);
      gain.gain.exponentialRampToValueAtTime(0.0008, at + len);
      gain.gain.linearRampToValueAtTime(0, at + len + 0.008);
      let tail: AudioNode = gain;
      source.connect(gain);
      if (o.flutter) {
        const am = ctx.createGain();
        am.gain.value = 0.56;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = o.flutter * (0.95 + Math.random() * 0.1);
        const depth = ctx.createGain();
        depth.gain.value = 0.44;
        lfo.connect(depth).connect(am.gain);
        run(lfo, at, at + len + 0.02);
        gain.connect(am);
        made.push(am, lfo, depth);
        tail = am;
      }
      tail.connect(group);
      if (o.wet) {
        const send = ctx.createGain();
        send.gain.value = o.wet;
        tail.connect(send).connect(hall);
        made.push(send);
      }
      made.push(gain, source);
    }

    const kit: Kit = {
      tone(type, from, to, len, vol, o = {}) {
        const layerLag = o.at ? o.at + (Math.random() - 0.5) * 0.004 : 0;
        const at = Math.max(t, t + layerLag);
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(24, from * j), at);
        if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(24, to * j), at + len);
        if (o.vib) {
          const lfo = ctx.createOscillator();
          lfo.frequency.value = o.vib[0] * (0.95 + Math.random() * 0.1);
          const depth = ctx.createGain();
          depth.gain.value = o.vib[1];
          lfo.connect(depth).connect(osc.frequency);
          run(lfo, at, at + len + 0.02);
          made.push(lfo, depth);
        }
        let source: AudioNode = osc;
        if (o.drive) {
          const sh = ctx.createWaveShaper();
          sh.curve = drive;
          source.connect(sh);
          made.push(osc);
          source = sh;
        }
        // Always warm-filter oscillators so no harsh raw buzz ever escapes
        const defaultLp = type === "sawtooth" || type === "square" ? 3200 : type === "triangle" ? 4800 : 6200;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = Math.min(14000, (o.lp ?? defaultLp) * fltJit);
        source.connect(lp);
        made.push(source);
        source = lp;
        run(osc, at, at + len + 0.02);
        shape(source, len, vol, o);
      },
      noise(type, from, to, q, len, vol, o = {}) {
        const layerLag = o.at ? o.at + (Math.random() - 0.5) * 0.004 : 0;
        const at = Math.max(t, t + layerLag);
        const src = ctx.createBufferSource();
        src.buffer = o.pink ? pink : white;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.Q.value = q;
        filter.frequency.setValueAtTime(Math.max(40, from * j * fltJit), at);
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, to * j * fltJit), at + len);
        src.connect(filter);
        made.push(src);
        run(src, at, at + len + 0.02, Math.random() * 1.8);
        shape(filter, len, vol, o);
      },
    };

    const step = opts.step ?? 0;
    const [family, subName] = name.split(":") as [string, string];
    if (family === "wind") {
      winds[subName as Exclude<Clip, "roar" | "swoop">](kit, step, opts);
    } else if (family === "strike" && subName in strikes) {
      strikes[subName as Crest](kit, 1 + Math.min(step, 3) * 0.14);
      if (step >= 2) sub(kit, 150, 0.2, 0.4, 0.035);
    } else if (family === "strong" && subName in strongs) {
      strongs[subName as Crest](kit);
    } else if (family === "cast" && subName in casts) {
      casts[subName as Crest](kit);
    } else if (name !== "silence") {
      recipes[name as keyof typeof recipes]?.(kit, step, opts);
    }

    const handle: LiveVoice = {
      name,
      rank: rank(name),
      end,
      gain: group,
      stop(fadeSec = 0.025) {
        if (cleaned) return;
        const now = ctx.currentTime;
        const fade = Math.max(0.01, fadeSec);
        try {
          group.gain.cancelScheduledValues(now);
          group.gain.setTargetAtTime(0.0001, now, fade / 3);
        } catch {}
        for (const s of sources) {
          try {
            s.stop(now + fade + 0.02);
          } catch {}
        }
      },
    };
    return handle;
  }

  function stopVoice(name: Voice, fadeSec = 0.025) {
    const h = activeByName.get(name);
    if (!h) return;
    activeByName.delete(name);
    h.stop(fadeSec);
  }

  function stopAllLoops() {
    for (const key of ["heal:charge", "soar:charge", "strike:charge", "foley:wallSlide", "foley:updraft", "die:hero"] as const) {
      stopVoice(key, 0.025);
    }
  }

  const play: Play = (name, opts = {}) => {
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;
    if (name === "silence") {
      duck.gain.cancelScheduledValues(now);
      duck.gain.setTargetAtTime(0.04, now, 0.015);
      duck.gain.setTargetAtTime(1, now + 0.45, 0.16);
      return;
    }
    const minGap = name === "ui:voice" ? 0.14 : name.startsWith("ui:") ? 0.03 : 0.032;
    if (now - (last.get(name) ?? -1) < minGap) return;
    last.set(name, now);

    if (isCancellable(name)) stopVoice(name, 0.018);

    // UI cues bypass combat voice stealing so menus never drop out or steal combat voices
    const isUi = name.startsWith("ui:");
    if (!isUi) {
      for (let i = live.length - 1; i >= 0; i--) if (live[i].end < now) live.splice(i, 1);
      if (live.length >= MAX_VOICES) {
        let worst = 0;
        for (let i = 1; i < live.length; i++) if (live[i].rank < live[worst].rank) worst = i;
        if (live[worst].rank > rank(name)) return;
        live[worst].stop(0.015);
        live.splice(worst, 1);
      }
    }

    const built = build(name, opts);
    if (!isUi) live.push(built);
    if (isCancellable(name)) activeByName.set(name, built);
    triggerDuck(name);
  };

  play.stop = stopVoice;
  play.stopAllLoops = stopAllLoops;
  return play;
}

// ---- The game side: turns the sim's cues and foe states into voices. ----

const roarOf = (kind: Kind): Voice => (kind === "venom" || kind === "demon" ? "roar:devil" : kind === "hanny" ? "roar:man" : "roar:beast");
const yelpOf = (kind: Kind): Voice =>
  kind === "guard" || kind === "shield" || kind === "axe" || kind === "hanny"
    ? "yelp:guard"
    : kind === "wolf" || kind === "white"
      ? "yelp:wolf"
      : "yelp:beast";

const speakerPitch: Record<Speaker, number> = {
  luffy: 290,
  buggy: 315,
  three: 268,
  bon: 365,
  inazuma: 248,
  iva: 332,
  jinbe: 138,
  magellan: 114,
  hanny: 236,
  teach: 124,
  guard: 214,
};

function releaseOf(e: Foe, clip: Clip): Voice | undefined {
  if (clip === "roar" || clip === "howl") return undefined;
  if (clip === "swoop") return "live:light";
  if (clip === "shoot") return "live:shot";
  if (clip === "charge") return "live:charge";
  if (e.kind === "venom" || e.kind === "demon") return "live:venom";
  if (e.kind === "hanny" && (clip === "spin" || clip === "plunge")) return "live:fire";
  return e.boss || clip === "overhead" || clip === "bash" ? "live:heavy" : "live:light";
}

function willRefuseDeath(e: Foe) {
  return e.boss && ((e.kind === "bull" && !e.rose) || (e.kind === "hanny" && e.rose <= 1));
}

/**
 * Call `cue` from `g.cue` (true means it was voiced, so skip the old bank) and `watch` after every
 * `g.step` for the things the sim never announces: wind-ups, releases, cards, deaths, heartbeats,
 * cancellable charges, environmental foley, and dialogue blips.
 */
export function combatAudio(play: Play) {
  const seen = new Map<string, string>();
  const bossSteps = new Map<string, number>();
  const crumbleStage = new Map<object, number>();
  const flipStates = new Map<object, string>();
  const hazPhasePrev = new Map<object, number>();
  const spikeStates = new Map<object, string>();
  let owner: Run | undefined;
  let card = -1;
  let beat = 0;
  let charging = false;
  let soarCharging = false;
  let strikeCharging = false;
  let strikeReadyPlayed = false;
  let wallSliding = false;
  let wallSlideRenew = 0;
  let inUpdraft = false;
  let updraftRenew = 0;
  let wasHeroDying = false;
  let wasInArena = false;
  let prevSprint = false;
  let prevDashDir = 0;
  let soarLaunchTick = -1;
  /** A keeper part way through dying (sim-clock driven, never wall-clock setTimeout). */
  let falling: { id: string; diePlayed: boolean } | undefined;
  /** Tale voice blip / page turn tracking. */
  let lastTaleId = "";
  let lastTaleBeat = -1;
  let lastTaleChars = 0;
  let lastBlipAt = -1;

  const at = (e: Foe, g: Run): VoiceOpts => ({
    pan: (e.x - g.x) / 520,
    near: 1 - Math.max(0, Math.abs(e.x - g.x) - 160) / 800,
  });
  const atPos = (x: number, y: number, g: Run): VoiceOpts => {
    const dist = Math.hypot(x - g.x, y - g.y);
    return { pan: (x - g.x) / 520, near: clamp(1 - Math.max(0, dist - 140) / 700, 0, 1) };
  };

  function silenceLoops() {
    play.stopAllLoops?.();
    charging = false;
    soarCharging = false;
    strikeCharging = false;
    wallSliding = false;
    inUpdraft = false;
  }

  function cue(name: Cue | "alert", g: Run): boolean {
    switch (name) {
      case "alert":
        play("alert");
        return true;
      case "telegraph":
      case "bossAttack":
        return true;
      case "soarCharge":
        soarCharging = true;
        play("soar:charge");
        return true;
      case "spring":
        // Silk Soar fires spring + leap on launch tick; play one unified soar:launch voice instead
        if (g.soar > 0.55) {
          soarLaunchTick = g.tickCount;
          if (soarCharging) {
            play.stop?.("soar:charge", 0.02);
            soarCharging = false;
          }
          play("soar:launch");
          return true;
        }
        return false;
      case "leap":
        if (soarLaunchTick === g.tickCount) return true;
        return false;
      case "slash": {
        if (g.lastStrike === g.time && g.swing > 0.17) {
          if (g.strong) play(`strong:${g.crest}`);
          else play(`strike:${g.crest}`, { step: g.combo });
        } else if (g.flurry > 0) play(`strike:${g.crest}`, { near: 0.7 });
        return true;
      }
      case "hit": {
        let voiced = false;
        let dyingBoss: Foe | undefined;
        for (const e of g.enemies) {
          if (e.act === "dying" && e.boss) dyingBoss = e;
          if (e.hitAt !== g.time) continue;
          voiced = true;
          const o = at(e, g);
          if (e.hp <= 0) {
            if (willRefuseDeath(e)) {
              // Boss will revive via refuse(): avoid misleading kill sting!
              play("impact:flesh", o);
            } else {
              play("impact:kill", o);
              if (!e.boss) play("die:small", o);
            }
          } else {
            play(e.kind === "shield" || e.kind === "axe" ? "impact:steel" : "impact:flesh", o);
            if (Math.random() < (e.boss ? 0.14 : 0.6)) play(yelpOf(e.kind), o);
          }
        }
        if (voiced) return true;
        // Boss death crackles: keep silent during the 480 ms silence window, then play quiet crack:boss
        if (dyingBoss) {
          if (dyingBoss.clock >= 0.48) play("crack:boss", at(dyingBoss, g));
          return true;
        }
        // Crate smash (no enemy hit this tick, no dying boss)
        play("foley:crate");
        return true;
      }
      case "parryPerfect":
        play("parry");
        return true;
      case "postureBreak":
        if (g.enemies.some((e) => e.act === "dying" && e.boss)) play("boss:break");
        else if (g.enemies.some((e) => e.act === "stagger" || e.act === "stun")) play("stagger");
        return true;
      case "hurt":
        if (g.hp <= 0) {
          wasHeroDying = true;
          silenceLoops();
          play("die:hero", { step: g.drowned ? 1 : 0 });
        } else {
          play("hurt");
        }
        return true;
      case "cast":
        play(`cast:${g.crest}`);
        return true;
      case "heal":
        if (charging) {
          play.stop?.("heal:charge", 0.02);
          charging = false;
        }
        play("heal:done");
        return true;
      case "shutter":
        // Switches (West/East/Lift before arena starts) get crisp mechanical lever; arenas get portcullis gate
        if (!g.activeArena && !wasInArena) play("foley:lever");
        else play("gate");
        return true;
      case "slam":
        if (g.burstAt !== g.time) return false;
        play("haki");
        return true;
      case "roar": {
        const e = g.enemies.find((f) => f.beat === "live" && (f.act === "roar" || f.act === "howl"));
        if (!e) return false;
        play(e.act === "howl" ? "wind:howl" : roarOf(e.kind), at(e, g));
        return true;
      }
      default:
        return false;
    }
  }

  function watch(g: Run) {
    if (g !== owner) {
      silenceLoops();
      owner = g;
      seen.clear();
      bossSteps.clear();
      crumbleStage.clear();
      flipStates.clear();
      hazPhasePrev.clear();
      spikeStates.clear();
      card = g.card?.at ?? -1;
      falling = undefined;
      wasHeroDying = g.dying > 0;
      wasInArena = Boolean(g.activeArena);
      prevSprint = g.sprint;
      prevDashDir = g.dashDir;
      lastTaleId = "";
      lastTaleBeat = -1;
      lastTaleChars = 0;
    }

    // Stop hero death tail cleanly on respawn
    if (wasHeroDying && g.dying <= 0) {
      wasHeroDying = false;
      play.stop?.("die:hero", 0.03);
    }

    // Tale dialogue blips and page turns
    if (g.tale) {
      silenceLoops();
      const t = g.tale;
      const b = t.scene.beats[t.beat];
      if (t.id !== lastTaleId || t.beat !== lastTaleBeat) {
        if (lastTaleId === t.id && lastTaleBeat >= 0) play("ui:page");
        lastTaleId = t.id;
        lastTaleBeat = t.beat;
        lastTaleChars = 0;
      }
      if (!g.taleCalm && b && b.who) {
        const shown = Math.min(b.text.length, lettersShown(t, false));
        if (shown > lastTaleChars && shown < b.text.length) {
          const ch = b.text[shown - 1];
          if (ch && /[a-z0-9]/i.test(ch) && g.taleTime - lastBlipAt >= 0.165) {
            lastBlipAt = g.taleTime;
            play("ui:voice", { step: speakerPitch[b.who] ?? 240 });
          }
        }
        lastTaleChars = shown;
      }
      wasInArena = Boolean(g.activeArena);
      return;
    } else if (lastTaleId) {
      lastTaleId = "";
      lastTaleBeat = -1;
      lastTaleChars = 0;
    }

    // Boss death simulation-clock progression (replaces wall-clock setTimeout!)
    if (falling) {
      const dyingFoe = g.enemies.find((e) => e.id === falling!.id);
      if (!dyingFoe || dyingFoe.beat === "rest") {
        falling = undefined;
        if (g.hp > 0) play("victory:boss");
      } else if (!falling.diePlayed && dyingFoe.clock >= 0.52) {
        falling.diePlayed = true;
        play("die:boss", at(dyingFoe, g));
      }
    }

    // Foe state transitions & boss footsteps
    for (const e of g.enemies) {
      const far = Math.abs(e.x - g.x);
      // Heavy boss footsteps on stride % 110
      if (e.boss && e.hp > 0 && e.act !== "dying" && far < 850 && e.y >= e.base.y - 2) {
        const stepBucket = Math.floor(e.stride / 110);
        const prevStep = bossSteps.get(e.id);
        if (prevStep !== undefined && stepBucket > prevStep) {
          play("foley:bossStep", at(e, g));
        }
        bossSteps.set(e.id, stepBucket);
      }

      const now = e.act + "/" + e.beat;
      const was = seen.get(e.id);
      if (now === was) continue;
      seen.set(e.id, now);
      const o = at(e, g);
      if (far > 900) continue;
      if (e.act === "intro") {
        if (g.card && g.card.at !== card) {
          card = g.card.at;
          play("card");
        } else play(roarOf(e.kind), o);
        continue;
      }
      if (e.act === "dying") {
        if (e.boss && !was?.startsWith("dying")) {
          falling = { id: e.id, diePlayed: false };
          play("silence");
        }
        continue;
      }
      if (e.act === "down" && e.boss && e.rose > 0 && !was?.startsWith("down")) {
        play("boss:refuse", o);
        continue;
      }
      if (e.act === "rise" && e.boss && !was?.startsWith("rise")) {
        play("boss:rise", o);
        continue;
      }
      if (e.act === "notice") {
        play(yelpOf(e.kind), o);
        continue;
      }
      const move = moveOf(e);
      if (!move || move.clip === "roar") continue;
      if (e.beat === "wind" && move.clip !== "swoop") play(`wind:${move.clip}`, o);
      else if (e.beat === "live") {
        const release = releaseOf(e, move.clip);
        if (release) play(release, o);
      }
    }

    // Cancellable Heal charge
    const focusing = g.focus > 0;
    if (focusing && !charging) play("heal:charge", { step: g.healTime });
    else if (!focusing && charging) play.stop?.("heal:charge", 0.025);
    charging = focusing;

    // Cancellable Silk Soar charge
    if (soarCharging && g.soarCharge <= 0 && g.soar <= 0) {
      play.stop?.("soar:charge", 0.025);
      soarCharging = false;
    }

    // Cancellable Charge-strike hold (>0.24s) & ready chime (>=0.54s)
    const ch = g.charge > 0.24;
    if (ch && !strikeCharging) {
      play("strike:charge");
      strikeReadyPlayed = false;
    } else if (!ch && strikeCharging) {
      play.stop?.("strike:charge", 0.025);
      strikeReadyPlayed = false;
    }
    if (ch && !strikeReadyPlayed && g.charge >= 0.54) {
      strikeReadyPlayed = true;
      play("strike:ready");
    }
    strikeCharging = ch;

    // Wall-slide continuous scrape (rank 0, stops on exit)
    const sliding = g.wallDir !== 0 && g.has("Climb") && !g.onGround && g.vy > 45 && !g.soar && g.dash <= 0;
    if (sliding && (!wallSliding || g.time >= wallSlideRenew)) {
      play("foley:wallSlide", { pan: g.wallDir * 0.25, near: clamp(g.vy / 260, 0.35, 1) });
      wallSlideRenew = g.time + 0.95;
    } else if (!sliding && wallSliding) {
      play.stop?.("foley:wallSlide", 0.035);
    }
    wallSliding = sliding;

    // Sprint reversal skid on ground
    if (prevSprint && g.onGround && g.sprint && g.dashDir !== prevDashDir && prevDashDir !== 0) {
      play("foley:skid");
    }
    prevSprint = g.sprint;
    prevDashDir = g.dashDir;

    // Updraft wind rush (rank 0, stops cleanly on exit)
    if (g.inUpdraft && (!inUpdraft || g.time >= updraftRenew)) {
      play("foley:updraft", { near: 0.85 });
      updraftRenew = g.time + 0.9;
    } else if (!g.inUpdraft && inUpdraft) {
      play.stop?.("foley:updraft", 0.05);
    }
    inUpdraft = g.inUpdraft;

    // Nearby crumble & flip platforms (rank 0, proximity-attenuated)
    for (const p of g.platforms) {
      if (p.kind !== "crumble" && p.kind !== "flip") continue;
      const cx = p.x + p.w * 0.5;
      const dist = Math.hypot(cx - g.x, p.y - g.y);
      if (dist > 560) continue;
      if (p.kind === "crumble") {
        const prev = crumbleStage.get(p) ?? 0;
        let stage = 0;
        if (p.timer !== undefined) {
          stage = p.timer <= 0 ? 4 : p.timer < 0.22 ? 3 : p.timer < 0.44 ? 2 : 1;
        }
        if (stage > prev) {
          const o = atPos(cx, p.y, g);
          if (stage === 4) play("foley:crumbleBreak", o);
          else play("foley:crumbleTick", o);
        }
        crumbleStage.set(p, stage);
      } else if (p.kind === "flip") {
        const st = flipState(p, g.time);
        const prev = flipStates.get(p);
        if (prev && prev !== st && (st === "gone" || st === "solid")) {
          const o = atPos(cx, p.y, g);
          if ((o.near ?? 0) > 0.25) play("foley:flip", o);
        }
        flipStates.set(p, st);
      }
    }

    // Nearby icicles, boulders & retracting spikes (capped to closest active events, rank 0)
    for (const h of world.hazards) {
      if (h.type !== "icicle" && h.type !== "boulder" && h.type !== "retract") continue;
      if (Math.abs(h.x - g.x) > 480 || Math.abs(h.y - g.y) > 480) continue;
      const o = atPos(h.x, h.y, g);
      if ((o.near ?? 0) <= 0.18) continue;
      if (h.type === "retract") {
        const st = retractState(h, g.time);
        const prev = spikeStates.get(h);
        if (prev && prev !== "up" && st === "up") play("foley:spikeSnap", o);
        spikeStates.set(h, st);
      } else {
        const u = g.hazardPhase(h);
        const prev = hazPhasePrev.get(h);
        const thresh = h.type === "icicle" ? 0.48 : 0.42;
        if (prev !== undefined && prev < thresh && u >= thresh) play("foley:hazardCrack", o);
        hazPhasePrev.set(h, u);
      }
    }

    // Low health heartbeat
    if (g.panel === "play" && g.hp > 0 && g.hp <= 1 && (g.time >= beat || beat - g.time > 2)) {
      beat = g.time + 1;
      play("lowhealth");
    }

    wasInArena = Boolean(g.activeArena);
  }

  return { cue, watch, silenceLoops };
}
