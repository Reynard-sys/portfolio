import type { Cue } from "../engine";
import type { Clip, Foe } from "./foes";
import { moveOf } from "./foes";
import type { Run } from "./run";
import type { Crest, Kind } from "./world";

/**
 * The combat voices, all synthesised. Every wind-up has its own gesture so a fight can be read by
 * ear: the shape (rise, fall, pulse, double knock, breath) differs before the colour does.
 */
export type Voice =
  | `wind:${Exclude<Clip, "roar" | "swoop">}`
  | "live:heavy" | "live:light" | "live:charge" | "live:venom" | "live:fire" | "live:shot"
  | "roar:beast" | "roar:man" | "roar:devil"
  | "yelp:guard" | "yelp:wolf" | "yelp:eye" | "yelp:beast" | "die:small" | "die:boss"
  | `strike:${Crest}` | `strong:${Crest}` | `cast:${Crest}`
  | "impact:flesh" | "impact:steel" | "impact:kill" | "parry" | "stagger" | "haki"
  | "heal:charge" | "heal:done" | "hurt" | "lowhealth"
  | "card" | "gate" | "silence" | "victory:boss";

/** `near` is 0..1 (1 is beside you). `step` is the place in a strike string, or seconds for heal:charge. */
export type VoiceOpts = { pan?: number; near?: number; step?: number };
export type Play = (name: Voice, opts?: VoiceOpts) => void;

const MAX_VOICES = 14;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** One voice under construction: everything it makes hangs off `out` and dies with it. */
type Kit = {
  tone(type: OscillatorType, from: number, to: number, len: number, vol: number, o?: Shape): void;
  noise(type: BiquadFilterType, from: number, to: number, q: number, len: number, vol: number, o?: Shape): void;
};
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
};
type Recipe = (k: Kit, step: number) => void;

/** A vocal tract: a buzzing source through two or three formants, with breath on top. */
function throat(k: Kit, from: number, to: number, len: number, formants: readonly number[], vol: number, at = 0) {
  formants.forEach((f, i) => {
    const v = vol / (1 + i * 0.7);
    k.tone("sawtooth", from, to, len, v * 1.5, { at, attack: len * 0.18, lp: f * 1.5, vib: [23, from * 0.09], drive: true, wet: 0.35 });
    k.noise("bandpass", f, f * (to / from), 4, len, v, { at, attack: len * 0.25 });
  });
}
const metal = (k: Kit, hz: number, len: number, vol: number, at = 0, wet = 0.3) =>
  [1, 1.47, 2.09, 2.91].forEach((r, i) => k.tone("sine", hz * r, hz * r * 0.995, len / (1 + i * 0.3), vol / (1 + i * 0.5), { at, attack: 0.002, wet }));
const sub = (k: Kit, from: number, len: number, vol: number, at = 0) =>
  k.tone("sine", from, from * 0.33, len, vol, { at, attack: 0.003 });
const whoosh = (k: Kit, from: number, to: number, len: number, vol: number, at = 0, q = 1.4) =>
  k.noise("bandpass", from, to, q, len, vol, { at, attack: len * 0.35 });
const chord = (k: Kit, type: OscillatorType, hz: readonly number[], len: number, vol: number, o: Shape = {}) =>
  hz.forEach((f) => k.tone(type, f, f, len, vol, o));
const crackle = (k: Kit, n: number, span: number, hz: number, vol: number, at = 0) => {
  for (let i = 0; i < n; i++)
    k.noise("bandpass", hz * (0.6 + Math.random()), hz, 6, 0.022, vol * (0.5 + Math.random() * 0.5), { at: at + (i / n) * span });
};
const bubbles = (k: Kit, n: number, span: number, base: number, vol: number, at = 0) => {
  for (let i = 0; i < n; i++) {
    const hz = base * (1 + (i / n) * 1.6 + Math.random() * 0.25);
    k.tone("sine", hz, hz * 1.9, 0.07, vol, { at: at + (i / n) * span, attack: 0.012 });
  }
};

