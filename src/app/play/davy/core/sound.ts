import { mix } from "./bout";
import { settings } from "./settings";

/** One synth bank for every bout. No samples to download, and nothing plays until the first press. */
type Tone = {
  type?: OscillatorType;
  from: number;
  to?: number;
  for: number;
  gain?: number;
  at?: number;
  attack?: number;
};
type Hiss = { from: number; to?: number; q?: number; for: number; gain?: number; at?: number; kind?: BiquadFilterType; attack?: number };

const note = (semitones: number, root = 110) => root * 2 ** (semitones / 12);

export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private fx!: GainNode;
  private band!: GainNode;
  private crowd!: GainNode;
  private noise!: AudioBuffer;
  private muted = false;
  private timer = 0;
  private nextBeat = 0;
  private step = 0;
  private playing = false;
  /** 0 calm, 1 frantic. The band adds parts as this climbs. */
  heat = 0;
  private lastAt = new Map<string, number>();

  /** Must be called from a real press the first time. */
  wake() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const c = (this.ctx = new Ctx({ latencyHint: "interactive" }));
      const squash = c.createDynamicsCompressor();
      squash.threshold.value = -15;
      squash.ratio.value = 5;
      squash.attack.value = 0.004;
      squash.release.value = 0.14;
      this.master = c.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;
      this.master.connect(squash).connect(c.destination);
      const bus = (gain: number) => {
        const g = c.createGain();
        g.gain.value = gain;
        g.connect(this.master);
        return g;
      };
      this.fx = bus(settings.effects);
      this.band = bus(settings.music * 0.48);
      this.crowd = bus(settings.effects * 0.55);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state !== "running") void this.ctx.resume();
  }
  /** Pick up new volumes from the options. */
  level() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.fx.gain.setTargetAtTime(settings.effects, now, 0.02);
    this.crowd.gain.setTargetAtTime(settings.effects * 0.55, now, 0.02);
    this.band.gain.cancelScheduledValues(now);
    this.band.gain.setTargetAtTime(settings.music * 0.48, now, 0.02);
  }
  mute(on: boolean) {
    this.muted = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0 : 0.85, this.ctx.currentTime, 0.02);
  }
  sleep() {
    this.stopBand();
    void this.ctx?.suspend();
  }
  dispose() {
    this.stopBand();
    void this.ctx?.close();
    this.ctx = null;
  }

  private tone(t: Tone, out: AudioNode = this.fx) {
    const c = this.ctx!;
    const at = c.currentTime + (t.at ?? 0),
      osc = c.createOscillator(),
      g = c.createGain(),
      peak = t.gain ?? 0.3;
    osc.type = t.type ?? "sine";
    osc.frequency.setValueAtTime(Math.max(20, t.from), at);
    if (t.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, t.to), at + t.for);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + (t.attack ?? 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, at + t.for);
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + t.for + 0.03);
  }
  private hiss(h: Hiss, out: AudioNode = this.fx) {
    const c = this.ctx!;
    const at = c.currentTime + (h.at ?? 0),
      src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    src.buffer = this.noise;
    src.loop = true;
    f.type = h.kind ?? "bandpass";
    f.Q.value = h.q ?? 0.8;
    f.frequency.setValueAtTime(h.from, at);
    if (h.to) f.frequency.exponentialRampToValueAtTime(h.to, at + h.for);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(h.gain ?? 0.3, at + (h.attack ?? 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, at + h.for);
    src.connect(f).connect(g).connect(out);
    src.start(at, Math.random() * 0.8);
    src.stop(at + h.for + 0.03);
  }

  /** `power` 0 to 1 scales weight; `pitch` multiplies frequency for rising runs. */
  play(name: string, power = 0.6, pitch = 1) {
    if (!this.ctx || this.muted) return;
    // The same sound twice inside 25 ms is one event heard twice, not two events.
    const now = this.ctx.currentTime;
    if (now - (this.lastAt.get(name) ?? -1) < 0.025) return;
    this.lastAt.set(name, now);
    const p = pitch * (1 + (Math.random() - 0.5) * 0.07),
      loud = mix(0.5, 1, power);
    switch (name) {
      case "tick": this.tone({ type: "triangle", from: 900 * p, to: 700 * p, for: 0.05, gain: 0.16 }); break;
      case "pick": this.tone({ type: "square", from: 520 * p, for: 0.06, gain: 0.09 }); this.tone({ type: "square", from: 780 * p, for: 0.09, gain: 0.09, at: 0.05 }); break;
      case "swing": this.hiss({ from: 700 * p, to: 2600 * p, for: 0.13, gain: 0.26 * loud, q: 1.6, attack: 0.03 }); break;
      case "heave": this.hiss({ from: 260 * p, to: 1100 * p, for: 0.24, gain: 0.4 * loud, q: 1.1, attack: 0.05 }); break;
      case "charge": this.tone({ type: "sawtooth", from: 120 * p, to: 330 * p, for: 0.35, gain: 0.07, attack: 0.08 }); break;
      case "ready": this.tone({ type: "triangle", from: 1320 * p, for: 0.18, gain: 0.2 }); this.tone({ type: "sine", from: 1980 * p, for: 0.22, gain: 0.1 }); break;
      case "clash":
        this.hiss({ from: 5200, for: 0.06, gain: 0.45 * loud, kind: "highpass" });
        for (const f of [1870, 2790, 4130, 5230]) this.tone({ type: "triangle", from: f * p, to: f * p * 0.985, for: 0.24 + 0.16 * power, gain: 0.11 * loud });
        break;
      case "parry":
        this.hiss({ from: 6200, for: 0.05, gain: 0.5, kind: "highpass" });
        for (const f of [1244, 2489, 3729, 6100]) this.tone({ from: f, for: 0.62, gain: 0.15 });
        this.tone({ from: 160, to: 60, for: 0.16, gain: 0.5 });
        break;
      case "hit":
        this.tone({ from: 230 * p, to: 48, for: 0.17, gain: 0.8 * loud });
        this.hiss({ from: 1500, to: 380, for: 0.11, gain: 0.6 * loud, q: 0.6 });
        break;
      case "slam":
        this.tone({ from: 150 * p, to: 32, for: 0.42, gain: 1 * loud });
        this.hiss({ from: 900, to: 130, for: 0.32, gain: 0.75 * loud, kind: "lowpass" });
        this.hiss({ from: 3400, for: 0.05, gain: 0.35 });
        break;
      case "cannon":
        this.tone({ from: 120, to: 26, for: 0.55, gain: 1.05 });
        this.hiss({ from: 2200, to: 90, for: 0.6, gain: 0.85, kind: "lowpass" });
        break;
      case "thud": this.tone({ from: 140 * p, to: 55, for: 0.12, gain: 0.5 * loud }); break;
      case "wood": this.tone({ type: "triangle", from: 420 * p, to: 210 * p, for: 0.09, gain: 0.4 * loud }); this.hiss({ from: 1800, for: 0.04, gain: 0.2 }); break;
      case "crack": this.hiss({ from: 2600, to: 500, for: 0.18, gain: 0.55 * loud, q: 0.7 }); this.hiss({ from: 3600, for: 0.05, gain: 0.4, at: 0.05 }); break;
      case "splash": this.hiss({ from: 500, to: 2600, for: 0.5, gain: 0.42 * loud, q: 0.5, attack: 0.03 }); this.tone({ from: 300, to: 90, for: 0.2, gain: 0.2 }); break;
      case "row": this.hiss({ from: 420 * p, to: 1300 * p, for: 0.2, gain: 0.24 * loud, q: 0.8, attack: 0.04 }); break;
      case "step": this.hiss({ from: 300 * p, for: 0.05, gain: 0.14, kind: "lowpass" }); break;
      case "dash": this.hiss({ from: 1500, to: 380, for: 0.18, gain: 0.26, q: 0.9 }); break;
      case "bite": this.hiss({ from: 1300 * p, to: 500, for: 0.08, gain: 0.45, q: 1.4 }); this.tone({ type: "square", from: 190 * p, to: 110, for: 0.06, gain: 0.12 }); break;
      case "gulp": this.tone({ from: 210 * p, to: 460 * p, for: 0.15, gain: 0.42 }); break;
      case "slap": this.hiss({ from: 2400 * p, to: 900, for: 0.07, gain: 0.75, q: 0.6 }); this.tone({ from: 340, to: 120, for: 0.07, gain: 0.4 }); break;
      case "boom": this.tone({ from: 95, to: 24, for: 0.7, gain: 1.1 }); this.hiss({ from: 1600, to: 60, for: 0.75, gain: 0.95, kind: "lowpass" }); break;
      case "dice": for (let i = 0; i < 6; i++) this.hiss({ from: 1900 + Math.random() * 1700, for: 0.03, gain: 0.3, q: 4, at: i * 0.045 + Math.random() * 0.02 }); break;
      case "coin": this.tone({ type: "square", from: 988 * p, for: 0.07, gain: 0.1 }); this.tone({ type: "square", from: 1319 * p, for: 0.28, gain: 0.1, at: 0.07 }); break;
      case "whistle": this.tone({ type: "square", from: 2150, to: 2300, for: 0.3, gain: 0.07 }); this.tone({ type: "square", from: 2210, to: 2360, for: 0.3, gain: 0.07 }); break;
      case "count": this.tone({ type: "square", from: 392, for: 0.13, gain: 0.13 }); this.tone({ from: 98, to: 60, for: 0.16, gain: 0.5 }); break;
      case "go": this.tone({ type: "square", from: 784, for: 0.4, gain: 0.13 }); this.tone({ from: 130, to: 40, for: 0.35, gain: 0.8 }); this.hiss({ from: 5000, for: 0.35, gain: 0.2, kind: "highpass" }); break;
      case "warn": this.tone({ type: "square", from: 660 * p, for: 0.08, gain: 0.11 }); this.tone({ type: "square", from: 660 * p, for: 0.08, gain: 0.11, at: 0.12 }); break;
      case "bad": this.tone({ type: "sawtooth", from: 220, to: 104, for: 0.3, gain: 0.16 }); break;
      case "point": [0, 4, 7].forEach((n, i) => this.tone({ type: "square", from: note(n + 24), for: 0.12, gain: 0.1, at: i * 0.06 })); break;
      case "win": [0, 0, 0, 5, 4, 5, 9].forEach((n, i) => { const at = [0, 0.11, 0.22, 0.33, 0.55, 0.66, 0.8][i]; this.tone({ type: "square", from: note(n + 24), for: i === 6 ? 0.8 : 0.16, gain: 0.12, at }); this.tone({ type: "triangle", from: note(n + 12), for: i === 6 ? 0.8 : 0.16, gain: 0.2, at }); }); break;
      case "lose": [7, 5, 3, -1].forEach((n, i) => this.tone({ type: "triangle", from: note(n + 12), to: note(n + 11.6), for: i === 3 ? 0.8 : 0.22, gain: 0.24, at: i * 0.21 })); break;
      case "cheer": this.roar(0.6 + power, 0.5); break;
      case "gasp": this.hiss({ from: 700, to: 1700, for: 0.42, gain: 0.3, q: 1.6, attack: 0.16 }, this.crowd); break;
    }
  }
  /** Crowd: three vowel-shaped noise bands with a slow swell. */
  private roar(seconds: number, gain: number) {
    for (const [f, g] of [[620, 1], [1150, 0.7], [2500, 0.3]])
      this.hiss({ from: f * 0.85, to: f * 1.12, for: seconds, gain: gain * g, q: 1.3, attack: 0.12 }, this.crowd);
  }

  /** Dip the band under something loud. */
  duck(seconds = 0.35) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.band.gain.cancelScheduledValues(now);
    this.band.gain.setTargetAtTime(settings.music * 0.16, now, 0.02);
    this.band.gain.setTargetAtTime(settings.music * 0.48, now + seconds, 0.18);
  }
  startBand(theme = 0) {
    if (!this.ctx || this.playing) return;
    this.playing = true;
    this.step = 0;
    this.nextBeat = this.ctx.currentTime + 0.05;
    this.timer = window.setInterval(() => this.schedule(theme), 40);
  }
  stopBand() {
    this.playing = false;
    window.clearInterval(this.timer);
  }
  /** A sea-shanty jig in 6/8. Look-ahead scheduling keeps it steady when the frame rate is not. */
  private schedule(theme: number) {
    const c = this.ctx!;
    if (c.state !== "running") return;
    if (this.nextBeat < c.currentTime - 0.3) this.nextBeat = c.currentTime + 0.05;
    while (this.nextBeat < c.currentTime + 0.14) {
      const s = this.step++,
        at = this.nextBeat - c.currentTime,
        bar = Math.floor(s / 6),
        beat = s % 6,
        out = this.band;
      const chords = [[0, -4, 3, -2], [0, 3, 5, -2], [0, -2, -4, -5]][theme % 3];
      const root = chords[bar % 4] + [0, 2, -3][theme % 3];
      if (beat === 0) { this.tone({ from: 130, to: 42, for: 0.17, gain: 0.95, at }, out); this.tone({ type: "triangle", from: note(root - 12), for: 0.32, gain: 0.55, at }, out); }
      if (beat === 3) { this.hiss({ from: 1700, for: 0.1, gain: 0.42, at }, out); this.tone({ type: "triangle", from: note(root - 5), for: 0.26, gain: 0.42, at }, out); }
      if (this.heat > 0.25 && beat % 3 !== 0) this.hiss({ from: 7600, for: 0.035, gain: 0.15, kind: "highpass", at }, out);
      const minor = [0, 3, 7, 10, 12, 15];
      const tunes = ["0.234.2.0.2.4.543.", "4.42.0.245.4.2.0..", "0024.45.42.4..20.."];
      const mark = tunes[(theme + (Math.floor(bar / 3) % 2)) % 3][s % 18];
      if (mark !== "." && mark !== undefined)
        this.tone({ type: "square", from: note(root + minor[Number(mark)] + 12), for: 0.16, gain: 0.1 + 0.05 * this.heat, at }, out);
      if (this.heat > 0.6 && beat % 2 === 0)
        this.tone({ type: "sawtooth", from: note(root + minor[(s / 2) % 3 | 0] + 24), for: 0.07, gain: 0.05, at }, out);
      this.nextBeat += mix(0.152, 0.121, this.heat);
    }
  }
}
export const sound = new Sound();
