/**
 * Stone and earth, made on the spot with Web Audio: the rumble of the way down,
 * the thud of a landing, a slab grinding into the floor and the hum of script
 * being read. Never throws, and stays silent when the site is muted.
 */

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function ready() {
  if (typeof window === "undefined" || !window.AudioContext) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        data[i] = last * 3.4;
      }
    }
    return ctx;
  } catch {
    return null;
  }
}

function earth(c: AudioContext, seconds: number, hz: [number, number, number], loud: number) {
  const src = c.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const low = c.createBiquadFilter();
  low.type = "lowpass";
  const t = c.currentTime;
  low.frequency.setValueAtTime(hz[0], t);
  low.frequency.linearRampToValueAtTime(hz[1], t + seconds * 0.45);
  low.frequency.linearRampToValueAtTime(hz[2], t + seconds);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(loud, t + seconds * 0.3);
  gain.gain.linearRampToValueAtTime(loud * 0.8, t + seconds * 0.75);
  gain.gain.linearRampToValueAtTime(0.0001, t + seconds);
  src.connect(low).connect(gain).connect(c.destination);
  src.start(t, Math.random());
  src.stop(t + seconds + 0.05);
  return () => {
    const now = c.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0.0001, now, 0.05);
    src.stop(now + 0.3);
  };
}

/** The ground going by. Returns a way to cut it short. */
export function playEarth(seconds: number): () => void {
  const c = ready();
  if (!c) return () => {};
  return earth(c, seconds, [90, 420, 120], 0.5);
}

/** A stone grinding into the floor, or out of it. */
export function playGrind() {
  const c = ready();
  if (c) earth(c, 0.55, [160, 620, 200], 0.2);
}

export function playThud() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  const body = c.createOscillator();
  body.frequency.setValueAtTime(92, t);
  body.frequency.exponentialRampToValueAtTime(34, t + 0.32);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.5, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
  body.connect(gain).connect(c.destination);
  body.start(t);
  body.stop(t + 0.6);
  earth(c, 0.3, [900, 500, 120], 0.35);
}

/** Two soft notes as the script lights up. */
export function playRead() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  [293.66, 440].forEach((hz, i) => {
    const note = c.createOscillator();
    note.type = "triangle";
    note.frequency.value = hz;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t + i * 0.09);
    gain.gain.linearRampToValueAtTime(0.035, t + i * 0.09 + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.9);
    note.connect(gain).connect(c.destination);
    note.start(t + i * 0.09);
    note.stop(t + i * 0.09 + 0.95);
  });
}

/** Warm air lifting a sky full of lanterns. Returns a way to cut it short. */
export function playRise(seconds: number): () => void {
  const c = ready();
  if (!c) return () => {};
  return earth(c, seconds, [240, 1500, 500], 0.16);
}

/** A taut rope letting go. */
export function playSnap() {
  const c = ready();
  if (c) earth(c, 0.12, [2600, 1200, 300], 0.3);
}