/** What each crest sounds like: the body of a swing, scaled for the finisher. */
const strikes: Record<Crest, (k: Kit, w: number) => void> = {
  Rubber: (k, w) => {
    whoosh(k, 500, 2100 / w, 0.11 * w, 0.3);
    k.tone("sine", 190 / w, 430 / w, 0.09 * w, 0.2, { attack: 0.03 });
  },
  Zoan: (k, w) => {
    for (const at of [0, 0.028, 0.056]) k.noise("highpass", 3400, 6200, 0.9, 0.045, 0.24, { at });
    k.tone("sawtooth", 130 / w, 75, 0.09 * w, 0.14, { lp: 700 });
  },
  Light: (k, w) => {
    k.tone("square", 2600 / w, 700, 0.075 * w, 0.09, { lp: 5200, wet: 0.3 });
    k.tone("sine", 3900, 5200, 0.06, 0.1, { at: 0.02 });
  },
  Ice: (k, w) => {
    whoosh(k, 3800, 1500, 0.1 * w, 0.2, 0, 2);
    metal(k, 1850 / w, 0.14 * w, 0.075, 0.015);
  },
  "Gear 5": (k, w) => {
    k.tone("triangle", 210 / w, 620 / w, 0.13 * w, 0.24, { vib: [30, 45] });
    whoosh(k, 700, 2600, 0.12 * w, 0.2);
  },
  Flame: (k, w) => {
    k.noise("lowpass", 2600, 500, 0.8, 0.17 * w, 0.34, { attack: 0.03 });
    crackle(k, 5, 0.12 * w, 2900, 0.2);
  },
  Dark: (k, w) => {
    k.noise("lowpass", 240, 1100, 2.5, 0.19 * w, 0.4, { attack: 0.12 });
    k.tone("sine", 92 / w, 46, 0.2 * w, 0.34);
  },
};

const strongs: Record<Crest, (k: Kit) => void> = {
  Rubber: (k) => {
    k.tone("sine", 130, 520, 0.22, 0.2, { attack: 0.16 });
    sub(k, 160, 0.34, 0.6, 0.18);
    k.noise("lowpass", 1800, 200, 1, 0.26, 0.45, { at: 0.18 });
  },
  Zoan: (k) => {
    for (const at of [0, 0.05]) k.noise("bandpass", 900, 400, 3, 0.06, 0.4, { at });
    sub(k, 190, 0.42, 0.65, 0.1);
    k.tone("sine", 62, 58, 0.4, 0.3, { at: 0.1, flutter: 30 });
  },
  Light: (k) => {
    k.tone("sine", 900, 5200, 0.16, 0.16, { attack: 0.12 });
    metal(k, 2400, 0.4, 0.09, 0.15, 0.6);
    sub(k, 220, 0.22, 0.45, 0.15);
  },
  Ice: (k) => {
    for (let i = 0; i < 4; i++) metal(k, 1100 + i * 310, 0.22, 0.06, i * 0.045, 0.5);
    k.noise("highpass", 2600, 6000, 0.8, 0.3, 0.24);
    sub(k, 120, 0.3, 0.35, 0.16);
  },
  "Gear 5": (k) => {
    k.tone("triangle", 140, 700, 0.28, 0.24, { vib: [18, 90], attack: 0.04 });
    metal(k, 190, 0.3, 0.12, 0.26, 0.5);
    sub(k, 150, 0.36, 0.55, 0.26);
  },
  Flame: (k) => {
    k.noise("lowpass", 300, 3200, 0.7, 0.55, 0.5, { attack: 0.18 });
    crackle(k, 14, 0.5, 2600, 0.22);
    sub(k, 110, 0.42, 0.45, 0.1);
  },
  Dark: (k) => {
    k.noise("bandpass", 2200, 90, 3, 0.45, 0.45, { attack: 0.3 });
    sub(k, 120, 0.55, 0.7, 0.32);
    k.tone("sawtooth", 49, 46, 0.55, 0.16, { lp: 380, attack: 0.2 });
  },
};

