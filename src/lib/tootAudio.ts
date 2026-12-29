let ctx: AudioContext | null = null;
let hiss: AudioBuffer | null = null;

/** One raspberry: a buzzing reed that flutters and slides, with a little air behind it. */
function toot(out: AudioNode, at: number, seconds: number, from: number, to: number, loud: number) {
  const c = ctx!;
  const end = at + seconds;
  const reed = c.createOscillator();
  reed.type = "sawtooth";
  reed.frequency.setValueAtTime(from, at);
  // An uneven slide, never the same twice
  const steps = Math.max(3, Math.round(seconds * 14));
  for (let i = 1; i <= steps; i++) {
    const p = i / steps;
    reed.frequency.linearRampToValueAtTime((from + (to - from) * p) * (0.88 + Math.random() * 0.24), at + seconds * p);
  }
  const flutter = c.createOscillator();
  flutter.type = "square";
  flutter.frequency.setValueAtTime(31, at);
  flutter.frequency.linearRampToValueAtTime(19, end);
  const depth = c.createGain();
  depth.gain.value = 0.42;
  const lips = c.createGain();
  lips.gain.value = 0.55;
  flutter.connect(depth).connect(lips.gain);

  const mouth = c.createBiquadFilter();
  mouth.type = "lowpass";
  mouth.Q.value = 5;
  mouth.frequency.setValueAtTime(950, at);
  mouth.frequency.exponentialRampToValueAtTime(330, end);
  const swell = c.createGain();
  swell.gain.setValueAtTime(0.0001, at);
  swell.gain.exponentialRampToValueAtTime(loud, at + 0.018);
  swell.gain.setValueAtTime(loud, at + seconds * 0.7);
  swell.gain.exponentialRampToValueAtTime(0.0001, end);
  reed.connect(lips).connect(mouth).connect(swell).connect(out);

  const air = c.createBufferSource();
  air.buffer = hiss;
  air.loop = true;
  const breath = c.createBiquadFilter();
  breath.type = "bandpass";
  breath.frequency.value = 620;
  const thin = c.createGain();
  thin.gain.value = 0.22;
  air.connect(breath).connect(thin).connect(swell);
  for (const node of [reed, flutter, air]) {
    node.start(at);
    node.stop(end + 0.02);
  }
}

function splash(out: AudioNode, at: number) {
  const c = ctx!;
  const water = c.createBufferSource();
  water.buffer = hiss;
  water.loop = true;
  const tone = c.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.setValueAtTime(2600, at);
  tone.frequency.exponentialRampToValueAtTime(260, at + 1.1);
  const swell = c.createGain();
  swell.gain.setValueAtTime(0.0001, at);
  swell.gain.exponentialRampToValueAtTime(0.9, at + 0.03);
  swell.gain.exponentialRampToValueAtTime(0.0001, at + 1.2);
  water.connect(tone).connect(swell).connect(out);
  water.start(at);
  water.stop(at + 1.25);
}

/** `launch` and `poke` are toots; `land` is a pair of braking toots and the splash. Times in seconds from now. */
export type TootCue =
  | { kind: "launch"; warnings: number[]; ignite: number }
  | { kind: "land"; brakes: number[]; hit: number }
  | { kind: "poke" };

/** Plays a cue and returns a way to cut it short. */
export function playToot(cue: TootCue): () => void {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    if (!hiss) {
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const out = ctx.createGain();
    out.gain.value = 0.26;
    out.connect(ctx.destination);
    const now = ctx.currentTime + 0.01;
    if (cue.kind === "launch") {
      cue.warnings.forEach((at, i) => toot(out, now + at, 0.1 + i * 0.05, 150 + i * 30, 190 + i * 30, 0.5));
      toot(out, now + cue.ignite, 0.85, 128, 58, 1);
    } else if (cue.kind === "land") {
      cue.brakes.forEach((at, i) => toot(out, now + at, 0.13, 205 - i * 35, 165 - i * 35, 0.45));
      splash(out, now + cue.hit);
    } else {
      toot(out, now, 0.3, 175, 95, 0.7);
    }
    return () => out.gain.setTargetAtTime(0, ctx!.currentTime, 0.03);
  } catch {
    // Sound is a bonus; the trip never waits for it.
    return () => undefined;
  }
}