const casts: Record<Crest, (k: Kit) => void> = {
  Rubber: (k) => {
    for (let i = 0; i < 8; i++) {
      whoosh(k, 600 + i * 40, 1900, 0.06, 0.2, i * 0.062);
      sub(k, 190, 0.07, 0.24, i * 0.062 + 0.035);
    }
  },
  Zoan: (k) => {
    for (const at of [0, 0.07, 0.14]) k.tone("sine", 520, 2100, 0.05, 0.2, { at });
    whoosh(k, 800, 4200, 0.3, 0.3, 0.14);
  },
  Light: (k) => {
    for (let i = 0; i < 9; i++) k.tone("sine", 3200 - i * 90, 1500, 0.11, 0.13, { at: i * 0.028, wet: 0.5 });
    k.noise("highpass", 5000, 8000, 0.7, 0.3, 0.14);
  },
  Ice: (k) => {
    whoosh(k, 900, 3000, 0.5, 0.26, 0, 3);
    k.tone("sine", 1400, 2100, 0.5, 0.13, { vib: [9, 60], attack: 0.1, wet: 0.6 });
    metal(k, 2600, 0.3, 0.05, 0.06, 0.6);
  },
  "Gear 5": (k) => {
    k.tone("triangle", 110, 440, 0.3, 0.26, { vib: [12, 40], attack: 0.2 });
    chord(k, "triangle", [392, 494, 587], 0.4, 0.09, { at: 0.26, wet: 0.5 });
    sub(k, 140, 0.45, 0.65, 0.26);
  },
  Flame: (k) => {
    k.noise("lowpass", 500, 4200, 0.6, 0.6, 0.55, { attack: 0.06 });
    k.tone("sawtooth", 90, 55, 0.5, 0.2, { lp: 500, drive: true });
    crackle(k, 16, 0.55, 3100, 0.24);
  },
  Dark: (k) => {
    k.noise("lowpass", 1600, 70, 5, 0.75, 0.5, { attack: 0.35 });
    k.tone("sine", 180, 34, 0.75, 0.4, { attack: 0.2, flutter: 11 });
  },
};

const recipes: Partial<Record<Voice, Recipe>> = {
  // Blade drawn up: a rising scrape that ends on one bright ring
  "wind:overhead": (k) => {
    k.tone("sawtooth", 170, 560, 0.3, 0.15, { attack: 0.2, lp: 2400 });
    whoosh(k, 1500, 4200, 0.28, 0.16, 0, 5);
    k.tone("sine", 2350, 2330, 0.16, 0.2, { at: 0.24, wet: 0.4 });
  },
  // Two tight clicks: the arm cocked back
  "wind:thrust": (k) => {
    for (const at of [0, 0.085]) {
      k.noise("highpass", 5200, 4200, 1.2, 0.04, 0.42, { at });
      k.tone("triangle", 1250, 900, 0.05, 0.2, { at });
    }
    k.tone("sine", 1900, 2500, 0.1, 0.11, { at: 0.1 });
  },
  // Air pulled wide: up and back down
  "wind:sweep": (k) => {
    whoosh(k, 320, 2300, 0.24, 0.45, 0, 3);
    whoosh(k, 2300, 450, 0.18, 0.34, 0.2, 3);
  },
  // Stamps that quicken
  "wind:charge": (k) => {
    for (const [i, at] of [0, 0.19, 0.32, 0.41].entries()) {
      sub(k, 105 + i * 12, 0.11, 0.5, at);
      k.noise("lowpass", 650, 160, 1, 0.08, 0.26, { at });
    }
  },
  "wind:leap": (k) => {
    k.tone("sine", 210, 900, 0.22, 0.3, { attack: 0.03 });
    k.tone("triangle", 420, 1800, 0.18, 0.07, { at: 0.02 });
  },
  // Falling whistle
  "wind:plunge": (k) => {
    k.tone("sine", 2800, 620, 0.36, 0.22, { attack: 0.08, vib: [16, 40], wet: 0.3 });
    whoosh(k, 5200, 1400, 0.34, 0.1, 0, 7);
  },
  // Rotor
  "wind:spin": (k) => {
    k.noise("bandpass", 600, 1400, 2.2, 0.46, 0.6, { attack: 0.18, flutter: 15 });
    k.tone("triangle", 150, 300, 0.46, 0.14, { attack: 0.2, flutter: 15 });
  },
  // Glassy chord gathering
  "wind:cast": (k) =>
    [660, 988, 1318, 1760].forEach((hz, i) => k.tone("sine", hz, hz, 0.24, 0.13, { at: i * 0.085, attack: 0.02, vib: [8, 14], wet: 0.6 })),
  // A long breath drawn in
  "wind:exhale": (k) => {
    k.noise("lowpass", 180, 1500, 1.4, 0.44, 0.55, { attack: 0.38 });
    k.tone("sine", 70, 130, 0.42, 0.14, { attack: 0.34 });
  },
  // Filling up
  "wind:swell": (k) => {
    bubbles(k, 9, 0.4, 150, 0.2);
    k.tone("sine", 75, 190, 0.48, 0.22, { attack: 0.36 });
  },
  // Grit, sinking
  "wind:slide": (k) => {
    k.tone("sawtooth", 340, 80, 0.38, 0.17, { attack: 0.03, lp: 1200, flutter: 34 });
    k.noise("bandpass", 1900, 380, 1.2, 0.38, 0.26, { attack: 0.1, flutter: 34 });
  },
  // Hammer cocked, then the sight's ping
  "wind:shoot": (k) => {
    for (const at of [0, 0.06]) k.noise("bandpass", 2600, 2200, 9, 0.028, 0.7, { at });
    k.tone("sine", 3300, 3280, 0.18, 0.15, { at: 0.11, wet: 0.5 });
  },
  "wind:pounce": (k) => {
    k.tone("sawtooth", 85, 240, 0.24, 0.3, { attack: 0.16, lp: 900, flutter: 28, drive: true });
    k.noise("bandpass", 500, 1100, 3, 0.22, 0.2, { attack: 0.15 });
  },
  // Jaws
  "wind:bite": (k) => {
    for (const at of [0, 0.11]) {
      k.noise("bandpass", 1500, 700, 3, 0.035, 0.62, { at });
      k.tone("square", 260, 140, 0.04, 0.14, { at, lp: 1600 });
    }
  },
  "wind:howl": (k) => {
    k.tone("triangle", 390, 780, 0.3, 0.2, { attack: 0.14, vib: [6, 16], wet: 0.5 });
    k.tone("triangle", 780, 580, 0.24, 0.17, { at: 0.27, attack: 0.02, vib: [6, 22], wet: 0.5 });
  },
  // Two knocks on the shield
  "wind:bash": (k) => {
    for (const at of [0, 0.13]) {
      metal(k, 310, 0.13, 0.19, at, 0.2);
      k.noise("lowpass", 900, 300, 1, 0.05, 0.2, { at });
    }
  },
  "wind:drum": (k) => {
    for (const at of [0, 0.13, 0.22, 0.31]) {
      k.tone("sine", 190, 95, 0.12, 0.42, { at });
      k.noise("bandpass", 420, 300, 2, 0.05, 0.3, { at });
    }
  },
  // A short, rising call to arms
  "wind:command": (k) => {
    for (const [hz, at, len] of [[196, 0, 0.16], [294, 0.17, 0.32]])
      chord(k, "sawtooth", [hz, hz * 1.006, hz * 1.5], len, 0.075, { at, attack: 0.025, lp: 1700, wet: 0.4 });
  },

  "live:heavy": (k) => {
    sub(k, 150, 0.3, 0.6);
    k.noise("lowpass", 2400, 160, 1, 0.24, 0.5);
    whoosh(k, 1600, 300, 0.14, 0.24);
  },
  "live:light": (k) => whoosh(k, 1400, 4600, 0.11, 0.4, 0, 2),
  "live:charge": (k) => {
    k.noise("lowpass", 180, 1100, 1.6, 0.55, 0.55, { attack: 0.08, flutter: 13 });
    for (const at of [0, 0.12, 0.24, 0.36]) sub(k, 120, 0.1, 0.34, at);
  },
  "live:venom": (k) => {
    k.noise("bandpass", 1300, 280, 3.5, 0.3, 0.45, { flutter: 24 });
    bubbles(k, 5, 0.22, 230, 0.16, 0.04);
    sub(k, 110, 0.2, 0.3);
  },
  "live:fire": (k) => {
    k.noise("lowpass", 900, 2600, 0.7, 0.42, 0.5, { attack: 0.05 });
    crackle(k, 10, 0.38, 3000, 0.22);
  },
  "live:shot": (k) => {
    k.noise("highpass", 1800, 900, 0.8, 0.07, 0.65);
    sub(k, 260, 0.13, 0.45);
    whoosh(k, 3200, 900, 0.18, 0.12, 0.03);
  },

  "roar:beast": (k) => {
    throat(k, 120, 70, 0.95, [380, 820, 1900], 0.22);
    sub(k, 80, 0.7, 0.3);
  },
  "roar:man": (k) => {
    throat(k, 190, 140, 0.34, [720, 1150, 2600], 0.2);
    throat(k, 230, 120, 0.46, [640, 1000], 0.18, 0.34);
  },
  "roar:devil": (k) => {
    throat(k, 74, 48, 1.3, [300, 700, 1500], 0.2);
    throat(k, 111, 67, 1.2, [520, 2200], 0.1, 0.05);
    k.tone("sine", 41, 33, 1.3, 0.34, { attack: 0.2, flutter: 7 });
  },

  "yelp:guard": (k) => throat(k, 240, 175, 0.15, [700, 1200], 0.2),
  "yelp:wolf": (k) => {
    k.tone("triangle", 820, 1350, 0.07, 0.2, { lp: 3000 });
    k.tone("triangle", 1350, 640, 0.13, 0.18, { at: 0.065 });
  },
  "yelp:eye": (k) => {
    k.tone("square", 1700, 2400, 0.05, 0.09, { lp: 4200 });
    k.tone("square", 2400, 1200, 0.09, 0.08, { at: 0.05, lp: 4200, vib: [40, 200] });
  },
  "yelp:beast": (k) => throat(k, 150, 100, 0.2, [460, 950], 0.22),
  "die:small": (k) => {
    k.tone("triangle", 480, 70, 0.26, 0.22, { at: 0.02 });
    k.noise("bandpass", 1400, 260, 1, 0.22, 0.3, { at: 0.02 });
  },
  // The long fall: a last cry, stone giving way, then the floor
  "die:boss": (k) => {
    throat(k, 150, 42, 1.7, [460, 980, 2100], 0.2);
    k.noise("lowpass", 1600, 60, 1, 2.1, 0.45, { attack: 0.5, flutter: 9 });
    for (let i = 0; i < 7; i++) metal(k, 1500 + i * 260, 0.3, 0.035, 0.2 + i * (0.22 - i * 0.012), 0.6);
    sub(k, 90, 1.1, 0.6, 1.3);
  },

  "impact:flesh": (k) => {
    sub(k, 210, 0.13, 0.55);
    k.noise("lowpass", 1700, 280, 1, 0.09, 0.45);
    k.noise("highpass", 2400, 1800, 0.7, 0.028, 0.3);
  },
  "impact:steel": (k) => {
    metal(k, 1180, 0.22, 0.15);
    k.noise("highpass", 4200, 3000, 0.8, 0.045, 0.45);
    sub(k, 180, 0.09, 0.35);
  },
  "impact:kill": (k) => {
    sub(k, 180, 0.34, 0.7);
    k.noise("lowpass", 3200, 120, 1, 0.24, 0.55);
    crackle(k, 6, 0.09, 1900, 0.3);
    k.tone("sine", 1500, 380, 0.3, 0.09, { at: 0.04, wet: 0.5 });
  },
  parry: (k) => {
    k.noise("highpass", 6000, 5000, 0.7, 0.03, 0.6);
    metal(k, 2090, 0.55, 0.2, 0, 0.6);
    k.tone("sine", 3140, 3138, 0.6, 0.11, { wet: 0.5 });
    sub(k, 240, 0.1, 0.4);
  },
  stagger: (k) => {
    k.noise("highpass", 1600, 500, 0.8, 0.12, 0.6);
    sub(k, 130, 0.75, 0.75);
    crackle(k, 8, 0.14, 2200, 0.3);
    chord(k, "sine", [740, 784, 1568], 0.8, 0.055, { at: 0.03, wet: 0.7 });
  },
  // Pressure, not noise: the air is taken away, then returns all at once
  haki: (k) => {
    k.noise("bandpass", 4000, 200, 2, 0.22, 0.3, { attack: 0.2 });
    sub(k, 95, 1, 0.8, 0.2);
    k.tone("sawtooth", 55, 41, 0.9, 0.2, { at: 0.2, lp: 420, flutter: 19, drive: true });
    crackle(k, 16, 0.6, 3400, 0.24, 0.2);
  },
  "heal:charge": (k, step) => {
    const len = step > 0 ? step : 0.9;
    k.tone("sine", 220, 440, len, 0.15, { attack: len * 0.85, flutter: 9 });
    k.tone("sine", 330, 660, len, 0.09, { attack: len * 0.85, wet: 0.5 });
    k.noise("bandpass", 700, 2600, 5, len, 0.1, { attack: len * 0.85 });
  },
  "heal:done": (k) => {
    [659, 880, 1319].forEach((hz, i) => k.tone("sine", hz, hz, 0.6, 0.15, { at: i * 0.045, wet: 0.7 }));
    sub(k, 130, 0.2, 0.3);
  },
  hurt: (k) => {
    sub(k, 170, 0.4, 0.7);
    k.noise("lowpass", 2600, 180, 1, 0.2, 0.55);
    chord(k, "square", [233, 247], 0.3, 0.07, { lp: 1500, drive: true });
  },
  // Lub-dub
  lowhealth: (k) => {
    for (const [at, v] of [[0, 0.55], [0.17, 0.38]]) {
      k.tone("sine", 78, 42, 0.14, v, { at, attack: 0.012 });
      k.tone("triangle", 156, 84, 0.08, v * 0.25, { at, attack: 0.008 });
    }
  },

  card: (k) => {
    sub(k, 110, 0.9, 0.7);
    k.noise("lowpass", 3000, 90, 1, 0.5, 0.4);
    chord(k, "sawtooth", [73.4, 110, 146.8, 155.6], 1.7, 0.075, { attack: 0.06, lp: 1300, wet: 0.5 });
    k.noise("highpass", 5200, 7000, 0.7, 1.5, 0.1, { attack: 0.01 });
  },
  gate: (k) => {
    k.noise("bandpass", 480, 260, 4, 0.5, 0.45, { attack: 0.08, flutter: 26 });
    metal(k, 220, 0.5, 0.09, 0.05, 0.4);
    sub(k, 120, 0.5, 0.65, 0.46);
    k.noise("lowpass", 2000, 150, 1, 0.28, 0.45, { at: 0.46 });
  },
  "victory:boss": (k) => {
    [[294, 0], [370, 0.16], [440, 0.32], [587, 0.56]].forEach(([hz, at], i) =>
      chord(k, "triangle", [hz, hz * 1.004], i === 3 ? 1.5 : 0.34, 0.13, { at, attack: 0.02, wet: 0.6 }),
    );
    chord(k, "sawtooth", [147, 220], 1.5, 0.05, { at: 0.56, lp: 900, attack: 0.1 });
    sub(k, 100, 0.6, 0.4, 0.56);
  },
};

/** Level trims, set from offline measurement so swings, hits and wind-ups sit together. */
function trim(n: Voice) {
  if (n === "wind:sweep") return 2.6;
  if (n === "wind:slide" || n === "yelp:eye") return 1.9;
  if (n === "wind:overhead" || n === "wind:shoot") return 1.4;
  if (n.startsWith("strike:")) return n === "strike:Light" || n === "strike:Gear 5" ? 2.6 : 1.8;
  if (n.startsWith("impact:")) return 1.9;
  return n.startsWith("live:") ? 1.5 : 1;
}

/** Which voices outrank others when the room is full. */
const rank = (n: Voice) =>
  /^(card|die:boss|victory|haki|parry|stagger|hurt)/.test(n) ? 3 : /^(wind|roar|lowhealth)/.test(n) ? 2 : /^(yelp|strike)/.test(n) ? 0 : 1;

export function voices(ctx: AudioContext, out: AudioNode = ctx.destination): Play {
  // duck → compressor → soft ceiling, so a pile-up bends instead of clipping
  const duck = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 8;
  comp.ratio.value = 5;
  comp.attack.value = 0.003;
  comp.release.value = 0.14;
  const ceiling = ctx.createWaveShaper();
  const curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 512 - 1;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.32 * Math.tanh((a - 0.6) / 0.32));
  }
  ceiling.curve = curve;
  const level = ctx.createGain();
  level.gain.value = 0.8;
  duck.connect(comp).connect(ceiling).connect(level).connect(out);

  const hall = ctx.createGain();
  const delay = ctx.createDelay(0.3);
  delay.delayTime.value = 0.083;
  const damp = ctx.createBiquadFilter();
  damp.type = "lowpass";
  damp.frequency.value = 2600;
  const back = ctx.createGain();
  back.gain.value = 0.36;
  hall.connect(delay).connect(damp).connect(back).connect(delay);
  damp.connect(duck);

  const white = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = white.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const drive = new Float32Array(257);
  for (let i = 0; i < drive.length; i++) drive[i] = Math.tanh(3 * (i / 128 - 1)) / Math.tanh(3);

  const live: { rank: number; end: number; gain: GainNode }[] = [];
  const last = new Map<Voice, number>();

  function build(name: Voice, opts: VoiceOpts) {
    const t = ctx.currentTime + 0.005;
    const group = ctx.createGain();
    const near = clamp(opts.near ?? 1, 0, 1);
    group.gain.value = (0.3 + 0.7 * near) * trim(name);
    const pan = ctx.createStereoPanner();
    pan.pan.value = clamp(opts.pan ?? 0, -0.85, 0.85);
    const air = ctx.createBiquadFilter();
    air.type = "lowpass";
    air.frequency.value = 2200 + 15800 * near * near;
    group.connect(air).connect(pan).connect(duck);
    const made: AudioNode[] = [group, air, pan];
    let pending = 0;
    let end = t;

    function run(src: AudioScheduledSourceNode, from: number, stop: number, offset?: number) {
      pending++;
      end = Math.max(end, stop);
      src.onended = () => {
        if (--pending) return;
        for (const n of made) n.disconnect();
      };
      if (offset === undefined) src.start(from);
      else (src as AudioBufferSourceNode).start(from, offset);
      src.stop(stop);
    }
    function shape(source: AudioNode, len: number, vol: number, o: Shape) {
      const at = t + (o.at ?? 0);
      const gain = ctx.createGain();
      const attack = Math.min(o.attack ?? 0.004, len * 0.9);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(vol, at + attack);
      gain.gain.exponentialRampToValueAtTime(0.0008, at + len);
      gain.gain.linearRampToValueAtTime(0, at + len + 0.008);
      let tail: AudioNode = gain;
      source.connect(gain);
      if (o.flutter) {
        const am = ctx.createGain();
        am.gain.value = 0.55;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = o.flutter;
        const depth = ctx.createGain();
        depth.gain.value = 0.45;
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

    const j = 2 ** (((Math.random() - 0.5) * 0.7) / 12);
    const kit: Kit = {
      tone(type, from, to, len, vol, o = {}) {
        const at = t + (o.at ?? 0);
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(from * j, at);
        if (to !== from) osc.frequency.exponentialRampToValueAtTime(to * j, at + len);
        if (o.vib) {
          const lfo = ctx.createOscillator();
          lfo.frequency.value = o.vib[0];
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
        if (o.lp) {
          const lp = ctx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.value = o.lp;
          source.connect(lp);
          made.push(source);
          source = lp;
        }
        run(osc, at, at + len + 0.02);
        shape(source, len, vol, o);
      },
      noise(type, from, to, q, len, vol, o = {}) {
        const at = t + (o.at ?? 0);
        const src = ctx.createBufferSource();
        src.buffer = white;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.Q.value = q;
        filter.frequency.setValueAtTime(from * j, at);
        filter.frequency.exponentialRampToValueAtTime(to * j, at + len);
        src.connect(filter);
        made.push(src);
        run(src, at, at + len + 0.02, Math.random() * 1.9);
        shape(filter, len, vol, o);
      },
    };

    const step = opts.step ?? 0;
    const [family, crest] = name.split(":") as [string, Crest];
    if (family === "strike") {
      // The string climbs, and the third blow lands with a floor under it
      strikes[crest](kit, 1 + Math.min(step, 3) * 0.14);
      if (step >= 2) sub(kit, 150, 0.2, 0.4, 0.035);
    } else if (family === "strong") strongs[crest](kit);
    else if (family === "cast") casts[crest](kit);
    else recipes[name]?.(kit, step);
    return { rank: rank(name), end, gain: group };
  }

  return (name, opts = {}) => {
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;
    if (name === "silence") {
      duck.gain.cancelScheduledValues(now);
      duck.gain.setTargetAtTime(0.04, now, 0.015);
      duck.gain.setTargetAtTime(1, now + 0.45, 0.16);
      return;
    }
    if (now - (last.get(name) ?? -1) < 0.035) return;
    last.set(name, now);
    for (let i = live.length - 1; i >= 0; i--) if (live[i].end < now) live.splice(i, 1);
    if (live.length >= MAX_VOICES) {
      let worst = 0;
      for (let i = 1; i < live.length; i++) if (live[i].rank < live[worst].rank) worst = i;
      if (live[worst].rank > rank(name)) return;
      live[worst].gain.gain.setTargetAtTime(0, now, 0.012);
      live.splice(worst, 1);
    }
    live.push(build(name, opts));
  };
}

// ---- The game side: turns the sim's cues and foe states into voices. ----

const roarOf = (kind: Kind): Voice => (kind === "venom" || kind === "demon" ? "roar:devil" : kind === "hanny" ? "roar:man" : "roar:beast");
const yelpOf = (kind: Kind): Voice =>
  kind === "guard" || kind === "shield" || kind === "axe" || kind === "hanny"
    ? "yelp:guard"
    : kind === "wolf" || kind === "white" ? "yelp:wolf" : kind === "bat" || kind === "veil" ? "yelp:eye" : "yelp:beast";

function releaseOf(e: Foe, clip: Clip): Voice | undefined {
  if (clip === "roar" || clip === "howl") return undefined;
  if (clip === "swoop") return "live:light";
  if (clip === "shoot") return "live:shot";
  if (clip === "charge") return "live:charge";
  if (e.kind === "venom" || e.kind === "demon") return "live:venom";
  if (e.kind === "hanny" && (clip === "spin" || clip === "plunge")) return "live:fire";
  return e.boss || clip === "overhead" || clip === "bash" ? "live:heavy" : "live:light";
}

/**
 * Call `cue` from `g.cue` (true means it was voiced, so skip the old bank) and `watch` after every
 * `g.step` for the things the sim never announces: wind-ups, releases, cards, deaths, heartbeats.
 */
export function combatAudio(play: Play) {
  const seen = new Map<string, string>();
  let owner: Run | undefined;
  let card = -1;
  let beat = 0;
  let charging = false;
  /** A keeper part way through dying. */
  let falling: string | undefined;
  const at = (e: Foe, g: Run): VoiceOpts => ({ pan: (e.x - g.x) / 520, near: 1 - Math.max(0, Math.abs(e.x - g.x) - 160) / 800 });

  function cue(name: Cue | "alert", g: Run): boolean {
    switch (name) {
      case "telegraph":
      case "bossAttack":
        return true;
      case "slash": {
        // Foes also call "slash" as their live beat begins; `watch` voices those
        if (g.lastStrike === g.time && g.swing > 0.17) {
          if (g.strong) play(`strong:${g.crest}`);
          else play(`strike:${g.crest}`, { step: g.combo });
        } else if (g.flurry > 0) play(`strike:${g.crest}`, { near: 0.7 });
        return true;
      }
      case "hit": {
        let voiced = false;
        for (const e of g.enemies) {
          if (e.act === "dying") voiced = true;
          if (e.hitAt !== g.time) continue;
          voiced = true;
          const o = at(e, g);
          if (e.hp <= 0) {
            play("impact:kill", o);
            if (!e.boss) play("die:small", o);
          } else {
            play(e.kind === "shield" || e.kind === "axe" || e.kind === "toll" || e.kind === "tally" ? "impact:steel" : "impact:flesh", o);
            if (Math.random() < (e.boss ? 0.14 : 0.6)) play(yelpOf(e.kind), o);
          }
        }
        // The light bursting out of a dying keeper keeps the old bank's crack
        return voiced && !g.enemies.some((e) => e.act === "dying" && e.boss);
      }
      case "parryPerfect":
        play("parry");
        return true;
      case "postureBreak":
        if (g.enemies.some((e) => e.act === "stagger" || e.act === "stun")) play("stagger");
        return true;
      case "hurt":
        play("hurt");
        return true;
      case "cast":
        play(`cast:${g.crest}`);
        return true;
      case "heal":
        play("heal:done");
        return true;
      case "shutter":
        play("gate");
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
      owner = g;
      seen.clear();
      card = g.card?.at ?? -1;
      charging = false;
      falling = undefined;
    }
    // The fall is over once the body is spent or gone
    if (falling && !g.enemies.some((e) => e.id === falling && e.beat !== "rest")) {
      falling = undefined;
      if (g.hp > 0) play("victory:boss");
    }
    for (const e of g.enemies) {
      const now = e.act + "/" + e.beat;
      const was = seen.get(e.id);
      if (now === was) continue;
      seen.set(e.id, now);
      const o = at(e, g);
      if (Math.abs(e.x - g.x) > 900) continue;
      if (e.act === "intro") {
        if (g.card && g.card.at !== card) {
          card = g.card.at;
          play("card");
        } else play(roarOf(e.kind), o);
        continue;
      }
      if (e.act === "dying") {
        if (e.boss && !was?.startsWith("dying")) {
          falling = e.id;
          play("silence");
          // Let the silence bite before the fall begins
          setTimeout(() => play("die:boss", o), 520);
        }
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
    const focusing = g.focus > 0;
    if (focusing && !charging) play("heal:charge", { step: g.healTime });
    charging = focusing;
    if (g.panel === "play" && g.hp > 0 && g.hp <= 1 && (g.time >= beat || beat - g.time > 2)) {
      beat = g.time + 1;
      play("lowhealth");
    }
  }

  return { cue, watch };
}
